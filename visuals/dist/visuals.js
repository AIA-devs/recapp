const Ja = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function hs(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Ja.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class tr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(Or([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(Or([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new tr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function Or(t, e, n) {
  const s = { path: hs(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class ri extends Error {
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
function Le(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Ze(t, e, n) {
  return t + (e - t) * n;
}
function et(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Ka = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Ya = ["insert", "update", "delete", "addColumn", "removeColumn"], ge = {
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
function nr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Ka) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of Ya) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Xa = nr();
function oi(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", r = e.kinds ?? Xa, o = t.some((v) => v.timing.at === "lead") ? ge.lead : 0, i = t.some((v) => v.kind === "appear") ? o + ge.main : o, a = /* @__PURE__ */ new Map();
  let c = i, l = i, u = i, h = !0;
  for (const v of t) {
    const y = v.timing;
    switch (y.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: ge.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: o, duration: y.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: i, duration: y.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: i, duration: y.segments.reduce((k, O) => k + O.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: c, duration: y.duration }), c += y.duration;
        break;
      case "packet":
        !h && !y.withPrevious && (l = u), h = !1, a.set(v.id, { seed: v, start: l, duration: y.duration }), u = Math.max(u, l + y.duration);
        break;
    }
  }
  for (const [v, y] of n) {
    const k = a.get(v);
    k && (k.start = y);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, y) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, y));
  };
  for (const v of a.values()) {
    const y = v.seed.timing;
    if (y.at === "packet" && f(y.arrives, v.start + v.duration), y.at === "mover") {
      let k = v.start;
      for (const O of y.segments) {
        k += O.duration;
        for (const S of O.arrives) f(S, k);
      }
      f(y.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const y = v.seed.waitFor;
    if (y === void 0) continue;
    const k = d.get(y);
    k !== void 0 && (p.add(v.seed.id), v.duration = ge.wait, n.has(v.seed.id) || (v.start = k));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = o), v.duration = ge.reduced;
  const m = (v) => r.get(v.kind) ?? 1e3, x = [...a.values()].sort((v, y) => v.start - y.start || m(v.seed) - m(y.seed) || v.seed.stepOrder - y.seed.stepOrder || v.seed.sceneOrder - y.seed.sceneOrder || Qa(v.seed.id, y.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, w = 1 / 0, _ = -1 / 0;
  for (const v of x)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (w = Math.min(w, v.start), _ = Math.max(_, v.start + v.duration));
  return {
    motion: s,
    actions: x,
    byId: new Map(x.map((v) => [v.id, v])),
    runEnd: b,
    t0: o,
    t1: i,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: _ }
  };
}
function Qa(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function nt(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Le((e - t.start) / t.duration) : 1;
}
function ec(t, e, n) {
  const s = t.runEnd, r = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < r ? (n - e.start) / e.duration : null;
  const { p0: o, p1: i } = t.packetSpan, a = s + ge.pause;
  if (n < a) return null;
  const c = i - o + ge.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - o;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function tc(t) {
  return t === "reduced" ? ge.reduced : ge.leave;
}
function xn(t, e) {
  return 1 - Le(t / (e === "reduced" ? ge.reduced : ge.leave));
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
}, Je = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function js(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, r]) => e.indexOf(+s) === -1).map(([s, r]) => r);
}
function Tr(t, e = "|") {
  return t.map((n) => hi(n)).join(e);
}
function Cs(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class nc {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function sr(t) {
  return new nc(t);
}
function sc(t) {
  return t == null;
}
function rr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function rc(t, e) {
  const n = t / e, s = Math.round(n), r = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < r ? 0 : n - s;
}
function Tt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function ii(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function vt(t) {
  return ii(t._zod.def) ?? t._zod.def.shape;
}
function ai(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return Tt(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function ci(t, e, n) {
  e in t ? Tt(t, e, n) : t[e] = n;
}
function Nt(t, e, n, s) {
  const r = vt(e);
  for (const o of n) {
    const i = Object.getOwnPropertyDescriptor(r, o);
    i.enumerable && (i.get ? ai(t, o, () => {
      const a = e._zod.def.shape[o];
      return s ? s(a, o) : a;
    }) : ci(t, o, s ? s(i.value, o) : i.value));
  }
}
function oc(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? ai(t, n, () => e[n]) : ci(t, n, s.value));
  }
}
function He(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function ic(t) {
  return JSON.stringify(t);
}
function ac(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const li = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Qn(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const cc = /* @__PURE__ */ sr(() => {
  if (rt.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function Bt(t) {
  if (Qn(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Qn(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function ui(t) {
  return Bt(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const lc = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Vt(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function At(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function J(t) {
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
function hi(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function uc(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const di = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, hc = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function dc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const o = {};
  return Nt(o, t, ds(t, e)), At(t, He(n, { shape: o, checks: [] }));
}
function ds(t, e) {
  const n = vt(t), s = [];
  for (const r of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, r)?.enumerable)
      throw new Error(`Unrecognized key: "${String(r)}"`);
    e[r] && s.push(r);
  }
  return s;
}
function fc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const o = new Set(ds(t, e)), i = {};
  return Nt(i, t, Reflect.ownKeys(vt(t)).filter((a) => !o.has(a))), At(t, He(n, { shape: i, checks: [] }));
}
function pc(t, e) {
  if (!Bt(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const r = vt(t);
    for (const o of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(r, o) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return At(t, He(t._zod.def, { shape: fi(t, e) }));
}
function fi(t, e) {
  const n = {};
  return Nt(n, t, Reflect.ownKeys(vt(t))), oc(n, e), n;
}
function mc(t, e) {
  if (!Bt(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return At(t, He(t._zod.def, { shape: fi(t, e) }));
}
function gc(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Nt(n, t, Reflect.ownKeys(vt(t))), Nt(n, e, Reflect.ownKeys(vt(e)));
  const s = He(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return At(t, s);
}
function Ar(t, e, n, s = "partial") {
  const o = e._zod.def.checks;
  if (o && o.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(ds(e, n)) : void 0, c = {};
  return Nt(c, e, Reflect.ownKeys(vt(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), At(e, He(e._zod.def, { shape: c, checks: [] }));
}
function bc(t, e, n) {
  const s = n ? new Set(ds(e, n)) : void 0, r = {};
  return Nt(r, e, Reflect.ownKeys(vt(e)), (o, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? o : new t({ type: "nonoptional", innerType: o })
  )), At(e, He(e._zod.def, { shape: r }));
}
function pt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function vc(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Gt(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function rn(t) {
  return typeof t == "string" ? t : t?.message;
}
function Pr(t) {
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
function Ns(t, e, n) {
  var s;
  for (let r = e; r < t.length; r++)
    (s = t[r]).schema ?? (s.schema = n);
}
function St(t, e, n) {
  var s;
  const r = t.inst?._zod?.traits;
  r?.has("$ZodType") && (r.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const o = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : rn(t.inst?._zod.def?.error?.(t)) ?? rn(o?.(t)) ?? rn(e?.error?.(t)) ?? rn(n.customError?.(t)) ?? rn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const yc = /[\uD800-\uDBFF]/;
function or(t) {
  const e = t.length;
  if (!yc.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function ir(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function wc(t) {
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
function kn(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function xc(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : kc(t, n, s.value);
  }
}
function zt(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function pi(t, e, n) {
  return zt(t, e, n, !1);
}
function mi(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return zt(this, n, s(this));
      },
      set(r) {
        zt(this, n, r);
      }
    });
  }
  return e;
}
function kc(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : zt(this, e, n.bind(this));
    },
    set(s) {
      zt(this, e, s);
    }
  });
}
function $c(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let ys, xt = !1;
const Mc = {
  configurable: !0,
  get() {
    xt = !0;
  }
};
function ue(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && ys !== t._zod) {
    ys = void 0;
    return;
  }
  ys = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Mc);
      const r = xt;
      xt = !1;
      try {
        const o = n(this);
        return xt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o }), xt = xt || r, o;
      } catch (o) {
        throw delete this[e], xt = xt || r, o;
      }
    },
    set(r) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r });
    }
  });
}
function _c(t, e, n, s) {
  const r = $c(t, e);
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
const Sc = "~constantCatch";
function zc(t) {
  const e = () => t;
  return e[Sc] = !0, e;
}
var Rr;
const ws = { value: void 0, enumerable: !1 };
let Ir = "captureStackTrace" in Error ? Error : null;
function Ec(t) {
  const e = Ir;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return Ir = null, new t();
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
      ws.value = new o(f);
      try {
        Object.defineProperty(d, "_zod", ws);
      } finally {
        ws.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), x = d._zod.constr.prototype;
      let b = m;
      for (; b && b !== x; )
        b = Object.getPrototypeOf(b);
      const w = b ?? m;
      a.has(w) || (a.add(w), xc(w, i));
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
      for (const x of p)
        x();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(h, "init", { value: c }), Object.defineProperty(h, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(h, "name", { value: t }), h;
}
class jt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class gi extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Rr = globalThis).__zod_globalConfig ?? (Rr.__zod_globalConfig = {});
const rt = globalThis.__zod_globalConfig;
function ht(t) {
  return t && Object.assign(rt, t), rt;
}
function Oc() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Cs, 2)), t.message;
}
function Tc(t) {
  this._zod.message = t;
}
const Ac = {
  get: Oc,
  set: Tc,
  enumerable: !0,
  configurable: !0
}, xs = { value: void 0, enumerable: !1 }, jr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Pc = (t, e) => {
  t.name = "$ZodError", xs.value = e, Object.defineProperty(t, "issues", xs), xs.value = void 0, Object.defineProperty(t, "message", Ac);
  const n = Object.getPrototypeOf(t);
  jr.has(n) || (jr.add(n), Object.defineProperty(n, "toString", {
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
}, Rc = A("$ZodError", Pc);
function Ic(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function jc(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const r of t.issues)
    r.path.length > 0 ? Ic(n, r.path[0], () => []).push(e(r)) : s.push(e(r));
  return { formErrors: s, fieldErrors: n };
}
function Cc(t, e = (n) => n.message) {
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
function fs(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const ar = (t) => {
  const e = (n, s, r, o) => {
    const i = r ? { ...r, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new jt();
    if (a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => St(l, i, ht())));
      throw li(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, cr = (t) => {
  const e = async (n, s, r, o) => {
    const i = r ? { ...r, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => St(l, i, ht())));
      throw li(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, lr = (t) => (e, n, s) => {
  const r = s ? { ...s, async: !1 } : { async: !1 }, o = e._zod.run({ value: n, issues: [] }, r);
  if (o instanceof Promise)
    throw new jt();
  return o.issues.length ? bi(t, o.issues, r) : { success: !0, data: o.value };
};
function bi(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((r) => St(r, n, ht()))), e = void 0, n = void 0), s;
    },
    set error(r) {
      s = r, e = void 0, n = void 0;
    }
  };
}
const ur = (t) => async (e, n, s) => {
  const r = s ? { ...s, async: !0 } : { async: !0 };
  let o = e._zod.run({ value: n, issues: [] }, r);
  return o instanceof Promise && (o = await o), o.issues.length ? bi(t, o.issues, r) : { success: !0, data: o.value };
}, Nc = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Zc = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Lc = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== Nc)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Dc(t, e, n);
});
function Dc(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, r = t._zod.bag.fallbackRun;
  let o;
  if (r ? (s[Zc] = !0, o = r({ value: e, issues: [] }, s)) : o = t._zod.run({ value: e, issues: [] }, s), o instanceof Promise)
    throw new jt();
  return o.issues.length === 0;
}
const Fc = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let r = t._zod.run({ value: e, issues: [] }, s);
  return r instanceof Promise && (r = await r), r.issues.length === 0;
}, Uc = (t) => {
  const e = ar(t), n = (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return e(s, r, a, fs(n, i));
  };
  return n;
}, Gc = (t) => {
  const e = ar(t), n = (s, r, o, i) => e(s, r, o, fs(n, i));
  return n;
}, Hc = (t) => {
  const e = cr(t), n = async (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return await e(s, r, a, fs(n, i));
  };
  return n;
}, Wc = (t) => {
  const e = cr(t), n = async (s, r, o, i) => await e(s, r, o, fs(n, i));
  return n;
}, Bc = (t) => (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return lr(t)(e, n, r);
}, Vc = (t) => (e, n, s) => lr(t)(e, n, s), Jc = (t) => async (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return ur(t)(e, n, r);
}, qc = (t) => async (e, n, s) => ur(t)(e, n, s), Kc = /^[cC][0-9a-z]{6,}$/, Yc = /^[0-9a-z]+$/, Xc = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Qc = /^[0-9a-vA-V]{20}$/, el = /^[A-Za-z0-9]{27}$/, tl = /^[a-zA-Z0-9_-]{21}$/;
function nl(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const sl = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, rl = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Cr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, ol = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, il = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function al() {
  return new RegExp(il, "u");
}
const cl = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, ll = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, ul = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, hl = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, dl = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, fl = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, pl = /^https?$/, ml = /^\+[1-9]\d{6,14}$/, vi = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function gl(t) {
  return new RegExp(`^${t}$`);
}
const bl = /* @__PURE__ */ gl(vi);
function Zs(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function vl(t) {
  return new RegExp(`^${Zs(t)}$`);
}
function yl(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Zs({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Zs({ precision: t.precision })}` : n;
  return new RegExp(`^${vi}T(?:${s})$`);
}
const wl = /^[\s\S]{0,}$/, xl = /^-?\d+$/, hr = /^-?\d+(?:\.\d+)?$/, kl = /^(?:true|false)$/i, $l = /^[^A-Z]*$/, Ml = /^[^a-z]*$/, Ue = /* @__PURE__ */ A("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), dr = (t) => {
  const e = t.value;
  return !sc(e) && e.length !== void 0;
}, es = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, yi = /* @__PURE__ */ A("$ZodCheckLessThan", (t, e) => {
  Ue.init(t, e);
  const n = es[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: es[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), wi = /* @__PURE__ */ A("$ZodCheckGreaterThan", (t, e) => {
  Ue.init(t, e);
  const n = es[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: es[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), _l = /* @__PURE__ */ A("$ZodCheckMultipleOf", (t, e) => {
  Ue.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : rc(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Sl = /* @__PURE__ */ A("$ZodCheckNumberFormat", (t, e) => {
  Ue.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [r, o] = di[e.format];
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
}), zl = /* @__PURE__ */ A("$ZodCheckMaxLength", (t, e) => {
  var n;
  Ue.init(t, e), (n = t._zod.def).when ?? (n.when = dr), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o > e.maximum ? or(r) : o) <= e.maximum)
      return;
    const a = ir(r);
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
}), El = /* @__PURE__ */ A("$ZodCheckMinLength", (t, e) => {
  var n;
  Ue.init(t, e), (n = t._zod.def).when ?? (n.when = dr), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o >= e.minimum && o < e.minimum * 2 ? or(r) : o) >= e.minimum)
      return;
    const a = ir(r);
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
}), Ol = /* @__PURE__ */ A("$ZodCheckLengthEquals", (t, e) => {
  var n;
  Ue.init(t, e), (n = t._zod.def).when ?? (n.when = dr), t._zod.check = (s) => {
    const r = s.value, o = r.length, i = typeof r == "string" && o >= e.length && o <= e.length * 2 ? or(r) : o;
    if (i === e.length)
      return;
    const a = ir(r), c = i > e.length;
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
}), ps = /* @__PURE__ */ A("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  Ue.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (r) => {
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
}), Tl = /* @__PURE__ */ A("$ZodCheckRegex", (t, e) => {
  ps.init(t, e), t._zod.check = (n) => {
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
}), Al = /* @__PURE__ */ A("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = $l), ps.init(t, e);
}), Pl = /* @__PURE__ */ A("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Ml), ps.init(t, e);
}), Rl = /* @__PURE__ */ A("$ZodCheckIncludes", (t, e) => {
  Ue.init(t, e);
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
}), Il = /* @__PURE__ */ A("$ZodCheckStartsWith", (t, e) => {
  Ue.init(t, e);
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
}), jl = /* @__PURE__ */ A("$ZodCheckEndsWith", (t, e) => {
  Ue.init(t, e);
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
}), Cl = /* @__PURE__ */ A("$ZodCheckOverwrite", (t, e) => {
  Ue.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class Nl {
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
const Zl = {
  major: 4,
  minor: 6,
  patch: 7
}, ve = /* @__PURE__ */ A("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Zl;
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
      let u = pt(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (vc(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new jt();
        if (h || p instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Ns(a.issues, f, t), u || (u = pt(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Ns(a.issues, f, t), u || (u = pt(a, f));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (pt(a))
        return a.aborted = !0, a;
      const u = o(c, r, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new jt();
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
          throw new jt();
        return l.then((u) => o(u, r, c));
      }
      return o(l, r, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return pi(this, "~standard", ki(this));
  },
  set "~standard"(t) {
    zt(this, "~standard", t);
  }
}), xi = (t, e) => t.issues.length ? { issues: t.issues.map((n) => St(n, e, ht())) } : { value: t.value };
async function Ll(t, e) {
  const n = { async: !0 };
  return xi(await t._zod.run({ value: e, issues: [] }, n), n);
}
function ki(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return xi(s, n);
      } catch {
      }
      return Ll(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const fr = /* @__PURE__ */ A("$ZodString", (t, e) => {
  ve.init(t, e), t._zod.pattern = e.pattern ?? wl, t._zod.parse = (n, s) => {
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
}), be = /* @__PURE__ */ A("$ZodStringFormat", (t, e) => {
  ps.init(t, e), fr.init(t, e);
}), Dl = /* @__PURE__ */ A("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = rl), be.init(t, e);
}), Fl = /* @__PURE__ */ A("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = Cr(s));
  } else
    e.pattern ?? (e.pattern = Cr());
  be.init(t, e);
}), Ul = /* @__PURE__ */ A("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = ol), be.init(t, e);
}), $i = 1, ts = 2;
function Mi(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Gl(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Mi(t) || ts : Hl(t, e);
}
function Hl(t, e) {
  if (!e.normalize && e.protocol?.source === pl.source && !/^https?:\/\//i.test(t))
    return $i;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? ts;
    }
    return new URL(t);
  } catch {
    return ts;
  }
}
const Wl = /[\t\n\r]/g;
function Nr(t) {
  return t.replace(Wl, "");
}
function Bl(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Vl(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Jl = /* @__PURE__ */ A("$ZodURL", (t, e) => {
  be.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), r = Gl(s, e);
      if (r === $i) {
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
      if (r === ts) {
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
        n.value = Nr(s);
        return;
      }
      e.hostname && !Bl(r, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Vl(r, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? r.href : Nr(s);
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
}), ql = /* @__PURE__ */ A("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = al()), be.init(t, e);
}), Kl = /* @__PURE__ */ A("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? tl : nl(e.length)), be.init(t, e);
}), Yl = /* @__PURE__ */ A("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Kc), be.init(t, e);
}), Xl = /* @__PURE__ */ A("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Yc), be.init(t, e);
}), Ql = /* @__PURE__ */ A("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Xc), be.init(t, e);
}), eu = /* @__PURE__ */ A("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = Qc), be.init(t, e);
}), tu = /* @__PURE__ */ A("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = el), be.init(t, e);
}), nu = /* @__PURE__ */ A("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = yl(e)), be.init(t, e);
}), su = /* @__PURE__ */ A("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = bl), be.init(t, e);
}), ru = /* @__PURE__ */ A("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = vl(e)), be.init(t, e);
}), ou = /* @__PURE__ */ A("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = sl), be.init(t, e);
}), iu = /* @__PURE__ */ A("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = cl), be.init(t, e);
}), au = /^[0-9a-fA-F:.]+$/;
function _i(t) {
  return au.test(t) ? Mi(`http://[${t}]`) : !1;
}
const cu = /* @__PURE__ */ A("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = ll), be.init(t, e), t._zod.check = (n) => {
    _i(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), lu = /* @__PURE__ */ A("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = ul), be.init(t, e);
});
function uu(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const r = Number(s);
  return `${r}` !== s || r < 0 || r > 128 ? !1 : _i(n);
}
const hu = /* @__PURE__ */ A("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = hl), be.init(t, e), t._zod.check = (n) => {
    uu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Si(t) {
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
const zi = /^[0-9a-zA-Z+/]*={0,2}$/, du = /* @__PURE__ */ A("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = zi), be.init(t, e), t._zod.check = (n) => {
    Si(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), pr = /^[A-Za-z0-9_-]*$/;
function fu(t) {
  if (!pr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Si(n);
}
const pu = /* @__PURE__ */ A("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = pr), be.init(t, e), t._zod.check = (n) => {
    fu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), mu = /* @__PURE__ */ A("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = ml), be.init(t, e);
});
function gu(t, e = null) {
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
const bu = /* @__PURE__ */ A("$ZodJWT", (t, e) => {
  be.init(t, e), t._zod.check = (n) => {
    gu(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Ei = /* @__PURE__ */ A("$ZodNumber", (t, e) => {
  ve.init(t, e), t._zod.pattern = hr, t._zod.parse = (n, s) => {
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
}), vu = /* @__PURE__ */ A("$ZodNumberFormat", (t, e) => {
  Sl.init(t, e), Ei.init(t, e);
}), yu = /* @__PURE__ */ A("$ZodBoolean", (t, e) => {
  ve.init(t, e), t._zod.pattern = kl, t._zod.parse = (n, s) => {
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
}), wu = /* @__PURE__ */ A("$ZodUnknown", (t, e) => {
  ve.init(t, e), t._zod.parse = (n) => n;
}), xu = /* @__PURE__ */ A("$ZodNever", (t, e) => {
  ve.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function ku(t, e) {
  const n = Pr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((o) => o[0])), r = t._zod.parse;
  t._zod.parse = (o, i) => {
    const a = e(o.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of Pr(t._zod.def.checks))
        if (a > c && l._zod.def.when(o)) {
          const u = o.issues.length;
          return l._zod.check(o), o.issues[u].continue = !1, Ns(o.issues, u, t), o;
        }
    }
    return r(o, i);
  };
}
const $u = (t) => Array.isArray(t) ? t.length : -1;
function Zr(t, e, n) {
  t.issues.length && e.issues.push(...Gt(n, t.issues)), e.value[n] = t.value;
}
const Mu = /* @__PURE__ */ A("$ZodArray", (t, e) => {
  ve.init(t, e);
  const n = rt.memoizer;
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
        i.push(u.then((h) => Zr(h, s, c)));
      else if (Zr(u, s, c), a && u.issues.length !== 0 && pt(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, ku(t, $u);
});
function ns(t, e, n, s, r, o) {
  const i = n in s, a = o === "optional";
  if (!(!i && a && r === "optional")) {
    if (t.issues.length) {
      if (r !== void 0 && a && !i)
        return;
      e.issues.push(...Gt(n, t.issues));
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
function Oi(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : _u, r = s.length ? [...e, ...s] : e;
  for (const i of r)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const o = uc(t.shape);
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
function Ti(t, e, n, s, r, o, i) {
  const a = [], c = r.keySet, l = r.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (pt(n, f))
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
    m instanceof Promise ? t.push(m.then((x) => ns(x, n, p, e, h, d))) : ns(m, n, p, e, h, d);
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
const Su = /* @__PURE__ */ A("$ZodObject", (t, e) => {
  ve.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const u = { ...s };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const r = sr(() => Oi(e));
  ue(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const f = u[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(h, d) || Tt(h, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          h[d].add(p);
        f.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const o = Qn, i = e.catchall;
  let a;
  const c = rt.memoizer;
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
    for (const x of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (pt(l, m))
          break;
        m = l.issues.length;
      }
      if (x === "__proto__")
        continue;
      const b = f[x], w = b._zod.optin, _ = b._zod.optout, v = b._zod.run({ value: h[x], issues: [] }, u);
      v instanceof Promise ? d.push(v.then((y) => ns(y, l, x, h, w, _))) : ns(v, l, x, h, w, _);
    }
    return i ? Ti(d, h, l, u, r.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), zu = /* @__PURE__ */ A("$ZodObjectJIT", (t, e) => {
  Su.init(t, e);
  const n = t._zod.parse, s = sr(() => Oi(e)), r = rt.memoizer, o = (f) => {
    const p = s.value, m = p.symbolKeys, x = new Nl(["payload", "ctx"], { shape: f, inst: t, memo: r, syms: m }), b = (y) => `shape[${y}]._zod.run({ value: input[${y}], issues: [] }, ctx)`, w = (y, k) => `
          let ${y}_ab = false;
          for (let i = 0; i < ${y}.issues.length; i++) {
            const iss = ${y}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${y}_ab = true;
          }
          if (${y}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    x.write("const input = payload.value;");
    const _ = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const y of p.allKeys)
      _[y] = `key_${v++}`;
    x.write(r ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const y of p.allKeys) {
      if (y === "__proto__")
        continue;
      const k = _[y], O = typeof y == "symbol" ? `syms[${m.indexOf(y)}]` : ic(y), S = `${O} in input`, z = f[y], E = z?._zod?.optin, L = E !== void 0, Y = z?._zod?.optout === "optional";
      if (x.write(`const ${k} = ${b(O)};`), L && Y) {
        const U = E === "optional" ? `${k}_present` : `${k}.value !== undefined || ${k}_present`;
        x.write(`
        const ${k}_present = ${S};
        if (!${k}.issues.length || ${k}_present) {
          if (${k}.issues.length) {${w(k, O)}
          }

          if (${U}) {
            newResult[${O}] = ${k}.value;
          }
        }

      `);
      } else L ? (x.write(`
        if (${k}.issues.length) {${w(k, O)}
        }
      `), E === "defaulted" ? x.write(`newResult[${O}] = ${k}.value;`) : x.write(`
        if (${k}.value !== undefined || ${S}) {
          newResult[${O}] = ${k}.value;
        }
      `)) : x.write(`
        const ${k}_present = ${S};
        if (${k}.issues.length) {${w(k, O)}
        }
        if (!${k}_present && !${k}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${O}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${k}_present) {
          newResult[${O}] = ${k}.value;
        }

      `);
    }
    return x.write("payload.value = newResult;"), x.write("return payload;"), x.compile();
  };
  let i;
  const a = Qn, c = !rt.jitless, u = c && cc.value, h = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && u && p?.async === !1 && p.jitless !== !0 ? (i || (i = o(e.shape)), f = i(f, p), h ? Ti([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function Lr(t, e, n, s) {
  for (const o of t)
    if (o.issues.length === 0)
      return e.value = o.value, e;
  const r = t.filter((o) => !pt(o));
  return r.length === 1 ? (e.value = r[0].value, r[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((o) => o.issues.map((i) => St(i, s, ht())))
  }), e);
}
const Eu = /* @__PURE__ */ A("$ZodUnion", (t, e) => {
  ve.init(t, e), ue(t, "optin", (s) => s.def.options.some((r) => r._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((r) => r._zod.optin !== void 0) ? "optional" : void 0), ue(t, "optout", (s) => s.def.options.some((r) => r._zod.optout === "optional") ? "optional" : void 0), ue(t, "values", (s) => {
    if (s.def.options.every((r) => r._zod.values))
      return new Set(s.def.options.flatMap((r) => Array.from(r._zod.values)));
  }), ue(t, "pattern", (s) => {
    if (s.def.options.every((r) => r._zod.pattern)) {
      const r = s.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${r.map((o) => rr(o.source)).join("|")})$`);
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
    return o ? Promise.all(i).then((a) => Lr(a, s, t, r)) : Lr(i, s, t, r);
  };
}), Ou = /* @__PURE__ */ A("$ZodIntersection", (t, e) => {
  ve.init(t, e), t._zod.parse = (n, s) => {
    const r = n.value, o = e.left._zod.run({ value: r, issues: [] }, s), i = e.right._zod.run({ value: r, issues: [] }, s);
    return o instanceof Promise || i instanceof Promise ? Promise.all([o, i]).then(([c, l]) => Dr(n, c, l)) : Dr(n, o, i);
  };
});
function Ls(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (Bt(t) && Bt(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((o) => n.indexOf(o) !== -1), r = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(r, "__proto__") && delete r.__proto__;
    for (const o of s) {
      if (o === "__proto__")
        continue;
      const i = Ls(t[o], e[o]);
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
      const r = t[s], o = e[s], i = Ls(r, o);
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
function Dr(t, e, n) {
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
  const c = Ls(e.value, n.value);
  if (!c.valid) {
    if (pt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Tu = /* @__PURE__ */ A("$ZodRecord", (t, e) => {
  ve.init(t, e);
  const n = rt.memoizer;
  n?.attach(t), t._zod.parse = (s, r) => {
    const o = s.value;
    if (!Bt(o))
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
              issues: h.issues.map((p) => St(p, r, ht())),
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
            p.issues.length && s.issues.push(...Gt(u, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Gt(u, f.issues)), s.value[d] = f.value);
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
        if (typeof l == "string" && hr.test(l) && u.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, r);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (u = p);
        }
        if (u.issues.length) {
          e.mode === "loose" ? s.value[l] = o[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((p) => St(p, r, ht())),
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
          p.issues.length && s.issues.push(...Gt(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Gt(l, f.issues)), s.value[d] = f.value);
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
}), Au = /* @__PURE__ */ A("$ZodEnum", (t, e) => {
  ve.init(t, e);
  const n = js(e.entries), s = new Set(n);
  t._zod.values = s, ue(t, "pattern", (r) => {
    const o = js(r.def.entries).filter((i) => lc.has(typeof i));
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
}), Pu = /* @__PURE__ */ A("$ZodLiteral", (t, e) => {
  ve.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ue(t, "pattern", (s) => {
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
}), Ru = /* @__PURE__ */ A("$ZodTransform", (t, e) => {
  ve.init(t, e), t._zod.optin = "optional", rt.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new gi(t.constructor.name);
    const r = e.transform(n.value, n);
    if (s.async)
      return (r instanceof Promise ? r : Promise.resolve(r)).then((i) => (n.value = i, n));
    if (r instanceof Promise)
      throw new jt();
    return n.value = r, n;
  };
});
function Fr(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Ai = /* @__PURE__ */ A("$ZodOptional", (t, e) => {
  ve.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ue(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), ue(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${rr(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return r instanceof Promise ? r.then((o) => Fr(n, o)) : Fr(n, r);
    }
    return e.innerType._zod.run(n, s);
  };
}), Iu = /* @__PURE__ */ A("$ZodExactOptional", (t, e) => {
  Ai.init(t, e), ue(t, "values", (n) => n.def.innerType._zod.values), ue(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), ju = /* @__PURE__ */ A("$ZodNullable", (t, e) => {
  ve.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin), ue(t, "optout", (n) => n.def.innerType._zod.optout), ue(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${rr(s.source)}|null)$`) : void 0;
  }), ue(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), Cu = /* @__PURE__ */ A("$ZodDefault", (t, e) => {
  ve.init(t, e), t._zod.optin = "defaulted", ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => Ur(o, e)) : Ur(r, e);
  };
});
function Ur(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Nu = /* @__PURE__ */ A("$ZodPrefault", (t, e) => {
  ve.init(t, e), t._zod.optin = "defaulted", ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Zu = /* @__PURE__ */ A("$ZodNonOptional", (t, e) => {
  ve.init(t, e), ue(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((r) => r !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => Gr(o, t)) : Gr(r, t);
  };
});
function Gr(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function Hr(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((r) => St(r, s, ht()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Lu = /* @__PURE__ */ A("$ZodCatch", (t, e) => {
  ve.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ue(t, "optout", (n) => n.def.innerType._zod.optout), ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return r instanceof Promise ? r.then((o) => Hr(n, o, e, s)) : Hr(n, r, e, s);
  };
}), Du = /* @__PURE__ */ A("$ZodPipe", (t, e) => {
  ve.init(t, e), ue(t, "values", (n) => n.def.in._zod.values), ue(t, "optin", (n) => n.def.in._zod.optin), ue(t, "optout", (n) => n.def.out._zod.optout), ue(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const o = e.out._zod.run(n, s);
      return o instanceof Promise ? o.then((i) => Rn(i, e.in, s)) : Rn(o, e.in, s);
    }
    const r = e.in._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => Rn(o, e.out, s)) : Rn(r, e.out, s);
  };
});
function Rn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const Fu = /* @__PURE__ */ A("$ZodReadonly", (t, e) => {
  ve.init(t, e), ue(t, "propValues", (n) => n.def.innerType._zod.propValues), ue(t, "values", (n) => n.def.innerType._zod.values), ue(t, "optin", (n) => n.def.innerType?._zod?.optin), ue(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then(Wr) : Wr(r);
  };
});
function Wr(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Uu = /* @__PURE__ */ A("$ZodCustom", (t, e) => {
  Ue.init(t, e), ve.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, r = e.fn(s);
    if (r instanceof Promise)
      return r.then((o) => Br(o, n, s, t));
    Br(r, n, s, t);
  };
});
function Br(t, e, n, s) {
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
    s._zod.def.params && (r.params = s._zod.def.params), e.issues.push(kn(r));
  }
}
class Gu extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Ds = "~memo", Vr = [];
function Pi(t) {
  return t !== null && typeof t == "object";
}
function ks(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Ri = /* @__PURE__ */ new WeakMap(), un = 0, Jn = 1, pn = 2;
function qn(t, e, n) {
  const s = Ri.get(t);
  if (s !== void 0)
    return s ? pn : un;
  if (e.has(t))
    return pn;
  e.add(t);
  let r = un;
  const o = (u) => {
    if (r !== pn && u?._zod) {
      const h = qn(u, e);
      h > r && (r = h);
    }
  }, i = (u, h) => {
    let d = un;
    for (const f of Reflect.ownKeys(u)) {
      const p = Object.getOwnPropertyDescriptor(u, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Jn : p.value?._zod ? qn(p.value, e) : un;
      m > d && (d = m);
    }
    return d;
  }, a = (u) => {
    u > r && (r = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = ii(c);
      a(u ? i(u) : Jn), o(c.catchall);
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
      a(u ? qn(u, e) : Jn);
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
  return e.delete(t), Hu(t, r);
}
function Hu(t, e) {
  return e !== Jn && Ri.set(t, e === pn), e;
}
function Wu(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let In;
const jn = [], Bu = {
  alloc(t, e, n) {
    const s = In;
    if (!s)
      return n;
    In = void 0;
    const r = { value: n, issues: null };
    return s.set(e.value, r), jn.push(r), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (r, o) => {
        if (o.direction !== "backward" && Ju(o, r.value))
          throw new Gu();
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
          const b = qn(t, /* @__PURE__ */ new Set());
          if (b === un)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          b === pn || s ? n = !0 : s = !0;
        }
        const u = c.value;
        if (!Pi(u))
          return i(c, l);
        let h = l[Ds];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Ds] = h);
        let d;
        r === l ? d = o : (d = Wu(h, t), r = l, o = d);
        const f = d.get(u);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...ks(f.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(f.value)), c;
        In = d;
        const p = jn.length, m = i(c, l);
        In = void 0;
        const x = jn.length > p ? jn.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (x && (x.issues = b.issues.length ? ks(b.issues) : Vr), b)) : (x && (x.issues = m.issues.length ? ks(m.issues) : Vr), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Vu() {
  return Bu;
}
function Ju(t, e) {
  const n = t[Ds]?.backEdges;
  return n !== void 0 && Pi(e) && n.has(e);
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
        const i = r(o.expected), a = wc(o.input), c = r(a, o.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return o.values.length === 1 ? `Invalid input: expected ${hi(o.values[0])}` : `Invalid option: expected one of ${Tr(o.values, "|")}`;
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
        return `Unrecognized key${o.keys.length > 1 ? "s" : ""}: ${Tr(o.keys, ", ")}`;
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
function Ku() {
  return {
    localeError: qu()
  };
}
var Jr;
class Yu {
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
function Xu() {
  return new Yu();
}
(Jr = globalThis).__zod_globalRegistry ?? (Jr.__zod_globalRegistry = Xu());
const hn = globalThis.__zod_globalRegistry;
function Ii(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Qu(t, e) {
  return new t(Ii({ type: "string", ...J(e) }));
}
// @__NO_SIDE_EFFECTS__
function eh(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function th(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function nh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function oh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ih(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ah(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ch(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function lh(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function uh(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hh(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function dh(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fh(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ph(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function mh(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gh(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bh(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vh(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yh(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wh(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xh(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function kh(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $h(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mh(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _h(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sh(t, e) {
  return new t(Ii({ type: "number", checks: [], ...J(e) }));
}
// @__NO_SIDE_EFFECTS__
function zh(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eh(t, e) {
  return new t({
    type: "boolean",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Oh(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Th(t, e) {
  return new t({
    type: "never",
    ...J(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qr(t, e) {
  return new yi({
    check: "less_than",
    ...J(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function $s(t, e) {
  return new yi({
    check: "less_than",
    ...J(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Kr(t, e) {
  return new wi({
    check: "greater_than",
    ...J(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ms(t, e) {
  return new wi({
    check: "greater_than",
    ...J(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Yr(t, e) {
  return new _l({
    check: "multiple_of",
    ...J(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function ji(t, e) {
  return new zl({
    check: "max_length",
    ...J(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function ss(t, e) {
  return new El({
    check: "min_length",
    ...J(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ci(t, e) {
  return new Ol({
    check: "length_equals",
    ...J(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ah(t, e) {
  return new Tl({
    check: "string_format",
    format: "regex",
    ...J(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ph(t) {
  return new Al({
    check: "string_format",
    format: "lowercase",
    ...J(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rh(t) {
  return new Pl({
    check: "string_format",
    format: "uppercase",
    ...J(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ih(t, e) {
  return new Rl({
    check: "string_format",
    format: "includes",
    ...J(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function jh(t, e) {
  return new Il({
    check: "string_format",
    format: "starts_with",
    ...J(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ch(t, e) {
  return new jl({
    check: "string_format",
    format: "ends_with",
    ...J(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function en(t) {
  return new Cl({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function Nh(t) {
  return /* @__PURE__ */ en((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Zh() {
  return /* @__PURE__ */ en((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Lh() {
  return /* @__PURE__ */ en((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Dh() {
  return /* @__PURE__ */ en((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Fh() {
  return /* @__PURE__ */ en((t) => ac(t));
}
// @__NO_SIDE_EFFECTS__
function Uh(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...J(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Gh(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...J(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Hh(t, e) {
  const n = /* @__PURE__ */ Wh((s) => (s.addIssue = (r) => {
    if (typeof r == "string")
      s.issues.push(kn(r, s.value, n._zod.def));
    else {
      const o = r;
      o.fatal && (o.continue = !1), o.code ?? (o.code = "custom"), "input" in o || (o.input = s.value), o.inst ?? (o.inst = n), o.continue ?? (o.continue = !n._zod.def.abort), s.issues.push(kn(o));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Wh(t, e) {
  const n = new Ue({
    check: "custom",
    ...J(e)
  });
  return n._zod.check = t, n;
}
function mn(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && Tt(t, s, n[s]);
  return t;
}
function Ni(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? hn,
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
function Et(t, e, n, s, r) {
  const o = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: r }) : e.unrepresentable;
  if (o === "any")
    return !1;
  if (o === void 0 || o === "throw")
    throw new Error(r);
  return Object.assign(n, o), !0;
}
function ze(t, e, n = { path: [], schemaPath: [] }) {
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
    h && (i.ref || (i.ref = h), ze(h, e, u), e.seen.get(h).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && mn(i.schema, c), e.io === "input" && Ne(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function Xr(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Zi(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Xr(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + Xr(u) };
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
function Li(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    Li(s);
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
const Di = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Qr = ["oneOf", "anyOf"];
function eo(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function Fs(t) {
  const e = [];
  for (const o of t) {
    if (typeof o != "object" || o.type !== "object")
      return null;
    for (const i in o)
      if (!Di.has(i))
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
        const u = l.properties?.[i] ?? eo(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : Fs(a) ?? { allOf: a };
      Tt(n, i, c);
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
      const a = eo(i);
      a && !o.some((c) => JSON.stringify(c) === JSON.stringify(a)) && o.push(a);
    }
    o.length === 1 ? r.additionalProperties = o[0] : o.length > 1 && (r.additionalProperties = { allOf: o });
  }
  return r;
}
function Bh(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const r of Di)
    if (r in t)
      return;
  const n = e.filter((r) => Qr.some((o) => Array.isArray(r[o])));
  let s = null;
  if (!n.length)
    s = Fs(e);
  else {
    const r = n[0], o = Qr.find((c) => Array.isArray(r[c]));
    if (Object.keys(r).length !== 1)
      return;
    const i = e.filter((c) => c !== r), a = r[o].map((c) => Fs([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [o]: a };
  }
  s && (delete t.allOf, mn(t, s));
}
function Fi(t, e) {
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
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : mn(l, p), mn(l, u), a._zod.parent === h)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in u || delete l[x];
      if (p.$ref && f.def)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in f.def && JSON.stringify(l[x]) === JSON.stringify(f.def[x]) && delete l[x];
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
        Li(a[1].def ?? a[1].schema);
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
          Bh(l);
    }
  }
  const r = {};
  if (t.target === "draft-2020-12" ? r.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? r.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? r.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    r.$id = t.external.uri(a);
  }
  mn(r, n.defId ? n.schema : n.def ?? n.schema);
  const o = t.metadataRegistry.get(e)?.id;
  o !== void 0 && r.id === o && delete r.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, Tt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? r.$defs = i : r.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(r));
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
const Vh = (t, e = {}) => (n) => {
  const s = Ni({ ...n, processors: e });
  return ze(t, s), Zi(s, t), Fi(s, t);
}, rs = (t, e, n = {}) => (s) => {
  const { libraryOptions: r, target: o } = s ?? {}, i = Ni({ ...r ?? {}, target: o, io: e, processors: n });
  return ze(t, i), Zi(i, t), Fi(i, t);
}, Jt = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, qt = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, to = (t, e) => {
  Jt(t, "minimum", e), qt(t, "maximum", e);
}, Ui = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Gi = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Hi = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Wi = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, no = (t, e) => Jt(t, "minimum", e.minimum), so = (t, e) => qt(t, "maximum", e.maximum), ro = (t) => (e, n) => {
  Wi(e, n.format);
  const [s, r] = t[n.format];
  Jt(e, "minimum", s), qt(e, "maximum", r);
}, Jh = {
  greater_than: (t, e) => Jt(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => qt(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => Ui(t, e.value),
  number_format: ro(di),
  bigint_format: ro(hc),
  min_length: no,
  max_length: so,
  length_equals: (t, e) => to(t, e.length),
  min_size: no,
  max_size: so,
  size_equals: (t, e) => to(t, e.size),
  string_format: (t, e) => {
    Wi(t, e.format), e.pattern && Gi(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Hi(t, e.mime)
};
function tt(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const o of s)
    Jh[o._zod.def.check]?.(e, o._zod.def);
  const r = t._zod.bag;
  r.minimum !== void 0 && Jt(e, "minimum", r.minimum), r.exclusiveMinimum !== void 0 && Jt(e, "exclusiveMinimum", r.exclusiveMinimum), r.maximum !== void 0 && qt(e, "maximum", r.maximum), r.exclusiveMaximum !== void 0 && qt(e, "exclusiveMaximum", r.exclusiveMaximum), r.multipleOf !== void 0 && Ui(e, r.multipleOf), r.format !== void 0 && (e.format ?? (e.format = r.format), r.format.includes("int") && (e.isInt = !0)), r.mime && Hi(e, r.mime);
  for (const o of r.patterns ?? [])
    Gi(e, o);
  return e;
}
const qh = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Kh = /* @__PURE__ */ new Map([
  [zi, dl],
  [pr, fl]
]), Bi = (t) => Kh.get(t) ?? t, Yh = (t, e, n, s) => {
  const r = n;
  r.type = "string";
  const { minimum: o, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = tt(t);
  if (typeof o == "number" && (r.minLength = o), typeof i == "number" && (r.maxLength = i), a && (r.format = qh[a] ?? a, r.format === "" && delete r.format, (a === "time" || u) && delete r.format), l && (r.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(Bi);
    h.length === 1 ? r.pattern = h[0].source : h.length > 1 && (r.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Xh = (t, e, n, s) => {
  const r = n, { minimum: o, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = tt(t);
  r.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (o ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? f ? (r.minimum = l, r.exclusiveMinimum = !0) : r.exclusiveMinimum = l : typeof o == "number" && (r.minimum = o), d ? f ? (r.maximum = c, r.exclusiveMaximum = !0) : r.exclusiveMaximum = c : typeof i == "number" && (r.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : Et(t, e, r, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...x] = p;
    m !== void 0 && (r.multipleOf = m), x.length && (r.allOf = [...r.allOf ?? [], ...x.map((b) => ({ multipleOf: b }))]);
  }
}, Qh = (t, e, n, s) => {
  n.type = "boolean";
}, ed = (t, e, n, s) => {
  n.not = {};
}, td = (t, e, n, s) => {
}, nd = (t, e, n, s) => {
  const r = t._zod.def, o = js(r.entries);
  if (o.length === 0) {
    n.not = {};
    return;
  }
  o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), n.enum = o;
}, sd = (t, e, n, s) => {
  const r = t._zod.def;
  if (r.values.length === 0) {
    n.not = {};
    return;
  }
  const o = [];
  for (const i of r.values)
    if (i === void 0) {
      if (Et(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (Et(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      o.push(Number(i));
    } else
      o.push(i);
  if (o.length !== 0) if (o.length === 1) {
    const i = o[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), o.every((i) => typeof i == "boolean") && (n.type = "boolean"), o.every((i) => i === null) && (n.type = "null"), n.enum = o;
}, rd = (t, e, n, s) => {
  Et(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, od = (t, e, n, s) => {
  Et(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, id = (t, e, n, s) => {
  const r = n, o = t._zod.def, { minimum: i, maximum: a } = tt(t);
  typeof i == "number" && (r.minItems = i), typeof a == "number" && (r.maxItems = a), r.type = "array", r.items = ze(o.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function os(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? os(e.out) : e.type === "catch" ? os(e.innerType) : t._zod.optin;
}
const ad = (t, e, n, s) => {
  const r = n, o = t._zod.def, i = o.shape;
  if (Object.getOwnPropertySymbols(i).length && Et(t, e, r, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  r.type = "object", r.properties = {};
  for (const l in i)
    Tt(r.properties, l, ze(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = o.shape[l];
    (e.io === "input" ? os(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (r.required = c), o.catchall?._zod.def.type === "never" ? r.additionalProperties = !1 : o.catchall ? o.catchall && (r.additionalProperties = ze(o.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (r.additionalProperties = !1);
}, cd = (t, e, n, s) => {
  const r = t._zod.def, o = r.inclusive === !1, i = r.options.map((a, c) => ze(a, e, {
    ...s,
    path: [...s.path, o ? "oneOf" : "anyOf", c]
  }));
  o ? n.oneOf = i : n.anyOf = i;
}, ld = (t, e, n, s) => {
  const r = t._zod.def, o = ze(r.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = ze(r.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(o) ? o.allOf : [o],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function Us(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = Us(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const x = m.map((b) => Us(t, b, n));
    x.some((b, w) => b !== m[w]) && (e = { ...e, [p]: x });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], r = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), o = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!r && !o?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), r && (f.type = "string", o || (f.pattern = (s.includes("number") ? hr : xl).source)), f;
}
const Gs = /* @__PURE__ */ new WeakMap();
function ud(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of Gs.get(t) ?? []) {
    const r = t.seen.get(s), o = (r?.def ?? r?.schema)?.propertyNames;
    if (!o || o === !0 || n.has(o))
      continue;
    const i = Us(e, o, /* @__PURE__ */ new Set());
    i !== o && n.set(o, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const r of [s.schema, s.def]) {
        const o = r && n.get(r.propertyNames);
        o && (r.propertyNames = o);
      }
}
const hd = (t, e, n, s) => {
  const r = n, o = t._zod.def;
  r.type = "object";
  const i = o.keyType, a = tt(i).patterns;
  if (o.mode === "loose" && a && a.size > 0) {
    const u = ze(o.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    r.patternProperties = {};
    for (const h of a)
      Tt(r.patternProperties, Bi(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      r.propertyNames = ze(o.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let u = Gs.get(e);
      u || (u = [], Gs.set(e, u), e.deferred.push(() => ud(e))), u.push(t);
    }
    r.additionalProperties = ze(o.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && os(o.valueType) !== void 0;
  if (c && !o.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (r.required = u.map(String));
  }
}, dd = (t, e, n, s) => {
  const r = t._zod.def, o = ze(r.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = r.innerType, n.nullable = !0) : n.anyOf = [o, { type: "null" }];
}, fd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, mr = /* @__PURE__ */ Symbol();
function Vi(t, e, n, s, r) {
  let o = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (o = !0, null));
  return o ? (Et(e, n, s, r, "BigInt defaults cannot be represented in JSON Schema"), mr) : JSON.parse(i);
}
const pd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  const i = Vi(r.defaultValue, t, e, n, s);
  i !== mr && (n.default = i);
}, md = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  if (o.ref = r.innerType, e.io !== "input")
    return;
  const i = Vi(r.defaultValue, t, e, n, s);
  i !== mr && (n._prefault = i);
}, gd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  let i;
  try {
    i = r.catchValue(void 0);
  } catch {
    Et(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, bd = (t, e, n, s) => {
  const r = t._zod.def, o = r.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? o ? r.out : r.in : r.out;
  ze(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, vd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType, n.readOnly = !0;
}, Ji = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, oo = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Cn(t, e, n) {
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
const yd = (t, e) => {
  Rc.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  oo.has(n) || (oo.add(n), Cn(n, "format", (s) => (r) => Cc(s, r)), Cn(n, "flatten", (s) => (r) => jc(s, r)), Cn(n, "addIssue", (s) => (r) => {
    s.issues.push(r), s.message = JSON.stringify(s.issues, Cs, 2);
  }), Cn(n, "addIssues", (s) => (r) => {
    s.issues.push(...r), s.message = JSON.stringify(s.issues, Cs, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Xe = /* @__PURE__ */ A("ZodError", yd, void 0, {
  Parent: Error
}), wd = /* @__PURE__ */ ar(Xe), xd = /* @__PURE__ */ cr(Xe), kd = /* @__PURE__ */ lr(Xe), $d = /* @__PURE__ */ ur(Xe), Md = /* @__PURE__ */ Uc(Xe), _d = /* @__PURE__ */ Gc(Xe), Sd = /* @__PURE__ */ Hc(Xe), zd = /* @__PURE__ */ Wc(Xe), Ed = /* @__PURE__ */ Bc(Xe), Od = /* @__PURE__ */ Vc(Xe), Td = /* @__PURE__ */ Jc(Xe), Ad = /* @__PURE__ */ qc(Xe);
function Pd() {
  rt.localeError || ht(Ku());
}
function ms() {
  rt.memoizer || ht({ memoizer: Vu() });
}
const ye = /* @__PURE__ */ A("ZodType", (t, e) => (Pd(), ve.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(He(e, {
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
    return At(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(zf(t, e));
  },
  superRefine(t, e) {
    return this.check(Ef(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ en(t));
  },
  optional() {
    return lo(this);
  },
  exactOptional() {
    return pf(this);
  },
  nullable() {
    return uo(this);
  },
  nullish() {
    return lo(uo(this));
  },
  nonoptional(t) {
    return wf(this, t);
  },
  array() {
    return _e(this);
  },
  or(t) {
    return gr([this, t]);
  },
  and(t) {
    return uf(this, t);
  },
  transform(t) {
    return ho(this, ff(t));
  },
  default(t) {
    return bf(this, t);
  },
  prefault(t) {
    return yf(this, t);
  },
  catch(t) {
    return kf(this, t);
  },
  pipe(t) {
    return ho(this, t);
  },
  readonly() {
    return _f(this);
  },
  describe(t) {
    const e = this.clone();
    return hn.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return hn.get(this);
    const e = this.clone();
    return hn.add(e, t[0]), e;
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
    return pi(this, "~standard", {
      ...ki(this),
      jsonSchema: {
        input: rs(this, "input"),
        output: rs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    zt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return wd(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await xd(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return kd(this, t, e);
  },
  async safeParseAsync(t, e) {
    return $d(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    zt(this, "spa", t);
  },
  validate(t, e) {
    return Lc(this, t, e);
  },
  validateAsync(t, e) {
    return Fc(this, t, e);
  },
  encode: function t(e, n) {
    return Md(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return _d(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await Sd(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await zd(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Ed(this, t, e);
  },
  safeDecode(t, e) {
    return Od(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Td(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return Ad(this, t, e);
  },
  toJSONSchema(t) {
    return Vh(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return hn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), qi = /* @__PURE__ */ A(
  "_ZodString",
  (t, e) => {
    fr.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Yh(t, n, s);
  },
  /* @__PURE__ */ mi({
    format: (t) => tt(t).format ?? null,
    minLength: (t) => tt(t).minimum ?? null,
    maxLength: (t) => tt(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Ah(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Ih(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ jh(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Ch(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ ss(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ ji(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Ci(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ ss(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Ph(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ Rh(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Zh());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ Nh(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Lh());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Dh());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Fh());
    }
  })
), Rd = /* @__PURE__ */ A("ZodString", (t, e) => {
  fr.init(t, e), qi.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ eh(Zd, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ ih(Dd, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ xh(tf, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ ah(Fd, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ th(Ld, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ nh(Nn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ sh(Nn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ rh(Nn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ oh(Nn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ ch(Ud, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ lh(Gd, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ uh(Hd, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ hh(Wd, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ vh(Xd, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ yh(Qd, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ dh(Bd, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ fh(Vd, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ ph(Jd, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ mh(qd, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ gh(Kd, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ bh(Yd, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ wh(ef, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ kh(Id, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ $h(jd, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Mh(Cd, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ _h(Nd, t));
  }
});
function Ke(t) {
  return /* @__PURE__ */ Qu(Rd, t);
}
const we = /* @__PURE__ */ A("ZodStringFormat", (t, e) => {
  be.init(t, e), qi.init(t, e);
}), Id = /* @__PURE__ */ A("ZodISODateTime", (t, e) => {
  nu.init(t, e), we.init(t, e);
}), jd = /* @__PURE__ */ A("ZodISODate", (t, e) => {
  su.init(t, e), we.init(t, e);
}), Cd = /* @__PURE__ */ A("ZodISOTime", (t, e) => {
  ru.init(t, e), we.init(t, e);
}), Nd = /* @__PURE__ */ A("ZodISODuration", (t, e) => {
  ou.init(t, e), we.init(t, e);
}), Zd = /* @__PURE__ */ A("ZodEmail", (t, e) => {
  Ul.init(t, e), we.init(t, e);
}), Ld = /* @__PURE__ */ A("ZodGUID", (t, e) => {
  Dl.init(t, e), we.init(t, e);
}), Nn = /* @__PURE__ */ A("ZodUUID", (t, e) => {
  Fl.init(t, e), we.init(t, e);
}), Dd = /* @__PURE__ */ A("ZodURL", (t, e) => {
  Jl.init(t, e), we.init(t, e);
}), Fd = /* @__PURE__ */ A("ZodEmoji", (t, e) => {
  ql.init(t, e), we.init(t, e);
}), Ud = /* @__PURE__ */ A("ZodNanoID", (t, e) => {
  Kl.init(t, e), we.init(t, e);
}), Gd = /* @__PURE__ */ A("ZodCUID", (t, e) => {
  Yl.init(t, e), we.init(t, e);
}), Hd = /* @__PURE__ */ A("ZodCUID2", (t, e) => {
  Xl.init(t, e), we.init(t, e);
}), Wd = /* @__PURE__ */ A("ZodULID", (t, e) => {
  Ql.init(t, e), we.init(t, e);
}), Bd = /* @__PURE__ */ A("ZodXID", (t, e) => {
  eu.init(t, e), we.init(t, e);
}), Vd = /* @__PURE__ */ A("ZodKSUID", (t, e) => {
  tu.init(t, e), we.init(t, e);
}), Jd = /* @__PURE__ */ A("ZodIPv4", (t, e) => {
  iu.init(t, e), we.init(t, e);
}), qd = /* @__PURE__ */ A("ZodIPv6", (t, e) => {
  cu.init(t, e), we.init(t, e);
}), Kd = /* @__PURE__ */ A("ZodCIDRv4", (t, e) => {
  lu.init(t, e), we.init(t, e);
}), Yd = /* @__PURE__ */ A("ZodCIDRv6", (t, e) => {
  hu.init(t, e), we.init(t, e);
}), Xd = /* @__PURE__ */ A("ZodBase64", (t, e) => {
  du.init(t, e), we.init(t, e);
}), Qd = /* @__PURE__ */ A("ZodBase64URL", (t, e) => {
  pu.init(t, e), we.init(t, e);
}), ef = /* @__PURE__ */ A("ZodE164", (t, e) => {
  mu.init(t, e), we.init(t, e);
}), tf = /* @__PURE__ */ A("ZodJWT", (t, e) => {
  bu.init(t, e), we.init(t, e);
}), Ki = /* @__PURE__ */ A(
  "ZodNumber",
  (t, e) => {
    Ei.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Xh(t, n, s, r), t.isFinite = !0;
  },
  /* @__PURE__ */ mi({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = tt(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = tt(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = tt(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => tt(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ Kr(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Ms(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Ms(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ qr(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ $s(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ $s(t, e));
    },
    int(t) {
      return this.check(io(t));
    },
    safe(t) {
      return this.check(io(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ Kr(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Ms(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ qr(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ $s(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ Yr(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ Yr(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Yi(t) {
  return /* @__PURE__ */ Sh(Ki, t);
}
const nf = /* @__PURE__ */ A("ZodNumberFormat", (t, e) => {
  vu.init(t, e), Ki.init(t, e);
});
function io(t) {
  return /* @__PURE__ */ zh(nf, t);
}
const sf = /* @__PURE__ */ A("ZodBoolean", (t, e) => {
  yu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Qh(t, n, s);
});
function En(t) {
  return /* @__PURE__ */ Eh(sf, t);
}
const rf = /* @__PURE__ */ A("ZodUnknown", (t, e) => {
  wu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => td();
});
function is() {
  return /* @__PURE__ */ Oh(rf);
}
const of = /* @__PURE__ */ A("ZodNever", (t, e) => {
  xu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => ed(t, n, s);
});
function Xi(t) {
  return /* @__PURE__ */ Th(of, t);
}
const af = /* @__PURE__ */ A("ZodArray", (t, e) => {
  ms(), Mu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => id(t, n, s, r), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ ss(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ ss(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ ji(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Ci(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function _e(t, e) {
  return /* @__PURE__ */ Uh(af, t, e);
}
const Qi = /* @__PURE__ */ A("ZodObject", (t, e) => {
  ms(), zu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => ad(t, n, s, r), _c(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return ot(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(He(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(He(this._zod.def, { catchall: is() }));
  },
  loose() {
    return this.clone(He(this._zod.def, { catchall: is() }));
  },
  strict() {
    return this.clone(He(this._zod.def, { catchall: Xi() }));
  },
  strip() {
    return this.clone(He(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return pc(this, t);
  },
  safeExtend(t) {
    return mc(this, t);
  },
  merge(t) {
    return gc(this, t);
  },
  pick(t) {
    return dc(this, t);
  },
  omit(t) {
    return fc(this, t);
  },
  partial(...t) {
    return Ar(ea, this, t[0]);
  },
  exactPartial(...t) {
    return Ar(ta, this, t[0], "exactPartial");
  },
  required(...t) {
    return bc(na, this, t[0]);
  }
});
function Be(t, e) {
  return new Qi({
    type: "object",
    shape: t,
    catchall: Xi(),
    ...J(e)
  });
}
function ao(t, e) {
  return new Qi({
    type: "object",
    shape: t,
    catchall: is(),
    ...J(e)
  });
}
const cf = /* @__PURE__ */ A("ZodUnion", (t, e) => {
  Eu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => cd(t, n, s, r), t.options = e.options;
});
function gr(t, e) {
  return new cf({
    type: "union",
    options: t,
    ...J(e)
  });
}
const lf = /* @__PURE__ */ A("ZodIntersection", (t, e) => {
  Ou.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => ld(t, n, s, r);
});
function uf(t, e) {
  return new lf({
    type: "intersection",
    left: t,
    right: e
  });
}
const co = /* @__PURE__ */ A("ZodRecord", (t, e) => {
  ms(), Tu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => hd(t, n, s, r), t.keyType = e.keyType, t.valueType = e.valueType;
});
function Hs(t, e, n) {
  return !e || !e._zod ? new co({
    type: "record",
    keyType: Ke(),
    valueType: t,
    ...J(e)
  }) : new co({
    type: "record",
    keyType: t,
    valueType: e,
    ...J(n)
  });
}
const Ws = /* @__PURE__ */ A("ZodEnum", (t, e) => {
  Au.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (s, r, o) => nd(t, s, r), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, r) => {
    const o = {};
    for (const i of s)
      if (n.has(i))
        o[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Ws({
      ...e,
      checks: [],
      ...J(r),
      entries: o
    });
  }, t.exclude = (s, r) => {
    const o = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete o[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Ws({
      ...e,
      checks: [],
      ...J(r),
      entries: o
    });
  };
});
function ot(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new Ws({
    type: "enum",
    entries: n,
    ...J(e)
  });
}
const hf = /* @__PURE__ */ A("ZodLiteral", (t, e) => {
  Pu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => sd(t, n, s, r), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Kt(t, e) {
  return new hf({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...J(e)
  });
}
const df = /* @__PURE__ */ A("ZodTransform", (t, e) => {
  ms(), Ru.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => od(t, n, s, r), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new gi(t.constructor.name);
    n.addIssue = (o) => {
      if (typeof o == "string")
        n.issues.push(kn(o, n.value, e));
      else {
        const i = o;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(kn(i));
      }
    };
    const r = e.transform(n.value, n);
    return r instanceof Promise ? r.then((o) => (n.value = o, n)) : (n.value = r, n);
  };
});
function ff(t) {
  return new df({
    type: "transform",
    transform: t
  });
}
const ea = /* @__PURE__ */ A("ZodOptional", (t, e) => {
  Ai.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Ji(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function lo(t) {
  return new ea({
    type: "optional",
    innerType: t
  });
}
const ta = /* @__PURE__ */ A("ZodExactOptional", (t, e) => {
  Iu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Ji(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function pf(t) {
  return new ta({
    type: "optional",
    innerType: t
  });
}
const mf = /* @__PURE__ */ A("ZodNullable", (t, e) => {
  ju.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => dd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function uo(t) {
  return new mf({
    type: "nullable",
    innerType: t
  });
}
const gf = /* @__PURE__ */ A("ZodDefault", (t, e) => {
  Cu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => pd(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function bf(t, e) {
  return new gf({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : ui(e);
    }
  });
}
const vf = /* @__PURE__ */ A("ZodPrefault", (t, e) => {
  Nu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => md(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function yf(t, e) {
  return new vf({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : ui(e);
    }
  });
}
const na = /* @__PURE__ */ A("ZodNonOptional", (t, e) => {
  Zu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => fd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function wf(t, e) {
  return new na({
    type: "nonoptional",
    innerType: t,
    ...J(e)
  });
}
const xf = /* @__PURE__ */ A("ZodCatch", (t, e) => {
  Lu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => gd(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function kf(t, e) {
  return new xf({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : zc(e)
  });
}
const $f = /* @__PURE__ */ A("ZodPipe", (t, e) => {
  Du.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => bd(t, n, s, r), t.in = e.in, t.out = e.out;
});
function ho(t, e) {
  return new $f({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Mf = /* @__PURE__ */ A("ZodReadonly", (t, e) => {
  Fu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => vd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function _f(t) {
  return new Mf({
    type: "readonly",
    innerType: t
  });
}
const Sf = /* @__PURE__ */ A("ZodCustom", (t, e) => {
  Uu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => rd(t, n, s, r);
});
function zf(t, e = {}) {
  return /* @__PURE__ */ Gh(Sf, t, e);
}
function Ef(t, e) {
  return /* @__PURE__ */ Hh(t, e);
}
const Of = /^[a-z][a-z0-9-]*$/, tn = ["idle", "active", "busy", "ok", "error", "off"], br = ["idle", "active", "error", "off"], Yt = ["added", "changed", "removed"], Tf = ["added", "changed", "removed", "none"], Ot = Ke().regex(Of).describe("Lowercase letters, digits and hyphens, starting with a letter"), Ge = Ke().min(1).describe("Id of an object in this scene"), We = (t) => Ke().min(1).max(t), Af = Be({
  file: Ke().min(1).describe("Path relative to the repository root"),
  line: Yi().int().min(1).optional(),
  symbol: Ke().min(1).optional()
}), Pf = Hs(Ke().min(W.dataKey.min).max(W.dataKey.max), gr([Ke().max(W.valueText.hard), Yi(), En()])).meta({ maxProperties: W.dataEntries.hard }), Rf = ot(Yt), On = {
  note: We(W.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: _e(Af).max(W.refEntries.hard).optional(),
  data: Pf.optional(),
  change: Rf.optional().describe("What the work did to this object")
}, nn = We(W.label.hard), sa = We(W.sublabel.hard), If = Be({
  status: ot(tn).nullable().optional(),
  badge: We(W.badge.hard).nullable().optional(),
  label: nn.nullable().optional(),
  sublabel: sa.nullable().optional()
}), jf = Be({
  at: Ge,
  text: We(W.calloutText.hard)
}), Cf = {
  say: We(W.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: We(W.part.hard).optional().describe("Starts a chapter with this title"),
  title: We(W.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: _e(Ge).optional(),
  hide: _e(Ge).optional(),
  set: Hs(Ge, If).optional(),
  mark: Hs(Ge, ot(Tf)).optional(),
  camera: gr([Kt("all"), _e(Ge).min(1)]).optional(),
  focus: _e(Ge).min(1).optional(),
  pulse: _e(Ge).optional(),
  callout: _e(jf).max(W.calloutsPerStep.hard).optional()
}, vr = We(W.sceneTitle.hard), ra = We(W.summary.hard);
function oa(t, e, n) {
  const s = Be({ ...Cf, ...n });
  return Be({
    version: Kt(1).optional(),
    id: Ot.optional(),
    template: Kt(t),
    title: vr,
    summary: ra.optional(),
    ...e,
    steps: _e(s).min(W.stepsHard.min).max(W.stepsHard.max)
  });
}
const fo = Be({
  version: Kt(1),
  title: vr,
  scenes: _e(is()).min(W.scenesHard.min).max(W.scenesHard.max)
}), po = ao({
  version: Kt(1).optional(),
  id: Ot.optional(),
  template: Ke(),
  title: vr,
  summary: ra.optional(),
  steps: _e(
    ao({
      say: We(W.say.hard).optional(),
      part: We(W.part.hard).optional(),
      title: We(W.stepTitle.hard).optional()
    })
  ).min(W.stepsHard.min).max(W.stepsHard.max)
});
function Xt(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function as(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function Z(t) {
  return JSON.stringify(t);
}
function Ie(t) {
  return t.map(Z).join(", ");
}
function Nf(t, e) {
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
function Zf(t, e) {
  let n, s = 1 / 0;
  const r = t.toLowerCase();
  for (const i of e) {
    const a = Nf(r, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const o = Math.max(2, Math.ceil(t.length / 3));
  if (s <= o || n.toLowerCase().includes(r) || r.includes(n.toLowerCase())) return n;
}
function dt(t, e) {
  const n = Zf(t, e);
  return n === void 0 ? void 0 : `Did you mean ${Z(n)}?`;
}
function _s(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${Z(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function $n(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function dn(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = $n(e);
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
function mo(t, e) {
  const n = $n(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const r = dn(s), o = $n(r);
    if (o?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || o?.type === "array" && Array.isArray(e)) return r;
  }
  return t;
}
function Lf(t, e, n) {
  let s = dn(t), r = n;
  for (const o of e) {
    s = dn(mo(s, r));
    const i = $n(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof o == "string")
      s = i.shape[o];
    else if (i.type === "array" && typeof o == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    r = ia(r, [o]), s = dn(s);
  }
  return dn(mo(s, r));
}
function Df(t, e, n) {
  const s = $n(Lf(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function ia(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function Bs(t) {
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
function Ff(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function go(t) {
  const e = [];
  for (const s of t) {
    const r = s[0];
    r && (r.code === "invalid_type" ? e.push(Bs(r.expected)) : r.code === "invalid_value" && e.push(r.values.map((o) => JSON.stringify(o)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Uf(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${Z(e === "" ? "node-1" : e)}.`;
}
const Gf = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function gs(t, e, n, s, r = []) {
  for (const o of t) {
    const i = [...r, ...o.path];
    Hf(o, i, e, n, s);
  }
}
function Hf(t, e, n, s, r) {
  const o = ia(s, e), i = Ff(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Df(n, e, s);
      for (const c of t.keys) {
        const u = dt(c, a) ?? (a.length > 0 ? `Allowed fields here: ${Ie(a)}.` : void 0);
        r.error([...e, c], `Unknown field ${Z(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      o === void 0 ? r.error(e, `Missing required field ${Z(i)}.`, `Add ${Z(i)} as ${Bs(t.expected)}.`) : r.error(e, `Expected ${Bs(t.expected)}, got ${_s(o)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (o === void 0) {
        r.error(e, `Missing required field ${Z(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof o == "string" ? dt(o, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      r.error(e, `${as(_s(o))} is not allowed for ${Z(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? r.error(e, `${Z(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? r.error(e, `${Z(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Gf[i]) : r.error(e, `${Z(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof o == "string" ? o.length : 0;
        r.error(e, `${Z(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(o) ? o.length : 0;
        r.error(e, `${Z(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        r.error(e, `${Z(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof o == "string" ? r.error(e, `${Z(o)} is not a valid id.`, Uf(o)) : r.error(e, `${Z(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && o !== void 0 && typeof o == "object") {
        gs(a, n, s, r, e);
        return;
      }
      o === void 0 ? r.error(e, `Missing required field ${Z(i)}.`, `Use ${go(t.errors)}.`) : r.error(e, `${as(_s(o))} is not allowed for ${Z(i)}.`, `Use ${go(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? r.error(e, `The key ${Z(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : r.error(e, a === "" ? "An empty key names no object." : `The key ${Z(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      r.error(e, t.message);
  }
}
function Wf(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function bo(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Zn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function aa(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const r = t, o = r.template;
  if (o === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${Ie(Zn(s))}.`);
    return;
  }
  if (typeof o != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${Ie(Zn(s))}.`);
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
      `The template ${Z(o)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Ie([...s.drawn.keys()])}.`
    );
    const c = po.safeParse(t);
    if (!c.success) {
      gs(c.error.issues, po, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = dt(o, Zn(s));
  e.error(["template"], `Unknown template ${Z(o)}.`, `${a ? `${a} ` : ""}Templates: ${Ie(Zn(s))}.`);
}
function Bf(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function Vf(t, e, n) {
  const s = fo.safeParse(t);
  if (!s.success && (gs(s.error.issues, fo, t, e), !Array.isArray(t.scenes)))
    return;
  const r = Array.isArray(t.scenes) ? t.scenes : [];
  r.length > W.scenesRecommended && e.warn(["scenes"], `The deck has ${String(r.length)} scenes; up to ${String(W.scenesRecommended)} reads best.`);
  const o = /* @__PURE__ */ new Map(), i = [];
  if (r.forEach((a, c) => {
    const l = e.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const h = a.id;
      if (h === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof h == "string") {
        const d = o.get(h);
        d !== void 0 ? l.error(["id"], `The scene id ${Z(h)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : o.set(h, c);
      }
    }
    const u = aa(a, l, !0, n);
    u && i.push(Bf(u));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Jf(t, e) {
  const n = new tr();
  let s;
  try {
    Wf(t) ? s = Vf(t, n, e) : s = aa(t, n, !1, e);
  } catch (r) {
    n.error([], `The visuals library failed while checking this input (${r instanceof Error ? r.message : String(r)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class qf {
  constructor(e, n) {
    this.value = e, this.isDeck = bo(e);
    const s = bo(e) ? e.scenes : [e];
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
    return n && (r.retiming = n), oi(this.seeds(e), r);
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
function Kf(t, e) {
  const n = t.width > Je.width, s = t.height > Je.height;
  if (!n && !s) return;
  const r = Math.ceil(t.width), o = Math.ceil(t.height), i = [n ? `${String(r)} label sizes wide (the budget is ${String(Je.width)})` : "", s ? `${String(o)} label sizes high (the budget is ${String(Je.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Je.text)} px in a picture of ${Je.picture}.`, a);
}
function ca(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        gs(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const r = t.normalise(s.data), o = n.sink.errors.length;
      if (t.check(s.data, r, n), n.sink.errors.length > o) return;
      const i = t.size?.(r) ?? null;
      return i && Kf(i, n.sink), r;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function De(t, e, n, s, r) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${r} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function gn(t, e, n) {
  if (De(t, [...e, "label"], n.label, W.label, "The label"), De(t, [...e, "sublabel"], n.sublabel, W.sublabel, "The sublabel"), De(t, [...e, "note"], n.note, W.note, "The note"), n.ref && n.ref.length > W.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(W.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > W.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(W.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > W.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(W.dataEntries.recommended)} reads best.`);
    for (const [r, o] of s) {
      const i = String(o);
      i.length > W.valueText.hard ? t.error([...e, "data", r], `The value of ${Z(r)} is ${String(i.length)} characters long as text; the limit is ${String(W.valueText.hard)}.`, "Shorten the value.") : i.length > W.valueText.recommended && t.warn([...e, "data", r], `The value of ${Z(r)} is ${String(i.length)} characters long; up to ${String(W.valueText.recommended)} reads best.`);
    }
  }
}
function Yf(t, e, n) {
  De(t, [...e, "say"], n.say, W.say, '"say"'), De(t, [...e, "part"], n.part, W.part, '"part"'), De(t, [...e, "title"], n.title, W.stepTitle, "The title");
  for (const [r, o] of Object.entries(n.set ?? {}))
    De(t, [...e, "set", r, "badge"], o.badge, W.badge, "The badge"), De(t, [...e, "set", r, "label"], o.label, W.label, "The label"), De(t, [...e, "set", r, "sublabel"], o.sublabel, W.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > W.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(W.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((r, o) => De(t, [...e, "callout", o, "text"], r.text, W.calloutText, "The callout text"));
}
function la(t, e, n) {
  const s = n ? W.stepsInDeckRecommended : W.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function Xf(t) {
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
function Ht(t, e, n, s, r, o = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${r}; the limit is ${String(s.hard)}.`, o) : n > s.recommended && t.warn(e, `${String(n)} ${r}; up to ${String(s.recommended)} reads best.`);
}
function Qf(t, e) {
  return `${t}->${e}`;
}
function ep(t, e, n, s = "edge", r = "edges") {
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
          `Several ${s}s go from ${Z(c.from)} to ${Z(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${Z(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function tp(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function np(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function sp(t, e, n) {
  for (const s of e ?? []) {
    const r = t.get(s);
    r && (r.hidden = !1);
  }
  for (const s of n ?? []) {
    const r = t.get(s);
    r && (r.hidden = !0);
  }
}
function rp(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const r = t.get(n);
      r && (r.mark = s === "none" ? null : s);
    }
}
function vo(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), r = [...e.containers(t)];
  for (; r.length > 0; ) {
    const o = r.shift();
    s.has(o) || (s.add(o), n.push(o), r.push(...e.containers(o)));
  }
  return n;
}
function op(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const r = new Set(t), o = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (r.has(c) || vo(c, e).some((l) => r.has(l))) && o.add(c);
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
      for (const l of vo(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const ip = ["status", "badge", "label", "sublabel"];
class yo {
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
function wo(t, e, n, s = (r) => t.containers(r)) {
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
function ap(t, e, n) {
  const s = e.containers;
  if (!s) return new yo(t, (o) => t.containers(o), !1);
  const r = /* @__PURE__ */ new Map();
  return new yo(
    t,
    (o) => {
      let i = r.get(o);
      return i || (i = s(o, n) ?? t.containers(o), r.set(o, i)), i;
    },
    !0
  );
}
function cp(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function xo(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function lp(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function up(t, e, n) {
  const s = t, r = (d, f, p, m, x, b, w) => {
    const _ = n.gate ? (L) => n.gate(L, m) : null, v = ap(s, n, m), y = (L) => v.containers(L), k = wo(t, f, _, y), O = _ ? wo(t, f, null, y) : k, S = n.drawn, z = S ? new Set([...k].filter((L) => S(L, m, k))) : k, E = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: k,
      placed: O,
      drawn: z,
      graph: v,
      set: p,
      camera: x,
      region: cp(x, m, n),
      focus: E,
      emphasis: op(E, v, k),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((L) => ({ at: L.at, text: L.text })),
      lasting: m,
      moment: n.moment(b, { index: d, lasting: m, visible: k, drawn: z, objects: f, previous: w })
    };
  }, o = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) o.set(d.id, tp(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of o) i.set(d, xo(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = o;
  const h = [r(-1, o, a, c, l, null, null)];
  return e.forEach((d, f) => {
    u = np(u);
    for (const [m, x] of u) {
      const b = i.get(m);
      b && lp(x, b);
    }
    const p = c;
    c = n.lasting(p, d, u, f), i = /* @__PURE__ */ new Map();
    for (const [m, x] of u) i.set(m, xo(x));
    if (sp(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, x]) => [m, { ...x }]));
      for (const [m, x] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const _ of ip) {
          const v = x[_];
          v !== void 0 && (v === null ? w = Object.fromEntries(Object.entries(w).filter(([y]) => y !== _)) : w[_] = v);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, x] of u) {
      const b = a.get(m);
      b && (b.status !== void 0 && (x.status = b.status), b.badge !== void 0 && (x.badge = b.badge), b.label !== void 0 && (x.label = b.label), b.sublabel !== void 0 && (x.sublabel = b.sublabel));
    }
    rp(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), h.push(r(f, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function Ln(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function hp(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function dp(t, e, n, s) {
  return (r) => {
    if (!(r > 0)) return 0;
    if (r >= 1) return 1;
    let o = r;
    for (let i = 0; i < 8; i++) {
      const a = Ln(t, n, o) - r;
      if (Math.abs(a) < 1e-7) break;
      const c = hp(t, n, o);
      if (Math.abs(c) < 1e-6) break;
      o -= a / c;
    }
    if (!(o >= 0 && o <= 1) || Math.abs(Ln(t, n, o) - r) > 1e-5) {
      let i = 0, a = 1;
      o = r;
      for (let c = 0; c < 40; c++) {
        const l = Ln(t, n, o);
        if (Math.abs(l - r) < 1e-7) break;
        l < r ? i = o : a = o, o = (i + a) / 2;
      }
    }
    return Ln(e, s, o);
  };
}
const bn = dp(0.42, 0, 0.58, 1);
function fp(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function ua(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const r = t.prev.graph.containers(e), o = t.cur.graph.containers(e);
  if (!fp(r, o)) return { kind: "template" };
  for (const i of o)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return ua(t, i, n + 1);
  return { kind: "own", id: e };
}
function yr(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const r = t.index.get(e)?.ends;
  if (r && n < 8) {
    for (const o of r)
      if (t.prev.visible.has(o) !== t.cur.visible.has(o) && !(!t.prev.drawn.has(o) && !t.cur.drawn.has(o)) && yr(t, o, n + 1).kind === "template")
        return { kind: "template" };
  }
  return ua(t, e, 0);
}
function pp(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ss(t) {
  return [...new Set(t ?? [])];
}
function mp(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function gp(t, e) {
  const { index: n, prev: s, cur: r } = t, o = [], i = (l) => n.order(l), a = { at: "t0", duration: ge.main }, c = { at: "t0", duration: ge.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === r.drawn.has(l.id)) continue;
    const u = yr(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = r.drawn.has(l.id), d = h ? "appear" : "disappear";
    o.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: pp(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => o.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => o.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), mp(s, r) && o.push({ id: "focus", kind: "focus", targets: Ss(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ss(e.pulse).forEach((l, u) => o.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => o.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && o.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !qa(s.region, r.region)) {
    const l = r.region, u = l.kind === "ids" ? Ss(l.ids) : l.kind === "open" ? [l.id] : [];
    o.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return o;
}
function Kn(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function bp(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Le((e - t) / ge.reduced), still: !0 };
  const s = e - t, r = s % ge.loop / ge.loop, o = s < ge.loop ? Le(s / ge.short) : 1;
  return { phase: r, opacity: o, still: !1 };
}
function vp(t) {
  const { index: e, prev: n, cur: s, timeline: r, motion: o } = t, i = Math.max(0, t.t), a = (h) => nt(r.byId.get(h), i), c = xn(i, o), l = r.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), x = s.drawn.has(d);
    let b = x ? 1 : 0, w = null;
    if (m !== x) {
      w = x ? "appear" : "disappear";
      const O = yr(t, d), S = O.kind === "template" ? t.carried(d, x) : a(`${x ? "appear" : "disappear"}:${O.id}`);
      b = x ? S : 1 - S;
    }
    const _ = (O, S) => {
      const z = r.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`);
      if (z) return nt(z, i);
      if (!S) return 1;
      const E = t.carries?.(d, O);
      return E ? nt(r.byId.get(E), i) : 1;
    }, v = [];
    n.pulse.includes(d) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const y = r.byId.get(`pulse:${d}`);
    if (y) {
      const O = bp(y.start, i, o);
      O && v.push(O);
    }
    const k = !m && x ? Kn(s, d) : Ze(Kn(n, d), Kn(s, d), l);
    u.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? w : null,
      dim: k,
      status: et(f.status, p.status, _("status", f.status !== p.status)),
      badge: et(f.badge, p.badge, _("badge", f.badge !== p.badge)),
      label: et(f.label, p.label, _("label", f.label !== p.label)),
      sublabel: et(f.sublabel, p.sublabel, _("sublabel", f.sublabel !== p.sublabel)),
      mark: et(f.mark, p.mark, _("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return u;
}
function yp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const r of t.index.objects.values()) {
    const o = e.objects.get(r.id);
    o && s.set(r.id, {
      id: r.id,
      visible: e.drawn.has(r.id) ? 1 : 0,
      entering: null,
      dim: Kn(e, r.id),
      status: et(o.status, o.status, 1),
      badge: et(o.badge, o.badge, 1),
      label: et(o.label, o.label, 1),
      sublabel: et(o.sublabel, o.sublabel, 1),
      mark: et(o.mark, o.mark, 1),
      pulses: e.pulse.includes(r.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function wp(t, e, n, s, r) {
  const o = (d) => nt(n.byId.get(d), s), i = xn(s, r), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = o("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: nt(p, s) });
  });
  const l = n.byId.get("camera"), u = nt(l, s), h = r === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? bn(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function xp(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function ha(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % ge.loop / ge.loop;
}
function kp(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === tn.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const $p = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Mp {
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
    if (n.length > 0) return `It is visible at ${Xf(n)}.`;
    const s = this.states.every((o) => o.objects.get(e)?.hidden !== !1), r = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${r ? ` and ${r}` : ""} first.` : r ? `It is not visible at any step. ${as(r)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = $p.exec(e);
    if (!n) return;
    const [, s, r] = n;
    if (!this.index.get(s) || !this.index.get(r)) return;
    const o = this.index.linesAt(s).filter((u) => {
      const h = this.index.ends(u);
      return h !== void 0 && (h[0] === s && h[1] === r || h[0] === r && h[1] === s);
    }), i = [...this.index.types.values()].filter((u) => u.line), a = (u) => (u === void 0 ? i[0]?.noun : this.index.typeOf(u)?.noun) ?? "line";
    if (o.length === 0) return `No ${a(void 0)} joins ${Z(s)} and ${Z(r)}.`;
    const c = o.map((u) => {
      const h = this.index.ends(u);
      return `${Z(u)} (from ${Z(h?.[0] ?? "")} to ${Z(h?.[1] ?? "")})`;
    }), l = a(o[0]);
    return `${o.length === 1 ? `The ${l}` : `The ${l}s`} between ${Z(s)} and ${Z(r)}: ${c.join(", ")}. Use ${o.length === 1 ? "its" : "one of their"} id${o.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, r) {
    const o = this.index.get(n);
    if (!o) {
      this.sink.error(e, `No object with id ${Z(n)}.`, this.lineHint(n) ?? dt(n, r ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${Z(n)} from ${Z(s)}.`);
      return;
    }
    return o;
  }
  visible(e, n, s, r) {
    const o = this.exists(e, n, r);
    if (o) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${Z(n)} is not visible at this step, so ${r === "callout" ? "a callout" : Z(r)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return o;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const r = this.index.get(s);
      if (r && !n.placed.has(s)) return `its ${r.type} ${Z(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${Z(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], r = this.states[e + 1];
    if (!s || !r) return;
    const o = ["steps", e];
    Yf(this.sink, o, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...o, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(h, `${Z(l)} is ${Xt(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${Z(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, r);
          p && this.sink.error(h, `${Z(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${Z(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...o, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const f = as(Xt(h.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...u, m], `${f} has no ${Z(m)} to set.`, `${f} accepts: ${kp(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...u, "status"], `${f} cannot have the status ${Z(p)}.`, `${f} accepts the statuses ${Ie(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...o, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...o, "camera", l], c, r, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...o, "focus", l], c, r, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...o, "pulse", l], c, r, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...o, "callout", l, "at"], c.at, r, "callout"));
  }
}
class bs {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = up(e, n, s), this.kinds = nr(s.kinds ?? []);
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
    return [...gp(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, r, o) {
    const i = this.context(e), a = this.hooks.carries;
    return vp({ ...i, timeline: s, t: n, motion: r, carried: o, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, r) {
    return wp(this.state(e - 1), this.state(e), s, n, r);
  }
  settled(e, n, s, r = !0) {
    const o = r ? xn(n, s) : 0, i = this.state(e);
    return { objects: yp({ index: this.index }, i, o), common: xp(i, o) };
  }
  refs(e) {
    return new Mp(this.index, this.states, e, this.hooks);
  }
}
class da {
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
const _p = [
  { name: "node", line: !1, hideable: !0, patch: { status: tn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: br, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Sp = "";
function Rt(t) {
  return t ?? Sp;
}
class wr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = zs(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new da(_p);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, r) {
    const o = { owner: n, direction: e.direction, depth: s, path: r, nodes: [], edges: [], groups: [] };
    this.levels.set(Rt(n), o);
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
    return this.levels.get(Rt(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, r = 0;
    for (; s !== null && r++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(zs(e, n)) ?? [], ...this.edgesByPair.get(zs(n, e)) ?? []].sort((s, r) => this.index.order(s) - this.index.order(r));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function zs(t, e) {
  return `${t}\0${e}`;
}
function mt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function vn(t, e, n) {
  const s = mt(n);
  if (s === null) return !1;
  const r = t.get(e);
  return r?.type === "edge" && r.level === (t.get(s)?.level ?? null) && r.ends !== null && (r.ends[0] === s || r.ends[1] === s);
}
function zp(t, e, n) {
  const s = mt(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : vn(t, e, n);
}
function Ep(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Op(t, e, n) {
  const s = [];
  for (let r = 0; r + 1 < e.length; r++) {
    const o = e[r] ?? "", i = e[r + 1] ?? "", a = t.edgesJoining(o, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === o) ?? a[0] ?? null;
    s.push({ from: o, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === o });
  }
  return s;
}
function ko(t, e) {
  const n = Ep(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function fa(t) {
  return {
    initial: () => ko(t, null),
    lasting: (e, n) => n.open === void 0 ? e : ko(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, r) => ({
        index: r,
        path: [...s.path],
        hops: Op(t, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${Z(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${Z(s)} with "open"`;
    },
    drawn: (e, n) => zp(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${Z(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: ge.packetPerEdge * Math.max(1, o.path.length - 1), withPrevious: o.withPrevious, arrives: o.path[o.path.length - 1] ?? null }
        });
      return r;
    }
  };
}
function ft(t) {
  return t === null ? "at the top level" : `inside ${Z(t)}`;
}
function Tp(t) {
  const e = [], n = (s, r, o, i) => {
    e.push({ level: s, owner: r, depth: o, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, o + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function pa(t, e, n) {
  ep(n, e, t.edges ?? []), t.nodes.forEach((s, r) => {
    s.inside && pa(s.inside, [...e, "nodes", r, "inside"], n);
  });
}
function Ap(t, e, n) {
  for (const r of t.index.duplicates)
    n.error([...r.path, "id"], `The id ${Z(r.id)} is already used at ${hs(r.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const r of Tp(e)) {
    const o = r.level.nodes.map((a) => a.id), i = r.level.groups.map((a) => a.id);
    r.depth > W.insideDepth.hard ? n.error(r.path, `Inner flows nest at most ${String(W.insideDepth.hard)} levels deep; this one is at level ${String(r.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : r.depth > W.insideDepth.recommended && n.warn(r.path, `This inner flow is at level ${String(r.depth)}; one level of "inside" reads best.`), Ht(n, [...r.path, "nodes"], r.level.nodes.length, W.nodesPerLevel, "nodes on one level"), Ht(n, [...r.path, "edges"], r.level.edges.length, W.edgesPerLevel, "edges on one level"), Ht(n, [...r.path, "groups"], r.level.groups.length, W.groupsPerLevel, "groups on one level"), r.level.nodes.forEach((a, c) => {
      const l = [...r.path, "nodes", c];
      if (gn(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${Z(a.group)} ${ft(r.owner)}.`, dt(a.group, i) ?? (i.length > 0 ? `Groups here: ${Ie(i)}.` : `Add the group to "groups" ${ft(r.owner)}.`)) : u.level !== r.owner && n.error([...l, "group"], `The group ${Z(a.group)} is ${ft(u.level)}, but this node is ${ft(r.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), r.level.edges.forEach((a, c) => {
      const l = [...r.path, "edges", c];
      gn(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${Z(h)} is ${Xt(d.type)}, not a node.`, "Edges join nodes.") : d.level !== r.owner && n.error([...l, u], `The node ${Z(h)} is ${ft(d.level)}, but this edge is ${ft(r.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${Z(h)}.`, dt(h, o) ?? `Nodes ${ft(r.owner)}: ${Ie(o)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), r.level.groups.forEach((a, c) => gn(n, [...r.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Ht(n, ["nodes"], s, W.nodesPerScene, "nodes in the scene, all levels together");
}
class Pp {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...r, "open"], `${Z(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${Ie(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...r, "open"], `${Z(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const o = n.send ?? [];
    o.length > W.packetsPerStep.recommended && this.refs.sink.warn([...r, "send"], `${String(o.length)} packets in one step; up to ${String(W.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), o.forEach((i, a) => this.checkPacket([...r, "send", a], i, a, s));
  }
  checkPacket(e, n, s, r) {
    const o = this.refs.sink;
    De(o, [...e, "label"], n.label, W.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && o.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], f = this.model.get(u);
      if (!f) {
        o.error(d, `No node with id ${Z(u)}.`, dt(u, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        o.error(d, `${Z(u)} is ${Xt(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        o.error(d, `${Z(u)} is ${ft(f.level)}, but the packet starts ${ft(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        o.error(d, `The path visits ${Z(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      r.drawn.has(u) || (o.error(d, `${Z(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, r)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", f = this.model.edgesJoining(h, d);
        f.some((p) => r.drawn.has(p)) || (f.length > 0 ? o.error([...e, "path", u + 1], `The edge between ${Z(h)} and ${Z(d)} is not visible at this step.`, `Show ${Z(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : o.error([...e, "path", u + 1], `No edge joins ${Z(h)} and ${Z(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Rp(t, e, n) {
  const s = n.sink;
  pa(t, [], s);
  const r = new wr(e);
  Ap(r, e, s), De(s, ["title"], e.title, W.sceneTitle, "The title"), De(s, ["summary"], e.summary, W.summary, "The summary"), la(s, e.steps.length, n.inDeck);
  const o = new bs(r.index, e.steps, fa(r)), i = new Pp(r, o.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: r, states: o.states };
}
function $o(t, e, n) {
  return vn(t, e, n) ? mt(n) : null;
}
function ma(t, e, n, s, r) {
  const o = /* @__PURE__ */ new Map();
  if (mt(e) === null && mt(n) === null) return o;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = $o(t, i.id, e), c = $o(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, s), u(c, r)), o.set(i.id, l);
  }
  return o;
}
function Ip(t, e, n, s, r, o) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = r.byId.get("open"), u = l ? nt(l, i) : 1, h = e.objectFrames(n, i, r, o, (_, v) => o === "reduced" ? u : Le(v ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const _ of t.objects.values()) {
    if (!_.hasInside) continue;
    const v = a.lasting.openNodes.has(_.id), y = c.lasting.openNodes.has(_.id);
    let k = y ? 1 : 0;
    l && v !== y && (o === "reduced" ? k = y ? u : 1 - u : k = y ? bn(Le(2 * u)) : 1 - bn(Le(2 * u - 1))), d.set(_.id, k);
  }
  const f = l ? o === "reduced" ? 1 - u : 1 - Le(2 * u) : 0, p = l ? o === "reduced" ? u : Le(2 * u - 1) : 1, m = ma(t, a.lasting, c.lasting, f, p), x = /* @__PURE__ */ new Map(), b = [];
  for (const _ of c.moment.packets) {
    const v = r.byId.get(`packet:${String(_.index)}`);
    if (!v) continue;
    const y = t.get(_.path[0] ?? "")?.level ?? null, k = { key: `packet:${String(_.index)}`, level: y, hops: _.hops, label: _.label, tone: _.tone };
    if (o === "reduced") {
      if (i < v.start) continue;
      const S = Le((i - v.start) / ge.reduced);
      b.push({ ...k, fraction: 1, opacity: S, still: !0 });
      for (const z of _.hops) z.edge !== null && x.set(z.edge, Math.max(x.get(z.edge) ?? 0, S));
      continue;
    }
    const O = ec(r, v, i);
    O !== null && b.push({ ...k, fraction: bn(O), opacity: 1, still: !1 });
  }
  let w = o === "full" && (b.length > 0 || r.packetSpan !== null || c.pulse.length > 0);
  if (o === "full" && !w) {
    for (const [_, v] of c.objects)
      if (v.status === "busy" && c.drawn.has(_)) {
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
    highlight: x,
    packets: b,
    busyPhase: ha(i, o)
  };
}
function Mo(t, e, n, s, r, o) {
  const i = e.state(n), a = e.settled(n, s, r, o), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: r, objects: a.objects, open: c, forms: ma(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function jp(t, e) {
  const n = 1 - e, s = n * n * n, r = 3 * n * n * e, o = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + r * t[1].x + o * t[2].x + i * t[3].x, y: s * t[0].y + r * t[1].y + o * t[2].y + i * t[3].y };
}
class ga {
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
function Cp(t, e = 16) {
  const n = [];
  return t.forEach((s, r) => {
    for (let o = r === 0 ? 0 : 1; o <= e; o++) n.push(jp(s, o / e));
  }), n;
}
function Ct(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, r = -1 / 0;
  for (const o of t)
    e = Math.min(e, o.x), n = Math.min(n, o.y), s = Math.max(s, o.x + o.width), r = Math.max(r, o.y + o.height);
  return { x: e, y: n, width: s - e, height: r - n };
}
function Ve(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function Lt(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Dn(t, e, n) {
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
const wt = [0, 1];
function on(t, e, n, s, r) {
  const o = r.x + r.width, i = r.y + r.height;
  if (t < r.x && n < r.x || t > o && n > o || e < r.y && s < r.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return wt[0] = 0, wt[1] = 1, !Dn(-a, t - r.x, wt) || !Dn(a, o - t, wt) || !Dn(-c, e - r.y, wt) || !Dn(c, i - e, wt) ? !1 : wt[1] - wt[0] > 0.02;
}
const Vs = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', ba = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', F = {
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
function Np(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? ba : Vs}`;
}
function Zp(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const va = "http://www.w3.org/2000/svg", _o = /* @__PURE__ */ new WeakMap();
function $(t) {
  return (Math.round(t * 100) / 100).toString();
}
function H(t, e, n) {
  let s = _o.get(t);
  s || (s = /* @__PURE__ */ new Map(), _o.set(t, s));
  const r = n === null ? null : typeof n == "number" ? $(n) : n, o = s.get(e);
  if (r === null) {
    if (o === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  o !== r && (s.set(e, r), t.setAttribute(e, r));
}
function ee(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  H(t, "opacity", n === 1 ? null : n), H(t, "visibility", n === 0 ? "hidden" : null);
}
function Lp(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function I(t, e, n = {}, s) {
  const r = t.createElementNS(va, e);
  for (const [o, i] of Object.entries(n)) H(r, o, i);
  return s && s.appendChild(r), r;
}
function qe(t, e, n = 1) {
  const s = `translate(${$(t)} ${$(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const Dp = 0.35, yn = { height: 19, pad: 16, overhang: 8 };
function Tn(t, e) {
  return Math.ceil(e.width(t, F.badge)) + yn.pad;
}
function st(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function vs(t) {
  return 1 - (1 - Dp) * t.dim;
}
function Qt(t, e, n, s, r) {
  const o = Math.min(r, n / 2, s / 2);
  return `M${$(t + o)} ${$(e)}H${$(t + n - o)}A${$(o)} ${$(o)} 0 0 1 ${$(t + n)} ${$(e + o)}V${$(e + s - o)}A${$(o)} ${$(o)} 0 0 1 ${$(t + n - o)} ${$(e + s)}H${$(t + o)}A${$(o)} ${$(o)} 0 0 1 ${$(t)} ${$(e + s - o)}V${$(e + o)}A${$(o)} ${$(o)} 0 0 1 ${$(t + o)} ${$(e)}Z`;
}
function gt(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const an = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class xr {
  constructor(e, n, s = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(I(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, r) => {
      const o = e[r];
      if (!o) {
        ee(s, 0);
        return;
      }
      const i = o.still ? an.still : an.start + an.grow * o.phase, a = n(i);
      H(s, "d", a.d), H(s, "transform", a.transform ?? null), ee(s, (o.still ? an.alphaStill : an.alpha * (1 - o.phase)) * o.opacity);
    });
  }
}
class _t {
  constructor(e, n, s, r) {
    this.doc = e, this.order = s, this.build = r, this.group = I(e, "g", {}, n);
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
    H(this.group, "transform", `${qe(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const r = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && r.set(e.from, (r.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && r.set(e.to, (r.get(e.to) ?? 0) + e.p);
    for (const [o, i] of this.cache) r.has(o) || ee(i.element, 0);
    for (const [o, i] of r) {
      const a = this.get(o);
      a && (ee(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (s - l * 0.16));
        H(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, u)), ee(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class kr {
  constructor(e, n, s) {
    this.env = s, this.group = I(e, "g", {}, n);
    for (let r = 0; r < 2; r++) {
      const o = I(e, "g", {}, this.group), i = I(e, "rect", { class: "rv-badge-box", height: yn.height, y: -19 / 2, rx: yn.height / 2 }, o), a = I(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, o);
      this.pills.push({ root: o, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    H(this.group, "transform", qe(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([r, o], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (r === null || o <= 0) {
        ee(a.root, 0);
        return;
      }
      a.value !== r && (a.value = r, a.text.textContent = r, a.width = Tn(r, this.env.measure));
      const c = n.align === "end" ? yn.overhang - a.width : -8;
      H(a.box, "x", c), H(a.box, "width", a.width), H(a.text, "x", c + a.width / 2), ee(a.root, o);
    });
  }
}
function Se(t, e, n, s) {
  const r = { d: n };
  return s && (r.class = s), I(t, "path", r, e);
}
function ya(t, e) {
  const n = I(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Se(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), I(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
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
      I(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Se(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Se(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Se(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Se(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      I(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Se(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      I(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), I(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), I(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Se(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      I(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Se(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      I(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function $r(t, e) {
  const n = I(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      I(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      I(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let r = 0; r < 3; r++) s.push(I(t, "circle", { cx: -6 + r * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      I(t, "circle", { r: 8, class: "rv-chip" }, n), Se(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      I(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Se(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      I(t, "circle", { r: 8, class: "rv-chip" }, n), Se(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function Mn(t, e) {
  const n = I(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      I(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Se(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      I(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Se(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      I(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Se(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Fp(t) {
  const e = I(t, "g", { class: "rv-open-sign" });
  I(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    I(t, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function Up(t) {
  const e = I(t, "g", { class: "rv-chevron" });
  return I(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Se(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Gp = new Set("iljtf.,;:'|!()[]{} "), Hp = new Set("mwMW@%");
function Wp(t) {
  return t === " " || Gp.has(t) ? 0.3 : Hp.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const _n = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Wp(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function Bp(t) {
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
  if (!e) return _n;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(r, o) {
      const i = Np(o), a = `${i}\0${r}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(r).width;
      return s.set(a, l), l;
    }
  };
}
function Ye(t, e, n, s) {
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
function Sn(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, n.width(r, e));
  return s;
}
class bt {
  constructor(e, n, s, r, o) {
    this.doc = e, this.font = r, this.measure = o, this.group = I(e, "g", {}, n), this.text = I(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : Ye(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(I(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, r) => Lp(s, this.lines[r] ?? ""));
    }
    H(this.text, "text-anchor", n.anchor), this.spans.forEach((s, r) => {
      H(s, "x", n.x), H(s, "y", n.y + r * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(I(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((r, o) => {
        const i = this.widths[o] ?? 0;
        if (o >= this.lines.length || e <= 0) {
          ee(r, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + o * s.line + s.line / 2 + 0.5;
        H(r, "x1", a - 1), H(r, "x2", a + i + 1), H(r, "y1", c), H(r, "y2", c), ee(r, e);
      });
    }
  }
  opacity(e) {
    ee(this.group, e);
  }
  fill(e) {
    H(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const ke = { length: 8, half: 4.6, back: 1 }, kt = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Vp(t, e, n) {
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
function Jp(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * ke.length, y: n[3].y - s.y * ke.length }, n[2] = { x: n[2].x - s.x * ke.length * 0.5, y: n[2].y - s.y * ke.length * 0.5 });
  let r = "";
  e.forEach((m, x) => {
    x === 0 && (r += `M${$(m[0].x)} ${$(m[0].y)}`), r += `C${$(m[1].x)} ${$(m[1].y)} ${$(m[2].x)} ${$(m[2].y)} ${$(m[3].x)} ${$(m[3].y)}`;
  });
  const o = t.end, i = { x: o.x - s.x * (ke.length + ke.back), y: o.y - s.y * (ke.length + ke.back) }, a = { x: -s.y, y: s.x }, c = `M${$(o.x)} ${$(o.y)}L${$(i.x + a.x * ke.half)} ${$(i.y + a.y * ke.half)}L${$(i.x - a.x * ke.half)} ${$(i.y - a.y * ke.half)}Z`, l = Cp(t.segments, kt.samples);
  let u = 0, h = 1 / 0;
  l.forEach((m, x) => {
    const b = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    b < h && (h = b, u = x);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, f = l[Math.min(l.length - 1, u + 1)] ?? t.mid, p = new ga(l);
  return { samples: l, line: r, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Mr {
  constructor(e, n, s, r, o, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = r, this.style = o, this.labelBox = i, this.geometry = Jp(r), this.root = I(e, "g", { class: c, "data-id": s }, n), this.highlight = I(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = I(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: I(e, "path", { class: `rv-edge-line rv-s-${o}`, d: this.geometry.line }, this.root),
        arrow: I(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new bt(e, this.root, "rv-edge-label", F.edgeLabel, a.measure)), this.extra = I(e, "g", {}, this.root), this.mark = new _t(e, this.root, Yt, (l, u) => ({ element: Mn(l, u), dots: [] })), this.status = new _t(e, this.root, br, (l, u) => u === "active" ? { element: Up(l), dots: [] } : u === "error" || u === "off" ? $r(l, u) : null);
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
      x: Ze(n.label.x, n.labelAside.x, s),
      y: Ze(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const r = e.visible * vs(e) * s;
    if (ee(this.root, r), r <= 0) return;
    ee(this.highlight, n);
    const o = st(e.status, "active");
    gt(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, H(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), H(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), H(m.line, "style", o > 0 ? `stroke-width: ${$((this.style === "data" ? kt.dataWidth : kt.width) + kt.activeExtra * o)}px` : null), ee(m.line, f), ee(m.arrow, f));
    });
    const i = st(e.mark, "removed"), a = this.labelRect(1 - st(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    gt(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const x = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, w = x ? a.x + c + (a.width - c - b) / 2 : a.x + c;
      m.set(d, { x: w, y: a.y, anchor: "start", width: b + 1, line: F.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + kt.markInset, y: a.y + F.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? kt.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: kt.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(I(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = kt.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        ee(d, 0);
        return;
      }
      H(d, "style", `stroke-width: ${$(p.still ? h.still : h.start + h.grow * p.phase)}px`), ee(d, (p.still ? h.alphaStill : h.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const le = {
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
function So(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (r.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (r.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], x = n.get(m.id) ?? [];
      if (m.next >= x.length) {
        r.set(m.id, 2), p.pop();
        continue;
      }
      const b = x[m.next++], w = r.get(b.to) ?? 0;
      w === 1 ? s.add(b.id) : w === 0 && (r.set(b.to, 1), p.push({ id: b.to, next: 0 }));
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
  for (let f = 0; f < P.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const x = i.get(m) ?? [], b = o.get(m) ?? [];
      if (x.length === 0 && b.length === 0) continue;
      const w = x.length > 0 ? Math.max(...x.map((k) => h.get(k) ?? 0)) + 1 : -1 / 0, _ = b.length > 0 ? Math.min(...b.map((k) => h.get(k) ?? 0)) - 1 : 1 / 0;
      if (w > _) continue;
      const v = [...x.map((k) => (h.get(k) ?? 0) + 1), ...b.map((k) => (h.get(k) ?? 0) - 1)].sort((k, O) => k - O), y = v[Math.floor((v.length - 1) / 2)] ?? 0;
      h.set(m, Math.min(_, Math.max(w, y)));
    }
  }
  const d = Math.min(0, ...h.values());
  for (const [f, p] of h) h.set(f, p - d);
  return { rank: h, reversed: s };
}
function wa(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), r = new Set(t.groups.map((S) => S.id)), o = /* @__PURE__ */ new Map();
  for (const S of t.nodes) o.set(S.id, e === "units" && S.group !== null && r.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const z = o.get(S.id);
    c.has(z) || (c.add(z), a.push(z));
  }
  const l = [];
  for (const S of i) {
    const z = o.get(S.from), E = o.get(S.to);
    z !== E && l.push({ id: S.id, from: z, to: E });
  }
  const u = So(a, l), h = /* @__PURE__ */ new Set();
  for (const S of l)
    h.add(S.from), h.add(S.to);
  const d = a.filter((S) => !h.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...u.rank].filter(([E]) => h.has(E)).map(([, E]) => E)) + 1, z = h.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((E, L) => u.rank.set(E, L % Math.max(1, z)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const z = t.nodes.filter((V) => o.get(V.id) === S).map((V) => V.id), E = new Set(z), L = i.filter((V) => E.has(V.from) && E.has(V.to)).map((V) => ({ id: V.id, from: V.from, to: V.to })), Y = So(z, L);
    let U = 0;
    for (const V of z) {
      const oe = Y.rank.get(V) ?? 0;
      p.set(V, oe), U = Math.max(U, oe);
    }
    f.set(S, U + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const z = u.rank.get(S) ?? 0;
    m.set(z, Math.max(m.get(z) ?? 1, f.get(S) ?? 1));
  }
  const x = /* @__PURE__ */ new Map(), b = [];
  let w = 0;
  for (const S of [...m.keys()].sort((z, E) => z - E))
    x.set(S, w), w > 0 && b.push(w), w += m.get(S) ?? 1;
  const _ = /* @__PURE__ */ new Map();
  for (const S of n) {
    const z = o.get(S);
    _.set(S, (x.get(u.rank.get(z) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const S of i) (_.get(S.from) ?? 0) > (_.get(S.to) ?? 0) && v.add(S.id);
  const y = Math.max(0, w - 1);
  if (e === "units") return { rank: _, reversed: v, breaks: b, maxRank: y };
  const k = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !r.has(S.group)) continue;
    const z = _.get(S.id) ?? 0, E = k.get(S.group);
    k.set(S.group, E ? [Math.min(E[0], z), Math.max(E[1], z)] : [z, z]);
  }
  const O = [];
  for (let S = 1; S <= y; S++) [...k.values()].some(([z, E]) => z < S && S <= E) || O.push(S);
  return { rank: _, reversed: v, breaks: O, maxRank: y };
}
function It(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? P.nodeGap : n(t) || n(e) ? (P.nodeGap + P.dummyGap) / 2 : P.dummyGap;
}
function qp(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), r = new Set(t.groups.map((g) => g.id));
  for (const { node: g, layer: T } of t.nodes) {
    const C = e ? g.height : g.width, R = { key: `n:${g.id}`, kind: "node", layer: T, c: C, m: e ? g.width : g.height, anchor: C / 2, group: g.group !== null && r.has(g.group) ? g.group : null, node: g, pos: 0, offset: 0 };
    n.push(R), s.set(R.key, R);
  }
  for (const g of t.anchors) {
    const T = Math.max(P.thin, P.corridorShare * g.corridor), C = { key: g.key, kind: "anchor", layer: g.layer, c: T, m: 0, anchor: T / 2, group: null, pos: 0, offset: 0, ...g.pin ? { pin: g.pin } : {} };
    n.push(C), s.set(C.key, C);
  }
  const o = /* @__PURE__ */ new Map();
  for (const g of n) {
    if (g.group === null) continue;
    const T = o.get(g.group);
    o.set(g.group, T ? { first: Math.min(T.first, g.layer), last: Math.max(T.last, g.layer) } : { first: g.layer, last: g.layer });
  }
  const i = Math.min(0, ...n.map((g) => g.layer));
  for (const g of t.groups)
    o.has(g.id) || (n.push({ key: `h:${g.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: g.id, pos: 0, offset: 0 }), o.set(g.id, { first: i, last: i }));
  const a = [];
  for (const g of t.edges) {
    const T = s.get(g.from), C = s.get(g.to);
    if (!T || !C || T.layer >= C.layer) continue;
    const R = g.edge, D = T.group, j = C.group, N = T.layer, X = C.layer, te = (N + X) / 2;
    let pe = N + 1;
    for (let ae = N + 1; ae < X; ae += 2) Math.abs(ae - te) < Math.abs(pe - te) && (pe = ae);
    const xe = [T];
    let Ce = null, at = null;
    const Ee = Math.max(P.lineHalf, P.corridorShare * 0.5 * R.corridor);
    for (let ae = N + 1; ae < X; ae++) {
      let Ae = null;
      const Pt = D !== null ? o.get(D) : void 0, yt = j !== null ? o.get(j) : void 0;
      if (D !== null && D === j) Ae = D;
      else {
        const Fe = Pt !== void 0 && ae <= Pt.last, sn = yt !== void 0 && ae >= yt.first;
        Fe && sn ? Ae = ae - N <= X - ae ? D : j : Fe ? Ae = D : sn && (Ae = j);
      }
      let ct;
      if (ae === pe && g.labelled && R.label) {
        const Fe = R.labelGap + R.statusRoom;
        ct = e ? { key: `l:${R.id}`, kind: "label", layer: ae, c: R.label.height + Fe + Ee, m: R.label.width + 2 * P.labelPadMain, anchor: R.label.height + Fe, group: Ae, pos: 0, offset: 0 } : { key: `l:${R.id}`, kind: "label", layer: ae, c: Ee + Fe + R.label.width, m: R.label.height + 2 * P.labelPadMain, anchor: Ee, group: Ae, pos: 0, offset: 0 }, Ce = ct;
      } else {
        const Fe = Math.max(P.thin, P.corridorShare * R.corridor);
        ct = { key: `d:${R.id}:${String(ae)}`, kind: "dummy", layer: ae, c: Fe, m: 0, anchor: Fe / 2, group: Ae, pos: 0, offset: 0 };
      }
      ae === pe && (at = ct), n.push(ct), xe.push(ct);
    }
    xe.push(C), a.push({ id: R.id, edge: R, elements: xe, labelEl: Ce, midEl: at ?? T });
  }
  const c = new Map(t.groups.map((g) => [g.id, g.labelWidth])), l = t.flip === !0 && !e, u = e || l ? 0 : P.groupHeader, h = l ? P.groupHeader : 0;
  if (!e)
    for (const [g, T] of o) {
      const C = l ? a.some((D) => D.elements.some((j, N) => N + 1 < D.elements.length && j.layer === T.last && j.group === g && D.elements[N + 1].group !== g)) : a.some((D) => D.elements.some((j, N) => N > 0 && j.layer === T.first && j.group === g && D.elements[N - 1].group !== g)), R = l ? T.last : T.first;
      C && n.push({ key: `t:${g}`, kind: "title", layer: R, c: c.get(g) ?? 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((g) => g.layer)), f = Math.max(...n.map((g) => g.layer));
  for (const [g, T] of o)
    for (let C = T.first; C <= T.last; C++)
      n.some((R) => R.layer === C && R.group === g) || n.push({ key: `h:${g}:${String(C)}`, kind: "hold", layer: C, c: 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const g of n) p[g.layer - d]?.push(g);
  const m = (g) => g - d, x = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), _ = (g, T, C) => {
    let R = w.get(g);
    R || (R = /* @__PURE__ */ new Map(), w.set(g, R)), R.set(T, C);
  };
  for (const g of a)
    for (let T = 0; T + 1 < g.elements.length; T++) {
      const C = g.elements[T], R = g.elements[T + 1];
      b.set(C, [...b.get(C) ?? [], R]), x.set(R, [...x.get(R) ?? [], C]);
      const D = C.kind !== "node" && R.kind !== "node" ? 8 : C.kind !== "node" || R.kind !== "node" ? 2 : 1;
      _(C, R, D), _(R, C, D);
    }
  const v = t.nodes.map(({ node: g }) => s.get(`n:${g.id}`)).filter((g) => g !== void 0);
  Qp(p, x, b, v, a);
  const y = /* @__PURE__ */ new Map();
  for (const [g, T] of o) y.set(g, { group: g, first: T.first, last: T.last, members: n.filter((C) => C.group === g), size: 0, top: 0 });
  tm(p, a, y, m), nm(a);
  for (const g of y.values()) sm(g, p, m, x, b, w, e, c.get(g.group) ?? 0);
  rm(p, y, x, b, w);
  const k = (g) => {
    if (g.group !== null) {
      const T = y.get(g.group);
      if (T) return T.top + g.offset;
    }
    return g.pos;
  };
  om(a, p, m, y, k);
  const O = im(a, k), S = /* @__PURE__ */ new Map();
  for (const g of a) {
    const T = g.elements[0], C = g.elements[g.elements.length - 1], R = [{ layer: T.layer, m: 0, c: O.get(`out:${g.id}`) ?? k(T) + T.anchor, el: T, side: "start" }];
    for (let D = 1; D + 1 < g.elements.length; D++) {
      const j = g.elements[D], N = k(j) + j.anchor;
      j.kind === "label" ? R.push({ layer: j.layer, m: 0, c: N, el: j, side: "start" }, { layer: j.layer, m: 0, c: N, el: j, side: "end" }) : R.push({ layer: j.layer, m: 0, c: N, el: j, side: "through" });
    }
    R.push({ layer: C.layer, m: 0, c: O.get(`in:${g.id}`) ?? k(C) + C.anchor, el: C, side: "end" });
    for (let D = 1; D < R.length; D++) {
      const j = R[D], N = R[D - 1];
      (j.el.kind === "dummy" && Math.abs(j.c - N.c) < P.snap || Math.abs(j.c - N.c) < 0.5) && (j.c = N.c);
    }
    for (let D = R.length - 2; D > 0; D--) {
      const j = R[D], N = R[D + 1];
      j.el.kind === "dummy" && Math.abs(j.c - N.c) < P.snap && (j.c = N.c);
    }
    for (let D = 1; D < R.length; D++) {
      const j = R[D], N = R[D - 1];
      j.el.kind === "node" && Math.abs(j.c - N.c) < 2 && (j.c = N.c);
    }
    S.set(g.id, R);
  }
  const z = [];
  for (const [g, T] of S)
    for (let C = 0; C + 1 < T.length; C++) {
      const R = T[C], D = T[C + 1];
      R.layer === D.layer || Math.abs(R.c - D.c) < 0.5 || z.push({ chain: g, index: C, layer: R.layer, a: R, b: D, lo: 0, hi: 0, lane: 0 });
    }
  const E = /* @__PURE__ */ new Map();
  for (const g of z) E.set(g.layer, [...E.get(g.layer) ?? [], g]);
  const L = /* @__PURE__ */ new Map(), Y = (g, T) => g.el.kind === "node" ? T === "start" ? P.startClear : P.endClear : g.el.kind === "label" ? P.corner : 0;
  for (const [g, T] of E) {
    const C = Kp(T.map((D) => [Math.min(D.a.c, D.b.c) - P.laneGap / 2, Math.max(D.a.c, D.b.c) + P.laneGap / 2]));
    let R = Math.max(...T.map((D) => Y(D.a, "start") + Y(D.b, "end"))) + 2 * P.corner + (C - 1) * P.laneGap;
    for (const D of y.values())
      D.last === g && (R += P.groupPad + P.bendClear + h), D.first === g + 1 && (R += P.groupPad + P.bendClear + u);
    L.set(m(g + 1), R);
  }
  const U = p.map((g) => Math.max(0, ...g.map((T) => T.m))), V = /* @__PURE__ */ new Map(), oe = /* @__PURE__ */ new Map();
  for (const g of y.values())
    V.set(g.group, P.groupPad + u), oe.set(g.group, P.groupPad + h);
  const ne = [...y.values()].map((g) => ({ ...g, first: m(g.first), last: m(g.last) })), re = [];
  for (const g of a) {
    const T = g.elements[0], C = g.elements[g.elements.length - 1], R = g.edge.run ?? 0;
    R > 0 && T.kind === "node" && C.kind === "node" && re.push({ a: m(T.layer), b: m(C.layer), half: (T.m + C.m) / 2, run: R });
  }
  let Q = Oo(p, U, ne, V, oe, e, L, re);
  if (e) {
    let g = !1;
    for (const T of ne) {
      const C = Eo(T, Q, U, oe) - zo(T, Q, U, V), R = (c.get(T.group) ?? 0) + 2 * P.groupPad;
      if (C < R) {
        const D = (R - C) / 2;
        V.set(T.group, (V.get(T.group) ?? 0) + D), oe.set(T.group, (oe.get(T.group) ?? 0) + D), g = !0;
      }
    }
    g && (Q = Oo(p, U, ne, V, oe, e, L, re));
  }
  const q = (g) => Q[m(g.layer)] ?? 0, ie = /* @__PURE__ */ new Map();
  for (const g of v) ie.set(g.node?.id ?? g.key, { m: q(g) - g.m / 2, c: k(g), mw: g.m, cw: g.c });
  const ce = /* @__PURE__ */ new Map();
  for (const g of ne) {
    const T = zo(g, Q, U, V), C = Eo(g, Q, U, oe);
    let R = 1 / 0, D = -1 / 0;
    for (const te of g.members) {
      if (te.kind === "hold" || te.kind === "title") continue;
      const pe = Q[m(te.layer)] ?? 0;
      R = Math.min(R, pe - te.m / 2), D = Math.max(D, pe + te.m / 2);
    }
    let j = R === 1 / 0 ? T : R - P.groupPad - u, N = D === -1 / 0 ? C : D + P.groupPad + h;
    const X = e ? (c.get(g.group) ?? 0) + 2 * P.groupPad : 0;
    if (N - j < X) {
      const te = (X - (N - j)) / 2;
      j = Math.max(T, j - te), N = Math.min(C, Math.max(N + te, j + X));
    }
    ce.set(g.group, { m: j, c: g.top, mw: N - j, cw: g.size });
  }
  for (const g of S.values())
    for (const T of g) {
      const C = T.el, R = q(C), D = C.node?.attach, j = T.c - k(C);
      C.kind === "node" ? T.m = T.side === "start" ? R + C.m / 2 - (D?.far(j, C.c) ?? 0) : R - C.m / 2 + (D?.near(j, C.c) ?? 0) : C.kind === "label" ? T.m = T.side === "start" ? R - C.m / 2 : R + C.m / 2 : T.m = R;
    }
  const he = /* @__PURE__ */ new Map();
  for (const g of a) for (const T of g.elements) T.kind !== "node" && he.set(T, g.id);
  const it = [...ce.values()];
  for (const g of z) {
    const T = Math.min(g.a.c, g.b.c) - P.bendClear, C = Math.max(g.a.c, g.b.c) + P.bendClear, R = (N, X) => X > T && N < C;
    let D = g.a.m, j = g.b.m;
    g.a.el.kind === "node" ? D = q(g.a.el) + g.a.el.m / 2 + P.startClear : g.a.el.kind === "label" && (D = g.a.m + P.corner), g.b.el.kind === "node" ? j = q(g.b.el) - g.b.el.m / 2 - P.endClear : g.b.el.kind === "label" && (j = g.b.m - P.corner);
    for (const N of p[m(g.a.layer)] ?? [])
      N === g.a.el || N.kind !== "node" && N.kind !== "label" || he.get(N) === g.chain || R(k(N), k(N) + N.c) && (D = Math.max(D, q(N) + N.m / 2 + P.bendClear));
    for (const N of p[m(g.b.layer)] ?? [])
      N === g.b.el || N.kind !== "node" && N.kind !== "label" || he.get(N) === g.chain || R(k(N), k(N) + N.c) && (j = Math.min(j, q(N) - N.m / 2 - P.bendClear));
    for (const N of it) {
      if (!R(N.c, N.c + N.cw)) continue;
      const X = N.m, te = N.m + N.mw;
      X > g.a.m && X < g.b.m && (j = Math.min(j, X - P.bendClear)), te > g.a.m && te < g.b.m && (D = Math.max(D, te + P.bendClear));
    }
    if (j - D < 2) {
      const N = (Q[m(g.a.layer)] ?? 0) + (U[m(g.a.layer)] ?? 0) / 2, X = (Q[m(g.b.layer)] ?? 0) - (U[m(g.b.layer)] ?? 0) / 2, te = Math.min(g.b.m - 1, Math.max(g.a.m + 1, (N + X) / 2));
      D = te - 1, j = te + 1;
    }
    g.lo = D, g.hi = j;
  }
  for (const g of E.values()) Yp(g);
  const se = /* @__PURE__ */ new Map();
  for (const g of a) {
    const T = S.get(g.id) ?? [], C = /* @__PURE__ */ new Map();
    for (const Ee of z) Ee.chain === g.id && C.set(Ee.index, Ee.lane);
    const R = [];
    T.forEach((Ee, ae) => {
      R.push({ m: Ee.m, c: Ee.c });
      const Ae = C.get(ae), Pt = T[ae + 1];
      Ae !== void 0 && Pt && R.push({ m: Ae, c: Ee.c }, { m: Ae, c: Pt.c });
    });
    const D = Xn(Yn(R));
    let j = null, N = null;
    const X = g.edge.label;
    if (X && g.labelEl) {
      const Ee = q(g.labelEl), ae = k(g.labelEl) + g.labelEl.anchor;
      e ? (j = { m: Ee - X.width / 2, c: ae - g.edge.labelGap - X.height, mw: X.width, cw: X.height }, N = { ...j, c: j.c - g.edge.statusRoom }) : (j = { m: Ee - X.height / 2, c: ae + g.edge.labelGap, mw: X.height, cw: X.width }, N = { ...j, c: j.c + g.edge.statusRoom });
    }
    const te = T[0], pe = T[T.length - 1], xe = g.midEl, Ce = T.find((Ee) => Ee.el === xe), at = xe === g.elements[0] || !Ce ? { m: te.m, c: te.c } : { m: q(xe), c: Ce.c };
    se.set(g.id, { cubics: D, first: { m: te.m, c: te.c }, last: { m: pe.m, c: pe.c }, label: j, labelAside: N, mid: at });
  }
  let fe = 1 / 0, M = -1 / 0, G = 1 / 0, K = -1 / 0;
  const B = (g) => {
    fe = Math.min(fe, g.m), M = Math.max(M, g.m + g.mw), G = Math.min(G, g.c), K = Math.max(K, g.c + g.cw);
  };
  for (const g of ie.values()) B(g);
  for (const g of ce.values()) B(g);
  for (const g of se.values()) {
    for (const T of g.cubics) for (const C of T) B({ m: C.m, c: C.c, mw: 0, cw: 0 });
    g.label && B(g.label), g.labelAside && B(g.labelAside);
  }
  for (const g of p) for (const T of g) T.kind === "anchor" && B({ m: q(T), c: k(T), mw: 0, cw: T.c });
  return fe === 1 / 0 && (fe = 0, M = 0, G = 0, K = 0), { nodes: ie, groups: ce, chains: se, extent: { m0: fe, m1: M, c0: G, c1: K } };
}
function Kp(t) {
  const e = [];
  for (const [r, o] of t) e.push([r, 1], [o, -1]);
  e.sort((r, o) => r[0] - o[0] || r[1] - o[1]);
  let n = 0, s = 0;
  for (const [, r] of e)
    n += r, s = Math.max(s, n);
  return Math.max(1, s);
}
function Yp(t) {
  const e = (o) => [Math.min(o.a.c, o.b.c), Math.max(o.a.c, o.b.c)], n = t.slice().sort((o, i) => e(o)[0] - e(i)[0]), s = [];
  let r = -1 / 0;
  for (const o of n) {
    const [i, a] = e(o), c = s[s.length - 1];
    c && i < r + P.laneGap ? (c.push(o), r = Math.max(r, a)) : (s.push([o]), r = a);
  }
  for (const o of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = o.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = o.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], u = Math.max(...l.map((f) => f.lo)), h = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const f = Math.max(0, h - u), p = d > 1 ? Math.min(P.laneGap * 1.5, f / (d - 1)) : 0, m = (u + h) / 2;
      l.forEach((x, b) => {
        x.lane = d === 1 ? (x.lo + x.hi) / 2 : m + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Yn(t) {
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
function zo(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function Eo(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function Oo(t, e, n, s, r, o, i, a = []) {
  const c = [], l = o ? P.minRankGapRight : P.minRankGapDown;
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
      p.first === h && (d = Math.max(d, (s.get(p.group) ?? 0) + P.frameClear)), p.last === h - 1 && (d = Math.max(d, (r.get(p.group) ?? 0) + P.frameClear));
    u += (e[h - 1] ?? 0) / 2 + d + (e[h] ?? 0) / 2;
    for (const p of a) p.b === h && p.a < h && (u = Math.max(u, (c[p.a] ?? 0) + p.half + p.run));
    c.push(u);
  }
  return c;
}
function Xp(t, e, n) {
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
function To(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += Xp(t, e, s);
  return n;
}
function Fn(t, e) {
  let n = 0;
  for (const s of t) for (const r of e) s > r && n++;
  return n;
}
function Qp(t, e, n, s, r) {
  const o = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const x = m.pop();
      if (o.has(x)) continue;
      o.set(x, i++);
      const b = n.get(x) ?? [];
      for (let w = b.length - 1; w >= 0; w--) m.push(b[w]);
    }
  };
  for (const p of t) for (const m of p) m.kind === "anchor" && (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of r) for (const m of p.elements) o.has(m) || o.set(m, i++);
  for (const p of t) for (const m of p) o.has(m) || o.set(m, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const x of t)
      for (const b of x) {
        if (b.group === null) continue;
        const w = m.get(b.group) ?? { sum: 0, n: 0 };
        w.sum += p(b), w.n += 1, m.set(b.group, w);
      }
    for (const [x, b] of m) c.set(x, b.sum / b.n);
  }, u = (p) => o.get(p) ?? 0;
  l(u);
  for (let p = 0; p < t.length; p++) t[p] = Ao(t[p] ?? [], u, c);
  let h = t.map((p) => p.slice()), d = To(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, x = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((y, k) => x.set(y, v.length > 1 ? k / (v.length - 1) : 0.5));
    const b = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const v of b) {
      const y = t[v] ?? [], k = (S) => {
        const E = ((m ? e.get(S) : n.get(S)) ?? []).map((L) => x.get(L)).filter((L) => L !== void 0);
        return E.length === 0 ? x.get(S) ?? 0 : E.reduce((L, Y) => L + Y, 0) / E.length;
      }, O = new Map(y.map((S) => [S, k(S)]));
      t[v] = Ao(y, (S) => O.get(S) ?? 0, c), t[v]?.forEach((S, z, E) => x.set(S, E.length > 1 ? z / (E.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((y, k) => w.set(y, v.length > 1 ? k / (v.length - 1) : 0.5));
    l((v) => w.get(v) ?? 0), em(t, e, n);
    const _ = To(t, n);
    _ < d ? (d = _, h = t.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = h[p] ?? [];
}
function em(t, e, n) {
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
          const d = r(u, e), f = r(h, e), p = r(u, n), m = r(h, n), x = Fn(d, f) + Fn(p, m);
          Fn(f, d) + Fn(m, p) < x && (c[l] = h, c[l + 1] = u, s.set(u, l + 1), s.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function Ao(t, e, n) {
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
function tm(t, e, n, s) {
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
function xa(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(P.portEdge, n.nearStart), Math.max(P.portEdge, n.nearEnd)] : [Math.max(P.portEdge, n.farStart), Math.max(P.portEdge, n.farEnd)] : [P.portEdge, P.portEdge];
}
function ka(t, e) {
  return Math.max(P.portGap, Math.min(P.portCorridorMax, t + e));
}
function nm(t) {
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
      const [l, u] = xa(s.node, i), h = Math.max(0, ...a);
      o = Math.max(o, l + u + (c - 1) * ka(h, h) + (c > 1 ? 0 : 2 * P.portEdge));
    }
    o > s.c + 0.01 && (s.c = Math.ceil(o / 2) * 2, s.anchor = s.c / 2);
  }
}
function sm(t, e, n, s, r, o, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter((_) => c.has(_)));
  for (const w of l) {
    let _ = 0;
    w.forEach((v, y) => {
      y > 0 && (_ += It(w[y - 1], v)), v.offset = _, _ += v.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const _ = w % 2 === 0 ? l : l.slice().reverse();
    for (const v of _)
      v.forEach((y, k) => {
        if (y.kind === "title") return;
        const O = [...s.get(y) ?? [], ...r.get(y) ?? []].filter((U) => c.has(U));
        let S = y.offset;
        if (O.length > 0) {
          let U = 0, V = 0;
          for (const oe of O) {
            const ne = o.get(y)?.get(oe) ?? 1;
            U += ne * (oe.offset + oe.anchor), V += ne;
          }
          S = U / V - y.anchor;
        }
        const z = v[k - 1], E = v[k + 1], L = z ? z.offset + z.c + It(z, y) : -1 / 0, Y = E ? E.offset - y.c - It(y, E) : 1 / 0;
        y.offset = Math.min(Math.max(S, L), Math.max(L, Y));
      });
  }
  const u = l.find((w) => w.some((_) => _.kind === "title")), h = u?.find((w) => w.kind === "title");
  if (u && h) {
    const w = t.members.filter((y) => y.kind !== "hold" && y.kind !== "title");
    h.offset = w.length > 0 ? Math.min(...w.map((y) => y.offset)) : 0;
    let _ = h.offset + h.c, v = h;
    for (const y of u)
      y === h || y.kind === "hold" || (y.offset = Math.max(y.offset, _ + It(v, y)), _ = y.offset + y.c, v = y);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const w of t.members)
    w.kind !== "hold" && (d = Math.min(d, w.offset), f = Math.max(f, w.offset + w.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = P.groupPad + (i ? P.groupHeader : 0);
  let m = f - d;
  const x = i ? P.groupHeader : a;
  let b = 0;
  m < x && (b = (x - m) / 2, m = x);
  for (const w of t.members) w.offset = w.kind === "hold" ? p + b : w.offset - d + p + b;
  t.size = p + m + P.groupPad;
}
function rm(t, e, n, s, r) {
  const o = [], i = /* @__PURE__ */ new Map();
  for (const b of e.values()) {
    const w = { kind: "block", block: b, top: 0 };
    o.push(w);
    for (const _ of b.members) i.set(_, w);
  }
  for (const b of t)
    for (const w of b) {
      if (i.has(w)) continue;
      const _ = { kind: "el", el: w, top: 0 };
      o.push(_), i.set(w, _);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const b of o)
    c.set(b, /* @__PURE__ */ new Map()), l.set(b, /* @__PURE__ */ new Map());
  for (const b of t)
    for (let w = 0; w + 1 < b.length; w++) {
      const _ = b[w], v = b[w + 1], y = i.get(_), k = i.get(v);
      if (y === k) continue;
      const O = y.kind === "block" || k.kind === "block" ? P.blockGap : It(_, v), S = l.get(y)?.get(k) ?? -1 / 0;
      O > S && (l.get(y)?.set(k, O), c.get(k)?.set(y, O));
    }
  const u = new Map(o.map((b) => [b, c.get(b)?.size ?? 0])), h = o.filter((b) => u.get(b) === 0), d = [];
  for (; h.length > 0; ) {
    const b = h.shift();
    d.push(b);
    for (const w of l.get(b)?.keys() ?? []) {
      const _ = (u.get(w) ?? 0) - 1;
      u.set(w, _), _ === 0 && h.push(w);
    }
  }
  if (d.length < o.length) {
    const b = new Set(d);
    for (const w of o) b.has(w) || d.push(w);
  }
  for (const b of d) {
    let w = 0;
    for (const [_, v] of c.get(b) ?? []) w = Math.max(w, _.top + a(_) + v);
    b.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, w] of i) f.set(b, w.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of o) {
    const w = [], _ = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of _)
      for (const y of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const k = i.get(y);
        !k || k === b || w.push({ own: f.get(v) ?? 0, other: k, otherRel: f.get(y) ?? 0, w: r.get(v)?.get(y) ?? 1 });
      }
    p.set(b, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of o) m.set(b, { preds: [...c.get(b) ?? []], succs: [...l.get(b) ?? []] });
  const x = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const w = b % 2 === 0 ? d : x;
    let _ = 0;
    for (const v of w) {
      const y = p.get(v) ?? [];
      if (y.length === 0) continue;
      let k = 0, O = 0;
      for (const U of y)
        k += U.w * (U.other.top + U.otherRel - U.own), O += U.w;
      const S = k / O;
      let z = -1 / 0, E = 1 / 0;
      const L = m.get(v);
      for (const [U, V] of L?.preds ?? []) z = Math.max(z, U.top + a(U) + V);
      for (const [U, V] of L?.succs ?? []) E = Math.min(E, U.top - a(v) - V);
      z > E && (E = z);
      const Y = Math.min(Math.max(S, z), E);
      _ = Math.max(_, Math.abs(Y - v.top)), v.top = Y;
    }
    if (_ < 0.05 && b > 4) break;
  }
  for (const b of o)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function om(t, e, n, s, r) {
  const o = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top + h.size + P.blockGap : r(l) + l.c + It(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top - P.blockGap : r(l) - It(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), f = h[d - 1], p = h[d + 1], m = r(l) + u;
    if (f && o(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const x = l.group !== null ? s.get(l.group) : void 0;
    if (x) {
      const b = l.offset + u;
      if (b < P.groupPad - 0.01 || b + l.c > x.size - P.groupPad + 0.01) return !1;
      l.offset = b;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? r(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : r(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = r(d) + d.anchor, p = [c(u.elements[h - 1]) - f, c(u.elements[h + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < P.straightReach).sort((m, x) => Math.abs(m) - Math.abs(x));
        for (const m of p) if (a(d, m)) break;
      }
}
function im(t, e) {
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
      c.sort((O, S) => O.other - S.other || O.key.localeCompare(S.key));
      const l = e(o), [u, h] = xa(o.node, a), d = o.node?.span?.(a, o.c), f = l + (d ? d[0] : u), p = l + (d ? d[1] : o.c - h), m = Math.min(Math.max(f, l + (o.node?.attach?.centre(o.c) ?? o.c / 2)), Math.max(f, p)), x = c.length;
      if (x === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const b = [];
      for (let O = 0; O + 1 < x; O++) b.push(Math.max(P.portSpread, ka(c[O].corridor, c[O + 1].corridor)));
      const w = b.reduce((O, S) => O + S, 0), _ = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, v = w * _;
      let y = m - v / 2;
      y < f && (y = f), y + v > p && (y = Math.max(f, p - v));
      let k = y;
      c.forEach((O, S) => {
        n.set(O.key, k), k += (b[S] ?? 0) * _;
      });
    }
  return n;
}
function Po(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const Un = 0.5523;
function Xn(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const r = t[s], o = t[s + 1];
    if (!o) {
      Math.hypot(r.m - n.m, r.c - n.c) > 0.01 && e.push(Po(n, r));
      break;
    }
    const i = t[s - 1], a = Math.hypot(r.m - i.m, r.c - i.c), c = Math.hypot(o.m - r.m, o.c - r.c), l = Math.min(P.corner, a / 2, c / 2), u = { m: (r.m - i.m) / (a || 1), c: (r.c - i.c) / (a || 1) }, h = { m: (o.m - r.m) / (c || 1), c: (o.c - r.c) / (c || 1) }, d = { m: r.m - u.m * l, c: r.c - u.c * l }, f = { m: r.m + h.m * l, c: r.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Po(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * Un, c: d.c + u.c * l * Un }, { m: f.m - h.m * l * Un, c: f.c - h.c * l * Un }, f]), n = f;
  }
  return e;
}
function Js(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function am(t) {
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
function qs(t, e, n) {
  const s = t.direction === "right", r = new Set(t.nodes.map((M) => M.id)), i = t.edges.filter((M) => r.has(M.from) && r.has(M.to) && M.from !== M.to).map((M) => {
    const G = e.reversed.has(M.id), K = G ? M.to : M.from, B = G ? M.from : M.to;
    return { edge: M, u: K, v: B, reversed: G, bu: Js(n, e.rank.get(K) ?? 0), bv: Js(n, e.rank.get(B) ?? 0) };
  }), a = i.filter((M) => M.bu !== M.bv), c = (M) => M.bv === M.bu + 1, l = [];
  n.bands.forEach(([M, G], K) => {
    const B = a.some((j) => j.bv === K) ? 1 : 0, g = { right: s, flip: n.bands.length > 1 && K % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, T = /* @__PURE__ */ new Set();
    for (const j of t.nodes) {
      const N = e.rank.get(j.id) ?? 0;
      N < M || N > G || (T.add(j.id), g.nodes.push({ node: j, layer: 2 * (N - M + B) }));
    }
    const C = new Set(t.nodes.filter((j) => T.has(j.id) && j.group !== null).map((j) => j.group));
    g.groups = t.groups.filter((j) => C.has(j.id) || K === 0 && !t.nodes.some((N) => N.group === j.id));
    const R = 2 * (G - M + B + 1), D = (j) => 2 * ((e.rank.get(j) ?? 0) - M + B);
    for (const j of i)
      if (j.bu === K && j.bv === K) g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: `n:${j.v}`, labelled: !0 });
      else if (j.bu === K) {
        const N = `x:${j.edge.id}`, X = c(j);
        g.anchors.push({ key: N, layer: X ? D(j.u) + 2 : R, corridor: j.edge.corridor, ...X ? { pin: "last" } : {} }), g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: N, labelled: !0 });
      } else if (j.bv === K) {
        const N = `e:${j.edge.id}`, X = c(j);
        g.anchors.push({ key: N, layer: X ? D(j.v) - 2 : 0, corridor: j.edge.corridor, ...X ? { pin: "first" } : {} }), g.edges.push({ edge: j.edge, from: N, to: `n:${j.v}`, labelled: !1 });
      }
    l.push(qp(g));
  });
  const u = n.bands.length > 1;
  for (let M = 1; M < l.length; M += 2) u && (l[M] = am(l[M]));
  const h = (M) => M % 2 === 0 ? "high" : "low", d = (M) => M % 2 === 0 ? "low" : "high", f = (M) => h(M.bu) === d(M.bv) && !c(M), p = Math.min(P.gutterLaneMax, Math.max(P.laneGap, ...a.map((M) => P.corridorShare * M.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const M of a) {
    if (f(M)) continue;
    const G = M.bv - 1;
    m.set(G, [...m.get(G) ?? [], M]);
  }
  const x = Math.max(0, ...l.map((M) => M.extent.m1 - M.extent.m0)), b = [];
  let w = 0;
  l.forEach((M, G) => {
    const K = G % 2 === 1 && u ? x - M.extent.m1 : -M.extent.m0;
    b.push({ dm: K, dc: w - M.extent.c0 });
    const B = m.get(G)?.length ?? 0;
    w += M.extent.c1 - M.extent.c0 + 2 * P.gutterPad + Math.max(0, B - 1) * p;
  });
  const _ = (M, G) => ({ m: G.m + (b[M]?.dm ?? 0), c: G.c + (b[M]?.dc ?? 0) }), v = (M, G) => ({ ...G, m: G.m + (b[M]?.dm ?? 0), c: G.c + (b[M]?.dc ?? 0) }), y = (M) => {
    const G = l[M.bu]?.chains.get(M.edge.id);
    return G ? _(M.bu, G.last) : { m: 0, c: 0 };
  }, k = (M) => {
    const G = l[M.bv]?.chains.get(M.edge.id);
    return G ? _(M.bv, G.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const M of ["high", "low"]) {
    const G = a.filter((B) => !c(B) && (h(B.bu) === M || d(B.bv) === M)), K = (B) => f(B) ? Math.abs(k(B).c - y(B).c) : 1 / 0;
    G.sort((B, g) => K(B) - K(g) || y(B).c - y(g).c || B.edge.id.localeCompare(g.edge.id)), G.forEach((B, g) => O.set(`${M}|${B.edge.id}`, M === "high" ? x + P.lanePad + g * P.laneGap : -20 - g * P.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [M, G] of m) {
    const K = (C) => c(C) ? Math.abs(k(C).m - y(C).m) : 1e9 + y(C).c, B = G.slice().sort((C, R) => K(R) - K(C) || C.edge.id.localeCompare(R.edge.id)), g = l[M], T = (b[M]?.dc ?? 0) + (g?.extent.c1 ?? 0) + P.gutterPad;
    B.forEach((C, R) => S.set(C, T + (B.length - 1 - R) * p));
  }
  const z = (M) => s ? { x: M.m, y: M.c } : { x: M.c, y: M.m }, E = (M) => s ? { x: M.m, y: M.c, width: M.mw, height: M.cw } : { x: M.c, y: M.m, width: M.cw, height: M.mw }, L = /* @__PURE__ */ new Map(), Y = /* @__PURE__ */ new Map(), U = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map();
  l.forEach((M, G) => {
    for (const [K, B] of M.nodes) {
      const g = v(G, B);
      L.set(K, E(g));
      const T = e.rank.get(K) ?? 0, C = V.get(T);
      V.set(T, C ? { m0: Math.min(C.m0, g.m), m1: Math.max(C.m1, g.m + g.mw), c0: Math.min(C.c0, g.c), c1: Math.max(C.c1, g.c + g.cw) } : { m0: g.m, m1: g.m + g.mw, c0: g.c, c1: g.c + g.cw });
    }
    for (const [K, B] of M.groups) {
      const g = E(v(G, B));
      Y.has(K) || Y.set(K, g), U.set(K, [...U.get(K) ?? [], g]);
    }
  });
  const oe = (M, G) => G.map((K) => _(M, K)), ne = /* @__PURE__ */ new Map();
  for (const M of i) {
    const G = l[M.bu]?.chains.get(M.edge.id);
    if (!G) continue;
    let K = G.cubics.map((N) => oe(M.bu, N)), B = _(M.bu, G.mid);
    const g = G.label ? v(M.bu, G.label) : null, T = G.labelAside ? v(M.bu, G.labelAside) : null;
    if (M.bu !== M.bv) {
      const N = l[M.bv]?.chains.get(M.edge.id);
      if (!N) continue;
      const X = _(M.bu, G.last), te = _(M.bv, N.first), pe = O.get(`${h(M.bu)}|${M.edge.id}`) ?? x;
      if (c(M)) {
        const xe = S.get(M) ?? (X.c + te.c) / 2;
        K.push(...Xn(Yn([X, { m: X.m, c: xe }, { m: te.m, c: xe }, te]))), G.label || (B = { m: (X.m + te.m) / 2, c: xe });
      } else if (f(M))
        K.push(...Xn(Yn([X, { m: pe, c: X.c }, { m: pe, c: te.c }, te]))), G.label || (B = { m: pe, c: (X.c + te.c) / 2 });
      else {
        const xe = O.get(`${d(M.bv)}|${M.edge.id}`) ?? 0, Ce = S.get(M) ?? X.c;
        K.push(...Xn(Yn([X, { m: pe, c: X.c }, { m: pe, c: Ce }, { m: xe, c: Ce }, { m: xe, c: te.c }, te]))), G.label || (B = { m: pe, c: (X.c + Ce) / 2 });
      }
      K.push(...N.cubics.map((xe) => oe(M.bv, xe)));
    }
    if (M.reversed && (K = K.slice().reverse().map((N) => [N[3], N[2], N[1], N[0]])), K.length === 0) continue;
    const C = K.map((N) => N.map(z)), R = C[C.length - 1];
    let D = { x: R[3].x - R[2].x, y: R[3].y - R[2].y };
    Math.hypot(D.x, D.y) < 0.01 && (D = { x: R[3].x - R[0].x, y: R[3].y - R[0].y });
    const j = Math.hypot(D.x, D.y) || 1;
    ne.set(M.edge.id, {
      id: M.edge.id,
      segments: C,
      mid: z(B),
      axis: s ? "horizontal" : "vertical",
      label: g ? E(g) : null,
      labelAside: T ? E(T) : null,
      start: C[0][0],
      end: R[3],
      endDirection: { x: D.x / j, y: D.y / j }
    });
  }
  let re = 1 / 0, Q = 1 / 0, q = -1 / 0, ie = -1 / 0;
  const ce = (M) => {
    re = Math.min(re, M.x), Q = Math.min(Q, M.y), q = Math.max(q, M.x + M.width), ie = Math.max(ie, M.y + M.height);
  };
  for (const M of L.values()) ce(M);
  for (const M of U.values()) for (const G of M) ce(G);
  for (const M of ne.values()) {
    M.label && ce(M.label), M.labelAside && ce(M.labelAside);
    for (const G of M.segments) for (const K of G) ce({ x: K.x, y: K.y, width: 0, height: 0 });
  }
  re === 1 / 0 && (re = 0, Q = 0, q = 0, ie = 0);
  const he = P.margin - re, it = P.margin - Q, se = (M) => ({ x: M.x + he, y: M.y + it, width: M.width, height: M.height }), fe = (M) => ({ x: M.x + he, y: M.y + it });
  for (const [M, G] of L) L.set(M, se(G));
  for (const [M, G] of Y) Y.set(M, se(G));
  for (const [M, G] of U) U.set(M, G.map(se));
  for (const [M, G] of ne)
    ne.set(M, {
      ...G,
      segments: G.segments.map((K) => K.map(fe)),
      mid: fe(G.mid),
      label: G.label ? se(G.label) : null,
      labelAside: G.labelAside ? se(G.labelAside) : null,
      start: fe(G.start),
      end: fe(G.end)
    });
  return {
    layout: { direction: t.direction, width: q - re + 2 * P.margin, height: ie - Q + 2 * P.margin, nodes: L, groups: Y, groupParts: U, edges: ne, bands: n.bands.length },
    rankExtent: V
  };
}
function Ks(t, e, n) {
  const s = le.height - 2 * le.pad, r = le.height * n - 2 * le.pad;
  return Math.min(le.maxScale, r / Math.max(1, t), s / Math.max(1, e));
}
function cm(t, e) {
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
          if (s.has(d + 1) && e(l, d) >= P.foldUnitShare * a) {
            h = d;
            break;
          }
      }
      c.push([l, h]), l = h + 1;
    }
    if (c.length < 2 || c.length > P.foldMax) continue;
    const u = c.map((h) => h.join("-")).join(",");
    o.has(u) || (o.add(u), i.push({ bands: c }));
  }
  return i;
}
function lm(t, e, n, s) {
  const r = n.direction === "right", o = n.aspect ?? 1, i = (v, y) => {
    let k = 1 / 0, O = -1 / 0, S = 1 / 0, z = -1 / 0;
    for (let E = v; E <= y; E++) {
      const L = t.rankExtent.get(E);
      L && (k = Math.min(k, L.m0), O = Math.max(O, L.m1), S = Math.min(S, L.c0), z = Math.max(z, L.c1));
    }
    return k === 1 / 0 ? { main: 0, cross: 0 } : { main: O - k, cross: z - S };
  }, a = t.layout, c = r ? a.width : a.height, l = r ? a.height : a.width, u = i(0, e.maxRank), h = Math.max(0, c - u.main), d = Math.max(0, l - u.cross), f = (v, y) => r ? Ks(v, y, o) : Ks(y, v, o), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), x = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(c, l), w = [], _ = (v, y) => {
    if (!y) return !0;
    const k = P.foldTie;
    return v.zoom > y.zoom * k ? !0 : y.zoom > v.zoom * k ? !1 : v.wraps !== y.wraps ? v.wraps < y.wraps : v.inner !== y.inner ? v.inner < y.inner : v.plan.bands.length < y.plan.bands.length;
  };
  for (const v of cm(e, (y, k) => i(y, k).main)) {
    let y = 0, k = 0;
    for (const [L, Y] of v.bands) {
      const U = i(L, Y);
      y = Math.max(y, U.main), k += U.cross + d * P.bandSlack;
    }
    const O = v.bands.length;
    k += d * (1 - P.bandSlack) + (O - 1) * (2 * P.gutterPad + P.laneGap), y += h + 2 * P.lanePad + 2 * P.laneGap;
    const S = (L) => Js(v, e.rank.get(L) ?? 0);
    let z = 0, E = 0;
    for (const L of x) {
      if (S(L.from) === S(L.to)) continue;
      z++;
      const Y = m.get(L.from) ?? null;
      Y !== null && Y === (m.get(L.to) ?? null) && E++;
    }
    w.push({ plan: v, zoom: f(y, k), wraps: z, inner: E });
  }
  return w.sort((v, y) => _(v, y) ? -1 : _(y, v) ? 1 : 0), w.filter((v) => v.zoom > b * P.foldEstimateSlack).slice(0, P.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function um(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((r, o) => {
      o === 0 && s.push({ x: r[0].x, y: r[0].y }), s.push({ x: r[3].x, y: r[3].y });
    }), e.push(s);
  }
  return e;
}
function hm(t, e, n, s) {
  const r = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(r) < 1e-9) return !1;
  const o = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / r, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / r;
  return o > 1e-6 && o < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function dm(t) {
  const e = um(t);
  let n = 0, s = 0;
  const r = (t.width + t.height) / 2, o = e.map((l) => {
    let u = 0, h = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, x) => {
      x > 0 && (u += Math.hypot(m.x - l[x - 1].x, m.y - l[x - 1].y)), h = Math.min(h, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += u, u > r && s++, { x0: h, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let u = l + 1; u < e.length; u++) {
      const h = o[l], d = o[u];
      if (h.x1 < d.x0 || d.x1 < h.x0 || h.y1 < d.y0 || d.y1 < h.y0) continue;
      const f = e[l], p = e[u];
      for (let m = 1; m < f.length; m++) {
        const x = f[m - 1], b = f[m], w = Math.min(x.x, b.x), _ = Math.max(x.x, b.x), v = Math.min(x.y, b.y), y = Math.max(x.y, b.y);
        for (let k = 1; k < p.length; k++) {
          const O = p[k - 1], S = p[k];
          Math.max(O.x, S.x) < w || Math.min(O.x, S.x) > _ || Math.max(O.y, S.y) < v || Math.min(O.y, S.y) > y || hm(x, b, O, S) && i++;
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
function fm(t) {
  return t.length + P.scoreLong * t.long + P.scoreCrossing * t.crossings + P.scoreSplit * t.split + P.scoreEmptyFrame * t.emptyFrame;
}
function pm(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? P.readableDefault, s = (c) => Ks(c.width, c.height, e), r = t.nodes.length > P.foldTryNodes, o = t.groups.length === 0 ? ["global"] : r ? ["units"] : ["global", "units"], i = [], a = (c, l, u) => {
    const h = dm(c);
    i.push({ layout: c, mode: l, bands: u, zoom: s(c), quality: h, score: fm(h) });
  };
  for (const c of o) {
    const l = wa(t, c), u = qs(t, l, { bands: [[0, l.maxRank]] });
    if (a(u.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const h = s(u.layout), d = lm(u, l, t), f = t.nodes.length <= P.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      h >= n && p.zoom < h / P.textMuchSmaller || a(qs(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function mm(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), r = n.filter((a) => a.zoom >= s * P.textMuchSmaller), o = Math.min(...r.map((a) => a.score));
    return r.filter((a) => a.score <= o * P.scoreTie + P.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, r) => Math.abs(s.zoom - r.zoom) <= Math.max(s.zoom, r.zoom) * (1 - 1 / P.foldTieClose) ? s.score - r.score : r.zoom - s.zoom)[0];
}
function gm(t) {
  if (t.aspect === void 0) {
    const s = wa(t);
    return qs(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? P.readableDefault, n = pm(t);
  return (mm(n, e) ?? n[0]).layout;
}
function bm(t) {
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
const de = {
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
}, $t = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function cs(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set(), o = s?.[n];
  typeof o == "string" && r.add(o);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && r.add(a);
  }
  return [...r];
}
function vm(t, e) {
  const n = cs(t, e, "sublabel");
  return n.length > 0 && n.every(Zp) ? F.sublabelMono : F.sublabel;
}
function $a(t, e, n) {
  return t * F.label.line + (e > 0 ? de.subGap + e * n.line : 0);
}
function ym(t, e, n) {
  const r = t.get(e)?.kind ?? "generic", o = bm(r), i = vm(t, e), a = cs(t, e, "label"), c = cs(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const O of a) {
    const S = Ye(O, F.label, de.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, Sn(S, F.label, n));
  }
  for (const O of c) {
    const S = Ye(O, i, de.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, Sn(S, i, n));
  }
  l = Math.ceil(l);
  const d = $a(u, h, i), f = o !== "person", p = f ? de.glyph + de.glyphGap : 0;
  let m = de.padX, x = de.padX, b = de.padY, w = de.padY;
  o === "cylinder" ? (b = de.capRy * 2 + 7, w = 9) : o === "pipe" ? (m = de.pipeRx * 2 + 6, x = de.pipeRx + 12) : o === "cloud" ? (m = 22, x = 22, b = 15, w = 15) : o === "page" ? x = de.padX + 4 : o === "person" && (b = 8 + de.figure + 6, w = 6, m = 8, x = 8);
  let _ = m + p + l + x, v = b + d + w;
  o === "person" ? _ = Math.max(_, 76) : _ = Math.max(_, de.minWidth), o !== "person" && (v = Math.max(v, de.minHeight + (o === "cylinder" ? 8 : 0))), _ = Math.ceil(_ / 2) * 2, v = Math.ceil(v / 2) * 2;
  const y = p + l, k = o === "person" ? (_ - l) / 2 : m + (_ - m - x - y) / 2;
  return {
    id: e,
    shape: o,
    kind: r,
    width: _,
    height: v,
    glyph: f,
    textX: o === "person" ? _ / 2 : k + p,
    textTop: b,
    textBottom: v - w,
    textWidth: l,
    centred: o === "person",
    subStyle: i
  };
}
function wm(t, e, n) {
  const s = cs(t, e, "label"), r = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), o = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const u = Ye(l, F.edgeLabel, $t.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, Sn(u, F.edgeLabel, n));
  }
  const c = r ? $t.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * F.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: o ? $t.statusRoom : 0 };
}
const Te = {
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
}, lt = {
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
}, je = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Dt = 11, Ro = 3, Gn = 6, Es = { mark: 24, badgeGap: 16, end: 8 }, Io = 13, Re = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Ma = Math.min(F.label.size, F.edgeLabel.size, F.groupLabel.size, F.packet.size, F.frameTitle.size, F.stubName.size), xm = le.minText / Ma, jo = 1.25, Ys = 16 / 9;
function Co(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Ys) / Math.log(jo));
  return Ys * jo ** Math.max(-8, Math.min(8, e));
}
const wn = F.stubName;
function _r(t, e, n) {
  const s = e === "error" ? Re.errorRoom : 0;
  return t === null ? (e === "event" ? Re.eventDot : Re.dotWidth) + s : Math.ceil(n.width(t, F.packet)) + Re.pad + s;
}
function km(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const r of s.send ?? []) {
      const o = _r(r.label ?? null, r.tone, e);
      for (let i = 0; i + 1 < r.path.length; i++)
        for (const a of t.edgesJoining(r.path[i] ?? "", r.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, u = (c ? o : Re.height) + 2 * Re.clear + Re.travel;
          n.set(a, { across: Math.max(l.across, Re.height / 2 + Re.clear), along: Math.max(l.along, o / 2 + Re.clear), run: Math.max(l.run, u) });
        }
    }
  return n;
}
function Hn(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function $m(t, e) {
  const n = e - 2 * je.side, s = Math.max(2, Math.round(n / je.bumpWidth)), r = n / s;
  if (t < je.side || t > e - je.side) return je.base;
  const o = Math.min(s - 1, Math.floor((t - je.side) / r)), i = je.side + (o + 0.5) * r, a = r * je.bumpRadius, c = je.base + Math.sqrt(Math.max(0, a * a - (r / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function No(t, e) {
  const n = e - je.base, s = n * je.lobe, r = (e + je.base) / 2, o = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - r;
  return Math.abs(i) >= s ? je.side : Math.max(0, je.side + o - Math.sqrt(s * s - i * i));
}
function Mm(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, r) => Hn(s - r / 2, r / 2, de.capRy), far: (s, r) => Hn(s - r / 2, r / 2, de.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, r) => Hn(s - r / 2, r / 2, de.pipeRx), far: (s, r) => Hn(s - r / 2, r / 2, de.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Pe.headCy - Pe.headR - 1, far: () => 2, centre: (r) => r / 2 };
      const s = (r) => r < Pe.shoulderTop ? n / 2 - Pe.headR - 1 : r <= Pe.shoulderBottom ? n / 2 - Pe.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Pe.shoulderTop + Pe.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, r) => Math.max(0, No(s, r) - 1), far: (s, r) => Math.max(0, No(s, r) - 1), centre: (s) => (s + je.base) / 2 } : { near: (s) => Math.max(0, $m(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function _m(t, e) {
  const n = t.width;
  return e ? () => [Pe.figureTop + Pe.portInset, Pe.shoulderBottom - Pe.portInset] : (s, r) => s === "near" ? [r / 2 - Pe.shoulderHalf + Pe.portInset, r / 2 + Pe.shoulderHalf - Pe.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function _a(t, e, n) {
  let s = 0;
  const r = /* @__PURE__ */ new Set();
  for (const o of t.scene.steps) {
    const i = o.set?.[e]?.badge;
    typeof i == "string" && r.add(i);
  }
  for (const o of r) s = Math.max(s, Tn(o, n));
  return s;
}
function Sm(t, e, n, s) {
  const r = _a(t, e.id, s), o = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Dt, nearEnd: Dt, farStart: r > 0 ? Io : Gn, farEnd: o ? Dt : Gn } : { nearStart: Dt + Ro, nearEnd: r > 0 ? Math.max(Io, r - yn.overhang + Ro) : Gn, farStart: Dt, farEnd: o ? Dt : Gn };
}
function zm(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let o = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && r.add(l.label), typeof l?.badge == "string" && (o = Math.max(o, Tn(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of r) a = Math.max(a, n.width(c, F.groupLabel));
  return Math.ceil(a + (i ? Es.mark : 0) + (o > 0 ? o + Es.badgeGap : 0) + Es.end);
}
function Sa(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const r of t.scene.steps) {
    const o = r.set?.[e]?.label;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Em(t, e, n, s) {
  let r = 0;
  for (const o of Sa(t, e)) r = Math.max(r, n.width(o, s));
  return Math.ceil(r);
}
const ls = " › ";
function Om(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, r) => s[1] - r[1]), n[0][0];
}
function Tm(t, e, n) {
  const s = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, ym(t, a.id, e)), a.type === "edge") {
      const c = wm(t, a.id, e);
      c && r.set(a.id, c);
    }
  const o = km(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", u = {
      direction: c.direction,
      aspect: n,
      readable: xm,
      nodes: c.nodes.map((h) => {
        const d = s.get(h), f = t.get(h)?.group ?? null, p = { id: h, width: d?.width ?? de.minWidth, height: d?.height ?? de.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = Mm(d, l), x = d.shape === "person" ? _m(d, l) : void 0;
        return { ...p, reserve: Sm(t, d, l, e), ...m ? { attach: m } : {}, ...x ? { span: x } : {} };
      }),
      edges: c.edges.map((h) => t.get(h)).filter((h) => h !== void 0 && h.ends !== null).map((h) => {
        const d = r.get(h.id), f = o.get(h.id);
        return {
          id: h.id,
          from: h.ends?.[0] ?? "",
          to: h.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: $t.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((h) => ({ id: h, labelWidth: zm(t, h, e) }))
    };
    i.set(a, u);
  }
  return { nodes: s, edgeLabels: r, inputs: i };
}
function za(t, e, n) {
  const { nodes: s, edgeLabels: r, inputs: o } = Tm(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, x] of o) i.set(m, gm(x));
  const a = i.get(Rt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, x, b, w, _) => {
    c.set(m, { key: m, owner: x, layout: b, x: w, y: _ });
    for (const [v, y] of b.nodes) l.set(v, { x: y.x + w, y: y.y + _, width: y.width, height: y.height });
    for (const [v, y] of b.groupParts) {
      const k = y.map((O) => ({ x: O.x + w, y: O.y + _, width: O.width, height: O.height }));
      d.set(v, k), l.set(v, Ct(k));
    }
  };
  f(Rt(null), null, a, 0, 0);
  const p = (m) => {
    const x = c.get(Rt(m)), b = t.level(m);
    if (!(!x || !b))
      for (const w of b.nodes) {
        const _ = i.get(Rt(w)), v = x.layout.nodes.get(w), y = s.get(w);
        if (!_ || !v || !y) continue;
        const k = { x: v.x + x.x, y: v.y + x.y, width: v.width, height: v.height }, S = t.ancestors(w).map((se) => t.get(se)?.label ?? se).join(ls), z = Math.max(1, ...Sa(t, w).map((se) => Ye(se, F.label, y.textWidth, e).length)), E = Te.title + (z - 1) * F.frameTitle.line, L = F.frameTitle.size / F.label.size, Y = (S ? e.width(S + ls, F.frameTitle) : 0) + y.textWidth * L, U = Te.padX + Te.statusGap + Te.textGap + Y + Te.markGap + Te.markRoom + _a(t, w, e) + Te.badgeInset + Te.endRoom, V = [];
        for (const se of b.edges) {
          const fe = t.get(se), M = x.layout.edges.get(se);
          if (!fe?.ends || !M || fe.ends[0] !== w && fe.ends[1] !== w) continue;
          const G = fe.ends[1] === w, K = G ? fe.ends[0] : fe.ends[1], B = G ? M.end : M.start, g = x.layout.nodes.get(K), T = Om(B, v), C = T === "left" || T === "right" ? (g ? g.y + g.height / 2 : B.y) * 1e3 + B.y : (g ? g.x + g.width / 2 : B.x) * 1e3 + B.x;
          V.push({ edge: se, other: K, side: T, incoming: G, order: C, label: r.get(se), nameWidth: Em(t, K, e, wn) });
        }
        const oe = /* @__PURE__ */ new Map();
        for (const se of V) oe.set(se.side, [...oe.get(se.side) ?? [], se]);
        for (const se of oe.values()) se.sort((fe, M) => fe.order - M.order || fe.edge.localeCompare(M.edge));
        const ne = (se, fe) => fe === "left" || fe === "right" ? Math.max(lt.pitchSide, (se.label?.height ?? 0) + $t.labelGap + wn.line + lt.pitchPad) : Math.max(se.nameWidth, 2 * ((se.label?.width ?? 0) + $t.labelGap)) + lt.pitchEnd, re = (se) => (oe.get(se) ?? []).reduce((fe, M) => fe + ne(M, se), 0) + 2 * lt.margin, Q = Math.max(_.width, U, Te.minWidth, re("top"), re("bottom")), q = E + Math.max(_.height, re("left"), re("right")), ie = { x: k.x + k.width / 2 - Q / 2, y: k.y + k.height / 2 - q / 2, width: Q, height: q }, ce = ie.x + (Q - _.width) / 2, he = ie.y + E + (q - E - _.height) / 2, it = [ie];
        for (const [se, fe] of oe) {
          const M = se === "left" || se === "right", G = fe.reduce((B, g) => B + ne(g, se), 0);
          let K = M ? ie.y + E + (q - E) / 2 - G / 2 : ie.x + Q / 2 - G / 2;
          for (const B of fe) {
            const g = ne(B, se), T = K + g / 2;
            K += g;
            const C = B.label?.width ?? 0, R = B.label?.height ?? 0, D = Math.max(lt.length, M ? C + lt.labelRoom : R + lt.labelRoom), j = se === "right" || se === "bottom" ? 1 : -1, N = M ? { x: se === "right" ? ie.x + Q : ie.x, y: T } : { x: T, y: se === "bottom" ? ie.y + q : ie.y }, X = M ? { x: N.x + j * D, y: T } : { x: T, y: N.y + j * D }, te = B.incoming ? X : N, pe = B.incoming ? N : X, xe = { x: (te.x + pe.x) / 2, y: (te.y + pe.y) / 2 }, Ce = pe.x - te.x, at = pe.y - te.y, Ee = Math.hypot(Ce, at) || 1;
            let ae = null, Ae = null;
            B.label && (M ? (ae = { x: xe.x - C / 2, y: xe.y - $t.labelGap - R, width: C, height: R }, Ae = { ...ae, y: ae.y - B.label.statusRoom }) : (ae = { x: xe.x + $t.labelGap, y: xe.y - R / 2, width: C, height: R }, Ae = { ...ae, x: ae.x + B.label.statusRoom }));
            const Pt = {
              segments: [[te, { x: te.x + Ce / 3, y: te.y + at / 3 }, { x: te.x + 2 * Ce / 3, y: te.y + 2 * at / 3 }, pe]],
              mid: xe,
              axis: M ? "horizontal" : "vertical",
              label: ae,
              labelAside: Ae,
              start: te,
              end: pe,
              endDirection: { x: Ce / Ee, y: at / Ee }
            }, yt = wn.line;
            let ct, Fe;
            if (M) {
              const Zt = X.x + j * lt.nameGap;
              ct = { x: Zt, y: T - yt / 2, anchor: se === "right" ? "start" : "end" }, Fe = { x: se === "right" ? Zt : Zt - B.nameWidth, y: T - yt / 2, width: B.nameWidth, height: yt };
            } else {
              const Zt = se === "bottom" ? X.y + lt.nameGap : X.y - lt.nameGap - yt;
              ct = { x: T, y: Zt, anchor: "middle" }, Fe = { x: T - B.nameWidth / 2, y: Zt, width: B.nameWidth, height: yt };
            }
            const sn = Ct([
              { x: Math.min(te.x, pe.x), y: Math.min(te.y, pe.y), width: Math.abs(Ce), height: Math.abs(at) },
              Fe,
              ...Ae ? [Ae] : [],
              ...ae ? [ae] : []
            ]);
            it.push(sn);
            const Va = { edge: B.edge, owner: w, other: B.other, side: se, route: Pt, name: ct, nameRect: Fe, bounds: sn };
            let Pn = h.get(B.edge);
            Pn || (Pn = /* @__PURE__ */ new Map(), h.set(B.edge, Pn)), Pn.set(w, Va);
          }
        }
        u.set(w, { id: w, rect: ie, title: E, prefix: S, bounds: Ct(it) }), f(Rt(w), w, _, ce, he), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: r, rects: l, frames: u, parts: d, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Qe = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Ea = 9, Zo = 12, Oa = 9, Lo = { probe: 6 }, Mt = { node: 6, label: 3, glyph: Oa }, Do = { node: 10, edge: 6 };
function Am(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const r = de.capRy;
      return {
        body: `M0 ${$(r)}A${$(e / 2)} ${$(r)} 0 0 1 ${$(e)} ${$(r)}V${$(n - r)}A${$(e / 2)} ${$(r)} 0 0 1 0 ${$(n - r)}Z`,
        detail: `M0 ${$(r)}A${$(e / 2)} ${$(r)} 0 0 0 ${$(e)} ${$(r)}`,
        status: { x: 2, y: r + 1 },
        mark: { x: 2, y: n - r - 1 },
        badge: { x: e, y: r },
        badgeAlign: "end",
        open: { x: e - 2, y: n - r - 1 },
        ring: s
      };
    }
    case "pipe": {
      const r = de.pipeRx;
      return {
        body: `M${$(r)} 0H${$(e - r)}A${$(r)} ${$(n / 2)} 0 0 1 ${$(e - r)} ${$(n)}H${$(r)}A${$(r)} ${$(n / 2)} 0 0 1 ${$(r)} 0Z`,
        detail: `M${$(e - r)} 0A${$(r)} ${$(n / 2)} 0 0 0 ${$(e - r)} ${$(n)}`,
        status: { x: r * 0.7, y: 3 },
        mark: { x: r * 0.7, y: n - 3 },
        badge: { x: e - r * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - r * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const r = Pe, o = e / 2, i = `M${$(o + r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${$(o - r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${$(o + r.headR)} ${r.headCy}Z`, a = $(o - r.shoulderHalf), c = $(o + r.shoulderHalf), l = `M${a} ${r.shoulderBottom}V${r.curveY}C${a} ${r.curveCtrlY} ${$(o - r.curveCtrlX)} ${r.shoulderTop} ${$(o)} ${r.shoulderTop}C${$(o + r.curveCtrlX)} ${r.shoulderTop} ${c} ${r.curveCtrlY} ${c} ${r.curveY}V${r.shoulderBottom}Z`;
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
      const r = je, o = (n - r.base) * r.lobe, i = e - 2 * r.side, a = Math.max(2, Math.round(i / r.bumpWidth)), c = i / a;
      let l = `M${$(r.side)} ${$(n)}H${$(e - r.side)}A${$(o)} ${$(o)} 0 0 0 ${$(e - r.side)} ${$(r.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - r.side - (u + 1) * c;
        l += `A${$(c * r.bumpRadius)} ${$(c * r.bumpRadius)} 0 0 0 ${$(h)} ${$(r.base)}`;
      }
      return l += `A${$(o)} ${$(o)} 0 0 0 ${$(r.side)} ${$(n)}Z`, {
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
      const r = de.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(e - r)}L${$(e)} ${$(r)}V${$(n - 4)}A4 4 0 0 1 ${$(e - 4)} ${$(n)}H4A4 4 0 0 1 0 ${$(n - 4)}Z`,
        detail: `M${$(e - r)} 0V${$(r)}H${$(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - r, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: Qt(0, 0, e, n, Ea), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function Pm(t, e) {
  const n = t.ring, s = n.x + n.width / 2, r = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(r)}) scale(${$(o)} ${$(i)}) translate(${$(-s)} ${$(-r)})` };
}
class Rm {
  constructor(e, n, s, r, o, i, a, c) {
    this.id = s, this.rect = r, this.box = o, this.env = i, this.frame = a, this.paths = Am(o, r.width, r.height), this.dx = (r.width - o.width) / 2, this.dy = o.shape === "person" ? 0 : (r.height - o.height) / 2, this.local = a ? { x: a.rect.x - r.x, y: a.rect.y - r.y, width: a.rect.width, height: a.rect.height } : null, this.root = I(e, "g", { class: `rv-node rv-kind-${o.kind}`, "data-id": s, transform: qe(r.x, r.y) }, n);
    const l = I(e, "g", {}, this.root);
    this.rings = new xr(e, l), this.fill = I(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = I(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = I(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = I(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: I(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? I(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = I(e, "line", { class: "rv-frame-rule" }, this.root)), o.glyph && (this.kind = ya(e, o.kind), this.root.appendChild(this.kind)), this.labelGroup = I(e, "g", {}, this.root), this.labels = [0, 1].map(() => new bt(e, this.labelGroup, "rv-label", F.label, i.measure)), a && (this.prefix = new bt(e, this.root, "rv-frame-prefix", F.frameTitle, i.measure)), this.subGroup = I(e, "g", {}, this.root);
    const u = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new bt(e, this.subGroup, u, o.subStyle, i.measure)), a && (this.open = Fp(e), this.root.appendChild(this.open), H(this.open, "transform", qe(this.paths.open.x, this.paths.open.y))), this.mark = new _t(e, this.root, Yt, (h, d) => ({ element: Mn(h, d), dots: [] })), a && (this.openMark = new _t(e, this.root, Yt, (h, d) => ({ element: Mn(h, d), dots: [] }))), this.status = new _t(e, this.root, tn, (h, d) => d === "idle" ? null : $r(h, d)), this.badge = new kr(e, this.root, i);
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
    return r === void 0 && (r = Ye(e, n ? this.box.subStyle : F.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, r)), r;
  }
  textTop(e, n) {
    const s = $a(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ze(0, n.x, e), y: Ze(0, n.y, e), width: Ze(this.rect.width, n.width, e), height: Ze(this.rect.height, n.height, e) };
  }
  draw(e, n, s, r) {
    const o = e.visible * vs(e);
    if (ee(this.root, o), o <= 0) return;
    const i = this.local ? Le(n) : 0, a = this.box, c = st(e.status, "off"), l = st(e.status, "error"), u = st(e.mark, "removed"), h = this.morphRect(i), d = Qt(h.x, h.y, h.width, h.height, Ze(Ea, Te.radius, i));
    if (this.openFill) {
      H(this.openFill, "d", d);
      for (const q of this.outlines) q.open && H(q.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    ee(this.fill, (1 - c) * (1 - f)), this.openFill && ee(this.openFill, f), H(this.hatch, "d", i > 0.5 ? d : this.paths.body), ee(this.hatch, l), this.detail && ee(this.detail, 1 - i), gt(e.mark).forEach(([q, ie], ce) => {
      const he = this.outlines[ce];
      if (he) {
        if (he.mark !== q) {
          he.mark = q;
          const it = `rv-outline${q ? ` rv-m-${q}` : ""}`;
          H(he.closed, "class", it), he.open && H(he.open, "class", it);
        }
        ee(he.closed, ie * (he.open ? 1 - f : 1)), he.open && ee(he.open, ie * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    gt(e.label).forEach(([q, ie], ce) => {
      const he = this.labels[ce];
      he && (he.set(q, { x: 0, y: 0, anchor: p, width: a.textWidth, line: F.label.line }), he.opacity(ie), he.strike(u), he.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), x = a.textX + this.dx;
    let b = x, w = m, _ = 1;
    const v = F.frameTitle.size / F.label.size, y = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * v, k = this.local, O = k ? k.y + Te.title / 2 : 0, S = k ? k.x + Te.padX + Te.statusGap + Te.textGap : 0, z = r ? `${r}${ls}` : "", E = z ? this.env.measure.width(z, F.frameTitle) : 0;
    if (k && this.frame) {
      const q = Math.max(1, this.lines(e.label.to, !1)), ie = S + E + (a.centred ? y / 2 : 0), ce = k.y + (this.frame.title - q * F.label.line * v) / 2;
      b = Ze(x, ie, i), w = Ze(m, ce, i), _ = Ze(1, v, i);
    }
    H(this.labelGroup, "transform", qe(b, w, _)), this.kind && (H(this.kind, "transform", qe(x - de.glyph - de.glyphGap, m + F.label.line / 2 - de.glyph / 2)), ee(this.kind, 1 - i));
    const L = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * F.label.line + de.subGap);
    gt(e.sublabel).forEach(([q, ie], ce) => {
      const he = this.subs[ce];
      he && (he.set(q, { x, y: L, anchor: p, width: a.textWidth, line: a.subStyle.line }), he.opacity(ie * (1 - i)));
    });
    const Y = Le(2 * i - 1);
    if (this.prefix && k && (this.prefix.set(z || null, { x: h.x + (S - k.x), y: h.y + (Te.title - F.frameTitle.line) / 2, anchor: "start", width: 1e5, line: F.frameTitle.line }), this.prefix.opacity(Y)), this.rule && this.frame) {
      const q = h.y + this.frame.title;
      H(this.rule, "x1", h.x), H(this.rule, "x2", h.x + h.width), H(this.rule, "y1", q), H(this.rule, "y2", q), ee(this.rule, Y);
    }
    const U = this.paths;
    this.open && ee(this.open, 1 - i);
    const V = k ? { x: k.x + Te.padX + Oa - 1, y: O } : U.status;
    this.status.draw(e.status, { x: Ze(U.status.x, V.x, i), y: Ze(U.status.y, V.y, i), scale: 1 }, s);
    const oe = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * _, ne = a.centred ? b + oe / 2 : b + oe, re = Le(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: U.mark.x, y: U.mark.y, scale: 1 }, 0), ee(this.mark.group, Le(1 - 2 * i)), this.openMark.draw(e.mark, { x: ne + Te.markGap, y: w + F.label.line * _ / 2, scale: 1 }, 0), ee(this.openMark.group, re)) : (this.mark.draw(e.mark, { x: U.mark.x, y: U.mark.y, scale: 1 }, 0), ee(this.mark.group, 1), this.openMark && ee(this.openMark.group, 0));
    const Q = k ? { x: k.x + k.width - Te.badgeInset, y: O } : U.badge;
    this.badge.draw(e.badge, { x: Ze(U.badge.x, Q.x, i), y: Ze(U.badge.y, Q.y, i), scale: 1, align: i > 0.5 ? "end" : U.badgeAlign }), this.rings.draw(e.pulses, (q) => i > 0 ? { d: Qt(h.x - q, h.y - q, h.width + 2 * q, h.height + 2 * q, Te.radius + q) } : Pm(U, q));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Tn(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Mt.glyph, y: this.rect.y + n.y - Mt.glyph, width: 2 * Mt.glyph, height: 2 * Mt.glyph });
    return e;
  }
}
class Im {
  constructor(e, n, s, r, o) {
    this.id = s, this.rects = r, this.root = I(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = r.map((i) => {
      const a = new xr(e, I(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: Zo };
      I(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: I(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new bt(e, this.root, "rv-group-label", F.groupLabel, o.measure));
      return { rect: i, outlines: l, labels: u, rings: a };
    }), this.mark = new _t(e, this.root, Yt, (i, a) => ({ element: Mn(i, a), dots: [] })), this.badge = new kr(e, this.root, o);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, Qe.padX * 2 + this.titleWidth + 2 * Qe.markGap), height: Qe.height }));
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
    const n = e.visible * vs(e);
    if (ee(this.root, n), n <= 0) return;
    const s = st(e.mark, "removed");
    for (const i of this.parts) {
      gt(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, H(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), ee(h.el, l));
      }), gt(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: i.rect.x + Qe.padX, y: i.rect.y + Qe.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * Qe.padX), line: F.groupLabel.line }), h.opacity(l), h.strike(s), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Qt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, Zo + c) }));
    }
    const r = this.rect, o = r.y + Qe.top + F.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: r.x + Qe.padX + this.titleWidth + Qe.markGap, y: o, scale: Qe.markScale }, 0), this.badge.draw(e.badge, { x: r.x + r.width - Qe.badgeInset, y: o, scale: 1, align: "end" });
  }
}
class jm {
  constructor(e, n, s, r, o, i) {
    this.stub = s, this.line = new Mr(e, n, s.edge, s.route, r, o, i, "rv-edge rv-stub"), this.name = new bt(e, this.line.extra, "rv-stub-name", wn, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: wn.line });
  }
}
class Cm {
  constructor(e, n, s) {
    this.env = s, this.root = I(e, "g", { class: "rv-packet" }, n), this.halo = I(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = I(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = I(e, "path", { class: "rv-packet-cross" }, this.root), this.text = I(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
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
    this.tone = e, this.label = n, H(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? Re.errorRoom : 0, r = Re.height, o = _r(n, e, this.env.measure);
    this.width = o;
    const i = o / 2, a = Re.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-r / 2}H${i - l}L${i} 0L${i - l} ${r / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : r / 2;
      c = Qt(-i, -(n === null ? a : r / 2), o, n === null ? 2 * a : r, l);
    }
    if (H(this.shape, "d", c), H(this.halo, "d", c), H(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      H(this.cross, "d", `M${$(l - 2.6)} -2.6L${$(l + 2.6)} 2.6M${$(l + 2.6)} -2.6L${$(l - 2.6)} 2.6`), ee(this.cross, 1);
    } else ee(this.cross, 0);
  }
}
class Nm {
  constructor(e, n, s) {
    this.owner = s, this.root = I(e, "g", { class: "rv-level" }, n), this.groups = I(e, "g", {}, this.root), this.edges = I(e, "g", {}, this.root), this.nodes = I(e, "g", {}, this.root), this.frames = I(e, "g", {}, this.root), this.stubs = I(e, "g", {}, this.root), this.packets = I(e, "g", {}, this.root);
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
class Zm {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Co(n.aspect), this.layout = za(e.model, n.measure, this.aspect), this.element = I(s, "g", { class: "rv-scene rv-flow" });
    const r = I(s, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = I(s, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, r), I(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = I(s, "g", { class: "rv-world" }, this.element), this.content = I(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${o})`);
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
    const r = this.env.document, o = new Nm(r, this.content, e);
    this.levels.set(e, o);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), u = this.layout.parts.get(c) ?? (l ? [l] : []);
      u.length > 0 && this.groups.set(c, new Im(r, o.groups, c, u, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Mr(r, o.edges, c, Vp(l, i.x, i.y), h, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, x] of f) p.set(m, new jm(r, o.stubs, x, h, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new Rm(r, h ? o.frames : o.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return Co(e) === this.aspect;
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
    const r = mt(n.lasting);
    if (s.type === "node") {
      if (e === r) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Ve(a, Do.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (r !== null && vn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(r)?.stub.bounds;
    const o = this.edges.get(e);
    if (!o) return;
    const i = o.labelRect(n.objects.get(e)?.status);
    return Ve(Ct([...o.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), Do.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = mt(s.lasting);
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
    return r.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Ct(r), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const r = this.state(n.step), o = mt(r.lasting);
    if (s.type === "edge") {
      if (o !== null && vn(this.model, e, r.lasting)) {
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
    const s = this.state(e), r = mt(s.lasting), o = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c);
      if (c === r && l.frame) {
        o.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      o.push(Ve(l.rect, Mt.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && o.push(Ve(h, 2)), o.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && o.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c)?.status;
      if (r !== null && vn(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(r);
        if (!d) continue;
        const f = d.line.labelRect(u);
        f && o.push(Ve(f, Mt.label)), o.push(Ve(d.stub.nameRect, Mt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && o.push(Ve(h, Mt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = _r(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let f = h.lo; f <= h.hi + 0.01; f += d) {
            const p = h.line.at(h.line.length > 0 ? f / h.line.length : 0).point;
            o.push({ x: p.x - l / 2, y: p.y - Re.height / 2, width: l, height: Re.height });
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
    const c = Re.height;
    for (const u of s) {
      const h = u.edge === null ? void 0 : this.edges.get(u.edge);
      if (!h)
        return this.tracks.set(o, null), null;
      const d = u.forward ? h.geometry.samples : [...h.geometry.samples].reverse(), f = new ga(d), p = f.length, m = (_, v) => {
        const y = f.at(_ / Math.max(1, p)).point, k = f.at(v / Math.max(1, p)).point, O = Math.hypot(k.x - y.x, k.y - y.y) || 1;
        return { x: (k.x - y.x) / O, y: (k.y - y.y) / O };
      }, x = (_) => Math.abs(_.x) * (r / 2) + Math.abs(_.y) * (c / 2) + Re.clear;
      let b = x(m(0, Math.min(p, Lo.probe))), w = p - x(m(p, Math.max(0, p - Lo.probe)));
      w < b && (b = p / 2, w = p / 2), i.push({ line: f, lo: b, hi: w, start: a }), a += w - b;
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(ls);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, H(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
      r !== null && H(o.root, "visibility", (e.open.get(r) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const r of e.packets) {
      const o = this.levels.get(r.level);
      if (!o) continue;
      let i = o.packetViews.get(r.key);
      i || (i = new Cm(this.env.document, o.packets, this.env), o.packetViews.set(r.key, i)), i.setup(r.tone, r.label);
      const a = this.trackFor(e.step, r.key, r.hops, i.width), c = a ? this.placePacket(a, r) : null;
      c && (H(i.root, "transform", qe(c.point.x, c.point.y)), ee(i.root, c.opacity), s.add(i));
    }
    for (const r of this.levels.values()) for (const o of r.packetViews.values()) s.has(o) || ee(o.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class Lm {
  constructor(e) {
    this.scene = e, this.model = new wr(e), this.machine = new bs(this.model.index, e.steps, fa(this.model));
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
  frame(e, n, s, r) {
    return e < 0 ? Mo(this.model, this.machine, -1, 0, r, !1) : Ip(this.model, this.machine, e, n, s, r);
  }
  leaving(e, n, s) {
    return Mo(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Zm(this, e);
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
function Ta(t) {
  return Math.max(Me.titleMin, Math.min(Me.titleMax, t * Me.titleShare - Me.titleX));
}
function Dm(t, e, n) {
  return Ye(t, F.title, Ta(e), n).length * F.title.line;
}
function Sr(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, Dm(r, e, n));
  return s > 0 ? Math.max(0, Me.titleY + s + Me.titleGap - le.pad / 2) : 0;
}
const cn = /* @__PURE__ */ new Map(), Fm = 64;
function Um(t) {
  const e = JSON.stringify(t), n = cn.get(e);
  if (n) return n;
  const s = Gm(t);
  if (cn.size >= Fm) {
    const r = cn.keys().next().value;
    r !== void 0 && cn.delete(r);
  }
  return cn.set(e, s), s;
}
function Fo(t, e, n) {
  const s = le.minText / Ma;
  return {
    width: (t * s + 2 * le.pad) / le.width * Je.width,
    height: (e * s + 2 * le.pad + n) / le.height * Je.height
  };
}
function Gm(t) {
  const e = new wr(t), n = za(e, _n, Ys), s = Sr(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), le.width, _n), r = (d) => Math.max(d.width / Je.width, d.height / Je.height);
  let o = Fo(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Fo(f.bounds.width, f.bounds.height, s);
    r(p) > r(o) && (o = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${Ie(c)})` : "", h = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: o.width,
    height: o.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${h}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function zn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Hm(t) {
  return zn({ ...t, id: t.id ?? Qf(t.from, t.to), style: t.style ?? "sync" });
}
function Wm(t) {
  return zn({ ...t });
}
function Bm(t) {
  const { inside: e, ...n } = t, s = zn({ ...n });
  return e && (s.inside = Aa(e)), s;
}
function Aa(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Bm),
    edges: (t.edges ?? []).map(Hm),
    groups: (t.groups ?? []).map(Wm)
  };
}
function Vm(t) {
  const { send: e, ...n } = t, s = zn({ ...n });
  return e && (s.send = e.map((r) => zn({ ...r, tone: r.tone ?? "request" }))), s;
}
function Jm(t) {
  const e = Aa(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(Vm)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const Pa = [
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
], qm = ["sync", "async", "data"], Ra = ["right", "down"], Km = ["request", "response", "event", "data", "error"], Ia = Be({
  id: Ot.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: Ge,
  to: Ge,
  label: nn.optional(),
  style: ot(qm).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: En().optional(),
  ...On
}), ja = Be({
  id: Ot,
  label: nn,
  hidden: En().optional(),
  ...On
}), Ca = Be({
  id: Ot,
  kind: ot(Pa),
  label: nn,
  sublabel: sa.optional(),
  group: Ot.optional().describe("Id of a group on the same level"),
  hidden: En().optional(),
  get inside() {
    return Ym.optional();
  },
  ...On
}), Ym = Be({
  direction: ot(Ra).optional(),
  get nodes() {
    return _e(Ca).min(1).max(W.nodesPerLevel.hard);
  },
  edges: _e(Ia).max(W.edgesPerLevel.hard).optional(),
  groups: _e(ja).max(W.groupsPerLevel.hard).optional()
}), Xm = Be({
  path: _e(Ge).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ke().min(1).max(W.packetLabel.hard).optional(),
  tone: ot(Km).optional(),
  with: Kt("previous").optional().describe("Start together with the packet before it")
}), Qm = {
  direction: ot(Ra).optional(),
  nodes: _e(Ca).min(1).max(W.nodesPerLevel.hard),
  edges: _e(Ia).max(W.edgesPerLevel.hard).optional(),
  groups: _e(ja).max(W.groupsPerLevel.hard).optional()
}, eg = {
  send: _e(Xm).max(W.packetsPerStep.hard).optional(),
  open: Ke().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, tg = oa("flow", Qm, eg), ng = 3, sg = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${ng * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${F.packet.size}px; font-weight: ${F.packet.weight}; }
`, rg = ca({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: tg,
  css: sg,
  normalise: Jm,
  check: (t, e, n) => {
    Rp(t, e, n);
  },
  size: (t) => Um(t),
  engine: (t) => new Lm(t)
}), me = {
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
}, og = {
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
}, ig = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function ag(t) {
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
const Xs = {
  normal: { minWidth: me.minWidth, maxText: me.maxText },
  compact: { minWidth: 80, maxText: 96 }
};
function cg(t, e, n, s = Xs.normal) {
  const r = ag(t);
  let o = 0, i = 1;
  for (const b of e) {
    let w = Ye(b, F.label, s.maxText, n);
    for (let _ = 1; w.length > me.maxLines && _ <= me.widen; _++) w = Ye(b, F.label, s.maxText * (1 + _ / me.widen), n);
    i = Math.max(i, w.length), o = Math.max(o, Sn(w, F.label, n));
  }
  o = Math.ceil(o);
  const a = i * F.label.line, c = r !== "person", l = c ? me.glyph + me.glyphGap : 0;
  let u = me.padX, h = me.padX, d = me.padY, f = me.padY;
  r === "cylinder" ? (d = me.capRy * 2 + 7, f = 9) : r === "pipe" ? (u = me.pipeRx * 2 + 6, h = me.pipeRx + 12) : r === "cloud" ? (u = 22, h = 22, d = 15, f = 15) : r === "page" ? h = me.padX + 4 : r === "person" && (d = 8 + me.figure + 6, f = 6, u = 8, h = 8);
  let p = u + l + o + h, m = d + a + f;
  r === "person" ? p = Math.max(p, me.personWidth) : p = Math.max(p, s.minWidth), r !== "person" && (m = Math.max(m, me.minHeight + (r === "cylinder" ? 8 : 0))), p = Math.ceil(p / 2) * 2, m = Math.ceil(m / 2) * 2;
  const x = r === "person" ? (p - o) / 2 : u + (p - u - h - l - o) / 2;
  return {
    shape: r,
    kind: t,
    width: p,
    height: m,
    glyph: c,
    textX: r === "person" ? p / 2 : x + l,
    textTop: d,
    textBottom: m - f,
    textWidth: o,
    centred: r === "person"
  };
}
function lg(t) {
  const e = t.width, n = t.height, s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const r = me.capRy;
      return {
        body: `M0 ${$(r)}A${$(e / 2)} ${$(r)} 0 0 1 ${$(e)} ${$(r)}V${$(n - r)}A${$(e / 2)} ${$(r)} 0 0 1 0 ${$(n - r)}Z`,
        detail: `M0 ${$(r)}A${$(e / 2)} ${$(r)} 0 0 0 ${$(e)} ${$(r)}`,
        status: { x: 2, y: r + 1 },
        mark: { x: 2, y: n - r - 1 },
        badge: { x: e, y: r },
        badgeAlign: "end",
        ring: s
      };
    }
    case "pipe": {
      const r = me.pipeRx;
      return {
        body: `M${$(r)} 0H${$(e - r)}A${$(r)} ${$(n / 2)} 0 0 1 ${$(e - r)} ${$(n)}H${$(r)}A${$(r)} ${$(n / 2)} 0 0 1 ${$(r)} 0Z`,
        detail: `M${$(e - r)} 0A${$(r)} ${$(n / 2)} 0 0 0 ${$(e - r)} ${$(n)}`,
        status: { x: r * 0.7, y: 3 },
        mark: { x: r * 0.7, y: n - 3 },
        badge: { x: e - r * 0.4, y: 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "person": {
      const r = og, o = e / 2, i = `M${$(o + r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${$(o - r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${$(o + r.headR)} ${r.headCy}Z`, a = $(o - r.shoulderHalf), c = $(o + r.shoulderHalf), l = `M${a} ${r.shoulderBottom}V${r.curveY}C${a} ${r.curveCtrlY} ${$(o - r.curveCtrlX)} ${r.shoulderTop} ${$(o)} ${r.shoulderTop}C${$(o + r.curveCtrlX)} ${r.shoulderTop} ${c} ${r.curveCtrlY} ${c} ${r.curveY}V${r.shoulderBottom}Z`;
      return {
        body: `${i}${l}`,
        detail: null,
        status: { x: o + r.statusDx, y: r.statusY },
        mark: { x: o + r.statusDx, y: r.markY },
        badge: { x: o + r.badgeDx, y: r.statusY },
        badgeAlign: "start",
        ring: { x: o - r.shoulderHalf, y: r.figureTop, width: 2 * r.shoulderHalf, height: r.shoulderBottom - r.figureTop }
      };
    }
    case "cloud": {
      const r = ig, o = (n - r.base) * r.lobe, i = e - 2 * r.side, a = Math.max(2, Math.round(i / r.bumpWidth)), c = i / a;
      let l = `M${$(r.side)} ${$(n)}H${$(e - r.side)}A${$(o)} ${$(o)} 0 0 0 ${$(e - r.side)} ${$(r.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - r.side - (u + 1) * c;
        l += `A${$(c * r.bumpRadius)} ${$(c * r.bumpRadius)} 0 0 0 ${$(h)} ${$(r.base)}`;
      }
      return l += `A${$(o)} ${$(o)} 0 0 0 ${$(r.side)} ${$(n)}Z`, {
        body: l,
        detail: null,
        status: { x: r.side + 8, y: r.base - 3 },
        mark: { x: r.side + 8, y: n },
        badge: { x: e - r.side + 4, y: r.base - 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "page": {
      const r = me.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(e - r)}L${$(e)} ${$(r)}V${$(n - 4)}A4 4 0 0 1 ${$(e - 4)} ${$(n)}H4A4 4 0 0 1 0 ${$(n - 4)}Z`,
        detail: `M${$(e - r)} 0V${$(r)}H${$(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - r, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    default:
      return { body: Qt(0, 0, e, n, me.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Uo = { gap: 32, compactGap: 20 }, Oe = {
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
}, ug = [80, 110, 150, 200, 260], Wn = 10, hg = Math.min(F.label.size, F.edgeLabel.size), Go = le.minText / hg, Ho = 1.25, Qs = 16 / 9, dg = 0.95;
function Wo(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Qs) / Math.log(Ho));
  return Qs * Ho ** Math.max(-8, Math.min(8, e));
}
function Na(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const r of t.scene.steps) {
    const o = r.set?.[e]?.label;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function fg(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function pg(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function mg(t, e, n, s) {
  let r = 0, o = 1;
  for (const c of Na(t, e)) {
    const l = Ye(c, F.edgeLabel, n, s);
    o = Math.max(o, l.length), r = Math.max(r, Sn(l, F.edgeLabel, s));
  }
  const i = fg(t, e) ? Oe.markRoom : 0, a = Math.ceil(r);
  return { width: a + i + 2, height: o * F.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: pg(t, e) ? Oe.statusRoom : 0 };
}
function Bn(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function Bo(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function Vo(t) {
  return Oe.loopWidth + Oe.loopLabelGap + t.statusRoom + t.width + Oe.pad;
}
function gg(t, e) {
  return t ? Math.max(Oe.loopHeight, e.height) : e.statusRoom + e.height + Oe.labelGap;
}
function bg(t, e, n, s, r) {
  const o = t.scene, i = s ? Xs.compact : Xs.normal, a = s ? Uo.compactGap : Uo.gap, c = o.participants.map((z) => cg(z.kind, Na(t, z.id), e, i)), l = new Map(o.messages.map((z) => [z.id, mg(t, z.id, n, e)])), u = new Map(o.participants.map((z, E) => [z.id, E])), h = c.length, d = Array.from({ length: h }, () => new Array(h).fill(0)), f = (z, E, L) => {
    const Y = d[z];
    Y && L > (Y[E] ?? 0) && (Y[E] = L);
  };
  for (let z = 0; z + 1 < h; z++) f(z, z + 1, ((c[z]?.width ?? 0) + (c[z + 1]?.width ?? 0)) / 2 + a);
  const p = new Array(h).fill(0);
  for (const z of o.messages) {
    const E = u.get(z.from), L = u.get(z.to), Y = l.get(z.id);
    if (!(E === void 0 || L === void 0 || !Y)) {
      if (E === L) {
        const U = Vo(Y);
        E + 1 < h && f(E, E + 1, U), p[E] = Math.max(p[E] ?? 0, U);
        continue;
      }
      f(Math.min(E, L), Math.max(E, L), Y.width + 2 * Oe.pad);
    }
  }
  const m = [];
  for (let z = 0; z < h; z++) {
    let E = (c[z]?.width ?? 0) / 2;
    for (let L = 0; L < z; L++) E = Math.max(E, (m[L] ?? 0) + (d[L]?.[z] ?? 0));
    m.push(E);
  }
  const x = Math.max(0, ...c.map((z) => z.height)), b = /* @__PURE__ */ new Map();
  o.participants.forEach((z, E) => {
    const L = c[E];
    if (!L || b.has(z.id)) return;
    const Y = m[E] ?? 0, U = { x: Y - L.width / 2, y: x - L.height, width: L.width, height: L.height };
    b.set(z.id, { box: L, rect: U, x: Y, lifeline: { top: x, bottom: x } });
  });
  let w = x + Oe.firstGap;
  const _ = /* @__PURE__ */ new Map();
  let v = x;
  for (const z of o.messages) {
    const E = l.get(z.id), L = u.get(z.from), Y = u.get(z.to);
    if (!E || L === void 0 || Y === void 0 || _.has(z.id)) continue;
    const U = m[L] ?? 0, V = m[Y] ?? 0, oe = gg(L === Y, E);
    if (L === Y) {
      const ne = w + (oe - Oe.loopHeight) / 2, re = ne + Oe.loopHeight, Q = U + Oe.loopWidth, q = Oe.corner, ie = [
        Bn({ x: U, y: ne }, { x: Q - q, y: ne }),
        Bo({ x: Q - q, y: ne }, { x: Q, y: ne }, { x: Q, y: ne + q }),
        Bn({ x: Q, y: ne + q }, { x: Q, y: re - q }),
        Bo({ x: Q, y: re - q }, { x: Q, y: re }, { x: Q - q, y: re }),
        Bn({ x: Q - q, y: re }, { x: U, y: re })
      ], ce = { x: Q + Oe.loopLabelGap, y: ne + Oe.loopHeight / 2 - E.height / 2, width: E.width, height: E.height };
      _.set(z.id, {
        id: z.id,
        self: !0,
        from: U,
        to: U,
        y: ne,
        route: {
          segments: ie,
          mid: { x: Q, y: (ne + re) / 2 },
          axis: "vertical",
          label: ce,
          labelAside: { ...ce, x: ce.x + E.statusRoom },
          end: { x: U, y: re },
          endDirection: { x: -1, y: 0 },
          start: { x: U, y: ne }
        },
        label: E,
        band: { x: U, y: Math.min(ne, ce.y), width: Vo(E), height: Math.max(re, ce.y + ce.height) - Math.min(ne, ce.y) }
      }), v = Math.max(re, ce.y + ce.height);
    } else {
      const ne = w + oe, re = { x: (U + V) / 2, y: ne }, Q = { x: re.x - E.width / 2, y: ne - Oe.labelGap - E.height, width: E.width, height: E.height };
      _.set(z.id, {
        id: z.id,
        self: !1,
        from: U,
        to: V,
        y: ne,
        route: {
          segments: [Bn({ x: U, y: ne }, { x: V, y: ne })],
          mid: re,
          axis: "horizontal",
          label: Q,
          labelAside: { ...Q, y: Q.y - E.statusRoom },
          end: { x: V, y: ne },
          endDirection: { x: Math.sign(V - U), y: 0 },
          start: { x: U, y: ne }
        },
        label: E,
        band: { x: Math.min(U, V), y: w, width: Math.abs(V - U), height: oe }
      }), v = ne;
    }
    w += oe + Oe.rowGap;
  }
  const y = _.size > 0 ? v + Oe.lastGap : x + Oe.emptyLifeline;
  for (const z of b.values()) z.lifeline = { top: z.rect.y + z.rect.height, bottom: y };
  let k = 1 / 0, O = -1 / 0;
  for (const z of b.values())
    k = Math.min(k, z.rect.x), O = Math.max(O, z.rect.x + z.rect.width);
  p.forEach((z, E) => {
    z > 0 && (O = Math.max(O, (m[E] ?? 0) + z));
  }), Number.isFinite(k) || (k = 0, O = 0);
  const S = { x: k - Wn, y: -Wn, width: O - k + 2 * Wn, height: y + Wn };
  return { wrap: n, width: S.width, height: S.height, layout: { aspect: r, wrap: n, compact: s, heads: b, messages: _, top: S } };
}
function vg(t, e, n) {
  const s = n >= le.width / le.height, r = s ? le.width : le.height * n, o = s ? le.width / n : le.height;
  return Math.min(le.maxScale, (r - 2 * le.pad) / Math.max(1, t), (o - 2 * le.pad) / Math.max(1, e));
}
function Za(t, e, n) {
  const s = [!0, !1].flatMap((a) => ug.map((c) => bg(t, e, c, a, n))), r = s.map((a) => vg(a.width, a.height, n)), o = Math.max(...r);
  let i = s[0];
  return s.forEach((a, c) => {
    (r[c] ?? 0) >= o * dg && (i = a);
  }), i.layout;
}
const yg = [
  { name: "participant", line: !1, hideable: !0, patch: { status: tn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: br, badge: !1, label: !0, sublabel: !1 } }
];
class zr {
  constructor(e) {
    this.scene = e;
    let n = 0;
    e.participants.forEach((s, r) => {
      this.columns.has(s.id) || this.columns.set(s.id, r), this.index.add({
        id: s.id,
        type: "participant",
        order: n++,
        path: ["participants", r],
        containers: [],
        ends: null,
        label: s.label,
        sublabel: null,
        hidden: s.hidden ?? !1,
        change: s.change ?? null,
        kind: s.kind,
        style: null,
        row: -1,
        column: r,
        participant: s
      });
    }), e.messages.forEach((s, r) => {
      this.rows.has(s.id) || this.rows.set(s.id, r), this.index.add({
        id: s.id,
        type: "message",
        order: n++,
        path: ["messages", r],
        containers: [],
        ends: [s.from, s.to],
        label: s.label,
        sublabel: null,
        hidden: !1,
        change: s.change ?? null,
        kind: null,
        style: s.style,
        row: r,
        column: -1,
        message: s
      });
    }), this.index.seal();
    for (const s of this.index.objects.values()) (s.type === "participant" ? this.participants : this.messages).push(s.id);
  }
  scene;
  index = new da(yg);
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
const ln = /* @__PURE__ */ new Map(), wg = 64;
function xg(t, e, n) {
  return {
    width: (t * Go + 2 * le.pad) / le.width * Je.width,
    height: (e * Go + 2 * le.pad + n) / le.height * Je.height
  };
}
function kg(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${Ie(e)})` : "";
}
function $g(t) {
  const e = new zr(t), n = Za(e, _n, Qs), s = Sr(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), le.width, _n), r = xg(n.top.width, n.top.height, s), o = kg(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: r.width,
    height: r.height,
    narrower: `Make the picture narrower: shorten the longest message labels${o} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function Mg(t) {
  const e = JSON.stringify(t), n = ln.get(e);
  if (n) return n;
  const s = $g(t);
  if (ln.size >= wg) {
    const r = ln.keys().next().value;
    r !== void 0 && ln.delete(r);
  }
  return ln.set(e, s), s;
}
const _g = Pa, Sg = ["sync", "async", "reply"], er = ["start", "end"], us = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, zg = Be({
  id: Ot,
  kind: ot(_g),
  label: nn,
  hidden: En().optional(),
  ...On
}), Eg = Be({
  id: Ot,
  from: Ge.describe("Id of the participant that sends the message"),
  to: Ge.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: nn,
  style: ot(Sg).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...On
}), Og = {
  participants: _e(zg).min(1).max(us.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: _e(Eg).max(us.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, Tg = {
  at: Ke().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, Ag = oa("sequence", Og, Tg);
function Jo(t, e) {
  return { at: e, reached: t.reach(e) };
}
function Pg(t, e, n) {
  return t.messages.filter((s) => {
    const r = t.rowOf(s);
    return r >= e.reached && r < n.reached;
  });
}
function La(t) {
  return {
    initial: () => Jo(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : Jo(t, n.at),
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
      const { prev: s, cur: r } = e;
      return Pg(t, s.lasting, r.lasting).filter((o) => r.drawn.has(o)).map((o) => ({
        id: `message:${o}`,
        kind: "message",
        targets: [o],
        stepOrder: n.at === o ? 0 : 1 / 0,
        sceneOrder: t.index.order(o),
        timing: { at: "message", duration: ge.message }
      }));
    }
  };
}
const qo = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function Rg(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const r = n.map((o, i) => {
    if (typeof o != "object" || o === null || Array.isArray(o) || !Object.prototype.hasOwnProperty.call(o, "hidden")) return o;
    s = !0, e.error(["messages", i, "hidden"], qo.message, qo.hint);
    const { hidden: a, ...c } = o;
    return c;
  });
  return s ? { ...t, messages: r } : t;
}
function Ig(t, e, n) {
  for (const r of t.index.duplicates)
    n.error([...r.path, "id"], `The id ${Z(r.id)} is already used at ${hs(r.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Ht(n, ["participants"], e.participants.length, us.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Ht(n, ["messages"], e.messages.length, us.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences.");
  const s = e.participants.map((r) => r.id);
  e.participants.forEach((r, o) => gn(n, ["participants", o], r)), e.messages.forEach((r, o) => {
    const i = ["messages", o];
    gn(n, i, r), er.includes(r.id) && n.error([...i, "id"], `A message cannot have the id ${Z(r.id)}: "at": ${Z(r.id)} is the cursor ${r.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${Z(`${r.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = r[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${Z(c)} is ${Xt(l.type)}, not a participant.`, `"from" and "to" name participants: ${Ie(s)}.`) : n.error([...i, a], `No participant with id ${Z(c)}.`, dt(c, s) ?? `Participants: ${Ie(s)}.`);
    }
  });
}
class jg {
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
    if (er.includes(n)) return;
    const s = this.refs.sink, r = this.model.messages, o = this.model.get(n), i = r.length > 0 ? `"at" takes "start", "end" or a message id: ${Ie(r)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!o) {
      const a = dt(n, [...er, ...r]);
      s.error(e, `No message with id ${Z(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (o.type !== "message") {
      const a = r.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${Z(n)} is ${Xt(o.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${Z(n)}: ${Ie(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function Cg(t, e) {
  const n = e.sink, s = new zr(t);
  Ig(s, t, n), De(n, ["title"], t.title, W.sceneTitle, "The title"), De(n, ["summary"], t.summary, W.summary, "The summary"), la(n, t.steps.length, e.inDeck);
  const r = new bs(s.index, t.steps, La(s)), o = new jg(s, r.refs(n));
  return t.steps.forEach((i, a) => o.check(a)), { model: s, states: r.states };
}
function Ng(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [r, o] of s.objects) if (o.status === "busy" && s.drawn.has(r)) return !0;
  return !1;
}
function Zg(t, e, n, s, r, o) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, r, o, (l, u) => u ? nt(r.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (o === "full")
    for (const l of t.messages) {
      const u = r.byId.get(`message:${l}`), h = a.get(l);
      !u || !h || h.entering !== "appear" || (c.set(l, bn(nt(u, i))), a.set(l, { ...h, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, r, o),
    loops: Ng(e, n, o),
    step: n,
    t: i,
    motion: o,
    objects: a,
    drawing: c,
    busyPhase: ha(i, o)
  };
}
function Ko(t, e, n, s, r) {
  const o = t.settled(e, n, s, r);
  return { common: o.common, step: e, t: 0, motion: s, objects: o.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Lg = 9, Wt = { head: 6, label: 3, glyph: Lg }, Yo = { head: 10, message: 6 }, Vn = 3, ut = { side: 22, above: 34, below: 26 };
function Dg(t, e) {
  const n = t.ring, s = n.x + n.width / 2, r = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(r)}) scale(${$(o)} ${$(i)}) translate(${$(-s)} ${$(-r)})` };
}
function Fg(t, e) {
  const n = { x: t.x - e.x * (ke.length + ke.back), y: t.y - e.y * (ke.length + ke.back) }, s = { x: t.x - e.x * (ke.length + 1), y: t.y - e.y * (ke.length + 1) }, r = { x: -e.y, y: e.x }, o = { x: n.x + r.x * ke.half, y: n.y + r.y * ke.half }, i = { x: n.x - r.x * ke.half, y: n.y - r.y * ke.half };
  return `M${$(o.x)} ${$(o.y)}L${$(t.x)} ${$(t.y)}L${$(i.x)} ${$(i.y)}M${$(s.x)} ${$(s.y)}L${$(t.x)} ${$(t.y)}`;
}
class Ug {
  constructor(e, n, s, r, o, i, a) {
    this.id = r, this.placed = o, this.env = i;
    const { box: c, rect: l } = o;
    this.paths = lg(c), this.lifeline = I(e, "line", { class: "rv-lifeline", "data-id": r, x1: o.x, x2: o.x, y1: o.lifeline.top, y2: o.lifeline.bottom }, s), this.root = I(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": r, transform: qe(l.x, l.y) }, n), this.rings = new xr(e, I(e, "g", {}, this.root)), this.fill = I(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = I(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && I(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let h = 0; h < 2; h++) this.outlines.push({ el: I(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = ya(e, c.kind), this.root.appendChild(this.kind));
    const u = I(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new bt(e, u, "rv-label", F.label, i.measure)), this.mark = new _t(e, this.root, Yt, (h, d) => ({ element: Mn(h, d), dots: [] })), this.status = new _t(e, this.root, tn, (h, d) => d === "idle" ? null : $r(h, d)), this.badge = new kr(e, this.root, i);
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
    return n === void 0 && (n = Ye(e, F.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * vs(e);
    if (ee(this.root, s), ee(this.lifeline, s), s <= 0) return;
    const r = this.placed.box, o = st(e.status, "off"), i = st(e.status, "error"), a = st(e.mark, "removed");
    ee(this.fill, 1 - o), ee(this.hatch, i), gt(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, H(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), ee(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * F.label.line, l = r.textTop + (r.textBottom - r.textTop - c) / 2, u = r.centred ? "middle" : "start";
    gt(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: r.textX, y: l, anchor: u, width: r.textWidth, line: F.label.line }), m.opacity(f), m.strike(a), m.fill(o > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(o * 100)}%, var(--rv-text))` : null));
    }), this.kind && H(this.kind, "transform", qe(r.textX - me.glyph - me.glyphGap, l + F.label.line / 2 - me.glyph / 2));
    const h = this.paths;
    this.status.draw(e.status, { x: h.status.x, y: h.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: h.mark.x, y: h.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: h.badge.x, y: h.badge.y, scale: 1, align: h.badgeAlign }), this.rings.draw(e.pulses, (d) => Dg(h, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Tn(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((e) => ({ x: this.rect.x + e.x - Wt.glyph, y: this.rect.y + e.y - Wt.glyph, width: 2 * Wt.glyph, height: 2 * Wt.glyph }));
  }
  lifelinePoints() {
    const { x: e, lifeline: n } = this.placed;
    return [
      { x: e, y: n.top },
      { x: e, y: n.bottom }
    ];
  }
}
class Gg {
  constructor(e, n, s, r, o, i) {
    if (this.placed = s, this.line = new Mr(e, n.messages, s.id, s.route, r, s.label, o, `rv-edge rv-msg rv-msg-${r}`), r === "async") {
      const c = Fg(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) H(l, "d", c);
    }
    this.cover = I(e, "rect", { class: "rv-msg-cover", rx: 3 }, n.covers);
    const a = I(e, "clipPath", { id: i }, n.defs);
    this.clip = I(e, "rect", {}, a), this.clipRef = `url(#${i})`;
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
        const r = s.band;
        H(this.clip, "x", r.x - ut.side), H(this.clip, "width", r.width + 2 * ut.side), H(this.clip, "y", r.y - ut.side), H(this.clip, "height", Math.max(0, ut.side + e * (r.height + ut.side)));
      } else {
        const r = s.to >= s.from, o = s.from + e * (s.to - s.from), i = r ? s.from - ut.side : o, a = r ? o : s.from + ut.side;
        H(this.clip, "x", i), H(this.clip, "width", Math.max(0, a - i)), H(this.clip, "y", s.band.y - ut.above), H(this.clip, "height", s.band.height + ut.above + ut.below);
      }
    }
    n !== this.clipped && (this.clipped = n, H(this.line.root, "clip-path", n ? this.clipRef : null), H(this.cover, "clip-path", n ? this.clipRef : null));
  }
  draw(e, n) {
    this.setClip(n), this.line.draw(e, 0);
    const s = this.line.labelRect(1 - st(e.status, "idle"));
    ee(this.cover, s ? e.visible : 0), s && e.visible > 0 && (H(this.cover, "x", s.x - Vn), H(this.cover, "y", s.y - Vn), H(this.cover, "width", s.width + 2 * Vn), H(this.cover, "height", s.height + 2 * Vn));
  }
}
class Hg {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Wo(n.aspect), this.layout = Za(e.model, n.measure, this.aspect), this.element = I(s, "g", { class: "rv-scene rv-sequence" });
    const r = I(s, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = I(s, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, r), I(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = I(s, "g", { class: "rv-world" }, this.element), this.content = I(s, "g", { class: "rv-content" }, this.world);
    const i = I(s, "g", { class: "rv-lifelines" }, this.content), a = I(s, "g", { class: "rv-msg-covers" }, this.content), c = I(s, "g", { class: "rv-messages" }, this.content), l = I(s, "g", { class: "rv-participants" }, this.content);
    for (const u of this.model.participants) {
      const h = this.layout.heads.get(u);
      h && this.heads.set(u, new Ug(s, l, i, u, h, n, `url(#${o})`));
    }
    this.model.messages.forEach((u, h) => {
      const d = this.layout.messages.get(u), f = this.model.get(u);
      !d || !f || this.messages.set(u, new Gg(s, { covers: a, messages: c, defs: r }, d, f.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return Wo(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e, n) {
    const s = this.messages.get(e);
    if (!s) return;
    const r = s.labelRect(n.objects.get(e)?.status);
    return Ve(Ct([...s.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...r ? [r] : []]), Yo.message);
  }
  rectOf(e, n) {
    const s = this.model.get(e);
    if (s) {
      if (s.type === "participant") {
        const r = this.heads.get(e);
        return r ? Ve(r.rect, Yo.head) : void 0;
      }
      return this.messageRect(e, n);
    }
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const s = this.state(n.step), r = new Set(e.ids), o = [];
    for (const i of e.ids) {
      const a = this.rectOf(i, s);
      a && o.push(a);
    }
    for (const i of this.messages.keys()) {
      const a = this.model.get(i)?.ends;
      if (r.has(i) || !a || !r.has(a[0]) || !r.has(a[1]) || !s.drawn.has(i)) continue;
      const c = this.messageRect(i, s);
      c && o.push(c);
    }
    return o.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: Ct(o), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    if (s.type === "participant") return this.heads.get(e)?.rect;
    const r = this.messages.get(e);
    if (!r) return;
    const o = this.state(n.step), i = r.labelRect(o.objects.get(e)?.status), a = r.line.geometry.mid, c = r.placed.label.markRoom;
    return i ? { ...i, x: i.x + c, width: Math.max(1, i.width - c) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), r = [], o = [];
    for (const [a, c] of this.heads) {
      if (!s.drawn.has(a)) continue;
      r.push(Ve(c.rect, Wt.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && r.push(Ve(l, 2)), r.push(...c.cornerRects()), o.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && r.push(Ve(l, Wt.label)), o.push(c.line.geometry.samples.filter((u, h, d) => h % 4 === 0 || h === d.length - 1));
    }
    const i = { rects: r, lines: o };
    return this.obstacleCache.set(e, i), i;
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, H(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, r] of this.heads) {
      const o = e.objects.get(s);
      o && r.draw(o, e.busyPhase);
    }
    for (const [s, r] of this.messages) {
      const o = e.objects.get(s);
      o && r.draw(o, e.drawing.get(s));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class Wg {
  constructor(e) {
    this.scene = e, this.model = new zr(e), this.machine = new bs(this.model.index, e.steps, La(this.model));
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
  frame(e, n, s, r) {
    return e < 0 ? Ko(this.machine, -1, 0, r, !1) : Zg(this.model, this.machine, e, n, s, r);
  }
  leaving(e, n, s) {
    return Ko(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Hg(this, e);
  }
}
function Os(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Bg(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => Os({ ...n })),
    messages: t.messages.map((n) => Os({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => Os({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Vg = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-msg-cover { fill: var(--rv-bg); stroke: none; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Xo = ca({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: Ag,
  css: Vg,
  normalise: Bg,
  check: (t, e, n) => {
    Cg(e, n);
  },
  size: (t) => Mg(t),
  engine: (t) => new Wg(t)
}), Jg = {
  ...Xo,
  validate(t, e) {
    const n = e.sink.errors.length, s = Rg(t, e.sink), r = Xo.validate(s, e);
    return e.sink.errors.length > n ? void 0 : r;
  }
}, qg = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: rg,
  sequence: Jg
}, Symbol.toStringTag, { value: "Module" })), An = new Map(Object.values(qg).map((t) => [t.name, t])), Da = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"], Ft = "http://www.w3.org/2000/svg";
class Kg {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = nr();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: ge.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: et(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, r) {
    if (e < 0) return this.base([]);
    const o = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = xn(n, r);
    i !== void 0 && a > 0 && o.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = nt(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && o.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(o);
  }
  leaving(e, n, s) {
    const r = this.scene.steps[e]?.title, o = xn(n, s);
    return this.base(r !== void 0 && o > 0 ? [{ key: `title:${String(e)}`, step: e, text: r, opacity: o }] : []);
  }
  createView(e) {
    return new Yg(this.scene, e);
  }
}
const Ut = { x: 0, y: 0, width: 420, height: 160 };
class Yg {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(Ft, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Ft, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Ft, "g"), this.world.appendChild(this.content);
    const r = s.createElementNS(Ft, "rect");
    r.setAttribute("x", "0"), r.setAttribute("y", "0"), r.setAttribute("width", String(Ut.width)), r.setAttribute("height", String(Ut.height)), r.setAttribute("rx", "14"), r.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(r);
    const o = s.createElementNS(Ft, "text");
    o.setAttribute("x", String(Ut.width / 2)), o.setAttribute("y", "70"), o.setAttribute("class", "rv-placeholder-title"), o.textContent = e.title, this.content.appendChild(o);
    const i = s.createElementNS(Ft, "text");
    i.setAttribute("x", String(Ut.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Ut }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Ut }], lines: [] };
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
const Xg = { drawn: An, named: Da };
function Fa(t) {
  return Jf(t, Xg);
}
function Qg(t) {
  const e = An.get(t.template);
  return e ? e.engine(t) : new Kg(t);
}
function Ua(t) {
  return new qf(t, Qg);
}
function Ga(t) {
  const e = Fa(t);
  if (!e.ok) throw new ri(e.issues, e.warnings);
  return Ua(e.value);
}
function yb(t) {
  const e = Ga(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const eb = `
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
  font-family: ${Vs};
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
.rv-root text { font-family: ${Vs}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${ba}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${F.frameTitle.size}px; font-weight: ${F.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${F.stubName.size}px; font-weight: ${F.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${F.label.size}px; font-weight: ${F.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${F.sublabel.size}px; font-weight: ${F.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${F.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${F.groupLabel.size}px; font-weight: ${F.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${F.edgeLabel.size}px; font-weight: ${F.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${F.badge.size}px; font-weight: ${F.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${F.title.size}px; font-weight: ${F.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${F.callout.size}px; font-weight: ${F.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function tb(t) {
  return eb.replace(/PREFIX/g, t);
}
const Ha = {
  maxScale: le.maxScale,
  pad: le.pad
};
function Wa(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Ts(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), r = Math.max(1, e.height - e.top - 2 * e.pad), o = s / Math.max(1, n.width), i = r / Math.max(1, n.height), a = Ha.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(o, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function nb(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const r = Wa(s), o = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: o };
  const a = r.x + e.zoom * (t.cx - e.cx) / (1 - i), c = r.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - r.x) / t.zoom + t.cx, u = (c - r.y) / t.zoom + t.cy;
  return { cx: l - (a - r.x) / o, cy: u - (c - r.y) / o, zoom: o };
}
function fn(t, e) {
  const n = Wa(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function As(t, e, n, s) {
  const r = fn(t, e);
  return { x: r.x + n * r.scale, y: r.y + s * r.scale };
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
class sb {
  constructor(e, n, s) {
    this.doc = e, this.measure = s, this.root = I(e, "g", { class: "rv-hud" }, n), this.noteLayer = I(e, "g", {}, this.root), this.titleLayer = I(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const s = /* @__PURE__ */ new Set(), r = Ta(n);
    for (const o of e) {
      s.add(o.key);
      let i = this.titles.get(o.key);
      if (!i) {
        const a = I(this.doc, "g", {}, this.titleLayer), c = I(this.doc, "rect", { class: "rv-title-rule", x: Me.titleX, y: Me.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new bt(this.doc, a, "rv-title-text", F.title, this.measure) }, this.titles.set(o.key, i);
      }
      i.text.set(o.text, { x: Me.titleX + 13, y: Me.titleY, anchor: "start", width: r, line: F.title.line }), H(i.rule, "height", Math.max(1, i.text.lineCount()) * F.title.line - 4), ee(i.root, o.opacity);
    }
    for (const [o, i] of this.titles)
      s.has(o) || (i.root.remove(), this.titles.delete(o));
  }
  noteSize(e, n = Me.noteMax) {
    const s = Ye(e, F.callout, n, this.measure);
    let r = 0;
    for (const o of s) r = Math.max(r, this.measure.width(o, F.callout));
    return { width: Math.ceil(r) + 2 * Me.notePadX, height: s.length * F.callout.line + 2 * Me.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, r, o, i = []) {
    const a = $e.bigShare * o.width * o.height, c = i.filter((u) => u.width * u.height <= a);
    let l = null;
    return [Me.noteMax, ...$e.narrower.filter((u) => u < Me.noteMax)].forEach((u, h) => {
      if (l && l.score < $e.cover) return;
      const d = this.placeWrapped(e, u, n, s, r, o, c), f = d.score + h * $e.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Me.noteMax };
  }
  placeWrapped(e, n, s, r, o, i, a) {
    const c = this.noteSize(e, n), l = c.width, u = c.height, h = s.x + s.width / 2, d = s.y + s.height / 2, f = (k) => Math.max(i.x, Math.min(i.x + i.width - l, k)), p = (k) => Math.max(i.y, Math.min(i.y + i.height - u, k)), m = [];
    for (const k of $e.rings) {
      const O = Me.noteGap + k;
      for (const S of $e.angles) {
        const z = Math.cos(S * Math.PI / 180), E = -Math.sin(S * Math.PI / 180), L = Math.min(
          Math.abs(z) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(z) : 1 / 0,
          Math.abs(E) > 1e-6 ? (s.height / 2 + O + u / 2) / Math.abs(E) : 1 / 0
        );
        m.push([f(h + z * L - l / 2), p(d + E * L - u / 2)]);
      }
    }
    const x = Math.min($e.grid, Math.max($e.gridMin, Math.round(Math.min(i.width, i.height) / $e.gridCells)));
    for (let k = i.y; k <= i.y + i.height - u; k += x)
      for (let O = i.x; O <= i.x + i.width - l; O += x) m.push([O, k]);
    const b = (k) => Lt(k, s) >= 0.5 * Math.min(k.width * k.height, s.width * s.height), w = r.rects.filter((k) => !b(k)), _ = [];
    for (const k of r.lines)
      for (let O = 0; O + 1 < k.length; O++) {
        const S = k[O], z = k[O + 1];
        _.push([S.x, S.y, z.x, z.y]);
      }
    let v = m[0] ?? [h, d], y = 1 / 0;
    return m.forEach(([k, O], S) => {
      const z = { x: k, y: O, width: l, height: u }, E = Math.max(k, Math.min(h, k + l)), L = Math.max(O, Math.min(d, O + u)), Y = Math.max(s.x, Math.min(E, s.x + s.width)), U = Math.max(s.y, Math.min(L, s.y + s.height));
      let V = S * $e.order + Math.hypot(E - Y, L - U) * $e.length;
      Lt(z, s) > 0 && (V += $e.forbid);
      for (const re of a) (Lt(z, re) > 0 || Lt(re, s) === 0 && on(E, L, Y, U, re)) && (V += $e.forbid);
      for (const re of o) {
        if (V >= y) return;
        Lt(z, re.bubble) > 0 && (V += $e.forbid), on(E, L, Y, U, re.bubble) && (V += $e.forbid);
        const [Q, q, ie, ce] = re.leader;
        on(Q, q, ie, ce, z) && (V += $e.forbid);
      }
      let oe = 0, ne = 0;
      for (const re of w) {
        if (V >= y) return;
        const Q = Lt(z, re);
        Q > 0 && (oe += Q, ne++), on(E, L, Y, U, re) && (V += $e.leaderText);
      }
      oe > 0 && (V += $e.cover + ne * $e.object + oe * $e.area);
      for (const [re, Q, q, ie] of _) {
        if (V >= y) return;
        on(re, Q, q, ie, z) && (V += $e.line);
      }
      V < y && (y = V, v = [k, O]);
    }), { score: y, placement: { dx: v[0] - h, dy: v[1] - d, width: l, height: u, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, r = e.y + e.height / 2, o = s + n.dx, i = r + n.dy, a = Math.max(o, Math.min(s, o + n.width)), c = Math.max(i, Math.min(r, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), u = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, u];
  }
  drawNote(e, n, s) {
    let r = this.notes.get(e.key);
    if (!r) {
      const f = I(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [w, _] of this.notes) Qo(w, e.key) > 0 && (p === null || Qo(w, this.keyOf(p)) < 0) && (p = _.root);
      this.noteLayer.insertBefore(f, p);
      const m = I(this.doc, "line", { class: "rv-note-leader" }, f), x = I(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = I(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      r = { root: f, box: b, leader: m, dot: x, text: new bt(this.doc, f, "rv-note-text", F.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, r);
    }
    const o = n.x + n.width / 2, i = n.y + n.height / 2, a = o + s.dx, c = i + s.dy;
    H(r.box, "x", a), H(r.box, "y", c), H(r.box, "width", s.width), H(r.box, "height", s.height), r.text.set(e.text, { x: a + Me.notePadX, y: c + Me.notePadY, anchor: "start", width: s.wrap + 1, line: F.callout.line });
    const l = Math.max(a, Math.min(o, a + s.width)), u = Math.max(c, Math.min(i, c + s.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return H(r.leader, "x1", l), H(r.leader, "y1", u), H(r.leader, "x2", h), H(r.leader, "y2", d), H(r.dot, "cx", h), H(r.dot, "cy", d), ee(r.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function Qo(t, e) {
  const n = t.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r), s = e.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r);
  for (let r = 0; r < Math.max(n.length, s.length); r++) {
    const o = n[r], i = s[r];
    if (o !== i)
      return o === void 0 ? -1 : i === void 0 ? 1 : typeof o == "number" && typeof i == "number" ? o - i : String(o) < String(i) ? -1 : 1;
  }
  return 0;
}
function Ba(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Bp(t),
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
const rb = ["light", "dark", "auto"], ob = ["full", "reduced", "auto"], ei = ["step", "error", "select", "interact"], ti = oi([]);
let ib = 0;
const ab = 16 / 9;
class Er {
  constructor(e, n, s, r, o) {
    this.host = e, this.program = o ?? Ga(s);
    const i = r.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = ni(r.theme ?? "auto"), this.motionSetting = si(r.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++ib)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [tb(this.prefix), ...[...An.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(va, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = I(a, "g", { class: "rv-stage" }, this.svg), this.hud = new sb(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = ti;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : ab;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), r = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    H(r.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(r.element), s.view.destroy()) : this.stage.appendChild(r.element), this.views.set(e.index, { view: r, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : ti, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    if (this.guard(), this.checkStep(e), e === this.current) return Promise.resolve({ completed: !0 });
    const s = e >= 0 && (n.animate ?? e === this.current + 1);
    this.settle(!1), this.enterStep(e, s), this.running = !0;
    const r = new Promise((o) => {
      this.pending = { resolve: o, kind: s ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(e), r;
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
    this.guard(), this.themeSetting = ni(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = si(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !ei.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${ei.join(", ")}.`);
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
    this.running && this.lastTime !== null && this.advance(Math.max(0, e - this.lastTime)), this.lastTime = this.running ? e : null;
    const n = this.drawNow(), s = this.pending;
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, tc(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = Sr(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Ha.pad };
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
    const r = e >= 0 ? this.program.at(e).step : -1, o = n.engine.frame(r, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, o, r, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, u = l ? nt(c, this.t) : 1, h = [...o.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [b, w] of this.views)
      b !== n.index && b !== f?.index && H(w.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const b = this.views.get(f.index);
      if (b) {
        const w = this.program.at(e - 1).step, _ = f.engine.leaving(w, this.t, this.motion), v = this.viewport(f), y = Ts(b.view.bounds(_.common.camera.to, { step: w, frame: _ }), v);
        this.place(b, y, 1, v), H(b.view.element, "visibility", null), ee(b.view.element, 1 - u), b.view.draw(_, { zoom: y.zoom, fromZoom: y.zoom, toZoom: y.zoom, p: 1 }), h.push(..._.common.titles.map((k) => ({ ...k, opacity: k.opacity * (1 - u) })));
        for (const k of _.common.callouts) d.push({ frame: { ...k, opacity: k.opacity * (1 - u) }, placed: b, at: { step: w, frame: _ }, camera: y, target: y, viewport: v });
      }
    }
    const p = o.common.camera.p, m = this.running && !l && o.common.camera.fade >= 1 && p > 0 && p < 1, x = m ? a.from : a.view;
    this.place(s, x, o.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), H(s.view.element, "visibility", null), ee(s.view.element, u), s.view.draw(o, { zoom: x.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, o.common.camera.fade, i), this.hud.drawTitles(h, this.width);
    for (const b of o.common.callouts) {
      const w = b.step === r ? a.to : a.from;
      d.push({ frame: b, placed: s, at: { step: r, frame: o }, camera: a.view, target: w, viewport: i });
    }
    return this.drawNotes(d), o.loops === !0;
  }
  cameraFor(e, n, s, r) {
    const o = n.common.camera, i = Ts(e.bounds(o.from, { step: s - 1, frame: n }), r), a = Ts(e.bounds(o.to, { step: s, frame: n }), r);
    return { view: nb(i, a, o.p, r), from: i, to: a };
  }
  place(e, n, s, r) {
    const o = fn(n, r);
    H(e.view.world, "transform", qe(o.x, o.y, o.scale)), ee(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const r = fn(e.from, e.viewport), o = fn(e.view, e.viewport), i = o.scale / r.scale, a = o.x - i * r.x, c = o.y - i * r.y;
      n = `translate(${$(a)}px, ${$(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = qe(-a / i, -c / i, 1 / i);
    }
    H(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, r) {
    if (s >= 1) return;
    const o = e.view.content.cloneNode(!0), i = fn(n, r), a = I(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: qe(i.x, i.y, i.scale) });
    ee(a, 1 - s), a.appendChild(o), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, r) {
    const o = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(o);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(o, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (w) => {
      const _ = As(s, r, w.x, w.y);
      return { x: _.x, y: _.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = u.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((w) => w.map((_) => As(s, r, _.x, _.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Me.titleMax + 40), height: Me.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, x = [], b = (c?.focus ?? []).flatMap((w) => {
      const _ = u.anchor(w, h);
      return _ ? [d(_)] : [];
    });
    return l.forEach((w, _) => {
      const v = u.anchor(w.at, h);
      if (!v) return;
      const y = d(v), k = this.hud.place(w.text, y, p, x, m, b);
      x.push({ bubble: { x: y.x + y.width / 2 + k.dx, y: y.y + y.height / 2 + k.dy, width: k.width, height: k.height }, leader: this.hud.leader(y, k) }), a.set(`callout:${String(n)}:${String(_)}`, k);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const r = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), o = s.placed.view.anchor(s.frame.at, s.at);
      if (!r || !o) continue;
      const i = As(s.camera, s.viewport, o.x, o.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: o.width * s.camera.zoom, height: o.height * s.camera.zoom }, r), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function ni(t) {
  if (!rb.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function si(t) {
  if (!ob.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function cb(t, e, n, s) {
  if (!(t instanceof Er)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function lb(t, e, n, s = {}) {
  return new Er(t, e, n, s, Ua(n));
}
function ub(t, e, n, s = {}) {
  return new Er(t, e, n, s);
}
function wb(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return ub(Ba(t.ownerDocument), t, e, n);
}
const hb = 900;
function Ps(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Rs() {
  return [...An.keys()];
}
function db(t) {
  const e = [];
  if (!Ps(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Ie(Rs())}.` });
  else if (!An.has(n)) {
    const s = Da.includes(n), r = s ? void 0 : dt(n, Rs());
    e.push({
      path: "template",
      message: s ? `The template ${Z(n)} is not drawn by this build of the library.` : `Unknown template ${Z(n)}.`,
      hint: `${r ? `${r} ` : ""}This build draws: ${Ie(Rs())}.`
    });
  }
  if (!Ps(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    mb.has(s) || e.push({ path: hs([s]), message: `A visual has no field ${Z(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${Z(s)} into "data" if it belongs to the scene, or remove it.` });
  return Ps(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function fb(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const pb = /* @__PURE__ */ new Set(["template", "steps"]), mb = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function gb(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return pb.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Is(t) {
  return t.map((e) => ({ ...e, path: gb(e.path) }));
}
function bb(t) {
  const e = db(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Fa(fb(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Is(n.warnings) } : { ok: !1, issues: Is(n.issues), warnings: Is(n.warnings) };
}
function vb(t, e, n, s) {
  const r = bb(n);
  if (!r.ok) throw new ri(r.issues, r.warnings);
  const o = s.theme, i = lb(t, e, r.value, { theme: o, step: -1 }), a = s.fullLength === !0 ? null : hb;
  return {
    viz: i,
    goTo(c, l) {
      cb(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function xb(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return vb(Ba(t.ownerDocument), t, e, n);
}
export {
  ri as VizValidationError,
  wb as createViz,
  yb as listSteps,
  xb as mount,
  Fa as validateScene,
  bb as validateVisual
};
