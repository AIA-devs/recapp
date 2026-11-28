const Vh = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function nn(e) {
  let t = "";
  for (const n of e)
    typeof n == "number" ? t += `[${n}]` : Vh.test(n) ? t += t === "" ? n : `.${n}` : t += `[${JSON.stringify(n)}]`;
  return t;
}
class Ai {
  errors;
  warnings;
  prefix;
  constructor(t = [], n = [], s = []) {
    this.prefix = t, this.errors = n, this.warnings = s;
  }
  error(t, n, s) {
    this.errors.push(ur([...this.prefix, ...t], n, s));
  }
  warn(t, n, s) {
    this.warnings.push(ur([...this.prefix, ...t], n, s));
  }
  child(t) {
    return new Ai([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function ur(e, t, n) {
  const s = { path: nn(e), message: t };
  return n !== void 0 && (s.hint = n), s;
}
class Pi extends Error {
  issues;
  warnings;
  constructor(t, n = []) {
    const s = t[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = n;
  }
}
function qh(e, t) {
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
function pt(e) {
  return e > 0 ? e >= 1 ? 1 : e : 0;
}
function Rt(e, t, n) {
  return e + (t - e) * n;
}
function fe(e, t, n) {
  return { from: e, to: t, p: e === t ? 1 : n };
}
const Xh = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Yh = ["insert", "update", "delete", "addColumn", "removeColumn"], Et = {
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
function Ii(e = []) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Xh) t.set(s, n++);
  for (const s of e) t.has(s) || t.set(s, n++);
  for (const s of Yh) t.set(s, n);
  return n++, t.set("scene", n), t;
}
const Kh = Ii();
function xc(e, t = {}) {
  const n = t.retiming ?? /* @__PURE__ */ new Map(), s = t.motion ?? "full", o = t.kinds ?? Kh, i = e.some((v) => v.timing.at === "lead") ? Et.lead : 0, r = e.some((v) => v.kind === "appear") ? i + Et.main : i, a = /* @__PURE__ */ new Map();
  let c = r, l = r, h = r, d = !0;
  for (const v of e) {
    const x = v.timing;
    switch (x.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: Et.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: i, duration: x.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: r, duration: x.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: r, duration: x.segments.reduce((M, O) => M + O.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: c, duration: x.duration }), c += x.duration;
        break;
      case "packet":
        !d && !x.withPrevious && (l = h), d = !1, a.set(v.id, { seed: v, start: l, duration: x.duration }), h = Math.max(h, l + x.duration);
        break;
    }
  }
  for (const [v, x] of n) {
    const M = a.get(v);
    M && (M.start = x);
  }
  const u = /* @__PURE__ */ new Map(), f = (v, x) => {
    v !== null && u.set(v, Math.min(u.get(v) ?? 1 / 0, x));
  };
  for (const v of a.values()) {
    const x = v.seed.timing;
    if ((x.at === "packet" || x.at === "message") && f(x.arrives ?? null, v.start + v.duration), x.at === "mover") {
      let M = v.start;
      for (const O of x.segments) {
        M += O.duration;
        for (const S of O.arrives) f(S, M);
      }
      f(x.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const x = v.seed.waitFor;
    if (x === void 0) continue;
    const M = u.get(x);
    M !== void 0 && (p.add(v.seed.id), v.duration = Et.wait, n.has(v.seed.id) || (v.start = M));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = i), v.duration = Et.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, b = [...a.values()].sort((v, x) => v.start - x.start || m(v.seed) - m(x.seed) || v.seed.stepOrder - x.seed.stepOrder || v.seed.sceneOrder - x.seed.sceneOrder || Jh(v.seed.id, x.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let g = 0, w = 1 / 0, $ = -1 / 0;
  for (const v of b)
    g = Math.max(g, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (w = Math.min(w, v.start), $ = Math.max($, v.start + v.duration));
  return {
    motion: s,
    actions: b,
    byId: new Map(b.map((v) => [v.id, v])),
    runEnd: g,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: $ }
  };
}
function Jh(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function ne(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : pt((t - e.start) / e.duration) : 1;
}
function Qh(e, t, n) {
  if (n < t.start) return null;
  const s = e.runEnd;
  if (n < s || e.packetSpan === null) return n - t.start;
  const { p0: o, p1: i } = e.packetSpan, r = s + Et.pause;
  if (n < r) return n - t.start;
  const a = i - o + Et.pause, c = Math.floor((n - r) / a), l = t.start - o, h = n - (r + c * a) - l;
  return h >= 0 ? h : c > 0 ? h + a : n - t.start;
}
function tu(e) {
  return e === "reduced" ? Et.reduced : Et.leave;
}
function wn(e, t) {
  return 1 - pt(e / (t === "reduced" ? Et.reduced : Et.leave));
}
const X = {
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
}, ee = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function ei(e) {
  const t = Object.values(e).filter((s) => typeof s == "number");
  return Object.entries(e).filter(([s, o]) => t.indexOf(+s) === -1).map(([s, o]) => o);
}
function dr(e, t = "|") {
  return e.map((n) => Ec(n)).join(t);
}
function ni(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class eu {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function Ci(e) {
  return new eu(e);
}
function nu(e) {
  return e == null;
}
function ji(e) {
  const t = e.startsWith("^") ? 1 : 0, n = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, n);
}
function su(e, t) {
  const n = e / t, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function cn(e, t, n) {
  Object.defineProperty(e, t, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function kc(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function De(e) {
  return kc(e._zod.def) ?? e._zod.def.shape;
}
function $c(e, t, n) {
  Object.defineProperty(e, t, {
    get() {
      const s = n();
      return cn(this, t, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Mc(e, t, n) {
  t in e ? cn(e, t, n) : e[t] = n;
}
function xn(e, t, n, s) {
  const o = De(t);
  for (const i of n) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? $c(e, i, () => {
      const a = t._zod.def.shape[i];
      return s ? s(a, i) : a;
    }) : Mc(e, i, s ? s(r.value, i) : r.value));
  }
}
function ou(e, t) {
  for (const n of Reflect.ownKeys(t)) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.enumerable && (s.get ? $c(e, n, () => t[n]) : Mc(e, n, s.value));
  }
}
function pe(...e) {
  const t = {};
  for (const n of e) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(t, s);
  }
  return Object.defineProperties({}, t);
}
function iu(e) {
  return JSON.stringify(e);
}
function ru(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Sc = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function qs(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const au = /* @__PURE__ */ Ci(() => {
  if (Ee.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const e = Function;
    return new e(""), !0;
  } catch {
    return !1;
  }
});
function Nn(e) {
  if (qs(e) === !1)
    return !1;
  const t = e.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const n = t.prototype;
  return !(qs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function _c(e) {
  return Nn(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const cu = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Zn(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function ln(e, t, n) {
  const s = new e._zod.constr(t ?? e._zod.def);
  return (!t || n?.parent) && (s._zod.parent = e), s;
}
function ot(e) {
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
function Ec(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function lu(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const zc = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, hu = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function uu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return xn(i, e, xo(e, t)), ln(e, pe(n, { shape: i, checks: [] }));
}
function xo(e, t) {
  const n = De(e), s = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && s.push(o);
  }
  return s;
}
function du(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(xo(e, t)), r = {};
  return xn(r, e, Reflect.ownKeys(De(e)).filter((a) => !i.has(a))), ln(e, pe(n, { shape: r, checks: [] }));
}
function fu(e, t) {
  if (!Nn(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = e._zod.def.checks;
  if (n && n.length > 0) {
    const o = De(e);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return ln(e, pe(e._zod.def, { shape: Oc(e, t) }));
}
function Oc(e, t) {
  const n = {};
  return xn(n, e, Reflect.ownKeys(De(e))), ou(n, t), n;
}
function pu(e, t) {
  if (!Nn(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return ln(e, pe(e._zod.def, { shape: Oc(e, t) }));
}
function mu(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  xn(n, e, Reflect.ownKeys(De(e))), xn(n, t, Reflect.ownKeys(De(t)));
  const s = pe(e._zod.def, {
    shape: n,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return ln(e, s);
}
function fr(e, t, n, s = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(xo(t, n)) : void 0, c = {};
  return xn(c, t, Reflect.ownKeys(De(t)), e && ((l, h) => a && !a.has(h) ? l : new e({ type: "optional", innerType: l }))), ln(t, pe(t._zod.def, { shape: c, checks: [] }));
}
function gu(e, t, n) {
  const s = n ? new Set(xo(t, n)) : void 0, o = {};
  return xn(o, t, Reflect.ownKeys(De(t)), (i, r) => (
    // overwrite with non-optional
    s && !s.has(r) ? i : new e({ type: "nonoptional", innerType: i })
  )), ln(t, pe(t._zod.def, { shape: o }));
}
function Ne(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function bu(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Rn(e, t) {
  return t.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(e), n;
  });
}
function Vn(e) {
  return typeof e == "string" ? e : e?.message;
}
function pr(e) {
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
function si(e, t, n) {
  var s;
  for (let o = t; o < e.length; o++)
    (s = e[o]).schema ?? (s.schema = n);
}
function sn(e, t, n) {
  var s;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = e).schema ?? (s.schema = e.inst) : e.schema = e.inst);
  const i = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, r = e.message ? e.message : Vn(e.inst?._zod.def?.error?.(e)) ?? Vn(i?.(e)) ?? Vn(t?.error?.(e)) ?? Vn(n.customError?.(e)) ?? Vn(n.localeError?.(e)) ?? "Invalid input", a = {};
  for (const c of Object.keys(e))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = e[c]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = e.input), a;
}
const vu = /[\uD800-\uDBFF]/;
function Li(e) {
  const t = e.length;
  if (!vu.test(e))
    return t;
  let n = t;
  for (let s = 0; s < t - 1; s++)
    (e.charCodeAt(s) & 64512) === 55296 && (e.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Ni(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function yu(e) {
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
function ls(...e) {
  const [t, n, s] = e;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: n,
    inst: s
  } : { ...t };
}
function wu(e, t) {
  for (const n in t) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.get ? Object.defineProperty(e, n, { ...s, enumerable: !1 }) : xu(e, n, s.value);
  }
}
function on(e, t, n, s = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Tc(e, t, n) {
  return on(e, t, n, !1);
}
function Rc(e, t) {
  for (const n in e) {
    const s = e[n];
    Object.defineProperty(t, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return on(this, n, s(this));
      },
      set(o) {
        on(this, n, o);
      }
    });
  }
  return t;
}
function xu(e, t, n) {
  Object.defineProperty(e, t, {
    configurable: !0,
    get() {
      return this == null ? n : on(this, t, n.bind(this));
    },
    set(s) {
      on(this, t, s);
    }
  });
}
function ku(e, t) {
  const n = Object.getPrototypeOf(e);
  return t in n ? void 0 : n;
}
let jo, Ve = !1;
const $u = {
  configurable: !0,
  get() {
    Ve = !0;
  }
};
function kt(e, t, n) {
  const s = Object.getPrototypeOf(e._zod);
  if (t in s && jo !== e._zod) {
    jo = void 0;
    return;
  }
  jo = e._zod, Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, $u);
      const o = Ve;
      Ve = !1;
      try {
        const i = n(this);
        return Ve ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: i }), Ve = Ve || o, i;
      } catch (i) {
        throw delete this[t], Ve = Ve || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function Mu(e, t, n, s) {
  const o = ku(e, t);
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
const Su = "~constantCatch";
function _u(e) {
  const t = () => e;
  return t[Su] = !0, t;
}
var mr;
const Lo = { value: void 0, enumerable: !1 };
let gr = "captureStackTrace" in Error ? Error : null;
function Eu(e) {
  const t = gr;
  if (t) {
    const n = t.stackTraceLimit;
    if (typeof n == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return gr = null, new e();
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
  function i(u) {
    this.def = u, this.constr = d, this.traits = /* @__PURE__ */ new Set();
  }
  i.prototype = o;
  const r = n, a = r && /* @__PURE__ */ new WeakSet();
  function c(u, f) {
    if (u._zod) {
      if (u._zod.traits.has(e))
        return;
    } else {
      Lo.value = new i(f);
      try {
        Object.defineProperty(u, "_zod", Lo);
      } finally {
        Lo.value = void 0;
      }
    }
    if (u._zod.traits.add(e), t(u, f), a) {
      const m = Object.getPrototypeOf(u), b = u._zod.constr.prototype;
      let g = m;
      for (; g && g !== b; )
        g = Object.getPrototypeOf(g);
      const w = g ?? m;
      a.has(w) || (a.add(w), wu(w, r));
    }
    const p = d.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in u || (u[m] = p[m].bind(u)));
  }
  const l = s?.Parent ?? Object;
  class h extends l {
  }
  Object.defineProperty(h, "name", { value: e });
  function d(u) {
    const f = s?.Parent ? Eu(h) : this;
    c(f, u);
    const p = f._zod.deferred;
    if (p) {
      for (const b of p)
        b();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(d, "init", { value: c }), Object.defineProperty(d, Symbol.hasInstance, {
    value: (u) => s?.Parent && u instanceof s.Parent ? !0 : u?._zod?.traits?.has(e)
  }), Object.defineProperty(d, "name", { value: e }), d;
}
class bn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Ac extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(mr = globalThis).__zod_globalConfig ?? (mr.__zod_globalConfig = {});
const Ee = globalThis.__zod_globalConfig;
function je(e) {
  return e && Object.assign(Ee, e), Ee;
}
function zu() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, ni, 2)), e.message;
}
function Ou(e) {
  this._zod.message = e;
}
const Tu = {
  get: zu,
  set: Ou,
  enumerable: !0,
  configurable: !0
}, No = { value: void 0, enumerable: !1 }, br = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Ru = (e, t) => {
  e.name = "$ZodError", No.value = t, Object.defineProperty(e, "issues", No), No.value = void 0, Object.defineProperty(e, "message", Tu);
  const n = Object.getPrototypeOf(e);
  br.has(n) || (br.add(n), Object.defineProperty(n, "toString", {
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
}, Au = L("$ZodError", Ru);
function Pu(e, t, n) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = n()), e[t];
}
function Iu(e, t = (n) => n.message) {
  const n = {}, s = [];
  for (const o of e.issues)
    o.path.length > 0 ? Pu(n, o.path[0], () => []).push(t(o)) : s.push(t(o));
  return { formErrors: s, fieldErrors: n };
}
function Cu(e, t = (n) => n.message) {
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
            const h = a[l], d = l === a.length - 1;
            if (h === "_errors") {
              d && c._errors.push(t(r)), l++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(c, h) || Object.defineProperty(c, h, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const u = c[h];
            d && u._errors.push(t(r)), c = u, l++;
          }
        }
      }
  };
  return s(e), n;
}
function ko(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const Zi = (e) => {
  const t = (n, s, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise)
      throw new bn();
    if (a.issues.length) {
      const c = new (i?.Err ?? e)(a.issues.map((l) => sn(l, r, je())));
      throw Sc(c, i?.callee ?? t), c;
    }
    return a.value;
  };
  return t;
}, Di = (e) => {
  const t = async (n, s, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (i?.Err ?? e)(a.issues.map((l) => sn(l, r, je())));
      throw Sc(c, i?.callee ?? t), c;
    }
    return a.value;
  };
  return t;
}, Fi = (e) => (t, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, i = t._zod.run({ value: n, issues: [] }, o);
  if (i instanceof Promise)
    throw new bn();
  return i.issues.length ? Pc(e, i.issues, o) : { success: !0, data: i.value };
};
function Pc(e, t, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new e(t.map((o) => sn(o, n, je()))), t = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, t = void 0, n = void 0;
    }
  };
}
const Wi = (e) => async (t, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: n, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? Pc(e, i.issues, o) : { success: !0, data: i.value };
}, ju = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Lu = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Nu = ((e, t, n) => {
  const s = e._zod.bag.validator;
  if (s !== void 0) {
    if (s(t) !== ju)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Zu(e, t, n);
});
function Zu(e, t, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let i;
  if (o ? (s[Lu] = !0, i = o({ value: t, issues: [] }, s)) : i = e._zod.run({ value: t, issues: [] }, s), i instanceof Promise)
    throw new bn();
  return i.issues.length === 0;
}
const Du = async (e, t, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Fu = (e) => {
  const t = Zi(e), n = (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(s, o, a, ko(n, r));
  };
  return n;
}, Wu = (e) => {
  const t = Zi(e), n = (s, o, i, r) => t(s, o, i, ko(n, r));
  return n;
}, Gu = (e) => {
  const t = Di(e), n = async (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(s, o, a, ko(n, r));
  };
  return n;
}, Hu = (e) => {
  const t = Di(e), n = async (s, o, i, r) => await t(s, o, i, ko(n, r));
  return n;
}, Bu = (e) => (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Fi(e)(t, n, o);
}, Uu = (e) => (t, n, s) => Fi(e)(t, n, s), Vu = (e) => async (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Wi(e)(t, n, o);
}, qu = (e) => async (t, n, s) => Wi(e)(t, n, s), Xu = /^[cC][0-9a-z]{6,}$/, Yu = /^[0-9a-z]+$/, Ku = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Ju = /^[0-9a-vA-V]{20}$/, Qu = /^[A-Za-z0-9]{27}$/, td = /^[a-zA-Z0-9_-]{21}$/;
function ed(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const nd = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, sd = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, vr = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, od = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, id = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function rd() {
  return new RegExp(id, "u");
}
const ad = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, cd = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, ld = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, hd = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, ud = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, dd = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, fd = /^https?$/, pd = /^\+[1-9]\d{6,14}$/, Ic = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function md(e) {
  return new RegExp(`^${e}$`);
}
const gd = /* @__PURE__ */ md(Ic);
function oi(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function bd(e) {
  return new RegExp(`^${oi(e)}$`);
}
function vd(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${oi({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, s = e.local ? `${n}|${oi({ precision: e.precision })}` : n;
  return new RegExp(`^${Ic}T(?:${s})$`);
}
const yd = /^[\s\S]{0,}$/, wd = /^-?\d+$/, Gi = /^-?\d+(?:\.\d+)?$/, xd = /^(?:true|false)$/i, kd = /^null$/i, $d = /^[^A-Z]*$/, Md = /^[^a-z]*$/, de = /* @__PURE__ */ L("$ZodCheck", (e, t) => {
  var n;
  e._zod ?? (e._zod = {}), e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Hi = (e) => {
  const t = e.value;
  return !nu(t) && t.length !== void 0;
}, Xs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Cc = /* @__PURE__ */ L("$ZodCheckLessThan", (e, t) => {
  de.init(e, t);
  const n = Xs[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value <= t.value : s.value < t.value) || s.issues.push({
      origin: Xs[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), jc = /* @__PURE__ */ L("$ZodCheckGreaterThan", (e, t) => {
  de.init(e, t);
  const n = Xs[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value >= t.value : s.value > t.value) || s.issues.push({
      origin: Xs[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), Sd = /* @__PURE__ */ L("$ZodCheckMultipleOf", (e, t) => {
  de.init(e, t), e._zod.check = (n) => {
    if (typeof n.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && n.value % t.value === BigInt(0)
    ) : su(n.value, t.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), _d = /* @__PURE__ */ L("$ZodCheckNumberFormat", (e, t) => {
  de.init(e, t), t.format = t.format || "float64";
  const n = t.format?.includes("int"), s = n ? "int" : "number", [o, i] = zc[t.format];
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
}), Ed = /* @__PURE__ */ L("$ZodCheckMaxLength", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Hi), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? Li(o) : i) <= t.maximum)
      return;
    const a = Ni(o);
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
}), zd = /* @__PURE__ */ L("$ZodCheckMinLength", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Hi), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? Li(o) : i) >= t.minimum)
      return;
    const a = Ni(o);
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
}), Od = /* @__PURE__ */ L("$ZodCheckLengthEquals", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Hi), e._zod.check = (s) => {
    const o = s.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? Li(o) : i;
    if (r === t.length)
      return;
    const a = Ni(o), c = r > t.length;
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
}), $o = /* @__PURE__ */ L("$ZodCheckStringFormat", (e, t) => {
  var n, s;
  de.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (o) => {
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
}), Td = /* @__PURE__ */ L("$ZodCheckRegex", (e, t) => {
  $o.init(e, t), e._zod.check = (n) => {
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
}), Rd = /* @__PURE__ */ L("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = $d), $o.init(e, t);
}), Ad = /* @__PURE__ */ L("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = Md), $o.init(e, t);
}), Pd = /* @__PURE__ */ L("$ZodCheckIncludes", (e, t) => {
  de.init(e, t);
  const n = Zn(t.includes), s = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n);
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
}), Id = /* @__PURE__ */ L("$ZodCheckStartsWith", (e, t) => {
  de.init(e, t);
  const n = new RegExp(`^${Zn(t.prefix)}.*`);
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
}), Cd = /* @__PURE__ */ L("$ZodCheckEndsWith", (e, t) => {
  de.init(e, t);
  const n = new RegExp(`.*${Zn(t.suffix)}$`);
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
}), jd = /* @__PURE__ */ L("$ZodCheckOverwrite", (e, t) => {
  de.init(e, t), e._zod.check = (n) => {
    n.value = t.tx(n.value);
  };
});
class Ld {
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
const Nd = {
  major: 4,
  minor: 6,
  patch: 7
}, zt = /* @__PURE__ */ L("$ZodType", (e, t) => {
  var n;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Nd;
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
      let h = Ne(a), d;
      for (const u of c) {
        if (u._zod.def.when) {
          if (bu(a) || !u._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = u._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new bn();
        if (d || p instanceof Promise)
          d = (d ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (si(a.issues, f, e), h || (h = Ne(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          si(a.issues, f, e), h || (h = Ne(a, f));
        }
      }
      return d ? d.then(() => a) : a;
    }, r = (a, c, l) => {
      if (Ne(a))
        return a.aborted = !0, a;
      const h = i(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new bn();
        return h.then((d) => e._zod.parse(d, l));
      }
      return e._zod.parse(h, l);
    };
    e._zod.run = (a, c) => {
      if (c.skipChecks)
        return e._zod.parse(a, c);
      if (c.direction === "backward") {
        const h = e._zod.parse({ value: a.value, issues: [] }, { ...c, skipChecks: !0 });
        return h instanceof Promise ? h.then((d) => r(d, a, c)) : r(h, a, c);
      }
      const l = e._zod.parse(a, c);
      if (l instanceof Promise) {
        if (c.async === !1)
          throw new bn();
        return l.then((h) => i(h, o, c));
      }
      return i(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Tc(this, "~standard", Nc(this));
  },
  set "~standard"(e) {
    on(this, "~standard", e);
  }
}), Lc = (e, t) => e.issues.length ? { issues: e.issues.map((n) => sn(n, t, je())) } : { value: e.value };
async function Zd(e, t) {
  const n = { async: !0 };
  return Lc(await e._zod.run({ value: t, issues: [] }, n), n);
}
function Nc(e) {
  return {
    validate: (t) => {
      const n = { async: !1 };
      try {
        const s = e._zod.run({ value: t, issues: [] }, n);
        if (!(s instanceof Promise))
          return Lc(s, n);
      } catch {
      }
      return Zd(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const Bi = /* @__PURE__ */ L("$ZodString", (e, t) => {
  zt.init(e, t), e._zod.pattern = t.pattern ?? yd, e._zod.parse = (n, s) => {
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
}), Ot = /* @__PURE__ */ L("$ZodStringFormat", (e, t) => {
  $o.init(e, t), Bi.init(e, t);
}), Dd = /* @__PURE__ */ L("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = sd), Ot.init(e, t);
}), Fd = /* @__PURE__ */ L("$ZodUUID", (e, t) => {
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
    t.pattern ?? (t.pattern = vr(s));
  } else
    t.pattern ?? (t.pattern = vr());
  Ot.init(e, t);
}), Wd = /* @__PURE__ */ L("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = od), Ot.init(e, t);
}), Zc = 1, Ys = 2;
function Dc(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function Gd(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? Dc(e) || Ys : Hd(e, t);
}
function Hd(e, t) {
  if (!t.normalize && t.protocol?.source === fd.source && !/^https?:\/\//i.test(e))
    return Zc;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(e) ?? Ys;
    }
    return new URL(e);
  } catch {
    return Ys;
  }
}
const Bd = /[\t\n\r]/g;
function yr(e) {
  return e.replace(Bd, "");
}
function Ud(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function Vd(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const qd = /* @__PURE__ */ L("$ZodURL", (e, t) => {
  Ot.init(e, t), e._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Gd(s, t);
      if (o === Zc) {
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
      if (o === Ys) {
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
        n.value = yr(s);
        return;
      }
      t.hostname && !Ud(o, t.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !Vd(o, t.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), n.value = t.normalize ? o.href : yr(s);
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
}), Xd = /* @__PURE__ */ L("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = rd()), Ot.init(e, t);
}), Yd = /* @__PURE__ */ L("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? td : ed(t.length)), Ot.init(e, t);
}), Kd = /* @__PURE__ */ L("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = Xu), Ot.init(e, t);
}), Jd = /* @__PURE__ */ L("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = Yu), Ot.init(e, t);
}), Qd = /* @__PURE__ */ L("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = Ku), Ot.init(e, t);
}), tf = /* @__PURE__ */ L("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = Ju), Ot.init(e, t);
}), ef = /* @__PURE__ */ L("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = Qu), Ot.init(e, t);
}), nf = /* @__PURE__ */ L("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = vd(t)), Ot.init(e, t);
}), sf = /* @__PURE__ */ L("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = gd), Ot.init(e, t);
}), of = /* @__PURE__ */ L("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = bd(t)), Ot.init(e, t);
}), rf = /* @__PURE__ */ L("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = nd), Ot.init(e, t);
}), af = /* @__PURE__ */ L("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = ad), Ot.init(e, t);
}), cf = /^[0-9a-fA-F:.]+$/;
function Fc(e) {
  return cf.test(e) ? Dc(`http://[${e}]`) : !1;
}
const lf = /* @__PURE__ */ L("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = cd), Ot.init(e, t), e._zod.check = (n) => {
    Fc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), hf = /* @__PURE__ */ L("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = ld), Ot.init(e, t);
});
function uf(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [n, s] = t;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : Fc(n);
}
const df = /* @__PURE__ */ L("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = hd), Ot.init(e, t), e._zod.check = (n) => {
    uf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
});
function Wc(e) {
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
const Gc = /^[0-9a-zA-Z+/]*={0,2}$/, ff = /* @__PURE__ */ L("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = Gc), Ot.init(e, t), e._zod.check = (n) => {
    Wc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Ui = /^[A-Za-z0-9_-]*$/;
function pf(e) {
  if (!Ui.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return Wc(n);
}
const mf = /* @__PURE__ */ L("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = Ui), Ot.init(e, t), e._zod.check = (n) => {
    pf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), gf = /* @__PURE__ */ L("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = pd), Ot.init(e, t);
});
function bf(e, t = null) {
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
const vf = /* @__PURE__ */ L("$ZodJWT", (e, t) => {
  Ot.init(e, t), e._zod.check = (n) => {
    bf(n.value, t.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Hc = /* @__PURE__ */ L("$ZodNumber", (e, t) => {
  zt.init(e, t), e._zod.pattern = Gi, e._zod.parse = (n, s) => {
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
}), yf = /* @__PURE__ */ L("$ZodNumberFormat", (e, t) => {
  _d.init(e, t), Hc.init(e, t);
}), wf = /* @__PURE__ */ L("$ZodBoolean", (e, t) => {
  zt.init(e, t), e._zod.pattern = xd, e._zod.parse = (n, s) => {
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
}), xf = /* @__PURE__ */ L("$ZodNull", (e, t) => {
  zt.init(e, t), e._zod.pattern = kd, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), kf = /* @__PURE__ */ L("$ZodUnknown", (e, t) => {
  zt.init(e, t), e._zod.parse = (n) => n;
}), $f = /* @__PURE__ */ L("$ZodNever", (e, t) => {
  zt.init(e, t), e._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: e
  }), n);
});
function Mf(e, t) {
  const n = pr(e._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((i) => i[0])), o = e._zod.parse;
  e._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > s && !r?.skipChecks && r?.direction !== "backward") {
      for (const [c, l] of pr(e._zod.def.checks))
        if (a > c && l._zod.def.when(i)) {
          const h = i.issues.length;
          return l._zod.check(i), i.issues[h].continue = !1, si(i.issues, h, e), i;
        }
    }
    return o(i, r);
  };
}
const Sf = (e) => Array.isArray(e) ? e.length : -1;
function wr(e, t, n) {
  e.issues.length && t.issues.push(...Rn(n, e.issues)), t.value[n] = e.value;
}
const _f = /* @__PURE__ */ L("$ZodArray", (e, t) => {
  zt.init(e, t);
  const n = Ee.memoizer;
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
        r.push(h.then((d) => wr(d, s, c)));
      else if (wr(h, s, c), a && h.issues.length !== 0 && Ne(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  }, Mf(e, Sf);
});
function Ks(e, t, n, s, o, i) {
  const r = n in s, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...Rn(n, e.issues));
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
const Ef = [];
function Bc(e) {
  const t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), s = n.length ? n : Ef, o = s.length ? [...t, ...s] : t;
  for (const r of o)
    if (!e.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = lu(e.shape);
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
function Uc(e, t, n, s, o, i, r) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, d = l.optin, u = l.optout;
  let f = 0;
  for (const p in t) {
    if (r && n.issues.length !== f) {
      if (Ne(n, f))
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
    m instanceof Promise ? e.push(m.then((b) => Ks(b, n, p, t, d, u))) : Ks(m, n, p, t, d, u);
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
const zf = /* @__PURE__ */ L("$ZodObject", (e, t) => {
  zt.init(e, t);
  const n = Object.getOwnPropertyDescriptor(t, "shape"), s = n?.get ? n.get.raw : t.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(t, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(t, "shape", { get: l });
  }
  const o = Ci(() => Bc(t));
  kt(e, "propValues", (l) => {
    const h = l.def.shape, d = {};
    for (const u in h) {
      const f = h[u]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(d, u) || cn(d, u, /* @__PURE__ */ new Set());
        for (const p of f.values)
          d[u].add(p);
        f.optin !== void 0 && d[u].add(void 0);
      }
    }
    return d;
  });
  const i = qs, r = t.catchall;
  let a;
  const c = Ee.memoizer;
  c?.attach(e), e._zod.parse = (l, h) => {
    a ?? (a = o.value);
    const d = l.value;
    if (!i(d))
      return l.issues.push({
        expected: "object",
        code: "invalid_type",
        input: d,
        inst: e
      }), l;
    l.value = c ? c.alloc(e, l, {}, h) : {};
    const u = [], f = a.shape, p = h?.abortEarly;
    let m = l.issues.length;
    for (const b of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (Ne(l, m))
          break;
        m = l.issues.length;
      }
      if (b === "__proto__")
        continue;
      const g = f[b], w = g._zod.optin, $ = g._zod.optout, v = g._zod.run({ value: d[b], issues: [] }, h);
      v instanceof Promise ? u.push(v.then((x) => Ks(x, l, b, d, w, $))) : Ks(v, l, b, d, w, $);
    }
    return r ? Uc(u, d, l, h, o.value, e, p === !0) : u.length ? Promise.all(u).then(() => l) : l;
  };
}), Of = /* @__PURE__ */ L("$ZodObjectJIT", (e, t) => {
  zf.init(e, t);
  const n = e._zod.parse, s = Ci(() => Bc(t)), o = Ee.memoizer, i = (f) => {
    const p = s.value, m = p.symbolKeys, b = new Ld(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: m }), g = (x) => `shape[${x}]._zod.run({ value: input[${x}], issues: [] }, ctx)`, w = (x, M) => `
          let ${x}_ab = false;
          for (let i = 0; i < ${x}.issues.length; i++) {
            const iss = ${x}.issues[i];
            iss.path = iss.path ? [${M}, ...iss.path] : [${M}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${x}_ab = true;
          }
          if (${x}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    b.write("const input = payload.value;");
    const $ = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const x of p.allKeys)
      $[x] = `key_${v++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const x of p.allKeys) {
      if (x === "__proto__")
        continue;
      const M = $[x], O = typeof x == "symbol" ? `syms[${m.indexOf(x)}]` : iu(x), S = `${O} in input`, T = f[x], _ = T?._zod?.optin, A = _ !== void 0, P = T?._zod?.optout === "optional";
      if (b.write(`const ${M} = ${g(O)};`), A && P) {
        const G = _ === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        b.write(`
        const ${M}_present = ${S};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${w(M, O)}
          }

          if (${G}) {
            newResult[${O}] = ${M}.value;
          }
        }

      `);
      } else A ? (b.write(`
        if (${M}.issues.length) {${w(M, O)}
        }
      `), _ === "defaulted" ? b.write(`newResult[${O}] = ${M}.value;`) : b.write(`
        if (${M}.value !== undefined || ${S}) {
          newResult[${O}] = ${M}.value;
        }
      `)) : b.write(`
        const ${M}_present = ${S};
        if (${M}.issues.length) {${w(M, O)}
        }
        if (!${M}_present && !${M}.issues.length) {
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

        if (${M}_present) {
          newResult[${O}] = ${M}.value;
        }

      `);
    }
    return b.write("payload.value = newResult;"), b.write("return payload;"), b.compile();
  };
  let r;
  const a = qs, c = !Ee.jitless, h = c && au.value, d = t.catchall;
  let u;
  e._zod.parse = (f, p) => {
    u ?? (u = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), d ? Uc([], m, f, p, u, e, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: e
    }), f);
  };
});
function xr(e, t, n, s) {
  for (const i of e)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = e.filter((i) => !Ne(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: n,
    errors: e.map((i) => i.issues.map((r) => sn(r, s, je())))
  }), t);
}
const Tf = /* @__PURE__ */ L("$ZodUnion", (e, t) => {
  zt.init(e, t), kt(e, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), kt(e, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), kt(e, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), kt(e, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => ji(i.source)).join("|")})$`);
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
    return i ? Promise.all(r).then((a) => xr(a, s, e, o)) : xr(r, s, e, o);
  };
}), Rf = /* @__PURE__ */ L("$ZodIntersection", (e, t) => {
  zt.init(e, t), e._zod.parse = (n, s) => {
    const o = n.value, i = t.left._zod.run({ value: o, issues: [] }, s), r = t.right._zod.run({ value: o, issues: [] }, s);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([c, l]) => kr(n, c, l)) : kr(n, i, r);
  };
});
function ii(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (Nn(e) && Nn(t)) {
    const n = Object.keys(t), s = Object.keys(e).filter((i) => n.indexOf(i) !== -1), o = { ...e, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of s) {
      if (i === "__proto__")
        continue;
      const r = ii(e[i], t[i]);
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
      const o = e[s], i = t[s], r = ii(o, i);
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
function kr(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  let o;
  const i = /* @__PURE__ */ new Map(), r = (l, h) => {
    let d;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      o ?? (o = l), d = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const u = String(l.path[0]);
      i.has(u) || i.set(u, l), d = [u];
    } else
      return !1;
    for (const u of d)
      s.has(u) || s.set(u, {}), s.get(u)[h] = !0;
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
  const c = ii(t.value, n.value);
  if (!c.valid) {
    if (Ne(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return e.value = c.data, e;
}
const Af = /* @__PURE__ */ L("$ZodRecord", (e, t) => {
  zt.init(e, t);
  const n = Ee.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const i = s.value;
    if (!Nn(i))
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
          const d = t.keyType._zod.run({ value: h, issues: [] }, o);
          if (d instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (d.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: d.issues.map((p) => sn(p, o, je())),
              input: h,
              path: [h],
              inst: e
            });
            continue;
          }
          const u = d.value;
          if (u === "__proto__")
            continue;
          const f = t.valueType._zod.run({ value: i[h], issues: [] }, o);
          f instanceof Promise ? r.push(f.then((p) => {
            p.issues.length && s.issues.push(...Rn(h, p.issues)), s.value[u] = p.value;
          })) : (f.issues.length && s.issues.push(...Rn(h, f.issues)), s.value[u] = f.value);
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
        if (typeof l == "string" && Gi.test(l) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? s.value[l] = i[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => sn(p, o, je())),
            input: l,
            path: [l],
            inst: e
          });
          continue;
        }
        const u = h.value;
        if (u === "__proto__")
          continue;
        const f = t.valueType._zod.run({ value: i[l], issues: [] }, o);
        f instanceof Promise ? r.push(f.then((p) => {
          p.issues.length && s.issues.push(...Rn(l, p.issues)), s.value[u] = p.value;
        })) : (f.issues.length && s.issues.push(...Rn(l, f.issues)), s.value[u] = f.value);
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
}), Pf = /* @__PURE__ */ L("$ZodEnum", (e, t) => {
  zt.init(e, t);
  const n = ei(t.entries), s = new Set(n);
  e._zod.values = s, kt(e, "pattern", (o) => {
    const i = ei(o.def.entries).filter((r) => cu.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => Zn(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, i) => {
    const r = o.value;
    return s.has(r) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: r,
      inst: e
    }), o;
  };
}), If = /* @__PURE__ */ L("$ZodLiteral", (e, t) => {
  zt.init(e, t);
  const n = new Set(t.values);
  e._zod.values = n, kt(e, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? Zn(i) : i ? Zn(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (s, o) => {
    const i = s.value;
    return n.has(i) || s.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: e
    }), s;
  };
}), Cf = /* @__PURE__ */ L("$ZodTransform", (e, t) => {
  zt.init(e, t), e._zod.optin = "optional", Ee.memoizer?.guard(e), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ac(e.constructor.name);
    const o = t.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (n.value = r, n));
    if (o instanceof Promise)
      throw new bn();
    return n.value = o, n;
  };
});
function $r(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const Vc = /* @__PURE__ */ L("$ZodOptional", (e, t) => {
  zt.init(e, t), kt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", kt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), kt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${ji(s.source)})?$`) : void 0;
  }), e._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return n;
      const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((i) => $r(n, i)) : $r(n, o);
    }
    return t.innerType._zod.run(n, s);
  };
}), jf = /* @__PURE__ */ L("$ZodExactOptional", (e, t) => {
  Vc.init(e, t), kt(e, "values", (n) => n.def.innerType._zod.values), kt(e, "pattern", (n) => n.def.innerType._zod.pattern), e._zod.parse = (n, s) => t.innerType._zod.run(n, s);
}), Lf = /* @__PURE__ */ L("$ZodNullable", (e, t) => {
  zt.init(e, t), kt(e, "optin", (n) => n.def.innerType._zod.optin), kt(e, "optout", (n) => n.def.innerType._zod.optout), kt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${ji(s.source)}|null)$`) : void 0;
  }), kt(e, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), e._zod.parse = (n, s) => n.value === null ? n : t.innerType._zod.run(n, s);
}), Nf = /* @__PURE__ */ L("$ZodDefault", (e, t) => {
  zt.init(e, t), e._zod.optin = "defaulted", kt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = t.defaultValue, n;
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Mr(i, t)) : Mr(o, t);
  };
});
function Mr(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const Zf = /* @__PURE__ */ L("$ZodPrefault", (e, t) => {
  zt.init(e, t), e._zod.optin = "defaulted", kt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = t.defaultValue), t.innerType._zod.run(n, s));
}), Df = /* @__PURE__ */ L("$ZodNonOptional", (e, t) => {
  zt.init(e, t), kt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (n, s) => {
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Sr(i, e)) : Sr(o, e);
  };
});
function Sr(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function _r(e, t, n, s) {
  return t.issues.length ? (e.value = n.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => sn(o, s, je()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const Ff = /* @__PURE__ */ L("$ZodCatch", (e, t) => {
  zt.init(e, t), kt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), kt(e, "optout", (n) => n.def.innerType._zod.optout), kt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((i) => _r(n, i, t, s)) : _r(n, o, t, s);
  };
}), Wf = /* @__PURE__ */ L("$ZodPipe", (e, t) => {
  zt.init(e, t), kt(e, "values", (n) => n.def.in._zod.values), kt(e, "optin", (n) => n.def.in._zod.optin), kt(e, "optout", (n) => n.def.out._zod.optout), kt(e, "propValues", (n) => n.def.in._zod.propValues), e._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const i = t.out._zod.run(n, s);
      return i instanceof Promise ? i.then((r) => ys(r, t.in, s)) : ys(i, t.in, s);
    }
    const o = t.in._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => ys(i, t.out, s)) : ys(o, t.out, s);
  };
});
function ys(e, t, n) {
  return e.issues.some((s) => s.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, n);
}
const Gf = /* @__PURE__ */ L("$ZodReadonly", (e, t) => {
  zt.init(e, t), kt(e, "propValues", (n) => n.def.innerType._zod.propValues), kt(e, "values", (n) => n.def.innerType._zod.values), kt(e, "optin", (n) => n.def.innerType?._zod?.optin), kt(e, "optout", (n) => n.def.innerType?._zod?.optout), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(Er) : Er(o);
  };
});
function Er(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const Hf = /* @__PURE__ */ L("$ZodCustom", (e, t) => {
  de.init(e, t), zt.init(e, t), e._zod.parse = (n, s) => n, e._zod.check = (n) => {
    const s = n.value, o = t.fn(s);
    if (o instanceof Promise)
      return o.then((i) => zr(i, n, s, e));
    zr(o, n, s, e);
  };
});
function zr(e, t, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), t.issues.push(ls(o));
  }
}
class Bf extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const ri = "~memo", Or = [];
function qc(e) {
  return e !== null && typeof e == "object";
}
function Zo(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const Xc = /* @__PURE__ */ new WeakMap(), es = 0, Ls = 1, os = 2;
function Ns(e, t, n) {
  const s = Xc.get(e);
  if (s !== void 0)
    return s ? os : es;
  if (t.has(e))
    return os;
  t.add(e);
  let o = es;
  const i = (h) => {
    if (o !== os && h?._zod) {
      const d = Ns(h, t);
      d > o && (o = d);
    }
  }, r = (h, d) => {
    let u = es;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Ls : p.value?._zod ? Ns(p.value, t) : es;
      m > u && (u = m);
    }
    return u;
  }, a = (h) => {
    h > o && (o = h);
  }, c = e._zod.def;
  switch (c.type) {
    case "object": {
      const h = kc(c);
      a(h ? r(h) : Ls), i(c.catchall);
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
      a(h ? Ns(h, t) : Ls);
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
        const d = Object.getOwnPropertyDescriptor(c, h);
        if (!d || d.get)
          continue;
        const u = d.value;
        if (!(!u || typeof u != "object")) {
          if (u._zod)
            i(u);
          else if (Array.isArray(u))
            for (const f of u)
              i(f);
        }
      }
  }
  return t.delete(e), Uf(e, o);
}
function Uf(e, t) {
  return t !== Ls && Xc.set(e, t === os), t;
}
function Vf(e, t) {
  let n = e.buckets.get(t);
  return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
let ws;
const xs = [], qf = {
  alloc(e, t, n) {
    const s = ws;
    if (!s)
      return n;
    ws = void 0;
    const o = { value: n, issues: null };
    return s.set(t.value, o), xs.push(o), n;
  },
  guard(e) {
    var t;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const n = e._zod.parse, s = (o, i) => {
        if (i.direction !== "backward" && Yf(i, o.value))
          throw new Bf();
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
          const g = Ns(e, /* @__PURE__ */ new Set());
          if (g === es)
            return e._zod.parse = r, e._zod.run === a && (e._zod.run = r), r(c, l);
          g === os || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!qc(h))
          return r(c, l);
        let d = l[ri];
        d || (d = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[ri] = d);
        let u;
        o === l ? u = i : (u = Vf(d, e), o = l, i = u);
        const f = u.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...Zo(f.issues)) : (c.memo = !0, d.backEdges ?? (d.backEdges = /* @__PURE__ */ new WeakSet()), d.backEdges.add(f.value)), c;
        ws = u;
        const p = xs.length, m = r(c, l);
        ws = void 0;
        const b = xs.length > p ? xs.pop() : void 0;
        return m instanceof Promise ? m.then((g) => (b && (b.issues = g.issues.length ? Zo(g.issues) : Or), g)) : (b && (b.issues = m.issues.length ? Zo(m.issues) : Or), m);
      };
      e._zod.parse = a, e._zod.run === r && (e._zod.run = a);
    });
  }
};
function Xf() {
  return qf;
}
function Yf(e, t) {
  const n = e[ri]?.backEdges;
  return n !== void 0 && qc(t) && n.has(t);
}
const Kf = () => {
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
        const r = o(i.expected), a = yu(i.input), c = o(a, i.input);
        return `Invalid input: expected ${r}, received ${c}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${Ec(i.values[0])}` : `Invalid option: expected one of ${dr(i.values, "|")}`;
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
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${dr(i.keys, ", ")}`;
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
function Jf() {
  return {
    localeError: Kf()
  };
}
var Tr;
class Qf {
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
function tp() {
  return new Qf();
}
(Tr = globalThis).__zod_globalRegistry ?? (Tr.__zod_globalRegistry = tp());
const ns = globalThis.__zod_globalRegistry;
function Yc(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function ep(e, t) {
  return new e(Yc({ type: "string", ...ot(t) }));
}
// @__NO_SIDE_EFFECTS__
function np(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function sp(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function op(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ip(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function rp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ap(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function cp(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function lp(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function hp(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function up(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function dp(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function fp(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function pp(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function mp(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function gp(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function bp(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function vp(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yp(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wp(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xp(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kp(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function $p(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Mp(e, t) {
  return new e({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Sp(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _p(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ep(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function zp(e, t) {
  return new e(Yc({ type: "number", checks: [], ...ot(t) }));
}
// @__NO_SIDE_EFFECTS__
function Op(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Tp(e, t) {
  return new e({
    type: "boolean",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rp(e, t) {
  return new e({
    type: "null",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ap(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Pp(e, t) {
  return new e({
    type: "never",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rr(e, t) {
  return new Cc({
    check: "less_than",
    ...ot(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Do(e, t) {
  return new Cc({
    check: "less_than",
    ...ot(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ar(e, t) {
  return new jc({
    check: "greater_than",
    ...ot(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Fo(e, t) {
  return new jc({
    check: "greater_than",
    ...ot(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Pr(e, t) {
  return new Sd({
    check: "multiple_of",
    ...ot(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function Kc(e, t) {
  return new Ed({
    check: "max_length",
    ...ot(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Js(e, t) {
  return new zd({
    check: "min_length",
    ...ot(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Jc(e, t) {
  return new Od({
    check: "length_equals",
    ...ot(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function Ip(e, t) {
  return new Td({
    check: "string_format",
    format: "regex",
    ...ot(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function Cp(e) {
  return new Rd({
    check: "string_format",
    format: "lowercase",
    ...ot(e)
  });
}
// @__NO_SIDE_EFFECTS__
function jp(e) {
  return new Ad({
    check: "string_format",
    format: "uppercase",
    ...ot(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lp(e, t) {
  return new Pd({
    check: "string_format",
    format: "includes",
    ...ot(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function Np(e, t) {
  return new Id({
    check: "string_format",
    format: "starts_with",
    ...ot(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Zp(e, t) {
  return new Cd({
    check: "string_format",
    format: "ends_with",
    ...ot(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Hn(e) {
  return new jd({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function Dp(e) {
  return /* @__PURE__ */ Hn((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function Fp() {
  return /* @__PURE__ */ Hn((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function Wp() {
  return /* @__PURE__ */ Hn((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Gp() {
  return /* @__PURE__ */ Hn((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Hp() {
  return /* @__PURE__ */ Hn((e) => ru(e));
}
// @__NO_SIDE_EFFECTS__
function Bp(e, t, n) {
  return new e({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...ot(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Up(e, t, n) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...ot(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Vp(e, t) {
  const n = /* @__PURE__ */ qp((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(ls(o, s.value, n._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = s.value), i.inst ?? (i.inst = n), i.continue ?? (i.continue = !n._zod.def.abort), s.issues.push(ls(i));
    }
  }, e(s.value, s)), t);
  return n;
}
// @__NO_SIDE_EFFECTS__
function qp(e, t) {
  const n = new de({
    check: "custom",
    ...ot(t)
  });
  return n._zod.check = e, n;
}
function is(e, ...t) {
  for (const n of t)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && cn(e, s, n[s]);
  return e;
}
function Qc(e) {
  let t = e?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: e.processors ?? {},
    metadataRegistry: e?.metadata ?? ns,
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
function rn(e, t, n, s, o) {
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: s.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(n, i), !0;
}
function Wt(e, t, n = { path: [], schemaPath: [] }) {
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
      const u = r.schema, f = t.processors[o.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      f(e, t, u, h);
    }
    const d = e._zod.parent;
    d && (r.ref || (r.ref = d), Wt(d, t, h), t.seen.get(d).isParent = !0);
  }
  const c = t.metadataRegistry.get(e);
  return c && is(r.schema, c), t.io === "input" && ce(e) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((s = r.schema).default ?? (s.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(e).schema;
}
function Ir(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function tl(e, t) {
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
      const d = e.external.registry.get(r[0])?.id, u = e.external.uri ?? ((p) => p);
      if (d)
        return { ref: u(d) };
      const f = r[1].defId ?? r[1].schema.id ?? `schema${e.counter++}`;
      return r[1].defId = f, { defId: f, ref: `${u("__shared")}#/${a}/${Ir(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (r[1] === n && !r[1].schema.id)
      return { ref: c };
    const h = r[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: l + Ir(h) };
  }, i = (r) => {
    if (r[1].schema.$ref)
      return;
    const a = r[1], { ref: c, defId: l } = o(r);
    a.def = { ...a.schema }, l && (a.defId = l);
    const h = a.schema;
    for (const d in h)
      delete h[d];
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
function el(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const n = [];
  for (const s of t) {
    if (!s || typeof s != "object")
      return;
    el(s);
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
const nl = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Cr = ["oneOf", "anyOf"];
function jr(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function ai(e) {
  const t = [];
  for (const i of e) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!nl.has(r))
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
        const h = l.properties?.[r] ?? jr(l);
        h != null && (a.some((d) => JSON.stringify(d) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : ai(a) ?? { allOf: a };
      cn(n, r, c);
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
      const a = jr(r);
      a && !i.some((c) => JSON.stringify(c) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function Xp(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of nl)
    if (o in e)
      return;
  const n = t.filter((o) => Cr.some((i) => Array.isArray(o[i])));
  let s = null;
  if (!n.length)
    s = ai(t);
  else {
    const o = n[0], i = Cr.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((c) => c !== o), a = o[i].map((c) => ai([...r, c]));
    if (a.some((c) => !c))
      return;
    s = { [i]: a };
  }
  s && (delete e.allOf, is(e, s));
}
function sl(e, t) {
  const n = e.seen.get(t);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const s = (a) => {
    const c = e.seen.get(a);
    if (c.ref === null)
      return;
    const l = c.def ?? c.schema, h = { ...l }, d = c.ref;
    if (c.ref = null, d) {
      s(d);
      const f = e.seen.get(d), p = f.schema;
      if (p.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : is(l, p), is(l, h), a._zod.parent === d)
        for (const b in l)
          b === "$ref" || b === "allOf" || b in h || delete l[b];
      if (p.$ref && f.def)
        for (const b in l)
          b === "$ref" || b === "allOf" || b in f.def && JSON.stringify(l[b]) === JSON.stringify(f.def[b]) && delete l[b];
    }
    const u = a._zod.parent;
    if (u && u !== d) {
      s(u);
      const f = e.seen.get(u);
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
        el(a[1].def ?? a[1].schema);
    for (const a of e.deferred)
      a();
    if (e.intersections.length) {
      const a = /* @__PURE__ */ new Map();
      for (const c of e.seen.values())
        for (const l of [c.schema, c.def]) {
          const h = l?.allOf;
          if (!Array.isArray(h))
            continue;
          const d = a.get(h);
          d ? d.push(l) : a.set(h, [l]);
        }
      for (const c of e.intersections)
        for (const l of a.get(c) ?? [])
          Xp(l);
    }
  }
  const o = {};
  if (e.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
    const a = e.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = e.external.uri(a);
  }
  is(o, n.defId ? n.schema : n.def ?? n.schema);
  const i = e.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, cn(r, c.defId, c.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(r).length > 0 && (e.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: Qs(t, "input", e.processors),
          output: Qs(t, "output", e.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function ce(e, t) {
  const n = t ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(e))
    return !1;
  n.seen.add(e);
  const s = e._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return ce(s.element, n);
  if (s.type === "set")
    return ce(s.valueType, n);
  if (s.type === "lazy")
    return ce(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return ce(s.innerType, n);
  if (s.type === "intersection")
    return ce(s.left, n) || ce(s.right, n);
  if (s.type === "record" || s.type === "map")
    return ce(s.keyType, n) || ce(s.valueType, n);
  if (s.type === "pipe")
    return e._zod.traits.has("$ZodCodec") ? !0 : ce(s.in, n) || ce(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (ce(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (ce(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (ce(o, n))
        return !0;
    return !!(s.rest && ce(s.rest, n));
  }
  return !1;
}
const Yp = (e, t = {}) => (n) => {
  const s = Qc({ ...n, processors: t });
  return Wt(e, s), tl(s, e), sl(s, e);
}, Qs = (e, t, n = {}) => (s) => {
  const { libraryOptions: o, target: i } = s ?? {}, r = Qc({ ...o ?? {}, target: i, io: t, processors: n });
  return Wt(e, r), tl(r, e), sl(r, e);
}, Dn = (e, t, n) => {
  (e[t] === void 0 || n > e[t]) && (e[t] = n);
}, Fn = (e, t, n) => {
  (e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Lr = (e, t) => {
  Dn(e, "minimum", t), Fn(e, "maximum", t);
}, ol = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, il = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, rl = (e, t) => {
  e.mime = e.mime ? e.mime.filter((n) => t.includes(n)) : [...t];
}, al = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Nr = (e, t) => Dn(e, "minimum", t.minimum), Zr = (e, t) => Fn(e, "maximum", t.maximum), Dr = (e) => (t, n) => {
  al(t, n.format);
  const [s, o] = e[n.format];
  Dn(t, "minimum", s), Fn(t, "maximum", o);
}, Kp = {
  greater_than: (e, t) => Dn(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => Fn(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => ol(e, t.value),
  number_format: Dr(zc),
  bigint_format: Dr(hu),
  min_length: Nr,
  max_length: Zr,
  length_equals: (e, t) => Lr(e, t.length),
  min_size: Nr,
  max_size: Zr,
  size_equals: (e, t) => Lr(e, t.size),
  string_format: (e, t) => {
    al(e, t.format), t.pattern && il(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => rl(e, t.mime)
};
function _e(e) {
  const t = {}, n = e._zod.def, s = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
  for (const i of s)
    Kp[i._zod.def.check]?.(t, i._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && Dn(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Dn(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Fn(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Fn(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && ol(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && rl(t, o.mime);
  for (const i of o.patterns ?? [])
    il(t, i);
  return t;
}
const Jp = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Qp = /* @__PURE__ */ new Map([
  [Gc, ud],
  [Ui, dd]
]), cl = (e) => Qp.get(e) ?? e, tm = (e, t, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: c, contentEncoding: l, laxFormat: h } = _e(e);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = Jp[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const d = [...c].map(cl);
    d.length === 1 ? o.pattern = d[0].source : d.length > 1 && (o.allOf = [
      ...d.map((u) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: u.source
      }))
    ]);
  }
}, em = (e, t, n, s) => {
  const o = n, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = _e(e);
  o.type = h ? "integer" : "number";
  const d = typeof l == "number" && l >= (i ?? Number.NEGATIVE_INFINITY), u = typeof c == "number" && c <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (d ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof i == "number" && (o.minimum = i), u ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const g of a)
      Number.isFinite(g) && g !== 0 ? p.add(Math.abs(g)) : rn(e, t, o, s, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
    const [m, ...b] = p;
    m !== void 0 && (o.multipleOf = m), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((g) => ({ multipleOf: g }))]);
  }
}, nm = (e, t, n, s) => {
  n.type = "boolean";
}, sm = (e, t, n, s) => {
  t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, om = (e, t, n, s) => {
  n.not = {};
}, im = (e, t, n, s) => {
}, rm = (e, t, n, s) => {
  const o = e._zod.def, i = ei(o.entries);
  if (i.length === 0) {
    n.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), n.enum = i;
}, am = (e, t, n, s) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if (rn(e, t, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if (rn(e, t, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    n.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? n.enum = [r] : n.const = r;
  } else
    i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), i.every((r) => typeof r == "boolean") && (n.type = "boolean"), i.every((r) => r === null) && (n.type = "null"), n.enum = i;
}, cm = (e, t, n, s) => {
  rn(e, t, n, s, "Custom types cannot be represented in JSON Schema");
}, lm = (e, t, n, s) => {
  rn(e, t, n, s, "Transforms cannot be represented in JSON Schema");
}, hm = (e, t, n, s) => {
  const o = n, i = e._zod.def, { minimum: r, maximum: a } = _e(e);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Wt(i.element, t, {
    ...s,
    path: [...s.path, "items"]
  });
};
function to(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? to(t.out) : t.type === "catch" ? to(t.innerType) : e._zod.optin;
}
const um = (e, t, n, s) => {
  const o = n, i = e._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && rn(e, t, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in r)
    cn(o.properties, l, Wt(r[l], t, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(r)) {
    const h = i.shape[l];
    (t.io === "input" ? to(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = Wt(i.catchall, t, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, dm = (e, t, n, s) => {
  const o = e._zod.def, i = o.inclusive === !1, r = o.options.map((a, c) => Wt(a, t, {
    ...s,
    path: [...s.path, i ? "oneOf" : "anyOf", c]
  }));
  i ? n.oneOf = r : n.anyOf = r;
}, fm = (e, t, n, s) => {
  const o = e._zod.def, i = Wt(o.left, t, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), r = Wt(o.right, t, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(i) ? i.allOf : [i],
    ...a(r) ? r.allOf : [r]
  ];
  n.allOf = c, t.intersections.push(c);
};
function ci(e, t, n) {
  if (t.$ref) {
    if (n.has(t))
      return t;
    n.add(t);
    const p = e.get(t)?.def;
    if (!p)
      return t;
    const m = ci(e, p, n);
    return m === p ? t : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = t[p];
    if (!Array.isArray(m))
      continue;
    const b = m.map((g) => ci(e, g, n));
    b.some((g, w) => g !== m[w]) && (t = { ...t, [p]: b });
  }
  const s = Array.isArray(t.type) ? t.type : [t.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: d, id: u, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (s.includes("number") ? Gi : wd).source)), f;
}
const li = /* @__PURE__ */ new WeakMap();
function pm(e) {
  const t = /* @__PURE__ */ new Map();
  for (const s of e.seen.values())
    s.def && !t.has(s.schema) && t.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of li.get(e) ?? []) {
    const o = e.seen.get(s), i = (o?.def ?? o?.schema)?.propertyNames;
    if (!i || i === !0 || n.has(i))
      continue;
    const r = ci(t, i, /* @__PURE__ */ new Set());
    r !== i && n.set(i, r);
  }
  if (n.size)
    for (const s of e.seen.values())
      for (const o of [s.schema, s.def]) {
        const i = o && n.get(o.propertyNames);
        i && (o.propertyNames = i);
      }
}
const mm = (e, t, n, s) => {
  const o = n, i = e._zod.def;
  o.type = "object";
  const r = i.keyType, a = _e(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = Wt(i.valueType, t, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const d of a)
      cn(o.patternProperties, cl(d).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = Wt(i.keyType, t, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = li.get(t);
      h || (h = [], li.set(t, h), t.deferred.push(() => pm(t))), h.push(e);
    }
    o.additionalProperties = Wt(i.valueType, t, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = r._zod.values, l = t.io === "input" && to(i.valueType) !== void 0;
  if (c && !i.partial && !l) {
    const h = [...c].filter((d) => typeof d == "string" || typeof d == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, gm = (e, t, n, s) => {
  const o = e._zod.def, i = Wt(o.innerType, t, s), r = t.seen.get(e);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, n.nullable = !0) : n.anyOf = [i, { type: "null" }];
}, bm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Vi = /* @__PURE__ */ Symbol();
function ll(e, t, n, s, o) {
  let i = !1;
  const r = JSON.stringify(e, (a, c) => typeof c != "bigint" ? c : (i = !0, null));
  return i ? (rn(t, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Vi) : JSON.parse(r);
}
const vm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  const r = ll(o.defaultValue, e, t, n, s);
  r !== Vi && (n.default = r);
}, ym = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = ll(o.defaultValue, e, t, n, s);
  r !== Vi && (n._prefault = r);
}, wm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    rn(e, t, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = r;
}, xm = (e, t, n, s) => {
  const o = e._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  Wt(r, t, s);
  const a = t.seen.get(e);
  a.ref = r;
}, km = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType, n.readOnly = !0;
}, hl = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Fr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function ks(e, t, n) {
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
const $m = (e, t) => {
  Au.init(e, t), e.name = "ZodError";
  const n = Object.getPrototypeOf(e);
  Fr.has(n) || (Fr.add(n), ks(n, "format", (s) => (o) => Cu(s, o)), ks(n, "flatten", (s) => (o) => Iu(s, o)), ks(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, ni, 2);
  }), ks(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, ni, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, $e = /* @__PURE__ */ L("ZodError", $m, void 0, {
  Parent: Error
}), Mm = /* @__PURE__ */ Zi($e), Sm = /* @__PURE__ */ Di($e), _m = /* @__PURE__ */ Fi($e), Em = /* @__PURE__ */ Wi($e), zm = /* @__PURE__ */ Fu($e), Om = /* @__PURE__ */ Wu($e), Tm = /* @__PURE__ */ Gu($e), Rm = /* @__PURE__ */ Hu($e), Am = /* @__PURE__ */ Bu($e), Pm = /* @__PURE__ */ Uu($e), Im = /* @__PURE__ */ Vu($e), Cm = /* @__PURE__ */ qu($e);
function jm() {
  Ee.localeError || je(Jf());
}
function Mo() {
  Ee.memoizer || je({ memoizer: Xf() });
}
const Tt = /* @__PURE__ */ L("ZodType", (e, t) => (jm(), zt.init(e, t), e.def = t, e.type = t.type, e), {
  check(...e) {
    const t = this.def;
    return this.clone(pe(t, {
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
    return ln(this, e, t);
  },
  brand() {
    return this;
  },
  register(e, t) {
    return e.add(this, t), this;
  },
  refine(e, t) {
    return this.check(Ag(e, t));
  },
  superRefine(e, t) {
    return this.check(Pg(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ Hn(e));
  },
  optional() {
    return Br(this);
  },
  exactOptional() {
    return yg(this);
  },
  nullable() {
    return Ur(this);
  },
  nullish() {
    return Br(Ur(this));
  },
  nonoptional(e) {
    return Sg(this, e);
  },
  array() {
    return St(this);
  },
  or(e) {
    return So([this, e]);
  },
  and(e) {
    return mg(this, e);
  },
  transform(e) {
    return Vr(this, vg(e));
  },
  default(e) {
    return kg(this, e);
  },
  prefault(e) {
    return Mg(this, e);
  },
  catch(e) {
    return Eg(this, e);
  },
  pipe(e) {
    return Vr(this, e);
  },
  readonly() {
    return Tg(this);
  },
  describe(e) {
    const t = this.clone();
    return ns.add(t, { description: e }), t;
  },
  meta(...e) {
    if (e.length === 0)
      return ns.get(this);
    const t = this.clone();
    return ns.add(t, e[0]), t;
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
    return Tc(this, "~standard", {
      ...Nc(this),
      jsonSchema: {
        input: Qs(this, "input"),
        output: Qs(this, "output")
      }
    });
  },
  set "~standard"(e) {
    on(this, "~standard", e);
  },
  parse: function e(t, n) {
    return Mm(this, t, n, { callee: e });
  },
  parseAsync: async function e(t, n) {
    return await Sm(this, t, n, { callee: e });
  },
  safeParse(e, t) {
    return _m(this, e, t);
  },
  async safeParseAsync(e, t) {
    return Em(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    on(this, "spa", e);
  },
  validate(e, t) {
    return Nu(this, e, t);
  },
  validateAsync(e, t) {
    return Du(this, e, t);
  },
  encode: function e(t, n) {
    return zm(this, t, n, { callee: e });
  },
  decode: function e(t, n) {
    return Om(this, t, n, { callee: e });
  },
  encodeAsync: async function e(t, n) {
    return await Tm(this, t, n, { callee: e });
  },
  decodeAsync: async function e(t, n) {
    return await Rm(this, t, n, { callee: e });
  },
  safeEncode(e, t) {
    return Am(this, e, t);
  },
  safeDecode(e, t) {
    return Pm(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return Im(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return Cm(this, e, t);
  },
  toJSONSchema(e) {
    return Yp(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return ns.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), ul = /* @__PURE__ */ L(
  "_ZodString",
  (e, t) => {
    Bi.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => tm(e, n, s);
  },
  /* @__PURE__ */ Rc({
    format: (e) => _e(e).format ?? null,
    minLength: (e) => _e(e).minimum ?? null,
    maxLength: (e) => _e(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ Ip(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ Lp(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ Np(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ Zp(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ Js(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ Kc(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ Jc(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ Js(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ Cp(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ jp(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ Fp());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ Dp(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Wp());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Gp());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Hp());
    }
  })
), Lm = /* @__PURE__ */ L("ZodString", (e, t) => {
  Bi.init(e, t), ul.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ np(Wm, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ cp(Hm, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ $p(ig, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ lp(Bm, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ sp(Gm, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ op($s, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ ip($s, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ rp($s, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ ap($s, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ hp(Um, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ up(Vm, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ dp(qm, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ fp(Xm, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ wp(ng, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ xp(sg, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ pp(Ym, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ mp(Km, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ gp(Jm, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ bp(Qm, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ vp(tg, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ yp(eg, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ kp(og, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ Mp(Nm, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ Sp(Zm, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ _p(Dm, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ Ep(Fm, e));
  }
});
function Ht(e) {
  return /* @__PURE__ */ ep(Lm, e);
}
const Pt = /* @__PURE__ */ L("ZodStringFormat", (e, t) => {
  Ot.init(e, t), ul.init(e, t);
}), Nm = /* @__PURE__ */ L("ZodISODateTime", (e, t) => {
  nf.init(e, t), Pt.init(e, t);
}), Zm = /* @__PURE__ */ L("ZodISODate", (e, t) => {
  sf.init(e, t), Pt.init(e, t);
}), Dm = /* @__PURE__ */ L("ZodISOTime", (e, t) => {
  of.init(e, t), Pt.init(e, t);
}), Fm = /* @__PURE__ */ L("ZodISODuration", (e, t) => {
  rf.init(e, t), Pt.init(e, t);
}), Wm = /* @__PURE__ */ L("ZodEmail", (e, t) => {
  Wd.init(e, t), Pt.init(e, t);
}), Gm = /* @__PURE__ */ L("ZodGUID", (e, t) => {
  Dd.init(e, t), Pt.init(e, t);
}), $s = /* @__PURE__ */ L("ZodUUID", (e, t) => {
  Fd.init(e, t), Pt.init(e, t);
}), Hm = /* @__PURE__ */ L("ZodURL", (e, t) => {
  qd.init(e, t), Pt.init(e, t);
}), Bm = /* @__PURE__ */ L("ZodEmoji", (e, t) => {
  Xd.init(e, t), Pt.init(e, t);
}), Um = /* @__PURE__ */ L("ZodNanoID", (e, t) => {
  Yd.init(e, t), Pt.init(e, t);
}), Vm = /* @__PURE__ */ L("ZodCUID", (e, t) => {
  Kd.init(e, t), Pt.init(e, t);
}), qm = /* @__PURE__ */ L("ZodCUID2", (e, t) => {
  Jd.init(e, t), Pt.init(e, t);
}), Xm = /* @__PURE__ */ L("ZodULID", (e, t) => {
  Qd.init(e, t), Pt.init(e, t);
}), Ym = /* @__PURE__ */ L("ZodXID", (e, t) => {
  tf.init(e, t), Pt.init(e, t);
}), Km = /* @__PURE__ */ L("ZodKSUID", (e, t) => {
  ef.init(e, t), Pt.init(e, t);
}), Jm = /* @__PURE__ */ L("ZodIPv4", (e, t) => {
  af.init(e, t), Pt.init(e, t);
}), Qm = /* @__PURE__ */ L("ZodIPv6", (e, t) => {
  lf.init(e, t), Pt.init(e, t);
}), tg = /* @__PURE__ */ L("ZodCIDRv4", (e, t) => {
  hf.init(e, t), Pt.init(e, t);
}), eg = /* @__PURE__ */ L("ZodCIDRv6", (e, t) => {
  df.init(e, t), Pt.init(e, t);
}), ng = /* @__PURE__ */ L("ZodBase64", (e, t) => {
  ff.init(e, t), Pt.init(e, t);
}), sg = /* @__PURE__ */ L("ZodBase64URL", (e, t) => {
  mf.init(e, t), Pt.init(e, t);
}), og = /* @__PURE__ */ L("ZodE164", (e, t) => {
  gf.init(e, t), Pt.init(e, t);
}), ig = /* @__PURE__ */ L("ZodJWT", (e, t) => {
  vf.init(e, t), Pt.init(e, t);
}), dl = /* @__PURE__ */ L(
  "ZodNumber",
  (e, t) => {
    Hc.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => em(e, n, s, o), e.isFinite = !0;
  },
  /* @__PURE__ */ Rc({
    minValue: (e) => {
      const { minimum: t, exclusiveMinimum: n } = _e(e);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (e) => {
      const { maximum: t, exclusiveMaximum: n } = _e(e);
      return Math.min(t ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (e) => {
      const { isInt: t, multipleOf: n } = _e(e);
      return !!t || !!n?.some(Number.isSafeInteger);
    },
    format: (e) => _e(e).format ?? null
  }, {
    gt(e, t) {
      return this.check(/* @__PURE__ */ Ar(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ Fo(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ Fo(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ Rr(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ Do(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ Do(e, t));
    },
    int(e) {
      return this.check(Wr(e));
    },
    safe(e) {
      return this.check(Wr(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ Ar(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ Fo(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ Rr(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ Do(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ Pr(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ Pr(e, t));
    },
    finite() {
      return this;
    }
  })
);
function qi(e) {
  return /* @__PURE__ */ zp(dl, e);
}
const rg = /* @__PURE__ */ L("ZodNumberFormat", (e, t) => {
  yf.init(e, t), dl.init(e, t);
});
function Wr(e) {
  return /* @__PURE__ */ Op(rg, e);
}
const ag = /* @__PURE__ */ L("ZodBoolean", (e, t) => {
  wf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => nm(e, n, s);
});
function Sn(e) {
  return /* @__PURE__ */ Tp(ag, e);
}
const cg = /* @__PURE__ */ L("ZodNull", (e, t) => {
  xf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => sm(e, n, s);
});
function lg(e) {
  return /* @__PURE__ */ Rp(cg, e);
}
const hg = /* @__PURE__ */ L("ZodUnknown", (e, t) => {
  kf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => im();
});
function hs() {
  return /* @__PURE__ */ Ap(hg);
}
const ug = /* @__PURE__ */ L("ZodNever", (e, t) => {
  $f.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => om(e, n, s);
});
function fl(e) {
  return /* @__PURE__ */ Pp(ug, e);
}
const dg = /* @__PURE__ */ L("ZodArray", (e, t) => {
  Mo(), _f.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hm(e, n, s, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ Js(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ Js(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ Kc(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ Jc(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function St(e, t) {
  return /* @__PURE__ */ Bp(dg, e, t);
}
const pl = /* @__PURE__ */ L("ZodObject", (e, t) => {
  Mo(), Of.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => um(e, n, s, o), Mu(e, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return Me(Object.keys(this._zod.def.shape));
  },
  catchall(e) {
    return this.clone(pe(this._zod.def, { catchall: e }));
  },
  passthrough() {
    return this.clone(pe(this._zod.def, { catchall: hs() }));
  },
  loose() {
    return this.clone(pe(this._zod.def, { catchall: hs() }));
  },
  strict() {
    return this.clone(pe(this._zod.def, { catchall: fl() }));
  },
  strip() {
    return this.clone(pe(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return fu(this, e);
  },
  safeExtend(e) {
    return pu(this, e);
  },
  merge(e) {
    return mu(this, e);
  },
  pick(e) {
    return uu(this, e);
  },
  omit(e) {
    return du(this, e);
  },
  partial(...e) {
    return fr(ml, this, e[0]);
  },
  exactPartial(...e) {
    return fr(gl, this, e[0], "exactPartial");
  },
  required(...e) {
    return gu(bl, this, e[0]);
  }
});
function Lt(e, t) {
  return new pl({
    type: "object",
    shape: e,
    catchall: fl(),
    ...ot(t)
  });
}
function Gr(e, t) {
  return new pl({
    type: "object",
    shape: e,
    catchall: hs(),
    ...ot(t)
  });
}
const fg = /* @__PURE__ */ L("ZodUnion", (e, t) => {
  Tf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => dm(e, n, s, o), e.options = t.options;
});
function So(e, t) {
  return new fg({
    type: "union",
    options: e,
    ...ot(t)
  });
}
const pg = /* @__PURE__ */ L("ZodIntersection", (e, t) => {
  Rf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => fm(e, n, s, o);
});
function mg(e, t) {
  return new pg({
    type: "intersection",
    left: e,
    right: t
  });
}
const Hr = /* @__PURE__ */ L("ZodRecord", (e, t) => {
  Mo(), Af.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => mm(e, n, s, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function eo(e, t, n) {
  return !t || !t._zod ? new Hr({
    type: "record",
    keyType: Ht(),
    valueType: e,
    ...ot(t)
  }) : new Hr({
    type: "record",
    keyType: e,
    valueType: t,
    ...ot(n)
  });
}
const hi = /* @__PURE__ */ L("ZodEnum", (e, t) => {
  Pf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (s, o, i) => rm(e, s, o), e.enum = t.entries, e.options = [...e._zod.values];
  const n = new Set(Object.keys(t.entries));
  e.extract = (s, o) => {
    const i = {};
    for (const r of s)
      if (n.has(r))
        i[r] = t.entries[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new hi({
      ...t,
      checks: [],
      ...ot(o),
      entries: i
    });
  }, e.exclude = (s, o) => {
    const i = { ...t.entries };
    for (const r of s)
      if (n.has(r))
        delete i[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new hi({
      ...t,
      checks: [],
      ...ot(o),
      entries: i
    });
  };
});
function Me(e, t) {
  const n = Array.isArray(e) ? Object.fromEntries(e.map((s) => [s, s])) : e;
  return new hi({
    type: "enum",
    entries: n,
    ...ot(t)
  });
}
const gg = /* @__PURE__ */ L("ZodLiteral", (e, t) => {
  If.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => am(e, n, s, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function Wn(e, t) {
  return new gg({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...ot(t)
  });
}
const bg = /* @__PURE__ */ L("ZodTransform", (e, t) => {
  Mo(), Cf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => lm(e, n, s, o), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ac(e.constructor.name);
    n.addIssue = (i) => {
      if (typeof i == "string")
        n.issues.push(ls(i, n.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = n.value), r.inst ?? (r.inst = e), n.issues.push(ls(r));
      }
    };
    const o = t.transform(n.value, n);
    return o instanceof Promise ? o.then((i) => (n.value = i, n)) : (n.value = o, n);
  };
});
function vg(e) {
  return new bg({
    type: "transform",
    transform: e
  });
}
const ml = /* @__PURE__ */ L("ZodOptional", (e, t) => {
  Vc.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hl(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Br(e) {
  return new ml({
    type: "optional",
    innerType: e
  });
}
const gl = /* @__PURE__ */ L("ZodExactOptional", (e, t) => {
  jf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hl(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function yg(e) {
  return new gl({
    type: "optional",
    innerType: e
  });
}
const wg = /* @__PURE__ */ L("ZodNullable", (e, t) => {
  Lf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => gm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ur(e) {
  return new wg({
    type: "nullable",
    innerType: e
  });
}
const xg = /* @__PURE__ */ L("ZodDefault", (e, t) => {
  Nf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => vm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function kg(e, t) {
  return new xg({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : _c(t);
    }
  });
}
const $g = /* @__PURE__ */ L("ZodPrefault", (e, t) => {
  Zf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ym(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Mg(e, t) {
  return new $g({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : _c(t);
    }
  });
}
const bl = /* @__PURE__ */ L("ZodNonOptional", (e, t) => {
  Df.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => bm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Sg(e, t) {
  return new bl({
    type: "nonoptional",
    innerType: e,
    ...ot(t)
  });
}
const _g = /* @__PURE__ */ L("ZodCatch", (e, t) => {
  Ff.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => wm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function Eg(e, t) {
  return new _g({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : _u(t)
  });
}
const zg = /* @__PURE__ */ L("ZodPipe", (e, t) => {
  Wf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => xm(e, n, s, o), e.in = t.in, e.out = t.out;
});
function Vr(e, t) {
  return new zg({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const Og = /* @__PURE__ */ L("ZodReadonly", (e, t) => {
  Gf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => km(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Tg(e) {
  return new Og({
    type: "readonly",
    innerType: e
  });
}
const Rg = /* @__PURE__ */ L("ZodCustom", (e, t) => {
  Hf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => cm(e, n, s, o);
});
function Ag(e, t = {}) {
  return /* @__PURE__ */ Up(Rg, e, t);
}
function Pg(e, t) {
  return /* @__PURE__ */ Vp(e, t);
}
const Ig = /^[a-z][a-z0-9-]*$/, hn = ["idle", "active", "busy", "ok", "error", "off"], Xi = ["idle", "active", "error", "off"], Fe = ["added", "changed", "removed"], Cg = ["added", "changed", "removed", "none"], re = Ht().regex(Ig).describe("Lowercase letters, digits and hyphens, starting with a letter"), he = Ht().min(1).describe("Id of an object in this scene"), ge = (e) => Ht().min(1).max(e), vl = Lt({
  file: Ht().min(1).describe("Path relative to the repository root"),
  line: qi().int().min(1).optional(),
  symbol: Ht().min(1).optional()
}), yl = eo(Ht().min(X.dataKey.min).max(X.dataKey.max), So([Ht().max(X.valueText.hard), qi(), Sn()])).meta({ maxProperties: X.dataEntries.hard }), jg = Me(Fe), ze = {
  note: ge(X.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: St(vl).max(X.refEntries.hard).optional(),
  data: yl.optional(),
  change: jg.optional().describe("What the work did to this object")
}, Oe = ge(X.label.hard), _o = ge(X.sublabel.hard), Lg = Lt({
  status: Me(hn).nullable().optional(),
  badge: ge(X.badge.hard).nullable().optional(),
  label: Oe.nullable().optional(),
  sublabel: _o.nullable().optional()
}), Ng = Lt({
  at: he,
  text: ge(X.calloutText.hard)
}), Zg = {
  say: ge(X.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ge(X.part.hard).optional().describe("Starts a chapter with this title"),
  title: ge(X.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: St(he).optional(),
  hide: St(he).optional(),
  set: eo(he, Lg).optional(),
  mark: eo(he, Me(Cg)).optional(),
  camera: So([Wn("all"), St(he).min(1)]).optional(),
  focus: St(he).min(1).optional(),
  pulse: St(he).optional(),
  callout: St(Ng).max(X.calloutsPerStep.hard).optional()
}, Yi = ge(X.sceneTitle.hard), wl = ge(X.summary.hard);
function Eo(e, t, n) {
  const s = Lt({ ...Zg, ...n });
  return Lt({
    version: Wn(1).optional(),
    id: re.optional(),
    template: Wn(e),
    title: Yi,
    summary: wl.optional(),
    ...t,
    steps: St(s).min(X.stepsHard.min).max(X.stepsHard.max)
  });
}
const qr = Lt({
  version: Wn(1),
  title: Yi,
  scenes: St(hs()).min(X.scenesHard.min).max(X.scenesHard.max)
}), Xr = Gr({
  version: Wn(1).optional(),
  id: re.optional(),
  template: Ht(),
  title: Yi,
  summary: wl.optional(),
  steps: St(
    Gr({
      say: ge(X.say.hard).optional(),
      part: ge(X.part.hard).optional(),
      title: ge(X.stepTitle.hard).optional()
    })
  ).min(X.stepsHard.min).max(X.stepsHard.max)
});
function kn(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function no(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function R(e) {
  return JSON.stringify(e);
}
function wt(e) {
  return e.map(R).join(", ");
}
function ui(e, t, n = `${t}s`) {
  return `${e} ${e === 1 ? t : n}`;
}
function Dg(e, t) {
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
function Fg(e, t) {
  let n, s = 1 / 0;
  const o = e.toLowerCase();
  for (const r of t) {
    const a = Dg(o, r.toLowerCase());
    a < s && (s = a, n = r);
  }
  if (n === void 0) return;
  const i = Math.max(2, Math.ceil(e.length / 3));
  if (s <= i || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function oe(e, t) {
  const n = Fg(e, t);
  return n === void 0 ? void 0 : `Did you mean ${R(n)}?`;
}
function Wo(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${R(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function xl(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!n) return t;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, i = Number(n[4]) - (n[3]?.length ?? 0);
  if (i >= 0) return `${s}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${s}${o.slice(0, r)}.${o.slice(r)}` : `${s}0.${"0".repeat(-r)}${o}`;
}
function us(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function ss(e) {
  let t = e;
  for (let n = 0; n < 20; n++) {
    const s = us(t);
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
function Yr(e, t) {
  const n = us(e);
  if (n?.type !== "union" || !n.options) return e;
  for (const s of n.options) {
    const o = ss(s), i = us(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function Wg(e, t, n) {
  let s = ss(e), o = n;
  for (const i of t) {
    s = ss(Yr(s, o));
    const r = us(s);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      s = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      s = r.element;
    else if (r.type === "record")
      s = r.valueType;
    else
      return;
    o = kl(o, [i]), s = ss(s);
  }
  return ss(Yr(s, o));
}
function Gg(e, t, n) {
  const s = us(Wg(e, t, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function kl(e, t) {
  let n = e;
  for (const s of t) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function di(e) {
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
function Hg(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Kr(e) {
  const t = [];
  for (const s of e) {
    const o = s[0];
    o && (o.code === "invalid_type" ? t.push(di(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const n = [...new Set(t)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Bg(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${R(t === "" ? "node-1" : t)}.`;
}
const Ug = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function zo(e, t, n, s, o = []) {
  for (const i of e) {
    const r = [...o, ...i.path];
    Vg(i, r, t, n, s);
  }
}
function Vg(e, t, n, s, o) {
  const i = kl(s, t), r = Hg(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = Gg(n, t, s);
      for (const c of e.keys) {
        const h = oe(c, a) ?? (a.length > 0 ? `Allowed fields here: ${wt(a)}.` : void 0);
        o.error([...t, c], `Unknown field ${R(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      i === void 0 ? o.error(t, `Missing required field ${R(r)}.`, `Add ${R(r)} as ${di(e.expected)}.`) : o.error(t, `Expected ${di(e.expected)}, got ${Wo(i)}.`);
      return;
    }
    case "invalid_value": {
      const a = e.values.map((h) => JSON.stringify(h));
      if (i === void 0) {
        o.error(t, `Missing required field ${R(r)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof i == "string" ? oe(i, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${no(Wo(i))} is not allowed for ${R(r)}.`, l);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${R(r)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${R(r)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, Ug[r]) : o.error(t, `${R(r)} must be at least ${String(e.minimum)}.`);
      return;
    }
    case "too_big": {
      if (e.origin === "string") {
        const a = typeof i == "string" ? i.length : 0;
        o.error(t, `${R(r)} is ${String(a)} characters long; the limit is ${String(e.maximum)}.`, "Shorten the text.");
      } else if (e.origin === "array" || e.origin === "set") {
        const a = Array.isArray(i) ? i.length : 0;
        o.error(t, `${R(r)} has ${String(a)} entries; the limit is ${String(e.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(t, `${R(r)} must be at most ${String(e.maximum)}.`);
      return;
    }
    case "invalid_format": {
      e.format === "regex" && typeof i == "string" ? o.error(t, `${R(i)} is not a valid id.`, Bg(i)) : o.error(t, `${R(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        zo(a, n, s, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${R(r)}.`, `Use ${Kr(e.errors)}.`) : o.error(t, `${no(Wo(i))} is not allowed for ${R(r)}.`, `Use ${Kr(e.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(t[t.length - 1]);
      t[t.length - 2] === "data" ? o.error(t, `The key ${R(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(t, a === "" ? "An empty key names no object." : `The key ${R(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(t, e.message);
  }
}
function qg(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Jr(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Ms(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function $l(e, t, n, s) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${wt(Ms(s))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${wt(Ms(s))}.`);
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
      `The template ${R(i)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${wt([...s.drawn.keys()])}.`
    );
    const c = Xr.safeParse(e);
    if (!c.success) {
      zo(c.error.issues, Xr, e, t);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = oe(i, Ms(s));
  t.error(["template"], `Unknown template ${R(i)}.`, `${a ? `${a} ` : ""}Templates: ${wt(Ms(s))}.`);
}
function Xg(e) {
  const { version: t, ...n } = e;
  return { version: 1, ...n };
}
function Yg(e, t, n) {
  const s = qr.safeParse(e);
  if (!s.success && (zo(s.error.issues, qr, e, t), !Array.isArray(e.scenes)))
    return;
  const o = Array.isArray(e.scenes) ? e.scenes : [];
  o.length > X.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(X.scenesRecommended)} reads best.`);
  const i = /* @__PURE__ */ new Map(), r = [];
  if (o.forEach((a, c) => {
    const l = t.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const d = a.id;
      if (d === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof d == "string") {
        const u = i.get(d);
        u !== void 0 ? l.error(["id"], `The scene id ${R(d)} is already used by scenes[${String(u)}].`, "Scene ids are unique within a deck.") : i.set(d, c);
      }
    }
    const h = $l(a, l, !0, n);
    h && r.push(Xg(h));
  }), !(t.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: r };
}
function Kg(e, t) {
  const n = new Ai();
  let s;
  try {
    qg(e) ? s = Yg(e, n, t) : s = $l(e, n, !1, t);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Jg {
  constructor(t, n) {
    this.value = t, this.isDeck = Jr(t);
    const s = Jr(t) ? t.scenes : [t];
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
    return n && (o.retiming = n), xc(this.seeds(t), o);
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
function Qg(e, t) {
  const n = e.width > ee.width, s = e.height > ee.height;
  if (!n && !s) return;
  const o = Math.ceil(e.width), i = Math.ceil(e.height), r = [n ? `${String(o)} label sizes wide (the budget is ${String(ee.width)})` : "", s ? `${String(i)} label sizes high (the budget is ${String(ee.height)})` : ""].filter(Boolean).join(" and "), a = [n ? e.narrower : "", s ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(ee.text)} px in a picture of ${ee.picture}.`, a);
}
function Oo(e) {
  return {
    name: e.name,
    summary: e.summary,
    example: e.example,
    schema: e.schema,
    css: e.css ?? "",
    validate(t, n) {
      const s = e.schema.safeParse(t);
      if (!s.success) {
        zo(s.error.issues, e.schema, t, n.sink);
        return;
      }
      const o = e.normalise(s.data), i = n.sink.errors.length;
      if (e.check(s.data, o, n), n.sink.errors.length > i) return;
      const r = e.size?.(o) ?? null;
      return r && Qg(r, n.sink), o;
    },
    engine(t) {
      return e.engine(t);
    }
  };
}
function Ft(e, t, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && e.warn(t, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function ve(e, t, n) {
  if (Ft(e, [...t, "label"], n.label, X.label, "The label"), Ft(e, [...t, "sublabel"], n.sublabel, X.sublabel, "The sublabel"), Ft(e, [...t, "note"], n.note, X.note, "The note"), n.ref && n.ref.length > X.refEntries.recommended && e.warn([...t, "ref"], `${String(n.ref.length)} code references; up to ${String(X.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > X.dataEntries.hard ? e.error([...t, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(X.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > X.dataEntries.recommended && e.warn([...t, "data"], `"data" has ${String(s.length)} entries; up to ${String(X.dataEntries.recommended)} reads best.`);
    for (const [o, i] of s) {
      const r = String(i);
      r.length > X.valueText.hard ? e.error([...t, "data", o], `The value of ${R(o)} is ${String(r.length)} characters long as text; the limit is ${String(X.valueText.hard)}.`, "Shorten the value.") : r.length > X.valueText.recommended && e.warn([...t, "data", o], `The value of ${R(o)} is ${String(r.length)} characters long; up to ${String(X.valueText.recommended)} reads best.`);
    }
  }
}
function tb(e, t, n) {
  Ft(e, [...t, "say"], n.say, X.say, '"say"'), Ft(e, [...t, "part"], n.part, X.part, '"part"'), Ft(e, [...t, "title"], n.title, X.stepTitle, "The title");
  for (const [o, i] of Object.entries(n.set ?? {}))
    Ft(e, [...t, "set", o, "badge"], i.badge, X.badge, "The badge"), Ft(e, [...t, "set", o, "label"], i.label, X.label, "The label"), Ft(e, [...t, "set", o, "sublabel"], i.sublabel, X.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > X.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(s.length)} callouts in one step; up to ${String(X.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, i) => Ft(e, [...t, "callout", i, "text"], o.text, X.calloutText, "The callout text"));
}
function To(e, t, n) {
  const s = n ? X.stepsInDeckRecommended : X.stepsRecommended;
  (t < s.min || t > s.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function eb(e) {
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
function Je(e, t, n, s, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function nb(e, t) {
  return `${e}->${t}`;
}
function sb(e, t, n, s = "edge", o = "edges") {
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
          `Several ${s}s go from ${R(c.from)} to ${R(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${R(`${c.from}-${c.to}-${String(r.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function ob(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function ib(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [n, s] of e) t.set(n, { ...s });
  return t;
}
function rb(e, t, n) {
  for (const s of t ?? []) {
    const o = e.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = e.get(s);
    o && (o.hidden = !0);
  }
}
function ab(e, t) {
  if (t)
    for (const [n, s] of Object.entries(t)) {
      const o = e.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function Qr(e, t) {
  const n = [], s = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const i = o.shift();
    s.has(i) || (s.add(i), n.push(i), o.push(...t.containers(i)));
  }
  return n;
}
function Ml(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const c of t.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(e), i = /* @__PURE__ */ new Set();
  for (const c of t.ids())
    (o.has(c) || Qr(c, t).some((l) => o.has(l))) && i.add(c);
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
      for (const l of Qr(c, t)) a.add(l);
  for (const c of t.ids()) s.set(c, r.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const cb = ["status", "badge", "label", "sublabel"];
class ta {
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
function so(e, t, n, s = (o) => e.containers(o)) {
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), r = (c) => {
    const l = o.get(c);
    if (l !== void 0) return l;
    const h = e.get(c), d = t.get(c);
    if (!h || !d || i.has(c)) return !1;
    i.add(c);
    let u = !d.hidden;
    u && n && (u = n(c));
    for (const f of s(c)) {
      if (!u) break;
      e.get(f) && (u = r(f));
    }
    return u && h.ends && (u = r(h.ends[0]) && r(h.ends[1])), i.delete(c), o.set(c, u), u;
  }, a = /* @__PURE__ */ new Set();
  for (const c of e.ids()) r(c) && a.add(c);
  return a;
}
function Sl(e, t, n) {
  const s = t.containers;
  if (!s) return new ta(e, (i) => e.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new ta(
    e,
    (i) => {
      let r = o.get(i);
      return r || (r = s(i, n) ?? e.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function lb(e, t, n) {
  const s = n.region?.(e, t) ?? null;
  return s || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function ea(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function hb(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function ub(e, t, n) {
  const s = e, o = (u, f, p, m, b, g, w) => {
    const $ = n.gate ? (A) => n.gate(A, m) : null, v = Sl(s, n, m), x = (A) => v.containers(A), M = so(e, f, $, x), O = $ ? so(e, f, null, x) : M, S = n.drawn, T = S ? new Set([...M].filter((A) => S(A, m, M))) : M, _ = g?.focus ? [...g.focus] : null;
    return {
      index: u,
      objects: f,
      visible: M,
      placed: O,
      drawn: T,
      graph: v,
      set: p,
      camera: b,
      region: lb(b, m, n),
      focus: _,
      emphasis: Ml(_, v, M),
      title: g?.title ?? null,
      pulse: [...new Set(g?.pulse ?? [])],
      callouts: (g?.callout ?? []).map((A) => ({ at: A.at, text: A.text })),
      lasting: m,
      moment: n.moment(g, { index: u, lasting: m, visible: M, drawn: T, objects: f, previous: w })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) i.set(u.id, ob(u));
  let r = /* @__PURE__ */ new Map();
  for (const [u, f] of i) r.set(u, ea(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = i;
  const d = [o(-1, i, a, c, l, null, null)];
  return t.forEach((u, f) => {
    h = ib(h);
    for (const [m, b] of h) {
      const g = r.get(m);
      g && hb(b, g);
    }
    const p = c;
    c = n.lasting(p, u, h, f), r = /* @__PURE__ */ new Map();
    for (const [m, b] of h) r.set(m, ea(b));
    if (rb(h, u.show, u.hide), u.set) {
      a = new Map([...a].map(([m, b]) => [m, { ...b }]));
      for (const [m, b] of Object.entries(u.set)) {
        if (!e.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const $ of cb) {
          const v = b[$];
          v !== void 0 && (v === null ? w = Object.fromEntries(Object.entries(w).filter(([x]) => x !== $)) : w[$] = v);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, b] of h) {
      const g = a.get(m);
      g && (g.status !== void 0 && (b.status = g.status), g.badge !== void 0 && (b.badge = g.badge), g.label !== void 0 && (b.label = g.label), g.sublabel !== void 0 && (b.sublabel = g.sublabel));
    }
    ab(h, u.mark), u.camera !== void 0 ? l = u.camera === "all" ? "all" : [...u.camera] : n.resetsCamera?.(p, c) && (l = "all"), d.push(o(f, h, a, c, l, u, d[d.length - 1] ?? null));
  }), d;
}
function Ss(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * n * e + 3 * s * n * n * t + n * n * n;
}
function db(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * e + 6 * s * n * (t - e) + 3 * n * n * (1 - t);
}
function fb(e, t, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = Ss(e, n, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = db(e, n, i);
      if (Math.abs(c) < 1e-6) break;
      i -= a / c;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(Ss(e, n, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let c = 0; c < 40; c++) {
        const l = Ss(e, n, i);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return Ss(t, s, i);
  };
}
const be = fb(0.42, 0, 0.58, 1);
function pb(e, t) {
  return e.length === t.length && e.every((n, s) => n === t[s]);
}
function _l(e, t, n) {
  if (!e.index.get(t) || n > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), i = e.cur.graph.containers(t);
  if (!pb(o, i)) return { kind: "template" };
  for (const r of i)
    if (e.index.get(r) && e.prev.visible.has(r) !== e.cur.visible.has(r))
      return _l(e, r, n + 1);
  return { kind: "own", id: t };
}
function Ki(e, t, n = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const s = e.drawn;
  if (s && (!s(t, e.prev.lasting, e.prev.visible) || !s(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && n < 8) {
    for (const i of o)
      if (e.prev.visible.has(i) !== e.cur.visible.has(i) && !(!e.prev.drawn.has(i) && !e.cur.drawn.has(i)) && Ki(e, i, n + 1).kind === "template")
        return { kind: "template" };
  }
  return _l(e, t, 0);
}
function mb(e, t) {
  const n = e?.indexOf(t) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Go(e) {
  return [...new Set(e ?? [])];
}
function gb(e, t) {
  for (const [n, s] of t.emphasis)
    if (s === "dimmed" != (e.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function bb(e, t) {
  const { index: n, prev: s, cur: o } = e, i = [], r = (l) => n.order(l), a = { at: "t0", duration: Et.main }, c = { at: "t0", duration: Et.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = Ki(e, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const d = o.drawn.has(l.id), u = d ? "appear" : "disappear";
    i.push({ id: `${u}:${l.id}`, kind: u, targets: [l.id], stepOrder: mb(d ? t.show : t.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((l, h) => i.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: r(l), timing: a, waitFor: l })), Object.keys(t.mark ?? {}).forEach((l, h) => i.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: r(l), timing: a, waitFor: l })), gb(s, o) && i.push({ id: "focus", kind: "focus", targets: Go(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Go(t.pulse).forEach((l, h) => i.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: r(l), timing: c, waitFor: l })), (t.callout ?? []).forEach((l, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: r(l.at), timing: c })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !qh(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? Go(l.ids) : l.kind === "open" ? [l.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function Zs(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function vb(e, t, n) {
  if (t < e) return null;
  if (n === "reduced") return { phase: 1, opacity: pt((t - e) / Et.reduced), still: !0 };
  const s = t - e, o = s % Et.loop / Et.loop, i = s < Et.loop ? pt(s / Et.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function yb(e) {
  const { index: t, prev: n, cur: s, timeline: o, motion: i } = e, r = Math.max(0, e.t), a = (d) => ne(o.byId.get(d), r), c = wn(r, i), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) {
    const u = d.id, f = n.objects.get(u), p = s.objects.get(u);
    if (!f || !p) continue;
    const m = n.drawn.has(u), b = s.drawn.has(u);
    let g = b ? 1 : 0, w = null;
    if (m !== b) {
      w = b ? "appear" : "disappear";
      const O = Ki(e, u), S = O.kind === "template" ? e.carried(u, b) : a(`${b ? "appear" : "disappear"}:${O.id}`);
      g = b ? S : 1 - S;
    }
    const $ = (O, S) => {
      const T = o.byId.get(O === "mark" ? `mark:${u}` : `set:${u}`), _ = O === "mark" || n.set.get(u)?.[O] !== s.set.get(u)?.[O];
      if (T && (_ || !S)) return ne(T, r);
      if (!S) return 1;
      const A = e.carries?.(u, O);
      return A ? ne(o.byId.get(A), r) : T ? ne(T, r) : 1;
    }, v = [];
    n.pulse.includes(u) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const x = o.byId.get(`pulse:${u}`);
    if (x) {
      const O = vb(x.start, r, i);
      O && v.push(O);
    }
    const M = !m && b ? Zs(s, u) : Rt(Zs(n, u), Zs(s, u), l);
    h.set(u, {
      id: u,
      visible: g,
      entering: g > 0 && g < 1 ? w : null,
      dim: M,
      status: fe(f.status, p.status, $("status", f.status !== p.status)),
      badge: fe(f.badge, p.badge, $("badge", f.badge !== p.badge)),
      label: fe(f.label, p.label, $("label", f.label !== p.label)),
      sublabel: fe(f.sublabel, p.sublabel, $("sublabel", f.sublabel !== p.sublabel)),
      mark: fe(f.mark, p.mark, $("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function wb(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && s.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Zs(t, o.id),
      status: fe(i.status, i.status, 1),
      badge: fe(i.badge, i.badge, 1),
      label: fe(i.label, i.label, 1),
      sublabel: fe(i.sublabel, i.sublabel, 1),
      mark: fe(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function xb(e, t, n, s, o) {
  const i = (u) => ne(n.byId.get(u), s), r = wn(s, o), a = [];
  if (e.title !== null && r > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: r }), t.title !== null) {
    const u = i("title");
    u > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: u });
  }
  const c = [];
  r > 0 && e.callouts.forEach((u, f) => c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: u.at, text: u.text, opacity: r })), t.callouts.forEach((u, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: u.at, text: u.text, opacity: ne(p, s) });
  });
  const l = n.byId.get("camera"), h = ne(l, s), d = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: l ? h : 1 } : { from: e.region, to: t.region, p: l ? be(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: d, sceneFade: 1 };
}
function kb(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((n, s) => ({ key: `callout:${String(e.index)}:${String(s)}`, step: e.index, at: n.at, text: n.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Ji(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % Et.loop / Et.loop;
}
function $b(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === hn.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const Mb = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Sb {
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
      if (a && !n.visible.has(r)) return `its ${a.type} ${R(r)} is ${n.objects.get(r)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const r = s.ends.find((a) => !n.visible.has(a));
      if (r !== void 0) return `its end ${R(r)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(t) {
    const n = this.drawnSteps(t);
    if (n.length > 0) return `It is visible at ${eb(n)}.`;
    const s = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${no(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const n = Mb.exec(t);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const i = this.index.linesAt(s).filter((h) => {
      const d = this.index.ends(h);
      return d !== void 0 && (d[0] === s && d[1] === o || d[0] === o && d[1] === s);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${R(s)} and ${R(o)}.`;
    const c = i.map((h) => {
      const d = this.index.ends(h);
      return `${R(h)} (from ${R(d?.[0] ?? "")} to ${R(d?.[1] ?? "")})`;
    }), l = a(i[0]);
    return `${i.length === 1 ? `The ${l}` : `The ${l}s`} between ${R(s)} and ${R(o)}: ${c.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, n, s, o) {
    const i = this.index.get(n);
    if (!i) {
      this.sink.error(t, `No object with id ${R(n)}.`, this.lineHint(n) ?? oe(n, o ?? this.index.ids()));
      return;
    }
    const r = this.hooks.nameable?.(n, s);
    if (r !== void 0) {
      const a = typeof r == "string" ? r : r.message, c = typeof r == "string" ? void 0 : r.hint;
      this.sink.error(t, a, c ?? `Remove ${R(n)} from ${R(s)}.`);
      return;
    }
    return i;
  }
  visible(t, n, s, o) {
    const i = this.exists(t, n, o);
    if (i) {
      if (!s.drawn.has(n)) {
        this.sink.error(t, `${R(n)} is not visible at this step, so ${o === "callout" ? "a callout" : R(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return i;
    }
  }
  blockedBy(t, n) {
    for (const s of n.graph.containers(t.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${R(s)} is hidden`;
    }
    for (const s of t.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${R(s)} is hidden`;
  }
  checkCommon(t, n) {
    const s = this.states[t], o = this.states[t + 1];
    if (!s || !o) return;
    const i = ["steps", t];
    tb(this.sink, i, n);
    const r = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const d = [...i, c, h], u = this.exists(d, l, c);
        if (!u) return;
        const f = this.index.types.get(u.type);
        if (f && !f.hideable) {
          this.sink.error(d, `${R(l)} is ${kn(u.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(d, `${R(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(u, o);
          p && this.sink.error(d, `${R(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(l) && this.sink.error(d, `${R(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const h = [...i, "set", c], d = this.exists(h, c, "set"), u = d ? this.index.types.get(d.type) : void 0;
      if (!d || !u) continue;
      const f = no(kn(d.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? u.patch.status !== null : u.patch[m]) || this.sink.error([...h, m], `${f} has no ${R(m)} to set.`, `${f} accepts: ${$b(u)}.`);
      }
      const p = l.status;
      typeof p == "string" && u.patch.status && !u.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${R(p)}.`, `${f} accepts the statuses ${wt(u.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...i, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...i, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...i, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...i, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...i, "callout", l, "at"], c.at, o, "callout"));
  }
}
class un {
  constructor(t, n, s) {
    this.index = t, this.steps = n, this.hooks = s, this.states = ub(t, n, s), this.kinds = Ii(s.kinds ?? []);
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
    return [...bb(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(t, n, s, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return yb({ ...r, timeline: s, t: n, motion: o, carried: i, carries: a ? (c, l) => a(c, l, r) : void 0 });
  }
  commonFrame(t, n, s, o) {
    return xb(this.state(t - 1), this.state(t), s, n, o);
  }
  settled(t, n, s, o = !0) {
    const i = o ? wn(n, s) : 0, r = this.state(t);
    return { objects: wb({ index: this.index }, r, i), common: kb(r, i) };
  }
  refs(t) {
    return new Sb(this.index, this.states, t, this.hooks);
  }
}
class Ro {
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
const _b = [
  { name: "node", line: !1, hideable: !0, patch: { status: hn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Xi, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Eb = "";
function pn(e) {
  return e ?? Eb;
}
class Qi {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Ho(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Ro(_b);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, n, s, o) {
    const i = { owner: n, direction: t.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(pn(n), i);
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
    return this.levels.get(pn(t));
  }
  ancestors(t) {
    const n = [];
    let s = this.index.get(t)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(t, n) {
    return [...this.edgesByPair.get(Ho(t, n)) ?? [], ...this.edgesByPair.get(Ho(n, t)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const n of this.index.objects.values()) n.type === "node" && t++;
    return t;
  }
}
function Ho(e, t) {
  return `${e}\0${t}`;
}
function se(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function vn(e, t, n) {
  const s = se(n);
  if (s === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function zb(e, t, n) {
  const s = se(n);
  return s === null || t === s || e.get(t)?.level === s ? !0 : vn(e, t, n);
}
function El(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function Ob(e, t, n) {
  const s = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = e.edgesJoining(i, r).filter((h) => n.has(h)), l = a.find((h) => e.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    s.push({ from: i, to: r, edge: l, forward: l === null ? !0 : e.get(l)?.ends?.[0] === i });
  }
  return s;
}
function na(e, t) {
  const n = El(e, t);
  return { open: t, openPath: n, openNodes: new Set(n) };
}
function zl(e) {
  return {
    initial: () => na(e, null),
    lasting: (t, n) => n.open === void 0 ? t : na(e, n.open),
    moment: (t, n) => ({
      packets: (t?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Ob(e, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${R(s)}, which is not open`;
    },
    gateHint: (t) => {
      const n = e.ancestors(t), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${R(s)} with "open"`;
    },
    drawn: (t, n) => zb(e, t, n),
    drawnReason: (t, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${R(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: Et.packetPerEdge * Math.max(1, i.path.length - 1), withPrevious: i.withPrevious, arrives: i.path[i.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Le(e) {
  return e === null ? "at the top level" : `inside ${R(e)}`;
}
function Tb(e) {
  const t = [], n = (s, o, i, r) => {
    t.push({ level: s, owner: o, depth: i, path: r }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, i + 1, [...r, "nodes", c, "inside"]);
    });
  };
  return n(e, null, 0, []), t;
}
function Ol(e, t, n) {
  sb(n, t, e.edges ?? []), e.nodes.forEach((s, o) => {
    s.inside && Ol(s.inside, [...t, "nodes", o, "inside"], n);
  });
}
function Rb(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${R(o.id)} is already used at ${nn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Tb(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > X.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(X.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > X.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Je(n, [...o.path, "nodes"], o.level.nodes.length, X.nodesPerLevel, "nodes on one level"), Je(n, [...o.path, "edges"], o.level.edges.length, X.edgesPerLevel, "edges on one level"), Je(n, [...o.path, "groups"], o.level.groups.length, X.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (ve(n, l, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${R(a.group)} ${Le(o.owner)}.`, oe(a.group, r) ?? (r.length > 0 ? `Groups here: ${wt(r)}.` : `Add the group to "groups" ${Le(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${R(a.group)} is ${Le(h.level)}, but this node is ${Le(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      ve(n, l, a);
      for (const h of ["from", "to"]) {
        const d = a[h], u = e.get(d);
        u ? u.type !== "node" ? n.error([...l, h], `${R(d)} is ${kn(u.type)}, not a node.`, "Edges join nodes.") : u.level !== o.owner && n.error([...l, h], `The node ${R(d)} is ${Le(u.level)}, but this edge is ${Le(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${R(d)}.`, oe(d, i) ?? `Nodes ${Le(o.owner)}: ${wt(i)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => ve(n, [...o.path, "groups", c], a));
  }
  const s = e.nodeCount();
  Je(n, ["nodes"], s, X.nodesPerScene, "nodes in the scene, all levels together");
}
class Ab {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${R(n.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${wt(r)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${R(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const i = n.send ?? [];
    i.length > X.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(X.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, s));
  }
  checkPacket(t, n, s, o) {
    const i = this.refs.sink;
    Ft(i, [...t, "label"], n.label, X.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(n.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, d) => {
      const u = [...t, "path", d], f = this.model.get(h);
      if (!f) {
        i.error(u, `No node with id ${R(h)}.`, oe(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(u, `${R(h)} is ${kn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(u, `${R(h)} is ${Le(f.level)}, but the packet starts ${Le(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (d > 0 && n.path[d - 1] === h) {
        i.error(u, `The path visits ${R(h)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      o.drawn.has(h) || (i.error(u, `${R(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), l = !1);
    }), !!l)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const d = n.path[h] ?? "", u = n.path[h + 1] ?? "", f = this.model.edgesJoining(d, u);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${R(d)} and ${R(u)} is not visible at this step.`, `Show ${R(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${R(d)} and ${R(u)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Pb(e, t, n) {
  const s = n.sink;
  Ol(e, [], s);
  const o = new Qi(t);
  Rb(o, t, s), Ft(s, ["title"], t.title, X.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, X.summary, "The summary"), To(s, t.steps.length, n.inDeck);
  const i = new un(o.index, t.steps, zl(o)), r = new Ab(o, i.refs(s));
  return t.steps.forEach((a, c) => r.check(c)), { model: o, states: i.states };
}
function Ib(e, t) {
  const n = 1 - t, s = n * n * n, o = 3 * n * n * t, i = 3 * n * t * t, r = t * t * t;
  return { x: s * e[0].x + o * e[1].x + i * e[2].x + r * e[3].x, y: s * e[0].y + o * e[1].y + i * e[2].y + r * e[3].y };
}
class fs {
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
      const d = s + o >> 1;
      (this.lengths[d] ?? 0) <= n ? s = d : o = d;
    }
    const i = this.points[s], r = this.points[o] ?? i, a = this.lengths[s] ?? 0, l = (this.lengths[o] ?? a) - a, h = l > 0 ? (n - a) / l : 0;
    return { point: { x: i.x + (r.x - i.x) * h, y: i.y + (r.y - i.y) * h }, angle: Math.atan2(r.y - i.y, r.x - i.x) };
  }
}
function Tl(e, t = 16) {
  const n = [];
  return e.forEach((s, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) n.push(Ib(s, i / t));
  }), n;
}
function ye(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), n = Math.min(n, i.y), s = Math.max(s, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: n, width: s - t, height: o - n };
}
function At(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function En(e, t) {
  const n = Math.min(e.x + e.width, t.x + t.width) - Math.max(e.x, t.x), s = Math.min(e.y + e.height, t.y + t.height) - Math.max(e.y, t.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function _s(e, t, n) {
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
const Be = [0, 1];
function qn(e, t, n, s, o) {
  const i = o.x + o.width, r = o.y + o.height;
  if (e < o.x && n < o.x || e > i && n > i || t < o.y && s < o.y || t > r && s > r) return !1;
  const a = n - e, c = s - t;
  return Be[0] = 0, Be[1] = 1, !_s(-a, e - o.x, Be) || !_s(a, i - e, Be) || !_s(-c, t - o.y, Be) || !_s(c, r - t, Be) ? !1 : Be[1] - Be[0] > 0.02;
}
const me = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function sa(e, t) {
  const n = Math.hypot(t.x - e.x, t.y - e.y);
  return n > 0 ? { x: (t.x - e.x) / n, y: (t.y - e.y) / n } : { x: 1, y: 0 };
}
function An(e, t) {
  const n = new fs([...e]), s = n.length;
  return t ? sa(n.at(Math.max(0, s - me.probe) / Math.max(1, s)).point, n.at(1).point) : sa(n.at(0).point, n.at(Math.min(s, me.probe) / Math.max(1, s)).point);
}
function Xe(e, t, n) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (n / 2);
}
function Cb(e, t, n, s, o) {
  const i = Math.hypot(n.x - e.x, n.y - e.y), r = Math.max(me.bend * i, o), a = { x: e.x + t.x * r, y: e.y + t.y * r }, c = { x: n.x - s.x * r, y: n.y - s.y * r }, l = [];
  for (let h = 1; h < me.curve; h++) {
    const d = h / me.curve, u = 1 - d, f = u * u * u, p = 3 * u * u * d, m = 3 * u * d * d, b = d * d * d;
    l.push({ x: f * e.x + p * a.x + m * c.x + b * n.x, y: f * e.y + p * a.y + m * c.y + b * n.y });
  }
  return l;
}
function oa(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function fi(e, t) {
  const n = pt((t + e.ein - e.a) / (2 * e.ein)), s = pt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, n - s);
}
function jb(e) {
  const t = pt(e);
  return t * t * (3 - 2 * t);
}
function Lb(e, t) {
  return e.peak > 0 ? jb(fi(e, t) / e.peak) : 0;
}
function Nb(e) {
  const { path: t, lines: n, width: s, height: o } = e;
  if (n.length === 0 || n.length !== t.length - 1) return null;
  const i = n[0], r = n[n.length - 1], a = i[0], c = An(i, !1), l = Xe(c, s, o), h = e.room(t[0] ?? "", a, { x: -c.x, y: -c.y }), d = r[r.length - 1], u = An(r, !0), f = Xe(u, s, o), p = e.room(t[t.length - 1] ?? "", d, u), m = oa(l, h), b = oa(f, p), g = ia(e, m, b), w = be(me.settle), $ = w * g.weighted / (1 - 2 * w), v = Math.max(0, Math.min($, h - l - m)), x = Math.max(0, Math.min($, p - f - b));
  return { ...v > 0 || x > 0 ? ia(e, m + v, b + x) : g, fadeIn: l - m, fadeOut: f - b };
}
function ia(e, t, n) {
  const { path: s, lines: o, width: i, height: r } = e, a = [];
  let c = 0;
  const l = (P) => {
    const G = a[a.length - 1];
    if (G) {
      const N = Math.hypot(P.x - G.x, P.y - G.y);
      if (N < 1e-6) return;
      c += N;
    }
    a.push(P);
  }, h = () => c, d = o[0], u = d[0], f = An(d, !1), p = Xe(f, i, r);
  l({ x: u.x - f.x * t, y: u.y - f.y * t });
  const m = [], b = [];
  o.forEach((P, G) => {
    const N = P[0], ct = P[P.length - 1];
    if (G > 0) {
      const it = m[G - 1], et = An(P, !1), rt = me.turn * Math.max(Xe(it.d, i, r), Xe(et, i, r)), st = it.d.x * et.x + it.d.y * et.y < -0.5;
      for (const dt of Cb(it.p, it.d, N, et, st ? rt : 0)) l(dt);
    }
    l(N), b.push({ p: N, d: An(P, !1), at: h() });
    for (const it of P) l(it);
    m.push({ p: ct, d: An(P, !0), at: h() });
  });
  const g = m[m.length - 1], w = Xe(g.d, i, r);
  l({ x: g.p.x + g.d.x * n, y: g.p.y + g.d.y * n });
  const $ = new fs(a), v = 0, x = $.length, M = [], O = b[0];
  M.push({ node: s[0] ?? "", a: -1e9, b: O.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let P = 1; P < s.length - 1; P++) {
    const G = m[P - 1], N = b[P];
    M.push({ node: s[P] ?? "", a: G.at, b: N.at, ein: Xe(G.d, i, r), eout: Xe(N.d, i, r), peak: 1, first: !1, last: !1 });
  }
  M.push({ node: s[s.length - 1] ?? "", a: g.at, b: me.far, ein: w, eout: w, peak: 1, first: !1, last: !0 });
  for (const P of M) {
    let G = 0;
    const N = Math.max(v, P.a - P.ein), ct = Math.min(x, P.b + P.eout);
    for (let it = N; it <= ct; it += 1) G = Math.max(G, fi(P, it));
    G = Math.max(G, fi(P, ct)), P.peak = G;
  }
  const S = [];
  for (const P of M) {
    if (P.first || P.last) continue;
    const G = P.a + P.ein, N = P.b - P.eout;
    N > G && S.push({ from: G, to: N });
  }
  const T = [];
  let _ = v, A = 0;
  for (const P of S)
    P.from > _ && (T.push({ from: _, to: P.from, weight: 1, at: A }), A += P.from - _), T.push({ from: P.from, to: P.to, weight: me.inside, at: A }), A += (P.to - P.from) * me.inside, _ = P.to;
  return x > _ && (T.push({ from: _, to: x, weight: 1, at: A }), A += x - _), { line: $, start: v, end: x, spans: M, stretches: T, weighted: A, fadeIn: 0, fadeOut: 0 };
}
function Zb(e, t) {
  const n = pt(t) * e.weighted;
  let s = e.stretches[0];
  for (const o of e.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : e.start;
}
function Db(e, t, n, s) {
  const o = Zb(e, t), i = /* @__PURE__ */ new Map();
  for (const c of e.spans) {
    let l = Lb(c, o);
    c.first && (l *= pt(n)), c.last && s < 1 && (l = pt(s)), l > (i.get(c.node) ?? 0) && i.set(c.node, l);
  }
  let r = 1;
  s < 1 ? r = 0 : (e.fadeIn > 0 && (r = Math.min(r, pt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (r = Math.min(r, pt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function ra(e, t, n) {
  return vn(e, t, n) ? se(n) : null;
}
function tr(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  if (se(t) === null && se(n) === null) return i;
  for (const r of e.objects.values()) {
    if (r.type !== "edge") continue;
    const a = ra(e, r.id, t), c = ra(e, r.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (d, u) => {
      d === null ? l.line += u : l.stubs.set(d, (l.stubs.get(d) ?? 0) + u);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), i.set(r.id, l);
  }
  return i;
}
function Rl(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), c = t.state(n), l = o.byId.get("open"), h = l ? ne(l, r) : 1, d = t.objectFrames(n, r, o, i, (v, x) => i === "reduced" ? h : pt(x ? 2 * h - 1 : 2 * h)), u = /* @__PURE__ */ new Map();
  for (const v of e.objects.values()) {
    if (!v.hasInside) continue;
    const x = a.lasting.openNodes.has(v.id), M = c.lasting.openNodes.has(v.id);
    let O = M ? 1 : 0;
    l && x !== M && (i === "reduced" ? O = M ? h : 1 - h : O = M ? be(pt(2 * h)) : 1 - be(pt(2 * h - 1))), u.set(v.id, O);
  }
  const f = l ? i === "reduced" ? 1 - h : 1 - pt(2 * h) : 0, p = l ? i === "reduced" ? h : pt(2 * h - 1) : 1, m = tr(e, a.lasting, c.lasting, f, p), b = /* @__PURE__ */ new Map(), g = [], w = [];
  for (const v of c.moment.packets) {
    const x = o.byId.get(`packet:${String(v.index)}`);
    if (!x) continue;
    const M = e.get(v.path[0] ?? "")?.level ?? null, O = { key: `packet:${String(v.index)}`, level: M, hops: v.hops, label: v.label, tone: v.tone };
    if (i === "reduced") {
      if (r < x.start) continue;
      const T = pt((r - x.start) / Et.reduced);
      g.push({ ...O, fraction: 1, opacity: T, still: !0, lead: 1, tail: 1 });
      for (const _ of v.hops) _.edge !== null && b.set(_.edge, Math.max(b.get(_.edge) ?? 0, T));
      continue;
    }
    const S = Qh(o, x, r);
    S !== null && (S < x.duration ? g.push({ ...O, fraction: be(S / x.duration), opacity: 1, still: !1, lead: pt(S / me.lead), tail: 1 }) : S < x.duration + me.tail && w.push({ ...O, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (S - x.duration) / me.tail }));
  }
  let $ = i === "full" && (g.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (i === "full" && !$) {
    for (const [v, x] of c.objects)
      if (x.status === "busy" && c.drawn.has(v)) {
        $ = !0;
        break;
      }
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: $,
    step: n,
    t: r,
    motion: i,
    objects: d,
    open: u,
    forms: m,
    highlight: b,
    packets: g,
    landings: w,
    busyPhase: Ji(r, i)
  };
}
function pi(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), c = /* @__PURE__ */ new Map();
  for (const l of e.objects.values()) l.hasInside && c.set(l.id, r.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: tr(e, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function Fb(e, t, n, s) {
  if (s === n.lasting) return n;
  const o = t.gate, i = o ? (p) => o(p, s) : null, r = Sl(e, t, s), a = (p) => r.containers(p), c = so(e, n.objects, i, a), l = i ? so(e, n.objects, null, a) : c, h = t.drawn, d = h ? new Set([...c].filter((p) => h(p, s, c))) : c, f = t.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: c, placed: l, drawn: d, graph: r, region: f, emphasis: Ml(n.focus, r, c), lasting: s };
}
const mi = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Al = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', I = {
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
}, Wb = 0.31;
function ps(e) {
  return Wb * e;
}
function Gb(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? Al : mi}`;
}
function Pl(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const Il = "http://www.w3.org/2000/svg", aa = /* @__PURE__ */ new WeakMap();
function k(e) {
  return (Math.round(e * 100) / 100).toString();
}
function C(e, t, n) {
  let s = aa.get(e);
  s || (s = /* @__PURE__ */ new Map(), aa.set(e, s));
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
  C(e, "opacity", n === 1 ? null : n), C(e, "visibility", n === 0 ? "hidden" : null);
}
function Hb(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function z(e, t, n = {}, s) {
  const o = e.createElementNS(Il, t);
  for (const [i, r] of Object.entries(n)) C(o, i, r);
  return s && s.appendChild(o), o;
}
function Jt(e, t, n = 1) {
  const s = `translate(${k(e)} ${k(t)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function Nt(e, t, n, s) {
  const o = { d: n };
  return s && (o.class = s), z(e, "path", o, t);
}
function Cl(e, t) {
  const n = z(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      Nt(e, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), z(e, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Nt(e, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Nt(e, n, "M4.6 6.6H10");
      break;
    case "worker":
      Nt(e, n, "M13 8A5 5 0 1 1 11.4 4.4"), Nt(e, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Nt(e, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      z(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Nt(e, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Nt(e, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Nt(e, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Nt(e, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      z(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Nt(e, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      z(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Nt(e, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      z(e, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Nt(e, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      z(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Ao(e, t) {
  const n = z(e, "g", { class: `rv-status rv-status-${t}` }), s = [];
  switch (t) {
    case "active":
      z(e, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      z(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(z(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      z(e, "circle", { r: 8, class: "rv-chip" }, n), Nt(e, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      z(e, "circle", { r: 8, class: "rv-chip-strong" }, n), Nt(e, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      z(e, "circle", { r: 8, class: "rv-chip" }, n), Nt(e, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function an(e, t) {
  const n = z(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      z(e, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Nt(e, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      z(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Nt(e, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      z(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Nt(e, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Bb(e) {
  const t = z(e, "g", { class: "rv-open-sign" });
  z(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    z(e, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function Ub(e) {
  const t = z(e, "g", { class: "rv-chevron" });
  return z(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), Nt(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const Vb = 0.35, yn = { height: 19, pad: 16, overhang: 8 };
function xe(e, t) {
  return Math.ceil(t.width(e, I.badge)) + yn.pad;
}
function ie(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function ke(e) {
  return 1 - (1 - Vb) * e.dim;
}
function Vt(e, t, n, s, o) {
  const i = Math.min(o, n / 2, s / 2);
  return `M${k(e + i)} ${k(t)}H${k(e + n - i)}A${k(i)} ${k(i)} 0 0 1 ${k(e + n)} ${k(t + i)}V${k(t + s - i)}A${k(i)} ${k(i)} 0 0 1 ${k(e + n - i)} ${k(t + s)}H${k(e + i)}A${k(i)} ${k(i)} 0 0 1 ${k(e)} ${k(t + s - i)}V${k(t + i)}A${k(i)} ${k(i)} 0 0 1 ${k(e + i)} ${k(t)}Z`;
}
function jt(e) {
  return e.from === e.to ? [[e.from, 0], [e.to, 1]] : [[e.from, 1 - e.p], [e.to, e.p]];
}
const Xn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Ge {
  constructor(t, n, s = "rv-ring") {
    this.doc = t, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, n) {
    for (; this.paths.length < t.length; ) this.paths.push(z(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const i = t[o];
      if (!i) {
        V(s, 0);
        return;
      }
      const r = i.still ? Xn.still : Xn.start + Xn.grow * i.phase, a = n(r);
      C(s, "d", a.d), C(s, "transform", a.transform ?? null), V(s, (i.still ? Xn.alphaStill : Xn.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class we {
  constructor(t, n, s, o) {
    this.doc = t, this.order = s, this.build = o, this.group = z(t, "g", {}, n);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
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
    C(this.group, "transform", `${Jt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${k(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || V(r.element, 0);
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (V(a.element, r), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        C(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), V(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Bn {
  constructor(t, n, s) {
    this.env = s, this.group = z(t, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const i = z(t, "g", {}, this.group), r = z(t, "rect", { class: "rv-badge-box", height: yn.height, y: -19 / 2, rx: yn.height / 2 }, i), a = z(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: ps(I.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(t, n) {
    C(this.group, "transform", Jt(n.x, n.y, n.scale)), [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ].forEach(([o, i], r) => {
      const a = this.pills[r];
      if (!a) return;
      if (o === null || i <= 0) {
        V(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = xe(o, this.env.measure));
      const c = n.align === "end" ? yn.overhang - a.width : -8;
      C(a.box, "x", c), C(a.box, "width", a.width), C(a.text, "x", c + a.width / 2), V(a.root, i);
    });
  }
}
const qb = new Set("iljtf.,;:'|!()[]{} "), Xb = new Set("mwMW@%");
function Yb(e) {
  return e === " " || qb.has(e) ? 0.3 : Xb.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const oo = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let n = 0;
    for (const s of e) n += Yb(s);
    return n * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function Kb(e) {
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
  if (!t) return oo;
  const n = t, s = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = Gb(i), a = `${r}\0${o}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = r;
      const l = n.measureText(o).width;
      return s.set(a, l), l;
    }
  };
}
function te(e, t, n, s) {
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
function We(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, n.width(o, t));
  return s;
}
class Qt {
  constructor(t, n, s, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = z(t, "g", {}, n), this.text = z(t, "text", { class: s }, this.group);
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
      for (this.current = t, this.lines = t === null ? [] : te(t, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(z(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => Hb(s, this.lines[o] ?? ""));
    }
    C(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      C(s, "x", n.x), C(s, "y", n.y + o * n.line + n.line / 2 + ps(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(t, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(z(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          V(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - r / 2 : s.x - r, c = s.y + i * s.line + s.line / 2 + 0.5;
        C(o, "x1", a - 1), C(o, "x2", a + r + 1), C(o, "y1", c), C(o, "y2", c), V(o, t);
      });
    }
  }
  opacity(t) {
    V(this.group, t);
  }
  fill(t) {
    C(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const Mt = { length: 8, half: 4.6, back: 1 }, qe = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function jl(e, t, n) {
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
function Jb(e) {
  const t = e.segments.map((m) => [...m]), n = t[t.length - 1], s = e.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Mt.length, y: n[3].y - s.y * Mt.length }, n[2] = { x: n[2].x - s.x * Mt.length * 0.5, y: n[2].y - s.y * Mt.length * 0.5 });
  let o = "";
  t.forEach((m, b) => {
    b === 0 && (o += `M${k(m[0].x)} ${k(m[0].y)}`), o += `C${k(m[1].x)} ${k(m[1].y)} ${k(m[2].x)} ${k(m[2].y)} ${k(m[3].x)} ${k(m[3].y)}`;
  });
  const i = e.end, r = { x: i.x - s.x * (Mt.length + Mt.back), y: i.y - s.y * (Mt.length + Mt.back) }, a = { x: -s.y, y: s.x }, c = `M${k(i.x)} ${k(i.y)}L${k(r.x + a.x * Mt.half)} ${k(r.y + a.y * Mt.half)}L${k(r.x - a.x * Mt.half)} ${k(r.y - a.y * Mt.half)}Z`, l = Tl(e.segments, qe.samples);
  let h = 0, d = 1 / 0;
  l.forEach((m, b) => {
    const g = Math.hypot(m.x - e.mid.x, m.y - e.mid.y);
    g < d && (d = g, h = b);
  });
  const u = l[Math.max(0, h - 1)] ?? e.mid, f = l[Math.min(l.length - 1, h + 1)] ?? e.mid, p = new fs(l);
  return { samples: l, line: o, arrow: c, mid: e.mid, angle: Math.atan2(f.y - u.y, f.x - u.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class er {
  constructor(t, n, s, o, i, r, a, c = "rv-edge") {
    this.doc = t, this.id = s, this.route = o, this.style = i, this.labelBox = r, this.geometry = Jb(o), this.root = z(t, "g", { class: c, "data-id": s }, n), this.highlight = z(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = z(t, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: z(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: z(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Qt(t, this.root, "rv-edge-label", I.edgeLabel, a.measure)), this.extra = z(t, "g", {}, this.root), this.mark = new we(t, this.root, Fe, (l, h) => ({ element: an(l, h), dots: [] })), this.status = new we(t, this.root, Xi, (l, h) => h === "active" ? { element: Ub(l), dots: [] } : h === "error" || h === "off" ? Ao(l, h) : null);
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
  draw(t, n, s = 1) {
    const o = t.visible * ke(t) * s;
    if (V(this.root, o), o <= 0) return;
    V(this.highlight, n);
    const i = ie(t.status, "active");
    jt(t.mark).forEach(([u, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== u && (m.mark = u, C(m.line, "class", `rv-edge-line rv-s-${this.style}${u ? ` rv-m-${u}` : ""}`), C(m.arrow, "class", `rv-arrow${u ? ` rv-m-${u}` : ""}`)), C(m.line, "style", i > 0 ? `stroke-width: ${k((this.style === "data" ? qe.dataWidth : qe.width) + qe.activeExtra * i)}px` : null), V(m.line, f), V(m.arrow, f));
    });
    const r = ie(t.mark, "removed"), a = this.labelRect(1 - ie(t.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", g = this.labelBox?.textWidth ?? a.width, w = b ? a.x + c + (a.width - c - g) / 2 : a.x + c;
      m.set(u, { x: w, y: a.y, anchor: "start", width: g + 1, line: I.edgeLabel.line }), m.opacity(f), m.strike(r);
    });
    const l = a ? { x: a.x + qe.markInset, y: a.y + I.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: l.x, y: l.y, scale: a ? qe.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: qe.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(z(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const d = qe.halo;
    this.rings.forEach((u, f) => {
      const p = t.pulses[f];
      if (!p) {
        V(u, 0);
        return;
      }
      C(u, "style", `stroke-width: ${k(p.still ? d.still : d.start + d.grow * p.phase)}px`), V(u, (p.still ? d.alphaStill : d.alpha * (1 - p.phase)) * p.opacity);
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
function ca(e, t) {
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
      const g = b[m.next++], w = o.get(g.to) ?? 0;
      w === 1 ? s.add(g.id) : w === 0 && (o.set(g.to, 1), p.push({ id: g.to, next: 0 }));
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
  const d = /* @__PURE__ */ new Map();
  for (const f of l) {
    let p = 0;
    for (const m of r.get(f) ?? []) p = Math.max(p, (d.get(m) ?? 0) + 1);
    d.set(f, p);
  }
  for (let f = 0; f < Z.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const b = r.get(m) ?? [], g = i.get(m) ?? [];
      if (b.length === 0 && g.length === 0) continue;
      const w = b.length > 0 ? Math.max(...b.map((M) => d.get(M) ?? 0)) + 1 : -1 / 0, $ = g.length > 0 ? Math.min(...g.map((M) => d.get(M) ?? 0)) - 1 : 1 / 0;
      if (w > $) continue;
      const v = [...b.map((M) => (d.get(M) ?? 0) + 1), ...g.map((M) => (d.get(M) ?? 0) - 1)].sort((M, O) => M - O), x = v[Math.floor((v.length - 1) / 2)] ?? 0;
      d.set(m, Math.min($, Math.max(w, x)));
    }
  }
  const u = Math.min(0, ...d.values());
  for (const [f, p] of d) d.set(f, p - u);
  return { rank: d, reversed: s };
}
function Ll(e, t = "units") {
  const n = e.nodes.map((S) => S.id), s = new Set(n), o = new Set(e.groups.map((S) => S.id)), i = /* @__PURE__ */ new Map();
  for (const S of e.nodes) i.set(S.id, t === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const r = e.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of e.nodes) {
    const T = i.get(S.id);
    c.has(T) || (c.add(T), a.push(T));
  }
  const l = [];
  for (const S of r) {
    const T = i.get(S.from), _ = i.get(S.to);
    T !== _ && l.push({ id: S.id, from: T, to: _ });
  }
  const h = ca(a, l), d = /* @__PURE__ */ new Set();
  for (const S of l)
    d.add(S.from), d.add(S.to);
  const u = a.filter((S) => !d.has(S));
  if (u.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([_]) => d.has(_)).map(([, _]) => _)) + 1, T = d.size > 0 ? S : Math.ceil(Math.sqrt(u.length * 1.6));
    u.forEach((_, A) => h.rank.set(_, A % Math.max(1, T)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const T = e.nodes.filter((N) => i.get(N.id) === S).map((N) => N.id), _ = new Set(T), A = r.filter((N) => _.has(N.from) && _.has(N.to)).map((N) => ({ id: N.id, from: N.from, to: N.to })), P = ca(T, A);
    let G = 0;
    for (const N of T) {
      const ct = P.rank.get(N) ?? 0;
      p.set(N, ct), G = Math.max(G, ct);
    }
    f.set(S, G + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const T = h.rank.get(S) ?? 0;
    m.set(T, Math.max(m.get(T) ?? 1, f.get(S) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), g = [];
  let w = 0;
  for (const S of [...m.keys()].sort((T, _) => T - _))
    b.set(S, w), w > 0 && g.push(w), w += m.get(S) ?? 1;
  const $ = /* @__PURE__ */ new Map();
  for (const S of n) {
    const T = i.get(S);
    $.set(S, (b.get(h.rank.get(T) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const S of r) ($.get(S.from) ?? 0) > ($.get(S.to) ?? 0) && v.add(S.id);
  const x = Math.max(0, w - 1);
  if (t === "units") return { rank: $, reversed: v, breaks: g, maxRank: x };
  const M = /* @__PURE__ */ new Map();
  for (const S of e.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const T = $.get(S.id) ?? 0, _ = M.get(S.group);
    M.set(S.group, _ ? [Math.min(_[0], T), Math.max(_[1], T)] : [T, T]);
  }
  const O = [];
  for (let S = 1; S <= x; S++) [...M.values()].some(([T, _]) => T < S && S <= _) || O.push(S);
  return { rank: $, reversed: v, breaks: O, maxRank: x };
}
function gn(e, t) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(e) && n(t) ? Z.nodeGap : n(e) || n(t) ? (Z.nodeGap + Z.dummyGap) / 2 : Z.dummyGap;
}
function Qb(e) {
  const t = e.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((y) => y.id));
  for (const { node: y, layer: j } of e.nodes) {
    const W = t ? y.height : y.width, D = { key: `n:${y.id}`, kind: "node", layer: j, c: W, m: t ? y.width : y.height, anchor: W / 2, group: y.group !== null && o.has(y.group) ? y.group : null, node: y, pos: 0, offset: 0 };
    n.push(D), s.set(D.key, D);
  }
  for (const y of e.anchors) {
    const j = Math.max(Z.thin, Z.corridorShare * y.corridor), W = { key: y.key, kind: "anchor", layer: y.layer, c: j, m: 0, anchor: j / 2, group: null, pos: 0, offset: 0, ...y.pin ? { pin: y.pin } : {} };
    n.push(W), s.set(W.key, W);
  }
  const i = /* @__PURE__ */ new Map();
  for (const y of n) {
    if (y.group === null) continue;
    const j = i.get(y.group);
    i.set(y.group, j ? { first: Math.min(j.first, y.layer), last: Math.max(j.last, y.layer) } : { first: y.layer, last: y.layer });
  }
  const r = Math.min(0, ...n.map((y) => y.layer));
  for (const y of e.groups)
    i.has(y.id) || (n.push({ key: `h:${y.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: y.id, pos: 0, offset: 0 }), i.set(y.id, { first: r, last: r }));
  const a = [];
  for (const y of e.edges) {
    const j = s.get(y.from), W = s.get(y.to);
    if (!j || !W || j.layer >= W.layer) continue;
    const D = y.edge, B = j.group, F = W.group, H = j.layer, at = W.layer, ut = (H + at) / 2;
    let _t = H + 1;
    for (let bt = H + 1; bt < at; bt += 2) Math.abs(bt - ut) < Math.abs(_t - ut) && (_t = bt);
    const It = [j];
    let ae = null, Te = null;
    const Gt = Math.max(Z.lineHalf, Z.corridorShare * 0.5 * D.corridor);
    for (let bt = H + 1; bt < at; bt++) {
      let qt = null;
      const dn = B !== null ? i.get(B) : void 0, He = F !== null ? i.get(F) : void 0;
      if (B !== null && B === F) qt = B;
      else {
        const le = dn !== void 0 && bt <= dn.last, Un = He !== void 0 && bt >= He.first;
        le && Un ? qt = bt - H <= at - bt ? B : F : le ? qt = B : Un && (qt = F);
      }
      let Re;
      if (bt === _t && y.labelled && D.label) {
        const le = D.labelGap + D.statusRoom;
        Re = t ? { key: `l:${D.id}`, kind: "label", layer: bt, c: D.label.height + le + Gt, m: D.label.width + 2 * Z.labelPadMain, anchor: D.label.height + le, group: qt, pos: 0, offset: 0 } : { key: `l:${D.id}`, kind: "label", layer: bt, c: Gt + le + D.label.width, m: D.label.height + 2 * Z.labelPadMain, anchor: Gt, group: qt, pos: 0, offset: 0 }, ae = Re;
      } else {
        const le = Math.max(Z.thin, Z.corridorShare * D.corridor);
        Re = { key: `d:${D.id}:${String(bt)}`, kind: "dummy", layer: bt, c: le, m: 0, anchor: le / 2, group: qt, pos: 0, offset: 0 };
      }
      bt === _t && (Te = Re), n.push(Re), It.push(Re);
    }
    It.push(W), a.push({ id: D.id, edge: D, elements: It, labelEl: ae, midEl: Te ?? j });
  }
  const c = new Map(e.groups.map((y) => [y.id, y.labelWidth])), l = e.flip === !0 && !t, h = t || l ? 0 : Z.groupHeader, d = l ? Z.groupHeader : 0;
  if (!t)
    for (const [y, j] of i) {
      const W = l ? a.some((B) => B.elements.some((F, H) => H + 1 < B.elements.length && F.layer === j.last && F.group === y && B.elements[H + 1].group !== y)) : a.some((B) => B.elements.some((F, H) => H > 0 && F.layer === j.first && F.group === y && B.elements[H - 1].group !== y)), D = l ? j.last : j.first;
      W && n.push({ key: `t:${y}`, kind: "title", layer: D, c: c.get(y) ?? 0, m: 0, anchor: 0, group: y, pos: 0, offset: 0 });
    }
  const u = Math.min(...n.map((y) => y.layer)), f = Math.max(...n.map((y) => y.layer));
  for (const [y, j] of i)
    for (let W = j.first; W <= j.last; W++)
      n.some((D) => D.layer === W && D.group === y) || n.push({ key: `h:${y}:${String(W)}`, kind: "hold", layer: W, c: 0, m: 0, anchor: 0, group: y, pos: 0, offset: 0 });
  const p = Array.from({ length: f - u + 1 }, () => []);
  for (const y of n) p[y.layer - u]?.push(y);
  const m = (y) => y - u, b = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), $ = (y, j, W) => {
    let D = w.get(y);
    D || (D = /* @__PURE__ */ new Map(), w.set(y, D)), D.set(j, W);
  };
  for (const y of a)
    for (let j = 0; j + 1 < y.elements.length; j++) {
      const W = y.elements[j], D = y.elements[j + 1];
      g.set(W, [...g.get(W) ?? [], D]), b.set(D, [...b.get(D) ?? [], W]);
      const B = W.kind !== "node" && D.kind !== "node" ? 8 : W.kind !== "node" || D.kind !== "node" ? 2 : 1;
      $(W, D, B), $(D, W, B);
    }
  const v = e.nodes.map(({ node: y }) => s.get(`n:${y.id}`)).filter((y) => y !== void 0);
  sv(p, b, g, v, a);
  const x = /* @__PURE__ */ new Map();
  for (const [y, j] of i) x.set(y, { group: y, first: j.first, last: j.last, members: n.filter((W) => W.group === y), size: 0, top: 0 });
  iv(p, a, x, m), rv(a);
  for (const y of x.values()) av(y, p, m, b, g, w, t, c.get(y.group) ?? 0);
  cv(p, x, b, g, w);
  const M = (y) => {
    if (y.group !== null) {
      const j = x.get(y.group);
      if (j) return j.top + y.offset;
    }
    return y.pos;
  };
  lv(a, p, m, x, M);
  const O = hv(a, M), S = /* @__PURE__ */ new Map();
  for (const y of a) {
    const j = y.elements[0], W = y.elements[y.elements.length - 1], D = [{ layer: j.layer, m: 0, c: O.get(`out:${y.id}`) ?? M(j) + j.anchor, el: j, side: "start" }];
    for (let B = 1; B + 1 < y.elements.length; B++) {
      const F = y.elements[B], H = M(F) + F.anchor;
      F.kind === "label" ? D.push({ layer: F.layer, m: 0, c: H, el: F, side: "start" }, { layer: F.layer, m: 0, c: H, el: F, side: "end" }) : D.push({ layer: F.layer, m: 0, c: H, el: F, side: "through" });
    }
    D.push({ layer: W.layer, m: 0, c: O.get(`in:${y.id}`) ?? M(W) + W.anchor, el: W, side: "end" });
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
    S.set(y.id, D);
  }
  const T = [];
  for (const [y, j] of S)
    for (let W = 0; W + 1 < j.length; W++) {
      const D = j[W], B = j[W + 1];
      D.layer === B.layer || Math.abs(D.c - B.c) < 0.5 || T.push({ chain: y, index: W, layer: D.layer, a: D, b: B, lo: 0, hi: 0, lane: 0 });
    }
  const _ = /* @__PURE__ */ new Map();
  for (const y of T) _.set(y.layer, [..._.get(y.layer) ?? [], y]);
  const A = /* @__PURE__ */ new Map(), P = (y, j) => y.el.kind === "node" ? j === "start" ? Z.startClear : Z.endClear : y.el.kind === "label" ? Z.corner : 0;
  for (const [y, j] of _) {
    const W = tv(j.map((B) => [Math.min(B.a.c, B.b.c) - Z.laneGap / 2, Math.max(B.a.c, B.b.c) + Z.laneGap / 2]));
    let D = Math.max(...j.map((B) => P(B.a, "start") + P(B.b, "end"))) + 2 * Z.corner + (W - 1) * Z.laneGap;
    for (const B of x.values())
      B.last === y && (D += Z.groupPad + Z.bendClear + d), B.first === y + 1 && (D += Z.groupPad + Z.bendClear + h);
    A.set(m(y + 1), D);
  }
  const G = p.map((y) => Math.max(0, ...y.map((j) => j.m))), N = /* @__PURE__ */ new Map(), ct = /* @__PURE__ */ new Map();
  for (const y of x.values())
    N.set(y.group, Z.groupPad + h), ct.set(y.group, Z.groupPad + d);
  const it = [...x.values()].map((y) => ({ ...y, first: m(y.first), last: m(y.last) })), et = [];
  for (const y of a) {
    const j = y.elements[0], W = y.elements[y.elements.length - 1], D = y.edge.run ?? 0;
    D > 0 && j.kind === "node" && W.kind === "node" && et.push({ a: m(j.layer), b: m(W.layer), half: (j.m + W.m) / 2, run: D });
  }
  let rt = ua(p, G, it, N, ct, t, A, et);
  if (t) {
    let y = !1;
    for (const j of it) {
      const W = ha(j, rt, G, ct) - la(j, rt, G, N), D = (c.get(j.group) ?? 0) + 2 * Z.groupPad;
      if (W < D) {
        const B = (D - W) / 2;
        N.set(j.group, (N.get(j.group) ?? 0) + B), ct.set(j.group, (ct.get(j.group) ?? 0) + B), y = !0;
      }
    }
    y && (rt = ua(p, G, it, N, ct, t, A, et));
  }
  const st = (y) => rt[m(y.layer)] ?? 0, dt = /* @__PURE__ */ new Map();
  for (const y of v) dt.set(y.node?.id ?? y.key, { m: st(y) - y.m / 2, c: M(y), mw: y.m, cw: y.c });
  const q = /* @__PURE__ */ new Map();
  for (const y of it) {
    const j = la(y, rt, G, N), W = ha(y, rt, G, ct);
    let D = 1 / 0, B = -1 / 0;
    for (const ut of y.members) {
      if (ut.kind === "hold" || ut.kind === "title") continue;
      const _t = rt[m(ut.layer)] ?? 0;
      D = Math.min(D, _t - ut.m / 2), B = Math.max(B, _t + ut.m / 2);
    }
    let F = D === 1 / 0 ? j : D - Z.groupPad - h, H = B === -1 / 0 ? W : B + Z.groupPad + d;
    const at = t ? (c.get(y.group) ?? 0) + 2 * Z.groupPad : 0;
    if (H - F < at) {
      const ut = (at - (H - F)) / 2;
      F = Math.max(j, F - ut), H = Math.min(W, Math.max(H + ut, F + at));
    }
    q.set(y.group, { m: F, c: y.top, mw: H - F, cw: y.size });
  }
  for (const y of S.values())
    for (const j of y) {
      const W = j.el, D = st(W), B = W.node?.attach, F = j.c - M(W);
      W.kind === "node" ? j.m = j.side === "start" ? D + W.m / 2 - (B?.far(F, W.c) ?? 0) : D - W.m / 2 + (B?.near(F, W.c) ?? 0) : W.kind === "label" ? j.m = j.side === "start" ? D - W.m / 2 : D + W.m / 2 : j.m = D;
    }
  const K = /* @__PURE__ */ new Map();
  for (const y of a) for (const j of y.elements) j.kind !== "node" && K.set(j, y.id);
  const xt = [...q.values()];
  for (const y of T) {
    const j = Math.min(y.a.c, y.b.c) - Z.bendClear, W = Math.max(y.a.c, y.b.c) + Z.bendClear, D = (H, at) => at > j && H < W;
    let B = y.a.m, F = y.b.m;
    y.a.el.kind === "node" ? B = st(y.a.el) + y.a.el.m / 2 + Z.startClear : y.a.el.kind === "label" && (B = y.a.m + Z.corner), y.b.el.kind === "node" ? F = st(y.b.el) - y.b.el.m / 2 - Z.endClear : y.b.el.kind === "label" && (F = y.b.m - Z.corner);
    for (const H of p[m(y.a.layer)] ?? [])
      H === y.a.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === y.chain || D(M(H), M(H) + H.c) && (B = Math.max(B, st(H) + H.m / 2 + Z.bendClear));
    for (const H of p[m(y.b.layer)] ?? [])
      H === y.b.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === y.chain || D(M(H), M(H) + H.c) && (F = Math.min(F, st(H) - H.m / 2 - Z.bendClear));
    for (const H of xt) {
      if (!D(H.c, H.c + H.cw)) continue;
      const at = H.m, ut = H.m + H.mw;
      at > y.a.m && at < y.b.m && (F = Math.min(F, at - Z.bendClear)), ut > y.a.m && ut < y.b.m && (B = Math.max(B, ut + Z.bendClear));
    }
    if (F - B < 2) {
      const H = (rt[m(y.a.layer)] ?? 0) + (G[m(y.a.layer)] ?? 0) / 2, at = (rt[m(y.b.layer)] ?? 0) - (G[m(y.b.layer)] ?? 0) / 2, ut = Math.min(y.b.m - 1, Math.max(y.a.m + 1, (H + at) / 2));
      B = ut - 1, F = ut + 1;
    }
    y.lo = B, y.hi = F;
  }
  for (const y of _.values()) ev(y);
  const J = /* @__PURE__ */ new Map();
  for (const y of a) {
    const j = S.get(y.id) ?? [], W = /* @__PURE__ */ new Map();
    for (const Gt of T) Gt.chain === y.id && W.set(Gt.index, Gt.lane);
    const D = [];
    j.forEach((Gt, bt) => {
      D.push({ m: Gt.m, c: Gt.c });
      const qt = W.get(bt), dn = j[bt + 1];
      qt !== void 0 && dn && D.push({ m: qt, c: Gt.c }, { m: qt, c: dn.c });
    });
    const B = Fs(Ds(D));
    let F = null, H = null;
    const at = y.edge.label;
    if (at && y.labelEl) {
      const Gt = st(y.labelEl), bt = M(y.labelEl) + y.labelEl.anchor;
      t ? (F = { m: Gt - at.width / 2, c: bt - y.edge.labelGap - at.height, mw: at.width, cw: at.height }, H = { ...F, c: F.c - y.edge.statusRoom }) : (F = { m: Gt - at.height / 2, c: bt + y.edge.labelGap, mw: at.height, cw: at.width }, H = { ...F, c: F.c + y.edge.statusRoom });
    }
    const ut = j[0], _t = j[j.length - 1], It = y.midEl, ae = j.find((Gt) => Gt.el === It), Te = It === y.elements[0] || !ae ? { m: ut.m, c: ut.c } : { m: st(It), c: ae.c };
    J.set(y.id, { cubics: B, first: { m: ut.m, c: ut.c }, last: { m: _t.m, c: _t.c }, label: F, labelAside: H, mid: Te });
  }
  let tt = 1 / 0, E = -1 / 0, U = 1 / 0, nt = -1 / 0;
  const Q = (y) => {
    tt = Math.min(tt, y.m), E = Math.max(E, y.m + y.mw), U = Math.min(U, y.c), nt = Math.max(nt, y.c + y.cw);
  };
  for (const y of dt.values()) Q(y);
  for (const y of q.values()) Q(y);
  for (const y of J.values()) {
    for (const j of y.cubics) for (const W of j) Q({ m: W.m, c: W.c, mw: 0, cw: 0 });
    y.label && Q(y.label), y.labelAside && Q(y.labelAside);
  }
  for (const y of p) for (const j of y) j.kind === "anchor" && Q({ m: st(j), c: M(j), mw: 0, cw: j.c });
  return tt === 1 / 0 && (tt = 0, E = 0, U = 0, nt = 0), { nodes: dt, groups: q, chains: J, extent: { m0: tt, m1: E, c0: U, c1: nt } };
}
function tv(e) {
  const t = [];
  for (const [o, i] of e) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let n = 0, s = 0;
  for (const [, o] of t)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function ev(e) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], n = e.slice().sort((i, r) => t(i)[0] - t(r)[0]), s = [];
  let o = -1 / 0;
  for (const i of n) {
    const [r, a] = t(i), c = s[s.length - 1];
    c && r < o + Z.laneGap ? (c.push(i), o = Math.max(o, a)) : (s.push([i]), o = a);
  }
  for (const i of s) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), c = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), l = [...a, ...c], h = Math.max(...l.map((f) => f.lo)), d = Math.min(...l.map((f) => f.hi)), u = l.length;
    if (u === 1 || d - h >= 0) {
      const f = Math.max(0, d - h), p = u > 1 ? Math.min(Z.laneGap * 1.5, f / (u - 1)) : 0, m = (h + d) / 2;
      l.forEach((b, g) => {
        b.lane = u === 1 ? (b.lo + b.hi) / 2 : m + (g - (u - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Ds(e) {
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
function la(e, t, n, s) {
  return (t[e.first] ?? 0) - (n[e.first] ?? 0) / 2 - (s.get(e.group) ?? 0);
}
function ha(e, t, n, s) {
  return (t[e.last] ?? 0) + (n[e.last] ?? 0) / 2 + (s.get(e.group) ?? 0);
}
function ua(e, t, n, s, o, i, r, a = []) {
  const c = [], l = i ? Z.minRankGapRight : Z.minRankGapDown;
  let h = 0;
  for (let d = 0; d < e.length; d++) {
    if (d === 0) {
      c.push(0);
      continue;
    }
    let u = Z.layerGap;
    const f = e[d]?.some((p) => p.kind === "node") ? d - 1 : d;
    u = Math.max(u, (l - (t[f] ?? 0)) / 2, r.get(d) ?? 0);
    for (const p of n)
      p.first === d && (u = Math.max(u, (s.get(p.group) ?? 0) + Z.frameClear)), p.last === d - 1 && (u = Math.max(u, (o.get(p.group) ?? 0) + Z.frameClear));
    h += (t[d - 1] ?? 0) / 2 + u + (t[d] ?? 0) / 2;
    for (const p of a) p.b === d && p.a < d && (h = Math.max(h, (c[p.a] ?? 0) + p.half + p.run));
    c.push(h);
  }
  return c;
}
function nv(e, t, n) {
  const s = e[n], o = e[n + 1];
  if (!s || !o || s.length === 0 || o.length === 0) return 0;
  const i = new Map(o.map((h, d) => [h, d])), r = [];
  for (const h of s) {
    const d = [];
    for (const u of t.get(h) ?? []) {
      const f = i.get(u);
      f !== void 0 && d.push(f);
    }
    d.sort((u, f) => u - f), r.push(...d);
  }
  const a = new Array(o.length + 1).fill(0);
  let c = 0, l = 0;
  for (const h of r) {
    let d = 0;
    for (let u = h + 1; u > 0; u -= u & -u) d += a[u] ?? 0;
    c += l - d;
    for (let u = h + 1; u <= o.length; u += u & -u) a[u] = (a[u] ?? 0) + 1;
    l++;
  }
  return c;
}
function da(e, t) {
  let n = 0;
  for (let s = 0; s + 1 < e.length; s++) n += nv(e, t, s);
  return n;
}
function Es(e, t) {
  let n = 0;
  for (const s of e) for (const o of t) s > o && n++;
  return n;
}
function sv(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const b = m.pop();
      if (i.has(b)) continue;
      i.set(b, r++);
      const g = n.get(b) ?? [];
      for (let w = g.length - 1; w >= 0; w--) m.push(g[w]);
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
        const w = m.get(g.group) ?? { sum: 0, n: 0 };
        w.sum += p(g), w.n += 1, m.set(g.group, w);
      }
    for (const [b, g] of m) c.set(b, g.sum / g.n);
  }, h = (p) => i.get(p) ?? 0;
  l(h);
  for (let p = 0; p < e.length; p++) e[p] = fa(e[p] ?? [], h, c);
  let d = e.map((p) => p.slice()), u = da(e, n), f = 0;
  for (let p = 0; p < 24 && u > 0 && f < 4; p++) {
    const m = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((x, M) => b.set(x, v.length > 1 ? M / (v.length - 1) : 0.5));
    const g = m ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const v of g) {
      const x = e[v] ?? [], M = (S) => {
        const _ = ((m ? t.get(S) : n.get(S)) ?? []).map((A) => b.get(A)).filter((A) => A !== void 0);
        return _.length === 0 ? b.get(S) ?? 0 : _.reduce((A, P) => A + P, 0) / _.length;
      }, O = new Map(x.map((S) => [S, M(S)]));
      e[v] = fa(x, (S) => O.get(S) ?? 0, c), e[v]?.forEach((S, T, _) => b.set(S, _.length > 1 ? T / (_.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((x, M) => w.set(x, v.length > 1 ? M / (v.length - 1) : 0.5));
    l((v) => w.get(v) ?? 0), ov(e, t, n);
    const $ = da(e, n);
    $ < u ? (u = $, d = e.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = d[p] ?? [];
}
function ov(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const i of e) i.forEach((r, a) => s.set(r, a));
  const o = (i, r) => (r.get(i) ?? []).map((a) => s.get(a) ?? 0);
  for (let i = 0; i < 6; i++) {
    let r = !1;
    for (let a = 0; a < e.length; a++) {
      const c = e[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const h = c[l], d = c[l + 1];
          if (h.group !== d.group || h.kind === "title" || d.kind === "title" || h.pin || d.pin) continue;
          const u = o(h, t), f = o(d, t), p = o(h, n), m = o(d, n), b = Es(u, f) + Es(p, m);
          Es(f, u) + Es(m, p) < b && (c[l] = d, c[l + 1] = h, s.set(h, l + 1), s.set(d, l), r = !0);
        }
    }
    if (!r) break;
  }
}
function fa(e, t, n) {
  const s = (d) => d.pin === "first" ? -1e9 : d.pin === "last" ? 1e9 : t(d), o = [], i = /* @__PURE__ */ new Map();
  for (const d of e) {
    if (d.group === null) {
      o.push({ key: s(d), els: [d], group: null });
      continue;
    }
    let u = i.get(d.group);
    u || (u = { key: 0, els: [], group: d.group }, i.set(d.group, u), o.push(u)), u.els.push(d);
  }
  const r = (d) => d.kind === "title" ? -1 / 0 : s(d);
  for (const d of i.values()) {
    d.els.sort((f, p) => r(f) - r(p));
    const u = d.els.filter((f) => f.kind !== "title");
    d.key = u.length > 0 ? u.reduce((f, p) => f + s(p), 0) / u.length : 0;
  }
  const a = o.map((d, u) => ({ entry: d, index: u }));
  a.sort((d, u) => d.entry.key - u.entry.key || d.index - u.index);
  const c = a.map((d) => d.entry), l = c.map((d, u) => d.group !== null ? u : -1).filter((d) => d >= 0), h = c.filter((d) => d.group !== null).sort((d, u) => (n.get(d.group ?? "") ?? 0) - (n.get(u.group ?? "") ?? 0) || (d.group ?? "").localeCompare(u.group ?? ""));
  return l.forEach((d, u) => {
    c[d] = h[u];
  }), c.flatMap((d) => d.els);
}
function iv(e, t, n, s) {
  for (const o of n.values())
    for (const i of t) {
      const r = i.elements.filter((l) => l.group !== o.group && l.layer >= o.first && l.layer <= o.last && l.kind !== "node");
      if (r.length < 2) continue;
      const a = (l) => {
        const h = e[s(l.layer)] ?? [], d = h.indexOf(l), u = h.findIndex((f) => f.group === o.group);
        return u < 0 || d < 0 ? null : d < u ? "before" : "after";
      }, c = a(r[0]);
      if (c !== null)
        for (const l of r.slice(1)) {
          const h = a(l);
          if (h === c || h === null) continue;
          const d = e[s(l.layer)] ?? [];
          if (d.splice(d.indexOf(l), 1), c === "before") d.splice(d.findIndex((u) => u.group === o.group), 0, l);
          else {
            let u = -1;
            d.forEach((f, p) => {
              f.group === o.group && (u = p);
            }), d.splice(u + 1, 0, l);
          }
        }
    }
}
function Nl(e, t) {
  const n = e?.reserve;
  return n ? t === "near" ? [Math.max(Z.portEdge, n.nearStart), Math.max(Z.portEdge, n.nearEnd)] : [Math.max(Z.portEdge, n.farStart), Math.max(Z.portEdge, n.farEnd)] : [Z.portEdge, Z.portEdge];
}
function Zl(e, t) {
  return Math.max(Z.portGap, Math.min(Z.portCorridorMax, e + t));
}
function rv(e) {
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
      const [l, h] = Nl(s.node, r), d = Math.max(0, ...a);
      i = Math.max(i, l + h + (c - 1) * Zl(d, d) + (c > 1 ? 0 : 2 * Z.portEdge));
    }
    i > s.c + 0.01 && (s.c = Math.ceil(i / 2) * 2, s.anchor = s.c / 2);
  }
}
function av(e, t, n, s, o, i, r, a) {
  const c = new Set(e.members), l = [];
  for (let w = e.first; w <= e.last; w++) l.push((t[n(w)] ?? []).filter(($) => c.has($)));
  for (const w of l) {
    let $ = 0;
    w.forEach((v, x) => {
      x > 0 && ($ += gn(w[x - 1], v)), v.offset = $, $ += v.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const $ = w % 2 === 0 ? l : l.slice().reverse();
    for (const v of $)
      v.forEach((x, M) => {
        if (x.kind === "title") return;
        const O = [...s.get(x) ?? [], ...o.get(x) ?? []].filter((G) => c.has(G));
        let S = x.offset;
        if (O.length > 0) {
          let G = 0, N = 0;
          for (const ct of O) {
            const it = i.get(x)?.get(ct) ?? 1;
            G += it * (ct.offset + ct.anchor), N += it;
          }
          S = G / N - x.anchor;
        }
        const T = v[M - 1], _ = v[M + 1], A = T ? T.offset + T.c + gn(T, x) : -1 / 0, P = _ ? _.offset - x.c - gn(x, _) : 1 / 0;
        x.offset = Math.min(Math.max(S, A), Math.max(A, P));
      });
  }
  const h = l.find((w) => w.some(($) => $.kind === "title")), d = h?.find((w) => w.kind === "title");
  if (h && d) {
    const w = e.members.filter((x) => x.kind !== "hold" && x.kind !== "title");
    d.offset = w.length > 0 ? Math.min(...w.map((x) => x.offset)) : 0;
    let $ = d.offset + d.c, v = d;
    for (const x of h)
      x === d || x.kind === "hold" || (x.offset = Math.max(x.offset, $ + gn(v, x)), $ = x.offset + x.c, v = x);
  }
  let u = 1 / 0, f = -1 / 0;
  for (const w of e.members)
    w.kind !== "hold" && (u = Math.min(u, w.offset), f = Math.max(f, w.offset + w.c));
  u === 1 / 0 && (u = 0, f = 0);
  const p = Z.groupPad + (r ? Z.groupHeader : 0);
  let m = f - u;
  const b = r ? Z.groupHeader : a;
  let g = 0;
  m < b && (g = (b - m) / 2, m = b);
  for (const w of e.members) w.offset = w.kind === "hold" ? p + g : w.offset - u + p + g;
  e.size = p + m + Z.groupPad;
}
function cv(e, t, n, s, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const g of t.values()) {
    const w = { kind: "block", block: g, top: 0 };
    i.push(w);
    for (const $ of g.members) r.set($, w);
  }
  for (const g of e)
    for (const w of g) {
      if (r.has(w)) continue;
      const $ = { kind: "el", el: w, top: 0 };
      i.push($), r.set(w, $);
    }
  const a = (g) => g.kind === "el" ? g.el.c : g.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const g of i)
    c.set(g, /* @__PURE__ */ new Map()), l.set(g, /* @__PURE__ */ new Map());
  for (const g of e)
    for (let w = 0; w + 1 < g.length; w++) {
      const $ = g[w], v = g[w + 1], x = r.get($), M = r.get(v);
      if (x === M) continue;
      const O = x.kind === "block" || M.kind === "block" ? Z.blockGap : gn($, v), S = l.get(x)?.get(M) ?? -1 / 0;
      O > S && (l.get(x)?.set(M, O), c.get(M)?.set(x, O));
    }
  const h = new Map(i.map((g) => [g, c.get(g)?.size ?? 0])), d = i.filter((g) => h.get(g) === 0), u = [];
  for (; d.length > 0; ) {
    const g = d.shift();
    u.push(g);
    for (const w of l.get(g)?.keys() ?? []) {
      const $ = (h.get(w) ?? 0) - 1;
      h.set(w, $), $ === 0 && d.push(w);
    }
  }
  if (u.length < i.length) {
    const g = new Set(u);
    for (const w of i) g.has(w) || u.push(w);
  }
  for (const g of u) {
    let w = 0;
    for (const [$, v] of c.get(g) ?? []) w = Math.max(w, $.top + a($) + v);
    g.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [g, w] of r) f.set(g, w.kind === "block" ? g.offset + g.anchor : g.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const g of i) {
    const w = [], $ = g.kind === "el" ? [g.el] : g.block.members;
    for (const v of $)
      for (const x of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const M = r.get(x);
        !M || M === g || w.push({ own: f.get(v) ?? 0, other: M, otherRel: f.get(x) ?? 0, w: o.get(v)?.get(x) ?? 1 });
      }
    p.set(g, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of i) m.set(g, { preds: [...c.get(g) ?? []], succs: [...l.get(g) ?? []] });
  const b = u.slice().reverse();
  for (let g = 0; g < 60; g++) {
    const w = g % 2 === 0 ? u : b;
    let $ = 0;
    for (const v of w) {
      const x = p.get(v) ?? [];
      if (x.length === 0) continue;
      let M = 0, O = 0;
      for (const G of x)
        M += G.w * (G.other.top + G.otherRel - G.own), O += G.w;
      const S = M / O;
      let T = -1 / 0, _ = 1 / 0;
      const A = m.get(v);
      for (const [G, N] of A?.preds ?? []) T = Math.max(T, G.top + a(G) + N);
      for (const [G, N] of A?.succs ?? []) _ = Math.min(_, G.top - a(v) - N);
      T > _ && (_ = T);
      const P = Math.min(Math.max(S, T), _);
      $ = Math.max($, Math.abs(P - v.top)), v.top = P;
    }
    if ($ < 0.05 && g > 4) break;
  }
  for (const g of i)
    g.kind === "el" ? g.el.pos = g.top : g.block.top = g.top;
}
function lv(e, t, n, s, o) {
  const i = (l, h) => {
    const d = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return d ? d.top + d.size + Z.blockGap : o(l) + l.c + gn(l, h);
  }, r = (l, h) => {
    const d = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return d ? d.top - Z.blockGap : o(l) - gn(h, l);
  }, a = (l, h) => {
    const d = t[n(l.layer)] ?? [], u = d.indexOf(l), f = d[u - 1], p = d[u + 1], m = o(l) + h;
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
      for (let d = 1; d + 1 < h.elements.length; d++) {
        const u = h.elements[d];
        if (u.kind !== "dummy" && u.kind !== "label") continue;
        const f = o(u) + u.anchor, p = [c(h.elements[d - 1]) - f, c(h.elements[d + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < Z.straightReach).sort((m, b) => Math.abs(m) - Math.abs(b));
        for (const m of p) if (a(u, m)) break;
      }
}
function hv(e, t) {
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
      c.sort((O, S) => O.other - S.other || O.key.localeCompare(S.key));
      const l = t(i), [h, d] = Nl(i.node, a), u = i.node?.span?.(a, i.c), f = l + (u ? u[0] : h), p = l + (u ? u[1] : i.c - d), m = Math.min(Math.max(f, l + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), b = c.length;
      if (b === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const g = [];
      for (let O = 0; O + 1 < b; O++) g.push(Math.max(Z.portSpread, Zl(c[O].corridor, c[O + 1].corridor)));
      const w = g.reduce((O, S) => O + S, 0), $ = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, v = w * $;
      let x = m - v / 2;
      x < f && (x = f), x + v > p && (x = Math.max(f, p - v));
      let M = x;
      c.forEach((O, S) => {
        n.set(O.key, M), M += (g[S] ?? 0) * $;
      });
    }
  return n;
}
function pa(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const zs = 0.5523;
function Fs(e) {
  const t = [];
  if (e.length < 2) return t;
  let n = e[0];
  for (let s = 1; s < e.length; s++) {
    const o = e[s], i = e[s + 1];
    if (!i) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && t.push(pa(n, o));
      break;
    }
    const r = e[s - 1], a = Math.hypot(o.m - r.m, o.c - r.c), c = Math.hypot(i.m - o.m, i.c - o.c), l = Math.min(Z.corner, a / 2, c / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, d = { m: (i.m - o.m) / (c || 1), c: (i.c - o.c) / (c || 1) }, u = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + d.m * l, c: o.c + d.c * l };
    Math.hypot(u.m - n.m, u.c - n.c) > 0.01 && t.push(pa(n, u)), l > 0.01 && t.push([u, { m: u.m + h.m * l * zs, c: u.c + h.c * l * zs }, { m: f.m - d.m * l * zs, c: f.c - d.c * l * zs }, f]), n = f;
  }
  return t;
}
function gi(e, t) {
  return Math.max(0, e.bands.findIndex(([n, s]) => t >= n && t <= s));
}
function uv(e) {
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
function bi(e, t, n) {
  const s = e.direction === "right", o = new Set(e.nodes.map((E) => E.id)), r = e.edges.filter((E) => o.has(E.from) && o.has(E.to) && E.from !== E.to).map((E) => {
    const U = t.reversed.has(E.id), nt = U ? E.to : E.from, Q = U ? E.from : E.to;
    return { edge: E, u: nt, v: Q, reversed: U, bu: gi(n, t.rank.get(nt) ?? 0), bv: gi(n, t.rank.get(Q) ?? 0) };
  }), a = r.filter((E) => E.bu !== E.bv), c = (E) => E.bv === E.bu + 1, l = [];
  n.bands.forEach(([E, U], nt) => {
    const Q = a.some((F) => F.bv === nt) ? 1 : 0, y = { right: s, flip: n.bands.length > 1 && nt % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, j = /* @__PURE__ */ new Set();
    for (const F of e.nodes) {
      const H = t.rank.get(F.id) ?? 0;
      H < E || H > U || (j.add(F.id), y.nodes.push({ node: F, layer: 2 * (H - E + Q) }));
    }
    const W = new Set(e.nodes.filter((F) => j.has(F.id) && F.group !== null).map((F) => F.group));
    y.groups = e.groups.filter((F) => W.has(F.id) || nt === 0 && !e.nodes.some((H) => H.group === F.id));
    const D = 2 * (U - E + Q + 1), B = (F) => 2 * ((t.rank.get(F) ?? 0) - E + Q);
    for (const F of r)
      if (F.bu === nt && F.bv === nt) y.edges.push({ edge: F.edge, from: `n:${F.u}`, to: `n:${F.v}`, labelled: !0 });
      else if (F.bu === nt) {
        const H = `x:${F.edge.id}`, at = c(F);
        y.anchors.push({ key: H, layer: at ? B(F.u) + 2 : D, corridor: F.edge.corridor, ...at ? { pin: "last" } : {} }), y.edges.push({ edge: F.edge, from: `n:${F.u}`, to: H, labelled: !0 });
      } else if (F.bv === nt) {
        const H = `e:${F.edge.id}`, at = c(F);
        y.anchors.push({ key: H, layer: at ? B(F.v) - 2 : 0, corridor: F.edge.corridor, ...at ? { pin: "first" } : {} }), y.edges.push({ edge: F.edge, from: H, to: `n:${F.v}`, labelled: !1 });
      }
    l.push(Qb(y));
  });
  const h = n.bands.length > 1;
  for (let E = 1; E < l.length; E += 2) h && (l[E] = uv(l[E]));
  const d = (E) => E % 2 === 0 ? "high" : "low", u = (E) => E % 2 === 0 ? "low" : "high", f = (E) => d(E.bu) === u(E.bv) && !c(E), p = Math.min(Z.gutterLaneMax, Math.max(Z.laneGap, ...a.map((E) => Z.corridorShare * E.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const E of a) {
    if (f(E)) continue;
    const U = E.bv - 1;
    m.set(U, [...m.get(U) ?? [], E]);
  }
  const b = Math.max(0, ...l.map((E) => E.extent.m1 - E.extent.m0)), g = [];
  let w = 0;
  l.forEach((E, U) => {
    const nt = U % 2 === 1 && h ? b - E.extent.m1 : -E.extent.m0;
    g.push({ dm: nt, dc: w - E.extent.c0 });
    const Q = m.get(U)?.length ?? 0;
    w += E.extent.c1 - E.extent.c0 + 2 * Z.gutterPad + Math.max(0, Q - 1) * p;
  });
  const $ = (E, U) => ({ m: U.m + (g[E]?.dm ?? 0), c: U.c + (g[E]?.dc ?? 0) }), v = (E, U) => ({ ...U, m: U.m + (g[E]?.dm ?? 0), c: U.c + (g[E]?.dc ?? 0) }), x = (E) => {
    const U = l[E.bu]?.chains.get(E.edge.id);
    return U ? $(E.bu, U.last) : { m: 0, c: 0 };
  }, M = (E) => {
    const U = l[E.bv]?.chains.get(E.edge.id);
    return U ? $(E.bv, U.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const E of ["high", "low"]) {
    const U = a.filter((Q) => !c(Q) && (d(Q.bu) === E || u(Q.bv) === E)), nt = (Q) => f(Q) ? Math.abs(M(Q).c - x(Q).c) : 1 / 0;
    U.sort((Q, y) => nt(Q) - nt(y) || x(Q).c - x(y).c || Q.edge.id.localeCompare(y.edge.id)), U.forEach((Q, y) => O.set(`${E}|${Q.edge.id}`, E === "high" ? b + Z.lanePad + y * Z.laneGap : -20 - y * Z.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [E, U] of m) {
    const nt = (W) => c(W) ? Math.abs(M(W).m - x(W).m) : 1e9 + x(W).c, Q = U.slice().sort((W, D) => nt(D) - nt(W) || W.edge.id.localeCompare(D.edge.id)), y = l[E], j = (g[E]?.dc ?? 0) + (y?.extent.c1 ?? 0) + Z.gutterPad;
    Q.forEach((W, D) => S.set(W, j + (Q.length - 1 - D) * p));
  }
  const T = (E) => s ? { x: E.m, y: E.c } : { x: E.c, y: E.m }, _ = (E) => s ? { x: E.m, y: E.c, width: E.mw, height: E.cw } : { x: E.c, y: E.m, width: E.cw, height: E.mw }, A = /* @__PURE__ */ new Map(), P = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map();
  l.forEach((E, U) => {
    for (const [nt, Q] of E.nodes) {
      const y = v(U, Q);
      A.set(nt, _(y));
      const j = t.rank.get(nt) ?? 0, W = N.get(j);
      N.set(j, W ? { m0: Math.min(W.m0, y.m), m1: Math.max(W.m1, y.m + y.mw), c0: Math.min(W.c0, y.c), c1: Math.max(W.c1, y.c + y.cw) } : { m0: y.m, m1: y.m + y.mw, c0: y.c, c1: y.c + y.cw });
    }
    for (const [nt, Q] of E.groups) {
      const y = _(v(U, Q));
      P.has(nt) || P.set(nt, y), G.set(nt, [...G.get(nt) ?? [], y]);
    }
  });
  const ct = (E, U) => U.map((nt) => $(E, nt)), it = /* @__PURE__ */ new Map();
  for (const E of r) {
    const U = l[E.bu]?.chains.get(E.edge.id);
    if (!U) continue;
    let nt = U.cubics.map((H) => ct(E.bu, H)), Q = $(E.bu, U.mid);
    const y = U.label ? v(E.bu, U.label) : null, j = U.labelAside ? v(E.bu, U.labelAside) : null;
    if (E.bu !== E.bv) {
      const H = l[E.bv]?.chains.get(E.edge.id);
      if (!H) continue;
      const at = $(E.bu, U.last), ut = $(E.bv, H.first), _t = O.get(`${d(E.bu)}|${E.edge.id}`) ?? b;
      if (c(E)) {
        const It = S.get(E) ?? (at.c + ut.c) / 2;
        nt.push(...Fs(Ds([at, { m: at.m, c: It }, { m: ut.m, c: It }, ut]))), U.label || (Q = { m: (at.m + ut.m) / 2, c: It });
      } else if (f(E))
        nt.push(...Fs(Ds([at, { m: _t, c: at.c }, { m: _t, c: ut.c }, ut]))), U.label || (Q = { m: _t, c: (at.c + ut.c) / 2 });
      else {
        const It = O.get(`${u(E.bv)}|${E.edge.id}`) ?? 0, ae = S.get(E) ?? at.c;
        nt.push(...Fs(Ds([at, { m: _t, c: at.c }, { m: _t, c: ae }, { m: It, c: ae }, { m: It, c: ut.c }, ut]))), U.label || (Q = { m: _t, c: (at.c + ae) / 2 });
      }
      nt.push(...H.cubics.map((It) => ct(E.bv, It)));
    }
    if (E.reversed && (nt = nt.slice().reverse().map((H) => [H[3], H[2], H[1], H[0]])), nt.length === 0) continue;
    const W = nt.map((H) => H.map(T)), D = W[W.length - 1];
    let B = { x: D[3].x - D[2].x, y: D[3].y - D[2].y };
    Math.hypot(B.x, B.y) < 0.01 && (B = { x: D[3].x - D[0].x, y: D[3].y - D[0].y });
    const F = Math.hypot(B.x, B.y) || 1;
    it.set(E.edge.id, {
      id: E.edge.id,
      segments: W,
      mid: T(Q),
      axis: s ? "horizontal" : "vertical",
      label: y ? _(y) : null,
      labelAside: j ? _(j) : null,
      start: W[0][0],
      end: D[3],
      endDirection: { x: B.x / F, y: B.y / F }
    });
  }
  let et = 1 / 0, rt = 1 / 0, st = -1 / 0, dt = -1 / 0;
  const q = (E) => {
    et = Math.min(et, E.x), rt = Math.min(rt, E.y), st = Math.max(st, E.x + E.width), dt = Math.max(dt, E.y + E.height);
  };
  for (const E of A.values()) q(E);
  for (const E of G.values()) for (const U of E) q(U);
  for (const E of it.values()) {
    E.label && q(E.label), E.labelAside && q(E.labelAside);
    for (const U of E.segments) for (const nt of U) q({ x: nt.x, y: nt.y, width: 0, height: 0 });
  }
  et === 1 / 0 && (et = 0, rt = 0, st = 0, dt = 0);
  const K = Z.margin - et, xt = Z.margin - rt, J = (E) => ({ x: E.x + K, y: E.y + xt, width: E.width, height: E.height }), tt = (E) => ({ x: E.x + K, y: E.y + xt });
  for (const [E, U] of A) A.set(E, J(U));
  for (const [E, U] of P) P.set(E, J(U));
  for (const [E, U] of G) G.set(E, U.map(J));
  for (const [E, U] of it)
    it.set(E, {
      ...U,
      segments: U.segments.map((nt) => nt.map(tt)),
      mid: tt(U.mid),
      label: U.label ? J(U.label) : null,
      labelAside: U.labelAside ? J(U.labelAside) : null,
      start: tt(U.start),
      end: tt(U.end)
    });
  return {
    layout: { direction: e.direction, width: st - et + 2 * Z.margin, height: dt - rt + 2 * Z.margin, nodes: A, groups: P, groupParts: G, edges: it, bands: n.bands.length },
    rankExtent: N
  };
}
function vi(e, t, n) {
  const s = lt.height - 2 * lt.pad, o = lt.height * n - 2 * lt.pad;
  return Math.min(lt.maxScale, o / Math.max(1, e), s / Math.max(1, t));
}
function dv(e, t) {
  const n = e.maxRank, s = new Set(e.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) o.add(Math.round(t(0, a)));
  const i = /* @__PURE__ */ new Set(), r = [];
  for (const a of [...o].sort((c, l) => c - l)) {
    const c = [];
    let l = 0;
    for (; l <= n; ) {
      let d = l;
      for (; d + 1 <= n && t(l, d + 1) <= a + 0.5; ) d++;
      if (d < n) {
        for (let u = d; u > l; u--)
          if (s.has(u + 1) && t(l, u) >= Z.foldUnitShare * a) {
            d = u;
            break;
          }
      }
      c.push([l, d]), l = d + 1;
    }
    if (c.length < 2 || c.length > Z.foldMax) continue;
    const h = c.map((d) => d.join("-")).join(",");
    i.has(h) || (i.add(h), r.push({ bands: c }));
  }
  return r;
}
function fv(e, t, n, s) {
  const o = n.direction === "right", i = n.aspect ?? 1, r = (v, x) => {
    let M = 1 / 0, O = -1 / 0, S = 1 / 0, T = -1 / 0;
    for (let _ = v; _ <= x; _++) {
      const A = e.rankExtent.get(_);
      A && (M = Math.min(M, A.m0), O = Math.max(O, A.m1), S = Math.min(S, A.c0), T = Math.max(T, A.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: O - M, cross: T - S };
  }, a = e.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = r(0, t.maxRank), d = Math.max(0, c - h.main), u = Math.max(0, l - h.cross), f = (v, x) => o ? vi(v, x, i) : vi(x, v, i), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), b = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), g = f(c, l), w = [], $ = (v, x) => {
    if (!x) return !0;
    const M = Z.foldTie;
    return v.zoom > x.zoom * M ? !0 : x.zoom > v.zoom * M ? !1 : v.wraps !== x.wraps ? v.wraps < x.wraps : v.inner !== x.inner ? v.inner < x.inner : v.plan.bands.length < x.plan.bands.length;
  };
  for (const v of dv(t, (x, M) => r(x, M).main)) {
    let x = 0, M = 0;
    for (const [A, P] of v.bands) {
      const G = r(A, P);
      x = Math.max(x, G.main), M += G.cross + u * Z.bandSlack;
    }
    const O = v.bands.length;
    M += u * (1 - Z.bandSlack) + (O - 1) * (2 * Z.gutterPad + Z.laneGap), x += d + 2 * Z.lanePad + 2 * Z.laneGap;
    const S = (A) => gi(v, t.rank.get(A) ?? 0);
    let T = 0, _ = 0;
    for (const A of b) {
      if (S(A.from) === S(A.to)) continue;
      T++;
      const P = m.get(A.from) ?? null;
      P !== null && P === (m.get(A.to) ?? null) && _++;
    }
    w.push({ plan: v, zoom: f(x, M), wraps: T, inner: _ });
  }
  return w.sort((v, x) => $(v, x) ? -1 : $(x, v) ? 1 : 0), w.filter((v) => v.zoom > g * Z.foldEstimateSlack).slice(0, Z.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function pv(e) {
  const t = [];
  for (const n of e.edges.values()) {
    const s = [];
    n.segments.forEach((o, i) => {
      i === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), t.push(s);
  }
  return t;
}
function mv(e, t, n, s) {
  const o = (t.x - e.x) * (s.y - n.y) - (t.y - e.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((n.x - e.x) * (s.y - n.y) - (n.y - e.y) * (s.x - n.x)) / o, r = ((n.x - e.x) * (t.y - e.y) - (n.y - e.y) * (t.x - e.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function gv(e) {
  const t = pv(e);
  let n = 0, s = 0;
  const o = (e.width + e.height) / 2, i = t.map((l) => {
    let h = 0, d = 1 / 0, u = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, b) => {
      b > 0 && (h += Math.hypot(m.x - l[b - 1].x, m.y - l[b - 1].y)), d = Math.min(d, m.x), u = Math.min(u, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: d, y0: u, x1: f, y1: p };
  });
  let r = 0;
  for (let l = 0; l < t.length; l++)
    for (let h = l + 1; h < t.length; h++) {
      const d = i[l], u = i[h];
      if (d.x1 < u.x0 || u.x1 < d.x0 || d.y1 < u.y0 || u.y1 < d.y0) continue;
      const f = t[l], p = t[h];
      for (let m = 1; m < f.length; m++) {
        const b = f[m - 1], g = f[m], w = Math.min(b.x, g.x), $ = Math.max(b.x, g.x), v = Math.min(b.y, g.y), x = Math.max(b.y, g.y);
        for (let M = 1; M < p.length; M++) {
          const O = p[M - 1], S = p[M];
          Math.max(O.x, S.x) < w || Math.min(O.x, S.x) > $ || Math.max(O.y, S.y) < v || Math.min(O.y, S.y) > x || mv(b, g, O, S) && r++;
        }
      }
    }
  const a = [...e.groupParts.values()].filter((l) => l.length > 1).length;
  let c = 0;
  for (const l of e.groupParts.values())
    for (const h of l) {
      let d = 0;
      for (const u of e.nodes.values()) {
        const f = Math.min(h.x + h.width, u.x + u.width) - Math.max(h.x, u.x), p = Math.min(h.y + h.height, u.y + u.height) - Math.max(h.y, u.y);
        f > 0 && p > 0 && (d += f * p);
      }
      c += Math.max(0, h.width * h.height - Z.frameFill * d);
    }
  return { length: n / Z.lineUnit, long: s, crossings: r, split: a, emptyFrame: c / (Z.lineUnit * Z.lineUnit) };
}
function bv(e) {
  return e.length + Z.scoreLong * e.long + Z.scoreCrossing * e.crossings + Z.scoreSplit * e.split + Z.scoreEmptyFrame * e.emptyFrame;
}
function vv(e) {
  const t = e.aspect ?? 1.7777777777777777, n = e.readable ?? Z.readableDefault, s = (c) => vi(c.width, c.height, t), o = e.nodes.length > Z.foldTryNodes, i = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (c, l, h) => {
    const d = gv(c);
    r.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: d, score: bv(d) });
  };
  for (const c of i) {
    const l = Ll(e, c), h = bi(e, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const d = s(h.layout), u = fv(h, l, e), f = e.nodes.length <= Z.foldTryNodes ? u : u.slice(0, 1);
    for (const p of f)
      d >= n && p.zoom < d / Z.textMuchSmaller || a(bi(e, l, p.plan).layout, c, p.plan.bands);
  }
  return r;
}
function yv(e, t) {
  const n = e.filter((s) => s.zoom >= t);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * Z.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * Z.scoreTie + Z.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return e.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / Z.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function wv(e) {
  if (e.aspect === void 0) {
    const s = Ll(e);
    return bi(e, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const t = e.readable ?? Z.readableDefault, n = vv(e);
  return (yv(n, t) ?? n[0]).layout;
}
function xv(e) {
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
const gt = {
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
}, Qe = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function io(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set(), i = s?.[n];
  typeof i == "string" && o.add(i);
  for (const r of e.scene.steps) {
    const a = r.set?.[t]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function kv(e, t) {
  const n = io(e, t, "sublabel");
  return n.length > 0 && n.every(Pl) ? I.sublabelMono : I.sublabel;
}
function Dl(e, t, n) {
  return e * I.label.line + (t > 0 ? gt.subGap + t * n.line : 0);
}
function $v(e, t, n) {
  const o = e.get(t)?.kind ?? "generic", i = xv(o), r = kv(e, t), a = io(e, t, "label"), c = io(e, t, "sublabel");
  let l = 0, h = 1, d = 0;
  for (const O of a) {
    const S = te(O, I.label, gt.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, We(S, I.label, n));
  }
  for (const O of c) {
    const S = te(O, r, gt.maxText, n);
    d = Math.max(d, S.length), l = Math.max(l, We(S, r, n));
  }
  l = Math.ceil(l);
  const u = Dl(h, d, r), f = i !== "person", p = f ? gt.glyph + gt.glyphGap : 0;
  let m = gt.padX, b = gt.padX, g = gt.padY, w = gt.padY;
  i === "cylinder" ? (g = gt.capRy * 2 + 7, w = 9) : i === "pipe" ? (m = gt.pipeRx * 2 + 6, b = gt.pipeRx + 12) : i === "cloud" ? (m = 22, b = 22, g = 15, w = 15) : i === "page" ? b = gt.padX + 4 : i === "person" && (g = 8 + gt.figure + 6, w = 6, m = 8, b = 8);
  let $ = m + p + l + b, v = g + u + w;
  i === "person" ? $ = Math.max($, 76) : $ = Math.max($, gt.minWidth), i !== "person" && (v = Math.max(v, gt.minHeight + (i === "cylinder" ? 8 : 0))), $ = Math.ceil($ / 2) * 2, v = Math.ceil(v / 2) * 2;
  const x = p + l, M = i === "person" ? ($ - l) / 2 : m + ($ - m - b - x) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: $,
    height: v,
    glyph: f,
    textX: i === "person" ? $ / 2 : M + p,
    textTop: g,
    textBottom: v - w,
    textWidth: l,
    centred: i === "person",
    subStyle: r
  };
}
function Mv(e, t, n) {
  const s = io(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((l) => l.mark?.[t] !== void 0 && l.mark[t] !== "none"), i = e.scene.steps.some((l) => {
    const h = l.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let r = 0, a = 1;
  for (const l of s) {
    const h = te(l, I.edgeLabel, Qe.maxText, n);
    a = Math.max(a, h.length), r = Math.max(r, We(h, I.edgeLabel, n));
  }
  const c = o ? Qe.markRoom : 0;
  return { width: Math.ceil(r) + c + 2, height: a * I.edgeLabel.line, textWidth: Math.ceil(r), markRoom: c, statusRoom: i ? Qe.statusRoom : 0 };
}
const Dt = {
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
}, Ae = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Yt = {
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
}, Xt = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, zn = 11, ma = 3, Os = 6, Bo = { mark: 24, badgeGap: 16, end: 8 }, ga = 13, Kt = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Fl = Math.min(I.label.size, I.edgeLabel.size, I.groupLabel.size, I.packet.size, I.frameTitle.size, I.stubName.size), Sv = lt.minText / Fl, ba = 1.25, yi = 16 / 9;
function va(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / yi) / Math.log(ba));
  return yi * ba ** Math.max(-8, Math.min(8, t));
}
const rs = I.stubName;
function nr(e, t, n) {
  const s = t === "error" ? Kt.errorRoom : 0;
  return e === null ? (t === "event" ? Kt.eventDot : Kt.dotWidth) + s : Math.ceil(n.width(e, I.packet)) + Kt.pad + s;
}
function _v(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e.scene.steps)
    for (const o of s.send ?? []) {
      const i = nr(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of e.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const c = e.level(e.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? i : Kt.height) + 2 * Kt.clear + Kt.travel;
          n.set(a, { across: Math.max(l.across, Kt.height / 2 + Kt.clear), along: Math.max(l.along, i / 2 + Kt.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function Ts(e, t, n) {
  const s = Math.min(1, Math.abs(e) / Math.max(1, t));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Ev(e, t) {
  const n = t - 2 * Xt.side, s = Math.max(2, Math.round(n / Xt.bumpWidth)), o = n / s;
  if (e < Xt.side || e > t - Xt.side) return Xt.base;
  const i = Math.min(s - 1, Math.floor((e - Xt.side) / o)), r = Xt.side + (i + 0.5) * o, a = o * Xt.bumpRadius, c = Xt.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function ya(e, t) {
  const n = t - Xt.base, s = n * Xt.lobe, o = (t + Xt.base) / 2, i = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), r = e - o;
  return Math.abs(r) >= s ? Xt.side : Math.max(0, Xt.side + i - Math.sqrt(s * s - r * r));
}
function zv(e, t) {
  const n = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (s, o) => Ts(s - o / 2, o / 2, gt.capRy), far: (s, o) => Ts(s - o / 2, o / 2, gt.capRy), centre: (s) => s / 2 };
    case "pipe":
      return t ? { near: (s, o) => Ts(s - o / 2, o / 2, gt.pipeRx), far: (s, o) => Ts(s - o / 2, o / 2, gt.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => Yt.headCy - Yt.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Yt.shoulderTop ? n / 2 - Yt.headR - 1 : o <= Yt.shoulderBottom ? n / 2 - Yt.shoulderHalf - 1 : Math.max(0, (n - e.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Yt.shoulderTop + Yt.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (s, o) => Math.max(0, ya(s, o) - 1), far: (s, o) => Math.max(0, ya(s, o) - 1), centre: (s) => (s + Xt.base) / 2 } : { near: (s) => Math.max(0, Ev(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Ov(e, t) {
  const n = e.width;
  return t ? () => [Yt.figureTop + Yt.portInset, Yt.shoulderBottom - Yt.portInset] : (s, o) => s === "near" ? [o / 2 - Yt.shoulderHalf + Yt.portInset, o / 2 + Yt.shoulderHalf - Yt.portInset] : [Math.max(0, (n - e.textWidth) / 2), Math.min(n, (n + e.textWidth) / 2)];
}
function Wl(e, t, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of e.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) s = Math.max(s, xe(i, n));
  return s;
}
function Tv(e, t, n, s) {
  const o = Wl(e, t.id, s), i = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: zn, nearEnd: zn, farStart: o > 0 ? ga : Os, farEnd: i ? zn : Os } : { nearStart: zn + ma, nearEnd: o > 0 ? Math.max(ga, o - yn.overhang + ma) : Os, farStart: zn, farEnd: i ? zn : Os };
}
function Rv(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let i = 0, r = s?.change !== null && s?.change !== void 0;
  for (const c of e.scene.steps) {
    const l = c.set?.[t];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (i = Math.max(i, xe(l.badge, n))), c.mark?.[t] !== void 0 && c.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, I.groupLabel));
  return Math.ceil(a + (r ? Bo.mark : 0) + (i > 0 ? i + Bo.badgeGap : 0) + Bo.end);
}
function Gl(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Av(e, t, n, s) {
  let o = 0;
  for (const i of Gl(e, t)) o = Math.max(o, n.width(i, s));
  return Math.ceil(o);
}
const ro = " › ";
function Pv(e, t) {
  const n = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Iv(e, t, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of e.objects.values())
    if (a.type === "node" && s.set(a.id, $v(e, a.id, t)), a.type === "edge") {
      const c = Mv(e, a.id, t);
      c && o.set(a.id, c);
    }
  const i = _v(e, t), r = /* @__PURE__ */ new Map();
  for (const [a, c] of e.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: Sv,
      nodes: c.nodes.map((d) => {
        const u = s.get(d), f = e.get(d)?.group ?? null, p = { id: d, width: u?.width ?? gt.minWidth, height: u?.height ?? gt.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!u) return p;
        const m = zv(u, l), b = u.shape === "person" ? Ov(u, l) : void 0;
        return { ...p, reserve: Tv(e, u, l, t), ...m ? { attach: m } : {}, ...b ? { span: b } : {} };
      }),
      edges: c.edges.map((d) => e.get(d)).filter((d) => d !== void 0 && d.ends !== null).map((d) => {
        const u = o.get(d.id), f = i.get(d.id);
        return {
          id: d.id,
          from: d.ends?.[0] ?? "",
          to: d.ends?.[1] ?? "",
          label: u ? { width: u.width, height: u.height } : null,
          labelGap: Qe.labelGap,
          statusRoom: u?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((d) => ({ id: d, labelWidth: Rv(e, d, t) }))
    };
    r.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: r };
}
function Hl(e, t, n) {
  const { nodes: s, edgeLabels: o, inputs: i } = Iv(e, t, n), r = /* @__PURE__ */ new Map();
  for (const [m, b] of i) r.set(m, wv(b));
  const a = r.get(pn(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), f = (m, b, g, w, $) => {
    c.set(m, { key: m, owner: b, layout: g, x: w, y: $ });
    for (const [v, x] of g.nodes) l.set(v, { x: x.x + w, y: x.y + $, width: x.width, height: x.height });
    for (const [v, x] of g.groupParts) {
      const M = x.map((O) => ({ x: O.x + w, y: O.y + $, width: O.width, height: O.height }));
      u.set(v, M), l.set(v, ye(M));
    }
  };
  f(pn(null), null, a, 0, 0);
  const p = (m) => {
    const b = c.get(pn(m)), g = e.level(m);
    if (!(!b || !g))
      for (const w of g.nodes) {
        const $ = r.get(pn(w)), v = b.layout.nodes.get(w), x = s.get(w);
        if (!$ || !v || !x) continue;
        const M = { x: v.x + b.x, y: v.y + b.y, width: v.width, height: v.height }, S = e.ancestors(w).map((J) => e.get(J)?.label ?? J).join(ro), T = Math.max(1, ...Gl(e, w).map((J) => te(J, I.label, x.textWidth, t).length)), _ = Dt.title + (T - 1) * I.frameTitle.line, A = I.frameTitle.size / I.label.size, P = (S ? t.width(S + ro, I.frameTitle) : 0) + x.textWidth * A, G = Dt.padX + Dt.statusGap + Dt.textGap + P + Dt.markGap + Dt.markRoom + Wl(e, w, t) + Dt.badgeInset + Dt.endRoom, N = [];
        for (const J of g.edges) {
          const tt = e.get(J), E = b.layout.edges.get(J);
          if (!tt?.ends || !E || tt.ends[0] !== w && tt.ends[1] !== w) continue;
          const U = tt.ends[1] === w, nt = U ? tt.ends[0] : tt.ends[1], Q = U ? E.end : E.start, y = b.layout.nodes.get(nt), j = Pv(Q, v), W = j === "left" || j === "right" ? (y ? y.y + y.height / 2 : Q.y) * 1e3 + Q.y : (y ? y.x + y.width / 2 : Q.x) * 1e3 + Q.x;
          N.push({ edge: J, other: nt, side: j, incoming: U, order: W, label: o.get(J), nameWidth: Av(e, nt, t, rs) });
        }
        const ct = /* @__PURE__ */ new Map();
        for (const J of N) ct.set(J.side, [...ct.get(J.side) ?? [], J]);
        for (const J of ct.values()) J.sort((tt, E) => tt.order - E.order || tt.edge.localeCompare(E.edge));
        const it = (J, tt) => tt === "left" || tt === "right" ? Math.max(Ae.pitchSide, (J.label?.height ?? 0) + Qe.labelGap + rs.line + Ae.pitchPad) : Math.max(J.nameWidth, 2 * ((J.label?.width ?? 0) + Qe.labelGap)) + Ae.pitchEnd, et = (J) => (ct.get(J) ?? []).reduce((tt, E) => tt + it(E, J), 0) + 2 * Ae.margin, rt = Math.max($.width, G, Dt.minWidth, et("top"), et("bottom")), st = _ + Math.max($.height, et("left"), et("right")), dt = { x: M.x + M.width / 2 - rt / 2, y: M.y + M.height / 2 - st / 2, width: rt, height: st }, q = dt.x + (rt - $.width) / 2, K = dt.y + _ + (st - _ - $.height) / 2, xt = [dt];
        for (const [J, tt] of ct) {
          const E = J === "left" || J === "right", U = tt.reduce((Q, y) => Q + it(y, J), 0);
          let nt = E ? dt.y + _ + (st - _) / 2 - U / 2 : dt.x + rt / 2 - U / 2;
          for (const Q of tt) {
            const y = it(Q, J), j = nt + y / 2;
            nt += y;
            const W = Q.label?.width ?? 0, D = Q.label?.height ?? 0, B = Math.max(Ae.length, E ? W + Ae.labelRoom : D + Ae.labelRoom), F = J === "right" || J === "bottom" ? 1 : -1, H = E ? { x: J === "right" ? dt.x + rt : dt.x, y: j } : { x: j, y: J === "bottom" ? dt.y + st : dt.y }, at = E ? { x: H.x + F * B, y: j } : { x: j, y: H.y + F * B }, ut = Q.incoming ? at : H, _t = Q.incoming ? H : at, It = { x: (ut.x + _t.x) / 2, y: (ut.y + _t.y) / 2 }, ae = _t.x - ut.x, Te = _t.y - ut.y, Gt = Math.hypot(ae, Te) || 1;
            let bt = null, qt = null;
            Q.label && (E ? (bt = { x: It.x - W / 2, y: It.y - Qe.labelGap - D, width: W, height: D }, qt = { ...bt, y: bt.y - Q.label.statusRoom }) : (bt = { x: It.x + Qe.labelGap, y: It.y - D / 2, width: W, height: D }, qt = { ...bt, x: bt.x + Q.label.statusRoom }));
            const dn = {
              segments: [[ut, { x: ut.x + ae / 3, y: ut.y + Te / 3 }, { x: ut.x + 2 * ae / 3, y: ut.y + 2 * Te / 3 }, _t]],
              mid: It,
              axis: E ? "horizontal" : "vertical",
              label: bt,
              labelAside: qt,
              start: ut,
              end: _t,
              endDirection: { x: ae / Gt, y: Te / Gt }
            }, He = rs.line;
            let Re, le;
            if (E) {
              const _n = at.x + F * Ae.nameGap;
              Re = { x: _n, y: j - He / 2, anchor: J === "right" ? "start" : "end" }, le = { x: J === "right" ? _n : _n - Q.nameWidth, y: j - He / 2, width: Q.nameWidth, height: He };
            } else {
              const _n = J === "bottom" ? at.y + Ae.nameGap : at.y - Ae.nameGap - He;
              Re = { x: j, y: _n, anchor: "middle" }, le = { x: j - Q.nameWidth / 2, y: _n, width: Q.nameWidth, height: He };
            }
            const Un = ye([
              { x: Math.min(ut.x, _t.x), y: Math.min(ut.y, _t.y), width: Math.abs(ae), height: Math.abs(Te) },
              le,
              ...qt ? [qt] : [],
              ...bt ? [bt] : []
            ]);
            xt.push(Un);
            const Uh = { edge: Q.edge, owner: w, other: Q.other, side: J, route: dn, name: Re, nameRect: le, bounds: Un };
            let vs = d.get(Q.edge);
            vs || (vs = /* @__PURE__ */ new Map(), d.set(Q.edge, vs)), vs.set(w, Uh);
          }
        }
        h.set(w, { id: w, rect: dt, title: _, prefix: S, bounds: ye(xt) }), f(pn(w), w, $, q, K), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: u, stubs: d, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Cv = {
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
}, jv = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, Uo = { node: 9, group: 12 }, Lv = 10;
function wi(e, t, n, s = 0) {
  const o = n.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = e.get(t)?.ends;
  return i && s < 2 ? `${wi(e, i[0], n, s + 1)} → ${wi(e, i[1], n, s + 1)}` : t;
}
function Nv(e) {
  return [...e.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function sr(e, t) {
  const n = e.get(t), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Zv(e, t, n, s) {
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
  o.group !== null && n.drawn.has(o.group) && (i.push({ role: "inside", id: o.group, label: n.label(o.group) }), r.push(`inside group ${R(n.label(o.group))}`)), o.level !== null && n.drawn.has(o.level) && (i.push({ role: "inside", id: o.level, label: n.label(o.level) }), r.push(`inside ${R(n.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const c = e.level(t)?.nodes ?? [], l = n.openPath.includes(t);
    if (l)
      for (const h of c) n.drawn.has(h) && i.push({ role: "contains", id: h, label: n.label(h) });
    a.push(l ? `It is open: the picture shows the ${ui(c.length, "node")} inside it.` : `It holds a smaller flow of ${ui(c.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: Cv[o.kind],
    kind: o.kind,
    ...sr(e, t),
    where: r,
    told: ["inside"],
    packets: s.moment.packets.filter((c) => c.path.includes(t)).map((c) => ({ label: c.label, tone: c.tone })),
    relations: i,
    sentences: a
  };
}
function Dv(e, t, n, s) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", c = [];
  n.drawn.has(i) && c.push({ role: "from", id: i, label: n.label(i) }), n.drawn.has(r) && c.push({ role: "to", id: r, label: n.label(r) });
  const l = [`from ${R(n.label(i))} to ${R(n.label(r))}`, jv[a]];
  o.level !== null && n.drawn.has(o.level) && l.push(`inside ${R(n.label(o.level))}`);
  const h = se(s.lasting), d = [];
  return h !== null && vn(e, t, s.lasting) && d.push(`It is drawn as a short stub at the frame of ${R(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...sr(e, t),
    extra: { style: a, from: i, to: r },
    where: l,
    told: ["from", "to"],
    packets: s.moment.packets.filter((u) => u.hops.some((f) => f.edge === t)).map((u) => ({ label: u.label, tone: u.tone })),
    relations: c,
    sentences: d
  };
}
function Fv(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (e.level(s.level)?.nodes ?? []).filter((r) => e.get(r)?.group === t && n.drawn.has(r)), i = [];
  return s.level !== null && n.drawn.has(s.level) && i.push(`inside ${R(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...sr(e, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: n.label(r) }))
  };
}
function wa(e, t) {
  const n = Object.create(e);
  return n.state = (s) => t.get(s) ?? e.state(s), n;
}
class Wv {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const n = El(this.engine.model, t);
    return { open: t, openPath: n, openNodes: new Set(n) };
  }
  viewed(t, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (se(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = Fb(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, i)), i;
  }
  frame(t, n, s, o, i) {
    const r = this.engine.model, a = this.engine.machine, c = this.viewed(t, i.to), l = t < 0 ? pi(r, wa(a, /* @__PURE__ */ new Map([[-1, c]])), -1, 0, o, !1) : Rl(r, wa(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, c]])), t, n, s, o), h = o === "reduced" ? 1 : pt(i.p), d = i.from !== i.to && h < 1, u = d ? this.viewed(t, i.from) : c, f = d ? 1 - pt(2 * h) : 0, p = d ? pt(2 * h - 1) : 1;
    if (d) {
      for (const [b, g] of l.objects) {
        const w = u.drawn.has(b), $ = c.drawn.has(b);
        w !== $ && l.objects.set(b, { ...g, visible: $ ? p * g.visible : f, entering: $ ? "appear" : "disappear" });
      }
      for (const b of l.open.keys()) {
        const g = u.lasting.openNodes.has(b), w = c.lasting.openNodes.has(b);
        g !== w && l.open.set(b, w ? be(pt(2 * h)) : 1 - be(pt(2 * h - 1)));
      }
      l.forms = tr(r, u.lasting, c.lasting, f, p);
    }
    const m = (b) => {
      const g = se(u.lasting) === b, w = se(c.lasting) === b;
      return g === w ? w ? 1 : 0 : w ? p : f;
    };
    return l.packets = l.packets.flatMap((b) => {
      const g = m(b.level);
      return g > 0 ? [{ ...b, opacity: b.opacity * g }] : [];
    }), l.common = {
      ...l.common,
      callouts: l.common.callouts.flatMap((b) => {
        const g = u.drawn.has(b.at), w = c.drawn.has(b.at), $ = g === w ? w ? 1 : 0 : w ? p : f;
        return $ > 0 ? [{ ...b, opacity: b.opacity * $ }] : [];
      })
    }, l.viewState = c, l;
  }
}
function Gv(e) {
  const t = e.model, n = new Wv(e), s = Nv(t);
  return {
    state: (o) => e.state(o),
    order: (o) => s.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => wi(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return Zv(t, o, i, r);
        case "edge":
          return Dv(t, o, i, r);
        case "group":
          return Fv(t, o, i);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => se(e.state(o).lasting),
      drawn: (o, i) => n.viewed(o, i).drawn,
      frame: (o, i, r, a, c) => n.frame(o, i, r, a, c)
    }
  };
}
function Bl(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function Hv(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : { x: Rt(e.x, t.x, n), y: Rt(e.y, t.y, n), width: Rt(e.width, t.width, n), height: Rt(e.height, t.height, n) };
}
function xa(e, t, n, s) {
  const o = t.label && t.labelAside ? n === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: Tl(t.segments, Lv), areas: [...o ? [o] : [], ...s] };
}
function Bv(e, t, n) {
  const s = e.model, o = Bl(e, n), i = o.lasting, r = se(i), a = o.drawn, c = [];
  for (const [l, h] of s.levels) {
    const d = t.levels.get(l);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      for (const b of t.parts.get(p) ?? (m ? [m] : [])) c.push({ id: p, form: "body", rect: b, radius: Uo.group });
    }
    const u = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const m = o.objects.get(p)?.status ?? "idle";
      if (r !== null && vn(s, p, i)) {
        const g = t.stubs.get(p)?.get(r);
        g && u.push(xa(p, g.route, m, [g.nameRect]));
        continue;
      }
      const b = d?.layout.edges.get(p);
      b && d && c.push(xa(p, jl(b, d.x, d.y), m, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      if (!m) continue;
      const b = t.frames.get(p);
      if (!b) {
        c.push({ id: p, form: "body", rect: m, radius: Uo.node });
        continue;
      }
      const g = pt(n.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: Hv(m, b.rect, g), radius: Rt(Uo.node, Dt.radius, g) });
    }
    c.push(...f, ...u);
  }
  return c;
}
function Uv(e, t, n) {
  const s = se(Bl(e, n).lasting);
  if (s === null) return null;
  const o = t.frames.get(s);
  return !o || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
}
function ao(e, t, n) {
  const s = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  return s <= 0 ? 0 : n - Math.sqrt(Math.max(0, n * n - Math.min(s, n) ** 2));
}
function Ul(e, t, n, s) {
  const o = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  if (o <= 0) return 0;
  const i = Math.min(1, o / Math.max(1e-6, n));
  return s * (1 - Math.sqrt(Math.max(0, 1 - i * i)));
}
function Vl(e, t) {
  const n = e - 2 * t.side, s = Math.max(2, Math.round(n / t.bumpWidth));
  return { bumps: s, bw: n / s };
}
function Vv(e, t, n) {
  const { bumps: s, bw: o } = Vl(t, n);
  if (e <= n.side || e >= t - n.side) return n.base;
  const i = Math.min(s - 1, Math.floor((e - n.side) / o)), r = n.side + (i + 0.5) * o, a = o * n.bumpRadius, c = n.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function ql(e, t, n) {
  const s = Math.min(1, Math.abs(e - t / 2) / Math.max(1e-6, t / 2));
  return n * Math.sqrt(Math.max(0, 1 - s * s));
}
function qv(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return o.capRy + ql(t, n, o.capRy);
    case "pipe":
      return Ul(t, n, o.pipeRx, s / 2);
    case "cloud":
      return Vv(t, n, o.cloud);
    case "page":
      return Math.max(t < 4 ? ao(t, n, 4) : 0, t - (n - o.fold));
    case "person":
      return 0;
    default:
      return ao(t, n, o.radius);
  }
}
function Xv(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return s - o.capRy + ql(t, n, o.capRy);
    case "pipe":
      return s - Ul(t, n, o.pipeRx, s / 2);
    case "cloud":
      return s;
    case "page":
      return s - ao(t, n, 4);
    case "person":
      return s;
    default:
      return s - ao(t, n, o.radius);
  }
}
function Yv(e, t, n) {
  const s = [t, n], o = e.width;
  if (e.shape === "cylinder" && o / 2 > t && o / 2 < n && s.push(o / 2), e.shape === "cloud") {
    const i = e.spec.cloud, { bumps: r, bw: a } = Vl(o, i);
    for (let c = 0; c <= r; c++) {
      const l = i.side + c * a;
      l > t && l < n && s.push(l);
    }
  }
  return s;
}
function Kv(e, t, n) {
  const s = Yv(e, Math.min(t, n), Math.max(t, n));
  return { top: Math.max(...s.map((o) => qv(e, o))), bottom: Math.min(...s.map((o) => Xv(e, o))) };
}
function Xl(e, t, n, s, o = -1 / 0) {
  const i = Kv(e, t, n);
  return Math.max(o, (i.top + i.bottom - s) / 2);
}
const Yl = { radius: 9, capRy: gt.capRy, pipeRx: gt.pipeRx, fold: gt.fold, cloud: Xt };
function Jv(e, t, n) {
  return { shape: e.shape, width: t, height: n, spec: Yl };
}
function Qv(e, t, n, s) {
  const o = (t - e.width) / 2;
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - s) / 2;
  const i = e.glyph ? gt.glyph + gt.glyphGap : 0, r = o + e.textX - i;
  return Xl(Jv(e, t, n), r, r + i + e.textWidth, s);
}
const Se = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Kl = Yl.radius, ka = 12, Jl = 9, $a = { probe: 6 }, tn = { node: 6, label: 3, glyph: Jl }, Ma = { node: 10, edge: 6 }, Yn = { body: 0.24, person: 0.4, labelPad: 2, reach: 600 }, Ue = 1e5;
function ty(e, t, n) {
  const s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = gt.capRy;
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
      const o = gt.pipeRx;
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
      const o = Yt, i = t / 2, r = `M${k(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i + o.headR)} ${o.headCy}Z`, a = k(i - o.shoulderHalf), c = k(i + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${k(i - o.curveCtrlX)} ${o.shoulderTop} ${k(i)} ${o.shoulderTop}C${k(i + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Xt, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), c = r / a;
      let l = `M${k(o.side)} ${k(n)}H${k(t - o.side)}A${k(i)} ${k(i)} 0 0 0 ${k(t - o.side)} ${k(o.base)}`;
      for (let h = 0; h < a; h++) {
        const d = t - o.side - (h + 1) * c;
        l += `A${k(c * o.bumpRadius)} ${k(c * o.bumpRadius)} 0 0 0 ${k(d)} ${k(o.base)}`;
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
      const o = gt.fold;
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
      return { body: Vt(0, 0, t, n, Kl), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: n }, ring: s };
  }
}
function ey(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${k(s)} ${k(o)}) scale(${k(i)} ${k(r)}) translate(${k(-s)} ${k(-o)})` };
}
class ny {
  constructor(t, n, s, o, i, r, a, c) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = ty(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = z(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": s, transform: Jt(o.x, o.y) }, n);
    const l = z(t, "g", {}, this.root);
    this.rings = new Ge(t, l), this.fill = z(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = z(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = z(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = z(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = z(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let d = 0; d < 2; d++)
      this.outlines.push({
        closed: z(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? z(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = z(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = Cl(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = z(t, "g", {}, this.root), this.labels = [0, 1].map(() => new Qt(t, this.labelGroup, "rv-label", I.label, r.measure)), a && (this.prefix = new Qt(t, this.root, "rv-frame-prefix", I.frameTitle, r.measure)), this.subGroup = z(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Qt(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = Bb(t), this.root.appendChild(this.open), C(this.open, "transform", Jt(this.paths.open.x, this.paths.open.y))), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: an(d, u), dots: [] })), a && (this.openMark = new we(t, this.root, Fe, (d, u) => ({ element: an(d, u), dots: [] }))), this.status = new we(t, this.root, hn, (d, u) => u === "idle" ? null : Ao(d, u)), this.badge = new Bn(t, this.root, r);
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
  lines(t, n) {
    if (t === null) return 0;
    const s = `${n ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(s);
    return o === void 0 && (o = te(t, n ? this.box.subStyle : I.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(t, n) {
    const s = Dl(this.lines(t, !1), this.lines(n, !0), this.box.subStyle);
    return this.box.centred ? this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2 : Qv(this.box, this.rect.width, this.rect.height, s);
  }
  morphRect(t) {
    const n = this.local;
    return !n || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Rt(0, n.x, t), y: Rt(0, n.y, t), width: Rt(this.rect.width, n.width, t), height: Rt(this.rect.height, n.height, t) };
  }
  draw(t, n, s, o, i) {
    const r = ke(t), a = t.visible * r;
    if (V(this.root, a), a <= 0) return;
    const c = this.local ? pt(n) : 0, l = this.box.shape === "person" ? Yn.person : Yn.body;
    V(this.light, pt(i * (1 - c) * l / Math.max(r, 1e-3)));
    const h = this.box, d = ie(t.status, "off"), u = ie(t.status, "error"), f = ie(t.mark, "removed"), p = this.morphRect(c), m = Vt(p.x, p.y, p.width, p.height, Rt(Kl, Dt.radius, c));
    if (this.openFill) {
      C(this.openFill, "d", m);
      for (const K of this.outlines) K.open && C(K.open, "d", m);
    }
    const b = c > 0 ? 1 : 0;
    V(this.fill, (1 - d) * (1 - b)), this.openFill && V(this.openFill, b), C(this.hatch, "d", c > 0.5 ? m : this.paths.body), V(this.hatch, u), this.detail && V(this.detail, 1 - c), jt(t.mark).forEach(([K, xt], J) => {
      const tt = this.outlines[J];
      if (tt) {
        if (tt.mark !== K) {
          tt.mark = K;
          const E = `rv-outline${K ? ` rv-m-${K}` : ""}`;
          C(tt.closed, "class", E), tt.open && C(tt.open, "class", E);
        }
        V(tt.closed, xt * (tt.open ? 1 - b : 1)), tt.open && V(tt.open, xt * b);
      }
    });
    const g = h.centred ? "middle" : "start";
    jt(t.label).forEach(([K, xt], J) => {
      const tt = this.labels[J];
      tt && (tt.set(K, { x: 0, y: 0, anchor: g, width: h.textWidth, line: I.label.line }), tt.opacity(xt), tt.strike(f), tt.fill(d > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(d * 100)}%, var(--rv-text))` : null));
    });
    const w = this.textTop(t.label.to, t.sublabel.to), $ = h.textX + this.dx;
    let v = $, x = w, M = 1;
    const O = I.frameTitle.size / I.label.size, S = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * O, T = this.local, _ = T ? T.y + Dt.title / 2 : 0, A = T ? T.x + Dt.padX + Dt.statusGap + Dt.textGap : 0, P = o ? `${o}${ro}` : "", G = P ? this.env.measure.width(P, I.frameTitle) : 0;
    if (T && this.frame) {
      const K = Math.max(1, this.lines(t.label.to, !1)), xt = A + G + (h.centred ? S / 2 : 0), J = T.y + (this.frame.title - K * I.label.line * O) / 2;
      v = Rt($, xt, c), x = Rt(w, J, c), M = Rt(1, O, c);
    }
    C(this.labelGroup, "transform", Jt(v, x, M)), this.kind && (C(this.kind, "transform", Jt($ - gt.glyph - gt.glyphGap, w + I.label.line / 2 - gt.glyph / 2)), V(this.kind, 1 - c));
    const N = w + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * I.label.line + gt.subGap);
    jt(t.sublabel).forEach(([K, xt], J) => {
      const tt = this.subs[J];
      tt && (tt.set(K, { x: $, y: N, anchor: g, width: h.textWidth, line: h.subStyle.line }), tt.opacity(xt * (1 - c)));
    });
    const ct = pt(2 * c - 1);
    if (this.prefix && T && (this.prefix.set(P || null, { x: p.x + (A - T.x), y: p.y + (Dt.title - I.frameTitle.line) / 2, anchor: "start", width: 1e5, line: I.frameTitle.line }), this.prefix.opacity(ct)), this.rule && this.frame) {
      const K = p.y + this.frame.title;
      C(this.rule, "x1", p.x), C(this.rule, "x2", p.x + p.width), C(this.rule, "y1", K), C(this.rule, "y2", K), V(this.rule, ct);
    }
    const it = this.paths;
    this.open && V(this.open, 1 - c);
    const et = T ? { x: T.x + Dt.padX + Jl - 1, y: _ } : it.status;
    this.status.draw(t.status, { x: Rt(it.status.x, et.x, c), y: Rt(it.status.y, et.y, c), scale: 1 }, s);
    const rt = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, st = h.centred ? v + rt / 2 : v + rt, dt = pt(2 * c - 1);
    c > 0 && this.openMark ? (this.mark.draw(t.mark, { x: it.mark.x, y: it.mark.y, scale: 1 }, 0), V(this.mark.group, pt(1 - 2 * c)), this.openMark.draw(t.mark, { x: st + Dt.markGap, y: x + I.label.line * M / 2, scale: 1 }, 0), V(this.openMark.group, dt)) : (this.mark.draw(t.mark, { x: it.mark.x, y: it.mark.y, scale: 1 }, 0), V(this.mark.group, 1), this.openMark && V(this.openMark.group, 0));
    const q = T ? { x: T.x + T.width - Dt.badgeInset, y: _ } : it.badge;
    this.badge.draw(t.badge, { x: Rt(it.badge.x, q.x, c), y: Rt(it.badge.y, q.y, c), scale: 1, align: c > 0.5 ? "end" : it.badgeAlign }), this.rings.draw(t.pulses, (K) => c > 0 ? { d: Vt(p.x - K, p.y - K, p.width + 2 * K, p.height + 2 * K, Dt.radius + K) } : ey(it, K));
  }
  hideRects() {
    const t = this.rect;
    if (this.box.shape !== "person") return [t];
    const n = this.paths.ring, s = Math.max(this.box.textWidth, n.width), o = this.box.textTop - Yn.labelPad;
    return [
      { x: t.x + n.x, y: t.y + n.y, width: n.width, height: n.height },
      { x: t.x + (t.width - s) / 2, y: t.y + o, width: s, height: t.height - o }
    ];
  }
  maskInto(t, n) {
    if (this.box.shape === "person") {
      for (const s of this.hideRects()) z(t, "rect", { ...s, fill: "black" }, n);
      return;
    }
    z(t, "path", { d: this.paths.body, transform: Jt(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(t, n) {
    const s = this.hideRects(), o = (a) => s.some((c) => a.x >= c.x - 0.5 && a.x <= c.x + c.width + 0.5 && a.y >= c.y - 0.5 && a.y <= c.y + c.height + 0.5), i = (a) => ({ x: t.x + n.x * a, y: t.y + n.y * a });
    let r = 0;
    for (; r < Yn.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < Yn.reach && o(i(r + 1)); ) r += 1;
    return r;
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + n.x - tn.glyph, y: this.rect.y + n.y - tn.glyph, width: 2 * tn.glyph, height: 2 * tn.glyph });
    return t;
  }
}
class sy {
  constructor(t, n, s, o, i) {
    this.id = s, this.rects = o, this.root = z(t, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((r) => {
      const a = new Ge(t, z(t, "g", {}, this.root)), c = { x: r.x, y: r.y, width: r.width, height: r.height, rx: ka };
      z(t, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: z(t, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Qt(t, this.root, "rv-group-label", I.groupLabel, i.measure));
      return { rect: r, outlines: l, labels: h, rings: a };
    }), this.mark = new we(t, this.root, Fe, (r, a) => ({ element: an(r, a), dots: [] })), this.badge = new Bn(t, this.root, i);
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
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, Se.padX * 2 + this.titleWidth + 2 * Se.markGap), height: Se.height }));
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
    const n = t.visible * ke(t);
    if (V(this.root, n), n <= 0) return;
    const s = ie(t.mark, "removed");
    for (const r of this.parts) {
      jt(t.mark).forEach(([c, l], h) => {
        const d = r.outlines[h];
        d && (d.mark !== c && (d.mark = c, C(d.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), V(d.el, l));
      }), jt(t.label).forEach(([c, l], h) => {
        const d = r.labels[h];
        d && (d.set(c, { x: r.rect.x + Se.padX, y: r.rect.y + Se.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * Se.padX), line: I.groupLabel.line }), d.opacity(l), d.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (c) => ({ d: Vt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, ka + c) }));
    }
    const o = this.rect, i = o.y + Se.top + I.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + Se.padX + this.titleWidth + Se.markGap, y: i, scale: Se.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - Se.badgeInset, y: i, scale: 1, align: "end" });
  }
}
class oy {
  constructor(t, n, s, o, i, r) {
    this.stub = s, this.line = new er(t, n, s.edge, s.route, o, i, r, "rv-edge rv-stub"), this.name = new Qt(t, this.line.extra, "rv-stub-name", rs, r.measure);
  }
  stub;
  line;
  name;
  draw(t, n, s) {
    this.line.draw(t, 0, n), !(n * t.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: rs.line });
  }
}
class iy {
  constructor(t, n, s) {
    this.env = s, this.holder = z(t, "g", {}, n), this.root = z(t, "g", { class: "rv-packet" }, this.holder), this.halo = z(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = z(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = z(t, "path", { class: "rv-packet-cross" }, this.root), this.text = z(t, "text", { "text-anchor": "middle", y: ps(I.packet.size) }, this.root);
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
  hideIn(t, n, s, o) {
    if (this.maskKey === t) return;
    this.maskKey = t;
    const i = this.holder.ownerDocument;
    this.mask?.remove();
    const r = z(i, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -Ue, y: -Ue, width: 2 * Ue, height: 2 * Ue }, n);
    z(i, "rect", { x: -Ue, y: -Ue, width: 2 * Ue, height: 2 * Ue, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, C(this.holder, "mask", `url(#${s})`);
  }
  hide() {
    V(this.root, 0), this.clearMask(), C(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, C(this.holder, "mask", null));
  }
  setup(t, n) {
    if (this.tone === t && this.label === n) return;
    this.tone = t, this.label = n, C(this.root, "class", `rv-packet rv-packet-${t}`);
    const s = t === "error" ? Kt.errorRoom : 0, o = Kt.height, i = nr(n, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = Kt.dotWidth / 2;
    let c;
    if (t === "event") {
      const l = n === null ? r : 7;
      c = n === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + l} ${-o / 2}H${r - l}L${r} 0L${r - l} ${o / 2}H${-r + l}Z`;
    } else {
      const l = n === null ? Math.min(r, a) : o / 2;
      c = Vt(-r, -(n === null ? a : o / 2), i, n === null ? 2 * a : o, l);
    }
    if (C(this.shape, "d", c), C(this.halo, "d", c), C(this.text, "x", s / 2), this.text.textContent = n ?? "", t === "error") {
      const l = -r + 9;
      C(this.cross, "d", `M${k(l - 2.6)} -2.6L${k(l + 2.6)} 2.6M${k(l + 2.6)} -2.6L${k(l - 2.6)} 2.6`), V(this.cross, 1);
    } else V(this.cross, 0);
  }
}
class ry {
  constructor(t, n, s, o) {
    this.owner = s, this.index = o, this.root = z(t, "g", { class: "rv-level" }, n), this.groups = z(t, "g", {}, this.root), this.edges = z(t, "g", {}, this.root), this.nodes = z(t, "g", {}, this.root), this.frames = z(t, "g", {}, this.root), this.stubs = z(t, "g", {}, this.root), this.packets = z(t, "g", {}, this.root);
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
function Rs(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class ay {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = va(n.aspect), this.layout = Hl(t.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-flow" });
    const o = z(s, "defs", {}, this.element);
    this.defs = o;
    const i = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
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
  buildLevel(t, n) {
    const s = this.model.level(t);
    if (!s) return;
    const o = this.env.document, i = new ry(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new sy(o, i.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = r?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !r) continue;
      const d = h.style ?? "sync", u = this.layout.edgeLabels.get(c);
      this.edges.set(c, new er(o, i.edges, c, jl(l, r.x, r.y), d, u, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, b] of f) p.set(m, new oy(o, i.stubs, b, d, u, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const d = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new ny(o, d ? i.frames : i.nodes, c, l, h, this.env, d, n)), d && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(t) {
    return va(t) === this.aspect;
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
    const o = se(n.lasting);
    if (s.type === "node") {
      if (t === o) return this.frameBounds(t);
      const a = this.layout.rects.get(t);
      return a ? At(a, Ma.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(t);
    if (o !== null && vn(this.model, t, n.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(n.objects.get(t)?.status);
    return At(ye([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), Ma.edge);
  }
  bounds(t, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (t.kind === "all") {
      const r = se(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: ye(o), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), i = se(o.lasting);
    if (s.type === "edge") {
      if (i !== null && vn(this.model, t, o.lasting)) {
        const h = this.stubs.get(t)?.get(i);
        if (!h) return;
        const d = h.line.labelRect(o.objects.get(t)?.status), u = h.stub.route.mid;
        return d ?? { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const r = this.edges.get(t);
      if (!r) return;
      const a = r.geometry.mid, c = r.labelRect(o.objects.get(t)?.status), l = this.layout.edgeLabels.get(t)?.markRoom ?? 0;
      return c ? { ...c, x: c.x + l, width: Math.max(1, c.width - l) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === i) {
      const r = this.layout.frames.get(t);
      if (r) return { x: r.rect.x, y: r.rect.y, width: r.rect.width, height: r.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = se(s.lasting), i = [], r = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        i.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      i.push(At(l.rect, tn.node));
      const d = l.badgeRect(h?.badge ?? null);
      d && i.push(At(d, 2)), i.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && i.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && vn(this.model, c, s.lasting)) {
        const u = this.stubs.get(c)?.get(o);
        if (!u) continue;
        const f = u.line.labelRect(h);
        f && i.push(At(f, tn.label)), i.push(At(u.stub.nameRect, tn.label)), r.push(u.line.geometry.samples);
        continue;
      }
      const d = l.labelRect(h);
      d && i.push(At(d, tn.label)), r.push(l.geometry.samples.filter((u, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = nr(c.label, c.tone, this.env.measure), h = this.trackFor(t, `packet:${String(c.index)}`, c.hops, l);
      if (h)
        for (const d of h.hops) {
          const u = Math.max(8, l / 2);
          for (let f = d.lo; f <= d.hi + 0.01; f += u) {
            const p = d.line.at(d.line.length > 0 ? f / d.line.length : 0).point;
            i.push({ x: p.x - l / 2, y: p.y - Kt.height / 2, width: l, height: Kt.height });
          }
        }
    }
    const a = { rects: i, lines: r };
    return this.obstacleCache.set(t, a), a;
  }
  trackFor(t, n, s, o) {
    const i = `${String(t)}|${n}|${String(o)}`;
    if (this.tracks.has(i)) return this.tracks.get(i) ?? null;
    const r = [];
    let a = 0;
    const c = Kt.height;
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const m = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), b = new fs(m), g = b.length, w = (M, O) => {
        const S = b.at(M / Math.max(1, g)).point, T = b.at(O / Math.max(1, g)).point, _ = Math.hypot(T.x - S.x, T.y - S.y) || 1;
        return { x: (T.x - S.x) / _, y: (T.y - S.y) / _ };
      }, $ = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (c / 2) + Kt.clear;
      let v = $(w(0, Math.min(g, $a.probe))), x = g - $(w(g, Math.max(0, g - $a.probe)));
      x < v && (v = g / 2, x = g / 2), r.push({ line: b, lo: v, hi: x, start: a }), a += x - v;
    }
    const l = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(l)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const d = Nb({
      path: l,
      lines: r.map((f) => f.line.points),
      width: o,
      height: c,
      room: (f, p, m) => this.nodes.get(f)?.room(p, m) ?? 0
    }), u = { hops: r, total: a, width: o, passage: d, nodes: h };
    return this.tracks.set(i, u), u;
  }
  placePacket(t, n) {
    const s = t.hops[t.hops.length - 1];
    if (!s) return null;
    if (n.still || !t.passage) {
      const i = s.hi;
      return { point: s.line.at(s.line.length > 0 ? i / s.line.length : 0).point, opacity: n.opacity, lights: /* @__PURE__ */ new Map() };
    }
    const o = Db(t.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(t, n) {
    return this.model.ancestors(t).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(ro);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
        for (const [d, u] of h) {
          const f = u.stub.other;
          u.draw(c, l?.stubs.get(d) ?? 0, t.objects.get(f)?.label.to ?? this.model.get(f)?.label ?? f);
        }
    }
    const s = /* @__PURE__ */ new Map(), o = [], i = /* @__PURE__ */ new Set();
    for (const r of [...t.packets, ...t.landings]) {
      const a = this.levels.get(r.level);
      if (!a) continue;
      let c = a.packetViews.get(r.key);
      if (!c) {
        c = new iy(this.env.document, a.packets, this.env);
        const d = Rs(r.key), u = [...a.packetViews].filter(([f]) => Rs(f) > d).sort((f, p) => Rs(f[0]) - Rs(p[0]))[0];
        u && a.packets.insertBefore(c.holder, u[1].holder), a.packetViews.set(r.key, c);
      }
      c.setup(r.tone, r.label);
      const l = this.trackFor(t.step, r.key, r.hops, c.width), h = l ? this.placePacket(l, r) : null;
      if (!(!l || !h)) {
        for (const [d, u] of h.lights) s.set(d, Math.max(s.get(d) ?? 0, u));
        h.opacity <= 0 || (r.still ? c.clearMask() : c.hideIn(`${String(t.step)}|${r.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${r.key.replace(/[^\w-]/g, "-")}`, l.nodes), o.push({ view: c, point: h.point, opacity: h.opacity }));
      }
    }
    for (const [r, a] of this.nodes) {
      const c = t.objects.get(r);
      c && a.draw(c, t.open.get(r) ?? 0, t.busyPhase, a.frame ? this.prefixOf(r, t) : "", s.get(r) ?? 0);
    }
    for (const [r, a] of this.levels)
      r !== null && C(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: c } of o)
      C(r.holder, "visibility", null), C(r.root, "transform", Jt(a.x, a.y)), V(r.root, c), i.add(r);
    for (const r of this.levels.values()) for (const a of r.packetViews.values()) i.has(a) || a.hide();
  }
  shapes(t) {
    return Bv(this.engine, this.layout, t);
  }
  back(t) {
    return Uv(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class cy {
  constructor(t) {
    this.scene = t, this.model = new Qi(t), this.machine = new un(this.model.index, t.steps, zl(this.model)), this.selection = Gv(this);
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
    return t < 0 ? pi(this.model, this.machine, -1, 0, o, !1) : Rl(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return pi(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new ay(this, t);
  }
}
const $t = {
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
function Ql(e) {
  return Math.max($t.titleMin, Math.min($t.titleMax, e * $t.titleShare - $t.titleX));
}
function ly(e, t, n) {
  return te(e, I.title, Ql(t), n).length * I.title.line;
}
function ms(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, ly(o, t, n));
  return s > 0 ? Math.max(0, $t.titleY + s + $t.titleGap - lt.pad / 2) : 0;
}
const Kn = /* @__PURE__ */ new Map(), hy = 64;
function uy(e) {
  const t = JSON.stringify(e), n = Kn.get(t);
  if (n) return n;
  const s = dy(e);
  if (Kn.size >= hy) {
    const o = Kn.keys().next().value;
    o !== void 0 && Kn.delete(o);
  }
  return Kn.set(t, s), s;
}
function Sa(e, t, n) {
  const s = lt.minText / Fl;
  return {
    width: (e * s + 2 * lt.pad) / lt.width * ee.width,
    height: (t * s + 2 * lt.pad + n) / lt.height * ee.height
  };
}
function dy(e) {
  const t = new Qi(e), n = Hl(t, oo, yi), s = ms(e.steps.flatMap((u) => u.title !== void 0 ? [u.title] : []), lt.width, oo), o = (u) => Math.max(u.width / ee.width, u.height / ee.height);
  let i = Sa(n.top.width, n.top.height, s), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const u of e.steps) if (typeof u.open == "string") for (const f of [...t.ancestors(u.open), u.open]) a.add(f);
  for (const u of a) {
    const f = n.frames.get(u);
    if (!f) continue;
    const p = Sa(f.bounds.width, f.bounds.height, s);
    o(p) > o(i) && (i = p, r = `the inside of "${u}"`);
  }
  const c = [...t.objects.values()].filter((u) => u.type === "node" && typeof u.label == "string").map((u) => u.label).sort((u, f) => f.length - u.length || u.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${wt(c)})` : "", d = [...t.objects.values()].filter((u) => u.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${d}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function ds(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function fy(e) {
  return ds({ ...e, id: e.id ?? nb(e.from, e.to), style: e.style ?? "sync" });
}
function py(e) {
  return ds({ ...e });
}
function my(e) {
  const { inside: t, ...n } = e, s = ds({ ...n });
  return t && (s.inside = th(t)), s;
}
function th(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map(my),
    edges: (e.edges ?? []).map(fy),
    groups: (e.groups ?? []).map(py)
  };
}
function gy(e) {
  const { send: t, ...n } = e, s = ds({ ...n });
  return t && (s.send = t.map((o) => ds({ ...o, tone: o.tone ?? "request" }))), s;
}
function by(e) {
  const t = th(e), n = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map(gy)
  };
  return e.id !== void 0 && (n.id = e.id), e.summary !== void 0 && (n.summary = e.summary), n;
}
const eh = [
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
], vy = ["sync", "async", "data"], nh = ["right", "down"], yy = ["request", "response", "event", "data", "error"], sh = Lt({
  id: re.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: he,
  to: he,
  label: Oe.optional(),
  style: Me(vy).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Sn().optional(),
  ...ze
}), oh = Lt({
  id: re,
  label: Oe,
  hidden: Sn().optional(),
  ...ze
}), ih = Lt({
  id: re,
  kind: Me(eh),
  label: Oe,
  sublabel: _o.optional(),
  group: re.optional().describe("Id of a group on the same level"),
  hidden: Sn().optional(),
  get inside() {
    return wy.optional();
  },
  ...ze
}), wy = Lt({
  direction: Me(nh).optional(),
  get nodes() {
    return St(ih).min(1).max(X.nodesPerLevel.hard);
  },
  edges: St(sh).max(X.edgesPerLevel.hard).optional(),
  groups: St(oh).max(X.groupsPerLevel.hard).optional()
}), xy = Lt({
  path: St(he).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ht().min(1).max(X.packetLabel.hard).optional(),
  tone: Me(yy).optional(),
  with: Wn("previous").optional().describe("Start together with the packet before it")
}), ky = {
  direction: Me(nh).optional(),
  nodes: St(ih).min(1).max(X.nodesPerLevel.hard),
  edges: St(sh).max(X.edgesPerLevel.hard).optional(),
  groups: St(oh).max(X.groupsPerLevel.hard).optional()
}, $y = {
  send: St(xy).max(X.packetsPerStep.hard).optional(),
  open: Ht().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, My = Eo("flow", ky, $y), Sy = 3, _y = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Sy * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${I.packet.size}px; font-weight: ${I.packet.weight}; }
`, Ey = Oo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: My,
  css: _y,
  normalise: by,
  check: (e, t, n) => {
    Pb(e, t, n);
  },
  size: (e) => uy(e),
  engine: (e) => new cy(e)
}), zy = [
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
], Oy = [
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
], Ty = 0.63;
function _a(e) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of e) {
    for (const i of o) t.set(i, s);
    n = Math.max(n, s);
  }
  return { widths: t, widest: n };
}
const Ea = { regular: _a(zy), bold: _a(Oy) }, za = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * Ty;
    const { widths: n, widest: s } = t.weight >= 600 ? Ea.bold : Ea.regular;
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
}, rh = {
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
}, co = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function Ry(e) {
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
const ah = {
  normal: { minWidth: mt.minWidth, maxText: mt.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, Ay = 9;
function Py(e, t) {
  const n = Ay + mt.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + n;
    case "pipe":
      return t - 4.4 + mt.pipeRx * 0.7 + n;
    case "person":
      return 2 * (t + rh.badgeDx - 16);
    case "cloud":
      return t + co.side - 8 + co.side + 8 + n;
    case "page":
      return t + mt.fold - 8 + n;
    default:
      return t - 8 + n;
  }
}
function Iy(e, t, n, s = ah.normal, o = []) {
  const i = Ry(e);
  let r = 0, a = 1;
  for (const $ of t) {
    let v = te($, I.label, s.maxText, n);
    for (let x = 1; v.length > mt.maxLines && x <= mt.widen; x++) v = te($, I.label, s.maxText * (1 + x / mt.widen), n);
    a = Math.max(a, v.length), r = Math.max(r, We(v, I.label, n));
  }
  r = Math.ceil(r);
  const c = a * I.label.line, l = i !== "person", h = l ? mt.glyph + mt.glyphGap : 0;
  let d = mt.padX, u = mt.padX, f = mt.padY, p = mt.padY;
  i === "cylinder" ? (f = mt.capRy * 2 + 7, p = 9) : i === "pipe" ? (d = mt.pipeRx * 2 + 6, u = mt.pipeRx + 12) : i === "cloud" ? (d = 22, u = 22, f = 15, p = 15) : i === "page" ? u = mt.padX + 4 : i === "person" && (f = 8 + mt.figure + 6, p = 6, d = 8, u = 8);
  const m = Math.max(0, ...o.map(($) => xe($, n)));
  m > 0 && (i === "box" || i === "page") && (f = Math.max(f, mt.badgeClear)), m > 0 && i === "pipe" && (f = Math.max(f, mt.pipeBadgeClear));
  let b = d + h + r + u, g = f + c + p;
  i === "person" ? b = Math.max(b, mt.personWidth) : b = Math.max(b, s.minWidth), m > 0 && (b = Math.max(b, Math.ceil(Py(i, m)))), i !== "person" && (g = Math.max(g, mt.minHeight + (i === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, g = Math.ceil(g / 2) * 2;
  const w = i === "person" ? (b - r) / 2 : d + (b - d - u - h - r) / 2;
  return {
    shape: i,
    kind: e,
    width: b,
    height: g,
    glyph: l,
    textX: i === "person" ? b / 2 : w + h,
    textTop: f,
    textBottom: g - p,
    textWidth: r,
    centred: i === "person",
    badged: m > 0
  };
}
function ch(e) {
  const t = e.width, n = e.height, s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = mt.capRy;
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
      const o = mt.pipeRx;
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
      const o = rh, i = t / 2, r = `M${k(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(i + o.headR)} ${o.headCy}Z`, a = k(i - o.shoulderHalf), c = k(i + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${k(i - o.curveCtrlX)} ${o.shoulderTop} ${k(i)} ${o.shoulderTop}C${k(i + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = co, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), c = r / a;
      let l = `M${k(o.side)} ${k(n)}H${k(t - o.side)}A${k(i)} ${k(i)} 0 0 0 ${k(t - o.side)} ${k(o.base)}`;
      for (let h = 0; h < a; h++) {
        const d = t - o.side - (h + 1) * c;
        l += `A${k(c * o.bumpRadius)} ${k(c * o.bumpRadius)} 0 0 0 ${k(d)} ${k(o.base)}`;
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
      const o = mt.fold;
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
      return { body: Vt(0, 0, t, n, mt.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Cy = { radius: mt.radius, capRy: mt.capRy, pipeRx: mt.pipeRx, fold: mt.fold, cloud: co };
function jy(e, t) {
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - t) / 2;
  const n = e.glyph ? mt.glyph + mt.glyphGap : 0, s = e.textX - n, o = e.badged ? ch(e).badge.y + yn.height / 2 : 0;
  return Xl({ shape: e.shape, width: e.width, height: e.height, spec: Cy }, s, s + n + e.textWidth, t, o);
}
const Ws = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Zt = {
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
}, Ly = [60, 80, 110, 150, 200, 260], As = 10, Ny = Math.min(I.label.size, I.edgeLabel.size), lo = lt.minText / Ny, Oa = 1.25, xi = 16 / 9, Zy = 0.95, Dy = 0.99;
function Ta(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / xi) / Math.log(Oa));
  return xi * Oa ** Math.max(-8, Math.min(8, t));
}
function lh(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Fy(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function Wy(e, t) {
  return e.scene.steps.some((n) => {
    const s = n.set?.[t]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function Gy(e, t, n, s) {
  let o = 0, i = 1;
  for (const c of lh(e, t)) {
    const l = te(c, I.edgeLabel, n, s);
    i = Math.max(i, l.length), o = Math.max(o, We(l, I.edgeLabel, s));
  }
  const r = Fy(e, t) ? Zt.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * I.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: Wy(e, t) ? Zt.statusRoom : 0 };
}
function Ps(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function Ra(e, t, n) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: n.x + (t.x - n.x) * 0.5523, y: n.y + (t.y - n.y) * 0.5523 }, n];
}
function Aa(e, t) {
  return Zt.loopWidth + Zt.loopLabelGap + e.statusRoom + e.width + t;
}
function Hy(e, t) {
  return e ? Math.max(Zt.loopHeight, t.height) : t.statusRoom + t.height + Zt.labelGap;
}
const By = [
  { name: "narrow", gap: Ws.narrowGap, pad: Zt.narrowPad },
  { name: "compact", gap: Ws.compactGap, pad: Zt.pad },
  { name: "normal", gap: Ws.gap, pad: Zt.pad }
];
function Pa(e, t) {
  const n = /* @__PURE__ */ new Set();
  for (const s of e.scene.steps) {
    const o = s.set?.[t]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Uy(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map(), r = (c, l) => {
    s[c] = Math.max(s[c] ?? 0, l);
  }, a = [];
  for (const c of e.scene.messages) {
    const l = n.get(c.from), h = n.get(c.to), d = t.get(c.id);
    if (l === void 0 || h === void 0 || !d || l === h || i.has(c.id)) continue;
    const u = d.width + 2 * o;
    if (Math.abs(h - l) === 1) {
      const f = Math.min(l, h);
      i.set(c.id, f), r(f, u);
    } else a.push({ id: c.id, from: l, to: h, width: u });
  }
  for (const c of a) {
    const l = Math.min(c.from, c.to), h = Math.max(c.from, c.to), d = Array.from({ length: h - l }, (f, p) => c.from < c.to ? l + p : h - 1 - p);
    let u = d[0] ?? l;
    for (const f of d) (s[f] ?? 0) > (s[u] ?? 0) && (u = f);
    i.set(c.id, u), r(u, c.width);
  }
  return i;
}
function Vy(e, t, n, s, o) {
  const i = e.scene, r = ah[s.name], a = s.pad, c = i.participants.map((_) => Iy(_.kind, lh(e, _.id), t, r, Pa(e, _.id))), l = new Map(i.messages.map((_) => [_.id, Gy(e, _.id, n, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    h.has(_.id) || h.set(_.id, A);
  });
  const d = c.length, u = i.participants.map((_) => Pa(e, _.id).length > 0), f = Array.from({ length: Math.max(0, d - 1) }, (_, A) => ((c[A]?.width ?? 0) + (c[A + 1]?.width ?? 0)) / 2 + Math.max(s.gap, u[A] ? Ws.badgeClear : 0)), p = new Array(d).fill(0);
  for (const _ of i.messages) {
    const A = h.get(_.from), P = l.get(_.id);
    if (A === void 0 || !P || _.from !== _.to) continue;
    const G = Aa(P, a);
    A + 1 < d && (f[A] = Math.max(f[A] ?? 0, G)), p[A] = Math.max(p[A] ?? 0, G);
  }
  const m = Uy(e, l, h, f, a), b = [];
  for (let _ = 0; _ < d; _++) b.push(_ === 0 ? (c[0]?.width ?? 0) / 2 : (b[_ - 1] ?? 0) + (f[_ - 1] ?? 0));
  const g = Math.max(0, ...c.map((_) => _.height)), w = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    const P = c[A];
    if (!P || w.has(_.id)) return;
    const G = b[A] ?? 0, N = { x: G - P.width / 2, y: g - P.height, width: P.width, height: P.height };
    w.set(_.id, { box: P, rect: N, x: G, lifeline: { top: g, bottom: g } });
  });
  let $ = g + Zt.firstGap;
  const v = /* @__PURE__ */ new Map();
  let x = g;
  for (const _ of i.messages) {
    const A = l.get(_.id), P = h.get(_.from), G = h.get(_.to);
    if (!A || P === void 0 || G === void 0 || v.has(_.id)) continue;
    const N = b[P] ?? 0, ct = b[G] ?? 0, it = Hy(P === G, A);
    if (P === G) {
      const et = $ + (it - Zt.loopHeight) / 2, rt = et + Zt.loopHeight, st = N + Zt.loopWidth, dt = Zt.corner, q = [
        Ps({ x: N, y: et }, { x: st - dt, y: et }),
        Ra({ x: st - dt, y: et }, { x: st, y: et }, { x: st, y: et + dt }),
        Ps({ x: st, y: et + dt }, { x: st, y: rt - dt }),
        Ra({ x: st, y: rt - dt }, { x: st, y: rt }, { x: st - dt, y: rt }),
        Ps({ x: st - dt, y: rt }, { x: N, y: rt })
      ], K = { x: st + Zt.loopLabelGap, y: et + Zt.loopHeight / 2 - A.height / 2, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !0,
        from: N,
        to: N,
        gap: P + 1 < d ? P : null,
        y: et,
        route: {
          segments: q,
          mid: { x: st, y: (et + rt) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + A.statusRoom },
          end: { x: N, y: rt },
          endDirection: { x: -1, y: 0 },
          start: { x: N, y: et }
        },
        label: A,
        band: { x: N, y: Math.min(et, K.y), width: Aa(A, a), height: Math.max(rt, K.y + K.height) - Math.min(et, K.y) }
      }), x = Math.max(rt, K.y + K.height);
    } else {
      const et = $ + it, rt = m.get(_.id) ?? Math.min(P, G), st = { x: ((b[rt] ?? N) + (b[rt + 1] ?? ct)) / 2, y: et }, dt = { x: st.x - A.width / 2, y: et - Zt.labelGap - A.height, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !1,
        from: N,
        to: ct,
        gap: rt,
        y: et,
        route: {
          segments: [Ps({ x: N, y: et }, { x: ct, y: et })],
          mid: st,
          axis: "horizontal",
          label: dt,
          labelAside: { ...dt, y: dt.y - A.statusRoom },
          end: { x: ct, y: et },
          endDirection: { x: Math.sign(ct - N), y: 0 },
          start: { x: N, y: et }
        },
        label: A,
        band: { x: Math.min(N, ct), y: $, width: Math.abs(ct - N), height: it }
      }), x = et;
    }
    $ += it + Zt.rowGap;
  }
  const M = v.size > 0 ? x + Zt.lastGap : g + Zt.emptyLifeline;
  for (const _ of w.values()) _.lifeline = { top: _.rect.y + _.rect.height, bottom: M };
  let O = 1 / 0, S = -1 / 0;
  for (const _ of w.values())
    O = Math.min(O, _.rect.x), S = Math.max(S, _.rect.x + _.rect.width);
  p.forEach((_, A) => {
    _ > 0 && (S = Math.max(S, (b[A] ?? 0) + _));
  }), Number.isFinite(O) || (O = 0, S = 0);
  const T = { x: O - As, y: -As, width: S - O + 2 * As, height: M + As };
  return { width: T.width, height: T.height, layout: { aspect: o, wrap: n, style: s.name, heads: w, messages: v, top: T } };
}
function qy(e, t, n) {
  const s = n >= lt.width / lt.height, o = s ? lt.width : lt.height * n, i = s ? lt.width / n : lt.height;
  return Math.min(lt.maxScale, (o - 2 * lt.pad) / Math.max(1, e), (i - 2 * lt.pad) / Math.max(1, t));
}
function hh(e, t, n) {
  const s = By.flatMap((c) => Ly.map((l) => Vy(e, t, l, c, n))), o = s.map((c) => qy(c.width, c.height, n)), i = Math.max(...o), r = i >= lo ? Math.max(lo, i * Zy) : i * Dy;
  let a = s[0];
  return s.forEach((c, l) => {
    (o[l] ?? 0) >= r && (a = c);
  }), a.layout;
}
const Xy = [
  { name: "participant", line: !1, hideable: !0, patch: { status: hn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Xi, badge: !1, label: !0, sublabel: !1 } }
];
class or {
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
  index = new Ro(Xy);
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
const Jn = /* @__PURE__ */ new Map(), Yy = 64;
function Ky(e, t, n) {
  return {
    width: (e * lo + 2 * lt.pad) / lt.width * ee.width,
    height: (t * lo + 2 * lt.pad + n) / lt.height * ee.height
  };
}
function Jy(e) {
  const t = [...e].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${wt(t)})` : "";
}
function Qy(e) {
  const t = new or(e), n = hh(t, za, xi), s = ms(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), lt.width, za), o = Ky(n.top.width, n.top.height, s), i = Jy(e.messages.map((a) => a.label)), r = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function tw(e) {
  const t = JSON.stringify(e), n = Jn.get(t);
  if (n) return n;
  const s = Qy(e);
  if (Jn.size >= Yy) {
    const o = Jn.keys().next().value;
    o !== void 0 && Jn.delete(o);
  }
  return Jn.set(t, s), s;
}
const ew = eh, nw = ["sync", "async", "reply"], ki = ["start", "end"], ho = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, sw = Lt({
  id: re,
  kind: Me(ew),
  label: Oe,
  hidden: Sn().optional(),
  ...ze
}), ow = Lt({
  id: re,
  from: he.describe("Id of the participant that sends the message"),
  to: he.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Oe,
  style: Me(nw).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...ze
}), iw = {
  participants: St(sw).min(1).max(ho.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: St(ow).max(ho.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, rw = {
  at: Ht().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, aw = Eo("sequence", iw, rw);
function Ia(e, t) {
  return { at: t, reached: e.reach(t) };
}
function cw(e, t, n) {
  return e.messages.filter((s) => {
    const o = e.rowOf(s);
    return o >= t.reached && o < n.reached;
  });
}
function lw(e, t) {
  const n = e.get(t);
  if (!n?.ends || !e.isMessage(t)) return;
  const s = new Map(e.participants.map((h) => [h, e.get(h)?.hidden ?? !1]));
  let o = 0, i = !1;
  const r = /* @__PURE__ */ new Set();
  for (const h of e.scene.steps) {
    h.at !== void 0 && (o = e.reach(h.at));
    for (const d of h.show ?? []) s.has(d) && s.set(d, !1);
    for (const d of h.hide ?? []) s.has(d) && s.set(d, !0);
    if (!(e.rowOf(t) >= o)) {
      i = !0;
      for (const d of new Set(n.ends)) s.get(d) && r.add(d);
    }
  }
  const a = r.size > 0 ? `show the ${r.size === 1 ? "participant" : "participants"} ${wt([...r])} with "show"` : "";
  if (i) return a || void 0;
  const c = `move the cursor to it with "at": ${R(t)}`, l = [...new Set(n.ends)].filter((h) => e.get(h)?.hidden === !0);
  return l.length > 0 ? `${c} and show ${wt(l)} with "show"` : c;
}
function uh(e) {
  return {
    initial: () => Ia(e, "start"),
    lasting: (t, n) => n.at === void 0 ? t : Ia(e, n.at),
    moment: () => null,
    gate: (t, n) => !e.isMessage(t) || e.rowOf(t) < n.reached,
    gateReason: (t, n) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${R(n.lasting.at)})`;
    },
    gateHint: (t) => lw(e, t),
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || !e.isMessage(t)))
        return {
          message: `${R(t)} is a message, which ${R(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${R(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, n) => {
      const { prev: s, cur: o } = t;
      return cw(e, s.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
        id: `message:${i}`,
        kind: "message",
        targets: [i],
        stepOrder: n.at === i ? 0 : 1 / 0,
        sceneOrder: e.index.order(i),
        timing: { at: "message", duration: Et.message, arrives: i }
      }));
    }
  };
}
const Ca = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function hw(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.messages;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    s = !0, t.error(["messages", r, "hidden"], Ca.message, Ca.hint);
    const { hidden: a, ...c } = i;
    return c;
  });
  return s ? { ...e, messages: o } : e;
}
function uw(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${R(o.id)} is already used at ${nn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Je(n, ["participants"], t.participants.length, ho.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Je(n, ["messages"], t.messages.length, ho.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => ve(n, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    ve(n, r, o), ki.includes(o.id) && n.error([...r, "id"], `A message cannot have the id ${R(o.id)}: "at": ${R(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${R(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = e.get(c);
      l ? l.type !== "participant" && n.error([...r, a], `${R(c)} is ${kn(l.type)}, not a participant.`, `"from" and "to" name participants: ${wt(s)}.`) : n.error([...r, a], `No participant with id ${R(c)}.`, oe(c, s) ?? `Participants: ${wt(s)}.`);
    }
  });
}
class dw {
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
    if (ki.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, i = this.model.get(n), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${wt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = oe(n, [...ki, ...o]);
      s.error(t, `No message with id ${R(n)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(t, `${R(n)} is ${kn(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${R(n)}: ${wt(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function fw(e, t) {
  const n = t.sink, s = new or(e);
  uw(s, e, n), Ft(n, ["title"], e.title, X.sceneTitle, "The title"), Ft(n, ["summary"], e.summary, X.summary, "The summary"), To(n, e.steps.length, t.inDeck);
  const o = new un(s.index, e.steps, uh(s)), i = new dw(s, o.refs(n));
  return e.steps.forEach((r, a) => i.check(a)), { model: s, states: o.states };
}
function pw(e, t, n) {
  if (n !== "full") return !1;
  const s = e.state(t);
  if (s.pulse.length > 0) return !0;
  for (const [o, i] of s.objects) if (i.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function mw(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.objectFrames(n, r, o, i, (l, h) => h ? ne(o.byId.get(`message:${l}`), r) : 1), c = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const l of e.messages) {
      const h = o.byId.get(`message:${l}`), d = a.get(l);
      !h || !d || d.entering !== "appear" || (c.set(l, be(ne(h, r))), a.set(l, { ...d, visible: 1 }));
    }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: pw(t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: a,
    drawing: c,
    busyPhase: Ji(r, i)
  };
}
function ja(e, t, n, s, o) {
  const i = e.settled(t, n, s, o);
  return { common: i.common, step: t, t: 0, motion: s, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const gw = 9, Pn = { head: 6, label: 3, glyph: gw }, La = { head: 10, message: 6 }, Pe = { side: 22, above: 34, below: 26 };
function bw(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${k(s)} ${k(o)}) scale(${k(i)} ${k(r)}) translate(${k(-s)} ${k(-o)})` };
}
function vw(e, t) {
  const n = { x: e.x - t.x * (Mt.length + Mt.back), y: e.y - t.y * (Mt.length + Mt.back) }, s = { x: e.x - t.x * (Mt.length + 1), y: e.y - t.y * (Mt.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: n.x + o.x * Mt.half, y: n.y + o.y * Mt.half }, r = { x: n.x - o.x * Mt.half, y: n.y - o.y * Mt.half };
  return `M${k(i.x)} ${k(i.y)}L${k(e.x)} ${k(e.y)}L${k(r.x)} ${k(r.y)}M${k(s.x)} ${k(s.y)}L${k(e.x)} ${k(e.y)}`;
}
class yw {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: c, rect: l } = i;
    this.paths = ch(c), this.lifeline = z(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, s), this.root = z(t, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: Jt(l.x, l.y) }, n), this.rings = new Ge(t, z(t, "g", {}, this.root)), this.fill = z(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = z(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && z(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let d = 0; d < 2; d++) this.outlines.push({ el: z(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = Cl(t, c.kind), this.root.appendChild(this.kind));
    const h = z(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Qt(t, h, "rv-label", I.label, r.measure)), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: an(d, u), dots: [] })), this.status = new we(t, this.root, hn, (d, u) => u === "idle" ? null : Ao(d, u)), this.badge = new Bn(t, this.root, r);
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
    return n === void 0 && (n = te(t, I.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, n)), n;
  }
  draw(t, n) {
    const s = t.visible * ke(t);
    if (V(this.root, s), V(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, i = ie(t.status, "off"), r = ie(t.status, "error"), a = ie(t.mark, "removed");
    V(this.fill, 1 - i), V(this.hatch, r), jt(t.mark).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", `rv-outline${u ? ` rv-m-${u}` : ""}`)), V(m.el, f));
    });
    const c = Math.max(1, this.lines(t.label.to)) * I.label.line, l = jy(o, c), h = o.centred ? "middle" : "start";
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      m && (m.set(u, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: I.label.line }), m.opacity(f), m.strike(a), m.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && C(this.kind, "transform", Jt(o.textX - mt.glyph - mt.glyphGap, l + I.label.line / 2 - mt.glyph / 2));
    const d = this.paths;
    this.status.draw(t.status, { x: d.status.x, y: d.status.y, scale: 1 }, n), this.mark.draw(t.mark, { x: d.mark.x, y: d.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: d.badge.x, y: d.badge.y, scale: 1, align: d.badgeAlign }), this.rings.draw(t.pulses, (u) => bw(d, u));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - Pn.glyph, y: this.rect.y + t.y - Pn.glyph, width: 2 * Pn.glyph, height: 2 * Pn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: n } = this.placed;
    return [
      { x: t, y: n.top },
      { x: t, y: n.bottom }
    ];
  }
}
class ww {
  constructor(t, n, s, o, i, r) {
    if (this.placed = s, this.line = new er(t, n.messages, s.id, s.route, o, s.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = vw(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) C(l, "d", c);
    }
    const a = z(t, "clipPath", { id: r }, n.defs);
    this.clip = z(t, "rect", {}, a), this.clipRef = `url(#${r})`;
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
        C(this.clip, "x", o.x - Pe.side), C(this.clip, "width", o.width + 2 * Pe.side), C(this.clip, "y", o.y - Pe.side), C(this.clip, "height", Math.max(0, Pe.side + t * (o.height + Pe.side)));
      } else {
        const o = s.to >= s.from, i = s.from + t * (s.to - s.from), r = o ? s.from - Pe.side : i, a = o ? i : s.from + Pe.side;
        C(this.clip, "x", r), C(this.clip, "width", Math.max(0, a - r)), C(this.clip, "y", s.band.y - Pe.above), C(this.clip, "height", s.band.height + Pe.above + Pe.below);
      }
    }
    n !== this.clipped && (this.clipped = n, C(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(t, n) {
    this.setClip(n), this.line.draw(t, 0);
  }
}
class xw {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Ta(n.aspect), this.layout = hh(t.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-sequence" });
    const o = z(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const r = z(s, "g", { class: "rv-lifelines" }, this.content), a = z(s, "g", { class: "rv-messages" }, this.content), c = z(s, "g", { class: "rv-participants" }, this.content);
    for (const l of this.model.participants) {
      const h = this.layout.heads.get(l);
      h && this.heads.set(l, new yw(s, c, r, l, h, n, `url(#${i})`));
    }
    this.model.messages.forEach((l, h) => {
      const d = this.layout.messages.get(l), u = this.model.get(l);
      !d || !u || this.messages.set(l, new ww(s, { messages: a, defs: o }, d, u.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return Ta(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const n = this.messages.get(t);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return At(ye([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), La.message);
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(t);
        return s ? At(s.rect, La.head) : void 0;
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
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: ye(s), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    if (s.type === "participant") return this.heads.get(t)?.rect;
    const o = this.messages.get(t);
    if (!o) return;
    const i = this.state(n.step), r = o.labelRect(i.objects.get(t)?.status), a = o.line.geometry.mid, c = o.placed.label.markRoom;
    return r ? { ...r, x: r.x + c, width: Math.max(1, r.width - c) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [];
    for (const [a, c] of this.heads) {
      if (!s.drawn.has(a)) continue;
      o.push(At(c.rect, Pn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(At(l, 2)), o.push(...c.cornerRects()), i.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(At(l, Pn.label)), i.push(c.line.geometry.samples.filter((h, d, u) => d % 4 === 0 || d === u.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.heads) {
      const i = t.objects.get(s);
      i && o.draw(i, t.busyPhase);
    }
    for (const [s, o] of this.messages) {
      const i = t.objects.get(s);
      i && o.draw(i, t.drawing.get(s));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class kw {
  constructor(t) {
    this.scene = t, this.model = new or(t), this.machine = new un(this.model.index, t.steps, uh(this.model));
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
    return t < 0 ? ja(this.machine, -1, 0, o, !1) : mw(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return ja(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new xw(this, t);
  }
}
function Vo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function $w(e) {
  const t = {
    version: 1,
    template: "sequence",
    title: e.title,
    participants: e.participants.map((n) => Vo({ ...n })),
    messages: e.messages.map((n) => Vo({ ...n, style: n.style ?? "sync" })),
    steps: e.steps.map((n) => Vo({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const Mw = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Na = Oo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: aw,
  css: Mw,
  normalise: $w,
  check: (e, t, n) => {
    fw(t, n);
  },
  size: (e) => tw(e),
  engine: (e) => new kw(e)
}), Sw = {
  ...Na,
  validate(e, t) {
    const n = t.sink.errors.length, s = hw(e, t.sink), o = Na.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, Ut = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, ue = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, vt = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ht = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, $i = { turn: 20, radius: 8 }, Za = { keep: 0.8, tie: 1.02 }, _w = Math.min(I.label.size, I.groupLabel.size, I.packet.size), Mi = lt.minText / _w, Si = 16 / 9, Da = 1.25;
function Fa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Si) / Math.log(Da));
  return Si * Da ** Math.max(-8, Math.min(8, t));
}
function Ew(e, t, n, s = 0) {
  const o = lt.height - 2 * lt.pad - s, i = lt.height * n - 2 * lt.pad;
  return Math.min(lt.maxScale, i / Math.max(1, e), o / Math.max(1, t));
}
function zw(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(Pl) ? I.sublabelMono : I.sublabel;
}
function dh(e, t, n) {
  return e * I.label.line + (t > 0 ? Ut.subGap + t * n.line : 0);
}
function Ow(e, t, n) {
  const s = zw(e, t);
  let o = 0, i = 1, r = 0;
  for (const l of e.variants(t, "label")) {
    const h = te(l, I.label, Ut.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, We(h, I.label, n));
  }
  for (const l of e.variants(t, "sublabel")) {
    const h = te(l, s, Ut.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, We(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ut.minWidth, 2 * Ut.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ut.minHeight, 2 * Ut.padY + dh(i, r, s)) / 2) * 2;
  return { id: t, width: a, height: c, textWidth: o, subStyle: s };
}
function Tw(e, t) {
  if (e === void 0) return { width: vt.dotWidth, height: vt.dotHeight, lines: [] };
  const n = te(e, I.packet, vt.maxText, t);
  return { width: Math.ceil(We(n, I.packet, t)) + 2 * vt.padX, height: n.length * I.packet.line + 2 * vt.padY, lines: n };
}
function Rw(e, t) {
  const n = /* @__PURE__ */ new Map();
  let s = Ut.minHeight;
  for (const l of e.stages) {
    const h = Ow(e, l, t);
    n.set(l, h), s = Math.max(s, h.height);
  }
  for (const l of n.values()) l.height = s;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const l of e.lanes) {
    let h = 0, d = 1;
    for (const u of e.variants(l, "label")) {
      const f = te(u, I.groupLabel, ht.maxText, t);
      d = Math.max(d, f.length), h = Math.max(h, We(f, I.groupLabel, t));
    }
    o.set(l, { width: Math.ceil(h), lines: d, height: Math.max(ht.title, d * I.groupLabel.line + 2 * ht.titleTop), marked: e.marked(l) }), i.set(l, Math.max(0, ...e.variants(l, "badge").map((u) => xe(u, t))));
  }
  const r = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let l = 1; l < r.length; l++) {
    const h = r[l - 1] ?? -1, d = r[l] ?? -1;
    for (let u = h + 1; u <= d; u++) a.add(u);
  }
  const c = /* @__PURE__ */ new Map();
  for (const l of e.stages) c.set(l, Math.max(0, ...e.variants(l, "badge").map((h) => xe(h, t))));
  return { model: e, measure: t, boxes: n, stageHeight: s, token: Tw(e.scene.item, t), titles: o, badges: i, stageBadges: c, hasEnd: r.includes(e.count), traversed: a };
}
function fh(e, t) {
  const n = e.boxes.get(t)?.width ?? 0, s = e.stageBadges.get(t) ?? 0;
  return Math.max(n, s > 0 ? s - yn.overhang + Ut.glyph + Ut.badgeClear : 0);
}
function ph(e) {
  return Math.max(e.token.width - ue.gap + 2 * vt.spill, Ut.minWidth);
}
function mh(e, t) {
  return e.y + e.height + vt.gap + t.height / 2;
}
function _i(e) {
  return e.stageHeight + vt.gap + e.token.height + vt.below;
}
function uo(e) {
  return Math.max(0, ...e.badges.values());
}
function fo(e) {
  let t = 0;
  for (const n of e.titles.values()) t = Math.max(t, ht.labelPad + n.width + (n.marked ? ht.markRoom : 0));
  return t;
}
function gh(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function bh(e, t) {
  return e.stages.map((n, s) => {
    const o = Math.floor(s / t), i = s % t, r = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function Aw(e, t) {
  const n = Math.ceil(e.count / t), s = bh(e, t), o = [], i = [], r = gh(e);
  let a = [];
  for (let c = 0; c < n; c++) {
    const l = s.filter((f) => f.block === c);
    let h = e.hasLanes ? e.lanes.filter((f) => l.some((p) => e.laneOf(p.id) === f) || c === 0 && r.includes(f)) : [null];
    const d = l[0], u = c > 0 ? e.laneOf(e.stages[c * t - 1] ?? "") : null;
    if (e.hasLanes && d && u !== null) {
      const f = a.length - 1 - a.indexOf(u), p = e.laneOf(d.id), m = [...h].reverse();
      f + m.indexOf(p) < f + h.indexOf(p) && (h = m);
    }
    h.forEach((f, p) => {
      const m = i.length, b = l.filter((g) => f === null || e.laneOf(g.id) === f);
      for (const g of b) o.push({ id: g.id, row: m, column: g.column, dir: g.dir });
      i.push({ lane: f, rows: b.length > 0 || f === null ? [m] : [], gap: f === null ? ue.rowGap : p === 0 && c > 0 ? ht.blockGap : ht.gap });
    }), a = h;
  }
  return o.sort((c, l) => e.position(c.id) - e.position(l.id)), { cells: o, parts: i };
}
function Pw(e, t, n) {
  const s = bh(e, t), o = /* @__PURE__ */ new Map(), i = s.map((l, h) => {
    const d = e.laneOf(l.id) ?? "", u = o.get(d) ?? [], f = [l.column], p = l.column + l.dir;
    n && h === s.length - 1 && p >= 0 && p < t && f.push(p);
    let m = u.findIndex((b) => f.every((g) => !b.has(g)));
    m < 0 && (u.push(/* @__PURE__ */ new Set()), m = u.length - 1);
    for (const b of f) u[m]?.add(b);
    return o.set(d, u), { ...l, lane: d, sub: m };
  }), r = [], a = /* @__PURE__ */ new Map();
  let c = 0;
  for (const l of e.lanes) {
    const h = [];
    (o.get(l) ?? []).forEach((d, u) => {
      a.set(`${l}\0${String(u)}`, c), h.push(c++);
    }), r.push({ lane: l, rows: h, gap: ht.gap });
  }
  return { cells: i.map((l) => ({ id: l.id, row: a.get(`${l.lane}\0${String(l.sub)}`) ?? 0, column: l.column, dir: l.dir })), parts: r };
}
function Iw(e, t) {
  const n = [], s = [];
  let o = 0, i = 0, r = 1;
  e.stages.forEach((a, c) => {
    const l = e.laneOf(a), h = c > 0 ? e.stages[c - 1] : void 0, d = h === void 0 || e.laneOf(h) !== l;
    if (h !== void 0) {
      const f = i + r;
      f >= 0 && f < t ? (i = f, d && o++) : (o++, r = -r);
    }
    d && s.push({ lane: l, rows: [], gap: ht.gap });
    const u = s[s.length - 1];
    u.rows.includes(o) || u.rows.push(o), n.push({ id: a, row: o, column: i, dir: r });
  });
  for (const a of gh(e)) s.push({ lane: a, rows: [], gap: ht.gap });
  return { cells: n, parts: s };
}
function Cw(e, t, n) {
  const { model: s, token: o } = e, i = s.hasLanes, { cells: r, parts: a } = n === "runs" ? Iw(s, t) : n === "whole" ? Pw(s, t, e.hasEnd) : Aw(s, t), c = new Array(t).fill(ph(e));
  for (const q of r) c[q.column] = Math.max(c[q.column] ?? 0, fh(e, q.id));
  const l = o.width + vt.slot, h = -12;
  if (i && t >= 2) {
    const q = h + fo(e) + ht.clear - (l + ue.gap / 2);
    q > (c[0] ?? 0) && (c[0] = Math.ceil(q));
  }
  const d = [];
  let u = l;
  for (let q = 0; q < t; q++)
    d.push(u), u += (c[q] ?? 0) + ue.gap;
  const f = u - ue.gap, p = r[r.length - 1], m = (q) => (d[q] ?? 0) + (c[q] ?? 0);
  let b = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (b = f + vt.slot + o.width);
  let g = b + ht.padX;
  if (i) {
    const q = t >= 2 ? (d[t - 1] ?? 0) - ue.gap / 2 : (d[0] ?? 0) + (c[0] ?? 0) / 2;
    g = Math.max(g, q + ht.clear + ht.badgeEnd + uo(e)), g = Math.max(g, h + fo(e) + ht.clear + ht.badgeEnd + uo(e));
  }
  const w = /* @__PURE__ */ new Map(), $ = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((q, K) => {
    if (K > 0 && (v += q.gap), q.lane === null) {
      for (const E of q.rows)
        w.set(E, v + ue.top), v += ue.top + _i(e);
      return;
    }
    const xt = e.titles.get(q.lane)?.height ?? ht.title;
    let J = v + xt;
    for (const E of q.rows)
      w.set(E, J + ht.top), J += ht.top + _i(e);
    q.rows.length === 0 && (J += ht.top + e.stageHeight / 2);
    const tt = J + ht.bottom;
    $.set(q.lane, [...$.get(q.lane) ?? [], { rect: { x: h, y: v, width: g - h, height: tt - v }, title: xt }]), v = tt;
  });
  const x = /* @__PURE__ */ new Map();
  for (const q of r) x.set(q.id, { x: d[q.column] ?? 0, y: w.get(q.row) ?? 0, width: c[q.column] ?? 0, height: e.stageHeight });
  const M = (q) => x.get(q) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (q) => {
    const K = M(q);
    return { x: K.x + K.width / 2, y: mh(K, o) };
  }, S = r[0], T = [{ x: (d[0] ?? 0) - vt.slot - o.width / 2, y: S ? O(S.id).y : 0 }];
  for (const q of s.stages) T.push(O(q));
  if (p) {
    const q = M(p.id);
    T.push({ x: p.dir > 0 ? q.x + q.width + vt.slot + o.width / 2 : q.x - vt.slot - o.width / 2, y: O(p.id).y });
  }
  const _ = [], A = [], P = i ? h : d[0] ?? 0, G = i ? g : f, N = [...x.values()], ct = (q, K, xt) => {
    const J = { x: q - o.width / 2 - vt.halo, y: Math.min(K, xt) - o.height / 2 - vt.halo, width: o.width + 2 * vt.halo, height: Math.abs(xt - K) + o.height + 2 * vt.halo };
    return !N.some((tt) => J.x < tt.x + tt.width && tt.x < J.x + J.width && J.y < tt.y + tt.height && tt.y < J.y + J.height);
  }, it = m(t - 1) + vt.swing + o.width / 2, et = (d[0] ?? 0) - vt.swing - o.width / 2, rt = (q, K) => {
    const J = K.y > q.y ? [[q, { x: q.x, y: K.y }, K], [q, { x: K.x, y: q.y }, K]] : [[q, { x: K.x, y: q.y }, K], [q, { x: q.x, y: K.y }, K]];
    for (const E of J) {
      const U = E[1];
      if (ct(U.x, q.y, K.y)) return E;
    }
    const tt = Math.abs(it - (q.x + K.x) / 2) < Math.abs(et - (q.x + K.x) / 2) ? it : et;
    return [q, { x: tt, y: q.y }, { x: tt, y: K.y }, K];
  };
  let st = 0;
  _.push([T[0], T[1]]);
  for (let q = 1; q < r.length; q++) {
    const K = r[q - 1], xt = r[q];
    if (!K || !xt) continue;
    const J = O(K.id), tt = O(xt.id), E = M(K.id), U = M(xt.id), nt = E.y + E.height / 2, Q = U.y + U.height / 2;
    if (K.column !== xt.column) {
      _.push(J.y === tt.y ? [J, tt] : rt(J, tt));
      const F = K.dir > 0 ? E.x + E.width : E.x, H = K.dir > 0 ? U.x : U.x + U.width, at = (F + H) / 2;
      A.push({ from: K.id, to: xt.id, points: nt === Q ? [{ x: F, y: nt }, { x: H, y: Q }] : [{ x: F, y: nt }, { x: at, y: nt }, { x: at, y: Q }, { x: H, y: Q }] });
      continue;
    }
    st++;
    const y = K.dir, j = y > 0 ? m(K.column) + vt.swing + o.width / 2 : (d[K.column] ?? 0) - vt.swing - o.width / 2;
    _.push([J, { x: j, y: J.y }, { x: j, y: tt.y }, tt]);
    const W = y > 0 ? E.x + E.width : E.x, D = y > 0 ? U.x + U.width : U.x, B = y > 0 ? G + $i.turn : P - $i.turn;
    A.push({ from: K.id, to: xt.id, points: [{ x: W, y: nt }, { x: B, y: nt }, { x: B, y: Q }, { x: D, y: Q }] });
  }
  p && _.push([O(p.id), T[T.length - 1]]);
  const dt = new Set(r.map((q) => q.row)).size;
  return { stages: x, lanes: $, connectors: A, places: T, legs: _, columns: t, rows: dt, turns: st, mode: n };
}
function jw(e) {
  const { model: t, token: n } = e, s = t.hasLanes, o = n.width + vt.slot;
  let i = Math.max(ph(e), ...t.stages.map((O) => fh(e, O)));
  const r = -12;
  if (s) {
    const O = 2 * (r + fo(e) + ht.clear - o);
    O > i && (i = Math.ceil(O / 2) * 2);
  }
  const a = o, c = a + i / 2, l = a + i;
  let h = l + ht.padX;
  s && (h = Math.max(h, c + ht.clear + ht.badgeEnd + uo(e)), h = Math.max(h, r + fo(e) + ht.clear + ht.badgeEnd + uo(e)), e.hasEnd && (h = Math.max(h, l + vt.slot + n.width + ht.padX)));
  const d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, S) => (d.set(O, { x: a, y: S, width: i, height: e.stageHeight }), S + _i(e));
  if (s) {
    const O = [];
    for (const S of t.stages) {
      const T = t.laneOf(S) ?? "", _ = O[O.length - 1];
      _ && _.lane === T ? _.ids.push(S) : O.push({ lane: T, ids: [S] });
    }
    for (const S of t.lanes) t.stagesOf(S).length === 0 && O.push({ lane: S, ids: [] });
    for (const S of O) {
      const T = e.titles.get(S.lane)?.height ?? ht.title;
      let _ = f + T;
      for (const P of S.ids) _ = p(P, _ + ht.top);
      S.ids.length === 0 && (_ += ht.top + e.stageHeight / 2);
      const A = _ + ht.bottom;
      u.set(S.lane, [...u.get(S.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: A - f }, title: T }]), f = A + ht.gap;
    }
  } else
    for (const O of t.stages) f = p(O, f + ue.top) + ue.columnGap;
  const m = (O) => {
    const S = d.get(O) ?? { y: 0, height: 0 };
    return { x: c, y: mh(S, n) };
  }, b = t.stages, g = m(b[0] ?? ""), w = m(b[b.length - 1] ?? ""), $ = [{ x: a - vt.slot - n.width / 2, y: g.y }, ...b.map(m), { x: l + vt.slot + n.width / 2, y: w.y }], v = [[$[0], g]], x = [], M = a - vt.swing - n.width / 2;
  for (let O = 1; O < b.length; O++) {
    const S = b[O - 1] ?? "", T = b[O] ?? "", _ = m(S), A = m(T);
    v.push([_, { x: M, y: _.y }, { x: M, y: A.y }, A]);
    const P = d.get(S) ?? { y: 0, height: 0 }, G = d.get(T) ?? { y: 0 };
    x.push({ from: S, to: T, points: [{ x: c, y: P.y + P.height }, { x: c, y: G.y }] });
  }
  return v.push([w, $[$.length - 1]]), { stages: d, lanes: u, connectors: x, places: $, legs: v, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function Wa(e, t) {
  return { x: e.x - t.width / 2 - vt.halo, y: e.y - t.height / 2 - vt.halo, width: t.width + 2 * vt.halo, height: t.height + 2 * vt.halo };
}
function Lw(e, t, n) {
  const { token: s } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - Ut.overhang, y: p.y - Ut.overhang, width: p.width + 2 * Ut.overhang, height: p.height + 2 * Ut.overhang });
  for (const p of t.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of t.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, m) => m).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && i.add(e.model.count + 1);
  for (const p of i) {
    const m = t.places[p];
    m && o.push(Wa(m, s));
  }
  t.legs.forEach((p, m) => {
    if (e.traversed.has(m))
      for (const b of p) o.push(Wa(b, s));
  });
  const r = ye(o), a = ue.margin - r.x, c = ue.margin - r.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), d = /* @__PURE__ */ new Map();
  for (const [p, m] of t.stages) d.set(p, h(m));
  const u = /* @__PURE__ */ new Map();
  for (const [p, m] of t.lanes) u.set(p, m.map((b) => ({ rect: h(b.rect), title: b.title })));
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
    stages: d,
    lanes: u,
    laneTitles: f,
    connectors: t.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(l) })),
    token: s,
    places: t.places.map(l),
    legs: t.legs.map((p) => p.map(l)),
    bounds: { x: 0, y: 0, width: r.width + 2 * ue.margin, height: r.height + 2 * ue.margin }
  };
}
function Nw(e, t, n) {
  return t <= 1 || n === "column" ? jw(e) : Cw(e, t, n);
}
function Zw(e) {
  const t = [];
  for (let n = 1; n <= e; n++) {
    const s = Math.ceil(e / n);
    t.includes(s) || t.push(s);
  }
  return t;
}
function Ga(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function Dw(e) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), n = e.filter((i) => i.zoom >= Mi);
  if (n.length > 0) {
    const i = Math.min(...n.map((c) => c.split)), r = n.filter((c) => c.split === i), a = t(r).zoom * Za.keep;
    return [...r.filter((c) => c.zoom >= a)].sort(Ga)[0];
  }
  const s = t(e);
  return [...e.filter((i) => i.zoom >= s.zoom / Za.tie)].sort((i, r) => i.split - r.split || Ga(i, r))[0] ?? s;
}
function Fw(e, t, n) {
  const s = Rw(e, t), o = ms(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), lt.height * n, t), i = [], r = (a, c) => {
    const l = Lw(s, Nw(s, a, c), n);
    i.push({ layout: l, zoom: Ew(l.bounds.width, l.bounds.height, n, o), split: l.split, turns: l.turns, columns: l.columns });
  };
  for (const a of Zw(e.count))
    a <= 1 || (r(a, "blocks"), e.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function vh(e, t, n) {
  return Dw(Fw(e, t, n)).layout;
}
function Ww(e, t) {
  const n = e.places.length - 2, s = Math.max(-1, Math.min(n, t)), o = Math.floor(s);
  return s - o < 1e-9 ? Gs(e, o) : new fs(e.legs[o + 1] ?? []).at(s - o).point;
}
function Gs(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const Gw = [
  { name: "stage", line: !1, hideable: !1, patch: { status: hn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Ze = "start", Gn = "end";
class ir {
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
  index = new Ro(Gw);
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
    return t === Ze || t === Gn || this.positions.has(t);
  }
  position(t) {
    return t === Ze ? -1 : t === Gn ? this.stages.length : this.positions.get(t) ?? -1;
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
    let n = Ze;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), t.push(this.position(n));
    return t;
  }
}
const yh = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function Hw(e) {
  const t = 1 + (e - 1) * yh.regularShare;
  return {
    width(n, s) {
      const o = oo.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? e : t);
    }
  };
}
const Bw = yh.bold.map(Hw), Qn = /* @__PURE__ */ new Map(), Uw = 64, qo = { label: 16, sublabel: 18 };
function Vw(e, t, n) {
  return {
    width: (e * Mi + 2 * lt.pad) / lt.width * ee.width,
    height: (t * Mi + 2 * lt.pad + n) / lt.height * ee.height
  };
}
function Ha(e) {
  const t = e.stages.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${wt(t)})` : "";
}
function qw(e) {
  const t = new ir(e), n = e.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), s = (r) => Math.max(r.width / ee.width, r.height / ee.height);
  let o = { width: 0, height: 0 };
  for (const r of Bw) {
    const a = vh(t, r, Si), c = Vw(a.bounds.width, a.bounds.height, ms(n, lt.width, r));
    s(c) > s(o) && (o = c);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(qo.label)} characters so that each stage stays one column wide${Ha(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(qo.label)} characters and sublabels to about ${String(qo.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Ha(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function Xw(e) {
  const t = JSON.stringify(e), n = Qn.get(t);
  if (n) return n;
  const s = qw(e);
  if (Qn.size >= Uw) {
    const o = Qn.keys().next().value;
    o !== void 0 && Qn.delete(o);
  }
  return Qn.set(t, s), s;
}
const jn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, po = "token";
function Yw(e, t, n) {
  return e >= n || t < e ? "ok" : t === e ? "active" : "idle";
}
function wh(e) {
  return {
    initial: () => ({ at: Ze, position: -1 }),
    lasting: (t, n, s) => {
      const o = n.at !== void 0 && e.isPlace(n.at) ? n.at : t.at, i = e.position(o);
      return e.stages.forEach((r, a) => {
        const c = s.get(r);
        c && (c.status = Yw(i, a, e.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = e.get(t)?.type ?? "stage";
      return {
        message: `${R(t)} is ${kn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${R(t)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, i = o !== Ze && o !== Gn && e.isStage(o) ? [o] : [];
      return [{ id: po, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: Et.main, arrives: i }], self: null } }];
    },
    carries: (t, n, s) => n === "status" && e.isStage(t) && s.prev.lasting.at !== s.cur.lasting.at ? po : void 0
  };
}
function Kw(e, t, n) {
  for (const r of e.index.duplicates)
    n.error([...r.path, "id"], `The id ${R(r.id)} is already used at ${nn(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Je(n, ["stages"], t.stages.length, jn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = t.lanes;
  s !== void 0 && Je(n, ["lanes"], s.length, jn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ft(n, ["item"], t.item, jn.item, "The item");
  const o = (s ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((r, a) => ve(n, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const c = ["stages", a];
    if (ve(n, c, r), (r.id === Ze || r.id === Gn) && n.error([...c, "id"], `A stage may not have the id ${R(r.id)}: "at": ${R(r.id)} names the place ${r.id === Ze ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${R(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((l) => l !== r.id && l.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${wt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${R(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${R(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        n.error([...c, "lane"], `${R(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${wt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${R(r.lane)}.`, oe(r.lane, o) ?? `Lanes: ${wt(o)}.`);
    }
  });
}
function Jw(e, t, n) {
  const s = [Ze, Gn, ...e.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || e.isPlace(r)) return;
    const a = ["steps", i, "at"], c = e.get(r), l = `"at" takes "start", "end" or the id of a stage: ${wt(e.stages.filter((h) => h !== Ze && h !== Gn))}.`;
    if (r === "") {
      n.error(a, '"at" is empty.', l);
      return;
    }
    if (c?.type === "lane") {
      n.error(a, `${R(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${wt(e.stagesOf(r))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${R(r)}.`, oe(r, s) ?? l);
  });
}
function Qw(e, t, n) {
  const s = n.sink, o = new ir(t);
  Kw(o, t, s), Ft(s, ["title"], t.title, X.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, X.summary, "The summary"), To(s, t.steps.length, n.inDeck), Jw(o, t, s);
  const r = new un(o.index, t.steps, wh(o)).refs(s);
  t.steps.forEach((a, c) => r.checkCommon(c, a));
}
function Hs(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function t0(e, t, n, s, o) {
  const i = n.byId.get(po);
  if (!i || e === t) return Hs(t);
  const r = ne(i, s);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < e) return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - pt(2 * r), in: pt(2 * r - 1) };
  if (r >= 1) return Hs(t);
  if (r <= 0) return Hs(e);
  const a = be(r);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function e0(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function n0(e, t, n) {
  return e === t ? pt(n - t) : e > t ? pt(n - (e - 1)) : null;
}
function s0(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), c = t.state(n), l = t.objectFrames(n, r, o, i, () => 1), h = a.lasting.position, d = c.lasting.position, u = o.byId.get(po);
  if (u && i === "full" && d > h) {
    const f = h + (d - h) * be(ne(u, r));
    e.stages.forEach((p, m) => {
      const b = l.get(p);
      if (!b || b.status.from === b.status.to || m > d || a.set.get(p)?.status !== c.set.get(p)?.status) return;
      const g = n0(m, h, f);
      g !== null && l.set(p, { ...b, status: { ...b.status, p: g } });
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: e0(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: l,
    token: t0(h, d, o, r, i),
    busyPhase: Ji(r, i)
  };
}
function Ba(e, t, n, s, o) {
  const i = e.state(t), r = e.settled(t, n, s, o);
  return { common: r.common, step: t, t: 0, motion: s, objects: r.objects, token: Hs(i.lasting.position), busyPhase: 0 };
}
const o0 = 9, Ce = { stage: 6, glyph: o0, label: 3 }, Ua = { stage: 10, lane: 4 }, mo = 9;
class i0 {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.body = Vt(0, 0, o.width, o.height, Ut.radius), this.root = z(t, "g", { class: "rv-pipe-stage", "data-id": s, transform: Jt(o.x, o.y) }, n), this.rings = new Ge(t, z(t, "g", {}, this.root)), this.fill = z(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = z(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let d = 0; d < 2; d++) this.outlines.push({ el: z(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = z(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Qt(t, c, "rv-label", I.label, r.measure));
    const l = z(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Qt(t, l, h, i.subStyle, r.measure)), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: an(d, u), dots: [] })), this.status = new we(t, this.root, hn, (d, u) => u === "idle" ? null : Ao(d, u)), this.badge = new Bn(t, this.root, r);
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
    return o === void 0 && (o = te(t, n ? this.box.subStyle : I.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(t, n) {
    const s = t.visible * ke(t);
    if (V(this.root, s), s <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = ie(t.status, "off"), a = ie(t.mark, "removed");
    V(this.fill, 1 - r), V(this.hatch, ie(t.status, "error")), jt(t.mark).forEach(([f, p], m) => {
      const b = this.outlines[m];
      b && (b.mark !== f && (b.mark = f, C(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), V(b.el, p));
    });
    const c = dh(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), l = (i - c) / 2, h = o / 2, d = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(r * 100)}%, var(--rv-text))` : null;
    jt(t.label).forEach(([f, p], m) => {
      const b = this.labels[m];
      b && (b.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: I.label.line }), b.opacity(p), b.strike(a), b.fill(d));
    });
    const u = l + Math.max(1, this.lines(t.label.to, !1)) * I.label.line + Ut.subGap;
    jt(t.sublabel).forEach(([f, p], m) => {
      const b = this.subs[m];
      b && (b.set(f, { x: h, y: u, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: Vt(-f, -f, o + 2 * f, i + 2 * f, Ut.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - mo - 1, width: n, height: 2 * mo + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - Ce.glyph, y: t.y - Ce.glyph, width: 2 * Ce.glyph, height: 2 * Ce.glyph },
      { x: t.x - Ce.glyph, y: t.y + t.height - Ce.glyph, width: 2 * Ce.glyph, height: 2 * Ce.glyph }
    ];
  }
}
class r0 {
  constructor(t, n, s, o, i, r) {
    this.id = s, this.list = o, this.titleWidth = i, this.root = z(t, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Ge(t, z(t, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: ht.radius };
      z(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const d = [0, 1].map(() => ({ el: z(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new Qt(t, this.root, "rv-group-label", I.groupLabel, r.measure));
      return { part: a, outlines: d, labels: u, rings: c };
    }), this.mark = new we(t, this.root, Fe, (a, c) => ({ element: an(a, c), dots: [] })), this.badge = new Bn(t, this.root, r);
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
  draw(t) {
    const n = t.visible * ke(t);
    if (V(this.root, n), n <= 0) return;
    const s = ie(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      jt(t.mark).forEach(([c, l], h) => {
        const d = r.outlines[h];
        d && (d.mark !== c && (d.mark = c, C(d.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), V(d.el, l));
      }), jt(t.label).forEach(([c, l], h) => {
        const d = r.labels[h];
        d && (d.set(c, { x: a.x + ht.labelPad, y: a.y + ht.titleTop, anchor: "start", width: ht.maxText, line: I.groupLabel.line }), d.opacity(l), d.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
      }), r.rings.draw(t.pulses, (c) => ({ d: Vt(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, ht.radius + c) }));
    }
    const o = this.first.rect, i = o.y + ht.titleTop + I.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ht.labelPad + this.titleWidth + ht.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ht.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = xe(t, { width: (r, a) => n.width(r, a) }), o = this.first.rect, i = o.y + ht.titleTop + I.groupLabel.line / 2;
    return { x: o.x + o.width - ht.badgeEnd - s, y: i - mo - 1, width: s, height: 2 * mo + 2 };
  }
}
function a0(e, t) {
  const n = e[0];
  if (!n) return "";
  let s = `M${k(n.x)} ${k(n.y)}`;
  for (let i = 1; i < e.length - 1; i++) {
    const r = e[i - 1], a = e[i], c = e[i + 1], l = Math.hypot(a.x - r.x, a.y - r.y), h = Math.hypot(c.x - a.x, c.y - a.y), d = Math.min(t, l / 2, h / 2), u = { x: a.x - (a.x - r.x) / (l || 1) * d, y: a.y - (a.y - r.y) / (l || 1) * d }, f = { x: a.x + (c.x - a.x) / (h || 1) * d, y: a.y + (c.y - a.y) / (h || 1) * d };
    s += `L${k(u.x)} ${k(u.y)}Q${k(a.x)} ${k(a.y)} ${k(f.x)} ${k(f.y)}`;
  }
  const o = e[e.length - 1];
  return s += `L${k(o.x)} ${k(o.y)}`, s;
}
class c0 {
  constructor(t, n, s) {
    this.connector = s, this.root = z(t, "g", { class: "rv-connector" }, n);
    const o = s.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, c = (i.x - r.x) / a, l = (i.y - r.y) / a, h = { x: i.x - c * Mt.back, y: i.y - l * Mt.back }, d = { x: h.x - c * Mt.length, y: h.y - l * Mt.length }, u = [...o.slice(0, -1), { x: d.x + c, y: d.y + l }];
    z(t, "path", { class: "rv-edge-line", d: a0(u, $i.radius) }, this.root);
    const f = -l * Mt.half, p = c * Mt.half;
    z(t, "path", { class: "rv-arrow", d: `M${k(h.x)} ${k(h.y)}L${k(d.x + f)} ${k(d.y + p)}L${k(d.x - f)} ${k(d.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, n) {
    const s = t ? ke(t) : 1, o = n ? ke(n) : 1;
    V(this.root, Math.min(s, o));
  }
}
class Va {
  root;
  constructor(t, n, s) {
    this.root = z(t, "g", { class: "rv-token" }, n);
    const o = s.width, i = s.height, r = Vt(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    z(t, "path", { class: "rv-token-halo", d: r }, this.root), z(t, "path", { class: "rv-token-shape", d: r }, this.root), s.lines.forEach((a, c) => {
      const l = z(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + vt.padY + c * I.packet.line + I.packet.line / 2 + ps(I.packet.size) }, this.root);
      l.textContent = a;
    }), V(this.root, 0);
  }
  place(t, n) {
    if (!t || n <= 0) {
      V(this.root, 0);
      return;
    }
    C(this.root, "transform", Jt(t.x, t.y)), V(this.root, n);
  }
}
class l0 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Fa(n.aspect), this.layout = vh(t.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-pipeline" });
    const o = z(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const r = z(s, "g", {}, this.content), a = z(s, "g", {}, this.content), c = z(s, "g", {}, this.content), l = z(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const d = this.layout.lanes.get(h);
      d && d.length > 0 && this.lanes.set(h, new r0(s, r, h, d, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new c0(s, a, h));
    for (const h of this.model.stages) {
      const d = this.layout.stages.get(h), u = this.layout.boxes.get(h);
      d && u && this.stages.set(h, new i0(s, c, h, d, u, n, `url(#${i})`));
    }
    this.tokens = [new Va(s, l, this.layout.token), new Va(s, l, this.layout.token)];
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
    return Fa(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const n = Gs(this.layout, t), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? At(ye(o.map((i) => i.rect)), Ua.lane) : void 0;
    }
    const s = this.layout.stages.get(t);
    return s ? At(ye([s, this.tokenRect(n.position)]), Ua.stage) : void 0;
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && s.push(i);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: ye(s), scale: 1 };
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
      o.push(At(c.rect, Ce.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(At(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(At(l, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(At(this.tokenRect(s.lasting.position), Ce.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [n, s] = this.tokens;
    if (t.travel) {
      n.place(Ww(this.layout, t.position), 1), s.place(null, 0);
      return;
    }
    n.place(t.out > 0 ? Gs(this.layout, t.from) : null, t.out), s.place(Gs(this.layout, t.to), t.in);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
  destroy() {
    this.element.remove();
  }
}
class h0 {
  constructor(t) {
    this.scene = t, this.model = new ir(t), this.machine = new un(this.model.index, t.steps, wh(this.model));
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
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, n, s, o) {
    return t < 0 ? Ba(this.machine, -1, 0, o, !1) : s0(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Ba(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new l0(this, t);
  }
}
function Xo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function u0(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((n) => Xo({ ...n })),
    steps: e.steps.map((n) => Xo({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((n) => Xo({ ...n }))), t;
}
const d0 = Lt({
  id: re,
  label: Oe,
  ...ze
}), f0 = Lt({
  id: re,
  label: Oe,
  sublabel: _o.optional(),
  lane: re.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...ze
}), p0 = {
  item: Ht().min(1).max(jn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: St(d0).max(jn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: St(f0).min(1).max(jn.stages.hard).describe("The stages, in the order the item passes them")
}, m0 = {
  at: Ht().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, g0 = Eo("pipeline", p0, m0), b0 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(vt.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(I.packet.size)}px; font-weight: ${String(I.packet.weight)}; }
`, v0 = Oo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: g0,
  css: b0,
  normalise: u0,
  check: Qw,
  size: (e) => Xw(e),
  engine: (e) => new h0(e)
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
}, Ke = 13, Ei = 16 / 9, qa = [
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
function y0(e) {
  let t = 0, n = qa.length - 1;
  for (; t <= n; ) {
    const s = t + n >> 1, o = qa[s];
    if (e < o[0]) n = s - 1;
    else if (e > o[1]) t = s + 1;
    else return !0;
  }
  return !1;
}
const w0 = /^[\p{Lu}\p{Nd}]$/u;
function xh(e, t) {
  let n = 0;
  for (const s of e)
    y0(s.codePointAt(0) ?? 0) ? n += ft.wide : t === "mono" ? n += ft.mono : t === "semibold" ? n += w0.test(s) ? ft.semiboldTall : ft.semibold : n += ft.ui;
  return n;
}
function gs(e) {
  return e === null ? "null" : typeof e == "number" ? xl(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function Bs(e) {
  return xh(gs(e), "mono");
}
function en(e, t, n) {
  const s = [];
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.[n];
    typeof i == "string" && s.push(i);
  }
  return s;
}
function Is(e, t) {
  return Math.max(0, ...e.map((n) => xh(n, t)));
}
function x0(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function kh(e, t, n) {
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, c = 0;
    i.forEach((l, h) => {
      const d = e[l];
      a += d.width + (h > 0 ? n : 0), c = Math.max(c, d.height);
    }), s = Math.max(s, a), o += c + (r > 0 ? n : 0);
  }), { width: s, height: o };
}
function k0(e, t, n) {
  const s = Math.sqrt(lt.width * lt.height * t), o = s / t;
  return Math.min((s - 2 * lt.pad) / Math.max(1e-6, e.width), (o - 2 * lt.pad - n * ft.titleLinePx) / Math.max(1e-6, e.height), Ke * lt.maxScale);
}
function $h(e, t, n) {
  let s = null;
  for (const o of x0(e.length)) {
    const i = k0(kh(e, o, ft.gap), t, n);
    (!s || i > s.px * (1 + ft.tie)) && (s = { lines: o, px: i });
  }
  return s?.lines ?? [[0]];
}
function Mh(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const c of e.tables.values()) {
    const l = /* @__PURE__ */ new Map(), h = (b, g) => l.set(b, Math.max(l.get(b) ?? 0, g));
    for (const b of t) {
      for (const [g, w] of b.tables.get(c.id)?.values ?? []) {
        const $ = e.get(g)?.column;
        $ != null && h($, Bs(w));
      }
      for (const g of b.changes) {
        if (g.kind !== "update" || g.table !== c.id || !g.previous) continue;
        const w = e.get(g.target)?.column;
        w != null && h(w, Bs(g.previous.value) + Bs(g.value) + ft.pad);
      }
    }
    let d = !1;
    const u = /* @__PURE__ */ new Map();
    for (const b of c.columns) {
      const g = [...b.sublabel !== null ? [b.sublabel] : [], ...en(e, b.global, "sublabel")];
      g.length > 0 && (d = !0);
      const w = Is([b.label, ...en(e, b.global, "label")], "semibold");
      u.set(b.id, ft.pad + Math.max(w + ft.glyph, Is(g, "mono"), l.get(b.id) ?? 0));
    }
    const f = en(e, c.id, "badge"), p = Is([c.def.label, ...en(e, c.id, "label")], "semibold") + ft.glyph + (f.length > 0 ? Is(f, "ui") + ft.pad : 0), m = ft.bar + [...u.values()].reduce((b, g) => b + g, 0);
    n.set(c.id, {
      id: c.id,
      width: ft.tablePad + Math.max(p, m),
      height: ft.title + ft.header + (d ? ft.sub : 0) + ft.row * c.rows.length + ft.bottom,
      title: p,
      sub: d,
      columns: u
    });
  }
  const s = e.scene.steps.flatMap((c) => c.title !== void 0 ? [c.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((c) => [...c].length)) <= ft.titleChars ? ft.titleShort : ft.titleLong, i = [...n.values()], r = $h(i, Ei, o), a = kh(i, r, ft.gap);
  return { tables: n, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + ft.pictureX, pictureHeight: a.height + ft.pictureY + o };
}
const $0 = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function zi(e, t) {
  return `${e}.${t}`;
}
function Us(e, t) {
  return `${e}#${t}`;
}
function In(e, t, n) {
  return `${e}#${t}.${n}`;
}
class rr {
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
            this.index.add(this.object(In(n.id, i.id, r.id), "cell", ["tables", s, "rows"], { table: n.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new Ro($0);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, n, s) {
    const o = { id: n.id, global: zi(t.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    t.columns.push(o), t.columnById.set(n.id, o);
  }
  addRow(t, n, s) {
    const o = { id: n.id, global: Us(t.id, n.id), insertedAt: s, cells: n.cells, def: n };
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
const M0 = ["insert", "update", "delete", "addColumn", "removeColumn"];
function S0(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function Sh(e) {
  const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of e.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), i = s.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const c of i) {
        const l = In(s.id, a.id, c.id);
        n.add(l), Object.prototype.hasOwnProperty.call(a.cells, c.id) && r.set(l, a.cells[c.id]);
      }
    }
    t.set(s.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: n, changes: [] };
}
const _0 = { error: () => {
}, warn: () => {
} };
function Xa(e, t) {
  const n = e.lastIndexOf(t);
  return n > 0 ? e.slice(n + 1) : null;
}
class E0 {
  constructor(t, n, s, o, i = _0) {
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
    const s = ["apply", n], o = M0.filter((c) => t[c] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${wt(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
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
    o ? this.report.error(n, `${R(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${wt(i)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${R(t)}.`, oe(t, i) ?? `Tables of this scene: ${wt(i)}.`);
  }
  rowsList(t, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${R(t.id)} here: ${wt(s)}.` : `${R(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, n, s, o, i) {
    if (!t.rowById.has(s)) {
      const r = Xa(s, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${R(s)} is not a row id of ${R(t.id)}.`, `Write the row's own id, ${R(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${R(s)} in ${R(t.id)}.`, oe(s, n.rows) ?? this.rowsList(t, n)), null);
    }
    if (!n.rows.includes(s)) {
      const r = t.rowById.get(s)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${R(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${R(s)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(t, n, s, o, i) {
    if (!t.columnById.has(s)) {
      const a = Xa(s, ".");
      return a !== null && t.columnById.has(a) && s.startsWith(`${t.id}.`) ? (this.report.error(o, `${R(s)} is not a column id of ${R(t.id)}.`, `Write the column's own id, ${R(a)}.`), null) : (this.report.error(o, `No column ${R(s)} in ${R(t.id)}.`, oe(s, n.columns) ?? `Columns of ${R(t.id)} here: ${wt(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = t.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${R(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${R(s)} does not exist yet: steps[${String(a)}] adds it.`, i === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const r = n.removed.get(s);
    return r !== void 0 ? (i === "value" ? this.report.error(o, `The column ${R(s)} was removed at steps[${String(r)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, r === this.step ? `The column ${R(s)} is already removed in this step.` : `The column ${R(s)} was already removed at steps[${String(r)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(t, n, s) {
    const o = n.insert, i = this.table(t.id), r = ["apply", s, "insert"];
    if (i.rows.includes(o.id)) {
      const h = i.deleted.get(o.id), d = z0(o.id, t.rows.map((u) => u.id));
      this.report.error([...r, "id"], `The row ${R(o.id)} already exists in ${R(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${R(d)}.`);
      return;
    }
    const a = [];
    let c = !0;
    for (const [h, d] of Object.entries(o.cells)) {
      const u = this.resolveColumn(t, i, h, [...r, "cells", h], "value");
      u === null ? c = !1 : a.push([u, d]);
    }
    if (!c) return;
    const l = Us(t.id, o.id);
    i.rows.push(o.id), this.add(l);
    for (const h of i.columns) this.add(In(t.id, o.id, h));
    for (const [h, d] of a) i.values.set(In(t.id, o.id, h), d);
    this.inserted.set(l, s), this.mark(l, "added"), this.push({ kind: "insert", table: t.id, target: l, entry: s });
  }
  update(t, n, s) {
    const o = this.table(t.id), i = ["apply", s], r = this.resolveRow(t, o, n.update, [...i, "update"], "update");
    if (r === null) return;
    const a = Us(t.id, r), c = o.deleted.get(r);
    if (c !== void 0) {
      c === this.step ? this.report.error([...i, "update"], `The row ${R(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${R(r)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...i, "update"], `The row ${R(r)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...i, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${R(t.id)} here: ${wt(o.columns)}.`);
      return;
    }
    const l = Object.keys(n.cells);
    if (l.length === 0) {
      this.report.error([...i, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const h = [];
    let d = !0;
    for (const u of l) {
      const f = this.resolveColumn(t, o, u, [...i, "cells", u], "value");
      if (f === null) {
        d = !1;
        continue;
      }
      const p = In(t.id, r, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...i, "cells", u], `The cell ${R(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), d = !1;
        continue;
      }
      h.push([f, p, n.cells[u]]);
    }
    if (d) {
      this.updatedRows.set(a, s);
      for (const [u, f, p] of h) {
        this.updatedCells.set(f, s);
        const m = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && S0(m, p)) {
          this.report.warn([...i, "cells", u], `The update gives ${R(f)} the value it already has, so it changes nothing.`, `Leave ${R(u)} out of "cells".`);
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
    const a = Us(t.id, r), c = o.deleted.get(r);
    if (c !== void 0) {
      this.report.error(i, c === this.step ? `The row ${R(r)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${R(r)} was already deleted at steps[${String(c)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const l = this.updatedRows.get(a);
    if (l !== void 0) {
      this.report.error(i, `The row ${R(r)} is updated in this step, by apply[${String(l)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(r, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: t.id, target: a, entry: s });
  }
  addColumn(t, n, s) {
    const o = n.addColumn, i = this.table(t.id), r = ["apply", s, "addColumn"];
    if (i.columns.includes(o.id)) {
      this.report.error([...r, "id"], `The column ${R(o.id)} already exists in ${R(t.id)}${i.removed.has(o.id) ? `: it was removed at steps[${String(i.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = zi(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const c = n.fill !== void 0;
    for (const l of i.rows) {
      const h = In(t.id, l, o.id);
      this.add(h), c && i.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: s });
  }
  removeColumn(t, n, s) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, n, ["apply", s, "removeColumn"], "remove");
    if (i === null) return;
    const r = zi(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: s });
  }
}
function z0(e, t) {
  const n = /^(.*?)(\d+)$/.exec(e), s = n ? n[1] : `${e}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; t.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function ar(e, t, n, s, o, i) {
  return !n || n.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new E0(e, t, s, o, i).run(n);
}
const yt = {
  title: I.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(yt.title.size, yt.column.size, yt.value.size);
const Ie = Ke, Y = {
  title: ft.title * Ie,
  header: ft.header * Ie,
  sub: ft.sub * Ie,
  row: ft.row * Ie,
  bottom: ft.bottom * Ie,
  gutter: (ft.pad + ft.bar) * Ie,
  right: ft.pad * Ie,
  padX: ft.pad / 2 * Ie,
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
  gapX: ft.gap * Ie,
  gapY: ft.gap * Ie
}, Ya = 1.25;
function Ka(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Ei) / Math.log(Ya));
  return Ei * Ya ** Math.max(-8, Math.min(8, t));
}
function Oi(e) {
  return e === null ? yt.nullValue : yt.value;
}
function go(e, t) {
  const n = gs(e);
  return n === "" ? 0 : t.width(n, Oi(e));
}
function as(e, t) {
  return Math.max(go(e, t), Bs(e) * Ke);
}
function O0(e) {
  const t = [Sh(e)];
  return e.scene.steps.forEach((n, s) => t.push(ar(e, t[t.length - 1], n.apply, s, null))), t;
}
function _h(e, t) {
  return e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function T0(e, t, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || _h(e, n.global) ? !0 : t.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function R0(e, t, n, s) {
  const o = [];
  for (const i of e.tables.values()) {
    const r = s.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), c = (T, _) => a.set(T, Math.max(a.get(T) ?? 0, _));
    for (const T of t) {
      for (const [_, A] of T.tables.get(i.id)?.values ?? []) {
        const P = e.get(_)?.column;
        P != null && c(P, as(A, n) + 2 * Y.minPad);
      }
      for (const _ of T.changes) {
        if (_.kind !== "update" || _.table !== i.id || !_.previous) continue;
        const A = e.get(_.target)?.column;
        if (A == null) continue;
        const P = as(_.previous.value, n), G = as(_.value, n);
        c(A, P + (P > 0 && G > 0 ? Y.oldGap : 0) + G + 2 * Y.minPad);
      }
    }
    const l = [], h = /* @__PURE__ */ new Map();
    let d = Y.gutter;
    for (const T of i.columns) {
      const _ = T0(e, t, T);
      for (const N of [T.label, ...en(e, T.global, "label")]) c(T.id, Y.padX + n.width(N, yt.column) + (_ ? Y.markGap + Y.markSize : 0) + Y.labelEnd);
      for (const N of [...T.sublabel !== null ? [T.sublabel] : [], ...en(e, T.global, "sublabel")]) c(T.id, n.width(N, yt.sub) + 2 * Y.minPad);
      const A = (r.columns.get(T.id) ?? 0) * Ke, P = Math.max(Y.barMin, a.get(T.id) ?? 0);
      P > A + 0.01 && h.set(T.id, P - A);
      const G = Math.max(A, P);
      l.push({ id: T.id, global: T.global, x: d, width: G, align: T.align }), d += G;
    }
    const u = [i.def.label, ...en(e, i.id, "label")], f = en(e, i.id, "badge"), p = Math.max(0, ...u.map((T) => n.width(T, yt.title))), m = i.def.change !== void 0 || _h(e, i.id), b = Math.max(0, ...f.map((T) => xe(T, n))), g = Y.titlePadX + p + (m ? Y.markGap + Y.markSize : 0) + (b > 0 ? Y.badgeGap + b : 0) + Y.titleRight, w = (ft.tablePad + r.title) * Ke, $ = Math.max(r.width * Ke, d + Y.right, g), v = Y.title + (Y.header - yt.column.line) / 2, x = v + yt.column.line, M = Y.title + Y.header + (r.sub ? Y.sub : 0), O = i.rows.map((T, _) => ({ id: T.id, global: T.global, y: M + _ * Y.row })), S = M + O.length * Y.row + Y.bottom;
    o.push({
      id: i.id,
      width: $,
      height: S,
      box: { id: i.id, width: $, height: S, titleNeed: g, sub: r.sub, marked: m, labelY: v, subY: x, rowsTop: M, columns: l, rows: O, estimate: { width: r.width * Ke, height: r.height * Ke }, over: { columns: h, title: Math.max(0, g - w) } }
    });
  }
  return o;
}
function A0(e, t) {
  const n = e.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, c = 0;
    i.forEach((l, h) => {
      const d = e[l];
      n[l] = { x: a, y: s, width: d.width, height: d.height }, a += d.width + (h < i.length - 1 ? Y.gapX : 0), c = Math.max(c, d.height);
    }), o = Math.max(o, a), s += c + (r < t.length - 1 ? Y.gapY : 0);
  }), { rects: n, width: o, height: s };
}
class P0 {
  constructor(t, n, s) {
    this.model = t, this.estimate = Mh(t, n), this.sized = R0(t, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const n = $h([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(t) {
    const { lines: n, key: s } = this.choose(t), o = A0(this.sized, n), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const c = o.rects[a];
      i.set(r.id, { ...r.box, x: c.x, y: c.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const ts = /* @__PURE__ */ new Map(), I0 = 64;
function C0(e) {
  const t = JSON.stringify(e), n = ts.get(t);
  if (n) return n;
  const s = N0(e);
  if (ts.size >= I0) {
    const o = ts.keys().next().value;
    o !== void 0 && ts.delete(o);
  }
  return ts.set(t, s), s;
}
function j0(e) {
  const t = /* @__PURE__ */ new Set(), n = (s) => t.add(gs(s));
  for (const s of e.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of e.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...t].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function L0(e) {
  const t = new rr(e);
  return Mh(t, O0(t));
}
function N0(e) {
  const t = L0(e), n = j0(e), s = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${wt(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const $n = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, Z0 = ["left", "right"], Eh = So([Ht().meta({ maxLength: X.valueText.hard }), qi(), Sn(), lg()]), cr = eo(Ht().min(1), Eh).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), zh = Me(Z0).optional().describe("left (default) or right, for numbers"), Oh = _o.optional().describe("Type or constraint as the code declares it, drawn under the header"), D0 = Lt({
  id: re,
  label: Oe.describe("The real column name"),
  sublabel: Oh,
  align: zh,
  ...ze
}), F0 = Lt({
  id: re,
  cells: cr,
  ...ze
}), W0 = Lt({
  id: re,
  label: Oe.describe("The real table name"),
  hidden: Sn().optional(),
  columns: St(D0).max($n.columns.hard).meta({ minItems: 1 }),
  rows: St(F0).max($n.rows.hard),
  ...ze
}), Th = hs().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), Rh = {
  note: ze.note,
  ref: St(vl).max(X.refEntries.hard).optional(),
  data: yl.optional()
}, G0 = Lt({
  id: re,
  cells: cr,
  ...Rh,
  change: Th
}), H0 = Lt({
  id: re,
  label: Oe.describe("The real column name"),
  sublabel: Oh,
  align: zh,
  ...Rh,
  change: Th
}), B0 = Lt({
  table: he.describe("Id of the table this entry changes"),
  insert: G0.optional().describe("A new row, appended after the last row and marked as added"),
  update: Ht().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: cr.optional().describe('With "update": the new values by column id'),
  delete: Ht().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: H0.optional().describe("A new column, appended after the last column and marked as added"),
  fill: Eh.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Ht().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), U0 = {
  tables: St(W0).min(1).max($n.tables.hard)
}, V0 = {
  apply: St(B0).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, q0 = Eo("table", U0, V0);
function Ja(e, t, n) {
  const s = e.get(t)?.type;
  return s === void 0 || s === "table" || n.exists.has(t);
}
function Ah(e, t) {
  const n = e.get(t), s = e.createdAt(t);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = e.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function X0(e, t) {
  let n;
  for (const s of t.changes) s.target === e && (n = `${s.kind}:${e}`);
  return n;
}
function Qa(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (i, r) => n.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (s.type === "row") return o("insert", t);
  if (s.type === "column") return o("addColumn", t);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Ph(e) {
  return {
    initial: () => Sh(e),
    lasting: (t, n, s, o) => ar(e, t, n.apply, o, s),
    moment: (t, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (t, n) => Ja(e, t, n),
    gateReason: (t, n) => Ja(e, t, n.lasting) ? void 0 : Ah(e, t),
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
      timing: { at: "t0", duration: Et.main }
    })),
    carries: (t, n, s) => n === "mark" ? X0(t, s.cur.lasting) : void 0
  };
}
function lr(e, t, n, s) {
  const o = gs(n), i = typeof n == "string" ? "" : " as text";
  o.length > X.valueText.hard ? e.error(t, `The value ${s} is ${String(o.length)} characters long${i}; the limit is ${String(X.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > X.valueText.recommended && e.warn(t, `The value ${s} is ${String(o.length)} characters long${i}; up to ${String(X.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function tc(e, t, n) {
  for (const [s, o] of Object.entries(n)) lr(e, [...t, s], o, `in ${R(s)}`);
}
function ec(e, t, n, s, o, i) {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, i);
}
function Y0(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The table id ${R(s.id)} is already used at ${nn(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of e.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${R(s.id)} is already used in this table at ${nn(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of e.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${R(s.id)} is already used in this table at ${nn(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > $n.tables.recommended && n.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String($n.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((s, o) => {
    const i = ["tables", o];
    ve(n, i, s), s.columns.forEach((l, h) => ve(n, [...i, "columns", h], l));
    const r = e.tables.get(s.id), a = r?.index === o ? r : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, h) => {
      const d = [...i, "rows", h];
      ve(n, d, l);
      for (const [u, f] of Object.entries(l.cells)) {
        const p = [...d, "cells", u];
        if (lr(n, p, f, `in ${R(u)}`), c.includes(u)) continue;
        const m = a?.columnById.get(u);
        m && m.addedAt >= 0 ? n.error(p, `The column ${R(u)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${R(u)} in ${R(s.id)}.`, oe(u, c) ?? `Columns of ${R(s.id)}: ${wt(c)}.`);
      }
    }), a && K0(n, i, a);
  });
}
function K0(e, t, n) {
  const s = n.rows.some((i) => i.insertedAt >= 0), o = n.columns.some((i) => i.addedAt >= 0);
  ec(e, [...t, "rows"], n.rows.length, $n.rows, `rows in ${R(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), ec(e, [...t, "columns"], n.columns.length, $n.columns, `columns in ${R(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function J0(e, t) {
  return {
    error: (n, s, o) => e.error([...t, ...n], s, o),
    warn: (n, s, o) => e.warn([...t, ...n], s, o)
  };
}
function Q0(e, t, n, s, o, i) {
  const r = ["steps", n];
  ar(e, s.lasting, t.apply, n, null, J0(i, r)), (t.apply ?? []).forEach((a, c) => {
    const l = [...r, "apply", c];
    a.insert && (ve(i, [...l, "insert"], a.insert), tc(i, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && ve(i, [...l, "addColumn"], a.addColumn), a.cells && tc(i, [...l, "cells"], a.cells), a.fill !== void 0 && lr(i, [...l, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(t[a] ?? {})) {
      const l = e.get(c);
      if (!l || l.type === "table" || o.lasting.exists.has(c)) continue;
      const h = e.createdAt(c);
      i.error([...r, a, c], `${R(c)} does not exist at this step: ${Ah(e, c)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(t.mark ?? {})) {
    const l = e.get(a);
    if (!l || c === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && h?.deleted.has(l.row) && i.error([...r, "mark", a], `${R(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && h?.removed.has(l.column) && i.error([...r, "mark", a], `${R(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function tx(e, t) {
  e.tables.forEach((n, s) => {
    n.columns.length === 0 && t.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", s, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", s, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function ex(e, t, n) {
  const s = n.sink;
  tx(e, s);
  const o = new rr(t);
  if (Y0(o, t, s), Ft(s, ["title"], t.title, X.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, X.summary, "The summary"), To(s, t.steps.length, n.inDeck), s.errors.length > 0) return;
  const i = new un(o.index, t.steps, Ph(o)), r = i.refs(s);
  t.steps.forEach((a, c) => {
    r.checkCommon(c, a), Q0(o, a, c, i.state(c - 1), i.state(c), s);
  });
}
function bo(e, t) {
  const n = e.lasting.tables.get(t.table)?.values;
  return n?.has(t.id) ? n.get(t.id) : void 0;
}
function vo(e, t) {
  const n = e.lasting.tables.get(t.table);
  return t.row !== null && n?.deleted.has(t.row) === !0 || t.column !== null && n?.removed.has(t.column) === !0;
}
function Ti(e, t) {
  if (vo(e, t)) return "removed";
  const n = e.objects.get(t.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = t.containers;
  return e.objects.get(s ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function Vs(e) {
  return e === "removed" ? 1 : 0;
}
function nx(e, t, n, s, o, i) {
  if (!t) return 0;
  if (e) return 1;
  const r = ne(n === void 0 ? void 0 : s.byId.get(n), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : be(r);
}
function sx(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), c = t.state(n), l = (m) => ne(m === void 0 ? void 0 : o.byId.get(m), r), h = t.objectFrames(n, r, o, i, (m) => l(Qa(e, m, c.lasting))), d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = wn(r, i);
  for (const m of e.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const P = a.lasting.exists.has(m.id), G = c.lasting.exists.has(m.id);
      (m.type === "row" ? d : u).set(m.id, nx(P, G, Qa(e, m.id, c.lasting), o, r, i));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const b = bo(c, m), g = c.moment.updates.get(m.id), w = [];
    let $ = 1;
    if (g) {
      const P = l(`update:${m.id}`);
      if (g.previous) {
        const G = pt(2 * P), N = pt(2 * P - 1);
        $ = N, i === "reduced" ? (G < 1 && w.push({ value: g.previous.value, beside: b, place: 0, opacity: 1 - G, struck: 0, leaving: !1 }), N > 0 && w.push({ value: g.previous.value, beside: b, place: 1, opacity: N, struck: 1, leaving: !1 })) : w.push({ value: g.previous.value, beside: b, place: be(G), opacity: 1, struck: G, leaving: !1 });
      } else
        $ = P;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && w.unshift({ value: v.previous.value, beside: bo(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const x = h.get(m.id), M = vo(a, m), O = vo(c, m), S = Ti(a, m), T = Ti(c, m);
    let _ = 1;
    if (M !== O) {
      const [P, G] = m.containers;
      _ = l(c.lasting.changes.some((N) => N.kind === "delete" && N.target === P) ? `delete:${P ?? ""}` : `removeColumn:${G ?? ""}`);
    } else if (S !== T) {
      const P = h.get(m.id)?.mark, G = h.get(m.containers[0] ?? "")?.mark, N = h.get(m.containers[1] ?? "")?.mark;
      _ = P && P.from !== P.to ? P.p : G && G.from !== G.to ? G.p : N && N.from !== N.to ? N.p : 1;
    }
    const A = Rt(M ? 1 : 0, O ? 1 : 0, M !== O ? _ : 1);
    f.set(m.id, {
      id: m.id,
      value: b,
      valueIn: $,
      olds: w,
      struck: S === T ? Vs(T) : Rt(Vs(S), Vs(T), _),
      own: x?.mark ?? fe(null, null, 1),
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
    rows: d,
    columns: u,
    cells: f
  };
}
function nc(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), c = i ? wn(s, o) : 0, l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  for (const u of e.index.objects.values()) {
    const f = r.lasting.exists.has(u.id);
    if (u.type === "row" ? l.set(u.id, f ? 1 : 0) : u.type === "column" && h.set(u.id, f ? 1 : 0), u.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(u.id), m = r.objects.get(u.id)?.mark ?? null, b = vo(r, u);
    d.set(u.id, {
      id: u.id,
      value: bo(r, u),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, beside: bo(r, u), place: 1, opacity: c, struck: 1, leaving: !0 }] : [],
      struck: Vs(Ti(r, u)),
      own: fe(m, m, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: l, columns: h, cells: d };
}
const Ye = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, ox = 6, Yo = 4, Cs = 8;
function Po(e, t) {
  return new we(e, t, Fe, (n, s) => ({ element: an(n, s), dots: [] }));
}
function yo(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(e * 100)}%, var(--rv-text))` : null;
}
function Io(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class sc {
  constructor(t, n, s) {
    this.env = s, this.root = z(t, "g", {}, n), this.text = z(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = z(t, "line", { class: "rv-strike" }, this.root);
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
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = gs(t), this.text.textContent = this.shown, C(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Oi(t))), C(this.text, "x", n), C(this.text, "y", s + ps(Oi(t).size)), C(this.text, "text-anchor", o), C(this.text, "style", t === null || yo(r) === null ? null : `fill: ${yo(r) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    C(this.strike, "x1", a - 1), C(this.strike, "x2", a + this.width + 1), C(this.strike, "y1", s + 0.5), C(this.strike, "y2", s + 0.5), V(this.strike, this.width > 0 ? r : 0), V(this.root, i);
  }
}
class ix {
  constructor(t, n, s, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = z(t, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = z(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const c = At(i, -2), l = Vt(c.x, c.y, c.width, c.height, Ye.radius);
    this.outlines = [0, 1].map(() => ({ el: z(t, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = z(t, "g", {}, this.root), this.value = new sc(t, this.root, a), this.glyph = Po(t, this.root);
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
    return this.align === "right" ? this.rect.x + this.rect.width - Y.padX : this.rect.x + Y.padX;
  }
  sideX(t) {
    const n = t > 0 ? t + Y.oldGap : 0;
    return this.align === "right" ? this.alignedX() - n : this.alignedX() + n;
  }
  draw(t, n) {
    const s = t && n ? t.visible * ke(t) : 0;
    if (V(this.root, s), V(this.ringRoot, s), !t || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(n.value, r, i, o, n.valueIn, n.struck);
    const a = (u) => u === void 0 ? 0 : as(u, this.env.measure), c = (u, f) => o === "end" ? [u - f, u] : [u, u + f], l = n.olds.map((u) => ({ piece: u, at: Rt(r, this.sideX(a(u.beside)), u.place), width: go(u.value, this.env.measure) })), h = [
      { extent: c(r, n.value === void 0 ? 0 : go(n.value, this.env.measure)), opacity: n.valueIn },
      ...l.filter((u) => !u.piece.leaving).map((u) => ({ extent: c(u.at, u.width), opacity: u.piece.opacity }))
    ];
    for (; this.olds.length < l.length; ) this.olds.push(new sc(this.doc, this.oldLayer, this.env));
    this.olds.forEach((u, f) => {
      const p = l[f];
      if (!p) {
        u.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      let m = p.piece.opacity;
      if (p.piece.leaving) {
        const b = c(p.at, p.width);
        for (const g of h) {
          if (g.opacity <= 0 || g.extent[1] <= g.extent[0]) continue;
          const w = Math.max(b[0] - g.extent[1], g.extent[0] - b[1], 0);
          m *= Math.max(0, 1 - Ye.giveWay * g.opacity * (1 - Math.min(1, w / Y.oldGap)));
        }
      }
      u.draw(p.piece.value, p.at, i, o, m, Math.max(p.piece.struck, n.struck));
    }), jt(n.own).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", Io("rv-table-cellmark", u))), V(m.el, u === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Ye.inset, y: this.rect.y + this.rect.height - Ye.inset, scale: Ye.glyphScale }, 0), V(this.glyph.group, n.ownShare);
    const d = At(this.rect, -2);
    this.rings.draw(t.pulses, (u) => ({ d: Vt(d.x - u, d.y - u, d.width + 2 * u, d.height + 2 * u, Ye.radius + u) }));
  }
}
class rx {
  constructor(t, n, s, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = z(t, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = z(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const a = i.x + Y.gutter / 2, c = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: z(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + Y.row - 1 }, this.root), mark: void 0 })), this.glyph = Po(t, this.root);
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
    return { x: this.table.x, y: this.table.y + this.box.y, width: t, height: Y.row };
  }
  draw(t, n) {
    const s = t ? t.visible * ke(t) : 0;
    if (V(this.root, s), V(this.ringRoot, s), !t || s <= 0) return;
    jt(t.mark).forEach(([i, r], a) => {
      const c = this.bars[a];
      c && (c.mark !== i && (c.mark = i, C(c.el, "class", Io("rv-table-bar", i))), V(c.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + Y.gutter / 2, y: this.table.y + this.box.y + Y.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(t.pulses, (i) => ({ d: Vt(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class ax {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = z(t, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = z(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const c = i.y + Y.title + Y.barTop, l = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: z(t, "line", { class: "rv-table-bar", x1: l, x2: h, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = Po(t, this.root), this.labels = [0, 1].map(() => new Qt(t, this.root, "rv-table-col", yt.column, a.measure)), this.subs = [0, 1].map(() => new Qt(t, this.root, "rv-table-sub rv-mono", yt.sub, a.measure));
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
    const n = t + Y.markGap + Y.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + yt.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - Y.padX : this.table.x + this.box.x + Y.padX;
  }
  rect(t) {
    return { x: this.table.x + this.box.x, y: this.table.y + Y.title, width: this.box.width, height: t - (this.table.y + Y.title) };
  }
  draw(t, n) {
    const s = t ? t.visible * ke(t) : 0;
    if (V(this.root, s), V(this.ringRoot, s), !t || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", i = ie(t.mark, "removed");
    jt(t.label).forEach(([a, c], l) => {
      const h = this.labels[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: yt.column.line }), h.opacity(c), h.strike(i), h.fill(yo(i)), l === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), jt(t.sublabel).forEach(([a, c], l) => {
      const h = this.subs[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: yt.sub.line }), h.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), jt(t.mark).forEach(([a, c], l) => {
      const h = this.bars[l];
      h && (h.mark !== a && (h.mark = a, C(h.el, "class", Io("rv-table-bar", a))), V(h.el, a === null ? 0 : c));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: Y.markScale }, 0);
    const r = this.rect(n);
    this.rings.draw(t.pulses, (a) => ({ d: Vt(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class cx {
  constructor(t, n, s, o, i) {
    this.id = s, this.box = o, this.back = z(t, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Ge(t, z(t, "g", {}, this.back)), this.fill = z(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = z(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = z(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = z(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => z(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = z(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: z(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Qt(t, this.front, "rv-table-title", yt.title, i.measure)), this.glyph = Po(t, this.front), this.badge = new Bn(t, this.front, i);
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
    return { x: this.box.x + Y.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: Y.title };
  }
  draw(t, n, s, o) {
    const i = t ? t.visible * ke(t) : 0;
    if (V(this.back, i), V(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, c = Y.radius, l = Vt(r, a, n, s, c);
    C(this.fill, "d", l);
    const h = Y.title;
    C(this.titleBar, "d", `M${k(r + c)} ${k(a)}H${k(r + n - c)}A${c} ${c} 0 0 1 ${k(r + n)} ${k(a + c)}V${k(a + h)}H${k(r)}V${k(a + c)}A${c} ${c} 0 0 1 ${k(r + c)} ${k(a)}Z`);
    for (const [u, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      C(u, "x1", r), C(u, "x2", r + n), C(u, "y1", f), C(u, "y2", f);
    this.rules.forEach((u, f) => {
      const p = this.box.rows[f + 1];
      p && (C(u, "x1", r + 1), C(u, "x2", r + n - 1), C(u, "y1", a + p.y), C(u, "y2", a + p.y), V(u, o[f + 1] ?? 0));
    }), jt(t.mark).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", Io("rv-outline", u))), C(m.el, "d", l), V(m.el, f));
    });
    const d = ie(t.mark, "removed");
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      m && (m.set(u, { x: r + Y.titlePadX, y: a + (h - yt.title.line) / 2, anchor: "start", width: 1e5, line: yt.title.line }), m.opacity(f), m.strike(d), m.fill(yo(d)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + Y.titlePadX + this.titleWidth + Y.markGap + Y.markSize / 2, y: a + h / 2, scale: Y.markScale }, 0), this.badge.draw(t.badge, { x: r + n - Y.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (u) => ({ d: Vt(r - u, a - u, n + 2 * u, s + 2 * u, c + u) }));
  }
}
function oc(e, t, n) {
  let s = Y.gutter;
  for (const r of e.columns) s += r.width * n(r.global);
  s += Y.right;
  const o = e.rows.map((r) => t(r.global)), i = e.rowsTop + o.reduce((r, a) => r + a * Y.row, 0) + Y.bottom;
  return { width: Math.max(e.titleNeed, s), height: i, shares: o };
}
class lx {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.sizes = new P0(t.model, t.states.map((i) => i.lasting), n.measure), this.layout = this.sizes.layout(Ka(n.aspect)), this.element = z(s, "g", { class: "rv-scene rv-table-scene" });
    const o = z(s, "defs", {}, this.element);
    this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const c = new cx(s, this.content, i, r, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, h = z(s, "clipPath", { id: l }, o), d = z(s, "path", {}, h), u = z(s, "g", { "clip-path": `url(#${l})` }, this.content), f = z(s, "g", {}, u), p = z(s, "g", {}, u), m = z(s, "g", {}, u), b = z(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const g = [];
      for (const w of r.rows)
        for (const $ of r.columns)
          g.push(new ix(s, f, b, `${w.global}.${$.id}`, { x: r.x + $.x, y: r.y + w.y, width: $.width, height: Y.row }, $.align, n));
      this.parts.set(i, {
        box: r,
        frame: c,
        clip: d,
        columns: r.columns.map((w) => new ax(s, m, b, w.global, r, w, n)),
        rows: r.rows.map((w) => new rx(s, p, b, w.global, r, w)),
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
    return this.sizes.choose(Ka(t)).key === this.layout.key;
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
        return i ? { x: o.x + i.x, y: o.y + Y.title, width: i.width, height: o.height - Y.title } : void 0;
      case "row":
        return r ? { x: o.x, y: o.y + r.y, width: o.width, height: Y.row } : void 0;
      case "cell":
        return i && r ? { x: o.x + i.x, y: o.y + r.y, width: i.width, height: Y.row } : void 0;
    }
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = t.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: At(ye(s), ox), scale: 1 };
  }
  extentAt(t, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return oc(t, s, s);
  }
  titleWidthOf(t, n) {
    const s = n.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(s, yt.title);
  }
  columnLabelRect(t, n, s, o) {
    const i = s.objects.get(t.id), r = o ? i?.sublabel ?? null : i?.label ?? null;
    if (r === null) return null;
    const a = this.env.measure.width(r, o ? yt.sub : yt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? yt.sub.line : yt.column.line };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const i = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + Y.titlePadX - Yo, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * Yo, height: Y.title - 8 };
    if (s.type === "column") {
      const r = o.columns.find((c) => c.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? At(a, Yo) : this.partRect(t);
    }
    if (s.type === "row") {
      const r = o.box.rows.find((a) => a.global === t);
      return r ? { x: o.box.x, y: o.box.y + r.y, width: this.extentAt(o.box, i).width, height: Y.row } : void 0;
    }
    return this.partRect(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [], r = (c, l) => o.push({ x: c - Cs, y: l - Cs, width: 2 * Cs, height: 2 * Cs });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const h = l.box, d = this.extentAt(h, s), u = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (o.push({ x: h.x + Y.titlePadX - 2, y: h.y + 6, width: f + 4, height: Y.title - 12 }), u?.mark && r(h.x + Y.titlePadX + f + Y.markGap + Y.markSize / 2, h.y + Y.title / 2), u?.badge) {
        const $ = xe(u.badge, this.env.measure);
        o.push({ x: h.x + d.width - Y.badgeInset + 8 - $, y: h.y + Y.title / 2 - 10, width: $, height: 20 });
      }
      const p = h.x, m = h.y, b = p + d.width, g = m + d.height;
      i.push([
        { x: p, y: m },
        { x: b, y: m },
        { x: b, y: g },
        { x: p, y: g },
        { x: p, y: m }
      ]);
      const w = [m + Y.title, m + h.rowsTop, ...h.rows.filter(($) => s.lasting.exists.has($.global)).map(($) => m + $.y + Y.row)];
      for (const $ of w) $ < g && i.push([{ x: p, y: $ }, { x: b, y: $ }]);
      for (const $ of h.columns) s.lasting.exists.has($.global) && i.push([{ x: p + $.x + $.width, y: m + Y.title }, { x: p + $.x + $.width, y: g }]);
      for (const $ of l.columns) {
        if (!s.drawn.has($.id)) continue;
        for (const x of [!1, !0]) {
          const M = this.columnLabelRect($, h, s, x);
          M && o.push(At(M, 2));
        }
        const v = this.columnLabelRect($, h, s, !1);
        if (s.objects.get($.id)?.mark) {
          const x = $.glyphAt(v?.width ?? 0);
          r(x.x, x.y);
        }
      }
      for (const $ of l.rows)
        s.drawn.has($.id) && s.objects.get($.id)?.mark && r(h.x + Y.gutter / 2, h.y + $.box.y + Y.row / 2);
      for (const $ of l.cells) {
        if (!s.drawn.has($.id)) continue;
        const v = s.lasting.tables.get(c)?.values, x = v?.has($.id) ? v.get($.id) : void 0, M = x === void 0 ? 0 : as(x, this.env.measure), O = s.moment.updates.get($.id), S = O?.previous ? go(O.previous.value, this.env.measure) : 0, T = M + (S > 0 ? S + (M > 0 ? Y.oldGap : 0) : 0);
        if (T > 0) {
          const _ = $.align === "right" ? $.alignedX() - T : $.alignedX();
          o.push({ x: _ - 2, y: $.rect.y + $.rect.height / 2 - yt.value.line / 2, width: T + 4, height: yt.value.line });
        }
        s.objects.get($.id)?.mark && r($.rect.x + Ye.inset, $.rect.y + $.rect.height - Ye.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, n) {
    for (const [s, o] of this.parts) {
      const i = o.box, r = oc(i, (c) => t.rows.get(c) ?? 0, (c) => t.columns.get(c) ?? 0);
      o.frame.draw(t.objects.get(s), r.width, r.height, r.shares), C(o.clip, "d", Vt(i.x, i.y, r.width, r.height, Y.radius));
      const a = i.y + r.height - Y.bottom;
      for (const c of o.columns) c.draw(t.objects.get(c.id), a);
      for (const c of o.rows) c.draw(t.objects.get(c.id), r.width);
      for (const c of o.cells) c.draw(t.objects.get(c.id), t.cells.get(c.id));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class hx {
  constructor(t) {
    this.scene = t, this.model = new rr(t), this.machine = new un(this.model.index, t.steps, Ph(this.model));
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
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, n, s, o) {
    return t < 0 ? nc(this.model, this.machine, -1, 0, o, !1) : sx(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return nc(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new lx(this, t);
  }
}
function Mn(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function ux(e) {
  return Mn({ ...e, align: e.align ?? "left" });
}
function dx(e) {
  const { change: t, ...n } = e;
  return Mn({ ...n, align: e.align ?? "left" });
}
function fx(e) {
  const { columns: t, rows: n, ...s } = e;
  return { ...Mn({ ...s }), columns: t.map(ux), rows: n.map((o) => Mn({ ...o, cells: { ...o.cells } })) };
}
function px(e) {
  const { addColumn: t, insert: n, cells: s, ...o } = e, i = Mn({ ...o });
  if (n) {
    const { change: r, ...a } = n;
    i.insert = Mn({ ...a, cells: { ...a.cells } });
  }
  return s && (i.cells = { ...s }), t && (i.addColumn = dx(t)), i;
}
function mx(e) {
  const { apply: t, ...n } = e, s = Mn({ ...n });
  return t && (s.apply = t.map(px)), s;
}
function gx(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(fx),
    steps: e.steps.map(mx)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const bx = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(yt.title.size)}px; font-weight: ${String(yt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(yt.column.size)}px; font-weight: ${String(yt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(yt.sub.size)}px; font-weight: ${String(yt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(yt.value.size)}px; font-weight: ${String(yt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, vx = Oo({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: q0,
  css: bx,
  normalise: gx,
  check: (e, t, n) => {
    ex(e, t, n);
  },
  size: (e) => C0(e),
  engine: (e) => new hx(e)
}), yx = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Ey,
  pipeline: v0,
  sequence: Sw,
  table: vx
}, Symbol.toStringTag, { value: "Module" })), wo = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function ic(e) {
  const t = wo.indexOf(e);
  return t < 0 ? wo.length : t;
}
const bs = new Map(
  Object.values(yx).sort((e, t) => ic(e.name) - ic(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), On = "http://www.w3.org/2000/svg";
class wx {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Ii();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(t) {
    const n = this.scene.steps[t];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Et.short } }] : [];
  }
  base(t) {
    const n = { kind: "all" };
    return { common: { titles: t, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: fe(this.scene.title, this.scene.title, 1) };
  }
  frame(t, n, s, o) {
    if (t < 0) return this.base([]);
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = wn(n, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const c = this.scene.steps[t]?.title, l = ne(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && i.push({ key: `title:${String(t)}`, step: t, text: c, opacity: l }), this.base(i);
  }
  leaving(t, n, s) {
    const o = this.scene.steps[t]?.title, i = wn(n, s);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new xx(this.scene, t);
  }
}
const Tn = { x: 0, y: 0, width: 420, height: 160 };
class xx {
  element;
  world;
  content;
  constructor(t, n) {
    const s = n.document;
    this.element = s.createElementNS(On, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(On, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(On, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(On, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Tn.width)), o.setAttribute("height", String(Tn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = s.createElementNS(On, "text");
    i.setAttribute("x", String(Tn.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = s.createElementNS(On, "text");
    r.setAttribute("x", String(Tn.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
  }
  bounds() {
    return { rect: { ...Tn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Tn }], lines: [] };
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
const kx = { drawn: bs, named: wo };
function Ih(e) {
  return Kg(e, kx);
}
function $x(e) {
  const t = bs.get(e.template);
  return t ? t.engine(e) : new wx(e);
}
function hr(e) {
  return new Jg(e, $x);
}
function Ch(e) {
  const t = Ih(e);
  if (!t.ok) throw new Pi(t.issues, t.warnings);
  return hr(t.value);
}
function b1(e) {
  const t = Ch(e);
  return t.flat.map((n) => t.stepInfo(n.index));
}
const Mx = `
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
  font-family: ${mi};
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
.rv-root text { font-family: ${mi}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Al}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${I.frameTitle.size}px; font-weight: ${I.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${I.stubName.size}px; font-weight: ${I.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${I.label.size}px; font-weight: ${I.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${I.sublabel.size}px; font-weight: ${I.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${I.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${I.groupLabel.size}px; font-weight: ${I.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${I.edgeLabel.size}px; font-weight: ${I.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${I.badge.size}px; font-weight: ${I.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${I.title.size}px; font-weight: ${I.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${I.callout.size}px; font-weight: ${I.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function Sx(e) {
  return Mx.replace(/PREFIX/g, e);
}
const jh = {
  maxScale: lt.maxScale,
  pad: lt.pad
};
function Lh(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function cs(e, t) {
  const n = e.rect, s = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = s / Math.max(1, n.width), r = o / Math.max(1, n.height), a = jh.maxScale / Math.max(1e-6, e.scale), c = Math.max(1e-4, Math.min(i, r, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Nh(e, t, n, s) {
  if (n <= 0) return e;
  if (n >= 1) return t;
  const o = Lh(s), i = Math.exp(Math.log(e.zoom) * (1 - n) + Math.log(t.zoom) * n), r = t.zoom / e.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * n, cy: e.cy + (t.cy - e.cy) * n, zoom: i };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - r), c = o.y + t.zoom * (e.cy - t.cy) / (1 - r), l = (a - o.x) / e.zoom + e.cx, h = (c - o.y) / e.zoom + e.cy;
  return { cx: l - (a - o.x) / i, cy: h - (c - o.y) / i, zoom: i };
}
function Cn(e, t) {
  const n = Lh(t);
  return { x: n.x - e.cx * e.zoom, y: n.y - e.cy * e.zoom, scale: e.zoom };
}
function mn(e, t, n, s) {
  const o = Cn(e, t);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Ct = {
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
class _x {
  constructor(t, n, s) {
    this.doc = t, this.measure = s, this.root = z(t, "g", { class: "rv-hud" }, n), this.noteLayer = z(t, "g", {}, this.root), this.titleLayer = z(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, n) {
    const s = /* @__PURE__ */ new Set(), o = Ql(n);
    for (const i of t) {
      s.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = z(this.doc, "g", {}, this.titleLayer), c = z(this.doc, "rect", { class: "rv-title-rule", x: $t.titleX, y: $t.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: c, text: new Qt(this.doc, a, "rv-title-text", I.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: $t.titleX + 13, y: $t.titleY, anchor: "start", width: o, line: I.title.line }), C(r.rule, "height", Math.max(1, r.text.lineCount()) * I.title.line - 4), V(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      s.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, n = $t.noteMax) {
    const s = te(t, I.callout, n, this.measure);
    let o = 0;
    for (const i of s) o = Math.max(o, this.measure.width(i, I.callout));
    return { width: Math.ceil(o) + 2 * $t.notePadX, height: s.length * I.callout.line + 2 * $t.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, n, s, o, i, r = []) {
    const a = Ct.bigShare * i.width * i.height, c = r.filter((h) => h.width * h.height <= a);
    let l = null;
    return [$t.noteMax, ...Ct.narrower.filter((h) => h < $t.noteMax)].forEach((h, d) => {
      if (l && l.score < Ct.cover) return;
      const u = this.placeWrapped(t, h, n, s, o, i, c), f = u.score + d * Ct.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: u.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: $t.noteMax };
  }
  placeWrapped(t, n, s, o, i, r, a) {
    const c = this.noteSize(t, n), l = c.width, h = c.height, d = s.x + s.width / 2, u = s.y + s.height / 2, f = (M) => Math.max(r.x, Math.min(r.x + r.width - l, M)), p = (M) => Math.max(r.y, Math.min(r.y + r.height - h, M)), m = [];
    for (const M of Ct.rings) {
      const O = $t.noteGap + M;
      for (const S of Ct.angles) {
        const T = Math.cos(S * Math.PI / 180), _ = -Math.sin(S * Math.PI / 180), A = Math.min(
          Math.abs(T) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(T) : 1 / 0,
          Math.abs(_) > 1e-6 ? (s.height / 2 + O + h / 2) / Math.abs(_) : 1 / 0
        );
        m.push([f(d + T * A - l / 2), p(u + _ * A - h / 2)]);
      }
    }
    const b = Math.min(Ct.grid, Math.max(Ct.gridMin, Math.round(Math.min(r.width, r.height) / Ct.gridCells)));
    for (let M = r.y; M <= r.y + r.height - h; M += b)
      for (let O = r.x; O <= r.x + r.width - l; O += b) m.push([O, M]);
    const g = (M) => En(M, s) >= 0.5 * Math.min(M.width * M.height, s.width * s.height), w = o.rects.filter((M) => !g(M)), $ = [];
    for (const M of o.lines)
      for (let O = 0; O + 1 < M.length; O++) {
        const S = M[O], T = M[O + 1];
        $.push([S.x, S.y, T.x, T.y]);
      }
    let v = m[0] ?? [d, u], x = 1 / 0;
    return m.forEach(([M, O], S) => {
      const T = { x: M, y: O, width: l, height: h }, _ = Math.max(M, Math.min(d, M + l)), A = Math.max(O, Math.min(u, O + h)), P = Math.max(s.x, Math.min(_, s.x + s.width)), G = Math.max(s.y, Math.min(A, s.y + s.height));
      let N = S * Ct.order + Math.hypot(_ - P, A - G) * Ct.length;
      En(T, s) > 0 && (N += Ct.forbid);
      for (const et of a) (En(T, et) > 0 || En(et, s) === 0 && qn(_, A, P, G, et)) && (N += Ct.forbid);
      for (const et of i) {
        if (N >= x) return;
        En(T, et.bubble) > 0 && (N += Ct.forbid), qn(_, A, P, G, et.bubble) && (N += Ct.forbid);
        const [rt, st, dt, q] = et.leader;
        qn(rt, st, dt, q, T) && (N += Ct.forbid);
      }
      let ct = 0, it = 0;
      for (const et of w) {
        if (N >= x) return;
        const rt = En(T, et);
        rt > 0 && (ct += rt, it++), qn(_, A, P, G, et) && (N += Ct.leaderText);
      }
      ct > 0 && (N += Ct.cover + it * Ct.object + ct * Ct.area);
      for (const [et, rt, st, dt] of $) {
        if (N >= x) return;
        qn(et, rt, st, dt, T) && (N += Ct.line);
      }
      N < x && (x = N, v = [M, O]);
    }), { score: x, placement: { dx: v[0] - d, dy: v[1] - u, width: l, height: h, wrap: n } };
  }
  leader(t, n) {
    const s = t.x + t.width / 2, o = t.y + t.height / 2, i = s + n.dx, r = o + n.dy, a = Math.max(i, Math.min(s, i + n.width)), c = Math.max(r, Math.min(o, r + n.height)), l = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(c, t.y + t.height));
    return [a, c, l, h];
  }
  drawNote(t, n, s) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = z(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [w, $] of this.notes) rc(w, t.key) > 0 && (p === null || rc(w, this.keyOf(p)) < 0) && (p = $.root);
      this.noteLayer.insertBefore(f, p);
      const m = z(this.doc, "line", { class: "rv-note-leader" }, f), b = z(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), g = z(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: g, leader: m, dot: b, text: new Qt(this.doc, f, "rv-note-text", I.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = n.x + n.width / 2, r = n.y + n.height / 2, a = i + s.dx, c = r + s.dy;
    C(o.box, "x", a), C(o.box, "y", c), C(o.box, "width", s.width), C(o.box, "height", s.height), o.text.set(t.text, { x: a + $t.notePadX, y: c + $t.notePadY, anchor: "start", width: s.wrap + 1, line: I.callout.line });
    const l = Math.max(a, Math.min(i, a + s.width)), h = Math.max(c, Math.min(r, c + s.height)), d = Math.max(n.x, Math.min(l, n.x + n.width)), u = Math.max(n.y, Math.min(h, n.y + n.height));
    return C(o.leader, "x1", l), C(o.leader, "y1", h), C(o.leader, "x2", d), C(o.leader, "y2", u), C(o.dot, "cx", d), C(o.dot, "cy", u), V(o.root, t.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function rc(e, t) {
  const n = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const i = n[o], r = s[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
  }
  return 0;
}
const Bt = {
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
}, Ex = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(Bt.pointWidth)}; }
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
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(I.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(I.callout.size)}px; font-weight: ${String(I.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(I.callout.size)}px; font-weight: ${String(I.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, zx = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function Ln(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function ac(e, t) {
  if (e.form !== "line") return Ln(e.rect, t);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of e.points) r(t(a));
  for (const a of e.areas) {
    const c = Ln(a, t);
    r(c), r({ x: c.x + c.width, y: c.y + c.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, i - s) };
}
function cc(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function Ox(e) {
  return e.map((t, n) => `${n === 0 ? "M" : "L"}${k(t.x)} ${k(t.y)}`).join("");
}
function Tx(e, t) {
  const n = Math.min(t, e.width / 3, e.height / 3), s = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  return [
    `M${k(s)} ${k(o + n)}V${k(o)}H${k(s + n)}`,
    `M${k(i - n)} ${k(o)}H${k(i)}V${k(o + n)}`,
    `M${k(i)} ${k(r - n)}V${k(r)}H${k(i - n)}`,
    `M${k(s + n)} ${k(r)}H${k(s)}V${k(r - n)}`
  ].join("");
}
function lc(e, t, n) {
  const s = t.x - e.x, o = t.y - e.y, i = Math.hypot(s, o) || 1, r = -o / i, a = s / i;
  return `M${k(e.x + r * n)} ${k(e.y + a * n)}L${k(e.x - r * n)} ${k(e.y - a * n)}`;
}
function Rx(e) {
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
class hc {
  constructor(t, n) {
    this.doc = t, this.root = z(t, "g", { class: "rv-signs" }, n), this.backRoot = z(t, "g", { class: "rv-back" }, this.root), z(this.doc, "circle", { class: "rv-back-box", r: Bt.back.radius }, this.backRoot), z(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), V(this.backRoot, 0);
  }
  doc;
  root;
  views = [];
  backRoot;
  view(t) {
    let n = this.views[t];
    if (!n) {
      const s = z(this.doc, "g", { class: "rv-sign" }, this.root);
      n = {
        root: s,
        point: z(this.doc, "path", {}, s),
        focus: z(this.doc, "path", {}, s),
        hover: z(this.doc, "path", {}, s),
        select: z(this.doc, "path", {}, s),
        bracket: z(this.doc, "path", {}, s),
        pointer: z(this.doc, "path", { class: "rv-sign-pointer", d: zx }, s)
      }, this.views[t] = n, this.root.insertBefore(n.root, this.backRoot);
    }
    return n;
  }
  draw(t, n) {
    let s = 0;
    for (const o of t)
      o.opacity <= 0 || !(o.selected || o.hovered || o.focused || o.pointed) || o.shapes.forEach((i, r) => {
        const a = this.view(s++);
        V(a.root, o.opacity), this.drawShape(a, i, o, n, r === 0);
      });
    for (let o = s; o < this.views.length; o++) {
      const i = this.views[o];
      i && V(i.root, 0);
    }
  }
  drawShape(t, n, s, o, i) {
    const r = (g, w, $, v) => {
      V(g, w ? 1 : 0), w && (C(g, "class", $), C(g, "d", v));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      const g = n.points.map(o), w = Ox(g);
      r(t.point, s.pointed, "rv-sign-line rv-sign-point", w), r(t.focus, s.focused, "rv-sign-line rv-sign-focus", w), r(t.hover, a, "rv-sign-line rv-sign-hover", w), r(t.select, s.selected, "rv-sign-line rv-sign-select", w);
      const $ = g[0], v = g[g.length - 1], x = $ && v && g.length > 1 ? `${lc($, g[1], Bt.lineBracket)}${lc(v, g[g.length - 2], Bt.lineBracket)}` : "";
      r(t.bracket, s.selected && x !== "", "rv-sign-ends", x);
      const M = Rx(g), O = { x: M.at.x + M.normal.x * 4, y: M.at.y + M.normal.y * 4 }, S = Math.atan2(M.normal.y, M.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, s.pointed && i, O, S);
      return;
    }
    const c = n.form === "inset", l = Ln(n.rect, o), h = l.width / Math.max(1e-6, n.rect.width), d = n.form === "body" ? n.radius * h : 2, u = (g) => {
      const w = cc(l, g);
      return Vt(w.x, w.y, w.width, w.height, Math.max(0, d + g));
    }, f = c ? Bt.inset : { select: Bt.select, focus: Bt.focus, point: Bt.point }, p = c ? -1 : 1;
    r(t.point, s.pointed, "rv-sign-point", u(p * f.point)), r(t.focus, s.focused, "rv-sign-focus", u(p * f.focus)), r(t.hover, a, "rv-sign-hover", u(p * f.select)), r(t.select, s.selected, "rv-sign-select", u(p * f.select)), r(t.bracket, s.selected, "rv-sign-bracket", Tx(cc(l, p * f.select), Bt.bracket));
    const m = c ? Bt.pointerGap : Bt.point + Bt.pointWidth / 2 + 1, b = { x: l.x - m * 0.72, y: l.y - m * 0.72 };
    this.pointer(t, s.pointed && i, b, 180);
  }
  pointer(t, n, s, o) {
    V(t.pointer, n ? 1 : 0), n && C(t.pointer, "transform", `${Jt(s.x, s.y)} rotate(${k(o)})`);
  }
  drawBack(t, n) {
    V(this.backRoot, t ? 1 : 0), t && (C(this.backRoot, "transform", Jt(t.x, t.y)), C(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - Bt.back.radius - Bt.back.gap, y: t.y };
  }
}
class Ax {
  rect;
  constructor(t, n) {
    this.rect = z(t, "rect", { class: "rv-marquee" }, n), V(this.rect, 0);
  }
  draw(t) {
    V(this.rect, t ? 1 : 0), t && (C(this.rect, "x", t.x), C(this.rect, "y", t.y), C(this.rect, "width", t.width), C(this.rect, "height", t.height));
  }
}
class uc {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, n, s, o) {
    this.root = z(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = z(t, "line", { class: "rv-point-leader" }, this.root), this.box = z(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Qt(t, this.root, "rv-tip-title", { ...I.callout, weight: 600 }, s) : null, this.body = new Qt(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", I.callout, s), V(this.root, 0);
  }
  layout(t, n) {
    return { x: t + $t.notePadX, y: n + $t.notePadY, anchor: "start", width: $t.noteMax + 1, line: I.callout.line };
  }
  measureText(t, n) {
    const s = `${t ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * $t.notePadX, height: i * I.callout.line + 2 * $t.notePadY }, this.size;
  }
  place(t, n, s) {
    const o = Bt.tip.gap, r = t.y - o - n.height >= s.y ? t.y - o - n.height : Math.min(s.y + s.height - n.height, t.y + t.height + o);
    return { x: Math.max(s.x, Math.min(s.x + s.width - n.width, t.x + t.width / 2 - n.width / 2)), y: Math.max(s.y, r) };
  }
  draw(t, n, s, o = null) {
    if (V(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const i = this.measureText(t, n);
    C(this.box, "x", s.x), C(this.box, "y", s.y), C(this.box, "width", i.width), C(this.box, "height", i.height), V(this.leader, o ? 1 : 0), o && (C(this.leader, "x1", o[0]), C(this.leader, "y1", o[1]), C(this.leader, "x2", o[2]), C(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + $t.notePadY + r * I.callout.line });
  }
}
const fn = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class Px {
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
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > fn.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, t.preventDefault();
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
    return this.recent = null, !o || n === null || s === null || t - o.time > fn.double ? null : Math.hypot(n - o.x, s - o.y) <= fn.near ? o : null;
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
    const n = this.local(t), s = t.deltaMode === 1 ? fn.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * s;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > fn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (t.ctrlKey ? fn.pinchRate : fn.wheelRate)));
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
function Ix(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function Ri(e, t, n, s) {
  const o = t.drill, i = s !== void 0 && o ? s : o?.open(n.step) ?? null, r = s !== void 0 && o ? o.drawn(n.step, s) : t.state(n.step).drawn;
  return { scene: e, source: t, ...n, drawn: r, openPath: Ix(t, i), picture: t.picture?.() ?? e.template };
}
function Zh(e, t) {
  const n = e.items.find((s) => s.id === t);
  return n ? { id: t, label: n.label, type: n.type, text: e.text, payload: e } : null;
}
function dc(e, t) {
  if (!e.drawn.has(t)) return null;
  const n = Gh(e, [t]);
  return n ? Zh(n, t) : null;
}
function Dh(e, t, n) {
  const s = e.drill;
  if (!s) return;
  const o = s.holders(n), i = o[o.length - 1] ?? null;
  return s.drawn(t, i).has(n) ? i : void 0;
}
function Cx(e, t, n, s) {
  const o = Ri(e, t, n);
  if (o.drawn.has(s)) return dc(o, s);
  const i = Dh(t, n.step, s);
  return i === void 0 ? null : dc(Ri(e, t, n, i), s);
}
function jx(e, t) {
  for (let n = t; n >= 0; n--) {
    const s = e.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function Fh(e, t) {
  const n = new Set(e), s = t.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function Lx(e, t, n) {
  if (t.length === 0) return null;
  const s = new Set(e), o = t.filter((i) => !s.has(i));
  return Fh(o.length > 0 ? o : t, n)[0] ?? null;
}
function Nx(e, t) {
  if (e.length !== t.length) return !1;
  const n = new Set(e);
  return t.every((s) => n.has(s));
}
function Wh(e, t) {
  const n = e.source;
  return { step: e.step, state: n.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (s) => n.label(s, n.state(e.step, s)) };
}
function Zx(e, t) {
  const n = Wh(e, t), s = e.source.facts(t, n), o = n.state.objects.get(t);
  if (!s || !o) return;
  const i = { id: t, type: s.type };
  s.kind !== void 0 && (i.kind = s.kind), i.label = n.label(t), o.sublabel !== null && (i.sublabel = o.sublabel), s.note !== void 0 && (i.note = s.note), s.ref && s.ref.length > 0 && (i.ref = s.ref.map((r) => ({ ...r }))), s.data && Object.keys(s.data).length > 0 && (i.data = { ...s.data });
  for (const [r, a] of Object.entries(s.extra ?? {})) i[r] = a;
  return i.state = {
    status: o.status,
    badge: o.badge,
    mark: o.mark,
    emphasis: n.state.emphasis.get(t) ?? "normal",
    packets: (s.packets ?? []).map((r) => ({ ...r })),
    callouts: n.state.callouts.filter((r) => r.at === t).map((r) => r.text)
  }, i.relations = s.relations.map((r) => ({ ...r })), { item: i, facts: s };
}
function Gh(e, t) {
  if (t.length === 0) return null;
  const n = Fh(t, e.source.order(e.drawn)).flatMap((i) => {
    const r = Zx(e, i);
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
    part: e.step >= 0 ? jx(e.scene, e.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...e.openPath],
    items: n.map((i) => i.item),
    text: ""
  };
  return o.text = qx(o, n.map((i) => i.facts), e), o;
}
const Dx = {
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
function Fx(e) {
  const t = Dx[e];
  if (t) return t;
  const n = e.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function js(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function Wx(e) {
  return e === null ? "null" : typeof e == "number" ? xl(e) : String(e);
}
function Gx(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function Hx(e) {
  return e.label !== null ? `packet ${R(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function Bx(e, t) {
  const n = [`${t.noun} ${R(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && n.push(R(e.sublabel)), n.push(...t.where ?? []), n.join(", ");
}
function Ux(e) {
  const t = [], n = e.state;
  return n.status !== "idle" && t.push(`Status: ${n.status}.`), n.badge !== null && t.push(`Badge: ${R(n.badge)}.`), n.mark !== null && t.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && t.push("In focus."), n.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function Vx(e, t, n) {
  const s = [[`${String(n)}. ${js(Bx(e, t))}`, ...Ux(e)].join(" ")], o = (a) => s.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${js(e.note)}`), e.ref && o(`Code: ${e.ref.map(Gx).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, c]) => `${a} = ${Wx(c)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(js(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (i.has(a.role)) continue;
    const c = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], c]);
  }
  for (const [a, c] of r) o(`${Fx(a)}: ${c.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(Hx).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${R(a)}.`);
  for (const a of t.after ?? []) o(js(a));
  return s;
}
function qx(e, t, n) {
  const s = (r) => n.source.label(r, n.source.state(n.step, r)), o = [`in the picture ${R(e.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${R(e.part)}`));
  const i = [`The viewer selected ${ui(e.items.length, "object")} ${o.join(", ")}.`];
  return e.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${e.openPath.map((r) => R(s(r))).join(" › ")}.`), e.stepTitle !== null && i.push(`Title at this step: ${R(e.stepTitle)}.`), e.items.forEach((r, a) => {
    const c = t[a];
    c && i.push(...Vx(r, c, a + 1));
  }), e.say !== null && i.push(`Narration at this step: ${R(e.say)}`), i.join(`
`);
}
function Xx(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const fc = 400, pc = 400, Yx = 0.5, mc = 80;
function Kx(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function Jx(e, t, n, s) {
  const o = Cn(e, t);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function Qx(e, t) {
  let n = 1 / 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], i = t[s], r = i.x - o.x, a = i.y - o.y, c = r * r + a * a, l = c > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * r + (e.y - o.y) * a) / c)) : 0;
    n = Math.min(n, Math.hypot(e.x - (o.x + r * l), e.y - (o.y + a * l)));
  }
  return n;
}
function gc(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function t1(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class e1 {
  constructor(t, n, s, o, i, r, a, c, l, h) {
    this.program = t, this.step = n, this.now = s, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = c, this.marquee = new Ax(a, l), this.noteTip = new uc(a, l, h, "note"), this.pointTip = new uc(a, l, h, "point");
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
    const t = this.step();
    return { entry: this.program.sceneOf(t), local: t >= 0 ? this.program.at(t).step : -1 };
  }
  source() {
    return this.where().entry.engine.selection;
  }
  scope(t = this.open) {
    const { entry: n, local: s } = this.where(), o = n.engine.selection;
    return o ? Ri(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? Gh(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  sync() {
    const t = this.payload(), n = Xx(t);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(t));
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
    this.pointing = null, this.pointOpened = null, this.open = void 0, this.openMove = null, this.move = null, this.marqueeRect = null;
  }
  afterStep(t) {
    t && (this.selection = [], this.hover = null, this.focus = null), this.prune(), this.sync();
  }
  relayout() {
    this.move?.to.kind === "view" && (this.move = null), this.pointPlace = null, this.last && (this.last.shapes = null);
  }
  returnToStep() {
    const t = this.now();
    this.pointing = null, this.pointOpened = null, this.open !== void 0 && (this.openMove = { from: this.effectiveOpen(), start: t }, this.open = void 0, this.prune(), this.sync()), this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  setOpen(t, n) {
    const s = this.effectiveOpen();
    this.open = t, s !== t && (this.openMove = { from: s, start: this.now() }), this.prune(), this.sync(), this.moveCamera(n);
  }
  moveCamera(t) {
    const n = this.last?.camera ?? null;
    if (!n) {
      this.move = t.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: t, start: this.now(), duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: n, to: t, start: this.now(), duration: this.motion() === "reduced" ? 0 : fc }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const t = this.effectiveOpen();
    let n = 1, s = t;
    return this.openMove && (n = this.motion() === "reduced" ? 1 : Math.min(1, (this.now() - this.openMove.start) / fc), s = this.openMove.from, n >= 1 && (this.openMove = null)), { from: s, to: t, p: n };
  }
  frame(t, n, s, o, i) {
    const r = this.opening(), a = t.engine.selection?.drill;
    return r && a ? a.frame(n, s, o, i, r) : t.engine.frame(n, s, o, i);
  }
  camera(t, n, s, o) {
    const i = this.move;
    if (!i) return t;
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? cs(n.bounds(i.to.region, s), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : Nh(i.from, r, be(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < pc + 20;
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
    return t ? (n) => mn(t.camera, t.viewport, n.x, n.y) : null;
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
      const i = Ln(o.rect, n), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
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
    return s ? hc.backCentre(n(s)) : null;
  }
  hit(t, n) {
    const s = this.backCentre();
    if (s && Math.hypot(t - s.x, n - s.y) <= Bt.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: n }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const c = r[a];
      if (c.form === "line") {
        if (Qx(i, c.points.map(o)) <= Bt.hit.line || c.areas.some((d) => gc(i, Ln(d, o)))) return { kind: "object", id: c.id };
        continue;
      }
      const l = Ln(c.rect, o), h = c.form === "body" ? Bt.hit.body : 0;
      if (gc(i, { x: l.x - h, y: l.y - h, width: l.width + 2 * h, height: l.height + 2 * h })) return { kind: "object", id: c.id };
    }
    return null;
  }
  enclosed(t) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) s.set(r.id, (s.get(r.id) ?? !0) && t1(t, ac(r, n)));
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
    return [...this.selection];
  }
  finish(t, n) {
    this.hooks.emitInteract(n);
    const s = this.selection;
    if (Nx(t, s) || s.length === 0 || !this.onSelect) return;
    const o = this.payload(), i = Lx(t, s, this.tabOrder()), r = o && i !== null ? Zh(o, i) : null;
    if (r)
      try {
        this.onSelect(r);
      } catch (a) {
        this.hooks.emitError(a instanceof Error ? a : new Error(String(a)));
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
    this.pointOpened = null, this.setOpen(t, { kind: "region", region: { kind: "open", id: t } });
  }
  goBack() {
    const t = this.effectiveOpen(), n = this.source()?.drill;
    if (t === null || !n) return !1;
    const s = n.holders(t), o = s[s.length - 1] ?? null;
    return this.pointOpened = null, this.setOpen(o, o !== null ? { kind: "region", region: { kind: "open", id: o } } : { kind: "step" }), !0;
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
    return { min: cs(n, t.viewport).zoom * Yx, max: lt.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const n = this.limits();
    let s = t;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, t.zoom)), i = n.rect, r = Math.max(0, n.viewport.width / 2 - mc) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - mc) / o, c = (l, h, d) => Math.max(h, Math.min(d, l));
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
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * s)) : o.zoom * s, c = Jx(o, i.viewport, t, n), l = Kx(i.viewport);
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
        const l = Dh(this.source(), r, c);
        if (l == null || !a.every((d) => s.holders(c).includes(d))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const h = this.pointOpened;
        this.setOpen(l, { kind: "step" }), this.pointOpened = h, o = this.drawnIds();
        break;
      }
    }
    const i = this.resolve(t, o);
    return this.pointPlace = null, this.pointing = i.applied.length > 0 ? { ids: i.applied, text: typeof n.text == "string" && n.text !== "" ? n.text : null } : null, n.zoom === !0 && i.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: i.applied } }), this.hooks.invalidate(), i;
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    if (this.pointOpened = null, t) {
      const n = this.effectiveOpen();
      this.open = t.before, n !== this.effectiveOpen() && (this.openMove = { from: n, start: this.now() }), this.prune(), this.sync();
    }
    this.moveCamera({ kind: "step" });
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
    const s = Wh(n, t), o = n.source.facts(t, s);
    return o?.note !== void 0 ? { title: s.label(t), text: o.note } : null;
  }
  draw(t, n, s, o, i) {
    this.last = { view: t, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new hc(this.doc, this.signParent), this.signsView = t);
    const r = (N) => mn(s, o, N.x, N.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const c = this.focusShown ? this.focus : null;
    c !== null && a.add(c);
    const l = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const N of this.shapes()) a.has(N.id) && l.set(N.id, [...l.get(N.id) ?? [], N]);
    const h = n.frame?.objects, d = [...l].map(([N, ct]) => ({
      shapes: ct,
      selected: this.selection.includes(N),
      hovered: this.hover?.id === N,
      focused: c === N,
      pointed: this.pointing?.ids.includes(N) === !0,
      opacity: h?.get(N)?.visible ?? 1
    }));
    this.signs?.draw(d, r), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const u = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (N) => {
      const ct = l.get(N);
      if (!ct || ct.length === 0) return null;
      const it = ct.map((st) => ac(st, r)), et = Math.min(...it.map((st) => st.x)), rt = Math.min(...it.map((st) => st.y));
      return { x: et, y: rt, width: Math.max(...it.map((st) => st.x + st.width)) - et, height: Math.max(...it.map((st) => st.y + st.height)) - rt };
    }, p = this.hover, m = p && this.now() - p.since >= pc ? this.noteOf(p.id) : null, b = p && m ? f(p.id) : null;
    this.noteTip.draw(m?.title ?? null, b ? m?.text ?? null : null, b && m ? this.noteTip.place(b, this.noteTip.measureText(m.title, m.text), u) : null);
    const g = this.pointing?.ids[0], w = this.pointing?.text ?? null, $ = g !== void 0 && w !== null ? f(g) : null;
    if (!$ || w === null || g === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [g, w, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && i) && (this.pointPlace = { key: v, place: this.hooks.placeNote(w, $, t, n.step, s, o) });
    const x = this.pointPlace.place, M = $.x + $.width / 2, O = $.y + $.height / 2, S = M + x.dx, T = O + x.dy, _ = Math.max(S, Math.min(M, S + x.width)), A = Math.max(T, Math.min(O, T + x.height)), P = Math.max($.x, Math.min(_, $.x + $.width)), G = Math.max($.y, Math.min(A, $.y + $.height));
    this.pointTip.draw(null, w, { x: S, y: T }, [_, A, P, G]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Hh(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (n) => t ? t.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      t ? t.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Kb(e),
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
const n1 = ["light", "dark", "auto"], s1 = ["full", "reduced", "auto"], bc = ["step", "error", "select", "interact"], vc = xc([]);
let o1 = 0;
const i1 = 16 / 9;
class Co {
  constructor(t, n, s, o, i) {
    this.host = t, this.program = i ?? Ch(s);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = yc(o.theme ?? "auto"), this.motionSetting = wc(o.motion ?? "auto"), this.current = r, this.ready = new Promise((u) => {
      this.resolveReady = u;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++o1)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Sx(this.prefix), Ex, ...[...bs.values()].map((u) => u.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(Il, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = z(a, "g", { class: "rv-stage" }, this.svg), this.hud = new _x(a, this.svg, t.measure);
    const l = z(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(l, this.hud.root.firstChild);
    const h = z(a, "g", { class: "rv-viewer-hud" }, this.hud.root), d = o.interactive ?? !0;
    this.viewer = new e1(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (u, f, p, m, b, g) => this.placeNote(u, f, p, m, b, g),
        emitSelect: (u) => this.emit("select", u),
        emitInteract: (u) => this.emit("interact", { kind: u }),
        emitError: (u) => this.emit("error", u),
        invalidate: () => this.invalidate()
      },
      d,
      a,
      l,
      h,
      t.measure
    ), this.input = d ? new Px(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const u of this.program.scenes) this.createView(u);
    n.appendChild(this.root), this.enterStep(r, !1), this.cleanups.push(t.observeSize(n, (u, f) => this.resize(u, f)));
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
  timeline = vc;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : i1;
  }
  createView(t) {
    const n = this.root.ownerDocument, s = this.views.get(t.index), o = t.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
    C(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(t.index, { view: o, scene: t, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : vc, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = yc(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = wc(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(Ko(t));
  }
  clearSelection() {
    this.guard(), this.viewer.select([]);
  }
  getSelection() {
    return this.guard(), this.viewer.payload();
  }
  point(t, n = {}) {
    if (this.guard(), typeof n != "object" || n === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(Ko(t), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : Ko(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, n) {
    if (this.guard(), !bc.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${bc.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, tu(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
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
    return n === void 0 && (n = ms(t.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(t.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: jh.pad };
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
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(n, o, this.t, this.timeline, this.motion), r = this.viewport(n), a = this.cameraFor(s.view, i, o, r), c = { step: o, frame: i }, l = this.viewer.camera(a.view, s.view, c, r), h = this.viewer.steering(), d = h ? 1 : i.common.camera.fade, u = this.timeline.byId.get("scene"), f = t > 0 && u !== void 0 && this.t < u.start + u.duration, p = f ? ne(u, this.t) : 1, m = [...i.common.titles], b = [], g = f ? this.program.sceneOf(t - 1) : null;
    for (const [x, M] of this.views)
      x !== n.index && x !== g?.index && C(M.view.element, "visibility", "hidden");
    if (g && g.index !== n.index) {
      const x = this.views.get(g.index);
      if (x) {
        const M = this.program.at(t - 1).step, O = g.engine.leaving(M, this.t, this.motion), S = this.viewport(g), T = cs(x.view.bounds(O.common.camera.to, { step: M, frame: O }), S);
        this.place(x, T, 1, S), C(x.view.element, "visibility", null), V(x.view.element, 1 - p), x.view.draw(O, { zoom: T.zoom, fromZoom: T.zoom, toZoom: T.zoom, p: 1 }), m.push(...O.common.titles.map((_) => ({ ..._, opacity: _.opacity * (1 - p) })));
        for (const _ of O.common.callouts) b.push({ frame: { ..._, opacity: _.opacity * (1 - p) }, placed: x, at: { step: M, frame: O }, camera: T, target: T, viewport: S });
      }
    }
    const w = i.common.camera.p, $ = !h && this.running && !f && i.common.camera.fade >= 1 && w > 0 && w < 1, v = h ? l : $ ? a.from : a.view;
    this.place(s, v, d, r), this.composite($ ? { from: a.from, view: a.view, viewport: r } : null), C(s.view.element, "visibility", null), V(s.view.element, p), s.view.draw(i, h ? { zoom: l.zoom, fromZoom: l.zoom, toZoom: l.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: w }), this.crossFade(s, a.from, d, r), this.hud.drawTitles(m, this.width);
    for (const x of i.common.callouts) {
      const M = x.step === o ? a.to : a.from;
      b.push({ frame: x, placed: s, at: c, camera: l, target: M, viewport: r });
    }
    return this.drawNotes(b), this.viewer.draw(s.view, c, l, r, h ? !this.viewer.busy() : w >= 1), i.loops === !0;
  }
  cameraFor(t, n, s, o) {
    const i = n.common.camera, r = cs(t.bounds(i.from, { step: s - 1, frame: n }), o), a = cs(t.bounds(i.to, { step: s, frame: n }), o);
    return { view: Nh(r, a, i.p, o), from: r, to: a };
  }
  place(t, n, s, o) {
    const i = Cn(n, o);
    C(t.view.world, "transform", Jt(i.x, i.y, i.scale)), V(t.view.world, Math.min(1, Math.max(0, s))), s >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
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
      const o = Cn(t.from, t.viewport), i = Cn(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, c = i.y - r * o.y;
      n = `translate(${k(a)}px, ${k(c)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, s = Jt(-a / r, -c / r, 1 / r);
    }
    C(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, n, s, o) {
    if (s >= 1) return;
    const i = t.view.content.cloneNode(!0), r = Cn(n, o), a = z(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Jt(r.x, r.y, r.scale) });
    V(a, 1 - s), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, n, s, o) {
    const i = `${String(t.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, r = this.placements.get(i);
    if (r) return r;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(i, a);
    const c = n >= 0 ? t.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const h = t.view, d = { step: n, frame: null }, u = (w) => {
      const $ = mn(s, o, w.x, w.y);
      return { x: $.x, y: $.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(u),
      lines: f.lines.map((w) => w.map(($) => mn(s, o, $.x, $.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, $t.titleMax + 40), height: $t.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, b = [], g = (c?.focus ?? []).flatMap((w) => {
      const $ = h.anchor(w, d);
      return $ ? [u($)] : [];
    });
    return l.forEach((w, $) => {
      const v = h.anchor(w.at, d);
      if (!v) return;
      const x = u(v), M = this.hud.place(w.text, x, p, b, m, g);
      b.push({ bubble: { x: x.x + x.width / 2 + M.dx, y: x.y + x.height / 2 + M.dy, width: M.width, height: M.height }, leader: this.hud.leader(x, M) }), a.set(`callout:${String(n)}:${String($)}`, M);
    }), a;
  }
  screenObstacles(t, n, s, o, i) {
    const r = t.obstacles(n), a = {
      rects: r.rects.map((c) => {
        const l = mn(s, o, c.x, c.y);
        return { x: l.x, y: l.y, width: c.width * s.zoom, height: c.height * s.zoom };
      }),
      lines: r.lines.map((c) => c.map((l) => mn(s, o, l.x, l.y)))
    };
    return (this.titleInsets.get(i) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, $t.titleMax + 40), height: $t.titleY + 44 }), a;
  }
  placeNote(t, n, s, o, i, r) {
    const a = this.program.sceneOf(this.current).index, c = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, n, this.screenObstacles(s, o, i, r, a), [], c);
  }
  drawNotes(t) {
    const n = /* @__PURE__ */ new Set();
    for (const s of t) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), i = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !i) continue;
      const r = mn(s.camera, s.viewport, i.x, i.y);
      this.hud.drawNote(s.frame, { x: r.x, y: r.y, width: i.width * s.camera.zoom, height: i.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Ko(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function yc(e) {
  if (!n1.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function wc(e) {
  if (!s1.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function r1(e, t) {
  if (!(e instanceof Co)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function a1(e, t, n, s) {
  if (!(e instanceof Co)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, n, s);
}
function c1(e, t, n, s = {}) {
  return new Co(e, t, n, s, hr(n));
}
function l1(e, t, n, s = {}) {
  return new Co(e, t, n, s);
}
function v1(e, t, n = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return l1(Hh(e.ownerDocument), e, t, n);
}
const h1 = 900;
function Jo(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function Qo() {
  return [...bs.keys()];
}
function u1(e) {
  const t = [];
  if (!Jo(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = e.template;
  if (typeof n != "string")
    t.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${wt(Qo())}.` });
  else if (!bs.has(n)) {
    const s = wo.includes(n), o = s ? void 0 : oe(n, Qo());
    t.push({
      path: "template",
      message: s ? `The template ${R(n)} is not drawn by this build of the library.` : `Unknown template ${R(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${wt(Qo())}.`
    });
  }
  if (!Jo(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in e.data && t.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(e))
    p1.has(s) || t.push({ path: nn([s]), message: `A visual has no field ${R(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${R(s)} into "data" if it belongs to the scene, or remove it.` });
  return Jo(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function d1(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const f1 = /* @__PURE__ */ new Set(["template", "steps"]), p1 = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function m1(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), n = t?.[1] ?? "", s = t?.[2] ?? "";
  return f1.has(n) ? e : n === "" ? `data${e}` : `data.${n}${s}`;
}
function ti(e) {
  return e.map((t) => ({ ...t, path: m1(t.path) }));
}
function Bh(e) {
  const t = u1(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const n = Ih(d1(e));
  return n.ok ? { ok: !0, value: n.value, warnings: ti(n.warnings) } : { ok: !1, issues: ti(n.issues), warnings: ti(n.warnings) };
}
function g1(e, t, n, s) {
  const o = Bh(n);
  if (!o.ok) throw new Pi(o.issues, o.warnings);
  const i = s.theme, r = c1(e, t, o.value, { theme: i, step: -1 }), a = s.onSelect;
  typeof a == "function" && r1(r, (l) => a(l));
  const c = s.fullLength === !0 ? null : h1;
  return {
    viz: r,
    goTo(l, h) {
      a1(r, l, h.animate, c);
    },
    destroy() {
      r.destroy();
    }
  };
}
function y1(e, t, n) {
  const s = Bh(e);
  if (!s.ok) throw new Pi(s.issues, s.warnings);
  const o = hr(s.value), i = n ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const c = i >= 0 ? o.at(i).step : -1;
  return Cx(r.scene, a, { index: i, step: c, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function w1(e, t, n) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return g1(Hh(e.ownerDocument), e, t, n);
}
export {
  Pi as VizValidationError,
  v1 as createViz,
  y1 as describeElement,
  b1 as listSteps,
  w1 as mount,
  Ih as validateScene,
  Bh as validateVisual
};
