const nh = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function tn(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : nh.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class br {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(Vr([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(Vr([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new br([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function Vr(t, e, n) {
  const s = { path: tn(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class Va extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function sh(t, e) {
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
function ye(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function He(t, e, n) {
  return t + (e - t) * n;
}
function ut(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const oh = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], rh = ["insert", "update", "delete", "addColumn", "removeColumn"], _e = {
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
function yr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of oh) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of rh) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const ih = yr();
function Xa(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? ih, r = t.some((y) => y.timing.at === "lead") ? _e.lead : 0, i = t.some((y) => y.kind === "appear") ? r + _e.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, h = i, u = !0;
  for (const y of t) {
    const w = y.timing;
    switch (w.at) {
      case "lead":
        a.set(y.id, { seed: y, start: 0, duration: _e.lead });
        break;
      case "t0":
        a.set(y.id, { seed: y, start: r, duration: w.duration });
        break;
      case "t1":
        a.set(y.id, { seed: y, start: i, duration: w.duration });
        break;
      case "mover":
        a.set(y.id, { seed: y, start: i, duration: w.segments.reduce((M, O) => M + O.duration, 0) });
        break;
      case "message":
        a.set(y.id, { seed: y, start: c, duration: w.duration }), c += w.duration;
        break;
      case "packet":
        !u && !w.withPrevious && (l = h), u = !1, a.set(y.id, { seed: y, start: l, duration: w.duration }), h = Math.max(h, l + w.duration);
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
    M !== void 0 && (p.add(y.seed.id), y.duration = _e.wait, n.has(y.seed.id) || (y.start = M));
  }
  if (s === "reduced")
    for (const y of a.values())
      !n.has(y.seed.id) && (y.seed.timing.at === "message" || p.has(y.seed.id)) && (y.start = r), y.duration = _e.reduced;
  const m = (y) => o.get(y.kind) ?? 1e3, b = [...a.values()].sort((y, w) => y.start - w.start || m(y.seed) - m(w.seed) || y.seed.stepOrder - w.seed.stepOrder || y.seed.sceneOrder - w.seed.sceneOrder || ah(y.seed.id, w.seed.id)).map((y) => ({ id: y.seed.id, kind: y.seed.kind, targets: [...y.seed.targets], start: y.start, duration: y.duration }));
  let g = 0, x = 1 / 0, $ = -1 / 0;
  for (const y of b)
    g = Math.max(g, y.start + y.duration), a.get(y.id)?.seed.timing.at === "packet" && (x = Math.min(x, y.start), $ = Math.max($, y.start + y.duration));
  return {
    motion: s,
    actions: b,
    byId: new Map(b.map((y) => [y.id, y])),
    runEnd: g,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: x === 1 / 0 ? null : { p0: x, p1: $ }
  };
}
function ah(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function Qe(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : ye((e - t.start) / t.duration) : 1;
}
function ch(t, e, n) {
  if (n < e.start) return null;
  const s = t.runEnd;
  if (n < s || t.packetSpan === null) return n - e.start;
  const { p0: o, p1: r } = t.packetSpan, i = s + _e.pause;
  if (n < i) return n - e.start;
  const a = r - o + _e.pause, c = Math.floor((n - i) / a), l = e.start - o, h = n - (i + c * a) - l;
  return h >= 0 ? h : c > 0 ? h + a : n - e.start;
}
function lh(t) {
  return t === "reduced" ? _e.reduced : _e.leave;
}
function mn(t, e) {
  return 1 - ye(t / (e === "reduced" ? _e.reduced : _e.leave));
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
}, qe = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Ho(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function Xr(t, e = "|") {
  return t.map((n) => ec(n)).join(e);
}
function Uo(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class hh {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function vr(t) {
  return new hh(t);
}
function uh(t) {
  return t == null;
}
function wr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function dh(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function an(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Ya(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function Zt(t) {
  return Ya(t._zod.def) ?? t._zod.def.shape;
}
function Ja(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return an(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Ka(t, e, n) {
  e in t ? an(t, e, n) : t[e] = n;
}
function gn(t, e, n, s) {
  const o = Zt(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? Ja(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : Ka(t, r, s ? s(i.value, r) : i.value));
  }
}
function fh(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? Ja(t, n, () => e[n]) : Ka(t, n, s.value));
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
function ph(t) {
  return JSON.stringify(t);
}
function mh(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const qa = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Fs(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const gh = /* @__PURE__ */ vr(() => {
  if (Mt.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function Rn(t) {
  if (Fs(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Fs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Qa(t) {
  return Rn(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const bh = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Pn(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function cn(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function se(t) {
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
function ec(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function yh(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const tc = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, vh = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function wh(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return gn(r, t, ho(t, e)), cn(t, dt(n, { shape: r, checks: [] }));
}
function ho(t, e) {
  const n = Zt(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function xh(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(ho(t, e)), i = {};
  return gn(i, t, Reflect.ownKeys(Zt(t)).filter((a) => !r.has(a))), cn(t, dt(n, { shape: i, checks: [] }));
}
function kh(t, e) {
  if (!Rn(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = Zt(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return cn(t, dt(t._zod.def, { shape: nc(t, e) }));
}
function nc(t, e) {
  const n = {};
  return gn(n, t, Reflect.ownKeys(Zt(t))), fh(n, e), n;
}
function $h(t, e) {
  if (!Rn(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return cn(t, dt(t._zod.def, { shape: nc(t, e) }));
}
function Mh(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  gn(n, t, Reflect.ownKeys(Zt(t))), gn(n, e, Reflect.ownKeys(Zt(e)));
  const s = dt(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return cn(t, s);
}
function Yr(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(ho(e, n)) : void 0, c = {};
  return gn(c, e, Reflect.ownKeys(Zt(e)), t && ((l, h) => a && !a.has(h) ? l : new t({ type: "optional", innerType: l }))), cn(e, dt(e._zod.def, { shape: c, checks: [] }));
}
function Sh(t, e, n) {
  const s = n ? new Set(ho(e, n)) : void 0, o = {};
  return gn(o, e, Reflect.ownKeys(Zt(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), cn(e, dt(e._zod.def, { shape: o }));
}
function jt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function _h(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function _n(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function Fn(t) {
  return typeof t == "string" ? t : t?.message;
}
function Jr(t) {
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
function Bo(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function nn(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : Fn(t.inst?._zod.def?.error?.(t)) ?? Fn(r?.(t)) ?? Fn(e?.error?.(t)) ?? Fn(n.customError?.(t)) ?? Fn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const Eh = /[\uD800-\uDBFF]/;
function xr(t) {
  const e = t.length;
  if (!Eh.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function kr(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function zh(t) {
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
function os(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function Oh(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : Th(t, n, s.value);
  }
}
function sn(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function sc(t, e, n) {
  return sn(t, e, n, !1);
}
function oc(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return sn(this, n, s(this));
      },
      set(o) {
        sn(this, n, o);
      }
    });
  }
  return e;
}
function Th(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : sn(this, e, n.bind(this));
    },
    set(s) {
      sn(this, e, s);
    }
  });
}
function Ah(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let So, Bt = !1;
const Rh = {
  configurable: !0,
  get() {
    Bt = !0;
  }
};
function xe(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && So !== t._zod) {
    So = void 0;
    return;
  }
  So = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Rh);
      const o = Bt;
      Bt = !1;
      try {
        const r = n(this);
        return Bt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r }), Bt = Bt || o, r;
      } catch (r) {
        throw delete this[e], Bt = Bt || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function Ph(t, e, n, s) {
  const o = Ah(t, e);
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
const Ih = "~constantCatch";
function Ch(t) {
  const e = () => t;
  return e[Ih] = !0, e;
}
var Kr;
const _o = { value: void 0, enumerable: !1 };
let qr = "captureStackTrace" in Error ? Error : null;
function jh(t) {
  const e = qr;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return qr = null, new t();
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
function C(t, e, n, s) {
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
      _o.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", _o);
      } finally {
        _o.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), b = d._zod.constr.prototype;
      let g = m;
      for (; g && g !== b; )
        g = Object.getPrototypeOf(g);
      const x = g ?? m;
      a.has(x) || (a.add(x), Oh(x, i));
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
    const f = s?.Parent ? jh(h) : this;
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
class pn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class rc extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Kr = globalThis).__zod_globalConfig ?? (Kr.__zod_globalConfig = {});
const Mt = globalThis.__zod_globalConfig;
function It(t) {
  return t && Object.assign(Mt, t), Mt;
}
function Lh() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Uo, 2)), t.message;
}
function Nh(t) {
  this._zod.message = t;
}
const Zh = {
  get: Lh,
  set: Nh,
  enumerable: !0,
  configurable: !0
}, Eo = { value: void 0, enumerable: !1 }, Qr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Dh = (t, e) => {
  t.name = "$ZodError", Eo.value = e, Object.defineProperty(t, "issues", Eo), Eo.value = void 0, Object.defineProperty(t, "message", Zh);
  const n = Object.getPrototypeOf(t);
  Qr.has(n) || (Qr.add(n), Object.defineProperty(n, "toString", {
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
}, Fh = C("$ZodError", Dh);
function Wh(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function Gh(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? Wh(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function Hh(t, e = (n) => n.message) {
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
function uo(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const $r = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new pn();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => nn(l, i, It())));
      throw qa(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Mr = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => nn(l, i, It())));
      throw qa(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Sr = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new pn();
  return r.issues.length ? ic(t, r.issues, o) : { success: !0, data: r.value };
};
function ic(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => nn(o, n, It()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const _r = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? ic(t, r.issues, o) : { success: !0, data: r.value };
}, Uh = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Bh = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Vh = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== Uh)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Xh(t, e, n);
});
function Xh(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[Bh] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new pn();
  return r.issues.length === 0;
}
const Yh = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Jh = (t) => {
  const e = $r(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, uo(n, i));
  };
  return n;
}, Kh = (t) => {
  const e = $r(t), n = (s, o, r, i) => e(s, o, r, uo(n, i));
  return n;
}, qh = (t) => {
  const e = Mr(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, uo(n, i));
  };
  return n;
}, Qh = (t) => {
  const e = Mr(t), n = async (s, o, r, i) => await e(s, o, r, uo(n, i));
  return n;
}, eu = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Sr(t)(e, n, o);
}, tu = (t) => (e, n, s) => Sr(t)(e, n, s), nu = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return _r(t)(e, n, o);
}, su = (t) => async (e, n, s) => _r(t)(e, n, s), ou = /^[cC][0-9a-z]{6,}$/, ru = /^[0-9a-z]+$/, iu = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, au = /^[0-9a-vA-V]{20}$/, cu = /^[A-Za-z0-9]{27}$/, lu = /^[a-zA-Z0-9_-]{21}$/;
function hu(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const uu = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, du = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, ei = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, fu = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, pu = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function mu() {
  return new RegExp(pu, "u");
}
const gu = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, bu = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, yu = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, vu = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, wu = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, xu = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, ku = /^https?$/, $u = /^\+[1-9]\d{6,14}$/, ac = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Mu(t) {
  return new RegExp(`^${t}$`);
}
const Su = /* @__PURE__ */ Mu(ac);
function Vo(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function _u(t) {
  return new RegExp(`^${Vo(t)}$`);
}
function Eu(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Vo({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Vo({ precision: t.precision })}` : n;
  return new RegExp(`^${ac}T(?:${s})$`);
}
const zu = /^[\s\S]{0,}$/, Ou = /^-?\d+$/, Er = /^-?\d+(?:\.\d+)?$/, Tu = /^(?:true|false)$/i, Au = /^null$/i, Ru = /^[^A-Z]*$/, Pu = /^[^a-z]*$/, ht = /* @__PURE__ */ C("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), zr = (t) => {
  const e = t.value;
  return !uh(e) && e.length !== void 0;
}, Ws = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, cc = /* @__PURE__ */ C("$ZodCheckLessThan", (t, e) => {
  ht.init(t, e);
  const n = Ws[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: Ws[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), lc = /* @__PURE__ */ C("$ZodCheckGreaterThan", (t, e) => {
  ht.init(t, e);
  const n = Ws[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: Ws[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Iu = /* @__PURE__ */ C("$ZodCheckMultipleOf", (t, e) => {
  ht.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : dh(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Cu = /* @__PURE__ */ C("$ZodCheckNumberFormat", (t, e) => {
  ht.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = tc[e.format];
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
}), ju = /* @__PURE__ */ C("$ZodCheckMaxLength", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = zr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? xr(o) : r) <= e.maximum)
      return;
    const a = kr(o);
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
}), Lu = /* @__PURE__ */ C("$ZodCheckMinLength", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = zr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? xr(o) : r) >= e.minimum)
      return;
    const a = kr(o);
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
}), Nu = /* @__PURE__ */ C("$ZodCheckLengthEquals", (t, e) => {
  var n;
  ht.init(t, e), (n = t._zod.def).when ?? (n.when = zr), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? xr(o) : r;
    if (i === e.length)
      return;
    const a = kr(o), c = i > e.length;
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
}), fo = /* @__PURE__ */ C("$ZodCheckStringFormat", (t, e) => {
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
}), Zu = /* @__PURE__ */ C("$ZodCheckRegex", (t, e) => {
  fo.init(t, e), t._zod.check = (n) => {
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
}), Du = /* @__PURE__ */ C("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Ru), fo.init(t, e);
}), Fu = /* @__PURE__ */ C("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Pu), fo.init(t, e);
}), Wu = /* @__PURE__ */ C("$ZodCheckIncludes", (t, e) => {
  ht.init(t, e);
  const n = Pn(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), Gu = /* @__PURE__ */ C("$ZodCheckStartsWith", (t, e) => {
  ht.init(t, e);
  const n = new RegExp(`^${Pn(e.prefix)}.*`);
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
}), Hu = /* @__PURE__ */ C("$ZodCheckEndsWith", (t, e) => {
  ht.init(t, e);
  const n = new RegExp(`.*${Pn(e.suffix)}$`);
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
}), Uu = /* @__PURE__ */ C("$ZodCheckOverwrite", (t, e) => {
  ht.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class Bu {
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
const Vu = {
  major: 4,
  minor: 6,
  patch: 7
}, Ee = /* @__PURE__ */ C("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Vu;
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
      let h = jt(a), u;
      for (const d of c) {
        if (d._zod.def.when) {
          if (_h(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new pn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Bo(a.issues, f, t), h || (h = jt(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Bo(a.issues, f, t), h || (h = jt(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, i = (a, c, l) => {
      if (jt(a))
        return a.aborted = !0, a;
      const h = r(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new pn();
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
          throw new pn();
        return l.then((h) => r(h, o, c));
      }
      return r(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return sc(this, "~standard", uc(this));
  },
  set "~standard"(t) {
    sn(this, "~standard", t);
  }
}), hc = (t, e) => t.issues.length ? { issues: t.issues.map((n) => nn(n, e, It())) } : { value: t.value };
async function Xu(t, e) {
  const n = { async: !0 };
  return hc(await t._zod.run({ value: e, issues: [] }, n), n);
}
function uc(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return hc(s, n);
      } catch {
      }
      return Xu(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Or = /* @__PURE__ */ C("$ZodString", (t, e) => {
  Ee.init(t, e), t._zod.pattern = e.pattern ?? zu, t._zod.parse = (n, s) => {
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
}), ze = /* @__PURE__ */ C("$ZodStringFormat", (t, e) => {
  fo.init(t, e), Or.init(t, e);
}), Yu = /* @__PURE__ */ C("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = du), ze.init(t, e);
}), Ju = /* @__PURE__ */ C("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = ei(s));
  } else
    e.pattern ?? (e.pattern = ei());
  ze.init(t, e);
}), Ku = /* @__PURE__ */ C("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = fu), ze.init(t, e);
}), dc = 1, Gs = 2;
function fc(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function qu(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? fc(t) || Gs : Qu(t, e);
}
function Qu(t, e) {
  if (!e.normalize && e.protocol?.source === ku.source && !/^https?:\/\//i.test(t))
    return dc;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? Gs;
    }
    return new URL(t);
  } catch {
    return Gs;
  }
}
const ed = /[\t\n\r]/g;
function ti(t) {
  return t.replace(ed, "");
}
function td(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function nd(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const sd = /* @__PURE__ */ C("$ZodURL", (t, e) => {
  ze.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = qu(s, e);
      if (o === dc) {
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
      if (o === Gs) {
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
        n.value = ti(s);
        return;
      }
      e.hostname && !td(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !nd(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : ti(s);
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
}), od = /* @__PURE__ */ C("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = mu()), ze.init(t, e);
}), rd = /* @__PURE__ */ C("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? lu : hu(e.length)), ze.init(t, e);
}), id = /* @__PURE__ */ C("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = ou), ze.init(t, e);
}), ad = /* @__PURE__ */ C("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = ru), ze.init(t, e);
}), cd = /* @__PURE__ */ C("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = iu), ze.init(t, e);
}), ld = /* @__PURE__ */ C("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = au), ze.init(t, e);
}), hd = /* @__PURE__ */ C("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = cu), ze.init(t, e);
}), ud = /* @__PURE__ */ C("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = Eu(e)), ze.init(t, e);
}), dd = /* @__PURE__ */ C("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Su), ze.init(t, e);
}), fd = /* @__PURE__ */ C("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = _u(e)), ze.init(t, e);
}), pd = /* @__PURE__ */ C("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = uu), ze.init(t, e);
}), md = /* @__PURE__ */ C("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = gu), ze.init(t, e);
}), gd = /^[0-9a-fA-F:.]+$/;
function pc(t) {
  return gd.test(t) ? fc(`http://[${t}]`) : !1;
}
const bd = /* @__PURE__ */ C("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = bu), ze.init(t, e), t._zod.check = (n) => {
    pc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), yd = /* @__PURE__ */ C("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = yu), ze.init(t, e);
});
function vd(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : pc(n);
}
const wd = /* @__PURE__ */ C("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = vu), ze.init(t, e), t._zod.check = (n) => {
    vd(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function mc(t) {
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
const gc = /^[0-9a-zA-Z+/]*={0,2}$/, xd = /* @__PURE__ */ C("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = gc), ze.init(t, e), t._zod.check = (n) => {
    mc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Tr = /^[A-Za-z0-9_-]*$/;
function kd(t) {
  if (!Tr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return mc(n);
}
const $d = /* @__PURE__ */ C("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Tr), ze.init(t, e), t._zod.check = (n) => {
    kd(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Md = /* @__PURE__ */ C("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = $u), ze.init(t, e);
});
function Sd(t, e = null) {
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
const _d = /* @__PURE__ */ C("$ZodJWT", (t, e) => {
  ze.init(t, e), t._zod.check = (n) => {
    Sd(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), bc = /* @__PURE__ */ C("$ZodNumber", (t, e) => {
  Ee.init(t, e), t._zod.pattern = Er, t._zod.parse = (n, s) => {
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
}), Ed = /* @__PURE__ */ C("$ZodNumberFormat", (t, e) => {
  Cu.init(t, e), bc.init(t, e);
}), zd = /* @__PURE__ */ C("$ZodBoolean", (t, e) => {
  Ee.init(t, e), t._zod.pattern = Tu, t._zod.parse = (n, s) => {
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
}), Od = /* @__PURE__ */ C("$ZodNull", (t, e) => {
  Ee.init(t, e), t._zod.pattern = Au, t._zod.values = /* @__PURE__ */ new Set([null]), t._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: t
    }), n;
  };
}), Td = /* @__PURE__ */ C("$ZodUnknown", (t, e) => {
  Ee.init(t, e), t._zod.parse = (n) => n;
}), Ad = /* @__PURE__ */ C("$ZodNever", (t, e) => {
  Ee.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Rd(t, e) {
  const n = Jr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of Jr(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const h = r.issues.length;
          return l._zod.check(r), r.issues[h].continue = !1, Bo(r.issues, h, t), r;
        }
    }
    return o(r, i);
  };
}
const Pd = (t) => Array.isArray(t) ? t.length : -1;
function ni(t, e, n) {
  t.issues.length && e.issues.push(..._n(n, t.issues)), e.value[n] = t.value;
}
const Id = /* @__PURE__ */ C("$ZodArray", (t, e) => {
  Ee.init(t, e);
  const n = Mt.memoizer;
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
        i.push(h.then((u) => ni(u, s, c)));
      else if (ni(h, s, c), a && h.issues.length !== 0 && jt(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, Rd(t, Pd);
});
function Hs(t, e, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      e.issues.push(..._n(n, t.issues));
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
const Cd = [];
function yc(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : Cd, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = yh(t.shape);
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
function vc(t, e, n, s, o, r, i) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, u = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (jt(n, f))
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
    m instanceof Promise ? t.push(m.then((b) => Hs(b, n, p, e, u, d))) : Hs(m, n, p, e, u, d);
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
const jd = /* @__PURE__ */ C("$ZodObject", (t, e) => {
  Ee.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(e, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = vr(() => yc(e));
  xe(t, "propValues", (l) => {
    const h = l.def.shape, u = {};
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
  const r = Fs, i = e.catchall;
  let a;
  const c = Mt.memoizer;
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
        if (jt(l, m))
          break;
        m = l.issues.length;
      }
      if (b === "__proto__")
        continue;
      const g = f[b], x = g._zod.optin, $ = g._zod.optout, y = g._zod.run({ value: u[b], issues: [] }, h);
      y instanceof Promise ? d.push(y.then((w) => Hs(w, l, b, u, x, $))) : Hs(y, l, b, u, x, $);
    }
    return i ? vc(d, u, l, h, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Ld = /* @__PURE__ */ C("$ZodObjectJIT", (t, e) => {
  jd.init(t, e);
  const n = t._zod.parse, s = vr(() => yc(e)), o = Mt.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, b = new Bu(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), g = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, x = (w, M) => `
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
    b.write("const input = payload.value;");
    const $ = /* @__PURE__ */ Object.create(null);
    let y = 0;
    for (const w of p.allKeys)
      $[w] = `key_${y++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const M = $[w], O = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : ph(w), S = `${O} in input`, T = f[w], E = T?._zod?.optin, R = E !== void 0, P = T?._zod?.optout === "optional";
      if (b.write(`const ${M} = ${g(O)};`), R && P) {
        const W = E === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        b.write(`
        const ${M}_present = ${S};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${x(M, O)}
          }

          if (${W}) {
            newResult[${O}] = ${M}.value;
          }
        }

      `);
      } else R ? (b.write(`
        if (${M}.issues.length) {${x(M, O)}
        }
      `), E === "defaulted" ? b.write(`newResult[${O}] = ${M}.value;`) : b.write(`
        if (${M}.value !== undefined || ${S}) {
          newResult[${O}] = ${M}.value;
        }
      `)) : b.write(`
        const ${M}_present = ${S};
        if (${M}.issues.length) {${x(M, O)}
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
  const a = Fs, c = !Mt.jitless, h = c && gh.value, u = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), u ? vc([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function si(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !jt(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => nn(i, s, It())))
  }), e);
}
const Nd = /* @__PURE__ */ C("$ZodUnion", (t, e) => {
  Ee.init(t, e), xe(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), xe(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), xe(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), xe(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => wr(r.source)).join("|")})$`);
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
    return r ? Promise.all(i).then((a) => si(a, s, t, o)) : si(i, s, t, o);
  };
}), Zd = /* @__PURE__ */ C("$ZodIntersection", (t, e) => {
  Ee.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => oi(n, c, l)) : oi(n, r, i);
  };
});
function Xo(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (Rn(t) && Rn(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((r) => n.indexOf(r) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = Xo(t[r], e[r]);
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
      const o = t[s], r = e[s], i = Xo(o, r);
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
function oi(t, e, n) {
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
  const c = Xo(e.value, n.value);
  if (!c.valid) {
    if (jt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Dd = /* @__PURE__ */ C("$ZodRecord", (t, e) => {
  Ee.init(t, e);
  const n = Mt.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!Rn(r))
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
              issues: u.issues.map((p) => nn(p, o, It())),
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
            p.issues.length && s.issues.push(..._n(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(..._n(h, f.issues)), s.value[d] = f.value);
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
        if (typeof l == "string" && Er.test(l) && h.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => nn(p, o, It())),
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
          p.issues.length && s.issues.push(..._n(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(..._n(l, f.issues)), s.value[d] = f.value);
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
}), Fd = /* @__PURE__ */ C("$ZodEnum", (t, e) => {
  Ee.init(t, e);
  const n = Ho(e.entries), s = new Set(n);
  t._zod.values = s, xe(t, "pattern", (o) => {
    const r = Ho(o.def.entries).filter((i) => bh.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => Pn(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), o;
  };
}), Wd = /* @__PURE__ */ C("$ZodLiteral", (t, e) => {
  Ee.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, xe(t, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? Pn(r) : r ? Pn(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: r,
      inst: t
    }), s;
  };
}), Gd = /* @__PURE__ */ C("$ZodTransform", (t, e) => {
  Ee.init(t, e), t._zod.optin = "optional", Mt.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new rc(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new pn();
    return n.value = o, n;
  };
});
function ri(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const wc = /* @__PURE__ */ C("$ZodOptional", (t, e) => {
  Ee.init(t, e), xe(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", xe(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), xe(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${wr(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => ri(n, r)) : ri(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), Hd = /* @__PURE__ */ C("$ZodExactOptional", (t, e) => {
  wc.init(t, e), xe(t, "values", (n) => n.def.innerType._zod.values), xe(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), Ud = /* @__PURE__ */ C("$ZodNullable", (t, e) => {
  Ee.init(t, e), xe(t, "optin", (n) => n.def.innerType._zod.optin), xe(t, "optout", (n) => n.def.innerType._zod.optout), xe(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${wr(s.source)}|null)$`) : void 0;
  }), xe(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), Bd = /* @__PURE__ */ C("$ZodDefault", (t, e) => {
  Ee.init(t, e), t._zod.optin = "defaulted", xe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => ii(r, e)) : ii(o, e);
  };
});
function ii(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const Vd = /* @__PURE__ */ C("$ZodPrefault", (t, e) => {
  Ee.init(t, e), t._zod.optin = "defaulted", xe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Xd = /* @__PURE__ */ C("$ZodNonOptional", (t, e) => {
  Ee.init(t, e), xe(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => ai(r, t)) : ai(o, t);
  };
});
function ai(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function ci(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => nn(o, s, It()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Yd = /* @__PURE__ */ C("$ZodCatch", (t, e) => {
  Ee.init(t, e), xe(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), xe(t, "optout", (n) => n.def.innerType._zod.optout), xe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => ci(n, r, e, s)) : ci(n, o, e, s);
  };
}), Jd = /* @__PURE__ */ C("$ZodPipe", (t, e) => {
  Ee.init(t, e), xe(t, "values", (n) => n.def.in._zod.values), xe(t, "optin", (n) => n.def.in._zod.optin), xe(t, "optout", (n) => n.def.out._zod.optout), xe(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const r = e.out._zod.run(n, s);
      return r instanceof Promise ? r.then((i) => fs(i, e.in, s)) : fs(r, e.in, s);
    }
    const o = e.in._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => fs(r, e.out, s)) : fs(o, e.out, s);
  };
});
function fs(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const Kd = /* @__PURE__ */ C("$ZodReadonly", (t, e) => {
  Ee.init(t, e), xe(t, "propValues", (n) => n.def.innerType._zod.propValues), xe(t, "values", (n) => n.def.innerType._zod.values), xe(t, "optin", (n) => n.def.innerType?._zod?.optin), xe(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(li) : li(o);
  };
});
function li(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const qd = /* @__PURE__ */ C("$ZodCustom", (t, e) => {
  ht.init(t, e), Ee.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => hi(r, n, s, t));
    hi(o, n, s, t);
  };
});
function hi(t, e, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), e.issues.push(os(o));
  }
}
class Qd extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Yo = "~memo", ui = [];
function xc(t) {
  return t !== null && typeof t == "object";
}
function zo(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const kc = /* @__PURE__ */ new WeakMap(), Yn = 0, Ts = 1, Qn = 2;
function As(t, e, n) {
  const s = kc.get(t);
  if (s !== void 0)
    return s ? Qn : Yn;
  if (e.has(t))
    return Qn;
  e.add(t);
  let o = Yn;
  const r = (h) => {
    if (o !== Qn && h?._zod) {
      const u = As(h, e);
      u > o && (o = u);
    }
  }, i = (h, u) => {
    let d = Yn;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Ts : p.value?._zod ? As(p.value, e) : Yn;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const h = Ya(c);
      a(h ? i(h) : Ts), r(c.catchall);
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
      a(h ? As(h, e) : Ts);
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
  return e.delete(t), ef(t, o);
}
function ef(t, e) {
  return e !== Ts && kc.set(t, e === Qn), e;
}
function tf(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let ps;
const ms = [], nf = {
  alloc(t, e, n) {
    const s = ps;
    if (!s)
      return n;
    ps = void 0;
    const o = { value: n, issues: null };
    return s.set(e.value, o), ms.push(o), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (o, r) => {
        if (r.direction !== "backward" && of(r, o.value))
          throw new Qd();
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
          const g = As(t, /* @__PURE__ */ new Set());
          if (g === Yn)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          g === Qn || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!xc(h))
          return i(c, l);
        let u = l[Yo];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Yo] = u);
        let d;
        o === l ? d = r : (d = tf(u, t), o = l, r = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...zo(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        ps = d;
        const p = ms.length, m = i(c, l);
        ps = void 0;
        const b = ms.length > p ? ms.pop() : void 0;
        return m instanceof Promise ? m.then((g) => (b && (b.issues = g.issues.length ? zo(g.issues) : ui), g)) : (b && (b.issues = m.issues.length ? zo(m.issues) : ui), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function sf() {
  return nf;
}
function of(t, e) {
  const n = t[Yo]?.backEdges;
  return n !== void 0 && xc(e) && n.has(e);
}
const rf = () => {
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
        const i = o(r.expected), a = zh(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${ec(r.values[0])}` : `Invalid option: expected one of ${Xr(r.values, "|")}`;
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
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${Xr(r.keys, ", ")}`;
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
function af() {
  return {
    localeError: rf()
  };
}
var di;
class cf {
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
function lf() {
  return new cf();
}
(di = globalThis).__zod_globalRegistry ?? (di.__zod_globalRegistry = lf());
const Jn = globalThis.__zod_globalRegistry;
function $c(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function hf(t, e) {
  return new t($c({ type: "string", ...se(e) }));
}
// @__NO_SIDE_EFFECTS__
function uf(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function df(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ff(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function pf(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function mf(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gf(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bf(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yf(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function vf(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wf(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xf(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function kf(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $f(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mf(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sf(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _f(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ef(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zf(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Of(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Tf(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Af(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Rf(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Pf(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function If(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Cf(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function jf(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lf(t, e) {
  return new t($c({ type: "number", checks: [], ...se(e) }));
}
// @__NO_SIDE_EFFECTS__
function Nf(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zf(t, e) {
  return new t({
    type: "boolean",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Df(t, e) {
  return new t({
    type: "null",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ff(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Wf(t, e) {
  return new t({
    type: "never",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fi(t, e) {
  return new cc({
    check: "less_than",
    ...se(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Oo(t, e) {
  return new cc({
    check: "less_than",
    ...se(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function pi(t, e) {
  return new lc({
    check: "greater_than",
    ...se(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function To(t, e) {
  return new lc({
    check: "greater_than",
    ...se(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function mi(t, e) {
  return new Iu({
    check: "multiple_of",
    ...se(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function Mc(t, e) {
  return new ju({
    check: "max_length",
    ...se(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Us(t, e) {
  return new Lu({
    check: "min_length",
    ...se(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Sc(t, e) {
  return new Nu({
    check: "length_equals",
    ...se(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Gf(t, e) {
  return new Zu({
    check: "string_format",
    format: "regex",
    ...se(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Hf(t) {
  return new Du({
    check: "string_format",
    format: "lowercase",
    ...se(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Uf(t) {
  return new Fu({
    check: "string_format",
    format: "uppercase",
    ...se(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Bf(t, e) {
  return new Wu({
    check: "string_format",
    format: "includes",
    ...se(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function Vf(t, e) {
  return new Gu({
    check: "string_format",
    format: "starts_with",
    ...se(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Xf(t, e) {
  return new Hu({
    check: "string_format",
    format: "ends_with",
    ...se(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Nn(t) {
  return new Uu({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function Yf(t) {
  return /* @__PURE__ */ Nn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Jf() {
  return /* @__PURE__ */ Nn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Kf() {
  return /* @__PURE__ */ Nn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function qf() {
  return /* @__PURE__ */ Nn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Qf() {
  return /* @__PURE__ */ Nn((t) => mh(t));
}
// @__NO_SIDE_EFFECTS__
function ep(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...se(n)
  });
}
// @__NO_SIDE_EFFECTS__
function tp(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...se(n)
  });
}
// @__NO_SIDE_EFFECTS__
function np(t, e) {
  const n = /* @__PURE__ */ sp((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(os(o, s.value, n._zod.def));
    else {
      const r = o;
      r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = n), r.continue ?? (r.continue = !n._zod.def.abort), s.issues.push(os(r));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function sp(t, e) {
  const n = new ht({
    check: "custom",
    ...se(e)
  });
  return n._zod.check = t, n;
}
function es(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && an(t, s, n[s]);
  return t;
}
function _c(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? Jn,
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
function on(t, e, n, s, o) {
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
  return c && es(i.schema, c), e.io === "input" && ot(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function gi(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Ec(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${gi(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const h = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: h, ref: l + gi(h) };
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
function zc(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    zc(s);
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
const Oc = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), bi = ["oneOf", "anyOf"];
function yi(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function Jo(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!Oc.has(i))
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
        const h = l.properties?.[i] ?? yi(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : Jo(a) ?? { allOf: a };
      an(n, i, c);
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
      const a = yi(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function op(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of Oc)
    if (o in t)
      return;
  const n = e.filter((o) => bi.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = Jo(e);
  else {
    const o = n[0], r = bi.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => Jo([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, es(t, s));
}
function Tc(t, e) {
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
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : es(l, p), es(l, h), a._zod.parent === u)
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
        zc(a[1].def ?? a[1].schema);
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
          op(l);
    }
  }
  const o = {};
  if (t.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = t.external.uri(a);
  }
  es(o, n.defId ? n.schema : n.def ?? n.schema);
  const r = t.metadataRegistry.get(e)?.id;
  r !== void 0 && o.id === r && delete o.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, an(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Bs(e, "input", t.processors),
          output: Bs(e, "output", t.processors)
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
const rp = (t, e = {}) => (n) => {
  const s = _c({ ...n, processors: e });
  return De(t, s), Ec(s, t), Tc(s, t);
}, Bs = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = _c({ ...o ?? {}, target: r, io: e, processors: n });
  return De(t, i), Ec(i, t), Tc(i, t);
}, In = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, Cn = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, vi = (t, e) => {
  In(t, "minimum", e), Cn(t, "maximum", e);
}, Ac = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Rc = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Pc = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Ic = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, wi = (t, e) => In(t, "minimum", e.minimum), xi = (t, e) => Cn(t, "maximum", e.maximum), ki = (t) => (e, n) => {
  Ic(e, n.format);
  const [s, o] = t[n.format];
  In(e, "minimum", s), Cn(e, "maximum", o);
}, ip = {
  greater_than: (t, e) => In(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => Cn(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => Ac(t, e.value),
  number_format: ki(tc),
  bigint_format: ki(vh),
  min_length: wi,
  max_length: xi,
  length_equals: (t, e) => vi(t, e.length),
  min_size: wi,
  max_size: xi,
  size_equals: (t, e) => vi(t, e.size),
  string_format: (t, e) => {
    Ic(t, e.format), e.pattern && Rc(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Pc(t, e.mime)
};
function $t(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    ip[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && In(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && In(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Cn(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Cn(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && Ac(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && Pc(e, o.mime);
  for (const r of o.patterns ?? [])
    Rc(e, r);
  return e;
}
const ap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, cp = /* @__PURE__ */ new Map([
  [gc, wu],
  [Tr, xu]
]), Cc = (t) => cp.get(t) ?? t, lp = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: h } = $t(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = ap[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(Cc);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, hp = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = $t(t);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const g of a)
      Number.isFinite(g) && g !== 0 ? p.add(Math.abs(g)) : on(t, e, o, s, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
    const [m, ...b] = p;
    m !== void 0 && (o.multipleOf = m), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((g) => ({ multipleOf: g }))]);
  }
}, up = (t, e, n, s) => {
  n.type = "boolean";
}, dp = (t, e, n, s) => {
  e.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, fp = (t, e, n, s) => {
  n.not = {};
}, pp = (t, e, n, s) => {
}, mp = (t, e, n, s) => {
  const o = t._zod.def, r = Ho(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, gp = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (on(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (on(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, bp = (t, e, n, s) => {
  on(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, yp = (t, e, n, s) => {
  on(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, vp = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = $t(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = De(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function Vs(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Vs(e.out) : e.type === "catch" ? Vs(e.innerType) : t._zod.optin;
}
const wp = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && on(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    an(o.properties, l, De(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const h = r.shape[l];
    (e.io === "input" ? Vs(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = De(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, xp = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => De(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, kp = (t, e, n, s) => {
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
function Ko(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = Ko(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const b = m.map((g) => Ko(t, g, n));
    b.some((g, x) => g !== m[x]) && (e = { ...e, [p]: b });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? Er : Ou).source)), f;
}
const qo = /* @__PURE__ */ new WeakMap();
function $p(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of qo.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = Ko(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const Mp = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = $t(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = De(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      an(o.patternProperties, Cc(u).source, h);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = De(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = qo.get(e);
      h || (h = [], qo.set(e, h), e.deferred.push(() => $p(e))), h.push(t);
    }
    o.additionalProperties = De(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && Vs(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, Sp = (t, e, n, s) => {
  const o = t._zod.def, r = De(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, _p = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Ar = /* @__PURE__ */ Symbol();
function jc(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (on(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Ar) : JSON.parse(i);
}
const Ep = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = jc(o.defaultValue, t, e, n, s);
  i !== Ar && (n.default = i);
}, zp = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = jc(o.defaultValue, t, e, n, s);
  i !== Ar && (n._prefault = i);
}, Op = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    on(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, Tp = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  De(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, Ap = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, Lc = (t, e, n, s) => {
  const o = t._zod.def;
  De(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, $i = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function gs(t, e, n) {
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
const Rp = (t, e) => {
  Fh.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  $i.has(n) || ($i.add(n), gs(n, "format", (s) => (o) => Hh(s, o)), gs(n, "flatten", (s) => (o) => Gh(s, o)), gs(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, Uo, 2);
  }), gs(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, Uo, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, wt = /* @__PURE__ */ C("ZodError", Rp, void 0, {
  Parent: Error
}), Pp = /* @__PURE__ */ $r(wt), Ip = /* @__PURE__ */ Mr(wt), Cp = /* @__PURE__ */ Sr(wt), jp = /* @__PURE__ */ _r(wt), Lp = /* @__PURE__ */ Jh(wt), Np = /* @__PURE__ */ Kh(wt), Zp = /* @__PURE__ */ qh(wt), Dp = /* @__PURE__ */ Qh(wt), Fp = /* @__PURE__ */ eu(wt), Wp = /* @__PURE__ */ tu(wt), Gp = /* @__PURE__ */ nu(wt), Hp = /* @__PURE__ */ su(wt);
function Up() {
  Mt.localeError || It(af());
}
function po() {
  Mt.memoizer || It({ memoizer: sf() });
}
const Oe = /* @__PURE__ */ C("ZodType", (t, e) => (Up(), Ee.init(t, e), t.def = e, t.type = e.type, t), {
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
    return cn(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(Fm(t, e));
  },
  superRefine(t, e) {
    return this.check(Wm(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ Nn(t));
  },
  optional() {
    return Ei(this);
  },
  exactOptional() {
    return zm(this);
  },
  nullable() {
    return zi(this);
  },
  nullish() {
    return Ei(zi(this));
  },
  nonoptional(t) {
    return Im(this, t);
  },
  array() {
    return Me(this);
  },
  or(t) {
    return mo([this, t]);
  },
  and(t) {
    return Mm(this, t);
  },
  transform(t) {
    return Oi(this, Em(t));
  },
  default(t) {
    return Am(this, t);
  },
  prefault(t) {
    return Pm(this, t);
  },
  catch(t) {
    return jm(this, t);
  },
  pipe(t) {
    return Oi(this, t);
  },
  readonly() {
    return Zm(this);
  },
  describe(t) {
    const e = this.clone();
    return Jn.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return Jn.get(this);
    const e = this.clone();
    return Jn.add(e, t[0]), e;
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
    return sc(this, "~standard", {
      ...uc(this),
      jsonSchema: {
        input: Bs(this, "input"),
        output: Bs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    sn(this, "~standard", t);
  },
  parse: function t(e, n) {
    return Pp(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await Ip(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Cp(this, t, e);
  },
  async safeParseAsync(t, e) {
    return jp(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    sn(this, "spa", t);
  },
  validate(t, e) {
    return Vh(this, t, e);
  },
  validateAsync(t, e) {
    return Yh(this, t, e);
  },
  encode: function t(e, n) {
    return Lp(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return Np(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await Zp(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Dp(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Fp(this, t, e);
  },
  safeDecode(t, e) {
    return Wp(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Gp(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return Hp(this, t, e);
  },
  toJSONSchema(t) {
    return rp(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Jn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Nc = /* @__PURE__ */ C(
  "_ZodString",
  (t, e) => {
    Or.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => lp(t, n, s);
  },
  /* @__PURE__ */ oc({
    format: (t) => $t(t).format ?? null,
    minLength: (t) => $t(t).minimum ?? null,
    maxLength: (t) => $t(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Gf(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Bf(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ Vf(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Xf(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Us(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ Mc(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Sc(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Us(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Hf(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ Uf(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Jf());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ Yf(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Kf());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ qf());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Qf());
    }
  })
), Bp = /* @__PURE__ */ C("ZodString", (t, e) => {
  Or.init(t, e), Nc.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ uf(Kp, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ bf(Qp, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ Rf(pm, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ yf(em, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ df(qp, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ ff(bs, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ pf(bs, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ mf(bs, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ gf(bs, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ vf(tm, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ wf(nm, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ xf(sm, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ kf(om, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ Of(um, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ Tf(dm, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ $f(rm, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ Mf(im, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ Sf(am, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ _f(cm, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ Ef(lm, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ zf(hm, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Af(fm, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ Pf(Vp, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ If(Xp, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Cf(Yp, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ jf(Jp, t));
  }
});
function Ge(t) {
  return /* @__PURE__ */ hf(Bp, t);
}
const Ae = /* @__PURE__ */ C("ZodStringFormat", (t, e) => {
  ze.init(t, e), Nc.init(t, e);
}), Vp = /* @__PURE__ */ C("ZodISODateTime", (t, e) => {
  ud.init(t, e), Ae.init(t, e);
}), Xp = /* @__PURE__ */ C("ZodISODate", (t, e) => {
  dd.init(t, e), Ae.init(t, e);
}), Yp = /* @__PURE__ */ C("ZodISOTime", (t, e) => {
  fd.init(t, e), Ae.init(t, e);
}), Jp = /* @__PURE__ */ C("ZodISODuration", (t, e) => {
  pd.init(t, e), Ae.init(t, e);
}), Kp = /* @__PURE__ */ C("ZodEmail", (t, e) => {
  Ku.init(t, e), Ae.init(t, e);
}), qp = /* @__PURE__ */ C("ZodGUID", (t, e) => {
  Yu.init(t, e), Ae.init(t, e);
}), bs = /* @__PURE__ */ C("ZodUUID", (t, e) => {
  Ju.init(t, e), Ae.init(t, e);
}), Qp = /* @__PURE__ */ C("ZodURL", (t, e) => {
  sd.init(t, e), Ae.init(t, e);
}), em = /* @__PURE__ */ C("ZodEmoji", (t, e) => {
  od.init(t, e), Ae.init(t, e);
}), tm = /* @__PURE__ */ C("ZodNanoID", (t, e) => {
  rd.init(t, e), Ae.init(t, e);
}), nm = /* @__PURE__ */ C("ZodCUID", (t, e) => {
  id.init(t, e), Ae.init(t, e);
}), sm = /* @__PURE__ */ C("ZodCUID2", (t, e) => {
  ad.init(t, e), Ae.init(t, e);
}), om = /* @__PURE__ */ C("ZodULID", (t, e) => {
  cd.init(t, e), Ae.init(t, e);
}), rm = /* @__PURE__ */ C("ZodXID", (t, e) => {
  ld.init(t, e), Ae.init(t, e);
}), im = /* @__PURE__ */ C("ZodKSUID", (t, e) => {
  hd.init(t, e), Ae.init(t, e);
}), am = /* @__PURE__ */ C("ZodIPv4", (t, e) => {
  md.init(t, e), Ae.init(t, e);
}), cm = /* @__PURE__ */ C("ZodIPv6", (t, e) => {
  bd.init(t, e), Ae.init(t, e);
}), lm = /* @__PURE__ */ C("ZodCIDRv4", (t, e) => {
  yd.init(t, e), Ae.init(t, e);
}), hm = /* @__PURE__ */ C("ZodCIDRv6", (t, e) => {
  wd.init(t, e), Ae.init(t, e);
}), um = /* @__PURE__ */ C("ZodBase64", (t, e) => {
  xd.init(t, e), Ae.init(t, e);
}), dm = /* @__PURE__ */ C("ZodBase64URL", (t, e) => {
  $d.init(t, e), Ae.init(t, e);
}), fm = /* @__PURE__ */ C("ZodE164", (t, e) => {
  Md.init(t, e), Ae.init(t, e);
}), pm = /* @__PURE__ */ C("ZodJWT", (t, e) => {
  _d.init(t, e), Ae.init(t, e);
}), Zc = /* @__PURE__ */ C(
  "ZodNumber",
  (t, e) => {
    bc.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => hp(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ oc({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = $t(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = $t(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = $t(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => $t(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ pi(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ To(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ To(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ fi(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Oo(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Oo(t, e));
    },
    int(t) {
      return this.check(Mi(t));
    },
    safe(t) {
      return this.check(Mi(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ pi(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ To(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ fi(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Oo(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ mi(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ mi(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Rr(t) {
  return /* @__PURE__ */ Lf(Zc, t);
}
const mm = /* @__PURE__ */ C("ZodNumberFormat", (t, e) => {
  Ed.init(t, e), Zc.init(t, e);
});
function Mi(t) {
  return /* @__PURE__ */ Nf(mm, t);
}
const gm = /* @__PURE__ */ C("ZodBoolean", (t, e) => {
  zd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => up(t, n, s);
});
function wn(t) {
  return /* @__PURE__ */ Zf(gm, t);
}
const bm = /* @__PURE__ */ C("ZodNull", (t, e) => {
  Od.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => dp(t, n, s);
});
function ym(t) {
  return /* @__PURE__ */ Df(bm, t);
}
const vm = /* @__PURE__ */ C("ZodUnknown", (t, e) => {
  Td.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => pp();
});
function rs() {
  return /* @__PURE__ */ Ff(vm);
}
const wm = /* @__PURE__ */ C("ZodNever", (t, e) => {
  Ad.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => fp(t, n, s);
});
function Dc(t) {
  return /* @__PURE__ */ Wf(wm, t);
}
const xm = /* @__PURE__ */ C("ZodArray", (t, e) => {
  po(), Id.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => vp(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Us(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Us(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ Mc(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Sc(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function Me(t, e) {
  return /* @__PURE__ */ ep(xm, t, e);
}
const Fc = /* @__PURE__ */ C("ZodObject", (t, e) => {
  po(), Ld.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => wp(t, n, s, o), Ph(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return xt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(dt(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(dt(this._zod.def, { catchall: rs() }));
  },
  loose() {
    return this.clone(dt(this._zod.def, { catchall: rs() }));
  },
  strict() {
    return this.clone(dt(this._zod.def, { catchall: Dc() }));
  },
  strip() {
    return this.clone(dt(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return kh(this, t);
  },
  safeExtend(t) {
    return $h(this, t);
  },
  merge(t) {
    return Mh(this, t);
  },
  pick(t) {
    return wh(this, t);
  },
  omit(t) {
    return xh(this, t);
  },
  partial(...t) {
    return Yr(Wc, this, t[0]);
  },
  exactPartial(...t) {
    return Yr(Gc, this, t[0], "exactPartial");
  },
  required(...t) {
    return Sh(Hc, this, t[0]);
  }
});
function je(t, e) {
  return new Fc({
    type: "object",
    shape: t,
    catchall: Dc(),
    ...se(e)
  });
}
function Si(t, e) {
  return new Fc({
    type: "object",
    shape: t,
    catchall: rs(),
    ...se(e)
  });
}
const km = /* @__PURE__ */ C("ZodUnion", (t, e) => {
  Nd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => xp(t, n, s, o), t.options = e.options;
});
function mo(t, e) {
  return new km({
    type: "union",
    options: t,
    ...se(e)
  });
}
const $m = /* @__PURE__ */ C("ZodIntersection", (t, e) => {
  Zd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => kp(t, n, s, o);
});
function Mm(t, e) {
  return new $m({
    type: "intersection",
    left: t,
    right: e
  });
}
const _i = /* @__PURE__ */ C("ZodRecord", (t, e) => {
  po(), Dd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Mp(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function Xs(t, e, n) {
  return !e || !e._zod ? new _i({
    type: "record",
    keyType: Ge(),
    valueType: t,
    ...se(e)
  }) : new _i({
    type: "record",
    keyType: t,
    valueType: e,
    ...se(n)
  });
}
const Qo = /* @__PURE__ */ C("ZodEnum", (t, e) => {
  Fd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (s, o, r) => mp(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Qo({
      ...e,
      checks: [],
      ...se(o),
      entries: r
    });
  }, t.exclude = (s, o) => {
    const r = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete r[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Qo({
      ...e,
      checks: [],
      ...se(o),
      entries: r
    });
  };
});
function xt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new Qo({
    type: "enum",
    entries: n,
    ...se(e)
  });
}
const Sm = /* @__PURE__ */ C("ZodLiteral", (t, e) => {
  Wd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => gp(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function jn(t, e) {
  return new Sm({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...se(e)
  });
}
const _m = /* @__PURE__ */ C("ZodTransform", (t, e) => {
  po(), Gd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => yp(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new rc(t.constructor.name);
    n.addIssue = (r) => {
      if (typeof r == "string")
        n.issues.push(os(r, n.value, e));
      else {
        const i = r;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(os(i));
      }
    };
    const o = e.transform(n.value, n);
    return o instanceof Promise ? o.then((r) => (n.value = r, n)) : (n.value = o, n);
  };
});
function Em(t) {
  return new _m({
    type: "transform",
    transform: t
  });
}
const Wc = /* @__PURE__ */ C("ZodOptional", (t, e) => {
  wc.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Lc(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Ei(t) {
  return new Wc({
    type: "optional",
    innerType: t
  });
}
const Gc = /* @__PURE__ */ C("ZodExactOptional", (t, e) => {
  Hd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Lc(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function zm(t) {
  return new Gc({
    type: "optional",
    innerType: t
  });
}
const Om = /* @__PURE__ */ C("ZodNullable", (t, e) => {
  Ud.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Sp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function zi(t) {
  return new Om({
    type: "nullable",
    innerType: t
  });
}
const Tm = /* @__PURE__ */ C("ZodDefault", (t, e) => {
  Bd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ep(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function Am(t, e) {
  return new Tm({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Qa(e);
    }
  });
}
const Rm = /* @__PURE__ */ C("ZodPrefault", (t, e) => {
  Vd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => zp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Pm(t, e) {
  return new Rm({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Qa(e);
    }
  });
}
const Hc = /* @__PURE__ */ C("ZodNonOptional", (t, e) => {
  Xd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => _p(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Im(t, e) {
  return new Hc({
    type: "nonoptional",
    innerType: t,
    ...se(e)
  });
}
const Cm = /* @__PURE__ */ C("ZodCatch", (t, e) => {
  Yd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Op(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function jm(t, e) {
  return new Cm({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Ch(e)
  });
}
const Lm = /* @__PURE__ */ C("ZodPipe", (t, e) => {
  Jd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Tp(t, n, s, o), t.in = e.in, t.out = e.out;
});
function Oi(t, e) {
  return new Lm({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Nm = /* @__PURE__ */ C("ZodReadonly", (t, e) => {
  Kd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ap(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Zm(t) {
  return new Nm({
    type: "readonly",
    innerType: t
  });
}
const Dm = /* @__PURE__ */ C("ZodCustom", (t, e) => {
  qd.init(t, e), Oe.init(t, e), t._zod.processJSONSchema = (n, s, o) => bp(t, n, s, o);
});
function Fm(t, e = {}) {
  return /* @__PURE__ */ tp(Dm, t, e);
}
function Wm(t, e) {
  return /* @__PURE__ */ np(t, e);
}
const Gm = /^[a-z][a-z0-9-]*$/, ln = ["idle", "active", "busy", "ok", "error", "off"], Pr = ["idle", "active", "error", "off"], Dt = ["added", "changed", "removed"], Hm = ["added", "changed", "removed", "none"], nt = Ge().regex(Gm).describe("Lowercase letters, digits and hyphens, starting with a letter"), ct = Ge().min(1).describe("Id of an object in this scene"), pt = (t) => Ge().min(1).max(t), Uc = je({
  file: Ge().min(1).describe("Path relative to the repository root"),
  line: Rr().int().min(1).optional(),
  symbol: Ge().min(1).optional()
}), Bc = Xs(Ge().min(X.dataKey.min).max(X.dataKey.max), mo([Ge().max(X.valueText.hard), Rr(), wn()])).meta({ maxProperties: X.dataEntries.hard }), Um = xt(Dt), St = {
  note: pt(X.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: Me(Uc).max(X.refEntries.hard).optional(),
  data: Bc.optional(),
  change: Um.optional().describe("What the work did to this object")
}, _t = pt(X.label.hard), go = pt(X.sublabel.hard), Bm = je({
  status: xt(ln).nullable().optional(),
  badge: pt(X.badge.hard).nullable().optional(),
  label: _t.nullable().optional(),
  sublabel: go.nullable().optional()
}), Vm = je({
  at: ct,
  text: pt(X.calloutText.hard)
}), Xm = {
  say: pt(X.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: pt(X.part.hard).optional().describe("Starts a chapter with this title"),
  title: pt(X.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: Me(ct).optional(),
  hide: Me(ct).optional(),
  set: Xs(ct, Bm).optional(),
  mark: Xs(ct, xt(Hm)).optional(),
  camera: mo([jn("all"), Me(ct).min(1)]).optional(),
  focus: Me(ct).min(1).optional(),
  pulse: Me(ct).optional(),
  callout: Me(Vm).max(X.calloutsPerStep.hard).optional()
}, Ir = pt(X.sceneTitle.hard), Vc = pt(X.summary.hard);
function bo(t, e, n) {
  const s = je({ ...Xm, ...n });
  return je({
    version: jn(1).optional(),
    id: nt.optional(),
    template: jn(t),
    title: Ir,
    summary: Vc.optional(),
    ...e,
    steps: Me(s).min(X.stepsHard.min).max(X.stepsHard.max)
  });
}
const Ti = je({
  version: jn(1),
  title: Ir,
  scenes: Me(rs()).min(X.scenesHard.min).max(X.scenesHard.max)
}), Ai = Si({
  version: jn(1).optional(),
  id: nt.optional(),
  template: Ge(),
  title: Ir,
  summary: Vc.optional(),
  steps: Me(
    Si({
      say: pt(X.say.hard).optional(),
      part: pt(X.part.hard).optional(),
      title: pt(X.stepTitle.hard).optional()
    })
  ).min(X.stepsHard.min).max(X.stepsHard.max)
});
function bn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function Ys(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function A(t) {
  return JSON.stringify(t);
}
function be(t) {
  return t.map(A).join(", ");
}
function Ym(t, e) {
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
function Jm(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = Ym(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function et(t, e) {
  const n = Jm(t, e);
  return n === void 0 ? void 0 : `Did you mean ${A(n)}?`;
}
function Ao(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${A(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function Km(t) {
  if (!Number.isFinite(t)) return String(t);
  const e = String(t), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(e);
  if (!n) return e;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, r = Number(n[4]) - (n[3]?.length ?? 0);
  if (r >= 0) return `${s}${o}${"0".repeat(r)}`;
  const i = o.length + r;
  return i > 0 ? `${s}${o.slice(0, i)}.${o.slice(i)}` : `${s}0.${"0".repeat(-i)}${o}`;
}
function is(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function Kn(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = is(e);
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
function Ri(t, e) {
  const n = is(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = Kn(s), r = is(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function qm(t, e, n) {
  let s = Kn(t), o = n;
  for (const r of e) {
    s = Kn(Ri(s, o));
    const i = is(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof r == "string")
      s = i.shape[r];
    else if (i.type === "array" && typeof r == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    o = Xc(o, [r]), s = Kn(s);
  }
  return Kn(Ri(s, o));
}
function Qm(t, e, n) {
  const s = is(qm(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Xc(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function er(t) {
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
function eg(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Pi(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(er(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function tg(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${A(e === "" ? "node-1" : e)}.`;
}
const ng = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function yo(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    sg(r, i, e, n, s);
  }
}
function sg(t, e, n, s, o) {
  const r = Xc(s, e), i = eg(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = Qm(n, e, s);
      for (const c of t.keys) {
        const h = et(c, a) ?? (a.length > 0 ? `Allowed fields here: ${be(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${A(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${A(i)}.`, `Add ${A(i)} as ${er(t.expected)}.`) : o.error(e, `Expected ${er(t.expected)}, got ${Ao(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(e, `Missing required field ${A(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? et(r, t.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${Ys(Ao(r))} is not allowed for ${A(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${A(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${A(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, ng[i]) : o.error(e, `${A(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof r == "string" ? r.length : 0;
        o.error(e, `${A(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(r) ? r.length : 0;
        o.error(e, `${A(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(e, `${A(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof r == "string" ? o.error(e, `${A(r)} is not a valid id.`, tg(r)) : o.error(e, `${A(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        yo(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${A(i)}.`, `Use ${Pi(t.errors)}.`) : o.error(e, `${Ys(Ao(r))} is not allowed for ${A(i)}.`, `Use ${Pi(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? o.error(e, `The key ${A(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(e, a === "" ? "An empty key names no object." : `The key ${A(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(e, t.message);
  }
}
function og(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Ii(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function ys(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Yc(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = t, r = o.template;
  if (r === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${be(ys(s))}.`);
    return;
  }
  if (typeof r != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${be(ys(s))}.`);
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
      `The template ${A(r)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${be([...s.drawn.keys()])}.`
    );
    const c = Ai.safeParse(t);
    if (!c.success) {
      yo(c.error.issues, Ai, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = et(r, ys(s));
  e.error(["template"], `Unknown template ${A(r)}.`, `${a ? `${a} ` : ""}Templates: ${be(ys(s))}.`);
}
function rg(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function ig(t, e, n) {
  const s = Ti.safeParse(t);
  if (!s.success && (yo(s.error.issues, Ti, t, e), !Array.isArray(t.scenes)))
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
        d !== void 0 ? l.error(["id"], `The scene id ${A(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : r.set(u, c);
      }
    }
    const h = Yc(a, l, !0, n);
    h && i.push(rg(h));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function ag(t, e) {
  const n = new br();
  let s;
  try {
    og(t) ? s = ig(t, n, e) : s = Yc(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class cg {
  constructor(e, n) {
    this.value = e, this.isDeck = Ii(e);
    const s = Ii(e) ? e.scenes : [e];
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
    return n && (o.retiming = n), Xa(this.seeds(e), o);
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
function lg(t, e) {
  const n = t.width > qe.width, s = t.height > qe.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(qe.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(qe.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(qe.text)} px in a picture of ${qe.picture}.`, a);
}
function vo(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        yo(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const o = t.normalise(s.data), r = n.sink.errors.length;
      if (t.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = t.size?.(o) ?? null;
      return i && lg(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Ze(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function mt(t, e, n) {
  if (Ze(t, [...e, "label"], n.label, X.label, "The label"), Ze(t, [...e, "sublabel"], n.sublabel, X.sublabel, "The sublabel"), Ze(t, [...e, "note"], n.note, X.note, "The note"), n.ref && n.ref.length > X.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(X.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > X.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(X.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > X.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(X.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > X.valueText.hard ? t.error([...e, "data", o], `The value of ${A(o)} is ${String(i.length)} characters long as text; the limit is ${String(X.valueText.hard)}.`, "Shorten the value.") : i.length > X.valueText.recommended && t.warn([...e, "data", o], `The value of ${A(o)} is ${String(i.length)} characters long; up to ${String(X.valueText.recommended)} reads best.`);
    }
  }
}
function hg(t, e, n) {
  Ze(t, [...e, "say"], n.say, X.say, '"say"'), Ze(t, [...e, "part"], n.part, X.part, '"part"'), Ze(t, [...e, "title"], n.title, X.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    Ze(t, [...e, "set", o, "badge"], r.badge, X.badge, "The badge"), Ze(t, [...e, "set", o, "label"], r.label, X.label, "The label"), Ze(t, [...e, "set", o, "sublabel"], r.sublabel, X.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > X.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(X.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => Ze(t, [...e, "callout", r, "text"], o.text, X.calloutText, "The callout text"));
}
function wo(t, e, n) {
  const s = n ? X.stepsInDeckRecommended : X.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function ug(t) {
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
function Kt(t, e, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function dg(t, e) {
  return `${t}->${e}`;
}
function fg(t, e, n, s = "edge", o = "edges") {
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
          `Several ${s}s go from ${A(c.from)} to ${A(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${A(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function pg(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function mg(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function gg(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function bg(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function Ci(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function yg(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || Ci(c, e).some((l) => o.has(l))) && r.add(c);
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
      for (const l of Ci(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const vg = ["status", "badge", "label", "sublabel"];
class ji {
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
function Li(t, e, n, s = (o) => t.containers(o)) {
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
function wg(t, e, n) {
  const s = e.containers;
  if (!s) return new ji(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new ji(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function xg(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Ni(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function kg(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function $g(t, e, n) {
  const s = t, o = (d, f, p, m, b, g, x) => {
    const $ = n.gate ? (R) => n.gate(R, m) : null, y = wg(s, n, m), w = (R) => y.containers(R), M = Li(t, f, $, w), O = $ ? Li(t, f, null, w) : M, S = n.drawn, T = S ? new Set([...M].filter((R) => S(R, m, M))) : M, E = g?.focus ? [...g.focus] : null;
    return {
      index: d,
      objects: f,
      visible: M,
      placed: O,
      drawn: T,
      graph: y,
      set: p,
      camera: b,
      region: xg(b, m, n),
      focus: E,
      emphasis: yg(E, y, M),
      title: g?.title ?? null,
      pulse: [...new Set(g?.pulse ?? [])],
      callouts: (g?.callout ?? []).map((R) => ({ at: R.at, text: R.text })),
      lasting: m,
      moment: n.moment(g, { index: d, lasting: m, visible: M, drawn: T, objects: f, previous: x })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, pg(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Ni(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = r;
  const u = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    h = mg(h);
    for (const [m, b] of h) {
      const g = i.get(m);
      g && kg(b, g);
    }
    const p = c;
    c = n.lasting(p, d, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, b] of h) i.set(m, Ni(b));
    if (gg(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, b]) => [m, { ...b }]));
      for (const [m, b] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let x = a.get(m) ?? {};
        for (const $ of vg) {
          const y = b[$];
          y !== void 0 && (y === null ? x = Object.fromEntries(Object.entries(x).filter(([w]) => w !== $)) : x[$] = y);
        }
        Object.keys(x).length > 0 ? a.set(m, x) : a.delete(m);
      }
    }
    for (const [m, b] of h) {
      const g = a.get(m);
      g && (g.status !== void 0 && (b.status = g.status), g.badge !== void 0 && (b.badge = g.badge), g.label !== void 0 && (b.label = g.label), g.sublabel !== void 0 && (b.sublabel = g.sublabel));
    }
    bg(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function vs(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function Mg(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function Sg(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = vs(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = Mg(t, n, r);
      if (Math.abs(c) < 1e-6) break;
      r -= a / c;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(vs(t, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let c = 0; c < 40; c++) {
        const l = vs(t, n, r);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return vs(e, s, r);
  };
}
const Pt = Sg(0.42, 0, 0.58, 1);
function _g(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function Jc(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!_g(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return Jc(t, i, n + 1);
  return { kind: "own", id: e };
}
function Cr(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && Cr(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Jc(t, e, 0);
}
function Eg(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ro(t) {
  return [...new Set(t ?? [])];
}
function zg(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Og(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: _e.main }, c = { at: "t0", duration: _e.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = Cr(t, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: Eg(u ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, h) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, h) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), zg(s, o) && r.push({ id: "focus", kind: "focus", targets: Ro(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ro(e.pulse).forEach((l, h) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !sh(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? Ro(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function Rs(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function Tg(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: ye((e - t) / _e.reduced), still: !0 };
  const s = e - t, o = s % _e.loop / _e.loop, r = s < _e.loop ? ye(s / _e.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function Ag(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (u) => Qe(o.byId.get(u), i), c = mn(i, r), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), b = s.drawn.has(d);
    let g = b ? 1 : 0, x = null;
    if (m !== b) {
      x = b ? "appear" : "disappear";
      const O = Cr(t, d), S = O.kind === "template" ? t.carried(d, b) : a(`${b ? "appear" : "disappear"}:${O.id}`);
      g = b ? S : 1 - S;
    }
    const $ = (O, S) => {
      const T = o.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`), E = O === "mark" || n.set.get(d)?.[O] !== s.set.get(d)?.[O];
      if (T && (E || !S)) return Qe(T, i);
      if (!S) return 1;
      const R = t.carries?.(d, O);
      return R ? Qe(o.byId.get(R), i) : T ? Qe(T, i) : 1;
    }, y = [];
    n.pulse.includes(d) && c > 0 && y.push({ phase: 0.35, opacity: c, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const O = Tg(w.start, i, r);
      O && y.push(O);
    }
    const M = !m && b ? Rs(s, d) : He(Rs(n, d), Rs(s, d), l);
    h.set(d, {
      id: d,
      visible: g,
      entering: g > 0 && g < 1 ? x : null,
      dim: M,
      status: ut(f.status, p.status, $("status", f.status !== p.status)),
      badge: ut(f.badge, p.badge, $("badge", f.badge !== p.badge)),
      label: ut(f.label, p.label, $("label", f.label !== p.label)),
      sublabel: ut(f.sublabel, p.sublabel, $("sublabel", f.sublabel !== p.sublabel)),
      mark: ut(f.mark, p.mark, $("mark", f.mark !== p.mark)),
      pulses: y
    });
  }
  return h;
}
function Rg(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t.index.objects.values()) {
    const r = e.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: e.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Rs(e, o.id),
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
function Pg(t, e, n, s, o) {
  const r = (d) => Qe(n.byId.get(d), s), i = mn(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: Qe(p, s) });
  });
  const l = n.byId.get("camera"), h = Qe(l, s), u = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? h : 1 } : { from: t.region, to: e.region, p: l ? Pt(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function Ig(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function jr(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % _e.loop / _e.loop;
}
function Cg(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === ln.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const jg = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Lg {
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
      if (a && !n.visible.has(i)) return `its ${a.type} ${A(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${A(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${ug(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Ys(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = jg.exec(e);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const r = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), i = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? i[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (r.length === 0) return `No ${a(void 0)} joins ${A(s)} and ${A(o)}.`;
    const c = r.map((h) => {
      const u = this.index.ends(h);
      return `${A(h)} (from ${A(u?.[0] ?? "")} to ${A(u?.[1] ?? "")})`;
    }), l = a(r[0]);
    return `${r.length === 1 ? `The ${l}` : `The ${l}s`} between ${A(s)} and ${A(o)}: ${c.join(", ")}. Use ${r.length === 1 ? "its" : "one of their"} id${r.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, o) {
    const r = this.index.get(n);
    if (!r) {
      this.sink.error(e, `No object with id ${A(n)}.`, this.lineHint(n) ?? et(n, o ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${A(n)} from ${A(s)}.`);
      return;
    }
    return r;
  }
  visible(e, n, s, o) {
    const r = this.exists(e, n, o);
    if (r) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${A(n)} is not visible at this step, so ${o === "callout" ? "a callout" : A(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return r;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${A(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${A(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], o = this.states[e + 1];
    if (!s || !o) return;
    const r = ["steps", e];
    hg(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...r, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${A(l)} is ${bn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(u, `${A(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${A(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(u, `${A(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const h = [...r, "set", c], u = this.exists(h, c, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = Ys(bn(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${A(m)} to set.`, `${f} accepts: ${Cg(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${A(p)}.`, `${f} accepts the statuses ${be(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class hn {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = $g(e, n, s), this.kinds = yr(s.kinds ?? []);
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
    return [...Og(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return Ag({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return Pg(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? mn(n, s) : 0, i = this.state(e);
    return { objects: Rg({ index: this.index }, i, r), common: Ig(i, r) };
  }
  refs(e) {
    return new Lg(this.index, this.states, e, this.hooks);
  }
}
class xo {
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
const Ng = [
  { name: "node", line: !1, hideable: !0, patch: { status: ln, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Pr, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Zg = "";
function dn(t) {
  return t ?? Zg;
}
class Lr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Po(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new xo(Ng);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(dn(n), r);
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
    return this.levels.get(dn(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(Po(e, n)) ?? [], ...this.edgesByPair.get(Po(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Po(t, e) {
  return `${t}\0${e}`;
}
function Lt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function ts(t, e, n) {
  const s = Lt(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Dg(t, e, n) {
  const s = Lt(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : ts(t, e, n);
}
function Fg(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Wg(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((h) => n.has(h)), l = a.find((h) => t.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function Zi(t, e) {
  const n = Fg(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Kc(t) {
  return {
    initial: () => Zi(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Zi(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Wg(t, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${A(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${A(s)} with "open"`;
    },
    drawn: (e, n) => Dg(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${A(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: _e.packetPerEdge * Math.max(1, r.path.length - 1), withPrevious: r.withPrevious, arrives: r.path[r.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Ct(t) {
  return t === null ? "at the top level" : `inside ${A(t)}`;
}
function Gg(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function qc(t, e, n) {
  fg(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && qc(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function Hg(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${A(o.id)} is already used at ${tn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Gg(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > X.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(X.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > X.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Kt(n, [...o.path, "nodes"], o.level.nodes.length, X.nodesPerLevel, "nodes on one level"), Kt(n, [...o.path, "edges"], o.level.edges.length, X.edgesPerLevel, "edges on one level"), Kt(n, [...o.path, "groups"], o.level.groups.length, X.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (mt(n, l, a), a.group !== void 0) {
        const h = t.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${A(a.group)} ${Ct(o.owner)}.`, et(a.group, i) ?? (i.length > 0 ? `Groups here: ${be(i)}.` : `Add the group to "groups" ${Ct(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${A(a.group)} is ${Ct(h.level)}, but this node is ${Ct(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      mt(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = t.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${A(u)} is ${bn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${A(u)} is ${Ct(d.level)}, but this edge is ${Ct(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${A(u)}.`, et(u, r) ?? `Nodes ${Ct(o.owner)}: ${be(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => mt(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Kt(n, ["nodes"], s, X.nodesPerScene, "nodes in the scene, all levels together");
}
class Ug {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${A(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${be(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${A(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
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
        r.error(d, `No node with id ${A(h)}.`, et(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${A(h)} is ${bn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${A(h)} is ${Ct(f.level)}, but the packet starts ${Ct(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        r.error(d, `The path visits ${A(h)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      o.drawn.has(h) || (r.error(d, `${A(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), l = !1);
    }), !!l)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? r.error([...e, "path", h + 1], `The edge between ${A(u)} and ${A(d)} is not visible at this step.`, `Show ${A(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : r.error([...e, "path", h + 1], `No edge joins ${A(u)} and ${A(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Bg(t, e, n) {
  const s = n.sink;
  qc(t, [], s);
  const o = new Lr(e);
  Hg(o, e, s), Ze(s, ["title"], e.title, X.sceneTitle, "The title"), Ze(s, ["summary"], e.summary, X.summary, "The summary"), wo(s, e.steps.length, n.inDeck);
  const r = new hn(o.index, e.steps, Kc(o)), i = new Ug(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function Vg(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class cs {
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
function Xg(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push(Vg(s, r / e));
  }), n;
}
function gt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function Te(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function kn(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function ws(t, e, n) {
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
const Ht = [0, 1];
function Wn(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return Ht[0] = 0, Ht[1] = 1, !ws(-a, t - o.x, Ht) || !ws(a, r - t, Ht) || !ws(-c, e - o.y, Ht) || !ws(c, i - e, Ht) ? !1 : Ht[1] - Ht[0] > 0.02;
}
const ft = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function Di(t, e) {
  const n = Math.hypot(e.x - t.x, e.y - t.y);
  return n > 0 ? { x: (e.x - t.x) / n, y: (e.y - t.y) / n } : { x: 1, y: 0 };
}
function En(t, e) {
  const n = new cs([...t]), s = n.length;
  return e ? Di(n.at(Math.max(0, s - ft.probe) / Math.max(1, s)).point, n.at(1).point) : Di(n.at(0).point, n.at(Math.min(s, ft.probe) / Math.max(1, s)).point);
}
function Xt(t, e, n) {
  return Math.abs(t.x) * (e / 2) + Math.abs(t.y) * (n / 2);
}
function Yg(t, e, n, s, o) {
  const r = Math.hypot(n.x - t.x, n.y - t.y), i = Math.max(ft.bend * r, o), a = { x: t.x + e.x * i, y: t.y + e.y * i }, c = { x: n.x - s.x * i, y: n.y - s.y * i }, l = [];
  for (let h = 1; h < ft.curve; h++) {
    const u = h / ft.curve, d = 1 - u, f = d * d * d, p = 3 * d * d * u, m = 3 * d * u * u, b = u * u * u;
    l.push({ x: f * t.x + p * a.x + m * c.x + b * n.x, y: f * t.y + p * a.y + m * c.y + b * n.y });
  }
  return l;
}
function Fi(t, e) {
  return e >= 2 * t ? t : Math.max(0, e - t);
}
function tr(t, e) {
  const n = ye((e + t.ein - t.a) / (2 * t.ein)), s = ye((e + t.eout - t.b) / (2 * t.eout));
  return Math.max(0, n - s);
}
function Jg(t) {
  const e = ye(t);
  return e * e * (3 - 2 * e);
}
function Kg(t, e) {
  return t.peak > 0 ? Jg(tr(t, e) / t.peak) : 0;
}
function qg(t) {
  const { path: e, lines: n, width: s, height: o } = t;
  if (n.length === 0 || n.length !== e.length - 1) return null;
  const r = n[0], i = n[n.length - 1], a = r[0], c = En(r, !1), l = Xt(c, s, o), h = t.room(e[0] ?? "", a, { x: -c.x, y: -c.y }), u = i[i.length - 1], d = En(i, !0), f = Xt(d, s, o), p = t.room(e[e.length - 1] ?? "", u, d), m = Fi(l, h), b = Fi(f, p), g = Wi(t, m, b), x = Pt(ft.settle), $ = x * g.weighted / (1 - 2 * x), y = Math.max(0, Math.min($, h - l - m)), w = Math.max(0, Math.min($, p - f - b));
  return { ...y > 0 || w > 0 ? Wi(t, m + y, b + w) : g, fadeIn: l - m, fadeOut: f - b };
}
function Wi(t, e, n) {
  const { path: s, lines: o, width: r, height: i } = t, a = [];
  let c = 0;
  const l = (P) => {
    const W = a[a.length - 1];
    if (W) {
      const G = Math.hypot(P.x - W.x, P.y - W.y);
      if (G < 1e-6) return;
      c += G;
    }
    a.push(P);
  }, h = () => c, u = o[0], d = u[0], f = En(u, !1), p = Xt(f, r, i);
  l({ x: d.x - f.x * e, y: d.y - f.y * e });
  const m = [], b = [];
  o.forEach((P, W) => {
    const G = P[0], ue = P[P.length - 1];
    if (W > 0) {
      const oe = m[W - 1], te = En(P, !1), ie = ft.turn * Math.max(Xt(oe.d, r, i), Xt(te, r, i)), ce = oe.d.x * te.x + oe.d.y * te.y < -0.5;
      for (const de of Yg(oe.p, oe.d, G, te, ce ? ie : 0)) l(de);
    }
    l(G), b.push({ p: G, d: En(P, !1), at: h() });
    for (const oe of P) l(oe);
    m.push({ p: ue, d: En(P, !0), at: h() });
  });
  const g = m[m.length - 1], x = Xt(g.d, r, i);
  l({ x: g.p.x + g.d.x * n, y: g.p.y + g.d.y * n });
  const $ = new cs(a), y = 0, w = $.length, M = [], O = b[0];
  M.push({ node: s[0] ?? "", a: -1e9, b: O.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let P = 1; P < s.length - 1; P++) {
    const W = m[P - 1], G = b[P];
    M.push({ node: s[P] ?? "", a: W.at, b: G.at, ein: Xt(W.d, r, i), eout: Xt(G.d, r, i), peak: 1, first: !1, last: !1 });
  }
  M.push({ node: s[s.length - 1] ?? "", a: g.at, b: ft.far, ein: x, eout: x, peak: 1, first: !1, last: !0 });
  for (const P of M) {
    let W = 0;
    const G = Math.max(y, P.a - P.ein), ue = Math.min(w, P.b + P.eout);
    for (let oe = G; oe <= ue; oe += 1) W = Math.max(W, tr(P, oe));
    W = Math.max(W, tr(P, ue)), P.peak = W;
  }
  const S = [];
  for (const P of M) {
    if (P.first || P.last) continue;
    const W = P.a + P.ein, G = P.b - P.eout;
    G > W && S.push({ from: W, to: G });
  }
  const T = [];
  let E = y, R = 0;
  for (const P of S)
    P.from > E && (T.push({ from: E, to: P.from, weight: 1, at: R }), R += P.from - E), T.push({ from: P.from, to: P.to, weight: ft.inside, at: R }), R += (P.to - P.from) * ft.inside, E = P.to;
  return w > E && (T.push({ from: E, to: w, weight: 1, at: R }), R += w - E), { line: $, start: y, end: w, spans: M, stretches: T, weighted: R, fadeIn: 0, fadeOut: 0 };
}
function Qg(t, e) {
  const n = ye(e) * t.weighted;
  let s = t.stretches[0];
  for (const o of t.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : t.start;
}
function eb(t, e, n, s) {
  const o = Qg(t, e), r = /* @__PURE__ */ new Map();
  for (const c of t.spans) {
    let l = Kg(c, o);
    c.first && (l *= ye(n)), c.last && s < 1 && (l = ye(s)), l > (r.get(c.node) ?? 0) && r.set(c.node, l);
  }
  let i = 1;
  s < 1 ? i = 0 : (t.fadeIn > 0 && (i = Math.min(i, ye((o - t.start) / t.fadeIn))), t.fadeOut > 0 && (i = Math.min(i, ye((t.end - o) / t.fadeOut))));
  const a = t.line.length;
  return { point: t.line.at(a > 0 ? o / a : 0).point, opacity: i, lights: r };
}
function Gi(t, e, n) {
  return ts(t, e, n) ? Lt(n) : null;
}
function Qc(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (Lt(e) === null && Lt(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Gi(t, i.id, e), c = Gi(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), r.set(i.id, l);
  }
  return r;
}
function tb(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), h = l ? Qe(l, i) : 1, u = e.objectFrames(n, i, o, r, (y, w) => r === "reduced" ? h : ye(w ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const y of t.objects.values()) {
    if (!y.hasInside) continue;
    const w = a.lasting.openNodes.has(y.id), M = c.lasting.openNodes.has(y.id);
    let O = M ? 1 : 0;
    l && w !== M && (r === "reduced" ? O = M ? h : 1 - h : O = M ? Pt(ye(2 * h)) : 1 - Pt(ye(2 * h - 1))), d.set(y.id, O);
  }
  const f = l ? r === "reduced" ? 1 - h : 1 - ye(2 * h) : 0, p = l ? r === "reduced" ? h : ye(2 * h - 1) : 1, m = Qc(t, a.lasting, c.lasting, f, p), b = /* @__PURE__ */ new Map(), g = [], x = [];
  for (const y of c.moment.packets) {
    const w = o.byId.get(`packet:${String(y.index)}`);
    if (!w) continue;
    const M = t.get(y.path[0] ?? "")?.level ?? null, O = { key: `packet:${String(y.index)}`, level: M, hops: y.hops, label: y.label, tone: y.tone };
    if (r === "reduced") {
      if (i < w.start) continue;
      const T = ye((i - w.start) / _e.reduced);
      g.push({ ...O, fraction: 1, opacity: T, still: !0, lead: 1, tail: 1 });
      for (const E of y.hops) E.edge !== null && b.set(E.edge, Math.max(b.get(E.edge) ?? 0, T));
      continue;
    }
    const S = ch(o, w, i);
    S !== null && (S < w.duration ? g.push({ ...O, fraction: Pt(S / w.duration), opacity: 1, still: !1, lead: ye(S / ft.lead), tail: 1 }) : S < w.duration + ft.tail && x.push({ ...O, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (S - w.duration) / ft.tail }));
  }
  let $ = r === "full" && (g.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !$) {
    for (const [y, w] of c.objects)
      if (w.status === "busy" && c.drawn.has(y)) {
        $ = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: $,
    step: n,
    t: i,
    motion: r,
    objects: u,
    open: d,
    forms: m,
    highlight: b,
    packets: g,
    landings: x,
    busyPhase: jr(i, r)
  };
}
function Hi(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: Qc(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
const nr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', el = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', j = {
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
function nb(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? el : nr}`;
}
function tl(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const nl = "http://www.w3.org/2000/svg", Ui = /* @__PURE__ */ new WeakMap();
function k(t) {
  return (Math.round(t * 100) / 100).toString();
}
function F(t, e, n) {
  let s = Ui.get(t);
  s || (s = /* @__PURE__ */ new Map(), Ui.set(t, s));
  const o = n === null ? null : typeof n == "number" ? k(n) : n, r = s.get(e);
  if (o === null) {
    if (r === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  r !== o && (s.set(e, o), t.setAttribute(e, o));
}
function K(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  F(t, "opacity", n === 1 ? null : n), F(t, "visibility", n === 0 ? "hidden" : null);
}
function sb(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function z(t, e, n = {}, s) {
  const o = t.createElementNS(nl, e);
  for (const [r, i] of Object.entries(n)) F(o, r, i);
  return s && s.appendChild(o), o;
}
function rt(t, e, n = 1) {
  const s = `translate(${k(t)} ${k(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const ob = 0.35, Tn = { height: 19, pad: 16, overhang: 8 };
function yt(t, e) {
  return Math.ceil(e.width(t, j.badge)) + Tn.pad;
}
function tt(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function vt(t) {
  return 1 - (1 - ob) * t.dim;
}
function Ye(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${k(t + r)} ${k(e)}H${k(t + n - r)}A${k(r)} ${k(r)} 0 0 1 ${k(t + n)} ${k(e + r)}V${k(e + s - r)}A${k(r)} ${k(r)} 0 0 1 ${k(t + n - r)} ${k(e + s)}H${k(t + r)}A${k(r)} ${k(r)} 0 0 1 ${k(t)} ${k(e + s - r)}V${k(e + r)}A${k(r)} ${k(r)} 0 0 1 ${k(t + r)} ${k(e)}Z`;
}
function Ce(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Gn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Wt {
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
        K(s, 0);
        return;
      }
      const i = r.still ? Gn.still : Gn.start + Gn.grow * r.phase, a = n(i);
      F(s, "d", a.d), F(s, "transform", a.transform ?? null), K(s, (r.still ? Gn.alphaStill : Gn.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class bt {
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
    F(this.group, "transform", `${rt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${k(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && o.set(e.from, (o.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && o.set(e.to, (o.get(e.to) ?? 0) + e.p);
    for (const [r, i] of this.cache) o.has(r) || K(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (K(a.element, i), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        F(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), K(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Zn {
  constructor(e, n, s) {
    this.env = s, this.group = z(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = z(e, "g", {}, this.group), i = z(e, "rect", { class: "rv-badge-box", height: Tn.height, y: -19 / 2, rx: Tn.height / 2 }, r), a = z(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    F(this.group, "transform", rt(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        K(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = yt(o, this.env.measure));
      const c = n.align === "end" ? Tn.overhang - a.width : -8;
      F(a.box, "x", c), F(a.box, "width", a.width), F(a.text, "x", c + a.width / 2), K(a.root, r);
    });
  }
}
function Le(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), z(t, "path", o, e);
}
function sl(t, e) {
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
function ko(t, e) {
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
function rn(t, e) {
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
function rb(t) {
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
function ib(t) {
  const e = z(t, "g", { class: "rv-chevron" });
  return z(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Le(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const ab = new Set("iljtf.,;:'|!()[]{} "), cb = new Set("mwMW@%");
function lb(t) {
  return t === " " || ab.has(t) ? 0.3 : cb.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Js = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += lb(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function hb(t) {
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
  if (!e) return Js;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = nb(r), a = `${i}\0${o}`, c = s.get(a);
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
function Ft(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, n.width(o, e));
  return s;
}
class it {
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
      this.spans.forEach((s, o) => sb(s, this.lines[o] ?? ""));
    }
    F(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      F(s, "x", n.x), F(s, "y", n.y + o * n.line + n.line / 2);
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
          K(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        F(o, "x1", a - 1), F(o, "x2", a + i + 1), F(o, "y1", c), F(o, "y2", c), K(o, e);
      });
    }
  }
  opacity(e) {
    K(this.group, e);
  }
  fill(e) {
    F(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const $e = { length: 8, half: 4.6, back: 1 }, Vt = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function ub(t, e, n) {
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
function db(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * $e.length, y: n[3].y - s.y * $e.length }, n[2] = { x: n[2].x - s.x * $e.length * 0.5, y: n[2].y - s.y * $e.length * 0.5 });
  let o = "";
  e.forEach((m, b) => {
    b === 0 && (o += `M${k(m[0].x)} ${k(m[0].y)}`), o += `C${k(m[1].x)} ${k(m[1].y)} ${k(m[2].x)} ${k(m[2].y)} ${k(m[3].x)} ${k(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * ($e.length + $e.back), y: r.y - s.y * ($e.length + $e.back) }, a = { x: -s.y, y: s.x }, c = `M${k(r.x)} ${k(r.y)}L${k(i.x + a.x * $e.half)} ${k(i.y + a.y * $e.half)}L${k(i.x - a.x * $e.half)} ${k(i.y - a.y * $e.half)}Z`, l = Xg(t.segments, Vt.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, b) => {
    const g = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    g < u && (u = g, h = b);
  });
  const d = l[Math.max(0, h - 1)] ?? t.mid, f = l[Math.min(l.length - 1, h + 1)] ?? t.mid, p = new cs(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Nr {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = db(o), this.root = z(e, "g", { class: c, "data-id": s }, n), this.highlight = z(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = z(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: z(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: z(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new it(e, this.root, "rv-edge-label", j.edgeLabel, a.measure)), this.extra = z(e, "g", {}, this.root), this.mark = new bt(e, this.root, Dt, (l, h) => ({ element: rn(l, h), dots: [] })), this.status = new bt(e, this.root, Pr, (l, h) => h === "active" ? { element: ib(l), dots: [] } : h === "error" || h === "off" ? ko(l, h) : null);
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
    if (K(this.root, o), o <= 0) return;
    K(this.highlight, n);
    const r = tt(e.status, "active");
    Ce(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, F(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), F(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), F(m.line, "style", r > 0 ? `stroke-width: ${k((this.style === "data" ? Vt.dataWidth : Vt.width) + Vt.activeExtra * r)}px` : null), K(m.line, f), K(m.arrow, f));
    });
    const i = tt(e.mark, "removed"), a = this.labelRect(1 - tt(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Ce(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", g = this.labelBox?.textWidth ?? a.width, x = b ? a.x + c + (a.width - c - g) / 2 : a.x + c;
      m.set(d, { x, y: a.y, anchor: "start", width: g + 1, line: j.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + Vt.markInset, y: a.y + j.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? Vt.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(e.status, { x: h.x, y: h.y, scale: Vt.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(z(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Vt.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        K(d, 0);
        return;
      }
      F(d, "style", `stroke-width: ${k(p.still ? u.still : u.start + u.grow * p.phase)}px`), K(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ae = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, L = {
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
function Bi(t, e) {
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
      const g = b[m.next++], x = o.get(g.to) ?? 0;
      x === 1 ? s.add(g.id) : x === 0 && (o.set(g.to, 1), p.push({ id: g.to, next: 0 }));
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
  for (let f = 0; f < L.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const b = i.get(m) ?? [], g = r.get(m) ?? [];
      if (b.length === 0 && g.length === 0) continue;
      const x = b.length > 0 ? Math.max(...b.map((M) => u.get(M) ?? 0)) + 1 : -1 / 0, $ = g.length > 0 ? Math.min(...g.map((M) => u.get(M) ?? 0)) - 1 : 1 / 0;
      if (x > $) continue;
      const y = [...b.map((M) => (u.get(M) ?? 0) + 1), ...g.map((M) => (u.get(M) ?? 0) - 1)].sort((M, O) => M - O), w = y[Math.floor((y.length - 1) / 2)] ?? 0;
      u.set(m, Math.min($, Math.max(x, w)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function ol(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), o = new Set(t.groups.map((S) => S.id)), r = /* @__PURE__ */ new Map();
  for (const S of t.nodes) r.set(S.id, e === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const T = r.get(S.id);
    c.has(T) || (c.add(T), a.push(T));
  }
  const l = [];
  for (const S of i) {
    const T = r.get(S.from), E = r.get(S.to);
    T !== E && l.push({ id: S.id, from: T, to: E });
  }
  const h = Bi(a, l), u = /* @__PURE__ */ new Set();
  for (const S of l)
    u.add(S.from), u.add(S.to);
  const d = a.filter((S) => !u.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([E]) => u.has(E)).map(([, E]) => E)) + 1, T = u.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((E, R) => h.rank.set(E, R % Math.max(1, T)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const T = t.nodes.filter((G) => r.get(G.id) === S).map((G) => G.id), E = new Set(T), R = i.filter((G) => E.has(G.from) && E.has(G.to)).map((G) => ({ id: G.id, from: G.from, to: G.to })), P = Bi(T, R);
    let W = 0;
    for (const G of T) {
      const ue = P.rank.get(G) ?? 0;
      p.set(G, ue), W = Math.max(W, ue);
    }
    f.set(S, W + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const T = h.rank.get(S) ?? 0;
    m.set(T, Math.max(m.get(T) ?? 1, f.get(S) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), g = [];
  let x = 0;
  for (const S of [...m.keys()].sort((T, E) => T - E))
    b.set(S, x), x > 0 && g.push(x), x += m.get(S) ?? 1;
  const $ = /* @__PURE__ */ new Map();
  for (const S of n) {
    const T = r.get(S);
    $.set(S, (b.get(h.rank.get(T) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const y = /* @__PURE__ */ new Set();
  for (const S of i) ($.get(S.from) ?? 0) > ($.get(S.to) ?? 0) && y.add(S.id);
  const w = Math.max(0, x - 1);
  if (e === "units") return { rank: $, reversed: y, breaks: g, maxRank: w };
  const M = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const T = $.get(S.id) ?? 0, E = M.get(S.group);
    M.set(S.group, E ? [Math.min(E[0], T), Math.max(E[1], T)] : [T, T]);
  }
  const O = [];
  for (let S = 1; S <= w; S++) [...M.values()].some(([T, E]) => T < S && S <= E) || O.push(S);
  return { rank: $, reversed: y, breaks: O, maxRank: w };
}
function fn(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? L.nodeGap : n(t) || n(e) ? (L.nodeGap + L.dummyGap) / 2 : L.dummyGap;
}
function fb(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((v) => v.id));
  for (const { node: v, layer: I } of t.nodes) {
    const D = e ? v.height : v.width, N = { key: `n:${v.id}`, kind: "node", layer: I, c: D, m: e ? v.width : v.height, anchor: D / 2, group: v.group !== null && o.has(v.group) ? v.group : null, node: v, pos: 0, offset: 0 };
    n.push(N), s.set(N.key, N);
  }
  for (const v of t.anchors) {
    const I = Math.max(L.thin, L.corridorShare * v.corridor), D = { key: v.key, kind: "anchor", layer: v.layer, c: I, m: 0, anchor: I / 2, group: null, pos: 0, offset: 0, ...v.pin ? { pin: v.pin } : {} };
    n.push(D), s.set(D.key, D);
  }
  const r = /* @__PURE__ */ new Map();
  for (const v of n) {
    if (v.group === null) continue;
    const I = r.get(v.group);
    r.set(v.group, I ? { first: Math.min(I.first, v.layer), last: Math.max(I.last, v.layer) } : { first: v.layer, last: v.layer });
  }
  const i = Math.min(0, ...n.map((v) => v.layer));
  for (const v of t.groups)
    r.has(v.id) || (n.push({ key: `h:${v.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: v.id, pos: 0, offset: 0 }), r.set(v.id, { first: i, last: i }));
  const a = [];
  for (const v of t.edges) {
    const I = s.get(v.from), D = s.get(v.to);
    if (!I || !D || I.layer >= D.layer) continue;
    const N = v.edge, U = I.group, Z = D.group, H = I.layer, re = D.layer, he = (H + re) / 2;
    let Se = H + 1;
    for (let pe = H + 1; pe < re; pe += 2) Math.abs(pe - he) < Math.abs(Se - he) && (Se = pe);
    const Re = [I];
    let st = null, Et = null;
    const Fe = Math.max(L.lineHalf, L.corridorShare * 0.5 * N.corridor);
    for (let pe = H + 1; pe < re; pe++) {
      let Be = null;
      const un = U !== null ? r.get(U) : void 0, Gt = Z !== null ? r.get(Z) : void 0;
      if (U !== null && U === Z) Be = U;
      else {
        const at = un !== void 0 && pe <= un.last, Dn = Gt !== void 0 && pe >= Gt.first;
        at && Dn ? Be = pe - H <= re - pe ? U : Z : at ? Be = U : Dn && (Be = Z);
      }
      let zt;
      if (pe === Se && v.labelled && N.label) {
        const at = N.labelGap + N.statusRoom;
        zt = e ? { key: `l:${N.id}`, kind: "label", layer: pe, c: N.label.height + at + Fe, m: N.label.width + 2 * L.labelPadMain, anchor: N.label.height + at, group: Be, pos: 0, offset: 0 } : { key: `l:${N.id}`, kind: "label", layer: pe, c: Fe + at + N.label.width, m: N.label.height + 2 * L.labelPadMain, anchor: Fe, group: Be, pos: 0, offset: 0 }, st = zt;
      } else {
        const at = Math.max(L.thin, L.corridorShare * N.corridor);
        zt = { key: `d:${N.id}:${String(pe)}`, kind: "dummy", layer: pe, c: at, m: 0, anchor: at / 2, group: Be, pos: 0, offset: 0 };
      }
      pe === Se && (Et = zt), n.push(zt), Re.push(zt);
    }
    Re.push(D), a.push({ id: N.id, edge: N, elements: Re, labelEl: st, midEl: Et ?? I });
  }
  const c = new Map(t.groups.map((v) => [v.id, v.labelWidth])), l = t.flip === !0 && !e, h = e || l ? 0 : L.groupHeader, u = l ? L.groupHeader : 0;
  if (!e)
    for (const [v, I] of r) {
      const D = l ? a.some((U) => U.elements.some((Z, H) => H + 1 < U.elements.length && Z.layer === I.last && Z.group === v && U.elements[H + 1].group !== v)) : a.some((U) => U.elements.some((Z, H) => H > 0 && Z.layer === I.first && Z.group === v && U.elements[H - 1].group !== v)), N = l ? I.last : I.first;
      D && n.push({ key: `t:${v}`, kind: "title", layer: N, c: c.get(v) ?? 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((v) => v.layer)), f = Math.max(...n.map((v) => v.layer));
  for (const [v, I] of r)
    for (let D = I.first; D <= I.last; D++)
      n.some((N) => N.layer === D && N.group === v) || n.push({ key: `h:${v}:${String(D)}`, kind: "hold", layer: D, c: 0, m: 0, anchor: 0, group: v, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const v of n) p[v.layer - d]?.push(v);
  const m = (v) => v - d, b = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map(), $ = (v, I, D) => {
    let N = x.get(v);
    N || (N = /* @__PURE__ */ new Map(), x.set(v, N)), N.set(I, D);
  };
  for (const v of a)
    for (let I = 0; I + 1 < v.elements.length; I++) {
      const D = v.elements[I], N = v.elements[I + 1];
      g.set(D, [...g.get(D) ?? [], N]), b.set(N, [...b.get(N) ?? [], D]);
      const U = D.kind !== "node" && N.kind !== "node" ? 8 : D.kind !== "node" || N.kind !== "node" ? 2 : 1;
      $(D, N, U), $(N, D, U);
    }
  const y = t.nodes.map(({ node: v }) => s.get(`n:${v.id}`)).filter((v) => v !== void 0);
  bb(p, b, g, y, a);
  const w = /* @__PURE__ */ new Map();
  for (const [v, I] of r) w.set(v, { group: v, first: I.first, last: I.last, members: n.filter((D) => D.group === v), size: 0, top: 0 });
  vb(p, a, w, m), wb(a);
  for (const v of w.values()) xb(v, p, m, b, g, x, e, c.get(v.group) ?? 0);
  kb(p, w, b, g, x);
  const M = (v) => {
    if (v.group !== null) {
      const I = w.get(v.group);
      if (I) return I.top + v.offset;
    }
    return v.pos;
  };
  $b(a, p, m, w, M);
  const O = Mb(a, M), S = /* @__PURE__ */ new Map();
  for (const v of a) {
    const I = v.elements[0], D = v.elements[v.elements.length - 1], N = [{ layer: I.layer, m: 0, c: O.get(`out:${v.id}`) ?? M(I) + I.anchor, el: I, side: "start" }];
    for (let U = 1; U + 1 < v.elements.length; U++) {
      const Z = v.elements[U], H = M(Z) + Z.anchor;
      Z.kind === "label" ? N.push({ layer: Z.layer, m: 0, c: H, el: Z, side: "start" }, { layer: Z.layer, m: 0, c: H, el: Z, side: "end" }) : N.push({ layer: Z.layer, m: 0, c: H, el: Z, side: "through" });
    }
    N.push({ layer: D.layer, m: 0, c: O.get(`in:${v.id}`) ?? M(D) + D.anchor, el: D, side: "end" });
    for (let U = 1; U < N.length; U++) {
      const Z = N[U], H = N[U - 1];
      (Z.el.kind === "dummy" && Math.abs(Z.c - H.c) < L.snap || Math.abs(Z.c - H.c) < 0.5) && (Z.c = H.c);
    }
    for (let U = N.length - 2; U > 0; U--) {
      const Z = N[U], H = N[U + 1];
      Z.el.kind === "dummy" && Math.abs(Z.c - H.c) < L.snap && (Z.c = H.c);
    }
    for (let U = 1; U < N.length; U++) {
      const Z = N[U], H = N[U - 1];
      Z.el.kind === "node" && Math.abs(Z.c - H.c) < 2 && (Z.c = H.c);
    }
    S.set(v.id, N);
  }
  const T = [];
  for (const [v, I] of S)
    for (let D = 0; D + 1 < I.length; D++) {
      const N = I[D], U = I[D + 1];
      N.layer === U.layer || Math.abs(N.c - U.c) < 0.5 || T.push({ chain: v, index: D, layer: N.layer, a: N, b: U, lo: 0, hi: 0, lane: 0 });
    }
  const E = /* @__PURE__ */ new Map();
  for (const v of T) E.set(v.layer, [...E.get(v.layer) ?? [], v]);
  const R = /* @__PURE__ */ new Map(), P = (v, I) => v.el.kind === "node" ? I === "start" ? L.startClear : L.endClear : v.el.kind === "label" ? L.corner : 0;
  for (const [v, I] of E) {
    const D = pb(I.map((U) => [Math.min(U.a.c, U.b.c) - L.laneGap / 2, Math.max(U.a.c, U.b.c) + L.laneGap / 2]));
    let N = Math.max(...I.map((U) => P(U.a, "start") + P(U.b, "end"))) + 2 * L.corner + (D - 1) * L.laneGap;
    for (const U of w.values())
      U.last === v && (N += L.groupPad + L.bendClear + u), U.first === v + 1 && (N += L.groupPad + L.bendClear + h);
    R.set(m(v + 1), N);
  }
  const W = p.map((v) => Math.max(0, ...v.map((I) => I.m))), G = /* @__PURE__ */ new Map(), ue = /* @__PURE__ */ new Map();
  for (const v of w.values())
    G.set(v.group, L.groupPad + h), ue.set(v.group, L.groupPad + u);
  const oe = [...w.values()].map((v) => ({ ...v, first: m(v.first), last: m(v.last) })), te = [];
  for (const v of a) {
    const I = v.elements[0], D = v.elements[v.elements.length - 1], N = v.edge.run ?? 0;
    N > 0 && I.kind === "node" && D.kind === "node" && te.push({ a: m(I.layer), b: m(D.layer), half: (I.m + D.m) / 2, run: N });
  }
  let ie = Yi(p, W, oe, G, ue, e, R, te);
  if (e) {
    let v = !1;
    for (const I of oe) {
      const D = Xi(I, ie, W, ue) - Vi(I, ie, W, G), N = (c.get(I.group) ?? 0) + 2 * L.groupPad;
      if (D < N) {
        const U = (N - D) / 2;
        G.set(I.group, (G.get(I.group) ?? 0) + U), ue.set(I.group, (ue.get(I.group) ?? 0) + U), v = !0;
      }
    }
    v && (ie = Yi(p, W, oe, G, ue, e, R, te));
  }
  const ce = (v) => ie[m(v.layer)] ?? 0, de = /* @__PURE__ */ new Map();
  for (const v of y) de.set(v.node?.id ?? v.key, { m: ce(v) - v.m / 2, c: M(v), mw: v.m, cw: v.c });
  const V = /* @__PURE__ */ new Map();
  for (const v of oe) {
    const I = Vi(v, ie, W, G), D = Xi(v, ie, W, ue);
    let N = 1 / 0, U = -1 / 0;
    for (const he of v.members) {
      if (he.kind === "hold" || he.kind === "title") continue;
      const Se = ie[m(he.layer)] ?? 0;
      N = Math.min(N, Se - he.m / 2), U = Math.max(U, Se + he.m / 2);
    }
    let Z = N === 1 / 0 ? I : N - L.groupPad - h, H = U === -1 / 0 ? D : U + L.groupPad + u;
    const re = e ? (c.get(v.group) ?? 0) + 2 * L.groupPad : 0;
    if (H - Z < re) {
      const he = (re - (H - Z)) / 2;
      Z = Math.max(I, Z - he), H = Math.min(D, Math.max(H + he, Z + re));
    }
    V.set(v.group, { m: Z, c: v.top, mw: H - Z, cw: v.size });
  }
  for (const v of S.values())
    for (const I of v) {
      const D = I.el, N = ce(D), U = D.node?.attach, Z = I.c - M(D);
      D.kind === "node" ? I.m = I.side === "start" ? N + D.m / 2 - (U?.far(Z, D.c) ?? 0) : N - D.m / 2 + (U?.near(Z, D.c) ?? 0) : D.kind === "label" ? I.m = I.side === "start" ? N - D.m / 2 : N + D.m / 2 : I.m = N;
    }
  const J = /* @__PURE__ */ new Map();
  for (const v of a) for (const I of v.elements) I.kind !== "node" && J.set(I, v.id);
  const ve = [...V.values()];
  for (const v of T) {
    const I = Math.min(v.a.c, v.b.c) - L.bendClear, D = Math.max(v.a.c, v.b.c) + L.bendClear, N = (H, re) => re > I && H < D;
    let U = v.a.m, Z = v.b.m;
    v.a.el.kind === "node" ? U = ce(v.a.el) + v.a.el.m / 2 + L.startClear : v.a.el.kind === "label" && (U = v.a.m + L.corner), v.b.el.kind === "node" ? Z = ce(v.b.el) - v.b.el.m / 2 - L.endClear : v.b.el.kind === "label" && (Z = v.b.m - L.corner);
    for (const H of p[m(v.a.layer)] ?? [])
      H === v.a.el || H.kind !== "node" && H.kind !== "label" || J.get(H) === v.chain || N(M(H), M(H) + H.c) && (U = Math.max(U, ce(H) + H.m / 2 + L.bendClear));
    for (const H of p[m(v.b.layer)] ?? [])
      H === v.b.el || H.kind !== "node" && H.kind !== "label" || J.get(H) === v.chain || N(M(H), M(H) + H.c) && (Z = Math.min(Z, ce(H) - H.m / 2 - L.bendClear));
    for (const H of ve) {
      if (!N(H.c, H.c + H.cw)) continue;
      const re = H.m, he = H.m + H.mw;
      re > v.a.m && re < v.b.m && (Z = Math.min(Z, re - L.bendClear)), he > v.a.m && he < v.b.m && (U = Math.max(U, he + L.bendClear));
    }
    if (Z - U < 2) {
      const H = (ie[m(v.a.layer)] ?? 0) + (W[m(v.a.layer)] ?? 0) / 2, re = (ie[m(v.b.layer)] ?? 0) - (W[m(v.b.layer)] ?? 0) / 2, he = Math.min(v.b.m - 1, Math.max(v.a.m + 1, (H + re) / 2));
      U = he - 1, Z = he + 1;
    }
    v.lo = U, v.hi = Z;
  }
  for (const v of E.values()) mb(v);
  const q = /* @__PURE__ */ new Map();
  for (const v of a) {
    const I = S.get(v.id) ?? [], D = /* @__PURE__ */ new Map();
    for (const Fe of T) Fe.chain === v.id && D.set(Fe.index, Fe.lane);
    const N = [];
    I.forEach((Fe, pe) => {
      N.push({ m: Fe.m, c: Fe.c });
      const Be = D.get(pe), un = I[pe + 1];
      Be !== void 0 && un && N.push({ m: Be, c: Fe.c }, { m: Be, c: un.c });
    });
    const U = Is(Ps(N));
    let Z = null, H = null;
    const re = v.edge.label;
    if (re && v.labelEl) {
      const Fe = ce(v.labelEl), pe = M(v.labelEl) + v.labelEl.anchor;
      e ? (Z = { m: Fe - re.width / 2, c: pe - v.edge.labelGap - re.height, mw: re.width, cw: re.height }, H = { ...Z, c: Z.c - v.edge.statusRoom }) : (Z = { m: Fe - re.height / 2, c: pe + v.edge.labelGap, mw: re.height, cw: re.width }, H = { ...Z, c: Z.c + v.edge.statusRoom });
    }
    const he = I[0], Se = I[I.length - 1], Re = v.midEl, st = I.find((Fe) => Fe.el === Re), Et = Re === v.elements[0] || !st ? { m: he.m, c: he.c } : { m: ce(Re), c: st.c };
    q.set(v.id, { cubics: U, first: { m: he.m, c: he.c }, last: { m: Se.m, c: Se.c }, label: Z, labelAside: H, mid: Et });
  }
  let ee = 1 / 0, _ = -1 / 0, B = 1 / 0, ne = -1 / 0;
  const Q = (v) => {
    ee = Math.min(ee, v.m), _ = Math.max(_, v.m + v.mw), B = Math.min(B, v.c), ne = Math.max(ne, v.c + v.cw);
  };
  for (const v of de.values()) Q(v);
  for (const v of V.values()) Q(v);
  for (const v of q.values()) {
    for (const I of v.cubics) for (const D of I) Q({ m: D.m, c: D.c, mw: 0, cw: 0 });
    v.label && Q(v.label), v.labelAside && Q(v.labelAside);
  }
  for (const v of p) for (const I of v) I.kind === "anchor" && Q({ m: ce(I), c: M(I), mw: 0, cw: I.c });
  return ee === 1 / 0 && (ee = 0, _ = 0, B = 0, ne = 0), { nodes: de, groups: V, chains: q, extent: { m0: ee, m1: _, c0: B, c1: ne } };
}
function pb(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function mb(t) {
  const e = (r) => [Math.min(r.a.c, r.b.c), Math.max(r.a.c, r.b.c)], n = t.slice().sort((r, i) => e(r)[0] - e(i)[0]), s = [];
  let o = -1 / 0;
  for (const r of n) {
    const [i, a] = e(r), c = s[s.length - 1];
    c && i < o + L.laneGap ? (c.push(r), o = Math.max(o, a)) : (s.push([r]), o = a);
  }
  for (const r of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = r.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = r.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], h = Math.max(...l.map((f) => f.lo)), u = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(L.laneGap * 1.5, f / (d - 1)) : 0, m = (h + u) / 2;
      l.forEach((b, g) => {
        b.lane = d === 1 ? (b.lo + b.hi) / 2 : m + (g - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function Ps(t) {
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
function Vi(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function Xi(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function Yi(t, e, n, s, o, r, i, a = []) {
  const c = [], l = r ? L.minRankGapRight : L.minRankGapDown;
  let h = 0;
  for (let u = 0; u < t.length; u++) {
    if (u === 0) {
      c.push(0);
      continue;
    }
    let d = L.layerGap;
    const f = t[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(u) ?? 0);
    for (const p of n)
      p.first === u && (d = Math.max(d, (s.get(p.group) ?? 0) + L.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + L.frameClear));
    h += (e[u - 1] ?? 0) / 2 + d + (e[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (c[p.a] ?? 0) + p.half + p.run));
    c.push(h);
  }
  return c;
}
function gb(t, e, n) {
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
function Ji(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += gb(t, e, s);
  return n;
}
function xs(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function bb(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const b = m.pop();
      if (r.has(b)) continue;
      r.set(b, i++);
      const g = n.get(b) ?? [];
      for (let x = g.length - 1; x >= 0; x--) m.push(g[x]);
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
        const x = m.get(g.group) ?? { sum: 0, n: 0 };
        x.sum += p(g), x.n += 1, m.set(g.group, x);
      }
    for (const [b, g] of m) c.set(b, g.sum / g.n);
  }, h = (p) => r.get(p) ?? 0;
  l(h);
  for (let p = 0; p < t.length; p++) t[p] = Ki(t[p] ?? [], h, c);
  let u = t.map((p) => p.slice()), d = Ji(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((w, M) => b.set(w, y.length > 1 ? M / (y.length - 1) : 0.5));
    const g = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const y of g) {
      const w = t[y] ?? [], M = (S) => {
        const E = ((m ? e.get(S) : n.get(S)) ?? []).map((R) => b.get(R)).filter((R) => R !== void 0);
        return E.length === 0 ? b.get(S) ?? 0 : E.reduce((R, P) => R + P, 0) / E.length;
      }, O = new Map(w.map((S) => [S, M(S)]));
      t[y] = Ki(w, (S) => O.get(S) ?? 0, c), t[y]?.forEach((S, T, E) => b.set(S, E.length > 1 ? T / (E.length - 1) : 0.5));
    }
    const x = /* @__PURE__ */ new Map();
    for (const y of t) y.forEach((w, M) => x.set(w, y.length > 1 ? M / (y.length - 1) : 0.5));
    l((y) => x.get(y) ?? 0), yb(t, e, n);
    const $ = Ji(t, n);
    $ < d ? (d = $, u = t.map((y) => y.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = u[p] ?? [];
}
function yb(t, e, n) {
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
          const d = o(h, e), f = o(u, e), p = o(h, n), m = o(u, n), b = xs(d, f) + xs(p, m);
          xs(f, d) + xs(m, p) < b && (c[l] = u, c[l + 1] = h, s.set(h, l + 1), s.set(u, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function Ki(t, e, n) {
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
function vb(t, e, n, s) {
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
function rl(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(L.portEdge, n.nearStart), Math.max(L.portEdge, n.nearEnd)] : [Math.max(L.portEdge, n.farStart), Math.max(L.portEdge, n.farEnd)] : [L.portEdge, L.portEdge];
}
function il(t, e) {
  return Math.max(L.portGap, Math.min(L.portCorridorMax, t + e));
}
function wb(t) {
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
      const [l, h] = rl(s.node, i), u = Math.max(0, ...a);
      r = Math.max(r, l + h + (c - 1) * il(u, u) + (c > 1 ? 0 : 2 * L.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function xb(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let x = t.first; x <= t.last; x++) l.push((e[n(x)] ?? []).filter(($) => c.has($)));
  for (const x of l) {
    let $ = 0;
    x.forEach((y, w) => {
      w > 0 && ($ += fn(x[w - 1], y)), y.offset = $, $ += y.c;
    });
  }
  for (let x = 0; x < 30; x++) {
    const $ = x % 2 === 0 ? l : l.slice().reverse();
    for (const y of $)
      y.forEach((w, M) => {
        if (w.kind === "title") return;
        const O = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((W) => c.has(W));
        let S = w.offset;
        if (O.length > 0) {
          let W = 0, G = 0;
          for (const ue of O) {
            const oe = r.get(w)?.get(ue) ?? 1;
            W += oe * (ue.offset + ue.anchor), G += oe;
          }
          S = W / G - w.anchor;
        }
        const T = y[M - 1], E = y[M + 1], R = T ? T.offset + T.c + fn(T, w) : -1 / 0, P = E ? E.offset - w.c - fn(w, E) : 1 / 0;
        w.offset = Math.min(Math.max(S, R), Math.max(R, P));
      });
  }
  const h = l.find((x) => x.some(($) => $.kind === "title")), u = h?.find((x) => x.kind === "title");
  if (h && u) {
    const x = t.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    u.offset = x.length > 0 ? Math.min(...x.map((w) => w.offset)) : 0;
    let $ = u.offset + u.c, y = u;
    for (const w of h)
      w === u || w.kind === "hold" || (w.offset = Math.max(w.offset, $ + fn(y, w)), $ = w.offset + w.c, y = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const x of t.members)
    x.kind !== "hold" && (d = Math.min(d, x.offset), f = Math.max(f, x.offset + x.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = L.groupPad + (i ? L.groupHeader : 0);
  let m = f - d;
  const b = i ? L.groupHeader : a;
  let g = 0;
  m < b && (g = (b - m) / 2, m = b);
  for (const x of t.members) x.offset = x.kind === "hold" ? p + g : x.offset - d + p + g;
  t.size = p + m + L.groupPad;
}
function kb(t, e, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const g of e.values()) {
    const x = { kind: "block", block: g, top: 0 };
    r.push(x);
    for (const $ of g.members) i.set($, x);
  }
  for (const g of t)
    for (const x of g) {
      if (i.has(x)) continue;
      const $ = { kind: "el", el: x, top: 0 };
      r.push($), i.set(x, $);
    }
  const a = (g) => g.kind === "el" ? g.el.c : g.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const g of r)
    c.set(g, /* @__PURE__ */ new Map()), l.set(g, /* @__PURE__ */ new Map());
  for (const g of t)
    for (let x = 0; x + 1 < g.length; x++) {
      const $ = g[x], y = g[x + 1], w = i.get($), M = i.get(y);
      if (w === M) continue;
      const O = w.kind === "block" || M.kind === "block" ? L.blockGap : fn($, y), S = l.get(w)?.get(M) ?? -1 / 0;
      O > S && (l.get(w)?.set(M, O), c.get(M)?.set(w, O));
    }
  const h = new Map(r.map((g) => [g, c.get(g)?.size ?? 0])), u = r.filter((g) => h.get(g) === 0), d = [];
  for (; u.length > 0; ) {
    const g = u.shift();
    d.push(g);
    for (const x of l.get(g)?.keys() ?? []) {
      const $ = (h.get(x) ?? 0) - 1;
      h.set(x, $), $ === 0 && u.push(x);
    }
  }
  if (d.length < r.length) {
    const g = new Set(d);
    for (const x of r) g.has(x) || d.push(x);
  }
  for (const g of d) {
    let x = 0;
    for (const [$, y] of c.get(g) ?? []) x = Math.max(x, $.top + a($) + y);
    g.top = x;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [g, x] of i) f.set(g, x.kind === "block" ? g.offset + g.anchor : g.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const g of r) {
    const x = [], $ = g.kind === "el" ? [g.el] : g.block.members;
    for (const y of $)
      for (const w of [...n.get(y) ?? [], ...s.get(y) ?? []]) {
        const M = i.get(w);
        !M || M === g || x.push({ own: f.get(y) ?? 0, other: M, otherRel: f.get(w) ?? 0, w: o.get(y)?.get(w) ?? 1 });
      }
    p.set(g, x);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of r) m.set(g, { preds: [...c.get(g) ?? []], succs: [...l.get(g) ?? []] });
  const b = d.slice().reverse();
  for (let g = 0; g < 60; g++) {
    const x = g % 2 === 0 ? d : b;
    let $ = 0;
    for (const y of x) {
      const w = p.get(y) ?? [];
      if (w.length === 0) continue;
      let M = 0, O = 0;
      for (const W of w)
        M += W.w * (W.other.top + W.otherRel - W.own), O += W.w;
      const S = M / O;
      let T = -1 / 0, E = 1 / 0;
      const R = m.get(y);
      for (const [W, G] of R?.preds ?? []) T = Math.max(T, W.top + a(W) + G);
      for (const [W, G] of R?.succs ?? []) E = Math.min(E, W.top - a(y) - G);
      T > E && (E = T);
      const P = Math.min(Math.max(S, T), E);
      $ = Math.max($, Math.abs(P - y.top)), y.top = P;
    }
    if ($ < 0.05 && g > 4) break;
  }
  for (const g of r)
    g.kind === "el" ? g.el.pos = g.top : g.block.top = g.top;
}
function $b(t, e, n, s, o) {
  const r = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top + u.size + L.blockGap : o(l) + l.c + fn(l, h);
  }, i = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top - L.blockGap : o(l) - fn(h, l);
  }, a = (l, h) => {
    const u = e[n(l.layer)] ?? [], d = u.indexOf(l), f = u[d - 1], p = u[d + 1], m = o(l) + h;
    if (f && r(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const b = l.group !== null ? s.get(l.group) : void 0;
    if (b) {
      const g = l.offset + h;
      if (g < L.groupPad - 0.01 || g + l.c > b.size - L.groupPad + 0.01) return !1;
      l.offset = g;
    } else l.pos += h;
    return !0;
  }, c = (l) => l.kind === "node" ? o(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : o(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const h of t)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [c(h.elements[u - 1]) - f, c(h.elements[u + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < L.straightReach).sort((m, b) => Math.abs(m) - Math.abs(b));
        for (const m of p) if (a(d, m)) break;
      }
}
function Mb(t, e) {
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
      const l = e(r), [h, u] = rl(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : r.c - u), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), b = c.length;
      if (b === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const g = [];
      for (let O = 0; O + 1 < b; O++) g.push(Math.max(L.portSpread, il(c[O].corridor, c[O + 1].corridor)));
      const x = g.reduce((O, S) => O + S, 0), $ = x > 0 ? Math.min(1, Math.max(0, p - f) / x) : 0, y = x * $;
      let w = m - y / 2;
      w < f && (w = f), w + y > p && (w = Math.max(f, p - y));
      let M = w;
      c.forEach((O, S) => {
        n.set(O.key, M), M += (g[S] ?? 0) * $;
      });
    }
  return n;
}
function qi(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const ks = 0.5523;
function Is(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const o = t[s], r = t[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(qi(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(L.corner, a / 2, c / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, u = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(qi(n, d)), l > 0.01 && e.push([d, { m: d.m + h.m * l * ks, c: d.c + h.c * l * ks }, { m: f.m - u.m * l * ks, c: f.c - u.c * l * ks }, f]), n = f;
  }
  return e;
}
function sr(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function Sb(t) {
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
function or(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map((_) => _.id)), i = t.edges.filter((_) => o.has(_.from) && o.has(_.to) && _.from !== _.to).map((_) => {
    const B = e.reversed.has(_.id), ne = B ? _.to : _.from, Q = B ? _.from : _.to;
    return { edge: _, u: ne, v: Q, reversed: B, bu: sr(n, e.rank.get(ne) ?? 0), bv: sr(n, e.rank.get(Q) ?? 0) };
  }), a = i.filter((_) => _.bu !== _.bv), c = (_) => _.bv === _.bu + 1, l = [];
  n.bands.forEach(([_, B], ne) => {
    const Q = a.some((Z) => Z.bv === ne) ? 1 : 0, v = { right: s, flip: n.bands.length > 1 && ne % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, I = /* @__PURE__ */ new Set();
    for (const Z of t.nodes) {
      const H = e.rank.get(Z.id) ?? 0;
      H < _ || H > B || (I.add(Z.id), v.nodes.push({ node: Z, layer: 2 * (H - _ + Q) }));
    }
    const D = new Set(t.nodes.filter((Z) => I.has(Z.id) && Z.group !== null).map((Z) => Z.group));
    v.groups = t.groups.filter((Z) => D.has(Z.id) || ne === 0 && !t.nodes.some((H) => H.group === Z.id));
    const N = 2 * (B - _ + Q + 1), U = (Z) => 2 * ((e.rank.get(Z) ?? 0) - _ + Q);
    for (const Z of i)
      if (Z.bu === ne && Z.bv === ne) v.edges.push({ edge: Z.edge, from: `n:${Z.u}`, to: `n:${Z.v}`, labelled: !0 });
      else if (Z.bu === ne) {
        const H = `x:${Z.edge.id}`, re = c(Z);
        v.anchors.push({ key: H, layer: re ? U(Z.u) + 2 : N, corridor: Z.edge.corridor, ...re ? { pin: "last" } : {} }), v.edges.push({ edge: Z.edge, from: `n:${Z.u}`, to: H, labelled: !0 });
      } else if (Z.bv === ne) {
        const H = `e:${Z.edge.id}`, re = c(Z);
        v.anchors.push({ key: H, layer: re ? U(Z.v) - 2 : 0, corridor: Z.edge.corridor, ...re ? { pin: "first" } : {} }), v.edges.push({ edge: Z.edge, from: H, to: `n:${Z.v}`, labelled: !1 });
      }
    l.push(fb(v));
  });
  const h = n.bands.length > 1;
  for (let _ = 1; _ < l.length; _ += 2) h && (l[_] = Sb(l[_]));
  const u = (_) => _ % 2 === 0 ? "high" : "low", d = (_) => _ % 2 === 0 ? "low" : "high", f = (_) => u(_.bu) === d(_.bv) && !c(_), p = Math.min(L.gutterLaneMax, Math.max(L.laneGap, ...a.map((_) => L.corridorShare * _.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    if (f(_)) continue;
    const B = _.bv - 1;
    m.set(B, [...m.get(B) ?? [], _]);
  }
  const b = Math.max(0, ...l.map((_) => _.extent.m1 - _.extent.m0)), g = [];
  let x = 0;
  l.forEach((_, B) => {
    const ne = B % 2 === 1 && h ? b - _.extent.m1 : -_.extent.m0;
    g.push({ dm: ne, dc: x - _.extent.c0 });
    const Q = m.get(B)?.length ?? 0;
    x += _.extent.c1 - _.extent.c0 + 2 * L.gutterPad + Math.max(0, Q - 1) * p;
  });
  const $ = (_, B) => ({ m: B.m + (g[_]?.dm ?? 0), c: B.c + (g[_]?.dc ?? 0) }), y = (_, B) => ({ ...B, m: B.m + (g[_]?.dm ?? 0), c: B.c + (g[_]?.dc ?? 0) }), w = (_) => {
    const B = l[_.bu]?.chains.get(_.edge.id);
    return B ? $(_.bu, B.last) : { m: 0, c: 0 };
  }, M = (_) => {
    const B = l[_.bv]?.chains.get(_.edge.id);
    return B ? $(_.bv, B.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const _ of ["high", "low"]) {
    const B = a.filter((Q) => !c(Q) && (u(Q.bu) === _ || d(Q.bv) === _)), ne = (Q) => f(Q) ? Math.abs(M(Q).c - w(Q).c) : 1 / 0;
    B.sort((Q, v) => ne(Q) - ne(v) || w(Q).c - w(v).c || Q.edge.id.localeCompare(v.edge.id)), B.forEach((Q, v) => O.set(`${_}|${Q.edge.id}`, _ === "high" ? b + L.lanePad + v * L.laneGap : -20 - v * L.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [_, B] of m) {
    const ne = (D) => c(D) ? Math.abs(M(D).m - w(D).m) : 1e9 + w(D).c, Q = B.slice().sort((D, N) => ne(N) - ne(D) || D.edge.id.localeCompare(N.edge.id)), v = l[_], I = (g[_]?.dc ?? 0) + (v?.extent.c1 ?? 0) + L.gutterPad;
    Q.forEach((D, N) => S.set(D, I + (Q.length - 1 - N) * p));
  }
  const T = (_) => s ? { x: _.m, y: _.c } : { x: _.c, y: _.m }, E = (_) => s ? { x: _.m, y: _.c, width: _.mw, height: _.cw } : { x: _.c, y: _.m, width: _.cw, height: _.mw }, R = /* @__PURE__ */ new Map(), P = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map();
  l.forEach((_, B) => {
    for (const [ne, Q] of _.nodes) {
      const v = y(B, Q);
      R.set(ne, E(v));
      const I = e.rank.get(ne) ?? 0, D = G.get(I);
      G.set(I, D ? { m0: Math.min(D.m0, v.m), m1: Math.max(D.m1, v.m + v.mw), c0: Math.min(D.c0, v.c), c1: Math.max(D.c1, v.c + v.cw) } : { m0: v.m, m1: v.m + v.mw, c0: v.c, c1: v.c + v.cw });
    }
    for (const [ne, Q] of _.groups) {
      const v = E(y(B, Q));
      P.has(ne) || P.set(ne, v), W.set(ne, [...W.get(ne) ?? [], v]);
    }
  });
  const ue = (_, B) => B.map((ne) => $(_, ne)), oe = /* @__PURE__ */ new Map();
  for (const _ of i) {
    const B = l[_.bu]?.chains.get(_.edge.id);
    if (!B) continue;
    let ne = B.cubics.map((H) => ue(_.bu, H)), Q = $(_.bu, B.mid);
    const v = B.label ? y(_.bu, B.label) : null, I = B.labelAside ? y(_.bu, B.labelAside) : null;
    if (_.bu !== _.bv) {
      const H = l[_.bv]?.chains.get(_.edge.id);
      if (!H) continue;
      const re = $(_.bu, B.last), he = $(_.bv, H.first), Se = O.get(`${u(_.bu)}|${_.edge.id}`) ?? b;
      if (c(_)) {
        const Re = S.get(_) ?? (re.c + he.c) / 2;
        ne.push(...Is(Ps([re, { m: re.m, c: Re }, { m: he.m, c: Re }, he]))), B.label || (Q = { m: (re.m + he.m) / 2, c: Re });
      } else if (f(_))
        ne.push(...Is(Ps([re, { m: Se, c: re.c }, { m: Se, c: he.c }, he]))), B.label || (Q = { m: Se, c: (re.c + he.c) / 2 });
      else {
        const Re = O.get(`${d(_.bv)}|${_.edge.id}`) ?? 0, st = S.get(_) ?? re.c;
        ne.push(...Is(Ps([re, { m: Se, c: re.c }, { m: Se, c: st }, { m: Re, c: st }, { m: Re, c: he.c }, he]))), B.label || (Q = { m: Se, c: (re.c + st) / 2 });
      }
      ne.push(...H.cubics.map((Re) => ue(_.bv, Re)));
    }
    if (_.reversed && (ne = ne.slice().reverse().map((H) => [H[3], H[2], H[1], H[0]])), ne.length === 0) continue;
    const D = ne.map((H) => H.map(T)), N = D[D.length - 1];
    let U = { x: N[3].x - N[2].x, y: N[3].y - N[2].y };
    Math.hypot(U.x, U.y) < 0.01 && (U = { x: N[3].x - N[0].x, y: N[3].y - N[0].y });
    const Z = Math.hypot(U.x, U.y) || 1;
    oe.set(_.edge.id, {
      id: _.edge.id,
      segments: D,
      mid: T(Q),
      axis: s ? "horizontal" : "vertical",
      label: v ? E(v) : null,
      labelAside: I ? E(I) : null,
      start: D[0][0],
      end: N[3],
      endDirection: { x: U.x / Z, y: U.y / Z }
    });
  }
  let te = 1 / 0, ie = 1 / 0, ce = -1 / 0, de = -1 / 0;
  const V = (_) => {
    te = Math.min(te, _.x), ie = Math.min(ie, _.y), ce = Math.max(ce, _.x + _.width), de = Math.max(de, _.y + _.height);
  };
  for (const _ of R.values()) V(_);
  for (const _ of W.values()) for (const B of _) V(B);
  for (const _ of oe.values()) {
    _.label && V(_.label), _.labelAside && V(_.labelAside);
    for (const B of _.segments) for (const ne of B) V({ x: ne.x, y: ne.y, width: 0, height: 0 });
  }
  te === 1 / 0 && (te = 0, ie = 0, ce = 0, de = 0);
  const J = L.margin - te, ve = L.margin - ie, q = (_) => ({ x: _.x + J, y: _.y + ve, width: _.width, height: _.height }), ee = (_) => ({ x: _.x + J, y: _.y + ve });
  for (const [_, B] of R) R.set(_, q(B));
  for (const [_, B] of P) P.set(_, q(B));
  for (const [_, B] of W) W.set(_, B.map(q));
  for (const [_, B] of oe)
    oe.set(_, {
      ...B,
      segments: B.segments.map((ne) => ne.map(ee)),
      mid: ee(B.mid),
      label: B.label ? q(B.label) : null,
      labelAside: B.labelAside ? q(B.labelAside) : null,
      start: ee(B.start),
      end: ee(B.end)
    });
  return {
    layout: { direction: t.direction, width: ce - te + 2 * L.margin, height: de - ie + 2 * L.margin, nodes: R, groups: P, groupParts: W, edges: oe, bands: n.bands.length },
    rankExtent: G
  };
}
function rr(t, e, n) {
  const s = ae.height - 2 * ae.pad, o = ae.height * n - 2 * ae.pad;
  return Math.min(ae.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function _b(t, e) {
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
          if (s.has(d + 1) && e(l, d) >= L.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      c.push([l, u]), l = u + 1;
    }
    if (c.length < 2 || c.length > L.foldMax) continue;
    const h = c.map((u) => u.join("-")).join(",");
    r.has(h) || (r.add(h), i.push({ bands: c }));
  }
  return i;
}
function Eb(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (y, w) => {
    let M = 1 / 0, O = -1 / 0, S = 1 / 0, T = -1 / 0;
    for (let E = y; E <= w; E++) {
      const R = t.rankExtent.get(E);
      R && (M = Math.min(M, R.m0), O = Math.max(O, R.m1), S = Math.min(S, R.c0), T = Math.max(T, R.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: O - M, cross: T - S };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = i(0, e.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (y, w) => o ? rr(y, w, r) : rr(w, y, r), p = new Set(n.nodes.map((y) => y.id)), m = new Map(n.nodes.map((y) => [y.id, y.group])), b = n.edges.filter((y) => p.has(y.from) && p.has(y.to) && y.from !== y.to), g = f(c, l), x = [], $ = (y, w) => {
    if (!w) return !0;
    const M = L.foldTie;
    return y.zoom > w.zoom * M ? !0 : w.zoom > y.zoom * M ? !1 : y.wraps !== w.wraps ? y.wraps < w.wraps : y.inner !== w.inner ? y.inner < w.inner : y.plan.bands.length < w.plan.bands.length;
  };
  for (const y of _b(e, (w, M) => i(w, M).main)) {
    let w = 0, M = 0;
    for (const [R, P] of y.bands) {
      const W = i(R, P);
      w = Math.max(w, W.main), M += W.cross + d * L.bandSlack;
    }
    const O = y.bands.length;
    M += d * (1 - L.bandSlack) + (O - 1) * (2 * L.gutterPad + L.laneGap), w += u + 2 * L.lanePad + 2 * L.laneGap;
    const S = (R) => sr(y, e.rank.get(R) ?? 0);
    let T = 0, E = 0;
    for (const R of b) {
      if (S(R.from) === S(R.to)) continue;
      T++;
      const P = m.get(R.from) ?? null;
      P !== null && P === (m.get(R.to) ?? null) && E++;
    }
    x.push({ plan: y, zoom: f(w, M), wraps: T, inner: E });
  }
  return x.sort((y, w) => $(y, w) ? -1 : $(w, y) ? 1 : 0), x.filter((y) => y.zoom > g * L.foldEstimateSlack).slice(0, L.foldTry).map((y) => ({ plan: y.plan, zoom: y.zoom }));
}
function zb(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function Ob(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function Tb(t) {
  const e = zb(t);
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
        const b = f[m - 1], g = f[m], x = Math.min(b.x, g.x), $ = Math.max(b.x, g.x), y = Math.min(b.y, g.y), w = Math.max(b.y, g.y);
        for (let M = 1; M < p.length; M++) {
          const O = p[M - 1], S = p[M];
          Math.max(O.x, S.x) < x || Math.min(O.x, S.x) > $ || Math.max(O.y, S.y) < y || Math.min(O.y, S.y) > w || Ob(b, g, O, S) && i++;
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
      c += Math.max(0, h.width * h.height - L.frameFill * u);
    }
  return { length: n / L.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (L.lineUnit * L.lineUnit) };
}
function Ab(t) {
  return t.length + L.scoreLong * t.long + L.scoreCrossing * t.crossings + L.scoreSplit * t.split + L.scoreEmptyFrame * t.emptyFrame;
}
function Rb(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? L.readableDefault, s = (c) => rr(c.width, c.height, e), o = t.nodes.length > L.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, h) => {
    const u = Tb(c);
    i.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: Ab(u) });
  };
  for (const c of r) {
    const l = ol(t, c), h = or(t, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = Eb(h, l, t), f = t.nodes.length <= L.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / L.textMuchSmaller || a(or(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function Pb(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * L.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * L.scoreTie + L.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / L.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function Ib(t) {
  if (t.aspect === void 0) {
    const s = ol(t);
    return or(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? L.readableDefault, n = Rb(t);
  return (Pb(n, e) ?? n[0]).layout;
}
function Cb(t) {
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
const ke = {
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
}, qt = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Ks(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function jb(t, e) {
  const n = Ks(t, e, "sublabel");
  return n.length > 0 && n.every(tl) ? j.sublabelMono : j.sublabel;
}
function al(t, e, n) {
  return t * j.label.line + (e > 0 ? ke.subGap + e * n.line : 0);
}
function Lb(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = Cb(o), i = jb(t, e), a = Ks(t, e, "label"), c = Ks(t, e, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const O of a) {
    const S = Je(O, j.label, ke.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, Ft(S, j.label, n));
  }
  for (const O of c) {
    const S = Je(O, i, ke.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, Ft(S, i, n));
  }
  l = Math.ceil(l);
  const d = al(h, u, i), f = r !== "person", p = f ? ke.glyph + ke.glyphGap : 0;
  let m = ke.padX, b = ke.padX, g = ke.padY, x = ke.padY;
  r === "cylinder" ? (g = ke.capRy * 2 + 7, x = 9) : r === "pipe" ? (m = ke.pipeRx * 2 + 6, b = ke.pipeRx + 12) : r === "cloud" ? (m = 22, b = 22, g = 15, x = 15) : r === "page" ? b = ke.padX + 4 : r === "person" && (g = 8 + ke.figure + 6, x = 6, m = 8, b = 8);
  let $ = m + p + l + b, y = g + d + x;
  r === "person" ? $ = Math.max($, 76) : $ = Math.max($, ke.minWidth), r !== "person" && (y = Math.max(y, ke.minHeight + (r === "cylinder" ? 8 : 0))), $ = Math.ceil($ / 2) * 2, y = Math.ceil(y / 2) * 2;
  const w = p + l, M = r === "person" ? ($ - l) / 2 : m + ($ - m - b - w) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: $,
    height: y,
    glyph: f,
    textX: r === "person" ? $ / 2 : M + p,
    textTop: g,
    textBottom: y - x,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function Nb(t, e, n) {
  const s = Ks(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const h = l.set?.[e]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const h = Je(l, j.edgeLabel, qt.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, Ft(h, j.edgeLabel, n));
  }
  const c = o ? qt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * j.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? qt.statusRoom : 0 };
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
}, Ot = {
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
}, Ke = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, $n = 11, Qi = 3, $s = 6, Io = { mark: 24, badgeGap: 16, end: 8 }, ea = 13, Xe = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, cl = Math.min(j.label.size, j.edgeLabel.size, j.groupLabel.size, j.packet.size, j.frameTitle.size, j.stubName.size), Zb = ae.minText / cl, ta = 1.25, ir = 16 / 9;
function na(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / ir) / Math.log(ta));
  return ir * ta ** Math.max(-8, Math.min(8, e));
}
const ns = j.stubName;
function Zr(t, e, n) {
  const s = e === "error" ? Xe.errorRoom : 0;
  return t === null ? (e === "event" ? Xe.eventDot : Xe.dotWidth) + s : Math.ceil(n.width(t, j.packet)) + Xe.pad + s;
}
function Db(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = Zr(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? r : Xe.height) + 2 * Xe.clear + Xe.travel;
          n.set(a, { across: Math.max(l.across, Xe.height / 2 + Xe.clear), along: Math.max(l.along, r / 2 + Xe.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function Ms(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Fb(t, e) {
  const n = e - 2 * Ke.side, s = Math.max(2, Math.round(n / Ke.bumpWidth)), o = n / s;
  if (t < Ke.side || t > e - Ke.side) return Ke.base;
  const r = Math.min(s - 1, Math.floor((t - Ke.side) / o)), i = Ke.side + (r + 0.5) * o, a = o * Ke.bumpRadius, c = Ke.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function sa(t, e) {
  const n = e - Ke.base, s = n * Ke.lobe, o = (e + Ke.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? Ke.side : Math.max(0, Ke.side + r - Math.sqrt(s * s - i * i));
}
function Wb(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => Ms(s - o / 2, o / 2, ke.capRy), far: (s, o) => Ms(s - o / 2, o / 2, ke.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => Ms(s - o / 2, o / 2, ke.pipeRx), far: (s, o) => Ms(s - o / 2, o / 2, ke.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Ve.headCy - Ve.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Ve.shoulderTop ? n / 2 - Ve.headR - 1 : o <= Ve.shoulderBottom ? n / 2 - Ve.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Ve.shoulderTop + Ve.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, sa(s, o) - 1), far: (s, o) => Math.max(0, sa(s, o) - 1), centre: (s) => (s + Ke.base) / 2 } : { near: (s) => Math.max(0, Fb(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Gb(t, e) {
  const n = t.width;
  return e ? () => [Ve.figureTop + Ve.portInset, Ve.shoulderBottom - Ve.portInset] : (s, o) => s === "near" ? [o / 2 - Ve.shoulderHalf + Ve.portInset, o / 2 + Ve.shoulderHalf - Ve.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function ll(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, yt(r, n));
  return s;
}
function Hb(t, e, n, s) {
  const o = ll(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: $n, nearEnd: $n, farStart: o > 0 ? ea : $s, farEnd: r ? $n : $s } : { nearStart: $n + Qi, nearEnd: o > 0 ? Math.max(ea, o - Tn.overhang + Qi) : $s, farStart: $n, farEnd: r ? $n : $s };
}
function Ub(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, yt(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, j.groupLabel));
  return Math.ceil(a + (i ? Io.mark : 0) + (r > 0 ? r + Io.badgeGap : 0) + Io.end);
}
function hl(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function Bb(t, e, n, s) {
  let o = 0;
  for (const r of hl(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const qs = " › ";
function Vb(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Xb(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, Lb(t, a.id, e)), a.type === "edge") {
      const c = Nb(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = Db(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: Zb,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = t.get(u)?.group ?? null, p = { id: u, width: d?.width ?? ke.minWidth, height: d?.height ?? ke.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = Wb(d, l), b = d.shape === "person" ? Gb(d, l) : void 0;
        return { ...p, reserve: Hb(t, d, l, e), ...m ? { attach: m } : {}, ...b ? { span: b } : {} };
      }),
      edges: c.edges.map((u) => t.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = r.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: qt.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((u) => ({ id: u, labelWidth: Ub(t, u, e) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function ul(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = Xb(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, b] of r) i.set(m, Ib(b));
  const a = i.get(dn(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, b, g, x, $) => {
    c.set(m, { key: m, owner: b, layout: g, x, y: $ });
    for (const [y, w] of g.nodes) l.set(y, { x: w.x + x, y: w.y + $, width: w.width, height: w.height });
    for (const [y, w] of g.groupParts) {
      const M = w.map((O) => ({ x: O.x + x, y: O.y + $, width: O.width, height: O.height }));
      d.set(y, M), l.set(y, gt(M));
    }
  };
  f(dn(null), null, a, 0, 0);
  const p = (m) => {
    const b = c.get(dn(m)), g = t.level(m);
    if (!(!b || !g))
      for (const x of g.nodes) {
        const $ = i.get(dn(x)), y = b.layout.nodes.get(x), w = s.get(x);
        if (!$ || !y || !w) continue;
        const M = { x: y.x + b.x, y: y.y + b.y, width: y.width, height: y.height }, S = t.ancestors(x).map((q) => t.get(q)?.label ?? q).join(qs), T = Math.max(1, ...hl(t, x).map((q) => Je(q, j.label, w.textWidth, e).length)), E = We.title + (T - 1) * j.frameTitle.line, R = j.frameTitle.size / j.label.size, P = (S ? e.width(S + qs, j.frameTitle) : 0) + w.textWidth * R, W = We.padX + We.statusGap + We.textGap + P + We.markGap + We.markRoom + ll(t, x, e) + We.badgeInset + We.endRoom, G = [];
        for (const q of g.edges) {
          const ee = t.get(q), _ = b.layout.edges.get(q);
          if (!ee?.ends || !_ || ee.ends[0] !== x && ee.ends[1] !== x) continue;
          const B = ee.ends[1] === x, ne = B ? ee.ends[0] : ee.ends[1], Q = B ? _.end : _.start, v = b.layout.nodes.get(ne), I = Vb(Q, y), D = I === "left" || I === "right" ? (v ? v.y + v.height / 2 : Q.y) * 1e3 + Q.y : (v ? v.x + v.width / 2 : Q.x) * 1e3 + Q.x;
          G.push({ edge: q, other: ne, side: I, incoming: B, order: D, label: o.get(q), nameWidth: Bb(t, ne, e, ns) });
        }
        const ue = /* @__PURE__ */ new Map();
        for (const q of G) ue.set(q.side, [...ue.get(q.side) ?? [], q]);
        for (const q of ue.values()) q.sort((ee, _) => ee.order - _.order || ee.edge.localeCompare(_.edge));
        const oe = (q, ee) => ee === "left" || ee === "right" ? Math.max(Ot.pitchSide, (q.label?.height ?? 0) + qt.labelGap + ns.line + Ot.pitchPad) : Math.max(q.nameWidth, 2 * ((q.label?.width ?? 0) + qt.labelGap)) + Ot.pitchEnd, te = (q) => (ue.get(q) ?? []).reduce((ee, _) => ee + oe(_, q), 0) + 2 * Ot.margin, ie = Math.max($.width, W, We.minWidth, te("top"), te("bottom")), ce = E + Math.max($.height, te("left"), te("right")), de = { x: M.x + M.width / 2 - ie / 2, y: M.y + M.height / 2 - ce / 2, width: ie, height: ce }, V = de.x + (ie - $.width) / 2, J = de.y + E + (ce - E - $.height) / 2, ve = [de];
        for (const [q, ee] of ue) {
          const _ = q === "left" || q === "right", B = ee.reduce((Q, v) => Q + oe(v, q), 0);
          let ne = _ ? de.y + E + (ce - E) / 2 - B / 2 : de.x + ie / 2 - B / 2;
          for (const Q of ee) {
            const v = oe(Q, q), I = ne + v / 2;
            ne += v;
            const D = Q.label?.width ?? 0, N = Q.label?.height ?? 0, U = Math.max(Ot.length, _ ? D + Ot.labelRoom : N + Ot.labelRoom), Z = q === "right" || q === "bottom" ? 1 : -1, H = _ ? { x: q === "right" ? de.x + ie : de.x, y: I } : { x: I, y: q === "bottom" ? de.y + ce : de.y }, re = _ ? { x: H.x + Z * U, y: I } : { x: I, y: H.y + Z * U }, he = Q.incoming ? re : H, Se = Q.incoming ? H : re, Re = { x: (he.x + Se.x) / 2, y: (he.y + Se.y) / 2 }, st = Se.x - he.x, Et = Se.y - he.y, Fe = Math.hypot(st, Et) || 1;
            let pe = null, Be = null;
            Q.label && (_ ? (pe = { x: Re.x - D / 2, y: Re.y - qt.labelGap - N, width: D, height: N }, Be = { ...pe, y: pe.y - Q.label.statusRoom }) : (pe = { x: Re.x + qt.labelGap, y: Re.y - N / 2, width: D, height: N }, Be = { ...pe, x: pe.x + Q.label.statusRoom }));
            const un = {
              segments: [[he, { x: he.x + st / 3, y: he.y + Et / 3 }, { x: he.x + 2 * st / 3, y: he.y + 2 * Et / 3 }, Se]],
              mid: Re,
              axis: _ ? "horizontal" : "vertical",
              label: pe,
              labelAside: Be,
              start: he,
              end: Se,
              endDirection: { x: st / Fe, y: Et / Fe }
            }, Gt = ns.line;
            let zt, at;
            if (_) {
              const xn = re.x + Z * Ot.nameGap;
              zt = { x: xn, y: I - Gt / 2, anchor: q === "right" ? "start" : "end" }, at = { x: q === "right" ? xn : xn - Q.nameWidth, y: I - Gt / 2, width: Q.nameWidth, height: Gt };
            } else {
              const xn = q === "bottom" ? re.y + Ot.nameGap : re.y - Ot.nameGap - Gt;
              zt = { x: I, y: xn, anchor: "middle" }, at = { x: I - Q.nameWidth / 2, y: xn, width: Q.nameWidth, height: Gt };
            }
            const Dn = gt([
              { x: Math.min(he.x, Se.x), y: Math.min(he.y, Se.y), width: Math.abs(st), height: Math.abs(Et) },
              at,
              ...Be ? [Be] : [],
              ...pe ? [pe] : []
            ]);
            ve.push(Dn);
            const th = { edge: Q.edge, owner: x, other: Q.other, side: q, route: un, name: zt, nameRect: at, bounds: Dn };
            let ds = u.get(Q.edge);
            ds || (ds = /* @__PURE__ */ new Map(), u.set(Q.edge, ds)), ds.set(x, th);
          }
        }
        h.set(x, { id: x, rect: de, title: E, prefix: S, bounds: gt(ve) }), f(dn(x), x, $, V, J), p(x);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const kt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, dl = 9, oa = 12, fl = 9, ra = { probe: 6 }, Qt = { node: 6, label: 3, glyph: fl }, ia = { node: 10, edge: 6 }, Hn = { body: 0.24, person: 0.4, labelPad: 2, reach: 600 }, Ut = 1e5;
function Yb(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = ke.capRy;
      return {
        body: `M0 ${k(o)}A${k(e / 2)} ${k(o)} 0 0 1 ${k(e)} ${k(o)}V${k(n - o)}A${k(e / 2)} ${k(o)} 0 0 1 0 ${k(n - o)}Z`,
        detail: `M0 ${k(o)}A${k(e / 2)} ${k(o)} 0 0 0 ${k(e)} ${k(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        open: { x: e - 2, y: n - o - 1 },
        ring: s
      };
    }
    case "pipe": {
      const o = ke.pipeRx;
      return {
        body: `M${k(o)} 0H${k(e - o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(e - o)} ${k(n)}H${k(o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(o)} 0Z`,
        detail: `M${k(e - o)} 0A${k(o)} ${k(n / 2)} 0 0 0 ${k(e - o)} ${k(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = Ve, r = e / 2, i = `M${k(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(r + o.headR)} ${o.headCy}Z`, a = k(r - o.shoulderHalf), c = k(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${k(r - o.curveCtrlX)} ${o.shoulderTop} ${k(r)} ${o.shoulderTop}C${k(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Ke, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${k(o.side)} ${k(n)}H${k(e - o.side)}A${k(r)} ${k(r)} 0 0 0 ${k(e - o.side)} ${k(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${k(c * o.bumpRadius)} ${k(c * o.bumpRadius)} 0 0 0 ${k(u)} ${k(o.base)}`;
      }
      return l += `A${k(r)} ${k(r)} 0 0 0 ${k(o.side)} ${k(n)}Z`, {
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
      const o = ke.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${k(e - o)}L${k(e)} ${k(o)}V${k(n - 4)}A4 4 0 0 1 ${k(e - 4)} ${k(n)}H4A4 4 0 0 1 0 ${k(n - 4)}Z`,
        detail: `M${k(e - o)} 0V${k(o)}H${k(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: Ye(0, 0, e, n, dl), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function Jb(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${k(s)} ${k(o)}) scale(${k(r)} ${k(i)}) translate(${k(-s)} ${k(-o)})` };
}
class Kb {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = Yb(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = z(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: rt(o.x, o.y) }, n);
    const l = z(e, "g", {}, this.root);
    this.rings = new Wt(e, l), this.fill = z(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = z(e, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = z(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = z(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: z(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? z(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = z(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = sl(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = z(e, "g", {}, this.root), this.labels = [0, 1].map(() => new it(e, this.labelGroup, "rv-label", j.label, i.measure)), a && (this.prefix = new it(e, this.root, "rv-frame-prefix", j.frameTitle, i.measure)), this.subGroup = z(e, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = rb(e), this.root.appendChild(this.open), F(this.open, "transform", rt(this.paths.open.x, this.paths.open.y))), this.mark = new bt(e, this.root, Dt, (u, d) => ({ element: rn(u, d), dots: [] })), a && (this.openMark = new bt(e, this.root, Dt, (u, d) => ({ element: rn(u, d), dots: [] }))), this.status = new bt(e, this.root, ln, (u, d) => d === "idle" ? null : ko(u, d)), this.badge = new Zn(e, this.root, i);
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
  lines(e, n) {
    if (e === null) return 0;
    const s = `${n ? "s" : "l"}:${e}`;
    let o = this.lineCache.get(s);
    return o === void 0 && (o = Je(e, n ? this.box.subStyle : j.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = al(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: He(0, n.x, e), y: He(0, n.y, e), width: He(this.rect.width, n.width, e), height: He(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o, r) {
    const i = vt(e), a = e.visible * i;
    if (K(this.root, a), a <= 0) return;
    const c = this.local ? ye(n) : 0, l = this.box.shape === "person" ? Hn.person : Hn.body;
    K(this.light, ye(r * (1 - c) * l / Math.max(i, 1e-3)));
    const h = this.box, u = tt(e.status, "off"), d = tt(e.status, "error"), f = tt(e.mark, "removed"), p = this.morphRect(c), m = Ye(p.x, p.y, p.width, p.height, He(dl, We.radius, c));
    if (this.openFill) {
      F(this.openFill, "d", m);
      for (const J of this.outlines) J.open && F(J.open, "d", m);
    }
    const b = c > 0 ? 1 : 0;
    K(this.fill, (1 - u) * (1 - b)), this.openFill && K(this.openFill, b), F(this.hatch, "d", c > 0.5 ? m : this.paths.body), K(this.hatch, d), this.detail && K(this.detail, 1 - c), Ce(e.mark).forEach(([J, ve], q) => {
      const ee = this.outlines[q];
      if (ee) {
        if (ee.mark !== J) {
          ee.mark = J;
          const _ = `rv-outline${J ? ` rv-m-${J}` : ""}`;
          F(ee.closed, "class", _), ee.open && F(ee.open, "class", _);
        }
        K(ee.closed, ve * (ee.open ? 1 - b : 1)), ee.open && K(ee.open, ve * b);
      }
    });
    const g = h.centred ? "middle" : "start";
    Ce(e.label).forEach(([J, ve], q) => {
      const ee = this.labels[q];
      ee && (ee.set(J, { x: 0, y: 0, anchor: g, width: h.textWidth, line: j.label.line }), ee.opacity(ve), ee.strike(f), ee.fill(u > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(u * 100)}%, var(--rv-text))` : null));
    });
    const x = this.textTop(e.label.to, e.sublabel.to), $ = h.textX + this.dx;
    let y = $, w = x, M = 1;
    const O = j.frameTitle.size / j.label.size, S = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * O, T = this.local, E = T ? T.y + We.title / 2 : 0, R = T ? T.x + We.padX + We.statusGap + We.textGap : 0, P = o ? `${o}${qs}` : "", W = P ? this.env.measure.width(P, j.frameTitle) : 0;
    if (T && this.frame) {
      const J = Math.max(1, this.lines(e.label.to, !1)), ve = R + W + (h.centred ? S / 2 : 0), q = T.y + (this.frame.title - J * j.label.line * O) / 2;
      y = He($, ve, c), w = He(x, q, c), M = He(1, O, c);
    }
    F(this.labelGroup, "transform", rt(y, w, M)), this.kind && (F(this.kind, "transform", rt($ - ke.glyph - ke.glyphGap, x + j.label.line / 2 - ke.glyph / 2)), K(this.kind, 1 - c));
    const G = x + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * j.label.line + ke.subGap);
    Ce(e.sublabel).forEach(([J, ve], q) => {
      const ee = this.subs[q];
      ee && (ee.set(J, { x: $, y: G, anchor: g, width: h.textWidth, line: h.subStyle.line }), ee.opacity(ve * (1 - c)));
    });
    const ue = ye(2 * c - 1);
    if (this.prefix && T && (this.prefix.set(P || null, { x: p.x + (R - T.x), y: p.y + (We.title - j.frameTitle.line) / 2, anchor: "start", width: 1e5, line: j.frameTitle.line }), this.prefix.opacity(ue)), this.rule && this.frame) {
      const J = p.y + this.frame.title;
      F(this.rule, "x1", p.x), F(this.rule, "x2", p.x + p.width), F(this.rule, "y1", J), F(this.rule, "y2", J), K(this.rule, ue);
    }
    const oe = this.paths;
    this.open && K(this.open, 1 - c);
    const te = T ? { x: T.x + We.padX + fl - 1, y: E } : oe.status;
    this.status.draw(e.status, { x: He(oe.status.x, te.x, c), y: He(oe.status.y, te.y, c), scale: 1 }, s);
    const ie = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, ce = h.centred ? y + ie / 2 : y + ie, de = ye(2 * c - 1);
    c > 0 && this.openMark ? (this.mark.draw(e.mark, { x: oe.mark.x, y: oe.mark.y, scale: 1 }, 0), K(this.mark.group, ye(1 - 2 * c)), this.openMark.draw(e.mark, { x: ce + We.markGap, y: w + j.label.line * M / 2, scale: 1 }, 0), K(this.openMark.group, de)) : (this.mark.draw(e.mark, { x: oe.mark.x, y: oe.mark.y, scale: 1 }, 0), K(this.mark.group, 1), this.openMark && K(this.openMark.group, 0));
    const V = T ? { x: T.x + T.width - We.badgeInset, y: E } : oe.badge;
    this.badge.draw(e.badge, { x: He(oe.badge.x, V.x, c), y: He(oe.badge.y, V.y, c), scale: 1, align: c > 0.5 ? "end" : oe.badgeAlign }), this.rings.draw(e.pulses, (J) => c > 0 ? { d: Ye(p.x - J, p.y - J, p.width + 2 * J, p.height + 2 * J, We.radius + J) } : Jb(oe, J));
  }
  hideRects() {
    const e = this.rect;
    if (this.box.shape !== "person") return [e];
    const n = this.paths.ring, s = Math.max(this.box.textWidth, n.width), o = this.box.textTop - Hn.labelPad;
    return [
      { x: e.x + n.x, y: e.y + n.y, width: n.width, height: n.height },
      { x: e.x + (e.width - s) / 2, y: e.y + o, width: s, height: e.height - o }
    ];
  }
  maskInto(e, n) {
    if (this.box.shape === "person") {
      for (const s of this.hideRects()) z(e, "rect", { ...s, fill: "black" }, n);
      return;
    }
    z(e, "path", { d: this.paths.body, transform: rt(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(e, n) {
    const s = this.hideRects(), o = (a) => s.some((c) => a.x >= c.x - 0.5 && a.x <= c.x + c.width + 0.5 && a.y >= c.y - 0.5 && a.y <= c.y + c.height + 0.5), r = (a) => ({ x: e.x + n.x * a, y: e.y + n.y * a });
    let i = 0;
    for (; i < Hn.labelPad * 4 && !o(r(i)); ) i += 1;
    for (; i < Hn.reach && o(r(i + 1)); ) i += 1;
    return i;
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = yt(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Qt.glyph, y: this.rect.y + n.y - Qt.glyph, width: 2 * Qt.glyph, height: 2 * Qt.glyph });
    return e;
  }
}
class qb {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = z(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Wt(e, z(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: oa };
      z(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: z(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new it(e, this.root, "rv-group-label", j.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: h, rings: a };
    }), this.mark = new bt(e, this.root, Dt, (i, a) => ({ element: rn(i, a), dots: [] })), this.badge = new Zn(e, this.root, r);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, kt.padX * 2 + this.titleWidth + 2 * kt.markGap), height: kt.height }));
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
    if (K(this.root, n), n <= 0) return;
    const s = tt(e.mark, "removed");
    for (const i of this.parts) {
      Ce(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, F(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), K(u.el, l));
      }), Ce(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: i.rect.x + kt.padX, y: i.rect.y + kt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * kt.padX), line: j.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Ye(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, oa + c) }));
    }
    const o = this.rect, r = o.y + kt.top + j.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + kt.padX + this.titleWidth + kt.markGap, y: r, scale: kt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - kt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class Qb {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new Nr(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new it(e, this.line.extra, "rv-stub-name", ns, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: ns.line });
  }
}
class ey {
  constructor(e, n, s) {
    this.env = s, this.holder = z(e, "g", {}, n), this.root = z(e, "g", { class: "rv-packet" }, this.holder), this.halo = z(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = z(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = z(e, "path", { class: "rv-packet-cross" }, this.root), this.text = z(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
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
  hideIn(e, n, s, o) {
    if (this.maskKey === e) return;
    this.maskKey = e;
    const r = this.holder.ownerDocument;
    this.mask?.remove();
    const i = z(r, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -Ut, y: -Ut, width: 2 * Ut, height: 2 * Ut }, n);
    z(r, "rect", { x: -Ut, y: -Ut, width: 2 * Ut, height: 2 * Ut, fill: "white" }, i);
    for (const a of o) a.maskInto(r, i);
    this.mask = i, F(this.holder, "mask", `url(#${s})`);
  }
  hide() {
    K(this.root, 0), this.clearMask(), F(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, F(this.holder, "mask", null));
  }
  setup(e, n) {
    if (this.tone === e && this.label === n) return;
    this.tone = e, this.label = n, F(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? Xe.errorRoom : 0, o = Xe.height, r = Zr(n, e, this.env.measure);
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
    if (F(this.shape, "d", c), F(this.halo, "d", c), F(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      F(this.cross, "d", `M${k(l - 2.6)} -2.6L${k(l + 2.6)} 2.6M${k(l + 2.6)} -2.6L${k(l - 2.6)} 2.6`), K(this.cross, 1);
    } else K(this.cross, 0);
  }
}
class ty {
  constructor(e, n, s, o) {
    this.owner = s, this.index = o, this.root = z(e, "g", { class: "rv-level" }, n), this.groups = z(e, "g", {}, this.root), this.edges = z(e, "g", {}, this.root), this.nodes = z(e, "g", {}, this.root), this.frames = z(e, "g", {}, this.root), this.stubs = z(e, "g", {}, this.root), this.packets = z(e, "g", {}, this.root);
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
function Ss(t) {
  return Number(t.slice(t.indexOf(":") + 1));
}
class ny {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = na(n.aspect), this.layout = ul(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-flow" });
    const o = z(s, "defs", {}, this.element);
    this.defs = o;
    const r = `${n.idPrefix}-hatch`;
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
  defs;
  tracks = /* @__PURE__ */ new Map();
  obstacleCache = /* @__PURE__ */ new Map();
  zoom = NaN;
  buildLevel(e, n) {
    const s = this.model.level(e);
    if (!s) return;
    const o = this.env.document, r = new ty(o, this.content, e, this.levels.size);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new qb(o, r.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !i) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Nr(o, r.edges, c, ub(l, i.x, i.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, b] of f) p.set(m, new Qb(o, r.stubs, b, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new Kb(o, u ? r.frames : r.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return na(e) === this.aspect;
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
    const o = Lt(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Te(a, ia.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && ts(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return Te(gt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), ia.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = Lt(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: gt(o), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = this.state(n.step), r = Lt(o.lasting);
    if (s.type === "edge") {
      if (r !== null && ts(this.model, e, o.lasting)) {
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
    const s = this.state(e), o = Lt(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(Te(l.rect, Qt.node));
      const u = l.badgeRect(h?.badge ?? null);
      u && r.push(Te(u, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && ts(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && r.push(Te(f, Qt.label)), r.push(Te(d.stub.nameRect, Qt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const u = l.labelRect(h);
      u && r.push(Te(u, Qt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = Zr(c.label, c.tone, this.env.measure), h = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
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
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(r, null), null;
      const m = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), b = new cs(m), g = b.length, x = (M, O) => {
        const S = b.at(M / Math.max(1, g)).point, T = b.at(O / Math.max(1, g)).point, E = Math.hypot(T.x - S.x, T.y - S.y) || 1;
        return { x: (T.x - S.x) / E, y: (T.y - S.y) / E };
      }, $ = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (c / 2) + Xe.clear;
      let y = $(x(0, Math.min(g, ra.probe))), w = g - $(x(g, Math.max(0, g - ra.probe)));
      w < y && (y = g / 2, w = g / 2), i.push({ line: b, lo: y, hi: w, start: a }), a += w - y;
    }
    const l = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(l)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const u = qg({
      path: l,
      lines: i.map((f) => f.line.points),
      width: o,
      height: c,
      room: (f, p, m) => this.nodes.get(f)?.room(p, m) ?? 0
    }), d = { hops: i, total: a, width: o, passage: u, nodes: h };
    return this.tracks.set(r, d), d;
  }
  placePacket(e, n) {
    const s = e.hops[e.hops.length - 1];
    if (!s) return null;
    if (n.still || !e.passage) {
      const r = s.hi;
      return { point: s.line.at(s.line.length > 0 ? r / s.line.length : 0).point, opacity: n.opacity, lights: /* @__PURE__ */ new Map() };
    }
    const o = eb(e.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(e, n) {
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(qs);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, F(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [i, a] of this.groups) {
      const c = e.objects.get(i);
      c && a.draw(c);
    }
    for (const [i, a] of this.edges) {
      const c = e.objects.get(i);
      if (!c) continue;
      const l = e.forms.get(i);
      a.draw(c, e.highlight.get(i) ?? 0, l ? l.line : 1);
      const h = this.stubs.get(i);
      if (h)
        for (const [u, d] of h) {
          const f = d.stub.other;
          d.draw(c, l?.stubs.get(u) ?? 0, e.objects.get(f)?.label.to ?? this.model.get(f)?.label ?? f);
        }
    }
    const s = /* @__PURE__ */ new Map(), o = [], r = /* @__PURE__ */ new Set();
    for (const i of [...e.packets, ...e.landings]) {
      const a = this.levels.get(i.level);
      if (!a) continue;
      let c = a.packetViews.get(i.key);
      if (!c) {
        c = new ey(this.env.document, a.packets, this.env);
        const u = Ss(i.key), d = [...a.packetViews].filter(([f]) => Ss(f) > u).sort((f, p) => Ss(f[0]) - Ss(p[0]))[0];
        d && a.packets.insertBefore(c.holder, d[1].holder), a.packetViews.set(i.key, c);
      }
      c.setup(i.tone, i.label);
      const l = this.trackFor(e.step, i.key, i.hops, c.width), h = l ? this.placePacket(l, i) : null;
      if (!(!l || !h)) {
        for (const [u, d] of h.lights) s.set(u, Math.max(s.get(u) ?? 0, d));
        h.opacity <= 0 || (i.still ? c.clearMask() : c.hideIn(`${String(e.step)}|${i.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${i.key.replace(/[^\w-]/g, "-")}`, l.nodes), o.push({ view: c, point: h.point, opacity: h.opacity }));
      }
    }
    for (const [i, a] of this.nodes) {
      const c = e.objects.get(i);
      c && a.draw(c, e.open.get(i) ?? 0, e.busyPhase, a.frame ? this.prefixOf(i, e) : "", s.get(i) ?? 0);
    }
    for (const [i, a] of this.levels)
      i !== null && F(a.root, "visibility", (e.open.get(i) ?? 0) > 0 ? null : "hidden");
    for (const { view: i, point: a, opacity: c } of o)
      F(i.holder, "visibility", null), F(i.root, "transform", rt(a.x, a.y)), K(i.root, c), r.add(i);
    for (const i of this.levels.values()) for (const a of i.packetViews.values()) r.has(a) || a.hide();
  }
  destroy() {
    this.element.remove();
  }
}
class sy {
  constructor(e) {
    this.scene = e, this.model = new Lr(e), this.machine = new hn(this.model.index, e.steps, Kc(this.model));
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
    return e < 0 ? Hi(this.model, this.machine, -1, 0, o, !1) : tb(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Hi(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new ny(this, e);
  }
}
const Ie = {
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
function pl(t) {
  return Math.max(Ie.titleMin, Math.min(Ie.titleMax, t * Ie.titleShare - Ie.titleX));
}
function oy(t, e, n) {
  return Je(t, j.title, pl(e), n).length * j.title.line;
}
function ls(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, oy(o, e, n));
  return s > 0 ? Math.max(0, Ie.titleY + s + Ie.titleGap - ae.pad / 2) : 0;
}
const Un = /* @__PURE__ */ new Map(), ry = 64;
function iy(t) {
  const e = JSON.stringify(t), n = Un.get(e);
  if (n) return n;
  const s = ay(t);
  if (Un.size >= ry) {
    const o = Un.keys().next().value;
    o !== void 0 && Un.delete(o);
  }
  return Un.set(e, s), s;
}
function aa(t, e, n) {
  const s = ae.minText / cl;
  return {
    width: (t * s + 2 * ae.pad) / ae.width * qe.width,
    height: (e * s + 2 * ae.pad + n) / ae.height * qe.height
  };
}
function ay(t) {
  const e = new Lr(t), n = ul(e, Js, ir), s = ls(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ae.width, Js), o = (d) => Math.max(d.width / qe.width, d.height / qe.height);
  let r = aa(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = aa(f.bounds.width, f.bounds.height, s);
    o(p) > o(r) && (r = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${be(c)})` : "", u = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: r.width,
    height: r.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function as(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function cy(t) {
  return as({ ...t, id: t.id ?? dg(t.from, t.to), style: t.style ?? "sync" });
}
function ly(t) {
  return as({ ...t });
}
function hy(t) {
  const { inside: e, ...n } = t, s = as({ ...n });
  return e && (s.inside = ml(e)), s;
}
function ml(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(hy),
    edges: (t.edges ?? []).map(cy),
    groups: (t.groups ?? []).map(ly)
  };
}
function uy(t) {
  const { send: e, ...n } = t, s = as({ ...n });
  return e && (s.send = e.map((o) => as({ ...o, tone: o.tone ?? "request" }))), s;
}
function dy(t) {
  const e = ml(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(uy)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const gl = [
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
], fy = ["sync", "async", "data"], bl = ["right", "down"], py = ["request", "response", "event", "data", "error"], yl = je({
  id: nt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: ct,
  to: ct,
  label: _t.optional(),
  style: xt(fy).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: wn().optional(),
  ...St
}), vl = je({
  id: nt,
  label: _t,
  hidden: wn().optional(),
  ...St
}), wl = je({
  id: nt,
  kind: xt(gl),
  label: _t,
  sublabel: go.optional(),
  group: nt.optional().describe("Id of a group on the same level"),
  hidden: wn().optional(),
  get inside() {
    return my.optional();
  },
  ...St
}), my = je({
  direction: xt(bl).optional(),
  get nodes() {
    return Me(wl).min(1).max(X.nodesPerLevel.hard);
  },
  edges: Me(yl).max(X.edgesPerLevel.hard).optional(),
  groups: Me(vl).max(X.groupsPerLevel.hard).optional()
}), gy = je({
  path: Me(ct).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ge().min(1).max(X.packetLabel.hard).optional(),
  tone: xt(py).optional(),
  with: jn("previous").optional().describe("Start together with the packet before it")
}), by = {
  direction: xt(bl).optional(),
  nodes: Me(wl).min(1).max(X.nodesPerLevel.hard),
  edges: Me(yl).max(X.edgesPerLevel.hard).optional(),
  groups: Me(vl).max(X.groupsPerLevel.hard).optional()
}, yy = {
  send: Me(gy).max(X.packetsPerStep.hard).optional(),
  open: Ge().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, vy = bo("flow", by, yy), wy = 3, xy = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${wy * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${j.packet.size}px; font-weight: ${j.packet.weight}; }
`, ky = vo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: vy,
  css: xy,
  normalise: dy,
  check: (t, e, n) => {
    Bg(t, e, n);
  },
  size: (t) => iy(t),
  engine: (t) => new sy(t)
}), $y = [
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
], My = [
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
], Sy = 0.63;
function ca(t) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of t) {
    for (const r of o) e.set(r, s);
    n = Math.max(n, s);
  }
  return { widths: e, widest: n };
}
const la = { regular: ca($y), bold: ca(My) }, ha = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * Sy;
    const { widths: n, widest: s } = e.weight >= 600 ? la.bold : la.regular;
    let o = 0;
    for (const r of t) o += n.get(r) ?? s;
    return o * e.size;
  }
}, we = {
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
}, xl = {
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
}, ar = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function _y(t) {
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
const kl = {
  normal: { minWidth: we.minWidth, maxText: we.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, Ey = 9;
function zy(t, e) {
  const n = Ey + we.badgeGap;
  switch (t) {
    case "cylinder":
      return e - 8 + 2 + n;
    case "pipe":
      return e - 4.4 + we.pipeRx * 0.7 + n;
    case "person":
      return 2 * (e + xl.badgeDx - 16);
    case "cloud":
      return e + ar.side - 8 + ar.side + 8 + n;
    case "page":
      return e + we.fold - 8 + n;
    default:
      return e - 8 + n;
  }
}
function Oy(t, e, n, s = kl.normal, o = []) {
  const r = _y(t);
  let i = 0, a = 1;
  for (const $ of e) {
    let y = Je($, j.label, s.maxText, n);
    for (let w = 1; y.length > we.maxLines && w <= we.widen; w++) y = Je($, j.label, s.maxText * (1 + w / we.widen), n);
    a = Math.max(a, y.length), i = Math.max(i, Ft(y, j.label, n));
  }
  i = Math.ceil(i);
  const c = a * j.label.line, l = r !== "person", h = l ? we.glyph + we.glyphGap : 0;
  let u = we.padX, d = we.padX, f = we.padY, p = we.padY;
  r === "cylinder" ? (f = we.capRy * 2 + 7, p = 9) : r === "pipe" ? (u = we.pipeRx * 2 + 6, d = we.pipeRx + 12) : r === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : r === "page" ? d = we.padX + 4 : r === "person" && (f = 8 + we.figure + 6, p = 6, u = 8, d = 8);
  const m = Math.max(0, ...o.map(($) => yt($, n)));
  m > 0 && (r === "box" || r === "page") && (f = Math.max(f, we.badgeClear)), m > 0 && r === "pipe" && (f = Math.max(f, we.pipeBadgeClear));
  let b = u + h + i + d, g = f + c + p;
  r === "person" ? b = Math.max(b, we.personWidth) : b = Math.max(b, s.minWidth), m > 0 && (b = Math.max(b, Math.ceil(zy(r, m)))), r !== "person" && (g = Math.max(g, we.minHeight + (r === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, g = Math.ceil(g / 2) * 2;
  const x = r === "person" ? (b - i) / 2 : u + (b - u - d - h - i) / 2;
  return {
    shape: r,
    kind: t,
    width: b,
    height: g,
    glyph: l,
    textX: r === "person" ? b / 2 : x + h,
    textTop: f,
    textBottom: g - p,
    textWidth: i,
    centred: r === "person"
  };
}
function Ty(t) {
  const e = t.width, n = t.height, s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = we.capRy;
      return {
        body: `M0 ${k(o)}A${k(e / 2)} ${k(o)} 0 0 1 ${k(e)} ${k(o)}V${k(n - o)}A${k(e / 2)} ${k(o)} 0 0 1 0 ${k(n - o)}Z`,
        detail: `M0 ${k(o)}A${k(e / 2)} ${k(o)} 0 0 0 ${k(e)} ${k(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        ring: s
      };
    }
    case "pipe": {
      const o = we.pipeRx;
      return {
        body: `M${k(o)} 0H${k(e - o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(e - o)} ${k(n)}H${k(o)}A${k(o)} ${k(n / 2)} 0 0 1 ${k(o)} 0Z`,
        detail: `M${k(e - o)} 0A${k(o)} ${k(n / 2)} 0 0 0 ${k(e - o)} ${k(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "person": {
      const o = xl, r = e / 2, i = `M${k(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${k(r + o.headR)} ${o.headCy}Z`, a = k(r - o.shoulderHalf), c = k(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${k(r - o.curveCtrlX)} ${o.shoulderTop} ${k(r)} ${o.shoulderTop}C${k(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = ar, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${k(o.side)} ${k(n)}H${k(e - o.side)}A${k(r)} ${k(r)} 0 0 0 ${k(e - o.side)} ${k(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${k(c * o.bumpRadius)} ${k(c * o.bumpRadius)} 0 0 0 ${k(u)} ${k(o.base)}`;
      }
      return l += `A${k(r)} ${k(r)} 0 0 0 ${k(o.side)} ${k(n)}Z`, {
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
      const o = we.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${k(e - o)}L${k(e)} ${k(o)}V${k(n - 4)}A4 4 0 0 1 ${k(e - 4)} ${k(n)}H4A4 4 0 0 1 0 ${k(n - 4)}Z`,
        detail: `M${k(e - o)} 0V${k(o)}H${k(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    default:
      return { body: Ye(0, 0, e, n, we.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Cs = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Ne = {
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
}, Ay = [60, 80, 110, 150, 200, 260], _s = 10, Ry = Math.min(j.label.size, j.edgeLabel.size), Qs = ae.minText / Ry, ua = 1.25, cr = 16 / 9, Py = 0.95, Iy = 0.99;
function da(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / cr) / Math.log(ua));
  return cr * ua ** Math.max(-8, Math.min(8, e));
}
function $l(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function Cy(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function jy(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function Ly(t, e, n, s) {
  let o = 0, r = 1;
  for (const c of $l(t, e)) {
    const l = Je(c, j.edgeLabel, n, s);
    r = Math.max(r, l.length), o = Math.max(o, Ft(l, j.edgeLabel, s));
  }
  const i = Cy(t, e) ? Ne.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * j.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: jy(t, e) ? Ne.statusRoom : 0 };
}
function Es(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function fa(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function pa(t, e) {
  return Ne.loopWidth + Ne.loopLabelGap + t.statusRoom + t.width + e;
}
function Ny(t, e) {
  return t ? Math.max(Ne.loopHeight, e.height) : e.statusRoom + e.height + Ne.labelGap;
}
const Zy = [
  { name: "narrow", gap: Cs.narrowGap, pad: Ne.narrowPad },
  { name: "compact", gap: Cs.compactGap, pad: Ne.pad },
  { name: "normal", gap: Cs.gap, pad: Ne.pad }
];
function ma(t, e) {
  const n = /* @__PURE__ */ new Set();
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Dy(t, e, n, s, o) {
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
function Fy(t, e, n, s, o) {
  const r = t.scene, i = kl[s.name], a = s.pad, c = r.participants.map((E) => Oy(E.kind, $l(t, E.id), e, i, ma(t, E.id))), l = new Map(r.messages.map((E) => [E.id, Ly(t, E.id, n, e)])), h = /* @__PURE__ */ new Map();
  r.participants.forEach((E, R) => {
    h.has(E.id) || h.set(E.id, R);
  });
  const u = c.length, d = r.participants.map((E) => ma(t, E.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (E, R) => ((c[R]?.width ?? 0) + (c[R + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[R] ? Cs.badgeClear : 0)), p = new Array(u).fill(0);
  for (const E of r.messages) {
    const R = h.get(E.from), P = l.get(E.id);
    if (R === void 0 || !P || E.from !== E.to) continue;
    const W = pa(P, a);
    R + 1 < u && (f[R] = Math.max(f[R] ?? 0, W)), p[R] = Math.max(p[R] ?? 0, W);
  }
  const m = Dy(t, l, h, f, a), b = [];
  for (let E = 0; E < u; E++) b.push(E === 0 ? (c[0]?.width ?? 0) / 2 : (b[E - 1] ?? 0) + (f[E - 1] ?? 0));
  const g = Math.max(0, ...c.map((E) => E.height)), x = /* @__PURE__ */ new Map();
  r.participants.forEach((E, R) => {
    const P = c[R];
    if (!P || x.has(E.id)) return;
    const W = b[R] ?? 0, G = { x: W - P.width / 2, y: g - P.height, width: P.width, height: P.height };
    x.set(E.id, { box: P, rect: G, x: W, lifeline: { top: g, bottom: g } });
  });
  let $ = g + Ne.firstGap;
  const y = /* @__PURE__ */ new Map();
  let w = g;
  for (const E of r.messages) {
    const R = l.get(E.id), P = h.get(E.from), W = h.get(E.to);
    if (!R || P === void 0 || W === void 0 || y.has(E.id)) continue;
    const G = b[P] ?? 0, ue = b[W] ?? 0, oe = Ny(P === W, R);
    if (P === W) {
      const te = $ + (oe - Ne.loopHeight) / 2, ie = te + Ne.loopHeight, ce = G + Ne.loopWidth, de = Ne.corner, V = [
        Es({ x: G, y: te }, { x: ce - de, y: te }),
        fa({ x: ce - de, y: te }, { x: ce, y: te }, { x: ce, y: te + de }),
        Es({ x: ce, y: te + de }, { x: ce, y: ie - de }),
        fa({ x: ce, y: ie - de }, { x: ce, y: ie }, { x: ce - de, y: ie }),
        Es({ x: ce - de, y: ie }, { x: G, y: ie })
      ], J = { x: ce + Ne.loopLabelGap, y: te + Ne.loopHeight / 2 - R.height / 2, width: R.width, height: R.height };
      y.set(E.id, {
        id: E.id,
        self: !0,
        from: G,
        to: G,
        gap: P + 1 < u ? P : null,
        y: te,
        route: {
          segments: V,
          mid: { x: ce, y: (te + ie) / 2 },
          axis: "vertical",
          label: J,
          labelAside: { ...J, x: J.x + R.statusRoom },
          end: { x: G, y: ie },
          endDirection: { x: -1, y: 0 },
          start: { x: G, y: te }
        },
        label: R,
        band: { x: G, y: Math.min(te, J.y), width: pa(R, a), height: Math.max(ie, J.y + J.height) - Math.min(te, J.y) }
      }), w = Math.max(ie, J.y + J.height);
    } else {
      const te = $ + oe, ie = m.get(E.id) ?? Math.min(P, W), ce = { x: ((b[ie] ?? G) + (b[ie + 1] ?? ue)) / 2, y: te }, de = { x: ce.x - R.width / 2, y: te - Ne.labelGap - R.height, width: R.width, height: R.height };
      y.set(E.id, {
        id: E.id,
        self: !1,
        from: G,
        to: ue,
        gap: ie,
        y: te,
        route: {
          segments: [Es({ x: G, y: te }, { x: ue, y: te })],
          mid: ce,
          axis: "horizontal",
          label: de,
          labelAside: { ...de, y: de.y - R.statusRoom },
          end: { x: ue, y: te },
          endDirection: { x: Math.sign(ue - G), y: 0 },
          start: { x: G, y: te }
        },
        label: R,
        band: { x: Math.min(G, ue), y: $, width: Math.abs(ue - G), height: oe }
      }), w = te;
    }
    $ += oe + Ne.rowGap;
  }
  const M = y.size > 0 ? w + Ne.lastGap : g + Ne.emptyLifeline;
  for (const E of x.values()) E.lifeline = { top: E.rect.y + E.rect.height, bottom: M };
  let O = 1 / 0, S = -1 / 0;
  for (const E of x.values())
    O = Math.min(O, E.rect.x), S = Math.max(S, E.rect.x + E.rect.width);
  p.forEach((E, R) => {
    E > 0 && (S = Math.max(S, (b[R] ?? 0) + E));
  }), Number.isFinite(O) || (O = 0, S = 0);
  const T = { x: O - _s, y: -_s, width: S - O + 2 * _s, height: M + _s };
  return { width: T.width, height: T.height, layout: { aspect: o, wrap: n, style: s.name, heads: x, messages: y, top: T } };
}
function Wy(t, e, n) {
  const s = n >= ae.width / ae.height, o = s ? ae.width : ae.height * n, r = s ? ae.width / n : ae.height;
  return Math.min(ae.maxScale, (o - 2 * ae.pad) / Math.max(1, t), (r - 2 * ae.pad) / Math.max(1, e));
}
function Ml(t, e, n) {
  const s = Zy.flatMap((c) => Ay.map((l) => Fy(t, e, l, c, n))), o = s.map((c) => Wy(c.width, c.height, n)), r = Math.max(...o), i = r >= Qs ? Math.max(Qs, r * Py) : r * Iy;
  let a = s[0];
  return s.forEach((c, l) => {
    (o[l] ?? 0) >= i && (a = c);
  }), a.layout;
}
const Gy = [
  { name: "participant", line: !1, hideable: !0, patch: { status: ln, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Pr, badge: !1, label: !0, sublabel: !1 } }
];
class Dr {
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
  index = new xo(Gy);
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
const Bn = /* @__PURE__ */ new Map(), Hy = 64;
function Uy(t, e, n) {
  return {
    width: (t * Qs + 2 * ae.pad) / ae.width * qe.width,
    height: (e * Qs + 2 * ae.pad + n) / ae.height * qe.height
  };
}
function By(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${be(e)})` : "";
}
function Vy(t) {
  const e = new Dr(t), n = Ml(e, ha, cr), s = ls(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ae.width, ha), o = Uy(n.top.width, n.top.height, s), r = By(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function Xy(t) {
  const e = JSON.stringify(t), n = Bn.get(e);
  if (n) return n;
  const s = Vy(t);
  if (Bn.size >= Hy) {
    const o = Bn.keys().next().value;
    o !== void 0 && Bn.delete(o);
  }
  return Bn.set(e, s), s;
}
const Yy = gl, Jy = ["sync", "async", "reply"], lr = ["start", "end"], eo = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, Ky = je({
  id: nt,
  kind: xt(Yy),
  label: _t,
  hidden: wn().optional(),
  ...St
}), qy = je({
  id: nt,
  from: ct.describe("Id of the participant that sends the message"),
  to: ct.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: _t,
  style: xt(Jy).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...St
}), Qy = {
  participants: Me(Ky).min(1).max(eo.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: Me(qy).max(eo.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, ev = {
  at: Ge().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, tv = bo("sequence", Qy, ev);
function ga(t, e) {
  return { at: e, reached: t.reach(e) };
}
function nv(t, e, n) {
  return t.messages.filter((s) => {
    const o = t.rowOf(s);
    return o >= e.reached && o < n.reached;
  });
}
function sv(t, e) {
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
  const a = i.size > 0 ? `show the ${i.size === 1 ? "participant" : "participants"} ${be([...i])} with "show"` : "";
  if (r) return a || void 0;
  const c = `move the cursor to it with "at": ${A(e)}`, l = [...new Set(n.ends)].filter((h) => t.get(h)?.hidden === !0);
  return l.length > 0 ? `${c} and show ${be(l)} with "show"` : c;
}
function Sl(t) {
  return {
    initial: () => ga(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : ga(t, n.at),
    moment: () => null,
    gate: (e, n) => !t.isMessage(e) || t.rowOf(e) < n.reached,
    gateReason: (e, n) => {
      if (!(!t.isMessage(e) || t.rowOf(e) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${A(n.lasting.at)})`;
    },
    gateHint: (e) => sv(t, e),
    nameable: (e, n) => {
      if (!(n !== "show" && n !== "hide" || !t.isMessage(e)))
        return {
          message: `${A(e)} is a message, which ${A(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${A(e)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (e, n) => {
      const { prev: s, cur: o } = e;
      return nv(t, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
        id: `message:${r}`,
        kind: "message",
        targets: [r],
        stepOrder: n.at === r ? 0 : 1 / 0,
        sceneOrder: t.index.order(r),
        timing: { at: "message", duration: _e.message, arrives: r }
      }));
    }
  };
}
const ba = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function ov(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, e.error(["messages", i, "hidden"], ba.message, ba.hint);
    const { hidden: a, ...c } = r;
    return c;
  });
  return s ? { ...t, messages: o } : t;
}
function rv(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${A(o.id)} is already used at ${tn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Kt(n, ["participants"], e.participants.length, eo.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Kt(n, ["messages"], e.messages.length, eo.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), e.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = e.participants.map((o) => o.id);
  e.participants.forEach((o, r) => mt(n, ["participants", r], o)), e.messages.forEach((o, r) => {
    const i = ["messages", r];
    mt(n, i, o), lr.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${A(o.id)}: "at": ${A(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${A(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${A(c)} is ${bn(l.type)}, not a participant.`, `"from" and "to" name participants: ${be(s)}.`) : n.error([...i, a], `No participant with id ${A(c)}.`, et(c, s) ?? `Participants: ${be(s)}.`);
    }
  });
}
class iv {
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
    if (lr.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${be(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = et(n, [...lr, ...o]);
      s.error(e, `No message with id ${A(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${A(n)} is ${bn(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${A(n)}: ${be(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function av(t, e) {
  const n = e.sink, s = new Dr(t);
  rv(s, t, n), Ze(n, ["title"], t.title, X.sceneTitle, "The title"), Ze(n, ["summary"], t.summary, X.summary, "The summary"), wo(n, t.steps.length, e.inDeck);
  const o = new hn(s.index, t.steps, Sl(s)), r = new iv(s, o.refs(n));
  return t.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function cv(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function lv(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, o, r, (l, h) => h ? Qe(o.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const l of t.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, Pt(Qe(h, i))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: cv(e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: c,
    busyPhase: jr(i, r)
  };
}
function ya(t, e, n, s, o) {
  const r = t.settled(e, n, s, o);
  return { common: r.common, step: e, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const hv = 9, zn = { head: 6, label: 3, glyph: hv }, va = { head: 10, message: 6 }, Tt = { side: 22, above: 34, below: 26 };
function uv(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${k(s)} ${k(o)}) scale(${k(r)} ${k(i)}) translate(${k(-s)} ${k(-o)})` };
}
function dv(t, e) {
  const n = { x: t.x - e.x * ($e.length + $e.back), y: t.y - e.y * ($e.length + $e.back) }, s = { x: t.x - e.x * ($e.length + 1), y: t.y - e.y * ($e.length + 1) }, o = { x: -e.y, y: e.x }, r = { x: n.x + o.x * $e.half, y: n.y + o.y * $e.half }, i = { x: n.x - o.x * $e.half, y: n.y - o.y * $e.half };
  return `M${k(r.x)} ${k(r.y)}L${k(t.x)} ${k(t.y)}L${k(i.x)} ${k(i.y)}M${k(s.x)} ${k(s.y)}L${k(t.x)} ${k(t.y)}`;
}
class fv {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: c, rect: l } = r;
    this.paths = Ty(c), this.lifeline = z(e, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = z(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: rt(l.x, l.y) }, n), this.rings = new Wt(e, z(e, "g", {}, this.root)), this.fill = z(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && z(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: z(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = sl(e, c.kind), this.root.appendChild(this.kind));
    const h = z(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, h, "rv-label", j.label, i.measure)), this.mark = new bt(e, this.root, Dt, (u, d) => ({ element: rn(u, d), dots: [] })), this.status = new bt(e, this.root, ln, (u, d) => d === "idle" ? null : ko(u, d)), this.badge = new Zn(e, this.root, i);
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
    return n === void 0 && (n = Je(e, j.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * vt(e);
    if (K(this.root, s), K(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = tt(e.status, "off"), i = tt(e.status, "error"), a = tt(e.mark, "removed");
    K(this.fill, 1 - r), K(this.hatch, i), Ce(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, F(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), K(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * j.label.line, l = o.textTop + (o.textBottom - o.textTop - c) / 2, h = o.centred ? "middle" : "start";
    Ce(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: j.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && F(this.kind, "transform", rt(o.textX - we.glyph - we.glyphGap, l + j.label.line / 2 - we.glyph / 2));
    const u = this.paths;
    this.status.draw(e.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(e.pulses, (d) => uv(u, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = yt(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((e) => ({ x: this.rect.x + e.x - zn.glyph, y: this.rect.y + e.y - zn.glyph, width: 2 * zn.glyph, height: 2 * zn.glyph }));
  }
  lifelinePoints() {
    const { x: e, lifeline: n } = this.placed;
    return [
      { x: e, y: n.top },
      { x: e, y: n.bottom }
    ];
  }
}
class pv {
  constructor(e, n, s, o, r, i) {
    if (this.placed = s, this.line = new Nr(e, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = dv(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) F(l, "d", c);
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
        F(this.clip, "x", o.x - Tt.side), F(this.clip, "width", o.width + 2 * Tt.side), F(this.clip, "y", o.y - Tt.side), F(this.clip, "height", Math.max(0, Tt.side + e * (o.height + Tt.side)));
      } else {
        const o = s.to >= s.from, r = s.from + e * (s.to - s.from), i = o ? s.from - Tt.side : r, a = o ? r : s.from + Tt.side;
        F(this.clip, "x", i), F(this.clip, "width", Math.max(0, a - i)), F(this.clip, "y", s.band.y - Tt.above), F(this.clip, "height", s.band.height + Tt.above + Tt.below);
      }
    }
    n !== this.clipped && (this.clipped = n, F(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(e, n) {
    this.setClip(n), this.line.draw(e, 0);
  }
}
class mv {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = da(n.aspect), this.layout = Ml(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-sequence" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", { class: "rv-lifelines" }, this.content), a = z(s, "g", { class: "rv-messages" }, this.content), c = z(s, "g", { class: "rv-participants" }, this.content);
    for (const l of this.model.participants) {
      const h = this.layout.heads.get(l);
      h && this.heads.set(l, new fv(s, c, i, l, h, n, `url(#${r})`));
    }
    this.model.messages.forEach((l, h) => {
      const u = this.layout.messages.get(l), d = this.model.get(l);
      !u || !d || this.messages.set(l, new pv(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return da(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e) {
    const n = this.messages.get(e);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return Te(gt([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), va.message);
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(e);
        return s ? Te(s.rect, va.head) : void 0;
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
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: gt(s), scale: 1 };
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
      o.push(Te(c.rect, zn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Te(l, 2)), o.push(...c.cornerRects()), r.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(Te(l, zn.label)), r.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, F(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class gv {
  constructor(e) {
    this.scene = e, this.model = new Dr(e), this.machine = new hn(this.model.index, e.steps, Sl(this.model));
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
    return e < 0 ? ya(this.machine, -1, 0, o, !1) : lv(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return ya(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new mv(this, e);
  }
}
function Co(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function bv(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => Co({ ...n })),
    messages: t.messages.map((n) => Co({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => Co({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const yv = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, wa = vo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: tv,
  css: yv,
  normalise: bv,
  check: (t, e, n) => {
    av(e, n);
  },
  size: (t) => Xy(t),
  engine: (t) => new gv(t)
}), vv = {
  ...wa,
  validate(t, e) {
    const n = e.sink.errors.length, s = ov(t, e.sink), o = wa.validate(s, e);
    return e.sink.errors.length > n ? void 0 : o;
  }
}, Ue = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, lt = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, me = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, le = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, hr = { turn: 20, radius: 8 }, xa = { keep: 0.8, tie: 1.02 }, wv = Math.min(j.label.size, j.groupLabel.size, j.packet.size), ur = ae.minText / wv, dr = 16 / 9, ka = 1.25;
function $a(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / dr) / Math.log(ka));
  return dr * ka ** Math.max(-8, Math.min(8, e));
}
function xv(t, e, n, s = 0) {
  const o = ae.height - 2 * ae.pad - s, r = ae.height * n - 2 * ae.pad;
  return Math.min(ae.maxScale, r / Math.max(1, t), o / Math.max(1, e));
}
function kv(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(tl) ? j.sublabelMono : j.sublabel;
}
function _l(t, e, n) {
  return t * j.label.line + (e > 0 ? Ue.subGap + e * n.line : 0);
}
function $v(t, e, n) {
  const s = kv(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const h = Je(l, j.label, Ue.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Ft(h, j.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const h = Je(l, s, Ue.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Ft(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ue.minWidth, 2 * Ue.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ue.minHeight, 2 * Ue.padY + _l(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function Mv(t, e) {
  if (t === void 0) return { width: me.dotWidth, height: me.dotHeight, lines: [] };
  const n = Je(t, j.packet, me.maxText, e);
  return { width: Math.ceil(Ft(n, j.packet, e)) + 2 * me.padX, height: n.length * j.packet.line + 2 * me.padY, lines: n };
}
function Sv(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Ue.minHeight;
  for (const l of t.stages) {
    const h = $v(t, l, e);
    n.set(l, h), s = Math.max(s, h.height);
  }
  for (const l of n.values()) l.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const l of t.lanes) {
    let h = 0, u = 1;
    for (const d of t.variants(l, "label")) {
      const f = Je(d, j.groupLabel, le.maxText, e);
      u = Math.max(u, f.length), h = Math.max(h, Ft(f, j.groupLabel, e));
    }
    o.set(l, { width: Math.ceil(h), lines: u, height: Math.max(le.title, u * j.groupLabel.line + 2 * le.titleTop), marked: t.marked(l) }), r.set(l, Math.max(0, ...t.variants(l, "badge").map((d) => yt(d, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let l = 1; l < i.length; l++) {
    const h = i[l - 1] ?? -1, u = i[l] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const c = /* @__PURE__ */ new Map();
  for (const l of t.stages) c.set(l, Math.max(0, ...t.variants(l, "badge").map((h) => yt(h, e))));
  return { model: t, measure: e, boxes: n, stageHeight: s, token: Mv(t.scene.item, e), titles: o, badges: r, stageBadges: c, hasEnd: i.includes(t.count), traversed: a };
}
function El(t, e) {
  const n = t.boxes.get(e)?.width ?? 0, s = t.stageBadges.get(e) ?? 0;
  return Math.max(n, s > 0 ? s - Tn.overhang + Ue.glyph + Ue.badgeClear : 0);
}
function zl(t) {
  return Math.max(t.token.width - lt.gap + 2 * me.spill, Ue.minWidth);
}
function Ol(t, e) {
  return t.y + t.height + me.gap + e.height / 2;
}
function fr(t) {
  return t.stageHeight + me.gap + t.token.height + me.below;
}
function to(t) {
  return Math.max(0, ...t.badges.values());
}
function no(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, le.labelPad + n.width + (n.marked ? le.markRoom : 0));
  return e;
}
function Tl(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function Al(t, e) {
  return t.stages.map((n, s) => {
    const o = Math.floor(s / e), r = s % e, i = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: i > 0 ? r : e - 1 - r, dir: i };
  });
}
function _v(t, e) {
  const n = Math.ceil(t.count / e), s = Al(t, e), o = [], r = [], i = Tl(t);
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
      r.push({ lane: f, rows: b.length > 0 || f === null ? [m] : [], gap: f === null ? lt.rowGap : p === 0 && c > 0 ? le.blockGap : le.gap });
    }), a = h;
  }
  return o.sort((c, l) => t.position(c.id) - t.position(l.id)), { cells: o, parts: r };
}
function Ev(t, e, n) {
  const s = Al(t, e), o = /* @__PURE__ */ new Map(), r = s.map((l, h) => {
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
function zv(t, e) {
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
  for (const a of Tl(t)) s.push({ lane: a, rows: [], gap: le.gap });
  return { cells: n, parts: s };
}
function Ov(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? zv(s, e) : n === "whole" ? Ev(s, e, t.hasEnd) : _v(s, e), c = new Array(e).fill(zl(t));
  for (const V of i) c[V.column] = Math.max(c[V.column] ?? 0, El(t, V.id));
  const l = o.width + me.slot, h = -12;
  if (r && e >= 2) {
    const V = h + no(t) + le.clear - (l + lt.gap / 2);
    V > (c[0] ?? 0) && (c[0] = Math.ceil(V));
  }
  const u = [];
  let d = l;
  for (let V = 0; V < e; V++)
    u.push(d), d += (c[V] ?? 0) + lt.gap;
  const f = d - lt.gap, p = i[i.length - 1], m = (V) => (u[V] ?? 0) + (c[V] ?? 0);
  let b = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (b = f + me.slot + o.width);
  let g = b + le.padX;
  if (r) {
    const V = e >= 2 ? (u[e - 1] ?? 0) - lt.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    g = Math.max(g, V + le.clear + le.badgeEnd + to(t)), g = Math.max(g, h + no(t) + le.clear + le.badgeEnd + to(t));
  }
  const x = /* @__PURE__ */ new Map(), $ = /* @__PURE__ */ new Map();
  let y = 0;
  a.forEach((V, J) => {
    if (J > 0 && (y += V.gap), V.lane === null) {
      for (const _ of V.rows)
        x.set(_, y + lt.top), y += lt.top + fr(t);
      return;
    }
    const ve = t.titles.get(V.lane)?.height ?? le.title;
    let q = y + ve;
    for (const _ of V.rows)
      x.set(_, q + le.top), q += le.top + fr(t);
    V.rows.length === 0 && (q += le.top + t.stageHeight / 2);
    const ee = q + le.bottom;
    $.set(V.lane, [...$.get(V.lane) ?? [], { rect: { x: h, y, width: g - h, height: ee - y }, title: ve }]), y = ee;
  });
  const w = /* @__PURE__ */ new Map();
  for (const V of i) w.set(V.id, { x: u[V.column] ?? 0, y: x.get(V.row) ?? 0, width: c[V.column] ?? 0, height: t.stageHeight });
  const M = (V) => w.get(V) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (V) => {
    const J = M(V);
    return { x: J.x + J.width / 2, y: Ol(J, o) };
  }, S = i[0], T = [{ x: (u[0] ?? 0) - me.slot - o.width / 2, y: S ? O(S.id).y : 0 }];
  for (const V of s.stages) T.push(O(V));
  if (p) {
    const V = M(p.id);
    T.push({ x: p.dir > 0 ? V.x + V.width + me.slot + o.width / 2 : V.x - me.slot - o.width / 2, y: O(p.id).y });
  }
  const E = [], R = [], P = r ? h : u[0] ?? 0, W = r ? g : f, G = [...w.values()], ue = (V, J, ve) => {
    const q = { x: V - o.width / 2 - me.halo, y: Math.min(J, ve) - o.height / 2 - me.halo, width: o.width + 2 * me.halo, height: Math.abs(ve - J) + o.height + 2 * me.halo };
    return !G.some((ee) => q.x < ee.x + ee.width && ee.x < q.x + q.width && q.y < ee.y + ee.height && ee.y < q.y + q.height);
  }, oe = m(e - 1) + me.swing + o.width / 2, te = (u[0] ?? 0) - me.swing - o.width / 2, ie = (V, J) => {
    const q = J.y > V.y ? [[V, { x: V.x, y: J.y }, J], [V, { x: J.x, y: V.y }, J]] : [[V, { x: J.x, y: V.y }, J], [V, { x: V.x, y: J.y }, J]];
    for (const _ of q) {
      const B = _[1];
      if (ue(B.x, V.y, J.y)) return _;
    }
    const ee = Math.abs(oe - (V.x + J.x) / 2) < Math.abs(te - (V.x + J.x) / 2) ? oe : te;
    return [V, { x: ee, y: V.y }, { x: ee, y: J.y }, J];
  };
  let ce = 0;
  E.push([T[0], T[1]]);
  for (let V = 1; V < i.length; V++) {
    const J = i[V - 1], ve = i[V];
    if (!J || !ve) continue;
    const q = O(J.id), ee = O(ve.id), _ = M(J.id), B = M(ve.id), ne = _.y + _.height / 2, Q = B.y + B.height / 2;
    if (J.column !== ve.column) {
      E.push(q.y === ee.y ? [q, ee] : ie(q, ee));
      const Z = J.dir > 0 ? _.x + _.width : _.x, H = J.dir > 0 ? B.x : B.x + B.width, re = (Z + H) / 2;
      R.push({ from: J.id, to: ve.id, points: ne === Q ? [{ x: Z, y: ne }, { x: H, y: Q }] : [{ x: Z, y: ne }, { x: re, y: ne }, { x: re, y: Q }, { x: H, y: Q }] });
      continue;
    }
    ce++;
    const v = J.dir, I = v > 0 ? m(J.column) + me.swing + o.width / 2 : (u[J.column] ?? 0) - me.swing - o.width / 2;
    E.push([q, { x: I, y: q.y }, { x: I, y: ee.y }, ee]);
    const D = v > 0 ? _.x + _.width : _.x, N = v > 0 ? B.x + B.width : B.x, U = v > 0 ? W + hr.turn : P - hr.turn;
    R.push({ from: J.id, to: ve.id, points: [{ x: D, y: ne }, { x: U, y: ne }, { x: U, y: Q }, { x: N, y: Q }] });
  }
  p && E.push([O(p.id), T[T.length - 1]]);
  const de = new Set(i.map((V) => V.row)).size;
  return { stages: w, lanes: $, connectors: R, places: T, legs: E, columns: e, rows: de, turns: ce, mode: n };
}
function Tv(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + me.slot;
  let r = Math.max(zl(t), ...e.stages.map((O) => El(t, O)));
  const i = -12;
  if (s) {
    const O = 2 * (i + no(t) + le.clear - o);
    O > r && (r = Math.ceil(O / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let h = l + le.padX;
  s && (h = Math.max(h, c + le.clear + le.badgeEnd + to(t)), h = Math.max(h, i + no(t) + le.clear + le.badgeEnd + to(t)), t.hasEnd && (h = Math.max(h, l + me.slot + n.width + le.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, S) => (u.set(O, { x: a, y: S, width: r, height: t.stageHeight }), S + fr(t));
  if (s) {
    const O = [];
    for (const S of e.stages) {
      const T = e.laneOf(S) ?? "", E = O[O.length - 1];
      E && E.lane === T ? E.ids.push(S) : O.push({ lane: T, ids: [S] });
    }
    for (const S of e.lanes) e.stagesOf(S).length === 0 && O.push({ lane: S, ids: [] });
    for (const S of O) {
      const T = t.titles.get(S.lane)?.height ?? le.title;
      let E = f + T;
      for (const P of S.ids) E = p(P, E + le.top);
      S.ids.length === 0 && (E += le.top + t.stageHeight / 2);
      const R = E + le.bottom;
      d.set(S.lane, [...d.get(S.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: R - f }, title: T }]), f = R + le.gap;
    }
  } else
    for (const O of e.stages) f = p(O, f + lt.top) + lt.columnGap;
  const m = (O) => {
    const S = u.get(O) ?? { y: 0, height: 0 };
    return { x: c, y: Ol(S, n) };
  }, b = e.stages, g = m(b[0] ?? ""), x = m(b[b.length - 1] ?? ""), $ = [{ x: a - me.slot - n.width / 2, y: g.y }, ...b.map(m), { x: l + me.slot + n.width / 2, y: x.y }], y = [[$[0], g]], w = [], M = a - me.swing - n.width / 2;
  for (let O = 1; O < b.length; O++) {
    const S = b[O - 1] ?? "", T = b[O] ?? "", E = m(S), R = m(T);
    y.push([E, { x: M, y: E.y }, { x: M, y: R.y }, R]);
    const P = u.get(S) ?? { y: 0, height: 0 }, W = u.get(T) ?? { y: 0 };
    w.push({ from: S, to: T, points: [{ x: c, y: P.y + P.height }, { x: c, y: W.y }] });
  }
  return y.push([x, $[$.length - 1]]), { stages: u, lanes: d, connectors: w, places: $, legs: y, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function Ma(t, e) {
  return { x: t.x - e.width / 2 - me.halo, y: t.y - e.height / 2 - me.halo, width: e.width + 2 * me.halo, height: e.height + 2 * me.halo };
}
function Av(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Ue.overhang, y: p.y - Ue.overhang, width: p.width + 2 * Ue.overhang, height: p.height + 2 * Ue.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(Ma(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const b of p) o.push(Ma(b, s));
  });
  const i = gt(o), a = lt.margin - i.x, c = lt.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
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
    bounds: { x: 0, y: 0, width: i.width + 2 * lt.margin, height: i.height + 2 * lt.margin }
  };
}
function Rv(t, e, n) {
  return e <= 1 || n === "column" ? Tv(t) : Ov(t, e, n);
}
function Pv(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function Sa(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function Iv(t) {
  const e = (r) => r.reduce((i, a) => a.zoom > i.zoom ? a : i), n = t.filter((r) => r.zoom >= ur);
  if (n.length > 0) {
    const r = Math.min(...n.map((c) => c.split)), i = n.filter((c) => c.split === r), a = e(i).zoom * xa.keep;
    return [...i.filter((c) => c.zoom >= a)].sort(Sa)[0];
  }
  const s = e(t);
  return [...t.filter((r) => r.zoom >= s.zoom / xa.tie)].sort((r, i) => r.split - i.split || Sa(r, i))[0] ?? s;
}
function Cv(t, e, n) {
  const s = Sv(t, e), o = ls(t.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ae.height * n, e), r = [], i = (a, c) => {
    const l = Av(s, Rv(s, a, c), n);
    r.push({ layout: l, zoom: xv(l.bounds.width, l.bounds.height, n, o), split: l.split, turns: l.turns, columns: l.columns });
  };
  for (const a of Pv(t.count))
    a <= 1 || (i(a, "blocks"), t.hasLanes && (i(a, "runs"), i(a, "whole")));
  return i(1, "column"), r;
}
function Rl(t, e, n) {
  return Iv(Cv(t, e, n)).layout;
}
function jv(t, e) {
  const n = t.places.length - 2, s = Math.max(-1, Math.min(n, e)), o = Math.floor(s);
  return s - o < 1e-9 ? js(t, o) : new cs(t.legs[o + 1] ?? []).at(s - o).point;
}
function js(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const Lv = [
  { name: "stage", line: !1, hideable: !1, patch: { status: ln, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Nt = "start", Ln = "end";
class Fr {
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
  index = new xo(Lv);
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
    return e === Nt || e === Ln || this.positions.has(e);
  }
  position(e) {
    return e === Nt ? -1 : e === Ln ? this.stages.length : this.positions.get(e) ?? -1;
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
    let n = Nt;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), e.push(this.position(n));
    return e;
  }
}
const Pl = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function Nv(t) {
  const e = 1 + (t - 1) * Pl.regularShare;
  return {
    width(n, s) {
      const o = Js.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? t : e);
    }
  };
}
const Zv = Pl.bold.map(Nv), Vn = /* @__PURE__ */ new Map(), Dv = 64, jo = { label: 16, sublabel: 18 };
function Fv(t, e, n) {
  return {
    width: (t * ur + 2 * ae.pad) / ae.width * qe.width,
    height: (e * ur + 2 * ae.pad + n) / ae.height * qe.height
  };
}
function _a(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${be(e)})` : "";
}
function Wv(t) {
  const e = new Fr(t), n = t.steps.flatMap((i) => i.title !== void 0 ? [i.title] : []), s = (i) => Math.max(i.width / qe.width, i.height / qe.height);
  let o = { width: 0, height: 0 };
  for (const i of Zv) {
    const a = Rl(e, i, dr), c = Fv(a.bounds.width, a.bounds.height, ls(n, ae.width, i));
    s(c) > s(o) && (o = c);
  }
  const r = 'Steps whose "camera" names only a few stages still show those readable.';
  return e.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(jo.label)} characters so that each stage stays one column wide${_a(e)}. ${r}`,
    lower: `Make the pipeline lower: keep labels to about ${String(jo.label)} characters and sublabels to about ${String(jo.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${r}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${_a(e)} and the item, or merge routine stages into one. ${r}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${r}`
  };
}
function Gv(t) {
  const e = JSON.stringify(t), n = Vn.get(e);
  if (n) return n;
  const s = Wv(t);
  if (Vn.size >= Dv) {
    const o = Vn.keys().next().value;
    o !== void 0 && Vn.delete(o);
  }
  return Vn.set(e, s), s;
}
const An = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, so = "token";
function Hv(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function Il(t) {
  return {
    initial: () => ({ at: Nt, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = Hv(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${A(e)} is ${bn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${A(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, r = o !== Nt && o !== Ln && t.isStage(o) ? [o] : [];
      return [{ id: so, kind: "token", targets: r, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: _e.main, arrives: r }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? so : void 0
  };
}
function Uv(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${A(i.id)} is already used at ${tn(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Kt(n, ["stages"], e.stages.length, An.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && Kt(n, ["lanes"], s.length, An.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ze(n, ["item"], e.item, An.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => mt(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (mt(n, c, i), (i.id === Nt || i.id === Ln) && n.error([...c, "id"], `A stage may not have the id ${A(i.id)}: "at": ${A(i.id)} names the place ${i.id === Nt ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${A(`${i.id}-${i.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((l) => l !== i.id && l.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${be(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${A(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${A(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...c, "lane"], `${A(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${be(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${A(i.lane)}.`, et(i.lane, o) ?? `Lanes: ${be(o)}.`);
    }
  });
}
function Bv(t, e, n) {
  const s = [Nt, Ln, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${be(t.stages.filter((h) => h !== Nt && h !== Ln))}.`;
    if (i === "") {
      n.error(a, '"at" is empty.', l);
      return;
    }
    if (c?.type === "lane") {
      n.error(a, `${A(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${be(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${A(i)}.`, et(i, s) ?? l);
  });
}
function Vv(t, e, n) {
  const s = n.sink, o = new Fr(e);
  Uv(o, e, s), Ze(s, ["title"], e.title, X.sceneTitle, "The title"), Ze(s, ["summary"], e.summary, X.summary, "The summary"), wo(s, e.steps.length, n.inDeck), Bv(o, e, s);
  const i = new hn(o.index, e.steps, Il(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function Ls(t) {
  return { from: t, to: t, travel: !1, fraction: 1, position: t, out: 0, in: 1 };
}
function Xv(t, e, n, s, o) {
  const r = n.byId.get(so);
  if (!r || t === e) return Ls(e);
  const i = Qe(r, s);
  if (o === "reduced") return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - i, in: i };
  if (e < t) return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - ye(2 * i), in: ye(2 * i - 1) };
  if (i >= 1) return Ls(e);
  if (i <= 0) return Ls(t);
  const a = Pt(i);
  return { from: t, to: e, travel: !0, fraction: a, position: t + (e - t) * a, out: 0, in: 1 };
}
function Yv(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function Jv(t, e, n) {
  return t === e ? ye(n - e) : t > e ? ye(n - (t - 1)) : null;
}
function Kv(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = e.objectFrames(n, i, o, r, () => 1), h = a.lasting.position, u = c.lasting.position, d = o.byId.get(so);
  if (d && r === "full" && u > h) {
    const f = h + (u - h) * Pt(Qe(d, i));
    t.stages.forEach((p, m) => {
      const b = l.get(p);
      if (!b || b.status.from === b.status.to || m > u || a.set.get(p)?.status !== c.set.get(p)?.status) return;
      const g = Jv(m, h, f);
      g !== null && l.set(p, { ...b, status: { ...b.status, p: g } });
    });
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Yv(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: l,
    token: Xv(h, u, o, i, r),
    busyPhase: jr(i, r)
  };
}
function Ea(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: Ls(r.lasting.position), busyPhase: 0 };
}
const qv = 9, Rt = { stage: 6, glyph: qv, label: 3 }, za = { stage: 10, lane: 4 }, oo = 9;
class Qv {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = Ye(0, 0, o.width, o.height, Ue.radius), this.root = z(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: rt(o.x, o.y) }, n), this.rings = new Wt(e, z(e, "g", {}, this.root)), this.fill = z(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = z(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: z(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = z(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, c, "rv-label", j.label, i.measure));
    const l = z(e, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, l, h, r.subStyle, i.measure)), this.mark = new bt(e, this.root, Dt, (u, d) => ({ element: rn(u, d), dots: [] })), this.status = new bt(e, this.root, ln, (u, d) => d === "idle" ? null : ko(u, d)), this.badge = new Zn(e, this.root, i);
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
    return o === void 0 && (o = Je(e, n ? this.box.subStyle : j.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * vt(e);
    if (K(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = tt(e.status, "off"), a = tt(e.mark, "removed");
    K(this.fill, 1 - i), K(this.hatch, tt(e.status, "error")), Ce(e.mark).forEach(([f, p], m) => {
      const b = this.outlines[m];
      b && (b.mark !== f && (b.mark = f, F(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), K(b.el, p));
    });
    const c = _l(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, h = o / 2, u = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(i * 100)}%, var(--rv-text))` : null;
    Ce(e.label).forEach(([f, p], m) => {
      const b = this.labels[m];
      b && (b.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: j.label.line }), b.opacity(p), b.strike(a), b.fill(u));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * j.label.line + Ue.subGap;
    Ce(e.sublabel).forEach(([f, p], m) => {
      const b = this.subs[m];
      b && (b.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: Ye(-f, -f, o + 2 * f, r + 2 * f, Ue.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = yt(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - oo - 1, width: n, height: 2 * oo + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - Rt.glyph, y: e.y - Rt.glyph, width: 2 * Rt.glyph, height: 2 * Rt.glyph },
      { x: e.x - Rt.glyph, y: e.y + e.height - Rt.glyph, width: 2 * Rt.glyph, height: 2 * Rt.glyph }
    ];
  }
}
class e0 {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = z(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Wt(e, z(e, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: le.radius };
      z(e, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: z(e, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new it(e, this.root, "rv-group-label", j.groupLabel, i.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new bt(e, this.root, Dt, (a, c) => ({ element: rn(a, c), dots: [] })), this.badge = new Zn(e, this.root, i);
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
    if (K(this.root, n), n <= 0) return;
    const s = tt(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      Ce(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, F(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), K(u.el, l));
      }), Ce(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: a.x + le.labelPad, y: a.y + le.titleTop, anchor: "start", width: le.maxText, line: j.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: Ye(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, le.radius + c) }));
    }
    const o = this.first.rect, r = o.y + le.titleTop + j.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + le.labelPad + this.titleWidth + le.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - le.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = yt(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + le.titleTop + j.groupLabel.line / 2;
    return { x: o.x + o.width - le.badgeEnd - s, y: r - oo - 1, width: s, height: 2 * oo + 2 };
  }
}
function t0(t, e) {
  const n = t[0];
  if (!n) return "";
  let s = `M${k(n.x)} ${k(n.y)}`;
  for (let r = 1; r < t.length - 1; r++) {
    const i = t[r - 1], a = t[r], c = t[r + 1], l = Math.hypot(a.x - i.x, a.y - i.y), h = Math.hypot(c.x - a.x, c.y - a.y), u = Math.min(e, l / 2, h / 2), d = { x: a.x - (a.x - i.x) / (l || 1) * u, y: a.y - (a.y - i.y) / (l || 1) * u }, f = { x: a.x + (c.x - a.x) / (h || 1) * u, y: a.y + (c.y - a.y) / (h || 1) * u };
    s += `L${k(d.x)} ${k(d.y)}Q${k(a.x)} ${k(a.y)} ${k(f.x)} ${k(f.y)}`;
  }
  const o = t[t.length - 1];
  return s += `L${k(o.x)} ${k(o.y)}`, s;
}
class n0 {
  constructor(e, n, s) {
    this.connector = s, this.root = z(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, h = { x: r.x - c * $e.back, y: r.y - l * $e.back }, u = { x: h.x - c * $e.length, y: h.y - l * $e.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    z(e, "path", { class: "rv-edge-line", d: t0(d, hr.radius) }, this.root);
    const f = -l * $e.half, p = c * $e.half;
    z(e, "path", { class: "rv-arrow", d: `M${k(h.x)} ${k(h.y)}L${k(u.x + f)} ${k(u.y + p)}L${k(u.x - f)} ${k(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? vt(e) : 1, o = n ? vt(n) : 1;
    K(this.root, Math.min(s, o));
  }
}
class Oa {
  root;
  constructor(e, n, s) {
    this.root = z(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = Ye(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    z(e, "path", { class: "rv-token-halo", d: i }, this.root), z(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = z(e, "text", { class: "rv-token-text", "dominant-baseline": "central", "text-anchor": "middle", x: 0, y: -r / 2 + me.padY + c * j.packet.line + j.packet.line / 2 + 0.5 }, this.root);
      l.textContent = a;
    }), K(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      K(this.root, 0);
      return;
    }
    F(this.root, "transform", rt(e.x, e.y)), K(this.root, n);
  }
}
class s0 {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = $a(n.aspect), this.layout = Rl(e.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-pipeline" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", {}, this.content), a = z(s, "g", {}, this.content), c = z(s, "g", {}, this.content), l = z(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new e0(s, i, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new n0(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new Qv(s, c, h, u, d, n, `url(#${r})`));
    }
    this.tokens = [new Oa(s, l, this.layout.token), new Oa(s, l, this.layout.token)];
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
    return $a(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  tokenRect(e) {
    const n = js(this.layout, e), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(e);
      return o && o.length > 0 ? Te(gt(o.map((r) => r.rect)), za.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? Te(gt([s, this.tokenRect(n.position)]), za.stage) : void 0;
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of e.ids) {
      const r = this.rectOf(o);
      r && s.push(r);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: gt(s), scale: 1 };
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
      o.push(Te(c.rect, Rt.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Te(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Te(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Te(this.tokenRect(s.lasting.position), Rt.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(jv(this.layout, e.position), 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? js(this.layout, e.from) : null, e.out), s.place(js(this.layout, e.to), e.in);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, F(this.pattern, "patternTransform", `scale(${k(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class o0 {
  constructor(e) {
    this.scene = e, this.model = new Fr(e), this.machine = new hn(this.model.index, e.steps, Il(this.model));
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
    return e < 0 ? Ea(this.machine, -1, 0, o, !1) : Kv(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ea(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new s0(this, e);
  }
}
function Lo(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function r0(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => Lo({ ...n })),
    steps: t.steps.map((n) => Lo({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => Lo({ ...n }))), e;
}
const i0 = je({
  id: nt,
  label: _t,
  ...St
}), a0 = je({
  id: nt,
  label: _t,
  sublabel: go.optional(),
  lane: nt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...St
}), c0 = {
  item: Ge().min(1).max(An.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: Me(i0).max(An.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: Me(a0).min(1).max(An.stages.hard).describe("The stages, in the order the item passes them")
}, l0 = {
  at: Ge().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, h0 = bo("pipeline", c0, l0), u0 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(me.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(j.packet.size)}px; font-weight: ${String(j.packet.weight)}; }
`, d0 = vo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: h0,
  css: u0,
  normalise: r0,
  check: Vv,
  size: (t) => Gv(t),
  engine: (t) => new o0(t)
}), fe = {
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
  titleLinePx: ae.height / 60,
  tie: 0.01
}, Jt = 13, pr = 16 / 9, Ta = [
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
function f0(t) {
  let e = 0, n = Ta.length - 1;
  for (; e <= n; ) {
    const s = e + n >> 1, o = Ta[s];
    if (t < o[0]) n = s - 1;
    else if (t > o[1]) e = s + 1;
    else return !0;
  }
  return !1;
}
const p0 = /^[\p{Lu}\p{Nd}]$/u;
function Cl(t, e) {
  let n = 0;
  for (const s of t)
    f0(s.codePointAt(0) ?? 0) ? n += fe.wide : e === "mono" ? n += fe.mono : e === "semibold" ? n += p0.test(s) ? fe.semiboldTall : fe.semibold : n += fe.ui;
  return n;
}
function hs(t) {
  return t === null ? "null" : typeof t == "number" ? Km(t) : typeof t == "boolean" ? t ? "true" : "false" : t;
}
function Ns(t) {
  return Cl(hs(t), "mono");
}
function en(t, e, n) {
  const s = [];
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.[n];
    typeof r == "string" && s.push(r);
  }
  return s;
}
function zs(t, e) {
  return Math.max(0, ...t.map((n) => Cl(n, e)));
}
function m0(t) {
  return t <= 1 ? [[[0]]] : t === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function jl(t, e, n) {
  let s = 0, o = 0;
  return e.forEach((r, i) => {
    let a = 0, c = 0;
    r.forEach((l, h) => {
      const u = t[l];
      a += u.width + (h > 0 ? n : 0), c = Math.max(c, u.height);
    }), s = Math.max(s, a), o += c + (i > 0 ? n : 0);
  }), { width: s, height: o };
}
function g0(t, e, n) {
  const s = Math.sqrt(ae.width * ae.height * e), o = s / e;
  return Math.min((s - 2 * ae.pad) / Math.max(1e-6, t.width), (o - 2 * ae.pad - n * fe.titleLinePx) / Math.max(1e-6, t.height), Jt * ae.maxScale);
}
function Ll(t, e, n) {
  let s = null;
  for (const o of m0(t.length)) {
    const r = g0(jl(t, o, fe.gap), e, n);
    (!s || r > s.px * (1 + fe.tie)) && (s = { lines: o, px: r });
  }
  return s?.lines ?? [[0]];
}
function Nl(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const c of t.tables.values()) {
    const l = /* @__PURE__ */ new Map(), h = (b, g) => l.set(b, Math.max(l.get(b) ?? 0, g));
    for (const b of e) {
      for (const [g, x] of b.tables.get(c.id)?.values ?? []) {
        const $ = t.get(g)?.column;
        $ != null && h($, Ns(x));
      }
      for (const g of b.changes) {
        if (g.kind !== "update" || g.table !== c.id || !g.previous) continue;
        const x = t.get(g.target)?.column;
        x != null && h(x, Ns(g.previous.value) + Ns(g.value) + fe.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const b of c.columns) {
      const g = [...b.sublabel !== null ? [b.sublabel] : [], ...en(t, b.global, "sublabel")];
      g.length > 0 && (u = !0);
      const x = zs([b.label, ...en(t, b.global, "label")], "semibold");
      d.set(b.id, fe.pad + Math.max(x + fe.glyph, zs(g, "mono"), l.get(b.id) ?? 0));
    }
    const f = en(t, c.id, "badge"), p = zs([c.def.label, ...en(t, c.id, "label")], "semibold") + fe.glyph + (f.length > 0 ? zs(f, "ui") + fe.pad : 0), m = fe.bar + [...d.values()].reduce((b, g) => b + g, 0);
    n.set(c.id, {
      id: c.id,
      width: fe.tablePad + Math.max(p, m),
      height: fe.title + fe.header + (u ? fe.sub : 0) + fe.row * c.rows.length + fe.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = t.scene.steps.flatMap((c) => c.title !== void 0 ? [c.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((c) => [...c].length)) <= fe.titleChars ? fe.titleShort : fe.titleLong, r = [...n.values()], i = Ll(r, pr, o), a = jl(r, i, fe.gap);
  return { tables: n, lines: i, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + fe.pictureX, pictureHeight: a.height + fe.pictureY + o };
}
const b0 = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function mr(t, e) {
  return `${t}.${e}`;
}
function Zs(t, e) {
  return `${t}#${e}`;
}
function On(t, e, n) {
  return `${t}#${e}.${n}`;
}
class Wr {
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
            this.index.add(this.object(On(n.id, r.id, i.id), "cell", ["tables", s, "rows"], { table: n.id, row: r.id, column: i.id, containers: [r.global, i.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new xo(b0);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(e, n, s) {
    const o = { id: n.id, global: mr(e.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    e.columns.push(o), e.columnById.set(n.id, o);
  }
  addRow(e, n, s) {
    const o = { id: n.id, global: Zs(e.id, n.id), insertedAt: s, cells: n.cells, def: n };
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
const y0 = ["insert", "update", "delete", "addColumn", "removeColumn"];
function v0(t, e) {
  return t === e || typeof t == "number" && typeof e == "number" && Number.isNaN(t) && Number.isNaN(e);
}
function Zl(t) {
  const e = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of t.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), r = s.columns.filter((a) => a.addedAt < 0), i = /* @__PURE__ */ new Map();
    for (const a of r) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const c of r) {
        const l = On(s.id, a.id, c.id);
        n.add(l), Object.prototype.hasOwnProperty.call(a.cells, c.id) && i.set(l, a.cells[c.id]);
      }
    }
    e.set(s.id, { rows: o.map((a) => a.id), columns: r.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: i });
  }
  return { tables: e, exists: n, changes: [] };
}
const w0 = { error: () => {
}, warn: () => {
} };
function Aa(t, e) {
  const n = t.lastIndexOf(e);
  return n > 0 ? t.slice(n + 1) : null;
}
class x0 {
  constructor(e, n, s, o, r = w0) {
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
    const s = ["apply", n], o = y0.filter((c) => e[c] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${be(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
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
    o ? this.report.error(n, `${A(e)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${be(r)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${A(e)}.`, et(e, r) ?? `Tables of this scene: ${be(r)}.`);
  }
  rowsList(e, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${A(e.id)} here: ${be(s)}.` : `${A(e.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(e, n, s, o, r) {
    if (!e.rowById.has(s)) {
      const i = Aa(s, "#");
      return i !== null && e.rowById.has(i) ? (this.report.error(o, `${A(s)} is not a row id of ${A(e.id)}.`, `Write the row's own id, ${A(i)}: "${r}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${A(s)} in ${A(e.id)}.`, et(s, n.rows) ?? this.rowsList(e, n)), null);
    }
    if (!n.rows.includes(s)) {
      const i = e.rowById.get(s)?.insertedAt ?? 1 / 0;
      return i === this.step ? this.report.error(o, `The row ${A(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${A(s)} does not exist yet: steps[${String(i)}] inserts it.`, `Change it from steps[${String(i + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(e, n, s, o, r) {
    if (!e.columnById.has(s)) {
      const a = Aa(s, ".");
      return a !== null && e.columnById.has(a) && s.startsWith(`${e.id}.`) ? (this.report.error(o, `${A(s)} is not a column id of ${A(e.id)}.`, `Write the column's own id, ${A(a)}.`), null) : (this.report.error(o, `No column ${A(s)} in ${A(e.id)}.`, et(s, n.columns) ?? `Columns of ${A(e.id)} here: ${be(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = e.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${A(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${A(s)} does not exist yet: steps[${String(a)}] adds it.`, r === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const i = n.removed.get(s);
    return i !== void 0 ? (r === "value" ? this.report.error(o, `The column ${A(s)} was removed at steps[${String(i)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, i === this.step ? `The column ${A(s)} is already removed in this step.` : `The column ${A(s)} was already removed at steps[${String(i)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(e, n, s) {
    const o = n.insert, r = this.table(e.id), i = ["apply", s, "insert"];
    if (r.rows.includes(o.id)) {
      const h = r.deleted.get(o.id), u = k0(o.id, e.rows.map((d) => d.id));
      this.report.error([...i, "id"], `The row ${A(o.id)} already exists in ${A(e.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${A(u)}.`);
      return;
    }
    const a = [];
    let c = !0;
    for (const [h, u] of Object.entries(o.cells)) {
      const d = this.resolveColumn(e, r, h, [...i, "cells", h], "value");
      d === null ? c = !1 : a.push([d, u]);
    }
    if (!c) return;
    const l = Zs(e.id, o.id);
    r.rows.push(o.id), this.add(l);
    for (const h of r.columns) this.add(On(e.id, o.id, h));
    for (const [h, u] of a) r.values.set(On(e.id, o.id, h), u);
    this.inserted.set(l, s), this.mark(l, "added"), this.push({ kind: "insert", table: e.id, target: l, entry: s });
  }
  update(e, n, s) {
    const o = this.table(e.id), r = ["apply", s], i = this.resolveRow(e, o, n.update, [...r, "update"], "update");
    if (i === null) return;
    const a = Zs(e.id, i), c = o.deleted.get(i);
    if (c !== void 0) {
      c === this.step ? this.report.error([...r, "update"], `The row ${A(i)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...r, "update"], `The row ${A(i)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...r, "update"], `The row ${A(i)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...r, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${A(e.id)} here: ${be(o.columns)}.`);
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
      const p = On(e.id, i, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...r, "cells", d], `The cell ${A(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, n.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, s);
        const m = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && v0(m, p)) {
          this.report.warn([...r, "cells", d], `The update gives ${A(f)} the value it already has, so it changes nothing.`, `Leave ${A(d)} out of "cells".`);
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
    const a = Zs(e.id, i), c = o.deleted.get(i);
    if (c !== void 0) {
      this.report.error(r, c === this.step ? `The row ${A(i)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${A(i)} was already deleted at steps[${String(c)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const l = this.updatedRows.get(a);
    if (l !== void 0) {
      this.report.error(r, `The row ${A(i)} is updated in this step, by apply[${String(l)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(i, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: e.id, target: a, entry: s });
  }
  addColumn(e, n, s) {
    const o = n.addColumn, r = this.table(e.id), i = ["apply", s, "addColumn"];
    if (r.columns.includes(o.id)) {
      this.report.error([...i, "id"], `The column ${A(o.id)} already exists in ${A(e.id)}${r.removed.has(o.id) ? `: it was removed at steps[${String(r.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = mr(e.id, o.id);
    r.columns.push(o.id), this.add(a);
    const c = n.fill !== void 0;
    for (const l of r.rows) {
      const h = On(e.id, l, o.id);
      this.add(h), c && r.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: e.id, target: a, entry: s });
  }
  removeColumn(e, n, s) {
    const o = this.table(e.id), r = this.resolveColumn(e, o, n, ["apply", s, "removeColumn"], "remove");
    if (r === null) return;
    const i = mr(e.id, r);
    o.removed.set(r, this.step), this.mark(i, "removed"), this.push({ kind: "removeColumn", table: e.id, target: i, entry: s });
  }
}
function k0(t, e) {
  const n = /^(.*?)(\d+)$/.exec(t), s = n ? n[1] : `${t}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; e.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function Gr(t, e, n, s, o, r) {
  return !n || n.length === 0 ? { tables: e.tables, exists: e.exists, changes: [] } : new x0(t, e, s, o, r).run(n);
}
const ge = {
  title: j.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(ge.title.size, ge.column.size, ge.value.size);
const At = Jt, Y = {
  title: fe.title * At,
  header: fe.header * At,
  sub: fe.sub * At,
  row: fe.row * At,
  bottom: fe.bottom * At,
  gutter: (fe.pad + fe.bar) * At,
  right: fe.pad * At,
  padX: fe.pad / 2 * At,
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
  gapX: fe.gap * At,
  gapY: fe.gap * At
}, Ra = 1.25;
function Pa(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / pr) / Math.log(Ra));
  return pr * Ra ** Math.max(-8, Math.min(8, e));
}
function Dl(t) {
  return t === null ? ge.nullValue : ge.value;
}
function ro(t, e) {
  const n = hs(t);
  return n === "" ? 0 : e.width(n, Dl(t));
}
function ss(t, e) {
  return Math.max(ro(t, e), Ns(t) * Jt);
}
function $0(t) {
  const e = [Zl(t)];
  return t.scene.steps.forEach((n, s) => e.push(Gr(t, e[e.length - 1], n.apply, s, null))), e;
}
function Fl(t, e) {
  return t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function M0(t, e, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || Fl(t, n.global) ? !0 : e.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function S0(t, e, n, s) {
  const o = [];
  for (const r of t.tables.values()) {
    const i = s.tables.get(r.id);
    if (!i) continue;
    const a = /* @__PURE__ */ new Map(), c = (T, E) => a.set(T, Math.max(a.get(T) ?? 0, E));
    for (const T of e) {
      for (const [E, R] of T.tables.get(r.id)?.values ?? []) {
        const P = t.get(E)?.column;
        P != null && c(P, ss(R, n) + 2 * Y.minPad);
      }
      for (const E of T.changes) {
        if (E.kind !== "update" || E.table !== r.id || !E.previous) continue;
        const R = t.get(E.target)?.column;
        if (R == null) continue;
        const P = ss(E.previous.value, n), W = ss(E.value, n);
        c(R, P + (P > 0 && W > 0 ? Y.oldGap : 0) + W + 2 * Y.minPad);
      }
    }
    const l = [], h = /* @__PURE__ */ new Map();
    let u = Y.gutter;
    for (const T of r.columns) {
      const E = M0(t, e, T);
      for (const G of [T.label, ...en(t, T.global, "label")]) c(T.id, Y.padX + n.width(G, ge.column) + (E ? Y.markGap + Y.markSize : 0) + Y.labelEnd);
      for (const G of [...T.sublabel !== null ? [T.sublabel] : [], ...en(t, T.global, "sublabel")]) c(T.id, n.width(G, ge.sub) + 2 * Y.minPad);
      const R = (i.columns.get(T.id) ?? 0) * Jt, P = Math.max(Y.barMin, a.get(T.id) ?? 0);
      P > R + 0.01 && h.set(T.id, P - R);
      const W = Math.max(R, P);
      l.push({ id: T.id, global: T.global, x: u, width: W, align: T.align }), u += W;
    }
    const d = [r.def.label, ...en(t, r.id, "label")], f = en(t, r.id, "badge"), p = Math.max(0, ...d.map((T) => n.width(T, ge.title))), m = r.def.change !== void 0 || Fl(t, r.id), b = Math.max(0, ...f.map((T) => yt(T, n))), g = Y.titlePadX + p + (m ? Y.markGap + Y.markSize : 0) + (b > 0 ? Y.badgeGap + b : 0) + Y.titleRight, x = (fe.tablePad + i.title) * Jt, $ = Math.max(i.width * Jt, u + Y.right, g), y = Y.title + (Y.header - ge.column.line) / 2, w = y + ge.column.line, M = Y.title + Y.header + (i.sub ? Y.sub : 0), O = r.rows.map((T, E) => ({ id: T.id, global: T.global, y: M + E * Y.row })), S = M + O.length * Y.row + Y.bottom;
    o.push({
      id: r.id,
      width: $,
      height: S,
      box: { id: r.id, width: $, height: S, titleNeed: g, sub: i.sub, marked: m, labelY: y, subY: w, rowsTop: M, columns: l, rows: O, estimate: { width: i.width * Jt, height: i.height * Jt }, over: { columns: h, title: Math.max(0, g - x) } }
    });
  }
  return o;
}
function _0(t, e) {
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
class E0 {
  constructor(e, n, s) {
    this.model = e, this.estimate = Nl(e, n), this.sized = S0(e, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(e) {
    const n = Ll([...this.estimate.tables.values()], e, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(e) {
    const { lines: n, key: s } = this.choose(e), o = _0(this.sized, n), r = /* @__PURE__ */ new Map();
    return this.sized.forEach((i, a) => {
      const c = o.rects[a];
      r.set(i.id, { ...i.box, x: c.x, y: c.y });
    }), { tables: r, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const Xn = /* @__PURE__ */ new Map(), z0 = 64;
function O0(t) {
  const e = JSON.stringify(t), n = Xn.get(e);
  if (n) return n;
  const s = R0(t);
  if (Xn.size >= z0) {
    const o = Xn.keys().next().value;
    o !== void 0 && Xn.delete(o);
  }
  return Xn.set(e, s), s;
}
function T0(t) {
  const e = /* @__PURE__ */ new Set(), n = (s) => e.add(hs(s));
  for (const s of t.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of t.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...e].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function A0(t) {
  const e = new Wr(t);
  return Nl(e, $0(e));
}
function R0(t) {
  const e = A0(t), n = T0(t), s = t.tables.length > 1;
  return {
    width: e.pictureWidth,
    height: e.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${be(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const yn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, P0 = ["left", "right"], Wl = mo([Ge().meta({ maxLength: X.valueText.hard }), Rr(), wn(), ym()]), Hr = Xs(Ge().min(1), Wl).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), Gl = xt(P0).optional().describe("left (default) or right, for numbers"), Hl = go.optional().describe("Type or constraint as the code declares it, drawn under the header"), I0 = je({
  id: nt,
  label: _t.describe("The real column name"),
  sublabel: Hl,
  align: Gl,
  ...St
}), C0 = je({
  id: nt,
  cells: Hr,
  ...St
}), j0 = je({
  id: nt,
  label: _t.describe("The real table name"),
  hidden: wn().optional(),
  columns: Me(I0).max(yn.columns.hard).meta({ minItems: 1 }),
  rows: Me(C0).max(yn.rows.hard),
  ...St
}), Ul = rs().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), Bl = {
  note: St.note,
  ref: Me(Uc).max(X.refEntries.hard).optional(),
  data: Bc.optional()
}, L0 = je({
  id: nt,
  cells: Hr,
  ...Bl,
  change: Ul
}), N0 = je({
  id: nt,
  label: _t.describe("The real column name"),
  sublabel: Hl,
  align: Gl,
  ...Bl,
  change: Ul
}), Z0 = je({
  table: ct.describe("Id of the table this entry changes"),
  insert: L0.optional().describe("A new row, appended after the last row and marked as added"),
  update: Ge().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: Hr.optional().describe('With "update": the new values by column id'),
  delete: Ge().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: N0.optional().describe("A new column, appended after the last column and marked as added"),
  fill: Wl.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Ge().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), D0 = {
  tables: Me(j0).min(1).max(yn.tables.hard)
}, F0 = {
  apply: Me(Z0).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, W0 = bo("table", D0, F0);
function Ia(t, e, n) {
  const s = t.get(e)?.type;
  return s === void 0 || s === "table" || n.exists.has(e);
}
function Vl(t, e) {
  const n = t.get(e), s = t.createdAt(e);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = t.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function G0(t, e) {
  let n;
  for (const s of e.changes) s.target === t && (n = `${s.kind}:${t}`);
  return n;
}
function Ca(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const o = (r, i) => n.changes.some((a) => a.kind === r && a.target === i) ? `${r}:${i ?? ""}` : void 0;
  if (s.type === "row") return o("insert", e);
  if (s.type === "column") return o("addColumn", e);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Xl(t) {
  return {
    initial: () => Zl(t),
    lasting: (e, n, s, o) => Gr(t, e, n.apply, o, s),
    moment: (e, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (e, n) => Ia(t, e, n),
    gateReason: (e, n) => Ia(t, e, n.lasting) ? void 0 : Vl(t, e),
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
      timing: { at: "t0", duration: _e.main }
    })),
    carries: (e, n, s) => n === "mark" ? G0(e, s.cur.lasting) : void 0
  };
}
function Ur(t, e, n, s) {
  const o = hs(n), r = typeof n == "string" ? "" : " as text";
  o.length > X.valueText.hard ? t.error(e, `The value ${s} is ${String(o.length)} characters long${r}; the limit is ${String(X.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > X.valueText.recommended && t.warn(e, `The value ${s} is ${String(o.length)} characters long${r}; up to ${String(X.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function ja(t, e, n) {
  for (const [s, o] of Object.entries(n)) Ur(t, [...e, s], o, `in ${A(s)}`);
}
function La(t, e, n, s, o, r) {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, r);
}
function H0(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The table id ${A(s.id)} is already used at ${tn(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of t.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${A(s.id)} is already used in this table at ${tn(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of t.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${A(s.id)} is already used in this table at ${tn(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  e.tables.length > yn.tables.recommended && n.warn(["tables"], `${String(e.tables.length)} tables in one scene; up to ${String(yn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), e.tables.forEach((s, o) => {
    const r = ["tables", o];
    mt(n, r, s), s.columns.forEach((l, h) => mt(n, [...r, "columns", h], l));
    const i = t.tables.get(s.id), a = i?.index === o ? i : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, h) => {
      const u = [...r, "rows", h];
      mt(n, u, l);
      for (const [d, f] of Object.entries(l.cells)) {
        const p = [...u, "cells", d];
        if (Ur(n, p, f, `in ${A(d)}`), c.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${A(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${A(d)} in ${A(s.id)}.`, et(d, c) ?? `Columns of ${A(s.id)}: ${be(c)}.`);
      }
    }), a && U0(n, r, a);
  });
}
function U0(t, e, n) {
  const s = n.rows.some((r) => r.insertedAt >= 0), o = n.columns.some((r) => r.addedAt >= 0);
  La(t, [...e, "rows"], n.rows.length, yn.rows, `rows in ${A(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), La(t, [...e, "columns"], n.columns.length, yn.columns, `columns in ${A(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function B0(t, e) {
  return {
    error: (n, s, o) => t.error([...e, ...n], s, o),
    warn: (n, s, o) => t.warn([...e, ...n], s, o)
  };
}
function V0(t, e, n, s, o, r) {
  const i = ["steps", n];
  Gr(t, s.lasting, e.apply, n, null, B0(r, i)), (e.apply ?? []).forEach((a, c) => {
    const l = [...i, "apply", c];
    a.insert && (mt(r, [...l, "insert"], a.insert), ja(r, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && mt(r, [...l, "addColumn"], a.addColumn), a.cells && ja(r, [...l, "cells"], a.cells), a.fill !== void 0 && Ur(r, [...l, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(e[a] ?? {})) {
      const l = t.get(c);
      if (!l || l.type === "table" || o.lasting.exists.has(c)) continue;
      const h = t.createdAt(c);
      r.error([...i, a, c], `${A(c)} does not exist at this step: ${Vl(t, c)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(e.mark ?? {})) {
    const l = t.get(a);
    if (!l || c === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && h?.deleted.has(l.row) && r.error([...i, "mark", a], `${A(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && h?.removed.has(l.column) && r.error([...i, "mark", a], `${A(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function X0(t, e) {
  t.tables.forEach((n, s) => {
    n.columns.length === 0 && e.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), t.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, r) => {
      o.insert?.change !== void 0 && e.error(["steps", s, "apply", r, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && e.error(["steps", s, "apply", r, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function Y0(t, e, n) {
  const s = n.sink;
  X0(t, s);
  const o = new Wr(e);
  if (H0(o, e, s), Ze(s, ["title"], e.title, X.sceneTitle, "The title"), Ze(s, ["summary"], e.summary, X.summary, "The summary"), wo(s, e.steps.length, n.inDeck), s.errors.length > 0) return;
  const r = new hn(o.index, e.steps, Xl(o)), i = r.refs(s);
  e.steps.forEach((a, c) => {
    i.checkCommon(c, a), V0(o, a, c, r.state(c - 1), r.state(c), s);
  });
}
function io(t, e) {
  const n = t.lasting.tables.get(e.table)?.values;
  return n?.has(e.id) ? n.get(e.id) : void 0;
}
function ao(t, e) {
  const n = t.lasting.tables.get(e.table);
  return e.row !== null && n?.deleted.has(e.row) === !0 || e.column !== null && n?.removed.has(e.column) === !0;
}
function gr(t, e) {
  if (ao(t, e)) return "removed";
  const n = t.objects.get(e.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = e.containers;
  return t.objects.get(s ?? "")?.mark ?? t.objects.get(o ?? "")?.mark ?? null;
}
function Ds(t) {
  return t === "removed" ? 1 : 0;
}
function J0(t, e, n, s, o, r) {
  if (!e) return 0;
  if (t) return 1;
  const i = Qe(n === void 0 ? void 0 : s.byId.get(n), o);
  return r === "reduced" ? i > 0 ? 1 : 0 : Pt(i);
}
function K0(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = (m) => Qe(m === void 0 ? void 0 : o.byId.get(m), i), h = e.objectFrames(n, i, o, r, (m) => l(Ca(t, m, c.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = mn(i, r);
  for (const m of t.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const P = a.lasting.exists.has(m.id), W = c.lasting.exists.has(m.id);
      (m.type === "row" ? u : d).set(m.id, J0(P, W, Ca(t, m.id, c.lasting), o, i, r));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const b = io(c, m), g = c.moment.updates.get(m.id), x = [];
    let $ = 1;
    if (g) {
      const P = l(`update:${m.id}`);
      if (g.previous) {
        const W = ye(2 * P), G = ye(2 * P - 1);
        $ = G, r === "reduced" ? (W < 1 && x.push({ value: g.previous.value, beside: b, place: 0, opacity: 1 - W, struck: 0, leaving: !1 }), G > 0 && x.push({ value: g.previous.value, beside: b, place: 1, opacity: G, struck: 1, leaving: !1 })) : x.push({ value: g.previous.value, beside: b, place: Pt(W), opacity: 1, struck: W, leaving: !1 });
      } else
        $ = P;
    }
    const y = a.moment.updates.get(m.id);
    y?.previous && p > 0 && x.unshift({ value: y.previous.value, beside: io(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const w = h.get(m.id), M = ao(a, m), O = ao(c, m), S = gr(a, m), T = gr(c, m);
    let E = 1;
    if (M !== O) {
      const [P, W] = m.containers;
      E = l(c.lasting.changes.some((G) => G.kind === "delete" && G.target === P) ? `delete:${P ?? ""}` : `removeColumn:${W ?? ""}`);
    } else if (S !== T) {
      const P = h.get(m.id)?.mark, W = h.get(m.containers[0] ?? "")?.mark, G = h.get(m.containers[1] ?? "")?.mark;
      E = P && P.from !== P.to ? P.p : W && W.from !== W.to ? W.p : G && G.from !== G.to ? G.p : 1;
    }
    const R = He(M ? 1 : 0, O ? 1 : 0, M !== O ? E : 1);
    f.set(m.id, {
      id: m.id,
      value: b,
      valueIn: $,
      olds: x,
      struck: S === T ? Ds(T) : He(Ds(S), Ds(T), E),
      own: w?.mark ?? ut(null, null, 1),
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
function Na(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = r ? mn(s, o) : 0, l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of t.index.objects.values()) {
    const f = i.lasting.exists.has(d.id);
    if (d.type === "row" ? l.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = i.moment.updates.get(d.id), m = i.objects.get(d.id)?.mark ?? null, b = ao(i, d);
    u.set(d.id, {
      id: d.id,
      value: io(i, d),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, beside: io(i, d), place: 1, opacity: c, struck: 1, leaving: !0 }] : [],
      struck: Ds(gr(i, d)),
      own: ut(m, m, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: l, columns: h, cells: u };
}
const Yt = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, q0 = 6, No = 4, Os = 8;
function $o(t, e) {
  return new bt(t, e, Dt, (n, s) => ({ element: rn(n, s), dots: [] }));
}
function co(t) {
  return t > 0 ? `color-mix(in srgb, var(--rv-text-3) ${k(t * 100)}%, var(--rv-text))` : null;
}
function Mo(t, e) {
  return e ? `${t} rv-m-${e}` : t;
}
class Za {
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
      K(this.root, 0);
      return;
    }
    (!Object.is(e, this.value) || this.shown === "") && (this.value = e, this.shown = hs(e), this.text.textContent = this.shown, F(this.text, "class", e === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Dl(e))), F(this.text, "x", n), F(this.text, "y", s + 0.5), F(this.text, "text-anchor", o), F(this.text, "style", e === null || co(i) === null ? null : `fill: ${co(i) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    F(this.strike, "x1", a - 1), F(this.strike, "x2", a + this.width + 1), F(this.strike, "y1", s + 1), F(this.strike, "y2", s + 1), K(this.strike, this.width > 0 ? i : 0), K(this.root, r);
  }
}
class Q0 {
  constructor(e, n, s, o, r, i, a) {
    this.doc = e, this.id = o, this.rect = r, this.align = i, this.env = a, this.root = z(e, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Wt(e, this.ringRoot);
    const c = Te(r, -2), l = Ye(c.x, c.y, c.width, c.height, Yt.radius);
    this.outlines = [0, 1].map(() => ({ el: z(e, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = z(e, "g", {}, this.root), this.value = new Za(e, this.root, a), this.glyph = $o(e, this.root);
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
    if (K(this.root, s), K(this.ringRoot, s), !e || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", r = this.rect.y + this.rect.height / 2, i = this.alignedX();
    this.value.draw(n.value, i, r, o, n.valueIn, n.struck);
    const a = (d) => d === void 0 ? 0 : ss(d, this.env.measure), c = (d, f) => o === "end" ? [d - f, d] : [d, d + f], l = n.olds.map((d) => ({ piece: d, at: He(i, this.sideX(a(d.beside)), d.place), width: ro(d.value, this.env.measure) })), h = [
      { extent: c(i, n.value === void 0 ? 0 : ro(n.value, this.env.measure)), opacity: n.valueIn },
      ...l.filter((d) => !d.piece.leaving).map((d) => ({ extent: c(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < l.length; ) this.olds.push(new Za(this.doc, this.oldLayer, this.env));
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
          const x = Math.max(b[0] - g.extent[1], g.extent[0] - b[1], 0);
          m *= Math.max(0, 1 - Yt.giveWay * g.opacity * (1 - Math.min(1, x / Y.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, r, o, m, Math.max(p.piece.struck, n.struck));
    }), Ce(n.own).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, F(m.el, "class", Mo("rv-table-cellmark", d))), K(m.el, d === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Yt.inset, y: this.rect.y + this.rect.height - Yt.inset, scale: Yt.glyphScale }, 0), K(this.glyph.group, n.ownShare);
    const u = Te(this.rect, -2);
    this.rings.draw(e.pulses, (d) => ({ d: Ye(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, Yt.radius + d) }));
  }
}
class ew {
  constructor(e, n, s, o, r, i) {
    this.id = o, this.table = r, this.box = i, this.root = z(e, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Wt(e, this.ringRoot);
    const a = r.x + Y.gutter / 2, c = r.y + i.y;
    this.bars = [0, 1].map(() => ({ el: z(e, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + Y.row - 1 }, this.root), mark: void 0 })), this.glyph = $o(e, this.root);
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
    if (K(this.root, s), K(this.ringRoot, s), !e || s <= 0) return;
    Ce(e.mark).forEach(([r, i], a) => {
      const c = this.bars[a];
      c && (c.mark !== r && (c.mark = r, F(c.el, "class", Mo("rv-table-bar", r))), K(c.el, r === null ? 0 : i));
    }), this.glyph.draw(e.mark, { x: this.table.x + Y.gutter / 2, y: this.table.y + this.box.y + Y.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(e.pulses, (r) => ({ d: Ye(o.x - r, o.y - r, o.width + 2 * r, o.height + 2 * r, 4 + r) }));
  }
}
class tw {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.table = r, this.box = i, this.root = z(e, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = z(e, "g", {}, s), this.rings = new Wt(e, this.ringRoot);
    const c = r.y + Y.title + Y.barTop, l = r.x + i.x + 4, h = r.x + i.x + i.width - 4;
    this.bars = [0, 1].map(() => ({ el: z(e, "line", { class: "rv-table-bar", x1: l, x2: h, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = $o(e, this.root), this.labels = [0, 1].map(() => new it(e, this.root, "rv-table-col", ge.column, a.measure)), this.subs = [0, 1].map(() => new it(e, this.root, "rv-table-sub rv-mono", ge.sub, a.measure));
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
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + ge.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - Y.padX : this.table.x + this.box.x + Y.padX;
  }
  rect(e) {
    return { x: this.table.x + this.box.x, y: this.table.y + Y.title, width: this.box.width, height: e - (this.table.y + Y.title) };
  }
  draw(e, n) {
    const s = e ? e.visible * vt(e) : 0;
    if (K(this.root, s), K(this.ringRoot, s), !e || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", r = tt(e.mark, "removed");
    Ce(e.label).forEach(([a, c], l) => {
      const h = this.labels[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: ge.column.line }), h.opacity(c), h.strike(r), h.fill(co(r)), l === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), Ce(e.sublabel).forEach(([a, c], l) => {
      const h = this.subs[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: ge.sub.line }), h.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), Ce(e.mark).forEach(([a, c], l) => {
      const h = this.bars[l];
      h && (h.mark !== a && (h.mark = a, F(h.el, "class", Mo("rv-table-bar", a))), K(h.el, a === null ? 0 : c));
    }), this.glyph.draw(e.mark, { ...this.glyphAt(this.labelWidth), scale: Y.markScale }, 0);
    const i = this.rect(n);
    this.rings.draw(e.pulses, (a) => ({ d: Ye(i.x - a, i.y - a, i.width + 2 * a, i.height + 2 * a, 4 + a) }));
  }
}
class nw {
  constructor(e, n, s, o, r) {
    this.id = s, this.box = o, this.back = z(e, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Wt(e, z(e, "g", {}, this.back)), this.fill = z(e, "path", { class: "rv-table-fill" }, this.back), this.titleBar = z(e, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = z(e, "line", { class: "rv-table-rule" }, this.back), this.headRule = z(e, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => z(e, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = z(e, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: z(e, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new it(e, this.front, "rv-table-title", ge.title, r.measure)), this.glyph = $o(e, this.front), this.badge = new Zn(e, this.front, r);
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
    if (K(this.back, r), K(this.front, r), !e || r <= 0) return;
    const { x: i, y: a } = this.box, c = Y.radius, l = Ye(i, a, n, s, c);
    F(this.fill, "d", l);
    const h = Y.title;
    F(this.titleBar, "d", `M${k(i + c)} ${k(a)}H${k(i + n - c)}A${c} ${c} 0 0 1 ${k(i + n)} ${k(a + c)}V${k(a + h)}H${k(i)}V${k(a + c)}A${c} ${c} 0 0 1 ${k(i + c)} ${k(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      F(d, "x1", i), F(d, "x2", i + n), F(d, "y1", f), F(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (F(d, "x1", i + 1), F(d, "x2", i + n - 1), F(d, "y1", a + p.y), F(d, "y2", a + p.y), K(d, o[f + 1] ?? 0));
    }), Ce(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, F(m.el, "class", Mo("rv-outline", d))), F(m.el, "d", l), K(m.el, f));
    });
    const u = tt(e.mark, "removed");
    Ce(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: i + Y.titlePadX, y: a + (h - ge.title.line) / 2, anchor: "start", width: 1e5, line: ge.title.line }), m.opacity(f), m.strike(u), m.fill(co(u)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(e.mark, { x: i + Y.titlePadX + this.titleWidth + Y.markGap + Y.markSize / 2, y: a + h / 2, scale: Y.markScale }, 0), this.badge.draw(e.badge, { x: i + n - Y.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(e.pulses, (d) => ({ d: Ye(i - d, a - d, n + 2 * d, s + 2 * d, c + d) }));
  }
}
function Da(t, e, n) {
  let s = Y.gutter;
  for (const i of t.columns) s += i.width * n(i.global);
  s += Y.right;
  const o = t.rows.map((i) => e(i.global)), r = t.rowsTop + o.reduce((i, a) => i + a * Y.row, 0) + Y.bottom;
  return { width: Math.max(t.titleNeed, s), height: r, shares: o };
}
class sw {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.sizes = new E0(e.model, e.states.map((r) => r.lasting), n.measure), this.layout = this.sizes.layout(Pa(n.aspect)), this.element = z(s, "g", { class: "rv-scene rv-table-scene" });
    const o = z(s, "defs", {}, this.element);
    this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    for (const [r, i] of this.layout.tables) {
      if (!this.model.tables.get(r)) continue;
      const c = new nw(s, this.content, r, i, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, h = z(s, "clipPath", { id: l }, o), u = z(s, "path", {}, h), d = z(s, "g", { "clip-path": `url(#${l})` }, this.content), f = z(s, "g", {}, d), p = z(s, "g", {}, d), m = z(s, "g", {}, d), b = z(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const g = [];
      for (const x of i.rows)
        for (const $ of i.columns)
          g.push(new Q0(s, f, b, `${x.global}.${$.id}`, { x: i.x + $.x, y: i.y + x.y, width: $.width, height: Y.row }, $.align, n));
      this.parts.set(r, {
        box: i,
        frame: c,
        clip: u,
        columns: i.columns.map((x) => new tw(s, m, b, x.global, i, x, n)),
        rows: i.rows.map((x) => new ew(s, p, b, x.global, i, x)),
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
    return this.sizes.choose(Pa(e)).key === this.layout.key;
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
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Te(gt(s), q0), scale: 1 };
  }
  extentAt(e, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return Da(e, s, s);
  }
  titleWidthOf(e, n) {
    const s = n.objects.get(e)?.label ?? this.model.get(e)?.label ?? "";
    return this.env.measure.width(s, ge.title);
  }
  columnLabelRect(e, n, s, o) {
    const r = s.objects.get(e.id), i = o ? r?.sublabel ?? null : r?.label ?? null;
    if (i === null) return null;
    const a = this.env.measure.width(i, o ? ge.sub : ge.column);
    return { x: e.box.align === "right" ? e.textX() - a : e.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? ge.sub.line : ge.column.line };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const r = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + Y.titlePadX - No, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(e, r)) + 2 * No, height: Y.title - 8 };
    if (s.type === "column") {
      const i = o.columns.find((c) => c.id === e), a = i ? this.columnLabelRect(i, o.box, r, !1) : null;
      return a ? Te(a, No) : this.partRect(e);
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
    const s = this.state(e), o = [], r = [], i = (c, l) => o.push({ x: c - Os, y: l - Os, width: 2 * Os, height: 2 * Os });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const h = l.box, u = this.extentAt(h, s), d = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (o.push({ x: h.x + Y.titlePadX - 2, y: h.y + 6, width: f + 4, height: Y.title - 12 }), d?.mark && i(h.x + Y.titlePadX + f + Y.markGap + Y.markSize / 2, h.y + Y.title / 2), d?.badge) {
        const $ = yt(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - Y.badgeInset + 8 - $, y: h.y + Y.title / 2 - 10, width: $, height: 20 });
      }
      const p = h.x, m = h.y, b = p + u.width, g = m + u.height;
      r.push([
        { x: p, y: m },
        { x: b, y: m },
        { x: b, y: g },
        { x: p, y: g },
        { x: p, y: m }
      ]);
      const x = [m + Y.title, m + h.rowsTop, ...h.rows.filter(($) => s.lasting.exists.has($.global)).map(($) => m + $.y + Y.row)];
      for (const $ of x) $ < g && r.push([{ x: p, y: $ }, { x: b, y: $ }]);
      for (const $ of h.columns) s.lasting.exists.has($.global) && r.push([{ x: p + $.x + $.width, y: m + Y.title }, { x: p + $.x + $.width, y: g }]);
      for (const $ of l.columns) {
        if (!s.drawn.has($.id)) continue;
        for (const w of [!1, !0]) {
          const M = this.columnLabelRect($, h, s, w);
          M && o.push(Te(M, 2));
        }
        const y = this.columnLabelRect($, h, s, !1);
        if (s.objects.get($.id)?.mark) {
          const w = $.glyphAt(y?.width ?? 0);
          i(w.x, w.y);
        }
      }
      for (const $ of l.rows)
        s.drawn.has($.id) && s.objects.get($.id)?.mark && i(h.x + Y.gutter / 2, h.y + $.box.y + Y.row / 2);
      for (const $ of l.cells) {
        if (!s.drawn.has($.id)) continue;
        const y = s.lasting.tables.get(c)?.values, w = y?.has($.id) ? y.get($.id) : void 0, M = w === void 0 ? 0 : ss(w, this.env.measure), O = s.moment.updates.get($.id), S = O?.previous ? ro(O.previous.value, this.env.measure) : 0, T = M + (S > 0 ? S + (M > 0 ? Y.oldGap : 0) : 0);
        if (T > 0) {
          const E = $.align === "right" ? $.alignedX() - T : $.alignedX();
          o.push({ x: E - 2, y: $.rect.y + $.rect.height / 2 - ge.value.line / 2, width: T + 4, height: ge.value.line });
        }
        s.objects.get($.id)?.mark && i($.rect.x + Yt.inset, $.rect.y + $.rect.height - Yt.inset);
      }
    }
    const a = { rects: o, lines: r };
    return this.obstacleCache.set(e, a), a;
  }
  draw(e, n) {
    for (const [s, o] of this.parts) {
      const r = o.box, i = Da(r, (c) => e.rows.get(c) ?? 0, (c) => e.columns.get(c) ?? 0);
      o.frame.draw(e.objects.get(s), i.width, i.height, i.shares), F(o.clip, "d", Ye(r.x, r.y, i.width, i.height, Y.radius));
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
class ow {
  constructor(e) {
    this.scene = e, this.model = new Wr(e), this.machine = new hn(this.model.index, e.steps, Xl(this.model));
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
    return e < 0 ? Na(this.model, this.machine, -1, 0, o, !1) : K0(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Na(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new sw(this, e);
  }
}
function vn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function rw(t) {
  return vn({ ...t, align: t.align ?? "left" });
}
function iw(t) {
  const { change: e, ...n } = t;
  return vn({ ...n, align: t.align ?? "left" });
}
function aw(t) {
  const { columns: e, rows: n, ...s } = t;
  return { ...vn({ ...s }), columns: e.map(rw), rows: n.map((o) => vn({ ...o, cells: { ...o.cells } })) };
}
function cw(t) {
  const { addColumn: e, insert: n, cells: s, ...o } = t, r = vn({ ...o });
  if (n) {
    const { change: i, ...a } = n;
    r.insert = vn({ ...a, cells: { ...a.cells } });
  }
  return s && (r.cells = { ...s }), e && (r.addColumn = iw(e)), r;
}
function lw(t) {
  const { apply: e, ...n } = t, s = vn({ ...n });
  return e && (s.apply = e.map(cw)), s;
}
function hw(t) {
  const e = {
    version: 1,
    template: "table",
    title: t.title,
    tables: t.tables.map(aw),
    steps: t.steps.map(lw)
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const uw = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(ge.title.size)}px; font-weight: ${String(ge.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(ge.column.size)}px; font-weight: ${String(ge.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(ge.sub.size)}px; font-weight: ${String(ge.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(ge.value.size)}px; font-weight: ${String(ge.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, dw = vo({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: W0,
  css: uw,
  normalise: hw,
  check: (t, e, n) => {
    Y0(t, e, n);
  },
  size: (t) => O0(t),
  engine: (t) => new ow(t)
}), fw = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: ky,
  pipeline: d0,
  sequence: vv,
  table: dw
}, Symbol.toStringTag, { value: "Module" })), lo = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Fa(t) {
  const e = lo.indexOf(t);
  return e < 0 ? lo.length : e;
}
const us = new Map(
  Object.values(fw).sort((t, e) => Fa(t.name) - Fa(e.name) || (t.name < e.name ? -1 : t.name > e.name ? 1 : 0)).map((t) => [t.name, t])
), Mn = "http://www.w3.org/2000/svg";
class pw {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = yr();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: _e.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: ut(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, o) {
    if (e < 0) return this.base([]);
    const r = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = mn(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = Qe(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = mn(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new mw(this.scene, e);
  }
}
const Sn = { x: 0, y: 0, width: 420, height: 160 };
class mw {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(Mn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Mn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Mn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(Mn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Sn.width)), o.setAttribute("height", String(Sn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(Mn, "text");
    r.setAttribute("x", String(Sn.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(Mn, "text");
    i.setAttribute("x", String(Sn.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Sn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Sn }], lines: [] };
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
const gw = { drawn: us, named: lo };
function Yl(t) {
  return ag(t, gw);
}
function bw(t) {
  const e = us.get(t.template);
  return e ? e.engine(t) : new pw(t);
}
function Jl(t) {
  return new cg(t, bw);
}
function Kl(t) {
  const e = Yl(t);
  if (!e.ok) throw new Va(e.issues, e.warnings);
  return Jl(e.value);
}
function Lw(t) {
  const e = Kl(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const yw = `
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
  font-family: ${nr};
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
.rv-root text { font-family: ${nr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${el}; }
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
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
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
function vw(t) {
  return yw.replace(/PREFIX/g, t);
}
const ql = {
  maxScale: ae.maxScale,
  pad: ae.pad
};
function Ql(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Zo(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = ql.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function ww(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = Ql(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, h = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: h - (c - o.y) / r, zoom: r };
}
function qn(t, e) {
  const n = Ql(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Do(t, e, n, s) {
  const o = qn(t, e);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Pe = {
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
class xw {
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
    const s = /* @__PURE__ */ new Set(), o = pl(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = z(this.doc, "g", {}, this.titleLayer), c = z(this.doc, "rect", { class: "rv-title-rule", x: Ie.titleX, y: Ie.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new it(this.doc, a, "rv-title-text", j.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: Ie.titleX + 13, y: Ie.titleY, anchor: "start", width: o, line: j.title.line }), F(i.rule, "height", Math.max(1, i.text.lineCount()) * j.title.line - 4), K(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = Ie.noteMax) {
    const s = Je(e, j.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, j.callout));
    return { width: Math.ceil(o) + 2 * Ie.notePadX, height: s.length * j.callout.line + 2 * Ie.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = Pe.bigShare * r.width * r.height, c = i.filter((h) => h.width * h.height <= a);
    let l = null;
    return [Ie.noteMax, ...Pe.narrower.filter((h) => h < Ie.noteMax)].forEach((h, u) => {
      if (l && l.score < Pe.cover) return;
      const d = this.placeWrapped(e, h, n, s, o, r, c), f = d.score + u * Pe.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Ie.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, h = c.height, u = s.x + s.width / 2, d = s.y + s.height / 2, f = (M) => Math.max(i.x, Math.min(i.x + i.width - l, M)), p = (M) => Math.max(i.y, Math.min(i.y + i.height - h, M)), m = [];
    for (const M of Pe.rings) {
      const O = Ie.noteGap + M;
      for (const S of Pe.angles) {
        const T = Math.cos(S * Math.PI / 180), E = -Math.sin(S * Math.PI / 180), R = Math.min(
          Math.abs(T) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(T) : 1 / 0,
          Math.abs(E) > 1e-6 ? (s.height / 2 + O + h / 2) / Math.abs(E) : 1 / 0
        );
        m.push([f(u + T * R - l / 2), p(d + E * R - h / 2)]);
      }
    }
    const b = Math.min(Pe.grid, Math.max(Pe.gridMin, Math.round(Math.min(i.width, i.height) / Pe.gridCells)));
    for (let M = i.y; M <= i.y + i.height - h; M += b)
      for (let O = i.x; O <= i.x + i.width - l; O += b) m.push([O, M]);
    const g = (M) => kn(M, s) >= 0.5 * Math.min(M.width * M.height, s.width * s.height), x = o.rects.filter((M) => !g(M)), $ = [];
    for (const M of o.lines)
      for (let O = 0; O + 1 < M.length; O++) {
        const S = M[O], T = M[O + 1];
        $.push([S.x, S.y, T.x, T.y]);
      }
    let y = m[0] ?? [u, d], w = 1 / 0;
    return m.forEach(([M, O], S) => {
      const T = { x: M, y: O, width: l, height: h }, E = Math.max(M, Math.min(u, M + l)), R = Math.max(O, Math.min(d, O + h)), P = Math.max(s.x, Math.min(E, s.x + s.width)), W = Math.max(s.y, Math.min(R, s.y + s.height));
      let G = S * Pe.order + Math.hypot(E - P, R - W) * Pe.length;
      kn(T, s) > 0 && (G += Pe.forbid);
      for (const te of a) (kn(T, te) > 0 || kn(te, s) === 0 && Wn(E, R, P, W, te)) && (G += Pe.forbid);
      for (const te of r) {
        if (G >= w) return;
        kn(T, te.bubble) > 0 && (G += Pe.forbid), Wn(E, R, P, W, te.bubble) && (G += Pe.forbid);
        const [ie, ce, de, V] = te.leader;
        Wn(ie, ce, de, V, T) && (G += Pe.forbid);
      }
      let ue = 0, oe = 0;
      for (const te of x) {
        if (G >= w) return;
        const ie = kn(T, te);
        ie > 0 && (ue += ie, oe++), Wn(E, R, P, W, te) && (G += Pe.leaderText);
      }
      ue > 0 && (G += Pe.cover + oe * Pe.object + ue * Pe.area);
      for (const [te, ie, ce, de] of $) {
        if (G >= w) return;
        Wn(te, ie, ce, de, T) && (G += Pe.line);
      }
      G < w && (w = G, y = [M, O]);
    }), { score: w, placement: { dx: y[0] - u, dy: y[1] - d, width: l, height: h, wrap: n } };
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
      for (const [x, $] of this.notes) Wa(x, e.key) > 0 && (p === null || Wa(x, this.keyOf(p)) < 0) && (p = $.root);
      this.noteLayer.insertBefore(f, p);
      const m = z(this.doc, "line", { class: "rv-note-leader" }, f), b = z(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), g = z(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: g, leader: m, dot: b, text: new it(this.doc, f, "rv-note-text", j.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    F(o.box, "x", a), F(o.box, "y", c), F(o.box, "width", s.width), F(o.box, "height", s.height), o.text.set(e.text, { x: a + Ie.notePadX, y: c + Ie.notePadY, anchor: "start", width: s.wrap + 1, line: j.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), h = Math.max(c, Math.min(i, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return F(o.leader, "x1", l), F(o.leader, "y1", h), F(o.leader, "x2", u), F(o.leader, "y2", d), F(o.dot, "cx", u), F(o.dot, "cy", d), K(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function Wa(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
function eh(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: hb(t),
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
const kw = ["light", "dark", "auto"], $w = ["full", "reduced", "auto"], Ga = ["step", "error", "select", "interact"], Ha = Xa([]);
let Mw = 0;
const Sw = 16 / 9;
class Br {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? Kl(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = Ua(o.theme ?? "auto"), this.motionSetting = Ba(o.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Mw)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [vw(this.prefix), ...[...us.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(nl, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = z(a, "g", { class: "rv-stage" }, this.svg), this.hud = new xw(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = Ha;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Sw;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), o = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    F(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(e.index, { view: o, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : Ha, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = Ua(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = Ba(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !Ga.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${Ga.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, lh(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = ls(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: ql.pad };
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
    for (const [g, x] of this.views)
      g !== n.index && g !== f?.index && F(x.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const g = this.views.get(f.index);
      if (g) {
        const x = this.program.at(e - 1).step, $ = f.engine.leaving(x, this.t, this.motion), y = this.viewport(f), w = Zo(g.view.bounds($.common.camera.to, { step: x, frame: $ }), y);
        this.place(g, w, 1, y), F(g.view.element, "visibility", null), K(g.view.element, 1 - h), g.view.draw($, { zoom: w.zoom, fromZoom: w.zoom, toZoom: w.zoom, p: 1 }), u.push(...$.common.titles.map((M) => ({ ...M, opacity: M.opacity * (1 - h) })));
        for (const M of $.common.callouts) d.push({ frame: { ...M, opacity: M.opacity * (1 - h) }, placed: g, at: { step: x, frame: $ }, camera: w, target: w, viewport: y });
      }
    }
    const p = r.common.camera.p, m = this.running && !l && r.common.camera.fade >= 1 && p > 0 && p < 1, b = m ? a.from : a.view;
    this.place(s, b, r.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), F(s.view.element, "visibility", null), K(s.view.element, h), s.view.draw(r, { zoom: b.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, r.common.camera.fade, i), this.hud.drawTitles(u, this.width);
    for (const g of r.common.callouts) {
      const x = g.step === o ? a.to : a.from;
      d.push({ frame: g, placed: s, at: { step: o, frame: r }, camera: a.view, target: x, viewport: i });
    }
    return this.drawNotes(d), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = Zo(e.bounds(r.from, { step: s - 1, frame: n }), o), a = Zo(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: ww(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = qn(n, o);
    F(e.view.world, "transform", rt(r.x, r.y, r.scale)), K(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const o = qn(e.from, e.viewport), r = qn(e.view, e.viewport), i = r.scale / o.scale, a = r.x - i * o.x, c = r.y - i * o.y;
      n = `translate(${k(a)}px, ${k(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = rt(-a / i, -c / i, 1 / i);
    }
    F(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = qn(n, o), a = z(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: rt(i.x, i.y, i.scale) });
    K(a, 1 - s), a.appendChild(r), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, o) {
    const r = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const h = e.view, u = { step: n, frame: null }, d = (x) => {
      const $ = Do(s, o, x.x, x.y);
      return { x: $.x, y: $.y, width: x.width * s.zoom, height: x.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((x) => x.map(($) => Do(s, o, $.x, $.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Ie.titleMax + 40), height: Ie.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, b = [], g = (c?.focus ?? []).flatMap((x) => {
      const $ = h.anchor(x, u);
      return $ ? [d($)] : [];
    });
    return l.forEach((x, $) => {
      const y = h.anchor(x.at, u);
      if (!y) return;
      const w = d(y), M = this.hud.place(x.text, w, p, b, m, g);
      b.push({ bubble: { x: w.x + w.width / 2 + M.dx, y: w.y + w.height / 2 + M.dy, width: M.width, height: M.height }, leader: this.hud.leader(w, M) }), a.set(`callout:${String(n)}:${String($)}`, M);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = Do(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Ua(t) {
  if (!kw.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function Ba(t) {
  if (!$w.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function _w(t, e, n, s) {
  if (!(t instanceof Br)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function Ew(t, e, n, s = {}) {
  return new Br(t, e, n, s, Jl(n));
}
function zw(t, e, n, s = {}) {
  return new Br(t, e, n, s);
}
function Nw(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return zw(eh(t.ownerDocument), t, e, n);
}
const Ow = 900;
function Fo(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Wo() {
  return [...us.keys()];
}
function Tw(t) {
  const e = [];
  if (!Fo(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${be(Wo())}.` });
  else if (!us.has(n)) {
    const s = lo.includes(n), o = s ? void 0 : et(n, Wo());
    e.push({
      path: "template",
      message: s ? `The template ${A(n)} is not drawn by this build of the library.` : `Unknown template ${A(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${be(Wo())}.`
    });
  }
  if (!Fo(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    Pw.has(s) || e.push({ path: tn([s]), message: `A visual has no field ${A(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${A(s)} into "data" if it belongs to the scene, or remove it.` });
  return Fo(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Aw(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Rw = /* @__PURE__ */ new Set(["template", "steps"]), Pw = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Iw(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return Rw.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Go(t) {
  return t.map((e) => ({ ...e, path: Iw(e.path) }));
}
function Cw(t) {
  const e = Tw(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Yl(Aw(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Go(n.warnings) } : { ok: !1, issues: Go(n.issues), warnings: Go(n.warnings) };
}
function jw(t, e, n, s) {
  const o = Cw(n);
  if (!o.ok) throw new Va(o.issues, o.warnings);
  const r = s.theme, i = Ew(t, e, o.value, { theme: r, step: -1 }), a = s.fullLength === !0 ? null : Ow;
  return {
    viz: i,
    goTo(c, l) {
      _w(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function Zw(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return jw(eh(t.ownerDocument), t, e, n);
}
export {
  Va as VizValidationError,
  Nw as createViz,
  Lw as listSteps,
  Zw as mount,
  Yl as validateScene,
  Cw as validateVisual
};
