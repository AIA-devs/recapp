const ru = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function cn(e) {
  let t = "";
  for (const n of e)
    typeof n == "number" ? t += `[${n}]` : ru.test(n) ? t += t === "" ? n : `.${n}` : t += `[${JSON.stringify(n)}]`;
  return t;
}
class Zi {
  errors;
  warnings;
  prefix;
  constructor(t = [], n = [], s = []) {
    this.prefix = t, this.errors = n, this.warnings = s;
  }
  error(t, n, s) {
    this.errors.push(yr([...this.prefix, ...t], n, s));
  }
  warn(t, n, s) {
    this.warnings.push(yr([...this.prefix, ...t], n, s));
  }
  child(t) {
    return new Zi([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function yr(e, t, n) {
  const s = { path: cn(e), message: t };
  return n !== void 0 && (s.hint = n), s;
}
class Di extends Error {
  issues;
  warnings;
  constructor(t, n = []) {
    const s = t[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = n;
  }
}
function au(e, t) {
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
function mt(e) {
  return e > 0 ? e >= 1 ? 1 : e : 0;
}
function Rt(e, t, n) {
  return e + (t - e) * n;
}
function me(e, t, n) {
  return { from: e, to: t, p: e === t ? 1 : n };
}
const cu = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], lu = ["insert", "update", "delete", "addColumn", "removeColumn"], zt = {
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
function Fi(e = []) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of cu) t.set(s, n++);
  for (const s of e) t.has(s) || t.set(s, n++);
  for (const s of lu) t.set(s, n);
  return n++, t.set("scene", n), t;
}
const hu = Fi();
function Oc(e, t = {}) {
  const n = t.retiming ?? /* @__PURE__ */ new Map(), s = t.motion ?? "full", o = t.kinds ?? hu, i = e.some((v) => v.timing.at === "lead") ? zt.lead : 0, r = e.some((v) => v.kind === "appear") ? i + zt.main : i, a = /* @__PURE__ */ new Map();
  let c = r, l = r, h = r, u = !0;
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
        a.set(v.id, { seed: v, start: r, duration: y.segments.reduce((S, O) => S + O.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: c, duration: y.duration }), c += y.duration;
        break;
      case "packet":
        !u && !y.withPrevious && (l = h), u = !1, a.set(v.id, { seed: v, start: l, duration: y.duration }), h = Math.max(h, l + y.duration);
        break;
    }
  }
  for (const [v, y] of n) {
    const S = a.get(v);
    S && (S.start = y);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, y) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, y));
  };
  for (const v of a.values()) {
    const y = v.seed.timing;
    if ((y.at === "packet" || y.at === "message") && f(y.arrives ?? null, v.start + v.duration), y.at === "mover") {
      let S = v.start;
      for (const O of y.segments) {
        S += O.duration;
        for (const M of O.arrives) f(M, S);
      }
      f(y.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const y = v.seed.waitFor;
    if (y === void 0) continue;
    const S = d.get(y);
    S !== void 0 && (p.add(v.seed.id), v.duration = zt.wait, n.has(v.seed.id) || (v.start = S));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = i), v.duration = zt.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, b = [...a.values()].sort((v, y) => v.start - y.start || m(v.seed) - m(y.seed) || v.seed.stepOrder - y.seed.stepOrder || v.seed.sceneOrder - y.seed.sceneOrder || uu(v.seed.id, y.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let g = 0, $ = 1 / 0, x = -1 / 0;
  for (const v of b)
    g = Math.max(g, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && ($ = Math.min($, v.start), x = Math.max(x, v.start + v.duration));
  return {
    motion: s,
    actions: b,
    byId: new Map(b.map((v) => [v.id, v])),
    runEnd: g,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: $ === 1 / 0 ? null : { p0: $, p1: x }
  };
}
function uu(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function oe(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : mt((t - e.start) / e.duration) : 1;
}
function du(e, t, n) {
  if (n < t.start) return null;
  const s = e.runEnd;
  if (n < s || e.packetSpan === null) return n - t.start;
  const { p0: o, p1: i } = e.packetSpan, r = s + zt.pause;
  if (n < r) return n - t.start;
  const a = i - o + zt.pause, c = Math.floor((n - r) / a), l = t.start - o, h = n - (r + c * a) - l;
  return h >= 0 ? h : c > 0 ? h + a : n - t.start;
}
function fu(e) {
  return e === "reduced" ? zt.reduced : zt.leave;
}
function _n(e, t) {
  return 1 - mt(e / (t === "reduced" ? zt.reduced : zt.leave));
}
const Y = {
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
}, se = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function hi(e) {
  const t = Object.values(e).filter((s) => typeof s == "number");
  return Object.entries(e).filter(([s, o]) => t.indexOf(+s) === -1).map(([s, o]) => o);
}
function wr(e, t = "|") {
  return e.map((n) => Ic(n)).join(t);
}
function ui(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class pu {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function Wi(e) {
  return new pu(e);
}
function mu(e) {
  return e == null;
}
function Gi(e) {
  const t = e.startsWith("^") ? 1 : 0, n = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, n);
}
function gu(e, t) {
  const n = e / t, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function pn(e, t, n) {
  Object.defineProperty(e, t, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function zc(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function Ge(e) {
  return zc(e._zod.def) ?? e._zod.def.shape;
}
function Tc(e, t, n) {
  Object.defineProperty(e, t, {
    get() {
      const s = n();
      return pn(this, t, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Pc(e, t, n) {
  t in e ? pn(e, t, n) : e[t] = n;
}
function En(e, t, n, s) {
  const o = Ge(t);
  for (const i of n) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? Tc(e, i, () => {
      const a = t._zod.def.shape[i];
      return s ? s(a, i) : a;
    }) : Pc(e, i, s ? s(r.value, i) : r.value));
  }
}
function bu(e, t) {
  for (const n of Reflect.ownKeys(t)) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.enumerable && (s.get ? Tc(e, n, () => t[n]) : Pc(e, n, s.value));
  }
}
function ge(...e) {
  const t = {};
  for (const n of e) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(t, s);
  }
  return Object.defineProperties({}, t);
}
function vu(e) {
  return JSON.stringify(e);
}
function yu(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Ac = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function Qs(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const wu = /* @__PURE__ */ Wi(() => {
  if (ze.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const e = Function;
    return new e(""), !0;
  } catch {
    return !1;
  }
});
function Gn(e) {
  if (Qs(e) === !1)
    return !1;
  const t = e.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const n = t.prototype;
  return !(Qs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Rc(e) {
  return Gn(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const xu = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Hn(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function mn(e, t, n) {
  const s = new e._zod.constr(t ?? e._zod.def);
  return (!t || n?.parent) && (s._zod.parent = e), s;
}
function rt(e) {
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
function Ic(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function ku(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const Cc = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, $u = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Mu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return En(i, e, zo(e, t)), mn(e, ge(n, { shape: i, checks: [] }));
}
function zo(e, t) {
  const n = Ge(e), s = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && s.push(o);
  }
  return s;
}
function Su(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(zo(e, t)), r = {};
  return En(r, e, Reflect.ownKeys(Ge(e)).filter((a) => !i.has(a))), mn(e, ge(n, { shape: r, checks: [] }));
}
function _u(e, t) {
  if (!Gn(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = e._zod.def.checks;
  if (n && n.length > 0) {
    const o = Ge(e);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return mn(e, ge(e._zod.def, { shape: jc(e, t) }));
}
function jc(e, t) {
  const n = {};
  return En(n, e, Reflect.ownKeys(Ge(e))), bu(n, t), n;
}
function Eu(e, t) {
  if (!Gn(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return mn(e, ge(e._zod.def, { shape: jc(e, t) }));
}
function Ou(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  En(n, e, Reflect.ownKeys(Ge(e))), En(n, t, Reflect.ownKeys(Ge(t)));
  const s = ge(e._zod.def, {
    shape: n,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return mn(e, s);
}
function xr(e, t, n, s = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(zo(t, n)) : void 0, c = {};
  return En(c, t, Reflect.ownKeys(Ge(t)), e && ((l, h) => a && !a.has(h) ? l : new e({ type: "optional", innerType: l }))), mn(t, ge(t._zod.def, { shape: c, checks: [] }));
}
function zu(e, t, n) {
  const s = n ? new Set(zo(t, n)) : void 0, o = {};
  return En(o, t, Reflect.ownKeys(Ge(t)), (i, r) => (
    // overwrite with non-optional
    s && !s.has(r) ? i : new e({ type: "nonoptional", innerType: i })
  )), mn(t, ge(t._zod.def, { shape: o }));
}
function De(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function Tu(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Ln(e, t) {
  return t.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(e), n;
  });
}
function Jn(e) {
  return typeof e == "string" ? e : e?.message;
}
function kr(e) {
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
function di(e, t, n) {
  var s;
  for (let o = t; o < e.length; o++)
    (s = e[o]).schema ?? (s.schema = n);
}
function ln(e, t, n) {
  var s;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = e).schema ?? (s.schema = e.inst) : e.schema = e.inst);
  const i = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, r = e.message ? e.message : Jn(e.inst?._zod.def?.error?.(e)) ?? Jn(i?.(e)) ?? Jn(t?.error?.(e)) ?? Jn(n.customError?.(e)) ?? Jn(n.localeError?.(e)) ?? "Invalid input", a = {};
  for (const c of Object.keys(e))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = e[c]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = e.input), a;
}
const Pu = /[\uD800-\uDBFF]/;
function Hi(e) {
  const t = e.length;
  if (!Pu.test(e))
    return t;
  let n = t;
  for (let s = 0; s < t - 1; s++)
    (e.charCodeAt(s) & 64512) === 55296 && (e.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Bi(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function Au(e) {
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
function ps(...e) {
  const [t, n, s] = e;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: n,
    inst: s
  } : { ...t };
}
function Ru(e, t) {
  for (const n in t) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.get ? Object.defineProperty(e, n, { ...s, enumerable: !1 }) : Iu(e, n, s.value);
  }
}
function hn(e, t, n, s = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Lc(e, t, n) {
  return hn(e, t, n, !1);
}
function Nc(e, t) {
  for (const n in e) {
    const s = e[n];
    Object.defineProperty(t, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return hn(this, n, s(this));
      },
      set(o) {
        hn(this, n, o);
      }
    });
  }
  return t;
}
function Iu(e, t, n) {
  Object.defineProperty(e, t, {
    configurable: !0,
    get() {
      return this == null ? n : hn(this, t, n.bind(this));
    },
    set(s) {
      hn(this, t, s);
    }
  });
}
function Cu(e, t) {
  const n = Object.getPrototypeOf(e);
  return t in n ? void 0 : n;
}
let Ho, Ye = !1;
const ju = {
  configurable: !0,
  get() {
    Ye = !0;
  }
};
function Mt(e, t, n) {
  const s = Object.getPrototypeOf(e._zod);
  if (t in s && Ho !== e._zod) {
    Ho = void 0;
    return;
  }
  Ho = e._zod, Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, ju);
      const o = Ye;
      Ye = !1;
      try {
        const i = n(this);
        return Ye ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: i }), Ye = Ye || o, i;
      } catch (i) {
        throw delete this[t], Ye = Ye || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function Lu(e, t, n, s) {
  const o = Cu(e, t);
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
const Nu = "~constantCatch";
function Zu(e) {
  const t = () => e;
  return t[Nu] = !0, t;
}
var $r;
const Bo = { value: void 0, enumerable: !1 };
let Mr = "captureStackTrace" in Error ? Error : null;
function Du(e) {
  const t = Mr;
  if (t) {
    const n = t.stackTraceLimit;
    if (typeof n == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return Mr = null, new e();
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
function L(e, t, n, s) {
  const o = {};
  function i(d) {
    this.def = d, this.constr = u, this.traits = /* @__PURE__ */ new Set();
  }
  i.prototype = o;
  const r = n, a = r && /* @__PURE__ */ new WeakSet();
  function c(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(e))
        return;
    } else {
      Bo.value = new i(f);
      try {
        Object.defineProperty(d, "_zod", Bo);
      } finally {
        Bo.value = void 0;
      }
    }
    if (d._zod.traits.add(e), t(d, f), a) {
      const m = Object.getPrototypeOf(d), b = d._zod.constr.prototype;
      let g = m;
      for (; g && g !== b; )
        g = Object.getPrototypeOf(g);
      const $ = g ?? m;
      a.has($) || (a.add($), Ru($, r));
    }
    const p = u.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in d || (d[m] = p[m].bind(d)));
  }
  const l = s?.Parent ?? Object;
  class h extends l {
  }
  Object.defineProperty(h, "name", { value: e });
  function u(d) {
    const f = s?.Parent ? Du(h) : this;
    c(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const b of p)
        b();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(u, "init", { value: c }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(e)
  }), Object.defineProperty(u, "name", { value: e }), u;
}
class Mn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Zc extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
($r = globalThis).__zod_globalConfig ?? ($r.__zod_globalConfig = {});
const ze = globalThis.__zod_globalConfig;
function Ne(e) {
  return e && Object.assign(ze, e), ze;
}
function Fu() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, ui, 2)), e.message;
}
function Wu(e) {
  this._zod.message = e;
}
const Gu = {
  get: Fu,
  set: Wu,
  enumerable: !0,
  configurable: !0
}, Uo = { value: void 0, enumerable: !1 }, Sr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Hu = (e, t) => {
  e.name = "$ZodError", Uo.value = t, Object.defineProperty(e, "issues", Uo), Uo.value = void 0, Object.defineProperty(e, "message", Gu);
  const n = Object.getPrototypeOf(e);
  Sr.has(n) || (Sr.add(n), Object.defineProperty(n, "toString", {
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
}, Bu = L("$ZodError", Hu);
function Uu(e, t, n) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = n()), e[t];
}
function Vu(e, t = (n) => n.message) {
  const n = {}, s = [];
  for (const o of e.issues)
    o.path.length > 0 ? Uu(n, o.path[0], () => []).push(t(o)) : s.push(t(o));
  return { formErrors: s, fieldErrors: n };
}
function qu(e, t = (n) => n.message) {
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
          let c = n, l = 0;
          for (; l < a.length; ) {
            const h = a[l], u = l === a.length - 1;
            if (h === "_errors") {
              u && c._errors.push(t(r)), l++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(c, h) || Object.defineProperty(c, h, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const d = c[h];
            u && d._errors.push(t(r)), c = d, l++;
          }
        }
      }
  };
  return s(e), n;
}
function To(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const Ui = (e) => {
  const t = (n, s, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise)
      throw new Mn();
    if (a.issues.length) {
      const c = new (i?.Err ?? e)(a.issues.map((l) => ln(l, r, Ne())));
      throw Ac(c, i?.callee ?? t), c;
    }
    return a.value;
  };
  return t;
}, Vi = (e) => {
  const t = async (n, s, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (i?.Err ?? e)(a.issues.map((l) => ln(l, r, Ne())));
      throw Ac(c, i?.callee ?? t), c;
    }
    return a.value;
  };
  return t;
}, qi = (e) => (t, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, i = t._zod.run({ value: n, issues: [] }, o);
  if (i instanceof Promise)
    throw new Mn();
  return i.issues.length ? Dc(e, i.issues, o) : { success: !0, data: i.value };
};
function Dc(e, t, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new e(t.map((o) => ln(o, n, Ne()))), t = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, t = void 0, n = void 0;
    }
  };
}
const Xi = (e) => async (t, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: n, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? Dc(e, i.issues, o) : { success: !0, data: i.value };
}, Xu = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Yu = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Ku = ((e, t, n) => {
  const s = e._zod.bag.validator;
  if (s !== void 0) {
    if (s(t) !== Xu)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Ju(e, t, n);
});
function Ju(e, t, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let i;
  if (o ? (s[Yu] = !0, i = o({ value: t, issues: [] }, s)) : i = e._zod.run({ value: t, issues: [] }, s), i instanceof Promise)
    throw new Mn();
  return i.issues.length === 0;
}
const Qu = async (e, t, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, td = (e) => {
  const t = Ui(e), n = (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(s, o, a, To(n, r));
  };
  return n;
}, ed = (e) => {
  const t = Ui(e), n = (s, o, i, r) => t(s, o, i, To(n, r));
  return n;
}, nd = (e) => {
  const t = Vi(e), n = async (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(s, o, a, To(n, r));
  };
  return n;
}, sd = (e) => {
  const t = Vi(e), n = async (s, o, i, r) => await t(s, o, i, To(n, r));
  return n;
}, od = (e) => (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return qi(e)(t, n, o);
}, id = (e) => (t, n, s) => qi(e)(t, n, s), rd = (e) => async (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Xi(e)(t, n, o);
}, ad = (e) => async (t, n, s) => Xi(e)(t, n, s), cd = /^[cC][0-9a-z]{6,}$/, ld = /^[0-9a-z]+$/, hd = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, ud = /^[0-9a-vA-V]{20}$/, dd = /^[A-Za-z0-9]{27}$/, fd = /^[a-zA-Z0-9_-]{21}$/;
function pd(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const md = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, gd = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, _r = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, bd = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, vd = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function yd() {
  return new RegExp(vd, "u");
}
const wd = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, xd = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, kd = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, $d = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Md = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Sd = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, _d = /^https?$/, Ed = /^\+[1-9]\d{6,14}$/, Fc = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Od(e) {
  return new RegExp(`^${e}$`);
}
const zd = /* @__PURE__ */ Od(Fc);
function fi(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Td(e) {
  return new RegExp(`^${fi(e)}$`);
}
function Pd(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${fi({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, s = e.local ? `${n}|${fi({ precision: e.precision })}` : n;
  return new RegExp(`^${Fc}T(?:${s})$`);
}
const Ad = /^[\s\S]{0,}$/, Rd = /^-?\d+$/, Yi = /^-?\d+(?:\.\d+)?$/, Id = /^(?:true|false)$/i, Cd = /^null$/i, jd = /^[^A-Z]*$/, Ld = /^[^a-z]*$/, pe = /* @__PURE__ */ L("$ZodCheck", (e, t) => {
  var n;
  e._zod ?? (e._zod = {}), e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Ki = (e) => {
  const t = e.value;
  return !mu(t) && t.length !== void 0;
}, to = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Wc = /* @__PURE__ */ L("$ZodCheckLessThan", (e, t) => {
  pe.init(e, t);
  const n = to[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value <= t.value : s.value < t.value) || s.issues.push({
      origin: to[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), Gc = /* @__PURE__ */ L("$ZodCheckGreaterThan", (e, t) => {
  pe.init(e, t);
  const n = to[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value >= t.value : s.value > t.value) || s.issues.push({
      origin: to[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), Nd = /* @__PURE__ */ L("$ZodCheckMultipleOf", (e, t) => {
  pe.init(e, t), e._zod.check = (n) => {
    if (typeof n.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && n.value % t.value === BigInt(0)
    ) : gu(n.value, t.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Zd = /* @__PURE__ */ L("$ZodCheckNumberFormat", (e, t) => {
  pe.init(e, t), t.format = t.format || "float64";
  const n = t.format?.includes("int"), s = n ? "int" : "number", [o, i] = Cc[t.format];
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
}), Dd = /* @__PURE__ */ L("$ZodCheckMaxLength", (e, t) => {
  var n;
  pe.init(e, t), (n = e._zod.def).when ?? (n.when = Ki), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? Hi(o) : i) <= t.maximum)
      return;
    const a = Bi(o);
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
}), Fd = /* @__PURE__ */ L("$ZodCheckMinLength", (e, t) => {
  var n;
  pe.init(e, t), (n = e._zod.def).when ?? (n.when = Ki), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? Hi(o) : i) >= t.minimum)
      return;
    const a = Bi(o);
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
}), Wd = /* @__PURE__ */ L("$ZodCheckLengthEquals", (e, t) => {
  var n;
  pe.init(e, t), (n = e._zod.def).when ?? (n.when = Ki), e._zod.check = (s) => {
    const o = s.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? Hi(o) : i;
    if (r === t.length)
      return;
    const a = Bi(o), c = r > t.length;
    s.issues.push({
      origin: a,
      ...c ? { code: "too_big", maximum: t.length } : { code: "too_small", minimum: t.length },
      inclusive: !0,
      exact: !0,
      input: s.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Po = /* @__PURE__ */ L("$ZodCheckStringFormat", (e, t) => {
  var n, s;
  pe.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (o) => {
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
}), Gd = /* @__PURE__ */ L("$ZodCheckRegex", (e, t) => {
  Po.init(e, t), e._zod.check = (n) => {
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
}), Hd = /* @__PURE__ */ L("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = jd), Po.init(e, t);
}), Bd = /* @__PURE__ */ L("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = Ld), Po.init(e, t);
}), Ud = /* @__PURE__ */ L("$ZodCheckIncludes", (e, t) => {
  pe.init(e, t);
  const n = Hn(t.includes), s = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n);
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
}), Vd = /* @__PURE__ */ L("$ZodCheckStartsWith", (e, t) => {
  pe.init(e, t);
  const n = new RegExp(`^${Hn(t.prefix)}.*`);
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
}), qd = /* @__PURE__ */ L("$ZodCheckEndsWith", (e, t) => {
  pe.init(e, t);
  const n = new RegExp(`.*${Hn(t.suffix)}$`);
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
}), Xd = /* @__PURE__ */ L("$ZodCheckOverwrite", (e, t) => {
  pe.init(e, t), e._zod.check = (n) => {
    n.value = t.tx(n.value);
  };
});
class Yd {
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
const Kd = {
  major: 4,
  minor: 6,
  patch: 7
}, Tt = /* @__PURE__ */ L("$ZodType", (e, t) => {
  var n;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Kd;
  const s = e._zod.def.checks, o = e._zod.traits.has("$ZodCheck") ? [e, ...s ?? []] : s?.length ? [...s] : [];
  for (const i of o)
    for (const r of i._zod.onattach)
      r(e);
  if (o.length === 0)
    (n = e._zod).deferred ?? (n.deferred = []), e._zod.deferred?.push(() => {
      e._zod.run = e._zod.parse;
    });
  else {
    const i = (a, c, l) => {
      if (a.memo)
        return a;
      let h = De(a), u;
      for (const d of c) {
        if (d._zod.def.when) {
          if (Tu(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Mn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (di(a.issues, f, e), h || (h = De(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          di(a.issues, f, e), h || (h = De(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, r = (a, c, l) => {
      if (De(a))
        return a.aborted = !0, a;
      const h = i(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new Mn();
        return h.then((u) => e._zod.parse(u, l));
      }
      return e._zod.parse(h, l);
    };
    e._zod.run = (a, c) => {
      if (c.skipChecks)
        return e._zod.parse(a, c);
      if (c.direction === "backward") {
        const h = e._zod.parse({ value: a.value, issues: [] }, { ...c, skipChecks: !0 });
        return h instanceof Promise ? h.then((u) => r(u, a, c)) : r(h, a, c);
      }
      const l = e._zod.parse(a, c);
      if (l instanceof Promise) {
        if (c.async === !1)
          throw new Mn();
        return l.then((h) => i(h, o, c));
      }
      return i(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Lc(this, "~standard", Bc(this));
  },
  set "~standard"(e) {
    hn(this, "~standard", e);
  }
}), Hc = (e, t) => e.issues.length ? { issues: e.issues.map((n) => ln(n, t, Ne())) } : { value: e.value };
async function Jd(e, t) {
  const n = { async: !0 };
  return Hc(await e._zod.run({ value: t, issues: [] }, n), n);
}
function Bc(e) {
  return {
    validate: (t) => {
      const n = { async: !1 };
      try {
        const s = e._zod.run({ value: t, issues: [] }, n);
        if (!(s instanceof Promise))
          return Hc(s, n);
      } catch {
      }
      return Jd(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const Ji = /* @__PURE__ */ L("$ZodString", (e, t) => {
  Tt.init(e, t), e._zod.pattern = t.pattern ?? Ad, e._zod.parse = (n, s) => {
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
}), Pt = /* @__PURE__ */ L("$ZodStringFormat", (e, t) => {
  Po.init(e, t), Ji.init(e, t);
}), Qd = /* @__PURE__ */ L("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = gd), Pt.init(e, t);
}), tf = /* @__PURE__ */ L("$ZodUUID", (e, t) => {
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
    t.pattern ?? (t.pattern = _r(s));
  } else
    t.pattern ?? (t.pattern = _r());
  Pt.init(e, t);
}), ef = /* @__PURE__ */ L("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = bd), Pt.init(e, t);
}), Uc = 1, eo = 2;
function Vc(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function nf(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? Vc(e) || eo : sf(e, t);
}
function sf(e, t) {
  if (!t.normalize && t.protocol?.source === _d.source && !/^https?:\/\//i.test(e))
    return Uc;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(e) ?? eo;
    }
    return new URL(e);
  } catch {
    return eo;
  }
}
const of = /[\t\n\r]/g;
function Er(e) {
  return e.replace(of, "");
}
function rf(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function af(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const cf = /* @__PURE__ */ L("$ZodURL", (e, t) => {
  Pt.init(e, t), e._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = nf(s, t);
      if (o === Uc) {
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
      if (o === eo) {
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
        n.value = Er(s);
        return;
      }
      t.hostname && !rf(o, t.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !af(o, t.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), n.value = t.normalize ? o.href : Er(s);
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
}), lf = /* @__PURE__ */ L("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = yd()), Pt.init(e, t);
}), hf = /* @__PURE__ */ L("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? fd : pd(t.length)), Pt.init(e, t);
}), uf = /* @__PURE__ */ L("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = cd), Pt.init(e, t);
}), df = /* @__PURE__ */ L("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = ld), Pt.init(e, t);
}), ff = /* @__PURE__ */ L("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = hd), Pt.init(e, t);
}), pf = /* @__PURE__ */ L("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = ud), Pt.init(e, t);
}), mf = /* @__PURE__ */ L("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = dd), Pt.init(e, t);
}), gf = /* @__PURE__ */ L("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = Pd(t)), Pt.init(e, t);
}), bf = /* @__PURE__ */ L("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = zd), Pt.init(e, t);
}), vf = /* @__PURE__ */ L("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = Td(t)), Pt.init(e, t);
}), yf = /* @__PURE__ */ L("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = md), Pt.init(e, t);
}), wf = /* @__PURE__ */ L("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = wd), Pt.init(e, t);
}), xf = /^[0-9a-fA-F:.]+$/;
function qc(e) {
  return xf.test(e) ? Vc(`http://[${e}]`) : !1;
}
const kf = /* @__PURE__ */ L("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = xd), Pt.init(e, t), e._zod.check = (n) => {
    qc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), $f = /* @__PURE__ */ L("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = kd), Pt.init(e, t);
});
function Mf(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [n, s] = t;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : qc(n);
}
const Sf = /* @__PURE__ */ L("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = $d), Pt.init(e, t), e._zod.check = (n) => {
    Mf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
});
function Xc(e) {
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
const Yc = /^[0-9a-zA-Z+/]*={0,2}$/, _f = /* @__PURE__ */ L("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = Yc), Pt.init(e, t), e._zod.check = (n) => {
    Xc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Qi = /^[A-Za-z0-9_-]*$/;
function Ef(e) {
  if (!Qi.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return Xc(n);
}
const Of = /* @__PURE__ */ L("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = Qi), Pt.init(e, t), e._zod.check = (n) => {
    Ef(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), zf = /* @__PURE__ */ L("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = Ed), Pt.init(e, t);
});
function Tf(e, t = null) {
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
const Pf = /* @__PURE__ */ L("$ZodJWT", (e, t) => {
  Pt.init(e, t), e._zod.check = (n) => {
    Tf(n.value, t.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Kc = /* @__PURE__ */ L("$ZodNumber", (e, t) => {
  Tt.init(e, t), e._zod.pattern = Yi, e._zod.parse = (n, s) => {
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
}), Af = /* @__PURE__ */ L("$ZodNumberFormat", (e, t) => {
  Zd.init(e, t), Kc.init(e, t);
}), Rf = /* @__PURE__ */ L("$ZodBoolean", (e, t) => {
  Tt.init(e, t), e._zod.pattern = Id, e._zod.parse = (n, s) => {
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
}), If = /* @__PURE__ */ L("$ZodNull", (e, t) => {
  Tt.init(e, t), e._zod.pattern = Cd, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), Cf = /* @__PURE__ */ L("$ZodUnknown", (e, t) => {
  Tt.init(e, t), e._zod.parse = (n) => n;
}), jf = /* @__PURE__ */ L("$ZodNever", (e, t) => {
  Tt.init(e, t), e._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: e
  }), n);
});
function Lf(e, t) {
  const n = kr(e._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((i) => i[0])), o = e._zod.parse;
  e._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > s && !r?.skipChecks && r?.direction !== "backward") {
      for (const [c, l] of kr(e._zod.def.checks))
        if (a > c && l._zod.def.when(i)) {
          const h = i.issues.length;
          return l._zod.check(i), i.issues[h].continue = !1, di(i.issues, h, e), i;
        }
    }
    return o(i, r);
  };
}
const Nf = (e) => Array.isArray(e) ? e.length : -1;
function Or(e, t, n) {
  e.issues.length && t.issues.push(...Ln(n, e.issues)), t.value[n] = e.value;
}
const Zf = /* @__PURE__ */ L("$ZodArray", (e, t) => {
  Tt.init(e, t);
  const n = ze.memoizer;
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
    for (let c = 0; c < i.length; c++) {
      const l = i[c], h = t.element._zod.run({
        value: l,
        issues: []
      }, o);
      if (h instanceof Promise)
        r.push(h.then((u) => Or(u, s, c)));
      else if (Or(h, s, c), a && h.issues.length !== 0 && De(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  }, Lf(e, Nf);
});
function no(e, t, n, s, o, i) {
  const r = n in s, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...Ln(n, e.issues));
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
const Df = [];
function Jc(e) {
  const t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), s = n.length ? n : Df, o = s.length ? [...t, ...s] : t;
  for (const r of o)
    if (!e.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = ku(e.shape);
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
function Qc(e, t, n, s, o, i, r) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, u = l.optin, d = l.optout;
  let f = 0;
  for (const p in t) {
    if (r && n.issues.length !== f) {
      if (De(n, f))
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
    const m = l.run({ value: t[p], issues: [] }, s);
    m instanceof Promise ? e.push(m.then((b) => no(b, n, p, t, u, d))) : no(m, n, p, t, u, d);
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
const Ff = /* @__PURE__ */ L("$ZodObject", (e, t) => {
  Tt.init(e, t);
  const n = Object.getOwnPropertyDescriptor(t, "shape"), s = n?.get ? n.get.raw : t.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(t, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(t, "shape", { get: l });
  }
  const o = Wi(() => Jc(t));
  Mt(e, "propValues", (l) => {
    const h = l.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || pn(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const i = Qs, r = t.catchall;
  let a;
  const c = ze.memoizer;
  c?.attach(e), e._zod.parse = (l, h) => {
    a ?? (a = o.value);
    const u = l.value;
    if (!i(u))
      return l.issues.push({
        expected: "object",
        code: "invalid_type",
        input: u,
        inst: e
      }), l;
    l.value = c ? c.alloc(e, l, {}, h) : {};
    const d = [], f = a.shape, p = h?.abortEarly;
    let m = l.issues.length;
    for (const b of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (De(l, m))
          break;
        m = l.issues.length;
      }
      if (b === "__proto__")
        continue;
      const g = f[b], $ = g._zod.optin, x = g._zod.optout, v = g._zod.run({ value: u[b], issues: [] }, h);
      v instanceof Promise ? d.push(v.then((y) => no(y, l, b, u, $, x))) : no(v, l, b, u, $, x);
    }
    return r ? Qc(d, u, l, h, o.value, e, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Wf = /* @__PURE__ */ L("$ZodObjectJIT", (e, t) => {
  Ff.init(e, t);
  const n = e._zod.parse, s = Wi(() => Jc(t)), o = ze.memoizer, i = (f) => {
    const p = s.value, m = p.symbolKeys, b = new Yd(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: m }), g = (y) => `shape[${y}]._zod.run({ value: input[${y}], issues: [] }, ctx)`, $ = (y, S) => `
          let ${y}_ab = false;
          for (let i = 0; i < ${y}.issues.length; i++) {
            const iss = ${y}.issues[i];
            iss.path = iss.path ? [${S}, ...iss.path] : [${S}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${y}_ab = true;
          }
          if (${y}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    b.write("const input = payload.value;");
    const x = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const y of p.allKeys)
      x[y] = `key_${v++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const y of p.allKeys) {
      if (y === "__proto__")
        continue;
      const S = x[y], O = typeof y == "symbol" ? `syms[${m.indexOf(y)}]` : vu(y), M = `${O} in input`, P = f[y], _ = P?._zod?.optin, A = _ !== void 0, R = P?._zod?.optout === "optional";
      if (b.write(`const ${S} = ${g(O)};`), A && R) {
        const G = _ === "optional" ? `${S}_present` : `${S}.value !== undefined || ${S}_present`;
        b.write(`
        const ${S}_present = ${M};
        if (!${S}.issues.length || ${S}_present) {
          if (${S}.issues.length) {${$(S, O)}
          }

          if (${G}) {
            newResult[${O}] = ${S}.value;
          }
        }

      `);
      } else A ? (b.write(`
        if (${S}.issues.length) {${$(S, O)}
        }
      `), _ === "defaulted" ? b.write(`newResult[${O}] = ${S}.value;`) : b.write(`
        if (${S}.value !== undefined || ${M}) {
          newResult[${O}] = ${S}.value;
        }
      `)) : b.write(`
        const ${S}_present = ${M};
        if (${S}.issues.length) {${$(S, O)}
        }
        if (!${S}_present && !${S}.issues.length) {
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

        if (${S}_present) {
          newResult[${O}] = ${S}.value;
        }

      `);
    }
    return b.write("payload.value = newResult;"), b.write("return payload;"), b.compile();
  };
  let r;
  const a = Qs, c = !ze.jitless, h = c && wu.value, u = t.catchall;
  let d;
  e._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), u ? Qc([], m, f, p, d, e, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: e
    }), f);
  };
});
function zr(e, t, n, s) {
  for (const i of e)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = e.filter((i) => !De(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: n,
    errors: e.map((i) => i.issues.map((r) => ln(r, s, Ne())))
  }), t);
}
const Gf = /* @__PURE__ */ L("$ZodUnion", (e, t) => {
  Tt.init(e, t), Mt(e, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), Mt(e, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), Mt(e, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), Mt(e, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => Gi(i.source)).join("|")})$`);
    }
  });
  const n = t.options.length === 1 ? t.options[0]._zod.run : null;
  e._zod.parse = (s, o) => {
    if (n)
      return n(s, o);
    let i = !1;
    const r = [];
    for (const a of t.options) {
      const c = a._zod.run({
        value: s.value,
        issues: []
      }, o);
      if (c instanceof Promise)
        r.push(c), i = !0;
      else {
        if (c.issues.length === 0)
          return c;
        r.push(c);
      }
    }
    return i ? Promise.all(r).then((a) => zr(a, s, e, o)) : zr(r, s, e, o);
  };
}), Hf = /* @__PURE__ */ L("$ZodIntersection", (e, t) => {
  Tt.init(e, t), e._zod.parse = (n, s) => {
    const o = n.value, i = t.left._zod.run({ value: o, issues: [] }, s), r = t.right._zod.run({ value: o, issues: [] }, s);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([c, l]) => Tr(n, c, l)) : Tr(n, i, r);
  };
});
function pi(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (Gn(e) && Gn(t)) {
    const n = Object.keys(t), s = Object.keys(e).filter((i) => n.indexOf(i) !== -1), o = { ...e, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of s) {
      if (i === "__proto__")
        continue;
      const r = pi(e[i], t[i]);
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
      const o = e[s], i = t[s], r = pi(o, i);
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
function Tr(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  let o;
  const i = /* @__PURE__ */ new Map(), r = (l, h) => {
    let u;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      o ?? (o = l), u = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const d = String(l.path[0]);
      i.has(d) || i.set(d, l), u = [d];
    } else
      return !1;
    for (const d of u)
      s.has(d) || s.set(d, {}), s.get(d)[h] = !0;
    return !0;
  };
  for (const l of t.issues)
    r(l, "l") || e.issues.push(l);
  for (const l of n.issues)
    r(l, "r") || e.issues.push(l);
  const a = [...s].filter(([, l]) => l.l && l.r).map(([l]) => l);
  if (a.length) {
    const l = o ? a.filter((h) => o.keys.includes(h)) : [];
    l.length && e.issues.push({ ...o, keys: l });
    for (const h of a)
      !l.includes(h) && i.has(h) && e.issues.push(i.get(h));
  }
  const c = pi(t.value, n.value);
  if (!c.valid) {
    if (De(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return e.value = c.data, e;
}
const Bf = /* @__PURE__ */ L("$ZodRecord", (e, t) => {
  Tt.init(e, t);
  const n = ze.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const i = s.value;
    if (!Gn(i))
      return s.issues.push({
        expected: "record",
        code: "invalid_type",
        input: i,
        inst: e
      }), s;
    const r = [], a = t.keyType._zod.values;
    if (a && !t.partial) {
      s.value = n ? n.alloc(e, s, {}, o) : {};
      const c = /* @__PURE__ */ new Set();
      for (const h of a)
        if (typeof h == "string" || typeof h == "number" || typeof h == "symbol") {
          if (c.add(typeof h == "number" ? h.toString() : h), h === "__proto__")
            continue;
          const u = t.keyType._zod.run({ value: h, issues: [] }, o);
          if (u instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (u.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: u.issues.map((p) => ln(p, o, Ne())),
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
            p.issues.length && s.issues.push(...Ln(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Ln(h, f.issues)), s.value[d] = f.value);
        }
      let l;
      for (const h in i)
        if (!c.has(h))
          if (t.mode === "loose") {
            if (h === "__proto__")
              continue;
            s.value[h] = i[h];
          } else
            l = l ?? [], l.push(h);
      l && l.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: e,
        keys: l,
        continue: !0
      });
    } else {
      s.value = n ? n.alloc(e, s, {}, o) : {};
      let c;
      for (const l of Reflect.ownKeys(i)) {
        if (l === "__proto__" || !Object.prototype.propertyIsEnumerable.call(i, l))
          continue;
        let h = t.keyType._zod.run({ value: l, issues: [] }, o);
        if (h instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof l == "string" && Yi.test(l) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? s.value[l] = i[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => ln(p, o, Ne())),
            input: l,
            path: [l],
            inst: e
          });
          continue;
        }
        const d = h.value;
        if (d === "__proto__")
          continue;
        const f = t.valueType._zod.run({ value: i[l], issues: [] }, o);
        f instanceof Promise ? r.push(f.then((p) => {
          p.issues.length && s.issues.push(...Ln(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Ln(l, f.issues)), s.value[d] = f.value);
      }
      c && c.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: e,
        keys: c,
        continue: !0
      });
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  };
}), Uf = /* @__PURE__ */ L("$ZodEnum", (e, t) => {
  Tt.init(e, t);
  const n = hi(t.entries), s = new Set(n);
  e._zod.values = s, Mt(e, "pattern", (o) => {
    const i = hi(o.def.entries).filter((r) => xu.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => Hn(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, i) => {
    const r = o.value;
    return s.has(r) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: r,
      inst: e
    }), o;
  };
}), Vf = /* @__PURE__ */ L("$ZodLiteral", (e, t) => {
  Tt.init(e, t);
  const n = new Set(t.values);
  e._zod.values = n, Mt(e, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? Hn(i) : i ? Hn(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (s, o) => {
    const i = s.value;
    return n.has(i) || s.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: e
    }), s;
  };
}), qf = /* @__PURE__ */ L("$ZodTransform", (e, t) => {
  Tt.init(e, t), e._zod.optin = "optional", ze.memoizer?.guard(e), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Zc(e.constructor.name);
    const o = t.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (n.value = r, n));
    if (o instanceof Promise)
      throw new Mn();
    return n.value = o, n;
  };
});
function Pr(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const tl = /* @__PURE__ */ L("$ZodOptional", (e, t) => {
  Tt.init(e, t), Mt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", Mt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), Mt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Gi(s.source)})?$`) : void 0;
  }), e._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return n;
      const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((i) => Pr(n, i)) : Pr(n, o);
    }
    return t.innerType._zod.run(n, s);
  };
}), Xf = /* @__PURE__ */ L("$ZodExactOptional", (e, t) => {
  tl.init(e, t), Mt(e, "values", (n) => n.def.innerType._zod.values), Mt(e, "pattern", (n) => n.def.innerType._zod.pattern), e._zod.parse = (n, s) => t.innerType._zod.run(n, s);
}), Yf = /* @__PURE__ */ L("$ZodNullable", (e, t) => {
  Tt.init(e, t), Mt(e, "optin", (n) => n.def.innerType._zod.optin), Mt(e, "optout", (n) => n.def.innerType._zod.optout), Mt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Gi(s.source)}|null)$`) : void 0;
  }), Mt(e, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), e._zod.parse = (n, s) => n.value === null ? n : t.innerType._zod.run(n, s);
}), Kf = /* @__PURE__ */ L("$ZodDefault", (e, t) => {
  Tt.init(e, t), e._zod.optin = "defaulted", Mt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = t.defaultValue, n;
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Ar(i, t)) : Ar(o, t);
  };
});
function Ar(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const Jf = /* @__PURE__ */ L("$ZodPrefault", (e, t) => {
  Tt.init(e, t), e._zod.optin = "defaulted", Mt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = t.defaultValue), t.innerType._zod.run(n, s));
}), Qf = /* @__PURE__ */ L("$ZodNonOptional", (e, t) => {
  Tt.init(e, t), Mt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (n, s) => {
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Rr(i, e)) : Rr(o, e);
  };
});
function Rr(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function Ir(e, t, n, s) {
  return t.issues.length ? (e.value = n.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => ln(o, s, Ne()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const tp = /* @__PURE__ */ L("$ZodCatch", (e, t) => {
  Tt.init(e, t), Mt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), Mt(e, "optout", (n) => n.def.innerType._zod.optout), Mt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((i) => Ir(n, i, t, s)) : Ir(n, o, t, s);
  };
}), ep = /* @__PURE__ */ L("$ZodPipe", (e, t) => {
  Tt.init(e, t), Mt(e, "values", (n) => n.def.in._zod.values), Mt(e, "optin", (n) => n.def.in._zod.optin), Mt(e, "optout", (n) => n.def.out._zod.optout), Mt(e, "propValues", (n) => n.def.in._zod.propValues), e._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const i = t.out._zod.run(n, s);
      return i instanceof Promise ? i.then((r) => $s(r, t.in, s)) : $s(i, t.in, s);
    }
    const o = t.in._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => $s(i, t.out, s)) : $s(o, t.out, s);
  };
});
function $s(e, t, n) {
  return e.issues.some((s) => s.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, n);
}
const np = /* @__PURE__ */ L("$ZodReadonly", (e, t) => {
  Tt.init(e, t), Mt(e, "propValues", (n) => n.def.innerType._zod.propValues), Mt(e, "values", (n) => n.def.innerType._zod.values), Mt(e, "optin", (n) => n.def.innerType?._zod?.optin), Mt(e, "optout", (n) => n.def.innerType?._zod?.optout), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(Cr) : Cr(o);
  };
});
function Cr(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const sp = /* @__PURE__ */ L("$ZodCustom", (e, t) => {
  pe.init(e, t), Tt.init(e, t), e._zod.parse = (n, s) => n, e._zod.check = (n) => {
    const s = n.value, o = t.fn(s);
    if (o instanceof Promise)
      return o.then((i) => jr(i, n, s, e));
    jr(o, n, s, e);
  };
});
function jr(e, t, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), t.issues.push(ps(o));
  }
}
class op extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const mi = "~memo", Lr = [];
function el(e) {
  return e !== null && typeof e == "object";
}
function Vo(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const nl = /* @__PURE__ */ new WeakMap(), as = 0, Fs = 1, hs = 2;
function Ws(e, t, n) {
  const s = nl.get(e);
  if (s !== void 0)
    return s ? hs : as;
  if (t.has(e))
    return hs;
  t.add(e);
  let o = as;
  const i = (h) => {
    if (o !== hs && h?._zod) {
      const u = Ws(h, t);
      u > o && (o = u);
    }
  }, r = (h, u) => {
    let d = as;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Fs : p.value?._zod ? Ws(p.value, t) : as;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, c = e._zod.def;
  switch (c.type) {
    case "object": {
      const h = zc(c);
      a(h ? r(h) : Fs), i(c.catchall);
      break;
    }
    case "array":
      i(c.element);
      break;
    case "tuple":
      for (const h of c.items)
        i(h);
      i(c.rest);
      break;
    case "record":
    case "map":
      i(c.keyType), i(c.valueType);
      break;
    case "set":
      i(c.valueType);
      break;
    case "union":
      for (const h of c.options)
        i(h);
      break;
    case "intersection":
      i(c.left), i(c.right);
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
      i(c.innerType);
      break;
    case "pipe":
      i(c.in), i(c.out);
      break;
    case "function":
      i(c.input), i(c.output);
      break;
    // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
    case "lazy": {
      const h = c._cachedInner ?? void 0;
      a(h ? Ws(h, t) : Fs);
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
            i(d);
          else if (Array.isArray(d))
            for (const f of d)
              i(f);
        }
      }
  }
  return t.delete(e), ip(e, o);
}
function ip(e, t) {
  return t !== Fs && nl.set(e, t === hs), t;
}
function rp(e, t) {
  let n = e.buckets.get(t);
  return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
let Ms;
const Ss = [], ap = {
  alloc(e, t, n) {
    const s = Ms;
    if (!s)
      return n;
    Ms = void 0;
    const o = { value: n, issues: null };
    return s.set(t.value, o), Ss.push(o), n;
  },
  guard(e) {
    var t;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const n = e._zod.parse, s = (o, i) => {
        if (i.direction !== "backward" && lp(i, o.value))
          throw new op();
        return n(o, i);
      };
      e._zod.parse = s, e._zod.run === n && (e._zod.run = s);
    });
  },
  attach(e) {
    var t;
    let n, s = !1, o, i;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const r = e._zod.parse, a = (c, l) => {
        if (n === void 0) {
          const g = Ws(e, /* @__PURE__ */ new Set());
          if (g === as)
            return e._zod.parse = r, e._zod.run === a && (e._zod.run = r), r(c, l);
          g === hs || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!el(h))
          return r(c, l);
        let u = l[mi];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[mi] = u);
        let d;
        o === l ? d = i : (d = rp(u, e), o = l, i = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...Vo(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        Ms = d;
        const p = Ss.length, m = r(c, l);
        Ms = void 0;
        const b = Ss.length > p ? Ss.pop() : void 0;
        return m instanceof Promise ? m.then((g) => (b && (b.issues = g.issues.length ? Vo(g.issues) : Lr), g)) : (b && (b.issues = m.issues.length ? Vo(m.issues) : Lr), m);
      };
      e._zod.parse = a, e._zod.run === r && (e._zod.run = a);
    });
  }
};
function cp() {
  return ap;
}
function lp(e, t) {
  const n = e[mi]?.backEdges;
  return n !== void 0 && el(t) && n.has(t);
}
const hp = () => {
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
        const r = o(i.expected), a = Au(i.input), c = o(a, i.input);
        return `Invalid input: expected ${r}, received ${c}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${Ic(i.values[0])}` : `Invalid option: expected one of ${wr(i.values, "|")}`;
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
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${wr(i.keys, ", ")}`;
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
function up() {
  return {
    localeError: hp()
  };
}
var Nr;
class dp {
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
function fp() {
  return new dp();
}
(Nr = globalThis).__zod_globalRegistry ?? (Nr.__zod_globalRegistry = fp());
const cs = globalThis.__zod_globalRegistry;
function sl(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function pp(e, t) {
  return new e(sl({ type: "string", ...rt(t) }));
}
// @__NO_SIDE_EFFECTS__
function mp(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function gp(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function bp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function vp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xp(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kp(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function $p(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Mp(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Sp(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _p(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ep(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Op(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function zp(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Tp(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Pp(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ap(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rp(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ip(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Cp(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function jp(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Lp(e, t) {
  return new e({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Np(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Zp(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Dp(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Fp(e, t) {
  return new e(sl({ type: "number", checks: [], ...rt(t) }));
}
// @__NO_SIDE_EFFECTS__
function Wp(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Gp(e, t) {
  return new e({
    type: "boolean",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Hp(e, t) {
  return new e({
    type: "null",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Bp(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Up(e, t) {
  return new e({
    type: "never",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Zr(e, t) {
  return new Wc({
    check: "less_than",
    ...rt(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function qo(e, t) {
  return new Wc({
    check: "less_than",
    ...rt(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Dr(e, t) {
  return new Gc({
    check: "greater_than",
    ...rt(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Xo(e, t) {
  return new Gc({
    check: "greater_than",
    ...rt(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Fr(e, t) {
  return new Nd({
    check: "multiple_of",
    ...rt(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function ol(e, t) {
  return new Dd({
    check: "max_length",
    ...rt(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function so(e, t) {
  return new Fd({
    check: "min_length",
    ...rt(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function il(e, t) {
  return new Wd({
    check: "length_equals",
    ...rt(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function Vp(e, t) {
  return new Gd({
    check: "string_format",
    format: "regex",
    ...rt(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function qp(e) {
  return new Hd({
    check: "string_format",
    format: "lowercase",
    ...rt(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xp(e) {
  return new Bd({
    check: "string_format",
    format: "uppercase",
    ...rt(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Yp(e, t) {
  return new Ud({
    check: "string_format",
    format: "includes",
    ...rt(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function Kp(e, t) {
  return new Vd({
    check: "string_format",
    format: "starts_with",
    ...rt(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Jp(e, t) {
  return new qd({
    check: "string_format",
    format: "ends_with",
    ...rt(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Xn(e) {
  return new Xd({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function Qp(e) {
  return /* @__PURE__ */ Xn((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function tm() {
  return /* @__PURE__ */ Xn((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function em() {
  return /* @__PURE__ */ Xn((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function nm() {
  return /* @__PURE__ */ Xn((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function sm() {
  return /* @__PURE__ */ Xn((e) => yu(e));
}
// @__NO_SIDE_EFFECTS__
function om(e, t, n) {
  return new e({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...rt(n)
  });
}
// @__NO_SIDE_EFFECTS__
function im(e, t, n) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...rt(n)
  });
}
// @__NO_SIDE_EFFECTS__
function rm(e, t) {
  const n = /* @__PURE__ */ am((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(ps(o, s.value, n._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = s.value), i.inst ?? (i.inst = n), i.continue ?? (i.continue = !n._zod.def.abort), s.issues.push(ps(i));
    }
  }, e(s.value, s)), t);
  return n;
}
// @__NO_SIDE_EFFECTS__
function am(e, t) {
  const n = new pe({
    check: "custom",
    ...rt(t)
  });
  return n._zod.check = e, n;
}
function us(e, ...t) {
  for (const n of t)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && pn(e, s, n[s]);
  return e;
}
function rl(e) {
  let t = e?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: e.processors ?? {},
    metadataRegistry: e?.metadata ?? cs,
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
function un(e, t, n, s, o) {
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: s.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(n, i), !0;
}
function Gt(e, t, n = { path: [], schemaPath: [] }) {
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
    u && (r.ref || (r.ref = u), Gt(u, t, h), t.seen.get(u).isParent = !0);
  }
  const c = t.metadataRegistry.get(e);
  return c && us(r.schema, c), t.io === "input" && he(e) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((s = r.schema).default ?? (s.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(e).schema;
}
function Wr(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function al(e, t) {
  const n = e.seen.get(t);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (e.external && e.sharedDefsExtractedFor === e.external)
    return;
  const s = /* @__PURE__ */ new Map();
  for (const r of e.seen.entries()) {
    const a = e.metadataRegistry.get(r[0])?.id;
    if (a) {
      const c = s.get(a);
      if (c && c !== r[0])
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
      return r[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Wr(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (r[1] === n && !r[1].schema.id)
      return { ref: c };
    const h = r[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: l + Wr(h) };
  }, i = (r) => {
    if (r[1].schema.$ref)
      return;
    const a = r[1], { ref: c, defId: l } = o(r);
    a.def = { ...a.schema }, l && (a.defId = l);
    const h = a.schema;
    for (const u in h)
      delete h[u];
    h.$ref = c;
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
      const l = e.external.registry.get(r[0])?.id;
      if (t !== r[0] && l) {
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
function cl(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const n = [];
  for (const s of t) {
    if (!s || typeof s != "object")
      return;
    cl(s);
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
const ll = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Gr = ["oneOf", "anyOf"];
function Hr(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function gi(e) {
  const t = [];
  for (const i of e) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!ll.has(r))
        return null;
    t.push(i);
  }
  const n = {}, s = /* @__PURE__ */ new Set();
  for (const i of t) {
    for (const r in i.properties) {
      if (Object.prototype.hasOwnProperty.call(n, r))
        continue;
      const a = [];
      for (const l of t) {
        const h = l.properties?.[r] ?? Hr(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : gi(a) ?? { allOf: a };
      pn(n, r, c);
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
      const a = Hr(r);
      a && !i.some((c) => JSON.stringify(c) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function cm(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of ll)
    if (o in e)
      return;
  const n = t.filter((o) => Gr.some((i) => Array.isArray(o[i])));
  let s = null;
  if (!n.length)
    s = gi(t);
  else {
    const o = n[0], i = Gr.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((c) => c !== o), a = o[i].map((c) => gi([...r, c]));
    if (a.some((c) => !c))
      return;
    s = { [i]: a };
  }
  s && (delete e.allOf, us(e, s));
}
function hl(e, t) {
  const n = e.seen.get(t);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const s = (a) => {
    const c = e.seen.get(a);
    if (c.ref === null)
      return;
    const l = c.def ?? c.schema, h = { ...l }, u = c.ref;
    if (c.ref = null, u) {
      s(u);
      const f = e.seen.get(u), p = f.schema;
      if (p.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : us(l, p), us(l, h), a._zod.parent === u)
        for (const b in l)
          b === "$ref" || b === "allOf" || b in h || delete l[b];
      if (p.$ref && f.def)
        for (const b in l)
          b === "$ref" || b === "allOf" || b in f.def && JSON.stringify(l[b]) === JSON.stringify(f.def[b]) && delete l[b];
    }
    const d = a._zod.parent;
    if (d && d !== u) {
      s(d);
      const f = e.seen.get(d);
      if (f?.schema.$ref && (l.$ref = f.schema.$ref, f.def))
        for (const p in l)
          p === "$ref" || p === "allOf" || p in f.def && JSON.stringify(l[p]) === JSON.stringify(f.def[p]) && delete l[p];
    }
    e.override({
      zodSchema: a,
      jsonSchema: l,
      path: c.path ?? []
    });
  };
  if (!e.external || e.sharedEmitDoneFor !== e.external) {
    for (const a of [...e.seen.entries()].reverse())
      s(a[0]);
    if (e.target !== "openapi-3.0")
      for (const a of e.seen.entries())
        cl(a[1].def ?? a[1].schema);
    for (const a of e.deferred)
      a();
    if (e.intersections.length) {
      const a = /* @__PURE__ */ new Map();
      for (const c of e.seen.values())
        for (const l of [c.schema, c.def]) {
          const h = l?.allOf;
          if (!Array.isArray(h))
            continue;
          const u = a.get(h);
          u ? u.push(l) : a.set(h, [l]);
        }
      for (const c of e.intersections)
        for (const l of a.get(c) ?? [])
          cm(l);
    }
  }
  const o = {};
  if (e.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
    const a = e.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = e.external.uri(a);
  }
  us(o, n.defId ? n.schema : n.def ?? n.schema);
  const i = e.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, pn(r, c.defId, c.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(r).length > 0 && (e.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: oo(t, "input", e.processors),
          output: oo(t, "output", e.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function he(e, t) {
  const n = t ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(e))
    return !1;
  n.seen.add(e);
  const s = e._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return he(s.element, n);
  if (s.type === "set")
    return he(s.valueType, n);
  if (s.type === "lazy")
    return he(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return he(s.innerType, n);
  if (s.type === "intersection")
    return he(s.left, n) || he(s.right, n);
  if (s.type === "record" || s.type === "map")
    return he(s.keyType, n) || he(s.valueType, n);
  if (s.type === "pipe")
    return e._zod.traits.has("$ZodCodec") ? !0 : he(s.in, n) || he(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (he(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (he(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (he(o, n))
        return !0;
    return !!(s.rest && he(s.rest, n));
  }
  return !1;
}
const lm = (e, t = {}) => (n) => {
  const s = rl({ ...n, processors: t });
  return Gt(e, s), al(s, e), hl(s, e);
}, oo = (e, t, n = {}) => (s) => {
  const { libraryOptions: o, target: i } = s ?? {}, r = rl({ ...o ?? {}, target: i, io: t, processors: n });
  return Gt(e, r), al(r, e), hl(r, e);
}, Bn = (e, t, n) => {
  (e[t] === void 0 || n > e[t]) && (e[t] = n);
}, Un = (e, t, n) => {
  (e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Br = (e, t) => {
  Bn(e, "minimum", t), Un(e, "maximum", t);
}, ul = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, dl = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, fl = (e, t) => {
  e.mime = e.mime ? e.mime.filter((n) => t.includes(n)) : [...t];
}, pl = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Ur = (e, t) => Bn(e, "minimum", t.minimum), Vr = (e, t) => Un(e, "maximum", t.maximum), qr = (e) => (t, n) => {
  pl(t, n.format);
  const [s, o] = e[n.format];
  Bn(t, "minimum", s), Un(t, "maximum", o);
}, hm = {
  greater_than: (e, t) => Bn(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => Un(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => ul(e, t.value),
  number_format: qr(Cc),
  bigint_format: qr($u),
  min_length: Ur,
  max_length: Vr,
  length_equals: (e, t) => Br(e, t.length),
  min_size: Ur,
  max_size: Vr,
  size_equals: (e, t) => Br(e, t.size),
  string_format: (e, t) => {
    pl(e, t.format), t.pattern && dl(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => fl(e, t.mime)
};
function Oe(e) {
  const t = {}, n = e._zod.def, s = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
  for (const i of s)
    hm[i._zod.def.check]?.(t, i._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && Bn(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Bn(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Un(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Un(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && ul(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && fl(t, o.mime);
  for (const i of o.patterns ?? [])
    dl(t, i);
  return t;
}
const um = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, dm = /* @__PURE__ */ new Map([
  [Yc, Md],
  [Qi, Sd]
]), ml = (e) => dm.get(e) ?? e, fm = (e, t, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: c, contentEncoding: l, laxFormat: h } = Oe(e);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = um[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(ml);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, pm = (e, t, n, s) => {
  const o = n, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = Oe(e);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (i ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof i == "number" && (o.minimum = i), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const g of a)
      Number.isFinite(g) && g !== 0 ? p.add(Math.abs(g)) : un(e, t, o, s, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
    const [m, ...b] = p;
    m !== void 0 && (o.multipleOf = m), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((g) => ({ multipleOf: g }))]);
  }
}, mm = (e, t, n, s) => {
  n.type = "boolean";
}, gm = (e, t, n, s) => {
  t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, bm = (e, t, n, s) => {
  n.not = {};
}, vm = (e, t, n, s) => {
}, ym = (e, t, n, s) => {
  const o = e._zod.def, i = hi(o.entries);
  if (i.length === 0) {
    n.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), n.enum = i;
}, wm = (e, t, n, s) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if (un(e, t, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if (un(e, t, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    n.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? n.enum = [r] : n.const = r;
  } else
    i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), i.every((r) => typeof r == "boolean") && (n.type = "boolean"), i.every((r) => r === null) && (n.type = "null"), n.enum = i;
}, xm = (e, t, n, s) => {
  un(e, t, n, s, "Custom types cannot be represented in JSON Schema");
}, km = (e, t, n, s) => {
  un(e, t, n, s, "Transforms cannot be represented in JSON Schema");
}, $m = (e, t, n, s) => {
  const o = n, i = e._zod.def, { minimum: r, maximum: a } = Oe(e);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Gt(i.element, t, {
    ...s,
    path: [...s.path, "items"]
  });
};
function io(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? io(t.out) : t.type === "catch" ? io(t.innerType) : e._zod.optin;
}
const Mm = (e, t, n, s) => {
  const o = n, i = e._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && un(e, t, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in r)
    pn(o.properties, l, Gt(r[l], t, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(r)) {
    const h = i.shape[l];
    (t.io === "input" ? io(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = Gt(i.catchall, t, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, Sm = (e, t, n, s) => {
  const o = e._zod.def, i = o.inclusive === !1, r = o.options.map((a, c) => Gt(a, t, {
    ...s,
    path: [...s.path, i ? "oneOf" : "anyOf", c]
  }));
  i ? n.oneOf = r : n.anyOf = r;
}, _m = (e, t, n, s) => {
  const o = e._zod.def, i = Gt(o.left, t, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), r = Gt(o.right, t, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(i) ? i.allOf : [i],
    ...a(r) ? r.allOf : [r]
  ];
  n.allOf = c, t.intersections.push(c);
};
function bi(e, t, n) {
  if (t.$ref) {
    if (n.has(t))
      return t;
    n.add(t);
    const p = e.get(t)?.def;
    if (!p)
      return t;
    const m = bi(e, p, n);
    return m === p ? t : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = t[p];
    if (!Array.isArray(m))
      continue;
    const b = m.map((g) => bi(e, g, n));
    b.some((g, $) => g !== m[$]) && (t = { ...t, [p]: b });
  }
  const s = Array.isArray(t.type) ? t.type : [t.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (s.includes("number") ? Yi : Rd).source)), f;
}
const vi = /* @__PURE__ */ new WeakMap();
function Em(e) {
  const t = /* @__PURE__ */ new Map();
  for (const s of e.seen.values())
    s.def && !t.has(s.schema) && t.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of vi.get(e) ?? []) {
    const o = e.seen.get(s), i = (o?.def ?? o?.schema)?.propertyNames;
    if (!i || i === !0 || n.has(i))
      continue;
    const r = bi(t, i, /* @__PURE__ */ new Set());
    r !== i && n.set(i, r);
  }
  if (n.size)
    for (const s of e.seen.values())
      for (const o of [s.schema, s.def]) {
        const i = o && n.get(o.propertyNames);
        i && (o.propertyNames = i);
      }
}
const Om = (e, t, n, s) => {
  const o = n, i = e._zod.def;
  o.type = "object";
  const r = i.keyType, a = Oe(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = Gt(i.valueType, t, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      pn(o.patternProperties, ml(u).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = Gt(i.keyType, t, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = vi.get(t);
      h || (h = [], vi.set(t, h), t.deferred.push(() => Em(t))), h.push(e);
    }
    o.additionalProperties = Gt(i.valueType, t, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = r._zod.values, l = t.io === "input" && io(i.valueType) !== void 0;
  if (c && !i.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, zm = (e, t, n, s) => {
  const o = e._zod.def, i = Gt(o.innerType, t, s), r = t.seen.get(e);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, n.nullable = !0) : n.anyOf = [i, { type: "null" }];
}, Tm = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, tr = /* @__PURE__ */ Symbol();
function gl(e, t, n, s, o) {
  let i = !1;
  const r = JSON.stringify(e, (a, c) => typeof c != "bigint" ? c : (i = !0, null));
  return i ? (un(t, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), tr) : JSON.parse(r);
}
const Pm = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  const r = gl(o.defaultValue, e, t, n, s);
  r !== tr && (n.default = r);
}, Am = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = gl(o.defaultValue, e, t, n, s);
  r !== tr && (n._prefault = r);
}, Rm = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    un(e, t, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = r;
}, Im = (e, t, n, s) => {
  const o = e._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  Gt(r, t, s);
  const a = t.seen.get(e);
  a.ref = r;
}, Cm = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType, n.readOnly = !0;
}, bl = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Xr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function _s(e, t, n) {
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
const jm = (e, t) => {
  Bu.init(e, t), e.name = "ZodError";
  const n = Object.getPrototypeOf(e);
  Xr.has(n) || (Xr.add(n), _s(n, "format", (s) => (o) => qu(s, o)), _s(n, "flatten", (s) => (o) => Vu(s, o)), _s(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, ui, 2);
  }), _s(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, ui, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Se = /* @__PURE__ */ L("ZodError", jm, void 0, {
  Parent: Error
}), Lm = /* @__PURE__ */ Ui(Se), Nm = /* @__PURE__ */ Vi(Se), Zm = /* @__PURE__ */ qi(Se), Dm = /* @__PURE__ */ Xi(Se), Fm = /* @__PURE__ */ td(Se), Wm = /* @__PURE__ */ ed(Se), Gm = /* @__PURE__ */ nd(Se), Hm = /* @__PURE__ */ sd(Se), Bm = /* @__PURE__ */ od(Se), Um = /* @__PURE__ */ id(Se), Vm = /* @__PURE__ */ rd(Se), qm = /* @__PURE__ */ ad(Se);
function Xm() {
  ze.localeError || Ne(up());
}
function Ao() {
  ze.memoizer || Ne({ memoizer: cp() });
}
const At = /* @__PURE__ */ L("ZodType", (e, t) => (Xm(), Tt.init(e, t), e.def = t, e.type = t.type, e), {
  check(...e) {
    const t = this.def;
    return this.clone(ge(t, {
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
    return mn(this, e, t);
  },
  brand() {
    return this;
  },
  register(e, t) {
    return e.add(this, t), this;
  },
  refine(e, t) {
    return this.check(Bg(e, t));
  },
  superRefine(e, t) {
    return this.check(Ug(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ Xn(e));
  },
  optional() {
    return Qr(this);
  },
  exactOptional() {
    return Ag(this);
  },
  nullable() {
    return ta(this);
  },
  nullish() {
    return Qr(ta(this));
  },
  nonoptional(e) {
    return Ng(this, e);
  },
  array() {
    return _t(this);
  },
  or(e) {
    return Ro([this, e]);
  },
  and(e) {
    return Og(this, e);
  },
  transform(e) {
    return ea(this, Pg(e));
  },
  default(e) {
    return Cg(this, e);
  },
  prefault(e) {
    return Lg(this, e);
  },
  catch(e) {
    return Dg(this, e);
  },
  pipe(e) {
    return ea(this, e);
  },
  readonly() {
    return Gg(this);
  },
  describe(e) {
    const t = this.clone();
    return cs.add(t, { description: e }), t;
  },
  meta(...e) {
    if (e.length === 0)
      return cs.get(this);
    const t = this.clone();
    return cs.add(t, e[0]), t;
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
    return Lc(this, "~standard", {
      ...Bc(this),
      jsonSchema: {
        input: oo(this, "input"),
        output: oo(this, "output")
      }
    });
  },
  set "~standard"(e) {
    hn(this, "~standard", e);
  },
  parse: function e(t, n) {
    return Lm(this, t, n, { callee: e });
  },
  parseAsync: async function e(t, n) {
    return await Nm(this, t, n, { callee: e });
  },
  safeParse(e, t) {
    return Zm(this, e, t);
  },
  async safeParseAsync(e, t) {
    return Dm(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    hn(this, "spa", e);
  },
  validate(e, t) {
    return Ku(this, e, t);
  },
  validateAsync(e, t) {
    return Qu(this, e, t);
  },
  encode: function e(t, n) {
    return Fm(this, t, n, { callee: e });
  },
  decode: function e(t, n) {
    return Wm(this, t, n, { callee: e });
  },
  encodeAsync: async function e(t, n) {
    return await Gm(this, t, n, { callee: e });
  },
  decodeAsync: async function e(t, n) {
    return await Hm(this, t, n, { callee: e });
  },
  safeEncode(e, t) {
    return Bm(this, e, t);
  },
  safeDecode(e, t) {
    return Um(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return Vm(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return qm(this, e, t);
  },
  toJSONSchema(e) {
    return lm(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return cs.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), vl = /* @__PURE__ */ L(
  "_ZodString",
  (e, t) => {
    Ji.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => fm(e, n, s);
  },
  /* @__PURE__ */ Nc({
    format: (e) => Oe(e).format ?? null,
    minLength: (e) => Oe(e).minimum ?? null,
    maxLength: (e) => Oe(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ Vp(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ Yp(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ Kp(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ Jp(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ so(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ ol(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ il(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ so(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ qp(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ Xp(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ tm());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ Qp(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ em());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ nm());
    },
    slugify() {
      return this.check(/* @__PURE__ */ sm());
    }
  })
), Ym = /* @__PURE__ */ L("ZodString", (e, t) => {
  Ji.init(e, t), vl.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ mp(eg, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ xp(sg, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ jp(vg, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ kp(og, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ gp(ng, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ bp(Es, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ vp(Es, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ yp(Es, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ wp(Es, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ $p(ig, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ Mp(rg, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ Sp(ag, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ _p(cg, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ Rp(mg, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ Ip(gg, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ Ep(lg, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ Op(hg, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ zp(ug, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ Tp(dg, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ Pp(fg, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ Ap(pg, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ Cp(bg, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ Lp(Km, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ Np(Jm, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ Zp(Qm, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ Dp(tg, e));
  }
});
function Vt(e) {
  return /* @__PURE__ */ pp(Ym, e);
}
const It = /* @__PURE__ */ L("ZodStringFormat", (e, t) => {
  Pt.init(e, t), vl.init(e, t);
}), Km = /* @__PURE__ */ L("ZodISODateTime", (e, t) => {
  gf.init(e, t), It.init(e, t);
}), Jm = /* @__PURE__ */ L("ZodISODate", (e, t) => {
  bf.init(e, t), It.init(e, t);
}), Qm = /* @__PURE__ */ L("ZodISOTime", (e, t) => {
  vf.init(e, t), It.init(e, t);
}), tg = /* @__PURE__ */ L("ZodISODuration", (e, t) => {
  yf.init(e, t), It.init(e, t);
}), eg = /* @__PURE__ */ L("ZodEmail", (e, t) => {
  ef.init(e, t), It.init(e, t);
}), ng = /* @__PURE__ */ L("ZodGUID", (e, t) => {
  Qd.init(e, t), It.init(e, t);
}), Es = /* @__PURE__ */ L("ZodUUID", (e, t) => {
  tf.init(e, t), It.init(e, t);
}), sg = /* @__PURE__ */ L("ZodURL", (e, t) => {
  cf.init(e, t), It.init(e, t);
}), og = /* @__PURE__ */ L("ZodEmoji", (e, t) => {
  lf.init(e, t), It.init(e, t);
}), ig = /* @__PURE__ */ L("ZodNanoID", (e, t) => {
  hf.init(e, t), It.init(e, t);
}), rg = /* @__PURE__ */ L("ZodCUID", (e, t) => {
  uf.init(e, t), It.init(e, t);
}), ag = /* @__PURE__ */ L("ZodCUID2", (e, t) => {
  df.init(e, t), It.init(e, t);
}), cg = /* @__PURE__ */ L("ZodULID", (e, t) => {
  ff.init(e, t), It.init(e, t);
}), lg = /* @__PURE__ */ L("ZodXID", (e, t) => {
  pf.init(e, t), It.init(e, t);
}), hg = /* @__PURE__ */ L("ZodKSUID", (e, t) => {
  mf.init(e, t), It.init(e, t);
}), ug = /* @__PURE__ */ L("ZodIPv4", (e, t) => {
  wf.init(e, t), It.init(e, t);
}), dg = /* @__PURE__ */ L("ZodIPv6", (e, t) => {
  kf.init(e, t), It.init(e, t);
}), fg = /* @__PURE__ */ L("ZodCIDRv4", (e, t) => {
  $f.init(e, t), It.init(e, t);
}), pg = /* @__PURE__ */ L("ZodCIDRv6", (e, t) => {
  Sf.init(e, t), It.init(e, t);
}), mg = /* @__PURE__ */ L("ZodBase64", (e, t) => {
  _f.init(e, t), It.init(e, t);
}), gg = /* @__PURE__ */ L("ZodBase64URL", (e, t) => {
  Of.init(e, t), It.init(e, t);
}), bg = /* @__PURE__ */ L("ZodE164", (e, t) => {
  zf.init(e, t), It.init(e, t);
}), vg = /* @__PURE__ */ L("ZodJWT", (e, t) => {
  Pf.init(e, t), It.init(e, t);
}), yl = /* @__PURE__ */ L(
  "ZodNumber",
  (e, t) => {
    Kc.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => pm(e, n, s, o), e.isFinite = !0;
  },
  /* @__PURE__ */ Nc({
    minValue: (e) => {
      const { minimum: t, exclusiveMinimum: n } = Oe(e);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (e) => {
      const { maximum: t, exclusiveMaximum: n } = Oe(e);
      return Math.min(t ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (e) => {
      const { isInt: t, multipleOf: n } = Oe(e);
      return !!t || !!n?.some(Number.isSafeInteger);
    },
    format: (e) => Oe(e).format ?? null
  }, {
    gt(e, t) {
      return this.check(/* @__PURE__ */ Dr(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ Xo(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ Xo(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ Zr(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ qo(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ qo(e, t));
    },
    int(e) {
      return this.check(Yr(e));
    },
    safe(e) {
      return this.check(Yr(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ Dr(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ Xo(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ Zr(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ qo(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ Fr(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ Fr(e, t));
    },
    finite() {
      return this;
    }
  })
);
function er(e) {
  return /* @__PURE__ */ Fp(yl, e);
}
const yg = /* @__PURE__ */ L("ZodNumberFormat", (e, t) => {
  Af.init(e, t), yl.init(e, t);
});
function Yr(e) {
  return /* @__PURE__ */ Wp(yg, e);
}
const wg = /* @__PURE__ */ L("ZodBoolean", (e, t) => {
  Rf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => mm(e, n, s);
});
function Pn(e) {
  return /* @__PURE__ */ Gp(wg, e);
}
const xg = /* @__PURE__ */ L("ZodNull", (e, t) => {
  If.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => gm(e, n, s);
});
function kg(e) {
  return /* @__PURE__ */ Hp(xg, e);
}
const $g = /* @__PURE__ */ L("ZodUnknown", (e, t) => {
  Cf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => vm();
});
function ms() {
  return /* @__PURE__ */ Bp($g);
}
const Mg = /* @__PURE__ */ L("ZodNever", (e, t) => {
  jf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => bm(e, n, s);
});
function wl(e) {
  return /* @__PURE__ */ Up(Mg, e);
}
const Sg = /* @__PURE__ */ L("ZodArray", (e, t) => {
  Ao(), Zf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => $m(e, n, s, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ so(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ so(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ ol(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ il(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function _t(e, t) {
  return /* @__PURE__ */ om(Sg, e, t);
}
const xl = /* @__PURE__ */ L("ZodObject", (e, t) => {
  Ao(), Wf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Mm(e, n, s, o), Lu(e, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return _e(Object.keys(this._zod.def.shape));
  },
  catchall(e) {
    return this.clone(ge(this._zod.def, { catchall: e }));
  },
  passthrough() {
    return this.clone(ge(this._zod.def, { catchall: ms() }));
  },
  loose() {
    return this.clone(ge(this._zod.def, { catchall: ms() }));
  },
  strict() {
    return this.clone(ge(this._zod.def, { catchall: wl() }));
  },
  strip() {
    return this.clone(ge(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return _u(this, e);
  },
  safeExtend(e) {
    return Eu(this, e);
  },
  merge(e) {
    return Ou(this, e);
  },
  pick(e) {
    return Mu(this, e);
  },
  omit(e) {
    return Su(this, e);
  },
  partial(...e) {
    return xr(kl, this, e[0]);
  },
  exactPartial(...e) {
    return xr($l, this, e[0], "exactPartial");
  },
  required(...e) {
    return zu(Ml, this, e[0]);
  }
});
function Nt(e, t) {
  return new xl({
    type: "object",
    shape: e,
    catchall: wl(),
    ...rt(t)
  });
}
function Kr(e, t) {
  return new xl({
    type: "object",
    shape: e,
    catchall: ms(),
    ...rt(t)
  });
}
const _g = /* @__PURE__ */ L("ZodUnion", (e, t) => {
  Gf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Sm(e, n, s, o), e.options = t.options;
});
function Ro(e, t) {
  return new _g({
    type: "union",
    options: e,
    ...rt(t)
  });
}
const Eg = /* @__PURE__ */ L("ZodIntersection", (e, t) => {
  Hf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => _m(e, n, s, o);
});
function Og(e, t) {
  return new Eg({
    type: "intersection",
    left: e,
    right: t
  });
}
const Jr = /* @__PURE__ */ L("ZodRecord", (e, t) => {
  Ao(), Bf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Om(e, n, s, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function ro(e, t, n) {
  return !t || !t._zod ? new Jr({
    type: "record",
    keyType: Vt(),
    valueType: e,
    ...rt(t)
  }) : new Jr({
    type: "record",
    keyType: e,
    valueType: t,
    ...rt(n)
  });
}
const yi = /* @__PURE__ */ L("ZodEnum", (e, t) => {
  Uf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (s, o, i) => ym(e, s, o), e.enum = t.entries, e.options = [...e._zod.values];
  const n = new Set(Object.keys(t.entries));
  e.extract = (s, o) => {
    const i = {};
    for (const r of s)
      if (n.has(r))
        i[r] = t.entries[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new yi({
      ...t,
      checks: [],
      ...rt(o),
      entries: i
    });
  }, e.exclude = (s, o) => {
    const i = { ...t.entries };
    for (const r of s)
      if (n.has(r))
        delete i[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new yi({
      ...t,
      checks: [],
      ...rt(o),
      entries: i
    });
  };
});
function _e(e, t) {
  const n = Array.isArray(e) ? Object.fromEntries(e.map((s) => [s, s])) : e;
  return new yi({
    type: "enum",
    entries: n,
    ...rt(t)
  });
}
const zg = /* @__PURE__ */ L("ZodLiteral", (e, t) => {
  Vf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => wm(e, n, s, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function Vn(e, t) {
  return new zg({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...rt(t)
  });
}
const Tg = /* @__PURE__ */ L("ZodTransform", (e, t) => {
  Ao(), qf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => km(e, n, s, o), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Zc(e.constructor.name);
    n.addIssue = (i) => {
      if (typeof i == "string")
        n.issues.push(ps(i, n.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = n.value), r.inst ?? (r.inst = e), n.issues.push(ps(r));
      }
    };
    const o = t.transform(n.value, n);
    return o instanceof Promise ? o.then((i) => (n.value = i, n)) : (n.value = o, n);
  };
});
function Pg(e) {
  return new Tg({
    type: "transform",
    transform: e
  });
}
const kl = /* @__PURE__ */ L("ZodOptional", (e, t) => {
  tl.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => bl(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Qr(e) {
  return new kl({
    type: "optional",
    innerType: e
  });
}
const $l = /* @__PURE__ */ L("ZodExactOptional", (e, t) => {
  Xf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => bl(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ag(e) {
  return new $l({
    type: "optional",
    innerType: e
  });
}
const Rg = /* @__PURE__ */ L("ZodNullable", (e, t) => {
  Yf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => zm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function ta(e) {
  return new Rg({
    type: "nullable",
    innerType: e
  });
}
const Ig = /* @__PURE__ */ L("ZodDefault", (e, t) => {
  Kf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Pm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function Cg(e, t) {
  return new Ig({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Rc(t);
    }
  });
}
const jg = /* @__PURE__ */ L("ZodPrefault", (e, t) => {
  Jf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Am(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Lg(e, t) {
  return new jg({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Rc(t);
    }
  });
}
const Ml = /* @__PURE__ */ L("ZodNonOptional", (e, t) => {
  Qf.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Tm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ng(e, t) {
  return new Ml({
    type: "nonoptional",
    innerType: e,
    ...rt(t)
  });
}
const Zg = /* @__PURE__ */ L("ZodCatch", (e, t) => {
  tp.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Rm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function Dg(e, t) {
  return new Zg({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : Zu(t)
  });
}
const Fg = /* @__PURE__ */ L("ZodPipe", (e, t) => {
  ep.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Im(e, n, s, o), e.in = t.in, e.out = t.out;
});
function ea(e, t) {
  return new Fg({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const Wg = /* @__PURE__ */ L("ZodReadonly", (e, t) => {
  np.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => Cm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Gg(e) {
  return new Wg({
    type: "readonly",
    innerType: e
  });
}
const Hg = /* @__PURE__ */ L("ZodCustom", (e, t) => {
  sp.init(e, t), At.init(e, t), e._zod.processJSONSchema = (n, s, o) => xm(e, n, s, o);
});
function Bg(e, t = {}) {
  return /* @__PURE__ */ im(Hg, e, t);
}
function Ug(e, t) {
  return /* @__PURE__ */ rm(e, t);
}
const Vg = /^[a-z][a-z0-9-]*$/, gn = ["idle", "active", "busy", "ok", "error", "off"], nr = ["idle", "active", "error", "off"], He = ["added", "changed", "removed"], qg = ["added", "changed", "removed", "none"], ce = Vt().regex(Vg).describe("Lowercase letters, digits and hyphens, starting with a letter"), de = Vt().min(1).describe("Id of an object in this scene"), ve = (e) => Vt().min(1).max(e), Sl = Nt({
  file: Vt().min(1).describe("Path relative to the repository root"),
  line: er().int().min(1).optional(),
  symbol: Vt().min(1).optional()
}), _l = ro(Vt().min(Y.dataKey.min).max(Y.dataKey.max), Ro([Vt().max(Y.valueText.hard), er(), Pn()])).meta({ maxProperties: Y.dataEntries.hard }), Xg = _e(He), Te = {
  note: ve(Y.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: _t(Sl).max(Y.refEntries.hard).optional(),
  data: _l.optional(),
  change: Xg.optional().describe("What the work did to this object")
}, Pe = ve(Y.label.hard), Io = ve(Y.sublabel.hard), Yg = Nt({
  status: _e(gn).nullable().optional(),
  badge: ve(Y.badge.hard).nullable().optional(),
  label: Pe.nullable().optional(),
  sublabel: Io.nullable().optional()
}), Kg = Nt({
  at: de,
  text: ve(Y.calloutText.hard)
}), Jg = {
  say: ve(Y.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ve(Y.part.hard).optional().describe("Starts a chapter with this title"),
  title: ve(Y.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: _t(de).optional(),
  hide: _t(de).optional(),
  set: ro(de, Yg).optional(),
  mark: ro(de, _e(qg)).optional(),
  camera: Ro([Vn("all"), _t(de).min(1)]).optional(),
  focus: _t(de).min(1).optional(),
  pulse: _t(de).optional(),
  callout: _t(Kg).max(Y.calloutsPerStep.hard).optional()
}, sr = ve(Y.sceneTitle.hard), El = ve(Y.summary.hard);
function Co(e, t, n) {
  const s = Nt({ ...Jg, ...n });
  return Nt({
    version: Vn(1).optional(),
    id: ce.optional(),
    template: Vn(e),
    title: sr,
    summary: El.optional(),
    ...t,
    steps: _t(s).min(Y.stepsHard.min).max(Y.stepsHard.max)
  });
}
const na = Nt({
  version: Vn(1),
  title: sr,
  scenes: _t(ms()).min(Y.scenesHard.min).max(Y.scenesHard.max)
}), sa = Kr({
  version: Vn(1).optional(),
  id: ce.optional(),
  template: Vt(),
  title: sr,
  summary: El.optional(),
  steps: _t(
    Kr({
      say: ve(Y.say.hard).optional(),
      part: ve(Y.part.hard).optional(),
      title: ve(Y.stepTitle.hard).optional()
    })
  ).min(Y.stepsHard.min).max(Y.stepsHard.max)
});
function On(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function ao(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function T(e) {
  return JSON.stringify(e);
}
function kt(e) {
  return e.map(T).join(", ");
}
function kn(e, t, n = `${t}s`) {
  return `${e} ${e === 1 ? t : n}`;
}
function Qg(e, t) {
  if (e === t) return 0;
  const n = e.length + 1, s = t.length + 1;
  let o = new Array(s), i = new Array(s);
  for (let r = 0; r < s; r++) o[r] = r;
  for (let r = 1; r < n; r++) {
    i[0] = r;
    for (let a = 1; a < s; a++) {
      const c = e[r - 1] === t[a - 1] ? 0 : 1;
      i[a] = Math.min((o[a] ?? 0) + 1, (i[a - 1] ?? 0) + 1, (o[a - 1] ?? 0) + c);
    }
    [o, i] = [i, o];
  }
  return o[s - 1] ?? 0;
}
function tb(e, t) {
  let n, s = 1 / 0;
  const o = e.toLowerCase();
  for (const r of t) {
    const a = Qg(o, r.toLowerCase());
    a < s && (s = a, n = r);
  }
  if (n === void 0) return;
  const i = Math.max(2, Math.ceil(e.length / 3));
  if (s <= i || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function re(e, t) {
  const n = tb(e, t);
  return n === void 0 ? void 0 : `Did you mean ${T(n)}?`;
}
function Yo(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${T(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function Ol(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!n) return t;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, i = Number(n[4]) - (n[3]?.length ?? 0);
  if (i >= 0) return `${s}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${s}${o.slice(0, r)}.${o.slice(r)}` : `${s}0.${"0".repeat(-r)}${o}`;
}
function gs(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function ls(e) {
  let t = e;
  for (let n = 0; n < 20; n++) {
    const s = gs(t);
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
function oa(e, t) {
  const n = gs(e);
  if (n?.type !== "union" || !n.options) return e;
  for (const s of n.options) {
    const o = ls(s), i = gs(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function eb(e, t, n) {
  let s = ls(e), o = n;
  for (const i of t) {
    s = ls(oa(s, o));
    const r = gs(s);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      s = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      s = r.element;
    else if (r.type === "record")
      s = r.valueType;
    else
      return;
    o = zl(o, [i]), s = ls(s);
  }
  return ls(oa(s, o));
}
function nb(e, t, n) {
  const s = gs(eb(e, t, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function zl(e, t) {
  let n = e;
  for (const s of t) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function wi(e) {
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
function sb(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (typeof n == "string") return n;
  }
  return "value";
}
function ia(e) {
  const t = [];
  for (const s of e) {
    const o = s[0];
    o && (o.code === "invalid_type" ? t.push(wi(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const n = [...new Set(t)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function ob(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(t === "" ? "node-1" : t)}.`;
}
const ib = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function jo(e, t, n, s, o = []) {
  for (const i of e) {
    const r = [...o, ...i.path];
    rb(i, r, t, n, s);
  }
}
function rb(e, t, n, s, o) {
  const i = zl(s, t), r = sb(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = nb(n, t, s);
      for (const c of e.keys) {
        const h = re(c, a) ?? (a.length > 0 ? `Allowed fields here: ${kt(a)}.` : void 0);
        o.error([...t, c], `Unknown field ${T(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Add ${T(r)} as ${wi(e.expected)}.`) : o.error(t, `Expected ${wi(e.expected)}, got ${Yo(i)}.`);
      return;
    }
    case "invalid_value": {
      const a = e.values.map((h) => JSON.stringify(h));
      if (i === void 0) {
        o.error(t, `Missing required field ${T(r)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof i == "string" ? re(i, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${ao(Yo(i))} is not allowed for ${T(r)}.`, l);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${T(r)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${T(r)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, ib[r]) : o.error(t, `${T(r)} must be at least ${String(e.minimum)}.`);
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
      e.format === "regex" && typeof i == "string" ? o.error(t, `${T(i)} is not a valid id.`, ob(i)) : o.error(t, `${T(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        jo(a, n, s, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Use ${ia(e.errors)}.`) : o.error(t, `${ao(Yo(i))} is not allowed for ${T(r)}.`, `Use ${ia(e.errors)}.`);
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
function ab(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function ra(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Os(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function Tl(e, t, n, s) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${kt(Os(s))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${kt(Os(s))}.`);
    return;
  }
  !n && o.version === void 0 && t.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const r = s.drawn.get(i);
  if (r) {
    const c = t.errors.length, l = r.validate(e, { sink: t, inDeck: n });
    return l && t.errors.length === c ? l : void 0;
  }
  if (s.named.includes(i)) {
    t.warn(
      ["template"],
      `The template ${T(i)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${kt([...s.drawn.keys()])}.`
    );
    const c = sa.safeParse(e);
    if (!c.success) {
      jo(c.error.issues, sa, e, t);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = re(i, Os(s));
  t.error(["template"], `Unknown template ${T(i)}.`, `${a ? `${a} ` : ""}Templates: ${kt(Os(s))}.`);
}
function cb(e) {
  const { version: t, ...n } = e;
  return { version: 1, ...n };
}
function lb(e, t, n) {
  const s = na.safeParse(e);
  if (!s.success && (jo(s.error.issues, na, e, t), !Array.isArray(e.scenes)))
    return;
  const o = Array.isArray(e.scenes) ? e.scenes : [];
  o.length > Y.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(Y.scenesRecommended)} reads best.`);
  const i = /* @__PURE__ */ new Map(), r = [];
  if (o.forEach((a, c) => {
    const l = t.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const u = a.id;
      if (u === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof u == "string") {
        const d = i.get(u);
        d !== void 0 ? l.error(["id"], `The scene id ${T(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : i.set(u, c);
      }
    }
    const h = Tl(a, l, !0, n);
    h && r.push(cb(h));
  }), !(t.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: r };
}
function hb(e, t) {
  const n = new Zi();
  let s;
  try {
    ab(e) ? s = lb(e, n, t) : s = Tl(e, n, !1, t);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class ub {
  constructor(t, n) {
    this.value = t, this.isDeck = ra(t);
    const s = ra(t) ? t.scenes : [t];
    this.title = t.title;
    let o = 0;
    s.forEach((i, r) => {
      const a = n(i), c = { index: r, scene: i, engine: a, first: o };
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
    return n && (o.retiming = n), Oc(this.seeds(t), o);
  }
  stepInfo(t, n) {
    const s = this.at(t), o = s.scene.scene.steps;
    let i = null;
    for (let c = s.step; c >= 0; c--) {
      const l = o[c]?.part;
      if (l !== void 0) {
        i = l;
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
function db(e, t) {
  const n = e.width > se.width, s = e.height > se.height;
  if (!n && !s) return;
  const o = Math.ceil(e.width), i = Math.ceil(e.height), r = [n ? `${String(o)} label sizes wide (the budget is ${String(se.width)})` : "", s ? `${String(i)} label sizes high (the budget is ${String(se.height)})` : ""].filter(Boolean).join(" and "), a = [n ? e.narrower : "", s ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(se.text)} px in a picture of ${se.picture}.`, a);
}
function Lo(e) {
  return {
    name: e.name,
    summary: e.summary,
    example: e.example,
    schema: e.schema,
    css: e.css ?? "",
    validate(t, n) {
      const s = e.schema.safeParse(t);
      if (!s.success) {
        jo(s.error.issues, e.schema, t, n.sink);
        return;
      }
      const o = e.normalise(s.data), i = n.sink.errors.length;
      if (e.check(s.data, o, n), n.sink.errors.length > i) return;
      const r = e.size?.(o) ?? null;
      return r && db(r, n.sink), o;
    },
    engine(t) {
      return e.engine(t);
    }
  };
}
function Wt(e, t, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && e.warn(t, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function we(e, t, n) {
  if (Wt(e, [...t, "label"], n.label, Y.label, "The label"), Wt(e, [...t, "sublabel"], n.sublabel, Y.sublabel, "The sublabel"), Wt(e, [...t, "note"], n.note, Y.note, "The note"), n.ref && n.ref.length > Y.refEntries.recommended && e.warn([...t, "ref"], `${String(n.ref.length)} code references; up to ${String(Y.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > Y.dataEntries.hard ? e.error([...t, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(Y.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > Y.dataEntries.recommended && e.warn([...t, "data"], `"data" has ${String(s.length)} entries; up to ${String(Y.dataEntries.recommended)} reads best.`);
    for (const [o, i] of s) {
      const r = String(i);
      r.length > Y.valueText.hard ? e.error([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long as text; the limit is ${String(Y.valueText.hard)}.`, "Shorten the value.") : r.length > Y.valueText.recommended && e.warn([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long; up to ${String(Y.valueText.recommended)} reads best.`);
    }
  }
}
function fb(e, t, n) {
  Wt(e, [...t, "say"], n.say, Y.say, '"say"'), Wt(e, [...t, "part"], n.part, Y.part, '"part"'), Wt(e, [...t, "title"], n.title, Y.stepTitle, "The title");
  for (const [o, i] of Object.entries(n.set ?? {}))
    Wt(e, [...t, "set", o, "badge"], i.badge, Y.badge, "The badge"), Wt(e, [...t, "set", o, "label"], i.label, Y.label, "The label"), Wt(e, [...t, "set", o, "sublabel"], i.sublabel, Y.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > Y.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(s.length)} callouts in one step; up to ${String(Y.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, i) => Wt(e, [...t, "callout", i, "text"], o.text, Y.calloutText, "The callout text"));
}
function No(e, t, n) {
  const s = n ? Y.stepsInDeckRecommended : Y.stepsRecommended;
  (t < s.min || t > s.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function pb(e) {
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
function en(e, t, n, s, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function mb(e, t) {
  return `${e}->${t}`;
}
function gb(e, t, n, s = "edge", o = "edges") {
  const i = /* @__PURE__ */ new Map();
  n.forEach((r, a) => {
    const c = `${r.from}\0${r.to}`;
    i.set(c, [...i.get(c) ?? [], a]);
  });
  for (const r of i.values())
    if (!(r.length < 2))
      for (const a of r) {
        const c = n[a];
        !c || c.id !== void 0 || e.error(
          [...t, o, a, "id"],
          `Several ${s}s go from ${T(c.from)} to ${T(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${T(`${c.from}-${c.to}-${String(r.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function bb(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function vb(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [n, s] of e) t.set(n, { ...s });
  return t;
}
function yb(e, t, n) {
  for (const s of t ?? []) {
    const o = e.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = e.get(s);
    o && (o.hidden = !0);
  }
}
function wb(e, t) {
  if (t)
    for (const [n, s] of Object.entries(t)) {
      const o = e.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function aa(e, t) {
  const n = [], s = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const i = o.shift();
    s.has(i) || (s.add(i), n.push(i), o.push(...t.containers(i)));
  }
  return n;
}
function Pl(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const c of t.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(e), i = /* @__PURE__ */ new Set();
  for (const c of t.ids())
    (o.has(c) || aa(c, t).some((l) => o.has(l))) && i.add(c);
  const r = new Set(i);
  for (const c of o) {
    const l = t.ends(c);
    l && (r.add(l[0]), r.add(l[1]));
  }
  for (const c of t.ids()) {
    const l = t.ends(c);
    l && i.has(l[0]) && i.has(l[1]) && r.add(c);
  }
  const a = /* @__PURE__ */ new Set();
  for (const c of r)
    if (n.has(c))
      for (const l of aa(c, t)) a.add(l);
  for (const c of t.ids()) s.set(c, r.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const xb = ["status", "badge", "label", "sublabel"];
class ca {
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
function co(e, t, n, s = (o) => e.containers(o)) {
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), r = (c) => {
    const l = o.get(c);
    if (l !== void 0) return l;
    const h = e.get(c), u = t.get(c);
    if (!h || !u || i.has(c)) return !1;
    i.add(c);
    let d = !u.hidden;
    d && n && (d = n(c));
    for (const f of s(c)) {
      if (!d) break;
      e.get(f) && (d = r(f));
    }
    return d && h.ends && (d = r(h.ends[0]) && r(h.ends[1])), i.delete(c), o.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of e.ids()) r(c) && a.add(c);
  return a;
}
function Al(e, t, n) {
  const s = t.containers;
  if (!s) return new ca(e, (i) => e.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new ca(
    e,
    (i) => {
      let r = o.get(i);
      return r || (r = s(i, n) ?? e.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function kb(e, t, n) {
  const s = n.region?.(e, t) ?? null;
  return s || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function la(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function $b(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function Mb(e, t, n) {
  const s = e, o = (d, f, p, m, b, g, $) => {
    const x = n.gate ? (A) => n.gate(A, m) : null, v = Al(s, n, m), y = (A) => v.containers(A), S = co(e, f, x, y), O = x ? co(e, f, null, y) : S, M = n.drawn, P = M ? new Set([...S].filter((A) => M(A, m, S))) : S, _ = g?.focus ? [...g.focus] : null;
    return {
      index: d,
      objects: f,
      visible: S,
      placed: O,
      drawn: P,
      graph: v,
      set: p,
      camera: b,
      region: kb(b, m, n),
      focus: _,
      emphasis: Pl(_, v, S),
      title: g?.title ?? null,
      pulse: [...new Set(g?.pulse ?? [])],
      callouts: (g?.callout ?? []).map((A) => ({ at: A.at, text: A.text })),
      lasting: m,
      moment: n.moment(g, { index: d, lasting: m, visible: S, drawn: P, objects: f, previous: $ })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const d of e.objects.values()) i.set(d.id, bb(d));
  let r = /* @__PURE__ */ new Map();
  for (const [d, f] of i) r.set(d, la(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = i;
  const u = [o(-1, i, a, c, l, null, null)];
  return t.forEach((d, f) => {
    h = vb(h);
    for (const [m, b] of h) {
      const g = r.get(m);
      g && $b(b, g);
    }
    const p = c;
    c = n.lasting(p, d, h, f), r = /* @__PURE__ */ new Map();
    for (const [m, b] of h) r.set(m, la(b));
    if (yb(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, b]) => [m, { ...b }]));
      for (const [m, b] of Object.entries(d.set)) {
        if (!e.get(m)) continue;
        let $ = a.get(m) ?? {};
        for (const x of xb) {
          const v = b[x];
          v !== void 0 && (v === null ? $ = Object.fromEntries(Object.entries($).filter(([y]) => y !== x)) : $[x] = v);
        }
        Object.keys($).length > 0 ? a.set(m, $) : a.delete(m);
      }
    }
    for (const [m, b] of h) {
      const g = a.get(m);
      g && (g.status !== void 0 && (b.status = g.status), g.badge !== void 0 && (b.badge = g.badge), g.label !== void 0 && (b.label = g.label), g.sublabel !== void 0 && (b.sublabel = g.sublabel));
    }
    wb(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function zs(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * n * e + 3 * s * n * n * t + n * n * n;
}
function Sb(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * e + 6 * s * n * (t - e) + 3 * n * n * (1 - t);
}
function _b(e, t, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = zs(e, n, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = Sb(e, n, i);
      if (Math.abs(c) < 1e-6) break;
      i -= a / c;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(zs(e, n, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let c = 0; c < 40; c++) {
        const l = zs(e, n, i);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return zs(t, s, i);
  };
}
const ye = _b(0.42, 0, 0.58, 1);
function Eb(e, t) {
  return e.length === t.length && e.every((n, s) => n === t[s]);
}
function Rl(e, t, n) {
  if (!e.index.get(t) || n > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), i = e.cur.graph.containers(t);
  if (!Eb(o, i)) return { kind: "template" };
  for (const r of i)
    if (e.index.get(r) && e.prev.visible.has(r) !== e.cur.visible.has(r))
      return Rl(e, r, n + 1);
  return { kind: "own", id: t };
}
function or(e, t, n = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const s = e.drawn;
  if (s && (!s(t, e.prev.lasting, e.prev.visible) || !s(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && n < 8) {
    for (const i of o)
      if (e.prev.visible.has(i) !== e.cur.visible.has(i) && !(!e.prev.drawn.has(i) && !e.cur.drawn.has(i)) && or(e, i, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Rl(e, t, 0);
}
function Ob(e, t) {
  const n = e?.indexOf(t) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ko(e) {
  return [...new Set(e ?? [])];
}
function zb(e, t) {
  for (const [n, s] of t.emphasis)
    if (s === "dimmed" != (e.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Tb(e, t) {
  const { index: n, prev: s, cur: o } = e, i = [], r = (l) => n.order(l), a = { at: "t0", duration: zt.main }, c = { at: "t0", duration: zt.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = or(e, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    i.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: Ob(u ? t.show : t.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((l, h) => i.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: r(l), timing: a, waitFor: l })), Object.keys(t.mark ?? {}).forEach((l, h) => i.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: r(l), timing: a, waitFor: l })), zb(s, o) && i.push({ id: "focus", kind: "focus", targets: Ko(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ko(t.pulse).forEach((l, h) => i.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: r(l), timing: c, waitFor: l })), (t.callout ?? []).forEach((l, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: r(l.at), timing: c })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !au(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? Ko(l.ids) : l.kind === "open" ? [l.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function Gs(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function Pb(e, t, n) {
  if (t < e) return null;
  if (n === "reduced") return { phase: 1, opacity: mt((t - e) / zt.reduced), still: !0 };
  const s = t - e, o = s % zt.loop / zt.loop, i = s < zt.loop ? mt(s / zt.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function Ab(e) {
  const { index: t, prev: n, cur: s, timeline: o, motion: i } = e, r = Math.max(0, e.t), a = (u) => oe(o.byId.get(u), r), c = _n(r, i), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of t.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), b = s.drawn.has(d);
    let g = b ? 1 : 0, $ = null;
    if (m !== b) {
      $ = b ? "appear" : "disappear";
      const O = or(e, d), M = O.kind === "template" ? e.carried(d, b) : a(`${b ? "appear" : "disappear"}:${O.id}`);
      g = b ? M : 1 - M;
    }
    const x = (O, M) => {
      const P = o.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`), _ = O === "mark" || n.set.get(d)?.[O] !== s.set.get(d)?.[O];
      if (P && (_ || !M)) return oe(P, r);
      if (!M) return 1;
      const A = e.carries?.(d, O);
      return A ? oe(o.byId.get(A), r) : P ? oe(P, r) : 1;
    }, v = [];
    n.pulse.includes(d) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const y = o.byId.get(`pulse:${d}`);
    if (y) {
      const O = Pb(y.start, r, i);
      O && v.push(O);
    }
    const S = !m && b ? Gs(s, d) : Rt(Gs(n, d), Gs(s, d), l);
    h.set(d, {
      id: d,
      visible: g,
      entering: g > 0 && g < 1 ? $ : null,
      dim: S,
      status: me(f.status, p.status, x("status", f.status !== p.status)),
      badge: me(f.badge, p.badge, x("badge", f.badge !== p.badge)),
      label: me(f.label, p.label, x("label", f.label !== p.label)),
      sublabel: me(f.sublabel, p.sublabel, x("sublabel", f.sublabel !== p.sublabel)),
      mark: me(f.mark, p.mark, x("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function Rb(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && s.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Gs(t, o.id),
      status: me(i.status, i.status, 1),
      badge: me(i.badge, i.badge, 1),
      label: me(i.label, i.label, 1),
      sublabel: me(i.sublabel, i.sublabel, 1),
      mark: me(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function Ib(e, t, n, s, o) {
  const i = (d) => oe(n.byId.get(d), s), r = _n(s, o), a = [];
  if (e.title !== null && r > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: r }), t.title !== null) {
    const d = i("title");
    d > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: d });
  }
  const c = [];
  r > 0 && e.callouts.forEach((d, f) => c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: r })), t.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: oe(p, s) });
  });
  const l = n.byId.get("camera"), h = oe(l, s), u = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: l ? h : 1 } : { from: e.region, to: t.region, p: l ? ye(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function Cb(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((n, s) => ({ key: `callout:${String(e.index)}:${String(s)}`, step: e.index, at: n.at, text: n.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function ir(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % zt.loop / zt.loop;
}
function jb(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === gn.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const Lb = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Nb {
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
    if (n.length > 0) return `It is visible at ${pb(n)}.`;
    const s = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${ao(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const n = Lb.exec(t);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const i = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${T(s)} and ${T(o)}.`;
    const c = i.map((h) => {
      const u = this.index.ends(h);
      return `${T(h)} (from ${T(u?.[0] ?? "")} to ${T(u?.[1] ?? "")})`;
    }), l = a(i[0]);
    return `${i.length === 1 ? `The ${l}` : `The ${l}s`} between ${T(s)} and ${T(o)}: ${c.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, n, s, o) {
    const i = this.index.get(n);
    if (!i) {
      this.sink.error(t, `No object with id ${T(n)}.`, this.lineHint(n) ?? re(n, o ?? this.index.ids()));
      return;
    }
    const r = this.hooks.nameable?.(n, s);
    if (r !== void 0) {
      const a = typeof r == "string" ? r : r.message, c = typeof r == "string" ? void 0 : r.hint;
      this.sink.error(t, a, c ?? `Remove ${T(n)} from ${T(s)}.`);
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
    fb(this.sink, i, n);
    const r = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...i, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${T(l)} is ${On(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(u, `${T(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${T(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(l) && this.sink.error(u, `${T(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const h = [...i, "set", c], u = this.exists(h, c, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = ao(On(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${T(m)} to set.`, `${f} accepts: ${jb(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${kt(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...i, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...i, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...i, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...i, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...i, "callout", l, "at"], c.at, o, "callout"));
  }
}
class bn {
  constructor(t, n, s) {
    this.index = t, this.steps = n, this.hooks = s, this.states = Mb(t, n, s), this.kinds = Fi(s.kinds ?? []);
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
    return [...Tb(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(t, n, s, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return Ab({ ...r, timeline: s, t: n, motion: o, carried: i, carries: a ? (c, l) => a(c, l, r) : void 0 });
  }
  commonFrame(t, n, s, o) {
    return Ib(this.state(t - 1), this.state(t), s, n, o);
  }
  settled(t, n, s, o = !0) {
    const i = o ? _n(n, s) : 0, r = this.state(t);
    return { objects: Rb({ index: this.index }, r, i), common: Cb(r, i) };
  }
  refs(t) {
    return new Nb(this.index, this.states, t, this.hooks);
  }
}
class Zo {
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
const Zb = [
  { name: "node", line: !1, hideable: !0, patch: { status: gn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: nr, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Db = "";
function wn(e) {
  return e ?? Db;
}
class rr {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Jo(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Zo(Zb);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, n, s, o) {
    const i = { owner: n, direction: t.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(wn(n), i);
    const r = n === null ? [] : [n], a = { level: n, levelDepth: s, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    t.nodes.forEach((c, l) => {
      const h = [...o, "nodes", l];
      this.index.add({
        ...a,
        id: c.id,
        type: "node",
        order: this.order++,
        path: h,
        containers: c.group !== void 0 ? [c.group, ...r] : [...r],
        group: c.group ?? null,
        kind: c.kind,
        hasInside: c.inside !== void 0,
        label: c.label,
        sublabel: c.sublabel ?? null,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        node: c
      }), i.nodes.includes(c.id) || i.nodes.push(c.id), c.inside && this.addLevel(c.inside, c.id, s + 1, [...h, "inside"]);
    }), t.edges.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "edge",
        order: this.order++,
        path: [...o, "edges", l],
        containers: [...r],
        ends: [c.from, c.to],
        style: c.style,
        label: c.label ?? null,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        edge: c
      }), i.edges.includes(c.id) || i.edges.push(c.id);
    }), t.groups.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "group",
        order: this.order++,
        path: [...o, "groups", l],
        containers: [...r],
        label: c.label,
        hidden: c.hidden ?? !1,
        change: c.change ?? null,
        groupDef: c
      }), i.groups.includes(c.id) || i.groups.push(c.id);
    });
  }
  get objects() {
    return this.index.objects;
  }
  get(t) {
    return this.index.get(t);
  }
  level(t) {
    return this.levels.get(wn(t));
  }
  ancestors(t) {
    const n = [];
    let s = this.index.get(t)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(t, n) {
    return [...this.edgesByPair.get(Jo(t, n)) ?? [], ...this.edgesByPair.get(Jo(n, t)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const n of this.index.objects.values()) n.type === "node" && t++;
    return t;
  }
}
function Jo(e, t) {
  return `${e}\0${t}`;
}
function Xt(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function Sn(e, t, n) {
  const s = Xt(n);
  if (s === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Fb(e, t, n) {
  const s = Xt(n);
  return s === null || t === s || e.get(t)?.level === s ? !0 : Sn(e, t, n);
}
function Il(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function Wb(e, t, n) {
  const s = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = e.edgesJoining(i, r).filter((h) => n.has(h)), l = a.find((h) => e.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    s.push({ from: i, to: r, edge: l, forward: l === null ? !0 : e.get(l)?.ends?.[0] === i });
  }
  return s;
}
function ha(e, t) {
  const n = Il(e, t);
  return { open: t, openPath: n, openNodes: new Set(n) };
}
function Cl(e) {
  return {
    initial: () => ha(e, null),
    lasting: (t, n) => n.open === void 0 ? t : ha(e, n.open),
    moment: (t, n) => ({
      packets: (t?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Wb(e, s.path, n.drawn),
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
    drawn: (t, n) => Fb(e, t, n),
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
function Ze(e) {
  return e === null ? "at the top level" : `inside ${T(e)}`;
}
function Gb(e) {
  const t = [], n = (s, o, i, r) => {
    t.push({ level: s, owner: o, depth: i, path: r }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, i + 1, [...r, "nodes", c, "inside"]);
    });
  };
  return n(e, null, 0, []), t;
}
function jl(e, t, n) {
  gb(n, t, e.edges ?? []), e.nodes.forEach((s, o) => {
    s.inside && jl(s.inside, [...t, "nodes", o, "inside"], n);
  });
}
function Hb(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${cn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Gb(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > Y.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(Y.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > Y.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), en(n, [...o.path, "nodes"], o.level.nodes.length, Y.nodesPerLevel, "nodes on one level"), en(n, [...o.path, "edges"], o.level.edges.length, Y.edgesPerLevel, "edges on one level"), en(n, [...o.path, "groups"], o.level.groups.length, Y.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (we(n, l, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${T(a.group)} ${Ze(o.owner)}.`, re(a.group, r) ?? (r.length > 0 ? `Groups here: ${kt(r)}.` : `Add the group to "groups" ${Ze(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${T(a.group)} is ${Ze(h.level)}, but this node is ${Ze(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      we(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = e.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${T(u)} is ${On(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${T(u)} is ${Ze(d.level)}, but this edge is ${Ze(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${T(u)}.`, re(u, i) ?? `Nodes ${Ze(o.owner)}: ${kt(i)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => we(n, [...o.path, "groups", c], a));
  }
  const s = e.nodeCount();
  en(n, ["nodes"], s, Y.nodesPerScene, "nodes in the scene, all levels together");
}
class Bb {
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
      const r = [...this.model.objects.values()].filter((c) => c.hasInside).map((c) => c.id), a = this.refs.exists([...o, "open"], n.open, "open", r);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${T(n.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${kt(r)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${T(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const i = n.send ?? [];
    i.length > Y.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(Y.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, s));
  }
  checkPacket(t, n, s, o) {
    const i = this.refs.sink;
    Wt(i, [...t, "label"], n.label, Y.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(n.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, u) => {
      const d = [...t, "path", u], f = this.model.get(h);
      if (!f) {
        i.error(d, `No node with id ${T(h)}.`, re(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(d, `${T(h)} is ${On(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(d, `${T(h)} is ${Ze(f.level)}, but the packet starts ${Ze(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        i.error(d, `The path visits ${T(h)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      o.drawn.has(h) || (i.error(d, `${T(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), l = !1);
    }), !!l)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${T(u)} and ${T(d)} is not visible at this step.`, `Show ${T(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${T(u)} and ${T(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Ub(e, t, n) {
  const s = n.sink;
  jl(e, [], s);
  const o = new rr(t);
  Hb(o, t, s), Wt(s, ["title"], t.title, Y.sceneTitle, "The title"), Wt(s, ["summary"], t.summary, Y.summary, "The summary"), No(s, t.steps.length, n.inDeck);
  const i = new bn(o.index, t.steps, Cl(o)), r = new Bb(o, i.refs(s));
  return t.steps.forEach((a, c) => r.check(c)), { model: o, states: i.states };
}
function Vb(e, t) {
  const n = 1 - t, s = n * n * n, o = 3 * n * n * t, i = 3 * n * t * t, r = t * t * t;
  return { x: s * e[0].x + o * e[1].x + i * e[2].x + r * e[3].x, y: s * e[0].y + o * e[1].y + i * e[2].y + r * e[3].y };
}
class vs {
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
    const i = this.points[s], r = this.points[o] ?? i, a = this.lengths[s] ?? 0, l = (this.lengths[o] ?? a) - a, h = l > 0 ? (n - a) / l : 0;
    return { point: { x: i.x + (r.x - i.x) * h, y: i.y + (r.y - i.y) * h }, angle: Math.atan2(r.y - i.y, r.x - i.x) };
  }
}
function Ll(e, t = 16) {
  const n = [];
  return e.forEach((s, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) n.push(Vb(s, i / t));
  }), n;
}
function xe(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), n = Math.min(n, i.y), s = Math.max(s, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: n, width: s - t, height: o - n };
}
function Ot(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function qb(e, t) {
  let n = [e];
  for (const s of t) {
    const o = [];
    for (const i of n) {
      const r = Math.max(i.x, s.x), a = Math.max(i.y, s.y), c = Math.min(i.x + i.width, s.x + s.width), l = Math.min(i.y + i.height, s.y + s.height);
      if (c <= r || l <= a) {
        o.push(i);
        continue;
      }
      a > i.y && o.push({ x: i.x, y: i.y, width: i.width, height: a - i.y }), l < i.y + i.height && o.push({ x: i.x, y: l, width: i.width, height: i.y + i.height - l }), r > i.x && o.push({ x: i.x, y: a, width: r - i.x, height: l - a }), c < i.x + i.width && o.push({ x: c, y: a, width: i.x + i.width - c, height: l - a });
    }
    n = o;
  }
  return n;
}
function Rn(e, t) {
  const n = Math.min(e.x + e.width, t.x + t.width) - Math.max(e.x, t.x), s = Math.min(e.y + e.height, t.y + t.height) - Math.max(e.y, t.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Ts(e, t, n) {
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
const qe = [0, 1];
function Qn(e, t, n, s, o) {
  const i = o.x + o.width, r = o.y + o.height;
  if (e < o.x && n < o.x || e > i && n > i || t < o.y && s < o.y || t > r && s > r) return !1;
  const a = n - e, c = s - t;
  return qe[0] = 0, qe[1] = 1, !Ts(-a, e - o.x, qe) || !Ts(a, i - e, qe) || !Ts(-c, t - o.y, qe) || !Ts(c, r - t, qe) ? !1 : qe[1] - qe[0] > 0.02;
}
const be = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function ua(e, t) {
  const n = Math.hypot(t.x - e.x, t.y - e.y);
  return n > 0 ? { x: (t.x - e.x) / n, y: (t.y - e.y) / n } : { x: 1, y: 0 };
}
function Nn(e, t) {
  const n = new vs([...e]), s = n.length;
  return t ? ua(n.at(Math.max(0, s - be.probe) / Math.max(1, s)).point, n.at(1).point) : ua(n.at(0).point, n.at(Math.min(s, be.probe) / Math.max(1, s)).point);
}
function Je(e, t, n) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (n / 2);
}
function Xb(e, t, n, s, o) {
  const i = Math.hypot(n.x - e.x, n.y - e.y), r = Math.max(be.bend * i, o), a = { x: e.x + t.x * r, y: e.y + t.y * r }, c = { x: n.x - s.x * r, y: n.y - s.y * r }, l = [];
  for (let h = 1; h < be.curve; h++) {
    const u = h / be.curve, d = 1 - u, f = d * d * d, p = 3 * d * d * u, m = 3 * d * u * u, b = u * u * u;
    l.push({ x: f * e.x + p * a.x + m * c.x + b * n.x, y: f * e.y + p * a.y + m * c.y + b * n.y });
  }
  return l;
}
function da(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function xi(e, t) {
  const n = mt((t + e.ein - e.a) / (2 * e.ein)), s = mt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, n - s);
}
function Yb(e) {
  const t = mt(e);
  return t * t * (3 - 2 * t);
}
function Kb(e, t) {
  return e.peak > 0 ? Yb(xi(e, t) / e.peak) : 0;
}
function Jb(e) {
  const { path: t, lines: n, width: s, height: o } = e;
  if (n.length === 0 || n.length !== t.length - 1) return null;
  const i = n[0], r = n[n.length - 1], a = i[0], c = Nn(i, !1), l = Je(c, s, o), h = e.room(t[0] ?? "", a, { x: -c.x, y: -c.y }), u = r[r.length - 1], d = Nn(r, !0), f = Je(d, s, o), p = e.room(t[t.length - 1] ?? "", u, d), m = da(l, h), b = da(f, p), g = fa(e, m, b), $ = ye(be.settle), x = $ * g.weighted / (1 - 2 * $), v = Math.max(0, Math.min(x, h - l - m)), y = Math.max(0, Math.min(x, p - f - b));
  return { ...v > 0 || y > 0 ? fa(e, m + v, b + y) : g, fadeIn: l - m, fadeOut: f - b };
}
function fa(e, t, n) {
  const { path: s, lines: o, width: i, height: r } = e, a = [];
  let c = 0;
  const l = (R) => {
    const G = a[a.length - 1];
    if (G) {
      const N = Math.hypot(R.x - G.x, R.y - G.y);
      if (N < 1e-6) return;
      c += N;
    }
    a.push(R);
  }, h = () => c, u = o[0], d = u[0], f = Nn(u, !1), p = Je(f, i, r);
  l({ x: d.x - f.x * t, y: d.y - f.y * t });
  const m = [], b = [];
  o.forEach((R, G) => {
    const N = R[0], et = R[R.length - 1];
    if (G > 0) {
      const st = m[G - 1], at = Nn(R, !1), ot = be.turn * Math.max(Je(st.d, i, r), Je(at, i, r)), nt = st.d.x * at.x + st.d.y * at.y < -0.5;
      for (const dt of Xb(st.p, st.d, N, at, nt ? ot : 0)) l(dt);
    }
    l(N), b.push({ p: N, d: Nn(R, !1), at: h() });
    for (const st of R) l(st);
    m.push({ p: et, d: Nn(R, !0), at: h() });
  });
  const g = m[m.length - 1], $ = Je(g.d, i, r);
  l({ x: g.p.x + g.d.x * n, y: g.p.y + g.d.y * n });
  const x = new vs(a), v = 0, y = x.length, S = [], O = b[0];
  S.push({ node: s[0] ?? "", a: -1e9, b: O.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let R = 1; R < s.length - 1; R++) {
    const G = m[R - 1], N = b[R];
    S.push({ node: s[R] ?? "", a: G.at, b: N.at, ein: Je(G.d, i, r), eout: Je(N.d, i, r), peak: 1, first: !1, last: !1 });
  }
  S.push({ node: s[s.length - 1] ?? "", a: g.at, b: be.far, ein: $, eout: $, peak: 1, first: !1, last: !0 });
  for (const R of S) {
    let G = 0;
    const N = Math.max(v, R.a - R.ein), et = Math.min(y, R.b + R.eout);
    for (let st = N; st <= et; st += 1) G = Math.max(G, xi(R, st));
    G = Math.max(G, xi(R, et)), R.peak = G;
  }
  const M = [];
  for (const R of S) {
    if (R.first || R.last) continue;
    const G = R.a + R.ein, N = R.b - R.eout;
    N > G && M.push({ from: G, to: N });
  }
  const P = [];
  let _ = v, A = 0;
  for (const R of M)
    R.from > _ && (P.push({ from: _, to: R.from, weight: 1, at: A }), A += R.from - _), P.push({ from: R.from, to: R.to, weight: be.inside, at: A }), A += (R.to - R.from) * be.inside, _ = R.to;
  return y > _ && (P.push({ from: _, to: y, weight: 1, at: A }), A += y - _), { line: x, start: v, end: y, spans: S, stretches: P, weighted: A, fadeIn: 0, fadeOut: 0 };
}
function Qb(e, t) {
  const n = mt(t) * e.weighted;
  let s = e.stretches[0];
  for (const o of e.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : e.start;
}
function tv(e, t, n, s) {
  const o = Qb(e, t), i = /* @__PURE__ */ new Map();
  for (const c of e.spans) {
    let l = Kb(c, o);
    c.first && (l *= mt(n)), c.last && s < 1 && (l = mt(s)), l > (i.get(c.node) ?? 0) && i.set(c.node, l);
  }
  let r = 1;
  s < 1 ? r = 0 : (e.fadeIn > 0 && (r = Math.min(r, mt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (r = Math.min(r, mt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function pa(e, t, n) {
  return Sn(e, t, n) ? Xt(n) : null;
}
function ar(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  if (Xt(t) === null && Xt(n) === null) return i;
  for (const r of e.objects.values()) {
    if (r.type !== "edge") continue;
    const a = pa(e, r.id, t), c = pa(e, r.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), i.set(r.id, l);
  }
  return i;
}
function Nl(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), c = t.state(n), l = o.byId.get("open"), h = l ? oe(l, r) : 1, u = t.objectFrames(n, r, o, i, (v, y) => i === "reduced" ? h : mt(y ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const v of e.objects.values()) {
    if (!v.hasInside) continue;
    const y = a.lasting.openNodes.has(v.id), S = c.lasting.openNodes.has(v.id);
    let O = S ? 1 : 0;
    l && y !== S && (i === "reduced" ? O = S ? h : 1 - h : O = S ? ye(mt(2 * h)) : 1 - ye(mt(2 * h - 1))), d.set(v.id, O);
  }
  const f = l ? i === "reduced" ? 1 - h : 1 - mt(2 * h) : 0, p = l ? i === "reduced" ? h : mt(2 * h - 1) : 1, m = ar(e, a.lasting, c.lasting, f, p), b = /* @__PURE__ */ new Map(), g = [], $ = [];
  for (const v of c.moment.packets) {
    const y = o.byId.get(`packet:${String(v.index)}`);
    if (!y) continue;
    const S = e.get(v.path[0] ?? "")?.level ?? null, O = { key: `packet:${String(v.index)}`, level: S, hops: v.hops, label: v.label, tone: v.tone };
    if (i === "reduced") {
      if (r < y.start) continue;
      const P = mt((r - y.start) / zt.reduced);
      g.push({ ...O, fraction: 1, opacity: P, still: !0, lead: 1, tail: 1 });
      for (const _ of v.hops) _.edge !== null && b.set(_.edge, Math.max(b.get(_.edge) ?? 0, P));
      continue;
    }
    const M = du(o, y, r);
    M !== null && (M < y.duration ? g.push({ ...O, fraction: ye(M / y.duration), opacity: 1, still: !1, lead: mt(M / be.lead), tail: 1 }) : M < y.duration + be.tail && $.push({ ...O, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (M - y.duration) / be.tail }));
  }
  let x = i === "full" && (g.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (i === "full" && !x) {
    for (const [v, y] of c.objects)
      if (y.status === "busy" && c.drawn.has(v)) {
        x = !0;
        break;
      }
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: x,
    step: n,
    t: r,
    motion: i,
    objects: u,
    open: d,
    forms: m,
    highlight: b,
    packets: g,
    landings: $,
    busyPhase: ir(r, i)
  };
}
function ki(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), c = /* @__PURE__ */ new Map();
  for (const l of e.objects.values()) l.hasInside && c.set(l.id, r.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: ar(e, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function ev(e, t, n, s) {
  if (s === n.lasting) return n;
  const o = t.gate, i = o ? (p) => o(p, s) : null, r = Al(e, t, s), a = (p) => r.containers(p), c = co(e, n.objects, i, a), l = i ? co(e, n.objects, null, a) : c, h = t.drawn, u = h ? new Set([...c].filter((p) => h(p, s, c))) : c, f = t.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: c, placed: l, drawn: u, graph: r, region: f, emphasis: Pl(n.focus, r, c), lasting: s };
}
const $i = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Zl = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', C = {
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
}, nv = 0.31;
function ys(e) {
  return nv * e;
}
function Dl(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? Zl : $i}`;
}
function Fl(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const lo = "http://www.w3.org/2000/svg", ma = /* @__PURE__ */ new WeakMap();
function k(e) {
  return (Math.round(e * 100) / 100).toString();
}
function I(e, t, n) {
  let s = ma.get(e);
  s || (s = /* @__PURE__ */ new Map(), ma.set(e, s));
  const o = n === null ? null : typeof n == "number" ? k(n) : n, i = s.get(t);
  if (o === null) {
    if (i === void 0) return;
    s.delete(t), e.removeAttribute(t);
    return;
  }
  i !== o && (s.set(t, o), e.setAttribute(t, o));
}
function V(e, t) {
  const n = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  I(e, "opacity", n === 1 ? null : n), I(e, "visibility", n === 0 ? "hidden" : null);
}
function sv(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function E(e, t, n = {}, s) {
  const o = e.createElementNS(lo, t);
  for (const [i, r] of Object.entries(n)) I(o, i, r);
  return s && s.appendChild(o), o;
}
function Yt(e, t, n = 1) {
  const s = `translate(${k(e)} ${k(t)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function Zt(e, t, n, s) {
  const o = { d: n };
  return s && (o.class = s), E(e, "path", o, t);
}
function Wl(e, t) {
  const n = E(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      Zt(e, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), E(e, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Zt(e, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Zt(e, n, "M4.6 6.6H10");
      break;
    case "worker":
      Zt(e, n, "M13 8A5 5 0 1 1 11.4 4.4"), Zt(e, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Zt(e, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      E(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Zt(e, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Zt(e, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Zt(e, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Zt(e, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      E(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Zt(e, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      E(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), E(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), E(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Zt(e, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      E(e, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Zt(e, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      E(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Do(e, t) {
  const n = E(e, "g", { class: `rv-status rv-status-${t}` }), s = [];
  switch (t) {
    case "active":
      E(e, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      E(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(E(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      E(e, "circle", { r: 8, class: "rv-chip" }, n), Zt(e, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      E(e, "circle", { r: 8, class: "rv-chip-strong" }, n), Zt(e, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      E(e, "circle", { r: 8, class: "rv-chip" }, n), Zt(e, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function dn(e, t) {
  const n = E(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      E(e, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Zt(e, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      E(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Zt(e, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      E(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Zt(e, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function ov(e) {
  const t = E(e, "g", { class: "rv-open-sign" });
  E(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    E(e, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function iv(e) {
  const t = E(e, "g", { class: "rv-chevron" });
  return E(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), Zt(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const rv = 0.35, nn = { height: 19, pad: 16, overhang: 8 };
function $e(e, t) {
  return Math.ceil(t.width(e, C.badge)) + nn.pad;
}
function ae(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function Me(e) {
  return 1 - (1 - rv) * e.dim;
}
function qt(e, t, n, s, o) {
  const i = Math.min(o, n / 2, s / 2);
  return `M${k(e + i)} ${k(t)}H${k(e + n - i)}A${k(i)} ${k(i)} 0 0 1 ${k(e + n)} ${k(t + i)}V${k(t + s - i)}A${k(i)} ${k(i)} 0 0 1 ${k(e + n - i)} ${k(t + s)}H${k(e + i)}A${k(i)} ${k(i)} 0 0 1 ${k(e)} ${k(t + s - i)}V${k(t + i)}A${k(i)} ${k(i)} 0 0 1 ${k(e + i)} ${k(t)}Z`;
}
const ie = {
  status: (e) => e === "busy" ? { w: 12, h: 7 } : e === "active" ? { w: 6, h: 6 } : { w: 8, h: 8 },
  mark: () => ({ w: 7.5, h: 7.5 }),
  open: { w: 8, h: 8 }
};
function Gl(e, t, n, s = 1) {
  const o = n.w * s, i = n.h * s;
  return { rect: { x: e - o, y: t - i, width: 2 * o, height: 2 * i }, radius: Math.min(o, i) };
}
function Lt(e) {
  return e.from === e.to ? [[e.from, 0], [e.to, 1]] : [[e.from, 1 - e.p], [e.to, e.p]];
}
const ts = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Ue {
  constructor(t, n, s = "rv-ring") {
    this.doc = t, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, n) {
    for (; this.paths.length < t.length; ) this.paths.push(E(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const i = t[o];
      if (!i) {
        V(s, 0);
        return;
      }
      const r = i.still ? ts.still : ts.start + ts.grow * i.phase, a = n(r);
      I(s, "d", a.d), I(s, "transform", a.transform ?? null), V(s, (i.still ? ts.alphaStill : ts.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class ke {
  constructor(t, n, s, o) {
    this.doc = t, this.order = s, this.build = o, this.group = E(t, "g", {}, n);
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
      for (const [a, c] of this.cache) {
        const l = this.order.indexOf(a);
        l > o && l < r && (i = c.element, r = l);
      }
      this.group.insertBefore(n.element, i), this.cache.set(t, n);
    }
    return n;
  }
  draw(t, n, s) {
    I(this.group, "transform", `${Yt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${k(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || V(r.element, 0);
    this.shown = { x: n.x, y: n.y, scale: n.scale, keys: [...o.keys()] };
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (V(a.element, r), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        I(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), V(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
  cover(t, n = 0, s = 0, o = 1) {
    const i = this.shown;
    if (!i || o <= 0) return null;
    let r = 0, a = 0;
    for (const c of i.keys) {
      if (!this.get(c)) continue;
      const l = t(c);
      l && (r = Math.max(r, l.w), a = Math.max(a, l.h));
    }
    return r > 0 && a > 0 ? Gl(i.x + n, i.y + s, { w: r, h: a }, i.scale) : null;
  }
}
class Yn {
  constructor(t, n, s) {
    this.env = s, this.group = E(t, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const i = E(t, "g", {}, this.group), r = E(t, "rect", { class: "rv-badge-box", height: nn.height, y: -19 / 2, rx: nn.height / 2 }, i), a = E(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: ys(C.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  shown = null;
  draw(t, n) {
    I(this.group, "transform", Yt(n.x, n.y, n.scale));
    const s = [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ], o = [];
    this.shown = { place: n, spans: o }, s.forEach(([i, r], a) => {
      const c = this.pills[a];
      if (!c) return;
      if (i === null || r <= 0) {
        V(c.root, 0);
        return;
      }
      c.value !== i && (c.value = i, c.text.textContent = i, c.width = $e(i, this.env.measure));
      const l = n.align === "end" ? nn.overhang - c.width : -8;
      I(c.box, "x", l), I(c.box, "width", c.width), I(c.text, "x", l + c.width / 2), V(c.root, r), o.push([l, l + c.width]);
    });
  }
  cover(t = 0, n = 0, s = 1) {
    const o = this.shown;
    if (!o || o.spans.length === 0 || s <= 0) return null;
    const { x: i, y: r, scale: a } = o.place, c = Math.min(...o.spans.map((u) => u[0])), l = Math.max(...o.spans.map((u) => u[1])), h = nn.height * a;
    return { rect: { x: i + t + c * a, y: r + n - h / 2, width: (l - c) * a, height: h }, radius: h / 2 };
  }
}
const av = new Set("iljtf.,;:'|!()[]{} "), cv = new Set("mwMW@%");
function lv(e) {
  return e === " " || av.has(e) ? 0.3 : cv.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const ho = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let n = 0;
    for (const s of e) n += lv(s);
    return n * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function hv(e) {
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
  if (!t) return ho;
  const n = t, s = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = Dl(i), a = `${r}\0${o}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = r;
      const l = n.measureText(o).width;
      return s.set(a, l), l;
    }
  };
}
function uv(e, t) {
  const n = e.createElementNS(lo, "svg");
  n.setAttribute("class", "rv-measure"), n.setAttribute("aria-hidden", "true"), n.setAttribute("style", "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none");
  const s = e.createElementNS(lo, "text");
  n.appendChild(s);
  const o = /* @__PURE__ */ new Map();
  return {
    element: n,
    width(i, r) {
      const a = Dl(r), c = `${a}\0${i}`, l = o.get(c);
      if (l !== void 0) return l;
      if (!n.isConnected || typeof s.getComputedTextLength != "function") return t.width(i, r);
      s.setAttribute("style", `font: ${a}`), s.textContent = i;
      const h = s.getComputedTextLength();
      return !(h > 0) && i.trim() !== "" ? t.width(i, r) : (o.set(c, h), h);
    }
  };
}
function ee(e, t, n, s) {
  const o = e.split(/\s+/).filter((a) => a.length > 0);
  if (o.length === 0) return [""];
  const i = [];
  let r = "";
  for (const a of o) {
    const c = r === "" ? a : `${r} ${a}`;
    if (r === "" || s.width(c, t) <= n) {
      r = c;
      continue;
    }
    i.push(r), r = a;
  }
  return r !== "" && i.push(r), i;
}
function Be(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, n.width(o, t));
  return s;
}
class te {
  constructor(t, n, s, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = E(t, "g", {}, n), this.text = E(t, "text", { class: s }, this.group);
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
      for (this.current = t, this.lines = t === null ? [] : ee(t, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(E(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => sv(s, this.lines[o] ?? ""));
    }
    I(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      I(s, "x", n.x), I(s, "y", n.y + o * n.line + n.line / 2 + ys(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(t, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(E(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          V(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - r / 2 : s.x - r, c = s.y + i * s.line + s.line / 2 + 0.5;
        I(o, "x1", a - 1), I(o, "x2", a + r + 1), I(o, "y1", c), I(o, "y2", c), V(o, t);
      });
    }
  }
  opacity(t) {
    V(this.group, t);
  }
  fill(t) {
    I(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const St = { length: 8, half: 4.6, back: 1 }, Ke = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Hl(e, t, n) {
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
function dv(e) {
  const t = e.segments.map((m) => [...m]), n = t[t.length - 1], s = e.endDirection;
  n && (n[3] = { x: n[3].x - s.x * St.length, y: n[3].y - s.y * St.length }, n[2] = { x: n[2].x - s.x * St.length * 0.5, y: n[2].y - s.y * St.length * 0.5 });
  let o = "";
  t.forEach((m, b) => {
    b === 0 && (o += `M${k(m[0].x)} ${k(m[0].y)}`), o += `C${k(m[1].x)} ${k(m[1].y)} ${k(m[2].x)} ${k(m[2].y)} ${k(m[3].x)} ${k(m[3].y)}`;
  });
  const i = e.end, r = { x: i.x - s.x * (St.length + St.back), y: i.y - s.y * (St.length + St.back) }, a = { x: -s.y, y: s.x }, c = `M${k(i.x)} ${k(i.y)}L${k(r.x + a.x * St.half)} ${k(r.y + a.y * St.half)}L${k(r.x - a.x * St.half)} ${k(r.y - a.y * St.half)}Z`, l = Ll(e.segments, Ke.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, b) => {
    const g = Math.hypot(m.x - e.mid.x, m.y - e.mid.y);
    g < u && (u = g, h = b);
  });
  const d = l[Math.max(0, h - 1)] ?? e.mid, f = l[Math.min(l.length - 1, h + 1)] ?? e.mid, p = new vs(l);
  return { samples: l, line: o, arrow: c, mid: e.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class cr {
  constructor(t, n, s, o, i, r, a, c = "rv-edge") {
    this.doc = t, this.id = s, this.route = o, this.style = i, this.labelBox = r, this.geometry = dv(o), this.root = E(t, "g", { class: c, "data-id": s }, n), this.highlight = E(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = E(t, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: E(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: E(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new te(t, this.root, "rv-edge-label", C.edgeLabel, a.measure)), this.extra = E(t, "g", {}, this.root), this.mark = new ke(t, this.root, He, (l, h) => ({ element: dn(l, h), dots: [] })), this.status = new ke(t, this.root, nr, (l, h) => h === "active" ? { element: iv(l), dots: [] } : h === "error" || h === "off" ? Do(l, h) : null);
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
      x: Rt(n.label.x, n.labelAside.x, s),
      y: Rt(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  covers() {
    if (this.shown <= 0) return [];
    const t = [], n = this.status.cover((o) => o === "active" ? { w: 7.5, h: 7.5 } : o === "idle" ? null : ie.status(o)), s = this.mark.cover(ie.mark);
    return n && t.push(n), s && t.push(s), t;
  }
  draw(t, n, s = 1) {
    const o = t.visible * Me(t) * s;
    if (this.shown = o, V(this.root, o), o <= 0) return;
    V(this.highlight, n);
    const i = ae(t.status, "active");
    Lt(t.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, I(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), I(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), I(m.line, "style", i > 0 ? `stroke-width: ${k((this.style === "data" ? Ke.dataWidth : Ke.width) + Ke.activeExtra * i)}px` : null), V(m.line, f), V(m.arrow, f));
    });
    const r = ae(t.mark, "removed"), a = this.labelRect(1 - ae(t.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Lt(t.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", g = this.labelBox?.textWidth ?? a.width, $ = b ? a.x + c + (a.width - c - g) / 2 : a.x + c;
      m.set(d, { x: $, y: a.y, anchor: "start", width: g + 1, line: C.edgeLabel.line }), m.opacity(f), m.strike(r);
    });
    const l = a ? { x: a.x + Ke.markInset, y: a.y + C.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: l.x, y: l.y, scale: a ? Ke.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: Ke.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(E(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Ke.halo;
    this.rings.forEach((d, f) => {
      const p = t.pulses[f];
      if (!p) {
        V(d, 0);
        return;
      }
      I(d, "style", `stroke-width: ${k(p.still ? u.still : u.start + u.grow * p.phase)}px`), V(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const lt = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, Z = {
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
function ga(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const f of e) n.set(f, []);
  for (const f of t) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of e) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], b = n.get(m.id) ?? [];
      if (m.next >= b.length) {
        o.set(m.id, 2), p.pop();
        continue;
      }
      const g = b[m.next++], $ = o.get(g.to) ?? 0;
      $ === 1 ? s.add(g.id) : $ === 0 && (o.set(g.to, 1), p.push({ id: g.to, next: 0 }));
    }
  }
  const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const f of e)
    i.set(f, []), r.set(f, []);
  for (const f of t) {
    const [p, m] = s.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    i.get(p)?.push(m), r.get(m)?.push(p);
  }
  const a = new Map(e.map((f) => [f, r.get(f)?.length ?? 0])), c = e.filter((f) => a.get(f) === 0), l = [];
  for (; c.length > 0; ) {
    const f = c.shift();
    l.push(f);
    for (const p of i.get(f) ?? []) {
      const m = (a.get(p) ?? 0) - 1;
      a.set(p, m), m === 0 && c.push(p);
    }
  }
  const h = new Set(l);
  for (const f of e) h.has(f) || l.push(f);
  const u = /* @__PURE__ */ new Map();
  for (const f of l) {
    let p = 0;
    for (const m of r.get(f) ?? []) p = Math.max(p, (u.get(m) ?? 0) + 1);
    u.set(f, p);
  }
  for (let f = 0; f < Z.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const b = r.get(m) ?? [], g = i.get(m) ?? [];
      if (b.length === 0 && g.length === 0) continue;
      const $ = b.length > 0 ? Math.max(...b.map((S) => u.get(S) ?? 0)) + 1 : -1 / 0, x = g.length > 0 ? Math.min(...g.map((S) => u.get(S) ?? 0)) - 1 : 1 / 0;
      if ($ > x) continue;
      const v = [...b.map((S) => (u.get(S) ?? 0) + 1), ...g.map((S) => (u.get(S) ?? 0) - 1)].sort((S, O) => S - O), y = v[Math.floor((v.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(x, Math.max($, y)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function Bl(e, t = "units") {
  const n = e.nodes.map((M) => M.id), s = new Set(n), o = new Set(e.groups.map((M) => M.id)), i = /* @__PURE__ */ new Map();
  for (const M of e.nodes) i.set(M.id, t === "units" && M.group !== null && o.has(M.group) ? `g:${M.group}` : `n:${M.id}`);
  const r = e.edges.filter((M) => s.has(M.from) && s.has(M.to) && M.from !== M.to), a = [], c = /* @__PURE__ */ new Set();
  for (const M of e.nodes) {
    const P = i.get(M.id);
    c.has(P) || (c.add(P), a.push(P));
  }
  const l = [];
  for (const M of r) {
    const P = i.get(M.from), _ = i.get(M.to);
    P !== _ && l.push({ id: M.id, from: P, to: _ });
  }
  const h = ga(a, l), u = /* @__PURE__ */ new Set();
  for (const M of l)
    u.add(M.from), u.add(M.to);
  const d = a.filter((M) => !u.has(M));
  if (d.length > 1) {
    const M = Math.max(0, ...[...h.rank].filter(([_]) => u.has(_)).map(([, _]) => _)) + 1, P = u.size > 0 ? M : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((_, A) => h.rank.set(_, A % Math.max(1, P)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const M of a) {
    const P = e.nodes.filter((N) => i.get(N.id) === M).map((N) => N.id), _ = new Set(P), A = r.filter((N) => _.has(N.from) && _.has(N.to)).map((N) => ({ id: N.id, from: N.from, to: N.to })), R = ga(P, A);
    let G = 0;
    for (const N of P) {
      const et = R.rank.get(N) ?? 0;
      p.set(N, et), G = Math.max(G, et);
    }
    f.set(M, G + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const M of a) {
    const P = h.rank.get(M) ?? 0;
    m.set(P, Math.max(m.get(P) ?? 1, f.get(M) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), g = [];
  let $ = 0;
  for (const M of [...m.keys()].sort((P, _) => P - _))
    b.set(M, $), $ > 0 && g.push($), $ += m.get(M) ?? 1;
  const x = /* @__PURE__ */ new Map();
  for (const M of n) {
    const P = i.get(M);
    x.set(M, (b.get(h.rank.get(P) ?? 0) ?? 0) + (p.get(M) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const M of r) (x.get(M.from) ?? 0) > (x.get(M.to) ?? 0) && v.add(M.id);
  const y = Math.max(0, $ - 1);
  if (t === "units") return { rank: x, reversed: v, breaks: g, maxRank: y };
  const S = /* @__PURE__ */ new Map();
  for (const M of e.nodes) {
    if (M.group === null || !o.has(M.group)) continue;
    const P = x.get(M.id) ?? 0, _ = S.get(M.group);
    S.set(M.group, _ ? [Math.min(_[0], P), Math.max(_[1], P)] : [P, P]);
  }
  const O = [];
  for (let M = 1; M <= y; M++) [...S.values()].some(([P, _]) => P < M && M <= _) || O.push(M);
  return { rank: x, reversed: v, breaks: O, maxRank: y };
}
function $n(e, t) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(e) && n(t) ? Z.nodeGap : n(e) || n(t) ? (Z.nodeGap + Z.dummyGap) / 2 : Z.dummyGap;
}
function fv(e) {
  const t = e.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((w) => w.id));
  for (const { node: w, layer: j } of e.nodes) {
    const W = t ? w.height : w.width, D = { key: `n:${w.id}`, kind: "node", layer: j, c: W, m: t ? w.width : w.height, anchor: W / 2, group: w.group !== null && o.has(w.group) ? w.group : null, node: w, pos: 0, offset: 0 };
    n.push(D), s.set(D.key, D);
  }
  for (const w of e.anchors) {
    const j = Math.max(Z.thin, Z.corridorShare * w.corridor), W = { key: w.key, kind: "anchor", layer: w.layer, c: j, m: 0, anchor: j / 2, group: null, pos: 0, offset: 0, ...w.pin ? { pin: w.pin } : {} };
    n.push(W), s.set(W.key, W);
  }
  const i = /* @__PURE__ */ new Map();
  for (const w of n) {
    if (w.group === null) continue;
    const j = i.get(w.group);
    i.set(w.group, j ? { first: Math.min(j.first, w.layer), last: Math.max(j.last, w.layer) } : { first: w.layer, last: w.layer });
  }
  const r = Math.min(0, ...n.map((w) => w.layer));
  for (const w of e.groups)
    i.has(w.id) || (n.push({ key: `h:${w.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: w.id, pos: 0, offset: 0 }), i.set(w.id, { first: r, last: r }));
  const a = [];
  for (const w of e.edges) {
    const j = s.get(w.from), W = s.get(w.to);
    if (!j || !W || j.layer >= W.layer) continue;
    const D = w.edge, B = j.group, F = W.group, H = j.layer, ct = W.layer, ut = (H + ct) / 2;
    let Et = H + 1;
    for (let wt = H + 1; wt < ct; wt += 2) Math.abs(wt - ut) < Math.abs(Et - ut) && (Et = wt);
    const Ct = [j];
    let le = null, Ae = null;
    const Ht = Math.max(Z.lineHalf, Z.corridorShare * 0.5 * D.corridor);
    for (let wt = H + 1; wt < ct; wt++) {
      let Kt = null;
      const vn = B !== null ? i.get(B) : void 0, Ve = F !== null ? i.get(F) : void 0;
      if (B !== null && B === F) Kt = B;
      else {
        const ue = vn !== void 0 && wt <= vn.last, Kn = Ve !== void 0 && wt >= Ve.first;
        ue && Kn ? Kt = wt - H <= ct - wt ? B : F : ue ? Kt = B : Kn && (Kt = F);
      }
      let Re;
      if (wt === Et && w.labelled && D.label) {
        const ue = D.labelGap + D.statusRoom;
        Re = t ? { key: `l:${D.id}`, kind: "label", layer: wt, c: D.label.height + ue + Ht, m: D.label.width + 2 * Z.labelPadMain, anchor: D.label.height + ue, group: Kt, pos: 0, offset: 0 } : { key: `l:${D.id}`, kind: "label", layer: wt, c: Ht + ue + D.label.width, m: D.label.height + 2 * Z.labelPadMain, anchor: Ht, group: Kt, pos: 0, offset: 0 }, le = Re;
      } else {
        const ue = Math.max(Z.thin, Z.corridorShare * D.corridor);
        Re = { key: `d:${D.id}:${String(wt)}`, kind: "dummy", layer: wt, c: ue, m: 0, anchor: ue / 2, group: Kt, pos: 0, offset: 0 };
      }
      wt === Et && (Ae = Re), n.push(Re), Ct.push(Re);
    }
    Ct.push(W), a.push({ id: D.id, edge: D, elements: Ct, labelEl: le, midEl: Ae ?? j });
  }
  const c = new Map(e.groups.map((w) => [w.id, w.labelWidth])), l = e.flip === !0 && !t, h = t || l ? 0 : Z.groupHeader, u = l ? Z.groupHeader : 0;
  if (!t)
    for (const [w, j] of i) {
      const W = l ? a.some((B) => B.elements.some((F, H) => H + 1 < B.elements.length && F.layer === j.last && F.group === w && B.elements[H + 1].group !== w)) : a.some((B) => B.elements.some((F, H) => H > 0 && F.layer === j.first && F.group === w && B.elements[H - 1].group !== w)), D = l ? j.last : j.first;
      W && n.push({ key: `t:${w}`, kind: "title", layer: D, c: c.get(w) ?? 0, m: 0, anchor: 0, group: w, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((w) => w.layer)), f = Math.max(...n.map((w) => w.layer));
  for (const [w, j] of i)
    for (let W = j.first; W <= j.last; W++)
      n.some((D) => D.layer === W && D.group === w) || n.push({ key: `h:${w}:${String(W)}`, kind: "hold", layer: W, c: 0, m: 0, anchor: 0, group: w, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const w of n) p[w.layer - d]?.push(w);
  const m = (w) => w - d, b = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Map(), $ = /* @__PURE__ */ new Map(), x = (w, j, W) => {
    let D = $.get(w);
    D || (D = /* @__PURE__ */ new Map(), $.set(w, D)), D.set(j, W);
  };
  for (const w of a)
    for (let j = 0; j + 1 < w.elements.length; j++) {
      const W = w.elements[j], D = w.elements[j + 1];
      g.set(W, [...g.get(W) ?? [], D]), b.set(D, [...b.get(D) ?? [], W]);
      const B = W.kind !== "node" && D.kind !== "node" ? 8 : W.kind !== "node" || D.kind !== "node" ? 2 : 1;
      x(W, D, B), x(D, W, B);
    }
  const v = e.nodes.map(({ node: w }) => s.get(`n:${w.id}`)).filter((w) => w !== void 0);
  bv(p, b, g, v, a);
  const y = /* @__PURE__ */ new Map();
  for (const [w, j] of i) y.set(w, { group: w, first: j.first, last: j.last, members: n.filter((W) => W.group === w), size: 0, top: 0 });
  yv(p, a, y, m), wv(a);
  for (const w of y.values()) xv(w, p, m, b, g, $, t, c.get(w.group) ?? 0);
  kv(p, y, b, g, $);
  const S = (w) => {
    if (w.group !== null) {
      const j = y.get(w.group);
      if (j) return j.top + w.offset;
    }
    return w.pos;
  };
  $v(a, p, m, y, S);
  const O = Mv(a, S), M = /* @__PURE__ */ new Map();
  for (const w of a) {
    const j = w.elements[0], W = w.elements[w.elements.length - 1], D = [{ layer: j.layer, m: 0, c: O.get(`out:${w.id}`) ?? S(j) + j.anchor, el: j, side: "start" }];
    for (let B = 1; B + 1 < w.elements.length; B++) {
      const F = w.elements[B], H = S(F) + F.anchor;
      F.kind === "label" ? D.push({ layer: F.layer, m: 0, c: H, el: F, side: "start" }, { layer: F.layer, m: 0, c: H, el: F, side: "end" }) : D.push({ layer: F.layer, m: 0, c: H, el: F, side: "through" });
    }
    D.push({ layer: W.layer, m: 0, c: O.get(`in:${w.id}`) ?? S(W) + W.anchor, el: W, side: "end" });
    for (let B = 1; B < D.length; B++) {
      const F = D[B], H = D[B - 1];
      (F.el.kind === "dummy" && Math.abs(F.c - H.c) < Z.snap || Math.abs(F.c - H.c) < 0.5) && (F.c = H.c);
    }
    for (let B = D.length - 2; B > 0; B--) {
      const F = D[B], H = D[B + 1];
      F.el.kind === "dummy" && Math.abs(F.c - H.c) < Z.snap && (F.c = H.c);
    }
    for (let B = 1; B < D.length; B++) {
      const F = D[B], H = D[B - 1];
      F.el.kind === "node" && Math.abs(F.c - H.c) < 2 && (F.c = H.c);
    }
    M.set(w.id, D);
  }
  const P = [];
  for (const [w, j] of M)
    for (let W = 0; W + 1 < j.length; W++) {
      const D = j[W], B = j[W + 1];
      D.layer === B.layer || Math.abs(D.c - B.c) < 0.5 || P.push({ chain: w, index: W, layer: D.layer, a: D, b: B, lo: 0, hi: 0, lane: 0 });
    }
  const _ = /* @__PURE__ */ new Map();
  for (const w of P) _.set(w.layer, [..._.get(w.layer) ?? [], w]);
  const A = /* @__PURE__ */ new Map(), R = (w, j) => w.el.kind === "node" ? j === "start" ? Z.startClear : Z.endClear : w.el.kind === "label" ? Z.corner : 0;
  for (const [w, j] of _) {
    const W = pv(j.map((B) => [Math.min(B.a.c, B.b.c) - Z.laneGap / 2, Math.max(B.a.c, B.b.c) + Z.laneGap / 2]));
    let D = Math.max(...j.map((B) => R(B.a, "start") + R(B.b, "end"))) + 2 * Z.corner + (W - 1) * Z.laneGap;
    for (const B of y.values())
      B.last === w && (D += Z.groupPad + Z.bendClear + u), B.first === w + 1 && (D += Z.groupPad + Z.bendClear + h);
    A.set(m(w + 1), D);
  }
  const G = p.map((w) => Math.max(0, ...w.map((j) => j.m))), N = /* @__PURE__ */ new Map(), et = /* @__PURE__ */ new Map();
  for (const w of y.values())
    N.set(w.group, Z.groupPad + h), et.set(w.group, Z.groupPad + u);
  const st = [...y.values()].map((w) => ({ ...w, first: m(w.first), last: m(w.last) })), at = [];
  for (const w of a) {
    const j = w.elements[0], W = w.elements[w.elements.length - 1], D = w.edge.run ?? 0;
    D > 0 && j.kind === "node" && W.kind === "node" && at.push({ a: m(j.layer), b: m(W.layer), half: (j.m + W.m) / 2, run: D });
  }
  let ot = ya(p, G, st, N, et, t, A, at);
  if (t) {
    let w = !1;
    for (const j of st) {
      const W = va(j, ot, G, et) - ba(j, ot, G, N), D = (c.get(j.group) ?? 0) + 2 * Z.groupPad;
      if (W < D) {
        const B = (D - W) / 2;
        N.set(j.group, (N.get(j.group) ?? 0) + B), et.set(j.group, (et.get(j.group) ?? 0) + B), w = !0;
      }
    }
    w && (ot = ya(p, G, st, N, et, t, A, at));
  }
  const nt = (w) => ot[m(w.layer)] ?? 0, dt = /* @__PURE__ */ new Map();
  for (const w of v) dt.set(w.node?.id ?? w.key, { m: nt(w) - w.m / 2, c: S(w), mw: w.m, cw: w.c });
  const X = /* @__PURE__ */ new Map();
  for (const w of st) {
    const j = ba(w, ot, G, N), W = va(w, ot, G, et);
    let D = 1 / 0, B = -1 / 0;
    for (const ut of w.members) {
      if (ut.kind === "hold" || ut.kind === "title") continue;
      const Et = ot[m(ut.layer)] ?? 0;
      D = Math.min(D, Et - ut.m / 2), B = Math.max(B, Et + ut.m / 2);
    }
    let F = D === 1 / 0 ? j : D - Z.groupPad - h, H = B === -1 / 0 ? W : B + Z.groupPad + u;
    const ct = t ? (c.get(w.group) ?? 0) + 2 * Z.groupPad : 0;
    if (H - F < ct) {
      const ut = (ct - (H - F)) / 2;
      F = Math.max(j, F - ut), H = Math.min(W, Math.max(H + ut, F + ct));
    }
    X.set(w.group, { m: F, c: w.top, mw: H - F, cw: w.size });
  }
  for (const w of M.values())
    for (const j of w) {
      const W = j.el, D = nt(W), B = W.node?.attach, F = j.c - S(W);
      W.kind === "node" ? j.m = j.side === "start" ? D + W.m / 2 - (B?.far(F, W.c) ?? 0) : D - W.m / 2 + (B?.near(F, W.c) ?? 0) : W.kind === "label" ? j.m = j.side === "start" ? D - W.m / 2 : D + W.m / 2 : j.m = D;
    }
  const K = /* @__PURE__ */ new Map();
  for (const w of a) for (const j of w.elements) j.kind !== "node" && K.set(j, w.id);
  const $t = [...X.values()];
  for (const w of P) {
    const j = Math.min(w.a.c, w.b.c) - Z.bendClear, W = Math.max(w.a.c, w.b.c) + Z.bendClear, D = (H, ct) => ct > j && H < W;
    let B = w.a.m, F = w.b.m;
    w.a.el.kind === "node" ? B = nt(w.a.el) + w.a.el.m / 2 + Z.startClear : w.a.el.kind === "label" && (B = w.a.m + Z.corner), w.b.el.kind === "node" ? F = nt(w.b.el) - w.b.el.m / 2 - Z.endClear : w.b.el.kind === "label" && (F = w.b.m - Z.corner);
    for (const H of p[m(w.a.layer)] ?? [])
      H === w.a.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === w.chain || D(S(H), S(H) + H.c) && (B = Math.max(B, nt(H) + H.m / 2 + Z.bendClear));
    for (const H of p[m(w.b.layer)] ?? [])
      H === w.b.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === w.chain || D(S(H), S(H) + H.c) && (F = Math.min(F, nt(H) - H.m / 2 - Z.bendClear));
    for (const H of $t) {
      if (!D(H.c, H.c + H.cw)) continue;
      const ct = H.m, ut = H.m + H.mw;
      ct > w.a.m && ct < w.b.m && (F = Math.min(F, ct - Z.bendClear)), ut > w.a.m && ut < w.b.m && (B = Math.max(B, ut + Z.bendClear));
    }
    if (F - B < 2) {
      const H = (ot[m(w.a.layer)] ?? 0) + (G[m(w.a.layer)] ?? 0) / 2, ct = (ot[m(w.b.layer)] ?? 0) - (G[m(w.b.layer)] ?? 0) / 2, ut = Math.min(w.b.m - 1, Math.max(w.a.m + 1, (H + ct) / 2));
      B = ut - 1, F = ut + 1;
    }
    w.lo = B, w.hi = F;
  }
  for (const w of _.values()) mv(w);
  const J = /* @__PURE__ */ new Map();
  for (const w of a) {
    const j = M.get(w.id) ?? [], W = /* @__PURE__ */ new Map();
    for (const Ht of P) Ht.chain === w.id && W.set(Ht.index, Ht.lane);
    const D = [];
    j.forEach((Ht, wt) => {
      D.push({ m: Ht.m, c: Ht.c });
      const Kt = W.get(wt), vn = j[wt + 1];
      Kt !== void 0 && vn && D.push({ m: Kt, c: Ht.c }, { m: Kt, c: vn.c });
    });
    const B = Bs(Hs(D));
    let F = null, H = null;
    const ct = w.edge.label;
    if (ct && w.labelEl) {
      const Ht = nt(w.labelEl), wt = S(w.labelEl) + w.labelEl.anchor;
      t ? (F = { m: Ht - ct.width / 2, c: wt - w.edge.labelGap - ct.height, mw: ct.width, cw: ct.height }, H = { ...F, c: F.c - w.edge.statusRoom }) : (F = { m: Ht - ct.height / 2, c: wt + w.edge.labelGap, mw: ct.height, cw: ct.width }, H = { ...F, c: F.c + w.edge.statusRoom });
    }
    const ut = j[0], Et = j[j.length - 1], Ct = w.midEl, le = j.find((Ht) => Ht.el === Ct), Ae = Ct === w.elements[0] || !le ? { m: ut.m, c: ut.c } : { m: nt(Ct), c: le.c };
    J.set(w.id, { cubics: B, first: { m: ut.m, c: ut.c }, last: { m: Et.m, c: Et.c }, label: F, labelAside: H, mid: Ae });
  }
  let tt = 1 / 0, z = -1 / 0, U = 1 / 0, it = -1 / 0;
  const Q = (w) => {
    tt = Math.min(tt, w.m), z = Math.max(z, w.m + w.mw), U = Math.min(U, w.c), it = Math.max(it, w.c + w.cw);
  };
  for (const w of dt.values()) Q(w);
  for (const w of X.values()) Q(w);
  for (const w of J.values()) {
    for (const j of w.cubics) for (const W of j) Q({ m: W.m, c: W.c, mw: 0, cw: 0 });
    w.label && Q(w.label), w.labelAside && Q(w.labelAside);
  }
  for (const w of p) for (const j of w) j.kind === "anchor" && Q({ m: nt(j), c: S(j), mw: 0, cw: j.c });
  return tt === 1 / 0 && (tt = 0, z = 0, U = 0, it = 0), { nodes: dt, groups: X, chains: J, extent: { m0: tt, m1: z, c0: U, c1: it } };
}
function pv(e) {
  const t = [];
  for (const [o, i] of e) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let n = 0, s = 0;
  for (const [, o] of t)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function mv(e) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], n = e.slice().sort((i, r) => t(i)[0] - t(r)[0]), s = [];
  let o = -1 / 0;
  for (const i of n) {
    const [r, a] = t(i), c = s[s.length - 1];
    c && r < o + Z.laneGap ? (c.push(i), o = Math.max(o, a)) : (s.push([i]), o = a);
  }
  for (const i of s) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), c = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), l = [...a, ...c], h = Math.max(...l.map((f) => f.lo)), u = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(Z.laneGap * 1.5, f / (d - 1)) : 0, m = (h + u) / 2;
      l.forEach((b, g) => {
        b.lane = d === 1 ? (b.lo + b.hi) / 2 : m + (g - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Hs(e) {
  const t = [];
  for (const n of e) {
    const s = t[t.length - 1];
    s && Math.abs(s.m - n.m) < 0.01 && Math.abs(s.c - n.c) < 0.01 || t.push(n);
  }
  for (let n = t.length - 2; n > 0; n--) {
    const s = t[n - 1], o = t[n], i = t[n + 1], r = Math.hypot(i.m - s.m, i.c - s.c) || 1, a = Math.abs((o.m - s.m) * (i.c - s.c) - (o.c - s.c) * (i.m - s.m)) / r, c = (o.m - s.m) * (i.m - o.m) + (o.c - s.c) * (i.c - o.c);
    a < 0.05 && c >= 0 && t.splice(n, 1);
  }
  return t;
}
function ba(e, t, n, s) {
  return (t[e.first] ?? 0) - (n[e.first] ?? 0) / 2 - (s.get(e.group) ?? 0);
}
function va(e, t, n, s) {
  return (t[e.last] ?? 0) + (n[e.last] ?? 0) / 2 + (s.get(e.group) ?? 0);
}
function ya(e, t, n, s, o, i, r, a = []) {
  const c = [], l = i ? Z.minRankGapRight : Z.minRankGapDown;
  let h = 0;
  for (let u = 0; u < e.length; u++) {
    if (u === 0) {
      c.push(0);
      continue;
    }
    let d = Z.layerGap;
    const f = e[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (l - (t[f] ?? 0)) / 2, r.get(u) ?? 0);
    for (const p of n)
      p.first === u && (d = Math.max(d, (s.get(p.group) ?? 0) + Z.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + Z.frameClear));
    h += (t[u - 1] ?? 0) / 2 + d + (t[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (c[p.a] ?? 0) + p.half + p.run));
    c.push(h);
  }
  return c;
}
function gv(e, t, n) {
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
  let c = 0, l = 0;
  for (const h of r) {
    let u = 0;
    for (let d = h + 1; d > 0; d -= d & -d) u += a[d] ?? 0;
    c += l - u;
    for (let d = h + 1; d <= o.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    l++;
  }
  return c;
}
function wa(e, t) {
  let n = 0;
  for (let s = 0; s + 1 < e.length; s++) n += gv(e, t, s);
  return n;
}
function Ps(e, t) {
  let n = 0;
  for (const s of e) for (const o of t) s > o && n++;
  return n;
}
function bv(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const b = m.pop();
      if (i.has(b)) continue;
      i.set(b, r++);
      const g = n.get(b) ?? [];
      for (let $ = g.length - 1; $ >= 0; $--) m.push(g[$]);
    }
  };
  for (const p of e) for (const m of p) m.kind === "anchor" && (t.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (t.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of o) for (const m of p.elements) i.has(m) || i.set(m, r++);
  for (const p of e) for (const m of p) i.has(m) || i.set(m, r++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const b of e)
      for (const g of b) {
        if (g.group === null) continue;
        const $ = m.get(g.group) ?? { sum: 0, n: 0 };
        $.sum += p(g), $.n += 1, m.set(g.group, $);
      }
    for (const [b, g] of m) c.set(b, g.sum / g.n);
  }, h = (p) => i.get(p) ?? 0;
  l(h);
  for (let p = 0; p < e.length; p++) e[p] = xa(e[p] ?? [], h, c);
  let u = e.map((p) => p.slice()), d = wa(e, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((y, S) => b.set(y, v.length > 1 ? S / (v.length - 1) : 0.5));
    const g = m ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const v of g) {
      const y = e[v] ?? [], S = (M) => {
        const _ = ((m ? t.get(M) : n.get(M)) ?? []).map((A) => b.get(A)).filter((A) => A !== void 0);
        return _.length === 0 ? b.get(M) ?? 0 : _.reduce((A, R) => A + R, 0) / _.length;
      }, O = new Map(y.map((M) => [M, S(M)]));
      e[v] = xa(y, (M) => O.get(M) ?? 0, c), e[v]?.forEach((M, P, _) => b.set(M, _.length > 1 ? P / (_.length - 1) : 0.5));
    }
    const $ = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((y, S) => $.set(y, v.length > 1 ? S / (v.length - 1) : 0.5));
    l((v) => $.get(v) ?? 0), vv(e, t, n);
    const x = wa(e, n);
    x < d ? (d = x, u = e.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = u[p] ?? [];
}
function vv(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const i of e) i.forEach((r, a) => s.set(r, a));
  const o = (i, r) => (r.get(i) ?? []).map((a) => s.get(a) ?? 0);
  for (let i = 0; i < 6; i++) {
    let r = !1;
    for (let a = 0; a < e.length; a++) {
      const c = e[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const h = c[l], u = c[l + 1];
          if (h.group !== u.group || h.kind === "title" || u.kind === "title" || h.pin || u.pin) continue;
          const d = o(h, t), f = o(u, t), p = o(h, n), m = o(u, n), b = Ps(d, f) + Ps(p, m);
          Ps(f, d) + Ps(m, p) < b && (c[l] = u, c[l + 1] = h, s.set(h, l + 1), s.set(u, l), r = !0);
        }
    }
    if (!r) break;
  }
}
function xa(e, t, n) {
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
  const c = a.map((u) => u.entry), l = c.map((u, d) => u.group !== null ? d : -1).filter((u) => u >= 0), h = c.filter((u) => u.group !== null).sort((u, d) => (n.get(u.group ?? "") ?? 0) - (n.get(d.group ?? "") ?? 0) || (u.group ?? "").localeCompare(d.group ?? ""));
  return l.forEach((u, d) => {
    c[u] = h[d];
  }), c.flatMap((u) => u.els);
}
function yv(e, t, n, s) {
  for (const o of n.values())
    for (const i of t) {
      const r = i.elements.filter((l) => l.group !== o.group && l.layer >= o.first && l.layer <= o.last && l.kind !== "node");
      if (r.length < 2) continue;
      const a = (l) => {
        const h = e[s(l.layer)] ?? [], u = h.indexOf(l), d = h.findIndex((f) => f.group === o.group);
        return d < 0 || u < 0 ? null : u < d ? "before" : "after";
      }, c = a(r[0]);
      if (c !== null)
        for (const l of r.slice(1)) {
          const h = a(l);
          if (h === c || h === null) continue;
          const u = e[s(l.layer)] ?? [];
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
function Ul(e, t) {
  const n = e?.reserve;
  return n ? t === "near" ? [Math.max(Z.portEdge, n.nearStart), Math.max(Z.portEdge, n.nearEnd)] : [Math.max(Z.portEdge, n.farStart), Math.max(Z.portEdge, n.farEnd)] : [Z.portEdge, Z.portEdge];
}
function Vl(e, t) {
  return Math.max(Z.portGap, Math.min(Z.portCorridorMax, e + t));
}
function wv(e) {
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
      const a = o[r], c = a.length;
      if (c < 1 || s.node?.span) continue;
      const [l, h] = Ul(s.node, r), u = Math.max(0, ...a);
      i = Math.max(i, l + h + (c - 1) * Vl(u, u) + (c > 1 ? 0 : 2 * Z.portEdge));
    }
    i > s.c + 0.01 && (s.c = Math.ceil(i / 2) * 2, s.anchor = s.c / 2);
  }
}
function xv(e, t, n, s, o, i, r, a) {
  const c = new Set(e.members), l = [];
  for (let $ = e.first; $ <= e.last; $++) l.push((t[n($)] ?? []).filter((x) => c.has(x)));
  for (const $ of l) {
    let x = 0;
    $.forEach((v, y) => {
      y > 0 && (x += $n($[y - 1], v)), v.offset = x, x += v.c;
    });
  }
  for (let $ = 0; $ < 30; $++) {
    const x = $ % 2 === 0 ? l : l.slice().reverse();
    for (const v of x)
      v.forEach((y, S) => {
        if (y.kind === "title") return;
        const O = [...s.get(y) ?? [], ...o.get(y) ?? []].filter((G) => c.has(G));
        let M = y.offset;
        if (O.length > 0) {
          let G = 0, N = 0;
          for (const et of O) {
            const st = i.get(y)?.get(et) ?? 1;
            G += st * (et.offset + et.anchor), N += st;
          }
          M = G / N - y.anchor;
        }
        const P = v[S - 1], _ = v[S + 1], A = P ? P.offset + P.c + $n(P, y) : -1 / 0, R = _ ? _.offset - y.c - $n(y, _) : 1 / 0;
        y.offset = Math.min(Math.max(M, A), Math.max(A, R));
      });
  }
  const h = l.find(($) => $.some((x) => x.kind === "title")), u = h?.find(($) => $.kind === "title");
  if (h && u) {
    const $ = e.members.filter((y) => y.kind !== "hold" && y.kind !== "title");
    u.offset = $.length > 0 ? Math.min(...$.map((y) => y.offset)) : 0;
    let x = u.offset + u.c, v = u;
    for (const y of h)
      y === u || y.kind === "hold" || (y.offset = Math.max(y.offset, x + $n(v, y)), x = y.offset + y.c, v = y);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const $ of e.members)
    $.kind !== "hold" && (d = Math.min(d, $.offset), f = Math.max(f, $.offset + $.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = Z.groupPad + (r ? Z.groupHeader : 0);
  let m = f - d;
  const b = r ? Z.groupHeader : a;
  let g = 0;
  m < b && (g = (b - m) / 2, m = b);
  for (const $ of e.members) $.offset = $.kind === "hold" ? p + g : $.offset - d + p + g;
  e.size = p + m + Z.groupPad;
}
function kv(e, t, n, s, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const g of t.values()) {
    const $ = { kind: "block", block: g, top: 0 };
    i.push($);
    for (const x of g.members) r.set(x, $);
  }
  for (const g of e)
    for (const $ of g) {
      if (r.has($)) continue;
      const x = { kind: "el", el: $, top: 0 };
      i.push(x), r.set($, x);
    }
  const a = (g) => g.kind === "el" ? g.el.c : g.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const g of i)
    c.set(g, /* @__PURE__ */ new Map()), l.set(g, /* @__PURE__ */ new Map());
  for (const g of e)
    for (let $ = 0; $ + 1 < g.length; $++) {
      const x = g[$], v = g[$ + 1], y = r.get(x), S = r.get(v);
      if (y === S) continue;
      const O = y.kind === "block" || S.kind === "block" ? Z.blockGap : $n(x, v), M = l.get(y)?.get(S) ?? -1 / 0;
      O > M && (l.get(y)?.set(S, O), c.get(S)?.set(y, O));
    }
  const h = new Map(i.map((g) => [g, c.get(g)?.size ?? 0])), u = i.filter((g) => h.get(g) === 0), d = [];
  for (; u.length > 0; ) {
    const g = u.shift();
    d.push(g);
    for (const $ of l.get(g)?.keys() ?? []) {
      const x = (h.get($) ?? 0) - 1;
      h.set($, x), x === 0 && u.push($);
    }
  }
  if (d.length < i.length) {
    const g = new Set(d);
    for (const $ of i) g.has($) || d.push($);
  }
  for (const g of d) {
    let $ = 0;
    for (const [x, v] of c.get(g) ?? []) $ = Math.max($, x.top + a(x) + v);
    g.top = $;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [g, $] of r) f.set(g, $.kind === "block" ? g.offset + g.anchor : g.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const g of i) {
    const $ = [], x = g.kind === "el" ? [g.el] : g.block.members;
    for (const v of x)
      for (const y of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const S = r.get(y);
        !S || S === g || $.push({ own: f.get(v) ?? 0, other: S, otherRel: f.get(y) ?? 0, w: o.get(v)?.get(y) ?? 1 });
      }
    p.set(g, $);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of i) m.set(g, { preds: [...c.get(g) ?? []], succs: [...l.get(g) ?? []] });
  const b = d.slice().reverse();
  for (let g = 0; g < 60; g++) {
    const $ = g % 2 === 0 ? d : b;
    let x = 0;
    for (const v of $) {
      const y = p.get(v) ?? [];
      if (y.length === 0) continue;
      let S = 0, O = 0;
      for (const G of y)
        S += G.w * (G.other.top + G.otherRel - G.own), O += G.w;
      const M = S / O;
      let P = -1 / 0, _ = 1 / 0;
      const A = m.get(v);
      for (const [G, N] of A?.preds ?? []) P = Math.max(P, G.top + a(G) + N);
      for (const [G, N] of A?.succs ?? []) _ = Math.min(_, G.top - a(v) - N);
      P > _ && (_ = P);
      const R = Math.min(Math.max(M, P), _);
      x = Math.max(x, Math.abs(R - v.top)), v.top = R;
    }
    if (x < 0.05 && g > 4) break;
  }
  for (const g of i)
    g.kind === "el" ? g.el.pos = g.top : g.block.top = g.top;
}
function $v(e, t, n, s, o) {
  const i = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top + u.size + Z.blockGap : o(l) + l.c + $n(l, h);
  }, r = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top - Z.blockGap : o(l) - $n(h, l);
  }, a = (l, h) => {
    const u = t[n(l.layer)] ?? [], d = u.indexOf(l), f = u[d - 1], p = u[d + 1], m = o(l) + h;
    if (f && i(f, l) > m + 0.01 || p && m + l.c > r(p, l) + 0.01) return !1;
    const b = l.group !== null ? s.get(l.group) : void 0;
    if (b) {
      const g = l.offset + h;
      if (g < Z.groupPad - 0.01 || g + l.c > b.size - Z.groupPad + 0.01) return !1;
      l.offset = g;
    } else l.pos += h;
    return !0;
  }, c = (l) => l.kind === "node" ? o(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : o(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const h of e)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [c(h.elements[u - 1]) - f, c(h.elements[u + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < Z.straightReach).sort((m, b) => Math.abs(m) - Math.abs(b));
        for (const m of p) if (a(d, m)) break;
      }
}
function Mv(e, t) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = (i, r, a, c, l) => {
    let h = s.get(i);
    h || (h = /* @__PURE__ */ new Map(), s.set(i, h)), h.set(r, [...h.get(r) ?? [], { key: a, other: c, corridor: l }]);
  };
  for (const i of e) {
    const r = i.elements[0], a = i.elements[i.elements.length - 1], c = i.elements[1], l = i.elements[i.elements.length - 2];
    r.kind === "node" && o(r, "far", `out:${i.id}`, t(c) + c.anchor, i.edge.corridor), a.kind === "node" && o(a, "near", `in:${i.id}`, t(l) + l.anchor, i.edge.corridor);
  }
  for (const [i, r] of s)
    for (const [a, c] of r) {
      c.sort((O, M) => O.other - M.other || O.key.localeCompare(M.key));
      const l = t(i), [h, u] = Ul(i.node, a), d = i.node?.span?.(a, i.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : i.c - u), m = Math.min(Math.max(f, l + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), b = c.length;
      if (b === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const g = [];
      for (let O = 0; O + 1 < b; O++) g.push(Math.max(Z.portSpread, Vl(c[O].corridor, c[O + 1].corridor)));
      const $ = g.reduce((O, M) => O + M, 0), x = $ > 0 ? Math.min(1, Math.max(0, p - f) / $) : 0, v = $ * x;
      let y = m - v / 2;
      y < f && (y = f), y + v > p && (y = Math.max(f, p - v));
      let S = y;
      c.forEach((O, M) => {
        n.set(O.key, S), S += (g[M] ?? 0) * x;
      });
    }
  return n;
}
function ka(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const As = 0.5523;
function Bs(e) {
  const t = [];
  if (e.length < 2) return t;
  let n = e[0];
  for (let s = 1; s < e.length; s++) {
    const o = e[s], i = e[s + 1];
    if (!i) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && t.push(ka(n, o));
      break;
    }
    const r = e[s - 1], a = Math.hypot(o.m - r.m, o.c - r.c), c = Math.hypot(i.m - o.m, i.c - o.c), l = Math.min(Z.corner, a / 2, c / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, u = { m: (i.m - o.m) / (c || 1), c: (i.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && t.push(ka(n, d)), l > 0.01 && t.push([d, { m: d.m + h.m * l * As, c: d.c + h.c * l * As }, { m: f.m - u.m * l * As, c: f.c - u.c * l * As }, f]), n = f;
  }
  return t;
}
function Mi(e, t) {
  return Math.max(0, e.bands.findIndex(([n, s]) => t >= n && t <= s));
}
function Sv(e) {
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
function Si(e, t, n) {
  const s = e.direction === "right", o = new Set(e.nodes.map((z) => z.id)), r = e.edges.filter((z) => o.has(z.from) && o.has(z.to) && z.from !== z.to).map((z) => {
    const U = t.reversed.has(z.id), it = U ? z.to : z.from, Q = U ? z.from : z.to;
    return { edge: z, u: it, v: Q, reversed: U, bu: Mi(n, t.rank.get(it) ?? 0), bv: Mi(n, t.rank.get(Q) ?? 0) };
  }), a = r.filter((z) => z.bu !== z.bv), c = (z) => z.bv === z.bu + 1, l = [];
  n.bands.forEach(([z, U], it) => {
    const Q = a.some((F) => F.bv === it) ? 1 : 0, w = { right: s, flip: n.bands.length > 1 && it % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, j = /* @__PURE__ */ new Set();
    for (const F of e.nodes) {
      const H = t.rank.get(F.id) ?? 0;
      H < z || H > U || (j.add(F.id), w.nodes.push({ node: F, layer: 2 * (H - z + Q) }));
    }
    const W = new Set(e.nodes.filter((F) => j.has(F.id) && F.group !== null).map((F) => F.group));
    w.groups = e.groups.filter((F) => W.has(F.id) || it === 0 && !e.nodes.some((H) => H.group === F.id));
    const D = 2 * (U - z + Q + 1), B = (F) => 2 * ((t.rank.get(F) ?? 0) - z + Q);
    for (const F of r)
      if (F.bu === it && F.bv === it) w.edges.push({ edge: F.edge, from: `n:${F.u}`, to: `n:${F.v}`, labelled: !0 });
      else if (F.bu === it) {
        const H = `x:${F.edge.id}`, ct = c(F);
        w.anchors.push({ key: H, layer: ct ? B(F.u) + 2 : D, corridor: F.edge.corridor, ...ct ? { pin: "last" } : {} }), w.edges.push({ edge: F.edge, from: `n:${F.u}`, to: H, labelled: !0 });
      } else if (F.bv === it) {
        const H = `e:${F.edge.id}`, ct = c(F);
        w.anchors.push({ key: H, layer: ct ? B(F.v) - 2 : 0, corridor: F.edge.corridor, ...ct ? { pin: "first" } : {} }), w.edges.push({ edge: F.edge, from: H, to: `n:${F.v}`, labelled: !1 });
      }
    l.push(fv(w));
  });
  const h = n.bands.length > 1;
  for (let z = 1; z < l.length; z += 2) h && (l[z] = Sv(l[z]));
  const u = (z) => z % 2 === 0 ? "high" : "low", d = (z) => z % 2 === 0 ? "low" : "high", f = (z) => u(z.bu) === d(z.bv) && !c(z), p = Math.min(Z.gutterLaneMax, Math.max(Z.laneGap, ...a.map((z) => Z.corridorShare * z.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const z of a) {
    if (f(z)) continue;
    const U = z.bv - 1;
    m.set(U, [...m.get(U) ?? [], z]);
  }
  const b = Math.max(0, ...l.map((z) => z.extent.m1 - z.extent.m0)), g = [];
  let $ = 0;
  l.forEach((z, U) => {
    const it = U % 2 === 1 && h ? b - z.extent.m1 : -z.extent.m0;
    g.push({ dm: it, dc: $ - z.extent.c0 });
    const Q = m.get(U)?.length ?? 0;
    $ += z.extent.c1 - z.extent.c0 + 2 * Z.gutterPad + Math.max(0, Q - 1) * p;
  });
  const x = (z, U) => ({ m: U.m + (g[z]?.dm ?? 0), c: U.c + (g[z]?.dc ?? 0) }), v = (z, U) => ({ ...U, m: U.m + (g[z]?.dm ?? 0), c: U.c + (g[z]?.dc ?? 0) }), y = (z) => {
    const U = l[z.bu]?.chains.get(z.edge.id);
    return U ? x(z.bu, U.last) : { m: 0, c: 0 };
  }, S = (z) => {
    const U = l[z.bv]?.chains.get(z.edge.id);
    return U ? x(z.bv, U.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const z of ["high", "low"]) {
    const U = a.filter((Q) => !c(Q) && (u(Q.bu) === z || d(Q.bv) === z)), it = (Q) => f(Q) ? Math.abs(S(Q).c - y(Q).c) : 1 / 0;
    U.sort((Q, w) => it(Q) - it(w) || y(Q).c - y(w).c || Q.edge.id.localeCompare(w.edge.id)), U.forEach((Q, w) => O.set(`${z}|${Q.edge.id}`, z === "high" ? b + Z.lanePad + w * Z.laneGap : -20 - w * Z.laneGap));
  }
  const M = /* @__PURE__ */ new Map();
  for (const [z, U] of m) {
    const it = (W) => c(W) ? Math.abs(S(W).m - y(W).m) : 1e9 + y(W).c, Q = U.slice().sort((W, D) => it(D) - it(W) || W.edge.id.localeCompare(D.edge.id)), w = l[z], j = (g[z]?.dc ?? 0) + (w?.extent.c1 ?? 0) + Z.gutterPad;
    Q.forEach((W, D) => M.set(W, j + (Q.length - 1 - D) * p));
  }
  const P = (z) => s ? { x: z.m, y: z.c } : { x: z.c, y: z.m }, _ = (z) => s ? { x: z.m, y: z.c, width: z.mw, height: z.cw } : { x: z.c, y: z.m, width: z.cw, height: z.mw }, A = /* @__PURE__ */ new Map(), R = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map();
  l.forEach((z, U) => {
    for (const [it, Q] of z.nodes) {
      const w = v(U, Q);
      A.set(it, _(w));
      const j = t.rank.get(it) ?? 0, W = N.get(j);
      N.set(j, W ? { m0: Math.min(W.m0, w.m), m1: Math.max(W.m1, w.m + w.mw), c0: Math.min(W.c0, w.c), c1: Math.max(W.c1, w.c + w.cw) } : { m0: w.m, m1: w.m + w.mw, c0: w.c, c1: w.c + w.cw });
    }
    for (const [it, Q] of z.groups) {
      const w = _(v(U, Q));
      R.has(it) || R.set(it, w), G.set(it, [...G.get(it) ?? [], w]);
    }
  });
  const et = (z, U) => U.map((it) => x(z, it)), st = /* @__PURE__ */ new Map();
  for (const z of r) {
    const U = l[z.bu]?.chains.get(z.edge.id);
    if (!U) continue;
    let it = U.cubics.map((H) => et(z.bu, H)), Q = x(z.bu, U.mid);
    const w = U.label ? v(z.bu, U.label) : null, j = U.labelAside ? v(z.bu, U.labelAside) : null;
    if (z.bu !== z.bv) {
      const H = l[z.bv]?.chains.get(z.edge.id);
      if (!H) continue;
      const ct = x(z.bu, U.last), ut = x(z.bv, H.first), Et = O.get(`${u(z.bu)}|${z.edge.id}`) ?? b;
      if (c(z)) {
        const Ct = M.get(z) ?? (ct.c + ut.c) / 2;
        it.push(...Bs(Hs([ct, { m: ct.m, c: Ct }, { m: ut.m, c: Ct }, ut]))), U.label || (Q = { m: (ct.m + ut.m) / 2, c: Ct });
      } else if (f(z))
        it.push(...Bs(Hs([ct, { m: Et, c: ct.c }, { m: Et, c: ut.c }, ut]))), U.label || (Q = { m: Et, c: (ct.c + ut.c) / 2 });
      else {
        const Ct = O.get(`${d(z.bv)}|${z.edge.id}`) ?? 0, le = M.get(z) ?? ct.c;
        it.push(...Bs(Hs([ct, { m: Et, c: ct.c }, { m: Et, c: le }, { m: Ct, c: le }, { m: Ct, c: ut.c }, ut]))), U.label || (Q = { m: Et, c: (ct.c + le) / 2 });
      }
      it.push(...H.cubics.map((Ct) => et(z.bv, Ct)));
    }
    if (z.reversed && (it = it.slice().reverse().map((H) => [H[3], H[2], H[1], H[0]])), it.length === 0) continue;
    const W = it.map((H) => H.map(P)), D = W[W.length - 1];
    let B = { x: D[3].x - D[2].x, y: D[3].y - D[2].y };
    Math.hypot(B.x, B.y) < 0.01 && (B = { x: D[3].x - D[0].x, y: D[3].y - D[0].y });
    const F = Math.hypot(B.x, B.y) || 1;
    st.set(z.edge.id, {
      id: z.edge.id,
      segments: W,
      mid: P(Q),
      axis: s ? "horizontal" : "vertical",
      label: w ? _(w) : null,
      labelAside: j ? _(j) : null,
      start: W[0][0],
      end: D[3],
      endDirection: { x: B.x / F, y: B.y / F }
    });
  }
  let at = 1 / 0, ot = 1 / 0, nt = -1 / 0, dt = -1 / 0;
  const X = (z) => {
    at = Math.min(at, z.x), ot = Math.min(ot, z.y), nt = Math.max(nt, z.x + z.width), dt = Math.max(dt, z.y + z.height);
  };
  for (const z of A.values()) X(z);
  for (const z of G.values()) for (const U of z) X(U);
  for (const z of st.values()) {
    z.label && X(z.label), z.labelAside && X(z.labelAside);
    for (const U of z.segments) for (const it of U) X({ x: it.x, y: it.y, width: 0, height: 0 });
  }
  at === 1 / 0 && (at = 0, ot = 0, nt = 0, dt = 0);
  const K = Z.margin - at, $t = Z.margin - ot, J = (z) => ({ x: z.x + K, y: z.y + $t, width: z.width, height: z.height }), tt = (z) => ({ x: z.x + K, y: z.y + $t });
  for (const [z, U] of A) A.set(z, J(U));
  for (const [z, U] of R) R.set(z, J(U));
  for (const [z, U] of G) G.set(z, U.map(J));
  for (const [z, U] of st)
    st.set(z, {
      ...U,
      segments: U.segments.map((it) => it.map(tt)),
      mid: tt(U.mid),
      label: U.label ? J(U.label) : null,
      labelAside: U.labelAside ? J(U.labelAside) : null,
      start: tt(U.start),
      end: tt(U.end)
    });
  return {
    layout: { direction: e.direction, width: nt - at + 2 * Z.margin, height: dt - ot + 2 * Z.margin, nodes: A, groups: R, groupParts: G, edges: st, bands: n.bands.length },
    rankExtent: N
  };
}
function _i(e, t, n) {
  const s = lt.height - 2 * lt.pad, o = lt.height * n - 2 * lt.pad;
  return Math.min(lt.maxScale, o / Math.max(1, e), s / Math.max(1, t));
}
function _v(e, t) {
  const n = e.maxRank, s = new Set(e.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) o.add(Math.round(t(0, a)));
  const i = /* @__PURE__ */ new Set(), r = [];
  for (const a of [...o].sort((c, l) => c - l)) {
    const c = [];
    let l = 0;
    for (; l <= n; ) {
      let u = l;
      for (; u + 1 <= n && t(l, u + 1) <= a + 0.5; ) u++;
      if (u < n) {
        for (let d = u; d > l; d--)
          if (s.has(d + 1) && t(l, d) >= Z.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      c.push([l, u]), l = u + 1;
    }
    if (c.length < 2 || c.length > Z.foldMax) continue;
    const h = c.map((u) => u.join("-")).join(",");
    i.has(h) || (i.add(h), r.push({ bands: c }));
  }
  return r;
}
function Ev(e, t, n, s) {
  const o = n.direction === "right", i = n.aspect ?? 1, r = (v, y) => {
    let S = 1 / 0, O = -1 / 0, M = 1 / 0, P = -1 / 0;
    for (let _ = v; _ <= y; _++) {
      const A = e.rankExtent.get(_);
      A && (S = Math.min(S, A.m0), O = Math.max(O, A.m1), M = Math.min(M, A.c0), P = Math.max(P, A.c1));
    }
    return S === 1 / 0 ? { main: 0, cross: 0 } : { main: O - S, cross: P - M };
  }, a = e.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = r(0, t.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (v, y) => o ? _i(v, y, i) : _i(y, v, i), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), b = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), g = f(c, l), $ = [], x = (v, y) => {
    if (!y) return !0;
    const S = Z.foldTie;
    return v.zoom > y.zoom * S ? !0 : y.zoom > v.zoom * S ? !1 : v.wraps !== y.wraps ? v.wraps < y.wraps : v.inner !== y.inner ? v.inner < y.inner : v.plan.bands.length < y.plan.bands.length;
  };
  for (const v of _v(t, (y, S) => r(y, S).main)) {
    let y = 0, S = 0;
    for (const [A, R] of v.bands) {
      const G = r(A, R);
      y = Math.max(y, G.main), S += G.cross + d * Z.bandSlack;
    }
    const O = v.bands.length;
    S += d * (1 - Z.bandSlack) + (O - 1) * (2 * Z.gutterPad + Z.laneGap), y += u + 2 * Z.lanePad + 2 * Z.laneGap;
    const M = (A) => Mi(v, t.rank.get(A) ?? 0);
    let P = 0, _ = 0;
    for (const A of b) {
      if (M(A.from) === M(A.to)) continue;
      P++;
      const R = m.get(A.from) ?? null;
      R !== null && R === (m.get(A.to) ?? null) && _++;
    }
    $.push({ plan: v, zoom: f(y, S), wraps: P, inner: _ });
  }
  return $.sort((v, y) => x(v, y) ? -1 : x(y, v) ? 1 : 0), $.filter((v) => v.zoom > g * Z.foldEstimateSlack).slice(0, Z.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function Ov(e) {
  const t = [];
  for (const n of e.edges.values()) {
    const s = [];
    n.segments.forEach((o, i) => {
      i === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), t.push(s);
  }
  return t;
}
function zv(e, t, n, s) {
  const o = (t.x - e.x) * (s.y - n.y) - (t.y - e.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((n.x - e.x) * (s.y - n.y) - (n.y - e.y) * (s.x - n.x)) / o, r = ((n.x - e.x) * (t.y - e.y) - (n.y - e.y) * (t.x - e.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function Tv(e) {
  const t = Ov(e);
  let n = 0, s = 0;
  const o = (e.width + e.height) / 2, i = t.map((l) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, b) => {
      b > 0 && (h += Math.hypot(m.x - l[b - 1].x, m.y - l[b - 1].y)), u = Math.min(u, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: u, y0: d, x1: f, y1: p };
  });
  let r = 0;
  for (let l = 0; l < t.length; l++)
    for (let h = l + 1; h < t.length; h++) {
      const u = i[l], d = i[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = t[l], p = t[h];
      for (let m = 1; m < f.length; m++) {
        const b = f[m - 1], g = f[m], $ = Math.min(b.x, g.x), x = Math.max(b.x, g.x), v = Math.min(b.y, g.y), y = Math.max(b.y, g.y);
        for (let S = 1; S < p.length; S++) {
          const O = p[S - 1], M = p[S];
          Math.max(O.x, M.x) < $ || Math.min(O.x, M.x) > x || Math.max(O.y, M.y) < v || Math.min(O.y, M.y) > y || zv(b, g, O, M) && r++;
        }
      }
    }
  const a = [...e.groupParts.values()].filter((l) => l.length > 1).length;
  let c = 0;
  for (const l of e.groupParts.values())
    for (const h of l) {
      let u = 0;
      for (const d of e.nodes.values()) {
        const f = Math.min(h.x + h.width, d.x + d.width) - Math.max(h.x, d.x), p = Math.min(h.y + h.height, d.y + d.height) - Math.max(h.y, d.y);
        f > 0 && p > 0 && (u += f * p);
      }
      c += Math.max(0, h.width * h.height - Z.frameFill * u);
    }
  return { length: n / Z.lineUnit, long: s, crossings: r, split: a, emptyFrame: c / (Z.lineUnit * Z.lineUnit) };
}
function Pv(e) {
  return e.length + Z.scoreLong * e.long + Z.scoreCrossing * e.crossings + Z.scoreSplit * e.split + Z.scoreEmptyFrame * e.emptyFrame;
}
function Av(e) {
  const t = e.aspect ?? 1.7777777777777777, n = e.readable ?? Z.readableDefault, s = (c) => _i(c.width, c.height, t), o = e.nodes.length > Z.foldTryNodes, i = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (c, l, h) => {
    const u = Tv(c);
    r.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: Pv(u) });
  };
  for (const c of i) {
    const l = Bl(e, c), h = Si(e, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = Ev(h, l, e), f = e.nodes.length <= Z.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / Z.textMuchSmaller || a(Si(e, l, p.plan).layout, c, p.plan.bands);
  }
  return r;
}
function Rv(e, t) {
  const n = e.filter((s) => s.zoom >= t);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * Z.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * Z.scoreTie + Z.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return e.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / Z.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function Iv(e) {
  if (e.aspect === void 0) {
    const s = Bl(e);
    return Si(e, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const t = e.readable ?? Z.readableDefault, n = Av(e);
  return (Rv(n, t) ?? n[0]).layout;
}
function Cv(e) {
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
}, sn = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function uo(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set(), i = s?.[n];
  typeof i == "string" && o.add(i);
  for (const r of e.scene.steps) {
    const a = r.set?.[t]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function jv(e, t) {
  const n = uo(e, t, "sublabel");
  return n.length > 0 && n.every(Fl) ? C.sublabelMono : C.sublabel;
}
function ql(e, t, n) {
  return e * C.label.line + (t > 0 ? yt.subGap + t * n.line : 0);
}
function Lv(e, t, n) {
  const o = e.get(t)?.kind ?? "generic", i = Cv(o), r = jv(e, t), a = uo(e, t, "label"), c = uo(e, t, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const O of a) {
    const M = ee(O, C.label, yt.maxText, n);
    h = Math.max(h, M.length), l = Math.max(l, Be(M, C.label, n));
  }
  for (const O of c) {
    const M = ee(O, r, yt.maxText, n);
    u = Math.max(u, M.length), l = Math.max(l, Be(M, r, n));
  }
  l = Math.ceil(l);
  const d = ql(h, u, r), f = i !== "person", p = f ? yt.glyph + yt.glyphGap : 0;
  let m = yt.padX, b = yt.padX, g = yt.padY, $ = yt.padY;
  i === "cylinder" ? (g = yt.capRy * 2 + 7, $ = 9) : i === "pipe" ? (m = yt.pipeRx * 2 + 6, b = yt.pipeRx + 12) : i === "cloud" ? (m = 22, b = 22, g = 15, $ = 15) : i === "page" ? b = yt.padX + 4 : i === "person" && (g = 8 + yt.figure + 6, $ = 6, m = 8, b = 8);
  let x = m + p + l + b, v = g + d + $;
  i === "person" ? x = Math.max(x, 76) : x = Math.max(x, yt.minWidth), i !== "person" && (v = Math.max(v, yt.minHeight + (i === "cylinder" ? 8 : 0))), x = Math.ceil(x / 2) * 2, v = Math.ceil(v / 2) * 2;
  const y = p + l, S = i === "person" ? (x - l) / 2 : m + (x - m - b - y) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: x,
    height: v,
    glyph: f,
    textX: i === "person" ? x / 2 : S + p,
    textTop: g,
    textBottom: v - $,
    textWidth: l,
    centred: i === "person",
    subStyle: r
  };
}
function Nv(e, t, n) {
  const s = uo(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((l) => l.mark?.[t] !== void 0 && l.mark[t] !== "none"), i = e.scene.steps.some((l) => {
    const h = l.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let r = 0, a = 1;
  for (const l of s) {
    const h = ee(l, C.edgeLabel, sn.maxText, n);
    a = Math.max(a, h.length), r = Math.max(r, Be(h, C.edgeLabel, n));
  }
  const c = o ? sn.markRoom : 0;
  return { width: Math.ceil(r) + c + 2, height: a * C.edgeLabel.line, textWidth: Math.ceil(r), markRoom: c, statusRoom: i ? sn.statusRoom : 0 };
}
const Ft = {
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
}, Ie = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Qt = {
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
}, Jt = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, In = 11, $a = 3, Rs = 6, Qo = { mark: 24, badgeGap: 16, end: 8 }, Ma = 13, Bt = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, halo: 3, travel: 16 }, Xl = Math.min(C.label.size, C.edgeLabel.size, C.groupLabel.size, C.packet.size, C.frameTitle.size, C.stubName.size), Zv = lt.minText / Xl, Sa = 1.25, Ei = 16 / 9;
function _a(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Ei) / Math.log(Sa));
  return Ei * Sa ** Math.max(-8, Math.min(8, t));
}
const ds = C.stubName;
function lr(e, t, n) {
  const s = t === "error" ? Bt.errorRoom : 0;
  return e === null ? (t === "event" ? Bt.eventDot : Bt.dotWidth) + s : Math.ceil(n.width(e, C.packet)) + Bt.pad + s;
}
function Dv(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e.scene.steps)
    for (const o of s.send ?? []) {
      const i = lr(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of e.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const c = e.level(e.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? i : Bt.height) + 2 * Bt.clear + Bt.travel;
          n.set(a, { across: Math.max(l.across, Bt.height / 2 + Bt.clear), along: Math.max(l.along, i / 2 + Bt.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function Is(e, t, n) {
  const s = Math.min(1, Math.abs(e) / Math.max(1, t));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Fv(e, t) {
  const n = t - 2 * Jt.side, s = Math.max(2, Math.round(n / Jt.bumpWidth)), o = n / s;
  if (e < Jt.side || e > t - Jt.side) return Jt.base;
  const i = Math.min(s - 1, Math.floor((e - Jt.side) / o)), r = Jt.side + (i + 0.5) * o, a = o * Jt.bumpRadius, c = Jt.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function Ea(e, t) {
  const n = t - Jt.base, s = n * Jt.lobe, o = (t + Jt.base) / 2, i = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), r = e - o;
  return Math.abs(r) >= s ? Jt.side : Math.max(0, Jt.side + i - Math.sqrt(s * s - r * r));
}
function Wv(e, t) {
  const n = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (s, o) => Is(s - o / 2, o / 2, yt.capRy), far: (s, o) => Is(s - o / 2, o / 2, yt.capRy), centre: (s) => s / 2 };
    case "pipe":
      return t ? { near: (s, o) => Is(s - o / 2, o / 2, yt.pipeRx), far: (s, o) => Is(s - o / 2, o / 2, yt.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => Qt.headCy - Qt.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Qt.shoulderTop ? n / 2 - Qt.headR - 1 : o <= Qt.shoulderBottom ? n / 2 - Qt.shoulderHalf - 1 : Math.max(0, (n - e.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Qt.shoulderTop + Qt.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (s, o) => Math.max(0, Ea(s, o) - 1), far: (s, o) => Math.max(0, Ea(s, o) - 1), centre: (s) => (s + Jt.base) / 2 } : { near: (s) => Math.max(0, Fv(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Gv(e, t) {
  const n = e.width;
  return t ? () => [Qt.figureTop + Qt.portInset, Qt.shoulderBottom - Qt.portInset] : (s, o) => s === "near" ? [o / 2 - Qt.shoulderHalf + Qt.portInset, o / 2 + Qt.shoulderHalf - Qt.portInset] : [Math.max(0, (n - e.textWidth) / 2), Math.min(n, (n + e.textWidth) / 2)];
}
function Yl(e, t, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of e.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) s = Math.max(s, $e(i, n));
  return s;
}
function Hv(e, t, n, s) {
  const o = Yl(e, t.id, s), i = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: In, nearEnd: In, farStart: o > 0 ? Ma : Rs, farEnd: i ? In : Rs } : { nearStart: In + $a, nearEnd: o > 0 ? Math.max(Ma, o - nn.overhang + $a) : Rs, farStart: In, farEnd: i ? In : Rs };
}
function Bv(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let i = 0, r = s?.change !== null && s?.change !== void 0;
  for (const c of e.scene.steps) {
    const l = c.set?.[t];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (i = Math.max(i, $e(l.badge, n))), c.mark?.[t] !== void 0 && c.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, C.groupLabel));
  return Math.ceil(a + (r ? Qo.mark : 0) + (i > 0 ? i + Qo.badgeGap : 0) + Qo.end);
}
function Kl(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Uv(e, t, n, s) {
  let o = 0;
  for (const i of Kl(e, t)) o = Math.max(o, n.width(i, s));
  return Math.ceil(o);
}
const fo = " › ";
function Vv(e, t) {
  const n = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function qv(e, t, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of e.objects.values())
    if (a.type === "node" && s.set(a.id, Lv(e, a.id, t)), a.type === "edge") {
      const c = Nv(e, a.id, t);
      c && o.set(a.id, c);
    }
  const i = Dv(e, t), r = /* @__PURE__ */ new Map();
  for (const [a, c] of e.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: Zv,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = e.get(u)?.group ?? null, p = { id: u, width: d?.width ?? yt.minWidth, height: d?.height ?? yt.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = Wv(d, l), b = d.shape === "person" ? Gv(d, l) : void 0;
        return { ...p, reserve: Hv(e, d, l, t), ...m ? { attach: m } : {}, ...b ? { span: b } : {} };
      }),
      edges: c.edges.map((u) => e.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = i.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: sn.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((u) => ({ id: u, labelWidth: Bv(e, u, t) }))
    };
    r.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: r };
}
function Jl(e, t, n) {
  const { nodes: s, edgeLabels: o, inputs: i } = qv(e, t, n), r = /* @__PURE__ */ new Map();
  for (const [m, b] of i) r.set(m, Iv(b));
  const a = r.get(wn(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, b, g, $, x) => {
    c.set(m, { key: m, owner: b, layout: g, x: $, y: x });
    for (const [v, y] of g.nodes) l.set(v, { x: y.x + $, y: y.y + x, width: y.width, height: y.height });
    for (const [v, y] of g.groupParts) {
      const S = y.map((O) => ({ x: O.x + $, y: O.y + x, width: O.width, height: O.height }));
      d.set(v, S), l.set(v, xe(S));
    }
  };
  f(wn(null), null, a, 0, 0);
  const p = (m) => {
    const b = c.get(wn(m)), g = e.level(m);
    if (!(!b || !g))
      for (const $ of g.nodes) {
        const x = r.get(wn($)), v = b.layout.nodes.get($), y = s.get($);
        if (!x || !v || !y) continue;
        const S = { x: v.x + b.x, y: v.y + b.y, width: v.width, height: v.height }, M = e.ancestors($).map((J) => e.get(J)?.label ?? J).join(fo), P = Math.max(1, ...Kl(e, $).map((J) => ee(J, C.label, y.textWidth, t).length)), _ = Ft.title + (P - 1) * C.frameTitle.line, A = C.frameTitle.size / C.label.size, R = (M ? t.width(M + fo, C.frameTitle) : 0) + y.textWidth * A, G = Ft.padX + Ft.statusGap + Ft.textGap + R + Ft.markGap + Ft.markRoom + Yl(e, $, t) + Ft.badgeInset + Ft.endRoom, N = [];
        for (const J of g.edges) {
          const tt = e.get(J), z = b.layout.edges.get(J);
          if (!tt?.ends || !z || tt.ends[0] !== $ && tt.ends[1] !== $) continue;
          const U = tt.ends[1] === $, it = U ? tt.ends[0] : tt.ends[1], Q = U ? z.end : z.start, w = b.layout.nodes.get(it), j = Vv(Q, v), W = j === "left" || j === "right" ? (w ? w.y + w.height / 2 : Q.y) * 1e3 + Q.y : (w ? w.x + w.width / 2 : Q.x) * 1e3 + Q.x;
          N.push({ edge: J, other: it, side: j, incoming: U, order: W, label: o.get(J), nameWidth: Uv(e, it, t, ds) });
        }
        const et = /* @__PURE__ */ new Map();
        for (const J of N) et.set(J.side, [...et.get(J.side) ?? [], J]);
        for (const J of et.values()) J.sort((tt, z) => tt.order - z.order || tt.edge.localeCompare(z.edge));
        const st = (J, tt) => tt === "left" || tt === "right" ? Math.max(Ie.pitchSide, (J.label?.height ?? 0) + sn.labelGap + ds.line + Ie.pitchPad) : Math.max(J.nameWidth, 2 * ((J.label?.width ?? 0) + sn.labelGap)) + Ie.pitchEnd, at = (J) => (et.get(J) ?? []).reduce((tt, z) => tt + st(z, J), 0) + 2 * Ie.margin, ot = Math.max(x.width, G, Ft.minWidth, at("top"), at("bottom")), nt = _ + Math.max(x.height, at("left"), at("right")), dt = { x: S.x + S.width / 2 - ot / 2, y: S.y + S.height / 2 - nt / 2, width: ot, height: nt }, X = dt.x + (ot - x.width) / 2, K = dt.y + _ + (nt - _ - x.height) / 2, $t = [dt];
        for (const [J, tt] of et) {
          const z = J === "left" || J === "right", U = tt.reduce((Q, w) => Q + st(w, J), 0);
          let it = z ? dt.y + _ + (nt - _) / 2 - U / 2 : dt.x + ot / 2 - U / 2;
          for (const Q of tt) {
            const w = st(Q, J), j = it + w / 2;
            it += w;
            const W = Q.label?.width ?? 0, D = Q.label?.height ?? 0, B = Math.max(Ie.length, z ? W + Ie.labelRoom : D + Ie.labelRoom), F = J === "right" || J === "bottom" ? 1 : -1, H = z ? { x: J === "right" ? dt.x + ot : dt.x, y: j } : { x: j, y: J === "bottom" ? dt.y + nt : dt.y }, ct = z ? { x: H.x + F * B, y: j } : { x: j, y: H.y + F * B }, ut = Q.incoming ? ct : H, Et = Q.incoming ? H : ct, Ct = { x: (ut.x + Et.x) / 2, y: (ut.y + Et.y) / 2 }, le = Et.x - ut.x, Ae = Et.y - ut.y, Ht = Math.hypot(le, Ae) || 1;
            let wt = null, Kt = null;
            Q.label && (z ? (wt = { x: Ct.x - W / 2, y: Ct.y - sn.labelGap - D, width: W, height: D }, Kt = { ...wt, y: wt.y - Q.label.statusRoom }) : (wt = { x: Ct.x + sn.labelGap, y: Ct.y - D / 2, width: W, height: D }, Kt = { ...wt, x: wt.x + Q.label.statusRoom }));
            const vn = {
              segments: [[ut, { x: ut.x + le / 3, y: ut.y + Ae / 3 }, { x: ut.x + 2 * le / 3, y: ut.y + 2 * Ae / 3 }, Et]],
              mid: Ct,
              axis: z ? "horizontal" : "vertical",
              label: wt,
              labelAside: Kt,
              start: ut,
              end: Et,
              endDirection: { x: le / Ht, y: Ae / Ht }
            }, Ve = ds.line;
            let Re, ue;
            if (z) {
              const An = ct.x + F * Ie.nameGap;
              Re = { x: An, y: j - Ve / 2, anchor: J === "right" ? "start" : "end" }, ue = { x: J === "right" ? An : An - Q.nameWidth, y: j - Ve / 2, width: Q.nameWidth, height: Ve };
            } else {
              const An = J === "bottom" ? ct.y + Ie.nameGap : ct.y - Ie.nameGap - Ve;
              Re = { x: j, y: An, anchor: "middle" }, ue = { x: j - Q.nameWidth / 2, y: An, width: Q.nameWidth, height: Ve };
            }
            const Kn = xe([
              { x: Math.min(ut.x, Et.x), y: Math.min(ut.y, Et.y), width: Math.abs(le), height: Math.abs(Ae) },
              ue,
              ...Kt ? [Kt] : [],
              ...wt ? [wt] : []
            ]);
            $t.push(Kn);
            const iu = { edge: Q.edge, owner: $, other: Q.other, side: J, route: vn, name: Re, nameRect: ue, bounds: Kn };
            let ks = u.get(Q.edge);
            ks || (ks = /* @__PURE__ */ new Map(), u.set(Q.edge, ks)), ks.set($, iu);
          }
        }
        h.set($, { id: $, rect: dt, title: _, prefix: M, bounds: xe($t) }), f(wn($), $, x, X, K), p($);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Xv = {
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
}, Yv = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, ti = { node: 9, group: 12 }, Kv = 10;
function Oi(e, t, n, s = 0) {
  const o = n.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = e.get(t)?.ends;
  return i && s < 2 ? `${Oi(e, i[0], n, s + 1)} → ${Oi(e, i[1], n, s + 1)}` : t;
}
function Jv(e) {
  return [...e.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function hr(e, t) {
  const n = e.get(t), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Qv(e, t, n, s) {
  const o = e.get(t);
  if (!o || o.kind === null) return;
  const i = [];
  for (const c of e.index.linesAt(t)) {
    const l = e.get(c)?.ends;
    if (!l || !n.drawn.has(c)) continue;
    const h = l[0] === t ? l[1] : l[0];
    n.drawn.has(h) && i.push({ role: l[0] === t ? "sends-to" : "receives-from", id: h, label: n.label(h), via: c, viaLabel: s.objects.get(c)?.label ?? null });
  }
  const r = [];
  o.group !== null && n.drawn.has(o.group) && (i.push({ role: "inside", id: o.group, label: n.label(o.group) }), r.push(`inside group ${T(n.label(o.group))}`)), o.level !== null && n.drawn.has(o.level) && (i.push({ role: "inside", id: o.level, label: n.label(o.level) }), r.push(`inside ${T(n.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const c = e.level(t)?.nodes ?? [], l = n.openPath.includes(t);
    if (l)
      for (const h of c) n.drawn.has(h) && i.push({ role: "contains", id: h, label: n.label(h) });
    a.push(l ? `It is open: the picture shows the ${kn(c.length, "node")} inside it.` : `It holds a smaller flow of ${kn(c.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: Xv[o.kind],
    kind: o.kind,
    ...hr(e, t),
    where: r,
    told: ["inside"],
    packets: s.moment.packets.filter((c) => c.path.includes(t)).map((c) => ({ label: c.label, tone: c.tone })),
    relations: i,
    sentences: a
  };
}
function ty(e, t, n, s) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", c = [];
  n.drawn.has(i) && c.push({ role: "from", id: i, label: n.label(i) }), n.drawn.has(r) && c.push({ role: "to", id: r, label: n.label(r) });
  const l = [`from ${T(n.label(i))} to ${T(n.label(r))}`, Yv[a]];
  o.level !== null && n.drawn.has(o.level) && l.push(`inside ${T(n.label(o.level))}`);
  const h = Xt(s.lasting), u = [];
  return h !== null && Sn(e, t, s.lasting) && u.push(`It is drawn as a short stub at the frame of ${T(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...hr(e, t),
    extra: { style: a, from: i, to: r },
    where: l,
    told: ["from", "to"],
    packets: s.moment.packets.filter((d) => d.hops.some((f) => f.edge === t)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: c,
    sentences: u
  };
}
function ey(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (e.level(s.level)?.nodes ?? []).filter((r) => e.get(r)?.group === t && n.drawn.has(r)), i = [];
  return s.level !== null && n.drawn.has(s.level) && i.push(`inside ${T(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...hr(e, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: n.label(r) }))
  };
}
function Oa(e, t) {
  const n = Object.create(e);
  return n.state = (s) => t.get(s) ?? e.state(s), n;
}
class ny {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const n = Il(this.engine.model, t);
    return { open: t, openPath: n, openNodes: new Set(n) };
  }
  viewed(t, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (Xt(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = ev(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, i)), i;
  }
  frame(t, n, s, o, i) {
    const r = this.engine.model, a = this.engine.machine, c = this.viewed(t, i.to), l = t < 0 ? ki(r, Oa(a, /* @__PURE__ */ new Map([[-1, c]])), -1, 0, o, !1) : Nl(r, Oa(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, c]])), t, n, s, o), h = o === "reduced" ? 1 : mt(i.p), u = Xt(this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t))).lasting), d = i.from !== i.to && h < 1, f = d ? this.viewed(t, i.from) : c, p = d ? 1 - mt(2 * h) : 0, m = d ? mt(2 * h - 1) : 1;
    if (d) {
      for (const [g, $] of l.objects) {
        const x = f.drawn.has(g), v = c.drawn.has(g);
        x !== v && l.objects.set(g, { ...$, visible: v ? m * $.visible : p, entering: v ? "appear" : "disappear" });
      }
      for (const g of l.open.keys()) {
        const $ = f.lasting.openNodes.has(g), x = c.lasting.openNodes.has(g);
        $ !== x && l.open.set(g, x ? ye(mt(2 * h)) : 1 - ye(mt(2 * h - 1)));
      }
      l.forms = ar(r, f.lasting, c.lasting, p, m);
    }
    const b = (g) => {
      const $ = Xt(f.lasting) === g, x = Xt(c.lasting) === g;
      return $ === x ? x ? 1 : 0 : x ? m : p;
    };
    return l.packets = l.packets.flatMap((g) => {
      const $ = b(g.level);
      return $ > 0 ? [{ ...g, opacity: g.opacity * $ }] : [];
    }), l.common = {
      ...l.common,
      callouts: l.common.callouts.flatMap((g) => {
        const $ = f.drawn.has(g.at), x = c.drawn.has(g.at);
        if (!$ && !x) return [];
        const v = d && (!x || $ && h < 0.5), y = d ? v ? p : m : 1;
        if (y <= 0) return [];
        const S = v ? f : c, O = Xt(S.lasting), M = O === u ? void 0 : { key: `open:${O ?? ""}`, frame: { ...l, viewState: S } };
        return [{ ...g, opacity: g.opacity * y, ...M ? { view: M } : {} }];
      })
    }, l.viewState = c, l;
  }
}
function sy(e) {
  const t = e.model, n = new ny(e), s = Jv(t);
  return {
    state: (o) => e.state(o),
    order: (o) => s.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => Oi(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return Qv(t, o, i, r);
        case "edge":
          return ty(t, o, i, r);
        case "group":
          return ey(t, o, i);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => Xt(e.state(o).lasting),
      drawn: (o, i) => n.viewed(o, i).drawn,
      frame: (o, i, r, a, c) => n.frame(o, i, r, a, c)
    }
  };
}
function Ql(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function oy(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : { x: Rt(e.x, t.x, n), y: Rt(e.y, t.y, n), width: Rt(e.width, t.width, n), height: Rt(e.height, t.height, n) };
}
function za(e, t, n, s) {
  const o = t.label && t.labelAside ? n === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: Ll(t.segments, Kv), areas: [...o ? [o] : [], ...s] };
}
function iy(e, t, n) {
  const s = e.model, o = Ql(e, n), i = o.lasting, r = Xt(i), a = o.drawn, c = [];
  for (const [l, h] of s.levels) {
    const u = t.levels.get(l);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      for (const b of t.parts.get(p) ?? (m ? [m] : [])) c.push({ id: p, form: "body", rect: b, radius: ti.group });
    }
    const d = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const m = o.objects.get(p)?.status ?? "idle";
      if (r !== null && Sn(s, p, i)) {
        const g = t.stubs.get(p)?.get(r);
        g && d.push(za(p, g.route, m, [g.nameRect]));
        continue;
      }
      const b = u?.layout.edges.get(p);
      b && u && c.push(za(p, Hl(b, u.x, u.y), m, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      if (!m) continue;
      const b = t.frames.get(p);
      if (!b) {
        c.push({ id: p, form: "body", rect: m, radius: ti.node });
        continue;
      }
      const g = mt(n.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: oy(m, b.rect, g), radius: Rt(ti.node, Ft.radius, g) });
    }
    c.push(...f, ...d);
  }
  return c;
}
function ry(e, t, n) {
  const s = Xt(Ql(e, n).lasting);
  if (s === null) return null;
  const o = t.frames.get(s);
  return !o || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
}
const bt = {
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
function th(e) {
  return Math.max(bt.titleMin, Math.min(bt.titleMax, e * bt.titleShare - bt.titleX));
}
function ay(e, t, n) {
  return ee(e, C.title, th(t), n).length * C.title.line;
}
function ws(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, ay(o, t, n));
  return s > 0 ? Math.max(0, bt.titleY + s + bt.titleGap - lt.pad / 2) : 0;
}
function po(e, t, n) {
  const s = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  return s <= 0 ? 0 : n - Math.sqrt(Math.max(0, n * n - Math.min(s, n) ** 2));
}
function eh(e, t, n, s) {
  const o = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  if (o <= 0) return 0;
  const i = Math.min(1, o / Math.max(1e-6, n));
  return s * (1 - Math.sqrt(Math.max(0, 1 - i * i)));
}
function nh(e, t) {
  const n = e - 2 * t.side, s = Math.max(2, Math.round(n / t.bumpWidth));
  return { bumps: s, bw: n / s };
}
function cy(e, t, n) {
  const { bumps: s, bw: o } = nh(t, n);
  if (e <= n.side || e >= t - n.side) return n.base;
  const i = Math.min(s - 1, Math.floor((e - n.side) / o)), r = n.side + (i + 0.5) * o, a = o * n.bumpRadius, c = n.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function sh(e, t, n) {
  const s = Math.min(1, Math.abs(e - t / 2) / Math.max(1e-6, t / 2));
  return n * Math.sqrt(Math.max(0, 1 - s * s));
}
function ly(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return o.capRy + sh(t, n, o.capRy);
    case "pipe":
      return eh(t, n, o.pipeRx, s / 2);
    case "cloud":
      return cy(t, n, o.cloud);
    case "page":
      return Math.max(t < 4 ? po(t, n, 4) : 0, t - (n - o.fold));
    case "person":
      return 0;
    default:
      return po(t, n, o.radius);
  }
}
function hy(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return s - o.capRy + sh(t, n, o.capRy);
    case "pipe":
      return s - eh(t, n, o.pipeRx, s / 2);
    case "cloud":
      return s;
    case "page":
      return s - po(t, n, 4);
    case "person":
      return s;
    default:
      return s - po(t, n, o.radius);
  }
}
function uy(e, t, n) {
  const s = [t, n], o = e.width;
  if (e.shape === "cylinder" && o / 2 > t && o / 2 < n && s.push(o / 2), e.shape === "cloud") {
    const i = e.spec.cloud, { bumps: r, bw: a } = nh(o, i);
    for (let c = 0; c <= r; c++) {
      const l = i.side + c * a;
      l > t && l < n && s.push(l);
    }
  }
  return s;
}
function dy(e, t, n) {
  const s = uy(e, Math.min(t, n), Math.max(t, n));
  return { top: Math.max(...s.map((o) => ly(e, o))), bottom: Math.min(...s.map((o) => hy(e, o))) };
}
function oh(e, t, n, s, o = -1 / 0) {
  const i = dy(e, t, n);
  return Math.max(o, (i.top + i.bottom - s) / 2);
}
const ih = { radius: 9, capRy: yt.capRy, pipeRx: yt.pipeRx, fold: yt.fold, cloud: Jt };
function fy(e, t, n) {
  return { shape: e.shape, width: t, height: n, spec: ih };
}
function py(e, t, n, s) {
  const o = (t - e.width) / 2;
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - s) / 2;
  const i = e.glyph ? yt.glyph + yt.glyphGap : 0, r = o + e.textX - i;
  return oh(fy(e, t, n), r, r + i + e.textWidth, s);
}
const Ee = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, rh = ih.radius, Ta = 12, ah = 9, Pa = { probe: 6 }, on = { node: 6, label: 3, glyph: ah }, Aa = { node: 10, edge: 6 }, es = { body: 0.24, person: 0.4, labelPad: 2, reach: 600 }, Xe = 1e5;
function my(e, t, n) {
  const s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = yt.capRy;
      return {
        body: `M0 ${k(o)}A${k(t / 2)} ${k(o)} 0 0 1 ${k(t)} ${k(o)}V${k(n - o)}A${k(t / 2)} ${k(o)} 0 0 1 0 ${k(n - o)}Z`,
        detail: `M0 ${k(o)}A${k(t / 2)} ${k(o)} 0 0 0 ${k(t)} ${k(o)}`,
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
        body: `M${k(o)} 0H${k(t - o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(t - o)} ${k(n)}H${k(o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(o)} 0Z`,
        detail: `M${k(t - o)} 0A${k(o)} ${k(n / 2)} 0 0 0 ${k(t - o)} ${k(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: t - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = Qt, i = t / 2, r = `M${k(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i + o.headR)} ${o.headCy}Z`, a = k(i - o.shoulderHalf), c = k(i + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${k(i - o.curveCtrlX)} ${o.shoulderTop} ${k(i)} ${o.shoulderTop}C${k(i + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${r}${l}`,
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
      const o = Jt, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), c = r / a;
      let l = `M${k(o.side)} ${k(n)}H${k(t - o.side)}A${k(i)} ${k(i)} 0 0 0 ${k(t - o.side)} ${k(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * c;
        l += `A${k(c * o.bumpRadius)} ${k(c * o.bumpRadius)} 0 0 0 ${k(u)} ${k(o.base)}`;
      }
      return l += `A${k(i)} ${k(i)} 0 0 0 ${k(o.side)} ${k(n)}Z`, {
        body: l,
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
        body: `M0 4A4 4 0 0 1 4 0H${k(t - o)}L${k(t)} ${k(o)}V${k(n - 4)}A4 4 0 0 1 ${k(t - 4)} ${k(n)}H4A4 4 0 0 1 0 ${k(n - 4)}Z`,
        detail: `M${k(t - o)} 0V${k(o)}H${k(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        open: { x: t, y: n },
        ring: s
      };
    }
    default:
      return { body: qt(0, 0, t, n, rh), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: n }, ring: s };
  }
}
function gy(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${k(s)} ${k(o)}) scale(${k(i)} ${k(r)}) translate(${k(-s)} ${k(-o)})` };
}
class by {
  constructor(t, n, s, o, i, r, a, c) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = my(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = E(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": s, transform: Yt(o.x, o.y) }, n);
    const l = E(t, "g", {}, this.root);
    this.rings = new Ue(t, l), this.fill = E(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = E(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = E(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = E(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = E(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: E(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? E(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = E(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = Wl(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = E(t, "g", {}, this.root), this.labels = [0, 1].map(() => new te(t, this.labelGroup, "rv-label", C.label, r.measure)), a && (this.prefix = new te(t, this.root, "rv-frame-prefix", C.frameTitle, r.measure)), this.subGroup = E(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new te(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = ov(t), this.root.appendChild(this.open), I(this.open, "transform", Yt(this.paths.open.x, this.paths.open.y))), this.mark = new ke(t, this.root, He, (u, d) => ({ element: dn(u, d), dots: [] })), a && (this.openMark = new ke(t, this.root, He, (u, d) => ({ element: dn(u, d), dots: [] }))), this.status = new ke(t, this.root, gn, (u, d) => d === "idle" ? null : Do(u, d)), this.badge = new Yn(t, this.root, r);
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
    return o === void 0 && (o = ee(t, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(t, n) {
    const s = ql(this.lines(t, !1), this.lines(n, !0), this.box.subStyle);
    return this.box.centred ? this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2 : py(this.box, this.rect.width, this.rect.height, s);
  }
  morphRect(t) {
    const n = this.local;
    return !n || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Rt(0, n.x, t), y: Rt(0, n.y, t), width: Rt(this.rect.width, n.width, t), height: Rt(this.rect.height, n.height, t) };
  }
  draw(t, n, s, o, i) {
    const r = Me(t), a = t.visible * r;
    if (this.shown = a, V(this.root, a), a <= 0) return;
    const c = this.local ? mt(n) : 0;
    this.openShown = this.open ? 1 - c : 0;
    const l = this.box.shape === "person" ? es.person : es.body;
    V(this.light, mt(i * (1 - c) * l / Math.max(r, 1e-3)));
    const h = this.box, u = ae(t.status, "off"), d = ae(t.status, "error"), f = ae(t.mark, "removed"), p = this.morphRect(c), m = qt(p.x, p.y, p.width, p.height, Rt(rh, Ft.radius, c));
    if (this.openFill) {
      I(this.openFill, "d", m);
      for (const K of this.outlines) K.open && I(K.open, "d", m);
    }
    const b = c > 0 ? 1 : 0;
    V(this.fill, (1 - u) * (1 - b)), this.openFill && V(this.openFill, b), I(this.hatch, "d", c > 0.5 ? m : this.paths.body), V(this.hatch, d), this.detail && V(this.detail, 1 - c), Lt(t.mark).forEach(([K, $t], J) => {
      const tt = this.outlines[J];
      if (tt) {
        if (tt.mark !== K) {
          tt.mark = K;
          const z = `rv-outline${K ? ` rv-m-${K}` : ""}`;
          I(tt.closed, "class", z), tt.open && I(tt.open, "class", z);
        }
        V(tt.closed, $t * (tt.open ? 1 - b : 1)), tt.open && V(tt.open, $t * b);
      }
    });
    const g = h.centred ? "middle" : "start";
    Lt(t.label).forEach(([K, $t], J) => {
      const tt = this.labels[J];
      tt && (tt.set(K, { x: 0, y: 0, anchor: g, width: h.textWidth, line: C.label.line }), tt.opacity($t), tt.strike(f), tt.fill(u > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(u * 100)}%, var(--rv-text))` : null));
    });
    const $ = this.textTop(t.label.to, t.sublabel.to), x = h.textX + this.dx;
    let v = x, y = $, S = 1;
    const O = C.frameTitle.size / C.label.size, M = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * O, P = this.local, _ = P ? P.y + Ft.title / 2 : 0, A = P ? P.x + Ft.padX + Ft.statusGap + Ft.textGap : 0, R = o ? `${o}${fo}` : "", G = R ? this.env.measure.width(R, C.frameTitle) : 0;
    if (P && this.frame) {
      const K = Math.max(1, this.lines(t.label.to, !1)), $t = A + G + (h.centred ? M / 2 : 0), J = P.y + (this.frame.title - K * C.label.line * O) / 2;
      v = Rt(x, $t, c), y = Rt($, J, c), S = Rt(1, O, c);
    }
    I(this.labelGroup, "transform", Yt(v, y, S)), this.kind && (I(this.kind, "transform", Yt(x - yt.glyph - yt.glyphGap, $ + C.label.line / 2 - yt.glyph / 2)), V(this.kind, 1 - c));
    const N = $ + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * C.label.line + yt.subGap);
    Lt(t.sublabel).forEach(([K, $t], J) => {
      const tt = this.subs[J];
      tt && (tt.set(K, { x, y: N, anchor: g, width: h.textWidth, line: h.subStyle.line }), tt.opacity($t * (1 - c)));
    });
    const et = mt(2 * c - 1);
    if (this.prefix && P && (this.prefix.set(R || null, { x: p.x + (A - P.x), y: p.y + (Ft.title - C.frameTitle.line) / 2, anchor: "start", width: 1e5, line: C.frameTitle.line }), this.prefix.opacity(et)), this.rule && this.frame) {
      const K = p.y + this.frame.title;
      I(this.rule, "x1", p.x), I(this.rule, "x2", p.x + p.width), I(this.rule, "y1", K), I(this.rule, "y2", K), V(this.rule, et);
    }
    const st = this.paths;
    this.open && V(this.open, 1 - c);
    const at = P ? { x: P.x + Ft.padX + ah - 1, y: _ } : st.status;
    this.status.draw(t.status, { x: Rt(st.status.x, at.x, c), y: Rt(st.status.y, at.y, c), scale: 1 }, s);
    const ot = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * S, nt = h.centred ? v + ot / 2 : v + ot, dt = mt(2 * c - 1);
    c > 0 && this.openMark ? (this.mark.draw(t.mark, { x: st.mark.x, y: st.mark.y, scale: 1 }, 0), V(this.mark.group, mt(1 - 2 * c)), this.openMark.draw(t.mark, { x: nt + Ft.markGap, y: y + C.label.line * S / 2, scale: 1 }, 0), V(this.openMark.group, dt)) : (this.mark.draw(t.mark, { x: st.mark.x, y: st.mark.y, scale: 1 }, 0), V(this.mark.group, 1), this.openMark && V(this.openMark.group, 0));
    const X = P ? { x: P.x + P.width - Ft.badgeInset, y: _ } : st.badge;
    this.badge.draw(t.badge, { x: Rt(st.badge.x, X.x, c), y: Rt(st.badge.y, X.y, c), scale: 1, align: c > 0.5 ? "end" : st.badgeAlign }), this.rings.draw(t.pulses, (K) => c > 0 ? { d: qt(p.x - K, p.y - K, p.width + 2 * K, p.height + 2 * K, Ft.radius + K) } : gy(st, K));
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [
      this.status.cover((o) => o === "idle" ? null : ie.status(o), t, n),
      this.mark.cover(ie.mark, t, n),
      this.openMark?.cover(ie.mark, t, n) ?? null,
      this.badge.cover(t, n),
      this.openShown > 0 ? Gl(t + this.paths.open.x, n + this.paths.open.y, ie.open) : null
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
    const n = this.paths.ring, s = Math.max(this.box.textWidth, n.width), o = this.box.textTop - es.labelPad;
    return [
      { x: t.x + n.x, y: t.y + n.y, width: n.width, height: n.height },
      { x: t.x + (t.width - s) / 2, y: t.y + o, width: s, height: t.height - o }
    ];
  }
  maskInto(t, n) {
    if (this.box.shape === "person") {
      for (const s of this.hideRects()) E(t, "rect", { ...s, fill: "black" }, n);
      return;
    }
    E(t, "path", { d: this.paths.body, transform: Yt(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(t, n) {
    const s = this.hideRects(), o = (a) => s.some((c) => a.x >= c.x - 0.5 && a.x <= c.x + c.width + 0.5 && a.y >= c.y - 0.5 && a.y <= c.y + c.height + 0.5), i = (a) => ({ x: t.x + n.x * a, y: t.y + n.y * a });
    let r = 0;
    for (; r < es.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < es.reach && o(i(r + 1)); ) r += 1;
    return r;
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = $e(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + n.x - on.glyph, y: this.rect.y + n.y - on.glyph, width: 2 * on.glyph, height: 2 * on.glyph });
    return t;
  }
}
class vy {
  constructor(t, n, s, o, i) {
    this.id = s, this.rects = o, this.root = E(t, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((r) => {
      const a = new Ue(t, E(t, "g", {}, this.root)), c = { x: r.x, y: r.y, width: r.width, height: r.height, rx: Ta };
      E(t, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: E(t, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new te(t, this.root, "rv-group-label", C.groupLabel, i.measure));
      return { rect: r, outlines: l, labels: h, rings: a };
    }), this.mark = new ke(t, this.root, He, (r, a) => ({ element: dn(r, a), dots: [] })), this.badge = new Yn(t, this.root, i);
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
    return this.shown <= 0 ? [] : [this.mark.cover(ie.mark), this.badge.cover()].filter((t) => t !== null);
  }
  titleRects() {
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, Ee.padX * 2 + this.titleWidth + 2 * Ee.markGap), height: Ee.height }));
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
    const n = t.visible * Me(t);
    if (this.shown = n, V(this.root, n), n <= 0) return;
    const s = ae(t.mark, "removed");
    for (const r of this.parts) {
      Lt(t.mark).forEach(([c, l], h) => {
        const u = r.outlines[h];
        u && (u.mark !== c && (u.mark = c, I(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), V(u.el, l));
      }), Lt(t.label).forEach(([c, l], h) => {
        const u = r.labels[h];
        u && (u.set(c, { x: r.rect.x + Ee.padX, y: r.rect.y + Ee.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * Ee.padX), line: C.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (c) => ({ d: qt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, Ta + c) }));
    }
    const o = this.rect, i = o.y + Ee.top + C.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + Ee.padX + this.titleWidth + Ee.markGap, y: i, scale: Ee.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - Ee.badgeInset, y: i, scale: 1, align: "end" });
  }
}
class yy {
  constructor(t, n, s, o, i, r) {
    this.stub = s, this.line = new cr(t, n, s.edge, s.route, o, i, r, "rv-edge rv-stub"), this.name = new te(t, this.line.extra, "rv-stub-name", ds, r.measure);
  }
  stub;
  line;
  name;
  draw(t, n, s) {
    this.line.draw(t, 0, n), !(n * t.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: ds.line });
  }
}
class wy {
  constructor(t, n, s) {
    this.env = s, this.holder = E(t, "g", {}, n), this.root = E(t, "g", { class: "rv-packet" }, this.holder), this.halo = E(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = E(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = E(t, "path", { class: "rv-packet-cross" }, this.root), this.text = E(t, "text", { "text-anchor": "middle", y: ys(C.packet.size) }, this.root);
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
    const r = E(i, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -Xe, y: -Xe, width: 2 * Xe, height: 2 * Xe }, n);
    E(i, "rect", { x: -Xe, y: -Xe, width: 2 * Xe, height: 2 * Xe, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, I(this.holder, "mask", `url(#${s})`);
  }
  hide() {
    V(this.root, 0), this.clearMask(), I(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, I(this.holder, "mask", null));
  }
  setup(t, n) {
    if (this.tone === t && this.label === n) return;
    this.tone = t, this.label = n, I(this.root, "class", `rv-packet rv-packet-${t}`);
    const s = t === "error" ? Bt.errorRoom : 0, o = Bt.height, i = lr(n, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = Bt.dotWidth / 2;
    this.half = { x: r, y: n === null ? t === "event" ? r : a : o / 2 };
    let c;
    if (t === "event") {
      const l = n === null ? r : 7;
      c = n === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + l} ${-o / 2}H${r - l}L${r} 0L${r - l} ${o / 2}H${-r + l}Z`;
    } else {
      const l = n === null ? Math.min(r, a) : o / 2;
      c = qt(-r, -(n === null ? a : o / 2), i, n === null ? 2 * a : o, l);
    }
    if (I(this.shape, "d", c), I(this.halo, "d", c), I(this.text, "x", s / 2), this.text.textContent = n ?? "", t === "error") {
      const l = -r + 9;
      I(this.cross, "d", `M${k(l - 2.6)} -2.6L${k(l + 2.6)} 2.6M${k(l + 2.6)} -2.6L${k(l - 2.6)} 2.6`), V(this.cross, 1);
    } else V(this.cross, 0);
  }
}
class xy {
  constructor(t, n, s, o) {
    this.owner = s, this.index = o, this.root = E(t, "g", { class: "rv-level" }, n), this.groups = E(t, "g", {}, this.root), this.edges = E(t, "g", {}, this.root), this.nodes = E(t, "g", {}, this.root), this.frames = E(t, "g", {}, this.root), this.stubs = E(t, "g", {}, this.root), this.packets = E(t, "g", {}, this.root);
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
function ky(e, t, n) {
  const s = t.x + Bt.halo, o = t.y + Bt.halo, i = { x: e.x - s, y: e.y - o, width: 2 * s, height: 2 * o }, r = qb(i, n);
  return r.length === 1 && r[0] === i ? [{ rect: i, radius: o }] : r.map((a) => ({ rect: a, radius: 0 }));
}
function Cs(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class $y {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = _a(n.aspect), this.layout = Jl(t.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-flow" });
    const o = E(s, "defs", {}, this.element);
    this.defs = o;
    const i = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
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
    const o = this.env.document, i = new xy(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new vy(o, i.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = r?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !r) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new cr(o, i.edges, c, Hl(l, r.x, r.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, b] of f) p.set(m, new yy(o, i.stubs, b, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new by(o, u ? i.frames : i.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(t) {
    return _a(t) === this.aspect;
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
    const o = Xt(n.lasting);
    if (s.type === "node") {
      if (t === o) return this.frameBounds(t);
      const a = this.layout.rects.get(t);
      return a ? Ot(a, Aa.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(t);
    if (o !== null && Sn(this.model, t, n.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(n.objects.get(t)?.status);
    return Ot(xe([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), Aa.edge);
  }
  bounds(t, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (t.kind === "all") {
      const r = Xt(s.lasting);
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
      const c = this.rectOf(r, s);
      c && o.push(c);
    }
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: xe(o), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), i = Xt(o.lasting);
    if (s.type === "edge") {
      if (i !== null && Sn(this.model, t, o.lasting)) {
        const l = this.stubs.get(t)?.get(i);
        if (!l) return;
        const h = l.line.labelRect(o.objects.get(t)?.status), u = l.stub.route.mid;
        return h ? Ot(h, bt.textAnchorRoom) : { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const r = this.edges.get(t);
      if (!r) return;
      const a = r.geometry.mid, c = r.labelRect(o.objects.get(t)?.status);
      return c ? Ot(c, bt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === i) {
      const r = this.layout.frames.get(t);
      if (r) return { x: r.rect.x, y: r.rect.y, width: r.rect.width, height: r.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t, n) {
    const s = n?.frame?.viewState ?? this.state(t), o = Xt(s.lasting), i = `${String(t)}|${o ?? ""}`, r = this.obstacleCache.get(i);
    if (r) return r;
    const a = [], c = [];
    for (const [h, u] of this.nodes) {
      if (!s.drawn.has(h)) continue;
      const d = s.objects.get(h);
      if (h === o && u.frame) {
        a.push({ x: u.frame.rect.x, y: u.frame.rect.y, width: u.frame.rect.width, height: u.frame.title });
        continue;
      }
      a.push(Ot(u.rect, on.node));
      const f = u.badgeRect(d?.badge ?? null);
      f && a.push(Ot(f, 2)), a.push(...u.cornerRects());
    }
    for (const [h, u] of this.groups)
      s.drawn.has(h) && a.push(...u.titleRects());
    for (const [h, u] of this.edges) {
      if (!s.drawn.has(h)) continue;
      const d = s.objects.get(h)?.status;
      if (o !== null && Sn(this.model, h, s.lasting)) {
        const p = this.stubs.get(h)?.get(o);
        if (!p) continue;
        const m = p.line.labelRect(d);
        m && a.push(Ot(m, on.label)), a.push(Ot(p.stub.nameRect, on.label)), c.push(p.line.geometry.samples);
        continue;
      }
      const f = u.labelRect(d);
      f && a.push(Ot(f, on.label)), c.push(u.geometry.samples.filter((p, m, b) => m % 4 === 0 || m === b.length - 1));
    }
    for (const h of s.moment.packets) {
      const u = lr(h.label, h.tone, this.env.measure), d = this.trackFor(t, `packet:${String(h.index)}`, h.hops, u);
      if (d)
        for (const f of d.hops) {
          const p = Math.max(8, u / 2);
          for (let m = f.lo; m <= f.hi + 0.01; m += p) {
            const b = f.line.at(f.line.length > 0 ? m / f.line.length : 0).point;
            a.push({ x: b.x - u / 2, y: b.y - Bt.height / 2, width: u, height: Bt.height });
          }
        }
    }
    const l = { rects: a, lines: c };
    return this.obstacleCache.set(i, l), l;
  }
  trackFor(t, n, s, o) {
    const i = `${String(t)}|${n}|${String(o)}`;
    if (this.tracks.has(i)) return this.tracks.get(i) ?? null;
    const r = [];
    let a = 0;
    const c = Bt.height;
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const m = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), b = new vs(m), g = b.length, $ = (S, O) => {
        const M = b.at(S / Math.max(1, g)).point, P = b.at(O / Math.max(1, g)).point, _ = Math.hypot(P.x - M.x, P.y - M.y) || 1;
        return { x: (P.x - M.x) / _, y: (P.y - M.y) / _ };
      }, x = (S) => Math.abs(S.x) * (o / 2) + Math.abs(S.y) * (c / 2) + Bt.clear;
      let v = x($(0, Math.min(g, Pa.probe))), y = g - x($(g, Math.max(0, g - Pa.probe)));
      y < v && (v = g / 2, y = g / 2), r.push({ line: b, lo: v, hi: y, start: a }), a += y - v;
    }
    const l = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(l)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const u = Jb({
      path: l,
      lines: r.map((f) => f.line.points),
      width: o,
      height: c,
      room: (f, p, m) => this.nodes.get(f)?.room(p, m) ?? 0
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
    const o = tv(t.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(t, n) {
    return this.model.ancestors(t).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(fo);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, I(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [r, a] of this.groups) {
      const c = t.objects.get(r);
      c && a.draw(c);
    }
    for (const [r, a] of this.edges) {
      const c = t.objects.get(r);
      if (!c) continue;
      const l = t.forms.get(r);
      a.draw(c, t.highlight.get(r) ?? 0, l ? l.line : 1);
      const h = this.stubs.get(r);
      if (h)
        for (const [u, d] of h) {
          const f = d.stub.other;
          d.draw(c, l?.stubs.get(u) ?? 0, t.objects.get(f)?.label.to ?? this.model.get(f)?.label ?? f);
        }
    }
    const s = /* @__PURE__ */ new Map(), o = [], i = /* @__PURE__ */ new Set();
    for (const r of [...t.packets, ...t.landings]) {
      const a = this.levels.get(r.level);
      if (!a) continue;
      let c = a.packetViews.get(r.key);
      if (!c) {
        c = new wy(this.env.document, a.packets, this.env);
        const u = Cs(r.key), d = [...a.packetViews].filter(([f]) => Cs(f) > u).sort((f, p) => Cs(f[0]) - Cs(p[0]))[0];
        d && a.packets.insertBefore(c.holder, d[1].holder), a.packetViews.set(r.key, c);
      }
      c.setup(r.tone, r.label);
      const l = this.trackFor(t.step, r.key, r.hops, c.width), h = l ? this.placePacket(l, r) : null;
      if (!(!l || !h)) {
        for (const [u, d] of h.lights) s.set(u, Math.max(s.get(u) ?? 0, d));
        h.opacity <= 0 || (r.still ? c.clearMask() : c.hideIn(`${String(t.step)}|${r.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${r.key.replace(/[^\w-]/g, "-")}`, l.nodes), o.push({ view: c, point: h.point, opacity: h.opacity, level: r.level, hidden: l.nodes.filter((u) => u.isPerson()).flatMap((u) => u.hideRects()) }));
      }
    }
    for (const [r, a] of this.nodes) {
      const c = t.objects.get(r);
      c && a.draw(c, t.open.get(r) ?? 0, t.busyPhase, a.frame ? this.prefixOf(r, t) : "", s.get(r) ?? 0);
    }
    for (const [r, a] of this.levels)
      r !== null && I(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: c } of o)
      I(r.holder, "visibility", null), I(r.root, "transform", Yt(a.x, a.y)), V(r.root, c), i.add(r);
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
      o.level !== null && !((t.open.get(o.level) ?? 0) > 0) || s.push(...ky(o.point, o.view.half, o.hidden));
    return s;
  }
  covers() {
    return this.drawnCovers;
  }
  shapes(t) {
    return iy(this.engine, this.layout, t).map((n) => {
      if (n.form !== "body") return n;
      const s = this.nodes.get(n.id);
      if (!s || n.rect.width !== s.rect.width || n.rect.height !== s.rect.height) return n;
      const o = s.outline();
      return o ? { ...n, outline: o } : n;
    });
  }
  back(t) {
    return ry(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class My {
  constructor(t) {
    this.scene = t, this.model = new rr(t), this.machine = new bn(this.model.index, t.steps, Cl(this.model)), this.selection = sy(this);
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
    return t < 0 ? ki(this.model, this.machine, -1, 0, o, !1) : Nl(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return ki(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new $y(this, t);
  }
}
const ns = /* @__PURE__ */ new Map(), Sy = 64;
function _y(e) {
  const t = JSON.stringify(e), n = ns.get(t);
  if (n) return n;
  const s = Ey(e);
  if (ns.size >= Sy) {
    const o = ns.keys().next().value;
    o !== void 0 && ns.delete(o);
  }
  return ns.set(t, s), s;
}
function Ra(e, t, n) {
  const s = lt.minText / Xl;
  return {
    width: (e * s + 2 * lt.pad) / lt.width * se.width,
    height: (t * s + 2 * lt.pad + n) / lt.height * se.height
  };
}
function Ey(e) {
  const t = new rr(e), n = Jl(t, ho, Ei), s = ws(e.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), lt.width, ho), o = (d) => Math.max(d.width / se.width, d.height / se.height);
  let i = Ra(n.top.width, n.top.height, s), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of e.steps) if (typeof d.open == "string") for (const f of [...t.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Ra(f.bounds.width, f.bounds.height, s);
    o(p) > o(i) && (i = p, r = `the inside of "${d}"`);
  }
  const c = [...t.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${kt(c)})` : "", u = [...t.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function bs(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Oy(e) {
  return bs({ ...e, id: e.id ?? mb(e.from, e.to), style: e.style ?? "sync" });
}
function zy(e) {
  return bs({ ...e });
}
function Ty(e) {
  const { inside: t, ...n } = e, s = bs({ ...n });
  return t && (s.inside = ch(t)), s;
}
function ch(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map(Ty),
    edges: (e.edges ?? []).map(Oy),
    groups: (e.groups ?? []).map(zy)
  };
}
function Py(e) {
  const { send: t, ...n } = e, s = bs({ ...n });
  return t && (s.send = t.map((o) => bs({ ...o, tone: o.tone ?? "request" }))), s;
}
function Ay(e) {
  const t = ch(e), n = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map(Py)
  };
  return e.id !== void 0 && (n.id = e.id), e.summary !== void 0 && (n.summary = e.summary), n;
}
const lh = [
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
], Ry = ["sync", "async", "data"], hh = ["right", "down"], Iy = ["request", "response", "event", "data", "error"], uh = Nt({
  id: ce.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: de,
  to: de,
  label: Pe.optional(),
  style: _e(Ry).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Pn().optional(),
  ...Te
}), dh = Nt({
  id: ce,
  label: Pe,
  hidden: Pn().optional(),
  ...Te
}), fh = Nt({
  id: ce,
  kind: _e(lh),
  label: Pe,
  sublabel: Io.optional(),
  group: ce.optional().describe("Id of a group on the same level"),
  hidden: Pn().optional(),
  get inside() {
    return Cy.optional();
  },
  ...Te
}), Cy = Nt({
  direction: _e(hh).optional(),
  get nodes() {
    return _t(fh).min(1).max(Y.nodesPerLevel.hard);
  },
  edges: _t(uh).max(Y.edgesPerLevel.hard).optional(),
  groups: _t(dh).max(Y.groupsPerLevel.hard).optional()
}), jy = Nt({
  path: _t(de).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Vt().min(1).max(Y.packetLabel.hard).optional(),
  tone: _e(Iy).optional(),
  with: Vn("previous").optional().describe("Start together with the packet before it")
}), Ly = {
  direction: _e(hh).optional(),
  nodes: _t(fh).min(1).max(Y.nodesPerLevel.hard),
  edges: _t(uh).max(Y.edgesPerLevel.hard).optional(),
  groups: _t(dh).max(Y.groupsPerLevel.hard).optional()
}, Ny = {
  send: _t(jy).max(Y.packetsPerStep.hard).optional(),
  open: Vt().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Zy = Co("flow", Ly, Ny), Dy = 3, Fy = `
.rv-root .rv-pass { fill: var(--rv-accent); stroke: none; }
.rv-root[data-theme="dark"] .rv-pass { fill: var(--rv-accent-line); }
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Dy * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${C.packet.size}px; font-weight: ${C.packet.weight}; }
`, Wy = Lo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Zy,
  css: Fy,
  normalise: Ay,
  check: (e, t, n) => {
    Ub(e, t, n);
  },
  size: (e) => _y(e),
  engine: (e) => new My(e)
}), Gy = [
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
], Hy = [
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
], By = 0.63;
function Ia(e) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of e) {
    for (const i of o) t.set(i, s);
    n = Math.max(n, s);
  }
  return { widths: t, widest: n };
}
const Ca = { regular: Ia(Gy), bold: Ia(Hy) }, ja = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * By;
    const { widths: n, widest: s } = t.weight >= 600 ? Ca.bold : Ca.regular;
    let o = 0;
    for (const i of e) o += n.get(i) ?? s;
    return o * t.size;
  }
}, pt = {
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
}, ph = {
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
}, mo = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function Uy(e) {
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
const mh = {
  normal: { minWidth: pt.minWidth, maxText: pt.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, Vy = 9;
function qy(e, t) {
  const n = Vy + pt.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + n;
    case "pipe":
      return t - 4.4 + pt.pipeRx * 0.7 + n;
    case "person":
      return 2 * (t + ph.badgeDx - 16);
    case "cloud":
      return t + mo.side - 8 + mo.side + 8 + n;
    case "page":
      return t + pt.fold - 8 + n;
    default:
      return t - 8 + n;
  }
}
function Xy(e, t, n, s = mh.normal, o = []) {
  const i = Uy(e);
  let r = 0, a = 1;
  for (const x of t) {
    let v = ee(x, C.label, s.maxText, n);
    for (let y = 1; v.length > pt.maxLines && y <= pt.widen; y++) v = ee(x, C.label, s.maxText * (1 + y / pt.widen), n);
    a = Math.max(a, v.length), r = Math.max(r, Be(v, C.label, n));
  }
  r = Math.ceil(r);
  const c = a * C.label.line, l = i !== "person", h = l ? pt.glyph + pt.glyphGap : 0;
  let u = pt.padX, d = pt.padX, f = pt.padY, p = pt.padY;
  i === "cylinder" ? (f = pt.capRy * 2 + 7, p = 9) : i === "pipe" ? (u = pt.pipeRx * 2 + 6, d = pt.pipeRx + 12) : i === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : i === "page" ? d = pt.padX + 4 : i === "person" && (f = 8 + pt.figure + 6, p = 6, u = 8, d = 8);
  const m = Math.max(0, ...o.map((x) => $e(x, n)));
  m > 0 && (i === "box" || i === "page") && (f = Math.max(f, pt.badgeClear)), m > 0 && i === "pipe" && (f = Math.max(f, pt.pipeBadgeClear));
  let b = u + h + r + d, g = f + c + p;
  i === "person" ? b = Math.max(b, pt.personWidth) : b = Math.max(b, s.minWidth), m > 0 && (b = Math.max(b, Math.ceil(qy(i, m)))), i !== "person" && (g = Math.max(g, pt.minHeight + (i === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, g = Math.ceil(g / 2) * 2;
  const $ = i === "person" ? (b - r) / 2 : u + (b - u - d - h - r) / 2;
  return {
    shape: i,
    kind: e,
    width: b,
    height: g,
    glyph: l,
    textX: i === "person" ? b / 2 : $ + h,
    textTop: f,
    textBottom: g - p,
    textWidth: r,
    centred: i === "person",
    badged: m > 0
  };
}
function gh(e) {
  const t = e.width, n = e.height, s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = pt.capRy;
      return {
        body: `M0 ${k(o)}A${k(t / 2)} ${k(o)} 0 0 1 ${k(t)} ${k(o)}V${k(n - o)}A${k(t / 2)} ${k(o)} 0 0 1 0 ${k(n - o)}Z`,
        detail: `M0 ${k(o)}A${k(t / 2)} ${k(o)} 0 0 0 ${k(t)} ${k(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: t, y: o },
        badgeAlign: "end",
        ring: s
      };
    }
    case "pipe": {
      const o = pt.pipeRx;
      return {
        body: `M${k(o)} 0H${k(t - o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(t - o)} ${k(n)}H${k(o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(o)} 0Z`,
        detail: `M${k(t - o)} 0A${k(o)} ${k(n / 2)} 0 0 0 ${k(t - o)} ${k(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "person": {
      const o = ph, i = t / 2, r = `M${k(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i + o.headR)} ${o.headCy}Z`, a = k(i - o.shoulderHalf), c = k(i + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${k(i - o.curveCtrlX)} ${o.shoulderTop} ${k(i)} ${o.shoulderTop}C${k(i + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${r}${l}`,
        detail: null,
        status: { x: i + o.statusDx, y: o.statusY },
        mark: { x: i + o.statusDx, y: o.markY },
        badge: { x: i + o.badgeDx, y: o.statusY },
        badgeAlign: "start",
        ring: { x: i - o.shoulderHalf, y: o.figureTop, width: 2 * o.shoulderHalf, height: o.shoulderBottom - o.figureTop }
      };
    }
    case "cloud": {
      const o = mo, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), c = r / a;
      let l = `M${k(o.side)} ${k(n)}H${k(t - o.side)}A${k(i)} ${k(i)} 0 0 0 ${k(t - o.side)} ${k(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * c;
        l += `A${k(c * o.bumpRadius)} ${k(c * o.bumpRadius)} 0 0 0 ${k(u)} ${k(o.base)}`;
      }
      return l += `A${k(i)} ${k(i)} 0 0 0 ${k(o.side)} ${k(n)}Z`, {
        body: l,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: n },
        badge: { x: t - o.side, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "page": {
      const o = pt.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${k(t - o)}L${k(t)} ${k(o)}V${k(n - 4)}A4 4 0 0 1 ${k(t - 4)} ${k(n)}H4A4 4 0 0 1 0 ${k(n - 4)}Z`,
        detail: `M${k(t - o)} 0V${k(o)}H${k(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    default:
      return { body: qt(0, 0, t, n, pt.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Yy = { radius: pt.radius, capRy: pt.capRy, pipeRx: pt.pipeRx, fold: pt.fold, cloud: mo };
function Ky(e, t) {
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - t) / 2;
  const n = e.glyph ? pt.glyph + pt.glyphGap : 0, s = e.textX - n, o = e.badged ? gh(e).badge.y + nn.height / 2 : 0;
  return oh({ shape: e.shape, width: e.width, height: e.height, spec: Yy }, s, s + n + e.textWidth, t, o);
}
const Us = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Dt = {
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
}, Jy = [60, 80, 110, 150, 200, 260], js = 10, Qy = Math.min(C.label.size, C.edgeLabel.size), go = lt.minText / Qy, La = 1.25, zi = 16 / 9, tw = 0.95, ew = 0.99;
function Na(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / zi) / Math.log(La));
  return zi * La ** Math.max(-8, Math.min(8, t));
}
function bh(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function nw(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function sw(e, t) {
  return e.scene.steps.some((n) => {
    const s = n.set?.[t]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function ow(e, t, n, s) {
  let o = 0, i = 1;
  for (const c of bh(e, t)) {
    const l = ee(c, C.edgeLabel, n, s);
    i = Math.max(i, l.length), o = Math.max(o, Be(l, C.edgeLabel, s));
  }
  const r = nw(e, t) ? Dt.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * C.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: sw(e, t) ? Dt.statusRoom : 0 };
}
function Ls(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function Za(e, t, n) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: n.x + (t.x - n.x) * 0.5523, y: n.y + (t.y - n.y) * 0.5523 }, n];
}
function Da(e, t) {
  return Dt.loopWidth + Dt.loopLabelGap + e.statusRoom + e.width + t;
}
function iw(e, t) {
  return e ? Math.max(Dt.loopHeight, t.height) : t.statusRoom + t.height + Dt.labelGap;
}
const rw = [
  { name: "narrow", gap: Us.narrowGap, pad: Dt.narrowPad },
  { name: "compact", gap: Us.compactGap, pad: Dt.pad },
  { name: "normal", gap: Us.gap, pad: Dt.pad }
];
function Fa(e, t) {
  const n = /* @__PURE__ */ new Set();
  for (const s of e.scene.steps) {
    const o = s.set?.[t]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function aw(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map(), r = (c, l) => {
    s[c] = Math.max(s[c] ?? 0, l);
  }, a = [];
  for (const c of e.scene.messages) {
    const l = n.get(c.from), h = n.get(c.to), u = t.get(c.id);
    if (l === void 0 || h === void 0 || !u || l === h || i.has(c.id)) continue;
    const d = u.width + 2 * o;
    if (Math.abs(h - l) === 1) {
      const f = Math.min(l, h);
      i.set(c.id, f), r(f, d);
    } else a.push({ id: c.id, from: l, to: h, width: d });
  }
  for (const c of a) {
    const l = Math.min(c.from, c.to), h = Math.max(c.from, c.to), u = Array.from({ length: h - l }, (f, p) => c.from < c.to ? l + p : h - 1 - p);
    let d = u[0] ?? l;
    for (const f of u) (s[f] ?? 0) > (s[d] ?? 0) && (d = f);
    i.set(c.id, d), r(d, c.width);
  }
  return i;
}
function cw(e, t, n, s, o) {
  const i = e.scene, r = mh[s.name], a = s.pad, c = i.participants.map((_) => Xy(_.kind, bh(e, _.id), t, r, Fa(e, _.id))), l = new Map(i.messages.map((_) => [_.id, ow(e, _.id, n, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    h.has(_.id) || h.set(_.id, A);
  });
  const u = c.length, d = i.participants.map((_) => Fa(e, _.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (_, A) => ((c[A]?.width ?? 0) + (c[A + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[A] ? Us.badgeClear : 0)), p = new Array(u).fill(0);
  for (const _ of i.messages) {
    const A = h.get(_.from), R = l.get(_.id);
    if (A === void 0 || !R || _.from !== _.to) continue;
    const G = Da(R, a);
    A + 1 < u && (f[A] = Math.max(f[A] ?? 0, G)), p[A] = Math.max(p[A] ?? 0, G);
  }
  const m = aw(e, l, h, f, a), b = [];
  for (let _ = 0; _ < u; _++) b.push(_ === 0 ? (c[0]?.width ?? 0) / 2 : (b[_ - 1] ?? 0) + (f[_ - 1] ?? 0));
  const g = Math.max(0, ...c.map((_) => _.height)), $ = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    const R = c[A];
    if (!R || $.has(_.id)) return;
    const G = b[A] ?? 0, N = { x: G - R.width / 2, y: g - R.height, width: R.width, height: R.height };
    $.set(_.id, { box: R, rect: N, x: G, lifeline: { top: g, bottom: g } });
  });
  let x = g + Dt.firstGap;
  const v = /* @__PURE__ */ new Map();
  let y = g;
  for (const _ of i.messages) {
    const A = l.get(_.id), R = h.get(_.from), G = h.get(_.to);
    if (!A || R === void 0 || G === void 0 || v.has(_.id)) continue;
    const N = b[R] ?? 0, et = b[G] ?? 0, st = iw(R === G, A);
    if (R === G) {
      const at = x + (st - Dt.loopHeight) / 2, ot = at + Dt.loopHeight, nt = N + Dt.loopWidth, dt = Dt.corner, X = [
        Ls({ x: N, y: at }, { x: nt - dt, y: at }),
        Za({ x: nt - dt, y: at }, { x: nt, y: at }, { x: nt, y: at + dt }),
        Ls({ x: nt, y: at + dt }, { x: nt, y: ot - dt }),
        Za({ x: nt, y: ot - dt }, { x: nt, y: ot }, { x: nt - dt, y: ot }),
        Ls({ x: nt - dt, y: ot }, { x: N, y: ot })
      ], K = { x: nt + Dt.loopLabelGap, y: at + Dt.loopHeight / 2 - A.height / 2, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !0,
        from: N,
        to: N,
        gap: R + 1 < u ? R : null,
        y: at,
        route: {
          segments: X,
          mid: { x: nt, y: (at + ot) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + A.statusRoom },
          end: { x: N, y: ot },
          endDirection: { x: -1, y: 0 },
          start: { x: N, y: at }
        },
        label: A,
        band: { x: N, y: Math.min(at, K.y), width: Da(A, a), height: Math.max(ot, K.y + K.height) - Math.min(at, K.y) }
      }), y = Math.max(ot, K.y + K.height);
    } else {
      const at = x + st, ot = m.get(_.id) ?? Math.min(R, G), nt = { x: ((b[ot] ?? N) + (b[ot + 1] ?? et)) / 2, y: at }, dt = { x: nt.x - A.width / 2, y: at - Dt.labelGap - A.height, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !1,
        from: N,
        to: et,
        gap: ot,
        y: at,
        route: {
          segments: [Ls({ x: N, y: at }, { x: et, y: at })],
          mid: nt,
          axis: "horizontal",
          label: dt,
          labelAside: { ...dt, y: dt.y - A.statusRoom },
          end: { x: et, y: at },
          endDirection: { x: Math.sign(et - N), y: 0 },
          start: { x: N, y: at }
        },
        label: A,
        band: { x: Math.min(N, et), y: x, width: Math.abs(et - N), height: st }
      }), y = at;
    }
    x += st + Dt.rowGap;
  }
  const S = v.size > 0 ? y + Dt.lastGap : g + Dt.emptyLifeline;
  for (const _ of $.values()) _.lifeline = { top: _.rect.y + _.rect.height, bottom: S };
  let O = 1 / 0, M = -1 / 0;
  for (const _ of $.values())
    O = Math.min(O, _.rect.x), M = Math.max(M, _.rect.x + _.rect.width);
  p.forEach((_, A) => {
    _ > 0 && (M = Math.max(M, (b[A] ?? 0) + _));
  }), Number.isFinite(O) || (O = 0, M = 0);
  const P = { x: O - js, y: -js, width: M - O + 2 * js, height: S + js };
  return { width: P.width, height: P.height, layout: { aspect: o, wrap: n, style: s.name, heads: $, messages: v, top: P } };
}
function lw(e, t, n) {
  const s = n >= lt.width / lt.height, o = s ? lt.width : lt.height * n, i = s ? lt.width / n : lt.height;
  return Math.min(lt.maxScale, (o - 2 * lt.pad) / Math.max(1, e), (i - 2 * lt.pad) / Math.max(1, t));
}
function vh(e, t, n) {
  const s = rw.flatMap((c) => Jy.map((l) => cw(e, t, l, c, n))), o = s.map((c) => lw(c.width, c.height, n)), i = Math.max(...o), r = i >= go ? Math.max(go, i * tw) : i * ew;
  let a = s[0];
  return s.forEach((c, l) => {
    (o[l] ?? 0) >= r && (a = c);
  }), a.layout;
}
const hw = [
  { name: "participant", line: !1, hideable: !0, patch: { status: gn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: nr, badge: !1, label: !0, sublabel: !1 } }
];
class ur {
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
  index = new Zo(hw);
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
const ss = /* @__PURE__ */ new Map(), uw = 64;
function dw(e, t, n) {
  return {
    width: (e * go + 2 * lt.pad) / lt.width * se.width,
    height: (t * go + 2 * lt.pad + n) / lt.height * se.height
  };
}
function fw(e) {
  const t = [...e].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${kt(t)})` : "";
}
function pw(e) {
  const t = new ur(e), n = vh(t, ja, zi), s = ws(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), lt.width, ja), o = dw(n.top.width, n.top.height, s), i = fw(e.messages.map((a) => a.label)), r = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function mw(e) {
  const t = JSON.stringify(e), n = ss.get(t);
  if (n) return n;
  const s = pw(e);
  if (ss.size >= uw) {
    const o = ss.keys().next().value;
    o !== void 0 && ss.delete(o);
  }
  return ss.set(t, s), s;
}
const gw = lh, bw = ["sync", "async", "reply"], Ti = ["start", "end"], bo = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, vw = Nt({
  id: ce,
  kind: _e(gw),
  label: Pe,
  hidden: Pn().optional(),
  ...Te
}), yw = Nt({
  id: ce,
  from: de.describe("Id of the participant that sends the message"),
  to: de.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Pe,
  style: _e(bw).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...Te
}), ww = {
  participants: _t(vw).min(1).max(bo.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: _t(yw).max(bo.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, xw = {
  at: Vt().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, kw = Co("sequence", ww, xw);
function Wa(e, t) {
  return { at: t, reached: e.reach(t) };
}
function $w(e, t, n) {
  return e.messages.filter((s) => {
    const o = e.rowOf(s);
    return o >= t.reached && o < n.reached;
  });
}
function Mw(e, t) {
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
  const c = `move the cursor to it with "at": ${T(t)}`, l = [...new Set(n.ends)].filter((h) => e.get(h)?.hidden === !0);
  return l.length > 0 ? `${c} and show ${kt(l)} with "show"` : c;
}
function yh(e) {
  return {
    initial: () => Wa(e, "start"),
    lasting: (t, n) => n.at === void 0 ? t : Wa(e, n.at),
    moment: () => null,
    gate: (t, n) => !e.isMessage(t) || e.rowOf(t) < n.reached,
    gateReason: (t, n) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(n.lasting.at)})`;
    },
    gateHint: (t) => Mw(e, t),
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || !e.isMessage(t)))
        return {
          message: `${T(t)} is a message, which ${T(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${T(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, n) => {
      const { prev: s, cur: o } = t;
      return $w(e, s.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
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
const Ga = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function Sw(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.messages;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    s = !0, t.error(["messages", r, "hidden"], Ga.message, Ga.hint);
    const { hidden: a, ...c } = i;
    return c;
  });
  return s ? { ...e, messages: o } : e;
}
function _w(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${cn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  en(n, ["participants"], t.participants.length, bo.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), en(n, ["messages"], t.messages.length, bo.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => we(n, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    we(n, r, o), Ti.includes(o.id) && n.error([...r, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = e.get(c);
      l ? l.type !== "participant" && n.error([...r, a], `${T(c)} is ${On(l.type)}, not a participant.`, `"from" and "to" name participants: ${kt(s)}.`) : n.error([...r, a], `No participant with id ${T(c)}.`, re(c, s) ?? `Participants: ${kt(s)}.`);
    }
  });
}
class Ew {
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
    if (Ti.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, i = this.model.get(n), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${kt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = re(n, [...Ti, ...o]);
      s.error(t, `No message with id ${T(n)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(t, `${T(n)} is ${On(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(n)}: ${kt(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function Ow(e, t) {
  const n = t.sink, s = new ur(e);
  _w(s, e, n), Wt(n, ["title"], e.title, Y.sceneTitle, "The title"), Wt(n, ["summary"], e.summary, Y.summary, "The summary"), No(n, e.steps.length, t.inDeck);
  const o = new bn(s.index, e.steps, yh(s)), i = new Ew(s, o.refs(n));
  return e.steps.forEach((r, a) => i.check(a)), { model: s, states: o.states };
}
function zw(e, t, n) {
  if (n !== "full") return !1;
  const s = e.state(t);
  if (s.pulse.length > 0) return !0;
  for (const [o, i] of s.objects) if (i.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function Tw(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.objectFrames(n, r, o, i, (l, h) => h ? oe(o.byId.get(`message:${l}`), r) : 1), c = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const l of e.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, ye(oe(h, r))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: zw(t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: a,
    drawing: c,
    busyPhase: ir(r, i)
  };
}
function Ha(e, t, n, s, o) {
  const i = e.settled(t, n, s, o);
  return { common: i.common, step: t, t: 0, motion: s, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Pw = {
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
}, Aw = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function Rw(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function wh(e, t) {
  const n = e.get(t), s = n?.participant ?? n?.message, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Iw(e, t, n, s) {
  const o = e.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const i = [];
  for (const r of e.messages) {
    const a = e.get(r)?.ends;
    if (!a || !n.drawn.has(r)) continue;
    const c = s.objects.get(r)?.label ?? null;
    a[0] === t && i.push({ role: "sends-to", id: a[1], label: n.label(a[1]), via: r, viaLabel: c }), a[1] === t && i.push({ role: "receives-from", id: a[0], label: n.label(a[0]), via: r, viaLabel: c });
  }
  return { type: "participant", noun: Pw[o.kind], kind: o.kind, ...wh(e, t), relations: i };
}
function Cw(e, t, n) {
  const s = e.get(t);
  if (s?.type !== "message" || !s.ends) return;
  const [o, i] = s.ends, r = s.style ?? "sync", a = [];
  n.drawn.has(o) && a.push({ role: "from", id: o, label: n.label(o) }), n.drawn.has(i) && a.push({ role: "to", id: i, label: n.label(i) });
  const c = [o === i ? `from ${T(n.label(o))} to itself` : `from ${T(n.label(o))} to ${T(n.label(i))}`, Aw[r]], l = e.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...wh(e, t),
    extra: { style: r, from: o, to: i },
    where: c,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(l)} of ${String(e.messages.length)} in the exchange.`]
  };
}
function jw(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.participants.filter((s) => n.has(s)), ...t.messages.filter((s) => n.has(s))],
    label: (n, s) => Rw(s, n),
    facts: (n, s) => {
      const o = s.state;
      return t.get(n)?.type === "participant" ? Iw(t, n, s, o) : Cw(t, n, s);
    }
  };
}
function Lw(e, t, n, s) {
  const o = e.state(Math.max(-1, Math.min(e.stepCount - 1, s.step))), i = [];
  for (const r of e.model.participants) {
    const a = t(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "body", rect: a.rect, radius: a.radius });
  }
  for (const r of e.model.messages) {
    const a = n(r);
    if (!a || !o.drawn.has(r)) continue;
    const c = a.label(o.objects.get(r)?.status ?? "idle");
    i.push({ id: r, form: "line", points: a.points, areas: c ? [c] : [] });
  }
  return i;
}
const Nw = 9, Zn = { head: 6, label: 3, glyph: Nw }, Ba = { head: 10, message: 6 }, Ce = { side: 22, above: 34, below: 26 };
function Zw(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${k(s)} ${k(o)}) scale(${k(i)} ${k(r)}) translate(${k(-s)} ${k(-o)})` };
}
function Dw(e, t) {
  const n = { x: e.x - t.x * (St.length + St.back), y: e.y - t.y * (St.length + St.back) }, s = { x: e.x - t.x * (St.length + 1), y: e.y - t.y * (St.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: n.x + o.x * St.half, y: n.y + o.y * St.half }, r = { x: n.x - o.x * St.half, y: n.y - o.y * St.half };
  return `M${k(i.x)} ${k(i.y)}L${k(e.x)} ${k(e.y)}L${k(r.x)} ${k(r.y)}M${k(s.x)} ${k(s.y)}L${k(e.x)} ${k(e.y)}`;
}
class Fw {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: c, rect: l } = i;
    this.paths = gh(c), this.lifeline = E(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, s), this.root = E(t, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: Yt(l.x, l.y) }, n), this.rings = new Ue(t, E(t, "g", {}, this.root)), this.fill = E(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = E(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && E(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: E(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = Wl(t, c.kind), this.root.appendChild(this.kind));
    const h = E(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new te(t, h, "rv-label", C.label, r.measure)), this.mark = new ke(t, this.root, He, (u, d) => ({ element: dn(u, d), dots: [] })), this.status = new ke(t, this.root, gn, (u, d) => d === "idle" ? null : Do(u, d)), this.badge = new Yn(t, this.root, r);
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
    return n === void 0 && (n = ee(t, C.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, n)), n;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.placed.rect;
    return [this.status.cover((s) => s === "idle" ? null : ie.status(s), t, n), this.mark.cover(ie.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  outline() {
    if (this.placed.box.shape === "box") return null;
    const { x: t, y: n } = this.placed.rect, s = this.paths.ring;
    return { d: this.paths.body, x: t, y: n, box: { x: t + s.x, y: n + s.y, width: s.width, height: s.height } };
  }
  draw(t, n) {
    const s = t.visible * Me(t);
    if (this.shown = s, V(this.root, s), V(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, i = ae(t.status, "off"), r = ae(t.status, "error"), a = ae(t.mark, "removed");
    V(this.fill, 1 - i), V(this.hatch, r), Lt(t.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, I(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), V(m.el, f));
    });
    const c = Math.max(1, this.lines(t.label.to)) * C.label.line, l = Ky(o, c), h = o.centred ? "middle" : "start";
    Lt(t.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: C.label.line }), m.opacity(f), m.strike(a), m.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && I(this.kind, "transform", Yt(o.textX - pt.glyph - pt.glyphGap, l + C.label.line / 2 - pt.glyph / 2));
    const u = this.paths;
    this.status.draw(t.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(t.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(t.pulses, (d) => Zw(u, d));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = $e(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - Zn.glyph, y: this.rect.y + t.y - Zn.glyph, width: 2 * Zn.glyph, height: 2 * Zn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: n } = this.placed;
    return [
      { x: t, y: n.top },
      { x: t, y: n.bottom }
    ];
  }
}
class Ww {
  constructor(t, n, s, o, i, r) {
    if (this.placed = s, this.line = new cr(t, n.messages, s.id, s.route, o, s.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = Dw(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) I(l, "d", c);
    }
    const a = E(t, "clipPath", { id: r }, n.defs);
    this.clip = E(t, "rect", {}, a), this.clipRef = `url(#${r})`;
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
        I(this.clip, "x", o.x - Ce.side), I(this.clip, "width", o.width + 2 * Ce.side), I(this.clip, "y", o.y - Ce.side), I(this.clip, "height", Math.max(0, Ce.side + t * (o.height + Ce.side)));
      } else {
        const o = s.to >= s.from, i = s.from + t * (s.to - s.from), r = o ? s.from - Ce.side : i, a = o ? i : s.from + Ce.side;
        I(this.clip, "x", r), I(this.clip, "width", Math.max(0, a - r)), I(this.clip, "y", s.band.y - Ce.above), I(this.clip, "height", s.band.height + Ce.above + Ce.below);
      }
    }
    n !== this.clipped && (this.clipped = n, I(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(t, n) {
    this.setClip(n), this.line.draw(t, 0);
  }
}
class Gw {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Na(n.aspect), this.layout = vh(t.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-sequence" });
    const o = E(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    const r = E(s, "g", { class: "rv-lifelines" }, this.content), a = E(s, "g", { class: "rv-messages" }, this.content), c = E(s, "g", { class: "rv-participants" }, this.content);
    for (const l of this.model.participants) {
      const h = this.layout.heads.get(l);
      h && this.heads.set(l, new Fw(s, c, r, l, h, n, `url(#${i})`));
    }
    this.model.messages.forEach((l, h) => {
      const u = this.layout.messages.get(l), d = this.model.get(l);
      !u || !d || this.messages.set(l, new Ww(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return Na(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const n = this.messages.get(t);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return Ot(xe([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), Ba.message);
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(t);
        return s ? Ot(s.rect, Ba.head) : void 0;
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
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: xe(s), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    if (s.type === "participant") return this.heads.get(t)?.rect;
    const o = this.messages.get(t);
    if (!o) return;
    const i = this.state(n.step), r = o.labelRect(i.objects.get(t)?.status), a = o.line.geometry.mid;
    return r ? Ot(r, bt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [];
    for (const [a, c] of this.heads) {
      if (!s.drawn.has(a)) continue;
      o.push(Ot(c.rect, Zn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Ot(l, 2)), o.push(...c.cornerRects()), i.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(Ot(l, Zn.label)), i.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, I(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
    return Lw(
      this.engine,
      (s) => {
        const o = this.heads.get(s);
        return o ? { rect: o.placed.rect, radius: pt.radius } : void 0;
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
class Hw {
  constructor(t) {
    this.scene = t, this.model = new ur(t), this.machine = new bn(this.model.index, t.steps, yh(this.model)), this.selection = jw(this);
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
    return t < 0 ? Ha(this.machine, -1, 0, o, !1) : Tw(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Ha(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Gw(this, t);
  }
}
function ei(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Bw(e) {
  const t = {
    version: 1,
    template: "sequence",
    title: e.title,
    participants: e.participants.map((n) => ei({ ...n })),
    messages: e.messages.map((n) => ei({ ...n, style: n.style ?? "sync" })),
    steps: e.steps.map((n) => ei({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const Uw = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Ua = Lo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: kw,
  css: Uw,
  normalise: Bw,
  check: (e, t, n) => {
    Ow(t, n);
  },
  size: (e) => mw(e),
  engine: (e) => new Hw(e)
}), Vw = {
  ...Ua,
  validate(e, t) {
    const n = t.sink.errors.length, s = Sw(e, t.sink), o = Ua.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, Ut = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, fe = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, gt = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ht = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, Pi = { turn: 20, radius: 8 }, Va = { keep: 0.8, tie: 1.02 }, qw = Math.min(C.label.size, C.groupLabel.size, C.packet.size), Ai = lt.minText / qw, Ri = 16 / 9, qa = 1.25;
function Xa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Ri) / Math.log(qa));
  return Ri * qa ** Math.max(-8, Math.min(8, t));
}
function Xw(e, t, n, s = 0) {
  const o = lt.height - 2 * lt.pad - s, i = lt.height * n - 2 * lt.pad;
  return Math.min(lt.maxScale, i / Math.max(1, e), o / Math.max(1, t));
}
function Yw(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(Fl) ? C.sublabelMono : C.sublabel;
}
function xh(e, t, n) {
  return e * C.label.line + (t > 0 ? Ut.subGap + t * n.line : 0);
}
function Kw(e, t, n) {
  const s = Yw(e, t);
  let o = 0, i = 1, r = 0;
  for (const l of e.variants(t, "label")) {
    const h = ee(l, C.label, Ut.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Be(h, C.label, n));
  }
  for (const l of e.variants(t, "sublabel")) {
    const h = ee(l, s, Ut.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Be(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ut.minWidth, 2 * Ut.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ut.minHeight, 2 * Ut.padY + xh(i, r, s)) / 2) * 2;
  return { id: t, width: a, height: c, textWidth: o, subStyle: s };
}
function Jw(e, t) {
  if (e === void 0) return { width: gt.dotWidth, height: gt.dotHeight, lines: [] };
  const n = ee(e, C.packet, gt.maxText, t);
  return { width: Math.ceil(Be(n, C.packet, t)) + 2 * gt.padX, height: n.length * C.packet.line + 2 * gt.padY, lines: n };
}
function Qw(e, t) {
  const n = /* @__PURE__ */ new Map();
  let s = Ut.minHeight;
  for (const l of e.stages) {
    const h = Kw(e, l, t);
    n.set(l, h), s = Math.max(s, h.height);
  }
  for (const l of n.values()) l.height = s;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const l of e.lanes) {
    let h = 0, u = 1;
    for (const d of e.variants(l, "label")) {
      const f = ee(d, C.groupLabel, ht.maxText, t);
      u = Math.max(u, f.length), h = Math.max(h, Be(f, C.groupLabel, t));
    }
    o.set(l, { width: Math.ceil(h), lines: u, height: Math.max(ht.title, u * C.groupLabel.line + 2 * ht.titleTop), marked: e.marked(l) }), i.set(l, Math.max(0, ...e.variants(l, "badge").map((d) => $e(d, t))));
  }
  const r = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let l = 1; l < r.length; l++) {
    const h = r[l - 1] ?? -1, u = r[l] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const c = /* @__PURE__ */ new Map();
  for (const l of e.stages) c.set(l, Math.max(0, ...e.variants(l, "badge").map((h) => $e(h, t))));
  return { model: e, measure: t, boxes: n, stageHeight: s, token: Jw(e.scene.item, t), titles: o, badges: i, stageBadges: c, hasEnd: r.includes(e.count), traversed: a };
}
function kh(e, t) {
  const n = e.boxes.get(t)?.width ?? 0, s = e.stageBadges.get(t) ?? 0;
  return Math.max(n, s > 0 ? s - nn.overhang + Ut.glyph + Ut.badgeClear : 0);
}
function $h(e) {
  return Math.max(e.token.width - fe.gap + 2 * gt.spill, Ut.minWidth);
}
function Mh(e, t) {
  return e.y + e.height + gt.gap + t.height / 2;
}
function Ii(e) {
  return e.stageHeight + gt.gap + e.token.height + gt.below;
}
function vo(e) {
  return Math.max(0, ...e.badges.values());
}
function yo(e) {
  let t = 0;
  for (const n of e.titles.values()) t = Math.max(t, ht.labelPad + n.width + (n.marked ? ht.markRoom : 0));
  return t;
}
function Sh(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function _h(e, t) {
  return e.stages.map((n, s) => {
    const o = Math.floor(s / t), i = s % t, r = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function t0(e, t) {
  const n = Math.ceil(e.count / t), s = _h(e, t), o = [], i = [], r = Sh(e);
  let a = [];
  for (let c = 0; c < n; c++) {
    const l = s.filter((f) => f.block === c);
    let h = e.hasLanes ? e.lanes.filter((f) => l.some((p) => e.laneOf(p.id) === f) || c === 0 && r.includes(f)) : [null];
    const u = l[0], d = c > 0 ? e.laneOf(e.stages[c * t - 1] ?? "") : null;
    if (e.hasLanes && u && d !== null) {
      const f = a.length - 1 - a.indexOf(d), p = e.laneOf(u.id), m = [...h].reverse();
      f + m.indexOf(p) < f + h.indexOf(p) && (h = m);
    }
    h.forEach((f, p) => {
      const m = i.length, b = l.filter((g) => f === null || e.laneOf(g.id) === f);
      for (const g of b) o.push({ id: g.id, row: m, column: g.column, dir: g.dir });
      i.push({ lane: f, rows: b.length > 0 || f === null ? [m] : [], gap: f === null ? fe.rowGap : p === 0 && c > 0 ? ht.blockGap : ht.gap });
    }), a = h;
  }
  return o.sort((c, l) => e.position(c.id) - e.position(l.id)), { cells: o, parts: i };
}
function e0(e, t, n) {
  const s = _h(e, t), o = /* @__PURE__ */ new Map(), i = s.map((l, h) => {
    const u = e.laneOf(l.id) ?? "", d = o.get(u) ?? [], f = [l.column], p = l.column + l.dir;
    n && h === s.length - 1 && p >= 0 && p < t && f.push(p);
    let m = d.findIndex((b) => f.every((g) => !b.has(g)));
    m < 0 && (d.push(/* @__PURE__ */ new Set()), m = d.length - 1);
    for (const b of f) d[m]?.add(b);
    return o.set(u, d), { ...l, lane: u, sub: m };
  }), r = [], a = /* @__PURE__ */ new Map();
  let c = 0;
  for (const l of e.lanes) {
    const h = [];
    (o.get(l) ?? []).forEach((u, d) => {
      a.set(`${l}\0${String(d)}`, c), h.push(c++);
    }), r.push({ lane: l, rows: h, gap: ht.gap });
  }
  return { cells: i.map((l) => ({ id: l.id, row: a.get(`${l.lane}\0${String(l.sub)}`) ?? 0, column: l.column, dir: l.dir })), parts: r };
}
function n0(e, t) {
  const n = [], s = [];
  let o = 0, i = 0, r = 1;
  e.stages.forEach((a, c) => {
    const l = e.laneOf(a), h = c > 0 ? e.stages[c - 1] : void 0, u = h === void 0 || e.laneOf(h) !== l;
    if (h !== void 0) {
      const f = i + r;
      f >= 0 && f < t ? (i = f, u && o++) : (o++, r = -r);
    }
    u && s.push({ lane: l, rows: [], gap: ht.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: i, dir: r });
  });
  for (const a of Sh(e)) s.push({ lane: a, rows: [], gap: ht.gap });
  return { cells: n, parts: s };
}
function s0(e, t, n) {
  const { model: s, token: o } = e, i = s.hasLanes, { cells: r, parts: a } = n === "runs" ? n0(s, t) : n === "whole" ? e0(s, t, e.hasEnd) : t0(s, t), c = new Array(t).fill($h(e));
  for (const X of r) c[X.column] = Math.max(c[X.column] ?? 0, kh(e, X.id));
  const l = o.width + gt.slot, h = -12;
  if (i && t >= 2) {
    const X = h + yo(e) + ht.clear - (l + fe.gap / 2);
    X > (c[0] ?? 0) && (c[0] = Math.ceil(X));
  }
  const u = [];
  let d = l;
  for (let X = 0; X < t; X++)
    u.push(d), d += (c[X] ?? 0) + fe.gap;
  const f = d - fe.gap, p = r[r.length - 1], m = (X) => (u[X] ?? 0) + (c[X] ?? 0);
  let b = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (b = f + gt.slot + o.width);
  let g = b + ht.padX;
  if (i) {
    const X = t >= 2 ? (u[t - 1] ?? 0) - fe.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    g = Math.max(g, X + ht.clear + ht.badgeEnd + vo(e)), g = Math.max(g, h + yo(e) + ht.clear + ht.badgeEnd + vo(e));
  }
  const $ = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((X, K) => {
    if (K > 0 && (v += X.gap), X.lane === null) {
      for (const z of X.rows)
        $.set(z, v + fe.top), v += fe.top + Ii(e);
      return;
    }
    const $t = e.titles.get(X.lane)?.height ?? ht.title;
    let J = v + $t;
    for (const z of X.rows)
      $.set(z, J + ht.top), J += ht.top + Ii(e);
    X.rows.length === 0 && (J += ht.top + e.stageHeight / 2);
    const tt = J + ht.bottom;
    x.set(X.lane, [...x.get(X.lane) ?? [], { rect: { x: h, y: v, width: g - h, height: tt - v }, title: $t }]), v = tt;
  });
  const y = /* @__PURE__ */ new Map();
  for (const X of r) y.set(X.id, { x: u[X.column] ?? 0, y: $.get(X.row) ?? 0, width: c[X.column] ?? 0, height: e.stageHeight });
  const S = (X) => y.get(X) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (X) => {
    const K = S(X);
    return { x: K.x + K.width / 2, y: Mh(K, o) };
  }, M = r[0], P = [{ x: (u[0] ?? 0) - gt.slot - o.width / 2, y: M ? O(M.id).y : 0 }];
  for (const X of s.stages) P.push(O(X));
  if (p) {
    const X = S(p.id);
    P.push({ x: p.dir > 0 ? X.x + X.width + gt.slot + o.width / 2 : X.x - gt.slot - o.width / 2, y: O(p.id).y });
  }
  const _ = [], A = [], R = i ? h : u[0] ?? 0, G = i ? g : f, N = [...y.values()], et = (X, K, $t) => {
    const J = { x: X - o.width / 2 - gt.halo, y: Math.min(K, $t) - o.height / 2 - gt.halo, width: o.width + 2 * gt.halo, height: Math.abs($t - K) + o.height + 2 * gt.halo };
    return !N.some((tt) => J.x < tt.x + tt.width && tt.x < J.x + J.width && J.y < tt.y + tt.height && tt.y < J.y + J.height);
  }, st = m(t - 1) + gt.swing + o.width / 2, at = (u[0] ?? 0) - gt.swing - o.width / 2, ot = (X, K) => {
    const J = K.y > X.y ? [[X, { x: X.x, y: K.y }, K], [X, { x: K.x, y: X.y }, K]] : [[X, { x: K.x, y: X.y }, K], [X, { x: X.x, y: K.y }, K]];
    for (const z of J) {
      const U = z[1];
      if (et(U.x, X.y, K.y)) return z;
    }
    const tt = Math.abs(st - (X.x + K.x) / 2) < Math.abs(at - (X.x + K.x) / 2) ? st : at;
    return [X, { x: tt, y: X.y }, { x: tt, y: K.y }, K];
  };
  let nt = 0;
  _.push([P[0], P[1]]);
  for (let X = 1; X < r.length; X++) {
    const K = r[X - 1], $t = r[X];
    if (!K || !$t) continue;
    const J = O(K.id), tt = O($t.id), z = S(K.id), U = S($t.id), it = z.y + z.height / 2, Q = U.y + U.height / 2;
    if (K.column !== $t.column) {
      _.push(J.y === tt.y ? [J, tt] : ot(J, tt));
      const F = K.dir > 0 ? z.x + z.width : z.x, H = K.dir > 0 ? U.x : U.x + U.width, ct = (F + H) / 2;
      A.push({ from: K.id, to: $t.id, points: it === Q ? [{ x: F, y: it }, { x: H, y: Q }] : [{ x: F, y: it }, { x: ct, y: it }, { x: ct, y: Q }, { x: H, y: Q }] });
      continue;
    }
    nt++;
    const w = K.dir, j = w > 0 ? m(K.column) + gt.swing + o.width / 2 : (u[K.column] ?? 0) - gt.swing - o.width / 2;
    _.push([J, { x: j, y: J.y }, { x: j, y: tt.y }, tt]);
    const W = w > 0 ? z.x + z.width : z.x, D = w > 0 ? U.x + U.width : U.x, B = w > 0 ? G + Pi.turn : R - Pi.turn;
    A.push({ from: K.id, to: $t.id, points: [{ x: W, y: it }, { x: B, y: it }, { x: B, y: Q }, { x: D, y: Q }] });
  }
  p && _.push([O(p.id), P[P.length - 1]]);
  const dt = new Set(r.map((X) => X.row)).size;
  return { stages: y, lanes: x, connectors: A, places: P, legs: _, columns: t, rows: dt, turns: nt, mode: n };
}
function o0(e) {
  const { model: t, token: n } = e, s = t.hasLanes, o = n.width + gt.slot;
  let i = Math.max($h(e), ...t.stages.map((O) => kh(e, O)));
  const r = -12;
  if (s) {
    const O = 2 * (r + yo(e) + ht.clear - o);
    O > i && (i = Math.ceil(O / 2) * 2);
  }
  const a = o, c = a + i / 2, l = a + i;
  let h = l + ht.padX;
  s && (h = Math.max(h, c + ht.clear + ht.badgeEnd + vo(e)), h = Math.max(h, r + yo(e) + ht.clear + ht.badgeEnd + vo(e)), e.hasEnd && (h = Math.max(h, l + gt.slot + n.width + ht.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, M) => (u.set(O, { x: a, y: M, width: i, height: e.stageHeight }), M + Ii(e));
  if (s) {
    const O = [];
    for (const M of t.stages) {
      const P = t.laneOf(M) ?? "", _ = O[O.length - 1];
      _ && _.lane === P ? _.ids.push(M) : O.push({ lane: P, ids: [M] });
    }
    for (const M of t.lanes) t.stagesOf(M).length === 0 && O.push({ lane: M, ids: [] });
    for (const M of O) {
      const P = e.titles.get(M.lane)?.height ?? ht.title;
      let _ = f + P;
      for (const R of M.ids) _ = p(R, _ + ht.top);
      M.ids.length === 0 && (_ += ht.top + e.stageHeight / 2);
      const A = _ + ht.bottom;
      d.set(M.lane, [...d.get(M.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: A - f }, title: P }]), f = A + ht.gap;
    }
  } else
    for (const O of t.stages) f = p(O, f + fe.top) + fe.columnGap;
  const m = (O) => {
    const M = u.get(O) ?? { y: 0, height: 0 };
    return { x: c, y: Mh(M, n) };
  }, b = t.stages, g = m(b[0] ?? ""), $ = m(b[b.length - 1] ?? ""), x = [{ x: a - gt.slot - n.width / 2, y: g.y }, ...b.map(m), { x: l + gt.slot + n.width / 2, y: $.y }], v = [[x[0], g]], y = [], S = a - gt.swing - n.width / 2;
  for (let O = 1; O < b.length; O++) {
    const M = b[O - 1] ?? "", P = b[O] ?? "", _ = m(M), A = m(P);
    v.push([_, { x: S, y: _.y }, { x: S, y: A.y }, A]);
    const R = u.get(M) ?? { y: 0, height: 0 }, G = u.get(P) ?? { y: 0 };
    y.push({ from: M, to: P, points: [{ x: c, y: R.y + R.height }, { x: c, y: G.y }] });
  }
  return v.push([$, x[x.length - 1]]), { stages: u, lanes: d, connectors: y, places: x, legs: v, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function Ya(e, t) {
  return { x: e.x - t.width / 2 - gt.halo, y: e.y - t.height / 2 - gt.halo, width: t.width + 2 * gt.halo, height: t.height + 2 * gt.halo };
}
function i0(e, t, n) {
  const { token: s } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - Ut.overhang, y: p.y - Ut.overhang, width: p.width + 2 * Ut.overhang, height: p.height + 2 * Ut.overhang });
  for (const p of t.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of t.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, m) => m).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && i.add(e.model.count + 1);
  for (const p of i) {
    const m = t.places[p];
    m && o.push(Ya(m, s));
  }
  t.legs.forEach((p, m) => {
    if (e.traversed.has(m))
      for (const b of p) o.push(Ya(b, s));
  });
  const r = xe(o), a = fe.margin - r.x, c = fe.margin - r.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, m] of t.stages) u.set(p, h(m));
  const d = /* @__PURE__ */ new Map();
  for (const [p, m] of t.lanes) d.set(p, m.map((b) => ({ rect: h(b.rect), title: b.title })));
  const f = /* @__PURE__ */ new Map();
  for (const [p, m] of e.titles) f.set(p, { width: m.width, lines: m.lines });
  return {
    aspect: n,
    mode: t.mode,
    columns: t.columns,
    rows: t.rows,
    turns: t.turns,
    split: [...t.lanes.values()].reduce((p, m) => p + Math.max(0, m.length - 1), 0),
    boxes: e.boxes,
    stages: u,
    lanes: d,
    laneTitles: f,
    connectors: t.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(l) })),
    token: s,
    places: t.places.map(l),
    legs: t.legs.map((p) => p.map(l)),
    bounds: { x: 0, y: 0, width: r.width + 2 * fe.margin, height: r.height + 2 * fe.margin }
  };
}
function r0(e, t, n) {
  return t <= 1 || n === "column" ? o0(e) : s0(e, t, n);
}
function a0(e) {
  const t = [];
  for (let n = 1; n <= e; n++) {
    const s = Math.ceil(e / n);
    t.includes(s) || t.push(s);
  }
  return t;
}
function Ka(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function c0(e) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), n = e.filter((i) => i.zoom >= Ai);
  if (n.length > 0) {
    const i = Math.min(...n.map((c) => c.split)), r = n.filter((c) => c.split === i), a = t(r).zoom * Va.keep;
    return [...r.filter((c) => c.zoom >= a)].sort(Ka)[0];
  }
  const s = t(e);
  return [...e.filter((i) => i.zoom >= s.zoom / Va.tie)].sort((i, r) => i.split - r.split || Ka(i, r))[0] ?? s;
}
function l0(e, t, n) {
  const s = Qw(e, t), o = ws(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), lt.height * n, t), i = [], r = (a, c) => {
    const l = i0(s, r0(s, a, c), n);
    i.push({ layout: l, zoom: Xw(l.bounds.width, l.bounds.height, n, o), split: l.split, turns: l.turns, columns: l.columns });
  };
  for (const a of a0(e.count))
    a <= 1 || (r(a, "blocks"), e.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function Eh(e, t, n) {
  return c0(l0(e, t, n)).layout;
}
function h0(e, t) {
  const n = e.places.length - 2, s = Math.max(-1, Math.min(n, t)), o = Math.floor(s);
  return s - o < 1e-9 ? Vs(e, o) : new vs(e.legs[o + 1] ?? []).at(s - o).point;
}
function Vs(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const u0 = [
  { name: "stage", line: !1, hideable: !1, patch: { status: gn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Fe = "start", qn = "end";
class dr {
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
  index = new Zo(u0);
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
    return t === Fe || t === qn || this.positions.has(t);
  }
  position(t) {
    return t === Fe ? -1 : t === qn ? this.stages.length : this.positions.get(t) ?? -1;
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
    let n = Fe;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), t.push(this.position(n));
    return t;
  }
}
const Oh = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function d0(e) {
  const t = 1 + (e - 1) * Oh.regularShare;
  return {
    width(n, s) {
      const o = ho.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? e : t);
    }
  };
}
const f0 = Oh.bold.map(d0), os = /* @__PURE__ */ new Map(), p0 = 64, ni = { label: 16, sublabel: 18 };
function m0(e, t, n) {
  return {
    width: (e * Ai + 2 * lt.pad) / lt.width * se.width,
    height: (t * Ai + 2 * lt.pad + n) / lt.height * se.height
  };
}
function Ja(e) {
  const t = e.stages.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${kt(t)})` : "";
}
function g0(e) {
  const t = new dr(e), n = e.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), s = (r) => Math.max(r.width / se.width, r.height / se.height);
  let o = { width: 0, height: 0 };
  for (const r of f0) {
    const a = Eh(t, r, Ri), c = m0(a.bounds.width, a.bounds.height, ws(n, lt.width, r));
    s(c) > s(o) && (o = c);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(ni.label)} characters so that each stage stays one column wide${Ja(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(ni.label)} characters and sublabels to about ${String(ni.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Ja(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function b0(e) {
  const t = JSON.stringify(e), n = os.get(t);
  if (n) return n;
  const s = g0(e);
  if (os.size >= p0) {
    const o = os.keys().next().value;
    o !== void 0 && os.delete(o);
  }
  return os.set(t, s), s;
}
const Wn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, wo = "token";
function v0(e, t, n) {
  return e >= n || t < e ? "ok" : t === e ? "active" : "idle";
}
function zh(e) {
  return {
    initial: () => ({ at: Fe, position: -1 }),
    lasting: (t, n, s) => {
      const o = n.at !== void 0 && e.isPlace(n.at) ? n.at : t.at, i = e.position(o);
      return e.stages.forEach((r, a) => {
        const c = s.get(r);
        c && (c.status = v0(i, a, e.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = e.get(t)?.type ?? "stage";
      return {
        message: `${T(t)} is ${On(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${T(t)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, i = o !== Fe && o !== qn && e.isStage(o) ? [o] : [];
      return [{ id: wo, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: zt.main, arrives: i }], self: null } }];
    },
    carries: (t, n, s) => n === "status" && e.isStage(t) && s.prev.lasting.at !== s.cur.lasting.at ? wo : void 0
  };
}
function y0(e, t, n) {
  for (const r of e.index.duplicates)
    n.error([...r.path, "id"], `The id ${T(r.id)} is already used at ${cn(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  en(n, ["stages"], t.stages.length, Wn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = t.lanes;
  s !== void 0 && en(n, ["lanes"], s.length, Wn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Wt(n, ["item"], t.item, Wn.item, "The item");
  const o = (s ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((r, a) => we(n, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const c = ["stages", a];
    if (we(n, c, r), (r.id === Fe || r.id === qn) && n.error([...c, "id"], `A stage may not have the id ${T(r.id)}: "at": ${T(r.id)} names the place ${r.id === Fe ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${T(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((l) => l !== r.id && l.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${kt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${T(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${T(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        n.error([...c, "lane"], `${T(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${kt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${T(r.lane)}.`, re(r.lane, o) ?? `Lanes: ${kt(o)}.`);
    }
  });
}
function w0(e, t, n) {
  const s = [Fe, qn, ...e.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || e.isPlace(r)) return;
    const a = ["steps", i, "at"], c = e.get(r), l = `"at" takes "start", "end" or the id of a stage: ${kt(e.stages.filter((h) => h !== Fe && h !== qn))}.`;
    if (r === "") {
      n.error(a, '"at" is empty.', l);
      return;
    }
    if (c?.type === "lane") {
      n.error(a, `${T(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${kt(e.stagesOf(r))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${T(r)}.`, re(r, s) ?? l);
  });
}
function x0(e, t, n) {
  const s = n.sink, o = new dr(t);
  y0(o, t, s), Wt(s, ["title"], t.title, Y.sceneTitle, "The title"), Wt(s, ["summary"], t.summary, Y.summary, "The summary"), No(s, t.steps.length, n.inDeck), w0(o, t, s);
  const r = new bn(o.index, t.steps, zh(o)).refs(s);
  t.steps.forEach((a, c) => r.checkCommon(c, a));
}
function qs(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function k0(e, t, n, s, o) {
  const i = n.byId.get(wo);
  if (!i || e === t) return qs(t);
  const r = oe(i, s);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < e) return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - mt(2 * r), in: mt(2 * r - 1) };
  if (r >= 1) return qs(t);
  if (r <= 0) return qs(e);
  const a = ye(r);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function $0(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function M0(e, t, n) {
  return e === t ? mt(n - t) : e > t ? mt(n - (e - 1)) : null;
}
function S0(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), c = t.state(n), l = t.objectFrames(n, r, o, i, () => 1), h = a.lasting.position, u = c.lasting.position, d = o.byId.get(wo);
  if (d && i === "full" && u > h) {
    const f = h + (u - h) * ye(oe(d, r));
    e.stages.forEach((p, m) => {
      const b = l.get(p);
      if (!b || b.status.from === b.status.to || m > u || a.set.get(p)?.status !== c.set.get(p)?.status) return;
      const g = M0(m, h, f);
      g !== null && l.set(p, { ...b, status: { ...b.status, p: g } });
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: $0(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: l,
    token: k0(h, u, o, r, i),
    busyPhase: ir(r, i)
  };
}
function Qa(e, t, n, s, o) {
  const i = e.state(t), r = e.settled(t, n, s, o);
  return { common: r.common, step: t, t: 0, motion: s, objects: r.objects, token: qs(i.lasting.position), busyPhase: 0 };
}
function _0(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function Th(e, t) {
  const s = e.get(t)?.type === "lane" ? e.scene.lanes?.find((i) => i.id === t) : e.scene.stages.find((i) => i.id === t), o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function E0(e, t, n, s) {
  const o = e.position(t), i = [], r = e.stages[o - 1], a = e.stages[o + 1];
  r !== void 0 && n.drawn.has(r) && i.push({ role: "after", id: r, label: n.label(r) }), a !== void 0 && n.drawn.has(a) && i.push({ role: "before", id: a, label: n.label(a) });
  const c = e.laneOf(t), l = [];
  c !== null && n.drawn.has(c) && (i.push({ role: "inside", id: c, label: n.label(c) }), l.push(`in lane ${T(n.label(c))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(e.count)}.`];
  if (s.lasting.position === o) {
    const u = e.scene.item;
    h.push(u !== void 0 ? `The item ${T(u)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...Th(e, t), where: l, told: ["inside"], relations: i, sentences: h };
}
function O0(e, t, n) {
  const s = e.stagesOf(t).filter((o) => n.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: n.label(o) }));
  return { type: "lane", noun: "Lane", ...Th(e, t), relations: s };
}
function z0(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.lanes.filter((s) => n.has(s)), ...t.stages.filter((s) => n.has(s))],
    label: (n, s) => _0(s, n),
    facts: (n, s) => {
      const o = s.state, i = t.get(n)?.type;
      return i === "stage" ? E0(t, n, s, o) : i === "lane" ? O0(t, n, s) : void 0;
    }
  };
}
function T0(e, t, n) {
  const s = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), o = [];
  for (const i of e.model.lanes)
    if (s.drawn.has(i))
      for (const r of t.lanes.get(i) ?? []) o.push({ id: i, form: "body", rect: r.rect, radius: ht.radius });
  for (const i of e.model.stages) {
    const r = t.stages.get(i);
    r && s.drawn.has(i) && o.push({ id: i, form: "body", rect: r, radius: Ut.radius });
  }
  return o;
}
const P0 = 9, Le = { stage: 6, glyph: P0, label: 3 }, tc = { stage: 10, lane: 4 }, xo = 9;
class A0 {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.body = qt(0, 0, o.width, o.height, Ut.radius), this.root = E(t, "g", { class: "rv-pipe-stage", "data-id": s, transform: Yt(o.x, o.y) }, n), this.rings = new Ue(t, E(t, "g", {}, this.root)), this.fill = E(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = E(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: E(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = E(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new te(t, c, "rv-label", C.label, r.measure));
    const l = E(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new te(t, l, h, i.subStyle, r.measure)), this.mark = new ke(t, this.root, He, (u, d) => ({ element: dn(u, d), dots: [] })), this.status = new ke(t, this.root, gn, (u, d) => d === "idle" ? null : Do(u, d)), this.badge = new Yn(t, this.root, r);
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
    return o === void 0 && (o = ee(t, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [this.status.cover((s) => s === "idle" ? null : ie.status(s), t, n), this.mark.cover(ie.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  draw(t, n) {
    const s = t.visible * Me(t);
    if (this.shown = s, V(this.root, s), s <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = ae(t.status, "off"), a = ae(t.mark, "removed");
    V(this.fill, 1 - r), V(this.hatch, ae(t.status, "error")), Lt(t.mark).forEach(([f, p], m) => {
      const b = this.outlines[m];
      b && (b.mark !== f && (b.mark = f, I(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), V(b.el, p));
    });
    const c = xh(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), l = (i - c) / 2, h = o / 2, u = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(r * 100)}%, var(--rv-text))` : null;
    Lt(t.label).forEach(([f, p], m) => {
      const b = this.labels[m];
      b && (b.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: C.label.line }), b.opacity(p), b.strike(a), b.fill(u));
    });
    const d = l + Math.max(1, this.lines(t.label.to, !1)) * C.label.line + Ut.subGap;
    Lt(t.sublabel).forEach(([f, p], m) => {
      const b = this.subs[m];
      b && (b.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: qt(-f, -f, o + 2 * f, i + 2 * f, Ut.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = $e(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - xo - 1, width: n, height: 2 * xo + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - Le.glyph, y: t.y - Le.glyph, width: 2 * Le.glyph, height: 2 * Le.glyph },
      { x: t.x - Le.glyph, y: t.y + t.height - Le.glyph, width: 2 * Le.glyph, height: 2 * Le.glyph }
    ];
  }
}
class R0 {
  constructor(t, n, s, o, i, r) {
    this.id = s, this.list = o, this.titleWidth = i, this.root = E(t, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Ue(t, E(t, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: ht.radius };
      E(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: E(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new te(t, this.root, "rv-group-label", C.groupLabel, r.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new ke(t, this.root, He, (a, c) => ({ element: dn(a, c), dots: [] })), this.badge = new Yn(t, this.root, r);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: ht.title };
  }
  titleRects() {
    return this.list.map((t) => ({ x: t.rect.x, y: t.rect.y, width: Math.min(t.rect.width, ht.labelPad + this.titleWidth + ht.markRoom), height: t.title }));
  }
  shown = 0;
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(ie.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const n = t.visible * Me(t);
    if (this.shown = n, V(this.root, n), n <= 0) return;
    const s = ae(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      Lt(t.mark).forEach(([c, l], h) => {
        const u = r.outlines[h];
        u && (u.mark !== c && (u.mark = c, I(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), V(u.el, l));
      }), Lt(t.label).forEach(([c, l], h) => {
        const u = r.labels[h];
        u && (u.set(c, { x: a.x + ht.labelPad, y: a.y + ht.titleTop, anchor: "start", width: ht.maxText, line: C.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), r.rings.draw(t.pulses, (c) => ({ d: qt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, ht.radius + c) }));
    }
    const o = this.first.rect, i = o.y + ht.titleTop + C.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ht.labelPad + this.titleWidth + ht.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ht.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = $e(t, { width: (r, a) => n.width(r, a) }), o = this.first.rect, i = o.y + ht.titleTop + C.groupLabel.line / 2;
    return { x: o.x + o.width - ht.badgeEnd - s, y: i - xo - 1, width: s, height: 2 * xo + 2 };
  }
}
function I0(e, t) {
  const n = e[0];
  if (!n) return "";
  let s = `M${k(n.x)} ${k(n.y)}`;
  for (let i = 1; i < e.length - 1; i++) {
    const r = e[i - 1], a = e[i], c = e[i + 1], l = Math.hypot(a.x - r.x, a.y - r.y), h = Math.hypot(c.x - a.x, c.y - a.y), u = Math.min(t, l / 2, h / 2), d = { x: a.x - (a.x - r.x) / (l || 1) * u, y: a.y - (a.y - r.y) / (l || 1) * u }, f = { x: a.x + (c.x - a.x) / (h || 1) * u, y: a.y + (c.y - a.y) / (h || 1) * u };
    s += `L${k(d.x)} ${k(d.y)}Q${k(a.x)} ${k(a.y)} ${k(f.x)} ${k(f.y)}`;
  }
  const o = e[e.length - 1];
  return s += `L${k(o.x)} ${k(o.y)}`, s;
}
class C0 {
  constructor(t, n, s) {
    this.connector = s, this.root = E(t, "g", { class: "rv-connector" }, n);
    const o = s.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, c = (i.x - r.x) / a, l = (i.y - r.y) / a, h = { x: i.x - c * St.back, y: i.y - l * St.back }, u = { x: h.x - c * St.length, y: h.y - l * St.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    E(t, "path", { class: "rv-edge-line", d: I0(d, Pi.radius) }, this.root);
    const f = -l * St.half, p = c * St.half;
    E(t, "path", { class: "rv-arrow", d: `M${k(h.x)} ${k(h.y)}L${k(u.x + f)} ${k(u.y + p)}L${k(u.x - f)} ${k(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, n) {
    const s = t ? Me(t) : 1, o = n ? Me(n) : 1;
    V(this.root, Math.min(s, o));
  }
}
class ec {
  constructor(t, n, s) {
    this.token = s, this.root = E(t, "g", { class: "rv-token" }, n);
    const o = s.width, i = s.height, r = qt(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    E(t, "path", { class: "rv-token-halo", d: r }, this.root), E(t, "path", { class: "rv-token-shape", d: r }, this.root), s.lines.forEach((a, c) => {
      const l = E(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + gt.padY + c * C.packet.line + C.packet.line / 2 + ys(C.packet.size) }, this.root);
      l.textContent = a;
    }), V(this.root, 0);
  }
  token;
  root;
  at = null;
  cover() {
    const t = this.at;
    if (!t) return null;
    const n = this.token.width / 2 + gt.halo, s = this.token.height / 2 + gt.halo;
    return { rect: { x: t.x - n, y: t.y - s, width: 2 * n, height: 2 * s }, radius: Math.min(s, 10.5 + gt.halo) };
  }
  place(t, n) {
    if (this.at = t && n > 0 ? t : null, !t || n <= 0) {
      V(this.root, 0);
      return;
    }
    I(this.root, "transform", Yt(t.x, t.y)), V(this.root, n);
  }
}
class j0 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Xa(n.aspect), this.layout = Eh(t.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-pipeline" });
    const o = E(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    const r = E(s, "g", {}, this.content), a = E(s, "g", {}, this.content), c = E(s, "g", {}, this.content), l = E(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new R0(s, r, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new C0(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new A0(s, c, h, u, d, n, `url(#${i})`));
    }
    this.tokens = [new ec(s, l, this.layout.token), new ec(s, l, this.layout.token)];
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
    return Xa(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const n = Vs(this.layout, t), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? Ot(xe(o.map((i) => i.rect)), tc.lane) : void 0;
    }
    const s = this.layout.stages.get(t);
    return s ? Ot(xe([s, this.tokenRect(n.position)]), tc.stage) : void 0;
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && s.push(i);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: xe(s), scale: 1 };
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
    for (const [a, c] of this.stages) {
      o.push(Ot(c.rect, Le.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Ot(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Ot(l, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(Ot(this.tokenRect(s.lasting.position), Le.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [n, s] = this.tokens;
    if (t.travel) {
      n.place(h0(this.layout, t.position), 1), s.place(null, 0);
      return;
    }
    n.place(t.out > 0 ? Vs(this.layout, t.from) : null, t.out), s.place(Vs(this.layout, t.to), t.in);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, I(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
    return T0(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class L0 {
  constructor(t) {
    this.scene = t, this.model = new dr(t), this.machine = new bn(this.model.index, t.steps, zh(this.model)), this.selection = z0(this);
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
    return t < 0 ? Qa(this.machine, -1, 0, o, !1) : S0(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Qa(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new j0(this, t);
  }
}
function si(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function N0(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((n) => si({ ...n })),
    steps: e.steps.map((n) => si({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((n) => si({ ...n }))), t;
}
const Z0 = Nt({
  id: ce,
  label: Pe,
  ...Te
}), D0 = Nt({
  id: ce,
  label: Pe,
  sublabel: Io.optional(),
  lane: ce.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...Te
}), F0 = {
  item: Vt().min(1).max(Wn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: _t(Z0).max(Wn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: _t(D0).min(1).max(Wn.stages.hard).describe("The stages, in the order the item passes them")
}, W0 = {
  at: Vt().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, G0 = Co("pipeline", F0, W0), H0 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(gt.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(C.packet.size)}px; font-weight: ${String(C.packet.weight)}; }
`, B0 = Lo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: G0,
  css: H0,
  normalise: N0,
  check: x0,
  size: (e) => b0(e),
  engine: (e) => new L0(e)
}), ft = {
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
  titleLinePx: lt.height / 60,
  tie: 0.01
}, tn = 13, Ci = 16 / 9, nc = [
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
function U0(e) {
  let t = 0, n = nc.length - 1;
  for (; t <= n; ) {
    const s = t + n >> 1, o = nc[s];
    if (e < o[0]) n = s - 1;
    else if (e > o[1]) t = s + 1;
    else return !0;
  }
  return !1;
}
const V0 = /^[\p{Lu}\p{Nd}]$/u;
function Ph(e, t) {
  let n = 0;
  for (const s of e)
    U0(s.codePointAt(0) ?? 0) ? n += ft.wide : t === "mono" ? n += ft.mono : t === "semibold" ? n += V0.test(s) ? ft.semiboldTall : ft.semibold : n += ft.ui;
  return n;
}
function fn(e) {
  return e === null ? "null" : typeof e == "number" ? Ol(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function Xs(e) {
  return Ph(fn(e), "mono");
}
function rn(e, t, n) {
  const s = [];
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.[n];
    typeof i == "string" && s.push(i);
  }
  return s;
}
function Ns(e, t) {
  return Math.max(0, ...e.map((n) => Ph(n, t)));
}
function q0(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function Ah(e, t, n) {
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, c = 0;
    i.forEach((l, h) => {
      const u = e[l];
      a += u.width + (h > 0 ? n : 0), c = Math.max(c, u.height);
    }), s = Math.max(s, a), o += c + (r > 0 ? n : 0);
  }), { width: s, height: o };
}
function X0(e, t, n) {
  const s = Math.sqrt(lt.width * lt.height * t), o = s / t;
  return Math.min((s - 2 * lt.pad) / Math.max(1e-6, e.width), (o - 2 * lt.pad - n * ft.titleLinePx) / Math.max(1e-6, e.height), tn * lt.maxScale);
}
function Rh(e, t, n) {
  let s = null;
  for (const o of q0(e.length)) {
    const i = X0(Ah(e, o, ft.gap), t, n);
    (!s || i > s.px * (1 + ft.tie)) && (s = { lines: o, px: i });
  }
  return s?.lines ?? [[0]];
}
function Ih(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const c of e.tables.values()) {
    const l = /* @__PURE__ */ new Map(), h = (b, g) => l.set(b, Math.max(l.get(b) ?? 0, g));
    for (const b of t) {
      for (const [g, $] of b.tables.get(c.id)?.values ?? []) {
        const x = e.get(g)?.column;
        x != null && h(x, Xs($));
      }
      for (const g of b.changes) {
        if (g.kind !== "update" || g.table !== c.id || !g.previous) continue;
        const $ = e.get(g.target)?.column;
        $ != null && h($, Xs(g.previous.value) + Xs(g.value) + ft.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const b of c.columns) {
      const g = [...b.sublabel !== null ? [b.sublabel] : [], ...rn(e, b.global, "sublabel")];
      g.length > 0 && (u = !0);
      const $ = Ns([b.label, ...rn(e, b.global, "label")], "semibold");
      d.set(b.id, ft.pad + Math.max($ + ft.glyph, Ns(g, "mono"), l.get(b.id) ?? 0));
    }
    const f = rn(e, c.id, "badge"), p = Ns([c.def.label, ...rn(e, c.id, "label")], "semibold") + ft.glyph + (f.length > 0 ? Ns(f, "ui") + ft.pad : 0), m = ft.bar + [...d.values()].reduce((b, g) => b + g, 0);
    n.set(c.id, {
      id: c.id,
      width: ft.tablePad + Math.max(p, m),
      height: ft.title + ft.header + (u ? ft.sub : 0) + ft.row * c.rows.length + ft.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = e.scene.steps.flatMap((c) => c.title !== void 0 ? [c.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((c) => [...c].length)) <= ft.titleChars ? ft.titleShort : ft.titleLong, i = [...n.values()], r = Rh(i, Ci, o), a = Ah(i, r, ft.gap);
  return { tables: n, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + ft.pictureX, pictureHeight: a.height + ft.pictureY + o };
}
const Y0 = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function ji(e, t) {
  return `${e}.${t}`;
}
function Ys(e, t) {
  return `${e}#${t}`;
}
function an(e, t, n) {
  return `${e}#${t}.${n}`;
}
class fr {
  constructor(t) {
    this.scene = t, t.tables.forEach((n, s) => {
      if (this.tables.has(n.id)) return;
      const o = { id: n.id, index: s, def: n, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(n.id, o);
      const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
      n.columns.forEach((a, c) => {
        const l = ["tables", s, "columns", c], h = i.get(a.id);
        if (h) {
          this.columnDuplicates.push({ table: n.id, id: a.id, path: l, first: h });
          return;
        }
        i.set(a.id, l), this.addColumn(o, a, -1);
      }), n.rows.forEach((a, c) => {
        const l = ["tables", s, "rows", c], h = r.get(a.id);
        if (h) {
          this.rowDuplicates.push({ table: n.id, id: a.id, path: l, first: h });
          return;
        }
        r.set(a.id, l), this.addRow(o, a, -1);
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
            this.index.add(this.object(an(n.id, i.id, r.id), "cell", ["tables", s, "rows"], { table: n.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new Zo(Y0);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, n, s) {
    const o = { id: n.id, global: ji(t.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    t.columns.push(o), t.columnById.set(n.id, o);
  }
  addRow(t, n, s) {
    const o = { id: n.id, global: Ys(t.id, n.id), insertedAt: s, cells: n.cells, def: n };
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
const K0 = ["insert", "update", "delete", "addColumn", "removeColumn"];
function J0(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function Ch(e) {
  const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of e.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), i = s.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const c of i) {
        const l = an(s.id, a.id, c.id);
        n.add(l), Object.prototype.hasOwnProperty.call(a.cells, c.id) && r.set(l, a.cells[c.id]);
      }
    }
    t.set(s.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: n, changes: [] };
}
const Q0 = { error: () => {
}, warn: () => {
} };
function sc(e, t) {
  const n = e.lastIndexOf(t);
  return n > 0 ? e.slice(n + 1) : null;
}
class tx {
  constructor(t, n, s, o, i = Q0) {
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
    const s = ["apply", n], o = K0.filter((c) => t[c] !== void 0);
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
    o ? this.report.error(n, `${T(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${kt(i)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${T(t)}.`, re(t, i) ?? `Tables of this scene: ${kt(i)}.`);
  }
  rowsList(t, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${T(t.id)} here: ${kt(s)}.` : `${T(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, n, s, o, i) {
    if (!t.rowById.has(s)) {
      const r = sc(s, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${T(s)} is not a row id of ${T(t.id)}.`, `Write the row's own id, ${T(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(s)} in ${T(t.id)}.`, re(s, n.rows) ?? this.rowsList(t, n)), null);
    }
    if (!n.rows.includes(s)) {
      const r = t.rowById.get(s)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${T(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(s)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(t, n, s, o, i) {
    if (!t.columnById.has(s)) {
      const a = sc(s, ".");
      return a !== null && t.columnById.has(a) && s.startsWith(`${t.id}.`) ? (this.report.error(o, `${T(s)} is not a column id of ${T(t.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(s)} in ${T(t.id)}.`, re(s, n.columns) ?? `Columns of ${T(t.id)} here: ${kt(n.columns)}.`), null);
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
      const h = i.deleted.get(o.id), u = ex(o.id, t.rows.map((d) => d.id));
      this.report.error([...r, "id"], `The row ${T(o.id)} already exists in ${T(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${T(u)}.`);
      return;
    }
    const a = [];
    let c = !0;
    for (const [h, u] of Object.entries(o.cells)) {
      const d = this.resolveColumn(t, i, h, [...r, "cells", h], "value");
      d === null ? c = !1 : a.push([d, u]);
    }
    if (!c) return;
    const l = Ys(t.id, o.id);
    i.rows.push(o.id), this.add(l);
    for (const h of i.columns) this.add(an(t.id, o.id, h));
    for (const [h, u] of a) i.values.set(an(t.id, o.id, h), u);
    this.inserted.set(l, s), this.mark(l, "added"), this.push({ kind: "insert", table: t.id, target: l, entry: s });
  }
  update(t, n, s) {
    const o = this.table(t.id), i = ["apply", s], r = this.resolveRow(t, o, n.update, [...i, "update"], "update");
    if (r === null) return;
    const a = Ys(t.id, r), c = o.deleted.get(r);
    if (c !== void 0) {
      c === this.step ? this.report.error([...i, "update"], `The row ${T(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${T(r)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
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
    const l = Object.keys(n.cells);
    if (l.length === 0) {
      this.report.error([...i, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const h = [];
    let u = !0;
    for (const d of l) {
      const f = this.resolveColumn(t, o, d, [...i, "cells", d], "value");
      if (f === null) {
        u = !1;
        continue;
      }
      const p = an(t.id, r, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...i, "cells", d], `The cell ${T(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, n.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, s);
        const m = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && J0(m, p)) {
          this.report.warn([...i, "cells", d], `The update gives ${T(f)} the value it already has, so it changes nothing.`, `Leave ${T(d)} out of "cells".`);
          continue;
        }
        const b = this.previous.tables.get(t.id)?.values, g = b?.has(f) ? { value: b.get(f) } : null;
        o.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: t.id, target: f, entry: s, previous: g, value: p });
      }
    }
  }
  remove(t, n, s) {
    const o = this.table(t.id), i = ["apply", s, "delete"], r = this.resolveRow(t, o, n, i, "delete");
    if (r === null) return;
    const a = Ys(t.id, r), c = o.deleted.get(r);
    if (c !== void 0) {
      this.report.error(i, c === this.step ? `The row ${T(r)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${T(r)} was already deleted at steps[${String(c)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const l = this.updatedRows.get(a);
    if (l !== void 0) {
      this.report.error(i, `The row ${T(r)} is updated in this step, by apply[${String(l)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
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
    const a = ji(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const c = n.fill !== void 0;
    for (const l of i.rows) {
      const h = an(t.id, l, o.id);
      this.add(h), c && i.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: s });
  }
  removeColumn(t, n, s) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, n, ["apply", s, "removeColumn"], "remove");
    if (i === null) return;
    const r = ji(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: s });
  }
}
function ex(e, t) {
  const n = /^(.*?)(\d+)$/.exec(e), s = n ? n[1] : `${e}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; t.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function pr(e, t, n, s, o, i) {
  return !n || n.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new tx(e, t, s, o, i).run(n);
}
const xt = {
  title: C.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(xt.title.size, xt.column.size, xt.value.size);
const je = tn, q = {
  title: ft.title * je,
  header: ft.header * je,
  sub: ft.sub * je,
  row: ft.row * je,
  bottom: ft.bottom * je,
  gutter: (ft.pad + ft.bar) * je,
  right: ft.pad * je,
  padX: ft.pad / 2 * je,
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
  gapX: ft.gap * je,
  gapY: ft.gap * je
}, oc = 1.25;
function ic(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Ci) / Math.log(oc));
  return Ci * oc ** Math.max(-8, Math.min(8, t));
}
function Li(e) {
  return e === null ? xt.nullValue : xt.value;
}
function ko(e, t) {
  const n = fn(e);
  return n === "" ? 0 : t.width(n, Li(e));
}
function fs(e, t) {
  return Math.max(ko(e, t), Xs(e) * tn);
}
function nx(e) {
  const t = [Ch(e)];
  return e.scene.steps.forEach((n, s) => t.push(pr(e, t[t.length - 1], n.apply, s, null))), t;
}
function jh(e, t) {
  return e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function sx(e, t, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || jh(e, n.global) ? !0 : t.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function ox(e, t, n, s) {
  const o = [];
  for (const i of e.tables.values()) {
    const r = s.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), c = (P, _) => a.set(P, Math.max(a.get(P) ?? 0, _));
    for (const P of t) {
      for (const [_, A] of P.tables.get(i.id)?.values ?? []) {
        const R = e.get(_)?.column;
        R != null && c(R, fs(A, n) + 2 * q.minPad);
      }
      for (const _ of P.changes) {
        if (_.kind !== "update" || _.table !== i.id || !_.previous) continue;
        const A = e.get(_.target)?.column;
        if (A == null) continue;
        const R = fs(_.previous.value, n), G = fs(_.value, n);
        c(A, R + (R > 0 && G > 0 ? q.oldGap : 0) + G + 2 * q.minPad);
      }
    }
    const l = [], h = /* @__PURE__ */ new Map();
    let u = q.gutter;
    for (const P of i.columns) {
      const _ = sx(e, t, P);
      for (const N of [P.label, ...rn(e, P.global, "label")]) c(P.id, q.padX + n.width(N, xt.column) + (_ ? q.markGap + q.markSize : 0) + q.labelEnd);
      for (const N of [...P.sublabel !== null ? [P.sublabel] : [], ...rn(e, P.global, "sublabel")]) c(P.id, n.width(N, xt.sub) + 2 * q.minPad);
      const A = (r.columns.get(P.id) ?? 0) * tn, R = Math.max(q.barMin, a.get(P.id) ?? 0);
      R > A + 0.01 && h.set(P.id, R - A);
      const G = Math.max(A, R);
      l.push({ id: P.id, global: P.global, x: u, width: G, align: P.align }), u += G;
    }
    const d = [i.def.label, ...rn(e, i.id, "label")], f = rn(e, i.id, "badge"), p = Math.max(0, ...d.map((P) => n.width(P, xt.title))), m = i.def.change !== void 0 || jh(e, i.id), b = Math.max(0, ...f.map((P) => $e(P, n))), g = q.titlePadX + p + (m ? q.markGap + q.markSize : 0) + (b > 0 ? q.badgeGap + b : 0) + q.titleRight, $ = (ft.tablePad + r.title) * tn, x = Math.max(r.width * tn, u + q.right, g), v = q.title + (q.header - xt.column.line) / 2, y = v + xt.column.line, S = q.title + q.header + (r.sub ? q.sub : 0), O = i.rows.map((P, _) => ({ id: P.id, global: P.global, y: S + _ * q.row })), M = S + O.length * q.row + q.bottom;
    o.push({
      id: i.id,
      width: x,
      height: M,
      box: { id: i.id, width: x, height: M, titleNeed: g, sub: r.sub, marked: m, labelY: v, subY: y, rowsTop: S, columns: l, rows: O, estimate: { width: r.width * tn, height: r.height * tn }, over: { columns: h, title: Math.max(0, g - $) } }
    });
  }
  return o;
}
function ix(e, t) {
  const n = e.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, c = 0;
    i.forEach((l, h) => {
      const u = e[l];
      n[l] = { x: a, y: s, width: u.width, height: u.height }, a += u.width + (h < i.length - 1 ? q.gapX : 0), c = Math.max(c, u.height);
    }), o = Math.max(o, a), s += c + (r < t.length - 1 ? q.gapY : 0);
  }), { rects: n, width: o, height: s };
}
class rx {
  constructor(t, n, s) {
    this.model = t, this.estimate = Ih(t, n), this.sized = ox(t, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const n = Rh([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(t) {
    const { lines: n, key: s } = this.choose(t), o = ix(this.sized, n), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const c = o.rects[a];
      i.set(r.id, { ...r.box, x: c.x, y: c.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const is = /* @__PURE__ */ new Map(), ax = 64;
function cx(e) {
  const t = JSON.stringify(e), n = is.get(t);
  if (n) return n;
  const s = ux(e);
  if (is.size >= ax) {
    const o = is.keys().next().value;
    o !== void 0 && is.delete(o);
  }
  return is.set(t, s), s;
}
function lx(e) {
  const t = /* @__PURE__ */ new Set(), n = (s) => t.add(fn(s));
  for (const s of e.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of e.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...t].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function hx(e) {
  const t = new fr(e);
  return Ih(t, nx(t));
}
function ux(e) {
  const t = hx(e), n = lx(e), s = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${kt(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const zn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, dx = ["left", "right"], Lh = Ro([Vt().meta({ maxLength: Y.valueText.hard }), er(), Pn(), kg()]), mr = ro(Vt().min(1), Lh).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), Nh = _e(dx).optional().describe("left (default) or right, for numbers"), Zh = Io.optional().describe("Type or constraint as the code declares it, drawn under the header"), fx = Nt({
  id: ce,
  label: Pe.describe("The real column name"),
  sublabel: Zh,
  align: Nh,
  ...Te
}), px = Nt({
  id: ce,
  cells: mr,
  ...Te
}), mx = Nt({
  id: ce,
  label: Pe.describe("The real table name"),
  hidden: Pn().optional(),
  columns: _t(fx).max(zn.columns.hard).meta({ minItems: 1 }),
  rows: _t(px).max(zn.rows.hard),
  ...Te
}), Dh = ms().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), Fh = {
  note: Te.note,
  ref: _t(Sl).max(Y.refEntries.hard).optional(),
  data: _l.optional()
}, gx = Nt({
  id: ce,
  cells: mr,
  ...Fh,
  change: Dh
}), bx = Nt({
  id: ce,
  label: Pe.describe("The real column name"),
  sublabel: Zh,
  align: Nh,
  ...Fh,
  change: Dh
}), vx = Nt({
  table: de.describe("Id of the table this entry changes"),
  insert: gx.optional().describe("A new row, appended after the last row and marked as added"),
  update: Vt().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: mr.optional().describe('With "update": the new values by column id'),
  delete: Vt().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: bx.optional().describe("A new column, appended after the last column and marked as added"),
  fill: Lh.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Vt().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), yx = {
  tables: _t(mx).min(1).max(zn.tables.hard)
}, wx = {
  apply: _t(vx).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, xx = Co("table", yx, wx);
function rc(e, t, n) {
  const s = e.get(t)?.type;
  return s === void 0 || s === "table" || n.exists.has(t);
}
function Wh(e, t) {
  const n = e.get(t), s = e.createdAt(t);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = e.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function kx(e, t) {
  let n;
  for (const s of t.changes) s.target === e && (n = `${s.kind}:${e}`);
  return n;
}
function ac(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (i, r) => n.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (s.type === "row") return o("insert", t);
  if (s.type === "column") return o("addColumn", t);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Gh(e) {
  return {
    initial: () => Ch(e),
    lasting: (t, n, s, o) => pr(e, t, n.apply, o, s),
    moment: (t, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (t, n) => rc(e, t, n),
    gateReason: (t, n) => rc(e, t, n.lasting) ? void 0 : Wh(e, t),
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
    carries: (t, n, s) => n === "mark" ? kx(t, s.cur.lasting) : void 0
  };
}
function gr(e, t, n, s) {
  const o = fn(n), i = typeof n == "string" ? "" : " as text";
  o.length > Y.valueText.hard ? e.error(t, `The value ${s} is ${String(o.length)} characters long${i}; the limit is ${String(Y.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > Y.valueText.recommended && e.warn(t, `The value ${s} is ${String(o.length)} characters long${i}; up to ${String(Y.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function cc(e, t, n) {
  for (const [s, o] of Object.entries(n)) gr(e, [...t, s], o, `in ${T(s)}`);
}
function lc(e, t, n, s, o, i) {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, i);
}
function $x(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The table id ${T(s.id)} is already used at ${cn(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of e.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${T(s.id)} is already used in this table at ${cn(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of e.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${T(s.id)} is already used in this table at ${cn(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > zn.tables.recommended && n.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(zn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((s, o) => {
    const i = ["tables", o];
    we(n, i, s), s.columns.forEach((l, h) => we(n, [...i, "columns", h], l));
    const r = e.tables.get(s.id), a = r?.index === o ? r : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, h) => {
      const u = [...i, "rows", h];
      we(n, u, l);
      for (const [d, f] of Object.entries(l.cells)) {
        const p = [...u, "cells", d];
        if (gr(n, p, f, `in ${T(d)}`), c.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${T(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${T(d)} in ${T(s.id)}.`, re(d, c) ?? `Columns of ${T(s.id)}: ${kt(c)}.`);
      }
    }), a && Mx(n, i, a);
  });
}
function Mx(e, t, n) {
  const s = n.rows.some((i) => i.insertedAt >= 0), o = n.columns.some((i) => i.addedAt >= 0);
  lc(e, [...t, "rows"], n.rows.length, zn.rows, `rows in ${T(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), lc(e, [...t, "columns"], n.columns.length, zn.columns, `columns in ${T(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function Sx(e, t) {
  return {
    error: (n, s, o) => e.error([...t, ...n], s, o),
    warn: (n, s, o) => e.warn([...t, ...n], s, o)
  };
}
function _x(e, t, n, s, o, i) {
  const r = ["steps", n];
  pr(e, s.lasting, t.apply, n, null, Sx(i, r)), (t.apply ?? []).forEach((a, c) => {
    const l = [...r, "apply", c];
    a.insert && (we(i, [...l, "insert"], a.insert), cc(i, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && we(i, [...l, "addColumn"], a.addColumn), a.cells && cc(i, [...l, "cells"], a.cells), a.fill !== void 0 && gr(i, [...l, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(t[a] ?? {})) {
      const l = e.get(c);
      if (!l || l.type === "table" || o.lasting.exists.has(c)) continue;
      const h = e.createdAt(c);
      i.error([...r, a, c], `${T(c)} does not exist at this step: ${Wh(e, c)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(t.mark ?? {})) {
    const l = e.get(a);
    if (!l || c === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && h?.deleted.has(l.row) && i.error([...r, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && h?.removed.has(l.column) && i.error([...r, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function Ex(e, t) {
  e.tables.forEach((n, s) => {
    n.columns.length === 0 && t.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", s, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", s, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function Ox(e, t, n) {
  const s = n.sink;
  Ex(e, s);
  const o = new fr(t);
  if ($x(o, t, s), Wt(s, ["title"], t.title, Y.sceneTitle, "The title"), Wt(s, ["summary"], t.summary, Y.summary, "The summary"), No(s, t.steps.length, n.inDeck), s.errors.length > 0) return;
  const i = new bn(o.index, t.steps, Gh(o)), r = i.refs(s);
  t.steps.forEach((a, c) => {
    r.checkCommon(c, a), _x(o, a, c, i.state(c - 1), i.state(c), s);
  });
}
function $o(e, t) {
  const n = e.lasting.tables.get(t.table)?.values;
  return n?.has(t.id) ? n.get(t.id) : void 0;
}
function Mo(e, t) {
  const n = e.lasting.tables.get(t.table);
  return t.row !== null && n?.deleted.has(t.row) === !0 || t.column !== null && n?.removed.has(t.column) === !0;
}
function So(e, t) {
  if (Mo(e, t)) return "removed";
  const n = e.objects.get(t.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = t.containers;
  return e.objects.get(s ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function Ks(e) {
  return e === "removed" ? 1 : 0;
}
function zx(e, t, n, s, o, i) {
  if (!t) return 0;
  if (e) return 1;
  const r = oe(n === void 0 ? void 0 : s.byId.get(n), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : ye(r);
}
function Tx(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), c = t.state(n), l = (m) => oe(m === void 0 ? void 0 : o.byId.get(m), r), h = t.objectFrames(n, r, o, i, (m) => l(ac(e, m, c.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = _n(r, i);
  for (const m of e.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const R = a.lasting.exists.has(m.id), G = c.lasting.exists.has(m.id);
      (m.type === "row" ? u : d).set(m.id, zx(R, G, ac(e, m.id, c.lasting), o, r, i));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const b = $o(c, m), g = c.moment.updates.get(m.id), $ = [];
    let x = 1;
    if (g) {
      const R = l(`update:${m.id}`);
      if (g.previous) {
        const G = mt(2 * R), N = mt(2 * R - 1);
        x = N, i === "reduced" ? (G < 1 && $.push({ value: g.previous.value, beside: b, place: 0, opacity: 1 - G, struck: 0, leaving: !1 }), N > 0 && $.push({ value: g.previous.value, beside: b, place: 1, opacity: N, struck: 1, leaving: !1 })) : $.push({ value: g.previous.value, beside: b, place: ye(G), opacity: 1, struck: G, leaving: !1 });
      } else
        x = R;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && $.unshift({ value: v.previous.value, beside: $o(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const y = h.get(m.id), S = Mo(a, m), O = Mo(c, m), M = So(a, m), P = So(c, m);
    let _ = 1;
    if (S !== O) {
      const [R, G] = m.containers;
      _ = l(c.lasting.changes.some((N) => N.kind === "delete" && N.target === R) ? `delete:${R ?? ""}` : `removeColumn:${G ?? ""}`);
    } else if (M !== P) {
      const R = h.get(m.id)?.mark, G = h.get(m.containers[0] ?? "")?.mark, N = h.get(m.containers[1] ?? "")?.mark;
      _ = R && R.from !== R.to ? R.p : G && G.from !== G.to ? G.p : N && N.from !== N.to ? N.p : 1;
    }
    const A = Rt(S ? 1 : 0, O ? 1 : 0, S !== O ? _ : 1);
    f.set(m.id, {
      id: m.id,
      value: b,
      valueIn: x,
      olds: $,
      struck: M === P ? Ks(P) : Rt(Ks(M), Ks(P), _),
      own: y?.mark ?? me(null, null, 1),
      ownShare: 1 - A
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: i === "full" && c.pulse.length > 0,
    step: n,
    t: r,
    motion: i,
    objects: h,
    rows: u,
    columns: d,
    cells: f
  };
}
function hc(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), c = i ? _n(s, o) : 0, l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of e.index.objects.values()) {
    const f = r.lasting.exists.has(d.id);
    if (d.type === "row" ? l.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(d.id), m = r.objects.get(d.id)?.mark ?? null, b = Mo(r, d);
    u.set(d.id, {
      id: d.id,
      value: $o(r, d),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, beside: $o(r, d), place: 1, opacity: c, struck: 1, leaving: !0 }] : [],
      struck: Ks(So(r, d)),
      own: me(m, m, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: l, columns: h, cells: u };
}
function Hh(e, t) {
  return e.rows.filter((n) => t.lasting.exists.has(n.global));
}
function Bh(e, t) {
  return e.columns.filter((n) => t.lasting.exists.has(n.global));
}
function Px(e, t, n) {
  return Hh(e, t).findIndex((s) => s.id === n) + 1;
}
function Ax(e, t, n) {
  const s = e.get(t);
  if (!s) return t;
  const o = n.objects.get(t)?.label ?? null;
  if (s.type === "table" || s.type === "column") return o ?? t;
  const i = e.tables.get(s.table), r = n.objects.get(s.table)?.label ?? s.table;
  if (!i || s.row === null) return t;
  const a = `${r} row ${String(Px(i, n, s.row))}`;
  if (s.type === "row") return a;
  const c = n.objects.get(`${s.table}.${s.column ?? ""}`)?.label ?? s.column ?? "";
  return `${a}, ${c}`;
}
function br(e, t) {
  const n = e.tables.get(t.table), s = t.type === "table" ? n?.def : t.type === "column" ? n?.columnById.get(t.column ?? "")?.def : t.type === "row" ? n?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Uh(e, t, n) {
  const s = e.lasting.tables.get(t)?.values;
  return s?.has(n) ? { value: s.get(n) } : null;
}
function Rx(e, t, n, s) {
  const o = e.tables.get(t.id);
  if (!o) return;
  const i = Bh(o, s), r = Hh(o, s), a = s.lasting.tables.get(o.id), c = [
    ...i.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) })),
    ...r.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) }))
  ], l = [`It has ${kn(i.length, "column")} and ${kn(r.length, "row")} at this step.`];
  i.length > 0 && l.push(`Columns: ${i.map((d) => n.label(d.global)).join(", ")}.`);
  const h = r.filter((d) => a?.deleted.has(d.id)).length, u = i.filter((d) => a?.removed.has(d.id)).length;
  return h > 0 && l.push(`${kn(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), u > 0 && l.push(`${kn(u, "column")} of them ${u === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...br(e, t), told: ["contains"], relations: c, sentences: l };
}
function Ix(e, t, n) {
  const s = t.table;
  return {
    type: "column",
    noun: "Column",
    ...br(e, t),
    where: [`in table ${T(n.label(s))}`],
    told: ["column-of"],
    relations: n.drawn.has(s) ? [{ role: "column-of", id: s, label: n.label(s) }] : []
  };
}
function Cx(e, t, n, s) {
  const o = e.tables.get(t.table);
  if (!o || t.row === null) return;
  const i = {}, r = [];
  for (const c of Bh(o, s)) {
    const l = Uh(s, o.id, an(o.id, t.row, c.id));
    l && (i[c.id] = l.value, r.push(`${n.label(c.global)} = ${fn(l.value)}`));
  }
  const a = r.length > 0 ? [`Cells: ${r.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...br(e, t),
    extra: { cells: i },
    where: [`in table ${T(n.label(t.table))}`],
    told: ["row-of"],
    relations: n.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: n.label(t.table) }] : [],
    sentences: a
  };
}
function jx(e, t, n) {
  const [s, o] = e.containers;
  if (s === void 0 || o === void 0) return;
  const i = Uh(n, e.table, e.id), r = n.moment.updates.get(e.id), a = {};
  i && (a.value = i.value);
  const c = [i ? `Value: ${fn(i.value)}.` : "It is empty: the row has no value in this column."];
  r?.previous ? (a.previous = r.previous.value, c.push(`Updated at this step from ${fn(r.previous.value)}; the old value is drawn struck through next to the new one.`)) : r && c.push("It got its first value at this step.");
  const l = [];
  return t.drawn.has(s) && l.push({ role: "cell-of", id: s, label: t.label(s) }), t.drawn.has(o) && l.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${T(t.label(s))} and column ${T(t.label(o))} of table ${T(t.label(e.table))}`],
    told: ["cell-of"],
    mark: So(n, e),
    relations: l,
    sentences: c
  };
}
function Lx(e, t) {
  const n = [];
  for (const s of e.tables.values())
    if (t.has(s.id)) {
      n.push(s.id);
      for (const o of s.columns) t.has(o.global) && n.push(o.global);
      for (const o of s.rows) t.has(o.global) && n.push(o.global);
    }
  return n;
}
function Nx(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => Lx(t, n),
    label: (n, s) => Ax(t, n, s),
    facts: (n, s) => {
      const o = t.get(n), i = s.state;
      switch (o?.type) {
        case "table":
          return Rx(t, o, s, i);
        case "column":
          return Ix(t, o, s);
        case "row":
          return Cx(t, o, s, i);
        case "cell":
          return jx(o, s, i);
        default:
          return;
      }
    }
  };
}
const Qe = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, Zx = 6, oi = bt.textAnchorRoom, Zs = 8;
function Fo(e, t) {
  return new ke(e, t, He, (n, s) => ({ element: dn(n, s), dots: [] }));
}
function _o(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(e * 100)}%, var(--rv-text))` : null;
}
function Wo(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class uc {
  constructor(t, n, s) {
    this.env = s, this.root = E(t, "g", {}, n), this.text = E(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = E(t, "line", { class: "rv-strike" }, this.root);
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
      V(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = fn(t), this.text.textContent = this.shown, I(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Li(t))), I(this.text, "x", n), I(this.text, "y", s + ys(Li(t).size)), I(this.text, "text-anchor", o), I(this.text, "style", t === null || _o(r) === null ? null : `fill: ${_o(r) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    I(this.strike, "x1", a - 1), I(this.strike, "x2", a + this.width + 1), I(this.strike, "y1", s + 0.5), I(this.strike, "y2", s + 0.5), V(this.strike, this.width > 0 ? r : 0), V(this.root, i);
  }
}
class Dx {
  constructor(t, n, s, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = E(t, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = E(t, "g", {}, s), this.rings = new Ue(t, this.ringRoot);
    const c = Ot(i, -2), l = qt(c.x, c.y, c.width, c.height, Qe.radius);
    this.outlines = [0, 1].map(() => ({ el: E(t, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = E(t, "g", {}, this.root), this.value = new uc(t, this.root, a), this.glyph = Fo(t, this.root);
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
    return [this.glyph.cover(ie.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t && n ? t.visible * Me(t) : 0;
    if (this.shown = s, V(this.root, s), V(this.ringRoot, s), !t || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(n.value, r, i, o, n.valueIn, n.struck);
    const a = (d) => d === void 0 ? 0 : fs(d, this.env.measure), c = (d, f) => o === "end" ? [d - f, d] : [d, d + f], l = n.olds.map((d) => ({ piece: d, at: Rt(r, this.sideX(a(d.beside)), d.place), width: ko(d.value, this.env.measure) })), h = [
      { extent: c(r, n.value === void 0 ? 0 : ko(n.value, this.env.measure)), opacity: n.valueIn },
      ...l.filter((d) => !d.piece.leaving).map((d) => ({ extent: c(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < l.length; ) this.olds.push(new uc(this.doc, this.oldLayer, this.env));
    this.olds.forEach((d, f) => {
      const p = l[f];
      if (!p) {
        d.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      let m = p.piece.opacity;
      if (p.piece.leaving) {
        const b = c(p.at, p.width);
        for (const g of h) {
          if (g.opacity <= 0 || g.extent[1] <= g.extent[0]) continue;
          const $ = Math.max(b[0] - g.extent[1], g.extent[0] - b[1], 0);
          m *= Math.max(0, 1 - Qe.giveWay * g.opacity * (1 - Math.min(1, $ / q.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, i, o, m, Math.max(p.piece.struck, n.struck));
    }), Lt(n.own).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, I(m.el, "class", Wo("rv-table-cellmark", d))), V(m.el, d === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Qe.inset, y: this.rect.y + this.rect.height - Qe.inset, scale: Qe.glyphScale }, 0), V(this.glyph.group, n.ownShare);
    const u = Ot(this.rect, -2);
    this.rings.draw(t.pulses, (d) => ({ d: qt(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, Qe.radius + d) }));
  }
}
class Fx {
  constructor(t, n, s, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = E(t, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = E(t, "g", {}, s), this.rings = new Ue(t, this.ringRoot);
    const a = i.x + q.gutter / 2, c = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: E(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + q.row - 1 }, this.root), mark: void 0 })), this.glyph = Fo(t, this.root);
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
    return [this.glyph.cover(ie.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t ? t.visible * Me(t) : 0;
    if (this.shown = s, V(this.root, s), V(this.ringRoot, s), !t || s <= 0) return;
    Lt(t.mark).forEach(([i, r], a) => {
      const c = this.bars[a];
      c && (c.mark !== i && (c.mark = i, I(c.el, "class", Wo("rv-table-bar", i))), V(c.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + q.gutter / 2, y: this.table.y + this.box.y + q.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(t.pulses, (i) => ({ d: qt(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class Wx {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = E(t, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = E(t, "g", {}, s), this.rings = new Ue(t, this.ringRoot);
    const c = i.y + q.title + q.barTop, l = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: E(t, "line", { class: "rv-table-bar", x1: l, x2: h, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = Fo(t, this.root), this.labels = [0, 1].map(() => new te(t, this.root, "rv-table-col", xt.column, a.measure)), this.subs = [0, 1].map(() => new te(t, this.root, "rv-table-sub rv-mono", xt.sub, a.measure));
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
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + xt.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - q.padX : this.table.x + this.box.x + q.padX;
  }
  rect(t) {
    return { x: this.table.x + this.box.x, y: this.table.y + q.title, width: this.box.width, height: t - (this.table.y + q.title) };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(ie.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t ? t.visible * Me(t) : 0;
    if (this.shown = s, V(this.root, s), V(this.ringRoot, s), !t || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", i = ae(t.mark, "removed");
    Lt(t.label).forEach(([a, c], l) => {
      const h = this.labels[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: xt.column.line }), h.opacity(c), h.strike(i), h.fill(_o(i)), l === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), Lt(t.sublabel).forEach(([a, c], l) => {
      const h = this.subs[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: xt.sub.line }), h.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), Lt(t.mark).forEach(([a, c], l) => {
      const h = this.bars[l];
      h && (h.mark !== a && (h.mark = a, I(h.el, "class", Wo("rv-table-bar", a))), V(h.el, a === null ? 0 : c));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: q.markScale }, 0);
    const r = this.rect(n);
    this.rings.draw(t.pulses, (a) => ({ d: qt(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class Gx {
  constructor(t, n, s, o, i) {
    this.id = s, this.box = o, this.back = E(t, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Ue(t, E(t, "g", {}, this.back)), this.fill = E(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = E(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = E(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = E(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => E(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = E(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: E(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new te(t, this.front, "rv-table-title", xt.title, i.measure)), this.glyph = Fo(t, this.front), this.badge = new Yn(t, this.front, i);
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
    return [this.glyph.cover(ie.mark, 0, 0, this.shown), this.badge.cover(0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n, s, o) {
    const i = t ? t.visible * Me(t) : 0;
    if (this.shown = i, V(this.back, i), V(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, c = q.radius, l = qt(r, a, n, s, c);
    I(this.fill, "d", l);
    const h = q.title;
    I(this.titleBar, "d", `M${k(r + c)} ${k(a)}H${k(r + n - c)}A${c} ${c} 0 0 1 ${k(r + n)} ${k(a + c)}V${k(a + h)}H${k(r)}V${k(a + c)}A${c} ${c} 0 0 1 ${k(r + c)} ${k(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      I(d, "x1", r), I(d, "x2", r + n), I(d, "y1", f), I(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (I(d, "x1", r + 1), I(d, "x2", r + n - 1), I(d, "y1", a + p.y), I(d, "y2", a + p.y), V(d, o[f + 1] ?? 0));
    }), Lt(t.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, I(m.el, "class", Wo("rv-outline", d))), I(m.el, "d", l), V(m.el, f));
    });
    const u = ae(t.mark, "removed");
    Lt(t.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: r + q.titlePadX, y: a + (h - xt.title.line) / 2, anchor: "start", width: 1e5, line: xt.title.line }), m.opacity(f), m.strike(u), m.fill(_o(u)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + q.titlePadX + this.titleWidth + q.markGap + q.markSize / 2, y: a + h / 2, scale: q.markScale }, 0), this.badge.draw(t.badge, { x: r + n - q.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (d) => ({ d: qt(r - d, a - d, n + 2 * d, s + 2 * d, c + d) }));
  }
}
function ii(e, t, n) {
  let s = q.gutter;
  for (const r of e.columns) s += r.width * n(r.global);
  s += q.right;
  const o = e.rows.map((r) => t(r.global)), i = e.rowsTop + o.reduce((r, a) => r + a * q.row, 0) + q.bottom;
  return { width: Math.max(e.titleNeed, s), height: i, shares: o };
}
class Hx {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.sizes = new rx(t.model, t.states.map((i) => i.lasting), n.measure), this.layout = this.sizes.layout(ic(n.aspect)), this.element = E(s, "g", { class: "rv-scene rv-table-scene" });
    const o = E(s, "defs", {}, this.element);
    this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const c = new Gx(s, this.content, i, r, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, h = E(s, "clipPath", { id: l }, o), u = E(s, "path", {}, h), d = E(s, "g", { "clip-path": `url(#${l})` }, this.content), f = E(s, "g", {}, d), p = E(s, "g", {}, d), m = E(s, "g", {}, d), b = E(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const g = [];
      for (const $ of r.rows)
        for (const x of r.columns)
          g.push(new Dx(s, f, b, `${$.global}.${x.id}`, { x: r.x + x.x, y: r.y + $.y, width: x.width, height: q.row }, x.align, n));
      this.parts.set(i, {
        box: r,
        frame: c,
        clip: u,
        columns: r.columns.map(($) => new Wx(s, m, b, $.global, r, $, n)),
        rows: r.rows.map(($) => new Fx(s, p, b, $.global, r, $)),
        cells: g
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
    return this.sizes.choose(ic(t)).key === this.layout.key;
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
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Ot(xe(s), Zx), scale: 1 };
  }
  extentAt(t, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return ii(t, s, s);
  }
  titleWidthOf(t, n) {
    const s = n.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(s, xt.title);
  }
  columnLabelRect(t, n, s, o) {
    const i = s.objects.get(t.id), r = o ? i?.sublabel ?? null : i?.label ?? null;
    if (r === null) return null;
    const a = this.env.measure.width(r, o ? xt.sub : xt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? xt.sub.line : xt.column.line };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const i = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + q.titlePadX - oi, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * oi, height: q.title - 8 };
    if (s.type === "column") {
      const r = o.columns.find((c) => c.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? Ot(a, oi) : this.partRect(t);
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
    const s = this.state(t), o = [], i = [], r = (c, l) => o.push({ x: c - Zs, y: l - Zs, width: 2 * Zs, height: 2 * Zs });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const h = l.box, u = this.extentAt(h, s), d = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (o.push({ x: h.x + q.titlePadX - 2, y: h.y + 6, width: f + 4, height: q.title - 12 }), d?.mark && r(h.x + q.titlePadX + f + q.markGap + q.markSize / 2, h.y + q.title / 2), d?.badge) {
        const x = $e(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - q.badgeInset + 8 - x, y: h.y + q.title / 2 - 10, width: x, height: 20 });
      }
      const p = h.x, m = h.y, b = p + u.width, g = m + u.height;
      i.push([
        { x: p, y: m },
        { x: b, y: m },
        { x: b, y: g },
        { x: p, y: g },
        { x: p, y: m }
      ]);
      const $ = [m + q.title, m + h.rowsTop, ...h.rows.filter((x) => s.lasting.exists.has(x.global)).map((x) => m + x.y + q.row)];
      for (const x of $) x < g && i.push([{ x: p, y: x }, { x: b, y: x }]);
      for (const x of h.columns) s.lasting.exists.has(x.global) && i.push([{ x: p + x.x + x.width, y: m + q.title }, { x: p + x.x + x.width, y: g }]);
      for (const x of l.columns) {
        if (!s.drawn.has(x.id)) continue;
        for (const y of [!1, !0]) {
          const S = this.columnLabelRect(x, h, s, y);
          S && o.push(Ot(S, 2));
        }
        const v = this.columnLabelRect(x, h, s, !1);
        if (s.objects.get(x.id)?.mark) {
          const y = x.glyphAt(v?.width ?? 0);
          r(y.x, y.y);
        }
      }
      for (const x of l.rows)
        s.drawn.has(x.id) && s.objects.get(x.id)?.mark && r(h.x + q.gutter / 2, h.y + x.box.y + q.row / 2);
      for (const x of l.cells) {
        if (!s.drawn.has(x.id)) continue;
        const v = s.lasting.tables.get(c)?.values, y = v?.has(x.id) ? v.get(x.id) : void 0, S = y === void 0 ? 0 : fs(y, this.env.measure), O = s.moment.updates.get(x.id), M = O?.previous ? ko(O.previous.value, this.env.measure) : 0, P = S + (M > 0 ? M + (S > 0 ? q.oldGap : 0) : 0);
        if (P > 0) {
          const _ = x.align === "right" ? x.alignedX() - P : x.alignedX();
          o.push({ x: _ - 2, y: x.rect.y + x.rect.height / 2 - xt.value.line / 2, width: P + 4, height: xt.value.line });
        }
        s.objects.get(x.id)?.mark && r(x.rect.x + Qe.inset, x.rect.y + x.rect.height - Qe.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, n) {
    for (const [s, o] of this.parts) {
      const i = o.box, r = ii(i, (c) => t.rows.get(c) ?? 0, (c) => t.columns.get(c) ?? 0);
      o.frame.draw(t.objects.get(s), r.width, r.height, r.shares), I(o.clip, "d", qt(i.x, i.y, r.width, r.height, q.radius));
      const a = i.y + r.height - q.bottom;
      for (const c of o.columns) c.draw(t.objects.get(c.id), a);
      for (const c of o.rows) c.draw(t.objects.get(c.id), r.width);
      for (const c of o.cells) c.draw(t.objects.get(c.id), t.cells.get(c.id));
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
      const a = r.box, c = s ? ii(a, (u) => s.rows.get(u) ?? 0, (u) => s.columns.get(u) ?? 0) : this.extentAt(a, n);
      o.push({ id: i, form: "body", rect: { x: a.x, y: a.y, width: c.width, height: c.height }, radius: q.radius });
      const l = a.y + q.title, h = a.y + c.height - q.bottom;
      for (const u of a.columns) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x + u.x, y: l, width: u.width, height: Math.max(0, h - l) } });
      for (const u of a.rows) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x, y: a.y + u.y, width: c.width, height: q.row } });
      for (const u of a.rows)
        for (const d of a.columns) {
          const f = an(i, u.id, d.id);
          n.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + d.x, y: a.y + u.y, width: d.width, height: q.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class Bx {
  constructor(t) {
    this.scene = t, this.model = new fr(t), this.machine = new bn(this.model.index, t.steps, Gh(this.model)), this.selection = Nx(this);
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
    return t < 0 ? hc(this.model, this.machine, -1, 0, o, !1) : Tx(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return hc(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Hx(this, t);
  }
}
function Tn(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Ux(e) {
  return Tn({ ...e, align: e.align ?? "left" });
}
function Vx(e) {
  const { change: t, ...n } = e;
  return Tn({ ...n, align: e.align ?? "left" });
}
function qx(e) {
  const { columns: t, rows: n, ...s } = e;
  return { ...Tn({ ...s }), columns: t.map(Ux), rows: n.map((o) => Tn({ ...o, cells: { ...o.cells } })) };
}
function Xx(e) {
  const { addColumn: t, insert: n, cells: s, ...o } = e, i = Tn({ ...o });
  if (n) {
    const { change: r, ...a } = n;
    i.insert = Tn({ ...a, cells: { ...a.cells } });
  }
  return s && (i.cells = { ...s }), t && (i.addColumn = Vx(t)), i;
}
function Yx(e) {
  const { apply: t, ...n } = e, s = Tn({ ...n });
  return t && (s.apply = t.map(Xx)), s;
}
function Kx(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(qx),
    steps: e.steps.map(Yx)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const Jx = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(xt.title.size)}px; font-weight: ${String(xt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(xt.column.size)}px; font-weight: ${String(xt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(xt.sub.size)}px; font-weight: ${String(xt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(xt.value.size)}px; font-weight: ${String(xt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Qx = Lo({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: xx,
  css: Jx,
  normalise: Kx,
  check: (e, t, n) => {
    Ox(e, t, n);
  },
  size: (e) => cx(e),
  engine: (e) => new Bx(e)
}), t1 = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Wy,
  pipeline: B0,
  sequence: Vw,
  table: Qx
}, Symbol.toStringTag, { value: "Module" })), Eo = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function dc(e) {
  const t = Eo.indexOf(e);
  return t < 0 ? Eo.length : t;
}
const xs = new Map(
  Object.values(t1).sort((e, t) => dc(e.name) - dc(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), Cn = "http://www.w3.org/2000/svg";
class e1 {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Fi();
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
    return { common: { titles: t, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: me(this.scene.title, this.scene.title, 1) };
  }
  frame(t, n, s, o) {
    if (t < 0) return this.base([]);
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = _n(n, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const c = this.scene.steps[t]?.title, l = oe(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && i.push({ key: `title:${String(t)}`, step: t, text: c, opacity: l }), this.base(i);
  }
  leaving(t, n, s) {
    const o = this.scene.steps[t]?.title, i = _n(n, s);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new n1(this.scene, t);
  }
}
const jn = { x: 0, y: 0, width: 420, height: 160 };
class n1 {
  element;
  world;
  content;
  constructor(t, n) {
    const s = n.document;
    this.element = s.createElementNS(Cn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Cn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Cn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(Cn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(jn.width)), o.setAttribute("height", String(jn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = s.createElementNS(Cn, "text");
    i.setAttribute("x", String(jn.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = s.createElementNS(Cn, "text");
    r.setAttribute("x", String(jn.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
  }
  bounds() {
    return { rect: { ...jn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...jn }], lines: [] };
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
const s1 = { drawn: xs, named: Eo };
function Vh(e) {
  return hb(e, s1);
}
function o1(e) {
  const t = xs.get(e.template);
  return t ? t.engine(e) : new e1(e);
}
function vr(e) {
  return new ub(e, o1);
}
function qh(e) {
  const t = Vh(e);
  if (!t.ok) throw new Di(t.issues, t.warnings);
  return vr(t.value);
}
function ok(e) {
  const t = qh(e);
  return t.flat.map((n) => t.stepInfo(n.index));
}
const i1 = `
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
  font-family: ${$i};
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
.rv-root text { font-family: ${$i}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Zl}; }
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
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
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
function r1(e) {
  return i1.replace(/PREFIX/g, e);
}
const Xh = {
  maxScale: lt.maxScale,
  pad: lt.pad
};
function Yh(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function Dn(e, t) {
  const n = e.rect, s = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = s / Math.max(1, n.width), r = o / Math.max(1, n.height), a = Xh.maxScale / Math.max(1e-6, e.scale), c = Math.max(1e-4, Math.min(i, r, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Kh(e, t, n, s) {
  if (n <= 0) return e;
  if (n >= 1) return t;
  const o = Yh(s), i = Math.exp(Math.log(e.zoom) * (1 - n) + Math.log(t.zoom) * n), r = t.zoom / e.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * n, cy: e.cy + (t.cy - e.cy) * n, zoom: i };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - r), c = o.y + t.zoom * (e.cy - t.cy) / (1 - r), l = (a - o.x) / e.zoom + e.cx, h = (c - o.y) / e.zoom + e.cy;
  return { cx: l - (a - o.x) / i, cy: h - (c - o.y) / i, zoom: i };
}
function Fn(e, t) {
  const n = Yh(t);
  return { x: n.x - e.cx * e.zoom, y: n.y - e.cy * e.zoom, scale: e.zoom };
}
function xn(e, t, n, s) {
  const o = Fn(e, t);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const jt = {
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
class a1 {
  constructor(t, n, s) {
    this.doc = t, this.measure = s, this.root = E(t, "g", { class: "rv-hud" }, n), this.noteLayer = E(t, "g", {}, this.root), this.titleLayer = E(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, n) {
    const s = /* @__PURE__ */ new Set(), o = th(n);
    for (const i of t) {
      s.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = E(this.doc, "g", {}, this.titleLayer), c = E(this.doc, "rect", { class: "rv-title-rule", x: bt.titleX, y: bt.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: c, text: new te(this.doc, a, "rv-title-text", C.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: bt.titleX + 13, y: bt.titleY, anchor: "start", width: o, line: C.title.line }), I(r.rule, "height", Math.max(1, r.text.lineCount()) * C.title.line - 4), V(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      s.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, n = bt.noteMax) {
    const s = ee(t, C.callout, n, this.measure);
    let o = 0;
    for (const i of s) o = Math.max(o, this.measure.width(i, C.callout));
    return { width: Math.ceil(o) + 2 * bt.notePadX, height: s.length * C.callout.line + 2 * bt.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, n, s, o, i, r = [], a) {
    const c = jt.bigShare * i.width * i.height, l = r.filter((d) => d.width * d.height <= c);
    let h = null;
    return (a ? [bt.noteMax] : [bt.noteMax, ...jt.narrower.filter((d) => d < bt.noteMax)]).forEach((d, f) => {
      if (h && h.score < jt.cover) return;
      const p = this.placeWrapped(t, d, n, s, o, i, l, a), m = p.score + f * jt.narrowCost;
      (!h || m < h.score) && (h = { score: m, placement: p.placement });
    }), h?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: bt.noteMax };
  }
  placeWrapped(t, n, s, o, i, r, a, c) {
    const l = c ?? this.noteSize(t, n), h = l.width, u = l.height, d = s.x + s.width / 2, f = s.y + s.height / 2, p = (O) => Math.max(r.x, Math.min(r.x + r.width - h, O)), m = (O) => Math.max(r.y, Math.min(r.y + r.height - u, O)), b = [];
    for (const O of jt.rings) {
      const M = bt.noteGap + O;
      for (const P of jt.angles) {
        const _ = Math.cos(P * Math.PI / 180), A = -Math.sin(P * Math.PI / 180), R = Math.min(
          Math.abs(_) > 1e-6 ? (s.width / 2 + M + h / 2) / Math.abs(_) : 1 / 0,
          Math.abs(A) > 1e-6 ? (s.height / 2 + M + u / 2) / Math.abs(A) : 1 / 0
        );
        b.push([p(d + _ * R - h / 2), m(f + A * R - u / 2)]);
      }
    }
    const g = Math.min(jt.grid, Math.max(jt.gridMin, Math.round(Math.min(r.width, r.height) / jt.gridCells)));
    for (let O = r.y; O <= r.y + r.height - u; O += g)
      for (let M = r.x; M <= r.x + r.width - h; M += g) b.push([M, O]);
    const $ = (O) => Rn(O, s) >= 0.5 * Math.min(O.width * O.height, s.width * s.height), x = o.rects.filter((O) => !$(O)), v = [];
    for (const O of o.lines)
      for (let M = 0; M + 1 < O.length; M++) {
        const P = O[M], _ = O[M + 1];
        v.push([P.x, P.y, _.x, _.y]);
      }
    let y = b[0] ?? [d, f], S = 1 / 0;
    return b.forEach(([O, M], P) => {
      const _ = { x: O, y: M, width: h, height: u }, A = Math.max(O, Math.min(d, O + h)), R = Math.max(M, Math.min(f, M + u)), G = Math.max(s.x, Math.min(A, s.x + s.width)), N = Math.max(s.y, Math.min(R, s.y + s.height));
      let et = P * jt.order + Math.hypot(A - G, R - N) * jt.length;
      Rn(_, s) > 0 && (et += jt.forbid);
      for (const ot of a) (Rn(_, ot) > 0 || Rn(ot, s) === 0 && Qn(A, R, G, N, ot)) && (et += jt.forbid);
      for (const ot of i) {
        if (et >= S) return;
        Rn(_, ot.bubble) > 0 && (et += jt.forbid), Qn(A, R, G, N, ot.bubble) && (et += jt.forbid);
        const [nt, dt, X, K] = ot.leader;
        Qn(nt, dt, X, K, _) && (et += jt.forbid);
      }
      let st = 0, at = 0;
      for (const ot of x) {
        if (et >= S) return;
        const nt = Rn(_, ot);
        nt > 0 && (st += nt, at++), Qn(A, R, G, N, ot) && (et += jt.leaderText);
      }
      st > 0 && (et += jt.cover + at * jt.object + st * jt.area);
      for (const [ot, nt, dt, X] of v) {
        if (et >= S) return;
        Qn(ot, nt, dt, X, _) && (et += jt.line);
      }
      et < S && (S = et, y = [O, M]);
    }), { score: S, placement: { dx: y[0] - d, dy: y[1] - f, width: h, height: u, wrap: n } };
  }
  leader(t, n) {
    const s = t.x + t.width / 2, o = t.y + t.height / 2, i = s + n.dx, r = o + n.dy, a = Math.max(i, Math.min(s, i + n.width)), c = Math.max(r, Math.min(o, r + n.height)), l = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(c, t.y + t.height));
    return [a, c, l, h];
  }
  drawNote(t, n, s) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = E(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [$, x] of this.notes) fc($, t.key) > 0 && (p === null || fc($, this.keyOf(p)) < 0) && (p = x.root);
      this.noteLayer.insertBefore(f, p);
      const m = E(this.doc, "line", { class: "rv-note-leader" }, f), b = E(this.doc, "circle", { class: "rv-note-dot", r: bt.noteDot }, f), g = E(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: g, leader: m, dot: b, text: new te(this.doc, f, "rv-note-text", C.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = n.x + n.width / 2, r = n.y + n.height / 2, a = i + s.dx, c = r + s.dy;
    I(o.box, "x", a), I(o.box, "y", c), I(o.box, "width", s.width), I(o.box, "height", s.height), o.text.set(t.text, { x: a + bt.notePadX, y: c + bt.notePadY, anchor: "start", width: s.wrap + 1, line: C.callout.line });
    const l = Math.max(a, Math.min(i, a + s.width)), h = Math.max(c, Math.min(r, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return I(o.leader, "x1", l), I(o.leader, "y1", h), I(o.leader, "x2", u), I(o.leader, "y2", d), I(o.dot, "cx", u), I(o.dot, "cy", d), V(o.root, t.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function fc(e, t) {
  const n = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const i = n[o], r = s[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
  }
  return 0;
}
const vt = {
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
}, ne = 1e5, c1 = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(vt.pointWidth)}; }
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
`, l1 = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function We(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function pc(e, t) {
  if (e.form !== "line") return We(e.rect, t);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of e.points) r(t(a));
  for (const a of e.areas) {
    const c = We(a, t);
    r(c), r({ x: c.x + c.width, y: c.y + c.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, i - s) };
}
function Js(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function h1(e) {
  return e.map((t, n) => `${n === 0 ? "M" : "L"}${k(t.x)} ${k(t.y)}`).join("");
}
function mc(e, t) {
  const n = Math.min(t, e.width / 3, e.height / 3), s = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  return [
    `M${k(s)} ${k(o + n)}V${k(o)}H${k(s + n)}`,
    `M${k(i - n)} ${k(o)}H${k(i)}V${k(o + n)}`,
    `M${k(i)} ${k(r - n)}V${k(r)}H${k(i - n)}`,
    `M${k(s + n)} ${k(r)}H${k(s)}V${k(r - n)}`
  ].join("");
}
function gc(e, t, n) {
  const s = t.x - e.x, o = t.y - e.y, i = Math.hypot(s, o) || 1, r = -o / i, a = s / i;
  return `M${k(e.x + r * n)} ${k(e.y + a * n)}L${k(e.x - r * n)} ${k(e.y - a * n)}`;
}
function u1(e) {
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
const d1 = {
  point: { offset: vt.point, width: vt.width.point, dotted: !1 },
  focus: { offset: vt.focus, width: vt.width.focus, dotted: !0 },
  hover: { offset: vt.select, width: vt.width.hover, dotted: !1 },
  select: { offset: vt.select, width: vt.width.select, dotted: !1 }
};
function f1(e, t, n) {
  const s = Math.max(1e-6, n);
  return { outer: (2 * e + t) / s, inner: Math.max(0, 2 * e - t) / s };
}
class p1 {
  root;
  line;
  cut;
  constructor(t, n, s, o, i) {
    const r = E(t, "mask", { id: o, maskUnits: "userSpaceOnUse", x: -ne, y: -ne, width: 2 * ne, height: 2 * ne }, s);
    E(t, "rect", { x: -ne, y: -ne, width: 2 * ne, height: 2 * ne, fill: "white" }, r), this.cut = E(t, "path", { class: "rv-band-cut" }, r), this.root = E(t, "g", { mask: `url(#${o})` }, n), this.line = E(t, "path", { class: `rv-band rv-sign-${i}` }, this.root), V(this.root, 0);
  }
  draw(t, n, s, o) {
    if (V(this.root, t ? 1 : 0), !t) return;
    const i = d1[n], r = f1(i.offset, i.width, o);
    I(this.line, "d", s), I(this.cut, "d", s);
    const a = i.dotted ? `${k(vt.dot.length / o)} ${k(vt.dot.gap / o)}` : "none";
    I(this.line, "style", `stroke-width: ${k(r.outer)}px; stroke-dasharray: ${a}; stroke-linecap: butt`), I(this.cut, "style", `stroke-width: ${k(r.inner)}px`);
  }
}
function m1(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + 1, y: e.y }), o = Math.hypot(s.x - n.x, s.y - n.y);
  return { transform: `${Yt(n.x, n.y)} scale(${k(o)})`, scale: o, box: We(e.box, t) };
}
function g1(e, t) {
  const n = We(e.rect, t), s = n.width / Math.max(1e-6, e.rect.width);
  return { rect: Js(n, vt.coverGap), radius: e.radius * s + vt.coverGap };
}
class bc {
  constructor(t, n, s) {
    this.doc = t, this.id = s, this.root = E(t, "g", { class: "rv-signs" }, n), this.defs = E(t, "defs", {}, this.root), this.coverMask = E(t, "mask", { id: `${this.id}-covers`, maskUnits: "userSpaceOnUse", x: -ne, y: -ne, width: 2 * ne, height: 2 * ne }, this.defs), E(t, "rect", { x: -ne, y: -ne, width: 2 * ne, height: 2 * ne, fill: "white" }, this.coverMask), this.shapesRoot = E(t, "g", { class: "rv-sign-shapes" }, this.root), this.backRoot = E(t, "g", { class: "rv-back" }, this.root), E(this.doc, "circle", { class: "rv-back-box", r: vt.back.radius }, this.backRoot), E(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), V(this.backRoot, 0);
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
      const s = E(this.doc, "g", { class: "rv-sign" }, this.shapesRoot), o = E(this.doc, "g", { class: "rv-sign-outline" }, s), i = (r) => new p1(this.doc, o, this.defs, `${this.id}-${String(t)}-${r}`, r);
      n = {
        root: s,
        outline: o,
        bands: { point: i("point"), focus: i("focus"), hover: i("hover"), select: i("select") },
        point: E(this.doc, "path", {}, s),
        focus: E(this.doc, "path", {}, s),
        hover: E(this.doc, "path", {}, s),
        select: E(this.doc, "path", {}, s),
        bracket: E(this.doc, "path", {}, s),
        pointer: E(this.doc, "path", { class: "rv-sign-pointer", d: l1 }, s)
      }, this.views[t] = n;
    }
    return n;
  }
  drawCovers(t, n) {
    let s = 0;
    for (const o of t) {
      if (o.rect.width <= 0 || o.rect.height <= 0) continue;
      const { rect: i, radius: r } = g1(o, n);
      let a = this.coverPaths[s];
      a || (a = E(this.doc, "path", { fill: "black" }, this.coverMask), this.coverPaths[s] = a), I(a, "d", qt(i.x, i.y, i.width, i.height, r)), I(a, "visibility", null), s++;
    }
    for (let o = s; o < this.coverPaths.length; o++) I(this.coverPaths[o], "visibility", "hidden");
    I(this.shapesRoot, "mask", s > 0 ? `url(#${this.id}-covers)` : null);
  }
  draw(t, n, s = []) {
    this.drawCovers(t.some((i) => i.opacity > 0 && (i.selected || i.hovered || i.focused || i.pointed)) ? s : [], n);
    let o = 0;
    for (const i of t)
      i.opacity <= 0 || !(i.selected || i.hovered || i.focused || i.pointed) || i.shapes.forEach((r, a) => {
        const c = this.view(o++);
        V(c.root, i.opacity), this.drawShape(c, r, i, n, a === 0);
      });
    for (let i = o; i < this.views.length; i++) {
      const r = this.views[i];
      r && V(r.root, 0);
    }
  }
  drawShape(t, n, s, o, i) {
    const r = (x, v, y, S) => {
      V(x, v ? 1 : 0), v && (I(x, "class", y), I(x, "d", S));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      for (const A of Object.values(t.bands)) A.draw(!1, "select", "", 1);
      const x = n.points.map(o), v = h1(x);
      r(t.point, s.pointed, "rv-sign-line rv-sign-point", v), r(t.focus, s.focused, "rv-sign-line rv-sign-focus", v), r(t.hover, a, "rv-sign-line rv-sign-hover", v), r(t.select, s.selected, "rv-sign-line rv-sign-select", v);
      const y = x[0], S = x[x.length - 1], O = y && S && x.length > 1 ? `${gc(y, x[1], vt.lineBracket)}${gc(S, x[x.length - 2], vt.lineBracket)}` : "";
      r(t.bracket, s.selected && O !== "", "rv-sign-ends", O);
      const M = u1(x), P = { x: M.at.x + M.normal.x * 4, y: M.at.y + M.normal.y * 4 }, _ = Math.atan2(M.normal.y, M.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, s.pointed && i, P, _);
      return;
    }
    const c = n.form === "inset", l = n.form === "body" && n.outline ? m1(n.outline, o) : null;
    I(t.outline, "transform", l?.transform ?? null);
    for (const x of ["point", "focus", "hover", "select"]) {
      const v = l !== null && (x === "point" ? s.pointed : x === "focus" ? s.focused : x === "hover" ? a : s.selected);
      t.bands[x].draw(v, x, v && n.form === "body" && n.outline ? n.outline.d : "", l?.scale ?? 1);
    }
    if (l) {
      for (const y of [t.point, t.focus, t.hover, t.select]) V(y, 0);
      const x = l.box;
      r(t.bracket, s.selected, "rv-sign-bracket", mc(Js(We(n.rect, o), vt.select), vt.bracket));
      const v = vt.point + vt.pointWidth / 2 + 1;
      this.pointer(t, s.pointed && i, { x: x.x - v * 0.72, y: x.y - v * 0.72 }, 180);
      return;
    }
    const h = We(n.rect, o), u = h.width / Math.max(1e-6, n.rect.width), d = n.form === "body" ? n.radius * u : 2, f = (x) => {
      const v = Js(h, x);
      return qt(v.x, v.y, v.width, v.height, Math.max(0, d + x));
    }, p = c ? vt.inset : { select: vt.select, focus: vt.focus, point: vt.point }, m = c ? -u : 1, b = c ? "rv-sign-inset " : "";
    r(t.point, s.pointed, `${b}rv-sign-point`, f(m * p.point)), r(t.focus, s.focused, `${b}rv-sign-focus`, f(m * p.focus)), r(t.hover, a, `${b}rv-sign-hover`, f(m * p.select)), r(t.select, s.selected, `${b}rv-sign-select`, f(m * p.select)), r(t.bracket, s.selected, `${b}rv-sign-bracket`, mc(Js(h, m * p.select), c ? vt.inset.bracket : vt.bracket));
    const g = c ? vt.pointerGap : vt.point + vt.pointWidth / 2 + 1, $ = { x: h.x - g * 0.72, y: h.y - g * 0.72 };
    this.pointer(t, s.pointed && i, $, 180);
  }
  pointer(t, n, s, o) {
    V(t.pointer, n ? 1 : 0), n && I(t.pointer, "transform", `${Yt(s.x, s.y)} rotate(${k(o)})`);
  }
  drawBack(t, n) {
    V(this.backRoot, t ? 1 : 0), t && (I(this.backRoot, "transform", Yt(t.x, t.y)), I(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - vt.back.radius - vt.back.gap, y: t.y };
  }
}
class b1 {
  rect;
  constructor(t, n) {
    this.rect = E(t, "rect", { class: "rv-marquee" }, n), V(this.rect, 0);
  }
  draw(t) {
    V(this.rect, t ? 1 : 0), t && (I(this.rect, "x", t.x), I(this.rect, "y", t.y), I(this.rect, "width", t.width), I(this.rect, "height", t.height));
  }
}
class vc {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, n, s, o) {
    this.root = E(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = E(t, "line", { class: "rv-point-leader" }, this.root), this.box = E(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new te(t, this.root, "rv-tip-title", { ...C.callout, weight: 600 }, s) : null, this.body = new te(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", C.callout, s), V(this.root, 0);
  }
  layout(t, n) {
    return { x: t + bt.notePadX, y: n + bt.notePadY, anchor: "start", width: bt.noteMax + 1, line: C.callout.line };
  }
  measureText(t, n) {
    const s = `${t ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * bt.notePadX, height: i * C.callout.line + 2 * bt.notePadY }, this.size;
  }
  draw(t, n, s, o = null) {
    if (V(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const i = this.measureText(t, n);
    I(this.box, "x", s.x), I(this.box, "y", s.y), I(this.box, "width", i.width), I(this.box, "height", i.height), V(this.leader, o ? 1 : 0), o && (I(this.leader, "x1", o[0]), I(this.leader, "y1", o[1]), I(this.leader, "x2", o[2]), I(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + bt.notePadY + r * C.callout.line });
  }
}
const yn = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class v1 {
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
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > yn.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, t.preventDefault();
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
    return this.recent = null, !o || n === null || s === null || t - o.time > yn.double ? null : Math.hypot(n - o.x, s - o.y) <= yn.near ? o : null;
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
    const c = this.viewer.canGoBack();
    this.viewer.clear(), this.viewer.finish(a, "select"), c && s !== null && o !== null && (this.recent = { time: i, x: s, y: o, kind: "empty" });
  }
  wheel(t) {
    t.preventDefault();
    const n = this.local(t), s = t.deltaMode === 1 ? yn.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * s;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > yn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (t.ctrlKey ? yn.pinchRate : yn.wheelRate)));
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
function y1(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function Oo(e, t, n, s) {
  const o = t.drill, i = s !== void 0 && o ? s : o?.open(n.step) ?? null, r = s !== void 0 && o ? o.drawn(n.step, s) : t.state(n.step).drawn;
  return { scene: e, source: t, ...n, drawn: r, openPath: y1(t, i), picture: t.picture?.() ?? e.template };
}
function Jh(e, t) {
  const n = e.items.find((s) => s.id === t);
  return n ? { id: t, label: n.label, type: n.type, text: e.text, payload: e } : null;
}
function yc(e, t) {
  if (!e.drawn.has(t)) return null;
  const n = nu(e, [t]);
  return n ? Jh(n, t) : null;
}
function Ni(e, t, n) {
  const s = e.drill;
  if (!s) return;
  const o = s.holders(n), i = o[o.length - 1] ?? null;
  return s.drawn(t, i).has(n) ? i : void 0;
}
function w1(e, t, n, s) {
  const o = Oo(e, t, n);
  if (o.drawn.has(s)) return yc(o, s);
  const i = Ni(t, n.step, s);
  return i === void 0 ? null : yc(Oo(e, t, n, i), s);
}
function Qh(e, t) {
  for (let n = t; n >= 0; n--) {
    const s = e.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function tu(e, t) {
  const n = new Set(e), s = t.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function x1(e, t, n) {
  if (t.length === 0) return null;
  const s = new Set(e), o = t.filter((i) => !s.has(i));
  return tu(o.length > 0 ? o : t, n)[0] ?? null;
}
function k1(e, t) {
  if (e.length !== t.length) return !1;
  const n = new Set(e);
  return t.every((s) => n.has(s));
}
function eu(e, t) {
  const n = e.source;
  return { step: e.step, state: n.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (s) => n.label(s, n.state(e.step, s)) };
}
function $1(e, t) {
  const n = eu(e, t), s = e.source.facts(t, n), o = n.state.objects.get(t);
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
function nu(e, t) {
  if (t.length === 0) return null;
  const n = tu(t, e.source.order(e.drawn)).flatMap((i) => {
    const r = $1(e, i);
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
    part: e.step >= 0 ? Qh(e.scene, e.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...e.openPath],
    items: n.map((i) => i.item),
    text: ""
  };
  return o.text = A1(o, n.map((i) => i.facts), e), o;
}
const M1 = {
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
function S1(e) {
  const t = M1[e];
  if (t) return t;
  const n = e.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function Ds(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function _1(e) {
  return e === null ? "null" : typeof e == "number" ? Ol(e) : String(e);
}
function E1(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function O1(e) {
  return e.label !== null ? `packet ${T(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function z1(e, t) {
  const n = [`${t.noun} ${T(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && n.push(T(e.sublabel)), n.push(...t.where ?? []), n.join(", ");
}
function T1(e) {
  const t = [], n = e.state;
  return n.status !== "idle" && t.push(`Status: ${n.status}.`), n.badge !== null && t.push(`Badge: ${T(n.badge)}.`), n.mark !== null && t.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && t.push("In focus."), n.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function P1(e, t, n) {
  const s = [[`${String(n)}. ${Ds(z1(e, t))}`, ...T1(e)].join(" ")], o = (a) => s.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${Ds(e.note)}`), e.ref && o(`Code: ${e.ref.map(E1).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, c]) => `${a} = ${_1(c)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(Ds(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (i.has(a.role)) continue;
    const c = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], c]);
  }
  for (const [a, c] of r) o(`${S1(a)}: ${c.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(O1).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${T(a)}.`);
  for (const a of t.after ?? []) o(Ds(a));
  return s;
}
function A1(e, t, n) {
  const s = (r) => n.source.label(r, n.source.state(n.step, r)), o = [`in the picture ${T(e.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${T(e.part)}`));
  const i = [`The viewer selected ${kn(e.items.length, "object")} ${o.join(", ")}.`];
  return e.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${e.openPath.map((r) => T(s(r))).join(" › ")}.`), e.stepTitle !== null && i.push(`Title at this step: ${T(e.stepTitle)}.`), e.items.forEach((r, a) => {
    const c = t[a];
    c && i.push(...P1(r, c, a + 1));
  }), e.say !== null && i.push(`Narration at this step: ${T(e.say)}`), i.join(`
`);
}
function R1(e) {
  return e === null ? "null" : JSON.stringify(e);
}
function I1(e, t, n) {
  const s = [`in the picture ${T(e.scene.title)} (${e.picture})`];
  if (e.sceneCount > 1 && s.push(`scene ${String(e.sceneNumber)} of ${String(e.sceneCount)}`), e.step < 0) s.push("before the first step");
  else {
    s.push(`at step ${String(e.step + 1)} of ${String(e.scene.steps.length)}`);
    const r = Qh(e.scene, e.step);
    r !== null && s.push(`chapter ${T(r)}`);
  }
  return `${`The viewer is looking inside ${t.map((r) => T(r.label)).join(" › ")} ${s.join(", ")}.`} ${n ? "The viewer opened it." : "The show opened it at this step."}`;
}
function C1(e, t, n, s) {
  const o = t?.drill;
  if (!t || !o) return null;
  const i = Oo(e, t, n, s);
  if (i.openPath.length === 0) return null;
  const r = i.openPath.map((c) => ({ id: c, label: t.label(c, t.state(i.step, c)) })), a = s !== void 0 && s !== o.open(i.step);
  return { sceneId: e.id ?? null, step: i.step, openPath: r, byViewer: a, text: I1(i, r, a) };
}
function wc(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const rs = 400, j1 = 800, xc = 400, L1 = 0.5, kc = 80;
function N1(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function Z1(e, t, n, s) {
  const o = Fn(e, t);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function D1(e, t) {
  let n = 1 / 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], i = t[s], r = i.x - o.x, a = i.y - o.y, c = r * r + a * a, l = c > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * r + (e.y - o.y) * a) / c)) : 0;
    n = Math.min(n, Math.hypot(e.x - (o.x + r * l), e.y - (o.y + a * l)));
  }
  return n;
}
function $c(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function F1(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class W1 {
  constructor(t, n, s, o, i, r, a, c, l, h, u = "rv") {
    this.program = t, this.step = n, this.now = s, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = c, this.idPrefix = u, this.marquee = new b1(a, l), this.noteTip = new vc(a, l, h, "note"), this.pointTip = new vc(a, l, h, "point"), this.placed = wc(this.openPlace());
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
    return o ? Oo(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? nu(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  openPlace() {
    const { entry: t, local: n } = this.where(), s = this.pointOpened ? this.pointOpened.before : this.open;
    return C1(t.scene, t.engine.selection, { index: this.step(), step: n, sceneNumber: t.index + 1, sceneCount: this.program.scenes.length }, s);
  }
  sync() {
    const t = this.payload(), n = R1(t);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(t));
    const s = this.openPlace(), o = wc(s);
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
      this.open = void 0, this.beginOpening(t, this.effectiveOpen(), rs), this.prune(), this.sync();
    }
    this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  progress(t) {
    return this.motion() === "reduced" ? 1 : t.start === null ? t.offset : Math.min(1, t.offset + (this.now() - t.start) / t.duration);
  }
  beginOpening(t, n, s = j1) {
    const o = this.openMove, i = o && t !== n && o.from === n ? Math.max(0, 1 - this.progress(o)) : 0;
    return this.openMove = { from: t, start: null, offset: i, duration: s }, this.endHover(), (1 - i) * s;
  }
  setOpen(t, n) {
    const s = this.effectiveOpen();
    this.open = t;
    const o = s !== t ? this.beginOpening(s, t) : rs;
    this.prune(), this.sync(), this.moveCamera(n, o);
  }
  moveCamera(t, n = rs) {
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
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? Dn(n.bounds(i.to.region, s), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : Kh(i.from, r, ye(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < xc + 20;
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
    return t ? (n) => xn(t.camera, t.viewport, n.x, n.y) : null;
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
        const a = o.points.map(n), c = a[Math.floor(a.length / 2)];
        if (c && s(c)) return c;
        continue;
      }
      const i = We(o.rect, n), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
      if (s(r)) return r;
      for (let a = i.y + 2; a < i.y + i.height; a += 4) for (let c = i.x + 2; c < i.x + i.width; c += 4) if (s({ x: c, y: a })) return { x: c, y: a };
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
    return s ? bc.backCentre(n(s)) : null;
  }
  hit(t, n) {
    const s = this.backCentre();
    if (s && Math.hypot(t - s.x, n - s.y) <= vt.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: n }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const c = r[a];
      if (c.form === "line") {
        if (D1(i, c.points.map(o)) <= vt.hit.line || c.areas.some((u) => $c(i, We(u, o)))) return { kind: "object", id: c.id };
        continue;
      }
      const l = We(c.rect, o), h = c.form === "body" ? vt.hit.body : 0;
      if ($c(i, { x: l.x - h, y: l.y - h, width: l.width + 2 * h, height: l.height + 2 * h })) return { kind: "object", id: c.id };
    }
    return null;
  }
  enclosed(t) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) s.set(r.id, (s.get(r.id) ?? !0) && F1(t, pc(r, n)));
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
    if (k1(t, o) && !s || o.length === 0 || !this.onSelect) return;
    const i = this.payload(), r = x1(t, o, this.tabOrder()), a = i && r !== null ? Jh(i, r) : null;
    if (a)
      try {
        this.onSelect(a);
      } catch (c) {
        this.hooks.emitError(c instanceof Error ? c : new Error(String(c)));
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
    return { min: Dn(n, t.viewport).zoom * L1, max: lt.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const n = this.limits();
    let s = t;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, t.zoom)), i = n.rect, r = Math.max(0, n.viewport.width / 2 - kc) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - kc) / o, c = (l, h, u) => Math.max(h, Math.min(u, l));
      s = { zoom: o, cx: c(t.cx, i.x - r, i.x + i.width + r), cy: c(t.cy, i.y - a, i.y + i.height + a) };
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
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * s)) : o.zoom * s, c = Z1(o, i.viewport, t, n), l = N1(i.viewport);
    this.place({ cx: c.x - (t - l.x) / a, cy: c.y - (n - l.y) / a, zoom: a });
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
      for (const c of t) {
        if (!this.known(c) || o.has(c)) continue;
        const l = Ni(this.source(), r, c);
        if (l == null || !a.every((u) => s.holders(c).includes(u))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const h = this.pointOpened;
        this.setOpen(l, { kind: "step" }), this.pointOpened = h, o = this.drawnIds();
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
      const r = i !== this.effectiveOpen() ? this.beginOpening(i, this.effectiveOpen()) : rs;
      return this.prune(), this.sync(), (o || this.move) && this.moveCamera({ kind: "step" }, r), { applied: [], skipped: [] };
    }
    if (!this.known(t)) return { applied: [], skipped: [{ id: String(t), reason: "unknown" }] };
    const n = this.source(), s = n?.drill;
    return !n || !s?.openable(t) ? { applied: [], skipped: [{ id: t, reason: "no-inside" }] } : Ni(n, this.where().local, t) === void 0 ? { applied: [], skipped: [{ id: t, reason: "hidden" }] } : (this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.selection = [t], this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), { applied: [t], skipped: [] });
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    this.pointOpened = null;
    let n = rs;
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
    const s = eu(n, t), o = n.source.facts(t, s);
    return o?.note !== void 0 ? { title: s.label(t), text: o.note } : null;
  }
  draw(t, n, s, o, i) {
    this.last = { view: t, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new bc(this.doc, this.signParent, `${this.idPrefix}s-sign`), this.signsView = t);
    const r = (N) => xn(s, o, N.x, N.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const c = this.focusShown ? this.focus : null;
    c !== null && a.add(c);
    const l = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const N of this.shapes()) a.has(N.id) && l.set(N.id, [...l.get(N.id) ?? [], N]);
    const h = n.frame?.objects, u = [...l].map(([N, et]) => ({
      shapes: et,
      selected: this.selection.includes(N),
      hovered: this.hover?.id === N,
      focused: c === N,
      pointed: this.pointing?.ids.includes(N) === !0,
      opacity: h?.get(N)?.visible ?? 1
    }));
    this.signs?.draw(u, r, u.length > 0 ? t.covers?.() ?? [] : []), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (N) => {
      const et = l.get(N);
      if (!et || et.length === 0) return null;
      const st = et.map((nt) => pc(nt, r)), at = Math.min(...st.map((nt) => nt.x)), ot = Math.min(...st.map((nt) => nt.y));
      return { x: at, y: ot, width: Math.max(...st.map((nt) => nt.x + nt.width)) - at, height: Math.max(...st.map((nt) => nt.y + nt.height)) - ot };
    }, p = this.hover, m = p && this.now() - p.since >= xc ? this.noteOf(p.id) : null, b = p && m ? f(p.id) : null;
    if (!p || !m || !b)
      this.notePlace = null, this.noteTip.draw(null, null, null);
    else {
      const N = this.noteTip.measureText(m.title, m.text), et = [p.id, m.title, m.text, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
      (!this.notePlace || this.notePlace.key !== et && i) && (this.notePlace = { key: et, place: this.hooks.placeNote(`${m.title}
${m.text}`, b, t, n, s, o, N) });
      const st = this.notePlace.place, at = b.x + b.width / 2, ot = b.y + b.height / 2, nt = Math.max(d.x, Math.min(d.x + d.width - N.width, at + st.dx)), dt = Math.max(d.y, Math.min(d.y + d.height - N.height, ot + st.dy));
      this.noteTip.draw(m.title, m.text, { x: nt, y: dt });
    }
    const g = this.pointing?.ids[0], $ = this.pointing?.text ?? null, x = g !== void 0 && $ !== null ? f(g) : null;
    if (!x || $ === null || g === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [g, $, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && i) && (this.pointPlace = { key: v, place: this.hooks.placeNote($, x, t, n, s, o) });
    const y = this.pointPlace.place, S = x.x + x.width / 2, O = x.y + x.height / 2, M = S + y.dx, P = O + y.dy, _ = Math.max(M, Math.min(S, M + y.width)), A = Math.max(P, Math.min(O, P + y.height)), R = Math.max(x.x, Math.min(_, x.x + x.width)), G = Math.max(x.y, Math.min(A, x.y + x.height));
    this.pointTip.draw(null, $, { x: M, y: P }, [_, A, R, G]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function su(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (n) => t ? t.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      t ? t.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: hv(e),
    observeSize: (n, s) => {
      const o = () => {
        const r = n.getBoundingClientRect();
        s(r.width, r.height);
      }, i = t?.ResizeObserver;
      if (i) {
        const r = new i((a) => {
          const c = a[a.length - 1];
          c && s(c.contentRect.width, c.contentRect.height);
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
const G1 = ["light", "dark", "auto"], H1 = ["full", "reduced", "auto"], Mc = ["step", "error", "select", "place", "interact"], Sc = Oc([]);
let B1 = 0;
const U1 = 16 / 9;
class Go {
  constructor(t, n, s, o, i) {
    this.host = t, this.program = i ?? qh(s);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = _c(o.theme ?? "auto"), this.motionSetting = Ec(o.motion ?? "auto"), this.current = r, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++B1)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [r1(this.prefix), c1, ...[...xs.values()].map((d) => d.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(lo, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.measure = uv(a, t.measure), this.root.appendChild(this.measure.element), this.stage = E(a, "g", { class: "rv-stage" }, this.svg), this.hud = new a1(a, this.svg, this.measure);
    const l = E(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(l, this.hud.root.firstChild);
    const h = E(a, "g", { class: "rv-viewer-hud" }, this.hud.root), u = o.interactive ?? !0;
    this.viewer = new W1(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, m, b, g, $) => this.placeNote(d, f, p, m, b, g, $),
        emitSelect: (d) => this.emit("select", d),
        emitPlace: (d) => this.emit("place", d),
        emitInteract: (d) => this.emit("interact", { kind: d }),
        emitError: (d) => this.emit("error", d),
        invalidate: () => this.invalidate()
      },
      u,
      a,
      l,
      h,
      this.measure,
      this.prefix
    ), this.input = u ? new v1(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion), n.appendChild(this.root);
    for (const d of this.program.scenes) this.createView(d);
    this.enterStep(r, !1), this.cleanups.push(t.observeSize(n, (d, f) => this.resize(d, f)));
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
  timeline = Sc;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : U1;
  }
  createView(t) {
    const n = this.root.ownerDocument, s = this.views.get(t.index), o = t.engine.createView({ document: n, measure: this.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
    I(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(t.index, { view: o, scene: t, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : Sc, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = _c(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = Ec(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(ri(t));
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
    return this.viewer.point(ri(t), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : ri(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, n) {
    if (this.guard(), !Mc.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${Mc.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, fu(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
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
    return n === void 0 && (n = ws(t.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.measure), this.titleInsets.set(t.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: Xh.pad };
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
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(n, o, this.t, this.timeline, this.motion), r = this.viewport(n), a = this.cameraFor(s.view, i, o, r), c = { step: o, frame: i }, l = this.viewer.camera(a.view, s.view, c, r), h = this.viewer.steering(), u = h ? 1 : i.common.camera.fade, d = this.timeline.byId.get("scene"), f = t > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? oe(d, this.t) : 1, m = [...i.common.titles], b = [], g = f ? this.program.sceneOf(t - 1) : null;
    for (const [y, S] of this.views)
      y !== n.index && y !== g?.index && I(S.view.element, "visibility", "hidden");
    if (g && g.index !== n.index) {
      const y = this.views.get(g.index);
      if (y) {
        const S = this.program.at(t - 1).step, O = g.engine.leaving(S, this.t, this.motion), M = this.viewport(g), P = Dn(y.view.bounds(O.common.camera.to, { step: S, frame: O }), M);
        this.place(y, P, 1, M), I(y.view.element, "visibility", null), V(y.view.element, 1 - p), y.view.draw(O, { zoom: P.zoom, fromZoom: P.zoom, toZoom: P.zoom, p: 1 }), m.push(...O.common.titles.map((_) => ({ ..._, opacity: _.opacity * (1 - p) })));
        for (const _ of O.common.callouts) b.push({ frame: { ..._, opacity: _.opacity * (1 - p) }, placed: y, at: { step: S, frame: O }, camera: P, target: P, viewport: M });
      }
    }
    const $ = i.common.camera.p, x = !h && this.running && !f && i.common.camera.fade >= 1 && $ > 0 && $ < 1, v = h ? l : x ? a.from : a.view;
    this.place(s, v, u, r), this.composite(x ? { from: a.from, view: a.view, viewport: r } : null), I(s.view.element, "visibility", null), V(s.view.element, p), s.view.draw(i, h ? { zoom: l.zoom, fromZoom: l.zoom, toZoom: l.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: $ }), this.crossFade(s, a.from, u, r), this.hud.drawTitles(m, this.width);
    for (const y of i.common.callouts) {
      const S = y.step === o ? a.to : a.from;
      b.push({ frame: y, placed: s, at: c, camera: l, target: S, viewport: r });
    }
    return this.drawNotes(b), this.viewer.draw(s.view, c, l, r, h ? !this.viewer.busy() : $ >= 1), i.loops === !0;
  }
  cameraFor(t, n, s, o) {
    const i = n.common.camera, r = Dn(t.bounds(i.from, { step: s - 1, frame: n }), o), a = Dn(t.bounds(i.to, { step: s, frame: n }), o);
    return { view: Kh(r, a, i.p, o), from: r, to: a };
  }
  place(t, n, s, o) {
    const i = Fn(n, o);
    I(t.view.world, "transform", Yt(i.x, i.y, i.scale)), V(t.view.world, Math.min(1, Math.max(0, s))), s >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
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
      const o = Fn(t.from, t.viewport), i = Fn(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, c = i.y - r * o.y;
      n = `translate(${k(a)}px, ${k(c)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, s = Yt(-a / r, -c / r, 1 / r);
    }
    I(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, n, s, o) {
    if (s >= 1) return;
    const i = t.view.content.cloneNode(!0), r = Fn(n, o), a = E(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Yt(r.x, r.y, r.scale) });
    V(a, 1 - s), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, n, s, o, i) {
    const r = `${String(t.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}|${i?.key ?? ""}`, a = this.placements.get(r);
    if (a) return a;
    const c = /* @__PURE__ */ new Map();
    this.placements.set(r, c);
    const l = n >= 0 ? t.scene.scene.steps[n] : void 0, h = l?.callout ?? [];
    if (h.length === 0) return c;
    const u = t.view, d = { step: n, frame: i?.frame ?? null }, f = i ? Dn(u.bounds({ kind: "all" }, d), o) : s, p = (v) => {
      const y = xn(f, o, v.x, v.y);
      return { x: y.x, y: y.y, width: v.width * f.zoom, height: v.height * f.zoom };
    }, m = u.obstacles(n, d), b = {
      rects: m.rects.map(p),
      lines: m.lines.map((v) => v.map((y) => xn(f, o, y.x, y.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && b.rects.push({ x: 0, y: 0, width: Math.min(this.width, bt.titleMax + 40), height: bt.titleY + 44 });
    const g = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, $ = [], x = (l?.focus ?? []).flatMap((v) => {
      const y = u.anchor(v, d);
      return y ? [p(y)] : [];
    });
    return h.forEach((v, y) => {
      const S = u.anchor(v.at, d);
      if (!S) return;
      const O = p(S), M = this.hud.place(v.text, O, b, $, g, x);
      $.push({ bubble: { x: O.x + O.width / 2 + M.dx, y: O.y + O.height / 2 + M.dy, width: M.width, height: M.height }, leader: this.hud.leader(O, M) }), c.set(`callout:${String(n)}:${String(y)}`, M);
    }), c;
  }
  screenObstacles(t, n, s, o, i) {
    const r = t.obstacles(n.step, n), a = {
      rects: r.rects.map((c) => {
        const l = xn(s, o, c.x, c.y);
        return { x: l.x, y: l.y, width: c.width * s.zoom, height: c.height * s.zoom };
      }),
      lines: r.lines.map((c) => c.map((l) => xn(s, o, l.x, l.y)))
    };
    return (this.titleInsets.get(i) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, bt.titleMax + 40), height: bt.titleY + 44 }), a;
  }
  placeNote(t, n, s, o, i, r, a) {
    const c = this.program.sceneOf(this.current).index, l = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, n, this.screenObstacles(s, o, i, r, c), [], l, [], a);
  }
  drawNotes(t) {
    const n = /* @__PURE__ */ new Set();
    for (const s of t) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport, s.frame.view).get(s.frame.key), i = s.placed.view.anchor(s.frame.at, s.frame.view ? { step: s.at.step, frame: s.frame.view.frame } : s.at);
      if (!o || !i) continue;
      const r = xn(s.camera, s.viewport, i.x, i.y);
      this.hud.drawNote(s.frame, { x: r.x, y: r.y, width: i.width * s.camera.zoom, height: i.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function ri(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function _c(e) {
  if (!G1.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function Ec(e) {
  if (!H1.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function V1(e, t) {
  if (!(e instanceof Go)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function q1(e, t, n, s) {
  if (!(e instanceof Go)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, n, s);
}
function X1(e, t, n, s = {}) {
  return new Go(e, t, n, s, vr(n));
}
function Y1(e, t, n, s = {}) {
  return new Go(e, t, n, s);
}
function ik(e, t, n = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Y1(su(e.ownerDocument), e, t, n);
}
const K1 = 900;
function ai(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function ci() {
  return [...xs.keys()];
}
function J1(e) {
  const t = [];
  if (!ai(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = e.template;
  if (typeof n != "string")
    t.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${kt(ci())}.` });
  else if (!xs.has(n)) {
    const s = Eo.includes(n), o = s ? void 0 : re(n, ci());
    t.push({
      path: "template",
      message: s ? `The template ${T(n)} is not drawn by this build of the library.` : `Unknown template ${T(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${kt(ci())}.`
    });
  }
  if (!ai(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in e.data && t.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(e))
    ek.has(s) || t.push({ path: cn([s]), message: `A visual has no field ${T(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(s)} into "data" if it belongs to the scene, or remove it.` });
  return ai(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function Q1(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const tk = /* @__PURE__ */ new Set(["template", "steps"]), ek = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function nk(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), n = t?.[1] ?? "", s = t?.[2] ?? "";
  return tk.has(n) ? e : n === "" ? `data${e}` : `data.${n}${s}`;
}
function li(e) {
  return e.map((t) => ({ ...t, path: nk(t.path) }));
}
function ou(e) {
  const t = J1(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const n = Vh(Q1(e));
  return n.ok ? { ok: !0, value: n.value, warnings: li(n.warnings) } : { ok: !1, issues: li(n.issues), warnings: li(n.warnings) };
}
function sk(e, t, n, s) {
  const o = ou(n);
  if (!o.ok) throw new Di(o.issues, o.warnings);
  const i = s.theme, r = X1(e, t, o.value, { theme: i, step: -1 }), a = s.onSelect;
  typeof a == "function" && V1(r, (l) => a(l));
  const c = s.fullLength === !0 ? null : K1;
  return {
    viz: r,
    goTo(l, h) {
      q1(r, l, h.animate, c);
    },
    destroy() {
      r.destroy();
    }
  };
}
function rk(e, t, n) {
  const s = ou(e);
  if (!s.ok) throw new Di(s.issues, s.warnings);
  const o = vr(s.value), i = n ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const c = i >= 0 ? o.at(i).step : -1;
  return w1(r.scene, a, { index: i, step: c, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function ak(e, t, n) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return sk(su(e.ownerDocument), e, t, n);
}
export {
  Di as VizValidationError,
  ik as createViz,
  rk as describeElement,
  ok as listSteps,
  ak as mount,
  Vh as validateScene,
  ou as validateVisual
};
