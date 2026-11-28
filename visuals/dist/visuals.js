const Bl = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Kt(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Bl.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class lr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(Dr([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(Dr([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new lr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function Dr(t, e, n) {
  const s = { path: Kt(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class La extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function Vl(t, e) {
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
function Ie(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function He(t, e, n) {
  return t + (e - t) * n;
}
function ut(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Xl = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Yl = ["insert", "update", "delete", "addColumn", "removeColumn"], Me = {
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
function hr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Xl) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of Yl) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Jl = hr();
function Na(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? Jl, r = t.some((y) => y.timing.at === "lead") ? Me.lead : 0, i = t.some((y) => y.kind === "appear") ? r + Me.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, h = i, u = !0;
  for (const y of t) {
    const x = y.timing;
    switch (x.at) {
      case "lead":
        a.set(y.id, { seed: y, start: 0, duration: Me.lead });
        break;
      case "t0":
        a.set(y.id, { seed: y, start: r, duration: x.duration });
        break;
      case "t1":
        a.set(y.id, { seed: y, start: i, duration: x.duration });
        break;
      case "mover":
        a.set(y.id, { seed: y, start: i, duration: x.segments.reduce((M, O) => M + O.duration, 0) });
        break;
      case "message":
        a.set(y.id, { seed: y, start: c, duration: x.duration }), c += x.duration;
        break;
      case "packet":
        !u && !x.withPrevious && (l = h), u = !1, a.set(y.id, { seed: y, start: l, duration: x.duration }), h = Math.max(h, l + x.duration);
        break;
    }
  }
  for (const [y, x] of n) {
    const M = a.get(y);
    M && (M.start = x);
  }
  const d = /* @__PURE__ */ new Map(), f = (y, x) => {
    y !== null && d.set(y, Math.min(d.get(y) ?? 1 / 0, x));
  };
  for (const y of a.values()) {
    const x = y.seed.timing;
    if ((x.at === "packet" || x.at === "message") && f(x.arrives ?? null, y.start + y.duration), x.at === "mover") {
      let M = y.start;
      for (const O of x.segments) {
        M += O.duration;
        for (const _ of O.arrives) f(_, M);
      }
      f(x.self, y.start + y.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const y of a.values()) {
    const x = y.seed.waitFor;
    if (x === void 0) continue;
    const M = d.get(x);
    M !== void 0 && (p.add(y.seed.id), y.duration = Me.wait, n.has(y.seed.id) || (y.start = M));
  }
  if (s === "reduced")
    for (const y of a.values())
      !n.has(y.seed.id) && (y.seed.timing.at === "message" || p.has(y.seed.id)) && (y.start = r), y.duration = Me.reduced;
  const m = (y) => o.get(y.kind) ?? 1e3, b = [...a.values()].sort((y, x) => y.start - x.start || m(y.seed) - m(x.seed) || y.seed.stepOrder - x.seed.stepOrder || y.seed.sceneOrder - x.seed.sceneOrder || ql(y.seed.id, x.seed.id)).map((y) => ({ id: y.seed.id, kind: y.seed.kind, targets: [...y.seed.targets], start: y.start, duration: y.duration }));
  let g = 0, w = 1 / 0, k = -1 / 0;
  for (const y of b)
    g = Math.max(g, y.start + y.duration), a.get(y.id)?.seed.timing.at === "packet" && (w = Math.min(w, y.start), k = Math.max(k, y.start + y.duration));
  return {
    motion: s,
    actions: b,
    byId: new Map(b.map((y) => [y.id, y])),
    runEnd: g,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: k }
  };
}
function ql(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function Qe(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Ie((e - t.start) / t.duration) : 1;
}
function Kl(t, e, n) {
  const s = t.runEnd, o = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < o ? (n - e.start) / e.duration : null;
  const { p0: r, p1: i } = t.packetSpan, a = s + Me.pause;
  if (n < a) return null;
  const c = i - r + Me.pause, l = Math.floor((n - a) / c), h = n - (a + l * c), u = e.start - r;
  return h >= u && h < u + e.duration ? (h - u) / e.duration : null;
}
function Ql(t) {
  return t === "reduced" ? Me.reduced : Me.leave;
}
function dn(t, e) {
  return 1 - Ie(t / (e === "reduced" ? Me.reduced : Me.leave));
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
}, Ke = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Lo(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function Fr(t, e = "|") {
  return t.map((n) => Ha(n)).join(e);
}
function No(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class eh {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function ur(t) {
  return new eh(t);
}
function th(t) {
  return t == null;
}
function dr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function nh(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function sn(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Za(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function Nt(t) {
  return Za(t._zod.def) ?? t._zod.def.shape;
}
function Da(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return sn(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Fa(t, e, n) {
  e in t ? sn(t, e, n) : t[e] = n;
}
function fn(t, e, n, s) {
  const o = Nt(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? Da(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : Fa(t, r, s ? s(i.value, r) : i.value));
  }
}
function sh(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? Da(t, n, () => e[n]) : Fa(t, n, s.value));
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
function oh(t) {
  return JSON.stringify(t);
}
function rh(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Wa = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Is(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const ih = /* @__PURE__ */ ur(() => {
  if ($t.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function zn(t) {
  if (Is(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Is(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Ga(t) {
  return zn(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const ah = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function On(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function on(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function ne(t) {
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
function Ha(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function ch(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const Ua = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, lh = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function hh(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return fn(r, t, so(t, e)), on(t, dt(n, { shape: r, checks: [] }));
}
function so(t, e) {
  const n = Nt(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function uh(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(so(t, e)), i = {};
  return fn(i, t, Reflect.ownKeys(Nt(t)).filter((a) => !r.has(a))), on(t, dt(n, { shape: i, checks: [] }));
}
function dh(t, e) {
  if (!zn(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = Nt(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return on(t, dt(t._zod.def, { shape: Ba(t, e) }));
}
function Ba(t, e) {
  const n = {};
  return fn(n, t, Reflect.ownKeys(Nt(t))), sh(n, e), n;
}
function fh(t, e) {
  if (!zn(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return on(t, dt(t._zod.def, { shape: Ba(t, e) }));
}
function ph(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  fn(n, t, Reflect.ownKeys(Nt(t))), fn(n, e, Reflect.ownKeys(Nt(e)));
  const s = dt(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return on(t, s);
}
function Wr(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(so(e, n)) : void 0, c = {};
  return fn(c, e, Reflect.ownKeys(Nt(e)), t && ((l, h) => a && !a.has(h) ? l : new t({ type: "optional", innerType: l }))), on(e, dt(e._zod.def, { shape: c, checks: [] }));
}
function mh(t, e, n) {
  const s = n ? new Set(so(e, n)) : void 0, o = {};
  return fn(o, e, Reflect.ownKeys(Nt(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), on(e, dt(e._zod.def, { shape: o }));
}
function It(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function gh(t, e = 0) {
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
function Ln(t) {
  return typeof t == "string" ? t : t?.message;
}
function Gr(t) {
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
function Zo(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function Qt(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : Ln(t.inst?._zod.def?.error?.(t)) ?? Ln(r?.(t)) ?? Ln(e?.error?.(t)) ?? Ln(n.customError?.(t)) ?? Ln(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const bh = /[\uD800-\uDBFF]/;
function fr(t) {
  const e = t.length;
  if (!bh.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function pr(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function vh(t) {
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
function Qn(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function yh(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : wh(t, n, s.value);
  }
}
function en(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Va(t, e, n) {
  return en(t, e, n, !1);
}
function Xa(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return en(this, n, s(this));
      },
      set(o) {
        en(this, n, o);
      }
    });
  }
  return e;
}
function wh(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : en(this, e, n.bind(this));
    },
    set(s) {
      en(this, e, s);
    }
  });
}
function xh(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let vo, Ht = !1;
const kh = {
  configurable: !0,
  get() {
    Ht = !0;
  }
};
function ye(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && vo !== t._zod) {
    vo = void 0;
    return;
  }
  vo = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, kh);
      const o = Ht;
      Ht = !1;
      try {
        const r = n(this);
        return Ht ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r }), Ht = Ht || o, r;
      } catch (r) {
        throw delete this[e], Ht = Ht || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function $h(t, e, n, s) {
  const o = xh(t, e);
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
const Mh = "~constantCatch";
function Sh(t) {
  const e = () => t;
  return e[Mh] = !0, e;
}
var Hr;
const yo = { value: void 0, enumerable: !1 };
let Ur = "captureStackTrace" in Error ? Error : null;
function _h(t) {
  const e = Ur;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return Ur = null, new t();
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
      yo.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", yo);
      } finally {
        yo.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), b = d._zod.constr.prototype;
      let g = m;
      for (; g && g !== b; )
        g = Object.getPrototypeOf(g);
      const w = g ?? m;
      a.has(w) || (a.add(w), yh(w, i));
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
    const f = s?.Parent ? _h(h) : this;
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
class un extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Ya extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Hr = globalThis).__zod_globalConfig ?? (Hr.__zod_globalConfig = {});
const $t = globalThis.__zod_globalConfig;
function Rt(t) {
  return t && Object.assign($t, t), $t;
}
function Eh() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, No, 2)), t.message;
}
function zh(t) {
  this._zod.message = t;
}
const Oh = {
  get: Eh,
  set: zh,
  enumerable: !0,
  configurable: !0
}, wo = { value: void 0, enumerable: !1 }, Br = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Th = (t, e) => {
  t.name = "$ZodError", wo.value = e, Object.defineProperty(t, "issues", wo), wo.value = void 0, Object.defineProperty(t, "message", Oh);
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
}, Ah = I("$ZodError", Th);
function Rh(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function Ph(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? Rh(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function Ih(t, e = (n) => n.message) {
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
function oo(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const mr = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new un();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Qt(l, i, Rt())));
      throw Wa(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, gr = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Qt(l, i, Rt())));
      throw Wa(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, br = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new un();
  return r.issues.length ? Ja(t, r.issues, o) : { success: !0, data: r.value };
};
function Ja(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => Qt(o, n, Rt()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const vr = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? Ja(t, r.issues, o) : { success: !0, data: r.value };
}, Ch = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), jh = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Lh = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== Ch)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Nh(t, e, n);
});
function Nh(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[jh] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new un();
  return r.issues.length === 0;
}
const Zh = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Dh = (t) => {
  const e = mr(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, oo(n, i));
  };
  return n;
}, Fh = (t) => {
  const e = mr(t), n = (s, o, r, i) => e(s, o, r, oo(n, i));
  return n;
}, Wh = (t) => {
  const e = gr(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, oo(n, i));
  };
  return n;
}, Gh = (t) => {
  const e = gr(t), n = async (s, o, r, i) => await e(s, o, r, oo(n, i));
  return n;
}, Hh = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return br(t)(e, n, o);
}, Uh = (t) => (e, n, s) => br(t)(e, n, s), Bh = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return vr(t)(e, n, o);
}, Vh = (t) => async (e, n, s) => vr(t)(e, n, s), Xh = /^[cC][0-9a-z]{6,}$/, Yh = /^[0-9a-z]+$/, Jh = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, qh = /^[0-9a-vA-V]{20}$/, Kh = /^[A-Za-z0-9]{27}$/, Qh = /^[a-zA-Z0-9_-]{21}$/;
function eu(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const tu = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, nu = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Vr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, su = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, ou = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function ru() {
  return new RegExp(ou, "u");
}
const iu = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, au = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, cu = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, lu = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, hu = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, uu = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, du = /^https?$/, fu = /^\+[1-9]\d{6,14}$/, qa = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function pu(t) {
  return new RegExp(`^${t}$`);
}
const mu = /* @__PURE__ */ pu(qa);
function Do(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function gu(t) {
  return new RegExp(`^${Do(t)}$`);
}
function bu(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Do({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Do({ precision: t.precision })}` : n;
  return new RegExp(`^${qa}T(?:${s})$`);
}
const vu = /^[\s\S]{0,}$/, yu = /^-?\d+$/, yr = /^-?\d+(?:\.\d+)?$/, wu = /^(?:true|false)$/i, xu = /^null$/i, ku = /^[^A-Z]*$/, $u = /^[^a-z]*$/, ht = /* @__PURE__ */ I("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), wr = (t) => {
  const e = t.value;
  return !th(e) && e.length !== void 0;
}, Cs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Ka = /* @__PURE__ */ I("$ZodCheckLessThan", (t, e) => {
  ht.init(t, e);
  const n = Cs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: Cs[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Qa = /* @__PURE__ */ I("$ZodCheckGreaterThan", (t, e) => {
  ht.init(t, e);
  const n = Cs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: Cs[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Mu = /* @__PURE__ */ I("$ZodCheckMultipleOf", (t, e) => {
  ht.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : nh(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Su = /* @__PURE__ */ I("$ZodCheckNumberFormat", (t, e) => {
  ht.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = Ua[e.format];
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
}), _u = /* @__PURE__ */ I("$ZodCheckMaxLength", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = wr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? fr(o) : r) <= e.maximum)
      return;
    const a = pr(o);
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
}), Eu = /* @__PURE__ */ I("$ZodCheckMinLength", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = wr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? fr(o) : r) >= e.minimum)
      return;
    const a = pr(o);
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
}), zu = /* @__PURE__ */ I("$ZodCheckLengthEquals", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = wr), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? fr(o) : r;
    if (i === e.length)
      return;
    const a = pr(o), c = i > e.length;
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
}), ro = /* @__PURE__ */ I("$ZodCheckStringFormat", (t, e) => {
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
}), Ou = /* @__PURE__ */ I("$ZodCheckRegex", (t, e) => {
  ro.init(t, e), t._zod.check = (n) => {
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
}), Tu = /* @__PURE__ */ I("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = ku), ro.init(t, e);
}), Au = /* @__PURE__ */ I("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = $u), ro.init(t, e);
}), Ru = /* @__PURE__ */ I("$ZodCheckIncludes", (t, e) => {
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
}), Pu = /* @__PURE__ */ I("$ZodCheckStartsWith", (t, e) => {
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
}), Iu = /* @__PURE__ */ I("$ZodCheckEndsWith", (t, e) => {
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
}), Cu = /* @__PURE__ */ I("$ZodCheckOverwrite", (t, e) => {
  ht.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class ju {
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
const Lu = {
  major: 4,
  minor: 6,
  patch: 7
}, _e = /* @__PURE__ */ I("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Lu;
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
      let h = It(a), u;
      for (const d of c) {
        if (d._zod.def.when) {
          if (gh(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new un();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Zo(a.issues, f, t), h || (h = It(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Zo(a.issues, f, t), h || (h = It(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, i = (a, c, l) => {
      if (It(a))
        return a.aborted = !0, a;
      const h = r(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new un();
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
          throw new un();
        return l.then((h) => r(h, o, c));
      }
      return r(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Va(this, "~standard", tc(this));
  },
  set "~standard"(t) {
    en(this, "~standard", t);
  }
}), ec = (t, e) => t.issues.length ? { issues: t.issues.map((n) => Qt(n, e, Rt())) } : { value: t.value };
async function Nu(t, e) {
  const n = { async: !0 };
  return ec(await t._zod.run({ value: e, issues: [] }, n), n);
}
function tc(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return ec(s, n);
      } catch {
      }
      return Nu(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const xr = /* @__PURE__ */ I("$ZodString", (t, e) => {
  _e.init(t, e), t._zod.pattern = e.pattern ?? vu, t._zod.parse = (n, s) => {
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
}), Ee = /* @__PURE__ */ I("$ZodStringFormat", (t, e) => {
  ro.init(t, e), xr.init(t, e);
}), Zu = /* @__PURE__ */ I("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = nu), Ee.init(t, e);
}), Du = /* @__PURE__ */ I("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = Vr(s));
  } else
    e.pattern ?? (e.pattern = Vr());
  Ee.init(t, e);
}), Fu = /* @__PURE__ */ I("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = su), Ee.init(t, e);
}), nc = 1, js = 2;
function sc(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Wu(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? sc(t) || js : Gu(t, e);
}
function Gu(t, e) {
  if (!e.normalize && e.protocol?.source === du.source && !/^https?:\/\//i.test(t))
    return nc;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? js;
    }
    return new URL(t);
  } catch {
    return js;
  }
}
const Hu = /[\t\n\r]/g;
function Xr(t) {
  return t.replace(Hu, "");
}
function Uu(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Bu(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Vu = /* @__PURE__ */ I("$ZodURL", (t, e) => {
  Ee.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Wu(s, e);
      if (o === nc) {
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
      if (o === js) {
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
        n.value = Xr(s);
        return;
      }
      e.hostname && !Uu(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Bu(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : Xr(s);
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
}), Xu = /* @__PURE__ */ I("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = ru()), Ee.init(t, e);
}), Yu = /* @__PURE__ */ I("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? Qh : eu(e.length)), Ee.init(t, e);
}), Ju = /* @__PURE__ */ I("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Xh), Ee.init(t, e);
}), qu = /* @__PURE__ */ I("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Yh), Ee.init(t, e);
}), Ku = /* @__PURE__ */ I("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Jh), Ee.init(t, e);
}), Qu = /* @__PURE__ */ I("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = qh), Ee.init(t, e);
}), ed = /* @__PURE__ */ I("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = Kh), Ee.init(t, e);
}), td = /* @__PURE__ */ I("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = bu(e)), Ee.init(t, e);
}), nd = /* @__PURE__ */ I("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = mu), Ee.init(t, e);
}), sd = /* @__PURE__ */ I("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = gu(e)), Ee.init(t, e);
}), od = /* @__PURE__ */ I("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = tu), Ee.init(t, e);
}), rd = /* @__PURE__ */ I("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = iu), Ee.init(t, e);
}), id = /^[0-9a-fA-F:.]+$/;
function oc(t) {
  return id.test(t) ? sc(`http://[${t}]`) : !1;
}
const ad = /* @__PURE__ */ I("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = au), Ee.init(t, e), t._zod.check = (n) => {
    oc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), cd = /* @__PURE__ */ I("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = cu), Ee.init(t, e);
});
function ld(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : oc(n);
}
const hd = /* @__PURE__ */ I("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = lu), Ee.init(t, e), t._zod.check = (n) => {
    ld(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function rc(t) {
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
const ic = /^[0-9a-zA-Z+/]*={0,2}$/, ud = /* @__PURE__ */ I("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = ic), Ee.init(t, e), t._zod.check = (n) => {
    rc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), kr = /^[A-Za-z0-9_-]*$/;
function dd(t) {
  if (!kr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return rc(n);
}
const fd = /* @__PURE__ */ I("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = kr), Ee.init(t, e), t._zod.check = (n) => {
    dd(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), pd = /* @__PURE__ */ I("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = fu), Ee.init(t, e);
});
function md(t, e = null) {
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
const gd = /* @__PURE__ */ I("$ZodJWT", (t, e) => {
  Ee.init(t, e), t._zod.check = (n) => {
    md(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ac = /* @__PURE__ */ I("$ZodNumber", (t, e) => {
  _e.init(t, e), t._zod.pattern = yr, t._zod.parse = (n, s) => {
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
}), bd = /* @__PURE__ */ I("$ZodNumberFormat", (t, e) => {
  Su.init(t, e), ac.init(t, e);
}), vd = /* @__PURE__ */ I("$ZodBoolean", (t, e) => {
  _e.init(t, e), t._zod.pattern = wu, t._zod.parse = (n, s) => {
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
}), yd = /* @__PURE__ */ I("$ZodNull", (t, e) => {
  _e.init(t, e), t._zod.pattern = xu, t._zod.values = /* @__PURE__ */ new Set([null]), t._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: t
    }), n;
  };
}), wd = /* @__PURE__ */ I("$ZodUnknown", (t, e) => {
  _e.init(t, e), t._zod.parse = (n) => n;
}), xd = /* @__PURE__ */ I("$ZodNever", (t, e) => {
  _e.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function kd(t, e) {
  const n = Gr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of Gr(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const h = r.issues.length;
          return l._zod.check(r), r.issues[h].continue = !1, Zo(r.issues, h, t), r;
        }
    }
    return o(r, i);
  };
}
const $d = (t) => Array.isArray(t) ? t.length : -1;
function Yr(t, e, n) {
  t.issues.length && e.issues.push(...$n(n, t.issues)), e.value[n] = t.value;
}
const Md = /* @__PURE__ */ I("$ZodArray", (t, e) => {
  _e.init(t, e);
  const n = $t.memoizer;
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
        i.push(h.then((u) => Yr(u, s, c)));
      else if (Yr(h, s, c), a && h.issues.length !== 0 && It(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, kd(t, $d);
});
function Ls(t, e, n, s, o, r) {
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
const Sd = [];
function cc(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : Sd, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = ch(t.shape);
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
function lc(t, e, n, s, o, r, i) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, u = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (It(n, f))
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
    m instanceof Promise ? t.push(m.then((b) => Ls(b, n, p, e, u, d))) : Ls(m, n, p, e, u, d);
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
const _d = /* @__PURE__ */ I("$ZodObject", (t, e) => {
  _e.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(e, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = ur(() => cc(e));
  ye(t, "propValues", (l) => {
    const h = l.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || sn(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const r = Is, i = e.catchall;
  let a;
  const c = $t.memoizer;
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
        if (It(l, m))
          break;
        m = l.issues.length;
      }
      if (b === "__proto__")
        continue;
      const g = f[b], w = g._zod.optin, k = g._zod.optout, y = g._zod.run({ value: u[b], issues: [] }, h);
      y instanceof Promise ? d.push(y.then((x) => Ls(x, l, b, u, w, k))) : Ls(y, l, b, u, w, k);
    }
    return i ? lc(d, u, l, h, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Ed = /* @__PURE__ */ I("$ZodObjectJIT", (t, e) => {
  _d.init(t, e);
  const n = t._zod.parse, s = ur(() => cc(e)), o = $t.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, b = new ju(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), g = (x) => `shape[${x}]._zod.run({ value: input[${x}], issues: [] }, ctx)`, w = (x, M) => `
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
    const k = /* @__PURE__ */ Object.create(null);
    let y = 0;
    for (const x of p.allKeys)
      k[x] = `key_${y++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const x of p.allKeys) {
      if (x === "__proto__")
        continue;
      const M = k[x], O = typeof x == "symbol" ? `syms[${m.indexOf(x)}]` : oh(x), _ = `${O} in input`, A = f[x], E = A?._zod?.optin, R = E !== void 0, V = A?._zod?.optout === "optional";
      if (b.write(`const ${M} = ${g(O)};`), R && V) {
        const W = E === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        b.write(`
        const ${M}_present = ${_};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${w(M, O)}
          }

          if (${W}) {
            newResult[${O}] = ${M}.value;
          }
        }

      `);
      } else R ? (b.write(`
        if (${M}.issues.length) {${w(M, O)}
        }
      `), E === "defaulted" ? b.write(`newResult[${O}] = ${M}.value;`) : b.write(`
        if (${M}.value !== undefined || ${_}) {
          newResult[${O}] = ${M}.value;
        }
      `)) : b.write(`
        const ${M}_present = ${_};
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
  const a = Is, c = !$t.jitless, h = c && ih.value, u = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), u ? lc([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function Jr(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !It(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => Qt(i, s, Rt())))
  }), e);
}
const zd = /* @__PURE__ */ I("$ZodUnion", (t, e) => {
  _e.init(t, e), ye(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), ye(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), ye(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), ye(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => dr(r.source)).join("|")})$`);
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
    return r ? Promise.all(i).then((a) => Jr(a, s, t, o)) : Jr(i, s, t, o);
  };
}), Od = /* @__PURE__ */ I("$ZodIntersection", (t, e) => {
  _e.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => qr(n, c, l)) : qr(n, r, i);
  };
});
function Fo(t, e) {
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
      const i = Fo(t[r], e[r]);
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
      const o = t[s], r = e[s], i = Fo(o, r);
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
function qr(t, e, n) {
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
  const c = Fo(e.value, n.value);
  if (!c.valid) {
    if (It(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Td = /* @__PURE__ */ I("$ZodRecord", (t, e) => {
  _e.init(t, e);
  const n = $t.memoizer;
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
              issues: u.issues.map((p) => Qt(p, o, Rt())),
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
        if (typeof l == "string" && yr.test(l) && h.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => Qt(p, o, Rt())),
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
}), Ad = /* @__PURE__ */ I("$ZodEnum", (t, e) => {
  _e.init(t, e);
  const n = Lo(e.entries), s = new Set(n);
  t._zod.values = s, ye(t, "pattern", (o) => {
    const r = Lo(o.def.entries).filter((i) => ah.has(typeof i));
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
}), Rd = /* @__PURE__ */ I("$ZodLiteral", (t, e) => {
  _e.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ye(t, "pattern", (s) => {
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
}), Pd = /* @__PURE__ */ I("$ZodTransform", (t, e) => {
  _e.init(t, e), t._zod.optin = "optional", $t.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ya(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new un();
    return n.value = o, n;
  };
});
function Kr(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const hc = /* @__PURE__ */ I("$ZodOptional", (t, e) => {
  _e.init(t, e), ye(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ye(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), ye(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${dr(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => Kr(n, r)) : Kr(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), Id = /* @__PURE__ */ I("$ZodExactOptional", (t, e) => {
  hc.init(t, e), ye(t, "values", (n) => n.def.innerType._zod.values), ye(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), Cd = /* @__PURE__ */ I("$ZodNullable", (t, e) => {
  _e.init(t, e), ye(t, "optin", (n) => n.def.innerType._zod.optin), ye(t, "optout", (n) => n.def.innerType._zod.optout), ye(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${dr(s.source)}|null)$`) : void 0;
  }), ye(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), jd = /* @__PURE__ */ I("$ZodDefault", (t, e) => {
  _e.init(t, e), t._zod.optin = "defaulted", ye(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Qr(r, e)) : Qr(o, e);
  };
});
function Qr(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Ld = /* @__PURE__ */ I("$ZodPrefault", (t, e) => {
  _e.init(t, e), t._zod.optin = "defaulted", ye(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Nd = /* @__PURE__ */ I("$ZodNonOptional", (t, e) => {
  _e.init(t, e), ye(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => ei(r, t)) : ei(o, t);
  };
});
function ei(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function ti(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => Qt(o, s, Rt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Zd = /* @__PURE__ */ I("$ZodCatch", (t, e) => {
  _e.init(t, e), ye(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ye(t, "optout", (n) => n.def.innerType._zod.optout), ye(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => ti(n, r, e, s)) : ti(n, o, e, s);
  };
}), Dd = /* @__PURE__ */ I("$ZodPipe", (t, e) => {
  _e.init(t, e), ye(t, "values", (n) => n.def.in._zod.values), ye(t, "optin", (n) => n.def.in._zod.optin), ye(t, "optout", (n) => n.def.out._zod.optout), ye(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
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
const Fd = /* @__PURE__ */ I("$ZodReadonly", (t, e) => {
  _e.init(t, e), ye(t, "propValues", (n) => n.def.innerType._zod.propValues), ye(t, "values", (n) => n.def.innerType._zod.values), ye(t, "optin", (n) => n.def.innerType?._zod?.optin), ye(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(ni) : ni(o);
  };
});
function ni(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Wd = /* @__PURE__ */ I("$ZodCustom", (t, e) => {
  ht.init(t, e), _e.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => si(r, n, s, t));
    si(o, n, s, t);
  };
});
function si(t, e, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), e.issues.push(Qn(o));
  }
}
class Gd extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Wo = "~memo", oi = [];
function uc(t) {
  return t !== null && typeof t == "object";
}
function xo(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const dc = /* @__PURE__ */ new WeakMap(), Hn = 0, $s = 1, Xn = 2;
function Ms(t, e, n) {
  const s = dc.get(t);
  if (s !== void 0)
    return s ? Xn : Hn;
  if (e.has(t))
    return Xn;
  e.add(t);
  let o = Hn;
  const r = (h) => {
    if (o !== Xn && h?._zod) {
      const u = Ms(h, e);
      u > o && (o = u);
    }
  }, i = (h, u) => {
    let d = Hn;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? $s : p.value?._zod ? Ms(p.value, e) : Hn;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const h = Za(c);
      a(h ? i(h) : $s), r(c.catchall);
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
      a(h ? Ms(h, e) : $s);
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
  return e.delete(t), Hd(t, o);
}
function Hd(t, e) {
  return e !== $s && dc.set(t, e === Xn), e;
}
function Ud(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let cs;
const ls = [], Bd = {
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
        if (r.direction !== "backward" && Xd(r, o.value))
          throw new Gd();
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
          const g = Ms(t, /* @__PURE__ */ new Set());
          if (g === Hn)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          g === Xn || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!uc(h))
          return i(c, l);
        let u = l[Wo];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Wo] = u);
        let d;
        o === l ? d = r : (d = Ud(u, t), o = l, r = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...xo(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        cs = d;
        const p = ls.length, m = i(c, l);
        cs = void 0;
        const b = ls.length > p ? ls.pop() : void 0;
        return m instanceof Promise ? m.then((g) => (b && (b.issues = g.issues.length ? xo(g.issues) : oi), g)) : (b && (b.issues = m.issues.length ? xo(m.issues) : oi), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Vd() {
  return Bd;
}
function Xd(t, e) {
  const n = t[Wo]?.backEdges;
  return n !== void 0 && uc(e) && n.has(e);
}
const Yd = () => {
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
        const i = o(r.expected), a = vh(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${Ha(r.values[0])}` : `Invalid option: expected one of ${Fr(r.values, "|")}`;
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
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${Fr(r.keys, ", ")}`;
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
function Jd() {
  return {
    localeError: Yd()
  };
}
var ri;
class qd {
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
function Kd() {
  return new qd();
}
(ri = globalThis).__zod_globalRegistry ?? (ri.__zod_globalRegistry = Kd());
const Un = globalThis.__zod_globalRegistry;
function fc(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Qd(t, e) {
  return new t(fc({ type: "string", ...ne(e) }));
}
// @__NO_SIDE_EFFECTS__
function ef(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function tf(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function nf(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sf(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function of(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rf(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function af(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function cf(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function lf(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hf(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function uf(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function df(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ff(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function pf(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function mf(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gf(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bf(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vf(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yf(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wf(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xf(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function kf(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $f(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mf(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sf(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _f(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ef(t, e) {
  return new t(fc({ type: "number", checks: [], ...ne(e) }));
}
// @__NO_SIDE_EFFECTS__
function zf(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Of(t, e) {
  return new t({
    type: "boolean",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Tf(t, e) {
  return new t({
    type: "null",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Af(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Rf(t, e) {
  return new t({
    type: "never",
    ...ne(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ii(t, e) {
  return new Ka({
    check: "less_than",
    ...ne(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function ko(t, e) {
  return new Ka({
    check: "less_than",
    ...ne(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function ai(t, e) {
  return new Qa({
    check: "greater_than",
    ...ne(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function $o(t, e) {
  return new Qa({
    check: "greater_than",
    ...ne(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function ci(t, e) {
  return new Mu({
    check: "multiple_of",
    ...ne(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function pc(t, e) {
  return new _u({
    check: "max_length",
    ...ne(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ns(t, e) {
  return new Eu({
    check: "min_length",
    ...ne(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function mc(t, e) {
  return new zu({
    check: "length_equals",
    ...ne(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Pf(t, e) {
  return new Ou({
    check: "string_format",
    format: "regex",
    ...ne(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function If(t) {
  return new Tu({
    check: "string_format",
    format: "lowercase",
    ...ne(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Cf(t) {
  return new Au({
    check: "string_format",
    format: "uppercase",
    ...ne(t)
  });
}
// @__NO_SIDE_EFFECTS__
function jf(t, e) {
  return new Ru({
    check: "string_format",
    format: "includes",
    ...ne(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function Lf(t, e) {
  return new Pu({
    check: "string_format",
    format: "starts_with",
    ...ne(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Nf(t, e) {
  return new Iu({
    check: "string_format",
    format: "ends_with",
    ...ne(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function In(t) {
  return new Cu({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function Zf(t) {
  return /* @__PURE__ */ In((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Df() {
  return /* @__PURE__ */ In((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Ff() {
  return /* @__PURE__ */ In((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Wf() {
  return /* @__PURE__ */ In((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Gf() {
  return /* @__PURE__ */ In((t) => rh(t));
}
// @__NO_SIDE_EFFECTS__
function Hf(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...ne(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Uf(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...ne(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Bf(t, e) {
  const n = /* @__PURE__ */ Vf((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(Qn(o, s.value, n._zod.def));
    else {
      const r = o;
      r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = n), r.continue ?? (r.continue = !n._zod.def.abort), s.issues.push(Qn(r));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Vf(t, e) {
  const n = new ht({
    check: "custom",
    ...ne(e)
  });
  return n._zod.check = t, n;
}
function Yn(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && sn(t, s, n[s]);
  return t;
}
function gc(t) {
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
function tn(t, e, n, s, o) {
  const r = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: o }) : e.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function De(t, e, n = { path: [], schemaPath: [] }) {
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
    u && (i.ref || (i.ref = u), De(u, e, h), e.seen.get(u).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && Yn(i.schema, c), e.io === "input" && ot(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function li(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function bc(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${li(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const h = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: h, ref: l + li(h) };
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
function vc(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    vc(s);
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
const yc = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), hi = ["oneOf", "anyOf"];
function ui(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function Go(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!yc.has(i))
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
        const h = l.properties?.[i] ?? ui(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : Go(a) ?? { allOf: a };
      sn(n, i, c);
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
      const a = ui(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function Xf(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of yc)
    if (o in t)
      return;
  const n = e.filter((o) => hi.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = Go(e);
  else {
    const o = n[0], r = hi.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => Go([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, Yn(t, s));
}
function wc(t, e) {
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
        vc(a[1].def ?? a[1].schema);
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
          Xf(l);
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
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, sn(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Zs(e, "input", t.processors),
          output: Zs(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function ot(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return ot(s.element, n);
  if (s.type === "set")
    return ot(s.valueType, n);
  if (s.type === "lazy")
    return ot(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return ot(s.innerType, n);
  if (s.type === "intersection")
    return ot(s.left, n) || ot(s.right, n);
  if (s.type === "record" || s.type === "map")
    return ot(s.keyType, n) || ot(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : ot(s.in, n) || ot(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (ot(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (ot(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (ot(o, n))
        return !0;
    return !!(s.rest && ot(s.rest, n));
  }
  return !1;
}
const Yf = (t, e = {}) => (n) => {
  const s = gc({ ...n, processors: e });
  return De(t, s), bc(s, t), wc(s, t);
}, Zs = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = gc({ ...o ?? {}, target: r, io: e, processors: n });
  return De(t, i), bc(i, t), wc(i, t);
}, Tn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, An = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, di = (t, e) => {
  Tn(t, "minimum", e), An(t, "maximum", e);
}, xc = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, kc = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, $c = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Mc = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, fi = (t, e) => Tn(t, "minimum", e.minimum), pi = (t, e) => An(t, "maximum", e.maximum), mi = (t) => (e, n) => {
  Mc(e, n.format);
  const [s, o] = t[n.format];
  Tn(e, "minimum", s), An(e, "maximum", o);
}, Jf = {
  greater_than: (t, e) => Tn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => An(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => xc(t, e.value),
  number_format: mi(Ua),
  bigint_format: mi(lh),
  min_length: fi,
  max_length: pi,
  length_equals: (t, e) => di(t, e.length),
  min_size: fi,
  max_size: pi,
  size_equals: (t, e) => di(t, e.size),
  string_format: (t, e) => {
    Mc(t, e.format), e.pattern && kc(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => $c(t, e.mime)
};
function kt(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    Jf[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && Tn(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Tn(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && An(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && An(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && xc(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && $c(e, o.mime);
  for (const r of o.patterns ?? [])
    kc(e, r);
  return e;
}
const qf = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Kf = /* @__PURE__ */ new Map([
  [ic, hu],
  [kr, uu]
]), Sc = (t) => Kf.get(t) ?? t, Qf = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: h } = kt(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = qf[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(Sc);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, ep = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = kt(t);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const g of a)
      Number.isFinite(g) && g !== 0 ? p.add(Math.abs(g)) : tn(t, e, o, s, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
    const [m, ...b] = p;
    m !== void 0 && (o.multipleOf = m), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((g) => ({ multipleOf: g }))]);
  }
}, tp = (t, e, n, s) => {
  n.type = "boolean";
}, np = (t, e, n, s) => {
  e.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, sp = (t, e, n, s) => {
  n.not = {};
}, op = (t, e, n, s) => {
}, rp = (t, e, n, s) => {
  const o = t._zod.def, r = Lo(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, ip = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (tn(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (tn(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, ap = (t, e, n, s) => {
  tn(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, cp = (t, e, n, s) => {
  tn(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, lp = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = kt(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = De(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function Ds(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Ds(e.out) : e.type === "catch" ? Ds(e.innerType) : t._zod.optin;
}
const hp = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && tn(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    sn(o.properties, l, De(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const h = r.shape[l];
    (e.io === "input" ? Ds(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = De(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, up = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => De(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, dp = (t, e, n, s) => {
  const o = t._zod.def, r = De(o.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = De(o.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function Ho(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = Ho(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const b = m.map((g) => Ho(t, g, n));
    b.some((g, w) => g !== m[w]) && (e = { ...e, [p]: b });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? yr : yu).source)), f;
}
const Uo = /* @__PURE__ */ new WeakMap();
function fp(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of Uo.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = Ho(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const pp = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = kt(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = De(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      sn(o.patternProperties, Sc(u).source, h);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = De(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = Uo.get(e);
      h || (h = [], Uo.set(e, h), e.deferred.push(() => fp(e))), h.push(t);
    }
    o.additionalProperties = De(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && Ds(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, mp = (t, e, n, s) => {
  const o = t._zod.def, r = De(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, gp = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, $r = /* @__PURE__ */ Symbol();
function _c(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (tn(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), $r) : JSON.parse(i);
}
const bp = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = _c(o.defaultValue, t, e, n, s);
  i !== $r && (n.default = i);
}, vp = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = _c(o.defaultValue, t, e, n, s);
  i !== $r && (n._prefault = i);
}, yp = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    tn(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, wp = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  De(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, xp = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, Ec = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, gi = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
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
const kp = (t, e) => {
  Ah.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  gi.has(n) || (gi.add(n), hs(n, "format", (s) => (o) => Ih(s, o)), hs(n, "flatten", (s) => (o) => Ph(s, o)), hs(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, No, 2);
  }), hs(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, No, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, yt = /* @__PURE__ */ I("ZodError", kp, void 0, {
  Parent: Error
}), $p = /* @__PURE__ */ mr(yt), Mp = /* @__PURE__ */ gr(yt), Sp = /* @__PURE__ */ br(yt), _p = /* @__PURE__ */ vr(yt), Ep = /* @__PURE__ */ Dh(yt), zp = /* @__PURE__ */ Fh(yt), Op = /* @__PURE__ */ Wh(yt), Tp = /* @__PURE__ */ Gh(yt), Ap = /* @__PURE__ */ Hh(yt), Rp = /* @__PURE__ */ Uh(yt), Pp = /* @__PURE__ */ Bh(yt), Ip = /* @__PURE__ */ Vh(yt);
function Cp() {
  $t.localeError || Rt(Jd());
}
function io() {
  $t.memoizer || Rt({ memoizer: Vd() });
}
const ze = /* @__PURE__ */ I("ZodType", (t, e) => (Cp(), _e.init(t, e), t.def = e, t.type = e.type, t), {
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
    return on(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(Am(t, e));
  },
  superRefine(t, e) {
    return this.check(Rm(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ In(t));
  },
  optional() {
    return wi(this);
  },
  exactOptional() {
    return vm(this);
  },
  nullable() {
    return xi(this);
  },
  nullish() {
    return wi(xi(this));
  },
  nonoptional(t) {
    return Mm(this, t);
  },
  array() {
    return ke(this);
  },
  or(t) {
    return ao([this, t]);
  },
  and(t) {
    return pm(this, t);
  },
  transform(t) {
    return ki(this, bm(t));
  },
  default(t) {
    return xm(this, t);
  },
  prefault(t) {
    return $m(this, t);
  },
  catch(t) {
    return _m(this, t);
  },
  pipe(t) {
    return ki(this, t);
  },
  readonly() {
    return Om(this);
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
    return Va(this, "~standard", {
      ...tc(this),
      jsonSchema: {
        input: Zs(this, "input"),
        output: Zs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    en(this, "~standard", t);
  },
  parse: function t(e, n) {
    return $p(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await Mp(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Sp(this, t, e);
  },
  async safeParseAsync(t, e) {
    return _p(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    en(this, "spa", t);
  },
  validate(t, e) {
    return Lh(this, t, e);
  },
  validateAsync(t, e) {
    return Zh(this, t, e);
  },
  encode: function t(e, n) {
    return Ep(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return zp(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await Op(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Tp(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Ap(this, t, e);
  },
  safeDecode(t, e) {
    return Rp(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Pp(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return Ip(this, t, e);
  },
  toJSONSchema(t) {
    return Yf(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Un.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), zc = /* @__PURE__ */ I(
  "_ZodString",
  (t, e) => {
    xr.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qf(t, n, s);
  },
  /* @__PURE__ */ Xa({
    format: (t) => kt(t).format ?? null,
    minLength: (t) => kt(t).minimum ?? null,
    maxLength: (t) => kt(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Pf(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ jf(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ Lf(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Nf(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Ns(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ pc(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ mc(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Ns(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ If(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ Cf(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Df());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ Zf(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Ff());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Wf());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Gf());
    }
  })
), jp = /* @__PURE__ */ I("ZodString", (t, e) => {
  xr.init(t, e), zc.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ ef(Fp, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ af(Gp, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ kf(om, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ cf(Hp, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ tf(Wp, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ nf(us, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ sf(us, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ of(us, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ rf(us, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ lf(Up, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ hf(Bp, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ uf(Vp, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ df(Xp, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ yf(tm, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ wf(nm, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ ff(Yp, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ pf(Jp, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ mf(qp, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ gf(Kp, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ bf(Qp, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ vf(em, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ xf(sm, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ $f(Lp, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Mf(Np, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Sf(Zp, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ _f(Dp, t));
  }
});
function Ge(t) {
  return /* @__PURE__ */ Qd(jp, t);
}
const Te = /* @__PURE__ */ I("ZodStringFormat", (t, e) => {
  Ee.init(t, e), zc.init(t, e);
}), Lp = /* @__PURE__ */ I("ZodISODateTime", (t, e) => {
  td.init(t, e), Te.init(t, e);
}), Np = /* @__PURE__ */ I("ZodISODate", (t, e) => {
  nd.init(t, e), Te.init(t, e);
}), Zp = /* @__PURE__ */ I("ZodISOTime", (t, e) => {
  sd.init(t, e), Te.init(t, e);
}), Dp = /* @__PURE__ */ I("ZodISODuration", (t, e) => {
  od.init(t, e), Te.init(t, e);
}), Fp = /* @__PURE__ */ I("ZodEmail", (t, e) => {
  Fu.init(t, e), Te.init(t, e);
}), Wp = /* @__PURE__ */ I("ZodGUID", (t, e) => {
  Zu.init(t, e), Te.init(t, e);
}), us = /* @__PURE__ */ I("ZodUUID", (t, e) => {
  Du.init(t, e), Te.init(t, e);
}), Gp = /* @__PURE__ */ I("ZodURL", (t, e) => {
  Vu.init(t, e), Te.init(t, e);
}), Hp = /* @__PURE__ */ I("ZodEmoji", (t, e) => {
  Xu.init(t, e), Te.init(t, e);
}), Up = /* @__PURE__ */ I("ZodNanoID", (t, e) => {
  Yu.init(t, e), Te.init(t, e);
}), Bp = /* @__PURE__ */ I("ZodCUID", (t, e) => {
  Ju.init(t, e), Te.init(t, e);
}), Vp = /* @__PURE__ */ I("ZodCUID2", (t, e) => {
  qu.init(t, e), Te.init(t, e);
}), Xp = /* @__PURE__ */ I("ZodULID", (t, e) => {
  Ku.init(t, e), Te.init(t, e);
}), Yp = /* @__PURE__ */ I("ZodXID", (t, e) => {
  Qu.init(t, e), Te.init(t, e);
}), Jp = /* @__PURE__ */ I("ZodKSUID", (t, e) => {
  ed.init(t, e), Te.init(t, e);
}), qp = /* @__PURE__ */ I("ZodIPv4", (t, e) => {
  rd.init(t, e), Te.init(t, e);
}), Kp = /* @__PURE__ */ I("ZodIPv6", (t, e) => {
  ad.init(t, e), Te.init(t, e);
}), Qp = /* @__PURE__ */ I("ZodCIDRv4", (t, e) => {
  cd.init(t, e), Te.init(t, e);
}), em = /* @__PURE__ */ I("ZodCIDRv6", (t, e) => {
  hd.init(t, e), Te.init(t, e);
}), tm = /* @__PURE__ */ I("ZodBase64", (t, e) => {
  ud.init(t, e), Te.init(t, e);
}), nm = /* @__PURE__ */ I("ZodBase64URL", (t, e) => {
  fd.init(t, e), Te.init(t, e);
}), sm = /* @__PURE__ */ I("ZodE164", (t, e) => {
  pd.init(t, e), Te.init(t, e);
}), om = /* @__PURE__ */ I("ZodJWT", (t, e) => {
  gd.init(t, e), Te.init(t, e);
}), Oc = /* @__PURE__ */ I(
  "ZodNumber",
  (t, e) => {
    ac.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => ep(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ Xa({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = kt(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = kt(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = kt(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => kt(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ ai(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ $o(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ $o(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ ii(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ ko(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ ko(t, e));
    },
    int(t) {
      return this.check(bi(t));
    },
    safe(t) {
      return this.check(bi(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ ai(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ $o(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ ii(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ ko(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ ci(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ ci(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Mr(t) {
  return /* @__PURE__ */ Ef(Oc, t);
}
const rm = /* @__PURE__ */ I("ZodNumberFormat", (t, e) => {
  bd.init(t, e), Oc.init(t, e);
});
function bi(t) {
  return /* @__PURE__ */ zf(rm, t);
}
const im = /* @__PURE__ */ I("ZodBoolean", (t, e) => {
  vd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => tp(t, n, s);
});
function bn(t) {
  return /* @__PURE__ */ Of(im, t);
}
const am = /* @__PURE__ */ I("ZodNull", (t, e) => {
  yd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => np(t, n, s);
});
function cm(t) {
  return /* @__PURE__ */ Tf(am, t);
}
const lm = /* @__PURE__ */ I("ZodUnknown", (t, e) => {
  wd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => op();
});
function es() {
  return /* @__PURE__ */ Af(lm);
}
const hm = /* @__PURE__ */ I("ZodNever", (t, e) => {
  xd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => sp(t, n, s);
});
function Tc(t) {
  return /* @__PURE__ */ Rf(hm, t);
}
const um = /* @__PURE__ */ I("ZodArray", (t, e) => {
  io(), Md.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => lp(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Ns(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Ns(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ pc(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ mc(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function ke(t, e) {
  return /* @__PURE__ */ Hf(um, t, e);
}
const Ac = /* @__PURE__ */ I("ZodObject", (t, e) => {
  io(), Ed.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => hp(t, n, s, o), $h(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return wt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(dt(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(dt(this._zod.def, { catchall: es() }));
  },
  loose() {
    return this.clone(dt(this._zod.def, { catchall: es() }));
  },
  strict() {
    return this.clone(dt(this._zod.def, { catchall: Tc() }));
  },
  strip() {
    return this.clone(dt(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return dh(this, t);
  },
  safeExtend(t) {
    return fh(this, t);
  },
  merge(t) {
    return ph(this, t);
  },
  pick(t) {
    return hh(this, t);
  },
  omit(t) {
    return uh(this, t);
  },
  partial(...t) {
    return Wr(Rc, this, t[0]);
  },
  exactPartial(...t) {
    return Wr(Pc, this, t[0], "exactPartial");
  },
  required(...t) {
    return mh(Ic, this, t[0]);
  }
});
function je(t, e) {
  return new Ac({
    type: "object",
    shape: t,
    catchall: Tc(),
    ...ne(e)
  });
}
function vi(t, e) {
  return new Ac({
    type: "object",
    shape: t,
    catchall: es(),
    ...ne(e)
  });
}
const dm = /* @__PURE__ */ I("ZodUnion", (t, e) => {
  zd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => up(t, n, s, o), t.options = e.options;
});
function ao(t, e) {
  return new dm({
    type: "union",
    options: t,
    ...ne(e)
  });
}
const fm = /* @__PURE__ */ I("ZodIntersection", (t, e) => {
  Od.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => dp(t, n, s, o);
});
function pm(t, e) {
  return new fm({
    type: "intersection",
    left: t,
    right: e
  });
}
const yi = /* @__PURE__ */ I("ZodRecord", (t, e) => {
  io(), Td.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => pp(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function Fs(t, e, n) {
  return !e || !e._zod ? new yi({
    type: "record",
    keyType: Ge(),
    valueType: t,
    ...ne(e)
  }) : new yi({
    type: "record",
    keyType: t,
    valueType: e,
    ...ne(n)
  });
}
const Bo = /* @__PURE__ */ I("ZodEnum", (t, e) => {
  Ad.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (s, o, r) => rp(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Bo({
      ...e,
      checks: [],
      ...ne(o),
      entries: r
    });
  }, t.exclude = (s, o) => {
    const r = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete r[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Bo({
      ...e,
      checks: [],
      ...ne(o),
      entries: r
    });
  };
});
function wt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new Bo({
    type: "enum",
    entries: n,
    ...ne(e)
  });
}
const mm = /* @__PURE__ */ I("ZodLiteral", (t, e) => {
  Rd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => ip(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Rn(t, e) {
  return new mm({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...ne(e)
  });
}
const gm = /* @__PURE__ */ I("ZodTransform", (t, e) => {
  io(), Pd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => cp(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ya(t.constructor.name);
    n.addIssue = (r) => {
      if (typeof r == "string")
        n.issues.push(Qn(r, n.value, e));
      else {
        const i = r;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(Qn(i));
      }
    };
    const o = e.transform(n.value, n);
    return o instanceof Promise ? o.then((r) => (n.value = r, n)) : (n.value = o, n);
  };
});
function bm(t) {
  return new gm({
    type: "transform",
    transform: t
  });
}
const Rc = /* @__PURE__ */ I("ZodOptional", (t, e) => {
  hc.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ec(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function wi(t) {
  return new Rc({
    type: "optional",
    innerType: t
  });
}
const Pc = /* @__PURE__ */ I("ZodExactOptional", (t, e) => {
  Id.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ec(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function vm(t) {
  return new Pc({
    type: "optional",
    innerType: t
  });
}
const ym = /* @__PURE__ */ I("ZodNullable", (t, e) => {
  Cd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => mp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function xi(t) {
  return new ym({
    type: "nullable",
    innerType: t
  });
}
const wm = /* @__PURE__ */ I("ZodDefault", (t, e) => {
  jd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => bp(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function xm(t, e) {
  return new wm({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Ga(e);
    }
  });
}
const km = /* @__PURE__ */ I("ZodPrefault", (t, e) => {
  Ld.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => vp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function $m(t, e) {
  return new km({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Ga(e);
    }
  });
}
const Ic = /* @__PURE__ */ I("ZodNonOptional", (t, e) => {
  Nd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => gp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Mm(t, e) {
  return new Ic({
    type: "nonoptional",
    innerType: t,
    ...ne(e)
  });
}
const Sm = /* @__PURE__ */ I("ZodCatch", (t, e) => {
  Zd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => yp(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function _m(t, e) {
  return new Sm({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Sh(e)
  });
}
const Em = /* @__PURE__ */ I("ZodPipe", (t, e) => {
  Dd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => wp(t, n, s, o), t.in = e.in, t.out = e.out;
});
function ki(t, e) {
  return new Em({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const zm = /* @__PURE__ */ I("ZodReadonly", (t, e) => {
  Fd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => xp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Om(t) {
  return new zm({
    type: "readonly",
    innerType: t
  });
}
const Tm = /* @__PURE__ */ I("ZodCustom", (t, e) => {
  Wd.init(t, e), ze.init(t, e), t._zod.processJSONSchema = (n, s, o) => ap(t, n, s, o);
});
function Am(t, e = {}) {
  return /* @__PURE__ */ Uf(Tm, t, e);
}
function Rm(t, e) {
  return /* @__PURE__ */ Bf(t, e);
}
const Pm = /^[a-z][a-z0-9-]*$/, rn = ["idle", "active", "busy", "ok", "error", "off"], Sr = ["idle", "active", "error", "off"], Zt = ["added", "changed", "removed"], Im = ["added", "changed", "removed", "none"], nt = Ge().regex(Pm).describe("Lowercase letters, digits and hyphens, starting with a letter"), at = Ge().min(1).describe("Id of an object in this scene"), ft = (t) => Ge().min(1).max(t), Cc = je({
  file: Ge().min(1).describe("Path relative to the repository root"),
  line: Mr().int().min(1).optional(),
  symbol: Ge().min(1).optional()
}), jc = Fs(Ge().min(X.dataKey.min).max(X.dataKey.max), ao([Ge().max(X.valueText.hard), Mr(), bn()])).meta({ maxProperties: X.dataEntries.hard }), Cm = wt(Zt), Mt = {
  note: ft(X.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: ke(Cc).max(X.refEntries.hard).optional(),
  data: jc.optional(),
  change: Cm.optional().describe("What the work did to this object")
}, St = ft(X.label.hard), co = ft(X.sublabel.hard), jm = je({
  status: wt(rn).nullable().optional(),
  badge: ft(X.badge.hard).nullable().optional(),
  label: St.nullable().optional(),
  sublabel: co.nullable().optional()
}), Lm = je({
  at,
  text: ft(X.calloutText.hard)
}), Nm = {
  say: ft(X.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ft(X.part.hard).optional().describe("Starts a chapter with this title"),
  title: ft(X.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: ke(at).optional(),
  hide: ke(at).optional(),
  set: Fs(at, jm).optional(),
  mark: Fs(at, wt(Im)).optional(),
  camera: ao([Rn("all"), ke(at).min(1)]).optional(),
  focus: ke(at).min(1).optional(),
  pulse: ke(at).optional(),
  callout: ke(Lm).max(X.calloutsPerStep.hard).optional()
}, _r = ft(X.sceneTitle.hard), Lc = ft(X.summary.hard);
function lo(t, e, n) {
  const s = je({ ...Nm, ...n });
  return je({
    version: Rn(1).optional(),
    id: nt.optional(),
    template: Rn(t),
    title: _r,
    summary: Lc.optional(),
    ...e,
    steps: ke(s).min(X.stepsHard.min).max(X.stepsHard.max)
  });
}
const $i = je({
  version: Rn(1),
  title: _r,
  scenes: ke(es()).min(X.scenesHard.min).max(X.scenesHard.max)
}), Mi = vi({
  version: Rn(1).optional(),
  id: nt.optional(),
  template: Ge(),
  title: _r,
  summary: Lc.optional(),
  steps: ke(
    vi({
      say: ft(X.say.hard).optional(),
      part: ft(X.part.hard).optional(),
      title: ft(X.stepTitle.hard).optional()
    })
  ).min(X.stepsHard.min).max(X.stepsHard.max)
});
function pn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function Ws(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function T(t) {
  return JSON.stringify(t);
}
function ge(t) {
  return t.map(T).join(", ");
}
function Zm(t, e) {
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
function Dm(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = Zm(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function et(t, e) {
  const n = Dm(t, e);
  return n === void 0 ? void 0 : `Did you mean ${T(n)}?`;
}
function Mo(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${T(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function Fm(t) {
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
function Si(t, e) {
  const n = ts(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = Bn(s), r = ts(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function Wm(t, e, n) {
  let s = Bn(t), o = n;
  for (const r of e) {
    s = Bn(Si(s, o));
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
    o = Nc(o, [r]), s = Bn(s);
  }
  return Bn(Si(s, o));
}
function Gm(t, e, n) {
  const s = ts(Wm(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Nc(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function Vo(t) {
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
function Hm(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function _i(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(Vo(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Um(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(e === "" ? "node-1" : e)}.`;
}
const Bm = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function ho(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    Vm(r, i, e, n, s);
  }
}
function Vm(t, e, n, s, o) {
  const r = Nc(s, e), i = Hm(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Gm(n, e, s);
      for (const c of t.keys) {
        const h = et(c, a) ?? (a.length > 0 ? `Allowed fields here: ${ge(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${T(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${T(i)}.`, `Add ${T(i)} as ${Vo(t.expected)}.`) : o.error(e, `Expected ${Vo(t.expected)}, got ${Mo(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(e, `Missing required field ${T(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? et(r, t.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${Ws(Mo(r))} is not allowed for ${T(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${T(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${T(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Bm[i]) : o.error(e, `${T(i)} must be at least ${String(t.minimum)}.`);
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
      t.format === "regex" && typeof r == "string" ? o.error(e, `${T(r)} is not a valid id.`, Um(r)) : o.error(e, `${T(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        ho(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${T(i)}.`, `Use ${_i(t.errors)}.`) : o.error(e, `${Ws(Mo(r))} is not allowed for ${T(i)}.`, `Use ${_i(t.errors)}.`);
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
function Xm(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Ei(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function ds(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Zc(t, e, n, s) {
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
    const c = Mi.safeParse(t);
    if (!c.success) {
      ho(c.error.issues, Mi, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = et(r, ds(s));
  e.error(["template"], `Unknown template ${T(r)}.`, `${a ? `${a} ` : ""}Templates: ${ge(ds(s))}.`);
}
function Ym(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function Jm(t, e, n) {
  const s = $i.safeParse(t);
  if (!s.success && (ho(s.error.issues, $i, t, e), !Array.isArray(t.scenes)))
    return;
  const o = Array.isArray(t.scenes) ? t.scenes : [];
  o.length > X.scenesRecommended && e.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(X.scenesRecommended)} reads best.`);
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
    const h = Zc(a, l, !0, n);
    h && i.push(Ym(h));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function qm(t, e) {
  const n = new lr();
  let s;
  try {
    Xm(t) ? s = Jm(t, n, e) : s = Zc(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Km {
  constructor(e, n) {
    this.value = e, this.isDeck = Ei(e);
    const s = Ei(e) ? e.scenes : [e];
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
    return n && (o.retiming = n), Na(this.seeds(e), o);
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
function Qm(t, e) {
  const n = t.width > Ke.width, s = t.height > Ke.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(Ke.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(Ke.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Ke.text)} px in a picture of ${Ke.picture}.`, a);
}
function uo(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        ho(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const o = t.normalise(s.data), r = n.sink.errors.length;
      if (t.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = t.size?.(o) ?? null;
      return i && Qm(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Ze(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function pt(t, e, n) {
  if (Ze(t, [...e, "label"], n.label, X.label, "The label"), Ze(t, [...e, "sublabel"], n.sublabel, X.sublabel, "The sublabel"), Ze(t, [...e, "note"], n.note, X.note, "The note"), n.ref && n.ref.length > X.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(X.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > X.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(X.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > X.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(X.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > X.valueText.hard ? t.error([...e, "data", o], `The value of ${T(o)} is ${String(i.length)} characters long as text; the limit is ${String(X.valueText.hard)}.`, "Shorten the value.") : i.length > X.valueText.recommended && t.warn([...e, "data", o], `The value of ${T(o)} is ${String(i.length)} characters long; up to ${String(X.valueText.recommended)} reads best.`);
    }
  }
}
function eg(t, e, n) {
  Ze(t, [...e, "say"], n.say, X.say, '"say"'), Ze(t, [...e, "part"], n.part, X.part, '"part"'), Ze(t, [...e, "title"], n.title, X.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    Ze(t, [...e, "set", o, "badge"], r.badge, X.badge, "The badge"), Ze(t, [...e, "set", o, "label"], r.label, X.label, "The label"), Ze(t, [...e, "set", o, "sublabel"], r.sublabel, X.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > X.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(X.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => Ze(t, [...e, "callout", r, "text"], o.text, X.calloutText, "The callout text"));
}
function fo(t, e, n) {
  const s = n ? X.stepsInDeckRecommended : X.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function tg(t) {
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
function Xt(t, e, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function ng(t, e) {
  return `${t}->${e}`;
}
function sg(t, e, n, s = "edge", o = "edges") {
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
function og(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function rg(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function ig(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function ag(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function zi(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function cg(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || zi(c, e).some((l) => o.has(l))) && r.add(c);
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
      for (const l of zi(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const lg = ["status", "badge", "label", "sublabel"];
class Oi {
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
function Ti(t, e, n, s = (o) => t.containers(o)) {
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
function hg(t, e, n) {
  const s = e.containers;
  if (!s) return new Oi(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new Oi(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function ug(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Ai(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function dg(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function fg(t, e, n) {
  const s = t, o = (d, f, p, m, b, g, w) => {
    const k = n.gate ? (R) => n.gate(R, m) : null, y = hg(s, n, m), x = (R) => y.containers(R), M = Ti(t, f, k, x), O = k ? Ti(t, f, null, x) : M, _ = n.drawn, A = _ ? new Set([...M].filter((R) => _(R, m, M))) : M, E = g?.focus ? [...g.focus] : null;
    return {
      index: d,
      objects: f,
      visible: M,
      placed: O,
      drawn: A,
      graph: y,
      set: p,
      camera: b,
      region: ug(b, m, n),
      focus: E,
      emphasis: cg(E, y, M),
      title: g?.title ?? null,
      pulse: [...new Set(g?.pulse ?? [])],
      callouts: (g?.callout ?? []).map((R) => ({ at: R.at, text: R.text })),
      lasting: m,
      moment: n.moment(g, { index: d, lasting: m, visible: M, drawn: A, objects: f, previous: w })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, og(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Ai(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = r;
  const u = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    h = rg(h);
    for (const [m, b] of h) {
      const g = i.get(m);
      g && dg(b, g);
    }
    const p = c;
    c = n.lasting(p, d, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, b] of h) i.set(m, Ai(b));
    if (ig(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, b]) => [m, { ...b }]));
      for (const [m, b] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const k of lg) {
          const y = b[k];
          y !== void 0 && (y === null ? w = Object.fromEntries(Object.entries(w).filter(([x]) => x !== k)) : w[k] = y);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, b] of h) {
      const g = a.get(m);
      g && (g.status !== void 0 && (b.status = g.status), g.badge !== void 0 && (b.badge = g.badge), g.label !== void 0 && (b.label = g.label), g.sublabel !== void 0 && (b.sublabel = g.sublabel));
    }
    ag(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function fs(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function pg(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function mg(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = fs(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = pg(t, n, r);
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
const jt = mg(0.42, 0, 0.58, 1);
function gg(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function Dc(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!gg(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return Dc(t, i, n + 1);
  return { kind: "own", id: e };
}
function Er(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && Er(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Dc(t, e, 0);
}
function bg(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function So(t) {
  return [...new Set(t ?? [])];
}
function vg(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function yg(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: Me.main }, c = { at: "t0", duration: Me.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = Er(t, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: bg(u ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, h) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, h) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), vg(s, o) && r.push({ id: "focus", kind: "focus", targets: So(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), So(e.pulse).forEach((l, h) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !Vl(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? So(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function Ss(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function wg(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Ie((e - t) / Me.reduced), still: !0 };
  const s = e - t, o = s % Me.loop / Me.loop, r = s < Me.loop ? Ie(s / Me.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function xg(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (u) => Qe(o.byId.get(u), i), c = dn(i, r), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), b = s.drawn.has(d);
    let g = b ? 1 : 0, w = null;
    if (m !== b) {
      w = b ? "appear" : "disappear";
      const O = Er(t, d), _ = O.kind === "template" ? t.carried(d, b) : a(`${b ? "appear" : "disappear"}:${O.id}`);
      g = b ? _ : 1 - _;
    }
    const k = (O, _) => {
      const A = o.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`), E = O === "mark" || n.set.get(d)?.[O] !== s.set.get(d)?.[O];
      if (A && (E || !_)) return Qe(A, i);
      if (!_) return 1;
      const R = t.carries?.(d, O);
      return R ? Qe(o.byId.get(R), i) : A ? Qe(A, i) : 1;
    }, y = [];
    n.pulse.includes(d) && c > 0 && y.push({ phase: 0.35, opacity: c, still: !0 });
    const x = o.byId.get(`pulse:${d}`);
    if (x) {
      const O = wg(x.start, i, r);
      O && y.push(O);
    }
    const M = !m && b ? Ss(s, d) : He(Ss(n, d), Ss(s, d), l);
    h.set(d, {
      id: d,
      visible: g,
      entering: g > 0 && g < 1 ? w : null,
      dim: M,
      status: ut(f.status, p.status, k("status", f.status !== p.status)),
      badge: ut(f.badge, p.badge, k("badge", f.badge !== p.badge)),
      label: ut(f.label, p.label, k("label", f.label !== p.label)),
      sublabel: ut(f.sublabel, p.sublabel, k("sublabel", f.sublabel !== p.sublabel)),
      mark: ut(f.mark, p.mark, k("mark", f.mark !== p.mark)),
      pulses: y
    });
  }
  return h;
}
function kg(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t.index.objects.values()) {
    const r = e.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: e.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Ss(e, o.id),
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
function $g(t, e, n, s, o) {
  const r = (d) => Qe(n.byId.get(d), s), i = dn(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: Qe(p, s) });
  });
  const l = n.byId.get("camera"), h = Qe(l, s), u = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? h : 1 } : { from: t.region, to: e.region, p: l ? jt(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function Mg(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function zr(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % Me.loop / Me.loop;
}
function Sg(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === rn.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const _g = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Eg {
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
    if (n.length > 0) return `It is visible at ${tg(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Ws(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = _g.exec(e);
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
      this.sink.error(e, `No object with id ${T(n)}.`, this.lineHint(n) ?? et(n, o ?? this.index.ids()));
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
    eg(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...r, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${T(l)} is ${pn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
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
      const f = Ws(pn(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${T(m)} to set.`, `${f} accepts: ${Sg(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${ge(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class an {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = fg(e, n, s), this.kinds = hr(s.kinds ?? []);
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
    return [...yg(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return xg({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return $g(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? dn(n, s) : 0, i = this.state(e);
    return { objects: kg({ index: this.index }, i, r), common: Mg(i, r) };
  }
  refs(e) {
    return new Eg(this.index, this.states, e, this.hooks);
  }
}
class po {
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
const zg = [
  { name: "node", line: !1, hideable: !0, patch: { status: rn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Sr, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Og = "";
function ln(t) {
  return t ?? Og;
}
class Or {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = _o(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new po(zg);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(ln(n), r);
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
    return this.levels.get(ln(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(_o(e, n)) ?? [], ...this.edgesByPair.get(_o(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function _o(t, e) {
  return `${t}\0${e}`;
}
function Ct(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function Jn(t, e, n) {
  const s = Ct(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Tg(t, e, n) {
  const s = Ct(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : Jn(t, e, n);
}
function Ag(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Rg(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((h) => n.has(h)), l = a.find((h) => t.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function Ri(t, e) {
  const n = Ag(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Fc(t) {
  return {
    initial: () => Ri(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Ri(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Rg(t, s.path, n.drawn),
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
    drawn: (e, n) => Tg(t, e, n),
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
function Pt(t) {
  return t === null ? "at the top level" : `inside ${T(t)}`;
}
function Pg(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Wc(t, e, n) {
  sg(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && Wc(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function Ig(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${Kt(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Pg(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > X.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(X.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > X.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Xt(n, [...o.path, "nodes"], o.level.nodes.length, X.nodesPerLevel, "nodes on one level"), Xt(n, [...o.path, "edges"], o.level.edges.length, X.edgesPerLevel, "edges on one level"), Xt(n, [...o.path, "groups"], o.level.groups.length, X.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (pt(n, l, a), a.group !== void 0) {
        const h = t.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${T(a.group)} ${Pt(o.owner)}.`, et(a.group, i) ?? (i.length > 0 ? `Groups here: ${ge(i)}.` : `Add the group to "groups" ${Pt(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${T(a.group)} is ${Pt(h.level)}, but this node is ${Pt(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      pt(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = t.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${T(u)} is ${pn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${T(u)} is ${Pt(d.level)}, but this edge is ${Pt(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${T(u)}.`, et(u, r) ?? `Nodes ${Pt(o.owner)}: ${ge(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => pt(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Xt(n, ["nodes"], s, X.nodesPerScene, "nodes in the scene, all levels together");
}
class Cg {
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
    r.length > X.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(X.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(e, n, s, o) {
    const r = this.refs.sink;
    Ze(r, [...e, "label"], n.label, X.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, u) => {
      const d = [...e, "path", u], f = this.model.get(h);
      if (!f) {
        r.error(d, `No node with id ${T(h)}.`, et(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${T(h)} is ${pn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${T(h)} is ${Pt(f.level)}, but the packet starts ${Pt(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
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
function jg(t, e, n) {
  const s = n.sink;
  Wc(t, [], s);
  const o = new Or(e);
  Ig(o, e, s), Ze(s, ["title"], e.title, X.sceneTitle, "The title"), Ze(s, ["summary"], e.summary, X.summary, "The summary"), fo(s, e.steps.length, n.inDeck);
  const r = new an(o.index, e.steps, Fc(o)), i = new Cg(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function Pi(t, e, n) {
  return Jn(t, e, n) ? Ct(n) : null;
}
function Gc(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (Ct(e) === null && Ct(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Pi(t, i.id, e), c = Pi(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), r.set(i.id, l);
  }
  return r;
}
function Lg(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), h = l ? Qe(l, i) : 1, u = e.objectFrames(n, i, o, r, (k, y) => r === "reduced" ? h : Ie(y ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const k of t.objects.values()) {
    if (!k.hasInside) continue;
    const y = a.lasting.openNodes.has(k.id), x = c.lasting.openNodes.has(k.id);
    let M = x ? 1 : 0;
    l && y !== x && (r === "reduced" ? M = x ? h : 1 - h : M = x ? jt(Ie(2 * h)) : 1 - jt(Ie(2 * h - 1))), d.set(k.id, M);
  }
  const f = l ? r === "reduced" ? 1 - h : 1 - Ie(2 * h) : 0, p = l ? r === "reduced" ? h : Ie(2 * h - 1) : 1, m = Gc(t, a.lasting, c.lasting, f, p), b = /* @__PURE__ */ new Map(), g = [];
  for (const k of c.moment.packets) {
    const y = o.byId.get(`packet:${String(k.index)}`);
    if (!y) continue;
    const x = t.get(k.path[0] ?? "")?.level ?? null, M = { key: `packet:${String(k.index)}`, level: x, hops: k.hops, label: k.label, tone: k.tone };
    if (r === "reduced") {
      if (i < y.start) continue;
      const _ = Ie((i - y.start) / Me.reduced);
      g.push({ ...M, fraction: 1, opacity: _, still: !0 });
      for (const A of k.hops) A.edge !== null && b.set(A.edge, Math.max(b.get(A.edge) ?? 0, _));
      continue;
    }
    const O = Kl(o, y, i);
    O !== null && g.push({ ...M, fraction: jt(O), opacity: 1, still: !1 });
  }
  let w = r === "full" && (g.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !w) {
    for (const [k, y] of c.objects)
      if (y.status === "busy" && c.drawn.has(k)) {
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
    busyPhase: zr(i, r)
  };
}
function Ii(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: Gc(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function Ng(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class Tr {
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
function Zg(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push(Ng(s, r / e));
  }), n;
}
function mt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function Oe(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function yn(t, e) {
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
const Gt = [0, 1];
function Nn(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return Gt[0] = 0, Gt[1] = 1, !ps(-a, t - o.x, Gt) || !ps(a, r - t, Gt) || !ps(-c, e - o.y, Gt) || !ps(c, i - e, Gt) ? !1 : Gt[1] - Gt[0] > 0.02;
}
const Xo = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Hc = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', C = {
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
function Dg(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Hc : Xo}`;
}
function Uc(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const Bc = "http://www.w3.org/2000/svg", Ci = /* @__PURE__ */ new WeakMap();
function $(t) {
  return (Math.round(t * 100) / 100).toString();
}
function D(t, e, n) {
  let s = Ci.get(t);
  s || (s = /* @__PURE__ */ new Map(), Ci.set(t, s));
  const o = n === null ? null : typeof n == "number" ? $(n) : n, r = s.get(e);
  if (o === null) {
    if (r === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  r !== o && (s.set(e, o), t.setAttribute(e, o));
}
function q(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  D(t, "opacity", n === 1 ? null : n), D(t, "visibility", n === 0 ? "hidden" : null);
}
function Fg(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function z(t, e, n = {}, s) {
  const o = t.createElementNS(Bc, e);
  for (const [r, i] of Object.entries(n)) D(o, r, i);
  return s && s.appendChild(o), o;
}
function lt(t, e, n = 1) {
  const s = `translate(${$(t)} ${$(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const Wg = 0.35, _n = { height: 19, pad: 16, overhang: 8 };
function bt(t, e) {
  return Math.ceil(e.width(t, C.badge)) + _n.pad;
}
function tt(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function vt(t) {
  return 1 - (1 - Wg) * t.dim;
}
function Ye(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${$(t + r)} ${$(e)}H${$(t + n - r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + n)} ${$(e + r)}V${$(e + s - r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + n - r)} ${$(e + s)}H${$(t + r)}A${$(r)} ${$(r)} 0 0 1 ${$(t)} ${$(e + s - r)}V${$(e + r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + r)} ${$(e)}Z`;
}
function Ce(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Zn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Ft {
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
        q(s, 0);
        return;
      }
      const i = r.still ? Zn.still : Zn.start + Zn.grow * r.phase, a = n(i);
      D(s, "d", a.d), D(s, "transform", a.transform ?? null), q(s, (r.still ? Zn.alphaStill : Zn.alpha * (1 - r.phase)) * r.opacity);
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
    D(this.group, "transform", `${lt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && o.set(e.from, (o.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && o.set(e.to, (o.get(e.to) ?? 0) + e.p);
    for (const [r, i] of this.cache) o.has(r) || q(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (q(a.element, i), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        D(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), q(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Cn {
  constructor(e, n, s) {
    this.env = s, this.group = z(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = z(e, "g", {}, this.group), i = z(e, "rect", { class: "rv-badge-box", height: _n.height, y: -19 / 2, rx: _n.height / 2 }, r), a = z(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    D(this.group, "transform", lt(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        q(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = bt(o, this.env.measure));
      const c = n.align === "end" ? _n.overhang - a.width : -8;
      D(a.box, "x", c), D(a.box, "width", a.width), D(a.text, "x", c + a.width / 2), q(a.root, r);
    });
  }
}
function Le(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), z(t, "path", o, e);
}
function Vc(t, e) {
  const n = z(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Le(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), z(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Le(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Le(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      Le(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), Le(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Le(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      z(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Le(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Le(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Le(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Le(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      z(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Le(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      z(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Le(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      z(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Le(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      z(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function mo(t, e) {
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
      z(t, "circle", { r: 8, class: "rv-chip" }, n), Le(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      z(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Le(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      z(t, "circle", { r: 8, class: "rv-chip" }, n), Le(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function nn(t, e) {
  const n = z(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      z(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Le(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      z(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Le(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      z(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Le(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Gg(t) {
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
function Hg(t) {
  const e = z(t, "g", { class: "rv-chevron" });
  return z(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Le(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Ug = new Set("iljtf.,;:'|!()[]{} "), Bg = new Set("mwMW@%");
function Vg(t) {
  return t === " " || Ug.has(t) ? 0.3 : Bg.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Gs = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Vg(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function Xg(t) {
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
  if (!e) return Gs;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = Dg(r), a = `${i}\0${o}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(o).width;
      return s.set(a, l), l;
    }
  };
}
function Je(t, e, n, s) {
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
function Dt(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, n.width(o, e));
  return s;
}
class rt {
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
      for (this.current = e, this.lines = e === null ? [] : Je(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(z(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => Fg(s, this.lines[o] ?? ""));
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
          q(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        D(o, "x1", a - 1), D(o, "x2", a + i + 1), D(o, "y1", c), D(o, "y2", c), q(o, e);
      });
    }
  }
  opacity(e) {
    q(this.group, e);
  }
  fill(e) {
    D(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const xe = { length: 8, half: 4.6, back: 1 }, Ut = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Yg(t, e, n) {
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
function Jg(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * xe.length, y: n[3].y - s.y * xe.length }, n[2] = { x: n[2].x - s.x * xe.length * 0.5, y: n[2].y - s.y * xe.length * 0.5 });
  let o = "";
  e.forEach((m, b) => {
    b === 0 && (o += `M${$(m[0].x)} ${$(m[0].y)}`), o += `C${$(m[1].x)} ${$(m[1].y)} ${$(m[2].x)} ${$(m[2].y)} ${$(m[3].x)} ${$(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * (xe.length + xe.back), y: r.y - s.y * (xe.length + xe.back) }, a = { x: -s.y, y: s.x }, c = `M${$(r.x)} ${$(r.y)}L${$(i.x + a.x * xe.half)} ${$(i.y + a.y * xe.half)}L${$(i.x - a.x * xe.half)} ${$(i.y - a.y * xe.half)}Z`, l = Zg(t.segments, Ut.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, b) => {
    const g = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    g < u && (u = g, h = b);
  });
  const d = l[Math.max(0, h - 1)] ?? t.mid, f = l[Math.min(l.length - 1, h + 1)] ?? t.mid, p = new Tr(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Ar {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Jg(o), this.root = z(e, "g", { class: c, "data-id": s }, n), this.highlight = z(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = z(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: z(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: z(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new rt(e, this.root, "rv-edge-label", C.edgeLabel, a.measure)), this.extra = z(e, "g", {}, this.root), this.mark = new gt(e, this.root, Zt, (l, h) => ({ element: nn(l, h), dots: [] })), this.status = new gt(e, this.root, Sr, (l, h) => h === "active" ? { element: Hg(l), dots: [] } : h === "error" || h === "off" ? mo(l, h) : null);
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
      x: He(n.label.x, n.labelAside.x, s),
      y: He(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const o = e.visible * vt(e) * s;
    if (q(this.root, o), o <= 0) return;
    q(this.highlight, n);
    const r = tt(e.status, "active");
    Ce(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, D(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), D(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), D(m.line, "style", r > 0 ? `stroke-width: ${$((this.style === "data" ? Ut.dataWidth : Ut.width) + Ut.activeExtra * r)}px` : null), q(m.line, f), q(m.arrow, f));
    });
    const i = tt(e.mark, "removed"), a = this.labelRect(1 - tt(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Ce(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", g = this.labelBox?.textWidth ?? a.width, w = b ? a.x + c + (a.width - c - g) / 2 : a.x + c;
      m.set(d, { x: w, y: a.y, anchor: "start", width: g + 1, line: C.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + Ut.markInset, y: a.y + C.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? Ut.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(e.status, { x: h.x, y: h.y, scale: Ut.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(z(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Ut.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        q(d, 0);
        return;
      }
      D(d, "style", `stroke-width: ${$(p.still ? u.still : u.start + u.grow * p.phase)}px`), q(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ie = {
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
function ji(t, e) {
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
      const w = b.length > 0 ? Math.max(...b.map((M) => u.get(M) ?? 0)) + 1 : -1 / 0, k = g.length > 0 ? Math.min(...g.map((M) => u.get(M) ?? 0)) - 1 : 1 / 0;
      if (w > k) continue;
      const y = [...b.map((M) => (u.get(M) ?? 0) + 1), ...g.map((M) => (u.get(M) ?? 0) - 1)].sort((M, O) => M - O), x = y[Math.floor((y.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(k, Math.max(w, x)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function Xc(t, e = "units") {
  const n = t.nodes.map((_) => _.id), s = new Set(n), o = new Set(t.groups.map((_) => _.id)), r = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) r.set(_.id, e === "units" && _.group !== null && o.has(_.group) ? `g:${_.group}` : `n:${_.id}`);
  const i = t.edges.filter((_) => s.has(_.from) && s.has(_.to) && _.from !== _.to), a = [], c = /* @__PURE__ */ new Set();
  for (const _ of t.nodes) {
    const A = r.get(_.id);
    c.has(A) || (c.add(A), a.push(A));
  }
  const l = [];
  for (const _ of i) {
    const A = r.get(_.from), E = r.get(_.to);
    A !== E && l.push({ id: _.id, from: A, to: E });
  }
  const h = ji(a, l), u = /* @__PURE__ */ new Set();
  for (const _ of l)
    u.add(_.from), u.add(_.to);
  const d = a.filter((_) => !u.has(_));
  if (d.length > 1) {
    const _ = Math.max(0, ...[...h.rank].filter(([E]) => u.has(E)).map(([, E]) => E)) + 1, A = u.size > 0 ? _ : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((E, R) => h.rank.set(E, R % Math.max(1, A)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const A = t.nodes.filter((U) => r.get(U.id) === _).map((U) => U.id), E = new Set(A), R = i.filter((U) => E.has(U.from) && E.has(U.to)).map((U) => ({ id: U.id, from: U.from, to: U.to })), V = ji(A, R);
    let W = 0;
    for (const U of A) {
      const ue = V.rank.get(U) ?? 0;
      p.set(U, ue), W = Math.max(W, ue);
    }
    f.set(_, W + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const A = h.rank.get(_) ?? 0;
    m.set(A, Math.max(m.get(A) ?? 1, f.get(_) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), g = [];
  let w = 0;
  for (const _ of [...m.keys()].sort((A, E) => A - E))
    b.set(_, w), w > 0 && g.push(w), w += m.get(_) ?? 1;
  const k = /* @__PURE__ */ new Map();
  for (const _ of n) {
    const A = r.get(_);
    k.set(_, (b.get(h.rank.get(A) ?? 0) ?? 0) + (p.get(_) ?? 0));
  }
  const y = /* @__PURE__ */ new Set();
  for (const _ of i) (k.get(_.from) ?? 0) > (k.get(_.to) ?? 0) && y.add(_.id);
  const x = Math.max(0, w - 1);
  if (e === "units") return { rank: k, reversed: y, breaks: g, maxRank: x };
  const M = /* @__PURE__ */ new Map();
  for (const _ of t.nodes) {
    if (_.group === null || !o.has(_.group)) continue;
    const A = k.get(_.id) ?? 0, E = M.get(_.group);
    M.set(_.group, E ? [Math.min(E[0], A), Math.max(E[1], A)] : [A, A]);
  }
  const O = [];
  for (let _ = 1; _ <= x; _++) [...M.values()].some(([A, E]) => A < _ && _ <= E) || O.push(_);
  return { rank: k, reversed: y, breaks: O, maxRank: x };
}
function hn(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? j.nodeGap : n(t) || n(e) ? (j.nodeGap + j.dummyGap) / 2 : j.dummyGap;
}
function qg(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((v) => v.id));
  for (const { node: v, layer: P } of t.nodes) {
    const Z = e ? v.height : v.width, L = { key: `n:${v.id}`, kind: "node", layer: P, c: Z, m: e ? v.width : v.height, anchor: Z / 2, group: v.group !== null && o.has(v.group) ? v.group : null, node: v, pos: 0, offset: 0 };
    n.push(L), s.set(L.key, L);
  }
  for (const v of t.anchors) {
    const P = Math.max(j.thin, j.corridorShare * v.corridor), Z = { key: v.key, kind: "anchor", layer: v.layer, c: P, m: 0, anchor: P / 2, group: null, pos: 0, offset: 0, ...v.pin ? { pin: v.pin } : {} };
    n.push(Z), s.set(Z.key, Z);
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
    const P = s.get(v.from), Z = s.get(v.to);
    if (!P || !Z || P.layer >= Z.layer) continue;
    const L = v.edge, G = P.group, N = Z.group, F = P.layer, oe = Z.layer, he = (F + oe) / 2;
    let $e = F + 1;
    for (let fe = F + 1; fe < oe; fe += 2) Math.abs(fe - he) < Math.abs($e - he) && ($e = fe);
    const Ae = [P];
    let st = null, _t = null;
    const Fe = Math.max(j.lineHalf, j.corridorShare * 0.5 * L.corridor);
    for (let fe = F + 1; fe < oe; fe++) {
      let Be = null;
      const cn = G !== null ? r.get(G) : void 0, Wt = N !== null ? r.get(N) : void 0;
      if (G !== null && G === N) Be = G;
      else {
        const it = cn !== void 0 && fe <= cn.last, jn = Wt !== void 0 && fe >= Wt.first;
        it && jn ? Be = fe - F <= oe - fe ? G : N : it ? Be = G : jn && (Be = N);
      }
      let Et;
      if (fe === $e && v.labelled && L.label) {
        const it = L.labelGap + L.statusRoom;
        Et = e ? { key: `l:${L.id}`, kind: "label", layer: fe, c: L.label.height + it + Fe, m: L.label.width + 2 * j.labelPadMain, anchor: L.label.height + it, group: Be, pos: 0, offset: 0 } : { key: `l:${L.id}`, kind: "label", layer: fe, c: Fe + it + L.label.width, m: L.label.height + 2 * j.labelPadMain, anchor: Fe, group: Be, pos: 0, offset: 0 }, st = Et;
      } else {
        const it = Math.max(j.thin, j.corridorShare * L.corridor);
        Et = { key: `d:${L.id}:${String(fe)}`, kind: "dummy", layer: fe, c: it, m: 0, anchor: it / 2, group: Be, pos: 0, offset: 0 };
      }
      fe === $e && (_t = Et), n.push(Et), Ae.push(Et);
    }
    Ae.push(Z), a.push({ id: L.id, edge: L, elements: Ae, labelEl: st, midEl: _t ?? P });
  }
  const c = new Map(t.groups.map((v) => [v.id, v.labelWidth])), l = t.flip === !0 && !e, h = e || l ? 0 : j.groupHeader, u = l ? j.groupHeader : 0;
  if (!e)
    for (const [v, P] of r) {
      const Z = l ? a.some((G) => G.elements.some((N, F) => F + 1 < G.elements.length && N.layer === P.last && N.group === v && G.elements[F + 1].group !== v)) : a.some((G) => G.elements.some((N, F) => F > 0 && N.layer === P.first && N.group === v && G.elements[F - 1].group !== v)), L = l ? P.last : P.first;
      Z && n.push({ key: `t:${v}`, kind: "title", layer: L, c: c.get(v) ?? 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((v) => v.layer)), f = Math.max(...n.map((v) => v.layer));
  for (const [v, P] of r)
    for (let Z = P.first; Z <= P.last; Z++)
      n.some((L) => L.layer === Z && L.group === v) || n.push({ key: `h:${v}:${String(Z)}`, kind: "hold", layer: Z, c: 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const v of n) p[v.layer - d]?.push(v);
  const m = (v) => v - d, b = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), k = (v, P, Z) => {
    let L = w.get(v);
    L || (L = /* @__PURE__ */ new Map(), w.set(v, L)), L.set(P, Z);
  };
  for (const v of a)
    for (let P = 0; P + 1 < v.elements.length; P++) {
      const Z = v.elements[P], L = v.elements[P + 1];
      g.set(Z, [...g.get(Z) ?? [], L]), b.set(L, [...b.get(L) ?? [], Z]);
      const G = Z.kind !== "node" && L.kind !== "node" ? 8 : Z.kind !== "node" || L.kind !== "node" ? 2 : 1;
      k(Z, L, G), k(L, Z, G);
    }
  const y = t.nodes.map(({ node: v }) => s.get(`n:${v.id}`)).filter((v) => v !== void 0);
  tb(p, b, g, y, a);
  const x = /* @__PURE__ */ new Map();
  for (const [v, P] of r) x.set(v, { group: v, first: P.first, last: P.last, members: n.filter((Z) => Z.group === v), size: 0, top: 0 });
  sb(p, a, x, m), ob(a);
  for (const v of x.values()) rb(v, p, m, b, g, w, e, c.get(v.group) ?? 0);
  ib(p, x, b, g, w);
  const M = (v) => {
    if (v.group !== null) {
      const P = x.get(v.group);
      if (P) return P.top + v.offset;
    }
    return v.pos;
  };
  ab(a, p, m, x, M);
  const O = cb(a, M), _ = /* @__PURE__ */ new Map();
  for (const v of a) {
    const P = v.elements[0], Z = v.elements[v.elements.length - 1], L = [{ layer: P.layer, m: 0, c: O.get(`out:${v.id}`) ?? M(P) + P.anchor, el: P, side: "start" }];
    for (let G = 1; G + 1 < v.elements.length; G++) {
      const N = v.elements[G], F = M(N) + N.anchor;
      N.kind === "label" ? L.push({ layer: N.layer, m: 0, c: F, el: N, side: "start" }, { layer: N.layer, m: 0, c: F, el: N, side: "end" }) : L.push({ layer: N.layer, m: 0, c: F, el: N, side: "through" });
    }
    L.push({ layer: Z.layer, m: 0, c: O.get(`in:${v.id}`) ?? M(Z) + Z.anchor, el: Z, side: "end" });
    for (let G = 1; G < L.length; G++) {
      const N = L[G], F = L[G - 1];
      (N.el.kind === "dummy" && Math.abs(N.c - F.c) < j.snap || Math.abs(N.c - F.c) < 0.5) && (N.c = F.c);
    }
    for (let G = L.length - 2; G > 0; G--) {
      const N = L[G], F = L[G + 1];
      N.el.kind === "dummy" && Math.abs(N.c - F.c) < j.snap && (N.c = F.c);
    }
    for (let G = 1; G < L.length; G++) {
      const N = L[G], F = L[G - 1];
      N.el.kind === "node" && Math.abs(N.c - F.c) < 2 && (N.c = F.c);
    }
    _.set(v.id, L);
  }
  const A = [];
  for (const [v, P] of _)
    for (let Z = 0; Z + 1 < P.length; Z++) {
      const L = P[Z], G = P[Z + 1];
      L.layer === G.layer || Math.abs(L.c - G.c) < 0.5 || A.push({ chain: v, index: Z, layer: L.layer, a: L, b: G, lo: 0, hi: 0, lane: 0 });
    }
  const E = /* @__PURE__ */ new Map();
  for (const v of A) E.set(v.layer, [...E.get(v.layer) ?? [], v]);
  const R = /* @__PURE__ */ new Map(), V = (v, P) => v.el.kind === "node" ? P === "start" ? j.startClear : j.endClear : v.el.kind === "label" ? j.corner : 0;
  for (const [v, P] of E) {
    const Z = Kg(P.map((G) => [Math.min(G.a.c, G.b.c) - j.laneGap / 2, Math.max(G.a.c, G.b.c) + j.laneGap / 2]));
    let L = Math.max(...P.map((G) => V(G.a, "start") + V(G.b, "end"))) + 2 * j.corner + (Z - 1) * j.laneGap;
    for (const G of x.values())
      G.last === v && (L += j.groupPad + j.bendClear + u), G.first === v + 1 && (L += j.groupPad + j.bendClear + h);
    R.set(m(v + 1), L);
  }
  const W = p.map((v) => Math.max(0, ...v.map((P) => P.m))), U = /* @__PURE__ */ new Map(), ue = /* @__PURE__ */ new Map();
  for (const v of x.values())
    U.set(v.group, j.groupPad + h), ue.set(v.group, j.groupPad + u);
  const be = [...x.values()].map((v) => ({ ...v, first: m(v.first), last: m(v.last) })), se = [];
  for (const v of a) {
    const P = v.elements[0], Z = v.elements[v.elements.length - 1], L = v.edge.run ?? 0;
    L > 0 && P.kind === "node" && Z.kind === "node" && se.push({ a: m(P.layer), b: m(Z.layer), half: (P.m + Z.m) / 2, run: L });
  }
  let re = Zi(p, W, be, U, ue, e, R, se);
  if (e) {
    let v = !1;
    for (const P of be) {
      const Z = Ni(P, re, W, ue) - Li(P, re, W, U), L = (c.get(P.group) ?? 0) + 2 * j.groupPad;
      if (Z < L) {
        const G = (L - Z) / 2;
        U.set(P.group, (U.get(P.group) ?? 0) + G), ue.set(P.group, (ue.get(P.group) ?? 0) + G), v = !0;
      }
    }
    v && (re = Zi(p, W, be, U, ue, e, R, se));
  }
  const Q = (v) => re[m(v.layer)] ?? 0, ae = /* @__PURE__ */ new Map();
  for (const v of y) ae.set(v.node?.id ?? v.key, { m: Q(v) - v.m / 2, c: M(v), mw: v.m, cw: v.c });
  const B = /* @__PURE__ */ new Map();
  for (const v of be) {
    const P = Li(v, re, W, U), Z = Ni(v, re, W, ue);
    let L = 1 / 0, G = -1 / 0;
    for (const he of v.members) {
      if (he.kind === "hold" || he.kind === "title") continue;
      const $e = re[m(he.layer)] ?? 0;
      L = Math.min(L, $e - he.m / 2), G = Math.max(G, $e + he.m / 2);
    }
    let N = L === 1 / 0 ? P : L - j.groupPad - h, F = G === -1 / 0 ? Z : G + j.groupPad + u;
    const oe = e ? (c.get(v.group) ?? 0) + 2 * j.groupPad : 0;
    if (F - N < oe) {
      const he = (oe - (F - N)) / 2;
      N = Math.max(P, N - he), F = Math.min(Z, Math.max(F + he, N + oe));
    }
    B.set(v.group, { m: N, c: v.top, mw: F - N, cw: v.size });
  }
  for (const v of _.values())
    for (const P of v) {
      const Z = P.el, L = Q(Z), G = Z.node?.attach, N = P.c - M(Z);
      Z.kind === "node" ? P.m = P.side === "start" ? L + Z.m / 2 - (G?.far(N, Z.c) ?? 0) : L - Z.m / 2 + (G?.near(N, Z.c) ?? 0) : Z.kind === "label" ? P.m = P.side === "start" ? L - Z.m / 2 : L + Z.m / 2 : P.m = L;
    }
  const J = /* @__PURE__ */ new Map();
  for (const v of a) for (const P of v.elements) P.kind !== "node" && J.set(P, v.id);
  const Se = [...B.values()];
  for (const v of A) {
    const P = Math.min(v.a.c, v.b.c) - j.bendClear, Z = Math.max(v.a.c, v.b.c) + j.bendClear, L = (F, oe) => oe > P && F < Z;
    let G = v.a.m, N = v.b.m;
    v.a.el.kind === "node" ? G = Q(v.a.el) + v.a.el.m / 2 + j.startClear : v.a.el.kind === "label" && (G = v.a.m + j.corner), v.b.el.kind === "node" ? N = Q(v.b.el) - v.b.el.m / 2 - j.endClear : v.b.el.kind === "label" && (N = v.b.m - j.corner);
    for (const F of p[m(v.a.layer)] ?? [])
      F === v.a.el || F.kind !== "node" && F.kind !== "label" || J.get(F) === v.chain || L(M(F), M(F) + F.c) && (G = Math.max(G, Q(F) + F.m / 2 + j.bendClear));
    for (const F of p[m(v.b.layer)] ?? [])
      F === v.b.el || F.kind !== "node" && F.kind !== "label" || J.get(F) === v.chain || L(M(F), M(F) + F.c) && (N = Math.min(N, Q(F) - F.m / 2 - j.bendClear));
    for (const F of Se) {
      if (!L(F.c, F.c + F.cw)) continue;
      const oe = F.m, he = F.m + F.mw;
      oe > v.a.m && oe < v.b.m && (N = Math.min(N, oe - j.bendClear)), he > v.a.m && he < v.b.m && (G = Math.max(G, he + j.bendClear));
    }
    if (N - G < 2) {
      const F = (re[m(v.a.layer)] ?? 0) + (W[m(v.a.layer)] ?? 0) / 2, oe = (re[m(v.b.layer)] ?? 0) - (W[m(v.b.layer)] ?? 0) / 2, he = Math.min(v.b.m - 1, Math.max(v.a.m + 1, (F + oe) / 2));
      G = he - 1, N = he + 1;
    }
    v.lo = G, v.hi = N;
  }
  for (const v of E.values()) Qg(v);
  const ee = /* @__PURE__ */ new Map();
  for (const v of a) {
    const P = _.get(v.id) ?? [], Z = /* @__PURE__ */ new Map();
    for (const Fe of A) Fe.chain === v.id && Z.set(Fe.index, Fe.lane);
    const L = [];
    P.forEach((Fe, fe) => {
      L.push({ m: Fe.m, c: Fe.c });
      const Be = Z.get(fe), cn = P[fe + 1];
      Be !== void 0 && cn && L.push({ m: Be, c: Fe.c }, { m: Be, c: cn.c });
    });
    const G = Es(_s(L));
    let N = null, F = null;
    const oe = v.edge.label;
    if (oe && v.labelEl) {
      const Fe = Q(v.labelEl), fe = M(v.labelEl) + v.labelEl.anchor;
      e ? (N = { m: Fe - oe.width / 2, c: fe - v.edge.labelGap - oe.height, mw: oe.width, cw: oe.height }, F = { ...N, c: N.c - v.edge.statusRoom }) : (N = { m: Fe - oe.height / 2, c: fe + v.edge.labelGap, mw: oe.height, cw: oe.width }, F = { ...N, c: N.c + v.edge.statusRoom });
    }
    const he = P[0], $e = P[P.length - 1], Ae = v.midEl, st = P.find((Fe) => Fe.el === Ae), _t = Ae === v.elements[0] || !st ? { m: he.m, c: he.c } : { m: Q(Ae), c: st.c };
    ee.set(v.id, { cubics: G, first: { m: he.m, c: he.c }, last: { m: $e.m, c: $e.c }, label: N, labelAside: F, mid: _t });
  }
  let ce = 1 / 0, S = -1 / 0, H = 1 / 0, te = -1 / 0;
  const K = (v) => {
    ce = Math.min(ce, v.m), S = Math.max(S, v.m + v.mw), H = Math.min(H, v.c), te = Math.max(te, v.c + v.cw);
  };
  for (const v of ae.values()) K(v);
  for (const v of B.values()) K(v);
  for (const v of ee.values()) {
    for (const P of v.cubics) for (const Z of P) K({ m: Z.m, c: Z.c, mw: 0, cw: 0 });
    v.label && K(v.label), v.labelAside && K(v.labelAside);
  }
  for (const v of p) for (const P of v) P.kind === "anchor" && K({ m: Q(P), c: M(P), mw: 0, cw: P.c });
  return ce === 1 / 0 && (ce = 0, S = 0, H = 0, te = 0), { nodes: ae, groups: B, chains: ee, extent: { m0: ce, m1: S, c0: H, c1: te } };
}
function Kg(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function Qg(t) {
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
function _s(t) {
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
function Li(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function Ni(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function Zi(t, e, n, s, o, r, i, a = []) {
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
function eb(t, e, n) {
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
function Di(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += eb(t, e, s);
  return n;
}
function ms(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function tb(t, e, n, s, o) {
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
  for (let p = 0; p < t.length; p++) t[p] = Fi(t[p] ?? [], h, c);
  let u = t.map((p) => p.slice()), d = Di(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((x, M) => b.set(x, y.length > 1 ? M / (y.length - 1) : 0.5));
    const g = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const y of g) {
      const x = t[y] ?? [], M = (_) => {
        const E = ((m ? e.get(_) : n.get(_)) ?? []).map((R) => b.get(R)).filter((R) => R !== void 0);
        return E.length === 0 ? b.get(_) ?? 0 : E.reduce((R, V) => R + V, 0) / E.length;
      }, O = new Map(x.map((_) => [_, M(_)]));
      t[y] = Fi(x, (_) => O.get(_) ?? 0, c), t[y]?.forEach((_, A, E) => b.set(_, E.length > 1 ? A / (E.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((x, M) => w.set(x, y.length > 1 ? M / (y.length - 1) : 0.5));
    l((y) => w.get(y) ?? 0), nb(t, e, n);
    const k = Di(t, n);
    k < d ? (d = k, u = t.map((y) => y.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = u[p] ?? [];
}
function nb(t, e, n) {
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
function Fi(t, e, n) {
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
function sb(t, e, n, s) {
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
function Yc(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(j.portEdge, n.nearStart), Math.max(j.portEdge, n.nearEnd)] : [Math.max(j.portEdge, n.farStart), Math.max(j.portEdge, n.farEnd)] : [j.portEdge, j.portEdge];
}
function Jc(t, e) {
  return Math.max(j.portGap, Math.min(j.portCorridorMax, t + e));
}
function ob(t) {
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
      const [l, h] = Yc(s.node, i), u = Math.max(0, ...a);
      r = Math.max(r, l + h + (c - 1) * Jc(u, u) + (c > 1 ? 0 : 2 * j.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function rb(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter((k) => c.has(k)));
  for (const w of l) {
    let k = 0;
    w.forEach((y, x) => {
      x > 0 && (k += hn(w[x - 1], y)), y.offset = k, k += y.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const k = w % 2 === 0 ? l : l.slice().reverse();
    for (const y of k)
      y.forEach((x, M) => {
        if (x.kind === "title") return;
        const O = [...s.get(x) ?? [], ...o.get(x) ?? []].filter((W) => c.has(W));
        let _ = x.offset;
        if (O.length > 0) {
          let W = 0, U = 0;
          for (const ue of O) {
            const be = r.get(x)?.get(ue) ?? 1;
            W += be * (ue.offset + ue.anchor), U += be;
          }
          _ = W / U - x.anchor;
        }
        const A = y[M - 1], E = y[M + 1], R = A ? A.offset + A.c + hn(A, x) : -1 / 0, V = E ? E.offset - x.c - hn(x, E) : 1 / 0;
        x.offset = Math.min(Math.max(_, R), Math.max(R, V));
      });
  }
  const h = l.find((w) => w.some((k) => k.kind === "title")), u = h?.find((w) => w.kind === "title");
  if (h && u) {
    const w = t.members.filter((x) => x.kind !== "hold" && x.kind !== "title");
    u.offset = w.length > 0 ? Math.min(...w.map((x) => x.offset)) : 0;
    let k = u.offset + u.c, y = u;
    for (const x of h)
      x === u || x.kind === "hold" || (x.offset = Math.max(x.offset, k + hn(y, x)), k = x.offset + x.c, y = x);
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
function ib(t, e, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const g of e.values()) {
    const w = { kind: "block", block: g, top: 0 };
    r.push(w);
    for (const k of g.members) i.set(k, w);
  }
  for (const g of t)
    for (const w of g) {
      if (i.has(w)) continue;
      const k = { kind: "el", el: w, top: 0 };
      r.push(k), i.set(w, k);
    }
  const a = (g) => g.kind === "el" ? g.el.c : g.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const g of r)
    c.set(g, /* @__PURE__ */ new Map()), l.set(g, /* @__PURE__ */ new Map());
  for (const g of t)
    for (let w = 0; w + 1 < g.length; w++) {
      const k = g[w], y = g[w + 1], x = i.get(k), M = i.get(y);
      if (x === M) continue;
      const O = x.kind === "block" || M.kind === "block" ? j.blockGap : hn(k, y), _ = l.get(x)?.get(M) ?? -1 / 0;
      O > _ && (l.get(x)?.set(M, O), c.get(M)?.set(x, O));
    }
  const h = new Map(r.map((g) => [g, c.get(g)?.size ?? 0])), u = r.filter((g) => h.get(g) === 0), d = [];
  for (; u.length > 0; ) {
    const g = u.shift();
    d.push(g);
    for (const w of l.get(g)?.keys() ?? []) {
      const k = (h.get(w) ?? 0) - 1;
      h.set(w, k), k === 0 && u.push(w);
    }
  }
  if (d.length < r.length) {
    const g = new Set(d);
    for (const w of r) g.has(w) || d.push(w);
  }
  for (const g of d) {
    let w = 0;
    for (const [k, y] of c.get(g) ?? []) w = Math.max(w, k.top + a(k) + y);
    g.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [g, w] of i) f.set(g, w.kind === "block" ? g.offset + g.anchor : g.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const g of r) {
    const w = [], k = g.kind === "el" ? [g.el] : g.block.members;
    for (const y of k)
      for (const x of [...n.get(y) ?? [], ...s.get(y) ?? []]) {
        const M = i.get(x);
        !M || M === g || w.push({ own: f.get(y) ?? 0, other: M, otherRel: f.get(x) ?? 0, w: o.get(y)?.get(x) ?? 1 });
      }
    p.set(g, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of r) m.set(g, { preds: [...c.get(g) ?? []], succs: [...l.get(g) ?? []] });
  const b = d.slice().reverse();
  for (let g = 0; g < 60; g++) {
    const w = g % 2 === 0 ? d : b;
    let k = 0;
    for (const y of w) {
      const x = p.get(y) ?? [];
      if (x.length === 0) continue;
      let M = 0, O = 0;
      for (const W of x)
        M += W.w * (W.other.top + W.otherRel - W.own), O += W.w;
      const _ = M / O;
      let A = -1 / 0, E = 1 / 0;
      const R = m.get(y);
      for (const [W, U] of R?.preds ?? []) A = Math.max(A, W.top + a(W) + U);
      for (const [W, U] of R?.succs ?? []) E = Math.min(E, W.top - a(y) - U);
      A > E && (E = A);
      const V = Math.min(Math.max(_, A), E);
      k = Math.max(k, Math.abs(V - y.top)), y.top = V;
    }
    if (k < 0.05 && g > 4) break;
  }
  for (const g of r)
    g.kind === "el" ? g.el.pos = g.top : g.block.top = g.top;
}
function ab(t, e, n, s, o) {
  const r = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top + u.size + j.blockGap : o(l) + l.c + hn(l, h);
  }, i = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top - j.blockGap : o(l) - hn(h, l);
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
function cb(t, e) {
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
      c.sort((O, _) => O.other - _.other || O.key.localeCompare(_.key));
      const l = e(r), [h, u] = Yc(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : r.c - u), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), b = c.length;
      if (b === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const g = [];
      for (let O = 0; O + 1 < b; O++) g.push(Math.max(j.portSpread, Jc(c[O].corridor, c[O + 1].corridor)));
      const w = g.reduce((O, _) => O + _, 0), k = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, y = w * k;
      let x = m - y / 2;
      x < f && (x = f), x + y > p && (x = Math.max(f, p - y));
      let M = x;
      c.forEach((O, _) => {
        n.set(O.key, M), M += (g[_] ?? 0) * k;
      });
    }
  return n;
}
function Wi(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const gs = 0.5523;
function Es(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const o = t[s], r = t[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(Wi(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(j.corner, a / 2, c / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, u = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Wi(n, d)), l > 0.01 && e.push([d, { m: d.m + h.m * l * gs, c: d.c + h.c * l * gs }, { m: f.m - u.m * l * gs, c: f.c - u.c * l * gs }, f]), n = f;
  }
  return e;
}
function Yo(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function lb(t) {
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
function Jo(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map((S) => S.id)), i = t.edges.filter((S) => o.has(S.from) && o.has(S.to) && S.from !== S.to).map((S) => {
    const H = e.reversed.has(S.id), te = H ? S.to : S.from, K = H ? S.from : S.to;
    return { edge: S, u: te, v: K, reversed: H, bu: Yo(n, e.rank.get(te) ?? 0), bv: Yo(n, e.rank.get(K) ?? 0) };
  }), a = i.filter((S) => S.bu !== S.bv), c = (S) => S.bv === S.bu + 1, l = [];
  n.bands.forEach(([S, H], te) => {
    const K = a.some((N) => N.bv === te) ? 1 : 0, v = { right: s, flip: n.bands.length > 1 && te % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, P = /* @__PURE__ */ new Set();
    for (const N of t.nodes) {
      const F = e.rank.get(N.id) ?? 0;
      F < S || F > H || (P.add(N.id), v.nodes.push({ node: N, layer: 2 * (F - S + K) }));
    }
    const Z = new Set(t.nodes.filter((N) => P.has(N.id) && N.group !== null).map((N) => N.group));
    v.groups = t.groups.filter((N) => Z.has(N.id) || te === 0 && !t.nodes.some((F) => F.group === N.id));
    const L = 2 * (H - S + K + 1), G = (N) => 2 * ((e.rank.get(N) ?? 0) - S + K);
    for (const N of i)
      if (N.bu === te && N.bv === te) v.edges.push({ edge: N.edge, from: `n:${N.u}`, to: `n:${N.v}`, labelled: !0 });
      else if (N.bu === te) {
        const F = `x:${N.edge.id}`, oe = c(N);
        v.anchors.push({ key: F, layer: oe ? G(N.u) + 2 : L, corridor: N.edge.corridor, ...oe ? { pin: "last" } : {} }), v.edges.push({ edge: N.edge, from: `n:${N.u}`, to: F, labelled: !0 });
      } else if (N.bv === te) {
        const F = `e:${N.edge.id}`, oe = c(N);
        v.anchors.push({ key: F, layer: oe ? G(N.v) - 2 : 0, corridor: N.edge.corridor, ...oe ? { pin: "first" } : {} }), v.edges.push({ edge: N.edge, from: F, to: `n:${N.v}`, labelled: !1 });
      }
    l.push(qg(v));
  });
  const h = n.bands.length > 1;
  for (let S = 1; S < l.length; S += 2) h && (l[S] = lb(l[S]));
  const u = (S) => S % 2 === 0 ? "high" : "low", d = (S) => S % 2 === 0 ? "low" : "high", f = (S) => u(S.bu) === d(S.bv) && !c(S), p = Math.min(j.gutterLaneMax, Math.max(j.laneGap, ...a.map((S) => j.corridorShare * S.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const S of a) {
    if (f(S)) continue;
    const H = S.bv - 1;
    m.set(H, [...m.get(H) ?? [], S]);
  }
  const b = Math.max(0, ...l.map((S) => S.extent.m1 - S.extent.m0)), g = [];
  let w = 0;
  l.forEach((S, H) => {
    const te = H % 2 === 1 && h ? b - S.extent.m1 : -S.extent.m0;
    g.push({ dm: te, dc: w - S.extent.c0 });
    const K = m.get(H)?.length ?? 0;
    w += S.extent.c1 - S.extent.c0 + 2 * j.gutterPad + Math.max(0, K - 1) * p;
  });
  const k = (S, H) => ({ m: H.m + (g[S]?.dm ?? 0), c: H.c + (g[S]?.dc ?? 0) }), y = (S, H) => ({ ...H, m: H.m + (g[S]?.dm ?? 0), c: H.c + (g[S]?.dc ?? 0) }), x = (S) => {
    const H = l[S.bu]?.chains.get(S.edge.id);
    return H ? k(S.bu, H.last) : { m: 0, c: 0 };
  }, M = (S) => {
    const H = l[S.bv]?.chains.get(S.edge.id);
    return H ? k(S.bv, H.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const S of ["high", "low"]) {
    const H = a.filter((K) => !c(K) && (u(K.bu) === S || d(K.bv) === S)), te = (K) => f(K) ? Math.abs(M(K).c - x(K).c) : 1 / 0;
    H.sort((K, v) => te(K) - te(v) || x(K).c - x(v).c || K.edge.id.localeCompare(v.edge.id)), H.forEach((K, v) => O.set(`${S}|${K.edge.id}`, S === "high" ? b + j.lanePad + v * j.laneGap : -20 - v * j.laneGap));
  }
  const _ = /* @__PURE__ */ new Map();
  for (const [S, H] of m) {
    const te = (Z) => c(Z) ? Math.abs(M(Z).m - x(Z).m) : 1e9 + x(Z).c, K = H.slice().sort((Z, L) => te(L) - te(Z) || Z.edge.id.localeCompare(L.edge.id)), v = l[S], P = (g[S]?.dc ?? 0) + (v?.extent.c1 ?? 0) + j.gutterPad;
    K.forEach((Z, L) => _.set(Z, P + (K.length - 1 - L) * p));
  }
  const A = (S) => s ? { x: S.m, y: S.c } : { x: S.c, y: S.m }, E = (S) => s ? { x: S.m, y: S.c, width: S.mw, height: S.cw } : { x: S.c, y: S.m, width: S.cw, height: S.mw }, R = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map(), U = /* @__PURE__ */ new Map();
  l.forEach((S, H) => {
    for (const [te, K] of S.nodes) {
      const v = y(H, K);
      R.set(te, E(v));
      const P = e.rank.get(te) ?? 0, Z = U.get(P);
      U.set(P, Z ? { m0: Math.min(Z.m0, v.m), m1: Math.max(Z.m1, v.m + v.mw), c0: Math.min(Z.c0, v.c), c1: Math.max(Z.c1, v.c + v.cw) } : { m0: v.m, m1: v.m + v.mw, c0: v.c, c1: v.c + v.cw });
    }
    for (const [te, K] of S.groups) {
      const v = E(y(H, K));
      V.has(te) || V.set(te, v), W.set(te, [...W.get(te) ?? [], v]);
    }
  });
  const ue = (S, H) => H.map((te) => k(S, te)), be = /* @__PURE__ */ new Map();
  for (const S of i) {
    const H = l[S.bu]?.chains.get(S.edge.id);
    if (!H) continue;
    let te = H.cubics.map((F) => ue(S.bu, F)), K = k(S.bu, H.mid);
    const v = H.label ? y(S.bu, H.label) : null, P = H.labelAside ? y(S.bu, H.labelAside) : null;
    if (S.bu !== S.bv) {
      const F = l[S.bv]?.chains.get(S.edge.id);
      if (!F) continue;
      const oe = k(S.bu, H.last), he = k(S.bv, F.first), $e = O.get(`${u(S.bu)}|${S.edge.id}`) ?? b;
      if (c(S)) {
        const Ae = _.get(S) ?? (oe.c + he.c) / 2;
        te.push(...Es(_s([oe, { m: oe.m, c: Ae }, { m: he.m, c: Ae }, he]))), H.label || (K = { m: (oe.m + he.m) / 2, c: Ae });
      } else if (f(S))
        te.push(...Es(_s([oe, { m: $e, c: oe.c }, { m: $e, c: he.c }, he]))), H.label || (K = { m: $e, c: (oe.c + he.c) / 2 });
      else {
        const Ae = O.get(`${d(S.bv)}|${S.edge.id}`) ?? 0, st = _.get(S) ?? oe.c;
        te.push(...Es(_s([oe, { m: $e, c: oe.c }, { m: $e, c: st }, { m: Ae, c: st }, { m: Ae, c: he.c }, he]))), H.label || (K = { m: $e, c: (oe.c + st) / 2 });
      }
      te.push(...F.cubics.map((Ae) => ue(S.bv, Ae)));
    }
    if (S.reversed && (te = te.slice().reverse().map((F) => [F[3], F[2], F[1], F[0]])), te.length === 0) continue;
    const Z = te.map((F) => F.map(A)), L = Z[Z.length - 1];
    let G = { x: L[3].x - L[2].x, y: L[3].y - L[2].y };
    Math.hypot(G.x, G.y) < 0.01 && (G = { x: L[3].x - L[0].x, y: L[3].y - L[0].y });
    const N = Math.hypot(G.x, G.y) || 1;
    be.set(S.edge.id, {
      id: S.edge.id,
      segments: Z,
      mid: A(K),
      axis: s ? "horizontal" : "vertical",
      label: v ? E(v) : null,
      labelAside: P ? E(P) : null,
      start: Z[0][0],
      end: L[3],
      endDirection: { x: G.x / N, y: G.y / N }
    });
  }
  let se = 1 / 0, re = 1 / 0, Q = -1 / 0, ae = -1 / 0;
  const B = (S) => {
    se = Math.min(se, S.x), re = Math.min(re, S.y), Q = Math.max(Q, S.x + S.width), ae = Math.max(ae, S.y + S.height);
  };
  for (const S of R.values()) B(S);
  for (const S of W.values()) for (const H of S) B(H);
  for (const S of be.values()) {
    S.label && B(S.label), S.labelAside && B(S.labelAside);
    for (const H of S.segments) for (const te of H) B({ x: te.x, y: te.y, width: 0, height: 0 });
  }
  se === 1 / 0 && (se = 0, re = 0, Q = 0, ae = 0);
  const J = j.margin - se, Se = j.margin - re, ee = (S) => ({ x: S.x + J, y: S.y + Se, width: S.width, height: S.height }), ce = (S) => ({ x: S.x + J, y: S.y + Se });
  for (const [S, H] of R) R.set(S, ee(H));
  for (const [S, H] of V) V.set(S, ee(H));
  for (const [S, H] of W) W.set(S, H.map(ee));
  for (const [S, H] of be)
    be.set(S, {
      ...H,
      segments: H.segments.map((te) => te.map(ce)),
      mid: ce(H.mid),
      label: H.label ? ee(H.label) : null,
      labelAside: H.labelAside ? ee(H.labelAside) : null,
      start: ce(H.start),
      end: ce(H.end)
    });
  return {
    layout: { direction: t.direction, width: Q - se + 2 * j.margin, height: ae - re + 2 * j.margin, nodes: R, groups: V, groupParts: W, edges: be, bands: n.bands.length },
    rankExtent: U
  };
}
function qo(t, e, n) {
  const s = ie.height - 2 * ie.pad, o = ie.height * n - 2 * ie.pad;
  return Math.min(ie.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function hb(t, e) {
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
function ub(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (y, x) => {
    let M = 1 / 0, O = -1 / 0, _ = 1 / 0, A = -1 / 0;
    for (let E = y; E <= x; E++) {
      const R = t.rankExtent.get(E);
      R && (M = Math.min(M, R.m0), O = Math.max(O, R.m1), _ = Math.min(_, R.c0), A = Math.max(A, R.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: O - M, cross: A - _ };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = i(0, e.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (y, x) => o ? qo(y, x, r) : qo(x, y, r), p = new Set(n.nodes.map((y) => y.id)), m = new Map(n.nodes.map((y) => [y.id, y.group])), b = n.edges.filter((y) => p.has(y.from) && p.has(y.to) && y.from !== y.to), g = f(c, l), w = [], k = (y, x) => {
    if (!x) return !0;
    const M = j.foldTie;
    return y.zoom > x.zoom * M ? !0 : x.zoom > y.zoom * M ? !1 : y.wraps !== x.wraps ? y.wraps < x.wraps : y.inner !== x.inner ? y.inner < x.inner : y.plan.bands.length < x.plan.bands.length;
  };
  for (const y of hb(e, (x, M) => i(x, M).main)) {
    let x = 0, M = 0;
    for (const [R, V] of y.bands) {
      const W = i(R, V);
      x = Math.max(x, W.main), M += W.cross + d * j.bandSlack;
    }
    const O = y.bands.length;
    M += d * (1 - j.bandSlack) + (O - 1) * (2 * j.gutterPad + j.laneGap), x += u + 2 * j.lanePad + 2 * j.laneGap;
    const _ = (R) => Yo(y, e.rank.get(R) ?? 0);
    let A = 0, E = 0;
    for (const R of b) {
      if (_(R.from) === _(R.to)) continue;
      A++;
      const V = m.get(R.from) ?? null;
      V !== null && V === (m.get(R.to) ?? null) && E++;
    }
    w.push({ plan: y, zoom: f(x, M), wraps: A, inner: E });
  }
  return w.sort((y, x) => k(y, x) ? -1 : k(x, y) ? 1 : 0), w.filter((y) => y.zoom > g * j.foldEstimateSlack).slice(0, j.foldTry).map((y) => ({ plan: y.plan, zoom: y.zoom }));
}
function db(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function fb(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function pb(t) {
  const e = db(t);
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
        const b = f[m - 1], g = f[m], w = Math.min(b.x, g.x), k = Math.max(b.x, g.x), y = Math.min(b.y, g.y), x = Math.max(b.y, g.y);
        for (let M = 1; M < p.length; M++) {
          const O = p[M - 1], _ = p[M];
          Math.max(O.x, _.x) < w || Math.min(O.x, _.x) > k || Math.max(O.y, _.y) < y || Math.min(O.y, _.y) > x || fb(b, g, O, _) && i++;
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
function mb(t) {
  return t.length + j.scoreLong * t.long + j.scoreCrossing * t.crossings + j.scoreSplit * t.split + j.scoreEmptyFrame * t.emptyFrame;
}
function gb(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? j.readableDefault, s = (c) => qo(c.width, c.height, e), o = t.nodes.length > j.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, h) => {
    const u = pb(c);
    i.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: mb(u) });
  };
  for (const c of r) {
    const l = Xc(t, c), h = Jo(t, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = ub(h, l, t), f = t.nodes.length <= j.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / j.textMuchSmaller || a(Jo(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function bb(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * j.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * j.scoreTie + j.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / j.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function vb(t) {
  if (t.aspect === void 0) {
    const s = Xc(t);
    return Jo(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? j.readableDefault, n = gb(t);
  return (bb(n, e) ?? n[0]).layout;
}
function yb(t) {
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
const we = {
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
}, Yt = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Hs(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function wb(t, e) {
  const n = Hs(t, e, "sublabel");
  return n.length > 0 && n.every(Uc) ? C.sublabelMono : C.sublabel;
}
function qc(t, e, n) {
  return t * C.label.line + (e > 0 ? we.subGap + e * n.line : 0);
}
function xb(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = yb(o), i = wb(t, e), a = Hs(t, e, "label"), c = Hs(t, e, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const O of a) {
    const _ = Je(O, C.label, we.maxText, n);
    h = Math.max(h, _.length), l = Math.max(l, Dt(_, C.label, n));
  }
  for (const O of c) {
    const _ = Je(O, i, we.maxText, n);
    u = Math.max(u, _.length), l = Math.max(l, Dt(_, i, n));
  }
  l = Math.ceil(l);
  const d = qc(h, u, i), f = r !== "person", p = f ? we.glyph + we.glyphGap : 0;
  let m = we.padX, b = we.padX, g = we.padY, w = we.padY;
  r === "cylinder" ? (g = we.capRy * 2 + 7, w = 9) : r === "pipe" ? (m = we.pipeRx * 2 + 6, b = we.pipeRx + 12) : r === "cloud" ? (m = 22, b = 22, g = 15, w = 15) : r === "page" ? b = we.padX + 4 : r === "person" && (g = 8 + we.figure + 6, w = 6, m = 8, b = 8);
  let k = m + p + l + b, y = g + d + w;
  r === "person" ? k = Math.max(k, 76) : k = Math.max(k, we.minWidth), r !== "person" && (y = Math.max(y, we.minHeight + (r === "cylinder" ? 8 : 0))), k = Math.ceil(k / 2) * 2, y = Math.ceil(y / 2) * 2;
  const x = p + l, M = r === "person" ? (k - l) / 2 : m + (k - m - b - x) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: k,
    height: y,
    glyph: f,
    textX: r === "person" ? k / 2 : M + p,
    textTop: g,
    textBottom: y - w,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function kb(t, e, n) {
  const s = Hs(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const h = l.set?.[e]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const h = Je(l, C.edgeLabel, Yt.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, Dt(h, C.edgeLabel, n));
  }
  const c = o ? Yt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * C.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? Yt.statusRoom : 0 };
}
const We = {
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
}, Ve = {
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
}, qe = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, wn = 11, Gi = 3, bs = 6, Eo = { mark: 24, badgeGap: 16, end: 8 }, Hi = 13, Xe = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Kc = Math.min(C.label.size, C.edgeLabel.size, C.groupLabel.size, C.packet.size, C.frameTitle.size, C.stubName.size), $b = ie.minText / Kc, Ui = 1.25, Ko = 16 / 9;
function Bi(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Ko) / Math.log(Ui));
  return Ko * Ui ** Math.max(-8, Math.min(8, e));
}
const qn = C.stubName;
function Rr(t, e, n) {
  const s = e === "error" ? Xe.errorRoom : 0;
  return t === null ? (e === "event" ? Xe.eventDot : Xe.dotWidth) + s : Math.ceil(n.width(t, C.packet)) + Xe.pad + s;
}
function Mb(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = Rr(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? r : Xe.height) + 2 * Xe.clear + Xe.travel;
          n.set(a, { across: Math.max(l.across, Xe.height / 2 + Xe.clear), along: Math.max(l.along, r / 2 + Xe.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function vs(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Sb(t, e) {
  const n = e - 2 * qe.side, s = Math.max(2, Math.round(n / qe.bumpWidth)), o = n / s;
  if (t < qe.side || t > e - qe.side) return qe.base;
  const r = Math.min(s - 1, Math.floor((t - qe.side) / o)), i = qe.side + (r + 0.5) * o, a = o * qe.bumpRadius, c = qe.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function Vi(t, e) {
  const n = e - qe.base, s = n * qe.lobe, o = (e + qe.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? qe.side : Math.max(0, qe.side + r - Math.sqrt(s * s - i * i));
}
function _b(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => vs(s - o / 2, o / 2, we.capRy), far: (s, o) => vs(s - o / 2, o / 2, we.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => vs(s - o / 2, o / 2, we.pipeRx), far: (s, o) => vs(s - o / 2, o / 2, we.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Ve.headCy - Ve.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Ve.shoulderTop ? n / 2 - Ve.headR - 1 : o <= Ve.shoulderBottom ? n / 2 - Ve.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Ve.shoulderTop + Ve.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, Vi(s, o) - 1), far: (s, o) => Math.max(0, Vi(s, o) - 1), centre: (s) => (s + qe.base) / 2 } : { near: (s) => Math.max(0, Sb(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Eb(t, e) {
  const n = t.width;
  return e ? () => [Ve.figureTop + Ve.portInset, Ve.shoulderBottom - Ve.portInset] : (s, o) => s === "near" ? [o / 2 - Ve.shoulderHalf + Ve.portInset, o / 2 + Ve.shoulderHalf - Ve.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function Qc(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, bt(r, n));
  return s;
}
function zb(t, e, n, s) {
  const o = Qc(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: wn, nearEnd: wn, farStart: o > 0 ? Hi : bs, farEnd: r ? wn : bs } : { nearStart: wn + Gi, nearEnd: o > 0 ? Math.max(Hi, o - _n.overhang + Gi) : bs, farStart: wn, farEnd: r ? wn : bs };
}
function Ob(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, bt(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, C.groupLabel));
  return Math.ceil(a + (i ? Eo.mark : 0) + (r > 0 ? r + Eo.badgeGap : 0) + Eo.end);
}
function el(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function Tb(t, e, n, s) {
  let o = 0;
  for (const r of el(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const Us = " › ";
function Ab(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Rb(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, xb(t, a.id, e)), a.type === "edge") {
      const c = kb(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = Mb(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: $b,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = t.get(u)?.group ?? null, p = { id: u, width: d?.width ?? we.minWidth, height: d?.height ?? we.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = _b(d, l), b = d.shape === "person" ? Eb(d, l) : void 0;
        return { ...p, reserve: zb(t, d, l, e), ...m ? { attach: m } : {}, ...b ? { span: b } : {} };
      }),
      edges: c.edges.map((u) => t.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = r.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: Yt.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((u) => ({ id: u, labelWidth: Ob(t, u, e) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function tl(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = Rb(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, b] of r) i.set(m, vb(b));
  const a = i.get(ln(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, b, g, w, k) => {
    c.set(m, { key: m, owner: b, layout: g, x: w, y: k });
    for (const [y, x] of g.nodes) l.set(y, { x: x.x + w, y: x.y + k, width: x.width, height: x.height });
    for (const [y, x] of g.groupParts) {
      const M = x.map((O) => ({ x: O.x + w, y: O.y + k, width: O.width, height: O.height }));
      d.set(y, M), l.set(y, mt(M));
    }
  };
  f(ln(null), null, a, 0, 0);
  const p = (m) => {
    const b = c.get(ln(m)), g = t.level(m);
    if (!(!b || !g))
      for (const w of g.nodes) {
        const k = i.get(ln(w)), y = b.layout.nodes.get(w), x = s.get(w);
        if (!k || !y || !x) continue;
        const M = { x: y.x + b.x, y: y.y + b.y, width: y.width, height: y.height }, _ = t.ancestors(w).map((ee) => t.get(ee)?.label ?? ee).join(Us), A = Math.max(1, ...el(t, w).map((ee) => Je(ee, C.label, x.textWidth, e).length)), E = We.title + (A - 1) * C.frameTitle.line, R = C.frameTitle.size / C.label.size, V = (_ ? e.width(_ + Us, C.frameTitle) : 0) + x.textWidth * R, W = We.padX + We.statusGap + We.textGap + V + We.markGap + We.markRoom + Qc(t, w, e) + We.badgeInset + We.endRoom, U = [];
        for (const ee of g.edges) {
          const ce = t.get(ee), S = b.layout.edges.get(ee);
          if (!ce?.ends || !S || ce.ends[0] !== w && ce.ends[1] !== w) continue;
          const H = ce.ends[1] === w, te = H ? ce.ends[0] : ce.ends[1], K = H ? S.end : S.start, v = b.layout.nodes.get(te), P = Ab(K, y), Z = P === "left" || P === "right" ? (v ? v.y + v.height / 2 : K.y) * 1e3 + K.y : (v ? v.x + v.width / 2 : K.x) * 1e3 + K.x;
          U.push({ edge: ee, other: te, side: P, incoming: H, order: Z, label: o.get(ee), nameWidth: Tb(t, te, e, qn) });
        }
        const ue = /* @__PURE__ */ new Map();
        for (const ee of U) ue.set(ee.side, [...ue.get(ee.side) ?? [], ee]);
        for (const ee of ue.values()) ee.sort((ce, S) => ce.order - S.order || ce.edge.localeCompare(S.edge));
        const be = (ee, ce) => ce === "left" || ce === "right" ? Math.max(zt.pitchSide, (ee.label?.height ?? 0) + Yt.labelGap + qn.line + zt.pitchPad) : Math.max(ee.nameWidth, 2 * ((ee.label?.width ?? 0) + Yt.labelGap)) + zt.pitchEnd, se = (ee) => (ue.get(ee) ?? []).reduce((ce, S) => ce + be(S, ee), 0) + 2 * zt.margin, re = Math.max(k.width, W, We.minWidth, se("top"), se("bottom")), Q = E + Math.max(k.height, se("left"), se("right")), ae = { x: M.x + M.width / 2 - re / 2, y: M.y + M.height / 2 - Q / 2, width: re, height: Q }, B = ae.x + (re - k.width) / 2, J = ae.y + E + (Q - E - k.height) / 2, Se = [ae];
        for (const [ee, ce] of ue) {
          const S = ee === "left" || ee === "right", H = ce.reduce((K, v) => K + be(v, ee), 0);
          let te = S ? ae.y + E + (Q - E) / 2 - H / 2 : ae.x + re / 2 - H / 2;
          for (const K of ce) {
            const v = be(K, ee), P = te + v / 2;
            te += v;
            const Z = K.label?.width ?? 0, L = K.label?.height ?? 0, G = Math.max(zt.length, S ? Z + zt.labelRoom : L + zt.labelRoom), N = ee === "right" || ee === "bottom" ? 1 : -1, F = S ? { x: ee === "right" ? ae.x + re : ae.x, y: P } : { x: P, y: ee === "bottom" ? ae.y + Q : ae.y }, oe = S ? { x: F.x + N * G, y: P } : { x: P, y: F.y + N * G }, he = K.incoming ? oe : F, $e = K.incoming ? F : oe, Ae = { x: (he.x + $e.x) / 2, y: (he.y + $e.y) / 2 }, st = $e.x - he.x, _t = $e.y - he.y, Fe = Math.hypot(st, _t) || 1;
            let fe = null, Be = null;
            K.label && (S ? (fe = { x: Ae.x - Z / 2, y: Ae.y - Yt.labelGap - L, width: Z, height: L }, Be = { ...fe, y: fe.y - K.label.statusRoom }) : (fe = { x: Ae.x + Yt.labelGap, y: Ae.y - L / 2, width: Z, height: L }, Be = { ...fe, x: fe.x + K.label.statusRoom }));
            const cn = {
              segments: [[he, { x: he.x + st / 3, y: he.y + _t / 3 }, { x: he.x + 2 * st / 3, y: he.y + 2 * _t / 3 }, $e]],
              mid: Ae,
              axis: S ? "horizontal" : "vertical",
              label: fe,
              labelAside: Be,
              start: he,
              end: $e,
              endDirection: { x: st / Fe, y: _t / Fe }
            }, Wt = qn.line;
            let Et, it;
            if (S) {
              const vn = oe.x + N * zt.nameGap;
              Et = { x: vn, y: P - Wt / 2, anchor: ee === "right" ? "start" : "end" }, it = { x: ee === "right" ? vn : vn - K.nameWidth, y: P - Wt / 2, width: K.nameWidth, height: Wt };
            } else {
              const vn = ee === "bottom" ? oe.y + zt.nameGap : oe.y - zt.nameGap - Wt;
              Et = { x: P, y: vn, anchor: "middle" }, it = { x: P - K.nameWidth / 2, y: vn, width: K.nameWidth, height: Wt };
            }
            const jn = mt([
              { x: Math.min(he.x, $e.x), y: Math.min(he.y, $e.y), width: Math.abs(st), height: Math.abs(_t) },
              it,
              ...Be ? [Be] : [],
              ...fe ? [fe] : []
            ]);
            Se.push(jn);
            const Ul = { edge: K.edge, owner: w, other: K.other, side: ee, route: cn, name: Et, nameRect: it, bounds: jn };
            let is = u.get(K.edge);
            is || (is = /* @__PURE__ */ new Map(), u.set(K.edge, is)), is.set(w, Ul);
          }
        }
        h.set(w, { id: w, rect: ae, title: E, prefix: _, bounds: mt(Se) }), f(ln(w), w, k, B, J), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const xt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, nl = 9, Xi = 12, sl = 9, Yi = { probe: 6 }, Jt = { node: 6, label: 3, glyph: sl }, Ji = { node: 10, edge: 6 };
function Pb(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = we.capRy;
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
      const o = we.pipeRx;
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
      const o = Ve, r = e / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), c = $(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = qe, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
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
      const o = we.fold;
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
      return { body: Ye(0, 0, e, n, nl), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function Ib(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
class Cb {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = Pb(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = z(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: lt(o.x, o.y) }, n);
    const l = z(e, "g", {}, this.root);
    this.rings = new Ft(e, l), this.fill = z(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = z(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = z(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: z(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? z(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = z(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = Vc(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = z(e, "g", {}, this.root), this.labels = [0, 1].map(() => new rt(e, this.labelGroup, "rv-label", C.label, i.measure)), a && (this.prefix = new rt(e, this.root, "rv-frame-prefix", C.frameTitle, i.measure)), this.subGroup = z(e, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new rt(e, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = Gg(e), this.root.appendChild(this.open), D(this.open, "transform", lt(this.paths.open.x, this.paths.open.y))), this.mark = new gt(e, this.root, Zt, (u, d) => ({ element: nn(u, d), dots: [] })), a && (this.openMark = new gt(e, this.root, Zt, (u, d) => ({ element: nn(u, d), dots: [] }))), this.status = new gt(e, this.root, rn, (u, d) => d === "idle" ? null : mo(u, d)), this.badge = new Cn(e, this.root, i);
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
    return o === void 0 && (o = Je(e, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = qc(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: He(0, n.x, e), y: He(0, n.y, e), width: He(this.rect.width, n.width, e), height: He(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o) {
    const r = e.visible * vt(e);
    if (q(this.root, r), r <= 0) return;
    const i = this.local ? Ie(n) : 0, a = this.box, c = tt(e.status, "off"), l = tt(e.status, "error"), h = tt(e.mark, "removed"), u = this.morphRect(i), d = Ye(u.x, u.y, u.width, u.height, He(nl, We.radius, i));
    if (this.openFill) {
      D(this.openFill, "d", d);
      for (const Q of this.outlines) Q.open && D(Q.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    q(this.fill, (1 - c) * (1 - f)), this.openFill && q(this.openFill, f), D(this.hatch, "d", i > 0.5 ? d : this.paths.body), q(this.hatch, l), this.detail && q(this.detail, 1 - i), Ce(e.mark).forEach(([Q, ae], B) => {
      const J = this.outlines[B];
      if (J) {
        if (J.mark !== Q) {
          J.mark = Q;
          const Se = `rv-outline${Q ? ` rv-m-${Q}` : ""}`;
          D(J.closed, "class", Se), J.open && D(J.open, "class", Se);
        }
        q(J.closed, ae * (J.open ? 1 - f : 1)), J.open && q(J.open, ae * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    Ce(e.label).forEach(([Q, ae], B) => {
      const J = this.labels[B];
      J && (J.set(Q, { x: 0, y: 0, anchor: p, width: a.textWidth, line: C.label.line }), J.opacity(ae), J.strike(h), J.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), b = a.textX + this.dx;
    let g = b, w = m, k = 1;
    const y = C.frameTitle.size / C.label.size, x = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * y, M = this.local, O = M ? M.y + We.title / 2 : 0, _ = M ? M.x + We.padX + We.statusGap + We.textGap : 0, A = o ? `${o}${Us}` : "", E = A ? this.env.measure.width(A, C.frameTitle) : 0;
    if (M && this.frame) {
      const Q = Math.max(1, this.lines(e.label.to, !1)), ae = _ + E + (a.centred ? x / 2 : 0), B = M.y + (this.frame.title - Q * C.label.line * y) / 2;
      g = He(b, ae, i), w = He(m, B, i), k = He(1, y, i);
    }
    D(this.labelGroup, "transform", lt(g, w, k)), this.kind && (D(this.kind, "transform", lt(b - we.glyph - we.glyphGap, m + C.label.line / 2 - we.glyph / 2)), q(this.kind, 1 - i));
    const R = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * C.label.line + we.subGap);
    Ce(e.sublabel).forEach(([Q, ae], B) => {
      const J = this.subs[B];
      J && (J.set(Q, { x: b, y: R, anchor: p, width: a.textWidth, line: a.subStyle.line }), J.opacity(ae * (1 - i)));
    });
    const V = Ie(2 * i - 1);
    if (this.prefix && M && (this.prefix.set(A || null, { x: u.x + (_ - M.x), y: u.y + (We.title - C.frameTitle.line) / 2, anchor: "start", width: 1e5, line: C.frameTitle.line }), this.prefix.opacity(V)), this.rule && this.frame) {
      const Q = u.y + this.frame.title;
      D(this.rule, "x1", u.x), D(this.rule, "x2", u.x + u.width), D(this.rule, "y1", Q), D(this.rule, "y2", Q), q(this.rule, V);
    }
    const W = this.paths;
    this.open && q(this.open, 1 - i);
    const U = M ? { x: M.x + We.padX + sl - 1, y: O } : W.status;
    this.status.draw(e.status, { x: He(W.status.x, U.x, i), y: He(W.status.y, U.y, i), scale: 1 }, s);
    const ue = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * k, be = a.centred ? g + ue / 2 : g + ue, se = Ie(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: W.mark.x, y: W.mark.y, scale: 1 }, 0), q(this.mark.group, Ie(1 - 2 * i)), this.openMark.draw(e.mark, { x: be + We.markGap, y: w + C.label.line * k / 2, scale: 1 }, 0), q(this.openMark.group, se)) : (this.mark.draw(e.mark, { x: W.mark.x, y: W.mark.y, scale: 1 }, 0), q(this.mark.group, 1), this.openMark && q(this.openMark.group, 0));
    const re = M ? { x: M.x + M.width - We.badgeInset, y: O } : W.badge;
    this.badge.draw(e.badge, { x: He(W.badge.x, re.x, i), y: He(W.badge.y, re.y, i), scale: 1, align: i > 0.5 ? "end" : W.badgeAlign }), this.rings.draw(e.pulses, (Q) => i > 0 ? { d: Ye(u.x - Q, u.y - Q, u.width + 2 * Q, u.height + 2 * Q, We.radius + Q) } : Ib(W, Q));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = bt(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Jt.glyph, y: this.rect.y + n.y - Jt.glyph, width: 2 * Jt.glyph, height: 2 * Jt.glyph });
    return e;
  }
}
class jb {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = z(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Ft(e, z(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: Xi };
      z(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: z(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new rt(e, this.root, "rv-group-label", C.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: h, rings: a };
    }), this.mark = new gt(e, this.root, Zt, (i, a) => ({ element: nn(i, a), dots: [] })), this.badge = new Cn(e, this.root, r);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, xt.padX * 2 + this.titleWidth + 2 * xt.markGap), height: xt.height }));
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
    const n = e.visible * vt(e);
    if (q(this.root, n), n <= 0) return;
    const s = tt(e.mark, "removed");
    for (const i of this.parts) {
      Ce(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, D(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), q(u.el, l));
      }), Ce(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: i.rect.x + xt.padX, y: i.rect.y + xt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * xt.padX), line: C.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Ye(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, Xi + c) }));
    }
    const o = this.rect, r = o.y + xt.top + C.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + xt.padX + this.titleWidth + xt.markGap, y: r, scale: xt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - xt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class Lb {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new Ar(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new rt(e, this.line.extra, "rv-stub-name", qn, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: qn.line });
  }
}
class Nb {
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
    const s = e === "error" ? Xe.errorRoom : 0, o = Xe.height, r = Rr(n, e, this.env.measure);
    this.width = r;
    const i = r / 2, a = Xe.dotWidth / 2;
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
      D(this.cross, "d", `M${$(l - 2.6)} -2.6L${$(l + 2.6)} 2.6M${$(l + 2.6)} -2.6L${$(l - 2.6)} 2.6`), q(this.cross, 1);
    } else q(this.cross, 0);
  }
}
class Zb {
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
class Db {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Bi(n.aspect), this.layout = tl(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-flow" });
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
    const o = this.env.document, r = new Zb(o, this.content, e);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new jb(o, r.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !i) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Ar(o, r.edges, c, Yg(l, i.x, i.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, b] of f) p.set(m, new Lb(o, r.stubs, b, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new Cb(o, u ? r.frames : r.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return Bi(e) === this.aspect;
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
    const o = Ct(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Oe(a, Ji.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && Jn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return Oe(mt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), Ji.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = Ct(s.lasting);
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
    const o = this.state(n.step), r = Ct(o.lasting);
    if (s.type === "edge") {
      if (r !== null && Jn(this.model, e, o.lasting)) {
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
    const s = this.state(e), o = Ct(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(Oe(l.rect, Jt.node));
      const u = l.badgeRect(h?.badge ?? null);
      u && r.push(Oe(u, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && Jn(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && r.push(Oe(f, Jt.label)), r.push(Oe(d.stub.nameRect, Jt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const u = l.labelRect(h);
      u && r.push(Oe(u, Jt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = Rr(c.label, c.tone, this.env.measure), h = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (h)
        for (const u of h.hops) {
          const d = Math.max(8, l / 2);
          for (let f = u.lo; f <= u.hi + 0.01; f += d) {
            const p = u.line.at(u.line.length > 0 ? f / u.line.length : 0).point;
            r.push({ x: p.x - l / 2, y: p.y - Xe.height / 2, width: l, height: Xe.height });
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
    const c = Xe.height;
    for (const h of s) {
      const u = h.edge === null ? void 0 : this.edges.get(h.edge);
      if (!u)
        return this.tracks.set(r, null), null;
      const d = h.forward ? u.geometry.samples : [...u.geometry.samples].reverse(), f = new Tr(d), p = f.length, m = (k, y) => {
        const x = f.at(k / Math.max(1, p)).point, M = f.at(y / Math.max(1, p)).point, O = Math.hypot(M.x - x.x, M.y - x.y) || 1;
        return { x: (M.x - x.x) / O, y: (M.y - x.y) / O };
      }, b = (k) => Math.abs(k.x) * (o / 2) + Math.abs(k.y) * (c / 2) + Xe.clear;
      let g = b(m(0, Math.min(p, Yi.probe))), w = p - b(m(p, Math.max(0, p - Yi.probe)));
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(Us);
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
      i || (i = new Nb(this.env.document, r.packets, this.env), r.packetViews.set(o.key, i)), i.setup(o.tone, o.label);
      const a = this.trackFor(e.step, o.key, o.hops, i.width), c = a ? this.placePacket(a, o) : null;
      c && (D(i.root, "transform", lt(c.point.x, c.point.y)), q(i.root, c.opacity), s.add(i));
    }
    for (const o of this.levels.values()) for (const r of o.packetViews.values()) s.has(r) || q(r.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class Fb {
  constructor(e) {
    this.scene = e, this.model = new Or(e), this.machine = new an(this.model.index, e.steps, Fc(this.model));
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
    return e < 0 ? Ii(this.model, this.machine, -1, 0, o, !1) : Lg(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ii(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Db(this, e);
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
function ol(t) {
  return Math.max(Pe.titleMin, Math.min(Pe.titleMax, t * Pe.titleShare - Pe.titleX));
}
function Wb(t, e, n) {
  return Je(t, C.title, ol(e), n).length * C.title.line;
}
function ss(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, Wb(o, e, n));
  return s > 0 ? Math.max(0, Pe.titleY + s + Pe.titleGap - ie.pad / 2) : 0;
}
const Dn = /* @__PURE__ */ new Map(), Gb = 64;
function Hb(t) {
  const e = JSON.stringify(t), n = Dn.get(e);
  if (n) return n;
  const s = Ub(t);
  if (Dn.size >= Gb) {
    const o = Dn.keys().next().value;
    o !== void 0 && Dn.delete(o);
  }
  return Dn.set(e, s), s;
}
function qi(t, e, n) {
  const s = ie.minText / Kc;
  return {
    width: (t * s + 2 * ie.pad) / ie.width * Ke.width,
    height: (e * s + 2 * ie.pad + n) / ie.height * Ke.height
  };
}
function Ub(t) {
  const e = new Or(t), n = tl(e, Gs, Ko), s = ss(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ie.width, Gs), o = (d) => Math.max(d.width / Ke.width, d.height / Ke.height);
  let r = qi(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = qi(f.bounds.width, f.bounds.height, s);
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
function ns(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Bb(t) {
  return ns({ ...t, id: t.id ?? ng(t.from, t.to), style: t.style ?? "sync" });
}
function Vb(t) {
  return ns({ ...t });
}
function Xb(t) {
  const { inside: e, ...n } = t, s = ns({ ...n });
  return e && (s.inside = rl(e)), s;
}
function rl(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Xb),
    edges: (t.edges ?? []).map(Bb),
    groups: (t.groups ?? []).map(Vb)
  };
}
function Yb(t) {
  const { send: e, ...n } = t, s = ns({ ...n });
  return e && (s.send = e.map((o) => ns({ ...o, tone: o.tone ?? "request" }))), s;
}
function Jb(t) {
  const e = rl(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(Yb)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const il = [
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
], qb = ["sync", "async", "data"], al = ["right", "down"], Kb = ["request", "response", "event", "data", "error"], cl = je({
  id: nt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: at,
  to: at,
  label: St.optional(),
  style: wt(qb).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: bn().optional(),
  ...Mt
}), ll = je({
  id: nt,
  label: St,
  hidden: bn().optional(),
  ...Mt
}), hl = je({
  id: nt,
  kind: wt(il),
  label: St,
  sublabel: co.optional(),
  group: nt.optional().describe("Id of a group on the same level"),
  hidden: bn().optional(),
  get inside() {
    return Qb.optional();
  },
  ...Mt
}), Qb = je({
  direction: wt(al).optional(),
  get nodes() {
    return ke(hl).min(1).max(X.nodesPerLevel.hard);
  },
  edges: ke(cl).max(X.edgesPerLevel.hard).optional(),
  groups: ke(ll).max(X.groupsPerLevel.hard).optional()
}), ev = je({
  path: ke(at).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ge().min(1).max(X.packetLabel.hard).optional(),
  tone: wt(Kb).optional(),
  with: Rn("previous").optional().describe("Start together with the packet before it")
}), tv = {
  direction: wt(al).optional(),
  nodes: ke(hl).min(1).max(X.nodesPerLevel.hard),
  edges: ke(cl).max(X.edgesPerLevel.hard).optional(),
  groups: ke(ll).max(X.groupsPerLevel.hard).optional()
}, nv = {
  send: ke(ev).max(X.packetsPerStep.hard).optional(),
  open: Ge().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, sv = lo("flow", tv, nv), ov = 3, rv = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${ov * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${C.packet.size}px; font-weight: ${C.packet.weight}; }
`, iv = uo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: sv,
  css: rv,
  normalise: Jb,
  check: (t, e, n) => {
    jg(t, e, n);
  },
  size: (t) => Hb(t),
  engine: (t) => new Fb(t)
}), av = [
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
], cv = [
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
], lv = 0.63;
function Ki(t) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of t) {
    for (const r of o) e.set(r, s);
    n = Math.max(n, s);
  }
  return { widths: e, widest: n };
}
const Qi = { regular: Ki(av), bold: Ki(cv) }, ea = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * lv;
    const { widths: n, widest: s } = e.weight >= 600 ? Qi.bold : Qi.regular;
    let o = 0;
    for (const r of t) o += n.get(r) ?? s;
    return o * e.size;
  }
}, ve = {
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
}, ul = {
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
}, Qo = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function hv(t) {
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
const dl = {
  normal: { minWidth: ve.minWidth, maxText: ve.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, uv = 9;
function dv(t, e) {
  const n = uv + ve.badgeGap;
  switch (t) {
    case "cylinder":
      return e - 8 + 2 + n;
    case "pipe":
      return e - 4.4 + ve.pipeRx * 0.7 + n;
    case "person":
      return 2 * (e + ul.badgeDx - 16);
    case "cloud":
      return e + Qo.side - 8 + Qo.side + 8 + n;
    case "page":
      return e + ve.fold - 8 + n;
    default:
      return e - 8 + n;
  }
}
function fv(t, e, n, s = dl.normal, o = []) {
  const r = hv(t);
  let i = 0, a = 1;
  for (const k of e) {
    let y = Je(k, C.label, s.maxText, n);
    for (let x = 1; y.length > ve.maxLines && x <= ve.widen; x++) y = Je(k, C.label, s.maxText * (1 + x / ve.widen), n);
    a = Math.max(a, y.length), i = Math.max(i, Dt(y, C.label, n));
  }
  i = Math.ceil(i);
  const c = a * C.label.line, l = r !== "person", h = l ? ve.glyph + ve.glyphGap : 0;
  let u = ve.padX, d = ve.padX, f = ve.padY, p = ve.padY;
  r === "cylinder" ? (f = ve.capRy * 2 + 7, p = 9) : r === "pipe" ? (u = ve.pipeRx * 2 + 6, d = ve.pipeRx + 12) : r === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : r === "page" ? d = ve.padX + 4 : r === "person" && (f = 8 + ve.figure + 6, p = 6, u = 8, d = 8);
  const m = Math.max(0, ...o.map((k) => bt(k, n)));
  m > 0 && (r === "box" || r === "page") && (f = Math.max(f, ve.badgeClear)), m > 0 && r === "pipe" && (f = Math.max(f, ve.pipeBadgeClear));
  let b = u + h + i + d, g = f + c + p;
  r === "person" ? b = Math.max(b, ve.personWidth) : b = Math.max(b, s.minWidth), m > 0 && (b = Math.max(b, Math.ceil(dv(r, m)))), r !== "person" && (g = Math.max(g, ve.minHeight + (r === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, g = Math.ceil(g / 2) * 2;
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
function pv(t) {
  const e = t.width, n = t.height, s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = ve.capRy;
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
      const o = ve.pipeRx;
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
      const o = ul, r = e / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), c = $(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Qo, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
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
      const o = ve.fold;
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
      return { body: Ye(0, 0, e, n, ve.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const zs = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Ne = {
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
}, mv = [60, 80, 110, 150, 200, 260], ys = 10, gv = Math.min(C.label.size, C.edgeLabel.size), Bs = ie.minText / gv, ta = 1.25, er = 16 / 9, bv = 0.95, vv = 0.99;
function na(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / er) / Math.log(ta));
  return er * ta ** Math.max(-8, Math.min(8, e));
}
function fl(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function yv(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function wv(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function xv(t, e, n, s) {
  let o = 0, r = 1;
  for (const c of fl(t, e)) {
    const l = Je(c, C.edgeLabel, n, s);
    r = Math.max(r, l.length), o = Math.max(o, Dt(l, C.edgeLabel, s));
  }
  const i = yv(t, e) ? Ne.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * C.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: wv(t, e) ? Ne.statusRoom : 0 };
}
function ws(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function sa(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function oa(t, e) {
  return Ne.loopWidth + Ne.loopLabelGap + t.statusRoom + t.width + e;
}
function kv(t, e) {
  return t ? Math.max(Ne.loopHeight, e.height) : e.statusRoom + e.height + Ne.labelGap;
}
const $v = [
  { name: "narrow", gap: zs.narrowGap, pad: Ne.narrowPad },
  { name: "compact", gap: zs.compactGap, pad: Ne.pad },
  { name: "normal", gap: zs.gap, pad: Ne.pad }
];
function ra(t, e) {
  const n = /* @__PURE__ */ new Set();
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Mv(t, e, n, s, o) {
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
function Sv(t, e, n, s, o) {
  const r = t.scene, i = dl[s.name], a = s.pad, c = r.participants.map((E) => fv(E.kind, fl(t, E.id), e, i, ra(t, E.id))), l = new Map(r.messages.map((E) => [E.id, xv(t, E.id, n, e)])), h = /* @__PURE__ */ new Map();
  r.participants.forEach((E, R) => {
    h.has(E.id) || h.set(E.id, R);
  });
  const u = c.length, d = r.participants.map((E) => ra(t, E.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (E, R) => ((c[R]?.width ?? 0) + (c[R + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[R] ? zs.badgeClear : 0)), p = new Array(u).fill(0);
  for (const E of r.messages) {
    const R = h.get(E.from), V = l.get(E.id);
    if (R === void 0 || !V || E.from !== E.to) continue;
    const W = oa(V, a);
    R + 1 < u && (f[R] = Math.max(f[R] ?? 0, W)), p[R] = Math.max(p[R] ?? 0, W);
  }
  const m = Mv(t, l, h, f, a), b = [];
  for (let E = 0; E < u; E++) b.push(E === 0 ? (c[0]?.width ?? 0) / 2 : (b[E - 1] ?? 0) + (f[E - 1] ?? 0));
  const g = Math.max(0, ...c.map((E) => E.height)), w = /* @__PURE__ */ new Map();
  r.participants.forEach((E, R) => {
    const V = c[R];
    if (!V || w.has(E.id)) return;
    const W = b[R] ?? 0, U = { x: W - V.width / 2, y: g - V.height, width: V.width, height: V.height };
    w.set(E.id, { box: V, rect: U, x: W, lifeline: { top: g, bottom: g } });
  });
  let k = g + Ne.firstGap;
  const y = /* @__PURE__ */ new Map();
  let x = g;
  for (const E of r.messages) {
    const R = l.get(E.id), V = h.get(E.from), W = h.get(E.to);
    if (!R || V === void 0 || W === void 0 || y.has(E.id)) continue;
    const U = b[V] ?? 0, ue = b[W] ?? 0, be = kv(V === W, R);
    if (V === W) {
      const se = k + (be - Ne.loopHeight) / 2, re = se + Ne.loopHeight, Q = U + Ne.loopWidth, ae = Ne.corner, B = [
        ws({ x: U, y: se }, { x: Q - ae, y: se }),
        sa({ x: Q - ae, y: se }, { x: Q, y: se }, { x: Q, y: se + ae }),
        ws({ x: Q, y: se + ae }, { x: Q, y: re - ae }),
        sa({ x: Q, y: re - ae }, { x: Q, y: re }, { x: Q - ae, y: re }),
        ws({ x: Q - ae, y: re }, { x: U, y: re })
      ], J = { x: Q + Ne.loopLabelGap, y: se + Ne.loopHeight / 2 - R.height / 2, width: R.width, height: R.height };
      y.set(E.id, {
        id: E.id,
        self: !0,
        from: U,
        to: U,
        gap: V + 1 < u ? V : null,
        y: se,
        route: {
          segments: B,
          mid: { x: Q, y: (se + re) / 2 },
          axis: "vertical",
          label: J,
          labelAside: { ...J, x: J.x + R.statusRoom },
          end: { x: U, y: re },
          endDirection: { x: -1, y: 0 },
          start: { x: U, y: se }
        },
        label: R,
        band: { x: U, y: Math.min(se, J.y), width: oa(R, a), height: Math.max(re, J.y + J.height) - Math.min(se, J.y) }
      }), x = Math.max(re, J.y + J.height);
    } else {
      const se = k + be, re = m.get(E.id) ?? Math.min(V, W), Q = { x: ((b[re] ?? U) + (b[re + 1] ?? ue)) / 2, y: se }, ae = { x: Q.x - R.width / 2, y: se - Ne.labelGap - R.height, width: R.width, height: R.height };
      y.set(E.id, {
        id: E.id,
        self: !1,
        from: U,
        to: ue,
        gap: re,
        y: se,
        route: {
          segments: [ws({ x: U, y: se }, { x: ue, y: se })],
          mid: Q,
          axis: "horizontal",
          label: ae,
          labelAside: { ...ae, y: ae.y - R.statusRoom },
          end: { x: ue, y: se },
          endDirection: { x: Math.sign(ue - U), y: 0 },
          start: { x: U, y: se }
        },
        label: R,
        band: { x: Math.min(U, ue), y: k, width: Math.abs(ue - U), height: be }
      }), x = se;
    }
    k += be + Ne.rowGap;
  }
  const M = y.size > 0 ? x + Ne.lastGap : g + Ne.emptyLifeline;
  for (const E of w.values()) E.lifeline = { top: E.rect.y + E.rect.height, bottom: M };
  let O = 1 / 0, _ = -1 / 0;
  for (const E of w.values())
    O = Math.min(O, E.rect.x), _ = Math.max(_, E.rect.x + E.rect.width);
  p.forEach((E, R) => {
    E > 0 && (_ = Math.max(_, (b[R] ?? 0) + E));
  }), Number.isFinite(O) || (O = 0, _ = 0);
  const A = { x: O - ys, y: -ys, width: _ - O + 2 * ys, height: M + ys };
  return { width: A.width, height: A.height, layout: { aspect: o, wrap: n, style: s.name, heads: w, messages: y, top: A } };
}
function _v(t, e, n) {
  const s = n >= ie.width / ie.height, o = s ? ie.width : ie.height * n, r = s ? ie.width / n : ie.height;
  return Math.min(ie.maxScale, (o - 2 * ie.pad) / Math.max(1, t), (r - 2 * ie.pad) / Math.max(1, e));
}
function pl(t, e, n) {
  const s = $v.flatMap((c) => mv.map((l) => Sv(t, e, l, c, n))), o = s.map((c) => _v(c.width, c.height, n)), r = Math.max(...o), i = r >= Bs ? Math.max(Bs, r * bv) : r * vv;
  let a = s[0];
  return s.forEach((c, l) => {
    (o[l] ?? 0) >= i && (a = c);
  }), a.layout;
}
const Ev = [
  { name: "participant", line: !1, hideable: !0, patch: { status: rn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Sr, badge: !1, label: !0, sublabel: !1 } }
];
class Pr {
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
  index = new po(Ev);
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
const Fn = /* @__PURE__ */ new Map(), zv = 64;
function Ov(t, e, n) {
  return {
    width: (t * Bs + 2 * ie.pad) / ie.width * Ke.width,
    height: (e * Bs + 2 * ie.pad + n) / ie.height * Ke.height
  };
}
function Tv(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${ge(e)})` : "";
}
function Av(t) {
  const e = new Pr(t), n = pl(e, ea, er), s = ss(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ie.width, ea), o = Ov(n.top.width, n.top.height, s), r = Tv(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function Rv(t) {
  const e = JSON.stringify(t), n = Fn.get(e);
  if (n) return n;
  const s = Av(t);
  if (Fn.size >= zv) {
    const o = Fn.keys().next().value;
    o !== void 0 && Fn.delete(o);
  }
  return Fn.set(e, s), s;
}
const Pv = il, Iv = ["sync", "async", "reply"], tr = ["start", "end"], Vs = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, Cv = je({
  id: nt,
  kind: wt(Pv),
  label: St,
  hidden: bn().optional(),
  ...Mt
}), jv = je({
  id: nt,
  from: at.describe("Id of the participant that sends the message"),
  to: at.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: St,
  style: wt(Iv).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...Mt
}), Lv = {
  participants: ke(Cv).min(1).max(Vs.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: ke(jv).max(Vs.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, Nv = {
  at: Ge().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, Zv = lo("sequence", Lv, Nv);
function ia(t, e) {
  return { at: e, reached: t.reach(e) };
}
function Dv(t, e, n) {
  return t.messages.filter((s) => {
    const o = t.rowOf(s);
    return o >= e.reached && o < n.reached;
  });
}
function Fv(t, e) {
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
function ml(t) {
  return {
    initial: () => ia(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : ia(t, n.at),
    moment: () => null,
    gate: (e, n) => !t.isMessage(e) || t.rowOf(e) < n.reached,
    gateReason: (e, n) => {
      if (!(!t.isMessage(e) || t.rowOf(e) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(n.lasting.at)})`;
    },
    gateHint: (e) => Fv(t, e),
    nameable: (e, n) => {
      if (!(n !== "show" && n !== "hide" || !t.isMessage(e)))
        return {
          message: `${T(e)} is a message, which ${T(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${T(e)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (e, n) => {
      const { prev: s, cur: o } = e;
      return Dv(t, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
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
const aa = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function Wv(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, e.error(["messages", i, "hidden"], aa.message, aa.hint);
    const { hidden: a, ...c } = r;
    return c;
  });
  return s ? { ...t, messages: o } : t;
}
function Gv(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${Kt(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Xt(n, ["participants"], e.participants.length, Vs.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Xt(n, ["messages"], e.messages.length, Vs.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), e.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = e.participants.map((o) => o.id);
  e.participants.forEach((o, r) => pt(n, ["participants", r], o)), e.messages.forEach((o, r) => {
    const i = ["messages", r];
    pt(n, i, o), tr.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${T(c)} is ${pn(l.type)}, not a participant.`, `"from" and "to" name participants: ${ge(s)}.`) : n.error([...i, a], `No participant with id ${T(c)}.`, et(c, s) ?? `Participants: ${ge(s)}.`);
    }
  });
}
class Hv {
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
    if (tr.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${ge(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = et(n, [...tr, ...o]);
      s.error(e, `No message with id ${T(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${T(n)} is ${pn(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(n)}: ${ge(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function Uv(t, e) {
  const n = e.sink, s = new Pr(t);
  Gv(s, t, n), Ze(n, ["title"], t.title, X.sceneTitle, "The title"), Ze(n, ["summary"], t.summary, X.summary, "The summary"), fo(n, t.steps.length, e.inDeck);
  const o = new an(s.index, t.steps, ml(s)), r = new Hv(s, o.refs(n));
  return t.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function Bv(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function Vv(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, o, r, (l, h) => h ? Qe(o.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const l of t.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, jt(Qe(h, i))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Bv(e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: c,
    busyPhase: zr(i, r)
  };
}
function ca(t, e, n, s, o) {
  const r = t.settled(e, n, s, o);
  return { common: r.common, step: e, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Xv = 9, Mn = { head: 6, label: 3, glyph: Xv }, la = { head: 10, message: 6 }, Ot = { side: 22, above: 34, below: 26 };
function Yv(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
function Jv(t, e) {
  const n = { x: t.x - e.x * (xe.length + xe.back), y: t.y - e.y * (xe.length + xe.back) }, s = { x: t.x - e.x * (xe.length + 1), y: t.y - e.y * (xe.length + 1) }, o = { x: -e.y, y: e.x }, r = { x: n.x + o.x * xe.half, y: n.y + o.y * xe.half }, i = { x: n.x - o.x * xe.half, y: n.y - o.y * xe.half };
  return `M${$(r.x)} ${$(r.y)}L${$(t.x)} ${$(t.y)}L${$(i.x)} ${$(i.y)}M${$(s.x)} ${$(s.y)}L${$(t.x)} ${$(t.y)}`;
}
class qv {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: c, rect: l } = r;
    this.paths = pv(c), this.lifeline = z(e, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = z(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: lt(l.x, l.y) }, n), this.rings = new Ft(e, z(e, "g", {}, this.root)), this.fill = z(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && z(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: z(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = Vc(e, c.kind), this.root.appendChild(this.kind));
    const h = z(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new rt(e, h, "rv-label", C.label, i.measure)), this.mark = new gt(e, this.root, Zt, (u, d) => ({ element: nn(u, d), dots: [] })), this.status = new gt(e, this.root, rn, (u, d) => d === "idle" ? null : mo(u, d)), this.badge = new Cn(e, this.root, i);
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
    return n === void 0 && (n = Je(e, C.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * vt(e);
    if (q(this.root, s), q(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = tt(e.status, "off"), i = tt(e.status, "error"), a = tt(e.mark, "removed");
    q(this.fill, 1 - r), q(this.hatch, i), Ce(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, D(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), q(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * C.label.line, l = o.textTop + (o.textBottom - o.textTop - c) / 2, h = o.centred ? "middle" : "start";
    Ce(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: C.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && D(this.kind, "transform", lt(o.textX - ve.glyph - ve.glyphGap, l + C.label.line / 2 - ve.glyph / 2));
    const u = this.paths;
    this.status.draw(e.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(e.pulses, (d) => Yv(u, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = bt(e, this.env.measure), s = this.paths.badge;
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
class Kv {
  constructor(e, n, s, o, r, i) {
    if (this.placed = s, this.line = new Ar(e, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = Jv(s.route.end, s.route.endDirection);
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
class Qv {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = na(n.aspect), this.layout = pl(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-sequence" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", { class: "rv-lifelines" }, this.content), a = z(s, "g", { class: "rv-messages" }, this.content), c = z(s, "g", { class: "rv-participants" }, this.content);
    for (const l of this.model.participants) {
      const h = this.layout.heads.get(l);
      h && this.heads.set(l, new qv(s, c, i, l, h, n, `url(#${r})`));
    }
    this.model.messages.forEach((l, h) => {
      const u = this.layout.messages.get(l), d = this.model.get(l);
      !u || !d || this.messages.set(l, new Kv(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return na(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e) {
    const n = this.messages.get(e);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return Oe(mt([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), la.message);
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(e);
        return s ? Oe(s.rect, la.head) : void 0;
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
      o.push(Oe(c.rect, Mn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Oe(l, 2)), o.push(...c.cornerRects()), r.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(Oe(l, Mn.label)), r.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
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
class ey {
  constructor(e) {
    this.scene = e, this.model = new Pr(e), this.machine = new an(this.model.index, e.steps, ml(this.model));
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
    return e < 0 ? ca(this.machine, -1, 0, o, !1) : Vv(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return ca(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Qv(this, e);
  }
}
function zo(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function ty(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => zo({ ...n })),
    messages: t.messages.map((n) => zo({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => zo({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const ny = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, ha = uo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: Zv,
  css: ny,
  normalise: ty,
  check: (t, e, n) => {
    Uv(e, n);
  },
  size: (t) => Rv(t),
  engine: (t) => new ey(t)
}), sy = {
  ...ha,
  validate(t, e) {
    const n = e.sink.errors.length, s = Wv(t, e.sink), o = ha.validate(s, e);
    return e.sink.errors.length > n ? void 0 : o;
  }
}, Ue = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, ct = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, pe = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, le = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, nr = { turn: 20, radius: 8 }, ua = { keep: 0.8, tie: 1.02 }, oy = Math.min(C.label.size, C.groupLabel.size, C.packet.size), sr = ie.minText / oy, or = 16 / 9, da = 1.25;
function fa(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / or) / Math.log(da));
  return or * da ** Math.max(-8, Math.min(8, e));
}
function ry(t, e, n, s = 0) {
  const o = ie.height - 2 * ie.pad - s, r = ie.height * n - 2 * ie.pad;
  return Math.min(ie.maxScale, r / Math.max(1, t), o / Math.max(1, e));
}
function iy(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(Uc) ? C.sublabelMono : C.sublabel;
}
function gl(t, e, n) {
  return t * C.label.line + (e > 0 ? Ue.subGap + e * n.line : 0);
}
function ay(t, e, n) {
  const s = iy(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const h = Je(l, C.label, Ue.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Dt(h, C.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const h = Je(l, s, Ue.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Dt(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ue.minWidth, 2 * Ue.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ue.minHeight, 2 * Ue.padY + gl(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function cy(t, e) {
  if (t === void 0) return { width: pe.dotWidth, height: pe.dotHeight, lines: [] };
  const n = Je(t, C.packet, pe.maxText, e);
  return { width: Math.ceil(Dt(n, C.packet, e)) + 2 * pe.padX, height: n.length * C.packet.line + 2 * pe.padY, lines: n };
}
function ly(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Ue.minHeight;
  for (const l of t.stages) {
    const h = ay(t, l, e);
    n.set(l, h), s = Math.max(s, h.height);
  }
  for (const l of n.values()) l.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const l of t.lanes) {
    let h = 0, u = 1;
    for (const d of t.variants(l, "label")) {
      const f = Je(d, C.groupLabel, le.maxText, e);
      u = Math.max(u, f.length), h = Math.max(h, Dt(f, C.groupLabel, e));
    }
    o.set(l, { width: Math.ceil(h), lines: u, height: Math.max(le.title, u * C.groupLabel.line + 2 * le.titleTop), marked: t.marked(l) }), r.set(l, Math.max(0, ...t.variants(l, "badge").map((d) => bt(d, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let l = 1; l < i.length; l++) {
    const h = i[l - 1] ?? -1, u = i[l] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const c = /* @__PURE__ */ new Map();
  for (const l of t.stages) c.set(l, Math.max(0, ...t.variants(l, "badge").map((h) => bt(h, e))));
  return { model: t, measure: e, boxes: n, stageHeight: s, token: cy(t.scene.item, e), titles: o, badges: r, stageBadges: c, hasEnd: i.includes(t.count), traversed: a };
}
function bl(t, e) {
  const n = t.boxes.get(e)?.width ?? 0, s = t.stageBadges.get(e) ?? 0;
  return Math.max(n, s > 0 ? s - _n.overhang + Ue.glyph + Ue.badgeClear : 0);
}
function vl(t) {
  return Math.max(t.token.width - ct.gap + 2 * pe.spill, Ue.minWidth);
}
function yl(t, e) {
  return t.y + t.height + pe.gap + e.height / 2;
}
function rr(t) {
  return t.stageHeight + pe.gap + t.token.height + pe.below;
}
function Xs(t) {
  return Math.max(0, ...t.badges.values());
}
function Ys(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, le.labelPad + n.width + (n.marked ? le.markRoom : 0));
  return e;
}
function wl(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function xl(t, e) {
  return t.stages.map((n, s) => {
    const o = Math.floor(s / e), r = s % e, i = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: i > 0 ? r : e - 1 - r, dir: i };
  });
}
function hy(t, e) {
  const n = Math.ceil(t.count / e), s = xl(t, e), o = [], r = [], i = wl(t);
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
      const m = r.length, b = l.filter((g) => f === null || t.laneOf(g.id) === f);
      for (const g of b) o.push({ id: g.id, row: m, column: g.column, dir: g.dir });
      r.push({ lane: f, rows: b.length > 0 || f === null ? [m] : [], gap: f === null ? ct.rowGap : p === 0 && c > 0 ? le.blockGap : le.gap });
    }), a = h;
  }
  return o.sort((c, l) => t.position(c.id) - t.position(l.id)), { cells: o, parts: r };
}
function uy(t, e, n) {
  const s = xl(t, e), o = /* @__PURE__ */ new Map(), r = s.map((l, h) => {
    const u = t.laneOf(l.id) ?? "", d = o.get(u) ?? [], f = [l.column], p = l.column + l.dir;
    n && h === s.length - 1 && p >= 0 && p < e && f.push(p);
    let m = d.findIndex((b) => f.every((g) => !b.has(g)));
    m < 0 && (d.push(/* @__PURE__ */ new Set()), m = d.length - 1);
    for (const b of f) d[m]?.add(b);
    return o.set(u, d), { ...l, lane: u, sub: m };
  }), i = [], a = /* @__PURE__ */ new Map();
  let c = 0;
  for (const l of t.lanes) {
    const h = [];
    (o.get(l) ?? []).forEach((u, d) => {
      a.set(`${l}\0${String(d)}`, c), h.push(c++);
    }), i.push({ lane: l, rows: h, gap: le.gap });
  }
  return { cells: r.map((l) => ({ id: l.id, row: a.get(`${l.lane}\0${String(l.sub)}`) ?? 0, column: l.column, dir: l.dir })), parts: i };
}
function dy(t, e) {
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
  for (const a of wl(t)) s.push({ lane: a, rows: [], gap: le.gap });
  return { cells: n, parts: s };
}
function fy(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? dy(s, e) : n === "whole" ? uy(s, e, t.hasEnd) : hy(s, e), c = new Array(e).fill(vl(t));
  for (const B of i) c[B.column] = Math.max(c[B.column] ?? 0, bl(t, B.id));
  const l = o.width + pe.slot, h = -12;
  if (r && e >= 2) {
    const B = h + Ys(t) + le.clear - (l + ct.gap / 2);
    B > (c[0] ?? 0) && (c[0] = Math.ceil(B));
  }
  const u = [];
  let d = l;
  for (let B = 0; B < e; B++)
    u.push(d), d += (c[B] ?? 0) + ct.gap;
  const f = d - ct.gap, p = i[i.length - 1], m = (B) => (u[B] ?? 0) + (c[B] ?? 0);
  let b = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (b = f + pe.slot + o.width);
  let g = b + le.padX;
  if (r) {
    const B = e >= 2 ? (u[e - 1] ?? 0) - ct.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    g = Math.max(g, B + le.clear + le.badgeEnd + Xs(t)), g = Math.max(g, h + Ys(t) + le.clear + le.badgeEnd + Xs(t));
  }
  const w = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map();
  let y = 0;
  a.forEach((B, J) => {
    if (J > 0 && (y += B.gap), B.lane === null) {
      for (const S of B.rows)
        w.set(S, y + ct.top), y += ct.top + rr(t);
      return;
    }
    const Se = t.titles.get(B.lane)?.height ?? le.title;
    let ee = y + Se;
    for (const S of B.rows)
      w.set(S, ee + le.top), ee += le.top + rr(t);
    B.rows.length === 0 && (ee += le.top + t.stageHeight / 2);
    const ce = ee + le.bottom;
    k.set(B.lane, [...k.get(B.lane) ?? [], { rect: { x: h, y, width: g - h, height: ce - y }, title: Se }]), y = ce;
  });
  const x = /* @__PURE__ */ new Map();
  for (const B of i) x.set(B.id, { x: u[B.column] ?? 0, y: w.get(B.row) ?? 0, width: c[B.column] ?? 0, height: t.stageHeight });
  const M = (B) => x.get(B) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (B) => {
    const J = M(B);
    return { x: J.x + J.width / 2, y: yl(J, o) };
  }, _ = i[0], A = [{ x: (u[0] ?? 0) - pe.slot - o.width / 2, y: _ ? O(_.id).y : 0 }];
  for (const B of s.stages) A.push(O(B));
  if (p) {
    const B = M(p.id);
    A.push({ x: p.dir > 0 ? B.x + B.width + pe.slot + o.width / 2 : B.x - pe.slot - o.width / 2, y: O(p.id).y });
  }
  const E = [], R = [], V = r ? h : u[0] ?? 0, W = r ? g : f, U = [...x.values()], ue = (B, J, Se) => {
    const ee = { x: B - o.width / 2 - pe.halo, y: Math.min(J, Se) - o.height / 2 - pe.halo, width: o.width + 2 * pe.halo, height: Math.abs(Se - J) + o.height + 2 * pe.halo };
    return !U.some((ce) => ee.x < ce.x + ce.width && ce.x < ee.x + ee.width && ee.y < ce.y + ce.height && ce.y < ee.y + ee.height);
  }, be = m(e - 1) + pe.swing + o.width / 2, se = (u[0] ?? 0) - pe.swing - o.width / 2, re = (B, J) => {
    const ee = J.y > B.y ? [[B, { x: B.x, y: J.y }, J], [B, { x: J.x, y: B.y }, J]] : [[B, { x: J.x, y: B.y }, J], [B, { x: B.x, y: J.y }, J]];
    for (const S of ee) {
      const H = S[1];
      if (ue(H.x, B.y, J.y)) return S;
    }
    const ce = Math.abs(be - (B.x + J.x) / 2) < Math.abs(se - (B.x + J.x) / 2) ? be : se;
    return [B, { x: ce, y: B.y }, { x: ce, y: J.y }, J];
  };
  let Q = 0;
  E.push([A[0], A[1]]);
  for (let B = 1; B < i.length; B++) {
    const J = i[B - 1], Se = i[B];
    if (!J || !Se) continue;
    const ee = O(J.id), ce = O(Se.id), S = M(J.id), H = M(Se.id), te = S.y + S.height / 2, K = H.y + H.height / 2;
    if (J.column !== Se.column) {
      E.push(ee.y === ce.y ? [ee, ce] : re(ee, ce));
      const N = J.dir > 0 ? S.x + S.width : S.x, F = J.dir > 0 ? H.x : H.x + H.width, oe = (N + F) / 2;
      R.push({ from: J.id, to: Se.id, points: te === K ? [{ x: N, y: te }, { x: F, y: K }] : [{ x: N, y: te }, { x: oe, y: te }, { x: oe, y: K }, { x: F, y: K }] });
      continue;
    }
    Q++;
    const v = J.dir, P = v > 0 ? m(J.column) + pe.swing + o.width / 2 : (u[J.column] ?? 0) - pe.swing - o.width / 2;
    E.push([ee, { x: P, y: ee.y }, { x: P, y: ce.y }, ce]);
    const Z = v > 0 ? S.x + S.width : S.x, L = v > 0 ? H.x + H.width : H.x, G = v > 0 ? W + nr.turn : V - nr.turn;
    R.push({ from: J.id, to: Se.id, points: [{ x: Z, y: te }, { x: G, y: te }, { x: G, y: K }, { x: L, y: K }] });
  }
  p && E.push([O(p.id), A[A.length - 1]]);
  const ae = new Set(i.map((B) => B.row)).size;
  return { stages: x, lanes: k, connectors: R, places: A, legs: E, columns: e, rows: ae, turns: Q, mode: n };
}
function py(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + pe.slot;
  let r = Math.max(vl(t), ...e.stages.map((O) => bl(t, O)));
  const i = -12;
  if (s) {
    const O = 2 * (i + Ys(t) + le.clear - o);
    O > r && (r = Math.ceil(O / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let h = l + le.padX;
  s && (h = Math.max(h, c + le.clear + le.badgeEnd + Xs(t)), h = Math.max(h, i + Ys(t) + le.clear + le.badgeEnd + Xs(t)), t.hasEnd && (h = Math.max(h, l + pe.slot + n.width + le.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, _) => (u.set(O, { x: a, y: _, width: r, height: t.stageHeight }), _ + rr(t));
  if (s) {
    const O = [];
    for (const _ of e.stages) {
      const A = e.laneOf(_) ?? "", E = O[O.length - 1];
      E && E.lane === A ? E.ids.push(_) : O.push({ lane: A, ids: [_] });
    }
    for (const _ of e.lanes) e.stagesOf(_).length === 0 && O.push({ lane: _, ids: [] });
    for (const _ of O) {
      const A = t.titles.get(_.lane)?.height ?? le.title;
      let E = f + A;
      for (const V of _.ids) E = p(V, E + le.top);
      _.ids.length === 0 && (E += le.top + t.stageHeight / 2);
      const R = E + le.bottom;
      d.set(_.lane, [...d.get(_.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: R - f }, title: A }]), f = R + le.gap;
    }
  } else
    for (const O of e.stages) f = p(O, f + ct.top) + ct.columnGap;
  const m = (O) => {
    const _ = u.get(O) ?? { y: 0, height: 0 };
    return { x: c, y: yl(_, n) };
  }, b = e.stages, g = m(b[0] ?? ""), w = m(b[b.length - 1] ?? ""), k = [{ x: a - pe.slot - n.width / 2, y: g.y }, ...b.map(m), { x: l + pe.slot + n.width / 2, y: w.y }], y = [[k[0], g]], x = [], M = a - pe.swing - n.width / 2;
  for (let O = 1; O < b.length; O++) {
    const _ = b[O - 1] ?? "", A = b[O] ?? "", E = m(_), R = m(A);
    y.push([E, { x: M, y: E.y }, { x: M, y: R.y }, R]);
    const V = u.get(_) ?? { y: 0, height: 0 }, W = u.get(A) ?? { y: 0 };
    x.push({ from: _, to: A, points: [{ x: c, y: V.y + V.height }, { x: c, y: W.y }] });
  }
  return y.push([w, k[k.length - 1]]), { stages: u, lanes: d, connectors: x, places: k, legs: y, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function pa(t, e) {
  return { x: t.x - e.width / 2 - pe.halo, y: t.y - e.height / 2 - pe.halo, width: e.width + 2 * pe.halo, height: e.height + 2 * pe.halo };
}
function my(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Ue.overhang, y: p.y - Ue.overhang, width: p.width + 2 * Ue.overhang, height: p.height + 2 * Ue.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(pa(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const b of p) o.push(pa(b, s));
  });
  const i = mt(o), a = ct.margin - i.x, c = ct.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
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
    bounds: { x: 0, y: 0, width: i.width + 2 * ct.margin, height: i.height + 2 * ct.margin }
  };
}
function gy(t, e, n) {
  return e <= 1 || n === "column" ? py(t) : fy(t, e, n);
}
function by(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function ma(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function vy(t) {
  const e = (r) => r.reduce((i, a) => a.zoom > i.zoom ? a : i), n = t.filter((r) => r.zoom >= sr);
  if (n.length > 0) {
    const r = Math.min(...n.map((c) => c.split)), i = n.filter((c) => c.split === r), a = e(i).zoom * ua.keep;
    return [...i.filter((c) => c.zoom >= a)].sort(ma)[0];
  }
  const s = e(t);
  return [...t.filter((r) => r.zoom >= s.zoom / ua.tie)].sort((r, i) => r.split - i.split || ma(r, i))[0] ?? s;
}
function yy(t, e, n) {
  const s = ly(t, e), o = ss(t.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ie.height * n, e), r = [], i = (a, c) => {
    const l = my(s, gy(s, a, c), n);
    r.push({ layout: l, zoom: ry(l.bounds.width, l.bounds.height, n, o), split: l.split, turns: l.turns, columns: l.columns });
  };
  for (const a of by(t.count))
    a <= 1 || (i(a, "blocks"), t.hasLanes && (i(a, "runs"), i(a, "whole")));
  return i(1, "column"), r;
}
function kl(t, e, n) {
  return vy(yy(t, e, n)).layout;
}
function wy(t, e) {
  const n = t.places.length - 2, s = Math.max(-1, Math.min(n, e)), o = Math.floor(s);
  return s - o < 1e-9 ? Os(t, o) : new Tr(t.legs[o + 1] ?? []).at(s - o).point;
}
function Os(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const xy = [
  { name: "stage", line: !1, hideable: !1, patch: { status: rn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Lt = "start", Pn = "end";
class Ir {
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
  index = new po(xy);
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
    return e === Lt || e === Pn || this.positions.has(e);
  }
  position(e) {
    return e === Lt ? -1 : e === Pn ? this.stages.length : this.positions.get(e) ?? -1;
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
    let n = Lt;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), e.push(this.position(n));
    return e;
  }
}
const $l = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function ky(t) {
  const e = 1 + (t - 1) * $l.regularShare;
  return {
    width(n, s) {
      const o = Gs.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? t : e);
    }
  };
}
const $y = $l.bold.map(ky), Wn = /* @__PURE__ */ new Map(), My = 64, Oo = { label: 16, sublabel: 18 };
function Sy(t, e, n) {
  return {
    width: (t * sr + 2 * ie.pad) / ie.width * Ke.width,
    height: (e * sr + 2 * ie.pad + n) / ie.height * Ke.height
  };
}
function ga(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${ge(e)})` : "";
}
function _y(t) {
  const e = new Ir(t), n = t.steps.flatMap((i) => i.title !== void 0 ? [i.title] : []), s = (i) => Math.max(i.width / Ke.width, i.height / Ke.height);
  let o = { width: 0, height: 0 };
  for (const i of $y) {
    const a = kl(e, i, or), c = Sy(a.bounds.width, a.bounds.height, ss(n, ie.width, i));
    s(c) > s(o) && (o = c);
  }
  const r = 'Steps whose "camera" names only a few stages still show those readable.';
  return e.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Oo.label)} characters so that each stage stays one column wide${ga(e)}. ${r}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Oo.label)} characters and sublabels to about ${String(Oo.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${r}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${ga(e)} and the item, or merge routine stages into one. ${r}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${r}`
  };
}
function Ey(t) {
  const e = JSON.stringify(t), n = Wn.get(e);
  if (n) return n;
  const s = _y(t);
  if (Wn.size >= My) {
    const o = Wn.keys().next().value;
    o !== void 0 && Wn.delete(o);
  }
  return Wn.set(e, s), s;
}
const En = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, Js = "token";
function zy(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function Ml(t) {
  return {
    initial: () => ({ at: Lt, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = zy(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${T(e)} is ${pn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${T(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, r = o !== Lt && o !== Pn && t.isStage(o) ? [o] : [];
      return [{ id: Js, kind: "token", targets: r, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: Me.main, arrives: r }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? Js : void 0
  };
}
function Oy(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${T(i.id)} is already used at ${Kt(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Xt(n, ["stages"], e.stages.length, En.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && Xt(n, ["lanes"], s.length, En.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ze(n, ["item"], e.item, En.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => pt(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (pt(n, c, i), (i.id === Lt || i.id === Pn) && n.error([...c, "id"], `A stage may not have the id ${T(i.id)}: "at": ${T(i.id)} names the place ${i.id === Lt ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${T(`${i.id}-${i.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((l) => l !== i.id && l.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), i.lane === void 0) {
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
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${T(i.lane)}.`, et(i.lane, o) ?? `Lanes: ${ge(o)}.`);
    }
  });
}
function Ty(t, e, n) {
  const s = [Lt, Pn, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${ge(t.stages.filter((h) => h !== Lt && h !== Pn))}.`;
    if (i === "") {
      n.error(a, '"at" is empty.', l);
      return;
    }
    if (c?.type === "lane") {
      n.error(a, `${T(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${ge(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${T(i)}.`, et(i, s) ?? l);
  });
}
function Ay(t, e, n) {
  const s = n.sink, o = new Ir(e);
  Oy(o, e, s), Ze(s, ["title"], e.title, X.sceneTitle, "The title"), Ze(s, ["summary"], e.summary, X.summary, "The summary"), fo(s, e.steps.length, n.inDeck), Ty(o, e, s);
  const i = new an(o.index, e.steps, Ml(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function Ts(t) {
  return { from: t, to: t, travel: !1, fraction: 1, position: t, out: 0, in: 1 };
}
function Ry(t, e, n, s, o) {
  const r = n.byId.get(Js);
  if (!r || t === e) return Ts(e);
  const i = Qe(r, s);
  if (o === "reduced") return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - i, in: i };
  if (e < t) return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - Ie(2 * i), in: Ie(2 * i - 1) };
  if (i >= 1) return Ts(e);
  if (i <= 0) return Ts(t);
  const a = jt(i);
  return { from: t, to: e, travel: !0, fraction: a, position: t + (e - t) * a, out: 0, in: 1 };
}
function Py(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function Iy(t, e, n) {
  return t === e ? Ie(n - e) : t > e ? Ie(n - (t - 1)) : null;
}
function Cy(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = e.objectFrames(n, i, o, r, () => 1), h = a.lasting.position, u = c.lasting.position, d = o.byId.get(Js);
  if (d && r === "full" && u > h) {
    const f = h + (u - h) * jt(Qe(d, i));
    t.stages.forEach((p, m) => {
      const b = l.get(p);
      if (!b || b.status.from === b.status.to || m > u || a.set.get(p)?.status !== c.set.get(p)?.status) return;
      const g = Iy(m, h, f);
      g !== null && l.set(p, { ...b, status: { ...b.status, p: g } });
    });
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Py(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: l,
    token: Ry(h, u, o, i, r),
    busyPhase: zr(i, r)
  };
}
function ba(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: Ts(r.lasting.position), busyPhase: 0 };
}
const jy = 9, At = { stage: 6, glyph: jy, label: 3 }, va = { stage: 10, lane: 4 }, qs = 9;
class Ly {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = Ye(0, 0, o.width, o.height, Ue.radius), this.root = z(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: lt(o.x, o.y) }, n), this.rings = new Ft(e, z(e, "g", {}, this.root)), this.fill = z(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: z(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = z(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new rt(e, c, "rv-label", C.label, i.measure));
    const l = z(e, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new rt(e, l, h, r.subStyle, i.measure)), this.mark = new gt(e, this.root, Zt, (u, d) => ({ element: nn(u, d), dots: [] })), this.status = new gt(e, this.root, rn, (u, d) => d === "idle" ? null : mo(u, d)), this.badge = new Cn(e, this.root, i);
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
    return o === void 0 && (o = Je(e, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * vt(e);
    if (q(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = tt(e.status, "off"), a = tt(e.mark, "removed");
    q(this.fill, 1 - i), q(this.hatch, tt(e.status, "error")), Ce(e.mark).forEach(([f, p], m) => {
      const b = this.outlines[m];
      b && (b.mark !== f && (b.mark = f, D(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), q(b.el, p));
    });
    const c = gl(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, h = o / 2, u = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null;
    Ce(e.label).forEach(([f, p], m) => {
      const b = this.labels[m];
      b && (b.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: C.label.line }), b.opacity(p), b.strike(a), b.fill(u));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * C.label.line + Ue.subGap;
    Ce(e.sublabel).forEach(([f, p], m) => {
      const b = this.subs[m];
      b && (b.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: Ye(-f, -f, o + 2 * f, r + 2 * f, Ue.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = bt(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - qs - 1, width: n, height: 2 * qs + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - At.glyph, y: e.y - At.glyph, width: 2 * At.glyph, height: 2 * At.glyph },
      { x: e.x - At.glyph, y: e.y + e.height - At.glyph, width: 2 * At.glyph, height: 2 * At.glyph }
    ];
  }
}
class Ny {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = z(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Ft(e, z(e, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: le.radius };
      z(e, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: z(e, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new rt(e, this.root, "rv-group-label", C.groupLabel, i.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new gt(e, this.root, Zt, (a, c) => ({ element: nn(a, c), dots: [] })), this.badge = new Cn(e, this.root, i);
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
    const n = e.visible * vt(e);
    if (q(this.root, n), n <= 0) return;
    const s = tt(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      Ce(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, D(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), q(u.el, l));
      }), Ce(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: a.x + le.labelPad, y: a.y + le.titleTop, anchor: "start", width: le.maxText, line: C.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: Ye(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, le.radius + c) }));
    }
    const o = this.first.rect, r = o.y + le.titleTop + C.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + le.labelPad + this.titleWidth + le.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - le.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = bt(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + le.titleTop + C.groupLabel.line / 2;
    return { x: o.x + o.width - le.badgeEnd - s, y: r - qs - 1, width: s, height: 2 * qs + 2 };
  }
}
function Zy(t, e) {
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
class Dy {
  constructor(e, n, s) {
    this.connector = s, this.root = z(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, h = { x: r.x - c * xe.back, y: r.y - l * xe.back }, u = { x: h.x - c * xe.length, y: h.y - l * xe.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    z(e, "path", { class: "rv-edge-line", d: Zy(d, nr.radius) }, this.root);
    const f = -l * xe.half, p = c * xe.half;
    z(e, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(u.x + f)} ${$(u.y + p)}L${$(u.x - f)} ${$(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? vt(e) : 1, o = n ? vt(n) : 1;
    q(this.root, Math.min(s, o));
  }
}
class ya {
  root;
  constructor(e, n, s) {
    this.root = z(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = Ye(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    z(e, "path", { class: "rv-token-halo", d: i }, this.root), z(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = z(e, "text", { class: "rv-token-text", "dominant-baseline": "central", "text-anchor": "middle", x: 0, y: -r / 2 + pe.padY + c * C.packet.line + C.packet.line / 2 + 0.5 }, this.root);
      l.textContent = a;
    }), q(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      q(this.root, 0);
      return;
    }
    D(this.root, "transform", lt(e.x, e.y)), q(this.root, n);
  }
}
class Fy {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = fa(n.aspect), this.layout = kl(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-pipeline" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", {}, this.content), a = z(s, "g", {}, this.content), c = z(s, "g", {}, this.content), l = z(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new Ny(s, i, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new Dy(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new Ly(s, c, h, u, d, n, `url(#${r})`));
    }
    this.tokens = [new ya(s, l, this.layout.token), new ya(s, l, this.layout.token)];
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
    return fa(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  tokenRect(e) {
    const n = Os(this.layout, e), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(e);
      return o && o.length > 0 ? Oe(mt(o.map((r) => r.rect)), va.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? Oe(mt([s, this.tokenRect(n.position)]), va.stage) : void 0;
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
      o.push(Oe(c.rect, At.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Oe(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Oe(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Oe(this.tokenRect(s.lasting.position), At.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(wy(this.layout, e.position), 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? Os(this.layout, e.from) : null, e.out), s.place(Os(this.layout, e.to), e.in);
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
class Wy {
  constructor(e) {
    this.scene = e, this.model = new Ir(e), this.machine = new an(this.model.index, e.steps, Ml(this.model));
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
    return e < 0 ? ba(this.machine, -1, 0, o, !1) : Cy(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return ba(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Fy(this, e);
  }
}
function To(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Gy(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => To({ ...n })),
    steps: t.steps.map((n) => To({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => To({ ...n }))), e;
}
const Hy = je({
  id: nt,
  label: St,
  ...Mt
}), Uy = je({
  id: nt,
  label: St,
  sublabel: co.optional(),
  lane: nt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...Mt
}), By = {
  item: Ge().min(1).max(En.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: ke(Hy).max(En.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: ke(Uy).min(1).max(En.stages.hard).describe("The stages, in the order the item passes them")
}, Vy = {
  at: Ge().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, Xy = lo("pipeline", By, Vy), Yy = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(pe.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(C.packet.size)}px; font-weight: ${String(C.packet.weight)}; }
`, Jy = uo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: Xy,
  css: Yy,
  normalise: Gy,
  check: Ay,
  size: (t) => Ey(t),
  engine: (t) => new Wy(t)
}), de = {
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
  titleLinePx: ie.height / 60,
  tie: 0.01
}, Vt = 13, ir = 16 / 9, wa = [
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
function qy(t) {
  let e = 0, n = wa.length - 1;
  for (; e <= n; ) {
    const s = e + n >> 1, o = wa[s];
    if (t < o[0]) n = s - 1;
    else if (t > o[1]) e = s + 1;
    else return !0;
  }
  return !1;
}
const Ky = /^[\p{Lu}\p{Nd}]$/u;
function Sl(t, e) {
  let n = 0;
  for (const s of t)
    qy(s.codePointAt(0) ?? 0) ? n += de.wide : e === "mono" ? n += de.mono : e === "semibold" ? n += Ky.test(s) ? de.semiboldTall : de.semibold : n += de.ui;
  return n;
}
function os(t) {
  return t === null ? "null" : typeof t == "number" ? Fm(t) : typeof t == "boolean" ? t ? "true" : "false" : t;
}
function As(t) {
  return Sl(os(t), "mono");
}
function qt(t, e, n) {
  const s = [];
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.[n];
    typeof r == "string" && s.push(r);
  }
  return s;
}
function xs(t, e) {
  return Math.max(0, ...t.map((n) => Sl(n, e)));
}
function Qy(t) {
  return t <= 1 ? [[[0]]] : t === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function _l(t, e, n) {
  let s = 0, o = 0;
  return e.forEach((r, i) => {
    let a = 0, c = 0;
    r.forEach((l, h) => {
      const u = t[l];
      a += u.width + (h > 0 ? n : 0), c = Math.max(c, u.height);
    }), s = Math.max(s, a), o += c + (i > 0 ? n : 0);
  }), { width: s, height: o };
}
function ew(t, e, n) {
  const s = Math.sqrt(ie.width * ie.height * e), o = s / e;
  return Math.min((s - 2 * ie.pad) / Math.max(1e-6, t.width), (o - 2 * ie.pad - n * de.titleLinePx) / Math.max(1e-6, t.height), Vt * ie.maxScale);
}
function El(t, e, n) {
  let s = null;
  for (const o of Qy(t.length)) {
    const r = ew(_l(t, o, de.gap), e, n);
    (!s || r > s.px * (1 + de.tie)) && (s = { lines: o, px: r });
  }
  return s?.lines ?? [[0]];
}
function zl(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const c of t.tables.values()) {
    const l = /* @__PURE__ */ new Map(), h = (b, g) => l.set(b, Math.max(l.get(b) ?? 0, g));
    for (const b of e) {
      for (const [g, w] of b.tables.get(c.id)?.values ?? []) {
        const k = t.get(g)?.column;
        k != null && h(k, As(w));
      }
      for (const g of b.changes) {
        if (g.kind !== "update" || g.table !== c.id || !g.previous) continue;
        const w = t.get(g.target)?.column;
        w != null && h(w, As(g.previous.value) + As(g.value) + de.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const b of c.columns) {
      const g = [...b.sublabel !== null ? [b.sublabel] : [], ...qt(t, b.global, "sublabel")];
      g.length > 0 && (u = !0);
      const w = xs([b.label, ...qt(t, b.global, "label")], "semibold");
      d.set(b.id, de.pad + Math.max(w + de.glyph, xs(g, "mono"), l.get(b.id) ?? 0));
    }
    const f = qt(t, c.id, "badge"), p = xs([c.def.label, ...qt(t, c.id, "label")], "semibold") + de.glyph + (f.length > 0 ? xs(f, "ui") + de.pad : 0), m = de.bar + [...d.values()].reduce((b, g) => b + g, 0);
    n.set(c.id, {
      id: c.id,
      width: de.tablePad + Math.max(p, m),
      height: de.title + de.header + (u ? de.sub : 0) + de.row * c.rows.length + de.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = t.scene.steps.flatMap((c) => c.title !== void 0 ? [c.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((c) => [...c].length)) <= de.titleChars ? de.titleShort : de.titleLong, r = [...n.values()], i = El(r, ir, o), a = _l(r, i, de.gap);
  return { tables: n, lines: i, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + de.pictureX, pictureHeight: a.height + de.pictureY + o };
}
const tw = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function ar(t, e) {
  return `${t}.${e}`;
}
function Rs(t, e) {
  return `${t}#${e}`;
}
function Sn(t, e, n) {
  return `${t}#${e}.${n}`;
}
class Cr {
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
  index = new po(tw);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(e, n, s) {
    const o = { id: n.id, global: ar(e.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    e.columns.push(o), e.columnById.set(n.id, o);
  }
  addRow(e, n, s) {
    const o = { id: n.id, global: Rs(e.id, n.id), insertedAt: s, cells: n.cells, def: n };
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
const nw = ["insert", "update", "delete", "addColumn", "removeColumn"];
function sw(t, e) {
  return t === e || typeof t == "number" && typeof e == "number" && Number.isNaN(t) && Number.isNaN(e);
}
function Ol(t) {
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
const ow = { error: () => {
}, warn: () => {
} };
function xa(t, e) {
  const n = t.lastIndexOf(e);
  return n > 0 ? t.slice(n + 1) : null;
}
class rw {
  constructor(e, n, s, o, r = ow) {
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
    const s = ["apply", n], o = nw.filter((c) => e[c] !== void 0);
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
    o ? this.report.error(n, `${T(e)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${ge(r)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${T(e)}.`, et(e, r) ?? `Tables of this scene: ${ge(r)}.`);
  }
  rowsList(e, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${T(e.id)} here: ${ge(s)}.` : `${T(e.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(e, n, s, o, r) {
    if (!e.rowById.has(s)) {
      const i = xa(s, "#");
      return i !== null && e.rowById.has(i) ? (this.report.error(o, `${T(s)} is not a row id of ${T(e.id)}.`, `Write the row's own id, ${T(i)}: "${r}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(s)} in ${T(e.id)}.`, et(s, n.rows) ?? this.rowsList(e, n)), null);
    }
    if (!n.rows.includes(s)) {
      const i = e.rowById.get(s)?.insertedAt ?? 1 / 0;
      return i === this.step ? this.report.error(o, `The row ${T(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(s)} does not exist yet: steps[${String(i)}] inserts it.`, `Change it from steps[${String(i + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(e, n, s, o, r) {
    if (!e.columnById.has(s)) {
      const a = xa(s, ".");
      return a !== null && e.columnById.has(a) && s.startsWith(`${e.id}.`) ? (this.report.error(o, `${T(s)} is not a column id of ${T(e.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(s)} in ${T(e.id)}.`, et(s, n.columns) ?? `Columns of ${T(e.id)} here: ${ge(n.columns)}.`), null);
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
      const h = r.deleted.get(o.id), u = iw(o.id, e.rows.map((d) => d.id));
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
    const l = Rs(e.id, o.id);
    r.rows.push(o.id), this.add(l);
    for (const h of r.columns) this.add(Sn(e.id, o.id, h));
    for (const [h, u] of a) r.values.set(Sn(e.id, o.id, h), u);
    this.inserted.set(l, s), this.mark(l, "added"), this.push({ kind: "insert", table: e.id, target: l, entry: s });
  }
  update(e, n, s) {
    const o = this.table(e.id), r = ["apply", s], i = this.resolveRow(e, o, n.update, [...r, "update"], "update");
    if (i === null) return;
    const a = Rs(e.id, i), c = o.deleted.get(i);
    if (c !== void 0) {
      c === this.step ? this.report.error([...r, "update"], `The row ${T(i)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...r, "update"], `The row ${T(i)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...r, "update"], `The row ${T(i)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...r, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${T(e.id)} here: ${ge(o.columns)}.`);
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
        if (o.values.has(f) && sw(m, p)) {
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
    const a = Rs(e.id, i), c = o.deleted.get(i);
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
    const a = ar(e.id, o.id);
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
    const i = ar(e.id, r);
    o.removed.set(r, this.step), this.mark(i, "removed"), this.push({ kind: "removeColumn", table: e.id, target: i, entry: s });
  }
}
function iw(t, e) {
  const n = /^(.*?)(\d+)$/.exec(t), s = n ? n[1] : `${t}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; e.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function jr(t, e, n, s, o, r) {
  return !n || n.length === 0 ? { tables: e.tables, exists: e.exists, changes: [] } : new rw(t, e, s, o, r).run(n);
}
const me = {
  title: C.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(me.title.size, me.column.size, me.value.size);
const Tt = Vt, Y = {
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
}, ka = 1.25;
function $a(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / ir) / Math.log(ka));
  return ir * ka ** Math.max(-8, Math.min(8, e));
}
function Tl(t) {
  return t === null ? me.nullValue : me.value;
}
function Ks(t, e) {
  const n = os(t);
  return n === "" ? 0 : e.width(n, Tl(t));
}
function Kn(t, e) {
  return Math.max(Ks(t, e), As(t) * Vt);
}
function aw(t) {
  const e = [Ol(t)];
  return t.scene.steps.forEach((n, s) => e.push(jr(t, e[e.length - 1], n.apply, s, null))), e;
}
function Al(t, e) {
  return t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function cw(t, e, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || Al(t, n.global) ? !0 : e.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function lw(t, e, n, s) {
  const o = [];
  for (const r of t.tables.values()) {
    const i = s.tables.get(r.id);
    if (!i) continue;
    const a = /* @__PURE__ */ new Map(), c = (A, E) => a.set(A, Math.max(a.get(A) ?? 0, E));
    for (const A of e) {
      for (const [E, R] of A.tables.get(r.id)?.values ?? []) {
        const V = t.get(E)?.column;
        V != null && c(V, Kn(R, n) + 2 * Y.minPad);
      }
      for (const E of A.changes) {
        if (E.kind !== "update" || E.table !== r.id || !E.previous) continue;
        const R = t.get(E.target)?.column;
        if (R == null) continue;
        const V = Kn(E.previous.value, n), W = Kn(E.value, n);
        c(R, V + (V > 0 && W > 0 ? Y.oldGap : 0) + W + 2 * Y.minPad);
      }
    }
    const l = [], h = /* @__PURE__ */ new Map();
    let u = Y.gutter;
    for (const A of r.columns) {
      const E = cw(t, e, A);
      for (const U of [A.label, ...qt(t, A.global, "label")]) c(A.id, Y.padX + n.width(U, me.column) + (E ? Y.markGap + Y.markSize : 0) + Y.labelEnd);
      for (const U of [...A.sublabel !== null ? [A.sublabel] : [], ...qt(t, A.global, "sublabel")]) c(A.id, n.width(U, me.sub) + 2 * Y.minPad);
      const R = (i.columns.get(A.id) ?? 0) * Vt, V = Math.max(Y.barMin, a.get(A.id) ?? 0);
      V > R + 0.01 && h.set(A.id, V - R);
      const W = Math.max(R, V);
      l.push({ id: A.id, global: A.global, x: u, width: W, align: A.align }), u += W;
    }
    const d = [r.def.label, ...qt(t, r.id, "label")], f = qt(t, r.id, "badge"), p = Math.max(0, ...d.map((A) => n.width(A, me.title))), m = r.def.change !== void 0 || Al(t, r.id), b = Math.max(0, ...f.map((A) => bt(A, n))), g = Y.titlePadX + p + (m ? Y.markGap + Y.markSize : 0) + (b > 0 ? Y.badgeGap + b : 0) + Y.titleRight, w = (de.tablePad + i.title) * Vt, k = Math.max(i.width * Vt, u + Y.right, g), y = Y.title + (Y.header - me.column.line) / 2, x = y + me.column.line, M = Y.title + Y.header + (i.sub ? Y.sub : 0), O = r.rows.map((A, E) => ({ id: A.id, global: A.global, y: M + E * Y.row })), _ = M + O.length * Y.row + Y.bottom;
    o.push({
      id: r.id,
      width: k,
      height: _,
      box: { id: r.id, width: k, height: _, titleNeed: g, sub: i.sub, marked: m, labelY: y, subY: x, rowsTop: M, columns: l, rows: O, estimate: { width: i.width * Vt, height: i.height * Vt }, over: { columns: h, title: Math.max(0, g - w) } }
    });
  }
  return o;
}
function hw(t, e) {
  const n = t.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, o = 0;
  return e.forEach((r, i) => {
    let a = 0, c = 0;
    r.forEach((l, h) => {
      const u = t[l];
      n[l] = { x: a, y: s, width: u.width, height: u.height }, a += u.width + (h < r.length - 1 ? Y.gapX : 0), c = Math.max(c, u.height);
    }), o = Math.max(o, a), s += c + (i < e.length - 1 ? Y.gapY : 0);
  }), { rects: n, width: o, height: s };
}
class uw {
  constructor(e, n, s) {
    this.model = e, this.estimate = zl(e, n), this.sized = lw(e, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(e) {
    const n = El([...this.estimate.tables.values()], e, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(e) {
    const { lines: n, key: s } = this.choose(e), o = hw(this.sized, n), r = /* @__PURE__ */ new Map();
    return this.sized.forEach((i, a) => {
      const c = o.rects[a];
      r.set(i.id, { ...i.box, x: c.x, y: c.y });
    }), { tables: r, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const Gn = /* @__PURE__ */ new Map(), dw = 64;
function fw(t) {
  const e = JSON.stringify(t), n = Gn.get(e);
  if (n) return n;
  const s = gw(t);
  if (Gn.size >= dw) {
    const o = Gn.keys().next().value;
    o !== void 0 && Gn.delete(o);
  }
  return Gn.set(e, s), s;
}
function pw(t) {
  const e = /* @__PURE__ */ new Set(), n = (s) => e.add(os(s));
  for (const s of t.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of t.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...e].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function mw(t) {
  const e = new Cr(t);
  return zl(e, aw(e));
}
function gw(t) {
  const e = mw(t), n = pw(t), s = t.tables.length > 1;
  return {
    width: e.pictureWidth,
    height: e.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${ge(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const mn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, bw = ["left", "right"], Rl = ao([Ge().meta({ maxLength: X.valueText.hard }), Mr(), bn(), cm()]), Lr = Fs(Ge().min(1), Rl).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), Pl = wt(bw).optional().describe("left (default) or right, for numbers"), Il = co.optional().describe("Type or constraint as the code declares it, drawn under the header"), vw = je({
  id: nt,
  label: St.describe("The real column name"),
  sublabel: Il,
  align: Pl,
  ...Mt
}), yw = je({
  id: nt,
  cells: Lr,
  ...Mt
}), ww = je({
  id: nt,
  label: St.describe("The real table name"),
  hidden: bn().optional(),
  columns: ke(vw).max(mn.columns.hard).meta({ minItems: 1 }),
  rows: ke(yw).max(mn.rows.hard),
  ...Mt
}), Cl = es().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), jl = {
  note: Mt.note,
  ref: ke(Cc).max(X.refEntries.hard).optional(),
  data: jc.optional()
}, xw = je({
  id: nt,
  cells: Lr,
  ...jl,
  change: Cl
}), kw = je({
  id: nt,
  label: St.describe("The real column name"),
  sublabel: Il,
  align: Pl,
  ...jl,
  change: Cl
}), $w = je({
  table: at.describe("Id of the table this entry changes"),
  insert: xw.optional().describe("A new row, appended after the last row and marked as added"),
  update: Ge().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: Lr.optional().describe('With "update": the new values by column id'),
  delete: Ge().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: kw.optional().describe("A new column, appended after the last column and marked as added"),
  fill: Rl.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Ge().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), Mw = {
  tables: ke(ww).min(1).max(mn.tables.hard)
}, Sw = {
  apply: ke($w).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, _w = lo("table", Mw, Sw);
function Ma(t, e, n) {
  const s = t.get(e)?.type;
  return s === void 0 || s === "table" || n.exists.has(e);
}
function Ll(t, e) {
  const n = t.get(e), s = t.createdAt(e);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = t.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function Ew(t, e) {
  let n;
  for (const s of e.changes) s.target === t && (n = `${s.kind}:${t}`);
  return n;
}
function Sa(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const o = (r, i) => n.changes.some((a) => a.kind === r && a.target === i) ? `${r}:${i ?? ""}` : void 0;
  if (s.type === "row") return o("insert", e);
  if (s.type === "column") return o("addColumn", e);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Nl(t) {
  return {
    initial: () => Ol(t),
    lasting: (e, n, s, o) => jr(t, e, n.apply, o, s),
    moment: (e, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (e, n) => Ma(t, e, n),
    gateReason: (e, n) => Ma(t, e, n.lasting) ? void 0 : Ll(t, e),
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
    carries: (e, n, s) => n === "mark" ? Ew(e, s.cur.lasting) : void 0
  };
}
function Nr(t, e, n, s) {
  const o = os(n), r = typeof n == "string" ? "" : " as text";
  o.length > X.valueText.hard ? t.error(e, `The value ${s} is ${String(o.length)} characters long${r}; the limit is ${String(X.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > X.valueText.recommended && t.warn(e, `The value ${s} is ${String(o.length)} characters long${r}; up to ${String(X.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function _a(t, e, n) {
  for (const [s, o] of Object.entries(n)) Nr(t, [...e, s], o, `in ${T(s)}`);
}
function Ea(t, e, n, s, o, r) {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, r);
}
function zw(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The table id ${T(s.id)} is already used at ${Kt(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of t.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${T(s.id)} is already used in this table at ${Kt(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of t.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${T(s.id)} is already used in this table at ${Kt(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  e.tables.length > mn.tables.recommended && n.warn(["tables"], `${String(e.tables.length)} tables in one scene; up to ${String(mn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), e.tables.forEach((s, o) => {
    const r = ["tables", o];
    pt(n, r, s), s.columns.forEach((l, h) => pt(n, [...r, "columns", h], l));
    const i = t.tables.get(s.id), a = i?.index === o ? i : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, h) => {
      const u = [...r, "rows", h];
      pt(n, u, l);
      for (const [d, f] of Object.entries(l.cells)) {
        const p = [...u, "cells", d];
        if (Nr(n, p, f, `in ${T(d)}`), c.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${T(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${T(d)} in ${T(s.id)}.`, et(d, c) ?? `Columns of ${T(s.id)}: ${ge(c)}.`);
      }
    }), a && Ow(n, r, a);
  });
}
function Ow(t, e, n) {
  const s = n.rows.some((r) => r.insertedAt >= 0), o = n.columns.some((r) => r.addedAt >= 0);
  Ea(t, [...e, "rows"], n.rows.length, mn.rows, `rows in ${T(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), Ea(t, [...e, "columns"], n.columns.length, mn.columns, `columns in ${T(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function Tw(t, e) {
  return {
    error: (n, s, o) => t.error([...e, ...n], s, o),
    warn: (n, s, o) => t.warn([...e, ...n], s, o)
  };
}
function Aw(t, e, n, s, o, r) {
  const i = ["steps", n];
  jr(t, s.lasting, e.apply, n, null, Tw(r, i)), (e.apply ?? []).forEach((a, c) => {
    const l = [...i, "apply", c];
    a.insert && (pt(r, [...l, "insert"], a.insert), _a(r, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && pt(r, [...l, "addColumn"], a.addColumn), a.cells && _a(r, [...l, "cells"], a.cells), a.fill !== void 0 && Nr(r, [...l, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(e[a] ?? {})) {
      const l = t.get(c);
      if (!l || l.type === "table" || o.lasting.exists.has(c)) continue;
      const h = t.createdAt(c);
      r.error([...i, a, c], `${T(c)} does not exist at this step: ${Ll(t, c)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(e.mark ?? {})) {
    const l = t.get(a);
    if (!l || c === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && h?.deleted.has(l.row) && r.error([...i, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && h?.removed.has(l.column) && r.error([...i, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function Rw(t, e) {
  t.tables.forEach((n, s) => {
    n.columns.length === 0 && e.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), t.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, r) => {
      o.insert?.change !== void 0 && e.error(["steps", s, "apply", r, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && e.error(["steps", s, "apply", r, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function Pw(t, e, n) {
  const s = n.sink;
  Rw(t, s);
  const o = new Cr(e);
  if (zw(o, e, s), Ze(s, ["title"], e.title, X.sceneTitle, "The title"), Ze(s, ["summary"], e.summary, X.summary, "The summary"), fo(s, e.steps.length, n.inDeck), s.errors.length > 0) return;
  const r = new an(o.index, e.steps, Nl(o)), i = r.refs(s);
  e.steps.forEach((a, c) => {
    i.checkCommon(c, a), Aw(o, a, c, r.state(c - 1), r.state(c), s);
  });
}
function Qs(t, e) {
  const n = t.lasting.tables.get(e.table)?.values;
  return n?.has(e.id) ? n.get(e.id) : void 0;
}
function eo(t, e) {
  const n = t.lasting.tables.get(e.table);
  return e.row !== null && n?.deleted.has(e.row) === !0 || e.column !== null && n?.removed.has(e.column) === !0;
}
function cr(t, e) {
  if (eo(t, e)) return "removed";
  const n = t.objects.get(e.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = e.containers;
  return t.objects.get(s ?? "")?.mark ?? t.objects.get(o ?? "")?.mark ?? null;
}
function Ps(t) {
  return t === "removed" ? 1 : 0;
}
function Iw(t, e, n, s, o, r) {
  if (!e) return 0;
  if (t) return 1;
  const i = Qe(n === void 0 ? void 0 : s.byId.get(n), o);
  return r === "reduced" ? i > 0 ? 1 : 0 : jt(i);
}
function Cw(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = (m) => Qe(m === void 0 ? void 0 : o.byId.get(m), i), h = e.objectFrames(n, i, o, r, (m) => l(Sa(t, m, c.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = dn(i, r);
  for (const m of t.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const V = a.lasting.exists.has(m.id), W = c.lasting.exists.has(m.id);
      (m.type === "row" ? u : d).set(m.id, Iw(V, W, Sa(t, m.id, c.lasting), o, i, r));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const b = Qs(c, m), g = c.moment.updates.get(m.id), w = [];
    let k = 1;
    if (g) {
      const V = l(`update:${m.id}`);
      if (g.previous) {
        const W = Ie(2 * V), U = Ie(2 * V - 1);
        k = U, r === "reduced" ? (W < 1 && w.push({ value: g.previous.value, beside: b, place: 0, opacity: 1 - W, struck: 0, leaving: !1 }), U > 0 && w.push({ value: g.previous.value, beside: b, place: 1, opacity: U, struck: 1, leaving: !1 })) : w.push({ value: g.previous.value, beside: b, place: jt(W), opacity: 1, struck: W, leaving: !1 });
      } else
        k = V;
    }
    const y = a.moment.updates.get(m.id);
    y?.previous && p > 0 && w.unshift({ value: y.previous.value, beside: Qs(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const x = h.get(m.id), M = eo(a, m), O = eo(c, m), _ = cr(a, m), A = cr(c, m);
    let E = 1;
    if (M !== O) {
      const [V, W] = m.containers;
      E = l(c.lasting.changes.some((U) => U.kind === "delete" && U.target === V) ? `delete:${V ?? ""}` : `removeColumn:${W ?? ""}`);
    } else if (_ !== A) {
      const V = h.get(m.id)?.mark, W = h.get(m.containers[0] ?? "")?.mark, U = h.get(m.containers[1] ?? "")?.mark;
      E = V && V.from !== V.to ? V.p : W && W.from !== W.to ? W.p : U && U.from !== U.to ? U.p : 1;
    }
    const R = He(M ? 1 : 0, O ? 1 : 0, M !== O ? E : 1);
    f.set(m.id, {
      id: m.id,
      value: b,
      valueIn: k,
      olds: w,
      struck: _ === A ? Ps(A) : He(Ps(_), Ps(A), E),
      own: x?.mark ?? ut(null, null, 1),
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
function za(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = r ? dn(s, o) : 0, l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of t.index.objects.values()) {
    const f = i.lasting.exists.has(d.id);
    if (d.type === "row" ? l.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = i.moment.updates.get(d.id), m = i.objects.get(d.id)?.mark ?? null, b = eo(i, d);
    u.set(d.id, {
      id: d.id,
      value: Qs(i, d),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, beside: Qs(i, d), place: 1, opacity: c, struck: 1, leaving: !0 }] : [],
      struck: Ps(cr(i, d)),
      own: ut(m, m, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: l, columns: h, cells: u };
}
const Bt = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, jw = 6, Ao = 4, ks = 8;
function go(t, e) {
  return new gt(t, e, Zt, (n, s) => ({ element: nn(n, s), dots: [] }));
}
function to(t) {
  return t > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(t * 100)}%, var(--rv-text))` : null;
}
function bo(t, e) {
  return e ? `${t} rv-m-${e}` : t;
}
class Oa {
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
      q(this.root, 0);
      return;
    }
    (!Object.is(e, this.value) || this.shown === "") && (this.value = e, this.shown = os(e), this.text.textContent = this.shown, D(this.text, "class", e === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Tl(e))), D(this.text, "x", n), D(this.text, "y", s + 0.5), D(this.text, "text-anchor", o), D(this.text, "style", e === null || to(i) === null ? null : `fill: ${to(i) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    D(this.strike, "x1", a - 1), D(this.strike, "x2", a + this.width + 1), D(this.strike, "y1", s + 1), D(this.strike, "y2", s + 1), q(this.strike, this.width > 0 ? i : 0), q(this.root, r);
  }
}
class Lw {
  constructor(e, n, s, o, r, i, a) {
    this.doc = e, this.id = o, this.rect = r, this.align = i, this.env = a, this.root = z(e, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Ft(e, this.ringRoot);
    const c = Oe(r, -2), l = Ye(c.x, c.y, c.width, c.height, Bt.radius);
    this.outlines = [0, 1].map(() => ({ el: z(e, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = z(e, "g", {}, this.root), this.value = new Oa(e, this.root, a), this.glyph = go(e, this.root);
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
  sideX(e) {
    const n = e > 0 ? e + Y.oldGap : 0;
    return this.align === "right" ? this.alignedX() - n : this.alignedX() + n;
  }
  draw(e, n) {
    const s = e && n ? e.visible * vt(e) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !e || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", r = this.rect.y + this.rect.height / 2, i = this.alignedX();
    this.value.draw(n.value, i, r, o, n.valueIn, n.struck);
    const a = (d) => d === void 0 ? 0 : Kn(d, this.env.measure), c = (d, f) => o === "end" ? [d - f, d] : [d, d + f], l = n.olds.map((d) => ({ piece: d, at: He(i, this.sideX(a(d.beside)), d.place), width: Ks(d.value, this.env.measure) })), h = [
      { extent: c(i, n.value === void 0 ? 0 : Ks(n.value, this.env.measure)), opacity: n.valueIn },
      ...l.filter((d) => !d.piece.leaving).map((d) => ({ extent: c(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < l.length; ) this.olds.push(new Oa(this.doc, this.oldLayer, this.env));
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
          const w = Math.max(b[0] - g.extent[1], g.extent[0] - b[1], 0);
          m *= Math.max(0, 1 - Bt.giveWay * g.opacity * (1 - Math.min(1, w / Y.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, r, o, m, Math.max(p.piece.struck, n.struck));
    }), Ce(n.own).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, D(m.el, "class", bo("rv-table-cellmark", d))), q(m.el, d === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Bt.inset, y: this.rect.y + this.rect.height - Bt.inset, scale: Bt.glyphScale }, 0), q(this.glyph.group, n.ownShare);
    const u = Oe(this.rect, -2);
    this.rings.draw(e.pulses, (d) => ({ d: Ye(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, Bt.radius + d) }));
  }
}
class Nw {
  constructor(e, n, s, o, r, i) {
    this.id = o, this.table = r, this.box = i, this.root = z(e, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Ft(e, this.ringRoot);
    const a = r.x + Y.gutter / 2, c = r.y + i.y;
    this.bars = [0, 1].map(() => ({ el: z(e, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + Y.row - 1 }, this.root), mark: void 0 })), this.glyph = go(e, this.root);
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
    return { x: this.table.x, y: this.table.y + this.box.y, width: e, height: Y.row };
  }
  draw(e, n) {
    const s = e ? e.visible * vt(e) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !e || s <= 0) return;
    Ce(e.mark).forEach(([r, i], a) => {
      const c = this.bars[a];
      c && (c.mark !== r && (c.mark = r, D(c.el, "class", bo("rv-table-bar", r))), q(c.el, r === null ? 0 : i));
    }), this.glyph.draw(e.mark, { x: this.table.x + Y.gutter / 2, y: this.table.y + this.box.y + Y.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(e.pulses, (r) => ({ d: Ye(o.x - r, o.y - r, o.width + 2 * r, o.height + 2 * r, 4 + r) }));
  }
}
class Zw {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.table = r, this.box = i, this.root = z(e, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Ft(e, this.ringRoot);
    const c = r.y + Y.title + Y.barTop, l = r.x + i.x + 4, h = r.x + i.x + i.width - 4;
    this.bars = [0, 1].map(() => ({ el: z(e, "line", { class: "rv-table-bar", x1: l, x2: h, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = go(e, this.root), this.labels = [0, 1].map(() => new rt(e, this.root, "rv-table-col", me.column, a.measure)), this.subs = [0, 1].map(() => new rt(e, this.root, "rv-table-sub rv-mono", me.sub, a.measure));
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
    const n = e + Y.markGap + Y.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + me.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - Y.padX : this.table.x + this.box.x + Y.padX;
  }
  rect(e) {
    return { x: this.table.x + this.box.x, y: this.table.y + Y.title, width: this.box.width, height: e - (this.table.y + Y.title) };
  }
  draw(e, n) {
    const s = e ? e.visible * vt(e) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !e || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", r = tt(e.mark, "removed");
    Ce(e.label).forEach(([a, c], l) => {
      const h = this.labels[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: me.column.line }), h.opacity(c), h.strike(r), h.fill(to(r)), l === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), Ce(e.sublabel).forEach(([a, c], l) => {
      const h = this.subs[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: me.sub.line }), h.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), Ce(e.mark).forEach(([a, c], l) => {
      const h = this.bars[l];
      h && (h.mark !== a && (h.mark = a, D(h.el, "class", bo("rv-table-bar", a))), q(h.el, a === null ? 0 : c));
    }), this.glyph.draw(e.mark, { ...this.glyphAt(this.labelWidth), scale: Y.markScale }, 0);
    const i = this.rect(n);
    this.rings.draw(e.pulses, (a) => ({ d: Ye(i.x - a, i.y - a, i.width + 2 * a, i.height + 2 * a, 4 + a) }));
  }
}
class Dw {
  constructor(e, n, s, o, r) {
    this.id = s, this.box = o, this.back = z(e, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Ft(e, z(e, "g", {}, this.back)), this.fill = z(e, "path", { class: "rv-table-fill" }, this.back), this.titleBar = z(e, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = z(e, "line", { class: "rv-table-rule" }, this.back), this.headRule = z(e, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => z(e, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = z(e, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: z(e, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new rt(e, this.front, "rv-table-title", me.title, r.measure)), this.glyph = go(e, this.front), this.badge = new Cn(e, this.front, r);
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
    return { x: this.box.x + Y.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: Y.title };
  }
  draw(e, n, s, o) {
    const r = e ? e.visible * vt(e) : 0;
    if (q(this.back, r), q(this.front, r), !e || r <= 0) return;
    const { x: i, y: a } = this.box, c = Y.radius, l = Ye(i, a, n, s, c);
    D(this.fill, "d", l);
    const h = Y.title;
    D(this.titleBar, "d", `M${$(i + c)} ${$(a)}H${$(i + n - c)}A${c} ${c} 0 0 1 ${$(i + n)} ${$(a + c)}V${$(a + h)}H${$(i)}V${$(a + c)}A${c} ${c} 0 0 1 ${$(i + c)} ${$(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      D(d, "x1", i), D(d, "x2", i + n), D(d, "y1", f), D(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (D(d, "x1", i + 1), D(d, "x2", i + n - 1), D(d, "y1", a + p.y), D(d, "y2", a + p.y), q(d, o[f + 1] ?? 0));
    }), Ce(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, D(m.el, "class", bo("rv-outline", d))), D(m.el, "d", l), q(m.el, f));
    });
    const u = tt(e.mark, "removed");
    Ce(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: i + Y.titlePadX, y: a + (h - me.title.line) / 2, anchor: "start", width: 1e5, line: me.title.line }), m.opacity(f), m.strike(u), m.fill(to(u)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(e.mark, { x: i + Y.titlePadX + this.titleWidth + Y.markGap + Y.markSize / 2, y: a + h / 2, scale: Y.markScale }, 0), this.badge.draw(e.badge, { x: i + n - Y.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(e.pulses, (d) => ({ d: Ye(i - d, a - d, n + 2 * d, s + 2 * d, c + d) }));
  }
}
function Ta(t, e, n) {
  let s = Y.gutter;
  for (const i of t.columns) s += i.width * n(i.global);
  s += Y.right;
  const o = t.rows.map((i) => e(i.global)), r = t.rowsTop + o.reduce((i, a) => i + a * Y.row, 0) + Y.bottom;
  return { width: Math.max(t.titleNeed, s), height: r, shares: o };
}
class Fw {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.sizes = new uw(e.model, e.states.map((r) => r.lasting), n.measure), this.layout = this.sizes.layout($a(n.aspect)), this.element = z(s, "g", { class: "rv-scene rv-table-scene" });
    const o = z(s, "defs", {}, this.element);
    this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    for (const [r, i] of this.layout.tables) {
      if (!this.model.tables.get(r)) continue;
      const c = new Dw(s, this.content, r, i, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, h = z(s, "clipPath", { id: l }, o), u = z(s, "path", {}, h), d = z(s, "g", { "clip-path": `url(#${l})` }, this.content), f = z(s, "g", {}, d), p = z(s, "g", {}, d), m = z(s, "g", {}, d), b = z(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const g = [];
      for (const w of i.rows)
        for (const k of i.columns)
          g.push(new Lw(s, f, b, `${w.global}.${k.id}`, { x: i.x + k.x, y: i.y + w.y, width: k.width, height: Y.row }, k.align, n));
      this.parts.set(r, {
        box: i,
        frame: c,
        clip: u,
        columns: i.columns.map((w) => new Zw(s, m, b, w.global, i, w, n)),
        rows: i.rows.map((w) => new Nw(s, p, b, w.global, i, w)),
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
    return this.sizes.choose($a(e)).key === this.layout.key;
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
        return r ? { x: o.x + r.x, y: o.y + Y.title, width: r.width, height: o.height - Y.title } : void 0;
      case "row":
        return i ? { x: o.x, y: o.y + i.y, width: o.width, height: Y.row } : void 0;
      case "cell":
        return r && i ? { x: o.x + r.x, y: o.y + i.y, width: r.width, height: Y.row } : void 0;
    }
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = e.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Oe(mt(s), jw), scale: 1 };
  }
  extentAt(e, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return Ta(e, s, s);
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
    if (s.type === "table") return { x: o.box.x + Y.titlePadX - Ao, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(e, r)) + 2 * Ao, height: Y.title - 8 };
    if (s.type === "column") {
      const i = o.columns.find((c) => c.id === e), a = i ? this.columnLabelRect(i, o.box, r, !1) : null;
      return a ? Oe(a, Ao) : this.partRect(e);
    }
    if (s.type === "row") {
      const i = o.box.rows.find((a) => a.global === e);
      return i ? { x: o.box.x, y: o.box.y + i.y, width: this.extentAt(o.box, r).width, height: Y.row } : void 0;
    }
    return this.partRect(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), o = [], r = [], i = (c, l) => o.push({ x: c - ks, y: l - ks, width: 2 * ks, height: 2 * ks });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const h = l.box, u = this.extentAt(h, s), d = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (o.push({ x: h.x + Y.titlePadX - 2, y: h.y + 6, width: f + 4, height: Y.title - 12 }), d?.mark && i(h.x + Y.titlePadX + f + Y.markGap + Y.markSize / 2, h.y + Y.title / 2), d?.badge) {
        const k = bt(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - Y.badgeInset + 8 - k, y: h.y + Y.title / 2 - 10, width: k, height: 20 });
      }
      const p = h.x, m = h.y, b = p + u.width, g = m + u.height;
      r.push([
        { x: p, y: m },
        { x: b, y: m },
        { x: b, y: g },
        { x: p, y: g },
        { x: p, y: m }
      ]);
      const w = [m + Y.title, m + h.rowsTop, ...h.rows.filter((k) => s.lasting.exists.has(k.global)).map((k) => m + k.y + Y.row)];
      for (const k of w) k < g && r.push([{ x: p, y: k }, { x: b, y: k }]);
      for (const k of h.columns) s.lasting.exists.has(k.global) && r.push([{ x: p + k.x + k.width, y: m + Y.title }, { x: p + k.x + k.width, y: g }]);
      for (const k of l.columns) {
        if (!s.drawn.has(k.id)) continue;
        for (const x of [!1, !0]) {
          const M = this.columnLabelRect(k, h, s, x);
          M && o.push(Oe(M, 2));
        }
        const y = this.columnLabelRect(k, h, s, !1);
        if (s.objects.get(k.id)?.mark) {
          const x = k.glyphAt(y?.width ?? 0);
          i(x.x, x.y);
        }
      }
      for (const k of l.rows)
        s.drawn.has(k.id) && s.objects.get(k.id)?.mark && i(h.x + Y.gutter / 2, h.y + k.box.y + Y.row / 2);
      for (const k of l.cells) {
        if (!s.drawn.has(k.id)) continue;
        const y = s.lasting.tables.get(c)?.values, x = y?.has(k.id) ? y.get(k.id) : void 0, M = x === void 0 ? 0 : Kn(x, this.env.measure), O = s.moment.updates.get(k.id), _ = O?.previous ? Ks(O.previous.value, this.env.measure) : 0, A = M + (_ > 0 ? _ + (M > 0 ? Y.oldGap : 0) : 0);
        if (A > 0) {
          const E = k.align === "right" ? k.alignedX() - A : k.alignedX();
          o.push({ x: E - 2, y: k.rect.y + k.rect.height / 2 - me.value.line / 2, width: A + 4, height: me.value.line });
        }
        s.objects.get(k.id)?.mark && i(k.rect.x + Bt.inset, k.rect.y + k.rect.height - Bt.inset);
      }
    }
    const a = { rects: o, lines: r };
    return this.obstacleCache.set(e, a), a;
  }
  draw(e, n) {
    for (const [s, o] of this.parts) {
      const r = o.box, i = Ta(r, (c) => e.rows.get(c) ?? 0, (c) => e.columns.get(c) ?? 0);
      o.frame.draw(e.objects.get(s), i.width, i.height, i.shares), D(o.clip, "d", Ye(r.x, r.y, i.width, i.height, Y.radius));
      const a = r.y + i.height - Y.bottom;
      for (const c of o.columns) c.draw(e.objects.get(c.id), a);
      for (const c of o.rows) c.draw(e.objects.get(c.id), i.width);
      for (const c of o.cells) c.draw(e.objects.get(c.id), e.cells.get(c.id));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class Ww {
  constructor(e) {
    this.scene = e, this.model = new Cr(e), this.machine = new an(this.model.index, e.steps, Nl(this.model));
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
    return e < 0 ? za(this.model, this.machine, -1, 0, o, !1) : Cw(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return za(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Fw(this, e);
  }
}
function gn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Gw(t) {
  return gn({ ...t, align: t.align ?? "left" });
}
function Hw(t) {
  const { change: e, ...n } = t;
  return gn({ ...n, align: t.align ?? "left" });
}
function Uw(t) {
  const { columns: e, rows: n, ...s } = t;
  return { ...gn({ ...s }), columns: e.map(Gw), rows: n.map((o) => gn({ ...o, cells: { ...o.cells } })) };
}
function Bw(t) {
  const { addColumn: e, insert: n, cells: s, ...o } = t, r = gn({ ...o });
  if (n) {
    const { change: i, ...a } = n;
    r.insert = gn({ ...a, cells: { ...a.cells } });
  }
  return s && (r.cells = { ...s }), e && (r.addColumn = Hw(e)), r;
}
function Vw(t) {
  const { apply: e, ...n } = t, s = gn({ ...n });
  return e && (s.apply = e.map(Bw)), s;
}
function Xw(t) {
  const e = {
    version: 1,
    template: "table",
    title: t.title,
    tables: t.tables.map(Uw),
    steps: t.steps.map(Vw)
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Yw = `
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
`, Jw = uo({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: _w,
  css: Yw,
  normalise: Xw,
  check: (t, e, n) => {
    Pw(t, e, n);
  },
  size: (t) => fw(t),
  engine: (t) => new Ww(t)
}), qw = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: iv,
  pipeline: Jy,
  sequence: sy,
  table: Jw
}, Symbol.toStringTag, { value: "Module" })), no = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Aa(t) {
  const e = no.indexOf(t);
  return e < 0 ? no.length : e;
}
const rs = new Map(
  Object.values(qw).sort((t, e) => Aa(t.name) - Aa(e.name) || (t.name < e.name ? -1 : t.name > e.name ? 1 : 0)).map((t) => [t.name, t])
), xn = "http://www.w3.org/2000/svg";
class Kw {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = hr();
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
    const r = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = dn(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = Qe(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = dn(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new Qw(this.scene, e);
  }
}
const kn = { x: 0, y: 0, width: 420, height: 160 };
class Qw {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(xn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(xn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(xn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(xn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(kn.width)), o.setAttribute("height", String(kn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(xn, "text");
    r.setAttribute("x", String(kn.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(xn, "text");
    i.setAttribute("x", String(kn.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...kn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...kn }], lines: [] };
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
const e0 = { drawn: rs, named: no };
function Zl(t) {
  return qm(t, e0);
}
function t0(t) {
  const e = rs.get(t.template);
  return e ? e.engine(t) : new Kw(t);
}
function Dl(t) {
  return new Km(t, t0);
}
function Fl(t) {
  const e = Zl(t);
  if (!e.ok) throw new La(e.issues, e.warnings);
  return Dl(e.value);
}
function x0(t) {
  const e = Fl(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const n0 = `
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
  font-family: ${Xo};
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
.rv-root text { font-family: ${Xo}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Hc}; }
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
function s0(t) {
  return n0.replace(/PREFIX/g, t);
}
const Wl = {
  maxScale: ie.maxScale,
  pad: ie.pad
};
function Gl(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Ro(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = Wl.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function o0(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = Gl(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, h = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: h - (c - o.y) / r, zoom: r };
}
function Vn(t, e) {
  const n = Gl(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Po(t, e, n, s) {
  const o = Vn(t, e);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Re = {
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
class r0 {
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
    const s = /* @__PURE__ */ new Set(), o = ol(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = z(this.doc, "g", {}, this.titleLayer), c = z(this.doc, "rect", { class: "rv-title-rule", x: Pe.titleX, y: Pe.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new rt(this.doc, a, "rv-title-text", C.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: Pe.titleX + 13, y: Pe.titleY, anchor: "start", width: o, line: C.title.line }), D(i.rule, "height", Math.max(1, i.text.lineCount()) * C.title.line - 4), q(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = Pe.noteMax) {
    const s = Je(e, C.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, C.callout));
    return { width: Math.ceil(o) + 2 * Pe.notePadX, height: s.length * C.callout.line + 2 * Pe.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = Re.bigShare * r.width * r.height, c = i.filter((h) => h.width * h.height <= a);
    let l = null;
    return [Pe.noteMax, ...Re.narrower.filter((h) => h < Pe.noteMax)].forEach((h, u) => {
      if (l && l.score < Re.cover) return;
      const d = this.placeWrapped(e, h, n, s, o, r, c), f = d.score + u * Re.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Pe.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, h = c.height, u = s.x + s.width / 2, d = s.y + s.height / 2, f = (M) => Math.max(i.x, Math.min(i.x + i.width - l, M)), p = (M) => Math.max(i.y, Math.min(i.y + i.height - h, M)), m = [];
    for (const M of Re.rings) {
      const O = Pe.noteGap + M;
      for (const _ of Re.angles) {
        const A = Math.cos(_ * Math.PI / 180), E = -Math.sin(_ * Math.PI / 180), R = Math.min(
          Math.abs(A) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(A) : 1 / 0,
          Math.abs(E) > 1e-6 ? (s.height / 2 + O + h / 2) / Math.abs(E) : 1 / 0
        );
        m.push([f(u + A * R - l / 2), p(d + E * R - h / 2)]);
      }
    }
    const b = Math.min(Re.grid, Math.max(Re.gridMin, Math.round(Math.min(i.width, i.height) / Re.gridCells)));
    for (let M = i.y; M <= i.y + i.height - h; M += b)
      for (let O = i.x; O <= i.x + i.width - l; O += b) m.push([O, M]);
    const g = (M) => yn(M, s) >= 0.5 * Math.min(M.width * M.height, s.width * s.height), w = o.rects.filter((M) => !g(M)), k = [];
    for (const M of o.lines)
      for (let O = 0; O + 1 < M.length; O++) {
        const _ = M[O], A = M[O + 1];
        k.push([_.x, _.y, A.x, A.y]);
      }
    let y = m[0] ?? [u, d], x = 1 / 0;
    return m.forEach(([M, O], _) => {
      const A = { x: M, y: O, width: l, height: h }, E = Math.max(M, Math.min(u, M + l)), R = Math.max(O, Math.min(d, O + h)), V = Math.max(s.x, Math.min(E, s.x + s.width)), W = Math.max(s.y, Math.min(R, s.y + s.height));
      let U = _ * Re.order + Math.hypot(E - V, R - W) * Re.length;
      yn(A, s) > 0 && (U += Re.forbid);
      for (const se of a) (yn(A, se) > 0 || yn(se, s) === 0 && Nn(E, R, V, W, se)) && (U += Re.forbid);
      for (const se of r) {
        if (U >= x) return;
        yn(A, se.bubble) > 0 && (U += Re.forbid), Nn(E, R, V, W, se.bubble) && (U += Re.forbid);
        const [re, Q, ae, B] = se.leader;
        Nn(re, Q, ae, B, A) && (U += Re.forbid);
      }
      let ue = 0, be = 0;
      for (const se of w) {
        if (U >= x) return;
        const re = yn(A, se);
        re > 0 && (ue += re, be++), Nn(E, R, V, W, se) && (U += Re.leaderText);
      }
      ue > 0 && (U += Re.cover + be * Re.object + ue * Re.area);
      for (const [se, re, Q, ae] of k) {
        if (U >= x) return;
        Nn(se, re, Q, ae, A) && (U += Re.line);
      }
      U < x && (x = U, y = [M, O]);
    }), { score: x, placement: { dx: y[0] - u, dy: y[1] - d, width: l, height: h, wrap: n } };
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
      for (const [w, k] of this.notes) Ra(w, e.key) > 0 && (p === null || Ra(w, this.keyOf(p)) < 0) && (p = k.root);
      this.noteLayer.insertBefore(f, p);
      const m = z(this.doc, "line", { class: "rv-note-leader" }, f), b = z(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), g = z(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: g, leader: m, dot: b, text: new rt(this.doc, f, "rv-note-text", C.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    D(o.box, "x", a), D(o.box, "y", c), D(o.box, "width", s.width), D(o.box, "height", s.height), o.text.set(e.text, { x: a + Pe.notePadX, y: c + Pe.notePadY, anchor: "start", width: s.wrap + 1, line: C.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), h = Math.max(c, Math.min(i, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return D(o.leader, "x1", l), D(o.leader, "y1", h), D(o.leader, "x2", u), D(o.leader, "y2", d), D(o.dot, "cx", u), D(o.dot, "cy", d), q(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function Ra(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
function Hl(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Xg(t),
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
const i0 = ["light", "dark", "auto"], a0 = ["full", "reduced", "auto"], Pa = ["step", "error", "select", "interact"], Ia = Na([]);
let c0 = 0;
const l0 = 16 / 9;
class Zr {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? Fl(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = Ca(o.theme ?? "auto"), this.motionSetting = ja(o.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++c0)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [s0(this.prefix), ...[...rs.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(Bc, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = z(a, "g", { class: "rv-stage" }, this.svg), this.hud = new r0(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = Ia;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : l0;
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : Ia, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = Ca(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = ja(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !Pa.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${Pa.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, Ql(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = ss(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Wl.pad };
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
    const o = e >= 0 ? this.program.at(e).step : -1, r = n.engine.frame(o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, h = l ? Qe(c, this.t) : 1, u = [...r.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [g, w] of this.views)
      g !== n.index && g !== f?.index && D(w.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const g = this.views.get(f.index);
      if (g) {
        const w = this.program.at(e - 1).step, k = f.engine.leaving(w, this.t, this.motion), y = this.viewport(f), x = Ro(g.view.bounds(k.common.camera.to, { step: w, frame: k }), y);
        this.place(g, x, 1, y), D(g.view.element, "visibility", null), q(g.view.element, 1 - h), g.view.draw(k, { zoom: x.zoom, fromZoom: x.zoom, toZoom: x.zoom, p: 1 }), u.push(...k.common.titles.map((M) => ({ ...M, opacity: M.opacity * (1 - h) })));
        for (const M of k.common.callouts) d.push({ frame: { ...M, opacity: M.opacity * (1 - h) }, placed: g, at: { step: w, frame: k }, camera: x, target: x, viewport: y });
      }
    }
    const p = r.common.camera.p, m = this.running && !l && r.common.camera.fade >= 1 && p > 0 && p < 1, b = m ? a.from : a.view;
    this.place(s, b, r.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), D(s.view.element, "visibility", null), q(s.view.element, h), s.view.draw(r, { zoom: b.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, r.common.camera.fade, i), this.hud.drawTitles(u, this.width);
    for (const g of r.common.callouts) {
      const w = g.step === o ? a.to : a.from;
      d.push({ frame: g, placed: s, at: { step: o, frame: r }, camera: a.view, target: w, viewport: i });
    }
    return this.drawNotes(d), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = Ro(e.bounds(r.from, { step: s - 1, frame: n }), o), a = Ro(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: o0(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = Vn(n, o);
    D(e.view.world, "transform", lt(r.x, r.y, r.scale)), q(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      n = `translate(${$(a)}px, ${$(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = lt(-a / i, -c / i, 1 / i);
    }
    D(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = Vn(n, o), a = z(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: lt(i.x, i.y, i.scale) });
    q(a, 1 - s), a.appendChild(r), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, o) {
    const r = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const h = e.view, u = { step: n, frame: null }, d = (w) => {
      const k = Po(s, o, w.x, w.y);
      return { x: k.x, y: k.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((w) => w.map((k) => Po(s, o, k.x, k.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Pe.titleMax + 40), height: Pe.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, b = [], g = (c?.focus ?? []).flatMap((w) => {
      const k = h.anchor(w, u);
      return k ? [d(k)] : [];
    });
    return l.forEach((w, k) => {
      const y = h.anchor(w.at, u);
      if (!y) return;
      const x = d(y), M = this.hud.place(w.text, x, p, b, m, g);
      b.push({ bubble: { x: x.x + x.width / 2 + M.dx, y: x.y + x.height / 2 + M.dy, width: M.width, height: M.height }, leader: this.hud.leader(x, M) }), a.set(`callout:${String(n)}:${String(k)}`, M);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = Po(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Ca(t) {
  if (!i0.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function ja(t) {
  if (!a0.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function h0(t, e, n, s) {
  if (!(t instanceof Zr)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function u0(t, e, n, s = {}) {
  return new Zr(t, e, n, s, Dl(n));
}
function d0(t, e, n, s = {}) {
  return new Zr(t, e, n, s);
}
function k0(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return d0(Hl(t.ownerDocument), t, e, n);
}
const f0 = 900;
function Io(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Co() {
  return [...rs.keys()];
}
function p0(t) {
  const e = [];
  if (!Io(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${ge(Co())}.` });
  else if (!rs.has(n)) {
    const s = no.includes(n), o = s ? void 0 : et(n, Co());
    e.push({
      path: "template",
      message: s ? `The template ${T(n)} is not drawn by this build of the library.` : `Unknown template ${T(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${ge(Co())}.`
    });
  }
  if (!Io(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    b0.has(s) || e.push({ path: Kt([s]), message: `A visual has no field ${T(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(s)} into "data" if it belongs to the scene, or remove it.` });
  return Io(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function m0(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const g0 = /* @__PURE__ */ new Set(["template", "steps"]), b0 = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function v0(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return g0.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function jo(t) {
  return t.map((e) => ({ ...e, path: v0(e.path) }));
}
function y0(t) {
  const e = p0(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Zl(m0(t));
  return n.ok ? { ok: !0, value: n.value, warnings: jo(n.warnings) } : { ok: !1, issues: jo(n.issues), warnings: jo(n.warnings) };
}
function w0(t, e, n, s) {
  const o = y0(n);
  if (!o.ok) throw new La(o.issues, o.warnings);
  const r = s.theme, i = u0(t, e, o.value, { theme: r, step: -1 }), a = s.fullLength === !0 ? null : f0;
  return {
    viz: i,
    goTo(c, l) {
      h0(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function $0(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return w0(Hl(t.ownerDocument), t, e, n);
}
export {
  La as VizValidationError,
  k0 as createViz,
  x0 as listSteps,
  $0 as mount,
  Zl as validateScene,
  y0 as validateVisual
};
