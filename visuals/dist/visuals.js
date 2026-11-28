const hc = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function en(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : hc.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class dr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(Lr([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(Lr([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new dr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function Lr(t, e, n) {
  const s = { path: en(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class pi extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], r = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", o = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${r}${o}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function dc(t, e) {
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
function Re(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Ae(t, e, n) {
  return t + (e - t) * n;
}
function Be(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const fc = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], pc = ["insert", "update", "delete", "addColumn", "removeColumn"], ge = {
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
function fr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of fc) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of pc) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const mc = fr();
function mi(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", r = e.kinds ?? mc, o = t.some((v) => v.timing.at === "lead") ? ge.lead : 0, i = t.some((v) => v.kind === "appear") ? o + ge.main : o, a = /* @__PURE__ */ new Map();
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
        a.set(v.id, { seed: v, start: i, duration: y.segments.reduce(($, O) => $ + O.duration, 0) });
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
    const $ = a.get(v);
    $ && ($.start = y);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, y) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, y));
  };
  for (const v of a.values()) {
    const y = v.seed.timing;
    if (y.at === "packet" && f(y.arrives, v.start + v.duration), y.at === "mover") {
      let $ = v.start;
      for (const O of y.segments) {
        $ += O.duration;
        for (const _ of O.arrives) f(_, $);
      }
      f(y.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const y = v.seed.waitFor;
    if (y === void 0) continue;
    const $ = d.get(y);
    $ !== void 0 && (p.add(v.seed.id), v.duration = ge.wait, n.has(v.seed.id) || (v.start = $));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = o), v.duration = ge.reduced;
  const m = (v) => r.get(v.kind) ?? 1e3, x = [...a.values()].sort((v, y) => v.start - y.start || m(v.seed) - m(y.seed) || v.seed.stepOrder - y.seed.stepOrder || v.seed.sceneOrder - y.seed.sceneOrder || gc(v.seed.id, y.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, w = 1 / 0, k = -1 / 0;
  for (const v of x)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (w = Math.min(w, v.start), k = Math.max(k, v.start + v.duration));
  return {
    motion: s,
    actions: x,
    byId: new Map(x.map((v) => [v.id, v])),
    runEnd: b,
    t0: o,
    t1: i,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: k }
  };
}
function gc(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function st(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Re((e - t.start) / t.duration) : 1;
}
function bc(t, e, n) {
  const s = t.runEnd, r = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < r ? (n - e.start) / e.duration : null;
  const { p0: o, p1: i } = t.packetSpan, a = s + ge.pause;
  if (n < a) return null;
  const c = i - o + ge.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - o;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function vc(t) {
  return t === "reduced" ? ge.reduced : ge.leave;
}
function Lt(t, e) {
  return 1 - Re(t / (e === "reduced" ? ge.reduced : ge.leave));
}
const U = {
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
function Hs(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, r]) => e.indexOf(+s) === -1).map(([s, r]) => r);
}
function Dr(t, e = "|") {
  return t.map((n) => xi(n)).join(e);
}
function Vs(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class yc {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function pr(t) {
  return new yc(t);
}
function wc(t) {
  return t == null;
}
function mr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function xc(t, e) {
  const n = t / e, s = Math.round(n), r = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < r ? 0 : n - s;
}
function At(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function gi(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function vt(t) {
  return gi(t._zod.def) ?? t._zod.def.shape;
}
function bi(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return At(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function vi(t, e, n) {
  e in t ? At(t, e, n) : t[e] = n;
}
function Dt(t, e, n, s) {
  const r = vt(e);
  for (const o of n) {
    const i = Object.getOwnPropertyDescriptor(r, o);
    i.enumerable && (i.get ? bi(t, o, () => {
      const a = e._zod.def.shape[o];
      return s ? s(a, o) : a;
    }) : vi(t, o, s ? s(i.value, o) : i.value));
  }
}
function kc(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? bi(t, n, () => e[n]) : vi(t, n, s.value));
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
function $c(t) {
  return JSON.stringify(t);
}
function Mc(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const yi = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function ss(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const _c = /* @__PURE__ */ pr(() => {
  if (ot.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function sn(t) {
  if (ss(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(ss(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function wi(t) {
  return sn(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Sc = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function rn(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function It(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function Y(t) {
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
function xi(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function zc(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const ki = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Ec = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Oc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const o = {};
  return Dt(o, t, vs(t, e)), It(t, He(n, { shape: o, checks: [] }));
}
function vs(t, e) {
  const n = vt(t), s = [];
  for (const r of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, r)?.enumerable)
      throw new Error(`Unrecognized key: "${String(r)}"`);
    e[r] && s.push(r);
  }
  return s;
}
function Tc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const o = new Set(vs(t, e)), i = {};
  return Dt(i, t, Reflect.ownKeys(vt(t)).filter((a) => !o.has(a))), It(t, He(n, { shape: i, checks: [] }));
}
function Ac(t, e) {
  if (!sn(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const r = vt(t);
    for (const o of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(r, o) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return It(t, He(t._zod.def, { shape: $i(t, e) }));
}
function $i(t, e) {
  const n = {};
  return Dt(n, t, Reflect.ownKeys(vt(t))), kc(n, e), n;
}
function Ic(t, e) {
  if (!sn(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return It(t, He(t._zod.def, { shape: $i(t, e) }));
}
function Pc(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Dt(n, t, Reflect.ownKeys(vt(t))), Dt(n, e, Reflect.ownKeys(vt(e)));
  const s = He(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return It(t, s);
}
function Fr(t, e, n, s = "partial") {
  const o = e._zod.def.checks;
  if (o && o.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(vs(e, n)) : void 0, c = {};
  return Dt(c, e, Reflect.ownKeys(vt(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), It(e, He(e._zod.def, { shape: c, checks: [] }));
}
function Rc(t, e, n) {
  const s = n ? new Set(vs(e, n)) : void 0, r = {};
  return Dt(r, e, Reflect.ownKeys(vt(e)), (o, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? o : new t({ type: "nonoptional", innerType: o })
  )), It(e, He(e._zod.def, { shape: r }));
}
function mt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function Cc(t, e = 0) {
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
function mn(t) {
  return typeof t == "string" ? t : t?.message;
}
function Wr(t) {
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
function Js(t, e, n) {
  var s;
  for (let r = e; r < t.length; r++)
    (s = t[r]).schema ?? (s.schema = n);
}
function zt(t, e, n) {
  var s;
  const r = t.inst?._zod?.traits;
  r?.has("$ZodType") && (r.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const o = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : mn(t.inst?._zod.def?.error?.(t)) ?? mn(o?.(t)) ?? mn(e?.error?.(t)) ?? mn(n.customError?.(t)) ?? mn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const jc = /[\uD800-\uDBFF]/;
function gr(t) {
  const e = t.length;
  if (!jc.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function br(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function Nc(t) {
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
function On(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function Zc(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : Lc(t, n, s.value);
  }
}
function Et(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Mi(t, e, n) {
  return Et(t, e, n, !1);
}
function _i(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Et(this, n, s(this));
      },
      set(r) {
        Et(this, n, r);
      }
    });
  }
  return e;
}
function Lc(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : Et(this, e, n.bind(this));
    },
    set(s) {
      Et(this, e, s);
    }
  });
}
function Dc(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Ts, xt = !1;
const Fc = {
  configurable: !0,
  get() {
    xt = !0;
  }
};
function ue(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && Ts !== t._zod) {
    Ts = void 0;
    return;
  }
  Ts = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Fc);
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
function Wc(t, e, n, s) {
  const r = Dc(t, e);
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
const Uc = "~constantCatch";
function Gc(t) {
  const e = () => t;
  return e[Uc] = !0, e;
}
var Ur;
const As = { value: void 0, enumerable: !1 };
let Gr = "captureStackTrace" in Error ? Error : null;
function Bc(t) {
  const e = Gr;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return Gr = null, new t();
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
      As.value = new o(f);
      try {
        Object.defineProperty(d, "_zod", As);
      } finally {
        As.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), x = d._zod.constr.prototype;
      let b = m;
      for (; b && b !== x; )
        b = Object.getPrototypeOf(b);
      const w = b ?? m;
      a.has(w) || (a.add(w), Zc(w, i));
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
    const f = s?.Parent ? Bc(u) : this;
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
class Nt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Si extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Ur = globalThis).__zod_globalConfig ?? (Ur.__zod_globalConfig = {});
const ot = globalThis.__zod_globalConfig;
function dt(t) {
  return t && Object.assign(ot, t), ot;
}
function Hc() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Vs, 2)), t.message;
}
function Vc(t) {
  this._zod.message = t;
}
const Jc = {
  get: Hc,
  set: Vc,
  enumerable: !0,
  configurable: !0
}, Is = { value: void 0, enumerable: !1 }, Br = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Kc = (t, e) => {
  t.name = "$ZodError", Is.value = e, Object.defineProperty(t, "issues", Is), Is.value = void 0, Object.defineProperty(t, "message", Jc);
  const n = Object.getPrototypeOf(t);
  Br.has(n) || (Br.add(n), Object.defineProperty(n, "toString", {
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
}, Xc = A("$ZodError", Kc);
function Yc(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function qc(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const r of t.issues)
    r.path.length > 0 ? Yc(n, r.path[0], () => []).push(e(r)) : s.push(e(r));
  return { formErrors: s, fieldErrors: n };
}
function Qc(t, e = (n) => n.message) {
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
function ys(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const vr = (t) => {
  const e = (n, s, r, o) => {
    const i = r ? { ...r, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new Nt();
    if (a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => zt(l, i, dt())));
      throw yi(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, yr = (t) => {
  const e = async (n, s, r, o) => {
    const i = r ? { ...r, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => zt(l, i, dt())));
      throw yi(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, wr = (t) => (e, n, s) => {
  const r = s ? { ...s, async: !1 } : { async: !1 }, o = e._zod.run({ value: n, issues: [] }, r);
  if (o instanceof Promise)
    throw new Nt();
  return o.issues.length ? zi(t, o.issues, r) : { success: !0, data: o.value };
};
function zi(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((r) => zt(r, n, dt()))), e = void 0, n = void 0), s;
    },
    set error(r) {
      s = r, e = void 0, n = void 0;
    }
  };
}
const xr = (t) => async (e, n, s) => {
  const r = s ? { ...s, async: !0 } : { async: !0 };
  let o = e._zod.run({ value: n, issues: [] }, r);
  return o instanceof Promise && (o = await o), o.issues.length ? zi(t, o.issues, r) : { success: !0, data: o.value };
}, el = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), tl = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), nl = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== el)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return sl(t, e, n);
});
function sl(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, r = t._zod.bag.fallbackRun;
  let o;
  if (r ? (s[tl] = !0, o = r({ value: e, issues: [] }, s)) : o = t._zod.run({ value: e, issues: [] }, s), o instanceof Promise)
    throw new Nt();
  return o.issues.length === 0;
}
const rl = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let r = t._zod.run({ value: e, issues: [] }, s);
  return r instanceof Promise && (r = await r), r.issues.length === 0;
}, ol = (t) => {
  const e = vr(t), n = (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return e(s, r, a, ys(n, i));
  };
  return n;
}, il = (t) => {
  const e = vr(t), n = (s, r, o, i) => e(s, r, o, ys(n, i));
  return n;
}, al = (t) => {
  const e = yr(t), n = async (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return await e(s, r, a, ys(n, i));
  };
  return n;
}, cl = (t) => {
  const e = yr(t), n = async (s, r, o, i) => await e(s, r, o, ys(n, i));
  return n;
}, ll = (t) => (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return wr(t)(e, n, r);
}, ul = (t) => (e, n, s) => wr(t)(e, n, s), hl = (t) => async (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return xr(t)(e, n, r);
}, dl = (t) => async (e, n, s) => xr(t)(e, n, s), fl = /^[cC][0-9a-z]{6,}$/, pl = /^[0-9a-z]+$/, ml = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, gl = /^[0-9a-vA-V]{20}$/, bl = /^[A-Za-z0-9]{27}$/, vl = /^[a-zA-Z0-9_-]{21}$/;
function yl(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const wl = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, xl = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Hr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, kl = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, $l = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Ml() {
  return new RegExp($l, "u");
}
const _l = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Sl = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, zl = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, El = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Ol = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Tl = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Al = /^https?$/, Il = /^\+[1-9]\d{6,14}$/, Ei = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Pl(t) {
  return new RegExp(`^${t}$`);
}
const Rl = /* @__PURE__ */ Pl(Ei);
function Ks(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Cl(t) {
  return new RegExp(`^${Ks(t)}$`);
}
function jl(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Ks({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Ks({ precision: t.precision })}` : n;
  return new RegExp(`^${Ei}T(?:${s})$`);
}
const Nl = /^[\s\S]{0,}$/, Zl = /^-?\d+$/, kr = /^-?\d+(?:\.\d+)?$/, Ll = /^(?:true|false)$/i, Dl = /^null$/i, Fl = /^[^A-Z]*$/, Wl = /^[^a-z]*$/, Ge = /* @__PURE__ */ A("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), $r = (t) => {
  const e = t.value;
  return !wc(e) && e.length !== void 0;
}, rs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Oi = /* @__PURE__ */ A("$ZodCheckLessThan", (t, e) => {
  Ge.init(t, e);
  const n = rs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: rs[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Ti = /* @__PURE__ */ A("$ZodCheckGreaterThan", (t, e) => {
  Ge.init(t, e);
  const n = rs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: rs[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Ul = /* @__PURE__ */ A("$ZodCheckMultipleOf", (t, e) => {
  Ge.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : xc(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Gl = /* @__PURE__ */ A("$ZodCheckNumberFormat", (t, e) => {
  Ge.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [r, o] = ki[e.format];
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
}), Bl = /* @__PURE__ */ A("$ZodCheckMaxLength", (t, e) => {
  var n;
  Ge.init(t, e), (n = t._zod.def).when ?? (n.when = $r), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o > e.maximum ? gr(r) : o) <= e.maximum)
      return;
    const a = br(r);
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
}), Hl = /* @__PURE__ */ A("$ZodCheckMinLength", (t, e) => {
  var n;
  Ge.init(t, e), (n = t._zod.def).when ?? (n.when = $r), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o >= e.minimum && o < e.minimum * 2 ? gr(r) : o) >= e.minimum)
      return;
    const a = br(r);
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
}), Vl = /* @__PURE__ */ A("$ZodCheckLengthEquals", (t, e) => {
  var n;
  Ge.init(t, e), (n = t._zod.def).when ?? (n.when = $r), t._zod.check = (s) => {
    const r = s.value, o = r.length, i = typeof r == "string" && o >= e.length && o <= e.length * 2 ? gr(r) : o;
    if (i === e.length)
      return;
    const a = br(r), c = i > e.length;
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
}), ws = /* @__PURE__ */ A("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  Ge.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (r) => {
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
}), Jl = /* @__PURE__ */ A("$ZodCheckRegex", (t, e) => {
  ws.init(t, e), t._zod.check = (n) => {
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
}), Kl = /* @__PURE__ */ A("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Fl), ws.init(t, e);
}), Xl = /* @__PURE__ */ A("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Wl), ws.init(t, e);
}), Yl = /* @__PURE__ */ A("$ZodCheckIncludes", (t, e) => {
  Ge.init(t, e);
  const n = rn(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), ql = /* @__PURE__ */ A("$ZodCheckStartsWith", (t, e) => {
  Ge.init(t, e);
  const n = new RegExp(`^${rn(e.prefix)}.*`);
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
}), Ql = /* @__PURE__ */ A("$ZodCheckEndsWith", (t, e) => {
  Ge.init(t, e);
  const n = new RegExp(`.*${rn(e.suffix)}$`);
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
}), eu = /* @__PURE__ */ A("$ZodCheckOverwrite", (t, e) => {
  Ge.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class tu {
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
const nu = {
  major: 4,
  minor: 6,
  patch: 7
}, be = /* @__PURE__ */ A("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = nu;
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
      let u = mt(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (Cc(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Nt();
        if (h || p instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Js(a.issues, f, t), u || (u = mt(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Js(a.issues, f, t), u || (u = mt(a, f));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (mt(a))
        return a.aborted = !0, a;
      const u = o(c, r, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new Nt();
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
          throw new Nt();
        return l.then((u) => o(u, r, c));
      }
      return o(l, r, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Mi(this, "~standard", Ii(this));
  },
  set "~standard"(t) {
    Et(this, "~standard", t);
  }
}), Ai = (t, e) => t.issues.length ? { issues: t.issues.map((n) => zt(n, e, dt())) } : { value: t.value };
async function su(t, e) {
  const n = { async: !0 };
  return Ai(await t._zod.run({ value: e, issues: [] }, n), n);
}
function Ii(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return Ai(s, n);
      } catch {
      }
      return su(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Mr = /* @__PURE__ */ A("$ZodString", (t, e) => {
  be.init(t, e), t._zod.pattern = e.pattern ?? Nl, t._zod.parse = (n, s) => {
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
}), ve = /* @__PURE__ */ A("$ZodStringFormat", (t, e) => {
  ws.init(t, e), Mr.init(t, e);
}), ru = /* @__PURE__ */ A("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = xl), ve.init(t, e);
}), ou = /* @__PURE__ */ A("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = Hr(s));
  } else
    e.pattern ?? (e.pattern = Hr());
  ve.init(t, e);
}), iu = /* @__PURE__ */ A("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = kl), ve.init(t, e);
}), Pi = 1, os = 2;
function Ri(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function au(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Ri(t) || os : cu(t, e);
}
function cu(t, e) {
  if (!e.normalize && e.protocol?.source === Al.source && !/^https?:\/\//i.test(t))
    return Pi;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? os;
    }
    return new URL(t);
  } catch {
    return os;
  }
}
const lu = /[\t\n\r]/g;
function Vr(t) {
  return t.replace(lu, "");
}
function uu(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function hu(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const du = /* @__PURE__ */ A("$ZodURL", (t, e) => {
  ve.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), r = au(s, e);
      if (r === Pi) {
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
      if (r === os) {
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
        n.value = Vr(s);
        return;
      }
      e.hostname && !uu(r, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !hu(r, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? r.href : Vr(s);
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
}), fu = /* @__PURE__ */ A("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = Ml()), ve.init(t, e);
}), pu = /* @__PURE__ */ A("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? vl : yl(e.length)), ve.init(t, e);
}), mu = /* @__PURE__ */ A("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = fl), ve.init(t, e);
}), gu = /* @__PURE__ */ A("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = pl), ve.init(t, e);
}), bu = /* @__PURE__ */ A("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = ml), ve.init(t, e);
}), vu = /* @__PURE__ */ A("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = gl), ve.init(t, e);
}), yu = /* @__PURE__ */ A("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = bl), ve.init(t, e);
}), wu = /* @__PURE__ */ A("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = jl(e)), ve.init(t, e);
}), xu = /* @__PURE__ */ A("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Rl), ve.init(t, e);
}), ku = /* @__PURE__ */ A("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = Cl(e)), ve.init(t, e);
}), $u = /* @__PURE__ */ A("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = wl), ve.init(t, e);
}), Mu = /* @__PURE__ */ A("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = _l), ve.init(t, e);
}), _u = /^[0-9a-fA-F:.]+$/;
function Ci(t) {
  return _u.test(t) ? Ri(`http://[${t}]`) : !1;
}
const Su = /* @__PURE__ */ A("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Sl), ve.init(t, e), t._zod.check = (n) => {
    Ci(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), zu = /* @__PURE__ */ A("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = zl), ve.init(t, e);
});
function Eu(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const r = Number(s);
  return `${r}` !== s || r < 0 || r > 128 ? !1 : Ci(n);
}
const Ou = /* @__PURE__ */ A("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = El), ve.init(t, e), t._zod.check = (n) => {
    Eu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function ji(t) {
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
const Ni = /^[0-9a-zA-Z+/]*={0,2}$/, Tu = /* @__PURE__ */ A("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = Ni), ve.init(t, e), t._zod.check = (n) => {
    ji(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), _r = /^[A-Za-z0-9_-]*$/;
function Au(t) {
  if (!_r.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return ji(n);
}
const Iu = /* @__PURE__ */ A("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = _r), ve.init(t, e), t._zod.check = (n) => {
    Au(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Pu = /* @__PURE__ */ A("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = Il), ve.init(t, e);
});
function Ru(t, e = null) {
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
const Cu = /* @__PURE__ */ A("$ZodJWT", (t, e) => {
  ve.init(t, e), t._zod.check = (n) => {
    Ru(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Zi = /* @__PURE__ */ A("$ZodNumber", (t, e) => {
  be.init(t, e), t._zod.pattern = kr, t._zod.parse = (n, s) => {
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
}), ju = /* @__PURE__ */ A("$ZodNumberFormat", (t, e) => {
  Gl.init(t, e), Zi.init(t, e);
}), Nu = /* @__PURE__ */ A("$ZodBoolean", (t, e) => {
  be.init(t, e), t._zod.pattern = Ll, t._zod.parse = (n, s) => {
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
}), Zu = /* @__PURE__ */ A("$ZodNull", (t, e) => {
  be.init(t, e), t._zod.pattern = Dl, t._zod.values = /* @__PURE__ */ new Set([null]), t._zod.parse = (n, s) => {
    const r = n.value;
    return r === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: r,
      inst: t
    }), n;
  };
}), Lu = /* @__PURE__ */ A("$ZodUnknown", (t, e) => {
  be.init(t, e), t._zod.parse = (n) => n;
}), Du = /* @__PURE__ */ A("$ZodNever", (t, e) => {
  be.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Fu(t, e) {
  const n = Wr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((o) => o[0])), r = t._zod.parse;
  t._zod.parse = (o, i) => {
    const a = e(o.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of Wr(t._zod.def.checks))
        if (a > c && l._zod.def.when(o)) {
          const u = o.issues.length;
          return l._zod.check(o), o.issues[u].continue = !1, Js(o.issues, u, t), o;
        }
    }
    return r(o, i);
  };
}
const Wu = (t) => Array.isArray(t) ? t.length : -1;
function Jr(t, e, n) {
  t.issues.length && e.issues.push(...Yt(n, t.issues)), e.value[n] = t.value;
}
const Uu = /* @__PURE__ */ A("$ZodArray", (t, e) => {
  be.init(t, e);
  const n = ot.memoizer;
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
        i.push(u.then((h) => Jr(h, s, c)));
      else if (Jr(u, s, c), a && u.issues.length !== 0 && mt(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, Fu(t, Wu);
});
function is(t, e, n, s, r, o) {
  const i = n in s, a = o === "optional";
  if (!(!i && a && r === "optional")) {
    if (t.issues.length) {
      if (r !== void 0 && a && !i)
        return;
      e.issues.push(...Yt(n, t.issues));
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
const Gu = [];
function Li(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : Gu, r = s.length ? [...e, ...s] : e;
  for (const i of r)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const o = zc(t.shape);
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
function Di(t, e, n, s, r, o, i) {
  const a = [], c = r.keySet, l = r.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (mt(n, f))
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
    m instanceof Promise ? t.push(m.then((x) => is(x, n, p, e, h, d))) : is(m, n, p, e, h, d);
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
const Bu = /* @__PURE__ */ A("$ZodObject", (t, e) => {
  be.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const u = { ...s };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const r = pr(() => Li(e));
  ue(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const f = u[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(h, d) || At(h, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          h[d].add(p);
        f.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const o = ss, i = e.catchall;
  let a;
  const c = ot.memoizer;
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
        if (mt(l, m))
          break;
        m = l.issues.length;
      }
      if (x === "__proto__")
        continue;
      const b = f[x], w = b._zod.optin, k = b._zod.optout, v = b._zod.run({ value: h[x], issues: [] }, u);
      v instanceof Promise ? d.push(v.then((y) => is(y, l, x, h, w, k))) : is(v, l, x, h, w, k);
    }
    return i ? Di(d, h, l, u, r.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Hu = /* @__PURE__ */ A("$ZodObjectJIT", (t, e) => {
  Bu.init(t, e);
  const n = t._zod.parse, s = pr(() => Li(e)), r = ot.memoizer, o = (f) => {
    const p = s.value, m = p.symbolKeys, x = new tu(["payload", "ctx"], { shape: f, inst: t, memo: r, syms: m }), b = (y) => `shape[${y}]._zod.run({ value: input[${y}], issues: [] }, ctx)`, w = (y, $) => `
          let ${y}_ab = false;
          for (let i = 0; i < ${y}.issues.length; i++) {
            const iss = ${y}.issues[i];
            iss.path = iss.path ? [${$}, ...iss.path] : [${$}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${y}_ab = true;
          }
          if (${y}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    x.write("const input = payload.value;");
    const k = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const y of p.allKeys)
      k[y] = `key_${v++}`;
    x.write(r ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const y of p.allKeys) {
      if (y === "__proto__")
        continue;
      const $ = k[y], O = typeof y == "symbol" ? `syms[${m.indexOf(y)}]` : $c(y), _ = `${O} in input`, z = f[y], P = z?._zod?.optin, G = P !== void 0, K = z?._zod?.optout === "optional";
      if (x.write(`const ${$} = ${b(O)};`), G && K) {
        const F = P === "optional" ? `${$}_present` : `${$}.value !== undefined || ${$}_present`;
        x.write(`
        const ${$}_present = ${_};
        if (!${$}.issues.length || ${$}_present) {
          if (${$}.issues.length) {${w($, O)}
          }

          if (${F}) {
            newResult[${O}] = ${$}.value;
          }
        }

      `);
      } else G ? (x.write(`
        if (${$}.issues.length) {${w($, O)}
        }
      `), P === "defaulted" ? x.write(`newResult[${O}] = ${$}.value;`) : x.write(`
        if (${$}.value !== undefined || ${_}) {
          newResult[${O}] = ${$}.value;
        }
      `)) : x.write(`
        const ${$}_present = ${_};
        if (${$}.issues.length) {${w($, O)}
        }
        if (!${$}_present && !${$}.issues.length) {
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

        if (${$}_present) {
          newResult[${O}] = ${$}.value;
        }

      `);
    }
    return x.write("payload.value = newResult;"), x.write("return payload;"), x.compile();
  };
  let i;
  const a = ss, c = !ot.jitless, u = c && _c.value, h = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && u && p?.async === !1 && p.jitless !== !0 ? (i || (i = o(e.shape)), f = i(f, p), h ? Di([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function Kr(t, e, n, s) {
  for (const o of t)
    if (o.issues.length === 0)
      return e.value = o.value, e;
  const r = t.filter((o) => !mt(o));
  return r.length === 1 ? (e.value = r[0].value, r[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((o) => o.issues.map((i) => zt(i, s, dt())))
  }), e);
}
const Vu = /* @__PURE__ */ A("$ZodUnion", (t, e) => {
  be.init(t, e), ue(t, "optin", (s) => s.def.options.some((r) => r._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((r) => r._zod.optin !== void 0) ? "optional" : void 0), ue(t, "optout", (s) => s.def.options.some((r) => r._zod.optout === "optional") ? "optional" : void 0), ue(t, "values", (s) => {
    if (s.def.options.every((r) => r._zod.values))
      return new Set(s.def.options.flatMap((r) => Array.from(r._zod.values)));
  }), ue(t, "pattern", (s) => {
    if (s.def.options.every((r) => r._zod.pattern)) {
      const r = s.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${r.map((o) => mr(o.source)).join("|")})$`);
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
    return o ? Promise.all(i).then((a) => Kr(a, s, t, r)) : Kr(i, s, t, r);
  };
}), Ju = /* @__PURE__ */ A("$ZodIntersection", (t, e) => {
  be.init(t, e), t._zod.parse = (n, s) => {
    const r = n.value, o = e.left._zod.run({ value: r, issues: [] }, s), i = e.right._zod.run({ value: r, issues: [] }, s);
    return o instanceof Promise || i instanceof Promise ? Promise.all([o, i]).then(([c, l]) => Xr(n, c, l)) : Xr(n, o, i);
  };
});
function Xs(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (sn(t) && sn(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((o) => n.indexOf(o) !== -1), r = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(r, "__proto__") && delete r.__proto__;
    for (const o of s) {
      if (o === "__proto__")
        continue;
      const i = Xs(t[o], e[o]);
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
      const r = t[s], o = e[s], i = Xs(r, o);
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
function Xr(t, e, n) {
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
  const c = Xs(e.value, n.value);
  if (!c.valid) {
    if (mt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Ku = /* @__PURE__ */ A("$ZodRecord", (t, e) => {
  be.init(t, e);
  const n = ot.memoizer;
  n?.attach(t), t._zod.parse = (s, r) => {
    const o = s.value;
    if (!sn(o))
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
              issues: h.issues.map((p) => zt(p, r, dt())),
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
            p.issues.length && s.issues.push(...Yt(u, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Yt(u, f.issues)), s.value[d] = f.value);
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
        if (typeof l == "string" && kr.test(l) && u.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, r);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (u = p);
        }
        if (u.issues.length) {
          e.mode === "loose" ? s.value[l] = o[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((p) => zt(p, r, dt())),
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
          p.issues.length && s.issues.push(...Yt(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Yt(l, f.issues)), s.value[d] = f.value);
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
}), Xu = /* @__PURE__ */ A("$ZodEnum", (t, e) => {
  be.init(t, e);
  const n = Hs(e.entries), s = new Set(n);
  t._zod.values = s, ue(t, "pattern", (r) => {
    const o = Hs(r.def.entries).filter((i) => Sc.has(typeof i));
    return new RegExp(o.length ? `^(${o.map((i) => rn(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (r, o) => {
    const i = r.value;
    return s.has(i) || r.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), r;
  };
}), Yu = /* @__PURE__ */ A("$ZodLiteral", (t, e) => {
  be.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ue(t, "pattern", (s) => {
    const r = s.def.values;
    return new RegExp(r.length ? `^(${r.map((o) => typeof o == "string" ? rn(o) : o ? rn(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, r) => {
    const o = s.value;
    return n.has(o) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: o,
      inst: t
    }), s;
  };
}), qu = /* @__PURE__ */ A("$ZodTransform", (t, e) => {
  be.init(t, e), t._zod.optin = "optional", ot.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Si(t.constructor.name);
    const r = e.transform(n.value, n);
    if (s.async)
      return (r instanceof Promise ? r : Promise.resolve(r)).then((i) => (n.value = i, n));
    if (r instanceof Promise)
      throw new Nt();
    return n.value = r, n;
  };
});
function Yr(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Fi = /* @__PURE__ */ A("$ZodOptional", (t, e) => {
  be.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ue(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), ue(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${mr(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return r instanceof Promise ? r.then((o) => Yr(n, o)) : Yr(n, r);
    }
    return e.innerType._zod.run(n, s);
  };
}), Qu = /* @__PURE__ */ A("$ZodExactOptional", (t, e) => {
  Fi.init(t, e), ue(t, "values", (n) => n.def.innerType._zod.values), ue(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), eh = /* @__PURE__ */ A("$ZodNullable", (t, e) => {
  be.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin), ue(t, "optout", (n) => n.def.innerType._zod.optout), ue(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${mr(s.source)}|null)$`) : void 0;
  }), ue(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), th = /* @__PURE__ */ A("$ZodDefault", (t, e) => {
  be.init(t, e), t._zod.optin = "defaulted", ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => qr(o, e)) : qr(r, e);
  };
});
function qr(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const nh = /* @__PURE__ */ A("$ZodPrefault", (t, e) => {
  be.init(t, e), t._zod.optin = "defaulted", ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), sh = /* @__PURE__ */ A("$ZodNonOptional", (t, e) => {
  be.init(t, e), ue(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((r) => r !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => Qr(o, t)) : Qr(r, t);
  };
});
function Qr(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function eo(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((r) => zt(r, s, dt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const rh = /* @__PURE__ */ A("$ZodCatch", (t, e) => {
  be.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ue(t, "optout", (n) => n.def.innerType._zod.optout), ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return r instanceof Promise ? r.then((o) => eo(n, o, e, s)) : eo(n, r, e, s);
  };
}), oh = /* @__PURE__ */ A("$ZodPipe", (t, e) => {
  be.init(t, e), ue(t, "values", (n) => n.def.in._zod.values), ue(t, "optin", (n) => n.def.in._zod.optin), ue(t, "optout", (n) => n.def.out._zod.optout), ue(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const o = e.out._zod.run(n, s);
      return o instanceof Promise ? o.then((i) => jn(i, e.in, s)) : jn(o, e.in, s);
    }
    const r = e.in._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => jn(o, e.out, s)) : jn(r, e.out, s);
  };
});
function jn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const ih = /* @__PURE__ */ A("$ZodReadonly", (t, e) => {
  be.init(t, e), ue(t, "propValues", (n) => n.def.innerType._zod.propValues), ue(t, "values", (n) => n.def.innerType._zod.values), ue(t, "optin", (n) => n.def.innerType?._zod?.optin), ue(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then(to) : to(r);
  };
});
function to(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const ah = /* @__PURE__ */ A("$ZodCustom", (t, e) => {
  Ge.init(t, e), be.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, r = e.fn(s);
    if (r instanceof Promise)
      return r.then((o) => no(o, n, s, t));
    no(r, n, s, t);
  };
});
function no(t, e, n, s) {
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
    s._zod.def.params && (r.params = s._zod.def.params), e.issues.push(On(r));
  }
}
class ch extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Ys = "~memo", so = [];
function Wi(t) {
  return t !== null && typeof t == "object";
}
function Ps(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Ui = /* @__PURE__ */ new WeakMap(), wn = 0, Xn = 1, Mn = 2;
function Yn(t, e, n) {
  const s = Ui.get(t);
  if (s !== void 0)
    return s ? Mn : wn;
  if (e.has(t))
    return Mn;
  e.add(t);
  let r = wn;
  const o = (u) => {
    if (r !== Mn && u?._zod) {
      const h = Yn(u, e);
      h > r && (r = h);
    }
  }, i = (u, h) => {
    let d = wn;
    for (const f of Reflect.ownKeys(u)) {
      const p = Object.getOwnPropertyDescriptor(u, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Xn : p.value?._zod ? Yn(p.value, e) : wn;
      m > d && (d = m);
    }
    return d;
  }, a = (u) => {
    u > r && (r = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = gi(c);
      a(u ? i(u) : Xn), o(c.catchall);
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
      a(u ? Yn(u, e) : Xn);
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
  return e.delete(t), lh(t, r);
}
function lh(t, e) {
  return e !== Xn && Ui.set(t, e === Mn), e;
}
function uh(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let Nn;
const Zn = [], hh = {
  alloc(t, e, n) {
    const s = Nn;
    if (!s)
      return n;
    Nn = void 0;
    const r = { value: n, issues: null };
    return s.set(e.value, r), Zn.push(r), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (r, o) => {
        if (o.direction !== "backward" && fh(o, r.value))
          throw new ch();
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
          const b = Yn(t, /* @__PURE__ */ new Set());
          if (b === wn)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          b === Mn || s ? n = !0 : s = !0;
        }
        const u = c.value;
        if (!Wi(u))
          return i(c, l);
        let h = l[Ys];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Ys] = h);
        let d;
        r === l ? d = o : (d = uh(h, t), r = l, o = d);
        const f = d.get(u);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...Ps(f.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(f.value)), c;
        Nn = d;
        const p = Zn.length, m = i(c, l);
        Nn = void 0;
        const x = Zn.length > p ? Zn.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (x && (x.issues = b.issues.length ? Ps(b.issues) : so), b)) : (x && (x.issues = m.issues.length ? Ps(m.issues) : so), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function dh() {
  return hh;
}
function fh(t, e) {
  const n = t[Ys]?.backEdges;
  return n !== void 0 && Wi(e) && n.has(e);
}
const ph = () => {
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
        const i = r(o.expected), a = Nc(o.input), c = r(a, o.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return o.values.length === 1 ? `Invalid input: expected ${xi(o.values[0])}` : `Invalid option: expected one of ${Dr(o.values, "|")}`;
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
        return `Unrecognized key${o.keys.length > 1 ? "s" : ""}: ${Dr(o.keys, ", ")}`;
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
function mh() {
  return {
    localeError: ph()
  };
}
var ro;
class gh {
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
function bh() {
  return new gh();
}
(ro = globalThis).__zod_globalRegistry ?? (ro.__zod_globalRegistry = bh());
const xn = globalThis.__zod_globalRegistry;
function Gi(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function vh(t, e) {
  return new t(Gi({ type: "string", ...Y(e) }));
}
// @__NO_SIDE_EFFECTS__
function yh(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wh(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function kh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $h(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _h(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sh(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zh(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eh(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Oh(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Th(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ah(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ih(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ph(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Rh(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ch(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function jh(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Nh(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zh(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lh(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Dh(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Fh(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Wh(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uh(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gh(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Bh(t, e) {
  return new t(Gi({ type: "number", checks: [], ...Y(e) }));
}
// @__NO_SIDE_EFFECTS__
function Hh(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Vh(t, e) {
  return new t({
    type: "boolean",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Jh(t, e) {
  return new t({
    type: "null",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Kh(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Xh(t, e) {
  return new t({
    type: "never",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function oo(t, e) {
  return new Oi({
    check: "less_than",
    ...Y(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Rs(t, e) {
  return new Oi({
    check: "less_than",
    ...Y(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function io(t, e) {
  return new Ti({
    check: "greater_than",
    ...Y(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Cs(t, e) {
  return new Ti({
    check: "greater_than",
    ...Y(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function ao(t, e) {
  return new Ul({
    check: "multiple_of",
    ...Y(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function Bi(t, e) {
  return new Bl({
    check: "max_length",
    ...Y(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function as(t, e) {
  return new Hl({
    check: "min_length",
    ...Y(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Hi(t, e) {
  return new Vl({
    check: "length_equals",
    ...Y(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Yh(t, e) {
  return new Jl({
    check: "string_format",
    format: "regex",
    ...Y(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function qh(t) {
  return new Kl({
    check: "string_format",
    format: "lowercase",
    ...Y(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Qh(t) {
  return new Xl({
    check: "string_format",
    format: "uppercase",
    ...Y(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ed(t, e) {
  return new Yl({
    check: "string_format",
    format: "includes",
    ...Y(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function td(t, e) {
  return new ql({
    check: "string_format",
    format: "starts_with",
    ...Y(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function nd(t, e) {
  return new Ql({
    check: "string_format",
    format: "ends_with",
    ...Y(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function un(t) {
  return new eu({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function sd(t) {
  return /* @__PURE__ */ un((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function rd() {
  return /* @__PURE__ */ un((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function od() {
  return /* @__PURE__ */ un((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function id() {
  return /* @__PURE__ */ un((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function ad() {
  return /* @__PURE__ */ un((t) => Mc(t));
}
// @__NO_SIDE_EFFECTS__
function cd(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...Y(n)
  });
}
// @__NO_SIDE_EFFECTS__
function ld(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...Y(n)
  });
}
// @__NO_SIDE_EFFECTS__
function ud(t, e) {
  const n = /* @__PURE__ */ hd((s) => (s.addIssue = (r) => {
    if (typeof r == "string")
      s.issues.push(On(r, s.value, n._zod.def));
    else {
      const o = r;
      o.fatal && (o.continue = !1), o.code ?? (o.code = "custom"), "input" in o || (o.input = s.value), o.inst ?? (o.inst = n), o.continue ?? (o.continue = !n._zod.def.abort), s.issues.push(On(o));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function hd(t, e) {
  const n = new Ge({
    check: "custom",
    ...Y(e)
  });
  return n._zod.check = t, n;
}
function _n(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && At(t, s, n[s]);
  return t;
}
function Vi(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? xn,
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
function Ot(t, e, n, s, r) {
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
  return c && _n(i.schema, c), e.io === "input" && De(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function co(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Ji(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${co(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + co(u) };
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
function Ki(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    Ki(s);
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
const Xi = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), lo = ["oneOf", "anyOf"];
function uo(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function qs(t) {
  const e = [];
  for (const o of t) {
    if (typeof o != "object" || o.type !== "object")
      return null;
    for (const i in o)
      if (!Xi.has(i))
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
        const u = l.properties?.[i] ?? uo(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : qs(a) ?? { allOf: a };
      At(n, i, c);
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
      const a = uo(i);
      a && !o.some((c) => JSON.stringify(c) === JSON.stringify(a)) && o.push(a);
    }
    o.length === 1 ? r.additionalProperties = o[0] : o.length > 1 && (r.additionalProperties = { allOf: o });
  }
  return r;
}
function dd(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const r of Xi)
    if (r in t)
      return;
  const n = e.filter((r) => lo.some((o) => Array.isArray(r[o])));
  let s = null;
  if (!n.length)
    s = qs(e);
  else {
    const r = n[0], o = lo.find((c) => Array.isArray(r[c]));
    if (Object.keys(r).length !== 1)
      return;
    const i = e.filter((c) => c !== r), a = r[o].map((c) => qs([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [o]: a };
  }
  s && (delete t.allOf, _n(t, s));
}
function Yi(t, e) {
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
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : _n(l, p), _n(l, u), a._zod.parent === h)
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
        Ki(a[1].def ?? a[1].schema);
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
          dd(l);
    }
  }
  const r = {};
  if (t.target === "draft-2020-12" ? r.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? r.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? r.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    r.$id = t.external.uri(a);
  }
  _n(r, n.defId ? n.schema : n.def ?? n.schema);
  const o = t.metadataRegistry.get(e)?.id;
  o !== void 0 && r.id === o && delete r.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, At(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? r.$defs = i : r.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(r));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: cs(e, "input", t.processors),
          output: cs(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function De(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return De(s.element, n);
  if (s.type === "set")
    return De(s.valueType, n);
  if (s.type === "lazy")
    return De(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return De(s.innerType, n);
  if (s.type === "intersection")
    return De(s.left, n) || De(s.right, n);
  if (s.type === "record" || s.type === "map")
    return De(s.keyType, n) || De(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : De(s.in, n) || De(s.out, n);
  if (s.type === "object") {
    for (const r in s.shape)
      if (De(s.shape[r], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const r of s.options)
      if (De(r, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const r of s.items)
      if (De(r, n))
        return !0;
    return !!(s.rest && De(s.rest, n));
  }
  return !1;
}
const fd = (t, e = {}) => (n) => {
  const s = Vi({ ...n, processors: e });
  return ze(t, s), Ji(s, t), Yi(s, t);
}, cs = (t, e, n = {}) => (s) => {
  const { libraryOptions: r, target: o } = s ?? {}, i = Vi({ ...r ?? {}, target: o, io: e, processors: n });
  return ze(t, i), Ji(i, t), Yi(i, t);
}, on = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, an = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, ho = (t, e) => {
  on(t, "minimum", e), an(t, "maximum", e);
}, qi = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Qi = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, ea = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, ta = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, fo = (t, e) => on(t, "minimum", e.minimum), po = (t, e) => an(t, "maximum", e.maximum), mo = (t) => (e, n) => {
  ta(e, n.format);
  const [s, r] = t[n.format];
  on(e, "minimum", s), an(e, "maximum", r);
}, pd = {
  greater_than: (t, e) => on(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => an(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => qi(t, e.value),
  number_format: mo(ki),
  bigint_format: mo(Ec),
  min_length: fo,
  max_length: po,
  length_equals: (t, e) => ho(t, e.length),
  min_size: fo,
  max_size: po,
  size_equals: (t, e) => ho(t, e.size),
  string_format: (t, e) => {
    ta(t, e.format), e.pattern && Qi(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => ea(t, e.mime)
};
function nt(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const o of s)
    pd[o._zod.def.check]?.(e, o._zod.def);
  const r = t._zod.bag;
  r.minimum !== void 0 && on(e, "minimum", r.minimum), r.exclusiveMinimum !== void 0 && on(e, "exclusiveMinimum", r.exclusiveMinimum), r.maximum !== void 0 && an(e, "maximum", r.maximum), r.exclusiveMaximum !== void 0 && an(e, "exclusiveMaximum", r.exclusiveMaximum), r.multipleOf !== void 0 && qi(e, r.multipleOf), r.format !== void 0 && (e.format ?? (e.format = r.format), r.format.includes("int") && (e.isInt = !0)), r.mime && ea(e, r.mime);
  for (const o of r.patterns ?? [])
    Qi(e, o);
  return e;
}
const md = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, gd = /* @__PURE__ */ new Map([
  [Ni, Ol],
  [_r, Tl]
]), na = (t) => gd.get(t) ?? t, bd = (t, e, n, s) => {
  const r = n;
  r.type = "string";
  const { minimum: o, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = nt(t);
  if (typeof o == "number" && (r.minLength = o), typeof i == "number" && (r.maxLength = i), a && (r.format = md[a] ?? a, r.format === "" && delete r.format, (a === "time" || u) && delete r.format), l && (r.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(na);
    h.length === 1 ? r.pattern = h[0].source : h.length > 1 && (r.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, vd = (t, e, n, s) => {
  const r = n, { minimum: o, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = nt(t);
  r.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (o ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? f ? (r.minimum = l, r.exclusiveMinimum = !0) : r.exclusiveMinimum = l : typeof o == "number" && (r.minimum = o), d ? f ? (r.maximum = c, r.exclusiveMaximum = !0) : r.exclusiveMaximum = c : typeof i == "number" && (r.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : Ot(t, e, r, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...x] = p;
    m !== void 0 && (r.multipleOf = m), x.length && (r.allOf = [...r.allOf ?? [], ...x.map((b) => ({ multipleOf: b }))]);
  }
}, yd = (t, e, n, s) => {
  n.type = "boolean";
}, wd = (t, e, n, s) => {
  e.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, xd = (t, e, n, s) => {
  n.not = {};
}, kd = (t, e, n, s) => {
}, $d = (t, e, n, s) => {
  const r = t._zod.def, o = Hs(r.entries);
  if (o.length === 0) {
    n.not = {};
    return;
  }
  o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), n.enum = o;
}, Md = (t, e, n, s) => {
  const r = t._zod.def;
  if (r.values.length === 0) {
    n.not = {};
    return;
  }
  const o = [];
  for (const i of r.values)
    if (i === void 0) {
      if (Ot(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (Ot(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      o.push(Number(i));
    } else
      o.push(i);
  if (o.length !== 0) if (o.length === 1) {
    const i = o[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), o.every((i) => typeof i == "boolean") && (n.type = "boolean"), o.every((i) => i === null) && (n.type = "null"), n.enum = o;
}, _d = (t, e, n, s) => {
  Ot(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, Sd = (t, e, n, s) => {
  Ot(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, zd = (t, e, n, s) => {
  const r = n, o = t._zod.def, { minimum: i, maximum: a } = nt(t);
  typeof i == "number" && (r.minItems = i), typeof a == "number" && (r.maxItems = a), r.type = "array", r.items = ze(o.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function ls(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? ls(e.out) : e.type === "catch" ? ls(e.innerType) : t._zod.optin;
}
const Ed = (t, e, n, s) => {
  const r = n, o = t._zod.def, i = o.shape;
  if (Object.getOwnPropertySymbols(i).length && Ot(t, e, r, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  r.type = "object", r.properties = {};
  for (const l in i)
    At(r.properties, l, ze(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = o.shape[l];
    (e.io === "input" ? ls(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (r.required = c), o.catchall?._zod.def.type === "never" ? r.additionalProperties = !1 : o.catchall ? o.catchall && (r.additionalProperties = ze(o.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (r.additionalProperties = !1);
}, Od = (t, e, n, s) => {
  const r = t._zod.def, o = r.inclusive === !1, i = r.options.map((a, c) => ze(a, e, {
    ...s,
    path: [...s.path, o ? "oneOf" : "anyOf", c]
  }));
  o ? n.oneOf = i : n.anyOf = i;
}, Td = (t, e, n, s) => {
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
function Qs(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = Qs(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const x = m.map((b) => Qs(t, b, n));
    x.some((b, w) => b !== m[w]) && (e = { ...e, [p]: x });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], r = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), o = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!r && !o?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), r && (f.type = "string", o || (f.pattern = (s.includes("number") ? kr : Zl).source)), f;
}
const er = /* @__PURE__ */ new WeakMap();
function Ad(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of er.get(t) ?? []) {
    const r = t.seen.get(s), o = (r?.def ?? r?.schema)?.propertyNames;
    if (!o || o === !0 || n.has(o))
      continue;
    const i = Qs(e, o, /* @__PURE__ */ new Set());
    i !== o && n.set(o, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const r of [s.schema, s.def]) {
        const o = r && n.get(r.propertyNames);
        o && (r.propertyNames = o);
      }
}
const Id = (t, e, n, s) => {
  const r = n, o = t._zod.def;
  r.type = "object";
  const i = o.keyType, a = nt(i).patterns;
  if (o.mode === "loose" && a && a.size > 0) {
    const u = ze(o.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    r.patternProperties = {};
    for (const h of a)
      At(r.patternProperties, na(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      r.propertyNames = ze(o.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let u = er.get(e);
      u || (u = [], er.set(e, u), e.deferred.push(() => Ad(e))), u.push(t);
    }
    r.additionalProperties = ze(o.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && ls(o.valueType) !== void 0;
  if (c && !o.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (r.required = u.map(String));
  }
}, Pd = (t, e, n, s) => {
  const r = t._zod.def, o = ze(r.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = r.innerType, n.nullable = !0) : n.anyOf = [o, { type: "null" }];
}, Rd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, Sr = /* @__PURE__ */ Symbol();
function sa(t, e, n, s, r) {
  let o = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (o = !0, null));
  return o ? (Ot(e, n, s, r, "BigInt defaults cannot be represented in JSON Schema"), Sr) : JSON.parse(i);
}
const Cd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  const i = sa(r.defaultValue, t, e, n, s);
  i !== Sr && (n.default = i);
}, jd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  if (o.ref = r.innerType, e.io !== "input")
    return;
  const i = sa(r.defaultValue, t, e, n, s);
  i !== Sr && (n._prefault = i);
}, Nd = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  let i;
  try {
    i = r.catchValue(void 0);
  } catch {
    Ot(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, Zd = (t, e, n, s) => {
  const r = t._zod.def, o = r.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? o ? r.out : r.in : r.out;
  ze(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, Ld = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType, n.readOnly = !0;
}, ra = (t, e, n, s) => {
  const r = t._zod.def;
  ze(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, go = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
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
const Dd = (t, e) => {
  Xc.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  go.has(n) || (go.add(n), Ln(n, "format", (s) => (r) => Qc(s, r)), Ln(n, "flatten", (s) => (r) => qc(s, r)), Ln(n, "addIssue", (s) => (r) => {
    s.issues.push(r), s.message = JSON.stringify(s.issues, Vs, 2);
  }), Ln(n, "addIssues", (s) => (r) => {
    s.issues.push(...r), s.message = JSON.stringify(s.issues, Vs, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, et = /* @__PURE__ */ A("ZodError", Dd, void 0, {
  Parent: Error
}), Fd = /* @__PURE__ */ vr(et), Wd = /* @__PURE__ */ yr(et), Ud = /* @__PURE__ */ wr(et), Gd = /* @__PURE__ */ xr(et), Bd = /* @__PURE__ */ ol(et), Hd = /* @__PURE__ */ il(et), Vd = /* @__PURE__ */ al(et), Jd = /* @__PURE__ */ cl(et), Kd = /* @__PURE__ */ ll(et), Xd = /* @__PURE__ */ ul(et), Yd = /* @__PURE__ */ hl(et), qd = /* @__PURE__ */ dl(et);
function Qd() {
  ot.localeError || dt(mh());
}
function xs() {
  ot.memoizer || dt({ memoizer: dh() });
}
const ye = /* @__PURE__ */ A("ZodType", (t, e) => (Qd(), be.init(t, e), t.def = e, t.type = e.type, t), {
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
    return It(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(Xf(t, e));
  },
  superRefine(t, e) {
    return this.check(Yf(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ un(t));
  },
  optional() {
    return wo(this);
  },
  exactOptional() {
    return Nf(this);
  },
  nullable() {
    return xo(this);
  },
  nullish() {
    return wo(xo(this));
  },
  nonoptional(t) {
    return Uf(this, t);
  },
  array() {
    return me(this);
  },
  or(t) {
    return ks([this, t]);
  },
  and(t) {
    return Pf(this, t);
  },
  transform(t) {
    return ko(this, jf(t));
  },
  default(t) {
    return Df(this, t);
  },
  prefault(t) {
    return Wf(this, t);
  },
  catch(t) {
    return Bf(this, t);
  },
  pipe(t) {
    return ko(this, t);
  },
  readonly() {
    return Jf(this);
  },
  describe(t) {
    const e = this.clone();
    return xn.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return xn.get(this);
    const e = this.clone();
    return xn.add(e, t[0]), e;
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
    return Mi(this, "~standard", {
      ...Ii(this),
      jsonSchema: {
        input: cs(this, "input"),
        output: cs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    Et(this, "~standard", t);
  },
  parse: function t(e, n) {
    return Fd(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await Wd(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Ud(this, t, e);
  },
  async safeParseAsync(t, e) {
    return Gd(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    Et(this, "spa", t);
  },
  validate(t, e) {
    return nl(this, t, e);
  },
  validateAsync(t, e) {
    return rl(this, t, e);
  },
  encode: function t(e, n) {
    return Bd(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return Hd(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await Vd(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Jd(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Kd(this, t, e);
  },
  safeDecode(t, e) {
    return Xd(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Yd(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return qd(this, t, e);
  },
  toJSONSchema(t) {
    return fd(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return xn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), oa = /* @__PURE__ */ A(
  "_ZodString",
  (t, e) => {
    Mr.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => bd(t, n, s);
  },
  /* @__PURE__ */ _i({
    format: (t) => nt(t).format ?? null,
    minLength: (t) => nt(t).minimum ?? null,
    maxLength: (t) => nt(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Yh(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ ed(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ td(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ nd(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ as(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ Bi(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Hi(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ as(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ qh(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ Qh(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ rd());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ sd(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ od());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ id());
    },
    slugify() {
      return this.check(/* @__PURE__ */ ad());
    }
  })
), ef = /* @__PURE__ */ A("ZodString", (t, e) => {
  Mr.init(t, e), oa.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ yh(of, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ _h(cf, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ Dh($f, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ Sh(lf, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ wh(af, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ xh(Dn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ kh(Dn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ $h(Dn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Mh(Dn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ zh(uf, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ Eh(hf, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Oh(df, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Th(ff, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ Nh(wf, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ Zh(xf, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ Ah(pf, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ Ih(mf, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ Ph(gf, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ Rh(bf, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ Ch(vf, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ jh(yf, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Lh(kf, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ Fh(tf, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Wh(nf, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Uh(sf, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ Gh(rf, t));
  }
});
function Ze(t) {
  return /* @__PURE__ */ vh(ef, t);
}
const we = /* @__PURE__ */ A("ZodStringFormat", (t, e) => {
  ve.init(t, e), oa.init(t, e);
}), tf = /* @__PURE__ */ A("ZodISODateTime", (t, e) => {
  wu.init(t, e), we.init(t, e);
}), nf = /* @__PURE__ */ A("ZodISODate", (t, e) => {
  xu.init(t, e), we.init(t, e);
}), sf = /* @__PURE__ */ A("ZodISOTime", (t, e) => {
  ku.init(t, e), we.init(t, e);
}), rf = /* @__PURE__ */ A("ZodISODuration", (t, e) => {
  $u.init(t, e), we.init(t, e);
}), of = /* @__PURE__ */ A("ZodEmail", (t, e) => {
  iu.init(t, e), we.init(t, e);
}), af = /* @__PURE__ */ A("ZodGUID", (t, e) => {
  ru.init(t, e), we.init(t, e);
}), Dn = /* @__PURE__ */ A("ZodUUID", (t, e) => {
  ou.init(t, e), we.init(t, e);
}), cf = /* @__PURE__ */ A("ZodURL", (t, e) => {
  du.init(t, e), we.init(t, e);
}), lf = /* @__PURE__ */ A("ZodEmoji", (t, e) => {
  fu.init(t, e), we.init(t, e);
}), uf = /* @__PURE__ */ A("ZodNanoID", (t, e) => {
  pu.init(t, e), we.init(t, e);
}), hf = /* @__PURE__ */ A("ZodCUID", (t, e) => {
  mu.init(t, e), we.init(t, e);
}), df = /* @__PURE__ */ A("ZodCUID2", (t, e) => {
  gu.init(t, e), we.init(t, e);
}), ff = /* @__PURE__ */ A("ZodULID", (t, e) => {
  bu.init(t, e), we.init(t, e);
}), pf = /* @__PURE__ */ A("ZodXID", (t, e) => {
  vu.init(t, e), we.init(t, e);
}), mf = /* @__PURE__ */ A("ZodKSUID", (t, e) => {
  yu.init(t, e), we.init(t, e);
}), gf = /* @__PURE__ */ A("ZodIPv4", (t, e) => {
  Mu.init(t, e), we.init(t, e);
}), bf = /* @__PURE__ */ A("ZodIPv6", (t, e) => {
  Su.init(t, e), we.init(t, e);
}), vf = /* @__PURE__ */ A("ZodCIDRv4", (t, e) => {
  zu.init(t, e), we.init(t, e);
}), yf = /* @__PURE__ */ A("ZodCIDRv6", (t, e) => {
  Ou.init(t, e), we.init(t, e);
}), wf = /* @__PURE__ */ A("ZodBase64", (t, e) => {
  Tu.init(t, e), we.init(t, e);
}), xf = /* @__PURE__ */ A("ZodBase64URL", (t, e) => {
  Iu.init(t, e), we.init(t, e);
}), kf = /* @__PURE__ */ A("ZodE164", (t, e) => {
  Pu.init(t, e), we.init(t, e);
}), $f = /* @__PURE__ */ A("ZodJWT", (t, e) => {
  Cu.init(t, e), we.init(t, e);
}), ia = /* @__PURE__ */ A(
  "ZodNumber",
  (t, e) => {
    Zi.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => vd(t, n, s, r), t.isFinite = !0;
  },
  /* @__PURE__ */ _i({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = nt(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = nt(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = nt(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => nt(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ io(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Cs(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Cs(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ oo(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Rs(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Rs(t, e));
    },
    int(t) {
      return this.check(bo(t));
    },
    safe(t) {
      return this.check(bo(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ io(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Cs(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ oo(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Rs(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ ao(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ ao(t, e));
    },
    finite() {
      return this;
    }
  })
);
function zr(t) {
  return /* @__PURE__ */ Bh(ia, t);
}
const Mf = /* @__PURE__ */ A("ZodNumberFormat", (t, e) => {
  ju.init(t, e), ia.init(t, e);
});
function bo(t) {
  return /* @__PURE__ */ Hh(Mf, t);
}
const _f = /* @__PURE__ */ A("ZodBoolean", (t, e) => {
  Nu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => yd(t, n, s);
});
function hn(t) {
  return /* @__PURE__ */ Vh(_f, t);
}
const Sf = /* @__PURE__ */ A("ZodNull", (t, e) => {
  Zu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => wd(t, n, s);
});
function zf(t) {
  return /* @__PURE__ */ Jh(Sf, t);
}
const Ef = /* @__PURE__ */ A("ZodUnknown", (t, e) => {
  Lu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => kd();
});
function us() {
  return /* @__PURE__ */ Kh(Ef);
}
const Of = /* @__PURE__ */ A("ZodNever", (t, e) => {
  Du.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => xd(t, n, s);
});
function aa(t) {
  return /* @__PURE__ */ Xh(Of, t);
}
const Tf = /* @__PURE__ */ A("ZodArray", (t, e) => {
  xs(), Uu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => zd(t, n, s, r), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ as(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ as(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ Bi(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Hi(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function me(t, e) {
  return /* @__PURE__ */ cd(Tf, t, e);
}
const ca = /* @__PURE__ */ A("ZodObject", (t, e) => {
  xs(), Hu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Ed(t, n, s, r), Wc(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return ft(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(He(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(He(this._zod.def, { catchall: us() }));
  },
  loose() {
    return this.clone(He(this._zod.def, { catchall: us() }));
  },
  strict() {
    return this.clone(He(this._zod.def, { catchall: aa() }));
  },
  strip() {
    return this.clone(He(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return Ac(this, t);
  },
  safeExtend(t) {
    return Ic(this, t);
  },
  merge(t) {
    return Pc(this, t);
  },
  pick(t) {
    return Oc(this, t);
  },
  omit(t) {
    return Tc(this, t);
  },
  partial(...t) {
    return Fr(la, this, t[0]);
  },
  exactPartial(...t) {
    return Fr(ua, this, t[0], "exactPartial");
  },
  required(...t) {
    return Rc(ha, this, t[0]);
  }
});
function je(t, e) {
  return new ca({
    type: "object",
    shape: t,
    catchall: aa(),
    ...Y(e)
  });
}
function vo(t, e) {
  return new ca({
    type: "object",
    shape: t,
    catchall: us(),
    ...Y(e)
  });
}
const Af = /* @__PURE__ */ A("ZodUnion", (t, e) => {
  Vu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Od(t, n, s, r), t.options = e.options;
});
function ks(t, e) {
  return new Af({
    type: "union",
    options: t,
    ...Y(e)
  });
}
const If = /* @__PURE__ */ A("ZodIntersection", (t, e) => {
  Ju.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Td(t, n, s, r);
});
function Pf(t, e) {
  return new If({
    type: "intersection",
    left: t,
    right: e
  });
}
const yo = /* @__PURE__ */ A("ZodRecord", (t, e) => {
  xs(), Ku.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Id(t, n, s, r), t.keyType = e.keyType, t.valueType = e.valueType;
});
function hs(t, e, n) {
  return !e || !e._zod ? new yo({
    type: "record",
    keyType: Ze(),
    valueType: t,
    ...Y(e)
  }) : new yo({
    type: "record",
    keyType: t,
    valueType: e,
    ...Y(n)
  });
}
const tr = /* @__PURE__ */ A("ZodEnum", (t, e) => {
  Xu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (s, r, o) => $d(t, s, r), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, r) => {
    const o = {};
    for (const i of s)
      if (n.has(i))
        o[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new tr({
      ...e,
      checks: [],
      ...Y(r),
      entries: o
    });
  }, t.exclude = (s, r) => {
    const o = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete o[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new tr({
      ...e,
      checks: [],
      ...Y(r),
      entries: o
    });
  };
});
function ft(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new tr({
    type: "enum",
    entries: n,
    ...Y(e)
  });
}
const Rf = /* @__PURE__ */ A("ZodLiteral", (t, e) => {
  Yu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Md(t, n, s, r), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function cn(t, e) {
  return new Rf({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...Y(e)
  });
}
const Cf = /* @__PURE__ */ A("ZodTransform", (t, e) => {
  xs(), qu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Sd(t, n, s, r), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Si(t.constructor.name);
    n.addIssue = (o) => {
      if (typeof o == "string")
        n.issues.push(On(o, n.value, e));
      else {
        const i = o;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(On(i));
      }
    };
    const r = e.transform(n.value, n);
    return r instanceof Promise ? r.then((o) => (n.value = o, n)) : (n.value = r, n);
  };
});
function jf(t) {
  return new Cf({
    type: "transform",
    transform: t
  });
}
const la = /* @__PURE__ */ A("ZodOptional", (t, e) => {
  Fi.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => ra(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function wo(t) {
  return new la({
    type: "optional",
    innerType: t
  });
}
const ua = /* @__PURE__ */ A("ZodExactOptional", (t, e) => {
  Qu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => ra(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Nf(t) {
  return new ua({
    type: "optional",
    innerType: t
  });
}
const Zf = /* @__PURE__ */ A("ZodNullable", (t, e) => {
  eh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Pd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function xo(t) {
  return new Zf({
    type: "nullable",
    innerType: t
  });
}
const Lf = /* @__PURE__ */ A("ZodDefault", (t, e) => {
  th.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Cd(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function Df(t, e) {
  return new Lf({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : wi(e);
    }
  });
}
const Ff = /* @__PURE__ */ A("ZodPrefault", (t, e) => {
  nh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => jd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Wf(t, e) {
  return new Ff({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : wi(e);
    }
  });
}
const ha = /* @__PURE__ */ A("ZodNonOptional", (t, e) => {
  sh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Rd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Uf(t, e) {
  return new ha({
    type: "nonoptional",
    innerType: t,
    ...Y(e)
  });
}
const Gf = /* @__PURE__ */ A("ZodCatch", (t, e) => {
  rh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Nd(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function Bf(t, e) {
  return new Gf({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Gc(e)
  });
}
const Hf = /* @__PURE__ */ A("ZodPipe", (t, e) => {
  oh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Zd(t, n, s, r), t.in = e.in, t.out = e.out;
});
function ko(t, e) {
  return new Hf({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Vf = /* @__PURE__ */ A("ZodReadonly", (t, e) => {
  ih.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Ld(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Jf(t) {
  return new Vf({
    type: "readonly",
    innerType: t
  });
}
const Kf = /* @__PURE__ */ A("ZodCustom", (t, e) => {
  ah.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => _d(t, n, s, r);
});
function Xf(t, e = {}) {
  return /* @__PURE__ */ ld(Kf, t, e);
}
function Yf(t, e) {
  return /* @__PURE__ */ ud(t, e);
}
const qf = /^[a-z][a-z0-9-]*$/, $s = ["idle", "active", "busy", "ok", "error", "off"], da = ["idle", "active", "error", "off"], ln = ["added", "changed", "removed"], Qf = ["added", "changed", "removed", "none"], it = Ze().regex(qf).describe("Lowercase letters, digits and hyphens, starting with a letter"), Ke = Ze().min(1).describe("Id of an object in this scene"), Ve = (t) => Ze().min(1).max(t), fa = je({
  file: Ze().min(1).describe("Path relative to the repository root"),
  line: zr().int().min(1).optional(),
  symbol: Ze().min(1).optional()
}), pa = hs(Ze().min(U.dataKey.min).max(U.dataKey.max), ks([Ze().max(U.valueText.hard), zr(), hn()])).meta({ maxProperties: U.dataEntries.hard }), ep = ft(ln), Ut = {
  note: Ve(U.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: me(fa).max(U.refEntries.hard).optional(),
  data: pa.optional(),
  change: ep.optional().describe("What the work did to this object")
}, Gt = Ve(U.label.hard), Er = Ve(U.sublabel.hard), tp = je({
  status: ft($s).nullable().optional(),
  badge: Ve(U.badge.hard).nullable().optional(),
  label: Gt.nullable().optional(),
  sublabel: Er.nullable().optional()
}), np = je({
  at: Ke,
  text: Ve(U.calloutText.hard)
}), sp = {
  say: Ve(U.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Ve(U.part.hard).optional().describe("Starts a chapter with this title"),
  title: Ve(U.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: me(Ke).optional(),
  hide: me(Ke).optional(),
  set: hs(Ke, tp).optional(),
  mark: hs(Ke, ft(Qf)).optional(),
  camera: ks([cn("all"), me(Ke).min(1)]).optional(),
  focus: me(Ke).min(1).optional(),
  pulse: me(Ke).optional(),
  callout: me(np).max(U.calloutsPerStep.hard).optional()
}, Or = Ve(U.sceneTitle.hard), ma = Ve(U.summary.hard);
function ga(t, e, n) {
  const s = je({ ...sp, ...n });
  return je({
    version: cn(1).optional(),
    id: it.optional(),
    template: cn(t),
    title: Or,
    summary: ma.optional(),
    ...e,
    steps: me(s).min(U.stepsHard.min).max(U.stepsHard.max)
  });
}
const $o = je({
  version: cn(1),
  title: Or,
  scenes: me(us()).min(U.scenesHard.min).max(U.scenesHard.max)
}), Mo = vo({
  version: cn(1).optional(),
  id: it.optional(),
  template: Ze(),
  title: Or,
  summary: ma.optional(),
  steps: me(
    vo({
      say: Ve(U.say.hard).optional(),
      part: Ve(U.part.hard).optional(),
      title: Ve(U.stepTitle.hard).optional()
    })
  ).min(U.stepsHard.min).max(U.stepsHard.max)
});
function ds(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function fs(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function E(t) {
  return JSON.stringify(t);
}
function Te(t) {
  return t.map(E).join(", ");
}
function rp(t, e) {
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
function op(t, e) {
  let n, s = 1 / 0;
  const r = t.toLowerCase();
  for (const i of e) {
    const a = rp(r, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const o = Math.max(2, Math.ceil(t.length / 3));
  if (s <= o || n.toLowerCase().includes(r) || r.includes(n.toLowerCase())) return n;
}
function qe(t, e) {
  const n = op(t, e);
  return n === void 0 ? void 0 : `Did you mean ${E(n)}?`;
}
function js(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${E(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function ip(t) {
  if (!Number.isFinite(t)) return String(t);
  const e = String(t), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(e);
  if (!n) return e;
  const s = n[1] ?? "", r = `${n[2] ?? ""}${n[3] ?? ""}`, o = Number(n[4]) - (n[3]?.length ?? 0);
  if (o >= 0) return `${s}${r}${"0".repeat(o)}`;
  const i = r.length + o;
  return i > 0 ? `${s}${r.slice(0, i)}.${r.slice(i)}` : `${s}0.${"0".repeat(-i)}${r}`;
}
function Tn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function kn(t) {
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
function _o(t, e) {
  const n = Tn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const r = kn(s), o = Tn(r);
    if (o?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || o?.type === "array" && Array.isArray(e)) return r;
  }
  return t;
}
function ap(t, e, n) {
  let s = kn(t), r = n;
  for (const o of e) {
    s = kn(_o(s, r));
    const i = Tn(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof o == "string")
      s = i.shape[o];
    else if (i.type === "array" && typeof o == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    r = ba(r, [o]), s = kn(s);
  }
  return kn(_o(s, r));
}
function cp(t, e, n) {
  const s = Tn(ap(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function ba(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function nr(t) {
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
function lp(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function So(t) {
  const e = [];
  for (const s of t) {
    const r = s[0];
    r && (r.code === "invalid_type" ? e.push(nr(r.expected)) : r.code === "invalid_value" && e.push(r.values.map((o) => JSON.stringify(o)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function up(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${E(e === "" ? "node-1" : e)}.`;
}
const hp = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Ms(t, e, n, s, r = []) {
  for (const o of t) {
    const i = [...r, ...o.path];
    dp(o, i, e, n, s);
  }
}
function dp(t, e, n, s, r) {
  const o = ba(s, e), i = lp(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = cp(n, e, s);
      for (const c of t.keys) {
        const u = qe(c, a) ?? (a.length > 0 ? `Allowed fields here: ${Te(a)}.` : void 0);
        r.error([...e, c], `Unknown field ${E(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      o === void 0 ? r.error(e, `Missing required field ${E(i)}.`, `Add ${E(i)} as ${nr(t.expected)}.`) : r.error(e, `Expected ${nr(t.expected)}, got ${js(o)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (o === void 0) {
        r.error(e, `Missing required field ${E(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof o == "string" ? qe(o, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      r.error(e, `${fs(js(o))} is not allowed for ${E(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? r.error(e, `${E(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? r.error(e, `${E(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, hp[i]) : r.error(e, `${E(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof o == "string" ? o.length : 0;
        r.error(e, `${E(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(o) ? o.length : 0;
        r.error(e, `${E(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        r.error(e, `${E(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof o == "string" ? r.error(e, `${E(o)} is not a valid id.`, up(o)) : r.error(e, `${E(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && o !== void 0 && typeof o == "object") {
        Ms(a, n, s, r, e);
        return;
      }
      o === void 0 ? r.error(e, `Missing required field ${E(i)}.`, `Use ${So(t.errors)}.`) : r.error(e, `${fs(js(o))} is not allowed for ${E(i)}.`, `Use ${So(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? r.error(e, `The key ${E(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : r.error(e, a === "" ? "An empty key names no object." : `The key ${E(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      r.error(e, t.message);
  }
}
function fp(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function zo(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Fn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function va(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const r = t, o = r.template;
  if (o === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${Te(Fn(s))}.`);
    return;
  }
  if (typeof o != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${Te(Fn(s))}.`);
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
      `The template ${E(o)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Te([...s.drawn.keys()])}.`
    );
    const c = Mo.safeParse(t);
    if (!c.success) {
      Ms(c.error.issues, Mo, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = qe(o, Fn(s));
  e.error(["template"], `Unknown template ${E(o)}.`, `${a ? `${a} ` : ""}Templates: ${Te(Fn(s))}.`);
}
function pp(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function mp(t, e, n) {
  const s = $o.safeParse(t);
  if (!s.success && (Ms(s.error.issues, $o, t, e), !Array.isArray(t.scenes)))
    return;
  const r = Array.isArray(t.scenes) ? t.scenes : [];
  r.length > U.scenesRecommended && e.warn(["scenes"], `The deck has ${String(r.length)} scenes; up to ${String(U.scenesRecommended)} reads best.`);
  const o = /* @__PURE__ */ new Map(), i = [];
  if (r.forEach((a, c) => {
    const l = e.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const h = a.id;
      if (h === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof h == "string") {
        const d = o.get(h);
        d !== void 0 ? l.error(["id"], `The scene id ${E(h)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : o.set(h, c);
      }
    }
    const u = va(a, l, !0, n);
    u && i.push(pp(u));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function gp(t, e) {
  const n = new dr();
  let s;
  try {
    fp(t) ? s = mp(t, n, e) : s = va(t, n, !1, e);
  } catch (r) {
    n.error([], `The visuals library failed while checking this input (${r instanceof Error ? r.message : String(r)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class bp {
  constructor(e, n) {
    this.value = e, this.isDeck = zo(e);
    const s = zo(e) ? e.scenes : [e];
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
    return n && (r.retiming = n), mi(this.seeds(e), r);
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
function vp(t, e) {
  const n = t.width > Ye.width, s = t.height > Ye.height;
  if (!n && !s) return;
  const r = Math.ceil(t.width), o = Math.ceil(t.height), i = [n ? `${String(r)} label sizes wide (the budget is ${String(Ye.width)})` : "", s ? `${String(o)} label sizes high (the budget is ${String(Ye.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Ye.text)} px in a picture of ${Ye.picture}.`, a);
}
function ya(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        Ms(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const r = t.normalise(s.data), o = n.sink.errors.length;
      if (t.check(s.data, r, n), n.sink.errors.length > o) return;
      const i = t.size?.(r) ?? null;
      return i && vp(i, n.sink), r;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Fe(t, e, n, s, r) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${r} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function St(t, e, n) {
  if (Fe(t, [...e, "label"], n.label, U.label, "The label"), Fe(t, [...e, "sublabel"], n.sublabel, U.sublabel, "The sublabel"), Fe(t, [...e, "note"], n.note, U.note, "The note"), n.ref && n.ref.length > U.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(U.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > U.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(U.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > U.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(U.dataEntries.recommended)} reads best.`);
    for (const [r, o] of s) {
      const i = String(o);
      i.length > U.valueText.hard ? t.error([...e, "data", r], `The value of ${E(r)} is ${String(i.length)} characters long as text; the limit is ${String(U.valueText.hard)}.`, "Shorten the value.") : i.length > U.valueText.recommended && t.warn([...e, "data", r], `The value of ${E(r)} is ${String(i.length)} characters long; up to ${String(U.valueText.recommended)} reads best.`);
    }
  }
}
function yp(t, e, n) {
  Fe(t, [...e, "say"], n.say, U.say, '"say"'), Fe(t, [...e, "part"], n.part, U.part, '"part"'), Fe(t, [...e, "title"], n.title, U.stepTitle, "The title");
  for (const [r, o] of Object.entries(n.set ?? {}))
    Fe(t, [...e, "set", r, "badge"], o.badge, U.badge, "The badge"), Fe(t, [...e, "set", r, "label"], o.label, U.label, "The label"), Fe(t, [...e, "set", r, "sublabel"], o.sublabel, U.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > U.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(U.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((r, o) => Fe(t, [...e, "callout", o, "text"], r.text, U.calloutText, "The callout text"));
}
function wa(t, e, n) {
  const s = n ? U.stepsInDeckRecommended : U.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function wp(t) {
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
function qt(t, e, n, s, r, o = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${r}; the limit is ${String(s.hard)}.`, o) : n > s.recommended && t.warn(e, `${String(n)} ${r}; up to ${String(s.recommended)} reads best.`);
}
function xp(t, e) {
  return `${t}->${e}`;
}
function kp(t, e, n, s = "edge", r = "edges") {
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
          `Several ${s}s go from ${E(c.from)} to ${E(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${E(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function $p(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function Mp(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function _p(t, e, n) {
  for (const s of e ?? []) {
    const r = t.get(s);
    r && (r.hidden = !1);
  }
  for (const s of n ?? []) {
    const r = t.get(s);
    r && (r.hidden = !0);
  }
}
function Sp(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const r = t.get(n);
      r && (r.mark = s === "none" ? null : s);
    }
}
function Eo(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), r = [...e.containers(t)];
  for (; r.length > 0; ) {
    const o = r.shift();
    s.has(o) || (s.add(o), n.push(o), r.push(...e.containers(o)));
  }
  return n;
}
function zp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const r = new Set(t), o = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (r.has(c) || Eo(c, e).some((l) => r.has(l))) && o.add(c);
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
      for (const l of Eo(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const Ep = ["status", "badge", "label", "sublabel"];
class Oo {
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
function To(t, e, n, s = (r) => t.containers(r)) {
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
function Op(t, e, n) {
  const s = e.containers;
  if (!s) return new Oo(t, (o) => t.containers(o), !1);
  const r = /* @__PURE__ */ new Map();
  return new Oo(
    t,
    (o) => {
      let i = r.get(o);
      return i || (i = s(o, n) ?? t.containers(o), r.set(o, i)), i;
    },
    !0
  );
}
function Tp(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Ao(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function Ap(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function Ip(t, e, n) {
  const s = t, r = (d, f, p, m, x, b, w) => {
    const k = n.gate ? (G) => n.gate(G, m) : null, v = Op(s, n, m), y = (G) => v.containers(G), $ = To(t, f, k, y), O = k ? To(t, f, null, y) : $, _ = n.drawn, z = _ ? new Set([...$].filter((G) => _(G, m, $))) : $, P = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: $,
      placed: O,
      drawn: z,
      graph: v,
      set: p,
      camera: x,
      region: Tp(x, m, n),
      focus: P,
      emphasis: zp(P, v, $),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((G) => ({ at: G.at, text: G.text })),
      lasting: m,
      moment: n.moment(b, { index: d, lasting: m, visible: $, drawn: z, objects: f, previous: w })
    };
  }, o = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) o.set(d.id, $p(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of o) i.set(d, Ao(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = o;
  const h = [r(-1, o, a, c, l, null, null)];
  return e.forEach((d, f) => {
    u = Mp(u);
    for (const [m, x] of u) {
      const b = i.get(m);
      b && Ap(x, b);
    }
    const p = c;
    c = n.lasting(p, d, u, f), i = /* @__PURE__ */ new Map();
    for (const [m, x] of u) i.set(m, Ao(x));
    if (_p(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, x]) => [m, { ...x }]));
      for (const [m, x] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const k of Ep) {
          const v = x[k];
          v !== void 0 && (v === null ? w = Object.fromEntries(Object.entries(w).filter(([y]) => y !== k)) : w[k] = v);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, x] of u) {
      const b = a.get(m);
      b && (b.status !== void 0 && (x.status = b.status), b.badge !== void 0 && (x.badge = b.badge), b.label !== void 0 && (x.label = b.label), b.sublabel !== void 0 && (x.sublabel = b.sublabel));
    }
    Sp(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), h.push(r(f, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function Wn(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function Pp(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function Rp(t, e, n, s) {
  return (r) => {
    if (!(r > 0)) return 0;
    if (r >= 1) return 1;
    let o = r;
    for (let i = 0; i < 8; i++) {
      const a = Wn(t, n, o) - r;
      if (Math.abs(a) < 1e-7) break;
      const c = Pp(t, n, o);
      if (Math.abs(c) < 1e-6) break;
      o -= a / c;
    }
    if (!(o >= 0 && o <= 1) || Math.abs(Wn(t, n, o) - r) > 1e-5) {
      let i = 0, a = 1;
      o = r;
      for (let c = 0; c < 40; c++) {
        const l = Wn(t, n, o);
        if (Math.abs(l - r) < 1e-7) break;
        l < r ? i = o : a = o, o = (i + a) / 2;
      }
    }
    return Wn(e, s, o);
  };
}
const tn = Rp(0.42, 0, 0.58, 1);
function Cp(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function xa(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const r = t.prev.graph.containers(e), o = t.cur.graph.containers(e);
  if (!Cp(r, o)) return { kind: "template" };
  for (const i of o)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return xa(t, i, n + 1);
  return { kind: "own", id: e };
}
function Tr(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const r = t.index.get(e)?.ends;
  if (r && n < 8) {
    for (const o of r)
      if (t.prev.visible.has(o) !== t.cur.visible.has(o) && !(!t.prev.drawn.has(o) && !t.cur.drawn.has(o)) && Tr(t, o, n + 1).kind === "template")
        return { kind: "template" };
  }
  return xa(t, e, 0);
}
function jp(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ns(t) {
  return [...new Set(t ?? [])];
}
function Np(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Zp(t, e) {
  const { index: n, prev: s, cur: r } = t, o = [], i = (l) => n.order(l), a = { at: "t0", duration: ge.main }, c = { at: "t0", duration: ge.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === r.drawn.has(l.id)) continue;
    const u = Tr(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = r.drawn.has(l.id), d = h ? "appear" : "disappear";
    o.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: jp(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => o.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => o.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Np(s, r) && o.push({ id: "focus", kind: "focus", targets: Ns(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ns(e.pulse).forEach((l, u) => o.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => o.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && o.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !dc(s.region, r.region)) {
    const l = r.region, u = l.kind === "ids" ? Ns(l.ids) : l.kind === "open" ? [l.id] : [];
    o.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return o;
}
function qn(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function Lp(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Re((e - t) / ge.reduced), still: !0 };
  const s = e - t, r = s % ge.loop / ge.loop, o = s < ge.loop ? Re(s / ge.short) : 1;
  return { phase: r, opacity: o, still: !1 };
}
function Dp(t) {
  const { index: e, prev: n, cur: s, timeline: r, motion: o } = t, i = Math.max(0, t.t), a = (h) => st(r.byId.get(h), i), c = Lt(i, o), l = r.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), x = s.drawn.has(d);
    let b = x ? 1 : 0, w = null;
    if (m !== x) {
      w = x ? "appear" : "disappear";
      const O = Tr(t, d), _ = O.kind === "template" ? t.carried(d, x) : a(`${x ? "appear" : "disappear"}:${O.id}`);
      b = x ? _ : 1 - _;
    }
    const k = (O, _) => {
      const z = r.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`);
      if (z) return st(z, i);
      if (!_) return 1;
      const P = t.carries?.(d, O);
      return P ? st(r.byId.get(P), i) : 1;
    }, v = [];
    n.pulse.includes(d) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const y = r.byId.get(`pulse:${d}`);
    if (y) {
      const O = Lp(y.start, i, o);
      O && v.push(O);
    }
    const $ = !m && x ? qn(s, d) : Ae(qn(n, d), qn(s, d), l);
    u.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? w : null,
      dim: $,
      status: Be(f.status, p.status, k("status", f.status !== p.status)),
      badge: Be(f.badge, p.badge, k("badge", f.badge !== p.badge)),
      label: Be(f.label, p.label, k("label", f.label !== p.label)),
      sublabel: Be(f.sublabel, p.sublabel, k("sublabel", f.sublabel !== p.sublabel)),
      mark: Be(f.mark, p.mark, k("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return u;
}
function Fp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const r of t.index.objects.values()) {
    const o = e.objects.get(r.id);
    o && s.set(r.id, {
      id: r.id,
      visible: e.drawn.has(r.id) ? 1 : 0,
      entering: null,
      dim: qn(e, r.id),
      status: Be(o.status, o.status, 1),
      badge: Be(o.badge, o.badge, 1),
      label: Be(o.label, o.label, 1),
      sublabel: Be(o.sublabel, o.sublabel, 1),
      mark: Be(o.mark, o.mark, 1),
      pulses: e.pulse.includes(r.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function Wp(t, e, n, s, r) {
  const o = (d) => st(n.byId.get(d), s), i = Lt(s, r), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = o("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: st(p, s) });
  });
  const l = n.byId.get("camera"), u = st(l, s), h = r === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? tn(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function Up(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Gp(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % ge.loop / ge.loop;
}
function Bp(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === $s.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const Hp = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Vp {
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
      if (a && !n.visible.has(i)) return `its ${a.type} ${E(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${E(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${wp(n)}.`;
    const s = this.states.every((o) => o.objects.get(e)?.hidden !== !1), r = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${r ? ` and ${r}` : ""} first.` : r ? `It is not visible at any step. ${fs(r)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = Hp.exec(e);
    if (!n) return;
    const [, s, r] = n;
    if (!this.index.get(s) || !this.index.get(r)) return;
    const o = this.index.linesAt(s).filter((u) => {
      const h = this.index.ends(u);
      return h !== void 0 && (h[0] === s && h[1] === r || h[0] === r && h[1] === s);
    }), i = [...this.index.types.values()].filter((u) => u.line), a = (u) => (u === void 0 ? i[0]?.noun : this.index.typeOf(u)?.noun) ?? "line";
    if (o.length === 0) return `No ${a(void 0)} joins ${E(s)} and ${E(r)}.`;
    const c = o.map((u) => {
      const h = this.index.ends(u);
      return `${E(u)} (from ${E(h?.[0] ?? "")} to ${E(h?.[1] ?? "")})`;
    }), l = a(o[0]);
    return `${o.length === 1 ? `The ${l}` : `The ${l}s`} between ${E(s)} and ${E(r)}: ${c.join(", ")}. Use ${o.length === 1 ? "its" : "one of their"} id${o.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, r) {
    const o = this.index.get(n);
    if (!o) {
      this.sink.error(e, `No object with id ${E(n)}.`, this.lineHint(n) ?? qe(n, r ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${E(n)} from ${E(s)}.`);
      return;
    }
    return o;
  }
  visible(e, n, s, r) {
    const o = this.exists(e, n, r);
    if (o) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${E(n)} is not visible at this step, so ${r === "callout" ? "a callout" : E(r)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return o;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const r = this.index.get(s);
      if (r && !n.placed.has(s)) return `its ${r.type} ${E(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${E(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], r = this.states[e + 1];
    if (!s || !r) return;
    const o = ["steps", e];
    yp(this.sink, o, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...o, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(h, `${E(l)} is ${ds(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${E(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, r);
          p && this.sink.error(h, `${E(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${E(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...o, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const f = fs(ds(h.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...u, m], `${f} has no ${E(m)} to set.`, `${f} accepts: ${Bp(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...u, "status"], `${f} cannot have the status ${E(p)}.`, `${f} accepts the statuses ${Te(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...o, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...o, "camera", l], c, r, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...o, "focus", l], c, r, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...o, "pulse", l], c, r, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...o, "callout", l, "at"], c.at, r, "callout"));
  }
}
class _s {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = Ip(e, n, s), this.kinds = fr(s.kinds ?? []);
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
    return [...Zp(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, r, o) {
    const i = this.context(e), a = this.hooks.carries;
    return Dp({ ...i, timeline: s, t: n, motion: r, carried: o, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, r) {
    return Wp(this.state(e - 1), this.state(e), s, n, r);
  }
  settled(e, n, s, r = !0) {
    const o = r ? Lt(n, s) : 0, i = this.state(e);
    return { objects: Fp({ index: this.index }, i, o), common: Up(i, o) };
  }
  refs(e) {
    return new Vp(this.index, this.states, e, this.hooks);
  }
}
class ka {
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
const Jp = [
  { name: "node", line: !1, hideable: !0, patch: { status: $s, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: da, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Kp = "";
function Rt(t) {
  return t ?? Kp;
}
class Ar {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Zs(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new ka(Jp);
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
    return [...this.edgesByPair.get(Zs(e, n)) ?? [], ...this.edgesByPair.get(Zs(n, e)) ?? []].sort((s, r) => this.index.order(s) - this.index.order(r));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Zs(t, e) {
  return `${t}\0${e}`;
}
function gt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function Sn(t, e, n) {
  const s = gt(n);
  if (s === null) return !1;
  const r = t.get(e);
  return r?.type === "edge" && r.level === (t.get(s)?.level ?? null) && r.ends !== null && (r.ends[0] === s || r.ends[1] === s);
}
function Xp(t, e, n) {
  const s = gt(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : Sn(t, e, n);
}
function Yp(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function qp(t, e, n) {
  const s = [];
  for (let r = 0; r + 1 < e.length; r++) {
    const o = e[r] ?? "", i = e[r + 1] ?? "", a = t.edgesJoining(o, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === o) ?? a[0] ?? null;
    s.push({ from: o, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === o });
  }
  return s;
}
function Io(t, e) {
  const n = Yp(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function $a(t) {
  return {
    initial: () => Io(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Io(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, r) => ({
        index: r,
        path: [...s.path],
        hops: qp(t, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${E(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${E(s)} with "open"`;
    },
    drawn: (e, n) => Xp(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${E(s)} is open, only its inside and its own edges are drawn`;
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
function pt(t) {
  return t === null ? "at the top level" : `inside ${E(t)}`;
}
function Qp(t) {
  const e = [], n = (s, r, o, i) => {
    e.push({ level: s, owner: r, depth: o, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, o + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Ma(t, e, n) {
  kp(n, e, t.edges ?? []), t.nodes.forEach((s, r) => {
    s.inside && Ma(s.inside, [...e, "nodes", r, "inside"], n);
  });
}
function em(t, e, n) {
  for (const r of t.index.duplicates)
    n.error([...r.path, "id"], `The id ${E(r.id)} is already used at ${en(r.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const r of Qp(e)) {
    const o = r.level.nodes.map((a) => a.id), i = r.level.groups.map((a) => a.id);
    r.depth > U.insideDepth.hard ? n.error(r.path, `Inner flows nest at most ${String(U.insideDepth.hard)} levels deep; this one is at level ${String(r.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : r.depth > U.insideDepth.recommended && n.warn(r.path, `This inner flow is at level ${String(r.depth)}; one level of "inside" reads best.`), qt(n, [...r.path, "nodes"], r.level.nodes.length, U.nodesPerLevel, "nodes on one level"), qt(n, [...r.path, "edges"], r.level.edges.length, U.edgesPerLevel, "edges on one level"), qt(n, [...r.path, "groups"], r.level.groups.length, U.groupsPerLevel, "groups on one level"), r.level.nodes.forEach((a, c) => {
      const l = [...r.path, "nodes", c];
      if (St(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${E(a.group)} ${pt(r.owner)}.`, qe(a.group, i) ?? (i.length > 0 ? `Groups here: ${Te(i)}.` : `Add the group to "groups" ${pt(r.owner)}.`)) : u.level !== r.owner && n.error([...l, "group"], `The group ${E(a.group)} is ${pt(u.level)}, but this node is ${pt(r.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), r.level.edges.forEach((a, c) => {
      const l = [...r.path, "edges", c];
      St(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${E(h)} is ${ds(d.type)}, not a node.`, "Edges join nodes.") : d.level !== r.owner && n.error([...l, u], `The node ${E(h)} is ${pt(d.level)}, but this edge is ${pt(r.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${E(h)}.`, qe(h, o) ?? `Nodes ${pt(r.owner)}: ${Te(o)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), r.level.groups.forEach((a, c) => St(n, [...r.path, "groups", c], a));
  }
  const s = t.nodeCount();
  qt(n, ["nodes"], s, U.nodesPerScene, "nodes in the scene, all levels together");
}
class tm {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...r, "open"], `${E(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${Te(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...r, "open"], `${E(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const o = n.send ?? [];
    o.length > U.packetsPerStep.recommended && this.refs.sink.warn([...r, "send"], `${String(o.length)} packets in one step; up to ${String(U.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), o.forEach((i, a) => this.checkPacket([...r, "send", a], i, a, s));
  }
  checkPacket(e, n, s, r) {
    const o = this.refs.sink;
    Fe(o, [...e, "label"], n.label, U.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && o.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], f = this.model.get(u);
      if (!f) {
        o.error(d, `No node with id ${E(u)}.`, qe(u, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        o.error(d, `${E(u)} is ${ds(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        o.error(d, `${E(u)} is ${pt(f.level)}, but the packet starts ${pt(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        o.error(d, `The path visits ${E(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      r.drawn.has(u) || (o.error(d, `${E(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, r)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", f = this.model.edgesJoining(h, d);
        f.some((p) => r.drawn.has(p)) || (f.length > 0 ? o.error([...e, "path", u + 1], `The edge between ${E(h)} and ${E(d)} is not visible at this step.`, `Show ${E(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : o.error([...e, "path", u + 1], `No edge joins ${E(h)} and ${E(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function nm(t, e, n) {
  const s = n.sink;
  Ma(t, [], s);
  const r = new Ar(e);
  em(r, e, s), Fe(s, ["title"], e.title, U.sceneTitle, "The title"), Fe(s, ["summary"], e.summary, U.summary, "The summary"), wa(s, e.steps.length, n.inDeck);
  const o = new _s(r.index, e.steps, $a(r)), i = new tm(r, o.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: r, states: o.states };
}
function Po(t, e, n) {
  return Sn(t, e, n) ? gt(n) : null;
}
function _a(t, e, n, s, r) {
  const o = /* @__PURE__ */ new Map();
  if (gt(e) === null && gt(n) === null) return o;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Po(t, i.id, e), c = Po(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, s), u(c, r)), o.set(i.id, l);
  }
  return o;
}
function sm(t, e, n, s, r, o) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = r.byId.get("open"), u = l ? st(l, i) : 1, h = e.objectFrames(n, i, r, o, (k, v) => o === "reduced" ? u : Re(v ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const k of t.objects.values()) {
    if (!k.hasInside) continue;
    const v = a.lasting.openNodes.has(k.id), y = c.lasting.openNodes.has(k.id);
    let $ = y ? 1 : 0;
    l && v !== y && (o === "reduced" ? $ = y ? u : 1 - u : $ = y ? tn(Re(2 * u)) : 1 - tn(Re(2 * u - 1))), d.set(k.id, $);
  }
  const f = l ? o === "reduced" ? 1 - u : 1 - Re(2 * u) : 0, p = l ? o === "reduced" ? u : Re(2 * u - 1) : 1, m = _a(t, a.lasting, c.lasting, f, p), x = /* @__PURE__ */ new Map(), b = [];
  for (const k of c.moment.packets) {
    const v = r.byId.get(`packet:${String(k.index)}`);
    if (!v) continue;
    const y = t.get(k.path[0] ?? "")?.level ?? null, $ = { key: `packet:${String(k.index)}`, level: y, hops: k.hops, label: k.label, tone: k.tone };
    if (o === "reduced") {
      if (i < v.start) continue;
      const _ = Re((i - v.start) / ge.reduced);
      b.push({ ...$, fraction: 1, opacity: _, still: !0 });
      for (const z of k.hops) z.edge !== null && x.set(z.edge, Math.max(x.get(z.edge) ?? 0, _));
      continue;
    }
    const O = bc(r, v, i);
    O !== null && b.push({ ...$, fraction: tn(O), opacity: 1, still: !1 });
  }
  let w = o === "full" && (b.length > 0 || r.packetSpan !== null || c.pulse.length > 0);
  if (o === "full" && !w) {
    for (const [k, v] of c.objects)
      if (v.status === "busy" && c.drawn.has(k)) {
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
    busyPhase: Gp(i, o)
  };
}
function Ro(t, e, n, s, r, o) {
  const i = e.state(n), a = e.settled(n, s, r, o), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: r, objects: a.objects, open: c, forms: _a(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function rm(t, e) {
  const n = 1 - e, s = n * n * n, r = 3 * n * n * e, o = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + r * t[1].x + o * t[2].x + i * t[3].x, y: s * t[0].y + r * t[1].y + o * t[2].y + i * t[3].y };
}
class Sa {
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
function om(t, e = 16) {
  const n = [];
  return t.forEach((s, r) => {
    for (let o = r === 0 ? 0 : 1; o <= e; o++) n.push(rm(s, o / e));
  }), n;
}
function nn(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, r = -1 / 0;
  for (const o of t)
    e = Math.min(e, o.x), n = Math.min(n, o.y), s = Math.max(s, o.x + o.width), r = Math.max(r, o.y + o.height);
  return { x: e, y: n, width: s - e, height: r - n };
}
function Xe(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function Vt(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Un(t, e, n) {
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
function gn(t, e, n, s, r) {
  const o = r.x + r.width, i = r.y + r.height;
  if (t < r.x && n < r.x || t > o && n > o || e < r.y && s < r.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return wt[0] = 0, wt[1] = 1, !Un(-a, t - r.x, wt) || !Un(a, o - t, wt) || !Un(-c, e - r.y, wt) || !Un(c, i - e, wt) ? !1 : wt[1] - wt[0] > 0.02;
}
const sr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', za = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', H = {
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
function im(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? za : sr}`;
}
function am(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const Ea = "http://www.w3.org/2000/svg", Co = /* @__PURE__ */ new WeakMap();
function S(t) {
  return (Math.round(t * 100) / 100).toString();
}
function D(t, e, n) {
  let s = Co.get(t);
  s || (s = /* @__PURE__ */ new Map(), Co.set(t, s));
  const r = n === null ? null : typeof n == "number" ? S(n) : n, o = s.get(e);
  if (r === null) {
    if (o === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  o !== r && (s.set(e, r), t.setAttribute(e, r));
}
function X(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  D(t, "opacity", n === 1 ? null : n), D(t, "visibility", n === 0 ? "hidden" : null);
}
function cm(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function T(t, e, n = {}, s) {
  const r = t.createElementNS(Ea, e);
  for (const [o, i] of Object.entries(n)) D(r, o, i);
  return s && s.appendChild(r), r;
}
function ht(t, e, n = 1) {
  const s = `translate(${S(t)} ${S(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const lm = 0.35, zn = { height: 19, pad: 16, overhang: 8 };
function dn(t, e) {
  return Math.ceil(e.width(t, H.badge)) + zn.pad;
}
function bt(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function Bt(t) {
  return 1 - (1 - lm) * t.dim;
}
function Qe(t, e, n, s, r) {
  const o = Math.min(r, n / 2, s / 2);
  return `M${S(t + o)} ${S(e)}H${S(t + n - o)}A${S(o)} ${S(o)} 0 0 1 ${S(t + n)} ${S(e + o)}V${S(e + s - o)}A${S(o)} ${S(o)} 0 0 1 ${S(t + n - o)} ${S(e + s)}H${S(t + o)}A${S(o)} ${S(o)} 0 0 1 ${S(t)} ${S(e + s - o)}V${S(e + o)}A${S(o)} ${S(o)} 0 0 1 ${S(t + o)} ${S(e)}Z`;
}
function Ue(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const bn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class fn {
  constructor(e, n, s = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(T(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, r) => {
      const o = e[r];
      if (!o) {
        X(s, 0);
        return;
      }
      const i = o.still ? bn.still : bn.start + bn.grow * o.phase, a = n(i);
      D(s, "d", a.d), D(s, "transform", a.transform ?? null), X(s, (o.still ? bn.alphaStill : bn.alpha * (1 - o.phase)) * o.opacity);
    });
  }
}
class Zt {
  constructor(e, n, s, r) {
    this.doc = e, this.order = s, this.build = r, this.group = T(e, "g", {}, n);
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
    D(this.group, "transform", `${ht(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${S(n.rotate)})` : ""}`);
    const r = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && r.set(e.from, (r.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && r.set(e.to, (r.get(e.to) ?? 0) + e.p);
    for (const [o, i] of this.cache) r.has(o) || X(i.element, 0);
    for (const [o, i] of r) {
      const a = this.get(o);
      a && (X(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (s - l * 0.16));
        D(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, u)), X(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class Ir {
  constructor(e, n, s) {
    this.env = s, this.group = T(e, "g", {}, n);
    for (let r = 0; r < 2; r++) {
      const o = T(e, "g", {}, this.group), i = T(e, "rect", { class: "rv-badge-box", height: zn.height, y: -19 / 2, rx: zn.height / 2 }, o), a = T(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, o);
      this.pills.push({ root: o, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    D(this.group, "transform", ht(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([r, o], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (r === null || o <= 0) {
        X(a.root, 0);
        return;
      }
      a.value !== r && (a.value = r, a.text.textContent = r, a.width = dn(r, this.env.measure));
      const c = n.align === "end" ? zn.overhang - a.width : -8;
      D(a.box, "x", c), D(a.box, "width", a.width), D(a.text, "x", c + a.width / 2), X(a.root, o);
    });
  }
}
function Se(t, e, n, s) {
  const r = { d: n };
  return s && (r.class = s), T(t, "path", r, e);
}
function um(t, e) {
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
function Oa(t, e) {
  const n = T(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      T(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      T(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let r = 0; r < 3; r++) s.push(T(t, "circle", { cx: -6 + r * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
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
function An(t, e) {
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
function hm(t) {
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
function dm(t) {
  const e = T(t, "g", { class: "rv-chevron" });
  return T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Se(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const fm = new Set("iljtf.,;:'|!()[]{} "), pm = new Set("mwMW@%");
function mm(t) {
  return t === " " || fm.has(t) ? 0.3 : pm.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const In = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += mm(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function gm(t) {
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
  if (!e) return In;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(r, o) {
      const i = im(o), a = `${i}\0${r}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(r).width;
      return s.set(a, l), l;
    }
  };
}
function Tt(t, e, n, s) {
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
function rr(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, n.width(r, e));
  return s;
}
class rt {
  constructor(e, n, s, r, o) {
    this.doc = e, this.font = r, this.measure = o, this.group = T(e, "g", {}, n), this.text = T(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : Tt(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(T(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, r) => cm(s, this.lines[r] ?? ""));
    }
    D(this.text, "text-anchor", n.anchor), this.spans.forEach((s, r) => {
      D(s, "x", n.x), D(s, "y", n.y + r * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(T(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((r, o) => {
        const i = this.widths[o] ?? 0;
        if (o >= this.lines.length || e <= 0) {
          X(r, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + o * s.line + s.line / 2 + 0.5;
        D(r, "x1", a - 1), D(r, "x2", a + i + 1), D(r, "y1", c), D(r, "y2", c), X(r, e);
      });
    }
  }
  opacity(e) {
    X(this.group, e);
  }
  fill(e) {
    D(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const Je = { length: 8, half: 4.6, back: 1 }, kt = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function bm(t, e, n) {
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
function vm(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Je.length, y: n[3].y - s.y * Je.length }, n[2] = { x: n[2].x - s.x * Je.length * 0.5, y: n[2].y - s.y * Je.length * 0.5 });
  let r = "";
  e.forEach((m, x) => {
    x === 0 && (r += `M${S(m[0].x)} ${S(m[0].y)}`), r += `C${S(m[1].x)} ${S(m[1].y)} ${S(m[2].x)} ${S(m[2].y)} ${S(m[3].x)} ${S(m[3].y)}`;
  });
  const o = t.end, i = { x: o.x - s.x * (Je.length + Je.back), y: o.y - s.y * (Je.length + Je.back) }, a = { x: -s.y, y: s.x }, c = `M${S(o.x)} ${S(o.y)}L${S(i.x + a.x * Je.half)} ${S(i.y + a.y * Je.half)}L${S(i.x - a.x * Je.half)} ${S(i.y - a.y * Je.half)}Z`, l = om(t.segments, kt.samples);
  let u = 0, h = 1 / 0;
  l.forEach((m, x) => {
    const b = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    b < h && (h = b, u = x);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, f = l[Math.min(l.length - 1, u + 1)] ?? t.mid, p = new Sa(l);
  return { samples: l, line: r, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Ta {
  constructor(e, n, s, r, o, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = r, this.style = o, this.labelBox = i, this.geometry = vm(r), this.root = T(e, "g", { class: c, "data-id": s }, n), this.highlight = T(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = T(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: T(e, "path", { class: `rv-edge-line rv-s-${o}`, d: this.geometry.line }, this.root),
        arrow: T(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new rt(e, this.root, "rv-edge-label", H.edgeLabel, a.measure)), this.extra = T(e, "g", {}, this.root), this.mark = new Zt(e, this.root, ln, (l, u) => ({ element: An(l, u), dots: [] })), this.status = new Zt(e, this.root, da, (l, u) => u === "active" ? { element: dm(l), dots: [] } : u === "error" || u === "off" ? Oa(l, u) : null);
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
      x: Ae(n.label.x, n.labelAside.x, s),
      y: Ae(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const r = e.visible * Bt(e) * s;
    if (X(this.root, r), r <= 0) return;
    X(this.highlight, n);
    const o = bt(e.status, "active");
    Ue(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, D(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), D(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), D(m.line, "style", o > 0 ? `stroke-width: ${S((this.style === "data" ? kt.dataWidth : kt.width) + kt.activeExtra * o)}px` : null), X(m.line, f), X(m.arrow, f));
    });
    const i = bt(e.mark, "removed"), a = this.labelRect(1 - bt(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Ue(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const x = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, w = x ? a.x + c + (a.width - c - b) / 2 : a.x + c;
      m.set(d, { x: w, y: a.y, anchor: "start", width: b + 1, line: H.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + kt.markInset, y: a.y + H.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? kt.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: kt.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(T(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = kt.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        X(d, 0);
        return;
      }
      D(d, "style", `stroke-width: ${S(p.still ? h.still : h.start + h.grow * p.phase)}px`), X(d, (p.still ? h.alphaStill : h.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const le = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, R = {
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
function jo(t, e) {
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
  for (let f = 0; f < R.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const x = i.get(m) ?? [], b = o.get(m) ?? [];
      if (x.length === 0 && b.length === 0) continue;
      const w = x.length > 0 ? Math.max(...x.map(($) => h.get($) ?? 0)) + 1 : -1 / 0, k = b.length > 0 ? Math.min(...b.map(($) => h.get($) ?? 0)) - 1 : 1 / 0;
      if (w > k) continue;
      const v = [...x.map(($) => (h.get($) ?? 0) + 1), ...b.map(($) => (h.get($) ?? 0) - 1)].sort(($, O) => $ - O), y = v[Math.floor((v.length - 1) / 2)] ?? 0;
      h.set(m, Math.min(k, Math.max(w, y)));
    }
  }
  const d = Math.min(0, ...h.values());
  for (const [f, p] of h) h.set(f, p - d);
  return { rank: h, reversed: s };
}
function Aa(t, e = "units") {
  const n = t.nodes.map((_) => _.id), s = new Set(n), r = new Set(t.groups.map((_) => _.id)), o = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) o.set(_.id, e === "units" && _.group !== null && r.has(_.group) ? `g:${_.group}` : `n:${_.id}`);
  const i = t.edges.filter((_) => s.has(_.from) && s.has(_.to) && _.from !== _.to), a = [], c = /* @__PURE__ */ new Set();
  for (const _ of t.nodes) {
    const z = o.get(_.id);
    c.has(z) || (c.add(z), a.push(z));
  }
  const l = [];
  for (const _ of i) {
    const z = o.get(_.from), P = o.get(_.to);
    z !== P && l.push({ id: _.id, from: z, to: P });
  }
  const u = jo(a, l), h = /* @__PURE__ */ new Set();
  for (const _ of l)
    h.add(_.from), h.add(_.to);
  const d = a.filter((_) => !h.has(_));
  if (d.length > 1) {
    const _ = Math.max(0, ...[...u.rank].filter(([P]) => h.has(P)).map(([, P]) => P)) + 1, z = h.size > 0 ? _ : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((P, G) => u.rank.set(P, G % Math.max(1, z)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const z = t.nodes.filter((V) => o.get(V.id) === _).map((V) => V.id), P = new Set(z), G = i.filter((V) => P.has(V.from) && P.has(V.to)).map((V) => ({ id: V.id, from: V.from, to: V.to })), K = jo(z, G);
    let F = 0;
    for (const V of z) {
      const se = K.rank.get(V) ?? 0;
      p.set(V, se), F = Math.max(F, se);
    }
    f.set(_, F + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const z = u.rank.get(_) ?? 0;
    m.set(z, Math.max(m.get(z) ?? 1, f.get(_) ?? 1));
  }
  const x = /* @__PURE__ */ new Map(), b = [];
  let w = 0;
  for (const _ of [...m.keys()].sort((z, P) => z - P))
    x.set(_, w), w > 0 && b.push(w), w += m.get(_) ?? 1;
  const k = /* @__PURE__ */ new Map();
  for (const _ of n) {
    const z = o.get(_);
    k.set(_, (x.get(u.rank.get(z) ?? 0) ?? 0) + (p.get(_) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const _ of i) (k.get(_.from) ?? 0) > (k.get(_.to) ?? 0) && v.add(_.id);
  const y = Math.max(0, w - 1);
  if (e === "units") return { rank: k, reversed: v, breaks: b, maxRank: y };
  const $ = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) {
    if (_.group === null || !r.has(_.group)) continue;
    const z = k.get(_.id) ?? 0, P = $.get(_.group);
    $.set(_.group, P ? [Math.min(P[0], z), Math.max(P[1], z)] : [z, z]);
  }
  const O = [];
  for (let _ = 1; _ <= y; _++) [...$.values()].some(([z, P]) => z < _ && _ <= P) || O.push(_);
  return { rank: k, reversed: v, breaks: O, maxRank: y };
}
function jt(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? R.nodeGap : n(t) || n(e) ? (R.nodeGap + R.dummyGap) / 2 : R.dummyGap;
}
function ym(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), r = new Set(t.groups.map((g) => g.id));
  for (const { node: g, layer: I } of t.nodes) {
    const N = e ? g.height : g.width, C = { key: `n:${g.id}`, kind: "node", layer: I, c: N, m: e ? g.width : g.height, anchor: N / 2, group: g.group !== null && r.has(g.group) ? g.group : null, node: g, pos: 0, offset: 0 };
    n.push(C), s.set(C.key, C);
  }
  for (const g of t.anchors) {
    const I = Math.max(R.thin, R.corridorShare * g.corridor), N = { key: g.key, kind: "anchor", layer: g.layer, c: I, m: 0, anchor: I / 2, group: null, pos: 0, offset: 0, ...g.pin ? { pin: g.pin } : {} };
    n.push(N), s.set(N.key, N);
  }
  const o = /* @__PURE__ */ new Map();
  for (const g of n) {
    if (g.group === null) continue;
    const I = o.get(g.group);
    o.set(g.group, I ? { first: Math.min(I.first, g.layer), last: Math.max(I.last, g.layer) } : { first: g.layer, last: g.layer });
  }
  const i = Math.min(0, ...n.map((g) => g.layer));
  for (const g of t.groups)
    o.has(g.id) || (n.push({ key: `h:${g.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: g.id, pos: 0, offset: 0 }), o.set(g.id, { first: i, last: i }));
  const a = [];
  for (const g of t.edges) {
    const I = s.get(g.from), N = s.get(g.to);
    if (!I || !N || I.layer >= N.layer) continue;
    const C = g.edge, L = I.group, j = N.group, Z = I.layer, Q = N.layer, te = (Z + Q) / 2;
    let pe = Z + 1;
    for (let re = Z + 1; re < Q; re += 2) Math.abs(re - te) < Math.abs(pe - te) && (pe = re);
    const $e = [I];
    let Le = null, ct = null;
    const Ee = Math.max(R.lineHalf, R.corridorShare * 0.5 * C.corridor);
    for (let re = Z + 1; re < Q; re++) {
      let Ie = null;
      const Pt = L !== null ? o.get(L) : void 0, yt = j !== null ? o.get(j) : void 0;
      if (L !== null && L === j) Ie = L;
      else {
        const We = Pt !== void 0 && re <= Pt.last, pn = yt !== void 0 && re >= yt.first;
        We && pn ? Ie = re - Z <= Q - re ? L : j : We ? Ie = L : pn && (Ie = j);
      }
      let lt;
      if (re === pe && g.labelled && C.label) {
        const We = C.labelGap + C.statusRoom;
        lt = e ? { key: `l:${C.id}`, kind: "label", layer: re, c: C.label.height + We + Ee, m: C.label.width + 2 * R.labelPadMain, anchor: C.label.height + We, group: Ie, pos: 0, offset: 0 } : { key: `l:${C.id}`, kind: "label", layer: re, c: Ee + We + C.label.width, m: C.label.height + 2 * R.labelPadMain, anchor: Ee, group: Ie, pos: 0, offset: 0 }, Le = lt;
      } else {
        const We = Math.max(R.thin, R.corridorShare * C.corridor);
        lt = { key: `d:${C.id}:${String(re)}`, kind: "dummy", layer: re, c: We, m: 0, anchor: We / 2, group: Ie, pos: 0, offset: 0 };
      }
      re === pe && (ct = lt), n.push(lt), $e.push(lt);
    }
    $e.push(N), a.push({ id: C.id, edge: C, elements: $e, labelEl: Le, midEl: ct ?? I });
  }
  const c = new Map(t.groups.map((g) => [g.id, g.labelWidth])), l = t.flip === !0 && !e, u = e || l ? 0 : R.groupHeader, h = l ? R.groupHeader : 0;
  if (!e)
    for (const [g, I] of o) {
      const N = l ? a.some((L) => L.elements.some((j, Z) => Z + 1 < L.elements.length && j.layer === I.last && j.group === g && L.elements[Z + 1].group !== g)) : a.some((L) => L.elements.some((j, Z) => Z > 0 && j.layer === I.first && j.group === g && L.elements[Z - 1].group !== g)), C = l ? I.last : I.first;
      N && n.push({ key: `t:${g}`, kind: "title", layer: C, c: c.get(g) ?? 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((g) => g.layer)), f = Math.max(...n.map((g) => g.layer));
  for (const [g, I] of o)
    for (let N = I.first; N <= I.last; N++)
      n.some((C) => C.layer === N && C.group === g) || n.push({ key: `h:${g}:${String(N)}`, kind: "hold", layer: N, c: 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const g of n) p[g.layer - d]?.push(g);
  const m = (g) => g - d, x = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), k = (g, I, N) => {
    let C = w.get(g);
    C || (C = /* @__PURE__ */ new Map(), w.set(g, C)), C.set(I, N);
  };
  for (const g of a)
    for (let I = 0; I + 1 < g.elements.length; I++) {
      const N = g.elements[I], C = g.elements[I + 1];
      b.set(N, [...b.get(N) ?? [], C]), x.set(C, [...x.get(C) ?? [], N]);
      const L = N.kind !== "node" && C.kind !== "node" ? 8 : N.kind !== "node" || C.kind !== "node" ? 2 : 1;
      k(N, C, L), k(C, N, L);
    }
  const v = t.nodes.map(({ node: g }) => s.get(`n:${g.id}`)).filter((g) => g !== void 0);
  $m(p, x, b, v, a);
  const y = /* @__PURE__ */ new Map();
  for (const [g, I] of o) y.set(g, { group: g, first: I.first, last: I.last, members: n.filter((N) => N.group === g), size: 0, top: 0 });
  _m(p, a, y, m), Sm(a);
  for (const g of y.values()) zm(g, p, m, x, b, w, e, c.get(g.group) ?? 0);
  Em(p, y, x, b, w);
  const $ = (g) => {
    if (g.group !== null) {
      const I = y.get(g.group);
      if (I) return I.top + g.offset;
    }
    return g.pos;
  };
  Om(a, p, m, y, $);
  const O = Tm(a, $), _ = /* @__PURE__ */ new Map();
  for (const g of a) {
    const I = g.elements[0], N = g.elements[g.elements.length - 1], C = [{ layer: I.layer, m: 0, c: O.get(`out:${g.id}`) ?? $(I) + I.anchor, el: I, side: "start" }];
    for (let L = 1; L + 1 < g.elements.length; L++) {
      const j = g.elements[L], Z = $(j) + j.anchor;
      j.kind === "label" ? C.push({ layer: j.layer, m: 0, c: Z, el: j, side: "start" }, { layer: j.layer, m: 0, c: Z, el: j, side: "end" }) : C.push({ layer: j.layer, m: 0, c: Z, el: j, side: "through" });
    }
    C.push({ layer: N.layer, m: 0, c: O.get(`in:${g.id}`) ?? $(N) + N.anchor, el: N, side: "end" });
    for (let L = 1; L < C.length; L++) {
      const j = C[L], Z = C[L - 1];
      (j.el.kind === "dummy" && Math.abs(j.c - Z.c) < R.snap || Math.abs(j.c - Z.c) < 0.5) && (j.c = Z.c);
    }
    for (let L = C.length - 2; L > 0; L--) {
      const j = C[L], Z = C[L + 1];
      j.el.kind === "dummy" && Math.abs(j.c - Z.c) < R.snap && (j.c = Z.c);
    }
    for (let L = 1; L < C.length; L++) {
      const j = C[L], Z = C[L - 1];
      j.el.kind === "node" && Math.abs(j.c - Z.c) < 2 && (j.c = Z.c);
    }
    _.set(g.id, C);
  }
  const z = [];
  for (const [g, I] of _)
    for (let N = 0; N + 1 < I.length; N++) {
      const C = I[N], L = I[N + 1];
      C.layer === L.layer || Math.abs(C.c - L.c) < 0.5 || z.push({ chain: g, index: N, layer: C.layer, a: C, b: L, lo: 0, hi: 0, lane: 0 });
    }
  const P = /* @__PURE__ */ new Map();
  for (const g of z) P.set(g.layer, [...P.get(g.layer) ?? [], g]);
  const G = /* @__PURE__ */ new Map(), K = (g, I) => g.el.kind === "node" ? I === "start" ? R.startClear : R.endClear : g.el.kind === "label" ? R.corner : 0;
  for (const [g, I] of P) {
    const N = wm(I.map((L) => [Math.min(L.a.c, L.b.c) - R.laneGap / 2, Math.max(L.a.c, L.b.c) + R.laneGap / 2]));
    let C = Math.max(...I.map((L) => K(L.a, "start") + K(L.b, "end"))) + 2 * R.corner + (N - 1) * R.laneGap;
    for (const L of y.values())
      L.last === g && (C += R.groupPad + R.bendClear + h), L.first === g + 1 && (C += R.groupPad + R.bendClear + u);
    G.set(m(g + 1), C);
  }
  const F = p.map((g) => Math.max(0, ...g.map((I) => I.m))), V = /* @__PURE__ */ new Map(), se = /* @__PURE__ */ new Map();
  for (const g of y.values())
    V.set(g.group, R.groupPad + u), se.set(g.group, R.groupPad + h);
  const xe = [...y.values()].map((g) => ({ ...g, first: m(g.first), last: m(g.last) })), ce = [];
  for (const g of a) {
    const I = g.elements[0], N = g.elements[g.elements.length - 1], C = g.edge.run ?? 0;
    C > 0 && I.kind === "node" && N.kind === "node" && ce.push({ a: m(I.layer), b: m(N.layer), half: (I.m + N.m) / 2, run: C });
  }
  let ae = Lo(p, F, xe, V, se, e, G, ce);
  if (e) {
    let g = !1;
    for (const I of xe) {
      const N = Zo(I, ae, F, se) - No(I, ae, F, V), C = (c.get(I.group) ?? 0) + 2 * R.groupPad;
      if (N < C) {
        const L = (C - N) / 2;
        V.set(I.group, (V.get(I.group) ?? 0) + L), se.set(I.group, (se.get(I.group) ?? 0) + L), g = !0;
      }
    }
    g && (ae = Lo(p, F, xe, V, se, e, G, ce));
  }
  const ee = (g) => ae[m(g.layer)] ?? 0, ie = /* @__PURE__ */ new Map();
  for (const g of v) ie.set(g.node?.id ?? g.key, { m: ee(g) - g.m / 2, c: $(g), mw: g.m, cw: g.c });
  const ke = /* @__PURE__ */ new Map();
  for (const g of xe) {
    const I = No(g, ae, F, V), N = Zo(g, ae, F, se);
    let C = 1 / 0, L = -1 / 0;
    for (const te of g.members) {
      if (te.kind === "hold" || te.kind === "title") continue;
      const pe = ae[m(te.layer)] ?? 0;
      C = Math.min(C, pe - te.m / 2), L = Math.max(L, pe + te.m / 2);
    }
    let j = C === 1 / 0 ? I : C - R.groupPad - u, Z = L === -1 / 0 ? N : L + R.groupPad + h;
    const Q = e ? (c.get(g.group) ?? 0) + 2 * R.groupPad : 0;
    if (Z - j < Q) {
      const te = (Q - (Z - j)) / 2;
      j = Math.max(I, j - te), Z = Math.min(N, Math.max(Z + te, j + Q));
    }
    ke.set(g.group, { m: j, c: g.top, mw: Z - j, cw: g.size });
  }
  for (const g of _.values())
    for (const I of g) {
      const N = I.el, C = ee(N), L = N.node?.attach, j = I.c - $(N);
      N.kind === "node" ? I.m = I.side === "start" ? C + N.m / 2 - (L?.far(j, N.c) ?? 0) : C - N.m / 2 + (L?.near(j, N.c) ?? 0) : N.kind === "label" ? I.m = I.side === "start" ? C - N.m / 2 : C + N.m / 2 : I.m = C;
    }
  const he = /* @__PURE__ */ new Map();
  for (const g of a) for (const I of g.elements) I.kind !== "node" && he.set(I, g.id);
  const at = [...ke.values()];
  for (const g of z) {
    const I = Math.min(g.a.c, g.b.c) - R.bendClear, N = Math.max(g.a.c, g.b.c) + R.bendClear, C = (Z, Q) => Q > I && Z < N;
    let L = g.a.m, j = g.b.m;
    g.a.el.kind === "node" ? L = ee(g.a.el) + g.a.el.m / 2 + R.startClear : g.a.el.kind === "label" && (L = g.a.m + R.corner), g.b.el.kind === "node" ? j = ee(g.b.el) - g.b.el.m / 2 - R.endClear : g.b.el.kind === "label" && (j = g.b.m - R.corner);
    for (const Z of p[m(g.a.layer)] ?? [])
      Z === g.a.el || Z.kind !== "node" && Z.kind !== "label" || he.get(Z) === g.chain || C($(Z), $(Z) + Z.c) && (L = Math.max(L, ee(Z) + Z.m / 2 + R.bendClear));
    for (const Z of p[m(g.b.layer)] ?? [])
      Z === g.b.el || Z.kind !== "node" && Z.kind !== "label" || he.get(Z) === g.chain || C($(Z), $(Z) + Z.c) && (j = Math.min(j, ee(Z) - Z.m / 2 - R.bendClear));
    for (const Z of at) {
      if (!C(Z.c, Z.c + Z.cw)) continue;
      const Q = Z.m, te = Z.m + Z.mw;
      Q > g.a.m && Q < g.b.m && (j = Math.min(j, Q - R.bendClear)), te > g.a.m && te < g.b.m && (L = Math.max(L, te + R.bendClear));
    }
    if (j - L < 2) {
      const Z = (ae[m(g.a.layer)] ?? 0) + (F[m(g.a.layer)] ?? 0) / 2, Q = (ae[m(g.b.layer)] ?? 0) - (F[m(g.b.layer)] ?? 0) / 2, te = Math.min(g.b.m - 1, Math.max(g.a.m + 1, (Z + Q) / 2));
      L = te - 1, j = te + 1;
    }
    g.lo = L, g.hi = j;
  }
  for (const g of P.values()) xm(g);
  const ne = /* @__PURE__ */ new Map();
  for (const g of a) {
    const I = _.get(g.id) ?? [], N = /* @__PURE__ */ new Map();
    for (const Ee of z) Ee.chain === g.id && N.set(Ee.index, Ee.lane);
    const C = [];
    I.forEach((Ee, re) => {
      C.push({ m: Ee.m, c: Ee.c });
      const Ie = N.get(re), Pt = I[re + 1];
      Ie !== void 0 && Pt && C.push({ m: Ie, c: Ee.c }, { m: Ie, c: Pt.c });
    });
    const L = es(Qn(C));
    let j = null, Z = null;
    const Q = g.edge.label;
    if (Q && g.labelEl) {
      const Ee = ee(g.labelEl), re = $(g.labelEl) + g.labelEl.anchor;
      e ? (j = { m: Ee - Q.width / 2, c: re - g.edge.labelGap - Q.height, mw: Q.width, cw: Q.height }, Z = { ...j, c: j.c - g.edge.statusRoom }) : (j = { m: Ee - Q.height / 2, c: re + g.edge.labelGap, mw: Q.height, cw: Q.width }, Z = { ...j, c: j.c + g.edge.statusRoom });
    }
    const te = I[0], pe = I[I.length - 1], $e = g.midEl, Le = I.find((Ee) => Ee.el === $e), ct = $e === g.elements[0] || !Le ? { m: te.m, c: te.c } : { m: ee($e), c: Le.c };
    ne.set(g.id, { cubics: L, first: { m: te.m, c: te.c }, last: { m: pe.m, c: pe.c }, label: j, labelAside: Z, mid: ct });
  }
  let fe = 1 / 0, M = -1 / 0, W = 1 / 0, q = -1 / 0;
  const J = (g) => {
    fe = Math.min(fe, g.m), M = Math.max(M, g.m + g.mw), W = Math.min(W, g.c), q = Math.max(q, g.c + g.cw);
  };
  for (const g of ie.values()) J(g);
  for (const g of ke.values()) J(g);
  for (const g of ne.values()) {
    for (const I of g.cubics) for (const N of I) J({ m: N.m, c: N.c, mw: 0, cw: 0 });
    g.label && J(g.label), g.labelAside && J(g.labelAside);
  }
  for (const g of p) for (const I of g) I.kind === "anchor" && J({ m: ee(I), c: $(I), mw: 0, cw: I.c });
  return fe === 1 / 0 && (fe = 0, M = 0, W = 0, q = 0), { nodes: ie, groups: ke, chains: ne, extent: { m0: fe, m1: M, c0: W, c1: q } };
}
function wm(t) {
  const e = [];
  for (const [r, o] of t) e.push([r, 1], [o, -1]);
  e.sort((r, o) => r[0] - o[0] || r[1] - o[1]);
  let n = 0, s = 0;
  for (const [, r] of e)
    n += r, s = Math.max(s, n);
  return Math.max(1, s);
}
function xm(t) {
  const e = (o) => [Math.min(o.a.c, o.b.c), Math.max(o.a.c, o.b.c)], n = t.slice().sort((o, i) => e(o)[0] - e(i)[0]), s = [];
  let r = -1 / 0;
  for (const o of n) {
    const [i, a] = e(o), c = s[s.length - 1];
    c && i < r + R.laneGap ? (c.push(o), r = Math.max(r, a)) : (s.push([o]), r = a);
  }
  for (const o of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = o.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = o.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], u = Math.max(...l.map((f) => f.lo)), h = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const f = Math.max(0, h - u), p = d > 1 ? Math.min(R.laneGap * 1.5, f / (d - 1)) : 0, m = (u + h) / 2;
      l.forEach((x, b) => {
        x.lane = d === 1 ? (x.lo + x.hi) / 2 : m + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Qn(t) {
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
function No(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function Zo(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function Lo(t, e, n, s, r, o, i, a = []) {
  const c = [], l = o ? R.minRankGapRight : R.minRankGapDown;
  let u = 0;
  for (let h = 0; h < t.length; h++) {
    if (h === 0) {
      c.push(0);
      continue;
    }
    let d = R.layerGap;
    const f = t[h]?.some((p) => p.kind === "node") ? h - 1 : h;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(h) ?? 0);
    for (const p of n)
      p.first === h && (d = Math.max(d, (s.get(p.group) ?? 0) + R.frameClear)), p.last === h - 1 && (d = Math.max(d, (r.get(p.group) ?? 0) + R.frameClear));
    u += (e[h - 1] ?? 0) / 2 + d + (e[h] ?? 0) / 2;
    for (const p of a) p.b === h && p.a < h && (u = Math.max(u, (c[p.a] ?? 0) + p.half + p.run));
    c.push(u);
  }
  return c;
}
function km(t, e, n) {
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
function Do(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += km(t, e, s);
  return n;
}
function Gn(t, e) {
  let n = 0;
  for (const s of t) for (const r of e) s > r && n++;
  return n;
}
function $m(t, e, n, s, r) {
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
  for (let p = 0; p < t.length; p++) t[p] = Fo(t[p] ?? [], u, c);
  let h = t.map((p) => p.slice()), d = Do(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, x = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((y, $) => x.set(y, v.length > 1 ? $ / (v.length - 1) : 0.5));
    const b = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const v of b) {
      const y = t[v] ?? [], $ = (_) => {
        const P = ((m ? e.get(_) : n.get(_)) ?? []).map((G) => x.get(G)).filter((G) => G !== void 0);
        return P.length === 0 ? x.get(_) ?? 0 : P.reduce((G, K) => G + K, 0) / P.length;
      }, O = new Map(y.map((_) => [_, $(_)]));
      t[v] = Fo(y, (_) => O.get(_) ?? 0, c), t[v]?.forEach((_, z, P) => x.set(_, P.length > 1 ? z / (P.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((y, $) => w.set(y, v.length > 1 ? $ / (v.length - 1) : 0.5));
    l((v) => w.get(v) ?? 0), Mm(t, e, n);
    const k = Do(t, n);
    k < d ? (d = k, h = t.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = h[p] ?? [];
}
function Mm(t, e, n) {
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
          const d = r(u, e), f = r(h, e), p = r(u, n), m = r(h, n), x = Gn(d, f) + Gn(p, m);
          Gn(f, d) + Gn(m, p) < x && (c[l] = h, c[l + 1] = u, s.set(u, l + 1), s.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function Fo(t, e, n) {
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
function _m(t, e, n, s) {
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
function Ia(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(R.portEdge, n.nearStart), Math.max(R.portEdge, n.nearEnd)] : [Math.max(R.portEdge, n.farStart), Math.max(R.portEdge, n.farEnd)] : [R.portEdge, R.portEdge];
}
function Pa(t, e) {
  return Math.max(R.portGap, Math.min(R.portCorridorMax, t + e));
}
function Sm(t) {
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
      const [l, u] = Ia(s.node, i), h = Math.max(0, ...a);
      o = Math.max(o, l + u + (c - 1) * Pa(h, h) + (c > 1 ? 0 : 2 * R.portEdge));
    }
    o > s.c + 0.01 && (s.c = Math.ceil(o / 2) * 2, s.anchor = s.c / 2);
  }
}
function zm(t, e, n, s, r, o, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter((k) => c.has(k)));
  for (const w of l) {
    let k = 0;
    w.forEach((v, y) => {
      y > 0 && (k += jt(w[y - 1], v)), v.offset = k, k += v.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const k = w % 2 === 0 ? l : l.slice().reverse();
    for (const v of k)
      v.forEach((y, $) => {
        if (y.kind === "title") return;
        const O = [...s.get(y) ?? [], ...r.get(y) ?? []].filter((F) => c.has(F));
        let _ = y.offset;
        if (O.length > 0) {
          let F = 0, V = 0;
          for (const se of O) {
            const xe = o.get(y)?.get(se) ?? 1;
            F += xe * (se.offset + se.anchor), V += xe;
          }
          _ = F / V - y.anchor;
        }
        const z = v[$ - 1], P = v[$ + 1], G = z ? z.offset + z.c + jt(z, y) : -1 / 0, K = P ? P.offset - y.c - jt(y, P) : 1 / 0;
        y.offset = Math.min(Math.max(_, G), Math.max(G, K));
      });
  }
  const u = l.find((w) => w.some((k) => k.kind === "title")), h = u?.find((w) => w.kind === "title");
  if (u && h) {
    const w = t.members.filter((y) => y.kind !== "hold" && y.kind !== "title");
    h.offset = w.length > 0 ? Math.min(...w.map((y) => y.offset)) : 0;
    let k = h.offset + h.c, v = h;
    for (const y of u)
      y === h || y.kind === "hold" || (y.offset = Math.max(y.offset, k + jt(v, y)), k = y.offset + y.c, v = y);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const w of t.members)
    w.kind !== "hold" && (d = Math.min(d, w.offset), f = Math.max(f, w.offset + w.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = R.groupPad + (i ? R.groupHeader : 0);
  let m = f - d;
  const x = i ? R.groupHeader : a;
  let b = 0;
  m < x && (b = (x - m) / 2, m = x);
  for (const w of t.members) w.offset = w.kind === "hold" ? p + b : w.offset - d + p + b;
  t.size = p + m + R.groupPad;
}
function Em(t, e, n, s, r) {
  const o = [], i = /* @__PURE__ */ new Map();
  for (const b of e.values()) {
    const w = { kind: "block", block: b, top: 0 };
    o.push(w);
    for (const k of b.members) i.set(k, w);
  }
  for (const b of t)
    for (const w of b) {
      if (i.has(w)) continue;
      const k = { kind: "el", el: w, top: 0 };
      o.push(k), i.set(w, k);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const b of o)
    c.set(b, /* @__PURE__ */ new Map()), l.set(b, /* @__PURE__ */ new Map());
  for (const b of t)
    for (let w = 0; w + 1 < b.length; w++) {
      const k = b[w], v = b[w + 1], y = i.get(k), $ = i.get(v);
      if (y === $) continue;
      const O = y.kind === "block" || $.kind === "block" ? R.blockGap : jt(k, v), _ = l.get(y)?.get($) ?? -1 / 0;
      O > _ && (l.get(y)?.set($, O), c.get($)?.set(y, O));
    }
  const u = new Map(o.map((b) => [b, c.get(b)?.size ?? 0])), h = o.filter((b) => u.get(b) === 0), d = [];
  for (; h.length > 0; ) {
    const b = h.shift();
    d.push(b);
    for (const w of l.get(b)?.keys() ?? []) {
      const k = (u.get(w) ?? 0) - 1;
      u.set(w, k), k === 0 && h.push(w);
    }
  }
  if (d.length < o.length) {
    const b = new Set(d);
    for (const w of o) b.has(w) || d.push(w);
  }
  for (const b of d) {
    let w = 0;
    for (const [k, v] of c.get(b) ?? []) w = Math.max(w, k.top + a(k) + v);
    b.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, w] of i) f.set(b, w.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of o) {
    const w = [], k = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of k)
      for (const y of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const $ = i.get(y);
        !$ || $ === b || w.push({ own: f.get(v) ?? 0, other: $, otherRel: f.get(y) ?? 0, w: r.get(v)?.get(y) ?? 1 });
      }
    p.set(b, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of o) m.set(b, { preds: [...c.get(b) ?? []], succs: [...l.get(b) ?? []] });
  const x = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const w = b % 2 === 0 ? d : x;
    let k = 0;
    for (const v of w) {
      const y = p.get(v) ?? [];
      if (y.length === 0) continue;
      let $ = 0, O = 0;
      for (const F of y)
        $ += F.w * (F.other.top + F.otherRel - F.own), O += F.w;
      const _ = $ / O;
      let z = -1 / 0, P = 1 / 0;
      const G = m.get(v);
      for (const [F, V] of G?.preds ?? []) z = Math.max(z, F.top + a(F) + V);
      for (const [F, V] of G?.succs ?? []) P = Math.min(P, F.top - a(v) - V);
      z > P && (P = z);
      const K = Math.min(Math.max(_, z), P);
      k = Math.max(k, Math.abs(K - v.top)), v.top = K;
    }
    if (k < 0.05 && b > 4) break;
  }
  for (const b of o)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function Om(t, e, n, s, r) {
  const o = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top + h.size + R.blockGap : r(l) + l.c + jt(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top - R.blockGap : r(l) - jt(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), f = h[d - 1], p = h[d + 1], m = r(l) + u;
    if (f && o(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const x = l.group !== null ? s.get(l.group) : void 0;
    if (x) {
      const b = l.offset + u;
      if (b < R.groupPad - 0.01 || b + l.c > x.size - R.groupPad + 0.01) return !1;
      l.offset = b;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? r(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : r(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = r(d) + d.anchor, p = [c(u.elements[h - 1]) - f, c(u.elements[h + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < R.straightReach).sort((m, x) => Math.abs(m) - Math.abs(x));
        for (const m of p) if (a(d, m)) break;
      }
}
function Tm(t, e) {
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
      c.sort((O, _) => O.other - _.other || O.key.localeCompare(_.key));
      const l = e(o), [u, h] = Ia(o.node, a), d = o.node?.span?.(a, o.c), f = l + (d ? d[0] : u), p = l + (d ? d[1] : o.c - h), m = Math.min(Math.max(f, l + (o.node?.attach?.centre(o.c) ?? o.c / 2)), Math.max(f, p)), x = c.length;
      if (x === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const b = [];
      for (let O = 0; O + 1 < x; O++) b.push(Math.max(R.portSpread, Pa(c[O].corridor, c[O + 1].corridor)));
      const w = b.reduce((O, _) => O + _, 0), k = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, v = w * k;
      let y = m - v / 2;
      y < f && (y = f), y + v > p && (y = Math.max(f, p - v));
      let $ = y;
      c.forEach((O, _) => {
        n.set(O.key, $), $ += (b[_] ?? 0) * k;
      });
    }
  return n;
}
function Wo(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const Bn = 0.5523;
function es(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const r = t[s], o = t[s + 1];
    if (!o) {
      Math.hypot(r.m - n.m, r.c - n.c) > 0.01 && e.push(Wo(n, r));
      break;
    }
    const i = t[s - 1], a = Math.hypot(r.m - i.m, r.c - i.c), c = Math.hypot(o.m - r.m, o.c - r.c), l = Math.min(R.corner, a / 2, c / 2), u = { m: (r.m - i.m) / (a || 1), c: (r.c - i.c) / (a || 1) }, h = { m: (o.m - r.m) / (c || 1), c: (o.c - r.c) / (c || 1) }, d = { m: r.m - u.m * l, c: r.c - u.c * l }, f = { m: r.m + h.m * l, c: r.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Wo(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * Bn, c: d.c + u.c * l * Bn }, { m: f.m - h.m * l * Bn, c: f.c - h.c * l * Bn }, f]), n = f;
  }
  return e;
}
function or(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function Am(t) {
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
function ir(t, e, n) {
  const s = t.direction === "right", r = new Set(t.nodes.map((M) => M.id)), i = t.edges.filter((M) => r.has(M.from) && r.has(M.to) && M.from !== M.to).map((M) => {
    const W = e.reversed.has(M.id), q = W ? M.to : M.from, J = W ? M.from : M.to;
    return { edge: M, u: q, v: J, reversed: W, bu: or(n, e.rank.get(q) ?? 0), bv: or(n, e.rank.get(J) ?? 0) };
  }), a = i.filter((M) => M.bu !== M.bv), c = (M) => M.bv === M.bu + 1, l = [];
  n.bands.forEach(([M, W], q) => {
    const J = a.some((j) => j.bv === q) ? 1 : 0, g = { right: s, flip: n.bands.length > 1 && q % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, I = /* @__PURE__ */ new Set();
    for (const j of t.nodes) {
      const Z = e.rank.get(j.id) ?? 0;
      Z < M || Z > W || (I.add(j.id), g.nodes.push({ node: j, layer: 2 * (Z - M + J) }));
    }
    const N = new Set(t.nodes.filter((j) => I.has(j.id) && j.group !== null).map((j) => j.group));
    g.groups = t.groups.filter((j) => N.has(j.id) || q === 0 && !t.nodes.some((Z) => Z.group === j.id));
    const C = 2 * (W - M + J + 1), L = (j) => 2 * ((e.rank.get(j) ?? 0) - M + J);
    for (const j of i)
      if (j.bu === q && j.bv === q) g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: `n:${j.v}`, labelled: !0 });
      else if (j.bu === q) {
        const Z = `x:${j.edge.id}`, Q = c(j);
        g.anchors.push({ key: Z, layer: Q ? L(j.u) + 2 : C, corridor: j.edge.corridor, ...Q ? { pin: "last" } : {} }), g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: Z, labelled: !0 });
      } else if (j.bv === q) {
        const Z = `e:${j.edge.id}`, Q = c(j);
        g.anchors.push({ key: Z, layer: Q ? L(j.v) - 2 : 0, corridor: j.edge.corridor, ...Q ? { pin: "first" } : {} }), g.edges.push({ edge: j.edge, from: Z, to: `n:${j.v}`, labelled: !1 });
      }
    l.push(ym(g));
  });
  const u = n.bands.length > 1;
  for (let M = 1; M < l.length; M += 2) u && (l[M] = Am(l[M]));
  const h = (M) => M % 2 === 0 ? "high" : "low", d = (M) => M % 2 === 0 ? "low" : "high", f = (M) => h(M.bu) === d(M.bv) && !c(M), p = Math.min(R.gutterLaneMax, Math.max(R.laneGap, ...a.map((M) => R.corridorShare * M.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const M of a) {
    if (f(M)) continue;
    const W = M.bv - 1;
    m.set(W, [...m.get(W) ?? [], M]);
  }
  const x = Math.max(0, ...l.map((M) => M.extent.m1 - M.extent.m0)), b = [];
  let w = 0;
  l.forEach((M, W) => {
    const q = W % 2 === 1 && u ? x - M.extent.m1 : -M.extent.m0;
    b.push({ dm: q, dc: w - M.extent.c0 });
    const J = m.get(W)?.length ?? 0;
    w += M.extent.c1 - M.extent.c0 + 2 * R.gutterPad + Math.max(0, J - 1) * p;
  });
  const k = (M, W) => ({ m: W.m + (b[M]?.dm ?? 0), c: W.c + (b[M]?.dc ?? 0) }), v = (M, W) => ({ ...W, m: W.m + (b[M]?.dm ?? 0), c: W.c + (b[M]?.dc ?? 0) }), y = (M) => {
    const W = l[M.bu]?.chains.get(M.edge.id);
    return W ? k(M.bu, W.last) : { m: 0, c: 0 };
  }, $ = (M) => {
    const W = l[M.bv]?.chains.get(M.edge.id);
    return W ? k(M.bv, W.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const M of ["high", "low"]) {
    const W = a.filter((J) => !c(J) && (h(J.bu) === M || d(J.bv) === M)), q = (J) => f(J) ? Math.abs($(J).c - y(J).c) : 1 / 0;
    W.sort((J, g) => q(J) - q(g) || y(J).c - y(g).c || J.edge.id.localeCompare(g.edge.id)), W.forEach((J, g) => O.set(`${M}|${J.edge.id}`, M === "high" ? x + R.lanePad + g * R.laneGap : -20 - g * R.laneGap));
  }
  const _ = /* @__PURE__ */ new Map();
  for (const [M, W] of m) {
    const q = (N) => c(N) ? Math.abs($(N).m - y(N).m) : 1e9 + y(N).c, J = W.slice().sort((N, C) => q(C) - q(N) || N.edge.id.localeCompare(C.edge.id)), g = l[M], I = (b[M]?.dc ?? 0) + (g?.extent.c1 ?? 0) + R.gutterPad;
    J.forEach((N, C) => _.set(N, I + (J.length - 1 - C) * p));
  }
  const z = (M) => s ? { x: M.m, y: M.c } : { x: M.c, y: M.m }, P = (M) => s ? { x: M.m, y: M.c, width: M.mw, height: M.cw } : { x: M.c, y: M.m, width: M.cw, height: M.mw }, G = /* @__PURE__ */ new Map(), K = /* @__PURE__ */ new Map(), F = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map();
  l.forEach((M, W) => {
    for (const [q, J] of M.nodes) {
      const g = v(W, J);
      G.set(q, P(g));
      const I = e.rank.get(q) ?? 0, N = V.get(I);
      V.set(I, N ? { m0: Math.min(N.m0, g.m), m1: Math.max(N.m1, g.m + g.mw), c0: Math.min(N.c0, g.c), c1: Math.max(N.c1, g.c + g.cw) } : { m0: g.m, m1: g.m + g.mw, c0: g.c, c1: g.c + g.cw });
    }
    for (const [q, J] of M.groups) {
      const g = P(v(W, J));
      K.has(q) || K.set(q, g), F.set(q, [...F.get(q) ?? [], g]);
    }
  });
  const se = (M, W) => W.map((q) => k(M, q)), xe = /* @__PURE__ */ new Map();
  for (const M of i) {
    const W = l[M.bu]?.chains.get(M.edge.id);
    if (!W) continue;
    let q = W.cubics.map((Z) => se(M.bu, Z)), J = k(M.bu, W.mid);
    const g = W.label ? v(M.bu, W.label) : null, I = W.labelAside ? v(M.bu, W.labelAside) : null;
    if (M.bu !== M.bv) {
      const Z = l[M.bv]?.chains.get(M.edge.id);
      if (!Z) continue;
      const Q = k(M.bu, W.last), te = k(M.bv, Z.first), pe = O.get(`${h(M.bu)}|${M.edge.id}`) ?? x;
      if (c(M)) {
        const $e = _.get(M) ?? (Q.c + te.c) / 2;
        q.push(...es(Qn([Q, { m: Q.m, c: $e }, { m: te.m, c: $e }, te]))), W.label || (J = { m: (Q.m + te.m) / 2, c: $e });
      } else if (f(M))
        q.push(...es(Qn([Q, { m: pe, c: Q.c }, { m: pe, c: te.c }, te]))), W.label || (J = { m: pe, c: (Q.c + te.c) / 2 });
      else {
        const $e = O.get(`${d(M.bv)}|${M.edge.id}`) ?? 0, Le = _.get(M) ?? Q.c;
        q.push(...es(Qn([Q, { m: pe, c: Q.c }, { m: pe, c: Le }, { m: $e, c: Le }, { m: $e, c: te.c }, te]))), W.label || (J = { m: pe, c: (Q.c + Le) / 2 });
      }
      q.push(...Z.cubics.map(($e) => se(M.bv, $e)));
    }
    if (M.reversed && (q = q.slice().reverse().map((Z) => [Z[3], Z[2], Z[1], Z[0]])), q.length === 0) continue;
    const N = q.map((Z) => Z.map(z)), C = N[N.length - 1];
    let L = { x: C[3].x - C[2].x, y: C[3].y - C[2].y };
    Math.hypot(L.x, L.y) < 0.01 && (L = { x: C[3].x - C[0].x, y: C[3].y - C[0].y });
    const j = Math.hypot(L.x, L.y) || 1;
    xe.set(M.edge.id, {
      id: M.edge.id,
      segments: N,
      mid: z(J),
      axis: s ? "horizontal" : "vertical",
      label: g ? P(g) : null,
      labelAside: I ? P(I) : null,
      start: N[0][0],
      end: C[3],
      endDirection: { x: L.x / j, y: L.y / j }
    });
  }
  let ce = 1 / 0, ae = 1 / 0, ee = -1 / 0, ie = -1 / 0;
  const ke = (M) => {
    ce = Math.min(ce, M.x), ae = Math.min(ae, M.y), ee = Math.max(ee, M.x + M.width), ie = Math.max(ie, M.y + M.height);
  };
  for (const M of G.values()) ke(M);
  for (const M of F.values()) for (const W of M) ke(W);
  for (const M of xe.values()) {
    M.label && ke(M.label), M.labelAside && ke(M.labelAside);
    for (const W of M.segments) for (const q of W) ke({ x: q.x, y: q.y, width: 0, height: 0 });
  }
  ce === 1 / 0 && (ce = 0, ae = 0, ee = 0, ie = 0);
  const he = R.margin - ce, at = R.margin - ae, ne = (M) => ({ x: M.x + he, y: M.y + at, width: M.width, height: M.height }), fe = (M) => ({ x: M.x + he, y: M.y + at });
  for (const [M, W] of G) G.set(M, ne(W));
  for (const [M, W] of K) K.set(M, ne(W));
  for (const [M, W] of F) F.set(M, W.map(ne));
  for (const [M, W] of xe)
    xe.set(M, {
      ...W,
      segments: W.segments.map((q) => q.map(fe)),
      mid: fe(W.mid),
      label: W.label ? ne(W.label) : null,
      labelAside: W.labelAside ? ne(W.labelAside) : null,
      start: fe(W.start),
      end: fe(W.end)
    });
  return {
    layout: { direction: t.direction, width: ee - ce + 2 * R.margin, height: ie - ae + 2 * R.margin, nodes: G, groups: K, groupParts: F, edges: xe, bands: n.bands.length },
    rankExtent: V
  };
}
function ar(t, e, n) {
  const s = le.height - 2 * le.pad, r = le.height * n - 2 * le.pad;
  return Math.min(le.maxScale, r / Math.max(1, t), s / Math.max(1, e));
}
function Im(t, e) {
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
          if (s.has(d + 1) && e(l, d) >= R.foldUnitShare * a) {
            h = d;
            break;
          }
      }
      c.push([l, h]), l = h + 1;
    }
    if (c.length < 2 || c.length > R.foldMax) continue;
    const u = c.map((h) => h.join("-")).join(",");
    o.has(u) || (o.add(u), i.push({ bands: c }));
  }
  return i;
}
function Pm(t, e, n, s) {
  const r = n.direction === "right", o = n.aspect ?? 1, i = (v, y) => {
    let $ = 1 / 0, O = -1 / 0, _ = 1 / 0, z = -1 / 0;
    for (let P = v; P <= y; P++) {
      const G = t.rankExtent.get(P);
      G && ($ = Math.min($, G.m0), O = Math.max(O, G.m1), _ = Math.min(_, G.c0), z = Math.max(z, G.c1));
    }
    return $ === 1 / 0 ? { main: 0, cross: 0 } : { main: O - $, cross: z - _ };
  }, a = t.layout, c = r ? a.width : a.height, l = r ? a.height : a.width, u = i(0, e.maxRank), h = Math.max(0, c - u.main), d = Math.max(0, l - u.cross), f = (v, y) => r ? ar(v, y, o) : ar(y, v, o), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), x = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(c, l), w = [], k = (v, y) => {
    if (!y) return !0;
    const $ = R.foldTie;
    return v.zoom > y.zoom * $ ? !0 : y.zoom > v.zoom * $ ? !1 : v.wraps !== y.wraps ? v.wraps < y.wraps : v.inner !== y.inner ? v.inner < y.inner : v.plan.bands.length < y.plan.bands.length;
  };
  for (const v of Im(e, (y, $) => i(y, $).main)) {
    let y = 0, $ = 0;
    for (const [G, K] of v.bands) {
      const F = i(G, K);
      y = Math.max(y, F.main), $ += F.cross + d * R.bandSlack;
    }
    const O = v.bands.length;
    $ += d * (1 - R.bandSlack) + (O - 1) * (2 * R.gutterPad + R.laneGap), y += h + 2 * R.lanePad + 2 * R.laneGap;
    const _ = (G) => or(v, e.rank.get(G) ?? 0);
    let z = 0, P = 0;
    for (const G of x) {
      if (_(G.from) === _(G.to)) continue;
      z++;
      const K = m.get(G.from) ?? null;
      K !== null && K === (m.get(G.to) ?? null) && P++;
    }
    w.push({ plan: v, zoom: f(y, $), wraps: z, inner: P });
  }
  return w.sort((v, y) => k(v, y) ? -1 : k(y, v) ? 1 : 0), w.filter((v) => v.zoom > b * R.foldEstimateSlack).slice(0, R.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function Rm(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((r, o) => {
      o === 0 && s.push({ x: r[0].x, y: r[0].y }), s.push({ x: r[3].x, y: r[3].y });
    }), e.push(s);
  }
  return e;
}
function Cm(t, e, n, s) {
  const r = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(r) < 1e-9) return !1;
  const o = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / r, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / r;
  return o > 1e-6 && o < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function jm(t) {
  const e = Rm(t);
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
        const x = f[m - 1], b = f[m], w = Math.min(x.x, b.x), k = Math.max(x.x, b.x), v = Math.min(x.y, b.y), y = Math.max(x.y, b.y);
        for (let $ = 1; $ < p.length; $++) {
          const O = p[$ - 1], _ = p[$];
          Math.max(O.x, _.x) < w || Math.min(O.x, _.x) > k || Math.max(O.y, _.y) < v || Math.min(O.y, _.y) > y || Cm(x, b, O, _) && i++;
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
      c += Math.max(0, u.width * u.height - R.frameFill * h);
    }
  return { length: n / R.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (R.lineUnit * R.lineUnit) };
}
function Nm(t) {
  return t.length + R.scoreLong * t.long + R.scoreCrossing * t.crossings + R.scoreSplit * t.split + R.scoreEmptyFrame * t.emptyFrame;
}
function Zm(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? R.readableDefault, s = (c) => ar(c.width, c.height, e), r = t.nodes.length > R.foldTryNodes, o = t.groups.length === 0 ? ["global"] : r ? ["units"] : ["global", "units"], i = [], a = (c, l, u) => {
    const h = jm(c);
    i.push({ layout: c, mode: l, bands: u, zoom: s(c), quality: h, score: Nm(h) });
  };
  for (const c of o) {
    const l = Aa(t, c), u = ir(t, l, { bands: [[0, l.maxRank]] });
    if (a(u.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const h = s(u.layout), d = Pm(u, l, t), f = t.nodes.length <= R.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      h >= n && p.zoom < h / R.textMuchSmaller || a(ir(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function Lm(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), r = n.filter((a) => a.zoom >= s * R.textMuchSmaller), o = Math.min(...r.map((a) => a.score));
    return r.filter((a) => a.score <= o * R.scoreTie + R.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, r) => Math.abs(s.zoom - r.zoom) <= Math.max(s.zoom, r.zoom) * (1 - 1 / R.foldTieClose) ? s.score - r.score : r.zoom - s.zoom)[0];
}
function Dm(t) {
  if (t.aspect === void 0) {
    const s = Aa(t);
    return ir(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? R.readableDefault, n = Zm(t);
  return (Lm(n, e) ?? n[0]).layout;
}
function Fm(t) {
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
}, Mt = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function ps(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set(), o = s?.[n];
  typeof o == "string" && r.add(o);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && r.add(a);
  }
  return [...r];
}
function Wm(t, e) {
  const n = ps(t, e, "sublabel");
  return n.length > 0 && n.every(am) ? H.sublabelMono : H.sublabel;
}
function Ra(t, e, n) {
  return t * H.label.line + (e > 0 ? de.subGap + e * n.line : 0);
}
function Um(t, e, n) {
  const r = t.get(e)?.kind ?? "generic", o = Fm(r), i = Wm(t, e), a = ps(t, e, "label"), c = ps(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const O of a) {
    const _ = Tt(O, H.label, de.maxText, n);
    u = Math.max(u, _.length), l = Math.max(l, rr(_, H.label, n));
  }
  for (const O of c) {
    const _ = Tt(O, i, de.maxText, n);
    h = Math.max(h, _.length), l = Math.max(l, rr(_, i, n));
  }
  l = Math.ceil(l);
  const d = Ra(u, h, i), f = o !== "person", p = f ? de.glyph + de.glyphGap : 0;
  let m = de.padX, x = de.padX, b = de.padY, w = de.padY;
  o === "cylinder" ? (b = de.capRy * 2 + 7, w = 9) : o === "pipe" ? (m = de.pipeRx * 2 + 6, x = de.pipeRx + 12) : o === "cloud" ? (m = 22, x = 22, b = 15, w = 15) : o === "page" ? x = de.padX + 4 : o === "person" && (b = 8 + de.figure + 6, w = 6, m = 8, x = 8);
  let k = m + p + l + x, v = b + d + w;
  o === "person" ? k = Math.max(k, 76) : k = Math.max(k, de.minWidth), o !== "person" && (v = Math.max(v, de.minHeight + (o === "cylinder" ? 8 : 0))), k = Math.ceil(k / 2) * 2, v = Math.ceil(v / 2) * 2;
  const y = p + l, $ = o === "person" ? (k - l) / 2 : m + (k - m - x - y) / 2;
  return {
    id: e,
    shape: o,
    kind: r,
    width: k,
    height: v,
    glyph: f,
    textX: o === "person" ? k / 2 : $ + p,
    textTop: b,
    textBottom: v - w,
    textWidth: l,
    centred: o === "person",
    subStyle: i
  };
}
function Gm(t, e, n) {
  const s = ps(t, e, "label"), r = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), o = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const u = Tt(l, H.edgeLabel, Mt.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, rr(u, H.edgeLabel, n));
  }
  const c = r ? Mt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * H.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: o ? Mt.statusRoom : 0 };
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
}, ut = {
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
}, Ne = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Jt = 11, Uo = 3, Hn = 6, Ls = { mark: 24, badgeGap: 16, end: 8 }, Go = 13, Ce = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Ca = Math.min(H.label.size, H.edgeLabel.size, H.groupLabel.size, H.packet.size, H.frameTitle.size, H.stubName.size), Bm = le.minText / Ca, Bo = 1.25, cr = 16 / 9;
function Ho(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / cr) / Math.log(Bo));
  return cr * Bo ** Math.max(-8, Math.min(8, e));
}
const En = H.stubName;
function Pr(t, e, n) {
  const s = e === "error" ? Ce.errorRoom : 0;
  return t === null ? (e === "event" ? Ce.eventDot : Ce.dotWidth) + s : Math.ceil(n.width(t, H.packet)) + Ce.pad + s;
}
function Hm(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const r of s.send ?? []) {
      const o = Pr(r.label ?? null, r.tone, e);
      for (let i = 0; i + 1 < r.path.length; i++)
        for (const a of t.edgesJoining(r.path[i] ?? "", r.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, u = (c ? o : Ce.height) + 2 * Ce.clear + Ce.travel;
          n.set(a, { across: Math.max(l.across, Ce.height / 2 + Ce.clear), along: Math.max(l.along, o / 2 + Ce.clear), run: Math.max(l.run, u) });
        }
    }
  return n;
}
function Vn(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Vm(t, e) {
  const n = e - 2 * Ne.side, s = Math.max(2, Math.round(n / Ne.bumpWidth)), r = n / s;
  if (t < Ne.side || t > e - Ne.side) return Ne.base;
  const o = Math.min(s - 1, Math.floor((t - Ne.side) / r)), i = Ne.side + (o + 0.5) * r, a = r * Ne.bumpRadius, c = Ne.base + Math.sqrt(Math.max(0, a * a - (r / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function Vo(t, e) {
  const n = e - Ne.base, s = n * Ne.lobe, r = (e + Ne.base) / 2, o = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - r;
  return Math.abs(i) >= s ? Ne.side : Math.max(0, Ne.side + o - Math.sqrt(s * s - i * i));
}
function Jm(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, r) => Vn(s - r / 2, r / 2, de.capRy), far: (s, r) => Vn(s - r / 2, r / 2, de.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, r) => Vn(s - r / 2, r / 2, de.pipeRx), far: (s, r) => Vn(s - r / 2, r / 2, de.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Pe.headCy - Pe.headR - 1, far: () => 2, centre: (r) => r / 2 };
      const s = (r) => r < Pe.shoulderTop ? n / 2 - Pe.headR - 1 : r <= Pe.shoulderBottom ? n / 2 - Pe.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Pe.shoulderTop + Pe.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, r) => Math.max(0, Vo(s, r) - 1), far: (s, r) => Math.max(0, Vo(s, r) - 1), centre: (s) => (s + Ne.base) / 2 } : { near: (s) => Math.max(0, Vm(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Km(t, e) {
  const n = t.width;
  return e ? () => [Pe.figureTop + Pe.portInset, Pe.shoulderBottom - Pe.portInset] : (s, r) => s === "near" ? [r / 2 - Pe.shoulderHalf + Pe.portInset, r / 2 + Pe.shoulderHalf - Pe.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function ja(t, e, n) {
  let s = 0;
  const r = /* @__PURE__ */ new Set();
  for (const o of t.scene.steps) {
    const i = o.set?.[e]?.badge;
    typeof i == "string" && r.add(i);
  }
  for (const o of r) s = Math.max(s, dn(o, n));
  return s;
}
function Xm(t, e, n, s) {
  const r = ja(t, e.id, s), o = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Jt, nearEnd: Jt, farStart: r > 0 ? Go : Hn, farEnd: o ? Jt : Hn } : { nearStart: Jt + Uo, nearEnd: r > 0 ? Math.max(Go, r - zn.overhang + Uo) : Hn, farStart: Jt, farEnd: o ? Jt : Hn };
}
function Ym(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let o = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && r.add(l.label), typeof l?.badge == "string" && (o = Math.max(o, dn(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of r) a = Math.max(a, n.width(c, H.groupLabel));
  return Math.ceil(a + (i ? Ls.mark : 0) + (o > 0 ? o + Ls.badgeGap : 0) + Ls.end);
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
function qm(t, e, n, s) {
  let r = 0;
  for (const o of Na(t, e)) r = Math.max(r, n.width(o, s));
  return Math.ceil(r);
}
const ms = " › ";
function Qm(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, r) => s[1] - r[1]), n[0][0];
}
function eg(t, e, n) {
  const s = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, Um(t, a.id, e)), a.type === "edge") {
      const c = Gm(t, a.id, e);
      c && r.set(a.id, c);
    }
  const o = Hm(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", u = {
      direction: c.direction,
      aspect: n,
      readable: Bm,
      nodes: c.nodes.map((h) => {
        const d = s.get(h), f = t.get(h)?.group ?? null, p = { id: h, width: d?.width ?? de.minWidth, height: d?.height ?? de.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = Jm(d, l), x = d.shape === "person" ? Km(d, l) : void 0;
        return { ...p, reserve: Xm(t, d, l, e), ...m ? { attach: m } : {}, ...x ? { span: x } : {} };
      }),
      edges: c.edges.map((h) => t.get(h)).filter((h) => h !== void 0 && h.ends !== null).map((h) => {
        const d = r.get(h.id), f = o.get(h.id);
        return {
          id: h.id,
          from: h.ends?.[0] ?? "",
          to: h.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: Mt.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((h) => ({ id: h, labelWidth: Ym(t, h, e) }))
    };
    i.set(a, u);
  }
  return { nodes: s, edgeLabels: r, inputs: i };
}
function Za(t, e, n) {
  const { nodes: s, edgeLabels: r, inputs: o } = eg(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, x] of o) i.set(m, Dm(x));
  const a = i.get(Rt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, x, b, w, k) => {
    c.set(m, { key: m, owner: x, layout: b, x: w, y: k });
    for (const [v, y] of b.nodes) l.set(v, { x: y.x + w, y: y.y + k, width: y.width, height: y.height });
    for (const [v, y] of b.groupParts) {
      const $ = y.map((O) => ({ x: O.x + w, y: O.y + k, width: O.width, height: O.height }));
      d.set(v, $), l.set(v, nn($));
    }
  };
  f(Rt(null), null, a, 0, 0);
  const p = (m) => {
    const x = c.get(Rt(m)), b = t.level(m);
    if (!(!x || !b))
      for (const w of b.nodes) {
        const k = i.get(Rt(w)), v = x.layout.nodes.get(w), y = s.get(w);
        if (!k || !v || !y) continue;
        const $ = { x: v.x + x.x, y: v.y + x.y, width: v.width, height: v.height }, _ = t.ancestors(w).map((ne) => t.get(ne)?.label ?? ne).join(ms), z = Math.max(1, ...Na(t, w).map((ne) => Tt(ne, H.label, y.textWidth, e).length)), P = Oe.title + (z - 1) * H.frameTitle.line, G = H.frameTitle.size / H.label.size, K = (_ ? e.width(_ + ms, H.frameTitle) : 0) + y.textWidth * G, F = Oe.padX + Oe.statusGap + Oe.textGap + K + Oe.markGap + Oe.markRoom + ja(t, w, e) + Oe.badgeInset + Oe.endRoom, V = [];
        for (const ne of b.edges) {
          const fe = t.get(ne), M = x.layout.edges.get(ne);
          if (!fe?.ends || !M || fe.ends[0] !== w && fe.ends[1] !== w) continue;
          const W = fe.ends[1] === w, q = W ? fe.ends[0] : fe.ends[1], J = W ? M.end : M.start, g = x.layout.nodes.get(q), I = Qm(J, v), N = I === "left" || I === "right" ? (g ? g.y + g.height / 2 : J.y) * 1e3 + J.y : (g ? g.x + g.width / 2 : J.x) * 1e3 + J.x;
          V.push({ edge: ne, other: q, side: I, incoming: W, order: N, label: r.get(ne), nameWidth: qm(t, q, e, En) });
        }
        const se = /* @__PURE__ */ new Map();
        for (const ne of V) se.set(ne.side, [...se.get(ne.side) ?? [], ne]);
        for (const ne of se.values()) ne.sort((fe, M) => fe.order - M.order || fe.edge.localeCompare(M.edge));
        const xe = (ne, fe) => fe === "left" || fe === "right" ? Math.max(ut.pitchSide, (ne.label?.height ?? 0) + Mt.labelGap + En.line + ut.pitchPad) : Math.max(ne.nameWidth, 2 * ((ne.label?.width ?? 0) + Mt.labelGap)) + ut.pitchEnd, ce = (ne) => (se.get(ne) ?? []).reduce((fe, M) => fe + xe(M, ne), 0) + 2 * ut.margin, ae = Math.max(k.width, F, Oe.minWidth, ce("top"), ce("bottom")), ee = P + Math.max(k.height, ce("left"), ce("right")), ie = { x: $.x + $.width / 2 - ae / 2, y: $.y + $.height / 2 - ee / 2, width: ae, height: ee }, ke = ie.x + (ae - k.width) / 2, he = ie.y + P + (ee - P - k.height) / 2, at = [ie];
        for (const [ne, fe] of se) {
          const M = ne === "left" || ne === "right", W = fe.reduce((J, g) => J + xe(g, ne), 0);
          let q = M ? ie.y + P + (ee - P) / 2 - W / 2 : ie.x + ae / 2 - W / 2;
          for (const J of fe) {
            const g = xe(J, ne), I = q + g / 2;
            q += g;
            const N = J.label?.width ?? 0, C = J.label?.height ?? 0, L = Math.max(ut.length, M ? N + ut.labelRoom : C + ut.labelRoom), j = ne === "right" || ne === "bottom" ? 1 : -1, Z = M ? { x: ne === "right" ? ie.x + ae : ie.x, y: I } : { x: I, y: ne === "bottom" ? ie.y + ee : ie.y }, Q = M ? { x: Z.x + j * L, y: I } : { x: I, y: Z.y + j * L }, te = J.incoming ? Q : Z, pe = J.incoming ? Z : Q, $e = { x: (te.x + pe.x) / 2, y: (te.y + pe.y) / 2 }, Le = pe.x - te.x, ct = pe.y - te.y, Ee = Math.hypot(Le, ct) || 1;
            let re = null, Ie = null;
            J.label && (M ? (re = { x: $e.x - N / 2, y: $e.y - Mt.labelGap - C, width: N, height: C }, Ie = { ...re, y: re.y - J.label.statusRoom }) : (re = { x: $e.x + Mt.labelGap, y: $e.y - C / 2, width: N, height: C }, Ie = { ...re, x: re.x + J.label.statusRoom }));
            const Pt = {
              segments: [[te, { x: te.x + Le / 3, y: te.y + ct / 3 }, { x: te.x + 2 * Le / 3, y: te.y + 2 * ct / 3 }, pe]],
              mid: $e,
              axis: M ? "horizontal" : "vertical",
              label: re,
              labelAside: Ie,
              start: te,
              end: pe,
              endDirection: { x: Le / Ee, y: ct / Ee }
            }, yt = En.line;
            let lt, We;
            if (M) {
              const Ht = Q.x + j * ut.nameGap;
              lt = { x: Ht, y: I - yt / 2, anchor: ne === "right" ? "start" : "end" }, We = { x: ne === "right" ? Ht : Ht - J.nameWidth, y: I - yt / 2, width: J.nameWidth, height: yt };
            } else {
              const Ht = ne === "bottom" ? Q.y + ut.nameGap : Q.y - ut.nameGap - yt;
              lt = { x: I, y: Ht, anchor: "middle" }, We = { x: I - J.nameWidth / 2, y: Ht, width: J.nameWidth, height: yt };
            }
            const pn = nn([
              { x: Math.min(te.x, pe.x), y: Math.min(te.y, pe.y), width: Math.abs(Le), height: Math.abs(ct) },
              We,
              ...Ie ? [Ie] : [],
              ...re ? [re] : []
            ]);
            at.push(pn);
            const uc = { edge: J.edge, owner: w, other: J.other, side: ne, route: Pt, name: lt, nameRect: We, bounds: pn };
            let Cn = h.get(J.edge);
            Cn || (Cn = /* @__PURE__ */ new Map(), h.set(J.edge, Cn)), Cn.set(w, uc);
          }
        }
        u.set(w, { id: w, rect: ie, title: P, prefix: _, bounds: nn(at) }), f(Rt(w), w, k, ke, he), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: r, rects: l, frames: u, parts: d, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const tt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, La = 9, Jo = 12, Da = 9, Ko = { probe: 6 }, _t = { node: 6, label: 3, glyph: Da }, Xo = { node: 10, edge: 6 };
function tg(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const r = de.capRy;
      return {
        body: `M0 ${S(r)}A${S(e / 2)} ${S(r)} 0 0 1 ${S(e)} ${S(r)}V${S(n - r)}A${S(e / 2)} ${S(r)} 0 0 1 0 ${S(n - r)}Z`,
        detail: `M0 ${S(r)}A${S(e / 2)} ${S(r)} 0 0 0 ${S(e)} ${S(r)}`,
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
        body: `M${S(r)} 0H${S(e - r)}A${S(r)} ${S(n / 2)} 0 0 1 ${S(e - r)} ${S(n)}H${S(r)}A${S(r)} ${S(n / 2)} 0 0 1 ${S(r)} 0Z`,
        detail: `M${S(e - r)} 0A${S(r)} ${S(n / 2)} 0 0 0 ${S(e - r)} ${S(n)}`,
        status: { x: r * 0.7, y: 3 },
        mark: { x: r * 0.7, y: n - 3 },
        badge: { x: e - r * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - r * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const r = Pe, o = e / 2, i = `M${S(o + r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${S(o - r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${S(o + r.headR)} ${r.headCy}Z`, a = S(o - r.shoulderHalf), c = S(o + r.shoulderHalf), l = `M${a} ${r.shoulderBottom}V${r.curveY}C${a} ${r.curveCtrlY} ${S(o - r.curveCtrlX)} ${r.shoulderTop} ${S(o)} ${r.shoulderTop}C${S(o + r.curveCtrlX)} ${r.shoulderTop} ${c} ${r.curveCtrlY} ${c} ${r.curveY}V${r.shoulderBottom}Z`;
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
      const r = Ne, o = (n - r.base) * r.lobe, i = e - 2 * r.side, a = Math.max(2, Math.round(i / r.bumpWidth)), c = i / a;
      let l = `M${S(r.side)} ${S(n)}H${S(e - r.side)}A${S(o)} ${S(o)} 0 0 0 ${S(e - r.side)} ${S(r.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - r.side - (u + 1) * c;
        l += `A${S(c * r.bumpRadius)} ${S(c * r.bumpRadius)} 0 0 0 ${S(h)} ${S(r.base)}`;
      }
      return l += `A${S(o)} ${S(o)} 0 0 0 ${S(r.side)} ${S(n)}Z`, {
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
        body: `M0 4A4 4 0 0 1 4 0H${S(e - r)}L${S(e)} ${S(r)}V${S(n - 4)}A4 4 0 0 1 ${S(e - 4)} ${S(n)}H4A4 4 0 0 1 0 ${S(n - 4)}Z`,
        detail: `M${S(e - r)} 0V${S(r)}H${S(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - r, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: Qe(0, 0, e, n, La), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function ng(t, e) {
  const n = t.ring, s = n.x + n.width / 2, r = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${S(s)} ${S(r)}) scale(${S(o)} ${S(i)}) translate(${S(-s)} ${S(-r)})` };
}
class sg {
  constructor(e, n, s, r, o, i, a, c) {
    this.id = s, this.rect = r, this.box = o, this.env = i, this.frame = a, this.paths = tg(o, r.width, r.height), this.dx = (r.width - o.width) / 2, this.dy = o.shape === "person" ? 0 : (r.height - o.height) / 2, this.local = a ? { x: a.rect.x - r.x, y: a.rect.y - r.y, width: a.rect.width, height: a.rect.height } : null, this.root = T(e, "g", { class: `rv-node rv-kind-${o.kind}`, "data-id": s, transform: ht(r.x, r.y) }, n);
    const l = T(e, "g", {}, this.root);
    this.rings = new fn(e, l), this.fill = T(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = T(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = T(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: T(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? T(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = T(e, "line", { class: "rv-frame-rule" }, this.root)), o.glyph && (this.kind = um(e, o.kind), this.root.appendChild(this.kind)), this.labelGroup = T(e, "g", {}, this.root), this.labels = [0, 1].map(() => new rt(e, this.labelGroup, "rv-label", H.label, i.measure)), a && (this.prefix = new rt(e, this.root, "rv-frame-prefix", H.frameTitle, i.measure)), this.subGroup = T(e, "g", {}, this.root);
    const u = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new rt(e, this.subGroup, u, o.subStyle, i.measure)), a && (this.open = hm(e), this.root.appendChild(this.open), D(this.open, "transform", ht(this.paths.open.x, this.paths.open.y))), this.mark = new Zt(e, this.root, ln, (h, d) => ({ element: An(h, d), dots: [] })), a && (this.openMark = new Zt(e, this.root, ln, (h, d) => ({ element: An(h, d), dots: [] }))), this.status = new Zt(e, this.root, $s, (h, d) => d === "idle" ? null : Oa(h, d)), this.badge = new Ir(e, this.root, i);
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
    return r === void 0 && (r = Tt(e, n ? this.box.subStyle : H.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, r)), r;
  }
  textTop(e, n) {
    const s = Ra(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ae(0, n.x, e), y: Ae(0, n.y, e), width: Ae(this.rect.width, n.width, e), height: Ae(this.rect.height, n.height, e) };
  }
  draw(e, n, s, r) {
    const o = e.visible * Bt(e);
    if (X(this.root, o), o <= 0) return;
    const i = this.local ? Re(n) : 0, a = this.box, c = bt(e.status, "off"), l = bt(e.status, "error"), u = bt(e.mark, "removed"), h = this.morphRect(i), d = Qe(h.x, h.y, h.width, h.height, Ae(La, Oe.radius, i));
    if (this.openFill) {
      D(this.openFill, "d", d);
      for (const ee of this.outlines) ee.open && D(ee.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    X(this.fill, (1 - c) * (1 - f)), this.openFill && X(this.openFill, f), D(this.hatch, "d", i > 0.5 ? d : this.paths.body), X(this.hatch, l), this.detail && X(this.detail, 1 - i), Ue(e.mark).forEach(([ee, ie], ke) => {
      const he = this.outlines[ke];
      if (he) {
        if (he.mark !== ee) {
          he.mark = ee;
          const at = `rv-outline${ee ? ` rv-m-${ee}` : ""}`;
          D(he.closed, "class", at), he.open && D(he.open, "class", at);
        }
        X(he.closed, ie * (he.open ? 1 - f : 1)), he.open && X(he.open, ie * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    Ue(e.label).forEach(([ee, ie], ke) => {
      const he = this.labels[ke];
      he && (he.set(ee, { x: 0, y: 0, anchor: p, width: a.textWidth, line: H.label.line }), he.opacity(ie), he.strike(u), he.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${S(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), x = a.textX + this.dx;
    let b = x, w = m, k = 1;
    const v = H.frameTitle.size / H.label.size, y = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * v, $ = this.local, O = $ ? $.y + Oe.title / 2 : 0, _ = $ ? $.x + Oe.padX + Oe.statusGap + Oe.textGap : 0, z = r ? `${r}${ms}` : "", P = z ? this.env.measure.width(z, H.frameTitle) : 0;
    if ($ && this.frame) {
      const ee = Math.max(1, this.lines(e.label.to, !1)), ie = _ + P + (a.centred ? y / 2 : 0), ke = $.y + (this.frame.title - ee * H.label.line * v) / 2;
      b = Ae(x, ie, i), w = Ae(m, ke, i), k = Ae(1, v, i);
    }
    D(this.labelGroup, "transform", ht(b, w, k)), this.kind && (D(this.kind, "transform", ht(x - de.glyph - de.glyphGap, m + H.label.line / 2 - de.glyph / 2)), X(this.kind, 1 - i));
    const G = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * H.label.line + de.subGap);
    Ue(e.sublabel).forEach(([ee, ie], ke) => {
      const he = this.subs[ke];
      he && (he.set(ee, { x, y: G, anchor: p, width: a.textWidth, line: a.subStyle.line }), he.opacity(ie * (1 - i)));
    });
    const K = Re(2 * i - 1);
    if (this.prefix && $ && (this.prefix.set(z || null, { x: h.x + (_ - $.x), y: h.y + (Oe.title - H.frameTitle.line) / 2, anchor: "start", width: 1e5, line: H.frameTitle.line }), this.prefix.opacity(K)), this.rule && this.frame) {
      const ee = h.y + this.frame.title;
      D(this.rule, "x1", h.x), D(this.rule, "x2", h.x + h.width), D(this.rule, "y1", ee), D(this.rule, "y2", ee), X(this.rule, K);
    }
    const F = this.paths;
    this.open && X(this.open, 1 - i);
    const V = $ ? { x: $.x + Oe.padX + Da - 1, y: O } : F.status;
    this.status.draw(e.status, { x: Ae(F.status.x, V.x, i), y: Ae(F.status.y, V.y, i), scale: 1 }, s);
    const se = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * k, xe = a.centred ? b + se / 2 : b + se, ce = Re(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: F.mark.x, y: F.mark.y, scale: 1 }, 0), X(this.mark.group, Re(1 - 2 * i)), this.openMark.draw(e.mark, { x: xe + Oe.markGap, y: w + H.label.line * k / 2, scale: 1 }, 0), X(this.openMark.group, ce)) : (this.mark.draw(e.mark, { x: F.mark.x, y: F.mark.y, scale: 1 }, 0), X(this.mark.group, 1), this.openMark && X(this.openMark.group, 0));
    const ae = $ ? { x: $.x + $.width - Oe.badgeInset, y: O } : F.badge;
    this.badge.draw(e.badge, { x: Ae(F.badge.x, ae.x, i), y: Ae(F.badge.y, ae.y, i), scale: 1, align: i > 0.5 ? "end" : F.badgeAlign }), this.rings.draw(e.pulses, (ee) => i > 0 ? { d: Qe(h.x - ee, h.y - ee, h.width + 2 * ee, h.height + 2 * ee, Oe.radius + ee) } : ng(F, ee));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = dn(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - _t.glyph, y: this.rect.y + n.y - _t.glyph, width: 2 * _t.glyph, height: 2 * _t.glyph });
    return e;
  }
}
class rg {
  constructor(e, n, s, r, o) {
    this.id = s, this.rects = r, this.root = T(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = r.map((i) => {
      const a = new fn(e, T(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: Jo };
      T(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: T(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new rt(e, this.root, "rv-group-label", H.groupLabel, o.measure));
      return { rect: i, outlines: l, labels: u, rings: a };
    }), this.mark = new Zt(e, this.root, ln, (i, a) => ({ element: An(i, a), dots: [] })), this.badge = new Ir(e, this.root, o);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, tt.padX * 2 + this.titleWidth + 2 * tt.markGap), height: tt.height }));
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
    const n = e.visible * Bt(e);
    if (X(this.root, n), n <= 0) return;
    const s = bt(e.mark, "removed");
    for (const i of this.parts) {
      Ue(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, D(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), X(h.el, l));
      }), Ue(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: i.rect.x + tt.padX, y: i.rect.y + tt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * tt.padX), line: H.groupLabel.line }), h.opacity(l), h.strike(s), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Qe(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, Jo + c) }));
    }
    const r = this.rect, o = r.y + tt.top + H.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: r.x + tt.padX + this.titleWidth + tt.markGap, y: o, scale: tt.markScale }, 0), this.badge.draw(e.badge, { x: r.x + r.width - tt.badgeInset, y: o, scale: 1, align: "end" });
  }
}
class og {
  constructor(e, n, s, r, o, i) {
    this.stub = s, this.line = new Ta(e, n, s.edge, s.route, r, o, i, "rv-edge rv-stub"), this.name = new rt(e, this.line.extra, "rv-stub-name", En, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: En.line });
  }
}
class ig {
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
    this.tone = e, this.label = n, D(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? Ce.errorRoom : 0, r = Ce.height, o = Pr(n, e, this.env.measure);
    this.width = o;
    const i = o / 2, a = Ce.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-r / 2}H${i - l}L${i} 0L${i - l} ${r / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : r / 2;
      c = Qe(-i, -(n === null ? a : r / 2), o, n === null ? 2 * a : r, l);
    }
    if (D(this.shape, "d", c), D(this.halo, "d", c), D(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      D(this.cross, "d", `M${S(l - 2.6)} -2.6L${S(l + 2.6)} 2.6M${S(l + 2.6)} -2.6L${S(l - 2.6)} 2.6`), X(this.cross, 1);
    } else X(this.cross, 0);
  }
}
class ag {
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
class cg {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Ho(n.aspect), this.layout = Za(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-flow" });
    const r = T(s, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, r), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${o})`);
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
    const r = this.env.document, o = new ag(r, this.content, e);
    this.levels.set(e, o);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), u = this.layout.parts.get(c) ?? (l ? [l] : []);
      u.length > 0 && this.groups.set(c, new rg(r, o.groups, c, u, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Ta(r, o.edges, c, bm(l, i.x, i.y), h, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, x] of f) p.set(m, new og(r, o.stubs, x, h, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new sg(r, h ? o.frames : o.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return Ho(e) === this.aspect;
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
    const r = gt(n.lasting);
    if (s.type === "node") {
      if (e === r) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Xe(a, Xo.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (r !== null && Sn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(r)?.stub.bounds;
    const o = this.edges.get(e);
    if (!o) return;
    const i = o.labelRect(n.objects.get(e)?.status);
    return Xe(nn([...o.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), Xo.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = gt(s.lasting);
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
    return r.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: nn(r), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const r = this.state(n.step), o = gt(r.lasting);
    if (s.type === "edge") {
      if (o !== null && Sn(this.model, e, r.lasting)) {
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
    const s = this.state(e), r = gt(s.lasting), o = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c);
      if (c === r && l.frame) {
        o.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      o.push(Xe(l.rect, _t.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && o.push(Xe(h, 2)), o.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && o.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c)?.status;
      if (r !== null && Sn(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(r);
        if (!d) continue;
        const f = d.line.labelRect(u);
        f && o.push(Xe(f, _t.label)), o.push(Xe(d.stub.nameRect, _t.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && o.push(Xe(h, _t.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = Pr(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let f = h.lo; f <= h.hi + 0.01; f += d) {
            const p = h.line.at(h.line.length > 0 ? f / h.line.length : 0).point;
            o.push({ x: p.x - l / 2, y: p.y - Ce.height / 2, width: l, height: Ce.height });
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
    const c = Ce.height;
    for (const u of s) {
      const h = u.edge === null ? void 0 : this.edges.get(u.edge);
      if (!h)
        return this.tracks.set(o, null), null;
      const d = u.forward ? h.geometry.samples : [...h.geometry.samples].reverse(), f = new Sa(d), p = f.length, m = (k, v) => {
        const y = f.at(k / Math.max(1, p)).point, $ = f.at(v / Math.max(1, p)).point, O = Math.hypot($.x - y.x, $.y - y.y) || 1;
        return { x: ($.x - y.x) / O, y: ($.y - y.y) / O };
      }, x = (k) => Math.abs(k.x) * (r / 2) + Math.abs(k.y) * (c / 2) + Ce.clear;
      let b = x(m(0, Math.min(p, Ko.probe))), w = p - x(m(p, Math.max(0, p - Ko.probe)));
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(ms);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, D(this.pattern, "patternTransform", `scale(${S(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
      r !== null && D(o.root, "visibility", (e.open.get(r) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const r of e.packets) {
      const o = this.levels.get(r.level);
      if (!o) continue;
      let i = o.packetViews.get(r.key);
      i || (i = new ig(this.env.document, o.packets, this.env), o.packetViews.set(r.key, i)), i.setup(r.tone, r.label);
      const a = this.trackFor(e.step, r.key, r.hops, i.width), c = a ? this.placePacket(a, r) : null;
      c && (D(i.root, "transform", ht(c.point.x, c.point.y)), X(i.root, c.opacity), s.add(i));
    }
    for (const r of this.levels.values()) for (const o of r.packetViews.values()) s.has(o) || X(o.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class lg {
  constructor(e) {
    this.scene = e, this.model = new Ar(e), this.machine = new _s(this.model.index, e.steps, $a(this.model));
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
    return e < 0 ? Ro(this.model, this.machine, -1, 0, r, !1) : sm(this.model, this.machine, e, n, s, r);
  }
  leaving(e, n, s) {
    return Ro(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new cg(this, e);
  }
}
const _e = {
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
function Fa(t) {
  return Math.max(_e.titleMin, Math.min(_e.titleMax, t * _e.titleShare - _e.titleX));
}
function ug(t, e, n) {
  return Tt(t, H.title, Fa(e), n).length * H.title.line;
}
function Ss(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, ug(r, e, n));
  return s > 0 ? Math.max(0, _e.titleY + s + _e.titleGap - le.pad / 2) : 0;
}
const vn = /* @__PURE__ */ new Map(), hg = 64;
function dg(t) {
  const e = JSON.stringify(t), n = vn.get(e);
  if (n) return n;
  const s = fg(t);
  if (vn.size >= hg) {
    const r = vn.keys().next().value;
    r !== void 0 && vn.delete(r);
  }
  return vn.set(e, s), s;
}
function Yo(t, e, n) {
  const s = le.minText / Ca;
  return {
    width: (t * s + 2 * le.pad) / le.width * Ye.width,
    height: (e * s + 2 * le.pad + n) / le.height * Ye.height
  };
}
function fg(t) {
  const e = new Ar(t), n = Za(e, In, cr), s = Ss(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), le.width, In), r = (d) => Math.max(d.width / Ye.width, d.height / Ye.height);
  let o = Yo(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Yo(f.bounds.width, f.bounds.height, s);
    r(p) > r(o) && (o = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${Te(c)})` : "", h = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: o.width,
    height: o.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${h}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Pn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function pg(t) {
  return Pn({ ...t, id: t.id ?? xp(t.from, t.to), style: t.style ?? "sync" });
}
function mg(t) {
  return Pn({ ...t });
}
function gg(t) {
  const { inside: e, ...n } = t, s = Pn({ ...n });
  return e && (s.inside = Wa(e)), s;
}
function Wa(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(gg),
    edges: (t.edges ?? []).map(pg),
    groups: (t.groups ?? []).map(mg)
  };
}
function bg(t) {
  const { send: e, ...n } = t, s = Pn({ ...n });
  return e && (s.send = e.map((r) => Pn({ ...r, tone: r.tone ?? "request" }))), s;
}
function vg(t) {
  const e = Wa(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(bg)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const yg = [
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
], wg = ["sync", "async", "data"], Ua = ["right", "down"], xg = ["request", "response", "event", "data", "error"], Ga = je({
  id: it.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: Ke,
  to: Ke,
  label: Gt.optional(),
  style: ft(wg).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: hn().optional(),
  ...Ut
}), Ba = je({
  id: it,
  label: Gt,
  hidden: hn().optional(),
  ...Ut
}), Ha = je({
  id: it,
  kind: ft(yg),
  label: Gt,
  sublabel: Er.optional(),
  group: it.optional().describe("Id of a group on the same level"),
  hidden: hn().optional(),
  get inside() {
    return kg.optional();
  },
  ...Ut
}), kg = je({
  direction: ft(Ua).optional(),
  get nodes() {
    return me(Ha).min(1).max(U.nodesPerLevel.hard);
  },
  edges: me(Ga).max(U.edgesPerLevel.hard).optional(),
  groups: me(Ba).max(U.groupsPerLevel.hard).optional()
}), $g = je({
  path: me(Ke).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ze().min(1).max(U.packetLabel.hard).optional(),
  tone: ft(xg).optional(),
  with: cn("previous").optional().describe("Start together with the packet before it")
}), Mg = {
  direction: ft(Ua).optional(),
  nodes: me(Ha).min(1).max(U.nodesPerLevel.hard),
  edges: me(Ga).max(U.edgesPerLevel.hard).optional(),
  groups: me(Ba).max(U.groupsPerLevel.hard).optional()
}, _g = {
  send: me($g).max(U.packetsPerStep.hard).optional(),
  open: Ze().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Sg = ga("flow", Mg, _g), zg = 3, Eg = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${zg * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${H.packet.size}px; font-weight: ${H.packet.weight}; }
`, Og = ya({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Sg,
  css: Eg,
  normalise: vg,
  check: (t, e, n) => {
    nm(t, e, n);
  },
  size: (t) => dg(t),
  engine: (t) => new lg(t)
}), Tg = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function lr(t, e) {
  return `${t}.${e}`;
}
function ts(t, e) {
  return `${t}#${e}`;
}
function Qt(t, e, n) {
  return `${t}#${e}.${n}`;
}
class Rr {
  constructor(e) {
    this.scene = e, e.tables.forEach((n, s) => {
      if (this.tables.has(n.id)) return;
      const r = { id: n.id, index: s, def: n, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(n.id, r);
      const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
      n.columns.forEach((a, c) => {
        const l = ["tables", s, "columns", c], u = o.get(a.id);
        if (u) {
          this.columnDuplicates.push({ table: n.id, id: a.id, path: l, first: u });
          return;
        }
        o.set(a.id, l), this.addColumn(r, a, -1);
      }), n.rows.forEach((a, c) => {
        const l = ["tables", s, "rows", c], u = i.get(a.id);
        if (u) {
          this.rowDuplicates.push({ table: n.id, id: a.id, path: l, first: u });
          return;
        }
        i.set(a.id, l), this.addRow(r, a, -1);
      });
    }), e.steps.forEach((n, s) => {
      for (const r of n.apply ?? []) {
        const o = this.tables.get(r.table);
        o && (r.addColumn && !o.columnById.has(r.addColumn.id) && this.addColumn(o, r.addColumn, s), r.insert && !o.rowById.has(r.insert.id) && this.addRow(o, r.insert, s));
      }
    }), e.tables.forEach((n, s) => {
      const r = this.tables.get(n.id);
      if (this.index.add(this.object(n.id, "table", ["tables", s], { table: n.id, label: n.label, hidden: n.hidden ?? !1, change: n.change ?? null })), !(!r || r.index !== s)) {
        for (const o of r.columns)
          this.index.add(this.object(o.global, "column", ["tables", s, "columns"], { table: n.id, column: o.id, containers: [n.id], label: o.label, sublabel: o.sublabel, change: "change" in o.def ? o.def.change ?? null : null }));
        for (const o of r.rows)
          this.index.add(this.object(o.global, "row", ["tables", s, "rows"], { table: n.id, row: o.id, containers: [n.id], change: "change" in o.def ? o.def.change ?? null : null }));
        for (const o of r.rows)
          for (const i of r.columns)
            this.index.add(this.object(Qt(n.id, o.id, i.id), "cell", ["tables", s, "rows"], { table: n.id, row: o.id, column: i.id, containers: [o.global, i.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new ka(Tg);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(e, n, s) {
    const r = { id: n.id, global: lr(e.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    e.columns.push(r), e.columnById.set(n.id, r);
  }
  addRow(e, n, s) {
    const r = { id: n.id, global: ts(e.id, n.id), insertedAt: s, cells: n.cells, def: n };
    e.rows.push(r), e.rowById.set(n.id, r);
  }
  object(e, n, s, r) {
    return { id: e, type: n, order: this.order++, path: s, containers: [], ends: null, label: null, sublabel: null, hidden: !1, change: null, row: null, column: null, ...r };
  }
  get(e) {
    return this.index.get(e);
  }
  createdAt(e) {
    const n = this.index.get(e);
    if (!n) return 1 / 0;
    const s = this.tables.get(n.table);
    if (!s) return 1 / 0;
    const r = n.column === null ? -1 : s.columnById.get(n.column)?.addedAt ?? 1 / 0, o = n.row === null ? -1 : s.rowById.get(n.row)?.insertedAt ?? 1 / 0;
    return Math.max(r, o);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const Ag = ["insert", "update", "delete", "addColumn", "removeColumn"];
function Ig(t, e) {
  return t === e || typeof t == "number" && typeof e == "number" && Number.isNaN(t) && Number.isNaN(e);
}
function Va(t) {
  const e = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of t.tables.values()) {
    const r = s.rows.filter((a) => a.insertedAt < 0), o = s.columns.filter((a) => a.addedAt < 0), i = /* @__PURE__ */ new Map();
    for (const a of o) n.add(a.global);
    for (const a of r) {
      n.add(a.global);
      for (const c of o) {
        const l = Qt(s.id, a.id, c.id);
        n.add(l), Object.prototype.hasOwnProperty.call(a.cells, c.id) && i.set(l, a.cells[c.id]);
      }
    }
    e.set(s.id, { rows: r.map((a) => a.id), columns: o.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: i });
  }
  return { tables: e, exists: n, changes: [] };
}
const Pg = { error: () => {
}, warn: () => {
} };
function qo(t, e) {
  const n = t.lastIndexOf(e);
  return n > 0 ? t.slice(n + 1) : null;
}
class Rg {
  constructor(e, n, s, r, o = Pg) {
    this.model = e, this.previous = n, this.step = s, this.objects = r, this.report = o;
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
  run(e) {
    e.forEach((s, r) => this.entry(s, r));
    const n = new Map(this.previous.tables);
    for (const [s, r] of this.work) n.set(s, r);
    return { tables: n, exists: this.exists ?? this.previous.exists, changes: this.changes };
  }
  table(e) {
    let n = this.work.get(e);
    if (!n) {
      const s = this.previous.tables.get(e);
      n = { rows: [...s.rows], columns: [...s.columns], deleted: new Map(s.deleted), removed: new Map(s.removed), values: new Map(s.values) }, this.work.set(e, n);
    }
    return n;
  }
  add(e) {
    this.exists || (this.exists = new Set(this.previous.exists)), this.exists.add(e);
  }
  mark(e, n) {
    const s = this.objects?.get(e);
    s && (s.mark = n);
  }
  push(e) {
    this.changes.push({ ...e, order: this.order++ });
  }
  entry(e, n) {
    const s = ["apply", n], r = Ag.filter((c) => e[c] !== void 0);
    if (r.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (r.length > 1) {
      this.report.error([...s, r[1]], `An entry of "apply" makes one change, but this one has ${Te(r)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const o = r[0];
    let i = !0;
    e.cells !== void 0 && o !== "update" && (i = !1, this.report.error([...s, "cells"], o === "insert" ? 'The cells of a new row go inside "insert", not next to it.' : '"cells" belongs to an "update".', o === "insert" ? 'Write "insert": { "id": …, "cells": { … } }.' : 'Remove "cells" from this entry, or make the entry an "update".')), e.fill !== void 0 && o !== "addColumn" && (i = !1, this.report.error([...s, "fill"], '"fill" belongs to an "addColumn".', 'Remove "fill" from this entry; to change values of existing rows use "update".'));
    const a = this.resolveTable(e.table, [...s, "table"]);
    if (!(!a || !i))
      switch (o) {
        case "insert":
          this.insert(a, e, n);
          break;
        case "update":
          this.update(a, e, n);
          break;
        case "delete":
          this.remove(a, e.delete, n);
          break;
        case "addColumn":
          this.addColumn(a, e, n);
          break;
        case "removeColumn":
          this.removeColumn(a, e.removeColumn, n);
          break;
      }
  }
  resolveTable(e, n) {
    const s = this.model.tables.get(e);
    if (s) return s;
    const r = this.model.get(e), o = this.model.tableIds();
    r ? this.report.error(n, `${E(e)} is a ${r.type}, not a table.`, `"table" names the table the entry changes: ${Te(o)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${E(e)}.`, qe(e, o) ?? `Tables of this scene: ${Te(o)}.`);
  }
  rowsList(e, n) {
    const s = n.rows.filter((r) => !n.deleted.has(r));
    return s.length > 0 ? `Rows of ${E(e.id)} here: ${Te(s)}.` : `${E(e.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(e, n, s, r, o) {
    if (!e.rowById.has(s)) {
      const i = qo(s, "#");
      return i !== null && e.rowById.has(i) ? (this.report.error(r, `${E(s)} is not a row id of ${E(e.id)}.`, `Write the row's own id, ${E(i)}: "${o}" names a row of the table given in "table".`), null) : (this.report.error(r, `No row ${E(s)} in ${E(e.id)}.`, qe(s, n.rows) ?? this.rowsList(e, n)), null);
    }
    if (!n.rows.includes(s)) {
      const i = e.rowById.get(s)?.insertedAt ?? 1 / 0;
      return i === this.step ? this.report.error(r, `The row ${E(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(r, `The row ${E(s)} does not exist yet: steps[${String(i)}] inserts it.`, `Change it from steps[${String(i + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(e, n, s, r, o) {
    if (!e.columnById.has(s)) {
      const a = qo(s, ".");
      return a !== null && e.columnById.has(a) && s.startsWith(`${e.id}.`) ? (this.report.error(r, `${E(s)} is not a column id of ${E(e.id)}.`, `Write the column's own id, ${E(a)}.`), null) : (this.report.error(r, `No column ${E(s)} in ${E(e.id)}.`, qe(s, n.columns) ?? `Columns of ${E(e.id)} here: ${Te(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = e.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(r, `The column ${E(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(r, `The column ${E(s)} does not exist yet: steps[${String(a)}] adds it.`, o === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const i = n.removed.get(s);
    return i !== void 0 ? (o === "value" ? this.report.error(r, `The column ${E(s)} was removed at steps[${String(i)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(r, i === this.step ? `The column ${E(s)} is already removed in this step.` : `The column ${E(s)} was already removed at steps[${String(i)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(e, n, s) {
    const r = n.insert, o = this.table(e.id), i = ["apply", s, "insert"];
    if (o.rows.includes(r.id)) {
      const u = o.deleted.get(r.id), h = Cg(r.id, e.rows.map((d) => d.id));
      this.report.error([...i, "id"], `The row ${E(r.id)} already exists in ${E(e.id)}${u !== void 0 ? `: it was deleted at steps[${String(u)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${E(h)}.`);
      return;
    }
    const a = [];
    let c = !0;
    for (const [u, h] of Object.entries(r.cells)) {
      const d = this.resolveColumn(e, o, u, [...i, "cells", u], "value");
      d === null ? c = !1 : a.push([d, h]);
    }
    if (!c) return;
    const l = ts(e.id, r.id);
    o.rows.push(r.id), this.add(l);
    for (const u of o.columns) this.add(Qt(e.id, r.id, u));
    for (const [u, h] of a) o.values.set(Qt(e.id, r.id, u), h);
    this.inserted.set(l, s), this.mark(l, "added"), this.push({ kind: "insert", table: e.id, target: l, entry: s });
  }
  update(e, n, s) {
    const r = this.table(e.id), o = ["apply", s], i = this.resolveRow(e, r, n.update, [...o, "update"], "update");
    if (i === null) return;
    const a = ts(e.id, i), c = r.deleted.get(i);
    if (c !== void 0) {
      c === this.step ? this.report.error([...o, "update"], `The row ${E(i)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...o, "update"], `The row ${E(i)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...o, "update"], `The row ${E(i)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...o, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells", for example { ${E(r.columns[0] ?? "column")}: "new value" }.`);
      return;
    }
    const l = Object.keys(n.cells);
    if (l.length === 0) {
      this.report.error([...o, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const u = [];
    let h = !0;
    for (const d of l) {
      const f = this.resolveColumn(e, r, d, [...o, "cells", d], "value");
      if (f === null) {
        h = !1;
        continue;
      }
      const p = Qt(e.id, i, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...o, "cells", d], `The cell ${E(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), h = !1;
        continue;
      }
      u.push([f, p, n.cells[d]]);
    }
    if (h) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of u) {
        this.updatedCells.set(f, s);
        const m = r.values.has(f) ? r.values.get(f) : void 0;
        if (r.values.has(f) && Ig(m, p)) {
          this.report.warn([...o, "cells", d], `The update gives ${E(f)} the value it already has, so it changes nothing.`, `Leave ${E(d)} out of "cells".`);
          continue;
        }
        const x = this.previous.tables.get(e.id)?.values, b = x?.has(f) ? { value: x.get(f) } : null;
        r.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: e.id, target: f, entry: s, previous: b, value: p });
      }
    }
  }
  remove(e, n, s) {
    const r = this.table(e.id), o = ["apply", s, "delete"], i = this.resolveRow(e, r, n, o, "delete");
    if (i === null) return;
    const a = ts(e.id, i), c = r.deleted.get(i);
    if (c !== void 0) {
      this.report.error(o, c === this.step ? `The row ${E(i)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${E(i)} was already deleted at steps[${String(c)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const l = this.updatedRows.get(a);
    if (l !== void 0) {
      this.report.error(o, `The row ${E(i)} is updated in this step, by apply[${String(l)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    r.deleted.set(i, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: e.id, target: a, entry: s });
  }
  addColumn(e, n, s) {
    const r = n.addColumn, o = this.table(e.id), i = ["apply", s, "addColumn"];
    if (o.columns.includes(r.id)) {
      this.report.error([...i, "id"], `The column ${E(r.id)} already exists in ${E(e.id)}${o.removed.has(r.id) ? `: it was removed at steps[${String(o.removed.get(r.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = lr(e.id, r.id);
    o.columns.push(r.id), this.add(a);
    const c = n.fill !== void 0;
    for (const l of o.rows) {
      const u = Qt(e.id, l, r.id);
      this.add(u), c && o.values.set(u, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: e.id, target: a, entry: s });
  }
  removeColumn(e, n, s) {
    const r = this.table(e.id), o = this.resolveColumn(e, r, n, ["apply", s, "removeColumn"], "remove");
    if (o === null) return;
    const i = lr(e.id, o);
    r.removed.set(o, this.step), this.mark(i, "removed"), this.push({ kind: "removeColumn", table: e.id, target: i, entry: s });
  }
}
function Cg(t, e) {
  const n = /^(.*?)(\d+)$/.exec(t), s = n ? n[1] : `${t}-`;
  let r = n ? Number(n[2]) + 1 : 2;
  for (; e.includes(`${s}${String(r)}`); ) r++;
  return `${s}${String(r)}`;
}
function Cr(t, e, n, s, r, o) {
  return !n || n.length === 0 ? { tables: e.tables, exists: e.exists, changes: [] } : new Rg(t, e, s, r, o).run(n);
}
const oe = {
  title: H.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: H.sublabelMono,
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
}, jg = Math.min(oe.title.size, oe.column.size, oe.value.size), B = {
  title: 32,
  titlePadX: 14,
  markGap: 13,
  markRoom: 9,
  markScale: 0.9,
  badgeInset: 18,
  badgeGap: 12,
  gutter: 22,
  right: 6,
  padX: 10,
  minWidth: 40,
  barMin: 31,
  headTop: 8,
  band: 18,
  subGap: 1,
  headBottom: 8,
  row: 30,
  bottom: 4,
  oldGap: 8,
  radius: 10,
  gapX: 48,
  gapY: 40
}, ur = 16 / 9, Qo = 1.25;
function ei(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / ur) / Math.log(Qo));
  return ur * Qo ** Math.max(-8, Math.min(8, e));
}
function zs(t) {
  return t === null ? "null" : typeof t == "number" ? ip(t) : typeof t == "boolean" ? t ? "true" : "false" : t;
}
function Ja(t) {
  return t === null ? oe.nullValue : oe.value;
}
function $t(t, e) {
  const n = zs(t);
  return n === "" ? 0 : e.width(n, Ja(t));
}
function Ng(t) {
  const e = [Va(t)];
  return t.scene.steps.forEach((n, s) => e.push(Cr(t, e[e.length - 1], n.apply, s, null))), e;
}
function Jn(t, e, n) {
  const s = [];
  for (const r of t.scene.steps) {
    const o = r.set?.[e]?.[n];
    typeof o == "string" && s.push(o);
  }
  return s;
}
function ti(t, e) {
  return t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function Zg(t, e, n) {
  const s = [];
  for (const r of t.tables.values()) {
    const o = /* @__PURE__ */ new Map(), i = (z, P) => o.set(z, Math.max(o.get(z) ?? 0, P));
    for (const z of r.rows) for (const [P, G] of Object.entries(z.cells)) i(P, $t(G, n));
    t.scene.steps.forEach((z) => {
      for (const P of z.apply ?? [])
        if (P.table === r.id && (P.addColumn && P.fill !== void 0 && i(P.addColumn.id, $t(P.fill, n)), P.update !== void 0))
          for (const [G, K] of Object.entries(P.cells ?? {})) i(G, $t(K, n));
    });
    for (const z of e)
      for (const P of z.changes) {
        if (P.kind !== "update" || P.table !== r.id || !P.previous) continue;
        const G = t.get(P.target)?.column;
        if (G == null) continue;
        const K = $t(P.previous.value, n), F = $t(P.value, n);
        i(G, K + (K > 0 && F > 0 ? B.oldGap : 0) + F);
      }
    let a = !1, c = !1;
    const l = [];
    let u = B.gutter;
    for (const z of r.columns) {
      const P = [z.label, ...Jn(t, z.global, "label")], G = [...z.sublabel !== null ? [z.sublabel] : [], ...Jn(t, z.global, "sublabel")];
      G.length > 0 && (c = !0), (z.addedAt >= 0 || "change" in z.def && z.def.change !== void 0 || ti(t, z.global) || e.some((V) => V.changes.some((se) => se.kind === "removeColumn" && se.target === z.global))) && (a = !0);
      let K = o.get(z.id) ?? 0;
      for (const V of P) K = Math.max(K, n.width(V, oe.column));
      for (const V of G) K = Math.max(K, n.width(V, oe.sub));
      const F = Math.max(B.minWidth, B.barMin, Math.ceil(K) + 2 * B.padX);
      l.push({ id: z.id, global: z.global, x: u, width: F, align: z.align }), u += F;
    }
    const h = [r.def.label, ...Jn(t, r.id, "label")], d = Jn(t, r.id, "badge"), f = Math.max(0, ...h.map((z) => n.width(z, oe.title))), p = r.def.change !== void 0 || ti(t, r.id), m = Math.max(0, ...d.map((z) => dn(z, n))), x = Math.ceil(B.titlePadX + f + (p ? B.markGap + B.markRoom : 0) + (m > 0 ? B.badgeGap + m - 8 + B.badgeInset : B.titlePadX)), b = Math.max(u + B.right, x), w = B.title + B.headTop, k = w + (a ? B.band : 0), v = k + oe.column.line + B.subGap, y = (c ? v + oe.sub.line : k + oe.column.line) + B.headBottom - B.title, $ = B.title + y, O = r.rows.map((z, P) => ({ id: z.id, global: z.global, y: $ + P * B.row })), _ = $ + O.length * B.row + B.bottom;
    s.push({ id: r.id, width: b, height: _, box: { id: r.id, width: b, height: _, titleNeed: x, band: a, sub: c, headHeight: y, labelY: k, subY: v, bandY: w, rowsTop: $, columns: l, rows: O } });
  }
  return s;
}
function Lg(t) {
  return t <= 1 ? [[[0]]] : t === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function ni(t, e) {
  const n = t.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, r = 0;
  return e.forEach((o, i) => {
    let a = 0, c = 0;
    o.forEach((l, u) => {
      const h = t[l];
      n[l] = { x: a, y: s, width: h.width, height: h.height }, a += h.width + (u < o.length - 1 ? B.gapX : 0), c = Math.max(c, h.height);
    }), r = Math.max(r, a), s += c + (i < e.length - 1 ? B.gapY : 0);
  }), { rects: n, width: r, height: s };
}
function Dg(t, e, n, s) {
  const r = Math.sqrt(le.width * le.height * n), o = r / n;
  return Math.min((r - 2 * le.pad) / Math.max(1, t), (o - s - 2 * le.pad) / Math.max(1, e), le.maxScale);
}
class Ka {
  constructor(e, n, s) {
    this.model = e, this.measure = s, this.sized = Zg(e, n, s), this.titles = e.scene.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []);
  }
  model;
  measure;
  sized;
  titles;
  choose(e) {
    const n = Math.sqrt(le.width * le.height * e), s = Ss(this.titles, n, this.measure), r = (n - 2 * le.pad) / Math.max(1, n / e - s - 2 * le.pad);
    let o = null;
    for (const a of Lg(this.sized.length)) {
      const c = ni(this.sized, a), l = Dg(c.width, c.height, e, s), u = Math.abs(Math.log(c.width / Math.max(1, c.height) / r));
      (!o || l > o.zoom * 1.01 || l > o.zoom * 0.99 && u < o.fit - 1e-9) && (o = { lines: a, zoom: l, fit: u });
    }
    const i = o?.lines ?? [[0]];
    return { lines: i, key: JSON.stringify(i) };
  }
  layout(e) {
    const { lines: n, key: s } = this.choose(e), r = ni(this.sized, n), o = /* @__PURE__ */ new Map();
    return this.sized.forEach((i, a) => {
      const c = r.rects[a];
      o.set(i.id, { ...i.box, x: c.x, y: c.y });
    }), { tables: o, all: { x: 0, y: 0, width: r.width, height: r.height }, key: s };
  }
}
const yn = /* @__PURE__ */ new Map(), Fg = 64;
function Wg(t, e, n) {
  const s = le.minText / jg;
  return {
    width: (t * s + 2 * le.pad) / le.width * Ye.width,
    height: (e * s + 2 * le.pad + n) / le.height * Ye.height
  };
}
function Ug(t) {
  const e = JSON.stringify(t), n = yn.get(e);
  if (n) return n;
  const s = Bg(t);
  if (yn.size >= Fg) {
    const r = yn.keys().next().value;
    r !== void 0 && yn.delete(r);
  }
  return yn.set(e, s), s;
}
function Gg(t) {
  const e = /* @__PURE__ */ new Set(), n = (s) => e.add(zs(s));
  for (const s of t.tables) for (const r of s.rows) Object.values(r.cells).forEach(n);
  for (const s of t.steps)
    for (const r of s.apply ?? [])
      r.insert && Object.values(r.insert.cells).forEach(n), r.cells && Object.values(r.cells).forEach(n), r.fill !== void 0 && n(r.fill);
  return [...e].sort((s, r) => r.length - s.length || s.localeCompare(r)).slice(0, 3);
}
function Bg(t) {
  const e = new Rr(t), n = new Ka(e, Ng(e), In).layout(ur), s = Ss(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), le.width, In), r = Wg(n.all.width, n.all.height, s), o = Gg(t), i = t.tables.length > 1;
  return {
    width: r.width,
    height: r.height,
    narrower: `Make the tables narrower: shorten the longest values${o.length > 0 ? ` (the longest: ${Te(o)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${i ? " Tables beside each other add up: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${i ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const Ft = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, Hg = ["left", "right"], Xa = ks([Ze().max(U.valueText.hard), zr(), hn(), zf()]), jr = hs(Ze().min(1), Xa).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), Ya = ft(Hg).optional().describe("left (default) or right, for numbers"), qa = Er.optional().describe("Type or constraint as the code declares it, drawn under the header"), Vg = je({
  id: it,
  label: Gt.describe("The real column name"),
  sublabel: qa,
  align: Ya,
  ...Ut
}), Jg = je({
  id: it,
  cells: jr,
  ...Ut
}), Kg = je({
  id: it,
  label: Gt.describe("The real table name"),
  hidden: hn().optional(),
  columns: me(Vg).min(1).max(Ft.columns.hard),
  rows: me(Jg).max(Ft.rows.hard),
  ...Ut
}), Qa = {
  note: Ut.note,
  ref: me(fa).max(U.refEntries.hard).optional(),
  data: pa.optional()
}, Xg = je({
  id: it,
  cells: jr,
  ...Qa
}), Yg = je({
  id: it,
  label: Gt.describe("The real column name"),
  sublabel: qa,
  align: Ya,
  ...Qa
}), qg = je({
  table: Ke.describe("Id of the table this entry changes"),
  insert: Xg.optional().describe("A new row, appended after the last row and marked as added"),
  update: Ze().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: jr.optional().describe('With "update": the new values by column id'),
  delete: Ze().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: Yg.optional().describe("A new column, appended after the last column and marked as added"),
  fill: Xa.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Ze().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), Qg = {
  tables: me(Kg).min(1).max(Ft.tables.hard)
}, eb = {
  apply: me(qg).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, tb = ga("table", Qg, eb);
function si(t, e, n) {
  const s = t.get(e)?.type;
  return s === void 0 || s === "table" || n.exists.has(e);
}
function ec(t, e) {
  const n = t.get(e), s = t.createdAt(e);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const r = t.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : r?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function nb(t, e) {
  let n;
  for (const s of e.changes) s.target === t && (n = `${s.kind}:${t}`);
  return n;
}
function ri(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const r = (o, i) => n.changes.some((a) => a.kind === o && a.target === i) ? `${o}:${i ?? ""}` : void 0;
  if (s.type === "row") return r("insert", e);
  if (s.type === "column") return r("addColumn", e);
  if (s.type === "cell") return r("insert", s.containers[0]) ?? r("addColumn", s.containers[1]);
}
function tc(t) {
  return {
    initial: () => Va(t),
    lasting: (e, n, s, r) => Cr(t, e, n.apply, r, s),
    moment: (e, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const r of n.lasting.changes)
        r.kind === "update" && s.set(r.target, { cell: r.target, previous: r.previous ?? null, value: r.value });
      return { updates: s };
    },
    gate: (e, n) => si(t, e, n),
    gateReason: (e, n) => si(t, e, n.lasting) ? void 0 : ec(t, e),
    gateHint: (e) => {
      const n = t.createdAt(e);
      return Number.isFinite(n) && n >= 0 ? `name it from steps[${String(n)}] on` : void 0;
    },
    seeds: (e) => e.cur.lasting.changes.map((n) => ({
      id: `${n.kind}:${n.target}`,
      kind: n.kind,
      targets: [n.target],
      stepOrder: n.order,
      sceneOrder: t.index.order(n.target),
      timing: { at: "t0", duration: ge.main }
    })),
    carries: (e, n, s) => n === "mark" ? nb(e, s.cur.lasting) : void 0
  };
}
function Nr(t, e, n) {
  const s = zs(n);
  s.length > U.valueText.hard ? t.error(e, `The value is ${String(s.length)} characters long as text; the limit is ${String(U.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : s.length > U.valueText.recommended && t.warn(e, `The value is ${String(s.length)} characters long; up to ${String(U.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function oi(t, e, n) {
  for (const [s, r] of Object.entries(n)) Nr(t, [...e, s], r);
}
function sb(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The table id ${E(s.id)} is already used at ${en(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of t.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${E(s.id)} is already used in this table at ${en(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of t.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${E(s.id)} is already used in this table at ${en(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  e.tables.length > Ft.tables.recommended && n.warn(["tables"], `${String(e.tables.length)} tables in one scene; up to ${String(Ft.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), e.tables.forEach((s, r) => {
    const o = ["tables", r];
    St(n, o, s), s.columns.forEach((l, u) => St(n, [...o, "columns", u], l));
    const i = t.tables.get(s.id), a = i?.index === r ? i : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, u) => {
      const h = [...o, "rows", u];
      St(n, h, l);
      for (const [d, f] of Object.entries(l.cells)) {
        const p = [...h, "cells", d];
        if (Nr(n, p, f), c.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${E(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${E(d)} in ${E(s.id)}.`, qe(d, c) ?? `Columns of ${E(s.id)}: ${Te(c)}.`);
      }
    }), a && rb(n, o, a);
  });
}
function rb(t, e, n) {
  const s = n.rows.some((o) => o.insertedAt >= 0), r = n.columns.some((o) => o.addedAt >= 0);
  qt(t, [...e, "rows"], n.rows.length, Ft.rows, `rows in ${E(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), qt(t, [...e, "columns"], n.columns.length, Ft.columns, `columns in ${E(n.id)}${r ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function ob(t, e) {
  return {
    error: (n, s, r) => t.error([...e, ...n], s, r),
    warn: (n, s, r) => t.warn([...e, ...n], s, r)
  };
}
function ib(t, e, n, s, r, o) {
  const i = ["steps", n];
  Cr(t, s.lasting, e.apply, n, null, ob(o, i)), (e.apply ?? []).forEach((a, c) => {
    const l = [...i, "apply", c];
    a.insert && (St(o, [...l, "insert"], a.insert), oi(o, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && St(o, [...l, "addColumn"], a.addColumn), a.cells && oi(o, [...l, "cells"], a.cells), a.fill !== void 0 && Nr(o, [...l, "fill"], a.fill);
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(e[a] ?? {})) {
      const l = t.get(c);
      if (!l || l.type === "table" || r.lasting.exists.has(c)) continue;
      const u = t.createdAt(c);
      o.error([...i, a, c], `${E(c)} does not exist at this step: ${ec(t, c)}.`, Number.isFinite(u) ? `Name it in "${a}" from steps[${String(u)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(e.mark ?? {})) {
    const l = t.get(a);
    if (!l || c === "removed" || !r.lasting.exists.has(a)) continue;
    const u = r.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && u?.deleted.has(l.row) && o.error([...i, "mark", a], `${E(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && u?.removed.has(l.column) && o.error([...i, "mark", a], `${E(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function ab(t, e, n) {
  const s = n.sink, r = new Rr(e);
  if (sb(r, e, s), Fe(s, ["title"], e.title, U.sceneTitle, "The title"), Fe(s, ["summary"], e.summary, U.summary, "The summary"), wa(s, e.steps.length, n.inDeck), s.errors.length > 0) return;
  const o = new _s(r.index, e.steps, tc(r)), i = o.refs(s);
  e.steps.forEach((a, c) => {
    i.checkCommon(c, a), ib(r, a, c, o.state(c - 1), o.state(c), s);
  });
}
function nc(t, e) {
  const n = t.lasting.tables.get(e.table)?.values;
  return n?.has(e.id) ? n.get(e.id) : void 0;
}
function gs(t, e) {
  const n = t.lasting.tables.get(e.table);
  return e.row !== null && n?.deleted.has(e.row) === !0 || e.column !== null && n?.removed.has(e.column) === !0;
}
function hr(t, e) {
  if (gs(t, e)) return "removed";
  const n = t.objects.get(e.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, r] = e.containers;
  return t.objects.get(s ?? "")?.mark ?? t.objects.get(r ?? "")?.mark ?? null;
}
function ns(t) {
  return t === "removed" ? 1 : 0;
}
function cb(t, e, n, s, r, o) {
  if (!e) return 0;
  if (t) return 1;
  const i = st(n === void 0 ? void 0 : s.byId.get(n), r);
  return o === "reduced" ? i > 0 ? 1 : 0 : tn(i);
}
function lb(t, e, n, s, r, o) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = (m) => st(m === void 0 ? void 0 : r.byId.get(m), i), u = e.objectFrames(n, i, r, o, (m) => l(ri(t, m, c.lasting))), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = Lt(i, o);
  for (const m of t.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const K = a.lasting.exists.has(m.id), F = c.lasting.exists.has(m.id);
      (m.type === "row" ? h : d).set(m.id, cb(K, F, ri(t, m.id, c.lasting), r, i, o));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const x = nc(c, m), b = c.moment.updates.get(m.id), w = [];
    let k = 1;
    if (b) {
      const K = l(`update:${m.id}`);
      if (b.previous) {
        const F = Re(2 * K), V = Re(2 * K - 1);
        k = V, o === "reduced" ? (F < 1 && w.push({ value: b.previous.value, place: 0, opacity: 1 - F, struck: 0 }), V > 0 && w.push({ value: b.previous.value, place: 1, opacity: V, struck: 1 })) : w.push({ value: b.previous.value, place: tn(F), opacity: 1, struck: F });
      } else
        k = K;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && w.unshift({ value: v.previous.value, place: 1, opacity: p, struck: 1 });
    const y = u.get(m.id), $ = gs(a, m), O = gs(c, m), _ = hr(a, m), z = hr(c, m);
    let P = 1;
    if ($ !== O) {
      const [K, F] = m.containers;
      P = l(c.lasting.changes.some((V) => V.kind === "delete" && V.target === K) ? `delete:${K ?? ""}` : `removeColumn:${F ?? ""}`);
    } else if (_ !== z) {
      const K = u.get(m.id)?.mark, F = u.get(m.containers[0] ?? "")?.mark, V = u.get(m.containers[1] ?? "")?.mark;
      P = K && K.from !== K.to ? K.p : F && F.from !== F.to ? F.p : V && V.from !== V.to ? V.p : 1;
    }
    const G = Ae($ ? 1 : 0, O ? 1 : 0, $ !== O ? P : 1);
    f.set(m.id, {
      id: m.id,
      value: x,
      valueIn: k,
      olds: w,
      struck: _ === z ? ns(z) : Ae(ns(_), ns(z), P),
      own: y?.mark ?? Be(null, null, 1),
      ownShare: 1 - G
    });
  }
  return {
    common: e.commonFrame(n, i, r, o),
    loops: o === "full" && c.pulse.length > 0,
    step: n,
    t: i,
    motion: o,
    objects: u,
    rows: h,
    columns: d,
    cells: f
  };
}
function ii(t, e, n, s, r, o) {
  const i = e.state(n), a = e.settled(n, s, r, o), c = o ? Lt(s, r) : 0, l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map();
  for (const d of t.index.objects.values()) {
    const f = i.lasting.exists.has(d.id);
    if (d.type === "row" ? l.set(d.id, f ? 1 : 0) : d.type === "column" && u.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = i.moment.updates.get(d.id), m = i.objects.get(d.id)?.mark ?? null, x = gs(i, d);
    h.set(d.id, {
      id: d.id,
      value: nc(i, d),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, place: 1, opacity: c, struck: 1 }] : [],
      struck: ns(hr(i, d)),
      own: Be(m, m, 1),
      ownShare: x ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: r, objects: a.objects, rows: l, columns: u, cells: h };
}
const Ct = { inset: 2, radius: 4, glyphScale: 0.7 }, ub = 6, Ds = 4, Kn = 8;
function Es(t, e) {
  return new Zt(t, e, ln, (n, s) => ({ element: An(n, s), dots: [] }));
}
function bs(t) {
  return t > 0 ? `color-mix(in srgb, var(--rv-text-3) ${S(t * 100)}%, var(--rv-text))` : null;
}
function Os(t, e) {
  return e ? `${t} rv-m-${e}` : t;
}
class ai {
  constructor(e, n, s) {
    this.env = s, this.root = T(e, "g", {}, n), this.text = T(e, "text", { class: "rv-table-value rv-mono", "dominant-baseline": "central" }, this.root), this.strike = T(e, "line", { class: "rv-strike" }, this.root);
  }
  env;
  root;
  text;
  strike;
  value = void 0;
  shown = "";
  width = 0;
  draw(e, n, s, r, o, i) {
    if (e === void 0 || o <= 0) {
      X(this.root, 0);
      return;
    }
    (!Object.is(e, this.value) || this.shown === "") && (this.value = e, this.shown = zs(e), this.text.textContent = this.shown, D(this.text, "class", e === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Ja(e))), D(this.text, "x", n), D(this.text, "y", s + 0.5), D(this.text, "text-anchor", r), D(this.text, "style", e === null || bs(i) === null ? null : `fill: ${bs(i) ?? ""}`);
    const a = r === "start" ? n : n - this.width;
    D(this.strike, "x1", a - 1), D(this.strike, "x2", a + this.width + 1), D(this.strike, "y1", s + 1), D(this.strike, "y2", s + 1), X(this.strike, this.width > 0 ? i : 0), X(this.root, o);
  }
}
class hb {
  constructor(e, n, s, r, o, i, a) {
    this.doc = e, this.id = r, this.rect = o, this.align = i, this.env = a, this.root = T(e, "g", { class: "rv-table-cell", "data-id": r }, n), this.ringRoot = T(e, "g", {}, s), this.rings = new fn(e, this.ringRoot);
    const c = Xe(o, -2), l = Qe(c.x, c.y, c.width, c.height, Ct.radius);
    this.outlines = [0, 1].map(() => ({ el: T(e, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = T(e, "g", {}, this.root), this.value = new ai(e, this.root, a), this.glyph = Es(e, this.root);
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
    return this.align === "right" ? this.rect.x + this.rect.width - B.padX : this.rect.x + B.padX;
  }
  sideX(e) {
    const n = e > 0 ? e + B.oldGap : 0;
    return this.align === "right" ? this.alignedX() - n : this.alignedX() + n;
  }
  draw(e, n) {
    const s = e && n ? e.visible * Bt(e) : 0;
    if (X(this.root, s), X(this.ringRoot, s), !e || !n || s <= 0) return;
    const r = this.align === "right" ? "end" : "start", o = this.rect.y + this.rect.height / 2, i = this.alignedX();
    this.value.draw(n.value, i, o, r, n.valueIn, n.struck);
    const a = n.value === void 0 ? 0 : $t(n.value, this.env.measure);
    for (; this.olds.length < n.olds.length; ) this.olds.push(new ai(this.doc, this.oldLayer, this.env));
    this.olds.forEach((l, u) => {
      const h = n.olds[u];
      if (!h) {
        l.draw(void 0, 0, 0, r, 0, 0);
        return;
      }
      l.draw(h.value, Ae(i, this.sideX(a), h.place), o, r, h.opacity, Math.max(h.struck, n.struck));
    }), Ue(n.own).forEach(([l, u], h) => {
      const d = this.outlines[h];
      d && (d.mark !== l && (d.mark = l, D(d.el, "class", Os("rv-table-cellmark", l))), X(d.el, l === null ? 0 : u * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Ct.inset, y: this.rect.y + this.rect.height - Ct.inset, scale: Ct.glyphScale }, 0), X(this.glyph.group, n.ownShare);
    const c = Xe(this.rect, -2);
    this.rings.draw(e.pulses, (l) => ({ d: Qe(c.x - l, c.y - l, c.width + 2 * l, c.height + 2 * l, Ct.radius + l) }));
  }
}
class db {
  constructor(e, n, s, r, o, i) {
    this.id = r, this.table = o, this.box = i, this.root = T(e, "g", { class: "rv-table-row", "data-id": r }, n), this.ringRoot = T(e, "g", {}, s), this.rings = new fn(e, this.ringRoot);
    const a = o.x + B.gutter / 2, c = o.y + i.y;
    this.bars = [0, 1].map(() => ({ el: T(e, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + B.row - 1 }, this.root), mark: void 0 })), this.glyph = Es(e, this.root);
  }
  id;
  table;
  box;
  root;
  ringRoot;
  rings;
  bars;
  glyph;
  rect(e) {
    return { x: this.table.x, y: this.table.y + this.box.y, width: e, height: B.row };
  }
  draw(e, n) {
    const s = e ? e.visible * Bt(e) : 0;
    if (X(this.root, s), X(this.ringRoot, s), !e || s <= 0) return;
    Ue(e.mark).forEach(([o, i], a) => {
      const c = this.bars[a];
      c && (c.mark !== o && (c.mark = o, D(c.el, "class", Os("rv-table-bar", o))), X(c.el, o === null ? 0 : i));
    }), this.glyph.draw(e.mark, { x: this.table.x + B.gutter / 2, y: this.table.y + this.box.y + B.row / 2, scale: 1 }, 0);
    const r = this.rect(n);
    this.rings.draw(e.pulses, (o) => ({ d: Qe(r.x - o, r.y - o, r.width + 2 * o, r.height + 2 * o, 4 + o) }));
  }
}
class fb {
  constructor(e, n, s, r, o, i, a) {
    this.id = r, this.table = o, this.box = i, this.root = T(e, "g", { class: "rv-table-column", "data-id": r }, n), this.ringRoot = T(e, "g", {}, s), this.rings = new fn(e, this.ringRoot);
    const c = o.y + o.bandY + B.band / 2, l = o.x + i.x + 5, u = o.x + i.x + i.width - 5;
    this.bars = [0, 1].map(() => ({ el: T(e, "line", { class: "rv-table-bar", x1: l, x2: u, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = Es(e, this.root), this.labels = [0, 1].map(() => new rt(e, this.root, "rv-table-col", oe.column, a.measure)), this.subs = [0, 1].map(() => new rt(e, this.root, "rv-table-sub rv-mono", oe.sub, a.measure));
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
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - B.padX : this.table.x + this.box.x + B.padX;
  }
  rect(e) {
    return { x: this.table.x + this.box.x, y: this.table.y + B.title, width: this.box.width, height: e - (this.table.y + B.title) };
  }
  draw(e, n) {
    const s = e ? e.visible * Bt(e) : 0;
    if (X(this.root, s), X(this.ringRoot, s), !e || s <= 0) return;
    const r = this.box.align === "right" ? "end" : "start", o = bt(e.mark, "removed");
    Ue(e.label).forEach(([a, c], l) => {
      const u = this.labels[l];
      u && (u.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: r, width: 1e5, line: oe.column.line }), u.opacity(c), u.strike(o), u.fill(bs(o)), l === 1 && (this.labelWidth = Math.max(0, ...u.lineWidths())));
    }), Ue(e.sublabel).forEach(([a, c], l) => {
      const u = this.subs[l];
      u && (u.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: r, width: 1e5, line: oe.sub.line }), u.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...u.lineWidths())));
    }), Ue(e.mark).forEach(([a, c], l) => {
      const u = this.bars[l];
      u && (u.mark !== a && (u.mark = a, D(u.el, "class", Os("rv-table-bar", a))), X(u.el, a === null || !this.table.band ? 0 : c));
    }), this.glyph.draw(e.mark, { x: this.table.x + this.box.x + this.box.width / 2, y: this.table.y + this.table.bandY + B.band / 2, scale: 1 }, 0);
    const i = this.rect(n);
    this.rings.draw(e.pulses, (a) => ({ d: Qe(i.x - a, i.y - a, i.width + 2 * a, i.height + 2 * a, 4 + a) }));
  }
}
class pb {
  constructor(e, n, s, r, o) {
    this.id = s, this.box = r, this.back = T(e, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new fn(e, T(e, "g", {}, this.back)), this.fill = T(e, "path", { class: "rv-table-fill" }, this.back), this.titleBar = T(e, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = T(e, "line", { class: "rv-table-rule" }, this.back), this.headRule = T(e, "line", { class: "rv-table-headrule" }, this.back), this.rules = r.rows.slice(1).map(() => T(e, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = T(e, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: T(e, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new rt(e, this.front, "rv-table-title", oe.title, o.measure)), this.glyph = Es(e, this.front), this.badge = new Ir(e, this.front, o);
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
  rect(e, n) {
    return { x: this.box.x, y: this.box.y, width: e, height: n };
  }
  titleRect() {
    return { x: this.box.x + B.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: B.title };
  }
  draw(e, n, s, r) {
    const o = e ? e.visible * Bt(e) : 0;
    if (X(this.back, o), X(this.front, o), !e || o <= 0) return;
    const { x: i, y: a } = this.box, c = B.radius, l = Qe(i, a, n, s, c);
    D(this.fill, "d", l);
    const u = B.title;
    D(this.titleBar, "d", `M${S(i + c)} ${S(a)}H${S(i + n - c)}A${c} ${c} 0 0 1 ${S(i + n)} ${S(a + c)}V${S(a + u)}H${S(i)}V${S(a + c)}A${c} ${c} 0 0 1 ${S(i + c)} ${S(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + u], [this.headRule, a + this.box.rowsTop]])
      D(d, "x1", i), D(d, "x2", i + n), D(d, "y1", f), D(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (D(d, "x1", i + 1), D(d, "x2", i + n - 1), D(d, "y1", a + p.y), D(d, "y2", a + p.y), X(d, r[f + 1] ?? 0));
    }), Ue(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, D(m.el, "class", Os("rv-outline", d))), D(m.el, "d", l), X(m.el, f));
    });
    const h = bt(e.mark, "removed");
    Ue(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: i + B.titlePadX, y: a + (u - oe.title.line) / 2, anchor: "start", width: 1e5, line: oe.title.line }), m.opacity(f), m.strike(h), m.fill(bs(h)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(e.mark, { x: i + B.titlePadX + this.titleWidth + B.markGap, y: a + u / 2, scale: B.markScale }, 0), this.badge.draw(e.badge, { x: i + n - B.badgeInset, y: a + u / 2, scale: 1, align: "end" }), this.rings.draw(e.pulses, (d) => ({ d: Qe(i - d, a - d, n + 2 * d, s + 2 * d, c + d) }));
  }
}
function ci(t, e, n) {
  let s = B.gutter;
  for (const i of t.columns) s += i.width * n(i.global);
  s += B.right;
  const r = t.rows.map((i) => e(i.global)), o = t.rowsTop + r.reduce((i, a) => i + a * B.row, 0) + B.bottom;
  return { width: Math.max(t.titleNeed, s), height: o, shares: r };
}
class mb {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.sizes = new Ka(e.model, e.states.map((o) => o.lasting), n.measure), this.layout = this.sizes.layout(ei(n.aspect)), this.element = T(s, "g", { class: "rv-scene rv-table-scene" });
    const r = T(s, "defs", {}, this.element);
    this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world);
    for (const [o, i] of this.layout.tables) {
      if (!this.model.tables.get(o)) continue;
      const c = new pb(s, this.content, o, i, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, u = T(s, "clipPath", { id: l }, r), h = T(s, "path", {}, u), d = T(s, "g", { "clip-path": `url(#${l})` }, this.content), f = T(s, "g", {}, d), p = T(s, "g", {}, d), m = T(s, "g", {}, d), x = T(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const b = [];
      for (const w of i.rows)
        for (const k of i.columns)
          b.push(new hb(s, f, x, `${w.global}.${k.id}`, { x: i.x + k.x, y: i.y + w.y, width: k.width, height: B.row }, k.align, n));
      this.parts.set(o, {
        box: i,
        frame: c,
        clip: h,
        columns: i.columns.map((w) => new fb(s, m, x, w.global, i, w, n)),
        rows: i.rows.map((w) => new db(s, p, x, w.global, i, w)),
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
  fits(e) {
    return this.sizes.choose(ei(e)).key === this.layout.key;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  fullRect(e) {
    return { x: e.x, y: e.y, width: e.width, height: e.height };
  }
  partRect(e) {
    const n = this.model.get(e);
    if (!n) return;
    const s = this.parts.get(n.table);
    if (!s) return;
    const r = s.box, o = n.column === null ? void 0 : r.columns.find((a) => a.id === n.column), i = n.row === null ? void 0 : r.rows.find((a) => a.id === n.row);
    switch (n.type) {
      case "table":
        return this.fullRect(r);
      case "column":
        return o ? { x: r.x + o.x, y: r.y + B.title, width: o.width, height: r.height - B.title } : void 0;
      case "row":
        return i ? { x: r.x, y: r.y + i.y, width: r.width, height: B.row } : void 0;
      case "cell":
        return o && i ? { x: r.x + o.x, y: r.y + i.y, width: o.width, height: B.row } : void 0;
    }
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = e.ids.map((r) => this.partRect(r)).filter((r) => r !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Xe(nn(s), ub), scale: 1 };
  }
  extentAt(e, n) {
    const s = (r) => n.lasting.exists.has(r) ? 1 : 0;
    return ci(e, s, s);
  }
  titleWidthOf(e, n) {
    const s = n.objects.get(e)?.label ?? this.model.get(e)?.label ?? "";
    return this.env.measure.width(s, oe.title);
  }
  columnLabelRect(e, n, s, r) {
    const o = s.objects.get(e.id), i = r ? o?.sublabel ?? null : o?.label ?? null;
    if (i === null) return null;
    const a = this.env.measure.width(i, r ? oe.sub : oe.column);
    return { x: e.box.align === "right" ? e.textX() - a : e.textX(), y: n.y + (r ? n.subY : n.labelY), width: a, height: r ? oe.sub.line : oe.column.line };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const r = this.parts.get(s.table);
    if (!r) return;
    const o = this.state(n.step);
    if (s.type === "table") return { x: r.box.x + B.titlePadX - Ds, y: r.box.y + 4, width: Math.max(1, this.titleWidthOf(e, o)) + 2 * Ds, height: B.title - 8 };
    if (s.type === "column") {
      const i = r.columns.find((c) => c.id === e), a = i ? this.columnLabelRect(i, r.box, o, !1) : null;
      return a ? Xe(a, Ds) : this.partRect(e);
    }
    if (s.type === "row") {
      const i = r.box.rows.find((a) => a.global === e);
      return i ? { x: r.box.x, y: r.box.y + i.y, width: this.extentAt(r.box, o).width, height: B.row } : void 0;
    }
    return this.partRect(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), r = [], o = [], i = (c, l) => r.push({ x: c - Kn, y: l - Kn, width: 2 * Kn, height: 2 * Kn });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const u = l.box, h = this.extentAt(u, s), d = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (r.push({ x: u.x + B.titlePadX - 2, y: u.y + 6, width: f + 4, height: B.title - 12 }), d?.mark && i(u.x + B.titlePadX + f + B.markGap, u.y + B.title / 2), d?.badge) {
        const k = dn(d.badge, this.env.measure);
        r.push({ x: u.x + h.width - B.badgeInset + 8 - k, y: u.y + B.title / 2 - 10, width: k, height: 20 });
      }
      const p = u.x, m = u.y, x = p + h.width, b = m + h.height;
      o.push([
        { x: p, y: m },
        { x, y: m },
        { x, y: b },
        { x: p, y: b },
        { x: p, y: m }
      ]);
      const w = [m + B.title, m + u.rowsTop, ...u.rows.filter((k) => s.lasting.exists.has(k.global)).map((k) => m + k.y + B.row)];
      for (const k of w) k < b && o.push([{ x: p, y: k }, { x, y: k }]);
      for (const k of u.columns) s.lasting.exists.has(k.global) && o.push([{ x: p + k.x + k.width, y: m + B.title }, { x: p + k.x + k.width, y: b }]);
      for (const k of l.columns)
        if (s.drawn.has(k.id)) {
          for (const v of [!1, !0]) {
            const y = this.columnLabelRect(k, u, s, v);
            y && r.push(Xe(y, 2));
          }
          s.objects.get(k.id)?.mark && u.band && i(u.x + k.box.x + k.box.width / 2, u.y + u.bandY + B.band / 2);
        }
      for (const k of l.rows)
        s.drawn.has(k.id) && s.objects.get(k.id)?.mark && i(u.x + B.gutter / 2, u.y + k.box.y + B.row / 2);
      for (const k of l.cells) {
        if (!s.drawn.has(k.id)) continue;
        const v = s.lasting.tables.get(c)?.values, y = v?.has(k.id) ? v.get(k.id) : void 0, $ = y === void 0 ? 0 : $t(y, this.env.measure), O = s.moment.updates.get(k.id), _ = O?.previous ? $t(O.previous.value, this.env.measure) : 0, z = $ + (_ > 0 ? _ + ($ > 0 ? B.oldGap : 0) : 0);
        if (z > 0) {
          const P = k.align === "right" ? k.alignedX() - z : k.alignedX();
          r.push({ x: P - 2, y: k.rect.y + k.rect.height / 2 - oe.value.line / 2, width: z + 4, height: oe.value.line });
        }
        s.objects.get(k.id)?.mark && i(k.rect.x + Ct.inset, k.rect.y + k.rect.height - Ct.inset);
      }
    }
    const a = { rects: r, lines: o };
    return this.obstacleCache.set(e, a), a;
  }
  draw(e, n) {
    for (const [s, r] of this.parts) {
      const o = r.box, i = ci(o, (c) => e.rows.get(c) ?? 0, (c) => e.columns.get(c) ?? 0);
      r.frame.draw(e.objects.get(s), i.width, i.height, i.shares), D(r.clip, "d", Qe(o.x, o.y, i.width, i.height, B.radius));
      const a = o.y + i.height - B.bottom;
      for (const c of r.columns) c.draw(e.objects.get(c.id), a);
      for (const c of r.rows) c.draw(e.objects.get(c.id), i.width);
      for (const c of r.cells) c.draw(e.objects.get(c.id), e.cells.get(c.id));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class gb {
  constructor(e) {
    this.scene = e, this.model = new Rr(e), this.machine = new _s(this.model.index, e.steps, tc(this.model));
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
    return e < 0 ? ii(this.model, this.machine, -1, 0, r, !1) : lb(this.model, this.machine, e, n, s, r);
  }
  leaving(e, n, s) {
    return ii(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new mb(this, e);
  }
}
function Wt(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function bb(t) {
  return Wt({ ...t, align: t.align ?? "left" });
}
function vb(t) {
  return Wt({ ...t, align: t.align ?? "left" });
}
function yb(t) {
  const { columns: e, rows: n, ...s } = t;
  return { ...Wt({ ...s }), columns: e.map(bb), rows: n.map((r) => Wt({ ...r, cells: { ...r.cells } })) };
}
function wb(t) {
  const { addColumn: e, insert: n, cells: s, ...r } = t, o = Wt({ ...r });
  return n && (o.insert = Wt({ ...n, cells: { ...n.cells } })), s && (o.cells = { ...s }), e && (o.addColumn = vb(e)), o;
}
function xb(t) {
  const { apply: e, ...n } = t, s = Wt({ ...n });
  return e && (s.apply = e.map(wb)), s;
}
function kb(t) {
  const e = {
    version: 1,
    template: "table",
    title: t.title,
    tables: t.tables.map(yb),
    steps: t.steps.map(xb)
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const $b = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(oe.title.size)}px; font-weight: ${String(oe.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(oe.column.size)}px; font-weight: ${String(oe.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(oe.sub.size)}px; font-weight: ${String(oe.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(oe.value.size)}px; font-weight: ${String(oe.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Mb = ya({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: tb,
  css: $b,
  normalise: kb,
  check: (t, e, n) => {
    ab(t, e, n);
  },
  size: (t) => Ug(t),
  engine: (t) => new gb(t)
}), _b = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Og,
  table: Mb
}, Symbol.toStringTag, { value: "Module" })), Rn = new Map(Object.values(_b).map((t) => [t.name, t])), sc = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"], Kt = "http://www.w3.org/2000/svg";
class Sb {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = fr();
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
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: Be(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, r) {
    if (e < 0) return this.base([]);
    const o = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = Lt(n, r);
    i !== void 0 && a > 0 && o.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = st(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && o.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(o);
  }
  leaving(e, n, s) {
    const r = this.scene.steps[e]?.title, o = Lt(n, s);
    return this.base(r !== void 0 && o > 0 ? [{ key: `title:${String(e)}`, step: e, text: r, opacity: o }] : []);
  }
  createView(e) {
    return new zb(this.scene, e);
  }
}
const Xt = { x: 0, y: 0, width: 420, height: 160 };
class zb {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(Kt, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Kt, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Kt, "g"), this.world.appendChild(this.content);
    const r = s.createElementNS(Kt, "rect");
    r.setAttribute("x", "0"), r.setAttribute("y", "0"), r.setAttribute("width", String(Xt.width)), r.setAttribute("height", String(Xt.height)), r.setAttribute("rx", "14"), r.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(r);
    const o = s.createElementNS(Kt, "text");
    o.setAttribute("x", String(Xt.width / 2)), o.setAttribute("y", "70"), o.setAttribute("class", "rv-placeholder-title"), o.textContent = e.title, this.content.appendChild(o);
    const i = s.createElementNS(Kt, "text");
    i.setAttribute("x", String(Xt.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Xt }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Xt }], lines: [] };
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
const Eb = { drawn: Rn, named: sc };
function rc(t) {
  return gp(t, Eb);
}
function Ob(t) {
  const e = Rn.get(t.template);
  return e ? e.engine(t) : new Sb(t);
}
function oc(t) {
  return new bp(t, Ob);
}
function ic(t) {
  const e = rc(t);
  if (!e.ok) throw new pi(e.issues, e.warnings);
  return oc(e.value);
}
function Kb(t) {
  const e = ic(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const Tb = `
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
  font-family: ${sr};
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
.rv-root text { font-family: ${sr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${za}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${H.frameTitle.size}px; font-weight: ${H.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${H.stubName.size}px; font-weight: ${H.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${H.label.size}px; font-weight: ${H.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${H.sublabel.size}px; font-weight: ${H.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${H.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${H.groupLabel.size}px; font-weight: ${H.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${H.edgeLabel.size}px; font-weight: ${H.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${H.badge.size}px; font-weight: ${H.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${H.title.size}px; font-weight: ${H.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${H.callout.size}px; font-weight: ${H.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function Ab(t) {
  return Tb.replace(/PREFIX/g, t);
}
const ac = {
  maxScale: le.maxScale,
  pad: le.pad
};
function cc(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Fs(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), r = Math.max(1, e.height - e.top - 2 * e.pad), o = s / Math.max(1, n.width), i = r / Math.max(1, n.height), a = ac.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(o, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Ib(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const r = cc(s), o = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: o };
  const a = r.x + e.zoom * (t.cx - e.cx) / (1 - i), c = r.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - r.x) / t.zoom + t.cx, u = (c - r.y) / t.zoom + t.cy;
  return { cx: l - (a - r.x) / o, cy: u - (c - r.y) / o, zoom: o };
}
function $n(t, e) {
  const n = cc(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Ws(t, e, n, s) {
  const r = $n(t, e);
  return { x: r.x + n * r.scale, y: r.y + s * r.scale };
}
const Me = {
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
class Pb {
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
    const s = /* @__PURE__ */ new Set(), r = Fa(n);
    for (const o of e) {
      s.add(o.key);
      let i = this.titles.get(o.key);
      if (!i) {
        const a = T(this.doc, "g", {}, this.titleLayer), c = T(this.doc, "rect", { class: "rv-title-rule", x: _e.titleX, y: _e.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new rt(this.doc, a, "rv-title-text", H.title, this.measure) }, this.titles.set(o.key, i);
      }
      i.text.set(o.text, { x: _e.titleX + 13, y: _e.titleY, anchor: "start", width: r, line: H.title.line }), D(i.rule, "height", Math.max(1, i.text.lineCount()) * H.title.line - 4), X(i.root, o.opacity);
    }
    for (const [o, i] of this.titles)
      s.has(o) || (i.root.remove(), this.titles.delete(o));
  }
  noteSize(e, n = _e.noteMax) {
    const s = Tt(e, H.callout, n, this.measure);
    let r = 0;
    for (const o of s) r = Math.max(r, this.measure.width(o, H.callout));
    return { width: Math.ceil(r) + 2 * _e.notePadX, height: s.length * H.callout.line + 2 * _e.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, r, o, i = []) {
    const a = Me.bigShare * o.width * o.height, c = i.filter((u) => u.width * u.height <= a);
    let l = null;
    return [_e.noteMax, ...Me.narrower.filter((u) => u < _e.noteMax)].forEach((u, h) => {
      if (l && l.score < Me.cover) return;
      const d = this.placeWrapped(e, u, n, s, r, o, c), f = d.score + h * Me.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: _e.noteMax };
  }
  placeWrapped(e, n, s, r, o, i, a) {
    const c = this.noteSize(e, n), l = c.width, u = c.height, h = s.x + s.width / 2, d = s.y + s.height / 2, f = ($) => Math.max(i.x, Math.min(i.x + i.width - l, $)), p = ($) => Math.max(i.y, Math.min(i.y + i.height - u, $)), m = [];
    for (const $ of Me.rings) {
      const O = _e.noteGap + $;
      for (const _ of Me.angles) {
        const z = Math.cos(_ * Math.PI / 180), P = -Math.sin(_ * Math.PI / 180), G = Math.min(
          Math.abs(z) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(z) : 1 / 0,
          Math.abs(P) > 1e-6 ? (s.height / 2 + O + u / 2) / Math.abs(P) : 1 / 0
        );
        m.push([f(h + z * G - l / 2), p(d + P * G - u / 2)]);
      }
    }
    const x = Math.min(Me.grid, Math.max(Me.gridMin, Math.round(Math.min(i.width, i.height) / Me.gridCells)));
    for (let $ = i.y; $ <= i.y + i.height - u; $ += x)
      for (let O = i.x; O <= i.x + i.width - l; O += x) m.push([O, $]);
    const b = ($) => Vt($, s) >= 0.5 * Math.min($.width * $.height, s.width * s.height), w = r.rects.filter(($) => !b($)), k = [];
    for (const $ of r.lines)
      for (let O = 0; O + 1 < $.length; O++) {
        const _ = $[O], z = $[O + 1];
        k.push([_.x, _.y, z.x, z.y]);
      }
    let v = m[0] ?? [h, d], y = 1 / 0;
    return m.forEach(([$, O], _) => {
      const z = { x: $, y: O, width: l, height: u }, P = Math.max($, Math.min(h, $ + l)), G = Math.max(O, Math.min(d, O + u)), K = Math.max(s.x, Math.min(P, s.x + s.width)), F = Math.max(s.y, Math.min(G, s.y + s.height));
      let V = _ * Me.order + Math.hypot(P - K, G - F) * Me.length;
      Vt(z, s) > 0 && (V += Me.forbid);
      for (const ce of a) (Vt(z, ce) > 0 || Vt(ce, s) === 0 && gn(P, G, K, F, ce)) && (V += Me.forbid);
      for (const ce of o) {
        if (V >= y) return;
        Vt(z, ce.bubble) > 0 && (V += Me.forbid), gn(P, G, K, F, ce.bubble) && (V += Me.forbid);
        const [ae, ee, ie, ke] = ce.leader;
        gn(ae, ee, ie, ke, z) && (V += Me.forbid);
      }
      let se = 0, xe = 0;
      for (const ce of w) {
        if (V >= y) return;
        const ae = Vt(z, ce);
        ae > 0 && (se += ae, xe++), gn(P, G, K, F, ce) && (V += Me.leaderText);
      }
      se > 0 && (V += Me.cover + xe * Me.object + se * Me.area);
      for (const [ce, ae, ee, ie] of k) {
        if (V >= y) return;
        gn(ce, ae, ee, ie, z) && (V += Me.line);
      }
      V < y && (y = V, v = [$, O]);
    }), { score: y, placement: { dx: v[0] - h, dy: v[1] - d, width: l, height: u, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, r = e.y + e.height / 2, o = s + n.dx, i = r + n.dy, a = Math.max(o, Math.min(s, o + n.width)), c = Math.max(i, Math.min(r, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), u = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, u];
  }
  drawNote(e, n, s) {
    let r = this.notes.get(e.key);
    if (!r) {
      const f = T(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [w, k] of this.notes) li(w, e.key) > 0 && (p === null || li(w, this.keyOf(p)) < 0) && (p = k.root);
      this.noteLayer.insertBefore(f, p);
      const m = T(this.doc, "line", { class: "rv-note-leader" }, f), x = T(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = T(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      r = { root: f, box: b, leader: m, dot: x, text: new rt(this.doc, f, "rv-note-text", H.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, r);
    }
    const o = n.x + n.width / 2, i = n.y + n.height / 2, a = o + s.dx, c = i + s.dy;
    D(r.box, "x", a), D(r.box, "y", c), D(r.box, "width", s.width), D(r.box, "height", s.height), r.text.set(e.text, { x: a + _e.notePadX, y: c + _e.notePadY, anchor: "start", width: s.wrap + 1, line: H.callout.line });
    const l = Math.max(a, Math.min(o, a + s.width)), u = Math.max(c, Math.min(i, c + s.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return D(r.leader, "x1", l), D(r.leader, "y1", u), D(r.leader, "x2", h), D(r.leader, "y2", d), D(r.dot, "cx", h), D(r.dot, "cy", d), X(r.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function li(t, e) {
  const n = t.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r), s = e.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r);
  for (let r = 0; r < Math.max(n.length, s.length); r++) {
    const o = n[r], i = s[r];
    if (o !== i)
      return o === void 0 ? -1 : i === void 0 ? 1 : typeof o == "number" && typeof i == "number" ? o - i : String(o) < String(i) ? -1 : 1;
  }
  return 0;
}
function lc(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: gm(t),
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
const Rb = ["light", "dark", "auto"], Cb = ["full", "reduced", "auto"], ui = ["step", "error", "select", "interact"], hi = mi([]);
let jb = 0;
const Nb = 16 / 9;
class Zr {
  constructor(e, n, s, r, o) {
    this.host = e, this.program = o ?? ic(s);
    const i = r.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = di(r.theme ?? "auto"), this.motionSetting = fi(r.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++jb)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Ab(this.prefix), ...[...Rn.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(Ea, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = T(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Pb(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = hi;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Nb;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), r = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    D(r.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(r.element), s.view.destroy()) : this.stage.appendChild(r.element), this.views.set(e.index, { view: r, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : hi, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = di(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = fi(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !ui.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${ui.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, vc(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = Ss(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: ac.pad };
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
    const r = e >= 0 ? this.program.at(e).step : -1, o = n.engine.frame(r, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, o, r, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, u = l ? st(c, this.t) : 1, h = [...o.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [b, w] of this.views)
      b !== n.index && b !== f?.index && D(w.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const b = this.views.get(f.index);
      if (b) {
        const w = this.program.at(e - 1).step, k = f.engine.leaving(w, this.t, this.motion), v = this.viewport(f), y = Fs(b.view.bounds(k.common.camera.to, { step: w, frame: k }), v);
        this.place(b, y, 1, v), D(b.view.element, "visibility", null), X(b.view.element, 1 - u), b.view.draw(k, { zoom: y.zoom, fromZoom: y.zoom, toZoom: y.zoom, p: 1 }), h.push(...k.common.titles.map(($) => ({ ...$, opacity: $.opacity * (1 - u) })));
        for (const $ of k.common.callouts) d.push({ frame: { ...$, opacity: $.opacity * (1 - u) }, placed: b, at: { step: w, frame: k }, camera: y, target: y, viewport: v });
      }
    }
    const p = o.common.camera.p, m = this.running && !l && o.common.camera.fade >= 1 && p > 0 && p < 1, x = m ? a.from : a.view;
    this.place(s, x, o.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), D(s.view.element, "visibility", null), X(s.view.element, u), s.view.draw(o, { zoom: x.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, o.common.camera.fade, i), this.hud.drawTitles(h, this.width);
    for (const b of o.common.callouts) {
      const w = b.step === r ? a.to : a.from;
      d.push({ frame: b, placed: s, at: { step: r, frame: o }, camera: a.view, target: w, viewport: i });
    }
    return this.drawNotes(d), o.loops === !0;
  }
  cameraFor(e, n, s, r) {
    const o = n.common.camera, i = Fs(e.bounds(o.from, { step: s - 1, frame: n }), r), a = Fs(e.bounds(o.to, { step: s, frame: n }), r);
    return { view: Ib(i, a, o.p, r), from: i, to: a };
  }
  place(e, n, s, r) {
    const o = $n(n, r);
    D(e.view.world, "transform", ht(o.x, o.y, o.scale)), X(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const r = $n(e.from, e.viewport), o = $n(e.view, e.viewport), i = o.scale / r.scale, a = o.x - i * r.x, c = o.y - i * r.y;
      n = `translate(${S(a)}px, ${S(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = ht(-a / i, -c / i, 1 / i);
    }
    D(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, r) {
    if (s >= 1) return;
    const o = e.view.content.cloneNode(!0), i = $n(n, r), a = T(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: ht(i.x, i.y, i.scale) });
    X(a, 1 - s), a.appendChild(o), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, r) {
    const o = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(o);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(o, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (w) => {
      const k = Ws(s, r, w.x, w.y);
      return { x: k.x, y: k.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = u.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((w) => w.map((k) => Ws(s, r, k.x, k.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, _e.titleMax + 40), height: _e.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, x = [], b = (c?.focus ?? []).flatMap((w) => {
      const k = u.anchor(w, h);
      return k ? [d(k)] : [];
    });
    return l.forEach((w, k) => {
      const v = u.anchor(w.at, h);
      if (!v) return;
      const y = d(v), $ = this.hud.place(w.text, y, p, x, m, b);
      x.push({ bubble: { x: y.x + y.width / 2 + $.dx, y: y.y + y.height / 2 + $.dy, width: $.width, height: $.height }, leader: this.hud.leader(y, $) }), a.set(`callout:${String(n)}:${String(k)}`, $);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const r = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), o = s.placed.view.anchor(s.frame.at, s.at);
      if (!r || !o) continue;
      const i = Ws(s.camera, s.viewport, o.x, o.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: o.width * s.camera.zoom, height: o.height * s.camera.zoom }, r), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function di(t) {
  if (!Rb.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function fi(t) {
  if (!Cb.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Zb(t, e, n, s) {
  if (!(t instanceof Zr)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function Lb(t, e, n, s = {}) {
  return new Zr(t, e, n, s, oc(n));
}
function Db(t, e, n, s = {}) {
  return new Zr(t, e, n, s);
}
function Xb(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Db(lc(t.ownerDocument), t, e, n);
}
const Fb = 900;
function Us(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Gs() {
  return [...Rn.keys()];
}
function Wb(t) {
  const e = [];
  if (!Us(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Te(Gs())}.` });
  else if (!Rn.has(n)) {
    const s = sc.includes(n), r = s ? void 0 : qe(n, Gs());
    e.push({
      path: "template",
      message: s ? `The template ${E(n)} is not drawn by this build of the library.` : `Unknown template ${E(n)}.`,
      hint: `${r ? `${r} ` : ""}This build draws: ${Te(Gs())}.`
    });
  }
  if (!Us(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    Bb.has(s) || e.push({ path: en([s]), message: `A visual has no field ${E(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${E(s)} into "data" if it belongs to the scene, or remove it.` });
  return Us(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Ub(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Gb = /* @__PURE__ */ new Set(["template", "steps"]), Bb = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Hb(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return Gb.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Bs(t) {
  return t.map((e) => ({ ...e, path: Hb(e.path) }));
}
function Vb(t) {
  const e = Wb(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = rc(Ub(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Bs(n.warnings) } : { ok: !1, issues: Bs(n.issues), warnings: Bs(n.warnings) };
}
function Jb(t, e, n, s) {
  const r = Vb(n);
  if (!r.ok) throw new pi(r.issues, r.warnings);
  const o = s.theme, i = Lb(t, e, r.value, { theme: o, step: -1 }), a = s.fullLength === !0 ? null : Fb;
  return {
    viz: i,
    goTo(c, l) {
      Zb(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function Yb(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return Jb(lc(t.ownerDocument), t, e, n);
}
export {
  pi as VizValidationError,
  Xb as createViz,
  Kb as listSteps,
  Yb as mount,
  rc as validateScene,
  Vb as validateVisual
};
