const bd = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Be(e) {
  let t = "";
  for (const n of e)
    typeof n == "number" ? t += `[${n}]` : bd.test(n) ? t += t === "" ? n : `.${n}` : t += `[${JSON.stringify(n)}]`;
  return t;
}
class Sr {
  errors;
  warnings;
  prefix;
  constructor(t = [], n = [], s = []) {
    this.prefix = t, this.errors = n, this.warnings = s;
  }
  error(t, n, s) {
    this.errors.push(aa([...this.prefix, ...t], n, s));
  }
  warn(t, n, s) {
    this.warnings.push(aa([...this.prefix, ...t], n, s));
  }
  child(t) {
    return new Sr([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function aa(e, t, n) {
  const s = { path: Be(e), message: t };
  return n !== void 0 && (s.hint = n), s;
}
class _r extends Error {
  issues;
  warnings;
  constructor(t, n = []) {
    const s = t[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = n;
  }
}
function yd(e, t) {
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
function It(e, t, n) {
  return e + (t - e) * n;
}
function be(e, t, n) {
  return { from: e, to: t, p: e === t ? 1 : n };
}
const vd = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], wd = ["insert", "update", "delete", "addColumn", "removeColumn"], At = {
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
function Er(e = []) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of vd) t.set(s, n++);
  for (const s of e) t.has(s) || t.set(s, n++);
  for (const s of wd) t.set(s, n);
  return n++, t.set("scene", n), t;
}
const xd = Er();
function Oc(e, t = {}) {
  const n = t.retiming ?? /* @__PURE__ */ new Map(), s = t.motion ?? "full", o = t.kinds ?? xd, i = e.some((y) => y.timing.at === "lead") ? At.lead : 0, r = e.some((y) => y.kind === "appear") ? i + At.main : i, a = /* @__PURE__ */ new Map();
  let l = r, c = r, h = r, u = !0;
  for (const y of e) {
    const w = y.timing;
    switch (w.at) {
      case "lead":
        a.set(y.id, { seed: y, start: 0, duration: At.lead });
        break;
      case "t0":
        a.set(y.id, { seed: y, start: i, duration: w.duration });
        break;
      case "t1":
        a.set(y.id, { seed: y, start: r, duration: w.duration });
        break;
      case "mover":
        a.set(y.id, { seed: y, start: r, duration: w.segments.reduce((M, O) => M + O.duration, 0) });
        break;
      case "message":
        a.set(y.id, { seed: y, start: l, duration: w.duration }), l += w.duration;
        break;
      case "packet":
        !u && !w.withPrevious && (c = h), u = !1, a.set(y.id, { seed: y, start: c, duration: w.duration }), h = Math.max(h, c + w.duration);
        break;
    }
  }
  for (const [y, w] of n) {
    const M = a.get(y);
    M && (M.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (y, w) => {
    y !== null && d.set(y, Math.min(d.get(y) ?? 1 / 0, w));
  };
  for (const y of a.values()) {
    const w = y.seed.timing;
    if ((w.at === "packet" || w.at === "message") && f(w.arrives ?? null, y.start + y.duration), w.at === "mover") {
      let M = y.start;
      for (const O of w.segments) {
        M += O.duration;
        for (const S of O.arrives) f(S, M);
      }
      f(w.self, y.start + y.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const y of a.values()) {
    const w = y.seed.waitFor;
    if (w === void 0) continue;
    const M = d.get(w);
    M !== void 0 && (p.add(y.seed.id), y.duration = At.wait, n.has(y.seed.id) || (y.start = M));
  }
  if (s === "reduced")
    for (const y of a.values())
      !n.has(y.seed.id) && (y.seed.timing.at === "message" || p.has(y.seed.id)) && (y.start = i), y.duration = At.reduced;
  const g = (y) => o.get(y.kind) ?? 1e3, m = [...a.values()].sort((y, w) => y.start - w.start || g(y.seed) - g(w.seed) || y.seed.stepOrder - w.seed.stepOrder || y.seed.sceneOrder - w.seed.sceneOrder || kd(y.seed.id, w.seed.id)).map((y) => ({ id: y.seed.id, kind: y.seed.kind, targets: [...y.seed.targets], start: y.start, duration: y.duration }));
  let b = 0, v = 1 / 0, x = -1 / 0;
  for (const y of m)
    b = Math.max(b, y.start + y.duration), a.get(y.id)?.seed.timing.at === "packet" && (v = Math.min(v, y.start), x = Math.max(x, y.start + y.duration));
  return {
    motion: s,
    actions: m,
    byId: new Map(m.map((y) => [y.id, y])),
    runEnd: b,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: v === 1 / 0 ? null : { p0: v, p1: x }
  };
}
function kd(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function Kt(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : pt((t - e.start) / e.duration) : 1;
}
function $d(e, t, n) {
  if (n < t.start) return null;
  const s = e.runEnd;
  if (n < s || e.packetSpan === null) return n - t.start;
  const { p0: o, p1: i } = e.packetSpan, r = s + At.pause;
  if (n < r) return n - t.start;
  const a = i - o + At.pause, l = Math.floor((n - r) / a), c = t.start - o, h = n - (r + l * a) - c;
  return h >= 0 ? h : l > 0 ? h + a : n - t.start;
}
function Md(e) {
  return e === "reduced" ? At.reduced : At.leave;
}
function ln(e, t) {
  return 1 - pt(e / (t === "reduced" ? At.reduced : At.leave));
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
}, de = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Vi(e) {
  const t = Object.values(e).filter((s) => typeof s == "number");
  return Object.entries(e).filter(([s, o]) => t.indexOf(+s) === -1).map(([s, o]) => o);
}
function la(e, t = "|") {
  return e.map((n) => Cc(n)).join(t);
}
function Ui(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class Sd {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function Or(e) {
  return new Sd(e);
}
function _d(e) {
  return e == null;
}
function Tr(e) {
  const t = e.startsWith("^") ? 1 : 0, n = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, n);
}
function Ed(e, t) {
  const n = e / t, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function Mn(e, t, n) {
  Object.defineProperty(e, t, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Tc(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function cn(e) {
  return Tc(e._zod.def) ?? e._zod.def.shape;
}
function zc(e, t, n) {
  Object.defineProperty(e, t, {
    get() {
      const s = n();
      return Mn(this, t, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Ac(e, t, n) {
  t in e ? Mn(e, t, n) : e[t] = n;
}
function In(e, t, n, s) {
  const o = cn(t);
  for (const i of n) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? zc(e, i, () => {
      const a = t._zod.def.shape[i];
      return s ? s(a, i) : a;
    }) : Ac(e, i, s ? s(r.value, i) : r.value));
  }
}
function Od(e, t) {
  for (const n of Reflect.ownKeys(t)) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.enumerable && (s.get ? zc(e, n, () => t[n]) : Ac(e, n, s.value));
  }
}
function Ee(...e) {
  const t = {};
  for (const n of e) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(t, s);
  }
  return Object.defineProperties({}, t);
}
function Td(e) {
  return JSON.stringify(e);
}
function zd(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Pc = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function Eo(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const Ad = /* @__PURE__ */ Or(() => {
  if (Ze.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const e = Function;
    return new e(""), !0;
  } catch {
    return !1;
  }
});
function Kn(e) {
  if (Eo(e) === !1)
    return !1;
  const t = e.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const n = t.prototype;
  return !(Eo(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Rc(e) {
  return Kn(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const Pd = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Jn(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Sn(e, t, n) {
  const s = new e._zod.constr(t ?? e._zod.def);
  return (!t || n?.parent) && (s._zod.parent = e), s;
}
function at(e) {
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
function Cc(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function Rd(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const Ic = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Cd = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Id(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return In(i, e, ii(e, t)), Sn(e, Ee(n, { shape: i, checks: [] }));
}
function ii(e, t) {
  const n = cn(e), s = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && s.push(o);
  }
  return s;
}
function jd(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(ii(e, t)), r = {};
  return In(r, e, Reflect.ownKeys(cn(e)).filter((a) => !i.has(a))), Sn(e, Ee(n, { shape: r, checks: [] }));
}
function Ld(e, t) {
  if (!Kn(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = e._zod.def.checks;
  if (n && n.length > 0) {
    const o = cn(e);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return Sn(e, Ee(e._zod.def, { shape: jc(e, t) }));
}
function jc(e, t) {
  const n = {};
  return In(n, e, Reflect.ownKeys(cn(e))), Od(n, t), n;
}
function Nd(e, t) {
  if (!Kn(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return Sn(e, Ee(e._zod.def, { shape: jc(e, t) }));
}
function Zd(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  In(n, e, Reflect.ownKeys(cn(e))), In(n, t, Reflect.ownKeys(cn(t)));
  const s = Ee(e._zod.def, {
    shape: n,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return Sn(e, s);
}
function ca(e, t, n, s = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(ii(t, n)) : void 0, l = {};
  return In(l, t, Reflect.ownKeys(cn(t)), e && ((c, h) => a && !a.has(h) ? c : new e({ type: "optional", innerType: c }))), Sn(t, Ee(t._zod.def, { shape: l, checks: [] }));
}
function Dd(e, t, n) {
  const s = n ? new Set(ii(t, n)) : void 0, o = {};
  return In(o, t, Reflect.ownKeys(cn(t)), (i, r) => (
    // overwrite with non-optional
    s && !s.has(r) ? i : new e({ type: "nonoptional", innerType: i })
  )), Sn(t, Ee(t._zod.def, { shape: o }));
}
function nn(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function Fd(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Vn(e, t) {
  return t.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(e), n;
  });
}
function ls(e) {
  return typeof e == "string" ? e : e?.message;
}
function ha(e) {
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
function Bi(e, t, n) {
  var s;
  for (let o = t; o < e.length; o++)
    (s = e[o]).schema ?? (s.schema = n);
}
function xn(e, t, n) {
  var s;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = e).schema ?? (s.schema = e.inst) : e.schema = e.inst);
  const i = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, r = e.message ? e.message : ls(e.inst?._zod.def?.error?.(e)) ?? ls(i?.(e)) ?? ls(t?.error?.(e)) ?? ls(n.customError?.(e)) ?? ls(n.localeError?.(e)) ?? "Invalid input", a = {};
  for (const l of Object.keys(e))
    l === "inst" || l === "schema" || l === "continue" || l === "input" || l === "__proto__" || (a[l] = e[l]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = e.input), a;
}
const Wd = /[\uD800-\uDBFF]/;
function zr(e) {
  const t = e.length;
  if (!Wd.test(e))
    return t;
  let n = t;
  for (let s = 0; s < t - 1; s++)
    (e.charCodeAt(s) & 64512) === 55296 && (e.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Ar(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function Gd(e) {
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
function zs(...e) {
  const [t, n, s] = e;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: n,
    inst: s
  } : { ...t };
}
function Hd(e, t) {
  for (const n in t) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.get ? Object.defineProperty(e, n, { ...s, enumerable: !1 }) : Vd(e, n, s.value);
  }
}
function kn(e, t, n, s = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Lc(e, t, n) {
  return kn(e, t, n, !1);
}
function Nc(e, t) {
  for (const n in e) {
    const s = e[n];
    Object.defineProperty(t, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return kn(this, n, s(this));
      },
      set(o) {
        kn(this, n, o);
      }
    });
  }
  return t;
}
function Vd(e, t, n) {
  Object.defineProperty(e, t, {
    configurable: !0,
    get() {
      return this == null ? n : kn(this, t, n.bind(this));
    },
    set(s) {
      kn(this, t, s);
    }
  });
}
function Ud(e, t) {
  const n = Object.getPrototypeOf(e);
  return t in n ? void 0 : n;
}
let mi, gn = !1;
const Bd = {
  configurable: !0,
  get() {
    gn = !0;
  }
};
function Tt(e, t, n) {
  const s = Object.getPrototypeOf(e._zod);
  if (t in s && mi !== e._zod) {
    mi = void 0;
    return;
  }
  mi = e._zod, Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, Bd);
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
function qd(e, t, n, s) {
  const o = Ud(e, t);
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
const Xd = "~constantCatch";
function Yd(e) {
  const t = () => e;
  return t[Xd] = !0, t;
}
var ua;
const bi = { value: void 0, enumerable: !1 };
let da = "captureStackTrace" in Error ? Error : null;
function Kd(e) {
  const t = da;
  if (t) {
    const n = t.stackTraceLimit;
    if (typeof n == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return da = null, new e();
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
      bi.value = new i(f);
      try {
        Object.defineProperty(d, "_zod", bi);
      } finally {
        bi.value = void 0;
      }
    }
    if (d._zod.traits.add(e), t(d, f), a) {
      const g = Object.getPrototypeOf(d), m = d._zod.constr.prototype;
      let b = g;
      for (; b && b !== m; )
        b = Object.getPrototypeOf(b);
      const v = b ?? g;
      a.has(v) || (a.add(v), Hd(v, r));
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
    const f = s?.Parent ? Kd(h) : this;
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
class Pn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Zc extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(ua = globalThis).__zod_globalConfig ?? (ua.__zod_globalConfig = {});
const Ze = globalThis.__zod_globalConfig;
function qe(e) {
  return e && Object.assign(Ze, e), Ze;
}
function Jd() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, Ui, 2)), e.message;
}
function Qd(e) {
  this._zod.message = e;
}
const tf = {
  get: Jd,
  set: Qd,
  enumerable: !0,
  configurable: !0
}, yi = { value: void 0, enumerable: !1 }, fa = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), ef = (e, t) => {
  e.name = "$ZodError", yi.value = t, Object.defineProperty(e, "issues", yi), yi.value = void 0, Object.defineProperty(e, "message", tf);
  const n = Object.getPrototypeOf(e);
  fa.has(n) || (fa.add(n), Object.defineProperty(n, "toString", {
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
}, nf = N("$ZodError", ef);
function sf(e, t, n) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = n()), e[t];
}
function of(e, t = (n) => n.message) {
  const n = {}, s = [];
  for (const o of e.issues)
    o.path.length > 0 ? sf(n, o.path[0], () => []).push(t(o)) : s.push(t(o));
  return { formErrors: s, fieldErrors: n };
}
function rf(e, t = (n) => n.message) {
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
function ri(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const Pr = (e) => {
  const t = (n, s, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise)
      throw new Pn();
    if (a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => xn(c, r, qe())));
      throw Pc(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Rr = (e) => {
  const t = async (n, s, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => xn(c, r, qe())));
      throw Pc(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Cr = (e) => (t, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, i = t._zod.run({ value: n, issues: [] }, o);
  if (i instanceof Promise)
    throw new Pn();
  return i.issues.length ? Dc(e, i.issues, o) : { success: !0, data: i.value };
};
function Dc(e, t, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new e(t.map((o) => xn(o, n, qe()))), t = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, t = void 0, n = void 0;
    }
  };
}
const Ir = (e) => async (t, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: n, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? Dc(e, i.issues, o) : { success: !0, data: i.value };
}, af = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), lf = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), cf = ((e, t, n) => {
  const s = e._zod.bag.validator;
  if (s !== void 0) {
    if (s(t) !== af)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return hf(e, t, n);
});
function hf(e, t, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let i;
  if (o ? (s[lf] = !0, i = o({ value: t, issues: [] }, s)) : i = e._zod.run({ value: t, issues: [] }, s), i instanceof Promise)
    throw new Pn();
  return i.issues.length === 0;
}
const uf = async (e, t, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, df = (e) => {
  const t = Pr(e), n = (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(s, o, a, ri(n, r));
  };
  return n;
}, ff = (e) => {
  const t = Pr(e), n = (s, o, i, r) => t(s, o, i, ri(n, r));
  return n;
}, pf = (e) => {
  const t = Rr(e), n = async (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(s, o, a, ri(n, r));
  };
  return n;
}, gf = (e) => {
  const t = Rr(e), n = async (s, o, i, r) => await t(s, o, i, ri(n, r));
  return n;
}, mf = (e) => (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Cr(e)(t, n, o);
}, bf = (e) => (t, n, s) => Cr(e)(t, n, s), yf = (e) => async (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Ir(e)(t, n, o);
}, vf = (e) => async (t, n, s) => Ir(e)(t, n, s), wf = /^[cC][0-9a-z]{6,}$/, xf = /^[0-9a-z]+$/, kf = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, $f = /^[0-9a-vA-V]{20}$/, Mf = /^[A-Za-z0-9]{27}$/, Sf = /^[a-zA-Z0-9_-]{21}$/;
function _f(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const Ef = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Of = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, pa = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Tf = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, zf = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Af() {
  return new RegExp(zf, "u");
}
const Pf = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Rf = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Cf = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, If = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, jf = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Lf = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Nf = /^https?$/, Zf = /^\+[1-9]\d{6,14}$/, Fc = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Df(e) {
  return new RegExp(`^${e}$`);
}
const Ff = /* @__PURE__ */ Df(Fc);
function qi(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Wf(e) {
  return new RegExp(`^${qi(e)}$`);
}
function Gf(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${qi({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, s = e.local ? `${n}|${qi({ precision: e.precision })}` : n;
  return new RegExp(`^${Fc}T(?:${s})$`);
}
const Hf = /^[\s\S]{0,}$/, Vf = /^-?\d+$/, jr = /^-?\d+(?:\.\d+)?$/, Uf = /^(?:true|false)$/i, Bf = /^null$/i, qf = /^[^A-Z]*$/, Xf = /^[^a-z]*$/, Se = /* @__PURE__ */ N("$ZodCheck", (e, t) => {
  var n;
  e._zod ?? (e._zod = {}), e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Lr = (e) => {
  const t = e.value;
  return !_d(t) && t.length !== void 0;
}, Oo = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Wc = /* @__PURE__ */ N("$ZodCheckLessThan", (e, t) => {
  Se.init(e, t);
  const n = Oo[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value <= t.value : s.value < t.value) || s.issues.push({
      origin: Oo[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), Gc = /* @__PURE__ */ N("$ZodCheckGreaterThan", (e, t) => {
  Se.init(e, t);
  const n = Oo[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value >= t.value : s.value > t.value) || s.issues.push({
      origin: Oo[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), Yf = /* @__PURE__ */ N("$ZodCheckMultipleOf", (e, t) => {
  Se.init(e, t), e._zod.check = (n) => {
    if (typeof n.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && n.value % t.value === BigInt(0)
    ) : Ed(n.value, t.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Kf = /* @__PURE__ */ N("$ZodCheckNumberFormat", (e, t) => {
  Se.init(e, t), t.format = t.format || "float64";
  const n = t.format?.includes("int"), s = n ? "int" : "number", [o, i] = Ic[t.format];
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
}), Jf = /* @__PURE__ */ N("$ZodCheckMaxLength", (e, t) => {
  var n;
  Se.init(e, t), (n = e._zod.def).when ?? (n.when = Lr), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? zr(o) : i) <= t.maximum)
      return;
    const a = Ar(o);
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
}), Qf = /* @__PURE__ */ N("$ZodCheckMinLength", (e, t) => {
  var n;
  Se.init(e, t), (n = e._zod.def).when ?? (n.when = Lr), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? zr(o) : i) >= t.minimum)
      return;
    const a = Ar(o);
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
}), tp = /* @__PURE__ */ N("$ZodCheckLengthEquals", (e, t) => {
  var n;
  Se.init(e, t), (n = e._zod.def).when ?? (n.when = Lr), e._zod.check = (s) => {
    const o = s.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? zr(o) : i;
    if (r === t.length)
      return;
    const a = Ar(o), l = r > t.length;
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
}), ai = /* @__PURE__ */ N("$ZodCheckStringFormat", (e, t) => {
  var n, s;
  Se.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (o) => {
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
}), ep = /* @__PURE__ */ N("$ZodCheckRegex", (e, t) => {
  ai.init(e, t), e._zod.check = (n) => {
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
}), np = /* @__PURE__ */ N("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = qf), ai.init(e, t);
}), sp = /* @__PURE__ */ N("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = Xf), ai.init(e, t);
}), op = /* @__PURE__ */ N("$ZodCheckIncludes", (e, t) => {
  Se.init(e, t);
  const n = Jn(t.includes), s = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n);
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
}), ip = /* @__PURE__ */ N("$ZodCheckStartsWith", (e, t) => {
  Se.init(e, t);
  const n = new RegExp(`^${Jn(t.prefix)}.*`);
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
}), rp = /* @__PURE__ */ N("$ZodCheckEndsWith", (e, t) => {
  Se.init(e, t);
  const n = new RegExp(`.*${Jn(t.suffix)}$`);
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
}), ap = /* @__PURE__ */ N("$ZodCheckOverwrite", (e, t) => {
  Se.init(e, t), e._zod.check = (n) => {
    n.value = t.tx(n.value);
  };
});
class lp {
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
const cp = {
  major: 4,
  minor: 6,
  patch: 7
}, Lt = /* @__PURE__ */ N("$ZodType", (e, t) => {
  var n;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = cp;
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
      let h = nn(a), u;
      for (const d of l) {
        if (d._zod.def.when) {
          if (Fd(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && c?.async === !1)
          throw new Pn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Bi(a.issues, f, e), h || (h = nn(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Bi(a.issues, f, e), h || (h = nn(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, r = (a, l, c) => {
      if (nn(a))
        return a.aborted = !0, a;
      const h = i(l, o, c);
      if (h instanceof Promise) {
        if (c.async === !1)
          throw new Pn();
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
          throw new Pn();
        return c.then((h) => i(h, o, l));
      }
      return i(c, o, l);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Lc(this, "~standard", Vc(this));
  },
  set "~standard"(e) {
    kn(this, "~standard", e);
  }
}), Hc = (e, t) => e.issues.length ? { issues: e.issues.map((n) => xn(n, t, qe())) } : { value: e.value };
async function hp(e, t) {
  const n = { async: !0 };
  return Hc(await e._zod.run({ value: t, issues: [] }, n), n);
}
function Vc(e) {
  return {
    validate: (t) => {
      const n = { async: !1 };
      try {
        const s = e._zod.run({ value: t, issues: [] }, n);
        if (!(s instanceof Promise))
          return Hc(s, n);
      } catch {
      }
      return hp(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const Nr = /* @__PURE__ */ N("$ZodString", (e, t) => {
  Lt.init(e, t), e._zod.pattern = t.pattern ?? Hf, e._zod.parse = (n, s) => {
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
}), Nt = /* @__PURE__ */ N("$ZodStringFormat", (e, t) => {
  ai.init(e, t), Nr.init(e, t);
}), up = /* @__PURE__ */ N("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = Of), Nt.init(e, t);
}), dp = /* @__PURE__ */ N("$ZodUUID", (e, t) => {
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
    t.pattern ?? (t.pattern = pa(s));
  } else
    t.pattern ?? (t.pattern = pa());
  Nt.init(e, t);
}), fp = /* @__PURE__ */ N("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = Tf), Nt.init(e, t);
}), Uc = 1, To = 2;
function Bc(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function pp(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? Bc(e) || To : gp(e, t);
}
function gp(e, t) {
  if (!t.normalize && t.protocol?.source === Nf.source && !/^https?:\/\//i.test(e))
    return Uc;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(e) ?? To;
    }
    return new URL(e);
  } catch {
    return To;
  }
}
const mp = /[\t\n\r]/g;
function ga(e) {
  return e.replace(mp, "");
}
function bp(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function yp(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const vp = /* @__PURE__ */ N("$ZodURL", (e, t) => {
  Nt.init(e, t), e._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = pp(s, t);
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
      if (o === To) {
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
        n.value = ga(s);
        return;
      }
      t.hostname && !bp(o, t.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !yp(o, t.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), n.value = t.normalize ? o.href : ga(s);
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
}), wp = /* @__PURE__ */ N("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = Af()), Nt.init(e, t);
}), xp = /* @__PURE__ */ N("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? Sf : _f(t.length)), Nt.init(e, t);
}), kp = /* @__PURE__ */ N("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = wf), Nt.init(e, t);
}), $p = /* @__PURE__ */ N("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = xf), Nt.init(e, t);
}), Mp = /* @__PURE__ */ N("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = kf), Nt.init(e, t);
}), Sp = /* @__PURE__ */ N("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = $f), Nt.init(e, t);
}), _p = /* @__PURE__ */ N("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = Mf), Nt.init(e, t);
}), Ep = /* @__PURE__ */ N("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = Gf(t)), Nt.init(e, t);
}), Op = /* @__PURE__ */ N("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = Ff), Nt.init(e, t);
}), Tp = /* @__PURE__ */ N("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = Wf(t)), Nt.init(e, t);
}), zp = /* @__PURE__ */ N("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = Ef), Nt.init(e, t);
}), Ap = /* @__PURE__ */ N("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = Pf), Nt.init(e, t);
}), Pp = /^[0-9a-fA-F:.]+$/;
function qc(e) {
  return Pp.test(e) ? Bc(`http://[${e}]`) : !1;
}
const Rp = /* @__PURE__ */ N("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = Rf), Nt.init(e, t), e._zod.check = (n) => {
    qc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Cp = /* @__PURE__ */ N("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = Cf), Nt.init(e, t);
});
function Ip(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [n, s] = t;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : qc(n);
}
const jp = /* @__PURE__ */ N("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = If), Nt.init(e, t), e._zod.check = (n) => {
    Ip(n.value) || n.issues.push({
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
const Yc = /^[0-9a-zA-Z+/]*={0,2}$/, Lp = /* @__PURE__ */ N("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = Yc), Nt.init(e, t), e._zod.check = (n) => {
    Xc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Zr = /^[A-Za-z0-9_-]*$/;
function Np(e) {
  if (!Zr.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return Xc(n);
}
const Zp = /* @__PURE__ */ N("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = Zr), Nt.init(e, t), e._zod.check = (n) => {
    Np(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Dp = /* @__PURE__ */ N("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = Zf), Nt.init(e, t);
});
function Fp(e, t = null) {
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
const Wp = /* @__PURE__ */ N("$ZodJWT", (e, t) => {
  Nt.init(e, t), e._zod.check = (n) => {
    Fp(n.value, t.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Kc = /* @__PURE__ */ N("$ZodNumber", (e, t) => {
  Lt.init(e, t), e._zod.pattern = jr, e._zod.parse = (n, s) => {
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
}), Gp = /* @__PURE__ */ N("$ZodNumberFormat", (e, t) => {
  Kf.init(e, t), Kc.init(e, t);
}), Hp = /* @__PURE__ */ N("$ZodBoolean", (e, t) => {
  Lt.init(e, t), e._zod.pattern = Uf, e._zod.parse = (n, s) => {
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
}), Vp = /* @__PURE__ */ N("$ZodNull", (e, t) => {
  Lt.init(e, t), e._zod.pattern = Bf, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), Up = /* @__PURE__ */ N("$ZodUnknown", (e, t) => {
  Lt.init(e, t), e._zod.parse = (n) => n;
}), Bp = /* @__PURE__ */ N("$ZodNever", (e, t) => {
  Lt.init(e, t), e._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: e
  }), n);
});
function qp(e, t) {
  const n = ha(e._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((i) => i[0])), o = e._zod.parse;
  e._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > s && !r?.skipChecks && r?.direction !== "backward") {
      for (const [l, c] of ha(e._zod.def.checks))
        if (a > l && c._zod.def.when(i)) {
          const h = i.issues.length;
          return c._zod.check(i), i.issues[h].continue = !1, Bi(i.issues, h, e), i;
        }
    }
    return o(i, r);
  };
}
const Xp = (e) => Array.isArray(e) ? e.length : -1;
function ma(e, t, n) {
  e.issues.length && t.issues.push(...Vn(n, e.issues)), t.value[n] = e.value;
}
const Yp = /* @__PURE__ */ N("$ZodArray", (e, t) => {
  Lt.init(e, t);
  const n = Ze.memoizer;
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
        r.push(h.then((u) => ma(u, s, l)));
      else if (ma(h, s, l), a && h.issues.length !== 0 && nn(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  }, qp(e, Xp);
});
function zo(e, t, n, s, o, i) {
  const r = n in s, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...Vn(n, e.issues));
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
const Kp = [];
function Jc(e) {
  const t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), s = n.length ? n : Kp, o = s.length ? [...t, ...s] : t;
  for (const r of o)
    if (!e.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = Rd(e.shape);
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
  const a = [], l = o.keySet, c = o.catchall._zod, h = c.def.type, u = c.optin, d = c.optout;
  let f = 0;
  for (const p in t) {
    if (r && n.issues.length !== f) {
      if (nn(n, f))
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
    g instanceof Promise ? e.push(g.then((m) => zo(m, n, p, t, u, d))) : zo(g, n, p, t, u, d);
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
const Jp = /* @__PURE__ */ N("$ZodObject", (e, t) => {
  Lt.init(e, t);
  const n = Object.getOwnPropertyDescriptor(t, "shape"), s = n?.get ? n.get.raw : t.shape ?? {};
  if (s) {
    const c = () => {
      const h = { ...s };
      return Object.defineProperty(t, "shape", { value: h }), c.raw = h, h;
    };
    c.raw = s, Object.defineProperty(t, "shape", { get: c });
  }
  const o = Or(() => Jc(t));
  Tt(e, "propValues", (c) => {
    const h = c.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || Mn(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const i = Eo, r = t.catchall;
  let a;
  const l = Ze.memoizer;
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
        if (nn(c, g))
          break;
        g = c.issues.length;
      }
      if (m === "__proto__")
        continue;
      const b = f[m], v = b._zod.optin, x = b._zod.optout, y = b._zod.run({ value: u[m], issues: [] }, h);
      y instanceof Promise ? d.push(y.then((w) => zo(w, c, m, u, v, x))) : zo(y, c, m, u, v, x);
    }
    return r ? Qc(d, u, c, h, o.value, e, p === !0) : d.length ? Promise.all(d).then(() => c) : c;
  };
}), Qp = /* @__PURE__ */ N("$ZodObjectJIT", (e, t) => {
  Jp.init(e, t);
  const n = e._zod.parse, s = Or(() => Jc(t)), o = Ze.memoizer, i = (f) => {
    const p = s.value, g = p.symbolKeys, m = new lp(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: g }), b = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, v = (w, M) => `
          let ${w}_ab = false;
          for (let i = 0; i < ${w}.issues.length; i++) {
            const iss = ${w}.issues[i];
            iss.path = iss.path ? [${M}, ...iss.path] : [${M}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${w}_ab = true;
          }
          if (${w}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    m.write("const input = payload.value;");
    const x = /* @__PURE__ */ Object.create(null);
    let y = 0;
    for (const w of p.allKeys)
      x[w] = `key_${y++}`;
    m.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const M = x[w], O = typeof w == "symbol" ? `syms[${g.indexOf(w)}]` : Td(w), S = `${O} in input`, A = f[w], T = A?._zod?.optin, R = T !== void 0, j = A?._zod?.optout === "optional";
      if (m.write(`const ${M} = ${b(O)};`), R && j) {
        const W = T === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        m.write(`
        const ${M}_present = ${S};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${v(M, O)}
          }

          if (${W}) {
            newResult[${O}] = ${M}.value;
          }
        }

      `);
      } else R ? (m.write(`
        if (${M}.issues.length) {${v(M, O)}
        }
      `), T === "defaulted" ? m.write(`newResult[${O}] = ${M}.value;`) : m.write(`
        if (${M}.value !== undefined || ${S}) {
          newResult[${O}] = ${M}.value;
        }
      `)) : m.write(`
        const ${M}_present = ${S};
        if (${M}.issues.length) {${v(M, O)}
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
    return m.write("payload.value = newResult;"), m.write("return payload;"), m.compile();
  };
  let r;
  const a = Eo, l = !Ze.jitless, h = l && Ad.value, u = t.catchall;
  let d;
  e._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const g = f.value;
    return a(g) ? l && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), u ? Qc([], g, f, p, d, e, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: g,
      inst: e
    }), f);
  };
});
function ba(e, t, n, s) {
  for (const i of e)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = e.filter((i) => !nn(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: n,
    errors: e.map((i) => i.issues.map((r) => xn(r, s, qe())))
  }), t);
}
const tg = /* @__PURE__ */ N("$ZodUnion", (e, t) => {
  Lt.init(e, t), Tt(e, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), Tt(e, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), Tt(e, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), Tt(e, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => Tr(i.source)).join("|")})$`);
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
    return i ? Promise.all(r).then((a) => ba(a, s, e, o)) : ba(r, s, e, o);
  };
}), eg = /* @__PURE__ */ N("$ZodIntersection", (e, t) => {
  Lt.init(e, t), e._zod.parse = (n, s) => {
    const o = n.value, i = t.left._zod.run({ value: o, issues: [] }, s), r = t.right._zod.run({ value: o, issues: [] }, s);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([l, c]) => ya(n, l, c)) : ya(n, i, r);
  };
});
function Xi(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (Kn(e) && Kn(t)) {
    const n = Object.keys(t), s = Object.keys(e).filter((i) => n.indexOf(i) !== -1), o = { ...e, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of s) {
      if (i === "__proto__")
        continue;
      const r = Xi(e[i], t[i]);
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
      const o = e[s], i = t[s], r = Xi(o, i);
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
function ya(e, t, n) {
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
  const l = Xi(t.value, n.value);
  if (!l.valid) {
    if (nn(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
  }
  return e.value = l.data, e;
}
const ng = /* @__PURE__ */ N("$ZodRecord", (e, t) => {
  Lt.init(e, t);
  const n = Ze.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const i = s.value;
    if (!Kn(i))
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
              issues: u.issues.map((p) => xn(p, o, qe())),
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
            p.issues.length && s.issues.push(...Vn(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Vn(h, f.issues)), s.value[d] = f.value);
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
        if (typeof c == "string" && jr.test(c) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(c), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? s.value[c] = i[c] : a ? (l = l ?? [], l.push(c)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => xn(p, o, qe())),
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
          p.issues.length && s.issues.push(...Vn(c, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Vn(c, f.issues)), s.value[d] = f.value);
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
}), sg = /* @__PURE__ */ N("$ZodEnum", (e, t) => {
  Lt.init(e, t);
  const n = Vi(t.entries), s = new Set(n);
  e._zod.values = s, Tt(e, "pattern", (o) => {
    const i = Vi(o.def.entries).filter((r) => Pd.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => Jn(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, i) => {
    const r = o.value;
    return s.has(r) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: r,
      inst: e
    }), o;
  };
}), og = /* @__PURE__ */ N("$ZodLiteral", (e, t) => {
  Lt.init(e, t);
  const n = new Set(t.values);
  e._zod.values = n, Tt(e, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? Jn(i) : i ? Jn(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (s, o) => {
    const i = s.value;
    return n.has(i) || s.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: e
    }), s;
  };
}), ig = /* @__PURE__ */ N("$ZodTransform", (e, t) => {
  Lt.init(e, t), e._zod.optin = "optional", Ze.memoizer?.guard(e), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Zc(e.constructor.name);
    const o = t.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (n.value = r, n));
    if (o instanceof Promise)
      throw new Pn();
    return n.value = o, n;
  };
});
function va(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const th = /* @__PURE__ */ N("$ZodOptional", (e, t) => {
  Lt.init(e, t), Tt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", Tt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), Tt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Tr(s.source)})?$`) : void 0;
  }), e._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return n;
      const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((i) => va(n, i)) : va(n, o);
    }
    return t.innerType._zod.run(n, s);
  };
}), rg = /* @__PURE__ */ N("$ZodExactOptional", (e, t) => {
  th.init(e, t), Tt(e, "values", (n) => n.def.innerType._zod.values), Tt(e, "pattern", (n) => n.def.innerType._zod.pattern), e._zod.parse = (n, s) => t.innerType._zod.run(n, s);
}), ag = /* @__PURE__ */ N("$ZodNullable", (e, t) => {
  Lt.init(e, t), Tt(e, "optin", (n) => n.def.innerType._zod.optin), Tt(e, "optout", (n) => n.def.innerType._zod.optout), Tt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Tr(s.source)}|null)$`) : void 0;
  }), Tt(e, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), e._zod.parse = (n, s) => n.value === null ? n : t.innerType._zod.run(n, s);
}), lg = /* @__PURE__ */ N("$ZodDefault", (e, t) => {
  Lt.init(e, t), e._zod.optin = "defaulted", Tt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = t.defaultValue, n;
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => wa(i, t)) : wa(o, t);
  };
});
function wa(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const cg = /* @__PURE__ */ N("$ZodPrefault", (e, t) => {
  Lt.init(e, t), e._zod.optin = "defaulted", Tt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = t.defaultValue), t.innerType._zod.run(n, s));
}), hg = /* @__PURE__ */ N("$ZodNonOptional", (e, t) => {
  Lt.init(e, t), Tt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (n, s) => {
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => xa(i, e)) : xa(o, e);
  };
});
function xa(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function ka(e, t, n, s) {
  return t.issues.length ? (e.value = n.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => xn(o, s, qe()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const ug = /* @__PURE__ */ N("$ZodCatch", (e, t) => {
  Lt.init(e, t), Tt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), Tt(e, "optout", (n) => n.def.innerType._zod.optout), Tt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((i) => ka(n, i, t, s)) : ka(n, o, t, s);
  };
}), dg = /* @__PURE__ */ N("$ZodPipe", (e, t) => {
  Lt.init(e, t), Tt(e, "values", (n) => n.def.in._zod.values), Tt(e, "optin", (n) => n.def.in._zod.optin), Tt(e, "optout", (n) => n.def.out._zod.optout), Tt(e, "propValues", (n) => n.def.in._zod.propValues), e._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const i = t.out._zod.run(n, s);
      return i instanceof Promise ? i.then((r) => qs(r, t.in, s)) : qs(i, t.in, s);
    }
    const o = t.in._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => qs(i, t.out, s)) : qs(o, t.out, s);
  };
});
function qs(e, t, n) {
  return e.issues.some((s) => s.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, n);
}
const fg = /* @__PURE__ */ N("$ZodReadonly", (e, t) => {
  Lt.init(e, t), Tt(e, "propValues", (n) => n.def.innerType._zod.propValues), Tt(e, "values", (n) => n.def.innerType._zod.values), Tt(e, "optin", (n) => n.def.innerType?._zod?.optin), Tt(e, "optout", (n) => n.def.innerType?._zod?.optout), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then($a) : $a(o);
  };
});
function $a(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const pg = /* @__PURE__ */ N("$ZodCustom", (e, t) => {
  Se.init(e, t), Lt.init(e, t), e._zod.parse = (n, s) => n, e._zod.check = (n) => {
    const s = n.value, o = t.fn(s);
    if (o instanceof Promise)
      return o.then((i) => Ma(i, n, s, e));
    Ma(o, n, s, e);
  };
});
function Ma(e, t, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), t.issues.push(zs(o));
  }
}
class gg extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Yi = "~memo", Sa = [];
function eh(e) {
  return e !== null && typeof e == "object";
}
function vi(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const nh = /* @__PURE__ */ new WeakMap(), ws = 0, po = 1, Ss = 2;
function go(e, t, n) {
  const s = nh.get(e);
  if (s !== void 0)
    return s ? Ss : ws;
  if (t.has(e))
    return Ss;
  t.add(e);
  let o = ws;
  const i = (h) => {
    if (o !== Ss && h?._zod) {
      const u = go(h, t);
      u > o && (o = u);
    }
  }, r = (h, u) => {
    let d = ws;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const g = p.get ? po : p.value?._zod ? go(p.value, t) : ws;
      g > d && (d = g);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, l = e._zod.def;
  switch (l.type) {
    case "object": {
      const h = Tc(l);
      a(h ? r(h) : po), i(l.catchall);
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
      a(h ? go(h, t) : po);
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
  return t.delete(e), mg(e, o);
}
function mg(e, t) {
  return t !== po && nh.set(e, t === Ss), t;
}
function bg(e, t) {
  let n = e.buckets.get(t);
  return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
let Xs;
const Ys = [], yg = {
  alloc(e, t, n) {
    const s = Xs;
    if (!s)
      return n;
    Xs = void 0;
    const o = { value: n, issues: null };
    return s.set(t.value, o), Ys.push(o), n;
  },
  guard(e) {
    var t;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const n = e._zod.parse, s = (o, i) => {
        if (i.direction !== "backward" && wg(i, o.value))
          throw new gg();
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
          const b = go(e, /* @__PURE__ */ new Set());
          if (b === ws)
            return e._zod.parse = r, e._zod.run === a && (e._zod.run = r), r(l, c);
          b === Ss || s ? n = !0 : s = !0;
        }
        const h = l.value;
        if (!eh(h))
          return r(l, c);
        let u = c[Yi];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, c[Yi] = u);
        let d;
        o === c ? d = i : (d = bg(u, e), o = c, i = d);
        const f = d.get(h);
        if (f)
          return l.value = f.value, f.issues ? f.issues.length && l.issues.push(...vi(f.issues)) : (l.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), l;
        Xs = d;
        const p = Ys.length, g = r(l, c);
        Xs = void 0;
        const m = Ys.length > p ? Ys.pop() : void 0;
        return g instanceof Promise ? g.then((b) => (m && (m.issues = b.issues.length ? vi(b.issues) : Sa), b)) : (m && (m.issues = g.issues.length ? vi(g.issues) : Sa), g);
      };
      e._zod.parse = a, e._zod.run === r && (e._zod.run = a);
    });
  }
};
function vg() {
  return yg;
}
function wg(e, t) {
  const n = e[Yi]?.backEdges;
  return n !== void 0 && eh(t) && n.has(t);
}
const xg = () => {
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
        const r = o(i.expected), a = Gd(i.input), l = o(a, i.input);
        return `Invalid input: expected ${r}, received ${l}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${Cc(i.values[0])}` : `Invalid option: expected one of ${la(i.values, "|")}`;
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
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${la(i.keys, ", ")}`;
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
function kg() {
  return {
    localeError: xg()
  };
}
var _a;
class $g {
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
function Mg() {
  return new $g();
}
(_a = globalThis).__zod_globalRegistry ?? (_a.__zod_globalRegistry = Mg());
const xs = globalThis.__zod_globalRegistry;
function sh(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function Sg(e, t) {
  return new e(sh({ type: "string", ...at(t) }));
}
// @__NO_SIDE_EFFECTS__
function _g(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Eg(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Og(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Tg(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function zg(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ag(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Pg(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rg(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Cg(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ig(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function jg(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Lg(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ng(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Zg(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Dg(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Fg(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Wg(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Gg(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Hg(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Vg(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ug(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Bg(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function qg(e, t) {
  return new e({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Xg(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Yg(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Kg(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Jg(e, t) {
  return new e(sh({ type: "number", checks: [], ...at(t) }));
}
// @__NO_SIDE_EFFECTS__
function Qg(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function tm(e, t) {
  return new e({
    type: "boolean",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function em(e, t) {
  return new e({
    type: "null",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function nm(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function sm(e, t) {
  return new e({
    type: "never",
    ...at(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ea(e, t) {
  return new Wc({
    check: "less_than",
    ...at(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function wi(e, t) {
  return new Wc({
    check: "less_than",
    ...at(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Oa(e, t) {
  return new Gc({
    check: "greater_than",
    ...at(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function xi(e, t) {
  return new Gc({
    check: "greater_than",
    ...at(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ta(e, t) {
  return new Yf({
    check: "multiple_of",
    ...at(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function oh(e, t) {
  return new Jf({
    check: "max_length",
    ...at(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Ao(e, t) {
  return new Qf({
    check: "min_length",
    ...at(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function ih(e, t) {
  return new tp({
    check: "length_equals",
    ...at(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function om(e, t) {
  return new ep({
    check: "string_format",
    format: "regex",
    ...at(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function im(e) {
  return new np({
    check: "string_format",
    format: "lowercase",
    ...at(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rm(e) {
  return new sp({
    check: "string_format",
    format: "uppercase",
    ...at(e)
  });
}
// @__NO_SIDE_EFFECTS__
function am(e, t) {
  return new op({
    check: "string_format",
    format: "includes",
    ...at(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function lm(e, t) {
  return new ip({
    check: "string_format",
    format: "starts_with",
    ...at(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function cm(e, t) {
  return new rp({
    check: "string_format",
    format: "ends_with",
    ...at(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function ss(e) {
  return new ap({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function hm(e) {
  return /* @__PURE__ */ ss((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function um() {
  return /* @__PURE__ */ ss((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function dm() {
  return /* @__PURE__ */ ss((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function fm() {
  return /* @__PURE__ */ ss((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function pm() {
  return /* @__PURE__ */ ss((e) => zd(e));
}
// @__NO_SIDE_EFFECTS__
function gm(e, t, n) {
  return new e({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...at(n)
  });
}
// @__NO_SIDE_EFFECTS__
function mm(e, t, n) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...at(n)
  });
}
// @__NO_SIDE_EFFECTS__
function bm(e, t) {
  const n = /* @__PURE__ */ ym((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(zs(o, s.value, n._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = s.value), i.inst ?? (i.inst = n), i.continue ?? (i.continue = !n._zod.def.abort), s.issues.push(zs(i));
    }
  }, e(s.value, s)), t);
  return n;
}
// @__NO_SIDE_EFFECTS__
function ym(e, t) {
  const n = new Se({
    check: "custom",
    ...at(t)
  });
  return n._zod.check = e, n;
}
function _s(e, ...t) {
  for (const n of t)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && Mn(e, s, n[s]);
  return e;
}
function rh(e) {
  let t = e?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: e.processors ?? {},
    metadataRegistry: e?.metadata ?? xs,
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
function $n(e, t, n, s, o) {
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: s.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(n, i), !0;
}
function Jt(e, t, n = { path: [], schemaPath: [] }) {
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
    u && (r.ref || (r.ref = u), Jt(u, t, h), t.seen.get(u).isParent = !0);
  }
  const l = t.metadataRegistry.get(e);
  return l && _s(r.schema, l), t.io === "input" && me(e) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((s = r.schema).default ?? (s.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(e).schema;
}
function za(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function ah(e, t) {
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
      return r[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${za(f)}` };
    }
    const l = "#", c = `${l}/${a}/`;
    if (r[1] === n && !r[1].schema.id)
      return { ref: l };
    const h = r[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: c + za(h) };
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
function lh(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const n = [];
  for (const s of t) {
    if (!s || typeof s != "object")
      return;
    lh(s);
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
const ch = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Aa = ["oneOf", "anyOf"];
function Pa(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function Ki(e) {
  const t = [];
  for (const i of e) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!ch.has(r))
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
        const h = c.properties?.[r] ?? Pa(c);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const l = a.length === 1 ? a[0] : Ki(a) ?? { allOf: a };
      Mn(n, r, l);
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
      const a = Pa(r);
      a && !i.some((l) => JSON.stringify(l) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function vm(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of ch)
    if (o in e)
      return;
  const n = t.filter((o) => Aa.some((i) => Array.isArray(o[i])));
  let s = null;
  if (!n.length)
    s = Ki(t);
  else {
    const o = n[0], i = Aa.find((l) => Array.isArray(o[l]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((l) => l !== o), a = o[i].map((l) => Ki([...r, l]));
    if (a.some((l) => !l))
      return;
    s = { [i]: a };
  }
  s && (delete e.allOf, _s(e, s));
}
function hh(e, t) {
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
      if (p.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (c.allOf = c.allOf ?? [], c.allOf.push(p)) : _s(c, p), _s(c, h), a._zod.parent === u)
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
        lh(a[1].def ?? a[1].schema);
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
          vm(c);
    }
  }
  const o = {};
  if (e.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
    const a = e.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = e.external.uri(a);
  }
  _s(o, n.defId ? n.schema : n.def ?? n.schema);
  const i = e.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const l = a[1];
      l.def && l.defId && (l.def.id === l.defId && delete l.def.id, Mn(r, l.defId, l.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(r).length > 0 && (e.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: Po(t, "input", e.processors),
          output: Po(t, "output", e.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function me(e, t) {
  const n = t ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(e))
    return !1;
  n.seen.add(e);
  const s = e._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return me(s.element, n);
  if (s.type === "set")
    return me(s.valueType, n);
  if (s.type === "lazy")
    return me(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return me(s.innerType, n);
  if (s.type === "intersection")
    return me(s.left, n) || me(s.right, n);
  if (s.type === "record" || s.type === "map")
    return me(s.keyType, n) || me(s.valueType, n);
  if (s.type === "pipe")
    return e._zod.traits.has("$ZodCodec") ? !0 : me(s.in, n) || me(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (me(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (me(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (me(o, n))
        return !0;
    return !!(s.rest && me(s.rest, n));
  }
  return !1;
}
const wm = (e, t = {}) => (n) => {
  const s = rh({ ...n, processors: t });
  return Jt(e, s), ah(s, e), hh(s, e);
}, Po = (e, t, n = {}) => (s) => {
  const { libraryOptions: o, target: i } = s ?? {}, r = rh({ ...o ?? {}, target: i, io: t, processors: n });
  return Jt(e, r), ah(r, e), hh(r, e);
}, Qn = (e, t, n) => {
  (e[t] === void 0 || n > e[t]) && (e[t] = n);
}, ts = (e, t, n) => {
  (e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Ra = (e, t) => {
  Qn(e, "minimum", t), ts(e, "maximum", t);
}, uh = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, dh = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, fh = (e, t) => {
  e.mime = e.mime ? e.mime.filter((n) => t.includes(n)) : [...t];
}, ph = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Ca = (e, t) => Qn(e, "minimum", t.minimum), Ia = (e, t) => ts(e, "maximum", t.maximum), ja = (e) => (t, n) => {
  ph(t, n.format);
  const [s, o] = e[n.format];
  Qn(t, "minimum", s), ts(t, "maximum", o);
}, xm = {
  greater_than: (e, t) => Qn(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => ts(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => uh(e, t.value),
  number_format: ja(Ic),
  bigint_format: ja(Cd),
  min_length: Ca,
  max_length: Ia,
  length_equals: (e, t) => Ra(e, t.length),
  min_size: Ca,
  max_size: Ia,
  size_equals: (e, t) => Ra(e, t.size),
  string_format: (e, t) => {
    ph(e, t.format), t.pattern && dh(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => fh(e, t.mime)
};
function Le(e) {
  const t = {}, n = e._zod.def, s = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
  for (const i of s)
    xm[i._zod.def.check]?.(t, i._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && Qn(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Qn(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && ts(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && ts(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && uh(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && fh(t, o.mime);
  for (const i of o.patterns ?? [])
    dh(t, i);
  return t;
}
const km = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, $m = /* @__PURE__ */ new Map([
  [Yc, jf],
  [Zr, Lf]
]), gh = (e) => $m.get(e) ?? e, Mm = (e, t, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: l, contentEncoding: c, laxFormat: h } = Le(e);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = km[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), c && (o.contentEncoding = c), l && l.size > 0) {
    const u = [...l].map(gh);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Sm = (e, t, n, s) => {
  const o = n, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: l, exclusiveMinimum: c, isInt: h } = Le(e);
  o.type = h ? "integer" : "number";
  const u = typeof c == "number" && c >= (i ?? Number.NEGATIVE_INFINITY), d = typeof l == "number" && l <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (u ? f ? (o.minimum = c, o.exclusiveMinimum = !0) : o.exclusiveMinimum = c : typeof i == "number" && (o.minimum = i), d ? f ? (o.maximum = l, o.exclusiveMaximum = !0) : o.exclusiveMaximum = l : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : $n(e, t, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [g, ...m] = p;
    g !== void 0 && (o.multipleOf = g), m.length && (o.allOf = [...o.allOf ?? [], ...m.map((b) => ({ multipleOf: b }))]);
  }
}, _m = (e, t, n, s) => {
  n.type = "boolean";
}, Em = (e, t, n, s) => {
  t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, Om = (e, t, n, s) => {
  n.not = {};
}, Tm = (e, t, n, s) => {
}, zm = (e, t, n, s) => {
  const o = e._zod.def, i = Vi(o.entries);
  if (i.length === 0) {
    n.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), n.enum = i;
}, Am = (e, t, n, s) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if ($n(e, t, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if ($n(e, t, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    n.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? n.enum = [r] : n.const = r;
  } else
    i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), i.every((r) => typeof r == "boolean") && (n.type = "boolean"), i.every((r) => r === null) && (n.type = "null"), n.enum = i;
}, Pm = (e, t, n, s) => {
  $n(e, t, n, s, "Custom types cannot be represented in JSON Schema");
}, Rm = (e, t, n, s) => {
  $n(e, t, n, s, "Transforms cannot be represented in JSON Schema");
}, Cm = (e, t, n, s) => {
  const o = n, i = e._zod.def, { minimum: r, maximum: a } = Le(e);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Jt(i.element, t, {
    ...s,
    path: [...s.path, "items"]
  });
};
function Ro(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? Ro(t.out) : t.type === "catch" ? Ro(t.innerType) : e._zod.optin;
}
const Im = (e, t, n, s) => {
  const o = n, i = e._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && $n(e, t, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const c in r)
    Mn(o.properties, c, Jt(r[c], t, {
      ...s,
      path: [...s.path, "properties", c]
    }));
  const l = [];
  for (const c of Object.keys(r)) {
    const h = i.shape[c];
    (t.io === "input" ? Ro(h) === void 0 : h._zod.optout === void 0) && l.push(c);
  }
  l.length > 0 && (o.required = l), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = Jt(i.catchall, t, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, jm = (e, t, n, s) => {
  const o = e._zod.def, i = o.inclusive === !1, r = o.options.map((a, l) => Jt(a, t, {
    ...s,
    path: [...s.path, i ? "oneOf" : "anyOf", l]
  }));
  i ? n.oneOf = r : n.anyOf = r;
}, Lm = (e, t, n, s) => {
  const o = e._zod.def, i = Jt(o.left, t, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), r = Jt(o.right, t, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (c) => "allOf" in c && Object.keys(c).length === 1, l = [
    ...a(i) ? i.allOf : [i],
    ...a(r) ? r.allOf : [r]
  ];
  n.allOf = l, t.intersections.push(l);
};
function Ji(e, t, n) {
  if (t.$ref) {
    if (n.has(t))
      return t;
    n.add(t);
    const p = e.get(t)?.def;
    if (!p)
      return t;
    const g = Ji(e, p, n);
    return g === p ? t : g;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const g = t[p];
    if (!Array.isArray(g))
      continue;
    const m = g.map((b) => Ji(e, b, n));
    m.some((b, v) => b !== g[v]) && (t = { ...t, [p]: m });
  }
  const s = Array.isArray(t.type) ? t.type : [t.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: l, exclusiveMaximum: c, multipleOf: h, format: u, id: d, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (s.includes("number") ? jr : Vf).source)), f;
}
const Qi = /* @__PURE__ */ new WeakMap();
function Nm(e) {
  const t = /* @__PURE__ */ new Map();
  for (const s of e.seen.values())
    s.def && !t.has(s.schema) && t.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of Qi.get(e) ?? []) {
    const o = e.seen.get(s), i = (o?.def ?? o?.schema)?.propertyNames;
    if (!i || i === !0 || n.has(i))
      continue;
    const r = Ji(t, i, /* @__PURE__ */ new Set());
    r !== i && n.set(i, r);
  }
  if (n.size)
    for (const s of e.seen.values())
      for (const o of [s.schema, s.def]) {
        const i = o && n.get(o.propertyNames);
        i && (o.propertyNames = i);
      }
}
const Zm = (e, t, n, s) => {
  const o = n, i = e._zod.def;
  o.type = "object";
  const r = i.keyType, a = Le(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = Jt(i.valueType, t, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      Mn(o.patternProperties, gh(u).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = Jt(i.keyType, t, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = Qi.get(t);
      h || (h = [], Qi.set(t, h), t.deferred.push(() => Nm(t))), h.push(e);
    }
    o.additionalProperties = Jt(i.valueType, t, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const l = r._zod.values, c = t.io === "input" && Ro(i.valueType) !== void 0;
  if (l && !i.partial && !c) {
    const h = [...l].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, Dm = (e, t, n, s) => {
  const o = e._zod.def, i = Jt(o.innerType, t, s), r = t.seen.get(e);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, n.nullable = !0) : n.anyOf = [i, { type: "null" }];
}, Fm = (e, t, n, s) => {
  const o = e._zod.def;
  Jt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Dr = /* @__PURE__ */ Symbol();
function mh(e, t, n, s, o) {
  let i = !1;
  const r = JSON.stringify(e, (a, l) => typeof l != "bigint" ? l : (i = !0, null));
  return i ? ($n(t, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Dr) : JSON.parse(r);
}
const Wm = (e, t, n, s) => {
  const o = e._zod.def;
  Jt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  const r = mh(o.defaultValue, e, t, n, s);
  r !== Dr && (n.default = r);
}, Gm = (e, t, n, s) => {
  const o = e._zod.def;
  Jt(o.innerType, t, s);
  const i = t.seen.get(e);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = mh(o.defaultValue, e, t, n, s);
  r !== Dr && (n._prefault = r);
}, Hm = (e, t, n, s) => {
  const o = e._zod.def;
  Jt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    $n(e, t, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = r;
}, Vm = (e, t, n, s) => {
  const o = e._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  Jt(r, t, s);
  const a = t.seen.get(e);
  a.ref = r;
}, Um = (e, t, n, s) => {
  const o = e._zod.def;
  Jt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType, n.readOnly = !0;
}, bh = (e, t, n, s) => {
  const o = e._zod.def;
  Jt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, La = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Ks(e, t, n) {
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
const Bm = (e, t) => {
  nf.init(e, t), e.name = "ZodError";
  const n = Object.getPrototypeOf(e);
  La.has(n) || (La.add(n), Ks(n, "format", (s) => (o) => rf(s, o)), Ks(n, "flatten", (s) => (o) => of(s, o)), Ks(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, Ui, 2);
  }), Ks(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, Ui, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Ce = /* @__PURE__ */ N("ZodError", Bm, void 0, {
  Parent: Error
}), qm = /* @__PURE__ */ Pr(Ce), Xm = /* @__PURE__ */ Rr(Ce), Ym = /* @__PURE__ */ Cr(Ce), Km = /* @__PURE__ */ Ir(Ce), Jm = /* @__PURE__ */ df(Ce), Qm = /* @__PURE__ */ ff(Ce), tb = /* @__PURE__ */ pf(Ce), eb = /* @__PURE__ */ gf(Ce), nb = /* @__PURE__ */ mf(Ce), sb = /* @__PURE__ */ bf(Ce), ob = /* @__PURE__ */ yf(Ce), ib = /* @__PURE__ */ vf(Ce);
function rb() {
  Ze.localeError || qe(kg());
}
function li() {
  Ze.memoizer || qe({ memoizer: vg() });
}
const Zt = /* @__PURE__ */ N("ZodType", (e, t) => (rb(), Lt.init(e, t), e.def = t, e.type = t.type, e), {
  check(...e) {
    const t = this.def;
    return this.clone(Ee(t, {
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
    return Sn(this, e, t);
  },
  brand() {
    return this;
  },
  register(e, t) {
    return e.add(this, t), this;
  },
  refine(e, t) {
    return this.check(ny(e, t));
  },
  superRefine(e, t) {
    return this.check(sy(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ ss(e));
  },
  optional() {
    return Fa(this);
  },
  exactOptional() {
    return Gb(this);
  },
  nullable() {
    return Wa(this);
  },
  nullish() {
    return Fa(Wa(this));
  },
  nonoptional(e) {
    return Xb(this, e);
  },
  array() {
    return Et(this);
  },
  or(e) {
    return ci([this, e]);
  },
  and(e) {
    return Zb(this, e);
  },
  transform(e) {
    return Ga(this, Wb(e));
  },
  default(e) {
    return Ub(this, e);
  },
  prefault(e) {
    return qb(this, e);
  },
  catch(e) {
    return Kb(this, e);
  },
  pipe(e) {
    return Ga(this, e);
  },
  readonly() {
    return ty(this);
  },
  describe(e) {
    const t = this.clone();
    return xs.add(t, { description: e }), t;
  },
  meta(...e) {
    if (e.length === 0)
      return xs.get(this);
    const t = this.clone();
    return xs.add(t, e[0]), t;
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
      ...Vc(this),
      jsonSchema: {
        input: Po(this, "input"),
        output: Po(this, "output")
      }
    });
  },
  set "~standard"(e) {
    kn(this, "~standard", e);
  },
  parse: function e(t, n) {
    return qm(this, t, n, { callee: e });
  },
  parseAsync: async function e(t, n) {
    return await Xm(this, t, n, { callee: e });
  },
  safeParse(e, t) {
    return Ym(this, e, t);
  },
  async safeParseAsync(e, t) {
    return Km(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    kn(this, "spa", e);
  },
  validate(e, t) {
    return cf(this, e, t);
  },
  validateAsync(e, t) {
    return uf(this, e, t);
  },
  encode: function e(t, n) {
    return Jm(this, t, n, { callee: e });
  },
  decode: function e(t, n) {
    return Qm(this, t, n, { callee: e });
  },
  encodeAsync: async function e(t, n) {
    return await tb(this, t, n, { callee: e });
  },
  decodeAsync: async function e(t, n) {
    return await eb(this, t, n, { callee: e });
  },
  safeEncode(e, t) {
    return nb(this, e, t);
  },
  safeDecode(e, t) {
    return sb(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return ob(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return ib(this, e, t);
  },
  toJSONSchema(e) {
    return wm(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return xs.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), yh = /* @__PURE__ */ N(
  "_ZodString",
  (e, t) => {
    Nr.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Mm(e, n, s);
  },
  /* @__PURE__ */ Nc({
    format: (e) => Le(e).format ?? null,
    minLength: (e) => Le(e).minimum ?? null,
    maxLength: (e) => Le(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ om(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ am(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ lm(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ cm(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ Ao(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ oh(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ ih(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ Ao(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ im(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ rm(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ um());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ hm(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ dm());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ fm());
    },
    slugify() {
      return this.check(/* @__PURE__ */ pm());
    }
  })
), ab = /* @__PURE__ */ N("ZodString", (e, t) => {
  Nr.init(e, t), yh.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ _g(db, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ Pg(pb, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ Bg(Tb, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ Rg(gb, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ Eg(fb, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ Og(Js, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ Tg(Js, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ zg(Js, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ Ag(Js, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ Cg(mb, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ Ig(bb, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ jg(yb, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ Lg(vb, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ Hg(_b, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ Vg(Eb, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ Ng(wb, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ Zg(xb, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ Dg(kb, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ Fg($b, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ Wg(Mb, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ Gg(Sb, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ Ug(Ob, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ qg(lb, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ Xg(cb, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ Yg(hb, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ Kg(ub, e));
  }
});
function Gt(e) {
  return /* @__PURE__ */ Sg(ab, e);
}
const Ft = /* @__PURE__ */ N("ZodStringFormat", (e, t) => {
  Nt.init(e, t), yh.init(e, t);
}), lb = /* @__PURE__ */ N("ZodISODateTime", (e, t) => {
  Ep.init(e, t), Ft.init(e, t);
}), cb = /* @__PURE__ */ N("ZodISODate", (e, t) => {
  Op.init(e, t), Ft.init(e, t);
}), hb = /* @__PURE__ */ N("ZodISOTime", (e, t) => {
  Tp.init(e, t), Ft.init(e, t);
}), ub = /* @__PURE__ */ N("ZodISODuration", (e, t) => {
  zp.init(e, t), Ft.init(e, t);
}), db = /* @__PURE__ */ N("ZodEmail", (e, t) => {
  fp.init(e, t), Ft.init(e, t);
}), fb = /* @__PURE__ */ N("ZodGUID", (e, t) => {
  up.init(e, t), Ft.init(e, t);
}), Js = /* @__PURE__ */ N("ZodUUID", (e, t) => {
  dp.init(e, t), Ft.init(e, t);
}), pb = /* @__PURE__ */ N("ZodURL", (e, t) => {
  vp.init(e, t), Ft.init(e, t);
}), gb = /* @__PURE__ */ N("ZodEmoji", (e, t) => {
  wp.init(e, t), Ft.init(e, t);
}), mb = /* @__PURE__ */ N("ZodNanoID", (e, t) => {
  xp.init(e, t), Ft.init(e, t);
}), bb = /* @__PURE__ */ N("ZodCUID", (e, t) => {
  kp.init(e, t), Ft.init(e, t);
}), yb = /* @__PURE__ */ N("ZodCUID2", (e, t) => {
  $p.init(e, t), Ft.init(e, t);
}), vb = /* @__PURE__ */ N("ZodULID", (e, t) => {
  Mp.init(e, t), Ft.init(e, t);
}), wb = /* @__PURE__ */ N("ZodXID", (e, t) => {
  Sp.init(e, t), Ft.init(e, t);
}), xb = /* @__PURE__ */ N("ZodKSUID", (e, t) => {
  _p.init(e, t), Ft.init(e, t);
}), kb = /* @__PURE__ */ N("ZodIPv4", (e, t) => {
  Ap.init(e, t), Ft.init(e, t);
}), $b = /* @__PURE__ */ N("ZodIPv6", (e, t) => {
  Rp.init(e, t), Ft.init(e, t);
}), Mb = /* @__PURE__ */ N("ZodCIDRv4", (e, t) => {
  Cp.init(e, t), Ft.init(e, t);
}), Sb = /* @__PURE__ */ N("ZodCIDRv6", (e, t) => {
  jp.init(e, t), Ft.init(e, t);
}), _b = /* @__PURE__ */ N("ZodBase64", (e, t) => {
  Lp.init(e, t), Ft.init(e, t);
}), Eb = /* @__PURE__ */ N("ZodBase64URL", (e, t) => {
  Zp.init(e, t), Ft.init(e, t);
}), Ob = /* @__PURE__ */ N("ZodE164", (e, t) => {
  Dp.init(e, t), Ft.init(e, t);
}), Tb = /* @__PURE__ */ N("ZodJWT", (e, t) => {
  Wp.init(e, t), Ft.init(e, t);
}), vh = /* @__PURE__ */ N(
  "ZodNumber",
  (e, t) => {
    Kc.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Sm(e, n, s, o), e.isFinite = !0;
  },
  /* @__PURE__ */ Nc({
    minValue: (e) => {
      const { minimum: t, exclusiveMinimum: n } = Le(e);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (e) => {
      const { maximum: t, exclusiveMaximum: n } = Le(e);
      return Math.min(t ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (e) => {
      const { isInt: t, multipleOf: n } = Le(e);
      return !!t || !!n?.some(Number.isSafeInteger);
    },
    format: (e) => Le(e).format ?? null
  }, {
    gt(e, t) {
      return this.check(/* @__PURE__ */ Oa(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ xi(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ xi(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ Ea(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ wi(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ wi(e, t));
    },
    int(e) {
      return this.check(Na(e));
    },
    safe(e) {
      return this.check(Na(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ Oa(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ xi(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ Ea(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ wi(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ Ta(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ Ta(e, t));
    },
    finite() {
      return this;
    }
  })
);
function Fr(e) {
  return /* @__PURE__ */ Jg(vh, e);
}
const zb = /* @__PURE__ */ N("ZodNumberFormat", (e, t) => {
  Gp.init(e, t), vh.init(e, t);
});
function Na(e) {
  return /* @__PURE__ */ Qg(zb, e);
}
const Ab = /* @__PURE__ */ N("ZodBoolean", (e, t) => {
  Hp.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => _m(e, n, s);
});
function Xe(e) {
  return /* @__PURE__ */ tm(Ab, e);
}
const Pb = /* @__PURE__ */ N("ZodNull", (e, t) => {
  Vp.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Em(e, n, s);
});
function Rb(e) {
  return /* @__PURE__ */ em(Pb, e);
}
const Cb = /* @__PURE__ */ N("ZodUnknown", (e, t) => {
  Up.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Tm();
});
function As() {
  return /* @__PURE__ */ nm(Cb);
}
const Ib = /* @__PURE__ */ N("ZodNever", (e, t) => {
  Bp.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Om(e, n, s);
});
function wh(e) {
  return /* @__PURE__ */ sm(Ib, e);
}
const jb = /* @__PURE__ */ N("ZodArray", (e, t) => {
  li(), Yp.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Cm(e, n, s, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ Ao(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ Ao(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ oh(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ ih(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function Et(e, t) {
  return /* @__PURE__ */ gm(jb, e, t);
}
const xh = /* @__PURE__ */ N("ZodObject", (e, t) => {
  li(), Qp.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Im(e, n, s, o), qd(e, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return ze(Object.keys(this._zod.def.shape));
  },
  catchall(e) {
    return this.clone(Ee(this._zod.def, { catchall: e }));
  },
  passthrough() {
    return this.clone(Ee(this._zod.def, { catchall: As() }));
  },
  loose() {
    return this.clone(Ee(this._zod.def, { catchall: As() }));
  },
  strict() {
    return this.clone(Ee(this._zod.def, { catchall: wh() }));
  },
  strip() {
    return this.clone(Ee(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return Ld(this, e);
  },
  safeExtend(e) {
    return Nd(this, e);
  },
  merge(e) {
    return Zd(this, e);
  },
  pick(e) {
    return Id(this, e);
  },
  omit(e) {
    return jd(this, e);
  },
  partial(...e) {
    return ca(kh, this, e[0]);
  },
  exactPartial(...e) {
    return ca($h, this, e[0], "exactPartial");
  },
  required(...e) {
    return Dd(Mh, this, e[0]);
  }
});
function Dt(e, t) {
  return new xh({
    type: "object",
    shape: e,
    catchall: wh(),
    ...at(t)
  });
}
function Za(e, t) {
  return new xh({
    type: "object",
    shape: e,
    catchall: As(),
    ...at(t)
  });
}
const Lb = /* @__PURE__ */ N("ZodUnion", (e, t) => {
  tg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => jm(e, n, s, o), e.options = t.options;
});
function ci(e, t) {
  return new Lb({
    type: "union",
    options: e,
    ...at(t)
  });
}
const Nb = /* @__PURE__ */ N("ZodIntersection", (e, t) => {
  eg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Lm(e, n, s, o);
});
function Zb(e, t) {
  return new Nb({
    type: "intersection",
    left: e,
    right: t
  });
}
const Da = /* @__PURE__ */ N("ZodRecord", (e, t) => {
  li(), ng.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Zm(e, n, s, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function Co(e, t, n) {
  return !t || !t._zod ? new Da({
    type: "record",
    keyType: Gt(),
    valueType: e,
    ...at(t)
  }) : new Da({
    type: "record",
    keyType: e,
    valueType: t,
    ...at(n)
  });
}
const tr = /* @__PURE__ */ N("ZodEnum", (e, t) => {
  sg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (s, o, i) => zm(e, s, o), e.enum = t.entries, e.options = [...e._zod.values];
  const n = new Set(Object.keys(t.entries));
  e.extract = (s, o) => {
    const i = {};
    for (const r of s)
      if (n.has(r))
        i[r] = t.entries[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new tr({
      ...t,
      checks: [],
      ...at(o),
      entries: i
    });
  }, e.exclude = (s, o) => {
    const i = { ...t.entries };
    for (const r of s)
      if (n.has(r))
        delete i[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new tr({
      ...t,
      checks: [],
      ...at(o),
      entries: i
    });
  };
});
function ze(e, t) {
  const n = Array.isArray(e) ? Object.fromEntries(e.map((s) => [s, s])) : e;
  return new tr({
    type: "enum",
    entries: n,
    ...at(t)
  });
}
const Db = /* @__PURE__ */ N("ZodLiteral", (e, t) => {
  og.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Am(e, n, s, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function es(e, t) {
  return new Db({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...at(t)
  });
}
const Fb = /* @__PURE__ */ N("ZodTransform", (e, t) => {
  li(), ig.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Rm(e, n, s, o), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Zc(e.constructor.name);
    n.addIssue = (i) => {
      if (typeof i == "string")
        n.issues.push(zs(i, n.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = n.value), r.inst ?? (r.inst = e), n.issues.push(zs(r));
      }
    };
    const o = t.transform(n.value, n);
    return o instanceof Promise ? o.then((i) => (n.value = i, n)) : (n.value = o, n);
  };
});
function Wb(e) {
  return new Fb({
    type: "transform",
    transform: e
  });
}
const kh = /* @__PURE__ */ N("ZodOptional", (e, t) => {
  th.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => bh(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Fa(e) {
  return new kh({
    type: "optional",
    innerType: e
  });
}
const $h = /* @__PURE__ */ N("ZodExactOptional", (e, t) => {
  rg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => bh(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Gb(e) {
  return new $h({
    type: "optional",
    innerType: e
  });
}
const Hb = /* @__PURE__ */ N("ZodNullable", (e, t) => {
  ag.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Dm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Wa(e) {
  return new Hb({
    type: "nullable",
    innerType: e
  });
}
const Vb = /* @__PURE__ */ N("ZodDefault", (e, t) => {
  lg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Wm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function Ub(e, t) {
  return new Vb({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Rc(t);
    }
  });
}
const Bb = /* @__PURE__ */ N("ZodPrefault", (e, t) => {
  cg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Gm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function qb(e, t) {
  return new Bb({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Rc(t);
    }
  });
}
const Mh = /* @__PURE__ */ N("ZodNonOptional", (e, t) => {
  hg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Fm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Xb(e, t) {
  return new Mh({
    type: "nonoptional",
    innerType: e,
    ...at(t)
  });
}
const Yb = /* @__PURE__ */ N("ZodCatch", (e, t) => {
  ug.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Hm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function Kb(e, t) {
  return new Yb({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : Yd(t)
  });
}
const Jb = /* @__PURE__ */ N("ZodPipe", (e, t) => {
  dg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Vm(e, n, s, o), e.in = t.in, e.out = t.out;
});
function Ga(e, t) {
  return new Jb({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const Qb = /* @__PURE__ */ N("ZodReadonly", (e, t) => {
  fg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Um(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function ty(e) {
  return new Qb({
    type: "readonly",
    innerType: e
  });
}
const ey = /* @__PURE__ */ N("ZodCustom", (e, t) => {
  pg.init(e, t), Zt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Pm(e, n, s, o);
});
function ny(e, t = {}) {
  return /* @__PURE__ */ mm(ey, e, t);
}
function sy(e, t) {
  return /* @__PURE__ */ bm(e, t);
}
const oy = /^[a-z][a-z0-9-]*$/, Ke = ["idle", "active", "busy", "ok", "error", "off"], Wr = ["idle", "active", "error", "off"], De = ["added", "changed", "removed"], iy = ["added", "changed", "removed", "none"], ie = Gt().regex(oy).describe("Lowercase letters, digits and hyphens, starting with a letter"), se = Gt().min(1).describe("Id of an object in this scene"), Te = (e) => Gt().min(1).max(e), Sh = Dt({
  file: Gt().min(1).describe("Path relative to the repository root"),
  line: Fr().int().min(1).optional(),
  symbol: Gt().min(1).optional()
}), _h = Co(Gt().min(Y.dataKey.min).max(Y.dataKey.max), ci([Gt().max(Y.valueText.hard), Fr(), Xe()])).meta({ maxProperties: Y.dataEntries.hard }), ry = ze(De), Ae = {
  note: Te(Y.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: Et(Sh).max(Y.refEntries.hard).optional(),
  data: _h.optional(),
  change: ry.optional().describe("What the work did to this object")
}, Pe = Te(Y.label.hard), Zs = Te(Y.sublabel.hard), ay = Dt({
  status: ze(Ke).nullable().optional(),
  badge: Te(Y.badge.hard).nullable().optional(),
  label: Pe.nullable().optional(),
  sublabel: Zs.nullable().optional()
}), ly = Dt({
  at: se,
  text: Te(Y.calloutText.hard)
}), cy = {
  say: Te(Y.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Te(Y.part.hard).optional().describe("Starts a chapter with this title"),
  title: Te(Y.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: Et(se).optional(),
  hide: Et(se).optional(),
  set: Co(se, ay).optional(),
  mark: Co(se, ze(iy)).optional(),
  camera: ci([es("all"), Et(se).min(1)]).optional(),
  focus: Et(se).min(1).optional(),
  pulse: Et(se).optional(),
  callout: Et(ly).max(Y.calloutsPerStep.hard).optional()
}, Gr = Te(Y.sceneTitle.hard), Eh = Te(Y.summary.hard);
function Ds(e, t, n) {
  const s = Dt({ ...cy, ...n });
  return Dt({
    version: es(1).optional(),
    id: ie.optional(),
    template: es(e),
    title: Gr,
    summary: Eh.optional(),
    ...t,
    steps: Et(s).min(Y.stepsHard.min).max(Y.stepsHard.max)
  });
}
const Ha = Dt({
  version: es(1),
  title: Gr,
  scenes: Et(As()).min(Y.scenesHard.min).max(Y.scenesHard.max)
}), Va = Za({
  version: es(1).optional(),
  id: ie.optional(),
  template: Gt(),
  title: Gr,
  summary: Eh.optional(),
  steps: Et(
    Za({
      say: Te(Y.say.hard).optional(),
      part: Te(Y.part.hard).optional(),
      title: Te(Y.stepTitle.hard).optional()
    })
  ).min(Y.stepsHard.min).max(Y.stepsHard.max)
});
function jn(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function Io(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function E(e) {
  return JSON.stringify(e);
}
function Mt(e) {
  return e.map(E).join(", ");
}
function zn(e, t, n = `${t}s`) {
  return `${e} ${e === 1 ? t : n}`;
}
function hy(e, t) {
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
function er(e, t) {
  let n, s = 1 / 0;
  const o = e.toLowerCase();
  for (const r of t) {
    const a = hy(o, r.toLowerCase());
    a < s && (s = a, n = r);
  }
  if (n === void 0) return;
  const i = Math.max(2, Math.ceil(e.length / 3));
  if (s <= i || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function fe(e, t) {
  const n = er(e, t);
  return n === void 0 ? void 0 : `Did you mean ${E(n)}?`;
}
function ki(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${E(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function Oh(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!n) return t;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, i = Number(n[4]) - (n[3]?.length ?? 0);
  if (i >= 0) return `${s}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${s}${o.slice(0, r)}.${o.slice(r)}` : `${s}0.${"0".repeat(-r)}${o}`;
}
function Ps(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function ks(e) {
  let t = e;
  for (let n = 0; n < 20; n++) {
    const s = Ps(t);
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
function Ua(e, t) {
  const n = Ps(e);
  if (n?.type !== "union" || !n.options) return e;
  for (const s of n.options) {
    const o = ks(s), i = Ps(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function uy(e, t, n) {
  let s = ks(e), o = n;
  for (const i of t) {
    s = ks(Ua(s, o));
    const r = Ps(s);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      s = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      s = r.element;
    else if (r.type === "record")
      s = r.valueType;
    else
      return;
    o = Th(o, [i]), s = ks(s);
  }
  return ks(Ua(s, o));
}
function dy(e, t, n) {
  const s = Ps(uy(e, t, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Th(e, t) {
  let n = e;
  for (const s of t) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function nr(e) {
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
function fy(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Ba(e) {
  const t = [];
  for (const s of e) {
    const o = s[0];
    o && (o.code === "invalid_type" ? t.push(nr(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const n = [...new Set(t)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function py(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${E(t === "" ? "node-1" : t)}.`;
}
const gy = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function hi(e, t, n, s, o = []) {
  for (const i of e) {
    const r = [...o, ...i.path];
    my(i, r, t, n, s);
  }
}
function my(e, t, n, s, o) {
  const i = Th(s, t), r = fy(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = dy(n, t, s);
      for (const l of e.keys) {
        const h = fe(l, a) ?? (a.length > 0 ? `Allowed fields here: ${Mt(a)}.` : void 0);
        o.error([...t, l], `Unknown field ${E(l)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      i === void 0 ? o.error(t, `Missing required field ${E(r)}.`, `Add ${E(r)} as ${nr(e.expected)}.`) : o.error(t, `Expected ${nr(e.expected)}, got ${ki(i)}.`);
      return;
    }
    case "invalid_value": {
      const a = e.values.map((h) => JSON.stringify(h));
      if (i === void 0) {
        o.error(t, `Missing required field ${E(r)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const c = [typeof i == "string" ? fe(i, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${Io(ki(i))} is not allowed for ${E(r)}.`, c);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${E(r)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${E(r)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, gy[r]) : o.error(t, `${E(r)} must be at least ${String(e.minimum)}.`);
      return;
    }
    case "too_big": {
      if (e.origin === "string") {
        const a = typeof i == "string" ? i.length : 0;
        o.error(t, `${E(r)} is ${String(a)} characters long; the limit is ${String(e.maximum)}.`, "Shorten the text.");
      } else if (e.origin === "array" || e.origin === "set") {
        const a = Array.isArray(i) ? i.length : 0;
        o.error(t, `${E(r)} has ${String(a)} entries; the limit is ${String(e.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(t, `${E(r)} must be at most ${String(e.maximum)}.`);
      return;
    }
    case "invalid_format": {
      e.format === "regex" && typeof i == "string" ? o.error(t, `${E(i)} is not a valid id.`, py(i)) : o.error(t, `${E(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((l) => l.some((c) => c.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        hi(a, n, s, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${E(r)}.`, `Use ${Ba(e.errors)}.`) : o.error(t, `${Io(ki(i))} is not allowed for ${E(r)}.`, `Use ${Ba(e.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(t[t.length - 1]);
      t[t.length - 2] === "data" ? o.error(t, `The key ${E(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(t, a === "" ? "An empty key names no object." : `The key ${E(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(t, e.message);
  }
}
function by(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function qa(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Qs(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function zh(e, t, n, s) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${Mt(Qs(s))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${Mt(Qs(s))}.`);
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
      `The template ${E(i)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Mt([...s.drawn.keys()])}.`
    );
    const l = Va.safeParse(e);
    if (!l.success) {
      hi(l.error.issues, Va, e, t);
      return;
    }
    return { ...l.data, version: 1 };
  }
  const a = fe(i, Qs(s));
  t.error(["template"], `Unknown template ${E(i)}.`, `${a ? `${a} ` : ""}Templates: ${Mt(Qs(s))}.`);
}
function yy(e) {
  const { version: t, ...n } = e;
  return { version: 1, ...n };
}
function vy(e, t, n) {
  const s = Ha.safeParse(e);
  if (!s.success && (hi(s.error.issues, Ha, e, t), !Array.isArray(e.scenes)))
    return;
  const o = Array.isArray(e.scenes) ? e.scenes : [];
  o.length > Y.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(Y.scenesRecommended)} reads best.`);
  const i = /* @__PURE__ */ new Map(), r = [];
  if (o.forEach((a, l) => {
    const c = t.child(["scenes", l]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const u = a.id;
      if (u === void 0)
        c.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof u == "string") {
        const d = i.get(u);
        d !== void 0 ? c.error(["id"], `The scene id ${E(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : i.set(u, l);
      }
    }
    const h = zh(a, c, !0, n);
    h && r.push(yy(h));
  }), !(t.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: r };
}
function wy(e, t) {
  const n = new Sr();
  let s;
  try {
    by(e) ? s = vy(e, n, t) : s = zh(e, n, !1, t);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class xy {
  constructor(t, n) {
    this.value = t, this.isDeck = qa(t);
    const s = qa(t) ? t.scenes : [t];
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
    return n && (o.retiming = n), Oc(this.seeds(t), o);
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
function ky(e, t) {
  const n = e.width > de.width, s = e.height > de.height;
  if (!n && !s) return;
  const o = Math.ceil(e.width), i = Math.ceil(e.height), r = [n ? `${String(o)} label sizes wide (the budget is ${String(de.width)})` : "", s ? `${String(i)} label sizes high (the budget is ${String(de.height)})` : ""].filter(Boolean).join(" and "), a = [n ? e.narrower : "", s ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(de.text)} px in a picture of ${de.picture}.`, a);
}
function Fs(e) {
  return {
    name: e.name,
    summary: e.summary,
    example: e.example,
    schema: e.schema,
    css: e.css ?? "",
    validate(t, n) {
      const s = e.schema.safeParse(t);
      if (!s.success) {
        hi(s.error.issues, e.schema, t, n.sink);
        return;
      }
      const o = e.normalise(s.data), i = n.sink.errors.length;
      if (e.check(s.data, o, n), n.sink.errors.length > i) return;
      const r = e.size?.(o) ?? null;
      return r && ky(r, n.sink), o;
    },
    engine(t) {
      return e.engine(t);
    }
  };
}
function zt(e, t, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && e.warn(t, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function ke(e, t, n) {
  if (zt(e, [...t, "label"], n.label, Y.label, "The label"), zt(e, [...t, "sublabel"], n.sublabel, Y.sublabel, "The sublabel"), zt(e, [...t, "note"], n.note, Y.note, "The note"), n.ref && n.ref.length > Y.refEntries.recommended && e.warn([...t, "ref"], `${String(n.ref.length)} code references; up to ${String(Y.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > Y.dataEntries.hard ? e.error([...t, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(Y.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > Y.dataEntries.recommended && e.warn([...t, "data"], `"data" has ${String(s.length)} entries; up to ${String(Y.dataEntries.recommended)} reads best.`);
    for (const [o, i] of s) {
      const r = String(i);
      r.length > Y.valueText.hard ? e.error([...t, "data", o], `The value of ${E(o)} is ${String(r.length)} characters long as text; the limit is ${String(Y.valueText.hard)}.`, "Shorten the value.") : r.length > Y.valueText.recommended && e.warn([...t, "data", o], `The value of ${E(o)} is ${String(r.length)} characters long; up to ${String(Y.valueText.recommended)} reads best.`);
    }
  }
}
function $y(e, t, n) {
  zt(e, [...t, "say"], n.say, Y.say, '"say"'), zt(e, [...t, "part"], n.part, Y.part, '"part"'), zt(e, [...t, "title"], n.title, Y.stepTitle, "The title");
  for (const [o, i] of Object.entries(n.set ?? {}))
    zt(e, [...t, "set", o, "badge"], i.badge, Y.badge, "The badge"), zt(e, [...t, "set", o, "label"], i.label, Y.label, "The label"), zt(e, [...t, "set", o, "sublabel"], i.sublabel, Y.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > Y.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(s.length)} callouts in one step; up to ${String(Y.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, i) => zt(e, [...t, "callout", i, "text"], o.text, Y.calloutText, "The callout text"));
}
function Ws(e, t, n) {
  const s = n ? Y.stepsInDeckRecommended : Y.stepsRecommended;
  (t < s.min || t > s.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function My(e) {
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
function sn(e, t, n, s, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function Ah(e, t) {
  return `${e}->${t}`;
}
function Sy(e, t, n, s = "edge", o = "edges") {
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
          `Several ${s}s go from ${E(l.from)} to ${E(l.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${E(`${l.from}-${l.to}-${String(r.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function _y(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function Ey(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [n, s] of e) t.set(n, { ...s });
  return t;
}
function Oy(e, t, n) {
  for (const s of t ?? []) {
    const o = e.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = e.get(s);
    o && (o.hidden = !0);
  }
}
function Ty(e, t) {
  if (t)
    for (const [n, s] of Object.entries(t)) {
      const o = e.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function Xa(e, t) {
  const n = [], s = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const i = o.shift();
    s.has(i) || (s.add(i), n.push(i), o.push(...t.containers(i)));
  }
  return n;
}
function Ph(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const l of t.ids()) s.set(l, "normal");
    return s;
  }
  const o = new Set(e), i = /* @__PURE__ */ new Set();
  for (const l of t.ids())
    (o.has(l) || Xa(l, t).some((c) => o.has(c))) && i.add(l);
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
      for (const c of Xa(l, t)) a.add(c);
  for (const l of t.ids()) s.set(l, r.has(l) || a.has(l) ? "focused" : "dimmed");
  return s;
}
const zy = ["status", "badge", "label", "sublabel"];
class Ya {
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
function jo(e, t, n, s = (o) => e.containers(o)) {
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
function Rh(e, t, n) {
  const s = t.containers;
  if (!s) return new Ya(e, (i) => e.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new Ya(
    e,
    (i) => {
      let r = o.get(i);
      return r || (r = s(i, n) ?? e.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function Ay(e, t, n) {
  const s = n.region?.(e, t) ?? null;
  return s || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function Ka(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function Py(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function Ry(e, t, n) {
  const s = e, o = (d, f, p, g, m, b, v) => {
    const x = n.gate ? (R) => n.gate(R, g) : null, y = Rh(s, n, g), w = (R) => y.containers(R), M = jo(e, f, x, w), O = x ? jo(e, f, null, w) : M, S = n.drawn, A = S ? new Set([...M].filter((R) => S(R, g, M))) : M, T = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: M,
      placed: O,
      drawn: A,
      graph: y,
      set: p,
      camera: m,
      region: Ay(m, g, n),
      focus: T,
      emphasis: Ph(T, y, M),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((R) => ({ at: R.at, text: R.text })),
      lasting: g,
      moment: n.moment(b, { index: d, lasting: g, visible: M, drawn: A, objects: f, previous: v })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const d of e.objects.values()) i.set(d.id, _y(d));
  let r = /* @__PURE__ */ new Map();
  for (const [d, f] of i) r.set(d, Ka(f));
  let a = /* @__PURE__ */ new Map(), l = n.initial(), c = "all", h = i;
  const u = [o(-1, i, a, l, c, null, null)];
  return t.forEach((d, f) => {
    h = Ey(h);
    for (const [g, m] of h) {
      const b = r.get(g);
      b && Py(m, b);
    }
    const p = l;
    l = n.lasting(p, d, h, f), r = /* @__PURE__ */ new Map();
    for (const [g, m] of h) r.set(g, Ka(m));
    if (Oy(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([g, m]) => [g, { ...m }]));
      for (const [g, m] of Object.entries(d.set)) {
        if (!e.get(g)) continue;
        let v = a.get(g) ?? {};
        for (const x of zy) {
          const y = m[x];
          y !== void 0 && (y === null ? v = Object.fromEntries(Object.entries(v).filter(([w]) => w !== x)) : v[x] = y);
        }
        Object.keys(v).length > 0 ? a.set(g, v) : a.delete(g);
      }
    }
    for (const [g, m] of h) {
      const b = a.get(g);
      b && (b.status !== void 0 && (m.status = b.status), b.badge !== void 0 && (m.badge = b.badge), b.label !== void 0 && (m.label = b.label), b.sublabel !== void 0 && (m.sublabel = b.sublabel));
    }
    Ty(h, d.mark), d.camera !== void 0 ? c = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, l) && (c = "all"), u.push(o(f, h, a, l, c, d, u[u.length - 1] ?? null));
  }), u;
}
function to(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * n * e + 3 * s * n * n * t + n * n * n;
}
function Cy(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * e + 6 * s * n * (t - e) + 3 * n * n * (1 - t);
}
function Iy(e, t, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = to(e, n, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const l = Cy(e, n, i);
      if (Math.abs(l) < 1e-6) break;
      i -= a / l;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(to(e, n, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let l = 0; l < 40; l++) {
        const c = to(e, n, i);
        if (Math.abs(c - o) < 1e-7) break;
        c < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return to(t, s, i);
  };
}
const $e = Iy(0.42, 0, 0.58, 1);
function jy(e, t) {
  return e.length === t.length && e.every((n, s) => n === t[s]);
}
function Ch(e, t, n) {
  if (!e.index.get(t) || n > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), i = e.cur.graph.containers(t);
  if (!jy(o, i)) return { kind: "template" };
  for (const r of i)
    if (e.index.get(r) && e.prev.visible.has(r) !== e.cur.visible.has(r))
      return Ch(e, r, n + 1);
  return { kind: "own", id: t };
}
function Hr(e, t, n = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const s = e.drawn;
  if (s && (!s(t, e.prev.lasting, e.prev.visible) || !s(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && n < 8) {
    for (const i of o)
      if (e.prev.visible.has(i) !== e.cur.visible.has(i) && !(!e.prev.drawn.has(i) && !e.cur.drawn.has(i)) && Hr(e, i, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Ch(e, t, 0);
}
function Ly(e, t) {
  const n = e?.indexOf(t) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function $i(e) {
  return [...new Set(e ?? [])];
}
function Ny(e, t) {
  for (const [n, s] of t.emphasis)
    if (s === "dimmed" != (e.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Zy(e, t) {
  const { index: n, prev: s, cur: o } = e, i = [], r = (c) => n.order(c), a = { at: "t0", duration: At.main }, l = { at: "t0", duration: At.short };
  for (const c of n.objects.values()) {
    if (s.drawn.has(c.id) === o.drawn.has(c.id)) continue;
    const h = Hr(e, c.id);
    if (h.kind !== "own" || h.id !== c.id) continue;
    const u = o.drawn.has(c.id), d = u ? "appear" : "disappear";
    i.push({ id: `${d}:${c.id}`, kind: d, targets: [c.id], stepOrder: Ly(u ? t.show : t.hide, c.id), sceneOrder: c.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((c, h) => i.push({ id: `set:${c}`, kind: "set", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Object.keys(t.mark ?? {}).forEach((c, h) => i.push({ id: `mark:${c}`, kind: "mark", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Ny(s, o) && i.push({ id: "focus", kind: "focus", targets: $i(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), $i(t.pulse).forEach((c, h) => i.push({ id: `pulse:${c}`, kind: "pulse", targets: [c], stepOrder: h, sceneOrder: r(c), timing: l, waitFor: c })), (t.callout ?? []).forEach((c, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [c.at], stepOrder: h, sceneOrder: r(c.at), timing: l })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: l }), !yd(s.region, o.region)) {
    const c = o.region, h = c.kind === "ids" ? $i(c.ids) : c.kind === "open" ? [c.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function mo(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function Dy(e, t, n) {
  if (t < e) return null;
  if (n === "reduced") return { phase: 1, opacity: pt((t - e) / At.reduced), still: !0 };
  const s = t - e, o = s % At.loop / At.loop, i = s < At.loop ? pt(s / At.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function Fy(e) {
  const { index: t, prev: n, cur: s, timeline: o, motion: i } = e, r = Math.max(0, e.t), a = (u) => Kt(o.byId.get(u), r), l = ln(r, i), c = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of t.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const g = n.drawn.has(d), m = s.drawn.has(d);
    let b = m ? 1 : 0, v = null;
    if (g !== m) {
      v = m ? "appear" : "disappear";
      const O = Hr(e, d), S = O.kind === "template" ? e.carried(d, m) : a(`${m ? "appear" : "disappear"}:${O.id}`);
      b = m ? S : 1 - S;
    }
    const x = (O, S) => {
      const A = o.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`), T = O === "mark" || n.set.get(d)?.[O] !== s.set.get(d)?.[O];
      if (A && (T || !S)) return Kt(A, r);
      if (!S) return 1;
      const R = e.carries?.(d, O);
      return R ? Kt(o.byId.get(R), r) : A ? Kt(A, r) : 1;
    }, y = [];
    n.pulse.includes(d) && l > 0 && y.push({ phase: 0.35, opacity: l, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const O = Dy(w.start, r, i);
      O && y.push(O);
    }
    const M = !g && m ? mo(s, d) : It(mo(n, d), mo(s, d), c);
    h.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? v : null,
      dim: M,
      status: be(f.status, p.status, x("status", f.status !== p.status)),
      badge: be(f.badge, p.badge, x("badge", f.badge !== p.badge)),
      label: be(f.label, p.label, x("label", f.label !== p.label)),
      sublabel: be(f.sublabel, p.sublabel, x("sublabel", f.sublabel !== p.sublabel)),
      mark: be(f.mark, p.mark, x("mark", f.mark !== p.mark)),
      pulses: y
    });
  }
  return h;
}
function Wy(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && s.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: mo(t, o.id),
      status: be(i.status, i.status, 1),
      badge: be(i.badge, i.badge, 1),
      label: be(i.label, i.label, 1),
      sublabel: be(i.sublabel, i.sublabel, 1),
      mark: be(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function Gy(e, t, n, s, o) {
  const i = (d) => Kt(n.byId.get(d), s), r = ln(s, o), a = [];
  if (e.title !== null && r > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: r }), t.title !== null) {
    const d = i("title");
    d > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: d });
  }
  const l = [];
  r > 0 && e.callouts.forEach((d, f) => l.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: r })), t.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || l.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: Kt(p, s) });
  });
  const c = n.byId.get("camera"), h = Kt(c, s), u = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: c ? h : 1 } : { from: e.region, to: t.region, p: c ? $e(h) : 1, fade: 1 };
  return { titles: a, callouts: l, camera: u, sceneFade: 1 };
}
function Hy(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((n, s) => ({ key: `callout:${String(e.index)}:${String(s)}`, step: e.index, at: n.at, text: n.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function ui(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % At.loop / At.loop;
}
function Vy(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === Ke.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const Uy = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class By {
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
      if (a && !n.visible.has(r)) return `its ${a.type} ${E(r)} is ${n.objects.get(r)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const r = s.ends.find((a) => !n.visible.has(a));
      if (r !== void 0) return `its end ${E(r)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(t) {
    const n = this.drawnSteps(t);
    if (n.length > 0) return `It is visible at ${My(n)}.`;
    const s = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Io(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const n = Uy.exec(t);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const i = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${E(s)} and ${E(o)}.`;
    const l = i.map((h) => {
      const u = this.index.ends(h);
      return `${E(h)} (from ${E(u?.[0] ?? "")} to ${E(u?.[1] ?? "")})`;
    }), c = a(i[0]);
    return `${i.length === 1 ? `The ${c}` : `The ${c}s`} between ${E(s)} and ${E(o)}: ${l.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, n, s, o) {
    const i = this.index.get(n);
    if (!i) {
      this.sink.error(t, `No object with id ${E(n)}.`, this.lineHint(n) ?? fe(n, o ?? this.index.ids()));
      return;
    }
    const r = this.hooks.nameable?.(n, s);
    if (r !== void 0) {
      const a = typeof r == "string" ? r : r.message, l = typeof r == "string" ? void 0 : r.hint;
      this.sink.error(t, a, l ?? `Remove ${E(n)} from ${E(s)}.`);
      return;
    }
    return i;
  }
  visible(t, n, s, o) {
    const i = this.exists(t, n, o);
    if (i) {
      if (!s.drawn.has(n)) {
        this.sink.error(t, `${E(n)} is not visible at this step, so ${o === "callout" ? "a callout" : E(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return i;
    }
  }
  blockedBy(t, n) {
    for (const s of n.graph.containers(t.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${E(s)} is hidden`;
    }
    for (const s of t.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${E(s)} is hidden`;
  }
  checkCommon(t, n) {
    const s = this.states[t], o = this.states[t + 1];
    if (!s || !o) return;
    const i = ["steps", t];
    $y(this.sink, i, n);
    const r = new Set(n.show ?? []), a = [...this.index.types.values()].filter((l) => l.hideable).map((l) => l.name);
    for (const l of ["show", "hide"])
      (n[l] ?? []).forEach((c, h) => {
        const u = [...i, l, h], d = this.exists(u, c, l);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${E(c)} is ${jn(d.type)}, which "${l}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (l === "show") {
          s.objects.get(c)?.hidden === !1 && this.sink.warn(u, `${E(c)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${E(c)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(c) && this.sink.error(u, `${E(c)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [l, c] of Object.entries(n.set ?? {})) {
      const h = [...i, "set", l], u = this.exists(h, l, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = Io(jn(u.type));
      for (const g of ["status", "badge", "label", "sublabel"]) {
        if (c[g] === void 0) continue;
        (g === "status" ? d.patch.status !== null : d.patch[g]) || this.sink.error([...h, g], `${f} has no ${E(g)} to set.`, `${f} accepts: ${Vy(d)}.`);
      }
      const p = c.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${E(p)}.`, `${f} accepts the statuses ${Mt(d.patch.status)}.`);
    }
    for (const l of Object.keys(n.mark ?? {})) this.exists([...i, "mark", l], l, "mark");
    Array.isArray(n.camera) && n.camera.forEach((l, c) => this.visible([...i, "camera", c], l, o, "camera")), (n.focus ?? []).forEach((l, c) => this.visible([...i, "focus", c], l, o, "focus")), (n.pulse ?? []).forEach((l, c) => this.visible([...i, "pulse", c], l, o, "pulse")), (n.callout ?? []).forEach((l, c) => this.visible([...i, "callout", c, "at"], l.at, o, "callout"));
  }
}
class Je {
  constructor(t, n, s) {
    this.index = t, this.steps = n, this.hooks = s, this.states = Ry(t, n, s), this.kinds = Er(s.kinds ?? []);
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
    return [...Zy(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(t, n, s, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return Fy({ ...r, timeline: s, t: n, motion: o, carried: i, carries: a ? (l, c) => a(l, c, r) : void 0 });
  }
  commonFrame(t, n, s, o) {
    return Gy(this.state(t - 1), this.state(t), s, n, o);
  }
  settled(t, n, s, o = !0) {
    const i = o ? ln(n, s) : 0, r = this.state(t);
    return { objects: Wy({ index: this.index }, r, i), common: Hy(r, i) };
  }
  refs(t) {
    return new By(this.index, this.states, t, this.hooks);
  }
}
class Gs {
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
const qy = [
  { name: "node", line: !1, hideable: !0, patch: { status: Ke, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Wr, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Xy = "";
function On(e) {
  return e ?? Xy;
}
class Vr {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Mi(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Gs(qy);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, n, s, o) {
    const i = { owner: n, direction: t.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(On(n), i);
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
    return this.levels.get(On(t));
  }
  ancestors(t) {
    const n = [];
    let s = this.index.get(t)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(t, n) {
    return [...this.edgesByPair.get(Mi(t, n)) ?? [], ...this.edgesByPair.get(Mi(n, t)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const n of this.index.objects.values()) n.type === "node" && t++;
    return t;
  }
}
function Mi(e, t) {
  return `${e}\0${t}`;
}
function oe(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function Rn(e, t, n) {
  const s = oe(n);
  if (s === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Yy(e, t, n) {
  const s = oe(n);
  return s === null || t === s || e.get(t)?.level === s ? !0 : Rn(e, t, n);
}
function Ih(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function Ky(e, t, n) {
  const s = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = e.edgesJoining(i, r).filter((h) => n.has(h)), c = a.find((h) => e.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    s.push({ from: i, to: r, edge: c, forward: c === null ? !0 : e.get(c)?.ends?.[0] === i });
  }
  return s;
}
function Ja(e, t) {
  const n = Ih(e, t);
  return { open: t, openPath: n, openNodes: new Set(n) };
}
function jh(e) {
  return {
    initial: () => Ja(e, null),
    lasting: (t, n) => n.open === void 0 ? t : Ja(e, n.open),
    moment: (t, n) => ({
      packets: (t?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Ky(e, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${E(s)}, which is not open`;
    },
    gateHint: (t) => {
      const n = e.ancestors(t), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${E(s)} with "open"`;
    },
    drawn: (t, n) => Yy(e, t, n),
    drawnReason: (t, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${E(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: At.packetPerEdge * Math.max(1, i.path.length - 1), withPrevious: i.withPrevious, arrives: i.path[i.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function tn(e) {
  return e === null ? "at the top level" : `inside ${E(e)}`;
}
function Jy(e) {
  const t = [], n = (s, o, i, r) => {
    t.push({ level: s, owner: o, depth: i, path: r }), s.nodes.forEach((a, l) => {
      a.inside && n(a.inside, a.id, i + 1, [...r, "nodes", l, "inside"]);
    });
  };
  return n(e, null, 0, []), t;
}
function Lh(e, t, n) {
  Sy(n, t, e.edges ?? []), e.nodes.forEach((s, o) => {
    s.inside && Lh(s.inside, [...t, "nodes", o, "inside"], n);
  });
}
function Qy(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${E(o.id)} is already used at ${Be(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Jy(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > Y.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(Y.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > Y.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), sn(n, [...o.path, "nodes"], o.level.nodes.length, Y.nodesPerLevel, "nodes on one level"), sn(n, [...o.path, "edges"], o.level.edges.length, Y.edgesPerLevel, "edges on one level"), sn(n, [...o.path, "groups"], o.level.groups.length, Y.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, l) => {
      const c = [...o.path, "nodes", l];
      if (ke(n, c, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? n.error([...c, "group"], `No group with id ${E(a.group)} ${tn(o.owner)}.`, fe(a.group, r) ?? (r.length > 0 ? `Groups here: ${Mt(r)}.` : `Add the group to "groups" ${tn(o.owner)}.`)) : h.level !== o.owner && n.error([...c, "group"], `The group ${E(a.group)} is ${tn(h.level)}, but this node is ${tn(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, l) => {
      const c = [...o.path, "edges", l];
      ke(n, c, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = e.get(u);
        d ? d.type !== "node" ? n.error([...c, h], `${E(u)} is ${jn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...c, h], `The node ${E(u)} is ${tn(d.level)}, but this edge is ${tn(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...c, h], `No node with id ${E(u)}.`, fe(u, i) ?? `Nodes ${tn(o.owner)}: ${Mt(i)}.`);
      }
      a.from === a.to && n.error([...c, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, l) => ke(n, [...o.path, "groups", l], a));
  }
  const s = e.nodeCount();
  sn(n, ["nodes"], s, Y.nodesPerScene, "nodes in the scene, all levels together");
}
class tv {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${E(n.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${Mt(r)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${E(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const i = n.send ?? [];
    i.length > Y.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(Y.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, s));
  }
  checkPacket(t, n, s, o) {
    const i = this.refs.sink;
    zt(i, [...t, "label"], n.label, Y.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(n.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, l = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let c = !0;
    if (n.path.forEach((h, u) => {
      const d = [...t, "path", u], f = this.model.get(h);
      if (!f) {
        i.error(d, `No node with id ${E(h)}.`, fe(h, l)), c = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(d, `${E(h)} is ${jn(f.type)}, not a node.`, "A packet path lists nodes."), c = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(d, `${E(h)} is ${tn(f.level)}, but the packet starts ${tn(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), c = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        i.error(d, `The path visits ${E(h)} twice in a row.`, "Remove the repeated id."), c = !1;
        return;
      }
      o.drawn.has(h) || (i.error(d, `${E(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), c = !1);
    }), !!c)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${E(u)} and ${E(d)} is not visible at this step.`, `Show ${E(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${E(u)} and ${E(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function ev(e, t, n) {
  const s = n.sink;
  Lh(e, [], s);
  const o = new Vr(t);
  Qy(o, t, s), zt(s, ["title"], t.title, Y.sceneTitle, "The title"), zt(s, ["summary"], t.summary, Y.summary, "The summary"), Ws(s, t.steps.length, n.inDeck);
  const i = new Je(o.index, t.steps, jh(o)), r = new tv(o, i.refs(s));
  return t.steps.forEach((a, l) => r.check(l)), { model: o, states: i.states };
}
function nv(e, t) {
  const n = 1 - t, s = n * n * n, o = 3 * n * n * t, i = 3 * n * t * t, r = t * t * t;
  return { x: s * e[0].x + o * e[1].x + i * e[2].x + r * e[3].x, y: s * e[0].y + o * e[1].y + i * e[2].y + r * e[3].y };
}
class os {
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
function Nh(e, t = 16) {
  const n = [];
  return e.forEach((s, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) n.push(nv(s, i / t));
  }), n;
}
function ye(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), n = Math.min(n, i.y), s = Math.max(s, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: n, width: s - t, height: o - n };
}
function _t(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function sv(e, t) {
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
function Fn(e, t) {
  const n = Math.min(e.x + e.width, t.x + t.width) - Math.max(e.x, t.x), s = Math.min(e.y + e.height, t.y + t.height) - Math.max(e.y, t.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function eo(e, t, n) {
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
function cs(e, t, n, s, o) {
  const i = o.x + o.width, r = o.y + o.height;
  if (e < o.x && n < o.x || e > i && n > i || t < o.y && s < o.y || t > r && s > r) return !1;
  const a = n - e, l = s - t;
  return fn[0] = 0, fn[1] = 1, !eo(-a, e - o.x, fn) || !eo(a, i - e, fn) || !eo(-l, t - o.y, fn) || !eo(l, r - t, fn) ? !1 : fn[1] - fn[0] > 0.02;
}
const Oe = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function Qa(e, t) {
  const n = Math.hypot(t.x - e.x, t.y - e.y);
  return n > 0 ? { x: (t.x - e.x) / n, y: (t.y - e.y) / n } : { x: 1, y: 0 };
}
function Un(e, t) {
  const n = new os([...e]), s = n.length;
  return t ? Qa(n.at(Math.max(0, s - Oe.probe) / Math.max(1, s)).point, n.at(1).point) : Qa(n.at(0).point, n.at(Math.min(s, Oe.probe) / Math.max(1, s)).point);
}
function mn(e, t, n) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (n / 2);
}
function ov(e, t, n, s, o) {
  const i = Math.hypot(n.x - e.x, n.y - e.y), r = Math.max(Oe.bend * i, o), a = { x: e.x + t.x * r, y: e.y + t.y * r }, l = { x: n.x - s.x * r, y: n.y - s.y * r }, c = [];
  for (let h = 1; h < Oe.curve; h++) {
    const u = h / Oe.curve, d = 1 - u, f = d * d * d, p = 3 * d * d * u, g = 3 * d * u * u, m = u * u * u;
    c.push({ x: f * e.x + p * a.x + g * l.x + m * n.x, y: f * e.y + p * a.y + g * l.y + m * n.y });
  }
  return c;
}
function tl(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function sr(e, t) {
  const n = pt((t + e.ein - e.a) / (2 * e.ein)), s = pt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, n - s);
}
function iv(e) {
  const t = pt(e);
  return t * t * (3 - 2 * t);
}
function rv(e, t) {
  return e.peak > 0 ? iv(sr(e, t) / e.peak) : 0;
}
function av(e) {
  const { path: t, lines: n, width: s, height: o } = e;
  if (n.length === 0 || n.length !== t.length - 1) return null;
  const i = n[0], r = n[n.length - 1], a = i[0], l = Un(i, !1), c = mn(l, s, o), h = e.room(t[0] ?? "", a, { x: -l.x, y: -l.y }), u = r[r.length - 1], d = Un(r, !0), f = mn(d, s, o), p = e.room(t[t.length - 1] ?? "", u, d), g = tl(c, h), m = tl(f, p), b = el(e, g, m), v = $e(Oe.settle), x = v * b.weighted / (1 - 2 * v), y = Math.max(0, Math.min(x, h - c - g)), w = Math.max(0, Math.min(x, p - f - m));
  return { ...y > 0 || w > 0 ? el(e, g + y, m + w) : b, fadeIn: c - g, fadeOut: f - m };
}
function el(e, t, n) {
  const { path: s, lines: o, width: i, height: r } = e, a = [];
  let l = 0;
  const c = (j) => {
    const W = a[a.length - 1];
    if (W) {
      const I = Math.hypot(j.x - W.x, j.y - W.y);
      if (I < 1e-6) return;
      l += I;
    }
    a.push(j);
  }, h = () => l, u = o[0], d = u[0], f = Un(u, !1), p = mn(f, i, r);
  c({ x: d.x - f.x * t, y: d.y - f.y * t });
  const g = [], m = [];
  o.forEach((j, W) => {
    const I = j[0], tt = j[j.length - 1];
    if (W > 0) {
      const st = g[W - 1], lt = Un(j, !1), it = Oe.turn * Math.max(mn(st.d, i, r), mn(lt, i, r)), nt = st.d.x * lt.x + st.d.y * lt.y < -0.5;
      for (const ft of ov(st.p, st.d, I, lt, nt ? it : 0)) c(ft);
    }
    c(I), m.push({ p: I, d: Un(j, !1), at: h() });
    for (const st of j) c(st);
    g.push({ p: tt, d: Un(j, !0), at: h() });
  });
  const b = g[g.length - 1], v = mn(b.d, i, r);
  c({ x: b.p.x + b.d.x * n, y: b.p.y + b.d.y * n });
  const x = new os(a), y = 0, w = x.length, M = [], O = m[0];
  M.push({ node: s[0] ?? "", a: -1e9, b: O.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let j = 1; j < s.length - 1; j++) {
    const W = g[j - 1], I = m[j];
    M.push({ node: s[j] ?? "", a: W.at, b: I.at, ein: mn(W.d, i, r), eout: mn(I.d, i, r), peak: 1, first: !1, last: !1 });
  }
  M.push({ node: s[s.length - 1] ?? "", a: b.at, b: Oe.far, ein: v, eout: v, peak: 1, first: !1, last: !0 });
  for (const j of M) {
    let W = 0;
    const I = Math.max(y, j.a - j.ein), tt = Math.min(w, j.b + j.eout);
    for (let st = I; st <= tt; st += 1) W = Math.max(W, sr(j, st));
    W = Math.max(W, sr(j, tt)), j.peak = W;
  }
  const S = [];
  for (const j of M) {
    if (j.first || j.last) continue;
    const W = j.a + j.ein, I = j.b - j.eout;
    I > W && S.push({ from: W, to: I });
  }
  const A = [];
  let T = y, R = 0;
  for (const j of S)
    j.from > T && (A.push({ from: T, to: j.from, weight: 1, at: R }), R += j.from - T), A.push({ from: j.from, to: j.to, weight: Oe.inside, at: R }), R += (j.to - j.from) * Oe.inside, T = j.to;
  return w > T && (A.push({ from: T, to: w, weight: 1, at: R }), R += w - T), { line: x, start: y, end: w, spans: M, stretches: A, weighted: R, fadeIn: 0, fadeOut: 0 };
}
function lv(e, t) {
  const n = pt(t) * e.weighted;
  let s = e.stretches[0];
  for (const o of e.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : e.start;
}
function cv(e, t, n, s) {
  const o = lv(e, t), i = /* @__PURE__ */ new Map();
  for (const l of e.spans) {
    let c = rv(l, o);
    l.first && (c *= pt(n)), l.last && s < 1 && (c = pt(s)), c > (i.get(l.node) ?? 0) && i.set(l.node, c);
  }
  let r = 1;
  s < 1 ? r = 0 : (e.fadeIn > 0 && (r = Math.min(r, pt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (r = Math.min(r, pt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function nl(e, t, n) {
  return Rn(e, t, n) ? oe(n) : null;
}
function Ur(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  if (oe(t) === null && oe(n) === null) return i;
  for (const r of e.objects.values()) {
    if (r.type !== "edge") continue;
    const a = nl(e, r.id, t), l = nl(e, r.id, n);
    if (a === null && l === null) continue;
    const c = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? c.line += d : c.stubs.set(u, (c.stubs.get(u) ?? 0) + d);
    };
    a === l ? h(l, 1) : (h(a, s), h(l, o)), i.set(r.id, c);
  }
  return i;
}
function Zh(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = o.byId.get("open"), h = c ? Kt(c, r) : 1, u = t.objectFrames(n, r, o, i, (y, w) => i === "reduced" ? h : pt(w ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const y of e.objects.values()) {
    if (!y.hasInside) continue;
    const w = a.lasting.openNodes.has(y.id), M = l.lasting.openNodes.has(y.id);
    let O = M ? 1 : 0;
    c && w !== M && (i === "reduced" ? O = M ? h : 1 - h : O = M ? $e(pt(2 * h)) : 1 - $e(pt(2 * h - 1))), d.set(y.id, O);
  }
  const f = c ? i === "reduced" ? 1 - h : 1 - pt(2 * h) : 0, p = c ? i === "reduced" ? h : pt(2 * h - 1) : 1, g = Ur(e, a.lasting, l.lasting, f, p), m = /* @__PURE__ */ new Map(), b = [], v = [];
  for (const y of l.moment.packets) {
    const w = o.byId.get(`packet:${String(y.index)}`);
    if (!w) continue;
    const M = e.get(y.path[0] ?? "")?.level ?? null, O = { key: `packet:${String(y.index)}`, level: M, hops: y.hops, label: y.label, tone: y.tone };
    if (i === "reduced") {
      if (r < w.start) continue;
      const A = pt((r - w.start) / At.reduced);
      b.push({ ...O, fraction: 1, opacity: A, still: !0, lead: 1, tail: 1 });
      for (const T of y.hops) T.edge !== null && m.set(T.edge, Math.max(m.get(T.edge) ?? 0, A));
      continue;
    }
    const S = $d(o, w, r);
    S !== null && (S < w.duration ? b.push({ ...O, fraction: $e(S / w.duration), opacity: 1, still: !1, lead: pt(S / Oe.lead), tail: 1 }) : S < w.duration + Oe.tail && v.push({ ...O, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (S - w.duration) / Oe.tail }));
  }
  let x = i === "full" && (b.length > 0 || o.packetSpan !== null || l.pulse.length > 0);
  if (i === "full" && !x) {
    for (const [y, w] of l.objects)
      if (w.status === "busy" && l.drawn.has(y)) {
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
    forms: g,
    highlight: m,
    packets: b,
    landings: v,
    busyPhase: ui(r, i)
  };
}
function or(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = /* @__PURE__ */ new Map();
  for (const c of e.objects.values()) c.hasInside && l.set(c.id, r.lasting.openNodes.has(c.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: l, forms: Ur(e, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function hv(e, t, n, s) {
  if (s === n.lasting) return n;
  const o = t.gate, i = o ? (p) => o(p, s) : null, r = Rh(e, t, s), a = (p) => r.containers(p), l = jo(e, n.objects, i, a), c = i ? jo(e, n.objects, null, a) : l, h = t.drawn, u = h ? new Set([...l].filter((p) => h(p, s, l))) : l, f = t.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: l, placed: c, drawn: u, graph: r, region: f, emphasis: Ph(n.focus, r, l), lasting: s };
}
const ir = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Dh = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', P = {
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
}, uv = 0.31;
function is(e) {
  return uv * e;
}
function rr(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? Dh : ir}`;
}
function Br(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const Lo = "http://www.w3.org/2000/svg", sl = /* @__PURE__ */ new WeakMap();
function $(e) {
  return (Math.round(e * 100) / 100).toString();
}
function C(e, t, n) {
  let s = sl.get(e);
  s || (s = /* @__PURE__ */ new Map(), sl.set(e, s));
  const o = n === null ? null : typeof n == "number" ? $(n) : n, i = s.get(t);
  if (o === null) {
    if (i === void 0) return;
    s.delete(t), e.removeAttribute(t);
    return;
  }
  i !== o && (s.set(t, o), e.setAttribute(t, o));
}
function H(e, t) {
  const n = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  C(e, "opacity", n === 1 ? null : n), C(e, "visibility", n === 0 ? "hidden" : null);
}
function dv(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function _(e, t, n = {}, s) {
  const o = e.createElementNS(Lo, t);
  for (const [i, r] of Object.entries(n)) C(o, i, r);
  return s && s.appendChild(o), o;
}
function Yt(e, t, n = 1) {
  const s = `translate(${$(e)} ${$(t)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function Bt(e, t, n, s) {
  const o = { d: n };
  return s && (o.class = s), _(e, "path", o, t);
}
function Fh(e, t) {
  const n = _(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      Bt(e, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), _(e, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Bt(e, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Bt(e, n, "M4.6 6.6H10");
      break;
    case "worker":
      Bt(e, n, "M13 8A5 5 0 1 1 11.4 4.4"), Bt(e, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Bt(e, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      _(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Bt(e, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Bt(e, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Bt(e, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Bt(e, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      _(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Bt(e, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      _(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), _(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), _(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Bt(e, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      _(e, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Bt(e, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      _(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function rs(e, t) {
  const n = _(e, "g", { class: `rv-status rv-status-${t}` }), s = [];
  switch (t) {
    case "active":
      _(e, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      _(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(_(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      _(e, "circle", { r: 8, class: "rv-chip" }, n), Bt(e, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      _(e, "circle", { r: 8, class: "rv-chip-strong" }, n), Bt(e, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      _(e, "circle", { r: 8, class: "rv-chip" }, n), Bt(e, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function Ye(e, t) {
  const n = _(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      _(e, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Bt(e, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      _(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Bt(e, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      _(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Bt(e, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function fv(e) {
  const t = _(e, "g", { class: "rv-open-sign" });
  _(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    _(e, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function pv(e) {
  const t = _(e, "g", { class: "rv-chevron" });
  return _(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), Bt(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const gv = 0.72, ce = { height: 19, pad: 16, overhang: 8 };
function Me(e, t) {
  return Math.ceil(t.width(e, P.badge)) + ce.pad;
}
function Qt(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function ve(e) {
  return 1 - (1 - gv) * e.dim;
}
function jt(e, t, n, s, o) {
  const i = Math.min(o, n / 2, s / 2);
  return `M${$(e + i)} ${$(t)}H${$(e + n - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n)} ${$(t + i)}V${$(t + s - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n - i)} ${$(t + s)}H${$(e + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e)} ${$(t + s - i)}V${$(t + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + i)} ${$(t)}Z`;
}
const Ut = {
  status: (e) => e === "busy" ? { w: 12, h: 7 } : e === "active" ? { w: 6, h: 6 } : { w: 8, h: 8 },
  mark: () => ({ w: 7.5, h: 7.5 }),
  open: { w: 8, h: 8 }
};
function Wh(e, t, n, s = 1) {
  const o = n.w * s, i = n.h * s;
  return { rect: { x: e - o, y: t - i, width: 2 * o, height: 2 * i }, radius: Math.min(o, i) };
}
function Ct(e) {
  return e.from === e.to ? [[e.from, 0], [e.to, 1]] : [[e.from, 1 - e.p], [e.to, e.p]];
}
const hs = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Qe {
  constructor(t, n, s = "rv-ring") {
    this.doc = t, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, n) {
    for (; this.paths.length < t.length; ) this.paths.push(_(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const i = t[o];
      if (!i) {
        H(s, 0);
        return;
      }
      const r = i.still ? hs.still : hs.start + hs.grow * i.phase, a = n(r);
      C(s, "d", a.d), C(s, "transform", a.transform ?? null), H(s, (i.still ? hs.alphaStill : hs.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class pe {
  constructor(t, n, s, o) {
    this.doc = t, this.order = s, this.build = o, this.group = _(t, "g", {}, n);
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
    C(this.group, "transform", `${Yt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || H(r.element, 0);
    this.shown = { x: n.x, y: n.y, scale: n.scale, keys: [...o.keys()] };
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (H(a.element, r), a.dots.forEach((l, c) => {
        const h = Math.sin(2 * Math.PI * (s - c * 0.16));
        C(l, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), H(l, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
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
    return r > 0 && a > 0 ? Wh(i.x + n, i.y + s, { w: r, h: a }, i.scale) : null;
  }
}
class Zn {
  constructor(t, n, s) {
    this.env = s, this.group = _(t, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const i = _(t, "g", {}, this.group), r = _(t, "rect", { class: "rv-badge-box", height: ce.height, y: -19 / 2, rx: ce.height / 2 }, i), a = _(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: is(P.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  shown = null;
  draw(t, n) {
    C(this.group, "transform", Yt(n.x, n.y, n.scale));
    const s = [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ], o = [];
    this.shown = { place: n, spans: o }, s.forEach(([i, r], a) => {
      const l = this.pills[a];
      if (!l) return;
      if (i === null || r <= 0) {
        H(l.root, 0);
        return;
      }
      l.value !== i && (l.value = i, l.text.textContent = i, l.width = Me(i, this.env.measure));
      const c = n.align === "end" ? ce.overhang - l.width : -8;
      C(l.box, "x", c), C(l.box, "width", l.width), C(l.text, "x", c + l.width / 2), H(l.root, r), o.push([c, c + l.width]);
    });
  }
  cover(t = 0, n = 0, s = 1) {
    const o = this.shown;
    if (!o || o.spans.length === 0 || s <= 0) return null;
    const { x: i, y: r, scale: a } = o.place, l = Math.min(...o.spans.map((u) => u[0])), c = Math.max(...o.spans.map((u) => u[1])), h = ce.height * a;
    return { rect: { x: i + t + l * a, y: r + n - h / 2, width: (c - l) * a, height: h }, radius: h / 2 };
  }
}
const mv = new Set("iljtf.,;:'|!()[]{} "), bv = new Set("mwMW@%");
function yv(e) {
  return e === " " || mv.has(e) ? 0.3 : bv.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const Rs = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let n = 0;
    for (const s of e) n += yv(s);
    return n * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function vv(e) {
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
  if (!t) return Rs;
  const n = t, s = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = rr(i), a = `${r}\0${o}`, l = s.get(a);
      if (l !== void 0) return l;
      n.font = r;
      const c = n.measureText(o).width;
      return s.set(a, c), c;
    }
  };
}
const ar = /* @__PURE__ */ new WeakMap();
function wv(e) {
  const t = e.fonts;
  typeof t?.addEventListener == "function" && t.addEventListener("loadingdone", () => ar.set(e, /* @__PURE__ */ new WeakMap()));
}
function xv(e, t) {
  let n = ar.get(e);
  n || (n = /* @__PURE__ */ new WeakMap(), ar.set(e, n), wv(e));
  let s = n.get(t);
  return s || (s = /* @__PURE__ */ new Map(), n.set(t, s)), s;
}
function kv(e, t, n = /* @__PURE__ */ new Map()) {
  const s = e.createElementNS(Lo, "svg");
  s.setAttribute("class", "rv-measure"), s.setAttribute("aria-hidden", "true"), s.setAttribute("style", "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none");
  const o = /* @__PURE__ */ new Map(), i = (a, l) => {
    let c = o.get(a);
    for (c || (c = [], o.set(a, c)); c.length <= l; ) {
      const h = e.createElementNS(Lo, "text");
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
      const c = rr(l), h = `${c}\0${a}`, u = n.get(h);
      if (u !== void 0) return u;
      if (!s.isConnected) return t.width(a, l);
      const d = i(c, 0);
      return typeof d.getComputedTextLength != "function" ? t.width(a, l) : (d.textContent = a, r(d, h, a, l));
    },
    many(a) {
      const l = new Array(a.length), c = /* @__PURE__ */ new Map();
      if (a.forEach(([p, g], m) => {
        const b = rr(g), v = `${b}\0${p}`, x = n.get(v);
        if (x !== void 0) l[m] = x;
        else {
          const y = c.get(v);
          y ? y.indices.push(m) : c.set(v, { value: p, font: g, f: b, indices: [m] });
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
        for (const v of g.indices) l[v] = b;
      }
      return l;
    }
  };
}
function Gh(e, t, n) {
  return n.many ? n.many(e.map((s) => [s, t])) : e.map((s) => n.width(s, t));
}
const $v = 1.5;
function he(e, t, n, s) {
  const o = e.split(/\s+/).filter((r) => r.length > 0);
  if (o.length === 0) return [""];
  const i = { words: o, font: t, maxWidth: n, start: 0, line: o[0], end: 1, candidates: [], lines: [] };
  for (; i.start < o.length; ) {
    if (i.end >= o.length) {
      i.lines.push(i.line);
      break;
    }
    i.candidates = Hh(i), Vh(i, Gh(i.candidates, t, s));
  }
  return i.lines;
}
function hn(e, t, n) {
  let s = 0;
  for (const o of Gh(e, t, n)) s = Math.max(s, o);
  return s;
}
function Hs(e, t) {
  if (!e.many) return;
  const n = [...t].filter(([s]) => s !== "");
  n.length > 0 && e.many(n);
}
function Hh(e) {
  const t = [];
  let n = e.line;
  for (let s = e.end; s < e.words.length && (n = `${n} ${e.words[s]}`, t.push(n), !(Rs.width(n, e.font) > e.maxWidth * $v)); s++)
    ;
  return t;
}
function Vh(e, t) {
  let n = 0;
  for (; n < e.candidates.length && t[n] <= e.maxWidth; ) n++;
  return n > 0 && (e.line = e.candidates[n - 1]), e.end += n, n === e.candidates.length && e.end < e.words.length ? !1 : (e.lines.push(e.line), e.start = e.end, e.start < e.words.length && (e.line = e.words[e.start], e.end = e.start + 1), e.start >= e.words.length);
}
function qr(e, t) {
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
      c.candidates = Hh(c);
      for (const h of c.candidates) i.push([h, c.font]);
      r.push(c);
    }
    if (i.length === 0) break;
    const a = e.many(i);
    let l = 0;
    o = [];
    for (const c of r) {
      const h = Vh(c, a.slice(l, l + c.candidates.length));
      l += c.candidates.length, h ? s.push(c) : o.push(c);
    }
  }
  Hs(e, s.flatMap((i) => i.lines.map((r) => [r, i.font])));
}
class te {
  constructor(t, n, s, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = _(t, "g", {}, n), this.text = _(t, "text", { class: s }, this.group);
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
      for (this.current = t, this.lines = t === null ? [] : he(t, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(_(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => dv(s, this.lines[o] ?? ""));
    }
    C(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      C(s, "x", n.x), C(s, "y", n.y + o * n.line + n.line / 2 + is(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(t, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(_(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          H(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - r / 2 : s.x - r, l = s.y + i * s.line + s.line / 2 + 0.5;
        C(o, "x1", a - 1), C(o, "x2", a + r + 1), C(o, "y1", l), C(o, "y2", l), H(o, t);
      });
    }
  }
  opacity(t) {
    H(this.group, t);
  }
  fill(t) {
    C(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const $t = { length: 8, half: 4.6, back: 1 }, Re = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Uh(e, t, n) {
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
function Mv(e) {
  const t = e.segments.map((g) => [...g]), n = t[t.length - 1], s = e.endDirection;
  n && (n[3] = { x: n[3].x - s.x * $t.length, y: n[3].y - s.y * $t.length }, n[2] = { x: n[2].x - s.x * $t.length * 0.5, y: n[2].y - s.y * $t.length * 0.5 });
  let o = "";
  t.forEach((g, m) => {
    m === 0 && (o += `M${$(g[0].x)} ${$(g[0].y)}`), o += `C${$(g[1].x)} ${$(g[1].y)} ${$(g[2].x)} ${$(g[2].y)} ${$(g[3].x)} ${$(g[3].y)}`;
  });
  const i = e.end, r = { x: i.x - s.x * ($t.length + $t.back), y: i.y - s.y * ($t.length + $t.back) }, a = { x: -s.y, y: s.x }, l = `M${$(i.x)} ${$(i.y)}L${$(r.x + a.x * $t.half)} ${$(r.y + a.y * $t.half)}L${$(r.x - a.x * $t.half)} ${$(r.y - a.y * $t.half)}Z`, c = Nh(e.segments, Re.samples);
  let h = 0, u = 1 / 0;
  c.forEach((g, m) => {
    const b = Math.hypot(g.x - e.mid.x, g.y - e.mid.y);
    b < u && (u = b, h = m);
  });
  const d = c[Math.max(0, h - 1)] ?? e.mid, f = c[Math.min(c.length - 1, h + 1)] ?? e.mid, p = new os(c);
  return { samples: c, line: o, arrow: l, mid: e.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Xr {
  constructor(t, n, s, o, i, r, a, l = "rv-edge") {
    this.doc = t, this.id = s, this.route = o, this.style = i, this.labelBox = r, this.geometry = Mv(o), this.root = _(t, "g", { class: l, "data-id": s }, n), this.highlight = _(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = _(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: _(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: _(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new te(t, this.root, "rv-edge-label", P.edgeLabel, a.measure)), this.extra = _(t, "g", {}, this.root), this.mark = new pe(t, this.root, De, (c, h) => ({ element: Ye(c, h), dots: [] })), this.status = new pe(t, this.root, Wr, (c, h) => h === "active" ? { element: pv(c), dots: [] } : h === "error" || h === "off" ? rs(c, h) : null);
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
      x: It(n.label.x, n.labelAside.x, s),
      y: It(n.label.y, n.labelAside.y, s),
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
    const o = t.visible * ve(t) * s;
    if (this.shown = o, H(this.root, o), o <= 0) return;
    H(this.highlight, n);
    const i = Qt(t.status, "active");
    Ct(t.mark).forEach(([d, f], p) => {
      const g = this.lines[p];
      g && (g.mark !== d && (g.mark = d, C(g.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), C(g.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), C(g.line, "style", i > 0 ? `stroke-width: ${$((this.style === "data" ? Re.dataWidth : Re.width) + Re.activeExtra * i)}px` : null), H(g.line, f), H(g.arrow, f));
    });
    const r = Qt(t.mark, "removed"), a = this.labelRect(1 - Qt(t.status, "idle")), l = this.labelBox?.markRoom ?? 0;
    Ct(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      if (!g) return;
      if (!a) {
        g.opacity(0);
        return;
      }
      const m = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, v = m ? a.x + l + (a.width - l - b) / 2 : a.x + l;
      g.set(d, { x: v, y: a.y, anchor: "start", width: b + 1, line: P.edgeLabel.line }), g.opacity(f), g.strike(r);
    });
    const c = a ? { x: a.x + Re.markInset, y: a.y + P.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: c.x, y: c.y, scale: a ? Re.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: Re.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(_(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Re.halo;
    this.rings.forEach((d, f) => {
      const p = t.pulses[f];
      if (!p) {
        H(d, 0);
        return;
      }
      C(d, "style", `stroke-width: ${$(p.still ? u.still : u.start + u.grow * p.phase)}px`), H(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ut = {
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
function ol(e, t) {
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
      const b = m[g.next++], v = o.get(b.to) ?? 0;
      v === 1 ? s.add(b.id) : v === 0 && (o.set(b.to, 1), p.push({ id: b.to, next: 0 }));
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
  for (let f = 0; f < Z.balancePasses; f++) {
    const p = f % 2 === 0 ? c.slice().reverse() : c;
    for (const g of p) {
      const m = r.get(g) ?? [], b = i.get(g) ?? [];
      if (m.length === 0 && b.length === 0) continue;
      const v = m.length > 0 ? Math.max(...m.map((M) => u.get(M) ?? 0)) + 1 : -1 / 0, x = b.length > 0 ? Math.min(...b.map((M) => u.get(M) ?? 0)) - 1 : 1 / 0;
      if (v > x) continue;
      const y = [...m.map((M) => (u.get(M) ?? 0) + 1), ...b.map((M) => (u.get(M) ?? 0) - 1)].sort((M, O) => M - O), w = y[Math.floor((y.length - 1) / 2)] ?? 0;
      u.set(g, Math.min(x, Math.max(v, w)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function Bh(e, t = "units") {
  const n = e.nodes.map((S) => S.id), s = new Set(n), o = new Set(e.groups.map((S) => S.id)), i = /* @__PURE__ */ new Map();
  for (const S of e.nodes) i.set(S.id, t === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const r = e.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], l = /* @__PURE__ */ new Set();
  for (const S of e.nodes) {
    const A = i.get(S.id);
    l.has(A) || (l.add(A), a.push(A));
  }
  const c = [];
  for (const S of r) {
    const A = i.get(S.from), T = i.get(S.to);
    A !== T && c.push({ id: S.id, from: A, to: T });
  }
  const h = ol(a, c), u = /* @__PURE__ */ new Set();
  for (const S of c)
    u.add(S.from), u.add(S.to);
  const d = a.filter((S) => !u.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([T]) => u.has(T)).map(([, T]) => T)) + 1, A = u.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((T, R) => h.rank.set(T, R % Math.max(1, A)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const A = e.nodes.filter((I) => i.get(I.id) === S).map((I) => I.id), T = new Set(A), R = r.filter((I) => T.has(I.from) && T.has(I.to)).map((I) => ({ id: I.id, from: I.from, to: I.to })), j = ol(A, R);
    let W = 0;
    for (const I of A) {
      const tt = j.rank.get(I) ?? 0;
      p.set(I, tt), W = Math.max(W, tt);
    }
    f.set(S, W + 1);
  }
  const g = /* @__PURE__ */ new Map();
  for (const S of a) {
    const A = h.rank.get(S) ?? 0;
    g.set(A, Math.max(g.get(A) ?? 1, f.get(S) ?? 1));
  }
  const m = /* @__PURE__ */ new Map(), b = [];
  let v = 0;
  for (const S of [...g.keys()].sort((A, T) => A - T))
    m.set(S, v), v > 0 && b.push(v), v += g.get(S) ?? 1;
  const x = /* @__PURE__ */ new Map();
  for (const S of n) {
    const A = i.get(S);
    x.set(S, (m.get(h.rank.get(A) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const y = /* @__PURE__ */ new Set();
  for (const S of r) (x.get(S.from) ?? 0) > (x.get(S.to) ?? 0) && y.add(S.id);
  const w = Math.max(0, v - 1);
  if (t === "units") return { rank: x, reversed: y, breaks: b, maxRank: w };
  const M = /* @__PURE__ */ new Map();
  for (const S of e.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const A = x.get(S.id) ?? 0, T = M.get(S.group);
    M.set(S.group, T ? [Math.min(T[0], A), Math.max(T[1], A)] : [A, A]);
  }
  const O = [];
  for (let S = 1; S <= w; S++) [...M.values()].some(([A, T]) => A < S && S <= T) || O.push(S);
  return { rank: x, reversed: y, breaks: O, maxRank: w };
}
function An(e, t) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(e) && n(t) ? Z.nodeGap : n(e) || n(t) ? (Z.nodeGap + Z.dummyGap) / 2 : Z.dummyGap;
}
function Sv(e) {
  const t = e.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((k) => k.id));
  for (const { node: k, layer: L } of e.nodes) {
    const G = t ? k.height : k.width, D = { key: `n:${k.id}`, kind: "node", layer: L, c: G, m: t ? k.width : k.height, anchor: G / 2, group: k.group !== null && o.has(k.group) ? k.group : null, node: k, pos: 0, offset: 0 };
    n.push(D), s.set(D.key, D);
  }
  for (const k of e.anchors) {
    const L = Math.max(Z.thin, Z.corridorShare * k.corridor), G = { key: k.key, kind: "anchor", layer: k.layer, c: L, m: 0, anchor: L / 2, group: null, pos: 0, offset: 0, ...k.pin ? { pin: k.pin } : {} };
    n.push(G), s.set(G.key, G);
  }
  const i = /* @__PURE__ */ new Map();
  for (const k of n) {
    if (k.group === null) continue;
    const L = i.get(k.group);
    i.set(k.group, L ? { first: Math.min(L.first, k.layer), last: Math.max(L.last, k.layer) } : { first: k.layer, last: k.layer });
  }
  const r = Math.min(0, ...n.map((k) => k.layer));
  for (const k of e.groups)
    i.has(k.id) || (n.push({ key: `h:${k.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: k.id, pos: 0, offset: 0 }), i.set(k.id, { first: r, last: r }));
  const a = [];
  for (const k of e.edges) {
    const L = s.get(k.from), G = s.get(k.to);
    if (!L || !G || L.layer >= G.layer) continue;
    const D = k.edge, U = L.group, F = G.group, V = L.layer, ct = G.layer, dt = (V + ct) / 2;
    let Pt = V + 1;
    for (let St = V + 1; St < ct; St += 2) Math.abs(St - dt) < Math.abs(Pt - dt) && (Pt = St);
    const Wt = [L];
    let ge = null, Fe = null;
    const ee = Math.max(Z.lineHalf, Z.corridorShare * 0.5 * D.corridor);
    for (let St = V + 1; St < ct; St++) {
      let re = null;
      const _n = U !== null ? i.get(U) : void 0, dn = F !== null ? i.get(F) : void 0;
      if (U !== null && U === F) re = U;
      else {
        const we = _n !== void 0 && St <= _n.last, as = dn !== void 0 && St >= dn.first;
        we && as ? re = St - V <= ct - St ? U : F : we ? re = U : as && (re = F);
      }
      let We;
      if (St === Pt && k.labelled && D.label) {
        const we = D.labelGap + D.statusRoom;
        We = t ? { key: `l:${D.id}`, kind: "label", layer: St, c: D.label.height + we + ee, m: D.label.width + 2 * Z.labelPadMain, anchor: D.label.height + we, group: re, pos: 0, offset: 0 } : { key: `l:${D.id}`, kind: "label", layer: St, c: ee + we + D.label.width, m: D.label.height + 2 * Z.labelPadMain, anchor: ee, group: re, pos: 0, offset: 0 }, ge = We;
      } else {
        const we = Math.max(Z.thin, Z.corridorShare * D.corridor);
        We = { key: `d:${D.id}:${String(St)}`, kind: "dummy", layer: St, c: we, m: 0, anchor: we / 2, group: re, pos: 0, offset: 0 };
      }
      St === Pt && (Fe = We), n.push(We), Wt.push(We);
    }
    Wt.push(G), a.push({ id: D.id, edge: D, elements: Wt, labelEl: ge, midEl: Fe ?? L });
  }
  const l = new Map(e.groups.map((k) => [k.id, k.labelWidth])), c = e.flip === !0 && !t, h = t || c ? 0 : Z.groupHeader, u = c ? Z.groupHeader : 0;
  if (!t)
    for (const [k, L] of i) {
      const G = c ? a.some((U) => U.elements.some((F, V) => V + 1 < U.elements.length && F.layer === L.last && F.group === k && U.elements[V + 1].group !== k)) : a.some((U) => U.elements.some((F, V) => V > 0 && F.layer === L.first && F.group === k && U.elements[V - 1].group !== k)), D = c ? L.last : L.first;
      G && n.push({ key: `t:${k}`, kind: "title", layer: D, c: l.get(k) ?? 0, m: 0, anchor: 0, group: k, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((k) => k.layer)), f = Math.max(...n.map((k) => k.layer));
  for (const [k, L] of i)
    for (let G = L.first; G <= L.last; G++)
      n.some((D) => D.layer === G && D.group === k) || n.push({ key: `h:${k}:${String(G)}`, kind: "hold", layer: G, c: 0, m: 0, anchor: 0, group: k, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const k of n) p[k.layer - d]?.push(k);
  const g = (k) => k - d, m = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map(), x = (k, L, G) => {
    let D = v.get(k);
    D || (D = /* @__PURE__ */ new Map(), v.set(k, D)), D.set(L, G);
  };
  for (const k of a)
    for (let L = 0; L + 1 < k.elements.length; L++) {
      const G = k.elements[L], D = k.elements[L + 1];
      b.set(G, [...b.get(G) ?? [], D]), m.set(D, [...m.get(D) ?? [], G]);
      const U = G.kind !== "node" && D.kind !== "node" ? 8 : G.kind !== "node" || D.kind !== "node" ? 2 : 1;
      x(G, D, U), x(D, G, U);
    }
  const y = e.nodes.map(({ node: k }) => s.get(`n:${k.id}`)).filter((k) => k !== void 0);
  Tv(p, m, b, y, a);
  const w = /* @__PURE__ */ new Map();
  for (const [k, L] of i) w.set(k, { group: k, first: L.first, last: L.last, members: n.filter((G) => G.group === k), size: 0, top: 0 });
  Av(p, a, w, g), Pv(a);
  for (const k of w.values()) Rv(k, p, g, m, b, v, t, l.get(k.group) ?? 0);
  Cv(p, w, m, b, v);
  const M = (k) => {
    if (k.group !== null) {
      const L = w.get(k.group);
      if (L) return L.top + k.offset;
    }
    return k.pos;
  };
  Iv(a, p, g, w, M);
  const O = jv(a, M), S = /* @__PURE__ */ new Map();
  for (const k of a) {
    const L = k.elements[0], G = k.elements[k.elements.length - 1], D = [{ layer: L.layer, m: 0, c: O.get(`out:${k.id}`) ?? M(L) + L.anchor, el: L, side: "start" }];
    for (let U = 1; U + 1 < k.elements.length; U++) {
      const F = k.elements[U], V = M(F) + F.anchor;
      F.kind === "label" ? D.push({ layer: F.layer, m: 0, c: V, el: F, side: "start" }, { layer: F.layer, m: 0, c: V, el: F, side: "end" }) : D.push({ layer: F.layer, m: 0, c: V, el: F, side: "through" });
    }
    D.push({ layer: G.layer, m: 0, c: O.get(`in:${k.id}`) ?? M(G) + G.anchor, el: G, side: "end" });
    for (let U = 1; U < D.length; U++) {
      const F = D[U], V = D[U - 1];
      (F.el.kind === "dummy" && Math.abs(F.c - V.c) < Z.snap || Math.abs(F.c - V.c) < 0.5) && (F.c = V.c);
    }
    for (let U = D.length - 2; U > 0; U--) {
      const F = D[U], V = D[U + 1];
      F.el.kind === "dummy" && Math.abs(F.c - V.c) < Z.snap && (F.c = V.c);
    }
    for (let U = 1; U < D.length; U++) {
      const F = D[U], V = D[U - 1];
      F.el.kind === "node" && Math.abs(F.c - V.c) < 2 && (F.c = V.c);
    }
    S.set(k.id, D);
  }
  const A = [];
  for (const [k, L] of S)
    for (let G = 0; G + 1 < L.length; G++) {
      const D = L[G], U = L[G + 1];
      D.layer === U.layer || Math.abs(D.c - U.c) < 0.5 || A.push({ chain: k, index: G, layer: D.layer, a: D, b: U, lo: 0, hi: 0, lane: 0 });
    }
  const T = /* @__PURE__ */ new Map();
  for (const k of A) T.set(k.layer, [...T.get(k.layer) ?? [], k]);
  const R = /* @__PURE__ */ new Map(), j = (k, L) => k.el.kind === "node" ? L === "start" ? Z.startClear : Z.endClear : k.el.kind === "label" ? Z.corner : 0;
  for (const [k, L] of T) {
    const G = _v(L.map((U) => [Math.min(U.a.c, U.b.c) - Z.laneGap / 2, Math.max(U.a.c, U.b.c) + Z.laneGap / 2]));
    let D = Math.max(...L.map((U) => j(U.a, "start") + j(U.b, "end"))) + 2 * Z.corner + (G - 1) * Z.laneGap;
    for (const U of w.values())
      U.last === k && (D += Z.groupPad + Z.bendClear + u), U.first === k + 1 && (D += Z.groupPad + Z.bendClear + h);
    R.set(g(k + 1), D);
  }
  const W = p.map((k) => Math.max(0, ...k.map((L) => L.m))), I = /* @__PURE__ */ new Map(), tt = /* @__PURE__ */ new Map();
  for (const k of w.values())
    I.set(k.group, Z.groupPad + h), tt.set(k.group, Z.groupPad + u);
  const st = [...w.values()].map((k) => ({ ...k, first: g(k.first), last: g(k.last) })), lt = [];
  for (const k of a) {
    const L = k.elements[0], G = k.elements[k.elements.length - 1], D = k.edge.run ?? 0;
    D > 0 && L.kind === "node" && G.kind === "node" && lt.push({ a: g(L.layer), b: g(G.layer), half: (L.m + G.m) / 2, run: D });
  }
  let it = al(p, W, st, I, tt, t, R, lt);
  if (t) {
    let k = !1;
    for (const L of st) {
      const G = rl(L, it, W, tt) - il(L, it, W, I), D = (l.get(L.group) ?? 0) + 2 * Z.groupPad;
      if (G < D) {
        const U = (D - G) / 2;
        I.set(L.group, (I.get(L.group) ?? 0) + U), tt.set(L.group, (tt.get(L.group) ?? 0) + U), k = !0;
      }
    }
    k && (it = al(p, W, st, I, tt, t, R, lt));
  }
  const nt = (k) => it[g(k.layer)] ?? 0, ft = /* @__PURE__ */ new Map();
  for (const k of y) ft.set(k.node?.id ?? k.key, { m: nt(k) - k.m / 2, c: M(k), mw: k.m, cw: k.c });
  const X = /* @__PURE__ */ new Map();
  for (const k of st) {
    const L = il(k, it, W, I), G = rl(k, it, W, tt);
    let D = 1 / 0, U = -1 / 0;
    for (const dt of k.members) {
      if (dt.kind === "hold" || dt.kind === "title") continue;
      const Pt = it[g(dt.layer)] ?? 0;
      D = Math.min(D, Pt - dt.m / 2), U = Math.max(U, Pt + dt.m / 2);
    }
    let F = D === 1 / 0 ? L : D - Z.groupPad - h, V = U === -1 / 0 ? G : U + Z.groupPad + u;
    const ct = t ? (l.get(k.group) ?? 0) + 2 * Z.groupPad : 0;
    if (V - F < ct) {
      const dt = (ct - (V - F)) / 2;
      F = Math.max(L, F - dt), V = Math.min(G, Math.max(V + dt, F + ct));
    }
    X.set(k.group, { m: F, c: k.top, mw: V - F, cw: k.size });
  }
  for (const k of S.values())
    for (const L of k) {
      const G = L.el, D = nt(G), U = G.node?.attach, F = L.c - M(G);
      G.kind === "node" ? L.m = L.side === "start" ? D + G.m / 2 - (U?.far(F, G.c) ?? 0) : D - G.m / 2 + (U?.near(F, G.c) ?? 0) : G.kind === "label" ? L.m = L.side === "start" ? D - G.m / 2 : D + G.m / 2 : L.m = D;
    }
  const K = /* @__PURE__ */ new Map();
  for (const k of a) for (const L of k.elements) L.kind !== "node" && K.set(L, k.id);
  const Ot = [...X.values()];
  for (const k of A) {
    const L = Math.min(k.a.c, k.b.c) - Z.bendClear, G = Math.max(k.a.c, k.b.c) + Z.bendClear, D = (V, ct) => ct > L && V < G;
    let U = k.a.m, F = k.b.m;
    k.a.el.kind === "node" ? U = nt(k.a.el) + k.a.el.m / 2 + Z.startClear : k.a.el.kind === "label" && (U = k.a.m + Z.corner), k.b.el.kind === "node" ? F = nt(k.b.el) - k.b.el.m / 2 - Z.endClear : k.b.el.kind === "label" && (F = k.b.m - Z.corner);
    for (const V of p[g(k.a.layer)] ?? [])
      V === k.a.el || V.kind !== "node" && V.kind !== "label" || K.get(V) === k.chain || D(M(V), M(V) + V.c) && (U = Math.max(U, nt(V) + V.m / 2 + Z.bendClear));
    for (const V of p[g(k.b.layer)] ?? [])
      V === k.b.el || V.kind !== "node" && V.kind !== "label" || K.get(V) === k.chain || D(M(V), M(V) + V.c) && (F = Math.min(F, nt(V) - V.m / 2 - Z.bendClear));
    for (const V of Ot) {
      if (!D(V.c, V.c + V.cw)) continue;
      const ct = V.m, dt = V.m + V.mw;
      ct > k.a.m && ct < k.b.m && (F = Math.min(F, ct - Z.bendClear)), dt > k.a.m && dt < k.b.m && (U = Math.max(U, dt + Z.bendClear));
    }
    if (F - U < 2) {
      const V = (it[g(k.a.layer)] ?? 0) + (W[g(k.a.layer)] ?? 0) / 2, ct = (it[g(k.b.layer)] ?? 0) - (W[g(k.b.layer)] ?? 0) / 2, dt = Math.min(k.b.m - 1, Math.max(k.a.m + 1, (V + ct) / 2));
      U = dt - 1, F = dt + 1;
    }
    k.lo = U, k.hi = F;
  }
  for (const k of T.values()) Ev(k);
  const J = /* @__PURE__ */ new Map();
  for (const k of a) {
    const L = S.get(k.id) ?? [], G = /* @__PURE__ */ new Map();
    for (const ee of A) ee.chain === k.id && G.set(ee.index, ee.lane);
    const D = [];
    L.forEach((ee, St) => {
      D.push({ m: ee.m, c: ee.c });
      const re = G.get(St), _n = L[St + 1];
      re !== void 0 && _n && D.push({ m: re, c: ee.c }, { m: re, c: _n.c });
    });
    const U = yo(bo(D));
    let F = null, V = null;
    const ct = k.edge.label;
    if (ct && k.labelEl) {
      const ee = nt(k.labelEl), St = M(k.labelEl) + k.labelEl.anchor;
      t ? (F = { m: ee - ct.width / 2, c: St - k.edge.labelGap - ct.height, mw: ct.width, cw: ct.height }, V = { ...F, c: F.c - k.edge.statusRoom }) : (F = { m: ee - ct.height / 2, c: St + k.edge.labelGap, mw: ct.height, cw: ct.width }, V = { ...F, c: F.c + k.edge.statusRoom });
    }
    const dt = L[0], Pt = L[L.length - 1], Wt = k.midEl, ge = L.find((ee) => ee.el === Wt), Fe = Wt === k.elements[0] || !ge ? { m: dt.m, c: dt.c } : { m: nt(Wt), c: ge.c };
    J.set(k.id, { cubics: U, first: { m: dt.m, c: dt.c }, last: { m: Pt.m, c: Pt.c }, label: F, labelAside: V, mid: Fe });
  }
  let et = 1 / 0, z = -1 / 0, B = 1 / 0, rt = -1 / 0;
  const Q = (k) => {
    et = Math.min(et, k.m), z = Math.max(z, k.m + k.mw), B = Math.min(B, k.c), rt = Math.max(rt, k.c + k.cw);
  };
  for (const k of ft.values()) Q(k);
  for (const k of X.values()) Q(k);
  for (const k of J.values()) {
    for (const L of k.cubics) for (const G of L) Q({ m: G.m, c: G.c, mw: 0, cw: 0 });
    k.label && Q(k.label), k.labelAside && Q(k.labelAside);
  }
  for (const k of p) for (const L of k) L.kind === "anchor" && Q({ m: nt(L), c: M(L), mw: 0, cw: L.c });
  return et === 1 / 0 && (et = 0, z = 0, B = 0, rt = 0), { nodes: ft, groups: X, chains: J, extent: { m0: et, m1: z, c0: B, c1: rt } };
}
function _v(e) {
  const t = [];
  for (const [o, i] of e) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let n = 0, s = 0;
  for (const [, o] of t)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function Ev(e) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], n = e.slice().sort((i, r) => t(i)[0] - t(r)[0]), s = [];
  let o = -1 / 0;
  for (const i of n) {
    const [r, a] = t(i), l = s[s.length - 1];
    l && r < o + Z.laneGap ? (l.push(i), o = Math.max(o, a)) : (s.push([i]), o = a);
  }
  for (const i of s) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), l = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), c = [...a, ...l], h = Math.max(...c.map((f) => f.lo)), u = Math.min(...c.map((f) => f.hi)), d = c.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(Z.laneGap * 1.5, f / (d - 1)) : 0, g = (h + u) / 2;
      c.forEach((m, b) => {
        m.lane = d === 1 ? (m.lo + m.hi) / 2 : g + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of c) f.lane = (f.lo + f.hi) / 2;
  }
}
function bo(e) {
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
function il(e, t, n, s) {
  return (t[e.first] ?? 0) - (n[e.first] ?? 0) / 2 - (s.get(e.group) ?? 0);
}
function rl(e, t, n, s) {
  return (t[e.last] ?? 0) + (n[e.last] ?? 0) / 2 + (s.get(e.group) ?? 0);
}
function al(e, t, n, s, o, i, r, a = []) {
  const l = [], c = i ? Z.minRankGapRight : Z.minRankGapDown;
  let h = 0;
  for (let u = 0; u < e.length; u++) {
    if (u === 0) {
      l.push(0);
      continue;
    }
    let d = Z.layerGap;
    const f = e[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (c - (t[f] ?? 0)) / 2, r.get(u) ?? 0);
    for (const p of n)
      p.first === u && (d = Math.max(d, (s.get(p.group) ?? 0) + Z.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + Z.frameClear));
    h += (t[u - 1] ?? 0) / 2 + d + (t[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (l[p.a] ?? 0) + p.half + p.run));
    l.push(h);
  }
  return l;
}
function Ov(e, t, n) {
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
function ll(e, t) {
  let n = 0;
  for (let s = 0; s + 1 < e.length; s++) n += Ov(e, t, s);
  return n;
}
function no(e, t) {
  let n = 0;
  for (const s of e) for (const o of t) s > o && n++;
  return n;
}
function Tv(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const g = [p];
    for (; g.length > 0; ) {
      const m = g.pop();
      if (i.has(m)) continue;
      i.set(m, r++);
      const b = n.get(m) ?? [];
      for (let v = b.length - 1; v >= 0; v--) g.push(b[v]);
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
        const v = g.get(b.group) ?? { sum: 0, n: 0 };
        v.sum += p(b), v.n += 1, g.set(b.group, v);
      }
    for (const [m, b] of g) l.set(m, b.sum / b.n);
  }, h = (p) => i.get(p) ?? 0;
  c(h);
  for (let p = 0; p < e.length; p++) e[p] = cl(e[p] ?? [], h, l);
  let u = e.map((p) => p.slice()), d = ll(e, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const g = p % 2 === 0, m = /* @__PURE__ */ new Map();
    for (const y of e) y.forEach((w, M) => m.set(w, y.length > 1 ? M / (y.length - 1) : 0.5));
    const b = g ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const y of b) {
      const w = e[y] ?? [], M = (S) => {
        const T = ((g ? t.get(S) : n.get(S)) ?? []).map((R) => m.get(R)).filter((R) => R !== void 0);
        return T.length === 0 ? m.get(S) ?? 0 : T.reduce((R, j) => R + j, 0) / T.length;
      }, O = new Map(w.map((S) => [S, M(S)]));
      e[y] = cl(w, (S) => O.get(S) ?? 0, l), e[y]?.forEach((S, A, T) => m.set(S, T.length > 1 ? A / (T.length - 1) : 0.5));
    }
    const v = /* @__PURE__ */ new Map();
    for (const y of e) y.forEach((w, M) => v.set(w, y.length > 1 ? M / (y.length - 1) : 0.5));
    c((y) => v.get(y) ?? 0), zv(e, t, n);
    const x = ll(e, n);
    x < d ? (d = x, u = e.map((y) => y.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = u[p] ?? [];
}
function zv(e, t, n) {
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
          const d = o(h, t), f = o(u, t), p = o(h, n), g = o(u, n), m = no(d, f) + no(p, g);
          no(f, d) + no(g, p) < m && (l[c] = u, l[c + 1] = h, s.set(h, c + 1), s.set(u, c), r = !0);
        }
    }
    if (!r) break;
  }
}
function cl(e, t, n) {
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
function Av(e, t, n, s) {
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
function qh(e, t) {
  const n = e?.reserve;
  return n ? t === "near" ? [Math.max(Z.portEdge, n.nearStart), Math.max(Z.portEdge, n.nearEnd)] : [Math.max(Z.portEdge, n.farStart), Math.max(Z.portEdge, n.farEnd)] : [Z.portEdge, Z.portEdge];
}
function Xh(e, t) {
  return Math.max(Z.portGap, Math.min(Z.portCorridorMax, e + t));
}
function Pv(e) {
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
      const [c, h] = qh(s.node, r), u = Math.max(0, ...a);
      i = Math.max(i, c + h + (l - 1) * Xh(u, u) + (l > 1 ? 0 : 2 * Z.portEdge));
    }
    i > s.c + 0.01 && (s.c = Math.ceil(i / 2) * 2, s.anchor = s.c / 2);
  }
}
function Rv(e, t, n, s, o, i, r, a) {
  const l = new Set(e.members), c = [];
  for (let v = e.first; v <= e.last; v++) c.push((t[n(v)] ?? []).filter((x) => l.has(x)));
  for (const v of c) {
    let x = 0;
    v.forEach((y, w) => {
      w > 0 && (x += An(v[w - 1], y)), y.offset = x, x += y.c;
    });
  }
  for (let v = 0; v < 30; v++) {
    const x = v % 2 === 0 ? c : c.slice().reverse();
    for (const y of x)
      y.forEach((w, M) => {
        if (w.kind === "title") return;
        const O = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((W) => l.has(W));
        let S = w.offset;
        if (O.length > 0) {
          let W = 0, I = 0;
          for (const tt of O) {
            const st = i.get(w)?.get(tt) ?? 1;
            W += st * (tt.offset + tt.anchor), I += st;
          }
          S = W / I - w.anchor;
        }
        const A = y[M - 1], T = y[M + 1], R = A ? A.offset + A.c + An(A, w) : -1 / 0, j = T ? T.offset - w.c - An(w, T) : 1 / 0;
        w.offset = Math.min(Math.max(S, R), Math.max(R, j));
      });
  }
  const h = c.find((v) => v.some((x) => x.kind === "title")), u = h?.find((v) => v.kind === "title");
  if (h && u) {
    const v = e.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    u.offset = v.length > 0 ? Math.min(...v.map((w) => w.offset)) : 0;
    let x = u.offset + u.c, y = u;
    for (const w of h)
      w === u || w.kind === "hold" || (w.offset = Math.max(w.offset, x + An(y, w)), x = w.offset + w.c, y = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const v of e.members)
    v.kind !== "hold" && (d = Math.min(d, v.offset), f = Math.max(f, v.offset + v.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = Z.groupPad + (r ? Z.groupHeader : 0);
  let g = f - d;
  const m = r ? Z.groupHeader : a;
  let b = 0;
  g < m && (b = (m - g) / 2, g = m);
  for (const v of e.members) v.offset = v.kind === "hold" ? p + b : v.offset - d + p + b;
  e.size = p + g + Z.groupPad;
}
function Cv(e, t, n, s, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const b of t.values()) {
    const v = { kind: "block", block: b, top: 0 };
    i.push(v);
    for (const x of b.members) r.set(x, v);
  }
  for (const b of e)
    for (const v of b) {
      if (r.has(v)) continue;
      const x = { kind: "el", el: v, top: 0 };
      i.push(x), r.set(v, x);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
  for (const b of i)
    l.set(b, /* @__PURE__ */ new Map()), c.set(b, /* @__PURE__ */ new Map());
  for (const b of e)
    for (let v = 0; v + 1 < b.length; v++) {
      const x = b[v], y = b[v + 1], w = r.get(x), M = r.get(y);
      if (w === M) continue;
      const O = w.kind === "block" || M.kind === "block" ? Z.blockGap : An(x, y), S = c.get(w)?.get(M) ?? -1 / 0;
      O > S && (c.get(w)?.set(M, O), l.get(M)?.set(w, O));
    }
  const h = new Map(i.map((b) => [b, l.get(b)?.size ?? 0])), u = i.filter((b) => h.get(b) === 0), d = [];
  for (; u.length > 0; ) {
    const b = u.shift();
    d.push(b);
    for (const v of c.get(b)?.keys() ?? []) {
      const x = (h.get(v) ?? 0) - 1;
      h.set(v, x), x === 0 && u.push(v);
    }
  }
  if (d.length < i.length) {
    const b = new Set(d);
    for (const v of i) b.has(v) || d.push(v);
  }
  for (const b of d) {
    let v = 0;
    for (const [x, y] of l.get(b) ?? []) v = Math.max(v, x.top + a(x) + y);
    b.top = v;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, v] of r) f.set(b, v.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of i) {
    const v = [], x = b.kind === "el" ? [b.el] : b.block.members;
    for (const y of x)
      for (const w of [...n.get(y) ?? [], ...s.get(y) ?? []]) {
        const M = r.get(w);
        !M || M === b || v.push({ own: f.get(y) ?? 0, other: M, otherRel: f.get(w) ?? 0, w: o.get(y)?.get(w) ?? 1 });
      }
    p.set(b, v);
  }
  const g = /* @__PURE__ */ new Map();
  for (const b of i) g.set(b, { preds: [...l.get(b) ?? []], succs: [...c.get(b) ?? []] });
  const m = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const v = b % 2 === 0 ? d : m;
    let x = 0;
    for (const y of v) {
      const w = p.get(y) ?? [];
      if (w.length === 0) continue;
      let M = 0, O = 0;
      for (const W of w)
        M += W.w * (W.other.top + W.otherRel - W.own), O += W.w;
      const S = M / O;
      let A = -1 / 0, T = 1 / 0;
      const R = g.get(y);
      for (const [W, I] of R?.preds ?? []) A = Math.max(A, W.top + a(W) + I);
      for (const [W, I] of R?.succs ?? []) T = Math.min(T, W.top - a(y) - I);
      A > T && (T = A);
      const j = Math.min(Math.max(S, A), T);
      x = Math.max(x, Math.abs(j - y.top)), y.top = j;
    }
    if (x < 0.05 && b > 4) break;
  }
  for (const b of i)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function Iv(e, t, n, s, o) {
  const i = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return u ? u.top + u.size + Z.blockGap : o(c) + c.c + An(c, h);
  }, r = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return u ? u.top - Z.blockGap : o(c) - An(h, c);
  }, a = (c, h) => {
    const u = t[n(c.layer)] ?? [], d = u.indexOf(c), f = u[d - 1], p = u[d + 1], g = o(c) + h;
    if (f && i(f, c) > g + 0.01 || p && g + c.c > r(p, c) + 0.01) return !1;
    const m = c.group !== null ? s.get(c.group) : void 0;
    if (m) {
      const b = c.offset + h;
      if (b < Z.groupPad - 0.01 || b + c.c > m.size - Z.groupPad + 0.01) return !1;
      c.offset = b;
    } else c.pos += h;
    return !0;
  }, l = (c) => c.kind === "node" ? o(c) + (c.node?.attach?.centre(c.c) ?? c.c / 2) : o(c) + c.anchor;
  for (let c = 0; c < 3; c++)
    for (const h of e)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [l(h.elements[u - 1]) - f, l(h.elements[u + 1]) - f].filter((g) => Math.abs(g) > 0.01 && Math.abs(g) < Z.straightReach).sort((g, m) => Math.abs(g) - Math.abs(m));
        for (const g of p) if (a(d, g)) break;
      }
}
function jv(e, t) {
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
      l.sort((O, S) => O.other - S.other || O.key.localeCompare(S.key));
      const c = t(i), [h, u] = qh(i.node, a), d = i.node?.span?.(a, i.c), f = c + (d ? d[0] : h), p = c + (d ? d[1] : i.c - u), g = Math.min(Math.max(f, c + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), m = l.length;
      if (m === 1) {
        const O = l[0];
        n.set(O.key, g);
        continue;
      }
      const b = [];
      for (let O = 0; O + 1 < m; O++) b.push(Math.max(Z.portSpread, Xh(l[O].corridor, l[O + 1].corridor)));
      const v = b.reduce((O, S) => O + S, 0), x = v > 0 ? Math.min(1, Math.max(0, p - f) / v) : 0, y = v * x;
      let w = g - y / 2;
      w < f && (w = f), w + y > p && (w = Math.max(f, p - y));
      let M = w;
      l.forEach((O, S) => {
        n.set(O.key, M), M += (b[S] ?? 0) * x;
      });
    }
  return n;
}
function hl(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const so = 0.5523;
function yo(e) {
  const t = [];
  if (e.length < 2) return t;
  let n = e[0];
  for (let s = 1; s < e.length; s++) {
    const o = e[s], i = e[s + 1];
    if (!i) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && t.push(hl(n, o));
      break;
    }
    const r = e[s - 1], a = Math.hypot(o.m - r.m, o.c - r.c), l = Math.hypot(i.m - o.m, i.c - o.c), c = Math.min(Z.corner, a / 2, l / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, u = { m: (i.m - o.m) / (l || 1), c: (i.c - o.c) / (l || 1) }, d = { m: o.m - h.m * c, c: o.c - h.c * c }, f = { m: o.m + u.m * c, c: o.c + u.c * c };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && t.push(hl(n, d)), c > 0.01 && t.push([d, { m: d.m + h.m * c * so, c: d.c + h.c * c * so }, { m: f.m - u.m * c * so, c: f.c - u.c * c * so }, f]), n = f;
  }
  return t;
}
function lr(e, t) {
  return Math.max(0, e.bands.findIndex(([n, s]) => t >= n && t <= s));
}
function Lv(e) {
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
function cr(e, t, n) {
  const s = e.direction === "right", o = new Set(e.nodes.map((z) => z.id)), r = e.edges.filter((z) => o.has(z.from) && o.has(z.to) && z.from !== z.to).map((z) => {
    const B = t.reversed.has(z.id), rt = B ? z.to : z.from, Q = B ? z.from : z.to;
    return { edge: z, u: rt, v: Q, reversed: B, bu: lr(n, t.rank.get(rt) ?? 0), bv: lr(n, t.rank.get(Q) ?? 0) };
  }), a = r.filter((z) => z.bu !== z.bv), l = (z) => z.bv === z.bu + 1, c = [];
  n.bands.forEach(([z, B], rt) => {
    const Q = a.some((F) => F.bv === rt) ? 1 : 0, k = { right: s, flip: n.bands.length > 1 && rt % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, L = /* @__PURE__ */ new Set();
    for (const F of e.nodes) {
      const V = t.rank.get(F.id) ?? 0;
      V < z || V > B || (L.add(F.id), k.nodes.push({ node: F, layer: 2 * (V - z + Q) }));
    }
    const G = new Set(e.nodes.filter((F) => L.has(F.id) && F.group !== null).map((F) => F.group));
    k.groups = e.groups.filter((F) => G.has(F.id) || rt === 0 && !e.nodes.some((V) => V.group === F.id));
    const D = 2 * (B - z + Q + 1), U = (F) => 2 * ((t.rank.get(F) ?? 0) - z + Q);
    for (const F of r)
      if (F.bu === rt && F.bv === rt) k.edges.push({ edge: F.edge, from: `n:${F.u}`, to: `n:${F.v}`, labelled: !0 });
      else if (F.bu === rt) {
        const V = `x:${F.edge.id}`, ct = l(F);
        k.anchors.push({ key: V, layer: ct ? U(F.u) + 2 : D, corridor: F.edge.corridor, ...ct ? { pin: "last" } : {} }), k.edges.push({ edge: F.edge, from: `n:${F.u}`, to: V, labelled: !0 });
      } else if (F.bv === rt) {
        const V = `e:${F.edge.id}`, ct = l(F);
        k.anchors.push({ key: V, layer: ct ? U(F.v) - 2 : 0, corridor: F.edge.corridor, ...ct ? { pin: "first" } : {} }), k.edges.push({ edge: F.edge, from: V, to: `n:${F.v}`, labelled: !1 });
      }
    c.push(Sv(k));
  });
  const h = n.bands.length > 1;
  for (let z = 1; z < c.length; z += 2) h && (c[z] = Lv(c[z]));
  const u = (z) => z % 2 === 0 ? "high" : "low", d = (z) => z % 2 === 0 ? "low" : "high", f = (z) => u(z.bu) === d(z.bv) && !l(z), p = Math.min(Z.gutterLaneMax, Math.max(Z.laneGap, ...a.map((z) => Z.corridorShare * z.edge.corridor))), g = /* @__PURE__ */ new Map();
  for (const z of a) {
    if (f(z)) continue;
    const B = z.bv - 1;
    g.set(B, [...g.get(B) ?? [], z]);
  }
  const m = Math.max(0, ...c.map((z) => z.extent.m1 - z.extent.m0)), b = [];
  let v = 0;
  c.forEach((z, B) => {
    const rt = B % 2 === 1 && h ? m - z.extent.m1 : -z.extent.m0;
    b.push({ dm: rt, dc: v - z.extent.c0 });
    const Q = g.get(B)?.length ?? 0;
    v += z.extent.c1 - z.extent.c0 + 2 * Z.gutterPad + Math.max(0, Q - 1) * p;
  });
  const x = (z, B) => ({ m: B.m + (b[z]?.dm ?? 0), c: B.c + (b[z]?.dc ?? 0) }), y = (z, B) => ({ ...B, m: B.m + (b[z]?.dm ?? 0), c: B.c + (b[z]?.dc ?? 0) }), w = (z) => {
    const B = c[z.bu]?.chains.get(z.edge.id);
    return B ? x(z.bu, B.last) : { m: 0, c: 0 };
  }, M = (z) => {
    const B = c[z.bv]?.chains.get(z.edge.id);
    return B ? x(z.bv, B.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const z of ["high", "low"]) {
    const B = a.filter((Q) => !l(Q) && (u(Q.bu) === z || d(Q.bv) === z)), rt = (Q) => f(Q) ? Math.abs(M(Q).c - w(Q).c) : 1 / 0;
    B.sort((Q, k) => rt(Q) - rt(k) || w(Q).c - w(k).c || Q.edge.id.localeCompare(k.edge.id)), B.forEach((Q, k) => O.set(`${z}|${Q.edge.id}`, z === "high" ? m + Z.lanePad + k * Z.laneGap : -20 - k * Z.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [z, B] of g) {
    const rt = (G) => l(G) ? Math.abs(M(G).m - w(G).m) : 1e9 + w(G).c, Q = B.slice().sort((G, D) => rt(D) - rt(G) || G.edge.id.localeCompare(D.edge.id)), k = c[z], L = (b[z]?.dc ?? 0) + (k?.extent.c1 ?? 0) + Z.gutterPad;
    Q.forEach((G, D) => S.set(G, L + (Q.length - 1 - D) * p));
  }
  const A = (z) => s ? { x: z.m, y: z.c } : { x: z.c, y: z.m }, T = (z) => s ? { x: z.m, y: z.c, width: z.mw, height: z.cw } : { x: z.c, y: z.m, width: z.cw, height: z.mw }, R = /* @__PURE__ */ new Map(), j = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map(), I = /* @__PURE__ */ new Map();
  c.forEach((z, B) => {
    for (const [rt, Q] of z.nodes) {
      const k = y(B, Q);
      R.set(rt, T(k));
      const L = t.rank.get(rt) ?? 0, G = I.get(L);
      I.set(L, G ? { m0: Math.min(G.m0, k.m), m1: Math.max(G.m1, k.m + k.mw), c0: Math.min(G.c0, k.c), c1: Math.max(G.c1, k.c + k.cw) } : { m0: k.m, m1: k.m + k.mw, c0: k.c, c1: k.c + k.cw });
    }
    for (const [rt, Q] of z.groups) {
      const k = T(y(B, Q));
      j.has(rt) || j.set(rt, k), W.set(rt, [...W.get(rt) ?? [], k]);
    }
  });
  const tt = (z, B) => B.map((rt) => x(z, rt)), st = /* @__PURE__ */ new Map();
  for (const z of r) {
    const B = c[z.bu]?.chains.get(z.edge.id);
    if (!B) continue;
    let rt = B.cubics.map((V) => tt(z.bu, V)), Q = x(z.bu, B.mid);
    const k = B.label ? y(z.bu, B.label) : null, L = B.labelAside ? y(z.bu, B.labelAside) : null;
    if (z.bu !== z.bv) {
      const V = c[z.bv]?.chains.get(z.edge.id);
      if (!V) continue;
      const ct = x(z.bu, B.last), dt = x(z.bv, V.first), Pt = O.get(`${u(z.bu)}|${z.edge.id}`) ?? m;
      if (l(z)) {
        const Wt = S.get(z) ?? (ct.c + dt.c) / 2;
        rt.push(...yo(bo([ct, { m: ct.m, c: Wt }, { m: dt.m, c: Wt }, dt]))), B.label || (Q = { m: (ct.m + dt.m) / 2, c: Wt });
      } else if (f(z))
        rt.push(...yo(bo([ct, { m: Pt, c: ct.c }, { m: Pt, c: dt.c }, dt]))), B.label || (Q = { m: Pt, c: (ct.c + dt.c) / 2 });
      else {
        const Wt = O.get(`${d(z.bv)}|${z.edge.id}`) ?? 0, ge = S.get(z) ?? ct.c;
        rt.push(...yo(bo([ct, { m: Pt, c: ct.c }, { m: Pt, c: ge }, { m: Wt, c: ge }, { m: Wt, c: dt.c }, dt]))), B.label || (Q = { m: Pt, c: (ct.c + ge) / 2 });
      }
      rt.push(...V.cubics.map((Wt) => tt(z.bv, Wt)));
    }
    if (z.reversed && (rt = rt.slice().reverse().map((V) => [V[3], V[2], V[1], V[0]])), rt.length === 0) continue;
    const G = rt.map((V) => V.map(A)), D = G[G.length - 1];
    let U = { x: D[3].x - D[2].x, y: D[3].y - D[2].y };
    Math.hypot(U.x, U.y) < 0.01 && (U = { x: D[3].x - D[0].x, y: D[3].y - D[0].y });
    const F = Math.hypot(U.x, U.y) || 1;
    st.set(z.edge.id, {
      id: z.edge.id,
      segments: G,
      mid: A(Q),
      axis: s ? "horizontal" : "vertical",
      label: k ? T(k) : null,
      labelAside: L ? T(L) : null,
      start: G[0][0],
      end: D[3],
      endDirection: { x: U.x / F, y: U.y / F }
    });
  }
  let lt = 1 / 0, it = 1 / 0, nt = -1 / 0, ft = -1 / 0;
  const X = (z) => {
    lt = Math.min(lt, z.x), it = Math.min(it, z.y), nt = Math.max(nt, z.x + z.width), ft = Math.max(ft, z.y + z.height);
  };
  for (const z of R.values()) X(z);
  for (const z of W.values()) for (const B of z) X(B);
  for (const z of st.values()) {
    z.label && X(z.label), z.labelAside && X(z.labelAside);
    for (const B of z.segments) for (const rt of B) X({ x: rt.x, y: rt.y, width: 0, height: 0 });
  }
  lt === 1 / 0 && (lt = 0, it = 0, nt = 0, ft = 0);
  const K = Z.margin - lt, Ot = Z.margin - it, J = (z) => ({ x: z.x + K, y: z.y + Ot, width: z.width, height: z.height }), et = (z) => ({ x: z.x + K, y: z.y + Ot });
  for (const [z, B] of R) R.set(z, J(B));
  for (const [z, B] of j) j.set(z, J(B));
  for (const [z, B] of W) W.set(z, B.map(J));
  for (const [z, B] of st)
    st.set(z, {
      ...B,
      segments: B.segments.map((rt) => rt.map(et)),
      mid: et(B.mid),
      label: B.label ? J(B.label) : null,
      labelAside: B.labelAside ? J(B.labelAside) : null,
      start: et(B.start),
      end: et(B.end)
    });
  return {
    layout: { direction: e.direction, width: nt - lt + 2 * Z.margin, height: ft - it + 2 * Z.margin, nodes: R, groups: j, groupParts: W, edges: st, bands: n.bands.length },
    rankExtent: I
  };
}
function hr(e, t, n) {
  const s = ut.height - 2 * ut.pad, o = ut.height * n - 2 * ut.pad;
  return Math.min(ut.maxScale, o / Math.max(1, e), s / Math.max(1, t));
}
function Nv(e, t) {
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
          if (s.has(d + 1) && t(c, d) >= Z.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      l.push([c, u]), c = u + 1;
    }
    if (l.length < 2 || l.length > Z.foldMax) continue;
    const h = l.map((u) => u.join("-")).join(",");
    i.has(h) || (i.add(h), r.push({ bands: l }));
  }
  return r;
}
function Zv(e, t, n, s) {
  const o = n.direction === "right", i = n.aspect ?? 1, r = (y, w) => {
    let M = 1 / 0, O = -1 / 0, S = 1 / 0, A = -1 / 0;
    for (let T = y; T <= w; T++) {
      const R = e.rankExtent.get(T);
      R && (M = Math.min(M, R.m0), O = Math.max(O, R.m1), S = Math.min(S, R.c0), A = Math.max(A, R.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: O - M, cross: A - S };
  }, a = e.layout, l = o ? a.width : a.height, c = o ? a.height : a.width, h = r(0, t.maxRank), u = Math.max(0, l - h.main), d = Math.max(0, c - h.cross), f = (y, w) => o ? hr(y, w, i) : hr(w, y, i), p = new Set(n.nodes.map((y) => y.id)), g = new Map(n.nodes.map((y) => [y.id, y.group])), m = n.edges.filter((y) => p.has(y.from) && p.has(y.to) && y.from !== y.to), b = f(l, c), v = [], x = (y, w) => {
    if (!w) return !0;
    const M = Z.foldTie;
    return y.zoom > w.zoom * M ? !0 : w.zoom > y.zoom * M ? !1 : y.wraps !== w.wraps ? y.wraps < w.wraps : y.inner !== w.inner ? y.inner < w.inner : y.plan.bands.length < w.plan.bands.length;
  };
  for (const y of Nv(t, (w, M) => r(w, M).main)) {
    let w = 0, M = 0;
    for (const [R, j] of y.bands) {
      const W = r(R, j);
      w = Math.max(w, W.main), M += W.cross + d * Z.bandSlack;
    }
    const O = y.bands.length;
    M += d * (1 - Z.bandSlack) + (O - 1) * (2 * Z.gutterPad + Z.laneGap), w += u + 2 * Z.lanePad + 2 * Z.laneGap;
    const S = (R) => lr(y, t.rank.get(R) ?? 0);
    let A = 0, T = 0;
    for (const R of m) {
      if (S(R.from) === S(R.to)) continue;
      A++;
      const j = g.get(R.from) ?? null;
      j !== null && j === (g.get(R.to) ?? null) && T++;
    }
    v.push({ plan: y, zoom: f(w, M), wraps: A, inner: T });
  }
  return v.sort((y, w) => x(y, w) ? -1 : x(w, y) ? 1 : 0), v.filter((y) => y.zoom > b * Z.foldEstimateSlack).slice(0, Z.foldTry).map((y) => ({ plan: y.plan, zoom: y.zoom }));
}
function Dv(e) {
  const t = [];
  for (const n of e.edges.values()) {
    const s = [];
    n.segments.forEach((o, i) => {
      i === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), t.push(s);
  }
  return t;
}
function Fv(e, t, n, s) {
  const o = (t.x - e.x) * (s.y - n.y) - (t.y - e.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((n.x - e.x) * (s.y - n.y) - (n.y - e.y) * (s.x - n.x)) / o, r = ((n.x - e.x) * (t.y - e.y) - (n.y - e.y) * (t.x - e.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function Wv(e) {
  const t = Dv(e);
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
        const m = f[g - 1], b = f[g], v = Math.min(m.x, b.x), x = Math.max(m.x, b.x), y = Math.min(m.y, b.y), w = Math.max(m.y, b.y);
        for (let M = 1; M < p.length; M++) {
          const O = p[M - 1], S = p[M];
          Math.max(O.x, S.x) < v || Math.min(O.x, S.x) > x || Math.max(O.y, S.y) < y || Math.min(O.y, S.y) > w || Fv(m, b, O, S) && r++;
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
      l += Math.max(0, h.width * h.height - Z.frameFill * u);
    }
  return { length: n / Z.lineUnit, long: s, crossings: r, split: a, emptyFrame: l / (Z.lineUnit * Z.lineUnit) };
}
function Gv(e) {
  return e.length + Z.scoreLong * e.long + Z.scoreCrossing * e.crossings + Z.scoreSplit * e.split + Z.scoreEmptyFrame * e.emptyFrame;
}
function Hv(e) {
  const t = e.aspect ?? 1.7777777777777777, n = e.readable ?? Z.readableDefault, s = (l) => hr(l.width, l.height, t), o = e.nodes.length > Z.foldTryNodes, i = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (l, c, h) => {
    const u = Wv(l);
    r.push({ layout: l, mode: c, bands: h, zoom: s(l), quality: u, score: Gv(u) });
  };
  for (const l of i) {
    const c = Bh(e, l), h = cr(e, c, { bands: [[0, c.maxRank]] });
    if (a(h.layout, l, [[0, c.maxRank]]), c.maxRank === 0) continue;
    const u = s(h.layout), d = Zv(h, c, e), f = e.nodes.length <= Z.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / Z.textMuchSmaller || a(cr(e, c, p.plan).layout, l, p.plan.bands);
  }
  return r;
}
function Vv(e, t) {
  const n = e.filter((s) => s.zoom >= t);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * Z.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * Z.scoreTie + Z.scoreTieAbs).slice().sort((a, l) => l.zoom - a.zoom || a.score - l.score)[0];
  }
  return e.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / Z.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function Uv(e) {
  if (e.aspect === void 0) {
    const s = Bh(e);
    return cr(e, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const t = e.readable ?? Z.readableDefault, n = Hv(e);
  return (Vv(n, t) ?? n[0]).layout;
}
function Bv(e) {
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
const vt = {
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
}, on = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Cn(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set(), i = s?.[n];
  typeof i == "string" && o.add(i);
  for (const r of e.scene.steps) {
    const a = r.set?.[t]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function Yh(e, t) {
  const n = Cn(e, t, "sublabel");
  return n.length > 0 && n.every(Br) ? P.sublabelMono : P.sublabel;
}
function Kh(e, t, n) {
  return e * P.label.line + (t > 0 ? vt.subGap + t * n.line : 0);
}
function qv(e, t, n) {
  const o = e.get(t)?.kind ?? "generic", i = Bv(o), r = Yh(e, t), a = Cn(e, t, "label"), l = Cn(e, t, "sublabel");
  let c = 0, h = 1, u = 0;
  for (const O of a) {
    const S = he(O, P.label, vt.maxText, n);
    h = Math.max(h, S.length), c = Math.max(c, hn(S, P.label, n));
  }
  for (const O of l) {
    const S = he(O, r, vt.maxText, n);
    u = Math.max(u, S.length), c = Math.max(c, hn(S, r, n));
  }
  c = Math.ceil(c);
  const d = Kh(h, u, r), f = i !== "person", p = f ? vt.glyph + vt.glyphGap : 0;
  let g = vt.padX, m = vt.padX, b = vt.padY, v = vt.padY;
  i === "cylinder" ? (b = vt.capRy * 2 + 7, v = 9) : i === "pipe" ? (g = vt.pipeRx * 2 + 6, m = vt.pipeRx + 12) : i === "cloud" ? (g = 22, m = 22, b = 15, v = 15) : i === "page" ? m = vt.padX + 4 : i === "person" && (b = 8 + vt.figure + 6, v = 6, g = 8, m = 8);
  let x = g + p + c + m, y = b + d + v;
  i === "person" ? x = Math.max(x, 76) : x = Math.max(x, vt.minWidth), i !== "person" && (y = Math.max(y, vt.minHeight + (i === "cylinder" ? 8 : 0))), x = Math.ceil(x / 2) * 2, y = Math.ceil(y / 2) * 2;
  const w = p + c, M = i === "person" ? (x - c) / 2 : g + (x - g - m - w) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: x,
    height: y,
    glyph: f,
    textX: i === "person" ? x / 2 : M + p,
    textTop: b,
    textBottom: y - v,
    textWidth: c,
    centred: i === "person",
    subStyle: r
  };
}
function* Xv(e) {
  for (const t of e.objects.values()) {
    if (t.type === "node") {
      for (const s of Cn(e, t.id, "label")) yield [s, P.label, vt.maxText];
      const n = Yh(e, t.id);
      for (const s of Cn(e, t.id, "sublabel")) yield [s, n, vt.maxText];
    }
    if (t.type === "edge") for (const n of Cn(e, t.id, "label")) yield [n, P.edgeLabel, on.maxText];
  }
}
function Yv(e, t, n) {
  const s = Cn(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((c) => c.mark?.[t] !== void 0 && c.mark[t] !== "none"), i = e.scene.steps.some((c) => {
    const h = c.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let r = 0, a = 1;
  for (const c of s) {
    const h = he(c, P.edgeLabel, on.maxText, n);
    a = Math.max(a, h.length), r = Math.max(r, hn(h, P.edgeLabel, n));
  }
  const l = o ? on.markRoom : 0;
  return { width: Math.ceil(r) + l + 2, height: a * P.edgeLabel.line, textWidth: Math.ceil(r), markRoom: l, statusRoom: i ? on.statusRoom : 0 };
}
const Xt = {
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
}, Ge = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, le = {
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
}, ae = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Wn = 11, ul = 3, oo = 6, Si = { mark: 24, badgeGap: 16, end: 8 }, dl = 13, ne = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, halo: 3, travel: 16 }, Jh = Math.min(P.label.size, P.edgeLabel.size, P.groupLabel.size, P.packet.size, P.frameTitle.size, P.stubName.size), Kv = ut.minText / Jh, fl = 1.25, ur = 16 / 9;
function pl(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / ur) / Math.log(fl));
  return ur * fl ** Math.max(-8, Math.min(8, t));
}
const Es = P.stubName;
function Yr(e, t, n) {
  const s = t === "error" ? ne.errorRoom : 0;
  return e === null ? (t === "event" ? ne.eventDot : ne.dotWidth) + s : Math.ceil(n.width(e, P.packet)) + ne.pad + s;
}
function Jv(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e.scene.steps)
    for (const o of s.send ?? []) {
      const i = Yr(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of e.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const l = e.level(e.get(a)?.level ?? null)?.direction !== "down", c = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (l ? i : ne.height) + 2 * ne.clear + ne.travel;
          n.set(a, { across: Math.max(c.across, ne.height / 2 + ne.clear), along: Math.max(c.along, i / 2 + ne.clear), run: Math.max(c.run, h) });
        }
    }
  return n;
}
function io(e, t, n) {
  const s = Math.min(1, Math.abs(e) / Math.max(1, t));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Qv(e, t) {
  const n = t - 2 * ae.side, s = Math.max(2, Math.round(n / ae.bumpWidth)), o = n / s;
  if (e < ae.side || e > t - ae.side) return ae.base;
  const i = Math.min(s - 1, Math.floor((e - ae.side) / o)), r = ae.side + (i + 0.5) * o, a = o * ae.bumpRadius, l = ae.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function gl(e, t) {
  const n = t - ae.base, s = n * ae.lobe, o = (t + ae.base) / 2, i = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), r = e - o;
  return Math.abs(r) >= s ? ae.side : Math.max(0, ae.side + i - Math.sqrt(s * s - r * r));
}
function tw(e, t) {
  const n = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (s, o) => io(s - o / 2, o / 2, vt.capRy), far: (s, o) => io(s - o / 2, o / 2, vt.capRy), centre: (s) => s / 2 };
    case "pipe":
      return t ? { near: (s, o) => io(s - o / 2, o / 2, vt.pipeRx), far: (s, o) => io(s - o / 2, o / 2, vt.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => le.headCy - le.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < le.shoulderTop ? n / 2 - le.headR - 1 : o <= le.shoulderBottom ? n / 2 - le.shoulderHalf - 1 : Math.max(0, (n - e.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (le.shoulderTop + le.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (s, o) => Math.max(0, gl(s, o) - 1), far: (s, o) => Math.max(0, gl(s, o) - 1), centre: (s) => (s + ae.base) / 2 } : { near: (s) => Math.max(0, Qv(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function ew(e, t) {
  const n = e.width;
  return t ? () => [le.figureTop + le.portInset, le.shoulderBottom - le.portInset] : (s, o) => s === "near" ? [o / 2 - le.shoulderHalf + le.portInset, o / 2 + le.shoulderHalf - le.portInset] : [Math.max(0, (n - e.textWidth) / 2), Math.min(n, (n + e.textWidth) / 2)];
}
function Qh(e, t, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of e.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) s = Math.max(s, Me(i, n));
  return s;
}
function nw(e, t, n, s) {
  const o = Qh(e, t.id, s), i = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Wn, nearEnd: Wn, farStart: o > 0 ? dl : oo, farEnd: i ? Wn : oo } : { nearStart: Wn + ul, nearEnd: o > 0 ? Math.max(dl, o - ce.overhang + ul) : oo, farStart: Wn, farEnd: i ? Wn : oo };
}
function sw(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let i = 0, r = s?.change !== null && s?.change !== void 0;
  for (const l of e.scene.steps) {
    const c = l.set?.[t];
    typeof c?.label == "string" && o.add(c.label), typeof c?.badge == "string" && (i = Math.max(i, Me(c.badge, n))), l.mark?.[t] !== void 0 && l.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const l of o) a = Math.max(a, n.width(l, P.groupLabel));
  return Math.ceil(a + (r ? Si.mark : 0) + (i > 0 ? i + Si.badgeGap : 0) + Si.end);
}
function tu(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function ow(e, t, n, s) {
  let o = 0;
  for (const i of tu(e, t)) o = Math.max(o, n.width(i, s));
  return Math.ceil(o);
}
const No = " › ";
function iw(e, t) {
  const n = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function rw(e, t, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  qr(t, Xv(e)), Hs(t, e.scene.steps.flatMap((a) => [
    ...(a.send ?? []).flatMap((l) => l.label ? [[l.label, P.packet]] : []),
    ...Object.values(a.set ?? {}).flatMap((l) => typeof l?.badge == "string" ? [[l.badge, P.badge]] : [])
  ]));
  for (const a of e.objects.values())
    if (a.type === "node" && s.set(a.id, qv(e, a.id, t)), a.type === "edge") {
      const l = Yv(e, a.id, t);
      l && o.set(a.id, l);
    }
  const i = Jv(e, t), r = /* @__PURE__ */ new Map();
  for (const [a, l] of e.levels) {
    const c = l.direction === "right", h = {
      direction: l.direction,
      aspect: n,
      readable: Kv,
      nodes: l.nodes.map((u) => {
        const d = s.get(u), f = e.get(u)?.group ?? null, p = { id: u, width: d?.width ?? vt.minWidth, height: d?.height ?? vt.minHeight, group: f !== null && l.groups.includes(f) ? f : null };
        if (!d) return p;
        const g = tw(d, c), m = d.shape === "person" ? ew(d, c) : void 0;
        return { ...p, reserve: nw(e, d, c, t), ...g ? { attach: g } : {}, ...m ? { span: m } : {} };
      }),
      edges: l.edges.map((u) => e.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = i.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: on.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? c ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: l.groups.map((u) => ({ id: u, labelWidth: sw(e, u, t) }))
    };
    r.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: r };
}
function eu(e, t, n) {
  const { nodes: s, edgeLabels: o, inputs: i } = rw(e, t, n), r = /* @__PURE__ */ new Map();
  for (const [g, m] of i) r.set(g, Uv(m));
  const a = r.get(On(null));
  if (!a) throw new Error("The scene has no top level.");
  const l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (g, m, b, v, x) => {
    l.set(g, { key: g, owner: m, layout: b, x: v, y: x });
    for (const [y, w] of b.nodes) c.set(y, { x: w.x + v, y: w.y + x, width: w.width, height: w.height });
    for (const [y, w] of b.groupParts) {
      const M = w.map((O) => ({ x: O.x + v, y: O.y + x, width: O.width, height: O.height }));
      d.set(y, M), c.set(y, ye(M));
    }
  };
  f(On(null), null, a, 0, 0);
  const p = (g) => {
    const m = l.get(On(g)), b = e.level(g);
    if (!(!m || !b))
      for (const v of b.nodes) {
        const x = r.get(On(v)), y = m.layout.nodes.get(v), w = s.get(v);
        if (!x || !y || !w) continue;
        const M = { x: y.x + m.x, y: y.y + m.y, width: y.width, height: y.height }, S = e.ancestors(v).map((J) => e.get(J)?.label ?? J).join(No), A = Math.max(1, ...tu(e, v).map((J) => he(J, P.label, w.textWidth, t).length)), T = Xt.title + (A - 1) * P.frameTitle.line, R = P.frameTitle.size / P.label.size, j = (S ? t.width(S + No, P.frameTitle) : 0) + w.textWidth * R, W = Xt.padX + Xt.statusGap + Xt.textGap + j + Xt.markGap + Xt.markRoom + Qh(e, v, t) + Xt.badgeInset + Xt.endRoom, I = [];
        for (const J of b.edges) {
          const et = e.get(J), z = m.layout.edges.get(J);
          if (!et?.ends || !z || et.ends[0] !== v && et.ends[1] !== v) continue;
          const B = et.ends[1] === v, rt = B ? et.ends[0] : et.ends[1], Q = B ? z.end : z.start, k = m.layout.nodes.get(rt), L = iw(Q, y), G = L === "left" || L === "right" ? (k ? k.y + k.height / 2 : Q.y) * 1e3 + Q.y : (k ? k.x + k.width / 2 : Q.x) * 1e3 + Q.x;
          I.push({ edge: J, other: rt, side: L, incoming: B, order: G, label: o.get(J), nameWidth: ow(e, rt, t, Es) });
        }
        const tt = /* @__PURE__ */ new Map();
        for (const J of I) tt.set(J.side, [...tt.get(J.side) ?? [], J]);
        for (const J of tt.values()) J.sort((et, z) => et.order - z.order || et.edge.localeCompare(z.edge));
        const st = (J, et) => et === "left" || et === "right" ? Math.max(Ge.pitchSide, (J.label?.height ?? 0) + on.labelGap + Es.line + Ge.pitchPad) : Math.max(J.nameWidth, 2 * ((J.label?.width ?? 0) + on.labelGap)) + Ge.pitchEnd, lt = (J) => (tt.get(J) ?? []).reduce((et, z) => et + st(z, J), 0) + 2 * Ge.margin, it = Math.max(x.width, W, Xt.minWidth, lt("top"), lt("bottom")), nt = T + Math.max(x.height, lt("left"), lt("right")), ft = { x: M.x + M.width / 2 - it / 2, y: M.y + M.height / 2 - nt / 2, width: it, height: nt }, X = ft.x + (it - x.width) / 2, K = ft.y + T + (nt - T - x.height) / 2, Ot = [ft];
        for (const [J, et] of tt) {
          const z = J === "left" || J === "right", B = et.reduce((Q, k) => Q + st(k, J), 0);
          let rt = z ? ft.y + T + (nt - T) / 2 - B / 2 : ft.x + it / 2 - B / 2;
          for (const Q of et) {
            const k = st(Q, J), L = rt + k / 2;
            rt += k;
            const G = Q.label?.width ?? 0, D = Q.label?.height ?? 0, U = Math.max(Ge.length, z ? G + Ge.labelRoom : D + Ge.labelRoom), F = J === "right" || J === "bottom" ? 1 : -1, V = z ? { x: J === "right" ? ft.x + it : ft.x, y: L } : { x: L, y: J === "bottom" ? ft.y + nt : ft.y }, ct = z ? { x: V.x + F * U, y: L } : { x: L, y: V.y + F * U }, dt = Q.incoming ? ct : V, Pt = Q.incoming ? V : ct, Wt = { x: (dt.x + Pt.x) / 2, y: (dt.y + Pt.y) / 2 }, ge = Pt.x - dt.x, Fe = Pt.y - dt.y, ee = Math.hypot(ge, Fe) || 1;
            let St = null, re = null;
            Q.label && (z ? (St = { x: Wt.x - G / 2, y: Wt.y - on.labelGap - D, width: G, height: D }, re = { ...St, y: St.y - Q.label.statusRoom }) : (St = { x: Wt.x + on.labelGap, y: Wt.y - D / 2, width: G, height: D }, re = { ...St, x: St.x + Q.label.statusRoom }));
            const _n = {
              segments: [[dt, { x: dt.x + ge / 3, y: dt.y + Fe / 3 }, { x: dt.x + 2 * ge / 3, y: dt.y + 2 * Fe / 3 }, Pt]],
              mid: Wt,
              axis: z ? "horizontal" : "vertical",
              label: St,
              labelAside: re,
              start: dt,
              end: Pt,
              endDirection: { x: ge / ee, y: Fe / ee }
            }, dn = Es.line;
            let We, we;
            if (z) {
              const Dn = ct.x + F * Ge.nameGap;
              We = { x: Dn, y: L - dn / 2, anchor: J === "right" ? "start" : "end" }, we = { x: J === "right" ? Dn : Dn - Q.nameWidth, y: L - dn / 2, width: Q.nameWidth, height: dn };
            } else {
              const Dn = J === "bottom" ? ct.y + Ge.nameGap : ct.y - Ge.nameGap - dn;
              We = { x: L, y: Dn, anchor: "middle" }, we = { x: L - Q.nameWidth / 2, y: Dn, width: Q.nameWidth, height: dn };
            }
            const as = ye([
              { x: Math.min(dt.x, Pt.x), y: Math.min(dt.y, Pt.y), width: Math.abs(ge), height: Math.abs(Fe) },
              we,
              ...re ? [re] : [],
              ...St ? [St] : []
            ]);
            Ot.push(as);
            const md = { edge: Q.edge, owner: v, other: Q.other, side: J, route: _n, name: We, nameRect: we, bounds: as };
            let Bs = u.get(Q.edge);
            Bs || (Bs = /* @__PURE__ */ new Map(), u.set(Q.edge, Bs)), Bs.set(v, md);
          }
        }
        h.set(v, { id: v, rect: ft, title: T, prefix: S, bounds: ye(Ot) }), f(On(v), v, x, X, K), p(v);
      }
  };
  return p(null), { aspect: n, levels: l, nodes: s, edgeLabels: o, rects: c, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const aw = {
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
}, lw = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, _i = { node: 9, group: 12 }, cw = 10;
function dr(e, t, n, s = 0) {
  const o = n.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = e.get(t)?.ends;
  return i && s < 2 ? `${dr(e, i[0], n, s + 1)} → ${dr(e, i[1], n, s + 1)}` : t;
}
function hw(e) {
  return [...e.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function Kr(e, t) {
  const n = e.get(t), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function uw(e, t, n, s) {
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
  o.group !== null && n.drawn.has(o.group) && (i.push({ role: "inside", id: o.group, label: n.label(o.group) }), r.push(`inside group ${E(n.label(o.group))}`)), o.level !== null && n.drawn.has(o.level) && (i.push({ role: "inside", id: o.level, label: n.label(o.level) }), r.push(`inside ${E(n.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const l = e.level(t)?.nodes ?? [], c = n.openPath.includes(t);
    if (c)
      for (const h of l) n.drawn.has(h) && i.push({ role: "contains", id: h, label: n.label(h) });
    a.push(c ? `It is open: the picture shows the ${zn(l.length, "node")} inside it.` : `It holds a smaller flow of ${zn(l.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: aw[o.kind],
    kind: o.kind,
    ...Kr(e, t),
    where: r,
    told: ["inside"],
    packets: s.moment.packets.filter((l) => l.path.includes(t)).map((l) => ({ label: l.label, tone: l.tone })),
    relations: i,
    sentences: a
  };
}
function dw(e, t, n, s) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", l = [];
  n.drawn.has(i) && l.push({ role: "from", id: i, label: n.label(i) }), n.drawn.has(r) && l.push({ role: "to", id: r, label: n.label(r) });
  const c = [`from ${E(n.label(i))} to ${E(n.label(r))}`, lw[a]];
  o.level !== null && n.drawn.has(o.level) && c.push(`inside ${E(n.label(o.level))}`);
  const h = oe(s.lasting), u = [];
  return h !== null && Rn(e, t, s.lasting) && u.push(`It is drawn as a short stub at the frame of ${E(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...Kr(e, t),
    extra: { style: a, from: i, to: r },
    where: c,
    told: ["from", "to"],
    packets: s.moment.packets.filter((d) => d.hops.some((f) => f.edge === t)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: l,
    sentences: u
  };
}
function fw(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (e.level(s.level)?.nodes ?? []).filter((r) => e.get(r)?.group === t && n.drawn.has(r)), i = [];
  return s.level !== null && n.drawn.has(s.level) && i.push(`inside ${E(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...Kr(e, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: n.label(r) }))
  };
}
function ml(e, t) {
  const n = Object.create(e);
  return n.state = (s) => t.get(s) ?? e.state(s), n;
}
class pw {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const n = Ih(this.engine.model, t);
    return { open: t, openPath: n, openNodes: new Set(n) };
  }
  viewed(t, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (oe(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = hv(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, i)), i;
  }
  frame(t, n, s, o, i) {
    const r = this.engine.model, a = this.engine.machine, l = this.viewed(t, i.to), c = t < 0 ? or(r, ml(a, /* @__PURE__ */ new Map([[-1, l]])), -1, 0, o, !1) : Zh(r, ml(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, l]])), t, n, s, o), h = o === "reduced" ? 1 : pt(i.p), u = oe(this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t))).lasting), d = i.from !== i.to && h < 1, f = d ? this.viewed(t, i.from) : l, p = d ? 1 - pt(2 * h) : 0, g = d ? pt(2 * h - 1) : 1;
    if (d) {
      for (const [b, v] of c.objects) {
        const x = f.drawn.has(b), y = l.drawn.has(b);
        x !== y && c.objects.set(b, { ...v, visible: y ? g * v.visible : p, entering: y ? "appear" : "disappear" });
      }
      for (const b of c.open.keys()) {
        const v = f.lasting.openNodes.has(b), x = l.lasting.openNodes.has(b);
        v !== x && c.open.set(b, x ? $e(pt(2 * h)) : 1 - $e(pt(2 * h - 1)));
      }
      c.forms = Ur(r, f.lasting, l.lasting, p, g);
    }
    const m = (b) => {
      const v = oe(f.lasting) === b, x = oe(l.lasting) === b;
      return v === x ? x ? 1 : 0 : x ? g : p;
    };
    return c.packets = c.packets.flatMap((b) => {
      const v = m(b.level);
      return v > 0 ? [{ ...b, opacity: b.opacity * v }] : [];
    }), c.common = {
      ...c.common,
      callouts: c.common.callouts.flatMap((b) => {
        const v = f.drawn.has(b.at), x = l.drawn.has(b.at);
        if (!v && !x) return [];
        const y = d && (!x || v && h < 0.5), w = d ? y ? p : g : 1;
        if (w <= 0) return [];
        const M = y ? f : l, O = oe(M.lasting), S = O === u ? void 0 : { key: `open:${O ?? ""}`, frame: { ...c, viewState: M } };
        return [{ ...b, opacity: b.opacity * w, ...S ? { view: S } : {} }];
      })
    }, c.viewState = l, c;
  }
}
function gw(e) {
  const t = e.model, n = new pw(e), s = hw(t);
  return {
    state: (o) => e.state(o),
    order: (o) => s.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => dr(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return uw(t, o, i, r);
        case "edge":
          return dw(t, o, i, r);
        case "group":
          return fw(t, o, i);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => oe(e.state(o).lasting),
      drawn: (o, i) => n.viewed(o, i).drawn,
      frame: (o, i, r, a, l) => n.frame(o, i, r, a, l)
    }
  };
}
function nu(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function mw(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : { x: It(e.x, t.x, n), y: It(e.y, t.y, n), width: It(e.width, t.width, n), height: It(e.height, t.height, n) };
}
function bl(e, t, n, s) {
  const o = t.label && t.labelAside ? n === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: Nh(t.segments, cw), areas: [...o ? [o] : [], ...s] };
}
function bw(e, t, n) {
  const s = e.model, o = nu(e, n), i = o.lasting, r = oe(i), a = o.drawn, l = [];
  for (const [c, h] of s.levels) {
    const u = t.levels.get(c);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      for (const m of t.parts.get(p) ?? (g ? [g] : [])) l.push({ id: p, form: "body", rect: m, radius: _i.group });
    }
    const d = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const g = o.objects.get(p)?.status ?? "idle";
      if (r !== null && Rn(s, p, i)) {
        const b = t.stubs.get(p)?.get(r);
        b && d.push(bl(p, b.route, g, [b.nameRect]));
        continue;
      }
      const m = u?.layout.edges.get(p);
      m && u && l.push(bl(p, Uh(m, u.x, u.y), g, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      if (!g) continue;
      const m = t.frames.get(p);
      if (!m) {
        l.push({ id: p, form: "body", rect: g, radius: _i.node });
        continue;
      }
      const b = pt(n.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: mw(g, m.rect, b), radius: It(_i.node, Xt.radius, b) });
    }
    l.push(...f, ...d);
  }
  return l;
}
function yw(e, t, n) {
  const s = oe(nu(e, n).lasting);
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
function su(e) {
  return Math.max(xt.titleMin, Math.min(xt.titleMax, e * xt.titleShare - xt.titleX));
}
function vw(e, t, n) {
  return he(e, P.title, su(t), n).length * P.title.line;
}
function Vs(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, vw(o, t, n));
  return s > 0 ? Math.max(0, xt.titleY + s + xt.titleGap - ut.pad / 2) : 0;
}
function Zo(e, t, n) {
  const s = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  return s <= 0 ? 0 : n - Math.sqrt(Math.max(0, n * n - Math.min(s, n) ** 2));
}
function ou(e, t, n, s) {
  const o = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  if (o <= 0) return 0;
  const i = Math.min(1, o / Math.max(1e-6, n));
  return s * (1 - Math.sqrt(Math.max(0, 1 - i * i)));
}
function iu(e, t) {
  const n = e - 2 * t.side, s = Math.max(2, Math.round(n / t.bumpWidth));
  return { bumps: s, bw: n / s };
}
function ww(e, t, n) {
  const { bumps: s, bw: o } = iu(t, n);
  if (e <= n.side || e >= t - n.side) return n.base;
  const i = Math.min(s - 1, Math.floor((e - n.side) / o)), r = n.side + (i + 0.5) * o, a = o * n.bumpRadius, l = n.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function ru(e, t, n) {
  const s = Math.min(1, Math.abs(e - t / 2) / Math.max(1e-6, t / 2));
  return n * Math.sqrt(Math.max(0, 1 - s * s));
}
function xw(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return o.capRy + ru(t, n, o.capRy);
    case "pipe":
      return ou(t, n, o.pipeRx, s / 2);
    case "cloud":
      return ww(t, n, o.cloud);
    case "page":
      return Math.max(t < 4 ? Zo(t, n, 4) : 0, t - (n - o.fold));
    case "person":
      return 0;
    default:
      return Zo(t, n, o.radius);
  }
}
function kw(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return s - o.capRy + ru(t, n, o.capRy);
    case "pipe":
      return s - ou(t, n, o.pipeRx, s / 2);
    case "cloud":
      return s;
    case "page":
      return s - Zo(t, n, 4);
    case "person":
      return s;
    default:
      return s - Zo(t, n, o.radius);
  }
}
function $w(e, t, n) {
  const s = [t, n], o = e.width;
  if (e.shape === "cylinder" && o / 2 > t && o / 2 < n && s.push(o / 2), e.shape === "cloud") {
    const i = e.spec.cloud, { bumps: r, bw: a } = iu(o, i);
    for (let l = 0; l <= r; l++) {
      const c = i.side + l * a;
      c > t && c < n && s.push(c);
    }
  }
  return s;
}
function Mw(e, t, n) {
  const s = $w(e, Math.min(t, n), Math.max(t, n));
  return { top: Math.max(...s.map((o) => xw(e, o))), bottom: Math.min(...s.map((o) => kw(e, o))) };
}
function au(e, t, n, s, o = -1 / 0) {
  const i = Mw(e, t, n);
  return Math.max(o, (i.top + i.bottom - s) / 2);
}
const lu = { radius: 9, capRy: vt.capRy, pipeRx: vt.pipeRx, fold: vt.fold, cloud: ae };
function Sw(e, t, n) {
  return { shape: e.shape, width: t, height: n, spec: lu };
}
function _w(e, t, n, s) {
  const o = (t - e.width) / 2;
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - s) / 2;
  const i = e.glyph ? vt.glyph + vt.glyphGap : 0, r = o + e.textX - i;
  return au(Sw(e, t, n), r, r + i + e.textWidth, s);
}
const Ie = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, cu = lu.radius, yl = 12, hu = 9, vl = { probe: 6 }, vn = { node: 6, label: 3, glyph: hu }, wl = { node: 10, edge: 6 }, us = { body: 1, person: 1, labelPad: 2, reach: 600 }, pn = 1e5;
function Ew(e, t, n) {
  const s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = vt.capRy;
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
      const o = vt.pipeRx;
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
      const o = le, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = ae, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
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
      const o = vt.fold;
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
      return { body: jt(0, 0, t, n, cu), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: n }, ring: s };
  }
}
function Ow(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
class Tw {
  constructor(t, n, s, o, i, r, a, l) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = Ew(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = _(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": s, transform: Yt(o.x, o.y) }, n);
    const c = _(t, "g", {}, this.root);
    this.rings = new Qe(t, c), this.fill = _(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = _(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = _(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = _(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: l }, this.root), this.paths.detail && (this.detail = _(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: _(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? _(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = _(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = Fh(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = _(t, "g", {}, this.root), this.labels = [0, 1].map(() => new te(t, this.labelGroup, "rv-label", P.label, r.measure)), a && (this.prefix = new te(t, this.root, "rv-frame-prefix", P.frameTitle, r.measure)), this.subGroup = _(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new te(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = fv(t), this.root.appendChild(this.open), C(this.open, "transform", Yt(this.paths.open.x, this.paths.open.y))), this.mark = new pe(t, this.root, De, (u, d) => ({ element: Ye(u, d), dots: [] })), a && (this.openMark = new pe(t, this.root, De, (u, d) => ({ element: Ye(u, d), dots: [] }))), this.status = new pe(t, this.root, Ke, (u, d) => d === "idle" ? null : rs(u, d)), this.badge = new Zn(t, this.root, r);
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
    return o === void 0 && (o = he(t, n ? this.box.subStyle : P.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(t, n) {
    const s = Kh(this.lines(t, !1), this.lines(n, !0), this.box.subStyle);
    return this.box.centred ? this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2 : _w(this.box, this.rect.width, this.rect.height, s);
  }
  morphRect(t) {
    const n = this.local;
    return !n || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: It(0, n.x, t), y: It(0, n.y, t), width: It(this.rect.width, n.width, t), height: It(this.rect.height, n.height, t) };
  }
  draw(t, n, s, o, i) {
    const r = ve(t), a = t.visible * r;
    if (this.shown = a, H(this.root, a), a <= 0) return;
    const l = this.local ? pt(n) : 0;
    this.openShown = this.open ? 1 - l : 0;
    const c = this.box.shape === "person" ? us.person : us.body;
    H(this.light, pt(i * (1 - l) * c / Math.max(r, 1e-3)));
    const h = this.box, u = Qt(t.status, "off"), d = Qt(t.status, "error"), f = Qt(t.mark, "removed"), p = this.morphRect(l), g = jt(p.x, p.y, p.width, p.height, It(cu, Xt.radius, l));
    if (this.openFill) {
      C(this.openFill, "d", g);
      for (const K of this.outlines) K.open && C(K.open, "d", g);
    }
    const m = l > 0 ? 1 : 0;
    H(this.fill, (1 - u) * (1 - m)), this.openFill && H(this.openFill, m), C(this.hatch, "d", l > 0.5 ? g : this.paths.body), H(this.hatch, d), this.detail && H(this.detail, 1 - l), Ct(t.mark).forEach(([K, Ot], J) => {
      const et = this.outlines[J];
      if (et) {
        if (et.mark !== K) {
          et.mark = K;
          const z = `rv-outline${K ? ` rv-m-${K}` : ""}`;
          C(et.closed, "class", z), et.open && C(et.open, "class", z);
        }
        H(et.closed, Ot * (et.open ? 1 - m : 1)), et.open && H(et.open, Ot * m);
      }
    });
    const b = h.centred ? "middle" : "start";
    Ct(t.label).forEach(([K, Ot], J) => {
      const et = this.labels[J];
      et && (et.set(K, { x: 0, y: 0, anchor: b, width: h.textWidth, line: P.label.line }), et.opacity(Ot), et.strike(f), et.fill(u > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(u * 100)}%, var(--rv-text))` : null));
    });
    const v = this.textTop(t.label.to, t.sublabel.to), x = h.textX + this.dx;
    let y = x, w = v, M = 1;
    const O = P.frameTitle.size / P.label.size, S = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * O, A = this.local, T = A ? A.y + Xt.title / 2 : 0, R = A ? A.x + Xt.padX + Xt.statusGap + Xt.textGap : 0, j = o ? `${o}${No}` : "", W = j ? this.env.measure.width(j, P.frameTitle) : 0;
    if (A && this.frame) {
      const K = Math.max(1, this.lines(t.label.to, !1)), Ot = R + W + (h.centred ? S / 2 : 0), J = A.y + (this.frame.title - K * P.label.line * O) / 2;
      y = It(x, Ot, l), w = It(v, J, l), M = It(1, O, l);
    }
    C(this.labelGroup, "transform", Yt(y, w, M)), this.kind && (C(this.kind, "transform", Yt(x - vt.glyph - vt.glyphGap, v + P.label.line / 2 - vt.glyph / 2)), H(this.kind, 1 - l));
    const I = v + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * P.label.line + vt.subGap);
    Ct(t.sublabel).forEach(([K, Ot], J) => {
      const et = this.subs[J];
      et && (et.set(K, { x, y: I, anchor: b, width: h.textWidth, line: h.subStyle.line }), et.opacity(Ot * (1 - l)));
    });
    const tt = pt(2 * l - 1);
    if (this.prefix && A && (this.prefix.set(j || null, { x: p.x + (R - A.x), y: p.y + (Xt.title - P.frameTitle.line) / 2, anchor: "start", width: 1e5, line: P.frameTitle.line }), this.prefix.opacity(tt)), this.rule && this.frame) {
      const K = p.y + this.frame.title;
      C(this.rule, "x1", p.x), C(this.rule, "x2", p.x + p.width), C(this.rule, "y1", K), C(this.rule, "y2", K), H(this.rule, tt);
    }
    const st = this.paths;
    this.open && H(this.open, 1 - l);
    const lt = A ? { x: A.x + Xt.padX + hu - 1, y: T } : st.status;
    this.status.draw(t.status, { x: It(st.status.x, lt.x, l), y: It(st.status.y, lt.y, l), scale: 1 }, s);
    const it = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, nt = h.centred ? y + it / 2 : y + it, ft = pt(2 * l - 1);
    l > 0 && this.openMark ? (this.mark.draw(t.mark, { x: st.mark.x, y: st.mark.y, scale: 1 }, 0), H(this.mark.group, pt(1 - 2 * l)), this.openMark.draw(t.mark, { x: nt + Xt.markGap, y: w + P.label.line * M / 2, scale: 1 }, 0), H(this.openMark.group, ft)) : (this.mark.draw(t.mark, { x: st.mark.x, y: st.mark.y, scale: 1 }, 0), H(this.mark.group, 1), this.openMark && H(this.openMark.group, 0));
    const X = A ? { x: A.x + A.width - Xt.badgeInset, y: T } : st.badge;
    this.badge.draw(t.badge, { x: It(st.badge.x, X.x, l), y: It(st.badge.y, X.y, l), scale: 1, align: l > 0.5 ? "end" : st.badgeAlign }), this.rings.draw(t.pulses, (K) => l > 0 ? { d: jt(p.x - K, p.y - K, p.width + 2 * K, p.height + 2 * K, Xt.radius + K) } : Ow(st, K));
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [
      this.status.cover((o) => o === "idle" ? null : Ut.status(o), t, n),
      this.mark.cover(Ut.mark, t, n),
      this.openMark?.cover(Ut.mark, t, n) ?? null,
      this.badge.cover(t, n),
      this.openShown > 0 ? Wh(t + this.paths.open.x, n + this.paths.open.y, Ut.open) : null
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
    const n = this.paths.ring, s = Math.max(this.box.textWidth, n.width), o = this.box.textTop - us.labelPad;
    return [
      { x: t.x + n.x, y: t.y + n.y, width: n.width, height: n.height },
      { x: t.x + (t.width - s) / 2, y: t.y + o, width: s, height: t.height - o }
    ];
  }
  maskInto(t, n) {
    if (this.box.shape === "person") {
      for (const s of this.hideRects()) _(t, "rect", { ...s, fill: "black" }, n);
      return;
    }
    _(t, "path", { d: this.paths.body, transform: Yt(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(t, n) {
    const s = this.hideRects(), o = (a) => s.some((l) => a.x >= l.x - 0.5 && a.x <= l.x + l.width + 0.5 && a.y >= l.y - 0.5 && a.y <= l.y + l.height + 0.5), i = (a) => ({ x: t.x + n.x * a, y: t.y + n.y * a });
    let r = 0;
    for (; r < us.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < us.reach && o(i(r + 1)); ) r += 1;
    return r;
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = Me(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + n.x - vn.glyph, y: this.rect.y + n.y - vn.glyph, width: 2 * vn.glyph, height: 2 * vn.glyph });
    return t;
  }
}
class zw {
  constructor(t, n, s, o, i) {
    this.id = s, this.rects = o, this.root = _(t, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((r) => {
      const a = new Qe(t, _(t, "g", {}, this.root)), l = { x: r.x, y: r.y, width: r.width, height: r.height, rx: yl };
      _(t, "rect", { ...l, class: "rv-group-frame rv-group-fill" }, this.root);
      const c = [0, 1].map(() => ({ el: _(t, "rect", { ...l, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new te(t, this.root, "rv-group-label", P.groupLabel, i.measure));
      return { rect: r, outlines: c, labels: h, rings: a };
    }), this.mark = new pe(t, this.root, De, (r, a) => ({ element: Ye(r, a), dots: [] })), this.badge = new Zn(t, this.root, i);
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
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, Ie.padX * 2 + this.titleWidth + 2 * Ie.markGap), height: Ie.height }));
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
    const n = t.visible * ve(t);
    if (this.shown = n, H(this.root, n), n <= 0) return;
    const s = Qt(t.mark, "removed");
    for (const r of this.parts) {
      Ct(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, C(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), H(u.el, c));
      }), Ct(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: r.rect.x + Ie.padX, y: r.rect.y + Ie.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * Ie.padX), line: P.groupLabel.line }), u.opacity(c), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (l) => ({ d: jt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, yl + l) }));
    }
    const o = this.rect, i = o.y + Ie.top + P.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + Ie.padX + this.titleWidth + Ie.markGap, y: i, scale: Ie.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - Ie.badgeInset, y: i, scale: 1, align: "end" });
  }
}
class Aw {
  constructor(t, n, s, o, i, r) {
    this.stub = s, this.line = new Xr(t, n, s.edge, s.route, o, i, r, "rv-edge rv-stub"), this.name = new te(t, this.line.extra, "rv-stub-name", Es, r.measure);
  }
  stub;
  line;
  name;
  draw(t, n, s) {
    this.line.draw(t, 0, n), !(n * t.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: Es.line });
  }
}
class Pw {
  constructor(t, n, s) {
    this.env = s, this.holder = _(t, "g", {}, n), this.root = _(t, "g", { class: "rv-packet" }, this.holder), this.halo = _(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = _(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = _(t, "path", { class: "rv-packet-cross" }, this.root), this.text = _(t, "text", { "text-anchor": "middle", y: is(P.packet.size) }, this.root);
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
    const r = _(i, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -pn, y: -pn, width: 2 * pn, height: 2 * pn }, n);
    _(i, "rect", { x: -pn, y: -pn, width: 2 * pn, height: 2 * pn, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, C(this.holder, "mask", `url(#${s})`);
  }
  hide() {
    H(this.root, 0), this.clearMask(), C(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, C(this.holder, "mask", null));
  }
  setup(t, n) {
    if (this.tone === t && this.label === n) return;
    this.tone = t, this.label = n, C(this.root, "class", `rv-packet rv-packet-${t}`);
    const s = t === "error" ? ne.errorRoom : 0, o = ne.height, i = Yr(n, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = ne.dotWidth / 2;
    this.half = { x: r, y: n === null ? t === "event" ? r : a : o / 2 };
    let l;
    if (t === "event") {
      const c = n === null ? r : 7;
      l = n === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + c} ${-o / 2}H${r - c}L${r} 0L${r - c} ${o / 2}H${-r + c}Z`;
    } else {
      const c = n === null ? Math.min(r, a) : o / 2;
      l = jt(-r, -(n === null ? a : o / 2), i, n === null ? 2 * a : o, c);
    }
    if (C(this.shape, "d", l), C(this.halo, "d", l), C(this.text, "x", s / 2), this.text.textContent = n ?? "", t === "error") {
      const c = -r + 9;
      C(this.cross, "d", `M${$(c - 2.6)} -2.6L${$(c + 2.6)} 2.6M${$(c + 2.6)} -2.6L${$(c - 2.6)} 2.6`), H(this.cross, 1);
    } else H(this.cross, 0);
  }
}
class Rw {
  constructor(t, n, s, o) {
    this.owner = s, this.index = o, this.root = _(t, "g", { class: "rv-level" }, n), this.groups = _(t, "g", {}, this.root), this.edges = _(t, "g", {}, this.root), this.nodes = _(t, "g", {}, this.root), this.frames = _(t, "g", {}, this.root), this.stubs = _(t, "g", {}, this.root), this.packets = _(t, "g", {}, this.root);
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
function Cw(e, t, n) {
  const s = t.x + ne.halo, o = t.y + ne.halo, i = { x: e.x - s, y: e.y - o, width: 2 * s, height: 2 * o }, r = sv(i, n);
  return r.length === 1 && r[0] === i ? [{ rect: i, radius: o }] : r.map((a) => ({ rect: a, radius: 0 }));
}
function ro(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class Iw {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = pl(n.aspect), this.layout = eu(t.model, n.measure, this.aspect), this.element = _(s, "g", { class: "rv-scene rv-flow" });
    const o = _(s, "defs", {}, this.element);
    this.defs = o;
    const i = `${n.idPrefix}-hatch`;
    this.pattern = _(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), _(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = _(s, "g", { class: "rv-world" }, this.element), this.content = _(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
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
    const o = this.env.document, i = new Rw(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const l of s.groups) {
      const c = this.layout.rects.get(l), h = this.layout.parts.get(l) ?? (c ? [c] : []);
      h.length > 0 && this.groups.set(l, new zw(o, i.groups, l, h, this.env));
    }
    for (const l of s.edges) {
      const c = r?.layout.edges.get(l), h = this.model.get(l);
      if (!c || !h || !r) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(l);
      this.edges.set(l, new Xr(o, i.edges, l, Uh(c, r.x, r.y), u, d, this.env));
      const f = this.layout.stubs.get(l);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [g, m] of f) p.set(g, new Aw(o, i.stubs, m, u, d, this.env));
        this.stubs.set(l, p);
      }
    }
    const a = [];
    for (const l of s.nodes) {
      const c = this.layout.rects.get(l), h = this.layout.nodes.get(l);
      if (!c || !h) continue;
      const u = this.layout.frames.get(l) ?? null;
      this.nodes.set(l, new Tw(o, u ? i.frames : i.nodes, l, c, h, this.env, u, n)), u && a.push(l);
    }
    for (const l of a) this.buildLevel(l, n);
  }
  fits(t) {
    return pl(t) === this.aspect;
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
    const o = oe(n.lasting);
    if (s.type === "node") {
      if (t === o) return this.frameBounds(t);
      const a = this.layout.rects.get(t);
      return a ? _t(a, wl.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(t);
    if (o !== null && Rn(this.model, t, n.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(n.objects.get(t)?.status);
    return _t(ye([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), wl.edge);
  }
  bounds(t, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (t.kind === "all") {
      const r = oe(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: ye(o), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), i = oe(o.lasting);
    if (s.type === "edge") {
      if (i !== null && Rn(this.model, t, o.lasting)) {
        const c = this.stubs.get(t)?.get(i);
        if (!c) return;
        const h = c.line.labelRect(o.objects.get(t)?.status), u = c.stub.route.mid;
        return h ? _t(h, xt.textAnchorRoom) : { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const r = this.edges.get(t);
      if (!r) return;
      const a = r.geometry.mid, l = r.labelRect(o.objects.get(t)?.status);
      return l ? _t(l, xt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === i) {
      const r = this.layout.frames.get(t);
      if (r) return { x: r.rect.x, y: r.rect.y, width: r.rect.width, height: r.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t, n) {
    const s = n?.frame?.viewState ?? this.state(t), o = oe(s.lasting), i = `${String(t)}|${o ?? ""}`, r = this.obstacleCache.get(i);
    if (r) return r;
    const a = [], l = [];
    for (const [h, u] of this.nodes) {
      if (!s.drawn.has(h)) continue;
      const d = s.objects.get(h);
      if (h === o && u.frame) {
        a.push({ x: u.frame.rect.x, y: u.frame.rect.y, width: u.frame.rect.width, height: u.frame.title });
        continue;
      }
      a.push(_t(u.rect, vn.node));
      const f = u.badgeRect(d?.badge ?? null);
      f && a.push(_t(f, 2)), a.push(...u.cornerRects());
    }
    for (const [h, u] of this.groups)
      s.drawn.has(h) && a.push(...u.titleRects());
    for (const [h, u] of this.edges) {
      if (!s.drawn.has(h)) continue;
      const d = s.objects.get(h)?.status;
      if (o !== null && Rn(this.model, h, s.lasting)) {
        const p = this.stubs.get(h)?.get(o);
        if (!p) continue;
        const g = p.line.labelRect(d);
        g && a.push(_t(g, vn.label)), a.push(_t(p.stub.nameRect, vn.label)), l.push(p.line.geometry.samples);
        continue;
      }
      const f = u.labelRect(d);
      f && a.push(_t(f, vn.label)), l.push(u.geometry.samples.filter((p, g, m) => g % 4 === 0 || g === m.length - 1));
    }
    for (const h of s.moment.packets) {
      const u = Yr(h.label, h.tone, this.env.measure), d = this.trackFor(t, `packet:${String(h.index)}`, h.hops, u);
      if (d)
        for (const f of d.hops) {
          const p = Math.max(8, u / 2);
          for (let g = f.lo; g <= f.hi + 0.01; g += p) {
            const m = f.line.at(f.line.length > 0 ? g / f.line.length : 0).point;
            a.push({ x: m.x - u / 2, y: m.y - ne.height / 2, width: u, height: ne.height });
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
    const l = ne.height;
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const g = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), m = new os(g), b = m.length, v = (M, O) => {
        const S = m.at(M / Math.max(1, b)).point, A = m.at(O / Math.max(1, b)).point, T = Math.hypot(A.x - S.x, A.y - S.y) || 1;
        return { x: (A.x - S.x) / T, y: (A.y - S.y) / T };
      }, x = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (l / 2) + ne.clear;
      let y = x(v(0, Math.min(b, vl.probe))), w = b - x(v(b, Math.max(0, b - vl.probe)));
      w < y && (y = b / 2, w = b / 2), r.push({ line: m, lo: y, hi: w, start: a }), a += w - y;
    }
    const c = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(c)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const u = av({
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
    const o = cv(t.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(t, n) {
    return this.model.ancestors(t).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(No);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
        l = new Pw(this.env.document, a.packets, this.env);
        const u = ro(r.key), d = [...a.packetViews].filter(([f]) => ro(f) > u).sort((f, p) => ro(f[0]) - ro(p[0]))[0];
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
      r !== null && C(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: l } of o)
      C(r.holder, "visibility", null), C(r.root, "transform", Yt(a.x, a.y)), H(r.root, l), i.add(r);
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
      o.level !== null && !((t.open.get(o.level) ?? 0) > 0) || s.push(...Cw(o.point, o.view.half, o.hidden));
    return s;
  }
  covers() {
    return this.drawnCovers;
  }
  shapes(t) {
    return bw(this.engine, this.layout, t).map((n) => {
      if (n.form !== "body") return n;
      const s = this.nodes.get(n.id);
      if (!s || n.rect.width !== s.rect.width || n.rect.height !== s.rect.height) return n;
      const o = s.outline();
      return o ? { ...n, outline: o } : n;
    });
  }
  back(t) {
    return yw(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class jw {
  constructor(t) {
    this.scene = t, this.model = new Vr(t), this.machine = new Je(this.model.index, t.steps, jh(this.model)), this.selection = gw(this);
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
    return t < 0 ? or(this.model, this.machine, -1, 0, o, !1) : Zh(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return or(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Iw(this, t);
  }
}
const ds = /* @__PURE__ */ new Map(), Lw = 64;
function Nw(e) {
  const t = JSON.stringify(e), n = ds.get(t);
  if (n) return n;
  const s = Zw(e);
  if (ds.size >= Lw) {
    const o = ds.keys().next().value;
    o !== void 0 && ds.delete(o);
  }
  return ds.set(t, s), s;
}
function xl(e, t, n) {
  const s = ut.minText / Jh;
  return {
    width: (e * s + 2 * ut.pad) / ut.width * de.width,
    height: (t * s + 2 * ut.pad + n) / ut.height * de.height
  };
}
function Zw(e) {
  const t = new Vr(e), n = eu(t, Rs, ur), s = Vs(e.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ut.width, Rs), o = (d) => Math.max(d.width / de.width, d.height / de.height);
  let i = xl(n.top.width, n.top.height, s), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of e.steps) if (typeof d.open == "string") for (const f of [...t.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = xl(f.bounds.width, f.bounds.height, s);
    o(p) > o(i) && (i = p, r = `the inside of "${d}"`);
  }
  const l = [...t.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), c = l.length > 0 ? ` (the longest: ${Mt(l)})` : "", u = [...t.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${c}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Cs(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Dw(e) {
  return Cs({ ...e, id: e.id ?? Ah(e.from, e.to), style: e.style ?? "sync" });
}
function Fw(e) {
  return Cs({ ...e });
}
function Ww(e) {
  const { inside: t, ...n } = e, s = Cs({ ...n });
  return t && (s.inside = uu(t)), s;
}
function uu(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map(Ww),
    edges: (e.edges ?? []).map(Dw),
    groups: (e.groups ?? []).map(Fw)
  };
}
function Gw(e) {
  const { send: t, ...n } = e, s = Cs({ ...n });
  return t && (s.send = t.map((o) => Cs({ ...o, tone: o.tone ?? "request" }))), s;
}
function Hw(e) {
  const t = uu(e), n = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map(Gw)
  };
  return e.id !== void 0 && (n.id = e.id), e.summary !== void 0 && (n.summary = e.summary), n;
}
const du = [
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
], Vw = ["sync", "async", "data"], fu = ["right", "down"], Uw = ["request", "response", "event", "data", "error"], pu = Dt({
  id: ie.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: se,
  to: se,
  label: Pe.optional(),
  style: ze(Vw).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Xe().optional(),
  ...Ae
}), gu = Dt({
  id: ie,
  label: Pe,
  hidden: Xe().optional(),
  ...Ae
}), mu = Dt({
  id: ie,
  kind: ze(du),
  label: Pe,
  sublabel: Zs.optional(),
  group: ie.optional().describe("Id of a group on the same level"),
  hidden: Xe().optional(),
  get inside() {
    return Bw.optional();
  },
  ...Ae
}), Bw = Dt({
  direction: ze(fu).optional(),
  get nodes() {
    return Et(mu).min(1).max(Y.nodesPerLevel.hard);
  },
  edges: Et(pu).max(Y.edgesPerLevel.hard).optional(),
  groups: Et(gu).max(Y.groupsPerLevel.hard).optional()
}), qw = Dt({
  path: Et(se).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Gt().min(1).max(Y.packetLabel.hard).optional(),
  tone: ze(Uw).optional(),
  with: es("previous").optional().describe("Start together with the packet before it")
}), Xw = {
  direction: ze(fu).optional(),
  nodes: Et(mu).min(1).max(Y.nodesPerLevel.hard),
  edges: Et(pu).max(Y.edgesPerLevel.hard).optional(),
  groups: Et(gu).max(Y.groupsPerLevel.hard).optional()
}, Yw = {
  send: Et(qw).max(Y.packetsPerStep.hard).optional(),
  open: Gt().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Kw = Ds("flow", Xw, Yw), Jw = 3, Qw = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Jw * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${P.packet.size}px; font-weight: ${P.packet.weight}; }
`, t0 = Fs({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Kw,
  css: Qw,
  normalise: Hw,
  check: (e, t, n) => {
    ev(e, t, n);
  },
  size: (e) => Nw(e),
  engine: (e) => new jw(e)
}), e0 = [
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
], n0 = [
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
], s0 = 0.63;
function kl(e) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of e) {
    for (const i of o) t.set(i, s);
    n = Math.max(n, s);
  }
  return { widths: t, widest: n };
}
const $l = { regular: kl(e0), bold: kl(n0) }, Ml = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * s0;
    const { widths: n, widest: s } = t.weight >= 600 ? $l.bold : $l.regular;
    let o = 0;
    for (const i of e) o += n.get(i) ?? s;
    return o * t.size;
  }
}, bt = {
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
}, bu = {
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
}, Do = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function o0(e) {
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
const yu = {
  normal: { minWidth: bt.minWidth, maxText: bt.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, i0 = 9;
function r0(e, t) {
  const n = i0 + bt.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + n;
    case "pipe":
      return t - 4.4 + bt.pipeRx * 0.7 + n;
    case "person":
      return 2 * (t + bu.badgeDx - 16);
    case "cloud":
      return t + Do.side - 8 + Do.side + 8 + n;
    case "page":
      return t + bt.fold - 8 + n;
    default:
      return t - 8 + n;
  }
}
function a0(e, t, n, s = yu.normal, o = []) {
  const i = o0(e);
  let r = 0, a = 1;
  for (const x of t) {
    let y = he(x, P.label, s.maxText, n);
    for (let w = 1; y.length > bt.maxLines && w <= bt.widen; w++) y = he(x, P.label, s.maxText * (1 + w / bt.widen), n);
    a = Math.max(a, y.length), r = Math.max(r, hn(y, P.label, n));
  }
  r = Math.ceil(r);
  const l = a * P.label.line, c = i !== "person", h = c ? bt.glyph + bt.glyphGap : 0;
  let u = bt.padX, d = bt.padX, f = bt.padY, p = bt.padY;
  i === "cylinder" ? (f = bt.capRy * 2 + 7, p = 9) : i === "pipe" ? (u = bt.pipeRx * 2 + 6, d = bt.pipeRx + 12) : i === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : i === "page" ? d = bt.padX + 4 : i === "person" && (f = 8 + bt.figure + 6, p = 6, u = 8, d = 8);
  const g = Math.max(0, ...o.map((x) => Me(x, n)));
  g > 0 && (i === "box" || i === "page") && (f = Math.max(f, bt.badgeClear)), g > 0 && i === "pipe" && (f = Math.max(f, bt.pipeBadgeClear));
  let m = u + h + r + d, b = f + l + p;
  i === "person" ? m = Math.max(m, bt.personWidth) : m = Math.max(m, s.minWidth), g > 0 && (m = Math.max(m, Math.ceil(r0(i, g)))), i !== "person" && (b = Math.max(b, bt.minHeight + (i === "cylinder" ? 8 : 0))), m = Math.ceil(m / 2) * 2, b = Math.ceil(b / 2) * 2;
  const v = i === "person" ? (m - r) / 2 : u + (m - u - d - h - r) / 2;
  return {
    shape: i,
    kind: e,
    width: m,
    height: b,
    glyph: c,
    textX: i === "person" ? m / 2 : v + h,
    textTop: f,
    textBottom: b - p,
    textWidth: r,
    centred: i === "person",
    badged: g > 0
  };
}
function vu(e) {
  const t = e.width, n = e.height, s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = bt.capRy;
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
      const o = bt.pipeRx;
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
      const o = bu, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Do, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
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
      const o = bt.fold;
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
      return { body: jt(0, 0, t, n, bt.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const l0 = { radius: bt.radius, capRy: bt.capRy, pipeRx: bt.pipeRx, fold: bt.fold, cloud: Do };
function c0(e, t) {
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - t) / 2;
  const n = e.glyph ? bt.glyph + bt.glyphGap : 0, s = e.textX - n, o = e.badged ? vu(e).badge.y + ce.height / 2 : 0;
  return au({ shape: e.shape, width: e.width, height: e.height, spec: l0 }, s, s + n + e.textWidth, t, o);
}
const vo = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, qt = {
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
}, h0 = [60, 80, 110, 150, 200, 260], ao = 10, u0 = Math.min(P.label.size, P.edgeLabel.size), Fo = ut.minText / u0, Sl = 1.25, fr = 16 / 9, d0 = 0.95, f0 = 0.99;
function _l(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / fr) / Math.log(Sl));
  return fr * Sl ** Math.max(-8, Math.min(8, t));
}
function wo(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function p0(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function g0(e, t) {
  return e.scene.steps.some((n) => {
    const s = n.set?.[t]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function m0(e, t, n, s) {
  let o = 0, i = 1;
  for (const l of wo(e, t)) {
    const c = he(l, P.edgeLabel, n, s);
    i = Math.max(i, c.length), o = Math.max(o, hn(c, P.edgeLabel, s));
  }
  const r = p0(e, t) ? qt.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * P.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: g0(e, t) ? qt.statusRoom : 0 };
}
function lo(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function El(e, t, n) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: n.x + (t.x - n.x) * 0.5523, y: n.y + (t.y - n.y) * 0.5523 }, n];
}
function Ol(e, t) {
  return qt.loopWidth + qt.loopLabelGap + e.statusRoom + e.width + t;
}
function b0(e, t) {
  return e ? Math.max(qt.loopHeight, t.height) : t.statusRoom + t.height + qt.labelGap;
}
const y0 = [
  { name: "narrow", gap: vo.narrowGap, pad: qt.narrowPad },
  { name: "compact", gap: vo.compactGap, pad: qt.pad },
  { name: "normal", gap: vo.gap, pad: qt.pad }
];
function Ei(e, t) {
  const n = /* @__PURE__ */ new Set();
  for (const s of e.scene.steps) {
    const o = s.set?.[t]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function v0(e, t, n, s, o) {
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
function w0(e, t, n, s, o) {
  const i = e.scene, r = yu[s.name], a = s.pad;
  qr(t, [
    ...i.participants.flatMap((T) => wo(e, T.id).map((R) => [R, P.label, r.maxText])),
    ...i.messages.flatMap((T) => wo(e, T.id).map((R) => [R, P.edgeLabel, n]))
  ]), Hs(t, i.participants.flatMap((T) => Ei(e, T.id).map((R) => [R, P.badge])));
  const l = i.participants.map((T) => a0(T.kind, wo(e, T.id), t, r, Ei(e, T.id))), c = new Map(i.messages.map((T) => [T.id, m0(e, T.id, n, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((T, R) => {
    h.has(T.id) || h.set(T.id, R);
  });
  const u = l.length, d = i.participants.map((T) => Ei(e, T.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (T, R) => ((l[R]?.width ?? 0) + (l[R + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[R] ? vo.badgeClear : 0)), p = new Array(u).fill(0);
  for (const T of i.messages) {
    const R = h.get(T.from), j = c.get(T.id);
    if (R === void 0 || !j || T.from !== T.to) continue;
    const W = Ol(j, a);
    R + 1 < u && (f[R] = Math.max(f[R] ?? 0, W)), p[R] = Math.max(p[R] ?? 0, W);
  }
  const g = v0(e, c, h, f, a), m = [];
  for (let T = 0; T < u; T++) m.push(T === 0 ? (l[0]?.width ?? 0) / 2 : (m[T - 1] ?? 0) + (f[T - 1] ?? 0));
  const b = Math.max(0, ...l.map((T) => T.height)), v = /* @__PURE__ */ new Map();
  i.participants.forEach((T, R) => {
    const j = l[R];
    if (!j || v.has(T.id)) return;
    const W = m[R] ?? 0, I = { x: W - j.width / 2, y: b - j.height, width: j.width, height: j.height };
    v.set(T.id, { box: j, rect: I, x: W, lifeline: { top: b, bottom: b } });
  });
  let x = b + qt.firstGap;
  const y = /* @__PURE__ */ new Map();
  let w = b;
  for (const T of i.messages) {
    const R = c.get(T.id), j = h.get(T.from), W = h.get(T.to);
    if (!R || j === void 0 || W === void 0 || y.has(T.id)) continue;
    const I = m[j] ?? 0, tt = m[W] ?? 0, st = b0(j === W, R);
    if (j === W) {
      const lt = x + (st - qt.loopHeight) / 2, it = lt + qt.loopHeight, nt = I + qt.loopWidth, ft = qt.corner, X = [
        lo({ x: I, y: lt }, { x: nt - ft, y: lt }),
        El({ x: nt - ft, y: lt }, { x: nt, y: lt }, { x: nt, y: lt + ft }),
        lo({ x: nt, y: lt + ft }, { x: nt, y: it - ft }),
        El({ x: nt, y: it - ft }, { x: nt, y: it }, { x: nt - ft, y: it }),
        lo({ x: nt - ft, y: it }, { x: I, y: it })
      ], K = { x: nt + qt.loopLabelGap, y: lt + qt.loopHeight / 2 - R.height / 2, width: R.width, height: R.height };
      y.set(T.id, {
        id: T.id,
        self: !0,
        from: I,
        to: I,
        gap: j + 1 < u ? j : null,
        y: lt,
        route: {
          segments: X,
          mid: { x: nt, y: (lt + it) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + R.statusRoom },
          end: { x: I, y: it },
          endDirection: { x: -1, y: 0 },
          start: { x: I, y: lt }
        },
        label: R,
        band: { x: I, y: Math.min(lt, K.y), width: Ol(R, a), height: Math.max(it, K.y + K.height) - Math.min(lt, K.y) }
      }), w = Math.max(it, K.y + K.height);
    } else {
      const lt = x + st, it = g.get(T.id) ?? Math.min(j, W), nt = { x: ((m[it] ?? I) + (m[it + 1] ?? tt)) / 2, y: lt }, ft = { x: nt.x - R.width / 2, y: lt - qt.labelGap - R.height, width: R.width, height: R.height };
      y.set(T.id, {
        id: T.id,
        self: !1,
        from: I,
        to: tt,
        gap: it,
        y: lt,
        route: {
          segments: [lo({ x: I, y: lt }, { x: tt, y: lt })],
          mid: nt,
          axis: "horizontal",
          label: ft,
          labelAside: { ...ft, y: ft.y - R.statusRoom },
          end: { x: tt, y: lt },
          endDirection: { x: Math.sign(tt - I), y: 0 },
          start: { x: I, y: lt }
        },
        label: R,
        band: { x: Math.min(I, tt), y: x, width: Math.abs(tt - I), height: st }
      }), w = lt;
    }
    x += st + qt.rowGap;
  }
  const M = y.size > 0 ? w + qt.lastGap : b + qt.emptyLifeline;
  for (const T of v.values()) T.lifeline = { top: T.rect.y + T.rect.height, bottom: M };
  let O = 1 / 0, S = -1 / 0;
  for (const T of v.values())
    O = Math.min(O, T.rect.x), S = Math.max(S, T.rect.x + T.rect.width);
  p.forEach((T, R) => {
    T > 0 && (S = Math.max(S, (m[R] ?? 0) + T));
  }), Number.isFinite(O) || (O = 0, S = 0);
  const A = { x: O - ao, y: -ao, width: S - O + 2 * ao, height: M + ao };
  return { width: A.width, height: A.height, layout: { aspect: o, wrap: n, style: s.name, heads: v, messages: y, top: A } };
}
function x0(e, t, n) {
  const s = n >= ut.width / ut.height, o = s ? ut.width : ut.height * n, i = s ? ut.width / n : ut.height;
  return Math.min(ut.maxScale, (o - 2 * ut.pad) / Math.max(1, e), (i - 2 * ut.pad) / Math.max(1, t));
}
function wu(e, t, n) {
  const s = y0.flatMap((l) => h0.map((c) => w0(e, t, c, l, n))), o = s.map((l) => x0(l.width, l.height, n)), i = Math.max(...o), r = i >= Fo ? Math.max(Fo, i * d0) : i * f0;
  let a = s[0];
  return s.forEach((l, c) => {
    (o[c] ?? 0) >= r && (a = l);
  }), a.layout;
}
const k0 = [
  { name: "participant", line: !1, hideable: !0, patch: { status: Ke, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Wr, badge: !1, label: !0, sublabel: !1 } }
];
class Jr {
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
  index = new Gs(k0);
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
const fs = /* @__PURE__ */ new Map(), $0 = 64;
function M0(e, t, n) {
  return {
    width: (e * Fo + 2 * ut.pad) / ut.width * de.width,
    height: (t * Fo + 2 * ut.pad + n) / ut.height * de.height
  };
}
function S0(e) {
  const t = [...e].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Mt(t)})` : "";
}
function _0(e) {
  const t = new Jr(e), n = wu(t, Ml, fr), s = Vs(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ut.width, Ml), o = M0(n.top.width, n.top.height, s), i = S0(e.messages.map((a) => a.label)), r = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function E0(e) {
  const t = JSON.stringify(e), n = fs.get(t);
  if (n) return n;
  const s = _0(e);
  if (fs.size >= $0) {
    const o = fs.keys().next().value;
    o !== void 0 && fs.delete(o);
  }
  return fs.set(t, s), s;
}
const O0 = du, T0 = ["sync", "async", "reply"], pr = ["start", "end"], Wo = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, z0 = Dt({
  id: ie,
  kind: ze(O0),
  label: Pe,
  hidden: Xe().optional(),
  ...Ae
}), A0 = Dt({
  id: ie,
  from: se.describe("Id of the participant that sends the message"),
  to: se.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Pe,
  style: ze(T0).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...Ae
}), P0 = {
  participants: Et(z0).min(1).max(Wo.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: Et(A0).max(Wo.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, R0 = {
  at: Gt().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, C0 = Ds("sequence", P0, R0);
function Tl(e, t) {
  return { at: t, reached: e.reach(t) };
}
function I0(e, t, n) {
  return e.messages.filter((s) => {
    const o = e.rowOf(s);
    return o >= t.reached && o < n.reached;
  });
}
function j0(e, t) {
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
  const a = r.size > 0 ? `show the ${r.size === 1 ? "participant" : "participants"} ${Mt([...r])} with "show"` : "";
  if (i) return a || void 0;
  const l = `move the cursor to it with "at": ${E(t)}`, c = [...new Set(n.ends)].filter((h) => e.get(h)?.hidden === !0);
  return c.length > 0 ? `${l} and show ${Mt(c)} with "show"` : l;
}
function xu(e) {
  return {
    initial: () => Tl(e, "start"),
    lasting: (t, n) => n.at === void 0 ? t : Tl(e, n.at),
    moment: () => null,
    gate: (t, n) => !e.isMessage(t) || e.rowOf(t) < n.reached,
    gateReason: (t, n) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${E(n.lasting.at)})`;
    },
    gateHint: (t) => j0(e, t),
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || !e.isMessage(t)))
        return {
          message: `${E(t)} is a message, which ${E(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${E(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, n) => {
      const { prev: s, cur: o } = t;
      return I0(e, s.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
        id: `message:${i}`,
        kind: "message",
        targets: [i],
        stepOrder: n.at === i ? 0 : 1 / 0,
        sceneOrder: e.index.order(i),
        timing: { at: "message", duration: At.message, arrives: i }
      }));
    }
  };
}
const zl = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function L0(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.messages;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    s = !0, t.error(["messages", r, "hidden"], zl.message, zl.hint);
    const { hidden: a, ...l } = i;
    return l;
  });
  return s ? { ...e, messages: o } : e;
}
function N0(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${E(o.id)} is already used at ${Be(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  sn(n, ["participants"], t.participants.length, Wo.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), sn(n, ["messages"], t.messages.length, Wo.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => ke(n, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    ke(n, r, o), pr.includes(o.id) && n.error([...r, "id"], `A message cannot have the id ${E(o.id)}: "at": ${E(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${E(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const l = o[a], c = e.get(l);
      c ? c.type !== "participant" && n.error([...r, a], `${E(l)} is ${jn(c.type)}, not a participant.`, `"from" and "to" name participants: ${Mt(s)}.`) : n.error([...r, a], `No participant with id ${E(l)}.`, fe(l, s) ?? `Participants: ${Mt(s)}.`);
    }
  });
}
class Z0 {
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
    if (pr.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, i = this.model.get(n), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${Mt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = fe(n, [...pr, ...o]);
      s.error(t, `No message with id ${E(n)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((l) => this.model.get(l)?.ends?.includes(n));
      s.error(t, `${E(n)} is ${jn(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${E(n)}: ${Mt(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function D0(e, t) {
  const n = t.sink, s = new Jr(e);
  N0(s, e, n), zt(n, ["title"], e.title, Y.sceneTitle, "The title"), zt(n, ["summary"], e.summary, Y.summary, "The summary"), Ws(n, e.steps.length, t.inDeck);
  const o = new Je(s.index, e.steps, xu(s)), i = new Z0(s, o.refs(n));
  return e.steps.forEach((r, a) => i.check(a)), { model: s, states: o.states };
}
function F0(e, t, n) {
  if (n !== "full") return !1;
  const s = e.state(t);
  if (s.pulse.length > 0) return !0;
  for (const [o, i] of s.objects) if (i.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function W0(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.objectFrames(n, r, o, i, (c, h) => h ? Kt(o.byId.get(`message:${c}`), r) : 1), l = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const c of e.messages) {
      const h = o.byId.get(`message:${c}`), u = a.get(c);
      !h || !u || u.entering !== "appear" || (l.set(c, $e(Kt(h, r))), a.set(c, { ...u, visible: 1 }));
    }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: F0(t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: a,
    drawing: l,
    busyPhase: ui(r, i)
  };
}
function Al(e, t, n, s, o) {
  const i = e.settled(t, n, s, o);
  return { common: i.common, step: t, t: 0, motion: s, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const G0 = {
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
}, H0 = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function V0(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function ku(e, t) {
  const n = e.get(t), s = n?.participant ?? n?.message, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function U0(e, t, n, s) {
  const o = e.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const i = [];
  for (const r of e.messages) {
    const a = e.get(r)?.ends;
    if (!a || !n.drawn.has(r)) continue;
    const l = s.objects.get(r)?.label ?? null;
    a[0] === t && i.push({ role: "sends-to", id: a[1], label: n.label(a[1]), via: r, viaLabel: l }), a[1] === t && i.push({ role: "receives-from", id: a[0], label: n.label(a[0]), via: r, viaLabel: l });
  }
  return { type: "participant", noun: G0[o.kind], kind: o.kind, ...ku(e, t), relations: i };
}
function B0(e, t, n) {
  const s = e.get(t);
  if (s?.type !== "message" || !s.ends) return;
  const [o, i] = s.ends, r = s.style ?? "sync", a = [];
  n.drawn.has(o) && a.push({ role: "from", id: o, label: n.label(o) }), n.drawn.has(i) && a.push({ role: "to", id: i, label: n.label(i) });
  const l = [o === i ? `from ${E(n.label(o))} to itself` : `from ${E(n.label(o))} to ${E(n.label(i))}`, H0[r]], c = e.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...ku(e, t),
    extra: { style: r, from: o, to: i },
    where: l,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(c)} of ${String(e.messages.length)} in the exchange.`]
  };
}
function q0(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.participants.filter((s) => n.has(s)), ...t.messages.filter((s) => n.has(s))],
    label: (n, s) => V0(s, n),
    facts: (n, s) => {
      const o = s.state;
      return t.get(n)?.type === "participant" ? U0(t, n, s, o) : B0(t, n, s);
    }
  };
}
function X0(e, t, n, s) {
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
const Y0 = 9, Bn = { head: 6, label: 3, glyph: Y0 }, Pl = { head: 10, message: 6 }, He = { side: 22, above: 34, below: 26 };
function K0(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
function J0(e, t) {
  const n = { x: e.x - t.x * ($t.length + $t.back), y: e.y - t.y * ($t.length + $t.back) }, s = { x: e.x - t.x * ($t.length + 1), y: e.y - t.y * ($t.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: n.x + o.x * $t.half, y: n.y + o.y * $t.half }, r = { x: n.x - o.x * $t.half, y: n.y - o.y * $t.half };
  return `M${$(i.x)} ${$(i.y)}L${$(e.x)} ${$(e.y)}L${$(r.x)} ${$(r.y)}M${$(s.x)} ${$(s.y)}L${$(e.x)} ${$(e.y)}`;
}
class Q0 {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: l, rect: c } = i;
    this.paths = vu(l), this.lifeline = _(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, s), this.root = _(t, "g", { class: `rv-node rv-participant rv-kind-${l.kind}`, "data-id": o, transform: Yt(c.x, c.y) }, n), this.rings = new Qe(t, _(t, "g", {}, this.root)), this.fill = _(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = _(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && _(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: _(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    l.glyph && (this.kind = Fh(t, l.kind), this.root.appendChild(this.kind));
    const h = _(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new te(t, h, "rv-label", P.label, r.measure)), this.mark = new pe(t, this.root, De, (u, d) => ({ element: Ye(u, d), dots: [] })), this.status = new pe(t, this.root, Ke, (u, d) => d === "idle" ? null : rs(u, d)), this.badge = new Zn(t, this.root, r);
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
    return n === void 0 && (n = he(t, P.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, n)), n;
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
    const s = t.visible * ve(t);
    if (this.shown = s, H(this.root, s), H(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, i = Qt(t.status, "off"), r = Qt(t.status, "error"), a = Qt(t.mark, "removed");
    H(this.fill, 1 - i), H(this.hatch, r), Ct(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), H(g.el, f));
    });
    const l = Math.max(1, this.lines(t.label.to)) * P.label.line, c = c0(o, l), h = o.centred ? "middle" : "start";
    Ct(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: o.textX, y: c, anchor: h, width: o.textWidth, line: P.label.line }), g.opacity(f), g.strike(a), g.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && C(this.kind, "transform", Yt(o.textX - bt.glyph - bt.glyphGap, c + P.label.line / 2 - bt.glyph / 2));
    const u = this.paths;
    this.status.draw(t.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(t.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(t.pulses, (d) => K0(u, d));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = Me(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - Bn.glyph, y: this.rect.y + t.y - Bn.glyph, width: 2 * Bn.glyph, height: 2 * Bn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: n } = this.placed;
    return [
      { x: t, y: n.top },
      { x: t, y: n.bottom }
    ];
  }
}
class tx {
  constructor(t, n, s, o, i, r) {
    if (this.placed = s, this.line = new Xr(t, n.messages, s.id, s.route, o, s.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const l = J0(s.route.end, s.route.endDirection);
      for (const c of this.line.root.querySelectorAll(".rv-arrow")) C(c, "d", l);
    }
    const a = _(t, "clipPath", { id: r }, n.defs);
    this.clip = _(t, "rect", {}, a), this.clipRef = `url(#${r})`;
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
        C(this.clip, "x", o.x - He.side), C(this.clip, "width", o.width + 2 * He.side), C(this.clip, "y", o.y - He.side), C(this.clip, "height", Math.max(0, He.side + t * (o.height + He.side)));
      } else {
        const o = s.to >= s.from, i = s.from + t * (s.to - s.from), r = o ? s.from - He.side : i, a = o ? i : s.from + He.side;
        C(this.clip, "x", r), C(this.clip, "width", Math.max(0, a - r)), C(this.clip, "y", s.band.y - He.above), C(this.clip, "height", s.band.height + He.above + He.below);
      }
    }
    n !== this.clipped && (this.clipped = n, C(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(t, n) {
    this.setClip(n), this.line.draw(t, 0);
  }
}
class ex {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = _l(n.aspect), this.layout = wu(t.model, n.measure, this.aspect), this.element = _(s, "g", { class: "rv-scene rv-sequence" });
    const o = _(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = _(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), _(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = _(s, "g", { class: "rv-world" }, this.element), this.content = _(s, "g", { class: "rv-content" }, this.world);
    const r = _(s, "g", { class: "rv-lifelines" }, this.content), a = _(s, "g", { class: "rv-messages" }, this.content), l = _(s, "g", { class: "rv-participants" }, this.content);
    for (const c of this.model.participants) {
      const h = this.layout.heads.get(c);
      h && this.heads.set(c, new Q0(s, l, r, c, h, n, `url(#${i})`));
    }
    this.model.messages.forEach((c, h) => {
      const u = this.layout.messages.get(c), d = this.model.get(c);
      !u || !d || this.messages.set(c, new tx(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return _l(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const n = this.messages.get(t);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return _t(ye([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), Pl.message);
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(t);
        return s ? _t(s.rect, Pl.head) : void 0;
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
    const i = this.state(n.step), r = o.labelRect(i.objects.get(t)?.status), a = o.line.geometry.mid;
    return r ? _t(r, xt.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [];
    for (const [a, l] of this.heads) {
      if (!s.drawn.has(a)) continue;
      o.push(_t(l.rect, Bn.head));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(_t(c, 2)), o.push(...l.cornerRects()), i.push(l.lifelinePoints());
    }
    for (const [a, l] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const c = l.labelRect(s.objects.get(a)?.status);
      c && o.push(_t(c, Bn.label)), i.push(l.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
    return X0(
      this.engine,
      (s) => {
        const o = this.heads.get(s);
        return o ? { rect: o.placed.rect, radius: bt.radius } : void 0;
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
class nx {
  constructor(t) {
    this.scene = t, this.model = new Jr(t), this.machine = new Je(this.model.index, t.steps, xu(this.model)), this.selection = q0(this);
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
    return t < 0 ? Al(this.machine, -1, 0, o, !1) : W0(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Al(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new ex(this, t);
  }
}
function Oi(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function sx(e) {
  const t = {
    version: 1,
    template: "sequence",
    title: e.title,
    participants: e.participants.map((n) => Oi({ ...n })),
    messages: e.messages.map((n) => Oi({ ...n, style: n.style ?? "sync" })),
    steps: e.steps.map((n) => Oi({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const ox = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Rl = Fs({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: C0,
  css: ox,
  normalise: sx,
  check: (e, t, n) => {
    D0(t, n);
  },
  size: (e) => E0(e),
  engine: (e) => new nx(e)
}), ix = {
  ...Rl,
  validate(e, t) {
    const n = t.sink.errors.length, s = L0(e, t.sink), o = Rl.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, Vt = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, xe = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, yt = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ht = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, gr = { turn: 20, radius: 8 }, Cl = { keep: 0.8, tie: 1.02 }, rx = Math.min(P.label.size, P.groupLabel.size, P.packet.size), mr = ut.minText / rx, br = 16 / 9, Il = 1.25;
function jl(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / br) / Math.log(Il));
  return br * Il ** Math.max(-8, Math.min(8, t));
}
function ax(e, t, n, s = 0) {
  const o = ut.height - 2 * ut.pad - s, i = ut.height * n - 2 * ut.pad;
  return Math.min(ut.maxScale, i / Math.max(1, e), o / Math.max(1, t));
}
function $u(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(Br) ? P.sublabelMono : P.sublabel;
}
function Mu(e, t, n) {
  return e * P.label.line + (t > 0 ? Vt.subGap + t * n.line : 0);
}
function lx(e, t, n) {
  const s = $u(e, t);
  let o = 0, i = 1, r = 0;
  for (const c of e.variants(t, "label")) {
    const h = he(c, P.label, Vt.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, hn(h, P.label, n));
  }
  for (const c of e.variants(t, "sublabel")) {
    const h = he(c, s, Vt.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, hn(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Vt.minWidth, 2 * Vt.padX + o) / 2) * 2, l = Math.ceil(Math.max(Vt.minHeight, 2 * Vt.padY + Mu(i, r, s)) / 2) * 2;
  return { id: t, width: a, height: l, textWidth: o, subStyle: s };
}
function cx(e, t) {
  if (e === void 0) return { width: yt.dotWidth, height: yt.dotHeight, lines: [] };
  const n = he(e, P.packet, yt.maxText, t);
  return { width: Math.ceil(hn(n, P.packet, t)) + 2 * yt.padX, height: n.length * P.packet.line + 2 * yt.padY, lines: n };
}
function hx(e, t) {
  const n = /* @__PURE__ */ new Map();
  let s = Vt.minHeight;
  qr(t, [
    ...e.stages.flatMap((c) => [
      ...e.variants(c, "label").map((h) => [h, P.label, Vt.maxText]),
      ...e.variants(c, "sublabel").map((h) => [h, $u(e, c), Vt.maxText])
    ]),
    ...e.lanes.flatMap((c) => e.variants(c, "label").map((h) => [h, P.groupLabel, ht.maxText])),
    ...e.scene.item !== void 0 ? [[e.scene.item, P.packet, yt.maxText]] : []
  ]), Hs(t, e.lanes.flatMap((c) => e.variants(c, "badge").map((h) => [h, P.badge])));
  for (const c of e.stages) {
    const h = lx(e, c, t);
    n.set(c, h), s = Math.max(s, h.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const c of e.lanes) {
    let h = 0, u = 1;
    for (const d of e.variants(c, "label")) {
      const f = he(d, P.groupLabel, ht.maxText, t);
      u = Math.max(u, f.length), h = Math.max(h, hn(f, P.groupLabel, t));
    }
    o.set(c, { width: Math.ceil(h), lines: u, height: Math.max(ht.title, u * P.groupLabel.line + 2 * ht.titleTop), marked: e.marked(c) }), i.set(c, Math.max(0, ...e.variants(c, "badge").map((d) => Me(d, t))));
  }
  const r = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < r.length; c++) {
    const h = r[c - 1] ?? -1, u = r[c] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const l = /* @__PURE__ */ new Map();
  for (const c of e.stages) l.set(c, Math.max(0, ...e.variants(c, "badge").map((h) => Me(h, t))));
  return { model: e, measure: t, boxes: n, stageHeight: s, token: cx(e.scene.item, t), titles: o, badges: i, stageBadges: l, hasEnd: r.includes(e.count), traversed: a };
}
function Su(e, t) {
  const n = e.boxes.get(t)?.width ?? 0, s = e.stageBadges.get(t) ?? 0;
  return Math.max(n, s > 0 ? s - ce.overhang + Vt.glyph + Vt.badgeClear : 0);
}
function _u(e) {
  return Math.max(e.token.width - xe.gap + 2 * yt.spill, Vt.minWidth);
}
function Eu(e, t) {
  return e.y + e.height + yt.gap + t.height / 2;
}
function yr(e) {
  return e.stageHeight + yt.gap + e.token.height + yt.below;
}
function Go(e) {
  return Math.max(0, ...e.badges.values());
}
function Ho(e) {
  let t = 0;
  for (const n of e.titles.values()) t = Math.max(t, ht.labelPad + n.width + (n.marked ? ht.markRoom : 0));
  return t;
}
function Ou(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function Tu(e, t) {
  return e.stages.map((n, s) => {
    const o = Math.floor(s / t), i = s % t, r = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function ux(e, t) {
  const n = Math.ceil(e.count / t), s = Tu(e, t), o = [], i = [], r = Ou(e);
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
      i.push({ lane: f, rows: m.length > 0 || f === null ? [g] : [], gap: f === null ? xe.rowGap : p === 0 && l > 0 ? ht.blockGap : ht.gap });
    }), a = h;
  }
  return o.sort((l, c) => e.position(l.id) - e.position(c.id)), { cells: o, parts: i };
}
function dx(e, t, n) {
  const s = Tu(e, t), o = /* @__PURE__ */ new Map(), i = s.map((c, h) => {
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
    }), r.push({ lane: c, rows: h, gap: ht.gap });
  }
  return { cells: i.map((c) => ({ id: c.id, row: a.get(`${c.lane}\0${String(c.sub)}`) ?? 0, column: c.column, dir: c.dir })), parts: r };
}
function fx(e, t) {
  const n = [], s = [];
  let o = 0, i = 0, r = 1;
  e.stages.forEach((a, l) => {
    const c = e.laneOf(a), h = l > 0 ? e.stages[l - 1] : void 0, u = h === void 0 || e.laneOf(h) !== c;
    if (h !== void 0) {
      const f = i + r;
      f >= 0 && f < t ? (i = f, u && o++) : (o++, r = -r);
    }
    u && s.push({ lane: c, rows: [], gap: ht.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: i, dir: r });
  });
  for (const a of Ou(e)) s.push({ lane: a, rows: [], gap: ht.gap });
  return { cells: n, parts: s };
}
function px(e, t, n) {
  const { model: s, token: o } = e, i = s.hasLanes, { cells: r, parts: a } = n === "runs" ? fx(s, t) : n === "whole" ? dx(s, t, e.hasEnd) : ux(s, t), l = new Array(t).fill(_u(e));
  for (const X of r) l[X.column] = Math.max(l[X.column] ?? 0, Su(e, X.id));
  const c = o.width + yt.slot, h = -12;
  if (i && t >= 2) {
    const X = h + Ho(e) + ht.clear - (c + xe.gap / 2);
    X > (l[0] ?? 0) && (l[0] = Math.ceil(X));
  }
  const u = [];
  let d = c;
  for (let X = 0; X < t; X++)
    u.push(d), d += (l[X] ?? 0) + xe.gap;
  const f = d - xe.gap, p = r[r.length - 1], g = (X) => (u[X] ?? 0) + (l[X] ?? 0);
  let m = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (m = f + yt.slot + o.width);
  let b = m + ht.padX;
  if (i) {
    const X = t >= 2 ? (u[t - 1] ?? 0) - xe.gap / 2 : (u[0] ?? 0) + (l[0] ?? 0) / 2;
    b = Math.max(b, X + ht.clear + ht.badgeEnd + Go(e)), b = Math.max(b, h + Ho(e) + ht.clear + ht.badgeEnd + Go(e));
  }
  const v = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map();
  let y = 0;
  a.forEach((X, K) => {
    if (K > 0 && (y += X.gap), X.lane === null) {
      for (const z of X.rows)
        v.set(z, y + xe.top), y += xe.top + yr(e);
      return;
    }
    const Ot = e.titles.get(X.lane)?.height ?? ht.title;
    let J = y + Ot;
    for (const z of X.rows)
      v.set(z, J + ht.top), J += ht.top + yr(e);
    X.rows.length === 0 && (J += ht.top + e.stageHeight / 2);
    const et = J + ht.bottom;
    x.set(X.lane, [...x.get(X.lane) ?? [], { rect: { x: h, y, width: b - h, height: et - y }, title: Ot }]), y = et;
  });
  const w = /* @__PURE__ */ new Map();
  for (const X of r) w.set(X.id, { x: u[X.column] ?? 0, y: v.get(X.row) ?? 0, width: l[X.column] ?? 0, height: e.stageHeight });
  const M = (X) => w.get(X) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (X) => {
    const K = M(X);
    return { x: K.x + K.width / 2, y: Eu(K, o) };
  }, S = r[0], A = [{ x: (u[0] ?? 0) - yt.slot - o.width / 2, y: S ? O(S.id).y : 0 }];
  for (const X of s.stages) A.push(O(X));
  if (p) {
    const X = M(p.id);
    A.push({ x: p.dir > 0 ? X.x + X.width + yt.slot + o.width / 2 : X.x - yt.slot - o.width / 2, y: O(p.id).y });
  }
  const T = [], R = [], j = i ? h : u[0] ?? 0, W = i ? b : f, I = [...w.values()], tt = (X, K, Ot) => {
    const J = { x: X - o.width / 2 - yt.halo, y: Math.min(K, Ot) - o.height / 2 - yt.halo, width: o.width + 2 * yt.halo, height: Math.abs(Ot - K) + o.height + 2 * yt.halo };
    return !I.some((et) => J.x < et.x + et.width && et.x < J.x + J.width && J.y < et.y + et.height && et.y < J.y + J.height);
  }, st = g(t - 1) + yt.swing + o.width / 2, lt = (u[0] ?? 0) - yt.swing - o.width / 2, it = (X, K) => {
    const J = K.y > X.y ? [[X, { x: X.x, y: K.y }, K], [X, { x: K.x, y: X.y }, K]] : [[X, { x: K.x, y: X.y }, K], [X, { x: X.x, y: K.y }, K]];
    for (const z of J) {
      const B = z[1];
      if (tt(B.x, X.y, K.y)) return z;
    }
    const et = Math.abs(st - (X.x + K.x) / 2) < Math.abs(lt - (X.x + K.x) / 2) ? st : lt;
    return [X, { x: et, y: X.y }, { x: et, y: K.y }, K];
  };
  let nt = 0;
  T.push([A[0], A[1]]);
  for (let X = 1; X < r.length; X++) {
    const K = r[X - 1], Ot = r[X];
    if (!K || !Ot) continue;
    const J = O(K.id), et = O(Ot.id), z = M(K.id), B = M(Ot.id), rt = z.y + z.height / 2, Q = B.y + B.height / 2;
    if (K.column !== Ot.column) {
      T.push(J.y === et.y ? [J, et] : it(J, et));
      const F = K.dir > 0 ? z.x + z.width : z.x, V = K.dir > 0 ? B.x : B.x + B.width, ct = (F + V) / 2;
      R.push({ from: K.id, to: Ot.id, points: rt === Q ? [{ x: F, y: rt }, { x: V, y: Q }] : [{ x: F, y: rt }, { x: ct, y: rt }, { x: ct, y: Q }, { x: V, y: Q }] });
      continue;
    }
    nt++;
    const k = K.dir, L = k > 0 ? g(K.column) + yt.swing + o.width / 2 : (u[K.column] ?? 0) - yt.swing - o.width / 2;
    T.push([J, { x: L, y: J.y }, { x: L, y: et.y }, et]);
    const G = k > 0 ? z.x + z.width : z.x, D = k > 0 ? B.x + B.width : B.x, U = k > 0 ? W + gr.turn : j - gr.turn;
    R.push({ from: K.id, to: Ot.id, points: [{ x: G, y: rt }, { x: U, y: rt }, { x: U, y: Q }, { x: D, y: Q }] });
  }
  p && T.push([O(p.id), A[A.length - 1]]);
  const ft = new Set(r.map((X) => X.row)).size;
  return { stages: w, lanes: x, connectors: R, places: A, legs: T, columns: t, rows: ft, turns: nt, mode: n };
}
function gx(e) {
  const { model: t, token: n } = e, s = t.hasLanes, o = n.width + yt.slot;
  let i = Math.max(_u(e), ...t.stages.map((O) => Su(e, O)));
  const r = -12;
  if (s) {
    const O = 2 * (r + Ho(e) + ht.clear - o);
    O > i && (i = Math.ceil(O / 2) * 2);
  }
  const a = o, l = a + i / 2, c = a + i;
  let h = c + ht.padX;
  s && (h = Math.max(h, l + ht.clear + ht.badgeEnd + Go(e)), h = Math.max(h, r + Ho(e) + ht.clear + ht.badgeEnd + Go(e)), e.hasEnd && (h = Math.max(h, c + yt.slot + n.width + ht.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, S) => (u.set(O, { x: a, y: S, width: i, height: e.stageHeight }), S + yr(e));
  if (s) {
    const O = [];
    for (const S of t.stages) {
      const A = t.laneOf(S) ?? "", T = O[O.length - 1];
      T && T.lane === A ? T.ids.push(S) : O.push({ lane: A, ids: [S] });
    }
    for (const S of t.lanes) t.stagesOf(S).length === 0 && O.push({ lane: S, ids: [] });
    for (const S of O) {
      const A = e.titles.get(S.lane)?.height ?? ht.title;
      let T = f + A;
      for (const j of S.ids) T = p(j, T + ht.top);
      S.ids.length === 0 && (T += ht.top + e.stageHeight / 2);
      const R = T + ht.bottom;
      d.set(S.lane, [...d.get(S.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: R - f }, title: A }]), f = R + ht.gap;
    }
  } else
    for (const O of t.stages) f = p(O, f + xe.top) + xe.columnGap;
  const g = (O) => {
    const S = u.get(O) ?? { y: 0, height: 0 };
    return { x: l, y: Eu(S, n) };
  }, m = t.stages, b = g(m[0] ?? ""), v = g(m[m.length - 1] ?? ""), x = [{ x: a - yt.slot - n.width / 2, y: b.y }, ...m.map(g), { x: c + yt.slot + n.width / 2, y: v.y }], y = [[x[0], b]], w = [], M = a - yt.swing - n.width / 2;
  for (let O = 1; O < m.length; O++) {
    const S = m[O - 1] ?? "", A = m[O] ?? "", T = g(S), R = g(A);
    y.push([T, { x: M, y: T.y }, { x: M, y: R.y }, R]);
    const j = u.get(S) ?? { y: 0, height: 0 }, W = u.get(A) ?? { y: 0 };
    w.push({ from: S, to: A, points: [{ x: l, y: j.y + j.height }, { x: l, y: W.y }] });
  }
  return y.push([v, x[x.length - 1]]), { stages: u, lanes: d, connectors: w, places: x, legs: y, columns: 1, rows: m.length, turns: 0, mode: "column" };
}
function Ll(e, t) {
  return { x: e.x - t.width / 2 - yt.halo, y: e.y - t.height / 2 - yt.halo, width: t.width + 2 * yt.halo, height: t.height + 2 * yt.halo };
}
function mx(e, t, n) {
  const { token: s } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - Vt.overhang, y: p.y - Vt.overhang, width: p.width + 2 * Vt.overhang, height: p.height + 2 * Vt.overhang });
  for (const p of t.lanes.values()) for (const g of p) o.push(g.rect);
  for (const p of t.connectors) for (const g of p.points) o.push({ x: g.x - 2, y: g.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, g) => g).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && i.add(e.model.count + 1);
  for (const p of i) {
    const g = t.places[p];
    g && o.push(Ll(g, s));
  }
  t.legs.forEach((p, g) => {
    if (e.traversed.has(g))
      for (const m of p) o.push(Ll(m, s));
  });
  const r = ye(o), a = xe.margin - r.x, l = xe.margin - r.y, c = (p) => ({ x: p.x + a, y: p.y + l }), h = (p) => ({ x: p.x + a, y: p.y + l, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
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
    bounds: { x: 0, y: 0, width: r.width + 2 * xe.margin, height: r.height + 2 * xe.margin }
  };
}
function bx(e, t, n) {
  return t <= 1 || n === "column" ? gx(e) : px(e, t, n);
}
function yx(e) {
  const t = [];
  for (let n = 1; n <= e; n++) {
    const s = Math.ceil(e / n);
    t.includes(s) || t.push(s);
  }
  return t;
}
function Nl(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function vx(e) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), n = e.filter((i) => i.zoom >= mr);
  if (n.length > 0) {
    const i = Math.min(...n.map((l) => l.split)), r = n.filter((l) => l.split === i), a = t(r).zoom * Cl.keep;
    return [...r.filter((l) => l.zoom >= a)].sort(Nl)[0];
  }
  const s = t(e);
  return [...e.filter((i) => i.zoom >= s.zoom / Cl.tie)].sort((i, r) => i.split - r.split || Nl(i, r))[0] ?? s;
}
function wx(e, t, n) {
  const s = hx(e, t), o = Vs(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ut.height * n, t), i = [], r = (a, l) => {
    const c = mx(s, bx(s, a, l), n);
    i.push({ layout: c, zoom: ax(c.bounds.width, c.bounds.height, n, o), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const a of yx(e.count))
    a <= 1 || (r(a, "blocks"), e.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function zu(e, t, n) {
  return vx(wx(e, t, n)).layout;
}
function xx(e, t) {
  const n = e.places.length - 2, s = Math.max(-1, Math.min(n, t)), o = Math.floor(s);
  return s - o < 1e-9 ? xo(e, o) : new os(e.legs[o + 1] ?? []).at(s - o).point;
}
function xo(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const kx = [
  { name: "stage", line: !1, hideable: !1, patch: { status: Ke, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], rn = "start", ns = "end";
class Qr {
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
  index = new Gs(kx);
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
    return t === rn || t === ns || this.positions.has(t);
  }
  position(t) {
    return t === rn ? -1 : t === ns ? this.stages.length : this.positions.get(t) ?? -1;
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
    let n = rn;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), t.push(this.position(n));
    return t;
  }
}
const Au = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function $x(e) {
  const t = 1 + (e - 1) * Au.regularShare;
  return {
    width(n, s) {
      const o = Rs.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? e : t);
    }
  };
}
const Mx = Au.bold.map($x), ps = /* @__PURE__ */ new Map(), Sx = 64, Ti = { label: 16, sublabel: 18 };
function _x(e, t, n) {
  return {
    width: (e * mr + 2 * ut.pad) / ut.width * de.width,
    height: (t * mr + 2 * ut.pad + n) / ut.height * de.height
  };
}
function Zl(e) {
  const t = e.stages.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Mt(t)})` : "";
}
function Ex(e) {
  const t = new Qr(e), n = e.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), s = (r) => Math.max(r.width / de.width, r.height / de.height);
  let o = { width: 0, height: 0 };
  for (const r of Mx) {
    const a = zu(t, r, br), l = _x(a.bounds.width, a.bounds.height, Vs(n, ut.width, r));
    s(l) > s(o) && (o = l);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Ti.label)} characters so that each stage stays one column wide${Zl(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Ti.label)} characters and sublabels to about ${String(Ti.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Zl(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function Ox(e) {
  const t = JSON.stringify(e), n = ps.get(t);
  if (n) return n;
  const s = Ex(e);
  if (ps.size >= Sx) {
    const o = ps.keys().next().value;
    o !== void 0 && ps.delete(o);
  }
  return ps.set(t, s), s;
}
const Yn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, Vo = "token";
function Tx(e, t, n) {
  return e >= n || t < e ? "ok" : t === e ? "active" : "idle";
}
function Pu(e) {
  return {
    initial: () => ({ at: rn, position: -1 }),
    lasting: (t, n, s) => {
      const o = n.at !== void 0 && e.isPlace(n.at) ? n.at : t.at, i = e.position(o);
      return e.stages.forEach((r, a) => {
        const l = s.get(r);
        l && (l.status = Tx(i, a, e.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = e.get(t)?.type ?? "stage";
      return {
        message: `${E(t)} is ${jn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${E(t)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, i = o !== rn && o !== ns && e.isStage(o) ? [o] : [];
      return [{ id: Vo, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: At.main, arrives: i }], self: null } }];
    },
    carries: (t, n, s) => n === "status" && e.isStage(t) && s.prev.lasting.at !== s.cur.lasting.at ? Vo : void 0
  };
}
function zx(e, t, n) {
  for (const r of e.index.duplicates)
    n.error([...r.path, "id"], `The id ${E(r.id)} is already used at ${Be(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  sn(n, ["stages"], t.stages.length, Yn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = t.lanes;
  s !== void 0 && sn(n, ["lanes"], s.length, Yn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), zt(n, ["item"], t.item, Yn.item, "The item");
  const o = (s ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((r, a) => ke(n, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const l = ["stages", a];
    if (ke(n, l, r), (r.id === rn || r.id === ns) && n.error([...l, "id"], `A stage may not have the id ${E(r.id)}: "at": ${E(r.id)} names the place ${r.id === rn ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${E(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((c) => c !== r.id && c.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...l, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${Mt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...l, "lane"], `No lane with id ${E(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${E(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        n.error([...l, "lane"], `${E(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${Mt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...l, "lane"], `No lane with id ${E(r.lane)}.`, fe(r.lane, o) ?? `Lanes: ${Mt(o)}.`);
    }
  });
}
function Ax(e, t, n) {
  const s = [rn, ns, ...e.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || e.isPlace(r)) return;
    const a = ["steps", i, "at"], l = e.get(r), c = `"at" takes "start", "end" or the id of a stage: ${Mt(e.stages.filter((h) => h !== rn && h !== ns))}.`;
    if (r === "") {
      n.error(a, '"at" is empty.', c);
      return;
    }
    if (l?.type === "lane") {
      n.error(a, `${E(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${Mt(e.stagesOf(r))}. ${c}`);
      return;
    }
    n.error(a, `No stage with id ${E(r)}.`, fe(r, s) ?? c);
  });
}
function Px(e, t, n) {
  const s = n.sink, o = new Qr(t);
  zx(o, t, s), zt(s, ["title"], t.title, Y.sceneTitle, "The title"), zt(s, ["summary"], t.summary, Y.summary, "The summary"), Ws(s, t.steps.length, n.inDeck), Ax(o, t, s);
  const r = new Je(o.index, t.steps, Pu(o)).refs(s);
  t.steps.forEach((a, l) => r.checkCommon(l, a));
}
function ko(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function Rx(e, t, n, s, o) {
  const i = n.byId.get(Vo);
  if (!i || e === t) return ko(t);
  const r = Kt(i, s);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < e) return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - pt(2 * r), in: pt(2 * r - 1) };
  if (r >= 1) return ko(t);
  if (r <= 0) return ko(e);
  const a = $e(r);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function Cx(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function Ix(e, t, n) {
  return e === t ? pt(n - t) : e > t ? pt(n - (e - 1)) : null;
}
function jx(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = t.objectFrames(n, r, o, i, () => 1), h = a.lasting.position, u = l.lasting.position, d = o.byId.get(Vo);
  if (d && i === "full" && u > h) {
    const f = h + (u - h) * $e(Kt(d, r));
    e.stages.forEach((p, g) => {
      const m = c.get(p);
      if (!m || m.status.from === m.status.to || g > u || a.set.get(p)?.status !== l.set.get(p)?.status) return;
      const b = Ix(g, h, f);
      b !== null && c.set(p, { ...m, status: { ...m.status, p: b } });
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: Cx(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: c,
    token: Rx(h, u, o, r, i),
    busyPhase: ui(r, i)
  };
}
function Dl(e, t, n, s, o) {
  const i = e.state(t), r = e.settled(t, n, s, o);
  return { common: r.common, step: t, t: 0, motion: s, objects: r.objects, token: ko(i.lasting.position), busyPhase: 0 };
}
function Lx(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function Ru(e, t) {
  const s = e.get(t)?.type === "lane" ? e.scene.lanes?.find((i) => i.id === t) : e.scene.stages.find((i) => i.id === t), o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Nx(e, t, n, s) {
  const o = e.position(t), i = [], r = e.stages[o - 1], a = e.stages[o + 1];
  r !== void 0 && n.drawn.has(r) && i.push({ role: "after", id: r, label: n.label(r) }), a !== void 0 && n.drawn.has(a) && i.push({ role: "before", id: a, label: n.label(a) });
  const l = e.laneOf(t), c = [];
  l !== null && n.drawn.has(l) && (i.push({ role: "inside", id: l, label: n.label(l) }), c.push(`in lane ${E(n.label(l))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(e.count)}.`];
  if (s.lasting.position === o) {
    const u = e.scene.item;
    h.push(u !== void 0 ? `The item ${E(u)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...Ru(e, t), where: c, told: ["inside"], relations: i, sentences: h };
}
function Zx(e, t, n) {
  const s = e.stagesOf(t).filter((o) => n.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: n.label(o) }));
  return { type: "lane", noun: "Lane", ...Ru(e, t), relations: s };
}
function Dx(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.lanes.filter((s) => n.has(s)), ...t.stages.filter((s) => n.has(s))],
    label: (n, s) => Lx(s, n),
    facts: (n, s) => {
      const o = s.state, i = t.get(n)?.type;
      return i === "stage" ? Nx(t, n, s, o) : i === "lane" ? Zx(t, n, s) : void 0;
    }
  };
}
function Fx(e, t, n) {
  const s = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), o = [];
  for (const i of e.model.lanes)
    if (s.drawn.has(i))
      for (const r of t.lanes.get(i) ?? []) o.push({ id: i, form: "body", rect: r.rect, radius: ht.radius });
  for (const i of e.model.stages) {
    const r = t.stages.get(i);
    r && s.drawn.has(i) && o.push({ id: i, form: "body", rect: r, radius: Vt.radius });
  }
  return o;
}
const Wx = 9, Ue = { stage: 6, glyph: Wx, label: 3 }, Fl = { stage: 10, lane: 4 }, Uo = 9;
class Gx {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.body = jt(0, 0, o.width, o.height, Vt.radius), this.root = _(t, "g", { class: "rv-pipe-stage", "data-id": s, transform: Yt(o.x, o.y) }, n), this.rings = new Qe(t, _(t, "g", {}, this.root)), this.fill = _(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = _(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: _(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const l = _(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new te(t, l, "rv-label", P.label, r.measure));
    const c = _(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new te(t, c, h, i.subStyle, r.measure)), this.mark = new pe(t, this.root, De, (u, d) => ({ element: Ye(u, d), dots: [] })), this.status = new pe(t, this.root, Ke, (u, d) => d === "idle" ? null : rs(u, d)), this.badge = new Zn(t, this.root, r);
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
    return o === void 0 && (o = he(t, n ? this.box.subStyle : P.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [this.status.cover((s) => s === "idle" ? null : Ut.status(s), t, n), this.mark.cover(Ut.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  draw(t, n) {
    const s = t.visible * ve(t);
    if (this.shown = s, H(this.root, s), s <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = Qt(t.status, "off"), a = Qt(t.mark, "removed");
    H(this.fill, 1 - r), H(this.hatch, Qt(t.status, "error")), Ct(t.mark).forEach(([f, p], g) => {
      const m = this.outlines[g];
      m && (m.mark !== f && (m.mark = f, C(m.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), H(m.el, p));
    });
    const l = Mu(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), c = (i - l) / 2, h = o / 2, u = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null;
    Ct(t.label).forEach(([f, p], g) => {
      const m = this.labels[g];
      m && (m.set(f, { x: h, y: c, anchor: "middle", width: this.box.textWidth, line: P.label.line }), m.opacity(p), m.strike(a), m.fill(u));
    });
    const d = c + Math.max(1, this.lines(t.label.to, !1)) * P.label.line + Vt.subGap;
    Ct(t.sublabel).forEach(([f, p], g) => {
      const m = this.subs[g];
      m && (m.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), m.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: jt(-f, -f, o + 2 * f, i + 2 * f, Vt.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = Me(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - Uo - 1, width: n, height: 2 * Uo + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - Ue.glyph, y: t.y - Ue.glyph, width: 2 * Ue.glyph, height: 2 * Ue.glyph },
      { x: t.x - Ue.glyph, y: t.y + t.height - Ue.glyph, width: 2 * Ue.glyph, height: 2 * Ue.glyph }
    ];
  }
}
class Hx {
  constructor(t, n, s, o, i, r) {
    this.id = s, this.list = o, this.titleWidth = i, this.root = _(t, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const l = new Qe(t, _(t, "g", {}, this.root)), c = a.rect, h = { x: c.x, y: c.y, width: c.width, height: c.height, rx: ht.radius };
      _(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: _(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new te(t, this.root, "rv-group-label", P.groupLabel, r.measure));
      return { part: a, outlines: u, labels: d, rings: l };
    }), this.mark = new pe(t, this.root, De, (a, l) => ({ element: Ye(a, l), dots: [] })), this.badge = new Zn(t, this.root, r);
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
    return this.shown <= 0 ? [] : [this.mark.cover(Ut.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const n = t.visible * ve(t);
    if (this.shown = n, H(this.root, n), n <= 0) return;
    const s = Qt(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      Ct(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, C(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), H(u.el, c));
      }), Ct(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: a.x + ht.labelPad, y: a.y + ht.titleTop, anchor: "start", width: ht.maxText, line: P.groupLabel.line }), u.opacity(c), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), r.rings.draw(t.pulses, (l) => ({ d: jt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, ht.radius + l) }));
    }
    const o = this.first.rect, i = o.y + ht.titleTop + P.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ht.labelPad + this.titleWidth + ht.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ht.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = Me(t, { width: (r, a) => n.width(r, a) }), o = this.first.rect, i = o.y + ht.titleTop + P.groupLabel.line / 2;
    return { x: o.x + o.width - ht.badgeEnd - s, y: i - Uo - 1, width: s, height: 2 * Uo + 2 };
  }
}
function Vx(e, t) {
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
class Ux {
  constructor(t, n, s) {
    this.connector = s, this.root = _(t, "g", { class: "rv-connector" }, n);
    const o = s.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, l = (i.x - r.x) / a, c = (i.y - r.y) / a, h = { x: i.x - l * $t.back, y: i.y - c * $t.back }, u = { x: h.x - l * $t.length, y: h.y - c * $t.length }, d = [...o.slice(0, -1), { x: u.x + l, y: u.y + c }];
    _(t, "path", { class: "rv-edge-line", d: Vx(d, gr.radius) }, this.root);
    const f = -c * $t.half, p = l * $t.half;
    _(t, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(u.x + f)} ${$(u.y + p)}L${$(u.x - f)} ${$(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, n) {
    const s = t ? ve(t) : 1, o = n ? ve(n) : 1;
    H(this.root, Math.min(s, o));
  }
}
let Wl = class {
  constructor(t, n, s) {
    this.token = s, this.root = _(t, "g", { class: "rv-token" }, n);
    const o = s.width, i = s.height, r = jt(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    _(t, "path", { class: "rv-token-halo", d: r }, this.root), _(t, "path", { class: "rv-token-shape", d: r }, this.root), s.lines.forEach((a, l) => {
      const c = _(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + yt.padY + l * P.packet.line + P.packet.line / 2 + is(P.packet.size) }, this.root);
      c.textContent = a;
    }), H(this.root, 0);
  }
  token;
  root;
  at = null;
  cover() {
    const t = this.at;
    if (!t) return null;
    const n = this.token.width / 2 + yt.halo, s = this.token.height / 2 + yt.halo;
    return { rect: { x: t.x - n, y: t.y - s, width: 2 * n, height: 2 * s }, radius: Math.min(s, 10.5 + yt.halo) };
  }
  place(t, n) {
    if (this.at = t && n > 0 ? t : null, !t || n <= 0) {
      H(this.root, 0);
      return;
    }
    C(this.root, "transform", Yt(t.x, t.y)), H(this.root, n);
  }
};
class Bx {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = jl(n.aspect), this.layout = zu(t.model, n.measure, this.aspect), this.element = _(s, "g", { class: "rv-scene rv-pipeline" });
    const o = _(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = _(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), _(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = _(s, "g", { class: "rv-world" }, this.element), this.content = _(s, "g", { class: "rv-content" }, this.world);
    const r = _(s, "g", {}, this.content), a = _(s, "g", {}, this.content), l = _(s, "g", {}, this.content), c = _(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new Hx(s, r, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new Ux(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new Gx(s, l, h, u, d, n, `url(#${i})`));
    }
    this.tokens = [new Wl(s, c, this.layout.token), new Wl(s, c, this.layout.token)];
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
    return jl(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const n = xo(this.layout, t), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? _t(ye(o.map((i) => i.rect)), Fl.lane) : void 0;
    }
    const s = this.layout.stages.get(t);
    return s ? _t(ye([s, this.tokenRect(n.position)]), Fl.stage) : void 0;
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
    for (const [a, l] of this.stages) {
      o.push(_t(l.rect, Ue.stage));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(_t(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.lanes) {
      o.push(...l.titleRects());
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      c && o.push(_t(c, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(_t(this.tokenRect(s.lasting.position), Ue.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [n, s] = this.tokens;
    if (t.travel) {
      n.place(xx(this.layout, t.position), 1), s.place(null, 0);
      return;
    }
    n.place(t.out > 0 ? xo(this.layout, t.from) : null, t.out), s.place(xo(this.layout, t.to), t.in);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
    return Fx(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class qx {
  constructor(t) {
    this.scene = t, this.model = new Qr(t), this.machine = new Je(this.model.index, t.steps, Pu(this.model)), this.selection = Dx(this);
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
    return t < 0 ? Dl(this.machine, -1, 0, o, !1) : jx(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Dl(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Bx(this, t);
  }
}
function zi(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Xx(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((n) => zi({ ...n })),
    steps: e.steps.map((n) => zi({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((n) => zi({ ...n }))), t;
}
const Yx = Dt({
  id: ie,
  label: Pe,
  ...Ae
}), Kx = Dt({
  id: ie,
  label: Pe,
  sublabel: Zs.optional(),
  lane: ie.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...Ae
}), Jx = {
  item: Gt().min(1).max(Yn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: Et(Yx).max(Yn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: Et(Kx).min(1).max(Yn.stages.hard).describe("The stages, in the order the item passes them")
}, Qx = {
  at: Gt().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, t1 = Ds("pipeline", Jx, Qx), e1 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(yt.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(P.packet.size)}px; font-weight: ${String(P.packet.weight)}; }
`, n1 = Fs({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: t1,
  css: e1,
  normalise: Xx,
  check: Px,
  size: (e) => Ox(e),
  engine: (e) => new qx(e)
}), s1 = ["idle", "busy", "ok", "error", "off"], o1 = ["idle", "error", "off"], i1 = [
  { name: "state", line: !1, hideable: !0, patch: { status: s1, badge: !0, label: !0, sublabel: !0 } },
  { name: "transition", line: !0, hideable: !0, noun: "transition", patch: { status: o1, badge: !1, label: !0, sublabel: !1 } }
], r1 = {
  right: { before: "top", back: "left", forward: "right" },
  down: { before: "left", back: "top", forward: "bottom" }
};
class di {
  constructor(t) {
    this.scene = t, this.direction = t.direction;
    let n = 0;
    t.states.forEach((o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "state", order: n++, path: ["states", i], containers: [], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: o.hidden === !0, change: o.change ?? null }), r && (this.states.push(o.id), this.stateDefs.set(o.id, o));
    }), t.transitions.forEach((o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "transition", order: n++, path: ["transitions", i], containers: [], ends: [o.from, o.to], label: o.label ?? null, sublabel: null, hidden: o.hidden === !0, change: o.change ?? null }), r && (this.transitions.push(o.id), this.transitionDefs.set(o.id, o), this.stateDefs.has(o.from) && this.stateDefs.has(o.to) && (this.outOf.set(o.from, [...this.outOf.get(o.from) ?? [], o.id]), this.intoOf.set(o.to, [...this.intoOf.get(o.to) ?? [], o.id])));
    }), this.index.seal();
    const s = t.start;
    this.root = s !== void 0 && this.stateDefs.has(s) ? s : this.states[0] ?? null, this.layout();
  }
  scene;
  index = new Gs(i1);
  states = [];
  transitions = [];
  direction;
  root;
  layers = [];
  unreachable = [];
  stateDefs = /* @__PURE__ */ new Map();
  transitionDefs = /* @__PURE__ */ new Map();
  layerOf = /* @__PURE__ */ new Map();
  parentOf = /* @__PURE__ */ new Map();
  outOf = /* @__PURE__ */ new Map();
  intoOf = /* @__PURE__ */ new Map();
  layout() {
    const t = this.root;
    if (t === null) return;
    this.layerOf.set(t, 0);
    let n = [t];
    for (; n.length > 0; ) {
      this.layers.push(n);
      const s = [];
      for (const o of n)
        for (const i of this.outOf.get(o) ?? []) {
          const r = this.transitionDefs.get(i)?.to;
          r === void 0 || this.layerOf.has(r) || (this.layerOf.set(r, this.layers.length), this.parentOf.set(r, o), s.push(r));
        }
      n = s;
    }
    for (const s of this.states) this.layerOf.has(s) || this.unreachable.push(s);
    if (this.unreachable.length > 0) {
      const s = this.layers.length;
      for (const o of this.unreachable) this.layerOf.set(o, s);
      this.layers.push([...this.unreachable]);
    }
  }
  get(t) {
    return this.index.get(t);
  }
  isState(t) {
    return this.stateDefs.has(t);
  }
  isTransition(t) {
    return this.transitionDefs.has(t);
  }
  state(t) {
    return this.stateDefs.get(t);
  }
  transition(t) {
    return this.transitionDefs.get(t);
  }
  layer(t) {
    return this.layerOf.get(t) ?? 0;
  }
  parent(t) {
    return this.parentOf.get(t);
  }
  leaving(t) {
    return this.outOf.get(t) ?? [];
  }
  entering(t) {
    return this.intoOf.get(t) ?? [];
  }
  between(t, n) {
    return this.leaving(t).filter((s) => this.transitionDefs.get(s)?.to === n);
  }
  kind(t) {
    const n = this.transitionDefs.get(t);
    if (!n || n.from === n.to) return "loop";
    const s = this.layer(n.from), o = this.layer(n.to);
    return o === s ? "within" : o > s ? "forward" : "backward";
  }
  isFinal(t) {
    return this.stateDefs.get(t)?.final === !0;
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
  statused(t) {
    return this.scene.steps.some((n) => {
      const s = n.set?.[t]?.status;
      return typeof s == "string" && s !== "idle";
    });
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
  }
  sideEnds(t) {
    const n = { before: 0, back: 0, forward: 0 };
    for (const s of this.leaving(t)) {
      const o = this.kind(s);
      o === "loop" ? n.before += 2 : o === "backward" ? n.before += 1 : n.forward += 1;
    }
    for (const s of this.entering(t)) {
      const o = this.kind(s);
      o === "backward" ? n.before += 1 : o === "within" ? n.forward += 1 : o === "forward" && (n.back += 1);
    }
    return n;
  }
  tags() {
    const t = /* @__PURE__ */ new Set();
    for (const n of this.scene.steps) typeof n.tag == "string" && t.add(n.tag);
    return [...t];
  }
  hasCallouts() {
    return this.scene.steps.some((t) => (t.callout ?? []).length > 0);
  }
}
const gt = {
  char: 0.55,
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  margin: 2.4,
  entry: 2.2,
  token: 2.2,
  tokenGap: 1.1,
  plateEmpty: 1.1,
  space: 2.4,
  downLabel: 1.6,
  before: 2.6,
  band: 1.2,
  spread: 1,
  badgeChar: 0.275,
  badgePad: 0.6,
  callout: 16.6,
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60
};
function Is(e) {
  return [...e].length;
}
function Bo(e) {
  return Math.max(0, ...e.map(Is));
}
function a1(e, t) {
  const n = [...e.variants(t, "label"), ...e.variants(t, "sublabel")], s = e.variants(t, "sublabel").length > 0 ? 2 : 1;
  let o = gt.char * Bo(n) + gt.margin, i = gt.line * s + gt.pad;
  const r = e.sideEnds(t), a = e.variants(t, "badge"), l = a.length > 0 ? gt.badgeChar * Bo(a) + gt.badgePad : 0, c = (u) => gt.glyph * (u + 2), h = (u) => gt.glyph * u;
  return e.direction === "right" ? (o = Math.max(o, c(r.before) + l), i = Math.max(i, h(r.back), h(r.forward))) : (o = Math.max(o, c(r.back) + l, c(r.forward)), i = Math.max(i, h(r.before))), i > o && (o = i), { width: o, height: i, before: r.before > 0 ? gt.before : 0 };
}
function l1(e) {
  const t = e.scene.item, n = e.tags();
  return t === void 0 && n.length === 0 ? gt.token : gt.char * ((t !== void 0 ? Is(t) : 0) + (n.length > 0 ? 1 + Bo(n) : 0)) + gt.margin;
}
function c1(e, t) {
  const n = e.variants(t, "label");
  return n.length > 0 ? gt.char * Bo(n) + gt.pad : gt.plateEmpty;
}
function h1(e) {
  const t = e.steps.flatMap((n) => n.title !== void 0 ? [n.title] : []);
  return t.length === 0 ? 0 : Math.max(...t.map(Is)) <= gt.titleChars ? gt.titleShort : gt.titleLong;
}
function u1(e) {
  const t = new di(e), n = /* @__PURE__ */ new Map();
  for (const g of t.states) n.set(g, a1(t, g));
  const s = l1(t), o = /* @__PURE__ */ new Map();
  for (const g of t.transitions) o.set(g, c1(t, g));
  const i = t.direction === "right", r = t.layers, a = [];
  r.forEach((g, m) => {
    const b = m === r.length - 1, v = new Set(g), x = t.transitions.filter((y) => {
      const w = t.transition(y);
      if (!w || !v.has(w.from)) return !1;
      const M = t.kind(y);
      return M === "within" || M === "forward" && t.layer(w.to) === m + 1;
    });
    b && !x.some((y) => t.kind(y) === "within") || (i ? a.push(Math.max(gt.space, ...x.map((y) => o.get(y) ?? 0)) + gt.space) : a.push(x.some((y) => t.variants(y, "label").length > 0) ? gt.downLabel + gt.space : gt.space));
  });
  const l = gt.band * t.transitions.filter((g) => t.kind(g) === "backward" && t.layer(t.transition(g)?.from ?? "") - t.layer(t.transition(g)?.to ?? "") >= 2).length, c = e.start !== void 0 && t.isState(e.start) ? gt.entry : 0, h = a.reduce((g, m) => g + m, 0), u = (g) => g.reduce((m, b, v) => {
    const x = n.get(b), y = g[v + 1], w = y !== void 0 && (n.get(y)?.before ?? 0) === 0 ? gt.spread : 0, M = i ? x.height + gt.tokenGap + gt.token : x.width + gt.tokenGap + s;
    return m + x.before + M + gt.pad + w;
  }, 0);
  let d, f;
  i ? (d = gt.margin + c + r.reduce((g, m) => g + Math.max(s, ...m.map((b) => n.get(b)?.width ?? 0)), 0) + h, f = gt.margin + l + Math.max(0, ...r.map(u))) : (f = gt.margin + c + r.reduce((g, m) => g + Math.max(gt.token, ...m.map((b) => n.get(b)?.height ?? 0)), 0) + h, d = gt.margin + l + Math.max(0, ...r.map(u))), t.hasCallouts() && (d += gt.callout);
  const p = h1(e);
  return { states: n, token: s, plates: o, spaces: a, band: l, width: d, height: f, title: p, pictureWidth: d + gt.pictureX, pictureHeight: f + gt.pictureY + p };
}
function Gl(e) {
  const t = [...e.states.flatMap((s) => [...e.variants(s, "label"), ...e.variants(s, "sublabel")]), ...e.transitions.flatMap((s) => e.variants(s, "label"))];
  e.scene.item !== void 0 && t.push(e.scene.item);
  const n = [...new Set(t)].sort((s, o) => Is(o) - Is(s) || s.localeCompare(o)).slice(0, 3);
  return n.length > 0 ? ` (the longest: ${Mt(n)})` : "";
}
const gs = /* @__PURE__ */ new Map(), d1 = 64;
function f1(e) {
  const t = u1(e), n = new di(e), s = E(n.root ?? "start"), o = 'Steps whose "camera" names a few states still show those readable.', i = n.hasCallouts() ? " Any callout in the scene widens the picture by a column for its bubble." : "";
  return n.direction === "right" ? {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Shorten the labels of states and transitions and the item${Gl(n)}, use "direction": "down" for a long life, or split the life into two scenes.${i} ${o}`,
    lower: `Put fewer states at the same number of transitions from ${s}, shorten sublabels so that fewer states need two lines, or split the life into two scenes. ${o}`
  } : {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Shorten the labels of states and the item${Gl(n)}, put fewer states at the same number of transitions from ${s}, or split the life into two scenes.${i} ${o}`,
    lower: `Use "direction": "right" for a short life with few layers, or split the life into two scenes. ${o}`
  };
}
function p1(e) {
  const t = JSON.stringify(e), n = gs.get(t);
  if (n) return n;
  const s = f1(e);
  if (gs.size >= d1) {
    const o = gs.keys().next().value;
    o !== void 0 && gs.delete(o);
  }
  return gs.set(t, s), s;
}
const Rt = {
  states: { min: 1, recommendedMin: 3, recommended: 8, hard: 20 },
  transitions: { recommended: 14, hard: 40 },
  via: { recommended: 4, hard: 8 },
  layers: { right: 4, down: 6 },
  perLayer: { right: 5, down: 3 },
  endsPerSide: 4,
  label: { recommended: 16, hard: 60 },
  sublabel: { recommended: 20, hard: 60 },
  item: { recommended: 16, hard: 60 },
  tag: { recommended: 12, hard: 24 }
}, js = "move", qo = "place", Xo = "tag", g1 = [js, qo, Xo], Os = 1200, m1 = 800, b1 = 300, Hl = ":token";
function y1(e, t, n) {
  const s = n.via;
  if (s !== void 0 && s.length > 0) {
    const o = e.transition(s[s.length - 1] ?? "");
    return o ? o.to : t;
  }
  return n.at === void 0 ? t : n.at === null ? null : e.isState(n.at) ? n.at : t;
}
function Cu(e, t, n, s) {
  return e.between(t, n).filter((o) => s.has(o));
}
function v1(e, t, n, s, o) {
  if (t === null) return [];
  if (t.via !== void 0 && t.via.length > 0) return [...t.via];
  if (n === null || s === null || n === s) return [];
  const i = Cu(e, n, s, o);
  return i.length === 1 ? i : [];
}
function Iu(e) {
  return {
    kinds: g1,
    initial: () => ({ at: null, tag: null }),
    lasting: (t, n) => {
      const s = y1(e, t.at, n), o = n.tag !== void 0 ? n.tag : t.tag;
      return s === t.at && o === t.tag ? t : { at: s, tag: o };
    },
    moment: (t, n) => {
      const s = n.previous?.lasting.at ?? null;
      return { from: s, route: v1(e, t, s, n.lasting.at, n.visible) };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t, o = [], i = s.moment.route, r = n.lasting.at, a = s.lasting.at;
      if (i.length > 0) {
        const l = i.map((c) => {
          const h = e.transition(c)?.to;
          return { duration: Os, arrives: h !== void 0 ? [h] : [] };
        });
        o.push({ id: js, kind: js, targets: [...i], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: l, self: Hl } });
      } else r !== a && o.push({ id: qo, kind: qo, targets: a !== null ? [a] : [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: m1, arrives: [] }], self: null } });
      if (n.lasting.tag !== s.lasting.tag) {
        const l = { id: Xo, kind: Xo, targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t1", duration: At.short } };
        i.length > 0 && (l.waitFor = Hl), o.push(l);
      }
      return o;
    }
  };
}
const w1 = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
function Ai(e) {
  return w1[e] ?? String(e);
}
function Pi(e) {
  const t = e.map(E);
  return t.length <= 1 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1] ?? ""}`;
}
function Ri(e) {
  return e.join(", ");
}
function Vl(e) {
  return e < 0 ? "before the first step" : `at the end of step ${String(e)}`;
}
function x1(e) {
  if (e === void 0) return null;
  const t = e.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return /^[a-z][a-z0-9-]*$/.test(t) ? t : null;
}
class k1 {
  constructor(t, n) {
    this.model = t, this.refs = n, this.sink = n.sink;
  }
  model;
  refs;
  sink;
  get scene() {
    return this.model.scene;
  }
  noState(t, n) {
    const s = this.model.states, o = er(n, s), i = `States: ${Ri(s)}.`;
    if (this.model.isTransition(n)) {
      this.sink.error(t, `${E(n)} is a transition, not a state.`, i);
      return;
    }
    this.sink.error(t, `No state with id ${E(n)}.`, o !== void 0 ? `Did you mean ${E(o)}? ${i}` : i);
  }
  structure(t) {
    const { model: n, scene: s, sink: o } = this;
    for (const r of n.index.duplicates)
      r.id.includes("->") || o.error([...r.path, "id"], `The id ${E(r.id)} is already used at ${Be(r.first)}.`, "Ids are unique in the whole scene, states and transitions together. Rename one of the two.");
    const i = s.states.length;
    (i < Rt.states.recommendedMin || i > Rt.states.recommended) && o.warn(["states"], `The scene has ${String(i)} ${i === 1 ? "state" : "states"}; ${String(Rt.states.recommendedMin)} to ${String(Rt.states.recommended)} read best.`, i > Rt.states.recommended ? "Leave out states the story does not visit, or split the life into two scenes." : void 0), sn(o, ["transitions"], s.transitions.length, Rt.transitions, "transitions in a states scene", "Leave out transitions the story does not take, or split the life into two scenes."), zt(o, ["item"], s.item, Rt.item, "The item"), zt(o, ["title"], s.title, Y.sceneTitle, "The title"), zt(o, ["summary"], s.summary, Y.summary, "The summary"), s.start !== void 0 && !n.isState(s.start) && this.noState(["start"], s.start), s.states.forEach((r, a) => {
      const l = ["states", a];
      zt(o, [...l, "label"], r.label, Rt.label, "The label"), zt(o, [...l, "sublabel"], r.sublabel, Rt.sublabel, "The sublabel"), ke(o, l, { note: r.note, ref: r.ref, data: r.data });
    }), s.transitions.forEach((r, a) => {
      const l = ["transitions", a];
      zt(o, [...l, "label"], r.label, Rt.label, "The label"), ke(o, l, { note: r.note, ref: r.ref, data: r.data });
      for (const c of ["from", "to"]) n.isState(r[c]) || this.noState([...l, c], r[c]);
    }), this.parallel(t);
  }
  parallel(t) {
    const n = /* @__PURE__ */ new Map();
    (t.transitions ?? []).forEach((s, o) => {
      const i = `${s.from}\0${s.to}`;
      n.set(i, [...n.get(i) ?? [], o]);
    });
    for (const s of n.values()) {
      if (s.length < 2) continue;
      const o = s.map((c) => t.transitions?.[c]).filter((c) => c !== void 0), i = s.find((c) => t.transitions?.[c]?.id === void 0), r = o[0];
      if (i === void 0 || !r) continue;
      const a = /* @__PURE__ */ new Set(), l = o.slice(0, 2).map((c, h) => {
        let u = c.id ?? x1(c.label) ?? (c.from === c.to ? `${c.from}-${String(h + 1)}` : `${c.from}-${c.to}-${String(h + 1)}`);
        return a.has(u) && (u = `${u}-${String(h + 1)}`), a.add(u), E(u);
      });
      this.sink.error(["transitions", i, "id"], `${Ai(s.length)} transitions go from ${E(r.from)} to ${E(r.to)}.`, `Give each of them an "id", for example ${l.join(" and ")}.`);
    }
  }
  leavingText(t) {
    const n = this.model.leaving(t);
    return n.length > 0 ? Ri(n) : "none";
  }
  visibleFrom(t, n) {
    const s = this.refs.states.find((i) => i.index > t && i.drawn.has(n));
    if (s) return `It becomes visible at step ${String(s.index)}.`;
    const o = this.refs.states.find((i) => i.index >= 0 && i.drawn.has(n));
    return o ? `It is visible at step ${String(o.index)}.` : "It is not visible at any step.";
  }
  via(t, n) {
    const s = n.via;
    if (s === void 0) return !0;
    const { model: o, sink: i } = this, r = ["steps", t, "via"];
    if (s.length === 0)
      return i.error(r, '"via" is empty.', 'List at least one transition, or use "at".'), !1;
    s.length > Rt.via.recommended && i.warn(r, `"via" lists ${String(s.length)} transitions; up to ${String(Rt.via.recommended)} read well.`, "Split a longer cycle over two steps.");
    const a = this.refs.states[t + 1], l = this.refs.states[t];
    if (!a || !l) return !1;
    let c = !0;
    if (s.forEach((d, f) => {
      const p = [...r, f];
      if (o.isState(d)) {
        i.error(p, `"via[${String(f)}]" names ${E(d)}, a state.`, `"via" lists transitions. To put the token on ${E(d)}, write "at": ${E(d)}.`), c = !1;
        return;
      }
      if (!o.isTransition(d)) {
        const g = er(d, o.transitions);
        i.error(p, `No transition with id ${E(d)}.`, `${g !== void 0 ? `Did you mean ${E(g)}? ` : ""}Transitions: ${Ri(o.transitions)}.`), c = !1;
        return;
      }
      if (!a.drawn.has(d)) {
        const m = a.objects.get(d)?.hidden === !0 ? `Transition ${E(d)} is hidden at step ${String(t)}.` : `Transition ${E(d)} is not drawn at step ${String(t)}: ${this.refs.reason(d, a)}.`;
        i.error(p, m, `Show it in this step or earlier. ${this.visibleFrom(t, d)}`), c = !1;
      }
    }), !s.every((d) => o.isTransition(d))) return !1;
    const h = l.lasting.at;
    if (h === null)
      return i.error(r, `The token is not on any state ${Vl(t - 1)}.`, 'Put it on a state with "at" in an earlier step, or use "at" instead of "via" in this step.'), !1;
    const u = o.transition(s[0] ?? "");
    u && u.from !== h && (i.error([...r, 0], `The token is on ${E(h)} ${Vl(t - 1)}, but ${E(u.id)} leaves ${E(u.from)}.`, `The first transition must leave ${E(h)}. Transitions leaving it: ${this.leavingText(h)}.`), c = !1);
    for (let d = 1; d < s.length; d++) {
      const f = o.transition(s[d - 1] ?? ""), p = o.transition(s[d] ?? "");
      !f || !p || p.from === f.to || (i.error([...r, d], `"via[${String(d)}]" leaves ${E(p.from)}, but "via[${String(d - 1)}]" ends at ${E(f.to)}.`, `Each transition must leave the state where the one before it ends. Transitions leaving ${E(f.to)}: ${this.leavingText(f.to)}.`), c = !1);
    }
    return c;
  }
  at(t, n) {
    const { model: s, sink: o } = this, i = n.at, r = ["steps", t, "at"];
    if (i !== void 0 && n.via !== void 0)
      return o.error(["steps", t], 'The step has both "at" and "via".', 'Use "via" to move along transitions, or "at" to put the token on a state.'), !1;
    if (typeof i != "string") return !0;
    if (i === "")
      return o.error(r, '"at" is empty.', "Name a state, or write null to take the token off the picture."), !1;
    if (s.isTransition(i))
      return o.error(r, `${E(i)} is a transition, not a state.`, `"at" names a state. To move the token along ${E(i)}, write "via": [${E(i)}].`), !1;
    if (!s.isState(i))
      return this.noState(r, i), !1;
    const a = this.refs.states[t], l = this.refs.states[t + 1], c = a?.lasting.at ?? null;
    if (!l || c === null || c === i) return !0;
    const h = Cu(s, c, i, l.visible);
    if (h.length >= 2)
      return o.error(r, `${Ai(h.length)} visible transitions go from ${E(c)} to ${E(i)}: ${Pi(h)}.`, `Name the one the token takes with "via", for example "via": [${E(h[h.length - 1] ?? "")}].`), !1;
    if (h.length === 0) {
      const u = s.between(c, i);
      u.length > 0 && o.warn(r, `The token jumps from ${E(c)} to ${E(i)} because ${Pi(u)} ${u.length === 1 ? "is" : "are"} hidden at step ${String(t)}.`, `Show ${u.length === 1 ? "it" : "one of them"} to make the token travel along it.`);
    }
    return !0;
  }
  tokenState(t, n) {
    const s = this.refs.states[t + 1], o = this.refs.states[t], i = s?.lasting.at ?? null;
    if (!s || !o || i === null || s.drawn.has(i)) return;
    const r = n.at !== void 0 || n.via !== void 0, a = `The token is on ${E(i)}, which is hidden at step ${String(t)}.`;
    if (r) {
      this.sink.error(["steps", t, n.via !== void 0 ? "via" : "at"], a, `Show ${E(i)} in this step or earlier.`);
      return;
    }
    if (!o.drawn.has(i) && o.lasting.at === i) return;
    const l = (n.hide ?? []).indexOf(i);
    this.sink.error(l >= 0 ? ["steps", t, "hide", l] : ["steps", t], a, `Move the token first ("at", "via" or "at": null), or do not hide ${E(i)}.`);
  }
  common(t, n) {
    const { sink: s } = this, o = s.errors.length, i = s.warnings.length;
    this.refs.checkCommon(t, n);
    const r = {
      'A state cannot have the status "active".': 'The token shows the current state. Move it with "at" or "via", or use "ok", "busy", "error" or "off".',
      'A transition cannot have the status "active".': 'The taken plate already shows the transition the token travels. Move the token with "via", or use "error" or "off".'
    };
    for (let l = o; l < s.errors.length; l++) {
      const c = s.errors[l], h = r[c.message];
      h !== void 0 && (c.hint = h);
    }
    const a = /* @__PURE__ */ new Set();
    for (const l of Object.keys(n.set ?? {})) for (const c of ["label", "sublabel"]) a.add(Be(["steps", t, "set", l, c]));
    for (let l = s.warnings.length - 1; l >= i; l--) a.has(s.warnings[l].path) && s.warnings.splice(l, 1);
    for (const [l, c] of Object.entries(n.set ?? {}))
      zt(s, ["steps", t, "set", l, "label"], c.label, Rt.label, "The label"), zt(s, ["steps", t, "set", l, "sublabel"], c.sublabel, Rt.sublabel, "The sublabel");
    zt(s, ["steps", t, "tag"], n.tag, Rt.tag, "The tag");
  }
  step(t) {
    const n = this.scene.steps[t];
    if (!n) return;
    this.common(t, n);
    const s = this.at(t, n), o = this.via(t, n);
    s && o && this.tokenState(t, n);
    const i = this.refs.states[t + 1];
    typeof n.tag == "string" && i && i.lasting.at === null && this.sink.warn(["steps", t, "tag"], `The tag ${E(n.tag)} is set at step ${String(t)}, but the token is not on the picture there, so it is not drawn.`, 'Put the token on a state with "at" in this step or earlier.');
  }
  warnings() {
    const { model: t, scene: n, sink: s } = this, o = t.root;
    if (n.start !== void 0 && t.isState(n.start) && !n.steps.some((i) => typeof i.at == "string" || (i.via ?? []).length > 0) && s.warn(["start"], `"start" is ${E(n.start)}, but no step has "at" or "via", so the token is never drawn.`, `Put the token on the picture with "at": ${E(n.start)} in the step where the story of the thing begins.`), n.transitions.forEach((i, r) => {
      t.isFinal(i.from) && t.isState(i.to) && s.warn(["transitions", r], `${E(i.from)} is final, but ${E(i.id)} leaves it.`, `Remove "final" from ${E(i.from)}, or leave the transition out.`);
    }), o !== null)
      for (const i of t.unreachable) {
        const r = n.states.findIndex((a) => a.id === i);
        s.warn(["states", r], `${E(i)} cannot be reached from ${E(o)}, so it is drawn after the last layer, as if it came last.`, "Lead to it from an earlier state, or begin the scene at a state from which every state can be reached.");
      }
    this.crowding(), this.sides();
  }
  crowding() {
    const { model: t, sink: n } = this, s = t.direction, o = Rt.layers[s], i = t.layers.length;
    if (i > o) {
      const l = s === "right" ? `Use "direction": "down", which takes up to ${String(Rt.layers.down)}, or split the life into two scenes.` : "Split the life into two scenes.";
      n.warn(["states"], `The scene has ${String(i)} layers; with ${E(s)} more than ${String(o)} make the text small when the whole scene is shown.`, l);
    }
    const r = Rt.perLayer[s], a = s === "right" ? "column" : "row";
    t.layers.forEach((l) => {
      if (l.length <= r) return;
      const c = new Set(l.map((m) => t.parent(m))), h = [...c][0], u = t.layer(l[0] ?? ""), f = l.every((m) => t.unreachable.includes(m)) ? `because none of them can be reached from ${E(t.root ?? "")}` : c.size === 1 && h !== void 0 ? `because each is one transition from ${E(h)}` : `because each is ${String(u)} transitions from ${E(t.root ?? "")}`, p = t.scene.states.findIndex((m) => m.id === l[0]), g = s === "down" ? `, or use "direction": "right", which takes ${String(Rt.perLayer.right)}` : "";
      n.warn(["states", p], `${Pi(l)} stand in one ${a}, ${f}; with ${E(s)} more than ${String(r)} states in one ${a} make the text small.`, `Lead to some of them through an intermediate state, or split the life into two scenes${g}.`);
    });
  }
  sides() {
    const { model: t, sink: n } = this, s = r1[t.direction];
    t.scene.states.forEach((o, i) => {
      if (!t.isState(o.id)) return;
      const r = t.sideEnds(o.id);
      for (const a of ["back", "forward", "before"]) {
        const l = r[a];
        l <= Rt.endsPerSide || n.warn(["states", i], `${Ai(l)} lines end on the ${s[a]} side of ${E(o.id)}; the state grows to hold them and the scene gets smaller.`, "Lead some of them to an intermediate state, or split the scene.");
      }
    });
  }
}
function $1(e, t, n) {
  const s = new di(t), i = new Je(s.index, t.steps, Iu(s)).refs(n.sink), r = new k1(s, i);
  r.structure(e), Ws(n.sink, t.steps.length, n.inDeck), t.steps.forEach((a, l) => r.step(l)), r.warnings();
}
function $s(e) {
  return be(e, e, 1);
}
function M1(e, t, n, s, o) {
  const i = e.state(t - 1), r = e.state(t), a = i.lasting.at, l = r.lasting.at, c = i.lasting.tag, h = r.lasting.tag, u = r.moment.route, d = s.byId.get(Xo), f = be(c, h, d ? Kt(d, n) : 1), p = s.byId.get(js), g = s.byId.get(qo), m = (b) => {
    const v = [];
    return a !== null && b < 1 && v.push({ at: { kind: "rest", state: a }, tag: $s(c), opacity: 1 - b }), l !== null && b > 0 && v.push({ at: { kind: "rest", state: l }, tag: $s(h), opacity: b }), v;
  };
  if (p && u.length > 0) {
    const b = Kt(p, n);
    if (o === "reduced")
      return a === l && l !== null ? [{ at: { kind: "rest", state: l }, tag: f, opacity: 1 }] : m(b);
    if (n < p.start) return a !== null ? [{ at: { kind: "rest", state: a }, tag: $s(c), opacity: 1 }] : [];
    if (b >= 1) return l !== null ? [{ at: { kind: "rest", state: l }, tag: f, opacity: 1 }] : [];
    const v = n - p.start, x = Math.min(u.length - 1, Math.max(0, Math.floor(v / Os))), y = pt((v - Os * x) / Os);
    return [{ at: { kind: "path", transition: u[x] ?? "", fraction: $e(y) }, tag: $s(c), opacity: 1 }];
  }
  return g ? m(Kt(g, n)) : l !== null ? [{ at: { kind: "rest", state: l }, tag: f, opacity: 1 }] : [];
}
function S1(e, t, n, s, o) {
  const i = e.state(t - 1), r = e.state(t), a = /* @__PURE__ */ new Map(), l = ln(n, o);
  if (l > 0) for (const d of i.moment.route) a.set(d, l);
  const c = s.byId.get(js);
  if (!c) return a;
  const h = r.moment.route, u = /* @__PURE__ */ new Set();
  return h.forEach((d, f) => {
    if (u.has(d)) return;
    u.add(d);
    const p = o === "reduced" ? Kt(c, n) : pt((n - (c.start + Os * f)) / b1);
    a.set(d, Math.max(a.get(d) ?? 0, p));
  }), a;
}
function _1(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.states.some((i) => o.objects.get(i)?.status === "busy");
}
function E1(e, t, n, s, o, i) {
  const r = Math.max(0, s);
  return {
    common: t.commonFrame(n, r, o, i),
    loops: _1(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: t.objectFrames(n, r, o, i, () => 1),
    tokens: M1(t, n, r, o, i),
    taken: S1(t, n, r, o, i),
    busyPhase: ui(r, i)
  };
}
function Ul(e, t, n, s, o) {
  const i = e.state(t), r = e.settled(t, n, s, o), a = o ? ln(n, s) : 0, l = /* @__PURE__ */ new Map();
  if (a > 0) for (const h of i.moment.route) l.set(h, a);
  const c = i.lasting.at;
  return {
    common: r.common,
    step: t,
    t: 0,
    motion: s,
    objects: r.objects,
    tokens: c !== null ? [{ at: { kind: "rest", state: c }, tag: $s(i.lasting.tag), opacity: 1 }] : [],
    taken: l,
    busyPhase: 0
  };
}
function O1(e, t, n) {
  const s = n.objects.get(t)?.label ?? null;
  if (s !== null) return s;
  const o = e.transition(t);
  return o ? `${n.objects.get(o.from)?.label ?? o.from} → ${n.objects.get(o.to)?.label ?? o.to}` : t;
}
function ju(e, t) {
  const n = e.state(t) ?? e.transition(t), s = {};
  return n?.note !== void 0 && (s.note = n.note), n?.ref !== void 0 && (s.ref = n.ref), n?.data !== void 0 && (s.data = n.data), s;
}
function T1(e, t) {
  return `${e !== void 0 ? `The token ${E(e)}` : "The token"}${t !== null ? ` (${t})` : ""} is here now.`;
}
function z1(e, t, n, s) {
  const o = [], i = (h) => s.objects.get(h)?.label ?? null;
  for (const h of e.leaving(t)) {
    const u = e.transition(h)?.to;
    u === void 0 || !n.drawn.has(h) || !n.drawn.has(u) || o.push({ role: "leads-to", id: u, label: n.label(u), via: h, viaLabel: i(h) });
  }
  for (const h of e.entering(t)) {
    const u = e.transition(h)?.from;
    u === void 0 || !n.drawn.has(h) || !n.drawn.has(u) || o.push({ role: "reached-from", id: u, label: n.label(u), via: h, viaLabel: i(h) });
  }
  const r = e.scene.start === t, a = e.isFinal(t), l = s.lasting.at === t, c = [];
  return r && c.push("Start state."), a && c.push("Final state."), l && c.push(T1(e.scene.item, s.lasting.tag)), {
    type: "state",
    noun: "State",
    ...ju(e, t),
    extra: { final: a, start: r, current: l, tag: l ? s.lasting.tag : null },
    relations: o,
    head: c
  };
}
function A1(e, t, n, s) {
  const o = e.transition(t);
  if (!o) return;
  const i = [];
  n.drawn.has(o.from) && i.push({ role: "from", id: o.from, label: n.label(o.from) }), n.drawn.has(o.to) && i.push({ role: "to", id: o.to, label: n.label(o.to) });
  const r = s.moment.route.includes(t), a = i.map((l) => `${l.role === "from" ? "From" : "To"}: ${l.label}.`).join(" ");
  return {
    type: "transition",
    noun: "Transition",
    ...ju(e, t),
    extra: { from: o.from, to: o.to, taken: r },
    relations: i,
    told: ["from", "to"],
    head: r ? ["Taken at this step."] : [],
    sentences: a.length > 0 ? [a] : []
  };
}
function P1(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.states.filter((s) => n.has(s)), ...t.transitions.filter((s) => n.has(s))],
    label: (n, s) => O1(t, n, s),
    facts: (n, s) => {
      const o = s.state;
      return t.isState(n) ? z1(t, n, s, o) : t.isTransition(n) ? A1(t, n, s, o) : void 0;
    }
  };
}
function R1(e, t, n) {
  const s = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), o = [];
  for (const i of e.model.states) {
    const r = t.states.get(i);
    r && s.drawn.has(i) && o.push({ id: i, form: "body", rect: r.rect, radius: r.radius });
  }
  for (const i of e.model.transitions) {
    const r = t.lines.get(i);
    r && s.drawn.has(i) && o.push({ id: i, form: "line", points: r.samples, areas: [r.plate.rect] });
  }
  return o;
}
function Ls(e) {
  const t = [];
  for (const s of e) {
    const o = t[t.length - 1];
    o && Math.abs(o.x - s.x) < 0.01 && Math.abs(o.y - s.y) < 0.01 || t.push({ x: s.x, y: s.y });
  }
  const n = [];
  for (const s of t) {
    const o = n[n.length - 2], i = n[n.length - 1];
    o && i && Math.abs((i.x - o.x) * (s.y - i.y) - (i.y - o.y) * (s.x - i.x)) < 0.01 && (i.x - o.x) * (s.x - i.x) + (i.y - o.y) * (s.y - i.y) >= 0 ? n[n.length - 1] = s : n.push(s);
  }
  return n;
}
function Lu(e, t, n, s) {
  const o = Math.hypot(t.x - e.x, t.y - e.y), i = Math.hypot(n.x - t.x, n.y - t.y);
  return Math.max(0, Math.min(s, o / 2, i / 2));
}
function Yo(e, t, n) {
  const s = Math.hypot(t.x - e.x, t.y - e.y) || 1;
  return { x: e.x + (t.x - e.x) / s * n, y: e.y + (t.y - e.y) / s * n };
}
function Bl(e, t) {
  const n = e[0];
  if (!n) return "";
  let s = `M${$(n.x)} ${$(n.y)}`;
  for (let i = 1; i < e.length - 1; i++) {
    const r = e[i - 1], a = e[i], l = e[i + 1], c = Lu(r, a, l, t), h = Yo(a, r, c), u = Yo(a, l, c);
    s += `L${$(h.x)} ${$(h.y)}Q${$(a.x)} ${$(a.y)} ${$(u.x)} ${$(u.y)}`;
  }
  const o = e[e.length - 1];
  return e.length > 1 && (s += `L${$(o.x)} ${$(o.y)}`), s;
}
function vr(e, t, n = 6) {
  const s = e[0];
  if (!s) return [];
  const o = [s];
  for (let r = 1; r < e.length - 1; r++) {
    const a = e[r - 1], l = e[r], c = e[r + 1], h = Lu(a, l, c, t), u = Yo(l, a, h), d = Yo(l, c, h);
    o.push(u);
    for (let f = 1; f < n; f++) {
      const p = f / n, g = 1 - p;
      o.push({ x: g * g * u.x + 2 * g * p * l.x + p * p * d.x, y: g * g * u.y + 2 * g * p * l.y + p * p * d.y });
    }
    o.push(d);
  }
  const i = e[e.length - 1];
  return e.length > 1 && o.push(i), Ls(o);
}
function Nu(e) {
  let t = 0;
  for (let n = 1; n < e.length; n++) t += Math.hypot(e[n].x - e[n - 1].x, e[n].y - e[n - 1].y);
  return t;
}
function C1(e, t) {
  let n = 0;
  for (let s = 1; s < e.length; s++) {
    const o = e[s - 1], i = e[s], r = Math.hypot(i.x - o.x, i.y - o.y);
    if (n + r >= t && r > 0) {
      const a = (t - n) / r;
      return { point: { x: o.x + (i.x - o.x) * a, y: o.y + (i.y - o.y) * a }, index: s - 1 };
    }
    n += r;
  }
  return { point: e[e.length - 1] ?? { x: 0, y: 0 }, index: Math.max(0, e.length - 2) };
}
function Ns(e, t) {
  return e.x > t.x && e.x < t.x + t.width && e.y > t.y && e.y < t.y + t.height;
}
function Ci(e, t) {
  return e.x < t.x + t.width && t.x < e.x + e.width && e.y < t.y + t.height && t.y < e.y + e.height;
}
function en(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function Zu(e, t, n) {
  if (Ns(e, n) || Ns(t, n)) return !0;
  const s = n.x, o = n.y, i = n.x + n.width, r = n.y + n.height;
  if (Math.max(e.x, t.x) <= s || Math.min(e.x, t.x) >= i || Math.max(e.y, t.y) <= o || Math.min(e.y, t.y) >= r) return !1;
  let a = 0, l = 1;
  const c = t.x - e.x, h = t.y - e.y, u = (d, f) => {
    if (Math.abs(d) < 1e-12) return f > 0;
    const p = f / d;
    if (d < 0) {
      if (p > l) return !1;
      p > a && (a = p);
    } else {
      if (p < a) return !1;
      p < l && (l = p);
    }
    return !0;
  };
  return u(-c, e.x - s) && u(c, i - e.x) && u(-h, e.y - o) && u(h, r - e.y) && l - a > 1e-6;
}
function I1(e, t) {
  for (let n = 1; n < e.length; n++) if (Zu(e[n - 1], e[n], t)) return !0;
  return !1;
}
function Ii(e, t, n) {
  const s = n.x - t.x, o = n.y - t.y, i = s * s + o * o, r = i > 0 ? Math.max(0, Math.min(1, ((e.x - t.x) * s + (e.y - t.y) * o) / i)) : 0;
  return Math.hypot(e.x - (t.x + s * r), e.y - (t.y + o * r));
}
function j1(e, t, n) {
  if (Zu(t, n, e)) return 0;
  const s = [
    { x: e.x, y: e.y },
    { x: e.x + e.width, y: e.y },
    { x: e.x + e.width, y: e.y + e.height },
    { x: e.x, y: e.y + e.height }
  ];
  let o = 1 / 0;
  for (const i of s) o = Math.min(o, Ii(i, t, n));
  for (let i = 0; i < 4; i++) {
    const r = s[i], a = s[(i + 1) % 4];
    o = Math.min(o, Ii(t, r, a), Ii(n, r, a));
  }
  return o;
}
function co(e) {
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), n = Math.min(n, i.y), s = Math.max(s, i.x), o = Math.max(o, i.y);
  return t === 1 / 0 ? { x: 0, y: 0, width: 0, height: 0 } : { x: t, y: n, width: s - t, height: o - n };
}
function ql(e, t, n) {
  const s = e.length;
  if (n) {
    for (let o = 1; o < s; o++) {
      const i = e[o - 1], r = e[o];
      if (!Ns(r, t)) return { index: o, point: Xl(i, r, t) };
    }
    return { index: s - 1, point: e[s - 1] ?? { x: 0, y: 0 } };
  }
  for (let o = s - 2; o >= 0; o--) {
    const i = e[o + 1], r = e[o];
    if (!Ns(r, t)) return { index: o, point: Xl(i, r, t) };
  }
  return { index: 0, point: e[0] ?? { x: 0, y: 0 } };
}
function Xl(e, t, n) {
  let s = 0, o = 1;
  for (let i = 0; i < 30; i++) {
    const r = (s + o) / 2, a = { x: e.x + (t.x - e.x) * r, y: e.y + (t.y - e.y) * r };
    Ns(a, n) ? s = r : o = r;
  }
  return { x: e.x + (t.x - e.x) * o, y: e.y + (t.y - e.y) * o };
}
function L1(e, t, n) {
  const s = e.x - n, o = e.y - n, i = e.x + e.width + n, r = e.y + e.height + n;
  for (let a = 1; a < t.length; a++) {
    const l = t[a - 1], c = t[a];
    if (!(Math.max(l.x, c.x) < s || Math.min(l.x, c.x) > i || Math.max(l.y, c.y) < o || Math.min(l.y, c.y) > r) && j1(e, l, c) <= n)
      return !0;
  }
  return !1;
}
const ot = {
  padX: 16,
  padY: 8,
  subGap: 1,
  gap: 16,
  halo: 16,
  band: 34,
  after: 16,
  lastAfter: 8,
  spacing: 13,
  arcMargin: 5,
  glyphClear: 13,
  loopWidth: 20,
  loopHeight: 24,
  level: 9,
  levelStep: 6,
  edge: 20,
  channel: 8,
  margin: 14,
  entry: 28,
  entryDot: 3.6,
  track: 20,
  trackStep: 8,
  corner: 8,
  travelCorner: 10,
  callout: 216,
  grow: 24
}, _e = { height: 22, padX: 10, gap: 4, dot: 16, halo: 3 }, je = { padX: 6, height: 19, empty: 12, markRoom: 15, off: 4, statusOff: 12, clear: 4 }, Du = { size: P.packet.size, weight: 400, family: "sans" };
function N1(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(Br) ? P.sublabelMono : P.sublabel;
}
function wr(e, t, n) {
  const s = e !== void 0 ? n.width(e, P.packet) : 0, o = t !== null ? n.width(t, Du) : 0, i = e !== void 0 && t !== null ? _e.gap : 0;
  return e === void 0 && t === null ? { width: _e.dot, itemWidth: 0, tagWidth: 0 } : { width: Math.ceil(s + i + o) + 2 * _e.padX, itemWidth: s, tagWidth: o };
}
function Z1(e, t) {
  const n = e.scene.item, s = e.tags();
  let o = wr(n, null, t).width;
  for (const i of s) o = Math.max(o, wr(n, i, t).width);
  return { width: o, height: _e.height, itemWidth: n !== void 0 ? t.width(n, P.packet) : 0 };
}
function D1(e, t, n) {
  const s = N1(e, t), o = e.variants(t, "label"), i = e.variants(t, "sublabel"), r = Math.ceil(Math.max(0, ...o.map((v) => n.width(v, P.label)), ...i.map((v) => n.width(v, s)))), a = i.length > 0, l = e.variants(t, "badge"), c = l.length > 0 ? Math.max(...l.map((v) => Me(v, n))) : 0;
  let h = 2 * ot.padY + P.label.line + (a ? ot.subGap + s.line : 0);
  const u = e.sideEnds(t), d = e.leaving(t).filter((v) => e.kind(v) === "loop").length, f = (v, x = 0) => v > 1 ? ot.spacing * (v - 1) + x + 2 * ot.arcMargin : 0, p = d * (ot.loopWidth - ot.spacing);
  e.direction === "right" ? h = Math.max(h, f(u.back), f(u.forward)) : h = Math.max(h, f(u.before, p));
  const g = h / 2, m = (v, x, y = 0) => {
    if (v === 0 && !(x && c > 0)) return 0;
    const w = x && c > 0 ? c - ce.overhang + ot.arcMargin : 2;
    return 2 * g + ot.glyphClear + w + ot.spacing * Math.max(0, v - 1) + y;
  };
  let b = r + 2 * ot.padX;
  return e.direction === "right" ? b = Math.max(b, m(u.before, !0, p)) : b = Math.max(b, m(u.back, !0), m(u.forward, !1)), h > b && (b = h), { id: t, width: Math.ceil(b), height: h, radius: g, textWidth: r, subStyle: s, hasSub: a, badge: c };
}
function ji(e, t) {
  return e === "right" ? { x: t.u, y: t.v } : { x: t.v, y: t.u };
}
function Yl(e, t, n, s, o) {
  return e === "right" ? { x: t, y: n, width: s, height: o } : { x: n, y: t, width: o, height: s };
}
function ta(e, t, n) {
  const s = e.variants(n, "label");
  if (s.length === 0) return { width: je.empty, height: je.empty, textWidth: 0, markRoom: 0, empty: !0 };
  const o = Math.ceil(Math.max(...s.map((r) => t.width(r, P.edgeLabel)))), i = e.marked(n) ? je.markRoom : 0;
  return { width: o + 2 * je.padX + i, height: je.height, textWidth: o, markRoom: i, empty: !1 };
}
function F1(e, t, n, s) {
  if (e.sideEnds(n).before === 0) return 0;
  const i = e.leaving(n).filter((u) => e.kind(u) === "backward").length, r = e.entering(n).filter((u) => e.kind(u) === "backward").length, a = Math.max(i, r), l = a > 0 ? ot.level + ot.levelStep * (a - 1) + 10 : 0, c = e.leaving(n).filter((u) => e.kind(u) === "loop");
  let h = 0;
  return c.length > 0 && e.direction === "right" && (h = ot.loopHeight + je.off + Math.max(...c.map((u) => ta(e, t, u).height)) + 4), Math.max(ot.band, l, h) + s;
}
function W1(e, t, n, s) {
  const o = e.direction, i = /* @__PURE__ */ new Map(), r = e.layers.map(
    (m, b) => m.map((v, x) => {
      const y = D1(e, v, t), w = { id: v, box: y, layer: b, index: x, band: F1(e, t, v, s.get(v) ?? 0), after: 0, du: o === "right" ? y.width : y.height, dv: o === "right" ? y.height : y.width, pos: 0 };
      return i.set(v, w), w;
    })
  ), a = o === "right" ? n.height : n.width;
  for (const m of r) {
    let b = 0;
    m.forEach((v, x) => {
      const y = m[x + 1];
      v.after = y ? Math.max(ot.after, 2 * ot.gap + 2 - y.band) : ot.lastAfter, v.pos = b, b += v.band + v.dv + ot.gap + a + v.after;
    });
  }
  const l = r.map((m) => {
    const b = m[m.length - 1];
    return b ? b.pos + b.band + b.dv + ot.gap + a + b.after : 0;
  }), c = Math.max(0, ...l), h = l.map((m) => Math.round((c - m) / 2)), u = (m) => (h[m.layer] ?? 0) + m.pos + m.band + m.dv / 2, d = /* @__PURE__ */ new Map();
  for (const m of e.transitions) {
    const b = e.transition(m);
    !b || b.from === b.to || !i.has(b.from) || !i.has(b.to) || e.kind(m) !== "forward" || (d.set(b.from, [...d.get(b.from) ?? [], b.to]), d.set(b.to, [...d.get(b.to) ?? [], b.from]));
  }
  const f = (m) => {
    if (m.length === 0) return null;
    const b = [...m].sort((x, y) => x - y), v = Math.floor((b.length - 1) / 2);
    return b[v];
  }, p = (m) => {
    const b = r[m] ?? [], v = l[m] ?? 0, x = [];
    for (const w of b)
      for (const M of d.get(w.id) ?? []) {
        const O = i.get(M);
        !O || O.layer === m || x.push(u(O) - (w.pos + w.band + w.dv / 2));
      }
    const y = f(x);
    y !== null && (h[m] = Math.round(Math.max(0, Math.min(c - v, y))));
  }, g = l.indexOf(c);
  for (let m = 0; m < 3; m++) {
    for (let b = 0; b < r.length; b++) b !== g && p(b);
    for (let b = r.length - 1; b >= 0; b--) b !== g && p(b);
  }
  return { model: e, dir: o, token: n, slots: i, layers: r, offsets: h };
}
class G1 {
  constructor(t, n, s, o, i) {
    this.plan = t, this.measure = n, this.gapExtra = s, this.trackExtra = o, this.policy = i, this.dir = t.dir, this.model = t.model;
  }
  plan;
  measure;
  gapExtra;
  trackExtra;
  policy;
  dir;
  placed = /* @__PURE__ */ new Map();
  ends = /* @__PURE__ */ new Map();
  levels = /* @__PURE__ */ new Map();
  gapStart = [];
  gapWidth = [];
  columns = [];
  channels = /* @__PURE__ */ new Map();
  tracks = /* @__PURE__ */ new Map();
  model;
  slot(t) {
    return this.plan.slots.get(t);
  }
  centreV(t) {
    const n = this.slot(t);
    return (this.plan.offsets[n.layer] ?? 0) + n.pos + n.band + n.dv / 2;
  }
  topV(t) {
    const n = this.slot(t);
    return (this.plan.offsets[n.layer] ?? 0) + n.pos + n.band;
  }
  run() {
    this.orderEnds(), this.planGaps(), this.placeColumns(), this.placeTracks();
  }
  sorted(t, n) {
    const s = new Map(this.model.transitions.map((o, i) => [o, i]));
    return [...t].sort((o, i) => n(o) - n(i) || (s.get(o) ?? 0) - (s.get(i) ?? 0));
  }
  orderEnds() {
    const t = this.model, n = { forward: /* @__PURE__ */ new Map(), back: /* @__PURE__ */ new Map(), before: /* @__PURE__ */ new Map() };
    for (const s of t.states) {
      const o = this.centreV(s), i = (u) => {
        const d = t.transition(u);
        if (!d) return 0;
        if (t.kind(u) === "within") {
          const p = d.from === s ? d.to : d.from, g = this.centreV(p) > o, m = Math.abs(this.centreV(p) - o);
          return g ? 11e5 - m : -11e5 + m;
        }
        return this.centreV(d.to);
      }, r = [...t.leaving(s).filter((u) => t.kind(u) === "forward" || t.kind(u) === "within"), ...t.entering(s).filter((u) => t.kind(u) === "within")];
      n.forward.set(s, this.sorted(r, i));
      const a = t.entering(s).filter((u) => t.kind(u) === "forward");
      n.back.set(s, this.sorted(a, (u) => this.centreV(t.transition(u)?.from ?? s) * 1e3 + this.fanIndex(u)));
      const l = this.sorted(
        t.leaving(s).filter((u) => t.kind(u) === "backward"),
        (u) => -t.layer(t.transition(u)?.to ?? s)
      ), c = t.leaving(s).filter((u) => t.kind(u) === "loop"), h = this.sorted(
        t.entering(s).filter((u) => t.kind(u) === "backward"),
        (u) => -t.layer(t.transition(u)?.from ?? s)
      );
      n.before.set(s, [...l, ...c, ...h]), l.forEach((u, d) => this.setLevel(u, "out", ot.level + ot.levelStep * d)), h.forEach((u, d) => this.setLevel(u, "in", ot.level + ot.levelStep * (h.length - 1 - d)));
    }
    for (const s of t.states)
      this.spread(s, "forward", n.forward.get(s) ?? []), this.spread(s, "back", n.back.get(s) ?? []), this.spread(s, "before", n.before.get(s) ?? []);
  }
  fanIndex(t) {
    const n = this.model.transition(t);
    if (!n) return 0;
    const s = this.model.leaving(n.from).filter((i) => this.model.kind(i) === "forward"), o = this.centreV(n.to);
    return s.filter((i) => this.centreV(this.model.transition(i)?.to ?? "") < o).length;
  }
  setLevel(t, n, s) {
    const o = this.levels.get(t) ?? { out: 0, in: 0 };
    o[n] = s, this.levels.set(t, o);
  }
  setEnd(t, n, s, o) {
    const i = this.ends.get(t) ?? { out: { side: s, pos: o }, in: { side: s, pos: o } };
    i[n] = { side: s, pos: o }, this.ends.set(t, i);
  }
  sideRange(t, n) {
    const s = this.slot(t), o = s.box, i = o.radius, r = this.dir === "right" == (n !== "before");
    if (n === "before") {
      const h = s.du;
      if (r) return [ot.arcMargin, h - ot.arcMargin];
      const u = o.badge > 0 ? o.badge - ce.overhang + ot.arcMargin : 2;
      return [i + ot.glyphClear, h - i - u];
    }
    const a = s.dv;
    if (r) return [ot.arcMargin, a - ot.arcMargin];
    const c = n === "back" && o.badge > 0 ? o.badge - ce.overhang + ot.arcMargin : 2;
    return [i + ot.glyphClear, a - i - c];
  }
  spread(t, n, s) {
    if (s.length === 0) return;
    const o = this.model, i = [];
    for (const u of s) {
      const d = o.transition(u);
      d && (o.kind(u) === "loop" ? (i.push({ t: u, end: "out", gap: ot.spacing }), i.push({ t: u, end: "in", gap: ot.loopWidth })) : i.push({ t: u, end: d.from === t ? "out" : "in", gap: ot.spacing }));
    }
    let r = 0;
    i.forEach((u, d) => {
      d > 0 && (r += u.gap);
    });
    const [a, l] = this.sideRange(t, n), c = (a + l) / 2;
    let h = Math.max(a, Math.min(l - r, c - r / 2));
    l - a < r && (h = c - r / 2), i.forEach((u, d) => {
      d > 0 && (h += u.gap), this.setEnd(u.t, u.end, n, h);
    });
  }
  zPref(t, n) {
    const s = this.model.transition(t);
    if (!s) return "entry";
    const o = n.filter((r) => this.model.transition(r)?.to === s.to).length, i = n.filter((r) => this.model.transition(r)?.from === s.from).length;
    return o <= 1 ? "entry" : i <= 1 ? "exit" : "entry";
  }
  exitV(t) {
    const n = this.model.transition(t), s = this.ends.get(t);
    return !n || !s ? 0 : this.vOf(n.from, s.out.side, s.out.pos);
  }
  entryV(t) {
    const n = this.model.transition(t), s = this.ends.get(t);
    return !n || !s ? 0 : this.vOf(n.to, s.in.side, s.in.pos);
  }
  vOf(t, n, s) {
    return n === "before" ? this.topV(t) : this.topV(t) + s;
  }
  levelV(t, n) {
    const s = this.model.transition(t), o = this.levels.get(t)?.[n] ?? ot.level, i = n === "out" ? s?.from : s?.to;
    return this.topV(i ?? "") - o;
  }
  planGaps() {
    const t = this.model, n = this.plan.layers.length, s = Array.from({ length: n }, () => []), o = Array.from({ length: n }, () => []), i = Array.from({ length: n }, () => []), r = Array.from({ length: n }, () => []), a = Array.from({ length: n }, () => []), l = Array.from({ length: n }, () => []), c = Array.from({ length: n }, () => 0), h = Array.from({ length: n }, () => !1), u = Array.from({ length: n }, () => []);
    for (const d of t.transitions) {
      const f = t.transition(d);
      if (!f || !t.isState(f.from) || !t.isState(f.to)) continue;
      const p = t.kind(d), g = t.layer(f.from), m = t.layer(f.to), b = ta(t, this.measure, d);
      p === "within" ? (i[g]?.push(d), c[g] = Math.max(c[g] ?? 0, b.width), b.empty || (h[g] = !0)) : p === "forward" ? (u[g]?.push(d), c[g] = Math.max(c[g] ?? 0, b.width), b.empty || (h[g] = !0)) : p === "backward" && (g === m + 1 ? Math.abs(this.levelV(d, "out") - this.levelV(d, "in")) > 0.5 && l[m]?.push(d) : (a[g - 1]?.push(d), r[m]?.push(d)));
    }
    for (let d = 0; d < n; d++) {
      const f = (u[d] ?? []).filter((I) => Math.abs(this.exitV(I) - this.entryV(I)) > 0.5), p = f.filter((I) => this.zPref(I, f) === "entry"), g = f.filter((I) => this.zPref(I, f) === "exit"), m = (I) => {
        const tt = this.exitV(I);
        return this.entryV(I) > tt ? -1e6 - tt : 1e6 + tt;
      }, b = this.sorted(i[d] ?? [], (I) => Math.abs(this.exitV(I) - this.entryV(I))), v = (l[d] ?? []).filter((I) => this.policy === "left" || this.policy === "cost" && this.adjacentCost(I, d, "left") <= this.adjacentCost(I, d, "right")), x = (l[d] ?? []).filter((I) => !v.includes(I)), y = this.sorted([...r[d] ?? [], ...v], (I) => this.levelV(I, "in")), w = [...b, ...y, ...this.sorted(p, m)], O = [...this.sorted([...a[d] ?? [], ...x], (I) => this.levelV(I, "out")), ...this.sorted(g, (I) => -m(I))];
      if (s[d] = w, o[d] = O, !(!(d === n - 1) || (i[d] ?? []).length > 0)) {
        this.gapWidth[d] = 0;
        continue;
      }
      const T = this.dir === "right" ? Math.max(c[d] ?? 0, 31) + 31 : h[d] ? 52 : 31, R = ot.channel * (Math.max(0, w.length - 1) + Math.max(0, O.length - 1)), j = h[d] || (c[d] ?? 0) > 0 ? this.dir === "right" ? (c[d] ?? 0) + 8 : w.length > 0 && O.length > 0 ? je.height + 8 : 0 : 0, W = 2 * ot.edge + R + j;
      this.gapWidth[d] = Math.max(T, W) + (this.gapExtra.get(d) ?? 0);
    }
    this.channelLists = { lefts: s, rights: o };
  }
  channelLists = { lefts: [], rights: [] };
  adjacentCost(t, n, s) {
    const o = Math.min(this.levelV(t, "out"), this.levelV(t, "in")), i = Math.max(this.levelV(t, "out"), this.levelV(t, "in")), r = this.plan.layers[s === "left" ? n : n + 1] ?? [];
    let a = 0;
    for (const l of r)
      for (const [c, h] of this.ends) {
        if (c === t) continue;
        const u = this.model.transition(c);
        if (u)
          for (const d of ["out", "in"]) {
            const f = d === "out" ? u.from : u.to, p = h[d];
            if (f !== l.id || p.side !== (s === "left" ? "forward" : "back")) continue;
            const g = this.topV(f) + p.pos;
            g > o && g < i && a++;
          }
      }
    return a;
  }
  placeColumns() {
    const t = this.model, n = this.dir === "right" ? this.plan.token.width : this.plan.token.height;
    let s = ot.margin + (t.scene.start !== void 0 && t.isState(t.scene.start) ? ot.entry : 0);
    this.plan.layers.forEach((r, a) => {
      const l = Math.max(n, ...r.map((h) => h.du));
      this.columns[a] = { u0: s, width: l };
      const c = s + l / 2;
      for (const h of r) {
        const u = this.topV(h.id);
        this.placed.set(h.id, { slot: h, u0: c - h.du / 2, v0: u, uc: c, vc: u + h.dv / 2 });
      }
      s += l, this.gapStart[a] = s, s += this.gapWidth[a] ?? 0;
    });
    const { lefts: o, rights: i } = this.channelLists;
    o.forEach((r, a) => {
      const l = this.gapStart[a] ?? 0;
      r.forEach((c, h) => this.addChannel(c, "left", l + ot.edge + ot.channel * h));
    }), i.forEach((r, a) => {
      const l = (this.gapStart[a] ?? 0) + (this.gapWidth[a] ?? 0);
      r.forEach((c, h) => this.addChannel(c, "right", l - ot.edge - ot.channel * h));
    });
  }
  addChannel(t, n, s) {
    this.channels.set(t, { ...this.channels.get(t), [n]: s });
  }
  placeTracks() {
    const t = this.model;
    this.sorted(
      t.transitions.filter((s) => t.kind(s) === "backward" && t.layer(t.transition(s)?.from ?? "") - t.layer(t.transition(s)?.to ?? "") >= 2),
      (s) => t.layer(t.transition(s)?.from ?? "") - t.layer(t.transition(s)?.to ?? "")
    ).forEach((s, o) => {
      const i = t.transition(s);
      if (!i) return;
      const r = t.layer(i.from), a = t.layer(i.to);
      let l = 1 / 0;
      for (let c = a + 1; c < r; c++) l = Math.min(l, this.plan.offsets[c] ?? 0);
      this.tracks.set(s, l - ot.track - this.trackExtra - ot.trackStep * o);
    });
  }
  point(t, n, s) {
    const o = this.placed.get(t), r = o.slot.box.radius, a = this.dir === "right" == (n !== "before");
    if (n === "before") {
      const u = o.u0 + s;
      if (!a) return { u, v: o.v0 };
      const d = u - o.uc;
      return { u, v: o.v0 + (r - Math.sqrt(Math.max(0, r * r - d * d))) };
    }
    const l = o.v0 + s, c = l - o.vc, h = a ? r - Math.sqrt(Math.max(0, r * r - c * c)) : 0;
    return n === "forward" ? { u: o.u0 + o.slot.du - h, v: l } : { u: o.u0 + h, v: l };
  }
  route(t) {
    const n = this.model, s = n.transition(t), o = this.ends.get(t);
    if (!s || !o) return [];
    const i = n.kind(t), r = this.point(s.from, o.out.side, o.out.pos), a = this.point(s.to, o.in.side, o.in.pos), l = this.channels.get(t) ?? {};
    if (i === "loop") {
      const g = this.placed.get(s.from).v0 - ot.loopHeight;
      return [r, { u: r.u, v: g }, { u: a.u, v: g }, a];
    }
    if (i === "forward" || i === "within") {
      const p = l.left ?? l.right;
      return p === void 0 || Math.abs(r.v - a.v) < 0.5 ? [r, { u: a.u, v: r.v }] : [r, { u: p, v: r.v }, { u: p, v: a.v }, a];
    }
    const c = this.levelV(t, "out"), h = this.levelV(t, "in"), u = this.tracks.get(t);
    if (u === void 0) {
      const p = l.left ?? l.right;
      return p === void 0 ? [r, { u: r.u, v: c }, { u: a.u, v: c }, a] : [r, { u: r.u, v: c }, { u: p, v: c }, { u: p, v: h }, { u: a.u, v: h }, a];
    }
    const d = l.left ?? a.u, f = l.right ?? d;
    return [r, { u: r.u, v: c }, { u: f, v: c }, { u: f, v: u }, { u: d, v: u }, { u: d, v: h }, { u: a.u, v: h }, a];
  }
}
function Kl(e) {
  const t = e[e.length - 1], n = e[e.length - 2] ?? t, s = Math.hypot(t.x - n.x, t.y - n.y) || 1, o = (t.x - n.x) / s, i = (t.y - n.y) / s, r = { x: t.x - o * $t.back, y: t.y - i * $t.back }, a = { x: r.x - o * $t.length, y: r.y - i * $t.length }, l = -i * $t.half, c = o * $t.half, h = (u) => (Math.round(u * 100) / 100).toString();
  return { line: [...e.slice(0, -1), { x: a.x + o, y: a.y + i }], arrow: `M${h(r.x)} ${h(r.y)}L${h(a.x + l)} ${h(a.y + c)}L${h(a.x - l)} ${h(a.y - c)}Z` };
}
function ho(e, t, n, s) {
  const o = s === "right" ? { x: n.x, y: n.y, width: n.width, height: Math.max(n.height, e.y - n.y) } : { x: n.x, y: n.y, width: Math.max(n.width, e.x - n.x), height: n.height }, i = s === "right" ? [
    { x: o.x + o.width, y: o.y + o.height },
    { x: o.x + o.width, y: o.y },
    { x: o.x, y: o.y },
    { x: o.x, y: o.y + o.height }
  ] : [
    { x: o.x + o.width, y: o.y },
    { x: o.x, y: o.y },
    { x: o.x, y: o.y + o.height },
    { x: o.x + o.width, y: o.y + o.height }
  ], r = [e, ...i, e], a = [0];
  for (let d = 1; d < r.length; d++) a.push((a[d - 1] ?? 0) + Math.hypot(r[d].x - r[d - 1].x, r[d].y - r[d - 1].y));
  const l = a[a.length - 1] ?? 0;
  let c = { seg: 0, at: 0, d: 1 / 0 };
  for (let d = 1; d < r.length; d++) {
    const f = r[d - 1], p = r[d], g = Math.hypot(p.x - f.x, p.y - f.y);
    if (g <= 0) continue;
    const m = Math.max(0, Math.min(1, ((t.x - f.x) * (p.x - f.x) + (t.y - f.y) * (p.y - f.y)) / (g * g))), b = { x: f.x + (p.x - f.x) * m, y: f.y + (p.y - f.y) * m }, v = Math.hypot(b.x - t.x, b.y - t.y);
    v < c.d && (c = { seg: d, at: (a[d - 1] ?? 0) + g * m, d: v });
  }
  const h = c.at <= l / 2, u = [e];
  if (h) for (let d = 1; d < c.seg; d++) u.push(r[d]);
  else for (let d = r.length - 2; d >= c.seg; d--) u.push(r[d]);
  return u.push(t), Ls(u);
}
function Ms(e) {
  return { x: e.token.x + e.token.width / 2, y: e.token.y + e.token.height / 2 };
}
function H1(e, t, n, s) {
  const o = ql(e, t.halo, !0), i = ql(e, n.halo, !1);
  if (o.index > i.index + 1) {
    const c = ho(Ms(t), o.point, t.halo, s);
    return vr(Ls([...c, ...ho(Ms(n), i.point, n.halo, s).reverse()]), ot.travelCorner);
  }
  const r = [o.point, ...e.slice(o.index, i.index + 1), i.point], a = ho(Ms(t), o.point, t.halo, s), l = ho(Ms(n), i.point, n.halo, s).reverse();
  return vr(Ls([...a, ...r.slice(1, -1), ...l]), ot.travelCorner);
}
class V1 {
  constructor(t, n, s, o, i, r) {
    this.model = t, this.measure = n, this.dir = s, this.lines = o, this.fixed = i, this.states = r;
  }
  model;
  measure;
  dir;
  lines;
  fixed;
  states;
  placed = /* @__PURE__ */ new Map();
  misses = [];
  loopCandidates(t, n, s, o) {
    const i = [], r = n[1], a = n[2], l = { x: (r.x + a.x) / 2, y: (r.y + a.y) / 2 };
    if (this.dir === "right")
      return [0, -0.25, 0.25, -0.5, 0.5].forEach((p, g) => i.push({ rect: { x: l.x - s.width / 2 + p * s.width, y: l.y - o - s.height, width: s.width, height: s.height }, point: l, cost: g })), i;
    const c = r.y < a.y ? r : a, h = r.y < a.y ? a : r, u = this.states.get(this.model.transition(t)?.from ?? ""), d = Math.min(c.y, u ? u.rect.y : c.y) - o - s.height, f = Math.max(h.y, u ? u.rect.y + u.rect.height : h.y) + o;
    return [0, -0.25, 0.25, -0.45].forEach((p, g) => {
      i.push({ rect: { x: c.x - s.width / 2 + p * s.width, y: d, width: s.width, height: s.height }, point: c, cost: g * 2 }), i.push({ rect: { x: h.x - s.width / 2 + p * s.width, y: f, width: s.width, height: s.height }, point: h, cost: g * 2 + 1 });
    }), i.push({ rect: { x: l.x - o - s.width, y: l.y - s.height / 2, width: s.width, height: s.height }, point: l, cost: 8 }), i;
  }
  candidates(t, n, s) {
    const o = this.lines.get(t);
    if (!o) return [];
    const i = o.corners;
    if (this.model.kind(t) === "loop") return this.loopCandidates(t, i, n, s);
    const r = [], a = Nu(i);
    let l = 0;
    for (let c = 1; c < i.length; c++) {
      const h = i[c - 1], u = i[c], d = Math.hypot(u.x - h.x, u.y - h.y);
      if (d < 6) {
        l += d;
        continue;
      }
      const f = Math.abs(u.x - h.x) >= Math.abs(u.y - h.y), p = f ? n.width : n.height, g = Math.max(0, p + 8 - d);
      [0.5, 0.35, 0.65, 0.2, 0.8, 0.08, 0.92].forEach((m) => {
        const b = { x: h.x + (u.x - h.x) * m, y: h.y + (u.y - h.y) * m }, v = l + d * m, x = Math.abs(v - a / 2) / 40 + Math.abs(m - 0.5) * 4 + g / 3 + (f ? 0 : this.dir === "right" ? 6 : 2);
        f ? (r.push({ rect: { x: b.x - n.width / 2, y: b.y - s - n.height, width: n.width, height: n.height }, point: b, cost: x }), r.push({ rect: { x: b.x - n.width / 2, y: b.y + s, width: n.width, height: n.height }, point: b, cost: x + 1 })) : (r.push({ rect: { x: b.x + s, y: b.y - n.height / 2, width: n.width, height: n.height }, point: b, cost: x }), r.push({ rect: { x: b.x - s - n.width, y: b.y - n.height / 2, width: n.width, height: n.height }, point: b, cost: x + 1 }));
      }), l += d;
    }
    return r;
  }
  faults(t, n, s, o) {
    let i = 0;
    for (const l of this.fixed)
      Ci(n, l.rect) && (i++, o && l.owner !== null && o.add(`state:${l.owner}`));
    for (const [l, c] of this.placed)
      l === t || !Ci(en(n, je.clear), c.rect) || (i++, o?.add(`plate:${l}`));
    const r = this.lines.get(t);
    r && I1(r.corners, en(n, 1.5)) && i++;
    const a = en(n, s + 1);
    for (const [l, c] of this.lines)
      l === t || !Ci(a, c.box) || L1(n, c.corners, Math.max(2, s + 1)) && (i++, o?.add(`line:${l}`));
    return i;
  }
  place(t) {
    for (const n of t) {
      const s = ta(this.model, this.measure, n), o = this.model.statused(n) ? je.statusOff : je.off, i = this.candidates(n, s, o).sort((a, l) => a.cost - l.cost);
      let r = null;
      for (const a of i) {
        const l = this.faults(n, a.rect, o, null);
        if ((!r || l < r.faults || l === r.faults && a.cost < r.cost) && (r = { ...a, faults: l }), l === 0) break;
      }
      if (r) {
        if (r.faults > 0) {
          const a = /* @__PURE__ */ new Set();
          for (const l of i) this.faults(n, l.rect, o, null) <= r.faults + 1 && this.faults(n, l.rect, o, a);
          this.misses.push({ line: n, blockers: a });
        }
        this.placed.set(n, { rect: r.rect, point: r.point, width: s.width, height: s.height, textWidth: s.textWidth, markRoom: s.markRoom, empty: s.empty, fallback: r.faults > 0 });
      }
    }
  }
}
function U1(e) {
  const { rect: t, radius: n } = e, s = [
    { x: t.x + n - 9, y: t.y - 9, width: 18, height: 18 },
    { x: t.x + n - 9, y: t.y + t.height - 9, width: 18, height: 18 }
  ];
  return e.badge > 0 && s.push({ x: t.x + t.width - n + ce.overhang - e.badge, y: t.y - ce.height / 2 - 1, width: e.badge, height: ce.height + 2 }), s;
}
function Fu(e, t, n, s, o) {
  const i = e.direction, r = W1(e, t, n, s.bands), a = new G1(r, t, s.gaps, s.track, o);
  a.run();
  const l = /* @__PURE__ */ new Map();
  for (const y of e.states) {
    const w = a.placed.get(y);
    if (!w) continue;
    const M = w.slot, O = Yl(i, w.u0, w.v0, M.du, M.dv), S = i === "right" ? n.width : n.height, A = i === "right" ? n.height : n.width, T = Yl(i, w.uc - S / 2, w.v0 + M.dv + ot.gap, S, A), R = { ...M.box, layer: M.layer, rect: O, token: T, halo: en(O, ot.halo + 1), signs: [] };
    R.signs = U1(R), l.set(y, R);
  }
  let c = null;
  const h = e.scene.start;
  if (h !== void 0 && l.has(h)) {
    const y = a.placed.get(h), w = a.point(h, "back", y.slot.dv / 2), M = ji(i, w), O = ji(i, { u: w.u - ot.entry + 4, v: w.v }), S = Kl([O, M]);
    c = { dot: O, tip: M, d: Bl(S.line, 0), arrow: S.arrow, rect: en(co([O, M]), 5) };
  }
  const u = /* @__PURE__ */ new Map();
  for (const y of e.transitions) {
    const w = e.transition(y);
    if (!w || !l.has(w.from) || !l.has(w.to)) continue;
    const M = Ls(a.route(y).map((O) => ji(i, O)));
    M.length < 2 || u.set(y, { corners: M, samples: vr(M, ot.corner), box: co(M) });
  }
  const d = [];
  for (const [y, w] of l) {
    d.push({ rect: en(w.rect, 3), owner: y }), d.push({ rect: en(w.token, 3), owner: y });
    for (const M of w.signs) d.push({ rect: en(M, 1), owner: y });
  }
  c && d.push({ rect: c.rect, owner: null });
  const f = new V1(e, t, i, u, d, l), p = [...e.transitions.filter((y) => e.kind(y) === "loop"), ...e.transitions.filter((y) => e.kind(y) !== "loop" && (u.get(y)?.corners.length ?? 0) === 2), ...e.transitions.filter((y) => e.kind(y) !== "loop" && (u.get(y)?.corners.length ?? 0) > 2)];
  f.place(p);
  const g = /* @__PURE__ */ new Map();
  for (const y of e.transitions) {
    const w = e.transition(y), M = u.get(y), O = f.placed.get(y);
    if (!w || !M || !O) continue;
    const S = Kl(M.corners), A = l.get(w.from), T = l.get(w.to);
    g.set(y, {
      id: y,
      from: w.from,
      to: w.to,
      kind: e.kind(y),
      corners: M.corners,
      samples: M.samples,
      d: Bl(S.line, ot.corner),
      arrow: S.arrow,
      quarter: C1(M.samples, Nu(M.samples) / 4).point,
      plate: O,
      travel: H1(M.samples, A, T, i)
    });
  }
  const m = [];
  for (const y of l.values()) m.push(y.rect, y.token, ...y.signs);
  for (const y of g.values()) m.push(co(y.samples), y.plate.rect);
  c && m.push(c.rect);
  const b = en(co(m.flatMap((y) => [{ x: y.x, y: y.y }, { x: y.x + y.width, y: y.y + y.height }])), ot.margin);
  let v = b, x = null;
  return e.hasCallouts() && (x = { x: b.x + b.width, y: b.y, width: ot.callout, height: b.height }, v = { ...b, width: b.width + ot.callout }), { layout: { direction: i, states: l, lines: g, entry: c, token: n, bounds: v, callout: x, misses: f.misses.map((y) => y.line) }, router: a, misses: f.misses };
}
function B1(e, t, n, s, o) {
  const i = { gaps: /* @__PURE__ */ new Map(), bands: /* @__PURE__ */ new Map(), track: 0 };
  let r = o;
  for (let a = 0; a < 5 && r.misses.length > 0; a++) {
    let l = !1;
    for (const c of r.misses) {
      const h = e.transition(c.line);
      if (!h) continue;
      for (const f of c.blockers) f.startsWith("line:") && r.router.tracks.has(f.slice(5)) && (l = !0);
      if (e.kind(c.line) === "loop") {
        i.bands.set(h.from, (i.bands.get(h.from) ?? 0) + ot.grow);
        continue;
      }
      const u = /* @__PURE__ */ new Set(), d = (f) => e.direction === "right" ? f.x : f.y;
      for (const f of r.layout.lines.get(c.line)?.corners ?? []) {
        const p = d(f);
        r.router.gapStart.forEach((g, m) => {
          p >= g - 1 && p <= g + (r.router.gapWidth[m] ?? 0) + 1 && u.add(m);
        });
      }
      u.size === 0 && u.add(Math.min(e.layer(h.from), e.layer(h.to)));
      for (const f of u) i.gaps.set(f, (i.gaps.get(f) ?? 0) + ot.grow);
    }
    l && (i.track += ot.grow * 2), r = Fu(e, t, n, i, s);
  }
  return r.layout;
}
function q1(e, t) {
  const n = Z1(e, t), r = [...(e.transitions.some((l) => e.kind(l) === "backward" && e.layer(e.transition(l)?.from ?? "") === e.layer(e.transition(l)?.to ?? "") + 1) ? ["cost", "left", "right"] : ["cost"]).map((l) => ({ policy: l, first: Fu(e, t, n, { gaps: /* @__PURE__ */ new Map(), bands: /* @__PURE__ */ new Map(), track: 0 }, l) }))].sort((l, c) => l.first.misses.length - c.first.misses.length);
  let a = null;
  for (const { policy: l, first: c } of r) {
    const h = B1(e, t, n, l, c);
    if ((!a || h.misses.length < a.misses.length) && (a = h), a.misses.length === 0) break;
  }
  return a;
}
const Jl = 10, ms = 3, X1 = 4;
class Y1 {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.geo = o;
    const { rect: l, radius: c } = o, h = jt(0, 0, l.width, l.height, c);
    this.root = _(t, "g", { class: "rv-st-state", "data-id": s, transform: Yt(l.x, l.y) }, n), this.rings = new Qe(t, _(t, "g", {}, this.root)), this.fill = _(t, "path", { class: "rv-body", d: h }, this.root), this.hatch = _(t, "path", { class: "rv-hatch-fill", d: h, fill: a }, this.root);
    for (let p = 0; p < 2; p++) this.outlines.push({ el: _(t, "path", { class: "rv-outline", d: h }, this.root), mark: void 0 });
    i && _(t, "path", { class: "rv-st-final", d: jt(ms, ms, l.width - 2 * ms, l.height - 2 * ms, c - ms) }, this.root);
    const u = _(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new te(t, u, "rv-label", P.label, r.measure));
    const d = _(t, "g", {}, this.root), f = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new te(t, d, f, o.subStyle, r.measure)), this.mark = new pe(t, this.root, De, (p, g) => ({ element: Ye(p, g), dots: [] })), this.status = new pe(t, this.root, Ke, (p, g) => g === "idle" ? null : rs(p, g)), this.badge = new Zn(t, this.root, r);
  }
  id;
  geo;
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
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.geo.rect;
    return [this.status.cover((s) => s === "idle" ? null : Ut.status(s), t, n), this.mark.cover(Ut.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  draw(t, n) {
    const s = t.visible * ve(t);
    if (this.shown = s, H(this.root, s), s <= 0) return;
    const { rect: o, radius: i } = this.geo, r = o.width, a = o.height, l = Qt(t.status, "off"), c = Qt(t.mark, "removed");
    H(this.fill, 1 - l), H(this.hatch, Qt(t.status, "error")), Ct(t.mark).forEach(([g, m], b) => {
      const v = this.outlines[b];
      v && (v.mark !== g && (v.mark = g, C(v.el, "class", `rv-outline${g ? ` rv-m-${g}` : ""}`)), H(v.el, m));
    });
    const h = this.geo.hasSub && (t.sublabel.from !== null || t.sublabel.to !== null), u = P.label.line + (h ? ot.subGap + this.geo.subStyle.line : 0), d = (a - u) / 2, f = r / 2, p = l > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(l * 100)}%, var(--rv-text))` : null;
    Ct(t.label).forEach(([g, m], b) => {
      const v = this.labels[b];
      v && (v.set(g, { x: f, y: d, anchor: "middle", width: this.geo.textWidth + 4, line: P.label.line }), v.opacity(m), v.strike(c), v.fill(p));
    }), Ct(t.sublabel).forEach(([g, m], b) => {
      const v = this.subs[b];
      v && (v.set(g, { x: f, y: d + P.label.line + ot.subGap, anchor: "middle", width: this.geo.textWidth + 4, line: this.geo.subStyle.line }), v.opacity(m));
    }), this.status.draw(t.status, { x: i, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: i, y: a, scale: 1 }, 0), this.badge.draw(t.badge, { x: r - i, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (g) => ({ d: jt(-g, -g, r + 2 * g, a + 2 * g, i + g) }));
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = Me(t, n), o = this.geo.rect;
    return { x: o.x + o.width - this.geo.radius + ce.overhang - s, y: o.y - ce.height / 2 - 1, width: s, height: ce.height + 2 };
  }
}
class K1 {
  constructor(t, n, s, o, i, r) {
    this.doc = t, this.id = o, this.geo = i, this.root = _(t, "g", { class: "rv-edge rv-st-transition", "data-id": o }, n), this.ringLayer = _(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: _(t, "path", { class: "rv-edge-line", d: i.d }, this.root),
        arrow: _(t, "path", { class: "rv-arrow", d: i.arrow }, this.root),
        mark: void 0
      });
    const a = i.plate;
    this.plateRoot = _(t, "g", { class: "rv-st-plate", "data-id": o }, s);
    const l = { x: a.rect.x, y: a.rect.y, width: a.rect.width, height: a.rect.height, rx: X1 };
    this.plate = _(t, "rect", { ...l, class: "rv-st-plate-paper" }, this.plateRoot), this.takenPlate = _(t, "rect", { ...l, class: "rv-st-plate-taken" }, this.plateRoot), this.labelGroup = _(t, "g", {}, this.plateRoot), this.labels = [0, 1].map(() => new te(t, this.labelGroup, "rv-edge-label", P.edgeLabel, r.measure)), this.mark = new pe(t, this.plateRoot, De, (c, h) => ({ element: Ye(c, h), dots: [] })), this.status = new pe(t, this.plateRoot, Ke, (c, h) => h === "error" || h === "off" ? rs(c, h) : null);
  }
  doc;
  id;
  geo;
  root;
  plateRoot;
  rings = [];
  ringLayer;
  lines = [];
  plate;
  takenPlate;
  labelGroup;
  labels;
  status;
  mark;
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const t = [], n = this.status.cover((o) => o === "error" || o === "off" ? Ut.status(o) : null), s = this.mark.cover(Ut.mark);
    return n && t.push(n), s && t.push(s), t;
  }
  draw(t, n) {
    const s = t.visible * ve(t);
    if (this.shown = s, H(this.root, s), H(this.plateRoot, s), s <= 0) return;
    Ct(t.mark).forEach(([f, p], g) => {
      const m = this.lines[g];
      m && (m.mark !== f && (m.mark = f, C(m.line, "class", `rv-edge-line${f ? ` rv-m-${f}` : ""}`), C(m.arrow, "class", `rv-arrow${f ? ` rv-m-${f}` : ""}`)), H(m.line, p), H(m.arrow, p));
    });
    const o = this.geo.plate, i = t.label.from !== null || t.label.to !== null;
    H(this.plate, i ? 1 : 0), H(this.takenPlate, n);
    const r = Qt(t.mark, "removed"), a = o.rect, l = a.x + o.markRoom + (a.width - o.markRoom) / 2, c = a.y + (a.height - P.edgeLabel.line) / 2, h = n > 0 ? `color-mix(in srgb, var(--rv-on-accent) ${$(n * 100)}%, var(--rv-text-2))` : null;
    C(this.labelGroup, "class", n >= 0.5 ? "rv-st-on-accent" : ""), Ct(t.label).forEach(([f, p], g) => {
      const m = this.labels[g];
      m && (m.set(f, { x: l, y: c, anchor: "middle", width: o.textWidth + 4, line: P.edgeLabel.line }), m.opacity(p), m.strike(r), m.fill(h));
    });
    const u = o.empty ? this.geo.quarter : { x: a.x + je.padX + Ut.mark().w * Re.glyphScale - 2, y: a.y + a.height / 2 };
    for (this.mark.draw(t.mark, { x: u.x, y: u.y, scale: Re.glyphScale }, 0), this.status.draw(t.status, { x: o.point.x, y: o.point.y, scale: Re.glyphScale }, 0); this.rings.length < t.pulses.length; ) this.rings.push(_(this.doc, "path", { class: "rv-halo-line", d: this.geo.d }, this.ringLayer));
    const d = Re.halo;
    this.rings.forEach((f, p) => {
      const g = t.pulses[p];
      if (!g) {
        H(f, 0);
        return;
      }
      C(f, "style", `stroke-width: ${$(g.still ? d.still : d.start + d.grow * g.phase)}px`), H(f, (g.still ? d.alphaStill : d.alpha * (1 - g.phase)) * g.opacity);
    });
  }
}
class J1 {
  root;
  constructor(t, n, s) {
    this.root = _(t, "g", { class: "rv-st-entry" }, n), _(t, "path", { class: "rv-edge-line", d: s.d }, this.root), _(t, "path", { class: "rv-arrow", d: s.arrow }, this.root), _(t, "circle", { class: "rv-st-entry-dot", cx: s.dot.x, cy: s.dot.y, r: ot.entryDot }, this.root);
  }
  draw(t) {
    H(this.root, t ? t.visible * ve(t) : 0);
  }
}
class Ql {
  constructor(t, n, s, o) {
    this.item = s, this.env = o, this.root = _(t, "g", { class: "rv-st-token" }, n), this.halo = _(t, "path", { class: "rv-token-halo" }, this.root), this.shape = _(t, "path", { class: "rv-token-shape" }, this.root);
    for (let i = 0; i < 2; i++) {
      const r = _(t, "text", { class: "rv-token-text", "text-anchor": "start", y: is(P.packet.size) }, this.root), a = _(t, "tspan", { class: "rv-st-token-item" }, r), l = _(t, "tspan", { class: "rv-st-token-tag" }, r);
      this.texts.push({ text: r, item: a, tag: l, key: "" });
    }
    H(this.root, 0);
  }
  item;
  env;
  root;
  halo;
  shape;
  texts = [];
  at = null;
  cover() {
    const t = this.at;
    if (!t) return null;
    const n = t.width / 2 + _e.halo, s = _e.height / 2 + _e.halo;
    return { rect: { x: t.point.x - n, y: t.point.y - s, width: 2 * n, height: 2 * s }, radius: s };
  }
  write(t, n, s) {
    const o = this.texts[t];
    if (!o) return 0;
    const i = wr(this.item, n, this.env.measure), r = `${this.item ?? ""}\0${n ?? ""}`;
    o.key !== r && (o.key = r, o.item.textContent = this.item ?? "", o.tag.textContent = n === null ? "" : `${this.item !== void 0 ? " " : ""}${n}`);
    const a = i.itemWidth + (this.item !== void 0 && n !== null ? _e.gap : 0) + i.tagWidth;
    return C(o.text, "x", -a / 2), H(o.text, s), i.width;
  }
  place(t, n) {
    if (!t || !n || n.opacity <= 0) {
      this.at = null, H(this.root, 0);
      return;
    }
    const s = n.tag;
    let o;
    if (s.from === s.to || s.p >= 1)
      o = this.write(0, s.to, 1), this.write(1, null, 0);
    else if (s.p <= 0)
      o = this.write(0, s.from, 1), this.write(1, null, 0);
    else {
      const a = this.write(0, s.from, 1 - s.p), l = this.write(1, s.to, s.p);
      o = It(a, l, s.p);
    }
    const i = _e.height, r = this.item === void 0 && s.from === null && s.to === null ? jt(-16 / 2, -16 / 2, _e.dot, _e.dot, _e.dot / 2) : jt(-o / 2, -i / 2, o, i, i / 2);
    C(this.halo, "d", r), C(this.shape, "d", r), C(this.root, "transform", Yt(t.x, t.y)), H(this.root, n.opacity), this.at = { point: t, width: o };
  }
}
class Q1 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.layout = q1(t.model, n.measure), this.element = _(s, "g", { class: "rv-scene rv-states" });
    const o = _(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = _(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), _(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = _(s, "g", { class: "rv-world" }, this.element), this.content = _(s, "g", { class: "rv-content" }, this.world);
    const r = _(s, "g", {}, this.content), a = _(s, "g", {}, this.content), l = _(s, "g", {}, this.content), c = _(s, "g", {}, this.content), h = _(s, "g", {}, this.content);
    for (const u of this.model.transitions) {
      const d = this.layout.lines.get(u);
      d && (this.transitions.set(u, new K1(s, r, c, u, d, n)), this.travels.set(u, new os(d.travel)));
    }
    this.entry = this.layout.entry ? new J1(s, a, this.layout.entry) : null;
    for (const u of this.model.states) {
      const d = this.layout.states.get(u);
      d && this.states.set(u, new Y1(s, l, u, d, this.model.isFinal(u), n, `url(#${i})`));
    }
    this.tokens = [new Ql(s, h, this.model.scene.item, n), new Ql(s, h, this.model.scene.item, n)];
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  states = /* @__PURE__ */ new Map();
  transitions = /* @__PURE__ */ new Map();
  travels = /* @__PURE__ */ new Map();
  entry;
  tokens;
  pattern;
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  fits() {
    return !0;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  rectOf(t) {
    const n = this.layout.states.get(t);
    if (n) return _t(ye([n.rect, n.token]), Jl);
    const s = this.layout.lines.get(t);
    if (!s) return;
    const o = s.samples.map((a) => a.x), i = s.samples.map((a) => a.y), r = { x: Math.min(...o), y: Math.min(...i), width: Math.max(...o) - Math.min(...o), height: Math.max(...i) - Math.min(...i) };
    return _t(ye([r, s.plate.rect]), Jl);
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
    const n = this.layout.states.get(t);
    return n ? n.rect : this.layout.lines.get(t)?.plate.rect;
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [];
    for (const [c, h] of this.states) {
      if (!s.drawn.has(c)) continue;
      o.push(_t(h.geo.rect, 6));
      const u = h.badgeRect(s.objects.get(c)?.badge ?? null, this.env.measure);
      u && o.push(_t(u, 2)), o.push(...h.geo.signs);
    }
    for (const [c, h] of this.transitions)
      s.drawn.has(c) && (i.push(h.geo.samples), (!h.geo.plate.empty || s.moment.route.includes(c)) && o.push(_t(h.geo.plate.rect, 2)));
    const r = s.lasting.at, a = r !== null ? this.layout.states.get(r) : void 0;
    a && o.push(_t(a.token, 3)), this.layout.entry && this.model.scene.start !== void 0 && s.drawn.has(this.model.scene.start) && o.push(this.layout.entry.rect);
    const l = { rects: o, lines: i };
    return this.obstacleCache.set(t, l), l;
  }
  tokenPoint(t) {
    const n = t.at;
    if (n.kind === "rest") {
      const o = this.layout.states.get(n.state);
      return o ? Ms(o) : null;
    }
    const s = this.travels.get(n.transition);
    return s ? s.at(n.fraction).point : null;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [o, i] of this.transitions) {
      const r = t.objects.get(o);
      r && i.draw(r, t.taken.get(o) ?? 0);
    }
    const s = this.model.scene.start;
    this.entry?.draw(s !== void 0 ? t.objects.get(s) : void 0);
    for (const [o, i] of this.states) {
      const r = t.objects.get(o);
      r && i.draw(r, t.busyPhase);
    }
    this.tokens.forEach((o, i) => {
      const r = t.tokens[i] ?? null;
      o.place(r ? this.tokenPoint(r) : null, r);
    });
  }
  covers() {
    const t = [];
    for (const n of this.states.values()) t.push(...n.covers());
    for (const n of this.transitions.values()) t.push(...n.covers());
    for (const n of this.tokens) {
      const s = n.cover();
      s && t.push(s);
    }
    return t;
  }
  shapes(t) {
    return R1(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class tk {
  constructor(t) {
    this.scene = t, this.model = new di(t), this.machine = new Je(this.model.index, t.steps, Iu(this.model)), this.selection = P1(this);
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
  state(t) {
    return this.machine.state(t);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, n, s, o) {
    return t < 0 ? Ul(this.machine, -1, 0, o, !1) : E1(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Ul(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Q1(this, t);
  }
}
function Li(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function ek(e) {
  const t = {
    version: 1,
    template: "states",
    title: e.title,
    direction: e.direction ?? "right",
    states: e.states.map((n) => Li({ ...n })),
    transitions: (e.transitions ?? []).map((n) => Li({ ...n, id: n.id ?? Ah(n.from, n.to) })),
    steps: e.steps.map((n) => Li({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.start !== void 0 && (t.start = e.start), t;
}
const nk = ["right", "down"], sk = Dt({
  id: ie,
  label: Pe,
  sublabel: Zs.optional().describe("Small second line, for example the value stored in the database"),
  final: Xe().optional().describe("true: the life of the thing ends here"),
  hidden: Xe().optional(),
  ...Ae
}), ok = Dt({
  id: ie.optional().describe('Needed only when several transitions share from and to. Otherwise the id is "<from>-><to>"'),
  from: se.describe("Id of the state the transition leaves"),
  to: se.describe("Id of the state the transition enters; may equal from"),
  label: Pe.optional().describe("The event or condition that causes the transition"),
  hidden: Xe().optional(),
  ...Ae
}), ik = {
  direction: ze(nk).optional().describe('The direction in which the life of the thing reads: "right" (default) or "down"'),
  item: Gt().min(1).max(Rt.item.hard).optional().describe("Label of the token, the thing whose life is shown"),
  start: se.optional().describe("Id of the state where a new thing begins, drawn as an entry arrow. It does not place the token"),
  states: Et(sk).min(Rt.states.min).max(Rt.states.hard).describe("The states the thing can be in"),
  transitions: Et(ok).max(Rt.transitions.hard).optional().describe("The transitions between states")
}, rk = {
  at: Gt().nullable().optional().describe("Put the token on this state, or take it off the picture with null"),
  via: Et(se).max(Rt.via.hard).optional().describe('Move the token along these transitions, in order; it stays on the "to" of the last one'),
  tag: Gt().min(1).max(Rt.tag.hard).nullable().optional().describe('Short text drawn in the token after its label, such as "attempt 2"; null removes it')
}, ak = Ds("states", ik, rk), lk = `
.rv-root .rv-st-final { fill: none; stroke: var(--rv-ink); stroke-width: 1.2; }
.rv-root .rv-st-plate-paper { fill: var(--rv-surface); stroke: none; }
.rv-root .rv-st-plate-taken { fill: var(--rv-accent-fill); stroke: none; }
.rv-root .rv-st-on-accent .rv-strike { stroke: var(--rv-on-accent); }
.rv-root .rv-st-entry-dot { fill: var(--rv-ink); }
.rv-root .rv-st-token .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-st-token .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(_e.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-st-token .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(P.packet.size)}px; }
.rv-root .rv-st-token .rv-st-token-item { font-weight: ${String(P.packet.weight)}; }
.rv-root .rv-st-token .rv-st-token-tag { font-weight: ${String(Du.weight)}; }
`, ck = Fs({
  name: "states",
  summary: "The life of one thing, such as an order, a connection, a job or a mode of a screen: the states the code lets it be in and the events that move it from one to another, branches and the ways back included, with a token that travels along the transitions to show where the thing is now. Not for one line of stages that never goes back (pipeline), the calls between parties (sequence), how long each state lasts (timeline), many things waiting at once (buckets), or where a mode of a screen shows on it (layout).",
  example: "states-order-payment.json",
  schema: ak,
  css: lk,
  normalise: ek,
  check: $1,
  size: (e) => p1(e),
  engine: (e) => new tk(e)
}), mt = {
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
  titleLinePx: ut.height / 60,
  tie: 0.01
}, yn = 13, xr = 16 / 9, tc = [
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
function hk(e) {
  let t = 0, n = tc.length - 1;
  for (; t <= n; ) {
    const s = t + n >> 1, o = tc[s];
    if (e < o[0]) n = s - 1;
    else if (e > o[1]) t = s + 1;
    else return !0;
  }
  return !1;
}
const uk = /^[\p{Lu}\p{Nd}]$/u;
function Wu(e, t) {
  let n = 0;
  for (const s of e)
    hk(s.codePointAt(0) ?? 0) ? n += mt.wide : t === "mono" ? n += mt.mono : t === "semibold" ? n += uk.test(s) ? mt.semiboldTall : mt.semibold : n += mt.ui;
  return n;
}
function un(e) {
  return e === null ? "null" : typeof e == "number" ? Oh(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function $o(e) {
  return Wu(un(e), "mono");
}
function Ne(e, t, n) {
  const s = [];
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.[n];
    typeof i == "string" && s.push(i);
  }
  return s;
}
function uo(e, t) {
  return Math.max(0, ...e.map((n) => Wu(n, t)));
}
function dk(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function Gu(e, t, n) {
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = e[c];
      a += u.width + (h > 0 ? n : 0), l = Math.max(l, u.height);
    }), s = Math.max(s, a), o += l + (r > 0 ? n : 0);
  }), { width: s, height: o };
}
function fk(e, t, n) {
  const s = Math.sqrt(ut.width * ut.height * t), o = s / t;
  return Math.min((s - 2 * ut.pad) / Math.max(1e-6, e.width), (o - 2 * ut.pad - n * mt.titleLinePx) / Math.max(1e-6, e.height), yn * ut.maxScale);
}
function Hu(e, t, n) {
  let s = null;
  for (const o of dk(e.length)) {
    const i = fk(Gu(e, o, mt.gap), t, n);
    (!s || i > s.px * (1 + mt.tie)) && (s = { lines: o, px: i });
  }
  return s?.lines ?? [[0]];
}
function Vu(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const l of e.tables.values()) {
    const c = /* @__PURE__ */ new Map(), h = (m, b) => c.set(m, Math.max(c.get(m) ?? 0, b));
    for (const m of t) {
      for (const [b, v] of m.tables.get(l.id)?.values ?? []) {
        const x = e.get(b)?.column;
        x != null && h(x, $o(v));
      }
      for (const b of m.changes) {
        if (b.kind !== "update" || b.table !== l.id || !b.previous) continue;
        const v = e.get(b.target)?.column;
        v != null && h(v, $o(b.previous.value) + $o(b.value) + mt.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const m of l.columns) {
      const b = [...m.sublabel !== null ? [m.sublabel] : [], ...Ne(e, m.global, "sublabel")];
      b.length > 0 && (u = !0);
      const v = uo([m.label, ...Ne(e, m.global, "label")], "semibold");
      d.set(m.id, mt.pad + Math.max(v + mt.glyph, uo(b, "mono"), c.get(m.id) ?? 0));
    }
    const f = Ne(e, l.id, "badge"), p = uo([l.def.label, ...Ne(e, l.id, "label")], "semibold") + mt.glyph + (f.length > 0 ? uo(f, "ui") + mt.pad : 0), g = mt.bar + [...d.values()].reduce((m, b) => m + b, 0);
    n.set(l.id, {
      id: l.id,
      width: mt.tablePad + Math.max(p, g),
      height: mt.title + mt.header + (u ? mt.sub : 0) + mt.row * l.rows.length + mt.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = e.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((l) => [...l].length)) <= mt.titleChars ? mt.titleShort : mt.titleLong, i = [...n.values()], r = Hu(i, xr, o), a = Gu(i, r, mt.gap);
  return { tables: n, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + mt.pictureX, pictureHeight: a.height + mt.pictureY + o };
}
const pk = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function kr(e, t) {
  return `${e}.${t}`;
}
function Mo(e, t) {
  return `${e}#${t}`;
}
function wn(e, t, n) {
  return `${e}#${t}.${n}`;
}
class ea {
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
            this.index.add(this.object(wn(n.id, i.id, r.id), "cell", ["tables", s, "rows"], { table: n.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new Gs(pk);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, n, s) {
    const o = { id: n.id, global: kr(t.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    t.columns.push(o), t.columnById.set(n.id, o);
  }
  addRow(t, n, s) {
    const o = { id: n.id, global: Mo(t.id, n.id), insertedAt: s, cells: n.cells, def: n };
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
const gk = ["insert", "update", "delete", "addColumn", "removeColumn"];
function mk(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function Uu(e) {
  const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of e.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), i = s.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const l of i) {
        const c = wn(s.id, a.id, l.id);
        n.add(c), Object.prototype.hasOwnProperty.call(a.cells, l.id) && r.set(c, a.cells[l.id]);
      }
    }
    t.set(s.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: n, changes: [] };
}
const bk = { error: () => {
}, warn: () => {
} };
function ec(e, t) {
  const n = e.lastIndexOf(t);
  return n > 0 ? e.slice(n + 1) : null;
}
class yk {
  constructor(t, n, s, o, i = bk) {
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
    const s = ["apply", n], o = gk.filter((l) => t[l] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${Mt(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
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
    o ? this.report.error(n, `${E(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${Mt(i)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${E(t)}.`, fe(t, i) ?? `Tables of this scene: ${Mt(i)}.`);
  }
  rowsList(t, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${E(t.id)} here: ${Mt(s)}.` : `${E(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, n, s, o, i) {
    if (!t.rowById.has(s)) {
      const r = ec(s, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${E(s)} is not a row id of ${E(t.id)}.`, `Write the row's own id, ${E(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${E(s)} in ${E(t.id)}.`, fe(s, n.rows) ?? this.rowsList(t, n)), null);
    }
    if (!n.rows.includes(s)) {
      const r = t.rowById.get(s)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${E(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${E(s)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(t, n, s, o, i) {
    if (!t.columnById.has(s)) {
      const a = ec(s, ".");
      return a !== null && t.columnById.has(a) && s.startsWith(`${t.id}.`) ? (this.report.error(o, `${E(s)} is not a column id of ${E(t.id)}.`, `Write the column's own id, ${E(a)}.`), null) : (this.report.error(o, `No column ${E(s)} in ${E(t.id)}.`, fe(s, n.columns) ?? `Columns of ${E(t.id)} here: ${Mt(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = t.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${E(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${E(s)} does not exist yet: steps[${String(a)}] adds it.`, i === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const r = n.removed.get(s);
    return r !== void 0 ? (i === "value" ? this.report.error(o, `The column ${E(s)} was removed at steps[${String(r)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, r === this.step ? `The column ${E(s)} is already removed in this step.` : `The column ${E(s)} was already removed at steps[${String(r)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(t, n, s) {
    const o = n.insert, i = this.table(t.id), r = ["apply", s, "insert"];
    if (i.rows.includes(o.id)) {
      const h = i.deleted.get(o.id), u = vk(o.id, t.rows.map((d) => d.id));
      this.report.error([...r, "id"], `The row ${E(o.id)} already exists in ${E(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${E(u)}.`);
      return;
    }
    const a = [];
    let l = !0;
    for (const [h, u] of Object.entries(o.cells)) {
      const d = this.resolveColumn(t, i, h, [...r, "cells", h], "value");
      d === null ? l = !1 : a.push([d, u]);
    }
    if (!l) return;
    const c = Mo(t.id, o.id);
    i.rows.push(o.id), this.add(c);
    for (const h of i.columns) this.add(wn(t.id, o.id, h));
    for (const [h, u] of a) i.values.set(wn(t.id, o.id, h), u);
    this.inserted.set(c, s), this.mark(c, "added"), this.push({ kind: "insert", table: t.id, target: c, entry: s });
  }
  update(t, n, s) {
    const o = this.table(t.id), i = ["apply", s], r = this.resolveRow(t, o, n.update, [...i, "update"], "update");
    if (r === null) return;
    const a = Mo(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      l === this.step ? this.report.error([...i, "update"], `The row ${E(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${E(r)} was deleted at steps[${String(l)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...i, "update"], `The row ${E(r)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...i, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${E(t.id)} here: ${Mt(o.columns)}.`);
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
      const p = wn(t.id, r, f), g = this.updatedCells.get(p);
      if (g !== void 0) {
        this.report.error([...i, "cells", d], `The cell ${E(p)} is already updated by apply[${String(g)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, n.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, s);
        const g = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && mk(g, p)) {
          this.report.warn([...i, "cells", d], `The update gives ${E(f)} the value it already has, so it changes nothing.`, `Leave ${E(d)} out of "cells".`);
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
    const a = Mo(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      this.report.error(i, l === this.step ? `The row ${E(r)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${E(r)} was already deleted at steps[${String(l)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const c = this.updatedRows.get(a);
    if (c !== void 0) {
      this.report.error(i, `The row ${E(r)} is updated in this step, by apply[${String(c)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(r, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: t.id, target: a, entry: s });
  }
  addColumn(t, n, s) {
    const o = n.addColumn, i = this.table(t.id), r = ["apply", s, "addColumn"];
    if (i.columns.includes(o.id)) {
      this.report.error([...r, "id"], `The column ${E(o.id)} already exists in ${E(t.id)}${i.removed.has(o.id) ? `: it was removed at steps[${String(i.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = kr(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const l = n.fill !== void 0;
    for (const c of i.rows) {
      const h = wn(t.id, c, o.id);
      this.add(h), l && i.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: s });
  }
  removeColumn(t, n, s) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, n, ["apply", s, "removeColumn"], "remove");
    if (i === null) return;
    const r = kr(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: s });
  }
}
function vk(e, t) {
  const n = /^(.*?)(\d+)$/.exec(e), s = n ? n[1] : `${e}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; t.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function na(e, t, n, s, o, i) {
  return !n || n.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new yk(e, t, s, o, i).run(n);
}
const wt = {
  title: P.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(wt.title.size, wt.column.size, wt.value.size);
const Ve = yn, q = {
  title: mt.title * Ve,
  header: mt.header * Ve,
  sub: mt.sub * Ve,
  row: mt.row * Ve,
  bottom: mt.bottom * Ve,
  gutter: (mt.pad + mt.bar) * Ve,
  right: mt.pad * Ve,
  padX: mt.pad / 2 * Ve,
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
  gapX: mt.gap * Ve,
  gapY: mt.gap * Ve
}, nc = 1.25;
function sc(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / xr) / Math.log(nc));
  return xr * nc ** Math.max(-8, Math.min(8, t));
}
function Ko(e) {
  return e === null ? wt.nullValue : wt.value;
}
function Jo(e, t) {
  const n = un(e);
  return n === "" ? 0 : t.width(n, Ko(e));
}
function Ts(e, t) {
  return Math.max(Jo(e, t), $o(e) * yn);
}
function wk(e) {
  const t = [Uu(e)];
  return e.scene.steps.forEach((n, s) => t.push(na(e, t[t.length - 1], n.apply, s, null))), t;
}
function Bu(e, t) {
  return e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function xk(e, t, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || Bu(e, n.global) ? !0 : t.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function* kk(e, t) {
  const n = (s) => [un(s), Ko(s)];
  for (const s of e.tables.values()) {
    for (const o of t) {
      for (const [, i] of o.tables.get(s.id)?.values ?? []) yield n(i);
      for (const i of o.changes)
        i.kind !== "update" || i.table !== s.id || !i.previous || (yield n(i.previous.value), yield n(i.value));
    }
    for (const o of s.columns) {
      for (const i of [o.label, ...Ne(e, o.global, "label")]) yield [i, wt.column];
      for (const i of [...o.sublabel !== null ? [o.sublabel] : [], ...Ne(e, o.global, "sublabel")]) yield [i, wt.sub];
    }
    for (const o of [s.def.label, ...Ne(e, s.id, "label")]) yield [o, wt.title];
  }
}
function $k(e, t, n, s) {
  Hs(n, kk(e, t));
  const o = [];
  for (const i of e.tables.values()) {
    const r = s.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), l = (A, T) => a.set(A, Math.max(a.get(A) ?? 0, T));
    for (const A of t) {
      for (const [T, R] of A.tables.get(i.id)?.values ?? []) {
        const j = e.get(T)?.column;
        j != null && l(j, Ts(R, n) + 2 * q.minPad);
      }
      for (const T of A.changes) {
        if (T.kind !== "update" || T.table !== i.id || !T.previous) continue;
        const R = e.get(T.target)?.column;
        if (R == null) continue;
        const j = Ts(T.previous.value, n), W = Ts(T.value, n);
        l(R, j + (j > 0 && W > 0 ? q.oldGap : 0) + W + 2 * q.minPad);
      }
    }
    const c = [], h = /* @__PURE__ */ new Map();
    let u = q.gutter;
    for (const A of i.columns) {
      const T = xk(e, t, A);
      for (const I of [A.label, ...Ne(e, A.global, "label")]) l(A.id, q.padX + n.width(I, wt.column) + (T ? q.markGap + q.markSize : 0) + q.labelEnd);
      for (const I of [...A.sublabel !== null ? [A.sublabel] : [], ...Ne(e, A.global, "sublabel")]) l(A.id, n.width(I, wt.sub) + 2 * q.minPad);
      const R = (r.columns.get(A.id) ?? 0) * yn, j = Math.max(q.barMin, a.get(A.id) ?? 0);
      j > R + 0.01 && h.set(A.id, j - R);
      const W = Math.max(R, j);
      c.push({ id: A.id, global: A.global, x: u, width: W, align: A.align }), u += W;
    }
    const d = [i.def.label, ...Ne(e, i.id, "label")], f = Ne(e, i.id, "badge"), p = Math.max(0, ...d.map((A) => n.width(A, wt.title))), g = i.def.change !== void 0 || Bu(e, i.id), m = Math.max(0, ...f.map((A) => Me(A, n))), b = q.titlePadX + p + (g ? q.markGap + q.markSize : 0) + (m > 0 ? q.badgeGap + m : 0) + q.titleRight, v = (mt.tablePad + r.title) * yn, x = Math.max(r.width * yn, u + q.right, b), y = q.title + (q.header - wt.column.line) / 2, w = y + wt.column.line, M = q.title + q.header + (r.sub ? q.sub : 0), O = i.rows.map((A, T) => ({ id: A.id, global: A.global, y: M + T * q.row })), S = M + O.length * q.row + q.bottom;
    o.push({
      id: i.id,
      width: x,
      height: S,
      box: { id: i.id, width: x, height: S, titleNeed: b, sub: r.sub, marked: g, labelY: y, subY: w, rowsTop: M, columns: c, rows: O, estimate: { width: r.width * yn, height: r.height * yn }, over: { columns: h, title: Math.max(0, b - v) } }
    });
  }
  return o;
}
function Mk(e, t) {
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
class Sk {
  constructor(t, n, s) {
    this.model = t, this.estimate = Vu(t, n), this.sized = $k(t, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const n = Hu([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(t) {
    const { lines: n, key: s } = this.choose(t), o = Mk(this.sized, n), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const l = o.rects[a];
      i.set(r.id, { ...r.box, x: l.x, y: l.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const bs = /* @__PURE__ */ new Map(), _k = 64;
function Ek(e) {
  const t = JSON.stringify(e), n = bs.get(t);
  if (n) return n;
  const s = zk(e);
  if (bs.size >= _k) {
    const o = bs.keys().next().value;
    o !== void 0 && bs.delete(o);
  }
  return bs.set(t, s), s;
}
function Ok(e) {
  const t = /* @__PURE__ */ new Set(), n = (s) => t.add(un(s));
  for (const s of e.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of e.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...t].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function Tk(e) {
  const t = new ea(e);
  return Vu(t, wk(t));
}
function zk(e) {
  const t = Tk(e), n = Ok(e), s = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${Mt(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const Ln = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, Ak = ["left", "right"], qu = ci([Gt().meta({ maxLength: Y.valueText.hard }), Fr(), Xe(), Rb()]), sa = Co(Gt().min(1), qu).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), Xu = ze(Ak).optional().describe("left (default) or right, for numbers"), Yu = Zs.optional().describe("Type or constraint as the code declares it, drawn under the header"), Pk = Dt({
  id: ie,
  label: Pe.describe("The real column name"),
  sublabel: Yu,
  align: Xu,
  ...Ae
}), Rk = Dt({
  id: ie,
  cells: sa,
  ...Ae
}), Ck = Dt({
  id: ie,
  label: Pe.describe("The real table name"),
  hidden: Xe().optional(),
  columns: Et(Pk).max(Ln.columns.hard).meta({ minItems: 1 }),
  rows: Et(Rk).max(Ln.rows.hard),
  ...Ae
}), Ku = As().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), Ju = {
  note: Ae.note,
  ref: Et(Sh).max(Y.refEntries.hard).optional(),
  data: _h.optional()
}, Ik = Dt({
  id: ie,
  cells: sa,
  ...Ju,
  change: Ku
}), jk = Dt({
  id: ie,
  label: Pe.describe("The real column name"),
  sublabel: Yu,
  align: Xu,
  ...Ju,
  change: Ku
}), Lk = Dt({
  table: se.describe("Id of the table this entry changes"),
  insert: Ik.optional().describe("A new row, appended after the last row and marked as added"),
  update: Gt().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: sa.optional().describe('With "update": the new values by column id'),
  delete: Gt().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: jk.optional().describe("A new column, appended after the last column and marked as added"),
  fill: qu.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Gt().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), Nk = {
  tables: Et(Ck).min(1).max(Ln.tables.hard)
}, Zk = {
  apply: Et(Lk).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, Dk = Ds("table", Nk, Zk);
function oc(e, t, n) {
  const s = e.get(t)?.type;
  return s === void 0 || s === "table" || n.exists.has(t);
}
function Qu(e, t) {
  const n = e.get(t), s = e.createdAt(t);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = e.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function Fk(e, t) {
  let n;
  for (const s of t.changes) s.target === e && (n = `${s.kind}:${e}`);
  return n;
}
function ic(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (i, r) => n.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (s.type === "row") return o("insert", t);
  if (s.type === "column") return o("addColumn", t);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function td(e) {
  return {
    initial: () => Uu(e),
    lasting: (t, n, s, o) => na(e, t, n.apply, o, s),
    moment: (t, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (t, n) => oc(e, t, n),
    gateReason: (t, n) => oc(e, t, n.lasting) ? void 0 : Qu(e, t),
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
      timing: { at: "t0", duration: At.main }
    })),
    carries: (t, n, s) => n === "mark" ? Fk(t, s.cur.lasting) : void 0
  };
}
function oa(e, t, n, s) {
  const o = un(n), i = typeof n == "string" ? "" : " as text";
  o.length > Y.valueText.hard ? e.error(t, `The value ${s} is ${String(o.length)} characters long${i}; the limit is ${String(Y.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > Y.valueText.recommended && e.warn(t, `The value ${s} is ${String(o.length)} characters long${i}; up to ${String(Y.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function rc(e, t, n) {
  for (const [s, o] of Object.entries(n)) oa(e, [...t, s], o, `in ${E(s)}`);
}
function ac(e, t, n, s, o, i) {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, i);
}
function Wk(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The table id ${E(s.id)} is already used at ${Be(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of e.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${E(s.id)} is already used in this table at ${Be(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of e.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${E(s.id)} is already used in this table at ${Be(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > Ln.tables.recommended && n.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(Ln.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((s, o) => {
    const i = ["tables", o];
    ke(n, i, s), s.columns.forEach((c, h) => ke(n, [...i, "columns", h], c));
    const r = e.tables.get(s.id), a = r?.index === o ? r : void 0, l = s.columns.map((c) => c.id);
    s.rows.forEach((c, h) => {
      const u = [...i, "rows", h];
      ke(n, u, c);
      for (const [d, f] of Object.entries(c.cells)) {
        const p = [...u, "cells", d];
        if (oa(n, p, f, `in ${E(d)}`), l.includes(d)) continue;
        const g = a?.columnById.get(d);
        g && g.addedAt >= 0 ? n.error(p, `The column ${E(d)} is added only at steps[${String(g.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${E(d)} in ${E(s.id)}.`, fe(d, l) ?? `Columns of ${E(s.id)}: ${Mt(l)}.`);
      }
    }), a && Gk(n, i, a);
  });
}
function Gk(e, t, n) {
  const s = n.rows.some((i) => i.insertedAt >= 0), o = n.columns.some((i) => i.addedAt >= 0);
  ac(e, [...t, "rows"], n.rows.length, Ln.rows, `rows in ${E(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), ac(e, [...t, "columns"], n.columns.length, Ln.columns, `columns in ${E(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function Hk(e, t) {
  return {
    error: (n, s, o) => e.error([...t, ...n], s, o),
    warn: (n, s, o) => e.warn([...t, ...n], s, o)
  };
}
function Vk(e, t, n, s, o, i) {
  const r = ["steps", n];
  na(e, s.lasting, t.apply, n, null, Hk(i, r)), (t.apply ?? []).forEach((a, l) => {
    const c = [...r, "apply", l];
    a.insert && (ke(i, [...c, "insert"], a.insert), rc(i, [...c, "insert", "cells"], a.insert.cells)), a.addColumn && ke(i, [...c, "addColumn"], a.addColumn), a.cells && rc(i, [...c, "cells"], a.cells), a.fill !== void 0 && oa(i, [...c, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const l of Object.keys(t[a] ?? {})) {
      const c = e.get(l);
      if (!c || c.type === "table" || o.lasting.exists.has(l)) continue;
      const h = e.createdAt(l);
      i.error([...r, a, l], `${E(l)} does not exist at this step: ${Qu(e, l)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, l] of Object.entries(t.mark ?? {})) {
    const c = e.get(a);
    if (!c || l === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(c.table);
    c.type === "row" && c.row !== null && h?.deleted.has(c.row) && i.error([...r, "mark", a], `${E(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), c.type === "column" && c.column !== null && h?.removed.has(c.column) && i.error([...r, "mark", a], `${E(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function Uk(e, t) {
  e.tables.forEach((n, s) => {
    n.columns.length === 0 && t.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", s, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", s, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function Bk(e, t, n) {
  const s = n.sink;
  Uk(e, s);
  const o = new ea(t);
  if (Wk(o, t, s), zt(s, ["title"], t.title, Y.sceneTitle, "The title"), zt(s, ["summary"], t.summary, Y.summary, "The summary"), Ws(s, t.steps.length, n.inDeck), s.errors.length > 0) return;
  const i = new Je(o.index, t.steps, td(o)), r = i.refs(s);
  t.steps.forEach((a, l) => {
    r.checkCommon(l, a), Vk(o, a, l, i.state(l - 1), i.state(l), s);
  });
}
function Qo(e, t) {
  const n = e.lasting.tables.get(t.table)?.values;
  return n?.has(t.id) ? n.get(t.id) : void 0;
}
function ti(e, t) {
  const n = e.lasting.tables.get(t.table);
  return t.row !== null && n?.deleted.has(t.row) === !0 || t.column !== null && n?.removed.has(t.column) === !0;
}
function ei(e, t) {
  if (ti(e, t)) return "removed";
  const n = e.objects.get(t.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = t.containers;
  return e.objects.get(s ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function So(e) {
  return e === "removed" ? 1 : 0;
}
function qk(e, t, n, s, o, i) {
  if (!t) return 0;
  if (e) return 1;
  const r = Kt(n === void 0 ? void 0 : s.byId.get(n), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : $e(r);
}
function Xk(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = (g) => Kt(g === void 0 ? void 0 : o.byId.get(g), r), h = t.objectFrames(n, r, o, i, (g) => c(ic(e, g, l.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = ln(r, i);
  for (const g of e.index.objects.values()) {
    if (g.type === "row" || g.type === "column") {
      const j = a.lasting.exists.has(g.id), W = l.lasting.exists.has(g.id);
      (g.type === "row" ? u : d).set(g.id, qk(j, W, ic(e, g.id, l.lasting), o, r, i));
      continue;
    }
    if (g.type !== "cell" || !l.lasting.exists.has(g.id)) continue;
    const m = Qo(l, g), b = l.moment.updates.get(g.id), v = [];
    let x = 1;
    if (b) {
      const j = c(`update:${g.id}`);
      if (b.previous) {
        const W = pt(2 * j), I = pt(2 * j - 1);
        x = I, i === "reduced" ? (W < 1 && v.push({ value: b.previous.value, beside: m, place: 0, opacity: 1 - W, struck: 0, leaving: !1 }), I > 0 && v.push({ value: b.previous.value, beside: m, place: 1, opacity: I, struck: 1, leaving: !1 })) : v.push({ value: b.previous.value, beside: m, place: $e(W), opacity: 1, struck: W, leaving: !1 });
      } else
        x = j;
    }
    const y = a.moment.updates.get(g.id);
    y?.previous && p > 0 && v.unshift({ value: y.previous.value, beside: Qo(a, g), place: 1, opacity: p, struck: 1, leaving: !0 });
    const w = h.get(g.id), M = ti(a, g), O = ti(l, g), S = ei(a, g), A = ei(l, g);
    let T = 1;
    if (M !== O) {
      const [j, W] = g.containers;
      T = c(l.lasting.changes.some((I) => I.kind === "delete" && I.target === j) ? `delete:${j ?? ""}` : `removeColumn:${W ?? ""}`);
    } else if (S !== A) {
      const j = h.get(g.id)?.mark, W = h.get(g.containers[0] ?? "")?.mark, I = h.get(g.containers[1] ?? "")?.mark;
      T = j && j.from !== j.to ? j.p : W && W.from !== W.to ? W.p : I && I.from !== I.to ? I.p : 1;
    }
    const R = It(M ? 1 : 0, O ? 1 : 0, M !== O ? T : 1);
    f.set(g.id, {
      id: g.id,
      value: m,
      valueIn: x,
      olds: v,
      struck: S === A ? So(A) : It(So(S), So(A), T),
      own: w?.mark ?? be(null, null, 1),
      ownShare: 1 - R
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
function lc(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = i ? ln(s, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of e.index.objects.values()) {
    const f = r.lasting.exists.has(d.id);
    if (d.type === "row" ? c.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(d.id), g = r.objects.get(d.id)?.mark ?? null, m = ti(r, d);
    u.set(d.id, {
      id: d.id,
      value: Qo(r, d),
      valueIn: 1,
      olds: p?.previous && l > 0 ? [{ value: p.previous.value, beside: Qo(r, d), place: 1, opacity: l, struck: 1, leaving: !0 }] : [],
      struck: So(ei(r, d)),
      own: be(g, g, 1),
      ownShare: m ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: c, columns: h, cells: u };
}
function ed(e, t) {
  return e.rows.filter((n) => t.lasting.exists.has(n.global));
}
function nd(e, t) {
  return e.columns.filter((n) => t.lasting.exists.has(n.global));
}
function Yk(e, t, n) {
  return ed(e, t).findIndex((s) => s.id === n) + 1;
}
function Kk(e, t, n) {
  const s = e.get(t);
  if (!s) return t;
  const o = n.objects.get(t)?.label ?? null;
  if (s.type === "table" || s.type === "column") return o ?? t;
  const i = e.tables.get(s.table), r = n.objects.get(s.table)?.label ?? s.table;
  if (!i || s.row === null) return t;
  const a = `${r} row ${String(Yk(i, n, s.row))}`;
  if (s.type === "row") return a;
  const l = n.objects.get(`${s.table}.${s.column ?? ""}`)?.label ?? s.column ?? "";
  return `${a}, ${l}`;
}
function ia(e, t) {
  const n = e.tables.get(t.table), s = t.type === "table" ? n?.def : t.type === "column" ? n?.columnById.get(t.column ?? "")?.def : t.type === "row" ? n?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function sd(e, t, n) {
  const s = e.lasting.tables.get(t)?.values;
  return s?.has(n) ? { value: s.get(n) } : null;
}
function Jk(e, t, n, s) {
  const o = e.tables.get(t.id);
  if (!o) return;
  const i = nd(o, s), r = ed(o, s), a = s.lasting.tables.get(o.id), l = [
    ...i.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) })),
    ...r.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) }))
  ], c = [`It has ${zn(i.length, "column")} and ${zn(r.length, "row")} at this step.`];
  i.length > 0 && c.push(`Columns: ${i.map((d) => n.label(d.global)).join(", ")}.`);
  const h = r.filter((d) => a?.deleted.has(d.id)).length, u = i.filter((d) => a?.removed.has(d.id)).length;
  return h > 0 && c.push(`${zn(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), u > 0 && c.push(`${zn(u, "column")} of them ${u === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...ia(e, t), told: ["contains"], relations: l, sentences: c };
}
function Qk(e, t, n) {
  const s = t.table;
  return {
    type: "column",
    noun: "Column",
    ...ia(e, t),
    where: [`in table ${E(n.label(s))}`],
    told: ["column-of"],
    relations: n.drawn.has(s) ? [{ role: "column-of", id: s, label: n.label(s) }] : []
  };
}
function t$(e, t, n, s) {
  const o = e.tables.get(t.table);
  if (!o || t.row === null) return;
  const i = {}, r = [];
  for (const l of nd(o, s)) {
    const c = sd(s, o.id, wn(o.id, t.row, l.id));
    c && (i[l.id] = c.value, r.push(`${n.label(l.global)} = ${un(c.value)}`));
  }
  const a = r.length > 0 ? [`Cells: ${r.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...ia(e, t),
    extra: { cells: i },
    where: [`in table ${E(n.label(t.table))}`],
    told: ["row-of"],
    relations: n.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: n.label(t.table) }] : [],
    sentences: a
  };
}
function e$(e, t, n) {
  const [s, o] = e.containers;
  if (s === void 0 || o === void 0) return;
  const i = sd(n, e.table, e.id), r = n.moment.updates.get(e.id), a = {};
  i && (a.value = i.value);
  const l = [i ? `Value: ${un(i.value)}.` : "It is empty: the row has no value in this column."];
  r?.previous ? (a.previous = r.previous.value, l.push(`Updated at this step from ${un(r.previous.value)}; the old value is drawn struck through next to the new one.`)) : r && l.push("It got its first value at this step.");
  const c = [];
  return t.drawn.has(s) && c.push({ role: "cell-of", id: s, label: t.label(s) }), t.drawn.has(o) && c.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${E(t.label(s))} and column ${E(t.label(o))} of table ${E(t.label(e.table))}`],
    told: ["cell-of"],
    mark: ei(n, e),
    relations: c,
    sentences: l
  };
}
function n$(e, t) {
  const n = [];
  for (const s of e.tables.values())
    if (t.has(s.id)) {
      n.push(s.id);
      for (const o of s.columns) t.has(o.global) && n.push(o.global);
      for (const o of s.rows) t.has(o.global) && n.push(o.global);
    }
  return n;
}
function s$(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => n$(t, n),
    label: (n, s) => Kk(t, n, s),
    facts: (n, s) => {
      const o = t.get(n), i = s.state;
      switch (o?.type) {
        case "table":
          return Jk(t, o, s, i);
        case "column":
          return Qk(t, o, s);
        case "row":
          return t$(t, o, s, i);
        case "cell":
          return e$(o, s, i);
        default:
          return;
      }
    }
  };
}
const bn = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, o$ = 6, Ni = xt.textAnchorRoom, fo = 8;
function fi(e, t) {
  return new pe(e, t, De, (n, s) => ({ element: Ye(n, s), dots: [] }));
}
function ni(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function pi(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class cc {
  constructor(t, n, s) {
    this.env = s, this.root = _(t, "g", {}, n), this.text = _(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = _(t, "line", { class: "rv-strike" }, this.root);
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
      H(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = un(t), this.text.textContent = this.shown, C(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Ko(t))), C(this.text, "x", n), C(this.text, "y", s + is(Ko(t).size)), C(this.text, "text-anchor", o), C(this.text, "style", t === null || ni(r) === null ? null : `fill: ${ni(r) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    C(this.strike, "x1", a - 1), C(this.strike, "x2", a + this.width + 1), C(this.strike, "y1", s + 0.5), C(this.strike, "y2", s + 0.5), H(this.strike, this.width > 0 ? r : 0), H(this.root, i);
  }
}
class i$ {
  constructor(t, n, s, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = _(t, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = _(t, "g", {}, s), this.rings = new Qe(t, this.ringRoot);
    const l = _t(i, -2), c = jt(l.x, l.y, l.width, l.height, bn.radius);
    this.outlines = [0, 1].map(() => ({ el: _(t, "path", { class: "rv-table-cellmark", d: c }, this.root), mark: void 0 })), this.oldLayer = _(t, "g", {}, this.root), this.value = new cc(t, this.root, a), this.glyph = fi(t, this.root);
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
    const s = t && n ? t.visible * ve(t) : 0;
    if (this.shown = s, H(this.root, s), H(this.ringRoot, s), !t || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(n.value, r, i, o, n.valueIn, n.struck);
    const a = (d) => d === void 0 ? 0 : Ts(d, this.env.measure), l = (d, f) => o === "end" ? [d - f, d] : [d, d + f], c = n.olds.map((d) => ({ piece: d, at: It(r, this.sideX(a(d.beside)), d.place), width: Jo(d.value, this.env.measure) })), h = [
      { extent: l(r, n.value === void 0 ? 0 : Jo(n.value, this.env.measure)), opacity: n.valueIn },
      ...c.filter((d) => !d.piece.leaving).map((d) => ({ extent: l(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < c.length; ) this.olds.push(new cc(this.doc, this.oldLayer, this.env));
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
          const v = Math.max(m[0] - b.extent[1], b.extent[0] - m[1], 0);
          g *= Math.max(0, 1 - bn.giveWay * b.opacity * (1 - Math.min(1, v / q.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, i, o, g, Math.max(p.piece.struck, n.struck));
    }), Ct(n.own).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", pi("rv-table-cellmark", d))), H(g.el, d === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + bn.inset, y: this.rect.y + this.rect.height - bn.inset, scale: bn.glyphScale }, 0), H(this.glyph.group, n.ownShare);
    const u = _t(this.rect, -2);
    this.rings.draw(t.pulses, (d) => ({ d: jt(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, bn.radius + d) }));
  }
}
class r$ {
  constructor(t, n, s, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = _(t, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = _(t, "g", {}, s), this.rings = new Qe(t, this.ringRoot);
    const a = i.x + q.gutter / 2, l = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: _(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: l + 1, y2: l + q.row - 1 }, this.root), mark: void 0 })), this.glyph = fi(t, this.root);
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
    const s = t ? t.visible * ve(t) : 0;
    if (this.shown = s, H(this.root, s), H(this.ringRoot, s), !t || s <= 0) return;
    Ct(t.mark).forEach(([i, r], a) => {
      const l = this.bars[a];
      l && (l.mark !== i && (l.mark = i, C(l.el, "class", pi("rv-table-bar", i))), H(l.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + q.gutter / 2, y: this.table.y + this.box.y + q.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(t.pulses, (i) => ({ d: jt(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class a$ {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = _(t, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = _(t, "g", {}, s), this.rings = new Qe(t, this.ringRoot);
    const l = i.y + q.title + q.barTop, c = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: _(t, "line", { class: "rv-table-bar", x1: c, x2: h, y1: l, y2: l }, this.root), mark: void 0 })), this.glyph = fi(t, this.root), this.labels = [0, 1].map(() => new te(t, this.root, "rv-table-col", wt.column, a.measure)), this.subs = [0, 1].map(() => new te(t, this.root, "rv-table-sub rv-mono", wt.sub, a.measure));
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
    const s = t ? t.visible * ve(t) : 0;
    if (this.shown = s, H(this.root, s), H(this.ringRoot, s), !t || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", i = Qt(t.mark, "removed");
    Ct(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: wt.column.line }), h.opacity(l), h.strike(i), h.fill(ni(i)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), Ct(t.sublabel).forEach(([a, l], c) => {
      const h = this.subs[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: wt.sub.line }), h.opacity(l), c === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), Ct(t.mark).forEach(([a, l], c) => {
      const h = this.bars[c];
      h && (h.mark !== a && (h.mark = a, C(h.el, "class", pi("rv-table-bar", a))), H(h.el, a === null ? 0 : l));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: q.markScale }, 0);
    const r = this.rect(n);
    this.rings.draw(t.pulses, (a) => ({ d: jt(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class l$ {
  constructor(t, n, s, o, i) {
    this.id = s, this.box = o, this.back = _(t, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Qe(t, _(t, "g", {}, this.back)), this.fill = _(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = _(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = _(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = _(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => _(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = _(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: _(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new te(t, this.front, "rv-table-title", wt.title, i.measure)), this.glyph = fi(t, this.front), this.badge = new Zn(t, this.front, i);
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
    const i = t ? t.visible * ve(t) : 0;
    if (this.shown = i, H(this.back, i), H(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, l = q.radius, c = jt(r, a, n, s, l);
    C(this.fill, "d", c);
    const h = q.title;
    C(this.titleBar, "d", `M${$(r + l)} ${$(a)}H${$(r + n - l)}A${l} ${l} 0 0 1 ${$(r + n)} ${$(a + l)}V${$(a + h)}H${$(r)}V${$(a + l)}A${l} ${l} 0 0 1 ${$(r + l)} ${$(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      C(d, "x1", r), C(d, "x2", r + n), C(d, "y1", f), C(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (C(d, "x1", r + 1), C(d, "x2", r + n - 1), C(d, "y1", a + p.y), C(d, "y2", a + p.y), H(d, o[f + 1] ?? 0));
    }), Ct(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", pi("rv-outline", d))), C(g.el, "d", c), H(g.el, f));
    });
    const u = Qt(t.mark, "removed");
    Ct(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: r + q.titlePadX, y: a + (h - wt.title.line) / 2, anchor: "start", width: 1e5, line: wt.title.line }), g.opacity(f), g.strike(u), g.fill(ni(u)), p === 1 && (this.titleWidth = Math.max(0, ...g.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + q.titlePadX + this.titleWidth + q.markGap + q.markSize / 2, y: a + h / 2, scale: q.markScale }, 0), this.badge.draw(t.badge, { x: r + n - q.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (d) => ({ d: jt(r - d, a - d, n + 2 * d, s + 2 * d, l + d) }));
  }
}
function Zi(e, t, n) {
  let s = q.gutter;
  for (const r of e.columns) s += r.width * n(r.global);
  s += q.right;
  const o = e.rows.map((r) => t(r.global)), i = e.rowsTop + o.reduce((r, a) => r + a * q.row, 0) + q.bottom;
  return { width: Math.max(e.titleNeed, s), height: i, shares: o };
}
class c$ {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.sizes = new Sk(t.model, t.states.map((i) => i.lasting), n.measure), this.layout = this.sizes.layout(sc(n.aspect)), this.element = _(s, "g", { class: "rv-scene rv-table-scene" });
    const o = _(s, "defs", {}, this.element);
    this.world = _(s, "g", { class: "rv-world" }, this.element), this.content = _(s, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const l = new l$(s, this.content, i, r, n), c = `${n.idPrefix}-table-${String(this.parts.size)}`, h = _(s, "clipPath", { id: c }, o), u = _(s, "path", {}, h), d = _(s, "g", { "clip-path": `url(#${c})` }, this.content), f = _(s, "g", {}, d), p = _(s, "g", {}, d), g = _(s, "g", {}, d), m = _(s, "g", {}, this.content);
      this.content.appendChild(l.front);
      const b = [];
      for (const v of r.rows)
        for (const x of r.columns)
          b.push(new i$(s, f, m, `${v.global}.${x.id}`, { x: r.x + x.x, y: r.y + v.y, width: x.width, height: q.row }, x.align, n));
      this.parts.set(i, {
        box: r,
        frame: l,
        clip: u,
        columns: r.columns.map((v) => new a$(s, g, m, v.global, r, v, n)),
        rows: r.rows.map((v) => new r$(s, p, m, v.global, r, v)),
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
    return this.sizes.choose(sc(t)).key === this.layout.key;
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
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: _t(ye(s), o$), scale: 1 };
  }
  extentAt(t, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return Zi(t, s, s);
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
    if (s.type === "table") return { x: o.box.x + q.titlePadX - Ni, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * Ni, height: q.title - 8 };
    if (s.type === "column") {
      const r = o.columns.find((l) => l.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? _t(a, Ni) : this.partRect(t);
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
    const s = this.state(t), o = [], i = [], r = (l, c) => o.push({ x: l - fo, y: c - fo, width: 2 * fo, height: 2 * fo });
    for (const [l, c] of this.parts) {
      if (!s.drawn.has(l)) continue;
      const h = c.box, u = this.extentAt(h, s), d = s.objects.get(l), f = this.titleWidthOf(l, s);
      if (o.push({ x: h.x + q.titlePadX - 2, y: h.y + 6, width: f + 4, height: q.title - 12 }), d?.mark && r(h.x + q.titlePadX + f + q.markGap + q.markSize / 2, h.y + q.title / 2), d?.badge) {
        const x = Me(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - q.badgeInset + 8 - x, y: h.y + q.title / 2 - 10, width: x, height: 20 });
      }
      const p = h.x, g = h.y, m = p + u.width, b = g + u.height;
      i.push([
        { x: p, y: g },
        { x: m, y: g },
        { x: m, y: b },
        { x: p, y: b },
        { x: p, y: g }
      ]);
      const v = [g + q.title, g + h.rowsTop, ...h.rows.filter((x) => s.lasting.exists.has(x.global)).map((x) => g + x.y + q.row)];
      for (const x of v) x < b && i.push([{ x: p, y: x }, { x: m, y: x }]);
      for (const x of h.columns) s.lasting.exists.has(x.global) && i.push([{ x: p + x.x + x.width, y: g + q.title }, { x: p + x.x + x.width, y: b }]);
      for (const x of c.columns) {
        if (!s.drawn.has(x.id)) continue;
        for (const w of [!1, !0]) {
          const M = this.columnLabelRect(x, h, s, w);
          M && o.push(_t(M, 2));
        }
        const y = this.columnLabelRect(x, h, s, !1);
        if (s.objects.get(x.id)?.mark) {
          const w = x.glyphAt(y?.width ?? 0);
          r(w.x, w.y);
        }
      }
      for (const x of c.rows)
        s.drawn.has(x.id) && s.objects.get(x.id)?.mark && r(h.x + q.gutter / 2, h.y + x.box.y + q.row / 2);
      for (const x of c.cells) {
        if (!s.drawn.has(x.id)) continue;
        const y = s.lasting.tables.get(l)?.values, w = y?.has(x.id) ? y.get(x.id) : void 0, M = w === void 0 ? 0 : Ts(w, this.env.measure), O = s.moment.updates.get(x.id), S = O?.previous ? Jo(O.previous.value, this.env.measure) : 0, A = M + (S > 0 ? S + (M > 0 ? q.oldGap : 0) : 0);
        if (A > 0) {
          const T = x.align === "right" ? x.alignedX() - A : x.alignedX();
          o.push({ x: T - 2, y: x.rect.y + x.rect.height / 2 - wt.value.line / 2, width: A + 4, height: wt.value.line });
        }
        s.objects.get(x.id)?.mark && r(x.rect.x + bn.inset, x.rect.y + x.rect.height - bn.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, n) {
    for (const [s, o] of this.parts) {
      const i = o.box, r = Zi(i, (l) => t.rows.get(l) ?? 0, (l) => t.columns.get(l) ?? 0);
      o.frame.draw(t.objects.get(s), r.width, r.height, r.shares), C(o.clip, "d", jt(i.x, i.y, r.width, r.height, q.radius));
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
      const a = r.box, l = s ? Zi(a, (u) => s.rows.get(u) ?? 0, (u) => s.columns.get(u) ?? 0) : this.extentAt(a, n);
      o.push({ id: i, form: "body", rect: { x: a.x, y: a.y, width: l.width, height: l.height }, radius: q.radius });
      const c = a.y + q.title, h = a.y + l.height - q.bottom;
      for (const u of a.columns) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x + u.x, y: c, width: u.width, height: Math.max(0, h - c) } });
      for (const u of a.rows) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x, y: a.y + u.y, width: l.width, height: q.row } });
      for (const u of a.rows)
        for (const d of a.columns) {
          const f = wn(i, u.id, d.id);
          n.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + d.x, y: a.y + u.y, width: d.width, height: q.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class h$ {
  constructor(t) {
    this.scene = t, this.model = new ea(t), this.machine = new Je(this.model.index, t.steps, td(this.model)), this.selection = s$(this);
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
    return t < 0 ? lc(this.model, this.machine, -1, 0, o, !1) : Xk(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return lc(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new c$(this, t);
  }
}
function Nn(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function u$(e) {
  return Nn({ ...e, align: e.align ?? "left" });
}
function d$(e) {
  const { change: t, ...n } = e;
  return Nn({ ...n, align: e.align ?? "left" });
}
function f$(e) {
  const { columns: t, rows: n, ...s } = e;
  return { ...Nn({ ...s }), columns: t.map(u$), rows: n.map((o) => Nn({ ...o, cells: { ...o.cells } })) };
}
function p$(e) {
  const { addColumn: t, insert: n, cells: s, ...o } = e, i = Nn({ ...o });
  if (n) {
    const { change: r, ...a } = n;
    i.insert = Nn({ ...a, cells: { ...a.cells } });
  }
  return s && (i.cells = { ...s }), t && (i.addColumn = d$(t)), i;
}
function g$(e) {
  const { apply: t, ...n } = e, s = Nn({ ...n });
  return t && (s.apply = t.map(p$)), s;
}
function m$(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(f$),
    steps: e.steps.map(g$)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const b$ = `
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
`, y$ = Fs({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: Dk,
  css: b$,
  normalise: m$,
  check: (e, t, n) => {
    Bk(e, t, n);
  },
  size: (e) => Ek(e),
  engine: (e) => new h$(e)
}), v$ = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: t0,
  pipeline: n1,
  sequence: ix,
  states: ck,
  table: y$
}, Symbol.toStringTag, { value: "Module" })), si = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function hc(e) {
  const t = si.indexOf(e);
  return t < 0 ? si.length : t;
}
const Us = new Map(
  Object.values(v$).sort((e, t) => hc(e.name) - hc(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), Gn = "http://www.w3.org/2000/svg";
class w$ {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Er();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(t) {
    const n = this.scene.steps[t];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: At.short } }] : [];
  }
  base(t) {
    const n = { kind: "all" };
    return { common: { titles: t, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: be(this.scene.title, this.scene.title, 1) };
  }
  frame(t, n, s, o) {
    if (t < 0) return this.base([]);
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = ln(n, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const l = this.scene.steps[t]?.title, c = Kt(s.byId.get("title"), n);
    return l !== void 0 && c > 0 && i.push({ key: `title:${String(t)}`, step: t, text: l, opacity: c }), this.base(i);
  }
  leaving(t, n, s) {
    const o = this.scene.steps[t]?.title, i = ln(n, s);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new x$(this.scene, t);
  }
}
const Hn = { x: 0, y: 0, width: 420, height: 160 };
class x$ {
  element;
  world;
  content;
  constructor(t, n) {
    const s = n.document;
    this.element = s.createElementNS(Gn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Gn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Gn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(Gn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Hn.width)), o.setAttribute("height", String(Hn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = s.createElementNS(Gn, "text");
    i.setAttribute("x", String(Hn.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = s.createElementNS(Gn, "text");
    r.setAttribute("x", String(Hn.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
  }
  bounds() {
    return { rect: { ...Hn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Hn }], lines: [] };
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
const k$ = { drawn: Us, named: si };
function od(e) {
  return wy(e, k$);
}
function $$(e) {
  const t = Us.get(e.template);
  return t ? t.engine(e) : new w$(e);
}
function ra(e) {
  return new xy(e, $$);
}
function id(e) {
  const t = od(e);
  if (!t.ok) throw new _r(t.issues, t.warnings);
  return ra(t.value);
}
function SM(e) {
  const t = id(e);
  return t.flat.map((n) => t.stepInfo(n.index));
}
const M$ = `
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
  font-family: ${ir};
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
.rv-root text { font-family: ${ir}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Dh}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${P.frameTitle.size}px; font-weight: ${P.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${P.stubName.size}px; font-weight: ${P.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${P.label.size}px; font-weight: ${P.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${P.sublabel.size}px; font-weight: ${P.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${P.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${P.groupLabel.size}px; font-weight: ${P.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${P.edgeLabel.size}px; font-weight: ${P.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${P.badge.size}px; font-weight: ${P.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${P.title.size}px; font-weight: ${P.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${P.callout.size}px; font-weight: ${P.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function S$(e) {
  return M$.replace(/PREFIX/g, e);
}
const rd = {
  maxScale: ut.maxScale,
  pad: ut.pad
};
function ad(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function qn(e, t) {
  const n = e.rect, s = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = s / Math.max(1, n.width), r = o / Math.max(1, n.height), a = rd.maxScale / Math.max(1e-6, e.scale), l = Math.max(1e-4, Math.min(i, r, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: l };
}
function ld(e, t, n, s) {
  if (n <= 0) return e;
  if (n >= 1) return t;
  const o = ad(s), i = Math.exp(Math.log(e.zoom) * (1 - n) + Math.log(t.zoom) * n), r = t.zoom / e.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * n, cy: e.cy + (t.cy - e.cy) * n, zoom: i };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - r), l = o.y + t.zoom * (e.cy - t.cy) / (1 - r), c = (a - o.x) / e.zoom + e.cx, h = (l - o.y) / e.zoom + e.cy;
  return { cx: c - (a - o.x) / i, cy: h - (l - o.y) / i, zoom: i };
}
function Xn(e, t) {
  const n = ad(t);
  return { x: n.x - e.cx * e.zoom, y: n.y - e.cy * e.zoom, scale: e.zoom };
}
function Tn(e, t, n, s) {
  const o = Xn(e, t);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Ht = {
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
class _$ {
  constructor(t, n, s) {
    this.doc = t, this.measure = s, this.root = _(t, "g", { class: "rv-hud" }, n), this.noteLayer = _(t, "g", {}, this.root), this.titleLayer = _(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, n) {
    const s = /* @__PURE__ */ new Set(), o = su(n);
    for (const i of t) {
      s.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = _(this.doc, "g", {}, this.titleLayer), l = _(this.doc, "rect", { class: "rv-title-rule", x: xt.titleX, y: xt.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: l, text: new te(this.doc, a, "rv-title-text", P.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: xt.titleX + 13, y: xt.titleY, anchor: "start", width: o, line: P.title.line }), C(r.rule, "height", Math.max(1, r.text.lineCount()) * P.title.line - 4), H(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      s.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, n = xt.noteMax) {
    const s = he(t, P.callout, n, this.measure);
    let o = 0;
    for (const i of s) o = Math.max(o, this.measure.width(i, P.callout));
    return { width: Math.ceil(o) + 2 * xt.notePadX, height: s.length * P.callout.line + 2 * xt.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, n, s, o, i, r = [], a) {
    const l = Ht.bigShare * i.width * i.height, c = r.filter((d) => d.width * d.height <= l);
    let h = null;
    return (a ? [xt.noteMax] : [xt.noteMax, ...Ht.narrower.filter((d) => d < xt.noteMax)]).forEach((d, f) => {
      if (h && h.score < Ht.cover) return;
      const p = this.placeWrapped(t, d, n, s, o, i, c, a), g = p.score + f * Ht.narrowCost;
      (!h || g < h.score) && (h = { score: g, placement: p.placement });
    }), h?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: xt.noteMax };
  }
  placeWrapped(t, n, s, o, i, r, a, l) {
    const c = l ?? this.noteSize(t, n), h = c.width, u = c.height, d = s.x + s.width / 2, f = s.y + s.height / 2, p = (O) => Math.max(r.x, Math.min(r.x + r.width - h, O)), g = (O) => Math.max(r.y, Math.min(r.y + r.height - u, O)), m = [];
    for (const O of Ht.rings) {
      const S = xt.noteGap + O;
      for (const A of Ht.angles) {
        const T = Math.cos(A * Math.PI / 180), R = -Math.sin(A * Math.PI / 180), j = Math.min(
          Math.abs(T) > 1e-6 ? (s.width / 2 + S + h / 2) / Math.abs(T) : 1 / 0,
          Math.abs(R) > 1e-6 ? (s.height / 2 + S + u / 2) / Math.abs(R) : 1 / 0
        );
        m.push([p(d + T * j - h / 2), g(f + R * j - u / 2)]);
      }
    }
    const b = Math.min(Ht.grid, Math.max(Ht.gridMin, Math.round(Math.min(r.width, r.height) / Ht.gridCells)));
    for (let O = r.y; O <= r.y + r.height - u; O += b)
      for (let S = r.x; S <= r.x + r.width - h; S += b) m.push([S, O]);
    const v = (O) => Fn(O, s) >= 0.5 * Math.min(O.width * O.height, s.width * s.height), x = o.rects.filter((O) => !v(O)), y = [];
    for (const O of o.lines)
      for (let S = 0; S + 1 < O.length; S++) {
        const A = O[S], T = O[S + 1];
        y.push([A.x, A.y, T.x, T.y]);
      }
    let w = m[0] ?? [d, f], M = 1 / 0;
    return m.forEach(([O, S], A) => {
      const T = { x: O, y: S, width: h, height: u }, R = Math.max(O, Math.min(d, O + h)), j = Math.max(S, Math.min(f, S + u)), W = Math.max(s.x, Math.min(R, s.x + s.width)), I = Math.max(s.y, Math.min(j, s.y + s.height));
      let tt = A * Ht.order + Math.hypot(R - W, j - I) * Ht.length;
      Fn(T, s) > 0 && (tt += Ht.forbid);
      for (const it of a) (Fn(T, it) > 0 || Fn(it, s) === 0 && cs(R, j, W, I, it)) && (tt += Ht.forbid);
      for (const it of i) {
        if (tt >= M) return;
        Fn(T, it.bubble) > 0 && (tt += Ht.forbid), cs(R, j, W, I, it.bubble) && (tt += Ht.forbid);
        const [nt, ft, X, K] = it.leader;
        cs(nt, ft, X, K, T) && (tt += Ht.forbid);
      }
      let st = 0, lt = 0;
      for (const it of x) {
        if (tt >= M) return;
        const nt = Fn(T, it);
        nt > 0 && (st += nt, lt++), cs(R, j, W, I, it) && (tt += Ht.leaderText);
      }
      st > 0 && (tt += Ht.cover + lt * Ht.object + st * Ht.area);
      for (const [it, nt, ft, X] of y) {
        if (tt >= M) return;
        cs(it, nt, ft, X, T) && (tt += Ht.line);
      }
      tt < M && (M = tt, w = [O, S]);
    }), { score: M, placement: { dx: w[0] - d, dy: w[1] - f, width: h, height: u, wrap: n } };
  }
  leader(t, n) {
    const s = t.x + t.width / 2, o = t.y + t.height / 2, i = s + n.dx, r = o + n.dy, a = Math.max(i, Math.min(s, i + n.width)), l = Math.max(r, Math.min(o, r + n.height)), c = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(l, t.y + t.height));
    return [a, l, c, h];
  }
  drawNote(t, n, s) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = _(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [v, x] of this.notes) uc(v, t.key) > 0 && (p === null || uc(v, this.keyOf(p)) < 0) && (p = x.root);
      this.noteLayer.insertBefore(f, p);
      const g = _(this.doc, "line", { class: "rv-note-leader" }, f), m = _(this.doc, "circle", { class: "rv-note-dot", r: xt.noteDot }, f), b = _(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: g, dot: m, text: new te(this.doc, f, "rv-note-text", P.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = n.x + n.width / 2, r = n.y + n.height / 2, a = i + s.dx, l = r + s.dy;
    C(o.box, "x", a), C(o.box, "y", l), C(o.box, "width", s.width), C(o.box, "height", s.height), o.text.set(t.text, { x: a + xt.notePadX, y: l + xt.notePadY, anchor: "start", width: s.wrap + 1, line: P.callout.line });
    const c = Math.max(a, Math.min(i, a + s.width)), h = Math.max(l, Math.min(r, l + s.height)), u = Math.max(n.x, Math.min(c, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return C(o.leader, "x1", c), C(o.leader, "y1", h), C(o.leader, "x2", u), C(o.leader, "y2", d), C(o.dot, "cx", u), C(o.dot, "cy", d), H(o.root, t.opacity), { x: a, y: l, width: s.width, height: s.height };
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
function uc(e, t) {
  const n = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const i = n[o], r = s[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
  }
  return 0;
}
const kt = {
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
}, ue = 1e5, E$ = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(kt.pointWidth)}; }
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
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(P.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(P.callout.size)}px; font-weight: ${String(P.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(P.callout.size)}px; font-weight: ${String(P.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, O$ = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function an(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function dc(e, t) {
  if (e.form !== "line") return an(e.rect, t);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of e.points) r(t(a));
  for (const a of e.areas) {
    const l = an(a, t);
    r(l), r({ x: l.x + l.width, y: l.y + l.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, i - s) };
}
function _o(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function T$(e) {
  return e.map((t, n) => `${n === 0 ? "M" : "L"}${$(t.x)} ${$(t.y)}`).join("");
}
function fc(e, t) {
  const n = Math.min(t, e.width / 3, e.height / 3), s = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  return [
    `M${$(s)} ${$(o + n)}V${$(o)}H${$(s + n)}`,
    `M${$(i - n)} ${$(o)}H${$(i)}V${$(o + n)}`,
    `M${$(i)} ${$(r - n)}V${$(r)}H${$(i - n)}`,
    `M${$(s + n)} ${$(r)}H${$(s)}V${$(r - n)}`
  ].join("");
}
function pc(e, t, n) {
  const s = t.x - e.x, o = t.y - e.y, i = Math.hypot(s, o) || 1, r = -o / i, a = s / i;
  return `M${$(e.x + r * n)} ${$(e.y + a * n)}L${$(e.x - r * n)} ${$(e.y - a * n)}`;
}
function z$(e) {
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
const A$ = {
  point: { offset: kt.point, width: kt.width.point, dotted: !1 },
  focus: { offset: kt.focus, width: kt.width.focus, dotted: !0 },
  hover: { offset: kt.select, width: kt.width.hover, dotted: !1 },
  select: { offset: kt.select, width: kt.width.select, dotted: !1 }
};
function P$(e, t, n) {
  const s = Math.max(1e-6, n);
  return { outer: (2 * e + t) / s, inner: Math.max(0, 2 * e - t) / s };
}
class R$ {
  root;
  line;
  cut;
  constructor(t, n, s, o, i) {
    const r = _(t, "mask", { id: o, maskUnits: "userSpaceOnUse", x: -ue, y: -ue, width: 2 * ue, height: 2 * ue }, s);
    _(t, "rect", { x: -ue, y: -ue, width: 2 * ue, height: 2 * ue, fill: "white" }, r), this.cut = _(t, "path", { class: "rv-band-cut" }, r), this.root = _(t, "g", { mask: `url(#${o})` }, n), this.line = _(t, "path", { class: `rv-band rv-sign-${i}` }, this.root), H(this.root, 0);
  }
  draw(t, n, s, o) {
    if (H(this.root, t ? 1 : 0), !t) return;
    const i = A$[n], r = P$(i.offset, i.width, o);
    C(this.line, "d", s), C(this.cut, "d", s);
    const a = i.dotted ? `${$(kt.dot.length / o)} ${$(kt.dot.gap / o)}` : "none";
    C(this.line, "style", `stroke-width: ${$(r.outer)}px; stroke-dasharray: ${a}; stroke-linecap: butt`), C(this.cut, "style", `stroke-width: ${$(r.inner)}px`);
  }
}
function C$(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + 1, y: e.y }), o = Math.hypot(s.x - n.x, s.y - n.y);
  return { transform: `${Yt(n.x, n.y)} scale(${$(o)})`, scale: o, box: an(e.box, t) };
}
function I$(e, t) {
  const n = an(e.rect, t), s = n.width / Math.max(1e-6, e.rect.width);
  return { rect: _o(n, kt.coverGap), radius: e.radius * s + kt.coverGap };
}
class gc {
  constructor(t, n, s) {
    this.doc = t, this.id = s, this.root = _(t, "g", { class: "rv-signs" }, n), this.defs = _(t, "defs", {}, this.root), this.coverMask = _(t, "mask", { id: `${this.id}-covers`, maskUnits: "userSpaceOnUse", x: -ue, y: -ue, width: 2 * ue, height: 2 * ue }, this.defs), _(t, "rect", { x: -ue, y: -ue, width: 2 * ue, height: 2 * ue, fill: "white" }, this.coverMask), this.shapesRoot = _(t, "g", { class: "rv-sign-shapes" }, this.root), this.backRoot = _(t, "g", { class: "rv-back" }, this.root), _(this.doc, "circle", { class: "rv-back-box", r: kt.back.radius }, this.backRoot), _(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), H(this.backRoot, 0);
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
      const s = _(this.doc, "g", { class: "rv-sign" }, this.shapesRoot), o = _(this.doc, "g", { class: "rv-sign-outline" }, s), i = (r) => new R$(this.doc, o, this.defs, `${this.id}-${String(t)}-${r}`, r);
      n = {
        root: s,
        outline: o,
        bands: { point: i("point"), focus: i("focus"), hover: i("hover"), select: i("select") },
        point: _(this.doc, "path", {}, s),
        focus: _(this.doc, "path", {}, s),
        hover: _(this.doc, "path", {}, s),
        select: _(this.doc, "path", {}, s),
        bracket: _(this.doc, "path", {}, s),
        pointer: _(this.doc, "path", { class: "rv-sign-pointer", d: O$ }, s)
      }, this.views[t] = n;
    }
    return n;
  }
  drawCovers(t, n) {
    let s = 0;
    for (const o of t) {
      if (o.rect.width <= 0 || o.rect.height <= 0) continue;
      const { rect: i, radius: r } = I$(o, n);
      let a = this.coverPaths[s];
      a || (a = _(this.doc, "path", { fill: "black" }, this.coverMask), this.coverPaths[s] = a), C(a, "d", jt(i.x, i.y, i.width, i.height, r)), C(a, "visibility", null), s++;
    }
    for (let o = s; o < this.coverPaths.length; o++) C(this.coverPaths[o], "visibility", "hidden");
    C(this.shapesRoot, "mask", s > 0 ? `url(#${this.id}-covers)` : null);
  }
  draw(t, n, s = []) {
    this.drawCovers(t.some((i) => i.opacity > 0 && (i.selected || i.hovered || i.focused || i.pointed)) ? s : [], n);
    let o = 0;
    for (const i of t)
      i.opacity <= 0 || !(i.selected || i.hovered || i.focused || i.pointed) || i.shapes.forEach((r, a) => {
        const l = this.view(o++);
        H(l.root, i.opacity), this.drawShape(l, r, i, n, a === 0);
      });
    for (let i = o; i < this.views.length; i++) {
      const r = this.views[i];
      r && H(r.root, 0);
    }
  }
  drawShape(t, n, s, o, i) {
    const r = (x, y, w, M) => {
      H(x, y ? 1 : 0), y && (C(x, "class", w), C(x, "d", M));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      for (const R of Object.values(t.bands)) R.draw(!1, "select", "", 1);
      const x = n.points.map(o), y = T$(x);
      r(t.point, s.pointed, "rv-sign-line rv-sign-point", y), r(t.focus, s.focused, "rv-sign-line rv-sign-focus", y), r(t.hover, a, "rv-sign-line rv-sign-hover", y), r(t.select, s.selected, "rv-sign-line rv-sign-select", y);
      const w = x[0], M = x[x.length - 1], O = w && M && x.length > 1 ? `${pc(w, x[1], kt.lineBracket)}${pc(M, x[x.length - 2], kt.lineBracket)}` : "";
      r(t.bracket, s.selected && O !== "", "rv-sign-ends", O);
      const S = z$(x), A = { x: S.at.x + S.normal.x * 4, y: S.at.y + S.normal.y * 4 }, T = Math.atan2(S.normal.y, S.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, s.pointed && i, A, T);
      return;
    }
    const l = n.form === "inset", c = n.form === "body" && n.outline ? C$(n.outline, o) : null;
    C(t.outline, "transform", c?.transform ?? null);
    for (const x of ["point", "focus", "hover", "select"]) {
      const y = c !== null && (x === "point" ? s.pointed : x === "focus" ? s.focused : x === "hover" ? a : s.selected);
      t.bands[x].draw(y, x, y && n.form === "body" && n.outline ? n.outline.d : "", c?.scale ?? 1);
    }
    if (c) {
      for (const w of [t.point, t.focus, t.hover, t.select]) H(w, 0);
      const x = c.box;
      r(t.bracket, s.selected, "rv-sign-bracket", fc(_o(an(n.rect, o), kt.select), kt.bracket));
      const y = kt.point + kt.pointWidth / 2 + 1;
      this.pointer(t, s.pointed && i, { x: x.x - y * 0.72, y: x.y - y * 0.72 }, 180);
      return;
    }
    const h = an(n.rect, o), u = h.width / Math.max(1e-6, n.rect.width), d = n.form === "body" ? n.radius * u : 2, f = (x) => {
      const y = _o(h, x);
      return jt(y.x, y.y, y.width, y.height, Math.max(0, d + x));
    }, p = l ? kt.inset : { select: kt.select, focus: kt.focus, point: kt.point }, g = l ? -u : 1, m = l ? "rv-sign-inset " : "";
    r(t.point, s.pointed, `${m}rv-sign-point`, f(g * p.point)), r(t.focus, s.focused, `${m}rv-sign-focus`, f(g * p.focus)), r(t.hover, a, `${m}rv-sign-hover`, f(g * p.select)), r(t.select, s.selected, `${m}rv-sign-select`, f(g * p.select)), r(t.bracket, s.selected, `${m}rv-sign-bracket`, fc(_o(h, g * p.select), l ? kt.inset.bracket : kt.bracket));
    const b = l ? kt.pointerGap : kt.point + kt.pointWidth / 2 + 1, v = { x: h.x - b * 0.72, y: h.y - b * 0.72 };
    this.pointer(t, s.pointed && i, v, 180);
  }
  pointer(t, n, s, o) {
    H(t.pointer, n ? 1 : 0), n && C(t.pointer, "transform", `${Yt(s.x, s.y)} rotate(${$(o)})`);
  }
  drawBack(t, n) {
    H(this.backRoot, t ? 1 : 0), t && (C(this.backRoot, "transform", Yt(t.x, t.y)), C(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - kt.back.radius - kt.back.gap, y: t.y };
  }
}
class j$ {
  rect;
  constructor(t, n) {
    this.rect = _(t, "rect", { class: "rv-marquee" }, n), H(this.rect, 0);
  }
  draw(t) {
    H(this.rect, t ? 1 : 0), t && (C(this.rect, "x", t.x), C(this.rect, "y", t.y), C(this.rect, "width", t.width), C(this.rect, "height", t.height));
  }
}
class mc {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, n, s, o) {
    this.root = _(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = _(t, "line", { class: "rv-point-leader" }, this.root), this.box = _(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new te(t, this.root, "rv-tip-title", { ...P.callout, weight: 600 }, s) : null, this.body = new te(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", P.callout, s), H(this.root, 0);
  }
  layout(t, n) {
    return { x: t + xt.notePadX, y: n + xt.notePadY, anchor: "start", width: xt.noteMax + 1, line: P.callout.line };
  }
  measureText(t, n) {
    const s = `${t ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * xt.notePadX, height: i * P.callout.line + 2 * xt.notePadY }, this.size;
  }
  draw(t, n, s, o = null) {
    if (H(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const i = this.measureText(t, n);
    C(this.box, "x", s.x), C(this.box, "y", s.y), C(this.box, "width", i.width), C(this.box, "height", i.height), H(this.leader, o ? 1 : 0), o && (C(this.leader, "x1", o[0]), C(this.leader, "y1", o[1]), C(this.leader, "x2", o[2]), C(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + xt.notePadY + r * P.callout.line });
  }
}
const En = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class L$ {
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
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > En.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, t.preventDefault();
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
    return this.recent = null, !o || n === null || s === null || t - o.time > En.double ? null : Math.hypot(n - o.x, s - o.y) <= En.near ? o : null;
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
    const n = this.local(t), s = t.deltaMode === 1 ? En.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * s;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > En.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (t.ctrlKey ? En.pinchRate : En.wheelRate)));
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
function N$(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function oi(e, t, n, s) {
  const o = t.drill, i = s !== void 0 && o ? s : o?.open(n.step) ?? null, r = s !== void 0 && o ? o.drawn(n.step, s) : t.state(n.step).drawn;
  return { scene: e, source: t, ...n, drawn: r, openPath: N$(t, i), picture: t.picture?.() ?? e.template };
}
function cd(e, t) {
  const n = e.items.find((s) => s.id === t);
  return n ? { id: t, label: n.label, type: n.type, text: e.text, payload: e } : null;
}
function bc(e, t) {
  if (!e.drawn.has(t)) return null;
  const n = fd(e, [t]);
  return n ? cd(n, t) : null;
}
function $r(e, t, n) {
  const s = e.drill;
  if (!s) return;
  const o = s.holders(n), i = o[o.length - 1] ?? null;
  return s.drawn(t, i).has(n) ? i : void 0;
}
function Z$(e, t, n, s) {
  const o = oi(e, t, n);
  if (o.drawn.has(s)) return bc(o, s);
  const i = $r(t, n.step, s);
  return i === void 0 ? null : bc(oi(e, t, n, i), s);
}
function hd(e, t) {
  for (let n = t; n >= 0; n--) {
    const s = e.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function ud(e, t) {
  const n = new Set(e), s = t.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function D$(e, t, n) {
  if (t.length === 0) return null;
  const s = new Set(e), o = t.filter((i) => !s.has(i));
  return ud(o.length > 0 ? o : t, n)[0] ?? null;
}
function F$(e, t) {
  if (e.length !== t.length) return !1;
  const n = new Set(e);
  return t.every((s) => n.has(s));
}
function dd(e, t) {
  const n = e.source;
  return { step: e.step, state: n.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (s) => n.label(s, n.state(e.step, s)) };
}
function W$(e, t) {
  const n = dd(e, t), s = e.source.facts(t, n), o = n.state.objects.get(t);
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
function fd(e, t) {
  if (t.length === 0) return null;
  const n = ud(t, e.source.order(e.drawn)).flatMap((i) => {
    const r = W$(e, i);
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
    part: e.step >= 0 ? hd(e.scene, e.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...e.openPath],
    items: n.map((i) => i.item),
    text: ""
  };
  return o.text = K$(o, n.map((i) => i.facts), e), o;
}
const G$ = {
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
function H$(e) {
  const t = G$[e];
  if (t) return t;
  const n = e.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function ys(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function V$(e) {
  return e === null ? "null" : typeof e == "number" ? Oh(e) : String(e);
}
function U$(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function B$(e) {
  return e.label !== null ? `packet ${E(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function q$(e, t) {
  const n = [`${t.noun} ${E(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && n.push(E(e.sublabel)), n.push(...t.where ?? []), n.join(", ");
}
function X$(e) {
  const t = [], n = e.state;
  return n.status !== "idle" && t.push(`Status: ${n.status}.`), n.badge !== null && t.push(`Badge: ${E(n.badge)}.`), n.mark !== null && t.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && t.push("In focus."), n.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function Y$(e, t, n) {
  const s = [[`${String(n)}. ${ys(q$(e, t))}`, ...X$(e), ...(t.head ?? []).map(ys)].join(" ")], o = (a) => s.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${ys(e.note)}`), e.ref && o(`Code: ${e.ref.map(U$).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, l]) => `${a} = ${V$(l)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(ys(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (i.has(a.role)) continue;
    const l = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], l]);
  }
  for (const [a, l] of r) o(`${H$(a)}: ${l.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(B$).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${E(a)}.`);
  for (const a of t.after ?? []) o(ys(a));
  return s;
}
function K$(e, t, n) {
  const s = (r) => n.source.label(r, n.source.state(n.step, r)), o = [`in the picture ${E(e.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${E(e.part)}`));
  const i = [`The viewer selected ${zn(e.items.length, "object")} ${o.join(", ")}.`];
  return e.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${e.openPath.map((r) => E(s(r))).join(" › ")}.`), e.stepTitle !== null && i.push(`Title at this step: ${E(e.stepTitle)}.`), e.items.forEach((r, a) => {
    const l = t[a];
    l && i.push(...Y$(r, l, a + 1));
  }), e.say !== null && i.push(`Narration at this step: ${E(e.say)}`), i.join(`
`);
}
function J$(e) {
  return e === null ? "null" : JSON.stringify(e);
}
function Q$(e, t, n) {
  const s = [`in the picture ${E(e.scene.title)} (${e.picture})`];
  if (e.sceneCount > 1 && s.push(`scene ${String(e.sceneNumber)} of ${String(e.sceneCount)}`), e.step < 0) s.push("before the first step");
  else {
    s.push(`at step ${String(e.step + 1)} of ${String(e.scene.steps.length)}`);
    const r = hd(e.scene, e.step);
    r !== null && s.push(`chapter ${E(r)}`);
  }
  return `${`The viewer is looking inside ${t.map((r) => E(r.label)).join(" › ")} ${s.join(", ")}.`} ${n ? "The viewer opened it." : "The show opened it at this step."}`;
}
function tM(e, t, n, s) {
  const o = t?.drill;
  if (!t || !o) return null;
  const i = oi(e, t, n, s);
  if (i.openPath.length === 0) return null;
  const r = i.openPath.map((l) => ({ id: l, label: t.label(l, t.state(i.step, l)) })), a = s !== void 0 && s !== o.open(i.step);
  return { sceneId: e.id ?? null, step: i.step, openPath: r, byViewer: a, text: Q$(i, r, a) };
}
function yc(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const vs = 400, eM = 800, vc = 400, nM = 0.5, wc = 80;
function sM(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function oM(e, t, n, s) {
  const o = Xn(e, t);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function iM(e, t) {
  let n = 1 / 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], i = t[s], r = i.x - o.x, a = i.y - o.y, l = r * r + a * a, c = l > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * r + (e.y - o.y) * a) / l)) : 0;
    n = Math.min(n, Math.hypot(e.x - (o.x + r * c), e.y - (o.y + a * c)));
  }
  return n;
}
function xc(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function rM(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class aM {
  constructor(t, n, s, o, i, r, a, l, c, h, u = "rv") {
    this.program = t, this.step = n, this.now = s, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = l, this.idPrefix = u, this.marquee = new j$(a, c), this.noteTip = new mc(a, c, h, "note"), this.pointTip = new mc(a, c, h, "point"), this.placed = yc(this.openPlace());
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
    return o ? oi(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? fd(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  openPlace() {
    const { entry: t, local: n } = this.where(), s = this.pointOpened ? this.pointOpened.before : this.open;
    return tM(t.scene, t.engine.selection, { index: this.step(), step: n, sceneNumber: t.index + 1, sceneCount: this.program.scenes.length }, s);
  }
  sync() {
    const t = this.payload(), n = J$(t);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(t));
    const s = this.openPlace(), o = yc(s);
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
      this.open = void 0, this.beginOpening(t, this.effectiveOpen(), vs), this.prune(), this.sync();
    }
    this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  progress(t) {
    return this.motion() === "reduced" ? 1 : t.start === null ? t.offset : Math.min(1, t.offset + (this.now() - t.start) / t.duration);
  }
  beginOpening(t, n, s = eM) {
    const o = this.openMove, i = o && t !== n && o.from === n ? Math.max(0, 1 - this.progress(o)) : 0;
    return this.openMove = { from: t, start: null, offset: i, duration: s }, this.endHover(), (1 - i) * s;
  }
  setOpen(t, n) {
    const s = this.effectiveOpen();
    this.open = t;
    const o = s !== t ? this.beginOpening(s, t) : vs;
    this.prune(), this.sync(), this.moveCamera(n, o);
  }
  moveCamera(t, n = vs) {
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
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? qn(n.bounds(i.to.region, s), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : ld(i.from, r, $e(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < vc + 20;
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
    return t ? (n) => Tn(t.camera, t.viewport, n.x, n.y) : null;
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
      const i = an(o.rect, n), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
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
    return s ? gc.backCentre(n(s)) : null;
  }
  hit(t, n) {
    const s = this.backCentre();
    if (s && Math.hypot(t - s.x, n - s.y) <= kt.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: n }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const l = r[a];
      if (l.form === "line") {
        if (iM(i, l.points.map(o)) <= kt.hit.line || l.areas.some((u) => xc(i, an(u, o)))) return { kind: "object", id: l.id };
        continue;
      }
      const c = an(l.rect, o), h = l.form === "body" ? kt.hit.body : 0;
      if (xc(i, { x: c.x - h, y: c.y - h, width: c.width + 2 * h, height: c.height + 2 * h })) return { kind: "object", id: l.id };
    }
    return null;
  }
  enclosed(t) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) s.set(r.id, (s.get(r.id) ?? !0) && rM(t, dc(r, n)));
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
    if (F$(t, o) && !s || o.length === 0 || !this.onSelect) return;
    const i = this.payload(), r = D$(t, o, this.tabOrder()), a = i && r !== null ? cd(i, r) : null;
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
    return { min: qn(n, t.viewport).zoom * nM, max: ut.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const n = this.limits();
    let s = t;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, t.zoom)), i = n.rect, r = Math.max(0, n.viewport.width / 2 - wc) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - wc) / o, l = (c, h, u) => Math.max(h, Math.min(u, c));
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
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * s)) : o.zoom * s, l = oM(o, i.viewport, t, n), c = sM(i.viewport);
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
        const c = $r(this.source(), r, l);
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
      const r = i !== this.effectiveOpen() ? this.beginOpening(i, this.effectiveOpen()) : vs;
      return this.prune(), this.sync(), (o || this.move) && this.moveCamera({ kind: "step" }, r), { applied: [], skipped: [] };
    }
    if (!this.known(t)) return { applied: [], skipped: [{ id: String(t), reason: "unknown" }] };
    const n = this.source(), s = n?.drill;
    return !n || !s?.openable(t) ? { applied: [], skipped: [{ id: t, reason: "no-inside" }] } : $r(n, this.where().local, t) === void 0 ? { applied: [], skipped: [{ id: t, reason: "hidden" }] } : (this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.selection = [t], this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), { applied: [t], skipped: [] });
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    this.pointOpened = null;
    let n = vs;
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
    const s = dd(n, t), o = n.source.facts(t, s);
    return o?.note !== void 0 ? { title: s.label(t), text: o.note } : null;
  }
  draw(t, n, s, o, i) {
    this.last = { view: t, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new gc(this.doc, this.signParent, `${this.idPrefix}s-sign`), this.signsView = t);
    const r = (I) => Tn(s, o, I.x, I.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const l = this.focusShown ? this.focus : null;
    l !== null && a.add(l);
    const c = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const I of this.shapes()) a.has(I.id) && c.set(I.id, [...c.get(I.id) ?? [], I]);
    const h = n.frame?.objects, u = [...c].map(([I, tt]) => ({
      shapes: tt,
      selected: this.selection.includes(I),
      hovered: this.hover?.id === I,
      focused: l === I,
      pointed: this.pointing?.ids.includes(I) === !0,
      opacity: h?.get(I)?.visible ?? 1
    }));
    this.signs?.draw(u, r, u.length > 0 ? t.covers?.() ?? [] : []), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (I) => {
      const tt = c.get(I);
      if (!tt || tt.length === 0) return null;
      const st = tt.map((nt) => dc(nt, r)), lt = Math.min(...st.map((nt) => nt.x)), it = Math.min(...st.map((nt) => nt.y));
      return { x: lt, y: it, width: Math.max(...st.map((nt) => nt.x + nt.width)) - lt, height: Math.max(...st.map((nt) => nt.y + nt.height)) - it };
    }, p = this.hover, g = p && this.now() - p.since >= vc ? this.noteOf(p.id) : null, m = p && g ? f(p.id) : null;
    if (!p || !g || !m)
      this.notePlace = null, this.noteTip.draw(null, null, null);
    else {
      const I = this.noteTip.measureText(g.title, g.text), tt = [p.id, g.title, g.text, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
      (!this.notePlace || this.notePlace.key !== tt && i) && (this.notePlace = { key: tt, place: this.hooks.placeNote(`${g.title}
${g.text}`, m, t, n, s, o, I) });
      const st = this.notePlace.place, lt = m.x + m.width / 2, it = m.y + m.height / 2, nt = Math.max(d.x, Math.min(d.x + d.width - I.width, lt + st.dx)), ft = Math.max(d.y, Math.min(d.y + d.height - I.height, it + st.dy));
      this.noteTip.draw(g.title, g.text, { x: nt, y: ft });
    }
    const b = this.pointing?.ids[0], v = this.pointing?.text ?? null, x = b !== void 0 && v !== null ? f(b) : null;
    if (!x || v === null || b === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const y = [b, v, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== y && i) && (this.pointPlace = { key: y, place: this.hooks.placeNote(v, x, t, n, s, o) });
    const w = this.pointPlace.place, M = x.x + x.width / 2, O = x.y + x.height / 2, S = M + w.dx, A = O + w.dy, T = Math.max(S, Math.min(M, S + w.width)), R = Math.max(A, Math.min(O, A + w.height)), j = Math.max(x.x, Math.min(T, x.x + x.width)), W = Math.max(x.y, Math.min(R, x.y + x.height));
    this.pointTip.draw(null, v, { x: S, y: A }, [T, R, j, W]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function pd(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (n) => t ? t.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      t ? t.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: vv(e),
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
const lM = ["light", "dark", "auto"], cM = ["full", "reduced", "auto"], kc = ["step", "error", "select", "place", "interact"], $c = Oc([]);
let hM = 0;
const uM = 16 / 9;
class gi {
  constructor(t, n, s, o, i) {
    this.host = t, this.program = i ?? id(s);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = Mc(o.theme ?? "auto"), this.motionSetting = Sc(o.motion ?? "auto"), this.current = r, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++hM)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const l = a.createElement("style");
    l.textContent = [S$(this.prefix), E$, ...[...Us.values()].map((d) => d.css)].join(`
`), this.root.appendChild(l), this.svg = a.createElementNS(Lo, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.measure = kv(a, t.measure, xv(a, n)), this.root.appendChild(this.measure.element), this.stage = _(a, "g", { class: "rv-stage" }, this.svg), this.hud = new _$(a, this.svg, this.measure);
    const c = _(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(c, this.hud.root.firstChild);
    const h = _(a, "g", { class: "rv-viewer-hud" }, this.hud.root), u = o.interactive ?? !0;
    this.viewer = new aM(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, g, m, b, v) => this.placeNote(d, f, p, g, m, b, v),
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
    ), this.input = u ? new L$(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion), n.appendChild(this.root), this.cleanups.push(t.observeSize(n, (d, f) => this.resize(d, f)));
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
  timeline = $c;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : uM;
  }
  createView(t) {
    const n = this.root.ownerDocument, s = this.views.get(t.index), o = t.engine.createView({ document: n, measure: this.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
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
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : $c, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = Mc(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = Sc(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(Di(t));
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
    return this.viewer.point(Di(t), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : Di(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, n) {
    if (this.guard(), !kc.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${kc.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, Md(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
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
    return n === void 0 && (n = Vs(t.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.measure), this.titleInsets.set(t.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: rd.pad };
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
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(n, o, this.t, this.timeline, this.motion), r = this.viewport(n), a = this.cameraFor(s.view, i, o, r), l = { step: o, frame: i }, c = this.viewer.camera(a.view, s.view, l, r), h = this.viewer.steering(), u = h ? 1 : i.common.camera.fade, d = this.timeline.byId.get("scene"), f = t > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? Kt(d, this.t) : 1, g = [...i.common.titles], m = [], b = f ? this.program.sceneOf(t - 1) : null;
    for (const [w, M] of this.views)
      w !== n.index && w !== b?.index && C(M.view.element, "visibility", "hidden");
    if (b && b.index !== n.index) {
      const w = this.views.get(b.index);
      if (w) {
        const M = this.program.at(t - 1).step, O = b.engine.leaving(M, this.t, this.motion), S = this.viewport(b), A = qn(w.view.bounds(O.common.camera.to, { step: M, frame: O }), S);
        this.place(w, A, 1, S), C(w.view.element, "visibility", null), H(w.view.element, 1 - p), w.view.draw(O, { zoom: A.zoom, fromZoom: A.zoom, toZoom: A.zoom, p: 1 }), g.push(...O.common.titles.map((T) => ({ ...T, opacity: T.opacity * (1 - p) })));
        for (const T of O.common.callouts) m.push({ frame: { ...T, opacity: T.opacity * (1 - p) }, placed: w, at: { step: M, frame: O }, camera: A, target: A, viewport: S });
      }
    }
    const v = i.common.camera.p, x = !h && this.running && !f && i.common.camera.fade >= 1 && v > 0 && v < 1, y = h ? c : x ? a.from : a.view;
    this.place(s, y, u, r), this.composite(x ? { from: a.from, view: a.view, viewport: r } : null), C(s.view.element, "visibility", null), H(s.view.element, p), s.view.draw(i, h ? { zoom: c.zoom, fromZoom: c.zoom, toZoom: c.zoom, p: 1 } : { zoom: y.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: v }), this.crossFade(s, a.from, u, r), this.hud.drawTitles(g, this.width);
    for (const w of i.common.callouts) {
      const M = w.step === o ? a.to : a.from;
      m.push({ frame: w, placed: s, at: l, camera: c, target: M, viewport: r });
    }
    return this.drawNotes(m), this.viewer.draw(s.view, l, c, r, h ? !this.viewer.busy() : v >= 1), i.loops === !0;
  }
  cameraFor(t, n, s, o) {
    const i = n.common.camera, r = qn(t.bounds(i.from, { step: s - 1, frame: n }), o), a = qn(t.bounds(i.to, { step: s, frame: n }), o);
    return { view: ld(r, a, i.p, o), from: r, to: a };
  }
  place(t, n, s, o) {
    const i = Xn(n, o);
    C(t.view.world, "transform", Yt(i.x, i.y, i.scale)), H(t.view.world, Math.min(1, Math.max(0, s))), s >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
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
      const o = Xn(t.from, t.viewport), i = Xn(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, l = i.y - r * o.y;
      n = `translate(${$(a)}px, ${$(l)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, s = Yt(-a / r, -l / r, 1 / r);
    }
    C(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, n, s, o) {
    if (s >= 1) return;
    const i = t.view.content.cloneNode(!0), r = Xn(n, o), a = _(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Yt(r.x, r.y, r.scale) });
    H(a, 1 - s), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, n, s, o, i) {
    const r = `${String(t.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}|${i?.key ?? ""}`, a = this.placements.get(r);
    if (a) return a;
    const l = /* @__PURE__ */ new Map();
    this.placements.set(r, l);
    const c = n >= 0 ? t.scene.scene.steps[n] : void 0, h = c?.callout ?? [];
    if (h.length === 0) return l;
    const u = t.view, d = { step: n, frame: i?.frame ?? null }, f = i ? qn(u.bounds({ kind: "all" }, d), o) : s, p = (y) => {
      const w = Tn(f, o, y.x, y.y);
      return { x: w.x, y: w.y, width: y.width * f.zoom, height: y.height * f.zoom };
    }, g = u.obstacles(n, d), m = {
      rects: g.rects.map(p),
      lines: g.lines.map((y) => y.map((w) => Tn(f, o, w.x, w.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && m.rects.push({ x: 0, y: 0, width: Math.min(this.width, xt.titleMax + 40), height: xt.titleY + 44 });
    const b = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, v = [], x = (c?.focus ?? []).flatMap((y) => {
      const w = u.anchor(y, d);
      return w ? [p(w)] : [];
    });
    return h.forEach((y, w) => {
      const M = u.anchor(y.at, d);
      if (!M) return;
      const O = p(M), S = this.hud.place(y.text, O, m, v, b, x);
      v.push({ bubble: { x: O.x + O.width / 2 + S.dx, y: O.y + O.height / 2 + S.dy, width: S.width, height: S.height }, leader: this.hud.leader(O, S) }), l.set(`callout:${String(n)}:${String(w)}`, S);
    }), l;
  }
  screenObstacles(t, n, s, o, i) {
    const r = t.obstacles(n.step, n), a = {
      rects: r.rects.map((l) => {
        const c = Tn(s, o, l.x, l.y);
        return { x: c.x, y: c.y, width: l.width * s.zoom, height: l.height * s.zoom };
      }),
      lines: r.lines.map((l) => l.map((c) => Tn(s, o, c.x, c.y)))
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
      const r = Tn(s.camera, s.viewport, i.x, i.y);
      this.hud.drawNote(s.frame, { x: r.x, y: r.y, width: i.width * s.camera.zoom, height: i.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Di(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function Mc(e) {
  if (!lM.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function Sc(e) {
  if (!cM.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function dM(e, t) {
  if (!(e instanceof gi)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function fM(e, t, n, s) {
  if (!(e instanceof gi)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, n, s);
}
function pM(e, t, n, s = {}) {
  return new gi(e, t, n, s, ra(n));
}
function gM(e, t, n, s = {}) {
  return new gi(e, t, n, s);
}
function _M(e, t, n = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return gM(pd(e.ownerDocument), e, t, n);
}
function Mr(e, t) {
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
    for (let o = 0; o < n.length && s; o++) s = o in n && Mr(n[o], t);
  else {
    const o = Object.getPrototypeOf(n);
    if (o !== Object.prototype && o !== null) s = !1;
    else for (const i of Object.keys(n)) if (!Mr(n[i], t)) {
      s = !1;
      break;
    }
  }
  return t.delete(n), s;
}
function mM(e) {
  return Mr(e, /* @__PURE__ */ new Set()) ? JSON.stringify(e) : null;
}
const bM = 900;
function Fi(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function Wi() {
  return [...Us.keys()];
}
function yM(e) {
  const t = [];
  if (!Fi(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = e.template;
  if (typeof n != "string")
    t.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Mt(Wi())}.` });
  else if (!Us.has(n)) {
    const s = si.includes(n), o = s ? void 0 : fe(n, Wi());
    t.push({
      path: "template",
      message: s ? `The template ${E(n)} is not drawn by this build of the library.` : `Unknown template ${E(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${Mt(Wi())}.`
    });
  }
  if (!Fi(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in e.data && t.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(e))
    xM.has(s) || t.push({ path: Be([s]), message: `A visual has no field ${E(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${E(s)} into "data" if it belongs to the scene, or remove it.` });
  return Fi(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function vM(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const wM = /* @__PURE__ */ new Set(["template", "steps"]), xM = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function kM(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), n = t?.[1] ?? "", s = t?.[2] ?? "";
  return wM.has(n) ? e : n === "" ? `data${e}` : `data.${n}${s}`;
}
function Gi(e) {
  return e.map((t) => ({ ...t, path: kM(t.path) }));
}
const _c = /* @__PURE__ */ new WeakMap();
function Ec(e) {
  const t = e.warnings.map((n) => ({ ...n }));
  return e.ok ? { ok: !0, value: structuredClone(e.value), warnings: t } : { ok: !1, issues: e.issues.map((n) => ({ ...n })), warnings: t };
}
function gd(e) {
  if (typeof e != "object" || e === null) return Hi(e);
  const t = mM(e);
  if (t === null) return Hi(e);
  const n = _c.get(e);
  if (n && n.key === t) return Ec(n.result);
  const s = Hi(e);
  let o;
  try {
    o = Ec(s);
  } catch {
    return s;
  }
  return _c.set(e, { key: t, result: o }), s;
}
function Hi(e) {
  const t = yM(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const n = od(vM(e));
  return n.ok ? { ok: !0, value: n.value, warnings: Gi(n.warnings) } : { ok: !1, issues: Gi(n.issues), warnings: Gi(n.warnings) };
}
function $M(e, t, n, s) {
  const o = gd(n);
  if (!o.ok) throw new _r(o.issues, o.warnings);
  const i = s.theme, r = pM(e, t, o.value, { theme: i, step: -1 }), a = s.onSelect;
  typeof a == "function" && dM(r, (c) => a(c));
  const l = s.fullLength === !0 ? null : bM;
  return {
    viz: r,
    goTo(c, h) {
      fM(r, c, h.animate, l);
    },
    destroy() {
      r.destroy();
    }
  };
}
function EM(e, t, n) {
  const s = gd(e);
  if (!s.ok) throw new _r(s.issues, s.warnings);
  const o = ra(s.value), i = n ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const l = i >= 0 ? o.at(i).step : -1;
  return Z$(r.scene, a, { index: i, step: l, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function OM(e, t, n) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return $M(pd(e.ownerDocument), e, t, n);
}
export {
  _r as VizValidationError,
  _M as createViz,
  EM as describeElement,
  SM as listSteps,
  OM as mount,
  od as validateScene,
  gd as validateVisual
};
