const jm = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function os(s) {
  let t = "";
  for (const e of s)
    typeof e == "number" ? t += `[${e}]` : jm.test(e) ? t += t === "" ? e : `.${e}` : t += `[${JSON.stringify(e)}]`;
  return t;
}
class Wl {
  errors;
  warnings;
  prefix;
  constructor(t = [], e = [], n = []) {
    this.prefix = t, this.errors = e, this.warnings = n;
  }
  error(t, e, n) {
    this.errors.push(Zc([...this.prefix, ...t], e, n));
  }
  warn(t, e, n) {
    this.warnings.push(Zc([...this.prefix, ...t], e, n));
  }
  child(t) {
    return new Wl([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function Zc(s, t, e) {
  const n = { path: os(s), message: t };
  return e !== void 0 && (n.hint = e), n;
}
class Dl extends Error {
  issues;
  warnings;
  constructor(t, e = []) {
    const n = t[0], o = n ? `${n.path === "" ? "(root)" : n.path}: ${n.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = e;
  }
}
function Nm(s, t) {
  if (s.kind !== t.kind) return !1;
  if (s.kind === "open" && t.kind === "open") return s.id === t.id;
  if (s.kind === "ids" && t.kind === "ids") {
    const e = new Set(s.ids), n = new Set(t.ids);
    if (e.size !== n.size) return !1;
    for (const o of e) if (!n.has(o)) return !1;
    return !0;
  }
  return !0;
}
function St(s) {
  return s > 0 ? s >= 1 ? 1 : s : 0;
}
function Dt(s, t, e) {
  return s + (t - s) * e;
}
function se(s, t, e) {
  return { from: s, to: t, p: s === t ? 1 : e };
}
const Wm = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Dm = ["insert", "update", "delete", "addColumn", "removeColumn"], Ft = {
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
function Gl(s = []) {
  const t = /* @__PURE__ */ new Map();
  let e = 0;
  for (const n of Wm) t.set(n, e++);
  for (const n of s) t.has(n) || t.set(n, e++);
  for (const n of Dm) t.set(n, e);
  return e++, t.set("scene", e), t;
}
const Gm = Gl();
function Hd(s, t = {}) {
  const e = t.retiming ?? /* @__PURE__ */ new Map(), n = t.motion ?? "full", o = t.kinds ?? Gm, i = s.some((v) => v.timing.at === "lead") ? Ft.lead : 0, r = s.some((v) => v.kind === "appear") ? i + Ft.main : i, a = /* @__PURE__ */ new Map();
  let l = r, c = r, h = r, u = !0;
  for (const v of s) {
    const w = v.timing;
    switch (w.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: Ft.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: i, duration: w.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: r, duration: w.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: r, duration: w.segments.reduce((k, E) => k + E.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: l, duration: w.duration }), l += w.duration;
        break;
      case "packet":
        !u && !w.withPrevious && (c = h), u = !1, a.set(v.id, { seed: v, start: c, duration: w.duration }), h = Math.max(h, c + w.duration);
        break;
    }
  }
  for (const [v, w] of e) {
    const k = a.get(v);
    k && (k.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, w) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, w));
  };
  for (const v of a.values()) {
    const w = v.seed.timing;
    if ((w.at === "packet" || w.at === "message") && f(w.arrives ?? null, v.start + v.duration), w.at === "mover") {
      let k = v.start;
      for (const E of w.segments) {
        k += E.duration;
        for (const O of E.arrives) f(O, k);
      }
      f(w.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const w = v.seed.waitFor;
    if (w === void 0) continue;
    const k = d.get(w);
    k !== void 0 && (p.add(v.seed.id), v.duration = Ft.wait, e.has(v.seed.id) || (v.start = k));
  }
  if (n === "reduced")
    for (const v of a.values())
      !e.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = i), v.duration = Ft.reduced;
  const g = (v) => o.get(v.kind) ?? 1e3, b = [...a.values()].sort((v, w) => v.start - w.start || g(v.seed) - g(w.seed) || v.seed.stepOrder - w.seed.stepOrder || v.seed.sceneOrder - w.seed.sceneOrder || Zm(v.seed.id, w.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let m = 0, y = 1 / 0, $ = -1 / 0;
  for (const v of b)
    m = Math.max(m, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (y = Math.min(y, v.start), $ = Math.max($, v.start + v.duration));
  return {
    motion: n,
    actions: b,
    byId: new Map(b.map((v) => [v.id, v])),
    runEnd: m,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: y === 1 / 0 ? null : { p0: y, p1: $ }
  };
}
function Zm(s, t) {
  return s < t ? -1 : s > t ? 1 : 0;
}
function Qt(s, t) {
  return s ? s.duration <= 0 ? t >= s.start ? 1 : 0 : St((t - s.start) / s.duration) : 1;
}
function Fm(s, t, e) {
  if (e < t.start) return null;
  const n = s.runEnd;
  if (e < n || s.packetSpan === null) return e - t.start;
  const { p0: o, p1: i } = s.packetSpan, r = n + Ft.pause;
  if (e < r) return e - t.start;
  const a = i - o + Ft.pause, l = Math.floor((e - r) / a), c = t.start - o, h = e - (r + l * a) - c;
  return h >= 0 ? h : l > 0 ? h + a : e - t.start;
}
function Hm(s) {
  return s === "reduced" ? Ft.reduced : Ft.leave;
}
function gs(s, t) {
  return 1 - St(s / (t === "reduced" ? Ft.reduced : Ft.leave));
}
const et = {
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
}, Ce = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Da(s) {
  const t = Object.values(s).filter((n) => typeof n == "number");
  return Object.entries(s).filter(([n, o]) => t.indexOf(+n) === -1).map(([n, o]) => o);
}
function Fc(s, t = "|") {
  return s.map((e) => qd(e)).join(t);
}
function Ga(s, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class Bm {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function Zl(s) {
  return new Bm(s);
}
function Vm(s) {
  return s == null;
}
function Fl(s) {
  const t = s.startsWith("^") ? 1 : 0, e = s.endsWith("$") ? s.length - 1 : s.length;
  return s.slice(t, e);
}
function Um(s, t) {
  const e = s / t, n = Math.round(e), o = 4 * Number.EPSILON * Math.max(Math.abs(e), 1);
  return Math.abs(e - n) < o ? 0 : e - n;
}
function an(s, t, e) {
  Object.defineProperty(s, t, {
    value: e,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Bd(s) {
  const t = Object.getOwnPropertyDescriptor(s, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function Ps(s) {
  return Bd(s._zod.def) ?? s._zod.def.shape;
}
function Vd(s, t, e) {
  Object.defineProperty(s, t, {
    get() {
      const n = e();
      return an(this, t, n), n;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Ud(s, t, e) {
  t in s ? an(s, t, e) : s[t] = e;
}
function _n(s, t, e, n) {
  const o = Ps(t);
  for (const i of e) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? Vd(s, i, () => {
      const a = t._zod.def.shape[i];
      return n ? n(a, i) : a;
    }) : Ud(s, i, n ? n(r.value, i) : r.value));
  }
}
function Xm(s, t) {
  for (const e of Reflect.ownKeys(t)) {
    const n = Object.getOwnPropertyDescriptor(t, e);
    n.enumerable && (n.get ? Vd(s, e, () => t[e]) : Ud(s, e, n.value));
  }
}
function es(...s) {
  const t = {};
  for (const e of s) {
    const n = Object.getOwnPropertyDescriptors(e);
    Object.assign(t, n);
  }
  return Object.defineProperties({}, t);
}
function Ym(s) {
  return JSON.stringify(s);
}
function qm(s) {
  return s.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Xd = "captureStackTrace" in Error ? Error.captureStackTrace : (...s) => {
};
function sr(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
const Km = /* @__PURE__ */ Zl(() => {
  if (ms.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const s = Function;
    return new s(""), !0;
  } catch {
    return !1;
  }
});
function oo(s) {
  if (sr(s) === !1)
    return !1;
  const t = s.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const e = t.prototype;
  return !(sr(e) === !1 || Object.prototype.hasOwnProperty.call(e, "isPrototypeOf") === !1);
}
function Yd(s) {
  return oo(s) ? { ...s } : Array.isArray(s) ? [...s] : s instanceof Map ? new Map(s) : s instanceof Set ? new Set(s) : s;
}
const Jm = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function io(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function ln(s, t, e) {
  const n = new s._zod.constr(t ?? s._zod.def);
  return (!t || e?.parent) && (n._zod.parent = s), n;
}
function pt(s) {
  const t = s;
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
function qd(s) {
  return typeof s == "bigint" ? s.toString() + "n" : typeof s == "string" ? `"${s}"` : `${s}`;
}
function Qm(s) {
  return Object.keys(s).filter((t) => s[t]._zod.optin !== void 0 && s[t]._zod.optout === "optional");
}
const Kd = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, tb = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function eb(s, t) {
  const e = s._zod.def, n = e.checks;
  if (n && n.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return _n(i, s, Wr(s, t)), ln(s, es(e, { shape: i, checks: [] }));
}
function Wr(s, t) {
  const e = Ps(s), n = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(e, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && n.push(o);
  }
  return n;
}
function sb(s, t) {
  const e = s._zod.def, n = e.checks;
  if (n && n.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(Wr(s, t)), r = {};
  return _n(r, s, Reflect.ownKeys(Ps(s)).filter((a) => !i.has(a))), ln(s, es(e, { shape: r, checks: [] }));
}
function nb(s, t) {
  if (!oo(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const e = s._zod.def.checks;
  if (e && e.length > 0) {
    const o = Ps(s);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return ln(s, es(s._zod.def, { shape: Jd(s, t) }));
}
function Jd(s, t) {
  const e = {};
  return _n(e, s, Reflect.ownKeys(Ps(s))), Xm(e, t), e;
}
function ob(s, t) {
  if (!oo(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return ln(s, es(s._zod.def, { shape: Jd(s, t) }));
}
function ib(s, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (s._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const e = {};
  _n(e, s, Reflect.ownKeys(Ps(s))), _n(e, t, Reflect.ownKeys(Ps(t)));
  const n = es(s._zod.def, {
    shape: e,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return ln(s, n);
}
function Hc(s, t, e, n = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${n}() cannot be used on object schemas containing refinements`);
  const a = e ? new Set(Wr(t, e)) : void 0, l = {};
  return _n(l, t, Reflect.ownKeys(Ps(t)), s && ((c, h) => a && !a.has(h) ? c : new s({ type: "optional", innerType: c }))), ln(t, es(t._zod.def, { shape: l, checks: [] }));
}
function rb(s, t, e) {
  const n = e ? new Set(Wr(t, e)) : void 0, o = {};
  return _n(o, t, Reflect.ownKeys(Ps(t)), (i, r) => (
    // overwrite with non-optional
    n && !n.has(r) ? i : new s({ type: "nonoptional", innerType: i })
  )), ln(t, es(t._zod.def, { shape: o }));
}
function _s(s, t = 0) {
  if (s.aborted === !0)
    return !0;
  for (let e = t; e < s.issues.length; e++)
    if (s.issues[e]?.continue !== !0)
      return !0;
  return !1;
}
function ab(s, t = 0) {
  if (s.aborted === !0)
    return !0;
  for (let e = t; e < s.issues.length; e++)
    if (s.issues[e]?.continue === !1)
      return !0;
  return !1;
}
function Xn(s, t) {
  return t.map((e) => {
    var n;
    return (n = e).path ?? (n.path = []), e.path.unshift(s), e;
  });
}
function wo(s) {
  return typeof s == "string" ? s : s?.message;
}
function Bc(s) {
  const t = [];
  for (const e of s ?? []) {
    const n = e._zod.def;
    if (!/_(length|size)$|_equals$/.test(n.check))
      break;
    const o = n.maximum ?? n.length ?? n.size;
    o >= 0 && t.push([o, e]);
  }
  return t;
}
function Za(s, t, e) {
  var n;
  for (let o = t; o < s.length; o++)
    (n = s[o]).schema ?? (n.schema = e);
}
function qs(s, t, e) {
  var n;
  const o = s.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (n = s).schema ?? (n.schema = s.inst) : s.schema = s.inst);
  const i = s.schema !== s.inst ? s.schema?._zod.def?.error : void 0, r = s.message ? s.message : wo(s.inst?._zod.def?.error?.(s)) ?? wo(i?.(s)) ?? wo(t?.error?.(s)) ?? wo(e.customError?.(s)) ?? wo(e.localeError?.(s)) ?? "Invalid input", a = {};
  for (const l of Object.keys(s))
    l === "inst" || l === "schema" || l === "continue" || l === "input" || l === "__proto__" || (a[l] = s[l]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = s.input), a;
}
const lb = /[\uD800-\uDBFF]/;
function Hl(s) {
  const t = s.length;
  if (!lb.test(s))
    return t;
  let e = t;
  for (let n = 0; n < t - 1; n++)
    (s.charCodeAt(n) & 64512) === 55296 && (s.charCodeAt(n + 1) & 64512) === 56320 && (e--, n++);
  return e;
}
function Bl(s) {
  return Array.isArray(s) ? "array" : typeof s == "string" ? "string" : "unknown";
}
function cb(s) {
  const t = typeof s;
  switch (t) {
    case "number":
      return Number.isNaN(s) ? "nan" : "number";
    case "object": {
      if (s === null)
        return "null";
      if (Array.isArray(s))
        return "array";
      const e = s;
      if (e && Object.getPrototypeOf(e) !== Object.prototype && "constructor" in e && e.constructor)
        return e.constructor.name;
    }
  }
  return t;
}
function Xo(...s) {
  const [t, e, n] = s;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: e,
    inst: n
  } : { ...t };
}
function hb(s, t) {
  for (const e in t) {
    const n = Object.getOwnPropertyDescriptor(t, e);
    n.get ? Object.defineProperty(s, e, { ...n, enumerable: !1 }) : ub(s, e, n.value);
  }
}
function Ks(s, t, e, n = !0) {
  return Object.defineProperty(s, t, { configurable: !0, writable: !0, enumerable: n, value: e }), e;
}
function Qd(s, t, e) {
  return Ks(s, t, e, !1);
}
function tf(s, t) {
  for (const e in s) {
    const n = s[e];
    Object.defineProperty(t, e, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Ks(this, e, n(this));
      },
      set(o) {
        Ks(this, e, o);
      }
    });
  }
  return t;
}
function ub(s, t, e) {
  Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      return this == null ? e : Ks(this, t, e.bind(this));
    },
    set(n) {
      Ks(this, t, n);
    }
  });
}
function db(s, t) {
  const e = Object.getPrototypeOf(s);
  return t in e ? void 0 : e;
}
let ta, Fs = !1;
const fb = {
  configurable: !0,
  get() {
    Fs = !0;
  }
};
function Yt(s, t, e) {
  const n = Object.getPrototypeOf(s._zod);
  if (t in n && ta !== s._zod) {
    ta = void 0;
    return;
  }
  ta = s._zod, Object.defineProperty(n, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, fb);
      const o = Fs;
      Fs = !1;
      try {
        const i = e(this);
        return Fs ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: i }), Fs = Fs || o, i;
      } catch (i) {
        throw delete this[t], Fs = Fs || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function pb(s, t, e, n) {
  const o = db(s, t);
  o && Object.defineProperty(o, t, {
    configurable: !0,
    get() {
      const i = { configurable: !0, writable: !0, enumerable: n, value: void 0 };
      return Object.defineProperty(this, t, i), i.value = e(this), Object.defineProperty(this, t, i), i.value;
    },
    set(i) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, enumerable: n, value: i });
    }
  });
}
const gb = "~constantCatch";
function mb(s) {
  const t = () => s;
  return t[gb] = !0, t;
}
var Vc;
const ea = { value: void 0, enumerable: !1 };
let Uc = "captureStackTrace" in Error ? Error : null;
function bb(s) {
  const t = Uc;
  if (t) {
    const e = t.stackTraceLimit;
    if (typeof e == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return Uc = null, new s();
      }
      try {
        return new s();
      } finally {
        t.stackTraceLimit = e;
      }
    }
  }
  return new s();
}
function G(s, t, e, n) {
  const o = {};
  function i(d) {
    this.def = d, this.constr = u, this.traits = /* @__PURE__ */ new Set();
  }
  i.prototype = o;
  const r = e, a = r && /* @__PURE__ */ new WeakSet();
  function l(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(s))
        return;
    } else {
      ea.value = new i(f);
      try {
        Object.defineProperty(d, "_zod", ea);
      } finally {
        ea.value = void 0;
      }
    }
    if (d._zod.traits.add(s), t(d, f), a) {
      const g = Object.getPrototypeOf(d), b = d._zod.constr.prototype;
      let m = g;
      for (; m && m !== b; )
        m = Object.getPrototypeOf(m);
      const y = m ?? g;
      a.has(y) || (a.add(y), hb(y, r));
    }
    const p = u.prototype;
    for (const g in p)
      Object.prototype.hasOwnProperty.call(p, g) && (g in d || (d[g] = p[g].bind(d)));
  }
  const c = n?.Parent ?? Object;
  class h extends c {
  }
  Object.defineProperty(h, "name", { value: s });
  function u(d) {
    const f = n?.Parent ? bb(h) : this;
    l(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const b of p)
        b();
      f._zod.deferred = void 0;
    }
    const g = globalThis.__zod_globalConfig?.postProcessor;
    return g && g(f), f;
  }
  return Object.defineProperty(u, "init", { value: l }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => n?.Parent && d instanceof n.Parent ? !0 : d?._zod?.traits?.has(s)
  }), Object.defineProperty(u, "name", { value: s }), u;
}
class Mn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class ef extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(Vc = globalThis).__zod_globalConfig ?? (Vc.__zod_globalConfig = {});
const ms = globalThis.__zod_globalConfig;
function Ss(s) {
  return s && Object.assign(ms, s), ms;
}
function vb() {
  const s = this._zod;
  return s.message ?? (s.message = JSON.stringify(s.def, Ga, 2)), s.message;
}
function wb(s) {
  this._zod.message = s;
}
const yb = {
  get: vb,
  set: wb,
  enumerable: !0,
  configurable: !0
}, sa = { value: void 0, enumerable: !1 }, Xc = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), xb = (s, t) => {
  s.name = "$ZodError", sa.value = t, Object.defineProperty(s, "issues", sa), sa.value = void 0, Object.defineProperty(s, "message", yb);
  const e = Object.getPrototypeOf(s);
  Xc.has(e) || (Xc.add(e), Object.defineProperty(e, "toString", {
    configurable: !0,
    enumerable: !1,
    get() {
      const n = () => this.message;
      return Object.defineProperty(this, "toString", { value: n, configurable: !0, writable: !0 }), n;
    },
    set(n) {
      Object.defineProperty(this, "toString", { value: n, configurable: !0, writable: !0 });
    }
  }));
}, kb = G("$ZodError", xb);
function $b(s, t, e) {
  return Object.prototype.hasOwnProperty.call(s, t) || (t === "__proto__" ? Object.defineProperty(s, t, { value: e(), writable: !0, enumerable: !0, configurable: !0 }) : s[t] = e()), s[t];
}
function Mb(s, t = (e) => e.message) {
  const e = {}, n = [];
  for (const o of s.issues)
    o.path.length > 0 ? $b(e, o.path[0], () => []).push(t(o)) : n.push(t(o));
  return { formErrors: n, fieldErrors: e };
}
function Sb(s, t = (e) => e.message) {
  const e = { _errors: [] }, n = (o, i = []) => {
    for (const r of o.issues)
      if (r.code === "invalid_union" && r.errors.length)
        r.errors.map((a) => n({ issues: a }, [...i, ...r.path]));
      else if (r.code === "invalid_key")
        n({ issues: r.issues }, [...i, ...r.path]);
      else if (r.code === "invalid_element")
        n({ issues: r.issues }, [...i, ...r.path]);
      else {
        const a = [...i, ...r.path];
        if (a.length === 0)
          e._errors.push(t(r));
        else {
          let l = e, c = 0;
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
  return n(s), e;
}
function Dr(s, t) {
  return { callee: t?.callee ?? s, Err: t?.Err };
}
const Vl = (s) => {
  const t = (e, n, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = e._zod.run({ value: n, issues: [] }, r);
    if (a instanceof Promise)
      throw new Mn();
    if (a.issues.length) {
      const l = new (i?.Err ?? s)(a.issues.map((c) => qs(c, r, Ss())));
      throw Xd(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Ul = (s) => {
  const t = async (e, n, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = e._zod.run({ value: n, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const l = new (i?.Err ?? s)(a.issues.map((c) => qs(c, r, Ss())));
      throw Xd(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Xl = (s) => (t, e, n) => {
  const o = n ? { ...n, async: !1 } : { async: !1 }, i = t._zod.run({ value: e, issues: [] }, o);
  if (i instanceof Promise)
    throw new Mn();
  return i.issues.length ? sf(s, i.issues, o) : { success: !0, data: i.value };
};
function sf(s, t, e) {
  let n;
  return {
    success: !1,
    get error() {
      return n || (n = new s(t.map((o) => qs(o, e, Ss()))), t = void 0, e = void 0), n;
    },
    set error(o) {
      n = o, t = void 0, e = void 0;
    }
  };
}
const Yl = (s) => async (t, e, n) => {
  const o = n ? { ...n, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: e, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? sf(s, i.issues, o) : { success: !0, data: i.value };
}, Ob = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Eb = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Tb = ((s, t, e) => {
  const n = s._zod.bag.validator;
  if (n !== void 0) {
    if (n(t) !== Ob)
      return !0;
    if (n.definite === !0 && e === void 0)
      return !1;
  }
  return _b(s, t, e);
});
function _b(s, t, e) {
  const n = e ? { ...e, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = s._zod.bag.fallbackRun;
  let i;
  if (o ? (n[Eb] = !0, i = o({ value: t, issues: [] }, n)) : i = s._zod.run({ value: t, issues: [] }, n), i instanceof Promise)
    throw new Mn();
  return i.issues.length === 0;
}
const Rb = async (s, t, e) => {
  const n = e ? { ...e, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = s._zod.run({ value: t, issues: [] }, n);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, zb = (s) => {
  const t = Vl(s), e = (n, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(n, o, a, Dr(e, r));
  };
  return e;
}, Cb = (s) => {
  const t = Vl(s), e = (n, o, i, r) => t(n, o, i, Dr(e, r));
  return e;
}, Ab = (s) => {
  const t = Ul(s), e = async (n, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(n, o, a, Dr(e, r));
  };
  return e;
}, Ib = (s) => {
  const t = Ul(s), e = async (n, o, i, r) => await t(n, o, i, Dr(e, r));
  return e;
}, Pb = (s) => (t, e, n) => {
  const o = n ? { ...n, direction: "backward" } : { direction: "backward" };
  return Xl(s)(t, e, o);
}, Lb = (s) => (t, e, n) => Xl(s)(t, e, n), jb = (s) => async (t, e, n) => {
  const o = n ? { ...n, direction: "backward" } : { direction: "backward" };
  return Yl(s)(t, e, o);
}, Nb = (s) => async (t, e, n) => Yl(s)(t, e, n), Wb = /^[cC][0-9a-z]{6,}$/, Db = /^[0-9a-z]+$/, Gb = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Zb = /^[0-9a-vA-V]{20}$/, Fb = /^[A-Za-z0-9]{27}$/, Hb = /^[a-zA-Z0-9_-]{21}$/;
function Bb(s) {
  return new RegExp(`^[a-zA-Z0-9_-]{${s}}$`);
}
const Vb = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Ub = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Yc = (s) => s ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${s}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Xb = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Yb = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function qb() {
  return new RegExp(Yb, "u");
}
const Kb = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Jb = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Qb = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, tv = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, ev = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, sv = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, nv = /^https?$/, ov = /^\+[1-9]\d{6,14}$/, nf = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function iv(s) {
  return new RegExp(`^${s}$`);
}
const rv = /* @__PURE__ */ iv(nf);
function Fa(s) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof s.precision == "number" ? s.precision === -1 ? `${t}` : s.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${s.precision}}` : s.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function av(s) {
  return new RegExp(`^${Fa(s)}$`);
}
function lv(s) {
  const t = ["Z"];
  s.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const e = `${Fa({ precision: s.precision, seconds: !0 })}(?:${t.join("|")})`, n = s.local ? `${e}|${Fa({ precision: s.precision })}` : e;
  return new RegExp(`^${nf}T(?:${n})$`);
}
const cv = /^[\s\S]{0,}$/, hv = /^-?\d+$/, ql = /^-?\d+(?:\.\d+)?$/, uv = /^(?:true|false)$/i, dv = /^null$/i, fv = /^[^A-Z]*$/, pv = /^[^a-z]*$/, Je = /* @__PURE__ */ G("$ZodCheck", (s, t) => {
  var e;
  s._zod ?? (s._zod = {}), s._zod.def = t, (e = s._zod).onattach ?? (e.onattach = []);
}), Kl = (s) => {
  const t = s.value;
  return !Vm(t) && t.length !== void 0;
}, nr = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, of = /* @__PURE__ */ G("$ZodCheckLessThan", (s, t) => {
  Je.init(s, t);
  const e = nr[typeof t.value];
  s._zod.check = (n) => {
    (t.inclusive ? n.value <= t.value : n.value < t.value) || n.issues.push({
      origin: nr[typeof n.value] ?? e,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: n.value,
      inclusive: t.inclusive,
      inst: s,
      continue: !t.abort
    });
  };
}), rf = /* @__PURE__ */ G("$ZodCheckGreaterThan", (s, t) => {
  Je.init(s, t);
  const e = nr[typeof t.value];
  s._zod.check = (n) => {
    (t.inclusive ? n.value >= t.value : n.value > t.value) || n.issues.push({
      origin: nr[typeof n.value] ?? e,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: n.value,
      inclusive: t.inclusive,
      inst: s,
      continue: !t.abort
    });
  };
}), gv = /* @__PURE__ */ G("$ZodCheckMultipleOf", (s, t) => {
  Je.init(s, t), s._zod.check = (e) => {
    if (typeof e.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof e.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && e.value % t.value === BigInt(0)
    ) : Um(e.value, t.value) === 0) || e.issues.push({
      origin: typeof e.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: e.value,
      inst: s,
      continue: !t.abort
    });
  };
}), mv = /* @__PURE__ */ G("$ZodCheckNumberFormat", (s, t) => {
  Je.init(s, t), t.format = t.format || "float64";
  const e = t.format?.includes("int"), n = e ? "int" : "number", [o, i] = Kd[t.format];
  s._zod.check = (r) => {
    const a = r.value;
    if (e) {
      if (!Number.isInteger(a)) {
        r.issues.push({
          expected: n,
          format: t.format,
          code: "invalid_type",
          continue: !1,
          input: a,
          inst: s
        });
        return;
      }
      if (!Number.isSafeInteger(a)) {
        a > 0 ? r.issues.push({
          input: a,
          code: "too_big",
          maximum: Number.MAX_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: s,
          origin: n,
          inclusive: !0,
          continue: !t.abort
        }) : r.issues.push({
          input: a,
          code: "too_small",
          minimum: Number.MIN_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: s,
          origin: n,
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
      inst: s,
      continue: !t.abort
    }), a > i && r.issues.push({
      origin: "number",
      input: a,
      code: "too_big",
      maximum: i,
      inclusive: !0,
      inst: s,
      continue: !t.abort
    });
  };
}), bv = /* @__PURE__ */ G("$ZodCheckMaxLength", (s, t) => {
  var e;
  Je.init(s, t), (e = s._zod.def).when ?? (e.when = Kl), s._zod.check = (n) => {
    const o = n.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? Hl(o) : i) <= t.maximum)
      return;
    const a = Bl(o);
    n.issues.push({
      origin: a,
      code: "too_big",
      maximum: t.maximum,
      inclusive: !0,
      input: o,
      inst: s,
      continue: !t.abort
    });
  };
}), vv = /* @__PURE__ */ G("$ZodCheckMinLength", (s, t) => {
  var e;
  Je.init(s, t), (e = s._zod.def).when ?? (e.when = Kl), s._zod.check = (n) => {
    const o = n.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? Hl(o) : i) >= t.minimum)
      return;
    const a = Bl(o);
    n.issues.push({
      origin: a,
      code: "too_small",
      minimum: t.minimum,
      inclusive: !0,
      input: o,
      inst: s,
      continue: !t.abort
    });
  };
}), wv = /* @__PURE__ */ G("$ZodCheckLengthEquals", (s, t) => {
  var e;
  Je.init(s, t), (e = s._zod.def).when ?? (e.when = Kl), s._zod.check = (n) => {
    const o = n.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? Hl(o) : i;
    if (r === t.length)
      return;
    const a = Bl(o), l = r > t.length;
    n.issues.push({
      origin: a,
      ...l ? { code: "too_big", maximum: t.length } : { code: "too_small", minimum: t.length },
      inclusive: !0,
      exact: !0,
      input: n.value,
      inst: s,
      continue: !t.abort
    });
  };
}), Gr = /* @__PURE__ */ G("$ZodCheckStringFormat", (s, t) => {
  var e, n;
  Je.init(s, t), t.pattern ? (e = s._zod).check ?? (e.check = (o) => {
    t.pattern.lastIndex = 0, !t.pattern.test(o.value) && o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: t.format,
      input: o.value,
      ...t.pattern ? { pattern: t.pattern.toString() } : {},
      inst: s,
      continue: !t.abort
    });
  }) : (n = s._zod).check ?? (n.check = () => {
  });
}), yv = /* @__PURE__ */ G("$ZodCheckRegex", (s, t) => {
  Gr.init(s, t), s._zod.check = (e) => {
    t.pattern.lastIndex = 0, !t.pattern.test(e.value) && e.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: e.value,
      pattern: t.pattern.toString(),
      inst: s,
      continue: !t.abort
    });
  };
}), xv = /* @__PURE__ */ G("$ZodCheckLowerCase", (s, t) => {
  t.pattern ?? (t.pattern = fv), Gr.init(s, t);
}), kv = /* @__PURE__ */ G("$ZodCheckUpperCase", (s, t) => {
  t.pattern ?? (t.pattern = pv), Gr.init(s, t);
}), $v = /* @__PURE__ */ G("$ZodCheckIncludes", (s, t) => {
  Je.init(s, t);
  const e = io(t.includes), n = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${e}` : e);
  t.pattern = n, s._zod.check = (o) => {
    o.value.includes(t.includes, t.position) || o.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: t.includes,
      input: o.value,
      inst: s,
      continue: !t.abort
    });
  };
}), Mv = /* @__PURE__ */ G("$ZodCheckStartsWith", (s, t) => {
  Je.init(s, t);
  const e = new RegExp(`^${io(t.prefix)}.*`);
  t.pattern ?? (t.pattern = e), s._zod.check = (n) => {
    n.value.startsWith(t.prefix) || n.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: t.prefix,
      input: n.value,
      inst: s,
      continue: !t.abort
    });
  };
}), Sv = /* @__PURE__ */ G("$ZodCheckEndsWith", (s, t) => {
  Je.init(s, t);
  const e = new RegExp(`.*${io(t.suffix)}$`);
  t.pattern ?? (t.pattern = e), s._zod.check = (n) => {
    n.value.endsWith(t.suffix) || n.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: t.suffix,
      input: n.value,
      inst: s,
      continue: !t.abort
    });
  };
}), Ov = /* @__PURE__ */ G("$ZodCheckOverwrite", (s, t) => {
  Je.init(s, t), s._zod.check = (e) => {
    e.value = t.tx(e.value);
  };
});
class Ev {
  constructor(t = [], e = {}) {
    this.content = [], this.indent = 0, this.args = t, this.closed = e;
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
    const n = t.split(`
`).filter((r) => r), o = Math.min(...n.map((r) => r.length - r.trimStart().length)), i = n.map((r) => r.slice(o)).map((r) => " ".repeat(this.indent * 2) + r);
    for (const r of i)
      this.content.push(r);
  }
  compile() {
    const t = Function, e = this?.content ?? [""];
    return new t(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${e.join(`
`)}
};`)(...Object.values(this.closed));
  }
}
const Tv = {
  major: 4,
  minor: 6,
  patch: 7
}, ce = /* @__PURE__ */ G("$ZodType", (s, t) => {
  var e;
  s ?? (s = {}), s._zod.def = t, s._zod.bag = s._zod.bag || {}, s._zod.version = Tv;
  const n = s._zod.def.checks, o = s._zod.traits.has("$ZodCheck") ? [s, ...n ?? []] : n?.length ? [...n] : [];
  for (const i of o)
    for (const r of i._zod.onattach)
      r(s);
  if (o.length === 0)
    (e = s._zod).deferred ?? (e.deferred = []), s._zod.deferred?.push(() => {
      s._zod.run = s._zod.parse;
    });
  else {
    const i = (a, l, c) => {
      if (a.memo)
        return a;
      let h = _s(a), u;
      for (const d of l) {
        if (d._zod.def.when) {
          if (ab(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && c?.async === !1)
          throw new Mn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Za(a.issues, f, s), h || (h = _s(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Za(a.issues, f, s), h || (h = _s(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, r = (a, l, c) => {
      if (_s(a))
        return a.aborted = !0, a;
      const h = i(l, o, c);
      if (h instanceof Promise) {
        if (c.async === !1)
          throw new Mn();
        return h.then((u) => s._zod.parse(u, c));
      }
      return s._zod.parse(h, c);
    };
    s._zod.run = (a, l) => {
      if (l.skipChecks)
        return s._zod.parse(a, l);
      if (l.direction === "backward") {
        const h = s._zod.parse({ value: a.value, issues: [] }, { ...l, skipChecks: !0 });
        return h instanceof Promise ? h.then((u) => r(u, a, l)) : r(h, a, l);
      }
      const c = s._zod.parse(a, l);
      if (c instanceof Promise) {
        if (l.async === !1)
          throw new Mn();
        return c.then((h) => i(h, o, l));
      }
      return i(c, o, l);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Qd(this, "~standard", lf(this));
  },
  set "~standard"(s) {
    Ks(this, "~standard", s);
  }
}), af = (s, t) => s.issues.length ? { issues: s.issues.map((e) => qs(e, t, Ss())) } : { value: s.value };
async function _v(s, t) {
  const e = { async: !0 };
  return af(await s._zod.run({ value: t, issues: [] }, e), e);
}
function lf(s) {
  return {
    validate: (t) => {
      const e = { async: !1 };
      try {
        const n = s._zod.run({ value: t, issues: [] }, e);
        if (!(n instanceof Promise))
          return af(n, e);
      } catch {
      }
      return _v(s, t);
    },
    vendor: "zod",
    version: 1
  };
}
const Jl = /* @__PURE__ */ G("$ZodString", (s, t) => {
  ce.init(s, t), s._zod.pattern = t.pattern ?? cv, s._zod.parse = (e, n) => {
    if (t.coerce)
      try {
        e.value = String(e.value);
      } catch {
      }
    return typeof e.value == "string" || e.issues.push({
      expected: "string",
      code: "invalid_type",
      input: e.value,
      inst: s
    }), e;
  };
}), he = /* @__PURE__ */ G("$ZodStringFormat", (s, t) => {
  Gr.init(s, t), Jl.init(s, t);
}), Rv = /* @__PURE__ */ G("$ZodGUID", (s, t) => {
  t.pattern ?? (t.pattern = Ub), he.init(s, t);
}), zv = /* @__PURE__ */ G("$ZodUUID", (s, t) => {
  if (t.version) {
    const n = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    }[t.version];
    if (n === void 0)
      throw new Error(`Invalid UUID version: "${t.version}"`);
    t.pattern ?? (t.pattern = Yc(n));
  } else
    t.pattern ?? (t.pattern = Yc());
  he.init(s, t);
}), Cv = /* @__PURE__ */ G("$ZodEmail", (s, t) => {
  t.pattern ?? (t.pattern = Xb), he.init(s, t);
}), cf = 1, or = 2;
function hf(s) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(s) : (new URL(s), !0);
  } catch {
    return !1;
  }
}
function Av(s, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? hf(s) || or : Iv(s, t);
}
function Iv(s, t) {
  if (!t.normalize && t.protocol?.source === nv.source && !/^https?:\/\//i.test(s))
    return cf;
  try {
    if (typeof URL < "u") {
      const e = URL;
      if (typeof e.parse == "function")
        return e.parse(s) ?? or;
    }
    return new URL(s);
  } catch {
    return or;
  }
}
const Pv = /[\t\n\r]/g;
function qc(s) {
  return s.replace(Pv, "");
}
function Lv(s, t) {
  return t.lastIndex = 0, t.test(s.hostname);
}
function jv(s, t) {
  return t.lastIndex = 0, t.test(s.protocol.endsWith(":") ? s.protocol.slice(0, -1) : s.protocol);
}
const Nv = /* @__PURE__ */ G("$ZodURL", (s, t) => {
  he.init(s, t), s._zod.check = (e) => {
    try {
      const n = e.value.trim(), o = Av(n, t);
      if (o === cf) {
        e.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid URL format",
          input: e.value,
          inst: s,
          continue: !t.abort
        });
        return;
      }
      if (o === or) {
        e.issues.push({
          code: "invalid_format",
          format: "url",
          input: e.value,
          inst: s,
          continue: !t.abort
        });
        return;
      }
      if (o === !0) {
        e.value = qc(n);
        return;
      }
      t.hostname && !Lv(o, t.hostname) && e.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: e.value,
        inst: s,
        continue: !t.abort
      }), t.protocol && !jv(o, t.protocol) && e.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: e.value,
        inst: s,
        continue: !t.abort
      }), e.value = t.normalize ? o.href : qc(n);
      return;
    } catch {
      e.issues.push({
        code: "invalid_format",
        format: "url",
        input: e.value,
        inst: s,
        continue: !t.abort
      });
    }
  };
}), Wv = /* @__PURE__ */ G("$ZodEmoji", (s, t) => {
  t.pattern ?? (t.pattern = qb()), he.init(s, t);
}), Dv = /* @__PURE__ */ G("$ZodNanoID", (s, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? Hb : Bb(t.length)), he.init(s, t);
}), Gv = /* @__PURE__ */ G("$ZodCUID", (s, t) => {
  t.pattern ?? (t.pattern = Wb), he.init(s, t);
}), Zv = /* @__PURE__ */ G("$ZodCUID2", (s, t) => {
  t.pattern ?? (t.pattern = Db), he.init(s, t);
}), Fv = /* @__PURE__ */ G("$ZodULID", (s, t) => {
  t.pattern ?? (t.pattern = Gb), he.init(s, t);
}), Hv = /* @__PURE__ */ G("$ZodXID", (s, t) => {
  t.pattern ?? (t.pattern = Zb), he.init(s, t);
}), Bv = /* @__PURE__ */ G("$ZodKSUID", (s, t) => {
  t.pattern ?? (t.pattern = Fb), he.init(s, t);
}), Vv = /* @__PURE__ */ G("$ZodISODateTime", (s, t) => {
  t.pattern ?? (t.pattern = lv(t)), he.init(s, t);
}), Uv = /* @__PURE__ */ G("$ZodISODate", (s, t) => {
  t.pattern ?? (t.pattern = rv), he.init(s, t);
}), Xv = /* @__PURE__ */ G("$ZodISOTime", (s, t) => {
  t.pattern ?? (t.pattern = av(t)), he.init(s, t);
}), Yv = /* @__PURE__ */ G("$ZodISODuration", (s, t) => {
  t.pattern ?? (t.pattern = Vb), he.init(s, t);
}), qv = /* @__PURE__ */ G("$ZodIPv4", (s, t) => {
  t.pattern ?? (t.pattern = Kb), he.init(s, t);
}), Kv = /^[0-9a-fA-F:.]+$/;
function uf(s) {
  return Kv.test(s) ? hf(`http://[${s}]`) : !1;
}
const Jv = /* @__PURE__ */ G("$ZodIPv6", (s, t) => {
  t.pattern ?? (t.pattern = Jb), he.init(s, t), s._zod.check = (e) => {
    uf(e.value) || e.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: e.value,
      inst: s,
      continue: !t.abort
    });
  };
}), Qv = /* @__PURE__ */ G("$ZodCIDRv4", (s, t) => {
  t.pattern ?? (t.pattern = Qb), he.init(s, t);
});
function tw(s) {
  const t = s.split("/");
  if (t.length !== 2)
    return !1;
  const [e, n] = t;
  if (!n)
    return !1;
  const o = Number(n);
  return `${o}` !== n || o < 0 || o > 128 ? !1 : uf(e);
}
const ew = /* @__PURE__ */ G("$ZodCIDRv6", (s, t) => {
  t.pattern ?? (t.pattern = tv), he.init(s, t), s._zod.check = (e) => {
    tw(e.value) || e.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: e.value,
      inst: s,
      continue: !t.abort
    });
  };
});
function df(s) {
  if (s === "")
    return !0;
  if (/\s/.test(s) || s.length % 4 !== 0)
    return !1;
  try {
    return atob(s), !0;
  } catch {
    return !1;
  }
}
const ff = /^[0-9a-zA-Z+/]*={0,2}$/, sw = /* @__PURE__ */ G("$ZodBase64", (s, t) => {
  t.pattern ?? (t.pattern = ff), he.init(s, t), s._zod.check = (e) => {
    df(e.value) || e.issues.push({
      code: "invalid_format",
      format: "base64",
      input: e.value,
      inst: s,
      continue: !t.abort
    });
  };
}), Ql = /^[A-Za-z0-9_-]*$/;
function nw(s) {
  if (!Ql.test(s))
    return !1;
  const t = s.replace(/[-_]/g, (n) => n === "-" ? "+" : "/"), e = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return df(e);
}
const ow = /* @__PURE__ */ G("$ZodBase64URL", (s, t) => {
  t.pattern ?? (t.pattern = Ql), he.init(s, t), s._zod.check = (e) => {
    nw(e.value) || e.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: e.value,
      inst: s,
      continue: !t.abort
    });
  };
}), iw = /* @__PURE__ */ G("$ZodE164", (s, t) => {
  t.pattern ?? (t.pattern = ov), he.init(s, t);
});
function rw(s, t = null) {
  try {
    const e = s.split(".");
    if (e.length !== 3)
      return !1;
    const [n] = e;
    if (!n)
      return !1;
    const o = JSON.parse(atob(n));
    return !("typ" in o && o?.typ !== "JWT" || !o.alg || t && (!("alg" in o) || o.alg !== t));
  } catch {
    return !1;
  }
}
const aw = /* @__PURE__ */ G("$ZodJWT", (s, t) => {
  he.init(s, t), s._zod.check = (e) => {
    rw(e.value, t.alg) || e.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: e.value,
      inst: s,
      continue: !t.abort
    });
  };
}), pf = /* @__PURE__ */ G("$ZodNumber", (s, t) => {
  ce.init(s, t), s._zod.pattern = ql, s._zod.parse = (e, n) => {
    if (t.coerce)
      try {
        e.value = Number(e.value);
      } catch {
      }
    const o = e.value;
    if (typeof o == "number" && !Number.isNaN(o) && Number.isFinite(o))
      return e;
    const i = typeof o == "number" ? Number.isNaN(o) ? "NaN" : Number.isFinite(o) ? void 0 : String(o) : void 0;
    return e.issues.push({
      expected: "number",
      code: "invalid_type",
      input: o,
      inst: s,
      ...i ? { received: i } : {}
    }), e;
  };
}), lw = /* @__PURE__ */ G("$ZodNumberFormat", (s, t) => {
  mv.init(s, t), pf.init(s, t);
}), cw = /* @__PURE__ */ G("$ZodBoolean", (s, t) => {
  ce.init(s, t), s._zod.pattern = uv, s._zod.parse = (e, n) => {
    if (t.coerce)
      try {
        e.value = !!e.value;
      } catch {
      }
    const o = e.value;
    return typeof o == "boolean" || e.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: o,
      inst: s
    }), e;
  };
}), hw = /* @__PURE__ */ G("$ZodNull", (s, t) => {
  ce.init(s, t), s._zod.pattern = dv, s._zod.values = /* @__PURE__ */ new Set([null]), s._zod.parse = (e, n) => {
    const o = e.value;
    return o === null || e.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: s
    }), e;
  };
}), uw = /* @__PURE__ */ G("$ZodUnknown", (s, t) => {
  ce.init(s, t), s._zod.parse = (e) => e;
}), dw = /* @__PURE__ */ G("$ZodNever", (s, t) => {
  ce.init(s, t), s._zod.parse = (e, n) => (e.issues.push({
    expected: "never",
    code: "invalid_type",
    input: e.value,
    inst: s
  }), e);
});
function fw(s, t) {
  const e = Bc(s._zod.def.checks);
  if (!e.length)
    return;
  const n = Math.min(...e.map((i) => i[0])), o = s._zod.parse;
  s._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > n && !r?.skipChecks && r?.direction !== "backward") {
      for (const [l, c] of Bc(s._zod.def.checks))
        if (a > l && c._zod.def.when(i)) {
          const h = i.issues.length;
          return c._zod.check(i), i.issues[h].continue = !1, Za(i.issues, h, s), i;
        }
    }
    return o(i, r);
  };
}
const pw = (s) => Array.isArray(s) ? s.length : -1;
function Kc(s, t, e) {
  s.issues.length && t.issues.push(...Xn(e, s.issues)), t.value[e] = s.value;
}
const gw = /* @__PURE__ */ G("$ZodArray", (s, t) => {
  ce.init(s, t);
  const e = ms.memoizer;
  e?.attach(s), s._zod.parse = (n, o) => {
    const i = n.value;
    if (!Array.isArray(i))
      return n.issues.push({
        expected: "array",
        code: "invalid_type",
        input: i,
        inst: s
      }), n;
    n.value = e ? e.alloc(s, n, Array(i.length), o) : Array(i.length);
    const r = [], a = o?.abortEarly;
    for (let l = 0; l < i.length; l++) {
      const c = i[l], h = t.element._zod.run({
        value: c,
        issues: []
      }, o);
      if (h instanceof Promise)
        r.push(h.then((u) => Kc(u, n, l)));
      else if (Kc(h, n, l), a && h.issues.length !== 0 && _s(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => n) : n;
  }, fw(s, pw);
});
function ir(s, t, e, n, o, i) {
  const r = e in n, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (s.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...Xn(e, s.issues));
    }
    if (!r && o === void 0) {
      s.issues.length || t.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [e]
      });
      return;
    }
    s.value === void 0 ? (r || o === "defaulted" && !a) && (t.value[e] = void 0) : t.value[e] = s.value;
  }
}
const mw = [];
function gf(s) {
  const t = Object.keys(s.shape), e = Object.getOwnPropertySymbols(s.shape), n = e.length ? e : mw, o = n.length ? [...t, ...n] : t;
  for (const r of o)
    if (!s.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = Qm(s.shape);
  return {
    ...s,
    allKeys: o,
    symbolKeys: n,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(t),
    numKeys: t.length,
    optionalKeys: new Set(i)
  };
}
function mf(s, t, e, n, o, i, r) {
  const a = [], l = o.keySet, c = o.catchall._zod, h = c.def.type, u = c.optin, d = c.optout;
  let f = 0;
  for (const p in t) {
    if (r && e.issues.length !== f) {
      if (_s(e, f))
        break;
      f = e.issues.length;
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
    const g = c.run({ value: t[p], issues: [] }, n);
    g instanceof Promise ? s.push(g.then((b) => ir(b, e, p, t, u, d))) : ir(g, e, p, t, u, d);
  }
  return a.length && e.issues.push({
    code: "unrecognized_keys",
    keys: a,
    input: t,
    inst: i,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), s.length ? Promise.all(s).then(() => e) : e;
}
const bw = /* @__PURE__ */ G("$ZodObject", (s, t) => {
  ce.init(s, t);
  const e = Object.getOwnPropertyDescriptor(t, "shape"), n = e?.get ? e.get.raw : t.shape ?? {};
  if (n) {
    const c = () => {
      const h = { ...n };
      return Object.defineProperty(t, "shape", { value: h }), c.raw = h, h;
    };
    c.raw = n, Object.defineProperty(t, "shape", { get: c });
  }
  const o = Zl(() => gf(t));
  Yt(s, "propValues", (c) => {
    const h = c.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || an(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const i = sr, r = t.catchall;
  let a;
  const l = ms.memoizer;
  l?.attach(s), s._zod.parse = (c, h) => {
    a ?? (a = o.value);
    const u = c.value;
    if (!i(u))
      return c.issues.push({
        expected: "object",
        code: "invalid_type",
        input: u,
        inst: s
      }), c;
    c.value = l ? l.alloc(s, c, {}, h) : {};
    const d = [], f = a.shape, p = h?.abortEarly;
    let g = c.issues.length;
    for (const b of a.allKeys) {
      if (p && c.issues.length !== g) {
        if (_s(c, g))
          break;
        g = c.issues.length;
      }
      if (b === "__proto__")
        continue;
      const m = f[b], y = m._zod.optin, $ = m._zod.optout, v = m._zod.run({ value: u[b], issues: [] }, h);
      v instanceof Promise ? d.push(v.then((w) => ir(w, c, b, u, y, $))) : ir(v, c, b, u, y, $);
    }
    return r ? mf(d, u, c, h, o.value, s, p === !0) : d.length ? Promise.all(d).then(() => c) : c;
  };
}), vw = /* @__PURE__ */ G("$ZodObjectJIT", (s, t) => {
  bw.init(s, t);
  const e = s._zod.parse, n = Zl(() => gf(t)), o = ms.memoizer, i = (f) => {
    const p = n.value, g = p.symbolKeys, b = new Ev(["payload", "ctx"], { shape: f, inst: s, memo: o, syms: g }), m = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, y = (w, k) => `
          let ${w}_ab = false;
          for (let i = 0; i < ${w}.issues.length; i++) {
            const iss = ${w}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${w}_ab = true;
          }
          if (${w}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    b.write("const input = payload.value;");
    const $ = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const w of p.allKeys)
      $[w] = `key_${v++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const k = $[w], E = typeof w == "symbol" ? `syms[${g.indexOf(w)}]` : Ym(w), O = `${E} in input`, R = f[w], T = R?._zod?.optin, z = T !== void 0, P = R?._zod?.optout === "optional";
      if (b.write(`const ${k} = ${m(E)};`), z && P) {
        const W = T === "optional" ? `${k}_present` : `${k}.value !== undefined || ${k}_present`;
        b.write(`
        const ${k}_present = ${O};
        if (!${k}.issues.length || ${k}_present) {
          if (${k}.issues.length) {${y(k, E)}
          }

          if (${W}) {
            newResult[${E}] = ${k}.value;
          }
        }

      `);
      } else z ? (b.write(`
        if (${k}.issues.length) {${y(k, E)}
        }
      `), T === "defaulted" ? b.write(`newResult[${E}] = ${k}.value;`) : b.write(`
        if (${k}.value !== undefined || ${O}) {
          newResult[${E}] = ${k}.value;
        }
      `)) : b.write(`
        const ${k}_present = ${O};
        if (${k}.issues.length) {${y(k, E)}
        }
        if (!${k}_present && !${k}.issues.length) {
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

        if (${k}_present) {
          newResult[${E}] = ${k}.value;
        }

      `);
    }
    return b.write("payload.value = newResult;"), b.write("return payload;"), b.compile();
  };
  let r;
  const a = sr, l = !ms.jitless, h = l && Km.value, u = t.catchall;
  let d;
  s._zod.parse = (f, p) => {
    d ?? (d = n.value);
    const g = f.value;
    return a(g) ? l && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), u ? mf([], g, f, p, d, s, p?.abortEarly === !0) : f) : e(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: g,
      inst: s
    }), f);
  };
});
function Jc(s, t, e, n) {
  for (const i of s)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = s.filter((i) => !_s(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: e,
    errors: s.map((i) => i.issues.map((r) => qs(r, n, Ss())))
  }), t);
}
const ww = /* @__PURE__ */ G("$ZodUnion", (s, t) => {
  ce.init(s, t), Yt(s, "optin", (n) => n.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : n.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), Yt(s, "optout", (n) => n.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), Yt(s, "values", (n) => {
    if (n.def.options.every((o) => o._zod.values))
      return new Set(n.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), Yt(s, "pattern", (n) => {
    if (n.def.options.every((o) => o._zod.pattern)) {
      const o = n.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => Fl(i.source)).join("|")})$`);
    }
  });
  const e = t.options.length === 1 ? t.options[0]._zod.run : null;
  s._zod.parse = (n, o) => {
    if (e)
      return e(n, o);
    let i = !1;
    const r = [];
    for (const a of t.options) {
      const l = a._zod.run({
        value: n.value,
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
    return i ? Promise.all(r).then((a) => Jc(a, n, s, o)) : Jc(r, n, s, o);
  };
}), yw = /* @__PURE__ */ G("$ZodIntersection", (s, t) => {
  ce.init(s, t), s._zod.parse = (e, n) => {
    const o = e.value, i = t.left._zod.run({ value: o, issues: [] }, n), r = t.right._zod.run({ value: o, issues: [] }, n);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([l, c]) => Qc(e, l, c)) : Qc(e, i, r);
  };
});
function Ha(s, t) {
  if (s === t)
    return { valid: !0, data: s };
  if (s instanceof Date && t instanceof Date && +s == +t)
    return { valid: !0, data: s };
  if (oo(s) && oo(t)) {
    const e = Object.keys(t), n = Object.keys(s).filter((i) => e.indexOf(i) !== -1), o = { ...s, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of n) {
      if (i === "__proto__")
        continue;
      const r = Ha(s[i], t[i]);
      if (!r.valid)
        return {
          valid: !1,
          mergeErrorPath: [i, ...r.mergeErrorPath]
        };
      o[i] = r.data;
    }
    return { valid: !0, data: o };
  }
  if (Array.isArray(s) && Array.isArray(t)) {
    if (s.length !== t.length)
      return { valid: !1, mergeErrorPath: [] };
    const e = [];
    for (let n = 0; n < s.length; n++) {
      const o = s[n], i = t[n], r = Ha(o, i);
      if (!r.valid)
        return {
          valid: !1,
          mergeErrorPath: [n, ...r.mergeErrorPath]
        };
      e.push(r.data);
    }
    return { valid: !0, data: e };
  }
  return { valid: !1, mergeErrorPath: [] };
}
function Qc(s, t, e) {
  const n = /* @__PURE__ */ new Map();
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
      n.has(d) || n.set(d, {}), n.get(d)[h] = !0;
    return !0;
  };
  for (const c of t.issues)
    r(c, "l") || s.issues.push(c);
  for (const c of e.issues)
    r(c, "r") || s.issues.push(c);
  const a = [...n].filter(([, c]) => c.l && c.r).map(([c]) => c);
  if (a.length) {
    const c = o ? a.filter((h) => o.keys.includes(h)) : [];
    c.length && s.issues.push({ ...o, keys: c });
    for (const h of a)
      !c.includes(h) && i.has(h) && s.issues.push(i.get(h));
  }
  const l = Ha(t.value, e.value);
  if (!l.valid) {
    if (_s(s))
      return s;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
  }
  return s.value = l.data, s;
}
const xw = /* @__PURE__ */ G("$ZodRecord", (s, t) => {
  ce.init(s, t);
  const e = ms.memoizer;
  e?.attach(s), s._zod.parse = (n, o) => {
    const i = n.value;
    if (!oo(i))
      return n.issues.push({
        expected: "record",
        code: "invalid_type",
        input: i,
        inst: s
      }), n;
    const r = [], a = t.keyType._zod.values;
    if (a && !t.partial) {
      n.value = e ? e.alloc(s, n, {}, o) : {};
      const l = /* @__PURE__ */ new Set();
      for (const h of a)
        if (typeof h == "string" || typeof h == "number" || typeof h == "symbol") {
          if (l.add(typeof h == "number" ? h.toString() : h), h === "__proto__")
            continue;
          const u = t.keyType._zod.run({ value: h, issues: [] }, o);
          if (u instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (u.issues.length) {
            n.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: u.issues.map((p) => qs(p, o, Ss())),
              input: h,
              path: [h],
              inst: s
            });
            continue;
          }
          const d = u.value;
          if (d === "__proto__")
            continue;
          const f = t.valueType._zod.run({ value: i[h], issues: [] }, o);
          f instanceof Promise ? r.push(f.then((p) => {
            p.issues.length && n.issues.push(...Xn(h, p.issues)), n.value[d] = p.value;
          })) : (f.issues.length && n.issues.push(...Xn(h, f.issues)), n.value[d] = f.value);
        }
      let c;
      for (const h in i)
        if (!l.has(h))
          if (t.mode === "loose") {
            if (h === "__proto__")
              continue;
            n.value[h] = i[h];
          } else
            c = c ?? [], c.push(h);
      c && c.length > 0 && n.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: s,
        keys: c,
        continue: !0
      });
    } else {
      n.value = e ? e.alloc(s, n, {}, o) : {};
      let l;
      for (const c of Reflect.ownKeys(i)) {
        if (c === "__proto__" || !Object.prototype.propertyIsEnumerable.call(i, c))
          continue;
        let h = t.keyType._zod.run({ value: c, issues: [] }, o);
        if (h instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof c == "string" && ql.test(c) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(c), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? n.value[c] = i[c] : a ? (l = l ?? [], l.push(c)) : n.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => qs(p, o, Ss())),
            input: c,
            path: [c],
            inst: s
          });
          continue;
        }
        const d = h.value;
        if (d === "__proto__")
          continue;
        const f = t.valueType._zod.run({ value: i[c], issues: [] }, o);
        f instanceof Promise ? r.push(f.then((p) => {
          p.issues.length && n.issues.push(...Xn(c, p.issues)), n.value[d] = p.value;
        })) : (f.issues.length && n.issues.push(...Xn(c, f.issues)), n.value[d] = f.value);
      }
      l && l.length > 0 && n.issues.push({
        code: "unrecognized_keys",
        input: i,
        inst: s,
        keys: l,
        continue: !0
      });
    }
    return r.length ? Promise.all(r).then(() => n) : n;
  };
}), kw = /* @__PURE__ */ G("$ZodEnum", (s, t) => {
  ce.init(s, t);
  const e = Da(t.entries), n = new Set(e);
  s._zod.values = n, Yt(s, "pattern", (o) => {
    const i = Da(o.def.entries).filter((r) => Jm.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => io(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), s._zod.parse = (o, i) => {
    const r = o.value;
    return n.has(r) || o.issues.push({
      code: "invalid_value",
      values: e,
      input: r,
      inst: s
    }), o;
  };
}), $w = /* @__PURE__ */ G("$ZodLiteral", (s, t) => {
  ce.init(s, t);
  const e = new Set(t.values);
  s._zod.values = e, Yt(s, "pattern", (n) => {
    const o = n.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? io(i) : i ? io(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), s._zod.parse = (n, o) => {
    const i = n.value;
    return e.has(i) || n.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: s
    }), n;
  };
}), Mw = /* @__PURE__ */ G("$ZodTransform", (s, t) => {
  ce.init(s, t), s._zod.optin = "optional", ms.memoizer?.guard(s), s._zod.parse = (e, n) => {
    if (n.direction === "backward")
      throw new ef(s.constructor.name);
    const o = t.transform(e.value, e);
    if (n.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (e.value = r, e));
    if (o instanceof Promise)
      throw new Mn();
    return e.value = o, e;
  };
});
function th(s, t) {
  return s.value = t.issues.length ? void 0 : t.value, s;
}
const bf = /* @__PURE__ */ G("$ZodOptional", (s, t) => {
  ce.init(s, t), Yt(s, "optin", (e) => e.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), s._zod.optout = "optional", Yt(s, "values", (e) => {
    const n = e.def.innerType._zod.values;
    return n ? /* @__PURE__ */ new Set([...n, void 0]) : void 0;
  }), Yt(s, "pattern", (e) => {
    const n = e.def.innerType._zod.pattern;
    return n ? new RegExp(`^(${Fl(n.source)})?$`) : void 0;
  }), s._zod.parse = (e, n) => {
    if (e.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return e;
      const o = t.innerType._zod.run({ value: e.value, issues: [] }, n);
      return o instanceof Promise ? o.then((i) => th(e, i)) : th(e, o);
    }
    return t.innerType._zod.run(e, n);
  };
}), Sw = /* @__PURE__ */ G("$ZodExactOptional", (s, t) => {
  bf.init(s, t), Yt(s, "values", (e) => e.def.innerType._zod.values), Yt(s, "pattern", (e) => e.def.innerType._zod.pattern), s._zod.parse = (e, n) => t.innerType._zod.run(e, n);
}), Ow = /* @__PURE__ */ G("$ZodNullable", (s, t) => {
  ce.init(s, t), Yt(s, "optin", (e) => e.def.innerType._zod.optin), Yt(s, "optout", (e) => e.def.innerType._zod.optout), Yt(s, "pattern", (e) => {
    const n = e.def.innerType._zod.pattern;
    return n ? new RegExp(`^(${Fl(n.source)}|null)$`) : void 0;
  }), Yt(s, "values", (e) => e.def.innerType._zod.values ? /* @__PURE__ */ new Set([...e.def.innerType._zod.values, null]) : void 0), s._zod.parse = (e, n) => e.value === null ? e : t.innerType._zod.run(e, n);
}), Ew = /* @__PURE__ */ G("$ZodDefault", (s, t) => {
  ce.init(s, t), s._zod.optin = "defaulted", Yt(s, "values", (e) => e.def.innerType._zod.values), s._zod.parse = (e, n) => {
    if (n.direction === "backward")
      return t.innerType._zod.run(e, n);
    if (e.value === void 0)
      return e.value = t.defaultValue, e;
    const o = t.innerType._zod.run(e, n);
    return o instanceof Promise ? o.then((i) => eh(i, t)) : eh(o, t);
  };
});
function eh(s, t) {
  return s.value === void 0 && (s.value = t.defaultValue), s;
}
const Tw = /* @__PURE__ */ G("$ZodPrefault", (s, t) => {
  ce.init(s, t), s._zod.optin = "defaulted", Yt(s, "values", (e) => e.def.innerType._zod.values), s._zod.parse = (e, n) => (n.direction === "backward" || e.value === void 0 && (e.value = t.defaultValue), t.innerType._zod.run(e, n));
}), _w = /* @__PURE__ */ G("$ZodNonOptional", (s, t) => {
  ce.init(s, t), Yt(s, "values", (e) => {
    const n = e.def.innerType._zod.values;
    return n ? new Set([...n].filter((o) => o !== void 0)) : void 0;
  }), s._zod.parse = (e, n) => {
    const o = t.innerType._zod.run(e, n);
    return o instanceof Promise ? o.then((i) => sh(i, s)) : sh(o, s);
  };
});
function sh(s, t) {
  return !s.issues.length && s.value === void 0 && s.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: s.value,
    inst: t
  }), s;
}
function nh(s, t, e, n) {
  return t.issues.length ? (s.value = e.catchValue({
    ...t,
    value: s.value,
    error: {
      issues: t.issues.map((o) => qs(o, n, Ss()))
    },
    input: s.value
  }), s) : (s.value = t.value, t.memo && (s.memo = !0), s);
}
const Rw = /* @__PURE__ */ G("$ZodCatch", (s, t) => {
  ce.init(s, t), Yt(s, "optin", (e) => e.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), Yt(s, "optout", (e) => e.def.innerType._zod.optout), Yt(s, "values", (e) => e.def.innerType._zod.values), s._zod.parse = (e, n) => {
    if (n.direction === "backward")
      return t.innerType._zod.run(e, n);
    const o = t.innerType._zod.run({ value: e.value, issues: [] }, n);
    return o instanceof Promise ? o.then((i) => nh(e, i, t, n)) : nh(e, o, t, n);
  };
}), zw = /* @__PURE__ */ G("$ZodPipe", (s, t) => {
  ce.init(s, t), Yt(s, "values", (e) => e.def.in._zod.values), Yt(s, "optin", (e) => e.def.in._zod.optin), Yt(s, "optout", (e) => e.def.out._zod.optout), Yt(s, "propValues", (e) => e.def.in._zod.propValues), s._zod.parse = (e, n) => {
    if (n.direction === "backward") {
      const i = t.out._zod.run(e, n);
      return i instanceof Promise ? i.then((r) => wi(r, t.in, n)) : wi(i, t.in, n);
    }
    const o = t.in._zod.run(e, n);
    return o instanceof Promise ? o.then((i) => wi(i, t.out, n)) : wi(o, t.out, n);
  };
});
function wi(s, t, e) {
  return s.issues.some((n) => n.code !== "unrecognized_keys") ? (s.aborted = !0, s) : t._zod.run({ value: s.value, issues: s.issues }, e);
}
const Cw = /* @__PURE__ */ G("$ZodReadonly", (s, t) => {
  ce.init(s, t), Yt(s, "propValues", (e) => e.def.innerType._zod.propValues), Yt(s, "values", (e) => e.def.innerType._zod.values), Yt(s, "optin", (e) => e.def.innerType?._zod?.optin), Yt(s, "optout", (e) => e.def.innerType?._zod?.optout), s._zod.parse = (e, n) => {
    if (n.direction === "backward")
      return t.innerType._zod.run(e, n);
    const o = t.innerType._zod.run(e, n);
    return o instanceof Promise ? o.then(oh) : oh(o);
  };
});
function oh(s) {
  return s.memo || (s.value = Object.freeze(s.value)), s;
}
const Aw = /* @__PURE__ */ G("$ZodCustom", (s, t) => {
  Je.init(s, t), ce.init(s, t), s._zod.parse = (e, n) => e, s._zod.check = (e) => {
    const n = e.value, o = t.fn(n);
    if (o instanceof Promise)
      return o.then((i) => ih(i, e, n, s));
    ih(o, e, n, s);
  };
});
function ih(s, t, e, n) {
  if (!s) {
    const o = {
      code: "custom",
      input: e,
      inst: n,
      // incorporates params.error into issue reporting
      path: [...n._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !n._zod.def.abort
      // params: inst._zod.def.params,
    };
    n._zod.def.params && (o.params = n._zod.def.params), t.issues.push(Xo(o));
  }
}
class Iw extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Ba = "~memo", rh = [];
function vf(s) {
  return s !== null && typeof s == "object";
}
function na(s) {
  return s.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const wf = /* @__PURE__ */ new WeakMap(), Io = 0, Zi = 1, Do = 2;
function Fi(s, t, e) {
  const n = wf.get(s);
  if (n !== void 0)
    return n ? Do : Io;
  if (t.has(s))
    return Do;
  t.add(s);
  let o = Io;
  const i = (h) => {
    if (o !== Do && h?._zod) {
      const u = Fi(h, t);
      u > o && (o = u);
    }
  }, r = (h, u) => {
    let d = Io;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const g = p.get ? Zi : p.value?._zod ? Fi(p.value, t) : Io;
      g > d && (d = g);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, l = s._zod.def;
  switch (l.type) {
    case "object": {
      const h = Bd(l);
      a(h ? r(h) : Zi), i(l.catchall);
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
      a(h ? Fi(h, t) : Zi);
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
  return t.delete(s), Pw(s, o);
}
function Pw(s, t) {
  return t !== Zi && wf.set(s, t === Do), t;
}
function Lw(s, t) {
  let e = s.buckets.get(t);
  return e || (e = /* @__PURE__ */ new WeakMap(), s.buckets.set(t, e)), e;
}
let yi;
const xi = [], jw = {
  alloc(s, t, e) {
    const n = yi;
    if (!n)
      return e;
    yi = void 0;
    const o = { value: e, issues: null };
    return n.set(t.value, o), xi.push(o), e;
  },
  guard(s) {
    var t;
    (t = s._zod).deferred ?? (t.deferred = []), s._zod.deferred.push(() => {
      const e = s._zod.parse, n = (o, i) => {
        if (i.direction !== "backward" && Ww(i, o.value))
          throw new Iw();
        return e(o, i);
      };
      s._zod.parse = n, s._zod.run === e && (s._zod.run = n);
    });
  },
  attach(s) {
    var t;
    let e, n = !1, o, i;
    (t = s._zod).deferred ?? (t.deferred = []), s._zod.deferred.push(() => {
      const r = s._zod.parse, a = (l, c) => {
        if (e === void 0) {
          const m = Fi(s, /* @__PURE__ */ new Set());
          if (m === Io)
            return s._zod.parse = r, s._zod.run === a && (s._zod.run = r), r(l, c);
          m === Do || n ? e = !0 : n = !0;
        }
        const h = l.value;
        if (!vf(h))
          return r(l, c);
        let u = c[Ba];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, c[Ba] = u);
        let d;
        o === c ? d = i : (d = Lw(u, s), o = c, i = d);
        const f = d.get(h);
        if (f)
          return l.value = f.value, f.issues ? f.issues.length && l.issues.push(...na(f.issues)) : (l.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), l;
        yi = d;
        const p = xi.length, g = r(l, c);
        yi = void 0;
        const b = xi.length > p ? xi.pop() : void 0;
        return g instanceof Promise ? g.then((m) => (b && (b.issues = m.issues.length ? na(m.issues) : rh), m)) : (b && (b.issues = g.issues.length ? na(g.issues) : rh), g);
      };
      s._zod.parse = a, s._zod.run === r && (s._zod.run = a);
    });
  }
};
function Nw() {
  return jw;
}
function Ww(s, t) {
  const e = s[Ba]?.backEdges;
  return e !== void 0 && vf(t) && e.has(t);
}
const Dw = () => {
  const s = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function t(i) {
    return s[i] ?? null;
  }
  const e = {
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
  }, n = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  function o(i, r) {
    return i === "number" && typeof r == "number" && !Number.isFinite(r) ? String(r) : n[i] ?? i;
  }
  return (i) => {
    switch (i.code) {
      case "invalid_type": {
        const r = o(i.expected), a = cb(i.input), l = o(a, i.input);
        return `Invalid input: expected ${r}, received ${l}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${qd(i.values[0])}` : `Invalid option: expected one of ${Fc(i.values, "|")}`;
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
        return r.format === "starts_with" ? `Invalid string: must start with "${r.prefix}"` : r.format === "ends_with" ? `Invalid string: must end with "${r.suffix}"` : r.format === "includes" ? `Invalid string: must include "${r.includes}"` : r.format === "regex" ? `Invalid string: must match pattern ${r.pattern}` : `Invalid ${e[r.format] ?? i.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${i.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${Fc(i.keys, ", ")}`;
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
function Gw() {
  return {
    localeError: Dw()
  };
}
var ah;
class Zw {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
  }
  add(t, ...e) {
    const n = e[0];
    return this._map.set(t, n), n && typeof n == "object" && "id" in n && this._idmap.set(n.id, t), this;
  }
  clear() {
    return this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map(), this;
  }
  remove(t) {
    const e = this._map.get(t);
    return e && typeof e == "object" && "id" in e && this._idmap.delete(e.id), this._map.delete(t), this;
  }
  get(t) {
    const e = t._zod.parent;
    if (e) {
      const n = { ...this.get(e) ?? {} };
      delete n.id;
      const o = { ...n, ...this._map.get(t) };
      return Object.keys(o).length ? o : void 0;
    }
    return this._map.get(t);
  }
  has(t) {
    return this._map.has(t);
  }
}
function Fw() {
  return new Zw();
}
(ah = globalThis).__zod_globalRegistry ?? (ah.__zod_globalRegistry = Fw());
const Po = globalThis.__zod_globalRegistry;
function yf(s) {
  return s.checks && (s.checks = [...s.checks]), s;
}
// @__NO_SIDE_EFFECTS__
function Hw(s, t) {
  return new s(yf({ type: "string", ...pt(t) }));
}
// @__NO_SIDE_EFFECTS__
function Bw(s, t) {
  return new s({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Vw(s, t) {
  return new s({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Uw(s, t) {
  return new s({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Xw(s, t) {
  return new s({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Yw(s, t) {
  return new s({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function qw(s, t) {
  return new s({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Kw(s, t) {
  return new s({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Jw(s, t) {
  return new s({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Qw(s, t) {
  return new s({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ty(s, t) {
  return new s({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ey(s, t) {
  return new s({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function sy(s, t) {
  return new s({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ny(s, t) {
  return new s({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function oy(s, t) {
  return new s({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function iy(s, t) {
  return new s({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ry(s, t) {
  return new s({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ay(s, t) {
  return new s({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ly(s, t) {
  return new s({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function cy(s, t) {
  return new s({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function hy(s, t) {
  return new s({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function uy(s, t) {
  return new s({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function dy(s, t) {
  return new s({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function fy(s, t) {
  return new s({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function py(s, t) {
  return new s({
    type: "string",
    format: "date",
    check: "string_format",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function gy(s, t) {
  return new s({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function my(s, t) {
  return new s({
    type: "string",
    format: "duration",
    check: "string_format",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function by(s, t) {
  return new s(yf({ type: "number", checks: [], ...pt(t) }));
}
// @__NO_SIDE_EFFECTS__
function vy(s, t) {
  return new s({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wy(s, t) {
  return new s({
    type: "boolean",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yy(s, t) {
  return new s({
    type: "null",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xy(s) {
  return new s({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function ky(s, t) {
  return new s({
    type: "never",
    ...pt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function lh(s, t) {
  return new of({
    check: "less_than",
    ...pt(t),
    value: s,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function oa(s, t) {
  return new of({
    check: "less_than",
    ...pt(t),
    value: s,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function ch(s, t) {
  return new rf({
    check: "greater_than",
    ...pt(t),
    value: s,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function ia(s, t) {
  return new rf({
    check: "greater_than",
    ...pt(t),
    value: s,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function hh(s, t) {
  return new gv({
    check: "multiple_of",
    ...pt(t),
    value: s
  });
}
// @__NO_SIDE_EFFECTS__
function xf(s, t) {
  return new bv({
    check: "max_length",
    ...pt(t),
    maximum: s
  });
}
// @__NO_SIDE_EFFECTS__
function rr(s, t) {
  return new vv({
    check: "min_length",
    ...pt(t),
    minimum: s
  });
}
// @__NO_SIDE_EFFECTS__
function kf(s, t) {
  return new wv({
    check: "length_equals",
    ...pt(t),
    length: s
  });
}
// @__NO_SIDE_EFFECTS__
function $y(s, t) {
  return new yv({
    check: "string_format",
    format: "regex",
    ...pt(t),
    pattern: s
  });
}
// @__NO_SIDE_EFFECTS__
function My(s) {
  return new xv({
    check: "string_format",
    format: "lowercase",
    ...pt(s)
  });
}
// @__NO_SIDE_EFFECTS__
function Sy(s) {
  return new kv({
    check: "string_format",
    format: "uppercase",
    ...pt(s)
  });
}
// @__NO_SIDE_EFFECTS__
function Oy(s, t) {
  return new $v({
    check: "string_format",
    format: "includes",
    ...pt(t),
    includes: s
  });
}
// @__NO_SIDE_EFFECTS__
function Ey(s, t) {
  return new Mv({
    check: "string_format",
    format: "starts_with",
    ...pt(t),
    prefix: s
  });
}
// @__NO_SIDE_EFFECTS__
function Ty(s, t) {
  return new Sv({
    check: "string_format",
    format: "ends_with",
    ...pt(t),
    suffix: s
  });
}
// @__NO_SIDE_EFFECTS__
function mo(s) {
  return new Ov({
    check: "overwrite",
    tx: s
  });
}
// @__NO_SIDE_EFFECTS__
function _y(s) {
  return /* @__PURE__ */ mo((t) => t.normalize(s));
}
// @__NO_SIDE_EFFECTS__
function Ry() {
  return /* @__PURE__ */ mo((s) => s.trim());
}
// @__NO_SIDE_EFFECTS__
function zy() {
  return /* @__PURE__ */ mo((s) => s.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Cy() {
  return /* @__PURE__ */ mo((s) => s.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Ay() {
  return /* @__PURE__ */ mo((s) => qm(s));
}
// @__NO_SIDE_EFFECTS__
function Iy(s, t, e) {
  return new s({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...pt(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Py(s, t, e) {
  return new s({
    type: "custom",
    check: "custom",
    fn: t,
    ...pt(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ly(s, t) {
  const e = /* @__PURE__ */ jy((n) => (n.addIssue = (o) => {
    if (typeof o == "string")
      n.issues.push(Xo(o, n.value, e._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = e), i.continue ?? (i.continue = !e._zod.def.abort), n.issues.push(Xo(i));
    }
  }, s(n.value, n)), t);
  return e;
}
// @__NO_SIDE_EFFECTS__
function jy(s, t) {
  const e = new Je({
    check: "custom",
    ...pt(t)
  });
  return e._zod.check = s, e;
}
function Go(s, ...t) {
  for (const e of t)
    for (const n of Reflect.ownKeys(e))
      Object.prototype.propertyIsEnumerable.call(e, n) && an(s, n, e[n]);
  return s;
}
function $f(s) {
  let t = s?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: s.processors ?? {},
    metadataRegistry: s?.metadata ?? Po,
    target: t,
    unrepresentable: s?.unrepresentable ?? "throw",
    override: s?.override ?? (() => {
    }),
    io: s?.io ?? "output",
    counter: 0,
    seen: /* @__PURE__ */ new Map(),
    sharedDefsExtractedFor: void 0,
    sharedEmitDoneFor: void 0,
    cycles: s?.cycles ?? "ref",
    reused: s?.reused ?? "inline",
    intersections: [],
    deferred: [],
    external: s?.external ?? void 0
  };
}
function Js(s, t, e, n, o) {
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: s, path: n.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(e, i), !0;
}
function Me(s, t, e = { path: [], schemaPath: [] }) {
  var n;
  const o = s._zod.def, i = t.seen.get(s);
  if (i)
    return i.count++, e.schemaPath.includes(s) && (i.cycle = e.path), i.schema;
  const r = { schema: {}, count: 1, cycle: void 0, path: e.path };
  t.seen.set(s, r), t.sharedDefsExtractedFor = void 0, t.sharedEmitDoneFor = void 0;
  const a = s._zod.toJSONSchema?.();
  if (a)
    r.schema = a;
  else {
    const h = {
      ...e,
      schemaPath: [...e.schemaPath, s],
      path: e.path
    };
    if (s._zod.processJSONSchema)
      s._zod.processJSONSchema(t, r.schema, h);
    else {
      const d = r.schema, f = t.processors[o.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      f(s, t, d, h);
    }
    const u = s._zod.parent;
    u && (r.ref || (r.ref = u), Me(u, t, h), t.seen.get(u).isParent = !0);
  }
  const l = t.metadataRegistry.get(s);
  return l && Go(r.schema, l), t.io === "input" && Fe(s) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((n = r.schema).default ?? (n.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(s).schema;
}
function uh(s) {
  return s.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Mf(s, t) {
  const e = s.seen.get(t);
  if (!e)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (s.external && s.sharedDefsExtractedFor === s.external)
    return;
  const n = /* @__PURE__ */ new Map();
  for (const r of s.seen.entries()) {
    const a = s.metadataRegistry.get(r[0])?.id;
    if (a) {
      const l = n.get(a);
      if (l && l !== r[0])
        throw new Error(`Duplicate schema id "${a}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      n.set(a, r[0]);
    }
  }
  const o = (r) => {
    const a = s.target === "draft-2020-12" ? "$defs" : "definitions";
    if (s.external) {
      const u = s.external.registry.get(r[0])?.id, d = s.external.uri ?? ((p) => p);
      if (u)
        return { ref: d(u) };
      const f = r[1].defId ?? r[1].schema.id ?? `schema${s.counter++}`;
      return r[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${uh(f)}` };
    }
    const l = "#", c = `${l}/${a}/`;
    if (r[1] === e && !r[1].schema.id)
      return { ref: l };
    const h = r[1].schema.id ?? `__schema${s.counter++}`;
    return { defId: h, ref: c + uh(h) };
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
  if (s.cycles === "throw")
    for (const r of s.seen.entries()) {
      const a = r[1];
      if (a.cycle)
        throw new Error(`Cycle detected: #/${a.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
    }
  for (const r of s.seen.entries()) {
    const a = r[1];
    if (t === r[0]) {
      i(r);
      continue;
    }
    if (s.external) {
      const c = s.external.registry.get(r[0])?.id;
      if (t !== r[0] && c) {
        i(r);
        continue;
      }
    }
    if (s.metadataRegistry.get(r[0])?.id) {
      i(r);
      continue;
    }
    if (a.cycle) {
      i(r);
      continue;
    }
    a.count > 1 && s.reused === "ref" && i(r);
  }
  s.external && (s.sharedDefsExtractedFor = s.external);
}
function Sf(s) {
  const t = s.anyOf;
  if (!Array.isArray(t) || t.length === 0 || s.type !== void 0)
    return;
  const e = [];
  for (const n of t) {
    if (!n || typeof n != "object")
      return;
    Sf(n);
    const o = Object.keys(n);
    if (o.length !== 1 || o[0] !== "type")
      return;
    const i = n.type;
    for (const r of Array.isArray(i) ? i : [i]) {
      if (typeof r != "string")
        return;
      e.includes(r) || e.push(r);
    }
  }
  delete s.anyOf, s.type = e.length === 1 ? e[0] : e;
}
const Of = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), dh = ["oneOf", "anyOf"];
function fh(s) {
  const t = s.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function Va(s) {
  const t = [];
  for (const i of s) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!Of.has(r))
        return null;
    t.push(i);
  }
  const e = {}, n = /* @__PURE__ */ new Set();
  for (const i of t) {
    for (const r in i.properties) {
      if (Object.prototype.hasOwnProperty.call(e, r))
        continue;
      const a = [];
      for (const c of t) {
        const h = c.properties?.[r] ?? fh(c);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const l = a.length === 1 ? a[0] : Va(a) ?? { allOf: a };
      an(e, r, l);
    }
    for (const r of i.required ?? [])
      n.add(r);
  }
  const o = { type: "object", properties: e };
  if (n.size && (o.required = [...n]), t.every((i) => i.additionalProperties === !1))
    o.additionalProperties = !1;
  else {
    const i = [];
    for (const r of t) {
      const a = fh(r);
      a && !i.some((l) => JSON.stringify(l) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function Ny(s) {
  const t = s.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of Of)
    if (o in s)
      return;
  const e = t.filter((o) => dh.some((i) => Array.isArray(o[i])));
  let n = null;
  if (!e.length)
    n = Va(t);
  else {
    const o = e[0], i = dh.find((l) => Array.isArray(o[l]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((l) => l !== o), a = o[i].map((l) => Va([...r, l]));
    if (a.some((l) => !l))
      return;
    n = { [i]: a };
  }
  n && (delete s.allOf, Go(s, n));
}
function Ef(s, t) {
  const e = s.seen.get(t);
  if (!e)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const n = (a) => {
    const l = s.seen.get(a);
    if (l.ref === null)
      return;
    const c = l.def ?? l.schema, h = { ...c }, u = l.ref;
    if (l.ref = null, u) {
      n(u);
      const f = s.seen.get(u), p = f.schema;
      if (p.$ref && (s.target === "draft-07" || s.target === "draft-04" || s.target === "openapi-3.0") ? (c.allOf = c.allOf ?? [], c.allOf.push(p)) : Go(c, p), Go(c, h), a._zod.parent === u)
        for (const b in c)
          b === "$ref" || b === "allOf" || b in h || delete c[b];
      if (p.$ref && f.def)
        for (const b in c)
          b === "$ref" || b === "allOf" || b in f.def && JSON.stringify(c[b]) === JSON.stringify(f.def[b]) && delete c[b];
    }
    const d = a._zod.parent;
    if (d && d !== u) {
      n(d);
      const f = s.seen.get(d);
      if (f?.schema.$ref && (c.$ref = f.schema.$ref, f.def))
        for (const p in c)
          p === "$ref" || p === "allOf" || p in f.def && JSON.stringify(c[p]) === JSON.stringify(f.def[p]) && delete c[p];
    }
    s.override({
      zodSchema: a,
      jsonSchema: c,
      path: l.path ?? []
    });
  };
  if (!s.external || s.sharedEmitDoneFor !== s.external) {
    for (const a of [...s.seen.entries()].reverse())
      n(a[0]);
    if (s.target !== "openapi-3.0")
      for (const a of s.seen.entries())
        Sf(a[1].def ?? a[1].schema);
    for (const a of s.deferred)
      a();
    if (s.intersections.length) {
      const a = /* @__PURE__ */ new Map();
      for (const l of s.seen.values())
        for (const c of [l.schema, l.def]) {
          const h = c?.allOf;
          if (!Array.isArray(h))
            continue;
          const u = a.get(h);
          u ? u.push(c) : a.set(h, [c]);
        }
      for (const l of s.intersections)
        for (const c of a.get(l) ?? [])
          Ny(c);
    }
  }
  const o = {};
  if (s.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : s.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : s.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : s.target, s.external?.uri) {
    const a = s.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = s.external.uri(a);
  }
  Go(o, e.defId ? e.schema : e.def ?? e.schema);
  const i = s.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = s.external?.defs ?? {};
  if (!s.external || s.sharedEmitDoneFor !== s.external)
    for (const a of s.seen.entries()) {
      const l = a[1];
      l.def && l.defId && (l.def.id === l.defId && delete l.def.id, an(r, l.defId, l.def));
    }
  s.external && (s.sharedEmitDoneFor = s.external), s.external || Object.keys(r).length > 0 && (s.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: ar(t, "input", s.processors),
          output: ar(t, "output", s.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Fe(s, t) {
  const e = t ?? { seen: /* @__PURE__ */ new Set() };
  if (e.seen.has(s))
    return !1;
  e.seen.add(s);
  const n = s._zod.def;
  if (n.type === "transform")
    return !0;
  if (n.type === "array")
    return Fe(n.element, e);
  if (n.type === "set")
    return Fe(n.valueType, e);
  if (n.type === "lazy")
    return Fe(n.getter(), e);
  if (n.type === "promise" || n.type === "optional" || n.type === "nonoptional" || n.type === "nullable" || n.type === "readonly" || n.type === "default" || n.type === "prefault" || n.type === "catch")
    return Fe(n.innerType, e);
  if (n.type === "intersection")
    return Fe(n.left, e) || Fe(n.right, e);
  if (n.type === "record" || n.type === "map")
    return Fe(n.keyType, e) || Fe(n.valueType, e);
  if (n.type === "pipe")
    return s._zod.traits.has("$ZodCodec") ? !0 : Fe(n.in, e) || Fe(n.out, e);
  if (n.type === "object") {
    for (const o in n.shape)
      if (Fe(n.shape[o], e))
        return !0;
    return !1;
  }
  if (n.type === "union") {
    for (const o of n.options)
      if (Fe(o, e))
        return !0;
    return !1;
  }
  if (n.type === "tuple") {
    for (const o of n.items)
      if (Fe(o, e))
        return !0;
    return !!(n.rest && Fe(n.rest, e));
  }
  return !1;
}
const Wy = (s, t = {}) => (e) => {
  const n = $f({ ...e, processors: t });
  return Me(s, n), Mf(n, s), Ef(n, s);
}, ar = (s, t, e = {}) => (n) => {
  const { libraryOptions: o, target: i } = n ?? {}, r = $f({ ...o ?? {}, target: i, io: t, processors: e });
  return Me(s, r), Mf(r, s), Ef(r, s);
}, ro = (s, t, e) => {
  (s[t] === void 0 || e > s[t]) && (s[t] = e);
}, ao = (s, t, e) => {
  (s[t] === void 0 || e < s[t]) && (s[t] = e);
}, ph = (s, t) => {
  ro(s, "minimum", t), ao(s, "maximum", t);
}, Tf = (s, t) => {
  s.multipleOf ?? (s.multipleOf = []), s.multipleOf.includes(t) || s.multipleOf.push(t);
}, _f = (s, t) => {
  s.patterns ?? (s.patterns = /* @__PURE__ */ new Set()), s.patterns.add(t);
}, Rf = (s, t) => {
  s.mime = s.mime ? s.mime.filter((e) => t.includes(e)) : [...t];
}, zf = (s, t) => {
  s.format = t, t.includes("int") && (s.isInt = !0);
}, gh = (s, t) => ro(s, "minimum", t.minimum), mh = (s, t) => ao(s, "maximum", t.maximum), bh = (s) => (t, e) => {
  zf(t, e.format);
  const [n, o] = s[e.format];
  ro(t, "minimum", n), ao(t, "maximum", o);
}, Dy = {
  greater_than: (s, t) => ro(s, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (s, t) => ao(s, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (s, t) => Tf(s, t.value),
  number_format: bh(Kd),
  bigint_format: bh(tb),
  min_length: gh,
  max_length: mh,
  length_equals: (s, t) => ph(s, t.length),
  min_size: gh,
  max_size: mh,
  size_equals: (s, t) => ph(s, t.size),
  string_format: (s, t) => {
    zf(s, t.format), t.pattern && _f(s, t.pattern), (t.format === "base64" || t.format === "base64url") && (s.contentEncoding = t.format), (t.local || t.precision === -1) && (s.laxFormat = !0);
  },
  mime_type: (s, t) => Rf(s, t.mime)
};
function ds(s) {
  const t = {}, e = s._zod.def, n = s._zod.traits.has("$ZodCheck") ? [s, ...e.checks ?? []] : e.checks ?? [];
  for (const i of n)
    Dy[i._zod.def.check]?.(t, i._zod.def);
  const o = s._zod.bag;
  o.minimum !== void 0 && ro(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && ro(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && ao(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && ao(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && Tf(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && Rf(t, o.mime);
  for (const i of o.patterns ?? [])
    _f(t, i);
  return t;
}
const Gy = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Zy = /* @__PURE__ */ new Map([
  [ff, ev],
  [Ql, sv]
]), Cf = (s) => Zy.get(s) ?? s, Fy = (s, t, e, n) => {
  const o = e;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: l, contentEncoding: c, laxFormat: h } = ds(s);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = Gy[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), c && (o.contentEncoding = c), l && l.size > 0) {
    const u = [...l].map(Cf);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Hy = (s, t, e, n) => {
  const o = e, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: l, exclusiveMinimum: c, isInt: h } = ds(s);
  o.type = h ? "integer" : "number";
  const u = typeof c == "number" && c >= (i ?? Number.NEGATIVE_INFINITY), d = typeof l == "number" && l <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (u ? f ? (o.minimum = c, o.exclusiveMinimum = !0) : o.exclusiveMinimum = c : typeof i == "number" && (o.minimum = i), d ? f ? (o.maximum = l, o.exclusiveMaximum = !0) : o.exclusiveMaximum = l : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const m of a)
      Number.isFinite(m) && m !== 0 ? p.add(Math.abs(m)) : Js(s, t, o, n, `A multipleOf divisor of ${m} cannot be represented in JSON Schema`);
    const [g, ...b] = p;
    g !== void 0 && (o.multipleOf = g), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((m) => ({ multipleOf: m }))]);
  }
}, By = (s, t, e, n) => {
  e.type = "boolean";
}, Vy = (s, t, e, n) => {
  t.target === "openapi-3.0" ? (e.type = "string", e.nullable = !0, e.enum = [null]) : e.type = "null";
}, Uy = (s, t, e, n) => {
  e.not = {};
}, Xy = (s, t, e, n) => {
}, Yy = (s, t, e, n) => {
  const o = s._zod.def, i = Da(o.entries);
  if (i.length === 0) {
    e.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (e.type = "number"), i.every((r) => typeof r == "string") && (e.type = "string"), e.enum = i;
}, qy = (s, t, e, n) => {
  const o = s._zod.def;
  if (o.values.length === 0) {
    e.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if (Js(s, t, e, n, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if (Js(s, t, e, n, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    e.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? e.enum = [r] : e.const = r;
  } else
    i.every((r) => typeof r == "number") && (e.type = "number"), i.every((r) => typeof r == "string") && (e.type = "string"), i.every((r) => typeof r == "boolean") && (e.type = "boolean"), i.every((r) => r === null) && (e.type = "null"), e.enum = i;
}, Ky = (s, t, e, n) => {
  Js(s, t, e, n, "Custom types cannot be represented in JSON Schema");
}, Jy = (s, t, e, n) => {
  Js(s, t, e, n, "Transforms cannot be represented in JSON Schema");
}, Qy = (s, t, e, n) => {
  const o = e, i = s._zod.def, { minimum: r, maximum: a } = ds(s);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Me(i.element, t, {
    ...n,
    path: [...n.path, "items"]
  });
};
function lr(s) {
  const t = s._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? lr(t.out) : t.type === "catch" ? lr(t.innerType) : s._zod.optin;
}
const t0 = (s, t, e, n) => {
  const o = e, i = s._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && Js(s, t, o, n, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const c in r)
    an(o.properties, c, Me(r[c], t, {
      ...n,
      path: [...n.path, "properties", c]
    }));
  const l = [];
  for (const c of Object.keys(r)) {
    const h = i.shape[c];
    (t.io === "input" ? lr(h) === void 0 : h._zod.optout === void 0) && l.push(c);
  }
  l.length > 0 && (o.required = l), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = Me(i.catchall, t, {
    ...n,
    path: [...n.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, e0 = (s, t, e, n) => {
  const o = s._zod.def, i = o.inclusive === !1, r = o.options.map((a, l) => Me(a, t, {
    ...n,
    path: [...n.path, i ? "oneOf" : "anyOf", l]
  }));
  i ? e.oneOf = r : e.anyOf = r;
}, s0 = (s, t, e, n) => {
  const o = s._zod.def, i = Me(o.left, t, {
    ...n,
    path: [...n.path, "allOf", 0]
  }), r = Me(o.right, t, {
    ...n,
    path: [...n.path, "allOf", 1]
  }), a = (c) => "allOf" in c && Object.keys(c).length === 1, l = [
    ...a(i) ? i.allOf : [i],
    ...a(r) ? r.allOf : [r]
  ];
  e.allOf = l, t.intersections.push(l);
};
function Ua(s, t, e) {
  if (t.$ref) {
    if (e.has(t))
      return t;
    e.add(t);
    const p = s.get(t)?.def;
    if (!p)
      return t;
    const g = Ua(s, p, e);
    return g === p ? t : g;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const g = t[p];
    if (!Array.isArray(g))
      continue;
    const b = g.map((m) => Ua(s, m, e));
    b.some((m, y) => m !== g[y]) && (t = { ...t, [p]: b });
  }
  const n = Array.isArray(t.type) ? t.type : [t.type], o = !n.includes("string") && n.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: l, exclusiveMaximum: c, multipleOf: h, format: u, id: d, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (n.includes("number") ? ql : hv).source)), f;
}
const Xa = /* @__PURE__ */ new WeakMap();
function n0(s) {
  const t = /* @__PURE__ */ new Map();
  for (const n of s.seen.values())
    n.def && !t.has(n.schema) && t.set(n.schema, n);
  const e = /* @__PURE__ */ new Map();
  for (const n of Xa.get(s) ?? []) {
    const o = s.seen.get(n), i = (o?.def ?? o?.schema)?.propertyNames;
    if (!i || i === !0 || e.has(i))
      continue;
    const r = Ua(t, i, /* @__PURE__ */ new Set());
    r !== i && e.set(i, r);
  }
  if (e.size)
    for (const n of s.seen.values())
      for (const o of [n.schema, n.def]) {
        const i = o && e.get(o.propertyNames);
        i && (o.propertyNames = i);
      }
}
const o0 = (s, t, e, n) => {
  const o = e, i = s._zod.def;
  o.type = "object";
  const r = i.keyType, a = ds(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = Me(i.valueType, t, {
      ...n,
      path: [...n.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      an(o.patternProperties, Cf(u).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = Me(i.keyType, t, {
        ...n,
        path: [...n.path, "propertyNames"]
      });
      let h = Xa.get(t);
      h || (h = [], Xa.set(t, h), t.deferred.push(() => n0(t))), h.push(s);
    }
    o.additionalProperties = Me(i.valueType, t, {
      ...n,
      path: [...n.path, "additionalProperties"]
    });
  }
  const l = r._zod.values, c = t.io === "input" && lr(i.valueType) !== void 0;
  if (l && !i.partial && !c) {
    const h = [...l].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, i0 = (s, t, e, n) => {
  const o = s._zod.def, i = Me(o.innerType, t, n), r = t.seen.get(s);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, e.nullable = !0) : e.anyOf = [i, { type: "null" }];
}, r0 = (s, t, e, n) => {
  const o = s._zod.def;
  Me(o.innerType, t, n);
  const i = t.seen.get(s);
  i.ref = o.innerType;
}, tc = /* @__PURE__ */ Symbol();
function Af(s, t, e, n, o) {
  let i = !1;
  const r = JSON.stringify(s, (a, l) => typeof l != "bigint" ? l : (i = !0, null));
  return i ? (Js(t, e, n, o, "BigInt defaults cannot be represented in JSON Schema"), tc) : JSON.parse(r);
}
const a0 = (s, t, e, n) => {
  const o = s._zod.def;
  Me(o.innerType, t, n);
  const i = t.seen.get(s);
  i.ref = o.innerType;
  const r = Af(o.defaultValue, s, t, e, n);
  r !== tc && (e.default = r);
}, l0 = (s, t, e, n) => {
  const o = s._zod.def;
  Me(o.innerType, t, n);
  const i = t.seen.get(s);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = Af(o.defaultValue, s, t, e, n);
  r !== tc && (e._prefault = r);
}, c0 = (s, t, e, n) => {
  const o = s._zod.def;
  Me(o.innerType, t, n);
  const i = t.seen.get(s);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    Js(s, t, e, n, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  e.default = r;
}, h0 = (s, t, e, n) => {
  const o = s._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  Me(r, t, n);
  const a = t.seen.get(s);
  a.ref = r;
}, u0 = (s, t, e, n) => {
  const o = s._zod.def;
  Me(o.innerType, t, n);
  const i = t.seen.get(s);
  i.ref = o.innerType, e.readOnly = !0;
}, If = (s, t, e, n) => {
  const o = s._zod.def;
  Me(o.innerType, t, n);
  const i = t.seen.get(s);
  i.ref = o.innerType;
}, vh = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function ki(s, t, e) {
  Object.defineProperty(s, t, {
    configurable: !0,
    enumerable: !1,
    get() {
      const n = e(this);
      return Object.defineProperty(this, t, { value: n, configurable: !0, writable: !0 }), n;
    },
    set(n) {
      Object.defineProperty(this, t, { value: n, configurable: !0, writable: !0 });
    }
  });
}
const d0 = (s, t) => {
  kb.init(s, t), s.name = "ZodError";
  const e = Object.getPrototypeOf(s);
  vh.has(e) || (vh.add(e), ki(e, "format", (n) => (o) => Sb(n, o)), ki(e, "flatten", (n) => (o) => Mb(n, o)), ki(e, "addIssue", (n) => (o) => {
    n.issues.push(o), n.message = JSON.stringify(n.issues, Ga, 2);
  }), ki(e, "addIssues", (n) => (o) => {
    n.issues.push(...o), n.message = JSON.stringify(n.issues, Ga, 2);
  }), Object.defineProperty(e, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, ls = /* @__PURE__ */ G("ZodError", d0, void 0, {
  Parent: Error
}), f0 = /* @__PURE__ */ Vl(ls), p0 = /* @__PURE__ */ Ul(ls), g0 = /* @__PURE__ */ Xl(ls), m0 = /* @__PURE__ */ Yl(ls), b0 = /* @__PURE__ */ zb(ls), v0 = /* @__PURE__ */ Cb(ls), w0 = /* @__PURE__ */ Ab(ls), y0 = /* @__PURE__ */ Ib(ls), x0 = /* @__PURE__ */ Pb(ls), k0 = /* @__PURE__ */ Lb(ls), $0 = /* @__PURE__ */ jb(ls), M0 = /* @__PURE__ */ Nb(ls);
function S0() {
  ms.localeError || Ss(Gw());
}
function Zr() {
  ms.memoizer || Ss({ memoizer: Nw() });
}
const ue = /* @__PURE__ */ G("ZodType", (s, t) => (S0(), ce.init(s, t), s.def = t, s.type = t.type, s), {
  check(...s) {
    const t = this.def;
    return this.clone(es(t, {
      checks: [
        ...t.checks ?? [],
        ...s.map((e) => typeof e == "function" ? { _zod: { check: e, def: { check: "custom" }, onattach: [] } } : e)
      ]
    }), { parent: !0 });
  },
  with(...s) {
    return this.check(...s);
  },
  clone(s, t) {
    return ln(this, s, t);
  },
  brand() {
    return this;
  },
  register(s, t) {
    return s.add(this, t), this;
  },
  refine(s, t) {
    return this.check(yx(s, t));
  },
  superRefine(s, t) {
    return this.check(xx(s, t));
  },
  overwrite(s) {
    return this.check(/* @__PURE__ */ mo(s));
  },
  optional() {
    return kh(this);
  },
  exactOptional() {
    return ax(this);
  },
  nullable() {
    return $h(this);
  },
  nullish() {
    return kh($h(this));
  },
  nonoptional(s) {
    return fx(this, s);
  },
  array() {
    return yt(this);
  },
  or(s) {
    return di([this, s]);
  },
  and(s) {
    return nx(this, s);
  },
  transform(s) {
    return Mh(this, rx(s));
  },
  default(s) {
    return hx(this, s);
  },
  prefault(s) {
    return dx(this, s);
  },
  catch(s) {
    return gx(this, s);
  },
  pipe(s) {
    return Mh(this, s);
  },
  readonly() {
    return vx(this);
  },
  describe(s) {
    const t = this.clone();
    return Po.add(t, { description: s }), t;
  },
  meta(...s) {
    if (s.length === 0)
      return Po.get(this);
    const t = this.clone();
    return Po.add(t, s[0]), t;
  },
  isOptional() {
    return this.safeParse(void 0).success;
  },
  isNullable() {
    return this.safeParse(null).success;
  },
  apply(s, ...t) {
    return t.length === 0 ? s(this) : s(this, ...t);
  },
  // Overrides core's `~standard` to add `jsonSchema`. Must stay a prototype entry: redefining it per instance demotes instances to dictionary mode.
  get "~standard"() {
    return Qd(this, "~standard", {
      ...lf(this),
      jsonSchema: {
        input: ar(this, "input"),
        output: ar(this, "output")
      }
    });
  },
  set "~standard"(s) {
    Ks(this, "~standard", s);
  },
  parse: function s(t, e) {
    return f0(this, t, e, { callee: s });
  },
  parseAsync: async function s(t, e) {
    return await p0(this, t, e, { callee: s });
  },
  safeParse(s, t) {
    return g0(this, s, t);
  },
  async safeParseAsync(s, t) {
    return m0(this, s, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(s) {
    Ks(this, "spa", s);
  },
  validate(s, t) {
    return Tb(this, s, t);
  },
  validateAsync(s, t) {
    return Rb(this, s, t);
  },
  encode: function s(t, e) {
    return b0(this, t, e, { callee: s });
  },
  decode: function s(t, e) {
    return v0(this, t, e, { callee: s });
  },
  encodeAsync: async function s(t, e) {
    return await w0(this, t, e, { callee: s });
  },
  decodeAsync: async function s(t, e) {
    return await y0(this, t, e, { callee: s });
  },
  safeEncode(s, t) {
    return x0(this, s, t);
  },
  safeDecode(s, t) {
    return k0(this, s, t);
  },
  async safeEncodeAsync(s, t) {
    return $0(this, s, t);
  },
  async safeDecodeAsync(s, t) {
    return M0(this, s, t);
  },
  toJSONSchema(s) {
    return Wy(this, {})(s);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Po.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Pf = /* @__PURE__ */ G(
  "_ZodString",
  (s, t) => {
    Jl.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Fy(s, e, n);
  },
  /* @__PURE__ */ tf({
    format: (s) => ds(s).format ?? null,
    minLength: (s) => ds(s).minimum ?? null,
    maxLength: (s) => ds(s).maximum ?? null
  }, {
    regex(...s) {
      return this.check(/* @__PURE__ */ $y(...s));
    },
    includes(...s) {
      return this.check(/* @__PURE__ */ Oy(...s));
    },
    startsWith(...s) {
      return this.check(/* @__PURE__ */ Ey(...s));
    },
    endsWith(...s) {
      return this.check(/* @__PURE__ */ Ty(...s));
    },
    min(...s) {
      return this.check(/* @__PURE__ */ rr(...s));
    },
    max(...s) {
      return this.check(/* @__PURE__ */ xf(...s));
    },
    length(...s) {
      return this.check(/* @__PURE__ */ kf(...s));
    },
    nonempty(...s) {
      return this.check(/* @__PURE__ */ rr(1, ...s));
    },
    lowercase(s) {
      return this.check(/* @__PURE__ */ My(s));
    },
    uppercase(s) {
      return this.check(/* @__PURE__ */ Sy(s));
    },
    trim() {
      return this.check(/* @__PURE__ */ Ry());
    },
    normalize(...s) {
      return this.check(/* @__PURE__ */ _y(...s));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ zy());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Cy());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Ay());
    }
  })
), O0 = /* @__PURE__ */ G("ZodString", (s, t) => {
  Jl.init(s, t), Pf.init(s, t);
}, {
  email(s) {
    return this.check(/* @__PURE__ */ Bw(z0, s));
  },
  url(s) {
    return this.check(/* @__PURE__ */ Kw(A0, s));
  },
  jwt(s) {
    return this.check(/* @__PURE__ */ dy(X0, s));
  },
  emoji(s) {
    return this.check(/* @__PURE__ */ Jw(I0, s));
  },
  guid(s) {
    return this.check(/* @__PURE__ */ Vw(C0, s));
  },
  uuid(s) {
    return this.check(/* @__PURE__ */ Uw($i, s));
  },
  uuidv4(s) {
    return this.check(/* @__PURE__ */ Xw($i, s));
  },
  uuidv6(s) {
    return this.check(/* @__PURE__ */ Yw($i, s));
  },
  uuidv7(s) {
    return this.check(/* @__PURE__ */ qw($i, s));
  },
  nanoid(s) {
    return this.check(/* @__PURE__ */ Qw(P0, s));
  },
  cuid(s) {
    return this.check(/* @__PURE__ */ ty(L0, s));
  },
  cuid2(s) {
    return this.check(/* @__PURE__ */ ey(j0, s));
  },
  ulid(s) {
    return this.check(/* @__PURE__ */ sy(N0, s));
  },
  base64(s) {
    return this.check(/* @__PURE__ */ cy(B0, s));
  },
  base64url(s) {
    return this.check(/* @__PURE__ */ hy(V0, s));
  },
  xid(s) {
    return this.check(/* @__PURE__ */ ny(W0, s));
  },
  ksuid(s) {
    return this.check(/* @__PURE__ */ oy(D0, s));
  },
  ipv4(s) {
    return this.check(/* @__PURE__ */ iy(G0, s));
  },
  ipv6(s) {
    return this.check(/* @__PURE__ */ ry(Z0, s));
  },
  cidrv4(s) {
    return this.check(/* @__PURE__ */ ay(F0, s));
  },
  cidrv6(s) {
    return this.check(/* @__PURE__ */ ly(H0, s));
  },
  e164(s) {
    return this.check(/* @__PURE__ */ uy(U0, s));
  },
  datetime(s) {
    return this.check(/* @__PURE__ */ fy(E0, s));
  },
  date(s) {
    return this.check(/* @__PURE__ */ py(T0, s));
  },
  time(s) {
    return this.check(/* @__PURE__ */ gy(_0, s));
  },
  duration(s) {
    return this.check(/* @__PURE__ */ my(R0, s));
  }
});
function Jt(s) {
  return /* @__PURE__ */ Hw(O0, s);
}
const pe = /* @__PURE__ */ G("ZodStringFormat", (s, t) => {
  he.init(s, t), Pf.init(s, t);
}), E0 = /* @__PURE__ */ G("ZodISODateTime", (s, t) => {
  Vv.init(s, t), pe.init(s, t);
}), T0 = /* @__PURE__ */ G("ZodISODate", (s, t) => {
  Uv.init(s, t), pe.init(s, t);
}), _0 = /* @__PURE__ */ G("ZodISOTime", (s, t) => {
  Xv.init(s, t), pe.init(s, t);
}), R0 = /* @__PURE__ */ G("ZodISODuration", (s, t) => {
  Yv.init(s, t), pe.init(s, t);
}), z0 = /* @__PURE__ */ G("ZodEmail", (s, t) => {
  Cv.init(s, t), pe.init(s, t);
}), C0 = /* @__PURE__ */ G("ZodGUID", (s, t) => {
  Rv.init(s, t), pe.init(s, t);
}), $i = /* @__PURE__ */ G("ZodUUID", (s, t) => {
  zv.init(s, t), pe.init(s, t);
}), A0 = /* @__PURE__ */ G("ZodURL", (s, t) => {
  Nv.init(s, t), pe.init(s, t);
}), I0 = /* @__PURE__ */ G("ZodEmoji", (s, t) => {
  Wv.init(s, t), pe.init(s, t);
}), P0 = /* @__PURE__ */ G("ZodNanoID", (s, t) => {
  Dv.init(s, t), pe.init(s, t);
}), L0 = /* @__PURE__ */ G("ZodCUID", (s, t) => {
  Gv.init(s, t), pe.init(s, t);
}), j0 = /* @__PURE__ */ G("ZodCUID2", (s, t) => {
  Zv.init(s, t), pe.init(s, t);
}), N0 = /* @__PURE__ */ G("ZodULID", (s, t) => {
  Fv.init(s, t), pe.init(s, t);
}), W0 = /* @__PURE__ */ G("ZodXID", (s, t) => {
  Hv.init(s, t), pe.init(s, t);
}), D0 = /* @__PURE__ */ G("ZodKSUID", (s, t) => {
  Bv.init(s, t), pe.init(s, t);
}), G0 = /* @__PURE__ */ G("ZodIPv4", (s, t) => {
  qv.init(s, t), pe.init(s, t);
}), Z0 = /* @__PURE__ */ G("ZodIPv6", (s, t) => {
  Jv.init(s, t), pe.init(s, t);
}), F0 = /* @__PURE__ */ G("ZodCIDRv4", (s, t) => {
  Qv.init(s, t), pe.init(s, t);
}), H0 = /* @__PURE__ */ G("ZodCIDRv6", (s, t) => {
  ew.init(s, t), pe.init(s, t);
}), B0 = /* @__PURE__ */ G("ZodBase64", (s, t) => {
  sw.init(s, t), pe.init(s, t);
}), V0 = /* @__PURE__ */ G("ZodBase64URL", (s, t) => {
  ow.init(s, t), pe.init(s, t);
}), U0 = /* @__PURE__ */ G("ZodE164", (s, t) => {
  iw.init(s, t), pe.init(s, t);
}), X0 = /* @__PURE__ */ G("ZodJWT", (s, t) => {
  aw.init(s, t), pe.init(s, t);
}), Lf = /* @__PURE__ */ G(
  "ZodNumber",
  (s, t) => {
    pf.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Hy(s, e, n, o), s.isFinite = !0;
  },
  /* @__PURE__ */ tf({
    minValue: (s) => {
      const { minimum: t, exclusiveMinimum: e } = ds(s);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, e ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (s) => {
      const { maximum: t, exclusiveMaximum: e } = ds(s);
      return Math.min(t ?? Number.POSITIVE_INFINITY, e ?? Number.POSITIVE_INFINITY);
    },
    isInt: (s) => {
      const { isInt: t, multipleOf: e } = ds(s);
      return !!t || !!e?.some(Number.isSafeInteger);
    },
    format: (s) => ds(s).format ?? null
  }, {
    gt(s, t) {
      return this.check(/* @__PURE__ */ ch(s, t));
    },
    gte(s, t) {
      return this.check(/* @__PURE__ */ ia(s, t));
    },
    min(s, t) {
      return this.check(/* @__PURE__ */ ia(s, t));
    },
    lt(s, t) {
      return this.check(/* @__PURE__ */ lh(s, t));
    },
    lte(s, t) {
      return this.check(/* @__PURE__ */ oa(s, t));
    },
    max(s, t) {
      return this.check(/* @__PURE__ */ oa(s, t));
    },
    int(s) {
      return this.check(wh(s));
    },
    safe(s) {
      return this.check(wh(s));
    },
    positive(s) {
      return this.check(/* @__PURE__ */ ch(0, s));
    },
    nonnegative(s) {
      return this.check(/* @__PURE__ */ ia(0, s));
    },
    negative(s) {
      return this.check(/* @__PURE__ */ lh(0, s));
    },
    nonpositive(s) {
      return this.check(/* @__PURE__ */ oa(0, s));
    },
    multipleOf(s, t) {
      return this.check(/* @__PURE__ */ hh(s, t));
    },
    step(s, t) {
      return this.check(/* @__PURE__ */ hh(s, t));
    },
    finite() {
      return this;
    }
  })
);
function Cs(s) {
  return /* @__PURE__ */ by(Lf, s);
}
const Y0 = /* @__PURE__ */ G("ZodNumberFormat", (s, t) => {
  lw.init(s, t), Lf.init(s, t);
});
function wh(s) {
  return /* @__PURE__ */ vy(Y0, s);
}
const q0 = /* @__PURE__ */ G("ZodBoolean", (s, t) => {
  cw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => By(s, e, n);
});
function be(s) {
  return /* @__PURE__ */ wy(q0, s);
}
const K0 = /* @__PURE__ */ G("ZodNull", (s, t) => {
  hw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Vy(s, e, n);
});
function jf(s) {
  return /* @__PURE__ */ yy(K0, s);
}
const J0 = /* @__PURE__ */ G("ZodUnknown", (s, t) => {
  uw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Xy();
});
function lo() {
  return /* @__PURE__ */ xy(J0);
}
const Q0 = /* @__PURE__ */ G("ZodNever", (s, t) => {
  dw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Uy(s, e, n);
});
function Nf(s) {
  return /* @__PURE__ */ ky(Q0, s);
}
const tx = /* @__PURE__ */ G("ZodArray", (s, t) => {
  Zr(), gw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Qy(s, e, n, o), s.element = t.element;
}, {
  min(s, t) {
    return this.check(/* @__PURE__ */ rr(s, t));
  },
  nonempty(s) {
    return this.check(/* @__PURE__ */ rr(1, s));
  },
  max(s, t) {
    return this.check(/* @__PURE__ */ xf(s, t));
  },
  length(s, t) {
    return this.check(/* @__PURE__ */ kf(s, t));
  },
  unwrap() {
    return this.element;
  }
});
function yt(s, t) {
  return /* @__PURE__ */ Iy(tx, s, t);
}
const Wf = /* @__PURE__ */ G("ZodObject", (s, t) => {
  Zr(), vw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => t0(s, e, n, o), pb(s, "shape", (e) => e._zod.def.shape, !1);
}, {
  keyof() {
    return Ne(Object.keys(this._zod.def.shape));
  },
  catchall(s) {
    return this.clone(es(this._zod.def, { catchall: s }));
  },
  passthrough() {
    return this.clone(es(this._zod.def, { catchall: lo() }));
  },
  loose() {
    return this.clone(es(this._zod.def, { catchall: lo() }));
  },
  strict() {
    return this.clone(es(this._zod.def, { catchall: Nf() }));
  },
  strip() {
    return this.clone(es(this._zod.def, { catchall: void 0 }));
  },
  extend(s) {
    return nb(this, s);
  },
  safeExtend(s) {
    return ob(this, s);
  },
  merge(s) {
    return ib(this, s);
  },
  pick(s) {
    return eb(this, s);
  },
  omit(s) {
    return sb(this, s);
  },
  partial(...s) {
    return Hc(Df, this, s[0]);
  },
  exactPartial(...s) {
    return Hc(Gf, this, s[0], "exactPartial");
  },
  required(...s) {
    return rb(Zf, this, s[0]);
  }
});
function Nt(s, t) {
  return new Wf({
    type: "object",
    shape: s,
    catchall: Nf(),
    ...pt(t)
  });
}
function yh(s, t) {
  return new Wf({
    type: "object",
    shape: s,
    catchall: lo(),
    ...pt(t)
  });
}
const ex = /* @__PURE__ */ G("ZodUnion", (s, t) => {
  ww.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => e0(s, e, n, o), s.options = t.options;
});
function di(s, t) {
  return new ex({
    type: "union",
    options: s,
    ...pt(t)
  });
}
const sx = /* @__PURE__ */ G("ZodIntersection", (s, t) => {
  yw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => s0(s, e, n, o);
});
function nx(s, t) {
  return new sx({
    type: "intersection",
    left: s,
    right: t
  });
}
const xh = /* @__PURE__ */ G("ZodRecord", (s, t) => {
  Zr(), xw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => o0(s, e, n, o), s.keyType = t.keyType, s.valueType = t.valueType;
});
function Qs(s, t, e) {
  return !t || !t._zod ? new xh({
    type: "record",
    keyType: Jt(),
    valueType: s,
    ...pt(t)
  }) : new xh({
    type: "record",
    keyType: s,
    valueType: t,
    ...pt(e)
  });
}
const Ya = /* @__PURE__ */ G("ZodEnum", (s, t) => {
  kw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (n, o, i) => Yy(s, n, o), s.enum = t.entries, s.options = [...s._zod.values];
  const e = new Set(Object.keys(t.entries));
  s.extract = (n, o) => {
    const i = {};
    for (const r of n)
      if (e.has(r))
        i[r] = t.entries[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new Ya({
      ...t,
      checks: [],
      ...pt(o),
      entries: i
    });
  }, s.exclude = (n, o) => {
    const i = { ...t.entries };
    for (const r of n)
      if (e.has(r))
        delete i[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new Ya({
      ...t,
      checks: [],
      ...pt(o),
      entries: i
    });
  };
});
function Ne(s, t) {
  const e = Array.isArray(s) ? Object.fromEntries(s.map((n) => [n, n])) : s;
  return new Ya({
    type: "enum",
    entries: e,
    ...pt(t)
  });
}
const ox = /* @__PURE__ */ G("ZodLiteral", (s, t) => {
  $w.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => qy(s, e, n, o), s.values = new Set(t.values), Object.defineProperty(s, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function co(s, t) {
  return new ox({
    type: "literal",
    values: Array.isArray(s) ? s : [s],
    ...pt(t)
  });
}
const ix = /* @__PURE__ */ G("ZodTransform", (s, t) => {
  Zr(), Mw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Jy(s, e, n, o), s._zod.parse = (e, n) => {
    if (n.direction === "backward")
      throw new ef(s.constructor.name);
    e.addIssue = (i) => {
      if (typeof i == "string")
        e.issues.push(Xo(i, e.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = e.value), r.inst ?? (r.inst = s), e.issues.push(Xo(r));
      }
    };
    const o = t.transform(e.value, e);
    return o instanceof Promise ? o.then((i) => (e.value = i, e)) : (e.value = o, e);
  };
});
function rx(s) {
  return new ix({
    type: "transform",
    transform: s
  });
}
const Df = /* @__PURE__ */ G("ZodOptional", (s, t) => {
  bf.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => If(s, e, n, o), s.unwrap = () => s._zod.def.innerType;
});
function kh(s) {
  return new Df({
    type: "optional",
    innerType: s
  });
}
const Gf = /* @__PURE__ */ G("ZodExactOptional", (s, t) => {
  Sw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => If(s, e, n, o), s.unwrap = () => s._zod.def.innerType;
});
function ax(s) {
  return new Gf({
    type: "optional",
    innerType: s
  });
}
const lx = /* @__PURE__ */ G("ZodNullable", (s, t) => {
  Ow.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => i0(s, e, n, o), s.unwrap = () => s._zod.def.innerType;
});
function $h(s) {
  return new lx({
    type: "nullable",
    innerType: s
  });
}
const cx = /* @__PURE__ */ G("ZodDefault", (s, t) => {
  Ew.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => a0(s, e, n, o), s.unwrap = () => s._zod.def.innerType, s.removeDefault = s.unwrap;
});
function hx(s, t) {
  return new cx({
    type: "default",
    innerType: s,
    get defaultValue() {
      return typeof t == "function" ? t() : Yd(t);
    }
  });
}
const ux = /* @__PURE__ */ G("ZodPrefault", (s, t) => {
  Tw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => l0(s, e, n, o), s.unwrap = () => s._zod.def.innerType;
});
function dx(s, t) {
  return new ux({
    type: "prefault",
    innerType: s,
    get defaultValue() {
      return typeof t == "function" ? t() : Yd(t);
    }
  });
}
const Zf = /* @__PURE__ */ G("ZodNonOptional", (s, t) => {
  _w.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => r0(s, e, n, o), s.unwrap = () => s._zod.def.innerType;
});
function fx(s, t) {
  return new Zf({
    type: "nonoptional",
    innerType: s,
    ...pt(t)
  });
}
const px = /* @__PURE__ */ G("ZodCatch", (s, t) => {
  Rw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => c0(s, e, n, o), s.unwrap = () => s._zod.def.innerType, s.removeCatch = s.unwrap;
});
function gx(s, t) {
  return new px({
    type: "catch",
    innerType: s,
    catchValue: typeof t == "function" ? t : mb(t)
  });
}
const mx = /* @__PURE__ */ G("ZodPipe", (s, t) => {
  zw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => h0(s, e, n, o), s.in = t.in, s.out = t.out;
});
function Mh(s, t) {
  return new mx({
    type: "pipe",
    in: s,
    out: t
    // ...util.normalizeParams(params),
  });
}
const bx = /* @__PURE__ */ G("ZodReadonly", (s, t) => {
  Cw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => u0(s, e, n, o), s.unwrap = () => s._zod.def.innerType;
});
function vx(s) {
  return new bx({
    type: "readonly",
    innerType: s
  });
}
const wx = /* @__PURE__ */ G("ZodCustom", (s, t) => {
  Aw.init(s, t), ue.init(s, t), s._zod.processJSONSchema = (e, n, o) => Ky(s, e, n, o);
});
function yx(s, t = {}) {
  return /* @__PURE__ */ Py(wx, s, t);
}
function xx(s, t) {
  return /* @__PURE__ */ Ly(s, t);
}
const kx = /^[a-z][a-z0-9-]*$/, Ve = ["idle", "active", "busy", "ok", "error", "off"], ec = ["idle", "active", "error", "off"], He = ["added", "changed", "removed"], $x = ["added", "changed", "removed", "none"], Vt = Jt().regex(kx).describe("Lowercase letters, digits and hyphens, starting with a letter"), fe = Jt().min(1).describe("Id of an object in this scene"), is = (s) => Jt().min(1).max(s), sc = Nt({
  file: Jt().min(1).describe("Path relative to the repository root"),
  line: Cs().int().min(1).optional(),
  symbol: Jt().min(1).optional()
}), nc = Qs(Jt().min(et.dataKey.min).max(et.dataKey.max), di([Jt().max(et.valueText.hard), Cs(), be()])).meta({ maxProperties: et.dataEntries.hard }), Mx = Ne(He), oe = {
  note: is(et.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: yt(sc).max(et.refEntries.hard).optional(),
  data: nc.optional(),
  change: Mx.optional().describe("What the work did to this object")
}, re = is(et.label.hard), Pn = is(et.sublabel.hard), Sx = Nt({
  status: Ne(Ve).nullable().optional(),
  badge: is(et.badge.hard).nullable().optional(),
  label: re.nullable().optional(),
  sublabel: Pn.nullable().optional()
}), Ox = Nt({
  at: fe,
  text: is(et.calloutText.hard)
}), Ex = {
  say: is(et.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: is(et.part.hard).optional().describe("Starts a chapter with this title"),
  title: is(et.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: yt(fe).optional(),
  hide: yt(fe).optional(),
  set: Qs(fe, Sx).optional(),
  mark: Qs(fe, Ne($x)).optional(),
  camera: di([co("all"), yt(fe).min(1)]).optional(),
  focus: yt(fe).min(1).optional(),
  pulse: yt(fe).optional(),
  callout: yt(Ox).max(et.calloutsPerStep.hard).optional()
}, oc = is(et.sceneTitle.hard), Ff = is(et.summary.hard);
function cn(s, t, e) {
  const n = Nt({ ...Ex, ...e });
  return Nt({
    version: co(1).optional(),
    id: Vt.optional(),
    template: co(s),
    title: oc,
    summary: Ff.optional(),
    ...t,
    steps: yt(n).min(et.stepsHard.min).max(et.stepsHard.max)
  });
}
const Sh = Nt({
  version: co(1),
  title: oc,
  scenes: yt(lo()).min(et.scenesHard.min).max(et.scenesHard.max)
}), Oh = yh({
  version: co(1).optional(),
  id: Vt.optional(),
  template: Jt(),
  title: oc,
  summary: Ff.optional(),
  steps: yt(
    yh({
      say: is(et.say.hard).optional(),
      part: is(et.part.hard).optional(),
      title: is(et.stepTitle.hard).optional()
    })
  ).min(et.stepsHard.min).max(et.stepsHard.max)
});
function tn(s) {
  return /^[aeiou]/.test(s) ? `an ${s}` : `a ${s}`;
}
function Yo(s) {
  return `${s[0]?.toUpperCase() ?? ""}${s.slice(1)}`;
}
function S(s) {
  return JSON.stringify(s);
}
function Ct(s) {
  return s.map(S).join(", ");
}
function xn(s, t, e = `${t}s`) {
  return `${s} ${s === 1 ? t : e}`;
}
function Tx(s, t) {
  if (s === t) return 0;
  const e = s.length + 1, n = t.length + 1;
  let o = new Array(n), i = new Array(n);
  for (let r = 0; r < n; r++) o[r] = r;
  for (let r = 1; r < e; r++) {
    i[0] = r;
    for (let a = 1; a < n; a++) {
      const l = s[r - 1] === t[a - 1] ? 0 : 1;
      i[a] = Math.min((o[a] ?? 0) + 1, (i[a - 1] ?? 0) + 1, (o[a - 1] ?? 0) + l);
    }
    [o, i] = [i, o];
  }
  return o[n - 1] ?? 0;
}
function cr(s, t) {
  let e, n = 1 / 0;
  const o = s.toLowerCase();
  for (const r of t) {
    const a = Tx(o, r.toLowerCase());
    a < n && (n = a, e = r);
  }
  if (e === void 0) return;
  const i = Math.max(2, Math.ceil(s.length / 3));
  if (n <= i || e.toLowerCase().includes(o) || o.includes(e.toLowerCase())) return e;
}
function Se(s, t) {
  const e = cr(s, t);
  return e === void 0 ? void 0 : `Did you mean ${S(e)}?`;
}
function ra(s) {
  return s === null ? "null" : Array.isArray(s) ? "an array" : typeof s == "string" ? `the text ${S(s.length > 40 ? `${s.slice(0, 40)}…` : s)}` : typeof s == "number" ? `the number ${String(s)}` : typeof s == "boolean" ? `the value ${String(s)}` : typeof s == "object" ? "an object" : "nothing";
}
function en(s) {
  if (!Number.isFinite(s)) return String(s);
  const t = String(s), e = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!e) return t;
  const n = e[1] ?? "", o = `${e[2] ?? ""}${e[3] ?? ""}`, i = Number(e[4]) - (e[3]?.length ?? 0);
  if (i >= 0) return `${n}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${n}${o.slice(0, r)}.${o.slice(r)}` : `${n}0.${"0".repeat(-r)}${o}`;
}
function qo(s) {
  return typeof s != "object" || s === null ? void 0 : s._zod?.def;
}
function Lo(s) {
  let t = s;
  for (let e = 0; e < 20; e++) {
    const n = qo(t);
    if (!n) return t;
    if (n.type === "optional" || n.type === "nullable" || n.type === "default" || n.type === "readonly" || n.type === "catch")
      t = n.innerType;
    else if (n.type === "lazy" && n.getter)
      t = n.getter();
    else if (n.type === "pipe")
      t = n.in;
    else
      return t;
  }
  return t;
}
function Eh(s, t) {
  const e = qo(s);
  if (e?.type !== "union" || !e.options) return s;
  for (const n of e.options) {
    const o = Lo(n), i = qo(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return s;
}
function _x(s, t, e) {
  let n = Lo(s), o = e;
  for (const i of t) {
    n = Lo(Eh(n, o));
    const r = qo(n);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      n = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      n = r.element;
    else if (r.type === "record")
      n = r.valueType;
    else
      return;
    o = Hf(o, [i]), n = Lo(n);
  }
  return Lo(Eh(n, o));
}
function Rx(s, t, e) {
  const n = qo(_x(s, t, e));
  return n?.type === "object" && n.shape ? Object.keys(n.shape) : [];
}
function Hf(s, t) {
  let e = s;
  for (const n of t) {
    if (e === null || typeof e != "object") return;
    e = e[n];
  }
  return e;
}
function qa(s) {
  switch (s) {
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
      return s;
  }
}
function zx(s) {
  for (let t = s.length - 1; t >= 0; t--) {
    const e = s[t];
    if (typeof e == "string") return e;
  }
  return "value";
}
function Th(s) {
  const t = [];
  for (const n of s) {
    const o = n[0];
    o && (o.code === "invalid_type" ? t.push(qa(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const e = [...new Set(t)];
  return e.length > 0 ? e.join(", or ") : "a different value";
}
function Cx(s) {
  const t = s.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${S(t === "" ? "node-1" : t)}.`;
}
const Ax = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Fr(s, t, e, n, o = []) {
  for (const i of s) {
    const r = [...o, ...i.path];
    Ix(i, r, t, e, n);
  }
}
function Ix(s, t, e, n, o) {
  const i = Hf(n, t), r = zx(t);
  switch (s.code) {
    case "unrecognized_keys": {
      const a = Rx(e, t, n);
      for (const l of s.keys) {
        const h = Se(l, a) ?? (a.length > 0 ? `Allowed fields here: ${Ct(a)}.` : void 0);
        o.error([...t, l], `Unknown field ${S(l)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      i === void 0 ? o.error(t, `Missing required field ${S(r)}.`, `Add ${S(r)} as ${qa(s.expected)}.`) : o.error(t, `Expected ${qa(s.expected)}, got ${ra(i)}.`);
      return;
    }
    case "invalid_value": {
      const a = s.values.map((h) => JSON.stringify(h));
      if (i === void 0) {
        o.error(t, `Missing required field ${S(r)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const c = [typeof i == "string" ? Se(i, s.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${Yo(ra(i))} is not allowed for ${S(r)}.`, c);
      return;
    }
    case "too_small": {
      s.origin === "string" ? o.error(t, `${S(r)} must not be empty.`) : s.origin === "array" || s.origin === "set" ? o.error(t, `${S(r)} needs at least ${String(s.minimum)} ${Number(s.minimum) === 1 ? "entry" : "entries"}.`, Ax[r]) : o.error(t, `${S(r)} must be at least ${String(s.minimum)}.`);
      return;
    }
    case "too_big": {
      if (s.origin === "string") {
        const a = typeof i == "string" ? i.length : 0;
        o.error(t, `${S(r)} is ${String(a)} characters long; the limit is ${String(s.maximum)}.`, "Shorten the text.");
      } else if (s.origin === "array" || s.origin === "set") {
        const a = Array.isArray(i) ? i.length : 0;
        o.error(t, `${S(r)} has ${String(a)} entries; the limit is ${String(s.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(t, `${S(r)} must be at most ${String(s.maximum)}.`);
      return;
    }
    case "invalid_format": {
      s.format === "regex" && typeof i == "string" ? o.error(t, `${S(i)} is not a valid id.`, Cx(i)) : o.error(t, `${S(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = s.errors.find((l) => l.some((c) => c.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        Fr(a, e, n, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${S(r)}.`, `Use ${Th(s.errors)}.`) : o.error(t, `${Yo(ra(i))} is not allowed for ${S(r)}.`, `Use ${Th(s.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(t[t.length - 1]);
      t[t.length - 2] === "data" ? o.error(t, `The key ${S(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(t, a === "" ? "An empty key names no object." : `The key ${S(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(t, s.message);
  }
}
function Px(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s) && Object.prototype.hasOwnProperty.call(s, "scenes");
}
function _h(s) {
  return Object.prototype.hasOwnProperty.call(s, "scenes");
}
function Mi(s) {
  return [.../* @__PURE__ */ new Set([...s.drawn.keys(), ...s.named])];
}
function Bf(s, t, e, n) {
  if (typeof s != "object" || s === null || Array.isArray(s)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = s, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${Ct(Mi(n))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${Ct(Mi(n))}.`);
    return;
  }
  !e && o.version === void 0 && t.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const r = n.drawn.get(i);
  if (r) {
    const l = t.errors.length, c = r.validate(s, { sink: t, inDeck: e });
    return c && t.errors.length === l ? c : void 0;
  }
  if (n.named.includes(i)) {
    t.warn(
      ["template"],
      `The template ${S(i)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Ct([...n.drawn.keys()])}.`
    );
    const l = Oh.safeParse(s);
    if (!l.success) {
      Fr(l.error.issues, Oh, s, t);
      return;
    }
    return { ...l.data, version: 1 };
  }
  const a = Se(i, Mi(n));
  t.error(["template"], `Unknown template ${S(i)}.`, `${a ? `${a} ` : ""}Templates: ${Ct(Mi(n))}.`);
}
function Lx(s) {
  const { version: t, ...e } = s;
  return { version: 1, ...e };
}
function jx(s, t, e) {
  const n = Sh.safeParse(s);
  if (!n.success && (Fr(n.error.issues, Sh, s, t), !Array.isArray(s.scenes)))
    return;
  const o = Array.isArray(s.scenes) ? s.scenes : [];
  o.length > et.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(et.scenesRecommended)} reads best.`);
  const i = /* @__PURE__ */ new Map(), r = [];
  if (o.forEach((a, l) => {
    const c = t.child(["scenes", l]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const u = a.id;
      if (u === void 0)
        c.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof u == "string") {
        const d = i.get(u);
        d !== void 0 ? c.error(["id"], `The scene id ${S(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : i.set(u, l);
      }
    }
    const h = Bf(a, c, !0, e);
    h && r.push(Lx(h));
  }), !(t.failed || !n.success))
    return { version: 1, title: n.data.title, scenes: r };
}
function Nx(s, t) {
  const e = new Wl();
  let n;
  try {
    Px(s) ? n = jx(s, e, t) : n = Bf(s, e, !1, t);
  } catch (o) {
    e.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), n = void 0;
  }
  return !n || e.failed ? (e.errors.length === 0 && e.error([], "The input is not a valid scene or deck."), { ok: !1, issues: e.errors, warnings: e.warnings }) : { ok: !0, value: n, warnings: e.warnings };
}
class Wx {
  constructor(t, e) {
    this.value = t, this.isDeck = _h(t);
    const n = _h(t) ? t.scenes : [t];
    this.title = t.title;
    let o = 0;
    n.forEach((i, r) => {
      const a = e(i), l = { index: r, scene: i, engine: a, first: o };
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
    const e = this.flat[t];
    if (!e) throw new RangeError(`Step ${String(t)} is out of range.`);
    return e;
  }
  sceneOf(t) {
    if (t < 0) {
      const e = this.scenes[0];
      if (!e) throw new RangeError("The program has no scenes.");
      return e;
    }
    return this.at(t).scene;
  }
  seeds(t) {
    const e = this.at(t), n = e.scene.engine.seeds(e.step);
    return e.step === 0 && e.scene.index > 0 && n.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } }), n;
  }
  timeline(t, e, n = "full") {
    const o = { motion: n, kinds: this.at(t).scene.engine.kinds };
    return e && (o.retiming = e), Hd(this.seeds(t), o);
  }
  stepInfo(t, e) {
    const n = this.at(t), o = n.scene.scene.steps;
    let i = null;
    for (let l = n.step; l >= 0; l--) {
      const c = o[l]?.part;
      if (c !== void 0) {
        i = c;
        break;
      }
    }
    const r = o[n.step], a = this.timeline(t, e);
    return {
      index: t,
      sceneId: n.scene.scene.id ?? null,
      sceneTitle: n.scene.scene.title,
      step: n.step,
      part: i,
      chapterStart: r?.part !== void 0,
      title: r?.title ?? null,
      say: r?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function Dx(s, t) {
  const e = s.width > Ce.width, n = s.height > Ce.height;
  if (!e && !n) return;
  const o = Math.ceil(s.width), i = Math.ceil(s.height), r = [e ? `${String(o)} label sizes wide (the budget is ${String(Ce.width)})` : "", n ? `${String(i)} label sizes high (the budget is ${String(Ce.height)})` : ""].filter(Boolean).join(" and "), a = [e ? s.narrower : "", n ? s.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(Ce.text)} px in a picture of ${Ce.picture}.`, a);
}
function hn(s) {
  return {
    name: s.name,
    summary: s.summary,
    example: s.example,
    schema: s.schema,
    css: s.css ?? "",
    validate(t, e) {
      const n = s.schema.safeParse(t);
      if (!n.success) {
        Fr(n.error.issues, s.schema, t, e.sink);
        return;
      }
      const o = s.normalise(n.data), i = e.sink.errors.length;
      if (s.check(n.data, o, e), e.sink.errors.length > i) return;
      const r = s.size?.(o) ?? null;
      return r && Dx(r, e.sink), o;
    },
    engine(t) {
      return s.engine(t);
    }
  };
}
function _t(s, t, e, n, o) {
  typeof e == "string" && e.length > n.recommended && e.length <= n.hard && s.warn(t, `${o} is ${String(e.length)} characters long; up to ${String(n.recommended)} reads best.`, "Shorten it if you can.");
}
function ae(s, t, e) {
  if (_t(s, [...t, "label"], e.label, et.label, "The label"), _t(s, [...t, "sublabel"], e.sublabel, et.sublabel, "The sublabel"), _t(s, [...t, "note"], e.note, et.note, "The note"), e.ref && e.ref.length > et.refEntries.recommended && s.warn([...t, "ref"], `${String(e.ref.length)} code references; up to ${String(et.refEntries.recommended)} reads best.`, "Keep the most important ones."), e.data) {
    const n = Object.entries(e.data);
    n.length > et.dataEntries.hard ? s.error([...t, "data"], `"data" has ${String(n.length)} entries; the limit is ${String(et.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : n.length > et.dataEntries.recommended && s.warn([...t, "data"], `"data" has ${String(n.length)} entries; up to ${String(et.dataEntries.recommended)} reads best.`);
    for (const [o, i] of n) {
      const r = String(i);
      r.length > et.valueText.hard ? s.error([...t, "data", o], `The value of ${S(o)} is ${String(r.length)} characters long as text; the limit is ${String(et.valueText.hard)}.`, "Shorten the value.") : r.length > et.valueText.recommended && s.warn([...t, "data", o], `The value of ${S(o)} is ${String(r.length)} characters long; up to ${String(et.valueText.recommended)} reads best.`);
    }
  }
}
function Gx(s, t, e) {
  _t(s, [...t, "say"], e.say, et.say, '"say"'), _t(s, [...t, "part"], e.part, et.part, '"part"'), _t(s, [...t, "title"], e.title, et.stepTitle, "The title");
  for (const [o, i] of Object.entries(e.set ?? {}))
    _t(s, [...t, "set", o, "badge"], i.badge, et.badge, "The badge"), _t(s, [...t, "set", o, "label"], i.label, et.label, "The label"), _t(s, [...t, "set", o, "sublabel"], i.sublabel, et.sublabel, "The sublabel");
  const n = e.callout ?? [];
  n.length > et.calloutsPerStep.recommended && s.warn([...t, "callout"], `${String(n.length)} callouts in one step; up to ${String(et.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), n.forEach((o, i) => _t(s, [...t, "callout", i, "text"], o.text, et.calloutText, "The callout text"));
}
function un(s, t, e) {
  const n = e ? et.stepsInDeckRecommended : et.stepsRecommended;
  (t < n.min || t > n.max) && s.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(n.min)} to ${String(n.max)} read best${e ? " inside a deck" : ""}.`);
}
function Vf(s) {
  const t = [];
  let e = s[0], n = e;
  const o = () => {
    e === void 0 || n === void 0 || t.push(e === n ? `steps[${String(e)}]` : `steps[${String(e)}] to steps[${String(n)}]`);
  };
  for (let i = 1; i < s.length; i++) {
    const r = s[i];
    r === void 0 || n === void 0 || (r === n + 1 || (o(), e = r), n = r);
  }
  return o(), t.length <= 1 ? t[0] ?? "" : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1] ?? ""}`;
}
function ss(s, t, e, n, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  e > n.hard ? s.error(t, `${String(e)} ${o}; the limit is ${String(n.hard)}.`, i) : e > n.recommended && s.warn(t, `${String(e)} ${o}; up to ${String(n.recommended)} reads best.`);
}
function Uf(s, t) {
  return `${s}->${t}`;
}
function Zx(s, t, e, n = "edge", o = "edges") {
  const i = /* @__PURE__ */ new Map();
  e.forEach((r, a) => {
    const l = `${r.from}\0${r.to}`;
    i.set(l, [...i.get(l) ?? [], a]);
  });
  for (const r of i.values())
    if (!(r.length < 2))
      for (const a of r) {
        const l = e[a];
        !l || l.id !== void 0 || s.error(
          [...t, o, a, "id"],
          `Several ${n}s go from ${S(l.from)} to ${S(l.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${n}, for example ${S(`${l.from}-${l.to}-${String(r.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function Fx(s) {
  return {
    hidden: s.hidden,
    status: "idle",
    badge: null,
    label: s.label,
    sublabel: s.sublabel,
    mark: s.change
  };
}
function Hx(s) {
  const t = /* @__PURE__ */ new Map();
  for (const [e, n] of s) t.set(e, { ...n });
  return t;
}
function Bx(s, t, e) {
  for (const n of t ?? []) {
    const o = s.get(n);
    o && (o.hidden = !1);
  }
  for (const n of e ?? []) {
    const o = s.get(n);
    o && (o.hidden = !0);
  }
}
function Vx(s, t) {
  if (t)
    for (const [e, n] of Object.entries(t)) {
      const o = s.get(e);
      o && (o.mark = n === "none" ? null : n);
    }
}
function Rh(s, t) {
  const e = [], n = /* @__PURE__ */ new Set([s]), o = [...t.containers(s)];
  for (; o.length > 0; ) {
    const i = o.shift();
    n.has(i) || (n.add(i), e.push(i), o.push(...t.containers(i)));
  }
  return e;
}
function Xf(s, t, e) {
  const n = /* @__PURE__ */ new Map();
  if (s === null) {
    for (const l of t.ids()) n.set(l, "normal");
    return n;
  }
  const o = new Set(s), i = /* @__PURE__ */ new Set();
  for (const l of t.ids())
    (o.has(l) || Rh(l, t).some((c) => o.has(c))) && i.add(l);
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
    if (e.has(l))
      for (const c of Rh(l, t)) a.add(c);
  for (const l of t.ids()) n.set(l, r.has(l) || a.has(l) ? "focused" : "dimmed");
  return n;
}
const Ux = ["status", "badge", "label", "sublabel"];
class zh {
  constructor(t, e, n) {
    this.index = t, this.containersOf = e, this.dynamic = n;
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
      for (const e of this.index.objects.values())
        for (const n of this.containersOf(e.id)) this.partsOf.set(n, [...this.partsOf.get(n) ?? [], e.id]);
    }
    return this.partsOf.get(t) ?? [];
  }
}
function hr(s, t, e, n = (o) => s.containers(o)) {
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), r = (l) => {
    const c = o.get(l);
    if (c !== void 0) return c;
    const h = s.get(l), u = t.get(l);
    if (!h || !u || i.has(l)) return !1;
    i.add(l);
    let d = !u.hidden;
    d && e && (d = e(l));
    for (const f of n(l)) {
      if (!d) break;
      s.get(f) && (d = r(f));
    }
    return d && h.ends && (d = r(h.ends[0]) && r(h.ends[1])), i.delete(l), o.set(l, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const l of s.ids()) r(l) && a.add(l);
  return a;
}
function Yf(s, t, e) {
  const n = t.containers;
  if (!n) return new zh(s, (i) => s.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new zh(
    s,
    (i) => {
      let r = o.get(i);
      return r || (r = n(i, e) ?? s.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function Xx(s, t, e) {
  const n = e.region?.(s, t) ?? null;
  return n || (s === "all" ? { kind: "all" } : { kind: "ids", ids: [...s] });
}
function Ch(s) {
  return { status: s.status, badge: s.badge, label: s.label, sublabel: s.sublabel };
}
function Yx(s, t) {
  s.status = t.status, s.badge = t.badge, s.label = t.label, s.sublabel = t.sublabel;
}
function qx(s, t, e) {
  const n = s, o = (d, f, p, g, b, m, y) => {
    const $ = e.gate ? (z) => e.gate(z, g) : null, v = Yf(n, e, g), w = (z) => v.containers(z), k = hr(s, f, $, w), E = $ ? hr(s, f, null, w) : k, O = e.drawn, R = O ? new Set([...k].filter((z) => O(z, g, k))) : k, T = m?.focus ? [...m.focus] : null;
    return {
      index: d,
      objects: f,
      visible: k,
      placed: E,
      drawn: R,
      graph: v,
      set: p,
      camera: b,
      region: Xx(b, g, e),
      focus: T,
      emphasis: Xf(T, v, k),
      title: m?.title ?? null,
      pulse: [...new Set(m?.pulse ?? [])],
      callouts: (m?.callout ?? []).map((z) => ({ at: z.at, text: z.text })),
      lasting: g,
      moment: e.moment(m, { index: d, lasting: g, visible: k, drawn: R, objects: f, previous: y })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const d of s.objects.values()) i.set(d.id, Fx(d));
  let r = /* @__PURE__ */ new Map();
  for (const [d, f] of i) r.set(d, Ch(f));
  let a = /* @__PURE__ */ new Map(), l = e.initial(), c = "all", h = i;
  const u = [o(-1, i, a, l, c, null, null)];
  return t.forEach((d, f) => {
    h = Hx(h);
    for (const [g, b] of h) {
      const m = r.get(g);
      m && Yx(b, m);
    }
    const p = l;
    l = e.lasting(p, d, h, f), r = /* @__PURE__ */ new Map();
    for (const [g, b] of h) r.set(g, Ch(b));
    if (Bx(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([g, b]) => [g, { ...b }]));
      for (const [g, b] of Object.entries(d.set)) {
        if (!s.get(g)) continue;
        let y = a.get(g) ?? {};
        for (const $ of Ux) {
          const v = b[$];
          v !== void 0 && (v === null ? y = Object.fromEntries(Object.entries(y).filter(([w]) => w !== $)) : y[$] = v);
        }
        Object.keys(y).length > 0 ? a.set(g, y) : a.delete(g);
      }
    }
    for (const [g, b] of h) {
      const m = a.get(g);
      m && (m.status !== void 0 && (b.status = m.status), m.badge !== void 0 && (b.badge = m.badge), m.label !== void 0 && (b.label = m.label), m.sublabel !== void 0 && (b.sublabel = m.sublabel));
    }
    Vx(h, d.mark), d.camera !== void 0 ? c = d.camera === "all" ? "all" : [...d.camera] : e.resetsCamera?.(p, l) && (c = "all"), u.push(o(f, h, a, l, c, d, u[u.length - 1] ?? null));
  }), u;
}
function Si(s, t, e) {
  const n = 1 - e;
  return 3 * n * n * e * s + 3 * n * e * e * t + e * e * e;
}
function Kx(s, t, e) {
  const n = 1 - e;
  return 3 * n * n * s + 6 * n * e * (t - s) + 3 * e * e * (1 - t);
}
function Jx(s, t, e, n) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = Si(s, e, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const l = Kx(s, e, i);
      if (Math.abs(l) < 1e-6) break;
      i -= a / l;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(Si(s, e, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let l = 0; l < 40; l++) {
        const c = Si(s, e, i);
        if (Math.abs(c - o) < 1e-7) break;
        c < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return Si(t, n, i);
  };
}
const Ie = Jx(0.42, 0, 0.58, 1);
function Qx(s, t) {
  return s.length === t.length && s.every((e, n) => e === t[n]);
}
function qf(s, t, e) {
  if (!s.index.get(t) || e > 32) return { kind: "own", id: t };
  if (s.gate && s.gate(t, s.prev.lasting) !== s.gate(t, s.cur.lasting)) return { kind: "template" };
  const o = s.prev.graph.containers(t), i = s.cur.graph.containers(t);
  if (!Qx(o, i)) return { kind: "template" };
  for (const r of i)
    if (s.index.get(r) && s.prev.visible.has(r) !== s.cur.visible.has(r))
      return qf(s, r, e + 1);
  return { kind: "own", id: t };
}
function Hr(s, t, e = 0) {
  if (s.prev.visible.has(t) === s.cur.visible.has(t)) return { kind: "template" };
  const n = s.drawn;
  if (n && (!n(t, s.prev.lasting, s.prev.visible) || !n(t, s.cur.lasting, s.cur.visible))) return { kind: "template" };
  const o = s.index.get(t)?.ends;
  if (o && e < 8) {
    for (const i of o)
      if (s.prev.visible.has(i) !== s.cur.visible.has(i) && !(!s.prev.drawn.has(i) && !s.cur.drawn.has(i)) && Hr(s, i, e + 1).kind === "template")
        return { kind: "template" };
  }
  return qf(s, t, 0);
}
function tk(s, t) {
  const e = s?.indexOf(t) ?? -1;
  return e < 0 ? 1 / 0 : e;
}
function aa(s) {
  return [...new Set(s ?? [])];
}
function ek(s, t) {
  for (const [e, n] of t.emphasis)
    if (n === "dimmed" != (s.emphasis.get(e) === "dimmed")) return !0;
  return !1;
}
function sk(s, t) {
  const { index: e, prev: n, cur: o } = s, i = [], r = (c) => e.order(c), a = { at: "t0", duration: Ft.main }, l = { at: "t0", duration: Ft.short };
  for (const c of e.objects.values()) {
    if (n.drawn.has(c.id) === o.drawn.has(c.id)) continue;
    const h = Hr(s, c.id);
    if (h.kind !== "own" || h.id !== c.id) continue;
    const u = o.drawn.has(c.id), d = u ? "appear" : "disappear";
    i.push({ id: `${d}:${c.id}`, kind: d, targets: [c.id], stepOrder: tk(u ? t.show : t.hide, c.id), sceneOrder: c.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((c, h) => i.push({ id: `set:${c}`, kind: "set", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Object.keys(t.mark ?? {}).forEach((c, h) => i.push({ id: `mark:${c}`, kind: "mark", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), ek(n, o) && i.push({ id: "focus", kind: "focus", targets: aa(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), aa(t.pulse).forEach((c, h) => i.push({ id: `pulse:${c}`, kind: "pulse", targets: [c], stepOrder: h, sceneOrder: r(c), timing: l, waitFor: c })), (t.callout ?? []).forEach((c, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [c.at], stepOrder: h, sceneOrder: r(c.at), timing: l })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: l }), !Nm(n.region, o.region)) {
    const c = o.region, h = c.kind === "ids" ? aa(c.ids) : c.kind === "open" ? [c.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function Hi(s, t) {
  return s.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function nk(s, t, e) {
  if (t < s) return null;
  if (e === "reduced") return { phase: 1, opacity: St((t - s) / Ft.reduced), still: !0 };
  const n = t - s, o = n % Ft.loop / Ft.loop, i = n < Ft.loop ? St(n / Ft.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function ok(s) {
  const { index: t, prev: e, cur: n, timeline: o, motion: i } = s, r = Math.max(0, s.t), a = (u) => Qt(o.byId.get(u), r), l = gs(r, i), c = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of t.objects.values()) {
    const d = u.id, f = e.objects.get(d), p = n.objects.get(d);
    if (!f || !p) continue;
    const g = e.drawn.has(d), b = n.drawn.has(d);
    let m = b ? 1 : 0, y = null;
    if (g !== b) {
      y = b ? "appear" : "disappear";
      const E = Hr(s, d), O = E.kind === "template" ? s.carried(d, b) : a(`${b ? "appear" : "disappear"}:${E.id}`);
      m = b ? O : 1 - O;
    }
    const $ = (E, O) => {
      const R = o.byId.get(E === "mark" ? `mark:${d}` : `set:${d}`), T = E === "mark" || e.set.get(d)?.[E] !== n.set.get(d)?.[E];
      if (R && (T || !O)) return Qt(R, r);
      if (!O) return 1;
      const z = s.carries?.(d, E);
      return z ? Qt(o.byId.get(z), r) : R ? Qt(R, r) : 1;
    }, v = [];
    e.pulse.includes(d) && l > 0 && v.push({ phase: 0.35, opacity: l, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const E = nk(w.start, r, i);
      E && v.push(E);
    }
    const k = !g && b ? Hi(n, d) : Dt(Hi(e, d), Hi(n, d), c);
    h.set(d, {
      id: d,
      visible: m,
      entering: m > 0 && m < 1 ? y : null,
      dim: k,
      status: se(f.status, p.status, $("status", f.status !== p.status)),
      badge: se(f.badge, p.badge, $("badge", f.badge !== p.badge)),
      label: se(f.label, p.label, $("label", f.label !== p.label)),
      sublabel: se(f.sublabel, p.sublabel, $("sublabel", f.sublabel !== p.sublabel)),
      mark: se(f.mark, p.mark, $("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function ik(s, t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const o of s.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && n.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Hi(t, o.id),
      status: se(i.status, i.status, 1),
      badge: se(i.badge, i.badge, 1),
      label: se(i.label, i.label, 1),
      sublabel: se(i.sublabel, i.sublabel, 1),
      mark: se(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && e > 0 ? [{ phase: 0.35, opacity: e, still: !0 }] : []
    });
  }
  return n;
}
function rk(s, t, e, n, o) {
  const i = (d) => Qt(e.byId.get(d), n), r = gs(n, o), a = [];
  if (s.title !== null && r > 0 && a.push({ key: `title:${String(s.index)}`, step: s.index, text: s.title, opacity: r }), t.title !== null) {
    const d = i("title");
    d > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: d });
  }
  const l = [];
  r > 0 && s.callouts.forEach((d, f) => l.push({ key: `callout:${String(s.index)}:${String(f)}`, step: s.index, at: d.at, text: d.text, opacity: r })), t.callouts.forEach((d, f) => {
    const p = e.byId.get(`callout:${String(f)}`);
    p && n < p.start || l.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: Qt(p, n) });
  });
  const c = e.byId.get("camera"), h = Qt(c, n), u = o === "reduced" ? { from: s.region, to: t.region, p: 1, fade: c ? h : 1 } : { from: s.region, to: t.region, p: c ? Ie(h) : 1, fade: 1 };
  return { titles: a, callouts: l, camera: u, sceneFade: 1 };
}
function ak(s, t) {
  return {
    titles: s.title !== null && t > 0 ? [{ key: `title:${String(s.index)}`, step: s.index, text: s.title, opacity: t }] : [],
    callouts: t > 0 ? s.callouts.map((e, n) => ({ key: `callout:${String(s.index)}:${String(n)}`, step: s.index, at: e.at, text: e.text, opacity: t })) : [],
    camera: { from: s.region, to: s.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Ln(s, t) {
  return t === "reduced" ? 0 : Math.max(0, s) % Ft.loop / Ft.loop;
}
function lk(s) {
  const t = [];
  return s.patch.status && t.push(s.patch.status.length === Ve.length ? "status" : `status (${s.patch.status.join(", ")})`), s.patch.badge && t.push("badge"), s.patch.label && t.push("label"), s.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const ck = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class hk {
  constructor(t, e, n, o = {}) {
    this.index = t, this.states = e, this.sink = n, this.hooks = o;
  }
  index;
  states;
  sink;
  hooks;
  drawnSteps(t) {
    const e = [];
    for (const n of this.states) n.index >= 0 && n.drawn.has(t) && e.push(n.index);
    return e;
  }
  reason(t, e) {
    const n = this.index.get(t), o = e.objects.get(t);
    if (!n || !o) return "it does not exist";
    if (o.hidden) return "it is hidden";
    if (e.visible.has(t) && !e.drawn.has(t)) return this.hooks.drawnReason?.(t, e) ?? "it is not drawn at this step";
    const i = this.hooks.gateReason?.(t, e);
    if (i !== void 0) return i;
    for (const r of e.graph.containers(t)) {
      const a = this.index.get(r);
      if (a && !e.visible.has(r)) return `its ${a.type} ${S(r)} is ${e.objects.get(r)?.hidden ? "hidden" : "not visible"}`;
    }
    if (n.ends) {
      const r = n.ends.find((a) => !e.visible.has(a));
      if (r !== void 0) return `its end ${S(r)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(t) {
    const e = this.drawnSteps(t);
    if (e.length > 0) return `It is visible at ${Vf(e)}.`;
    const n = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return n ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Yo(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const e = ck.exec(t);
    if (!e) return;
    const [, n, o] = e;
    if (!this.index.get(n) || !this.index.get(o)) return;
    const i = this.index.linesAt(n).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === n && u[1] === o || u[0] === o && u[1] === n);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${S(n)} and ${S(o)}.`;
    const l = i.map((h) => {
      const u = this.index.ends(h);
      return `${S(h)} (from ${S(u?.[0] ?? "")} to ${S(u?.[1] ?? "")})`;
    }), c = a(i[0]);
    return `${i.length === 1 ? `The ${c}` : `The ${c}s`} between ${S(n)} and ${S(o)}: ${l.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, e, n, o) {
    const i = this.index.get(e);
    if (!i) {
      this.sink.error(t, `No object with id ${S(e)}.`, this.lineHint(e) ?? Se(e, o ?? this.index.ids()));
      return;
    }
    const r = this.hooks.nameable?.(e, n);
    if (r !== void 0) {
      const a = typeof r == "string" ? r : r.message, l = typeof r == "string" ? void 0 : r.hint;
      this.sink.error(t, a, l ?? `Remove ${S(e)} from ${S(n)}.`);
      return;
    }
    return i;
  }
  visible(t, e, n, o) {
    const i = this.exists(t, e, o);
    if (i) {
      if (!n.drawn.has(e)) {
        this.sink.error(t, `${S(e)} is not visible at this step, so ${o === "callout" ? "a callout" : S(o)} cannot name it: ${this.reason(e, n)}.`, this.visibilityHint(e));
        return;
      }
      return i;
    }
  }
  blockedBy(t, e) {
    for (const n of e.graph.containers(t.id)) {
      const o = this.index.get(n);
      if (o && !e.placed.has(n)) return `its ${o.type} ${S(n)} is hidden`;
    }
    for (const n of t.ends ?? [])
      if (this.index.get(n) && !e.placed.has(n)) return `its end ${S(n)} is hidden`;
  }
  checkCommon(t, e) {
    const n = this.states[t], o = this.states[t + 1];
    if (!n || !o) return;
    const i = ["steps", t];
    Gx(this.sink, i, e);
    const r = new Set(e.show ?? []), a = [...this.index.types.values()].filter((l) => l.hideable).map((l) => l.name);
    for (const l of ["show", "hide"])
      (e[l] ?? []).forEach((c, h) => {
        const u = [...i, l, h], d = this.exists(u, c, l);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${S(c)} is ${tn(d.type)}, which "${l}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (l === "show") {
          n.objects.get(c)?.hidden === !1 && this.sink.warn(u, `${S(c)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${S(c)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(c) && this.sink.error(u, `${S(c)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [l, c] of Object.entries(e.set ?? {})) {
      const h = [...i, "set", l], u = this.exists(h, l, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = Yo(tn(u.type));
      for (const g of ["status", "badge", "label", "sublabel"]) {
        if (c[g] === void 0) continue;
        (g === "status" ? d.patch.status !== null : d.patch[g]) || this.sink.error([...h, g], `${f} has no ${S(g)} to set.`, `${f} accepts: ${lk(d)}.`);
      }
      const p = c.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${S(p)}.`, `${f} accepts the statuses ${Ct(d.patch.status)}.`);
    }
    for (const l of Object.keys(e.mark ?? {})) this.exists([...i, "mark", l], l, "mark");
    Array.isArray(e.camera) && e.camera.forEach((l, c) => this.visible([...i, "camera", c], l, o, "camera")), (e.focus ?? []).forEach((l, c) => this.visible([...i, "focus", c], l, o, "focus")), (e.pulse ?? []).forEach((l, c) => this.visible([...i, "pulse", c], l, o, "pulse")), (e.callout ?? []).forEach((l, c) => this.visible([...i, "callout", c, "at"], l.at, o, "callout"));
  }
}
class We {
  constructor(t, e, n) {
    this.index = t, this.steps = e, this.hooks = n, this.states = qx(t, e, n), this.kinds = Gl(n.kinds ?? []);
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
    const e = this.states[t + 1];
    if (!e) throw new RangeError(`No step ${String(t)} in this scene.`);
    return e;
  }
  context(t) {
    const e = this.hooks.gate ? this.hooks.gate.bind(this.hooks) : null, n = this.hooks.drawn ? this.hooks.drawn.bind(this.hooks) : null;
    return { index: this.index, prev: this.state(t - 1), cur: this.state(t), gate: e, drawn: n };
  }
  seeds(t) {
    const e = this.steps[t];
    if (!e) throw new RangeError(`No step ${String(t)} in this scene.`);
    const n = this.context(t);
    return [...sk(n, e), ...this.hooks.seeds?.(n, e) ?? []];
  }
  objectFrames(t, e, n, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return ok({ ...r, timeline: n, t: e, motion: o, carried: i, carries: a ? (l, c) => a(l, c, r) : void 0 });
  }
  commonFrame(t, e, n, o) {
    return rk(this.state(t - 1), this.state(t), n, e, o);
  }
  settled(t, e, n, o = !0) {
    const i = o ? gs(e, n) : 0, r = this.state(t);
    return { objects: ik({ index: this.index }, r, i), common: ak(r, i) };
  }
  refs(t) {
    return new hk(this.index, this.states, t, this.hooks);
  }
}
class dn {
  objects = /* @__PURE__ */ new Map();
  duplicates = [];
  types;
  partsOf = /* @__PURE__ */ new Map();
  linesOf = /* @__PURE__ */ new Map();
  sealed = !1;
  constructor(t) {
    this.types = new Map(t.map((e) => [e.name, e]));
  }
  add(t) {
    if (this.sealed) throw new Error("The object index is sealed.");
    const e = this.objects.get(t.id);
    if (e) {
      this.duplicates.push({ id: t.id, path: t.path, first: e.path });
      return;
    }
    this.objects.set(t.id, t);
  }
  seal() {
    this.sealed = !0;
    for (const t of this.objects.values()) {
      const e = this.types.get(t.type);
      if (e && e.line !== (t.ends !== null)) throw new Error(`The object type "${e.name}" is ${e.line ? "a line, so" : "not a line, so"} "${t.id}" must ${e.line ? "have" : "not have"} ends.`);
      for (const n of t.containers) this.partsOf.set(n, [...this.partsOf.get(n) ?? [], t.id]);
      if (t.ends)
        for (const n of new Set(t.ends)) this.linesOf.set(n, [...this.linesOf.get(n) ?? [], t.id]);
    }
    return this;
  }
  get(t) {
    return this.objects.get(t);
  }
  typeOf(t) {
    const e = this.objects.get(t);
    return e ? this.types.get(e.type) : void 0;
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
const uk = [
  { name: "node", line: !1, hideable: !0, patch: { status: Ve, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: ec, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], dk = "";
function vn(s) {
  return s ?? dk;
}
class ic {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const e of this.index.objects.values()) {
      if (e.type !== "edge" || !e.ends) continue;
      const n = la(e.ends[0], e.ends[1]);
      this.edgesByPair.set(n, [...this.edgesByPair.get(n) ?? [], e.id]);
    }
  }
  scene;
  index = new dn(uk);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, e, n, o) {
    const i = { owner: e, direction: t.direction, depth: n, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(vn(e), i);
    const r = e === null ? [] : [e], a = { level: e, levelDepth: n, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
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
      }), i.nodes.includes(l.id) || i.nodes.push(l.id), l.inside && this.addLevel(l.inside, l.id, n + 1, [...h, "inside"]);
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
    return this.levels.get(vn(t));
  }
  ancestors(t) {
    const e = [];
    let n = this.index.get(t)?.level ?? null, o = 0;
    for (; n !== null && o++ < 16; )
      e.unshift(n), n = this.index.get(n)?.level ?? null;
    return e;
  }
  edgesJoining(t, e) {
    return [...this.edgesByPair.get(la(t, e)) ?? [], ...this.edgesByPair.get(la(e, t)) ?? []].sort((n, o) => this.index.order(n) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const e of this.index.objects.values()) e.type === "node" && t++;
    return t;
  }
}
function la(s, t) {
  return `${s}\0${t}`;
}
function Ae(s) {
  return s.openPath[s.openPath.length - 1] ?? null;
}
function Sn(s, t, e) {
  const n = Ae(e);
  if (n === null) return !1;
  const o = s.get(t);
  return o?.type === "edge" && o.level === (s.get(n)?.level ?? null) && o.ends !== null && (o.ends[0] === n || o.ends[1] === n);
}
function fk(s, t, e) {
  const n = Ae(e);
  return n === null || t === n || s.get(t)?.level === n ? !0 : Sn(s, t, e);
}
function Kf(s, t) {
  return t === null || !s.get(t) ? [] : [...s.ancestors(t), t];
}
function pk(s, t, e) {
  const n = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = s.edgesJoining(i, r).filter((h) => e.has(h)), c = a.find((h) => s.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    n.push({ from: i, to: r, edge: c, forward: c === null ? !0 : s.get(c)?.ends?.[0] === i });
  }
  return n;
}
function Ah(s, t) {
  const e = Kf(s, t);
  return { open: t, openPath: e, openNodes: new Set(e) };
}
function Jf(s) {
  return {
    initial: () => Ah(s, null),
    lasting: (t, e) => e.open === void 0 ? t : Ah(s, e.open),
    moment: (t, e) => ({
      packets: (t?.send ?? []).map((n, o) => ({
        index: o,
        path: [...n.path],
        hops: pk(s, n.path, e.drawn),
        label: n.label ?? null,
        tone: n.tone,
        withPrevious: n.with === "previous" && o > 0
      }))
    }),
    gate: (t, e) => {
      const n = s.get(t)?.level ?? null;
      return n === null || e.openNodes.has(n);
    },
    region: (t, e) => {
      const n = e.openPath[e.openPath.length - 1];
      return t === "all" && n !== void 0 ? { kind: "open", id: n } : null;
    },
    resetsCamera: (t, e) => t.open !== e.open,
    gateReason: (t, e) => {
      const n = s.get(t)?.level ?? null;
      if (n !== null && e.visible.has(n) && !e.lasting.openNodes.has(n)) return `it is inside ${S(n)}, which is not open`;
    },
    gateHint: (t) => {
      const e = s.ancestors(t), n = e[e.length - 1];
      return n === void 0 ? void 0 : `open ${S(n)} with "open"`;
    },
    drawn: (t, e) => fk(s, t, e),
    drawnReason: (t, e) => {
      const n = e.lasting.openPath[e.lasting.openPath.length - 1];
      return n === void 0 ? void 0 : `while ${S(n)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (t) => {
      const { prev: e, cur: n } = t, o = [];
      if (e.lasting.open !== n.lasting.open) {
        const i = e.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a)).reverse(), r = n.lasting.openPath.filter((a) => !e.lasting.openNodes.has(a));
        o.push({ id: "open", kind: "open", targets: [...i, ...r], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const i of n.moment.packets)
        o.push({
          id: `packet:${String(i.index)}`,
          kind: "packet",
          targets: [...new Set(i.path)],
          stepOrder: i.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: Ft.packetPerEdge * Math.max(1, i.path.length - 1), withPrevious: i.withPrevious, arrives: i.path[i.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Es(s) {
  return s === null ? "at the top level" : `inside ${S(s)}`;
}
function gk(s) {
  const t = [], e = (n, o, i, r) => {
    t.push({ level: n, owner: o, depth: i, path: r }), n.nodes.forEach((a, l) => {
      a.inside && e(a.inside, a.id, i + 1, [...r, "nodes", l, "inside"]);
    });
  };
  return e(s, null, 0, []), t;
}
function Qf(s, t, e) {
  Zx(e, t, s.edges ?? []), s.nodes.forEach((n, o) => {
    n.inside && Qf(n.inside, [...t, "nodes", o, "inside"], e);
  });
}
function mk(s, t, e) {
  for (const o of s.index.duplicates)
    e.error([...o.path, "id"], `The id ${S(o.id)} is already used at ${os(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of gk(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > et.insideDepth.hard ? e.error(o.path, `Inner flows nest at most ${String(et.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > et.insideDepth.recommended && e.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), ss(e, [...o.path, "nodes"], o.level.nodes.length, et.nodesPerLevel, "nodes on one level"), ss(e, [...o.path, "edges"], o.level.edges.length, et.edgesPerLevel, "edges on one level"), ss(e, [...o.path, "groups"], o.level.groups.length, et.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, l) => {
      const c = [...o.path, "nodes", l];
      if (ae(e, c, a), a.group !== void 0) {
        const h = s.get(a.group);
        !h || h.type !== "group" ? e.error([...c, "group"], `No group with id ${S(a.group)} ${Es(o.owner)}.`, Se(a.group, r) ?? (r.length > 0 ? `Groups here: ${Ct(r)}.` : `Add the group to "groups" ${Es(o.owner)}.`)) : h.level !== o.owner && e.error([...c, "group"], `The group ${S(a.group)} is ${Es(h.level)}, but this node is ${Es(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, l) => {
      const c = [...o.path, "edges", l];
      ae(e, c, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = s.get(u);
        d ? d.type !== "node" ? e.error([...c, h], `${S(u)} is ${tn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && e.error([...c, h], `The node ${S(u)} is ${Es(d.level)}, but this edge is ${Es(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : e.error([...c, h], `No node with id ${S(u)}.`, Se(u, i) ?? `Nodes ${Es(o.owner)}: ${Ct(i)}.`);
      }
      a.from === a.to && e.error([...c, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, l) => ae(e, [...o.path, "groups", l], a));
  }
  const n = s.nodeCount();
  ss(e, ["nodes"], n, et.nodesPerScene, "nodes in the scene, all levels together");
}
class bk {
  constructor(t, e) {
    this.model = t, this.refs = e;
  }
  model;
  refs;
  check(t) {
    const e = this.model.scene.steps[t], n = this.refs.states[t + 1];
    if (!e || !n) return;
    const o = ["steps", t];
    if (this.refs.checkCommon(t, e), e.open !== void 0 && e.open !== null) {
      const r = [...this.model.objects.values()].filter((l) => l.hasInside).map((l) => l.id), a = this.refs.exists([...o, "open"], e.open, "open", r);
      a && !this.model.get(e.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${S(e.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${Ct(r)}.` : 'Give the node an "inside" flow first.') : a && !n.visible.has(e.open) && this.refs.sink.error([...o, "open"], `${S(e.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(e.open, n)}.`, this.refs.visibilityHint(e.open));
    }
    const i = e.send ?? [];
    i.length > et.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(et.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, n));
  }
  checkPacket(t, e, n, o) {
    const i = this.refs.sink;
    _t(i, [...t, "label"], e.label, et.packetLabel, "The packet label"), n === 0 && e.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(e.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, l = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let c = !0;
    if (e.path.forEach((h, u) => {
      const d = [...t, "path", u], f = this.model.get(h);
      if (!f) {
        i.error(d, `No node with id ${S(h)}.`, Se(h, l)), c = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(d, `${S(h)} is ${tn(f.type)}, not a node.`, "A packet path lists nodes."), c = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(d, `${S(h)} is ${Es(f.level)}, but the packet starts ${Es(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), c = !1;
        return;
      }
      if (u > 0 && e.path[u - 1] === h) {
        i.error(d, `The path visits ${S(h)} twice in a row.`, "Remove the repeated id."), c = !1;
        return;
      }
      o.drawn.has(h) || (i.error(d, `${S(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), c = !1);
    }), !!c)
      for (let h = 0; h + 1 < e.path.length; h++) {
        const u = e.path[h] ?? "", d = e.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${S(u)} and ${S(d)} is not visible at this step.`, `Show ${S(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${S(u)} and ${S(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function vk(s, t, e) {
  const n = e.sink;
  Qf(s, [], n);
  const o = new ic(t);
  mk(o, t, n), _t(n, ["title"], t.title, et.sceneTitle, "The title"), _t(n, ["summary"], t.summary, et.summary, "The summary"), un(n, t.steps.length, e.inDeck);
  const i = new We(o.index, t.steps, Jf(o)), r = new bk(o, i.refs(n));
  return t.steps.forEach((a, l) => r.check(l)), { model: o, states: i.states };
}
function wk(s, t) {
  const e = 1 - t, n = e * e * e, o = 3 * e * e * t, i = 3 * e * t * t, r = t * t * t;
  return { x: n * s[0].x + o * s[1].x + i * s[2].x + r * s[3].x, y: n * s[0].y + o * s[1].y + i * s[2].y + r * s[3].y };
}
class jn {
  points;
  lengths;
  length;
  constructor(t) {
    this.points = t.length > 0 ? t : [{ x: 0, y: 0 }], this.lengths = [0];
    let e = 0;
    for (let n = 1; n < this.points.length; n++) {
      const o = this.points[n - 1], i = this.points[n];
      e += Math.hypot(i.x - o.x, i.y - o.y), this.lengths.push(e);
    }
    this.length = e;
  }
  at(t) {
    const e = Math.max(0, Math.min(1, t)) * this.length;
    let n = 0, o = this.lengths.length - 1;
    for (; n < o - 1; ) {
      const u = n + o >> 1;
      (this.lengths[u] ?? 0) <= e ? n = u : o = u;
    }
    const i = this.points[n], r = this.points[o] ?? i, a = this.lengths[n] ?? 0, c = (this.lengths[o] ?? a) - a, h = c > 0 ? (e - a) / c : 0;
    return { point: { x: i.x + (r.x - i.x) * h, y: i.y + (r.y - i.y) * h }, angle: Math.atan2(r.y - i.y, r.x - i.x) };
  }
}
function rc(s, t = 16) {
  const e = [];
  return s.forEach((n, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) e.push(wk(n, i / t));
  }), e;
}
function ie(s) {
  if (s.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, e = 1 / 0, n = -1 / 0, o = -1 / 0;
  for (const i of s)
    t = Math.min(t, i.x), e = Math.min(e, i.y), n = Math.max(n, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: e, width: n - t, height: o - e };
}
function gt(s, t) {
  return { x: s.x - t, y: s.y - t, width: s.width + 2 * t, height: s.height + 2 * t };
}
function yk(s, t) {
  let e = [s];
  for (const n of t) {
    const o = [];
    for (const i of e) {
      const r = Math.max(i.x, n.x), a = Math.max(i.y, n.y), l = Math.min(i.x + i.width, n.x + n.width), c = Math.min(i.y + i.height, n.y + n.height);
      if (l <= r || c <= a) {
        o.push(i);
        continue;
      }
      a > i.y && o.push({ x: i.x, y: i.y, width: i.width, height: a - i.y }), c < i.y + i.height && o.push({ x: i.x, y: c, width: i.width, height: i.y + i.height - c }), r > i.x && o.push({ x: i.x, y: a, width: r - i.x, height: c - a }), l < i.x + i.width && o.push({ x: l, y: a, width: i.x + i.width - l, height: c - a });
    }
    e = o;
  }
  return e;
}
function Wn(s, t) {
  const e = Math.min(s.x + s.width, t.x + t.width) - Math.max(s.x, t.x), n = Math.min(s.y + s.height, t.y + t.height) - Math.max(s.y, t.y);
  return e > 0 && n > 0 ? e * n : 0;
}
function Oi(s, t, e) {
  if (s === 0) return t >= 0;
  const n = t / s;
  if (s < 0) {
    if (n > e[1]) return !1;
    n > e[0] && (e[0] = n);
  } else {
    if (n < e[0]) return !1;
    n < e[1] && (e[1] = n);
  }
  return !0;
}
const Ds = [0, 1];
function yo(s, t, e, n, o) {
  const i = o.x + o.width, r = o.y + o.height;
  if (s < o.x && e < o.x || s > i && e > i || t < o.y && n < o.y || t > r && n > r) return !1;
  const a = e - s, l = n - t;
  return Ds[0] = 0, Ds[1] = 1, !Oi(-a, s - o.x, Ds) || !Oi(a, i - s, Ds) || !Oi(-l, t - o.y, Ds) || !Oi(l, r - t, Ds) ? !1 : Ds[1] - Ds[0] > 0.02;
}
const ns = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function Ih(s, t) {
  const e = Math.hypot(t.x - s.x, t.y - s.y);
  return e > 0 ? { x: (t.x - s.x) / e, y: (t.y - s.y) / e } : { x: 1, y: 0 };
}
function Yn(s, t) {
  const e = new jn([...s]), n = e.length;
  return t ? Ih(e.at(Math.max(0, n - ns.probe) / Math.max(1, n)).point, e.at(1).point) : Ih(e.at(0).point, e.at(Math.min(n, ns.probe) / Math.max(1, n)).point);
}
function Hs(s, t, e) {
  return Math.abs(s.x) * (t / 2) + Math.abs(s.y) * (e / 2);
}
function xk(s, t, e, n, o) {
  const i = Math.hypot(e.x - s.x, e.y - s.y), r = Math.max(ns.bend * i, o), a = { x: s.x + t.x * r, y: s.y + t.y * r }, l = { x: e.x - n.x * r, y: e.y - n.y * r }, c = [];
  for (let h = 1; h < ns.curve; h++) {
    const u = h / ns.curve, d = 1 - u, f = d * d * d, p = 3 * d * d * u, g = 3 * d * u * u, b = u * u * u;
    c.push({ x: f * s.x + p * a.x + g * l.x + b * e.x, y: f * s.y + p * a.y + g * l.y + b * e.y });
  }
  return c;
}
function Ph(s, t) {
  return t >= 2 * s ? s : Math.max(0, t - s);
}
function Ka(s, t) {
  const e = St((t + s.ein - s.a) / (2 * s.ein)), n = St((t + s.eout - s.b) / (2 * s.eout));
  return Math.max(0, e - n);
}
function kk(s) {
  const t = St(s);
  return t * t * (3 - 2 * t);
}
function $k(s, t) {
  return s.peak > 0 ? kk(Ka(s, t) / s.peak) : 0;
}
function Mk(s) {
  const { path: t, lines: e, width: n, height: o } = s;
  if (e.length === 0 || e.length !== t.length - 1) return null;
  const i = e[0], r = e[e.length - 1], a = i[0], l = Yn(i, !1), c = Hs(l, n, o), h = s.room(t[0] ?? "", a, { x: -l.x, y: -l.y }), u = r[r.length - 1], d = Yn(r, !0), f = Hs(d, n, o), p = s.room(t[t.length - 1] ?? "", u, d), g = Ph(c, h), b = Ph(f, p), m = Lh(s, g, b), y = Ie(ns.settle), $ = y * m.weighted / (1 - 2 * y), v = Math.max(0, Math.min($, h - c - g)), w = Math.max(0, Math.min($, p - f - b));
  return { ...v > 0 || w > 0 ? Lh(s, g + v, b + w) : m, fadeIn: c - g, fadeOut: f - b };
}
function Lh(s, t, e) {
  const { path: n, lines: o, width: i, height: r } = s, a = [];
  let l = 0;
  const c = (P) => {
    const W = a[a.length - 1];
    if (W) {
      const N = Math.hypot(P.x - W.x, P.y - W.y);
      if (N < 1e-6) return;
      l += N;
    }
    a.push(P);
  }, h = () => l, u = o[0], d = u[0], f = Yn(u, !1), p = Hs(f, i, r);
  c({ x: d.x - f.x * t, y: d.y - f.y * t });
  const g = [], b = [];
  o.forEach((P, W) => {
    const N = P[0], ot = P[P.length - 1];
    if (W > 0) {
      const U = g[W - 1], q = Yn(P, !1), rt = ns.turn * Math.max(Hs(U.d, i, r), Hs(q, i, r)), Q = U.d.x * q.x + U.d.y * q.y < -0.5;
      for (const lt of xk(U.p, U.d, N, q, Q ? rt : 0)) c(lt);
    }
    c(N), b.push({ p: N, d: Yn(P, !1), at: h() });
    for (const U of P) c(U);
    g.push({ p: ot, d: Yn(P, !0), at: h() });
  });
  const m = g[g.length - 1], y = Hs(m.d, i, r);
  c({ x: m.p.x + m.d.x * e, y: m.p.y + m.d.y * e });
  const $ = new jn(a), v = 0, w = $.length, k = [], E = b[0];
  k.push({ node: n[0] ?? "", a: -1e9, b: E.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let P = 1; P < n.length - 1; P++) {
    const W = g[P - 1], N = b[P];
    k.push({ node: n[P] ?? "", a: W.at, b: N.at, ein: Hs(W.d, i, r), eout: Hs(N.d, i, r), peak: 1, first: !1, last: !1 });
  }
  k.push({ node: n[n.length - 1] ?? "", a: m.at, b: ns.far, ein: y, eout: y, peak: 1, first: !1, last: !0 });
  for (const P of k) {
    let W = 0;
    const N = Math.max(v, P.a - P.ein), ot = Math.min(w, P.b + P.eout);
    for (let U = N; U <= ot; U += 1) W = Math.max(W, Ka(P, U));
    W = Math.max(W, Ka(P, ot)), P.peak = W;
  }
  const O = [];
  for (const P of k) {
    if (P.first || P.last) continue;
    const W = P.a + P.ein, N = P.b - P.eout;
    N > W && O.push({ from: W, to: N });
  }
  const R = [];
  let T = v, z = 0;
  for (const P of O)
    P.from > T && (R.push({ from: T, to: P.from, weight: 1, at: z }), z += P.from - T), R.push({ from: P.from, to: P.to, weight: ns.inside, at: z }), z += (P.to - P.from) * ns.inside, T = P.to;
  return w > T && (R.push({ from: T, to: w, weight: 1, at: z }), z += w - T), { line: $, start: v, end: w, spans: k, stretches: R, weighted: z, fadeIn: 0, fadeOut: 0 };
}
function Sk(s, t) {
  const e = St(t) * s.weighted;
  let n = s.stretches[0];
  for (const o of s.stretches) e >= o.at - 1e-9 && (n = o);
  return n ? Math.min(n.to, n.from + (e - n.at) / n.weight) : s.start;
}
function Ok(s, t, e, n) {
  const o = Sk(s, t), i = /* @__PURE__ */ new Map();
  for (const l of s.spans) {
    let c = $k(l, o);
    l.first && (c *= St(e)), l.last && n < 1 && (c = St(n)), c > (i.get(l.node) ?? 0) && i.set(l.node, c);
  }
  let r = 1;
  n < 1 ? r = 0 : (s.fadeIn > 0 && (r = Math.min(r, St((o - s.start) / s.fadeIn))), s.fadeOut > 0 && (r = Math.min(r, St((s.end - o) / s.fadeOut))));
  const a = s.line.length;
  return { point: s.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function jh(s, t, e) {
  return Sn(s, t, e) ? Ae(e) : null;
}
function ac(s, t, e, n, o) {
  const i = /* @__PURE__ */ new Map();
  if (Ae(t) === null && Ae(e) === null) return i;
  for (const r of s.objects.values()) {
    if (r.type !== "edge") continue;
    const a = jh(s, r.id, t), l = jh(s, r.id, e);
    if (a === null && l === null) continue;
    const c = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? c.line += d : c.stubs.set(u, (c.stubs.get(u) ?? 0) + d);
    };
    a === l ? h(l, 1) : (h(a, n), h(l, o)), i.set(r.id, c);
  }
  return i;
}
function tp(s, t, e, n, o, i) {
  const r = Math.max(0, n), a = t.state(e - 1), l = t.state(e), c = o.byId.get("open"), h = c ? Qt(c, r) : 1, u = t.objectFrames(e, r, o, i, (v, w) => i === "reduced" ? h : St(w ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const v of s.objects.values()) {
    if (!v.hasInside) continue;
    const w = a.lasting.openNodes.has(v.id), k = l.lasting.openNodes.has(v.id);
    let E = k ? 1 : 0;
    c && w !== k && (i === "reduced" ? E = k ? h : 1 - h : E = k ? Ie(St(2 * h)) : 1 - Ie(St(2 * h - 1))), d.set(v.id, E);
  }
  const f = c ? i === "reduced" ? 1 - h : 1 - St(2 * h) : 0, p = c ? i === "reduced" ? h : St(2 * h - 1) : 1, g = ac(s, a.lasting, l.lasting, f, p), b = /* @__PURE__ */ new Map(), m = [], y = [];
  for (const v of l.moment.packets) {
    const w = o.byId.get(`packet:${String(v.index)}`);
    if (!w) continue;
    const k = s.get(v.path[0] ?? "")?.level ?? null, E = { key: `packet:${String(v.index)}`, level: k, hops: v.hops, label: v.label, tone: v.tone };
    if (i === "reduced") {
      if (r < w.start) continue;
      const R = St((r - w.start) / Ft.reduced);
      m.push({ ...E, fraction: 1, opacity: R, still: !0, lead: 1, tail: 1 });
      for (const T of v.hops) T.edge !== null && b.set(T.edge, Math.max(b.get(T.edge) ?? 0, R));
      continue;
    }
    const O = Fm(o, w, r);
    O !== null && (O < w.duration ? m.push({ ...E, fraction: Ie(O / w.duration), opacity: 1, still: !1, lead: St(O / ns.lead), tail: 1 }) : O < w.duration + ns.tail && y.push({ ...E, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (O - w.duration) / ns.tail }));
  }
  let $ = i === "full" && (m.length > 0 || o.packetSpan !== null || l.pulse.length > 0);
  if (i === "full" && !$) {
    for (const [v, w] of l.objects)
      if (w.status === "busy" && l.drawn.has(v)) {
        $ = !0;
        break;
      }
  }
  return {
    common: t.commonFrame(e, r, o, i),
    loops: $,
    step: e,
    t: r,
    motion: i,
    objects: u,
    open: d,
    forms: g,
    highlight: b,
    packets: m,
    landings: y,
    busyPhase: Ln(r, i)
  };
}
function Ja(s, t, e, n, o, i) {
  const r = t.state(e), a = t.settled(e, n, o, i), l = /* @__PURE__ */ new Map();
  for (const c of s.objects.values()) c.hasInside && l.set(c.id, r.lasting.openNodes.has(c.id) ? 1 : 0);
  return { common: a.common, step: e, t: 0, motion: o, objects: a.objects, open: l, forms: ac(s, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function Ek(s, t, e, n) {
  if (n === e.lasting) return e;
  const o = t.gate, i = o ? (p) => o(p, n) : null, r = Yf(s, t, n), a = (p) => r.containers(p), l = hr(s, e.objects, i, a), c = i ? hr(s, e.objects, null, a) : l, h = t.drawn, u = h ? new Set([...l].filter((p) => h(p, n, l))) : l, f = t.region?.(e.camera, n) ?? null ?? (e.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...e.camera] });
  return { ...e, visible: l, placed: c, drawn: u, graph: r, region: f, emphasis: Xf(e.focus, r, l), lasting: n };
}
const Qa = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', ep = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', j = {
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
}, Tk = 0.31;
function Re(s) {
  return Tk * s;
}
function tl(s) {
  return `${s.italic ? "italic " : ""}${String(s.weight)} ${String(s.size)}px ${s.family === "mono" ? ep : Qa}`;
}
function lc(s) {
  return /[/._#:(){}<>=@[\]]/.test(s) || /^[a-z0-9_-]+$/.test(s);
}
const ur = "http://www.w3.org/2000/svg", Nh = /* @__PURE__ */ new WeakMap();
function M(s) {
  return (Math.round(s * 100) / 100).toString();
}
function C(s, t, e) {
  let n = Nh.get(s);
  n || (n = /* @__PURE__ */ new Map(), Nh.set(s, n));
  const o = e === null ? null : typeof e == "number" ? M(e) : e, i = n.get(t);
  if (o === null) {
    if (i === void 0) return;
    n.delete(t), s.removeAttribute(t);
    return;
  }
  i !== o && (n.set(t, o), s.setAttribute(t, o));
}
function I(s, t) {
  const e = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  C(s, "opacity", e === 1 ? null : e), C(s, "visibility", e === 0 ? "hidden" : null);
}
function fi(s, t) {
  s.textContent !== t && (s.textContent = t);
}
function x(s, t, e = {}, n) {
  const o = s.createElementNS(ur, t);
  for (const [i, r] of Object.entries(e)) C(o, i, r);
  return n && n.appendChild(o), o;
}
function ne(s, t, e = 1) {
  const n = `translate(${M(s)} ${M(t)})`;
  return Math.abs(e - 1) < 1e-6 ? n : `${n} scale(${(Math.round(e * 1e5) / 1e5).toString()})`;
}
function xe(s, t, e, n) {
  const o = { d: e };
  return n && (o.class = n), x(s, "path", o, t);
}
function sp(s, t) {
  const e = x(s, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      xe(s, e, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), x(s, "circle", { cx: 8, cy: 8, r: 2.1 }, e);
      break;
    case "function":
      xe(s, e, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), xe(s, e, "M4.6 6.6H10");
      break;
    case "worker":
      xe(s, e, "M13 8A5 5 0 1 1 11.4 4.4"), xe(s, e, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      xe(s, e, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      x(s, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, e), xe(s, e, "M1.8 5.8H14.2");
      break;
    case "database":
      xe(s, e, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), xe(s, e, "M6.2 3.2V12.8");
      break;
    case "cache":
      xe(s, e, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      x(s, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, e), xe(s, e, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      x(s, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, e), x(s, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, e), x(s, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, e);
      break;
    case "file":
      xe(s, e, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      x(s, "circle", { cx: 8, cy: 8, r: 6.2 }, e), xe(s, e, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      x(s, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, e);
      break;
  }
  return e;
}
function js(s, t) {
  const e = x(s, "g", { class: `rv-status rv-status-${t}` }), n = [];
  switch (t) {
    case "active":
      x(s, "circle", { r: 6, class: "rv-chip-accent" }, e);
      break;
    case "busy":
      x(s, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, e);
      for (let o = 0; o < 3; o++) n.push(x(s, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, e));
      break;
    case "ok":
      x(s, "circle", { r: 8, class: "rv-chip" }, e), xe(s, e, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      x(s, "circle", { r: 8, class: "rv-chip-strong" }, e), xe(s, e, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      x(s, "circle", { r: 8, class: "rv-chip" }, e), xe(s, e, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: e, dots: n };
}
function Be(s, t) {
  const e = x(s, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      x(s, "circle", { r: 7.5, class: "rv-chip-accent" }, e), xe(s, e, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      x(s, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, e), xe(s, e, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      x(s, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, e), xe(s, e, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return e;
}
function _k(s) {
  const t = x(s, "g", { class: "rv-open-sign" });
  x(s, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [e, n] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    x(s, "rect", { x: e, y: n, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function Rk(s) {
  const t = x(s, "g", { class: "rv-chevron" });
  return x(s, "circle", { r: 7.5, class: "rv-chip-accent" }, t), xe(s, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const zk = 0.72, _e = { height: 19, pad: 16, overhang: 8 };
function Kt(s, t) {
  return Math.ceil(t.width(s, j.badge)) + _e.pad;
}
function kt(s, t) {
  return (s.from === t ? 1 - s.p : 0) + (s.to === t ? s.p : 0);
}
function qt(s) {
  return 1 - (1 - zk) * s.dim;
}
function Ot(s, t, e, n, o) {
  const i = Math.min(o, e / 2, n / 2);
  return `M${M(s + i)} ${M(t)}H${M(s + e - i)}A${M(i)} ${M(i)} 0 0 1 ${M(s + e)} ${M(t + i)}V${M(t + n - i)}A${M(i)} ${M(i)} 0 0 1 ${M(s + e - i)} ${M(t + n)}H${M(s + i)}A${M(i)} ${M(i)} 0 0 1 ${M(s)} ${M(t + n - i)}V${M(t + i)}A${M(i)} ${M(i)} 0 0 1 ${M(s + i)} ${M(t)}Z`;
}
const Tt = {
  status: (s) => s === "busy" ? { w: 12, h: 7 } : s === "active" ? { w: 6, h: 6 } : { w: 8, h: 8 },
  mark: () => ({ w: 7.5, h: 7.5 }),
  open: { w: 8, h: 8 }
};
function np(s, t, e, n = 1) {
  const o = e.w * n, i = e.h * n;
  return { rect: { x: s - o, y: t - i, width: 2 * o, height: 2 * i }, radius: Math.min(o, i) };
}
function vt(s) {
  return s.from === s.to ? [[s.from, 0], [s.to, 1]] : [[s.from, 1 - s.p], [s.to, s.p]];
}
const xo = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class ye {
  constructor(t, e, n = "rv-ring") {
    this.doc = t, this.parent = e, this.cls = n;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, e) {
    for (; this.paths.length < t.length; ) this.paths.push(x(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((n, o) => {
      const i = t[o];
      if (!i) {
        I(n, 0);
        return;
      }
      const r = i.still ? xo.still : xo.start + xo.grow * i.phase, a = e(r);
      C(n, "d", a.d), C(n, "transform", a.transform ?? null), I(n, (i.still ? xo.alphaStill : xo.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class le {
  constructor(t, e, n, o) {
    this.doc = t, this.order = n, this.build = o, this.group = x(t, "g", {}, e);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
  shown = null;
  get(t) {
    let e = this.cache.get(t);
    if (!e) {
      const n = this.build(this.doc, t);
      if (!n) return null;
      e = n;
      const o = this.order.indexOf(t);
      let i = null, r = 1 / 0;
      for (const [a, l] of this.cache) {
        const c = this.order.indexOf(a);
        c > o && c < r && (i = l.element, r = c);
      }
      this.group.insertBefore(e.element, i), this.cache.set(t, e);
    }
    return e;
  }
  draw(t, e, n) {
    C(this.group, "transform", `${ne(e.x, e.y, e.scale)}${e.rotate ? ` rotate(${M(e.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || I(r.element, 0);
    this.shown = { x: e.x, y: e.y, scale: e.scale, keys: [...o.keys()] };
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (I(a.element, r), a.dots.forEach((l, c) => {
        const h = Math.sin(2 * Math.PI * (n - c * 0.16));
        C(l, "cy", n === 0 ? 0 : -1.6 * Math.max(0, h)), I(l, n === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
  cover(t, e = 0, n = 0, o = 1) {
    const i = this.shown;
    if (!i || o <= 0) return null;
    let r = 0, a = 0;
    for (const l of i.keys) {
      if (!this.get(l)) continue;
      const c = t(l);
      c && (r = Math.max(r, c.w), a = Math.max(a, c.h));
    }
    return r > 0 && a > 0 ? np(i.x + e, i.y + n, { w: r, h: a }, i.scale) : null;
  }
}
class rs {
  constructor(t, e, n) {
    this.env = n, this.group = x(t, "g", {}, e);
    for (let o = 0; o < 2; o++) {
      const i = x(t, "g", {}, this.group), r = x(t, "rect", { class: "rv-badge-box", height: _e.height, y: -19 / 2, rx: _e.height / 2 }, i), a = x(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: Re(j.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  shown = null;
  draw(t, e) {
    C(this.group, "transform", ne(e.x, e.y, e.scale));
    const n = [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ], o = [];
    this.shown = { place: e, spans: o }, n.forEach(([i, r], a) => {
      const l = this.pills[a];
      if (!l) return;
      if (i === null || r <= 0) {
        I(l.root, 0);
        return;
      }
      l.value !== i && (l.value = i, l.text.textContent = i, l.width = Kt(i, this.env.measure));
      const c = e.align === "end" ? _e.overhang - l.width : -8;
      C(l.box, "x", c), C(l.box, "width", l.width), C(l.text, "x", c + l.width / 2), I(l.root, r), o.push([c, c + l.width]);
    });
  }
  cover(t = 0, e = 0, n = 1) {
    const o = this.shown;
    if (!o || o.spans.length === 0 || n <= 0) return null;
    const { x: i, y: r, scale: a } = o.place, l = Math.min(...o.spans.map((u) => u[0])), c = Math.max(...o.spans.map((u) => u[1])), h = _e.height * a;
    return { rect: { x: i + t + l * a, y: r + e - h / 2, width: (c - l) * a, height: h }, radius: h / 2 };
  }
}
const Ck = new Set("iljtf.,;:'|!()[]{} "), Ak = new Set("mwMW@%");
function Ik(s) {
  return s === " " || Ck.has(s) ? 0.3 : Ak.has(s) ? 0.86 : s >= "A" && s <= "Z" ? 0.68 : s >= "0" && s <= "9" ? 0.6 : 0.56;
}
const Rn = {
  width(s, t) {
    if (t.family === "mono") return s.length * t.size * 0.62;
    let e = 0;
    for (const n of s) e += Ik(n);
    return e * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function Pk(s) {
  let t = null;
  if (s)
    try {
      t = s.createElement("canvas").getContext("2d");
    } catch {
      t = null;
    }
  if (!t && typeof OffscreenCanvas < "u")
    try {
      t = new OffscreenCanvas(8, 8).getContext("2d");
    } catch {
      t = null;
    }
  if (!t) return Rn;
  const e = t, n = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = tl(i), a = `${r}\0${o}`, l = n.get(a);
      if (l !== void 0) return l;
      e.font = r;
      const c = e.measureText(o).width;
      return n.set(a, c), c;
    }
  };
}
const el = /* @__PURE__ */ new WeakMap();
function Lk(s) {
  const t = s.fonts;
  typeof t?.addEventListener == "function" && t.addEventListener("loadingdone", () => el.set(s, /* @__PURE__ */ new WeakMap()));
}
function jk(s, t) {
  let e = el.get(s);
  e || (e = /* @__PURE__ */ new WeakMap(), el.set(s, e), Lk(s));
  let n = e.get(t);
  return n || (n = /* @__PURE__ */ new Map(), e.set(t, n)), n;
}
function Nk(s, t, e = /* @__PURE__ */ new Map()) {
  const n = s.createElementNS(ur, "svg");
  n.setAttribute("class", "rv-measure"), n.setAttribute("aria-hidden", "true"), n.setAttribute("style", "position: absolute; left: 0; top: 0; width: 0; height: 0; overflow: hidden; visibility: hidden; pointer-events: none");
  const o = /* @__PURE__ */ new Map(), i = (a, l) => {
    let c = o.get(a);
    for (c || (c = [], o.set(a, c)); c.length <= l; ) {
      const h = s.createElementNS(ur, "text");
      h.setAttribute("style", `font: ${a}`), n.appendChild(h), c.push(h);
    }
    return c[l];
  }, r = (a, l, c, h) => {
    const u = a.getComputedTextLength();
    return !(u > 0) && c.trim() !== "" ? t.width(c, h) : (e.set(l, u), u);
  };
  return {
    element: n,
    width(a, l) {
      const c = tl(l), h = `${c}\0${a}`, u = e.get(h);
      if (u !== void 0) return u;
      if (!n.isConnected) return t.width(a, l);
      const d = i(c, 0);
      return typeof d.getComputedTextLength != "function" ? t.width(a, l) : (d.textContent = a, r(d, h, a, l));
    },
    many(a) {
      const l = new Array(a.length), c = /* @__PURE__ */ new Map();
      if (a.forEach(([p, g], b) => {
        const m = tl(g), y = `${m}\0${p}`, $ = e.get(y);
        if ($ !== void 0) l[b] = $;
        else {
          const v = c.get(y);
          v ? v.indices.push(b) : c.set(y, { value: p, font: g, f: m, indices: [b] });
        }
      }), c.size === 0) return l;
      const h = c.values().next().value;
      if (!(n.isConnected && typeof i(h.f, 0).getComputedTextLength == "function")) {
        for (const { value: p, font: g, indices: b } of c.values()) for (const m of b) l[m] = t.width(p, g);
        return l;
      }
      const d = /* @__PURE__ */ new Map(), f = [...c].map(([p, g]) => {
        const b = d.get(g.f) ?? 0;
        d.set(g.f, b + 1);
        const m = i(g.f, b);
        return m.textContent = g.value, { key: p, entry: g, text: m };
      });
      for (const { key: p, entry: g, text: b } of f) {
        const m = r(b, p, g.value, g.font);
        for (const y of g.indices) l[y] = m;
      }
      return l;
    }
  };
}
function op(s, t, e) {
  return e.many ? e.many(s.map((n) => [n, t])) : s.map((n) => e.width(n, t));
}
const Wk = 1.5;
function we(s, t, e, n) {
  const o = s.split(/\s+/).filter((r) => r.length > 0);
  if (o.length === 0) return [""];
  const i = { words: o, font: t, maxWidth: e, start: 0, line: o[0], end: 1, candidates: [], lines: [] };
  for (; i.start < o.length; ) {
    if (i.end >= o.length) {
      i.lines.push(i.line);
      break;
    }
    i.candidates = ip(i), rp(i, op(i.candidates, t, n));
  }
  return i.lines;
}
function Os(s, t, e) {
  let n = 0;
  for (const o of op(s, t, e)) n = Math.max(n, o);
  return n;
}
function Ns(s, t) {
  if (!s.many) return;
  const e = [...t].filter(([n]) => n !== "");
  e.length > 0 && s.many(e);
}
function ip(s) {
  const t = [];
  let e = s.line;
  for (let n = s.end; n < s.words.length && (e = `${e} ${s.words[n]}`, t.push(e), !(Rn.width(e, s.font) > s.maxWidth * Wk)); n++)
    ;
  return t;
}
function rp(s, t) {
  let e = 0;
  for (; e < s.candidates.length && t[e] <= s.maxWidth; ) e++;
  return e > 0 && (s.line = s.candidates[e - 1]), s.end += e, e === s.candidates.length && s.end < s.words.length ? !1 : (s.lines.push(s.line), s.start = s.end, s.start < s.words.length && (s.line = s.words[s.start], s.end = s.start + 1), s.start >= s.words.length);
}
function cc(s, t) {
  if (!s.many) return;
  const e = [];
  for (const [i, r, a] of t) {
    const l = i.split(/\s+/).filter((c) => c.length > 0);
    l.length > 0 && e.push({ words: l, font: r, maxWidth: a, start: 0, line: l[0], end: 1, candidates: [], lines: [] });
  }
  const n = [];
  let o = e;
  for (; o.length > 0; ) {
    const i = [], r = [];
    for (const c of o) {
      for (; c.start < c.words.length && c.end >= c.words.length; )
        c.lines.push(c.line), c.start = c.end;
      if (c.start >= c.words.length) {
        n.push(c);
        continue;
      }
      c.candidates = ip(c);
      for (const h of c.candidates) i.push([h, c.font]);
      r.push(c);
    }
    if (i.length === 0) break;
    const a = s.many(i);
    let l = 0;
    o = [];
    for (const c of r) {
      const h = rp(c, a.slice(l, l + c.candidates.length));
      l += c.candidates.length, h ? n.push(c) : o.push(c);
    }
  }
  Ns(s, n.flatMap((i) => i.lines.map((r) => [r, i.font])));
}
class Ht {
  constructor(t, e, n, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = x(t, "g", {}, e), this.text = x(t, "text", { class: n }, this.group);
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
  set(t, e) {
    if (t !== this.current) {
      for (this.current = t, this.lines = t === null ? [] : we(t, this.font, e.width, this.measure), this.widths = this.lines.map((n) => this.measure.width(n, this.font)); this.spans.length < this.lines.length; ) this.spans.push(x(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((n, o) => fi(n, this.lines[o] ?? ""));
    }
    C(this.text, "text-anchor", e.anchor), this.spans.forEach((n, o) => {
      C(n, "x", e.x), C(n, "y", e.y + o * e.line + e.line / 2 + Re(this.font.size));
    }), this.layout = e;
  }
  layout = null;
  strike(t, e = "rv-strike") {
    const n = this.layout;
    if (n) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(x(this.doc, "line", { class: e }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          I(o, 0);
          return;
        }
        const a = n.anchor === "start" ? n.x : n.anchor === "middle" ? n.x - r / 2 : n.x - r, l = n.y + i * n.line + n.line / 2 + 0.5;
        C(o, "x1", a - 1), C(o, "x2", a + r + 1), C(o, "y1", l), C(o, "y2", l), I(o, t);
      });
    }
  }
  opacity(t) {
    I(this.group, t);
  }
  fill(t) {
    C(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const Gt = { length: 8, half: 4.6, back: 1 }, Ye = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function ap(s, t, e) {
  const n = (i) => ({ x: i.x + t, y: i.y + e }), o = (i) => i ? { ...i, x: i.x + t, y: i.y + e } : null;
  return {
    segments: s.segments.map((i) => i.map(n)),
    mid: n(s.mid),
    axis: s.axis,
    label: o(s.label),
    labelAside: o(s.labelAside),
    end: n(s.end),
    endDirection: s.endDirection,
    start: n(s.start)
  };
}
function Dk(s) {
  const t = s.segments.map((g) => [...g]), e = t[t.length - 1], n = s.endDirection;
  e && (e[3] = { x: e[3].x - n.x * Gt.length, y: e[3].y - n.y * Gt.length }, e[2] = { x: e[2].x - n.x * Gt.length * 0.5, y: e[2].y - n.y * Gt.length * 0.5 });
  let o = "";
  t.forEach((g, b) => {
    b === 0 && (o += `M${M(g[0].x)} ${M(g[0].y)}`), o += `C${M(g[1].x)} ${M(g[1].y)} ${M(g[2].x)} ${M(g[2].y)} ${M(g[3].x)} ${M(g[3].y)}`;
  });
  const i = s.end, r = { x: i.x - n.x * (Gt.length + Gt.back), y: i.y - n.y * (Gt.length + Gt.back) }, a = { x: -n.y, y: n.x }, l = `M${M(i.x)} ${M(i.y)}L${M(r.x + a.x * Gt.half)} ${M(r.y + a.y * Gt.half)}L${M(r.x - a.x * Gt.half)} ${M(r.y - a.y * Gt.half)}Z`, c = rc(s.segments, Ye.samples);
  let h = 0, u = 1 / 0;
  c.forEach((g, b) => {
    const m = Math.hypot(g.x - s.mid.x, g.y - s.mid.y);
    m < u && (u = m, h = b);
  });
  const d = c[Math.max(0, h - 1)] ?? s.mid, f = c[Math.min(c.length - 1, h + 1)] ?? s.mid, p = new jn(c);
  return { samples: c, line: o, arrow: l, mid: s.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class hc {
  constructor(t, e, n, o, i, r, a, l = "rv-edge") {
    this.doc = t, this.id = n, this.route = o, this.style = i, this.labelBox = r, this.geometry = Dk(o), this.root = x(t, "g", { class: l, "data-id": n }, e), this.highlight = x(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = x(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: x(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: x(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Ht(t, this.root, "rv-edge-label", j.edgeLabel, a.measure)), this.extra = x(t, "g", {}, this.root), this.mark = new le(t, this.root, He, (c, h) => ({ element: Be(c, h), dots: [] })), this.status = new le(t, this.root, ec, (c, h) => h === "active" ? { element: Rk(c), dots: [] } : h === "error" || h === "off" ? js(c, h) : null);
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
    const e = this.route;
    if (!e.label || !e.labelAside) return null;
    const n = typeof t == "number" ? t : t === void 0 || t === "idle" ? 0 : 1;
    return {
      x: Dt(e.label.x, e.labelAside.x, n),
      y: Dt(e.label.y, e.labelAside.y, n),
      width: e.label.width,
      height: e.label.height
    };
  }
  covers() {
    if (this.shown <= 0) return [];
    const t = [], e = this.status.cover((o) => o === "active" ? { w: 7.5, h: 7.5 } : o === "idle" ? null : Tt.status(o)), n = this.mark.cover(Tt.mark);
    return e && t.push(e), n && t.push(n), t;
  }
  draw(t, e, n = 1) {
    const o = t.visible * qt(t) * n;
    if (this.shown = o, I(this.root, o), o <= 0) return;
    I(this.highlight, e);
    const i = kt(t.status, "active");
    vt(t.mark).forEach(([d, f], p) => {
      const g = this.lines[p];
      g && (g.mark !== d && (g.mark = d, C(g.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), C(g.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), C(g.line, "style", i > 0 ? `stroke-width: ${M((this.style === "data" ? Ye.dataWidth : Ye.width) + Ye.activeExtra * i)}px` : null), I(g.line, f), I(g.arrow, f));
    });
    const r = kt(t.mark, "removed"), a = this.labelRect(1 - kt(t.status, "idle")), l = this.labelBox?.markRoom ?? 0;
    vt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      if (!g) return;
      if (!a) {
        g.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", m = this.labelBox?.textWidth ?? a.width, y = b ? a.x + l + (a.width - l - m) / 2 : a.x + l;
      g.set(d, { x: y, y: a.y, anchor: "start", width: m + 1, line: j.edgeLabel.line }), g.opacity(f), g.strike(r);
    });
    const c = a ? { x: a.x + Ye.markInset, y: a.y + j.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: c.x, y: c.y, scale: a ? Ye.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: Ye.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(x(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Ye.halo;
    this.rings.forEach((d, f) => {
      const p = t.pulses[f];
      if (!p) {
        I(d, 0);
        return;
      }
      C(d, "style", `stroke-width: ${M(p.still ? u.still : u.start + u.grow * p.phase)}px`), I(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ht = {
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
function Wh(s, t) {
  const e = /* @__PURE__ */ new Map();
  for (const f of s) e.set(f, []);
  for (const f of t) e.get(f.from)?.push(f);
  const n = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of s) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const g = p[p.length - 1], b = e.get(g.id) ?? [];
      if (g.next >= b.length) {
        o.set(g.id, 2), p.pop();
        continue;
      }
      const m = b[g.next++], y = o.get(m.to) ?? 0;
      y === 1 ? n.add(m.id) : y === 0 && (o.set(m.to, 1), p.push({ id: m.to, next: 0 }));
    }
  }
  const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const f of s)
    i.set(f, []), r.set(f, []);
  for (const f of t) {
    const [p, g] = n.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    i.get(p)?.push(g), r.get(g)?.push(p);
  }
  const a = new Map(s.map((f) => [f, r.get(f)?.length ?? 0])), l = s.filter((f) => a.get(f) === 0), c = [];
  for (; l.length > 0; ) {
    const f = l.shift();
    c.push(f);
    for (const p of i.get(f) ?? []) {
      const g = (a.get(p) ?? 0) - 1;
      a.set(p, g), g === 0 && l.push(p);
    }
  }
  const h = new Set(c);
  for (const f of s) h.has(f) || c.push(f);
  const u = /* @__PURE__ */ new Map();
  for (const f of c) {
    let p = 0;
    for (const g of r.get(f) ?? []) p = Math.max(p, (u.get(g) ?? 0) + 1);
    u.set(f, p);
  }
  for (let f = 0; f < Z.balancePasses; f++) {
    const p = f % 2 === 0 ? c.slice().reverse() : c;
    for (const g of p) {
      const b = r.get(g) ?? [], m = i.get(g) ?? [];
      if (b.length === 0 && m.length === 0) continue;
      const y = b.length > 0 ? Math.max(...b.map((k) => u.get(k) ?? 0)) + 1 : -1 / 0, $ = m.length > 0 ? Math.min(...m.map((k) => u.get(k) ?? 0)) - 1 : 1 / 0;
      if (y > $) continue;
      const v = [...b.map((k) => (u.get(k) ?? 0) + 1), ...m.map((k) => (u.get(k) ?? 0) - 1)].sort((k, E) => k - E), w = v[Math.floor((v.length - 1) / 2)] ?? 0;
      u.set(g, Math.min($, Math.max(y, w)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: n };
}
function lp(s, t = "units") {
  const e = s.nodes.map((O) => O.id), n = new Set(e), o = new Set(s.groups.map((O) => O.id)), i = /* @__PURE__ */ new Map();
  for (const O of s.nodes) i.set(O.id, t === "units" && O.group !== null && o.has(O.group) ? `g:${O.group}` : `n:${O.id}`);
  const r = s.edges.filter((O) => n.has(O.from) && n.has(O.to) && O.from !== O.to), a = [], l = /* @__PURE__ */ new Set();
  for (const O of s.nodes) {
    const R = i.get(O.id);
    l.has(R) || (l.add(R), a.push(R));
  }
  const c = [];
  for (const O of r) {
    const R = i.get(O.from), T = i.get(O.to);
    R !== T && c.push({ id: O.id, from: R, to: T });
  }
  const h = Wh(a, c), u = /* @__PURE__ */ new Set();
  for (const O of c)
    u.add(O.from), u.add(O.to);
  const d = a.filter((O) => !u.has(O));
  if (d.length > 1) {
    const O = Math.max(0, ...[...h.rank].filter(([T]) => u.has(T)).map(([, T]) => T)) + 1, R = u.size > 0 ? O : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((T, z) => h.rank.set(T, z % Math.max(1, R)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const O of a) {
    const R = s.nodes.filter((N) => i.get(N.id) === O).map((N) => N.id), T = new Set(R), z = r.filter((N) => T.has(N.from) && T.has(N.to)).map((N) => ({ id: N.id, from: N.from, to: N.to })), P = Wh(R, z);
    let W = 0;
    for (const N of R) {
      const ot = P.rank.get(N) ?? 0;
      p.set(N, ot), W = Math.max(W, ot);
    }
    f.set(O, W + 1);
  }
  const g = /* @__PURE__ */ new Map();
  for (const O of a) {
    const R = h.rank.get(O) ?? 0;
    g.set(R, Math.max(g.get(R) ?? 1, f.get(O) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), m = [];
  let y = 0;
  for (const O of [...g.keys()].sort((R, T) => R - T))
    b.set(O, y), y > 0 && m.push(y), y += g.get(O) ?? 1;
  const $ = /* @__PURE__ */ new Map();
  for (const O of e) {
    const R = i.get(O);
    $.set(O, (b.get(h.rank.get(R) ?? 0) ?? 0) + (p.get(O) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const O of r) ($.get(O.from) ?? 0) > ($.get(O.to) ?? 0) && v.add(O.id);
  const w = Math.max(0, y - 1);
  if (t === "units") return { rank: $, reversed: v, breaks: m, maxRank: w };
  const k = /* @__PURE__ */ new Map();
  for (const O of s.nodes) {
    if (O.group === null || !o.has(O.group)) continue;
    const R = $.get(O.id) ?? 0, T = k.get(O.group);
    k.set(O.group, T ? [Math.min(T[0], R), Math.max(T[1], R)] : [R, R]);
  }
  const E = [];
  for (let O = 1; O <= w; O++) [...k.values()].some(([R, T]) => R < O && O <= T) || E.push(O);
  return { rank: $, reversed: v, breaks: E, maxRank: w };
}
function kn(s, t) {
  const e = (n) => n.kind === "node" || n.kind === "title";
  return e(s) && e(t) ? Z.nodeGap : e(s) || e(t) ? (Z.nodeGap + Z.dummyGap) / 2 : Z.dummyGap;
}
function Gk(s) {
  const t = s.right, e = [], n = /* @__PURE__ */ new Map(), o = new Set(s.groups.map((_) => _.id));
  for (const { node: _, layer: D } of s.nodes) {
    const V = t ? _.height : _.width, F = { key: `n:${_.id}`, kind: "node", layer: D, c: V, m: t ? _.width : _.height, anchor: V / 2, group: _.group !== null && o.has(_.group) ? _.group : null, node: _, pos: 0, offset: 0 };
    e.push(F), n.set(F.key, F);
  }
  for (const _ of s.anchors) {
    const D = Math.max(Z.thin, Z.corridorShare * _.corridor), V = { key: _.key, kind: "anchor", layer: _.layer, c: D, m: 0, anchor: D / 2, group: null, pos: 0, offset: 0, ..._.pin ? { pin: _.pin } : {} };
    e.push(V), n.set(V.key, V);
  }
  const i = /* @__PURE__ */ new Map();
  for (const _ of e) {
    if (_.group === null) continue;
    const D = i.get(_.group);
    i.set(_.group, D ? { first: Math.min(D.first, _.layer), last: Math.max(D.last, _.layer) } : { first: _.layer, last: _.layer });
  }
  const r = Math.min(0, ...e.map((_) => _.layer));
  for (const _ of s.groups)
    i.has(_.id) || (e.push({ key: `h:${_.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: _.id, pos: 0, offset: 0 }), i.set(_.id, { first: r, last: r }));
  const a = [];
  for (const _ of s.edges) {
    const D = n.get(_.from), V = n.get(_.to);
    if (!D || !V || D.layer >= V.layer) continue;
    const F = _.edge, st = D.group, H = V.group, K = D.layer, mt = V.layer, wt = (K + mt) / 2;
    let te = K + 1;
    for (let Bt = K + 1; Bt < mt; Bt += 2) Math.abs(Bt - wt) < Math.abs(te - wt) && (te = Bt);
    const ge = [D];
    let Ze = null, bs = null;
    const Oe = Math.max(Z.lineHalf, Z.corridorShare * 0.5 * F.corridor);
    for (let Bt = K + 1; Bt < mt; Bt++) {
      let Pe = null;
      const pn = st !== null ? i.get(st) : void 0, Ws = H !== null ? i.get(H) : void 0;
      if (st !== null && st === H) Pe = st;
      else {
        const Ue = pn !== void 0 && Bt <= pn.last, vo = Ws !== void 0 && Bt >= Ws.first;
        Ue && vo ? Pe = Bt - K <= mt - Bt ? st : H : Ue ? Pe = st : vo && (Pe = H);
      }
      let vs;
      if (Bt === te && _.labelled && F.label) {
        const Ue = F.labelGap + F.statusRoom;
        vs = t ? { key: `l:${F.id}`, kind: "label", layer: Bt, c: F.label.height + Ue + Oe, m: F.label.width + 2 * Z.labelPadMain, anchor: F.label.height + Ue, group: Pe, pos: 0, offset: 0 } : { key: `l:${F.id}`, kind: "label", layer: Bt, c: Oe + Ue + F.label.width, m: F.label.height + 2 * Z.labelPadMain, anchor: Oe, group: Pe, pos: 0, offset: 0 }, Ze = vs;
      } else {
        const Ue = Math.max(Z.thin, Z.corridorShare * F.corridor);
        vs = { key: `d:${F.id}:${String(Bt)}`, kind: "dummy", layer: Bt, c: Ue, m: 0, anchor: Ue / 2, group: Pe, pos: 0, offset: 0 };
      }
      Bt === te && (bs = vs), e.push(vs), ge.push(vs);
    }
    ge.push(V), a.push({ id: F.id, edge: F, elements: ge, labelEl: Ze, midEl: bs ?? D });
  }
  const l = new Map(s.groups.map((_) => [_.id, _.labelWidth])), c = s.flip === !0 && !t, h = t || c ? 0 : Z.groupHeader, u = c ? Z.groupHeader : 0;
  if (!t)
    for (const [_, D] of i) {
      const V = c ? a.some((st) => st.elements.some((H, K) => K + 1 < st.elements.length && H.layer === D.last && H.group === _ && st.elements[K + 1].group !== _)) : a.some((st) => st.elements.some((H, K) => K > 0 && H.layer === D.first && H.group === _ && st.elements[K - 1].group !== _)), F = c ? D.last : D.first;
      V && e.push({ key: `t:${_}`, kind: "title", layer: F, c: l.get(_) ?? 0, m: 0, anchor: 0, group: _, pos: 0, offset: 0 });
    }
  const d = Math.min(...e.map((_) => _.layer)), f = Math.max(...e.map((_) => _.layer));
  for (const [_, D] of i)
    for (let V = D.first; V <= D.last; V++)
      e.some((F) => F.layer === V && F.group === _) || e.push({ key: `h:${_}:${String(V)}`, kind: "hold", layer: V, c: 0, m: 0, anchor: 0, group: _, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const _ of e) p[_.layer - d]?.push(_);
  const g = (_) => _ - d, b = /* @__PURE__ */ new Map(), m = /* @__PURE__ */ new Map(), y = /* @__PURE__ */ new Map(), $ = (_, D, V) => {
    let F = y.get(_);
    F || (F = /* @__PURE__ */ new Map(), y.set(_, F)), F.set(D, V);
  };
  for (const _ of a)
    for (let D = 0; D + 1 < _.elements.length; D++) {
      const V = _.elements[D], F = _.elements[D + 1];
      m.set(V, [...m.get(V) ?? [], F]), b.set(F, [...b.get(F) ?? [], V]);
      const st = V.kind !== "node" && F.kind !== "node" ? 8 : V.kind !== "node" || F.kind !== "node" ? 2 : 1;
      $(V, F, st), $(F, V, st);
    }
  const v = s.nodes.map(({ node: _ }) => n.get(`n:${_.id}`)).filter((_) => _ !== void 0);
  Bk(p, b, m, v, a);
  const w = /* @__PURE__ */ new Map();
  for (const [_, D] of i) w.set(_, { group: _, first: D.first, last: D.last, members: e.filter((V) => V.group === _), size: 0, top: 0 });
  Uk(p, a, w, g), Xk(a);
  for (const _ of w.values()) Yk(_, p, g, b, m, y, t, l.get(_.group) ?? 0);
  qk(p, w, b, m, y);
  const k = (_) => {
    if (_.group !== null) {
      const D = w.get(_.group);
      if (D) return D.top + _.offset;
    }
    return _.pos;
  };
  Kk(a, p, g, w, k);
  const E = Jk(a, k), O = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const D = _.elements[0], V = _.elements[_.elements.length - 1], F = [{ layer: D.layer, m: 0, c: E.get(`out:${_.id}`) ?? k(D) + D.anchor, el: D, side: "start" }];
    for (let st = 1; st + 1 < _.elements.length; st++) {
      const H = _.elements[st], K = k(H) + H.anchor;
      H.kind === "label" ? F.push({ layer: H.layer, m: 0, c: K, el: H, side: "start" }, { layer: H.layer, m: 0, c: K, el: H, side: "end" }) : F.push({ layer: H.layer, m: 0, c: K, el: H, side: "through" });
    }
    F.push({ layer: V.layer, m: 0, c: E.get(`in:${_.id}`) ?? k(V) + V.anchor, el: V, side: "end" });
    for (let st = 1; st < F.length; st++) {
      const H = F[st], K = F[st - 1];
      (H.el.kind === "dummy" && Math.abs(H.c - K.c) < Z.snap || Math.abs(H.c - K.c) < 0.5) && (H.c = K.c);
    }
    for (let st = F.length - 2; st > 0; st--) {
      const H = F[st], K = F[st + 1];
      H.el.kind === "dummy" && Math.abs(H.c - K.c) < Z.snap && (H.c = K.c);
    }
    for (let st = 1; st < F.length; st++) {
      const H = F[st], K = F[st - 1];
      H.el.kind === "node" && Math.abs(H.c - K.c) < 2 && (H.c = K.c);
    }
    O.set(_.id, F);
  }
  const R = [];
  for (const [_, D] of O)
    for (let V = 0; V + 1 < D.length; V++) {
      const F = D[V], st = D[V + 1];
      F.layer === st.layer || Math.abs(F.c - st.c) < 0.5 || R.push({ chain: _, index: V, layer: F.layer, a: F, b: st, lo: 0, hi: 0, lane: 0 });
    }
  const T = /* @__PURE__ */ new Map();
  for (const _ of R) T.set(_.layer, [...T.get(_.layer) ?? [], _]);
  const z = /* @__PURE__ */ new Map(), P = (_, D) => _.el.kind === "node" ? D === "start" ? Z.startClear : Z.endClear : _.el.kind === "label" ? Z.corner : 0;
  for (const [_, D] of T) {
    const V = Zk(D.map((st) => [Math.min(st.a.c, st.b.c) - Z.laneGap / 2, Math.max(st.a.c, st.b.c) + Z.laneGap / 2]));
    let F = Math.max(...D.map((st) => P(st.a, "start") + P(st.b, "end"))) + 2 * Z.corner + (V - 1) * Z.laneGap;
    for (const st of w.values())
      st.last === _ && (F += Z.groupPad + Z.bendClear + u), st.first === _ + 1 && (F += Z.groupPad + Z.bendClear + h);
    z.set(g(_ + 1), F);
  }
  const W = p.map((_) => Math.max(0, ..._.map((D) => D.m))), N = /* @__PURE__ */ new Map(), ot = /* @__PURE__ */ new Map();
  for (const _ of w.values())
    N.set(_.group, Z.groupPad + h), ot.set(_.group, Z.groupPad + u);
  const U = [...w.values()].map((_) => ({ ..._, first: g(_.first), last: g(_.last) })), q = [];
  for (const _ of a) {
    const D = _.elements[0], V = _.elements[_.elements.length - 1], F = _.edge.run ?? 0;
    F > 0 && D.kind === "node" && V.kind === "node" && q.push({ a: g(D.layer), b: g(V.layer), half: (D.m + V.m) / 2, run: F });
  }
  let rt = Zh(p, W, U, N, ot, t, z, q);
  if (t) {
    let _ = !1;
    for (const D of U) {
      const V = Gh(D, rt, W, ot) - Dh(D, rt, W, N), F = (l.get(D.group) ?? 0) + 2 * Z.groupPad;
      if (V < F) {
        const st = (F - V) / 2;
        N.set(D.group, (N.get(D.group) ?? 0) + st), ot.set(D.group, (ot.get(D.group) ?? 0) + st), _ = !0;
      }
    }
    _ && (rt = Zh(p, W, U, N, ot, t, z, q));
  }
  const Q = (_) => rt[g(_.layer)] ?? 0, lt = /* @__PURE__ */ new Map();
  for (const _ of v) lt.set(_.node?.id ?? _.key, { m: Q(_) - _.m / 2, c: k(_), mw: _.m, cw: _.c });
  const Y = /* @__PURE__ */ new Map();
  for (const _ of U) {
    const D = Dh(_, rt, W, N), V = Gh(_, rt, W, ot);
    let F = 1 / 0, st = -1 / 0;
    for (const wt of _.members) {
      if (wt.kind === "hold" || wt.kind === "title") continue;
      const te = rt[g(wt.layer)] ?? 0;
      F = Math.min(F, te - wt.m / 2), st = Math.max(st, te + wt.m / 2);
    }
    let H = F === 1 / 0 ? D : F - Z.groupPad - h, K = st === -1 / 0 ? V : st + Z.groupPad + u;
    const mt = t ? (l.get(_.group) ?? 0) + 2 * Z.groupPad : 0;
    if (K - H < mt) {
      const wt = (mt - (K - H)) / 2;
      H = Math.max(D, H - wt), K = Math.min(V, Math.max(K + wt, H + mt));
    }
    Y.set(_.group, { m: H, c: _.top, mw: K - H, cw: _.size });
  }
  for (const _ of O.values())
    for (const D of _) {
      const V = D.el, F = Q(V), st = V.node?.attach, H = D.c - k(V);
      V.kind === "node" ? D.m = D.side === "start" ? F + V.m / 2 - (st?.far(H, V.c) ?? 0) : F - V.m / 2 + (st?.near(H, V.c) ?? 0) : V.kind === "label" ? D.m = D.side === "start" ? F - V.m / 2 : F + V.m / 2 : D.m = F;
    }
  const J = /* @__PURE__ */ new Map();
  for (const _ of a) for (const D of _.elements) D.kind !== "node" && J.set(D, _.id);
  const xt = [...Y.values()];
  for (const _ of R) {
    const D = Math.min(_.a.c, _.b.c) - Z.bendClear, V = Math.max(_.a.c, _.b.c) + Z.bendClear, F = (K, mt) => mt > D && K < V;
    let st = _.a.m, H = _.b.m;
    _.a.el.kind === "node" ? st = Q(_.a.el) + _.a.el.m / 2 + Z.startClear : _.a.el.kind === "label" && (st = _.a.m + Z.corner), _.b.el.kind === "node" ? H = Q(_.b.el) - _.b.el.m / 2 - Z.endClear : _.b.el.kind === "label" && (H = _.b.m - Z.corner);
    for (const K of p[g(_.a.layer)] ?? [])
      K === _.a.el || K.kind !== "node" && K.kind !== "label" || J.get(K) === _.chain || F(k(K), k(K) + K.c) && (st = Math.max(st, Q(K) + K.m / 2 + Z.bendClear));
    for (const K of p[g(_.b.layer)] ?? [])
      K === _.b.el || K.kind !== "node" && K.kind !== "label" || J.get(K) === _.chain || F(k(K), k(K) + K.c) && (H = Math.min(H, Q(K) - K.m / 2 - Z.bendClear));
    for (const K of xt) {
      if (!F(K.c, K.c + K.cw)) continue;
      const mt = K.m, wt = K.m + K.mw;
      mt > _.a.m && mt < _.b.m && (H = Math.min(H, mt - Z.bendClear)), wt > _.a.m && wt < _.b.m && (st = Math.max(st, wt + Z.bendClear));
    }
    if (H - st < 2) {
      const K = (rt[g(_.a.layer)] ?? 0) + (W[g(_.a.layer)] ?? 0) / 2, mt = (rt[g(_.b.layer)] ?? 0) - (W[g(_.b.layer)] ?? 0) / 2, wt = Math.min(_.b.m - 1, Math.max(_.a.m + 1, (K + mt) / 2));
      st = wt - 1, H = wt + 1;
    }
    _.lo = st, _.hi = H;
  }
  for (const _ of T.values()) Fk(_);
  const it = /* @__PURE__ */ new Map();
  for (const _ of a) {
    const D = O.get(_.id) ?? [], V = /* @__PURE__ */ new Map();
    for (const Oe of R) Oe.chain === _.id && V.set(Oe.index, Oe.lane);
    const F = [];
    D.forEach((Oe, Bt) => {
      F.push({ m: Oe.m, c: Oe.c });
      const Pe = V.get(Bt), pn = D[Bt + 1];
      Pe !== void 0 && pn && F.push({ m: Pe, c: Oe.c }, { m: Pe, c: pn.c });
    });
    const st = Vi(Bi(F));
    let H = null, K = null;
    const mt = _.edge.label;
    if (mt && _.labelEl) {
      const Oe = Q(_.labelEl), Bt = k(_.labelEl) + _.labelEl.anchor;
      t ? (H = { m: Oe - mt.width / 2, c: Bt - _.edge.labelGap - mt.height, mw: mt.width, cw: mt.height }, K = { ...H, c: H.c - _.edge.statusRoom }) : (H = { m: Oe - mt.height / 2, c: Bt + _.edge.labelGap, mw: mt.height, cw: mt.width }, K = { ...H, c: H.c + _.edge.statusRoom });
    }
    const wt = D[0], te = D[D.length - 1], ge = _.midEl, Ze = D.find((Oe) => Oe.el === ge), bs = ge === _.elements[0] || !Ze ? { m: wt.m, c: wt.c } : { m: Q(ge), c: Ze.c };
    it.set(_.id, { cubics: st, first: { m: wt.m, c: wt.c }, last: { m: te.m, c: te.c }, label: H, labelAside: K, mid: bs });
  }
  let ct = 1 / 0, A = -1 / 0, tt = 1 / 0, ft = -1 / 0;
  const ut = (_) => {
    ct = Math.min(ct, _.m), A = Math.max(A, _.m + _.mw), tt = Math.min(tt, _.c), ft = Math.max(ft, _.c + _.cw);
  };
  for (const _ of lt.values()) ut(_);
  for (const _ of Y.values()) ut(_);
  for (const _ of it.values()) {
    for (const D of _.cubics) for (const V of D) ut({ m: V.m, c: V.c, mw: 0, cw: 0 });
    _.label && ut(_.label), _.labelAside && ut(_.labelAside);
  }
  for (const _ of p) for (const D of _) D.kind === "anchor" && ut({ m: Q(D), c: k(D), mw: 0, cw: D.c });
  return ct === 1 / 0 && (ct = 0, A = 0, tt = 0, ft = 0), { nodes: lt, groups: Y, chains: it, extent: { m0: ct, m1: A, c0: tt, c1: ft } };
}
function Zk(s) {
  const t = [];
  for (const [o, i] of s) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let e = 0, n = 0;
  for (const [, o] of t)
    e += o, n = Math.max(n, e);
  return Math.max(1, n);
}
function Fk(s) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], e = s.slice().sort((i, r) => t(i)[0] - t(r)[0]), n = [];
  let o = -1 / 0;
  for (const i of e) {
    const [r, a] = t(i), l = n[n.length - 1];
    l && r < o + Z.laneGap ? (l.push(i), o = Math.max(o, a)) : (n.push([i]), o = a);
  }
  for (const i of n) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), l = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), c = [...a, ...l], h = Math.max(...c.map((f) => f.lo)), u = Math.min(...c.map((f) => f.hi)), d = c.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(Z.laneGap * 1.5, f / (d - 1)) : 0, g = (h + u) / 2;
      c.forEach((b, m) => {
        b.lane = d === 1 ? (b.lo + b.hi) / 2 : g + (m - (d - 1) / 2) * p;
      });
    } else
      for (const f of c) f.lane = (f.lo + f.hi) / 2;
  }
}
function Bi(s) {
  const t = [];
  for (const e of s) {
    const n = t[t.length - 1];
    n && Math.abs(n.m - e.m) < 0.01 && Math.abs(n.c - e.c) < 0.01 || t.push(e);
  }
  for (let e = t.length - 2; e > 0; e--) {
    const n = t[e - 1], o = t[e], i = t[e + 1], r = Math.hypot(i.m - n.m, i.c - n.c) || 1, a = Math.abs((o.m - n.m) * (i.c - n.c) - (o.c - n.c) * (i.m - n.m)) / r, l = (o.m - n.m) * (i.m - o.m) + (o.c - n.c) * (i.c - o.c);
    a < 0.05 && l >= 0 && t.splice(e, 1);
  }
  return t;
}
function Dh(s, t, e, n) {
  return (t[s.first] ?? 0) - (e[s.first] ?? 0) / 2 - (n.get(s.group) ?? 0);
}
function Gh(s, t, e, n) {
  return (t[s.last] ?? 0) + (e[s.last] ?? 0) / 2 + (n.get(s.group) ?? 0);
}
function Zh(s, t, e, n, o, i, r, a = []) {
  const l = [], c = i ? Z.minRankGapRight : Z.minRankGapDown;
  let h = 0;
  for (let u = 0; u < s.length; u++) {
    if (u === 0) {
      l.push(0);
      continue;
    }
    let d = Z.layerGap;
    const f = s[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (c - (t[f] ?? 0)) / 2, r.get(u) ?? 0);
    for (const p of e)
      p.first === u && (d = Math.max(d, (n.get(p.group) ?? 0) + Z.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + Z.frameClear));
    h += (t[u - 1] ?? 0) / 2 + d + (t[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (l[p.a] ?? 0) + p.half + p.run));
    l.push(h);
  }
  return l;
}
function Hk(s, t, e) {
  const n = s[e], o = s[e + 1];
  if (!n || !o || n.length === 0 || o.length === 0) return 0;
  const i = new Map(o.map((h, u) => [h, u])), r = [];
  for (const h of n) {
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
function Fh(s, t) {
  let e = 0;
  for (let n = 0; n + 1 < s.length; n++) e += Hk(s, t, n);
  return e;
}
function Ei(s, t) {
  let e = 0;
  for (const n of s) for (const o of t) n > o && e++;
  return e;
}
function Bk(s, t, e, n, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const g = [p];
    for (; g.length > 0; ) {
      const b = g.pop();
      if (i.has(b)) continue;
      i.set(b, r++);
      const m = e.get(b) ?? [];
      for (let y = m.length - 1; y >= 0; y--) g.push(m[y]);
    }
  };
  for (const p of s) for (const g of p) g.kind === "anchor" && (t.get(g)?.length ?? 0) === 0 && a(g);
  for (const p of n) (t.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of n) a(p);
  for (const p of o) for (const g of p.elements) i.has(g) || i.set(g, r++);
  for (const p of s) for (const g of p) i.has(g) || i.set(g, r++);
  const l = /* @__PURE__ */ new Map(), c = (p) => {
    const g = /* @__PURE__ */ new Map();
    for (const b of s)
      for (const m of b) {
        if (m.group === null) continue;
        const y = g.get(m.group) ?? { sum: 0, n: 0 };
        y.sum += p(m), y.n += 1, g.set(m.group, y);
      }
    for (const [b, m] of g) l.set(b, m.sum / m.n);
  }, h = (p) => i.get(p) ?? 0;
  c(h);
  for (let p = 0; p < s.length; p++) s[p] = Hh(s[p] ?? [], h, l);
  let u = s.map((p) => p.slice()), d = Fh(s, e), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const g = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const v of s) v.forEach((w, k) => b.set(w, v.length > 1 ? k / (v.length - 1) : 0.5));
    const m = g ? [...Array(s.length).keys()].slice(1) : [...Array(s.length).keys()].reverse().slice(1);
    for (const v of m) {
      const w = s[v] ?? [], k = (O) => {
        const T = ((g ? t.get(O) : e.get(O)) ?? []).map((z) => b.get(z)).filter((z) => z !== void 0);
        return T.length === 0 ? b.get(O) ?? 0 : T.reduce((z, P) => z + P, 0) / T.length;
      }, E = new Map(w.map((O) => [O, k(O)]));
      s[v] = Hh(w, (O) => E.get(O) ?? 0, l), s[v]?.forEach((O, R, T) => b.set(O, T.length > 1 ? R / (T.length - 1) : 0.5));
    }
    const y = /* @__PURE__ */ new Map();
    for (const v of s) v.forEach((w, k) => y.set(w, v.length > 1 ? k / (v.length - 1) : 0.5));
    c((v) => y.get(v) ?? 0), Vk(s, t, e);
    const $ = Fh(s, e);
    $ < d ? (d = $, u = s.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < s.length; p++) s[p] = u[p] ?? [];
}
function Vk(s, t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const i of s) i.forEach((r, a) => n.set(r, a));
  const o = (i, r) => (r.get(i) ?? []).map((a) => n.get(a) ?? 0);
  for (let i = 0; i < 6; i++) {
    let r = !1;
    for (let a = 0; a < s.length; a++) {
      const l = s[a];
      if (l)
        for (let c = 0; c + 1 < l.length; c++) {
          const h = l[c], u = l[c + 1];
          if (h.group !== u.group || h.kind === "title" || u.kind === "title" || h.pin || u.pin) continue;
          const d = o(h, t), f = o(u, t), p = o(h, e), g = o(u, e), b = Ei(d, f) + Ei(p, g);
          Ei(f, d) + Ei(g, p) < b && (l[c] = u, l[c + 1] = h, n.set(h, c + 1), n.set(u, c), r = !0);
        }
    }
    if (!r) break;
  }
}
function Hh(s, t, e) {
  const n = (u) => u.pin === "first" ? -1e9 : u.pin === "last" ? 1e9 : t(u), o = [], i = /* @__PURE__ */ new Map();
  for (const u of s) {
    if (u.group === null) {
      o.push({ key: n(u), els: [u], group: null });
      continue;
    }
    let d = i.get(u.group);
    d || (d = { key: 0, els: [], group: u.group }, i.set(u.group, d), o.push(d)), d.els.push(u);
  }
  const r = (u) => u.kind === "title" ? -1 / 0 : n(u);
  for (const u of i.values()) {
    u.els.sort((f, p) => r(f) - r(p));
    const d = u.els.filter((f) => f.kind !== "title");
    u.key = d.length > 0 ? d.reduce((f, p) => f + n(p), 0) / d.length : 0;
  }
  const a = o.map((u, d) => ({ entry: u, index: d }));
  a.sort((u, d) => u.entry.key - d.entry.key || u.index - d.index);
  const l = a.map((u) => u.entry), c = l.map((u, d) => u.group !== null ? d : -1).filter((u) => u >= 0), h = l.filter((u) => u.group !== null).sort((u, d) => (e.get(u.group ?? "") ?? 0) - (e.get(d.group ?? "") ?? 0) || (u.group ?? "").localeCompare(d.group ?? ""));
  return c.forEach((u, d) => {
    l[u] = h[d];
  }), l.flatMap((u) => u.els);
}
function Uk(s, t, e, n) {
  for (const o of e.values())
    for (const i of t) {
      const r = i.elements.filter((c) => c.group !== o.group && c.layer >= o.first && c.layer <= o.last && c.kind !== "node");
      if (r.length < 2) continue;
      const a = (c) => {
        const h = s[n(c.layer)] ?? [], u = h.indexOf(c), d = h.findIndex((f) => f.group === o.group);
        return d < 0 || u < 0 ? null : u < d ? "before" : "after";
      }, l = a(r[0]);
      if (l !== null)
        for (const c of r.slice(1)) {
          const h = a(c);
          if (h === l || h === null) continue;
          const u = s[n(c.layer)] ?? [];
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
function cp(s, t) {
  const e = s?.reserve;
  return e ? t === "near" ? [Math.max(Z.portEdge, e.nearStart), Math.max(Z.portEdge, e.nearEnd)] : [Math.max(Z.portEdge, e.farStart), Math.max(Z.portEdge, e.farEnd)] : [Z.portEdge, Z.portEdge];
}
function hp(s, t) {
  return Math.max(Z.portGap, Math.min(Z.portCorridorMax, s + t));
}
function Xk(s) {
  const t = /* @__PURE__ */ new Map(), e = (n, o, i) => {
    const r = t.get(n) ?? { near: [], far: [] };
    r[o].push(i), t.set(n, r);
  };
  for (const n of s) {
    const o = n.elements[0], i = n.elements[n.elements.length - 1];
    o.kind === "node" && e(o, "far", n.edge.corridor), i.kind === "node" && e(i, "near", n.edge.corridor);
  }
  for (const [n, o] of t) {
    let i = n.c;
    for (const r of ["near", "far"]) {
      const a = o[r], l = a.length;
      if (l < 1 || n.node?.span) continue;
      const [c, h] = cp(n.node, r), u = Math.max(0, ...a);
      i = Math.max(i, c + h + (l - 1) * hp(u, u) + (l > 1 ? 0 : 2 * Z.portEdge));
    }
    i > n.c + 0.01 && (n.c = Math.ceil(i / 2) * 2, n.anchor = n.c / 2);
  }
}
function Yk(s, t, e, n, o, i, r, a) {
  const l = new Set(s.members), c = [];
  for (let y = s.first; y <= s.last; y++) c.push((t[e(y)] ?? []).filter(($) => l.has($)));
  for (const y of c) {
    let $ = 0;
    y.forEach((v, w) => {
      w > 0 && ($ += kn(y[w - 1], v)), v.offset = $, $ += v.c;
    });
  }
  for (let y = 0; y < 30; y++) {
    const $ = y % 2 === 0 ? c : c.slice().reverse();
    for (const v of $)
      v.forEach((w, k) => {
        if (w.kind === "title") return;
        const E = [...n.get(w) ?? [], ...o.get(w) ?? []].filter((W) => l.has(W));
        let O = w.offset;
        if (E.length > 0) {
          let W = 0, N = 0;
          for (const ot of E) {
            const U = i.get(w)?.get(ot) ?? 1;
            W += U * (ot.offset + ot.anchor), N += U;
          }
          O = W / N - w.anchor;
        }
        const R = v[k - 1], T = v[k + 1], z = R ? R.offset + R.c + kn(R, w) : -1 / 0, P = T ? T.offset - w.c - kn(w, T) : 1 / 0;
        w.offset = Math.min(Math.max(O, z), Math.max(z, P));
      });
  }
  const h = c.find((y) => y.some(($) => $.kind === "title")), u = h?.find((y) => y.kind === "title");
  if (h && u) {
    const y = s.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    u.offset = y.length > 0 ? Math.min(...y.map((w) => w.offset)) : 0;
    let $ = u.offset + u.c, v = u;
    for (const w of h)
      w === u || w.kind === "hold" || (w.offset = Math.max(w.offset, $ + kn(v, w)), $ = w.offset + w.c, v = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const y of s.members)
    y.kind !== "hold" && (d = Math.min(d, y.offset), f = Math.max(f, y.offset + y.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = Z.groupPad + (r ? Z.groupHeader : 0);
  let g = f - d;
  const b = r ? Z.groupHeader : a;
  let m = 0;
  g < b && (m = (b - g) / 2, g = b);
  for (const y of s.members) y.offset = y.kind === "hold" ? p + m : y.offset - d + p + m;
  s.size = p + g + Z.groupPad;
}
function qk(s, t, e, n, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const m of t.values()) {
    const y = { kind: "block", block: m, top: 0 };
    i.push(y);
    for (const $ of m.members) r.set($, y);
  }
  for (const m of s)
    for (const y of m) {
      if (r.has(y)) continue;
      const $ = { kind: "el", el: y, top: 0 };
      i.push($), r.set(y, $);
    }
  const a = (m) => m.kind === "el" ? m.el.c : m.block.size, l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
  for (const m of i)
    l.set(m, /* @__PURE__ */ new Map()), c.set(m, /* @__PURE__ */ new Map());
  for (const m of s)
    for (let y = 0; y + 1 < m.length; y++) {
      const $ = m[y], v = m[y + 1], w = r.get($), k = r.get(v);
      if (w === k) continue;
      const E = w.kind === "block" || k.kind === "block" ? Z.blockGap : kn($, v), O = c.get(w)?.get(k) ?? -1 / 0;
      E > O && (c.get(w)?.set(k, E), l.get(k)?.set(w, E));
    }
  const h = new Map(i.map((m) => [m, l.get(m)?.size ?? 0])), u = i.filter((m) => h.get(m) === 0), d = [];
  for (; u.length > 0; ) {
    const m = u.shift();
    d.push(m);
    for (const y of c.get(m)?.keys() ?? []) {
      const $ = (h.get(y) ?? 0) - 1;
      h.set(y, $), $ === 0 && u.push(y);
    }
  }
  if (d.length < i.length) {
    const m = new Set(d);
    for (const y of i) m.has(y) || d.push(y);
  }
  for (const m of d) {
    let y = 0;
    for (const [$, v] of l.get(m) ?? []) y = Math.max(y, $.top + a($) + v);
    m.top = y;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [m, y] of r) f.set(m, y.kind === "block" ? m.offset + m.anchor : m.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const m of i) {
    const y = [], $ = m.kind === "el" ? [m.el] : m.block.members;
    for (const v of $)
      for (const w of [...e.get(v) ?? [], ...n.get(v) ?? []]) {
        const k = r.get(w);
        !k || k === m || y.push({ own: f.get(v) ?? 0, other: k, otherRel: f.get(w) ?? 0, w: o.get(v)?.get(w) ?? 1 });
      }
    p.set(m, y);
  }
  const g = /* @__PURE__ */ new Map();
  for (const m of i) g.set(m, { preds: [...l.get(m) ?? []], succs: [...c.get(m) ?? []] });
  const b = d.slice().reverse();
  for (let m = 0; m < 60; m++) {
    const y = m % 2 === 0 ? d : b;
    let $ = 0;
    for (const v of y) {
      const w = p.get(v) ?? [];
      if (w.length === 0) continue;
      let k = 0, E = 0;
      for (const W of w)
        k += W.w * (W.other.top + W.otherRel - W.own), E += W.w;
      const O = k / E;
      let R = -1 / 0, T = 1 / 0;
      const z = g.get(v);
      for (const [W, N] of z?.preds ?? []) R = Math.max(R, W.top + a(W) + N);
      for (const [W, N] of z?.succs ?? []) T = Math.min(T, W.top - a(v) - N);
      R > T && (T = R);
      const P = Math.min(Math.max(O, R), T);
      $ = Math.max($, Math.abs(P - v.top)), v.top = P;
    }
    if ($ < 0.05 && m > 4) break;
  }
  for (const m of i)
    m.kind === "el" ? m.el.pos = m.top : m.block.top = m.top;
}
function Kk(s, t, e, n, o) {
  const i = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? n.get(c.group) : void 0;
    return u ? u.top + u.size + Z.blockGap : o(c) + c.c + kn(c, h);
  }, r = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? n.get(c.group) : void 0;
    return u ? u.top - Z.blockGap : o(c) - kn(h, c);
  }, a = (c, h) => {
    const u = t[e(c.layer)] ?? [], d = u.indexOf(c), f = u[d - 1], p = u[d + 1], g = o(c) + h;
    if (f && i(f, c) > g + 0.01 || p && g + c.c > r(p, c) + 0.01) return !1;
    const b = c.group !== null ? n.get(c.group) : void 0;
    if (b) {
      const m = c.offset + h;
      if (m < Z.groupPad - 0.01 || m + c.c > b.size - Z.groupPad + 0.01) return !1;
      c.offset = m;
    } else c.pos += h;
    return !0;
  }, l = (c) => c.kind === "node" ? o(c) + (c.node?.attach?.centre(c.c) ?? c.c / 2) : o(c) + c.anchor;
  for (let c = 0; c < 3; c++)
    for (const h of s)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [l(h.elements[u - 1]) - f, l(h.elements[u + 1]) - f].filter((g) => Math.abs(g) > 0.01 && Math.abs(g) < Z.straightReach).sort((g, b) => Math.abs(g) - Math.abs(b));
        for (const g of p) if (a(d, g)) break;
      }
}
function Jk(s, t) {
  const e = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), o = (i, r, a, l, c) => {
    let h = n.get(i);
    h || (h = /* @__PURE__ */ new Map(), n.set(i, h)), h.set(r, [...h.get(r) ?? [], { key: a, other: l, corridor: c }]);
  };
  for (const i of s) {
    const r = i.elements[0], a = i.elements[i.elements.length - 1], l = i.elements[1], c = i.elements[i.elements.length - 2];
    r.kind === "node" && o(r, "far", `out:${i.id}`, t(l) + l.anchor, i.edge.corridor), a.kind === "node" && o(a, "near", `in:${i.id}`, t(c) + c.anchor, i.edge.corridor);
  }
  for (const [i, r] of n)
    for (const [a, l] of r) {
      l.sort((E, O) => E.other - O.other || E.key.localeCompare(O.key));
      const c = t(i), [h, u] = cp(i.node, a), d = i.node?.span?.(a, i.c), f = c + (d ? d[0] : h), p = c + (d ? d[1] : i.c - u), g = Math.min(Math.max(f, c + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), b = l.length;
      if (b === 1) {
        const E = l[0];
        e.set(E.key, g);
        continue;
      }
      const m = [];
      for (let E = 0; E + 1 < b; E++) m.push(Math.max(Z.portSpread, hp(l[E].corridor, l[E + 1].corridor)));
      const y = m.reduce((E, O) => E + O, 0), $ = y > 0 ? Math.min(1, Math.max(0, p - f) / y) : 0, v = y * $;
      let w = g - v / 2;
      w < f && (w = f), w + v > p && (w = Math.max(f, p - v));
      let k = w;
      l.forEach((E, O) => {
        e.set(E.key, k), k += (m[O] ?? 0) * $;
      });
    }
  return e;
}
function Bh(s, t) {
  return [s, { m: s.m + (t.m - s.m) / 3, c: s.c + (t.c - s.c) / 3 }, { m: s.m + 2 * (t.m - s.m) / 3, c: s.c + 2 * (t.c - s.c) / 3 }, t];
}
const Ti = 0.5523;
function Vi(s) {
  const t = [];
  if (s.length < 2) return t;
  let e = s[0];
  for (let n = 1; n < s.length; n++) {
    const o = s[n], i = s[n + 1];
    if (!i) {
      Math.hypot(o.m - e.m, o.c - e.c) > 0.01 && t.push(Bh(e, o));
      break;
    }
    const r = s[n - 1], a = Math.hypot(o.m - r.m, o.c - r.c), l = Math.hypot(i.m - o.m, i.c - o.c), c = Math.min(Z.corner, a / 2, l / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, u = { m: (i.m - o.m) / (l || 1), c: (i.c - o.c) / (l || 1) }, d = { m: o.m - h.m * c, c: o.c - h.c * c }, f = { m: o.m + u.m * c, c: o.c + u.c * c };
    Math.hypot(d.m - e.m, d.c - e.c) > 0.01 && t.push(Bh(e, d)), c > 0.01 && t.push([d, { m: d.m + h.m * c * Ti, c: d.c + h.c * c * Ti }, { m: f.m - u.m * c * Ti, c: f.c - u.c * c * Ti }, f]), e = f;
  }
  return t;
}
function sl(s, t) {
  return Math.max(0, s.bands.findIndex(([e, n]) => t >= e && t <= n));
}
function Qk(s) {
  const t = s.extent.m0 + s.extent.m1, e = (i) => ({ m: t - i.m, c: i.c }), n = (i) => ({ ...i, m: t - i.m - i.mw }), o = /* @__PURE__ */ new Map();
  for (const [i, r] of s.chains)
    o.set(i, {
      cubics: r.cubics.map((a) => a.map(e)),
      first: e(r.first),
      last: e(r.last),
      label: r.label ? n(r.label) : null,
      labelAside: r.labelAside ? n(r.labelAside) : null,
      mid: e(r.mid)
    });
  return {
    nodes: new Map([...s.nodes].map(([i, r]) => [i, n(r)])),
    groups: new Map([...s.groups].map(([i, r]) => [i, n(r)])),
    chains: o,
    extent: s.extent
  };
}
function nl(s, t, e) {
  const n = s.direction === "right", o = new Set(s.nodes.map((A) => A.id)), r = s.edges.filter((A) => o.has(A.from) && o.has(A.to) && A.from !== A.to).map((A) => {
    const tt = t.reversed.has(A.id), ft = tt ? A.to : A.from, ut = tt ? A.from : A.to;
    return { edge: A, u: ft, v: ut, reversed: tt, bu: sl(e, t.rank.get(ft) ?? 0), bv: sl(e, t.rank.get(ut) ?? 0) };
  }), a = r.filter((A) => A.bu !== A.bv), l = (A) => A.bv === A.bu + 1, c = [];
  e.bands.forEach(([A, tt], ft) => {
    const ut = a.some((H) => H.bv === ft) ? 1 : 0, _ = { right: n, flip: e.bands.length > 1 && ft % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, D = /* @__PURE__ */ new Set();
    for (const H of s.nodes) {
      const K = t.rank.get(H.id) ?? 0;
      K < A || K > tt || (D.add(H.id), _.nodes.push({ node: H, layer: 2 * (K - A + ut) }));
    }
    const V = new Set(s.nodes.filter((H) => D.has(H.id) && H.group !== null).map((H) => H.group));
    _.groups = s.groups.filter((H) => V.has(H.id) || ft === 0 && !s.nodes.some((K) => K.group === H.id));
    const F = 2 * (tt - A + ut + 1), st = (H) => 2 * ((t.rank.get(H) ?? 0) - A + ut);
    for (const H of r)
      if (H.bu === ft && H.bv === ft) _.edges.push({ edge: H.edge, from: `n:${H.u}`, to: `n:${H.v}`, labelled: !0 });
      else if (H.bu === ft) {
        const K = `x:${H.edge.id}`, mt = l(H);
        _.anchors.push({ key: K, layer: mt ? st(H.u) + 2 : F, corridor: H.edge.corridor, ...mt ? { pin: "last" } : {} }), _.edges.push({ edge: H.edge, from: `n:${H.u}`, to: K, labelled: !0 });
      } else if (H.bv === ft) {
        const K = `e:${H.edge.id}`, mt = l(H);
        _.anchors.push({ key: K, layer: mt ? st(H.v) - 2 : 0, corridor: H.edge.corridor, ...mt ? { pin: "first" } : {} }), _.edges.push({ edge: H.edge, from: K, to: `n:${H.v}`, labelled: !1 });
      }
    c.push(Gk(_));
  });
  const h = e.bands.length > 1;
  for (let A = 1; A < c.length; A += 2) h && (c[A] = Qk(c[A]));
  const u = (A) => A % 2 === 0 ? "high" : "low", d = (A) => A % 2 === 0 ? "low" : "high", f = (A) => u(A.bu) === d(A.bv) && !l(A), p = Math.min(Z.gutterLaneMax, Math.max(Z.laneGap, ...a.map((A) => Z.corridorShare * A.edge.corridor))), g = /* @__PURE__ */ new Map();
  for (const A of a) {
    if (f(A)) continue;
    const tt = A.bv - 1;
    g.set(tt, [...g.get(tt) ?? [], A]);
  }
  const b = Math.max(0, ...c.map((A) => A.extent.m1 - A.extent.m0)), m = [];
  let y = 0;
  c.forEach((A, tt) => {
    const ft = tt % 2 === 1 && h ? b - A.extent.m1 : -A.extent.m0;
    m.push({ dm: ft, dc: y - A.extent.c0 });
    const ut = g.get(tt)?.length ?? 0;
    y += A.extent.c1 - A.extent.c0 + 2 * Z.gutterPad + Math.max(0, ut - 1) * p;
  });
  const $ = (A, tt) => ({ m: tt.m + (m[A]?.dm ?? 0), c: tt.c + (m[A]?.dc ?? 0) }), v = (A, tt) => ({ ...tt, m: tt.m + (m[A]?.dm ?? 0), c: tt.c + (m[A]?.dc ?? 0) }), w = (A) => {
    const tt = c[A.bu]?.chains.get(A.edge.id);
    return tt ? $(A.bu, tt.last) : { m: 0, c: 0 };
  }, k = (A) => {
    const tt = c[A.bv]?.chains.get(A.edge.id);
    return tt ? $(A.bv, tt.first) : { m: 0, c: 0 };
  }, E = /* @__PURE__ */ new Map();
  for (const A of ["high", "low"]) {
    const tt = a.filter((ut) => !l(ut) && (u(ut.bu) === A || d(ut.bv) === A)), ft = (ut) => f(ut) ? Math.abs(k(ut).c - w(ut).c) : 1 / 0;
    tt.sort((ut, _) => ft(ut) - ft(_) || w(ut).c - w(_).c || ut.edge.id.localeCompare(_.edge.id)), tt.forEach((ut, _) => E.set(`${A}|${ut.edge.id}`, A === "high" ? b + Z.lanePad + _ * Z.laneGap : -20 - _ * Z.laneGap));
  }
  const O = /* @__PURE__ */ new Map();
  for (const [A, tt] of g) {
    const ft = (V) => l(V) ? Math.abs(k(V).m - w(V).m) : 1e9 + w(V).c, ut = tt.slice().sort((V, F) => ft(F) - ft(V) || V.edge.id.localeCompare(F.edge.id)), _ = c[A], D = (m[A]?.dc ?? 0) + (_?.extent.c1 ?? 0) + Z.gutterPad;
    ut.forEach((V, F) => O.set(V, D + (ut.length - 1 - F) * p));
  }
  const R = (A) => n ? { x: A.m, y: A.c } : { x: A.c, y: A.m }, T = (A) => n ? { x: A.m, y: A.c, width: A.mw, height: A.cw } : { x: A.c, y: A.m, width: A.cw, height: A.mw }, z = /* @__PURE__ */ new Map(), P = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map();
  c.forEach((A, tt) => {
    for (const [ft, ut] of A.nodes) {
      const _ = v(tt, ut);
      z.set(ft, T(_));
      const D = t.rank.get(ft) ?? 0, V = N.get(D);
      N.set(D, V ? { m0: Math.min(V.m0, _.m), m1: Math.max(V.m1, _.m + _.mw), c0: Math.min(V.c0, _.c), c1: Math.max(V.c1, _.c + _.cw) } : { m0: _.m, m1: _.m + _.mw, c0: _.c, c1: _.c + _.cw });
    }
    for (const [ft, ut] of A.groups) {
      const _ = T(v(tt, ut));
      P.has(ft) || P.set(ft, _), W.set(ft, [...W.get(ft) ?? [], _]);
    }
  });
  const ot = (A, tt) => tt.map((ft) => $(A, ft)), U = /* @__PURE__ */ new Map();
  for (const A of r) {
    const tt = c[A.bu]?.chains.get(A.edge.id);
    if (!tt) continue;
    let ft = tt.cubics.map((K) => ot(A.bu, K)), ut = $(A.bu, tt.mid);
    const _ = tt.label ? v(A.bu, tt.label) : null, D = tt.labelAside ? v(A.bu, tt.labelAside) : null;
    if (A.bu !== A.bv) {
      const K = c[A.bv]?.chains.get(A.edge.id);
      if (!K) continue;
      const mt = $(A.bu, tt.last), wt = $(A.bv, K.first), te = E.get(`${u(A.bu)}|${A.edge.id}`) ?? b;
      if (l(A)) {
        const ge = O.get(A) ?? (mt.c + wt.c) / 2;
        ft.push(...Vi(Bi([mt, { m: mt.m, c: ge }, { m: wt.m, c: ge }, wt]))), tt.label || (ut = { m: (mt.m + wt.m) / 2, c: ge });
      } else if (f(A))
        ft.push(...Vi(Bi([mt, { m: te, c: mt.c }, { m: te, c: wt.c }, wt]))), tt.label || (ut = { m: te, c: (mt.c + wt.c) / 2 });
      else {
        const ge = E.get(`${d(A.bv)}|${A.edge.id}`) ?? 0, Ze = O.get(A) ?? mt.c;
        ft.push(...Vi(Bi([mt, { m: te, c: mt.c }, { m: te, c: Ze }, { m: ge, c: Ze }, { m: ge, c: wt.c }, wt]))), tt.label || (ut = { m: te, c: (mt.c + Ze) / 2 });
      }
      ft.push(...K.cubics.map((ge) => ot(A.bv, ge)));
    }
    if (A.reversed && (ft = ft.slice().reverse().map((K) => [K[3], K[2], K[1], K[0]])), ft.length === 0) continue;
    const V = ft.map((K) => K.map(R)), F = V[V.length - 1];
    let st = { x: F[3].x - F[2].x, y: F[3].y - F[2].y };
    Math.hypot(st.x, st.y) < 0.01 && (st = { x: F[3].x - F[0].x, y: F[3].y - F[0].y });
    const H = Math.hypot(st.x, st.y) || 1;
    U.set(A.edge.id, {
      id: A.edge.id,
      segments: V,
      mid: R(ut),
      axis: n ? "horizontal" : "vertical",
      label: _ ? T(_) : null,
      labelAside: D ? T(D) : null,
      start: V[0][0],
      end: F[3],
      endDirection: { x: st.x / H, y: st.y / H }
    });
  }
  let q = 1 / 0, rt = 1 / 0, Q = -1 / 0, lt = -1 / 0;
  const Y = (A) => {
    q = Math.min(q, A.x), rt = Math.min(rt, A.y), Q = Math.max(Q, A.x + A.width), lt = Math.max(lt, A.y + A.height);
  };
  for (const A of z.values()) Y(A);
  for (const A of W.values()) for (const tt of A) Y(tt);
  for (const A of U.values()) {
    A.label && Y(A.label), A.labelAside && Y(A.labelAside);
    for (const tt of A.segments) for (const ft of tt) Y({ x: ft.x, y: ft.y, width: 0, height: 0 });
  }
  q === 1 / 0 && (q = 0, rt = 0, Q = 0, lt = 0);
  const J = Z.margin - q, xt = Z.margin - rt, it = (A) => ({ x: A.x + J, y: A.y + xt, width: A.width, height: A.height }), ct = (A) => ({ x: A.x + J, y: A.y + xt });
  for (const [A, tt] of z) z.set(A, it(tt));
  for (const [A, tt] of P) P.set(A, it(tt));
  for (const [A, tt] of W) W.set(A, tt.map(it));
  for (const [A, tt] of U)
    U.set(A, {
      ...tt,
      segments: tt.segments.map((ft) => ft.map(ct)),
      mid: ct(tt.mid),
      label: tt.label ? it(tt.label) : null,
      labelAside: tt.labelAside ? it(tt.labelAside) : null,
      start: ct(tt.start),
      end: ct(tt.end)
    });
  return {
    layout: { direction: s.direction, width: Q - q + 2 * Z.margin, height: lt - rt + 2 * Z.margin, nodes: z, groups: P, groupParts: W, edges: U, bands: e.bands.length },
    rankExtent: N
  };
}
function ol(s, t, e) {
  const n = ht.height - 2 * ht.pad, o = ht.height * e - 2 * ht.pad;
  return Math.min(ht.maxScale, o / Math.max(1, s), n / Math.max(1, t));
}
function t1(s, t) {
  const e = s.maxRank, n = new Set(s.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < e; a++) o.add(Math.round(t(0, a)));
  const i = /* @__PURE__ */ new Set(), r = [];
  for (const a of [...o].sort((l, c) => l - c)) {
    const l = [];
    let c = 0;
    for (; c <= e; ) {
      let u = c;
      for (; u + 1 <= e && t(c, u + 1) <= a + 0.5; ) u++;
      if (u < e) {
        for (let d = u; d > c; d--)
          if (n.has(d + 1) && t(c, d) >= Z.foldUnitShare * a) {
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
function e1(s, t, e, n) {
  const o = e.direction === "right", i = e.aspect ?? 1, r = (v, w) => {
    let k = 1 / 0, E = -1 / 0, O = 1 / 0, R = -1 / 0;
    for (let T = v; T <= w; T++) {
      const z = s.rankExtent.get(T);
      z && (k = Math.min(k, z.m0), E = Math.max(E, z.m1), O = Math.min(O, z.c0), R = Math.max(R, z.c1));
    }
    return k === 1 / 0 ? { main: 0, cross: 0 } : { main: E - k, cross: R - O };
  }, a = s.layout, l = o ? a.width : a.height, c = o ? a.height : a.width, h = r(0, t.maxRank), u = Math.max(0, l - h.main), d = Math.max(0, c - h.cross), f = (v, w) => o ? ol(v, w, i) : ol(w, v, i), p = new Set(e.nodes.map((v) => v.id)), g = new Map(e.nodes.map((v) => [v.id, v.group])), b = e.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), m = f(l, c), y = [], $ = (v, w) => {
    if (!w) return !0;
    const k = Z.foldTie;
    return v.zoom > w.zoom * k ? !0 : w.zoom > v.zoom * k ? !1 : v.wraps !== w.wraps ? v.wraps < w.wraps : v.inner !== w.inner ? v.inner < w.inner : v.plan.bands.length < w.plan.bands.length;
  };
  for (const v of t1(t, (w, k) => r(w, k).main)) {
    let w = 0, k = 0;
    for (const [z, P] of v.bands) {
      const W = r(z, P);
      w = Math.max(w, W.main), k += W.cross + d * Z.bandSlack;
    }
    const E = v.bands.length;
    k += d * (1 - Z.bandSlack) + (E - 1) * (2 * Z.gutterPad + Z.laneGap), w += u + 2 * Z.lanePad + 2 * Z.laneGap;
    const O = (z) => sl(v, t.rank.get(z) ?? 0);
    let R = 0, T = 0;
    for (const z of b) {
      if (O(z.from) === O(z.to)) continue;
      R++;
      const P = g.get(z.from) ?? null;
      P !== null && P === (g.get(z.to) ?? null) && T++;
    }
    y.push({ plan: v, zoom: f(w, k), wraps: R, inner: T });
  }
  return y.sort((v, w) => $(v, w) ? -1 : $(w, v) ? 1 : 0), y.filter((v) => v.zoom > m * Z.foldEstimateSlack).slice(0, Z.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function s1(s) {
  const t = [];
  for (const e of s.edges.values()) {
    const n = [];
    e.segments.forEach((o, i) => {
      i === 0 && n.push({ x: o[0].x, y: o[0].y }), n.push({ x: o[3].x, y: o[3].y });
    }), t.push(n);
  }
  return t;
}
function n1(s, t, e, n) {
  const o = (t.x - s.x) * (n.y - e.y) - (t.y - s.y) * (n.x - e.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((e.x - s.x) * (n.y - e.y) - (e.y - s.y) * (n.x - e.x)) / o, r = ((e.x - s.x) * (t.y - s.y) - (e.y - s.y) * (t.x - s.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function o1(s) {
  const t = s1(s);
  let e = 0, n = 0;
  const o = (s.width + s.height) / 2, i = t.map((c) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return c.forEach((g, b) => {
      b > 0 && (h += Math.hypot(g.x - c[b - 1].x, g.y - c[b - 1].y)), u = Math.min(u, g.x), d = Math.min(d, g.y), f = Math.max(f, g.x), p = Math.max(p, g.y);
    }), e += h, h > o && n++, { x0: u, y0: d, x1: f, y1: p };
  });
  let r = 0;
  for (let c = 0; c < t.length; c++)
    for (let h = c + 1; h < t.length; h++) {
      const u = i[c], d = i[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = t[c], p = t[h];
      for (let g = 1; g < f.length; g++) {
        const b = f[g - 1], m = f[g], y = Math.min(b.x, m.x), $ = Math.max(b.x, m.x), v = Math.min(b.y, m.y), w = Math.max(b.y, m.y);
        for (let k = 1; k < p.length; k++) {
          const E = p[k - 1], O = p[k];
          Math.max(E.x, O.x) < y || Math.min(E.x, O.x) > $ || Math.max(E.y, O.y) < v || Math.min(E.y, O.y) > w || n1(b, m, E, O) && r++;
        }
      }
    }
  const a = [...s.groupParts.values()].filter((c) => c.length > 1).length;
  let l = 0;
  for (const c of s.groupParts.values())
    for (const h of c) {
      let u = 0;
      for (const d of s.nodes.values()) {
        const f = Math.min(h.x + h.width, d.x + d.width) - Math.max(h.x, d.x), p = Math.min(h.y + h.height, d.y + d.height) - Math.max(h.y, d.y);
        f > 0 && p > 0 && (u += f * p);
      }
      l += Math.max(0, h.width * h.height - Z.frameFill * u);
    }
  return { length: e / Z.lineUnit, long: n, crossings: r, split: a, emptyFrame: l / (Z.lineUnit * Z.lineUnit) };
}
function i1(s) {
  return s.length + Z.scoreLong * s.long + Z.scoreCrossing * s.crossings + Z.scoreSplit * s.split + Z.scoreEmptyFrame * s.emptyFrame;
}
function r1(s) {
  const t = s.aspect ?? 1.7777777777777777, e = s.readable ?? Z.readableDefault, n = (l) => ol(l.width, l.height, t), o = s.nodes.length > Z.foldTryNodes, i = s.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (l, c, h) => {
    const u = o1(l);
    r.push({ layout: l, mode: c, bands: h, zoom: n(l), quality: u, score: i1(u) });
  };
  for (const l of i) {
    const c = lp(s, l), h = nl(s, c, { bands: [[0, c.maxRank]] });
    if (a(h.layout, l, [[0, c.maxRank]]), c.maxRank === 0) continue;
    const u = n(h.layout), d = e1(h, c, s), f = s.nodes.length <= Z.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= e && p.zoom < u / Z.textMuchSmaller || a(nl(s, c, p.plan).layout, l, p.plan.bands);
  }
  return r;
}
function a1(s, t) {
  const e = s.filter((n) => n.zoom >= t);
  if (e.length > 0) {
    const n = Math.max(...e.map((a) => a.zoom)), o = e.filter((a) => a.zoom >= n * Z.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * Z.scoreTie + Z.scoreTieAbs).slice().sort((a, l) => l.zoom - a.zoom || a.score - l.score)[0];
  }
  return s.slice().sort((n, o) => Math.abs(n.zoom - o.zoom) <= Math.max(n.zoom, o.zoom) * (1 - 1 / Z.foldTieClose) ? n.score - o.score : o.zoom - n.zoom)[0];
}
function l1(s) {
  if (s.aspect === void 0) {
    const n = lp(s);
    return nl(s, n, { bands: [[0, n.maxRank]] }).layout;
  }
  const t = s.readable ?? Z.readableDefault, e = r1(s);
  return (a1(e, t) ?? e[0]).layout;
}
function c1(s) {
  switch (s) {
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
const Pt = {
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
}, Rs = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function On(s, t, e) {
  const n = s.get(t), o = /* @__PURE__ */ new Set(), i = n?.[e];
  typeof i == "string" && o.add(i);
  for (const r of s.scene.steps) {
    const a = r.set?.[t]?.[e];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function up(s, t) {
  const e = On(s, t, "sublabel");
  return e.length > 0 && e.every(lc) ? j.sublabelMono : j.sublabel;
}
function dp(s, t, e) {
  return s * j.label.line + (t > 0 ? Pt.subGap + t * e.line : 0);
}
function h1(s, t, e) {
  const o = s.get(t)?.kind ?? "generic", i = c1(o), r = up(s, t), a = On(s, t, "label"), l = On(s, t, "sublabel");
  let c = 0, h = 1, u = 0;
  for (const E of a) {
    const O = we(E, j.label, Pt.maxText, e);
    h = Math.max(h, O.length), c = Math.max(c, Os(O, j.label, e));
  }
  for (const E of l) {
    const O = we(E, r, Pt.maxText, e);
    u = Math.max(u, O.length), c = Math.max(c, Os(O, r, e));
  }
  c = Math.ceil(c);
  const d = dp(h, u, r), f = i !== "person", p = f ? Pt.glyph + Pt.glyphGap : 0;
  let g = Pt.padX, b = Pt.padX, m = Pt.padY, y = Pt.padY;
  i === "cylinder" ? (m = Pt.capRy * 2 + 7, y = 9) : i === "pipe" ? (g = Pt.pipeRx * 2 + 6, b = Pt.pipeRx + 12) : i === "cloud" ? (g = 22, b = 22, m = 15, y = 15) : i === "page" ? b = Pt.padX + 4 : i === "person" && (m = 8 + Pt.figure + 6, y = 6, g = 8, b = 8);
  let $ = g + p + c + b, v = m + d + y;
  i === "person" ? $ = Math.max($, 76) : $ = Math.max($, Pt.minWidth), i !== "person" && (v = Math.max(v, Pt.minHeight + (i === "cylinder" ? 8 : 0))), $ = Math.ceil($ / 2) * 2, v = Math.ceil(v / 2) * 2;
  const w = p + c, k = i === "person" ? ($ - c) / 2 : g + ($ - g - b - w) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: $,
    height: v,
    glyph: f,
    textX: i === "person" ? $ / 2 : k + p,
    textTop: m,
    textBottom: v - y,
    textWidth: c,
    centred: i === "person",
    subStyle: r
  };
}
function* u1(s) {
  for (const t of s.objects.values()) {
    if (t.type === "node") {
      for (const n of On(s, t.id, "label")) yield [n, j.label, Pt.maxText];
      const e = up(s, t.id);
      for (const n of On(s, t.id, "sublabel")) yield [n, e, Pt.maxText];
    }
    if (t.type === "edge") for (const e of On(s, t.id, "label")) yield [e, j.edgeLabel, Rs.maxText];
  }
}
function d1(s, t, e) {
  const n = On(s, t, "label"), o = s.get(t)?.change !== null || s.scene.steps.some((c) => c.mark?.[t] !== void 0 && c.mark[t] !== "none"), i = s.scene.steps.some((c) => {
    const h = c.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (n.length === 0) return null;
  let r = 0, a = 1;
  for (const c of n) {
    const h = we(c, j.edgeLabel, Rs.maxText, e);
    a = Math.max(a, h.length), r = Math.max(r, Os(h, j.edgeLabel, e));
  }
  const l = o ? Rs.markRoom : 0;
  return { width: Math.ceil(r) + l + 2, height: a * j.edgeLabel.line, textWidth: Math.ceil(r), markRoom: l, statusRoom: i ? Rs.statusRoom : 0 };
}
const $e = {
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
}, ws = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, je = {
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
}, Le = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Dn = 11, Vh = 3, _i = 6, ca = { mark: 24, badgeGap: 16, end: 8 }, Uh = 13, Te = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, halo: 3, travel: 16 }, fp = Math.min(j.label.size, j.edgeLabel.size, j.groupLabel.size, j.packet.size, j.frameTitle.size, j.stubName.size), f1 = ht.minText / fp, Xh = 1.25, il = 16 / 9;
function Yh(s) {
  const t = Math.round(Math.log(Math.max(0.05, s) / il) / Math.log(Xh));
  return il * Xh ** Math.max(-8, Math.min(8, t));
}
const Zo = j.stubName;
function uc(s, t, e) {
  const n = t === "error" ? Te.errorRoom : 0;
  return s === null ? (t === "event" ? Te.eventDot : Te.dotWidth) + n : Math.ceil(e.width(s, j.packet)) + Te.pad + n;
}
function p1(s, t) {
  const e = /* @__PURE__ */ new Map();
  for (const n of s.scene.steps)
    for (const o of n.send ?? []) {
      const i = uc(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of s.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const l = s.level(s.get(a)?.level ?? null)?.direction !== "down", c = e.get(a) ?? { across: 0, along: 0, run: 0 }, h = (l ? i : Te.height) + 2 * Te.clear + Te.travel;
          e.set(a, { across: Math.max(c.across, Te.height / 2 + Te.clear), along: Math.max(c.along, i / 2 + Te.clear), run: Math.max(c.run, h) });
        }
    }
  return e;
}
function Ri(s, t, e) {
  const n = Math.min(1, Math.abs(s) / Math.max(1, t));
  return e * (1 - Math.sqrt(Math.max(0, 1 - n * n)));
}
function g1(s, t) {
  const e = t - 2 * Le.side, n = Math.max(2, Math.round(e / Le.bumpWidth)), o = e / n;
  if (s < Le.side || s > t - Le.side) return Le.base;
  const i = Math.min(n - 1, Math.floor((s - Le.side) / o)), r = Le.side + (i + 0.5) * o, a = o * Le.bumpRadius, l = Le.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (s - r) ** 2)));
}
function qh(s, t) {
  const e = t - Le.base, n = e * Le.lobe, o = (t + Le.base) / 2, i = Math.sqrt(Math.max(0, n * n - (e / 2) ** 2)), r = s - o;
  return Math.abs(r) >= n ? Le.side : Math.max(0, Le.side + i - Math.sqrt(n * n - r * r));
}
function m1(s, t) {
  const e = s.width;
  switch (s.shape) {
    case "cylinder":
      return t ? void 0 : { near: (n, o) => Ri(n - o / 2, o / 2, Pt.capRy), far: (n, o) => Ri(n - o / 2, o / 2, Pt.capRy), centre: (n) => n / 2 };
    case "pipe":
      return t ? { near: (n, o) => Ri(n - o / 2, o / 2, Pt.pipeRx), far: (n, o) => Ri(n - o / 2, o / 2, Pt.pipeRx), centre: (n) => n / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => je.headCy - je.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const n = (o) => o < je.shoulderTop ? e / 2 - je.headR - 1 : o <= je.shoulderBottom ? e / 2 - je.shoulderHalf - 1 : Math.max(0, (e - s.textWidth) / 2 - 3);
      return { near: n, far: n, centre: () => (je.shoulderTop + je.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (n, o) => Math.max(0, qh(n, o) - 1), far: (n, o) => Math.max(0, qh(n, o) - 1), centre: (n) => (n + Le.base) / 2 } : { near: (n) => Math.max(0, g1(n, e) - 1), far: () => 0, centre: (n) => n / 2 };
    default:
      return;
  }
}
function b1(s, t) {
  const e = s.width;
  return t ? () => [je.figureTop + je.portInset, je.shoulderBottom - je.portInset] : (n, o) => n === "near" ? [o / 2 - je.shoulderHalf + je.portInset, o / 2 + je.shoulderHalf - je.portInset] : [Math.max(0, (e - s.textWidth) / 2), Math.min(e, (e + s.textWidth) / 2)];
}
function pp(s, t, e) {
  let n = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of s.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) n = Math.max(n, Kt(i, e));
  return n;
}
function v1(s, t, e, n) {
  const o = pp(s, t.id, n), i = s.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : e ? { nearStart: Dn, nearEnd: Dn, farStart: o > 0 ? Uh : _i, farEnd: i ? Dn : _i } : { nearStart: Dn + Vh, nearEnd: o > 0 ? Math.max(Uh, o - _e.overhang + Vh) : _i, farStart: Dn, farEnd: i ? Dn : _i };
}
function w1(s, t, e) {
  const n = s.get(t), o = /* @__PURE__ */ new Set([n?.label ?? ""]);
  let i = 0, r = n?.change !== null && n?.change !== void 0;
  for (const l of s.scene.steps) {
    const c = l.set?.[t];
    typeof c?.label == "string" && o.add(c.label), typeof c?.badge == "string" && (i = Math.max(i, Kt(c.badge, e))), l.mark?.[t] !== void 0 && l.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const l of o) a = Math.max(a, e.width(l, j.groupLabel));
  return Math.ceil(a + (r ? ca.mark : 0) + (i > 0 ? i + ca.badgeGap : 0) + ca.end);
}
function gp(s, t) {
  const e = /* @__PURE__ */ new Set(), n = s.get(t)?.label;
  typeof n == "string" && e.add(n);
  for (const o of s.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && e.add(i);
  }
  return [...e];
}
function y1(s, t, e, n) {
  let o = 0;
  for (const i of gp(s, t)) o = Math.max(o, e.width(i, n));
  return Math.ceil(o);
}
const dr = " › ";
function x1(s, t) {
  const e = [
    ["left", Math.abs(s.x - t.x)],
    ["right", Math.abs(s.x - t.x - t.width)],
    ["top", Math.abs(s.y - t.y)],
    ["bottom", Math.abs(s.y - t.y - t.height)]
  ];
  return e.sort((n, o) => n[1] - o[1]), e[0][0];
}
function k1(s, t, e) {
  const n = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  cc(t, u1(s)), Ns(t, s.scene.steps.flatMap((a) => [
    ...(a.send ?? []).flatMap((l) => l.label ? [[l.label, j.packet]] : []),
    ...Object.values(a.set ?? {}).flatMap((l) => typeof l?.badge == "string" ? [[l.badge, j.badge]] : [])
  ]));
  for (const a of s.objects.values())
    if (a.type === "node" && n.set(a.id, h1(s, a.id, t)), a.type === "edge") {
      const l = d1(s, a.id, t);
      l && o.set(a.id, l);
    }
  const i = p1(s, t), r = /* @__PURE__ */ new Map();
  for (const [a, l] of s.levels) {
    const c = l.direction === "right", h = {
      direction: l.direction,
      aspect: e,
      readable: f1,
      nodes: l.nodes.map((u) => {
        const d = n.get(u), f = s.get(u)?.group ?? null, p = { id: u, width: d?.width ?? Pt.minWidth, height: d?.height ?? Pt.minHeight, group: f !== null && l.groups.includes(f) ? f : null };
        if (!d) return p;
        const g = m1(d, c), b = d.shape === "person" ? b1(d, c) : void 0;
        return { ...p, reserve: v1(s, d, c, t), ...g ? { attach: g } : {}, ...b ? { span: b } : {} };
      }),
      edges: l.edges.map((u) => s.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = i.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: Rs.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? c ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: l.groups.map((u) => ({ id: u, labelWidth: w1(s, u, t) }))
    };
    r.set(a, h);
  }
  return { nodes: n, edgeLabels: o, inputs: r };
}
function mp(s, t, e) {
  const { nodes: n, edgeLabels: o, inputs: i } = k1(s, t, e), r = /* @__PURE__ */ new Map();
  for (const [g, b] of i) r.set(g, l1(b));
  const a = r.get(vn(null));
  if (!a) throw new Error("The scene has no top level.");
  const l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (g, b, m, y, $) => {
    l.set(g, { key: g, owner: b, layout: m, x: y, y: $ });
    for (const [v, w] of m.nodes) c.set(v, { x: w.x + y, y: w.y + $, width: w.width, height: w.height });
    for (const [v, w] of m.groupParts) {
      const k = w.map((E) => ({ x: E.x + y, y: E.y + $, width: E.width, height: E.height }));
      d.set(v, k), c.set(v, ie(k));
    }
  };
  f(vn(null), null, a, 0, 0);
  const p = (g) => {
    const b = l.get(vn(g)), m = s.level(g);
    if (!(!b || !m))
      for (const y of m.nodes) {
        const $ = r.get(vn(y)), v = b.layout.nodes.get(y), w = n.get(y);
        if (!$ || !v || !w) continue;
        const k = { x: v.x + b.x, y: v.y + b.y, width: v.width, height: v.height }, O = s.ancestors(y).map((it) => s.get(it)?.label ?? it).join(dr), R = Math.max(1, ...gp(s, y).map((it) => we(it, j.label, w.textWidth, t).length)), T = $e.title + (R - 1) * j.frameTitle.line, z = j.frameTitle.size / j.label.size, P = (O ? t.width(O + dr, j.frameTitle) : 0) + w.textWidth * z, W = $e.padX + $e.statusGap + $e.textGap + P + $e.markGap + $e.markRoom + pp(s, y, t) + $e.badgeInset + $e.endRoom, N = [];
        for (const it of m.edges) {
          const ct = s.get(it), A = b.layout.edges.get(it);
          if (!ct?.ends || !A || ct.ends[0] !== y && ct.ends[1] !== y) continue;
          const tt = ct.ends[1] === y, ft = tt ? ct.ends[0] : ct.ends[1], ut = tt ? A.end : A.start, _ = b.layout.nodes.get(ft), D = x1(ut, v), V = D === "left" || D === "right" ? (_ ? _.y + _.height / 2 : ut.y) * 1e3 + ut.y : (_ ? _.x + _.width / 2 : ut.x) * 1e3 + ut.x;
          N.push({ edge: it, other: ft, side: D, incoming: tt, order: V, label: o.get(it), nameWidth: y1(s, ft, t, Zo) });
        }
        const ot = /* @__PURE__ */ new Map();
        for (const it of N) ot.set(it.side, [...ot.get(it.side) ?? [], it]);
        for (const it of ot.values()) it.sort((ct, A) => ct.order - A.order || ct.edge.localeCompare(A.edge));
        const U = (it, ct) => ct === "left" || ct === "right" ? Math.max(ws.pitchSide, (it.label?.height ?? 0) + Rs.labelGap + Zo.line + ws.pitchPad) : Math.max(it.nameWidth, 2 * ((it.label?.width ?? 0) + Rs.labelGap)) + ws.pitchEnd, q = (it) => (ot.get(it) ?? []).reduce((ct, A) => ct + U(A, it), 0) + 2 * ws.margin, rt = Math.max($.width, W, $e.minWidth, q("top"), q("bottom")), Q = T + Math.max($.height, q("left"), q("right")), lt = { x: k.x + k.width / 2 - rt / 2, y: k.y + k.height / 2 - Q / 2, width: rt, height: Q }, Y = lt.x + (rt - $.width) / 2, J = lt.y + T + (Q - T - $.height) / 2, xt = [lt];
        for (const [it, ct] of ot) {
          const A = it === "left" || it === "right", tt = ct.reduce((ut, _) => ut + U(_, it), 0);
          let ft = A ? lt.y + T + (Q - T) / 2 - tt / 2 : lt.x + rt / 2 - tt / 2;
          for (const ut of ct) {
            const _ = U(ut, it), D = ft + _ / 2;
            ft += _;
            const V = ut.label?.width ?? 0, F = ut.label?.height ?? 0, st = Math.max(ws.length, A ? V + ws.labelRoom : F + ws.labelRoom), H = it === "right" || it === "bottom" ? 1 : -1, K = A ? { x: it === "right" ? lt.x + rt : lt.x, y: D } : { x: D, y: it === "bottom" ? lt.y + Q : lt.y }, mt = A ? { x: K.x + H * st, y: D } : { x: D, y: K.y + H * st }, wt = ut.incoming ? mt : K, te = ut.incoming ? K : mt, ge = { x: (wt.x + te.x) / 2, y: (wt.y + te.y) / 2 }, Ze = te.x - wt.x, bs = te.y - wt.y, Oe = Math.hypot(Ze, bs) || 1;
            let Bt = null, Pe = null;
            ut.label && (A ? (Bt = { x: ge.x - V / 2, y: ge.y - Rs.labelGap - F, width: V, height: F }, Pe = { ...Bt, y: Bt.y - ut.label.statusRoom }) : (Bt = { x: ge.x + Rs.labelGap, y: ge.y - F / 2, width: V, height: F }, Pe = { ...Bt, x: Bt.x + ut.label.statusRoom }));
            const pn = {
              segments: [[wt, { x: wt.x + Ze / 3, y: wt.y + bs / 3 }, { x: wt.x + 2 * Ze / 3, y: wt.y + 2 * bs / 3 }, te]],
              mid: ge,
              axis: A ? "horizontal" : "vertical",
              label: Bt,
              labelAside: Pe,
              start: wt,
              end: te,
              endDirection: { x: Ze / Oe, y: bs / Oe }
            }, Ws = Zo.line;
            let vs, Ue;
            if (A) {
              const Nn = mt.x + H * ws.nameGap;
              vs = { x: Nn, y: D - Ws / 2, anchor: it === "right" ? "start" : "end" }, Ue = { x: it === "right" ? Nn : Nn - ut.nameWidth, y: D - Ws / 2, width: ut.nameWidth, height: Ws };
            } else {
              const Nn = it === "bottom" ? mt.y + ws.nameGap : mt.y - ws.nameGap - Ws;
              vs = { x: D, y: Nn, anchor: "middle" }, Ue = { x: D - ut.nameWidth / 2, y: Nn, width: ut.nameWidth, height: Ws };
            }
            const vo = ie([
              { x: Math.min(wt.x, te.x), y: Math.min(wt.y, te.y), width: Math.abs(Ze), height: Math.abs(bs) },
              Ue,
              ...Pe ? [Pe] : [],
              ...Bt ? [Bt] : []
            ]);
            xt.push(vo);
            const Lm = { edge: ut.edge, owner: y, other: ut.other, side: it, route: pn, name: vs, nameRect: Ue, bounds: vo };
            let vi = u.get(ut.edge);
            vi || (vi = /* @__PURE__ */ new Map(), u.set(ut.edge, vi)), vi.set(y, Lm);
          }
        }
        h.set(y, { id: y, rect: lt, title: T, prefix: O, bounds: ie(xt) }), f(vn(y), y, $, Y, J), p(y);
      }
  };
  return p(null), { aspect: e, levels: l, nodes: n, edgeLabels: o, rects: c, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const $1 = {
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
}, M1 = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, ha = { node: 9, group: 12 }, S1 = 10;
function rl(s, t, e, n = 0) {
  const o = e.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = s.get(t)?.ends;
  return i && n < 2 ? `${rl(s, i[0], e, n + 1)} → ${rl(s, i[1], e, n + 1)}` : t;
}
function O1(s) {
  return [...s.levels.values()].map((n, o) => ({ level: n, i: o })).sort((n, o) => n.level.depth - o.level.depth || n.i - o.i).map(({ level: n }) => [...n.groups, ...n.nodes, ...n.edges]);
}
function dc(s, t) {
  const e = s.get(t), n = e?.node ?? e?.edge ?? e?.groupDef, o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function E1(s, t, e, n) {
  const o = s.get(t);
  if (!o || o.kind === null) return;
  const i = [];
  for (const l of s.index.linesAt(t)) {
    const c = s.get(l)?.ends;
    if (!c || !e.drawn.has(l)) continue;
    const h = c[0] === t ? c[1] : c[0];
    e.drawn.has(h) && i.push({ role: c[0] === t ? "sends-to" : "receives-from", id: h, label: e.label(h), via: l, viaLabel: n.objects.get(l)?.label ?? null });
  }
  const r = [];
  o.group !== null && e.drawn.has(o.group) && (i.push({ role: "inside", id: o.group, label: e.label(o.group) }), r.push(`inside group ${S(e.label(o.group))}`)), o.level !== null && e.drawn.has(o.level) && (i.push({ role: "inside", id: o.level, label: e.label(o.level) }), r.push(`inside ${S(e.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const l = s.level(t)?.nodes ?? [], c = e.openPath.includes(t);
    if (c)
      for (const h of l) e.drawn.has(h) && i.push({ role: "contains", id: h, label: e.label(h) });
    a.push(c ? `It is open: the picture shows the ${xn(l.length, "node")} inside it.` : `It holds a smaller flow of ${xn(l.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: $1[o.kind],
    kind: o.kind,
    ...dc(s, t),
    where: r,
    told: ["inside"],
    packets: n.moment.packets.filter((l) => l.path.includes(t)).map((l) => ({ label: l.label, tone: l.tone })),
    relations: i,
    sentences: a
  };
}
function T1(s, t, e, n) {
  const o = s.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", l = [];
  e.drawn.has(i) && l.push({ role: "from", id: i, label: e.label(i) }), e.drawn.has(r) && l.push({ role: "to", id: r, label: e.label(r) });
  const c = [`from ${S(e.label(i))} to ${S(e.label(r))}`, M1[a]];
  o.level !== null && e.drawn.has(o.level) && c.push(`inside ${S(e.label(o.level))}`);
  const h = Ae(n.lasting), u = [];
  return h !== null && Sn(s, t, n.lasting) && u.push(`It is drawn as a short stub at the frame of ${S(e.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...dc(s, t),
    extra: { style: a, from: i, to: r },
    where: c,
    told: ["from", "to"],
    packets: n.moment.packets.filter((d) => d.hops.some((f) => f.edge === t)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: l,
    sentences: u
  };
}
function _1(s, t, e) {
  const n = s.get(t);
  if (!n) return;
  const o = (s.level(n.level)?.nodes ?? []).filter((r) => s.get(r)?.group === t && e.drawn.has(r)), i = [];
  return n.level !== null && e.drawn.has(n.level) && i.push(`inside ${S(e.label(n.level))}`), {
    type: "group",
    noun: "Group",
    ...dc(s, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: e.label(r) }))
  };
}
function Kh(s, t) {
  const e = Object.create(s);
  return e.state = (n) => t.get(n) ?? s.state(n), e;
}
class R1 {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const e = Kf(this.engine.model, t);
    return { open: t, openPath: e, openNodes: new Set(e) };
  }
  viewed(t, e) {
    const n = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (Ae(n.lasting) === e) return n;
    const o = `${String(n.index)}|${e ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = Ek(this.engine.model.index, this.engine.machine.hooks, n, this.lasting(e)), this.cache.set(o, i)), i;
  }
  frame(t, e, n, o, i) {
    const r = this.engine.model, a = this.engine.machine, l = this.viewed(t, i.to), c = t < 0 ? Ja(r, Kh(a, /* @__PURE__ */ new Map([[-1, l]])), -1, 0, o, !1) : tp(r, Kh(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, l]])), t, e, n, o), h = o === "reduced" ? 1 : St(i.p), u = Ae(this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t))).lasting), d = i.from !== i.to && h < 1, f = d ? this.viewed(t, i.from) : l, p = d ? 1 - St(2 * h) : 0, g = d ? St(2 * h - 1) : 1;
    if (d) {
      for (const [m, y] of c.objects) {
        const $ = f.drawn.has(m), v = l.drawn.has(m);
        $ !== v && c.objects.set(m, { ...y, visible: v ? g * y.visible : p, entering: v ? "appear" : "disappear" });
      }
      for (const m of c.open.keys()) {
        const y = f.lasting.openNodes.has(m), $ = l.lasting.openNodes.has(m);
        y !== $ && c.open.set(m, $ ? Ie(St(2 * h)) : 1 - Ie(St(2 * h - 1)));
      }
      c.forms = ac(r, f.lasting, l.lasting, p, g);
    }
    const b = (m) => {
      const y = Ae(f.lasting) === m, $ = Ae(l.lasting) === m;
      return y === $ ? $ ? 1 : 0 : $ ? g : p;
    };
    return c.packets = c.packets.flatMap((m) => {
      const y = b(m.level);
      return y > 0 ? [{ ...m, opacity: m.opacity * y }] : [];
    }), c.common = {
      ...c.common,
      callouts: c.common.callouts.flatMap((m) => {
        const y = f.drawn.has(m.at), $ = l.drawn.has(m.at);
        if (!y && !$) return [];
        const v = d && (!$ || y && h < 0.5), w = d ? v ? p : g : 1;
        if (w <= 0) return [];
        const k = v ? f : l, E = Ae(k.lasting), O = E === u ? void 0 : { key: `open:${E ?? ""}`, frame: { ...c, viewState: k } };
        return [{ ...m, opacity: m.opacity * w, ...O ? { view: O } : {} }];
      })
    }, c.viewState = l, c;
  }
}
function z1(s) {
  const t = s.model, e = new R1(s), n = O1(t);
  return {
    state: (o) => s.state(o),
    order: (o) => n.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => rl(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return E1(t, o, i, r);
        case "edge":
          return T1(t, o, i, r);
        case "group":
          return _1(t, o, i);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => Ae(s.state(o).lasting),
      drawn: (o, i) => e.viewed(o, i).drawn,
      frame: (o, i, r, a, l) => e.frame(o, i, r, a, l)
    }
  };
}
function bp(s, t) {
  return t.frame?.viewState ?? s.state(Math.max(-1, Math.min(s.stepCount - 1, t.step)));
}
function C1(s, t, e) {
  return e <= 0 ? s : e >= 1 ? t : { x: Dt(s.x, t.x, e), y: Dt(s.y, t.y, e), width: Dt(s.width, t.width, e), height: Dt(s.height, t.height, e) };
}
function Jh(s, t, e, n) {
  const o = t.label && t.labelAside ? e === "idle" ? t.label : t.labelAside : null;
  return { id: s, form: "line", points: rc(t.segments, S1), areas: [...o ? [o] : [], ...n] };
}
function A1(s, t, e) {
  const n = s.model, o = bp(s, e), i = o.lasting, r = Ae(i), a = o.drawn, l = [];
  for (const [c, h] of n.levels) {
    const u = t.levels.get(c);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      for (const b of t.parts.get(p) ?? (g ? [g] : [])) l.push({ id: p, form: "body", rect: b, radius: ha.group });
    }
    const d = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const g = o.objects.get(p)?.status ?? "idle";
      if (r !== null && Sn(n, p, i)) {
        const m = t.stubs.get(p)?.get(r);
        m && d.push(Jh(p, m.route, g, [m.nameRect]));
        continue;
      }
      const b = u?.layout.edges.get(p);
      b && u && l.push(Jh(p, ap(b, u.x, u.y), g, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const g = t.rects.get(p);
      if (!g) continue;
      const b = t.frames.get(p);
      if (!b) {
        l.push({ id: p, form: "body", rect: g, radius: ha.node });
        continue;
      }
      const m = St(e.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: C1(g, b.rect, m), radius: Dt(ha.node, $e.radius, m) });
    }
    l.push(...f, ...d);
  }
  return l;
}
function I1(s, t, e) {
  const n = Ae(bp(s, e).lasting);
  if (n === null) return null;
  const o = t.frames.get(n);
  return !o || (e.frame?.open.get(n) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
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
  noteGap: 16,
  noteDot: 3.2,
  textAnchorRoom: 4
};
function vp(s) {
  return Math.max($t.titleMin, Math.min($t.titleMax, s * $t.titleShare - $t.titleX));
}
function P1(s, t, e) {
  return we(s, j.title, vp(t), e).length * j.title.line;
}
function fn(s, t, e) {
  let n = 0;
  for (const o of s) n = Math.max(n, P1(o, t, e));
  return n > 0 ? Math.max(0, $t.titleY + n + $t.titleGap - ht.pad / 2) : 0;
}
function fr(s, t, e) {
  const n = s < e ? e - s : s > t - e ? s - (t - e) : 0;
  return n <= 0 ? 0 : e - Math.sqrt(Math.max(0, e * e - Math.min(n, e) ** 2));
}
function wp(s, t, e, n) {
  const o = s < e ? e - s : s > t - e ? s - (t - e) : 0;
  if (o <= 0) return 0;
  const i = Math.min(1, o / Math.max(1e-6, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - i * i)));
}
function yp(s, t) {
  const e = s - 2 * t.side, n = Math.max(2, Math.round(e / t.bumpWidth));
  return { bumps: n, bw: e / n };
}
function L1(s, t, e) {
  const { bumps: n, bw: o } = yp(t, e);
  if (s <= e.side || s >= t - e.side) return e.base;
  const i = Math.min(n - 1, Math.floor((s - e.side) / o)), r = e.side + (i + 0.5) * o, a = o * e.bumpRadius, l = e.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (s - r) ** 2)));
}
function xp(s, t, e) {
  const n = Math.min(1, Math.abs(s - t / 2) / Math.max(1e-6, t / 2));
  return e * Math.sqrt(Math.max(0, 1 - n * n));
}
function j1(s, t) {
  const { width: e, height: n, spec: o } = s;
  switch (s.shape) {
    case "cylinder":
      return o.capRy + xp(t, e, o.capRy);
    case "pipe":
      return wp(t, e, o.pipeRx, n / 2);
    case "cloud":
      return L1(t, e, o.cloud);
    case "page":
      return Math.max(t < 4 ? fr(t, e, 4) : 0, t - (e - o.fold));
    case "person":
      return 0;
    default:
      return fr(t, e, o.radius);
  }
}
function N1(s, t) {
  const { width: e, height: n, spec: o } = s;
  switch (s.shape) {
    case "cylinder":
      return n - o.capRy + xp(t, e, o.capRy);
    case "pipe":
      return n - wp(t, e, o.pipeRx, n / 2);
    case "cloud":
      return n;
    case "page":
      return n - fr(t, e, 4);
    case "person":
      return n;
    default:
      return n - fr(t, e, o.radius);
  }
}
function W1(s, t, e) {
  const n = [t, e], o = s.width;
  if (s.shape === "cylinder" && o / 2 > t && o / 2 < e && n.push(o / 2), s.shape === "cloud") {
    const i = s.spec.cloud, { bumps: r, bw: a } = yp(o, i);
    for (let l = 0; l <= r; l++) {
      const c = i.side + l * a;
      c > t && c < e && n.push(c);
    }
  }
  return n;
}
function D1(s, t, e) {
  const n = W1(s, Math.min(t, e), Math.max(t, e));
  return { top: Math.max(...n.map((o) => j1(s, o))), bottom: Math.min(...n.map((o) => N1(s, o))) };
}
function kp(s, t, e, n, o = -1 / 0) {
  const i = D1(s, t, e);
  return Math.max(o, (i.top + i.bottom - n) / 2);
}
const $p = { radius: 9, capRy: Pt.capRy, pipeRx: Pt.pipeRx, fold: Pt.fold, cloud: Le };
function G1(s, t, e) {
  return { shape: s.shape, width: t, height: e, spec: $p };
}
function Z1(s, t, e, n) {
  const o = (t - s.width) / 2;
  if (s.centred) return s.textTop + (s.textBottom - s.textTop - n) / 2;
  const i = s.glyph ? Pt.glyph + Pt.glyphGap : 0, r = o + s.textX - i;
  return kp(G1(s, t, e), r, r + i + s.textWidth, n);
}
const cs = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Mp = $p.radius, Qh = 12, Sp = 9, tu = { probe: 6 }, Us = { node: 6, label: 3, glyph: Sp }, eu = { node: 10, edge: 6 }, ko = { body: 1, person: 1, labelPad: 2, reach: 600 }, Gs = 1e5;
function F1(s, t, e) {
  const n = { x: 0, y: 0, width: t, height: e };
  switch (s.shape) {
    case "cylinder": {
      const o = Pt.capRy;
      return {
        body: `M0 ${M(o)}A${M(t / 2)} ${M(o)} 0 0 1 ${M(t)} ${M(o)}V${M(e - o)}A${M(t / 2)} ${M(o)} 0 0 1 0 ${M(e - o)}Z`,
        detail: `M0 ${M(o)}A${M(t / 2)} ${M(o)} 0 0 0 ${M(t)} ${M(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: e - o - 1 },
        badge: { x: t, y: o },
        badgeAlign: "end",
        open: { x: t - 2, y: e - o - 1 },
        ring: n
      };
    }
    case "pipe": {
      const o = Pt.pipeRx;
      return {
        body: `M${M(o)} 0H${M(t - o)}A${M(o)} ${M(e / 2)} 0 0 1 ${M(t - o)} ${M(e)}H${M(o)}A${M(o)} ${M(e / 2)} 0 0 1 ${M(o)} 0Z`,
        detail: `M${M(t - o)} 0A${M(o)} ${M(e / 2)} 0 0 0 ${M(t - o)} ${M(e)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: e - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: t - o * 0.4, y: e - 3 },
        ring: n
      };
    }
    case "person": {
      const o = je, i = t / 2, r = `M${M(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${M(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${M(i + o.headR)} ${o.headCy}Z`, a = M(i - o.shoulderHalf), l = M(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${M(i - o.curveCtrlX)} ${o.shoulderTop} ${M(i)} ${o.shoulderTop}C${M(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Le, i = (e - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${M(o.side)} ${M(e)}H${M(t - o.side)}A${M(i)} ${M(i)} 0 0 0 ${M(t - o.side)} ${M(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * l;
        c += `A${M(l * o.bumpRadius)} ${M(l * o.bumpRadius)} 0 0 0 ${M(u)} ${M(o.base)}`;
      }
      return c += `A${M(i)} ${M(i)} 0 0 0 ${M(o.side)} ${M(e)}Z`, {
        body: c,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: e },
        badge: { x: t - o.side + 4, y: o.base - 2 },
        badgeAlign: "end",
        open: { x: t - o.side + 2, y: e },
        ring: n
      };
    }
    case "page": {
      const o = Pt.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${M(t - o)}L${M(t)} ${M(o)}V${M(e - 4)}A4 4 0 0 1 ${M(t - 4)} ${M(e)}H4A4 4 0 0 1 0 ${M(e - 4)}Z`,
        detail: `M${M(t - o)} 0V${M(o)}H${M(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: e },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        open: { x: t, y: e },
        ring: n
      };
    }
    default:
      return { body: Ot(0, 0, t, e, Mp), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: e }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: e }, ring: n };
  }
}
function H1(s, t) {
  const e = s.ring, n = e.x + e.width / 2, o = e.y + e.height / 2, i = (e.width + 2 * t) / Math.max(1, e.width), r = (e.height + 2 * t) / Math.max(1, e.height);
  return { d: s.body, transform: `translate(${M(n)} ${M(o)}) scale(${M(i)} ${M(r)}) translate(${M(-n)} ${M(-o)})` };
}
class B1 {
  constructor(t, e, n, o, i, r, a, l) {
    this.id = n, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = F1(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = x(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": n, transform: ne(o.x, o.y) }, e);
    const c = x(t, "g", {}, this.root);
    this.rings = new ye(t, c), this.fill = x(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = x(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = x(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = x(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: l }, this.root), this.paths.detail && (this.detail = x(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: x(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? x(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = x(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = sp(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = x(t, "g", {}, this.root), this.labels = [0, 1].map(() => new Ht(t, this.labelGroup, "rv-label", j.label, r.measure)), a && (this.prefix = new Ht(t, this.root, "rv-frame-prefix", j.frameTitle, r.measure)), this.subGroup = x(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Ht(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = _k(t), this.root.appendChild(this.open), C(this.open, "transform", ne(this.paths.open.x, this.paths.open.y))), this.mark = new le(t, this.root, He, (u, d) => ({ element: Be(u, d), dots: [] })), a && (this.openMark = new le(t, this.root, He, (u, d) => ({ element: Be(u, d), dots: [] }))), this.status = new le(t, this.root, Ve, (u, d) => d === "idle" ? null : js(u, d)), this.badge = new rs(t, this.root, r);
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
  lines(t, e) {
    if (t === null) return 0;
    const n = `${e ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(n);
    return o === void 0 && (o = we(t, e ? this.box.subStyle : j.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(n, o)), o;
  }
  textTop(t, e) {
    const n = dp(this.lines(t, !1), this.lines(e, !0), this.box.subStyle);
    return this.box.centred ? this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - n) / 2 : Z1(this.box, this.rect.width, this.rect.height, n);
  }
  morphRect(t) {
    const e = this.local;
    return !e || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Dt(0, e.x, t), y: Dt(0, e.y, t), width: Dt(this.rect.width, e.width, t), height: Dt(this.rect.height, e.height, t) };
  }
  draw(t, e, n, o, i) {
    const r = qt(t), a = t.visible * r;
    if (this.shown = a, I(this.root, a), a <= 0) return;
    const l = this.local ? St(e) : 0;
    this.openShown = this.open ? 1 - l : 0;
    const c = this.box.shape === "person" ? ko.person : ko.body;
    I(this.light, St(i * (1 - l) * c / Math.max(r, 1e-3)));
    const h = this.box, u = kt(t.status, "off"), d = kt(t.status, "error"), f = kt(t.mark, "removed"), p = this.morphRect(l), g = Ot(p.x, p.y, p.width, p.height, Dt(Mp, $e.radius, l));
    if (this.openFill) {
      C(this.openFill, "d", g);
      for (const J of this.outlines) J.open && C(J.open, "d", g);
    }
    const b = l > 0 ? 1 : 0;
    I(this.fill, (1 - u) * (1 - b)), this.openFill && I(this.openFill, b), C(this.hatch, "d", l > 0.5 ? g : this.paths.body), I(this.hatch, d), this.detail && I(this.detail, 1 - l), vt(t.mark).forEach(([J, xt], it) => {
      const ct = this.outlines[it];
      if (ct) {
        if (ct.mark !== J) {
          ct.mark = J;
          const A = `rv-outline${J ? ` rv-m-${J}` : ""}`;
          C(ct.closed, "class", A), ct.open && C(ct.open, "class", A);
        }
        I(ct.closed, xt * (ct.open ? 1 - b : 1)), ct.open && I(ct.open, xt * b);
      }
    });
    const m = h.centred ? "middle" : "start";
    vt(t.label).forEach(([J, xt], it) => {
      const ct = this.labels[it];
      ct && (ct.set(J, { x: 0, y: 0, anchor: m, width: h.textWidth, line: j.label.line }), ct.opacity(xt), ct.strike(f), ct.fill(u > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(u * 100)}%, var(--rv-text))` : null));
    });
    const y = this.textTop(t.label.to, t.sublabel.to), $ = h.textX + this.dx;
    let v = $, w = y, k = 1;
    const E = j.frameTitle.size / j.label.size, O = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * E, R = this.local, T = R ? R.y + $e.title / 2 : 0, z = R ? R.x + $e.padX + $e.statusGap + $e.textGap : 0, P = o ? `${o}${dr}` : "", W = P ? this.env.measure.width(P, j.frameTitle) : 0;
    if (R && this.frame) {
      const J = Math.max(1, this.lines(t.label.to, !1)), xt = z + W + (h.centred ? O / 2 : 0), it = R.y + (this.frame.title - J * j.label.line * E) / 2;
      v = Dt($, xt, l), w = Dt(y, it, l), k = Dt(1, E, l);
    }
    C(this.labelGroup, "transform", ne(v, w, k)), this.kind && (C(this.kind, "transform", ne($ - Pt.glyph - Pt.glyphGap, y + j.label.line / 2 - Pt.glyph / 2)), I(this.kind, 1 - l));
    const N = y + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * j.label.line + Pt.subGap);
    vt(t.sublabel).forEach(([J, xt], it) => {
      const ct = this.subs[it];
      ct && (ct.set(J, { x: $, y: N, anchor: m, width: h.textWidth, line: h.subStyle.line }), ct.opacity(xt * (1 - l)));
    });
    const ot = St(2 * l - 1);
    if (this.prefix && R && (this.prefix.set(P || null, { x: p.x + (z - R.x), y: p.y + ($e.title - j.frameTitle.line) / 2, anchor: "start", width: 1e5, line: j.frameTitle.line }), this.prefix.opacity(ot)), this.rule && this.frame) {
      const J = p.y + this.frame.title;
      C(this.rule, "x1", p.x), C(this.rule, "x2", p.x + p.width), C(this.rule, "y1", J), C(this.rule, "y2", J), I(this.rule, ot);
    }
    const U = this.paths;
    this.open && I(this.open, 1 - l);
    const q = R ? { x: R.x + $e.padX + Sp - 1, y: T } : U.status;
    this.status.draw(t.status, { x: Dt(U.status.x, q.x, l), y: Dt(U.status.y, q.y, l), scale: 1 }, n);
    const rt = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * k, Q = h.centred ? v + rt / 2 : v + rt, lt = St(2 * l - 1);
    l > 0 && this.openMark ? (this.mark.draw(t.mark, { x: U.mark.x, y: U.mark.y, scale: 1 }, 0), I(this.mark.group, St(1 - 2 * l)), this.openMark.draw(t.mark, { x: Q + $e.markGap, y: w + j.label.line * k / 2, scale: 1 }, 0), I(this.openMark.group, lt)) : (this.mark.draw(t.mark, { x: U.mark.x, y: U.mark.y, scale: 1 }, 0), I(this.mark.group, 1), this.openMark && I(this.openMark.group, 0));
    const Y = R ? { x: R.x + R.width - $e.badgeInset, y: T } : U.badge;
    this.badge.draw(t.badge, { x: Dt(U.badge.x, Y.x, l), y: Dt(U.badge.y, Y.y, l), scale: 1, align: l > 0.5 ? "end" : U.badgeAlign }), this.rings.draw(t.pulses, (J) => l > 0 ? { d: Ot(p.x - J, p.y - J, p.width + 2 * J, p.height + 2 * J, $e.radius + J) } : H1(U, J));
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: e } = this.rect;
    return [
      this.status.cover((o) => o === "idle" ? null : Tt.status(o), t, e),
      this.mark.cover(Tt.mark, t, e),
      this.openMark?.cover(Tt.mark, t, e) ?? null,
      this.badge.cover(t, e),
      this.openShown > 0 ? np(t + this.paths.open.x, e + this.paths.open.y, Tt.open) : null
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
    const e = this.paths.ring, n = Math.max(this.box.textWidth, e.width), o = this.box.textTop - ko.labelPad;
    return [
      { x: t.x + e.x, y: t.y + e.y, width: e.width, height: e.height },
      { x: t.x + (t.width - n) / 2, y: t.y + o, width: n, height: t.height - o }
    ];
  }
  maskInto(t, e) {
    if (this.box.shape === "person") {
      for (const n of this.hideRects()) x(t, "rect", { ...n, fill: "black" }, e);
      return;
    }
    x(t, "path", { d: this.paths.body, transform: ne(this.rect.x, this.rect.y), fill: "black" }, e);
  }
  room(t, e) {
    const n = this.hideRects(), o = (a) => n.some((l) => a.x >= l.x - 0.5 && a.x <= l.x + l.width + 0.5 && a.y >= l.y - 0.5 && a.y <= l.y + l.height + 0.5), i = (a) => ({ x: t.x + e.x * a, y: t.y + e.y * a });
    let r = 0;
    for (; r < ko.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < ko.reach && o(i(r + 1)); ) r += 1;
    return r;
  }
  badgeRect(t) {
    if (t === null) return null;
    const e = Kt(t, this.env.measure), n = this.paths.badge;
    return { x: n.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - e : -8), y: this.rect.y + n.y - 9, width: e, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const e of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + e.x - Us.glyph, y: this.rect.y + e.y - Us.glyph, width: 2 * Us.glyph, height: 2 * Us.glyph });
    return t;
  }
}
let V1 = class {
  constructor(t, e, n, o, i) {
    this.id = n, this.rects = o, this.root = x(t, "g", { class: "rv-group", "data-id": n }, e), this.parts = o.map((r) => {
      const a = new ye(t, x(t, "g", {}, this.root)), l = { x: r.x, y: r.y, width: r.width, height: r.height, rx: Qh };
      x(t, "rect", { ...l, class: "rv-group-frame rv-group-fill" }, this.root);
      const c = [0, 1].map(() => ({ el: x(t, "rect", { ...l, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Ht(t, this.root, "rv-group-label", j.groupLabel, i.measure));
      return { rect: r, outlines: c, labels: h, rings: a };
    }), this.mark = new le(t, this.root, He, (r, a) => ({ element: Be(r, a), dots: [] })), this.badge = new rs(t, this.root, i);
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
    return this.shown <= 0 ? [] : [this.mark.cover(Tt.mark), this.badge.cover()].filter((t) => t !== null);
  }
  titleRects() {
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, cs.padX * 2 + this.titleWidth + 2 * cs.markGap), height: cs.height }));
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
    const e = t.visible * qt(t);
    if (this.shown = e, I(this.root, e), e <= 0) return;
    const n = kt(t.mark, "removed");
    for (const r of this.parts) {
      vt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, C(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), I(u.el, c));
      }), vt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: r.rect.x + cs.padX, y: r.rect.y + cs.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * cs.padX), line: j.groupLabel.line }), u.opacity(c), u.strike(n), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (l) => ({ d: Ot(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, Qh + l) }));
    }
    const o = this.rect, i = o.y + cs.top + j.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + cs.padX + this.titleWidth + cs.markGap, y: i, scale: cs.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - cs.badgeInset, y: i, scale: 1, align: "end" });
  }
};
class U1 {
  constructor(t, e, n, o, i, r) {
    this.stub = n, this.line = new hc(t, e, n.edge, n.route, o, i, r, "rv-edge rv-stub"), this.name = new Ht(t, this.line.extra, "rv-stub-name", Zo, r.measure);
  }
  stub;
  line;
  name;
  draw(t, e, n) {
    this.line.draw(t, 0, e), !(e * t.visible <= 0) && this.name.set(n, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: Zo.line });
  }
}
class X1 {
  constructor(t, e, n) {
    this.env = n, this.holder = x(t, "g", {}, e), this.root = x(t, "g", { class: "rv-packet" }, this.holder), this.halo = x(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = x(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = x(t, "path", { class: "rv-packet-cross" }, this.root), this.text = x(t, "text", { "text-anchor": "middle", y: Re(j.packet.size) }, this.root);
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
  hideIn(t, e, n, o) {
    if (this.maskKey === t) return;
    this.maskKey = t;
    const i = this.holder.ownerDocument;
    this.mask?.remove();
    const r = x(i, "mask", { id: n, maskUnits: "userSpaceOnUse", x: -Gs, y: -Gs, width: 2 * Gs, height: 2 * Gs }, e);
    x(i, "rect", { x: -Gs, y: -Gs, width: 2 * Gs, height: 2 * Gs, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, C(this.holder, "mask", `url(#${n})`);
  }
  hide() {
    I(this.root, 0), this.clearMask(), C(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, C(this.holder, "mask", null));
  }
  setup(t, e) {
    if (this.tone === t && this.label === e) return;
    this.tone = t, this.label = e, C(this.root, "class", `rv-packet rv-packet-${t}`);
    const n = t === "error" ? Te.errorRoom : 0, o = Te.height, i = uc(e, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = Te.dotWidth / 2;
    this.half = { x: r, y: e === null ? t === "event" ? r : a : o / 2 };
    let l;
    if (t === "event") {
      const c = e === null ? r : 7;
      l = e === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + c} ${-o / 2}H${r - c}L${r} 0L${r - c} ${o / 2}H${-r + c}Z`;
    } else {
      const c = e === null ? Math.min(r, a) : o / 2;
      l = Ot(-r, -(e === null ? a : o / 2), i, e === null ? 2 * a : o, c);
    }
    if (C(this.shape, "d", l), C(this.halo, "d", l), C(this.text, "x", n / 2), this.text.textContent = e ?? "", t === "error") {
      const c = -r + 9;
      C(this.cross, "d", `M${M(c - 2.6)} -2.6L${M(c + 2.6)} 2.6M${M(c + 2.6)} -2.6L${M(c - 2.6)} 2.6`), I(this.cross, 1);
    } else I(this.cross, 0);
  }
}
class Y1 {
  constructor(t, e, n, o) {
    this.owner = n, this.index = o, this.root = x(t, "g", { class: "rv-level" }, e), this.groups = x(t, "g", {}, this.root), this.edges = x(t, "g", {}, this.root), this.nodes = x(t, "g", {}, this.root), this.frames = x(t, "g", {}, this.root), this.stubs = x(t, "g", {}, this.root), this.packets = x(t, "g", {}, this.root);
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
function q1(s, t, e) {
  const n = t.x + Te.halo, o = t.y + Te.halo, i = { x: s.x - n, y: s.y - o, width: 2 * n, height: 2 * o }, r = yk(i, e);
  return r.length === 1 && r[0] === i ? [{ rect: i, radius: o }] : r.map((a) => ({ rect: a, radius: 0 }));
}
function zi(s) {
  return Number(s.slice(s.indexOf(":") + 1));
}
class K1 {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document;
    this.model = t.model, this.aspect = Yh(e.aspect), this.layout = mp(t.model, e.measure, this.aspect), this.element = x(n, "g", { class: "rv-scene rv-flow" });
    const o = x(n, "defs", {}, this.element);
    this.defs = o;
    const i = `${e.idPrefix}-hatch`;
    this.pattern = x(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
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
  buildLevel(t, e) {
    const n = this.model.level(t);
    if (!n) return;
    const o = this.env.document, i = new Y1(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const l of n.groups) {
      const c = this.layout.rects.get(l), h = this.layout.parts.get(l) ?? (c ? [c] : []);
      h.length > 0 && this.groups.set(l, new V1(o, i.groups, l, h, this.env));
    }
    for (const l of n.edges) {
      const c = r?.layout.edges.get(l), h = this.model.get(l);
      if (!c || !h || !r) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(l);
      this.edges.set(l, new hc(o, i.edges, l, ap(c, r.x, r.y), u, d, this.env));
      const f = this.layout.stubs.get(l);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [g, b] of f) p.set(g, new U1(o, i.stubs, b, u, d, this.env));
        this.stubs.set(l, p);
      }
    }
    const a = [];
    for (const l of n.nodes) {
      const c = this.layout.rects.get(l), h = this.layout.nodes.get(l);
      if (!c || !h) continue;
      const u = this.layout.frames.get(l) ?? null;
      this.nodes.set(l, new B1(o, u ? i.frames : i.nodes, l, c, h, this.env, u, e)), u && a.push(l);
    }
    for (const l of a) this.buildLevel(l, e);
  }
  fits(t) {
    return Yh(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  frameBounds(t) {
    return this.layout.frames.get(t)?.bounds ?? this.layout.rects.get(t) ?? this.layout.top;
  }
  rectOf(t, e) {
    const n = this.model.get(t);
    if (!n) return;
    const o = Ae(e.lasting);
    if (n.type === "node") {
      if (t === o) return this.frameBounds(t);
      const a = this.layout.rects.get(t);
      return a ? gt(a, eu.node) : void 0;
    }
    if (n.type === "group") return this.layout.rects.get(t);
    if (o !== null && Sn(this.model, t, e.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(e.objects.get(t)?.status);
    return gt(ie([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), eu.edge);
  }
  bounds(t, e) {
    const n = e.frame?.viewState ?? this.state(e.step);
    if (t.kind === "all") {
      const r = Ae(n.lasting);
      return { rect: r !== null ? this.frameBounds(r) : this.layout.top, scale: 1 };
    }
    if (t.kind === "open") return { rect: this.frameBounds(t.id), scale: 1 };
    const o = [], i = new Set(t.ids);
    for (const r of t.ids) {
      const a = this.rectOf(r, n);
      a && o.push(a);
    }
    for (const r of this.edges.keys()) {
      const a = this.model.get(r)?.ends;
      if (i.has(r) || !a || !i.has(a[0]) || !i.has(a[1]) || !n.drawn.has(r)) continue;
      const l = this.rectOf(r, n);
      l && o.push(l);
    }
    return o.length === 0 ? this.bounds({ kind: "all" }, e) : { rect: ie(o), scale: 1 };
  }
  anchor(t, e) {
    const n = this.model.get(t);
    if (!n) return;
    const o = e.frame?.viewState ?? this.state(e.step), i = Ae(o.lasting);
    if (n.type === "edge") {
      if (i !== null && Sn(this.model, t, o.lasting)) {
        const c = this.stubs.get(t)?.get(i);
        if (!c) return;
        const h = c.line.labelRect(o.objects.get(t)?.status), u = c.stub.route.mid;
        return h ? gt(h, $t.textAnchorRoom) : { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const r = this.edges.get(t);
      if (!r) return;
      const a = r.geometry.mid, l = r.labelRect(o.objects.get(t)?.status);
      return l ? gt(l, $t.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (n.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === i) {
      const r = this.layout.frames.get(t);
      if (r) return { x: r.rect.x, y: r.rect.y, width: r.rect.width, height: r.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t, e) {
    const n = e?.frame?.viewState ?? this.state(t), o = Ae(n.lasting), i = `${String(t)}|${o ?? ""}`, r = this.obstacleCache.get(i);
    if (r) return r;
    const a = [], l = [];
    for (const [h, u] of this.nodes) {
      if (!n.drawn.has(h)) continue;
      const d = n.objects.get(h);
      if (h === o && u.frame) {
        a.push({ x: u.frame.rect.x, y: u.frame.rect.y, width: u.frame.rect.width, height: u.frame.title });
        continue;
      }
      a.push(gt(u.rect, Us.node));
      const f = u.badgeRect(d?.badge ?? null);
      f && a.push(gt(f, 2)), a.push(...u.cornerRects());
    }
    for (const [h, u] of this.groups)
      n.drawn.has(h) && a.push(...u.titleRects());
    for (const [h, u] of this.edges) {
      if (!n.drawn.has(h)) continue;
      const d = n.objects.get(h)?.status;
      if (o !== null && Sn(this.model, h, n.lasting)) {
        const p = this.stubs.get(h)?.get(o);
        if (!p) continue;
        const g = p.line.labelRect(d);
        g && a.push(gt(g, Us.label)), a.push(gt(p.stub.nameRect, Us.label)), l.push(p.line.geometry.samples);
        continue;
      }
      const f = u.labelRect(d);
      f && a.push(gt(f, Us.label)), l.push(u.geometry.samples.filter((p, g, b) => g % 4 === 0 || g === b.length - 1));
    }
    for (const h of n.moment.packets) {
      const u = uc(h.label, h.tone, this.env.measure), d = this.trackFor(t, `packet:${String(h.index)}`, h.hops, u);
      if (d)
        for (const f of d.hops) {
          const p = Math.max(8, u / 2);
          for (let g = f.lo; g <= f.hi + 0.01; g += p) {
            const b = f.line.at(f.line.length > 0 ? g / f.line.length : 0).point;
            a.push({ x: b.x - u / 2, y: b.y - Te.height / 2, width: u, height: Te.height });
          }
        }
    }
    const c = { rects: a, lines: l };
    return this.obstacleCache.set(i, c), c;
  }
  trackFor(t, e, n, o) {
    const i = `${String(t)}|${e}|${String(o)}`;
    if (this.tracks.has(i)) return this.tracks.get(i) ?? null;
    const r = [];
    let a = 0;
    const l = Te.height;
    for (const f of n) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const g = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), b = new jn(g), m = b.length, y = (k, E) => {
        const O = b.at(k / Math.max(1, m)).point, R = b.at(E / Math.max(1, m)).point, T = Math.hypot(R.x - O.x, R.y - O.y) || 1;
        return { x: (R.x - O.x) / T, y: (R.y - O.y) / T };
      }, $ = (k) => Math.abs(k.x) * (o / 2) + Math.abs(k.y) * (l / 2) + Te.clear;
      let v = $(y(0, Math.min(m, tu.probe))), w = m - $(y(m, Math.max(0, m - tu.probe)));
      w < v && (v = m / 2, w = m / 2), r.push({ line: b, lo: v, hi: w, start: a }), a += w - v;
    }
    const c = n.length > 0 ? [n[0]?.from ?? "", ...n.map((f) => f.to)] : [], h = [];
    for (const f of new Set(c)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const u = Mk({
      path: c,
      lines: r.map((f) => f.line.points),
      width: o,
      height: l,
      room: (f, p, g) => this.nodes.get(f)?.room(p, g) ?? 0
    }), d = { hops: r, total: a, width: o, passage: u, nodes: h };
    return this.tracks.set(i, d), d;
  }
  placePacket(t, e) {
    const n = t.hops[t.hops.length - 1];
    if (!n) return null;
    if (e.still || !t.passage) {
      const i = n.hi;
      return { point: n.line.at(n.line.length > 0 ? i / n.line.length : 0).point, opacity: e.opacity, lights: /* @__PURE__ */ new Map() };
    }
    const o = Ok(t.passage, e.fraction, e.lead, e.tail);
    return { point: o.point, opacity: o.opacity * e.opacity, lights: o.lights };
  }
  prefixOf(t, e) {
    return this.model.ancestors(t).map((n) => e.objects.get(n)?.label.to ?? this.model.get(n)?.label ?? n).join(dr);
  }
  draw(t, e) {
    Math.abs(e.zoom - this.zoom) < 2e-3 || (this.zoom = e.zoom, C(this.pattern, "patternTransform", `scale(${M(1 / Math.max(0.05, e.zoom))}) rotate(45)`));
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
    const n = /* @__PURE__ */ new Map(), o = [], i = /* @__PURE__ */ new Set();
    for (const r of [...t.packets, ...t.landings]) {
      const a = this.levels.get(r.level);
      if (!a) continue;
      let l = a.packetViews.get(r.key);
      if (!l) {
        l = new X1(this.env.document, a.packets, this.env);
        const u = zi(r.key), d = [...a.packetViews].filter(([f]) => zi(f) > u).sort((f, p) => zi(f[0]) - zi(p[0]))[0];
        d && a.packets.insertBefore(l.holder, d[1].holder), a.packetViews.set(r.key, l);
      }
      l.setup(r.tone, r.label);
      const c = this.trackFor(t.step, r.key, r.hops, l.width), h = c ? this.placePacket(c, r) : null;
      if (!(!c || !h)) {
        for (const [u, d] of h.lights) n.set(u, Math.max(n.get(u) ?? 0, d));
        h.opacity <= 0 || (r.still ? l.clearMask() : l.hideIn(`${String(t.step)}|${r.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${r.key.replace(/[^\w-]/g, "-")}`, c.nodes), o.push({ view: l, point: h.point, opacity: h.opacity, level: r.level, hidden: c.nodes.filter((u) => u.isPerson()).flatMap((u) => u.hideRects()) }));
      }
    }
    for (const [r, a] of this.nodes) {
      const l = t.objects.get(r);
      l && a.draw(l, t.open.get(r) ?? 0, t.busyPhase, a.frame ? this.prefixOf(r, t) : "", n.get(r) ?? 0);
    }
    for (const [r, a] of this.levels)
      r !== null && C(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: l } of o)
      C(r.holder, "visibility", null), C(r.root, "transform", ne(a.x, a.y)), I(r.root, l), i.add(r);
    for (const r of this.levels.values()) for (const a of r.packetViews.values()) i.has(a) || a.hide();
    this.drawnCovers = this.collectCovers(t, o);
  }
  collectCovers(t, e) {
    const n = [];
    for (const o of this.groups.values()) n.push(...o.covers());
    for (const o of this.edges.values()) n.push(...o.covers());
    for (const o of this.stubs.values()) for (const i of o.values()) n.push(...i.line.covers());
    for (const o of this.nodes.values()) n.push(...o.covers());
    for (const o of e)
      o.level !== null && !((t.open.get(o.level) ?? 0) > 0) || n.push(...q1(o.point, o.view.half, o.hidden));
    return n;
  }
  covers() {
    return this.drawnCovers;
  }
  shapes(t) {
    return A1(this.engine, this.layout, t).map((e) => {
      if (e.form !== "body") return e;
      const n = this.nodes.get(e.id);
      if (!n || e.rect.width !== n.rect.width || e.rect.height !== n.rect.height) return e;
      const o = n.outline();
      return o ? { ...e, outline: o } : e;
    });
  }
  back(t) {
    return I1(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class J1 {
  constructor(t) {
    this.scene = t, this.model = new ic(t), this.machine = new We(this.model.index, t.steps, Jf(this.model)), this.selection = z1(this);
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
  frame(t, e, n, o) {
    return t < 0 ? Ja(this.model, this.machine, -1, 0, o, !1) : tp(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return Ja(this.model, this.machine, t, e, n, !0);
  }
  createView(t) {
    return new K1(this, t);
  }
}
const $o = /* @__PURE__ */ new Map(), Q1 = 64;
function t$(s) {
  const t = JSON.stringify(s), e = $o.get(t);
  if (e) return e;
  const n = e$(s);
  if ($o.size >= Q1) {
    const o = $o.keys().next().value;
    o !== void 0 && $o.delete(o);
  }
  return $o.set(t, n), n;
}
function su(s, t, e) {
  const n = ht.minText / fp;
  return {
    width: (s * n + 2 * ht.pad) / ht.width * Ce.width,
    height: (t * n + 2 * ht.pad + e) / ht.height * Ce.height
  };
}
function e$(s) {
  const t = new ic(s), e = mp(t, Rn, il), n = fn(s.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ht.width, Rn), o = (d) => Math.max(d.width / Ce.width, d.height / Ce.height);
  let i = su(e.top.width, e.top.height, n), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of s.steps) if (typeof d.open == "string") for (const f of [...t.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = e.frames.get(d);
    if (!f) continue;
    const p = su(f.bounds.width, f.bounds.height, n);
    o(p) > o(i) && (i = p, r = `the inside of "${d}"`);
  }
  const l = [...t.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), c = l.length > 0 ? ` (the longest: ${Ct(l)})` : "", u = [...t.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${c}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Ko(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function s$(s) {
  return Ko({ ...s, id: s.id ?? Uf(s.from, s.to), style: s.style ?? "sync" });
}
function n$(s) {
  return Ko({ ...s });
}
function o$(s) {
  const { inside: t, ...e } = s, n = Ko({ ...e });
  return t && (n.inside = Op(t)), n;
}
function Op(s) {
  return {
    direction: s.direction ?? "right",
    nodes: s.nodes.map(o$),
    edges: (s.edges ?? []).map(s$),
    groups: (s.groups ?? []).map(n$)
  };
}
function i$(s) {
  const { send: t, ...e } = s, n = Ko({ ...e });
  return t && (n.send = t.map((o) => Ko({ ...o, tone: o.tone ?? "request" }))), n;
}
function r$(s) {
  const t = Op(s), e = {
    version: 1,
    template: "flow",
    title: s.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: s.steps.map(i$)
  };
  return s.id !== void 0 && (e.id = s.id), s.summary !== void 0 && (e.summary = s.summary), e;
}
const Ep = [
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
], a$ = ["sync", "async", "data"], Tp = ["right", "down"], l$ = ["request", "response", "event", "data", "error"], _p = Nt({
  id: Vt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: fe,
  to: fe,
  label: re.optional(),
  style: Ne(a$).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: be().optional(),
  ...oe
}), Rp = Nt({
  id: Vt,
  label: re,
  hidden: be().optional(),
  ...oe
}), zp = Nt({
  id: Vt,
  kind: Ne(Ep),
  label: re,
  sublabel: Pn.optional(),
  group: Vt.optional().describe("Id of a group on the same level"),
  hidden: be().optional(),
  get inside() {
    return c$.optional();
  },
  ...oe
}), c$ = Nt({
  direction: Ne(Tp).optional(),
  get nodes() {
    return yt(zp).min(1).max(et.nodesPerLevel.hard);
  },
  edges: yt(_p).max(et.edgesPerLevel.hard).optional(),
  groups: yt(Rp).max(et.groupsPerLevel.hard).optional()
}), h$ = Nt({
  path: yt(fe).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Jt().min(1).max(et.packetLabel.hard).optional(),
  tone: Ne(l$).optional(),
  with: co("previous").optional().describe("Start together with the packet before it")
}), u$ = {
  direction: Ne(Tp).optional(),
  nodes: yt(zp).min(1).max(et.nodesPerLevel.hard),
  edges: yt(_p).max(et.edgesPerLevel.hard).optional(),
  groups: yt(Rp).max(et.groupsPerLevel.hard).optional()
}, d$ = {
  send: yt(h$).max(et.packetsPerStep.hard).optional(),
  open: Jt().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, f$ = cn("flow", u$, d$), p$ = 3, g$ = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${p$ * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${j.packet.size}px; font-weight: ${j.packet.weight}; }
`, m$ = hn({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: f$,
  css: g$,
  normalise: r$,
  check: (s, t, e) => {
    vk(s, t, e);
  },
  size: (s) => t$(s),
  engine: (s) => new J1(s)
}), b$ = [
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
], v$ = [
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
], w$ = 0.63;
function nu(s) {
  const t = /* @__PURE__ */ new Map();
  let e = 0;
  for (const [n, o] of s) {
    for (const i of o) t.set(i, n);
    e = Math.max(e, n);
  }
  return { widths: t, widest: e };
}
const ou = { regular: nu(b$), bold: nu(v$) }, iu = {
  width(s, t) {
    if (t.family === "mono") return s.length * t.size * w$;
    const { widths: e, widest: n } = t.weight >= 600 ? ou.bold : ou.regular;
    let o = 0;
    for (const i of s) o += e.get(i) ?? n;
    return o * t.size;
  }
}, At = {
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
}, Cp = {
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
}, pr = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function y$(s) {
  switch (s) {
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
const Ap = {
  normal: { minWidth: At.minWidth, maxText: At.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, x$ = 9;
function k$(s, t) {
  const e = x$ + At.badgeGap;
  switch (s) {
    case "cylinder":
      return t - 8 + 2 + e;
    case "pipe":
      return t - 4.4 + At.pipeRx * 0.7 + e;
    case "person":
      return 2 * (t + Cp.badgeDx - 16);
    case "cloud":
      return t + pr.side - 8 + pr.side + 8 + e;
    case "page":
      return t + At.fold - 8 + e;
    default:
      return t - 8 + e;
  }
}
function $$(s, t, e, n = Ap.normal, o = []) {
  const i = y$(s);
  let r = 0, a = 1;
  for (const $ of t) {
    let v = we($, j.label, n.maxText, e);
    for (let w = 1; v.length > At.maxLines && w <= At.widen; w++) v = we($, j.label, n.maxText * (1 + w / At.widen), e);
    a = Math.max(a, v.length), r = Math.max(r, Os(v, j.label, e));
  }
  r = Math.ceil(r);
  const l = a * j.label.line, c = i !== "person", h = c ? At.glyph + At.glyphGap : 0;
  let u = At.padX, d = At.padX, f = At.padY, p = At.padY;
  i === "cylinder" ? (f = At.capRy * 2 + 7, p = 9) : i === "pipe" ? (u = At.pipeRx * 2 + 6, d = At.pipeRx + 12) : i === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : i === "page" ? d = At.padX + 4 : i === "person" && (f = 8 + At.figure + 6, p = 6, u = 8, d = 8);
  const g = Math.max(0, ...o.map(($) => Kt($, e)));
  g > 0 && (i === "box" || i === "page") && (f = Math.max(f, At.badgeClear)), g > 0 && i === "pipe" && (f = Math.max(f, At.pipeBadgeClear));
  let b = u + h + r + d, m = f + l + p;
  i === "person" ? b = Math.max(b, At.personWidth) : b = Math.max(b, n.minWidth), g > 0 && (b = Math.max(b, Math.ceil(k$(i, g)))), i !== "person" && (m = Math.max(m, At.minHeight + (i === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, m = Math.ceil(m / 2) * 2;
  const y = i === "person" ? (b - r) / 2 : u + (b - u - d - h - r) / 2;
  return {
    shape: i,
    kind: s,
    width: b,
    height: m,
    glyph: c,
    textX: i === "person" ? b / 2 : y + h,
    textTop: f,
    textBottom: m - p,
    textWidth: r,
    centred: i === "person",
    badged: g > 0
  };
}
function Ip(s) {
  const t = s.width, e = s.height, n = { x: 0, y: 0, width: t, height: e };
  switch (s.shape) {
    case "cylinder": {
      const o = At.capRy;
      return {
        body: `M0 ${M(o)}A${M(t / 2)} ${M(o)} 0 0 1 ${M(t)} ${M(o)}V${M(e - o)}A${M(t / 2)} ${M(o)} 0 0 1 0 ${M(e - o)}Z`,
        detail: `M0 ${M(o)}A${M(t / 2)} ${M(o)} 0 0 0 ${M(t)} ${M(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: e - o - 1 },
        badge: { x: t, y: o },
        badgeAlign: "end",
        ring: n
      };
    }
    case "pipe": {
      const o = At.pipeRx;
      return {
        body: `M${M(o)} 0H${M(t - o)}A${M(o)} ${M(e / 2)} 0 0 1 ${M(t - o)} ${M(e)}H${M(o)}A${M(o)} ${M(e / 2)} 0 0 1 ${M(o)} 0Z`,
        detail: `M${M(t - o)} 0A${M(o)} ${M(e / 2)} 0 0 0 ${M(t - o)} ${M(e)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: e - 3 },
        badge: { x: t - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: n
      };
    }
    case "person": {
      const o = Cp, i = t / 2, r = `M${M(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${M(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${M(i + o.headR)} ${o.headCy}Z`, a = M(i - o.shoulderHalf), l = M(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${M(i - o.curveCtrlX)} ${o.shoulderTop} ${M(i)} ${o.shoulderTop}C${M(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = pr, i = (e - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${M(o.side)} ${M(e)}H${M(t - o.side)}A${M(i)} ${M(i)} 0 0 0 ${M(t - o.side)} ${M(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = t - o.side - (h + 1) * l;
        c += `A${M(l * o.bumpRadius)} ${M(l * o.bumpRadius)} 0 0 0 ${M(u)} ${M(o.base)}`;
      }
      return c += `A${M(i)} ${M(i)} 0 0 0 ${M(o.side)} ${M(e)}Z`, {
        body: c,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: e },
        badge: { x: t - o.side, y: 0 },
        badgeAlign: "end",
        ring: n
      };
    }
    case "page": {
      const o = At.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${M(t - o)}L${M(t)} ${M(o)}V${M(e - 4)}A4 4 0 0 1 ${M(t - 4)} ${M(e)}H4A4 4 0 0 1 0 ${M(e - 4)}Z`,
        detail: `M${M(t - o)} 0V${M(o)}H${M(t)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: e },
        badge: { x: t - o, y: 0 },
        badgeAlign: "end",
        ring: n
      };
    }
    default:
      return { body: Ot(0, 0, t, e, At.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: e }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: n };
  }
}
const M$ = { radius: At.radius, capRy: At.capRy, pipeRx: At.pipeRx, fold: At.fold, cloud: pr };
function S$(s, t) {
  if (s.centred) return s.textTop + (s.textBottom - s.textTop - t) / 2;
  const e = s.glyph ? At.glyph + At.glyphGap : 0, n = s.textX - e, o = s.badged ? Ip(s).badge.y + _e.height / 2 : 0;
  return kp({ shape: s.shape, width: s.width, height: s.height, spec: M$ }, n, n + e + s.textWidth, t, o);
}
const Ui = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, ke = {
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
}, O$ = [60, 80, 110, 150, 200, 260], Ci = 10, E$ = Math.min(j.label.size, j.edgeLabel.size), gr = ht.minText / E$, ru = 1.25, al = 16 / 9, T$ = 0.95, _$ = 0.99;
function au(s) {
  const t = Math.round(Math.log(Math.max(0.05, s) / al) / Math.log(ru));
  return al * ru ** Math.max(-8, Math.min(8, t));
}
function Xi(s, t) {
  const e = /* @__PURE__ */ new Set(), n = s.get(t)?.label;
  typeof n == "string" && e.add(n);
  for (const o of s.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && e.add(i);
  }
  return [...e];
}
function R$(s, t) {
  return s.get(t)?.change !== null || s.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
}
function z$(s, t) {
  return s.scene.steps.some((e) => {
    const n = e.set?.[t]?.status;
    return typeof n == "string" && n !== "idle";
  });
}
function C$(s, t, e, n) {
  let o = 0, i = 1;
  for (const l of Xi(s, t)) {
    const c = we(l, j.edgeLabel, e, n);
    i = Math.max(i, c.length), o = Math.max(o, Os(c, j.edgeLabel, n));
  }
  const r = R$(s, t) ? ke.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * j.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: z$(s, t) ? ke.statusRoom : 0 };
}
function Ai(s, t) {
  return [s, { x: s.x + (t.x - s.x) / 3, y: s.y + (t.y - s.y) / 3 }, { x: s.x + 2 * (t.x - s.x) / 3, y: s.y + 2 * (t.y - s.y) / 3 }, t];
}
function lu(s, t, e) {
  return [s, { x: s.x + (t.x - s.x) * 0.5523, y: s.y + (t.y - s.y) * 0.5523 }, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, e];
}
function cu(s, t) {
  return ke.loopWidth + ke.loopLabelGap + s.statusRoom + s.width + t;
}
function A$(s, t) {
  return s ? Math.max(ke.loopHeight, t.height) : t.statusRoom + t.height + ke.labelGap;
}
const I$ = [
  { name: "narrow", gap: Ui.narrowGap, pad: ke.narrowPad },
  { name: "compact", gap: Ui.compactGap, pad: ke.pad },
  { name: "normal", gap: Ui.gap, pad: ke.pad }
];
function ua(s, t) {
  const e = /* @__PURE__ */ new Set();
  for (const n of s.scene.steps) {
    const o = n.set?.[t]?.badge;
    typeof o == "string" && e.add(o);
  }
  return [...e];
}
function P$(s, t, e, n, o) {
  const i = /* @__PURE__ */ new Map(), r = (l, c) => {
    n[l] = Math.max(n[l] ?? 0, c);
  }, a = [];
  for (const l of s.scene.messages) {
    const c = e.get(l.from), h = e.get(l.to), u = t.get(l.id);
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
    for (const f of u) (n[f] ?? 0) > (n[d] ?? 0) && (d = f);
    i.set(l.id, d), r(d, l.width);
  }
  return i;
}
function L$(s, t, e, n, o) {
  const i = s.scene, r = Ap[n.name], a = n.pad;
  cc(t, [
    ...i.participants.flatMap((T) => Xi(s, T.id).map((z) => [z, j.label, r.maxText])),
    ...i.messages.flatMap((T) => Xi(s, T.id).map((z) => [z, j.edgeLabel, e]))
  ]), Ns(t, i.participants.flatMap((T) => ua(s, T.id).map((z) => [z, j.badge])));
  const l = i.participants.map((T) => $$(T.kind, Xi(s, T.id), t, r, ua(s, T.id))), c = new Map(i.messages.map((T) => [T.id, C$(s, T.id, e, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((T, z) => {
    h.has(T.id) || h.set(T.id, z);
  });
  const u = l.length, d = i.participants.map((T) => ua(s, T.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (T, z) => ((l[z]?.width ?? 0) + (l[z + 1]?.width ?? 0)) / 2 + Math.max(n.gap, d[z] ? Ui.badgeClear : 0)), p = new Array(u).fill(0);
  for (const T of i.messages) {
    const z = h.get(T.from), P = c.get(T.id);
    if (z === void 0 || !P || T.from !== T.to) continue;
    const W = cu(P, a);
    z + 1 < u && (f[z] = Math.max(f[z] ?? 0, W)), p[z] = Math.max(p[z] ?? 0, W);
  }
  const g = P$(s, c, h, f, a), b = [];
  for (let T = 0; T < u; T++) b.push(T === 0 ? (l[0]?.width ?? 0) / 2 : (b[T - 1] ?? 0) + (f[T - 1] ?? 0));
  const m = Math.max(0, ...l.map((T) => T.height)), y = /* @__PURE__ */ new Map();
  i.participants.forEach((T, z) => {
    const P = l[z];
    if (!P || y.has(T.id)) return;
    const W = b[z] ?? 0, N = { x: W - P.width / 2, y: m - P.height, width: P.width, height: P.height };
    y.set(T.id, { box: P, rect: N, x: W, lifeline: { top: m, bottom: m } });
  });
  let $ = m + ke.firstGap;
  const v = /* @__PURE__ */ new Map();
  let w = m;
  for (const T of i.messages) {
    const z = c.get(T.id), P = h.get(T.from), W = h.get(T.to);
    if (!z || P === void 0 || W === void 0 || v.has(T.id)) continue;
    const N = b[P] ?? 0, ot = b[W] ?? 0, U = A$(P === W, z);
    if (P === W) {
      const q = $ + (U - ke.loopHeight) / 2, rt = q + ke.loopHeight, Q = N + ke.loopWidth, lt = ke.corner, Y = [
        Ai({ x: N, y: q }, { x: Q - lt, y: q }),
        lu({ x: Q - lt, y: q }, { x: Q, y: q }, { x: Q, y: q + lt }),
        Ai({ x: Q, y: q + lt }, { x: Q, y: rt - lt }),
        lu({ x: Q, y: rt - lt }, { x: Q, y: rt }, { x: Q - lt, y: rt }),
        Ai({ x: Q - lt, y: rt }, { x: N, y: rt })
      ], J = { x: Q + ke.loopLabelGap, y: q + ke.loopHeight / 2 - z.height / 2, width: z.width, height: z.height };
      v.set(T.id, {
        id: T.id,
        self: !0,
        from: N,
        to: N,
        gap: P + 1 < u ? P : null,
        y: q,
        route: {
          segments: Y,
          mid: { x: Q, y: (q + rt) / 2 },
          axis: "vertical",
          label: J,
          labelAside: { ...J, x: J.x + z.statusRoom },
          end: { x: N, y: rt },
          endDirection: { x: -1, y: 0 },
          start: { x: N, y: q }
        },
        label: z,
        band: { x: N, y: Math.min(q, J.y), width: cu(z, a), height: Math.max(rt, J.y + J.height) - Math.min(q, J.y) }
      }), w = Math.max(rt, J.y + J.height);
    } else {
      const q = $ + U, rt = g.get(T.id) ?? Math.min(P, W), Q = { x: ((b[rt] ?? N) + (b[rt + 1] ?? ot)) / 2, y: q }, lt = { x: Q.x - z.width / 2, y: q - ke.labelGap - z.height, width: z.width, height: z.height };
      v.set(T.id, {
        id: T.id,
        self: !1,
        from: N,
        to: ot,
        gap: rt,
        y: q,
        route: {
          segments: [Ai({ x: N, y: q }, { x: ot, y: q })],
          mid: Q,
          axis: "horizontal",
          label: lt,
          labelAside: { ...lt, y: lt.y - z.statusRoom },
          end: { x: ot, y: q },
          endDirection: { x: Math.sign(ot - N), y: 0 },
          start: { x: N, y: q }
        },
        label: z,
        band: { x: Math.min(N, ot), y: $, width: Math.abs(ot - N), height: U }
      }), w = q;
    }
    $ += U + ke.rowGap;
  }
  const k = v.size > 0 ? w + ke.lastGap : m + ke.emptyLifeline;
  for (const T of y.values()) T.lifeline = { top: T.rect.y + T.rect.height, bottom: k };
  let E = 1 / 0, O = -1 / 0;
  for (const T of y.values())
    E = Math.min(E, T.rect.x), O = Math.max(O, T.rect.x + T.rect.width);
  p.forEach((T, z) => {
    T > 0 && (O = Math.max(O, (b[z] ?? 0) + T));
  }), Number.isFinite(E) || (E = 0, O = 0);
  const R = { x: E - Ci, y: -Ci, width: O - E + 2 * Ci, height: k + Ci };
  return { width: R.width, height: R.height, layout: { aspect: o, wrap: e, style: n.name, heads: y, messages: v, top: R } };
}
function j$(s, t, e) {
  const n = e >= ht.width / ht.height, o = n ? ht.width : ht.height * e, i = n ? ht.width / e : ht.height;
  return Math.min(ht.maxScale, (o - 2 * ht.pad) / Math.max(1, s), (i - 2 * ht.pad) / Math.max(1, t));
}
function Pp(s, t, e) {
  const n = I$.flatMap((l) => O$.map((c) => L$(s, t, c, l, e))), o = n.map((l) => j$(l.width, l.height, e)), i = Math.max(...o), r = i >= gr ? Math.max(gr, i * T$) : i * _$;
  let a = n[0];
  return n.forEach((l, c) => {
    (o[c] ?? 0) >= r && (a = l);
  }), a.layout;
}
const N$ = [
  { name: "participant", line: !1, hideable: !0, patch: { status: Ve, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: ec, badge: !1, label: !0, sublabel: !1 } }
];
class fc {
  constructor(t) {
    this.scene = t;
    let e = 0;
    t.participants.forEach((n, o) => {
      this.columns.has(n.id) || this.columns.set(n.id, o), this.index.add({
        id: n.id,
        type: "participant",
        order: e++,
        path: ["participants", o],
        containers: [],
        ends: null,
        label: n.label,
        sublabel: null,
        hidden: n.hidden ?? !1,
        change: n.change ?? null,
        kind: n.kind,
        style: null,
        row: -1,
        column: o,
        participant: n
      });
    }), t.messages.forEach((n, o) => {
      this.rows.has(n.id) || this.rows.set(n.id, o), this.index.add({
        id: n.id,
        type: "message",
        order: e++,
        path: ["messages", o],
        containers: [],
        ends: [n.from, n.to],
        label: n.label,
        sublabel: null,
        hidden: !1,
        change: n.change ?? null,
        kind: null,
        style: n.style,
        row: o,
        column: -1,
        message: n
      });
    }), this.index.seal();
    for (const n of this.index.objects.values()) (n.type === "participant" ? this.participants : this.messages).push(n.id);
  }
  scene;
  index = new dn(N$);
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
    const e = this.rows.get(t);
    return e === void 0 ? 0 : e + 1;
  }
}
const Mo = /* @__PURE__ */ new Map(), W$ = 64;
function D$(s, t, e) {
  return {
    width: (s * gr + 2 * ht.pad) / ht.width * Ce.width,
    height: (t * gr + 2 * ht.pad + e) / ht.height * Ce.height
  };
}
function G$(s) {
  const t = [...s].sort((e, n) => n.length - e.length || e.localeCompare(n)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Ct(t)})` : "";
}
function Z$(s) {
  const t = new fc(s), e = Pp(t, iu, al), n = fn(s.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ht.width, iu), o = D$(e.top.width, e.top.height, n), i = G$(s.messages.map((a) => a.label)), r = s.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(s.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function F$(s) {
  const t = JSON.stringify(s), e = Mo.get(t);
  if (e) return e;
  const n = Z$(s);
  if (Mo.size >= W$) {
    const o = Mo.keys().next().value;
    o !== void 0 && Mo.delete(o);
  }
  return Mo.set(t, n), n;
}
const H$ = Ep, B$ = ["sync", "async", "reply"], ll = ["start", "end"], mr = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, V$ = Nt({
  id: Vt,
  kind: Ne(H$),
  label: re,
  hidden: be().optional(),
  ...oe
}), U$ = Nt({
  id: Vt,
  from: fe.describe("Id of the participant that sends the message"),
  to: fe.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: re,
  style: Ne(B$).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...oe
}), X$ = {
  participants: yt(V$).min(1).max(mr.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: yt(U$).max(mr.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, Y$ = {
  at: Jt().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, q$ = cn("sequence", X$, Y$);
function hu(s, t) {
  return { at: t, reached: s.reach(t) };
}
function K$(s, t, e) {
  return s.messages.filter((n) => {
    const o = s.rowOf(n);
    return o >= t.reached && o < e.reached;
  });
}
function J$(s, t) {
  const e = s.get(t);
  if (!e?.ends || !s.isMessage(t)) return;
  const n = new Map(s.participants.map((h) => [h, s.get(h)?.hidden ?? !1]));
  let o = 0, i = !1;
  const r = /* @__PURE__ */ new Set();
  for (const h of s.scene.steps) {
    h.at !== void 0 && (o = s.reach(h.at));
    for (const u of h.show ?? []) n.has(u) && n.set(u, !1);
    for (const u of h.hide ?? []) n.has(u) && n.set(u, !0);
    if (!(s.rowOf(t) >= o)) {
      i = !0;
      for (const u of new Set(e.ends)) n.get(u) && r.add(u);
    }
  }
  const a = r.size > 0 ? `show the ${r.size === 1 ? "participant" : "participants"} ${Ct([...r])} with "show"` : "";
  if (i) return a || void 0;
  const l = `move the cursor to it with "at": ${S(t)}`, c = [...new Set(e.ends)].filter((h) => s.get(h)?.hidden === !0);
  return c.length > 0 ? `${l} and show ${Ct(c)} with "show"` : l;
}
function Lp(s) {
  return {
    initial: () => hu(s, "start"),
    lasting: (t, e) => e.at === void 0 ? t : hu(s, e.at),
    moment: () => null,
    gate: (t, e) => !s.isMessage(t) || s.rowOf(t) < e.reached,
    gateReason: (t, e) => {
      if (!(!s.isMessage(t) || s.rowOf(t) < e.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${S(e.lasting.at)})`;
    },
    gateHint: (t) => J$(s, t),
    nameable: (t, e) => {
      if (!(e !== "show" && e !== "hide" || !s.isMessage(t)))
        return {
          message: `${S(t)} is a message, which ${S(e)} does not take.`,
          hint: e === "show" ? `Messages are drawn by the cursor: use "at": ${S(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, e) => {
      const { prev: n, cur: o } = t;
      return K$(s, n.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
        id: `message:${i}`,
        kind: "message",
        targets: [i],
        stepOrder: e.at === i ? 0 : 1 / 0,
        sceneOrder: s.index.order(i),
        timing: { at: "message", duration: Ft.message, arrives: i }
      }));
    }
  };
}
const uu = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function Q$(s, t) {
  if (typeof s != "object" || s === null || Array.isArray(s)) return s;
  const e = s.messages;
  if (!Array.isArray(e)) return s;
  let n = !1;
  const o = e.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    n = !0, t.error(["messages", r, "hidden"], uu.message, uu.hint);
    const { hidden: a, ...l } = i;
    return l;
  });
  return n ? { ...s, messages: o } : s;
}
function tM(s, t, e) {
  for (const o of s.index.duplicates)
    e.error([...o.path, "id"], `The id ${S(o.id)} is already used at ${os(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  ss(e, ["participants"], t.participants.length, mr.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), ss(e, ["messages"], t.messages.length, mr.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && e.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const n = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => ae(e, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    ae(e, r, o), ll.includes(o.id) && e.error([...r, "id"], `A message cannot have the id ${S(o.id)}: "at": ${S(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${S(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const l = o[a], c = s.get(l);
      c ? c.type !== "participant" && e.error([...r, a], `${S(l)} is ${tn(c.type)}, not a participant.`, `"from" and "to" name participants: ${Ct(n)}.`) : e.error([...r, a], `No participant with id ${S(l)}.`, Se(l, n) ?? `Participants: ${Ct(n)}.`);
    }
  });
}
class eM {
  constructor(t, e) {
    this.model = t, this.refs = e;
  }
  model;
  refs;
  check(t) {
    const e = this.model.scene.steps[t];
    e && (this.refs.checkCommon(t, e), e.at !== void 0 && this.checkCursor(["steps", t, "at"], e.at));
  }
  checkCursor(t, e) {
    if (ll.includes(e)) return;
    const n = this.refs.sink, o = this.model.messages, i = this.model.get(e), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${Ct(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = Se(e, [...ll, ...o]);
      n.error(t, `No message with id ${S(e)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((l) => this.model.get(l)?.ends?.includes(e));
      n.error(t, `${S(e)} is ${tn(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${S(e)}: ${Ct(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function sM(s, t) {
  const e = t.sink, n = new fc(s);
  tM(n, s, e), _t(e, ["title"], s.title, et.sceneTitle, "The title"), _t(e, ["summary"], s.summary, et.summary, "The summary"), un(e, s.steps.length, t.inDeck);
  const o = new We(n.index, s.steps, Lp(n)), i = new eM(n, o.refs(e));
  return s.steps.forEach((r, a) => i.check(a)), { model: n, states: o.states };
}
function nM(s, t, e) {
  if (e !== "full") return !1;
  const n = s.state(t);
  if (n.pulse.length > 0) return !0;
  for (const [o, i] of n.objects) if (i.status === "busy" && n.drawn.has(o)) return !0;
  return !1;
}
function oM(s, t, e, n, o, i) {
  const r = Math.max(0, n), a = t.objectFrames(e, r, o, i, (c, h) => h ? Qt(o.byId.get(`message:${c}`), r) : 1), l = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const c of s.messages) {
      const h = o.byId.get(`message:${c}`), u = a.get(c);
      !h || !u || u.entering !== "appear" || (l.set(c, Ie(Qt(h, r))), a.set(c, { ...u, visible: 1 }));
    }
  return {
    common: t.commonFrame(e, r, o, i),
    loops: nM(t, e, i),
    step: e,
    t: r,
    motion: i,
    objects: a,
    drawing: l,
    busyPhase: Ln(r, i)
  };
}
function du(s, t, e, n, o) {
  const i = s.settled(t, e, n, o);
  return { common: i.common, step: t, t: 0, motion: n, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const iM = {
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
}, rM = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function aM(s, t) {
  return s.objects.get(t)?.label ?? t;
}
function jp(s, t) {
  const e = s.get(t), n = e?.participant ?? e?.message, o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function lM(s, t, e, n) {
  const o = s.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const i = [];
  for (const r of s.messages) {
    const a = s.get(r)?.ends;
    if (!a || !e.drawn.has(r)) continue;
    const l = n.objects.get(r)?.label ?? null;
    a[0] === t && i.push({ role: "sends-to", id: a[1], label: e.label(a[1]), via: r, viaLabel: l }), a[1] === t && i.push({ role: "receives-from", id: a[0], label: e.label(a[0]), via: r, viaLabel: l });
  }
  return { type: "participant", noun: iM[o.kind], kind: o.kind, ...jp(s, t), relations: i };
}
function cM(s, t, e) {
  const n = s.get(t);
  if (n?.type !== "message" || !n.ends) return;
  const [o, i] = n.ends, r = n.style ?? "sync", a = [];
  e.drawn.has(o) && a.push({ role: "from", id: o, label: e.label(o) }), e.drawn.has(i) && a.push({ role: "to", id: i, label: e.label(i) });
  const l = [o === i ? `from ${S(e.label(o))} to itself` : `from ${S(e.label(o))} to ${S(e.label(i))}`, rM[r]], c = s.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...jp(s, t),
    extra: { style: r, from: o, to: i },
    where: l,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(c)} of ${String(s.messages.length)} in the exchange.`]
  };
}
function hM(s) {
  const t = s.model;
  return {
    state: (e) => s.state(e),
    order: (e) => [...t.participants.filter((n) => e.has(n)), ...t.messages.filter((n) => e.has(n))],
    label: (e, n) => aM(n, e),
    facts: (e, n) => {
      const o = n.state;
      return t.get(e)?.type === "participant" ? lM(t, e, n, o) : cM(t, e, n);
    }
  };
}
function uM(s, t, e, n) {
  const o = s.state(Math.max(-1, Math.min(s.stepCount - 1, n.step))), i = [];
  for (const r of s.model.participants) {
    const a = t(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "body", rect: a.rect, radius: a.radius });
  }
  for (const r of s.model.messages) {
    const a = e(r);
    if (!a || !o.drawn.has(r)) continue;
    const l = a.label(o.objects.get(r)?.status ?? "idle");
    i.push({ id: r, form: "line", points: a.points, areas: l ? [l] : [] });
  }
  return i;
}
const dM = 9, qn = { head: 6, label: 3, glyph: dM }, fu = { head: 10, message: 6 }, ys = { side: 22, above: 34, below: 26 };
function fM(s, t) {
  const e = s.ring, n = e.x + e.width / 2, o = e.y + e.height / 2, i = (e.width + 2 * t) / Math.max(1, e.width), r = (e.height + 2 * t) / Math.max(1, e.height);
  return { d: s.body, transform: `translate(${M(n)} ${M(o)}) scale(${M(i)} ${M(r)}) translate(${M(-n)} ${M(-o)})` };
}
function pM(s, t) {
  const e = { x: s.x - t.x * (Gt.length + Gt.back), y: s.y - t.y * (Gt.length + Gt.back) }, n = { x: s.x - t.x * (Gt.length + 1), y: s.y - t.y * (Gt.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: e.x + o.x * Gt.half, y: e.y + o.y * Gt.half }, r = { x: e.x - o.x * Gt.half, y: e.y - o.y * Gt.half };
  return `M${M(i.x)} ${M(i.y)}L${M(s.x)} ${M(s.y)}L${M(r.x)} ${M(r.y)}M${M(n.x)} ${M(n.y)}L${M(s.x)} ${M(s.y)}`;
}
class gM {
  constructor(t, e, n, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: l, rect: c } = i;
    this.paths = Ip(l), this.lifeline = x(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, n), this.root = x(t, "g", { class: `rv-node rv-participant rv-kind-${l.kind}`, "data-id": o, transform: ne(c.x, c.y) }, e), this.rings = new ye(t, x(t, "g", {}, this.root)), this.fill = x(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = x(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && x(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: x(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    l.glyph && (this.kind = sp(t, l.kind), this.root.appendChild(this.kind));
    const h = x(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Ht(t, h, "rv-label", j.label, r.measure)), this.mark = new le(t, this.root, He, (u, d) => ({ element: Be(u, d), dots: [] })), this.status = new le(t, this.root, Ve, (u, d) => d === "idle" ? null : js(u, d)), this.badge = new rs(t, this.root, r);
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
    let e = this.lineCache.get(t);
    return e === void 0 && (e = we(t, j.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, e)), e;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: e } = this.placed.rect;
    return [this.status.cover((n) => n === "idle" ? null : Tt.status(n), t, e), this.mark.cover(Tt.mark, t, e), this.badge.cover(t, e)].filter((n) => n !== null);
  }
  outline() {
    if (this.placed.box.shape === "box") return null;
    const { x: t, y: e } = this.placed.rect, n = this.paths.ring;
    return { d: this.paths.body, x: t, y: e, box: { x: t + n.x, y: e + n.y, width: n.width, height: n.height } };
  }
  draw(t, e) {
    const n = t.visible * qt(t);
    if (this.shown = n, I(this.root, n), I(this.lifeline, n), n <= 0) return;
    const o = this.placed.box, i = kt(t.status, "off"), r = kt(t.status, "error"), a = kt(t.mark, "removed");
    I(this.fill, 1 - i), I(this.hatch, r), vt(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), I(g.el, f));
    });
    const l = Math.max(1, this.lines(t.label.to)) * j.label.line, c = S$(o, l), h = o.centred ? "middle" : "start";
    vt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: o.textX, y: c, anchor: h, width: o.textWidth, line: j.label.line }), g.opacity(f), g.strike(a), g.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && C(this.kind, "transform", ne(o.textX - At.glyph - At.glyphGap, c + j.label.line / 2 - At.glyph / 2));
    const u = this.paths;
    this.status.draw(t.status, { x: u.status.x, y: u.status.y, scale: 1 }, e), this.mark.draw(t.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(t.pulses, (d) => fM(u, d));
  }
  badgeRect(t) {
    if (t === null) return null;
    const e = Kt(t, this.env.measure), n = this.paths.badge;
    return { x: n.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - e : -8), y: this.rect.y + n.y - 9, width: e, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - qn.glyph, y: this.rect.y + t.y - qn.glyph, width: 2 * qn.glyph, height: 2 * qn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: e } = this.placed;
    return [
      { x: t, y: e.top },
      { x: t, y: e.bottom }
    ];
  }
}
class mM {
  constructor(t, e, n, o, i, r) {
    if (this.placed = n, this.line = new hc(t, e.messages, n.id, n.route, o, n.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const l = pM(n.route.end, n.route.endDirection);
      for (const c of this.line.root.querySelectorAll(".rv-arrow")) C(c, "d", l);
    }
    const a = x(t, "clipPath", { id: r }, e.defs);
    this.clip = x(t, "rect", {}, a), this.clipRef = `url(#${r})`;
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
    const e = t !== void 0 && t < 1;
    if (e) {
      const n = this.placed;
      if (n.self) {
        const o = n.band;
        C(this.clip, "x", o.x - ys.side), C(this.clip, "width", o.width + 2 * ys.side), C(this.clip, "y", o.y - ys.side), C(this.clip, "height", Math.max(0, ys.side + t * (o.height + ys.side)));
      } else {
        const o = n.to >= n.from, i = n.from + t * (n.to - n.from), r = o ? n.from - ys.side : i, a = o ? i : n.from + ys.side;
        C(this.clip, "x", r), C(this.clip, "width", Math.max(0, a - r)), C(this.clip, "y", n.band.y - ys.above), C(this.clip, "height", n.band.height + ys.above + ys.below);
      }
    }
    e !== this.clipped && (this.clipped = e, C(this.line.root, "clip-path", e ? this.clipRef : null));
  }
  draw(t, e) {
    this.setClip(e), this.line.draw(t, 0);
  }
}
class bM {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document;
    this.model = t.model, this.aspect = au(e.aspect), this.layout = Pp(t.model, e.measure, this.aspect), this.element = x(n, "g", { class: "rv-scene rv-sequence" });
    const o = x(n, "defs", {}, this.element), i = `${e.idPrefix}-hatch`;
    this.pattern = x(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world);
    const r = x(n, "g", { class: "rv-lifelines" }, this.content), a = x(n, "g", { class: "rv-messages" }, this.content), l = x(n, "g", { class: "rv-participants" }, this.content);
    for (const c of this.model.participants) {
      const h = this.layout.heads.get(c);
      h && this.heads.set(c, new gM(n, l, r, c, h, e, `url(#${i})`));
    }
    this.model.messages.forEach((c, h) => {
      const u = this.layout.messages.get(c), d = this.model.get(c);
      !u || !d || this.messages.set(c, new mM(n, { messages: a, defs: o }, u, d.style ?? "sync", e, `${e.idPrefix}-msg-${String(h)}`));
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
    return au(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const e = this.messages.get(t);
    if (!e) return;
    const n = [e.labelRect(0), e.labelRect(1)].filter((o) => o !== null);
    return gt(ie([...e.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...n]), fu.message);
  }
  rectOf(t) {
    const e = this.model.get(t);
    if (e) {
      if (e.type === "participant") {
        const n = this.heads.get(t);
        return n ? gt(n.rect, fu.head) : void 0;
      }
      return this.messageRect(t);
    }
  }
  bounds(t) {
    if (t.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const e = new Set(t.ids), n = [];
    for (const i of t.ids) {
      const r = this.rectOf(i);
      r && n.push(r);
    }
    const o = t.ids.filter((i) => this.model.get(i)?.type === "participant");
    if (new Set(o).size >= 2)
      for (const i of this.messages.keys()) {
        const r = this.model.get(i)?.ends;
        if (e.has(i) || !r || r[0] === r[1] || !e.has(r[0]) || !e.has(r[1])) continue;
        const a = this.messageRect(i);
        a && n.push(a);
      }
    return n.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: ie(n), scale: 1 };
  }
  anchor(t, e) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "participant") return this.heads.get(t)?.rect;
    const o = this.messages.get(t);
    if (!o) return;
    const i = this.state(e.step), r = o.labelRect(i.objects.get(t)?.status), a = o.line.geometry.mid;
    return r ? gt(r, $t.textAnchorRoom) : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const e = this.obstacleCache.get(t);
    if (e) return e;
    const n = this.state(t), o = [], i = [];
    for (const [a, l] of this.heads) {
      if (!n.drawn.has(a)) continue;
      o.push(gt(l.rect, qn.head));
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null);
      c && o.push(gt(c, 2)), o.push(...l.cornerRects()), i.push(l.lifelinePoints());
    }
    for (const [a, l] of this.messages) {
      if (!n.drawn.has(a)) continue;
      const c = l.labelRect(n.objects.get(a)?.status);
      c && o.push(gt(c, qn.label)), i.push(l.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, e) {
    Math.abs(e.zoom - this.zoom) < 2e-3 || (this.zoom = e.zoom, C(this.pattern, "patternTransform", `scale(${M(1 / Math.max(0.05, e.zoom))}) rotate(45)`));
    for (const [n, o] of this.heads) {
      const i = t.objects.get(n);
      i && o.draw(i, t.busyPhase);
    }
    for (const [n, o] of this.messages) {
      const i = t.objects.get(n);
      i && o.draw(i, t.drawing.get(n));
    }
  }
  covers() {
    const t = [];
    for (const e of this.heads.values()) t.push(...e.covers());
    for (const e of this.messages.values()) t.push(...e.line.covers());
    return t;
  }
  shapes(t) {
    return uM(
      this.engine,
      (n) => {
        const o = this.heads.get(n);
        return o ? { rect: o.placed.rect, radius: At.radius } : void 0;
      },
      (n) => {
        const o = this.messages.get(n);
        return o ? { points: o.line.geometry.samples, label: (i) => o.labelRect(i) } : void 0;
      },
      t
    ).map((n) => {
      if (n.form !== "body") return n;
      const o = this.heads.get(n.id)?.outline();
      return o ? { ...n, outline: o } : n;
    });
  }
  destroy() {
    this.element.remove();
  }
}
class vM {
  constructor(t) {
    this.scene = t, this.model = new fc(t), this.machine = new We(this.model.index, t.steps, Lp(this.model)), this.selection = hM(this);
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
    const e = this.machine.seeds(t), n = new Set(e.filter((o) => o.kind === "message").flatMap((o) => o.targets));
    return e.map((o) => {
      const i = o.targets[0];
      return o.kind === "callout" && i !== void 0 && n.has(i) ? { ...o, waitFor: i } : o;
    });
  }
  frame(t, e, n, o) {
    return t < 0 ? du(this.machine, -1, 0, o, !1) : oM(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return du(this.machine, t, e, n, !0);
  }
  createView(t) {
    return new bM(this, t);
  }
}
function da(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function wM(s) {
  const t = {
    version: 1,
    template: "sequence",
    title: s.title,
    participants: s.participants.map((e) => da({ ...e })),
    messages: s.messages.map((e) => da({ ...e, style: e.style ?? "sync" })),
    steps: s.steps.map((e) => da({ ...e }))
  };
  return s.id !== void 0 && (t.id = s.id), s.summary !== void 0 && (t.summary = s.summary), t;
}
const yM = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, pu = hn({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: q$,
  css: yM,
  normalise: wM,
  check: (s, t, e) => {
    sM(t, e);
  },
  size: (s) => F$(s),
  engine: (s) => new vM(s)
}), xM = {
  ...pu,
  validate(s, t) {
    const e = t.sink.errors.length, n = Q$(s, t.sink), o = pu.validate(n, t);
    return t.sink.errors.length > e ? void 0 : o;
  }
}, ve = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, qe = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, It = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, bt = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, cl = { turn: 20, radius: 8 }, gu = { keep: 0.8, tie: 1.02 }, kM = Math.min(j.label.size, j.groupLabel.size, j.packet.size), hl = ht.minText / kM, ul = 16 / 9, mu = 1.25;
function bu(s) {
  const t = Math.round(Math.log(Math.max(0.05, s) / ul) / Math.log(mu));
  return ul * mu ** Math.max(-8, Math.min(8, t));
}
function $M(s, t, e, n = 0) {
  const o = ht.height - 2 * ht.pad - n, i = ht.height * e - 2 * ht.pad;
  return Math.min(ht.maxScale, i / Math.max(1, s), o / Math.max(1, t));
}
function Np(s, t) {
  const e = s.variants(t, "sublabel");
  return e.length > 0 && e.every(lc) ? j.sublabelMono : j.sublabel;
}
function Wp(s, t, e) {
  return s * j.label.line + (t > 0 ? ve.subGap + t * e.line : 0);
}
function MM(s, t, e) {
  const n = Np(s, t);
  let o = 0, i = 1, r = 0;
  for (const c of s.variants(t, "label")) {
    const h = we(c, j.label, ve.maxText, e);
    i = Math.max(i, h.length), o = Math.max(o, Os(h, j.label, e));
  }
  for (const c of s.variants(t, "sublabel")) {
    const h = we(c, n, ve.maxText, e);
    r = Math.max(r, h.length), o = Math.max(o, Os(h, n, e));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(ve.minWidth, 2 * ve.padX + o) / 2) * 2, l = Math.ceil(Math.max(ve.minHeight, 2 * ve.padY + Wp(i, r, n)) / 2) * 2;
  return { id: t, width: a, height: l, textWidth: o, subStyle: n };
}
function SM(s, t) {
  if (s === void 0) return { width: It.dotWidth, height: It.dotHeight, lines: [] };
  const e = we(s, j.packet, It.maxText, t);
  return { width: Math.ceil(Os(e, j.packet, t)) + 2 * It.padX, height: e.length * j.packet.line + 2 * It.padY, lines: e };
}
function OM(s, t) {
  const e = /* @__PURE__ */ new Map();
  let n = ve.minHeight;
  cc(t, [
    ...s.stages.flatMap((c) => [
      ...s.variants(c, "label").map((h) => [h, j.label, ve.maxText]),
      ...s.variants(c, "sublabel").map((h) => [h, Np(s, c), ve.maxText])
    ]),
    ...s.lanes.flatMap((c) => s.variants(c, "label").map((h) => [h, j.groupLabel, bt.maxText])),
    ...s.scene.item !== void 0 ? [[s.scene.item, j.packet, It.maxText]] : []
  ]), Ns(t, s.lanes.flatMap((c) => s.variants(c, "badge").map((h) => [h, j.badge])));
  for (const c of s.stages) {
    const h = MM(s, c, t);
    e.set(c, h), n = Math.max(n, h.height);
  }
  for (const c of e.values()) c.height = n;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const c of s.lanes) {
    let h = 0, u = 1;
    for (const d of s.variants(c, "label")) {
      const f = we(d, j.groupLabel, bt.maxText, t);
      u = Math.max(u, f.length), h = Math.max(h, Os(f, j.groupLabel, t));
    }
    o.set(c, { width: Math.ceil(h), lines: u, height: Math.max(bt.title, u * j.groupLabel.line + 2 * bt.titleTop), marked: s.marked(c) }), i.set(c, Math.max(0, ...s.variants(c, "badge").map((d) => Kt(d, t))));
  }
  const r = s.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < r.length; c++) {
    const h = r[c - 1] ?? -1, u = r[c] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const l = /* @__PURE__ */ new Map();
  for (const c of s.stages) l.set(c, Math.max(0, ...s.variants(c, "badge").map((h) => Kt(h, t))));
  return { model: s, measure: t, boxes: e, stageHeight: n, token: SM(s.scene.item, t), titles: o, badges: i, stageBadges: l, hasEnd: r.includes(s.count), traversed: a };
}
function Dp(s, t) {
  const e = s.boxes.get(t)?.width ?? 0, n = s.stageBadges.get(t) ?? 0;
  return Math.max(e, n > 0 ? n - _e.overhang + ve.glyph + ve.badgeClear : 0);
}
function Gp(s) {
  return Math.max(s.token.width - qe.gap + 2 * It.spill, ve.minWidth);
}
function Zp(s, t) {
  return s.y + s.height + It.gap + t.height / 2;
}
function dl(s) {
  return s.stageHeight + It.gap + s.token.height + It.below;
}
function br(s) {
  return Math.max(0, ...s.badges.values());
}
function vr(s) {
  let t = 0;
  for (const e of s.titles.values()) t = Math.max(t, bt.labelPad + e.width + (e.marked ? bt.markRoom : 0));
  return t;
}
function Fp(s) {
  return s.hasLanes ? s.lanes.filter((t) => s.stagesOf(t).length === 0) : [];
}
function Hp(s, t) {
  return s.stages.map((e, n) => {
    const o = Math.floor(n / t), i = n % t, r = o % 2 === 0 ? 1 : -1;
    return { id: e, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function EM(s, t) {
  const e = Math.ceil(s.count / t), n = Hp(s, t), o = [], i = [], r = Fp(s);
  let a = [];
  for (let l = 0; l < e; l++) {
    const c = n.filter((f) => f.block === l);
    let h = s.hasLanes ? s.lanes.filter((f) => c.some((p) => s.laneOf(p.id) === f) || l === 0 && r.includes(f)) : [null];
    const u = c[0], d = l > 0 ? s.laneOf(s.stages[l * t - 1] ?? "") : null;
    if (s.hasLanes && u && d !== null) {
      const f = a.length - 1 - a.indexOf(d), p = s.laneOf(u.id), g = [...h].reverse();
      f + g.indexOf(p) < f + h.indexOf(p) && (h = g);
    }
    h.forEach((f, p) => {
      const g = i.length, b = c.filter((m) => f === null || s.laneOf(m.id) === f);
      for (const m of b) o.push({ id: m.id, row: g, column: m.column, dir: m.dir });
      i.push({ lane: f, rows: b.length > 0 || f === null ? [g] : [], gap: f === null ? qe.rowGap : p === 0 && l > 0 ? bt.blockGap : bt.gap });
    }), a = h;
  }
  return o.sort((l, c) => s.position(l.id) - s.position(c.id)), { cells: o, parts: i };
}
function TM(s, t, e) {
  const n = Hp(s, t), o = /* @__PURE__ */ new Map(), i = n.map((c, h) => {
    const u = s.laneOf(c.id) ?? "", d = o.get(u) ?? [], f = [c.column], p = c.column + c.dir;
    e && h === n.length - 1 && p >= 0 && p < t && f.push(p);
    let g = d.findIndex((b) => f.every((m) => !b.has(m)));
    g < 0 && (d.push(/* @__PURE__ */ new Set()), g = d.length - 1);
    for (const b of f) d[g]?.add(b);
    return o.set(u, d), { ...c, lane: u, sub: g };
  }), r = [], a = /* @__PURE__ */ new Map();
  let l = 0;
  for (const c of s.lanes) {
    const h = [];
    (o.get(c) ?? []).forEach((u, d) => {
      a.set(`${c}\0${String(d)}`, l), h.push(l++);
    }), r.push({ lane: c, rows: h, gap: bt.gap });
  }
  return { cells: i.map((c) => ({ id: c.id, row: a.get(`${c.lane}\0${String(c.sub)}`) ?? 0, column: c.column, dir: c.dir })), parts: r };
}
function _M(s, t) {
  const e = [], n = [];
  let o = 0, i = 0, r = 1;
  s.stages.forEach((a, l) => {
    const c = s.laneOf(a), h = l > 0 ? s.stages[l - 1] : void 0, u = h === void 0 || s.laneOf(h) !== c;
    if (h !== void 0) {
      const f = i + r;
      f >= 0 && f < t ? (i = f, u && o++) : (o++, r = -r);
    }
    u && n.push({ lane: c, rows: [], gap: bt.gap });
    const d = n[n.length - 1];
    d.rows.includes(o) || d.rows.push(o), e.push({ id: a, row: o, column: i, dir: r });
  });
  for (const a of Fp(s)) n.push({ lane: a, rows: [], gap: bt.gap });
  return { cells: e, parts: n };
}
function RM(s, t, e) {
  const { model: n, token: o } = s, i = n.hasLanes, { cells: r, parts: a } = e === "runs" ? _M(n, t) : e === "whole" ? TM(n, t, s.hasEnd) : EM(n, t), l = new Array(t).fill(Gp(s));
  for (const Y of r) l[Y.column] = Math.max(l[Y.column] ?? 0, Dp(s, Y.id));
  const c = o.width + It.slot, h = -12;
  if (i && t >= 2) {
    const Y = h + vr(s) + bt.clear - (c + qe.gap / 2);
    Y > (l[0] ?? 0) && (l[0] = Math.ceil(Y));
  }
  const u = [];
  let d = c;
  for (let Y = 0; Y < t; Y++)
    u.push(d), d += (l[Y] ?? 0) + qe.gap;
  const f = d - qe.gap, p = r[r.length - 1], g = (Y) => (u[Y] ?? 0) + (l[Y] ?? 0);
  let b = f;
  s.hasEnd && p && p.dir > 0 && p.column === t - 1 && (b = f + It.slot + o.width);
  let m = b + bt.padX;
  if (i) {
    const Y = t >= 2 ? (u[t - 1] ?? 0) - qe.gap / 2 : (u[0] ?? 0) + (l[0] ?? 0) / 2;
    m = Math.max(m, Y + bt.clear + bt.badgeEnd + br(s)), m = Math.max(m, h + vr(s) + bt.clear + bt.badgeEnd + br(s));
  }
  const y = /* @__PURE__ */ new Map(), $ = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((Y, J) => {
    if (J > 0 && (v += Y.gap), Y.lane === null) {
      for (const A of Y.rows)
        y.set(A, v + qe.top), v += qe.top + dl(s);
      return;
    }
    const xt = s.titles.get(Y.lane)?.height ?? bt.title;
    let it = v + xt;
    for (const A of Y.rows)
      y.set(A, it + bt.top), it += bt.top + dl(s);
    Y.rows.length === 0 && (it += bt.top + s.stageHeight / 2);
    const ct = it + bt.bottom;
    $.set(Y.lane, [...$.get(Y.lane) ?? [], { rect: { x: h, y: v, width: m - h, height: ct - v }, title: xt }]), v = ct;
  });
  const w = /* @__PURE__ */ new Map();
  for (const Y of r) w.set(Y.id, { x: u[Y.column] ?? 0, y: y.get(Y.row) ?? 0, width: l[Y.column] ?? 0, height: s.stageHeight });
  const k = (Y) => w.get(Y) ?? { x: 0, y: 0, width: 0, height: 0 }, E = (Y) => {
    const J = k(Y);
    return { x: J.x + J.width / 2, y: Zp(J, o) };
  }, O = r[0], R = [{ x: (u[0] ?? 0) - It.slot - o.width / 2, y: O ? E(O.id).y : 0 }];
  for (const Y of n.stages) R.push(E(Y));
  if (p) {
    const Y = k(p.id);
    R.push({ x: p.dir > 0 ? Y.x + Y.width + It.slot + o.width / 2 : Y.x - It.slot - o.width / 2, y: E(p.id).y });
  }
  const T = [], z = [], P = i ? h : u[0] ?? 0, W = i ? m : f, N = [...w.values()], ot = (Y, J, xt) => {
    const it = { x: Y - o.width / 2 - It.halo, y: Math.min(J, xt) - o.height / 2 - It.halo, width: o.width + 2 * It.halo, height: Math.abs(xt - J) + o.height + 2 * It.halo };
    return !N.some((ct) => it.x < ct.x + ct.width && ct.x < it.x + it.width && it.y < ct.y + ct.height && ct.y < it.y + it.height);
  }, U = g(t - 1) + It.swing + o.width / 2, q = (u[0] ?? 0) - It.swing - o.width / 2, rt = (Y, J) => {
    const it = J.y > Y.y ? [[Y, { x: Y.x, y: J.y }, J], [Y, { x: J.x, y: Y.y }, J]] : [[Y, { x: J.x, y: Y.y }, J], [Y, { x: Y.x, y: J.y }, J]];
    for (const A of it) {
      const tt = A[1];
      if (ot(tt.x, Y.y, J.y)) return A;
    }
    const ct = Math.abs(U - (Y.x + J.x) / 2) < Math.abs(q - (Y.x + J.x) / 2) ? U : q;
    return [Y, { x: ct, y: Y.y }, { x: ct, y: J.y }, J];
  };
  let Q = 0;
  T.push([R[0], R[1]]);
  for (let Y = 1; Y < r.length; Y++) {
    const J = r[Y - 1], xt = r[Y];
    if (!J || !xt) continue;
    const it = E(J.id), ct = E(xt.id), A = k(J.id), tt = k(xt.id), ft = A.y + A.height / 2, ut = tt.y + tt.height / 2;
    if (J.column !== xt.column) {
      T.push(it.y === ct.y ? [it, ct] : rt(it, ct));
      const H = J.dir > 0 ? A.x + A.width : A.x, K = J.dir > 0 ? tt.x : tt.x + tt.width, mt = (H + K) / 2;
      z.push({ from: J.id, to: xt.id, points: ft === ut ? [{ x: H, y: ft }, { x: K, y: ut }] : [{ x: H, y: ft }, { x: mt, y: ft }, { x: mt, y: ut }, { x: K, y: ut }] });
      continue;
    }
    Q++;
    const _ = J.dir, D = _ > 0 ? g(J.column) + It.swing + o.width / 2 : (u[J.column] ?? 0) - It.swing - o.width / 2;
    T.push([it, { x: D, y: it.y }, { x: D, y: ct.y }, ct]);
    const V = _ > 0 ? A.x + A.width : A.x, F = _ > 0 ? tt.x + tt.width : tt.x, st = _ > 0 ? W + cl.turn : P - cl.turn;
    z.push({ from: J.id, to: xt.id, points: [{ x: V, y: ft }, { x: st, y: ft }, { x: st, y: ut }, { x: F, y: ut }] });
  }
  p && T.push([E(p.id), R[R.length - 1]]);
  const lt = new Set(r.map((Y) => Y.row)).size;
  return { stages: w, lanes: $, connectors: z, places: R, legs: T, columns: t, rows: lt, turns: Q, mode: e };
}
function zM(s) {
  const { model: t, token: e } = s, n = t.hasLanes, o = e.width + It.slot;
  let i = Math.max(Gp(s), ...t.stages.map((E) => Dp(s, E)));
  const r = -12;
  if (n) {
    const E = 2 * (r + vr(s) + bt.clear - o);
    E > i && (i = Math.ceil(E / 2) * 2);
  }
  const a = o, l = a + i / 2, c = a + i;
  let h = c + bt.padX;
  n && (h = Math.max(h, l + bt.clear + bt.badgeEnd + br(s)), h = Math.max(h, r + vr(s) + bt.clear + bt.badgeEnd + br(s)), s.hasEnd && (h = Math.max(h, c + It.slot + e.width + bt.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (E, O) => (u.set(E, { x: a, y: O, width: i, height: s.stageHeight }), O + dl(s));
  if (n) {
    const E = [];
    for (const O of t.stages) {
      const R = t.laneOf(O) ?? "", T = E[E.length - 1];
      T && T.lane === R ? T.ids.push(O) : E.push({ lane: R, ids: [O] });
    }
    for (const O of t.lanes) t.stagesOf(O).length === 0 && E.push({ lane: O, ids: [] });
    for (const O of E) {
      const R = s.titles.get(O.lane)?.height ?? bt.title;
      let T = f + R;
      for (const P of O.ids) T = p(P, T + bt.top);
      O.ids.length === 0 && (T += bt.top + s.stageHeight / 2);
      const z = T + bt.bottom;
      d.set(O.lane, [...d.get(O.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: z - f }, title: R }]), f = z + bt.gap;
    }
  } else
    for (const E of t.stages) f = p(E, f + qe.top) + qe.columnGap;
  const g = (E) => {
    const O = u.get(E) ?? { y: 0, height: 0 };
    return { x: l, y: Zp(O, e) };
  }, b = t.stages, m = g(b[0] ?? ""), y = g(b[b.length - 1] ?? ""), $ = [{ x: a - It.slot - e.width / 2, y: m.y }, ...b.map(g), { x: c + It.slot + e.width / 2, y: y.y }], v = [[$[0], m]], w = [], k = a - It.swing - e.width / 2;
  for (let E = 1; E < b.length; E++) {
    const O = b[E - 1] ?? "", R = b[E] ?? "", T = g(O), z = g(R);
    v.push([T, { x: k, y: T.y }, { x: k, y: z.y }, z]);
    const P = u.get(O) ?? { y: 0, height: 0 }, W = u.get(R) ?? { y: 0 };
    w.push({ from: O, to: R, points: [{ x: l, y: P.y + P.height }, { x: l, y: W.y }] });
  }
  return v.push([y, $[$.length - 1]]), { stages: u, lanes: d, connectors: w, places: $, legs: v, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function vu(s, t) {
  return { x: s.x - t.width / 2 - It.halo, y: s.y - t.height / 2 - It.halo, width: t.width + 2 * It.halo, height: t.height + 2 * It.halo };
}
function CM(s, t, e) {
  const { token: n } = s, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - ve.overhang, y: p.y - ve.overhang, width: p.width + 2 * ve.overhang, height: p.height + 2 * ve.overhang });
  for (const p of t.lanes.values()) for (const g of p) o.push(g.rect);
  for (const p of t.connectors) for (const g of p.points) o.push({ x: g.x - 2, y: g.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, g) => g).filter((p) => p > 0 && p <= s.model.count)]);
  s.hasEnd && i.add(s.model.count + 1);
  for (const p of i) {
    const g = t.places[p];
    g && o.push(vu(g, n));
  }
  t.legs.forEach((p, g) => {
    if (s.traversed.has(g))
      for (const b of p) o.push(vu(b, n));
  });
  const r = ie(o), a = qe.margin - r.x, l = qe.margin - r.y, c = (p) => ({ x: p.x + a, y: p.y + l }), h = (p) => ({ x: p.x + a, y: p.y + l, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, g] of t.stages) u.set(p, h(g));
  const d = /* @__PURE__ */ new Map();
  for (const [p, g] of t.lanes) d.set(p, g.map((b) => ({ rect: h(b.rect), title: b.title })));
  const f = /* @__PURE__ */ new Map();
  for (const [p, g] of s.titles) f.set(p, { width: g.width, lines: g.lines });
  return {
    aspect: e,
    mode: t.mode,
    columns: t.columns,
    rows: t.rows,
    turns: t.turns,
    split: [...t.lanes.values()].reduce((p, g) => p + Math.max(0, g.length - 1), 0),
    boxes: s.boxes,
    stages: u,
    lanes: d,
    laneTitles: f,
    connectors: t.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(c) })),
    token: n,
    places: t.places.map(c),
    legs: t.legs.map((p) => p.map(c)),
    bounds: { x: 0, y: 0, width: r.width + 2 * qe.margin, height: r.height + 2 * qe.margin }
  };
}
function AM(s, t, e) {
  return t <= 1 || e === "column" ? zM(s) : RM(s, t, e);
}
function IM(s) {
  const t = [];
  for (let e = 1; e <= s; e++) {
    const n = Math.ceil(s / e);
    t.includes(n) || t.push(n);
  }
  return t;
}
function wu(s, t) {
  return s.turns - t.turns || t.zoom - s.zoom || t.columns - s.columns;
}
function PM(s) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), e = s.filter((i) => i.zoom >= hl);
  if (e.length > 0) {
    const i = Math.min(...e.map((l) => l.split)), r = e.filter((l) => l.split === i), a = t(r).zoom * gu.keep;
    return [...r.filter((l) => l.zoom >= a)].sort(wu)[0];
  }
  const n = t(s);
  return [...s.filter((i) => i.zoom >= n.zoom / gu.tie)].sort((i, r) => i.split - r.split || wu(i, r))[0] ?? n;
}
function LM(s, t, e) {
  const n = OM(s, t), o = fn(s.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ht.height * e, t), i = [], r = (a, l) => {
    const c = CM(n, AM(n, a, l), e);
    i.push({ layout: c, zoom: $M(c.bounds.width, c.bounds.height, e, o), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const a of IM(s.count))
    a <= 1 || (r(a, "blocks"), s.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function Bp(s, t, e) {
  return PM(LM(s, t, e)).layout;
}
function jM(s, t) {
  const e = s.places.length - 2, n = Math.max(-1, Math.min(e, t)), o = Math.floor(n);
  return n - o < 1e-9 ? Yi(s, o) : new jn(s.legs[o + 1] ?? []).at(n - o).point;
}
function Yi(s, t) {
  return s.places[Math.max(0, Math.min(s.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const NM = [
  { name: "stage", line: !1, hideable: !1, patch: { status: Ve, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], As = "start", ho = "end";
class pc {
  constructor(t) {
    this.scene = t, this.hasLanes = t.lanes !== void 0 && t.lanes.length > 0;
    let e = 0;
    const n = new Set((t.lanes ?? []).map((o) => o.id));
    (t.lanes ?? []).forEach((o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "lane", order: e++, path: ["lanes", i], containers: [], ends: null, label: o.label, sublabel: null, hidden: !1, change: o.change ?? null, position: this.lanes.length, lane: null }), r && this.lanes.push(o.id);
    }), t.stages.forEach((o, i) => {
      const r = !this.index.get(o.id), a = o.lane !== void 0 && n.has(o.lane) ? o.lane : null;
      this.index.add({ id: o.id, type: "stage", order: e++, path: ["stages", i], containers: a === null ? [] : [a], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: !1, change: o.change ?? null, position: this.stages.length, lane: a }), r && (this.positions.set(o.id, this.stages.length), this.stages.push(o.id));
    }), this.index.seal();
  }
  scene;
  index = new dn(NM);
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
    return t === As || t === ho || this.positions.has(t);
  }
  position(t) {
    return t === As ? -1 : t === ho ? this.stages.length : this.positions.get(t) ?? -1;
  }
  laneOf(t) {
    return this.index.get(t)?.lane ?? null;
  }
  stagesOf(t) {
    return this.stages.filter((e) => this.laneOf(e) === t);
  }
  variants(t, e) {
    const n = this.index.get(t), o = /* @__PURE__ */ new Set(), i = e === "badge" ? null : n?.[e];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[e];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
  }
  cursorPositions() {
    const t = [-1];
    let e = As;
    for (const n of this.scene.steps)
      n.at !== void 0 && this.isPlace(n.at) && (e = n.at), t.push(this.position(e));
    return t;
  }
}
const Vp = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function WM(s) {
  const t = 1 + (s - 1) * Vp.regularShare;
  return {
    width(e, n) {
      const o = Rn.width(e, n);
      return n.family === "mono" ? o : o * (n.weight >= 600 ? s : t);
    }
  };
}
const DM = Vp.bold.map(WM), So = /* @__PURE__ */ new Map(), GM = 64, fa = { label: 16, sublabel: 18 };
function ZM(s, t, e) {
  return {
    width: (s * hl + 2 * ht.pad) / ht.width * Ce.width,
    height: (t * hl + 2 * ht.pad + e) / ht.height * Ce.height
  };
}
function yu(s) {
  const t = s.stages.flatMap((e) => [...s.variants(e, "label"), ...s.variants(e, "sublabel")]).sort((e, n) => n.length - e.length || e.localeCompare(n)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Ct(t)})` : "";
}
function FM(s) {
  const t = new pc(s), e = s.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), n = (r) => Math.max(r.width / Ce.width, r.height / Ce.height);
  let o = { width: 0, height: 0 };
  for (const r of DM) {
    const a = Bp(t, r, ul), l = ZM(a.bounds.width, a.bounds.height, fn(e, ht.width, r));
    n(l) > n(o) && (o = l);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(fa.label)} characters so that each stage stays one column wide${yu(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(fa.label)} characters and sublabels to about ${String(fa.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${yu(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function HM(s) {
  const t = JSON.stringify(s), e = So.get(t);
  if (e) return e;
  const n = FM(s);
  if (So.size >= GM) {
    const o = So.keys().next().value;
    o !== void 0 && So.delete(o);
  }
  return So.set(t, n), n;
}
const eo = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, wr = "token";
function BM(s, t, e) {
  return s >= e || t < s ? "ok" : t === s ? "active" : "idle";
}
function Up(s) {
  return {
    initial: () => ({ at: As, position: -1 }),
    lasting: (t, e, n) => {
      const o = e.at !== void 0 && s.isPlace(e.at) ? e.at : t.at, i = s.position(o);
      return s.stages.forEach((r, a) => {
        const l = n.get(r);
        l && (l.status = BM(i, a, s.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, e) => {
      if (e !== "show" && e !== "hide") return;
      const n = s.get(t)?.type ?? "stage";
      return {
        message: `${S(t)} is ${tn(n)}, and a pipeline draws every stage and lane at every step, so "${e}" cannot name it.`,
        hint: `Remove ${S(t)} from "${e}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: e, cur: n } = t;
      if (e.lasting.at === n.lasting.at) return [];
      const o = n.lasting.at, i = o !== As && o !== ho && s.isStage(o) ? [o] : [];
      return [{ id: wr, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: Ft.main, arrives: i }], self: null } }];
    },
    carries: (t, e, n) => e === "status" && s.isStage(t) && n.prev.lasting.at !== n.cur.lasting.at ? wr : void 0
  };
}
function VM(s, t, e) {
  for (const r of s.index.duplicates)
    e.error([...r.path, "id"], `The id ${S(r.id)} is already used at ${os(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  ss(e, ["stages"], t.stages.length, eo.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const n = t.lanes;
  n !== void 0 && ss(e, ["lanes"], n.length, eo.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), _t(e, ["item"], t.item, eo.item, "The item");
  const o = (n ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  n !== void 0 && n.length === 0 && e.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (n ?? []).forEach((r, a) => ae(e, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const l = ["stages", a];
    if (ae(e, l, r), (r.id === As || r.id === ho) && e.error([...l, "id"], `A stage may not have the id ${S(r.id)}: "at": ${S(r.id)} names the place ${r.id === As ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${S(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((c) => c !== r.id && c.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      n !== void 0 && n.length > 0 && e.error([...l, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${Ct(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (n === void 0) {
      e.error([...l, "lane"], `No lane with id ${S(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${S(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        e.error([...l, "lane"], `${S(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${Ct(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      n.length > 0 && e.error([...l, "lane"], `No lane with id ${S(r.lane)}.`, Se(r.lane, o) ?? `Lanes: ${Ct(o)}.`);
    }
  });
}
function UM(s, t, e) {
  const n = [As, ho, ...s.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || s.isPlace(r)) return;
    const a = ["steps", i, "at"], l = s.get(r), c = `"at" takes "start", "end" or the id of a stage: ${Ct(s.stages.filter((h) => h !== As && h !== ho))}.`;
    if (r === "") {
      e.error(a, '"at" is empty.', c);
      return;
    }
    if (l?.type === "lane") {
      e.error(a, `${S(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${Ct(s.stagesOf(r))}. ${c}`);
      return;
    }
    e.error(a, `No stage with id ${S(r)}.`, Se(r, n) ?? c);
  });
}
function XM(s, t, e) {
  const n = e.sink, o = new pc(t);
  VM(o, t, n), _t(n, ["title"], t.title, et.sceneTitle, "The title"), _t(n, ["summary"], t.summary, et.summary, "The summary"), un(n, t.steps.length, e.inDeck), UM(o, t, n);
  const r = new We(o.index, t.steps, Up(o)).refs(n);
  t.steps.forEach((a, l) => r.checkCommon(l, a));
}
function qi(s) {
  return { from: s, to: s, travel: !1, fraction: 1, position: s, out: 0, in: 1 };
}
function YM(s, t, e, n, o) {
  const i = e.byId.get(wr);
  if (!i || s === t) return qi(t);
  const r = Qt(i, n);
  if (o === "reduced") return { from: s, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < s) return { from: s, to: t, travel: !1, fraction: r, position: t, out: 1 - St(2 * r), in: St(2 * r - 1) };
  if (r >= 1) return qi(t);
  if (r <= 0) return qi(s);
  const a = Ie(r);
  return { from: s, to: t, travel: !0, fraction: a, position: s + (t - s) * a, out: 0, in: 1 };
}
function qM(s, t, e, n) {
  if (n !== "full") return !1;
  const o = t.state(e);
  return o.pulse.length > 0 ? !0 : s.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function KM(s, t, e) {
  return s === t ? St(e - t) : s > t ? St(e - (s - 1)) : null;
}
function JM(s, t, e, n, o, i) {
  const r = Math.max(0, n), a = t.state(e - 1), l = t.state(e), c = t.objectFrames(e, r, o, i, () => 1), h = a.lasting.position, u = l.lasting.position, d = o.byId.get(wr);
  if (d && i === "full" && u > h) {
    const f = h + (u - h) * Ie(Qt(d, r));
    s.stages.forEach((p, g) => {
      const b = c.get(p);
      if (!b || b.status.from === b.status.to || g > u || a.set.get(p)?.status !== l.set.get(p)?.status) return;
      const m = KM(g, h, f);
      m !== null && c.set(p, { ...b, status: { ...b.status, p: m } });
    });
  }
  return {
    common: t.commonFrame(e, r, o, i),
    loops: qM(s, t, e, i),
    step: e,
    t: r,
    motion: i,
    objects: c,
    token: YM(h, u, o, r, i),
    busyPhase: Ln(r, i)
  };
}
function xu(s, t, e, n, o) {
  const i = s.state(t), r = s.settled(t, e, n, o);
  return { common: r.common, step: t, t: 0, motion: n, objects: r.objects, token: qi(i.lasting.position), busyPhase: 0 };
}
function QM(s, t) {
  return s.objects.get(t)?.label ?? t;
}
function Xp(s, t) {
  const n = s.get(t)?.type === "lane" ? s.scene.lanes?.find((i) => i.id === t) : s.scene.stages.find((i) => i.id === t), o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function t2(s, t, e, n) {
  const o = s.position(t), i = [], r = s.stages[o - 1], a = s.stages[o + 1];
  r !== void 0 && e.drawn.has(r) && i.push({ role: "after", id: r, label: e.label(r) }), a !== void 0 && e.drawn.has(a) && i.push({ role: "before", id: a, label: e.label(a) });
  const l = s.laneOf(t), c = [];
  l !== null && e.drawn.has(l) && (i.push({ role: "inside", id: l, label: e.label(l) }), c.push(`in lane ${S(e.label(l))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(s.count)}.`];
  if (n.lasting.position === o) {
    const u = s.scene.item;
    h.push(u !== void 0 ? `The item ${S(u)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...Xp(s, t), where: c, told: ["inside"], relations: i, sentences: h };
}
function e2(s, t, e) {
  const n = s.stagesOf(t).filter((o) => e.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: e.label(o) }));
  return { type: "lane", noun: "Lane", ...Xp(s, t), relations: n };
}
function s2(s) {
  const t = s.model;
  return {
    state: (e) => s.state(e),
    order: (e) => [...t.lanes.filter((n) => e.has(n)), ...t.stages.filter((n) => e.has(n))],
    label: (e, n) => QM(n, e),
    facts: (e, n) => {
      const o = n.state, i = t.get(e)?.type;
      return i === "stage" ? t2(t, e, n, o) : i === "lane" ? e2(t, e, n) : void 0;
    }
  };
}
function n2(s, t, e) {
  const n = s.state(Math.max(-1, Math.min(s.stepCount - 1, e.step))), o = [];
  for (const i of s.model.lanes)
    if (n.drawn.has(i))
      for (const r of t.lanes.get(i) ?? []) o.push({ id: i, form: "body", rect: r.rect, radius: bt.radius });
  for (const i of s.model.stages) {
    const r = t.stages.get(i);
    r && n.drawn.has(i) && o.push({ id: i, form: "body", rect: r, radius: ve.radius });
  }
  return o;
}
const o2 = 9, $s = { stage: 6, glyph: o2, label: 3 }, ku = { stage: 10, lane: 4 }, yr = 9;
class i2 {
  constructor(t, e, n, o, i, r, a) {
    this.id = n, this.rect = o, this.box = i, this.env = r, this.body = Ot(0, 0, o.width, o.height, ve.radius), this.root = x(t, "g", { class: "rv-pipe-stage", "data-id": n, transform: ne(o.x, o.y) }, e), this.rings = new ye(t, x(t, "g", {}, this.root)), this.fill = x(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = x(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: x(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const l = x(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Ht(t, l, "rv-label", j.label, r.measure));
    const c = x(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Ht(t, c, h, i.subStyle, r.measure)), this.mark = new le(t, this.root, He, (u, d) => ({ element: Be(u, d), dots: [] })), this.status = new le(t, this.root, Ve, (u, d) => d === "idle" ? null : js(u, d)), this.badge = new rs(t, this.root, r);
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
  lines(t, e) {
    if (t === null) return 0;
    const n = `${e ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(n);
    return o === void 0 && (o = we(t, e ? this.box.subStyle : j.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(n, o)), o;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: e } = this.rect;
    return [this.status.cover((n) => n === "idle" ? null : Tt.status(n), t, e), this.mark.cover(Tt.mark, t, e), this.badge.cover(t, e)].filter((n) => n !== null);
  }
  draw(t, e) {
    const n = t.visible * qt(t);
    if (this.shown = n, I(this.root, n), n <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = kt(t.status, "off"), a = kt(t.mark, "removed");
    I(this.fill, 1 - r), I(this.hatch, kt(t.status, "error")), vt(t.mark).forEach(([f, p], g) => {
      const b = this.outlines[g];
      b && (b.mark !== f && (b.mark = f, C(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), I(b.el, p));
    });
    const l = Wp(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), c = (i - l) / 2, h = o / 2, u = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(r * 100)}%, var(--rv-text))` : null;
    vt(t.label).forEach(([f, p], g) => {
      const b = this.labels[g];
      b && (b.set(f, { x: h, y: c, anchor: "middle", width: this.box.textWidth, line: j.label.line }), b.opacity(p), b.strike(a), b.fill(u));
    });
    const d = c + Math.max(1, this.lines(t.label.to, !1)) * j.label.line + ve.subGap;
    vt(t.sublabel).forEach(([f, p], g) => {
      const b = this.subs[g];
      b && (b.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, e), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: Ot(-f, -f, o + 2 * f, i + 2 * f, ve.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const e = Kt(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - e, y: this.rect.y - yr - 1, width: e, height: 2 * yr + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - $s.glyph, y: t.y - $s.glyph, width: 2 * $s.glyph, height: 2 * $s.glyph },
      { x: t.x - $s.glyph, y: t.y + t.height - $s.glyph, width: 2 * $s.glyph, height: 2 * $s.glyph }
    ];
  }
}
let r2 = class {
  constructor(t, e, n, o, i, r) {
    this.id = n, this.list = o, this.titleWidth = i, this.root = x(t, "g", { class: "rv-lane", "data-id": n }, e), this.parts = o.map((a) => {
      const l = new ye(t, x(t, "g", {}, this.root)), c = a.rect, h = { x: c.x, y: c.y, width: c.width, height: c.height, rx: bt.radius };
      x(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: x(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new Ht(t, this.root, "rv-group-label", j.groupLabel, r.measure));
      return { part: a, outlines: u, labels: d, rings: l };
    }), this.mark = new le(t, this.root, He, (a, l) => ({ element: Be(a, l), dots: [] })), this.badge = new rs(t, this.root, r);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: bt.title };
  }
  titleRects() {
    return this.list.map((t) => ({ x: t.rect.x, y: t.rect.y, width: Math.min(t.rect.width, bt.labelPad + this.titleWidth + bt.markRoom), height: t.title }));
  }
  shown = 0;
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(Tt.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const e = t.visible * qt(t);
    if (this.shown = e, I(this.root, e), e <= 0) return;
    const n = kt(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      vt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, C(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), I(u.el, c));
      }), vt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: a.x + bt.labelPad, y: a.y + bt.titleTop, anchor: "start", width: bt.maxText, line: j.groupLabel.line }), u.opacity(c), u.strike(n), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), r.rings.draw(t.pulses, (l) => ({ d: Ot(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, bt.radius + l) }));
    }
    const o = this.first.rect, i = o.y + bt.titleTop + j.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + bt.labelPad + this.titleWidth + bt.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - bt.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, e) {
    if (t === null) return null;
    const n = Kt(t, { width: (r, a) => e.width(r, a) }), o = this.first.rect, i = o.y + bt.titleTop + j.groupLabel.line / 2;
    return { x: o.x + o.width - bt.badgeEnd - n, y: i - yr - 1, width: n, height: 2 * yr + 2 };
  }
};
function a2(s, t) {
  const e = s[0];
  if (!e) return "";
  let n = `M${M(e.x)} ${M(e.y)}`;
  for (let i = 1; i < s.length - 1; i++) {
    const r = s[i - 1], a = s[i], l = s[i + 1], c = Math.hypot(a.x - r.x, a.y - r.y), h = Math.hypot(l.x - a.x, l.y - a.y), u = Math.min(t, c / 2, h / 2), d = { x: a.x - (a.x - r.x) / (c || 1) * u, y: a.y - (a.y - r.y) / (c || 1) * u }, f = { x: a.x + (l.x - a.x) / (h || 1) * u, y: a.y + (l.y - a.y) / (h || 1) * u };
    n += `L${M(d.x)} ${M(d.y)}Q${M(a.x)} ${M(a.y)} ${M(f.x)} ${M(f.y)}`;
  }
  const o = s[s.length - 1];
  return n += `L${M(o.x)} ${M(o.y)}`, n;
}
class l2 {
  constructor(t, e, n) {
    this.connector = n, this.root = x(t, "g", { class: "rv-connector" }, e);
    const o = n.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, l = (i.x - r.x) / a, c = (i.y - r.y) / a, h = { x: i.x - l * Gt.back, y: i.y - c * Gt.back }, u = { x: h.x - l * Gt.length, y: h.y - c * Gt.length }, d = [...o.slice(0, -1), { x: u.x + l, y: u.y + c }];
    x(t, "path", { class: "rv-edge-line", d: a2(d, cl.radius) }, this.root);
    const f = -c * Gt.half, p = l * Gt.half;
    x(t, "path", { class: "rv-arrow", d: `M${M(h.x)} ${M(h.y)}L${M(u.x + f)} ${M(u.y + p)}L${M(u.x - f)} ${M(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, e) {
    const n = t ? qt(t) : 1, o = e ? qt(e) : 1;
    I(this.root, Math.min(n, o));
  }
}
let $u = class {
  constructor(t, e, n) {
    this.token = n, this.root = x(t, "g", { class: "rv-token" }, e);
    const o = n.width, i = n.height, r = Ot(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    x(t, "path", { class: "rv-token-halo", d: r }, this.root), x(t, "path", { class: "rv-token-shape", d: r }, this.root), n.lines.forEach((a, l) => {
      const c = x(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + It.padY + l * j.packet.line + j.packet.line / 2 + Re(j.packet.size) }, this.root);
      c.textContent = a;
    }), I(this.root, 0);
  }
  token;
  root;
  at = null;
  cover() {
    const t = this.at;
    if (!t) return null;
    const e = this.token.width / 2 + It.halo, n = this.token.height / 2 + It.halo;
    return { rect: { x: t.x - e, y: t.y - n, width: 2 * e, height: 2 * n }, radius: Math.min(n, 10.5 + It.halo) };
  }
  place(t, e) {
    if (this.at = t && e > 0 ? t : null, !t || e <= 0) {
      I(this.root, 0);
      return;
    }
    C(this.root, "transform", ne(t.x, t.y)), I(this.root, e);
  }
};
class c2 {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document;
    this.model = t.model, this.aspect = bu(e.aspect), this.layout = Bp(t.model, e.measure, this.aspect), this.element = x(n, "g", { class: "rv-scene rv-pipeline" });
    const o = x(n, "defs", {}, this.element), i = `${e.idPrefix}-hatch`;
    this.pattern = x(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world);
    const r = x(n, "g", {}, this.content), a = x(n, "g", {}, this.content), l = x(n, "g", {}, this.content), c = x(n, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new r2(n, r, h, u, this.layout.laneTitles.get(h)?.width ?? 0, e));
    }
    for (const h of this.layout.connectors) this.connectors.push(new l2(n, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new i2(n, l, h, u, d, e, `url(#${i})`));
    }
    this.tokens = [new $u(n, c, this.layout.token), new $u(n, c, this.layout.token)];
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
    return bu(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const e = Yi(this.layout, t), n = this.layout.token;
    return { x: e.x - n.width / 2, y: e.y - n.height / 2, width: n.width, height: n.height };
  }
  rectOf(t) {
    const e = this.model.get(t);
    if (!e) return;
    if (e.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? gt(ie(o.map((i) => i.rect)), ku.lane) : void 0;
    }
    const n = this.layout.stages.get(t);
    return n ? gt(ie([n, this.tokenRect(e.position)]), ku.stage) : void 0;
  }
  bounds(t, e) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && n.push(i);
    }
    return n.length === 0 ? this.bounds({ kind: "all" }, e) : { rect: ie(n), scale: 1 };
  }
  anchor(t) {
    const e = this.model.get(t);
    if (e)
      return e.type === "lane" ? this.lanes.get(t)?.titleRects()[0] : this.layout.stages.get(t);
  }
  obstacles(t) {
    const e = this.obstacleCache.get(t);
    if (e) return e;
    const n = this.state(t), o = [], i = [];
    for (const [a, l] of this.stages) {
      o.push(gt(l.rect, $s.stage));
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null);
      c && o.push(gt(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.lanes) {
      o.push(...l.titleRects());
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null, this.env.measure);
      c && o.push(gt(c, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(gt(this.tokenRect(n.lasting.position), $s.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [e, n] = this.tokens;
    if (t.travel) {
      e.place(jM(this.layout, t.position), 1), n.place(null, 0);
      return;
    }
    e.place(t.out > 0 ? Yi(this.layout, t.from) : null, t.out), n.place(Yi(this.layout, t.to), t.in);
  }
  draw(t, e) {
    Math.abs(e.zoom - this.zoom) < 2e-3 || (this.zoom = e.zoom, C(this.pattern, "patternTransform", `scale(${M(1 / Math.max(0.05, e.zoom))}) rotate(45)`));
    for (const [n, o] of this.lanes) {
      const i = t.objects.get(n);
      i && o.draw(i);
    }
    for (const n of this.connectors) n.draw(t.objects.get(n.connector.from), t.objects.get(n.connector.to));
    for (const [n, o] of this.stages) {
      const i = t.objects.get(n);
      i && o.draw(i, t.busyPhase);
    }
    this.drawToken(t.token);
  }
  covers() {
    const t = [];
    for (const e of this.lanes.values()) t.push(...e.covers());
    for (const e of this.stages.values()) t.push(...e.covers());
    for (const e of this.tokens) {
      const n = e.cover();
      n && t.push(n);
    }
    return t;
  }
  shapes(t) {
    return n2(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class h2 {
  constructor(t) {
    this.scene = t, this.model = new pc(t), this.machine = new We(this.model.index, t.steps, Up(this.model)), this.selection = s2(this);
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
  frame(t, e, n, o) {
    return t < 0 ? xu(this.machine, -1, 0, o, !1) : JM(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return xu(this.machine, t, e, n, !0);
  }
  createView(t) {
    return new c2(this, t);
  }
}
function pa(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function u2(s) {
  const t = {
    version: 1,
    template: "pipeline",
    title: s.title,
    stages: s.stages.map((e) => pa({ ...e })),
    steps: s.steps.map((e) => pa({ ...e }))
  };
  return s.id !== void 0 && (t.id = s.id), s.summary !== void 0 && (t.summary = s.summary), s.item !== void 0 && (t.item = s.item), s.lanes !== void 0 && (t.lanes = s.lanes.map((e) => pa({ ...e }))), t;
}
const d2 = Nt({
  id: Vt,
  label: re,
  ...oe
}), f2 = Nt({
  id: Vt,
  label: re,
  sublabel: Pn.optional(),
  lane: Vt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...oe
}), p2 = {
  item: Jt().min(1).max(eo.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: yt(d2).max(eo.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: yt(f2).min(1).max(eo.stages.hard).describe("The stages, in the order the item passes them")
}, g2 = {
  at: Jt().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, m2 = cn("pipeline", p2, g2), b2 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(It.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(j.packet.size)}px; font-weight: ${String(j.packet.weight)}; }
`, v2 = hn({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: m2,
  css: b2,
  normalise: u2,
  check: XM,
  size: (s) => HM(s),
  engine: (s) => new h2(s)
}), w2 = ["idle", "busy", "ok", "error", "off"], y2 = ["idle", "error", "off"], x2 = [
  { name: "state", line: !1, hideable: !0, patch: { status: w2, badge: !0, label: !0, sublabel: !0 } },
  { name: "transition", line: !0, hideable: !0, noun: "transition", patch: { status: y2, badge: !1, label: !0, sublabel: !1 } }
], k2 = {
  right: { before: "top", back: "left", forward: "right" },
  down: { before: "left", back: "top", forward: "bottom" }
};
class Br {
  constructor(t) {
    this.scene = t, this.direction = t.direction;
    let e = 0;
    t.states.forEach((o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "state", order: e++, path: ["states", i], containers: [], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: o.hidden === !0, change: o.change ?? null }), r && (this.states.push(o.id), this.stateDefs.set(o.id, o));
    }), t.transitions.forEach((o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "transition", order: e++, path: ["transitions", i], containers: [], ends: [o.from, o.to], label: o.label ?? null, sublabel: null, hidden: o.hidden === !0, change: o.change ?? null }), r && (this.transitions.push(o.id), this.transitionDefs.set(o.id, o), this.stateDefs.has(o.from) && this.stateDefs.has(o.to) && (this.outOf.set(o.from, [...this.outOf.get(o.from) ?? [], o.id]), this.intoOf.set(o.to, [...this.intoOf.get(o.to) ?? [], o.id])));
    }), this.index.seal();
    const n = t.start;
    this.root = n !== void 0 && this.stateDefs.has(n) ? n : this.states[0] ?? null, this.layout();
  }
  scene;
  index = new dn(x2);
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
    let e = [t];
    for (; e.length > 0; ) {
      this.layers.push(e);
      const n = [];
      for (const o of e)
        for (const i of this.outOf.get(o) ?? []) {
          const r = this.transitionDefs.get(i)?.to;
          r === void 0 || this.layerOf.has(r) || (this.layerOf.set(r, this.layers.length), this.parentOf.set(r, o), n.push(r));
        }
      e = n;
    }
    for (const n of this.states) this.layerOf.has(n) || this.unreachable.push(n);
    if (this.unreachable.length > 0) {
      const n = this.layers.length;
      for (const o of this.unreachable) this.layerOf.set(o, n);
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
  between(t, e) {
    return this.leaving(t).filter((n) => this.transitionDefs.get(n)?.to === e);
  }
  kind(t) {
    const e = this.transitionDefs.get(t);
    if (!e || e.from === e.to) return "loop";
    const n = this.layer(e.from), o = this.layer(e.to);
    return o === n ? "within" : o > n ? "forward" : "backward";
  }
  isFinal(t) {
    return this.stateDefs.get(t)?.final === !0;
  }
  variants(t, e) {
    const n = this.index.get(t), o = /* @__PURE__ */ new Set(), i = e === "badge" ? null : n?.[e];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[e];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  statused(t) {
    return this.scene.steps.some((e) => {
      const n = e.set?.[t]?.status;
      return typeof n == "string" && n !== "idle";
    });
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
  }
  sideEnds(t) {
    const e = { before: 0, back: 0, forward: 0 };
    for (const n of this.leaving(t)) {
      const o = this.kind(n);
      o === "loop" ? e.before += 2 : o === "backward" ? e.before += 1 : e.forward += 1;
    }
    for (const n of this.entering(t)) {
      const o = this.kind(n);
      o === "backward" ? e.before += 1 : o === "within" ? e.forward += 1 : o === "forward" && (e.back += 1);
    }
    return e;
  }
  tags() {
    const t = /* @__PURE__ */ new Set();
    for (const e of this.scene.steps) typeof e.tag == "string" && t.add(e.tag);
    return [...t];
  }
  hasCallouts() {
    return this.scene.steps.some((t) => (t.callout ?? []).length > 0);
  }
}
const Rt = {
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
function Jo(s) {
  return [...s].length;
}
function Mu(s) {
  return Math.round(s * 100) / 100;
}
function xr(s) {
  return Math.max(0, ...s.map(Jo));
}
function $2(s, t) {
  const e = [...s.variants(t, "label"), ...s.variants(t, "sublabel")], n = s.variants(t, "sublabel").length > 0 ? 2 : 1;
  let o = Rt.char * xr(e) + Rt.margin, i = Rt.line * n + Rt.pad;
  const r = s.sideEnds(t), a = s.variants(t, "badge"), l = a.length > 0 ? Rt.badgeChar * xr(a) + Rt.badgePad : 0, c = (u) => Rt.glyph * (u + 2), h = (u) => Rt.glyph * u;
  return s.direction === "right" ? (o = Math.max(o, c(r.before) + l), i = Math.max(i, h(r.back), h(r.forward))) : (o = Math.max(o, c(r.back) + l, c(r.forward)), i = Math.max(i, h(r.before))), i > o && (o = i), { width: o, height: i, before: r.before > 0 ? Rt.before : 0 };
}
function M2(s) {
  const t = s.scene.item, e = s.tags();
  return t === void 0 && e.length === 0 ? Rt.token : Rt.char * ((t !== void 0 ? Jo(t) : 0) + (e.length > 0 ? 1 + xr(e) : 0)) + Rt.margin;
}
function S2(s, t) {
  const e = s.variants(t, "label");
  return e.length > 0 ? Rt.char * xr(e) + Rt.pad : Rt.plateEmpty;
}
function O2(s) {
  const t = s.steps.flatMap((e) => e.title !== void 0 ? [e.title] : []);
  return t.length === 0 ? 0 : Math.max(...t.map(Jo)) <= Rt.titleChars ? Rt.titleShort : Rt.titleLong;
}
function E2(s) {
  const t = new Br(s), e = /* @__PURE__ */ new Map();
  for (const g of t.states) e.set(g, $2(t, g));
  const n = M2(t), o = /* @__PURE__ */ new Map();
  for (const g of t.transitions) o.set(g, S2(t, g));
  const i = t.direction === "right", r = t.layers, a = [];
  r.forEach((g, b) => {
    const m = b === r.length - 1, y = new Set(g), $ = t.transitions.filter((v) => {
      const w = t.transition(v);
      if (!w || !y.has(w.from)) return !1;
      const k = t.kind(v);
      return k === "within" || k === "forward" && t.layer(w.to) === b + 1;
    });
    m && !$.some((v) => t.kind(v) === "within") || (i ? a.push(Math.max(Rt.space, ...$.map((v) => o.get(v) ?? 0)) + Rt.space) : a.push($.some((v) => t.variants(v, "label").length > 0) ? Rt.downLabel + Rt.space : Rt.space));
  });
  const l = Rt.band * t.transitions.filter((g) => t.kind(g) === "backward" && t.layer(t.transition(g)?.from ?? "") - t.layer(t.transition(g)?.to ?? "") >= 2).length, c = s.start !== void 0 && t.isState(s.start) ? Rt.entry : 0, h = a.reduce((g, b) => g + b, 0), u = (g) => g.reduce((b, m, y) => {
    const $ = e.get(m), v = g[y + 1], w = v !== void 0 && (e.get(v)?.before ?? 0) === 0 ? Rt.spread : 0, k = i ? $.height + Rt.tokenGap + Rt.token : $.width + Rt.tokenGap + n;
    return b + $.before + k + Rt.pad + w;
  }, 0);
  let d, f;
  i ? (d = Rt.margin + c + r.reduce((g, b) => g + Math.max(n, ...b.map((m) => e.get(m)?.width ?? 0)), 0) + h, f = Rt.margin + l + Math.max(0, ...r.map(u))) : (f = Rt.margin + c + r.reduce((g, b) => g + Math.max(Rt.token, ...b.map((m) => e.get(m)?.height ?? 0)), 0) + h, d = Rt.margin + l + Math.max(0, ...r.map(u))), t.hasCallouts() && (d += Rt.callout);
  const p = O2(s);
  return { states: e, token: n, plates: o, spaces: a, band: l, width: d, height: f, title: p, pictureWidth: d + Rt.pictureX, pictureHeight: f + Rt.pictureY + p };
}
function Su(s) {
  const t = [...s.states.flatMap((n) => [...s.variants(n, "label"), ...s.variants(n, "sublabel")]), ...s.transitions.flatMap((n) => s.variants(n, "label"))];
  s.scene.item !== void 0 && t.push(s.scene.item);
  const e = [...new Set(t)].sort((n, o) => Jo(o) - Jo(n) || n.localeCompare(o)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${Ct(e)})` : "";
}
const Oo = /* @__PURE__ */ new Map(), T2 = 64;
function _2(s) {
  const t = E2(s), e = new Br(s), n = Mu(t.pictureWidth), o = Mu(t.pictureHeight), i = S(e.root ?? "start"), r = 'Steps whose "camera" names a few states still show those readable.', a = e.hasCallouts() ? " Any callout in the scene widens the picture by a column for its bubble." : "";
  return e.direction === "right" ? {
    width: n,
    height: o,
    narrower: `Shorten the labels of states and transitions and the item${Su(e)}, use "direction": "down" for a long life, or split the life into two scenes.${a} ${r}`,
    lower: `Put fewer states at the same number of transitions from ${i}, shorten sublabels so that fewer states need two lines, or split the life into two scenes. ${r}`
  } : {
    width: n,
    height: o,
    narrower: `Shorten the labels of states and the item${Su(e)}, put fewer states at the same number of transitions from ${i}, or split the life into two scenes.${a} ${r}`,
    lower: `Use "direction": "right" for a short life with few layers, or split the life into two scenes. ${r}`
  };
}
function R2(s) {
  const t = JSON.stringify(s), e = Oo.get(t);
  if (e) return e;
  const n = _2(s);
  if (Oo.size >= T2) {
    const o = Oo.keys().next().value;
    o !== void 0 && Oo.delete(o);
  }
  return Oo.set(t, n), n;
}
const ee = {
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
}, Qo = "move", kr = "place", $r = "tag", z2 = [Qo, kr, $r], Fo = 1200, C2 = 800, A2 = 300, Ou = ":token";
function I2(s, t, e) {
  const n = e.via;
  if (n !== void 0 && n.length > 0) {
    const o = s.transition(n[n.length - 1] ?? "");
    return o ? o.to : t;
  }
  return e.at === void 0 ? t : e.at === null ? null : s.isState(e.at) ? e.at : t;
}
function Yp(s, t, e, n) {
  return s.between(t, e).filter((o) => n.has(o));
}
function P2(s, t, e, n, o) {
  if (t === null) return [];
  if (t.via !== void 0 && t.via.length > 0) return [...t.via];
  if (e === null || n === null || e === n) return [];
  const i = Yp(s, e, n, o);
  return i.length === 1 ? i : [];
}
function qp(s) {
  return {
    kinds: z2,
    initial: () => ({ at: null, tag: null }),
    lasting: (t, e) => {
      const n = I2(s, t.at, e), o = e.tag !== void 0 ? e.tag : t.tag;
      return n === t.at && o === t.tag ? t : { at: n, tag: o };
    },
    moment: (t, e) => {
      const n = e.previous?.lasting.at ?? null;
      return { from: n, route: P2(s, t, n, e.lasting.at, e.visible) };
    },
    seeds: (t) => {
      const { prev: e, cur: n } = t, o = [], i = n.moment.route, r = e.lasting.at, a = n.lasting.at;
      if (i.length > 0) {
        const l = i.map((c) => {
          const h = s.transition(c)?.to;
          return { duration: Fo, arrives: h !== void 0 ? [h] : [] };
        });
        o.push({ id: Qo, kind: Qo, targets: [...i], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: l, self: Ou } });
      } else r !== a && o.push({ id: kr, kind: kr, targets: a !== null ? [a] : [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: C2, arrives: [] }], self: null } });
      if (e.lasting.tag !== n.lasting.tag) {
        const l = { id: $r, kind: $r, targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t1", duration: Ft.short } };
        i.length > 0 && (l.waitFor = Ou), o.push(l);
      }
      return o;
    }
  };
}
const L2 = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
function ga(s) {
  return L2[s] ?? String(s);
}
function ma(s) {
  const t = s.map(S);
  return t.length <= 1 ? t.join("") : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1] ?? ""}`;
}
function ba(s) {
  return s.join(", ");
}
function Eu(s) {
  return s < 0 ? "before the first step" : `at the end of step ${String(s)}`;
}
function j2(s) {
  if (s === void 0) return null;
  const t = s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return /^[a-z][a-z0-9-]*$/.test(t) ? t : null;
}
class N2 {
  constructor(t, e) {
    this.model = t, this.refs = e, this.sink = e.sink;
  }
  model;
  refs;
  sink;
  get scene() {
    return this.model.scene;
  }
  noState(t, e) {
    const n = this.model.states, o = cr(e, n), i = `States: ${ba(n)}.`;
    if (this.model.isTransition(e)) {
      this.sink.error(t, `${S(e)} is a transition, not a state.`, i);
      return;
    }
    this.sink.error(t, `No state with id ${S(e)}.`, o !== void 0 ? `Did you mean ${S(o)}? ${i}` : i);
  }
  structure(t) {
    const { model: e, scene: n, sink: o } = this;
    for (const r of e.index.duplicates)
      r.id.includes("->") || o.error([...r.path, "id"], `The id ${S(r.id)} is already used at ${os(r.first)}.`, "Ids are unique in the whole scene, states and transitions together. Rename one of the two.");
    const i = n.states.length;
    (i < ee.states.recommendedMin || i > ee.states.recommended) && o.warn(["states"], `The scene has ${String(i)} ${i === 1 ? "state" : "states"}; ${String(ee.states.recommendedMin)} to ${String(ee.states.recommended)} read best.`, i > ee.states.recommended ? "Leave out states the story does not visit, or split the life into two scenes." : void 0), ss(o, ["transitions"], n.transitions.length, ee.transitions, "transitions in a states scene", "Leave out transitions the story does not take, or split the life into two scenes."), _t(o, ["item"], n.item, ee.item, "The item"), _t(o, ["title"], n.title, et.sceneTitle, "The title"), _t(o, ["summary"], n.summary, et.summary, "The summary"), n.start !== void 0 && !e.isState(n.start) && this.noState(["start"], n.start), n.states.forEach((r, a) => {
      const l = ["states", a];
      _t(o, [...l, "label"], r.label, ee.label, "The label"), _t(o, [...l, "sublabel"], r.sublabel, ee.sublabel, "The sublabel"), ae(o, l, { note: r.note, ref: r.ref, data: r.data });
    }), n.transitions.forEach((r, a) => {
      const l = ["transitions", a];
      _t(o, [...l, "label"], r.label, ee.label, "The label"), ae(o, l, { note: r.note, ref: r.ref, data: r.data });
      for (const c of ["from", "to"]) e.isState(r[c]) || this.noState([...l, c], r[c]);
    }), this.parallel(t);
  }
  parallel(t) {
    const e = /* @__PURE__ */ new Map();
    (t.transitions ?? []).forEach((n, o) => {
      const i = `${n.from}\0${n.to}`;
      e.set(i, [...e.get(i) ?? [], o]);
    });
    for (const n of e.values()) {
      if (n.length < 2) continue;
      const o = n.map((c) => t.transitions?.[c]).filter((c) => c !== void 0), i = n.find((c) => t.transitions?.[c]?.id === void 0), r = o[0];
      if (i === void 0 || !r) continue;
      const a = /* @__PURE__ */ new Set(), l = o.slice(0, 2).map((c, h) => {
        let u = c.id ?? j2(c.label) ?? (c.from === c.to ? `${c.from}-${String(h + 1)}` : `${c.from}-${c.to}-${String(h + 1)}`);
        return a.has(u) && (u = `${u}-${String(h + 1)}`), a.add(u), S(u);
      });
      this.sink.error(["transitions", i, "id"], `${ga(n.length)} transitions go from ${S(r.from)} to ${S(r.to)}.`, `Give each of them an "id", for example ${l.join(" and ")}.`);
    }
  }
  leavingText(t) {
    const e = this.model.leaving(t);
    return e.length > 0 ? ba(e) : "none";
  }
  visibleFrom(t, e) {
    const n = this.refs.states.find((i) => i.index > t && i.drawn.has(e));
    if (n) return `It becomes visible at step ${String(n.index)}.`;
    const o = this.refs.states.find((i) => i.index >= 0 && i.drawn.has(e));
    return o ? `It is visible at step ${String(o.index)}.` : "It is not visible at any step.";
  }
  via(t, e) {
    const n = e.via;
    if (n === void 0) return !0;
    const { model: o, sink: i } = this, r = ["steps", t, "via"];
    if (n.length === 0)
      return i.error(r, '"via" is empty.', 'List at least one transition, or use "at".'), !1;
    n.length > ee.via.recommended && i.warn(r, `"via" lists ${String(n.length)} transitions; up to ${String(ee.via.recommended)} read well.`, "Split a longer cycle over two steps.");
    const a = this.refs.states[t + 1], l = this.refs.states[t];
    if (!a || !l) return !1;
    let c = !0;
    if (n.forEach((d, f) => {
      const p = [...r, f];
      if (o.isState(d)) {
        i.error(p, `"via[${String(f)}]" names ${S(d)}, a state.`, `"via" lists transitions. To put the token on ${S(d)}, write "at": ${S(d)}.`), c = !1;
        return;
      }
      if (!o.isTransition(d)) {
        const g = cr(d, o.transitions);
        i.error(p, `No transition with id ${S(d)}.`, `${g !== void 0 ? `Did you mean ${S(g)}? ` : ""}Transitions: ${ba(o.transitions)}.`), c = !1;
        return;
      }
      if (!a.drawn.has(d)) {
        const b = a.objects.get(d)?.hidden === !0 ? `Transition ${S(d)} is hidden at step ${String(t)}.` : `Transition ${S(d)} is not drawn at step ${String(t)}: ${this.refs.reason(d, a)}.`;
        i.error(p, b, `Show it in this step or earlier. ${this.visibleFrom(t, d)}`), c = !1;
      }
    }), !n.every((d) => o.isTransition(d))) return !1;
    const h = l.lasting.at;
    if (h === null)
      return i.error(r, `The token is not on any state ${Eu(t - 1)}.`, 'Put it on a state with "at" in an earlier step, or use "at" instead of "via" in this step.'), !1;
    const u = o.transition(n[0] ?? "");
    u && u.from !== h && (i.error([...r, 0], `The token is on ${S(h)} ${Eu(t - 1)}, but ${S(u.id)} leaves ${S(u.from)}.`, `The first transition must leave ${S(h)}. Transitions leaving it: ${this.leavingText(h)}.`), c = !1);
    for (let d = 1; d < n.length; d++) {
      const f = o.transition(n[d - 1] ?? ""), p = o.transition(n[d] ?? "");
      !f || !p || p.from === f.to || (i.error([...r, d], `"via[${String(d)}]" leaves ${S(p.from)}, but "via[${String(d - 1)}]" ends at ${S(f.to)}.`, `Each transition must leave the state where the one before it ends. Transitions leaving ${S(f.to)}: ${this.leavingText(f.to)}.`), c = !1);
    }
    return c;
  }
  at(t, e) {
    const { model: n, sink: o } = this, i = e.at, r = ["steps", t, "at"];
    if (i !== void 0 && e.via !== void 0)
      return o.error(["steps", t], 'The step has both "at" and "via".', 'Use "via" to move along transitions, or "at" to put the token on a state.'), !1;
    if (typeof i != "string") return !0;
    if (i === "")
      return o.error(r, '"at" is empty.', "Name a state, or write null to take the token off the picture."), !1;
    if (n.isTransition(i))
      return o.error(r, `${S(i)} is a transition, not a state.`, `"at" names a state. To move the token along ${S(i)}, write "via": [${S(i)}].`), !1;
    if (!n.isState(i))
      return this.noState(r, i), !1;
    const a = this.refs.states[t], l = this.refs.states[t + 1], c = a?.lasting.at ?? null;
    if (!l || c === null || c === i) return !0;
    const h = Yp(n, c, i, l.visible);
    if (h.length >= 2)
      return o.error(r, `${ga(h.length)} visible transitions go from ${S(c)} to ${S(i)}: ${ma(h)}.`, `Name the one the token takes with "via", for example "via": [${S(h[h.length - 1] ?? "")}].`), !1;
    if (h.length === 0) {
      const u = n.between(c, i);
      u.length > 0 && o.warn(r, `The token jumps from ${S(c)} to ${S(i)} because ${ma(u)} ${u.length === 1 ? "is" : "are"} hidden at step ${String(t)}.`, `Show ${u.length === 1 ? "it" : "one of them"} to make the token travel along it.`);
    }
    return !0;
  }
  tokenState(t, e) {
    const n = this.refs.states[t + 1], o = this.refs.states[t], i = n?.lasting.at ?? null;
    if (!n || !o || i === null || n.drawn.has(i)) return;
    const r = e.at !== void 0 || e.via !== void 0, a = `The token is on ${S(i)}, which is hidden at step ${String(t)}.`;
    if (r) {
      this.sink.error(["steps", t, e.via !== void 0 ? "via" : "at"], a, `Show ${S(i)} in this step or earlier.`);
      return;
    }
    if (!o.drawn.has(i) && o.lasting.at === i) return;
    const l = (e.hide ?? []).indexOf(i);
    this.sink.error(l >= 0 ? ["steps", t, "hide", l] : ["steps", t], a, `Move the token first ("at", "via" or "at": null), or do not hide ${S(i)}.`);
  }
  common(t, e) {
    const { sink: n } = this, o = n.errors.length, i = n.warnings.length;
    this.refs.checkCommon(t, e);
    const r = {
      'A state cannot have the status "active".': 'The token shows the current state. Move it with "at" or "via", or use "ok", "busy", "error" or "off".',
      'A transition cannot have the status "active".': 'The taken plate already shows the transition the token travels. Move the token with "via", or use "error" or "off".'
    };
    for (let l = o; l < n.errors.length; l++) {
      const c = n.errors[l], h = r[c.message];
      h !== void 0 && (c.hint = h);
    }
    const a = /* @__PURE__ */ new Set();
    for (const l of Object.keys(e.set ?? {})) for (const c of ["label", "sublabel"]) a.add(os(["steps", t, "set", l, c]));
    for (let l = n.warnings.length - 1; l >= i; l--) a.has(n.warnings[l].path) && n.warnings.splice(l, 1);
    for (const [l, c] of Object.entries(e.set ?? {}))
      _t(n, ["steps", t, "set", l, "label"], c.label, ee.label, "The label"), _t(n, ["steps", t, "set", l, "sublabel"], c.sublabel, ee.sublabel, "The sublabel");
    _t(n, ["steps", t, "tag"], e.tag, ee.tag, "The tag");
  }
  step(t) {
    const e = this.scene.steps[t];
    if (!e) return;
    this.common(t, e);
    const n = this.at(t, e), o = this.via(t, e);
    n && o && this.tokenState(t, e);
    const i = this.refs.states[t + 1];
    typeof e.tag == "string" && i && i.lasting.at === null && this.sink.warn(["steps", t, "tag"], `The tag ${S(e.tag)} is set at step ${String(t)}, but the token is not on the picture there, so it is not drawn.`, 'Put the token on a state with "at" in this step or earlier.');
  }
  warnings() {
    const { model: t, scene: e, sink: n } = this, o = t.root;
    if (e.start !== void 0 && t.isState(e.start) && !e.steps.some((i) => typeof i.at == "string" || (i.via ?? []).length > 0) && n.warn(["start"], `"start" is ${S(e.start)}, but no step has "at" or "via", so the token is never drawn.`, `Put the token on the picture with "at": ${S(e.start)} in the step where the story of the thing begins.`), e.transitions.forEach((i, r) => {
      t.isFinal(i.from) && t.isState(i.to) && n.warn(["transitions", r], `${S(i.from)} is final, but ${S(i.id)} leaves it.`, `Remove "final" from ${S(i.from)}, or leave the transition out.`);
    }), o !== null)
      for (const i of t.unreachable) {
        const r = e.states.findIndex((a) => a.id === i);
        n.warn(["states", r], `${S(i)} cannot be reached from ${S(o)}, so it is drawn after the last layer, as if it came last.`, "Lead to it from an earlier state, or begin the scene at a state from which every state can be reached.");
      }
    this.crowding(), this.sides();
  }
  crowding() {
    const { model: t, sink: e } = this, n = t.direction, o = ee.layers[n], i = t.layers.length;
    if (i > o) {
      const l = n === "right" ? `Use "direction": "down", which takes up to ${String(ee.layers.down)}, or split the life into two scenes.` : "Split the life into two scenes.";
      e.warn(["states"], `The scene has ${String(i)} layers; with ${S(n)} more than ${String(o)} make the text small when the whole scene is shown.`, l);
    }
    const r = ee.perLayer[n], a = n === "right" ? "column" : "row";
    t.layers.forEach((l) => {
      if (l.length <= r) return;
      const c = new Set(l.map((b) => t.parent(b))), h = [...c][0], u = t.layer(l[0] ?? ""), f = l.every((b) => t.unreachable.includes(b)) ? `because none of them can be reached from ${S(t.root ?? "")}` : c.size === 1 && h !== void 0 ? `because each is one transition from ${S(h)}` : `because each is ${String(u)} transitions from ${S(t.root ?? "")}`, p = t.scene.states.findIndex((b) => b.id === l[0]), g = n === "down" ? `, or use "direction": "right", which takes ${String(ee.perLayer.right)}` : "";
      e.warn(["states", p], `${ma(l)} stand in one ${a}, ${f}; with ${S(n)} more than ${String(r)} states in one ${a} make the text small.`, `Lead to some of them through an intermediate state, or split the life into two scenes${g}.`);
    });
  }
  sides() {
    const { model: t, sink: e } = this, n = k2[t.direction];
    t.scene.states.forEach((o, i) => {
      if (!t.isState(o.id)) return;
      const r = t.sideEnds(o.id);
      for (const a of ["back", "forward", "before"]) {
        const l = r[a];
        l <= ee.endsPerSide || e.warn(["states", i], `${ga(l)} lines end on the ${n[a]} side of ${S(o.id)}; the state grows to hold them and the scene gets smaller.`, "Lead some of them to an intermediate state, or split the scene.");
      }
    });
  }
}
function W2(s, t, e) {
  const n = new Br(t), i = new We(n.index, t.steps, qp(n)).refs(e.sink), r = new N2(n, i);
  r.structure(s), un(e.sink, t.steps.length, e.inDeck), t.steps.forEach((a, l) => r.step(l)), r.warnings();
}
function jo(s) {
  return se(s, s, 1);
}
function D2(s, t, e, n, o) {
  const i = s.state(t - 1), r = s.state(t), a = i.lasting.at, l = r.lasting.at, c = i.lasting.tag, h = r.lasting.tag, u = r.moment.route, d = n.byId.get($r), f = se(c, h, d ? Qt(d, e) : 1), p = n.byId.get(Qo), g = n.byId.get(kr), b = (m) => {
    const y = [];
    return a !== null && m < 1 && y.push({ at: { kind: "rest", state: a }, tag: jo(c), opacity: 1 - m }), l !== null && m > 0 && y.push({ at: { kind: "rest", state: l }, tag: jo(h), opacity: m }), y;
  };
  if (p && u.length > 0) {
    const m = Qt(p, e);
    if (o === "reduced")
      return a === l && l !== null ? [{ at: { kind: "rest", state: l }, tag: f, opacity: 1 }] : b(m);
    if (e < p.start) return a !== null ? [{ at: { kind: "rest", state: a }, tag: jo(c), opacity: 1 }] : [];
    if (m >= 1) return l !== null ? [{ at: { kind: "rest", state: l }, tag: f, opacity: 1 }] : [];
    const y = e - p.start, $ = Math.min(u.length - 1, Math.max(0, Math.floor(y / Fo))), v = St((y - Fo * $) / Fo);
    return [{ at: { kind: "path", transition: u[$] ?? "", fraction: Ie(v) }, tag: jo(c), opacity: 1 }];
  }
  return g ? b(Qt(g, e)) : l !== null ? [{ at: { kind: "rest", state: l }, tag: f, opacity: 1 }] : [];
}
function G2(s, t, e, n, o) {
  const i = s.state(t - 1), r = s.state(t), a = /* @__PURE__ */ new Map(), l = gs(e, o);
  if (l > 0) for (const d of i.moment.route) a.set(d, l);
  const c = n.byId.get(Qo);
  if (!c) return a;
  const h = r.moment.route, u = /* @__PURE__ */ new Set();
  return h.forEach((d, f) => {
    if (u.has(d)) return;
    u.add(d);
    const p = o === "reduced" ? Qt(c, e) : St((e - (c.start + Fo * f)) / A2);
    a.set(d, Math.max(a.get(d) ?? 0, p));
  }), a;
}
function Z2(s, t, e, n) {
  if (n !== "full") return !1;
  const o = t.state(e);
  return o.pulse.length > 0 ? !0 : s.states.some((i) => o.objects.get(i)?.status === "busy");
}
function F2(s, t, e, n, o, i) {
  const r = Math.max(0, n);
  return {
    common: t.commonFrame(e, r, o, i),
    loops: Z2(s, t, e, i),
    step: e,
    t: r,
    motion: i,
    objects: t.objectFrames(e, r, o, i, () => 1),
    tokens: D2(t, e, r, o, i),
    taken: G2(t, e, r, o, i),
    busyPhase: Ln(r, i)
  };
}
function Tu(s, t, e, n, o) {
  const i = s.state(t), r = s.settled(t, e, n, o), a = o ? gs(e, n) : 0, l = /* @__PURE__ */ new Map();
  if (a > 0) for (const h of i.moment.route) l.set(h, a);
  const c = i.lasting.at;
  return {
    common: r.common,
    step: t,
    t: 0,
    motion: n,
    objects: r.objects,
    tokens: c !== null ? [{ at: { kind: "rest", state: c }, tag: jo(i.lasting.tag), opacity: 1 }] : [],
    taken: l,
    busyPhase: 0
  };
}
function H2(s, t, e) {
  const n = e.objects.get(t)?.label ?? null;
  if (n !== null) return n;
  const o = s.transition(t);
  return o ? `${e.objects.get(o.from)?.label ?? o.from} → ${e.objects.get(o.to)?.label ?? o.to}` : t;
}
function Kp(s, t) {
  const e = s.state(t) ?? s.transition(t), n = {};
  return e?.note !== void 0 && (n.note = e.note), e?.ref !== void 0 && (n.ref = e.ref), e?.data !== void 0 && (n.data = e.data), n;
}
function B2(s, t) {
  return `${s !== void 0 ? `The token ${S(s)}` : "The token"}${t !== null ? ` (${t})` : ""} is here now.`;
}
function V2(s, t, e, n) {
  const o = [], i = (h) => n.objects.get(h)?.label ?? null;
  for (const h of s.leaving(t)) {
    const u = s.transition(h)?.to;
    u === void 0 || !e.drawn.has(h) || !e.drawn.has(u) || o.push({ role: "leads-to", id: u, label: e.label(u), via: h, viaLabel: i(h) });
  }
  for (const h of s.entering(t)) {
    const u = s.transition(h)?.from;
    u === void 0 || !e.drawn.has(h) || !e.drawn.has(u) || o.push({ role: "reached-from", id: u, label: e.label(u), via: h, viaLabel: i(h) });
  }
  const r = s.scene.start === t, a = s.isFinal(t), l = n.lasting.at === t, c = [];
  return r && c.push("Start state."), a && c.push("Final state."), l && c.push(B2(s.scene.item, n.lasting.tag)), {
    type: "state",
    noun: "State",
    ...Kp(s, t),
    extra: { final: a, start: r, current: l, tag: l ? n.lasting.tag : null },
    relations: o,
    inline: c
  };
}
function U2(s, t, e, n) {
  const o = s.transition(t);
  if (!o) return;
  const i = [];
  e.drawn.has(o.from) && i.push({ role: "from", id: o.from, label: e.label(o.from) }), e.drawn.has(o.to) && i.push({ role: "to", id: o.to, label: e.label(o.to) });
  const r = n.moment.route.includes(t), a = i.map((l) => `${l.role === "from" ? "From" : "To"}: ${l.label}.`).join(" ");
  return {
    type: "transition",
    noun: "Transition",
    ...Kp(s, t),
    extra: { from: o.from, to: o.to, taken: r },
    relations: i,
    told: ["from", "to"],
    inline: r ? ["Taken at this step."] : [],
    sentences: a.length > 0 ? [a] : []
  };
}
function X2(s) {
  const t = s.model;
  return {
    state: (e) => s.state(e),
    order: (e) => [...t.states.filter((n) => e.has(n)), ...t.transitions.filter((n) => e.has(n))],
    label: (e, n) => H2(t, e, n),
    facts: (e, n) => {
      const o = n.state;
      return t.isState(e) ? V2(t, e, n, o) : t.isTransition(e) ? U2(t, e, n, o) : void 0;
    }
  };
}
function Y2(s, t, e) {
  const n = s.state(Math.max(-1, Math.min(s.stepCount - 1, e.step))), o = [];
  for (const i of s.model.states) {
    const r = t.states.get(i);
    r && n.drawn.has(i) && o.push({ id: i, form: "body", rect: r.rect, radius: r.radius });
  }
  for (const i of s.model.transitions) {
    const r = t.lines.get(i);
    r && n.drawn.has(i) && o.push({ id: i, form: "line", points: r.samples, areas: [r.plate.rect] });
  }
  return o;
}
function ti(s) {
  const t = [];
  for (const n of s) {
    const o = t[t.length - 1];
    o && Math.abs(o.x - n.x) < 0.01 && Math.abs(o.y - n.y) < 0.01 || t.push({ x: n.x, y: n.y });
  }
  const e = [];
  for (const n of t) {
    const o = e[e.length - 2], i = e[e.length - 1];
    o && i && Math.abs((i.x - o.x) * (n.y - i.y) - (i.y - o.y) * (n.x - i.x)) < 0.01 && (i.x - o.x) * (n.x - i.x) + (i.y - o.y) * (n.y - i.y) >= 0 ? e[e.length - 1] = n : e.push(n);
  }
  return e;
}
function Jp(s, t, e, n) {
  const o = Math.hypot(t.x - s.x, t.y - s.y), i = Math.hypot(e.x - t.x, e.y - t.y);
  return Math.max(0, Math.min(n, o / 2, i / 2));
}
function Mr(s, t, e) {
  const n = Math.hypot(t.x - s.x, t.y - s.y) || 1;
  return { x: s.x + (t.x - s.x) / n * e, y: s.y + (t.y - s.y) / n * e };
}
function _u(s, t) {
  const e = s[0];
  if (!e) return "";
  let n = `M${M(e.x)} ${M(e.y)}`;
  for (let i = 1; i < s.length - 1; i++) {
    const r = s[i - 1], a = s[i], l = s[i + 1], c = Jp(r, a, l, t), h = Mr(a, r, c), u = Mr(a, l, c);
    n += `L${M(h.x)} ${M(h.y)}Q${M(a.x)} ${M(a.y)} ${M(u.x)} ${M(u.y)}`;
  }
  const o = s[s.length - 1];
  return s.length > 1 && (n += `L${M(o.x)} ${M(o.y)}`), n;
}
function fl(s, t, e = 6) {
  const n = s[0];
  if (!n) return [];
  const o = [n];
  for (let r = 1; r < s.length - 1; r++) {
    const a = s[r - 1], l = s[r], c = s[r + 1], h = Jp(a, l, c, t), u = Mr(l, a, h), d = Mr(l, c, h);
    o.push(u);
    for (let f = 1; f < e; f++) {
      const p = f / e, g = 1 - p;
      o.push({ x: g * g * u.x + 2 * g * p * l.x + p * p * d.x, y: g * g * u.y + 2 * g * p * l.y + p * p * d.y });
    }
    o.push(d);
  }
  const i = s[s.length - 1];
  return s.length > 1 && o.push(i), ti(o);
}
function Qp(s) {
  let t = 0;
  for (let e = 1; e < s.length; e++) t += Math.hypot(s[e].x - s[e - 1].x, s[e].y - s[e - 1].y);
  return t;
}
function q2(s, t) {
  let e = 0;
  for (let n = 1; n < s.length; n++) {
    const o = s[n - 1], i = s[n], r = Math.hypot(i.x - o.x, i.y - o.y);
    if (e + r >= t && r > 0) {
      const a = (t - e) / r;
      return { point: { x: o.x + (i.x - o.x) * a, y: o.y + (i.y - o.y) * a }, index: n - 1 };
    }
    e += r;
  }
  return { point: s[s.length - 1] ?? { x: 0, y: 0 }, index: Math.max(0, s.length - 2) };
}
function ei(s, t) {
  return s.x > t.x && s.x < t.x + t.width && s.y > t.y && s.y < t.y + t.height;
}
function va(s, t) {
  return s.x < t.x + t.width && t.x < s.x + s.width && s.y < t.y + t.height && t.y < s.y + s.height;
}
function Ts(s, t) {
  return { x: s.x - t, y: s.y - t, width: s.width + 2 * t, height: s.height + 2 * t };
}
function tg(s, t, e) {
  if (ei(s, e) || ei(t, e)) return !0;
  const n = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  if (Math.max(s.x, t.x) <= n || Math.min(s.x, t.x) >= i || Math.max(s.y, t.y) <= o || Math.min(s.y, t.y) >= r) return !1;
  let a = 0, l = 1;
  const c = t.x - s.x, h = t.y - s.y, u = (d, f) => {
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
  return u(-c, s.x - n) && u(c, i - s.x) && u(-h, s.y - o) && u(h, r - s.y) && l - a > 1e-6;
}
function K2(s, t) {
  for (let e = 1; e < s.length; e++) if (tg(s[e - 1], s[e], t)) return !0;
  return !1;
}
function wa(s, t, e) {
  const n = e.x - t.x, o = e.y - t.y, i = n * n + o * o, r = i > 0 ? Math.max(0, Math.min(1, ((s.x - t.x) * n + (s.y - t.y) * o) / i)) : 0;
  return Math.hypot(s.x - (t.x + n * r), s.y - (t.y + o * r));
}
function J2(s, t, e) {
  if (tg(t, e, s)) return 0;
  const n = [
    { x: s.x, y: s.y },
    { x: s.x + s.width, y: s.y },
    { x: s.x + s.width, y: s.y + s.height },
    { x: s.x, y: s.y + s.height }
  ];
  let o = 1 / 0;
  for (const i of n) o = Math.min(o, wa(i, t, e));
  for (let i = 0; i < 4; i++) {
    const r = n[i], a = n[(i + 1) % 4];
    o = Math.min(o, wa(t, r, a), wa(e, r, a));
  }
  return o;
}
function Ii(s) {
  let t = 1 / 0, e = 1 / 0, n = -1 / 0, o = -1 / 0;
  for (const i of s)
    t = Math.min(t, i.x), e = Math.min(e, i.y), n = Math.max(n, i.x), o = Math.max(o, i.y);
  return t === 1 / 0 ? { x: 0, y: 0, width: 0, height: 0 } : { x: t, y: e, width: n - t, height: o - e };
}
function Ru(s, t, e) {
  const n = s.length;
  if (e) {
    for (let o = 1; o < n; o++) {
      const i = s[o - 1], r = s[o];
      if (!ei(r, t)) return { index: o, point: zu(i, r, t) };
    }
    return { index: n - 1, point: s[n - 1] ?? { x: 0, y: 0 } };
  }
  for (let o = n - 2; o >= 0; o--) {
    const i = s[o + 1], r = s[o];
    if (!ei(r, t)) return { index: o, point: zu(i, r, t) };
  }
  return { index: 0, point: s[0] ?? { x: 0, y: 0 } };
}
function zu(s, t, e) {
  let n = 0, o = 1;
  for (let i = 0; i < 30; i++) {
    const r = (n + o) / 2, a = { x: s.x + (t.x - s.x) * r, y: s.y + (t.y - s.y) * r };
    ei(a, e) ? n = r : o = r;
  }
  return { x: s.x + (t.x - s.x) * o, y: s.y + (t.y - s.y) * o };
}
function Q2(s, t, e) {
  const n = s.x - e, o = s.y - e, i = s.x + s.width + e, r = s.y + s.height + e;
  for (let a = 1; a < t.length; a++) {
    const l = t[a - 1], c = t[a];
    if (!(Math.max(l.x, c.x) < n || Math.min(l.x, c.x) > i || Math.max(l.y, c.y) < o || Math.min(l.y, c.y) > r) && J2(s, l, c) <= e)
      return !0;
  }
  return !1;
}
const dt = {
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
}, ts = { height: 22, padX: 10, gap: 4, dot: 16, halo: 3 }, hs = { padX: 6, height: 19, empty: 12, markRoom: 15, off: 4, statusOff: 12, clear: 4 }, eg = { size: j.packet.size, weight: 400, family: "sans" };
function tS(s, t) {
  const e = s.variants(t, "sublabel");
  return e.length > 0 && e.every(lc) ? j.sublabelMono : j.sublabel;
}
function pl(s, t, e) {
  const n = s !== void 0 ? e.width(s, j.packet) : 0, o = t !== null ? e.width(t, eg) : 0, i = s !== void 0 && t !== null ? ts.gap : 0;
  return s === void 0 && t === null ? { width: ts.dot, itemWidth: 0, tagWidth: 0 } : { width: Math.ceil(n + i + o) + 2 * ts.padX, itemWidth: n, tagWidth: o };
}
function eS(s, t) {
  const e = s.scene.item, n = s.tags();
  let o = pl(e, null, t).width;
  for (const i of n) o = Math.max(o, pl(e, i, t).width);
  return { width: o, height: ts.height, itemWidth: e !== void 0 ? t.width(e, j.packet) : 0 };
}
function sS(s, t, e) {
  const n = tS(s, t), o = s.variants(t, "label"), i = s.variants(t, "sublabel"), r = Math.ceil(Math.max(0, ...o.map((y) => e.width(y, j.label)), ...i.map((y) => e.width(y, n)))), a = i.length > 0, l = s.variants(t, "badge"), c = l.length > 0 ? Math.max(...l.map((y) => Kt(y, e))) : 0;
  let h = 2 * dt.padY + j.label.line + (a ? dt.subGap + n.line : 0);
  const u = s.sideEnds(t), d = s.leaving(t).filter((y) => s.kind(y) === "loop").length, f = (y, $ = 0) => y > 1 ? dt.spacing * (y - 1) + $ + 2 * dt.arcMargin : 0, p = d * (dt.loopWidth - dt.spacing);
  s.direction === "right" ? h = Math.max(h, f(u.back), f(u.forward)) : h = Math.max(h, f(u.before, p));
  const g = h / 2, b = (y, $, v = 0) => {
    if (y === 0 && !($ && c > 0)) return 0;
    const w = $ && c > 0 ? c - _e.overhang + dt.arcMargin : 2;
    return 2 * g + dt.glyphClear + w + dt.spacing * Math.max(0, y - 1) + v;
  };
  let m = r + 2 * dt.padX;
  return s.direction === "right" ? m = Math.max(m, b(u.before, !0, p)) : m = Math.max(m, b(u.back, !0), b(u.forward, !1)), h > m && (m = h), { id: t, width: Math.ceil(m), height: h, radius: g, textWidth: r, subStyle: n, hasSub: a, badge: c };
}
function ya(s, t) {
  return s === "right" ? { x: t.u, y: t.v } : { x: t.v, y: t.u };
}
function Cu(s, t, e, n, o) {
  return s === "right" ? { x: t, y: e, width: n, height: o } : { x: e, y: t, width: o, height: n };
}
function gc(s, t, e) {
  const n = s.variants(e, "label");
  if (n.length === 0) return { width: hs.empty, height: hs.empty, textWidth: 0, markRoom: 0, empty: !0 };
  const o = Math.ceil(Math.max(...n.map((r) => t.width(r, j.edgeLabel)))), i = s.marked(e) ? hs.markRoom : 0;
  return { width: o + 2 * hs.padX + i, height: hs.height, textWidth: o, markRoom: i, empty: !1 };
}
function nS(s, t, e, n) {
  if (s.sideEnds(e).before === 0) return 0;
  const i = s.leaving(e).filter((u) => s.kind(u) === "backward").length, r = s.entering(e).filter((u) => s.kind(u) === "backward").length, a = Math.max(i, r), l = a > 0 ? dt.level + dt.levelStep * (a - 1) + 10 : 0, c = s.leaving(e).filter((u) => s.kind(u) === "loop");
  let h = 0;
  return c.length > 0 && s.direction === "right" && (h = dt.loopHeight + hs.off + Math.max(...c.map((u) => gc(s, t, u).height)) + 4), Math.max(dt.band, l, h) + n;
}
function oS(s, t, e, n) {
  const o = s.direction, i = /* @__PURE__ */ new Map(), r = s.layers.map(
    (b, m) => b.map((y, $) => {
      const v = sS(s, y, t), w = { id: y, box: v, layer: m, index: $, band: nS(s, t, y, n.get(y) ?? 0), after: 0, du: o === "right" ? v.width : v.height, dv: o === "right" ? v.height : v.width, pos: 0 };
      return i.set(y, w), w;
    })
  ), a = o === "right" ? e.height : e.width;
  for (const b of r) {
    let m = 0;
    b.forEach((y, $) => {
      const v = b[$ + 1];
      y.after = v ? Math.max(dt.after, 2 * dt.gap + 2 - v.band) : dt.lastAfter, y.pos = m, m += y.band + y.dv + dt.gap + a + y.after;
    });
  }
  const l = r.map((b) => {
    const m = b[b.length - 1];
    return m ? m.pos + m.band + m.dv + dt.gap + a + m.after : 0;
  }), c = Math.max(0, ...l), h = l.map((b) => Math.round((c - b) / 2)), u = (b) => (h[b.layer] ?? 0) + b.pos + b.band + b.dv / 2, d = /* @__PURE__ */ new Map();
  for (const b of s.transitions) {
    const m = s.transition(b);
    !m || m.from === m.to || !i.has(m.from) || !i.has(m.to) || s.kind(b) !== "forward" || (d.set(m.from, [...d.get(m.from) ?? [], m.to]), d.set(m.to, [...d.get(m.to) ?? [], m.from]));
  }
  const f = (b) => {
    if (b.length === 0) return null;
    const m = [...b].sort(($, v) => $ - v), y = Math.floor((m.length - 1) / 2);
    return m[y];
  }, p = (b) => {
    const m = r[b] ?? [], y = l[b] ?? 0, $ = [];
    for (const w of m)
      for (const k of d.get(w.id) ?? []) {
        const E = i.get(k);
        !E || E.layer === b || $.push(u(E) - (w.pos + w.band + w.dv / 2));
      }
    const v = f($);
    v !== null && (h[b] = Math.round(Math.max(0, Math.min(c - y, v))));
  }, g = l.indexOf(c);
  for (let b = 0; b < 3; b++) {
    for (let m = 0; m < r.length; m++) m !== g && p(m);
    for (let m = r.length - 1; m >= 0; m--) m !== g && p(m);
  }
  return { model: s, dir: o, token: e, slots: i, layers: r, offsets: h };
}
class iS {
  constructor(t, e, n, o, i) {
    this.plan = t, this.measure = e, this.gapExtra = n, this.trackExtra = o, this.policy = i, this.dir = t.dir, this.model = t.model;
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
    const e = this.slot(t);
    return (this.plan.offsets[e.layer] ?? 0) + e.pos + e.band + e.dv / 2;
  }
  topV(t) {
    const e = this.slot(t);
    return (this.plan.offsets[e.layer] ?? 0) + e.pos + e.band;
  }
  run() {
    this.orderEnds(), this.planGaps(), this.placeColumns(), this.placeTracks();
  }
  sorted(t, e) {
    const n = new Map(this.model.transitions.map((o, i) => [o, i]));
    return [...t].sort((o, i) => e(o) - e(i) || (n.get(o) ?? 0) - (n.get(i) ?? 0));
  }
  orderEnds() {
    const t = this.model, e = { forward: /* @__PURE__ */ new Map(), back: /* @__PURE__ */ new Map(), before: /* @__PURE__ */ new Map() };
    for (const n of t.states) {
      const o = this.centreV(n), i = (u) => {
        const d = t.transition(u);
        if (!d) return 0;
        if (t.kind(u) === "within") {
          const p = d.from === n ? d.to : d.from, g = this.centreV(p) > o, b = Math.abs(this.centreV(p) - o);
          return g ? 11e5 - b : -11e5 + b;
        }
        return this.centreV(d.to);
      }, r = [...t.leaving(n).filter((u) => t.kind(u) === "forward" || t.kind(u) === "within"), ...t.entering(n).filter((u) => t.kind(u) === "within")];
      e.forward.set(n, this.sorted(r, i));
      const a = t.entering(n).filter((u) => t.kind(u) === "forward");
      e.back.set(n, this.sorted(a, (u) => this.centreV(t.transition(u)?.from ?? n) * 1e3 + this.fanIndex(u)));
      const l = this.sorted(
        t.leaving(n).filter((u) => t.kind(u) === "backward"),
        (u) => -t.layer(t.transition(u)?.to ?? n)
      ), c = t.leaving(n).filter((u) => t.kind(u) === "loop"), h = this.sorted(
        t.entering(n).filter((u) => t.kind(u) === "backward"),
        (u) => -t.layer(t.transition(u)?.from ?? n)
      );
      e.before.set(n, [...l, ...c, ...h]), l.forEach((u, d) => this.setLevel(u, "out", dt.level + dt.levelStep * d)), h.forEach((u, d) => this.setLevel(u, "in", dt.level + dt.levelStep * (h.length - 1 - d)));
    }
    for (const n of t.states)
      this.spread(n, "forward", e.forward.get(n) ?? []), this.spread(n, "back", e.back.get(n) ?? []), this.spread(n, "before", e.before.get(n) ?? []);
  }
  fanIndex(t) {
    const e = this.model.transition(t);
    if (!e) return 0;
    const n = this.model.leaving(e.from).filter((i) => this.model.kind(i) === "forward"), o = this.centreV(e.to);
    return n.filter((i) => this.centreV(this.model.transition(i)?.to ?? "") < o).length;
  }
  setLevel(t, e, n) {
    const o = this.levels.get(t) ?? { out: 0, in: 0 };
    o[e] = n, this.levels.set(t, o);
  }
  setEnd(t, e, n, o) {
    const i = this.ends.get(t) ?? { out: { side: n, pos: o }, in: { side: n, pos: o } };
    i[e] = { side: n, pos: o }, this.ends.set(t, i);
  }
  sideRange(t, e) {
    const n = this.slot(t), o = n.box, i = o.radius, r = this.dir === "right" == (e !== "before");
    if (e === "before") {
      const h = n.du;
      if (r) return [dt.arcMargin, h - dt.arcMargin];
      const u = o.badge > 0 ? o.badge - _e.overhang + dt.arcMargin : 2;
      return [i + dt.glyphClear, h - i - u];
    }
    const a = n.dv;
    if (r) return [dt.arcMargin, a - dt.arcMargin];
    const c = e === "back" && o.badge > 0 ? o.badge - _e.overhang + dt.arcMargin : 2;
    return [i + dt.glyphClear, a - i - c];
  }
  spread(t, e, n) {
    if (n.length === 0) return;
    const o = this.model, i = [];
    for (const u of n) {
      const d = o.transition(u);
      d && (o.kind(u) === "loop" ? (i.push({ t: u, end: "out", gap: dt.spacing }), i.push({ t: u, end: "in", gap: dt.loopWidth })) : i.push({ t: u, end: d.from === t ? "out" : "in", gap: dt.spacing }));
    }
    let r = 0;
    i.forEach((u, d) => {
      d > 0 && (r += u.gap);
    });
    const [a, l] = this.sideRange(t, e), c = (a + l) / 2;
    let h = Math.max(a, Math.min(l - r, c - r / 2));
    l - a < r && (h = c - r / 2), i.forEach((u, d) => {
      d > 0 && (h += u.gap), this.setEnd(u.t, u.end, e, h);
    });
  }
  zPref(t, e) {
    const n = this.model.transition(t);
    if (!n) return "entry";
    const o = e.filter((r) => this.model.transition(r)?.to === n.to).length, i = e.filter((r) => this.model.transition(r)?.from === n.from).length;
    return o <= 1 ? "entry" : i <= 1 ? "exit" : "entry";
  }
  exitV(t) {
    const e = this.model.transition(t), n = this.ends.get(t);
    return !e || !n ? 0 : this.vOf(e.from, n.out.side, n.out.pos);
  }
  entryV(t) {
    const e = this.model.transition(t), n = this.ends.get(t);
    return !e || !n ? 0 : this.vOf(e.to, n.in.side, n.in.pos);
  }
  vOf(t, e, n) {
    return e === "before" ? this.topV(t) : this.topV(t) + n;
  }
  levelV(t, e) {
    const n = this.model.transition(t), o = this.levels.get(t)?.[e] ?? dt.level, i = e === "out" ? n?.from : n?.to;
    return this.topV(i ?? "") - o;
  }
  planGaps() {
    const t = this.model, e = this.plan.layers.length, n = Array.from({ length: e }, () => []), o = Array.from({ length: e }, () => []), i = Array.from({ length: e }, () => []), r = Array.from({ length: e }, () => []), a = Array.from({ length: e }, () => []), l = Array.from({ length: e }, () => []), c = Array.from({ length: e }, () => 0), h = Array.from({ length: e }, () => !1), u = Array.from({ length: e }, () => []);
    for (const d of t.transitions) {
      const f = t.transition(d);
      if (!f || !t.isState(f.from) || !t.isState(f.to)) continue;
      const p = t.kind(d), g = t.layer(f.from), b = t.layer(f.to), m = gc(t, this.measure, d);
      p === "within" ? (i[g]?.push(d), c[g] = Math.max(c[g] ?? 0, m.width), m.empty || (h[g] = !0)) : p === "forward" ? (u[g]?.push(d), c[g] = Math.max(c[g] ?? 0, m.width), m.empty || (h[g] = !0)) : p === "backward" && (g === b + 1 ? Math.abs(this.levelV(d, "out") - this.levelV(d, "in")) > 0.5 && l[b]?.push(d) : (a[g - 1]?.push(d), r[b]?.push(d)));
    }
    for (let d = 0; d < e; d++) {
      const f = (u[d] ?? []).filter((N) => Math.abs(this.exitV(N) - this.entryV(N)) > 0.5), p = f.filter((N) => this.zPref(N, f) === "entry"), g = f.filter((N) => this.zPref(N, f) === "exit"), b = (N) => {
        const ot = this.exitV(N);
        return this.entryV(N) > ot ? -1e6 - ot : 1e6 + ot;
      }, m = this.sorted(i[d] ?? [], (N) => Math.abs(this.exitV(N) - this.entryV(N))), y = (l[d] ?? []).filter((N) => this.policy === "left" || this.policy === "cost" && this.adjacentCost(N, d, "left") <= this.adjacentCost(N, d, "right")), $ = (l[d] ?? []).filter((N) => !y.includes(N)), v = this.sorted([...r[d] ?? [], ...y], (N) => this.levelV(N, "in")), w = [...m, ...v, ...this.sorted(p, b)], E = [...this.sorted([...a[d] ?? [], ...$], (N) => this.levelV(N, "out")), ...this.sorted(g, (N) => -b(N))];
      if (n[d] = w, o[d] = E, !(!(d === e - 1) || (i[d] ?? []).length > 0)) {
        this.gapWidth[d] = 0;
        continue;
      }
      const T = this.dir === "right" ? Math.max(c[d] ?? 0, 31) + 31 : h[d] ? 52 : 31, z = dt.channel * (Math.max(0, w.length - 1) + Math.max(0, E.length - 1)), P = h[d] || (c[d] ?? 0) > 0 ? this.dir === "right" ? (c[d] ?? 0) + 8 : w.length > 0 && E.length > 0 ? hs.height + 8 : 0 : 0, W = 2 * dt.edge + z + P;
      this.gapWidth[d] = Math.max(T, W) + (this.gapExtra.get(d) ?? 0);
    }
    this.channelLists = { lefts: n, rights: o };
  }
  channelLists = { lefts: [], rights: [] };
  adjacentCost(t, e, n) {
    const o = Math.min(this.levelV(t, "out"), this.levelV(t, "in")), i = Math.max(this.levelV(t, "out"), this.levelV(t, "in")), r = this.plan.layers[n === "left" ? e : e + 1] ?? [];
    let a = 0;
    for (const l of r)
      for (const [c, h] of this.ends) {
        if (c === t) continue;
        const u = this.model.transition(c);
        if (u)
          for (const d of ["out", "in"]) {
            const f = d === "out" ? u.from : u.to, p = h[d];
            if (f !== l.id || p.side !== (n === "left" ? "forward" : "back")) continue;
            const g = this.topV(f) + p.pos;
            g > o && g < i && a++;
          }
      }
    return a;
  }
  placeColumns() {
    const t = this.model, e = this.dir === "right" ? this.plan.token.width : this.plan.token.height;
    let n = dt.margin + (t.scene.start !== void 0 && t.isState(t.scene.start) ? dt.entry : 0);
    this.plan.layers.forEach((r, a) => {
      const l = Math.max(e, ...r.map((h) => h.du));
      this.columns[a] = { u0: n, width: l };
      const c = n + l / 2;
      for (const h of r) {
        const u = this.topV(h.id);
        this.placed.set(h.id, { slot: h, u0: c - h.du / 2, v0: u, uc: c, vc: u + h.dv / 2 });
      }
      n += l, this.gapStart[a] = n, n += this.gapWidth[a] ?? 0;
    });
    const { lefts: o, rights: i } = this.channelLists;
    o.forEach((r, a) => {
      const l = this.gapStart[a] ?? 0;
      r.forEach((c, h) => this.addChannel(c, "left", l + dt.edge + dt.channel * h));
    }), i.forEach((r, a) => {
      const l = (this.gapStart[a] ?? 0) + (this.gapWidth[a] ?? 0);
      r.forEach((c, h) => this.addChannel(c, "right", l - dt.edge - dt.channel * h));
    });
  }
  addChannel(t, e, n) {
    this.channels.set(t, { ...this.channels.get(t), [e]: n });
  }
  placeTracks() {
    const t = this.model;
    this.sorted(
      t.transitions.filter((n) => t.kind(n) === "backward" && t.layer(t.transition(n)?.from ?? "") - t.layer(t.transition(n)?.to ?? "") >= 2),
      (n) => t.layer(t.transition(n)?.from ?? "") - t.layer(t.transition(n)?.to ?? "")
    ).forEach((n, o) => {
      const i = t.transition(n);
      if (!i) return;
      const r = t.layer(i.from), a = t.layer(i.to);
      let l = 1 / 0;
      for (let c = a + 1; c < r; c++) l = Math.min(l, this.plan.offsets[c] ?? 0);
      this.tracks.set(n, l - dt.track - this.trackExtra - dt.trackStep * o);
    });
  }
  point(t, e, n) {
    const o = this.placed.get(t), r = o.slot.box.radius, a = this.dir === "right" == (e !== "before");
    if (e === "before") {
      const u = o.u0 + n;
      if (!a) return { u, v: o.v0 };
      const d = u - o.uc;
      return { u, v: o.v0 + (r - Math.sqrt(Math.max(0, r * r - d * d))) };
    }
    const l = o.v0 + n, c = l - o.vc, h = a ? r - Math.sqrt(Math.max(0, r * r - c * c)) : 0;
    return e === "forward" ? { u: o.u0 + o.slot.du - h, v: l } : { u: o.u0 + h, v: l };
  }
  route(t) {
    const e = this.model, n = e.transition(t), o = this.ends.get(t);
    if (!n || !o) return [];
    const i = e.kind(t), r = this.point(n.from, o.out.side, o.out.pos), a = this.point(n.to, o.in.side, o.in.pos), l = this.channels.get(t) ?? {};
    if (i === "loop") {
      const g = this.placed.get(n.from).v0 - dt.loopHeight;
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
function Au(s) {
  const t = s[s.length - 1], e = s[s.length - 2] ?? t, n = Math.hypot(t.x - e.x, t.y - e.y) || 1, o = (t.x - e.x) / n, i = (t.y - e.y) / n, r = { x: t.x - o * Gt.back, y: t.y - i * Gt.back }, a = { x: r.x - o * Gt.length, y: r.y - i * Gt.length }, l = -i * Gt.half, c = o * Gt.half, h = (u) => (Math.round(u * 100) / 100).toString();
  return { line: [...s.slice(0, -1), { x: a.x + o, y: a.y + i }], arrow: `M${h(r.x)} ${h(r.y)}L${h(a.x + l)} ${h(a.y + c)}L${h(a.x - l)} ${h(a.y - c)}Z` };
}
function Pi(s, t, e, n) {
  const o = n === "right" ? { x: e.x, y: e.y, width: e.width, height: Math.max(e.height, s.y - e.y) } : { x: e.x, y: e.y, width: Math.max(e.width, s.x - e.x), height: e.height }, i = n === "right" ? [
    { x: o.x + o.width, y: o.y + o.height },
    { x: o.x + o.width, y: o.y },
    { x: o.x, y: o.y },
    { x: o.x, y: o.y + o.height }
  ] : [
    { x: o.x + o.width, y: o.y },
    { x: o.x, y: o.y },
    { x: o.x, y: o.y + o.height },
    { x: o.x + o.width, y: o.y + o.height }
  ], r = [s, ...i, s], a = [0];
  for (let d = 1; d < r.length; d++) a.push((a[d - 1] ?? 0) + Math.hypot(r[d].x - r[d - 1].x, r[d].y - r[d - 1].y));
  const l = a[a.length - 1] ?? 0;
  let c = { seg: 0, at: 0, d: 1 / 0 };
  for (let d = 1; d < r.length; d++) {
    const f = r[d - 1], p = r[d], g = Math.hypot(p.x - f.x, p.y - f.y);
    if (g <= 0) continue;
    const b = Math.max(0, Math.min(1, ((t.x - f.x) * (p.x - f.x) + (t.y - f.y) * (p.y - f.y)) / (g * g))), m = { x: f.x + (p.x - f.x) * b, y: f.y + (p.y - f.y) * b }, y = Math.hypot(m.x - t.x, m.y - t.y);
    y < c.d && (c = { seg: d, at: (a[d - 1] ?? 0) + g * b, d: y });
  }
  const h = c.at <= l / 2, u = [s];
  if (h) for (let d = 1; d < c.seg; d++) u.push(r[d]);
  else for (let d = r.length - 2; d >= c.seg; d--) u.push(r[d]);
  return u.push(t), ti(u);
}
function No(s) {
  return { x: s.token.x + s.token.width / 2, y: s.token.y + s.token.height / 2 };
}
function rS(s, t, e, n) {
  const o = Ru(s, t.halo, !0), i = Ru(s, e.halo, !1);
  if (o.index > i.index + 1) {
    const c = Pi(No(t), o.point, t.halo, n);
    return fl(ti([...c, ...Pi(No(e), i.point, e.halo, n).reverse()]), dt.travelCorner);
  }
  const r = [o.point, ...s.slice(o.index, i.index + 1), i.point], a = Pi(No(t), o.point, t.halo, n), l = Pi(No(e), i.point, e.halo, n).reverse();
  return fl(ti([...a, ...r.slice(1, -1), ...l]), dt.travelCorner);
}
class aS {
  constructor(t, e, n, o, i, r) {
    this.model = t, this.measure = e, this.dir = n, this.lines = o, this.fixed = i, this.states = r;
  }
  model;
  measure;
  dir;
  lines;
  fixed;
  states;
  placed = /* @__PURE__ */ new Map();
  misses = [];
  loopCandidates(t, e, n, o) {
    const i = [], r = e[1], a = e[2], l = { x: (r.x + a.x) / 2, y: (r.y + a.y) / 2 };
    if (this.dir === "right")
      return [0, -0.25, 0.25, -0.5, 0.5].forEach((p, g) => i.push({ rect: { x: l.x - n.width / 2 + p * n.width, y: l.y - o - n.height, width: n.width, height: n.height }, point: l, cost: g })), i;
    const c = r.y < a.y ? r : a, h = r.y < a.y ? a : r, u = this.states.get(this.model.transition(t)?.from ?? ""), d = Math.min(c.y, u ? u.rect.y : c.y) - o - n.height, f = Math.max(h.y, u ? u.rect.y + u.rect.height : h.y) + o;
    return [0, -0.25, 0.25, -0.45].forEach((p, g) => {
      i.push({ rect: { x: c.x - n.width / 2 + p * n.width, y: d, width: n.width, height: n.height }, point: c, cost: g * 2 }), i.push({ rect: { x: h.x - n.width / 2 + p * n.width, y: f, width: n.width, height: n.height }, point: h, cost: g * 2 + 1 });
    }), i.push({ rect: { x: l.x - o - n.width, y: l.y - n.height / 2, width: n.width, height: n.height }, point: l, cost: 8 }), i;
  }
  candidates(t, e, n) {
    const o = this.lines.get(t);
    if (!o) return [];
    const i = o.corners;
    if (this.model.kind(t) === "loop") return this.loopCandidates(t, i, e, n);
    const r = [], a = Qp(i);
    let l = 0;
    for (let c = 1; c < i.length; c++) {
      const h = i[c - 1], u = i[c], d = Math.hypot(u.x - h.x, u.y - h.y);
      if (d < 6) {
        l += d;
        continue;
      }
      const f = Math.abs(u.x - h.x) >= Math.abs(u.y - h.y), p = f ? e.width : e.height, g = Math.max(0, p + 8 - d);
      [0.5, 0.35, 0.65, 0.2, 0.8, 0.08, 0.92].forEach((b) => {
        const m = { x: h.x + (u.x - h.x) * b, y: h.y + (u.y - h.y) * b }, y = l + d * b, $ = Math.abs(y - a / 2) / 40 + Math.abs(b - 0.5) * 4 + g / 3 + (f ? 0 : this.dir === "right" ? 6 : 2);
        f ? (r.push({ rect: { x: m.x - e.width / 2, y: m.y - n - e.height, width: e.width, height: e.height }, point: m, cost: $ }), r.push({ rect: { x: m.x - e.width / 2, y: m.y + n, width: e.width, height: e.height }, point: m, cost: $ + 1 })) : (r.push({ rect: { x: m.x + n, y: m.y - e.height / 2, width: e.width, height: e.height }, point: m, cost: $ }), r.push({ rect: { x: m.x - n - e.width, y: m.y - e.height / 2, width: e.width, height: e.height }, point: m, cost: $ + 1 }));
      }), l += d;
    }
    return r;
  }
  faults(t, e, n, o) {
    let i = 0;
    for (const l of this.fixed)
      va(e, l.rect) && (i++, o && l.owner !== null && o.add(`state:${l.owner}`));
    for (const [l, c] of this.placed)
      l === t || !va(Ts(e, hs.clear), c.rect) || (i++, o?.add(`plate:${l}`));
    const r = this.lines.get(t);
    r && K2(r.corners, Ts(e, 1.5)) && i++;
    const a = Ts(e, n + 1);
    for (const [l, c] of this.lines)
      l === t || !va(a, c.box) || Q2(e, c.corners, Math.max(2, n + 1)) && (i++, o?.add(`line:${l}`));
    return i;
  }
  place(t) {
    for (const e of t) {
      const n = gc(this.model, this.measure, e), o = this.model.statused(e) ? hs.statusOff : hs.off, i = this.candidates(e, n, o).sort((a, l) => a.cost - l.cost);
      let r = null;
      for (const a of i) {
        const l = this.faults(e, a.rect, o, null);
        if ((!r || l < r.faults || l === r.faults && a.cost < r.cost) && (r = { ...a, faults: l }), l === 0) break;
      }
      if (r) {
        if (r.faults > 0) {
          const a = /* @__PURE__ */ new Set();
          for (const l of i) this.faults(e, l.rect, o, null) <= r.faults + 1 && this.faults(e, l.rect, o, a);
          this.misses.push({ line: e, blockers: a });
        }
        this.placed.set(e, { rect: r.rect, point: r.point, width: n.width, height: n.height, textWidth: n.textWidth, markRoom: n.markRoom, empty: n.empty, fallback: r.faults > 0 });
      }
    }
  }
}
function lS(s) {
  const { rect: t, radius: e } = s, n = [
    { x: t.x + e - 9, y: t.y - 9, width: 18, height: 18 },
    { x: t.x + e - 9, y: t.y + t.height - 9, width: 18, height: 18 }
  ];
  return s.badge > 0 && n.push({ x: t.x + t.width - e + _e.overhang - s.badge, y: t.y - _e.height / 2 - 1, width: s.badge, height: _e.height + 2 }), n;
}
function sg(s, t, e, n, o) {
  const i = s.direction, r = oS(s, t, e, n.bands), a = new iS(r, t, n.gaps, n.track, o);
  a.run();
  const l = /* @__PURE__ */ new Map();
  for (const v of s.states) {
    const w = a.placed.get(v);
    if (!w) continue;
    const k = w.slot, E = Cu(i, w.u0, w.v0, k.du, k.dv), O = i === "right" ? e.width : e.height, R = i === "right" ? e.height : e.width, T = Cu(i, w.uc - O / 2, w.v0 + k.dv + dt.gap, O, R), z = { ...k.box, layer: k.layer, rect: E, token: T, halo: Ts(E, dt.halo + 1), signs: [] };
    z.signs = lS(z), l.set(v, z);
  }
  let c = null;
  const h = s.scene.start;
  if (h !== void 0 && l.has(h)) {
    const v = a.placed.get(h), w = a.point(h, "back", v.slot.dv / 2), k = ya(i, w), E = ya(i, { u: w.u - dt.entry + 4, v: w.v }), O = Au([E, k]);
    c = { dot: E, tip: k, d: _u(O.line, 0), arrow: O.arrow, rect: Ts(Ii([E, k]), 5) };
  }
  const u = /* @__PURE__ */ new Map();
  for (const v of s.transitions) {
    const w = s.transition(v);
    if (!w || !l.has(w.from) || !l.has(w.to)) continue;
    const k = ti(a.route(v).map((E) => ya(i, E)));
    k.length < 2 || u.set(v, { corners: k, samples: fl(k, dt.corner), box: Ii(k) });
  }
  const d = [];
  for (const [v, w] of l) {
    d.push({ rect: Ts(w.rect, 3), owner: v }), d.push({ rect: Ts(w.token, 3), owner: v });
    for (const k of w.signs) d.push({ rect: Ts(k, 1), owner: v });
  }
  c && d.push({ rect: c.rect, owner: null });
  const f = new aS(s, t, i, u, d, l), p = [...s.transitions.filter((v) => s.kind(v) === "loop"), ...s.transitions.filter((v) => s.kind(v) !== "loop" && (u.get(v)?.corners.length ?? 0) === 2), ...s.transitions.filter((v) => s.kind(v) !== "loop" && (u.get(v)?.corners.length ?? 0) > 2)];
  f.place(p);
  const g = /* @__PURE__ */ new Map();
  for (const v of s.transitions) {
    const w = s.transition(v), k = u.get(v), E = f.placed.get(v);
    if (!w || !k || !E) continue;
    const O = Au(k.corners), R = l.get(w.from), T = l.get(w.to);
    g.set(v, {
      id: v,
      from: w.from,
      to: w.to,
      kind: s.kind(v),
      corners: k.corners,
      samples: k.samples,
      d: _u(O.line, dt.corner),
      arrow: O.arrow,
      quarter: q2(k.samples, Qp(k.samples) / 4).point,
      plate: E,
      travel: rS(k.samples, R, T, i)
    });
  }
  const b = [];
  for (const v of l.values()) b.push(v.rect, v.token, ...v.signs);
  for (const v of g.values()) b.push(Ii(v.samples), v.plate.rect);
  c && b.push(c.rect);
  const m = Ts(Ii(b.flatMap((v) => [{ x: v.x, y: v.y }, { x: v.x + v.width, y: v.y + v.height }])), dt.margin);
  let y = m, $ = null;
  return s.hasCallouts() && ($ = { x: m.x + m.width, y: m.y, width: dt.callout, height: m.height }, y = { ...m, width: m.width + dt.callout }), { layout: { direction: i, states: l, lines: g, entry: c, token: e, bounds: y, callout: $, misses: f.misses.map((v) => v.line) }, router: a, misses: f.misses };
}
function cS(s, t, e, n, o) {
  const i = { gaps: /* @__PURE__ */ new Map(), bands: /* @__PURE__ */ new Map(), track: 0 };
  let r = o;
  for (let a = 0; a < 5 && r.misses.length > 0; a++) {
    let l = !1;
    for (const c of r.misses) {
      const h = s.transition(c.line);
      if (!h) continue;
      for (const f of c.blockers) f.startsWith("line:") && r.router.tracks.has(f.slice(5)) && (l = !0);
      if (s.kind(c.line) === "loop") {
        i.bands.set(h.from, (i.bands.get(h.from) ?? 0) + dt.grow);
        continue;
      }
      const u = /* @__PURE__ */ new Set(), d = (f) => s.direction === "right" ? f.x : f.y;
      for (const f of r.layout.lines.get(c.line)?.corners ?? []) {
        const p = d(f);
        r.router.gapStart.forEach((g, b) => {
          p >= g - 1 && p <= g + (r.router.gapWidth[b] ?? 0) + 1 && u.add(b);
        });
      }
      u.size === 0 && u.add(Math.min(s.layer(h.from), s.layer(h.to)));
      for (const f of u) i.gaps.set(f, (i.gaps.get(f) ?? 0) + dt.grow);
    }
    l && (i.track += dt.grow * 2), r = sg(s, t, e, i, n);
  }
  return r.layout;
}
function hS(s, t) {
  const e = eS(s, t), r = [...(s.transitions.some((l) => s.kind(l) === "backward" && s.layer(s.transition(l)?.from ?? "") === s.layer(s.transition(l)?.to ?? "") + 1) ? ["cost", "left", "right"] : ["cost"]).map((l) => ({ policy: l, first: sg(s, t, e, { gaps: /* @__PURE__ */ new Map(), bands: /* @__PURE__ */ new Map(), track: 0 }, l) }))].sort((l, c) => l.first.misses.length - c.first.misses.length);
  let a = null;
  for (const { policy: l, first: c } of r) {
    const h = cS(s, t, e, l, c);
    if ((!a || h.misses.length < a.misses.length) && (a = h), a.misses.length === 0) break;
  }
  return a;
}
const Iu = 10, Eo = 3, uS = 4;
class dS {
  constructor(t, e, n, o, i, r, a) {
    this.id = n, this.geo = o;
    const { rect: l, radius: c } = o, h = Ot(0, 0, l.width, l.height, c);
    this.root = x(t, "g", { class: "rv-st-state", "data-id": n, transform: ne(l.x, l.y) }, e), this.rings = new ye(t, x(t, "g", {}, this.root)), this.fill = x(t, "path", { class: "rv-body", d: h }, this.root), this.hatch = x(t, "path", { class: "rv-hatch-fill", d: h, fill: a }, this.root);
    for (let p = 0; p < 2; p++) this.outlines.push({ el: x(t, "path", { class: "rv-outline", d: h }, this.root), mark: void 0 });
    i && x(t, "path", { class: "rv-st-final", d: Ot(Eo, Eo, l.width - 2 * Eo, l.height - 2 * Eo, c - Eo) }, this.root);
    const u = x(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Ht(t, u, "rv-label", j.label, r.measure));
    const d = x(t, "g", {}, this.root), f = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Ht(t, d, f, o.subStyle, r.measure)), this.mark = new le(t, this.root, He, (p, g) => ({ element: Be(p, g), dots: [] })), this.status = new le(t, this.root, Ve, (p, g) => g === "idle" ? null : js(p, g)), this.badge = new rs(t, this.root, r);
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
    const { x: t, y: e } = this.geo.rect;
    return [this.status.cover((n) => n === "idle" ? null : Tt.status(n), t, e), this.mark.cover(Tt.mark, t, e), this.badge.cover(t, e)].filter((n) => n !== null);
  }
  draw(t, e) {
    const n = t.visible * qt(t);
    if (this.shown = n, I(this.root, n), n <= 0) return;
    const { rect: o, radius: i } = this.geo, r = o.width, a = o.height, l = kt(t.status, "off"), c = kt(t.mark, "removed");
    I(this.fill, 1 - l), I(this.hatch, kt(t.status, "error")), vt(t.mark).forEach(([g, b], m) => {
      const y = this.outlines[m];
      y && (y.mark !== g && (y.mark = g, C(y.el, "class", `rv-outline${g ? ` rv-m-${g}` : ""}`)), I(y.el, b));
    });
    const h = this.geo.hasSub && (t.sublabel.from !== null || t.sublabel.to !== null), u = j.label.line + (h ? dt.subGap + this.geo.subStyle.line : 0), d = (a - u) / 2, f = r / 2, p = l > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(l * 100)}%, var(--rv-text))` : null;
    vt(t.label).forEach(([g, b], m) => {
      const y = this.labels[m];
      y && (y.set(g, { x: f, y: d, anchor: "middle", width: this.geo.textWidth + 4, line: j.label.line }), y.opacity(b), y.strike(c), y.fill(p));
    }), vt(t.sublabel).forEach(([g, b], m) => {
      const y = this.subs[m];
      y && (y.set(g, { x: f, y: d + j.label.line + dt.subGap, anchor: "middle", width: this.geo.textWidth + 4, line: this.geo.subStyle.line }), y.opacity(b));
    }), this.status.draw(t.status, { x: i, y: 0, scale: 1 }, e), this.mark.draw(t.mark, { x: i, y: a, scale: 1 }, 0), this.badge.draw(t.badge, { x: r - i, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (g) => ({ d: Ot(-g, -g, r + 2 * g, a + 2 * g, i + g) }));
  }
  badgeRect(t, e) {
    if (t === null) return null;
    const n = Kt(t, e), o = this.geo.rect;
    return { x: o.x + o.width - this.geo.radius + _e.overhang - n, y: o.y - _e.height / 2 - 1, width: n, height: _e.height + 2 };
  }
}
class fS {
  constructor(t, e, n, o, i, r) {
    this.doc = t, this.id = o, this.geo = i, this.root = x(t, "g", { class: "rv-edge rv-st-transition", "data-id": o }, e), this.ringLayer = x(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: x(t, "path", { class: "rv-edge-line", d: i.d }, this.root),
        arrow: x(t, "path", { class: "rv-arrow", d: i.arrow }, this.root),
        mark: void 0
      });
    const a = i.plate;
    this.plateRoot = x(t, "g", { class: "rv-st-plate", "data-id": o }, n);
    const l = { x: a.rect.x, y: a.rect.y, width: a.rect.width, height: a.rect.height, rx: uS };
    this.plate = x(t, "rect", { ...l, class: "rv-st-plate-paper" }, this.plateRoot), this.takenPlate = x(t, "rect", { ...l, class: "rv-st-plate-taken" }, this.plateRoot), this.labelGroup = x(t, "g", {}, this.plateRoot), this.labels = [0, 1].map(() => new Ht(t, this.labelGroup, "rv-edge-label", j.edgeLabel, r.measure)), this.mark = new le(t, this.plateRoot, He, (c, h) => ({ element: Be(c, h), dots: [] })), this.status = new le(t, this.plateRoot, Ve, (c, h) => h === "error" || h === "off" ? js(c, h) : null);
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
    const t = [], e = this.status.cover((o) => o === "error" || o === "off" ? Tt.status(o) : null), n = this.mark.cover(Tt.mark);
    return e && t.push(e), n && t.push(n), t;
  }
  draw(t, e) {
    const n = t.visible * qt(t);
    if (this.shown = n, I(this.root, n), I(this.plateRoot, n), n <= 0) return;
    vt(t.mark).forEach(([f, p], g) => {
      const b = this.lines[g];
      b && (b.mark !== f && (b.mark = f, C(b.line, "class", `rv-edge-line${f ? ` rv-m-${f}` : ""}`), C(b.arrow, "class", `rv-arrow${f ? ` rv-m-${f}` : ""}`)), I(b.line, p), I(b.arrow, p));
    });
    const o = this.geo.plate, i = t.label.from !== null || t.label.to !== null;
    I(this.plate, i ? 1 : 0), I(this.takenPlate, e);
    const r = kt(t.mark, "removed"), a = o.rect, l = a.x + o.markRoom + (a.width - o.markRoom) / 2, c = a.y + (a.height - j.edgeLabel.line) / 2, h = e > 0 ? `color-mix(in srgb, var(--rv-on-accent) ${M(e * 100)}%, var(--rv-text-2))` : null;
    C(this.labelGroup, "class", e >= 0.5 ? "rv-st-on-accent" : ""), vt(t.label).forEach(([f, p], g) => {
      const b = this.labels[g];
      b && (b.set(f, { x: l, y: c, anchor: "middle", width: o.textWidth + 4, line: j.edgeLabel.line }), b.opacity(p), b.strike(r), b.fill(h));
    });
    const u = o.empty ? this.geo.quarter : { x: a.x + hs.padX + Tt.mark().w * Ye.glyphScale - 2, y: a.y + a.height / 2 };
    for (this.mark.draw(t.mark, { x: u.x, y: u.y, scale: Ye.glyphScale }, 0), this.status.draw(t.status, { x: o.point.x, y: o.point.y, scale: Ye.glyphScale }, 0); this.rings.length < t.pulses.length; ) this.rings.push(x(this.doc, "path", { class: "rv-halo-line", d: this.geo.d }, this.ringLayer));
    const d = Ye.halo;
    this.rings.forEach((f, p) => {
      const g = t.pulses[p];
      if (!g) {
        I(f, 0);
        return;
      }
      C(f, "style", `stroke-width: ${M(g.still ? d.still : d.start + d.grow * g.phase)}px`), I(f, (g.still ? d.alphaStill : d.alpha * (1 - g.phase)) * g.opacity);
    });
  }
}
class pS {
  root;
  constructor(t, e, n) {
    this.root = x(t, "g", { class: "rv-st-entry" }, e), x(t, "path", { class: "rv-edge-line", d: n.d }, this.root), x(t, "path", { class: "rv-arrow", d: n.arrow }, this.root), x(t, "circle", { class: "rv-st-entry-dot", cx: n.dot.x, cy: n.dot.y, r: dt.entryDot }, this.root);
  }
  draw(t) {
    I(this.root, t ? t.visible * qt(t) : 0);
  }
}
class Pu {
  constructor(t, e, n, o) {
    this.item = n, this.env = o, this.root = x(t, "g", { class: "rv-st-token" }, e), this.halo = x(t, "path", { class: "rv-token-halo" }, this.root), this.shape = x(t, "path", { class: "rv-token-shape" }, this.root);
    for (let i = 0; i < 2; i++) {
      const r = x(t, "text", { class: "rv-token-text", "text-anchor": "start", y: Re(j.packet.size) }, this.root), a = x(t, "tspan", { class: "rv-st-token-item" }, r), l = x(t, "tspan", { class: "rv-st-token-tag" }, r);
      this.texts.push({ text: r, item: a, tag: l, key: "" });
    }
    I(this.root, 0);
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
    const e = t.width / 2 + ts.halo, n = ts.height / 2 + ts.halo;
    return { rect: { x: t.point.x - e, y: t.point.y - n, width: 2 * e, height: 2 * n }, radius: n };
  }
  write(t, e, n) {
    const o = this.texts[t];
    if (!o) return 0;
    const i = pl(this.item, e, this.env.measure), r = `${this.item ?? ""}\0${e ?? ""}`;
    o.key !== r && (o.key = r, o.item.textContent = this.item ?? "", o.tag.textContent = e === null ? "" : `${this.item !== void 0 ? " " : ""}${e}`);
    const a = i.itemWidth + (this.item !== void 0 && e !== null ? ts.gap : 0) + i.tagWidth;
    return C(o.text, "x", -a / 2), I(o.text, n), i.width;
  }
  place(t, e) {
    if (!t || !e || e.opacity <= 0) {
      this.at = null, I(this.root, 0);
      return;
    }
    const n = e.tag;
    let o;
    if (n.from === n.to || n.p >= 1)
      o = this.write(0, n.to, 1), this.write(1, null, 0);
    else if (n.p <= 0)
      o = this.write(0, n.from, 1), this.write(1, null, 0);
    else {
      const a = this.write(0, n.from, 1 - n.p), l = this.write(1, n.to, n.p);
      o = Dt(a, l, n.p);
    }
    const i = ts.height, r = this.item === void 0 && n.from === null && n.to === null ? Ot(-16 / 2, -16 / 2, ts.dot, ts.dot, ts.dot / 2) : Ot(-o / 2, -i / 2, o, i, i / 2);
    C(this.halo, "d", r), C(this.shape, "d", r), C(this.root, "transform", ne(t.x, t.y)), I(this.root, e.opacity), this.at = { point: t, width: o };
  }
}
class gS {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document;
    this.model = t.model, this.layout = hS(t.model, e.measure), this.element = x(n, "g", { class: "rv-scene rv-states" });
    const o = x(n, "defs", {}, this.element), i = `${e.idPrefix}-hatch`;
    this.pattern = x(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world);
    const r = x(n, "g", {}, this.content), a = x(n, "g", {}, this.content), l = x(n, "g", {}, this.content), c = x(n, "g", {}, this.content), h = x(n, "g", {}, this.content);
    for (const u of this.model.transitions) {
      const d = this.layout.lines.get(u);
      d && (this.transitions.set(u, new fS(n, r, c, u, d, e)), this.travels.set(u, new jn(d.travel)));
    }
    this.entry = this.layout.entry ? new pS(n, a, this.layout.entry) : null;
    for (const u of this.model.states) {
      const d = this.layout.states.get(u);
      d && this.states.set(u, new dS(n, l, u, d, this.model.isFinal(u), e, `url(#${i})`));
    }
    this.tokens = [new Pu(n, h, this.model.scene.item, e), new Pu(n, h, this.model.scene.item, e)];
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
    const e = this.layout.states.get(t);
    if (e) return gt(ie([e.rect, e.token]), Iu);
    const n = this.layout.lines.get(t);
    if (!n) return;
    const o = n.samples.map((a) => a.x), i = n.samples.map((a) => a.y), r = { x: Math.min(...o), y: Math.min(...i), width: Math.max(...o) - Math.min(...o), height: Math.max(...i) - Math.min(...i) };
    return gt(ie([r, n.plate.rect]), Iu);
  }
  bounds(t, e) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && n.push(i);
    }
    return n.length === 0 ? this.bounds({ kind: "all" }, e) : { rect: ie(n), scale: 1 };
  }
  anchor(t) {
    const e = this.layout.states.get(t);
    return e ? e.rect : this.layout.lines.get(t)?.plate.rect;
  }
  obstacles(t) {
    const e = this.obstacleCache.get(t);
    if (e) return e;
    const n = this.state(t), o = [], i = [];
    for (const [c, h] of this.states) {
      if (!n.drawn.has(c)) continue;
      o.push(gt(h.geo.rect, 6));
      const u = h.badgeRect(n.objects.get(c)?.badge ?? null, this.env.measure);
      u && o.push(gt(u, 2)), o.push(...h.geo.signs);
    }
    for (const [c, h] of this.transitions)
      n.drawn.has(c) && (i.push(h.geo.samples), (!h.geo.plate.empty || n.moment.route.includes(c)) && o.push(gt(h.geo.plate.rect, 2)));
    const r = n.lasting.at, a = r !== null ? this.layout.states.get(r) : void 0;
    a && o.push(gt(a.token, 3)), this.layout.entry && this.model.scene.start !== void 0 && n.drawn.has(this.model.scene.start) && o.push(this.layout.entry.rect);
    const l = { rects: o, lines: i };
    return this.obstacleCache.set(t, l), l;
  }
  tokenPoint(t) {
    const e = t.at;
    if (e.kind === "rest") {
      const o = this.layout.states.get(e.state);
      return o ? No(o) : null;
    }
    const n = this.travels.get(e.transition);
    return n ? n.at(e.fraction).point : null;
  }
  draw(t, e) {
    Math.abs(e.zoom - this.zoom) < 2e-3 || (this.zoom = e.zoom, C(this.pattern, "patternTransform", `scale(${M(1 / Math.max(0.05, e.zoom))}) rotate(45)`));
    for (const [o, i] of this.transitions) {
      const r = t.objects.get(o);
      r && i.draw(r, t.taken.get(o) ?? 0);
    }
    const n = this.model.scene.start;
    this.entry?.draw(n !== void 0 ? t.objects.get(n) : void 0);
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
    for (const e of this.states.values()) t.push(...e.covers());
    for (const e of this.transitions.values()) t.push(...e.covers());
    for (const e of this.tokens) {
      const n = e.cover();
      n && t.push(n);
    }
    return t;
  }
  shapes(t) {
    return Y2(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class mS {
  constructor(t) {
    this.scene = t, this.model = new Br(t), this.machine = new We(this.model.index, t.steps, qp(this.model)), this.selection = X2(this);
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
  frame(t, e, n, o) {
    return t < 0 ? Tu(this.machine, -1, 0, o, !1) : F2(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return Tu(this.machine, t, e, n, !0);
  }
  createView(t) {
    return new gS(this, t);
  }
}
function xa(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function bS(s) {
  const t = {
    version: 1,
    template: "states",
    title: s.title,
    direction: s.direction ?? "right",
    states: s.states.map((e) => xa({ ...e })),
    transitions: (s.transitions ?? []).map((e) => xa({ ...e, id: e.id ?? Uf(e.from, e.to) })),
    steps: s.steps.map((e) => xa({ ...e }))
  };
  return s.id !== void 0 && (t.id = s.id), s.summary !== void 0 && (t.summary = s.summary), s.item !== void 0 && (t.item = s.item), s.start !== void 0 && (t.start = s.start), t;
}
const vS = ["right", "down"], wS = Nt({
  id: Vt,
  label: re,
  sublabel: Pn.optional().describe("Small second line, for example the value stored in the database"),
  final: be().optional().describe("true: the life of the thing ends here"),
  hidden: be().optional(),
  ...oe
}), yS = Nt({
  id: Vt.optional().describe('Needed only when several transitions share from and to. Otherwise the id is "<from>-><to>"'),
  from: fe.describe("Id of the state the transition leaves"),
  to: fe.describe("Id of the state the transition enters; may equal from"),
  label: re.optional().describe("The event or condition that causes the transition"),
  hidden: be().optional(),
  ...oe
}), xS = {
  direction: Ne(vS).optional().describe('The direction in which the life of the thing reads: "right" (default) or "down"'),
  item: Jt().min(1).max(ee.item.hard).optional().describe("Label of the token, the thing whose life is shown"),
  start: fe.optional().describe("Id of the state where a new thing begins, drawn as an entry arrow. It does not place the token"),
  states: yt(wS).min(ee.states.min).max(ee.states.hard).describe("The states the thing can be in"),
  transitions: yt(yS).max(ee.transitions.hard).optional().describe("The transitions between states")
}, kS = {
  at: Jt().nullable().optional().describe("Put the token on this state, or take it off the picture with null"),
  via: yt(fe).max(ee.via.hard).optional().describe('Move the token along these transitions, in order; it stays on the "to" of the last one'),
  tag: Jt().min(1).max(ee.tag.hard).nullable().optional().describe('Short text drawn in the token after its label, such as "attempt 2"; null removes it')
}, $S = cn("states", xS, kS), MS = `
.rv-root .rv-st-final { fill: none; stroke: var(--rv-ink); stroke-width: 1.2; }
.rv-root .rv-st-plate-paper { fill: var(--rv-surface); stroke: none; }
.rv-root .rv-st-plate-taken { fill: var(--rv-accent-fill); stroke: none; }
.rv-root .rv-st-on-accent .rv-strike { stroke: var(--rv-on-accent); }
.rv-root .rv-st-entry-dot { fill: var(--rv-ink); }
.rv-root .rv-st-token .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-st-token .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(ts.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-st-token .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(j.packet.size)}px; }
.rv-root .rv-st-token .rv-st-token-item { font-weight: ${String(j.packet.weight)}; }
.rv-root .rv-st-token .rv-st-token-tag { font-weight: ${String(eg.weight)}; }
`, SS = hn({
  name: "states",
  summary: "The life of one thing, such as an order, a connection, a job or a mode of a screen: the states the code lets it be in and the events that move it from one to another, branches and the ways back included, with a token that travels along the transitions to show where the thing is now. Not for one line of stages that never goes back (pipeline), the calls between parties (sequence), how long each state lasts (timeline), many things waiting at once (buckets), or where a mode of a screen shows on it (layout).",
  example: "states-order-payment.json",
  schema: $S,
  css: MS,
  normalise: bS,
  check: W2,
  size: (s) => R2(s),
  engine: (s) => new mS(s)
}), zt = {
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
}, Vs = 13, gl = 16 / 9, Lu = [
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
function OS(s) {
  let t = 0, e = Lu.length - 1;
  for (; t <= e; ) {
    const n = t + e >> 1, o = Lu[n];
    if (s < o[0]) e = n - 1;
    else if (s > o[1]) t = n + 1;
    else return !0;
  }
  return !1;
}
const ES = /^[\p{Lu}\p{Nd}]$/u;
function so(s, t) {
  let e = 0;
  for (const n of s)
    OS(n.codePointAt(0) ?? 0) ? e += zt.wide : t === "mono" ? e += zt.mono : t === "semibold" ? e += ES.test(n) ? zt.semiboldTall : zt.semibold : e += zt.ui;
  return e;
}
function Ls(s) {
  return s === null ? "null" : typeof s == "number" ? en(s) : typeof s == "boolean" ? s ? "true" : "false" : s;
}
function Ki(s) {
  return so(Ls(s), "mono");
}
function fs(s, t, e) {
  const n = [];
  for (const o of s.scene.steps) {
    const i = o.set?.[t]?.[e];
    typeof i == "string" && n.push(i);
  }
  return n;
}
function Li(s, t) {
  return Math.max(0, ...s.map((e) => so(e, t)));
}
function TS(s) {
  return s <= 1 ? [[[0]]] : s === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function ng(s, t, e) {
  let n = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = s[c];
      a += u.width + (h > 0 ? e : 0), l = Math.max(l, u.height);
    }), n = Math.max(n, a), o += l + (r > 0 ? e : 0);
  }), { width: n, height: o };
}
function _S(s, t, e) {
  const n = Math.sqrt(ht.width * ht.height * t), o = n / t;
  return Math.min((n - 2 * ht.pad) / Math.max(1e-6, s.width), (o - 2 * ht.pad - e * zt.titleLinePx) / Math.max(1e-6, s.height), Vs * ht.maxScale);
}
function og(s, t, e) {
  let n = null;
  for (const o of TS(s.length)) {
    const i = _S(ng(s, o, zt.gap), t, e);
    (!n || i > n.px * (1 + zt.tie)) && (n = { lines: o, px: i });
  }
  return n?.lines ?? [[0]];
}
function ig(s, t) {
  const e = /* @__PURE__ */ new Map();
  for (const l of s.tables.values()) {
    const c = /* @__PURE__ */ new Map(), h = (b, m) => c.set(b, Math.max(c.get(b) ?? 0, m));
    for (const b of t) {
      for (const [m, y] of b.tables.get(l.id)?.values ?? []) {
        const $ = s.get(m)?.column;
        $ != null && h($, Ki(y));
      }
      for (const m of b.changes) {
        if (m.kind !== "update" || m.table !== l.id || !m.previous) continue;
        const y = s.get(m.target)?.column;
        y != null && h(y, Ki(m.previous.value) + Ki(m.value) + zt.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const b of l.columns) {
      const m = [...b.sublabel !== null ? [b.sublabel] : [], ...fs(s, b.global, "sublabel")];
      m.length > 0 && (u = !0);
      const y = Li([b.label, ...fs(s, b.global, "label")], "semibold");
      d.set(b.id, zt.pad + Math.max(y + zt.glyph, Li(m, "mono"), c.get(b.id) ?? 0));
    }
    const f = fs(s, l.id, "badge"), p = Li([l.def.label, ...fs(s, l.id, "label")], "semibold") + zt.glyph + (f.length > 0 ? Li(f, "ui") + zt.pad : 0), g = zt.bar + [...d.values()].reduce((b, m) => b + m, 0);
    e.set(l.id, {
      id: l.id,
      width: zt.tablePad + Math.max(p, g),
      height: zt.title + zt.header + (u ? zt.sub : 0) + zt.row * l.rows.length + zt.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const n = s.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), o = n.length === 0 ? 0 : Math.max(...n.map((l) => [...l].length)) <= zt.titleChars ? zt.titleShort : zt.titleLong, i = [...e.values()], r = og(i, gl, o), a = ng(i, r, zt.gap);
  return { tables: e, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + zt.pictureX, pictureHeight: a.height + zt.pictureY + o };
}
const RS = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function ml(s, t) {
  return `${s}.${t}`;
}
function Ji(s, t) {
  return `${s}#${t}`;
}
function Xs(s, t, e) {
  return `${s}#${t}.${e}`;
}
class mc {
  constructor(t) {
    this.scene = t, t.tables.forEach((e, n) => {
      if (this.tables.has(e.id)) return;
      const o = { id: e.id, index: n, def: e, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(e.id, o);
      const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
      e.columns.forEach((a, l) => {
        const c = ["tables", n, "columns", l], h = i.get(a.id);
        if (h) {
          this.columnDuplicates.push({ table: e.id, id: a.id, path: c, first: h });
          return;
        }
        i.set(a.id, c), this.addColumn(o, a, -1);
      }), e.rows.forEach((a, l) => {
        const c = ["tables", n, "rows", l], h = r.get(a.id);
        if (h) {
          this.rowDuplicates.push({ table: e.id, id: a.id, path: c, first: h });
          return;
        }
        r.set(a.id, c), this.addRow(o, a, -1);
      });
    }), t.steps.forEach((e, n) => {
      for (const o of e.apply ?? []) {
        const i = this.tables.get(o.table);
        i && (o.addColumn && !i.columnById.has(o.addColumn.id) && this.addColumn(i, o.addColumn, n), o.insert && !i.rowById.has(o.insert.id) && this.addRow(i, o.insert, n));
      }
    }), t.tables.forEach((e, n) => {
      const o = this.tables.get(e.id);
      if (this.index.add(this.object(e.id, "table", ["tables", n], { table: e.id, label: e.label, hidden: e.hidden ?? !1, change: e.change ?? null })), !(!o || o.index !== n)) {
        for (const i of o.columns)
          this.index.add(this.object(i.global, "column", ["tables", n, "columns"], { table: e.id, column: i.id, containers: [e.id], label: i.label, sublabel: i.sublabel, change: "change" in i.def ? i.def.change ?? null : null }));
        for (const i of o.rows)
          this.index.add(this.object(i.global, "row", ["tables", n, "rows"], { table: e.id, row: i.id, containers: [e.id], change: "change" in i.def ? i.def.change ?? null : null }));
        for (const i of o.rows)
          for (const r of o.columns)
            this.index.add(this.object(Xs(e.id, i.id, r.id), "cell", ["tables", n, "rows"], { table: e.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new dn(RS);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, e, n) {
    const o = { id: e.id, global: ml(t.id, e.id), label: e.label, sublabel: e.sublabel ?? null, align: e.align, addedAt: n, def: e };
    t.columns.push(o), t.columnById.set(e.id, o);
  }
  addRow(t, e, n) {
    const o = { id: e.id, global: Ji(t.id, e.id), insertedAt: n, cells: e.cells, def: e };
    t.rows.push(o), t.rowById.set(e.id, o);
  }
  object(t, e, n, o) {
    return { id: t, type: e, order: this.order++, path: n, containers: [], ends: null, label: null, sublabel: null, hidden: !1, change: null, row: null, column: null, ...o };
  }
  get(t) {
    return this.index.get(t);
  }
  createdAt(t) {
    const e = this.index.get(t);
    if (!e) return 1 / 0;
    const n = this.tables.get(e.table);
    if (!n) return 1 / 0;
    const o = e.column === null ? -1 : n.columnById.get(e.column)?.addedAt ?? 1 / 0, i = e.row === null ? -1 : n.rowById.get(e.row)?.insertedAt ?? 1 / 0;
    return Math.max(o, i);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const zS = ["insert", "update", "delete", "addColumn", "removeColumn"];
function CS(s, t) {
  return s === t || typeof s == "number" && typeof t == "number" && Number.isNaN(s) && Number.isNaN(t);
}
function rg(s) {
  const t = /* @__PURE__ */ new Map(), e = /* @__PURE__ */ new Set();
  for (const n of s.tables.values()) {
    const o = n.rows.filter((a) => a.insertedAt < 0), i = n.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) e.add(a.global);
    for (const a of o) {
      e.add(a.global);
      for (const l of i) {
        const c = Xs(n.id, a.id, l.id);
        e.add(c), Object.prototype.hasOwnProperty.call(a.cells, l.id) && r.set(c, a.cells[l.id]);
      }
    }
    t.set(n.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: e, changes: [] };
}
const AS = { error: () => {
}, warn: () => {
} };
function ju(s, t) {
  const e = s.lastIndexOf(t);
  return e > 0 ? s.slice(e + 1) : null;
}
class IS {
  constructor(t, e, n, o, i = AS) {
    this.model = t, this.previous = e, this.step = n, this.objects = o, this.report = i;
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
    t.forEach((n, o) => this.entry(n, o));
    const e = new Map(this.previous.tables);
    for (const [n, o] of this.work) e.set(n, o);
    return { tables: e, exists: this.exists ?? this.previous.exists, changes: this.changes };
  }
  table(t) {
    let e = this.work.get(t);
    if (!e) {
      const n = this.previous.tables.get(t);
      e = { rows: [...n.rows], columns: [...n.columns], deleted: new Map(n.deleted), removed: new Map(n.removed), values: new Map(n.values) }, this.work.set(t, e);
    }
    return e;
  }
  add(t) {
    this.exists || (this.exists = new Set(this.previous.exists)), this.exists.add(t);
  }
  mark(t, e) {
    const n = this.objects?.get(t);
    n && (n.mark = e);
  }
  push(t) {
    this.changes.push({ ...t, order: this.order++ });
  }
  entry(t, e) {
    const n = ["apply", e], o = zS.filter((l) => t[l] !== void 0);
    if (o.length === 0) {
      this.report.error(n, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...n, o[1]], `An entry of "apply" makes one change, but this one has ${Ct(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const i = o[0];
    let r = !0;
    t.cells !== void 0 && i !== "update" && (r = !1, this.report.error([...n, "cells"], i === "insert" ? 'The cells of a new row go inside "insert", not next to it.' : '"cells" belongs to an "update".', i === "insert" ? 'Write "insert": { "id": …, "cells": { … } }.' : 'Remove "cells" from this entry, or make the entry an "update".')), t.fill !== void 0 && i !== "addColumn" && (r = !1, this.report.error([...n, "fill"], '"fill" belongs to an "addColumn".', 'Remove "fill" from this entry; to change values of existing rows use "update".'));
    const a = this.resolveTable(t.table, [...n, "table"]);
    if (!(!a || !r))
      switch (i) {
        case "insert":
          this.insert(a, t, e);
          break;
        case "update":
          this.update(a, t, e);
          break;
        case "delete":
          this.remove(a, t.delete, e);
          break;
        case "addColumn":
          this.addColumn(a, t, e);
          break;
        case "removeColumn":
          this.removeColumn(a, t.removeColumn, e);
          break;
      }
  }
  resolveTable(t, e) {
    const n = this.model.tables.get(t);
    if (n) return n;
    const o = this.model.get(t), i = this.model.tableIds();
    o ? this.report.error(e, `${S(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${Ct(i)}. The row or column goes in the field of the change.`) : this.report.error(e, `No table with id ${S(t)}.`, Se(t, i) ?? `Tables of this scene: ${Ct(i)}.`);
  }
  rowsList(t, e) {
    const n = e.rows.filter((o) => !e.deleted.has(o));
    return n.length > 0 ? `Rows of ${S(t.id)} here: ${Ct(n)}.` : `${S(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, e, n, o, i) {
    if (!t.rowById.has(n)) {
      const r = ju(n, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${S(n)} is not a row id of ${S(t.id)}.`, `Write the row's own id, ${S(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${S(n)} in ${S(t.id)}.`, Se(n, e.rows) ?? this.rowsList(t, e)), null);
    }
    if (!e.rows.includes(n)) {
      const r = t.rowById.get(n)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${S(n)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${S(n)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return n;
  }
  resolveColumn(t, e, n, o, i) {
    if (!t.columnById.has(n)) {
      const a = ju(n, ".");
      return a !== null && t.columnById.has(a) && n.startsWith(`${t.id}.`) ? (this.report.error(o, `${S(n)} is not a column id of ${S(t.id)}.`, `Write the column's own id, ${S(a)}.`), null) : (this.report.error(o, `No column ${S(n)} in ${S(t.id)}.`, Se(n, e.columns) ?? `Columns of ${S(t.id)} here: ${Ct(e.columns)}.`), null);
    }
    if (!e.columns.includes(n)) {
      const a = t.columnById.get(n)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${S(n)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${S(n)} does not exist yet: steps[${String(a)}] adds it.`, i === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const r = e.removed.get(n);
    return r !== void 0 ? (i === "value" ? this.report.error(o, `The column ${S(n)} was removed at steps[${String(r)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, r === this.step ? `The column ${S(n)} is already removed in this step.` : `The column ${S(n)} was already removed at steps[${String(r)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : n;
  }
  insert(t, e, n) {
    const o = e.insert, i = this.table(t.id), r = ["apply", n, "insert"];
    if (i.rows.includes(o.id)) {
      const h = i.deleted.get(o.id), u = PS(o.id, t.rows.map((d) => d.id));
      this.report.error([...r, "id"], `The row ${S(o.id)} already exists in ${S(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${S(u)}.`);
      return;
    }
    const a = [];
    let l = !0;
    for (const [h, u] of Object.entries(o.cells)) {
      const d = this.resolveColumn(t, i, h, [...r, "cells", h], "value");
      d === null ? l = !1 : a.push([d, u]);
    }
    if (!l) return;
    const c = Ji(t.id, o.id);
    i.rows.push(o.id), this.add(c);
    for (const h of i.columns) this.add(Xs(t.id, o.id, h));
    for (const [h, u] of a) i.values.set(Xs(t.id, o.id, h), u);
    this.inserted.set(c, n), this.mark(c, "added"), this.push({ kind: "insert", table: t.id, target: c, entry: n });
  }
  update(t, e, n) {
    const o = this.table(t.id), i = ["apply", n], r = this.resolveRow(t, o, e.update, [...i, "update"], "update");
    if (r === null) return;
    const a = Ji(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      l === this.step ? this.report.error([...i, "update"], `The row ${S(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${S(r)} was deleted at steps[${String(l)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...i, "update"], `The row ${S(r)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (e.cells === void 0) {
      this.report.error([...i, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${S(t.id)} here: ${Ct(o.columns)}.`);
      return;
    }
    const c = Object.keys(e.cells);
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
      const p = Xs(t.id, r, f), g = this.updatedCells.get(p);
      if (g !== void 0) {
        this.report.error([...i, "cells", d], `The cell ${S(p)} is already updated by apply[${String(g)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, e.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, n);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, n);
        const g = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && CS(g, p)) {
          this.report.warn([...i, "cells", d], `The update gives ${S(f)} the value it already has, so it changes nothing.`, `Leave ${S(d)} out of "cells".`);
          continue;
        }
        const b = this.previous.tables.get(t.id)?.values, m = b?.has(f) ? { value: b.get(f) } : null;
        o.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: t.id, target: f, entry: n, previous: m, value: p });
      }
    }
  }
  remove(t, e, n) {
    const o = this.table(t.id), i = ["apply", n, "delete"], r = this.resolveRow(t, o, e, i, "delete");
    if (r === null) return;
    const a = Ji(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      this.report.error(i, l === this.step ? `The row ${S(r)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${S(r)} was already deleted at steps[${String(l)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const c = this.updatedRows.get(a);
    if (c !== void 0) {
      this.report.error(i, `The row ${S(r)} is updated in this step, by apply[${String(c)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(r, this.step), this.deletedNow.set(a, n), this.mark(a, "removed"), this.push({ kind: "delete", table: t.id, target: a, entry: n });
  }
  addColumn(t, e, n) {
    const o = e.addColumn, i = this.table(t.id), r = ["apply", n, "addColumn"];
    if (i.columns.includes(o.id)) {
      this.report.error([...r, "id"], `The column ${S(o.id)} already exists in ${S(t.id)}${i.removed.has(o.id) ? `: it was removed at steps[${String(i.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = ml(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const l = e.fill !== void 0;
    for (const c of i.rows) {
      const h = Xs(t.id, c, o.id);
      this.add(h), l && i.values.set(h, e.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: n });
  }
  removeColumn(t, e, n) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, e, ["apply", n, "removeColumn"], "remove");
    if (i === null) return;
    const r = ml(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: n });
  }
}
function PS(s, t) {
  const e = /^(.*?)(\d+)$/.exec(s), n = e ? e[1] : `${s}-`;
  let o = e ? Number(e[2]) + 1 : 2;
  for (; t.includes(`${n}${String(o)}`); ) o++;
  return `${n}${String(o)}`;
}
function bc(s, t, e, n, o, i) {
  return !e || e.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new IS(s, t, n, o, i).run(e);
}
const Lt = {
  title: j.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(Lt.title.size, Lt.column.size, Lt.value.size);
const xs = Vs, nt = {
  title: zt.title * xs,
  header: zt.header * xs,
  sub: zt.sub * xs,
  row: zt.row * xs,
  bottom: zt.bottom * xs,
  gutter: (zt.pad + zt.bar) * xs,
  right: zt.pad * xs,
  padX: zt.pad / 2 * xs,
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
  gapX: zt.gap * xs,
  gapY: zt.gap * xs
}, Nu = 1.25;
function Wu(s) {
  const t = Math.round(Math.log(Math.max(0.05, s) / gl) / Math.log(Nu));
  return gl * Nu ** Math.max(-8, Math.min(8, t));
}
function Sr(s) {
  return s === null ? Lt.nullValue : Lt.value;
}
function Or(s, t) {
  const e = Ls(s);
  return e === "" ? 0 : t.width(e, Sr(s));
}
function Ho(s, t) {
  return Math.max(Or(s, t), Ki(s) * Vs);
}
function LS(s) {
  const t = [rg(s)];
  return s.scene.steps.forEach((e, n) => t.push(bc(s, t[t.length - 1], e.apply, n, null))), t;
}
function ag(s, t) {
  return s.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
}
function jS(s, t, e) {
  return e.addedAt >= 0 || "change" in e.def && e.def.change !== void 0 || ag(s, e.global) ? !0 : t.some((n) => n.changes.some((o) => o.kind === "removeColumn" && o.target === e.global));
}
function* NS(s, t) {
  const e = (n) => [Ls(n), Sr(n)];
  for (const n of s.tables.values()) {
    for (const o of t) {
      for (const [, i] of o.tables.get(n.id)?.values ?? []) yield e(i);
      for (const i of o.changes)
        i.kind !== "update" || i.table !== n.id || !i.previous || (yield e(i.previous.value), yield e(i.value));
    }
    for (const o of n.columns) {
      for (const i of [o.label, ...fs(s, o.global, "label")]) yield [i, Lt.column];
      for (const i of [...o.sublabel !== null ? [o.sublabel] : [], ...fs(s, o.global, "sublabel")]) yield [i, Lt.sub];
    }
    for (const o of [n.def.label, ...fs(s, n.id, "label")]) yield [o, Lt.title];
  }
}
function WS(s, t, e, n) {
  Ns(e, NS(s, t));
  const o = [];
  for (const i of s.tables.values()) {
    const r = n.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), l = (R, T) => a.set(R, Math.max(a.get(R) ?? 0, T));
    for (const R of t) {
      for (const [T, z] of R.tables.get(i.id)?.values ?? []) {
        const P = s.get(T)?.column;
        P != null && l(P, Ho(z, e) + 2 * nt.minPad);
      }
      for (const T of R.changes) {
        if (T.kind !== "update" || T.table !== i.id || !T.previous) continue;
        const z = s.get(T.target)?.column;
        if (z == null) continue;
        const P = Ho(T.previous.value, e), W = Ho(T.value, e);
        l(z, P + (P > 0 && W > 0 ? nt.oldGap : 0) + W + 2 * nt.minPad);
      }
    }
    const c = [], h = /* @__PURE__ */ new Map();
    let u = nt.gutter;
    for (const R of i.columns) {
      const T = jS(s, t, R);
      for (const N of [R.label, ...fs(s, R.global, "label")]) l(R.id, nt.padX + e.width(N, Lt.column) + (T ? nt.markGap + nt.markSize : 0) + nt.labelEnd);
      for (const N of [...R.sublabel !== null ? [R.sublabel] : [], ...fs(s, R.global, "sublabel")]) l(R.id, e.width(N, Lt.sub) + 2 * nt.minPad);
      const z = (r.columns.get(R.id) ?? 0) * Vs, P = Math.max(nt.barMin, a.get(R.id) ?? 0);
      P > z + 0.01 && h.set(R.id, P - z);
      const W = Math.max(z, P);
      c.push({ id: R.id, global: R.global, x: u, width: W, align: R.align }), u += W;
    }
    const d = [i.def.label, ...fs(s, i.id, "label")], f = fs(s, i.id, "badge"), p = Math.max(0, ...d.map((R) => e.width(R, Lt.title))), g = i.def.change !== void 0 || ag(s, i.id), b = Math.max(0, ...f.map((R) => Kt(R, e))), m = nt.titlePadX + p + (g ? nt.markGap + nt.markSize : 0) + (b > 0 ? nt.badgeGap + b : 0) + nt.titleRight, y = (zt.tablePad + r.title) * Vs, $ = Math.max(r.width * Vs, u + nt.right, m), v = nt.title + (nt.header - Lt.column.line) / 2, w = v + Lt.column.line, k = nt.title + nt.header + (r.sub ? nt.sub : 0), E = i.rows.map((R, T) => ({ id: R.id, global: R.global, y: k + T * nt.row })), O = k + E.length * nt.row + nt.bottom;
    o.push({
      id: i.id,
      width: $,
      height: O,
      box: { id: i.id, width: $, height: O, titleNeed: m, sub: r.sub, marked: g, labelY: v, subY: w, rowsTop: k, columns: c, rows: E, estimate: { width: r.width * Vs, height: r.height * Vs }, over: { columns: h, title: Math.max(0, m - y) } }
    });
  }
  return o;
}
function DS(s, t) {
  const e = s.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let n = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = s[c];
      e[c] = { x: a, y: n, width: u.width, height: u.height }, a += u.width + (h < i.length - 1 ? nt.gapX : 0), l = Math.max(l, u.height);
    }), o = Math.max(o, a), n += l + (r < t.length - 1 ? nt.gapY : 0);
  }), { rects: e, width: o, height: n };
}
class GS {
  constructor(t, e, n) {
    this.model = t, this.estimate = ig(t, e), this.sized = WS(t, e, n, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const e = og([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: e, key: JSON.stringify(e) };
  }
  layout(t) {
    const { lines: e, key: n } = this.choose(t), o = DS(this.sized, e), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const l = o.rects[a];
      i.set(r.id, { ...r.box, x: l.x, y: l.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: n, estimate: this.estimate };
  }
}
const To = /* @__PURE__ */ new Map(), ZS = 64;
function FS(s) {
  const t = JSON.stringify(s), e = To.get(t);
  if (e) return e;
  const n = VS(s);
  if (To.size >= ZS) {
    const o = To.keys().next().value;
    o !== void 0 && To.delete(o);
  }
  return To.set(t, n), n;
}
function HS(s) {
  const t = /* @__PURE__ */ new Set(), e = (n) => t.add(Ls(n));
  for (const n of s.tables) for (const o of n.rows) Object.values(o.cells).forEach(e);
  for (const n of s.steps)
    for (const o of n.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(e), o.cells && Object.values(o.cells).forEach(e), o.fill !== void 0 && e(o.fill);
  return [...t].sort((n, o) => o.length - n.length || n.localeCompare(o)).slice(0, 3);
}
function BS(s) {
  const t = new mc(s);
  return ig(t, LS(t));
}
function VS(s) {
  const t = BS(s), e = HS(s), n = s.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${e.length > 0 ? ` (the longest: ${Ct(e)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${n ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${n ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const zn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, US = ["left", "right"], lg = di([Jt().meta({ maxLength: et.valueText.hard }), Cs(), be(), jf()]), vc = Qs(Jt().min(1), lg).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), cg = Ne(US).optional().describe("left (default) or right, for numbers"), hg = Pn.optional().describe("Type or constraint as the code declares it, drawn under the header"), XS = Nt({
  id: Vt,
  label: re.describe("The real column name"),
  sublabel: hg,
  align: cg,
  ...oe
}), YS = Nt({
  id: Vt,
  cells: vc,
  ...oe
}), qS = Nt({
  id: Vt,
  label: re.describe("The real table name"),
  hidden: be().optional(),
  columns: yt(XS).max(zn.columns.hard).meta({ minItems: 1 }),
  rows: yt(YS).max(zn.rows.hard),
  ...oe
}), ug = lo().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), dg = {
  note: oe.note,
  ref: yt(sc).max(et.refEntries.hard).optional(),
  data: nc.optional()
}, KS = Nt({
  id: Vt,
  cells: vc,
  ...dg,
  change: ug
}), JS = Nt({
  id: Vt,
  label: re.describe("The real column name"),
  sublabel: hg,
  align: cg,
  ...dg,
  change: ug
}), QS = Nt({
  table: fe.describe("Id of the table this entry changes"),
  insert: KS.optional().describe("A new row, appended after the last row and marked as added"),
  update: Jt().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: vc.optional().describe('With "update": the new values by column id'),
  delete: Jt().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: JS.optional().describe("A new column, appended after the last column and marked as added"),
  fill: lg.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Jt().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), tO = {
  tables: yt(qS).min(1).max(zn.tables.hard)
}, eO = {
  apply: yt(QS).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, sO = cn("table", tO, eO);
function Du(s, t, e) {
  const n = s.get(t)?.type;
  return n === void 0 || n === "table" || e.exists.has(t);
}
function fg(s, t) {
  const e = s.get(t), n = s.createdAt(t);
  if (!e || !Number.isFinite(n)) return "it does not exist at this step";
  const o = s.tables.get(e.table);
  return e.type === "row" ? `it does not exist yet: steps[${String(n)}] inserts it` : e.type === "column" ? `it does not exist yet: steps[${String(n)}] adds it` : (e.row === null ? -1 : o?.rowById.get(e.row)?.insertedAt ?? -1) === n ? `it does not exist yet: steps[${String(n)}] inserts its row` : `it does not exist yet: steps[${String(n)}] adds its column`;
}
function nO(s, t) {
  let e;
  for (const n of t.changes) n.target === s && (e = `${n.kind}:${s}`);
  return e;
}
function Gu(s, t, e) {
  const n = s.get(t);
  if (!n) return;
  const o = (i, r) => e.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (n.type === "row") return o("insert", t);
  if (n.type === "column") return o("addColumn", t);
  if (n.type === "cell") return o("insert", n.containers[0]) ?? o("addColumn", n.containers[1]);
}
function pg(s) {
  return {
    initial: () => rg(s),
    lasting: (t, e, n, o) => bc(s, t, e.apply, o, n),
    moment: (t, e) => {
      const n = /* @__PURE__ */ new Map();
      for (const o of e.lasting.changes)
        o.kind === "update" && n.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: n };
    },
    gate: (t, e) => Du(s, t, e),
    gateReason: (t, e) => Du(s, t, e.lasting) ? void 0 : fg(s, t),
    gateHint: (t) => {
      const e = s.createdAt(t);
      return Number.isFinite(e) && e >= 0 ? `name it from steps[${String(e)}] on` : void 0;
    },
    seeds: (t) => t.cur.lasting.changes.map((e) => ({
      id: `${e.kind}:${e.target}`,
      kind: e.kind,
      targets: [e.target],
      stepOrder: e.order,
      sceneOrder: s.index.order(e.target),
      timing: { at: "t0", duration: Ft.main }
    })),
    carries: (t, e, n) => e === "mark" ? nO(t, n.cur.lasting) : void 0
  };
}
function wc(s, t, e, n) {
  const o = Ls(e), i = typeof e == "string" ? "" : " as text";
  o.length > et.valueText.hard ? s.error(t, `The value ${n} is ${String(o.length)} characters long${i}; the limit is ${String(et.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > et.valueText.recommended && s.warn(t, `The value ${n} is ${String(o.length)} characters long${i}; up to ${String(et.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function Zu(s, t, e) {
  for (const [n, o] of Object.entries(e)) wc(s, [...t, n], o, `in ${S(n)}`);
}
function Fu(s, t, e, n, o, i) {
  e > n.hard ? s.error(t, `${String(e)} ${o}; the limit is ${String(n.hard)}.`, i) : e > n.recommended && s.warn(t, `${String(e)} ${o}; up to ${String(n.recommended)} reads best.`, i);
}
function oO(s, t, e) {
  for (const n of s.index.duplicates)
    e.error([...n.path, "id"], `The table id ${S(n.id)} is already used at ${os(n.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const n of s.columnDuplicates)
    e.error([...n.path, "id"], `The column id ${S(n.id)} is already used in this table at ${os(n.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const n of s.rowDuplicates)
    e.error([...n.path, "id"], `The row id ${S(n.id)} is already used in this table at ${os(n.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > zn.tables.recommended && e.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(zn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((n, o) => {
    const i = ["tables", o];
    ae(e, i, n), n.columns.forEach((c, h) => ae(e, [...i, "columns", h], c));
    const r = s.tables.get(n.id), a = r?.index === o ? r : void 0, l = n.columns.map((c) => c.id);
    n.rows.forEach((c, h) => {
      const u = [...i, "rows", h];
      ae(e, u, c);
      for (const [d, f] of Object.entries(c.cells)) {
        const p = [...u, "cells", d];
        if (wc(e, p, f, `in ${S(d)}`), l.includes(d)) continue;
        const g = a?.columnById.get(d);
        g && g.addedAt >= 0 ? e.error(p, `The column ${S(d)} is added only at steps[${String(g.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : e.error(p, `No column ${S(d)} in ${S(n.id)}.`, Se(d, l) ?? `Columns of ${S(n.id)}: ${Ct(l)}.`);
      }
    }), a && iO(e, i, a);
  });
}
function iO(s, t, e) {
  const n = e.rows.some((i) => i.insertedAt >= 0), o = e.columns.some((i) => i.addedAt >= 0);
  Fu(s, [...t, "rows"], e.rows.length, zn.rows, `rows in ${S(e.id)}${n ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), Fu(s, [...t, "columns"], e.columns.length, zn.columns, `columns in ${S(e.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function rO(s, t) {
  return {
    error: (e, n, o) => s.error([...t, ...e], n, o),
    warn: (e, n, o) => s.warn([...t, ...e], n, o)
  };
}
function aO(s, t, e, n, o, i) {
  const r = ["steps", e];
  bc(s, n.lasting, t.apply, e, null, rO(i, r)), (t.apply ?? []).forEach((a, l) => {
    const c = [...r, "apply", l];
    a.insert && (ae(i, [...c, "insert"], a.insert), Zu(i, [...c, "insert", "cells"], a.insert.cells)), a.addColumn && ae(i, [...c, "addColumn"], a.addColumn), a.cells && Zu(i, [...c, "cells"], a.cells), a.fill !== void 0 && wc(i, [...c, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const l of Object.keys(t[a] ?? {})) {
      const c = s.get(l);
      if (!c || c.type === "table" || o.lasting.exists.has(l)) continue;
      const h = s.createdAt(l);
      i.error([...r, a, l], `${S(l)} does not exist at this step: ${fg(s, l)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, l] of Object.entries(t.mark ?? {})) {
    const c = s.get(a);
    if (!c || l === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(c.table);
    c.type === "row" && c.row !== null && h?.deleted.has(c.row) && i.error([...r, "mark", a], `${S(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), c.type === "column" && c.column !== null && h?.removed.has(c.column) && i.error([...r, "mark", a], `${S(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function lO(s, t) {
  s.tables.forEach((e, n) => {
    e.columns.length === 0 && t.error(["tables", n, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), s.steps.forEach((e, n) => {
    (e.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", n, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", n, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function cO(s, t, e) {
  const n = e.sink;
  lO(s, n);
  const o = new mc(t);
  if (oO(o, t, n), _t(n, ["title"], t.title, et.sceneTitle, "The title"), _t(n, ["summary"], t.summary, et.summary, "The summary"), un(n, t.steps.length, e.inDeck), n.errors.length > 0) return;
  const i = new We(o.index, t.steps, pg(o)), r = i.refs(n);
  t.steps.forEach((a, l) => {
    r.checkCommon(l, a), aO(o, a, l, i.state(l - 1), i.state(l), n);
  });
}
function Er(s, t) {
  const e = s.lasting.tables.get(t.table)?.values;
  return e?.has(t.id) ? e.get(t.id) : void 0;
}
function Tr(s, t) {
  const e = s.lasting.tables.get(t.table);
  return t.row !== null && e?.deleted.has(t.row) === !0 || t.column !== null && e?.removed.has(t.column) === !0;
}
function _r(s, t) {
  if (Tr(s, t)) return "removed";
  const e = s.objects.get(t.id)?.mark ?? null;
  if (e !== null) return e;
  const [n, o] = t.containers;
  return s.objects.get(n ?? "")?.mark ?? s.objects.get(o ?? "")?.mark ?? null;
}
function Qi(s) {
  return s === "removed" ? 1 : 0;
}
function hO(s, t, e, n, o, i) {
  if (!t) return 0;
  if (s) return 1;
  const r = Qt(e === void 0 ? void 0 : n.byId.get(e), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : Ie(r);
}
function uO(s, t, e, n, o, i) {
  const r = Math.max(0, n), a = t.state(e - 1), l = t.state(e), c = (g) => Qt(g === void 0 ? void 0 : o.byId.get(g), r), h = t.objectFrames(e, r, o, i, (g) => c(Gu(s, g, l.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = gs(r, i);
  for (const g of s.index.objects.values()) {
    if (g.type === "row" || g.type === "column") {
      const P = a.lasting.exists.has(g.id), W = l.lasting.exists.has(g.id);
      (g.type === "row" ? u : d).set(g.id, hO(P, W, Gu(s, g.id, l.lasting), o, r, i));
      continue;
    }
    if (g.type !== "cell" || !l.lasting.exists.has(g.id)) continue;
    const b = Er(l, g), m = l.moment.updates.get(g.id), y = [];
    let $ = 1;
    if (m) {
      const P = c(`update:${g.id}`);
      if (m.previous) {
        const W = St(2 * P), N = St(2 * P - 1);
        $ = N, i === "reduced" ? (W < 1 && y.push({ value: m.previous.value, beside: b, place: 0, opacity: 1 - W, struck: 0, leaving: !1 }), N > 0 && y.push({ value: m.previous.value, beside: b, place: 1, opacity: N, struck: 1, leaving: !1 })) : y.push({ value: m.previous.value, beside: b, place: Ie(W), opacity: 1, struck: W, leaving: !1 });
      } else
        $ = P;
    }
    const v = a.moment.updates.get(g.id);
    v?.previous && p > 0 && y.unshift({ value: v.previous.value, beside: Er(a, g), place: 1, opacity: p, struck: 1, leaving: !0 });
    const w = h.get(g.id), k = Tr(a, g), E = Tr(l, g), O = _r(a, g), R = _r(l, g);
    let T = 1;
    if (k !== E) {
      const [P, W] = g.containers;
      T = c(l.lasting.changes.some((N) => N.kind === "delete" && N.target === P) ? `delete:${P ?? ""}` : `removeColumn:${W ?? ""}`);
    } else if (O !== R) {
      const P = h.get(g.id)?.mark, W = h.get(g.containers[0] ?? "")?.mark, N = h.get(g.containers[1] ?? "")?.mark;
      T = P && P.from !== P.to ? P.p : W && W.from !== W.to ? W.p : N && N.from !== N.to ? N.p : 1;
    }
    const z = Dt(k ? 1 : 0, E ? 1 : 0, k !== E ? T : 1);
    f.set(g.id, {
      id: g.id,
      value: b,
      valueIn: $,
      olds: y,
      struck: O === R ? Qi(R) : Dt(Qi(O), Qi(R), T),
      own: w?.mark ?? se(null, null, 1),
      ownShare: 1 - z
    });
  }
  return {
    common: t.commonFrame(e, r, o, i),
    loops: i === "full" && l.pulse.length > 0,
    step: e,
    t: r,
    motion: i,
    objects: h,
    rows: u,
    columns: d,
    cells: f
  };
}
function Hu(s, t, e, n, o, i) {
  const r = t.state(e), a = t.settled(e, n, o, i), l = i ? gs(n, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of s.index.objects.values()) {
    const f = r.lasting.exists.has(d.id);
    if (d.type === "row" ? c.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(d.id), g = r.objects.get(d.id)?.mark ?? null, b = Tr(r, d);
    u.set(d.id, {
      id: d.id,
      value: Er(r, d),
      valueIn: 1,
      olds: p?.previous && l > 0 ? [{ value: p.previous.value, beside: Er(r, d), place: 1, opacity: l, struck: 1, leaving: !0 }] : [],
      struck: Qi(_r(r, d)),
      own: se(g, g, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: e, t: 0, motion: o, objects: a.objects, rows: c, columns: h, cells: u };
}
function gg(s, t) {
  return s.rows.filter((e) => t.lasting.exists.has(e.global));
}
function mg(s, t) {
  return s.columns.filter((e) => t.lasting.exists.has(e.global));
}
function dO(s, t, e) {
  return gg(s, t).findIndex((n) => n.id === e) + 1;
}
function fO(s, t, e) {
  const n = s.get(t);
  if (!n) return t;
  const o = e.objects.get(t)?.label ?? null;
  if (n.type === "table" || n.type === "column") return o ?? t;
  const i = s.tables.get(n.table), r = e.objects.get(n.table)?.label ?? n.table;
  if (!i || n.row === null) return t;
  const a = `${r} row ${String(dO(i, e, n.row))}`;
  if (n.type === "row") return a;
  const l = e.objects.get(`${n.table}.${n.column ?? ""}`)?.label ?? n.column ?? "";
  return `${a}, ${l}`;
}
function yc(s, t) {
  const e = s.tables.get(t.table), n = t.type === "table" ? e?.def : t.type === "column" ? e?.columnById.get(t.column ?? "")?.def : t.type === "row" ? e?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return n?.note !== void 0 && (o.note = n.note), n?.ref !== void 0 && (o.ref = n.ref), n?.data !== void 0 && (o.data = n.data), o;
}
function bg(s, t, e) {
  const n = s.lasting.tables.get(t)?.values;
  return n?.has(e) ? { value: n.get(e) } : null;
}
function pO(s, t, e, n) {
  const o = s.tables.get(t.id);
  if (!o) return;
  const i = mg(o, n), r = gg(o, n), a = n.lasting.tables.get(o.id), l = [
    ...i.filter((d) => e.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: e.label(d.global) })),
    ...r.filter((d) => e.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: e.label(d.global) }))
  ], c = [`It has ${xn(i.length, "column")} and ${xn(r.length, "row")} at this step.`];
  i.length > 0 && c.push(`Columns: ${i.map((d) => e.label(d.global)).join(", ")}.`);
  const h = r.filter((d) => a?.deleted.has(d.id)).length, u = i.filter((d) => a?.removed.has(d.id)).length;
  return h > 0 && c.push(`${xn(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), u > 0 && c.push(`${xn(u, "column")} of them ${u === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...yc(s, t), told: ["contains"], relations: l, sentences: c };
}
function gO(s, t, e) {
  const n = t.table;
  return {
    type: "column",
    noun: "Column",
    ...yc(s, t),
    where: [`in table ${S(e.label(n))}`],
    told: ["column-of"],
    relations: e.drawn.has(n) ? [{ role: "column-of", id: n, label: e.label(n) }] : []
  };
}
function mO(s, t, e, n) {
  const o = s.tables.get(t.table);
  if (!o || t.row === null) return;
  const i = {}, r = [];
  for (const l of mg(o, n)) {
    const c = bg(n, o.id, Xs(o.id, t.row, l.id));
    c && (i[l.id] = c.value, r.push(`${e.label(l.global)} = ${Ls(c.value)}`));
  }
  const a = r.length > 0 ? [`Cells: ${r.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...yc(s, t),
    extra: { cells: i },
    where: [`in table ${S(e.label(t.table))}`],
    told: ["row-of"],
    relations: e.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: e.label(t.table) }] : [],
    sentences: a
  };
}
function bO(s, t, e) {
  const [n, o] = s.containers;
  if (n === void 0 || o === void 0) return;
  const i = bg(e, s.table, s.id), r = e.moment.updates.get(s.id), a = {};
  i && (a.value = i.value);
  const l = [i ? `Value: ${Ls(i.value)}.` : "It is empty: the row has no value in this column."];
  r?.previous ? (a.previous = r.previous.value, l.push(`Updated at this step from ${Ls(r.previous.value)}; the old value is drawn struck through next to the new one.`)) : r && l.push("It got its first value at this step.");
  const c = [];
  return t.drawn.has(n) && c.push({ role: "cell-of", id: n, label: t.label(n) }), t.drawn.has(o) && c.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${S(t.label(n))} and column ${S(t.label(o))} of table ${S(t.label(s.table))}`],
    told: ["cell-of"],
    mark: _r(e, s),
    relations: c,
    sentences: l
  };
}
function vO(s, t) {
  const e = [];
  for (const n of s.tables.values())
    if (t.has(n.id)) {
      e.push(n.id);
      for (const o of n.columns) t.has(o.global) && e.push(o.global);
      for (const o of n.rows) t.has(o.global) && e.push(o.global);
    }
  return e;
}
function wO(s) {
  const t = s.model;
  return {
    state: (e) => s.state(e),
    order: (e) => vO(t, e),
    label: (e, n) => fO(t, e, n),
    facts: (e, n) => {
      const o = t.get(e), i = n.state;
      switch (o?.type) {
        case "table":
          return pO(t, o, n, i);
        case "column":
          return gO(t, o, n);
        case "row":
          return mO(t, o, n, i);
        case "cell":
          return bO(o, n, i);
        default:
          return;
      }
    }
  };
}
const Bs = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, yO = 6, ka = $t.textAnchorRoom, ji = 8;
function Vr(s, t) {
  return new le(s, t, He, (e, n) => ({ element: Be(e, n), dots: [] }));
}
function Rr(s) {
  return s > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(s * 100)}%, var(--rv-text))` : null;
}
function Ur(s, t) {
  return t ? `${s} rv-m-${t}` : s;
}
class Bu {
  constructor(t, e, n) {
    this.env = n, this.root = x(t, "g", {}, e), this.text = x(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = x(t, "line", { class: "rv-strike" }, this.root);
  }
  env;
  root;
  text;
  strike;
  value = void 0;
  shown = "";
  width = 0;
  draw(t, e, n, o, i, r) {
    if (t === void 0 || i <= 0) {
      I(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = Ls(t), this.text.textContent = this.shown, C(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Sr(t))), C(this.text, "x", e), C(this.text, "y", n + Re(Sr(t).size)), C(this.text, "text-anchor", o), C(this.text, "style", t === null || Rr(r) === null ? null : `fill: ${Rr(r) ?? ""}`);
    const a = o === "start" ? e : e - this.width;
    C(this.strike, "x1", a - 1), C(this.strike, "x2", a + this.width + 1), C(this.strike, "y1", n + 0.5), C(this.strike, "y2", n + 0.5), I(this.strike, this.width > 0 ? r : 0), I(this.root, i);
  }
}
class xO {
  constructor(t, e, n, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = x(t, "g", { class: "rv-table-cell", "data-id": o }, e), this.ringRoot = x(t, "g", {}, n), this.rings = new ye(t, this.ringRoot);
    const l = gt(i, -2), c = Ot(l.x, l.y, l.width, l.height, Bs.radius);
    this.outlines = [0, 1].map(() => ({ el: x(t, "path", { class: "rv-table-cellmark", d: c }, this.root), mark: void 0 })), this.oldLayer = x(t, "g", {}, this.root), this.value = new Bu(t, this.root, a), this.glyph = Vr(t, this.root);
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
    return this.align === "right" ? this.rect.x + this.rect.width - nt.padX : this.rect.x + nt.padX;
  }
  sideX(t) {
    const e = t > 0 ? t + nt.oldGap : 0;
    return this.align === "right" ? this.alignedX() - e : this.alignedX() + e;
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Tt.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, e) {
    const n = t && e ? t.visible * qt(t) : 0;
    if (this.shown = n, I(this.root, n), I(this.ringRoot, n), !t || !e || n <= 0) return;
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(e.value, r, i, o, e.valueIn, e.struck);
    const a = (d) => d === void 0 ? 0 : Ho(d, this.env.measure), l = (d, f) => o === "end" ? [d - f, d] : [d, d + f], c = e.olds.map((d) => ({ piece: d, at: Dt(r, this.sideX(a(d.beside)), d.place), width: Or(d.value, this.env.measure) })), h = [
      { extent: l(r, e.value === void 0 ? 0 : Or(e.value, this.env.measure)), opacity: e.valueIn },
      ...c.filter((d) => !d.piece.leaving).map((d) => ({ extent: l(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < c.length; ) this.olds.push(new Bu(this.doc, this.oldLayer, this.env));
    this.olds.forEach((d, f) => {
      const p = c[f];
      if (!p) {
        d.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      let g = p.piece.opacity;
      if (p.piece.leaving) {
        const b = l(p.at, p.width);
        for (const m of h) {
          if (m.opacity <= 0 || m.extent[1] <= m.extent[0]) continue;
          const y = Math.max(b[0] - m.extent[1], m.extent[0] - b[1], 0);
          g *= Math.max(0, 1 - Bs.giveWay * m.opacity * (1 - Math.min(1, y / nt.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, i, o, g, Math.max(p.piece.struck, e.struck));
    }), vt(e.own).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", Ur("rv-table-cellmark", d))), I(g.el, d === null ? 0 : f * e.ownShare));
    }), this.glyph.draw(e.own, { x: this.rect.x + Bs.inset, y: this.rect.y + this.rect.height - Bs.inset, scale: Bs.glyphScale }, 0), I(this.glyph.group, e.ownShare);
    const u = gt(this.rect, -2);
    this.rings.draw(t.pulses, (d) => ({ d: Ot(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, Bs.radius + d) }));
  }
}
class kO {
  constructor(t, e, n, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = x(t, "g", { class: "rv-table-row", "data-id": o }, e), this.ringRoot = x(t, "g", {}, n), this.rings = new ye(t, this.ringRoot);
    const a = i.x + nt.gutter / 2, l = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: x(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: l + 1, y2: l + nt.row - 1 }, this.root), mark: void 0 })), this.glyph = Vr(t, this.root);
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
    return { x: this.table.x, y: this.table.y + this.box.y, width: t, height: nt.row };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Tt.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, e) {
    const n = t ? t.visible * qt(t) : 0;
    if (this.shown = n, I(this.root, n), I(this.ringRoot, n), !t || n <= 0) return;
    vt(t.mark).forEach(([i, r], a) => {
      const l = this.bars[a];
      l && (l.mark !== i && (l.mark = i, C(l.el, "class", Ur("rv-table-bar", i))), I(l.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + nt.gutter / 2, y: this.table.y + this.box.y + nt.row / 2, scale: 1 }, 0);
    const o = this.rect(e);
    this.rings.draw(t.pulses, (i) => ({ d: Ot(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class $O {
  constructor(t, e, n, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = x(t, "g", { class: "rv-table-column", "data-id": o }, e), this.ringRoot = x(t, "g", {}, n), this.rings = new ye(t, this.ringRoot);
    const l = i.y + nt.title + nt.barTop, c = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: x(t, "line", { class: "rv-table-bar", x1: c, x2: h, y1: l, y2: l }, this.root), mark: void 0 })), this.glyph = Vr(t, this.root), this.labels = [0, 1].map(() => new Ht(t, this.root, "rv-table-col", Lt.column, a.measure)), this.subs = [0, 1].map(() => new Ht(t, this.root, "rv-table-sub rv-mono", Lt.sub, a.measure));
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
    const e = t + nt.markGap + nt.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - e : this.textX() + e, y: this.table.y + this.table.labelY + Lt.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - nt.padX : this.table.x + this.box.x + nt.padX;
  }
  rect(t) {
    return { x: this.table.x + this.box.x, y: this.table.y + nt.title, width: this.box.width, height: t - (this.table.y + nt.title) };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Tt.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, e) {
    const n = t ? t.visible * qt(t) : 0;
    if (this.shown = n, I(this.root, n), I(this.ringRoot, n), !t || n <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", i = kt(t.mark, "removed");
    vt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: Lt.column.line }), h.opacity(l), h.strike(i), h.fill(Rr(i)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), vt(t.sublabel).forEach(([a, l], c) => {
      const h = this.subs[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: Lt.sub.line }), h.opacity(l), c === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), vt(t.mark).forEach(([a, l], c) => {
      const h = this.bars[c];
      h && (h.mark !== a && (h.mark = a, C(h.el, "class", Ur("rv-table-bar", a))), I(h.el, a === null ? 0 : l));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: nt.markScale }, 0);
    const r = this.rect(e);
    this.rings.draw(t.pulses, (a) => ({ d: Ot(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class MO {
  constructor(t, e, n, o, i) {
    this.id = n, this.box = o, this.back = x(t, "g", { class: "rv-table-frame", "data-id": n }, e), this.rings = new ye(t, x(t, "g", {}, this.back)), this.fill = x(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = x(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = x(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = x(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => x(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = x(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: x(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Ht(t, this.front, "rv-table-title", Lt.title, i.measure)), this.glyph = Vr(t, this.front), this.badge = new rs(t, this.front, i);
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
  rect(t, e) {
    return { x: this.box.x, y: this.box.y, width: t, height: e };
  }
  titleRect() {
    return { x: this.box.x + nt.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: nt.title };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(Tt.mark, 0, 0, this.shown), this.badge.cover(0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, e, n, o) {
    const i = t ? t.visible * qt(t) : 0;
    if (this.shown = i, I(this.back, i), I(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, l = nt.radius, c = Ot(r, a, e, n, l);
    C(this.fill, "d", c);
    const h = nt.title;
    C(this.titleBar, "d", `M${M(r + l)} ${M(a)}H${M(r + e - l)}A${l} ${l} 0 0 1 ${M(r + e)} ${M(a + l)}V${M(a + h)}H${M(r)}V${M(a + l)}A${l} ${l} 0 0 1 ${M(r + l)} ${M(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      C(d, "x1", r), C(d, "x2", r + e), C(d, "y1", f), C(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (C(d, "x1", r + 1), C(d, "x2", r + e - 1), C(d, "y1", a + p.y), C(d, "y2", a + p.y), I(d, o[f + 1] ?? 0));
    }), vt(t.mark).forEach(([d, f], p) => {
      const g = this.outlines[p];
      g && (g.mark !== d && (g.mark = d, C(g.el, "class", Ur("rv-outline", d))), C(g.el, "d", c), I(g.el, f));
    });
    const u = kt(t.mark, "removed");
    vt(t.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      g && (g.set(d, { x: r + nt.titlePadX, y: a + (h - Lt.title.line) / 2, anchor: "start", width: 1e5, line: Lt.title.line }), g.opacity(f), g.strike(u), g.fill(Rr(u)), p === 1 && (this.titleWidth = Math.max(0, ...g.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + nt.titlePadX + this.titleWidth + nt.markGap + nt.markSize / 2, y: a + h / 2, scale: nt.markScale }, 0), this.badge.draw(t.badge, { x: r + e - nt.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (d) => ({ d: Ot(r - d, a - d, e + 2 * d, n + 2 * d, l + d) }));
  }
}
function $a(s, t, e) {
  let n = nt.gutter;
  for (const r of s.columns) n += r.width * e(r.global);
  n += nt.right;
  const o = s.rows.map((r) => t(r.global)), i = s.rowsTop + o.reduce((r, a) => r + a * nt.row, 0) + nt.bottom;
  return { width: Math.max(s.titleNeed, n), height: i, shares: o };
}
class SO {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document;
    this.model = t.model, this.sizes = new GS(t.model, t.states.map((i) => i.lasting), e.measure), this.layout = this.sizes.layout(Wu(e.aspect)), this.element = x(n, "g", { class: "rv-scene rv-table-scene" });
    const o = x(n, "defs", {}, this.element);
    this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const l = new MO(n, this.content, i, r, e), c = `${e.idPrefix}-table-${String(this.parts.size)}`, h = x(n, "clipPath", { id: c }, o), u = x(n, "path", {}, h), d = x(n, "g", { "clip-path": `url(#${c})` }, this.content), f = x(n, "g", {}, d), p = x(n, "g", {}, d), g = x(n, "g", {}, d), b = x(n, "g", {}, this.content);
      this.content.appendChild(l.front);
      const m = [];
      for (const y of r.rows)
        for (const $ of r.columns)
          m.push(new xO(n, f, b, `${y.global}.${$.id}`, { x: r.x + $.x, y: r.y + y.y, width: $.width, height: nt.row }, $.align, e));
      this.parts.set(i, {
        box: r,
        frame: l,
        clip: u,
        columns: r.columns.map((y) => new $O(n, g, b, y.global, r, y, e)),
        rows: r.rows.map((y) => new kO(n, p, b, y.global, r, y)),
        cells: m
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
    return this.sizes.choose(Wu(t)).key === this.layout.key;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  fullRect(t) {
    return { x: t.x, y: t.y, width: t.width, height: t.height };
  }
  partRect(t) {
    const e = this.model.get(t);
    if (!e) return;
    const n = this.parts.get(e.table);
    if (!n) return;
    const o = n.box, i = e.column === null ? void 0 : o.columns.find((a) => a.id === e.column), r = e.row === null ? void 0 : o.rows.find((a) => a.id === e.row);
    switch (e.type) {
      case "table":
        return this.fullRect(o);
      case "column":
        return i ? { x: o.x + i.x, y: o.y + nt.title, width: i.width, height: o.height - nt.title } : void 0;
      case "row":
        return r ? { x: o.x, y: o.y + r.y, width: o.width, height: nt.row } : void 0;
      case "cell":
        return i && r ? { x: o.x + i.x, y: o.y + r.y, width: i.width, height: nt.row } : void 0;
    }
  }
  bounds(t, e) {
    if (t.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const n = t.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return n.length === 0 ? this.bounds({ kind: "all" }, e) : { rect: gt(ie(n), yO), scale: 1 };
  }
  extentAt(t, e) {
    const n = (o) => e.lasting.exists.has(o) ? 1 : 0;
    return $a(t, n, n);
  }
  titleWidthOf(t, e) {
    const n = e.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(n, Lt.title);
  }
  columnLabelRect(t, e, n, o) {
    const i = n.objects.get(t.id), r = o ? i?.sublabel ?? null : i?.label ?? null;
    if (r === null) return null;
    const a = this.env.measure.width(r, o ? Lt.sub : Lt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: e.y + (o ? e.subY : e.labelY), width: a, height: o ? Lt.sub.line : Lt.column.line };
  }
  anchor(t, e) {
    const n = this.model.get(t);
    if (!n) return;
    const o = this.parts.get(n.table);
    if (!o) return;
    const i = this.state(e.step);
    if (n.type === "table") return { x: o.box.x + nt.titlePadX - ka, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * ka, height: nt.title - 8 };
    if (n.type === "column") {
      const r = o.columns.find((l) => l.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? gt(a, ka) : this.partRect(t);
    }
    if (n.type === "row") {
      const r = o.box.rows.find((a) => a.global === t);
      return r ? { x: o.box.x, y: o.box.y + r.y, width: this.extentAt(o.box, i).width, height: nt.row } : void 0;
    }
    return this.partRect(t);
  }
  obstacles(t) {
    const e = this.obstacleCache.get(t);
    if (e) return e;
    const n = this.state(t), o = [], i = [], r = (l, c) => o.push({ x: l - ji, y: c - ji, width: 2 * ji, height: 2 * ji });
    for (const [l, c] of this.parts) {
      if (!n.drawn.has(l)) continue;
      const h = c.box, u = this.extentAt(h, n), d = n.objects.get(l), f = this.titleWidthOf(l, n);
      if (o.push({ x: h.x + nt.titlePadX - 2, y: h.y + 6, width: f + 4, height: nt.title - 12 }), d?.mark && r(h.x + nt.titlePadX + f + nt.markGap + nt.markSize / 2, h.y + nt.title / 2), d?.badge) {
        const $ = Kt(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - nt.badgeInset + 8 - $, y: h.y + nt.title / 2 - 10, width: $, height: 20 });
      }
      const p = h.x, g = h.y, b = p + u.width, m = g + u.height;
      i.push([
        { x: p, y: g },
        { x: b, y: g },
        { x: b, y: m },
        { x: p, y: m },
        { x: p, y: g }
      ]);
      const y = [g + nt.title, g + h.rowsTop, ...h.rows.filter(($) => n.lasting.exists.has($.global)).map(($) => g + $.y + nt.row)];
      for (const $ of y) $ < m && i.push([{ x: p, y: $ }, { x: b, y: $ }]);
      for (const $ of h.columns) n.lasting.exists.has($.global) && i.push([{ x: p + $.x + $.width, y: g + nt.title }, { x: p + $.x + $.width, y: m }]);
      for (const $ of c.columns) {
        if (!n.drawn.has($.id)) continue;
        for (const w of [!1, !0]) {
          const k = this.columnLabelRect($, h, n, w);
          k && o.push(gt(k, 2));
        }
        const v = this.columnLabelRect($, h, n, !1);
        if (n.objects.get($.id)?.mark) {
          const w = $.glyphAt(v?.width ?? 0);
          r(w.x, w.y);
        }
      }
      for (const $ of c.rows)
        n.drawn.has($.id) && n.objects.get($.id)?.mark && r(h.x + nt.gutter / 2, h.y + $.box.y + nt.row / 2);
      for (const $ of c.cells) {
        if (!n.drawn.has($.id)) continue;
        const v = n.lasting.tables.get(l)?.values, w = v?.has($.id) ? v.get($.id) : void 0, k = w === void 0 ? 0 : Ho(w, this.env.measure), E = n.moment.updates.get($.id), O = E?.previous ? Or(E.previous.value, this.env.measure) : 0, R = k + (O > 0 ? O + (k > 0 ? nt.oldGap : 0) : 0);
        if (R > 0) {
          const T = $.align === "right" ? $.alignedX() - R : $.alignedX();
          o.push({ x: T - 2, y: $.rect.y + $.rect.height / 2 - Lt.value.line / 2, width: R + 4, height: Lt.value.line });
        }
        n.objects.get($.id)?.mark && r($.rect.x + Bs.inset, $.rect.y + $.rect.height - Bs.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, e) {
    for (const [n, o] of this.parts) {
      const i = o.box, r = $a(i, (l) => t.rows.get(l) ?? 0, (l) => t.columns.get(l) ?? 0);
      o.frame.draw(t.objects.get(n), r.width, r.height, r.shares), C(o.clip, "d", Ot(i.x, i.y, r.width, r.height, nt.radius));
      const a = i.y + r.height - nt.bottom;
      for (const l of o.columns) l.draw(t.objects.get(l.id), a);
      for (const l of o.rows) l.draw(t.objects.get(l.id), r.width);
      for (const l of o.cells) l.draw(t.objects.get(l.id), t.cells.get(l.id));
    }
  }
  covers() {
    const t = [];
    for (const e of this.parts.values()) {
      t.push(...e.frame.covers());
      for (const n of [...e.columns, ...e.rows, ...e.cells]) t.push(...n.covers());
    }
    return t;
  }
  shapes(t) {
    const e = this.state(t.step), n = t.frame, o = [];
    for (const [i, r] of this.parts) {
      if (!e.drawn.has(i)) continue;
      const a = r.box, l = n ? $a(a, (u) => n.rows.get(u) ?? 0, (u) => n.columns.get(u) ?? 0) : this.extentAt(a, e);
      o.push({ id: i, form: "body", rect: { x: a.x, y: a.y, width: l.width, height: l.height }, radius: nt.radius });
      const c = a.y + nt.title, h = a.y + l.height - nt.bottom;
      for (const u of a.columns) e.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x + u.x, y: c, width: u.width, height: Math.max(0, h - c) } });
      for (const u of a.rows) e.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x, y: a.y + u.y, width: l.width, height: nt.row } });
      for (const u of a.rows)
        for (const d of a.columns) {
          const f = Xs(i, u.id, d.id);
          e.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + d.x, y: a.y + u.y, width: d.width, height: nt.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class OO {
  constructor(t) {
    this.scene = t, this.model = new mc(t), this.machine = new We(this.model.index, t.steps, pg(this.model)), this.selection = wO(this);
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
  frame(t, e, n, o) {
    return t < 0 ? Hu(this.model, this.machine, -1, 0, o, !1) : uO(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return Hu(this.model, this.machine, t, e, n, !0);
  }
  createView(t) {
    return new SO(this, t);
  }
}
function Cn(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function EO(s) {
  return Cn({ ...s, align: s.align ?? "left" });
}
function TO(s) {
  const { change: t, ...e } = s;
  return Cn({ ...e, align: s.align ?? "left" });
}
function _O(s) {
  const { columns: t, rows: e, ...n } = s;
  return { ...Cn({ ...n }), columns: t.map(EO), rows: e.map((o) => Cn({ ...o, cells: { ...o.cells } })) };
}
function RO(s) {
  const { addColumn: t, insert: e, cells: n, ...o } = s, i = Cn({ ...o });
  if (e) {
    const { change: r, ...a } = e;
    i.insert = Cn({ ...a, cells: { ...a.cells } });
  }
  return n && (i.cells = { ...n }), t && (i.addColumn = TO(t)), i;
}
function zO(s) {
  const { apply: t, ...e } = s, n = Cn({ ...e });
  return t && (n.apply = t.map(RO)), n;
}
function CO(s) {
  const t = {
    version: 1,
    template: "table",
    title: s.title,
    tables: s.tables.map(_O),
    steps: s.steps.map(zO)
  };
  return s.id !== void 0 && (t.id = s.id), s.summary !== void 0 && (t.summary = s.summary), t;
}
const AO = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(Lt.title.size)}px; font-weight: ${String(Lt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(Lt.column.size)}px; font-weight: ${String(Lt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(Lt.sub.size)}px; font-weight: ${String(Lt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(Lt.value.size)}px; font-weight: ${String(Lt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, IO = hn({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: sO,
  css: AO,
  normalise: CO,
  check: (s, t, e) => {
    cO(s, t, e);
  },
  size: (s) => FS(s),
  engine: (s) => new OO(s)
}), zr = "−";
function PO(s) {
  const t = en(Math.abs(s)), e = t.indexOf(".");
  return e < 0 ? 0 : t.length - e - 1;
}
function LO(s, t) {
  const e = Number(Math.abs(s).toFixed(Math.min(100, t)));
  return s < 0 ? -e : e;
}
function Xt(s) {
  return s < 0 ? `${zr}${en(-s)}` : en(s);
}
function Ke(s, t) {
  return t ? `${s} ${t}` : s;
}
function En(s) {
  return Xt(s);
}
function sn(s) {
  let t = 0, e = 0;
  for (const o of s)
    t += o, e = Math.max(e, PO(o));
  const n = LO(t, e);
  return Object.is(n, -0) ? 0 : n;
}
function jO(s, t) {
  const e = 100 * (t - s) / Math.abs(s), n = Math.round(Math.abs(e) * (1 + 1e-12) + 1e-9);
  return e < 0 ? -n : n;
}
function vg(s, t, e) {
  if (s !== 0) {
    const o = jO(s, t);
    return o === 0 ? { text: "0 %", sign: 0 } : { text: `${o > 0 ? "+" : zr}${String(Math.abs(o))} %`, sign: o > 0 ? 1 : -1 };
  }
  const n = sn([t, -s]);
  return n === 0 ? { text: Ke("0", e), sign: 0 } : { text: Ke(`${n > 0 ? "+" : zr}${en(Math.abs(n))}`, e), sign: n > 0 ? 1 : -1 };
}
function wg(s, t) {
  return !t || s.sign === 0 ? "neutral" : (t === "lower" ? s.sign < 0 : s.sign > 0) ? "improvement" : "regression";
}
function yg(s, t) {
  return t >= 0 ? s * 10 ** t : s / 10 ** -t;
}
function NO(s) {
  const t = s / 8, e = Math.floor(Math.log10(t));
  for (let n = e - 1; n <= e + 2; n++)
    for (const o of [1, 2, 5])
      if (yg(o, n) >= t * (1 - 1e-12)) return { m: o, k: n };
  return { m: 1, k: e + 2 };
}
function WO(s, t, e) {
  const n = Math.max(0, -e), o = Math.abs(s) * t, r = (e >= 0 ? o * 10 ** e : o / 10 ** -e).toFixed(Math.min(100, n));
  return s < 0 ? `${zr}${r}` : r;
}
function DO(s) {
  let t = 0, e = 0;
  for (const u of s)
    Number.isFinite(u) && (t = Math.min(t, u), e = Math.max(e, u));
  if (!(e - t > 0)) return null;
  const { m: n, k: o } = NO(e - t), i = yg(n, o), r = Math.floor(t / i + 1e-9), a = Math.ceil(e / i - 1e-9), l = [];
  for (let u = r; u <= a; u++) l.push({ index: u, value: o >= 0 ? u * n * 10 ** o : u * n / 10 ** -o, text: WO(u, n, o) });
  const c = l[0], h = l[l.length - 1];
  return { lo: c.value, hi: h.value, m: n, k: o, step: i, ticks: l };
}
const bl = "value";
function Ys(s) {
  return `${bl}:${s}`;
}
function jt(s, t) {
  return s.numbers.get(t) ?? null;
}
function xg(s, t, e) {
  if (!e) return t;
  const n = new Map(t.numbers);
  for (const [o, i] of Object.entries(e))
    !s.valueOf.has(o) && !s.tileOf.has(o) || n.set(o, i === null ? s.definedNumber(o) : i);
  return { numbers: n };
}
function GO(s, t, e) {
  const n = [];
  for (const o of s.valuesOfCategory(t)) {
    const i = jt(e.lasting, o.id);
    e.drawn.has(o.id) && i !== null && n.push(i);
  }
  return n;
}
function Vu(s, t, e) {
  const n = GO(s, t, e);
  return n.length > 0 ? sn(n) : null;
}
function xc(s) {
  return {
    kinds: [bl],
    initial: () => ({ numbers: s.initialNumbers() }),
    lasting: (t, e) => xg(s, t, e.values),
    moment: (t, e) => {
      const n = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map(), i = e.previous;
      if (!i) return { changed: n, sums: o };
      for (const r of [...s.tileOf.keys(), ...s.valueOf.keys()]) {
        if (!i.drawn.has(r) || !e.drawn.has(r)) continue;
        const a = jt(i.lasting, r), l = jt(e.lasting, r);
        a !== null && l !== null && a !== l && n.set(r, { previous: a, current: l });
      }
      if (s.stacked)
        for (const r of s.categories) {
          if (!s.valuesOfCategory(r.id).some((c) => n.has(c.id))) continue;
          const a = Vu(s, r.id, i), l = Vu(s, r.id, { drawn: e.drawn, lasting: e.lasting });
          a !== null && l !== null && a !== l && o.set(r.id, { previous: a, current: l });
        }
      return { changed: n, sums: o };
    },
    gate: (t, e) => !s.valueOf.has(t) || jt(e, t) !== null,
    gateReason: (t, e) => s.valueOf.has(t) && jt(e.lasting, t) === null ? "it has no number at this step" : void 0,
    gateHint: (t) => s.valueOf.has(t) ? 'give it a number with "values"' : void 0,
    seeds: (t, e) => Object.keys(e.values ?? {}).filter((n) => s.valueOf.has(n) || s.tileOf.has(n)).map((n, o) => ({ id: Ys(n), kind: bl, targets: [n], stepOrder: o, sceneOrder: s.index.order(n), timing: { at: "t0", duration: Ft.main } }))
  };
}
function si(s, t, e) {
  const n = s.valueOf.get(e);
  return n && (t.objects.get(n.series)?.mark === "removed" || t.objects.get(n.category)?.mark === "removed") ? "removed" : t.objects.get(e)?.mark ?? null;
}
function nn(s, t, e, n) {
  const o = vg(s, t, e);
  return { text: o.text, sign: o.sign, verdict: wg(o, n) };
}
function ZO(s, t) {
  return s === t || s !== null && t !== null && s.text === t.text && s.verdict === t.verdict;
}
function kg(s, t, e) {
  return ZO(s, t) ? { from: t, to: t, p: 1 } : { from: s, to: t, p: e };
}
function kc(s, t) {
  return t === null ? 1 : Qt(s.timeline.byId.get(t), s.t);
}
function $g(s, t) {
  const e = s.model.valueOf.get(t);
  if (!e) return s.timeline.byId.has(Ys(t)) ? Ys(t) : null;
  const n = s.prev.drawn.has(t), o = s.cur.drawn.has(t);
  if (n !== o)
    for (const r of [e.series, e.category]) {
      if (s.prev.drawn.has(r) === s.cur.drawn.has(r)) continue;
      const a = Hr(s.carrier, r);
      if (a.kind !== "own") return null;
      const l = `${s.cur.drawn.has(r) ? "appear" : "disappear"}:${a.id}`;
      return s.timeline.byId.has(l) ? l : null;
    }
  const i = Ys(t);
  return s.timeline.byId.has(i) ? i : null;
}
function Mg(s, t) {
  const e = s.timeline.byId.get(t);
  if (!e) return 1;
  const n = Math.min(Ft.leave, e.duration);
  return n <= 0 ? s.t >= e.start ? 1 : 0 : St((s.t - e.start) / n);
}
function FO(s, t) {
  return s.motion === "full" ? Ie(t) : t;
}
function Sg(s, t, e) {
  const n = si(s.model, s.prev, t), o = si(s.model, s.cur, t);
  if (n === o) return se(n, o, 1);
  const i = e.get(t)?.mark;
  if (i && i.from !== i.to) return { from: n, to: o, p: i.p };
  const r = s.model.valueOf.get(t);
  for (const a of r ? [r.series, r.category] : []) {
    const l = e.get(a)?.mark;
    if (l && l.from !== l.to && (l.from === "removed" || l.to === "removed")) return { from: n, to: o, p: l.p };
  }
  return { from: n, to: o, p: 1 };
}
function HO(s, t, e) {
  const n = s.model.valueOf.get(e);
  if (!n || !t || s.model.kind !== "line") return [];
  const o = s.model.categories.findIndex((r) => r.id === n.category), i = [];
  for (const r of [o - 1, o + 1]) {
    const a = s.model.categories[r];
    if (!a) continue;
    const l = `${n.series}.${a.id}`, c = jt(t.lasting, l);
    t.drawn.has(l) && c !== null && i.push({ category: a.id, at: c });
  }
  return i;
}
function Uu(s, t, e, n, o, i) {
  const r = e.changed.get(t);
  return !r || n <= 0 ? { struck: [], ghosts: [] } : {
    struck: [{ text: Xt(r.previous), opacity: n, leaving: o }],
    ghosts: s.model.valueOf.has(t) ? [{ at: r.previous, opacity: n, leaving: o, neighbours: HO(s, i, t) }] : []
  };
}
function Og(s, t) {
  const e = Uu(s, t, s.prev.moment, s.leave, !0, s.before), n = s.cur.moment.changed.has(t) ? Mg(s, Ys(t)) : 0, o = Uu(s, t, s.cur.moment, n, !1, s.prev), i = s.prev.moment.changed.has(t) ? s.leave : 0;
  return { struck: [...e.struck, ...o.struck], ghosts: [...e.ghosts, ...o.ghosts], fade: n, leave: i };
}
function Cr(s, t) {
  const e = s.prev.drawn.has(t) ? jt(s.prev.lasting, t) : null, n = s.cur.drawn.has(t) ? jt(s.cur.lasting, t) : null, o = e === n ? 1 : kc(s, $g(s, t));
  return { from: e, to: n, p: o, u: FO(s, o) };
}
function BO(s) {
  return se(s.from === null ? null : Xt(s.from), s.to === null ? null : Xt(s.to), s.p);
}
function VO(s, t, e) {
  const n = Cr(s, t), o = Og(s, t), i = { id: t, struck: o.struck, ghosts: o.ghosts, mark: Sg(s, t, e), text: BO(n) }, r = e.get(t)?.visible ?? 0, a = s.model.kind === "line", l = a ? Math.max(o.fade, o.leave) : r;
  if (n.from === null && n.to === null) return { ...i, now: null, nowOpacity: 0, then: null, thenOpacity: 0, textOpacity: 0 };
  if (a) {
    if (n.from !== null && n.to !== null) {
      if (s.motion === "reduced" && n.from !== n.to && n.p < 1)
        return { ...i, now: { start: n.to, end: n.to }, nowOpacity: n.p, then: { start: n.from, end: n.from }, thenOpacity: 1 - n.p, textOpacity: l };
      const d = Dt(n.from, n.to, n.u);
      return { ...i, now: { start: d, end: d }, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity: l };
    }
    const u = n.to ?? n.from;
    return { ...i, now: { start: u, end: u }, nowOpacity: r, then: null, thenOpacity: 0, textOpacity: l };
  }
  if (s.motion === "reduced")
    return n.p >= 1 ? { ...i, now: n.to === null ? null : { start: 0, end: n.to }, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity: l } : {
      ...i,
      now: n.to === null ? null : { start: 0, end: n.to },
      nowOpacity: n.p,
      then: n.from === null ? null : { start: 0, end: n.from },
      thenOpacity: 1 - n.p,
      textOpacity: l
    };
  const c = n.p <= 0 ? n.from !== null : n.p >= 1 ? n.to !== null : !0, h = Dt(n.from ?? 0, n.to ?? 0, n.u);
  return { ...i, now: c ? { start: 0, end: h } : null, nowOpacity: 1, then: null, thenOpacity: 0, textOpacity: l };
}
function UO(s, t, e, n) {
  const i = s.model.valuesOfCategory(t).map((w) => w.id), r = i.map((w) => Cr(s, w)), a = r.filter((w) => w.from !== w.to), l = a.length > 0 ? Math.min(...a.map((w) => w.p)) : 1;
  let c = 0, h = 0, u = 0;
  const d = s.motion === "reduced" && l < 1;
  i.forEach((w, k) => {
    const E = r[k], O = { id: w, struck: [], ghosts: [], mark: Sg(s, w, e), text: se(null, null, 1), textOpacity: 0 };
    if (d) {
      const z = E.from === null ? null : { start: h, end: h + E.from }, P = E.to === null ? null : { start: u, end: u + E.to };
      h += E.from ?? 0, u += E.to ?? 0;
      const W = z !== null && P !== null && z.start === P.start && z.end === P.end;
      n.set(w, W ? { ...O, now: P, nowOpacity: 1, then: null, thenOpacity: 0 } : { ...O, now: P, nowOpacity: l, then: z, thenOpacity: 1 - l });
      return;
    }
    const R = Dt(E.from ?? 0, E.to ?? 0, E.u), T = E.p <= 0 ? E.from !== null : E.p >= 1 ? E.to !== null : E.from !== null || E.to !== null;
    n.set(w, { ...O, now: T ? { start: c, end: c + R } : null, nowOpacity: 1, then: null, thenOpacity: 0 }), c += T ? R : 0;
  });
  const f = r.flatMap((w) => w.from === null ? [] : [w.from]), p = r.flatMap((w) => w.to === null ? [] : [w.to]), g = f.length > 0 ? Xt(sn(f)) : null, b = p.length > 0 ? Xt(sn(p)) : null, m = g === null && b === null ? 0 : g === null ? l : b === null ? 1 - l : 1, y = i.filter((w, k) => r[k].from !== null || r[k].to !== null), $ = y.length > 0 ? Math.min(...y.map((w) => e.get(w)?.dim ?? 0)) : 0, v = XO(s, t);
  return d ? { category: t, end: b === null ? null : u, text: se(b, b, 1), opacity: b === null ? 0 : l, then: g === null ? null : { end: h, text: g, opacity: 1 - l }, struck: v.struck, ghosts: v.ghosts, dim: $ } : { category: t, end: g === null && b === null ? null : c, text: se(g, b, l), opacity: m, then: null, struck: v.struck, ghosts: v.ghosts, dim: $ };
}
function XO(s, t) {
  const e = [], n = [], o = s.cur.moment.sums.get(t), i = s.prev.moment.sums.get(t);
  if (i && s.leave > 0 && (e.push({ text: Xt(i.previous), opacity: s.leave, leaving: !0 }), n.push({ at: i.previous, opacity: s.leave, leaving: !0, neighbours: [] })), o) {
    const r = s.model.valuesOfCategory(t).filter((l) => s.cur.moment.changed.has(l.id)), a = Math.min(...r.map((l) => Mg(s, Ys(l.id))));
    a > 0 && (e.push({ text: Xt(o.previous), opacity: a, leaving: !1 }), n.push({ at: o.previous, opacity: a, leaving: !1, neighbours: [] }));
  }
  return { struck: e, ghosts: n };
}
function YO(s, t, e) {
  const n = s.model.delta;
  if (!n) return null;
  const o = `${n.before}.${t}`, i = `${n.after}.${t}`, r = s.model.unit, a = (u) => {
    const d = jt(u.lasting, o), f = jt(u.lasting, i);
    return u.drawn.has(o) && u.drawn.has(i) && d !== null && f !== null ? nn(d, f, r, null) : null;
  }, l = [Cr(s, o), Cr(s, i)].filter((u) => u.from !== u.to), c = l.length > 0 ? Math.min(...l.map((u) => u.p)) : 1, h = Math.min(e.get(o)?.visible ?? 0, e.get(i)?.visible ?? 0);
  return { category: t, value: i, look: kg(a(s.prev), a(s.cur), c), opacity: h };
}
function qO(s, t) {
  const e = s.model.tileOf.get(t), n = jt(s.prev.lasting, t) ?? e?.value ?? 0, o = jt(s.cur.lasting, t) ?? e?.value ?? 0, i = n === o ? 1 : kc(s, s.timeline.byId.has(Ys(t)) ? Ys(t) : null), r = Og(s, t), a = (l) => e?.before === void 0 ? null : nn(e.before, l, e.unit ?? null, e.better ?? null);
  return { id: t, number: se(Xt(n), Xt(o), i), struck: r.struck, pill: kg(a(n), a(o), i) };
}
function KO(s, t, e) {
  return e !== "full" ? !1 : t.pulse.length > 0 ? !0 : s.tiles.some((n) => t.objects.get(n.id)?.status === "busy");
}
function JO(s, t, e, n, o, i) {
  return {
    model: s,
    machine: t,
    step: e,
    prev: t.state(e - 1),
    cur: t.state(e),
    before: e >= 1 ? t.state(e - 2) : null,
    carrier: t.context(e),
    timeline: n,
    t: o,
    motion: i,
    leave: gs(o, i)
  };
}
function QO(s, t, e, n, o, i) {
  const r = Math.max(0, n), a = JO(s, t, e, o, r, i), l = t.objectFrames(e, r, o, i, (f) => kc(a, $g(a, f))), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  if (s.stacked)
    for (const f of s.categories) h.set(f.id, UO(a, f.id, l, c));
  else {
    for (const f of s.values) c.set(f.id, VO(a, f.id, l));
    for (const f of s.categories) {
      const p = YO(a, f.id, l);
      p && u.set(f.id, p);
    }
  }
  const d = new Map(s.tiles.map((f) => [f.id, qO(a, f.id)]));
  return {
    common: t.commonFrame(e, r, o, i),
    loops: KO(s, a.cur, i),
    step: e,
    t: r,
    motion: i,
    objects: l,
    values: c,
    sums: h,
    pills: u,
    tiles: d,
    busyPhase: Ln(r, i)
  };
}
function vl(s, t, e, n, o, i) {
  const r = t.state(e), a = t.settled(e, n, o, i), l = i ? gs(n, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = (m) => {
    const y = r.moment.changed.get(m);
    return y && l > 0 ? [{ text: Xt(y.previous), opacity: l, leaving: !0 }] : [];
  }, f = s.kind === "line", p = e >= 0 ? t.state(e - 1) : null;
  for (const m of s.values) {
    const y = r.drawn.has(m.id) ? jt(r.lasting, m.id) : null, $ = r.moment.changed.get(m.id), v = [];
    if ($ && l > 0) {
      const k = [];
      if (f && p) {
        const E = s.categories.findIndex((O) => O.id === m.category);
        for (const O of [E - 1, E + 1]) {
          const R = s.categories[O];
          if (!R) continue;
          const T = `${m.series}.${R.id}`, z = jt(p.lasting, T);
          p.drawn.has(T) && z !== null && k.push({ category: R.id, at: z });
        }
      }
      v.push({ at: $.previous, opacity: l, leaving: !0, neighbours: k });
    }
    const w = si(s, r, m.id);
    c.set(m.id, {
      id: m.id,
      now: y === null ? null : f ? { start: y, end: y } : { start: 0, end: y },
      nowOpacity: 1,
      then: null,
      thenOpacity: 0,
      text: se(y === null ? null : Xt(y), y === null ? null : Xt(y), 1),
      textOpacity: y === null ? 0 : f ? $ ? l : 0 : 1,
      struck: s.stacked ? [] : d(m.id),
      ghosts: s.stacked ? [] : v,
      mark: se(w, w, 1)
    });
  }
  if (s.stacked)
    for (const m of s.categories) {
      let y = 0;
      for (const O of s.valuesOfCategory(m.id)) {
        const R = c.get(O.id);
        if (!R?.now) continue;
        const T = R.now.end;
        R.now = { start: y, end: y + T }, R.textOpacity = 0, y += T;
      }
      const $ = s.valuesOfCategory(m.id).flatMap((O) => {
        const R = jt(r.lasting, O.id);
        return r.drawn.has(O.id) && R !== null ? [R] : [];
      }), v = $.length > 0 ? Xt(sn($)) : null, w = r.moment.sums.get(m.id), k = s.valuesOfCategory(m.id).filter((O) => r.drawn.has(O.id)), E = k.length > 0 ? Math.min(...k.map((O) => a.objects.get(O.id)?.dim ?? 0)) : 0;
      h.set(m.id, {
        category: m.id,
        end: v === null ? null : y,
        text: se(v, v, 1),
        opacity: v === null ? 0 : 1,
        then: null,
        struck: w && l > 0 ? [{ text: Xt(w.previous), opacity: l, leaving: !0 }] : [],
        ghosts: w && l > 0 ? [{ at: w.previous, opacity: l, leaving: !0, neighbours: [] }] : [],
        dim: E
      });
    }
  const g = s.delta;
  if (g)
    for (const m of s.categories) {
      const y = `${g.before}.${m.id}`, $ = `${g.after}.${m.id}`, v = jt(r.lasting, y), w = jt(r.lasting, $), k = r.drawn.has($) && r.drawn.has(y) && v !== null && w !== null ? nn(v, w, s.unit, null) : null;
      u.set(m.id, { category: m.id, value: $, look: { from: k, to: k, p: 1 }, opacity: k ? 1 : 0 });
    }
  const b = /* @__PURE__ */ new Map();
  for (const m of s.tiles) {
    const y = jt(r.lasting, m.id) ?? m.value, $ = m.before === void 0 ? null : nn(m.before, y, m.unit ?? null, m.better ?? null);
    b.set(m.id, { id: m.id, number: se(Xt(y), Xt(y), 1), struck: d(m.id), pill: { from: $, to: $, p: 1 } });
  }
  return { common: a.common, step: e, t: 0, motion: o, objects: a.objects, values: c, sums: h, pills: u, tiles: b, busyPhase: 0 };
}
const B = {
  tileLabel: j.label,
  tileSub: j.sublabel,
  big: { size: 24, weight: 600, family: "mono", line: 32 },
  unit: { size: 24, weight: 400, family: "mono", line: 32 },
  from: { size: 12, weight: 400, family: "sans", line: 16 },
  pill: { size: 12, weight: 600, family: "mono", line: 16 },
  title: j.frameTitle,
  legend: { size: 12.5, weight: 500, family: "sans", line: 17 },
  category: { size: 12.5, weight: 500, family: "sans", line: 17 },
  tick: { size: 11.5, weight: 400, family: "mono", line: 15 },
  value: { size: 12, weight: 500, family: "mono", line: 16 },
  threshold: { size: 12, weight: 500, family: "sans", line: 16 }
}, wl = 13, Zs = wl, L = {
  pad: 1.2 * Zs,
  line: 17,
  titleBar: 34,
  titlePadX: 11,
  legendGap: 10,
  legendRow: 18,
  areaGap: 16,
  swatch: 16,
  swatchGap: 6,
  entryGap: 18,
  glyph: 18,
  gap: 6,
  pillHeight: 18,
  pillPad: 7,
  arrow: 10,
  slot: 1.6 * Zs,
  bandGap: 1.2 * Zs,
  areaHeight: 30 * Zs,
  areaWidth: 50 * Zs,
  areaNarrow: 24 * Zs,
  ticks: 4.5 * Zs,
  point: 3 * Zs,
  rowHeight: 22,
  markBar: 5,
  markGap: 4,
  markSize: 13.5,
  badgeGap: 6,
  badgeInset: 18,
  titleRight: 10,
  radius: 10,
  tileRadius: 9,
  bigGap: 8,
  fromGap: 8,
  pointSize: 8
}, yl = 16 / 9, Xu = 1.25;
function Eg(s) {
  const t = Math.round(Math.log(Math.max(0.05, s) / yl) / Math.log(Xu));
  return yl * Xu ** Math.max(-8, Math.min(8, t));
}
function Xr(s, t) {
  return t.width(s.text, B.pill) + 2 * L.pillPad + (s.sign === 0 ? 0 : L.arrow + 2);
}
function tE(s, t) {
  const e = /* @__PURE__ */ new Map(), n = { labels: /* @__PURE__ */ new Set(), struck: /* @__PURE__ */ new Set() }, o = [];
  for (const r of s.values) e.set(r.id, { labels: /* @__PURE__ */ new Set(), struck: /* @__PURE__ */ new Set() });
  const i = s.delta;
  for (const r of t) {
    for (const a of s.values) {
      const l = jt(r.lasting, a.id), c = e.get(a.id);
      if (!c || l === null) continue;
      c.labels.add(Xt(l));
      const h = r.moment.changed.get(a.id);
      h && c.struck.add(Xt(h.previous));
    }
    if (s.stacked)
      for (const a of s.categories) {
        const l = s.valuesOfCategory(a.id).flatMap((h) => {
          const u = jt(r.lasting, h.id);
          return u === null ? [] : [u];
        });
        l.length > 0 && n.labels.add(Xt(sn(l)));
        for (let h = 1; h <= l.length; h++) n.labels.add(Xt(sn(l.slice(0, h))));
        const c = r.moment.sums.get(a.id);
        c && n.struck.add(Xt(c.previous));
      }
    if (i)
      for (const a of s.categories) {
        const l = jt(r.lasting, `${i.before}.${a.id}`), c = jt(r.lasting, `${i.after}.${a.id}`);
        c !== null && l !== null && o.push(nn(l, c, s.unit, null));
      }
  }
  return { values: e, sums: n, pills: o };
}
function eE(s, t) {
  const e = /* @__PURE__ */ new Map();
  for (const n of s.values) {
    let o = !1, i = !1;
    for (const r of t)
      (r.objects.get(n.id)?.status ?? "idle") !== "idle" && (o = !0), si(s, r, n.id) !== null && (i = !0);
    e.set(n.id, { status: o, mark: i });
  }
  return e;
}
function Yu(s) {
  return s ? (s.status ? L.glyph : 0) + (s.mark ? L.glyph : 0) : 0;
}
function as(s, t, e) {
  let n = 0;
  for (const o of s) n = Math.max(n, e.width(o, t));
  return n;
}
function qu(s, t) {
  const e = as(s.labels, B.value, t), n = as(s.struck, B.value, t);
  return e + (n > 0 ? n + L.gap : 0);
}
function Bn(s, t) {
  return s.index.get(t)?.change !== null || s.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
}
function sE(s, t) {
  return (function* () {
    for (const e of s.tiles) {
      for (const n of s.variants(e.id, "label")) yield [n, B.tileLabel];
      for (const n of s.variants(e.id, "sublabel")) yield [n, B.tileSub];
      for (const n of t) yield [Xt(jt(n.lasting, e.id) ?? e.value), B.big];
    }
  })();
}
function nE(s, t, e) {
  Ns(e, sE(s, t));
  let n = 0;
  const o = s.tiles.some((a) => s.variants(a.id, "sublabel").length > 0), i = s.tiles.some((a) => a.before !== void 0);
  for (const a of s.tiles) {
    const l = /* @__PURE__ */ new Set(), c = /* @__PURE__ */ new Set(), h = [];
    for (const g of t) {
      const b = jt(g.lasting, a.id) ?? a.value;
      l.add(Xt(b));
      const m = g.moment.changed.get(a.id);
      m && c.add(Xt(m.previous)), a.before !== void 0 && h.push(nn(a.before, b, a.unit ?? null, a.better ?? null));
    }
    const u = as(l, B.big, e) + (c.size > 0 ? as(c, B.big, e) + L.bigGap : 0) + (a.unit ? e.width(`0 ${a.unit}`, B.unit) - e.width("0", B.unit) : 0), d = a.before !== void 0 ? e.width(`from ${Ke(Xt(a.before), a.unit)}`, B.from) + L.fromGap + Math.max(0, ...h.map((g) => Xr(g, e))) : 0, f = as(s.variants(a.id, "label"), B.tileLabel, e), p = as(s.variants(a.id, "sublabel"), B.tileSub, e);
    n = Math.max(n, u, d, f, p);
  }
  const r = L.pad + B.tileLabel.line + (o ? B.tileSub.line : 0) + 4 + B.big.line + (i ? 4 + L.pillHeight : 0) + L.pad;
  return { width: Math.ceil(n + 2 * L.pad), height: Math.ceil(r), sub: o, before: i };
}
function oE(s, t, e, n, o, i) {
  const r = s.plot;
  if (!r) throw new Error("no plot");
  const a = s.categories.some((z) => Bn(s, z.id)), l = s.series.some((z) => Bn(s, z.id)), c = as(s.categories.flatMap((z) => s.variants(z.id, "label")), B.category, n), h = s.delta ? Math.max(0, ...o.pills.map((z) => Xr(z, n))) : 0;
  let u = 0;
  if (s.stacked) u = qu(o.sums, n);
  else
    for (const z of s.values) {
      const P = o.values.get(z.id);
      if (!P) continue;
      const W = Yu(i.get(z.id)) + qu(P, n) + (s.delta && s.delta.after === z.series && h > 0 ? L.gap + h : 0);
      u = Math.max(u, W);
    }
  const d = s.values.some((z) => Yu(i.get(z.id)) > 0), f = s.kind === "line" && s.values.some((z) => (o.values.get(z.id)?.struck.size ?? 0) > 0), p = (d ? L.glyph : 0) + (f ? L.line : 0), g = t.some((z) => s.values.some((P) => (jt(z.lasting, P.id) ?? 0) < 0)), b = e.ticks.map((z, P) => P === e.ticks.length - 1 ? Ke(z.text, s.unit) : z.text), m = s.horizontal ? 0 : Math.max(L.ticks, as(b, B.tick, n) + 12), y = s.thresholds.some((z) => Bn(s, z.id)), $ = as(s.thresholds.flatMap((z) => s.variants(z.id, "label")), B.threshold, n), v = s.horizontal ? 0 : s.thresholds.length > 0 ? $ + (y ? L.glyph : 0) + 2 * L.gap : 0, w = as(s.variants(r.id, "label"), B.title, n), k = s.variants(r.id, "badge"), E = Math.max(0, ...k.map((z) => Kt(z, n))), O = L.titlePadX + w + (Bn(s, r.id) ? L.markGap + L.markSize : 0) + (E > 0 ? L.badgeGap + E : 0) + L.titleRight, R = s.series.map((z) => ({ id: z.id, width: (l ? L.glyph : 0) + L.swatch + L.swatchGap + as(s.variants(z.id, "label"), B.legend, n), marked: Bn(s, z.id) })), T = R.reduce((z, P) => z + P.width, 0) + Math.max(0, R.length - 1) * L.entryGap + 2 * L.pad;
  return { catLabel: c, beyond: u, pointAbove: p, rowAbove: L.rowHeight, negative: g, tickColumn: m, thresholdColumn: v, titleNeed: O, legendWidth: T, legendEntries: R, markedCategories: a, markedLegend: l };
}
function Ma() {
  return L.titleBar + L.legendGap + L.legendRow + L.areaGap;
}
function Ku(s, t, e, n, o, i, r, a) {
  const l = s.horizontal, c = s.categories.length, h = s.stacked ? 1 : s.series.length, u = s.kind === "line", d = o + L.titleBar + L.legendGap, f = o + Ma();
  let p, g, b, m, y, $, v;
  const w = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map();
  let E;
  if (l) {
    const N = e.markedCategories ? L.glyph : 0, ot = e.catLabel + N + L.pad, U = s.thresholds.length > 0 ? L.line + 6 : 0, q = e.negative ? e.beyond + L.gap : 0, rt = e.beyond + L.gap;
    let lt = (a ? L.areaNarrow : L.areaWidth) + r.width;
    const Y = L.pad + ot + q + lt + rt + L.pad;
    Y < i && (lt += i - Y);
    const J = 1 + r.height;
    y = L.slot * Math.min(1.35, J);
    const xt = h * y + L.bandGap * J;
    m = Math.max(10, y - 5);
    const it = L.pad + ot;
    p = { x: it, y: f, width: q + lt + rt, height: U + c * xt }, g = it + q, b = g + lt, s.categories.forEach((ct, A) => {
      const tt = { x: p.x, y: f + U + A * xt, width: p.width, height: xt };
      w.set(ct.id, { id: ct.id, index: A, band: tt, cell: { x: L.pad, y: tt.y, width: ot - 4, height: xt }, centre: tt.y + xt / 2 });
    }), E = { x: p.x, y: p.y + p.height + 4, width: p.width, height: B.tick.line }, $ = p.x + p.width + L.pad, v = Ma() + p.height + 4 + B.tick.line + L.pad;
  } else {
    const N = u ? e.pointAbove + L.gap : e.rowAbove, ot = e.negative ? u ? e.pointAbove + L.gap : e.rowAbove : 0, U = L.areaHeight * (1 + r.height), q = e.catLabel + L.pad;
    let Q = (u ? Math.max(q, L.point) : Math.max(q, h * Math.max(L.slot, e.beyond + L.gap))) * (1 + r.width);
    const lt = L.pad + e.tickColumn, Y = lt + c * Q + e.thresholdColumn + L.pad;
    Y < i && (Q += (i - Y) / c), p = { x: lt, y: f, width: c * Q, height: U }, g = f + U - ot, b = f + N, y = (Q - L.pad) / h, m = u ? L.pointSize : s.stacked ? Math.max(16, Math.min(64, (Q - L.pad) * 0.5)) : Math.max(10, Math.min(44, y * 0.62));
    const J = B.category.line + 6 + (e.markedCategories ? L.markBar + 2 : 0);
    s.categories.forEach((xt, it) => {
      const ct = { x: lt + it * Q, y: f, width: Q, height: U };
      w.set(xt.id, { id: xt.id, index: it, band: ct, cell: { x: ct.x, y: f + U + 2, width: Q, height: J }, centre: ct.x + Q / 2 });
    }), E = { x: p.x, y: f + U + 2, width: p.width, height: J }, $ = lt + p.width + e.thresholdColumn + L.pad, v = Ma() + U + 2 + J + L.pad;
  }
  const O = t.lo, R = t.hi, T = (N) => g + (N - O) / (R - O) * (b - g);
  if (l) {
    const N = [], ot = [...s.thresholds].sort((U, q) => U.value - q.value);
    for (const U of ot) {
      const q = T(U.value), rt = as(s.variants(U.id, "label"), B.threshold, n) + (Bn(s, U.id) ? L.glyph : 0), Q = p.y + (L.line + 6) / 2;
      let lt = "start", Y = q + L.gap;
      (Y + rt > p.x + p.width || N.some((J) => Y < J.x1 + L.gap && Y + rt > J.x0 - L.gap)) && (lt = "end", Y = q - L.gap - rt), N.push({ x0: Y, x1: Y + rt }), k.set(U.id, { id: U.id, pos: q, label: { x: lt === "start" ? q + L.gap : q - L.gap, y: Q, anchor: lt } });
    }
  } else {
    const N = [...s.thresholds].sort((U, q) => q.value - U.value);
    let ot = -1 / 0;
    for (const U of N) {
      const q = T(U.value), rt = Math.max(q, ot + B.threshold.line);
      ot = rt, k.set(U.id, { id: U.id, pos: q, label: { x: p.x + p.width + L.gap, y: rt, anchor: "start" } });
    }
  }
  const z = /* @__PURE__ */ new Map();
  let P = L.pad;
  for (const N of e.legendEntries) {
    const ot = e.markedLegend ? P + L.glyph / 2 : null, U = P + (e.markedLegend ? L.glyph : 0);
    z.set(N.id, { id: N.id, cell: { x: P - 4, y: d - 3, width: N.width + 8, height: L.legendRow + 6 }, swatchX: U, labelX: U + L.swatch + L.swatchGap, y: d + L.legendRow / 2, markX: ot }), P += N.width + L.entryGap;
  }
  const W = Math.max($, i, e.titleNeed, e.legendWidth);
  return { frame: { x: 0, y: o, width: W, height: v }, area: p, horizontal: l, axisFrom: g, axisTo: b, thick: m, slotWidth: y, legend: z, categories: w, thresholds: k, labelRow: E, markedCategories: e.markedCategories };
}
function Tg(s, t, e, n, o, i = !1) {
  const r = Eg(o), a = r < 1, l = r > 1 ? 4 : 2, c = /* @__PURE__ */ new Map(), h = s.tiles.length > 0 ? nE(s, t, n) : { width: 0, height: 0, sub: !1, before: !1 };
  s.tiles.forEach((v, w) => {
    const k = Math.floor(w / l), E = w % l;
    c.set(v.id, { id: v.id, rect: { x: E * (h.width + L.pad), y: k * (h.height + L.pad), width: h.width, height: h.height } });
  });
  const u = Math.ceil(s.tiles.length / l), d = Math.min(l, s.tiles.length), f = d > 0 ? d * h.width + (d - 1) * L.pad : 0, p = u > 0 ? u * h.height + (u - 1) * L.pad : 0, g = eE(s, t), b = { status: !1, mark: !1 };
  let m = null;
  if (s.plot && e) {
    const v = tE(s, t);
    Ns(n, [...[...v.values.values()].flatMap((z) => [...z.labels, ...z.struck]), ...v.sums.labels].map((z) => [z, B.value]));
    const w = oE(s, t, e, n, v, g), k = p > 0 ? p + L.pad : 0, E = Ku(s, e, w, n, k, f, { width: 0, height: 0 }, a), O = Math.max(f, E.frame.width), R = k + E.frame.height;
    let T = { width: 0, height: 0 };
    i ? T = { width: 0, height: 0 } : r > O / R ? T = { width: Math.min(1.5, (R * r - O) / Math.max(1, E.area.width)), height: 0 } : r < O / R && (T = { width: 0, height: Math.min(s.horizontal ? 0.5 : 0.7, (O / r - R) / Math.max(1, E.area.height)) }), m = T.width > 0 || T.height > 0 ? Ku(s, e, w, n, k, f, T, a) : E;
  }
  const y = Math.max(f, m?.frame.width ?? 0), $ = m ? m.frame.y + m.frame.height : p;
  return {
    key: String(r),
    bounds: { x: 0, y: 0, width: Math.max(1, y), height: Math.max(1, $) },
    tiles: c,
    tileSize: { width: h.width, height: h.height },
    tileRows: { sub: h.sub, before: h.before },
    plot: m,
    axis: e,
    places: g,
    sumPlaces: b
  };
}
function us(s, t, e) {
  return s.axisFrom + (e - t.lo) / (t.hi - t.lo) * (s.axisTo - s.axisFrom);
}
function iE(s, t, e, n) {
  const o = t.categories.get(n);
  if (!o) return 0;
  if (s.stacked || s.kind === "line") return o.centre;
  const i = s.series.findIndex((a) => a.id === e), r = s.series.length;
  return o.centre + (i - (r - 1) / 2) * t.slotWidth;
}
const ze = {
  tiles: { recommended: 4, hard: 6 },
  series: { recommended: 2, recommendedStacked: 3, hard: 3 },
  barCategories: { recommended: 8, hard: 16 },
  lineCategories: { recommended: 12, hard: 24 },
  thresholds: { recommended: 2, hard: 4 },
  unit: { recommended: 6, hard: 12 },
  values: { recommended: 8, hard: 48 }
}, rE = ["bar", "line"], aE = ["before", "after"], lE = ["lower", "higher"], cE = ["idle", "ok", "error", "off"], ni = Cs().describe("A finite number"), _g = Jt().min(1).max(ze.unit.hard), hE = Nt({
  id: Vt,
  label: re.describe('What the number measures, such as "p95 latency"'),
  sublabel: Pn.optional().describe("Small line under the label"),
  hidden: be().optional(),
  value: ni.describe("The number shown big"),
  unit: _g.optional().describe('Text drawn after the number, such as "ms" or "%"'),
  before: ni.optional().describe('The number it is compared with: draws "from …" and the change pill. Leave it out when there was no number before'),
  better: Ne(lE).optional().describe('Which direction of the change is an improvement. Only with "before"'),
  ...oe
}), uE = Nt({
  id: Vt,
  label: re,
  hidden: be().optional(),
  ...oe
}), dE = Nt({
  id: Vt,
  label: re,
  hidden: be().optional(),
  role: Ne(aE).optional().describe('"before" or "after": the look and words of a before or after run. At most one series per role'),
  values: Qs(Jt().min(1), ni.nullable()).describe("Map from category id to a number, or null for no value"),
  ...oe
}), fE = Nt({
  id: Vt,
  label: re.describe('The target or budget with its number, such as "target 300 ms"'),
  hidden: be().optional(),
  value: ni,
  ...oe
}), pE = Nt({
  id: Vt,
  label: re,
  hidden: be().optional(),
  kind: Ne(rE).describe('"bar" or "line"'),
  stacked: be().optional().describe("Bars only: the series of a category stand on each other in one bar"),
  horizontal: be().optional().describe("Bars only: categories down the left side, bars growing to the right"),
  delta: be().optional().describe(`Bars side by side with a "before" and an "after" series: label each category's change`),
  unit: _g.optional().describe("Unit of every value, drawn after the last tick"),
  categories: yt(uE).min(1).meta({ maxItems: ze.lineCategories.hard }),
  series: yt(dE).min(1).meta({ maxItems: ze.series.hard }),
  thresholds: yt(fE).max(ze.thresholds.hard).optional().describe("Lines across the plot at a fixed value, for targets and budgets"),
  ...oe
}), gE = {
  tiles: yt(hE).max(ze.tiles.hard).optional().describe("Big-number tiles along the top"),
  plot: pE.optional()
}, mE = {
  values: Qs(fe, ni.nullable()).meta({ maxProperties: ze.values.hard }).optional().describe('Change the number of a value ("<series>.<category>") or of a tile; null returns it to its definition')
}, bE = cn("chart", gE, mE), vE = [
  { name: "tile", line: !1, hideable: !0, noun: "tile", patch: { status: Ve, badge: !0, label: !0, sublabel: !0 } },
  { name: "plot", line: !1, hideable: !0, noun: "plot", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "series", line: !1, hideable: !0, noun: "series", patch: { status: null, badge: !1, label: !0, sublabel: !1 } },
  { name: "category", line: !1, hideable: !0, noun: "category", patch: { status: null, badge: !1, label: !0, sublabel: !1 } },
  { name: "value", line: !1, hideable: !1, noun: "value", patch: { status: cE, badge: !1, label: !1, sublabel: !1 } },
  { name: "threshold", line: !1, hideable: !0, noun: "threshold", patch: { status: null, badge: !1, label: !0, sublabel: !1 } }
];
function on(s, t) {
  return `${s}.${t}`;
}
function wE(s) {
  const t = /* @__PURE__ */ new Map(), e = /* @__PURE__ */ new Set(), n = s.findIndex((i) => i.role === "after"), o = s.findIndex((i) => i.role === "before");
  if (n >= 0 && (t.set(s[n].id, "accent"), e.add("accent")), o >= 0 && (t.set(s[o].id, "light"), e.add("light")), n >= 0 && !e.has("light"))
    for (const i of [n - 1, n + 1]) {
      const r = s[i];
      if (r && r.role === void 0 && !t.has(r.id)) {
        t.set(r.id, "light"), e.add("light");
        break;
      }
    }
  for (const i of s) {
    if (t.has(i.id)) continue;
    const r = ["dark", "light", "accent"].find((a) => !e.has(a)) ?? "dark";
    t.set(i.id, r), e.add(r);
  }
  return t;
}
class $c {
  constructor(t) {
    this.scene = t;
    const e = /* @__PURE__ */ new Set(), n = (i) => e.has(i) ? !1 : (e.add(i), !0);
    t.tiles.forEach((i, r) => {
      this.add(i.id, "tile", ["tiles", r], i, {}), n(i.id) && (this.tiles.push(i), this.tileOf.set(i.id, i));
    });
    const o = t.plot;
    this.plot = o ?? null, o && (this.add(o.id, "plot", ["plot"], o, {}), n(o.id), o.series.forEach((i, r) => {
      this.add(i.id, "series", ["plot", "series", r], i, { containers: [o.id] }), n(i.id) && this.series.push(i);
    }), o.categories.forEach((i, r) => {
      this.add(i.id, "category", ["plot", "categories", r], i, { containers: [o.id] }), n(i.id) && this.categories.push(i);
    }), o.series.forEach((i, r) => {
      if (this.series.includes(i))
        for (const a of this.categories) {
          const l = on(i.id, a.id), c = i.values[a.id], h = { id: l, series: i.id, category: a.id, defined: typeof c == "number" ? c : null };
          this.values.push(h), this.valueOf.set(l, h), this.index.add({ id: l, type: "value", order: this.order++, path: ["plot", "series", r, "values"], containers: [i.id, a.id], ends: null, label: null, sublabel: null, hidden: !1, change: null, series: i.id, category: a.id });
        }
    }), o.thresholds.forEach((i, r) => {
      this.add(i.id, "threshold", ["plot", "thresholds", r], i, { containers: [o.id] }), n(i.id) && this.thresholds.push(i);
    })), this.looks = wE(this.series), this.index.seal();
  }
  scene;
  index = new dn(vE);
  tiles = [];
  plot;
  series = [];
  categories = [];
  thresholds = [];
  values = [];
  valueOf = /* @__PURE__ */ new Map();
  tileOf = /* @__PURE__ */ new Map();
  looks;
  order = 0;
  add(t, e, n, o, i) {
    this.index.add({ id: t, type: e, order: this.order++, path: n, containers: [], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: o.hidden ?? !1, change: o.change ?? null, series: null, category: null, ...i });
  }
  get(t) {
    return this.index.get(t);
  }
  typeOf(t) {
    return this.index.get(t)?.type;
  }
  get stacked() {
    return this.plot?.kind === "bar" && this.plot.stacked;
  }
  get horizontal() {
    return this.plot?.kind === "bar" && this.plot.horizontal;
  }
  get kind() {
    return this.plot?.kind ?? null;
  }
  get unit() {
    return this.plot?.unit ?? null;
  }
  get delta() {
    const t = this.plot;
    if (!t || !t.delta || t.kind !== "bar" || t.stacked) return null;
    const e = this.series.find((o) => o.role === "before"), n = this.series.find((o) => o.role === "after");
    return e && n ? { before: e.id, after: n.id } : null;
  }
  seriesById(t) {
    return this.series.find((e) => e.id === t);
  }
  categoryById(t) {
    return this.categories.find((e) => e.id === t);
  }
  thresholdById(t) {
    return this.thresholds.find((e) => e.id === t);
  }
  definitionOf(t) {
    const e = this.typeOf(t);
    if (e === "tile") return this.tileOf.get(t);
    if (e === "plot") return this.plot ?? void 0;
    if (e === "series") return this.seriesById(t);
    if (e === "category") return this.categoryById(t);
    if (e === "threshold") return this.thresholdById(t);
  }
  valuesOfSeries(t) {
    return this.values.filter((e) => e.series === t);
  }
  valuesOfCategory(t) {
    return this.series.map((e) => this.valueOf.get(on(e.id, t))).filter((e) => e !== void 0);
  }
  initialNumbers() {
    const t = /* @__PURE__ */ new Map();
    for (const e of this.tiles) t.set(e.id, e.value);
    for (const e of this.values) t.set(e.id, e.defined);
    return t;
  }
  definedNumber(t) {
    const e = this.tileOf.get(t);
    return e ? e.value : this.valueOf.get(t)?.defined ?? null;
  }
  variants(t, e) {
    const n = this.index.get(t), o = /* @__PURE__ */ new Set(), i = e === "badge" ? null : n?.[e];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[e];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
}
const _o = {
  pictureX: 6.2,
  pictureY: 6,
  titleShort: 2.9,
  titleLong: 4.5,
  titleChars: 60
};
function Rg(s, t) {
  const e = [{ numbers: s.initialNumbers() }];
  for (const n of t.steps) e.push(xg(s, e[e.length - 1], n.values));
  return e;
}
function yE(s, t) {
  const e = [];
  if (!s.stacked) return e;
  for (const n of t)
    for (const o of s.categories) {
      const i = s.valuesOfCategory(o.id).flatMap((r) => {
        const a = jt(n, r.id);
        return a === null ? [] : [a];
      });
      i.length > 0 && e.push(sn(i));
    }
  return e;
}
function xE(s, t) {
  const e = [0];
  for (const n of t)
    for (const o of s.values) {
      const i = jt(n, o.id);
      i !== null && e.push(i);
    }
  for (const n of s.thresholds) e.push(n.value);
  return e.push(...yE(s, t)), e;
}
function Mc(s, t) {
  return DO(xE(s, Rg(s, t)));
}
function Ju(s) {
  return Math.round(s * 100) / 100;
}
function kE(s) {
  const t = new $c(s), e = new We(t.index, s.steps, xc(t)), n = t.plot ? Mc(t, s) : null, o = Tg(t, e.states, n, Rn, yl, !0), i = s.steps.flatMap((a) => a.title === void 0 ? [] : [[...a.title].length]), r = i.length === 0 ? 0 : Math.max(...i) <= _o.titleChars ? _o.titleShort : _o.titleLong;
  return {
    width: Ju(o.bounds.width / wl + _o.pictureX),
    height: Ju(o.bounds.height / wl + _o.pictureY + r)
  };
}
const Ro = /* @__PURE__ */ new Map(), $E = 64;
function ME(s) {
  const t = s.plot, e = 'Steps whose "camera" names the plot, a few categories or the tiles still show those readable.';
  return t && t.kind === "bar" && t.horizontal ? {
    narrower: `Make the chart narrower: shorten the category labels and the longest numbers, or use fewer or shorter tiles. ${e}`,
    lower: `Make the chart lower: use fewer categories or series, or fewer tiles. ${e}`
  } : {
    narrower: `Make the chart narrower: use "horizontal": true for long or many category labels, use fewer categories or tiles, or shorten their labels. ${e}`,
    lower: `Make the chart lower: use fewer tiles. ${e}`
  };
}
function SE(s) {
  const t = JSON.stringify(s), e = Ro.get(t);
  if (e) return e;
  const n = kE(s), o = { width: n.width, height: n.height, ...ME(s) };
  if (Ro.size >= $E) {
    const i = Ro.keys().next().value;
    i !== void 0 && Ro.delete(i);
  }
  return Ro.set(t, o), o;
}
function zg(s, t, e, n, o, i) {
  e > n.hard ? s.error(t, `${String(e)} ${o}; the limit is ${String(n.hard)}.`, i) : e > n.recommended && s.warn(t, `${String(e)} ${o}; up to ${String(n.recommended)} reads best.`, i);
}
function OE(s) {
  return s < 0 ? "in the definition" : `at step ${String(s)}`;
}
function EE(s) {
  const t = s.values[0];
  return t ? t.id : "after.list";
}
function TE(s, t) {
  s.tiles.length > ze.tiles.recommended && t.warn(["tiles"], `${String(s.tiles.length)} tiles; up to ${String(ze.tiles.recommended)} reads best.`, "Keep the headline numbers the story is about, and say the others."), s.tiles.forEach((e, n) => {
    const o = ["tiles", n];
    ae(t, o, e), _t(t, [...o, "unit"], e.unit, ze.unit, "The unit"), e.better !== void 0 && e.before === void 0 && t.error([...o, "better"], `Tile ${S(e.id)} has "better" but no "before".`, 'Add "before", or remove "better".');
  });
}
function _E(s, t, e) {
  const n = t.plot;
  if (!n) return;
  const o = ["plot"];
  if (ae(e, o, n), _t(e, [...o, "unit"], n.unit, ze.unit, "The unit"), n.kind === "line")
    for (const l of ["stacked", "horizontal"])
      n[l] && e.error([...o, l], `${S(l)} is only for bar plots.`, 'Remove it, or use "kind": "bar".');
  const i = n.categories.map((l) => l.id), r = n.kind === "line" ? ze.lineCategories : ze.barCategories;
  if (zg(e, [...o, "categories"], n.categories.length, r, `categories on a ${n.kind} plot`, n.kind === "line" ? "Keep the points the story needs, or show a range of them in another scene." : 'Keep the categories the story compares; with many short ones, a line plot or "horizontal": true reads better.'), n.series.length > ze.series.hard)
    e.error([...o, "series"], "A plot has at most three series.", "Split the comparison into two scenes, or drop a series.");
  else {
    const l = n.stacked && n.kind === "bar" ? ze.series.recommendedStacked : ze.series.recommended;
    n.series.length > l && e.warn([...o, "series"], `${String(n.series.length)} series; up to ${String(l)} read best${n.stacked ? "" : " on bars side by side or a line plot"}.`, "Keep the runs the story compares, or stack the parts of one total.");
  }
  n.thresholds.length > ze.thresholds.recommended && e.warn([...o, "thresholds"], `${String(n.thresholds.length)} thresholds; up to ${String(ze.thresholds.recommended)} read best.`, "Keep the target or budget the story is measured against."), n.categories.forEach((l, c) => ae(e, [...o, "categories", c], l)), n.thresholds.forEach((l, c) => ae(e, [...o, "thresholds", c], l));
  const a = /* @__PURE__ */ new Map();
  n.series.forEach((l, c) => {
    const h = [...o, "series", c];
    if (ae(e, h, l), l.role !== void 0) {
      const u = a.get(l.role);
      u !== void 0 ? e.error([...h, "role"], `Series ${S(u)} and ${S(l.id)} both have the role ${S(l.role)}.`, "Give the role to one series.") : a.set(l.role, l.id);
    }
    for (const [u, d] of Object.entries(l.values)) {
      if (!i.includes(u)) {
        const f = Se(u, i);
        e.error([...h, "values", u], `Series ${S(l.id)} has a value for ${S(u)}, which is not a category.`, `${f ? `${f} ` : ""}Categories: ${i.join(", ")}.`);
        continue;
      }
      s.stacked && d !== null && d < 0 && e.error([...h, "values", u], `Value ${S(on(l.id, u))} is ${Xt(d)} in the definition, but stacked bars need numbers of at least 0.`, "Use side-by-side bars for numbers below 0.");
    }
  }), n.delta && (n.kind !== "bar" || n.stacked || !a.has("before") || !a.has("after")) && e.error([...o, "delta"], '"delta" needs bars side by side and a series with each of the roles "before" and "after".', 'Give one series "role": "before" and one "role": "after", or remove "delta".');
}
function RE(s, t, e) {
  for (const n of s.index.duplicates)
    s.typeOf(n.id) !== "value" && e.error([...n.path, "id"], `The id ${S(n.id)} is already used at ${os(n.first)}.`, "Ids are unique in the whole scene: tiles, the plot, its series, categories and thresholds together. Rename one of the two.");
  t.tiles.length === 0 && !t.plot && e.error([], "A chart needs at least one tile or a plot.", 'Add a "plot", or at least one tile.'), TE(t, e), _E(s, t, e);
}
function zE(s, t, e, n) {
  const o = Object.entries(t.values ?? {}), i = ["steps", e, "values"];
  zg(n, i, o.length, ze.values, 'entries in "values"', "Change fewer numbers in one step: one comparison per step reads best.");
  const r = EE(s);
  for (const [a] of o) {
    if (s.valueOf.has(a) || s.tileOf.has(a)) continue;
    const l = s.typeOf(a);
    if (l !== void 0) {
      const h = l === "series" ? s.categories[0] ? on(a, s.categories[0].id) : r : l === "category" && s.series[0] ? on(s.series[0].id, a) : r;
      n.error([...i, a], `${S(a)} is ${tn(l)}. "values" takes value ids and tile ids.`, `Write "<series>.<category>", for example ${S(h)}.`);
      continue;
    }
    const c = Se(a, [...s.valueOf.keys(), ...s.tileOf.keys()]);
    n.error([...i, a], `No value or tile with id ${S(a)}.`, `${c ? `${c} ` : ""}Value ids are "<series>.<category>", for example ${S(r)}.`);
  }
}
function CE(s, t, e, n, o, i) {
  const r = ["steps", e, "values"];
  for (const [a, l] of Object.entries(t.values ?? {})) {
    if (!s.valueOf.has(a) && !s.tileOf.has(a)) continue;
    const c = jt(n.lasting, a), h = jt(o.lasting, a);
    if (s.stacked && s.valueOf.has(a) && h !== null && h < 0 && i.error([...r, a], `Value ${S(a)} is ${Xt(h)} at step ${String(e)}, but stacked bars need numbers of at least 0.`, "Use side-by-side bars for numbers below 0."), c === h) {
      const u = h === null ? "no number" : `the number ${Xt(h)}`;
      i.warn([...r, a], `${S(a)} already has ${u} here, so this entry changes nothing${l === null ? ": null returns it to its definition" : ""}.`, "Remove the entry, or give the number it changes to.");
    }
  }
}
function AE(s, t, e, n) {
  if (!s.stacked || s.series.length < 2) return;
  const o = s.series.map((r) => r.id);
  let i = /* @__PURE__ */ new Set();
  e.forEach((r) => {
    const a = /* @__PURE__ */ new Set();
    for (let l = 0; l < o.length; l++) {
      const c = o[l];
      if (r.objects.get(c)?.hidden === !0)
        for (let h = l + 1; h < o.length; h++) {
          const u = o[h];
          if (r.objects.get(u)?.hidden !== !1) continue;
          const d = `${c}\0${u}`;
          if (a.add(d), i.has(d)) continue;
          const f = r.index, p = f >= 0 ? t.steps[f] : void 0, g = p?.show?.indexOf(u) ?? -1, b = p?.hide?.indexOf(c) ?? -1, m = f < 0 ? ["plot", "series", h, "hidden"] : g >= 0 ? ["steps", f, "show", g] : b >= 0 ? ["steps", f, "hide", b] : ["steps", f];
          n.error(m, `Series ${S(c)} is hidden ${OE(f)}, but ${S(u)}, stacked above it, is ${r.drawn.has(u) ? "drawn" : "not hidden"}.`, `On a stacked plot, series appear from the bottom up. Put ${S(c)} after ${S(u)} in "series", or show both at the same step.`);
        }
    }
    i = a;
  });
}
function IE(s, t, e) {
  if (!s.plot || Mc(s, t) !== null) return;
  s.thresholds.length > 0 || Rg(s, t).some((o) => s.values.some((i) => jt(o, i.id) !== null)) ? e.error(["plot"], "All values and thresholds are 0, so the axis has no range.", "Give at least one value or threshold a number other than 0, or show the numbers as tiles.") : e.error(["plot"], "No value or threshold has a number, so the axis has no range.", 'Give the values numbers in "series", or show the numbers as tiles.');
}
const PE = ["focus", "pulse", "camera"];
function LE(s, t, e, n, o, i) {
  const r = /* @__PURE__ */ new Set(), a = (h, u) => {
    if (!s.valueOf.has(u) || jt(n.lasting, u) !== null) return !1;
    const d = o(u), f = d.length > 0 ? `It is drawn at ${Vf(d)}, where it has a number. Name it there, or give it a number with "values" at this step.` : 'It has no number at any step. Give it a number with "values" first, or name its series or its category instead.';
    return i.error(h, `Value ${S(u)} has no number at step ${String(e)}.`, f), r.add(u), !0;
  };
  for (const h of PE) {
    const u = t[h];
    Array.isArray(u) && u.forEach((d, f) => a(["steps", e, h, f], d));
  }
  if ((t.callout ?? []).forEach((h, u) => a(["steps", e, "callout", u, "at"], h.at)), r.size === 0) return t;
  const l = (h) => h?.filter((u) => !r.has(u)), c = { ...t };
  if (t.focus) {
    const h = l(t.focus) ?? [];
    h.length > 0 ? c.focus = h : delete c.focus;
  }
  if (t.pulse && (c.pulse = l(t.pulse) ?? []), Array.isArray(t.camera)) {
    const h = l(t.camera) ?? [];
    h.length > 0 ? c.camera = h : delete c.camera;
  }
  return t.callout && (c.callout = t.callout.filter((h) => !r.has(h.at))), c;
}
function jE(s, t, e) {
  const n = e.sink, o = new $c(t);
  if (RE(o, t, n), _t(n, ["title"], t.title, et.sceneTitle, "The title"), _t(n, ["summary"], t.summary, et.summary, "The summary"), un(n, t.steps.length, e.inDeck), t.steps.forEach((a, l) => zE(o, a, l, n)), n.errors.length > 0) return;
  IE(o, t, n);
  const i = new We(o.index, t.steps, xc(o)), r = i.refs(n);
  AE(o, t, i.states, n), t.steps.forEach((a, l) => {
    const c = i.state(l), h = LE(o, a, l, c, (u) => r.drawnSteps(u), n);
    r.checkCommon(l, h), CE(o, a, l, i.state(l - 1), c, n);
  });
}
function Sa(s, t) {
  return s.objects.get(t)?.label ?? t;
}
function NE(s, t, e) {
  const n = s.valueOf.get(t);
  return n ? `${Sa(e, n.series)}, ${Sa(e, n.category)}` : Sa(e, t);
}
function pi(s, t) {
  const e = s.definitionOf(t), n = {};
  return e?.note !== void 0 && (n.note = e.note), e?.ref !== void 0 && (n.ref = e.ref), e?.data !== void 0 && (n.data = e.data), n;
}
function Sc(s, t) {
  return s.plot ? [`in chart ${S(t.label(s.plot.id))}`] : [];
}
function Cg(s, t) {
  return s === null ? "no value" : Ke(En(s), t);
}
function WE(s, t, e) {
  const n = s.tileOf.get(t);
  if (!n) return;
  const o = n.unit ?? null, i = jt(e.lasting, t) ?? n.value, r = Ke(En(i), o), a = { value: i, unit: o, before: n.before ?? null, better: n.better ?? null, delta: n.before === void 0 ? null : nn(n.before, i, o, n.better ?? null).text }, l = e.moment.changed.get(t);
  l && (a.previous = l.previous);
  let c = `${r}.`;
  if (n.before !== void 0) {
    const u = vg(n.before, i, o), d = wg(u, n.better ?? null), f = Ke(En(n.before), o);
    c = u.sign === 0 ? `${r}, from ${f}: no change.` : `${r}, from ${f}: ${u.text}${d === "improvement" ? ", an improvement" : d === "regression" ? ", a regression" : ""}.`;
  }
  const h = [c];
  return l && h.push(`Before this step: ${Ke(En(l.previous), o)}.`), { type: "tile", noun: "Tile", ...pi(s, t), extra: a, lead: h, relations: [] };
}
function DE(s, t, e) {
  const n = s.plot;
  if (!n || n.id !== t) return;
  const o = s.horizontal, i = s.stacked, r = [n.kind === "line" ? "Line chart" : i ? "Stacked bar chart" : "Bar chart"];
  o && r.push("horizontal"), n.unit !== void 0 && r.push(`values in ${n.unit}`);
  const a = [], l = [], c = (h, u) => {
    const d = h.filter((f) => e.drawn.has(f));
    for (const f of d) a.push({ role: "contains", id: f, label: e.label(f) });
    d.length > 0 && l.push(`${u} ${d.map((f) => e.label(f)).join(", ")}`);
  };
  return c(s.series.map((h) => h.id), "series"), c(s.categories.map((h) => h.id), "categories"), c(s.thresholds.map((h) => h.id), "thresholds"), {
    type: "plot",
    noun: "Chart",
    ...pi(s, t),
    extra: { kind: n.kind, stacked: i, horizontal: o, delta: n.delta, unit: n.unit ?? null },
    lead: [r.join(", ")],
    told: ["contains"],
    relations: a,
    sentences: l.length > 0 ? [`Contains: ${l.join("; ")}.`] : []
  };
}
function GE(s, t, e, n) {
  const o = s.seriesById(t), i = s.plot;
  if (!o || !i) return;
  const r = {}, a = [];
  for (const l of s.categories) {
    const c = jt(n.lasting, on(t, l.id));
    r[l.id] = c, a.push(`${e.label(l.id)} ${Cg(c, s.unit)}`);
  }
  return {
    type: "series",
    noun: "Series",
    ...pi(s, t),
    extra: { role: o.role ?? null, values: r },
    where: Sc(s, e),
    lead: o.role ? [`Role: ${o.role}`] : [],
    told: ["series-of"],
    relations: e.drawn.has(i.id) ? [{ role: "series-of", id: i.id, label: e.label(i.id) }] : [],
    sentences: a.length > 0 ? [`Values: ${a.join(", ")}.`] : []
  };
}
function ZE(s, t, e, n) {
  const o = s.plot;
  if (!s.categoryById(t) || !o) return;
  const i = {}, r = [];
  for (const a of s.series) {
    const l = jt(n.lasting, on(a.id, t));
    i[a.id] = l, r.push(`${e.label(a.id)} ${Cg(l, s.unit)}`);
  }
  return {
    type: "category",
    noun: "Category",
    ...pi(s, t),
    extra: { values: i },
    where: Sc(s, e),
    told: ["category-of"],
    relations: e.drawn.has(o.id) ? [{ role: "category-of", id: o.id, label: e.label(o.id) }] : [],
    sentences: r.length > 0 ? [`Values: ${r.join(", ")}.`] : []
  };
}
function FE(s, t, e, n) {
  const o = s.valueOf.get(t), i = jt(n.lasting, t);
  if (!o || i === null) return;
  const r = s.unit, a = { series: o.series, category: o.category, value: i }, l = [`${Ke(En(i), r)}.`], c = n.moment.changed.get(t);
  c && (a.previous = c.previous, l.push(`Before this step: ${Ke(En(c.previous), r)}.`));
  const h = s.delta;
  if (h && h.after === o.series) {
    const d = on(h.before, o.category), f = jt(n.lasting, d), p = n.drawn.has(d) && n.drawn.has(t) && f !== null ? nn(f, i, r, null).text : null;
    a.delta = p, p !== null && l.push(`Change from before: ${p}.`);
  }
  a.unit = r;
  const u = [];
  if (e.drawn.has(o.series) && u.push({ role: "value-of", id: o.series, label: e.label(o.series) }), e.drawn.has(o.category) && u.push({ role: "value-of", id: o.category, label: e.label(o.category) }), !s.stacked)
    for (const d of s.thresholds)
      !e.drawn.has(d.id) || d.value === i || u.push({ role: d.value < i ? "above" : "below", id: d.id, label: e.label(d.id) });
  return {
    type: "value",
    noun: "Value",
    extra: a,
    where: [`in series ${S(e.label(o.series))} and category ${S(e.label(o.category))}`],
    lead: l,
    told: ["value-of"],
    mark: si(s, n, t),
    relations: u
  };
}
function HE(s, t, e) {
  const n = s.thresholdById(t), o = s.plot;
  if (!(!n || !o))
    return {
      type: "threshold",
      noun: "Threshold",
      ...pi(s, t),
      extra: { value: n.value, unit: s.unit },
      where: Sc(s, e),
      lead: [`At ${Ke(En(n.value), s.unit)}`],
      told: ["inside"],
      relations: e.drawn.has(o.id) ? [{ role: "inside", id: o.id, label: e.label(o.id) }] : []
    };
}
function BE(s, t) {
  return [...s.tiles.map((n) => n.id), ...s.plot ? [s.plot.id] : [], ...s.series.map((n) => n.id), ...s.categories.map((n) => n.id), ...s.thresholds.map((n) => n.id)].filter((n) => t.has(n));
}
function VE(s) {
  const t = s.model;
  return {
    state: (e) => s.state(e),
    order: (e) => BE(t, e),
    label: (e, n) => NE(t, e, n),
    facts: (e, n) => {
      const o = n.state;
      switch (t.typeOf(e)) {
        case "tile":
          return WE(t, e, o);
        case "plot":
          return DE(t, e, n);
        case "series":
          return GE(t, e, n, o);
        case "category":
          return ZE(t, e, n, o);
        case "value":
          return FE(t, e, n, o);
        case "threshold":
          return HE(t, e, n);
        default:
          return;
      }
    }
  };
}
function uo(s) {
  return s > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(s * 100)}%, var(--rv-text))` : null;
}
function gi(s, t) {
  return t ? `${s} rv-m-${t}` : s;
}
function Ag(s, t, e) {
  const n = x(s, "g", {});
  return x(s, "rect", { x: -e.w - 1.5, y: -e.h - 1.5, width: 2 * e.w + 3, height: 2 * e.h + 3, rx: Math.min(e.w, e.h) + 1.5, class: "rv-chart-glyph-halo" }, n), n.appendChild(t), n;
}
function Ig(s, t, e) {
  return new le(s, t, Ve, (n, o) => {
    if (o === "idle") return null;
    const i = js(n, o);
    return { element: e ? Ag(n, i.element, Tt.status(o)) : i.element, dots: i.dots };
  });
}
function bo(s, t, e) {
  return new le(s, t, He, (n, o) => ({ element: e ? Ag(n, Be(n, o), Tt.mark()) : Be(n, o), dots: [] }));
}
class oi {
  constructor(t, e, n, o, i) {
    this.font = o, this.measure = i, this.texts = [0, 1].map(() => x(t, "text", { class: n }, e));
  }
  font;
  measure;
  texts;
  values = [null, null];
  widths = [0, 0];
  draw(t, e, n, o, i, r = null) {
    return vt(t).forEach(([l, c], h) => {
      const u = this.texts[h];
      u && (this.values[h] !== l && (this.values[h] = l, u.textContent = l ?? "", this.widths[h] = l === null ? 0 : this.measure.width(l, this.font)), C(u, "x", typeof e == "number" ? e : e[h] ?? 0), C(u, "y", n + Re(this.font.size)), C(u, "text-anchor", o), C(u, "style", r === null ? null : `fill: ${r}`), I(u, l === null ? 0 : c * i));
    }), Oc(t, (l) => l === null ? 0 : this.measure.width(l, this.font));
  }
}
function Oc(s, t) {
  return s.from === s.to || s.from === null ? t(s.to) : s.to === null ? t(s.from) : Dt(t(s.from), t(s.to), s.p);
}
class Ec {
  constructor(t, e, n, o, i) {
    this.doc = t, this.parent = e, this.cls = n, this.font = o, this.measure = i;
  }
  doc;
  parent;
  cls;
  font;
  measure;
  items = [];
  width(t, e) {
    let n = 0;
    for (const o of t) n = Math.max(n, (this.measure.width(o.text, this.font) + e) * o.opacity);
    return n;
  }
  draw(t, e, n, o) {
    for (; this.items.length < t.length; ) {
      const i = x(this.doc, "g", {}, this.parent), r = x(this.doc, "text", { class: this.cls }, i), a = x(this.doc, "line", { class: "rv-strike" }, i);
      this.items.push({ root: i, text: r, line: a, value: null, width: 0 });
    }
    this.items.forEach((i, r) => {
      const a = t[r];
      if (!a || a.opacity <= 0) {
        I(i.root, 0);
        return;
      }
      i.value !== a.text && (i.value = a.text, i.text.textContent = a.text, i.width = this.measure.width(a.text, this.font)), C(i.text, "x", e), C(i.text, "y", n + Re(this.font.size)), C(i.text, "text-anchor", o);
      const l = o === "start" ? e : e - i.width;
      C(i.line, "x1", l - 1), C(i.line, "x2", l + i.width + 1), C(i.line, "y1", n + 0.5), C(i.line, "y2", n + 0.5), I(i.root, a.opacity);
    });
  }
}
class Qu {
  constructor(t, e, n, o) {
    this.measure = n, this.tone = o, this.root = x(t, "g", {}, e), this.box = x(t, "rect", { class: "rv-chart-pill", height: L.pillHeight, y: -18 / 2, rx: L.pillHeight / 2 }, this.root), this.arrow = x(t, "path", { class: "rv-chart-pill-arrow" }, this.root), this.text = x(t, "text", { class: "rv-chart-pill-text rv-mono", y: Re(B.pill.size) }, this.root);
  }
  measure;
  tone;
  root;
  box;
  arrow;
  text;
  look = null;
  width = 0;
  set(t) {
    if (t === this.look || t && this.look && t.text === this.look.text && t.verdict === this.look.verdict && t.sign === this.look.sign) return;
    if (this.look = t, !t) {
      this.width = 0;
      return;
    }
    this.width = Xr(t, this.measure);
    const e = this.tone ? t.verdict === "improvement" ? " rv-chart-good" : t.verdict === "regression" ? " rv-chart-bad" : "" : "";
    C(this.box, "class", `rv-chart-pill${e}`), C(this.text, "class", `rv-chart-pill-text rv-mono${e}`), C(this.arrow, "class", `rv-chart-pill-arrow${e}`), C(this.box, "width", this.width);
    const n = t.sign === 0 ? 0 : L.arrow + 2, o = L.pillPad + L.arrow / 2 - 1;
    C(this.arrow, "d", t.sign === 0 ? null : t.sign > 0 ? `M${M(o)} 4V-4M${M(o - 3.2)} -0.8L${M(o)} -4L${M(o + 3.2)} -0.8` : `M${M(o)} -4V4M${M(o - 3.2)} 0.8L${M(o)} 4L${M(o + 3.2)} 0.8`), C(this.text, "x", L.pillPad + n), this.text.textContent = t.text;
  }
  place(t, e, n) {
    C(this.root, "transform", ne(t, e)), I(this.root, this.look ? n : 0);
  }
}
class Pg {
  shapes;
  constructor(t, e, n, o) {
    this.shapes = [new Qu(t, e, n, o), new Qu(t, e, n, o)];
  }
  width(t, e) {
    const n = (o) => o ? Xr(o, e) : 0;
    return t.from === t.to ? n(t.to) : Dt(n(t.from), n(t.to), t.p);
  }
  draw(t, e, n, o, i) {
    vt(t).forEach(([r, a], l) => {
      const c = this.shapes[l];
      c && (c.set(r), c.place(o === "start" ? e : e - c.width, n, a * i));
    });
  }
}
class UE {
  constructor(t, e, n, o, i, r, a, l, c) {
    this.id = n, this.rect = o, this.rows = i;
    const h = o.width, u = o.height, d = Ot(0, 0, h, u, L.tileRadius);
    this.root = x(t, "g", { class: "rv-chart-tile", "data-id": n, transform: ne(o.x, o.y) }, e), this.rings = new ye(t, x(t, "g", {}, this.root)), this.fill = x(t, "path", { class: "rv-body", d }, this.root), this.hatch = x(t, "path", { class: "rv-hatch-fill", d, fill: c }, this.root);
    for (let p = 0; p < 2; p++) this.outlines.push({ el: x(t, "path", { class: "rv-outline", d }, this.root), mark: void 0 });
    this.labels = [0, 1].map(() => new Ht(t, this.root, "rv-label", B.tileLabel, l.measure)), this.subs = [0, 1].map(() => new Ht(t, this.root, "rv-sublabel", B.tileSub, l.measure));
    const f = x(t, "g", {}, this.root);
    this.struck = new Ec(t, f, "rv-chart-big rv-chart-struck rv-mono", B.big, l.measure), this.number = new oi(t, f, "rv-chart-big rv-mono", B.big, l.measure), this.unit = r.unit ? x(t, "text", { class: "rv-chart-unit rv-mono" }, f) : null, this.unit && (this.unit.textContent = r.unit ?? ""), this.space = l.measure.width("0 0", B.unit) - l.measure.width("00", B.unit), this.from = a !== null ? x(t, "text", { class: "rv-chart-from" }, this.root) : null, this.from && (this.from.textContent = a), this.fromWidth = a !== null ? l.measure.width(a, B.from) : 0, this.pill = new Pg(t, this.root, l.measure, !0), this.mark = bo(t, this.root, !1), this.status = Ig(t, this.root, !1), this.badge = new rs(t, this.root, l);
  }
  id;
  rect;
  rows;
  root;
  rings;
  fill;
  hatch;
  outlines = [];
  labels;
  subs;
  number;
  struck;
  unit;
  from;
  pill;
  status;
  mark;
  badge;
  fromWidth;
  space;
  shown = 0;
  get bigY() {
    return L.pad + B.tileLabel.line + (this.rows.sub ? B.tileSub.line : 0) + 4;
  }
  textRects() {
    const { x: t, y: e, width: n } = this.rect;
    return [{ x: t + L.pad - 2, y: e + L.pad - 2, width: n - 2 * L.pad + 4, height: this.rect.height - 2 * L.pad + 4 }];
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: e } = this.rect;
    return [this.status.cover((n) => n === "idle" ? null : Tt.status(n), t, e), this.mark.cover(Tt.mark, t, e), this.badge.cover(t, e)].filter((n) => n !== null);
  }
  draw(t, e, n) {
    const o = t ? t.visible * qt(t) : 0;
    if (this.shown = o, I(this.root, o), !t || !e || o <= 0) return;
    const i = this.rect.width, r = this.rect.height, a = kt(t.status, "off"), l = kt(t.mark, "removed");
    I(this.fill, 1 - a), I(this.hatch, kt(t.status, "error")), vt(t.mark).forEach(([p, g], b) => {
      const m = this.outlines[b];
      m && (m.mark !== p && (m.mark = p, C(m.el, "class", gi("rv-outline", p))), I(m.el, g));
    });
    const c = uo(a);
    vt(t.label).forEach(([p, g], b) => {
      const m = this.labels[b];
      m && (m.set(p, { x: L.pad, y: L.pad, anchor: "start", width: 1e5, line: B.tileLabel.line }), m.opacity(g), m.strike(l), m.fill(c));
    }), vt(t.sublabel).forEach(([p, g], b) => {
      const m = this.subs[b];
      m && (m.set(p, { x: L.pad, y: L.pad + B.tileLabel.line, anchor: "start", width: 1e5, line: B.tileSub.line }), m.opacity(g));
    });
    const h = this.bigY + B.big.line / 2, u = this.struck.width(e.struck, L.bigGap);
    this.struck.draw(e.struck, L.pad, h, "start");
    const d = this.number.draw(e.number, L.pad + u, h, "start", 1, c);
    this.unit && (C(this.unit, "x", L.pad + u + d + this.space), C(this.unit, "y", h + Re(B.unit.size)), C(this.unit, "style", c === null ? null : `fill: ${c}`));
    const f = this.bigY + B.big.line + 4 + L.pillHeight / 2;
    this.from && (C(this.from, "x", L.pad), C(this.from, "y", f + Re(B.from.size))), this.pill.draw(e.pill, L.pad + this.fromWidth + L.fromGap, f, "start", 1), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(t.badge, { x: i, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (p) => ({ d: Ot(-p, -p, i + 2 * p, r + 2 * p, L.tileRadius + p) }));
  }
}
class XE {
  constructor(t, e, n, o, i, r) {
    this.id = o, this.rect = i;
    const { x: a, y: l, width: c, height: h } = i, u = L.radius, d = L.titleBar;
    this.back = x(t, "g", { class: "rv-chart-frame", "data-id": o }, e), this.rings = new ye(t, x(t, "g", {}, this.back)), x(t, "path", { class: "rv-chart-fill", d: Ot(a, l, c, h, u) }, this.back), x(t, "path", { class: "rv-chart-titlebar", d: `M${M(a + u)} ${M(l)}H${M(a + c - u)}A${u} ${u} 0 0 1 ${M(a + c)} ${M(l + u)}V${M(l + d)}H${M(a)}V${M(l + u)}A${u} ${u} 0 0 1 ${M(a + u)} ${M(l)}Z` }, this.back), x(t, "line", { class: "rv-chart-rule", x1: a, x2: a + c, y1: l + d, y2: l + d }, this.back), this.front = x(t, "g", { class: "rv-chart-frame-top" }, n), this.outlines = [0, 1].map(() => ({ el: x(t, "path", { class: "rv-outline", d: Ot(a, l, c, h, u) }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Ht(t, this.front, "rv-chart-title", B.title, r.measure)), this.glyph = bo(t, this.front, !1), this.badge = new rs(t, this.front, r);
  }
  id;
  rect;
  back;
  front;
  rings;
  outlines;
  labels;
  glyph;
  badge;
  titleWidth = 0;
  shown = 0;
  titleRect() {
    return { x: this.rect.x + L.titlePadX, y: this.rect.y, width: Math.max(1, this.titleWidth), height: L.titleBar };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(Tt.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const e = t ? t.visible * qt(t) : 0;
    if (this.shown = e, I(this.back, e), I(this.front, e), !t || e <= 0) return;
    const { x: n, y: o, width: i, height: r } = this.rect, a = L.titleBar;
    vt(t.mark).forEach(([c, h], u) => {
      const d = this.outlines[u];
      d && (d.mark !== c && (d.mark = c, C(d.el, "class", gi("rv-outline", c))), I(d.el, h));
    });
    const l = kt(t.mark, "removed");
    vt(t.label).forEach(([c, h], u) => {
      const d = this.labels[u];
      d && (d.set(c, { x: n + L.titlePadX, y: o + (a - B.title.line) / 2, anchor: "start", width: 1e5, line: B.title.line }), d.opacity(h), d.strike(l), d.fill(uo(l)), u === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
    }), this.glyph.draw(t.mark, { x: n + L.titlePadX + this.titleWidth + L.markGap + L.markSize / 2, y: o + a / 2, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: n + i - L.badgeInset, y: o + a / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (c) => ({ d: Ot(n - c, o - c, i + 2 * c, r + 2 * c, L.radius + c) }));
  }
}
function Lg(s, t) {
  return [0, 1].map(() => ({ el: x(s, "line", { class: "rv-chart-bar-mark" }, t), mark: void 0 }));
}
function xl(s, t, e, n, o, i) {
  vt(t).forEach(([r, a], l) => {
    const c = s[l];
    c && (c.mark !== r && (c.mark = r, C(c.el, "class", gi("rv-chart-bar-mark", r))), C(c.el, "x1", e), C(c.el, "x2", o), C(c.el, "y1", n), C(c.el, "y2", i), I(c.el, r === null ? 0 : a));
  });
}
class YE {
  constructor(t, e, n, o, i, r, a) {
    this.id = n, this.box = o, this.root = x(t, "g", { class: "rv-chart-legend-entry", "data-id": n }, e), this.rings = new ye(t, x(t, "g", {}, this.root));
    const l = o.y;
    if (r) {
      x(t, "line", { class: `rv-chart-segment rv-chart-stroke-${i}`, x1: o.swatchX, x2: o.swatchX + L.swatch, y1: l, y2: l }, this.root);
      const c = Tc(i, o.swatchX + L.swatch / 2, l, L.pointSize);
      x(t, "path", { class: `rv-chart-look-${i}`, d: c }, this.root), x(t, "path", { class: "rv-chart-outline", d: c }, this.root);
    } else
      x(t, "rect", { class: `rv-chart-look-${i}`, x: o.swatchX, y: l - 5, width: L.swatch, height: 10, rx: 1.5 }, this.root), x(t, "rect", { class: "rv-chart-outline", x: o.swatchX, y: l - 5, width: L.swatch, height: 10, rx: 1.5 }, this.root);
    this.labels = [0, 1].map(() => new Ht(t, this.root, "rv-chart-legend", B.legend, a.measure)), this.bars = Lg(t, this.root), this.glyph = bo(t, this.root, !0);
  }
  id;
  box;
  root;
  rings;
  labels;
  bars;
  glyph;
  labelWidth = 0;
  shown = 0;
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(Tt.mark)].filter((t) => t !== null);
  }
  draw(t) {
    const e = t ? t.visible * qt(t) : 0;
    if (this.shown = e, I(this.root, e), !t || e <= 0) return;
    const n = this.box, o = kt(t.mark, "removed");
    vt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: n.labelX, y: n.y - B.legend.line / 2, anchor: "start", width: 1e5, line: B.legend.line }), h.opacity(l), h.strike(o), h.fill(uo(o)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    });
    const i = n.cell.y + 1;
    xl(this.bars, t.mark, n.cell.x + 4, i, n.labelX + this.labelWidth + 2, i), n.markX !== null && this.glyph.draw(t.mark, { x: n.markX, y: n.y, scale: 0.8 }, 0);
    const r = n.cell;
    this.rings.draw(t.pulses, (a) => ({ d: Ot(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
function Tc(s, t, e, n) {
  const o = n / 2;
  if (s === "dark") return `M${M(t - o)} ${M(e - o)}H${M(t + o)}V${M(e + o)}H${M(t - o)}Z`;
  if (s === "accent") {
    const i = o * 1.3;
    return `M${M(t)} ${M(e - i)}L${M(t + i)} ${M(e)}L${M(t)} ${M(e + i)}L${M(t - i)} ${M(e)}Z`;
  }
  return `M${M(t - o)} ${M(e)}A${M(o)} ${M(o)} 0 1 0 ${M(t + o)} ${M(e)}A${M(o)} ${M(o)} 0 1 0 ${M(t - o)} ${M(e)}Z`;
}
class qE {
  constructor(t, e, n, o, i, r) {
    this.id = n, this.box = o, this.horizontal = i, this.root = x(t, "g", { class: "rv-chart-category-entry", "data-id": n }, e), this.rings = new ye(t, x(t, "g", {}, this.root)), this.labels = [0, 1].map(() => new Ht(t, this.root, "rv-chart-category", B.category, r.measure)), this.bars = Lg(t, this.root), this.glyph = bo(t, this.root, !0);
  }
  id;
  box;
  horizontal;
  root;
  rings;
  labels;
  bars;
  glyph;
  labelWidth = 0;
  shown = 0;
  labelRect() {
    const t = this.box.cell, e = Math.max(1, this.labelWidth);
    return this.horizontal ? { x: t.x + t.width - 4 - e, y: this.box.centre - B.category.line / 2, width: e, height: B.category.line } : { x: this.box.centre - e / 2, y: t.y + 4, width: e, height: B.category.line };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(Tt.mark)].filter((t) => t !== null);
  }
  draw(t) {
    const e = t ? t.visible * qt(t) : 0;
    if (this.shown = e, I(this.root, e), !t || e <= 0) return;
    const n = this.box.cell, o = kt(t.mark, "removed");
    vt(t.label).forEach(([r, a], l) => {
      const c = this.labels[l];
      c && (this.horizontal ? c.set(r, { x: n.x + n.width - 4, y: this.box.centre - B.category.line / 2, anchor: "end", width: 1e5, line: B.category.line }) : c.set(r, { x: this.box.centre, y: n.y + 4, anchor: "middle", width: 1e5, line: B.category.line }), c.opacity(a), c.strike(o), c.fill(uo(o)), l === 1 && (this.labelWidth = Math.max(0, ...c.lineWidths())));
    });
    const i = this.labelRect();
    if (this.horizontal) {
      const r = n.x + 1.5;
      xl(this.bars, t.mark, r, this.box.band.y + 4, r, this.box.band.y + this.box.band.height - 4), this.glyph.draw(t.mark, { x: n.x + L.glyph / 2 + 1, y: this.box.centre, scale: 0.8 }, 0);
    } else {
      const r = n.y + n.height - 2;
      xl(this.bars, t.mark, i.x - 4, r, i.x + i.width + 4, r), this.glyph.draw(t.mark, { x: i.x - 10, y: r, scale: 0.8 }, 0);
    }
    this.rings.draw(t.pulses, (r) => ({ d: Ot(n.x + 2 - r, n.y + 1 - r, n.width - 4 + 2 * r, n.height - 2 + 2 * r, 4 + r) }));
  }
}
class KE {
  constructor(t, e, n, o, i, r, a, l) {
    this.id = o, this.box = i, this.ends = r, this.marked = a, this.root = x(t, "g", { class: "rv-chart-threshold-entry", "data-id": o }, e), this.rings = new ye(t, x(t, "g", {}, this.root)), this.lines = [0, 1].map(() => ({ el: x(t, "line", { class: "rv-chart-threshold", ...r }, this.root), mark: void 0 })), this.labelRoot = x(t, "g", { "data-id": o }, n), this.labels = [0, 1].map(() => new Ht(t, this.labelRoot, "rv-chart-threshold-label", B.threshold, l.measure)), this.glyph = bo(t, this.labelRoot, !0);
  }
  id;
  box;
  ends;
  marked;
  root;
  rings;
  lines;
  labels;
  glyph;
  labelRoot;
  labelWidth = 0;
  shown = 0;
  textX() {
    const { label: t } = this.box, e = this.marked ? L.glyph : 0;
    return t.anchor === "start" ? t.x + e : t.x;
  }
  labelRect() {
    const t = Math.max(1, this.labelWidth);
    return { x: this.box.label.anchor === "start" ? this.textX() : this.textX() - t, y: this.box.label.y - B.threshold.line / 2, width: t, height: B.threshold.line };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.glyph.cover(Tt.mark)].filter((t) => t !== null);
  }
  draw(t) {
    const e = t ? t.visible * qt(t) : 0;
    if (this.shown = e, I(this.root, e), I(this.labelRoot, e), !t || e <= 0) return;
    vt(t.mark).forEach(([h, u], d) => {
      const f = this.lines[d];
      f && (f.mark !== h && (f.mark = h, C(f.el, "class", gi("rv-chart-threshold", h))), I(f.el, u));
    });
    const n = kt(t.mark, "removed"), { label: o } = this.box;
    vt(t.label).forEach(([h, u], d) => {
      const f = this.labels[d];
      f && (f.set(h, { x: this.textX(), y: o.y - B.threshold.line / 2, anchor: o.anchor, width: 1e5, line: B.threshold.line }), f.opacity(u), f.strike(n), d === 1 && (this.labelWidth = Math.max(0, ...f.lineWidths())));
    });
    const i = this.labelRect();
    this.glyph.draw(t.mark, { x: (o.anchor === "start", i.x - L.glyph / 2), y: o.y, scale: 0.8 }, 0);
    const { x1: r, y1: a, x2: l, y2: c } = this.ends;
    this.rings.draw(t.pulses, (h) => ({ d: Ot(Math.min(r, l) - h, Math.min(a, c) - h, Math.abs(l - r) + 2 * h, Math.abs(c - a) + 2 * h, h) }));
  }
}
function Bo(s, t, e) {
  const n = us(s.plot, s.axis, t.start), o = us(s.plot, s.axis, t.end);
  if (e === "point") {
    const i = L.pointSize / 2 + 1;
    return { x: s.centre - i, y: o - i, width: 2 * i, height: 2 * i };
  }
  return s.plot.horizontal ? { x: Math.min(n, o), y: s.centre - s.thick / 2, width: Math.abs(o - n), height: s.thick } : { x: s.centre - s.thick / 2, y: Math.min(n, o), width: s.thick, height: Math.abs(o - n) };
}
function zs(s, t) {
  return { x: s.centre, y: us(s.plot, s.axis, t) };
}
function td(s, t, e, n) {
  const o = x(s, "path", { class: `rv-chart-look-${e}` }, t), i = n === null ? null : x(s, "path", { fill: n }, t), r = [0, 1].map(() => x(s, "path", { class: "rv-chart-halo" }, t)), a = [0, 1].map(() => ({ el: x(s, "path", { class: "rv-chart-outline" }, t), mark: void 0 }));
  return { fill: o, hatch: i, halos: r, outlines: a };
}
function ed(s, t, e, n, o) {
  C(s.fill, "d", t), I(s.fill, t === null ? 0 : e), s.hatch && (C(s.hatch, "d", t), I(s.hatch, t === null ? 0 : e * o)), vt(n).forEach(([i, r], a) => {
    const l = s.outlines[a], c = s.halos[a];
    !l || !c || (l.mark !== i && (l.mark = i, C(l.el, "class", gi("rv-chart-outline", i))), C(l.el, "d", t), C(c, "d", i === null ? null : t), I(l.el, t === null ? 0 : r * e), I(c, t === null || i === null ? 0 : r * e));
  });
}
function jg(s, t) {
  return Math.abs(s) > Math.abs(t) && Math.sign(s) * Math.sign(t) >= 0;
}
function _c(s, t) {
  let e = s;
  for (const n of t) {
    if (!jg(n.at, s)) continue;
    const o = s + (n.at - s) * (n.leaving ? n.opacity : 1);
    Math.abs(o) > Math.abs(e) && (e = o);
  }
  return e;
}
class Ng {
  fill;
  halo;
  line;
  point;
  segments;
  constructor(t, e, n) {
    this.fill = x(t, "path", { class: "rv-chart-ghost-fill" }, e), this.segments = [0, 1].map(() => x(t, "line", { class: "rv-chart-ghost-segment" }, e)), this.point = x(t, "path", { class: "rv-chart-ghost-point" }, e), this.halo = x(t, "line", { class: "rv-chart-ghost-halo" }, n), this.line = x(t, "line", { class: "rv-chart-ghost" }, n);
  }
  hide() {
    for (const t of [this.fill, this.halo, this.line, this.point, ...this.segments]) I(t, 0);
  }
  bar(t, e, n) {
    const o = us(t.plot, t.axis, e.at), i = t.thick / 2 + 3, r = t.plot.horizontal ? { x1: o, x2: o, y1: t.centre - i, y2: t.centre + i } : { x1: t.centre - i, x2: t.centre + i, y1: o, y2: o };
    for (const c of [this.halo, this.line])
      C(c, "x1", r.x1), C(c, "x2", r.x2), C(c, "y1", r.y1), C(c, "y2", r.y2), I(c, e.opacity);
    const a = n ?? 0, l = jg(e.at, a);
    l && C(this.fill, "d", Wg(Bo(t, { start: a, end: e.at }, "bar"))), I(this.fill, l ? e.opacity : 0), I(this.point, 0);
    for (const c of this.segments) I(c, 0);
  }
  pointGhost(t, e, n, o) {
    const i = zs(t, e.at);
    C(this.point, "d", Tc(n, i.x, i.y, L.pointSize)), I(this.point, e.opacity), this.segments.forEach((r, a) => {
      const l = e.neighbours[a], c = l ? o(l.category) : void 0;
      if (!l || !c) {
        I(r, 0);
        return;
      }
      const h = zs(c, l.at);
      C(r, "x1", i.x), C(r, "y1", i.y), C(r, "x2", h.x), C(r, "y2", h.y), I(r, e.opacity);
    });
    for (const r of [this.fill, this.halo, this.line]) I(r, 0);
  }
}
function Wg(s) {
  return `M${M(s.x)} ${M(s.y)}H${M(s.x + s.width)}V${M(s.y + s.height)}H${M(s.x)}Z`;
}
class JE {
  constructor(t, e, n, o, i, r, a, l, c, h) {
    this.doc = t, this.id = n, this.mode = o, this.place = i, this.look = r, this.places = a, this.env = c, this.root = x(t, "g", { class: "rv-chart-value-entry", "data-id": n }, e.body), this.rings = new ye(t, x(t, "g", {}, this.root)), this.under = x(t, "g", {}, e.under), this.over = x(t, "g", {}, e.over), this.then = td(t, this.root, r, o === "point" ? null : h), this.main = td(t, this.root, r, o === "point" ? null : h), this.glyphs = x(t, "g", {}, e.labels), this.mark = bo(t, this.glyphs, !0), this.status = Ig(t, this.glyphs, !0), this.label = x(t, "g", {}, e.labels), this.struck = new Ec(t, this.label, "rv-chart-value rv-chart-struck rv-mono", B.value, c.measure), this.text = new oi(t, this.label, "rv-chart-value rv-mono", B.value, c.measure), this.thenText = new oi(t, this.label, "rv-chart-value rv-mono", B.value, c.measure), this.pill = l ? new Pg(t, this.label, c.measure, !1) : null;
  }
  doc;
  id;
  mode;
  place;
  look;
  places;
  env;
  root;
  rings;
  ghosts = [];
  main;
  then;
  status;
  mark;
  label;
  struck;
  text;
  thenText;
  pill;
  shown = 0;
  rowRect = null;
  under;
  over;
  glyphs;
  ghost(t) {
    for (; this.ghosts.length <= t; ) this.ghosts.push(new Ng(this.doc, this.under, this.over));
    return this.ghosts[t];
  }
  covers() {
    return this.shown <= 0 ? [] : [this.status.cover((t) => t === "idle" ? null : Tt.status(t)), this.mark.cover(Tt.mark)].filter((t) => t !== null);
  }
  pathOf(t) {
    if (t === null) return null;
    if (this.mode === "point") {
      const n = zs(this.place, t.end);
      return Tc(this.look, n.x, n.y, L.pointSize);
    }
    const e = Bo(this.place, t, "bar");
    return e.width <= 0.01 && e.height <= 0.01 ? null : Wg(e);
  }
  draw(t) {
    const e = t.object, n = t.frame, o = e ? qt({ dim: e.dim }) : 1, i = n !== void 0 && (n.now !== null || n.then !== null || n.ghosts.length > 0 || n.struck.length > 0);
    this.shown = e && n && n.now !== null ? o : 0;
    for (const c of [this.root, this.under, this.over, this.label, this.glyphs]) I(c, i ? o : 0);
    if (!e || !n || !i) {
      this.rowRect = null;
      return;
    }
    const r = kt(e.status, "error");
    ed(this.main, this.pathOf(n.now), n.nowOpacity, n.mark, r), ed(this.then, this.pathOf(n.then), n.thenOpacity, n.mark, r), n.ghosts.forEach((c, h) => {
      this.mode === "point" ? this.ghost(h).pointGhost(this.place, c, this.look, t.neighbour) : this.ghost(h).bar(this.place, c, n.now?.end ?? null);
    });
    for (let c = n.ghosts.length; c < this.ghosts.length; c++) this.ghost(c).hide();
    const a = n.now ?? n.then;
    if (I(this.glyphs, a ? o * (this.mode === "point" ? n.now ? n.nowOpacity : n.thenOpacity : e.visible) : 0), !a) {
      I(this.label, 0), this.rowRect = null;
      return;
    }
    this.mode === "segment" ? this.drawSegmentGlyphs(n, e, t.busyPhase) : this.mode === "point" ? this.drawPointRow(n, e, t.busyPhase) : this.drawBarRow(n, e, t);
    const l = n.now;
    if (l) {
      const c = Bo(this.place, l, this.mode === "point" ? "point" : "bar");
      this.rings.draw(e.pulses, (h) => ({ d: Ot(c.x - h, c.y - h, c.width + 2 * h, c.height + 2 * h, (this.mode === "point" ? c.width / 2 : 2) + h) }));
    } else this.rings.draw([], () => ({ d: "" }));
  }
  drawSegmentGlyphs(t, e, n) {
    I(this.label, 0), this.rowRect = null;
    const o = t.now;
    if (!o) return;
    const i = Bo(this.place, o, "bar"), r = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0), a = i.x + i.width / 2, l = i.y + i.height / 2, c = this.place.plot.horizontal;
    let h = -((r - 1) * L.glyph) / 2;
    const u = () => {
      const d = h;
      return h += L.glyph, c ? { x: a + d, y: l } : { x: a + d, y: l };
    };
    this.places.status && this.status.draw(e.status, { ...u(), scale: 1 }, n), this.places.mark && this.mark.draw(t.mark, { ...u(), scale: 1 }, 0);
  }
  drawPointRow(t, e, n) {
    const o = t.now ?? t.then;
    if (!o) return;
    const i = zs(this.place, o.end);
    let r = i.y - L.pointSize / 2 - 3;
    const a = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0);
    if (a > 0) {
      const p = r - L.glyph / 2;
      let g = i.x - (a - 1) * L.glyph / 2;
      this.places.status && (this.status.draw(e.status, { x: g, y: p, scale: 1 }, n), g += L.glyph), this.places.mark && this.mark.draw(t.mark, { x: g, y: p, scale: 1 }, 0), r -= L.glyph;
    }
    const l = r - B.value.line / 2, c = kt(e.status, "off"), h = this.struck.width(t.struck, L.gap), u = this.measureTween(t.text), d = h + u, f = i.x - d / 2;
    this.struck.draw(t.struck, f, l, "start"), this.text.draw(t.text, f + h, l, "start", t.textOpacity, uo(c)), this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.rowRect = { x: f, y: l - B.value.line / 2, width: d, height: B.value.line };
  }
  measureTween(t) {
    return Oc(t, (e) => e === null ? 0 : this.env.measure.width(e, B.value));
  }
  rowOf(t, e, n, o) {
    const i = this.place.plot.horizontal, r = us(this.place.plot, this.place.axis, t.end), a = t.end < t.start, l = this.places.status ? L.glyph : 0, c = l + (this.places.mark ? L.glyph : 0), h = this.struck.width(n, L.gap), u = this.measureTween(e), d = o && this.pill ? this.pill.width(o.look, this.env.measure) : 0, f = c + h + u + (d > 0 ? L.gap + d : 0), p = i ? this.place.centre : r + (a ? 1 : -1) * (4 + L.rowHeight / 2), g = Math.max(B.value.line, c > 0 ? L.glyph : 0, d > 0 ? L.pillHeight : 0);
    if (i && a) {
      const y = r - L.gap, $ = y - c - u;
      return { statusX: y - L.glyph / 2, markX: y - l - L.glyph / 2, struckX: $ - h, textX: $, pillX: $ - h - (d > 0 ? L.gap + d : 0), y: p, rect: { x: y - f, y: p - g / 2, width: f, height: g } };
    }
    const b = i ? r + L.gap : this.place.centre - f / 2, m = b + c + h;
    return { statusX: b + L.glyph / 2, markX: b + l + L.glyph / 2, struckX: b + c, textX: m, pillX: m + u + L.gap, y: p, rect: { x: b, y: p - g / 2, width: f, height: g } };
  }
  held(t, e) {
    return this.mode === "bar" ? { ...t, end: _c(t.end, e.ghosts) } : t;
  }
  labelRect(t, e) {
    const n = t.now;
    if (!n || this.mode === "segment") return null;
    if (this.mode === "point") {
      const o = zs(this.place, n.end), i = (this.places.status ? 1 : 0) + (this.places.mark ? 1 : 0), r = (i > 0 ? L.glyph : 0) + (t.textOpacity > 0 ? B.value.line : 0);
      if (r <= 0) return null;
      const a = Math.max(i * L.glyph, t.textOpacity > 0 ? this.struck.width(t.struck, L.gap) + this.measureTween(t.text) : 0);
      return { x: o.x - a / 2, y: o.y - L.pointSize / 2 - 3 - r, width: a, height: r };
    }
    return this.rowOf(this.held(n, t), t.text, t.struck, e).rect;
  }
  drawBarRow(t, e, n) {
    const o = uo(kt(e.status, "off")), i = t.now ? this.held(t.now, t) : null;
    if (i) {
      const a = this.rowOf(i, t.text, t.struck, n.pill);
      this.places.status && this.status.draw(e.status, { x: a.statusX, y: a.y, scale: 1 }, n.busyPhase), this.places.mark && this.mark.draw(t.mark, { x: a.markX, y: a.y, scale: 1 }, 0), this.struck.draw(t.struck, a.struckX, a.y, "start");
      const l = (h) => this.rowOf(i, { from: h, to: h, p: 1 }, t.struck, n.pill).textX, c = this.place.plot.horizontal ? [a.textX, a.textX] : [l(t.text.from), l(t.text.to)];
      this.text.draw(t.text, c, a.y, "start", t.then ? t.nowOpacity : t.textOpacity, o), this.pill && n.pill && this.pill.draw(n.pill.look, a.pillX, a.y, "start", n.pill.opacity), this.rowRect = a.rect;
    } else
      this.struck.draw([], 0, 0, "start"), this.text.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.pill && this.pill.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.rowRect = null;
    const r = t.then;
    if (r) {
      const a = { from: t.text.from, to: t.text.from, p: 1 }, l = this.rowOf(r, a, [], null);
      this.thenText.draw(a, l.textX, l.y, "start", t.thenOpacity, o);
    } else this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
  }
}
class QE {
  constructor(t, e, n, o, i) {
    this.doc = t, this.category = n, this.place = o, this.env = i, this.root = x(t, "g", { class: "rv-chart-sum" }, e.labels), this.under = x(t, "g", {}, e.under), this.over = x(t, "g", {}, e.over), this.struck = new Ec(t, this.root, "rv-chart-value rv-chart-struck rv-mono", B.value, i.measure), this.text = new oi(t, this.root, "rv-chart-value rv-mono", B.value, i.measure), this.thenText = new oi(t, this.root, "rv-chart-value rv-mono", B.value, i.measure);
  }
  doc;
  category;
  place;
  env;
  root;
  struck;
  text;
  thenText;
  ghosts = [];
  under;
  over;
  rowRect = null;
  width(t) {
    return Oc(t, (e) => e === null ? 0 : this.env.measure.width(e, B.value));
  }
  spot(t, e) {
    const n = us(this.place.plot, this.place.axis, t);
    return this.place.plot.horizontal ? { x: n + L.gap, y: this.place.centre } : { x: this.place.centre - e / 2, y: n - 4 - L.rowHeight / 2 };
  }
  draw(t) {
    const e = t ? qt({ dim: t.dim }) : 1;
    for (const o of [this.root, this.under, this.over]) I(o, t ? e : 0);
    if (!t) return;
    t.ghosts.forEach((o, i) => {
      for (; this.ghosts.length <= i; ) this.ghosts.push(new Ng(this.doc, this.under, this.over));
      this.ghosts[i].bar(this.place, o, t.end);
    });
    for (let o = t.ghosts.length; o < this.ghosts.length; o++) this.ghosts[o].hide();
    if (t.end === null)
      this.struck.draw([], 0, 0, "start"), this.text.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0), this.rowRect = null;
    else {
      const o = this.struck.width(t.struck, L.gap), i = this.width(t.text), r = _c(t.end, t.ghosts), a = this.spot(r, o + i), l = (c) => this.spot(r, o + this.width({ from: c, to: c, p: 1 })).x + o;
      this.struck.draw(t.struck, a.x, a.y, "start"), this.text.draw(t.text, [l(t.text.from), l(t.text.to)], a.y, "start", t.opacity), this.rowRect = { x: a.x, y: a.y - B.value.line / 2, width: o + i, height: B.value.line };
    }
    const n = t.then;
    if (n) {
      const o = { from: n.text, to: n.text, p: 1 }, i = this.spot(n.end, this.width(o));
      this.thenText.draw(o, i.x, i.y, "start", n.opacity);
    } else this.thenText.draw({ from: null, to: null, p: 1 }, 0, 0, "start", 0);
  }
}
class tT {
  constructor(t, e, n, o, i) {
    this.series = n, this.look = o, this.categories = i, this.root = x(t, "g", { class: "rv-chart-series-line" }, e);
    const r = Math.max(0, i.length - 1);
    this.then = Array.from({ length: r }, () => x(t, "line", { class: `rv-chart-segment rv-chart-stroke-${o}` }, this.root)), this.now = Array.from({ length: r }, () => x(t, "line", { class: `rv-chart-segment rv-chart-stroke-${o}` }, this.root));
  }
  series;
  look;
  categories;
  root;
  now;
  then;
  draw(t, e, n) {
    const o = (i, r, a, l) => {
      C(i, "x1", r.x), C(i, "y1", r.y), C(i, "x2", a.x), C(i, "y2", a.y), I(i, l);
    };
    for (let i = 0; i < this.now.length; i++) {
      const r = t[i], a = t[i + 1], l = e[i], c = e[i + 1], h = this.now[i], u = this.then[i], d = qt({ dim: Math.max(n[i] ?? 0, n[i + 1] ?? 0) });
      if (!r || !a || !l || !c) {
        I(h, 0), I(u, 0);
        continue;
      }
      if (r.now && a.now ? o(h, zs(l, r.now.end), zs(c, a.now.end), Math.min(r.nowOpacity, a.nowOpacity) * d) : I(h, 0), r.then || a.then) {
        const f = r.then ?? r.now, p = a.then ?? a.now;
        f && p ? o(u, zs(l, f.end), zs(c, p.end), Math.min(r.then ? r.thenOpacity : r.nowOpacity, a.then ? a.thenOpacity : a.nowOpacity) * d) : I(u, 0);
      } else I(u, 0);
    }
  }
}
const eT = 8, Ni = $t.textAnchorRoom;
class sT {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document, o = t.model;
    this.model = o, this.titled = o.scene.steps.some((O) => O.title !== void 0), this.layout = Tg(o, t.states, t.axis, e.measure, e.aspect), this.element = x(n, "g", { class: "rv-scene rv-chart-scene" });
    const i = x(n, "defs", {}, this.element), r = `${e.idPrefix}-chart-hatch`;
    this.pattern = x(n, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, i), x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-chart-hatch-line" }, this.pattern);
    const a = `${e.idPrefix}-chart-tile-hatch`, l = x(n, "pattern", { id: a, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, i);
    x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, l), this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world);
    const c = () => x(n, "g", {}, this.content), h = c(), u = c(), d = c(), f = c(), p = c(), g = c(), b = c(), m = c(), y = c(), $ = c(), v = c(), w = c();
    for (const O of o.tiles) {
      const R = this.layout.tiles.get(O.id);
      if (!R) continue;
      const T = O.before !== void 0 ? `from ${Ke(Xt(O.before), O.unit)}` : null;
      this.tiles.set(O.id, new UE(n, v, O.id, R.rect, this.layout.tileRows, O, T, e, `url(#${a})`));
    }
    const k = this.layout.plot, E = this.layout.axis;
    if (o.plot && k && E) {
      this.frameView = new XE(n, h, w, o.plot.id, k.frame, e), this.axisGroup = x(n, "g", { class: "rv-chart-axes" }, u), this.drawAxis(n, this.axisGroup, k, E);
      for (const R of o.series) {
        const T = k.legend.get(R.id);
        T && this.legend.set(R.id, new YE(n, y, R.id, T, o.looks.get(R.id) ?? "dark", o.kind === "line", e));
      }
      for (const R of o.categories) {
        const T = k.categories.get(R.id);
        T && this.categories.set(R.id, new qE(n, $, R.id, T, k.horizontal, e));
      }
      for (const R of o.thresholds) {
        const T = k.thresholds.get(R.id);
        if (!T) continue;
        const z = k.horizontal ? { x1: T.pos, x2: T.pos, y1: k.area.y, y2: k.area.y + k.area.height } : { x1: k.area.x, x2: k.area.x + k.area.width, y1: T.pos, y2: T.pos };
        this.thresholds.set(R.id, new KE(n, g, m, R.id, T, z, this.markedEver(R.id), e));
      }
      const O = o.stacked ? "segment" : o.kind === "line" ? "point" : "bar";
      for (const R of o.values) {
        const T = { plot: k, axis: E, centre: iE(o, k, R.series, R.category), thick: k.thick };
        this.placements.set(R.id, T);
        const z = o.delta?.after === R.series;
        this.values.set(R.id, new JE(n, { under: d, body: p, over: b, labels: m }, R.id, O, T, o.looks.get(R.series) ?? "dark", this.layout.places.get(R.id) ?? { status: !1, mark: !1 }, z, e, `url(#${r})`));
      }
      if (o.stacked)
        for (const R of o.categories) {
          const T = k.categories.get(R.id)?.centre ?? 0;
          this.sums.set(R.id, new QE(n, { under: d, over: b, labels: m }, R.id, { plot: k, axis: E, centre: T, thick: k.thick }, e));
        }
      if (o.kind === "line")
        for (const R of o.series) this.lines.push(new tT(n, f, R.id, o.looks.get(R.id) ?? "dark", o.categories.map((T) => T.id)));
    }
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  pattern;
  tiles = /* @__PURE__ */ new Map();
  frameView = null;
  axisGroup = null;
  legend = /* @__PURE__ */ new Map();
  categories = /* @__PURE__ */ new Map();
  thresholds = /* @__PURE__ */ new Map();
  values = /* @__PURE__ */ new Map();
  sums = /* @__PURE__ */ new Map();
  lines = [];
  placements = /* @__PURE__ */ new Map();
  settledCache = /* @__PURE__ */ new Map();
  obstacleCache = /* @__PURE__ */ new Map();
  tickRects = [];
  titled;
  zoom = NaN;
  markedEver(t) {
    return this.model.index.get(t)?.change !== null || this.model.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
  }
  drawAxis(t, e, n, o) {
    const i = this.model.unit, r = n.area, a = o.ticks.length - 1, l = us(n, o, 0);
    if (n.horizontal) {
      const c = r.y + r.height;
      x(t, "line", { class: "rv-chart-axis", x1: n.axisFrom, x2: n.axisTo, y1: c, y2: c }, e), o.ticks.forEach((h, u) => {
        const d = us(n, o, h.value);
        x(t, "line", { class: "rv-chart-axis", x1: d, x2: d, y1: c, y2: c + 4 }, e);
        const f = x(t, "text", { class: "rv-chart-tick rv-mono", x: d, y: c + 4 + B.tick.line / 2 + Re(B.tick.size), "text-anchor": u === a && i ? "start" : "middle" }, e), p = this.env.measure.width(h.text, B.tick), g = d - p / 2;
        u === a && i && C(f, "x", g), f.textContent = u === a ? Ke(h.text, i) : h.text, this.tickRects.push({ x: g - 2, y: c + 4, width: this.env.measure.width(f.textContent, B.tick) + 4, height: B.tick.line });
      }), x(t, "line", { class: "rv-chart-baseline", x1: l, x2: l, y1: r.y, y2: c }, e);
    } else {
      const c = r.x;
      x(t, "line", { class: "rv-chart-axis", x1: c, x2: c, y1: n.axisFrom, y2: n.axisTo }, e), o.ticks.forEach((h, u) => {
        const d = us(n, o, h.value);
        x(t, "line", { class: "rv-chart-axis", x1: c - 4, x2: c, y1: d, y2: d }, e);
        const f = x(t, "text", { class: "rv-chart-tick rv-mono", x: c - 7, y: d + Re(B.tick.size), "text-anchor": "end" }, e);
        f.textContent = u === a ? Ke(h.text, i) : h.text;
        const p = this.env.measure.width(f.textContent, B.tick);
        this.tickRects.push({ x: c - 9 - p, y: d - B.tick.line / 2, width: p + 4, height: B.tick.line });
      }), x(t, "line", { class: "rv-chart-baseline", x1: c, x2: r.x + r.width, y1: l, y2: l }, e);
    }
  }
  fits(t) {
    return String(Eg(t)) === this.layout.key;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  settled(t) {
    const e = Math.min(this.engine.stepCount - 1, Math.max(-1, t));
    let n = this.settledCache.get(e);
    return n || (n = vl(this.model, this.engine.machine, e, 0, "full", e >= 0), this.settledCache.set(e, n)), n;
  }
  pillOf(t, e) {
    const n = this.model.valueOf.get(e);
    if (!n || this.model.delta?.after !== n.series) return null;
    const o = t.pills.get(n.category);
    return o ? { look: o.look, opacity: o.opacity } : null;
  }
  valueRect(t, e) {
    const n = this.values.get(t), o = e.values.get(t);
    if (!(!n || !o?.now))
      return Bo(n.place, o.now, n.mode === "point" ? "point" : "bar");
  }
  valueRegion(t, e) {
    const n = this.valueRect(t, e), o = this.values.get(t), i = e.values.get(t);
    if (!n || !o || !i) return;
    const r = o.labelRect(i, this.pillOf(e, t)), a = o.mode === "segment" ? this.sumRect(this.model.valueOf.get(t)?.category ?? "", e) : null;
    return ie([n, ...r ? [r] : [], ...a ? [a] : []]);
  }
  sumRect(t, e) {
    const n = e.sums.get(t), o = this.layout.plot, i = this.layout.axis;
    if (!n || n.end === null || !o || !i) return null;
    const r = n.text.to ?? "", a = n.struck.map((u) => this.env.measure.width(u.text, B.value) + L.gap), l = this.env.measure.width(r, B.value) + Math.max(0, ...a), c = o.categories.get(t)?.centre ?? 0, h = us(o, i, _c(n.end, n.ghosts));
    return o.horizontal ? { x: h + L.gap, y: c - B.value.line / 2, width: l, height: B.value.line } : { x: c - l / 2, y: h - 4 - L.rowHeight / 2 - B.value.line / 2, width: l, height: B.value.line };
  }
  withAxis(t) {
    const e = this.layout.plot;
    if (!t || !e || this.tickRects.length === 0) return t;
    const n = e.area;
    return t.x < n.x + n.width && t.x + t.width > n.x && t.y < n.y + n.height && t.y + t.height > n.y ? ie([t, ...this.tickRects]) : t;
  }
  titleRects(t) {
    const e = this.layout.plot, n = this.model;
    if (!e || !n.plot) return [];
    const o = e.frame, i = this.env.measure.width(t.objects.get(n.plot.id)?.label ?? "", B.title), r = [{ x: o.x + L.titlePadX - 2, y: o.y + 6, width: i + 4 + L.markSize, height: L.titleBar - 12 }], a = t.objects.get(n.plot.id)?.badge ?? null;
    return a !== null && r.push({ x: o.x + o.width - L.badgeInset + 8 - Kt(a, this.env.measure), y: o.y + L.titleBar / 2 - 10, width: Kt(a, this.env.measure), height: 20 }), r;
  }
  headRects(t) {
    const e = [];
    for (const [o, i] of this.layout.tiles) {
      if (!t.drawn.has(o)) continue;
      e.push(i.rect);
      const r = t.objects.get(o)?.badge ?? null;
      r !== null && e.push({ x: i.rect.x + i.rect.width + 8 - Kt(r, this.env.measure), y: i.rect.y - 10, width: Kt(r, this.env.measure), height: 20 });
    }
    const n = this.layout.plot;
    if (n && this.model.plot && t.drawn.has(this.model.plot.id)) {
      e.push(...this.titleRects(t));
      for (const [o, i] of n.legend) t.drawn.has(o) && e.push(i.cell);
    }
    return e;
  }
  lift(t, e) {
    if (!this.titled) return t;
    const n = this.headRects(e).filter((o) => o.y < t.y);
    return n.length === 0 ? t : ie([t, ...n]);
  }
  regionOf(t, e, n) {
    const o = this.model.typeOf(t), i = this.layout.plot;
    switch (o) {
      case "tile":
        return this.layout.tiles.get(t)?.rect;
      case "plot":
        return i?.frame;
      case "series": {
        const r = i?.legend.get(t)?.cell, a = this.model.valuesOfSeries(t).filter((l) => n.drawn.has(l.id)).flatMap((l) => {
          const c = this.valueRegion(l.id, e);
          return c ? [c] : [];
        });
        return r ? ie([r, ...a]) : void 0;
      }
      case "category": {
        const r = i?.categories.get(t);
        if (!r) return;
        const a = this.model.valuesOfCategory(t).filter((c) => n.drawn.has(c.id)).flatMap((c) => {
          const h = this.valueRegion(c.id, e);
          return h ? [h] : [];
        }), l = this.sumRect(t, e);
        return ie([r.band, r.cell, ...a, ...l ? [l] : []]);
      }
      case "value":
        return this.valueRegion(t, e);
      case "threshold": {
        const r = this.thresholds.get(t);
        if (!r) return;
        const { x1: a, y1: l, x2: c, y2: h } = r.ends;
        return ie([{ x: Math.min(a, c), y: Math.min(l, h), width: Math.abs(c - a), height: Math.abs(h - l) }, this.thresholdLabel(r, n)]);
      }
      default:
        return;
    }
  }
  thresholdLabel(t, e) {
    const n = e.objects.get(t.id)?.label ?? "", o = this.env.measure.width(n, B.threshold);
    return { x: t.box.label.anchor === "start" ? t.textX() : t.textX() - o, y: t.box.label.y - B.threshold.line / 2, width: o, height: B.threshold.line };
  }
  bounds(t, e) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = this.settled(e.step), o = this.state(e.step), i = t.ids.flatMap((r) => {
      const a = this.withAxis(this.regionOf(r, n, o));
      return a ? [a] : [];
    });
    return i.length === 0 ? this.bounds({ kind: "all" }, e) : { rect: this.lift(gt(ie(i), eT), o), scale: 1 };
  }
  anchor(t, e) {
    const n = this.model.typeOf(t), o = this.state(e.step), i = e.frame ?? this.settled(e.step), r = this.layout.plot;
    switch (n) {
      case "tile":
        return this.layout.tiles.get(t)?.rect;
      case "plot": {
        const a = this.frameView?.titleRect();
        return a ? { x: a.x - Ni, y: a.y + 4, width: a.width + 2 * Ni, height: a.height - 8 } : r?.frame;
      }
      case "series":
        return r?.legend.get(t)?.cell;
      case "category": {
        const a = this.categories.get(t);
        return a ? gt(a.labelRect(), Ni) : void 0;
      }
      case "value": {
        if (this.values.get(t)?.mode === "segment") {
          const l = this.valueRect(t, i) ?? this.valueRect(t, this.settled(e.step));
          return l ? this.layout.plot?.horizontal ? { x: l.x + l.width / 2 - 2, y: l.y + l.height, width: 4, height: 2 } : { x: l.x + l.width, y: l.y + l.height / 2 - 2, width: 2, height: 4 } : void 0;
        }
        return this.valueRegion(t, i) ?? this.valueRegion(t, this.settled(e.step));
      }
      case "threshold": {
        const a = this.thresholds.get(t);
        return a ? gt(this.thresholdLabel(a, o), Ni) : void 0;
      }
      default:
        return;
    }
  }
  obstacles(t) {
    const e = this.obstacleCache.get(t);
    if (e) return e;
    const n = this.state(t), o = this.settled(t), i = [], r = [];
    for (const [h, u] of this.tiles) {
      if (!n.drawn.has(h)) continue;
      i.push(...u.textRects());
      const d = n.objects.get(h)?.badge ?? null;
      d !== null && i.push({ x: u.rect.x + u.rect.width + 8 - Kt(d, this.env.measure), y: u.rect.y - 10, width: Kt(d, this.env.measure), height: 20 });
    }
    const a = this.layout.plot, l = this.model;
    if (a && l.plot && n.drawn.has(l.plot.id)) {
      const h = a.frame;
      r.push([{ x: h.x, y: h.y }, { x: h.x + h.width, y: h.y }, { x: h.x + h.width, y: h.y + h.height }, { x: h.x, y: h.y + h.height }, { x: h.x, y: h.y }]), i.push(...this.titleRects(n));
      const u = a.area;
      i.push(...this.tickRects), a.horizontal ? r.push([{ x: a.axisFrom, y: u.y + u.height }, { x: a.axisTo, y: u.y + u.height }]) : r.push([{ x: u.x, y: a.axisFrom }, { x: u.x, y: a.axisTo }]);
      for (const [d, f] of a.legend) n.drawn.has(d) && i.push(f.cell);
      for (const [d, f] of this.categories) {
        if (!n.drawn.has(d)) continue;
        const p = n.objects.get(d)?.label ?? "", g = this.env.measure.width(p, B.category);
        i.push(a.horizontal ? { x: f.box.cell.x + f.box.cell.width - 4 - g, y: f.box.centre - B.category.line / 2, width: g, height: B.category.line } : { x: f.box.centre - g / 2, y: f.box.cell.y + 4, width: g, height: B.category.line });
      }
      for (const [d, f] of this.thresholds) {
        if (!n.drawn.has(d)) continue;
        i.push(gt(this.thresholdLabel(f, n), 2));
        const { x1: p, y1: g, x2: b, y2: m } = f.ends;
        r.push([{ x: p, y: g }, { x: b, y: m }]);
      }
      for (const [d, f] of this.values) {
        const p = o.values.get(d);
        if (!n.drawn.has(d) || !p) continue;
        const g = this.valueRect(d, o);
        g && i.push(f.mode === "point" ? gt(g, 3) : g);
        const b = f.labelRect(p, this.pillOf(o, d));
        b && i.push(gt(b, 2));
      }
      for (const d of l.categories) {
        const f = this.sumRect(d.id, o);
        f && i.push(gt(f, 2));
      }
      if (l.kind === "line")
        for (const d of l.series) {
          let f = [];
          for (const p of l.categories) {
            const g = `${d.id}.${p.id}`, b = o.values.get(g), m = this.placements.get(g);
            if (!b?.now || !m || !n.drawn.has(g)) {
              f.length > 1 && r.push(f), f = [];
              continue;
            }
            f.push({ x: m.centre, y: us(m.plot, m.axis, b.now.end) });
          }
          f.length > 1 && r.push(f);
        }
    }
    const c = { rects: i, lines: r };
    return this.obstacleCache.set(t, c), c;
  }
  draw(t, e) {
    Math.abs(e.zoom - this.zoom) < 2e-3 || (this.zoom = e.zoom, C(this.pattern, "patternTransform", `scale(${M(1 / Math.max(0.05, e.zoom))}) rotate(45)`));
    const n = this.model;
    for (const [i, r] of this.tiles) r.draw(t.objects.get(i), t.tiles.get(i), t.busyPhase);
    if (n.plot) {
      const i = t.objects.get(n.plot.id);
      this.frameView?.draw(i), this.axisGroup && I(this.axisGroup, i?.visible ?? 0);
    }
    for (const [i, r] of this.legend) r.draw(t.objects.get(i));
    for (const [i, r] of this.categories) r.draw(t.objects.get(i));
    for (const [i, r] of this.thresholds) r.draw(t.objects.get(i));
    const o = (i) => (r) => this.placements.get(`${i}.${r}`);
    for (const [i, r] of this.values) {
      const a = n.valueOf.get(i);
      r.draw({ frame: t.values.get(i), object: t.objects.get(i), pill: this.pillOf(t, i), neighbour: o(a?.series ?? ""), busyPhase: t.busyPhase });
    }
    for (const [i, r] of this.sums) r.draw(t.sums.get(i));
    for (const i of this.lines) {
      const r = n.categories.map((a) => `${i.series}.${a.id}`);
      i.draw(
        r.map((a) => t.values.get(a)),
        r.map((a) => this.placements.get(a)),
        r.map((a) => t.objects.get(a)?.dim ?? 0)
      );
    }
  }
  covers() {
    const t = [];
    for (const e of this.tiles.values()) t.push(...e.covers());
    this.frameView && t.push(...this.frameView.covers());
    for (const e of this.legend.values()) t.push(...e.covers());
    for (const e of this.categories.values()) t.push(...e.covers());
    for (const e of this.thresholds.values()) t.push(...e.covers());
    for (const e of this.values.values()) t.push(...e.covers());
    return t;
  }
  shapes(t) {
    const e = this.state(t.step), n = t.frame ?? this.settled(t.step), o = this.model, i = this.layout.plot, r = [];
    i && o.plot && e.drawn.has(o.plot.id) && r.push({ id: o.plot.id, form: "body", rect: i.frame, radius: L.radius });
    for (const [a, l] of this.thresholds) {
      if (!e.drawn.has(a)) continue;
      const { x1: c, y1: h, x2: u, y2: d } = l.ends;
      r.push({ id: a, form: "line", points: [{ x: c, y: h }, { x: (c + u) / 2, y: (h + d) / 2 }, { x: u, y: d }], areas: [gt(this.thresholdLabel(l, e), 2)] });
    }
    for (const [a, l] of this.categories) e.drawn.has(a) && r.push({ id: a, form: "inset", rect: l.box.cell });
    if (i)
      for (const [a, l] of i.legend) e.drawn.has(a) && r.push({ id: a, form: "inset", rect: l.cell });
    for (const [a, l] of this.layout.tiles) e.drawn.has(a) && r.push({ id: a, form: "body", rect: l.rect, radius: L.tileRadius });
    for (const [a, l] of this.values) {
      if (!e.drawn.has(a)) continue;
      const c = this.valueRect(a, n) ?? this.valueRect(a, this.settled(t.step));
      c && (l.mode === "point" ? r.push({ id: a, form: "body", rect: gt(c, 1), radius: c.width / 2 + 1 }) : r.push({ id: a, form: "inset", rect: c.width < 6 || c.height < 6 ? gt(c, 2) : c, halo: !0 }));
    }
    return r;
  }
  destroy() {
    this.element.remove();
  }
}
class nT {
  constructor(t) {
    this.scene = t, this.model = new $c(t), this.machine = new We(this.model.index, t.steps, xc(this.model)), this.axis = this.model.plot ? Mc(this.model, t) : null, this.selection = VE(this);
  }
  scene;
  model;
  machine;
  selection;
  axis;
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
  frame(t, e, n, o) {
    return t < 0 ? vl(this.model, this.machine, -1, 0, o, !1) : QO(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return vl(this.model, this.machine, t, e, n, !0);
  }
  createView(t) {
    return new sT(this, t);
  }
}
function Kn(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function oT(s) {
  const { categories: t, series: e, thresholds: n, stacked: o, horizontal: i, delta: r, ...a } = s;
  return {
    ...Kn({ ...a }),
    stacked: o ?? !1,
    horizontal: i ?? !1,
    delta: r ?? !1,
    categories: t.map((l) => Kn({ ...l })),
    series: e.map((l) => Kn({ ...l, values: { ...l.values } })),
    thresholds: (n ?? []).map((l) => Kn({ ...l }))
  };
}
function iT(s) {
  const { values: t, ...e } = s, n = Kn({ ...e });
  return t && (n.values = { ...t }), n;
}
function rT(s) {
  const t = {
    version: 1,
    template: "chart",
    title: s.title,
    tiles: (s.tiles ?? []).map((e) => Kn({ ...e })),
    steps: s.steps.map(iT)
  };
  return s.id !== void 0 && (t.id = s.id), s.summary !== void 0 && (t.summary = s.summary), s.plot && (t.plot = oT(s.plot)), t;
}
const ks = (s) => `font-size: ${String(s.size)}px; font-weight: ${String(s.weight)};`, aT = `
.rv-root .rv-chart-fill { fill: var(--rv-surface); }
.rv-root .rv-chart-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-chart-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-chart-title { fill: var(--rv-text); ${ks(B.title)} }
.rv-root .rv-chart-axis { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-chart-baseline { fill: none; stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-chart-tick { fill: var(--rv-text-2); ${ks(B.tick)} }
.rv-root .rv-chart-category { fill: var(--rv-text); ${ks(B.category)} }
.rv-root .rv-chart-legend { fill: var(--rv-text); ${ks(B.legend)} }
.rv-root .rv-chart-look-dark { fill: color-mix(in srgb, var(--rv-ink) 45%, var(--rv-paper)); }
.rv-root .rv-chart-look-light { fill: color-mix(in srgb, var(--rv-middle) 20%, var(--rv-paper)); }
.rv-root .rv-chart-look-accent { fill: color-mix(in srgb, var(--rv-accent) 55%, var(--rv-paper)); }
.rv-root .rv-chart-stroke-dark { stroke: var(--rv-ink); }
.rv-root .rv-chart-stroke-light { stroke: var(--rv-middle); }
.rv-root .rv-chart-stroke-accent { stroke: var(--rv-accent); }
.rv-root .rv-chart-segment { fill: none; stroke-width: 2; stroke-linecap: round; }
.rv-root .rv-chart-outline { fill: none; stroke: var(--rv-ink); stroke-width: 1; stroke-linejoin: round; }
.rv-root .rv-chart-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-chart-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 5 3; }
.rv-root .rv-chart-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-chart-halo { fill: none; stroke: var(--rv-paper); stroke-width: 5; stroke-linejoin: round; }
.rv-root .rv-chart-hatch-line { stroke: var(--rv-ink); stroke-width: 1.3; }
.rv-root .rv-chart-glyph-halo { fill: var(--rv-paper); }
.rv-root .rv-chart-value { fill: var(--rv-text); ${ks(B.value)} }
.rv-root .rv-chart-value.rv-chart-off { fill: var(--rv-text-2); }
.rv-root .rv-chart-struck { fill: var(--rv-text-2); }
.rv-root .rv-chart-ghost { fill: none; stroke: var(--rv-mid); stroke-width: 2; }
.rv-root .rv-chart-ghost-halo { fill: none; stroke: var(--rv-paper); stroke-width: 5; }
.rv-root .rv-chart-ghost-fill { fill: color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper)); stroke: none; }
.rv-root .rv-chart-ghost-point { fill: var(--rv-paper); stroke: var(--rv-mid); stroke-width: 1.5; }
.rv-root .rv-chart-ghost-segment { fill: none; stroke: color-mix(in srgb, var(--rv-middle) 50%, var(--rv-paper)); stroke-width: 1; }
.rv-root .rv-chart-pill { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-chart-pill-text { fill: var(--rv-text-2); ${ks(B.pill)} }
.rv-root .rv-chart-pill-arrow { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-chart-pill.rv-chart-good { fill: var(--rv-accent); stroke: var(--rv-accent); }
.rv-root .rv-chart-pill-text.rv-chart-good { fill: var(--rv-paper); }
.rv-root .rv-chart-pill-arrow.rv-chart-good { stroke: var(--rv-paper); }
.rv-root .rv-chart-pill.rv-chart-bad { fill: var(--rv-surface); stroke: var(--rv-ink); }
.rv-root .rv-chart-pill-text.rv-chart-bad { fill: var(--rv-ink); }
.rv-root .rv-chart-pill-arrow.rv-chart-bad { stroke: var(--rv-ink); }
.rv-root .rv-chart-big { fill: var(--rv-text); ${ks(B.big)} }
.rv-root .rv-chart-big.rv-chart-struck { fill: var(--rv-text-2); }
.rv-root .rv-chart-unit { fill: var(--rv-text); ${ks(B.unit)} }
.rv-root .rv-chart-from { fill: var(--rv-text-2); ${ks(B.from)} }
.rv-root .rv-chart-threshold { fill: none; stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-chart-threshold.rv-m-added, .rv-root .rv-chart-threshold.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 1.4; }
.rv-root .rv-chart-threshold.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-chart-threshold-label { fill: var(--rv-text-2); ${ks(B.threshold)} }
.rv-root .rv-chart-bar-mark { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-chart-bar-mark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-chart-bar-mark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-chart-bar-mark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`, lT = hn({
  name: "chart",
  summary: "Measured numbers before and after the work: up to four big-number tiles, each a headline measure with the number it is compared with, and one plot of bars or a line comparing one measure in one unit across endpoints, pages, builds, stages or the options a choice was made between; only when the context gives the numbers, such as a benchmark or a measurement in the agent's report. Not for rows with several columns or options compared field by field (table), when things run and how long each takes (timeline), or a count moving through stages (pipeline).",
  example: "chart-api-latency.json",
  schema: bE,
  css: aT,
  normalise: rT,
  check: jE,
  size: (s) => SE(s),
  engine: (s) => new nT(s)
}), Et = {
  char: 0.55,
  glyph: 1.1,
  line: 1.3,
  pad: 1.2,
  links: 6,
  callout: 16.6,
  tally: 2.5,
  margin: 2.4,
  beside: 2.4,
  header: 1.3
}, cT = { width: 1280, height: 720 }, An = "not asked";
function fo(s) {
  return [...s].length;
}
function Dg(s, t, e) {
  return s.kindOf(t) === "work" && s.unasked(t) ? `${e} ${An}` : e;
}
function Gg(s, t) {
  const e = s.labels(t).map((o) => Dg(s, t, o));
  e.push(...s.details(t));
  const n = s.kindOf(t) === "ask" ? s.outcome(t) : null;
  return n !== null && e.push(n), e;
}
function Yr(s) {
  return s !== "work";
}
function hT(s, t, e) {
  const n = Math.max(0, ...Gg(s, t).map(fo));
  return Et.char * n + Et.margin + (Yr(e) ? Et.glyph : 0);
}
function uT(s, t, e, n) {
  return 1 + s.details(t).length + (e === "ask" && n ? 1 : 0);
}
function Oa(s) {
  return s.length === 0 ? 0 : Et.header + s.reduce((t, e) => t + e, 0) + Et.pad * (s.length - 1);
}
function dT(s, t) {
  const e = Math.max(Et.char, t);
  return Math.max(1, Math.ceil(Et.char * fo(s) / e - 1e-9));
}
function kl(s, t = cT) {
  return Math.min(t.width / Math.max(1e-9, s.width), t.height / Math.max(1e-9, s.height));
}
function fT(s, t, e) {
  return kl(s, e) > kl(t, e) * (1 + 1e-9) ? "beside" : "below";
}
function $l(s) {
  return { width: Math.max(0, s.width - Et.margin), height: Math.max(0, s.height - Et.margin) };
}
function pT(s) {
  return { width: ht.width - 2 * ht.pad, height: ht.height - 2 * ht.pad - s };
}
function gT(s, t) {
  const e = $l(s);
  return {
    width: (e.width * ht.minText + 2 * ht.pad) / ht.width * Ce.width,
    height: (e.height * ht.minText + 2 * ht.pad + t) / ht.height * Ce.height
  };
}
function mT(s) {
  return fn(s.scene.steps.flatMap((t) => t.title !== void 0 ? [t.title] : []), ht.width, Rn);
}
function bT(s) {
  const t = s.anyOutcome(), e = /* @__PURE__ */ new Map(), n = { ask: 0, work: 0, risk: 0 }, o = { ask: [], work: [], risk: [] };
  for (const E of ["ask", "work", "risk"])
    for (const O of s.ids(E)) {
      const R = hT(s, O, E), T = uT(s, O, E, t);
      e.set(O, { id: O, width: R, lines: T }), n[E] = Math.max(n[E], R), o[E].push(Et.line * T + Et.pad);
    }
  const i = s.work.length > 0, r = s.risks.length > 0, a = s.calloutTargets(), l = (a.get("ask")?.length ?? 0) > 0 ? Et.callout : 0, c = (a.get("work")?.length ?? 0) > 0 ? Et.callout : 0, h = (a.get("risk")?.length ?? 0) > 0 ? Et.callout : 0, u = n.ask + (i ? Et.links + n.work : 0), d = Et.margin + Et.tally, f = Oa(o.ask), p = Oa(o.work), g = Oa(o.risk), b = {
    width: Et.margin + u + (r ? Et.beside + n.risk + h : 0) + l + c,
    height: d + Math.max(f, p, g)
  }, m = u - Et.margin - Et.glyph, y = s.risks.map((E) => {
    const O = [Dg(s, E, s.labels(E).reduce((R, T) => fo(T) > fo(R) ? T : R, "")), ...s.details(E)];
    return Et.line * O.reduce((R, T) => R + dT(T, m), 0) + Et.pad;
  }), $ = {
    width: Et.margin + u + l + Math.max(c, h),
    height: d + Math.max(f, p) + (r ? Et.pad + Et.header + y.reduce((E, O) => E + O, 0) + Et.pad * (y.length - 1) : 0)
  }, v = mT(s), w = fT($l(b), $l($), pT(v)), k = w === "beside" ? b : $;
  return { arrangement: w, width: k.width, height: k.height, beside: b, below: $, top: v, budget: gT(k, v), columns: n, items: e };
}
const Ge = {
  asks: { recommended: 7, hard: 20 },
  work: { recommended: 8, hard: 24 },
  risks: { recommended: 4, hard: 8 },
  details: { recommended: 2, hard: 3 },
  detail: { recommended: 48, hard: 100 },
  outcome: { recommended: 48, hard: 100 },
  answers: { recommended: 3, hard: 8 },
  about: { recommended: 2, hard: 6 }
}, Ar = ["done", "partly", "not-done", "changed", "dropped"], Ir = ["low", "medium", "high"];
function mi(s) {
  return typeof s == "string" && Ar.includes(s);
}
function Zg(s) {
  return typeof s == "string" && Ir.includes(s);
}
const qr = ["ask", "work", "risk"], $n = { ask: "ask", work: "work item", risk: "risk", link: "link" }, vT = [
  { name: $n.ask, line: !1, hideable: !0, noun: "ask", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: $n.work, line: !1, hideable: !0, noun: "work item", patch: { status: Ve, badge: !0, label: !0, sublabel: !1 } },
  { name: $n.risk, line: !1, hideable: !0, noun: "risk", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: $n.link, line: !0, hideable: !1, noun: "link", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function wT(s, t) {
  return `${s}->${t}`;
}
class Rc {
  constructor(t) {
    this.scene = t;
    let e = 0;
    const n = (o, i, r, a, l, c, h) => {
      const u = !this.index.get(i);
      return this.index.add({ id: i, type: $n[o], kind: o, order: e++, path: r, containers: [], ends: null, label: a, sublabel: null, hidden: l, change: c, position: h.length }), u && h.push(i), u;
    };
    t.asks.forEach((o, i) => {
      n("ask", o.id, ["asks", i], o.label, o.hidden === !0, null, this.asks) && this.askDefs.set(o.id, o);
    }), t.work.forEach((o, i) => {
      n("work", o.id, ["work", i], o.label, o.hidden === !0, o.change ?? null, this.work) && this.workDefs.set(o.id, o);
    }), t.risks.forEach((o, i) => {
      n("risk", o.id, ["risks", i], o.label, o.hidden === !0, o.change ?? null, this.risks) && this.riskDefs.set(o.id, o);
    });
    for (const o of this.work) {
      const i = this.workDefs.get(o), r = /* @__PURE__ */ new Set();
      i?.answers.forEach((a, l) => {
        if (r.has(a) || !this.askDefs.has(a)) return;
        r.add(a);
        const c = { id: wT(a, o), ask: a, work: o }, h = t.work.indexOf(i);
        this.index.add({ id: c.id, type: $n.link, kind: "link", order: e++, path: ["work", h, "answers", l], containers: [], ends: [a, o], label: null, sublabel: null, hidden: !1, change: null, position: this.links.length }), this.links.push(c), this.linkById.set(c.id, c);
      });
    }
    this.index.seal();
  }
  scene;
  index = new dn(vT);
  asks = [];
  work = [];
  risks = [];
  links = [];
  askDefs = /* @__PURE__ */ new Map();
  workDefs = /* @__PURE__ */ new Map();
  riskDefs = /* @__PURE__ */ new Map();
  linkById = /* @__PURE__ */ new Map();
  get(t) {
    return this.index.get(t);
  }
  kindOf(t) {
    return this.index.get(t)?.kind;
  }
  isAsk(t) {
    return this.askDefs.has(t);
  }
  ask(t) {
    return this.askDefs.get(t);
  }
  workItem(t) {
    return this.workDefs.get(t);
  }
  risk(t) {
    return this.riskDefs.get(t);
  }
  link(t) {
    return this.linkById.get(t);
  }
  ids(t) {
    return t === "ask" ? this.asks : t === "work" ? this.work : this.risks;
  }
  definition(t) {
    return this.askDefs.get(t) ?? this.workDefs.get(t) ?? this.riskDefs.get(t);
  }
  details(t) {
    return [...this.definition(t)?.details ?? []];
  }
  initialResult(t) {
    const e = this.askDefs.get(t)?.result;
    return mi(e) ? e : null;
  }
  outcome(t) {
    return this.askDefs.get(t)?.outcome ?? null;
  }
  level(t) {
    const e = this.riskDefs.get(t)?.level;
    return Zg(e) ? e : null;
  }
  linksOfAsk(t) {
    return this.links.filter((e) => e.ask === t);
  }
  linksOfWork(t) {
    return this.links.filter((e) => e.work === t);
  }
  unasked(t) {
    return (this.workDefs.get(t)?.answers.length ?? 0) === 0;
  }
  risksAbout(t) {
    return this.risks.filter((e) => this.riskDefs.get(e)?.about.includes(t) === !0);
  }
  about(t) {
    return [...new Set(this.riskDefs.get(t)?.about ?? [])].filter((e) => this.askDefs.has(e) || this.workDefs.has(e));
  }
  labels(t) {
    const e = /* @__PURE__ */ new Set(), n = this.index.get(t)?.label;
    typeof n == "string" && e.add(n);
    for (const o of this.scene.steps) {
      const i = o.set?.[t]?.label;
      typeof i == "string" && e.add(i);
    }
    return [...e];
  }
  badges(t) {
    const e = /* @__PURE__ */ new Set();
    for (const n of this.scene.steps) {
      const o = n.set?.[t]?.badge;
      typeof o == "string" && e.add(o);
    }
    return [...e];
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
  }
  anyOutcome() {
    return this.asks.some((t) => this.outcome(t) !== null);
  }
  calloutTargets() {
    const t = new Map(qr.map((e) => [e, []]));
    for (const e of this.scene.steps)
      for (const n of e.callout ?? []) {
        const o = this.kindOf(n.at);
        o === void 0 || o === "link" || t.get(o)?.push(n.text);
      }
    return t;
  }
}
const zo = /* @__PURE__ */ new Map(), yT = 64;
function xT(s) {
  const t = /* @__PURE__ */ new Set();
  for (const e of [...s.asks, ...s.work, ...s.risks]) for (const n of Gg(s, e)) t.add(n);
  return [...t].sort((e, n) => fo(n) - fo(e) || e.localeCompare(n)).slice(0, 3);
}
function kT(s) {
  const t = new Rc(s), e = bT(t), n = xT(t), o = 'Steps whose "camera" names a few items still show those readable.';
  return {
    width: e.budget.width,
    height: e.budget.height,
    narrower: `Make the checklist narrower: shorten the longest details and outcomes${n.length > 0 ? ` (the longest: ${Ct(n)})` : ""}, or pin callouts to fewer kinds of items. ${o}`,
    lower: `Make the checklist lower: use fewer asks or work items, or fewer details on each. ${o}`
  };
}
function $T(s) {
  const t = JSON.stringify(s), e = zo.get(t);
  if (e) return e;
  const n = kT(s);
  if (zo.size >= yT) {
    const o = zo.keys().next().value;
    o !== void 0 && zo.delete(o);
  }
  return zo.set(t, n), n;
}
const MT = ["done", "partly", "changed", "dropped", "not-done", "none"], Fg = { done: "done", partly: "partly", changed: "changed", dropped: "dropped", "not-done": "not done", none: "to check" }, ST = ["check", "tally"], Hg = "tally";
function Bg(s) {
  return `check:${s}`;
}
function OT(s, t) {
  return [`${String(s)} asked`, ...t.map((e) => `${String(e.count)} ${Fg[e.key]}`)].join(" · ");
}
function ET(s, t, e) {
  const n = /* @__PURE__ */ new Map();
  let o = 0;
  for (const r of s.asks) {
    if (!e.has(r)) continue;
    o++;
    const a = t.get(r) ?? "none";
    n.set(a, (n.get(a) ?? 0) + 1);
  }
  const i = MT.flatMap((r) => {
    const a = n.get(r) ?? 0;
    return a > 0 ? [{ key: r, count: a }] : [];
  });
  return { asked: o, parts: i, text: OT(o, i) };
}
function TT(s) {
  return new Map(s.asks.map((t) => [t, s.initialResult(t)]));
}
function _T(s, t, e) {
  if (!e) return t;
  const n = new Map(t);
  for (const [o, i] of Object.entries(e))
    s.isAsk(o) && (i === null ? n.set(o, s.initialResult(o)) : mi(i) && n.set(o, i));
  return n;
}
function Vg(s) {
  return {
    kinds: ST,
    initial: () => ({ results: TT(s) }),
    lasting: (t, e) => e.check ? { results: _T(s, t.results, e.check) } : t,
    moment: (t, e) => ({ tally: ET(s, e.lasting.results, e.drawn) }),
    nameable: (t, e) => {
      if (e !== "show" && e !== "hide") return;
      const n = s.link(t);
      if (n)
        return {
          message: `A link cannot be shown or hidden by itself: ${S(t)} is drawn while its ask and its work item are.`,
          hint: `Show or hide its ask ${S(n.ask)} or its work item ${S(n.work)}.`
        };
    },
    seeds: (t, e) => {
      const n = [];
      return Object.keys(e.check ?? {}).forEach((o, i) => {
        s.isAsk(o) && n.push({ id: Bg(o), kind: "check", targets: [o], stepOrder: i, sceneOrder: s.index.order(o), timing: { at: "t1", duration: Ft.short } });
      }), t.prev.moment.tally.text !== t.cur.moment.tally.text && n.push({ id: Hg, kind: "tally", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t1", duration: Ft.short } }), n;
    }
  };
}
function Ug(s) {
  const t = s.map(S);
  return t.length <= 1 ? t[0] ?? "" : `${t.slice(0, -1).join(", ")} or ${t[t.length - 1] ?? ""}`;
}
function Vo(s, t) {
  const e = cr(s, t);
  return e === void 0 ? "" : `Did you mean ${S(e)}? `;
}
function Xg(s) {
  return `${Vo(s, Ar)}Use ${Ug(Ar)}.`;
}
function Vn(s, t, e, n, o, i) {
  e > n.recommended && s.warn(t, `${String(e)} ${o}; up to ${String(n.recommended)} reads best.`, i);
}
function Ea(s, t, e) {
  ae(s, t, e);
  const n = e.details ?? [];
  Vn(s, [...t, "details"], n.length, Ge.details, "details", 'Keep the one or two lines that matter; the rest can go into "note".'), n.forEach((o, i) => _t(s, [...t, "details", i], o, Ge.detail, "The detail"));
}
function RT(s, t, e) {
  for (const r of s.index.duplicates)
    e.error([...r.path, "id"], `The id ${S(r.id)} is already used at ${os(r.first)}.`, "Ids are unique in the whole scene: asks, work items and risks together. Rename one of the two.");
  Vn(e, ["asks"], t.asks.length, Ge.asks, "asks", "Merge small asks into one, or keep the asks the person cares about most."), Vn(e, ["work"], t.work.length, Ge.work, "work items", "Group the work into the pieces that answer the asks: a module, an endpoint, a migration, a test suite."), Vn(e, ["risks"], t.risks.length, Ge.risks, "risks", "Keep the risks the person must act on.");
  const n = t.asks.map((r) => r.id), o = `Asks: ${n.join(", ")}.`;
  t.asks.forEach((r, a) => {
    const l = ["asks", a];
    Ea(e, l, r), r.change !== void 0 && e.error([...l, "change"], `Ask ${S(r.id)} has "change".`, `An ask's result says what the work did. Remove "change", and use "check" for the result.`), r.result !== void 0 && !mi(r.result) && e.error([...l, "result"], `Unknown result ${S(r.result)}.`, Xg(r.result)), _t(e, [...l, "outcome"], r.outcome, Ge.outcome, "The outcome");
  }), t.work.forEach((r, a) => {
    const l = ["work", a];
    Ea(e, l, r), Vn(e, [...l, "answers"], r.answers.length, Ge.answers, 'asks in "answers"', "A work item that answers many asks is often several pieces of work; split it.");
    const c = /* @__PURE__ */ new Set();
    r.answers.forEach((h, u) => {
      const d = [...l, "answers", u];
      if (!s.isAsk(h)) {
        e.error(d, `Work item ${S(r.id)} answers ${S(h)}, which is not an ask.`, `${Vo(h, n)}${o}`);
        return;
      }
      c.has(h) && e.error(d, `Work item ${S(r.id)} lists ${S(h)} twice in "answers".`, "List it once."), c.add(h);
    });
  });
  const i = [...s.asks, ...s.work];
  t.risks.forEach((r, a) => {
    const l = ["risks", a];
    Ea(e, l, r), r.level !== void 0 && !Zg(r.level) && e.error([...l, "level"], `Unknown level ${S(r.level)}.`, `${Vo(r.level, Ir)}Use ${Ug(Ir)}, or leave "level" out.`), Vn(e, [...l, "about"], r.about.length, Ge.about, 'ids in "about"', "Name the ask or work item the risk is mostly about."), r.about.forEach((c, h) => {
      const u = s.kindOf(c);
      if (u === "ask" || u === "work") return;
      const d = Vo(c, i).trim();
      e.error([...l, "about", h], `Risk ${S(r.id)} is about ${S(c)}, which is neither an ask nor a work item.`, d !== "" ? d : `Asks and work items: ${i.join(", ")}.`);
    });
  });
}
function zT(s, t, e) {
  const n = s.asks;
  t.steps.forEach((o, i) => {
    for (const [r, a] of Object.entries(o.check ?? {})) {
      const l = ["steps", i, "check", r], c = s.kindOf(r);
      c === void 0 ? e.error(l, `No ask with id ${S(r)}.`, `${Vo(r, n)}"check" takes ask ids. Asks: ${n.join(", ")}.`) : c === "work" ? e.error(l, `"check" names ${S(r)}, a work item.`, `Results belong to asks. Give ${S(r)} a status with "set" instead.`) : c !== "ask" && e.error(l, `"check" names ${S(r)}, a ${$n[c]}.`, `Results belong to asks. Asks: ${n.join(", ")}.`), a !== null && !mi(a) && e.error(l, `Unknown result ${S(a)}.`, Xg(a));
    }
  });
}
function CT(s, t, e, n) {
  const o = t.set;
  if (!o) return t;
  let i = !1;
  const r = {};
  for (const [a, l] of Object.entries(o))
    if (s.kindOf(a) === "ask" && l.status !== void 0) {
      n.error(["steps", e, "set", a, "status"], "An ask has no status.", 'Use "check" to set its result.');
      const { status: c, ...h } = l;
      r[a] = h, i = !0;
    } else r[a] = l;
  return i ? { ...t, set: r } : t;
}
const sd = { done: "done", partly: "partly done", "not-done": "not done", changed: "done differently", dropped: "dropped" }, nd = { partly: "what is missing", changed: "what was done instead and whether the person agreed", dropped: "why" };
function AT(s, t, e, n) {
  const o = /* @__PURE__ */ new Set(), i = /* @__PURE__ */ new Set();
  s.asks.forEach((r) => {
    const a = s.initialResult(r), l = a !== null ? nd[a] : void 0;
    l !== void 0 && s.outcome(r) === null && (i.add(r), n.warn(["asks", t.asks.findIndex((c) => c.id === r), "result"], `${S(r)} is ${sd[a]} but has no "outcome" saying ${l}.`, 'Add "outcome" to the ask: one line of up to 48 characters.'));
  }), t.steps.forEach((r, a) => {
    const l = e[a], c = e[a + 1];
    if (!(!l || !c)) {
      for (const [h, u] of Object.entries(r.check ?? {})) {
        if (!s.isAsk(h) || u !== null && !mi(u)) continue;
        const d = l.lasting.results.get(h) ?? null, f = c.lasting.results.get(h) ?? null;
        d === f && n.warn(["steps", a, "check", h], `The "check" entry for ${S(h)} changes nothing: ${f === null ? "it is not judged" : `its result is ${S(f)}`} here already.`, 'Remove it from "check".');
      }
      for (const h of s.asks) {
        const u = c.lasting.results.get(h) ?? null;
        if (u === null) continue;
        const f = r.check?.[h] !== void 0 ? ["steps", a, "check", h] : ["steps", a], p = nd[u];
        if (p !== void 0 && s.outcome(h) === null && !i.has(h) && (i.add(h), n.warn(f, `${S(h)} is ${sd[u]} at steps[${String(a)}] but has no "outcome" saying ${p}.`, 'Add "outcome" to the ask: one line of up to 48 characters.')), u !== "done" || o.has(h) || !c.drawn.has(h) || s.linksOfAsk(h).some((m) => c.drawn.has(m.work))) continue;
        o.add(h);
        const g = s.linksOfAsk(h).map((m) => m.work), b = g.length > 0 ? `Show ${Ct(g)} in this step or earlier, or give the ask another result.` : `Add the work item that answers it to "work", with "answers": [${S(h)}], or give the ask another result.`;
        n.warn(f, `${S(h)} is done at steps[${String(a)}], but no work item drawn there answers it.`, b);
      }
    }
  });
}
function IT(s, t, e) {
  const n = e.sink, o = n.errors.length, i = new Rc(t);
  RT(i, t, n), _t(n, ["title"], t.title, et.sceneTitle, "The title"), _t(n, ["summary"], t.summary, et.summary, "The summary"), un(n, t.steps.length, e.inDeck), zT(i, t, n);
  const r = t.steps.map((c, h) => CT(i, c, h, n)), a = new We(i.index, r, Vg(i)), l = a.refs(n);
  r.forEach((c, h) => l.checkCommon(h, c)), !(n.errors.length > o) && AT(i, t, a.states, n);
}
function PT(s, t, e) {
  return e !== "full" ? !1 : t.pulse.length > 0 ? !0 : s.work.some((n) => t.drawn.has(n) && t.objects.get(n)?.status === "busy");
}
function Ml(s, t) {
  const e = { ask: 0, work: 0, risk: 0 };
  for (const n of qr) e[n] = s.ids(n).some((o) => t.drawn.has(o)) ? 1 : 0;
  return e;
}
function LT(s, t, e, n) {
  const o = Ml(s, t), i = Ml(s, e), r = { ...i };
  for (const a of qr) {
    if (o[a] === i[a]) continue;
    const l = i[a] === 1;
    r[a] = Math.max(0, ...s.ids(a).filter((c) => t.drawn.has(c) !== l && e.drawn.has(c) === l).map((c) => n.get(c)?.visible ?? (l ? 1 : 0)));
  }
  return r;
}
function jT(s, t, e, n, o, i) {
  const r = Math.max(0, n), a = t.state(e - 1), l = t.state(e), c = t.objectFrames(e, r, o, i, () => 1), h = /* @__PURE__ */ new Map();
  for (const f of s.asks) {
    const p = a.lasting.results.get(f) ?? null, g = l.lasting.results.get(f) ?? null, b = p === g ? 1 : Qt(o.byId.get(Bg(f)), r), m = s.outcome(f) === null ? 0 : St(Dt(p !== null ? 1 : 0, g !== null ? 1 : 0, b));
    h.set(f, { from: p, to: g, p: b, outcome: m });
  }
  const u = a.moment.tally, d = l.moment.tally;
  return {
    common: t.commonFrame(e, r, o, i),
    loops: PT(s, l, i),
    step: e,
    t: r,
    motion: i,
    objects: c,
    results: h,
    headers: LT(s, a, l, c),
    tally: { from: u, to: d, p: u.text === d.text ? 1 : Qt(o.byId.get(Hg), r) },
    busyPhase: Ln(r, i)
  };
}
function od(s, t, e, n, o, i) {
  const r = t.state(e), a = t.settled(e, n, o, i), l = /* @__PURE__ */ new Map();
  for (const c of s.asks) {
    const h = r.lasting.results.get(c) ?? null;
    l.set(c, { from: h, to: h, p: 1, outcome: s.outcome(c) !== null && h !== null ? 1 : 0 });
  }
  return {
    common: a.common,
    step: e,
    t: 0,
    motion: o,
    objects: a.objects,
    results: l,
    headers: Ml(s, r),
    tally: { from: r.moment.tally, to: r.moment.tally, p: 1 },
    busyPhase: 0
  };
}
const Qe = 13, Zt = {
  label: j.label,
  detail: { size: 12, weight: 400, family: "sans", line: Et.line * Qe },
  outcome: { size: 12, weight: 400, family: "sans", line: Et.line * Qe, italic: !0 },
  header: { size: 12, weight: 600, family: "sans", line: Et.header * Qe },
  tally: { size: 13, weight: 500, family: "sans", line: 17 }
}, Mt = {
  tally: 2 * Qe,
  header: Et.header * Qe,
  gap: Et.pad * Qe,
  links: Et.links * Qe,
  beside: Et.beside * Qe,
  line: Et.line * Qe,
  padY: Et.pad / 2 * Qe,
  padX: Et.margin / 2 * Qe,
  glyphLeft: 11,
  glyph: Et.glyph * Qe,
  glyphGap: 6.2,
  radius: 9,
  notAskedGap: 4
}, bn = { glyph: 11, glyphGap: 4, sep: "·", sepGap: 6 }, Sl = { spread: 8, inset: 8, samples: 24 }, NT = { ask: "Asked", work: "Work", risk: "Open risks" }, id = 16 / 9, rd = 1.25;
function Ol(s) {
  const t = Math.round(Math.log(Math.max(0.05, s) / id) / Math.log(rd));
  return id * rd ** Math.max(-8, Math.min(8, t));
}
function Yg(s) {
  return Yr(s) ? Mt.glyphLeft + Mt.glyph + Mt.glyphGap : Mt.padX;
}
function no(s) {
  return (Et.margin + (Yr(s) ? Et.glyph : 0)) * Qe;
}
function qg(s, t) {
  const e = [];
  let n = 0;
  const o = (i) => {
    const r = t.width(i, Zt.tally);
    e.push({ kind: "text", text: i, key: null, x: n, width: r }), n += r;
  };
  o(`${String(s.asked)} asked`);
  for (const i of s.parts)
    n += bn.sepGap, o(bn.sep), n += bn.sepGap, e.push({ kind: "glyph", text: "", key: i.key, x: n, width: bn.glyph }), n += bn.glyph + bn.glyphGap, o(`${String(i.count)} ${Fg[i.key]}`);
  return e;
}
function Kg(s, t) {
  const e = qg(s, t), n = e[e.length - 1];
  return n ? n.x + n.width : 0;
}
function WT(s, t) {
  let e = 0;
  for (const n of s) {
    const o = we(n, j.callout, $t.noteMax, t);
    e = Math.max(e, Math.ceil(Os(o, j.callout, t)) + 2 * $t.notePadX + $t.noteGap);
  }
  return e;
}
function DT(s, t, e) {
  const n = s.kindOf(t) === "work" && s.unasked(t) ? Mt.notAskedGap + e.width(An, Zt.detail) : 0;
  return Math.max(0, ...s.labels(t).map((o) => e.width(o, Zt.label) + n));
}
function GT(s, t, e, n) {
  const o = e === "ask" ? s.outcome(t) : null, i = [DT(s, t, n), ...s.details(t).map((r) => n.width(r, Zt.detail)), o !== null ? n.width(o, Zt.outcome) : 0];
  return Math.ceil(Math.max(...i)) + no(e);
}
function ZT(s, t, e, n) {
  const o = s.kindOf(t) === "work" && s.unasked(t) ? Mt.notAskedGap + n.width(An, Zt.detail) : 0;
  let i = 1;
  for (const r of s.labels(t)) {
    const a = we(r, Zt.label, e, n), l = a[a.length - 1] ?? "", c = o > 0 && n.width(l, Zt.label) + o > e ? 1 : 0;
    i = Math.max(i, a.length + c);
  }
  return i;
}
function FT(s, t) {
  let e = 0;
  for (const [n, o] of s) for (const i of n.split(/\s+/)) i !== "" && (e = Math.max(e, t.width(i, o)));
  return Math.ceil(e);
}
function HT(s, t, e) {
  const n = e === "ask" ? s.outcome(t) : null;
  return [...s.labels(t).map((o) => [o, Zt.label]), ...s.details(t).map((o) => [o, Zt.detail]), ...n !== null ? [[n, Zt.outcome]] : [], ...s.kindOf(t) === "work" && s.unasked(t) ? [[An, Zt.detail]] : []];
}
const ad = { shares: [1, 0.85, 0.72, 0.6, 0.5, 0.42], gain: 1.08 };
function BT(s, t, e) {
  const n = { ask: 0, work: 0, risk: 0 }, o = { ask: 0, work: 0, risk: 0 };
  for (const a of qr) {
    const l = s.ids(a);
    if (l.length === 0) continue;
    const c = Math.max(...l.map((h) => GT(s, h, a, t))) - no(a);
    o[a] = Math.max(...l.map((h) => FT(HT(s, h, a), t))), n[a] = Math.ceil(Math.max(o[a], c * e)) + no(a);
  }
  const i = n.ask - no("ask"), r = Math.max(0, ...s.asks.map((a) => {
    const l = s.outcome(a);
    return l === null ? 0 : we(l, Zt.outcome, i, t).length;
  }));
  return { width: n, floor: o, outcomeLines: r };
}
function VT(s, t, e, n, o, i, r, a) {
  const l = Yg(e), c = i - no(e), h = ZT(s, t, c, a);
  let u = Mt.padY + h * Mt.line;
  const d = s.details(t).map((m) => {
    const y = we(m, Zt.detail, c, a).length, $ = { text: m, top: u, lines: y };
    return u += y * Mt.line, $;
  }), f = e === "ask" ? r : 0, p = u;
  u += f * Mt.line;
  const g = u + Mt.padY, b = Yr(e) ? { x: Mt.glyphLeft + Mt.glyph / 2, y: Mt.padY + Mt.line / 2 } : null;
  return { id: t, section: e, rect: { x: n, y: o, width: i, height: g }, textX: l, textWidth: c, labelLines: h, details: d, outcomeTop: p, outcomeLines: f, glyph: b };
}
function Wi(s, t, e, n, o, i, r, a) {
  let l = n;
  return s.ids(t).forEach((c, h) => {
    h > 0 && (l += Mt.gap);
    const u = VT(s, c, t, e, l, o, i, r);
    a.set(c, u), l += u.rect.height;
  }), l;
}
function ld(s, t, e, n) {
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const r of s) i.set(t(r), [...i.get(t(r)) ?? [], r]);
  for (const [r, a] of i) {
    const l = n(r);
    if (!l) continue;
    const c = [...a].sort((f, p) => e(f) - e(p)), h = c.length, u = h > 1 ? Math.min(Sl.spread, Math.max(0, l.height - 2 * Sl.inset) / (h - 1)) : 0, d = l.y + l.height / 2;
    c.forEach((f, p) => o.set(f.id, d + (p - (h - 1) / 2) * u));
  }
  return o;
}
function UT(s, t, e) {
  const n = (e.x - t.x) / 2, o = [t, { x: t.x + n, y: t.y }, { x: e.x - n, y: e.y }, e], i = rc([o], Sl.samples), r = new jn(i), a = r.at(0.5);
  return { id: s.id, ask: s.ask, work: s.work, segments: [o], points: i, quarter: r.at(0.25).point, mid: a.point, angle: a.angle * 180 / Math.PI };
}
function XT(s, t) {
  const e = (a) => t.get(a)?.rect, n = (a) => {
    const l = e(a);
    return l ? l.y + l.height / 2 : 0;
  }, o = ld(s.links, (a) => a.ask, (a) => n(a.work), e), i = ld(s.links, (a) => a.work, (a) => o.get(a.id) ?? n(a.ask), e), r = /* @__PURE__ */ new Map();
  for (const a of s.links) {
    const l = e(a.ask), c = e(a.work);
    !l || !c || r.set(a.id, UT(a, { x: l.x + l.width, y: o.get(a.id) ?? n(a.ask) }, { x: c.x, y: i.get(a.id) ?? n(a.work) }));
  }
  return r;
}
function* YT(s) {
  for (const t of [...s.asks, ...s.work, ...s.risks]) {
    for (const n of s.labels(t)) yield [n, Zt.label];
    for (const n of s.details(t)) yield [n, Zt.detail];
    const e = s.kindOf(t) === "ask" ? s.outcome(t) : null;
    e !== null && (yield [e, Zt.outcome]);
  }
  yield [An, Zt.detail];
}
function cd(s, t, e, n = 1) {
  const { model: o, measure: i } = s;
  Ns(i, YT(o));
  const r = BT(o, i, n), a = o.calloutTargets(), l = (q) => WT(a.get(q) ?? [], i), c = l("ask"), h = l("work"), u = l("risk"), d = o.work.length > 0, f = o.risks.length > 0, p = t === "below" && f ? r.floor.risk + no("risk") - (r.width.ask + (d ? Mt.links + r.width.work : 0)) : 0, g = r.width.ask + (p > 0 && !d ? p : 0), b = r.width.work + (p > 0 && d ? p : 0), m = c, y = m + g + Mt.links, $ = d ? y + b : m + g, v = 0, w = v + Mt.tally, k = w + Mt.header, E = /* @__PURE__ */ new Map(), O = /* @__PURE__ */ new Map(), R = /* @__PURE__ */ new Map(), T = Wi(o, "ask", m, k, g, r.outcomeLines, i, E), z = d ? Wi(o, "work", y, k, b, r.outcomeLines, i, E) : k, P = (q, rt, Q, lt) => O.set(q, { section: q, text: NT[q], x: rt + Yg(q), y: Q, width: lt });
  P("ask", m, w, g), R.set("ask", { x: m, y: k, width: g, height: T - k }), d && (P("work", y, w, b), R.set("work", { x: y, y: k, width: b, height: z - k }));
  let W, N;
  if (t === "beside") {
    const q = (d ? $ + h : $) + Mt.beside, rt = r.width.risk;
    let Q = k;
    f && (Q = Wi(o, "risk", q, k, rt, 0, i, E), P("risk", q, w, rt), R.set("risk", { x: q, y: k, width: rt, height: Q - k })), W = f ? q + rt + u : $ + h, N = Math.max(T, z, Q);
  } else {
    const q = Math.max(T, z);
    let rt = q;
    if (f) {
      const Q = q + Mt.gap, lt = $ - m;
      rt = Wi(o, "risk", m, Q + Mt.header, lt, 0, i, E), P("risk", m, Q, lt), R.set("risk", { x: m, y: Q + Mt.header, width: lt, height: rt - Q - Mt.header });
    }
    W = $ + Math.max(d ? h : 0, f ? u : 0), N = rt;
  }
  const ot = Math.max(0, ...s.tallies.map((q) => Kg(q, i)));
  W = Math.max(W, m + ot);
  const U = d ? { x: m + g, y: k, width: Mt.links, height: Math.max(T, z) - k } : null;
  return {
    arrangement: t,
    aspect: e,
    share: n,
    items: E,
    links: XT(o, E),
    headers: O,
    columns: R,
    tally: { x: m, y: v, width: ot, height: Zt.tally.line },
    gap: U,
    bounds: { x: 0, y: 0, width: W, height: N }
  };
}
function qT(s, t) {
  return { width: Math.max(1, ht.height * s - 2 * ht.pad), height: Math.max(1, ht.height - 2 * ht.pad - t) };
}
function KT(s, t) {
  const e = Ol(t), n = s.model.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), o = qT(e, fn(n, ht.height * e, s.measure)), i = s.model.risks.length > 0 ? ["below", "beside"] : ["below"];
  let r = null;
  for (const a of ad.shares) {
    let l = null;
    for (const h of i) {
      const u = cd(s, h, e, a), d = kl(u.bounds, o);
      (!l || d > l.score * (1 + 1e-9)) && (l = { layout: u, score: d });
    }
    if (!l) continue;
    const c = Math.min(l.score, ht.maxScale);
    (!r || c > r.zoom * ad.gain) && (r = { layout: l.layout, zoom: c });
  }
  return r?.layout ?? cd(s, "below", e);
}
const JT = { done: "done", partly: "partly done", "not-done": "not done", changed: "done differently", dropped: "dropped" };
function Ta(s, t) {
  return s.objects.get(t)?.label ?? t;
}
function QT(s, t, e) {
  const n = s.link(t);
  return n ? `${Ta(e, n.ask)} → ${Ta(e, n.work)}` : Ta(e, t);
}
function zc(s, t) {
  const e = s.definition(t), n = {};
  return e?.note !== void 0 && (n.note = e.note), e?.ref !== void 0 && (n.ref = e.ref), e?.data !== void 0 && (n.data = e.data), n;
}
function Jg(s, t, e) {
  return s.risksAbout(t).filter((n) => e.drawn.has(n)).map((n) => ({ role: "has-risk", id: n, label: e.label(n) }));
}
function Cc(s) {
  return s.map((t) => `Detail: ${t}`);
}
function t_(s, t, e) {
  return (e.lasting.results.get(t) ?? null) !== null ? s.outcome(t) : null;
}
function e_(s, t, e, n) {
  const o = n.lasting.results.get(t) ?? null, i = t_(s, t, n), r = s.details(t), a = s.linksOfAsk(t).filter((c) => e.drawn.has(c.work)).map((c) => ({ role: "answered-by", id: c.work, label: e.label(c.work), via: c.id }));
  a.push(...Jg(s, t, e));
  const l = [`Result: ${o === null ? "not judged yet" : JT[o]}.`, ...i !== null ? [`Outcome: ${i}`] : [], ...Cc(r)];
  return { type: "ask", noun: "Asked item", ...zc(s, t), extra: { details: r, result: o, outcome: i }, inline: l, relations: a };
}
function s_(s, t, e) {
  const n = s.details(t), o = s.linksOfWork(t).filter((r) => e.drawn.has(r.ask)).map((r) => ({ role: "answers", id: r.ask, label: e.label(r.ask), via: r.id }));
  o.push(...Jg(s, t, e));
  const i = [...s.unasked(t) ? ["Not asked for."] : [], ...Cc(n)];
  return { type: "work", noun: "Work item", ...zc(s, t), extra: { details: n, answers: [...s.workItem(t)?.answers ?? []] }, inline: i, relations: o };
}
function n_(s, t, e) {
  const n = s.details(t), o = s.level(t), i = s.about(t).filter((a) => e.drawn.has(a)).map((a) => ({ role: "about", id: a, label: e.label(a) })), r = [...o !== null ? [`Level: ${o}.`] : [], ...Cc(n)];
  return { type: "risk", noun: "Risk", ...zc(s, t), extra: { details: n, level: o, about: [...s.risk(t)?.about ?? []] }, inline: r, relations: i };
}
function o_(s, t, e) {
  const n = s.link(t);
  if (!n) return;
  const o = [];
  e.drawn.has(n.ask) && o.push({ role: "from", id: n.ask, label: e.label(n.ask) }), e.drawn.has(n.work) && o.push({ role: "to", id: n.work, label: e.label(n.work) });
  const i = o.length > 0 ? [o.map((r) => `${r.role === "from" ? "From" : "To"}: ${r.label}.`).join(" ")] : [];
  return { type: "link", noun: "Link", extra: { from: n.ask, to: n.work }, told: ["from", "to"], relations: o, sentences: i };
}
function i_(s, t) {
  return [...s.asks, ...s.work, ...s.risks, ...s.links.map((e) => e.id)].filter((e) => t.has(e));
}
function r_(s) {
  const t = s.model;
  return {
    state: (e) => s.state(e),
    order: (e) => i_(t, e),
    label: (e, n) => QT(t, e, n),
    lead: (e) => `Checklist at this step: ${s.state(e).moment.tally.text}.`,
    facts: (e, n) => {
      const o = n.state;
      switch (t.kindOf(e)) {
        case "ask":
          return e_(t, e, n, o);
        case "work":
          return s_(t, e, n);
        case "risk":
          return n_(t, e, n);
        case "link":
          return o_(t, e, n);
        default:
          return;
      }
    }
  };
}
function a_(s, t, e) {
  const n = s.state(Math.max(-1, Math.min(s.stepCount - 1, e.step))), o = [];
  for (const [i, r] of t.links) n.drawn.has(i) && o.push({ id: i, form: "line", points: r.points, areas: [] });
  for (const [i, r] of t.items) n.drawn.has(i) && o.push({ id: i, form: "body", rect: r.rect, radius: Mt.radius });
  return o;
}
const l_ = ["none", "done", "partly", "changed", "dropped", "not-done"], Ms = 6.5, Wo = 2.5;
function wn(s, t, e, n) {
  return x(s, "path", { d: e, class: n }, t);
}
function gn(s, t, e) {
  return x(s, "rect", { x: -Ms, y: -Ms, width: 2 * Ms, height: 2 * Ms, rx: Wo, class: e }, t);
}
function Qg(s, t) {
  const e = x(s, "g", { class: `rv-cl-result rv-cl-result-${t}` });
  switch (t) {
    case "none":
      gn(s, e, "rv-cl-box-empty");
      break;
    case "done":
      gn(s, e, "rv-cl-box"), wn(s, e, "M-3.4 0.2-1 2.7 3.5-2.5", "rv-cl-ink");
      break;
    case "partly":
      gn(s, e, "rv-cl-box"), wn(s, e, `M${String(-Ms)} ${String(-Ms)}V${String(Ms - Wo)}A${String(Wo)} ${String(Wo)} 0 0 0 ${String(-Ms + Wo)} ${String(Ms)}H${String(Ms)}Z`, "rv-cl-ink-fill"), gn(s, e, "rv-cl-box-line");
      break;
    case "changed":
      gn(s, e, "rv-cl-box"), wn(s, e, "M-2.8 3.4V0.6Q-2.8-1.9-0.3-1.9H3.2M1.1-4 3.3-1.9 1.1 0.2", "rv-cl-ink");
      break;
    case "dropped":
      gn(s, e, "rv-cl-box"), wn(s, e, "M-3.2 3.2 3.2-3.2", "rv-cl-mid");
      break;
    case "not-done":
      gn(s, e, "rv-cl-box-accent"), wn(s, e, "M-2.8-2.8 2.8 2.8M2.8-2.8-2.8 2.8", "rv-cl-paper");
      break;
  }
  return e;
}
const _a = { gap: 4.6, below: 10.6, r: 1.35 };
function c_(s, t) {
  const e = x(s, "g", { class: "rv-cl-risk" });
  wn(s, e, "M0-6.6 7.2 5.8H-7.2Z", "rv-cl-triangle"), wn(s, e, "M0-2.2V1.4", "rv-cl-ink"), x(s, "circle", { cx: 0, cy: 3.6, r: 0.95, class: "rv-cl-ink-fill" }, e);
  const n = t === "high" ? 3 : t === "medium" ? 2 : t === "low" ? 1 : 0;
  for (let o = 0; o < n; o++) x(s, "circle", { cx: (o - (n - 1) / 2) * _a.gap, cy: _a.below, r: _a.r, class: "rv-cl-ink-fill" }, e);
  return e;
}
const Un = { item: 6, glyph: 9, text: 3, far: 4e3, clear: 2 }, hd = { item: 10, link: 8 }, ud = 9, h_ = bn.glyph / 13;
class u_ {
  constructor(t, e, n, o, i, r) {
    this.box = n, this.env = i;
    const a = n.rect, l = Ot(0, 0, a.width, a.height, Mt.radius);
    this.root = x(t, "g", { class: `rv-cl-item rv-cl-${n.section}`, "data-id": n.id, transform: ne(a.x, a.y) }, e), this.rings = new ye(t, x(t, "g", {}, this.root)), this.fill = x(t, "path", { class: "rv-body", d: l }, this.root), this.hatch = n.section === "work" ? x(t, "path", { class: "rv-hatch-fill", d: l, fill: r }, this.root) : null;
    for (let u = 0; u < 2; u++) this.outlines.push({ el: x(t, "path", { class: "rv-outline", d: l }, this.root), mark: void 0 });
    const c = x(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Ht(t, c, "rv-label", Zt.label, i.measure)), this.notAsked = n.section === "work" && o.unasked(n.id) ? this.labels.map(() => x(t, "text", { class: "rv-cl-detail" }, this.root)) : [];
    for (const u of this.notAsked) fi(u, An);
    for (const u of n.details)
      new Ht(t, this.root, "rv-cl-detail", Zt.detail, i.measure).set(u.text, { x: n.textX, y: u.top, anchor: "start", width: n.textWidth + 1, line: Mt.line });
    const h = n.section === "ask" ? o.outcome(n.id) : null;
    if (this.outcome = h !== null ? new Ht(t, this.root, "rv-cl-detail rv-cl-outcome", Zt.outcome, i.measure) : null, this.outcome?.set(h, { x: n.textX, y: n.outcomeTop, anchor: "start", width: n.textWidth + 1, line: Mt.line }), this.result = n.section === "ask" ? new le(t, this.root, l_, (u, d) => ({ element: Qg(u, d), dots: [] })) : null, n.section === "risk" && n.glyph) {
      const u = c_(t, o.level(n.id));
      C(u, "transform", ne(n.glyph.x, n.glyph.y)), this.root.appendChild(u);
    }
    this.status = n.section === "work" ? new le(t, this.root, Ve, (u, d) => d === "idle" ? null : js(u, d)) : null, this.mark = new le(t, this.root, He, (u, d) => ({ element: Be(u, d), dots: [] })), this.badge = new rs(t, this.root, i);
  }
  box;
  env;
  root;
  rings;
  fill;
  hatch;
  outlines = [];
  labels;
  notAsked;
  outcome;
  result;
  status;
  mark;
  badge;
  shown = 0;
  get rect() {
    return this.box.rect;
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: e } = this.box.rect, n = [this.mark.cover(Tt.mark, t, e), this.badge.cover(t, e)];
    return this.status && n.push(this.status.cover((o) => o === "idle" ? null : Tt.status(o), t, e)), n.filter((o) => o !== null);
  }
  draw(t, e, n) {
    const o = t.visible * qt(t);
    if (this.shown = o, I(this.root, o), o <= 0) return;
    const i = this.box, r = i.rect.width, a = i.rect.height, l = kt(t.status, "off"), c = kt(t.mark, "removed");
    I(this.fill, 1 - l), this.hatch && I(this.hatch, kt(t.status, "error")), vt(t.mark).forEach(([u, d], f) => {
      const p = this.outlines[f];
      p && (p.mark !== u && (p.mark = u, C(p.el, "class", `rv-outline${u ? ` rv-m-${u}` : ""}`)), I(p.el, d));
    });
    const h = l > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(l * 100)}%, var(--rv-text))` : null;
    vt(t.label).forEach(([u, d], f) => {
      const p = this.labels[f];
      if (!p) return;
      p.set(u, { x: i.textX, y: Mt.padY, anchor: "start", width: i.textWidth + 1, line: Mt.line }), p.opacity(d), p.strike(c), p.fill(h);
      const g = this.notAsked[f];
      g && this.placeNotAsked(g, p, d);
    }), this.outcome && e && this.outcome.opacity(e.outcome), this.result && i.glyph && e && this.result.draw(se(e.from ?? "none", e.to ?? "none", e.p), { x: i.glyph.x, y: i.glyph.y, scale: 1 }, 0), this.status?.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: a, scale: 1 }, 0), this.badge.draw(t.badge, { x: r, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (u) => ({ d: Ot(-u, -u, r + 2 * u, a + 2 * u, Mt.radius + u) }));
  }
  placeNotAsked(t, e, n) {
    I(t, n);
    const o = e.lineWidths(), i = Math.max(1, e.lineCount()), r = o[o.length - 1] ?? 0, a = this.env.measure.width(An, Zt.detail), l = r + Mt.notAskedGap + a <= this.box.textWidth + 1, c = l ? i - 1 : i;
    C(t, "x", this.box.textX + (l ? r + Mt.notAskedGap : 0)), C(t, "y", Mt.padY + c * Mt.line + Mt.line / 2 + Re(Zt.detail.size));
  }
  badgeRect(t) {
    if (t === null) return null;
    const e = Kt(t, this.env.measure), n = this.box.rect;
    return { x: n.x + n.width + 8 - e, y: n.y - ud - 1, width: e, height: 2 * ud + 2 };
  }
  cornerRects() {
    const t = this.box.rect, e = Un.glyph, n = [{ x: t.x - e, y: t.y + t.height - e, width: 2 * e, height: 2 * e }];
    return this.box.section === "work" && n.push({ x: t.x - e, y: t.y - e, width: 2 * e, height: 2 * e }), n;
  }
}
class d_ {
  constructor(t, e, n) {
    this.doc = t, this.route = n;
    const [o] = n.segments;
    this.d = o ? `M${M(o[0].x)} ${M(o[0].y)}C${M(o[1].x)} ${M(o[1].y)} ${M(o[2].x)} ${M(o[2].y)} ${M(o[3].x)} ${M(o[3].y)}` : "", this.root = x(t, "g", { class: "rv-edge rv-cl-link", "data-id": n.id }, e), this.ringLayer = x(t, "g", {}, this.root);
    for (let i = 0; i < 2; i++) this.lines.push({ el: x(t, "path", { class: "rv-edge-line rv-s-sync", d: this.d }, this.root), mark: void 0 });
    this.mark = new le(t, this.root, He, (i, r) => ({ element: Be(i, r), dots: [] }));
  }
  doc;
  route;
  root;
  ringLayer;
  rings = [];
  lines = [];
  mark;
  d;
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const t = this.mark.cover(Tt.mark);
    return t ? [t] : [];
  }
  draw(t) {
    const e = t.visible * qt(t);
    if (this.shown = e, I(this.root, e), e <= 0) return;
    vt(t.mark).forEach(([i, r], a) => {
      const l = this.lines[a];
      l && (l.mark !== i && (l.mark = i, C(l.el, "class", `rv-edge-line rv-s-sync${i ? ` rv-m-${i}` : ""}`)), I(l.el, r));
    });
    const n = this.route.quarter;
    for (this.mark.draw(t.mark, { x: n.x, y: n.y, scale: Ye.glyphScale }, 0); this.rings.length < t.pulses.length; ) this.rings.push(x(this.doc, "path", { class: "rv-halo-line", d: this.d }, this.ringLayer));
    const o = Ye.halo;
    this.rings.forEach((i, r) => {
      const a = t.pulses[r];
      if (!a) {
        I(i, 0);
        return;
      }
      C(i, "style", `stroke-width: ${M(a.still ? o.still : o.start + o.grow * a.phase)}px`), I(i, (a.still ? o.alphaStill : o.alpha * (1 - a.phase)) * a.opacity);
    });
  }
}
class f_ {
  constructor(t, e, n, o) {
    this.box = n, this.root = x(t, "text", { class: "rv-cl-header", x: n.x, y: n.y + Mt.header / 2 + Re(Zt.header.size) }, e), fi(this.root, n.text), this.width = o.measure.width(n.text, Zt.header);
  }
  box;
  root;
  width;
  rect() {
    return { x: this.box.x, y: this.box.y, width: this.width, height: Mt.header };
  }
  draw(t) {
    I(this.root, t);
  }
}
class dd {
  constructor(t, e, n) {
    this.doc = t, this.env = n, this.root = x(t, "g", { class: "rv-cl-tally-line" }, e);
  }
  doc;
  env;
  root;
  text = null;
  show(t, e) {
    if (I(this.root, e), e <= 0 || t.text === this.text) return;
    for (this.text = t.text; this.root.firstChild; ) this.root.firstChild.remove();
    const n = Zt.tally.line / 2;
    for (const o of qg(t, this.env.measure)) {
      if (o.kind === "text") {
        const r = x(this.doc, "text", { class: "rv-cl-tally", x: o.x, y: n + Re(Zt.tally.size) }, this.root);
        r.textContent = o.text;
        continue;
      }
      const i = Qg(this.doc, o.key ?? "none");
      C(i, "transform", ne(o.x + o.width / 2, n, h_)), this.root.appendChild(i);
    }
  }
}
class p_ {
  root;
  lines;
  constructor(t, e, n, o) {
    this.root = x(t, "g", { class: "rv-cl-tally-view", transform: ne(n.x, n.y) }, e), this.lines = [new dd(t, this.root, o), new dd(t, this.root, o)];
  }
  draw(t) {
    const [e, n] = this.lines;
    if (t.from.text === t.to.text || t.p >= 1) {
      e.show(t.to, 0), n.show(t.to, 1);
      return;
    }
    e.show(t.from, 1 - t.p), n.show(t.to, t.p);
  }
}
function g_(s) {
  let t = 1 / 0, e = 1 / 0, n = -1 / 0, o = -1 / 0;
  for (const i of s)
    t = Math.min(t, i.x), e = Math.min(e, i.y), n = Math.max(n, i.x), o = Math.max(o, i.y);
  return Number.isFinite(t) ? { x: t, y: e, width: n - t, height: o - e } : { x: 0, y: 0, width: 0, height: 0 };
}
class m_ {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document;
    this.model = t.model, this.aspect = Ol(e.aspect), this.layout = KT({ model: t.model, measure: e.measure, tallies: t.tallies() }, this.aspect), this.element = x(n, "g", { class: "rv-scene rv-checklist" });
    const o = x(n, "defs", {}, this.element), i = `${e.idPrefix}-hatch`;
    this.pattern = x(n, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world);
    const r = x(n, "g", {}, this.content), a = x(n, "g", {}, this.content), l = x(n, "g", {}, this.content);
    this.tally = new p_(n, r, this.layout.tally, e);
    for (const [c, h] of this.layout.headers) this.headers.set(c, new f_(n, r, h, e));
    for (const [c, h] of this.layout.links) this.links.set(c, new d_(n, a, h));
    for (const [c, h] of this.layout.items) this.items.set(c, new u_(n, l, h, this.model, e, `url(#${i})`));
  }
  engine;
  env;
  element;
  world;
  content;
  layout;
  model;
  aspect;
  items = /* @__PURE__ */ new Map();
  links = /* @__PURE__ */ new Map();
  headers = /* @__PURE__ */ new Map();
  tally;
  pattern;
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  fits(t) {
    return Ol(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  rectOf(t) {
    const e = this.layout.items.get(t);
    if (e) return gt(e.rect, hd.item);
    const n = this.layout.links.get(t);
    return n ? gt(g_(n.points), hd.link) : void 0;
  }
  bounds(t, e) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && n.push(i);
    }
    return n.length === 0 ? this.bounds({ kind: "all" }, e) : { rect: ie(n), scale: 1 };
  }
  anchor(t) {
    const e = this.layout.items.get(t);
    if (e) return e.rect;
    const n = this.layout.links.get(t);
    return n ? { x: n.mid.x - 1, y: n.mid.y - 1, width: 2, height: 2 } : void 0;
  }
  obstacles(t) {
    const e = this.obstacleCache.get(t);
    if (e) return e;
    const n = this.state(t), o = [], i = [];
    for (const [a, l] of this.items) {
      if (!n.drawn.has(a)) continue;
      o.push(gt(l.rect, Un.item));
      const c = l.badgeRect(n.objects.get(a)?.badge ?? null);
      c && o.push(gt(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.headers) this.model.ids(a).some((c) => n.drawn.has(c)) && o.push(gt(l.rect(), Un.text));
    o.push(gt({ ...this.layout.tally, width: Kg(n.moment.tally, this.env.measure) }, Un.text));
    for (const [a, l] of this.layout.links) n.drawn.has(a) && i.push(l.points);
    this.layout.gap && o.push(this.layout.gap), o.push(...this.sideRects());
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  sideRects() {
    const t = [], e = this.layout.arrangement === "below" ? this.layout.columns.get("risk") : void 0;
    for (const [n, o] of this.layout.columns) {
      const i = Un.far, r = Un.clear;
      t.push({ x: o.x, y: o.y - i, width: o.width, height: i - r });
      const l = e !== void 0 && n !== "risk" ? e.y - Mt.header - r : o.y + o.height + i, c = o.y + o.height + r;
      l > c && t.push({ x: o.x, y: c, width: o.width, height: l - c });
    }
    return t;
  }
  draw(t, e) {
    Math.abs(e.zoom - this.zoom) < 2e-3 || (this.zoom = e.zoom, C(this.pattern, "patternTransform", `scale(${M(1 / Math.max(0.05, e.zoom))}) rotate(45)`)), this.tally.draw(t.tally);
    for (const [n, o] of this.headers) o.draw(t.headers[n]);
    for (const [n, o] of this.links) {
      const i = t.objects.get(n);
      i && o.draw(i);
    }
    for (const [n, o] of this.items) {
      const i = t.objects.get(n);
      i && o.draw(i, t.results.get(n), t.busyPhase);
    }
  }
  covers() {
    const t = [];
    for (const e of this.links.values()) t.push(...e.covers());
    for (const e of this.items.values()) t.push(...e.covers());
    return t;
  }
  shapes(t) {
    return a_(this.engine, this.layout, t);
  }
  calloutSide(t) {
    const e = this.layout.items.get(t)?.section;
    return e === void 0 ? null : e === "ask" ? "left" : "right";
  }
  destroy() {
    this.element.remove();
  }
}
class b_ {
  constructor(t) {
    this.scene = t, this.model = new Rc(t), this.machine = new We(this.model.index, t.steps, Vg(this.model)), this.selection = r_(this);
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
  tallies() {
    return this.machine.states.map((t) => t.moment.tally);
  }
  seeds(t) {
    return this.machine.seeds(t);
  }
  frame(t, e, n, o) {
    return t < 0 ? od(this.model, this.machine, -1, 0, o, !1) : jT(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return od(this.model, this.machine, t, e, n, !0);
  }
  createView(t) {
    return new m_(this, t);
  }
}
function Di(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function v_(s) {
  const t = {
    version: 1,
    template: "checklist",
    title: s.title,
    asks: s.asks.map((e) => Di({ ...e })),
    work: (s.work ?? []).map((e) => Di({ ...e, answers: e.answers ?? [] })),
    risks: (s.risks ?? []).map((e) => Di({ ...e, about: e.about ?? [] })),
    steps: s.steps.map((e) => Di({ ...e }))
  };
  return s.id !== void 0 && (t.id = s.id), s.summary !== void 0 && (t.summary = s.summary), t;
}
const tm = (s) => Jt().min(1).max(s), em = Jt().meta({ enum: [...Ar] }), Ac = yt(tm(Ge.detail.hard)).max(Ge.details.hard).optional().describe("One to three short lines on what was asked or what the item is, drawn under the label from the start"), Ic = be().optional().describe('true: not drawn until a step lists it in "show"'), w_ = {
  note: oe.note,
  ref: yt(sc).max(et.refEntries.hard).optional(),
  data: nc.optional()
}, y_ = Nt({
  id: Vt,
  label: re.describe("The ask in a few words"),
  details: Ac,
  result: em.optional().describe('How the work answered it: done, partly, not-done, changed or dropped. Leave it out so that a step ticks it with "check"'),
  outcome: tm(Ge.outcome.hard).optional().describe("One short line on how the work answered the ask, drawn only while the ask has a result"),
  hidden: Ic,
  ...w_,
  change: lo().optional().meta({ not: {}, description: "Not allowed: an ask's result says what the work did" })
}), x_ = Nt({
  id: Vt,
  label: re.describe("What the agent built or changed"),
  details: Ac,
  answers: yt(fe).max(Ge.answers.hard).optional().describe("Ids of the asks this work answers; none for work nobody asked for"),
  hidden: Ic,
  ...oe,
  change: oe.change.describe("Only for work that changed or removed something that existed before; leave it out on new work")
}), k_ = Nt({
  id: Vt,
  label: re.describe("What could still go wrong"),
  details: Ac,
  level: Jt().meta({ enum: [...Ir] }).optional().describe("low, medium or high"),
  about: yt(fe).max(Ge.about.hard).optional().describe("Ids of the asks and work items the risk concerns. Not drawn"),
  hidden: Ic,
  ...oe
}), $_ = {
  asks: yt(y_).min(1).max(Ge.asks.hard).describe("What the person asked for, in the order they asked"),
  work: yt(x_).max(Ge.work.hard).optional().describe("What the agent did"),
  risks: yt(k_).max(Ge.risks.hard).optional().describe("What is still open or could go wrong")
}, M_ = {
  check: Qs(fe, em.nullable()).optional().describe("Map from ask id to its result at this step, or null to return the ask to the result of its definition")
}, S_ = cn("checklist", $_, M_), O_ = `
.rv-root .rv-cl-box { fill: var(--rv-surface); stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-cl-box-line { fill: none; stroke: var(--rv-text); stroke-width: 1.5; }
.rv-root .rv-cl-box-empty { fill: var(--rv-surface); stroke: var(--rv-mid); stroke-width: 1.4; }
.rv-root .rv-cl-box-accent { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1.5; }
.rv-root .rv-cl-ink { fill: none; stroke: var(--rv-text); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-cl-ink-fill { fill: var(--rv-text); stroke: none; }
.rv-root .rv-cl-mid { fill: none; stroke: var(--rv-mid); stroke-width: 1.6; stroke-linecap: round; }
.rv-root .rv-cl-paper { fill: none; stroke: var(--rv-surface); stroke-width: 1.7; stroke-linecap: round; }
.rv-root .rv-cl-triangle { fill: var(--rv-surface); stroke: var(--rv-text); stroke-width: 1.5; stroke-linejoin: round; }
.rv-root .rv-cl-detail { fill: var(--rv-text-2); font-size: ${String(Zt.detail.size)}px; font-weight: ${String(Zt.detail.weight)}; }
.rv-root .rv-cl-outcome, .rv-root .rv-cl-outcome tspan { font-style: italic; }
.rv-root .rv-cl-header { fill: var(--rv-text-2); font-size: ${String(Zt.header.size)}px; font-weight: ${String(Zt.header.weight)}; }
.rv-root .rv-cl-tally { fill: var(--rv-text); font-size: ${String(Zt.tally.size)}px; font-weight: ${String(Zt.tally.weight)}; }
`, E_ = hn({
  name: "checklist",
  summary: "What the person asked for set against what the agent did: each ask ticked with its result (done, partly, not done, done differently, dropped), the work linked to the asks it answers, work nobody asked for, and the risks still open, under a running tally; for the end of a piece of work whose request had several parts. Not for how the built thing works (flow, sequence, states), which files changed (tree) or what changed in them (code), or a number before and after (chart).",
  example: "checklist-order-emails.json",
  schema: S_,
  css: O_,
  normalise: v_,
  check: IT,
  size: (s) => $T(s),
  engine: (s) => new b_(s)
});
function sm(s, t = 0) {
  const e = s.map((i, r) => r).sort((i, r) => s[i].left - s[r].left || i - r), n = [], o = new Array(s.length).fill(0);
  for (const i of e) {
    const r = s[i];
    let a = 0;
    for (; a < n.length && n[a].some((l) => r.left < l.right + t && l.left < r.right + t); ) a++;
    a === n.length && n.push([]), n[a].push(r), o[i] = a;
  }
  return o;
}
function ii(s) {
  return s.length === 0 ? 0 : Math.max(...s) + 1;
}
function ri(s) {
  return [...s].length;
}
const El = 10n;
function ai(s) {
  return El ** BigInt(Math.max(0, s));
}
function po(s) {
  const t = en(s), e = t.startsWith("-"), n = e ? t.slice(1) : t, [o = "0", i = ""] = n.split("."), r = BigInt(`${o}${i}`);
  return { int: e ? -r : r, scale: i.length };
}
function fd(s) {
  return po(s).scale;
}
function Pc(s, t) {
  const e = Math.max(s.scale, t.scale);
  return [s.int * ai(e - s.scale), t.int * ai(e - t.scale), e];
}
function T_(s, t) {
  const [e, n] = Pc(s, t);
  return e < n ? -1 : e > n ? 1 : 0;
}
function __(s, t) {
  const [e, n, o] = Pc(s, t);
  return { int: e - n, scale: o };
}
function li(s, t) {
  return { int: s.int * t, scale: s.scale };
}
function R_(s, t) {
  const [e, n] = Pc(s, t);
  if (n <= 0n) return 0n;
  const o = e / n;
  return o * n < e ? o + 1n : o;
}
function nm(s, t) {
  if (s.scale <= t) return s;
  const e = ai(s.scale - t), n = s.int < 0n, o = n ? -s.int : s.int;
  let i = o / e;
  return o % e * 2n >= e && (i += 1n), { int: n ? -i : i, scale: t };
}
function ci(s, t) {
  let e = s.int, n = s.scale;
  for (; n > 0 && e % El === 0n; )
    e /= El, n--;
  t !== void 0 && t > n && (e *= ai(t - n), n = t);
  const o = e < 0n, i = (o ? -e : e).toString().padStart(n + 1, "0"), r = i.slice(0, i.length - n), a = n > 0 ? `.${i.slice(i.length - n)}` : "";
  return `${o ? "-" : ""}${r}${a}`;
}
function Uo(s) {
  return Number(ci(s));
}
function me(s) {
  return en(s);
}
function om(s, t) {
  const e = po(s), n = po(t);
  return nm(__(n, e), Math.min(3, Math.max(e.scale, n.scale)));
}
function z_(s, t) {
  return Uo(om(s, t));
}
function rn(s, t, e) {
  return `${ci(om(s, t))} ${e}`;
}
function C_(s, t) {
  const e = 10 ** t, n = Math.floor(s * e + 0.5 + 1e-9);
  return ci({ int: BigInt(n), scale: t });
}
function A_(s) {
  if (s === void 0) return null;
  const t = /^(\d\d):(\d\d)$/.exec(s);
  return t ? Number(t[1]) * 60 + Number(t[2]) : null;
}
const Ra = 86400;
function im(s) {
  return s === "h" ? 3600 : 60;
}
function Lc(s, t) {
  const e = (s % Ra + Ra) % Ra, n = Math.floor(e / 3600), o = Math.floor(e % 3600 / 60), i = e % 60, r = (a) => String(a).padStart(2, "0");
  return t ? `${r(n)}:${r(o)}:${r(i)}` : `${r(n)}:${r(o)}`;
}
function rm(s, t, e) {
  const n = nm(li(t, BigInt(im(e))), 0);
  return s * 60 + Number(n.int / ai(n.scale));
}
function In(s, t, e) {
  const n = rm(s, po(t), e);
  return Lc(n, n % 60 !== 0);
}
function I_(s, t, e) {
  const n = s * 60 + Math.floor(t * im(e) + 0.5 + 1e-9);
  return Lc(n, n % 60 !== 0);
}
function P_(s, t, e) {
  if (e !== null) {
    const i = s.map((a) => rm(e, a, t)), r = i.some((a) => a % 60 !== 0);
    return i.map((a) => Lc(a, r));
  }
  const n = s.map((i) => {
    const r = ci(i), a = r.indexOf(".");
    return a < 0 ? 0 : r.length - a - 1;
  }), o = Math.max(0, ...n);
  return s.map((i, r) => {
    const a = ci(i, o);
    return r === s.length - 1 ? `${a} ${t}` : a;
  });
}
function Tl(s, t, e, n) {
  return n === null ? e !== null ? In(e, s, t) : `${me(s)} ${t}` : e !== null ? I_(e, s, t) : `${C_(s, Math.max(fd(n[0]), fd(n[1])))} ${t}`;
}
const L_ = 8n, j_ = {
  min: { steps: [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720], base: 1440 },
  h: { steps: [0.25, 0.5, 1, 2, 3, 6, 12], base: 24 }
};
function pd(s, t) {
  return t >= 0 ? { int: BigInt(s) * 10n ** BigInt(t), scale: 0 } : { int: BigInt(s), scale: -t };
}
function am(s, t) {
  return T_(li(s, L_), t) >= 0;
}
function gd(s, t, e) {
  for (let n = e; n < e + 400; n++)
    for (const o of [1, 2, 5]) {
      const i = pd(o, n), r = t === 1n ? i : li(i, t);
      if (am(r, s)) return r;
    }
  return pd(1, e + 400);
}
function N_(s, t) {
  if (t === "min" || t === "h") {
    const n = j_[t];
    for (const o of n.steps) {
      const i = po(o);
      if (am(i, s)) return i;
    }
    return gd(s, BigInt(n.base), 0);
  }
  const e = Math.floor(Math.log10(Math.max(Number.MIN_VALUE, Uo(s) / 8))) - 1;
  return gd(s, 1n, Number.isFinite(e) ? e : -30);
}
function W_(s, t, e) {
  const n = po(s), o = N_(n, t), i = R_(n, o), r = [];
  for (let l = 0n; l <= i; l++) r.push(li(o, l));
  const a = li(o, i);
  return { unit: t, max: s, step: Uo(o), end: Uo(a), ticks: r.map(Uo), labels: P_(r, t, e) };
}
const D_ = ["idle", "busy", "ok", "error", "off"], G_ = ["idle", "ok", "error", "off"], Z_ = [
  { name: "group", line: !1, hideable: !0, noun: "group", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "lane", line: !1, hideable: !1, noun: "lane", patch: { status: null, badge: !0, label: !0, sublabel: !0 } },
  { name: "span", line: !1, hideable: !0, noun: "span", patch: { status: D_, badge: !0, label: !0, sublabel: !1 } },
  { name: "event", line: !1, hideable: !0, noun: "event", patch: { status: G_, badge: !1, label: !0, sublabel: !1 } }
];
function F_(s, t) {
  return t === null ? null : s.end <= t ? "done" : s.start < t ? "running" : "pending";
}
function H_(s, t) {
  return t === null ? null : s <= t ? "done" : "pending";
}
class jc {
  constructor(t) {
    this.scene = t, this.unit = t.unit, this.clock = A_(t.clock), this.groupIds = new Set(t.groups.map((o) => o.id)), this.laneIds = new Set(t.lanes.map((o) => o.id));
    let e = 0;
    const n = (o, i) => {
      const r = !this.index.get(o.id);
      this.index.add({ ends: null, sublabel: null, hidden: !1, change: null, ...o, order: e++ }), r && i.push(o.id);
    };
    t.groups.forEach((o, i) => n({ id: o.id, type: "group", path: ["groups", i], containers: [], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: null, group: null }, this.groups)), t.lanes.forEach((o, i) => {
      const r = o.group !== void 0 && this.groupIds.has(o.group) ? o.group : null;
      n({ id: o.id, type: "lane", path: ["lanes", i], containers: r === null ? [] : [r], label: o.label, sublabel: o.sublabel ?? null, change: o.change ?? null, lane: null, group: r }, this.lanes);
    }), t.spans.forEach((o, i) => {
      const r = this.laneIds.has(o.lane) ? o.lane : null;
      n({ id: o.id, type: "span", path: ["spans", i], containers: r === null ? [] : [r], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: r, group: null }, this.spans);
    }), t.events.forEach((o, i) => {
      const r = o.lane !== void 0 && this.laneIds.has(o.lane) ? o.lane : null;
      n({ id: o.id, type: "event", path: ["events", i], containers: r === null ? [] : [r], label: o.label, hidden: o.hidden ?? !1, change: o.change ?? null, lane: r, group: null }, this.events);
    }), this.index.seal(), this.lastings = this.foldTimes(), this.max = this.computeMax();
  }
  scene;
  index = new dn(Z_);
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
    const e = this.typeOf(t);
    return e === "span" || e === "event";
  }
  laneOf(t) {
    return this.index.get(t)?.lane ?? null;
  }
  groupOf(t) {
    return this.index.get(t)?.group ?? null;
  }
  lanesOf(t) {
    return this.lanes.filter((e) => this.groupOf(e) === t);
  }
  spansOf(t) {
    return this.spans.filter((e) => this.laneOf(e) === t);
  }
  eventsOf(t) {
    return this.events.filter((e) => this.laneOf(e) === t);
  }
  lasting(t) {
    const e = this.lastings[t + 1];
    if (!e) throw new RangeError(`No step ${String(t)} in this scene.`);
    return e;
  }
  get axis() {
    return this.axisCache || (this.axisCache = W_(this.max > 0 ? this.max : 1, this.unit, this.clock)), this.axisCache;
  }
  everNow() {
    return this.lastings.some((t) => t.now !== null) || this.scene.steps.some((t) => typeof t.now == "number");
  }
  variants(t, e) {
    const n = this.index.get(t), o = /* @__PURE__ */ new Set(), i = e === "badge" ? null : n?.[e];
    typeof i == "string" && o.add(i);
    for (const r of this.scene.steps) {
      const a = r.set?.[t]?.[e];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  longest(t, e) {
    let n = null;
    for (const o of this.variants(t, e)) (n === null || [...o].length > [...n].length) && (n = o);
    return n;
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((e) => e.mark?.[t] !== void 0 && e.mark[t] !== "none");
  }
  spanTimes(t) {
    const e = [];
    for (const n of this.lastings) {
      const o = n.spans.get(t);
      o && e.push(o);
    }
    return e;
  }
  eventTimes(t) {
    const e = [];
    for (const n of this.lastings) {
      const o = n.events.get(t);
      o !== void 0 && e.push(o);
    }
    return e;
  }
  arrivals(t, e) {
    const n = [];
    for (const [o, i] of e.spans) i.end === t && n.push(o);
    for (const [o, i] of e.events) i === t && n.push(o);
    return n;
  }
  foldTimes() {
    const t = /* @__PURE__ */ new Map(), e = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
    for (const a of this.scene.spans)
      n.has(a.id) || this.index.get(a.id)?.type !== "span" || n.set(a.id, { start: a.start, end: a.end });
    for (const a of this.scene.events)
      o.has(a.id) || this.index.get(a.id)?.type !== "event" || o.set(a.id, a.time);
    for (const [a, l] of n) t.set(a, l);
    for (const [a, l] of o) e.set(a, l);
    let i = { spans: new Map(t), events: new Map(e), now: null, named: [] };
    const r = [i];
    for (const a of this.scene.steps) {
      const l = new Map(i.spans), c = new Map(i.events), h = [];
      for (const [d, f] of Object.entries(a.times ?? {})) {
        const p = this.typeOf(d);
        if (p === "span") {
          const g = l.get(d), b = n.get(d);
          if (!g || !b) continue;
          l.set(d, f === null ? b : { start: typeof f.start == "number" ? f.start : g.start, end: typeof f.end == "number" ? f.end : g.end }), h.push(d);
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
    for (const e of this.lastings) {
      for (const n of e.spans.values()) Number.isFinite(n.end) && (t = Math.max(t, n.end));
      for (const n of e.events.values()) Number.isFinite(n) && (t = Math.max(t, n));
      e.now !== null && (t = Math.max(t, e.now));
    }
    return t;
  }
}
const Ut = {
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
function B_(s, t) {
  const e = s.longest(t, "label") ?? "";
  let n = "";
  for (const i of s.spanTimes(t)) {
    const r = rn(i.start, i.end, s.unit);
    ri(r) > ri(n) && (n = r);
  }
  const o = s.longest(t, "badge");
  return `${e}  ${n}${o !== null ? ` ${o}` : ""}`;
}
function md(s, t, e) {
  const n = so(t, "ui") + Ut.pad, o = s.map((i) => i / e * Ut.axis);
  return { left: Math.min(...o) - n / 2, right: Math.max(...o) + n / 2 };
}
function V_(s, t) {
  return s.spanTimes(t).map((e) => (e.start + e.end) / 2);
}
function bd(s, t, e) {
  const n = [];
  if (t !== null) for (const o of s.spansOf(t)) n.push(md(V_(s, o), B_(s, o), e));
  for (const o of s.eventsOf(t)) n.push(md(s.eventTimes(o), s.longest(o, "label") ?? "", e));
  return ii(sm(n));
}
function U_(s) {
  let t = 0;
  for (const e of s.lanes) {
    const n = s.longest(e, "badge"), o = so(s.longest(e, "label") ?? "", "semibold") + (n !== null ? so(` ${n}`, "ui") : 0);
    t = Math.max(t, o, so(s.longest(e, "sublabel") ?? "", "ui"));
  }
  return t;
}
function X_(s) {
  const t = s.axis.end, e = U_(s) + Ut.labelExtra, n = /* @__PURE__ */ new Map();
  let o = 0;
  for (const d of s.lanes) {
    const f = bd(s, d, t), p = Ut.line * f + Ut.bar + Ut.pad;
    n.set(d, { lines: f, height: p }), o += p;
  }
  const i = bd(s, null, t), r = Ut.line + (s.everNow() ? Ut.tab : 0) + Ut.line * i + (s.eventsOf(null).length > 0 ? Ut.under : 0), a = Ut.header * s.groups.length, l = Ut.edges + e + Ut.pad + Ut.axis, c = Ut.edges + r + o + a, h = s.scene.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), u = h.length === 0 ? 0 : Math.max(...h.map(ri)) <= Ut.titleChars ? Ut.titleShort : Ut.titleLong;
  return { labelColumn: e, lanes: n, globalLines: i, above: r, groups: a, width: l, height: c, titleRoom: u, pictureWidth: l + Ut.pictureX, pictureHeight: c + Ut.pictureY + u };
}
const Co = /* @__PURE__ */ new Map(), Y_ = 64;
function q_(s) {
  const t = s.lanes.flatMap((e) => [...s.variants(e, "label"), ...s.variants(e, "sublabel")]).sort((e, n) => ri(n) - ri(e) || e.localeCompare(n)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${Ct(t)})` : "";
}
function K_(s) {
  const t = new jc(s), e = X_(t), n = 'Steps whose "camera" names a few lanes still show those readable.';
  return {
    width: e.pictureWidth,
    height: e.pictureHeight,
    narrower: `Shorten the labels, sublabels and badges of the lanes${q_(t)}: the axis keeps its length, so the label column is what makes the picture wider. ${n}`,
    lower: `Use fewer lanes or groups, shorten the labels of spans and events, or put fewer spans in one lane. ${n}`
  };
}
function J_(s) {
  const t = JSON.stringify(s), e = Co.get(t);
  if (e) return e;
  const n = K_(s);
  if (Co.size >= Y_) {
    const o = Co.keys().next().value;
    o !== void 0 && Co.delete(o);
  }
  return Co.set(t, n), n;
}
const Ee = {
  lanes: { recommended: 8, hard: 16 },
  groups: { recommended: 3, hard: 4 },
  spans: { recommended: 16, hard: 40 },
  spansPerLane: { recommended: 4, hard: 12 },
  events: { recommended: 6, hard: 16 },
  timesPerStep: { recommended: 6, hard: 40 },
  shortSpan: 100
}, Q_ = ["ms", "s", "min", "h", "d"], lm = /^([01][0-9]|2[0-3]):[0-5][0-9]$/, _l = (s) => Cs().meta({ minimum: 0 }).describe(s), tR = Nt({
  id: Vt,
  label: re,
  hidden: be().optional(),
  ...oe
}), eR = Nt({
  id: Vt,
  label: re.describe("Who does the work: a route, a worker, a job"),
  sublabel: Pn.optional(),
  group: Vt.optional().describe('Id of the group whose frame holds this lane. The lanes of one group follow each other in "lanes"'),
  ...oe
}), sR = Nt({
  id: Vt,
  label: re.describe("Names the work. The duration is drawn after it by itself"),
  lane: Vt.describe("Id of the lane that holds this span"),
  start: _l("In the scene's unit, at least 0"),
  end: _l("In the scene's unit, greater than start"),
  hidden: be().optional(),
  ...oe
}), nR = Nt({
  id: Vt,
  label: re,
  time: _l("In the scene's unit, at least 0"),
  lane: Vt.optional().describe("Id of the lane the event is in. Without it the event belongs to the whole axis"),
  hidden: be().optional(),
  ...oe
}), oR = Nt({
  start: Cs().optional(),
  end: Cs().optional(),
  time: Cs().optional()
}).describe('For a span: "start", "end" or both. For an event: "time"'), iR = {
  unit: Ne(Q_).describe("Unit of every time in the scene"),
  clock: Jt().meta({ pattern: lm.source }).optional().describe('"HH:MM", 24-hour: the time of day at time 0. Only with the unit "min" or "h"'),
  groups: yt(tR).max(Ee.groups.hard).optional().describe('Frames around lanes, for example "Before" and "After"'),
  lanes: yt(eR).min(1).max(Ee.lanes.hard).describe("Rows, top to bottom"),
  spans: yt(sR).max(Ee.spans.hard).optional().describe("Stretches of work. Spans of one lane never overlap"),
  events: yt(nR).max(Ee.events.hard).optional().describe("Moments")
}, rR = {
  times: Qs(fe, di([oR, jf()])).meta({ maxProperties: Ee.timesPerStep.hard }).optional().describe("Move spans and events in time: id → new times, or null to return to the definition. A key left out keeps its value"),
  now: Cs().meta({ minimum: 0 }).nullable().optional().describe("The time where the now line stands, or null for no now line")
}, aR = cn("timeline", iR, rR), lR = ["time", "now", "now-off"], cm = "now", hm = "now-off", Rl = { forward: 1200, back: Ft.main, fade: Ft.main };
function zl(s) {
  return `time:${s}`;
}
function cR(s, t) {
  return s !== null && s < t ? Rl.forward : Rl.back;
}
function um(s) {
  return {
    kinds: lR,
    initial: () => s.lasting(-1),
    lasting: (t, e, n, o) => s.lasting(o),
    moment: () => null,
    nameable: (t, e) => {
      if (!(e !== "show" && e !== "hide" || s.typeOf(t) !== "lane"))
        return { message: "Lanes cannot be hidden.", hint: `Hide the spans and events of ${S(t)}, or put the lane in a group and hide the group.` };
    },
    seeds: (t, e) => {
      const n = [];
      Object.keys(e.times ?? {}).filter((a) => s.isTimed(a)).forEach((a, l) => n.push({ id: zl(a), kind: "time", targets: [a], stepOrder: l, sceneOrder: s.index.order(a), timing: { at: "t0", duration: Ft.main } }));
      const i = t.prev.lasting.now, r = t.cur.lasting.now;
      if (r !== null && r !== i) {
        const a = i !== null ? s.arrivals(r, t.cur.lasting) : [];
        n.push({ id: cm, kind: "now", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: cR(i, r), arrives: a }], self: null } });
      }
      return r === null && i !== null && n.push({ id: hm, kind: "now-off", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Rl.fade } }), n;
    }
  };
}
const hR = 'The now line shows which spans are running. Use "busy", "ok", "error" or "off".', uR = /^"([^"]+)" cannot be shown here: its lane "([^"]+)" is hidden at this step\.$/, hi = `Times count from 0: "start", "end" and "time" are numbers of at least 0 in the scene's unit.`;
function dm(...s) {
  return s.filter((t) => t !== void 0 && t !== "").join(" ");
}
function Pr(s) {
  return s.join(", ");
}
function za(s, t, e, n, o, i) {
  const r = o === "lane" ? t.lanes : t.groups;
  if (r.includes(n)) return;
  const a = Yo(o), l = t.get(n);
  if (r.length === 0) {
    s.error(e, `No ${o} with id ${S(n)}: the scene has no "${o}s".`, `Add a ${o} with the id ${S(n)} to "${o}s", or remove "${o}" from this ${i}.`);
    return;
  }
  if (l) {
    s.error(e, `${S(n)} is ${l.type === "event" ? "an" : "a"} ${l.type}, not a ${o}.`, `${a}s: ${Pr(r)}.`);
    return;
  }
  s.error(e, `No ${o} with id ${S(n)}.`, dm(Se(n, r), `${a}s: ${Pr(r)}.`));
}
function dR(s, t, e) {
  const n = t.lanes.flatMap((h, u) => h.group === e ? [u] : []), o = n[0], i = n[n.length - 1];
  if (o === void 0 || i === void 0 || i - o + 1 === n.length) return;
  const r = [];
  for (let h = o; h <= i; h++) {
    const u = t.lanes[h];
    if (!u) continue;
    const d = u.group === e, f = r[r.length - 1];
    f && f.inside === d ? f.ids.push(u.id) : r.push({ inside: d, ids: [u.id], start: h });
  }
  const a = r[0], l = r.find((h, u) => u > 0 && h.inside);
  if (!a || !l) return;
  const c = r.map((h) => Ct(h.ids)).join(", then ");
  s.error(["lanes", l.start, "group"], `Lanes of group ${S(e)} are not listed together: ${c}.`, `Move ${S(l.ids[0] ?? "")} next to ${S(a.ids[a.ids.length - 1] ?? "")} in "lanes".`);
}
function fR(s, t, e) {
  for (const n of s.index.duplicates)
    e.error([...n.path, "id"], `The id ${S(n.id)} is already used at ${os(n.first)}.`, "Ids are unique in the whole scene: groups, lanes, spans and events together. Rename one of the two.");
  ss(e, ["lanes"], t.lanes.length, Ee.lanes, "lanes", "Merge lanes whose work the story does not tell apart, or split the picture into two scenes."), ss(e, ["groups"], t.groups.length, Ee.groups, "groups", 'Use two groups, before and after, or move the same spans with "times" instead.'), ss(e, ["spans"], t.spans.length, Ee.spans, "spans", "Merge short spans into one, or split the picture into two scenes."), ss(e, ["events"], t.events.length, Ee.events, "events", "Keep the moments the story names."), t.groups.forEach((n, o) => ae(e, ["groups", o], n)), t.lanes.forEach((n, o) => {
    ae(e, ["lanes", o], n), n.group !== void 0 && za(e, s, ["lanes", o, "group"], n.group, "group", "lane");
    const i = t.spans.filter((r) => r.lane === n.id).length;
    i > Ee.spansPerLane.hard ? e.error(["lanes", o], `Lane ${S(n.id)} holds ${String(i)} spans; the limit is ${String(Ee.spansPerLane.hard)}.`, "Merge spans that follow each other into one, or move some into another lane.") : i > Ee.spansPerLane.recommended && e.warn(["lanes", o], `Lane ${S(n.id)} holds ${String(i)} spans; up to ${String(Ee.spansPerLane.recommended)} reads best.`, "Merge spans that follow each other into one, or move some into another lane.");
  }), t.spans.forEach((n, o) => {
    ae(e, ["spans", o], n), za(e, s, ["spans", o, "lane"], n.lane, "lane", "span");
  }), t.events.forEach((n, o) => {
    ae(e, ["events", o], n), n.lane !== void 0 && za(e, s, ["events", o, "lane"], n.lane, "lane", "event");
  });
  for (const n of s.groups) dR(e, t, n);
}
function pR(s, t) {
  const e = s.clock;
  if (e !== void 0) {
    if (!lm.test(e)) {
      t.error(["clock"], `"clock" must be a time of day written "HH:MM", from "00:00" to "23:59", not ${S(e)}.`, 'Write the time of day at time 0, for example "02:00", or leave "clock" out.');
      return;
    }
    s.unit !== "min" && s.unit !== "h" && t.error(["clock"], '"clock" needs the unit "min" or "h".', 'Write times in minutes or hours from the clock time, or leave "clock" out.');
  }
}
function Gi(s, t) {
  if (s.typeOf(t) === "event") {
    const n = s.scene.events.find((o) => o.id === t)?.time ?? 0;
    return `{ "time": ${me(n)} }`;
  }
  const e = s.scene.spans.find((n) => n.id === t);
  return `{ "start": ${me(e?.start ?? 0)}, "end": ${me(e?.end ?? 1)} }`;
}
function gR(s, t, e) {
  const n = [...s.spans, ...s.events];
  t.steps.forEach((o, i) => {
    const r = ["steps", i];
    typeof o.now == "number" && o.now < 0 && e.error([...r, "now"], '"now" must be a number of at least 0, or null.', `${me(o.now)} is before the start of the axis. ${hi}`);
    const a = Object.entries(o.times ?? {});
    a.length > Ee.timesPerStep.hard ? e.error([...r, "times"], `"times" has ${String(a.length)} entries; the limit is ${String(Ee.timesPerStep.hard)}.`, "Move fewer spans and events in one step.") : a.length > Ee.timesPerStep.recommended && e.warn([...r, "times"], `"times" has ${String(a.length)} entries; up to ${String(Ee.timesPerStep.recommended)} reads best.`, "Move the spans of one change in one step and the rest in the next.");
    for (const [l, c] of a) {
      const h = [...r, "times", l], u = s.typeOf(l);
      if (u === void 0) {
        e.error(h, `No span or event with id ${S(l)}.`, dm(Se(l, n), n.length > 0 ? `Spans and events: ${Pr(n)}.` : "The scene has no spans or events."));
        continue;
      }
      if (u === "lane" || u === "group") {
        const f = u === "lane" ? [...s.spansOf(l), ...s.eventsOf(l)] : s.lanesOf(l).flatMap((p) => [...s.spansOf(p), ...s.eventsOf(p)]);
        e.error(h, `"times" moves spans and events, and ${S(l)} is a ${u}.`, f.length > 0 ? `Name its spans and events one by one: ${Pr(f)}.` : `The ${u} holds no spans or events to move.`);
        continue;
      }
      if (c === null) continue;
      const d = Object.keys(c);
      u === "event" && (c.start !== void 0 || c.end !== void 0) ? e.error(h, `"times.${l}" is an event; it takes "time" only.`, `Write ${Gi(s, l)}.`) : u === "span" && c.time !== void 0 ? e.error(h, `"times.${l}" is a span; it takes "start" and "end" only.`, `Write ${Gi(s, l)}, or leave out the one that stays.`) : d.length === 0 && e.error(h, `"times.${l}" is empty.`, u === "event" ? `Write ${Gi(s, l)}, or null to return the event to its definition.` : `Give the span a new "start", "end" or both, as in ${Gi(s, l)}, or write null to return it to its definition.`);
    }
  });
}
function mR(s, t) {
  return s.start < t.end && t.start < s.end;
}
function Cl(s) {
  return `${me(s.start)} to ${me(s.end)}`;
}
function bR(s, t) {
  const e = t.errors.length;
  return s.spans.forEach((n, o) => {
    n.start < 0 && t.error(["spans", o, "start"], `Span ${S(n.id)} starts at ${me(n.start)}, before 0.`, hi), n.end <= n.start && t.error(["spans", o, "end"], n.end === n.start ? `Span ${S(n.id)} ends at ${me(n.end)}, where it starts.` : `Span ${S(n.id)} ends at ${me(n.end)}, before it starts at ${me(n.start)}.`, '"end" must be greater than "start". A moment with no length is an event.');
  }), s.events.forEach((n, o) => {
    n.time < 0 && t.error(["events", o, "time"], `Event ${S(n.id)} is at ${me(n.time)}, before 0.`, hi);
  }), t.errors.length === e;
}
function vR(s, t, e) {
  const n = e.errors.length, o = s.lasting(t);
  for (const i of o.named) {
    const r = ["steps", t, "times", i], a = o.spans.get(i);
    if (a) {
      a.start < 0 && e.error(r, `"times" moves span ${S(i)} to start at ${me(a.start)}, before 0.`, hi), a.end <= a.start && e.error(r, `"times" makes span ${S(i)} end at ${me(a.end)}, ${a.end === a.start ? "where it starts" : `before it starts at ${me(a.start)}`}.`, '"end" must be greater than "start". A key left out keeps its value from the step before.');
      continue;
    }
    const l = o.events.get(i);
    l !== void 0 && l < 0 && e.error(r, `"times" moves event ${S(i)} to ${me(l)}, before 0.`, hi);
  }
  return e.errors.length === n;
}
function vd(s, t, e, n) {
  if (t < 0)
    return ["spans", Math.max(s.scene.spans.findIndex((r) => r.id === e), s.scene.spans.findIndex((r) => r.id === n))];
  const o = s.lasting(t).named;
  return ["steps", t, "times", o.includes(e) ? e : n];
}
function wR(s, t) {
  const e = /* @__PURE__ */ new Set(), n = s.lasting(-1).spans;
  for (let o = -1; o < s.scene.steps.length; o++) {
    const i = s.lasting(o);
    if (o >= 0 && i.named.length === 0 || o >= 0 && !vR(s, o, t)) continue;
    const r = o < 0 ? "" : ` at steps[${String(o)}]`;
    for (const a of s.lanes) {
      const l = s.get(a)?.label ?? a, c = s.spansOf(a);
      for (let h = 0; h < c.length; h++)
        for (let u = h + 1; u < c.length; u++) {
          const d = c[h], f = c[u];
          if (o >= 0 && !i.named.includes(d) && !i.named.includes(f)) continue;
          const p = i.spans.get(d), g = i.spans.get(f), b = n.get(d), m = n.get(f);
          if (!p || !g || !b || !m) continue;
          const y = `${d}\0${f}`;
          if (e.has(y)) continue;
          const [$, v] = b.start <= m.start ? [d, f] : [f, d], w = i.spans.get($), k = i.spans.get(v);
          if (mR(p, g))
            e.add(y), t.error(vd(s, o, f, d), `Spans ${S($)} and ${S(v)} overlap in lane ${S(a)}${r}: ${Cl(w)} and ${Cl(k)}.`, `Put one of them in another lane, or change its times so that one ends before the other starts. Work that runs at the same time as other work in ${S(l)} goes into a lane of its own.`);
          else if (o >= 0 && w.start >= k.end) {
            e.add(y);
            const E = i.named.includes($) ? $ : v, O = E === $ ? v : $;
            t.error(vd(s, o, E, O), `"times" moves span ${S(E)} past span ${S(O)} in lane ${S(a)}${r}.`, "Spans of one lane keep their order. Put one of them in another lane.");
          }
        }
    }
  }
}
function yR(s, t) {
  const e = s.axis.end / Ee.shortSpan, n = /* @__PURE__ */ new Set();
  for (let o = -1; o < s.scene.steps.length; o++) {
    const i = s.lasting(o);
    for (const [r, a] of i.spans) {
      if (n.has(r) || a.end - a.start >= e || o >= 0 && !i.named.includes(r)) continue;
      n.add(r);
      const l = s.scene.spans.findIndex((h) => h.id === r), c = o < 0 ? ["spans", l] : ["steps", o, "times", r];
      t.warn(c, `Span ${S(r)} is shorter than a hundredth of the axis${o < 0 ? "" : ` at steps[${String(o)}]`} and will be hard to see.`, "Draw a moment this short as an event, or use a smaller unit.");
    }
  }
}
function xR(s, t) {
  s.scene.steps.forEach((e, n) => {
    const o = s.lasting(n - 1), i = s.lasting(n);
    for (const r of i.named) {
      const a = ["steps", n, "times", r], l = i.spans.get(r), c = o.spans.get(r);
      l && c && l.start === c.start && l.end === c.end && t.warn(a, `"times.${r}" changes nothing: span ${S(r)} already runs from ${Cl(l)} here.`, "Remove the entry, or give the span its new times.");
      const h = i.events.get(r);
      h !== void 0 && h === o.events.get(r) && t.warn(a, `"times.${r}" changes nothing: event ${S(r)} is already at ${me(h)} here.`, "Remove the entry, or give the event its new time.");
    }
  });
}
function kR(s, t) {
  const e = s.axis.end / Ee.shortSpan;
  s.scene.steps.forEach((n, o) => {
    const i = s.lasting(o - 1).now, r = s.lasting(o), a = r.now;
    if (i === null || a === null || i === a) return;
    const l = (c, h, u) => {
      const d = r.spans.get(u), f = r.events.get(u), p = d ? d.end : f;
      p === void 0 || p === a || Math.abs(p - a) > e || t.warn(c, `${S(h)} on ${S(u)} starts at once: its ${d ? "end" : "time"} is ${me(p)}, but the now line stops at ${me(a)}.`, "Write the same number in both to make the change wait for the line.");
    };
    for (const c of Object.keys(n.set ?? {})) l(["steps", o, "set", c], "set", c);
    for (const c of Object.keys(n.mark ?? {})) l(["steps", o, "mark", c], "mark", c);
    (n.pulse ?? []).forEach((c, h) => l(["steps", o, "pulse", h], "pulse", c));
  });
}
function $R(s, t, e) {
  if (!bR(t, e)) return;
  const n = e.errors.length;
  if (wR(s, e), s.max <= 0) {
    e.error([t.spans.length > 0 ? "spans" : t.events.length > 0 ? "events" : "lanes"], "Every time in the scene is 0.", "Give at least one span or event a time greater than 0.");
    return;
  }
  e.errors.length > n || (yR(s, e), xR(s, e), kR(s, e));
}
function MR(s, t, e) {
  const n = e.sink, o = new jc(t), i = n.errors.length;
  fR(o, t, n), pR(t, n), gR(o, t, n), _t(n, ["title"], t.title, et.sceneTitle, "The title"), _t(n, ["summary"], t.summary, et.summary, "The summary"), un(n, t.steps.length, e.inDeck), n.errors.length === i && $R(o, t, n);
  const a = new We(o.index, t.steps, um(o)).refs(n), l = n.errors.length;
  t.steps.forEach((c, h) => a.checkCommon(h, c));
  for (const c of n.errors.slice(l)) {
    c.message === 'A span cannot have the status "active".' && (c.hint = hR);
    const h = uR.exec(c.message), u = h ? o.groupOf(h[2] ?? "") : null;
    if (!h || u === null) continue;
    const [, d = "", f = ""] = h;
    c.message = `${S(d)} cannot be shown here: its lane ${S(f)} is in the group ${S(u)}, which is hidden at this step.`, c.hint = `Show ${S(u)} in the same step or earlier, or show ${S(d)} at a later step. Lanes cannot be shown or hidden themselves.`;
  }
}
function SR(s, t) {
  return s.start === t.start && s.end === t.end;
}
function Al(s, t, e, n) {
  return e >= 1 ? [{ value: t, opacity: 1 }] : e <= 0 ? [{ value: s, opacity: 1 }] : [
    { value: s, opacity: 1 - e },
    { value: t, opacity: e }
  ];
}
function OR(s, t, e, n, o) {
  const i = SR(t, e), r = Al(rn(t.start, t.end, s.unit), rn(e.start, e.end, s.unit), n).map(({ value: c, opacity: h }) => ({ text: c, opacity: h })), a = r.length === 2 && r[0]?.text === r[1]?.text ? [{ text: r[1]?.text ?? "", opacity: 1 }] : r;
  if (i || n >= 1) return { copies: [{ ...e, opacity: 1 }], durations: a };
  if (o === "reduced") return { copies: Al(t, e, n).map(({ value: c, opacity: h }) => ({ ...c, opacity: h })), durations: a };
  const l = Ie(n);
  return { copies: [{ start: Dt(t.start, e.start, l), end: Dt(t.end, e.end, l), opacity: 1 }], durations: a };
}
function ER(s, t, e, n) {
  return s === t || e >= 1 ? { copies: [{ time: t, opacity: 1 }] } : n === "reduced" ? { copies: Al(s, t, e).map(({ value: o, opacity: i }) => ({ time: o, opacity: i })) } : { copies: [{ time: Dt(s, t, Ie(e)), opacity: 1 }] };
}
function TR(s, t, e, n, o, i) {
  const r = (c) => Tl(c, s.unit, s.clock, null);
  if (e === null) {
    if (t === null) return [];
    const c = Qt(n.byId.get(hm), o);
    return c >= 1 ? [] : [{ time: t, opacity: 1 - c, tab: r(t) }];
  }
  if (t === e) return [{ time: e, opacity: 1, tab: r(e) }];
  const a = Qt(n.byId.get(cm), o);
  if (t === null) return a <= 0 ? [] : [{ time: e, opacity: a, tab: r(e) }];
  if (a >= 1) return [{ time: e, opacity: 1, tab: r(e) }];
  if (a <= 0) return [{ time: t, opacity: 1, tab: r(t) }];
  if (i === "reduced")
    return [
      { time: t, opacity: 1 - a, tab: r(t) },
      { time: e, opacity: a, tab: r(e) }
    ];
  const l = Dt(t, e, Ie(a));
  return [{ time: l, opacity: 1, tab: Tl(l, s.unit, s.clock, [t, e]) }];
}
function _R(s, t, e, n) {
  if (n !== "full") return !1;
  const o = t.state(e);
  return o.pulse.length > 0 ? !0 : s.spans.some((i) => o.drawn.has(i) && o.objects.get(i)?.status === "busy");
}
function RR(s, t, e, n, o, i) {
  const r = Math.max(0, n), a = s.lasting(e - 1), l = s.lasting(e), c = /* @__PURE__ */ new Map();
  for (const [u, d] of l.spans) {
    const f = a.spans.get(u) ?? d;
    c.set(u, OR(s, f, d, Qt(o.byId.get(zl(u)), r), i));
  }
  const h = /* @__PURE__ */ new Map();
  for (const [u, d] of l.events) {
    const f = a.events.get(u) ?? d;
    h.set(u, ER(f, d, Qt(o.byId.get(zl(u)), r), i));
  }
  return {
    common: t.commonFrame(e, r, o, i),
    loops: _R(s, t, e, i),
    step: e,
    t: r,
    motion: i,
    objects: t.objectFrames(e, r, o, i, () => 1),
    spans: c,
    events: h,
    now: TR(s, a.now, l.now, o, r, i),
    busyPhase: Ln(r, i)
  };
}
function wd(s, t, e, n, o, i) {
  const r = s.lasting(e), a = t.settled(e, n, o, i), l = /* @__PURE__ */ new Map();
  for (const [u, d] of r.spans) l.set(u, { copies: [{ ...d, opacity: 1 }], durations: [{ text: rn(d.start, d.end, s.unit), opacity: 1 }] });
  const c = /* @__PURE__ */ new Map();
  for (const [u, d] of r.events) c.set(u, { copies: [{ time: d, opacity: 1 }] });
  const h = r.now === null ? [] : [{ time: r.now, opacity: 1, tab: Tl(r.now, s.unit, s.clock, null) }];
  return { common: a.common, step: e, t: 0, motion: o, objects: a.objects, spans: l, events: c, now: h, busyPhase: 0 };
}
const Xe = 13, at = {
  lane: j.label,
  sub: j.sublabel,
  span: { size: 13, weight: 500, family: "sans", line: 17 },
  duration: { size: 12, weight: 400, family: "mono", line: 15 },
  tick: { size: 12, weight: 400, family: "mono", line: 15 },
  tab: { size: 12, weight: 600, family: "mono", line: 15 },
  group: j.groupLabel
}, X = {
  pad: Ut.pad * Xe,
  gap: Ut.pad * Xe,
  line: Ut.line * Xe,
  band: Ut.bar * Xe,
  lanePad: Ut.pad / 2 * Xe,
  header: Ut.header * Xe,
  tab: Ut.tab * Xe,
  tickRow: Ut.line * Xe,
  axis: Ut.axis * Xe,
  bar: 14,
  barMin: 4,
  diamond: 14,
  textGap: 8,
  sep: 8,
  glyph: 13.5,
  glyphGap: 4,
  badgeGap: 6,
  markX: 0.5 * Xe,
  labelX: 1.4 * Xe,
  labelEnd: 1 * Xe,
  frameInset: 0.5 * Ut.pad * Xe,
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
}, go = { pad: 0.6 * 13, frameInset: 0.3 * 13, markX: 7.5, x0: 22, textReach: 4 }, yd = 16 / 9, xd = 1.25, zR = 4;
function Il(s) {
  const t = Math.round(Math.log(Math.max(0.05, s) / yd) / Math.log(xd));
  return yd * xd ** Math.max(-8, Math.min(8, t));
}
function ps(s, t) {
  return s.x0 + t / s.end * s.length;
}
function fm(s, t) {
  const e = s.label === null ? 0 : t.width(s.label, at.span), n = t.width(s.duration, at.duration), o = s.badge === null ? 0 : X.badgeGap + Kt(s.badge, t);
  return (s.marked ? X.glyph + X.glyphGap : 0) + e + X.sep + n + o;
}
function pm(s, t, e) {
  const n = ps(s, t);
  return { left: n, right: Math.max(ps(s, e), n + X.barMin) };
}
function ui(s, t, e, n) {
  return Math.max(e, Math.min(n - t, s - t / 2));
}
function Tn(s, t, e) {
  return Math.max(0, ...s.map((n) => e.width(n, t)));
}
function CR(s, t) {
  const e = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Map();
  for (const o of s.spans) {
    const i = s.spanTimes(o).map((c) => rn(c.start, c.end, s.unit)), r = s.variants(o, "badge"), a = s.variants(o, "label"), l = (s.marked(o) ? X.glyph + X.glyphGap : 0) + Tn(a, at.span, t) + X.sep + Tn(i, at.duration, t) + (r.length > 0 ? X.badgeGap + Math.max(...r.map((c) => Kt(c, t))) : 0);
    e.set(o, l);
  }
  for (const o of s.events) n.set(o, Tn(s.variants(o, "label"), at.span, t));
  return { span: e, event: n };
}
function AR(s, t) {
  let e = 0;
  for (const n of s.lanes) {
    const o = Tn(s.variants(n, "label"), at.lane, t), i = s.variants(n, "badge"), r = i.length > 0 ? X.badgeGap + Math.max(...i.map((a) => Kt(a, t))) : 0;
    e = Math.max(e, o + r, Tn(s.variants(n, "sublabel"), at.sub, t));
  }
  return X.labelX + e + X.labelEnd;
}
function gm(s, t) {
  return s ? t ? { height: Math.max(X.tab, X.tabHeight + X.tabClear), lift: X.tabClear } : { height: X.tab, lift: X.tabLift } : { height: 0, lift: 0 };
}
function IR(s, t, e, n) {
  const o = s.model, i = [];
  if (o.typeOf(e) === "span")
    for (const l of o.spanTimes(e)) {
      const c = pm(t, l.start, l.end);
      i.push((c.left + c.right) / 2);
    }
  else
    for (const l of o.eventTimes(e)) i.push(ps(t, l));
  let r = 1 / 0, a = -1 / 0;
  for (const l of i) {
    const c = ui(l, n, t.textLeft, t.textRight);
    r = Math.min(r, c), a = Math.max(a, c + n);
  }
  return i.length > 0 ? { left: r, right: a } : { left: 0, right: 0 };
}
function PR(s, t) {
  return [...t === null ? [] : s.model.spansOf(t), ...s.model.eventsOf(t)];
}
function Lr(s, t, e) {
  const n = PR(s, e), o = n.map((i) => IR(s, t, i, (s.model.typeOf(i) === "span" ? s.texts.span.get(i) : s.texts.event.get(i)) ?? 0));
  return { ids: n, extents: o, lines: sm(o, X.textGap) };
}
function mm(s) {
  return s.portrait ? go.x0 : X.pad + s.labelWidth + X.gap;
}
function bm(s) {
  return s < X.axis - 0.5;
}
function vm(s, t) {
  const e = s.portrait ? go.pad : X.pad;
  return Math.max(e, (bm(t) ? s.lastHalf : s.tickOverhang) + X.overhang);
}
function tr(s, t) {
  const e = mm(s);
  return Math.max(e + t + vm(s, t), s.portrait ? e + s.labelLine + go.pad : 0);
}
function wm(s, t) {
  const e = mm(s), n = s.portrait ? e - go.textReach : e - X.gap / 2;
  return { x0: e, length: t, end: s.end, textLeft: n, textRight: e + t + vm(s, t) - X.overhang };
}
function ym(s, t) {
  return X.lanePad * 2 + X.line * (t + (s.portrait ? 1 : 0)) + X.band;
}
function Ca(s, t) {
  const e = wm(s, t);
  let n = 2 * X.pad + X.tickRow + gm(s.hasNow, s.model.eventsOf(null).length > 0).height + X.line * ii(Lr(s, e, null).lines) + s.under;
  for (const o of s.model.lanes) n += ym(s, ii(Lr(s, e, o).lines));
  return n + X.header * s.model.groups.length;
}
function LR(s, t) {
  const e = fn(s.model.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), ht.height * t, s.measure), n = (ht.height * t - 2 * ht.pad) / Math.max(1, ht.height - 2 * ht.pad - e), o = (l) => tr(s, l) / Ca(s, l), i = o(X.axis);
  if (i > n) {
    const l = ht.height * t - 2 * ht.pad, c = (b) => Math.min(l / tr(s, b), l / n / Ca(s, b), ht.maxScale);
    let h = Math.min(X.axis, s.minLength), u = X.axis;
    if (o(h) < n)
      for (let b = 0; b < 24; b++) {
        const m = (h + u) / 2;
        o(m) < n ? h = m : u = m;
      }
    const d = o(h) >= n || Math.abs(o(h) - n) <= Math.abs(o(u) - n) ? h : u, f = c(d);
    if (f < ht.maxScale) return d;
    let p = d, g = X.axis;
    for (let b = 0; b < 24; b++) {
      const m = (p + g) / 2;
      c(m) >= f * 0.999 ? p = m : g = m;
    }
    return p;
  }
  let r = X.axis;
  const a = tr(s, X.axis) - X.axis;
  if (i >= n) return r;
  for (let l = 0; l < 4; l++) r = Math.min(X.axis * zR, Math.max(X.axis, n * Ca(s, r) - a));
  return r;
}
function* jR(s) {
  for (const t of s.lanes) {
    for (const e of s.variants(t, "label")) yield [e, at.lane];
    for (const e of s.variants(t, "sublabel")) yield [e, at.sub];
  }
  for (const t of [...s.spans, ...s.events]) for (const e of s.variants(t, "label")) yield [e, at.span];
  for (const t of s.spans) for (const e of s.spanTimes(t)) yield [rn(e.start, e.end, s.unit), at.duration];
  for (const t of s.axis.labels) yield [t, at.tick];
  for (const t of s.groups) for (const e of s.variants(t, "label")) yield [e, at.group];
}
function NR(s, t) {
  let e = 0;
  for (const n of s.lanes) {
    const o = s.variants(n, "badge"), i = o.length > 0 ? X.badgeGap + Math.max(...o.map((a) => Kt(a, t))) : 0, r = Tn(s.variants(n, "sublabel"), at.sub, t);
    e = Math.max(e, Tn(s.variants(n, "label"), at.lane, t) + i + (r > 0 ? X.subGap + r : 0));
  }
  return e;
}
function Pl(s, t, e) {
  return e && s.clock === null ? t.split(" ")[0] ?? "" : t;
}
function WR(s, t, e) {
  const n = s.axis, o = n.labels, i = o[o.length - 1] ?? "", r = Pl(s, i, !0), a = o.map((c, h) => t.width(Pl(s, c, h === o.length - 1), at.tick)), l = Math.max(1, o.length - 1);
  return {
    model: s,
    measure: t,
    texts: CR(s, t),
    portrait: e,
    labelWidth: e ? 0 : AR(s, t),
    labelLine: e ? NR(s, t) : 0,
    lastHalf: t.width(r, at.tick) / 2,
    tickOverhang: t.width(i, at.tick) - t.width(r, at.tick) / 2,
    minLength: Math.max(X.minAxis, l * (Math.max(0, ...a) + Xe)),
    hasNow: s.everNow(),
    under: s.eventsOf(null).length > 0 ? X.under : 0,
    end: n.end
  };
}
function DR(s, t) {
  const e = s.model.axis, n = bm(t.length);
  return e.ticks.map((o, i) => {
    const r = ps(t, o), a = e.labels[i] ?? "";
    if (!(i === e.ticks.length - 1) || s.model.clock !== null) return { value: o, x: r, label: a, labelX: r, anchor: "middle" };
    const c = s.measure.width(Pl(s.model, a, !0), at.tick) / 2;
    return n ? { value: o, x: r, label: a, labelX: r + c, anchor: "end" } : { value: o, x: r, label: a, labelX: r - c, anchor: "start" };
  });
}
function GR(s, t, e, n = e < 1) {
  Ns(t, jR(s));
  const o = WR(s, t, n), i = o.hasNow, r = LR(o, Il(e)), a = wm(o, r), l = tr(o, r), c = n ? go.frameInset : X.frameInset, h = l - c, u = /* @__PURE__ */ new Map(), d = Lr(o, a, null), f = ii(d.lines), p = X.pad + X.tickRow / 2, g = X.pad + X.tickRow + X.line * f, b = gm(i, d.ids.length > 0), m = g + b.height;
  d.ids.forEach((T, z) => {
    const P = d.lines[z] ?? 0;
    u.set(T, { id: T, lane: null, line: P, y: g - (P + 0.5) * X.line, width: o.texts.event.get(T) ?? 0, extent: d.extents[z] ?? { left: 0, right: 0 } });
  });
  const y = /* @__PURE__ */ new Map(), $ = /* @__PURE__ */ new Map(), v = [], w = (T, z, P) => {
    if (z <= T) return;
    const W = v[v.length - 1];
    W && W.group === null && P === null && Math.abs(W.bottom - T) < 0.01 ? W.bottom = z : v.push({ top: T, bottom: z, group: P });
  };
  w(m, m + o.under, null);
  let k = m + o.under, E = null;
  const O = (T) => {
    if (!E) return;
    const z = E.top + X.frameGap;
    $.set(E.id, { id: E.id, rect: { x: c, y: z, width: h - c, height: T - X.frameGap - z }, titleY: z + (X.header - X.frameGap) / 2 }), w(E.top, T, E.id), E = null;
  };
  for (const T of s.lanes) {
    const z = s.groupOf(T);
    E && E.id !== z && O(k), z !== null && !E && !$.has(z) && (E = { id: z, top: k }, k += X.header);
    const P = Lr(o, a, T), W = ii(P.lines), N = ym(o, W), ot = k + N - X.lanePad - X.band, U = ot + X.band / 2;
    P.ids.forEach((lt, Y) => {
      const J = P.lines[Y] ?? 0, xt = (s.typeOf(lt) === "span" ? o.texts.span.get(lt) : o.texts.event.get(lt)) ?? 0;
      u.set(lt, { id: lt, lane: T, line: J, y: ot - (J + 0.5) * X.line, width: xt, extent: P.extents[Y] ?? { left: 0, right: 0 } });
    });
    let q, rt;
    if (n)
      q = k + X.lanePad + X.line / 2, rt = q;
    else {
      const lt = s.variants(T, "sublabel").length > 0, Y = at.lane.line + (lt ? at.sub.line : 0), J = Math.max(k + 3, Math.min(k + N - 3 - Y, U - at.lane.line / 2));
      q = J + at.lane.line / 2, rt = J + at.lane.line + at.sub.line / 2;
    }
    const Q = z !== null ? 1 : 0;
    y.set(T, { id: T, group: z, top: k, height: N, lines: W, barY: U, bandTop: ot, labelY: q, subY: rt, row: { x: c + Q, y: k, width: h - c - 2 * Q, height: N } }), z === null && w(k, k + N, null), k += N;
  }
  O(k);
  for (const T of s.groups)
    $.has(T) || ($.set(T, { id: T, rect: { x: c, y: k + X.frameGap, width: h - c, height: X.header - 2 * X.frameGap }, titleY: k + X.header / 2 }), w(k, k + X.header, T), k += X.header);
  const R = Math.max(m, k);
  return {
    bounds: { x: 0, y: 0, width: l, height: R + X.pad },
    portrait: n,
    ...a,
    axisY: m,
    tickY: p,
    tabY: g,
    tabBottom: m - b.lift,
    hasNow: i,
    markX: n ? c + go.markX : X.pad + X.markX,
    labelX: n ? a.x0 : X.pad + X.labelX,
    labelWidth: o.labelWidth,
    frameLeft: c,
    frameRight: h,
    bottom: R,
    groups: $,
    lanes: y,
    texts: u,
    ticks: DR(o, a),
    blocks: v
  };
}
function Kr(s, t) {
  const e = s.scene, n = s.typeOf(t), o = n === "group" ? e.groups.find((r) => r.id === t) : n === "lane" ? e.lanes.find((r) => r.id === t) : n === "span" ? e.spans.find((r) => r.id === t) : e.events.find((r) => r.id === t), i = {};
  return o?.note !== void 0 && (i.note = o.note), o?.ref !== void 0 && (i.ref = o.ref), o?.data !== void 0 && (i.data = o.data), i;
}
function kd(s, t) {
  return s.clock !== null ? In(s.clock, t, s.unit) : me(t);
}
function $d(s, t) {
  const e = s.clock !== null ? "" : ` ${s.unit}`;
  return `from ${kd(s, t.start)} to ${kd(s, t.end)}${e}`;
}
function xm(s, t) {
  return s.clock !== null ? In(s.clock, t, s.unit) : `${me(t)} ${s.unit}`;
}
function ZR(s, t) {
  return s.clock !== null ? In(s.clock, t, s.unit) : `${me(t)} ${s.unit}`;
}
function FR(s, t) {
  return s.start < t.end && t.start < s.end;
}
function HR(s, t, e, n) {
  const o = n.lasting, i = o.spans.get(t);
  if (!i) return;
  const r = s.laneOf(t), a = [];
  r !== null && e.drawn.has(r) && a.push({ role: "inside", id: r, label: e.label(r) });
  const l = (r === null ? [] : s.spansOf(r)).filter((g) => g !== t && e.drawn.has(g));
  let c = null, h = null;
  for (const g of l) {
    const b = o.spans.get(g);
    b && (b.end <= i.start && (c === null || b.end > c.end) && (c = { id: g, end: b.end }), b.start >= i.end && (h === null || b.start < h.start) && (h = { id: g, start: b.start }));
  }
  c && a.push({ role: "after", id: c.id, label: e.label(c.id) }), h && a.push({ role: "before", id: h.id, label: e.label(h.id) });
  for (const g of s.spans) {
    const b = s.laneOf(g), m = o.spans.get(g);
    g === t || b === r || b === null || !m || !e.drawn.has(g) || !FR(i, m) || a.push({ role: "overlaps", id: g, label: e.label(g), viaLabel: e.label(b) });
  }
  const u = e.step >= 0 && o.named.includes(t) ? s.lasting(e.step - 1).spans.get(t) : void 0, d = { lane: r, start: i.start, end: i.end, duration: z_(i.start, i.end) };
  u && (d.previous = { start: u.start, end: u.end }), d.unit = s.unit, s.clock !== null && (d.clock = { start: In(s.clock, i.start, s.unit), end: In(s.clock, i.end, s.unit) });
  const f = F_(i, o.now);
  d.progress = f;
  const p = [`${$d(s, i).replace(/^f/, "F")}, ${rn(i.start, i.end, s.unit)} long.`];
  if (u && p.push(`Before this step: ${$d(s, u)}.`), o.now !== null) {
    const g = f === "done" ? "Done" : f === "running" ? "Running" : "Not started";
    p.push(`${g} at the now line (${xm(s, o.now)}).`);
  }
  return { type: "span", noun: "Span", ...Kr(s, t), extra: d, relations: a, inline: p };
}
function BR(s, t, e, n) {
  const o = n.lasting, i = o.events.get(t);
  if (i === void 0) return;
  const r = s.laneOf(t), a = [];
  r !== null && e.drawn.has(r) && a.push({ role: "inside", id: r, label: e.label(r) });
  for (const d of r === null ? s.spans : s.spansOf(r)) {
    const f = o.spans.get(d), p = s.laneOf(d);
    !f || !e.drawn.has(d) || p === null || f.start > i || i > f.end || a.push({ role: "during", id: d, label: e.label(d), viaLabel: e.label(p) });
  }
  const l = e.step >= 0 && o.named.includes(t) ? s.lasting(e.step - 1).events.get(t) : void 0, c = { lane: r, time: i };
  l !== void 0 && (c.previous = { time: l }), c.unit = s.unit, s.clock !== null && (c.clock = { time: In(s.clock, i, s.unit) });
  const h = H_(i, o.now);
  c.progress = h;
  const u = [`At ${ZR(s, i)}.`];
  return o.now !== null && u.push(`${h === "done" ? "Happened by" : "Not yet at"} the now line (${xm(s, o.now)}).`), { type: "event", noun: "Event", ...Kr(s, t), extra: c, relations: a, inline: u };
}
function VR(s, t, e) {
  const n = [], o = s.groupOf(t);
  o !== null && e.drawn.has(o) && n.push({ role: "inside", id: o, label: e.label(o) });
  for (const i of [...s.spansOf(t), ...s.eventsOf(t)]) e.drawn.has(i) && n.push({ role: "contains", id: i, label: e.label(i) });
  return { type: "lane", noun: "Lane", ...Kr(s, t), relations: n };
}
function UR(s, t, e) {
  const n = s.lanesOf(t).filter((o) => e.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: e.label(o) }));
  return { type: "group", noun: "Group", ...Kr(s, t), relations: n };
}
function XR(s) {
  const t = s.model;
  return {
    state: (e) => s.state(e),
    order: (e) => [...t.groups, ...t.lanes, ...t.spans, ...t.events].filter((n) => e.has(n)),
    label: (e, n) => n.objects.get(e)?.label ?? e,
    facts: (e, n) => {
      const o = n.state;
      switch (t.typeOf(e)) {
        case "group":
          return UR(t, e, n);
        case "lane":
          return VR(t, e, n);
        case "span":
          return HR(t, e, n, o);
        case "event":
          return BR(t, e, n, o);
        default:
          return;
      }
    }
  };
}
function YR(s, t) {
  const e = s.engine, n = e.model, o = e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step))), i = [];
  for (const r of n.groups) {
    const a = s.layout.groups.get(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "body", rect: a.rect, radius: X.frameRadius });
  }
  for (const r of n.lanes) {
    const a = s.layout.lanes.get(r);
    a && o.drawn.has(r) && i.push({ id: r, form: "inset", rect: a.row });
  }
  for (const r of n.spans) {
    if (!o.drawn.has(r)) continue;
    const a = s.shapeOfSpan(r, t);
    a && i.push(a);
  }
  for (const r of n.events) {
    if (!o.drawn.has(r)) continue;
    const a = s.shapeOfEvent(r, t);
    a && i.push(a);
  }
  return i;
}
const Md = 0.75, Aa = 0.9, qR = 8, Gn = 3, KR = 12;
function Nc(s) {
  return s > 0 ? `color-mix(in srgb, var(--rv-text-3) ${M(s * 100)}%, var(--rv-text))` : null;
}
function km(s, t) {
  return t ? `${s} rv-m-${t}` : s;
}
function $m(s, t) {
  return new le(s, t, Ve, (e, n) => n === "idle" ? null : js(e, n));
}
function Jr(s, t) {
  return new le(s, t, He, (e, n) => ({ element: Be(e, n), dots: [] }));
}
function Ia(s, t, e) {
  return `M${M(s)} ${M(t - e)}L${M(s + e)} ${M(t)}L${M(s)} ${M(t + e)}L${M(s - e)} ${M(t)}Z`;
}
function Ll(s) {
  return s.p >= 0.5 ? s.to : s.from;
}
class Wc {
  root;
  lines;
  constructor(t, e, n, o) {
    this.root = x(t, "g", {}, e), this.lines = o.map((i) => ({ el: x(t, "line", { class: n, y1: i.top, y2: i.bottom }, this.root), block: i }));
  }
  draw(t, e) {
    for (const { el: n, block: o } of this.lines)
      C(n, "x1", t), C(n, "x2", t), I(n, e(o));
  }
}
function Dc(s, t, e, n) {
  vt(t.mark).forEach(([o, i], r) => {
    const a = s[r];
    a && (a.mark !== o && (a.mark = o, C(a.el, "class", km(n, o))), C(a.el, "d", e), I(a.el, i));
  });
}
class JR {
  constructor(t, e, n, o, i, r) {
    this.id = o, this.box = i;
    const a = i.rect, l = Ot(a.x, a.y, a.width, a.height, X.frameRadius);
    this.back = x(t, "g", { class: "rv-tl-group", "data-id": o }, e), this.fill = x(t, "path", { class: "rv-group-frame rv-group-fill", d: l }, this.back), this.front = x(t, "g", { class: "rv-tl-group-front" }, n), this.rings = new ye(t, x(t, "g", {}, this.front)), this.outlines = [0, 1].map(() => ({ el: x(t, "path", { class: "rv-group-frame rv-group-outline", d: l }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Ht(t, this.front, "rv-group-label rv-tl-title", at.group, r.measure)), this.mark = Jr(t, this.front), this.badge = new rs(t, this.front, r);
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
    return { x: this.box.rect.x + X.titleX, y: this.box.titleY - at.group.line / 2, width: Math.max(1, t), height: at.group.line };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(Tt.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const e = t ? t.visible * qt(t) : 0;
    if (this.shown = e, I(this.back, t ? t.visible : 0), I(this.front, e), !t || e <= 0) return;
    const n = this.box.rect;
    I(this.fill, qt(t)), Dc(this.outlines, t, Ot(n.x, n.y, n.width, n.height, X.frameRadius), "rv-group-frame rv-group-outline");
    const o = kt(t.mark, "removed");
    vt(t.label).forEach(([i, r], a) => {
      const l = this.labels[a];
      l && (l.set(i, { x: n.x + X.titleX, y: this.box.titleY - at.group.line / 2, anchor: "start", width: 1e5, line: at.group.line }), l.opacity(r), l.strike(o), a === 1 && (this.titleWidth = Math.max(0, ...l.lineWidths())));
    }), this.mark.draw(t.mark, { x: n.x + X.titleX + this.titleWidth + X.glyphGap + X.glyph / 2, y: this.box.titleY, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: n.x + n.width - 18, y: this.box.titleY, scale: 1, align: "end" }), this.rings.draw(t.pulses, (i) => ({ d: Ot(n.x - i, n.y - i, n.width + 2 * i, n.height + 2 * i, X.frameRadius + i) }));
  }
}
class QR {
  constructor(t, e, n, o, i, r, a) {
    this.id = n, this.box = o, this.layout = i;
    const l = o.row;
    this.rule = r ? x(t, "line", { class: "rv-tl-rule", x1: l.x, x2: l.x + l.width, y1: o.top, y2: o.top }, e) : null, this.root = x(t, "g", { class: "rv-tl-lane", "data-id": n }, e), this.rings = new ye(t, x(t, "g", {}, this.root));
    const c = i.markX;
    this.bars = [0, 1].map(() => ({ el: x(t, "line", { class: "rv-tl-markbar", x1: c, x2: c, y1: o.top + 3, y2: o.top + o.height - 3 }, this.root), mark: void 0 })), this.labels = [0, 1].map(() => new Ht(t, this.root, "rv-tl-lane-label", at.lane, a.measure)), this.subs = [0, 1].map(() => new Ht(t, this.root, "rv-tl-lane-sub", at.sub, a.measure)), this.mark = Jr(t, this.root), this.badge = new rs(t, this.root, a), this.measure = a.measure;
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
    const t = this.layout.labelX, e = this.box.labelY - at.lane.line / 2;
    return this.layout.portrait ? { x: t, y: e, width: Math.max(1, this.lineWidth), height: at.lane.line } : { x: t, y: e, width: Math.max(1, this.labelWidth), height: this.box.subY + at.sub.line / 2 - e };
  }
  covers() {
    return this.shown <= 0 ? [] : [this.mark.cover(Tt.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const e = t ? t.visible * qt(t) : 0;
    if (this.shown = e, I(this.root, e), this.rule && I(this.rule, t ? t.visible : 0), !t || e <= 0) return;
    const n = this.layout.labelX;
    vt(t.mark).forEach(([h, u], d) => {
      const f = this.bars[d];
      f && (f.mark !== h && (f.mark = h, C(f.el, "class", km("rv-tl-markbar", h))), I(f.el, h === null ? 0 : u));
    });
    const o = kt(t.mark, "removed");
    vt(t.label).forEach(([h, u], d) => {
      const f = this.labels[d];
      f && (f.set(h, { x: n, y: this.box.labelY - at.lane.line / 2, anchor: "start", width: 1e5, line: at.lane.line }), f.opacity(u), f.strike(o), f.fill(Nc(o)), d === 1 && (this.labelWidth = Math.max(0, ...f.lineWidths())));
    });
    const i = Ll(t.badge), r = i === null ? 0 : X.badgeGap + Kt(i, this.measure), a = this.layout.portrait ? n + this.labelWidth + r + X.subGap : n;
    let l = 0;
    vt(t.sublabel).forEach(([h, u], d) => {
      const f = this.subs[d];
      f && (f.set(h, { x: a, y: this.box.subY - at.sub.line / 2, anchor: "start", width: 1e5, line: at.sub.line }), f.opacity(u), d === 1 && (l = Math.max(0, ...f.lineWidths())));
    }), this.lineWidth = this.labelWidth + r + (l > 0 ? X.subGap + l : 0), this.mark.draw(t.mark, { x: this.layout.markX, y: this.box.labelY, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: n + this.labelWidth + X.badgeGap + _e.overhang, y: this.box.labelY, scale: 1, align: "start" });
    const c = this.box.row;
    this.rings.draw(t.pulses, (h) => ({ d: Ot(c.x - h, c.y - h, c.width + 2 * h, c.height + 2 * h, 4 + h) }));
  }
}
class tz {
  root;
  clip;
  fill;
  pending;
  hatch;
  outlines;
  rings;
  constructor(t, e, n, o, i) {
    this.root = x(t, "g", { class: "rv-tl-bar" }, e);
    const r = x(t, "clipPath", { id: o }, n);
    this.clip = x(t, "path", {}, r), this.rings = new ye(t, x(t, "g", {}, this.root)), this.fill = x(t, "path", { class: "rv-tl-light" }, this.root), this.pending = [0, 1].map(() => x(t, "rect", { class: "rv-tl-faint", "clip-path": `url(#${o})` }, this.root)), this.hatch = x(t, "path", { class: "rv-hatch-fill", fill: i }, this.root), this.outlines = [0, 1].map(() => ({ el: x(t, "path", { class: "rv-tl-outline" }, this.root), mark: void 0 }));
  }
  draw(t, e, n, o, i) {
    if (I(this.root, i), i <= 0) return;
    const r = Ot(e.x, e.y, e.width, e.height, e.height / 2), a = kt(t.status, "off");
    C(this.clip, "d", r), C(this.fill, "d", r), I(this.fill, 1 - a), this.pending.forEach((l, c) => {
      const h = o[c], u = e.x + e.width;
      if (!h || n.end <= h.time || a >= 1) {
        I(l, 0);
        return;
      }
      const d = h.time <= n.start ? 0 : (h.time - n.start) / Math.max(1e-12, n.end - n.start), f = e.x + d * e.width;
      C(l, "x", f), C(l, "y", e.y - 1), C(l, "width", u - f + 1), C(l, "height", e.height + 2), I(l, h.opacity * (1 - a));
    }), C(this.hatch, "d", r), I(this.hatch, kt(t.status, "error")), Dc(this.outlines, t, r, "rv-tl-outline"), this.rings.draw(t.pulses, (l) => ({ d: Ot(e.x - l, e.y - l, e.width + 2 * l, e.height + 2 * l, e.height / 2 + l) }));
  }
}
class ez {
  constructor(t, e, n) {
    this.doc = t, this.env = n, this.root = x(t, "g", {}, e), this.labels = [0, 1].map(() => new Ht(t, this.root, "rv-tl-span-label rv-tl-halo", at.span, n.measure)), this.mark = Jr(t, this.root), this.badge = new rs(t, this.root, n), this.status = $m(t, this.root);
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
    return [this.status.cover((t) => t === "idle" ? null : Tt.status(t)), this.mark.cover(Tt.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t, e, n, o, i, r, a) {
    I(this.root, a);
    const l = this.env.measure, c = Ll(t.label), h = n.reduce(($, v) => v.opacity > $.opacity ? v : $, n[0] ?? { text: "", opacity: 0 }).text, u = Ll(t.badge), d = t.mark.to !== null || t.mark.from !== null && t.mark.p < 1, f = fm({ label: c, duration: h, badge: u, marked: d }, l), p = ui(e.x + e.width / 2, f, i.textLeft, i.textRight), g = o.y;
    let b = p;
    d ? (this.mark.draw(t.mark, { x: b + X.glyph / 2, y: g, scale: Aa }, 0), b += X.glyph + X.glyphGap) : this.mark.draw({ from: null, to: null, p: 1 }, { x: b, y: g, scale: Aa }, 0);
    const m = kt(t.status, "off"), y = kt(t.mark, "removed");
    for (vt(t.label).forEach(([$, v], w) => {
      const k = this.labels[w];
      k && (k.set($, { x: b, y: g - at.span.line / 2, anchor: "start", width: 1e5, line: at.span.line }), k.opacity(v), k.strike(y), k.fill(Nc(Math.max(m, y))));
    }), b += (c === null ? 0 : l.width(c, at.span)) + X.sep; this.durations.length < n.length; ) this.durations.push(x(this.doc, "text", { class: "rv-tl-duration rv-mono rv-tl-halo" }, this.root));
    return this.durations.forEach(($, v) => {
      const w = n[v];
      if (!w) {
        I($, 0);
        return;
      }
      fi($, w.text), C($, "x", b), C($, "y", g + Re(at.duration.size)), I($, w.opacity);
    }), b += l.width(h, at.duration), this.badge.draw(t.badge, { x: b + X.badgeGap + _e.overhang, y: g, scale: 1, align: "start" }), this.status.draw(t.status, { x: e.x + e.width / 2, y: e.y + e.height / 2, scale: Aa }, r), { x: p, y: g - at.span.line / 2, width: f, height: at.span.line };
  }
}
class sz {
  constructor(t, e, n, o, i, r, a, l, c, h) {
    this.doc = t, this.defs = o, this.id = i, this.text = r, this.lane = a, this.layout = l, this.env = c, this.hatch = h, this.barRoot = x(t, "g", { class: "rv-tl-span", "data-id": i }, e), this.textRoot = x(t, "g", { class: a.group !== null ? "rv-tl-span-text rv-tl-in-group" : "rv-tl-span-text" }, n);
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
    const e = pm(this.layout, t.start, t.end);
    return { x: e.left, y: this.lane.barY - X.bar / 2, width: e.right - e.left, height: X.bar };
  }
  textRect(t, e) {
    const n = this.barRect(t);
    return { x: ui(n.x + n.width / 2, e, this.layout.textLeft, this.layout.textRight), y: this.text.y - at.span.line / 2, width: e, height: at.span.line };
  }
  covers() {
    return this.shown <= 0 ? [] : this.texts.flatMap((t) => t.covers());
  }
  draw(t, e, n, o) {
    const i = t && e ? t.visible * qt(t) : 0;
    if (this.shown = i, I(this.barRoot, i), I(this.textRoot, i), !(!t || !e || i <= 0)) {
      for (; this.bars.length < e.copies.length; ) this.bars.push(new tz(this.doc, this.barRoot, this.defs, `${this.env.idPrefix}-tlclip-${this.id}-${String(this.bars.length)}`, this.hatch));
      for (; this.texts.length < e.copies.length; ) this.texts.push(new ez(this.doc, this.textRoot, this.env));
      this.bars.forEach((r, a) => {
        const l = e.copies[a];
        if (!l) {
          r.draw(t, { x: 0, y: 0, width: 0, height: 0 }, { start: 0, end: 0 }, [], 0);
          return;
        }
        r.draw(t, this.barRect(l), l, n, l.opacity);
      }), this.texts.forEach((r, a) => {
        const l = e.copies[a];
        if (!l) {
          I(r.root, 0);
          return;
        }
        r.draw(t, this.barRect(l), e.durations, this.text, this.layout, o, l.opacity);
      });
    }
  }
}
class nz {
  constructor(t, e, n, o, i, r, a, l, c, h) {
    this.doc = t, this.diamondLayer = n, this.textLayer = o, this.id = i, this.text = r, this.lane = a, this.layout = l, this.env = c, this.hatch = h, this.guideRoot = x(t, "g", { class: "rv-tl-event-guide" }, e), this.root = x(t, "g", { class: "rv-tl-event", "data-id": i }, this.diamondLayer), this.textRoot = x(t, "g", { class: a?.group ? "rv-tl-event-text rv-tl-in-group" : "rv-tl-event-text" }, this.textLayer);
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
    const e = X.diamond / 2;
    return { x: ps(this.layout, t) - e, y: this.centreY() - e, width: X.diamond, height: X.diamond };
  }
  textRect(t, e) {
    return { x: ui(ps(this.layout, t), e, this.layout.textLeft, this.layout.textRight), y: this.text.y - at.span.line / 2, width: e, height: at.span.line };
  }
  outline(t) {
    const e = this.box(t), n = X.diamond / 2;
    return { d: Ia(n, n, n), x: e.x, y: e.y, box: e };
  }
  covers() {
    return this.shown <= 0 ? [] : this.copies.flatMap((t) => [t.status.cover((e) => e === "idle" ? null : Tt.status(e)), t.mark.cover(Tt.mark)]).filter((t) => t !== null);
  }
  copy(t) {
    let e = this.copies[t];
    if (!e) {
      const n = x(this.doc, "g", {}, this.root), o = new ye(this.doc, x(this.doc, "g", {}, n)), i = x(this.doc, "path", { class: "rv-tl-light" }, n), r = [0, 1].map(() => x(this.doc, "path", { class: "rv-tl-faint" }, n)), a = x(this.doc, "path", { class: "rv-hatch-fill", fill: this.hatch }, n), l = [0, 1].map(() => ({ el: x(this.doc, "path", { class: "rv-tl-outline" }, n), mark: void 0 }));
      e = { root: n, fill: i, pending: r, hatch: a, outlines: l, status: $m(this.doc, n), mark: Jr(this.doc, n), rings: o }, this.copies[t] = e;
    }
    return e;
  }
  label(t) {
    let e = this.labels[t];
    if (!e) {
      const n = x(this.doc, "g", {}, this.textRoot);
      e = { root: n, blocks: [0, 1].map(() => new Ht(this.doc, n, "rv-tl-span-label rv-tl-halo", at.span, this.env.measure)) }, this.labels[t] = e;
    }
    return e;
  }
  drawGuides(t, e) {
    if (this.lane === null) {
      for (; this.guides.length < t.length; ) this.guides.push(new Wc(this.doc, this.guideRoot, "rv-tl-guide-line", this.layout.blocks));
      this.guides.forEach((n, o) => {
        const i = t[o];
        I(n.root, i?.opacity ?? 0), i && i.opacity > 0 && n.draw(ps(this.layout, i.time), e);
      });
    }
  }
  draw(t, e, n, o, i) {
    const r = t ? t.visible * qt(t) : 0;
    this.shown = r;
    for (const f of [this.guideRoot, this.root, this.textRoot]) I(f, r);
    if (!t || r <= 0) return;
    const a = this.centreY(), l = X.diamond / 2, c = kt(t.status, "off"), h = kt(t.mark, "removed"), u = Math.max(...[t.label.from, t.label.to].map((f) => f === null ? 0 : this.env.measure.width(f, at.span))), d = Math.max(e.length, this.copies.length, this.labels.length);
    for (let f = 0; f < d; f++) {
      const p = e[f], g = this.copy(f), b = this.label(f);
      if (I(g.root, p?.opacity ?? 0), I(b.root, p?.opacity ?? 0), !p || p.opacity <= 0) continue;
      const m = ps(this.layout, p.time), y = Ia(m, a, l);
      C(g.fill, "d", y), I(g.fill, 1 - c), g.pending.forEach((v, w) => {
        const k = n[w], E = k !== void 0 && p.time > k.time;
        C(v, "d", y), I(v, E && k ? k.opacity * (1 - c) : 0);
      }), C(g.hatch, "d", y), I(g.hatch, kt(t.status, "error")), Dc(g.outlines, t, y, "rv-tl-outline"), g.status.draw(t.status, { x: m - l, y: a - l, scale: Md }, o), g.mark.draw(t.mark, { x: m - l, y: a + l, scale: Md }, 0), g.rings.draw(t.pulses, (v) => ({ d: Ia(m, a, l + v * Math.SQRT2) }));
      const $ = ui(m, u, this.layout.textLeft, this.layout.textRight);
      vt(t.label).forEach(([v, w], k) => {
        const E = b.blocks[k];
        E && (E.set(v, { x: $ + u / 2, y: this.text.y - at.span.line / 2, anchor: "middle", width: 1e5, line: at.span.line }), E.opacity(w), E.strike(h), E.fill(Nc(Math.max(c, h))));
      });
    }
    this.drawGuides(e, i);
  }
}
class oz {
  constructor(t, e, n, o) {
    this.doc = t, this.parent = e, this.layout = n, this.env = o;
  }
  doc;
  parent;
  layout;
  env;
  items = [];
  shownTabs = [];
  tabRect(t, e) {
    const n = this.layout, o = this.env.measure.width(e, at.tab) + 2 * X.tabPadX, i = n.tabBottom - X.tabHeight;
    return { x: Math.max(n.frameLeft, Math.min(n.bounds.width - n.frameLeft - o, ps(n, t) - o / 2)), y: i, width: o, height: X.tabHeight };
  }
  tabs() {
    return this.shownTabs;
  }
  draw(t, e) {
    for (; this.items.length < t.length; ) {
      const n = x(this.doc, "g", { class: "rv-tl-now" }, this.parent), o = new Wc(this.doc, n, "rv-tl-now-line", [{ top: this.layout.tabBottom, bottom: this.layout.axisY, group: null }, ...this.layout.blocks]), i = x(this.doc, "rect", { class: "rv-tl-tab", rx: 4 }, n), r = x(this.doc, "text", { class: "rv-tl-tab-text rv-mono", "text-anchor": "middle" }, n);
      this.items.push({ root: n, column: o, tab: i, text: r });
    }
    this.shownTabs = [], this.items.forEach((n, o) => {
      const i = t[o];
      if (I(n.root, i?.opacity ?? 0), !i || i.opacity <= 0) return;
      const r = ps(this.layout, i.time), a = this.tabRect(i.time, i.tab);
      this.shownTabs.push(a), n.column.draw(r, e), C(n.tab, "x", a.x), C(n.tab, "y", a.y), C(n.tab, "width", a.width), C(n.tab, "height", a.height), fi(n.text, i.tab), C(n.text, "x", a.x + a.width / 2), C(n.text, "y", a.y + a.height / 2 + Re(at.tab.size));
    });
  }
}
class iz {
  constructor(t, e) {
    this.engine = t, this.env = e;
    const n = e.document;
    this.model = t.model, this.aspect = Il(e.aspect), this.portrait = e.aspect < 1, this.layout = GR(t.model, e.measure, this.aspect, this.portrait);
    const o = this.layout;
    this.element = x(n, "g", { class: "rv-scene rv-timeline" });
    const i = x(n, "defs", {}, this.element), r = `${e.idPrefix}-hatch`;
    this.pattern = x(n, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, i), x(n, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    const a = `url(#${r})`;
    this.world = x(n, "g", { class: "rv-world" }, this.element), this.content = x(n, "g", { class: "rv-content" }, this.world);
    const l = () => x(n, "g", {}, this.content), c = l(), h = l(), u = l(), d = l(), f = l(), p = l(), g = l(), b = l(), m = l(), y = l();
    this.tickGuides = o.ticks.map(() => new Wc(n, u, "rv-tl-tick-guide", o.blocks)), x(n, "line", { class: "rv-tl-axis", x1: o.x0, x2: o.x0 + o.length, y1: o.axisY, y2: o.axisY }, u);
    for (const v of o.ticks) {
      x(n, "line", { class: "rv-tl-axis", x1: v.x, x2: v.x, y1: o.axisY - 4, y2: o.axisY }, u);
      const w = x(n, "text", { class: "rv-tl-tick rv-mono", x: v.labelX, y: o.tickY + Re(at.tick.size), "text-anchor": v.anchor }, y);
      w.textContent = v.label;
    }
    for (const v of this.model.groups) {
      const w = o.groups.get(v);
      w && this.groups.set(v, new JR(n, c, f, v, w, e));
    }
    let $ = null;
    for (const v of this.model.lanes) {
      const w = o.lanes.get(v);
      if (!w) continue;
      const k = $ !== null && Math.abs($.top + $.height - w.top) < 0.5;
      this.lanes.set(v, new QR(n, h, v, w, o, k, e)), $ = w;
    }
    for (const v of this.model.spans) {
      const w = o.texts.get(v), k = o.lanes.get(this.model.laneOf(v) ?? "");
      w && k && this.spans.set(v, new sz(n, p, m, i, v, w, k, o, e, a));
    }
    for (const v of this.model.events) {
      const w = o.texts.get(v), k = this.model.laneOf(v), E = k === null ? null : o.lanes.get(k) ?? null;
      w && this.events.set(v, new nz(n, d, b, m, v, w, E, o, e, a));
    }
    this.now = new oz(n, g, o, e);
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
    return Il(t) === this.aspect && t < 1 === this.portrait;
  }
  stepOf(t) {
    return Math.min(this.engine.stepCount - 1, Math.max(-1, t));
  }
  spanRect(t, e) {
    const n = this.spans.get(t), o = this.model.lasting(this.stepOf(e)).spans.get(t);
    return n && o ? n.barRect(o) : void 0;
  }
  eventRect(t, e) {
    const n = this.events.get(t), o = this.model.lasting(this.stepOf(e)).events.get(t);
    return n && o !== void 0 ? n.box(o) : void 0;
  }
  spanTextRect(t, e) {
    const n = this.spans.get(t), o = this.engine.state(this.stepOf(e)), i = this.model.lasting(this.stepOf(e)).spans.get(t);
    if (!n || !i) return;
    const r = o.objects.get(t), a = fm({ label: r?.label ?? null, duration: rn(i.start, i.end, this.model.unit), badge: r?.badge ?? null, marked: (r?.mark ?? null) !== null }, this.env.measure);
    return n.textRect(i, a);
  }
  eventTextRect(t, e) {
    const n = this.events.get(t), o = this.model.lasting(this.stepOf(e)).events.get(t), i = this.engine.state(this.stepOf(e)).objects.get(t)?.label ?? null;
    if (!(!n || o === void 0 || i === null))
      return n.textRect(o, this.env.measure.width(i, at.span));
  }
  placeOf(t) {
    if (this.placeCache.has(t)) return this.placeCache.get(t);
    const e = this.model.typeOf(t);
    let n;
    if (e === "group") n = this.layout.groups.get(t)?.rect;
    else if (e === "lane") n = this.layout.lanes.get(t)?.row;
    else if (e === "span" || e === "event") {
      const o = [];
      for (let i = -1; i < this.engine.stepCount; i++) {
        const r = e === "span" ? this.spanRect(t, i) : this.eventRect(t, i), a = e === "span" ? this.spanTextRect(t, i) : this.eventTextRect(t, i);
        r && o.push(r), a && o.push(a);
      }
      n = o.length > 0 ? ie(o) : void 0;
    }
    return this.placeCache.set(t, n), n;
  }
  bounds(t, e) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const n = t.ids.map((o) => this.placeOf(o)).filter((o) => o !== void 0);
    return n.length === 0 ? this.bounds({ kind: "all" }, e) : { rect: gt(ie(n), qR), scale: 1 };
  }
  anchor(t, e) {
    const n = this.model.typeOf(t);
    if (n === "group") return this.groups.get(t)?.titleRect();
    if (n === "lane") return this.lanes.get(t)?.labelRect();
    if (n === "span") return this.spanTextRect(t, e.step) ?? this.spanRect(t, e.step);
    if (n === "event") return this.eventRect(t, e.step);
  }
  obstacles(t) {
    const e = this.obstacleCache.get(t);
    if (e) return e;
    const n = this.engine.state(this.stepOf(t)), o = [], i = [], r = this.layout;
    o.push({ x: r.x0 - 30, y: r.tickY - at.tick.line / 2, width: r.length + 60, height: at.tick.line }), i.push([{ x: r.x0, y: r.axisY }, { x: r.x0 + r.length, y: r.axisY }]);
    for (const [c, h] of this.groups) n.drawn.has(c) && o.push(gt(h.titleRect(this.env.measure.width(n.objects.get(c)?.label ?? "", at.group)), Gn));
    for (const [c, h] of this.lanes) {
      if (!n.drawn.has(c)) continue;
      const u = n.objects.get(c), d = Math.max(this.env.measure.width(u?.label ?? "", at.lane), u?.sublabel ? this.env.measure.width(u.sublabel, at.sub) : 0), f = h.labelRect();
      o.push(gt({ ...f, width: d + (u?.badge ? X.badgeGap + Kt(u.badge, this.env.measure) : 0) }, Gn));
    }
    for (const c of this.spans.keys()) {
      if (!n.drawn.has(c)) continue;
      const h = this.spanRect(c, t), u = this.spanTextRect(c, t);
      h && o.push(gt(h, Gn)), u && o.push(gt(u, Gn));
    }
    for (const c of this.events.keys()) {
      if (!n.drawn.has(c)) continue;
      const h = this.eventRect(c, t), u = this.eventTextRect(c, t);
      h && o.push(gt(h, Gn + 4)), u && o.push(gt(u, Gn));
    }
    const a = this.model.lasting(this.stepOf(t)).now;
    if (a !== null) {
      const c = ps(r, a);
      o.push({ x: c - 30, y: r.tabY, width: 60, height: r.axisY - r.tabY }), i.push([{ x: c, y: r.axisY }, { x: c, y: r.bottom }]);
    }
    const l = { rects: o, lines: i };
    return this.obstacleCache.set(t, l), l;
  }
  draw(t, e) {
    Math.abs(e.zoom - this.zoom) < 2e-3 || (this.zoom = e.zoom, C(this.pattern, "patternTransform", `scale(${M(1 / Math.max(0.05, e.zoom))}) rotate(45)`));
    for (const [o, i] of this.groups) i.draw(t.objects.get(o));
    for (const [o, i] of this.lanes) i.draw(t.objects.get(o));
    for (const [o, i] of this.spans) i.draw(t.objects.get(o), t.spans.get(o), t.now, t.busyPhase);
    const n = (o) => o.group === null ? 1 : t.objects.get(o.group)?.visible ?? 0;
    this.tickGuides.forEach((o, i) => o.draw(this.layout.ticks[i]?.x ?? 0, n));
    for (const [o, i] of this.events) i.draw(t.objects.get(o), t.events.get(o)?.copies ?? [], t.now, t.busyPhase, n);
    this.now.draw(t.now, n);
  }
  covers() {
    const t = [];
    for (const e of this.groups.values()) t.push(...e.covers());
    for (const e of this.lanes.values()) t.push(...e.covers());
    for (const e of this.spans.values()) t.push(...e.covers());
    for (const e of this.events.values()) t.push(...e.covers());
    for (const e of this.now.tabs()) t.push({ rect: e, radius: 4 });
    return t;
  }
  shapes(t) {
    return YR(this, t);
  }
  shapeOfSpan(t, e) {
    const n = this.spans.get(t);
    if (!n) return null;
    const o = e.frame?.spans.get(t)?.copies, i = o && o.length > 0 ? o.reduce((a, l) => l.opacity >= a.opacity ? l : a) : this.model.lasting(this.stepOf(e.step)).spans.get(t);
    if (!i) return null;
    const r = n.barRect(i);
    return r.width >= KR ? { id: t, form: "inset", rect: r } : { id: t, form: "body", rect: r, radius: r.height / 2 };
  }
  shapeOfEvent(t, e) {
    const n = this.events.get(t);
    if (!n) return null;
    const o = e.frame?.events.get(t)?.copies, i = o && o.length > 0 ? o.reduce((r, a) => a.opacity >= r.opacity ? a : r).time : this.model.lasting(this.stepOf(e.step)).events.get(t);
    return i === void 0 ? null : { id: t, form: "body", rect: n.box(i), radius: 0, outline: n.outline(i) };
  }
  destroy() {
    this.element.remove();
  }
}
class rz {
  constructor(t) {
    this.scene = t, this.model = new jc(t), this.machine = new We(this.model.index, t.steps, um(this.model)), this.selection = XR(this);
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
  frame(t, e, n, o) {
    return t < 0 ? wd(this.model, this.machine, -1, 0, o, !1) : RR(this.model, this.machine, t, e, n, o);
  }
  leaving(t, e, n) {
    return wd(this.model, this.machine, t, e, n, !0);
  }
  createView(t) {
    return new iz(this, t);
  }
}
function Jn(s) {
  const t = {};
  for (const [e, n] of Object.entries(s)) n !== void 0 && (t[e] = n);
  return t;
}
function az(s) {
  const { times: t, ...e } = s, n = Jn({ ...e });
  if (t !== void 0) {
    const o = {};
    for (const [i, r] of Object.entries(t)) o[i] = r === null ? null : Jn({ ...r });
    n.times = o;
  }
  return n;
}
function lz(s) {
  const t = {
    version: 1,
    template: "timeline",
    title: s.title,
    unit: s.unit,
    groups: (s.groups ?? []).map((e) => Jn({ ...e })),
    lanes: s.lanes.map((e) => Jn({ ...e })),
    spans: (s.spans ?? []).map((e) => Jn({ ...e })),
    events: (s.events ?? []).map((e) => Jn({ ...e })),
    steps: s.steps.map(az)
  };
  return s.id !== void 0 && (t.id = s.id), s.summary !== void 0 && (t.summary = s.summary), s.clock !== void 0 && (t.clock = s.clock), t;
}
const cz = "color-mix(in srgb, var(--rv-middle) 45%, var(--rv-paper))", hz = "color-mix(in srgb, var(--rv-middle) 12%, var(--rv-paper))", uz = `
.rv-root .rv-tl-group-front .rv-group-outline { fill: none; }
.rv-root .rv-tl-light { fill: ${cz}; }
.rv-root .rv-tl-faint { fill: ${hz}; }
.rv-root .rv-tl-outline { fill: none; stroke: var(--rv-text); stroke-width: 1.2; stroke-linejoin: round; }
.rv-root .rv-tl-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-tl-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 5 3; }
.rv-root .rv-tl-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 4 3; }
.rv-root .rv-tl-axis { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-tick { fill: var(--rv-text-2); font-size: ${String(at.tick.size)}px; font-weight: ${String(at.tick.weight)}; }
.rv-root .rv-tl-tick-guide { stroke: var(--rv-mid); stroke-opacity: 0.16; stroke-width: 1; }
.rv-root .rv-tl-rule { stroke: var(--rv-mid); stroke-opacity: 0.45; stroke-width: 0.8; }
.rv-root .rv-tl-guide-line { stroke: var(--rv-mid); stroke-width: 1; }
.rv-root .rv-tl-now-line { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-tl-tab { fill: var(--rv-accent-fill); }
.rv-root .rv-tl-tab-text { fill: var(--rv-on-accent); font-size: ${String(at.tab.size)}px; font-weight: ${String(at.tab.weight)}; }
.rv-root .rv-tl-lane-label { fill: var(--rv-text); font-size: ${String(at.lane.size)}px; font-weight: ${String(at.lane.weight)}; }
.rv-root .rv-tl-lane-sub { fill: var(--rv-text-2); font-size: ${String(at.sub.size)}px; font-weight: ${String(at.sub.weight)}; }
.rv-root .rv-tl-span-label { fill: var(--rv-text); font-size: ${String(at.span.size)}px; font-weight: ${String(at.span.weight)}; }
.rv-root .rv-tl-duration { fill: var(--rv-text-2); font-size: ${String(at.duration.size)}px; font-weight: ${String(at.duration.weight)}; }
.rv-root .rv-tl-halo, .rv-root .rv-tl-halo text { paint-order: stroke; stroke: var(--rv-bg); stroke-width: 3px; stroke-linejoin: round; }
.rv-root .rv-tl-in-group .rv-tl-halo, .rv-root .rv-tl-in-group .rv-tl-halo text { stroke: var(--rv-frame-fill); }
.rv-root .rv-tl-markbar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-tl-markbar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-tl-markbar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-tl-markbar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
`, Sd = hn({
  name: "timeline",
  summary: "When things happen and how long they take, as bars on one time axis with measured or scheduled times: requests in a waterfall, work done one after another against the same work in parallel, a build or a speed fix before and after, the waits between the retries of one call, from a log or a schedule, the jobs of a schedule; a now line shows what has finished by a given moment. Not for the order of calls when their length does not matter (sequence), stages without times (pipeline), totals compared as numbers (chart), or the statuses of one thing (states).",
  example: "timeline-parallel-requests.json",
  schema: aR,
  css: uz,
  normalise: lz,
  check: MR,
  size: (s) => J_(s),
  engine: (s) => new rz(s)
});
function dz(s, t) {
  if (typeof s != "object" || s === null || Array.isArray(s)) return s;
  const e = s.lanes;
  if (!Array.isArray(e)) return s;
  let n = !1;
  const o = e.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    const { hidden: a, ...l } = i, c = typeof l.id == "string" ? l.id : String(r);
    return t(r, c), n = !0, l;
  });
  return n ? { ...s, lanes: o } : s;
}
const fz = {
  ...Sd,
  validate(s, t) {
    const e = t.sink.errors.length, n = dz(s, (i, r) => t.sink.error(["lanes", i, "hidden"], `Lane ${JSON.stringify(r)} has "hidden".`, "Lanes cannot be hidden. Put the lane in a group and hide the group.")), o = Sd.validate(n, t);
    return t.sink.errors.length > e ? void 0 : o;
  }
}, pz = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  chart: lT,
  checklist: E_,
  flow: m$,
  pipeline: v2,
  sequence: xM,
  states: SS,
  table: IO,
  timeline: fz
}, Symbol.toStringTag, { value: "Module" })), jr = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Od(s) {
  const t = jr.indexOf(s);
  return t < 0 ? jr.length : t;
}
const bi = new Map(
  Object.values(pz).sort((s, t) => Od(s.name) - Od(t.name) || (s.name < t.name ? -1 : s.name > t.name ? 1 : 0)).map((s) => [s.name, s])
), Zn = "http://www.w3.org/2000/svg";
class gz {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Gl();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(t) {
    const e = this.scene.steps[t];
    if (!e) throw new RangeError(`No step ${String(t)} in this scene.`);
    return e.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Ft.short } }] : [];
  }
  base(t) {
    const e = { kind: "all" };
    return { common: { titles: t, callouts: [], camera: { from: e, to: e, p: 1, fade: 1 }, sceneFade: 1 }, label: se(this.scene.title, this.scene.title, 1) };
  }
  frame(t, e, n, o) {
    if (t < 0) return this.base([]);
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = gs(e, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const l = this.scene.steps[t]?.title, c = Qt(n.byId.get("title"), e);
    return l !== void 0 && c > 0 && i.push({ key: `title:${String(t)}`, step: t, text: l, opacity: c }), this.base(i);
  }
  leaving(t, e, n) {
    const o = this.scene.steps[t]?.title, i = gs(e, n);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new mz(this.scene, t);
  }
}
const Fn = { x: 0, y: 0, width: 420, height: 160 };
class mz {
  element;
  world;
  content;
  constructor(t, e) {
    const n = e.document;
    this.element = n.createElementNS(Zn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = n.createElementNS(Zn, "g"), this.element.appendChild(this.world), this.content = n.createElementNS(Zn, "g"), this.world.appendChild(this.content);
    const o = n.createElementNS(Zn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Fn.width)), o.setAttribute("height", String(Fn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = n.createElementNS(Zn, "text");
    i.setAttribute("x", String(Fn.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = n.createElementNS(Zn, "text");
    r.setAttribute("x", String(Fn.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
  }
  bounds() {
    return { rect: { ...Fn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Fn }], lines: [] };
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
const bz = { drawn: bi, named: jr };
function Mm(s) {
  return Nx(s, bz);
}
function vz(s) {
  const t = bi.get(s.template);
  return t ? t.engine(s) : new gz(s);
}
function Gc(s) {
  return new Wx(s, vz);
}
function Sm(s) {
  const t = Mm(s);
  if (!t.ok) throw new Dl(t.issues, t.warnings);
  return Gc(t.value);
}
function kC(s) {
  const t = Sm(s);
  return t.flat.map((e) => t.stepInfo(e.index));
}
const wz = `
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
  font-family: ${Qa};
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
.rv-root text { font-family: ${Qa}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${ep}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${j.frameTitle.size}px; font-weight: ${j.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${j.stubName.size}px; font-weight: ${j.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${j.label.size}px; font-weight: ${j.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${j.sublabel.size}px; font-weight: ${j.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${j.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${j.groupLabel.size}px; font-weight: ${j.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${j.edgeLabel.size}px; font-weight: ${j.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${j.badge.size}px; font-weight: ${j.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${j.title.size}px; font-weight: ${j.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${j.callout.size}px; font-weight: ${j.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function yz(s) {
  return wz.replace(/PREFIX/g, s);
}
const Om = {
  maxScale: ht.maxScale,
  pad: ht.pad
};
function Em(s) {
  return { x: s.width / 2, y: s.top + (s.height - s.top) / 2 };
}
function Qn(s, t) {
  const e = s.rect, n = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = n / Math.max(1, e.width), r = o / Math.max(1, e.height), a = Om.maxScale / Math.max(1e-6, s.scale), l = Math.max(1e-4, Math.min(i, r, a));
  return { cx: e.x + e.width / 2, cy: e.y + e.height / 2, zoom: l };
}
function Tm(s, t, e, n) {
  if (e <= 0) return s;
  if (e >= 1) return t;
  const o = Em(n), i = Math.exp(Math.log(s.zoom) * (1 - e) + Math.log(t.zoom) * e), r = t.zoom / s.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: s.cx + (t.cx - s.cx) * e, cy: s.cy + (t.cy - s.cy) * e, zoom: i };
  const a = o.x + t.zoom * (s.cx - t.cx) / (1 - r), l = o.y + t.zoom * (s.cy - t.cy) / (1 - r), c = (a - o.x) / s.zoom + s.cx, h = (l - o.y) / s.zoom + s.cy;
  return { cx: c - (a - o.x) / i, cy: h - (l - o.y) / i, zoom: i };
}
function to(s, t) {
  const e = Em(t);
  return { x: e.x - s.cx * s.zoom, y: e.y - s.cy * s.zoom, scale: s.zoom };
}
function yn(s, t, e, n) {
  const o = to(s, t);
  return { x: o.x + e * o.scale, y: o.y + n * o.scale };
}
const de = {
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
  sided: [80, 64],
  narrowCost: 2e3,
  bigShare: 0.25
};
class xz {
  constructor(t, e, n) {
    this.doc = t, this.measure = n, this.root = x(t, "g", { class: "rv-hud" }, e), this.noteLayer = x(t, "g", {}, this.root), this.titleLayer = x(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, e) {
    const n = /* @__PURE__ */ new Set(), o = vp(e);
    for (const i of t) {
      n.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = x(this.doc, "g", {}, this.titleLayer), l = x(this.doc, "rect", { class: "rv-title-rule", x: $t.titleX, y: $t.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: l, text: new Ht(this.doc, a, "rv-title-text", j.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: $t.titleX + 13, y: $t.titleY, anchor: "start", width: o, line: j.title.line }), C(r.rule, "height", Math.max(1, r.text.lineCount()) * j.title.line - 4), I(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      n.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, e = $t.noteMax) {
    const n = we(t, j.callout, e, this.measure);
    let o = 0;
    for (const i of n) o = Math.max(o, this.measure.width(i, j.callout));
    return { width: Math.ceil(o) + 2 * $t.notePadX, height: n.length * j.callout.line + 2 * $t.notePadY, lines: n };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, e, n, o, i, r = [], a, l = null) {
    const c = de.bigShare * i.width * i.height, h = r.filter((g) => g.width * g.height <= c), u = a ? [$t.noteMax] : [$t.noteMax, ...de.narrower.filter((g) => g < $t.noteMax)], d = (g, b) => {
      let m = null;
      return (g !== null && !a ? [...u, ...de.sided] : u).forEach((y, $) => {
        if (m && m.score < b) return;
        const v = this.placeWrapped(t, y, e, n, o, i, h, a, g);
        if (!Number.isFinite(v.score)) return;
        const w = v.score + $ * de.narrowCost;
        (!m || w < m.score) && (m = { score: w, placement: v.placement });
      }), m;
    };
    return ((l !== null ? d(l, de.leaderText) : null) ?? d(null, de.cover))?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: $t.noteMax };
  }
  placeWrapped(t, e, n, o, i, r, a, l, c = null) {
    const h = l ?? this.noteSize(t, e), u = h.width, d = h.height, f = n.x + n.width / 2, p = n.y + n.height / 2, g = (O) => Math.max(r.x, Math.min(r.x + r.width - u, O)), b = (O) => Math.max(r.y, Math.min(r.y + r.height - d, O)), m = [];
    for (const O of de.rings) {
      const R = $t.noteGap + O;
      for (const T of de.angles) {
        const z = Math.cos(T * Math.PI / 180), P = -Math.sin(T * Math.PI / 180), W = Math.min(
          Math.abs(z) > 1e-6 ? (n.width / 2 + R + u / 2) / Math.abs(z) : 1 / 0,
          Math.abs(P) > 1e-6 ? (n.height / 2 + R + d / 2) / Math.abs(P) : 1 / 0
        );
        m.push([g(f + z * W - u / 2), b(p + P * W - d / 2)]);
      }
    }
    const y = Math.min(de.grid, Math.max(de.gridMin, Math.round(Math.min(r.width, r.height) / de.gridCells)));
    for (let O = r.y; O <= r.y + r.height - d; O += y)
      for (let R = r.x; R <= r.x + r.width - u; R += y) m.push([R, O]);
    const $ = (O) => Wn(O, n) >= 0.5 * Math.min(O.width * O.height, n.width * n.height), v = o.rects.filter((O) => !$(O)), w = [];
    for (const O of o.lines)
      for (let R = 0; R + 1 < O.length; R++) {
        const T = O[R], z = O[R + 1];
        w.push([T.x, T.y, z.x, z.y]);
      }
    let k = m[0] ?? [f, p], E = 1 / 0;
    return m.forEach(([O, R], T) => {
      if (c === "left" && O + u > n.x - $t.noteGap / 2 || c === "right" && O < n.x + n.width + $t.noteGap / 2) return;
      const z = { x: O, y: R, width: u, height: d }, P = Math.max(O, Math.min(f, O + u)), W = Math.max(R, Math.min(p, R + d)), N = Math.max(n.x, Math.min(P, n.x + n.width)), ot = Math.max(n.y, Math.min(W, n.y + n.height));
      let U = T * de.order + Math.hypot(P - N, W - ot) * de.length;
      Wn(z, n) > 0 && (U += de.forbid);
      for (const Q of a) (Wn(z, Q) > 0 || Wn(Q, n) === 0 && yo(P, W, N, ot, Q)) && (U += de.forbid);
      for (const Q of i) {
        if (U >= E) return;
        Wn(z, Q.bubble) > 0 && (U += de.forbid), yo(P, W, N, ot, Q.bubble) && (U += de.forbid);
        const [lt, Y, J, xt] = Q.leader;
        yo(lt, Y, J, xt, z) && (U += de.forbid);
      }
      let q = 0, rt = 0;
      for (const Q of v) {
        if (U >= E) return;
        const lt = Wn(z, Q);
        lt > 0 && (q += lt, rt++), yo(P, W, N, ot, Q) && (U += de.leaderText);
      }
      q > 0 && (U += de.cover + rt * de.object + q * de.area);
      for (const [Q, lt, Y, J] of w) {
        if (U >= E) return;
        yo(Q, lt, Y, J, z) && (U += de.line);
      }
      U < E && (E = U, k = [O, R]);
    }), { score: E, placement: { dx: k[0] - f, dy: k[1] - p, width: u, height: d, wrap: e } };
  }
  leader(t, e) {
    const n = t.x + t.width / 2, o = t.y + t.height / 2, i = n + e.dx, r = o + e.dy, a = Math.max(i, Math.min(n, i + e.width)), l = Math.max(r, Math.min(o, r + e.height)), c = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(l, t.y + t.height));
    return [a, l, c, h];
  }
  drawNote(t, e, n) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = x(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [y, $] of this.notes) Ed(y, t.key) > 0 && (p === null || Ed(y, this.keyOf(p)) < 0) && (p = $.root);
      this.noteLayer.insertBefore(f, p);
      const g = x(this.doc, "line", { class: "rv-note-leader" }, f), b = x(this.doc, "circle", { class: "rv-note-dot", r: $t.noteDot }, f), m = x(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: m, leader: g, dot: b, text: new Ht(this.doc, f, "rv-note-text", j.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = e.x + e.width / 2, r = e.y + e.height / 2, a = i + n.dx, l = r + n.dy;
    C(o.box, "x", a), C(o.box, "y", l), C(o.box, "width", n.width), C(o.box, "height", n.height), o.text.set(t.text, { x: a + $t.notePadX, y: l + $t.notePadY, anchor: "start", width: n.wrap + 1, line: j.callout.line });
    const c = Math.max(a, Math.min(i, a + n.width)), h = Math.max(l, Math.min(r, l + n.height)), u = Math.max(e.x, Math.min(c, e.x + e.width)), d = Math.max(e.y, Math.min(h, e.y + e.height));
    return C(o.leader, "x1", c), C(o.leader, "y1", h), C(o.leader, "x2", u), C(o.leader, "y2", d), C(o.dot, "cx", u), C(o.dot, "cy", d), I(o.root, t.opacity), { x: a, y: l, width: n.width, height: n.height };
  }
  keyOf(t) {
    for (const [e, n] of this.notes) if (n.root === t) return e;
    return "";
  }
  retainNotes(t) {
    for (const [e, n] of this.notes)
      t.has(e) || (n.root.remove(), this.notes.delete(e));
  }
  clear() {
    this.drawTitles([], 0), this.retainNotes(/* @__PURE__ */ new Set());
  }
}
function Ed(s, t) {
  const e = s.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(e.length, n.length); o++) {
    const i = e[o], r = n[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
  }
  return 0;
}
const Wt = {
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
}, De = 1e5, kz = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(Wt.pointWidth)}; }
.rv-root .rv-sign-line { stroke-linecap: butt; stroke-linejoin: round; }
.rv-root .rv-sign-inset.rv-sign-select, .rv-root .rv-sign-inset.rv-sign-hover { stroke-width: 1.4; }
.rv-root .rv-sign-inset.rv-sign-bracket { stroke-width: 2.2; }
.rv-root .rv-sign-inset.rv-sign-focus { stroke-width: 1.8; stroke-dasharray: 0.01 3.6; }
.rv-root .rv-sign-halo.rv-sign-inset { stroke: var(--rv-paper); stroke-opacity: 1; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-select, .rv-root .rv-sign-halo.rv-sign-inset.rv-sign-hover { stroke-width: 4.4; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-bracket { stroke-width: 5.2; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-focus { stroke-width: 4.8; }
.rv-root .rv-sign-halo.rv-sign-inset.rv-sign-point { stroke-width: 8; }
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
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(j.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(j.callout.size)}px; font-weight: ${String(j.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(j.callout.size)}px; font-weight: ${String(j.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, $z = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function Is(s, t) {
  const e = t({ x: s.x, y: s.y }), n = t({ x: s.x + s.width, y: s.y + s.height });
  return { x: Math.min(e.x, n.x), y: Math.min(e.y, n.y), width: Math.abs(n.x - e.x), height: Math.abs(n.y - e.y) };
}
function Td(s, t) {
  if (s.form !== "line") return Is(s.rect, t);
  let e = 1 / 0, n = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    e = Math.min(e, a.x), n = Math.min(n, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of s.points) r(t(a));
  for (const a of s.areas) {
    const l = Is(a, t);
    r(l), r({ x: l.x + l.width, y: l.y + l.height });
  }
  return { x: e, y: n, width: Math.max(0, o - e), height: Math.max(0, i - n) };
}
function er(s, t) {
  return { x: s.x - t, y: s.y - t, width: Math.max(0, s.width + 2 * t), height: Math.max(0, s.height + 2 * t) };
}
function Mz(s) {
  return s.map((t, e) => `${e === 0 ? "M" : "L"}${M(t.x)} ${M(t.y)}`).join("");
}
function _d(s, t) {
  const e = Math.min(t, s.width / 3, s.height / 3), n = s.x, o = s.y, i = s.x + s.width, r = s.y + s.height;
  return [
    `M${M(n)} ${M(o + e)}V${M(o)}H${M(n + e)}`,
    `M${M(i - e)} ${M(o)}H${M(i)}V${M(o + e)}`,
    `M${M(i)} ${M(r - e)}V${M(r)}H${M(i - e)}`,
    `M${M(n + e)} ${M(r)}H${M(n)}V${M(r - e)}`
  ].join("");
}
function Rd(s, t, e) {
  const n = t.x - s.x, o = t.y - s.y, i = Math.hypot(n, o) || 1, r = -o / i, a = n / i;
  return `M${M(s.x + r * e)} ${M(s.y + a * e)}L${M(s.x - r * e)} ${M(s.y - a * e)}`;
}
function Sz(s) {
  let t = 0;
  for (let n = 1; n < s.length; n++) t += Math.hypot(s[n].x - s[n - 1].x, s[n].y - s[n - 1].y);
  let e = 0;
  for (let n = 1; n < s.length; n++) {
    const o = s[n - 1], i = s[n], r = Math.hypot(i.x - o.x, i.y - o.y);
    if (e + r >= t / 2 && r > 0) {
      const a = (t / 2 - e) / r;
      return { at: { x: o.x + (i.x - o.x) * a, y: o.y + (i.y - o.y) * a }, normal: { x: -(i.y - o.y) / r, y: (i.x - o.x) / r } };
    }
    e += r;
  }
  return { at: s[0] ?? { x: 0, y: 0 }, normal: { x: 0, y: -1 } };
}
const Oz = {
  point: { offset: Wt.point, width: Wt.width.point, dotted: !1 },
  focus: { offset: Wt.focus, width: Wt.width.focus, dotted: !0 },
  hover: { offset: Wt.select, width: Wt.width.hover, dotted: !1 },
  select: { offset: Wt.select, width: Wt.width.select, dotted: !1 }
};
function Ez(s, t, e) {
  const n = Math.max(1e-6, e);
  return { outer: (2 * s + t) / n, inner: Math.max(0, 2 * s - t) / n };
}
class Tz {
  root;
  line;
  cut;
  constructor(t, e, n, o, i) {
    const r = x(t, "mask", { id: o, maskUnits: "userSpaceOnUse", x: -De, y: -De, width: 2 * De, height: 2 * De }, n);
    x(t, "rect", { x: -De, y: -De, width: 2 * De, height: 2 * De, fill: "white" }, r), this.cut = x(t, "path", { class: "rv-band-cut" }, r), this.root = x(t, "g", { mask: `url(#${o})` }, e), this.line = x(t, "path", { class: `rv-band rv-sign-${i}` }, this.root), I(this.root, 0);
  }
  draw(t, e, n, o) {
    if (I(this.root, t ? 1 : 0), !t) return;
    const i = Oz[e], r = Ez(i.offset, i.width, o);
    C(this.line, "d", n), C(this.cut, "d", n);
    const a = i.dotted ? `${M(Wt.dot.length / o)} ${M(Wt.dot.gap / o)}` : "none";
    C(this.line, "style", `stroke-width: ${M(r.outer)}px; stroke-dasharray: ${a}; stroke-linecap: butt`), C(this.cut, "style", `stroke-width: ${M(r.inner)}px`);
  }
}
function _z(s, t) {
  const e = t({ x: s.x, y: s.y }), n = t({ x: s.x + 1, y: s.y }), o = Math.hypot(n.x - e.x, n.y - e.y);
  return { transform: `${ne(e.x, e.y)} scale(${M(o)})`, scale: o, box: Is(s.box, t) };
}
function Rz(s, t) {
  const e = Is(s.rect, t), n = e.width / Math.max(1e-6, s.rect.width);
  return { rect: er(e, Wt.coverGap), radius: s.radius * n + Wt.coverGap };
}
class zd {
  constructor(t, e, n) {
    this.doc = t, this.id = n, this.root = x(t, "g", { class: "rv-signs" }, e), this.defs = x(t, "defs", {}, this.root), this.coverMask = x(t, "mask", { id: `${this.id}-covers`, maskUnits: "userSpaceOnUse", x: -De, y: -De, width: 2 * De, height: 2 * De }, this.defs), x(t, "rect", { x: -De, y: -De, width: 2 * De, height: 2 * De, fill: "white" }, this.coverMask), this.shapesRoot = x(t, "g", { class: "rv-sign-shapes" }, this.root), this.backRoot = x(t, "g", { class: "rv-back" }, this.root), x(this.doc, "circle", { class: "rv-back-box", r: Wt.back.radius }, this.backRoot), x(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), I(this.backRoot, 0);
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
    let e = this.views[t];
    if (!e) {
      const n = x(this.doc, "g", { class: "rv-sign" }, this.shapesRoot), o = x(this.doc, "g", { class: "rv-sign-outline" }, n), i = (a) => new Tz(this.doc, o, this.defs, `${this.id}-${String(t)}-${a}`, a), r = { point: x(this.doc, "path", {}, n), focus: x(this.doc, "path", {}, n), hover: x(this.doc, "path", {}, n), select: x(this.doc, "path", {}, n), bracket: x(this.doc, "path", {}, n) };
      e = {
        root: n,
        outline: o,
        halos: r,
        bands: { point: i("point"), focus: i("focus"), hover: i("hover"), select: i("select") },
        point: x(this.doc, "path", {}, n),
        focus: x(this.doc, "path", {}, n),
        hover: x(this.doc, "path", {}, n),
        select: x(this.doc, "path", {}, n),
        bracket: x(this.doc, "path", {}, n),
        pointer: x(this.doc, "path", { class: "rv-sign-pointer", d: $z }, n)
      }, this.views[t] = e;
    }
    return e;
  }
  drawCovers(t, e) {
    let n = 0;
    for (const o of t) {
      if (o.rect.width <= 0 || o.rect.height <= 0) continue;
      const { rect: i, radius: r } = Rz(o, e);
      let a = this.coverPaths[n];
      a || (a = x(this.doc, "path", { fill: "black" }, this.coverMask), this.coverPaths[n] = a), C(a, "d", Ot(i.x, i.y, i.width, i.height, r)), C(a, "visibility", null), n++;
    }
    for (let o = n; o < this.coverPaths.length; o++) C(this.coverPaths[o], "visibility", "hidden");
    C(this.shapesRoot, "mask", n > 0 ? `url(#${this.id}-covers)` : null);
  }
  draw(t, e, n = []) {
    this.drawCovers(t.some((i) => i.opacity > 0 && (i.selected || i.hovered || i.focused || i.pointed)) ? n : [], e);
    let o = 0;
    for (const i of t)
      i.opacity <= 0 || !(i.selected || i.hovered || i.focused || i.pointed) || i.shapes.forEach((r, a) => {
        const l = this.view(o++);
        I(l.root, i.opacity), this.drawShape(l, r, i, e, a === 0);
      });
    for (let i = o; i < this.views.length; i++) {
      const r = this.views[i];
      r && I(r.root, 0);
    }
  }
  drawShape(t, e, n, o, i) {
    const r = (w, k, E, O) => {
      I(w, k ? 1 : 0), k && (C(w, "class", E), C(w, "d", O));
    }, a = n.hovered && !n.selected;
    for (const w of Object.values(t.halos)) I(w, 0);
    if (e.form === "line") {
      for (const W of Object.values(t.bands)) W.draw(!1, "select", "", 1);
      const w = e.points.map(o), k = Mz(w);
      r(t.point, n.pointed, "rv-sign-line rv-sign-point", k), r(t.focus, n.focused, "rv-sign-line rv-sign-focus", k), r(t.hover, a, "rv-sign-line rv-sign-hover", k), r(t.select, n.selected, "rv-sign-line rv-sign-select", k);
      const E = w[0], O = w[w.length - 1], R = E && O && w.length > 1 ? `${Rd(E, w[1], Wt.lineBracket)}${Rd(O, w[w.length - 2], Wt.lineBracket)}` : "";
      r(t.bracket, n.selected && R !== "", "rv-sign-ends", R);
      const T = Sz(w), z = { x: T.at.x + T.normal.x * 4, y: T.at.y + T.normal.y * 4 }, P = Math.atan2(T.normal.y, T.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, n.pointed && i, z, P);
      return;
    }
    const l = e.form === "inset", c = e.form === "body" && e.outline ? _z(e.outline, o) : null;
    C(t.outline, "transform", c?.transform ?? null);
    for (const w of ["point", "focus", "hover", "select"]) {
      const k = c !== null && (w === "point" ? n.pointed : w === "focus" ? n.focused : w === "hover" ? a : n.selected);
      t.bands[w].draw(k, w, k && e.form === "body" && e.outline ? e.outline.d : "", c?.scale ?? 1);
    }
    if (c) {
      for (const E of [t.point, t.focus, t.hover, t.select]) I(E, 0);
      const w = c.box;
      r(t.bracket, n.selected, "rv-sign-bracket", _d(er(Is(e.rect, o), Wt.select), Wt.bracket));
      const k = Wt.point + Wt.pointWidth / 2 + 1;
      this.pointer(t, n.pointed && i, { x: w.x - k * 0.72, y: w.y - k * 0.72 }, 180);
      return;
    }
    const h = Is(e.rect, o), u = h.width / Math.max(1e-6, e.rect.width), d = e.form === "body" ? e.radius * u : 2, f = (w) => {
      const k = er(h, w);
      return Ot(k.x, k.y, k.width, k.height, Math.max(0, d + w));
    }, p = l ? Wt.inset : { select: Wt.select, focus: Wt.focus, point: Wt.point }, g = l ? -u : 1, b = l ? "rv-sign-inset " : "", m = e.form === "inset" && e.halo === !0, y = (w, k, E, O) => {
      r(t[w], k, `${b}rv-sign-${E}`, O), r(t.halos[w], k && m, `rv-sign-halo ${b}rv-sign-${E}`, O);
    };
    y("point", n.pointed, "point", f(g * p.point)), y("focus", n.focused, "focus", f(g * p.focus)), y("hover", a, "hover", f(g * p.select)), y("select", n.selected, "select", f(g * p.select)), y("bracket", n.selected, "bracket", _d(er(h, g * p.select), l ? Wt.inset.bracket : Wt.bracket));
    const $ = l ? Wt.pointerGap : Wt.point + Wt.pointWidth / 2 + 1, v = { x: h.x - $ * 0.72, y: h.y - $ * 0.72 };
    this.pointer(t, n.pointed && i, v, 180);
  }
  pointer(t, e, n, o) {
    I(t.pointer, e ? 1 : 0), e && C(t.pointer, "transform", `${ne(n.x, n.y)} rotate(${M(o)})`);
  }
  drawBack(t, e) {
    I(this.backRoot, t ? 1 : 0), t && (C(this.backRoot, "transform", ne(t.x, t.y)), C(this.backRoot, "class", e ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - Wt.back.radius - Wt.back.gap, y: t.y };
  }
}
class zz {
  rect;
  constructor(t, e) {
    this.rect = x(t, "rect", { class: "rv-marquee" }, e), I(this.rect, 0);
  }
  draw(t) {
    I(this.rect, t ? 1 : 0), t && (C(this.rect, "x", t.x), C(this.rect, "y", t.y), C(this.rect, "width", t.width), C(this.rect, "height", t.height));
  }
}
class Cd {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, e, n, o) {
    this.root = x(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, e), this.leader = x(t, "line", { class: "rv-point-leader" }, this.root), this.box = x(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Ht(t, this.root, "rv-tip-title", { ...j.callout, weight: 600 }, n) : null, this.body = new Ht(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", j.callout, n), I(this.root, 0);
  }
  layout(t, e) {
    return { x: t + $t.notePadX, y: e + $t.notePadY, anchor: "start", width: $t.noteMax + 1, line: j.callout.line };
  }
  measureText(t, e) {
    const n = `${t ?? ""}\0${e}`;
    if (n === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(e, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = n, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * $t.notePadX, height: i * j.callout.line + 2 * $t.notePadY }, this.size;
  }
  draw(t, e, n, o = null) {
    if (I(this.root, e !== null && n ? 1 : 0), e === null || !n) return;
    const i = this.measureText(t, e);
    C(this.box, "x", n.x), C(this.box, "y", n.y), C(this.box, "width", i.width), C(this.box, "height", i.height), I(this.leader, o ? 1 : 0), o && (C(this.leader, "x1", o[0]), C(this.leader, "y1", o[1]), C(this.leader, "x2", o[2]), C(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(n.x, n.y)), this.body.set(e, { ...this.layout(n.x, n.y), y: n.y + $t.notePadY + r * j.callout.line });
  }
}
const mn = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class Cz {
  constructor(t, e, n) {
    this.root = t, this.viewer = e, this.now = n, t.tabIndex = 0, t.style.touchAction = "none", t.style.outline = "none", this.listen(t, "pointerdown", (o) => this.down(o)), this.listen(t, "pointermove", (o) => this.moveTo(o)), this.listen(t, "pointerup", (o) => this.up(o)), this.listen(t, "pointercancel", (o) => this.cancel(o)), this.listen(t, "pointerleave", (o) => {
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
  listen(t, e, n, o) {
    t.addEventListener(e, n, o), this.cleanups.push(() => t.removeEventListener(e, n, o));
  }
  local(t) {
    const e = this.root.getBoundingClientRect();
    return { x: t.clientX - e.left, y: t.clientY - e.top };
  }
  down(t) {
    if (t.pointerType === "mouse" && t.button !== 0) return;
    const e = this.local(t);
    this.pointers.set(t.pointerId, e);
    try {
      this.root.setPointerCapture(t.pointerId);
    } catch {
      this.mouseDown = !0;
    }
    if (this.mouseDown = !0, this.root.ownerDocument.activeElement !== this.root && this.root.focus({ preventScroll: !0 }), this.pointers.size === 2) {
      this.press = null, this.viewer.showMarquee(null), this.pinch = this.pinchOf(), this.viewer.finish(this.viewer.begin(), "zoom");
      return;
    }
    this.pointers.size > 2 || (this.press = { pointer: t.pointerId, x0: e.x, y0: e.y, x: e.x, y: e.y, shift: t.shiftKey, mode: "press", before: this.viewer.begin() });
  }
  pinchOf() {
    const [t, e] = [...this.pointers.values()];
    return !t || !e ? null : { distance: Math.max(1, Math.hypot(e.x - t.x, e.y - t.y)), x: (t.x + e.x) / 2, y: (t.y + e.y) / 2 };
  }
  moveTo(t) {
    const e = this.local(t);
    if (this.pointers.has(t.pointerId) && this.pointers.set(t.pointerId, e), this.pinch) {
      const o = this.pinchOf();
      if (!o) return;
      this.viewer.panBy(o.x - this.pinch.x, o.y - this.pinch.y), this.viewer.zoomAt(o.x, o.y, o.distance / this.pinch.distance), this.pinch = o, t.preventDefault();
      return;
    }
    const n = this.press;
    if (!n || n.pointer !== t.pointerId) {
      if (t.pointerType !== "touch" && !this.mouseDown) {
        const o = this.viewer.hit(e.x, e.y);
        this.viewer.hoverAt(o), this.root.style.cursor = o?.kind === "object" && this.viewer.isOpenable(o.id) ? "zoom-in" : o ? "pointer" : "";
      }
      return;
    }
    n.mode === "press" && Math.hypot(e.x - n.x0, e.y - n.y0) > mn.drag && (n.mode = n.shift ? "rect" : "pan", this.viewer.hoverAt(null), n.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(n.before, "pan"))), n.mode === "pan" && this.viewer.panBy(e.x - n.x, e.y - n.y), n.mode === "rect" && this.viewer.showMarquee(this.marquee(n, e)), n.x = e.x, n.y = e.y, t.preventDefault();
  }
  marquee(t, e) {
    return { x: Math.min(t.x0, e.x), y: Math.min(t.y0, e.y), width: Math.abs(e.x - t.x0), height: Math.abs(e.y - t.y0) };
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
    const e = this.press, n = this.local(t);
    if (this.release(t), !e || e.pointer !== t.pointerId || (this.press = null, this.root.style.cursor = "", e.mode === "pan")) return;
    if (e.mode === "rect") {
      this.viewer.showMarquee(null), this.recent = null, this.viewer.addAll(this.viewer.enclosed(this.marquee(e, n))), this.viewer.finish(e.before, "select");
      return;
    }
    const o = this.viewer.hit(n.x, n.y);
    this.click(o?.kind === "back" ? "back" : o?.kind === "object" ? o.id : null, e.shift, n.x, n.y);
  }
  cancel(t) {
    this.release(t), this.press?.pointer === t.pointerId && (this.press = null, this.viewer.showMarquee(null));
  }
  nearRecent(t, e, n) {
    const o = this.recent;
    return this.recent = null, !o || e === null || n === null || t - o.time > mn.double ? null : Math.hypot(e - o.x, n - o.y) <= mn.near ? o : null;
  }
  click(t, e, n, o) {
    const i = this.now(), r = this.nearRecent(i, n, o);
    if (r?.kind === "entered") return;
    const a = this.viewer.begin();
    if (t === "back" || r?.kind === "empty" && t === null && !e && this.viewer.canGoBack()) {
      this.viewer.goBack(), this.viewer.finish(a, "open");
      return;
    }
    if (t !== null) {
      if (!e && this.viewer.isOpenable(t)) {
        this.viewer.clickObject(t, !1), this.viewer.openInView(t), this.viewer.finish(a, "open"), n !== null && o !== null && (this.recent = { time: i, x: n, y: o, kind: "entered" });
        return;
      }
      this.viewer.clickObject(t, e), this.viewer.finish(a, "select");
      return;
    }
    if (e) {
      this.viewer.finish(a, "select");
      return;
    }
    const l = this.viewer.canGoBack();
    this.viewer.clear(), this.viewer.finish(a, "select"), l && n !== null && o !== null && (this.recent = { time: i, x: n, y: o, kind: "empty" });
  }
  wheel(t) {
    t.preventDefault();
    const e = this.local(t), n = t.deltaMode === 1 ? mn.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * n;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > mn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(e.x, e.y, Math.exp(-o * (t.ctrlKey ? mn.pinchRate : mn.wheelRate)));
  }
  key(t) {
    if (!(t.altKey || t.ctrlKey || t.metaKey))
      switch (t.key) {
        case "Tab":
          this.viewer.tab(t.shiftKey) && t.preventDefault();
          return;
        case "Enter":
        case " ": {
          const e = this.viewer.focused();
          if (e === null || (t.preventDefault(), t.repeat)) return;
          this.click(e, t.shiftKey, null, null);
          return;
        }
        case "Escape": {
          this.recent = null, this.press = null, this.viewer.showMarquee(null);
          const e = this.viewer.begin();
          this.viewer.clear(), this.viewer.finish(e, "select"), t.preventDefault();
          return;
        }
        case "Backspace": {
          if (!this.viewer.canGoBack()) return;
          t.preventDefault(), this.recent = null;
          const e = this.viewer.begin();
          this.viewer.goBack(), this.viewer.finish(e, "open");
          return;
        }
        default:
          return;
      }
  }
  focused(t) {
    let e = !1;
    try {
      e = this.root.matches(":focus-visible");
    } catch {
      e = !1;
    }
    if (!e || this.mouseDown) return;
    const n = t.relatedTarget, o = n instanceof Node && (this.root.compareDocumentPosition(n) & 4) !== 0;
    this.viewer.focusEdge(o);
  }
  destroy() {
    for (const t of this.cleanups.splice(0)) t();
    this.root.removeAttribute("tabindex");
  }
}
function Az(s, t) {
  return t === null ? [] : [...s.drill?.holders(t) ?? [], t];
}
function Nr(s, t, e, n) {
  const o = t.drill, i = n !== void 0 && o ? n : o?.open(e.step) ?? null, r = n !== void 0 && o ? o.drawn(e.step, n) : t.state(e.step).drawn;
  return { scene: s, source: t, ...e, drawn: r, openPath: Az(t, i), picture: t.picture?.() ?? s.template };
}
function _m(s, t) {
  const e = s.items.find((n) => n.id === t);
  return e ? { id: t, label: e.label, type: e.type, text: s.text, payload: s } : null;
}
function Ad(s, t) {
  if (!s.drawn.has(t)) return null;
  const e = Am(s, [t]);
  return e ? _m(e, t) : null;
}
function jl(s, t, e) {
  const n = s.drill;
  if (!n) return;
  const o = n.holders(e), i = o[o.length - 1] ?? null;
  return n.drawn(t, i).has(e) ? i : void 0;
}
function Iz(s, t, e, n) {
  const o = Nr(s, t, e);
  if (o.drawn.has(n)) return Ad(o, n);
  const i = jl(t, e.step, n);
  return i === void 0 ? null : Ad(Nr(s, t, e, i), n);
}
function Rm(s, t) {
  for (let e = t; e >= 0; e--) {
    const n = s.steps[e]?.part;
    if (n !== void 0) return n;
  }
  return null;
}
function zm(s, t) {
  const e = new Set(s), n = t.filter((o) => e.has(o));
  for (const o of e) n.includes(o) || n.push(o);
  return n;
}
function Pz(s, t, e) {
  if (t.length === 0) return null;
  const n = new Set(s), o = t.filter((i) => !n.has(i));
  return zm(o.length > 0 ? o : t, e)[0] ?? null;
}
function Lz(s, t) {
  if (s.length !== t.length) return !1;
  const e = new Set(s);
  return t.every((n) => e.has(n));
}
function Cm(s, t) {
  const e = s.source;
  return { step: s.step, state: e.state(s.step, t), drawn: s.drawn, openPath: s.openPath, label: (n) => e.label(n, e.state(s.step, n)) };
}
function jz(s, t) {
  const e = Cm(s, t), n = s.source.facts(t, e), o = e.state.objects.get(t);
  if (!n || !o) return;
  const i = { id: t, type: n.type };
  n.kind !== void 0 && (i.kind = n.kind), i.label = e.label(t), o.sublabel !== null && (i.sublabel = o.sublabel), n.note !== void 0 && (i.note = n.note), n.ref && n.ref.length > 0 && (i.ref = n.ref.map((r) => ({ ...r }))), n.data && Object.keys(n.data).length > 0 && (i.data = { ...n.data });
  for (const [r, a] of Object.entries(n.extra ?? {})) i[r] = a;
  return i.state = {
    status: o.status,
    badge: o.badge,
    mark: n.mark !== void 0 ? n.mark : o.mark,
    emphasis: e.state.emphasis.get(t) ?? "normal",
    packets: (n.packets ?? []).map((r) => ({ ...r })),
    callouts: e.state.callouts.filter((r) => r.at === t).map((r) => r.text)
  }, i.relations = n.relations.map((r) => ({ ...r })), { item: i, facts: n };
}
function Am(s, t) {
  if (t.length === 0) return null;
  const e = zm(t, s.source.order(s.drawn)).flatMap((i) => {
    const r = jz(s, i);
    return r ? [r] : [];
  });
  if (e.length === 0) return null;
  const n = s.step >= 0 ? s.scene.steps[s.step] : void 0, o = {
    sceneId: s.scene.id ?? null,
    sceneTitle: s.scene.title,
    template: s.scene.template,
    index: s.index,
    step: s.step,
    stepCount: s.scene.steps.length,
    part: s.step >= 0 ? Rm(s.scene, s.step) : null,
    stepTitle: n?.title ?? null,
    say: n?.say ?? null,
    openPath: [...s.openPath],
    items: e.map((i) => i.item),
    text: ""
  };
  return o.text = Vz(o, e.map((i) => i.facts), s), o;
}
const Nz = {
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
  "cell-of": "Cell of",
  "has-risk": "Risks"
};
function Wz(s) {
  const t = Nz[s];
  if (t) return t;
  const e = s.replace(/-/g, " ");
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function Hn(s) {
  return /[.!?…]["”')]?$/.test(s) ? s : `${s}.`;
}
function Dz(s) {
  return s === null ? "null" : typeof s == "number" ? en(s) : String(s);
}
function Gz(s) {
  const t = s.line !== void 0 ? `${s.file}:${String(s.line)}` : s.file;
  return s.symbol !== void 0 ? `${t} (${s.symbol})` : t;
}
function Zz(s) {
  return s.label !== null ? `packet ${S(s.label)} (${s.tone})` : `packet (${s.tone})`;
}
function Fz(s, t) {
  const e = [`${t.noun} ${S(s.label)} (id ${s.id})`];
  return s.sublabel !== void 0 && e.push(S(s.sublabel)), e.push(...t.where ?? []), e.join(", ");
}
function Hz(s) {
  const t = [], e = s.state;
  return e.status !== "idle" && t.push(`Status: ${e.status}.`), e.badge !== null && t.push(`Badge: ${S(e.badge)}.`), e.mark !== null && t.push(`Marked as ${e.mark}.`), e.emphasis === "focused" && t.push("In focus."), e.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function Bz(s, t, e) {
  const n = [[`${String(e)}. ${Hn(Fz(s, t))}`, ...(t.lead ?? []).map(Hn), ...Hz(s), ...(t.inline ?? []).map(Hn)].join(" ")], o = (a) => n.push(`   ${a}`);
  s.note !== void 0 && o(`Note: ${Hn(s.note)}`), s.ref && o(`Code: ${s.ref.map(Gz).join("; ")}.`), s.data && o(`Facts: ${Object.entries(s.data).map(([a, l]) => `${a} = ${Dz(l)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(Hn(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of s.relations) {
    if (i.has(a.role)) continue;
    const l = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], l]);
  }
  for (const [a, l] of r) o(`${Wz(a)}: ${l.join(", ")}.`);
  s.state.packets.length > 0 && o(`Moving here now: ${s.state.packets.map(Zz).join(", ")}.`);
  for (const a of s.state.callouts) o(`Callout: ${S(a)}.`);
  for (const a of t.after ?? []) o(Hn(a));
  return n;
}
function Vz(s, t, e) {
  const n = (a) => e.source.label(a, e.source.state(e.step, a)), o = [`in the picture ${S(s.sceneTitle)} (${e.picture})`];
  e.sceneCount > 1 && o.push(`scene ${String(e.sceneNumber)} of ${String(e.sceneCount)}`), s.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(s.step + 1)} of ${String(s.stepCount)}`), s.part !== null && o.push(`chapter ${S(s.part)}`));
  const i = [`The viewer selected ${xn(s.items.length, "object")} ${o.join(", ")}.`], r = e.source.lead?.(e.step) ?? null;
  return r !== null && i.push(r), s.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${s.openPath.map((a) => S(n(a))).join(" › ")}.`), s.stepTitle !== null && i.push(`Title at this step: ${S(s.stepTitle)}.`), s.items.forEach((a, l) => {
    const c = t[l];
    c && i.push(...Bz(a, c, l + 1));
  }), s.say !== null && i.push(`Narration at this step: ${S(s.say)}`), i.join(`
`);
}
function Uz(s) {
  return s === null ? "null" : JSON.stringify(s);
}
function Xz(s, t, e) {
  const n = [`in the picture ${S(s.scene.title)} (${s.picture})`];
  if (s.sceneCount > 1 && n.push(`scene ${String(s.sceneNumber)} of ${String(s.sceneCount)}`), s.step < 0) n.push("before the first step");
  else {
    n.push(`at step ${String(s.step + 1)} of ${String(s.scene.steps.length)}`);
    const r = Rm(s.scene, s.step);
    r !== null && n.push(`chapter ${S(r)}`);
  }
  return `${`The viewer is looking inside ${t.map((r) => S(r.label)).join(" › ")} ${n.join(", ")}.`} ${e ? "The viewer opened it." : "The show opened it at this step."}`;
}
function Yz(s, t, e, n) {
  const o = t?.drill;
  if (!t || !o) return null;
  const i = Nr(s, t, e, n);
  if (i.openPath.length === 0) return null;
  const r = i.openPath.map((l) => ({ id: l, label: t.label(l, t.state(i.step, l)) })), a = n !== void 0 && n !== o.open(i.step);
  return { sceneId: s.id ?? null, step: i.step, openPath: r, byViewer: a, text: Xz(i, r, a) };
}
function Id(s) {
  return s === null ? "null" : JSON.stringify(s);
}
const Ao = 400, qz = 800, Pd = 400, Kz = 0.5, Ld = 80;
function Jz(s) {
  return { x: s.width / 2, y: s.top + (s.height - s.top) / 2 };
}
function Qz(s, t, e, n) {
  const o = to(s, t);
  return { x: (e - o.x) / o.scale, y: (n - o.y) / o.scale };
}
function tC(s, t) {
  let e = 1 / 0;
  for (let n = 1; n < t.length; n++) {
    const o = t[n - 1], i = t[n], r = i.x - o.x, a = i.y - o.y, l = r * r + a * a, c = l > 0 ? Math.max(0, Math.min(1, ((s.x - o.x) * r + (s.y - o.y) * a) / l)) : 0;
    e = Math.min(e, Math.hypot(s.x - (o.x + r * c), s.y - (o.y + a * c)));
  }
  return e;
}
function jd(s, t) {
  return s.x >= t.x && s.x <= t.x + t.width && s.y >= t.y && s.y <= t.y + t.height;
}
function eC(s, t) {
  return t.x >= s.x && t.y >= s.y && t.x + t.width <= s.x + s.width && t.y + t.height <= s.y + s.height;
}
class sC {
  constructor(t, e, n, o, i, r, a, l, c, h, u = "rv") {
    this.program = t, this.step = e, this.now = n, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = l, this.idPrefix = u, this.marquee = new zz(a, c), this.noteTip = new Cd(a, c, h, "note"), this.pointTip = new Cd(a, c, h, "point"), this.placed = Id(this.openPlace());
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
    const { entry: e, local: n } = this.where(), o = e.engine.selection;
    return o ? Nr(e.scene, o, { index: this.step(), step: n, sceneNumber: e.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? Am(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  openPlace() {
    const { entry: t, local: e } = this.where(), n = this.pointOpened ? this.pointOpened.before : this.open;
    return Yz(t.scene, t.engine.selection, { index: this.step(), step: e, sceneNumber: t.index + 1, sceneCount: this.program.scenes.length }, n);
  }
  sync() {
    const t = this.payload(), e = Uz(t);
    e !== this.emitted && (this.emitted = e, this.hooks.emitSelect(t));
    const n = this.openPlace(), o = Id(n);
    o !== this.placed && (this.placed = o, this.hooks.emitPlace(n));
  }
  openKey() {
    return JSON.stringify(this.scope()?.openPath ?? []);
  }
  prune() {
    this.last && (this.last.shapes = null);
    const t = this.drawnIds();
    this.selection = this.selection.filter((e) => t.has(e)), this.hover && !t.has(this.hover.id) && (this.hover = null), this.focus !== null && !t.has(this.focus) && (this.focus = null);
  }
  known(t) {
    if (typeof t != "string") return !1;
    const e = this.scope();
    return e !== null && e.source.state(e.step, t).objects.has(t);
  }
  resolve(t, e) {
    const n = { applied: [], skipped: [] };
    for (const o of t)
      this.known(o) ? e.has(o) ? n.applied.includes(o) || n.applied.push(o) : n.skipped.push({ id: o, reason: "hidden" }) : n.skipped.push({ id: String(o), reason: "unknown" });
    return n;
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
      this.open = void 0, this.beginOpening(t, this.effectiveOpen(), Ao), this.prune(), this.sync();
    }
    this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  progress(t) {
    return this.motion() === "reduced" ? 1 : t.start === null ? t.offset : Math.min(1, t.offset + (this.now() - t.start) / t.duration);
  }
  beginOpening(t, e, n = qz) {
    const o = this.openMove, i = o && t !== e && o.from === e ? Math.max(0, 1 - this.progress(o)) : 0;
    return this.openMove = { from: t, start: null, offset: i, duration: n }, this.endHover(), (1 - i) * n;
  }
  setOpen(t, e) {
    const n = this.effectiveOpen();
    this.open = t;
    const o = n !== t ? this.beginOpening(n, t) : Ao;
    this.prune(), this.sync(), this.moveCamera(e, o);
  }
  moveCamera(t, e = Ao) {
    const n = this.last?.camera ?? null;
    if (!n) {
      this.move = t.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: t, start: null, duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: n, to: t, start: null, duration: this.motion() === "reduced" ? 0 : e }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const t = this.effectiveOpen();
    let e = 1, n = t;
    return this.openMove && (this.openMove.start === null && (this.openMove.start = this.now()), e = this.progress(this.openMove), n = this.openMove.from, e >= 1 && (this.openMove = null)), { from: n, to: t, p: e };
  }
  frame(t, e, n, o, i) {
    const r = this.opening(), a = t.engine.selection?.drill;
    return r && a ? a.frame(e, n, o, i, r) : t.engine.frame(e, n, o, i);
  }
  camera(t, e, n, o) {
    const i = this.move;
    if (!i) return t;
    i.start === null && (i.start = this.now());
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? Qn(e.bounds(i.to.region, n), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : Tm(i.from, r, Ie(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < Pd + 20;
  }
  shapes() {
    const t = this.last;
    if (!t) return [];
    if (!t.shapes) {
      const e = this.drawnIds();
      t.shapes = (t.view.shapes?.(t.at) ?? []).filter((n) => e.has(n.id));
    }
    return t.shapes;
  }
  toScreen() {
    const t = this.last;
    return t ? (e) => yn(t.camera, t.viewport, e.x, e.y) : null;
  }
  spotOf(t) {
    const e = this.toScreen();
    if (!e) return null;
    const n = (o) => {
      const i = this.hit(o.x, o.y);
      return i?.kind === "object" && i.id === t;
    };
    for (const o of this.shapes()) {
      if (o.id !== t) continue;
      if (o.form === "line") {
        const a = o.points.map(e), l = a[Math.floor(a.length / 2)];
        if (l && n(l)) return l;
        continue;
      }
      const i = Is(o.rect, e), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
      if (n(r)) return r;
      for (let a = i.y + 2; a < i.y + i.height; a += 4) for (let l = i.x + 2; l < i.x + i.width; l += 4) if (n({ x: l, y: a })) return { x: l, y: a };
    }
    return null;
  }
  backSpot() {
    return this.backCentre();
  }
  backCentre() {
    const t = this.last, e = this.toScreen();
    if (!this.interactive || !t || !e || !t.view.back) return null;
    const n = t.view.back(t.at);
    return n ? zd.backCentre(e(n)) : null;
  }
  hit(t, e) {
    const n = this.backCentre();
    if (n && Math.hypot(t - n.x, e - n.y) <= Wt.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: e }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const l = r[a];
      if (l.form === "line") {
        if (tC(i, l.points.map(o)) <= Wt.hit.line || l.areas.some((u) => jd(i, Is(u, o)))) return { kind: "object", id: l.id };
        continue;
      }
      const c = Is(l.rect, o), h = l.form === "body" ? Wt.hit.body : 0;
      if (jd(i, { x: c.x - h, y: c.y - h, width: c.width + 2 * h, height: c.height + 2 * h })) return { kind: "object", id: l.id };
    }
    return null;
  }
  enclosed(t) {
    const e = this.toScreen();
    if (!e) return [];
    const n = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) n.set(r.id, (n.get(r.id) ?? !0) && eC(t, Td(r, e)));
    const o = [...n].filter(([, r]) => r).map(([r]) => r);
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
  finish(t, e) {
    this.hooks.emitInteract(e);
    const n = this.pathMoved;
    this.pathMoved = !1;
    const o = this.selection;
    if (Lz(t, o) && !n || o.length === 0 || !this.onSelect) return;
    const i = this.payload(), r = Pz(t, o, this.tabOrder()), a = i && r !== null ? _m(i, r) : null;
    if (a)
      try {
        this.onSelect(a);
      } catch (l) {
        this.hooks.emitError(l instanceof Error ? l : new Error(String(l)));
      }
  }
  clickObject(t, e) {
    e ? this.selection.includes(t) ? this.selection = this.selection.filter((n) => n !== t) : this.selection = [...this.selection, t] : this.selection = [t], this.sync(), this.hooks.invalidate();
  }
  addAll(t) {
    this.selection = [...this.selection, ...t.filter((e) => !this.selection.includes(e))], this.sync(), this.hooks.invalidate();
  }
  clear() {
    this.selection = [], this.sync(), this.hooks.invalidate();
  }
  openInView(t) {
    const e = this.openKey();
    this.pointOpened = null, this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), this.openKey() !== e && (this.pathMoved = !0);
  }
  goBack() {
    const t = this.effectiveOpen(), e = this.source()?.drill;
    if (t === null || !e) return !1;
    const n = e.holders(t), o = n[n.length - 1] ?? null, i = this.openKey();
    return this.pointOpened = null, this.setOpen(o, o !== null ? { kind: "region", region: { kind: "open", id: o } } : { kind: "step" }), this.openKey() !== i && (this.pathMoved = !0), !0;
  }
  hoverAt(t) {
    const e = t?.kind === "object" ? t.id : null, n = t?.kind === "back";
    n !== this.backHot && (this.backHot = n, this.hooks.invalidate()), (this.hover?.id ?? null) !== e && (this.hover = e === null ? null : { id: e, since: this.now() }, this.hooks.invalidate());
  }
  tab(t) {
    const e = this.tabOrder(), n = this.focus === null ? -1 : e.indexOf(this.focus), o = t ? n < 0 ? e.length - 1 : n - 1 : n + 1;
    return this.hooks.invalidate(), o < 0 || o >= e.length ? (this.focus = null, !1) : (this.focus = e[o] ?? null, this.focusShown = !0, !0);
  }
  focusEdge(t) {
    const e = this.tabOrder();
    this.focus = (t ? e[e.length - 1] : e[0]) ?? null, this.focusShown = !0, this.hooks.invalidate();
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
    const e = t.view.bounds({ kind: "all" }, t.at);
    return { min: Qn(e, t.viewport).zoom * Kz, max: ht.maxScale / Math.max(1e-6, e.scale), rect: e.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const e = this.limits();
    let n = t;
    if (e) {
      const o = Math.max(e.min, Math.min(e.max, t.zoom)), i = e.rect, r = Math.max(0, e.viewport.width / 2 - Ld) / o, a = Math.max(0, (e.viewport.height - e.viewport.top) / 2 - Ld) / o, l = (c, h, u) => Math.max(h, Math.min(u, c));
      n = { zoom: o, cx: l(t.cx, i.x - r, i.x + i.width + r), cy: l(t.cy, i.y - a, i.y + i.height + a) };
    }
    this.move = { from: n, to: { kind: "view", view: n }, start: this.now(), duration: 0 }, this.hooks.invalidate();
  }
  panBy(t, e) {
    const n = this.current();
    n && this.place({ cx: n.cx - t / n.zoom, cy: n.cy - e / n.zoom, zoom: n.zoom });
  }
  zoomAt(t, e, n) {
    const o = this.current(), i = this.last;
    if (!o || !i) return;
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * n)) : o.zoom * n, l = Qz(o, i.viewport, t, e), c = Jz(i.viewport);
    this.place({ cx: l.x - (t - c.x) / a, cy: l.y - (e - c.y) / a, zoom: a });
  }
  select(t) {
    const e = this.resolve(t, this.drawnIds());
    return this.selection = e.applied, this.sync(), this.hooks.invalidate(), e;
  }
  point(t, e) {
    const n = this.source()?.drill;
    let o = this.drawnIds();
    if (n) {
      const r = this.where().local, a = this.scope()?.openPath ?? [];
      for (const l of t) {
        if (!this.known(l) || o.has(l)) continue;
        const c = jl(this.source(), r, l);
        if (c == null || !a.every((u) => n.holders(l).includes(u))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const h = this.pointOpened;
        this.setOpen(c, { kind: "step" }), this.pointOpened = h, o = this.drawnIds();
        break;
      }
    }
    const i = this.resolve(t, o);
    return this.pointPlace = null, this.pointing = i.applied.length > 0 ? { ids: i.applied, text: typeof e.text == "string" && e.text !== "" ? e.text : null } : null, e.zoom === !0 && i.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: i.applied } }), this.hooks.invalidate(), i;
  }
  openFromCode(t) {
    if (t === null) {
      const o = this.open !== void 0 || this.pointOpened !== null || this.pointing !== null, i = this.effectiveOpen();
      this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.open = void 0;
      const r = i !== this.effectiveOpen() ? this.beginOpening(i, this.effectiveOpen()) : Ao;
      return this.prune(), this.sync(), (o || this.move) && this.moveCamera({ kind: "step" }, r), { applied: [], skipped: [] };
    }
    if (!this.known(t)) return { applied: [], skipped: [{ id: String(t), reason: "unknown" }] };
    const e = this.source(), n = e?.drill;
    return !e || !n?.openable(t) ? { applied: [], skipped: [{ id: t, reason: "no-inside" }] } : jl(e, this.where().local, t) === void 0 ? { applied: [], skipped: [{ id: t, reason: "hidden" }] } : (this.pointing = null, this.pointOpened = null, this.pointPlace = null, this.selection = [t], this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), { applied: [t], skipped: [] });
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    this.pointOpened = null;
    let e = Ao;
    if (t) {
      const n = this.effectiveOpen();
      this.open = t.before, n !== this.effectiveOpen() && (e = this.beginOpening(n, this.effectiveOpen())), this.prune(), this.sync();
    }
    this.moveCamera({ kind: "step" }, e);
  }
  fit(t) {
    if (t === void 0)
      return this.move && this.moveCamera({ kind: "step" }), { applied: [], skipped: [] };
    const e = this.resolve(t, this.drawnIds());
    return e.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: e.applied } }), e;
  }
  noteOf(t) {
    const e = this.scope();
    if (!e) return null;
    const n = Cm(e, t), o = e.source.facts(t, n);
    return o?.note !== void 0 ? { title: n.label(t), text: o.note } : null;
  }
  draw(t, e, n, o, i) {
    this.last = { view: t, at: e, camera: n, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new zd(this.doc, this.signParent, `${this.idPrefix}s-sign`), this.signsView = t);
    const r = (N) => yn(n, o, N.x, N.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const l = this.focusShown ? this.focus : null;
    l !== null && a.add(l);
    const c = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const N of this.shapes()) a.has(N.id) && c.set(N.id, [...c.get(N.id) ?? [], N]);
    const h = e.frame?.objects, u = [...c].map(([N, ot]) => ({
      shapes: ot,
      selected: this.selection.includes(N),
      hovered: this.hover?.id === N,
      focused: l === N,
      pointed: this.pointing?.ids.includes(N) === !0,
      opacity: h?.get(N)?.visible ?? 1
    }));
    this.signs?.draw(u, r, u.length > 0 ? t.covers?.() ?? [] : []), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (N) => {
      const ot = c.get(N);
      if (!ot || ot.length === 0) return null;
      const U = ot.map((Q) => Td(Q, r)), q = Math.min(...U.map((Q) => Q.x)), rt = Math.min(...U.map((Q) => Q.y));
      return { x: q, y: rt, width: Math.max(...U.map((Q) => Q.x + Q.width)) - q, height: Math.max(...U.map((Q) => Q.y + Q.height)) - rt };
    }, p = this.hover, g = p && this.now() - p.since >= Pd ? this.noteOf(p.id) : null, b = p && g ? f(p.id) : null;
    if (!p || !g || !b)
      this.notePlace = null, this.noteTip.draw(null, null, null);
    else {
      const N = this.noteTip.measureText(g.title, g.text), ot = [p.id, g.title, g.text, o.width, o.height, e.step, Math.round(n.cx), Math.round(n.cy), Math.round(n.zoom * 200)].join("|");
      (!this.notePlace || this.notePlace.key !== ot && i) && (this.notePlace = { key: ot, place: this.hooks.placeNote(`${g.title}
${g.text}`, b, t, e, n, o, N) });
      const U = this.notePlace.place, q = b.x + b.width / 2, rt = b.y + b.height / 2, Q = Math.max(d.x, Math.min(d.x + d.width - N.width, q + U.dx)), lt = Math.max(d.y, Math.min(d.y + d.height - N.height, rt + U.dy));
      this.noteTip.draw(g.title, g.text, { x: Q, y: lt });
    }
    const m = this.pointing?.ids[0], y = this.pointing?.text ?? null, $ = m !== void 0 && y !== null ? f(m) : null;
    if (!$ || y === null || m === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [m, y, o.width, o.height, e.step, Math.round(n.cx), Math.round(n.cy), Math.round(n.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && i) && (this.pointPlace = { key: v, place: this.hooks.placeNote(y, $, t, e, n, o) });
    const w = this.pointPlace.place, k = $.x + $.width / 2, E = $.y + $.height / 2, O = k + w.dx, R = E + w.dy, T = Math.max(O, Math.min(k, O + w.width)), z = Math.max(R, Math.min(E, R + w.height)), P = Math.max($.x, Math.min(T, $.x + $.width)), W = Math.max($.y, Math.min(z, $.y + $.height));
    this.pointTip.draw(null, y, { x: O, y: R }, [T, z, P, W]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Im(s) {
  const t = s.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (e) => t ? t.requestAnimationFrame(e) : setTimeout(() => e(Date.now()), 16),
    cancelFrame: (e) => {
      t ? t.cancelAnimationFrame(e) : clearTimeout(e);
    },
    measure: Pk(s),
    observeSize: (e, n) => {
      const o = () => {
        const r = e.getBoundingClientRect();
        n(r.width, r.height);
      }, i = t?.ResizeObserver;
      if (i) {
        const r = new i((a) => {
          const l = a[a.length - 1];
          l && n(l.contentRect.width, l.contentRect.height);
        });
        return r.observe(e), o(), () => r.disconnect();
      }
      return o(), t?.addEventListener("resize", o), () => t?.removeEventListener("resize", o);
    },
    media: (e) => {
      const n = t?.matchMedia?.(e);
      return n ? {
        matches: () => n.matches,
        subscribe: (o) => (n.addEventListener("change", o), () => n.removeEventListener("change", o))
      } : null;
    }
  };
}
const nC = ["light", "dark", "auto"], oC = ["full", "reduced", "auto"], Nd = ["step", "error", "select", "place", "interact"], Wd = Hd([]);
let iC = 0;
const rC = 16 / 9;
class Qr {
  constructor(t, e, n, o, i) {
    this.host = t, this.program = i ?? Sm(n);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = Dd(o.theme ?? "auto"), this.motionSetting = Gd(o.motion ?? "auto"), this.current = r, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = e.ownerDocument;
    this.prefix = `rv${String(++iC)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const l = a.createElement("style");
    l.textContent = [yz(this.prefix), kz, ...[...bi.values()].map((d) => d.css)].join(`
`), this.root.appendChild(l), this.svg = a.createElementNS(ur, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.measure = Nk(a, t.measure, jk(a, e)), this.root.appendChild(this.measure.element), this.stage = x(a, "g", { class: "rv-stage" }, this.svg), this.hud = new xz(a, this.svg, this.measure);
    const c = x(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(c, this.hud.root.firstChild);
    const h = x(a, "g", { class: "rv-viewer-hud" }, this.hud.root), u = o.interactive ?? !0;
    this.viewer = new sC(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, g, b, m, y) => this.placeNote(d, f, p, g, b, m, y),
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
    ), this.input = u ? new Cz(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion), e.appendChild(this.root), this.cleanups.push(t.observeSize(e, (d, f) => this.resize(d, f)));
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
  timeline = Wd;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : rC;
  }
  createView(t) {
    const e = this.root.ownerDocument, n = this.views.get(t.index), o = t.engine.createView({ document: e, measure: this.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
    C(o.element, "visibility", "hidden"), n ? (n.view.element.replaceWith(o.element), n.view.destroy()) : this.stage.appendChild(o.element), this.views.set(t.index, { view: o, scene: t, snapshot: null }), this.placements.clear();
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
        const e = this.timeline.runEnd;
        this.timeline = this.program.timeline(this.current, this.activeRetiming, t), this.t >= e && (this.t = this.timeline.runEnd + (this.t - e));
      }
      this.invalidate();
    }
  }
  enterStep(t, e) {
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : Wd, this.t = e ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const t = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    t.size === this.activeRetiming.size && [...t].every(([n, o]) => this.activeRetiming.get(n) === o) || this.current < 0 || (this.activeRetiming = new Map(t), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(t, e) {
    const n = this.listeners.get(t);
    if (!n || n.size === 0) {
      t === "error" && console.error(e);
      return;
    }
    for (const o of [...n])
      try {
        o(e);
      } catch (i) {
        t !== "error" ? this.emit("error", i instanceof Error ? i : new Error(String(i))) : console.error(i);
      }
  }
  settle(t) {
    const e = this.pending;
    this.pending = null, e?.resolve({ completed: t });
  }
  checkStep(t) {
    if (typeof t != "number" || !Number.isInteger(t) || t < -1 || t >= this.program.length)
      throw new RangeError(`Step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(t)}.`);
  }
  emitStep(t) {
    const e = this.program.sceneOf(t);
    this.emit("step", { index: t, sceneId: e.scene.id ?? null, step: t >= 0 ? this.program.at(t).step : -1 });
  }
  setStep(t, e = {}) {
    if (this.guard(), this.checkStep(t), t === this.current)
      return this.viewer.returnToStep(), Promise.resolve({ completed: !0 });
    const n = t >= 0 && (e.animate ?? t === this.current + 1), o = this.sceneChanges(t);
    this.settle(!1), this.viewer.discard(), this.enterStep(t, n), this.running = !0;
    const i = new Promise((r) => {
      this.pending = { resolve: r, kind: n ? "run" : "draw" };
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
  seek(t, e) {
    if (this.guard(), this.checkStep(t), typeof e != "number" || !Number.isFinite(e) || e < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(e)}.`);
    const n = t !== this.current, o = n && this.sceneChanges(t);
    this.runWithin = null, this.settle(!1), n && this.viewer.discard(), n ? this.enterStep(t, !0) : this.refreshRetiming(), this.t = t >= 0 ? e : 0, this.running = !1, this.lastTime = null, n && this.emitStep(t), n && this.viewer.afterStep(o), this.drawNow();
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
  retime(t, e) {
    if (this.guard(), typeof t != "number" || !Number.isInteger(t) || t < 0 || t >= this.program.length) throw new RangeError(`Step must be an integer from 0 to ${String(this.program.length - 1)}; got ${String(t)}.`);
    if (typeof e != "object" || e === null) throw new RangeError("Times must be an object that maps action ids to starts.");
    const n = new Set(this.program.timeline(t).actions.map((i) => i.id));
    for (const [i, r] of Object.entries(e)) {
      if (!n.has(i)) throw new RangeError(`Step ${String(t)} has no action ${JSON.stringify(i)}.`);
      if (r !== null && (typeof r != "number" || !Number.isFinite(r) || r < 0)) throw new RangeError(`The start of ${JSON.stringify(i)} must be a finite number of at least 0, or null; got ${String(r)}.`);
    }
    const o = new Map(this.retimings.get(t) ?? []);
    for (const [i, r] of Object.entries(e))
      r === null ? o.delete(i) : o.set(i, r);
    o.size === 0 ? this.retimings.delete(t) : this.retimings.set(t, o), this.stepsCache = null;
  }
  setTheme(t) {
    this.guard(), this.themeSetting = Dd(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = Gd(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(Pa(t));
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
  point(t, e = {}) {
    if (this.guard(), typeof e != "object" || e === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(Pa(t), e);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : Pa(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, e) {
    if (this.guard(), !Nd.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${Nd.join(", ")}.`);
    if (typeof e != "function") throw new TypeError("The handler must be a function.");
    let n = this.listeners.get(t);
    return n || (n = /* @__PURE__ */ new Set(), this.listeners.set(t, n)), n.add(e), () => {
      n.delete(e);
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
  resize(t, e) {
    if (this.destroyed) return;
    const n = this.hasSize(), o = Math.max(0, t), i = Math.max(0, e);
    if (!(n && o === this.width && i === this.height)) {
      if (this.width = o, this.height = i, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), n && !this.hasSize() && this.settle(!0), this.hasSize()) {
        let r = !1;
        for (const a of [...this.views.values()])
          a.view.fits(this.aspect()) || (this.createView(a.scene), r = !0);
        r && this.viewer.relayout();
      }
      !n && this.hasSize() && this.running && this.t < this.timeline.runEnd && (this.t = this.timeline.runEnd), this.invalidate();
    }
  }
  invalidate() {
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((t) => this.tick(t)));
  }
  tick(t) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, t - this.lastTime)), this.lastTime = this.running ? t : null;
    const e = this.drawNow(), n = this.pending;
    n && (n.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, Hm(this.motion)) || e) || this.viewer.busy()) && this.invalidate();
  }
  advance(t) {
    let e = t;
    const n = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < n) {
      const o = Math.max(this.rate, n / this.runWithin), i = (n - this.t) / o;
      if (e <= i) {
        this.t += e * o;
        return;
      }
      this.t = n, e -= i;
    }
    this.t += e * this.rate;
  }
  clock() {
    return this.t;
  }
  goTo(t, e, n) {
    const o = this.current;
    this.setStep(t, { animate: e }), this.current === t && t !== o && n !== null && (this.runWithin = n);
  }
  viewport(t) {
    let e = this.titleInsets.get(t.index);
    return e === void 0 && (e = fn(t.scene.steps.flatMap((n) => n.title !== void 0 ? [n.title] : []), this.width, this.measure), this.titleInsets.set(t.index, Math.max(0, e))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: Om.pad };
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
    const t = this.current, e = this.program.sceneOf(t), n = this.views.get(e.index);
    if (!n) return !1;
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(e, o, this.t, this.timeline, this.motion), r = this.viewport(e), a = this.cameraFor(n.view, i, o, r), l = { step: o, frame: i }, c = this.viewer.camera(a.view, n.view, l, r), h = this.viewer.steering(), u = h ? 1 : i.common.camera.fade, d = this.timeline.byId.get("scene"), f = t > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? Qt(d, this.t) : 1, g = [...i.common.titles], b = [], m = f ? this.program.sceneOf(t - 1) : null;
    for (const [w, k] of this.views)
      w !== e.index && w !== m?.index && C(k.view.element, "visibility", "hidden");
    if (m && m.index !== e.index) {
      const w = this.views.get(m.index);
      if (w) {
        const k = this.program.at(t - 1).step, E = m.engine.leaving(k, this.t, this.motion), O = this.viewport(m), R = Qn(w.view.bounds(E.common.camera.to, { step: k, frame: E }), O);
        this.place(w, R, 1, O), C(w.view.element, "visibility", null), I(w.view.element, 1 - p), w.view.draw(E, { zoom: R.zoom, fromZoom: R.zoom, toZoom: R.zoom, p: 1 }), g.push(...E.common.titles.map((T) => ({ ...T, opacity: T.opacity * (1 - p) })));
        for (const T of E.common.callouts) b.push({ frame: { ...T, opacity: T.opacity * (1 - p) }, placed: w, at: { step: k, frame: E }, camera: R, target: R, viewport: O });
      }
    }
    const y = i.common.camera.p, $ = !h && this.running && !f && i.common.camera.fade >= 1 && y > 0 && y < 1, v = h ? c : $ ? a.from : a.view;
    this.place(n, v, u, r), this.composite($ ? { from: a.from, view: a.view, viewport: r } : null), C(n.view.element, "visibility", null), I(n.view.element, p), n.view.draw(i, h ? { zoom: c.zoom, fromZoom: c.zoom, toZoom: c.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: y }), this.crossFade(n, a.from, u, r), this.hud.drawTitles(g, this.width);
    for (const w of i.common.callouts) {
      const k = w.step === o ? a.to : a.from;
      b.push({ frame: w, placed: n, at: l, camera: c, target: k, viewport: r });
    }
    return this.drawNotes(b), this.viewer.draw(n.view, l, c, r, h ? !this.viewer.busy() : y >= 1), i.loops === !0;
  }
  cameraFor(t, e, n, o) {
    const i = e.common.camera, r = Qn(t.bounds(i.from, { step: n - 1, frame: e }), o), a = Qn(t.bounds(i.to, { step: n, frame: e }), o);
    return { view: Tm(r, a, i.p, o), from: r, to: a };
  }
  place(t, e, n, o) {
    const i = to(e, o);
    C(t.view.world, "transform", ne(i.x, i.y, i.scale)), I(t.view.world, Math.min(1, Math.max(0, n))), n >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
  }
  // While the camera moves in playback, the scene stays drawn at the camera the move starts from and the
  // svg is moved as a whole by a CSS transform on its own compositing layer, so the browser only composites
  // the move instead of painting the picture again in every frame. The HUD inside the svg gets the inverse
  // transform, so titles and callouts stay where they are on screen. When the move ends, or the visual is
  // paused or sought, the scene is drawn at the real camera and the layer is dropped, so the picture is
  // rasterised sharp again.
  composite(t) {
    let e = "", n = null;
    if (t) {
      const o = to(t.from, t.viewport), i = to(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, l = i.y - r * o.y;
      e = `translate(${M(a)}px, ${M(l)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, n = ne(-a / r, -l / r, 1 / r);
    }
    C(this.hud.root, "transform", n), e !== this.layerTransform && (this.layerTransform = e, e ? (this.svg.style.transform = e, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, e, n, o) {
    if (n >= 1) return;
    const i = t.view.content.cloneNode(!0), r = to(e, o), a = x(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: ne(r.x, r.y, r.scale) });
    I(a, 1 - n), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, e, n, o, i) {
    const r = `${String(t.scene.index)}|${String(e)}|${String(this.width)}x${String(this.height)}|${i?.key ?? ""}`, a = this.placements.get(r);
    if (a) return a;
    const l = /* @__PURE__ */ new Map();
    this.placements.set(r, l);
    const c = e >= 0 ? t.scene.scene.steps[e] : void 0, h = c?.callout ?? [];
    if (h.length === 0) return l;
    const u = t.view, d = { step: e, frame: i?.frame ?? null }, f = i ? Qn(u.bounds({ kind: "all" }, d), o) : n, p = (v) => {
      const w = yn(f, o, v.x, v.y);
      return { x: w.x, y: w.y, width: v.width * f.zoom, height: v.height * f.zoom };
    }, g = u.obstacles(e, d), b = {
      rects: g.rects.map(p),
      lines: g.lines.map((v) => v.map((w) => yn(f, o, w.x, w.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && b.rects.push({ x: 0, y: 0, width: Math.min(this.width, $t.titleMax + 40), height: $t.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, y = [], $ = (c?.focus ?? []).flatMap((v) => {
      const w = u.anchor(v, d);
      return w ? [p(w)] : [];
    });
    return h.forEach((v, w) => {
      const k = u.anchor(v.at, d);
      if (!k) return;
      const E = p(k), O = this.hud.place(v.text, E, b, y, m, $, void 0, u.calloutSide?.(v.at) ?? null);
      y.push({ bubble: { x: E.x + E.width / 2 + O.dx, y: E.y + E.height / 2 + O.dy, width: O.width, height: O.height }, leader: this.hud.leader(E, O) }), l.set(`callout:${String(e)}:${String(w)}`, O);
    }), l;
  }
  screenObstacles(t, e, n, o, i) {
    const r = t.obstacles(e.step, e), a = {
      rects: r.rects.map((l) => {
        const c = yn(n, o, l.x, l.y);
        return { x: c.x, y: c.y, width: l.width * n.zoom, height: l.height * n.zoom };
      }),
      lines: r.lines.map((l) => l.map((c) => yn(n, o, c.x, c.y)))
    };
    return (this.titleInsets.get(i) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, $t.titleMax + 40), height: $t.titleY + 44 }), a;
  }
  placeNote(t, e, n, o, i, r, a) {
    const l = this.program.sceneOf(this.current).index, c = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, e, this.screenObstacles(n, o, i, r, l), [], c, [], a);
  }
  drawNotes(t) {
    const e = /* @__PURE__ */ new Set();
    for (const n of t) {
      const o = this.placementsFor(n.placed, n.frame.step, n.target, n.viewport, n.frame.view).get(n.frame.key), i = n.placed.view.anchor(n.frame.at, n.frame.view ? { step: n.at.step, frame: n.frame.view.frame } : n.at);
      if (!o || !i) continue;
      const r = yn(n.camera, n.viewport, i.x, i.y);
      this.hud.drawNote(n.frame, { x: r.x, y: r.y, width: i.width * n.camera.zoom, height: i.height * n.camera.zoom }, o), e.add(n.frame.key);
    }
    this.hud.retainNotes(e);
  }
}
function Pa(s) {
  if (!Array.isArray(s)) throw new TypeError("Give the ids as an array of strings.");
  return s;
}
function Dd(s) {
  if (!nC.includes(s)) throw new RangeError(`Unknown theme ${JSON.stringify(s)}. Use "light", "dark" or "auto".`);
  return s;
}
function Gd(s) {
  if (!oC.includes(s)) throw new RangeError(`Unknown motion ${JSON.stringify(s)}. Use "full", "reduced" or "auto".`);
  return s;
}
function aC(s, t) {
  if (!(s instanceof Qr)) throw new TypeError("onSelect needs a visual made by this library.");
  s.setSelectHandler(t);
}
function lC(s, t, e, n) {
  if (!(s instanceof Qr)) throw new TypeError("goTo needs a visual made by this library.");
  s.goTo(t, e, n);
}
function cC(s, t, e, n = {}) {
  return new Qr(s, t, e, n, Gc(e));
}
function hC(s, t, e, n = {}) {
  return new Qr(s, t, e, n);
}
function $C(s, t, e = {}) {
  if (!s || typeof s != "object" || !s.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return hC(Im(s.ownerDocument), s, t, e);
}
function Nl(s, t) {
  if (s === null) return !0;
  switch (typeof s) {
    case "string":
    case "boolean":
      return !0;
    case "number":
      return Number.isFinite(s) && !Object.is(s, -0);
    case "object":
      break;
    default:
      return !1;
  }
  const e = s;
  if (t.has(e)) return !1;
  t.add(e);
  let n = !0;
  if (Array.isArray(e))
    for (let o = 0; o < e.length && n; o++) n = o in e && Nl(e[o], t);
  else {
    const o = Object.getPrototypeOf(e);
    if (o !== Object.prototype && o !== null) n = !1;
    else for (const i of Object.keys(e)) if (!Nl(e[i], t)) {
      n = !1;
      break;
    }
  }
  return t.delete(e), n;
}
function uC(s) {
  return Nl(s, /* @__PURE__ */ new Set()) ? JSON.stringify(s) : null;
}
const dC = 900;
function La(s) {
  return typeof s == "object" && s !== null && !Array.isArray(s);
}
function ja() {
  return [...bi.keys()];
}
function fC(s) {
  const t = [];
  if (!La(s)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const e = s.template;
  if (typeof e != "string")
    t.push({ path: "template", message: e === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Ct(ja())}.` });
  else if (!bi.has(e)) {
    const n = jr.includes(e), o = n ? void 0 : Se(e, ja());
    t.push({
      path: "template",
      message: n ? `The template ${S(e)} is not drawn by this build of the library.` : `Unknown template ${S(e)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${Ct(ja())}.`
    });
  }
  if (!La(s.data)) t.push({ path: "data", message: s.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const n of ["template", "steps"])
      n in s.data && t.push({ path: `data.${n}`, message: `"${n}" belongs beside "data", not inside it.`, hint: `Move "${n}" to the top level of the visual.` });
  Array.isArray(s.steps) || t.push({ path: "steps", message: s.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const n of Object.keys(s))
    mC.has(n) || t.push({ path: os([n]), message: `A visual has no field ${S(n)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${S(n)} into "data" if it belongs to the scene, or remove it.` });
  return La(s.data) && "scenes" in s.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function pC(s) {
  return { version: 1, ...s.data, template: s.template, steps: s.steps };
}
const gC = /* @__PURE__ */ new Set(["template", "steps"]), mC = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function bC(s) {
  if (s === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(s), e = t?.[1] ?? "", n = t?.[2] ?? "";
  return gC.has(e) ? s : e === "" ? `data${s}` : `data.${e}${n}`;
}
function Na(s) {
  return s.map((t) => ({ ...t, path: bC(t.path) }));
}
const Zd = /* @__PURE__ */ new WeakMap();
function Fd(s) {
  const t = s.warnings.map((e) => ({ ...e }));
  return s.ok ? { ok: !0, value: structuredClone(s.value), warnings: t } : { ok: !1, issues: s.issues.map((e) => ({ ...e })), warnings: t };
}
function Pm(s) {
  if (typeof s != "object" || s === null) return Wa(s);
  const t = uC(s);
  if (t === null) return Wa(s);
  const e = Zd.get(s);
  if (e && e.key === t) return Fd(e.result);
  const n = Wa(s);
  let o;
  try {
    o = Fd(n);
  } catch {
    return n;
  }
  return Zd.set(s, { key: t, result: o }), n;
}
function Wa(s) {
  const t = fC(s);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const e = Mm(pC(s));
  return e.ok ? { ok: !0, value: e.value, warnings: Na(e.warnings) } : { ok: !1, issues: Na(e.issues), warnings: Na(e.warnings) };
}
function vC(s, t, e, n) {
  const o = Pm(e);
  if (!o.ok) throw new Dl(o.issues, o.warnings);
  const i = n.theme, r = cC(s, t, o.value, { theme: i, step: -1 }), a = n.onSelect;
  typeof a == "function" && aC(r, (c) => a(c));
  const l = n.fullLength === !0 ? null : dC;
  return {
    viz: r,
    goTo(c, h) {
      lC(r, c, h.animate, l);
    },
    destroy() {
      r.destroy();
    }
  };
}
function MC(s, t, e) {
  const n = Pm(s);
  if (!n.ok) throw new Dl(n.issues, n.warnings);
  const o = Gc(n.value), i = e ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const l = i >= 0 ? o.at(i).step : -1;
  return Iz(r.scene, a, { index: i, step: l, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function SC(s, t, e) {
  if (!s || typeof s != "object" || !s.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return vC(Im(s.ownerDocument), s, t, e);
}
export {
  Dl as VizValidationError,
  $C as createViz,
  MC as describeElement,
  kC as listSteps,
  SC as mount,
  Mm as validateScene,
  Pm as validateVisual
};
