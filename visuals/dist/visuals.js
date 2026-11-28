const Rl = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Xt(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Rl.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class rr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(jr([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(jr([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new rr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function jr(t, e, n) {
  const s = { path: Xt(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class Aa extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function Il(t, e) {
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
function Fe(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Ge(t, e, n) {
  return t + (e - t) * n;
}
function ut(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Cl = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], jl = ["insert", "update", "delete", "addColumn", "removeColumn"], Me = {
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
function ir(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Cl) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of jl) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Ll = ir();
function Pa(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? Ll, r = t.some((y) => y.timing.at === "lead") ? Me.lead : 0, i = t.some((y) => y.kind === "appear") ? r + Me.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, h = i, u = !0;
  for (const y of t) {
    const k = y.timing;
    switch (k.at) {
      case "lead":
        a.set(y.id, { seed: y, start: 0, duration: Me.lead });
        break;
      case "t0":
        a.set(y.id, { seed: y, start: r, duration: k.duration });
        break;
      case "t1":
        a.set(y.id, { seed: y, start: i, duration: k.duration });
        break;
      case "mover":
        a.set(y.id, { seed: y, start: i, duration: k.segments.reduce((M, O) => M + O.duration, 0) });
        break;
      case "message":
        a.set(y.id, { seed: y, start: c, duration: k.duration }), c += k.duration;
        break;
      case "packet":
        !u && !k.withPrevious && (l = h), u = !1, a.set(y.id, { seed: y, start: l, duration: k.duration }), h = Math.max(h, l + k.duration);
        break;
    }
  }
  for (const [y, k] of n) {
    const M = a.get(y);
    M && (M.start = k);
  }
  const d = /* @__PURE__ */ new Map(), f = (y, k) => {
    y !== null && d.set(y, Math.min(d.get(y) ?? 1 / 0, k));
  };
  for (const y of a.values()) {
    const k = y.seed.timing;
    if ((k.at === "packet" || k.at === "message") && f(k.arrives ?? null, y.start + y.duration), k.at === "mover") {
      let M = y.start;
      for (const O of k.segments) {
        M += O.duration;
        for (const S of O.arrives) f(S, M);
      }
      f(k.self, y.start + y.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const y of a.values()) {
    const k = y.seed.waitFor;
    if (k === void 0) continue;
    const M = d.get(k);
    M !== void 0 && (p.add(y.seed.id), y.duration = Me.wait, n.has(y.seed.id) || (y.start = M));
  }
  if (s === "reduced")
    for (const y of a.values())
      !n.has(y.seed.id) && (y.seed.timing.at === "message" || p.has(y.seed.id)) && (y.start = r), y.duration = Me.reduced;
  const m = (y) => o.get(y.kind) ?? 1e3, b = [...a.values()].sort((y, k) => y.start - k.start || m(y.seed) - m(k.seed) || y.seed.stepOrder - k.seed.stepOrder || y.seed.sceneOrder - k.seed.sceneOrder || Nl(y.seed.id, k.seed.id)).map((y) => ({ id: y.seed.id, kind: y.seed.kind, targets: [...y.seed.targets], start: y.start, duration: y.duration }));
  let g = 0, w = 1 / 0, x = -1 / 0;
  for (const y of b)
    g = Math.max(g, y.start + y.duration), a.get(y.id)?.seed.timing.at === "packet" && (w = Math.min(w, y.start), x = Math.max(x, y.start + y.duration));
  return {
    motion: s,
    actions: b,
    byId: new Map(b.map((y) => [y.id, y])),
    runEnd: g,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: x }
  };
}
function Nl(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function lt(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Fe((e - t.start) / t.duration) : 1;
}
function Zl(t, e, n) {
  const s = t.runEnd, o = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < o ? (n - e.start) / e.duration : null;
  const { p0: r, p1: i } = t.packetSpan, a = s + Me.pause;
  if (n < a) return null;
  const c = i - r + Me.pause, l = Math.floor((n - a) / c), h = n - (a + l * c), u = e.start - r;
  return h >= u && h < u + e.duration ? (h - u) / e.duration : null;
}
function Dl(t) {
  return t === "reduced" ? Me.reduced : Me.leave;
}
function un(t, e) {
  return 1 - Fe(t / (e === "reduced" ? Me.reduced : Me.leave));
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
}, at = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Po(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function Lr(t, e = "|") {
  return t.map((n) => Na(n)).join(e);
}
function Ro(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class Fl {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function ar(t) {
  return new Fl(t);
}
function Wl(t) {
  return t == null;
}
function cr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function Gl(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function en(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Ra(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function Lt(t) {
  return Ra(t._zod.def) ?? t._zod.def.shape;
}
function Ia(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return en(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Ca(t, e, n) {
  e in t ? en(t, e, n) : t[e] = n;
}
function dn(t, e, n, s) {
  const o = Lt(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? Ia(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : Ca(t, r, s ? s(i.value, r) : i.value));
  }
}
function Hl(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? Ia(t, n, () => e[n]) : Ca(t, n, s.value));
  }
}
function dt(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function Ul(t) {
  return JSON.stringify(t);
}
function Bl(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const ja = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Ps(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const Vl = /* @__PURE__ */ ar(() => {
  if (kt.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function zn(t) {
  if (Ps(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Ps(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function La(t) {
  return zn(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Xl = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function On(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function tn(t, e, n) {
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
function Na(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function Yl(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const Za = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, ql = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Jl(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return dn(r, t, Ks(t, e)), tn(t, dt(n, { shape: r, checks: [] }));
}
function Ks(t, e) {
  const n = Lt(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function Kl(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(Ks(t, e)), i = {};
  return dn(i, t, Reflect.ownKeys(Lt(t)).filter((a) => !r.has(a))), tn(t, dt(n, { shape: i, checks: [] }));
}
function Ql(t, e) {
  if (!zn(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = Lt(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return tn(t, dt(t._zod.def, { shape: Da(t, e) }));
}
function Da(t, e) {
  const n = {};
  return dn(n, t, Reflect.ownKeys(Lt(t))), Hl(n, e), n;
}
function eh(t, e) {
  if (!zn(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return tn(t, dt(t._zod.def, { shape: Da(t, e) }));
}
function th(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  dn(n, t, Reflect.ownKeys(Lt(t))), dn(n, e, Reflect.ownKeys(Lt(e)));
  const s = dt(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return tn(t, s);
}
function Nr(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Ks(e, n)) : void 0, c = {};
  return dn(c, e, Reflect.ownKeys(Lt(e)), t && ((l, h) => a && !a.has(h) ? l : new t({ type: "optional", innerType: l }))), tn(e, dt(e._zod.def, { shape: c, checks: [] }));
}
function nh(t, e, n) {
  const s = n ? new Set(Ks(e, n)) : void 0, o = {};
  return dn(o, e, Reflect.ownKeys(Lt(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), tn(e, dt(e._zod.def, { shape: o }));
}
function Ct(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function sh(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function $n(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function jn(t) {
  return typeof t == "string" ? t : t?.message;
}
function Zr(t) {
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
function Io(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function qt(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : jn(t.inst?._zod.def?.error?.(t)) ?? jn(r?.(t)) ?? jn(e?.error?.(t)) ?? jn(n.customError?.(t)) ?? jn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const oh = /[\uD800-\uDBFF]/;
function lr(t) {
  const e = t.length;
  if (!oh.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function hr(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function rh(t) {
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
function es(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function ih(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : ah(t, n, s.value);
  }
}
function Jt(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Fa(t, e, n) {
  return Jt(t, e, n, !1);
}
function Wa(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Jt(this, n, s(this));
      },
      set(o) {
        Jt(this, n, o);
      }
    });
  }
  return e;
}
function ah(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : Jt(this, e, n.bind(this));
    },
    set(s) {
      Jt(this, e, s);
    }
  });
}
function ch(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let fo, Gt = !1;
const lh = {
  configurable: !0,
  get() {
    Gt = !0;
  }
};
function ve(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && fo !== t._zod) {
    fo = void 0;
    return;
  }
  fo = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, lh);
      const o = Gt;
      Gt = !1;
      try {
        const r = n(this);
        return Gt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r }), Gt = Gt || o, r;
      } catch (r) {
        throw delete this[e], Gt = Gt || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function hh(t, e, n, s) {
  const o = ch(t, e);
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
const uh = "~constantCatch";
function dh(t) {
  const e = () => t;
  return e[uh] = !0, e;
}
var Dr;
const po = { value: void 0, enumerable: !1 };
let Fr = "captureStackTrace" in Error ? Error : null;
function fh(t) {
  const e = Fr;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return Fr = null, new t();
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
function I(t, e, n, s) {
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
      po.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", po);
      } finally {
        po.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), b = d._zod.constr.prototype;
      let g = m;
      for (; g && g !== b; )
        g = Object.getPrototypeOf(g);
      const w = g ?? m;
      a.has(w) || (a.add(w), ih(w, i));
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
    const f = s?.Parent ? fh(h) : this;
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
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(u, "name", { value: t }), u;
}
class ln extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Ga extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Dr = globalThis).__zod_globalConfig ?? (Dr.__zod_globalConfig = {});
const kt = globalThis.__zod_globalConfig;
function Rt(t) {
  return t && Object.assign(kt, t), kt;
}
function ph() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Ro, 2)), t.message;
}
function mh(t) {
  this._zod.message = t;
}
const gh = {
  get: ph,
  set: mh,
  enumerable: !0,
  configurable: !0
}, mo = { value: void 0, enumerable: !1 }, Wr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), bh = (t, e) => {
  t.name = "$ZodError", mo.value = e, Object.defineProperty(t, "issues", mo), mo.value = void 0, Object.defineProperty(t, "message", gh);
  const n = Object.getPrototypeOf(t);
  Wr.has(n) || (Wr.add(n), Object.defineProperty(n, "toString", {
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
}, vh = I("$ZodError", bh);
function yh(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function wh(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? yh(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function xh(t, e = (n) => n.message) {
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
function Qs(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const ur = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new ln();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => qt(l, i, Rt())));
      throw ja(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, dr = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => qt(l, i, Rt())));
      throw ja(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, fr = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new ln();
  return r.issues.length ? Ha(t, r.issues, o) : { success: !0, data: r.value };
};
function Ha(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => qt(o, n, Rt()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const pr = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? Ha(t, r.issues, o) : { success: !0, data: r.value };
}, kh = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), $h = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Mh = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== kh)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Sh(t, e, n);
});
function Sh(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[$h] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new ln();
  return r.issues.length === 0;
}
const _h = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Eh = (t) => {
  const e = ur(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, Qs(n, i));
  };
  return n;
}, zh = (t) => {
  const e = ur(t), n = (s, o, r, i) => e(s, o, r, Qs(n, i));
  return n;
}, Oh = (t) => {
  const e = dr(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, Qs(n, i));
  };
  return n;
}, Th = (t) => {
  const e = dr(t), n = async (s, o, r, i) => await e(s, o, r, Qs(n, i));
  return n;
}, Ah = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return fr(t)(e, n, o);
}, Ph = (t) => (e, n, s) => fr(t)(e, n, s), Rh = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return pr(t)(e, n, o);
}, Ih = (t) => async (e, n, s) => pr(t)(e, n, s), Ch = /^[cC][0-9a-z]{6,}$/, jh = /^[0-9a-z]+$/, Lh = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Nh = /^[0-9a-vA-V]{20}$/, Zh = /^[A-Za-z0-9]{27}$/, Dh = /^[a-zA-Z0-9_-]{21}$/;
function Fh(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const Wh = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Gh = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Gr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Hh = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Uh = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Bh() {
  return new RegExp(Uh, "u");
}
const Vh = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Xh = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Yh = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, qh = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Jh = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Kh = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Qh = /^https?$/, eu = /^\+[1-9]\d{6,14}$/, Ua = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function tu(t) {
  return new RegExp(`^${t}$`);
}
const nu = /* @__PURE__ */ tu(Ua);
function Co(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function su(t) {
  return new RegExp(`^${Co(t)}$`);
}
function ou(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Co({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Co({ precision: t.precision })}` : n;
  return new RegExp(`^${Ua}T(?:${s})$`);
}
const ru = /^[\s\S]{0,}$/, iu = /^-?\d+$/, mr = /^-?\d+(?:\.\d+)?$/, au = /^(?:true|false)$/i, cu = /^null$/i, lu = /^[^A-Z]*$/, hu = /^[^a-z]*$/, ht = /* @__PURE__ */ I("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), gr = (t) => {
  const e = t.value;
  return !Wl(e) && e.length !== void 0;
}, Rs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Ba = /* @__PURE__ */ I("$ZodCheckLessThan", (t, e) => {
  ht.init(t, e);
  const n = Rs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: Rs[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Va = /* @__PURE__ */ I("$ZodCheckGreaterThan", (t, e) => {
  ht.init(t, e);
  const n = Rs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: Rs[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), uu = /* @__PURE__ */ I("$ZodCheckMultipleOf", (t, e) => {
  ht.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : Gl(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), du = /* @__PURE__ */ I("$ZodCheckNumberFormat", (t, e) => {
  ht.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = Za[e.format];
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
}), fu = /* @__PURE__ */ I("$ZodCheckMaxLength", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = gr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? lr(o) : r) <= e.maximum)
      return;
    const a = hr(o);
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
}), pu = /* @__PURE__ */ I("$ZodCheckMinLength", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = gr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? lr(o) : r) >= e.minimum)
      return;
    const a = hr(o);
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
}), mu = /* @__PURE__ */ I("$ZodCheckLengthEquals", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = gr), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? lr(o) : r;
    if (i === e.length)
      return;
    const a = hr(o), c = i > e.length;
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
}), eo = /* @__PURE__ */ I("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  ht.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (o) => {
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
}), gu = /* @__PURE__ */ I("$ZodCheckRegex", (t, e) => {
  eo.init(t, e), t._zod.check = (n) => {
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
}), bu = /* @__PURE__ */ I("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = lu), eo.init(t, e);
}), vu = /* @__PURE__ */ I("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = hu), eo.init(t, e);
}), yu = /* @__PURE__ */ I("$ZodCheckIncludes", (t, e) => {
  ht.init(t, e);
  const n = On(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), wu = /* @__PURE__ */ I("$ZodCheckStartsWith", (t, e) => {
  ht.init(t, e);
  const n = new RegExp(`^${On(e.prefix)}.*`);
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
}), xu = /* @__PURE__ */ I("$ZodCheckEndsWith", (t, e) => {
  ht.init(t, e);
  const n = new RegExp(`.*${On(e.suffix)}$`);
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
}), ku = /* @__PURE__ */ I("$ZodCheckOverwrite", (t, e) => {
  ht.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class $u {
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
const Mu = {
  major: 4,
  minor: 6,
  patch: 7
}, Se = /* @__PURE__ */ I("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Mu;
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
      let h = Ct(a), u;
      for (const d of c) {
        if (d._zod.def.when) {
          if (sh(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new ln();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Io(a.issues, f, t), h || (h = Ct(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Io(a.issues, f, t), h || (h = Ct(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, i = (a, c, l) => {
      if (Ct(a))
        return a.aborted = !0, a;
      const h = r(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new ln();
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
          throw new ln();
        return l.then((h) => r(h, o, c));
      }
      return r(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Fa(this, "~standard", Ya(this));
  },
  set "~standard"(t) {
    Jt(this, "~standard", t);
  }
}), Xa = (t, e) => t.issues.length ? { issues: t.issues.map((n) => qt(n, e, Rt())) } : { value: t.value };
async function Su(t, e) {
  const n = { async: !0 };
  return Xa(await t._zod.run({ value: e, issues: [] }, n), n);
}
function Ya(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return Xa(s, n);
      } catch {
      }
      return Su(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const br = /* @__PURE__ */ I("$ZodString", (t, e) => {
  Se.init(t, e), t._zod.pattern = e.pattern ?? ru, t._zod.parse = (n, s) => {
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
}), _e = /* @__PURE__ */ I("$ZodStringFormat", (t, e) => {
  eo.init(t, e), br.init(t, e);
}), _u = /* @__PURE__ */ I("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = Gh), _e.init(t, e);
}), Eu = /* @__PURE__ */ I("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = Gr(s));
  } else
    e.pattern ?? (e.pattern = Gr());
  _e.init(t, e);
}), zu = /* @__PURE__ */ I("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = Hh), _e.init(t, e);
}), qa = 1, Is = 2;
function Ja(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Ou(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Ja(t) || Is : Tu(t, e);
}
function Tu(t, e) {
  if (!e.normalize && e.protocol?.source === Qh.source && !/^https?:\/\//i.test(t))
    return qa;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? Is;
    }
    return new URL(t);
  } catch {
    return Is;
  }
}
const Au = /[\t\n\r]/g;
function Hr(t) {
  return t.replace(Au, "");
}
function Pu(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Ru(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Iu = /* @__PURE__ */ I("$ZodURL", (t, e) => {
  _e.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Ou(s, e);
      if (o === qa) {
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
      if (o === Is) {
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
        n.value = Hr(s);
        return;
      }
      e.hostname && !Pu(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Ru(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : Hr(s);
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
}), Cu = /* @__PURE__ */ I("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = Bh()), _e.init(t, e);
}), ju = /* @__PURE__ */ I("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? Dh : Fh(e.length)), _e.init(t, e);
}), Lu = /* @__PURE__ */ I("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Ch), _e.init(t, e);
}), Nu = /* @__PURE__ */ I("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = jh), _e.init(t, e);
}), Zu = /* @__PURE__ */ I("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Lh), _e.init(t, e);
}), Du = /* @__PURE__ */ I("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = Nh), _e.init(t, e);
}), Fu = /* @__PURE__ */ I("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = Zh), _e.init(t, e);
}), Wu = /* @__PURE__ */ I("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = ou(e)), _e.init(t, e);
}), Gu = /* @__PURE__ */ I("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = nu), _e.init(t, e);
}), Hu = /* @__PURE__ */ I("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = su(e)), _e.init(t, e);
}), Uu = /* @__PURE__ */ I("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = Wh), _e.init(t, e);
}), Bu = /* @__PURE__ */ I("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = Vh), _e.init(t, e);
}), Vu = /^[0-9a-fA-F:.]+$/;
function Ka(t) {
  return Vu.test(t) ? Ja(`http://[${t}]`) : !1;
}
const Xu = /* @__PURE__ */ I("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Xh), _e.init(t, e), t._zod.check = (n) => {
    Ka(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Yu = /* @__PURE__ */ I("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = Yh), _e.init(t, e);
});
function qu(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : Ka(n);
}
const Ju = /* @__PURE__ */ I("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = qh), _e.init(t, e), t._zod.check = (n) => {
    qu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Qa(t) {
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
const ec = /^[0-9a-zA-Z+/]*={0,2}$/, Ku = /* @__PURE__ */ I("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = ec), _e.init(t, e), t._zod.check = (n) => {
    Qa(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), vr = /^[A-Za-z0-9_-]*$/;
function Qu(t) {
  if (!vr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Qa(n);
}
const ed = /* @__PURE__ */ I("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = vr), _e.init(t, e), t._zod.check = (n) => {
    Qu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), td = /* @__PURE__ */ I("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = eu), _e.init(t, e);
});
function nd(t, e = null) {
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
const sd = /* @__PURE__ */ I("$ZodJWT", (t, e) => {
  _e.init(t, e), t._zod.check = (n) => {
    nd(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), tc = /* @__PURE__ */ I("$ZodNumber", (t, e) => {
  Se.init(t, e), t._zod.pattern = mr, t._zod.parse = (n, s) => {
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
}), od = /* @__PURE__ */ I("$ZodNumberFormat", (t, e) => {
  du.init(t, e), tc.init(t, e);
}), rd = /* @__PURE__ */ I("$ZodBoolean", (t, e) => {
  Se.init(t, e), t._zod.pattern = au, t._zod.parse = (n, s) => {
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
}), id = /* @__PURE__ */ I("$ZodNull", (t, e) => {
  Se.init(t, e), t._zod.pattern = cu, t._zod.values = /* @__PURE__ */ new Set([null]), t._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: t
    }), n;
  };
}), ad = /* @__PURE__ */ I("$ZodUnknown", (t, e) => {
  Se.init(t, e), t._zod.parse = (n) => n;
}), cd = /* @__PURE__ */ I("$ZodNever", (t, e) => {
  Se.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function ld(t, e) {
  const n = Zr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of Zr(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const h = r.issues.length;
          return l._zod.check(r), r.issues[h].continue = !1, Io(r.issues, h, t), r;
        }
    }
    return o(r, i);
  };
}
const hd = (t) => Array.isArray(t) ? t.length : -1;
function Ur(t, e, n) {
  t.issues.length && e.issues.push(...$n(n, t.issues)), e.value[n] = t.value;
}
const ud = /* @__PURE__ */ I("$ZodArray", (t, e) => {
  Se.init(t, e);
  const n = kt.memoizer;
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
        i.push(h.then((u) => Ur(u, s, c)));
      else if (Ur(h, s, c), a && h.issues.length !== 0 && Ct(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, ld(t, hd);
});
function Cs(t, e, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      e.issues.push(...$n(n, t.issues));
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
const dd = [];
function nc(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : dd, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = Yl(t.shape);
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
function sc(t, e, n, s, o, r, i) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, u = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (Ct(n, f))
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
    m instanceof Promise ? t.push(m.then((b) => Cs(b, n, p, e, u, d))) : Cs(m, n, p, e, u, d);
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
const fd = /* @__PURE__ */ I("$ZodObject", (t, e) => {
  Se.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(e, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = ar(() => nc(e));
  ve(t, "propValues", (l) => {
    const h = l.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || en(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const r = Ps, i = e.catchall;
  let a;
  const c = kt.memoizer;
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
    for (const b of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (Ct(l, m))
          break;
        m = l.issues.length;
      }
      if (b === "__proto__")
        continue;
      const g = f[b], w = g._zod.optin, x = g._zod.optout, y = g._zod.run({ value: u[b], issues: [] }, h);
      y instanceof Promise ? d.push(y.then((k) => Cs(k, l, b, u, w, x))) : Cs(y, l, b, u, w, x);
    }
    return i ? sc(d, u, l, h, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), pd = /* @__PURE__ */ I("$ZodObjectJIT", (t, e) => {
  fd.init(t, e);
  const n = t._zod.parse, s = ar(() => nc(e)), o = kt.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, b = new $u(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), g = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`, w = (k, M) => `
          let ${k}_ab = false;
          for (let i = 0; i < ${k}.issues.length; i++) {
            const iss = ${k}.issues[i];
            iss.path = iss.path ? [${M}, ...iss.path] : [${M}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${k}_ab = true;
          }
          if (${k}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    b.write("const input = payload.value;");
    const x = /* @__PURE__ */ Object.create(null);
    let y = 0;
    for (const k of p.allKeys)
      x[k] = `key_${y++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const k of p.allKeys) {
      if (k === "__proto__")
        continue;
      const M = x[k], O = typeof k == "symbol" ? `syms[${m.indexOf(k)}]` : Ul(k), S = `${O} in input`, A = f[k], E = A?._zod?.optin, R = E !== void 0, U = A?._zod?.optout === "optional";
      if (b.write(`const ${M} = ${g(O)};`), R && U) {
        const F = E === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        b.write(`
        const ${M}_present = ${S};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${w(M, O)}
          }

          if (${F}) {
            newResult[${O}] = ${M}.value;
          }
        }

      `);
      } else R ? (b.write(`
        if (${M}.issues.length) {${w(M, O)}
        }
      `), E === "defaulted" ? b.write(`newResult[${O}] = ${M}.value;`) : b.write(`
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
  let i;
  const a = Ps, c = !kt.jitless, h = c && Vl.value, u = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), u ? sc([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function Br(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !Ct(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => qt(i, s, Rt())))
  }), e);
}
const md = /* @__PURE__ */ I("$ZodUnion", (t, e) => {
  Se.init(t, e), ve(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), ve(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), ve(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), ve(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => cr(r.source)).join("|")})$`);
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
    return r ? Promise.all(i).then((a) => Br(a, s, t, o)) : Br(i, s, t, o);
  };
}), gd = /* @__PURE__ */ I("$ZodIntersection", (t, e) => {
  Se.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => Vr(n, c, l)) : Vr(n, r, i);
  };
});
function jo(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (zn(t) && zn(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((r) => n.indexOf(r) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = jo(t[r], e[r]);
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
      const o = t[s], r = e[s], i = jo(o, r);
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
function Vr(t, e, n) {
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
  const c = jo(e.value, n.value);
  if (!c.valid) {
    if (Ct(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const bd = /* @__PURE__ */ I("$ZodRecord", (t, e) => {
  Se.init(t, e);
  const n = kt.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!zn(r))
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
              issues: u.issues.map((p) => qt(p, o, Rt())),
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
            p.issues.length && s.issues.push(...$n(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...$n(h, f.issues)), s.value[d] = f.value);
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
        if (typeof l == "string" && mr.test(l) && h.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => qt(p, o, Rt())),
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
          p.issues.length && s.issues.push(...$n(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...$n(l, f.issues)), s.value[d] = f.value);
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
}), vd = /* @__PURE__ */ I("$ZodEnum", (t, e) => {
  Se.init(t, e);
  const n = Po(e.entries), s = new Set(n);
  t._zod.values = s, ve(t, "pattern", (o) => {
    const r = Po(o.def.entries).filter((i) => Xl.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => On(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), o;
  };
}), yd = /* @__PURE__ */ I("$ZodLiteral", (t, e) => {
  Se.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ve(t, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? On(r) : r ? On(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: r,
      inst: t
    }), s;
  };
}), wd = /* @__PURE__ */ I("$ZodTransform", (t, e) => {
  Se.init(t, e), t._zod.optin = "optional", kt.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ga(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new ln();
    return n.value = o, n;
  };
});
function Xr(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const oc = /* @__PURE__ */ I("$ZodOptional", (t, e) => {
  Se.init(t, e), ve(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ve(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), ve(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${cr(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => Xr(n, r)) : Xr(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), xd = /* @__PURE__ */ I("$ZodExactOptional", (t, e) => {
  oc.init(t, e), ve(t, "values", (n) => n.def.innerType._zod.values), ve(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), kd = /* @__PURE__ */ I("$ZodNullable", (t, e) => {
  Se.init(t, e), ve(t, "optin", (n) => n.def.innerType._zod.optin), ve(t, "optout", (n) => n.def.innerType._zod.optout), ve(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${cr(s.source)}|null)$`) : void 0;
  }), ve(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), $d = /* @__PURE__ */ I("$ZodDefault", (t, e) => {
  Se.init(t, e), t._zod.optin = "defaulted", ve(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Yr(r, e)) : Yr(o, e);
  };
});
function Yr(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Md = /* @__PURE__ */ I("$ZodPrefault", (t, e) => {
  Se.init(t, e), t._zod.optin = "defaulted", ve(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Sd = /* @__PURE__ */ I("$ZodNonOptional", (t, e) => {
  Se.init(t, e), ve(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => qr(r, t)) : qr(o, t);
  };
});
function qr(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function Jr(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => qt(o, s, Rt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const _d = /* @__PURE__ */ I("$ZodCatch", (t, e) => {
  Se.init(t, e), ve(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ve(t, "optout", (n) => n.def.innerType._zod.optout), ve(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => Jr(n, r, e, s)) : Jr(n, o, e, s);
  };
}), Ed = /* @__PURE__ */ I("$ZodPipe", (t, e) => {
  Se.init(t, e), ve(t, "values", (n) => n.def.in._zod.values), ve(t, "optin", (n) => n.def.in._zod.optin), ve(t, "optout", (n) => n.def.out._zod.optout), ve(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const r = e.out._zod.run(n, s);
      return r instanceof Promise ? r.then((i) => as(i, e.in, s)) : as(r, e.in, s);
    }
    const o = e.in._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => as(r, e.out, s)) : as(o, e.out, s);
  };
});
function as(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const zd = /* @__PURE__ */ I("$ZodReadonly", (t, e) => {
  Se.init(t, e), ve(t, "propValues", (n) => n.def.innerType._zod.propValues), ve(t, "values", (n) => n.def.innerType._zod.values), ve(t, "optin", (n) => n.def.innerType?._zod?.optin), ve(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(Kr) : Kr(o);
  };
});
function Kr(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Od = /* @__PURE__ */ I("$ZodCustom", (t, e) => {
  ht.init(t, e), Se.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => Qr(r, n, s, t));
    Qr(o, n, s, t);
  };
});
function Qr(t, e, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), e.issues.push(es(o));
  }
}
class Td extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Lo = "~memo", ei = [];
function rc(t) {
  return t !== null && typeof t == "object";
}
function go(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const ic = /* @__PURE__ */ new WeakMap(), Hn = 0, ks = 1, Xn = 2;
function $s(t, e, n) {
  const s = ic.get(t);
  if (s !== void 0)
    return s ? Xn : Hn;
  if (e.has(t))
    return Xn;
  e.add(t);
  let o = Hn;
  const r = (h) => {
    if (o !== Xn && h?._zod) {
      const u = $s(h, e);
      u > o && (o = u);
    }
  }, i = (h, u) => {
    let d = Hn;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? ks : p.value?._zod ? $s(p.value, e) : Hn;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const h = Ra(c);
      a(h ? i(h) : ks), r(c.catchall);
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
      a(h ? $s(h, e) : ks);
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
  return e.delete(t), Ad(t, o);
}
function Ad(t, e) {
  return e !== ks && ic.set(t, e === Xn), e;
}
function Pd(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let cs;
const ls = [], Rd = {
  alloc(t, e, n) {
    const s = cs;
    if (!s)
      return n;
    cs = void 0;
    const o = { value: n, issues: null };
    return s.set(e.value, o), ls.push(o), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (o, r) => {
        if (r.direction !== "backward" && Cd(r, o.value))
          throw new Td();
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
          const g = $s(t, /* @__PURE__ */ new Set());
          if (g === Hn)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          g === Xn || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!rc(h))
          return i(c, l);
        let u = l[Lo];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Lo] = u);
        let d;
        o === l ? d = r : (d = Pd(u, t), o = l, r = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...go(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        cs = d;
        const p = ls.length, m = i(c, l);
        cs = void 0;
        const b = ls.length > p ? ls.pop() : void 0;
        return m instanceof Promise ? m.then((g) => (b && (b.issues = g.issues.length ? go(g.issues) : ei), g)) : (b && (b.issues = m.issues.length ? go(m.issues) : ei), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Id() {
  return Rd;
}
function Cd(t, e) {
  const n = t[Lo]?.backEdges;
  return n !== void 0 && rc(e) && n.has(e);
}
const jd = () => {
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
        const i = o(r.expected), a = rh(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${Na(r.values[0])}` : `Invalid option: expected one of ${Lr(r.values, "|")}`;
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
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${Lr(r.keys, ", ")}`;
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
function Ld() {
  return {
    localeError: jd()
  };
}
var ti;
class Nd {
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
function Zd() {
  return new Nd();
}
(ti = globalThis).__zod_globalRegistry ?? (ti.__zod_globalRegistry = Zd());
const Un = globalThis.__zod_globalRegistry;
function ac(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Dd(t, e) {
  return new t(ac({ type: "string", ...ee(e) }));
}
// @__NO_SIDE_EFFECTS__
function Fd(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Wd(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gd(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hd(t, e) {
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
function Ud(t, e) {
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
function Bd(t, e) {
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
function Vd(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xd(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Yd(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qd(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Jd(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Kd(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Qd(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ef(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function tf(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function nf(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sf(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function of(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rf(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function af(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function cf(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function lf(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hf(t, e) {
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
function uf(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function df(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ff(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function pf(t, e) {
  return new t(ac({ type: "number", checks: [], ...ee(e) }));
}
// @__NO_SIDE_EFFECTS__
function mf(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gf(t, e) {
  return new t({
    type: "boolean",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bf(t, e) {
  return new t({
    type: "null",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vf(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function yf(t, e) {
  return new t({
    type: "never",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ni(t, e) {
  return new Ba({
    check: "less_than",
    ...ee(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function bo(t, e) {
  return new Ba({
    check: "less_than",
    ...ee(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function si(t, e) {
  return new Va({
    check: "greater_than",
    ...ee(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function vo(t, e) {
  return new Va({
    check: "greater_than",
    ...ee(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function oi(t, e) {
  return new uu({
    check: "multiple_of",
    ...ee(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function cc(t, e) {
  return new fu({
    check: "max_length",
    ...ee(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function js(t, e) {
  return new pu({
    check: "min_length",
    ...ee(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function lc(t, e) {
  return new mu({
    check: "length_equals",
    ...ee(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function wf(t, e) {
  return new gu({
    check: "string_format",
    format: "regex",
    ...ee(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function xf(t) {
  return new bu({
    check: "string_format",
    format: "lowercase",
    ...ee(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kf(t) {
  return new vu({
    check: "string_format",
    format: "uppercase",
    ...ee(t)
  });
}
// @__NO_SIDE_EFFECTS__
function $f(t, e) {
  return new yu({
    check: "string_format",
    format: "includes",
    ...ee(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function Mf(t, e) {
  return new wu({
    check: "string_format",
    format: "starts_with",
    ...ee(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Sf(t, e) {
  return new xu({
    check: "string_format",
    format: "ends_with",
    ...ee(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Rn(t) {
  return new ku({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function _f(t) {
  return /* @__PURE__ */ Rn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Ef() {
  return /* @__PURE__ */ Rn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function zf() {
  return /* @__PURE__ */ Rn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Of() {
  return /* @__PURE__ */ Rn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Tf() {
  return /* @__PURE__ */ Rn((t) => Bl(t));
}
// @__NO_SIDE_EFFECTS__
function Af(t, e, n) {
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
function Pf(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...ee(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Rf(t, e) {
  const n = /* @__PURE__ */ If((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(es(o, s.value, n._zod.def));
    else {
      const r = o;
      r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = n), r.continue ?? (r.continue = !n._zod.def.abort), s.issues.push(es(r));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function If(t, e) {
  const n = new ht({
    check: "custom",
    ...ee(e)
  });
  return n._zod.check = t, n;
}
function Yn(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && en(t, s, n[s]);
  return t;
}
function hc(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? Un,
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
function Kt(t, e, n, s, o) {
  const r = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: o }) : e.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function Ne(t, e, n = { path: [], schemaPath: [] }) {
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
    u && (i.ref || (i.ref = u), Ne(u, e, h), e.seen.get(u).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && Yn(i.schema, c), e.io === "input" && nt(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function ri(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function uc(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${ri(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const h = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: h, ref: l + ri(h) };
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
function dc(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    dc(s);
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
const fc = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), ii = ["oneOf", "anyOf"];
function ai(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function No(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!fc.has(i))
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
        const h = l.properties?.[i] ?? ai(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : No(a) ?? { allOf: a };
      en(n, i, c);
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
      const a = ai(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function Cf(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of fc)
    if (o in t)
      return;
  const n = e.filter((o) => ii.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = No(e);
  else {
    const o = n[0], r = ii.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => No([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, Yn(t, s));
}
function pc(t, e) {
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
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : Yn(l, p), Yn(l, h), a._zod.parent === u)
        for (const b in l)
          b === "$ref" || b === "allOf" || b in h || delete l[b];
      if (p.$ref && f.def)
        for (const b in l)
          b === "$ref" || b === "allOf" || b in f.def && JSON.stringify(l[b]) === JSON.stringify(f.def[b]) && delete l[b];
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
        dc(a[1].def ?? a[1].schema);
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
          Cf(l);
    }
  }
  const o = {};
  if (t.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = t.external.uri(a);
  }
  Yn(o, n.defId ? n.schema : n.def ?? n.schema);
  const r = t.metadataRegistry.get(e)?.id;
  r !== void 0 && o.id === r && delete o.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, en(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Ls(e, "input", t.processors),
          output: Ls(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function nt(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return nt(s.element, n);
  if (s.type === "set")
    return nt(s.valueType, n);
  if (s.type === "lazy")
    return nt(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return nt(s.innerType, n);
  if (s.type === "intersection")
    return nt(s.left, n) || nt(s.right, n);
  if (s.type === "record" || s.type === "map")
    return nt(s.keyType, n) || nt(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : nt(s.in, n) || nt(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (nt(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (nt(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (nt(o, n))
        return !0;
    return !!(s.rest && nt(s.rest, n));
  }
  return !1;
}
const jf = (t, e = {}) => (n) => {
  const s = hc({ ...n, processors: e });
  return Ne(t, s), uc(s, t), pc(s, t);
}, Ls = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = hc({ ...o ?? {}, target: r, io: e, processors: n });
  return Ne(t, i), uc(i, t), pc(i, t);
}, Tn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, An = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, ci = (t, e) => {
  Tn(t, "minimum", e), An(t, "maximum", e);
}, mc = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, gc = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, bc = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, vc = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, li = (t, e) => Tn(t, "minimum", e.minimum), hi = (t, e) => An(t, "maximum", e.maximum), ui = (t) => (e, n) => {
  vc(e, n.format);
  const [s, o] = t[n.format];
  Tn(e, "minimum", s), An(e, "maximum", o);
}, Lf = {
  greater_than: (t, e) => Tn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => An(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => mc(t, e.value),
  number_format: ui(Za),
  bigint_format: ui(ql),
  min_length: li,
  max_length: hi,
  length_equals: (t, e) => ci(t, e.length),
  min_size: li,
  max_size: hi,
  size_equals: (t, e) => ci(t, e.size),
  string_format: (t, e) => {
    vc(t, e.format), e.pattern && gc(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => bc(t, e.mime)
};
function xt(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    Lf[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && Tn(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Tn(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && An(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && An(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && mc(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && bc(e, o.mime);
  for (const r of o.patterns ?? [])
    gc(e, r);
  return e;
}
const Nf = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Zf = /* @__PURE__ */ new Map([
  [ec, Jh],
  [vr, Kh]
]), yc = (t) => Zf.get(t) ?? t, Df = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: h } = xt(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = Nf[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(yc);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Ff = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = xt(t);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const g of a)
      Number.isFinite(g) && g !== 0 ? p.add(Math.abs(g)) : Kt(t, e, o, s, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
    const [m, ...b] = p;
    m !== void 0 && (o.multipleOf = m), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((g) => ({ multipleOf: g }))]);
  }
}, Wf = (t, e, n, s) => {
  n.type = "boolean";
}, Gf = (t, e, n, s) => {
  e.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, Hf = (t, e, n, s) => {
  n.not = {};
}, Uf = (t, e, n, s) => {
}, Bf = (t, e, n, s) => {
  const o = t._zod.def, r = Po(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, Vf = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (Kt(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (Kt(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, Xf = (t, e, n, s) => {
  Kt(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, Yf = (t, e, n, s) => {
  Kt(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, qf = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = xt(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Ne(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function Ns(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Ns(e.out) : e.type === "catch" ? Ns(e.innerType) : t._zod.optin;
}
const Jf = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && Kt(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    en(o.properties, l, Ne(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const h = r.shape[l];
    (e.io === "input" ? Ns(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = Ne(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, Kf = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => Ne(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, Qf = (t, e, n, s) => {
  const o = t._zod.def, r = Ne(o.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = Ne(o.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function Zo(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = Zo(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const b = m.map((g) => Zo(t, g, n));
    b.some((g, w) => g !== m[w]) && (e = { ...e, [p]: b });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? mr : iu).source)), f;
}
const Do = /* @__PURE__ */ new WeakMap();
function ep(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of Do.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = Zo(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const tp = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = xt(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = Ne(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      en(o.patternProperties, yc(u).source, h);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = Ne(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = Do.get(e);
      h || (h = [], Do.set(e, h), e.deferred.push(() => ep(e))), h.push(t);
    }
    o.additionalProperties = Ne(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && Ns(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, np = (t, e, n, s) => {
  const o = t._zod.def, r = Ne(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, sp = (t, e, n, s) => {
  const o = t._zod.def;
  Ne(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, yr = /* @__PURE__ */ Symbol();
function wc(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (Kt(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), yr) : JSON.parse(i);
}
const op = (t, e, n, s) => {
  const o = t._zod.def;
  Ne(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = wc(o.defaultValue, t, e, n, s);
  i !== yr && (n.default = i);
}, rp = (t, e, n, s) => {
  const o = t._zod.def;
  Ne(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = wc(o.defaultValue, t, e, n, s);
  i !== yr && (n._prefault = i);
}, ip = (t, e, n, s) => {
  const o = t._zod.def;
  Ne(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    Kt(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, ap = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  Ne(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, cp = (t, e, n, s) => {
  const o = t._zod.def;
  Ne(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, xc = (t, e, n, s) => {
  const o = t._zod.def;
  Ne(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, di = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function hs(t, e, n) {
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
const lp = (t, e) => {
  vh.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  di.has(n) || (di.add(n), hs(n, "format", (s) => (o) => xh(s, o)), hs(n, "flatten", (s) => (o) => wh(s, o)), hs(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, Ro, 2);
  }), hs(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, Ro, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, vt = /* @__PURE__ */ I("ZodError", lp, void 0, {
  Parent: Error
}), hp = /* @__PURE__ */ ur(vt), up = /* @__PURE__ */ dr(vt), dp = /* @__PURE__ */ fr(vt), fp = /* @__PURE__ */ pr(vt), pp = /* @__PURE__ */ Eh(vt), mp = /* @__PURE__ */ zh(vt), gp = /* @__PURE__ */ Oh(vt), bp = /* @__PURE__ */ Th(vt), vp = /* @__PURE__ */ Ah(vt), yp = /* @__PURE__ */ Ph(vt), wp = /* @__PURE__ */ Rh(vt), xp = /* @__PURE__ */ Ih(vt);
function kp() {
  kt.localeError || Rt(Ld());
}
function to() {
  kt.memoizer || Rt({ memoizer: Id() });
}
const Ee = /* @__PURE__ */ I("ZodType", (t, e) => (kp(), Se.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(dt(e, {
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
    return tn(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(vm(t, e));
  },
  superRefine(t, e) {
    return this.check(ym(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ Rn(t));
  },
  optional() {
    return gi(this);
  },
  exactOptional() {
    return rm(this);
  },
  nullable() {
    return bi(this);
  },
  nullish() {
    return gi(bi(this));
  },
  nonoptional(t) {
    return um(this, t);
  },
  array() {
    return ke(this);
  },
  or(t) {
    return no([this, t]);
  },
  and(t) {
    return tm(this, t);
  },
  transform(t) {
    return vi(this, om(t));
  },
  default(t) {
    return cm(this, t);
  },
  prefault(t) {
    return hm(this, t);
  },
  catch(t) {
    return fm(this, t);
  },
  pipe(t) {
    return vi(this, t);
  },
  readonly() {
    return gm(this);
  },
  describe(t) {
    const e = this.clone();
    return Un.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return Un.get(this);
    const e = this.clone();
    return Un.add(e, t[0]), e;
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
    return Fa(this, "~standard", {
      ...Ya(this),
      jsonSchema: {
        input: Ls(this, "input"),
        output: Ls(this, "output")
      }
    });
  },
  set "~standard"(t) {
    Jt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return hp(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await up(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return dp(this, t, e);
  },
  async safeParseAsync(t, e) {
    return fp(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    Jt(this, "spa", t);
  },
  validate(t, e) {
    return Mh(this, t, e);
  },
  validateAsync(t, e) {
    return _h(this, t, e);
  },
  encode: function t(e, n) {
    return pp(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return mp(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await gp(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await bp(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return vp(this, t, e);
  },
  safeDecode(t, e) {
    return yp(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return wp(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return xp(this, t, e);
  },
  toJSONSchema(t) {
    return jf(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Un.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), kc = /* @__PURE__ */ I(
  "_ZodString",
  (t, e) => {
    br.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Df(t, n, s);
  },
  /* @__PURE__ */ Wa({
    format: (t) => xt(t).format ?? null,
    minLength: (t) => xt(t).minimum ?? null,
    maxLength: (t) => xt(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ wf(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ $f(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ Mf(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Sf(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ js(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ cc(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ lc(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ js(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ xf(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ kf(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Ef());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ _f(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ zf());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Of());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Tf());
    }
  })
), $p = /* @__PURE__ */ I("ZodString", (t, e) => {
  br.init(t, e), kc.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ Fd(zp, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ Vd(Tp, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ lf(Up, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ Xd(Ap, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ Wd(Op, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ Gd(us, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ Hd(us, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ Ud(us, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Bd(us, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ Yd(Pp, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ qd(Rp, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Jd(Ip, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Kd(Cp, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ rf(Wp, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ af(Gp, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ Qd(jp, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ ef(Lp, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ tf(Np, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ nf(Zp, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ sf(Dp, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ of(Fp, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ cf(Hp, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ hf(Mp, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ uf(Sp, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ df(_p, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ ff(Ep, t));
  }
});
function We(t) {
  return /* @__PURE__ */ Dd($p, t);
}
const Oe = /* @__PURE__ */ I("ZodStringFormat", (t, e) => {
  _e.init(t, e), kc.init(t, e);
}), Mp = /* @__PURE__ */ I("ZodISODateTime", (t, e) => {
  Wu.init(t, e), Oe.init(t, e);
}), Sp = /* @__PURE__ */ I("ZodISODate", (t, e) => {
  Gu.init(t, e), Oe.init(t, e);
}), _p = /* @__PURE__ */ I("ZodISOTime", (t, e) => {
  Hu.init(t, e), Oe.init(t, e);
}), Ep = /* @__PURE__ */ I("ZodISODuration", (t, e) => {
  Uu.init(t, e), Oe.init(t, e);
}), zp = /* @__PURE__ */ I("ZodEmail", (t, e) => {
  zu.init(t, e), Oe.init(t, e);
}), Op = /* @__PURE__ */ I("ZodGUID", (t, e) => {
  _u.init(t, e), Oe.init(t, e);
}), us = /* @__PURE__ */ I("ZodUUID", (t, e) => {
  Eu.init(t, e), Oe.init(t, e);
}), Tp = /* @__PURE__ */ I("ZodURL", (t, e) => {
  Iu.init(t, e), Oe.init(t, e);
}), Ap = /* @__PURE__ */ I("ZodEmoji", (t, e) => {
  Cu.init(t, e), Oe.init(t, e);
}), Pp = /* @__PURE__ */ I("ZodNanoID", (t, e) => {
  ju.init(t, e), Oe.init(t, e);
}), Rp = /* @__PURE__ */ I("ZodCUID", (t, e) => {
  Lu.init(t, e), Oe.init(t, e);
}), Ip = /* @__PURE__ */ I("ZodCUID2", (t, e) => {
  Nu.init(t, e), Oe.init(t, e);
}), Cp = /* @__PURE__ */ I("ZodULID", (t, e) => {
  Zu.init(t, e), Oe.init(t, e);
}), jp = /* @__PURE__ */ I("ZodXID", (t, e) => {
  Du.init(t, e), Oe.init(t, e);
}), Lp = /* @__PURE__ */ I("ZodKSUID", (t, e) => {
  Fu.init(t, e), Oe.init(t, e);
}), Np = /* @__PURE__ */ I("ZodIPv4", (t, e) => {
  Bu.init(t, e), Oe.init(t, e);
}), Zp = /* @__PURE__ */ I("ZodIPv6", (t, e) => {
  Xu.init(t, e), Oe.init(t, e);
}), Dp = /* @__PURE__ */ I("ZodCIDRv4", (t, e) => {
  Yu.init(t, e), Oe.init(t, e);
}), Fp = /* @__PURE__ */ I("ZodCIDRv6", (t, e) => {
  Ju.init(t, e), Oe.init(t, e);
}), Wp = /* @__PURE__ */ I("ZodBase64", (t, e) => {
  Ku.init(t, e), Oe.init(t, e);
}), Gp = /* @__PURE__ */ I("ZodBase64URL", (t, e) => {
  ed.init(t, e), Oe.init(t, e);
}), Hp = /* @__PURE__ */ I("ZodE164", (t, e) => {
  td.init(t, e), Oe.init(t, e);
}), Up = /* @__PURE__ */ I("ZodJWT", (t, e) => {
  sd.init(t, e), Oe.init(t, e);
}), $c = /* @__PURE__ */ I(
  "ZodNumber",
  (t, e) => {
    tc.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ff(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ Wa({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = xt(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = xt(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = xt(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => xt(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ si(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ vo(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ vo(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ ni(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ bo(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ bo(t, e));
    },
    int(t) {
      return this.check(fi(t));
    },
    safe(t) {
      return this.check(fi(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ si(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ vo(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ ni(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ bo(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ oi(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ oi(t, e));
    },
    finite() {
      return this;
    }
  })
);
function wr(t) {
  return /* @__PURE__ */ pf($c, t);
}
const Bp = /* @__PURE__ */ I("ZodNumberFormat", (t, e) => {
  od.init(t, e), $c.init(t, e);
});
function fi(t) {
  return /* @__PURE__ */ mf(Bp, t);
}
const Vp = /* @__PURE__ */ I("ZodBoolean", (t, e) => {
  rd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Wf(t, n, s);
});
function gn(t) {
  return /* @__PURE__ */ gf(Vp, t);
}
const Xp = /* @__PURE__ */ I("ZodNull", (t, e) => {
  id.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Gf(t, n, s);
});
function Yp(t) {
  return /* @__PURE__ */ bf(Xp, t);
}
const qp = /* @__PURE__ */ I("ZodUnknown", (t, e) => {
  ad.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Uf();
});
function Zs() {
  return /* @__PURE__ */ vf(qp);
}
const Jp = /* @__PURE__ */ I("ZodNever", (t, e) => {
  cd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Hf(t, n, s);
});
function Mc(t) {
  return /* @__PURE__ */ yf(Jp, t);
}
const Kp = /* @__PURE__ */ I("ZodArray", (t, e) => {
  to(), ud.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => qf(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ js(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ js(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ cc(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ lc(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function ke(t, e) {
  return /* @__PURE__ */ Af(Kp, t, e);
}
const Sc = /* @__PURE__ */ I("ZodObject", (t, e) => {
  to(), pd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Jf(t, n, s, o), hh(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return yt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(dt(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(dt(this._zod.def, { catchall: Zs() }));
  },
  loose() {
    return this.clone(dt(this._zod.def, { catchall: Zs() }));
  },
  strict() {
    return this.clone(dt(this._zod.def, { catchall: Mc() }));
  },
  strip() {
    return this.clone(dt(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return Ql(this, t);
  },
  safeExtend(t) {
    return eh(this, t);
  },
  merge(t) {
    return th(this, t);
  },
  pick(t) {
    return Jl(this, t);
  },
  omit(t) {
    return Kl(this, t);
  },
  partial(...t) {
    return Nr(_c, this, t[0]);
  },
  exactPartial(...t) {
    return Nr(Ec, this, t[0], "exactPartial");
  },
  required(...t) {
    return nh(zc, this, t[0]);
  }
});
function Ie(t, e) {
  return new Sc({
    type: "object",
    shape: t,
    catchall: Mc(),
    ...ee(e)
  });
}
function pi(t, e) {
  return new Sc({
    type: "object",
    shape: t,
    catchall: Zs(),
    ...ee(e)
  });
}
const Qp = /* @__PURE__ */ I("ZodUnion", (t, e) => {
  md.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Kf(t, n, s, o), t.options = e.options;
});
function no(t, e) {
  return new Qp({
    type: "union",
    options: t,
    ...ee(e)
  });
}
const em = /* @__PURE__ */ I("ZodIntersection", (t, e) => {
  gd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qf(t, n, s, o);
});
function tm(t, e) {
  return new em({
    type: "intersection",
    left: t,
    right: e
  });
}
const mi = /* @__PURE__ */ I("ZodRecord", (t, e) => {
  to(), bd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => tp(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function Ds(t, e, n) {
  return !e || !e._zod ? new mi({
    type: "record",
    keyType: We(),
    valueType: t,
    ...ee(e)
  }) : new mi({
    type: "record",
    keyType: t,
    valueType: e,
    ...ee(n)
  });
}
const Fo = /* @__PURE__ */ I("ZodEnum", (t, e) => {
  vd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (s, o, r) => Bf(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Fo({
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
    return new Fo({
      ...e,
      checks: [],
      ...ee(o),
      entries: r
    });
  };
});
function yt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new Fo({
    type: "enum",
    entries: n,
    ...ee(e)
  });
}
const nm = /* @__PURE__ */ I("ZodLiteral", (t, e) => {
  yd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Vf(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Pn(t, e) {
  return new nm({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...ee(e)
  });
}
const sm = /* @__PURE__ */ I("ZodTransform", (t, e) => {
  to(), wd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Yf(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ga(t.constructor.name);
    n.addIssue = (r) => {
      if (typeof r == "string")
        n.issues.push(es(r, n.value, e));
      else {
        const i = r;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(es(i));
      }
    };
    const o = e.transform(n.value, n);
    return o instanceof Promise ? o.then((r) => (n.value = r, n)) : (n.value = o, n);
  };
});
function om(t) {
  return new sm({
    type: "transform",
    transform: t
  });
}
const _c = /* @__PURE__ */ I("ZodOptional", (t, e) => {
  oc.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => xc(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function gi(t) {
  return new _c({
    type: "optional",
    innerType: t
  });
}
const Ec = /* @__PURE__ */ I("ZodExactOptional", (t, e) => {
  xd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => xc(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function rm(t) {
  return new Ec({
    type: "optional",
    innerType: t
  });
}
const im = /* @__PURE__ */ I("ZodNullable", (t, e) => {
  kd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => np(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function bi(t) {
  return new im({
    type: "nullable",
    innerType: t
  });
}
const am = /* @__PURE__ */ I("ZodDefault", (t, e) => {
  $d.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => op(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function cm(t, e) {
  return new am({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : La(e);
    }
  });
}
const lm = /* @__PURE__ */ I("ZodPrefault", (t, e) => {
  Md.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => rp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function hm(t, e) {
  return new lm({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : La(e);
    }
  });
}
const zc = /* @__PURE__ */ I("ZodNonOptional", (t, e) => {
  Sd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => sp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function um(t, e) {
  return new zc({
    type: "nonoptional",
    innerType: t,
    ...ee(e)
  });
}
const dm = /* @__PURE__ */ I("ZodCatch", (t, e) => {
  _d.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => ip(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function fm(t, e) {
  return new dm({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : dh(e)
  });
}
const pm = /* @__PURE__ */ I("ZodPipe", (t, e) => {
  Ed.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => ap(t, n, s, o), t.in = e.in, t.out = e.out;
});
function vi(t, e) {
  return new pm({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const mm = /* @__PURE__ */ I("ZodReadonly", (t, e) => {
  zd.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => cp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function gm(t) {
  return new mm({
    type: "readonly",
    innerType: t
  });
}
const bm = /* @__PURE__ */ I("ZodCustom", (t, e) => {
  Od.init(t, e), Ee.init(t, e), t._zod.processJSONSchema = (n, s, o) => Xf(t, n, s, o);
});
function vm(t, e = {}) {
  return /* @__PURE__ */ Pf(bm, t, e);
}
function ym(t, e) {
  return /* @__PURE__ */ Rf(t, e);
}
const wm = /^[a-z][a-z0-9-]*$/, nn = ["idle", "active", "busy", "ok", "error", "off"], xr = ["idle", "active", "error", "off"], Nt = ["added", "changed", "removed"], xm = ["added", "changed", "removed", "none"], et = We().regex(wm).describe("Lowercase letters, digits and hyphens, starting with a letter"), it = We().min(1).describe("Id of an object in this scene"), ft = (t) => We().min(1).max(t), Oc = Ie({
  file: We().min(1).describe("Path relative to the repository root"),
  line: wr().int().min(1).optional(),
  symbol: We().min(1).optional()
}), Tc = Ds(We().min(B.dataKey.min).max(B.dataKey.max), no([We().max(B.valueText.hard), wr(), gn()])).meta({ maxProperties: B.dataEntries.hard }), km = yt(Nt), $t = {
  note: ft(B.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: ke(Oc).max(B.refEntries.hard).optional(),
  data: Tc.optional(),
  change: km.optional().describe("What the work did to this object")
}, Mt = ft(B.label.hard), so = ft(B.sublabel.hard), $m = Ie({
  status: yt(nn).nullable().optional(),
  badge: ft(B.badge.hard).nullable().optional(),
  label: Mt.nullable().optional(),
  sublabel: so.nullable().optional()
}), Mm = Ie({
  at: it,
  text: ft(B.calloutText.hard)
}), Sm = {
  say: ft(B.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ft(B.part.hard).optional().describe("Starts a chapter with this title"),
  title: ft(B.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: ke(it).optional(),
  hide: ke(it).optional(),
  set: Ds(it, $m).optional(),
  mark: Ds(it, yt(xm)).optional(),
  camera: no([Pn("all"), ke(it).min(1)]).optional(),
  focus: ke(it).min(1).optional(),
  pulse: ke(it).optional(),
  callout: ke(Mm).max(B.calloutsPerStep.hard).optional()
}, kr = ft(B.sceneTitle.hard), Ac = ft(B.summary.hard);
function oo(t, e, n) {
  const s = Ie({ ...Sm, ...n });
  return Ie({
    version: Pn(1).optional(),
    id: et.optional(),
    template: Pn(t),
    title: kr,
    summary: Ac.optional(),
    ...e,
    steps: ke(s).min(B.stepsHard.min).max(B.stepsHard.max)
  });
}
const yi = Ie({
  version: Pn(1),
  title: kr,
  scenes: ke(Zs()).min(B.scenesHard.min).max(B.scenesHard.max)
}), wi = pi({
  version: Pn(1).optional(),
  id: et.optional(),
  template: We(),
  title: kr,
  summary: Ac.optional(),
  steps: ke(
    pi({
      say: ft(B.say.hard).optional(),
      part: ft(B.part.hard).optional(),
      title: ft(B.stepTitle.hard).optional()
    })
  ).min(B.stepsHard.min).max(B.stepsHard.max)
});
function fn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function Fs(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function T(t) {
  return JSON.stringify(t);
}
function ge(t) {
  return t.map(T).join(", ");
}
function _m(t, e) {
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
function Em(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = _m(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function Ke(t, e) {
  const n = Em(t, e);
  return n === void 0 ? void 0 : `Did you mean ${T(n)}?`;
}
function yo(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${T(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function zm(t) {
  if (!Number.isFinite(t)) return String(t);
  const e = String(t), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(e);
  if (!n) return e;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, r = Number(n[4]) - (n[3]?.length ?? 0);
  if (r >= 0) return `${s}${o}${"0".repeat(r)}`;
  const i = o.length + r;
  return i > 0 ? `${s}${o.slice(0, i)}.${o.slice(i)}` : `${s}0.${"0".repeat(-i)}${o}`;
}
function ts(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function Bn(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = ts(e);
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
function xi(t, e) {
  const n = ts(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = Bn(s), r = ts(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function Om(t, e, n) {
  let s = Bn(t), o = n;
  for (const r of e) {
    s = Bn(xi(s, o));
    const i = ts(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof r == "string")
      s = i.shape[r];
    else if (i.type === "array" && typeof r == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    o = Pc(o, [r]), s = Bn(s);
  }
  return Bn(xi(s, o));
}
function Tm(t, e, n) {
  const s = ts(Om(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Pc(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function Wo(t) {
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
function Am(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function ki(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(Wo(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Pm(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(e === "" ? "node-1" : e)}.`;
}
const Rm = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function ro(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    Im(r, i, e, n, s);
  }
}
function Im(t, e, n, s, o) {
  const r = Pc(s, e), i = Am(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Tm(n, e, s);
      for (const c of t.keys) {
        const h = Ke(c, a) ?? (a.length > 0 ? `Allowed fields here: ${ge(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${T(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${T(i)}.`, `Add ${T(i)} as ${Wo(t.expected)}.`) : o.error(e, `Expected ${Wo(t.expected)}, got ${yo(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(e, `Missing required field ${T(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? Ke(r, t.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${Fs(yo(r))} is not allowed for ${T(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${T(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${T(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Rm[i]) : o.error(e, `${T(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof r == "string" ? r.length : 0;
        o.error(e, `${T(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(r) ? r.length : 0;
        o.error(e, `${T(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(e, `${T(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof r == "string" ? o.error(e, `${T(r)} is not a valid id.`, Pm(r)) : o.error(e, `${T(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        ro(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${T(i)}.`, `Use ${ki(t.errors)}.`) : o.error(e, `${Fs(yo(r))} is not allowed for ${T(i)}.`, `Use ${ki(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? o.error(e, `The key ${T(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(e, a === "" ? "An empty key names no object." : `The key ${T(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(e, t.message);
  }
}
function Cm(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function $i(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function ds(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Rc(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = t, r = o.template;
  if (r === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${ge(ds(s))}.`);
    return;
  }
  if (typeof r != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${ge(ds(s))}.`);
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
      `The template ${T(r)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${ge([...s.drawn.keys()])}.`
    );
    const c = wi.safeParse(t);
    if (!c.success) {
      ro(c.error.issues, wi, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = Ke(r, ds(s));
  e.error(["template"], `Unknown template ${T(r)}.`, `${a ? `${a} ` : ""}Templates: ${ge(ds(s))}.`);
}
function jm(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function Lm(t, e, n) {
  const s = yi.safeParse(t);
  if (!s.success && (ro(s.error.issues, yi, t, e), !Array.isArray(t.scenes)))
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
        d !== void 0 ? l.error(["id"], `The scene id ${T(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : r.set(u, c);
      }
    }
    const h = Rc(a, l, !0, n);
    h && i.push(jm(h));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Nm(t, e) {
  const n = new rr();
  let s;
  try {
    Cm(t) ? s = Lm(t, n, e) : s = Rc(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Zm {
  constructor(e, n) {
    this.value = e, this.isDeck = $i(e);
    const s = $i(e) ? e.scenes : [e];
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
    return n && (o.retiming = n), Pa(this.seeds(e), o);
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
function Dm(t, e) {
  const n = t.width > at.width, s = t.height > at.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(at.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(at.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(at.text)} px in a picture of ${at.picture}.`, a);
}
function io(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        ro(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const o = t.normalise(s.data), r = n.sink.errors.length;
      if (t.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = t.size?.(o) ?? null;
      return i && Dm(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Le(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function pt(t, e, n) {
  if (Le(t, [...e, "label"], n.label, B.label, "The label"), Le(t, [...e, "sublabel"], n.sublabel, B.sublabel, "The sublabel"), Le(t, [...e, "note"], n.note, B.note, "The note"), n.ref && n.ref.length > B.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(B.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > B.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(B.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > B.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(B.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > B.valueText.hard ? t.error([...e, "data", o], `The value of ${T(o)} is ${String(i.length)} characters long as text; the limit is ${String(B.valueText.hard)}.`, "Shorten the value.") : i.length > B.valueText.recommended && t.warn([...e, "data", o], `The value of ${T(o)} is ${String(i.length)} characters long; up to ${String(B.valueText.recommended)} reads best.`);
    }
  }
}
function Fm(t, e, n) {
  Le(t, [...e, "say"], n.say, B.say, '"say"'), Le(t, [...e, "part"], n.part, B.part, '"part"'), Le(t, [...e, "title"], n.title, B.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    Le(t, [...e, "set", o, "badge"], r.badge, B.badge, "The badge"), Le(t, [...e, "set", o, "label"], r.label, B.label, "The label"), Le(t, [...e, "set", o, "sublabel"], r.sublabel, B.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > B.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(B.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => Le(t, [...e, "callout", r, "text"], o.text, B.calloutText, "The callout text"));
}
function ao(t, e, n) {
  const s = n ? B.stepsInDeckRecommended : B.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function Wm(t) {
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
function Pt(t, e, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function Gm(t, e) {
  return `${t}->${e}`;
}
function Hm(t, e, n, s = "edge", o = "edges") {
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
          `Several ${s}s go from ${T(c.from)} to ${T(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${T(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function Um(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function Bm(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function Vm(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function Xm(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function Mi(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function Ym(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || Mi(c, e).some((l) => o.has(l))) && r.add(c);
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
      for (const l of Mi(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const qm = ["status", "badge", "label", "sublabel"];
class Si {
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
function _i(t, e, n, s = (o) => t.containers(o)) {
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
function Jm(t, e, n) {
  const s = e.containers;
  if (!s) return new Si(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new Si(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function Km(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Ei(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function Qm(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function eg(t, e, n) {
  const s = t, o = (d, f, p, m, b, g, w) => {
    const x = n.gate ? (R) => n.gate(R, m) : null, y = Jm(s, n, m), k = (R) => y.containers(R), M = _i(t, f, x, k), O = x ? _i(t, f, null, k) : M, S = n.drawn, A = S ? new Set([...M].filter((R) => S(R, m, M))) : M, E = g?.focus ? [...g.focus] : null;
    return {
      index: d,
      objects: f,
      visible: M,
      placed: O,
      drawn: A,
      graph: y,
      set: p,
      camera: b,
      region: Km(b, m, n),
      focus: E,
      emphasis: Ym(E, y, M),
      title: g?.title ?? null,
      pulse: [...new Set(g?.pulse ?? [])],
      callouts: (g?.callout ?? []).map((R) => ({ at: R.at, text: R.text })),
      lasting: m,
      moment: n.moment(g, { index: d, lasting: m, visible: M, drawn: A, objects: f, previous: w })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, Um(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Ei(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = r;
  const u = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    h = Bm(h);
    for (const [m, b] of h) {
      const g = i.get(m);
      g && Qm(b, g);
    }
    const p = c;
    c = n.lasting(p, d, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, b] of h) i.set(m, Ei(b));
    if (Vm(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, b]) => [m, { ...b }]));
      for (const [m, b] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const x of qm) {
          const y = b[x];
          y !== void 0 && (y === null ? w = Object.fromEntries(Object.entries(w).filter(([k]) => k !== x)) : w[x] = y);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, b] of h) {
      const g = a.get(m);
      g && (g.status !== void 0 && (b.status = g.status), g.badge !== void 0 && (b.badge = g.badge), g.label !== void 0 && (b.label = g.label), g.sublabel !== void 0 && (b.sublabel = g.sublabel));
    }
    Xm(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function fs(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function tg(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function ng(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = fs(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = tg(t, n, r);
      if (Math.abs(c) < 1e-6) break;
      r -= a / c;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(fs(t, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let c = 0; c < 40; c++) {
        const l = fs(t, n, r);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return fs(e, s, r);
  };
}
const Yt = ng(0.42, 0, 0.58, 1);
function sg(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function Ic(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!sg(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return Ic(t, i, n + 1);
  return { kind: "own", id: e };
}
function $r(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && $r(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Ic(t, e, 0);
}
function og(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function wo(t) {
  return [...new Set(t ?? [])];
}
function rg(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function ig(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: Me.main }, c = { at: "t0", duration: Me.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = $r(t, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: og(u ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, h) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, h) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), rg(s, o) && r.push({ id: "focus", kind: "focus", targets: wo(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), wo(e.pulse).forEach((l, h) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !Il(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? wo(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function Ms(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function ag(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Fe((e - t) / Me.reduced), still: !0 };
  const s = e - t, o = s % Me.loop / Me.loop, r = s < Me.loop ? Fe(s / Me.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function cg(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (u) => lt(o.byId.get(u), i), c = un(i, r), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), b = s.drawn.has(d);
    let g = b ? 1 : 0, w = null;
    if (m !== b) {
      w = b ? "appear" : "disappear";
      const O = $r(t, d), S = O.kind === "template" ? t.carried(d, b) : a(`${b ? "appear" : "disappear"}:${O.id}`);
      g = b ? S : 1 - S;
    }
    const x = (O, S) => {
      const A = o.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`);
      if (A) return lt(A, i);
      if (!S) return 1;
      const E = t.carries?.(d, O);
      return E ? lt(o.byId.get(E), i) : 1;
    }, y = [];
    n.pulse.includes(d) && c > 0 && y.push({ phase: 0.35, opacity: c, still: !0 });
    const k = o.byId.get(`pulse:${d}`);
    if (k) {
      const O = ag(k.start, i, r);
      O && y.push(O);
    }
    const M = !m && b ? Ms(s, d) : Ge(Ms(n, d), Ms(s, d), l);
    h.set(d, {
      id: d,
      visible: g,
      entering: g > 0 && g < 1 ? w : null,
      dim: M,
      status: ut(f.status, p.status, x("status", f.status !== p.status)),
      badge: ut(f.badge, p.badge, x("badge", f.badge !== p.badge)),
      label: ut(f.label, p.label, x("label", f.label !== p.label)),
      sublabel: ut(f.sublabel, p.sublabel, x("sublabel", f.sublabel !== p.sublabel)),
      mark: ut(f.mark, p.mark, x("mark", f.mark !== p.mark)),
      pulses: y
    });
  }
  return h;
}
function lg(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t.index.objects.values()) {
    const r = e.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: e.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Ms(e, o.id),
      status: ut(r.status, r.status, 1),
      badge: ut(r.badge, r.badge, 1),
      label: ut(r.label, r.label, 1),
      sublabel: ut(r.sublabel, r.sublabel, 1),
      mark: ut(r.mark, r.mark, 1),
      pulses: e.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function hg(t, e, n, s, o) {
  const r = (d) => lt(n.byId.get(d), s), i = un(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: lt(p, s) });
  });
  const l = n.byId.get("camera"), h = lt(l, s), u = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? h : 1 } : { from: t.region, to: e.region, p: l ? Yt(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function ug(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Mr(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % Me.loop / Me.loop;
}
function dg(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === nn.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const fg = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class pg {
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
      if (a && !n.visible.has(i)) return `its ${a.type} ${T(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${T(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${Wm(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Fs(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = fg.exec(e);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const r = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), i = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? i[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (r.length === 0) return `No ${a(void 0)} joins ${T(s)} and ${T(o)}.`;
    const c = r.map((h) => {
      const u = this.index.ends(h);
      return `${T(h)} (from ${T(u?.[0] ?? "")} to ${T(u?.[1] ?? "")})`;
    }), l = a(r[0]);
    return `${r.length === 1 ? `The ${l}` : `The ${l}s`} between ${T(s)} and ${T(o)}: ${c.join(", ")}. Use ${r.length === 1 ? "its" : "one of their"} id${r.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, o) {
    const r = this.index.get(n);
    if (!r) {
      this.sink.error(e, `No object with id ${T(n)}.`, this.lineHint(n) ?? Ke(n, o ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${T(n)} from ${T(s)}.`);
      return;
    }
    return r;
  }
  visible(e, n, s, o) {
    const r = this.exists(e, n, o);
    if (r) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${T(n)} is not visible at this step, so ${o === "callout" ? "a callout" : T(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return r;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${T(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${T(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], o = this.states[e + 1];
    if (!s || !o) return;
    const r = ["steps", e];
    Fm(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...r, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${T(l)} is ${fn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(u, `${T(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${T(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(u, `${T(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const h = [...r, "set", c], u = this.exists(h, c, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = Fs(fn(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${T(m)} to set.`, `${f} accepts: ${dg(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${ge(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class sn {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = eg(e, n, s), this.kinds = ir(s.kinds ?? []);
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
    return [...ig(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return cg({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return hg(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? un(n, s) : 0, i = this.state(e);
    return { objects: lg({ index: this.index }, i, r), common: ug(i, r) };
  }
  refs(e) {
    return new pg(this.index, this.states, e, this.hooks);
  }
}
class co {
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
const mg = [
  { name: "node", line: !1, hideable: !0, patch: { status: nn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: xr, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], gg = "";
function rn(t) {
  return t ?? gg;
}
class Sr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = xo(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new co(mg);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(rn(n), r);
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
    return this.levels.get(rn(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(xo(e, n)) ?? [], ...this.edgesByPair.get(xo(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function xo(t, e) {
  return `${t}\0${e}`;
}
function jt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function qn(t, e, n) {
  const s = jt(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function bg(t, e, n) {
  const s = jt(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : qn(t, e, n);
}
function vg(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function yg(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((h) => n.has(h)), l = a.find((h) => t.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function zi(t, e) {
  const n = vg(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Cc(t) {
  return {
    initial: () => zi(t, null),
    lasting: (e, n) => n.open === void 0 ? e : zi(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: yg(t, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${T(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${T(s)} with "open"`;
    },
    drawn: (e, n) => bg(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${T(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: Me.packetPerEdge * Math.max(1, r.path.length - 1), withPrevious: r.withPrevious, arrives: r.path[r.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function It(t) {
  return t === null ? "at the top level" : `inside ${T(t)}`;
}
function wg(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function jc(t, e, n) {
  Hm(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && jc(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function xg(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${Xt(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of wg(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > B.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(B.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > B.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Pt(n, [...o.path, "nodes"], o.level.nodes.length, B.nodesPerLevel, "nodes on one level"), Pt(n, [...o.path, "edges"], o.level.edges.length, B.edgesPerLevel, "edges on one level"), Pt(n, [...o.path, "groups"], o.level.groups.length, B.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (pt(n, l, a), a.group !== void 0) {
        const h = t.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${T(a.group)} ${It(o.owner)}.`, Ke(a.group, i) ?? (i.length > 0 ? `Groups here: ${ge(i)}.` : `Add the group to "groups" ${It(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${T(a.group)} is ${It(h.level)}, but this node is ${It(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      pt(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = t.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${T(u)} is ${fn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${T(u)} is ${It(d.level)}, but this edge is ${It(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${T(u)}.`, Ke(u, r) ?? `Nodes ${It(o.owner)}: ${ge(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => pt(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Pt(n, ["nodes"], s, B.nodesPerScene, "nodes in the scene, all levels together");
}
class kg {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${T(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${ge(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${T(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const r = n.send ?? [];
    r.length > B.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(B.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(e, n, s, o) {
    const r = this.refs.sink;
    Le(r, [...e, "label"], n.label, B.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, u) => {
      const d = [...e, "path", u], f = this.model.get(h);
      if (!f) {
        r.error(d, `No node with id ${T(h)}.`, Ke(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${T(h)} is ${fn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${T(h)} is ${It(f.level)}, but the packet starts ${It(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        r.error(d, `The path visits ${T(h)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      o.drawn.has(h) || (r.error(d, `${T(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), l = !1);
    }), !!l)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? r.error([...e, "path", h + 1], `The edge between ${T(u)} and ${T(d)} is not visible at this step.`, `Show ${T(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : r.error([...e, "path", h + 1], `No edge joins ${T(u)} and ${T(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function $g(t, e, n) {
  const s = n.sink;
  jc(t, [], s);
  const o = new Sr(e);
  xg(o, e, s), Le(s, ["title"], e.title, B.sceneTitle, "The title"), Le(s, ["summary"], e.summary, B.summary, "The summary"), ao(s, e.steps.length, n.inDeck);
  const r = new sn(o.index, e.steps, Cc(o)), i = new kg(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function Oi(t, e, n) {
  return qn(t, e, n) ? jt(n) : null;
}
function Lc(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (jt(e) === null && jt(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Oi(t, i.id, e), c = Oi(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), r.set(i.id, l);
  }
  return r;
}
function Mg(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), h = l ? lt(l, i) : 1, u = e.objectFrames(n, i, o, r, (x, y) => r === "reduced" ? h : Fe(y ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const x of t.objects.values()) {
    if (!x.hasInside) continue;
    const y = a.lasting.openNodes.has(x.id), k = c.lasting.openNodes.has(x.id);
    let M = k ? 1 : 0;
    l && y !== k && (r === "reduced" ? M = k ? h : 1 - h : M = k ? Yt(Fe(2 * h)) : 1 - Yt(Fe(2 * h - 1))), d.set(x.id, M);
  }
  const f = l ? r === "reduced" ? 1 - h : 1 - Fe(2 * h) : 0, p = l ? r === "reduced" ? h : Fe(2 * h - 1) : 1, m = Lc(t, a.lasting, c.lasting, f, p), b = /* @__PURE__ */ new Map(), g = [];
  for (const x of c.moment.packets) {
    const y = o.byId.get(`packet:${String(x.index)}`);
    if (!y) continue;
    const k = t.get(x.path[0] ?? "")?.level ?? null, M = { key: `packet:${String(x.index)}`, level: k, hops: x.hops, label: x.label, tone: x.tone };
    if (r === "reduced") {
      if (i < y.start) continue;
      const S = Fe((i - y.start) / Me.reduced);
      g.push({ ...M, fraction: 1, opacity: S, still: !0 });
      for (const A of x.hops) A.edge !== null && b.set(A.edge, Math.max(b.get(A.edge) ?? 0, S));
      continue;
    }
    const O = Zl(o, y, i);
    O !== null && g.push({ ...M, fraction: Yt(O), opacity: 1, still: !1 });
  }
  let w = r === "full" && (g.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !w) {
    for (const [x, y] of c.objects)
      if (y.status === "busy" && c.drawn.has(x)) {
        w = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: w,
    step: n,
    t: i,
    motion: r,
    objects: u,
    open: d,
    forms: m,
    highlight: b,
    packets: g,
    busyPhase: Mr(i, r)
  };
}
function Ti(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: Lc(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function Sg(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class _r {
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
function _g(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push(Sg(s, r / e));
  }), n;
}
function mt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function ze(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function vn(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function ps(t, e, n) {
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
const Wt = [0, 1];
function Ln(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return Wt[0] = 0, Wt[1] = 1, !ps(-a, t - o.x, Wt) || !ps(a, r - t, Wt) || !ps(-c, e - o.y, Wt) || !ps(c, i - e, Wt) ? !1 : Wt[1] - Wt[0] > 0.02;
}
const Go = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Nc = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', C = {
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
function Eg(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Nc : Go}`;
}
function Zc(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const Dc = "http://www.w3.org/2000/svg", Ai = /* @__PURE__ */ new WeakMap();
function $(t) {
  return (Math.round(t * 100) / 100).toString();
}
function D(t, e, n) {
  let s = Ai.get(t);
  s || (s = /* @__PURE__ */ new Map(), Ai.set(t, s));
  const o = n === null ? null : typeof n == "number" ? $(n) : n, r = s.get(e);
  if (o === null) {
    if (r === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  r !== o && (s.set(e, o), t.setAttribute(e, o));
}
function J(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  D(t, "opacity", n === 1 ? null : n), D(t, "visibility", n === 0 ? "hidden" : null);
}
function zg(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function z(t, e, n = {}, s) {
  const o = t.createElementNS(Dc, e);
  for (const [r, i] of Object.entries(n)) D(o, r, i);
  return s && s.appendChild(o), o;
}
function ct(t, e, n = 1) {
  const s = `translate(${$(t)} ${$(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const Og = 0.35, Jn = { height: 19, pad: 16, overhang: 8 };
function St(t, e) {
  return Math.ceil(e.width(t, C.badge)) + Jn.pad;
}
function Qe(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function bt(t) {
  return 1 - (1 - Og) * t.dim;
}
function Ye(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${$(t + r)} ${$(e)}H${$(t + n - r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + n)} ${$(e + r)}V${$(e + s - r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + n - r)} ${$(e + s)}H${$(t + r)}A${$(r)} ${$(r)} 0 0 1 ${$(t)} ${$(e + s - r)}V${$(e + r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + r)} ${$(e)}Z`;
}
function Re(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Nn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Dt {
  constructor(e, n, s = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(z(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const r = e[o];
      if (!r) {
        J(s, 0);
        return;
      }
      const i = r.still ? Nn.still : Nn.start + Nn.grow * r.phase, a = n(i);
      D(s, "d", a.d), D(s, "transform", a.transform ?? null), J(s, (r.still ? Nn.alphaStill : Nn.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class gt {
  constructor(e, n, s, o) {
    this.doc = e, this.order = s, this.build = o, this.group = z(e, "g", {}, n);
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
    D(this.group, "transform", `${ct(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && o.set(e.from, (o.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && o.set(e.to, (o.get(e.to) ?? 0) + e.p);
    for (const [r, i] of this.cache) o.has(r) || J(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (J(a.element, i), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        D(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), J(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class In {
  constructor(e, n, s) {
    this.env = s, this.group = z(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = z(e, "g", {}, this.group), i = z(e, "rect", { class: "rv-badge-box", height: Jn.height, y: -19 / 2, rx: Jn.height / 2 }, r), a = z(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    D(this.group, "transform", ct(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        J(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = St(o, this.env.measure));
      const c = n.align === "end" ? Jn.overhang - a.width : -8;
      D(a.box, "x", c), D(a.box, "width", a.width), D(a.text, "x", c + a.width / 2), J(a.root, r);
    });
  }
}
function Ce(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), z(t, "path", o, e);
}
function Fc(t, e) {
  const n = z(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Ce(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), z(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Ce(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Ce(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      Ce(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), Ce(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Ce(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      z(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Ce(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Ce(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Ce(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Ce(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      z(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Ce(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      z(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Ce(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      z(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Ce(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      z(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function lo(t, e) {
  const n = z(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      z(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      z(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(z(t, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      z(t, "circle", { r: 8, class: "rv-chip" }, n), Ce(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      z(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Ce(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      z(t, "circle", { r: 8, class: "rv-chip" }, n), Ce(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function Qt(t, e) {
  const n = z(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      z(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Ce(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      z(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Ce(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      z(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Ce(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Tg(t) {
  const e = z(t, "g", { class: "rv-open-sign" });
  z(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    z(t, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function Ag(t) {
  const e = z(t, "g", { class: "rv-chevron" });
  return z(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Ce(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Pg = new Set("iljtf.,;:'|!()[]{} "), Rg = new Set("mwMW@%");
function Ig(t) {
  return t === " " || Pg.has(t) ? 0.3 : Rg.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const ns = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Ig(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function Cg(t) {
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
  if (!e) return ns;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = Eg(r), a = `${i}\0${o}`, c = s.get(a);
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
function Zt(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, n.width(o, e));
  return s;
}
class ot {
  constructor(e, n, s, o, r) {
    this.doc = e, this.font = o, this.measure = r, this.group = z(e, "g", {}, n), this.text = z(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : qe(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(z(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => zg(s, this.lines[o] ?? ""));
    }
    D(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      D(s, "x", n.x), D(s, "y", n.y + o * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(z(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, r) => {
        const i = this.widths[r] ?? 0;
        if (r >= this.lines.length || e <= 0) {
          J(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        D(o, "x1", a - 1), D(o, "x2", a + i + 1), D(o, "y1", c), D(o, "y2", c), J(o, e);
      });
    }
  }
  opacity(e) {
    J(this.group, e);
  }
  fill(e) {
    D(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const we = { length: 8, half: 4.6, back: 1 }, Ht = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function jg(t, e, n) {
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
function Lg(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * we.length, y: n[3].y - s.y * we.length }, n[2] = { x: n[2].x - s.x * we.length * 0.5, y: n[2].y - s.y * we.length * 0.5 });
  let o = "";
  e.forEach((m, b) => {
    b === 0 && (o += `M${$(m[0].x)} ${$(m[0].y)}`), o += `C${$(m[1].x)} ${$(m[1].y)} ${$(m[2].x)} ${$(m[2].y)} ${$(m[3].x)} ${$(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * (we.length + we.back), y: r.y - s.y * (we.length + we.back) }, a = { x: -s.y, y: s.x }, c = `M${$(r.x)} ${$(r.y)}L${$(i.x + a.x * we.half)} ${$(i.y + a.y * we.half)}L${$(i.x - a.x * we.half)} ${$(i.y - a.y * we.half)}Z`, l = _g(t.segments, Ht.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, b) => {
    const g = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    g < u && (u = g, h = b);
  });
  const d = l[Math.max(0, h - 1)] ?? t.mid, f = l[Math.min(l.length - 1, h + 1)] ?? t.mid, p = new _r(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Er {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Lg(o), this.root = z(e, "g", { class: c, "data-id": s }, n), this.highlight = z(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = z(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: z(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: z(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new ot(e, this.root, "rv-edge-label", C.edgeLabel, a.measure)), this.extra = z(e, "g", {}, this.root), this.mark = new gt(e, this.root, Nt, (l, h) => ({ element: Qt(l, h), dots: [] })), this.status = new gt(e, this.root, xr, (l, h) => h === "active" ? { element: Ag(l), dots: [] } : h === "error" || h === "off" ? lo(l, h) : null);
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
      x: Ge(n.label.x, n.labelAside.x, s),
      y: Ge(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const o = e.visible * bt(e) * s;
    if (J(this.root, o), o <= 0) return;
    J(this.highlight, n);
    const r = Qe(e.status, "active");
    Re(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, D(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), D(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), D(m.line, "style", r > 0 ? `stroke-width: ${$((this.style === "data" ? Ht.dataWidth : Ht.width) + Ht.activeExtra * r)}px` : null), J(m.line, f), J(m.arrow, f));
    });
    const i = Qe(e.mark, "removed"), a = this.labelRect(1 - Qe(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Re(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", g = this.labelBox?.textWidth ?? a.width, w = b ? a.x + c + (a.width - c - g) / 2 : a.x + c;
      m.set(d, { x: w, y: a.y, anchor: "start", width: g + 1, line: C.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + Ht.markInset, y: a.y + C.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? Ht.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(e.status, { x: h.x, y: h.y, scale: Ht.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(z(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Ht.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        J(d, 0);
        return;
      }
      D(d, "style", `stroke-width: ${$(p.still ? u.still : u.start + u.grow * p.phase)}px`), J(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ae = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, j = {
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
function Pi(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of t) {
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
  for (let f = 0; f < j.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const b = i.get(m) ?? [], g = r.get(m) ?? [];
      if (b.length === 0 && g.length === 0) continue;
      const w = b.length > 0 ? Math.max(...b.map((M) => u.get(M) ?? 0)) + 1 : -1 / 0, x = g.length > 0 ? Math.min(...g.map((M) => u.get(M) ?? 0)) - 1 : 1 / 0;
      if (w > x) continue;
      const y = [...b.map((M) => (u.get(M) ?? 0) + 1), ...g.map((M) => (u.get(M) ?? 0) - 1)].sort((M, O) => M - O), k = y[Math.floor((y.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(x, Math.max(w, k)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function Wc(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), o = new Set(t.groups.map((S) => S.id)), r = /* @__PURE__ */ new Map();
  for (const S of t.nodes) r.set(S.id, e === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const A = r.get(S.id);
    c.has(A) || (c.add(A), a.push(A));
  }
  const l = [];
  for (const S of i) {
    const A = r.get(S.from), E = r.get(S.to);
    A !== E && l.push({ id: S.id, from: A, to: E });
  }
  const h = Pi(a, l), u = /* @__PURE__ */ new Set();
  for (const S of l)
    u.add(S.from), u.add(S.to);
  const d = a.filter((S) => !u.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([E]) => u.has(E)).map(([, E]) => E)) + 1, A = u.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((E, R) => h.rank.set(E, R % Math.max(1, A)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const A = t.nodes.filter((G) => r.get(G.id) === S).map((G) => G.id), E = new Set(A), R = i.filter((G) => E.has(G.from) && E.has(G.to)).map((G) => ({ id: G.id, from: G.from, to: G.to })), U = Pi(A, R);
    let F = 0;
    for (const G of A) {
      const he = U.rank.get(G) ?? 0;
      p.set(G, he), F = Math.max(F, he);
    }
    f.set(S, F + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const A = h.rank.get(S) ?? 0;
    m.set(A, Math.max(m.get(A) ?? 1, f.get(S) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), g = [];
  let w = 0;
  for (const S of [...m.keys()].sort((A, E) => A - E))
    b.set(S, w), w > 0 && g.push(w), w += m.get(S) ?? 1;
  const x = /* @__PURE__ */ new Map();
  for (const S of n) {
    const A = r.get(S);
    x.set(S, (b.get(h.rank.get(A) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const y = /* @__PURE__ */ new Set();
  for (const S of i) (x.get(S.from) ?? 0) > (x.get(S.to) ?? 0) && y.add(S.id);
  const k = Math.max(0, w - 1);
  if (e === "units") return { rank: x, reversed: y, breaks: g, maxRank: k };
  const M = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const A = x.get(S.id) ?? 0, E = M.get(S.group);
    M.set(S.group, E ? [Math.min(E[0], A), Math.max(E[1], A)] : [A, A]);
  }
  const O = [];
  for (let S = 1; S <= k; S++) [...M.values()].some(([A, E]) => A < S && S <= E) || O.push(S);
  return { rank: x, reversed: y, breaks: O, maxRank: k };
}
function cn(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? j.nodeGap : n(t) || n(e) ? (j.nodeGap + j.dummyGap) / 2 : j.dummyGap;
}
function Ng(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((v) => v.id));
  for (const { node: v, layer: P } of t.nodes) {
    const L = e ? v.height : v.width, N = { key: `n:${v.id}`, kind: "node", layer: P, c: L, m: e ? v.width : v.height, anchor: L / 2, group: v.group !== null && o.has(v.group) ? v.group : null, node: v, pos: 0, offset: 0 };
    n.push(N), s.set(N.key, N);
  }
  for (const v of t.anchors) {
    const P = Math.max(j.thin, j.corridorShare * v.corridor), L = { key: v.key, kind: "anchor", layer: v.layer, c: P, m: 0, anchor: P / 2, group: null, pos: 0, offset: 0, ...v.pin ? { pin: v.pin } : {} };
    n.push(L), s.set(L.key, L);
  }
  const r = /* @__PURE__ */ new Map();
  for (const v of n) {
    if (v.group === null) continue;
    const P = r.get(v.group);
    r.set(v.group, P ? { first: Math.min(P.first, v.layer), last: Math.max(P.last, v.layer) } : { first: v.layer, last: v.layer });
  }
  const i = Math.min(0, ...n.map((v) => v.layer));
  for (const v of t.groups)
    r.has(v.id) || (n.push({ key: `h:${v.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: v.id, pos: 0, offset: 0 }), r.set(v.id, { first: i, last: i }));
  const a = [];
  for (const v of t.edges) {
    const P = s.get(v.from), L = s.get(v.to);
    if (!P || !L || P.layer >= L.layer) continue;
    const N = v.edge, H = P.group, Z = L.group, W = P.layer, re = L.layer, ce = (W + re) / 2;
    let $e = W + 1;
    for (let pe = W + 1; pe < re; pe += 2) Math.abs(pe - ce) < Math.abs($e - ce) && ($e = pe);
    const Te = [P];
    let tt = null, _t = null;
    const Ze = Math.max(j.lineHalf, j.corridorShare * 0.5 * N.corridor);
    for (let pe = W + 1; pe < re; pe++) {
      let Ue = null;
      const on = H !== null ? r.get(H) : void 0, Ft = Z !== null ? r.get(Z) : void 0;
      if (H !== null && H === Z) Ue = H;
      else {
        const rt = on !== void 0 && pe <= on.last, Cn = Ft !== void 0 && pe >= Ft.first;
        rt && Cn ? Ue = pe - W <= re - pe ? H : Z : rt ? Ue = H : Cn && (Ue = Z);
      }
      let Et;
      if (pe === $e && v.labelled && N.label) {
        const rt = N.labelGap + N.statusRoom;
        Et = e ? { key: `l:${N.id}`, kind: "label", layer: pe, c: N.label.height + rt + Ze, m: N.label.width + 2 * j.labelPadMain, anchor: N.label.height + rt, group: Ue, pos: 0, offset: 0 } : { key: `l:${N.id}`, kind: "label", layer: pe, c: Ze + rt + N.label.width, m: N.label.height + 2 * j.labelPadMain, anchor: Ze, group: Ue, pos: 0, offset: 0 }, tt = Et;
      } else {
        const rt = Math.max(j.thin, j.corridorShare * N.corridor);
        Et = { key: `d:${N.id}:${String(pe)}`, kind: "dummy", layer: pe, c: rt, m: 0, anchor: rt / 2, group: Ue, pos: 0, offset: 0 };
      }
      pe === $e && (_t = Et), n.push(Et), Te.push(Et);
    }
    Te.push(L), a.push({ id: N.id, edge: N, elements: Te, labelEl: tt, midEl: _t ?? P });
  }
  const c = new Map(t.groups.map((v) => [v.id, v.labelWidth])), l = t.flip === !0 && !e, h = e || l ? 0 : j.groupHeader, u = l ? j.groupHeader : 0;
  if (!e)
    for (const [v, P] of r) {
      const L = l ? a.some((H) => H.elements.some((Z, W) => W + 1 < H.elements.length && Z.layer === P.last && Z.group === v && H.elements[W + 1].group !== v)) : a.some((H) => H.elements.some((Z, W) => W > 0 && Z.layer === P.first && Z.group === v && H.elements[W - 1].group !== v)), N = l ? P.last : P.first;
      L && n.push({ key: `t:${v}`, kind: "title", layer: N, c: c.get(v) ?? 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((v) => v.layer)), f = Math.max(...n.map((v) => v.layer));
  for (const [v, P] of r)
    for (let L = P.first; L <= P.last; L++)
      n.some((N) => N.layer === L && N.group === v) || n.push({ key: `h:${v}:${String(L)}`, kind: "hold", layer: L, c: 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const v of n) p[v.layer - d]?.push(v);
  const m = (v) => v - d, b = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), x = (v, P, L) => {
    let N = w.get(v);
    N || (N = /* @__PURE__ */ new Map(), w.set(v, N)), N.set(P, L);
  };
  for (const v of a)
    for (let P = 0; P + 1 < v.elements.length; P++) {
      const L = v.elements[P], N = v.elements[P + 1];
      g.set(L, [...g.get(L) ?? [], N]), b.set(N, [...b.get(N) ?? [], L]);
      const H = L.kind !== "node" && N.kind !== "node" ? 8 : L.kind !== "node" || N.kind !== "node" ? 2 : 1;
      x(L, N, H), x(N, L, H);
    }
  const y = t.nodes.map(({ node: v }) => s.get(`n:${v.id}`)).filter((v) => v !== void 0);
  Wg(p, b, g, y, a);
  const k = /* @__PURE__ */ new Map();
  for (const [v, P] of r) k.set(v, { group: v, first: P.first, last: P.last, members: n.filter((L) => L.group === v), size: 0, top: 0 });
  Hg(p, a, k, m), Ug(a);
  for (const v of k.values()) Bg(v, p, m, b, g, w, e, c.get(v.group) ?? 0);
  Vg(p, k, b, g, w);
  const M = (v) => {
    if (v.group !== null) {
      const P = k.get(v.group);
      if (P) return P.top + v.offset;
    }
    return v.pos;
  };
  Xg(a, p, m, k, M);
  const O = Yg(a, M), S = /* @__PURE__ */ new Map();
  for (const v of a) {
    const P = v.elements[0], L = v.elements[v.elements.length - 1], N = [{ layer: P.layer, m: 0, c: O.get(`out:${v.id}`) ?? M(P) + P.anchor, el: P, side: "start" }];
    for (let H = 1; H + 1 < v.elements.length; H++) {
      const Z = v.elements[H], W = M(Z) + Z.anchor;
      Z.kind === "label" ? N.push({ layer: Z.layer, m: 0, c: W, el: Z, side: "start" }, { layer: Z.layer, m: 0, c: W, el: Z, side: "end" }) : N.push({ layer: Z.layer, m: 0, c: W, el: Z, side: "through" });
    }
    N.push({ layer: L.layer, m: 0, c: O.get(`in:${v.id}`) ?? M(L) + L.anchor, el: L, side: "end" });
    for (let H = 1; H < N.length; H++) {
      const Z = N[H], W = N[H - 1];
      (Z.el.kind === "dummy" && Math.abs(Z.c - W.c) < j.snap || Math.abs(Z.c - W.c) < 0.5) && (Z.c = W.c);
    }
    for (let H = N.length - 2; H > 0; H--) {
      const Z = N[H], W = N[H + 1];
      Z.el.kind === "dummy" && Math.abs(Z.c - W.c) < j.snap && (Z.c = W.c);
    }
    for (let H = 1; H < N.length; H++) {
      const Z = N[H], W = N[H - 1];
      Z.el.kind === "node" && Math.abs(Z.c - W.c) < 2 && (Z.c = W.c);
    }
    S.set(v.id, N);
  }
  const A = [];
  for (const [v, P] of S)
    for (let L = 0; L + 1 < P.length; L++) {
      const N = P[L], H = P[L + 1];
      N.layer === H.layer || Math.abs(N.c - H.c) < 0.5 || A.push({ chain: v, index: L, layer: N.layer, a: N, b: H, lo: 0, hi: 0, lane: 0 });
    }
  const E = /* @__PURE__ */ new Map();
  for (const v of A) E.set(v.layer, [...E.get(v.layer) ?? [], v]);
  const R = /* @__PURE__ */ new Map(), U = (v, P) => v.el.kind === "node" ? P === "start" ? j.startClear : j.endClear : v.el.kind === "label" ? j.corner : 0;
  for (const [v, P] of E) {
    const L = Zg(P.map((H) => [Math.min(H.a.c, H.b.c) - j.laneGap / 2, Math.max(H.a.c, H.b.c) + j.laneGap / 2]));
    let N = Math.max(...P.map((H) => U(H.a, "start") + U(H.b, "end"))) + 2 * j.corner + (L - 1) * j.laneGap;
    for (const H of k.values())
      H.last === v && (N += j.groupPad + j.bendClear + u), H.first === v + 1 && (N += j.groupPad + j.bendClear + h);
    R.set(m(v + 1), N);
  }
  const F = p.map((v) => Math.max(0, ...v.map((P) => P.m))), G = /* @__PURE__ */ new Map(), he = /* @__PURE__ */ new Map();
  for (const v of k.values())
    G.set(v.group, j.groupPad + h), he.set(v.group, j.groupPad + u);
  const q = [...k.values()].map((v) => ({ ...v, first: m(v.first), last: m(v.last) })), K = [];
  for (const v of a) {
    const P = v.elements[0], L = v.elements[v.elements.length - 1], N = v.edge.run ?? 0;
    N > 0 && P.kind === "node" && L.kind === "node" && K.push({ a: m(P.layer), b: m(L.layer), half: (P.m + L.m) / 2, run: N });
  }
  let ne = Ci(p, F, q, G, he, e, R, K);
  if (e) {
    let v = !1;
    for (const P of q) {
      const L = Ii(P, ne, F, he) - Ri(P, ne, F, G), N = (c.get(P.group) ?? 0) + 2 * j.groupPad;
      if (L < N) {
        const H = (N - L) / 2;
        G.set(P.group, (G.get(P.group) ?? 0) + H), he.set(P.group, (he.get(P.group) ?? 0) + H), v = !0;
      }
    }
    v && (ne = Ci(p, F, q, G, he, e, R, K));
  }
  const Y = (v) => ne[m(v.layer)] ?? 0, te = /* @__PURE__ */ new Map();
  for (const v of y) te.set(v.node?.id ?? v.key, { m: Y(v) - v.m / 2, c: M(v), mw: v.m, cw: v.c });
  const ue = /* @__PURE__ */ new Map();
  for (const v of q) {
    const P = Ri(v, ne, F, G), L = Ii(v, ne, F, he);
    let N = 1 / 0, H = -1 / 0;
    for (const ce of v.members) {
      if (ce.kind === "hold" || ce.kind === "title") continue;
      const $e = ne[m(ce.layer)] ?? 0;
      N = Math.min(N, $e - ce.m / 2), H = Math.max(H, $e + ce.m / 2);
    }
    let Z = N === 1 / 0 ? P : N - j.groupPad - h, W = H === -1 / 0 ? L : H + j.groupPad + u;
    const re = e ? (c.get(v.group) ?? 0) + 2 * j.groupPad : 0;
    if (W - Z < re) {
      const ce = (re - (W - Z)) / 2;
      Z = Math.max(P, Z - ce), W = Math.min(L, Math.max(W + ce, Z + re));
    }
    ue.set(v.group, { m: Z, c: v.top, mw: W - Z, cw: v.size });
  }
  for (const v of S.values())
    for (const P of v) {
      const L = P.el, N = Y(L), H = L.node?.attach, Z = P.c - M(L);
      L.kind === "node" ? P.m = P.side === "start" ? N + L.m / 2 - (H?.far(Z, L.c) ?? 0) : N - L.m / 2 + (H?.near(Z, L.c) ?? 0) : L.kind === "label" ? P.m = P.side === "start" ? N - L.m / 2 : N + L.m / 2 : P.m = N;
    }
  const ie = /* @__PURE__ */ new Map();
  for (const v of a) for (const P of v.elements) P.kind !== "node" && ie.set(P, v.id);
  const He = [...ue.values()];
  for (const v of A) {
    const P = Math.min(v.a.c, v.b.c) - j.bendClear, L = Math.max(v.a.c, v.b.c) + j.bendClear, N = (W, re) => re > P && W < L;
    let H = v.a.m, Z = v.b.m;
    v.a.el.kind === "node" ? H = Y(v.a.el) + v.a.el.m / 2 + j.startClear : v.a.el.kind === "label" && (H = v.a.m + j.corner), v.b.el.kind === "node" ? Z = Y(v.b.el) - v.b.el.m / 2 - j.endClear : v.b.el.kind === "label" && (Z = v.b.m - j.corner);
    for (const W of p[m(v.a.layer)] ?? [])
      W === v.a.el || W.kind !== "node" && W.kind !== "label" || ie.get(W) === v.chain || N(M(W), M(W) + W.c) && (H = Math.max(H, Y(W) + W.m / 2 + j.bendClear));
    for (const W of p[m(v.b.layer)] ?? [])
      W === v.b.el || W.kind !== "node" && W.kind !== "label" || ie.get(W) === v.chain || N(M(W), M(W) + W.c) && (Z = Math.min(Z, Y(W) - W.m / 2 - j.bendClear));
    for (const W of He) {
      if (!N(W.c, W.c + W.cw)) continue;
      const re = W.m, ce = W.m + W.mw;
      re > v.a.m && re < v.b.m && (Z = Math.min(Z, re - j.bendClear)), ce > v.a.m && ce < v.b.m && (H = Math.max(H, ce + j.bendClear));
    }
    if (Z - H < 2) {
      const W = (ne[m(v.a.layer)] ?? 0) + (F[m(v.a.layer)] ?? 0) / 2, re = (ne[m(v.b.layer)] ?? 0) - (F[m(v.b.layer)] ?? 0) / 2, ce = Math.min(v.b.m - 1, Math.max(v.a.m + 1, (W + re) / 2));
      H = ce - 1, Z = ce + 1;
    }
    v.lo = H, v.hi = Z;
  }
  for (const v of E.values()) Dg(v);
  const oe = /* @__PURE__ */ new Map();
  for (const v of a) {
    const P = S.get(v.id) ?? [], L = /* @__PURE__ */ new Map();
    for (const Ze of A) Ze.chain === v.id && L.set(Ze.index, Ze.lane);
    const N = [];
    P.forEach((Ze, pe) => {
      N.push({ m: Ze.m, c: Ze.c });
      const Ue = L.get(pe), on = P[pe + 1];
      Ue !== void 0 && on && N.push({ m: Ue, c: Ze.c }, { m: Ue, c: on.c });
    });
    const H = _s(Ss(N));
    let Z = null, W = null;
    const re = v.edge.label;
    if (re && v.labelEl) {
      const Ze = Y(v.labelEl), pe = M(v.labelEl) + v.labelEl.anchor;
      e ? (Z = { m: Ze - re.width / 2, c: pe - v.edge.labelGap - re.height, mw: re.width, cw: re.height }, W = { ...Z, c: Z.c - v.edge.statusRoom }) : (Z = { m: Ze - re.height / 2, c: pe + v.edge.labelGap, mw: re.height, cw: re.width }, W = { ...Z, c: Z.c + v.edge.statusRoom });
    }
    const ce = P[0], $e = P[P.length - 1], Te = v.midEl, tt = P.find((Ze) => Ze.el === Te), _t = Te === v.elements[0] || !tt ? { m: ce.m, c: ce.c } : { m: Y(Te), c: tt.c };
    oe.set(v.id, { cubics: H, first: { m: ce.m, c: ce.c }, last: { m: $e.m, c: $e.c }, label: Z, labelAside: W, mid: _t });
  }
  let fe = 1 / 0, _ = -1 / 0, V = 1 / 0, se = -1 / 0;
  const Q = (v) => {
    fe = Math.min(fe, v.m), _ = Math.max(_, v.m + v.mw), V = Math.min(V, v.c), se = Math.max(se, v.c + v.cw);
  };
  for (const v of te.values()) Q(v);
  for (const v of ue.values()) Q(v);
  for (const v of oe.values()) {
    for (const P of v.cubics) for (const L of P) Q({ m: L.m, c: L.c, mw: 0, cw: 0 });
    v.label && Q(v.label), v.labelAside && Q(v.labelAside);
  }
  for (const v of p) for (const P of v) P.kind === "anchor" && Q({ m: Y(P), c: M(P), mw: 0, cw: P.c });
  return fe === 1 / 0 && (fe = 0, _ = 0, V = 0, se = 0), { nodes: te, groups: ue, chains: oe, extent: { m0: fe, m1: _, c0: V, c1: se } };
}
function Zg(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function Dg(t) {
  const e = (r) => [Math.min(r.a.c, r.b.c), Math.max(r.a.c, r.b.c)], n = t.slice().sort((r, i) => e(r)[0] - e(i)[0]), s = [];
  let o = -1 / 0;
  for (const r of n) {
    const [i, a] = e(r), c = s[s.length - 1];
    c && i < o + j.laneGap ? (c.push(r), o = Math.max(o, a)) : (s.push([r]), o = a);
  }
  for (const r of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = r.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = r.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], h = Math.max(...l.map((f) => f.lo)), u = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(j.laneGap * 1.5, f / (d - 1)) : 0, m = (h + u) / 2;
      l.forEach((b, g) => {
        b.lane = d === 1 ? (b.lo + b.hi) / 2 : m + (g - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Ss(t) {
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
function Ri(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function Ii(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function Ci(t, e, n, s, o, r, i, a = []) {
  const c = [], l = r ? j.minRankGapRight : j.minRankGapDown;
  let h = 0;
  for (let u = 0; u < t.length; u++) {
    if (u === 0) {
      c.push(0);
      continue;
    }
    let d = j.layerGap;
    const f = t[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(u) ?? 0);
    for (const p of n)
      p.first === u && (d = Math.max(d, (s.get(p.group) ?? 0) + j.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + j.frameClear));
    h += (e[u - 1] ?? 0) / 2 + d + (e[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (c[p.a] ?? 0) + p.half + p.run));
    c.push(h);
  }
  return c;
}
function Fg(t, e, n) {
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
function ji(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += Fg(t, e, s);
  return n;
}
function ms(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function Wg(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const b = m.pop();
      if (r.has(b)) continue;
      r.set(b, i++);
      const g = n.get(b) ?? [];
      for (let w = g.length - 1; w >= 0; w--) m.push(g[w]);
    }
  };
  for (const p of t) for (const m of p) m.kind === "anchor" && (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of o) for (const m of p.elements) r.has(m) || r.set(m, i++);
  for (const p of t) for (const m of p) r.has(m) || r.set(m, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const b of t)
      for (const g of b) {
        if (g.group === null) continue;
        const w = m.get(g.group) ?? { sum: 0, n: 0 };
        w.sum += p(g), w.n += 1, m.set(g.group, w);
      }
    for (const [b, g] of m) c.set(b, g.sum / g.n);
  }, h = (p) => r.get(p) ?? 0;
  l(h);
  for (let p = 0; p < t.length; p++) t[p] = Li(t[p] ?? [], h, c);
  let u = t.map((p) => p.slice()), d = ji(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((k, M) => b.set(k, y.length > 1 ? M / (y.length - 1) : 0.5));
    const g = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const y of g) {
      const k = t[y] ?? [], M = (S) => {
        const E = ((m ? e.get(S) : n.get(S)) ?? []).map((R) => b.get(R)).filter((R) => R !== void 0);
        return E.length === 0 ? b.get(S) ?? 0 : E.reduce((R, U) => R + U, 0) / E.length;
      }, O = new Map(k.map((S) => [S, M(S)]));
      t[y] = Li(k, (S) => O.get(S) ?? 0, c), t[y]?.forEach((S, A, E) => b.set(S, E.length > 1 ? A / (E.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((k, M) => w.set(k, y.length > 1 ? M / (y.length - 1) : 0.5));
    l((y) => w.get(y) ?? 0), Gg(t, e, n);
    const x = ji(t, n);
    x < d ? (d = x, u = t.map((y) => y.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = u[p] ?? [];
}
function Gg(t, e, n) {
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
          const d = o(h, e), f = o(u, e), p = o(h, n), m = o(u, n), b = ms(d, f) + ms(p, m);
          ms(f, d) + ms(m, p) < b && (c[l] = u, c[l + 1] = h, s.set(h, l + 1), s.set(u, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function Li(t, e, n) {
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
function Hg(t, e, n, s) {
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
function Gc(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(j.portEdge, n.nearStart), Math.max(j.portEdge, n.nearEnd)] : [Math.max(j.portEdge, n.farStart), Math.max(j.portEdge, n.farEnd)] : [j.portEdge, j.portEdge];
}
function Hc(t, e) {
  return Math.max(j.portGap, Math.min(j.portCorridorMax, t + e));
}
function Ug(t) {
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
      const [l, h] = Gc(s.node, i), u = Math.max(0, ...a);
      r = Math.max(r, l + h + (c - 1) * Hc(u, u) + (c > 1 ? 0 : 2 * j.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function Bg(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter((x) => c.has(x)));
  for (const w of l) {
    let x = 0;
    w.forEach((y, k) => {
      k > 0 && (x += cn(w[k - 1], y)), y.offset = x, x += y.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const x = w % 2 === 0 ? l : l.slice().reverse();
    for (const y of x)
      y.forEach((k, M) => {
        if (k.kind === "title") return;
        const O = [...s.get(k) ?? [], ...o.get(k) ?? []].filter((F) => c.has(F));
        let S = k.offset;
        if (O.length > 0) {
          let F = 0, G = 0;
          for (const he of O) {
            const q = r.get(k)?.get(he) ?? 1;
            F += q * (he.offset + he.anchor), G += q;
          }
          S = F / G - k.anchor;
        }
        const A = y[M - 1], E = y[M + 1], R = A ? A.offset + A.c + cn(A, k) : -1 / 0, U = E ? E.offset - k.c - cn(k, E) : 1 / 0;
        k.offset = Math.min(Math.max(S, R), Math.max(R, U));
      });
  }
  const h = l.find((w) => w.some((x) => x.kind === "title")), u = h?.find((w) => w.kind === "title");
  if (h && u) {
    const w = t.members.filter((k) => k.kind !== "hold" && k.kind !== "title");
    u.offset = w.length > 0 ? Math.min(...w.map((k) => k.offset)) : 0;
    let x = u.offset + u.c, y = u;
    for (const k of h)
      k === u || k.kind === "hold" || (k.offset = Math.max(k.offset, x + cn(y, k)), x = k.offset + k.c, y = k);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const w of t.members)
    w.kind !== "hold" && (d = Math.min(d, w.offset), f = Math.max(f, w.offset + w.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = j.groupPad + (i ? j.groupHeader : 0);
  let m = f - d;
  const b = i ? j.groupHeader : a;
  let g = 0;
  m < b && (g = (b - m) / 2, m = b);
  for (const w of t.members) w.offset = w.kind === "hold" ? p + g : w.offset - d + p + g;
  t.size = p + m + j.groupPad;
}
function Vg(t, e, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const g of e.values()) {
    const w = { kind: "block", block: g, top: 0 };
    r.push(w);
    for (const x of g.members) i.set(x, w);
  }
  for (const g of t)
    for (const w of g) {
      if (i.has(w)) continue;
      const x = { kind: "el", el: w, top: 0 };
      r.push(x), i.set(w, x);
    }
  const a = (g) => g.kind === "el" ? g.el.c : g.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const g of r)
    c.set(g, /* @__PURE__ */ new Map()), l.set(g, /* @__PURE__ */ new Map());
  for (const g of t)
    for (let w = 0; w + 1 < g.length; w++) {
      const x = g[w], y = g[w + 1], k = i.get(x), M = i.get(y);
      if (k === M) continue;
      const O = k.kind === "block" || M.kind === "block" ? j.blockGap : cn(x, y), S = l.get(k)?.get(M) ?? -1 / 0;
      O > S && (l.get(k)?.set(M, O), c.get(M)?.set(k, O));
    }
  const h = new Map(r.map((g) => [g, c.get(g)?.size ?? 0])), u = r.filter((g) => h.get(g) === 0), d = [];
  for (; u.length > 0; ) {
    const g = u.shift();
    d.push(g);
    for (const w of l.get(g)?.keys() ?? []) {
      const x = (h.get(w) ?? 0) - 1;
      h.set(w, x), x === 0 && u.push(w);
    }
  }
  if (d.length < r.length) {
    const g = new Set(d);
    for (const w of r) g.has(w) || d.push(w);
  }
  for (const g of d) {
    let w = 0;
    for (const [x, y] of c.get(g) ?? []) w = Math.max(w, x.top + a(x) + y);
    g.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [g, w] of i) f.set(g, w.kind === "block" ? g.offset + g.anchor : g.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const g of r) {
    const w = [], x = g.kind === "el" ? [g.el] : g.block.members;
    for (const y of x)
      for (const k of [...n.get(y) ?? [], ...s.get(y) ?? []]) {
        const M = i.get(k);
        !M || M === g || w.push({ own: f.get(y) ?? 0, other: M, otherRel: f.get(k) ?? 0, w: o.get(y)?.get(k) ?? 1 });
      }
    p.set(g, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of r) m.set(g, { preds: [...c.get(g) ?? []], succs: [...l.get(g) ?? []] });
  const b = d.slice().reverse();
  for (let g = 0; g < 60; g++) {
    const w = g % 2 === 0 ? d : b;
    let x = 0;
    for (const y of w) {
      const k = p.get(y) ?? [];
      if (k.length === 0) continue;
      let M = 0, O = 0;
      for (const F of k)
        M += F.w * (F.other.top + F.otherRel - F.own), O += F.w;
      const S = M / O;
      let A = -1 / 0, E = 1 / 0;
      const R = m.get(y);
      for (const [F, G] of R?.preds ?? []) A = Math.max(A, F.top + a(F) + G);
      for (const [F, G] of R?.succs ?? []) E = Math.min(E, F.top - a(y) - G);
      A > E && (E = A);
      const U = Math.min(Math.max(S, A), E);
      x = Math.max(x, Math.abs(U - y.top)), y.top = U;
    }
    if (x < 0.05 && g > 4) break;
  }
  for (const g of r)
    g.kind === "el" ? g.el.pos = g.top : g.block.top = g.top;
}
function Xg(t, e, n, s, o) {
  const r = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top + u.size + j.blockGap : o(l) + l.c + cn(l, h);
  }, i = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top - j.blockGap : o(l) - cn(h, l);
  }, a = (l, h) => {
    const u = e[n(l.layer)] ?? [], d = u.indexOf(l), f = u[d - 1], p = u[d + 1], m = o(l) + h;
    if (f && r(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const b = l.group !== null ? s.get(l.group) : void 0;
    if (b) {
      const g = l.offset + h;
      if (g < j.groupPad - 0.01 || g + l.c > b.size - j.groupPad + 0.01) return !1;
      l.offset = g;
    } else l.pos += h;
    return !0;
  }, c = (l) => l.kind === "node" ? o(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : o(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const h of t)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [c(h.elements[u - 1]) - f, c(h.elements[u + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < j.straightReach).sort((m, b) => Math.abs(m) - Math.abs(b));
        for (const m of p) if (a(d, m)) break;
      }
}
function Yg(t, e) {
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
      c.sort((O, S) => O.other - S.other || O.key.localeCompare(S.key));
      const l = e(r), [h, u] = Gc(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : r.c - u), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), b = c.length;
      if (b === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const g = [];
      for (let O = 0; O + 1 < b; O++) g.push(Math.max(j.portSpread, Hc(c[O].corridor, c[O + 1].corridor)));
      const w = g.reduce((O, S) => O + S, 0), x = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, y = w * x;
      let k = m - y / 2;
      k < f && (k = f), k + y > p && (k = Math.max(f, p - y));
      let M = k;
      c.forEach((O, S) => {
        n.set(O.key, M), M += (g[S] ?? 0) * x;
      });
    }
  return n;
}
function Ni(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const gs = 0.5523;
function _s(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const o = t[s], r = t[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(Ni(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(j.corner, a / 2, c / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, u = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Ni(n, d)), l > 0.01 && e.push([d, { m: d.m + h.m * l * gs, c: d.c + h.c * l * gs }, { m: f.m - u.m * l * gs, c: f.c - u.c * l * gs }, f]), n = f;
  }
  return e;
}
function Ho(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function qg(t) {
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
function Uo(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map((_) => _.id)), i = t.edges.filter((_) => o.has(_.from) && o.has(_.to) && _.from !== _.to).map((_) => {
    const V = e.reversed.has(_.id), se = V ? _.to : _.from, Q = V ? _.from : _.to;
    return { edge: _, u: se, v: Q, reversed: V, bu: Ho(n, e.rank.get(se) ?? 0), bv: Ho(n, e.rank.get(Q) ?? 0) };
  }), a = i.filter((_) => _.bu !== _.bv), c = (_) => _.bv === _.bu + 1, l = [];
  n.bands.forEach(([_, V], se) => {
    const Q = a.some((Z) => Z.bv === se) ? 1 : 0, v = { right: s, flip: n.bands.length > 1 && se % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, P = /* @__PURE__ */ new Set();
    for (const Z of t.nodes) {
      const W = e.rank.get(Z.id) ?? 0;
      W < _ || W > V || (P.add(Z.id), v.nodes.push({ node: Z, layer: 2 * (W - _ + Q) }));
    }
    const L = new Set(t.nodes.filter((Z) => P.has(Z.id) && Z.group !== null).map((Z) => Z.group));
    v.groups = t.groups.filter((Z) => L.has(Z.id) || se === 0 && !t.nodes.some((W) => W.group === Z.id));
    const N = 2 * (V - _ + Q + 1), H = (Z) => 2 * ((e.rank.get(Z) ?? 0) - _ + Q);
    for (const Z of i)
      if (Z.bu === se && Z.bv === se) v.edges.push({ edge: Z.edge, from: `n:${Z.u}`, to: `n:${Z.v}`, labelled: !0 });
      else if (Z.bu === se) {
        const W = `x:${Z.edge.id}`, re = c(Z);
        v.anchors.push({ key: W, layer: re ? H(Z.u) + 2 : N, corridor: Z.edge.corridor, ...re ? { pin: "last" } : {} }), v.edges.push({ edge: Z.edge, from: `n:${Z.u}`, to: W, labelled: !0 });
      } else if (Z.bv === se) {
        const W = `e:${Z.edge.id}`, re = c(Z);
        v.anchors.push({ key: W, layer: re ? H(Z.v) - 2 : 0, corridor: Z.edge.corridor, ...re ? { pin: "first" } : {} }), v.edges.push({ edge: Z.edge, from: W, to: `n:${Z.v}`, labelled: !1 });
      }
    l.push(Ng(v));
  });
  const h = n.bands.length > 1;
  for (let _ = 1; _ < l.length; _ += 2) h && (l[_] = qg(l[_]));
  const u = (_) => _ % 2 === 0 ? "high" : "low", d = (_) => _ % 2 === 0 ? "low" : "high", f = (_) => u(_.bu) === d(_.bv) && !c(_), p = Math.min(j.gutterLaneMax, Math.max(j.laneGap, ...a.map((_) => j.corridorShare * _.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    if (f(_)) continue;
    const V = _.bv - 1;
    m.set(V, [...m.get(V) ?? [], _]);
  }
  const b = Math.max(0, ...l.map((_) => _.extent.m1 - _.extent.m0)), g = [];
  let w = 0;
  l.forEach((_, V) => {
    const se = V % 2 === 1 && h ? b - _.extent.m1 : -_.extent.m0;
    g.push({ dm: se, dc: w - _.extent.c0 });
    const Q = m.get(V)?.length ?? 0;
    w += _.extent.c1 - _.extent.c0 + 2 * j.gutterPad + Math.max(0, Q - 1) * p;
  });
  const x = (_, V) => ({ m: V.m + (g[_]?.dm ?? 0), c: V.c + (g[_]?.dc ?? 0) }), y = (_, V) => ({ ...V, m: V.m + (g[_]?.dm ?? 0), c: V.c + (g[_]?.dc ?? 0) }), k = (_) => {
    const V = l[_.bu]?.chains.get(_.edge.id);
    return V ? x(_.bu, V.last) : { m: 0, c: 0 };
  }, M = (_) => {
    const V = l[_.bv]?.chains.get(_.edge.id);
    return V ? x(_.bv, V.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const _ of ["high", "low"]) {
    const V = a.filter((Q) => !c(Q) && (u(Q.bu) === _ || d(Q.bv) === _)), se = (Q) => f(Q) ? Math.abs(M(Q).c - k(Q).c) : 1 / 0;
    V.sort((Q, v) => se(Q) - se(v) || k(Q).c - k(v).c || Q.edge.id.localeCompare(v.edge.id)), V.forEach((Q, v) => O.set(`${_}|${Q.edge.id}`, _ === "high" ? b + j.lanePad + v * j.laneGap : -20 - v * j.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [_, V] of m) {
    const se = (L) => c(L) ? Math.abs(M(L).m - k(L).m) : 1e9 + k(L).c, Q = V.slice().sort((L, N) => se(N) - se(L) || L.edge.id.localeCompare(N.edge.id)), v = l[_], P = (g[_]?.dc ?? 0) + (v?.extent.c1 ?? 0) + j.gutterPad;
    Q.forEach((L, N) => S.set(L, P + (Q.length - 1 - N) * p));
  }
  const A = (_) => s ? { x: _.m, y: _.c } : { x: _.c, y: _.m }, E = (_) => s ? { x: _.m, y: _.c, width: _.mw, height: _.cw } : { x: _.c, y: _.m, width: _.cw, height: _.mw }, R = /* @__PURE__ */ new Map(), U = /* @__PURE__ */ new Map(), F = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map();
  l.forEach((_, V) => {
    for (const [se, Q] of _.nodes) {
      const v = y(V, Q);
      R.set(se, E(v));
      const P = e.rank.get(se) ?? 0, L = G.get(P);
      G.set(P, L ? { m0: Math.min(L.m0, v.m), m1: Math.max(L.m1, v.m + v.mw), c0: Math.min(L.c0, v.c), c1: Math.max(L.c1, v.c + v.cw) } : { m0: v.m, m1: v.m + v.mw, c0: v.c, c1: v.c + v.cw });
    }
    for (const [se, Q] of _.groups) {
      const v = E(y(V, Q));
      U.has(se) || U.set(se, v), F.set(se, [...F.get(se) ?? [], v]);
    }
  });
  const he = (_, V) => V.map((se) => x(_, se)), q = /* @__PURE__ */ new Map();
  for (const _ of i) {
    const V = l[_.bu]?.chains.get(_.edge.id);
    if (!V) continue;
    let se = V.cubics.map((W) => he(_.bu, W)), Q = x(_.bu, V.mid);
    const v = V.label ? y(_.bu, V.label) : null, P = V.labelAside ? y(_.bu, V.labelAside) : null;
    if (_.bu !== _.bv) {
      const W = l[_.bv]?.chains.get(_.edge.id);
      if (!W) continue;
      const re = x(_.bu, V.last), ce = x(_.bv, W.first), $e = O.get(`${u(_.bu)}|${_.edge.id}`) ?? b;
      if (c(_)) {
        const Te = S.get(_) ?? (re.c + ce.c) / 2;
        se.push(..._s(Ss([re, { m: re.m, c: Te }, { m: ce.m, c: Te }, ce]))), V.label || (Q = { m: (re.m + ce.m) / 2, c: Te });
      } else if (f(_))
        se.push(..._s(Ss([re, { m: $e, c: re.c }, { m: $e, c: ce.c }, ce]))), V.label || (Q = { m: $e, c: (re.c + ce.c) / 2 });
      else {
        const Te = O.get(`${d(_.bv)}|${_.edge.id}`) ?? 0, tt = S.get(_) ?? re.c;
        se.push(..._s(Ss([re, { m: $e, c: re.c }, { m: $e, c: tt }, { m: Te, c: tt }, { m: Te, c: ce.c }, ce]))), V.label || (Q = { m: $e, c: (re.c + tt) / 2 });
      }
      se.push(...W.cubics.map((Te) => he(_.bv, Te)));
    }
    if (_.reversed && (se = se.slice().reverse().map((W) => [W[3], W[2], W[1], W[0]])), se.length === 0) continue;
    const L = se.map((W) => W.map(A)), N = L[L.length - 1];
    let H = { x: N[3].x - N[2].x, y: N[3].y - N[2].y };
    Math.hypot(H.x, H.y) < 0.01 && (H = { x: N[3].x - N[0].x, y: N[3].y - N[0].y });
    const Z = Math.hypot(H.x, H.y) || 1;
    q.set(_.edge.id, {
      id: _.edge.id,
      segments: L,
      mid: A(Q),
      axis: s ? "horizontal" : "vertical",
      label: v ? E(v) : null,
      labelAside: P ? E(P) : null,
      start: L[0][0],
      end: N[3],
      endDirection: { x: H.x / Z, y: H.y / Z }
    });
  }
  let K = 1 / 0, ne = 1 / 0, Y = -1 / 0, te = -1 / 0;
  const ue = (_) => {
    K = Math.min(K, _.x), ne = Math.min(ne, _.y), Y = Math.max(Y, _.x + _.width), te = Math.max(te, _.y + _.height);
  };
  for (const _ of R.values()) ue(_);
  for (const _ of F.values()) for (const V of _) ue(V);
  for (const _ of q.values()) {
    _.label && ue(_.label), _.labelAside && ue(_.labelAside);
    for (const V of _.segments) for (const se of V) ue({ x: se.x, y: se.y, width: 0, height: 0 });
  }
  K === 1 / 0 && (K = 0, ne = 0, Y = 0, te = 0);
  const ie = j.margin - K, He = j.margin - ne, oe = (_) => ({ x: _.x + ie, y: _.y + He, width: _.width, height: _.height }), fe = (_) => ({ x: _.x + ie, y: _.y + He });
  for (const [_, V] of R) R.set(_, oe(V));
  for (const [_, V] of U) U.set(_, oe(V));
  for (const [_, V] of F) F.set(_, V.map(oe));
  for (const [_, V] of q)
    q.set(_, {
      ...V,
      segments: V.segments.map((se) => se.map(fe)),
      mid: fe(V.mid),
      label: V.label ? oe(V.label) : null,
      labelAside: V.labelAside ? oe(V.labelAside) : null,
      start: fe(V.start),
      end: fe(V.end)
    });
  return {
    layout: { direction: t.direction, width: Y - K + 2 * j.margin, height: te - ne + 2 * j.margin, nodes: R, groups: U, groupParts: F, edges: q, bands: n.bands.length },
    rankExtent: G
  };
}
function Bo(t, e, n) {
  const s = ae.height - 2 * ae.pad, o = ae.height * n - 2 * ae.pad;
  return Math.min(ae.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function Jg(t, e) {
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
          if (s.has(d + 1) && e(l, d) >= j.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      c.push([l, u]), l = u + 1;
    }
    if (c.length < 2 || c.length > j.foldMax) continue;
    const h = c.map((u) => u.join("-")).join(",");
    r.has(h) || (r.add(h), i.push({ bands: c }));
  }
  return i;
}
function Kg(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (y, k) => {
    let M = 1 / 0, O = -1 / 0, S = 1 / 0, A = -1 / 0;
    for (let E = y; E <= k; E++) {
      const R = t.rankExtent.get(E);
      R && (M = Math.min(M, R.m0), O = Math.max(O, R.m1), S = Math.min(S, R.c0), A = Math.max(A, R.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: O - M, cross: A - S };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = i(0, e.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (y, k) => o ? Bo(y, k, r) : Bo(k, y, r), p = new Set(n.nodes.map((y) => y.id)), m = new Map(n.nodes.map((y) => [y.id, y.group])), b = n.edges.filter((y) => p.has(y.from) && p.has(y.to) && y.from !== y.to), g = f(c, l), w = [], x = (y, k) => {
    if (!k) return !0;
    const M = j.foldTie;
    return y.zoom > k.zoom * M ? !0 : k.zoom > y.zoom * M ? !1 : y.wraps !== k.wraps ? y.wraps < k.wraps : y.inner !== k.inner ? y.inner < k.inner : y.plan.bands.length < k.plan.bands.length;
  };
  for (const y of Jg(e, (k, M) => i(k, M).main)) {
    let k = 0, M = 0;
    for (const [R, U] of y.bands) {
      const F = i(R, U);
      k = Math.max(k, F.main), M += F.cross + d * j.bandSlack;
    }
    const O = y.bands.length;
    M += d * (1 - j.bandSlack) + (O - 1) * (2 * j.gutterPad + j.laneGap), k += u + 2 * j.lanePad + 2 * j.laneGap;
    const S = (R) => Ho(y, e.rank.get(R) ?? 0);
    let A = 0, E = 0;
    for (const R of b) {
      if (S(R.from) === S(R.to)) continue;
      A++;
      const U = m.get(R.from) ?? null;
      U !== null && U === (m.get(R.to) ?? null) && E++;
    }
    w.push({ plan: y, zoom: f(k, M), wraps: A, inner: E });
  }
  return w.sort((y, k) => x(y, k) ? -1 : x(k, y) ? 1 : 0), w.filter((y) => y.zoom > g * j.foldEstimateSlack).slice(0, j.foldTry).map((y) => ({ plan: y.plan, zoom: y.zoom }));
}
function Qg(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function eb(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function tb(t) {
  const e = Qg(t);
  let n = 0, s = 0;
  const o = (t.width + t.height) / 2, r = e.map((l) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, b) => {
      b > 0 && (h += Math.hypot(m.x - l[b - 1].x, m.y - l[b - 1].y)), u = Math.min(u, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: u, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let h = l + 1; h < e.length; h++) {
      const u = r[l], d = r[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = e[l], p = e[h];
      for (let m = 1; m < f.length; m++) {
        const b = f[m - 1], g = f[m], w = Math.min(b.x, g.x), x = Math.max(b.x, g.x), y = Math.min(b.y, g.y), k = Math.max(b.y, g.y);
        for (let M = 1; M < p.length; M++) {
          const O = p[M - 1], S = p[M];
          Math.max(O.x, S.x) < w || Math.min(O.x, S.x) > x || Math.max(O.y, S.y) < y || Math.min(O.y, S.y) > k || eb(b, g, O, S) && i++;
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
      c += Math.max(0, h.width * h.height - j.frameFill * u);
    }
  return { length: n / j.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (j.lineUnit * j.lineUnit) };
}
function nb(t) {
  return t.length + j.scoreLong * t.long + j.scoreCrossing * t.crossings + j.scoreSplit * t.split + j.scoreEmptyFrame * t.emptyFrame;
}
function sb(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? j.readableDefault, s = (c) => Bo(c.width, c.height, e), o = t.nodes.length > j.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, h) => {
    const u = tb(c);
    i.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: nb(u) });
  };
  for (const c of r) {
    const l = Wc(t, c), h = Uo(t, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = Kg(h, l, t), f = t.nodes.length <= j.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / j.textMuchSmaller || a(Uo(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function ob(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * j.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * j.scoreTie + j.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / j.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function rb(t) {
  if (t.aspect === void 0) {
    const s = Wc(t);
    return Uo(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? j.readableDefault, n = sb(t);
  return (ob(n, e) ?? n[0]).layout;
}
function ib(t) {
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
const ye = {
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
}, Ut = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Ws(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function ab(t, e) {
  const n = Ws(t, e, "sublabel");
  return n.length > 0 && n.every(Zc) ? C.sublabelMono : C.sublabel;
}
function Uc(t, e, n) {
  return t * C.label.line + (e > 0 ? ye.subGap + e * n.line : 0);
}
function cb(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = ib(o), i = ab(t, e), a = Ws(t, e, "label"), c = Ws(t, e, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const O of a) {
    const S = qe(O, C.label, ye.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, Zt(S, C.label, n));
  }
  for (const O of c) {
    const S = qe(O, i, ye.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, Zt(S, i, n));
  }
  l = Math.ceil(l);
  const d = Uc(h, u, i), f = r !== "person", p = f ? ye.glyph + ye.glyphGap : 0;
  let m = ye.padX, b = ye.padX, g = ye.padY, w = ye.padY;
  r === "cylinder" ? (g = ye.capRy * 2 + 7, w = 9) : r === "pipe" ? (m = ye.pipeRx * 2 + 6, b = ye.pipeRx + 12) : r === "cloud" ? (m = 22, b = 22, g = 15, w = 15) : r === "page" ? b = ye.padX + 4 : r === "person" && (g = 8 + ye.figure + 6, w = 6, m = 8, b = 8);
  let x = m + p + l + b, y = g + d + w;
  r === "person" ? x = Math.max(x, 76) : x = Math.max(x, ye.minWidth), r !== "person" && (y = Math.max(y, ye.minHeight + (r === "cylinder" ? 8 : 0))), x = Math.ceil(x / 2) * 2, y = Math.ceil(y / 2) * 2;
  const k = p + l, M = r === "person" ? (x - l) / 2 : m + (x - m - b - k) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: x,
    height: y,
    glyph: f,
    textX: r === "person" ? x / 2 : M + p,
    textTop: g,
    textBottom: y - w,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function lb(t, e, n) {
  const s = Ws(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const h = l.set?.[e]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const h = qe(l, C.edgeLabel, Ut.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, Zt(h, C.edgeLabel, n));
  }
  const c = o ? Ut.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * C.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? Ut.statusRoom : 0 };
}
const De = {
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
}, zt = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Be = {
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
}, Je = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, yn = 11, Zi = 3, bs = 6, ko = { mark: 24, badgeGap: 16, end: 8 }, Di = 13, Ve = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Bc = Math.min(C.label.size, C.edgeLabel.size, C.groupLabel.size, C.packet.size, C.frameTitle.size, C.stubName.size), hb = ae.minText / Bc, Fi = 1.25, Vo = 16 / 9;
function Wi(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Vo) / Math.log(Fi));
  return Vo * Fi ** Math.max(-8, Math.min(8, e));
}
const Kn = C.stubName;
function zr(t, e, n) {
  const s = e === "error" ? Ve.errorRoom : 0;
  return t === null ? (e === "event" ? Ve.eventDot : Ve.dotWidth) + s : Math.ceil(n.width(t, C.packet)) + Ve.pad + s;
}
function ub(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = zr(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? r : Ve.height) + 2 * Ve.clear + Ve.travel;
          n.set(a, { across: Math.max(l.across, Ve.height / 2 + Ve.clear), along: Math.max(l.along, r / 2 + Ve.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function vs(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function db(t, e) {
  const n = e - 2 * Je.side, s = Math.max(2, Math.round(n / Je.bumpWidth)), o = n / s;
  if (t < Je.side || t > e - Je.side) return Je.base;
  const r = Math.min(s - 1, Math.floor((t - Je.side) / o)), i = Je.side + (r + 0.5) * o, a = o * Je.bumpRadius, c = Je.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function Gi(t, e) {
  const n = e - Je.base, s = n * Je.lobe, o = (e + Je.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? Je.side : Math.max(0, Je.side + r - Math.sqrt(s * s - i * i));
}
function fb(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => vs(s - o / 2, o / 2, ye.capRy), far: (s, o) => vs(s - o / 2, o / 2, ye.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => vs(s - o / 2, o / 2, ye.pipeRx), far: (s, o) => vs(s - o / 2, o / 2, ye.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Be.headCy - Be.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Be.shoulderTop ? n / 2 - Be.headR - 1 : o <= Be.shoulderBottom ? n / 2 - Be.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Be.shoulderTop + Be.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, Gi(s, o) - 1), far: (s, o) => Math.max(0, Gi(s, o) - 1), centre: (s) => (s + Je.base) / 2 } : { near: (s) => Math.max(0, db(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function pb(t, e) {
  const n = t.width;
  return e ? () => [Be.figureTop + Be.portInset, Be.shoulderBottom - Be.portInset] : (s, o) => s === "near" ? [o / 2 - Be.shoulderHalf + Be.portInset, o / 2 + Be.shoulderHalf - Be.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function Vc(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, St(r, n));
  return s;
}
function mb(t, e, n, s) {
  const o = Vc(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: yn, nearEnd: yn, farStart: o > 0 ? Di : bs, farEnd: r ? yn : bs } : { nearStart: yn + Zi, nearEnd: o > 0 ? Math.max(Di, o - Jn.overhang + Zi) : bs, farStart: yn, farEnd: r ? yn : bs };
}
function gb(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, St(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, C.groupLabel));
  return Math.ceil(a + (i ? ko.mark : 0) + (r > 0 ? r + ko.badgeGap : 0) + ko.end);
}
function Xc(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function bb(t, e, n, s) {
  let o = 0;
  for (const r of Xc(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const Gs = " › ";
function vb(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function yb(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, cb(t, a.id, e)), a.type === "edge") {
      const c = lb(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = ub(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: hb,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = t.get(u)?.group ?? null, p = { id: u, width: d?.width ?? ye.minWidth, height: d?.height ?? ye.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = fb(d, l), b = d.shape === "person" ? pb(d, l) : void 0;
        return { ...p, reserve: mb(t, d, l, e), ...m ? { attach: m } : {}, ...b ? { span: b } : {} };
      }),
      edges: c.edges.map((u) => t.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = r.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: Ut.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((u) => ({ id: u, labelWidth: gb(t, u, e) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function Yc(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = yb(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, b] of r) i.set(m, rb(b));
  const a = i.get(rn(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, b, g, w, x) => {
    c.set(m, { key: m, owner: b, layout: g, x: w, y: x });
    for (const [y, k] of g.nodes) l.set(y, { x: k.x + w, y: k.y + x, width: k.width, height: k.height });
    for (const [y, k] of g.groupParts) {
      const M = k.map((O) => ({ x: O.x + w, y: O.y + x, width: O.width, height: O.height }));
      d.set(y, M), l.set(y, mt(M));
    }
  };
  f(rn(null), null, a, 0, 0);
  const p = (m) => {
    const b = c.get(rn(m)), g = t.level(m);
    if (!(!b || !g))
      for (const w of g.nodes) {
        const x = i.get(rn(w)), y = b.layout.nodes.get(w), k = s.get(w);
        if (!x || !y || !k) continue;
        const M = { x: y.x + b.x, y: y.y + b.y, width: y.width, height: y.height }, S = t.ancestors(w).map((oe) => t.get(oe)?.label ?? oe).join(Gs), A = Math.max(1, ...Xc(t, w).map((oe) => qe(oe, C.label, k.textWidth, e).length)), E = De.title + (A - 1) * C.frameTitle.line, R = C.frameTitle.size / C.label.size, U = (S ? e.width(S + Gs, C.frameTitle) : 0) + k.textWidth * R, F = De.padX + De.statusGap + De.textGap + U + De.markGap + De.markRoom + Vc(t, w, e) + De.badgeInset + De.endRoom, G = [];
        for (const oe of g.edges) {
          const fe = t.get(oe), _ = b.layout.edges.get(oe);
          if (!fe?.ends || !_ || fe.ends[0] !== w && fe.ends[1] !== w) continue;
          const V = fe.ends[1] === w, se = V ? fe.ends[0] : fe.ends[1], Q = V ? _.end : _.start, v = b.layout.nodes.get(se), P = vb(Q, y), L = P === "left" || P === "right" ? (v ? v.y + v.height / 2 : Q.y) * 1e3 + Q.y : (v ? v.x + v.width / 2 : Q.x) * 1e3 + Q.x;
          G.push({ edge: oe, other: se, side: P, incoming: V, order: L, label: o.get(oe), nameWidth: bb(t, se, e, Kn) });
        }
        const he = /* @__PURE__ */ new Map();
        for (const oe of G) he.set(oe.side, [...he.get(oe.side) ?? [], oe]);
        for (const oe of he.values()) oe.sort((fe, _) => fe.order - _.order || fe.edge.localeCompare(_.edge));
        const q = (oe, fe) => fe === "left" || fe === "right" ? Math.max(zt.pitchSide, (oe.label?.height ?? 0) + Ut.labelGap + Kn.line + zt.pitchPad) : Math.max(oe.nameWidth, 2 * ((oe.label?.width ?? 0) + Ut.labelGap)) + zt.pitchEnd, K = (oe) => (he.get(oe) ?? []).reduce((fe, _) => fe + q(_, oe), 0) + 2 * zt.margin, ne = Math.max(x.width, F, De.minWidth, K("top"), K("bottom")), Y = E + Math.max(x.height, K("left"), K("right")), te = { x: M.x + M.width / 2 - ne / 2, y: M.y + M.height / 2 - Y / 2, width: ne, height: Y }, ue = te.x + (ne - x.width) / 2, ie = te.y + E + (Y - E - x.height) / 2, He = [te];
        for (const [oe, fe] of he) {
          const _ = oe === "left" || oe === "right", V = fe.reduce((Q, v) => Q + q(v, oe), 0);
          let se = _ ? te.y + E + (Y - E) / 2 - V / 2 : te.x + ne / 2 - V / 2;
          for (const Q of fe) {
            const v = q(Q, oe), P = se + v / 2;
            se += v;
            const L = Q.label?.width ?? 0, N = Q.label?.height ?? 0, H = Math.max(zt.length, _ ? L + zt.labelRoom : N + zt.labelRoom), Z = oe === "right" || oe === "bottom" ? 1 : -1, W = _ ? { x: oe === "right" ? te.x + ne : te.x, y: P } : { x: P, y: oe === "bottom" ? te.y + Y : te.y }, re = _ ? { x: W.x + Z * H, y: P } : { x: P, y: W.y + Z * H }, ce = Q.incoming ? re : W, $e = Q.incoming ? W : re, Te = { x: (ce.x + $e.x) / 2, y: (ce.y + $e.y) / 2 }, tt = $e.x - ce.x, _t = $e.y - ce.y, Ze = Math.hypot(tt, _t) || 1;
            let pe = null, Ue = null;
            Q.label && (_ ? (pe = { x: Te.x - L / 2, y: Te.y - Ut.labelGap - N, width: L, height: N }, Ue = { ...pe, y: pe.y - Q.label.statusRoom }) : (pe = { x: Te.x + Ut.labelGap, y: Te.y - N / 2, width: L, height: N }, Ue = { ...pe, x: pe.x + Q.label.statusRoom }));
            const on = {
              segments: [[ce, { x: ce.x + tt / 3, y: ce.y + _t / 3 }, { x: ce.x + 2 * tt / 3, y: ce.y + 2 * _t / 3 }, $e]],
              mid: Te,
              axis: _ ? "horizontal" : "vertical",
              label: pe,
              labelAside: Ue,
              start: ce,
              end: $e,
              endDirection: { x: tt / Ze, y: _t / Ze }
            }, Ft = Kn.line;
            let Et, rt;
            if (_) {
              const bn = re.x + Z * zt.nameGap;
              Et = { x: bn, y: P - Ft / 2, anchor: oe === "right" ? "start" : "end" }, rt = { x: oe === "right" ? bn : bn - Q.nameWidth, y: P - Ft / 2, width: Q.nameWidth, height: Ft };
            } else {
              const bn = oe === "bottom" ? re.y + zt.nameGap : re.y - zt.nameGap - Ft;
              Et = { x: P, y: bn, anchor: "middle" }, rt = { x: P - Q.nameWidth / 2, y: bn, width: Q.nameWidth, height: Ft };
            }
            const Cn = mt([
              { x: Math.min(ce.x, $e.x), y: Math.min(ce.y, $e.y), width: Math.abs(tt), height: Math.abs(_t) },
              rt,
              ...Ue ? [Ue] : [],
              ...pe ? [pe] : []
            ]);
            He.push(Cn);
            const Pl = { edge: Q.edge, owner: w, other: Q.other, side: oe, route: on, name: Et, nameRect: rt, bounds: Cn };
            let is = u.get(Q.edge);
            is || (is = /* @__PURE__ */ new Map(), u.set(Q.edge, is)), is.set(w, Pl);
          }
        }
        h.set(w, { id: w, rect: te, title: E, prefix: S, bounds: mt(He) }), f(rn(w), w, x, ue, ie), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const wt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, qc = 9, Hi = 12, Jc = 9, Ui = { probe: 6 }, Bt = { node: 6, label: 3, glyph: Jc }, Bi = { node: 10, edge: 6 };
function wb(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = ye.capRy;
      return {
        body: `M0 ${$(o)}A${$(e / 2)} ${$(o)} 0 0 1 ${$(e)} ${$(o)}V${$(n - o)}A${$(e / 2)} ${$(o)} 0 0 1 0 ${$(n - o)}Z`,
        detail: `M0 ${$(o)}A${$(e / 2)} ${$(o)} 0 0 0 ${$(e)} ${$(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        open: { x: e - 2, y: n - o - 1 },
        ring: s
      };
    }
    case "pipe": {
      const o = ye.pipeRx;
      return {
        body: `M${$(o)} 0H${$(e - o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(e - o)} ${$(n)}H${$(o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(o)} 0Z`,
        detail: `M${$(e - o)} 0A${$(o)} ${$(n / 2)} 0 0 0 ${$(e - o)} ${$(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = Be, r = e / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), c = $(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Je, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${$(o.side)} ${$(n)}H${$(e - o.side)}A${$(r)} ${$(r)} 0 0 0 ${$(e - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${$(c * o.bumpRadius)} ${$(c * o.bumpRadius)} 0 0 0 ${$(u)} ${$(o.base)}`;
      }
      return l += `A${$(r)} ${$(r)} 0 0 0 ${$(o.side)} ${$(n)}Z`, {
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
      const o = ye.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(e - o)}L${$(e)} ${$(o)}V${$(n - 4)}A4 4 0 0 1 ${$(e - 4)} ${$(n)}H4A4 4 0 0 1 0 ${$(n - 4)}Z`,
        detail: `M${$(e - o)} 0V${$(o)}H${$(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: Ye(0, 0, e, n, qc), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function xb(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
class kb {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = wb(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = z(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: ct(o.x, o.y) }, n);
    const l = z(e, "g", {}, this.root);
    this.rings = new Dt(e, l), this.fill = z(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = z(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = z(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: z(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? z(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = z(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = Fc(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = z(e, "g", {}, this.root), this.labels = [0, 1].map(() => new ot(e, this.labelGroup, "rv-label", C.label, i.measure)), a && (this.prefix = new ot(e, this.root, "rv-frame-prefix", C.frameTitle, i.measure)), this.subGroup = z(e, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new ot(e, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = Tg(e), this.root.appendChild(this.open), D(this.open, "transform", ct(this.paths.open.x, this.paths.open.y))), this.mark = new gt(e, this.root, Nt, (u, d) => ({ element: Qt(u, d), dots: [] })), a && (this.openMark = new gt(e, this.root, Nt, (u, d) => ({ element: Qt(u, d), dots: [] }))), this.status = new gt(e, this.root, nn, (u, d) => d === "idle" ? null : lo(u, d)), this.badge = new In(e, this.root, i);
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
    return o === void 0 && (o = qe(e, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = Uc(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ge(0, n.x, e), y: Ge(0, n.y, e), width: Ge(this.rect.width, n.width, e), height: Ge(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o) {
    const r = e.visible * bt(e);
    if (J(this.root, r), r <= 0) return;
    const i = this.local ? Fe(n) : 0, a = this.box, c = Qe(e.status, "off"), l = Qe(e.status, "error"), h = Qe(e.mark, "removed"), u = this.morphRect(i), d = Ye(u.x, u.y, u.width, u.height, Ge(qc, De.radius, i));
    if (this.openFill) {
      D(this.openFill, "d", d);
      for (const Y of this.outlines) Y.open && D(Y.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    J(this.fill, (1 - c) * (1 - f)), this.openFill && J(this.openFill, f), D(this.hatch, "d", i > 0.5 ? d : this.paths.body), J(this.hatch, l), this.detail && J(this.detail, 1 - i), Re(e.mark).forEach(([Y, te], ue) => {
      const ie = this.outlines[ue];
      if (ie) {
        if (ie.mark !== Y) {
          ie.mark = Y;
          const He = `rv-outline${Y ? ` rv-m-${Y}` : ""}`;
          D(ie.closed, "class", He), ie.open && D(ie.open, "class", He);
        }
        J(ie.closed, te * (ie.open ? 1 - f : 1)), ie.open && J(ie.open, te * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    Re(e.label).forEach(([Y, te], ue) => {
      const ie = this.labels[ue];
      ie && (ie.set(Y, { x: 0, y: 0, anchor: p, width: a.textWidth, line: C.label.line }), ie.opacity(te), ie.strike(h), ie.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), b = a.textX + this.dx;
    let g = b, w = m, x = 1;
    const y = C.frameTitle.size / C.label.size, k = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * y, M = this.local, O = M ? M.y + De.title / 2 : 0, S = M ? M.x + De.padX + De.statusGap + De.textGap : 0, A = o ? `${o}${Gs}` : "", E = A ? this.env.measure.width(A, C.frameTitle) : 0;
    if (M && this.frame) {
      const Y = Math.max(1, this.lines(e.label.to, !1)), te = S + E + (a.centred ? k / 2 : 0), ue = M.y + (this.frame.title - Y * C.label.line * y) / 2;
      g = Ge(b, te, i), w = Ge(m, ue, i), x = Ge(1, y, i);
    }
    D(this.labelGroup, "transform", ct(g, w, x)), this.kind && (D(this.kind, "transform", ct(b - ye.glyph - ye.glyphGap, m + C.label.line / 2 - ye.glyph / 2)), J(this.kind, 1 - i));
    const R = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * C.label.line + ye.subGap);
    Re(e.sublabel).forEach(([Y, te], ue) => {
      const ie = this.subs[ue];
      ie && (ie.set(Y, { x: b, y: R, anchor: p, width: a.textWidth, line: a.subStyle.line }), ie.opacity(te * (1 - i)));
    });
    const U = Fe(2 * i - 1);
    if (this.prefix && M && (this.prefix.set(A || null, { x: u.x + (S - M.x), y: u.y + (De.title - C.frameTitle.line) / 2, anchor: "start", width: 1e5, line: C.frameTitle.line }), this.prefix.opacity(U)), this.rule && this.frame) {
      const Y = u.y + this.frame.title;
      D(this.rule, "x1", u.x), D(this.rule, "x2", u.x + u.width), D(this.rule, "y1", Y), D(this.rule, "y2", Y), J(this.rule, U);
    }
    const F = this.paths;
    this.open && J(this.open, 1 - i);
    const G = M ? { x: M.x + De.padX + Jc - 1, y: O } : F.status;
    this.status.draw(e.status, { x: Ge(F.status.x, G.x, i), y: Ge(F.status.y, G.y, i), scale: 1 }, s);
    const he = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * x, q = a.centred ? g + he / 2 : g + he, K = Fe(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: F.mark.x, y: F.mark.y, scale: 1 }, 0), J(this.mark.group, Fe(1 - 2 * i)), this.openMark.draw(e.mark, { x: q + De.markGap, y: w + C.label.line * x / 2, scale: 1 }, 0), J(this.openMark.group, K)) : (this.mark.draw(e.mark, { x: F.mark.x, y: F.mark.y, scale: 1 }, 0), J(this.mark.group, 1), this.openMark && J(this.openMark.group, 0));
    const ne = M ? { x: M.x + M.width - De.badgeInset, y: O } : F.badge;
    this.badge.draw(e.badge, { x: Ge(F.badge.x, ne.x, i), y: Ge(F.badge.y, ne.y, i), scale: 1, align: i > 0.5 ? "end" : F.badgeAlign }), this.rings.draw(e.pulses, (Y) => i > 0 ? { d: Ye(u.x - Y, u.y - Y, u.width + 2 * Y, u.height + 2 * Y, De.radius + Y) } : xb(F, Y));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = St(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Bt.glyph, y: this.rect.y + n.y - Bt.glyph, width: 2 * Bt.glyph, height: 2 * Bt.glyph });
    return e;
  }
}
class $b {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = z(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Dt(e, z(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: Hi };
      z(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: z(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new ot(e, this.root, "rv-group-label", C.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: h, rings: a };
    }), this.mark = new gt(e, this.root, Nt, (i, a) => ({ element: Qt(i, a), dots: [] })), this.badge = new In(e, this.root, r);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, wt.padX * 2 + this.titleWidth + 2 * wt.markGap), height: wt.height }));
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
    const n = e.visible * bt(e);
    if (J(this.root, n), n <= 0) return;
    const s = Qe(e.mark, "removed");
    for (const i of this.parts) {
      Re(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, D(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), J(u.el, l));
      }), Re(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: i.rect.x + wt.padX, y: i.rect.y + wt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * wt.padX), line: C.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Ye(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, Hi + c) }));
    }
    const o = this.rect, r = o.y + wt.top + C.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + wt.padX + this.titleWidth + wt.markGap, y: r, scale: wt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - wt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class Mb {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new Er(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new ot(e, this.line.extra, "rv-stub-name", Kn, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: Kn.line });
  }
}
class Sb {
  constructor(e, n, s) {
    this.env = s, this.root = z(e, "g", { class: "rv-packet" }, n), this.halo = z(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = z(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = z(e, "path", { class: "rv-packet-cross" }, this.root), this.text = z(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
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
    const s = e === "error" ? Ve.errorRoom : 0, o = Ve.height, r = zr(n, e, this.env.measure);
    this.width = r;
    const i = r / 2, a = Ve.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-o / 2}H${i - l}L${i} 0L${i - l} ${o / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : o / 2;
      c = Ye(-i, -(n === null ? a : o / 2), r, n === null ? 2 * a : o, l);
    }
    if (D(this.shape, "d", c), D(this.halo, "d", c), D(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      D(this.cross, "d", `M${$(l - 2.6)} -2.6L${$(l + 2.6)} 2.6M${$(l + 2.6)} -2.6L${$(l - 2.6)} 2.6`), J(this.cross, 1);
    } else J(this.cross, 0);
  }
}
class _b {
  constructor(e, n, s) {
    this.owner = s, this.root = z(e, "g", { class: "rv-level" }, n), this.groups = z(e, "g", {}, this.root), this.edges = z(e, "g", {}, this.root), this.nodes = z(e, "g", {}, this.root), this.frames = z(e, "g", {}, this.root), this.stubs = z(e, "g", {}, this.root), this.packets = z(e, "g", {}, this.root);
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
class Eb {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Wi(n.aspect), this.layout = Yc(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-flow" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${r})`);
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
    const o = this.env.document, r = new _b(o, this.content, e);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new $b(o, r.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !i) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Er(o, r.edges, c, jg(l, i.x, i.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, b] of f) p.set(m, new Mb(o, r.stubs, b, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new kb(o, u ? r.frames : r.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return Wi(e) === this.aspect;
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
    const o = jt(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? ze(a, Bi.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && qn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return ze(mt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), Bi.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = jt(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: mt(o), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = this.state(n.step), r = jt(o.lasting);
    if (s.type === "edge") {
      if (r !== null && qn(this.model, e, o.lasting)) {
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
    const s = this.state(e), o = jt(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(ze(l.rect, Bt.node));
      const u = l.badgeRect(h?.badge ?? null);
      u && r.push(ze(u, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && qn(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && r.push(ze(f, Bt.label)), r.push(ze(d.stub.nameRect, Bt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const u = l.labelRect(h);
      u && r.push(ze(u, Bt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = zr(c.label, c.tone, this.env.measure), h = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (h)
        for (const u of h.hops) {
          const d = Math.max(8, l / 2);
          for (let f = u.lo; f <= u.hi + 0.01; f += d) {
            const p = u.line.at(u.line.length > 0 ? f / u.line.length : 0).point;
            r.push({ x: p.x - l / 2, y: p.y - Ve.height / 2, width: l, height: Ve.height });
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
    const c = Ve.height;
    for (const h of s) {
      const u = h.edge === null ? void 0 : this.edges.get(h.edge);
      if (!u)
        return this.tracks.set(r, null), null;
      const d = h.forward ? u.geometry.samples : [...u.geometry.samples].reverse(), f = new _r(d), p = f.length, m = (x, y) => {
        const k = f.at(x / Math.max(1, p)).point, M = f.at(y / Math.max(1, p)).point, O = Math.hypot(M.x - k.x, M.y - k.y) || 1;
        return { x: (M.x - k.x) / O, y: (M.y - k.y) / O };
      }, b = (x) => Math.abs(x.x) * (o / 2) + Math.abs(x.y) * (c / 2) + Ve.clear;
      let g = b(m(0, Math.min(p, Ui.probe))), w = p - b(m(p, Math.max(0, p - Ui.probe)));
      w < g && (g = p / 2, w = p / 2), i.push({ line: f, lo: g, hi: w, start: a }), a += w - g;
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(Gs);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, D(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
      o !== null && D(r.root, "visibility", (e.open.get(o) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const o of e.packets) {
      const r = this.levels.get(o.level);
      if (!r) continue;
      let i = r.packetViews.get(o.key);
      i || (i = new Sb(this.env.document, r.packets, this.env), r.packetViews.set(o.key, i)), i.setup(o.tone, o.label);
      const a = this.trackFor(e.step, o.key, o.hops, i.width), c = a ? this.placePacket(a, o) : null;
      c && (D(i.root, "transform", ct(c.point.x, c.point.y)), J(i.root, c.opacity), s.add(i));
    }
    for (const o of this.levels.values()) for (const r of o.packetViews.values()) s.has(r) || J(r.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class zb {
  constructor(e) {
    this.scene = e, this.model = new Sr(e), this.machine = new sn(this.model.index, e.steps, Cc(this.model));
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
    return e < 0 ? Ti(this.model, this.machine, -1, 0, o, !1) : Mg(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ti(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Eb(this, e);
  }
}
const Pe = {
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
function Kc(t) {
  return Math.max(Pe.titleMin, Math.min(Pe.titleMax, t * Pe.titleShare - Pe.titleX));
}
function Ob(t, e, n) {
  return qe(t, C.title, Kc(e), n).length * C.title.line;
}
function os(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, Ob(o, e, n));
  return s > 0 ? Math.max(0, Pe.titleY + s + Pe.titleGap - ae.pad / 2) : 0;
}
const Zn = /* @__PURE__ */ new Map(), Tb = 64;
function Ab(t) {
  const e = JSON.stringify(t), n = Zn.get(e);
  if (n) return n;
  const s = Pb(t);
  if (Zn.size >= Tb) {
    const o = Zn.keys().next().value;
    o !== void 0 && Zn.delete(o);
  }
  return Zn.set(e, s), s;
}
function Vi(t, e, n) {
  const s = ae.minText / Bc;
  return {
    width: (t * s + 2 * ae.pad) / ae.width * at.width,
    height: (e * s + 2 * ae.pad + n) / ae.height * at.height
  };
}
function Pb(t) {
  const e = new Sr(t), n = Yc(e, ns, Vo), s = os(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ae.width, ns), o = (d) => Math.max(d.width / at.width, d.height / at.height);
  let r = Vi(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Vi(f.bounds.width, f.bounds.height, s);
    o(p) > o(r) && (r = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${ge(c)})` : "", u = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: r.width,
    height: r.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function ss(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Rb(t) {
  return ss({ ...t, id: t.id ?? Gm(t.from, t.to), style: t.style ?? "sync" });
}
function Ib(t) {
  return ss({ ...t });
}
function Cb(t) {
  const { inside: e, ...n } = t, s = ss({ ...n });
  return e && (s.inside = Qc(e)), s;
}
function Qc(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Cb),
    edges: (t.edges ?? []).map(Rb),
    groups: (t.groups ?? []).map(Ib)
  };
}
function jb(t) {
  const { send: e, ...n } = t, s = ss({ ...n });
  return e && (s.send = e.map((o) => ss({ ...o, tone: o.tone ?? "request" }))), s;
}
function Lb(t) {
  const e = Qc(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(jb)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const el = [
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
], Nb = ["sync", "async", "data"], tl = ["right", "down"], Zb = ["request", "response", "event", "data", "error"], nl = Ie({
  id: et.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: it,
  to: it,
  label: Mt.optional(),
  style: yt(Nb).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: gn().optional(),
  ...$t
}), sl = Ie({
  id: et,
  label: Mt,
  hidden: gn().optional(),
  ...$t
}), ol = Ie({
  id: et,
  kind: yt(el),
  label: Mt,
  sublabel: so.optional(),
  group: et.optional().describe("Id of a group on the same level"),
  hidden: gn().optional(),
  get inside() {
    return Db.optional();
  },
  ...$t
}), Db = Ie({
  direction: yt(tl).optional(),
  get nodes() {
    return ke(ol).min(1).max(B.nodesPerLevel.hard);
  },
  edges: ke(nl).max(B.edgesPerLevel.hard).optional(),
  groups: ke(sl).max(B.groupsPerLevel.hard).optional()
}), Fb = Ie({
  path: ke(it).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: We().min(1).max(B.packetLabel.hard).optional(),
  tone: yt(Zb).optional(),
  with: Pn("previous").optional().describe("Start together with the packet before it")
}), Wb = {
  direction: yt(tl).optional(),
  nodes: ke(ol).min(1).max(B.nodesPerLevel.hard),
  edges: ke(nl).max(B.edgesPerLevel.hard).optional(),
  groups: ke(sl).max(B.groupsPerLevel.hard).optional()
}, Gb = {
  send: ke(Fb).max(B.packetsPerStep.hard).optional(),
  open: We().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Hb = oo("flow", Wb, Gb), Ub = 3, Bb = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Ub * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${C.packet.size}px; font-weight: ${C.packet.weight}; }
`, Vb = io({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Hb,
  css: Bb,
  normalise: Lb,
  check: (t, e, n) => {
    $g(t, e, n);
  },
  size: (t) => Ab(t),
  engine: (t) => new zb(t)
}), Xb = [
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
], Yb = [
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
], qb = 0.63;
function Xi(t) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of t) {
    for (const r of o) e.set(r, s);
    n = Math.max(n, s);
  }
  return { widths: e, widest: n };
}
const Yi = { regular: Xi(Xb), bold: Xi(Yb) }, qi = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * qb;
    const { widths: n, widest: s } = e.weight >= 600 ? Yi.bold : Yi.regular;
    let o = 0;
    for (const r of t) o += n.get(r) ?? s;
    return o * e.size;
  }
}, be = {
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
}, rl = {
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
}, Xo = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function Jb(t) {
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
const il = {
  normal: { minWidth: be.minWidth, maxText: be.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, Kb = 9;
function Qb(t, e) {
  const n = Kb + be.badgeGap;
  switch (t) {
    case "cylinder":
      return e - 8 + 2 + n;
    case "pipe":
      return e - 4.4 + be.pipeRx * 0.7 + n;
    case "person":
      return 2 * (e + rl.badgeDx - 16);
    case "cloud":
      return e + Xo.side - 8 + Xo.side + 8 + n;
    case "page":
      return e + be.fold - 8 + n;
    default:
      return e - 8 + n;
  }
}
function ev(t, e, n, s = il.normal, o = []) {
  const r = Jb(t);
  let i = 0, a = 1;
  for (const x of e) {
    let y = qe(x, C.label, s.maxText, n);
    for (let k = 1; y.length > be.maxLines && k <= be.widen; k++) y = qe(x, C.label, s.maxText * (1 + k / be.widen), n);
    a = Math.max(a, y.length), i = Math.max(i, Zt(y, C.label, n));
  }
  i = Math.ceil(i);
  const c = a * C.label.line, l = r !== "person", h = l ? be.glyph + be.glyphGap : 0;
  let u = be.padX, d = be.padX, f = be.padY, p = be.padY;
  r === "cylinder" ? (f = be.capRy * 2 + 7, p = 9) : r === "pipe" ? (u = be.pipeRx * 2 + 6, d = be.pipeRx + 12) : r === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : r === "page" ? d = be.padX + 4 : r === "person" && (f = 8 + be.figure + 6, p = 6, u = 8, d = 8);
  const m = Math.max(0, ...o.map((x) => St(x, n)));
  m > 0 && (r === "box" || r === "page") && (f = Math.max(f, be.badgeClear)), m > 0 && r === "pipe" && (f = Math.max(f, be.pipeBadgeClear));
  let b = u + h + i + d, g = f + c + p;
  r === "person" ? b = Math.max(b, be.personWidth) : b = Math.max(b, s.minWidth), m > 0 && (b = Math.max(b, Math.ceil(Qb(r, m)))), r !== "person" && (g = Math.max(g, be.minHeight + (r === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, g = Math.ceil(g / 2) * 2;
  const w = r === "person" ? (b - i) / 2 : u + (b - u - d - h - i) / 2;
  return {
    shape: r,
    kind: t,
    width: b,
    height: g,
    glyph: l,
    textX: r === "person" ? b / 2 : w + h,
    textTop: f,
    textBottom: g - p,
    textWidth: i,
    centred: r === "person"
  };
}
function tv(t) {
  const e = t.width, n = t.height, s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = be.capRy;
      return {
        body: `M0 ${$(o)}A${$(e / 2)} ${$(o)} 0 0 1 ${$(e)} ${$(o)}V${$(n - o)}A${$(e / 2)} ${$(o)} 0 0 1 0 ${$(n - o)}Z`,
        detail: `M0 ${$(o)}A${$(e / 2)} ${$(o)} 0 0 0 ${$(e)} ${$(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        ring: s
      };
    }
    case "pipe": {
      const o = be.pipeRx;
      return {
        body: `M${$(o)} 0H${$(e - o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(e - o)} ${$(n)}H${$(o)}A${$(o)} ${$(n / 2)} 0 0 1 ${$(o)} 0Z`,
        detail: `M${$(e - o)} 0A${$(o)} ${$(n / 2)} 0 0 0 ${$(e - o)} ${$(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "person": {
      const o = rl, r = e / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), c = $(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Xo, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${$(o.side)} ${$(n)}H${$(e - o.side)}A${$(r)} ${$(r)} 0 0 0 ${$(e - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${$(c * o.bumpRadius)} ${$(c * o.bumpRadius)} 0 0 0 ${$(u)} ${$(o.base)}`;
      }
      return l += `A${$(r)} ${$(r)} 0 0 0 ${$(o.side)} ${$(n)}Z`, {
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
      const o = be.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${$(e - o)}L${$(e)} ${$(o)}V${$(n - 4)}A4 4 0 0 1 ${$(e - 4)} ${$(n)}H4A4 4 0 0 1 0 ${$(n - 4)}Z`,
        detail: `M${$(e - o)} 0V${$(o)}H${$(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    default:
      return { body: Ye(0, 0, e, n, be.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Es = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, je = {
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
}, nv = [60, 80, 110, 150, 200, 260], ys = 10, sv = Math.min(C.label.size, C.edgeLabel.size), Hs = ae.minText / sv, Ji = 1.25, Yo = 16 / 9, ov = 0.95, rv = 0.99;
function Ki(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Yo) / Math.log(Ji));
  return Yo * Ji ** Math.max(-8, Math.min(8, e));
}
function al(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function iv(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function av(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function cv(t, e, n, s) {
  let o = 0, r = 1;
  for (const c of al(t, e)) {
    const l = qe(c, C.edgeLabel, n, s);
    r = Math.max(r, l.length), o = Math.max(o, Zt(l, C.edgeLabel, s));
  }
  const i = iv(t, e) ? je.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * C.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: av(t, e) ? je.statusRoom : 0 };
}
function ws(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function Qi(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function ea(t, e) {
  return je.loopWidth + je.loopLabelGap + t.statusRoom + t.width + e;
}
function lv(t, e) {
  return t ? Math.max(je.loopHeight, e.height) : e.statusRoom + e.height + je.labelGap;
}
const hv = [
  { name: "narrow", gap: Es.narrowGap, pad: je.narrowPad },
  { name: "compact", gap: Es.compactGap, pad: je.pad },
  { name: "normal", gap: Es.gap, pad: je.pad }
];
function ta(t, e) {
  const n = /* @__PURE__ */ new Set();
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function uv(t, e, n, s, o) {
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
function dv(t, e, n, s, o) {
  const r = t.scene, i = il[s.name], a = s.pad, c = r.participants.map((E) => ev(E.kind, al(t, E.id), e, i, ta(t, E.id))), l = new Map(r.messages.map((E) => [E.id, cv(t, E.id, n, e)])), h = /* @__PURE__ */ new Map();
  r.participants.forEach((E, R) => {
    h.has(E.id) || h.set(E.id, R);
  });
  const u = c.length, d = r.participants.map((E) => ta(t, E.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (E, R) => ((c[R]?.width ?? 0) + (c[R + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[R] ? Es.badgeClear : 0)), p = new Array(u).fill(0);
  for (const E of r.messages) {
    const R = h.get(E.from), U = l.get(E.id);
    if (R === void 0 || !U || E.from !== E.to) continue;
    const F = ea(U, a);
    R + 1 < u && (f[R] = Math.max(f[R] ?? 0, F)), p[R] = Math.max(p[R] ?? 0, F);
  }
  const m = uv(t, l, h, f, a), b = [];
  for (let E = 0; E < u; E++) b.push(E === 0 ? (c[0]?.width ?? 0) / 2 : (b[E - 1] ?? 0) + (f[E - 1] ?? 0));
  const g = Math.max(0, ...c.map((E) => E.height)), w = /* @__PURE__ */ new Map();
  r.participants.forEach((E, R) => {
    const U = c[R];
    if (!U || w.has(E.id)) return;
    const F = b[R] ?? 0, G = { x: F - U.width / 2, y: g - U.height, width: U.width, height: U.height };
    w.set(E.id, { box: U, rect: G, x: F, lifeline: { top: g, bottom: g } });
  });
  let x = g + je.firstGap;
  const y = /* @__PURE__ */ new Map();
  let k = g;
  for (const E of r.messages) {
    const R = l.get(E.id), U = h.get(E.from), F = h.get(E.to);
    if (!R || U === void 0 || F === void 0 || y.has(E.id)) continue;
    const G = b[U] ?? 0, he = b[F] ?? 0, q = lv(U === F, R);
    if (U === F) {
      const K = x + (q - je.loopHeight) / 2, ne = K + je.loopHeight, Y = G + je.loopWidth, te = je.corner, ue = [
        ws({ x: G, y: K }, { x: Y - te, y: K }),
        Qi({ x: Y - te, y: K }, { x: Y, y: K }, { x: Y, y: K + te }),
        ws({ x: Y, y: K + te }, { x: Y, y: ne - te }),
        Qi({ x: Y, y: ne - te }, { x: Y, y: ne }, { x: Y - te, y: ne }),
        ws({ x: Y - te, y: ne }, { x: G, y: ne })
      ], ie = { x: Y + je.loopLabelGap, y: K + je.loopHeight / 2 - R.height / 2, width: R.width, height: R.height };
      y.set(E.id, {
        id: E.id,
        self: !0,
        from: G,
        to: G,
        gap: U + 1 < u ? U : null,
        y: K,
        route: {
          segments: ue,
          mid: { x: Y, y: (K + ne) / 2 },
          axis: "vertical",
          label: ie,
          labelAside: { ...ie, x: ie.x + R.statusRoom },
          end: { x: G, y: ne },
          endDirection: { x: -1, y: 0 },
          start: { x: G, y: K }
        },
        label: R,
        band: { x: G, y: Math.min(K, ie.y), width: ea(R, a), height: Math.max(ne, ie.y + ie.height) - Math.min(K, ie.y) }
      }), k = Math.max(ne, ie.y + ie.height);
    } else {
      const K = x + q, ne = m.get(E.id) ?? Math.min(U, F), Y = { x: ((b[ne] ?? G) + (b[ne + 1] ?? he)) / 2, y: K }, te = { x: Y.x - R.width / 2, y: K - je.labelGap - R.height, width: R.width, height: R.height };
      y.set(E.id, {
        id: E.id,
        self: !1,
        from: G,
        to: he,
        gap: ne,
        y: K,
        route: {
          segments: [ws({ x: G, y: K }, { x: he, y: K })],
          mid: Y,
          axis: "horizontal",
          label: te,
          labelAside: { ...te, y: te.y - R.statusRoom },
          end: { x: he, y: K },
          endDirection: { x: Math.sign(he - G), y: 0 },
          start: { x: G, y: K }
        },
        label: R,
        band: { x: Math.min(G, he), y: x, width: Math.abs(he - G), height: q }
      }), k = K;
    }
    x += q + je.rowGap;
  }
  const M = y.size > 0 ? k + je.lastGap : g + je.emptyLifeline;
  for (const E of w.values()) E.lifeline = { top: E.rect.y + E.rect.height, bottom: M };
  let O = 1 / 0, S = -1 / 0;
  for (const E of w.values())
    O = Math.min(O, E.rect.x), S = Math.max(S, E.rect.x + E.rect.width);
  p.forEach((E, R) => {
    E > 0 && (S = Math.max(S, (b[R] ?? 0) + E));
  }), Number.isFinite(O) || (O = 0, S = 0);
  const A = { x: O - ys, y: -ys, width: S - O + 2 * ys, height: M + ys };
  return { width: A.width, height: A.height, layout: { aspect: o, wrap: n, style: s.name, heads: w, messages: y, top: A } };
}
function fv(t, e, n) {
  const s = n >= ae.width / ae.height, o = s ? ae.width : ae.height * n, r = s ? ae.width / n : ae.height;
  return Math.min(ae.maxScale, (o - 2 * ae.pad) / Math.max(1, t), (r - 2 * ae.pad) / Math.max(1, e));
}
function cl(t, e, n) {
  const s = hv.flatMap((c) => nv.map((l) => dv(t, e, l, c, n))), o = s.map((c) => fv(c.width, c.height, n)), r = Math.max(...o), i = r >= Hs ? Math.max(Hs, r * ov) : r * rv;
  let a = s[0];
  return s.forEach((c, l) => {
    (o[l] ?? 0) >= i && (a = c);
  }), a.layout;
}
const pv = [
  { name: "participant", line: !1, hideable: !0, patch: { status: nn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: xr, badge: !1, label: !0, sublabel: !1 } }
];
class Or {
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
  index = new co(pv);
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
const Dn = /* @__PURE__ */ new Map(), mv = 64;
function gv(t, e, n) {
  return {
    width: (t * Hs + 2 * ae.pad) / ae.width * at.width,
    height: (e * Hs + 2 * ae.pad + n) / ae.height * at.height
  };
}
function bv(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${ge(e)})` : "";
}
function vv(t) {
  const e = new Or(t), n = cl(e, qi, Yo), s = os(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ae.width, qi), o = gv(n.top.width, n.top.height, s), r = bv(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function yv(t) {
  const e = JSON.stringify(t), n = Dn.get(e);
  if (n) return n;
  const s = vv(t);
  if (Dn.size >= mv) {
    const o = Dn.keys().next().value;
    o !== void 0 && Dn.delete(o);
  }
  return Dn.set(e, s), s;
}
const wv = el, xv = ["sync", "async", "reply"], qo = ["start", "end"], Us = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, kv = Ie({
  id: et,
  kind: yt(wv),
  label: Mt,
  hidden: gn().optional(),
  ...$t
}), $v = Ie({
  id: et,
  from: it.describe("Id of the participant that sends the message"),
  to: it.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Mt,
  style: yt(xv).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...$t
}), Mv = {
  participants: ke(kv).min(1).max(Us.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: ke($v).max(Us.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, Sv = {
  at: We().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, _v = oo("sequence", Mv, Sv);
function na(t, e) {
  return { at: e, reached: t.reach(e) };
}
function Ev(t, e, n) {
  return t.messages.filter((s) => {
    const o = t.rowOf(s);
    return o >= e.reached && o < n.reached;
  });
}
function zv(t, e) {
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
  const a = i.size > 0 ? `show the ${i.size === 1 ? "participant" : "participants"} ${ge([...i])} with "show"` : "";
  if (r) return a || void 0;
  const c = `move the cursor to it with "at": ${T(e)}`, l = [...new Set(n.ends)].filter((h) => t.get(h)?.hidden === !0);
  return l.length > 0 ? `${c} and show ${ge(l)} with "show"` : c;
}
function ll(t) {
  return {
    initial: () => na(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : na(t, n.at),
    moment: () => null,
    gate: (e, n) => !t.isMessage(e) || t.rowOf(e) < n.reached,
    gateReason: (e, n) => {
      if (!(!t.isMessage(e) || t.rowOf(e) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(n.lasting.at)})`;
    },
    gateHint: (e) => zv(t, e),
    nameable: (e, n) => {
      if (!(n !== "show" && n !== "hide" || !t.isMessage(e)))
        return {
          message: `${T(e)} is a message, which ${T(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${T(e)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (e, n) => {
      const { prev: s, cur: o } = e;
      return Ev(t, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
        id: `message:${r}`,
        kind: "message",
        targets: [r],
        stepOrder: n.at === r ? 0 : 1 / 0,
        sceneOrder: t.index.order(r),
        timing: { at: "message", duration: Me.message, arrives: r }
      }));
    }
  };
}
const sa = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function Ov(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, e.error(["messages", i, "hidden"], sa.message, sa.hint);
    const { hidden: a, ...c } = r;
    return c;
  });
  return s ? { ...t, messages: o } : t;
}
function Tv(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${Xt(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Pt(n, ["participants"], e.participants.length, Us.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Pt(n, ["messages"], e.messages.length, Us.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), e.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = e.participants.map((o) => o.id);
  e.participants.forEach((o, r) => pt(n, ["participants", r], o)), e.messages.forEach((o, r) => {
    const i = ["messages", r];
    pt(n, i, o), qo.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${T(c)} is ${fn(l.type)}, not a participant.`, `"from" and "to" name participants: ${ge(s)}.`) : n.error([...i, a], `No participant with id ${T(c)}.`, Ke(c, s) ?? `Participants: ${ge(s)}.`);
    }
  });
}
class Av {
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
    if (qo.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${ge(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = Ke(n, [...qo, ...o]);
      s.error(e, `No message with id ${T(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${T(n)} is ${fn(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(n)}: ${ge(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function Pv(t, e) {
  const n = e.sink, s = new Or(t);
  Tv(s, t, n), Le(n, ["title"], t.title, B.sceneTitle, "The title"), Le(n, ["summary"], t.summary, B.summary, "The summary"), ao(n, t.steps.length, e.inDeck);
  const o = new sn(s.index, t.steps, ll(s)), r = new Av(s, o.refs(n));
  return t.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function Rv(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function Iv(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, o, r, (l, h) => h ? lt(o.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const l of t.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, Yt(lt(h, i))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Rv(e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: c,
    busyPhase: Mr(i, r)
  };
}
function oa(t, e, n, s, o) {
  const r = t.settled(e, n, s, o);
  return { common: r.common, step: e, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Cv = 9, Mn = { head: 6, label: 3, glyph: Cv }, ra = { head: 10, message: 6 }, Ot = { side: 22, above: 34, below: 26 };
function jv(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
function Lv(t, e) {
  const n = { x: t.x - e.x * (we.length + we.back), y: t.y - e.y * (we.length + we.back) }, s = { x: t.x - e.x * (we.length + 1), y: t.y - e.y * (we.length + 1) }, o = { x: -e.y, y: e.x }, r = { x: n.x + o.x * we.half, y: n.y + o.y * we.half }, i = { x: n.x - o.x * we.half, y: n.y - o.y * we.half };
  return `M${$(r.x)} ${$(r.y)}L${$(t.x)} ${$(t.y)}L${$(i.x)} ${$(i.y)}M${$(s.x)} ${$(s.y)}L${$(t.x)} ${$(t.y)}`;
}
class Nv {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: c, rect: l } = r;
    this.paths = tv(c), this.lifeline = z(e, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = z(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: ct(l.x, l.y) }, n), this.rings = new Dt(e, z(e, "g", {}, this.root)), this.fill = z(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && z(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: z(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = Fc(e, c.kind), this.root.appendChild(this.kind));
    const h = z(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new ot(e, h, "rv-label", C.label, i.measure)), this.mark = new gt(e, this.root, Nt, (u, d) => ({ element: Qt(u, d), dots: [] })), this.status = new gt(e, this.root, nn, (u, d) => d === "idle" ? null : lo(u, d)), this.badge = new In(e, this.root, i);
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
    return n === void 0 && (n = qe(e, C.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * bt(e);
    if (J(this.root, s), J(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = Qe(e.status, "off"), i = Qe(e.status, "error"), a = Qe(e.mark, "removed");
    J(this.fill, 1 - r), J(this.hatch, i), Re(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, D(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), J(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * C.label.line, l = o.textTop + (o.textBottom - o.textTop - c) / 2, h = o.centred ? "middle" : "start";
    Re(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: C.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && D(this.kind, "transform", ct(o.textX - be.glyph - be.glyphGap, l + C.label.line / 2 - be.glyph / 2));
    const u = this.paths;
    this.status.draw(e.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(e.pulses, (d) => jv(u, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = St(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((e) => ({ x: this.rect.x + e.x - Mn.glyph, y: this.rect.y + e.y - Mn.glyph, width: 2 * Mn.glyph, height: 2 * Mn.glyph }));
  }
  lifelinePoints() {
    const { x: e, lifeline: n } = this.placed;
    return [
      { x: e, y: n.top },
      { x: e, y: n.bottom }
    ];
  }
}
class Zv {
  constructor(e, n, s, o, r, i) {
    if (this.placed = s, this.line = new Er(e, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = Lv(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) D(l, "d", c);
    }
    const a = z(e, "clipPath", { id: i }, n.defs);
    this.clip = z(e, "rect", {}, a), this.clipRef = `url(#${i})`;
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
        D(this.clip, "x", o.x - Ot.side), D(this.clip, "width", o.width + 2 * Ot.side), D(this.clip, "y", o.y - Ot.side), D(this.clip, "height", Math.max(0, Ot.side + e * (o.height + Ot.side)));
      } else {
        const o = s.to >= s.from, r = s.from + e * (s.to - s.from), i = o ? s.from - Ot.side : r, a = o ? r : s.from + Ot.side;
        D(this.clip, "x", i), D(this.clip, "width", Math.max(0, a - i)), D(this.clip, "y", s.band.y - Ot.above), D(this.clip, "height", s.band.height + Ot.above + Ot.below);
      }
    }
    n !== this.clipped && (this.clipped = n, D(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(e, n) {
    this.setClip(n), this.line.draw(e, 0);
  }
}
class Dv {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Ki(n.aspect), this.layout = cl(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-sequence" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", { class: "rv-lifelines" }, this.content), a = z(s, "g", { class: "rv-messages" }, this.content), c = z(s, "g", { class: "rv-participants" }, this.content);
    for (const l of this.model.participants) {
      const h = this.layout.heads.get(l);
      h && this.heads.set(l, new Nv(s, c, i, l, h, n, `url(#${r})`));
    }
    this.model.messages.forEach((l, h) => {
      const u = this.layout.messages.get(l), d = this.model.get(l);
      !u || !d || this.messages.set(l, new Zv(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return Ki(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e) {
    const n = this.messages.get(e);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return ze(mt([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), ra.message);
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(e);
        return s ? ze(s.rect, ra.head) : void 0;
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
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: mt(s), scale: 1 };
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
      o.push(ze(c.rect, Mn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(ze(l, 2)), o.push(...c.cornerRects()), r.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(ze(l, Mn.label)), r.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, D(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class Fv {
  constructor(e) {
    this.scene = e, this.model = new Or(e), this.machine = new sn(this.model.index, e.steps, ll(this.model));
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
    return e < 0 ? oa(this.machine, -1, 0, o, !1) : Iv(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return oa(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Dv(this, e);
  }
}
function $o(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Wv(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => $o({ ...n })),
    messages: t.messages.map((n) => $o({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => $o({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Gv = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, ia = io({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: _v,
  css: Gv,
  normalise: Wv,
  check: (t, e, n) => {
    Pv(e, n);
  },
  size: (t) => yv(t),
  engine: (t) => new Fv(t)
}), Hv = {
  ...ia,
  validate(t, e) {
    const n = e.sink.errors.length, s = Ov(t, e.sink), o = ia.validate(s, e);
    return e.sink.errors.length > n ? void 0 : o;
  }
}, Xe = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10 }, st = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, xe = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, le = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, Jo = { turn: 20, radius: 8 }, aa = { keep: 0.8 }, Uv = Math.min(C.label.size, C.groupLabel.size, C.packet.size), Ko = ae.minText / Uv, Qo = 16 / 9, ca = 1.25;
function la(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Qo) / Math.log(ca));
  return Qo * ca ** Math.max(-8, Math.min(8, e));
}
function Bv(t, e, n) {
  const s = ae.height - 2 * ae.pad, o = ae.height * n - 2 * ae.pad;
  return Math.min(ae.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function Vv(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(Zc) ? C.sublabelMono : C.sublabel;
}
function hl(t, e, n) {
  return t * C.label.line + (e > 0 ? Xe.subGap + e * n.line : 0);
}
function Xv(t, e, n) {
  const s = Vv(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const h = qe(l, C.label, Xe.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Zt(h, C.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const h = qe(l, s, Xe.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Zt(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Xe.minWidth, 2 * Xe.padX + o) / 2) * 2, c = Math.ceil(Math.max(Xe.minHeight, 2 * Xe.padY + hl(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function Yv(t, e) {
  if (t === void 0) return { width: xe.dotWidth, height: xe.dotHeight, lines: [] };
  const n = qe(t, C.packet, xe.maxText, e);
  return { width: Math.ceil(Zt(n, C.packet, e)) + 2 * xe.padX, height: n.length * C.packet.line + 2 * xe.padY, lines: n };
}
function qv(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Xe.minHeight;
  for (const c of t.stages) {
    const l = Xv(t, c, e);
    n.set(c, l), s = Math.max(s, l.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const c of t.lanes) {
    let l = 0, h = 1;
    for (const u of t.variants(c, "label")) {
      const d = qe(u, C.groupLabel, le.maxText, e);
      h = Math.max(h, d.length), l = Math.max(l, Zt(d, C.groupLabel, e));
    }
    o.set(c, { width: Math.ceil(l), lines: h, height: Math.max(le.title, h * C.groupLabel.line + 2 * le.titleTop), marked: t.marked(c) }), r.set(c, Math.max(0, ...t.variants(c, "badge").map((u) => St(u, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < i.length; c++) {
    const l = i[c - 1] ?? -1, h = i[c] ?? -1;
    for (let u = l + 1; u <= h; u++) a.add(u);
  }
  return { model: t, measure: e, boxes: n, stageHeight: s, token: Yv(t.scene.item, e), titles: o, badges: r, hasEnd: i.includes(t.count), traversed: a };
}
function ul(t, e) {
  return t.y + t.height + xe.gap + e.height / 2;
}
function er(t) {
  return t.stageHeight + xe.gap + t.token.height + xe.below;
}
function Bs(t) {
  return Math.max(0, ...t.badges.values());
}
function Vs(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, le.labelPad + n.width + (n.marked ? le.markRoom : 0));
  return e;
}
function dl(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function Jv(t, e) {
  const n = Math.ceil(t.count / e), s = [], o = [], r = dl(t);
  for (let i = 0; i < n; i++) {
    const a = t.stages.slice(i * e, (i + 1) * e), c = i % 2 === 0 ? 1 : -1;
    (t.hasLanes ? t.lanes.filter((h) => a.some((u) => t.laneOf(u) === h) || i === 0 && r.includes(h)) : [null]).forEach((h, u) => {
      const d = o.length, f = a.map((p, m) => ({ id: p, k: m })).filter(({ id: p }) => h === null || t.laneOf(p) === h);
      for (const { id: p, k: m } of f) s.push({ id: p, row: d, column: c > 0 ? m : e - 1 - m, dir: c });
      o.push({ lane: h, rows: f.length > 0 || h === null ? [d] : [], gap: h === null ? st.rowGap : u === 0 && i > 0 ? le.blockGap : le.gap });
    });
  }
  return s.sort((i, a) => t.position(i.id) - t.position(a.id)), { cells: s, parts: o };
}
function Kv(t, e) {
  const n = [], s = [];
  let o = 0, r = 0, i = 1;
  t.stages.forEach((a, c) => {
    const l = t.laneOf(a), h = c > 0 ? t.stages[c - 1] : void 0, u = h === void 0 || t.laneOf(h) !== l;
    if (h !== void 0) {
      const f = r + i;
      f >= 0 && f < e ? (r = f, u && o++) : (o++, i = -i);
    }
    u && s.push({ lane: l, rows: [], gap: le.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: r, dir: i });
  });
  for (const a of dl(t)) s.push({ lane: a, rows: [], gap: le.gap });
  return { cells: n, parts: s };
}
function Qv(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? Kv(s, e) : Jv(s, e), c = new Array(e).fill(Math.max(o.width - st.gap + 2 * xe.spill, Xe.minWidth));
  for (const q of i) c[q.column] = Math.max(c[q.column] ?? 0, t.boxes.get(q.id)?.width ?? 0);
  const l = o.width + xe.slot, h = -12;
  if (r && e >= 2) {
    const q = h + Vs(t) + le.clear - (l + st.gap / 2);
    q > (c[0] ?? 0) && (c[0] = Math.ceil(q));
  }
  const u = [];
  let d = l;
  for (let q = 0; q < e; q++)
    u.push(d), d += (c[q] ?? 0) + st.gap;
  const f = d - st.gap, p = i[i.length - 1], m = (q) => (u[q] ?? 0) + (c[q] ?? 0);
  let b = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (b = f + xe.slot + o.width);
  let g = b + le.padX;
  if (r) {
    const q = e >= 2 ? (u[e - 1] ?? 0) - st.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    g = Math.max(g, q + le.clear + le.badgeEnd + Bs(t)), g = Math.max(g, h + Vs(t) + le.clear + le.badgeEnd + Bs(t));
  }
  const w = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map();
  let y = 0;
  a.forEach((q, K) => {
    if (K > 0 && (y += q.gap), q.lane === null) {
      for (const ue of q.rows)
        w.set(ue, y + st.top), y += st.top + er(t);
      return;
    }
    const ne = t.titles.get(q.lane)?.height ?? le.title;
    let Y = y + ne;
    for (const ue of q.rows)
      w.set(ue, Y + le.top), Y += le.top + er(t);
    q.rows.length === 0 && (Y += le.top + t.stageHeight / 2);
    const te = Y + le.bottom;
    x.set(q.lane, [...x.get(q.lane) ?? [], { rect: { x: h, y, width: g - h, height: te - y }, title: ne }]), y = te;
  });
  const k = /* @__PURE__ */ new Map();
  for (const q of i) k.set(q.id, { x: u[q.column] ?? 0, y: w.get(q.row) ?? 0, width: c[q.column] ?? 0, height: t.stageHeight });
  const M = (q) => k.get(q) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (q) => {
    const K = M(q);
    return { x: K.x + K.width / 2, y: ul(K, o) };
  }, S = i[0], A = [{ x: (u[0] ?? 0) - xe.slot - o.width / 2, y: S ? O(S.id).y : 0 }];
  for (const q of s.stages) A.push(O(q));
  if (p) {
    const q = M(p.id);
    A.push({ x: p.dir > 0 ? q.x + q.width + xe.slot + o.width / 2 : q.x - xe.slot - o.width / 2, y: O(p.id).y });
  }
  const E = [], R = [], U = r ? h : u[0] ?? 0, F = r ? g : f;
  let G = 0;
  E.push([A[0], A[1]]);
  for (let q = 1; q < i.length; q++) {
    const K = i[q - 1], ne = i[q];
    if (!K || !ne) continue;
    const Y = O(K.id), te = O(ne.id), ue = M(K.id), ie = M(ne.id), He = ue.y + ue.height / 2, oe = ie.y + ie.height / 2;
    if (K.column !== ne.column) {
      Y.y === te.y ? E.push([Y, te]) : te.y > Y.y ? E.push([Y, { x: Y.x, y: te.y }, te]) : E.push([Y, { x: te.x, y: Y.y }, te]);
      const v = K.dir > 0 ? ue.x + ue.width : ue.x, P = K.dir > 0 ? ie.x : ie.x + ie.width, L = (v + P) / 2;
      R.push({ from: K.id, to: ne.id, points: He === oe ? [{ x: v, y: He }, { x: P, y: oe }] : [{ x: v, y: He }, { x: L, y: He }, { x: L, y: oe }, { x: P, y: oe }] });
      continue;
    }
    G++;
    const fe = K.dir, _ = fe > 0 ? m(K.column) + xe.swing + o.width / 2 : (u[K.column] ?? 0) - xe.swing - o.width / 2;
    E.push([Y, { x: _, y: Y.y }, { x: _, y: te.y }, te]);
    const V = fe > 0 ? ue.x + ue.width : ue.x, se = fe > 0 ? ie.x + ie.width : ie.x, Q = fe > 0 ? F + Jo.turn : U - Jo.turn;
    R.push({ from: K.id, to: ne.id, points: [{ x: V, y: He }, { x: Q, y: He }, { x: Q, y: oe }, { x: se, y: oe }] });
  }
  p && E.push([O(p.id), A[A.length - 1]]);
  const he = new Set(i.map((q) => q.row)).size;
  return { stages: k, lanes: x, connectors: R, places: A, legs: E, columns: e, rows: he, turns: G, mode: n };
}
function ey(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + xe.slot;
  let r = Math.max(n.width - st.gap + 2 * xe.spill, Xe.minWidth, ...[...t.boxes.values()].map((O) => O.width));
  const i = -12;
  if (s) {
    const O = 2 * (i + Vs(t) + le.clear - o);
    O > r && (r = Math.ceil(O / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let h = l + le.padX;
  s && (h = Math.max(h, c + le.clear + le.badgeEnd + Bs(t)), h = Math.max(h, i + Vs(t) + le.clear + le.badgeEnd + Bs(t)), t.hasEnd && (h = Math.max(h, l + xe.slot + n.width + le.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, S) => (u.set(O, { x: a, y: S, width: r, height: t.stageHeight }), S + er(t));
  if (s) {
    const O = [];
    for (const S of e.stages) {
      const A = e.laneOf(S) ?? "", E = O[O.length - 1];
      E && E.lane === A ? E.ids.push(S) : O.push({ lane: A, ids: [S] });
    }
    for (const S of e.lanes) e.stagesOf(S).length === 0 && O.push({ lane: S, ids: [] });
    for (const S of O) {
      const A = t.titles.get(S.lane)?.height ?? le.title;
      let E = f + A;
      for (const U of S.ids) E = p(U, E + le.top);
      S.ids.length === 0 && (E += le.top + t.stageHeight / 2);
      const R = E + le.bottom;
      d.set(S.lane, [...d.get(S.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: R - f }, title: A }]), f = R + le.gap;
    }
  } else
    for (const O of e.stages) f = p(O, f + st.top) + st.columnGap;
  const m = (O) => {
    const S = u.get(O) ?? { y: 0, height: 0 };
    return { x: c, y: ul(S, n) };
  }, b = e.stages, g = m(b[0] ?? ""), w = m(b[b.length - 1] ?? ""), x = [{ x: a - xe.slot - n.width / 2, y: g.y }, ...b.map(m), { x: l + xe.slot + n.width / 2, y: w.y }], y = [[x[0], g]], k = [], M = a - xe.swing - n.width / 2;
  for (let O = 1; O < b.length; O++) {
    const S = b[O - 1] ?? "", A = b[O] ?? "", E = m(S), R = m(A);
    y.push([E, { x: M, y: E.y }, { x: M, y: R.y }, R]);
    const U = u.get(S) ?? { y: 0, height: 0 }, F = u.get(A) ?? { y: 0 };
    k.push({ from: S, to: A, points: [{ x: c, y: U.y + U.height }, { x: c, y: F.y }] });
  }
  return y.push([w, x[x.length - 1]]), { stages: u, lanes: d, connectors: k, places: x, legs: y, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function ha(t, e) {
  return { x: t.x - e.width / 2 - xe.halo, y: t.y - e.height / 2 - xe.halo, width: e.width + 2 * xe.halo, height: e.height + 2 * xe.halo };
}
function ty(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Xe.overhang, y: p.y - Xe.overhang, width: p.width + 2 * Xe.overhang, height: p.height + 2 * Xe.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(ha(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const b of p) o.push(ha(b, s));
  });
  const i = mt(o), a = st.margin - i.x, c = st.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, m] of e.stages) u.set(p, h(m));
  const d = /* @__PURE__ */ new Map();
  for (const [p, m] of e.lanes) d.set(p, m.map((b) => ({ rect: h(b.rect), title: b.title })));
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
    bounds: { x: 0, y: 0, width: i.width + 2 * st.margin, height: i.height + 2 * st.margin }
  };
}
function ny(t, e, n) {
  return e <= 1 || n === "column" ? ey(t) : Qv(t, e, n);
}
function sy(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function oy(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function ry(t) {
  const e = (i) => i.reduce((a, c) => c.zoom > a.zoom ? c : a), n = t.filter((i) => i.zoom >= Ko);
  if (n.length > 0) {
    const i = Math.min(...n.map((l) => l.split)), a = n.filter((l) => l.split === i), c = e(a).zoom * aa.keep;
    return [...a.filter((l) => l.zoom >= c)].sort(oy)[0];
  }
  const s = e(t), o = t.filter((i) => i.split === 0);
  if (o.length === 0) return s;
  const r = e(o);
  return r.zoom >= s.zoom * aa.keep ? r : s;
}
function iy(t, e, n) {
  const s = qv(t, e), o = [], r = (i, a) => {
    const c = ty(s, ny(s, i, a), n);
    o.push({ layout: c, zoom: Bv(c.bounds.width, c.bounds.height, n), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const i of sy(t.count))
    i <= 1 || (r(i, "blocks"), t.hasLanes && r(i, "runs"));
  return r(1, "column"), o;
}
function fl(t, e, n) {
  return ry(iy(t, e, n)).layout;
}
function ay(t, e, n) {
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
function Mo(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const cy = [
  { name: "stage", line: !1, hideable: !1, patch: { status: nn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Qn = "start", tr = "end";
class Tr {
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
  index = new co(cy);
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
    return e === Qn || e === tr || this.positions.has(e);
  }
  position(e) {
    return e === Qn ? -1 : e === tr ? this.stages.length : this.positions.get(e) ?? -1;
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
    let n = Qn;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), e.push(this.position(n));
    return e;
  }
}
const Fn = /* @__PURE__ */ new Map(), ly = 64;
function hy(t, e, n) {
  return {
    width: (t * Ko + 2 * ae.pad) / ae.width * at.width,
    height: (e * Ko + 2 * ae.pad + n) / ae.height * at.height
  };
}
function uy(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${ge(e)})` : "";
}
function dy(t) {
  const e = new Tr(t), n = fl(e, ns, Qo), s = os(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ae.width, ns), o = hy(n.bounds.width, n.bounds.height, s), r = e.hasLanes ? ", or use fewer lanes" : "", i = 'Steps whose "camera" names only a few stages still show those readable.';
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${uy(e)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages${r}, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function fy(t) {
  const e = JSON.stringify(t), n = Fn.get(e);
  if (n) return n;
  const s = dy(t);
  if (Fn.size >= ly) {
    const o = Fn.keys().next().value;
    o !== void 0 && Fn.delete(o);
  }
  return Fn.set(e, s), s;
}
const _n = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, nr = "token";
function py(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function pl(t) {
  return {
    initial: () => ({ at: Qn, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = py(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${T(e)} is ${fn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${T(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = t.isStage(s.lasting.at) ? [s.lasting.at] : [];
      return [{ id: nr, kind: "token", targets: o, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: Me.main, arrives: [] }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? nr : void 0
  };
}
function my(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${T(i.id)} is already used at ${Xt(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Pt(n, ["stages"], e.stages.length, _n.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && Pt(n, ["lanes"], s.length, _n.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Le(n, ["item"], e.item, _n.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => pt(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (pt(n, c, i), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${ge(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${T(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${T(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...c, "lane"], `${T(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${ge(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${T(i.lane)}.`, Ke(i.lane, o) ?? `Lanes: ${ge(o)}.`);
    }
  });
}
function gy(t, e, n) {
  const s = [Qn, tr, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${ge(t.stages)}.`;
    if (c?.type === "lane") {
      n.error(a, `${T(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${ge(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${T(i)}.`, Ke(i, s) ?? l);
  });
}
function by(t, e, n) {
  const s = n.sink, o = new Tr(e);
  my(o, e, s), Le(s, ["title"], e.title, B.sceneTitle, "The title"), Le(s, ["summary"], e.summary, B.summary, "The summary"), ao(s, e.steps.length, n.inDeck), gy(o, e, s);
  const i = new sn(o.index, e.steps, pl(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function zs(t) {
  return { from: t, to: t, travel: !1, fraction: 1, out: 0, in: 1 };
}
function vy(t, e, n, s, o) {
  const r = n.byId.get(nr);
  if (!r || t === e) return zs(e);
  const i = lt(r, s);
  return o === "reduced" ? { from: t, to: e, travel: !1, fraction: i, out: 1 - i, in: i } : e < t ? { from: t, to: e, travel: !1, fraction: i, out: 1 - Fe(2 * i), in: Fe(2 * i - 1) } : i >= 1 ? zs(e) : i <= 0 ? zs(t) : { from: t, to: e, travel: !0, fraction: Yt(i), out: 0, in: 1 };
}
function yy(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function wy(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n);
  return {
    common: e.commonFrame(n, i, o, r),
    loops: yy(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: e.objectFrames(n, i, o, r, () => 1),
    token: vy(a.lasting.position, c.lasting.position, o, i, r),
    busyPhase: Mr(i, r)
  };
}
function ua(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: zs(r.lasting.position), busyPhase: 0 };
}
const xy = 9, At = { stage: 6, glyph: xy, label: 3 }, da = { stage: 10, lane: 4 }, Xs = 9;
class ky {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = Ye(0, 0, o.width, o.height, Xe.radius), this.root = z(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: ct(o.x, o.y) }, n), this.rings = new Dt(e, z(e, "g", {}, this.root)), this.fill = z(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: z(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = z(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new ot(e, c, "rv-label", C.label, i.measure));
    const l = z(e, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new ot(e, l, h, r.subStyle, i.measure)), this.mark = new gt(e, this.root, Nt, (u, d) => ({ element: Qt(u, d), dots: [] })), this.status = new gt(e, this.root, nn, (u, d) => d === "idle" ? null : lo(u, d)), this.badge = new In(e, this.root, i);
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
    return o === void 0 && (o = qe(e, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * bt(e);
    if (J(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = Qe(e.status, "off"), a = Qe(e.mark, "removed");
    J(this.fill, 1 - i), J(this.hatch, Qe(e.status, "error")), Re(e.mark).forEach(([f, p], m) => {
      const b = this.outlines[m];
      b && (b.mark !== f && (b.mark = f, D(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), J(b.el, p));
    });
    const c = hl(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, h = o / 2, u = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null;
    Re(e.label).forEach(([f, p], m) => {
      const b = this.labels[m];
      b && (b.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: C.label.line }), b.opacity(p), b.strike(a), b.fill(u));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * C.label.line + Xe.subGap;
    Re(e.sublabel).forEach(([f, p], m) => {
      const b = this.subs[m];
      b && (b.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: Ye(-f, -f, o + 2 * f, r + 2 * f, Xe.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = St(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - Xs - 1, width: n, height: 2 * Xs + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - At.glyph, y: e.y - At.glyph, width: 2 * At.glyph, height: 2 * At.glyph },
      { x: e.x - At.glyph, y: e.y + e.height - At.glyph, width: 2 * At.glyph, height: 2 * At.glyph }
    ];
  }
}
class $y {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = z(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Dt(e, z(e, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: le.radius };
      z(e, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: z(e, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new ot(e, this.root, "rv-group-label", C.groupLabel, i.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new gt(e, this.root, Nt, (a, c) => ({ element: Qt(a, c), dots: [] })), this.badge = new In(e, this.root, i);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: le.title };
  }
  titleRects() {
    return this.list.map((e) => ({ x: e.rect.x, y: e.rect.y, width: Math.min(e.rect.width, le.labelPad + this.titleWidth + le.markRoom), height: e.title }));
  }
  draw(e) {
    const n = e.visible * bt(e);
    if (J(this.root, n), n <= 0) return;
    const s = Qe(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      Re(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, D(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), J(u.el, l));
      }), Re(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: a.x + le.labelPad, y: a.y + le.titleTop, anchor: "start", width: le.maxText, line: C.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: Ye(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, le.radius + c) }));
    }
    const o = this.first.rect, r = o.y + le.titleTop + C.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + le.labelPad + this.titleWidth + le.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - le.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = St(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + le.titleTop + C.groupLabel.line / 2;
    return { x: o.x + o.width - le.badgeEnd - s, y: r - Xs - 1, width: s, height: 2 * Xs + 2 };
  }
}
function My(t, e) {
  const n = t[0];
  if (!n) return "";
  let s = `M${$(n.x)} ${$(n.y)}`;
  for (let r = 1; r < t.length - 1; r++) {
    const i = t[r - 1], a = t[r], c = t[r + 1], l = Math.hypot(a.x - i.x, a.y - i.y), h = Math.hypot(c.x - a.x, c.y - a.y), u = Math.min(e, l / 2, h / 2), d = { x: a.x - (a.x - i.x) / (l || 1) * u, y: a.y - (a.y - i.y) / (l || 1) * u }, f = { x: a.x + (c.x - a.x) / (h || 1) * u, y: a.y + (c.y - a.y) / (h || 1) * u };
    s += `L${$(d.x)} ${$(d.y)}Q${$(a.x)} ${$(a.y)} ${$(f.x)} ${$(f.y)}`;
  }
  const o = t[t.length - 1];
  return s += `L${$(o.x)} ${$(o.y)}`, s;
}
class Sy {
  constructor(e, n, s) {
    this.connector = s, this.root = z(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, h = { x: r.x - c * we.back, y: r.y - l * we.back }, u = { x: h.x - c * we.length, y: h.y - l * we.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    z(e, "path", { class: "rv-edge-line", d: My(d, Jo.radius) }, this.root);
    const f = -l * we.half, p = c * we.half;
    z(e, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(u.x + f)} ${$(u.y + p)}L${$(u.x - f)} ${$(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? bt(e) : 1, o = n ? bt(n) : 1;
    J(this.root, Math.min(s, o));
  }
}
class fa {
  root;
  constructor(e, n, s) {
    this.root = z(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = Ye(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    z(e, "path", { class: "rv-token-halo", d: i }, this.root), z(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = z(e, "text", { class: "rv-token-text", "dominant-baseline": "central", "text-anchor": "middle", x: 0, y: -r / 2 + xe.padY + c * C.packet.line + C.packet.line / 2 + 0.5 }, this.root);
      l.textContent = a;
    }), J(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      J(this.root, 0);
      return;
    }
    D(this.root, "transform", ct(e.x, e.y)), J(this.root, n);
  }
}
class _y {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = la(n.aspect), this.layout = fl(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-pipeline" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", {}, this.content), a = z(s, "g", {}, this.content), c = z(s, "g", {}, this.content), l = z(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new $y(s, i, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new Sy(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new ky(s, c, h, u, d, n, `url(#${r})`));
    }
    this.tokens = [new fa(s, l, this.layout.token), new fa(s, l, this.layout.token)];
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
    return la(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  tokenRect(e) {
    const n = Mo(this.layout, e), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(e);
      return o && o.length > 0 ? ze(mt(o.map((r) => r.rect)), da.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? ze(mt([s, this.tokenRect(n.position)]), da.stage) : void 0;
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of e.ids) {
      const r = this.rectOf(o);
      r && s.push(r);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: mt(s), scale: 1 };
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
      o.push(ze(c.rect, At.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(ze(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(ze(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(ze(this.tokenRect(s.lasting.position), At.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  path(e, n) {
    const s = `${String(e)}:${String(n)}`;
    let o = this.paths.get(s);
    return o || (o = new _r(ay(this.layout, e, n)), this.paths.set(s, o)), o;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(this.path(e.from, e.to).at(e.fraction).point, 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? Mo(this.layout, e.from) : null, e.out), s.place(Mo(this.layout, e.to), e.in);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, D(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class Ey {
  constructor(e) {
    this.scene = e, this.model = new Tr(e), this.machine = new sn(this.model.index, e.steps, pl(this.model));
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
    return e < 0 ? ua(this.machine, -1, 0, o, !1) : wy(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return ua(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new _y(this, e);
  }
}
function So(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function zy(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => So({ ...n })),
    steps: t.steps.map((n) => So({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => So({ ...n }))), e;
}
const Oy = Ie({
  id: et,
  label: Mt,
  ...$t
}), Ty = Ie({
  id: et,
  label: Mt,
  sublabel: so.optional(),
  lane: et.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...$t
}), Ay = {
  item: We().min(1).max(_n.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: ke(Oy).max(_n.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: ke(Ty).min(1).max(_n.stages.hard).describe("The stages, in the order the item passes them")
}, Py = {
  at: We().min(1).optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, Ry = oo("pipeline", Ay, Py), Iy = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(xe.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(C.packet.size)}px; font-weight: ${String(C.packet.weight)}; }
`, Cy = io({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: Ry,
  css: Iy,
  normalise: zy,
  check: by,
  size: (t) => fy(t),
  engine: (t) => new Ey(t)
}), de = {
  ui: 0.55,
  mono: 0.6,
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
  titleChars: 60
}, kn = 13;
function hn(t) {
  return t === null ? "null" : typeof t == "number" ? zm(t) : typeof t == "boolean" ? t ? "true" : "false" : t;
}
function Os(t) {
  return [...t].length;
}
function Vt(t, e, n) {
  const s = [];
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.[n];
    typeof r == "string" && s.push(r);
  }
  return s;
}
function Wn(t) {
  return Math.max(0, ...t.map(Os));
}
function ml(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const c of t.tables.values()) {
    const l = /* @__PURE__ */ new Map(), h = (b, g) => l.set(b, Math.max(l.get(b) ?? 0, g));
    for (const b of e) {
      for (const [g, w] of b.tables.get(c.id)?.values ?? []) {
        const x = t.get(g)?.column;
        x != null && h(x, de.mono * Os(hn(w)));
      }
      for (const g of b.changes) {
        if (g.kind !== "update" || g.table !== c.id || !g.previous) continue;
        const w = t.get(g.target)?.column;
        w != null && h(w, de.mono * (Os(hn(g.previous.value)) + Os(hn(g.value))) + de.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const b of c.columns) {
      const g = Wn([b.label, ...Vt(t, b.global, "label")]), w = [...b.sublabel !== null ? [b.sublabel] : [], ...Vt(t, b.global, "sublabel")];
      w.length > 0 && (u = !0);
      const x = Math.max(de.ui * g + de.glyph, de.mono * Wn(w), l.get(b.id) ?? 0);
      d.set(b.id, de.pad + x);
    }
    const f = Vt(t, c.id, "badge"), p = de.ui * Wn([c.def.label, ...Vt(t, c.id, "label")]) + de.glyph + (f.length > 0 ? de.ui * Wn(f) + de.pad : 0), m = de.bar + [...d.values()].reduce((b, g) => b + g, 0);
    n.set(c.id, {
      id: c.id,
      width: de.tablePad + Math.max(p, m),
      height: de.title + de.header + (u ? de.sub : 0) + de.row * c.rows.length + de.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = [...n.values()], o = s.reduce((c, l) => c + l.width, 0) + de.gap * Math.max(0, s.length - 1), r = Math.max(0, ...s.map((c) => c.height)), i = t.scene.steps.flatMap((c) => c.title !== void 0 ? [c.title] : []), a = i.length === 0 ? 0 : Wn(i) <= de.titleChars ? de.titleShort : de.titleLong;
  return { tables: n, width: o, height: r, pictureWidth: o + de.pictureX, pictureHeight: r + de.pictureY + a };
}
const jy = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function sr(t, e) {
  return `${t}.${e}`;
}
function Ts(t, e) {
  return `${t}#${e}`;
}
function Sn(t, e, n) {
  return `${t}#${e}.${n}`;
}
class Ar {
  constructor(e) {
    this.scene = e, e.tables.forEach((n, s) => {
      if (this.tables.has(n.id)) return;
      const o = { id: n.id, index: s, def: n, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(n.id, o);
      const r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
      n.columns.forEach((a, c) => {
        const l = ["tables", s, "columns", c], h = r.get(a.id);
        if (h) {
          this.columnDuplicates.push({ table: n.id, id: a.id, path: l, first: h });
          return;
        }
        r.set(a.id, l), this.addColumn(o, a, -1);
      }), n.rows.forEach((a, c) => {
        const l = ["tables", s, "rows", c], h = i.get(a.id);
        if (h) {
          this.rowDuplicates.push({ table: n.id, id: a.id, path: l, first: h });
          return;
        }
        i.set(a.id, l), this.addRow(o, a, -1);
      });
    }), e.steps.forEach((n, s) => {
      for (const o of n.apply ?? []) {
        const r = this.tables.get(o.table);
        r && (o.addColumn && !r.columnById.has(o.addColumn.id) && this.addColumn(r, o.addColumn, s), o.insert && !r.rowById.has(o.insert.id) && this.addRow(r, o.insert, s));
      }
    }), e.tables.forEach((n, s) => {
      const o = this.tables.get(n.id);
      if (this.index.add(this.object(n.id, "table", ["tables", s], { table: n.id, label: n.label, hidden: n.hidden ?? !1, change: n.change ?? null })), !(!o || o.index !== s)) {
        for (const r of o.columns)
          this.index.add(this.object(r.global, "column", ["tables", s, "columns"], { table: n.id, column: r.id, containers: [n.id], label: r.label, sublabel: r.sublabel, change: "change" in r.def ? r.def.change ?? null : null }));
        for (const r of o.rows)
          this.index.add(this.object(r.global, "row", ["tables", s, "rows"], { table: n.id, row: r.id, containers: [n.id], change: "change" in r.def ? r.def.change ?? null : null }));
        for (const r of o.rows)
          for (const i of o.columns)
            this.index.add(this.object(Sn(n.id, r.id, i.id), "cell", ["tables", s, "rows"], { table: n.id, row: r.id, column: i.id, containers: [r.global, i.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new co(jy);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(e, n, s) {
    const o = { id: n.id, global: sr(e.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    e.columns.push(o), e.columnById.set(n.id, o);
  }
  addRow(e, n, s) {
    const o = { id: n.id, global: Ts(e.id, n.id), insertedAt: s, cells: n.cells, def: n };
    e.rows.push(o), e.rowById.set(n.id, o);
  }
  object(e, n, s, o) {
    return { id: e, type: n, order: this.order++, path: s, containers: [], ends: null, label: null, sublabel: null, hidden: !1, change: null, row: null, column: null, ...o };
  }
  get(e) {
    return this.index.get(e);
  }
  createdAt(e) {
    const n = this.index.get(e);
    if (!n) return 1 / 0;
    const s = this.tables.get(n.table);
    if (!s) return 1 / 0;
    const o = n.column === null ? -1 : s.columnById.get(n.column)?.addedAt ?? 1 / 0, r = n.row === null ? -1 : s.rowById.get(n.row)?.insertedAt ?? 1 / 0;
    return Math.max(o, r);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const Ly = ["insert", "update", "delete", "addColumn", "removeColumn"];
function Ny(t, e) {
  return t === e || typeof t == "number" && typeof e == "number" && Number.isNaN(t) && Number.isNaN(e);
}
function gl(t) {
  const e = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of t.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), r = s.columns.filter((a) => a.addedAt < 0), i = /* @__PURE__ */ new Map();
    for (const a of r) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const c of r) {
        const l = Sn(s.id, a.id, c.id);
        n.add(l), Object.prototype.hasOwnProperty.call(a.cells, c.id) && i.set(l, a.cells[c.id]);
      }
    }
    e.set(s.id, { rows: o.map((a) => a.id), columns: r.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: i });
  }
  return { tables: e, exists: n, changes: [] };
}
const Zy = { error: () => {
}, warn: () => {
} };
function pa(t, e) {
  const n = t.lastIndexOf(e);
  return n > 0 ? t.slice(n + 1) : null;
}
class Dy {
  constructor(e, n, s, o, r = Zy) {
    this.model = e, this.previous = n, this.step = s, this.objects = o, this.report = r;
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
    e.forEach((s, o) => this.entry(s, o));
    const n = new Map(this.previous.tables);
    for (const [s, o] of this.work) n.set(s, o);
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
    const s = ["apply", n], o = Ly.filter((c) => e[c] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${ge(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const r = o[0];
    let i = !0;
    e.cells !== void 0 && r !== "update" && (i = !1, this.report.error([...s, "cells"], r === "insert" ? 'The cells of a new row go inside "insert", not next to it.' : '"cells" belongs to an "update".', r === "insert" ? 'Write "insert": { "id": …, "cells": { … } }.' : 'Remove "cells" from this entry, or make the entry an "update".')), e.fill !== void 0 && r !== "addColumn" && (i = !1, this.report.error([...s, "fill"], '"fill" belongs to an "addColumn".', 'Remove "fill" from this entry; to change values of existing rows use "update".'));
    const a = this.resolveTable(e.table, [...s, "table"]);
    if (!(!a || !i))
      switch (r) {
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
    const o = this.model.get(e), r = this.model.tableIds();
    o ? this.report.error(n, `${T(e)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${ge(r)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${T(e)}.`, Ke(e, r) ?? `Tables of this scene: ${ge(r)}.`);
  }
  rowsList(e, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${T(e.id)} here: ${ge(s)}.` : `${T(e.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(e, n, s, o, r) {
    if (!e.rowById.has(s)) {
      const i = pa(s, "#");
      return i !== null && e.rowById.has(i) ? (this.report.error(o, `${T(s)} is not a row id of ${T(e.id)}.`, `Write the row's own id, ${T(i)}: "${r}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(s)} in ${T(e.id)}.`, Ke(s, n.rows) ?? this.rowsList(e, n)), null);
    }
    if (!n.rows.includes(s)) {
      const i = e.rowById.get(s)?.insertedAt ?? 1 / 0;
      return i === this.step ? this.report.error(o, `The row ${T(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(s)} does not exist yet: steps[${String(i)}] inserts it.`, `Change it from steps[${String(i + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(e, n, s, o, r) {
    if (!e.columnById.has(s)) {
      const a = pa(s, ".");
      return a !== null && e.columnById.has(a) && s.startsWith(`${e.id}.`) ? (this.report.error(o, `${T(s)} is not a column id of ${T(e.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(s)} in ${T(e.id)}.`, Ke(s, n.columns) ?? `Columns of ${T(e.id)} here: ${ge(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = e.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${T(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${T(s)} does not exist yet: steps[${String(a)}] adds it.`, r === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const i = n.removed.get(s);
    return i !== void 0 ? (r === "value" ? this.report.error(o, `The column ${T(s)} was removed at steps[${String(i)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, i === this.step ? `The column ${T(s)} is already removed in this step.` : `The column ${T(s)} was already removed at steps[${String(i)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(e, n, s) {
    const o = n.insert, r = this.table(e.id), i = ["apply", s, "insert"];
    if (r.rows.includes(o.id)) {
      const h = r.deleted.get(o.id), u = Fy(o.id, e.rows.map((d) => d.id));
      this.report.error([...i, "id"], `The row ${T(o.id)} already exists in ${T(e.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${T(u)}.`);
      return;
    }
    const a = [];
    let c = !0;
    for (const [h, u] of Object.entries(o.cells)) {
      const d = this.resolveColumn(e, r, h, [...i, "cells", h], "value");
      d === null ? c = !1 : a.push([d, u]);
    }
    if (!c) return;
    const l = Ts(e.id, o.id);
    r.rows.push(o.id), this.add(l);
    for (const h of r.columns) this.add(Sn(e.id, o.id, h));
    for (const [h, u] of a) r.values.set(Sn(e.id, o.id, h), u);
    this.inserted.set(l, s), this.mark(l, "added"), this.push({ kind: "insert", table: e.id, target: l, entry: s });
  }
  update(e, n, s) {
    const o = this.table(e.id), r = ["apply", s], i = this.resolveRow(e, o, n.update, [...r, "update"], "update");
    if (i === null) return;
    const a = Ts(e.id, i), c = o.deleted.get(i);
    if (c !== void 0) {
      c === this.step ? this.report.error([...r, "update"], `The row ${T(i)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...r, "update"], `The row ${T(i)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...r, "update"], `The row ${T(i)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...r, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells", for example { ${T(o.columns[0] ?? "column")}: "new value" }.`);
      return;
    }
    const l = Object.keys(n.cells);
    if (l.length === 0) {
      this.report.error([...r, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const h = [];
    let u = !0;
    for (const d of l) {
      const f = this.resolveColumn(e, o, d, [...r, "cells", d], "value");
      if (f === null) {
        u = !1;
        continue;
      }
      const p = Sn(e.id, i, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...r, "cells", d], `The cell ${T(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, n.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, s);
        const m = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && Ny(m, p)) {
          this.report.warn([...r, "cells", d], `The update gives ${T(f)} the value it already has, so it changes nothing.`, `Leave ${T(d)} out of "cells".`);
          continue;
        }
        const b = this.previous.tables.get(e.id)?.values, g = b?.has(f) ? { value: b.get(f) } : null;
        o.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: e.id, target: f, entry: s, previous: g, value: p });
      }
    }
  }
  remove(e, n, s) {
    const o = this.table(e.id), r = ["apply", s, "delete"], i = this.resolveRow(e, o, n, r, "delete");
    if (i === null) return;
    const a = Ts(e.id, i), c = o.deleted.get(i);
    if (c !== void 0) {
      this.report.error(r, c === this.step ? `The row ${T(i)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${T(i)} was already deleted at steps[${String(c)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const l = this.updatedRows.get(a);
    if (l !== void 0) {
      this.report.error(r, `The row ${T(i)} is updated in this step, by apply[${String(l)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(i, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: e.id, target: a, entry: s });
  }
  addColumn(e, n, s) {
    const o = n.addColumn, r = this.table(e.id), i = ["apply", s, "addColumn"];
    if (r.columns.includes(o.id)) {
      this.report.error([...i, "id"], `The column ${T(o.id)} already exists in ${T(e.id)}${r.removed.has(o.id) ? `: it was removed at steps[${String(r.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = sr(e.id, o.id);
    r.columns.push(o.id), this.add(a);
    const c = n.fill !== void 0;
    for (const l of r.rows) {
      const h = Sn(e.id, l, o.id);
      this.add(h), c && r.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: e.id, target: a, entry: s });
  }
  removeColumn(e, n, s) {
    const o = this.table(e.id), r = this.resolveColumn(e, o, n, ["apply", s, "removeColumn"], "remove");
    if (r === null) return;
    const i = sr(e.id, r);
    o.removed.set(r, this.step), this.mark(i, "removed"), this.push({ kind: "removeColumn", table: e.id, target: i, entry: s });
  }
}
function Fy(t, e) {
  const n = /^(.*?)(\d+)$/.exec(t), s = n ? n[1] : `${t}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; e.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function Pr(t, e, n, s, o, r) {
  return !n || n.length === 0 ? { tables: e.tables, exists: e.exists, changes: [] } : new Dy(t, e, s, o, r).run(n);
}
const me = {
  title: C.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(me.title.size, me.column.size, me.value.size);
const Tt = kn, X = {
  title: de.title * Tt,
  header: de.header * Tt,
  sub: de.sub * Tt,
  row: de.row * Tt,
  bottom: de.bottom * Tt,
  gutter: (de.pad + de.bar) * Tt,
  right: de.pad * Tt,
  padX: de.pad / 2 * Tt,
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
  gapX: de.gap * Tt,
  gapY: de.gap * Tt
}, ma = 16 / 9, ga = 1.25;
function ba(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / ma) / Math.log(ga));
  return ma * ga ** Math.max(-8, Math.min(8, e));
}
function bl(t) {
  return t === null ? me.nullValue : me.value;
}
function En(t, e) {
  const n = hn(t);
  return n === "" ? 0 : e.width(n, bl(t));
}
function Wy(t) {
  const e = [gl(t)];
  return t.scene.steps.forEach((n, s) => e.push(Pr(t, e[e.length - 1], n.apply, s, null))), e;
}
function vl(t, e) {
  return t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function Gy(t, e, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || vl(t, n.global) ? !0 : e.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function Hy(t, e, n, s) {
  const o = [];
  for (const r of t.tables.values()) {
    const i = s.tables.get(r.id);
    if (!i) continue;
    const a = /* @__PURE__ */ new Map(), c = (A, E) => a.set(A, Math.max(a.get(A) ?? 0, E));
    for (const A of e) {
      for (const [E, R] of A.tables.get(r.id)?.values ?? []) {
        const U = t.get(E)?.column;
        U != null && c(U, En(R, n) + 2 * X.minPad);
      }
      for (const E of A.changes) {
        if (E.kind !== "update" || E.table !== r.id || !E.previous) continue;
        const R = t.get(E.target)?.column;
        if (R == null) continue;
        const U = En(E.previous.value, n), F = En(E.value, n);
        c(R, U + (U > 0 && F > 0 ? X.oldGap : 0) + F + 2 * X.minPad);
      }
    }
    const l = [], h = /* @__PURE__ */ new Map();
    let u = X.gutter;
    for (const A of r.columns) {
      const E = Gy(t, e, A);
      for (const G of [A.label, ...Vt(t, A.global, "label")]) c(A.id, X.padX + n.width(G, me.column) + (E ? X.markGap + X.markSize : 0) + X.labelEnd);
      for (const G of [...A.sublabel !== null ? [A.sublabel] : [], ...Vt(t, A.global, "sublabel")]) c(A.id, n.width(G, me.sub) + 2 * X.minPad);
      const R = (i.columns.get(A.id) ?? 0) * kn, U = Math.max(X.barMin, a.get(A.id) ?? 0);
      U > R + 0.01 && h.set(A.id, U - R);
      const F = Math.max(R, U);
      l.push({ id: A.id, global: A.global, x: u, width: F, align: A.align }), u += F;
    }
    const d = [r.def.label, ...Vt(t, r.id, "label")], f = Vt(t, r.id, "badge"), p = Math.max(0, ...d.map((A) => n.width(A, me.title))), m = r.def.change !== void 0 || vl(t, r.id), b = Math.max(0, ...f.map((A) => St(A, n))), g = X.titlePadX + p + (m ? X.markGap + X.markSize : 0) + (b > 0 ? X.badgeGap + b : 0) + X.titleRight, w = (de.tablePad + i.title) * kn, x = Math.max(i.width * kn, u + X.right, g), y = X.title + (X.header - me.column.line) / 2, k = y + me.column.line, M = X.title + X.header + (i.sub ? X.sub : 0), O = r.rows.map((A, E) => ({ id: A.id, global: A.global, y: M + E * X.row })), S = M + O.length * X.row + X.bottom;
    o.push({
      id: r.id,
      width: x,
      height: S,
      box: { id: r.id, width: x, height: S, titleNeed: g, sub: i.sub, marked: m, labelY: y, subY: k, rowsTop: M, columns: l, rows: O, estimate: { width: i.width * kn, height: i.height * kn }, over: { columns: h, title: Math.max(0, g - w) } }
    });
  }
  return o;
}
function Uy(t) {
  return t <= 1 ? [[[0]]] : t === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function va(t, e) {
  const n = t.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, o = 0;
  return e.forEach((r, i) => {
    let a = 0, c = 0;
    r.forEach((l, h) => {
      const u = t[l];
      n[l] = { x: a, y: s, width: u.width, height: u.height }, a += u.width + (h < r.length - 1 ? X.gapX : 0), c = Math.max(c, u.height);
    }), o = Math.max(o, a), s += c + (i < e.length - 1 ? X.gapY : 0);
  }), { rects: n, width: o, height: s };
}
function By(t, e, n, s) {
  const o = Math.sqrt(ae.width * ae.height * n), r = o / n;
  return Math.min((o - 2 * ae.pad) / Math.max(1, t), (r - s - 2 * ae.pad) / Math.max(1, e), ae.maxScale);
}
class Vy {
  constructor(e, n, s) {
    this.model = e, this.measure = s, this.estimate = ml(e, n), this.sized = Hy(e, n, s, this.estimate), this.titles = e.scene.steps.flatMap((o) => o.title !== void 0 ? [o.title] : []);
  }
  model;
  measure;
  sized;
  titles;
  estimate;
  choose(e) {
    const n = Math.sqrt(ae.width * ae.height * e), s = os(this.titles, n, this.measure);
    let o = null;
    for (const i of Uy(this.sized.length)) {
      const a = va(this.sized, i), c = By(a.width, a.height, e, s);
      (!o || c > o.zoom * 1.01) && (o = { lines: i, zoom: c });
    }
    const r = o?.lines ?? [[0]];
    return { lines: r, key: JSON.stringify(r) };
  }
  layout(e) {
    const { lines: n, key: s } = this.choose(e), o = va(this.sized, n), r = /* @__PURE__ */ new Map();
    return this.sized.forEach((i, a) => {
      const c = o.rects[a];
      r.set(i.id, { ...i.box, x: c.x, y: c.y });
    }), { tables: r, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const Gn = /* @__PURE__ */ new Map(), Xy = 64;
function Yy(t) {
  const e = JSON.stringify(t), n = Gn.get(e);
  if (n) return n;
  const s = Ky(t);
  if (Gn.size >= Xy) {
    const o = Gn.keys().next().value;
    o !== void 0 && Gn.delete(o);
  }
  return Gn.set(e, s), s;
}
function qy(t) {
  const e = /* @__PURE__ */ new Set(), n = (s) => e.add(hn(s));
  for (const s of t.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of t.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...e].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function Jy(t) {
  const e = new Ar(t);
  return ml(e, Wy(e));
}
function Ky(t) {
  const e = Jy(t), n = qy(t), s = t.tables.length > 1;
  return {
    width: e.pictureWidth,
    height: e.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${ge(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const pn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, Qy = ["left", "right"], yl = no([We().max(B.valueText.hard), wr(), gn(), Yp()]), Rr = Ds(We().min(1), yl).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), wl = yt(Qy).optional().describe("left (default) or right, for numbers"), xl = so.optional().describe("Type or constraint as the code declares it, drawn under the header"), ew = Ie({
  id: et,
  label: Mt.describe("The real column name"),
  sublabel: xl,
  align: wl,
  ...$t
}), tw = Ie({
  id: et,
  cells: Rr,
  ...$t
}), nw = Ie({
  id: et,
  label: Mt.describe("The real table name"),
  hidden: gn().optional(),
  columns: ke(ew).min(1).max(pn.columns.hard),
  rows: ke(tw).max(pn.rows.hard),
  ...$t
}), kl = {
  note: $t.note,
  ref: ke(Oc).max(B.refEntries.hard).optional(),
  data: Tc.optional()
}, sw = Ie({
  id: et,
  cells: Rr,
  ...kl
}), ow = Ie({
  id: et,
  label: Mt.describe("The real column name"),
  sublabel: xl,
  align: wl,
  ...kl
}), rw = Ie({
  table: it.describe("Id of the table this entry changes"),
  insert: sw.optional().describe("A new row, appended after the last row and marked as added"),
  update: We().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: Rr.optional().describe('With "update": the new values by column id'),
  delete: We().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: ow.optional().describe("A new column, appended after the last column and marked as added"),
  fill: yl.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: We().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), iw = {
  tables: ke(nw).min(1).max(pn.tables.hard)
}, aw = {
  apply: ke(rw).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, cw = oo("table", iw, aw);
function ya(t, e, n) {
  const s = t.get(e)?.type;
  return s === void 0 || s === "table" || n.exists.has(e);
}
function $l(t, e) {
  const n = t.get(e), s = t.createdAt(e);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = t.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function lw(t, e) {
  let n;
  for (const s of e.changes) s.target === t && (n = `${s.kind}:${t}`);
  return n;
}
function wa(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const o = (r, i) => n.changes.some((a) => a.kind === r && a.target === i) ? `${r}:${i ?? ""}` : void 0;
  if (s.type === "row") return o("insert", e);
  if (s.type === "column") return o("addColumn", e);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Ml(t) {
  return {
    initial: () => gl(t),
    lasting: (e, n, s, o) => Pr(t, e, n.apply, o, s),
    moment: (e, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (e, n) => ya(t, e, n),
    gateReason: (e, n) => ya(t, e, n.lasting) ? void 0 : $l(t, e),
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
      timing: { at: "t0", duration: Me.main }
    })),
    carries: (e, n, s) => n === "mark" ? lw(e, s.cur.lasting) : void 0
  };
}
function Ir(t, e, n) {
  const s = hn(n);
  s.length > B.valueText.hard ? t.error(e, `The value is ${String(s.length)} characters long as text; the limit is ${String(B.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : s.length > B.valueText.recommended && t.warn(e, `The value is ${String(s.length)} characters long; up to ${String(B.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function xa(t, e, n) {
  for (const [s, o] of Object.entries(n)) Ir(t, [...e, s], o);
}
function hw(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The table id ${T(s.id)} is already used at ${Xt(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of t.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${T(s.id)} is already used in this table at ${Xt(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of t.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${T(s.id)} is already used in this table at ${Xt(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  e.tables.length > pn.tables.recommended && n.warn(["tables"], `${String(e.tables.length)} tables in one scene; up to ${String(pn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), e.tables.forEach((s, o) => {
    const r = ["tables", o];
    pt(n, r, s), s.columns.forEach((l, h) => pt(n, [...r, "columns", h], l));
    const i = t.tables.get(s.id), a = i?.index === o ? i : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, h) => {
      const u = [...r, "rows", h];
      pt(n, u, l);
      for (const [d, f] of Object.entries(l.cells)) {
        const p = [...u, "cells", d];
        if (Ir(n, p, f), c.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${T(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${T(d)} in ${T(s.id)}.`, Ke(d, c) ?? `Columns of ${T(s.id)}: ${ge(c)}.`);
      }
    }), a && uw(n, r, a);
  });
}
function uw(t, e, n) {
  const s = n.rows.some((r) => r.insertedAt >= 0), o = n.columns.some((r) => r.addedAt >= 0);
  Pt(t, [...e, "rows"], n.rows.length, pn.rows, `rows in ${T(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), Pt(t, [...e, "columns"], n.columns.length, pn.columns, `columns in ${T(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function dw(t, e) {
  return {
    error: (n, s, o) => t.error([...e, ...n], s, o),
    warn: (n, s, o) => t.warn([...e, ...n], s, o)
  };
}
function fw(t, e, n, s, o, r) {
  const i = ["steps", n];
  Pr(t, s.lasting, e.apply, n, null, dw(r, i)), (e.apply ?? []).forEach((a, c) => {
    const l = [...i, "apply", c];
    a.insert && (pt(r, [...l, "insert"], a.insert), xa(r, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && pt(r, [...l, "addColumn"], a.addColumn), a.cells && xa(r, [...l, "cells"], a.cells), a.fill !== void 0 && Ir(r, [...l, "fill"], a.fill);
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(e[a] ?? {})) {
      const l = t.get(c);
      if (!l || l.type === "table" || o.lasting.exists.has(c)) continue;
      const h = t.createdAt(c);
      r.error([...i, a, c], `${T(c)} does not exist at this step: ${$l(t, c)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(e.mark ?? {})) {
    const l = t.get(a);
    if (!l || c === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && h?.deleted.has(l.row) && r.error([...i, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && h?.removed.has(l.column) && r.error([...i, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function pw(t, e, n) {
  const s = n.sink, o = new Ar(e);
  if (hw(o, e, s), Le(s, ["title"], e.title, B.sceneTitle, "The title"), Le(s, ["summary"], e.summary, B.summary, "The summary"), ao(s, e.steps.length, n.inDeck), s.errors.length > 0) return;
  const r = new sn(o.index, e.steps, Ml(o)), i = r.refs(s);
  e.steps.forEach((a, c) => {
    i.checkCommon(c, a), fw(o, a, c, r.state(c - 1), r.state(c), s);
  });
}
function Sl(t, e) {
  const n = t.lasting.tables.get(e.table)?.values;
  return n?.has(e.id) ? n.get(e.id) : void 0;
}
function Ys(t, e) {
  const n = t.lasting.tables.get(e.table);
  return e.row !== null && n?.deleted.has(e.row) === !0 || e.column !== null && n?.removed.has(e.column) === !0;
}
function or(t, e) {
  if (Ys(t, e)) return "removed";
  const n = t.objects.get(e.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = e.containers;
  return t.objects.get(s ?? "")?.mark ?? t.objects.get(o ?? "")?.mark ?? null;
}
function As(t) {
  return t === "removed" ? 1 : 0;
}
function mw(t, e, n, s, o, r) {
  if (!e) return 0;
  if (t) return 1;
  const i = lt(n === void 0 ? void 0 : s.byId.get(n), o);
  return r === "reduced" ? i > 0 ? 1 : 0 : Yt(i);
}
function gw(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = (m) => lt(m === void 0 ? void 0 : o.byId.get(m), i), h = e.objectFrames(n, i, o, r, (m) => l(wa(t, m, c.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = un(i, r);
  for (const m of t.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const U = a.lasting.exists.has(m.id), F = c.lasting.exists.has(m.id);
      (m.type === "row" ? u : d).set(m.id, mw(U, F, wa(t, m.id, c.lasting), o, i, r));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const b = Sl(c, m), g = c.moment.updates.get(m.id), w = [];
    let x = 1;
    if (g) {
      const U = l(`update:${m.id}`);
      if (g.previous) {
        const F = Fe(2 * U), G = Fe(2 * U - 1);
        x = G, r === "reduced" ? (F < 1 && w.push({ value: g.previous.value, place: 0, opacity: 1 - F, struck: 0 }), G > 0 && w.push({ value: g.previous.value, place: 1, opacity: G, struck: 1 })) : w.push({ value: g.previous.value, place: Yt(F), opacity: 1, struck: F });
      } else
        x = U;
    }
    const y = a.moment.updates.get(m.id);
    y?.previous && p > 0 && w.unshift({ value: y.previous.value, place: 1, opacity: p, struck: 1 });
    const k = h.get(m.id), M = Ys(a, m), O = Ys(c, m), S = or(a, m), A = or(c, m);
    let E = 1;
    if (M !== O) {
      const [U, F] = m.containers;
      E = l(c.lasting.changes.some((G) => G.kind === "delete" && G.target === U) ? `delete:${U ?? ""}` : `removeColumn:${F ?? ""}`);
    } else if (S !== A) {
      const U = h.get(m.id)?.mark, F = h.get(m.containers[0] ?? "")?.mark, G = h.get(m.containers[1] ?? "")?.mark;
      E = U && U.from !== U.to ? U.p : F && F.from !== F.to ? F.p : G && G.from !== G.to ? G.p : 1;
    }
    const R = Ge(M ? 1 : 0, O ? 1 : 0, M !== O ? E : 1);
    f.set(m.id, {
      id: m.id,
      value: b,
      valueIn: x,
      olds: w,
      struck: S === A ? As(A) : Ge(As(S), As(A), E),
      own: k?.mark ?? ut(null, null, 1),
      ownShare: 1 - R
    });
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: r === "full" && c.pulse.length > 0,
    step: n,
    t: i,
    motion: r,
    objects: h,
    rows: u,
    columns: d,
    cells: f
  };
}
function ka(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = r ? un(s, o) : 0, l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of t.index.objects.values()) {
    const f = i.lasting.exists.has(d.id);
    if (d.type === "row" ? l.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = i.moment.updates.get(d.id), m = i.objects.get(d.id)?.mark ?? null, b = Ys(i, d);
    u.set(d.id, {
      id: d.id,
      value: Sl(i, d),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, place: 1, opacity: c, struck: 1 }] : [],
      struck: As(or(i, d)),
      own: ut(m, m, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: l, columns: h, cells: u };
}
const an = { inset: 2, radius: 4, glyphScale: 0.7 }, bw = 6, _o = 4, xs = 8;
function ho(t, e) {
  return new gt(t, e, Nt, (n, s) => ({ element: Qt(n, s), dots: [] }));
}
function qs(t) {
  return t > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(t * 100)}%, var(--rv-text))` : null;
}
function uo(t, e) {
  return e ? `${t} rv-m-${e}` : t;
}
class $a {
  constructor(e, n, s) {
    this.env = s, this.root = z(e, "g", {}, n), this.text = z(e, "text", { class: "rv-table-value rv-mono", "dominant-baseline": "central" }, this.root), this.strike = z(e, "line", { class: "rv-strike" }, this.root);
  }
  env;
  root;
  text;
  strike;
  value = void 0;
  shown = "";
  width = 0;
  draw(e, n, s, o, r, i) {
    if (e === void 0 || r <= 0) {
      J(this.root, 0);
      return;
    }
    (!Object.is(e, this.value) || this.shown === "") && (this.value = e, this.shown = hn(e), this.text.textContent = this.shown, D(this.text, "class", e === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, bl(e))), D(this.text, "x", n), D(this.text, "y", s + 0.5), D(this.text, "text-anchor", o), D(this.text, "style", e === null || qs(i) === null ? null : `fill: ${qs(i) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    D(this.strike, "x1", a - 1), D(this.strike, "x2", a + this.width + 1), D(this.strike, "y1", s + 1), D(this.strike, "y2", s + 1), J(this.strike, this.width > 0 ? i : 0), J(this.root, r);
  }
}
class vw {
  constructor(e, n, s, o, r, i, a) {
    this.doc = e, this.id = o, this.rect = r, this.align = i, this.env = a, this.root = z(e, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Dt(e, this.ringRoot);
    const c = ze(r, -2), l = Ye(c.x, c.y, c.width, c.height, an.radius);
    this.outlines = [0, 1].map(() => ({ el: z(e, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = z(e, "g", {}, this.root), this.value = new $a(e, this.root, a), this.glyph = ho(e, this.root);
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
    return this.align === "right" ? this.rect.x + this.rect.width - X.padX : this.rect.x + X.padX;
  }
  sideX(e) {
    const n = e > 0 ? e + X.oldGap : 0;
    return this.align === "right" ? this.alignedX() - n : this.alignedX() + n;
  }
  draw(e, n) {
    const s = e && n ? e.visible * bt(e) : 0;
    if (J(this.root, s), J(this.ringRoot, s), !e || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", r = this.rect.y + this.rect.height / 2, i = this.alignedX();
    this.value.draw(n.value, i, r, o, n.valueIn, n.struck);
    const a = n.value === void 0 ? 0 : En(n.value, this.env.measure);
    for (; this.olds.length < n.olds.length; ) this.olds.push(new $a(this.doc, this.oldLayer, this.env));
    this.olds.forEach((l, h) => {
      const u = n.olds[h];
      if (!u) {
        l.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      l.draw(u.value, Ge(i, this.sideX(a), u.place), r, o, u.opacity, Math.max(u.struck, n.struck));
    }), Re(n.own).forEach(([l, h], u) => {
      const d = this.outlines[u];
      d && (d.mark !== l && (d.mark = l, D(d.el, "class", uo("rv-table-cellmark", l))), J(d.el, l === null ? 0 : h * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + an.inset, y: this.rect.y + this.rect.height - an.inset, scale: an.glyphScale }, 0), J(this.glyph.group, n.ownShare);
    const c = ze(this.rect, -2);
    this.rings.draw(e.pulses, (l) => ({ d: Ye(c.x - l, c.y - l, c.width + 2 * l, c.height + 2 * l, an.radius + l) }));
  }
}
class yw {
  constructor(e, n, s, o, r, i) {
    this.id = o, this.table = r, this.box = i, this.root = z(e, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Dt(e, this.ringRoot);
    const a = r.x + X.gutter / 2, c = r.y + i.y;
    this.bars = [0, 1].map(() => ({ el: z(e, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + X.row - 1 }, this.root), mark: void 0 })), this.glyph = ho(e, this.root);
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
    return { x: this.table.x, y: this.table.y + this.box.y, width: e, height: X.row };
  }
  draw(e, n) {
    const s = e ? e.visible * bt(e) : 0;
    if (J(this.root, s), J(this.ringRoot, s), !e || s <= 0) return;
    Re(e.mark).forEach(([r, i], a) => {
      const c = this.bars[a];
      c && (c.mark !== r && (c.mark = r, D(c.el, "class", uo("rv-table-bar", r))), J(c.el, r === null ? 0 : i));
    }), this.glyph.draw(e.mark, { x: this.table.x + X.gutter / 2, y: this.table.y + this.box.y + X.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(e.pulses, (r) => ({ d: Ye(o.x - r, o.y - r, o.width + 2 * r, o.height + 2 * r, 4 + r) }));
  }
}
class ww {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.table = r, this.box = i, this.root = z(e, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Dt(e, this.ringRoot);
    const c = r.y + X.title + X.barTop, l = r.x + i.x + 4, h = r.x + i.x + i.width - 4;
    this.bars = [0, 1].map(() => ({ el: z(e, "line", { class: "rv-table-bar", x1: l, x2: h, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = ho(e, this.root), this.labels = [0, 1].map(() => new ot(e, this.root, "rv-table-col", me.column, a.measure)), this.subs = [0, 1].map(() => new ot(e, this.root, "rv-table-sub rv-mono", me.sub, a.measure));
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
  glyphAt(e) {
    const n = e + X.markGap + X.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + me.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - X.padX : this.table.x + this.box.x + X.padX;
  }
  rect(e) {
    return { x: this.table.x + this.box.x, y: this.table.y + X.title, width: this.box.width, height: e - (this.table.y + X.title) };
  }
  draw(e, n) {
    const s = e ? e.visible * bt(e) : 0;
    if (J(this.root, s), J(this.ringRoot, s), !e || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", r = Qe(e.mark, "removed");
    Re(e.label).forEach(([a, c], l) => {
      const h = this.labels[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: me.column.line }), h.opacity(c), h.strike(r), h.fill(qs(r)), l === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), Re(e.sublabel).forEach(([a, c], l) => {
      const h = this.subs[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: me.sub.line }), h.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), Re(e.mark).forEach(([a, c], l) => {
      const h = this.bars[l];
      h && (h.mark !== a && (h.mark = a, D(h.el, "class", uo("rv-table-bar", a))), J(h.el, a === null ? 0 : c));
    }), this.glyph.draw(e.mark, { ...this.glyphAt(this.labelWidth), scale: X.markScale }, 0);
    const i = this.rect(n);
    this.rings.draw(e.pulses, (a) => ({ d: Ye(i.x - a, i.y - a, i.width + 2 * a, i.height + 2 * a, 4 + a) }));
  }
}
class xw {
  constructor(e, n, s, o, r) {
    this.id = s, this.box = o, this.back = z(e, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Dt(e, z(e, "g", {}, this.back)), this.fill = z(e, "path", { class: "rv-table-fill" }, this.back), this.titleBar = z(e, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = z(e, "line", { class: "rv-table-rule" }, this.back), this.headRule = z(e, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => z(e, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = z(e, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: z(e, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new ot(e, this.front, "rv-table-title", me.title, r.measure)), this.glyph = ho(e, this.front), this.badge = new In(e, this.front, r);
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
    return { x: this.box.x + X.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: X.title };
  }
  draw(e, n, s, o) {
    const r = e ? e.visible * bt(e) : 0;
    if (J(this.back, r), J(this.front, r), !e || r <= 0) return;
    const { x: i, y: a } = this.box, c = X.radius, l = Ye(i, a, n, s, c);
    D(this.fill, "d", l);
    const h = X.title;
    D(this.titleBar, "d", `M${$(i + c)} ${$(a)}H${$(i + n - c)}A${c} ${c} 0 0 1 ${$(i + n)} ${$(a + c)}V${$(a + h)}H${$(i)}V${$(a + c)}A${c} ${c} 0 0 1 ${$(i + c)} ${$(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      D(d, "x1", i), D(d, "x2", i + n), D(d, "y1", f), D(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (D(d, "x1", i + 1), D(d, "x2", i + n - 1), D(d, "y1", a + p.y), D(d, "y2", a + p.y), J(d, o[f + 1] ?? 0));
    }), Re(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, D(m.el, "class", uo("rv-outline", d))), D(m.el, "d", l), J(m.el, f));
    });
    const u = Qe(e.mark, "removed");
    Re(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: i + X.titlePadX, y: a + (h - me.title.line) / 2, anchor: "start", width: 1e5, line: me.title.line }), m.opacity(f), m.strike(u), m.fill(qs(u)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(e.mark, { x: i + X.titlePadX + this.titleWidth + X.markGap + X.markSize / 2, y: a + h / 2, scale: X.markScale }, 0), this.badge.draw(e.badge, { x: i + n - X.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(e.pulses, (d) => ({ d: Ye(i - d, a - d, n + 2 * d, s + 2 * d, c + d) }));
  }
}
function Ma(t, e, n) {
  let s = X.gutter;
  for (const i of t.columns) s += i.width * n(i.global);
  s += X.right;
  const o = t.rows.map((i) => e(i.global)), r = t.rowsTop + o.reduce((i, a) => i + a * X.row, 0) + X.bottom;
  return { width: Math.max(t.titleNeed, s), height: r, shares: o };
}
class kw {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.sizes = new Vy(e.model, e.states.map((r) => r.lasting), n.measure), this.layout = this.sizes.layout(ba(n.aspect)), this.element = z(s, "g", { class: "rv-scene rv-table-scene" });
    const o = z(s, "defs", {}, this.element);
    this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    for (const [r, i] of this.layout.tables) {
      if (!this.model.tables.get(r)) continue;
      const c = new xw(s, this.content, r, i, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, h = z(s, "clipPath", { id: l }, o), u = z(s, "path", {}, h), d = z(s, "g", { "clip-path": `url(#${l})` }, this.content), f = z(s, "g", {}, d), p = z(s, "g", {}, d), m = z(s, "g", {}, d), b = z(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const g = [];
      for (const w of i.rows)
        for (const x of i.columns)
          g.push(new vw(s, f, b, `${w.global}.${x.id}`, { x: i.x + x.x, y: i.y + w.y, width: x.width, height: X.row }, x.align, n));
      this.parts.set(r, {
        box: i,
        frame: c,
        clip: u,
        columns: i.columns.map((w) => new ww(s, m, b, w.global, i, w, n)),
        rows: i.rows.map((w) => new yw(s, p, b, w.global, i, w)),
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
  fits(e) {
    return this.sizes.choose(ba(e)).key === this.layout.key;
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
    const o = s.box, r = n.column === null ? void 0 : o.columns.find((a) => a.id === n.column), i = n.row === null ? void 0 : o.rows.find((a) => a.id === n.row);
    switch (n.type) {
      case "table":
        return this.fullRect(o);
      case "column":
        return r ? { x: o.x + r.x, y: o.y + X.title, width: r.width, height: o.height - X.title } : void 0;
      case "row":
        return i ? { x: o.x, y: o.y + i.y, width: o.width, height: X.row } : void 0;
      case "cell":
        return r && i ? { x: o.x + r.x, y: o.y + i.y, width: r.width, height: X.row } : void 0;
    }
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = e.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: ze(mt(s), bw), scale: 1 };
  }
  extentAt(e, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return Ma(e, s, s);
  }
  titleWidthOf(e, n) {
    const s = n.objects.get(e)?.label ?? this.model.get(e)?.label ?? "";
    return this.env.measure.width(s, me.title);
  }
  columnLabelRect(e, n, s, o) {
    const r = s.objects.get(e.id), i = o ? r?.sublabel ?? null : r?.label ?? null;
    if (i === null) return null;
    const a = this.env.measure.width(i, o ? me.sub : me.column);
    return { x: e.box.align === "right" ? e.textX() - a : e.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? me.sub.line : me.column.line };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const r = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + X.titlePadX - _o, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(e, r)) + 2 * _o, height: X.title - 8 };
    if (s.type === "column") {
      const i = o.columns.find((c) => c.id === e), a = i ? this.columnLabelRect(i, o.box, r, !1) : null;
      return a ? ze(a, _o) : this.partRect(e);
    }
    if (s.type === "row") {
      const i = o.box.rows.find((a) => a.global === e);
      return i ? { x: o.box.x, y: o.box.y + i.y, width: this.extentAt(o.box, r).width, height: X.row } : void 0;
    }
    return this.partRect(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), o = [], r = [], i = (c, l) => o.push({ x: c - xs, y: l - xs, width: 2 * xs, height: 2 * xs });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const h = l.box, u = this.extentAt(h, s), d = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (o.push({ x: h.x + X.titlePadX - 2, y: h.y + 6, width: f + 4, height: X.title - 12 }), d?.mark && i(h.x + X.titlePadX + f + X.markGap + X.markSize / 2, h.y + X.title / 2), d?.badge) {
        const x = St(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - X.badgeInset + 8 - x, y: h.y + X.title / 2 - 10, width: x, height: 20 });
      }
      const p = h.x, m = h.y, b = p + u.width, g = m + u.height;
      r.push([
        { x: p, y: m },
        { x: b, y: m },
        { x: b, y: g },
        { x: p, y: g },
        { x: p, y: m }
      ]);
      const w = [m + X.title, m + h.rowsTop, ...h.rows.filter((x) => s.lasting.exists.has(x.global)).map((x) => m + x.y + X.row)];
      for (const x of w) x < g && r.push([{ x: p, y: x }, { x: b, y: x }]);
      for (const x of h.columns) s.lasting.exists.has(x.global) && r.push([{ x: p + x.x + x.width, y: m + X.title }, { x: p + x.x + x.width, y: g }]);
      for (const x of l.columns) {
        if (!s.drawn.has(x.id)) continue;
        for (const k of [!1, !0]) {
          const M = this.columnLabelRect(x, h, s, k);
          M && o.push(ze(M, 2));
        }
        const y = this.columnLabelRect(x, h, s, !1);
        if (s.objects.get(x.id)?.mark) {
          const k = x.glyphAt(y?.width ?? 0);
          i(k.x, k.y);
        }
      }
      for (const x of l.rows)
        s.drawn.has(x.id) && s.objects.get(x.id)?.mark && i(h.x + X.gutter / 2, h.y + x.box.y + X.row / 2);
      for (const x of l.cells) {
        if (!s.drawn.has(x.id)) continue;
        const y = s.lasting.tables.get(c)?.values, k = y?.has(x.id) ? y.get(x.id) : void 0, M = k === void 0 ? 0 : En(k, this.env.measure), O = s.moment.updates.get(x.id), S = O?.previous ? En(O.previous.value, this.env.measure) : 0, A = M + (S > 0 ? S + (M > 0 ? X.oldGap : 0) : 0);
        if (A > 0) {
          const E = x.align === "right" ? x.alignedX() - A : x.alignedX();
          o.push({ x: E - 2, y: x.rect.y + x.rect.height / 2 - me.value.line / 2, width: A + 4, height: me.value.line });
        }
        s.objects.get(x.id)?.mark && i(x.rect.x + an.inset, x.rect.y + x.rect.height - an.inset);
      }
    }
    const a = { rects: o, lines: r };
    return this.obstacleCache.set(e, a), a;
  }
  draw(e, n) {
    for (const [s, o] of this.parts) {
      const r = o.box, i = Ma(r, (c) => e.rows.get(c) ?? 0, (c) => e.columns.get(c) ?? 0);
      o.frame.draw(e.objects.get(s), i.width, i.height, i.shares), D(o.clip, "d", Ye(r.x, r.y, i.width, i.height, X.radius));
      const a = r.y + i.height - X.bottom;
      for (const c of o.columns) c.draw(e.objects.get(c.id), a);
      for (const c of o.rows) c.draw(e.objects.get(c.id), i.width);
      for (const c of o.cells) c.draw(e.objects.get(c.id), e.cells.get(c.id));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class $w {
  constructor(e) {
    this.scene = e, this.model = new Ar(e), this.machine = new sn(this.model.index, e.steps, Ml(this.model));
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
    return e < 0 ? ka(this.model, this.machine, -1, 0, o, !1) : gw(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return ka(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new kw(this, e);
  }
}
function mn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Mw(t) {
  return mn({ ...t, align: t.align ?? "left" });
}
function Sw(t) {
  return mn({ ...t, align: t.align ?? "left" });
}
function _w(t) {
  const { columns: e, rows: n, ...s } = t;
  return { ...mn({ ...s }), columns: e.map(Mw), rows: n.map((o) => mn({ ...o, cells: { ...o.cells } })) };
}
function Ew(t) {
  const { addColumn: e, insert: n, cells: s, ...o } = t, r = mn({ ...o });
  return n && (r.insert = mn({ ...n, cells: { ...n.cells } })), s && (r.cells = { ...s }), e && (r.addColumn = Sw(e)), r;
}
function zw(t) {
  const { apply: e, ...n } = t, s = mn({ ...n });
  return e && (s.apply = e.map(Ew)), s;
}
function Ow(t) {
  const e = {
    version: 1,
    template: "table",
    title: t.title,
    tables: t.tables.map(_w),
    steps: t.steps.map(zw)
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Tw = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(me.title.size)}px; font-weight: ${String(me.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(me.column.size)}px; font-weight: ${String(me.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(me.sub.size)}px; font-weight: ${String(me.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(me.value.size)}px; font-weight: ${String(me.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Aw = io({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: cw,
  css: Tw,
  normalise: Ow,
  check: (t, e, n) => {
    pw(t, e, n);
  },
  size: (t) => Yy(t),
  engine: (t) => new $w(t)
}), Pw = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Vb,
  pipeline: Cy,
  sequence: Hv,
  table: Aw
}, Symbol.toStringTag, { value: "Module" })), Js = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Sa(t) {
  const e = Js.indexOf(t);
  return e < 0 ? Js.length : e;
}
const rs = new Map(
  Object.values(Pw).sort((t, e) => Sa(t.name) - Sa(e.name) || (t.name < e.name ? -1 : t.name > e.name ? 1 : 0)).map((t) => [t.name, t])
), wn = "http://www.w3.org/2000/svg";
class Rw {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = ir();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Me.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: ut(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, o) {
    if (e < 0) return this.base([]);
    const r = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = un(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = lt(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = un(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new Iw(this.scene, e);
  }
}
const xn = { x: 0, y: 0, width: 420, height: 160 };
class Iw {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(wn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(wn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(wn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(wn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(xn.width)), o.setAttribute("height", String(xn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(wn, "text");
    r.setAttribute("x", String(xn.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(wn, "text");
    i.setAttribute("x", String(xn.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...xn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...xn }], lines: [] };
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
const Cw = { drawn: rs, named: Js };
function _l(t) {
  return Nm(t, Cw);
}
function jw(t) {
  const e = rs.get(t.template);
  return e ? e.engine(t) : new Rw(t);
}
function El(t) {
  return new Zm(t, jw);
}
function zl(t) {
  const e = _l(t);
  if (!e.ok) throw new Aa(e.issues, e.warnings);
  return El(e.value);
}
function n0(t) {
  const e = zl(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const Lw = `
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
  font-family: ${Go};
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
.rv-root text { font-family: ${Go}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Nc}; }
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
function Nw(t) {
  return Lw.replace(/PREFIX/g, t);
}
const Ol = {
  maxScale: ae.maxScale,
  pad: ae.pad
};
function Tl(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Eo(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = Ol.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Zw(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = Tl(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, h = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: h - (c - o.y) / r, zoom: r };
}
function Vn(t, e) {
  const n = Tl(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function zo(t, e, n, s) {
  const o = Vn(t, e);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Ae = {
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
class Dw {
  constructor(e, n, s) {
    this.doc = e, this.measure = s, this.root = z(e, "g", { class: "rv-hud" }, n), this.noteLayer = z(e, "g", {}, this.root), this.titleLayer = z(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const s = /* @__PURE__ */ new Set(), o = Kc(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = z(this.doc, "g", {}, this.titleLayer), c = z(this.doc, "rect", { class: "rv-title-rule", x: Pe.titleX, y: Pe.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new ot(this.doc, a, "rv-title-text", C.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: Pe.titleX + 13, y: Pe.titleY, anchor: "start", width: o, line: C.title.line }), D(i.rule, "height", Math.max(1, i.text.lineCount()) * C.title.line - 4), J(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = Pe.noteMax) {
    const s = qe(e, C.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, C.callout));
    return { width: Math.ceil(o) + 2 * Pe.notePadX, height: s.length * C.callout.line + 2 * Pe.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = Ae.bigShare * r.width * r.height, c = i.filter((h) => h.width * h.height <= a);
    let l = null;
    return [Pe.noteMax, ...Ae.narrower.filter((h) => h < Pe.noteMax)].forEach((h, u) => {
      if (l && l.score < Ae.cover) return;
      const d = this.placeWrapped(e, h, n, s, o, r, c), f = d.score + u * Ae.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Pe.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, h = c.height, u = s.x + s.width / 2, d = s.y + s.height / 2, f = (M) => Math.max(i.x, Math.min(i.x + i.width - l, M)), p = (M) => Math.max(i.y, Math.min(i.y + i.height - h, M)), m = [];
    for (const M of Ae.rings) {
      const O = Pe.noteGap + M;
      for (const S of Ae.angles) {
        const A = Math.cos(S * Math.PI / 180), E = -Math.sin(S * Math.PI / 180), R = Math.min(
          Math.abs(A) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(A) : 1 / 0,
          Math.abs(E) > 1e-6 ? (s.height / 2 + O + h / 2) / Math.abs(E) : 1 / 0
        );
        m.push([f(u + A * R - l / 2), p(d + E * R - h / 2)]);
      }
    }
    const b = Math.min(Ae.grid, Math.max(Ae.gridMin, Math.round(Math.min(i.width, i.height) / Ae.gridCells)));
    for (let M = i.y; M <= i.y + i.height - h; M += b)
      for (let O = i.x; O <= i.x + i.width - l; O += b) m.push([O, M]);
    const g = (M) => vn(M, s) >= 0.5 * Math.min(M.width * M.height, s.width * s.height), w = o.rects.filter((M) => !g(M)), x = [];
    for (const M of o.lines)
      for (let O = 0; O + 1 < M.length; O++) {
        const S = M[O], A = M[O + 1];
        x.push([S.x, S.y, A.x, A.y]);
      }
    let y = m[0] ?? [u, d], k = 1 / 0;
    return m.forEach(([M, O], S) => {
      const A = { x: M, y: O, width: l, height: h }, E = Math.max(M, Math.min(u, M + l)), R = Math.max(O, Math.min(d, O + h)), U = Math.max(s.x, Math.min(E, s.x + s.width)), F = Math.max(s.y, Math.min(R, s.y + s.height));
      let G = S * Ae.order + Math.hypot(E - U, R - F) * Ae.length;
      vn(A, s) > 0 && (G += Ae.forbid);
      for (const K of a) (vn(A, K) > 0 || vn(K, s) === 0 && Ln(E, R, U, F, K)) && (G += Ae.forbid);
      for (const K of r) {
        if (G >= k) return;
        vn(A, K.bubble) > 0 && (G += Ae.forbid), Ln(E, R, U, F, K.bubble) && (G += Ae.forbid);
        const [ne, Y, te, ue] = K.leader;
        Ln(ne, Y, te, ue, A) && (G += Ae.forbid);
      }
      let he = 0, q = 0;
      for (const K of w) {
        if (G >= k) return;
        const ne = vn(A, K);
        ne > 0 && (he += ne, q++), Ln(E, R, U, F, K) && (G += Ae.leaderText);
      }
      he > 0 && (G += Ae.cover + q * Ae.object + he * Ae.area);
      for (const [K, ne, Y, te] of x) {
        if (G >= k) return;
        Ln(K, ne, Y, te, A) && (G += Ae.line);
      }
      G < k && (k = G, y = [M, O]);
    }), { score: k, placement: { dx: y[0] - u, dy: y[1] - d, width: l, height: h, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, o = e.y + e.height / 2, r = s + n.dx, i = o + n.dy, a = Math.max(r, Math.min(s, r + n.width)), c = Math.max(i, Math.min(o, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), h = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, h];
  }
  drawNote(e, n, s) {
    let o = this.notes.get(e.key);
    if (!o) {
      const f = z(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [w, x] of this.notes) _a(w, e.key) > 0 && (p === null || _a(w, this.keyOf(p)) < 0) && (p = x.root);
      this.noteLayer.insertBefore(f, p);
      const m = z(this.doc, "line", { class: "rv-note-leader" }, f), b = z(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), g = z(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: g, leader: m, dot: b, text: new ot(this.doc, f, "rv-note-text", C.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    D(o.box, "x", a), D(o.box, "y", c), D(o.box, "width", s.width), D(o.box, "height", s.height), o.text.set(e.text, { x: a + Pe.notePadX, y: c + Pe.notePadY, anchor: "start", width: s.wrap + 1, line: C.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), h = Math.max(c, Math.min(i, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return D(o.leader, "x1", l), D(o.leader, "y1", h), D(o.leader, "x2", u), D(o.leader, "y2", d), D(o.dot, "cx", u), D(o.dot, "cy", d), J(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function _a(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
function Al(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Cg(t),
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
const Fw = ["light", "dark", "auto"], Ww = ["full", "reduced", "auto"], Ea = ["step", "error", "select", "interact"], za = Pa([]);
let Gw = 0;
const Hw = 16 / 9;
class Cr {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? zl(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = Oa(o.theme ?? "auto"), this.motionSetting = Ta(o.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Gw)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Nw(this.prefix), ...[...rs.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(Dc, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = z(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Dw(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = za;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Hw;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), o = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    D(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(e.index, { view: o, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : za, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = Oa(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = Ta(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !Ea.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${Ea.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, Dl(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = os(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Ol.pad };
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
    const o = e >= 0 ? this.program.at(e).step : -1, r = n.engine.frame(o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, h = l ? lt(c, this.t) : 1, u = [...r.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [g, w] of this.views)
      g !== n.index && g !== f?.index && D(w.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const g = this.views.get(f.index);
      if (g) {
        const w = this.program.at(e - 1).step, x = f.engine.leaving(w, this.t, this.motion), y = this.viewport(f), k = Eo(g.view.bounds(x.common.camera.to, { step: w, frame: x }), y);
        this.place(g, k, 1, y), D(g.view.element, "visibility", null), J(g.view.element, 1 - h), g.view.draw(x, { zoom: k.zoom, fromZoom: k.zoom, toZoom: k.zoom, p: 1 }), u.push(...x.common.titles.map((M) => ({ ...M, opacity: M.opacity * (1 - h) })));
        for (const M of x.common.callouts) d.push({ frame: { ...M, opacity: M.opacity * (1 - h) }, placed: g, at: { step: w, frame: x }, camera: k, target: k, viewport: y });
      }
    }
    const p = r.common.camera.p, m = this.running && !l && r.common.camera.fade >= 1 && p > 0 && p < 1, b = m ? a.from : a.view;
    this.place(s, b, r.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), D(s.view.element, "visibility", null), J(s.view.element, h), s.view.draw(r, { zoom: b.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, r.common.camera.fade, i), this.hud.drawTitles(u, this.width);
    for (const g of r.common.callouts) {
      const w = g.step === o ? a.to : a.from;
      d.push({ frame: g, placed: s, at: { step: o, frame: r }, camera: a.view, target: w, viewport: i });
    }
    return this.drawNotes(d), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = Eo(e.bounds(r.from, { step: s - 1, frame: n }), o), a = Eo(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: Zw(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = Vn(n, o);
    D(e.view.world, "transform", ct(r.x, r.y, r.scale)), J(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const o = Vn(e.from, e.viewport), r = Vn(e.view, e.viewport), i = r.scale / o.scale, a = r.x - i * o.x, c = r.y - i * o.y;
      n = `translate(${$(a)}px, ${$(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = ct(-a / i, -c / i, 1 / i);
    }
    D(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = Vn(n, o), a = z(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: ct(i.x, i.y, i.scale) });
    J(a, 1 - s), a.appendChild(r), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, o) {
    const r = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const h = e.view, u = { step: n, frame: null }, d = (w) => {
      const x = zo(s, o, w.x, w.y);
      return { x: x.x, y: x.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((w) => w.map((x) => zo(s, o, x.x, x.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Pe.titleMax + 40), height: Pe.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, b = [], g = (c?.focus ?? []).flatMap((w) => {
      const x = h.anchor(w, u);
      return x ? [d(x)] : [];
    });
    return l.forEach((w, x) => {
      const y = h.anchor(w.at, u);
      if (!y) return;
      const k = d(y), M = this.hud.place(w.text, k, p, b, m, g);
      b.push({ bubble: { x: k.x + k.width / 2 + M.dx, y: k.y + k.height / 2 + M.dy, width: M.width, height: M.height }, leader: this.hud.leader(k, M) }), a.set(`callout:${String(n)}:${String(x)}`, M);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = zo(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Oa(t) {
  if (!Fw.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function Ta(t) {
  if (!Ww.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Uw(t, e, n, s) {
  if (!(t instanceof Cr)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function Bw(t, e, n, s = {}) {
  return new Cr(t, e, n, s, El(n));
}
function Vw(t, e, n, s = {}) {
  return new Cr(t, e, n, s);
}
function s0(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Vw(Al(t.ownerDocument), t, e, n);
}
const Xw = 900;
function Oo(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function To() {
  return [...rs.keys()];
}
function Yw(t) {
  const e = [];
  if (!Oo(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${ge(To())}.` });
  else if (!rs.has(n)) {
    const s = Js.includes(n), o = s ? void 0 : Ke(n, To());
    e.push({
      path: "template",
      message: s ? `The template ${T(n)} is not drawn by this build of the library.` : `Unknown template ${T(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${ge(To())}.`
    });
  }
  if (!Oo(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    Kw.has(s) || e.push({ path: Xt([s]), message: `A visual has no field ${T(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(s)} into "data" if it belongs to the scene, or remove it.` });
  return Oo(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function qw(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Jw = /* @__PURE__ */ new Set(["template", "steps"]), Kw = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Qw(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return Jw.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Ao(t) {
  return t.map((e) => ({ ...e, path: Qw(e.path) }));
}
function e0(t) {
  const e = Yw(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = _l(qw(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Ao(n.warnings) } : { ok: !1, issues: Ao(n.issues), warnings: Ao(n.warnings) };
}
function t0(t, e, n, s) {
  const o = e0(n);
  if (!o.ok) throw new Aa(o.issues, o.warnings);
  const r = s.theme, i = Bw(t, e, o.value, { theme: r, step: -1 }), a = s.fullLength === !0 ? null : Xw;
  return {
    viz: i,
    goTo(c, l) {
      Uw(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function o0(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return t0(Al(t.ownerDocument), t, e, n);
}
export {
  Aa as VizValidationError,
  s0 as createViz,
  n0 as listSteps,
  o0 as mount,
  _l as validateScene,
  e0 as validateVisual
};
