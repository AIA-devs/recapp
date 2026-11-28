const Th = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Qt(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : Th.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class $r {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(si([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(si([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new $r([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function si(t, e, n) {
  const s = { path: Qt(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class Mr extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function Ah(t, e) {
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
function Me(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Ae(t, e, n) {
  return t + (e - t) * n;
}
function ft(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Ph = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Rh = ["insert", "update", "delete", "addColumn", "removeColumn"], _e = {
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
function Sr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Ph) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of Rh) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Ih = Sr();
function hc(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? Ih, r = t.some((v) => v.timing.at === "lead") ? _e.lead : 0, i = t.some((v) => v.kind === "appear") ? r + _e.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, h = i, u = !0;
  for (const v of t) {
    const k = v.timing;
    switch (k.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: _e.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: r, duration: k.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: i, duration: k.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: i, duration: k.segments.reduce((M, O) => M + O.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: c, duration: k.duration }), c += k.duration;
        break;
      case "packet":
        !u && !k.withPrevious && (l = h), u = !1, a.set(v.id, { seed: v, start: l, duration: k.duration }), h = Math.max(h, l + k.duration);
        break;
    }
  }
  for (const [v, k] of n) {
    const M = a.get(v);
    M && (M.start = k);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, k) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, k));
  };
  for (const v of a.values()) {
    const k = v.seed.timing;
    if ((k.at === "packet" || k.at === "message") && f(k.arrives ?? null, v.start + v.duration), k.at === "mover") {
      let M = v.start;
      for (const O of k.segments) {
        M += O.duration;
        for (const S of O.arrives) f(S, M);
      }
      f(k.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const k = v.seed.waitFor;
    if (k === void 0) continue;
    const M = d.get(k);
    M !== void 0 && (p.add(v.seed.id), v.duration = _e.wait, n.has(v.seed.id) || (v.start = M));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = r), v.duration = _e.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, b = [...a.values()].sort((v, k) => v.start - k.start || m(v.seed) - m(k.seed) || v.seed.stepOrder - k.seed.stepOrder || v.seed.sceneOrder - k.seed.sceneOrder || Ch(v.seed.id, k.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let g = 0, w = 1 / 0, x = -1 / 0;
  for (const v of b)
    g = Math.max(g, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (w = Math.min(w, v.start), x = Math.max(x, v.start + v.duration));
  return {
    motion: s,
    actions: b,
    byId: new Map(b.map((v) => [v.id, v])),
    runEnd: g,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: x }
  };
}
function Ch(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function tt(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Me((e - t.start) / t.duration) : 1;
}
function jh(t, e, n) {
  const s = t.runEnd, o = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < o ? (n - e.start) / e.duration : null;
  const { p0: r, p1: i } = t.packetSpan, a = s + _e.pause;
  if (n < a) return null;
  const c = i - r + _e.pause, l = Math.floor((n - a) / c), h = n - (a + l * c), u = e.start - r;
  return h >= u && h < u + e.duration ? (h - u) / e.duration : null;
}
function Lh(t) {
  return t === "reduced" ? _e.reduced : _e.leave;
}
function gn(t, e) {
  return 1 - Me(t / (e === "reduced" ? _e.reduced : _e.leave));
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
}, et = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Uo(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function oi(t, e = "|") {
  return t.map((n) => gc(n)).join(e);
}
function Vo(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class Nh {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function _r(t) {
  return new Nh(t);
}
function Zh(t) {
  return t == null;
}
function Er(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function Dh(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function on(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function uc(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function Zt(t) {
  return uc(t._zod.def) ?? t._zod.def.shape;
}
function dc(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return on(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function fc(t, e, n) {
  e in t ? on(t, e, n) : t[e] = n;
}
function bn(t, e, n, s) {
  const o = Zt(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? dc(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : fc(t, r, s ? s(i.value, r) : i.value));
  }
}
function Fh(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? dc(t, n, () => e[n]) : fc(t, n, s.value));
  }
}
function pt(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function Wh(t) {
  return JSON.stringify(t);
}
function Gh(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const pc = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Fs(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const Hh = /* @__PURE__ */ _r(() => {
  if (_t.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function In(t) {
  if (Fs(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Fs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function mc(t) {
  return In(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Bh = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Cn(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function rn(t, e, n) {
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
function gc(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function Uh(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const bc = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Vh = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function qh(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return bn(r, t, uo(t, e)), rn(t, pt(n, { shape: r, checks: [] }));
}
function uo(t, e) {
  const n = Zt(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function Xh(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(uo(t, e)), i = {};
  return bn(i, t, Reflect.ownKeys(Zt(t)).filter((a) => !r.has(a))), rn(t, pt(n, { shape: i, checks: [] }));
}
function Yh(t, e) {
  if (!In(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = Zt(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return rn(t, pt(t._zod.def, { shape: vc(t, e) }));
}
function vc(t, e) {
  const n = {};
  return bn(n, t, Reflect.ownKeys(Zt(t))), Fh(n, e), n;
}
function Jh(t, e) {
  if (!In(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return rn(t, pt(t._zod.def, { shape: vc(t, e) }));
}
function Kh(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  bn(n, t, Reflect.ownKeys(Zt(t))), bn(n, e, Reflect.ownKeys(Zt(e)));
  const s = pt(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return rn(t, s);
}
function ri(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(uo(e, n)) : void 0, c = {};
  return bn(c, e, Reflect.ownKeys(Zt(e)), t && ((l, h) => a && !a.has(h) ? l : new t({ type: "optional", innerType: l }))), rn(e, pt(e._zod.def, { shape: c, checks: [] }));
}
function Qh(t, e, n) {
  const s = n ? new Set(uo(e, n)) : void 0, o = {};
  return bn(o, e, Reflect.ownKeys(Zt(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), rn(e, pt(e._zod.def, { shape: o }));
}
function Lt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function eu(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function En(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function Gn(t) {
  return typeof t == "string" ? t : t?.message;
}
function ii(t) {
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
function qo(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function en(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : Gn(t.inst?._zod.def?.error?.(t)) ?? Gn(r?.(t)) ?? Gn(e?.error?.(t)) ?? Gn(n.customError?.(t)) ?? Gn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const tu = /[\uD800-\uDBFF]/;
function zr(t) {
  const e = t.length;
  if (!tu.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Or(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function nu(t) {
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
function su(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : ou(t, n, s.value);
  }
}
function tn(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function yc(t, e, n) {
  return tn(t, e, n, !1);
}
function wc(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return tn(this, n, s(this));
      },
      set(o) {
        tn(this, n, o);
      }
    });
  }
  return e;
}
function ou(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : tn(this, e, n.bind(this));
    },
    set(s) {
      tn(this, e, s);
    }
  });
}
function ru(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Eo, Bt = !1;
const iu = {
  configurable: !0,
  get() {
    Bt = !0;
  }
};
function ye(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && Eo !== t._zod) {
    Eo = void 0;
    return;
  }
  Eo = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, iu);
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
function au(t, e, n, s) {
  const o = ru(t, e);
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
const cu = "~constantCatch";
function lu(t) {
  const e = () => t;
  return e[cu] = !0, e;
}
var ai;
const zo = { value: void 0, enumerable: !1 };
let ci = "captureStackTrace" in Error ? Error : null;
function hu(t) {
  const e = ci;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return ci = null, new t();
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
function j(t, e, n, s) {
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
      zo.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", zo);
      } finally {
        zo.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), b = d._zod.constr.prototype;
      let g = m;
      for (; g && g !== b; )
        g = Object.getPrototypeOf(g);
      const w = g ?? m;
      a.has(w) || (a.add(w), su(w, i));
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
    const f = s?.Parent ? hu(h) : this;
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
class xc extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(ai = globalThis).__zod_globalConfig ?? (ai.__zod_globalConfig = {});
const _t = globalThis.__zod_globalConfig;
function Ct(t) {
  return t && Object.assign(_t, t), _t;
}
function uu() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Vo, 2)), t.message;
}
function du(t) {
  this._zod.message = t;
}
const fu = {
  get: uu,
  set: du,
  enumerable: !0,
  configurable: !0
}, Oo = { value: void 0, enumerable: !1 }, li = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), pu = (t, e) => {
  t.name = "$ZodError", Oo.value = e, Object.defineProperty(t, "issues", Oo), Oo.value = void 0, Object.defineProperty(t, "message", fu);
  const n = Object.getPrototypeOf(t);
  li.has(n) || (li.add(n), Object.defineProperty(n, "toString", {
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
}, mu = j("$ZodError", pu);
function gu(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function bu(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? gu(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function vu(t, e = (n) => n.message) {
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
function fo(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const Tr = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new pn();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => en(l, i, Ct())));
      throw pc(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Ar = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => en(l, i, Ct())));
      throw pc(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Pr = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new pn();
  return r.issues.length ? kc(t, r.issues, o) : { success: !0, data: r.value };
};
function kc(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => en(o, n, Ct()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const Rr = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? kc(t, r.issues, o) : { success: !0, data: r.value };
}, yu = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), wu = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), xu = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== yu)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return ku(t, e, n);
});
function ku(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[wu] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new pn();
  return r.issues.length === 0;
}
const $u = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Mu = (t) => {
  const e = Tr(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, fo(n, i));
  };
  return n;
}, Su = (t) => {
  const e = Tr(t), n = (s, o, r, i) => e(s, o, r, fo(n, i));
  return n;
}, _u = (t) => {
  const e = Ar(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, fo(n, i));
  };
  return n;
}, Eu = (t) => {
  const e = Ar(t), n = async (s, o, r, i) => await e(s, o, r, fo(n, i));
  return n;
}, zu = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Pr(t)(e, n, o);
}, Ou = (t) => (e, n, s) => Pr(t)(e, n, s), Tu = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Rr(t)(e, n, o);
}, Au = (t) => async (e, n, s) => Rr(t)(e, n, s), Pu = /^[cC][0-9a-z]{6,}$/, Ru = /^[0-9a-z]+$/, Iu = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Cu = /^[0-9a-vA-V]{20}$/, ju = /^[A-Za-z0-9]{27}$/, Lu = /^[a-zA-Z0-9_-]{21}$/;
function Nu(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const Zu = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Du = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, hi = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Fu = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Wu = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Gu() {
  return new RegExp(Wu, "u");
}
const Hu = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Bu = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Uu = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, Vu = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, qu = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Xu = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Yu = /^https?$/, Ju = /^\+[1-9]\d{6,14}$/, $c = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Ku(t) {
  return new RegExp(`^${t}$`);
}
const Qu = /* @__PURE__ */ Ku($c);
function Xo(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function ed(t) {
  return new RegExp(`^${Xo(t)}$`);
}
function td(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${Xo({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${Xo({ precision: t.precision })}` : n;
  return new RegExp(`^${$c}T(?:${s})$`);
}
const nd = /^[\s\S]{0,}$/, sd = /^-?\d+$/, Ir = /^-?\d+(?:\.\d+)?$/, od = /^(?:true|false)$/i, rd = /^null$/i, id = /^[^A-Z]*$/, ad = /^[^a-z]*$/, dt = /* @__PURE__ */ j("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), Cr = (t) => {
  const e = t.value;
  return !Zh(e) && e.length !== void 0;
}, Ws = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Mc = /* @__PURE__ */ j("$ZodCheckLessThan", (t, e) => {
  dt.init(t, e);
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
}), Sc = /* @__PURE__ */ j("$ZodCheckGreaterThan", (t, e) => {
  dt.init(t, e);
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
}), cd = /* @__PURE__ */ j("$ZodCheckMultipleOf", (t, e) => {
  dt.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : Dh(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ld = /* @__PURE__ */ j("$ZodCheckNumberFormat", (t, e) => {
  dt.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = bc[e.format];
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
}), hd = /* @__PURE__ */ j("$ZodCheckMaxLength", (t, e) => {
  var n;
  dt.init(t, e), (n = t._zod.def).when ?? (n.when = Cr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? zr(o) : r) <= e.maximum)
      return;
    const a = Or(o);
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
}), ud = /* @__PURE__ */ j("$ZodCheckMinLength", (t, e) => {
  var n;
  dt.init(t, e), (n = t._zod.def).when ?? (n.when = Cr), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? zr(o) : r) >= e.minimum)
      return;
    const a = Or(o);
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
}), dd = /* @__PURE__ */ j("$ZodCheckLengthEquals", (t, e) => {
  var n;
  dt.init(t, e), (n = t._zod.def).when ?? (n.when = Cr), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? zr(o) : r;
    if (i === e.length)
      return;
    const a = Or(o), c = i > e.length;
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
}), po = /* @__PURE__ */ j("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  dt.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (o) => {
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
}), fd = /* @__PURE__ */ j("$ZodCheckRegex", (t, e) => {
  po.init(t, e), t._zod.check = (n) => {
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
}), pd = /* @__PURE__ */ j("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = id), po.init(t, e);
}), md = /* @__PURE__ */ j("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = ad), po.init(t, e);
}), gd = /* @__PURE__ */ j("$ZodCheckIncludes", (t, e) => {
  dt.init(t, e);
  const n = Cn(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), bd = /* @__PURE__ */ j("$ZodCheckStartsWith", (t, e) => {
  dt.init(t, e);
  const n = new RegExp(`^${Cn(e.prefix)}.*`);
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
}), vd = /* @__PURE__ */ j("$ZodCheckEndsWith", (t, e) => {
  dt.init(t, e);
  const n = new RegExp(`.*${Cn(e.suffix)}$`);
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
}), yd = /* @__PURE__ */ j("$ZodCheckOverwrite", (t, e) => {
  dt.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class wd {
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
const xd = {
  major: 4,
  minor: 6,
  patch: 7
}, ze = /* @__PURE__ */ j("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = xd;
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
      let h = Lt(a), u;
      for (const d of c) {
        if (d._zod.def.when) {
          if (eu(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new pn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (qo(a.issues, f, t), h || (h = Lt(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          qo(a.issues, f, t), h || (h = Lt(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, i = (a, c, l) => {
      if (Lt(a))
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
    return yc(this, "~standard", Ec(this));
  },
  set "~standard"(t) {
    tn(this, "~standard", t);
  }
}), _c = (t, e) => t.issues.length ? { issues: t.issues.map((n) => en(n, e, Ct())) } : { value: t.value };
async function kd(t, e) {
  const n = { async: !0 };
  return _c(await t._zod.run({ value: e, issues: [] }, n), n);
}
function Ec(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return _c(s, n);
      } catch {
      }
      return kd(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const jr = /* @__PURE__ */ j("$ZodString", (t, e) => {
  ze.init(t, e), t._zod.pattern = e.pattern ?? nd, t._zod.parse = (n, s) => {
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
}), Oe = /* @__PURE__ */ j("$ZodStringFormat", (t, e) => {
  po.init(t, e), jr.init(t, e);
}), $d = /* @__PURE__ */ j("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = Du), Oe.init(t, e);
}), Md = /* @__PURE__ */ j("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = hi(s));
  } else
    e.pattern ?? (e.pattern = hi());
  Oe.init(t, e);
}), Sd = /* @__PURE__ */ j("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = Fu), Oe.init(t, e);
}), zc = 1, Gs = 2;
function Oc(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function _d(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Oc(t) || Gs : Ed(t, e);
}
function Ed(t, e) {
  if (!e.normalize && e.protocol?.source === Yu.source && !/^https?:\/\//i.test(t))
    return zc;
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
const zd = /[\t\n\r]/g;
function ui(t) {
  return t.replace(zd, "");
}
function Od(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Td(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const Ad = /* @__PURE__ */ j("$ZodURL", (t, e) => {
  Oe.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = _d(s, e);
      if (o === zc) {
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
        n.value = ui(s);
        return;
      }
      e.hostname && !Od(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Td(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : ui(s);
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
}), Pd = /* @__PURE__ */ j("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = Gu()), Oe.init(t, e);
}), Rd = /* @__PURE__ */ j("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? Lu : Nu(e.length)), Oe.init(t, e);
}), Id = /* @__PURE__ */ j("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Pu), Oe.init(t, e);
}), Cd = /* @__PURE__ */ j("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Ru), Oe.init(t, e);
}), jd = /* @__PURE__ */ j("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Iu), Oe.init(t, e);
}), Ld = /* @__PURE__ */ j("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = Cu), Oe.init(t, e);
}), Nd = /* @__PURE__ */ j("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = ju), Oe.init(t, e);
}), Zd = /* @__PURE__ */ j("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = td(e)), Oe.init(t, e);
}), Dd = /* @__PURE__ */ j("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Qu), Oe.init(t, e);
}), Fd = /* @__PURE__ */ j("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = ed(e)), Oe.init(t, e);
}), Wd = /* @__PURE__ */ j("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = Zu), Oe.init(t, e);
}), Gd = /* @__PURE__ */ j("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = Hu), Oe.init(t, e);
}), Hd = /^[0-9a-fA-F:.]+$/;
function Tc(t) {
  return Hd.test(t) ? Oc(`http://[${t}]`) : !1;
}
const Bd = /* @__PURE__ */ j("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Bu), Oe.init(t, e), t._zod.check = (n) => {
    Tc(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Ud = /* @__PURE__ */ j("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = Uu), Oe.init(t, e);
});
function Vd(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : Tc(n);
}
const qd = /* @__PURE__ */ j("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = Vu), Oe.init(t, e), t._zod.check = (n) => {
    Vd(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Ac(t) {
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
const Pc = /^[0-9a-zA-Z+/]*={0,2}$/, Xd = /* @__PURE__ */ j("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = Pc), Oe.init(t, e), t._zod.check = (n) => {
    Ac(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Lr = /^[A-Za-z0-9_-]*$/;
function Yd(t) {
  if (!Lr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Ac(n);
}
const Jd = /* @__PURE__ */ j("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Lr), Oe.init(t, e), t._zod.check = (n) => {
    Yd(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Kd = /* @__PURE__ */ j("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = Ju), Oe.init(t, e);
});
function Qd(t, e = null) {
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
const ef = /* @__PURE__ */ j("$ZodJWT", (t, e) => {
  Oe.init(t, e), t._zod.check = (n) => {
    Qd(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Rc = /* @__PURE__ */ j("$ZodNumber", (t, e) => {
  ze.init(t, e), t._zod.pattern = Ir, t._zod.parse = (n, s) => {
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
}), tf = /* @__PURE__ */ j("$ZodNumberFormat", (t, e) => {
  ld.init(t, e), Rc.init(t, e);
}), nf = /* @__PURE__ */ j("$ZodBoolean", (t, e) => {
  ze.init(t, e), t._zod.pattern = od, t._zod.parse = (n, s) => {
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
}), sf = /* @__PURE__ */ j("$ZodNull", (t, e) => {
  ze.init(t, e), t._zod.pattern = rd, t._zod.values = /* @__PURE__ */ new Set([null]), t._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: t
    }), n;
  };
}), of = /* @__PURE__ */ j("$ZodUnknown", (t, e) => {
  ze.init(t, e), t._zod.parse = (n) => n;
}), rf = /* @__PURE__ */ j("$ZodNever", (t, e) => {
  ze.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function af(t, e) {
  const n = ii(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of ii(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const h = r.issues.length;
          return l._zod.check(r), r.issues[h].continue = !1, qo(r.issues, h, t), r;
        }
    }
    return o(r, i);
  };
}
const cf = (t) => Array.isArray(t) ? t.length : -1;
function di(t, e, n) {
  t.issues.length && e.issues.push(...En(n, t.issues)), e.value[n] = t.value;
}
const lf = /* @__PURE__ */ j("$ZodArray", (t, e) => {
  ze.init(t, e);
  const n = _t.memoizer;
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
        i.push(h.then((u) => di(u, s, c)));
      else if (di(h, s, c), a && h.issues.length !== 0 && Lt(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, af(t, cf);
});
function Hs(t, e, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      e.issues.push(...En(n, t.issues));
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
const hf = [];
function Ic(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : hf, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = Uh(t.shape);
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
function Cc(t, e, n, s, o, r, i) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, u = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (Lt(n, f))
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
const uf = /* @__PURE__ */ j("$ZodObject", (t, e) => {
  ze.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(e, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = _r(() => Ic(e));
  ye(t, "propValues", (l) => {
    const h = l.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || on(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const r = Fs, i = e.catchall;
  let a;
  const c = _t.memoizer;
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
        if (Lt(l, m))
          break;
        m = l.issues.length;
      }
      if (b === "__proto__")
        continue;
      const g = f[b], w = g._zod.optin, x = g._zod.optout, v = g._zod.run({ value: u[b], issues: [] }, h);
      v instanceof Promise ? d.push(v.then((k) => Hs(k, l, b, u, w, x))) : Hs(v, l, b, u, w, x);
    }
    return i ? Cc(d, u, l, h, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), df = /* @__PURE__ */ j("$ZodObjectJIT", (t, e) => {
  uf.init(t, e);
  const n = t._zod.parse, s = _r(() => Ic(e)), o = _t.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, b = new wd(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), g = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`, w = (k, M) => `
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
    let v = 0;
    for (const k of p.allKeys)
      x[k] = `key_${v++}`;
    b.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const k of p.allKeys) {
      if (k === "__proto__")
        continue;
      const M = x[k], O = typeof k == "symbol" ? `syms[${m.indexOf(k)}]` : Wh(k), S = `${O} in input`, A = f[k], z = A?._zod?.optin, R = z !== void 0, V = A?._zod?.optout === "optional";
      if (b.write(`const ${M} = ${g(O)};`), R && V) {
        const G = z === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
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
      } else R ? (b.write(`
        if (${M}.issues.length) {${w(M, O)}
        }
      `), z === "defaulted" ? b.write(`newResult[${O}] = ${M}.value;`) : b.write(`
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
  const a = Fs, c = !_t.jitless, h = c && Hh.value, u = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), u ? Cc([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function fi(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !Lt(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => en(i, s, Ct())))
  }), e);
}
const ff = /* @__PURE__ */ j("$ZodUnion", (t, e) => {
  ze.init(t, e), ye(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), ye(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), ye(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), ye(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => Er(r.source)).join("|")})$`);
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
    return r ? Promise.all(i).then((a) => fi(a, s, t, o)) : fi(i, s, t, o);
  };
}), pf = /* @__PURE__ */ j("$ZodIntersection", (t, e) => {
  ze.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => pi(n, c, l)) : pi(n, r, i);
  };
});
function Yo(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (In(t) && In(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((r) => n.indexOf(r) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = Yo(t[r], e[r]);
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
      const o = t[s], r = e[s], i = Yo(o, r);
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
function pi(t, e, n) {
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
  const c = Yo(e.value, n.value);
  if (!c.valid) {
    if (Lt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const mf = /* @__PURE__ */ j("$ZodRecord", (t, e) => {
  ze.init(t, e);
  const n = _t.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!In(r))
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
              issues: u.issues.map((p) => en(p, o, Ct())),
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
            p.issues.length && s.issues.push(...En(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...En(h, f.issues)), s.value[d] = f.value);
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
        if (typeof l == "string" && Ir.test(l) && h.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => en(p, o, Ct())),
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
          p.issues.length && s.issues.push(...En(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...En(l, f.issues)), s.value[d] = f.value);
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
}), gf = /* @__PURE__ */ j("$ZodEnum", (t, e) => {
  ze.init(t, e);
  const n = Uo(e.entries), s = new Set(n);
  t._zod.values = s, ye(t, "pattern", (o) => {
    const r = Uo(o.def.entries).filter((i) => Bh.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => Cn(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), o;
  };
}), bf = /* @__PURE__ */ j("$ZodLiteral", (t, e) => {
  ze.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ye(t, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? Cn(r) : r ? Cn(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: r,
      inst: t
    }), s;
  };
}), vf = /* @__PURE__ */ j("$ZodTransform", (t, e) => {
  ze.init(t, e), t._zod.optin = "optional", _t.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new xc(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new pn();
    return n.value = o, n;
  };
});
function mi(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const jc = /* @__PURE__ */ j("$ZodOptional", (t, e) => {
  ze.init(t, e), ye(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ye(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), ye(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Er(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => mi(n, r)) : mi(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), yf = /* @__PURE__ */ j("$ZodExactOptional", (t, e) => {
  jc.init(t, e), ye(t, "values", (n) => n.def.innerType._zod.values), ye(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), wf = /* @__PURE__ */ j("$ZodNullable", (t, e) => {
  ze.init(t, e), ye(t, "optin", (n) => n.def.innerType._zod.optin), ye(t, "optout", (n) => n.def.innerType._zod.optout), ye(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Er(s.source)}|null)$`) : void 0;
  }), ye(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), xf = /* @__PURE__ */ j("$ZodDefault", (t, e) => {
  ze.init(t, e), t._zod.optin = "defaulted", ye(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => gi(r, e)) : gi(o, e);
  };
});
function gi(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const kf = /* @__PURE__ */ j("$ZodPrefault", (t, e) => {
  ze.init(t, e), t._zod.optin = "defaulted", ye(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), $f = /* @__PURE__ */ j("$ZodNonOptional", (t, e) => {
  ze.init(t, e), ye(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => bi(r, t)) : bi(o, t);
  };
});
function bi(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function vi(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => en(o, s, Ct()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Mf = /* @__PURE__ */ j("$ZodCatch", (t, e) => {
  ze.init(t, e), ye(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ye(t, "optout", (n) => n.def.innerType._zod.optout), ye(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => vi(n, r, e, s)) : vi(n, o, e, s);
  };
}), Sf = /* @__PURE__ */ j("$ZodPipe", (t, e) => {
  ze.init(t, e), ye(t, "values", (n) => n.def.in._zod.values), ye(t, "optin", (n) => n.def.in._zod.optin), ye(t, "optout", (n) => n.def.out._zod.optout), ye(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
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
const _f = /* @__PURE__ */ j("$ZodReadonly", (t, e) => {
  ze.init(t, e), ye(t, "propValues", (n) => n.def.innerType._zod.propValues), ye(t, "values", (n) => n.def.innerType._zod.values), ye(t, "optin", (n) => n.def.innerType?._zod?.optin), ye(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(yi) : yi(o);
  };
});
function yi(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Ef = /* @__PURE__ */ j("$ZodCustom", (t, e) => {
  dt.init(t, e), ze.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => wi(r, n, s, t));
    wi(o, n, s, t);
  };
});
function wi(t, e, n, s) {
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
class zf extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const Jo = "~memo", xi = [];
function Lc(t) {
  return t !== null && typeof t == "object";
}
function To(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Nc = /* @__PURE__ */ new WeakMap(), Yn = 0, Ts = 1, Qn = 2;
function As(t, e, n) {
  const s = Nc.get(t);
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
      const h = uc(c);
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
  return e.delete(t), Of(t, o);
}
function Of(t, e) {
  return e !== Ts && Nc.set(t, e === Qn), e;
}
function Tf(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let ps;
const ms = [], Af = {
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
        if (r.direction !== "backward" && Rf(r, o.value))
          throw new zf();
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
        if (!Lc(h))
          return i(c, l);
        let u = l[Jo];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[Jo] = u);
        let d;
        o === l ? d = r : (d = Tf(u, t), o = l, r = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...To(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        ps = d;
        const p = ms.length, m = i(c, l);
        ps = void 0;
        const b = ms.length > p ? ms.pop() : void 0;
        return m instanceof Promise ? m.then((g) => (b && (b.issues = g.issues.length ? To(g.issues) : xi), g)) : (b && (b.issues = m.issues.length ? To(m.issues) : xi), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Pf() {
  return Af;
}
function Rf(t, e) {
  const n = t[Jo]?.backEdges;
  return n !== void 0 && Lc(e) && n.has(e);
}
const If = () => {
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
        const i = o(r.expected), a = nu(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${gc(r.values[0])}` : `Invalid option: expected one of ${oi(r.values, "|")}`;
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
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${oi(r.keys, ", ")}`;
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
function Cf() {
  return {
    localeError: If()
  };
}
var ki;
class jf {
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
function Lf() {
  return new jf();
}
(ki = globalThis).__zod_globalRegistry ?? (ki.__zod_globalRegistry = Lf());
const Jn = globalThis.__zod_globalRegistry;
function Zc(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Nf(t, e) {
  return new t(Zc({ type: "string", ...se(e) }));
}
// @__NO_SIDE_EFFECTS__
function Zf(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Df(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ff(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Wf(t, e) {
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
function Gf(t, e) {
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
function Hf(t, e) {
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
function Bf(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uf(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Vf(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qf(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xf(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Yf(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Jf(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Kf(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Qf(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ep(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function tp(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function np(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sp(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function op(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rp(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ip(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ap(t, e) {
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
function cp(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function lp(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hp(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function up(t, e) {
  return new t(Zc({ type: "number", checks: [], ...se(e) }));
}
// @__NO_SIDE_EFFECTS__
function dp(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fp(t, e) {
  return new t({
    type: "boolean",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function pp(t, e) {
  return new t({
    type: "null",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function mp(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function gp(t, e) {
  return new t({
    type: "never",
    ...se(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $i(t, e) {
  return new Mc({
    check: "less_than",
    ...se(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ao(t, e) {
  return new Mc({
    check: "less_than",
    ...se(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Mi(t, e) {
  return new Sc({
    check: "greater_than",
    ...se(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Po(t, e) {
  return new Sc({
    check: "greater_than",
    ...se(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Si(t, e) {
  return new cd({
    check: "multiple_of",
    ...se(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function Dc(t, e) {
  return new hd({
    check: "max_length",
    ...se(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Bs(t, e) {
  return new ud({
    check: "min_length",
    ...se(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Fc(t, e) {
  return new dd({
    check: "length_equals",
    ...se(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function bp(t, e) {
  return new fd({
    check: "string_format",
    format: "regex",
    ...se(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function vp(t) {
  return new pd({
    check: "string_format",
    format: "lowercase",
    ...se(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yp(t) {
  return new md({
    check: "string_format",
    format: "uppercase",
    ...se(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wp(t, e) {
  return new gd({
    check: "string_format",
    format: "includes",
    ...se(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function xp(t, e) {
  return new bd({
    check: "string_format",
    format: "starts_with",
    ...se(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function kp(t, e) {
  return new vd({
    check: "string_format",
    format: "ends_with",
    ...se(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Dn(t) {
  return new yd({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function $p(t) {
  return /* @__PURE__ */ Dn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Mp() {
  return /* @__PURE__ */ Dn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Sp() {
  return /* @__PURE__ */ Dn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function _p() {
  return /* @__PURE__ */ Dn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Ep() {
  return /* @__PURE__ */ Dn((t) => Gh(t));
}
// @__NO_SIDE_EFFECTS__
function zp(t, e, n) {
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
function Op(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...se(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Tp(t, e) {
  const n = /* @__PURE__ */ Ap((s) => (s.addIssue = (o) => {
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
function Ap(t, e) {
  const n = new dt({
    check: "custom",
    ...se(e)
  });
  return n._zod.check = t, n;
}
function es(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && on(t, s, n[s]);
  return t;
}
function Wc(t) {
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
function nn(t, e, n, s, o) {
  const r = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: o }) : e.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function We(t, e, n = { path: [], schemaPath: [] }) {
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
    u && (i.ref || (i.ref = u), We(u, e, h), e.seen.get(u).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && es(i.schema, c), e.io === "input" && ct(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function _i(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Gc(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${_i(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const h = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: h, ref: l + _i(h) };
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
function Hc(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    Hc(s);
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
const Bc = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Ei = ["oneOf", "anyOf"];
function zi(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function Ko(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!Bc.has(i))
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
        const h = l.properties?.[i] ?? zi(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : Ko(a) ?? { allOf: a };
      on(n, i, c);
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
      const a = zi(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function Pp(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of Bc)
    if (o in t)
      return;
  const n = e.filter((o) => Ei.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = Ko(e);
  else {
    const o = n[0], r = Ei.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => Ko([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, es(t, s));
}
function Uc(t, e) {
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
        Hc(a[1].def ?? a[1].schema);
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
          Pp(l);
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
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, on(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Us(e, "input", t.processors),
          output: Us(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function ct(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return ct(s.element, n);
  if (s.type === "set")
    return ct(s.valueType, n);
  if (s.type === "lazy")
    return ct(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return ct(s.innerType, n);
  if (s.type === "intersection")
    return ct(s.left, n) || ct(s.right, n);
  if (s.type === "record" || s.type === "map")
    return ct(s.keyType, n) || ct(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : ct(s.in, n) || ct(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (ct(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (ct(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (ct(o, n))
        return !0;
    return !!(s.rest && ct(s.rest, n));
  }
  return !1;
}
const Rp = (t, e = {}) => (n) => {
  const s = Wc({ ...n, processors: e });
  return We(t, s), Gc(s, t), Uc(s, t);
}, Us = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = Wc({ ...o ?? {}, target: r, io: e, processors: n });
  return We(t, i), Gc(i, t), Uc(i, t);
}, jn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, Ln = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, Oi = (t, e) => {
  jn(t, "minimum", e), Ln(t, "maximum", e);
}, Vc = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, qc = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Xc = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Yc = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, Ti = (t, e) => jn(t, "minimum", e.minimum), Ai = (t, e) => Ln(t, "maximum", e.maximum), Pi = (t) => (e, n) => {
  Yc(e, n.format);
  const [s, o] = t[n.format];
  jn(e, "minimum", s), Ln(e, "maximum", o);
}, Ip = {
  greater_than: (t, e) => jn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => Ln(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => Vc(t, e.value),
  number_format: Pi(bc),
  bigint_format: Pi(Vh),
  min_length: Ti,
  max_length: Ai,
  length_equals: (t, e) => Oi(t, e.length),
  min_size: Ti,
  max_size: Ai,
  size_equals: (t, e) => Oi(t, e.size),
  string_format: (t, e) => {
    Yc(t, e.format), e.pattern && qc(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Xc(t, e.mime)
};
function St(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    Ip[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && jn(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && jn(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Ln(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Ln(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && Vc(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && Xc(e, o.mime);
  for (const r of o.patterns ?? [])
    qc(e, r);
  return e;
}
const Cp = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, jp = /* @__PURE__ */ new Map([
  [Pc, qu],
  [Lr, Xu]
]), Jc = (t) => jp.get(t) ?? t, Lp = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: h } = St(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = Cp[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(Jc);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Np = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = St(t);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const g of a)
      Number.isFinite(g) && g !== 0 ? p.add(Math.abs(g)) : nn(t, e, o, s, `A multipleOf divisor of ${g} cannot be represented in JSON Schema`);
    const [m, ...b] = p;
    m !== void 0 && (o.multipleOf = m), b.length && (o.allOf = [...o.allOf ?? [], ...b.map((g) => ({ multipleOf: g }))]);
  }
}, Zp = (t, e, n, s) => {
  n.type = "boolean";
}, Dp = (t, e, n, s) => {
  e.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, Fp = (t, e, n, s) => {
  n.not = {};
}, Wp = (t, e, n, s) => {
}, Gp = (t, e, n, s) => {
  const o = t._zod.def, r = Uo(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, Hp = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (nn(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (nn(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, Bp = (t, e, n, s) => {
  nn(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, Up = (t, e, n, s) => {
  nn(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, Vp = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = St(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = We(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function Vs(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Vs(e.out) : e.type === "catch" ? Vs(e.innerType) : t._zod.optin;
}
const qp = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && nn(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    on(o.properties, l, We(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const h = r.shape[l];
    (e.io === "input" ? Vs(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = We(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, Xp = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => We(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, Yp = (t, e, n, s) => {
  const o = t._zod.def, r = We(o.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = We(o.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function Qo(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = Qo(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const b = m.map((g) => Qo(t, g, n));
    b.some((g, w) => g !== m[w]) && (e = { ...e, [p]: b });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? Ir : sd).source)), f;
}
const er = /* @__PURE__ */ new WeakMap();
function Jp(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of er.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = Qo(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const Kp = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = St(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = We(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      on(o.patternProperties, Jc(u).source, h);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = We(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = er.get(e);
      h || (h = [], er.set(e, h), e.deferred.push(() => Jp(e))), h.push(t);
    }
    o.additionalProperties = We(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && Vs(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, Qp = (t, e, n, s) => {
  const o = t._zod.def, r = We(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, em = (t, e, n, s) => {
  const o = t._zod.def;
  We(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Nr = /* @__PURE__ */ Symbol();
function Kc(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (nn(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Nr) : JSON.parse(i);
}
const tm = (t, e, n, s) => {
  const o = t._zod.def;
  We(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = Kc(o.defaultValue, t, e, n, s);
  i !== Nr && (n.default = i);
}, nm = (t, e, n, s) => {
  const o = t._zod.def;
  We(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = Kc(o.defaultValue, t, e, n, s);
  i !== Nr && (n._prefault = i);
}, sm = (t, e, n, s) => {
  const o = t._zod.def;
  We(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    nn(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, om = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  We(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, rm = (t, e, n, s) => {
  const o = t._zod.def;
  We(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, Qc = (t, e, n, s) => {
  const o = t._zod.def;
  We(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Ri = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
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
const im = (t, e) => {
  mu.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  Ri.has(n) || (Ri.add(n), gs(n, "format", (s) => (o) => vu(s, o)), gs(n, "flatten", (s) => (o) => bu(s, o)), gs(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, Vo, 2);
  }), gs(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, Vo, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, kt = /* @__PURE__ */ j("ZodError", im, void 0, {
  Parent: Error
}), am = /* @__PURE__ */ Tr(kt), cm = /* @__PURE__ */ Ar(kt), lm = /* @__PURE__ */ Pr(kt), hm = /* @__PURE__ */ Rr(kt), um = /* @__PURE__ */ Mu(kt), dm = /* @__PURE__ */ Su(kt), fm = /* @__PURE__ */ _u(kt), pm = /* @__PURE__ */ Eu(kt), mm = /* @__PURE__ */ zu(kt), gm = /* @__PURE__ */ Ou(kt), bm = /* @__PURE__ */ Tu(kt), vm = /* @__PURE__ */ Au(kt);
function ym() {
  _t.localeError || Ct(Cf());
}
function mo() {
  _t.memoizer || Ct({ memoizer: Pf() });
}
const Te = /* @__PURE__ */ j("ZodType", (t, e) => (ym(), ze.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(pt(e, {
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
    return rn(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(mg(t, e));
  },
  superRefine(t, e) {
    return this.check(gg(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ Dn(t));
  },
  optional() {
    return Li(this);
  },
  exactOptional() {
    return ng(this);
  },
  nullable() {
    return Ni(this);
  },
  nullish() {
    return Li(Ni(this));
  },
  nonoptional(t) {
    return cg(this, t);
  },
  array() {
    return $e(this);
  },
  or(t) {
    return go([this, t]);
  },
  and(t) {
    return Km(this, t);
  },
  transform(t) {
    return Zi(this, tg(t));
  },
  default(t) {
    return rg(this, t);
  },
  prefault(t) {
    return ag(this, t);
  },
  catch(t) {
    return hg(this, t);
  },
  pipe(t) {
    return Zi(this, t);
  },
  readonly() {
    return fg(this);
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
    return yc(this, "~standard", {
      ...Ec(this),
      jsonSchema: {
        input: Us(this, "input"),
        output: Us(this, "output")
      }
    });
  },
  set "~standard"(t) {
    tn(this, "~standard", t);
  },
  parse: function t(e, n) {
    return am(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await cm(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return lm(this, t, e);
  },
  async safeParseAsync(t, e) {
    return hm(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    tn(this, "spa", t);
  },
  validate(t, e) {
    return xu(this, t, e);
  },
  validateAsync(t, e) {
    return $u(this, t, e);
  },
  encode: function t(e, n) {
    return um(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return dm(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await fm(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await pm(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return mm(this, t, e);
  },
  safeDecode(t, e) {
    return gm(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return bm(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return vm(this, t, e);
  },
  toJSONSchema(t) {
    return Rp(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Jn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), el = /* @__PURE__ */ j(
  "_ZodString",
  (t, e) => {
    jr.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Lp(t, n, s);
  },
  /* @__PURE__ */ wc({
    format: (t) => St(t).format ?? null,
    minLength: (t) => St(t).minimum ?? null,
    maxLength: (t) => St(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ bp(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ wp(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ xp(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ kp(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Bs(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ Dc(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Fc(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Bs(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ vp(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ yp(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Mp());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ $p(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Sp());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ _p());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Ep());
    }
  })
), wm = /* @__PURE__ */ j("ZodString", (t, e) => {
  jr.init(t, e), el.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ Zf(Sm, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ Bf(Em, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ ip(Wm, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ Uf(zm, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ Df(_m, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ Ff(bs, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ Wf(bs, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ Gf(bs, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Hf(bs, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ Vf(Om, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ qf(Tm, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Xf(Am, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Yf(Pm, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ sp(Zm, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ op(Dm, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ Jf(Rm, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ Kf(Im, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ Qf(Cm, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ ep(jm, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ tp(Lm, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ np(Nm, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ rp(Fm, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ ap(xm, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ cp(km, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ lp($m, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ hp(Mm, t));
  }
});
function He(t) {
  return /* @__PURE__ */ Nf(wm, t);
}
const Re = /* @__PURE__ */ j("ZodStringFormat", (t, e) => {
  Oe.init(t, e), el.init(t, e);
}), xm = /* @__PURE__ */ j("ZodISODateTime", (t, e) => {
  Zd.init(t, e), Re.init(t, e);
}), km = /* @__PURE__ */ j("ZodISODate", (t, e) => {
  Dd.init(t, e), Re.init(t, e);
}), $m = /* @__PURE__ */ j("ZodISOTime", (t, e) => {
  Fd.init(t, e), Re.init(t, e);
}), Mm = /* @__PURE__ */ j("ZodISODuration", (t, e) => {
  Wd.init(t, e), Re.init(t, e);
}), Sm = /* @__PURE__ */ j("ZodEmail", (t, e) => {
  Sd.init(t, e), Re.init(t, e);
}), _m = /* @__PURE__ */ j("ZodGUID", (t, e) => {
  $d.init(t, e), Re.init(t, e);
}), bs = /* @__PURE__ */ j("ZodUUID", (t, e) => {
  Md.init(t, e), Re.init(t, e);
}), Em = /* @__PURE__ */ j("ZodURL", (t, e) => {
  Ad.init(t, e), Re.init(t, e);
}), zm = /* @__PURE__ */ j("ZodEmoji", (t, e) => {
  Pd.init(t, e), Re.init(t, e);
}), Om = /* @__PURE__ */ j("ZodNanoID", (t, e) => {
  Rd.init(t, e), Re.init(t, e);
}), Tm = /* @__PURE__ */ j("ZodCUID", (t, e) => {
  Id.init(t, e), Re.init(t, e);
}), Am = /* @__PURE__ */ j("ZodCUID2", (t, e) => {
  Cd.init(t, e), Re.init(t, e);
}), Pm = /* @__PURE__ */ j("ZodULID", (t, e) => {
  jd.init(t, e), Re.init(t, e);
}), Rm = /* @__PURE__ */ j("ZodXID", (t, e) => {
  Ld.init(t, e), Re.init(t, e);
}), Im = /* @__PURE__ */ j("ZodKSUID", (t, e) => {
  Nd.init(t, e), Re.init(t, e);
}), Cm = /* @__PURE__ */ j("ZodIPv4", (t, e) => {
  Gd.init(t, e), Re.init(t, e);
}), jm = /* @__PURE__ */ j("ZodIPv6", (t, e) => {
  Bd.init(t, e), Re.init(t, e);
}), Lm = /* @__PURE__ */ j("ZodCIDRv4", (t, e) => {
  Ud.init(t, e), Re.init(t, e);
}), Nm = /* @__PURE__ */ j("ZodCIDRv6", (t, e) => {
  qd.init(t, e), Re.init(t, e);
}), Zm = /* @__PURE__ */ j("ZodBase64", (t, e) => {
  Xd.init(t, e), Re.init(t, e);
}), Dm = /* @__PURE__ */ j("ZodBase64URL", (t, e) => {
  Jd.init(t, e), Re.init(t, e);
}), Fm = /* @__PURE__ */ j("ZodE164", (t, e) => {
  Kd.init(t, e), Re.init(t, e);
}), Wm = /* @__PURE__ */ j("ZodJWT", (t, e) => {
  ef.init(t, e), Re.init(t, e);
}), tl = /* @__PURE__ */ j(
  "ZodNumber",
  (t, e) => {
    Rc.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Np(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ wc({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = St(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = St(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = St(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => St(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ Mi(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Po(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Po(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ $i(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Ao(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Ao(t, e));
    },
    int(t) {
      return this.check(Ii(t));
    },
    safe(t) {
      return this.check(Ii(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ Mi(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Po(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ $i(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Ao(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ Si(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ Si(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Zr(t) {
  return /* @__PURE__ */ up(tl, t);
}
const Gm = /* @__PURE__ */ j("ZodNumberFormat", (t, e) => {
  tf.init(t, e), tl.init(t, e);
});
function Ii(t) {
  return /* @__PURE__ */ dp(Gm, t);
}
const Hm = /* @__PURE__ */ j("ZodBoolean", (t, e) => {
  nf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Zp(t, n, s);
});
function xn(t) {
  return /* @__PURE__ */ fp(Hm, t);
}
const Bm = /* @__PURE__ */ j("ZodNull", (t, e) => {
  sf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Dp(t, n, s);
});
function Um(t) {
  return /* @__PURE__ */ pp(Bm, t);
}
const Vm = /* @__PURE__ */ j("ZodUnknown", (t, e) => {
  of.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Wp();
});
function rs() {
  return /* @__PURE__ */ mp(Vm);
}
const qm = /* @__PURE__ */ j("ZodNever", (t, e) => {
  rf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Fp(t, n, s);
});
function nl(t) {
  return /* @__PURE__ */ gp(qm, t);
}
const Xm = /* @__PURE__ */ j("ZodArray", (t, e) => {
  mo(), lf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Vp(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Bs(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Bs(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ Dc(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Fc(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function $e(t, e) {
  return /* @__PURE__ */ zp(Xm, t, e);
}
const sl = /* @__PURE__ */ j("ZodObject", (t, e) => {
  mo(), df.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => qp(t, n, s, o), au(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return $t(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(pt(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(pt(this._zod.def, { catchall: rs() }));
  },
  loose() {
    return this.clone(pt(this._zod.def, { catchall: rs() }));
  },
  strict() {
    return this.clone(pt(this._zod.def, { catchall: nl() }));
  },
  strip() {
    return this.clone(pt(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return Yh(this, t);
  },
  safeExtend(t) {
    return Jh(this, t);
  },
  merge(t) {
    return Kh(this, t);
  },
  pick(t) {
    return qh(this, t);
  },
  omit(t) {
    return Xh(this, t);
  },
  partial(...t) {
    return ri(ol, this, t[0]);
  },
  exactPartial(...t) {
    return ri(rl, this, t[0], "exactPartial");
  },
  required(...t) {
    return Qh(il, this, t[0]);
  }
});
function Le(t, e) {
  return new sl({
    type: "object",
    shape: t,
    catchall: nl(),
    ...se(e)
  });
}
function Ci(t, e) {
  return new sl({
    type: "object",
    shape: t,
    catchall: rs(),
    ...se(e)
  });
}
const Ym = /* @__PURE__ */ j("ZodUnion", (t, e) => {
  ff.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Xp(t, n, s, o), t.options = e.options;
});
function go(t, e) {
  return new Ym({
    type: "union",
    options: t,
    ...se(e)
  });
}
const Jm = /* @__PURE__ */ j("ZodIntersection", (t, e) => {
  pf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Yp(t, n, s, o);
});
function Km(t, e) {
  return new Jm({
    type: "intersection",
    left: t,
    right: e
  });
}
const ji = /* @__PURE__ */ j("ZodRecord", (t, e) => {
  mo(), mf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Kp(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function qs(t, e, n) {
  return !e || !e._zod ? new ji({
    type: "record",
    keyType: He(),
    valueType: t,
    ...se(e)
  }) : new ji({
    type: "record",
    keyType: t,
    valueType: e,
    ...se(n)
  });
}
const tr = /* @__PURE__ */ j("ZodEnum", (t, e) => {
  gf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (s, o, r) => Gp(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new tr({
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
    return new tr({
      ...e,
      checks: [],
      ...se(o),
      entries: r
    });
  };
});
function $t(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new tr({
    type: "enum",
    entries: n,
    ...se(e)
  });
}
const Qm = /* @__PURE__ */ j("ZodLiteral", (t, e) => {
  bf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Hp(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Nn(t, e) {
  return new Qm({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...se(e)
  });
}
const eg = /* @__PURE__ */ j("ZodTransform", (t, e) => {
  mo(), vf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Up(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new xc(t.constructor.name);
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
function tg(t) {
  return new eg({
    type: "transform",
    transform: t
  });
}
const ol = /* @__PURE__ */ j("ZodOptional", (t, e) => {
  jc.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qc(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Li(t) {
  return new ol({
    type: "optional",
    innerType: t
  });
}
const rl = /* @__PURE__ */ j("ZodExactOptional", (t, e) => {
  yf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qc(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function ng(t) {
  return new rl({
    type: "optional",
    innerType: t
  });
}
const sg = /* @__PURE__ */ j("ZodNullable", (t, e) => {
  wf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qp(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Ni(t) {
  return new sg({
    type: "nullable",
    innerType: t
  });
}
const og = /* @__PURE__ */ j("ZodDefault", (t, e) => {
  xf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => tm(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function rg(t, e) {
  return new og({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : mc(e);
    }
  });
}
const ig = /* @__PURE__ */ j("ZodPrefault", (t, e) => {
  kf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => nm(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function ag(t, e) {
  return new ig({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : mc(e);
    }
  });
}
const il = /* @__PURE__ */ j("ZodNonOptional", (t, e) => {
  $f.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => em(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function cg(t, e) {
  return new il({
    type: "nonoptional",
    innerType: t,
    ...se(e)
  });
}
const lg = /* @__PURE__ */ j("ZodCatch", (t, e) => {
  Mf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => sm(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function hg(t, e) {
  return new lg({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : lu(e)
  });
}
const ug = /* @__PURE__ */ j("ZodPipe", (t, e) => {
  Sf.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => om(t, n, s, o), t.in = e.in, t.out = e.out;
});
function Zi(t, e) {
  return new ug({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const dg = /* @__PURE__ */ j("ZodReadonly", (t, e) => {
  _f.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => rm(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function fg(t) {
  return new dg({
    type: "readonly",
    innerType: t
  });
}
const pg = /* @__PURE__ */ j("ZodCustom", (t, e) => {
  Ef.init(t, e), Te.init(t, e), t._zod.processJSONSchema = (n, s, o) => Bp(t, n, s, o);
});
function mg(t, e = {}) {
  return /* @__PURE__ */ Op(pg, t, e);
}
function gg(t, e) {
  return /* @__PURE__ */ Tp(t, e);
}
const bg = /^[a-z][a-z0-9-]*$/, an = ["idle", "active", "busy", "ok", "error", "off"], Dr = ["idle", "active", "error", "off"], Dt = ["added", "changed", "removed"], vg = ["added", "changed", "removed", "none"], it = He().regex(bg).describe("Lowercase letters, digits and hyphens, starting with a letter"), ht = He().min(1).describe("Id of an object in this scene"), mt = (t) => He().min(1).max(t), al = Le({
  file: He().min(1).describe("Path relative to the repository root"),
  line: Zr().int().min(1).optional(),
  symbol: He().min(1).optional()
}), cl = qs(He().min(X.dataKey.min).max(X.dataKey.max), go([He().max(X.valueText.hard), Zr(), xn()])).meta({ maxProperties: X.dataEntries.hard }), yg = $t(Dt), Et = {
  note: mt(X.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: $e(al).max(X.refEntries.hard).optional(),
  data: cl.optional(),
  change: yg.optional().describe("What the work did to this object")
}, zt = mt(X.label.hard), bo = mt(X.sublabel.hard), wg = Le({
  status: $t(an).nullable().optional(),
  badge: mt(X.badge.hard).nullable().optional(),
  label: zt.nullable().optional(),
  sublabel: bo.nullable().optional()
}), xg = Le({
  at: ht,
  text: mt(X.calloutText.hard)
}), kg = {
  say: mt(X.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: mt(X.part.hard).optional().describe("Starts a chapter with this title"),
  title: mt(X.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: $e(ht).optional(),
  hide: $e(ht).optional(),
  set: qs(ht, wg).optional(),
  mark: qs(ht, $t(vg)).optional(),
  camera: go([Nn("all"), $e(ht).min(1)]).optional(),
  focus: $e(ht).min(1).optional(),
  pulse: $e(ht).optional(),
  callout: $e(xg).max(X.calloutsPerStep.hard).optional()
}, Fr = mt(X.sceneTitle.hard), ll = mt(X.summary.hard);
function vo(t, e, n) {
  const s = Le({ ...kg, ...n });
  return Le({
    version: Nn(1).optional(),
    id: it.optional(),
    template: Nn(t),
    title: Fr,
    summary: ll.optional(),
    ...e,
    steps: $e(s).min(X.stepsHard.min).max(X.stepsHard.max)
  });
}
const Di = Le({
  version: Nn(1),
  title: Fr,
  scenes: $e(rs()).min(X.scenesHard.min).max(X.scenesHard.max)
}), Fi = Ci({
  version: Nn(1).optional(),
  id: it.optional(),
  template: He(),
  title: Fr,
  summary: ll.optional(),
  steps: $e(
    Ci({
      say: mt(X.say.hard).optional(),
      part: mt(X.part.hard).optional(),
      title: mt(X.stepTitle.hard).optional()
    })
  ).min(X.stepsHard.min).max(X.stepsHard.max)
});
function vn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function Xs(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function T(t) {
  return JSON.stringify(t);
}
function be(t) {
  return t.map(T).join(", ");
}
function nr(t, e, n = `${e}s`) {
  return `${t} ${t === 1 ? e : n}`;
}
function $g(t, e) {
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
function Mg(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = $g(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function ot(t, e) {
  const n = Mg(t, e);
  return n === void 0 ? void 0 : `Did you mean ${T(n)}?`;
}
function Ro(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${T(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function hl(t) {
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
function Wi(t, e) {
  const n = is(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = Kn(s), r = is(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function Sg(t, e, n) {
  let s = Kn(t), o = n;
  for (const r of e) {
    s = Kn(Wi(s, o));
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
    o = ul(o, [r]), s = Kn(s);
  }
  return Kn(Wi(s, o));
}
function _g(t, e, n) {
  const s = is(Sg(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function ul(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function sr(t) {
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
function Eg(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Gi(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(sr(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function zg(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(e === "" ? "node-1" : e)}.`;
}
const Og = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function yo(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    Tg(r, i, e, n, s);
  }
}
function Tg(t, e, n, s, o) {
  const r = ul(s, e), i = Eg(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = _g(n, e, s);
      for (const c of t.keys) {
        const h = ot(c, a) ?? (a.length > 0 ? `Allowed fields here: ${be(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${T(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${T(i)}.`, `Add ${T(i)} as ${sr(t.expected)}.`) : o.error(e, `Expected ${sr(t.expected)}, got ${Ro(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(e, `Missing required field ${T(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? ot(r, t.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${Xs(Ro(r))} is not allowed for ${T(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${T(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${T(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Og[i]) : o.error(e, `${T(i)} must be at least ${String(t.minimum)}.`);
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
      t.format === "regex" && typeof r == "string" ? o.error(e, `${T(r)} is not a valid id.`, zg(r)) : o.error(e, `${T(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        yo(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${T(i)}.`, `Use ${Gi(t.errors)}.`) : o.error(e, `${Xs(Ro(r))} is not allowed for ${T(i)}.`, `Use ${Gi(t.errors)}.`);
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
function Ag(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Hi(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function vs(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function dl(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = t, r = o.template;
  if (r === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${be(vs(s))}.`);
    return;
  }
  if (typeof r != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${be(vs(s))}.`);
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
      `This build draws: ${be([...s.drawn.keys()])}.`
    );
    const c = Fi.safeParse(t);
    if (!c.success) {
      yo(c.error.issues, Fi, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = ot(r, vs(s));
  e.error(["template"], `Unknown template ${T(r)}.`, `${a ? `${a} ` : ""}Templates: ${be(vs(s))}.`);
}
function Pg(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function Rg(t, e, n) {
  const s = Di.safeParse(t);
  if (!s.success && (yo(s.error.issues, Di, t, e), !Array.isArray(t.scenes)))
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
    const h = dl(a, l, !0, n);
    h && i.push(Pg(h));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Ig(t, e) {
  const n = new $r();
  let s;
  try {
    Ag(t) ? s = Rg(t, n, e) : s = dl(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Cg {
  constructor(e, n) {
    this.value = e, this.isDeck = Hi(e);
    const s = Hi(e) ? e.scenes : [e];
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
    return n && (o.retiming = n), hc(this.seeds(e), o);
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
function jg(t, e) {
  const n = t.width > et.width, s = t.height > et.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(et.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(et.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(et.text)} px in a picture of ${et.picture}.`, a);
}
function wo(t) {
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
      return i && jg(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Fe(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function gt(t, e, n) {
  if (Fe(t, [...e, "label"], n.label, X.label, "The label"), Fe(t, [...e, "sublabel"], n.sublabel, X.sublabel, "The sublabel"), Fe(t, [...e, "note"], n.note, X.note, "The note"), n.ref && n.ref.length > X.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(X.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > X.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(X.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > X.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(X.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > X.valueText.hard ? t.error([...e, "data", o], `The value of ${T(o)} is ${String(i.length)} characters long as text; the limit is ${String(X.valueText.hard)}.`, "Shorten the value.") : i.length > X.valueText.recommended && t.warn([...e, "data", o], `The value of ${T(o)} is ${String(i.length)} characters long; up to ${String(X.valueText.recommended)} reads best.`);
    }
  }
}
function Lg(t, e, n) {
  Fe(t, [...e, "say"], n.say, X.say, '"say"'), Fe(t, [...e, "part"], n.part, X.part, '"part"'), Fe(t, [...e, "title"], n.title, X.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    Fe(t, [...e, "set", o, "badge"], r.badge, X.badge, "The badge"), Fe(t, [...e, "set", o, "label"], r.label, X.label, "The label"), Fe(t, [...e, "set", o, "sublabel"], r.sublabel, X.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > X.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(X.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => Fe(t, [...e, "callout", r, "text"], o.text, X.calloutText, "The callout text"));
}
function xo(t, e, n) {
  const s = n ? X.stepsInDeckRecommended : X.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function Ng(t) {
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
function Zg(t, e) {
  return `${t}->${e}`;
}
function Dg(t, e, n, s = "edge", o = "edges") {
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
function Fg(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function Wg(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function Gg(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function Hg(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function Bi(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function fl(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || Bi(c, e).some((l) => o.has(l))) && r.add(c);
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
      for (const l of Bi(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const Bg = ["status", "badge", "label", "sublabel"];
class Ui {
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
function Ys(t, e, n, s = (o) => t.containers(o)) {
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
function pl(t, e, n) {
  const s = e.containers;
  if (!s) return new Ui(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new Ui(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function Ug(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Vi(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function Vg(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function qg(t, e, n) {
  const s = t, o = (d, f, p, m, b, g, w) => {
    const x = n.gate ? (R) => n.gate(R, m) : null, v = pl(s, n, m), k = (R) => v.containers(R), M = Ys(t, f, x, k), O = x ? Ys(t, f, null, k) : M, S = n.drawn, A = S ? new Set([...M].filter((R) => S(R, m, M))) : M, z = g?.focus ? [...g.focus] : null;
    return {
      index: d,
      objects: f,
      visible: M,
      placed: O,
      drawn: A,
      graph: v,
      set: p,
      camera: b,
      region: Ug(b, m, n),
      focus: z,
      emphasis: fl(z, v, M),
      title: g?.title ?? null,
      pulse: [...new Set(g?.pulse ?? [])],
      callouts: (g?.callout ?? []).map((R) => ({ at: R.at, text: R.text })),
      lasting: m,
      moment: n.moment(g, { index: d, lasting: m, visible: M, drawn: A, objects: f, previous: w })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, Fg(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Vi(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = r;
  const u = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    h = Wg(h);
    for (const [m, b] of h) {
      const g = i.get(m);
      g && Vg(b, g);
    }
    const p = c;
    c = n.lasting(p, d, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, b] of h) i.set(m, Vi(b));
    if (Gg(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, b]) => [m, { ...b }]));
      for (const [m, b] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const x of Bg) {
          const v = b[x];
          v !== void 0 && (v === null ? w = Object.fromEntries(Object.entries(w).filter(([k]) => k !== x)) : w[x] = v);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, b] of h) {
      const g = a.get(m);
      g && (g.status !== void 0 && (b.status = g.status), g.badge !== void 0 && (b.badge = g.badge), g.label !== void 0 && (b.label = g.label), g.sublabel !== void 0 && (b.sublabel = g.sublabel));
    }
    Hg(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function ys(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function Xg(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function Yg(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = ys(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = Xg(t, n, r);
      if (Math.abs(c) < 1e-6) break;
      r -= a / c;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(ys(t, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let c = 0; c < 40; c++) {
        const l = ys(t, n, r);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return ys(e, s, r);
  };
}
const bt = Yg(0.42, 0, 0.58, 1);
function Jg(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function ml(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!Jg(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return ml(t, i, n + 1);
  return { kind: "own", id: e };
}
function Wr(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && Wr(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return ml(t, e, 0);
}
function Kg(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Io(t) {
  return [...new Set(t ?? [])];
}
function Qg(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function eb(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: _e.main }, c = { at: "t0", duration: _e.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = Wr(t, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: Kg(u ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, h) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, h) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Qg(s, o) && r.push({ id: "focus", kind: "focus", targets: Io(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Io(e.pulse).forEach((l, h) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !Ah(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? Io(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function Ps(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function tb(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Me((e - t) / _e.reduced), still: !0 };
  const s = e - t, o = s % _e.loop / _e.loop, r = s < _e.loop ? Me(s / _e.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function nb(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (u) => tt(o.byId.get(u), i), c = gn(i, r), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), b = s.drawn.has(d);
    let g = b ? 1 : 0, w = null;
    if (m !== b) {
      w = b ? "appear" : "disappear";
      const O = Wr(t, d), S = O.kind === "template" ? t.carried(d, b) : a(`${b ? "appear" : "disappear"}:${O.id}`);
      g = b ? S : 1 - S;
    }
    const x = (O, S) => {
      const A = o.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`), z = O === "mark" || n.set.get(d)?.[O] !== s.set.get(d)?.[O];
      if (A && (z || !S)) return tt(A, i);
      if (!S) return 1;
      const R = t.carries?.(d, O);
      return R ? tt(o.byId.get(R), i) : A ? tt(A, i) : 1;
    }, v = [];
    n.pulse.includes(d) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const k = o.byId.get(`pulse:${d}`);
    if (k) {
      const O = tb(k.start, i, r);
      O && v.push(O);
    }
    const M = !m && b ? Ps(s, d) : Ae(Ps(n, d), Ps(s, d), l);
    h.set(d, {
      id: d,
      visible: g,
      entering: g > 0 && g < 1 ? w : null,
      dim: M,
      status: ft(f.status, p.status, x("status", f.status !== p.status)),
      badge: ft(f.badge, p.badge, x("badge", f.badge !== p.badge)),
      label: ft(f.label, p.label, x("label", f.label !== p.label)),
      sublabel: ft(f.sublabel, p.sublabel, x("sublabel", f.sublabel !== p.sublabel)),
      mark: ft(f.mark, p.mark, x("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function sb(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t.index.objects.values()) {
    const r = e.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: e.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Ps(e, o.id),
      status: ft(r.status, r.status, 1),
      badge: ft(r.badge, r.badge, 1),
      label: ft(r.label, r.label, 1),
      sublabel: ft(r.sublabel, r.sublabel, 1),
      mark: ft(r.mark, r.mark, 1),
      pulses: e.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function ob(t, e, n, s, o) {
  const r = (d) => tt(n.byId.get(d), s), i = gn(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: tt(p, s) });
  });
  const l = n.byId.get("camera"), h = tt(l, s), u = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? h : 1 } : { from: t.region, to: e.region, p: l ? bt(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function rb(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Gr(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % _e.loop / _e.loop;
}
function ib(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === an.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const ab = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class cb {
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
    if (n.length > 0) return `It is visible at ${Ng(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Xs(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = ab.exec(e);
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
      this.sink.error(e, `No object with id ${T(n)}.`, this.lineHint(n) ?? ot(n, o ?? this.index.ids()));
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
    Lg(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...r, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${T(l)} is ${vn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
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
      const f = Xs(vn(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${T(m)} to set.`, `${f} accepts: ${ib(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${be(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class cn {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = qg(e, n, s), this.kinds = Sr(s.kinds ?? []);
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
    return [...eb(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return nb({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return ob(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? gn(n, s) : 0, i = this.state(e);
    return { objects: sb({ index: this.index }, i, r), common: rb(i, r) };
  }
  refs(e) {
    return new cb(this.index, this.states, e, this.hooks);
  }
}
class ko {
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
const lb = [
  { name: "node", line: !1, hideable: !0, patch: { status: an, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Dr, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], hb = "";
function un(t) {
  return t ?? hb;
}
class Hr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Co(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new ko(lb);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(un(n), r);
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
    return this.levels.get(un(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(Co(e, n)) ?? [], ...this.edgesByPair.get(Co(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Co(t, e) {
  return `${t}\0${e}`;
}
function nt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function mn(t, e, n) {
  const s = nt(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function ub(t, e, n) {
  const s = nt(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : mn(t, e, n);
}
function gl(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function db(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((h) => n.has(h)), l = a.find((h) => t.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function qi(t, e) {
  const n = gl(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function bl(t) {
  return {
    initial: () => qi(t, null),
    lasting: (e, n) => n.open === void 0 ? e : qi(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: db(t, s.path, n.drawn),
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
    drawn: (e, n) => ub(t, e, n),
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
          timing: { at: "packet", duration: _e.packetPerEdge * Math.max(1, r.path.length - 1), withPrevious: r.withPrevious, arrives: r.path[r.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function jt(t) {
  return t === null ? "at the top level" : `inside ${T(t)}`;
}
function fb(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function vl(t, e, n) {
  Dg(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && vl(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function pb(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${Qt(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of fb(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > X.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(X.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > X.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Xt(n, [...o.path, "nodes"], o.level.nodes.length, X.nodesPerLevel, "nodes on one level"), Xt(n, [...o.path, "edges"], o.level.edges.length, X.edgesPerLevel, "edges on one level"), Xt(n, [...o.path, "groups"], o.level.groups.length, X.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (gt(n, l, a), a.group !== void 0) {
        const h = t.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${T(a.group)} ${jt(o.owner)}.`, ot(a.group, i) ?? (i.length > 0 ? `Groups here: ${be(i)}.` : `Add the group to "groups" ${jt(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${T(a.group)} is ${jt(h.level)}, but this node is ${jt(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      gt(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = t.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${T(u)} is ${vn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${T(u)} is ${jt(d.level)}, but this edge is ${jt(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${T(u)}.`, ot(u, r) ?? `Nodes ${jt(o.owner)}: ${be(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => gt(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Xt(n, ["nodes"], s, X.nodesPerScene, "nodes in the scene, all levels together");
}
class mb {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${T(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${be(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${T(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const r = n.send ?? [];
    r.length > X.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(X.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(e, n, s, o) {
    const r = this.refs.sink;
    Fe(r, [...e, "label"], n.label, X.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, u) => {
      const d = [...e, "path", u], f = this.model.get(h);
      if (!f) {
        r.error(d, `No node with id ${T(h)}.`, ot(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${T(h)} is ${vn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${T(h)} is ${jt(f.level)}, but the packet starts ${jt(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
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
function gb(t, e, n) {
  const s = n.sink;
  vl(t, [], s);
  const o = new Hr(e);
  pb(o, e, s), Fe(s, ["title"], e.title, X.sceneTitle, "The title"), Fe(s, ["summary"], e.summary, X.summary, "The summary"), xo(s, e.steps.length, n.inDeck);
  const r = new cn(o.index, e.steps, bl(o)), i = new mb(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function Xi(t, e, n) {
  return mn(t, e, n) ? nt(n) : null;
}
function Br(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (nt(e) === null && nt(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Xi(t, i.id, e), c = Xi(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), r.set(i.id, l);
  }
  return r;
}
function yl(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), h = l ? tt(l, i) : 1, u = e.objectFrames(n, i, o, r, (x, v) => r === "reduced" ? h : Me(v ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const x of t.objects.values()) {
    if (!x.hasInside) continue;
    const v = a.lasting.openNodes.has(x.id), k = c.lasting.openNodes.has(x.id);
    let M = k ? 1 : 0;
    l && v !== k && (r === "reduced" ? M = k ? h : 1 - h : M = k ? bt(Me(2 * h)) : 1 - bt(Me(2 * h - 1))), d.set(x.id, M);
  }
  const f = l ? r === "reduced" ? 1 - h : 1 - Me(2 * h) : 0, p = l ? r === "reduced" ? h : Me(2 * h - 1) : 1, m = Br(t, a.lasting, c.lasting, f, p), b = /* @__PURE__ */ new Map(), g = [];
  for (const x of c.moment.packets) {
    const v = o.byId.get(`packet:${String(x.index)}`);
    if (!v) continue;
    const k = t.get(x.path[0] ?? "")?.level ?? null, M = { key: `packet:${String(x.index)}`, level: k, hops: x.hops, label: x.label, tone: x.tone };
    if (r === "reduced") {
      if (i < v.start) continue;
      const S = Me((i - v.start) / _e.reduced);
      g.push({ ...M, fraction: 1, opacity: S, still: !0 });
      for (const A of x.hops) A.edge !== null && b.set(A.edge, Math.max(b.get(A.edge) ?? 0, S));
      continue;
    }
    const O = jh(o, v, i);
    O !== null && g.push({ ...M, fraction: bt(O), opacity: 1, still: !1 });
  }
  let w = r === "full" && (g.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !w) {
    for (const [x, v] of c.objects)
      if (v.status === "busy" && c.drawn.has(x)) {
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
    busyPhase: Gr(i, r)
  };
}
function or(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: Br(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function bb(t, e, n, s) {
  if (s === n.lasting) return n;
  const o = e.gate, r = o ? (p) => o(p, s) : null, i = pl(t, e, s), a = (p) => i.containers(p), c = Ys(t, n.objects, r, a), l = r ? Ys(t, n.objects, null, a) : c, h = e.drawn, u = h ? new Set([...c].filter((p) => h(p, s, c))) : c, f = e.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: c, placed: l, drawn: u, graph: i, region: f, emphasis: fl(n.focus, i, c), lasting: s };
}
function vb(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class Ur {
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
function wl(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push(vb(s, r / e));
  }), n;
}
function vt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function Pe(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function $n(t, e) {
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
function Hn(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return Ht[0] = 0, Ht[1] = 1, !ws(-a, t - o.x, Ht) || !ws(a, r - t, Ht) || !ws(-c, e - o.y, Ht) || !ws(c, i - e, Ht) ? !1 : Ht[1] - Ht[0] > 0.02;
}
const rr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', xl = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', P = {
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
}, yb = 0.31;
function cs(t) {
  return yb * t;
}
function wb(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? xl : rr}`;
}
function kl(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const $l = "http://www.w3.org/2000/svg", Yi = /* @__PURE__ */ new WeakMap();
function $(t) {
  return (Math.round(t * 100) / 100).toString();
}
function C(t, e, n) {
  let s = Yi.get(t);
  s || (s = /* @__PURE__ */ new Map(), Yi.set(t, s));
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
  C(t, "opacity", n === 1 ? null : n), C(t, "visibility", n === 0 ? "hidden" : null);
}
function xb(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function E(t, e, n = {}, s) {
  const o = t.createElementNS($l, e);
  for (const [r, i] of Object.entries(n)) C(o, r, i);
  return s && s.appendChild(o), o;
}
function st(t, e, n = 1) {
  const s = `translate(${$(t)} ${$(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function Ne(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), E(t, "path", o, e);
}
function Ml(t, e) {
  const n = E(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Ne(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), E(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Ne(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Ne(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      Ne(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), Ne(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Ne(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      E(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Ne(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Ne(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Ne(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Ne(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      E(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Ne(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      E(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), E(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), E(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Ne(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      E(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Ne(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      E(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function $o(t, e) {
  const n = E(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      E(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      E(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(E(t, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      E(t, "circle", { r: 8, class: "rv-chip" }, n), Ne(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      E(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Ne(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      E(t, "circle", { r: 8, class: "rv-chip" }, n), Ne(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function sn(t, e) {
  const n = E(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      E(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Ne(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      E(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Ne(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      E(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Ne(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function kb(t) {
  const e = E(t, "g", { class: "rv-open-sign" });
  E(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    E(t, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function $b(t) {
  const e = E(t, "g", { class: "rv-chevron" });
  return E(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Ne(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Mb = 0.35, An = { height: 19, pad: 16, overhang: 8 };
function wt(t, e) {
  return Math.ceil(e.width(t, P.badge)) + An.pad;
}
function rt(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function xt(t) {
  return 1 - (1 - Mb) * t.dim;
}
function Ve(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${$(t + r)} ${$(e)}H${$(t + n - r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + n)} ${$(e + r)}V${$(e + s - r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + n - r)} ${$(e + s)}H${$(t + r)}A${$(r)} ${$(r)} 0 0 1 ${$(t)} ${$(e + s - r)}V${$(e + r)}A${$(r)} ${$(r)} 0 0 1 ${$(t + r)} ${$(e)}Z`;
}
function je(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Bn = {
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
    for (; this.paths.length < e.length; ) this.paths.push(E(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const r = e[o];
      if (!r) {
        q(s, 0);
        return;
      }
      const i = r.still ? Bn.still : Bn.start + Bn.grow * r.phase, a = n(i);
      C(s, "d", a.d), C(s, "transform", a.transform ?? null), q(s, (r.still ? Bn.alphaStill : Bn.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class yt {
  constructor(e, n, s, o) {
    this.doc = e, this.order = s, this.build = o, this.group = E(e, "g", {}, n);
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
    C(this.group, "transform", `${st(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && o.set(e.from, (o.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && o.set(e.to, (o.get(e.to) ?? 0) + e.p);
    for (const [r, i] of this.cache) o.has(r) || q(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (q(a.element, i), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        C(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), q(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Fn {
  constructor(e, n, s) {
    this.env = s, this.group = E(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = E(e, "g", {}, this.group), i = E(e, "rect", { class: "rv-badge-box", height: An.height, y: -19 / 2, rx: An.height / 2 }, r), a = E(e, "text", { class: "rv-badge-text", "text-anchor": "middle", y: cs(P.badge.size) }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    C(this.group, "transform", st(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        q(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = wt(o, this.env.measure));
      const c = n.align === "end" ? An.overhang - a.width : -8;
      C(a.box, "x", c), C(a.box, "width", a.width), C(a.text, "x", c + a.width / 2), q(a.root, r);
    });
  }
}
const Sb = new Set("iljtf.,;:'|!()[]{} "), _b = new Set("mwMW@%");
function Eb(t) {
  return t === " " || Sb.has(t) ? 0.3 : _b.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Js = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Eb(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function zb(t) {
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
      const i = wb(r), a = `${i}\0${o}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(o).width;
      return s.set(a, l), l;
    }
  };
}
function Ke(t, e, n, s) {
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
class Je {
  constructor(e, n, s, o, r) {
    this.doc = e, this.font = o, this.measure = r, this.group = E(e, "g", {}, n), this.text = E(e, "text", { class: s }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : Ke(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(E(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => xb(s, this.lines[o] ?? ""));
    }
    C(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      C(s, "x", n.x), C(s, "y", n.y + o * n.line + n.line / 2 + cs(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(E(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, r) => {
        const i = this.widths[r] ?? 0;
        if (r >= this.lines.length || e <= 0) {
          q(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        C(o, "x1", a - 1), C(o, "x2", a + i + 1), C(o, "y1", c), C(o, "y2", c), q(o, e);
      });
    }
  }
  opacity(e) {
    q(this.group, e);
  }
  fill(e) {
    C(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const ke = { length: 8, half: 4.6, back: 1 }, Ut = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Sl(t, e, n) {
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
function Ob(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * ke.length, y: n[3].y - s.y * ke.length }, n[2] = { x: n[2].x - s.x * ke.length * 0.5, y: n[2].y - s.y * ke.length * 0.5 });
  let o = "";
  e.forEach((m, b) => {
    b === 0 && (o += `M${$(m[0].x)} ${$(m[0].y)}`), o += `C${$(m[1].x)} ${$(m[1].y)} ${$(m[2].x)} ${$(m[2].y)} ${$(m[3].x)} ${$(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * (ke.length + ke.back), y: r.y - s.y * (ke.length + ke.back) }, a = { x: -s.y, y: s.x }, c = `M${$(r.x)} ${$(r.y)}L${$(i.x + a.x * ke.half)} ${$(i.y + a.y * ke.half)}L${$(i.x - a.x * ke.half)} ${$(i.y - a.y * ke.half)}Z`, l = wl(t.segments, Ut.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, b) => {
    const g = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    g < u && (u = g, h = b);
  });
  const d = l[Math.max(0, h - 1)] ?? t.mid, f = l[Math.min(l.length - 1, h + 1)] ?? t.mid, p = new Ur(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Vr {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Ob(o), this.root = E(e, "g", { class: c, "data-id": s }, n), this.highlight = E(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = E(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: E(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: E(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Je(e, this.root, "rv-edge-label", P.edgeLabel, a.measure)), this.extra = E(e, "g", {}, this.root), this.mark = new yt(e, this.root, Dt, (l, h) => ({ element: sn(l, h), dots: [] })), this.status = new yt(e, this.root, Dr, (l, h) => h === "active" ? { element: $b(l), dots: [] } : h === "error" || h === "off" ? $o(l, h) : null);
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
    const o = e.visible * xt(e) * s;
    if (q(this.root, o), o <= 0) return;
    q(this.highlight, n);
    const r = rt(e.status, "active");
    je(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, C(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), C(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), C(m.line, "style", r > 0 ? `stroke-width: ${$((this.style === "data" ? Ut.dataWidth : Ut.width) + Ut.activeExtra * r)}px` : null), q(m.line, f), q(m.arrow, f));
    });
    const i = rt(e.mark, "removed"), a = this.labelRect(1 - rt(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    je(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const b = this.route.axis === "horizontal", g = this.labelBox?.textWidth ?? a.width, w = b ? a.x + c + (a.width - c - g) / 2 : a.x + c;
      m.set(d, { x: w, y: a.y, anchor: "start", width: g + 1, line: P.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + Ut.markInset, y: a.y + P.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? Ut.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(e.status, { x: h.x, y: h.y, scale: Ut.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(E(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Ut.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        q(d, 0);
        return;
      }
      C(d, "style", `stroke-width: ${$(p.still ? u.still : u.start + u.grow * p.phase)}px`), q(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ie = {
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
function Ji(t, e) {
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
  for (let f = 0; f < L.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const b = i.get(m) ?? [], g = r.get(m) ?? [];
      if (b.length === 0 && g.length === 0) continue;
      const w = b.length > 0 ? Math.max(...b.map((M) => u.get(M) ?? 0)) + 1 : -1 / 0, x = g.length > 0 ? Math.min(...g.map((M) => u.get(M) ?? 0)) - 1 : 1 / 0;
      if (w > x) continue;
      const v = [...b.map((M) => (u.get(M) ?? 0) + 1), ...g.map((M) => (u.get(M) ?? 0) - 1)].sort((M, O) => M - O), k = v[Math.floor((v.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(x, Math.max(w, k)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function _l(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), o = new Set(t.groups.map((S) => S.id)), r = /* @__PURE__ */ new Map();
  for (const S of t.nodes) r.set(S.id, e === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const A = r.get(S.id);
    c.has(A) || (c.add(A), a.push(A));
  }
  const l = [];
  for (const S of i) {
    const A = r.get(S.from), z = r.get(S.to);
    A !== z && l.push({ id: S.id, from: A, to: z });
  }
  const h = Ji(a, l), u = /* @__PURE__ */ new Set();
  for (const S of l)
    u.add(S.from), u.add(S.to);
  const d = a.filter((S) => !u.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([z]) => u.has(z)).map(([, z]) => z)) + 1, A = u.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((z, R) => h.rank.set(z, R % Math.max(1, A)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const A = t.nodes.filter((F) => r.get(F.id) === S).map((F) => F.id), z = new Set(A), R = i.filter((F) => z.has(F.from) && z.has(F.to)).map((F) => ({ id: F.id, from: F.from, to: F.to })), V = Ji(A, R);
    let G = 0;
    for (const F of A) {
      const he = V.rank.get(F) ?? 0;
      p.set(F, he), G = Math.max(G, he);
    }
    f.set(S, G + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const A = h.rank.get(S) ?? 0;
    m.set(A, Math.max(m.get(A) ?? 1, f.get(S) ?? 1));
  }
  const b = /* @__PURE__ */ new Map(), g = [];
  let w = 0;
  for (const S of [...m.keys()].sort((A, z) => A - z))
    b.set(S, w), w > 0 && g.push(w), w += m.get(S) ?? 1;
  const x = /* @__PURE__ */ new Map();
  for (const S of n) {
    const A = r.get(S);
    x.set(S, (b.get(h.rank.get(A) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const S of i) (x.get(S.from) ?? 0) > (x.get(S.to) ?? 0) && v.add(S.id);
  const k = Math.max(0, w - 1);
  if (e === "units") return { rank: x, reversed: v, breaks: g, maxRank: k };
  const M = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const A = x.get(S.id) ?? 0, z = M.get(S.group);
    M.set(S.group, z ? [Math.min(z[0], A), Math.max(z[1], A)] : [A, A]);
  }
  const O = [];
  for (let S = 1; S <= k; S++) [...M.values()].some(([A, z]) => A < S && S <= z) || O.push(S);
  return { rank: x, reversed: v, breaks: O, maxRank: k };
}
function fn(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? L.nodeGap : n(t) || n(e) ? (L.nodeGap + L.dummyGap) / 2 : L.dummyGap;
}
function Tb(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((y) => y.id));
  for (const { node: y, layer: I } of t.nodes) {
    const D = e ? y.height : y.width, N = { key: `n:${y.id}`, kind: "node", layer: I, c: D, m: e ? y.width : y.height, anchor: D / 2, group: y.group !== null && o.has(y.group) ? y.group : null, node: y, pos: 0, offset: 0 };
    n.push(N), s.set(N.key, N);
  }
  for (const y of t.anchors) {
    const I = Math.max(L.thin, L.corridorShare * y.corridor), D = { key: y.key, kind: "anchor", layer: y.layer, c: I, m: 0, anchor: I / 2, group: null, pos: 0, offset: 0, ...y.pin ? { pin: y.pin } : {} };
    n.push(D), s.set(D.key, D);
  }
  const r = /* @__PURE__ */ new Map();
  for (const y of n) {
    if (y.group === null) continue;
    const I = r.get(y.group);
    r.set(y.group, I ? { first: Math.min(I.first, y.layer), last: Math.max(I.last, y.layer) } : { first: y.layer, last: y.layer });
  }
  const i = Math.min(0, ...n.map((y) => y.layer));
  for (const y of t.groups)
    r.has(y.id) || (n.push({ key: `h:${y.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: y.id, pos: 0, offset: 0 }), r.set(y.id, { first: i, last: i }));
  const a = [];
  for (const y of t.edges) {
    const I = s.get(y.from), D = s.get(y.to);
    if (!I || !D || I.layer >= D.layer) continue;
    const N = y.edge, H = I.group, Z = D.group, W = I.layer, oe = D.layer, ue = (W + oe) / 2;
    let Se = W + 1;
    for (let pe = W + 1; pe < oe; pe += 2) Math.abs(pe - ue) < Math.abs(Se - ue) && (Se = pe);
    const Ie = [I];
    let at = null, Ot = null;
    const Ge = Math.max(L.lineHalf, L.corridorShare * 0.5 * N.corridor);
    for (let pe = W + 1; pe < oe; pe++) {
      let qe = null;
      const ln = H !== null ? r.get(H) : void 0, Gt = Z !== null ? r.get(Z) : void 0;
      if (H !== null && H === Z) qe = H;
      else {
        const lt = ln !== void 0 && pe <= ln.last, Wn = Gt !== void 0 && pe >= Gt.first;
        lt && Wn ? qe = pe - W <= oe - pe ? H : Z : lt ? qe = H : Wn && (qe = Z);
      }
      let Tt;
      if (pe === Se && y.labelled && N.label) {
        const lt = N.labelGap + N.statusRoom;
        Tt = e ? { key: `l:${N.id}`, kind: "label", layer: pe, c: N.label.height + lt + Ge, m: N.label.width + 2 * L.labelPadMain, anchor: N.label.height + lt, group: qe, pos: 0, offset: 0 } : { key: `l:${N.id}`, kind: "label", layer: pe, c: Ge + lt + N.label.width, m: N.label.height + 2 * L.labelPadMain, anchor: Ge, group: qe, pos: 0, offset: 0 }, at = Tt;
      } else {
        const lt = Math.max(L.thin, L.corridorShare * N.corridor);
        Tt = { key: `d:${N.id}:${String(pe)}`, kind: "dummy", layer: pe, c: lt, m: 0, anchor: lt / 2, group: qe, pos: 0, offset: 0 };
      }
      pe === Se && (Ot = Tt), n.push(Tt), Ie.push(Tt);
    }
    Ie.push(D), a.push({ id: N.id, edge: N, elements: Ie, labelEl: at, midEl: Ot ?? I });
  }
  const c = new Map(t.groups.map((y) => [y.id, y.labelWidth])), l = t.flip === !0 && !e, h = e || l ? 0 : L.groupHeader, u = l ? L.groupHeader : 0;
  if (!e)
    for (const [y, I] of r) {
      const D = l ? a.some((H) => H.elements.some((Z, W) => W + 1 < H.elements.length && Z.layer === I.last && Z.group === y && H.elements[W + 1].group !== y)) : a.some((H) => H.elements.some((Z, W) => W > 0 && Z.layer === I.first && Z.group === y && H.elements[W - 1].group !== y)), N = l ? I.last : I.first;
      D && n.push({ key: `t:${y}`, kind: "title", layer: N, c: c.get(y) ?? 0, m: 0, anchor: 0, group: y, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((y) => y.layer)), f = Math.max(...n.map((y) => y.layer));
  for (const [y, I] of r)
    for (let D = I.first; D <= I.last; D++)
      n.some((N) => N.layer === D && N.group === y) || n.push({ key: `h:${y}:${String(D)}`, kind: "hold", layer: D, c: 0, m: 0, anchor: 0, group: y, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const y of n) p[y.layer - d]?.push(y);
  const m = (y) => y - d, b = /* @__PURE__ */ new Map(), g = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), x = (y, I, D) => {
    let N = w.get(y);
    N || (N = /* @__PURE__ */ new Map(), w.set(y, N)), N.set(I, D);
  };
  for (const y of a)
    for (let I = 0; I + 1 < y.elements.length; I++) {
      const D = y.elements[I], N = y.elements[I + 1];
      g.set(D, [...g.get(D) ?? [], N]), b.set(N, [...b.get(N) ?? [], D]);
      const H = D.kind !== "node" && N.kind !== "node" ? 8 : D.kind !== "node" || N.kind !== "node" ? 2 : 1;
      x(D, N, H), x(N, D, H);
    }
  const v = t.nodes.map(({ node: y }) => s.get(`n:${y.id}`)).filter((y) => y !== void 0);
  Ib(p, b, g, v, a);
  const k = /* @__PURE__ */ new Map();
  for (const [y, I] of r) k.set(y, { group: y, first: I.first, last: I.last, members: n.filter((D) => D.group === y), size: 0, top: 0 });
  jb(p, a, k, m), Lb(a);
  for (const y of k.values()) Nb(y, p, m, b, g, w, e, c.get(y.group) ?? 0);
  Zb(p, k, b, g, w);
  const M = (y) => {
    if (y.group !== null) {
      const I = k.get(y.group);
      if (I) return I.top + y.offset;
    }
    return y.pos;
  };
  Db(a, p, m, k, M);
  const O = Fb(a, M), S = /* @__PURE__ */ new Map();
  for (const y of a) {
    const I = y.elements[0], D = y.elements[y.elements.length - 1], N = [{ layer: I.layer, m: 0, c: O.get(`out:${y.id}`) ?? M(I) + I.anchor, el: I, side: "start" }];
    for (let H = 1; H + 1 < y.elements.length; H++) {
      const Z = y.elements[H], W = M(Z) + Z.anchor;
      Z.kind === "label" ? N.push({ layer: Z.layer, m: 0, c: W, el: Z, side: "start" }, { layer: Z.layer, m: 0, c: W, el: Z, side: "end" }) : N.push({ layer: Z.layer, m: 0, c: W, el: Z, side: "through" });
    }
    N.push({ layer: D.layer, m: 0, c: O.get(`in:${y.id}`) ?? M(D) + D.anchor, el: D, side: "end" });
    for (let H = 1; H < N.length; H++) {
      const Z = N[H], W = N[H - 1];
      (Z.el.kind === "dummy" && Math.abs(Z.c - W.c) < L.snap || Math.abs(Z.c - W.c) < 0.5) && (Z.c = W.c);
    }
    for (let H = N.length - 2; H > 0; H--) {
      const Z = N[H], W = N[H + 1];
      Z.el.kind === "dummy" && Math.abs(Z.c - W.c) < L.snap && (Z.c = W.c);
    }
    for (let H = 1; H < N.length; H++) {
      const Z = N[H], W = N[H - 1];
      Z.el.kind === "node" && Math.abs(Z.c - W.c) < 2 && (Z.c = W.c);
    }
    S.set(y.id, N);
  }
  const A = [];
  for (const [y, I] of S)
    for (let D = 0; D + 1 < I.length; D++) {
      const N = I[D], H = I[D + 1];
      N.layer === H.layer || Math.abs(N.c - H.c) < 0.5 || A.push({ chain: y, index: D, layer: N.layer, a: N, b: H, lo: 0, hi: 0, lane: 0 });
    }
  const z = /* @__PURE__ */ new Map();
  for (const y of A) z.set(y.layer, [...z.get(y.layer) ?? [], y]);
  const R = /* @__PURE__ */ new Map(), V = (y, I) => y.el.kind === "node" ? I === "start" ? L.startClear : L.endClear : y.el.kind === "label" ? L.corner : 0;
  for (const [y, I] of z) {
    const D = Ab(I.map((H) => [Math.min(H.a.c, H.b.c) - L.laneGap / 2, Math.max(H.a.c, H.b.c) + L.laneGap / 2]));
    let N = Math.max(...I.map((H) => V(H.a, "start") + V(H.b, "end"))) + 2 * L.corner + (D - 1) * L.laneGap;
    for (const H of k.values())
      H.last === y && (N += L.groupPad + L.bendClear + u), H.first === y + 1 && (N += L.groupPad + L.bendClear + h);
    R.set(m(y + 1), N);
  }
  const G = p.map((y) => Math.max(0, ...y.map((I) => I.m))), F = /* @__PURE__ */ new Map(), he = /* @__PURE__ */ new Map();
  for (const y of k.values())
    F.set(y.group, L.groupPad + h), he.set(y.group, L.groupPad + u);
  const fe = [...k.values()].map((y) => ({ ...y, first: m(y.first), last: m(y.last) })), ne = [];
  for (const y of a) {
    const I = y.elements[0], D = y.elements[y.elements.length - 1], N = y.edge.run ?? 0;
    N > 0 && I.kind === "node" && D.kind === "node" && ne.push({ a: m(I.layer), b: m(D.layer), half: (I.m + D.m) / 2, run: N });
  }
  let re = ea(p, G, fe, F, he, e, R, ne);
  if (e) {
    let y = !1;
    for (const I of fe) {
      const D = Qi(I, re, G, he) - Ki(I, re, G, F), N = (c.get(I.group) ?? 0) + 2 * L.groupPad;
      if (D < N) {
        const H = (N - D) / 2;
        F.set(I.group, (F.get(I.group) ?? 0) + H), he.set(I.group, (he.get(I.group) ?? 0) + H), y = !0;
      }
    }
    y && (re = ea(p, G, fe, F, he, e, R, ne));
  }
  const J = (y) => re[m(y.layer)] ?? 0, ae = /* @__PURE__ */ new Map();
  for (const y of v) ae.set(y.node?.id ?? y.key, { m: J(y) - y.m / 2, c: M(y), mw: y.m, cw: y.c });
  const U = /* @__PURE__ */ new Map();
  for (const y of fe) {
    const I = Ki(y, re, G, F), D = Qi(y, re, G, he);
    let N = 1 / 0, H = -1 / 0;
    for (const ue of y.members) {
      if (ue.kind === "hold" || ue.kind === "title") continue;
      const Se = re[m(ue.layer)] ?? 0;
      N = Math.min(N, Se - ue.m / 2), H = Math.max(H, Se + ue.m / 2);
    }
    let Z = N === 1 / 0 ? I : N - L.groupPad - h, W = H === -1 / 0 ? D : H + L.groupPad + u;
    const oe = e ? (c.get(y.group) ?? 0) + 2 * L.groupPad : 0;
    if (W - Z < oe) {
      const ue = (oe - (W - Z)) / 2;
      Z = Math.max(I, Z - ue), W = Math.min(D, Math.max(W + ue, Z + oe));
    }
    U.set(y.group, { m: Z, c: y.top, mw: W - Z, cw: y.size });
  }
  for (const y of S.values())
    for (const I of y) {
      const D = I.el, N = J(D), H = D.node?.attach, Z = I.c - M(D);
      D.kind === "node" ? I.m = I.side === "start" ? N + D.m / 2 - (H?.far(Z, D.c) ?? 0) : N - D.m / 2 + (H?.near(Z, D.c) ?? 0) : D.kind === "label" ? I.m = I.side === "start" ? N - D.m / 2 : N + D.m / 2 : I.m = N;
    }
  const K = /* @__PURE__ */ new Map();
  for (const y of a) for (const I of y.elements) I.kind !== "node" && K.set(I, y.id);
  const Ee = [...U.values()];
  for (const y of A) {
    const I = Math.min(y.a.c, y.b.c) - L.bendClear, D = Math.max(y.a.c, y.b.c) + L.bendClear, N = (W, oe) => oe > I && W < D;
    let H = y.a.m, Z = y.b.m;
    y.a.el.kind === "node" ? H = J(y.a.el) + y.a.el.m / 2 + L.startClear : y.a.el.kind === "label" && (H = y.a.m + L.corner), y.b.el.kind === "node" ? Z = J(y.b.el) - y.b.el.m / 2 - L.endClear : y.b.el.kind === "label" && (Z = y.b.m - L.corner);
    for (const W of p[m(y.a.layer)] ?? [])
      W === y.a.el || W.kind !== "node" && W.kind !== "label" || K.get(W) === y.chain || N(M(W), M(W) + W.c) && (H = Math.max(H, J(W) + W.m / 2 + L.bendClear));
    for (const W of p[m(y.b.layer)] ?? [])
      W === y.b.el || W.kind !== "node" && W.kind !== "label" || K.get(W) === y.chain || N(M(W), M(W) + W.c) && (Z = Math.min(Z, J(W) - W.m / 2 - L.bendClear));
    for (const W of Ee) {
      if (!N(W.c, W.c + W.cw)) continue;
      const oe = W.m, ue = W.m + W.mw;
      oe > y.a.m && oe < y.b.m && (Z = Math.min(Z, oe - L.bendClear)), ue > y.a.m && ue < y.b.m && (H = Math.max(H, ue + L.bendClear));
    }
    if (Z - H < 2) {
      const W = (re[m(y.a.layer)] ?? 0) + (G[m(y.a.layer)] ?? 0) / 2, oe = (re[m(y.b.layer)] ?? 0) - (G[m(y.b.layer)] ?? 0) / 2, ue = Math.min(y.b.m - 1, Math.max(y.a.m + 1, (W + oe) / 2));
      H = ue - 1, Z = ue + 1;
    }
    y.lo = H, y.hi = Z;
  }
  for (const y of z.values()) Pb(y);
  const ee = /* @__PURE__ */ new Map();
  for (const y of a) {
    const I = S.get(y.id) ?? [], D = /* @__PURE__ */ new Map();
    for (const Ge of A) Ge.chain === y.id && D.set(Ge.index, Ge.lane);
    const N = [];
    I.forEach((Ge, pe) => {
      N.push({ m: Ge.m, c: Ge.c });
      const qe = D.get(pe), ln = I[pe + 1];
      qe !== void 0 && ln && N.push({ m: qe, c: Ge.c }, { m: qe, c: ln.c });
    });
    const H = Is(Rs(N));
    let Z = null, W = null;
    const oe = y.edge.label;
    if (oe && y.labelEl) {
      const Ge = J(y.labelEl), pe = M(y.labelEl) + y.labelEl.anchor;
      e ? (Z = { m: Ge - oe.width / 2, c: pe - y.edge.labelGap - oe.height, mw: oe.width, cw: oe.height }, W = { ...Z, c: Z.c - y.edge.statusRoom }) : (Z = { m: Ge - oe.height / 2, c: pe + y.edge.labelGap, mw: oe.height, cw: oe.width }, W = { ...Z, c: Z.c + y.edge.statusRoom });
    }
    const ue = I[0], Se = I[I.length - 1], Ie = y.midEl, at = I.find((Ge) => Ge.el === Ie), Ot = Ie === y.elements[0] || !at ? { m: ue.m, c: ue.c } : { m: J(Ie), c: at.c };
    ee.set(y.id, { cubics: H, first: { m: ue.m, c: ue.c }, last: { m: Se.m, c: Se.c }, label: Z, labelAside: W, mid: Ot });
  }
  let ce = 1 / 0, _ = -1 / 0, B = 1 / 0, te = -1 / 0;
  const Q = (y) => {
    ce = Math.min(ce, y.m), _ = Math.max(_, y.m + y.mw), B = Math.min(B, y.c), te = Math.max(te, y.c + y.cw);
  };
  for (const y of ae.values()) Q(y);
  for (const y of U.values()) Q(y);
  for (const y of ee.values()) {
    for (const I of y.cubics) for (const D of I) Q({ m: D.m, c: D.c, mw: 0, cw: 0 });
    y.label && Q(y.label), y.labelAside && Q(y.labelAside);
  }
  for (const y of p) for (const I of y) I.kind === "anchor" && Q({ m: J(I), c: M(I), mw: 0, cw: I.c });
  return ce === 1 / 0 && (ce = 0, _ = 0, B = 0, te = 0), { nodes: ae, groups: U, chains: ee, extent: { m0: ce, m1: _, c0: B, c1: te } };
}
function Ab(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function Pb(t) {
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
function Rs(t) {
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
function Ki(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function Qi(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function ea(t, e, n, s, o, r, i, a = []) {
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
function Rb(t, e, n) {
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
function ta(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += Rb(t, e, s);
  return n;
}
function xs(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function Ib(t, e, n, s, o) {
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
  for (let p = 0; p < t.length; p++) t[p] = na(t[p] ?? [], h, c);
  let u = t.map((p) => p.slice()), d = ta(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, b = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((k, M) => b.set(k, v.length > 1 ? M / (v.length - 1) : 0.5));
    const g = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const v of g) {
      const k = t[v] ?? [], M = (S) => {
        const z = ((m ? e.get(S) : n.get(S)) ?? []).map((R) => b.get(R)).filter((R) => R !== void 0);
        return z.length === 0 ? b.get(S) ?? 0 : z.reduce((R, V) => R + V, 0) / z.length;
      }, O = new Map(k.map((S) => [S, M(S)]));
      t[v] = na(k, (S) => O.get(S) ?? 0, c), t[v]?.forEach((S, A, z) => b.set(S, z.length > 1 ? A / (z.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((k, M) => w.set(k, v.length > 1 ? M / (v.length - 1) : 0.5));
    l((v) => w.get(v) ?? 0), Cb(t, e, n);
    const x = ta(t, n);
    x < d ? (d = x, u = t.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = u[p] ?? [];
}
function Cb(t, e, n) {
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
function na(t, e, n) {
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
function jb(t, e, n, s) {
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
function El(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(L.portEdge, n.nearStart), Math.max(L.portEdge, n.nearEnd)] : [Math.max(L.portEdge, n.farStart), Math.max(L.portEdge, n.farEnd)] : [L.portEdge, L.portEdge];
}
function zl(t, e) {
  return Math.max(L.portGap, Math.min(L.portCorridorMax, t + e));
}
function Lb(t) {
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
      const [l, h] = El(s.node, i), u = Math.max(0, ...a);
      r = Math.max(r, l + h + (c - 1) * zl(u, u) + (c > 1 ? 0 : 2 * L.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function Nb(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter((x) => c.has(x)));
  for (const w of l) {
    let x = 0;
    w.forEach((v, k) => {
      k > 0 && (x += fn(w[k - 1], v)), v.offset = x, x += v.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const x = w % 2 === 0 ? l : l.slice().reverse();
    for (const v of x)
      v.forEach((k, M) => {
        if (k.kind === "title") return;
        const O = [...s.get(k) ?? [], ...o.get(k) ?? []].filter((G) => c.has(G));
        let S = k.offset;
        if (O.length > 0) {
          let G = 0, F = 0;
          for (const he of O) {
            const fe = r.get(k)?.get(he) ?? 1;
            G += fe * (he.offset + he.anchor), F += fe;
          }
          S = G / F - k.anchor;
        }
        const A = v[M - 1], z = v[M + 1], R = A ? A.offset + A.c + fn(A, k) : -1 / 0, V = z ? z.offset - k.c - fn(k, z) : 1 / 0;
        k.offset = Math.min(Math.max(S, R), Math.max(R, V));
      });
  }
  const h = l.find((w) => w.some((x) => x.kind === "title")), u = h?.find((w) => w.kind === "title");
  if (h && u) {
    const w = t.members.filter((k) => k.kind !== "hold" && k.kind !== "title");
    u.offset = w.length > 0 ? Math.min(...w.map((k) => k.offset)) : 0;
    let x = u.offset + u.c, v = u;
    for (const k of h)
      k === u || k.kind === "hold" || (k.offset = Math.max(k.offset, x + fn(v, k)), x = k.offset + k.c, v = k);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const w of t.members)
    w.kind !== "hold" && (d = Math.min(d, w.offset), f = Math.max(f, w.offset + w.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = L.groupPad + (i ? L.groupHeader : 0);
  let m = f - d;
  const b = i ? L.groupHeader : a;
  let g = 0;
  m < b && (g = (b - m) / 2, m = b);
  for (const w of t.members) w.offset = w.kind === "hold" ? p + g : w.offset - d + p + g;
  t.size = p + m + L.groupPad;
}
function Zb(t, e, n, s, o) {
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
      const x = g[w], v = g[w + 1], k = i.get(x), M = i.get(v);
      if (k === M) continue;
      const O = k.kind === "block" || M.kind === "block" ? L.blockGap : fn(x, v), S = l.get(k)?.get(M) ?? -1 / 0;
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
    for (const [x, v] of c.get(g) ?? []) w = Math.max(w, x.top + a(x) + v);
    g.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [g, w] of i) f.set(g, w.kind === "block" ? g.offset + g.anchor : g.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const g of r) {
    const w = [], x = g.kind === "el" ? [g.el] : g.block.members;
    for (const v of x)
      for (const k of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const M = i.get(k);
        !M || M === g || w.push({ own: f.get(v) ?? 0, other: M, otherRel: f.get(k) ?? 0, w: o.get(v)?.get(k) ?? 1 });
      }
    p.set(g, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of r) m.set(g, { preds: [...c.get(g) ?? []], succs: [...l.get(g) ?? []] });
  const b = d.slice().reverse();
  for (let g = 0; g < 60; g++) {
    const w = g % 2 === 0 ? d : b;
    let x = 0;
    for (const v of w) {
      const k = p.get(v) ?? [];
      if (k.length === 0) continue;
      let M = 0, O = 0;
      for (const G of k)
        M += G.w * (G.other.top + G.otherRel - G.own), O += G.w;
      const S = M / O;
      let A = -1 / 0, z = 1 / 0;
      const R = m.get(v);
      for (const [G, F] of R?.preds ?? []) A = Math.max(A, G.top + a(G) + F);
      for (const [G, F] of R?.succs ?? []) z = Math.min(z, G.top - a(v) - F);
      A > z && (z = A);
      const V = Math.min(Math.max(S, A), z);
      x = Math.max(x, Math.abs(V - v.top)), v.top = V;
    }
    if (x < 0.05 && g > 4) break;
  }
  for (const g of r)
    g.kind === "el" ? g.el.pos = g.top : g.block.top = g.top;
}
function Db(t, e, n, s, o) {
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
function Fb(t, e) {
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
      const l = e(r), [h, u] = El(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : r.c - u), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), b = c.length;
      if (b === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const g = [];
      for (let O = 0; O + 1 < b; O++) g.push(Math.max(L.portSpread, zl(c[O].corridor, c[O + 1].corridor)));
      const w = g.reduce((O, S) => O + S, 0), x = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, v = w * x;
      let k = m - v / 2;
      k < f && (k = f), k + v > p && (k = Math.max(f, p - v));
      let M = k;
      c.forEach((O, S) => {
        n.set(O.key, M), M += (g[S] ?? 0) * x;
      });
    }
  return n;
}
function sa(t, e) {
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
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(sa(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(L.corner, a / 2, c / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, u = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(sa(n, d)), l > 0.01 && e.push([d, { m: d.m + h.m * l * ks, c: d.c + h.c * l * ks }, { m: f.m - u.m * l * ks, c: f.c - u.c * l * ks }, f]), n = f;
  }
  return e;
}
function ir(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function Wb(t) {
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
function ar(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map((_) => _.id)), i = t.edges.filter((_) => o.has(_.from) && o.has(_.to) && _.from !== _.to).map((_) => {
    const B = e.reversed.has(_.id), te = B ? _.to : _.from, Q = B ? _.from : _.to;
    return { edge: _, u: te, v: Q, reversed: B, bu: ir(n, e.rank.get(te) ?? 0), bv: ir(n, e.rank.get(Q) ?? 0) };
  }), a = i.filter((_) => _.bu !== _.bv), c = (_) => _.bv === _.bu + 1, l = [];
  n.bands.forEach(([_, B], te) => {
    const Q = a.some((Z) => Z.bv === te) ? 1 : 0, y = { right: s, flip: n.bands.length > 1 && te % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, I = /* @__PURE__ */ new Set();
    for (const Z of t.nodes) {
      const W = e.rank.get(Z.id) ?? 0;
      W < _ || W > B || (I.add(Z.id), y.nodes.push({ node: Z, layer: 2 * (W - _ + Q) }));
    }
    const D = new Set(t.nodes.filter((Z) => I.has(Z.id) && Z.group !== null).map((Z) => Z.group));
    y.groups = t.groups.filter((Z) => D.has(Z.id) || te === 0 && !t.nodes.some((W) => W.group === Z.id));
    const N = 2 * (B - _ + Q + 1), H = (Z) => 2 * ((e.rank.get(Z) ?? 0) - _ + Q);
    for (const Z of i)
      if (Z.bu === te && Z.bv === te) y.edges.push({ edge: Z.edge, from: `n:${Z.u}`, to: `n:${Z.v}`, labelled: !0 });
      else if (Z.bu === te) {
        const W = `x:${Z.edge.id}`, oe = c(Z);
        y.anchors.push({ key: W, layer: oe ? H(Z.u) + 2 : N, corridor: Z.edge.corridor, ...oe ? { pin: "last" } : {} }), y.edges.push({ edge: Z.edge, from: `n:${Z.u}`, to: W, labelled: !0 });
      } else if (Z.bv === te) {
        const W = `e:${Z.edge.id}`, oe = c(Z);
        y.anchors.push({ key: W, layer: oe ? H(Z.v) - 2 : 0, corridor: Z.edge.corridor, ...oe ? { pin: "first" } : {} }), y.edges.push({ edge: Z.edge, from: W, to: `n:${Z.v}`, labelled: !1 });
      }
    l.push(Tb(y));
  });
  const h = n.bands.length > 1;
  for (let _ = 1; _ < l.length; _ += 2) h && (l[_] = Wb(l[_]));
  const u = (_) => _ % 2 === 0 ? "high" : "low", d = (_) => _ % 2 === 0 ? "low" : "high", f = (_) => u(_.bu) === d(_.bv) && !c(_), p = Math.min(L.gutterLaneMax, Math.max(L.laneGap, ...a.map((_) => L.corridorShare * _.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const _ of a) {
    if (f(_)) continue;
    const B = _.bv - 1;
    m.set(B, [...m.get(B) ?? [], _]);
  }
  const b = Math.max(0, ...l.map((_) => _.extent.m1 - _.extent.m0)), g = [];
  let w = 0;
  l.forEach((_, B) => {
    const te = B % 2 === 1 && h ? b - _.extent.m1 : -_.extent.m0;
    g.push({ dm: te, dc: w - _.extent.c0 });
    const Q = m.get(B)?.length ?? 0;
    w += _.extent.c1 - _.extent.c0 + 2 * L.gutterPad + Math.max(0, Q - 1) * p;
  });
  const x = (_, B) => ({ m: B.m + (g[_]?.dm ?? 0), c: B.c + (g[_]?.dc ?? 0) }), v = (_, B) => ({ ...B, m: B.m + (g[_]?.dm ?? 0), c: B.c + (g[_]?.dc ?? 0) }), k = (_) => {
    const B = l[_.bu]?.chains.get(_.edge.id);
    return B ? x(_.bu, B.last) : { m: 0, c: 0 };
  }, M = (_) => {
    const B = l[_.bv]?.chains.get(_.edge.id);
    return B ? x(_.bv, B.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const _ of ["high", "low"]) {
    const B = a.filter((Q) => !c(Q) && (u(Q.bu) === _ || d(Q.bv) === _)), te = (Q) => f(Q) ? Math.abs(M(Q).c - k(Q).c) : 1 / 0;
    B.sort((Q, y) => te(Q) - te(y) || k(Q).c - k(y).c || Q.edge.id.localeCompare(y.edge.id)), B.forEach((Q, y) => O.set(`${_}|${Q.edge.id}`, _ === "high" ? b + L.lanePad + y * L.laneGap : -20 - y * L.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [_, B] of m) {
    const te = (D) => c(D) ? Math.abs(M(D).m - k(D).m) : 1e9 + k(D).c, Q = B.slice().sort((D, N) => te(N) - te(D) || D.edge.id.localeCompare(N.edge.id)), y = l[_], I = (g[_]?.dc ?? 0) + (y?.extent.c1 ?? 0) + L.gutterPad;
    Q.forEach((D, N) => S.set(D, I + (Q.length - 1 - N) * p));
  }
  const A = (_) => s ? { x: _.m, y: _.c } : { x: _.c, y: _.m }, z = (_) => s ? { x: _.m, y: _.c, width: _.mw, height: _.cw } : { x: _.c, y: _.m, width: _.cw, height: _.mw }, R = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map(), F = /* @__PURE__ */ new Map();
  l.forEach((_, B) => {
    for (const [te, Q] of _.nodes) {
      const y = v(B, Q);
      R.set(te, z(y));
      const I = e.rank.get(te) ?? 0, D = F.get(I);
      F.set(I, D ? { m0: Math.min(D.m0, y.m), m1: Math.max(D.m1, y.m + y.mw), c0: Math.min(D.c0, y.c), c1: Math.max(D.c1, y.c + y.cw) } : { m0: y.m, m1: y.m + y.mw, c0: y.c, c1: y.c + y.cw });
    }
    for (const [te, Q] of _.groups) {
      const y = z(v(B, Q));
      V.has(te) || V.set(te, y), G.set(te, [...G.get(te) ?? [], y]);
    }
  });
  const he = (_, B) => B.map((te) => x(_, te)), fe = /* @__PURE__ */ new Map();
  for (const _ of i) {
    const B = l[_.bu]?.chains.get(_.edge.id);
    if (!B) continue;
    let te = B.cubics.map((W) => he(_.bu, W)), Q = x(_.bu, B.mid);
    const y = B.label ? v(_.bu, B.label) : null, I = B.labelAside ? v(_.bu, B.labelAside) : null;
    if (_.bu !== _.bv) {
      const W = l[_.bv]?.chains.get(_.edge.id);
      if (!W) continue;
      const oe = x(_.bu, B.last), ue = x(_.bv, W.first), Se = O.get(`${u(_.bu)}|${_.edge.id}`) ?? b;
      if (c(_)) {
        const Ie = S.get(_) ?? (oe.c + ue.c) / 2;
        te.push(...Is(Rs([oe, { m: oe.m, c: Ie }, { m: ue.m, c: Ie }, ue]))), B.label || (Q = { m: (oe.m + ue.m) / 2, c: Ie });
      } else if (f(_))
        te.push(...Is(Rs([oe, { m: Se, c: oe.c }, { m: Se, c: ue.c }, ue]))), B.label || (Q = { m: Se, c: (oe.c + ue.c) / 2 });
      else {
        const Ie = O.get(`${d(_.bv)}|${_.edge.id}`) ?? 0, at = S.get(_) ?? oe.c;
        te.push(...Is(Rs([oe, { m: Se, c: oe.c }, { m: Se, c: at }, { m: Ie, c: at }, { m: Ie, c: ue.c }, ue]))), B.label || (Q = { m: Se, c: (oe.c + at) / 2 });
      }
      te.push(...W.cubics.map((Ie) => he(_.bv, Ie)));
    }
    if (_.reversed && (te = te.slice().reverse().map((W) => [W[3], W[2], W[1], W[0]])), te.length === 0) continue;
    const D = te.map((W) => W.map(A)), N = D[D.length - 1];
    let H = { x: N[3].x - N[2].x, y: N[3].y - N[2].y };
    Math.hypot(H.x, H.y) < 0.01 && (H = { x: N[3].x - N[0].x, y: N[3].y - N[0].y });
    const Z = Math.hypot(H.x, H.y) || 1;
    fe.set(_.edge.id, {
      id: _.edge.id,
      segments: D,
      mid: A(Q),
      axis: s ? "horizontal" : "vertical",
      label: y ? z(y) : null,
      labelAside: I ? z(I) : null,
      start: D[0][0],
      end: N[3],
      endDirection: { x: H.x / Z, y: H.y / Z }
    });
  }
  let ne = 1 / 0, re = 1 / 0, J = -1 / 0, ae = -1 / 0;
  const U = (_) => {
    ne = Math.min(ne, _.x), re = Math.min(re, _.y), J = Math.max(J, _.x + _.width), ae = Math.max(ae, _.y + _.height);
  };
  for (const _ of R.values()) U(_);
  for (const _ of G.values()) for (const B of _) U(B);
  for (const _ of fe.values()) {
    _.label && U(_.label), _.labelAside && U(_.labelAside);
    for (const B of _.segments) for (const te of B) U({ x: te.x, y: te.y, width: 0, height: 0 });
  }
  ne === 1 / 0 && (ne = 0, re = 0, J = 0, ae = 0);
  const K = L.margin - ne, Ee = L.margin - re, ee = (_) => ({ x: _.x + K, y: _.y + Ee, width: _.width, height: _.height }), ce = (_) => ({ x: _.x + K, y: _.y + Ee });
  for (const [_, B] of R) R.set(_, ee(B));
  for (const [_, B] of V) V.set(_, ee(B));
  for (const [_, B] of G) G.set(_, B.map(ee));
  for (const [_, B] of fe)
    fe.set(_, {
      ...B,
      segments: B.segments.map((te) => te.map(ce)),
      mid: ce(B.mid),
      label: B.label ? ee(B.label) : null,
      labelAside: B.labelAside ? ee(B.labelAside) : null,
      start: ce(B.start),
      end: ce(B.end)
    });
  return {
    layout: { direction: t.direction, width: J - ne + 2 * L.margin, height: ae - re + 2 * L.margin, nodes: R, groups: V, groupParts: G, edges: fe, bands: n.bands.length },
    rankExtent: F
  };
}
function cr(t, e, n) {
  const s = ie.height - 2 * ie.pad, o = ie.height * n - 2 * ie.pad;
  return Math.min(ie.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function Gb(t, e) {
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
function Hb(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (v, k) => {
    let M = 1 / 0, O = -1 / 0, S = 1 / 0, A = -1 / 0;
    for (let z = v; z <= k; z++) {
      const R = t.rankExtent.get(z);
      R && (M = Math.min(M, R.m0), O = Math.max(O, R.m1), S = Math.min(S, R.c0), A = Math.max(A, R.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: O - M, cross: A - S };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = i(0, e.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (v, k) => o ? cr(v, k, r) : cr(k, v, r), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), b = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), g = f(c, l), w = [], x = (v, k) => {
    if (!k) return !0;
    const M = L.foldTie;
    return v.zoom > k.zoom * M ? !0 : k.zoom > v.zoom * M ? !1 : v.wraps !== k.wraps ? v.wraps < k.wraps : v.inner !== k.inner ? v.inner < k.inner : v.plan.bands.length < k.plan.bands.length;
  };
  for (const v of Gb(e, (k, M) => i(k, M).main)) {
    let k = 0, M = 0;
    for (const [R, V] of v.bands) {
      const G = i(R, V);
      k = Math.max(k, G.main), M += G.cross + d * L.bandSlack;
    }
    const O = v.bands.length;
    M += d * (1 - L.bandSlack) + (O - 1) * (2 * L.gutterPad + L.laneGap), k += u + 2 * L.lanePad + 2 * L.laneGap;
    const S = (R) => ir(v, e.rank.get(R) ?? 0);
    let A = 0, z = 0;
    for (const R of b) {
      if (S(R.from) === S(R.to)) continue;
      A++;
      const V = m.get(R.from) ?? null;
      V !== null && V === (m.get(R.to) ?? null) && z++;
    }
    w.push({ plan: v, zoom: f(k, M), wraps: A, inner: z });
  }
  return w.sort((v, k) => x(v, k) ? -1 : x(k, v) ? 1 : 0), w.filter((v) => v.zoom > g * L.foldEstimateSlack).slice(0, L.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function Bb(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function Ub(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function Vb(t) {
  const e = Bb(t);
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
        const b = f[m - 1], g = f[m], w = Math.min(b.x, g.x), x = Math.max(b.x, g.x), v = Math.min(b.y, g.y), k = Math.max(b.y, g.y);
        for (let M = 1; M < p.length; M++) {
          const O = p[M - 1], S = p[M];
          Math.max(O.x, S.x) < w || Math.min(O.x, S.x) > x || Math.max(O.y, S.y) < v || Math.min(O.y, S.y) > k || Ub(b, g, O, S) && i++;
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
function qb(t) {
  return t.length + L.scoreLong * t.long + L.scoreCrossing * t.crossings + L.scoreSplit * t.split + L.scoreEmptyFrame * t.emptyFrame;
}
function Xb(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? L.readableDefault, s = (c) => cr(c.width, c.height, e), o = t.nodes.length > L.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, h) => {
    const u = Vb(c);
    i.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: qb(u) });
  };
  for (const c of r) {
    const l = _l(t, c), h = ar(t, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = Hb(h, l, t), f = t.nodes.length <= L.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / L.textMuchSmaller || a(ar(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function Yb(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * L.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * L.scoreTie + L.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / L.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function Jb(t) {
  if (t.aspect === void 0) {
    const s = _l(t);
    return ar(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? L.readableDefault, n = Xb(t);
  return (Yb(n, e) ?? n[0]).layout;
}
function Kb(t) {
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
function Ks(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function Qb(t, e) {
  const n = Ks(t, e, "sublabel");
  return n.length > 0 && n.every(kl) ? P.sublabelMono : P.sublabel;
}
function Ol(t, e, n) {
  return t * P.label.line + (e > 0 ? we.subGap + e * n.line : 0);
}
function ev(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = Kb(o), i = Qb(t, e), a = Ks(t, e, "label"), c = Ks(t, e, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const O of a) {
    const S = Ke(O, P.label, we.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, Ft(S, P.label, n));
  }
  for (const O of c) {
    const S = Ke(O, i, we.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, Ft(S, i, n));
  }
  l = Math.ceil(l);
  const d = Ol(h, u, i), f = r !== "person", p = f ? we.glyph + we.glyphGap : 0;
  let m = we.padX, b = we.padX, g = we.padY, w = we.padY;
  r === "cylinder" ? (g = we.capRy * 2 + 7, w = 9) : r === "pipe" ? (m = we.pipeRx * 2 + 6, b = we.pipeRx + 12) : r === "cloud" ? (m = 22, b = 22, g = 15, w = 15) : r === "page" ? b = we.padX + 4 : r === "person" && (g = 8 + we.figure + 6, w = 6, m = 8, b = 8);
  let x = m + p + l + b, v = g + d + w;
  r === "person" ? x = Math.max(x, 76) : x = Math.max(x, we.minWidth), r !== "person" && (v = Math.max(v, we.minHeight + (r === "cylinder" ? 8 : 0))), x = Math.ceil(x / 2) * 2, v = Math.ceil(v / 2) * 2;
  const k = p + l, M = r === "person" ? (x - l) / 2 : m + (x - m - b - k) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: x,
    height: v,
    glyph: f,
    textX: r === "person" ? x / 2 : M + p,
    textTop: g,
    textBottom: v - w,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function tv(t, e, n) {
  const s = Ks(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const h = l.set?.[e]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const h = Ke(l, P.edgeLabel, Yt.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, Ft(h, P.edgeLabel, n));
  }
  const c = o ? Yt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * P.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? Yt.statusRoom : 0 };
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
}, At = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Xe = {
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
}, Qe = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Mn = 11, oa = 3, $s = 6, jo = { mark: 24, badgeGap: 16, end: 8 }, ra = 13, Ye = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Tl = Math.min(P.label.size, P.edgeLabel.size, P.groupLabel.size, P.packet.size, P.frameTitle.size, P.stubName.size), nv = ie.minText / Tl, ia = 1.25, lr = 16 / 9;
function aa(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / lr) / Math.log(ia));
  return lr * ia ** Math.max(-8, Math.min(8, e));
}
const ts = P.stubName;
function qr(t, e, n) {
  const s = e === "error" ? Ye.errorRoom : 0;
  return t === null ? (e === "event" ? Ye.eventDot : Ye.dotWidth) + s : Math.ceil(n.width(t, P.packet)) + Ye.pad + s;
}
function sv(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = qr(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? r : Ye.height) + 2 * Ye.clear + Ye.travel;
          n.set(a, { across: Math.max(l.across, Ye.height / 2 + Ye.clear), along: Math.max(l.along, r / 2 + Ye.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function Ms(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function ov(t, e) {
  const n = e - 2 * Qe.side, s = Math.max(2, Math.round(n / Qe.bumpWidth)), o = n / s;
  if (t < Qe.side || t > e - Qe.side) return Qe.base;
  const r = Math.min(s - 1, Math.floor((t - Qe.side) / o)), i = Qe.side + (r + 0.5) * o, a = o * Qe.bumpRadius, c = Qe.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function ca(t, e) {
  const n = e - Qe.base, s = n * Qe.lobe, o = (e + Qe.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? Qe.side : Math.max(0, Qe.side + r - Math.sqrt(s * s - i * i));
}
function rv(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => Ms(s - o / 2, o / 2, we.capRy), far: (s, o) => Ms(s - o / 2, o / 2, we.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => Ms(s - o / 2, o / 2, we.pipeRx), far: (s, o) => Ms(s - o / 2, o / 2, we.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Xe.headCy - Xe.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Xe.shoulderTop ? n / 2 - Xe.headR - 1 : o <= Xe.shoulderBottom ? n / 2 - Xe.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Xe.shoulderTop + Xe.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, ca(s, o) - 1), far: (s, o) => Math.max(0, ca(s, o) - 1), centre: (s) => (s + Qe.base) / 2 } : { near: (s) => Math.max(0, ov(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function iv(t, e) {
  const n = t.width;
  return e ? () => [Xe.figureTop + Xe.portInset, Xe.shoulderBottom - Xe.portInset] : (s, o) => s === "near" ? [o / 2 - Xe.shoulderHalf + Xe.portInset, o / 2 + Xe.shoulderHalf - Xe.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function Al(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, wt(r, n));
  return s;
}
function av(t, e, n, s) {
  const o = Al(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Mn, nearEnd: Mn, farStart: o > 0 ? ra : $s, farEnd: r ? Mn : $s } : { nearStart: Mn + oa, nearEnd: o > 0 ? Math.max(ra, o - An.overhang + oa) : $s, farStart: Mn, farEnd: r ? Mn : $s };
}
function cv(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, wt(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, P.groupLabel));
  return Math.ceil(a + (i ? jo.mark : 0) + (r > 0 ? r + jo.badgeGap : 0) + jo.end);
}
function Pl(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function lv(t, e, n, s) {
  let o = 0;
  for (const r of Pl(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const Qs = " › ";
function hv(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function uv(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, ev(t, a.id, e)), a.type === "edge") {
      const c = tv(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = sv(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: nv,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = t.get(u)?.group ?? null, p = { id: u, width: d?.width ?? we.minWidth, height: d?.height ?? we.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = rv(d, l), b = d.shape === "person" ? iv(d, l) : void 0;
        return { ...p, reserve: av(t, d, l, e), ...m ? { attach: m } : {}, ...b ? { span: b } : {} };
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
      groups: c.groups.map((u) => ({ id: u, labelWidth: cv(t, u, e) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function Rl(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = uv(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, b] of r) i.set(m, Jb(b));
  const a = i.get(un(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, b, g, w, x) => {
    c.set(m, { key: m, owner: b, layout: g, x: w, y: x });
    for (const [v, k] of g.nodes) l.set(v, { x: k.x + w, y: k.y + x, width: k.width, height: k.height });
    for (const [v, k] of g.groupParts) {
      const M = k.map((O) => ({ x: O.x + w, y: O.y + x, width: O.width, height: O.height }));
      d.set(v, M), l.set(v, vt(M));
    }
  };
  f(un(null), null, a, 0, 0);
  const p = (m) => {
    const b = c.get(un(m)), g = t.level(m);
    if (!(!b || !g))
      for (const w of g.nodes) {
        const x = i.get(un(w)), v = b.layout.nodes.get(w), k = s.get(w);
        if (!x || !v || !k) continue;
        const M = { x: v.x + b.x, y: v.y + b.y, width: v.width, height: v.height }, S = t.ancestors(w).map((ee) => t.get(ee)?.label ?? ee).join(Qs), A = Math.max(1, ...Pl(t, w).map((ee) => Ke(ee, P.label, k.textWidth, e).length)), z = De.title + (A - 1) * P.frameTitle.line, R = P.frameTitle.size / P.label.size, V = (S ? e.width(S + Qs, P.frameTitle) : 0) + k.textWidth * R, G = De.padX + De.statusGap + De.textGap + V + De.markGap + De.markRoom + Al(t, w, e) + De.badgeInset + De.endRoom, F = [];
        for (const ee of g.edges) {
          const ce = t.get(ee), _ = b.layout.edges.get(ee);
          if (!ce?.ends || !_ || ce.ends[0] !== w && ce.ends[1] !== w) continue;
          const B = ce.ends[1] === w, te = B ? ce.ends[0] : ce.ends[1], Q = B ? _.end : _.start, y = b.layout.nodes.get(te), I = hv(Q, v), D = I === "left" || I === "right" ? (y ? y.y + y.height / 2 : Q.y) * 1e3 + Q.y : (y ? y.x + y.width / 2 : Q.x) * 1e3 + Q.x;
          F.push({ edge: ee, other: te, side: I, incoming: B, order: D, label: o.get(ee), nameWidth: lv(t, te, e, ts) });
        }
        const he = /* @__PURE__ */ new Map();
        for (const ee of F) he.set(ee.side, [...he.get(ee.side) ?? [], ee]);
        for (const ee of he.values()) ee.sort((ce, _) => ce.order - _.order || ce.edge.localeCompare(_.edge));
        const fe = (ee, ce) => ce === "left" || ce === "right" ? Math.max(At.pitchSide, (ee.label?.height ?? 0) + Yt.labelGap + ts.line + At.pitchPad) : Math.max(ee.nameWidth, 2 * ((ee.label?.width ?? 0) + Yt.labelGap)) + At.pitchEnd, ne = (ee) => (he.get(ee) ?? []).reduce((ce, _) => ce + fe(_, ee), 0) + 2 * At.margin, re = Math.max(x.width, G, De.minWidth, ne("top"), ne("bottom")), J = z + Math.max(x.height, ne("left"), ne("right")), ae = { x: M.x + M.width / 2 - re / 2, y: M.y + M.height / 2 - J / 2, width: re, height: J }, U = ae.x + (re - x.width) / 2, K = ae.y + z + (J - z - x.height) / 2, Ee = [ae];
        for (const [ee, ce] of he) {
          const _ = ee === "left" || ee === "right", B = ce.reduce((Q, y) => Q + fe(y, ee), 0);
          let te = _ ? ae.y + z + (J - z) / 2 - B / 2 : ae.x + re / 2 - B / 2;
          for (const Q of ce) {
            const y = fe(Q, ee), I = te + y / 2;
            te += y;
            const D = Q.label?.width ?? 0, N = Q.label?.height ?? 0, H = Math.max(At.length, _ ? D + At.labelRoom : N + At.labelRoom), Z = ee === "right" || ee === "bottom" ? 1 : -1, W = _ ? { x: ee === "right" ? ae.x + re : ae.x, y: I } : { x: I, y: ee === "bottom" ? ae.y + J : ae.y }, oe = _ ? { x: W.x + Z * H, y: I } : { x: I, y: W.y + Z * H }, ue = Q.incoming ? oe : W, Se = Q.incoming ? W : oe, Ie = { x: (ue.x + Se.x) / 2, y: (ue.y + Se.y) / 2 }, at = Se.x - ue.x, Ot = Se.y - ue.y, Ge = Math.hypot(at, Ot) || 1;
            let pe = null, qe = null;
            Q.label && (_ ? (pe = { x: Ie.x - D / 2, y: Ie.y - Yt.labelGap - N, width: D, height: N }, qe = { ...pe, y: pe.y - Q.label.statusRoom }) : (pe = { x: Ie.x + Yt.labelGap, y: Ie.y - N / 2, width: D, height: N }, qe = { ...pe, x: pe.x + Q.label.statusRoom }));
            const ln = {
              segments: [[ue, { x: ue.x + at / 3, y: ue.y + Ot / 3 }, { x: ue.x + 2 * at / 3, y: ue.y + 2 * Ot / 3 }, Se]],
              mid: Ie,
              axis: _ ? "horizontal" : "vertical",
              label: pe,
              labelAside: qe,
              start: ue,
              end: Se,
              endDirection: { x: at / Ge, y: Ot / Ge }
            }, Gt = ts.line;
            let Tt, lt;
            if (_) {
              const kn = oe.x + Z * At.nameGap;
              Tt = { x: kn, y: I - Gt / 2, anchor: ee === "right" ? "start" : "end" }, lt = { x: ee === "right" ? kn : kn - Q.nameWidth, y: I - Gt / 2, width: Q.nameWidth, height: Gt };
            } else {
              const kn = ee === "bottom" ? oe.y + At.nameGap : oe.y - At.nameGap - Gt;
              Tt = { x: I, y: kn, anchor: "middle" }, lt = { x: I - Q.nameWidth / 2, y: kn, width: Q.nameWidth, height: Gt };
            }
            const Wn = vt([
              { x: Math.min(ue.x, Se.x), y: Math.min(ue.y, Se.y), width: Math.abs(at), height: Math.abs(Ot) },
              lt,
              ...qe ? [qe] : [],
              ...pe ? [pe] : []
            ]);
            Ee.push(Wn);
            const Oh = { edge: Q.edge, owner: w, other: Q.other, side: ee, route: ln, name: Tt, nameRect: lt, bounds: Wn };
            let ds = u.get(Q.edge);
            ds || (ds = /* @__PURE__ */ new Map(), u.set(Q.edge, ds)), ds.set(w, Oh);
          }
        }
        h.set(w, { id: w, rect: ae, title: z, prefix: S, bounds: vt(Ee) }), f(un(w), w, x, U, K), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const dv = {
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
}, fv = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, Lo = { node: 9, group: 12 }, pv = 10;
function hr(t, e, n, s = 0) {
  const o = n.objects.get(e)?.label ?? null;
  if (o !== null) return o;
  const r = t.get(e)?.ends;
  return r && s < 2 ? `${hr(t, r[0], n, s + 1)} → ${hr(t, r[1], n, s + 1)}` : e;
}
function mv(t) {
  return [...t.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function Xr(t, e) {
  const n = t.get(e), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function gv(t, e, n, s) {
  const o = t.get(e);
  if (!o || o.kind === null) return;
  const r = [];
  for (const c of t.index.linesAt(e)) {
    const l = t.get(c)?.ends;
    if (!l || !n.drawn.has(c)) continue;
    const h = l[0] === e ? l[1] : l[0];
    n.drawn.has(h) && r.push({ role: l[0] === e ? "sends-to" : "receives-from", id: h, label: n.label(h), via: c, viaLabel: s.objects.get(c)?.label ?? null });
  }
  const i = [];
  o.group !== null && n.drawn.has(o.group) && (r.push({ role: "inside", id: o.group, label: n.label(o.group) }), i.push(`inside group ${T(n.label(o.group))}`)), o.level !== null && n.drawn.has(o.level) && (r.push({ role: "inside", id: o.level, label: n.label(o.level) }), i.push(`inside ${T(n.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const c = t.level(e)?.nodes ?? [], l = n.openPath.includes(e);
    if (l)
      for (const h of c) n.drawn.has(h) && r.push({ role: "contains", id: h, label: n.label(h) });
    a.push(l ? `It is open: the picture shows the ${nr(c.length, "node")} inside it.` : `It holds a smaller flow of ${nr(c.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: dv[o.kind],
    kind: o.kind,
    ...Xr(t, e),
    where: i,
    told: ["inside"],
    packets: s.moment.packets.filter((c) => c.path.includes(e)).map((c) => ({ label: c.label, tone: c.tone })),
    relations: r,
    sentences: a
  };
}
function bv(t, e, n, s) {
  const o = t.get(e);
  if (!o?.ends) return;
  const [r, i] = o.ends, a = o.style ?? "sync", c = [];
  n.drawn.has(r) && c.push({ role: "from", id: r, label: n.label(r) }), n.drawn.has(i) && c.push({ role: "to", id: i, label: n.label(i) });
  const l = [`from ${T(n.label(r))} to ${T(n.label(i))}`, fv[a]];
  o.level !== null && n.drawn.has(o.level) && l.push(`inside ${T(n.label(o.level))}`);
  const h = nt(s.lasting), u = [];
  return h !== null && mn(t, e, s.lasting) && u.push(`It is drawn as a short stub at the frame of ${T(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...Xr(t, e),
    extra: { style: a, from: r, to: i },
    where: l,
    told: ["from", "to"],
    packets: s.moment.packets.filter((d) => d.hops.some((f) => f.edge === e)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: c,
    sentences: u
  };
}
function vv(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const o = (t.level(s.level)?.nodes ?? []).filter((i) => t.get(i)?.group === e && n.drawn.has(i)), r = [];
  return s.level !== null && n.drawn.has(s.level) && r.push(`inside ${T(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...Xr(t, e),
    where: r,
    relations: o.map((i) => ({ role: "contains", id: i, label: n.label(i) }))
  };
}
function la(t, e) {
  const n = Object.create(t);
  return n.state = (s) => e.get(s) ?? t.state(s), n;
}
class yv {
  constructor(e) {
    this.engine = e;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(e) {
    const n = gl(this.engine.model, e);
    return { open: e, openPath: n, openNodes: new Set(n) };
  }
  viewed(e, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, e)));
    if (nt(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let r = this.cache.get(o);
    return r || (r = bb(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, r)), r;
  }
  frame(e, n, s, o, r) {
    const i = this.engine.model, a = this.engine.machine, c = this.viewed(e, r.to), l = e < 0 ? or(i, la(a, /* @__PURE__ */ new Map([[-1, c]])), -1, 0, o, !1) : yl(i, la(a, /* @__PURE__ */ new Map([[e - 1, this.viewed(e - 1, r.to)], [e, c]])), e, n, s, o), h = o === "reduced" ? 1 : Me(r.p), u = r.from !== r.to && h < 1, d = u ? this.viewed(e, r.from) : c, f = u ? 1 - Me(2 * h) : 0, p = u ? Me(2 * h - 1) : 1;
    if (u) {
      for (const [b, g] of l.objects) {
        const w = d.drawn.has(b), x = c.drawn.has(b);
        w !== x && l.objects.set(b, { ...g, visible: x ? p * g.visible : f, entering: x ? "appear" : "disappear" });
      }
      for (const b of l.open.keys()) {
        const g = d.lasting.openNodes.has(b), w = c.lasting.openNodes.has(b);
        g !== w && l.open.set(b, w ? bt(Me(2 * h)) : 1 - bt(Me(2 * h - 1)));
      }
      l.forms = Br(i, d.lasting, c.lasting, f, p);
    }
    const m = (b) => {
      const g = nt(d.lasting) === b, w = nt(c.lasting) === b;
      return g === w ? w ? 1 : 0 : w ? p : f;
    };
    return l.packets = l.packets.flatMap((b) => {
      const g = m(b.level);
      return g > 0 ? [{ ...b, opacity: b.opacity * g }] : [];
    }), l.common = {
      ...l.common,
      callouts: l.common.callouts.flatMap((b) => {
        const g = d.drawn.has(b.at), w = c.drawn.has(b.at), x = g === w ? w ? 1 : 0 : w ? p : f;
        return x > 0 ? [{ ...b, opacity: b.opacity * x }] : [];
      })
    }, l.viewState = c, l;
  }
}
function wv(t) {
  const e = t.model, n = new yv(t), s = mv(e);
  return {
    state: (o) => t.state(o),
    order: (o) => s.flatMap((r) => r.filter((i) => o.has(i))),
    label: (o, r) => hr(e, o, r),
    facts: (o, r) => {
      const i = r.state;
      switch (e.get(o)?.type) {
        case "node":
          return gv(e, o, r, i);
        case "edge":
          return bv(e, o, r, i);
        case "group":
          return vv(e, o, r);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => e.get(o)?.hasInside === !0,
      holders: (o) => e.ancestors(o),
      open: (o) => nt(t.state(o).lasting),
      drawn: (o, r) => n.viewed(o, r).drawn,
      frame: (o, r, i, a, c) => n.frame(o, r, i, a, c)
    }
  };
}
function Il(t, e) {
  return e.frame?.viewState ?? t.state(Math.max(-1, Math.min(t.stepCount - 1, e.step)));
}
function xv(t, e, n) {
  return n <= 0 ? t : n >= 1 ? e : { x: Ae(t.x, e.x, n), y: Ae(t.y, e.y, n), width: Ae(t.width, e.width, n), height: Ae(t.height, e.height, n) };
}
function ha(t, e, n, s) {
  const o = e.label && e.labelAside ? n === "idle" ? e.label : e.labelAside : null;
  return { id: t, form: "line", points: wl(e.segments, pv), areas: [...o ? [o] : [], ...s] };
}
function kv(t, e, n) {
  const s = t.model, o = Il(t, n), r = o.lasting, i = nt(r), a = o.drawn, c = [];
  for (const [l, h] of s.levels) {
    const u = e.levels.get(l);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const m = e.rects.get(p);
      for (const b of e.parts.get(p) ?? (m ? [m] : [])) c.push({ id: p, form: "body", rect: b, radius: Lo.group });
    }
    const d = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const m = o.objects.get(p)?.status ?? "idle";
      if (i !== null && mn(s, p, r)) {
        const g = e.stubs.get(p)?.get(i);
        g && d.push(ha(p, g.route, m, [g.nameRect]));
        continue;
      }
      const b = u?.layout.edges.get(p);
      b && u && c.push(ha(p, Sl(b, u.x, u.y), m, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const m = e.rects.get(p);
      if (!m) continue;
      const b = e.frames.get(p);
      if (!b) {
        c.push({ id: p, form: "body", rect: m, radius: Lo.node });
        continue;
      }
      const g = Me(n.frame?.open.get(p) ?? (p === i ? 1 : 0));
      f.push({ id: p, form: "body", rect: xv(m, b.rect, g), radius: Ae(Lo.node, De.radius, g) });
    }
    c.push(...f, ...d);
  }
  return c;
}
function $v(t, e, n) {
  const s = nt(Il(t, n).lasting);
  if (s === null) return null;
  const o = e.frames.get(s);
  return !o || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
}
const Mt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Cl = 9, ua = 12, jl = 9, da = { probe: 6 }, Jt = { node: 6, label: 3, glyph: jl }, fa = { node: 10, edge: 6 };
function Mv(t, e, n) {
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
      const o = Xe, r = e / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), c = $(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Qe, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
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
      return { body: Ve(0, 0, e, n, Cl), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function Sv(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
class _v {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = Mv(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = E(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: st(o.x, o.y) }, n);
    const l = E(e, "g", {}, this.root);
    this.rings = new Wt(e, l), this.fill = E(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = E(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = E(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = E(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: E(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? E(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = E(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = Ml(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = E(e, "g", {}, this.root), this.labels = [0, 1].map(() => new Je(e, this.labelGroup, "rv-label", P.label, i.measure)), a && (this.prefix = new Je(e, this.root, "rv-frame-prefix", P.frameTitle, i.measure)), this.subGroup = E(e, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Je(e, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = kb(e), this.root.appendChild(this.open), C(this.open, "transform", st(this.paths.open.x, this.paths.open.y))), this.mark = new yt(e, this.root, Dt, (u, d) => ({ element: sn(u, d), dots: [] })), a && (this.openMark = new yt(e, this.root, Dt, (u, d) => ({ element: sn(u, d), dots: [] }))), this.status = new yt(e, this.root, an, (u, d) => d === "idle" ? null : $o(u, d)), this.badge = new Fn(e, this.root, i);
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
    return o === void 0 && (o = Ke(e, n ? this.box.subStyle : P.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = Ol(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ae(0, n.x, e), y: Ae(0, n.y, e), width: Ae(this.rect.width, n.width, e), height: Ae(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o) {
    const r = e.visible * xt(e);
    if (q(this.root, r), r <= 0) return;
    const i = this.local ? Me(n) : 0, a = this.box, c = rt(e.status, "off"), l = rt(e.status, "error"), h = rt(e.mark, "removed"), u = this.morphRect(i), d = Ve(u.x, u.y, u.width, u.height, Ae(Cl, De.radius, i));
    if (this.openFill) {
      C(this.openFill, "d", d);
      for (const J of this.outlines) J.open && C(J.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    q(this.fill, (1 - c) * (1 - f)), this.openFill && q(this.openFill, f), C(this.hatch, "d", i > 0.5 ? d : this.paths.body), q(this.hatch, l), this.detail && q(this.detail, 1 - i), je(e.mark).forEach(([J, ae], U) => {
      const K = this.outlines[U];
      if (K) {
        if (K.mark !== J) {
          K.mark = J;
          const Ee = `rv-outline${J ? ` rv-m-${J}` : ""}`;
          C(K.closed, "class", Ee), K.open && C(K.open, "class", Ee);
        }
        q(K.closed, ae * (K.open ? 1 - f : 1)), K.open && q(K.open, ae * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    je(e.label).forEach(([J, ae], U) => {
      const K = this.labels[U];
      K && (K.set(J, { x: 0, y: 0, anchor: p, width: a.textWidth, line: P.label.line }), K.opacity(ae), K.strike(h), K.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), b = a.textX + this.dx;
    let g = b, w = m, x = 1;
    const v = P.frameTitle.size / P.label.size, k = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * v, M = this.local, O = M ? M.y + De.title / 2 : 0, S = M ? M.x + De.padX + De.statusGap + De.textGap : 0, A = o ? `${o}${Qs}` : "", z = A ? this.env.measure.width(A, P.frameTitle) : 0;
    if (M && this.frame) {
      const J = Math.max(1, this.lines(e.label.to, !1)), ae = S + z + (a.centred ? k / 2 : 0), U = M.y + (this.frame.title - J * P.label.line * v) / 2;
      g = Ae(b, ae, i), w = Ae(m, U, i), x = Ae(1, v, i);
    }
    C(this.labelGroup, "transform", st(g, w, x)), this.kind && (C(this.kind, "transform", st(b - we.glyph - we.glyphGap, m + P.label.line / 2 - we.glyph / 2)), q(this.kind, 1 - i));
    const R = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * P.label.line + we.subGap);
    je(e.sublabel).forEach(([J, ae], U) => {
      const K = this.subs[U];
      K && (K.set(J, { x: b, y: R, anchor: p, width: a.textWidth, line: a.subStyle.line }), K.opacity(ae * (1 - i)));
    });
    const V = Me(2 * i - 1);
    if (this.prefix && M && (this.prefix.set(A || null, { x: u.x + (S - M.x), y: u.y + (De.title - P.frameTitle.line) / 2, anchor: "start", width: 1e5, line: P.frameTitle.line }), this.prefix.opacity(V)), this.rule && this.frame) {
      const J = u.y + this.frame.title;
      C(this.rule, "x1", u.x), C(this.rule, "x2", u.x + u.width), C(this.rule, "y1", J), C(this.rule, "y2", J), q(this.rule, V);
    }
    const G = this.paths;
    this.open && q(this.open, 1 - i);
    const F = M ? { x: M.x + De.padX + jl - 1, y: O } : G.status;
    this.status.draw(e.status, { x: Ae(G.status.x, F.x, i), y: Ae(G.status.y, F.y, i), scale: 1 }, s);
    const he = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * x, fe = a.centred ? g + he / 2 : g + he, ne = Me(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: G.mark.x, y: G.mark.y, scale: 1 }, 0), q(this.mark.group, Me(1 - 2 * i)), this.openMark.draw(e.mark, { x: fe + De.markGap, y: w + P.label.line * x / 2, scale: 1 }, 0), q(this.openMark.group, ne)) : (this.mark.draw(e.mark, { x: G.mark.x, y: G.mark.y, scale: 1 }, 0), q(this.mark.group, 1), this.openMark && q(this.openMark.group, 0));
    const re = M ? { x: M.x + M.width - De.badgeInset, y: O } : G.badge;
    this.badge.draw(e.badge, { x: Ae(G.badge.x, re.x, i), y: Ae(G.badge.y, re.y, i), scale: 1, align: i > 0.5 ? "end" : G.badgeAlign }), this.rings.draw(e.pulses, (J) => i > 0 ? { d: Ve(u.x - J, u.y - J, u.width + 2 * J, u.height + 2 * J, De.radius + J) } : Sv(G, J));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = wt(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Jt.glyph, y: this.rect.y + n.y - Jt.glyph, width: 2 * Jt.glyph, height: 2 * Jt.glyph });
    return e;
  }
}
class Ev {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = E(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Wt(e, E(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: ua };
      E(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: E(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Je(e, this.root, "rv-group-label", P.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: h, rings: a };
    }), this.mark = new yt(e, this.root, Dt, (i, a) => ({ element: sn(i, a), dots: [] })), this.badge = new Fn(e, this.root, r);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, Mt.padX * 2 + this.titleWidth + 2 * Mt.markGap), height: Mt.height }));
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
    const n = e.visible * xt(e);
    if (q(this.root, n), n <= 0) return;
    const s = rt(e.mark, "removed");
    for (const i of this.parts) {
      je(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, C(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), q(u.el, l));
      }), je(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: i.rect.x + Mt.padX, y: i.rect.y + Mt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * Mt.padX), line: P.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Ve(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, ua + c) }));
    }
    const o = this.rect, r = o.y + Mt.top + P.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + Mt.padX + this.titleWidth + Mt.markGap, y: r, scale: Mt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - Mt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class zv {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new Vr(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new Je(e, this.line.extra, "rv-stub-name", ts, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: ts.line });
  }
}
class Ov {
  constructor(e, n, s) {
    this.env = s, this.root = E(e, "g", { class: "rv-packet" }, n), this.halo = E(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = E(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = E(e, "path", { class: "rv-packet-cross" }, this.root), this.text = E(e, "text", { "text-anchor": "middle", y: cs(P.packet.size) }, this.root);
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
    this.tone = e, this.label = n, C(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? Ye.errorRoom : 0, o = Ye.height, r = qr(n, e, this.env.measure);
    this.width = r;
    const i = r / 2, a = Ye.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-o / 2}H${i - l}L${i} 0L${i - l} ${o / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : o / 2;
      c = Ve(-i, -(n === null ? a : o / 2), r, n === null ? 2 * a : o, l);
    }
    if (C(this.shape, "d", c), C(this.halo, "d", c), C(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      C(this.cross, "d", `M${$(l - 2.6)} -2.6L${$(l + 2.6)} 2.6M${$(l + 2.6)} -2.6L${$(l - 2.6)} 2.6`), q(this.cross, 1);
    } else q(this.cross, 0);
  }
}
class Tv {
  constructor(e, n, s) {
    this.owner = s, this.root = E(e, "g", { class: "rv-level" }, n), this.groups = E(e, "g", {}, this.root), this.edges = E(e, "g", {}, this.root), this.nodes = E(e, "g", {}, this.root), this.frames = E(e, "g", {}, this.root), this.stubs = E(e, "g", {}, this.root), this.packets = E(e, "g", {}, this.root);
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
class Av {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = aa(n.aspect), this.layout = Rl(e.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-flow" });
    const o = E(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${r})`);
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
    const o = this.env.document, r = new Tv(o, this.content, e);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new Ev(o, r.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !i) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Vr(o, r.edges, c, Sl(l, i.x, i.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, b] of f) p.set(m, new zv(o, r.stubs, b, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new _v(o, u ? r.frames : r.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return aa(e) === this.aspect;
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
    const o = nt(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Pe(a, fa.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && mn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return Pe(vt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), fa.edge);
  }
  bounds(e, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (e.kind === "all") {
      const i = nt(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: vt(o), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), r = nt(o.lasting);
    if (s.type === "edge") {
      if (r !== null && mn(this.model, e, o.lasting)) {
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
    const s = this.state(e), o = nt(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(Pe(l.rect, Jt.node));
      const u = l.badgeRect(h?.badge ?? null);
      u && r.push(Pe(u, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && mn(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && r.push(Pe(f, Jt.label)), r.push(Pe(d.stub.nameRect, Jt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const u = l.labelRect(h);
      u && r.push(Pe(u, Jt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = qr(c.label, c.tone, this.env.measure), h = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (h)
        for (const u of h.hops) {
          const d = Math.max(8, l / 2);
          for (let f = u.lo; f <= u.hi + 0.01; f += d) {
            const p = u.line.at(u.line.length > 0 ? f / u.line.length : 0).point;
            r.push({ x: p.x - l / 2, y: p.y - Ye.height / 2, width: l, height: Ye.height });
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
    const c = Ye.height;
    for (const h of s) {
      const u = h.edge === null ? void 0 : this.edges.get(h.edge);
      if (!u)
        return this.tracks.set(r, null), null;
      const d = h.forward ? u.geometry.samples : [...u.geometry.samples].reverse(), f = new Ur(d), p = f.length, m = (x, v) => {
        const k = f.at(x / Math.max(1, p)).point, M = f.at(v / Math.max(1, p)).point, O = Math.hypot(M.x - k.x, M.y - k.y) || 1;
        return { x: (M.x - k.x) / O, y: (M.y - k.y) / O };
      }, b = (x) => Math.abs(x.x) * (o / 2) + Math.abs(x.y) * (c / 2) + Ye.clear;
      let g = b(m(0, Math.min(p, da.probe))), w = p - b(m(p, Math.max(0, p - da.probe)));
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(Qs);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
      o !== null && C(r.root, "visibility", (e.open.get(o) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const o of e.packets) {
      const r = this.levels.get(o.level);
      if (!r) continue;
      let i = r.packetViews.get(o.key);
      i || (i = new Ov(this.env.document, r.packets, this.env), r.packetViews.set(o.key, i)), i.setup(o.tone, o.label);
      const a = this.trackFor(e.step, o.key, o.hops, i.width), c = a ? this.placePacket(a, o) : null;
      c && (C(i.root, "transform", st(c.point.x, c.point.y)), q(i.root, c.opacity), s.add(i));
    }
    for (const o of this.levels.values()) for (const r of o.packetViews.values()) s.has(r) || q(r.root, 0);
  }
  shapes(e) {
    return kv(this.engine, this.layout, e);
  }
  back(e) {
    return $v(this.engine, this.layout, e);
  }
  destroy() {
    this.element.remove();
  }
}
class Pv {
  constructor(e) {
    this.scene = e, this.model = new Hr(e), this.machine = new cn(this.model.index, e.steps, bl(this.model)), this.selection = wv(this);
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
  state(e) {
    return this.machine.state(e);
  }
  seeds(e) {
    return this.machine.seeds(e);
  }
  frame(e, n, s, o) {
    return e < 0 ? or(this.model, this.machine, -1, 0, o, !1) : yl(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return or(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Av(this, e);
  }
}
const xe = {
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
function Ll(t) {
  return Math.max(xe.titleMin, Math.min(xe.titleMax, t * xe.titleShare - xe.titleX));
}
function Rv(t, e, n) {
  return Ke(t, P.title, Ll(e), n).length * P.title.line;
}
function ls(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, Rv(o, e, n));
  return s > 0 ? Math.max(0, xe.titleY + s + xe.titleGap - ie.pad / 2) : 0;
}
const Un = /* @__PURE__ */ new Map(), Iv = 64;
function Cv(t) {
  const e = JSON.stringify(t), n = Un.get(e);
  if (n) return n;
  const s = jv(t);
  if (Un.size >= Iv) {
    const o = Un.keys().next().value;
    o !== void 0 && Un.delete(o);
  }
  return Un.set(e, s), s;
}
function pa(t, e, n) {
  const s = ie.minText / Tl;
  return {
    width: (t * s + 2 * ie.pad) / ie.width * et.width,
    height: (e * s + 2 * ie.pad + n) / ie.height * et.height
  };
}
function jv(t) {
  const e = new Hr(t), n = Rl(e, Js, lr), s = ls(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ie.width, Js), o = (d) => Math.max(d.width / et.width, d.height / et.height);
  let r = pa(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = pa(f.bounds.width, f.bounds.height, s);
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
function Lv(t) {
  return as({ ...t, id: t.id ?? Zg(t.from, t.to), style: t.style ?? "sync" });
}
function Nv(t) {
  return as({ ...t });
}
function Zv(t) {
  const { inside: e, ...n } = t, s = as({ ...n });
  return e && (s.inside = Nl(e)), s;
}
function Nl(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Zv),
    edges: (t.edges ?? []).map(Lv),
    groups: (t.groups ?? []).map(Nv)
  };
}
function Dv(t) {
  const { send: e, ...n } = t, s = as({ ...n });
  return e && (s.send = e.map((o) => as({ ...o, tone: o.tone ?? "request" }))), s;
}
function Fv(t) {
  const e = Nl(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(Dv)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const Zl = [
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
], Wv = ["sync", "async", "data"], Dl = ["right", "down"], Gv = ["request", "response", "event", "data", "error"], Fl = Le({
  id: it.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: ht,
  to: ht,
  label: zt.optional(),
  style: $t(Wv).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: xn().optional(),
  ...Et
}), Wl = Le({
  id: it,
  label: zt,
  hidden: xn().optional(),
  ...Et
}), Gl = Le({
  id: it,
  kind: $t(Zl),
  label: zt,
  sublabel: bo.optional(),
  group: it.optional().describe("Id of a group on the same level"),
  hidden: xn().optional(),
  get inside() {
    return Hv.optional();
  },
  ...Et
}), Hv = Le({
  direction: $t(Dl).optional(),
  get nodes() {
    return $e(Gl).min(1).max(X.nodesPerLevel.hard);
  },
  edges: $e(Fl).max(X.edgesPerLevel.hard).optional(),
  groups: $e(Wl).max(X.groupsPerLevel.hard).optional()
}), Bv = Le({
  path: $e(ht).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: He().min(1).max(X.packetLabel.hard).optional(),
  tone: $t(Gv).optional(),
  with: Nn("previous").optional().describe("Start together with the packet before it")
}), Uv = {
  direction: $t(Dl).optional(),
  nodes: $e(Gl).min(1).max(X.nodesPerLevel.hard),
  edges: $e(Fl).max(X.edgesPerLevel.hard).optional(),
  groups: $e(Wl).max(X.groupsPerLevel.hard).optional()
}, Vv = {
  send: $e(Bv).max(X.packetsPerStep.hard).optional(),
  open: He().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, qv = vo("flow", Uv, Vv), Xv = 3, Yv = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Xv * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${P.packet.size}px; font-weight: ${P.packet.weight}; }
`, Jv = wo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: qv,
  css: Yv,
  normalise: Fv,
  check: (t, e, n) => {
    gb(t, e, n);
  },
  size: (t) => Cv(t),
  engine: (t) => new Pv(t)
}), Kv = [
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
], Qv = [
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
], ey = 0.63;
function ma(t) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of t) {
    for (const r of o) e.set(r, s);
    n = Math.max(n, s);
  }
  return { widths: e, widest: n };
}
const ga = { regular: ma(Kv), bold: ma(Qv) }, ba = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * ey;
    const { widths: n, widest: s } = e.weight >= 600 ? ga.bold : ga.regular;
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
}, Hl = {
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
}, ur = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function ty(t) {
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
const Bl = {
  normal: { minWidth: ve.minWidth, maxText: ve.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, ny = 9;
function sy(t, e) {
  const n = ny + ve.badgeGap;
  switch (t) {
    case "cylinder":
      return e - 8 + 2 + n;
    case "pipe":
      return e - 4.4 + ve.pipeRx * 0.7 + n;
    case "person":
      return 2 * (e + Hl.badgeDx - 16);
    case "cloud":
      return e + ur.side - 8 + ur.side + 8 + n;
    case "page":
      return e + ve.fold - 8 + n;
    default:
      return e - 8 + n;
  }
}
function oy(t, e, n, s = Bl.normal, o = []) {
  const r = ty(t);
  let i = 0, a = 1;
  for (const x of e) {
    let v = Ke(x, P.label, s.maxText, n);
    for (let k = 1; v.length > ve.maxLines && k <= ve.widen; k++) v = Ke(x, P.label, s.maxText * (1 + k / ve.widen), n);
    a = Math.max(a, v.length), i = Math.max(i, Ft(v, P.label, n));
  }
  i = Math.ceil(i);
  const c = a * P.label.line, l = r !== "person", h = l ? ve.glyph + ve.glyphGap : 0;
  let u = ve.padX, d = ve.padX, f = ve.padY, p = ve.padY;
  r === "cylinder" ? (f = ve.capRy * 2 + 7, p = 9) : r === "pipe" ? (u = ve.pipeRx * 2 + 6, d = ve.pipeRx + 12) : r === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : r === "page" ? d = ve.padX + 4 : r === "person" && (f = 8 + ve.figure + 6, p = 6, u = 8, d = 8);
  const m = Math.max(0, ...o.map((x) => wt(x, n)));
  m > 0 && (r === "box" || r === "page") && (f = Math.max(f, ve.badgeClear)), m > 0 && r === "pipe" && (f = Math.max(f, ve.pipeBadgeClear));
  let b = u + h + i + d, g = f + c + p;
  r === "person" ? b = Math.max(b, ve.personWidth) : b = Math.max(b, s.minWidth), m > 0 && (b = Math.max(b, Math.ceil(sy(r, m)))), r !== "person" && (g = Math.max(g, ve.minHeight + (r === "cylinder" ? 8 : 0))), b = Math.ceil(b / 2) * 2, g = Math.ceil(g / 2) * 2;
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
function ry(t) {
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
      const o = Hl, r = e / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), c = $(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = ur, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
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
      return { body: Ve(0, 0, e, n, ve.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Cs = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Ze = {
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
}, iy = [60, 80, 110, 150, 200, 260], Ss = 10, ay = Math.min(P.label.size, P.edgeLabel.size), eo = ie.minText / ay, va = 1.25, dr = 16 / 9, cy = 0.95, ly = 0.99;
function ya(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / dr) / Math.log(va));
  return dr * va ** Math.max(-8, Math.min(8, e));
}
function Ul(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function hy(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function uy(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function dy(t, e, n, s) {
  let o = 0, r = 1;
  for (const c of Ul(t, e)) {
    const l = Ke(c, P.edgeLabel, n, s);
    r = Math.max(r, l.length), o = Math.max(o, Ft(l, P.edgeLabel, s));
  }
  const i = hy(t, e) ? Ze.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * P.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: uy(t, e) ? Ze.statusRoom : 0 };
}
function _s(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function wa(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function xa(t, e) {
  return Ze.loopWidth + Ze.loopLabelGap + t.statusRoom + t.width + e;
}
function fy(t, e) {
  return t ? Math.max(Ze.loopHeight, e.height) : e.statusRoom + e.height + Ze.labelGap;
}
const py = [
  { name: "narrow", gap: Cs.narrowGap, pad: Ze.narrowPad },
  { name: "compact", gap: Cs.compactGap, pad: Ze.pad },
  { name: "normal", gap: Cs.gap, pad: Ze.pad }
];
function ka(t, e) {
  const n = /* @__PURE__ */ new Set();
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function my(t, e, n, s, o) {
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
function gy(t, e, n, s, o) {
  const r = t.scene, i = Bl[s.name], a = s.pad, c = r.participants.map((z) => oy(z.kind, Ul(t, z.id), e, i, ka(t, z.id))), l = new Map(r.messages.map((z) => [z.id, dy(t, z.id, n, e)])), h = /* @__PURE__ */ new Map();
  r.participants.forEach((z, R) => {
    h.has(z.id) || h.set(z.id, R);
  });
  const u = c.length, d = r.participants.map((z) => ka(t, z.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (z, R) => ((c[R]?.width ?? 0) + (c[R + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[R] ? Cs.badgeClear : 0)), p = new Array(u).fill(0);
  for (const z of r.messages) {
    const R = h.get(z.from), V = l.get(z.id);
    if (R === void 0 || !V || z.from !== z.to) continue;
    const G = xa(V, a);
    R + 1 < u && (f[R] = Math.max(f[R] ?? 0, G)), p[R] = Math.max(p[R] ?? 0, G);
  }
  const m = my(t, l, h, f, a), b = [];
  for (let z = 0; z < u; z++) b.push(z === 0 ? (c[0]?.width ?? 0) / 2 : (b[z - 1] ?? 0) + (f[z - 1] ?? 0));
  const g = Math.max(0, ...c.map((z) => z.height)), w = /* @__PURE__ */ new Map();
  r.participants.forEach((z, R) => {
    const V = c[R];
    if (!V || w.has(z.id)) return;
    const G = b[R] ?? 0, F = { x: G - V.width / 2, y: g - V.height, width: V.width, height: V.height };
    w.set(z.id, { box: V, rect: F, x: G, lifeline: { top: g, bottom: g } });
  });
  let x = g + Ze.firstGap;
  const v = /* @__PURE__ */ new Map();
  let k = g;
  for (const z of r.messages) {
    const R = l.get(z.id), V = h.get(z.from), G = h.get(z.to);
    if (!R || V === void 0 || G === void 0 || v.has(z.id)) continue;
    const F = b[V] ?? 0, he = b[G] ?? 0, fe = fy(V === G, R);
    if (V === G) {
      const ne = x + (fe - Ze.loopHeight) / 2, re = ne + Ze.loopHeight, J = F + Ze.loopWidth, ae = Ze.corner, U = [
        _s({ x: F, y: ne }, { x: J - ae, y: ne }),
        wa({ x: J - ae, y: ne }, { x: J, y: ne }, { x: J, y: ne + ae }),
        _s({ x: J, y: ne + ae }, { x: J, y: re - ae }),
        wa({ x: J, y: re - ae }, { x: J, y: re }, { x: J - ae, y: re }),
        _s({ x: J - ae, y: re }, { x: F, y: re })
      ], K = { x: J + Ze.loopLabelGap, y: ne + Ze.loopHeight / 2 - R.height / 2, width: R.width, height: R.height };
      v.set(z.id, {
        id: z.id,
        self: !0,
        from: F,
        to: F,
        gap: V + 1 < u ? V : null,
        y: ne,
        route: {
          segments: U,
          mid: { x: J, y: (ne + re) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + R.statusRoom },
          end: { x: F, y: re },
          endDirection: { x: -1, y: 0 },
          start: { x: F, y: ne }
        },
        label: R,
        band: { x: F, y: Math.min(ne, K.y), width: xa(R, a), height: Math.max(re, K.y + K.height) - Math.min(ne, K.y) }
      }), k = Math.max(re, K.y + K.height);
    } else {
      const ne = x + fe, re = m.get(z.id) ?? Math.min(V, G), J = { x: ((b[re] ?? F) + (b[re + 1] ?? he)) / 2, y: ne }, ae = { x: J.x - R.width / 2, y: ne - Ze.labelGap - R.height, width: R.width, height: R.height };
      v.set(z.id, {
        id: z.id,
        self: !1,
        from: F,
        to: he,
        gap: re,
        y: ne,
        route: {
          segments: [_s({ x: F, y: ne }, { x: he, y: ne })],
          mid: J,
          axis: "horizontal",
          label: ae,
          labelAside: { ...ae, y: ae.y - R.statusRoom },
          end: { x: he, y: ne },
          endDirection: { x: Math.sign(he - F), y: 0 },
          start: { x: F, y: ne }
        },
        label: R,
        band: { x: Math.min(F, he), y: x, width: Math.abs(he - F), height: fe }
      }), k = ne;
    }
    x += fe + Ze.rowGap;
  }
  const M = v.size > 0 ? k + Ze.lastGap : g + Ze.emptyLifeline;
  for (const z of w.values()) z.lifeline = { top: z.rect.y + z.rect.height, bottom: M };
  let O = 1 / 0, S = -1 / 0;
  for (const z of w.values())
    O = Math.min(O, z.rect.x), S = Math.max(S, z.rect.x + z.rect.width);
  p.forEach((z, R) => {
    z > 0 && (S = Math.max(S, (b[R] ?? 0) + z));
  }), Number.isFinite(O) || (O = 0, S = 0);
  const A = { x: O - Ss, y: -Ss, width: S - O + 2 * Ss, height: M + Ss };
  return { width: A.width, height: A.height, layout: { aspect: o, wrap: n, style: s.name, heads: w, messages: v, top: A } };
}
function by(t, e, n) {
  const s = n >= ie.width / ie.height, o = s ? ie.width : ie.height * n, r = s ? ie.width / n : ie.height;
  return Math.min(ie.maxScale, (o - 2 * ie.pad) / Math.max(1, t), (r - 2 * ie.pad) / Math.max(1, e));
}
function Vl(t, e, n) {
  const s = py.flatMap((c) => iy.map((l) => gy(t, e, l, c, n))), o = s.map((c) => by(c.width, c.height, n)), r = Math.max(...o), i = r >= eo ? Math.max(eo, r * cy) : r * ly;
  let a = s[0];
  return s.forEach((c, l) => {
    (o[l] ?? 0) >= i && (a = c);
  }), a.layout;
}
const vy = [
  { name: "participant", line: !1, hideable: !0, patch: { status: an, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Dr, badge: !1, label: !0, sublabel: !1 } }
];
class Yr {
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
  index = new ko(vy);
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
const Vn = /* @__PURE__ */ new Map(), yy = 64;
function wy(t, e, n) {
  return {
    width: (t * eo + 2 * ie.pad) / ie.width * et.width,
    height: (e * eo + 2 * ie.pad + n) / ie.height * et.height
  };
}
function xy(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${be(e)})` : "";
}
function ky(t) {
  const e = new Yr(t), n = Vl(e, ba, dr), s = ls(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ie.width, ba), o = wy(n.top.width, n.top.height, s), r = xy(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function $y(t) {
  const e = JSON.stringify(t), n = Vn.get(e);
  if (n) return n;
  const s = ky(t);
  if (Vn.size >= yy) {
    const o = Vn.keys().next().value;
    o !== void 0 && Vn.delete(o);
  }
  return Vn.set(e, s), s;
}
const My = Zl, Sy = ["sync", "async", "reply"], fr = ["start", "end"], to = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, _y = Le({
  id: it,
  kind: $t(My),
  label: zt,
  hidden: xn().optional(),
  ...Et
}), Ey = Le({
  id: it,
  from: ht.describe("Id of the participant that sends the message"),
  to: ht.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: zt,
  style: $t(Sy).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...Et
}), zy = {
  participants: $e(_y).min(1).max(to.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: $e(Ey).max(to.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, Oy = {
  at: He().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, Ty = vo("sequence", zy, Oy);
function $a(t, e) {
  return { at: e, reached: t.reach(e) };
}
function Ay(t, e, n) {
  return t.messages.filter((s) => {
    const o = t.rowOf(s);
    return o >= e.reached && o < n.reached;
  });
}
function Py(t, e) {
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
  const c = `move the cursor to it with "at": ${T(e)}`, l = [...new Set(n.ends)].filter((h) => t.get(h)?.hidden === !0);
  return l.length > 0 ? `${c} and show ${be(l)} with "show"` : c;
}
function ql(t) {
  return {
    initial: () => $a(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : $a(t, n.at),
    moment: () => null,
    gate: (e, n) => !t.isMessage(e) || t.rowOf(e) < n.reached,
    gateReason: (e, n) => {
      if (!(!t.isMessage(e) || t.rowOf(e) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(n.lasting.at)})`;
    },
    gateHint: (e) => Py(t, e),
    nameable: (e, n) => {
      if (!(n !== "show" && n !== "hide" || !t.isMessage(e)))
        return {
          message: `${T(e)} is a message, which ${T(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${T(e)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (e, n) => {
      const { prev: s, cur: o } = e;
      return Ay(t, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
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
const Ma = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function Ry(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, e.error(["messages", i, "hidden"], Ma.message, Ma.hint);
    const { hidden: a, ...c } = r;
    return c;
  });
  return s ? { ...t, messages: o } : t;
}
function Iy(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${Qt(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Xt(n, ["participants"], e.participants.length, to.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Xt(n, ["messages"], e.messages.length, to.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), e.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = e.participants.map((o) => o.id);
  e.participants.forEach((o, r) => gt(n, ["participants", r], o)), e.messages.forEach((o, r) => {
    const i = ["messages", r];
    gt(n, i, o), fr.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${T(c)} is ${vn(l.type)}, not a participant.`, `"from" and "to" name participants: ${be(s)}.`) : n.error([...i, a], `No participant with id ${T(c)}.`, ot(c, s) ?? `Participants: ${be(s)}.`);
    }
  });
}
class Cy {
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
    if (fr.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${be(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = ot(n, [...fr, ...o]);
      s.error(e, `No message with id ${T(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${T(n)} is ${vn(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(n)}: ${be(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function jy(t, e) {
  const n = e.sink, s = new Yr(t);
  Iy(s, t, n), Fe(n, ["title"], t.title, X.sceneTitle, "The title"), Fe(n, ["summary"], t.summary, X.summary, "The summary"), xo(n, t.steps.length, e.inDeck);
  const o = new cn(s.index, t.steps, ql(s)), r = new Cy(s, o.refs(n));
  return t.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function Ly(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function Ny(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, o, r, (l, h) => h ? tt(o.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const l of t.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, bt(tt(h, i))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Ly(e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: c,
    busyPhase: Gr(i, r)
  };
}
function Sa(t, e, n, s, o) {
  const r = t.settled(e, n, s, o);
  return { common: r.common, step: e, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Zy = 9, zn = { head: 6, label: 3, glyph: Zy }, _a = { head: 10, message: 6 }, Pt = { side: 22, above: 34, below: 26 };
function Dy(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
function Fy(t, e) {
  const n = { x: t.x - e.x * (ke.length + ke.back), y: t.y - e.y * (ke.length + ke.back) }, s = { x: t.x - e.x * (ke.length + 1), y: t.y - e.y * (ke.length + 1) }, o = { x: -e.y, y: e.x }, r = { x: n.x + o.x * ke.half, y: n.y + o.y * ke.half }, i = { x: n.x - o.x * ke.half, y: n.y - o.y * ke.half };
  return `M${$(r.x)} ${$(r.y)}L${$(t.x)} ${$(t.y)}L${$(i.x)} ${$(i.y)}M${$(s.x)} ${$(s.y)}L${$(t.x)} ${$(t.y)}`;
}
class Wy {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: c, rect: l } = r;
    this.paths = ry(c), this.lifeline = E(e, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = E(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: st(l.x, l.y) }, n), this.rings = new Wt(e, E(e, "g", {}, this.root)), this.fill = E(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = E(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && E(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: E(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = Ml(e, c.kind), this.root.appendChild(this.kind));
    const h = E(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Je(e, h, "rv-label", P.label, i.measure)), this.mark = new yt(e, this.root, Dt, (u, d) => ({ element: sn(u, d), dots: [] })), this.status = new yt(e, this.root, an, (u, d) => d === "idle" ? null : $o(u, d)), this.badge = new Fn(e, this.root, i);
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
    return n === void 0 && (n = Ke(e, P.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * xt(e);
    if (q(this.root, s), q(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = rt(e.status, "off"), i = rt(e.status, "error"), a = rt(e.mark, "removed");
    q(this.fill, 1 - r), q(this.hatch, i), je(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, C(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), q(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * P.label.line, l = o.textTop + (o.textBottom - o.textTop - c) / 2, h = o.centred ? "middle" : "start";
    je(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: P.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && C(this.kind, "transform", st(o.textX - ve.glyph - ve.glyphGap, l + P.label.line / 2 - ve.glyph / 2));
    const u = this.paths;
    this.status.draw(e.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(e.pulses, (d) => Dy(u, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = wt(e, this.env.measure), s = this.paths.badge;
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
class Gy {
  constructor(e, n, s, o, r, i) {
    if (this.placed = s, this.line = new Vr(e, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = Fy(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) C(l, "d", c);
    }
    const a = E(e, "clipPath", { id: i }, n.defs);
    this.clip = E(e, "rect", {}, a), this.clipRef = `url(#${i})`;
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
        C(this.clip, "x", o.x - Pt.side), C(this.clip, "width", o.width + 2 * Pt.side), C(this.clip, "y", o.y - Pt.side), C(this.clip, "height", Math.max(0, Pt.side + e * (o.height + Pt.side)));
      } else {
        const o = s.to >= s.from, r = s.from + e * (s.to - s.from), i = o ? s.from - Pt.side : r, a = o ? r : s.from + Pt.side;
        C(this.clip, "x", i), C(this.clip, "width", Math.max(0, a - i)), C(this.clip, "y", s.band.y - Pt.above), C(this.clip, "height", s.band.height + Pt.above + Pt.below);
      }
    }
    n !== this.clipped && (this.clipped = n, C(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(e, n) {
    this.setClip(n), this.line.draw(e, 0);
  }
}
class Hy {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = ya(n.aspect), this.layout = Vl(e.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-sequence" });
    const o = E(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    const i = E(s, "g", { class: "rv-lifelines" }, this.content), a = E(s, "g", { class: "rv-messages" }, this.content), c = E(s, "g", { class: "rv-participants" }, this.content);
    for (const l of this.model.participants) {
      const h = this.layout.heads.get(l);
      h && this.heads.set(l, new Wy(s, c, i, l, h, n, `url(#${r})`));
    }
    this.model.messages.forEach((l, h) => {
      const u = this.layout.messages.get(l), d = this.model.get(l);
      !u || !d || this.messages.set(l, new Gy(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return ya(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e) {
    const n = this.messages.get(e);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return Pe(vt([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), _a.message);
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(e);
        return s ? Pe(s.rect, _a.head) : void 0;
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
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: vt(s), scale: 1 };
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
      o.push(Pe(c.rect, zn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Pe(l, 2)), o.push(...c.cornerRects()), r.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(Pe(l, zn.label)), r.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class By {
  constructor(e) {
    this.scene = e, this.model = new Yr(e), this.machine = new cn(this.model.index, e.steps, ql(this.model));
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
    return e < 0 ? Sa(this.machine, -1, 0, o, !1) : Ny(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Sa(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Hy(this, e);
  }
}
function No(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Uy(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => No({ ...n })),
    messages: t.messages.map((n) => No({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => No({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Vy = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Ea = wo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: Ty,
  css: Vy,
  normalise: Uy,
  check: (t, e, n) => {
    jy(e, n);
  },
  size: (t) => $y(t),
  engine: (t) => new By(t)
}), qy = {
  ...Ea,
  validate(t, e) {
    const n = e.sink.errors.length, s = Ry(t, e.sink), o = Ea.validate(s, e);
    return e.sink.errors.length > n ? void 0 : o;
  }
}, Ue = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, ut = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, me = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, le = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, pr = { turn: 20, radius: 8 }, za = { keep: 0.8, tie: 1.02 }, Xy = Math.min(P.label.size, P.groupLabel.size, P.packet.size), mr = ie.minText / Xy, gr = 16 / 9, Oa = 1.25;
function Ta(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / gr) / Math.log(Oa));
  return gr * Oa ** Math.max(-8, Math.min(8, e));
}
function Yy(t, e, n, s = 0) {
  const o = ie.height - 2 * ie.pad - s, r = ie.height * n - 2 * ie.pad;
  return Math.min(ie.maxScale, r / Math.max(1, t), o / Math.max(1, e));
}
function Jy(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(kl) ? P.sublabelMono : P.sublabel;
}
function Xl(t, e, n) {
  return t * P.label.line + (e > 0 ? Ue.subGap + e * n.line : 0);
}
function Ky(t, e, n) {
  const s = Jy(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const h = Ke(l, P.label, Ue.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Ft(h, P.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const h = Ke(l, s, Ue.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Ft(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ue.minWidth, 2 * Ue.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ue.minHeight, 2 * Ue.padY + Xl(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function Qy(t, e) {
  if (t === void 0) return { width: me.dotWidth, height: me.dotHeight, lines: [] };
  const n = Ke(t, P.packet, me.maxText, e);
  return { width: Math.ceil(Ft(n, P.packet, e)) + 2 * me.padX, height: n.length * P.packet.line + 2 * me.padY, lines: n };
}
function ew(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Ue.minHeight;
  for (const l of t.stages) {
    const h = Ky(t, l, e);
    n.set(l, h), s = Math.max(s, h.height);
  }
  for (const l of n.values()) l.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const l of t.lanes) {
    let h = 0, u = 1;
    for (const d of t.variants(l, "label")) {
      const f = Ke(d, P.groupLabel, le.maxText, e);
      u = Math.max(u, f.length), h = Math.max(h, Ft(f, P.groupLabel, e));
    }
    o.set(l, { width: Math.ceil(h), lines: u, height: Math.max(le.title, u * P.groupLabel.line + 2 * le.titleTop), marked: t.marked(l) }), r.set(l, Math.max(0, ...t.variants(l, "badge").map((d) => wt(d, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let l = 1; l < i.length; l++) {
    const h = i[l - 1] ?? -1, u = i[l] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const c = /* @__PURE__ */ new Map();
  for (const l of t.stages) c.set(l, Math.max(0, ...t.variants(l, "badge").map((h) => wt(h, e))));
  return { model: t, measure: e, boxes: n, stageHeight: s, token: Qy(t.scene.item, e), titles: o, badges: r, stageBadges: c, hasEnd: i.includes(t.count), traversed: a };
}
function Yl(t, e) {
  const n = t.boxes.get(e)?.width ?? 0, s = t.stageBadges.get(e) ?? 0;
  return Math.max(n, s > 0 ? s - An.overhang + Ue.glyph + Ue.badgeClear : 0);
}
function Jl(t) {
  return Math.max(t.token.width - ut.gap + 2 * me.spill, Ue.minWidth);
}
function Kl(t, e) {
  return t.y + t.height + me.gap + e.height / 2;
}
function br(t) {
  return t.stageHeight + me.gap + t.token.height + me.below;
}
function no(t) {
  return Math.max(0, ...t.badges.values());
}
function so(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, le.labelPad + n.width + (n.marked ? le.markRoom : 0));
  return e;
}
function Ql(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function eh(t, e) {
  return t.stages.map((n, s) => {
    const o = Math.floor(s / e), r = s % e, i = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: i > 0 ? r : e - 1 - r, dir: i };
  });
}
function tw(t, e) {
  const n = Math.ceil(t.count / e), s = eh(t, e), o = [], r = [], i = Ql(t);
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
      r.push({ lane: f, rows: b.length > 0 || f === null ? [m] : [], gap: f === null ? ut.rowGap : p === 0 && c > 0 ? le.blockGap : le.gap });
    }), a = h;
  }
  return o.sort((c, l) => t.position(c.id) - t.position(l.id)), { cells: o, parts: r };
}
function nw(t, e, n) {
  const s = eh(t, e), o = /* @__PURE__ */ new Map(), r = s.map((l, h) => {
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
function sw(t, e) {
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
  for (const a of Ql(t)) s.push({ lane: a, rows: [], gap: le.gap });
  return { cells: n, parts: s };
}
function ow(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? sw(s, e) : n === "whole" ? nw(s, e, t.hasEnd) : tw(s, e), c = new Array(e).fill(Jl(t));
  for (const U of i) c[U.column] = Math.max(c[U.column] ?? 0, Yl(t, U.id));
  const l = o.width + me.slot, h = -12;
  if (r && e >= 2) {
    const U = h + so(t) + le.clear - (l + ut.gap / 2);
    U > (c[0] ?? 0) && (c[0] = Math.ceil(U));
  }
  const u = [];
  let d = l;
  for (let U = 0; U < e; U++)
    u.push(d), d += (c[U] ?? 0) + ut.gap;
  const f = d - ut.gap, p = i[i.length - 1], m = (U) => (u[U] ?? 0) + (c[U] ?? 0);
  let b = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (b = f + me.slot + o.width);
  let g = b + le.padX;
  if (r) {
    const U = e >= 2 ? (u[e - 1] ?? 0) - ut.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    g = Math.max(g, U + le.clear + le.badgeEnd + no(t)), g = Math.max(g, h + so(t) + le.clear + le.badgeEnd + no(t));
  }
  const w = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((U, K) => {
    if (K > 0 && (v += U.gap), U.lane === null) {
      for (const _ of U.rows)
        w.set(_, v + ut.top), v += ut.top + br(t);
      return;
    }
    const Ee = t.titles.get(U.lane)?.height ?? le.title;
    let ee = v + Ee;
    for (const _ of U.rows)
      w.set(_, ee + le.top), ee += le.top + br(t);
    U.rows.length === 0 && (ee += le.top + t.stageHeight / 2);
    const ce = ee + le.bottom;
    x.set(U.lane, [...x.get(U.lane) ?? [], { rect: { x: h, y: v, width: g - h, height: ce - v }, title: Ee }]), v = ce;
  });
  const k = /* @__PURE__ */ new Map();
  for (const U of i) k.set(U.id, { x: u[U.column] ?? 0, y: w.get(U.row) ?? 0, width: c[U.column] ?? 0, height: t.stageHeight });
  const M = (U) => k.get(U) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (U) => {
    const K = M(U);
    return { x: K.x + K.width / 2, y: Kl(K, o) };
  }, S = i[0], A = [{ x: (u[0] ?? 0) - me.slot - o.width / 2, y: S ? O(S.id).y : 0 }];
  for (const U of s.stages) A.push(O(U));
  if (p) {
    const U = M(p.id);
    A.push({ x: p.dir > 0 ? U.x + U.width + me.slot + o.width / 2 : U.x - me.slot - o.width / 2, y: O(p.id).y });
  }
  const z = [], R = [], V = r ? h : u[0] ?? 0, G = r ? g : f, F = [...k.values()], he = (U, K, Ee) => {
    const ee = { x: U - o.width / 2 - me.halo, y: Math.min(K, Ee) - o.height / 2 - me.halo, width: o.width + 2 * me.halo, height: Math.abs(Ee - K) + o.height + 2 * me.halo };
    return !F.some((ce) => ee.x < ce.x + ce.width && ce.x < ee.x + ee.width && ee.y < ce.y + ce.height && ce.y < ee.y + ee.height);
  }, fe = m(e - 1) + me.swing + o.width / 2, ne = (u[0] ?? 0) - me.swing - o.width / 2, re = (U, K) => {
    const ee = K.y > U.y ? [[U, { x: U.x, y: K.y }, K], [U, { x: K.x, y: U.y }, K]] : [[U, { x: K.x, y: U.y }, K], [U, { x: U.x, y: K.y }, K]];
    for (const _ of ee) {
      const B = _[1];
      if (he(B.x, U.y, K.y)) return _;
    }
    const ce = Math.abs(fe - (U.x + K.x) / 2) < Math.abs(ne - (U.x + K.x) / 2) ? fe : ne;
    return [U, { x: ce, y: U.y }, { x: ce, y: K.y }, K];
  };
  let J = 0;
  z.push([A[0], A[1]]);
  for (let U = 1; U < i.length; U++) {
    const K = i[U - 1], Ee = i[U];
    if (!K || !Ee) continue;
    const ee = O(K.id), ce = O(Ee.id), _ = M(K.id), B = M(Ee.id), te = _.y + _.height / 2, Q = B.y + B.height / 2;
    if (K.column !== Ee.column) {
      z.push(ee.y === ce.y ? [ee, ce] : re(ee, ce));
      const Z = K.dir > 0 ? _.x + _.width : _.x, W = K.dir > 0 ? B.x : B.x + B.width, oe = (Z + W) / 2;
      R.push({ from: K.id, to: Ee.id, points: te === Q ? [{ x: Z, y: te }, { x: W, y: Q }] : [{ x: Z, y: te }, { x: oe, y: te }, { x: oe, y: Q }, { x: W, y: Q }] });
      continue;
    }
    J++;
    const y = K.dir, I = y > 0 ? m(K.column) + me.swing + o.width / 2 : (u[K.column] ?? 0) - me.swing - o.width / 2;
    z.push([ee, { x: I, y: ee.y }, { x: I, y: ce.y }, ce]);
    const D = y > 0 ? _.x + _.width : _.x, N = y > 0 ? B.x + B.width : B.x, H = y > 0 ? G + pr.turn : V - pr.turn;
    R.push({ from: K.id, to: Ee.id, points: [{ x: D, y: te }, { x: H, y: te }, { x: H, y: Q }, { x: N, y: Q }] });
  }
  p && z.push([O(p.id), A[A.length - 1]]);
  const ae = new Set(i.map((U) => U.row)).size;
  return { stages: k, lanes: x, connectors: R, places: A, legs: z, columns: e, rows: ae, turns: J, mode: n };
}
function rw(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + me.slot;
  let r = Math.max(Jl(t), ...e.stages.map((O) => Yl(t, O)));
  const i = -12;
  if (s) {
    const O = 2 * (i + so(t) + le.clear - o);
    O > r && (r = Math.ceil(O / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let h = l + le.padX;
  s && (h = Math.max(h, c + le.clear + le.badgeEnd + no(t)), h = Math.max(h, i + so(t) + le.clear + le.badgeEnd + no(t)), t.hasEnd && (h = Math.max(h, l + me.slot + n.width + le.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, S) => (u.set(O, { x: a, y: S, width: r, height: t.stageHeight }), S + br(t));
  if (s) {
    const O = [];
    for (const S of e.stages) {
      const A = e.laneOf(S) ?? "", z = O[O.length - 1];
      z && z.lane === A ? z.ids.push(S) : O.push({ lane: A, ids: [S] });
    }
    for (const S of e.lanes) e.stagesOf(S).length === 0 && O.push({ lane: S, ids: [] });
    for (const S of O) {
      const A = t.titles.get(S.lane)?.height ?? le.title;
      let z = f + A;
      for (const V of S.ids) z = p(V, z + le.top);
      S.ids.length === 0 && (z += le.top + t.stageHeight / 2);
      const R = z + le.bottom;
      d.set(S.lane, [...d.get(S.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: R - f }, title: A }]), f = R + le.gap;
    }
  } else
    for (const O of e.stages) f = p(O, f + ut.top) + ut.columnGap;
  const m = (O) => {
    const S = u.get(O) ?? { y: 0, height: 0 };
    return { x: c, y: Kl(S, n) };
  }, b = e.stages, g = m(b[0] ?? ""), w = m(b[b.length - 1] ?? ""), x = [{ x: a - me.slot - n.width / 2, y: g.y }, ...b.map(m), { x: l + me.slot + n.width / 2, y: w.y }], v = [[x[0], g]], k = [], M = a - me.swing - n.width / 2;
  for (let O = 1; O < b.length; O++) {
    const S = b[O - 1] ?? "", A = b[O] ?? "", z = m(S), R = m(A);
    v.push([z, { x: M, y: z.y }, { x: M, y: R.y }, R]);
    const V = u.get(S) ?? { y: 0, height: 0 }, G = u.get(A) ?? { y: 0 };
    k.push({ from: S, to: A, points: [{ x: c, y: V.y + V.height }, { x: c, y: G.y }] });
  }
  return v.push([w, x[x.length - 1]]), { stages: u, lanes: d, connectors: k, places: x, legs: v, columns: 1, rows: b.length, turns: 0, mode: "column" };
}
function Aa(t, e) {
  return { x: t.x - e.width / 2 - me.halo, y: t.y - e.height / 2 - me.halo, width: e.width + 2 * me.halo, height: e.height + 2 * me.halo };
}
function iw(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Ue.overhang, y: p.y - Ue.overhang, width: p.width + 2 * Ue.overhang, height: p.height + 2 * Ue.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(Aa(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const b of p) o.push(Aa(b, s));
  });
  const i = vt(o), a = ut.margin - i.x, c = ut.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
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
    bounds: { x: 0, y: 0, width: i.width + 2 * ut.margin, height: i.height + 2 * ut.margin }
  };
}
function aw(t, e, n) {
  return e <= 1 || n === "column" ? rw(t) : ow(t, e, n);
}
function cw(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function Pa(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function lw(t) {
  const e = (r) => r.reduce((i, a) => a.zoom > i.zoom ? a : i), n = t.filter((r) => r.zoom >= mr);
  if (n.length > 0) {
    const r = Math.min(...n.map((c) => c.split)), i = n.filter((c) => c.split === r), a = e(i).zoom * za.keep;
    return [...i.filter((c) => c.zoom >= a)].sort(Pa)[0];
  }
  const s = e(t);
  return [...t.filter((r) => r.zoom >= s.zoom / za.tie)].sort((r, i) => r.split - i.split || Pa(r, i))[0] ?? s;
}
function hw(t, e, n) {
  const s = ew(t, e), o = ls(t.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ie.height * n, e), r = [], i = (a, c) => {
    const l = iw(s, aw(s, a, c), n);
    r.push({ layout: l, zoom: Yy(l.bounds.width, l.bounds.height, n, o), split: l.split, turns: l.turns, columns: l.columns });
  };
  for (const a of cw(t.count))
    a <= 1 || (i(a, "blocks"), t.hasLanes && (i(a, "runs"), i(a, "whole")));
  return i(1, "column"), r;
}
function th(t, e, n) {
  return lw(hw(t, e, n)).layout;
}
function uw(t, e) {
  const n = t.places.length - 2, s = Math.max(-1, Math.min(n, e)), o = Math.floor(s);
  return s - o < 1e-9 ? js(t, o) : new Ur(t.legs[o + 1] ?? []).at(s - o).point;
}
function js(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const dw = [
  { name: "stage", line: !1, hideable: !1, patch: { status: an, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Nt = "start", Zn = "end";
class Jr {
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
  index = new ko(dw);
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
    return e === Nt || e === Zn || this.positions.has(e);
  }
  position(e) {
    return e === Nt ? -1 : e === Zn ? this.stages.length : this.positions.get(e) ?? -1;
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
const nh = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function fw(t) {
  const e = 1 + (t - 1) * nh.regularShare;
  return {
    width(n, s) {
      const o = Js.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? t : e);
    }
  };
}
const pw = nh.bold.map(fw), qn = /* @__PURE__ */ new Map(), mw = 64, Zo = { label: 16, sublabel: 18 };
function gw(t, e, n) {
  return {
    width: (t * mr + 2 * ie.pad) / ie.width * et.width,
    height: (e * mr + 2 * ie.pad + n) / ie.height * et.height
  };
}
function Ra(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${be(e)})` : "";
}
function bw(t) {
  const e = new Jr(t), n = t.steps.flatMap((i) => i.title !== void 0 ? [i.title] : []), s = (i) => Math.max(i.width / et.width, i.height / et.height);
  let o = { width: 0, height: 0 };
  for (const i of pw) {
    const a = th(e, i, gr), c = gw(a.bounds.width, a.bounds.height, ls(n, ie.width, i));
    s(c) > s(o) && (o = c);
  }
  const r = 'Steps whose "camera" names only a few stages still show those readable.';
  return e.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Zo.label)} characters so that each stage stays one column wide${Ra(e)}. ${r}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Zo.label)} characters and sublabels to about ${String(Zo.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${r}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Ra(e)} and the item, or merge routine stages into one. ${r}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${r}`
  };
}
function vw(t) {
  const e = JSON.stringify(t), n = qn.get(e);
  if (n) return n;
  const s = bw(t);
  if (qn.size >= mw) {
    const o = qn.keys().next().value;
    o !== void 0 && qn.delete(o);
  }
  return qn.set(e, s), s;
}
const Pn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, oo = "token";
function yw(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function sh(t) {
  return {
    initial: () => ({ at: Nt, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = yw(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${T(e)} is ${vn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${T(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, r = o !== Nt && o !== Zn && t.isStage(o) ? [o] : [];
      return [{ id: oo, kind: "token", targets: r, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: _e.main, arrives: r }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? oo : void 0
  };
}
function ww(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${T(i.id)} is already used at ${Qt(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Xt(n, ["stages"], e.stages.length, Pn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && Xt(n, ["lanes"], s.length, Pn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Fe(n, ["item"], e.item, Pn.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => gt(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (gt(n, c, i), (i.id === Nt || i.id === Zn) && n.error([...c, "id"], `A stage may not have the id ${T(i.id)}: "at": ${T(i.id)} names the place ${i.id === Nt ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${T(`${i.id}-${i.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((l) => l !== i.id && l.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${be(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${T(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${T(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...c, "lane"], `${T(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${be(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${T(i.lane)}.`, ot(i.lane, o) ?? `Lanes: ${be(o)}.`);
    }
  });
}
function xw(t, e, n) {
  const s = [Nt, Zn, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${be(t.stages.filter((h) => h !== Nt && h !== Zn))}.`;
    if (i === "") {
      n.error(a, '"at" is empty.', l);
      return;
    }
    if (c?.type === "lane") {
      n.error(a, `${T(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${be(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${T(i)}.`, ot(i, s) ?? l);
  });
}
function kw(t, e, n) {
  const s = n.sink, o = new Jr(e);
  ww(o, e, s), Fe(s, ["title"], e.title, X.sceneTitle, "The title"), Fe(s, ["summary"], e.summary, X.summary, "The summary"), xo(s, e.steps.length, n.inDeck), xw(o, e, s);
  const i = new cn(o.index, e.steps, sh(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function Ls(t) {
  return { from: t, to: t, travel: !1, fraction: 1, position: t, out: 0, in: 1 };
}
function $w(t, e, n, s, o) {
  const r = n.byId.get(oo);
  if (!r || t === e) return Ls(e);
  const i = tt(r, s);
  if (o === "reduced") return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - i, in: i };
  if (e < t) return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - Me(2 * i), in: Me(2 * i - 1) };
  if (i >= 1) return Ls(e);
  if (i <= 0) return Ls(t);
  const a = bt(i);
  return { from: t, to: e, travel: !0, fraction: a, position: t + (e - t) * a, out: 0, in: 1 };
}
function Mw(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function Sw(t, e, n) {
  return t === e ? Me(n - e) : t > e ? Me(n - (t - 1)) : null;
}
function _w(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = e.objectFrames(n, i, o, r, () => 1), h = a.lasting.position, u = c.lasting.position, d = o.byId.get(oo);
  if (d && r === "full" && u > h) {
    const f = h + (u - h) * bt(tt(d, i));
    t.stages.forEach((p, m) => {
      const b = l.get(p);
      if (!b || b.status.from === b.status.to || m > u || a.set.get(p)?.status !== c.set.get(p)?.status) return;
      const g = Sw(m, h, f);
      g !== null && l.set(p, { ...b, status: { ...b.status, p: g } });
    });
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Mw(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: l,
    token: $w(h, u, o, i, r),
    busyPhase: Gr(i, r)
  };
}
function Ia(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: Ls(r.lasting.position), busyPhase: 0 };
}
const Ew = 9, It = { stage: 6, glyph: Ew, label: 3 }, Ca = { stage: 10, lane: 4 }, ro = 9;
class zw {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = Ve(0, 0, o.width, o.height, Ue.radius), this.root = E(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: st(o.x, o.y) }, n), this.rings = new Wt(e, E(e, "g", {}, this.root)), this.fill = E(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = E(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: E(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = E(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Je(e, c, "rv-label", P.label, i.measure));
    const l = E(e, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Je(e, l, h, r.subStyle, i.measure)), this.mark = new yt(e, this.root, Dt, (u, d) => ({ element: sn(u, d), dots: [] })), this.status = new yt(e, this.root, an, (u, d) => d === "idle" ? null : $o(u, d)), this.badge = new Fn(e, this.root, i);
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
    return o === void 0 && (o = Ke(e, n ? this.box.subStyle : P.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * xt(e);
    if (q(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = rt(e.status, "off"), a = rt(e.mark, "removed");
    q(this.fill, 1 - i), q(this.hatch, rt(e.status, "error")), je(e.mark).forEach(([f, p], m) => {
      const b = this.outlines[m];
      b && (b.mark !== f && (b.mark = f, C(b.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), q(b.el, p));
    });
    const c = Xl(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, h = o / 2, u = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null;
    je(e.label).forEach(([f, p], m) => {
      const b = this.labels[m];
      b && (b.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: P.label.line }), b.opacity(p), b.strike(a), b.fill(u));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * P.label.line + Ue.subGap;
    je(e.sublabel).forEach(([f, p], m) => {
      const b = this.subs[m];
      b && (b.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), b.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: Ve(-f, -f, o + 2 * f, r + 2 * f, Ue.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = wt(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - ro - 1, width: n, height: 2 * ro + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - It.glyph, y: e.y - It.glyph, width: 2 * It.glyph, height: 2 * It.glyph },
      { x: e.x - It.glyph, y: e.y + e.height - It.glyph, width: 2 * It.glyph, height: 2 * It.glyph }
    ];
  }
}
class Ow {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = E(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Wt(e, E(e, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: le.radius };
      E(e, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: E(e, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new Je(e, this.root, "rv-group-label", P.groupLabel, i.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new yt(e, this.root, Dt, (a, c) => ({ element: sn(a, c), dots: [] })), this.badge = new Fn(e, this.root, i);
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
    const n = e.visible * xt(e);
    if (q(this.root, n), n <= 0) return;
    const s = rt(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      je(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, C(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), q(u.el, l));
      }), je(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: a.x + le.labelPad, y: a.y + le.titleTop, anchor: "start", width: le.maxText, line: P.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: Ve(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, le.radius + c) }));
    }
    const o = this.first.rect, r = o.y + le.titleTop + P.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + le.labelPad + this.titleWidth + le.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - le.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = wt(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + le.titleTop + P.groupLabel.line / 2;
    return { x: o.x + o.width - le.badgeEnd - s, y: r - ro - 1, width: s, height: 2 * ro + 2 };
  }
}
function Tw(t, e) {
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
class Aw {
  constructor(e, n, s) {
    this.connector = s, this.root = E(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, h = { x: r.x - c * ke.back, y: r.y - l * ke.back }, u = { x: h.x - c * ke.length, y: h.y - l * ke.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    E(e, "path", { class: "rv-edge-line", d: Tw(d, pr.radius) }, this.root);
    const f = -l * ke.half, p = c * ke.half;
    E(e, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(u.x + f)} ${$(u.y + p)}L${$(u.x - f)} ${$(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? xt(e) : 1, o = n ? xt(n) : 1;
    q(this.root, Math.min(s, o));
  }
}
class ja {
  root;
  constructor(e, n, s) {
    this.root = E(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = Ve(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    E(e, "path", { class: "rv-token-halo", d: i }, this.root), E(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = E(e, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -r / 2 + me.padY + c * P.packet.line + P.packet.line / 2 + cs(P.packet.size) }, this.root);
      l.textContent = a;
    }), q(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      q(this.root, 0);
      return;
    }
    C(this.root, "transform", st(e.x, e.y)), q(this.root, n);
  }
}
class Pw {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Ta(n.aspect), this.layout = th(e.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-pipeline" });
    const o = E(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    const i = E(s, "g", {}, this.content), a = E(s, "g", {}, this.content), c = E(s, "g", {}, this.content), l = E(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new Ow(s, i, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new Aw(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new zw(s, c, h, u, d, n, `url(#${r})`));
    }
    this.tokens = [new ja(s, l, this.layout.token), new ja(s, l, this.layout.token)];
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
    return Ta(e) === this.aspect;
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
      return o && o.length > 0 ? Pe(vt(o.map((r) => r.rect)), Ca.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? Pe(vt([s, this.tokenRect(n.position)]), Ca.stage) : void 0;
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of e.ids) {
      const r = this.rectOf(o);
      r && s.push(r);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: vt(s), scale: 1 };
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
      o.push(Pe(c.rect, It.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Pe(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Pe(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Pe(this.tokenRect(s.lasting.position), It.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(uw(this.layout, e.position), 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? js(this.layout, e.from) : null, e.out), s.place(js(this.layout, e.to), e.in);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class Rw {
  constructor(e) {
    this.scene = e, this.model = new Jr(e), this.machine = new cn(this.model.index, e.steps, sh(this.model));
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
    return e < 0 ? Ia(this.machine, -1, 0, o, !1) : _w(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ia(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Pw(this, e);
  }
}
function Do(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Iw(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => Do({ ...n })),
    steps: t.steps.map((n) => Do({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => Do({ ...n }))), e;
}
const Cw = Le({
  id: it,
  label: zt,
  ...Et
}), jw = Le({
  id: it,
  label: zt,
  sublabel: bo.optional(),
  lane: it.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...Et
}), Lw = {
  item: He().min(1).max(Pn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: $e(Cw).max(Pn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: $e(jw).min(1).max(Pn.stages.hard).describe("The stages, in the order the item passes them")
}, Nw = {
  at: He().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, Zw = vo("pipeline", Lw, Nw), Dw = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(me.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(P.packet.size)}px; font-weight: ${String(P.packet.weight)}; }
`, Fw = wo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: Zw,
  css: Dw,
  normalise: Iw,
  check: kw,
  size: (t) => vw(t),
  engine: (t) => new Rw(t)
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
}, qt = 13, vr = 16 / 9, La = [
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
function Ww(t) {
  let e = 0, n = La.length - 1;
  for (; e <= n; ) {
    const s = e + n >> 1, o = La[s];
    if (t < o[0]) n = s - 1;
    else if (t > o[1]) e = s + 1;
    else return !0;
  }
  return !1;
}
const Gw = /^[\p{Lu}\p{Nd}]$/u;
function oh(t, e) {
  let n = 0;
  for (const s of t)
    Ww(s.codePointAt(0) ?? 0) ? n += de.wide : e === "mono" ? n += de.mono : e === "semibold" ? n += Gw.test(s) ? de.semiboldTall : de.semibold : n += de.ui;
  return n;
}
function hs(t) {
  return t === null ? "null" : typeof t == "number" ? hl(t) : typeof t == "boolean" ? t ? "true" : "false" : t;
}
function Ns(t) {
  return oh(hs(t), "mono");
}
function Kt(t, e, n) {
  const s = [];
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.[n];
    typeof r == "string" && s.push(r);
  }
  return s;
}
function Es(t, e) {
  return Math.max(0, ...t.map((n) => oh(n, e)));
}
function Hw(t) {
  return t <= 1 ? [[[0]]] : t === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function rh(t, e, n) {
  let s = 0, o = 0;
  return e.forEach((r, i) => {
    let a = 0, c = 0;
    r.forEach((l, h) => {
      const u = t[l];
      a += u.width + (h > 0 ? n : 0), c = Math.max(c, u.height);
    }), s = Math.max(s, a), o += c + (i > 0 ? n : 0);
  }), { width: s, height: o };
}
function Bw(t, e, n) {
  const s = Math.sqrt(ie.width * ie.height * e), o = s / e;
  return Math.min((s - 2 * ie.pad) / Math.max(1e-6, t.width), (o - 2 * ie.pad - n * de.titleLinePx) / Math.max(1e-6, t.height), qt * ie.maxScale);
}
function ih(t, e, n) {
  let s = null;
  for (const o of Hw(t.length)) {
    const r = Bw(rh(t, o, de.gap), e, n);
    (!s || r > s.px * (1 + de.tie)) && (s = { lines: o, px: r });
  }
  return s?.lines ?? [[0]];
}
function ah(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const c of t.tables.values()) {
    const l = /* @__PURE__ */ new Map(), h = (b, g) => l.set(b, Math.max(l.get(b) ?? 0, g));
    for (const b of e) {
      for (const [g, w] of b.tables.get(c.id)?.values ?? []) {
        const x = t.get(g)?.column;
        x != null && h(x, Ns(w));
      }
      for (const g of b.changes) {
        if (g.kind !== "update" || g.table !== c.id || !g.previous) continue;
        const w = t.get(g.target)?.column;
        w != null && h(w, Ns(g.previous.value) + Ns(g.value) + de.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const b of c.columns) {
      const g = [...b.sublabel !== null ? [b.sublabel] : [], ...Kt(t, b.global, "sublabel")];
      g.length > 0 && (u = !0);
      const w = Es([b.label, ...Kt(t, b.global, "label")], "semibold");
      d.set(b.id, de.pad + Math.max(w + de.glyph, Es(g, "mono"), l.get(b.id) ?? 0));
    }
    const f = Kt(t, c.id, "badge"), p = Es([c.def.label, ...Kt(t, c.id, "label")], "semibold") + de.glyph + (f.length > 0 ? Es(f, "ui") + de.pad : 0), m = de.bar + [...d.values()].reduce((b, g) => b + g, 0);
    n.set(c.id, {
      id: c.id,
      width: de.tablePad + Math.max(p, m),
      height: de.title + de.header + (u ? de.sub : 0) + de.row * c.rows.length + de.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = t.scene.steps.flatMap((c) => c.title !== void 0 ? [c.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((c) => [...c].length)) <= de.titleChars ? de.titleShort : de.titleLong, r = [...n.values()], i = ih(r, vr, o), a = rh(r, i, de.gap);
  return { tables: n, lines: i, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + de.pictureX, pictureHeight: a.height + de.pictureY + o };
}
const Uw = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function yr(t, e) {
  return `${t}.${e}`;
}
function Zs(t, e) {
  return `${t}#${e}`;
}
function On(t, e, n) {
  return `${t}#${e}.${n}`;
}
class Kr {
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
  index = new ko(Uw);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(e, n, s) {
    const o = { id: n.id, global: yr(e.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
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
const Vw = ["insert", "update", "delete", "addColumn", "removeColumn"];
function qw(t, e) {
  return t === e || typeof t == "number" && typeof e == "number" && Number.isNaN(t) && Number.isNaN(e);
}
function ch(t) {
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
const Xw = { error: () => {
}, warn: () => {
} };
function Na(t, e) {
  const n = t.lastIndexOf(e);
  return n > 0 ? t.slice(n + 1) : null;
}
class Yw {
  constructor(e, n, s, o, r = Xw) {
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
    const s = ["apply", n], o = Vw.filter((c) => e[c] !== void 0);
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
    o ? this.report.error(n, `${T(e)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${be(r)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${T(e)}.`, ot(e, r) ?? `Tables of this scene: ${be(r)}.`);
  }
  rowsList(e, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${T(e.id)} here: ${be(s)}.` : `${T(e.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(e, n, s, o, r) {
    if (!e.rowById.has(s)) {
      const i = Na(s, "#");
      return i !== null && e.rowById.has(i) ? (this.report.error(o, `${T(s)} is not a row id of ${T(e.id)}.`, `Write the row's own id, ${T(i)}: "${r}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(s)} in ${T(e.id)}.`, ot(s, n.rows) ?? this.rowsList(e, n)), null);
    }
    if (!n.rows.includes(s)) {
      const i = e.rowById.get(s)?.insertedAt ?? 1 / 0;
      return i === this.step ? this.report.error(o, `The row ${T(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(s)} does not exist yet: steps[${String(i)}] inserts it.`, `Change it from steps[${String(i + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(e, n, s, o, r) {
    if (!e.columnById.has(s)) {
      const a = Na(s, ".");
      return a !== null && e.columnById.has(a) && s.startsWith(`${e.id}.`) ? (this.report.error(o, `${T(s)} is not a column id of ${T(e.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(s)} in ${T(e.id)}.`, ot(s, n.columns) ?? `Columns of ${T(e.id)} here: ${be(n.columns)}.`), null);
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
      const h = r.deleted.get(o.id), u = Jw(o.id, e.rows.map((d) => d.id));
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
      c === this.step ? this.report.error([...r, "update"], `The row ${T(i)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...r, "update"], `The row ${T(i)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...r, "update"], `The row ${T(i)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...r, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${T(e.id)} here: ${be(o.columns)}.`);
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
        if (o.values.has(f) && qw(m, p)) {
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
    const a = Zs(e.id, i), c = o.deleted.get(i);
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
    const a = yr(e.id, o.id);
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
    const i = yr(e.id, r);
    o.removed.set(r, this.step), this.mark(i, "removed"), this.push({ kind: "removeColumn", table: e.id, target: i, entry: s });
  }
}
function Jw(t, e) {
  const n = /^(.*?)(\d+)$/.exec(t), s = n ? n[1] : `${t}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; e.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function Qr(t, e, n, s, o, r) {
  return !n || n.length === 0 ? { tables: e.tables, exists: e.exists, changes: [] } : new Yw(t, e, s, o, r).run(n);
}
const ge = {
  title: P.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(ge.title.size, ge.column.size, ge.value.size);
const Rt = qt, Y = {
  title: de.title * Rt,
  header: de.header * Rt,
  sub: de.sub * Rt,
  row: de.row * Rt,
  bottom: de.bottom * Rt,
  gutter: (de.pad + de.bar) * Rt,
  right: de.pad * Rt,
  padX: de.pad / 2 * Rt,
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
  gapX: de.gap * Rt,
  gapY: de.gap * Rt
}, Za = 1.25;
function Da(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / vr) / Math.log(Za));
  return vr * Za ** Math.max(-8, Math.min(8, e));
}
function wr(t) {
  return t === null ? ge.nullValue : ge.value;
}
function io(t, e) {
  const n = hs(t);
  return n === "" ? 0 : e.width(n, wr(t));
}
function ns(t, e) {
  return Math.max(io(t, e), Ns(t) * qt);
}
function Kw(t) {
  const e = [ch(t)];
  return t.scene.steps.forEach((n, s) => e.push(Qr(t, e[e.length - 1], n.apply, s, null))), e;
}
function lh(t, e) {
  return t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function Qw(t, e, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || lh(t, n.global) ? !0 : e.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function e0(t, e, n, s) {
  const o = [];
  for (const r of t.tables.values()) {
    const i = s.tables.get(r.id);
    if (!i) continue;
    const a = /* @__PURE__ */ new Map(), c = (A, z) => a.set(A, Math.max(a.get(A) ?? 0, z));
    for (const A of e) {
      for (const [z, R] of A.tables.get(r.id)?.values ?? []) {
        const V = t.get(z)?.column;
        V != null && c(V, ns(R, n) + 2 * Y.minPad);
      }
      for (const z of A.changes) {
        if (z.kind !== "update" || z.table !== r.id || !z.previous) continue;
        const R = t.get(z.target)?.column;
        if (R == null) continue;
        const V = ns(z.previous.value, n), G = ns(z.value, n);
        c(R, V + (V > 0 && G > 0 ? Y.oldGap : 0) + G + 2 * Y.minPad);
      }
    }
    const l = [], h = /* @__PURE__ */ new Map();
    let u = Y.gutter;
    for (const A of r.columns) {
      const z = Qw(t, e, A);
      for (const F of [A.label, ...Kt(t, A.global, "label")]) c(A.id, Y.padX + n.width(F, ge.column) + (z ? Y.markGap + Y.markSize : 0) + Y.labelEnd);
      for (const F of [...A.sublabel !== null ? [A.sublabel] : [], ...Kt(t, A.global, "sublabel")]) c(A.id, n.width(F, ge.sub) + 2 * Y.minPad);
      const R = (i.columns.get(A.id) ?? 0) * qt, V = Math.max(Y.barMin, a.get(A.id) ?? 0);
      V > R + 0.01 && h.set(A.id, V - R);
      const G = Math.max(R, V);
      l.push({ id: A.id, global: A.global, x: u, width: G, align: A.align }), u += G;
    }
    const d = [r.def.label, ...Kt(t, r.id, "label")], f = Kt(t, r.id, "badge"), p = Math.max(0, ...d.map((A) => n.width(A, ge.title))), m = r.def.change !== void 0 || lh(t, r.id), b = Math.max(0, ...f.map((A) => wt(A, n))), g = Y.titlePadX + p + (m ? Y.markGap + Y.markSize : 0) + (b > 0 ? Y.badgeGap + b : 0) + Y.titleRight, w = (de.tablePad + i.title) * qt, x = Math.max(i.width * qt, u + Y.right, g), v = Y.title + (Y.header - ge.column.line) / 2, k = v + ge.column.line, M = Y.title + Y.header + (i.sub ? Y.sub : 0), O = r.rows.map((A, z) => ({ id: A.id, global: A.global, y: M + z * Y.row })), S = M + O.length * Y.row + Y.bottom;
    o.push({
      id: r.id,
      width: x,
      height: S,
      box: { id: r.id, width: x, height: S, titleNeed: g, sub: i.sub, marked: m, labelY: v, subY: k, rowsTop: M, columns: l, rows: O, estimate: { width: i.width * qt, height: i.height * qt }, over: { columns: h, title: Math.max(0, g - w) } }
    });
  }
  return o;
}
function t0(t, e) {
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
class n0 {
  constructor(e, n, s) {
    this.model = e, this.estimate = ah(e, n), this.sized = e0(e, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(e) {
    const n = ih([...this.estimate.tables.values()], e, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(e) {
    const { lines: n, key: s } = this.choose(e), o = t0(this.sized, n), r = /* @__PURE__ */ new Map();
    return this.sized.forEach((i, a) => {
      const c = o.rects[a];
      r.set(i.id, { ...i.box, x: c.x, y: c.y });
    }), { tables: r, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const Xn = /* @__PURE__ */ new Map(), s0 = 64;
function o0(t) {
  const e = JSON.stringify(t), n = Xn.get(e);
  if (n) return n;
  const s = a0(t);
  if (Xn.size >= s0) {
    const o = Xn.keys().next().value;
    o !== void 0 && Xn.delete(o);
  }
  return Xn.set(e, s), s;
}
function r0(t) {
  const e = /* @__PURE__ */ new Set(), n = (s) => e.add(hs(s));
  for (const s of t.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of t.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...e].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function i0(t) {
  const e = new Kr(t);
  return ah(e, Kw(e));
}
function a0(t) {
  const e = i0(t), n = r0(t), s = t.tables.length > 1;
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
}, c0 = ["left", "right"], hh = go([He().meta({ maxLength: X.valueText.hard }), Zr(), xn(), Um()]), ei = qs(He().min(1), hh).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), uh = $t(c0).optional().describe("left (default) or right, for numbers"), dh = bo.optional().describe("Type or constraint as the code declares it, drawn under the header"), l0 = Le({
  id: it,
  label: zt.describe("The real column name"),
  sublabel: dh,
  align: uh,
  ...Et
}), h0 = Le({
  id: it,
  cells: ei,
  ...Et
}), u0 = Le({
  id: it,
  label: zt.describe("The real table name"),
  hidden: xn().optional(),
  columns: $e(l0).max(yn.columns.hard).meta({ minItems: 1 }),
  rows: $e(h0).max(yn.rows.hard),
  ...Et
}), fh = rs().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), ph = {
  note: Et.note,
  ref: $e(al).max(X.refEntries.hard).optional(),
  data: cl.optional()
}, d0 = Le({
  id: it,
  cells: ei,
  ...ph,
  change: fh
}), f0 = Le({
  id: it,
  label: zt.describe("The real column name"),
  sublabel: dh,
  align: uh,
  ...ph,
  change: fh
}), p0 = Le({
  table: ht.describe("Id of the table this entry changes"),
  insert: d0.optional().describe("A new row, appended after the last row and marked as added"),
  update: He().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: ei.optional().describe('With "update": the new values by column id'),
  delete: He().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: f0.optional().describe("A new column, appended after the last column and marked as added"),
  fill: hh.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: He().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), m0 = {
  tables: $e(u0).min(1).max(yn.tables.hard)
}, g0 = {
  apply: $e(p0).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, b0 = vo("table", m0, g0);
function Fa(t, e, n) {
  const s = t.get(e)?.type;
  return s === void 0 || s === "table" || n.exists.has(e);
}
function mh(t, e) {
  const n = t.get(e), s = t.createdAt(e);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = t.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function v0(t, e) {
  let n;
  for (const s of e.changes) s.target === t && (n = `${s.kind}:${t}`);
  return n;
}
function Wa(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const o = (r, i) => n.changes.some((a) => a.kind === r && a.target === i) ? `${r}:${i ?? ""}` : void 0;
  if (s.type === "row") return o("insert", e);
  if (s.type === "column") return o("addColumn", e);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function gh(t) {
  return {
    initial: () => ch(t),
    lasting: (e, n, s, o) => Qr(t, e, n.apply, o, s),
    moment: (e, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (e, n) => Fa(t, e, n),
    gateReason: (e, n) => Fa(t, e, n.lasting) ? void 0 : mh(t, e),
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
    carries: (e, n, s) => n === "mark" ? v0(e, s.cur.lasting) : void 0
  };
}
function ti(t, e, n, s) {
  const o = hs(n), r = typeof n == "string" ? "" : " as text";
  o.length > X.valueText.hard ? t.error(e, `The value ${s} is ${String(o.length)} characters long${r}; the limit is ${String(X.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > X.valueText.recommended && t.warn(e, `The value ${s} is ${String(o.length)} characters long${r}; up to ${String(X.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function Ga(t, e, n) {
  for (const [s, o] of Object.entries(n)) ti(t, [...e, s], o, `in ${T(s)}`);
}
function Ha(t, e, n, s, o, r) {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, r);
}
function y0(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The table id ${T(s.id)} is already used at ${Qt(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of t.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${T(s.id)} is already used in this table at ${Qt(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of t.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${T(s.id)} is already used in this table at ${Qt(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  e.tables.length > yn.tables.recommended && n.warn(["tables"], `${String(e.tables.length)} tables in one scene; up to ${String(yn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), e.tables.forEach((s, o) => {
    const r = ["tables", o];
    gt(n, r, s), s.columns.forEach((l, h) => gt(n, [...r, "columns", h], l));
    const i = t.tables.get(s.id), a = i?.index === o ? i : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, h) => {
      const u = [...r, "rows", h];
      gt(n, u, l);
      for (const [d, f] of Object.entries(l.cells)) {
        const p = [...u, "cells", d];
        if (ti(n, p, f, `in ${T(d)}`), c.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${T(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${T(d)} in ${T(s.id)}.`, ot(d, c) ?? `Columns of ${T(s.id)}: ${be(c)}.`);
      }
    }), a && w0(n, r, a);
  });
}
function w0(t, e, n) {
  const s = n.rows.some((r) => r.insertedAt >= 0), o = n.columns.some((r) => r.addedAt >= 0);
  Ha(t, [...e, "rows"], n.rows.length, yn.rows, `rows in ${T(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), Ha(t, [...e, "columns"], n.columns.length, yn.columns, `columns in ${T(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function x0(t, e) {
  return {
    error: (n, s, o) => t.error([...e, ...n], s, o),
    warn: (n, s, o) => t.warn([...e, ...n], s, o)
  };
}
function k0(t, e, n, s, o, r) {
  const i = ["steps", n];
  Qr(t, s.lasting, e.apply, n, null, x0(r, i)), (e.apply ?? []).forEach((a, c) => {
    const l = [...i, "apply", c];
    a.insert && (gt(r, [...l, "insert"], a.insert), Ga(r, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && gt(r, [...l, "addColumn"], a.addColumn), a.cells && Ga(r, [...l, "cells"], a.cells), a.fill !== void 0 && ti(r, [...l, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(e[a] ?? {})) {
      const l = t.get(c);
      if (!l || l.type === "table" || o.lasting.exists.has(c)) continue;
      const h = t.createdAt(c);
      r.error([...i, a, c], `${T(c)} does not exist at this step: ${mh(t, c)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(e.mark ?? {})) {
    const l = t.get(a);
    if (!l || c === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && h?.deleted.has(l.row) && r.error([...i, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && h?.removed.has(l.column) && r.error([...i, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function $0(t, e) {
  t.tables.forEach((n, s) => {
    n.columns.length === 0 && e.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), t.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, r) => {
      o.insert?.change !== void 0 && e.error(["steps", s, "apply", r, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && e.error(["steps", s, "apply", r, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function M0(t, e, n) {
  const s = n.sink;
  $0(t, s);
  const o = new Kr(e);
  if (y0(o, e, s), Fe(s, ["title"], e.title, X.sceneTitle, "The title"), Fe(s, ["summary"], e.summary, X.summary, "The summary"), xo(s, e.steps.length, n.inDeck), s.errors.length > 0) return;
  const r = new cn(o.index, e.steps, gh(o)), i = r.refs(s);
  e.steps.forEach((a, c) => {
    i.checkCommon(c, a), k0(o, a, c, r.state(c - 1), r.state(c), s);
  });
}
function ao(t, e) {
  const n = t.lasting.tables.get(e.table)?.values;
  return n?.has(e.id) ? n.get(e.id) : void 0;
}
function co(t, e) {
  const n = t.lasting.tables.get(e.table);
  return e.row !== null && n?.deleted.has(e.row) === !0 || e.column !== null && n?.removed.has(e.column) === !0;
}
function xr(t, e) {
  if (co(t, e)) return "removed";
  const n = t.objects.get(e.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = e.containers;
  return t.objects.get(s ?? "")?.mark ?? t.objects.get(o ?? "")?.mark ?? null;
}
function Ds(t) {
  return t === "removed" ? 1 : 0;
}
function S0(t, e, n, s, o, r) {
  if (!e) return 0;
  if (t) return 1;
  const i = tt(n === void 0 ? void 0 : s.byId.get(n), o);
  return r === "reduced" ? i > 0 ? 1 : 0 : bt(i);
}
function _0(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = (m) => tt(m === void 0 ? void 0 : o.byId.get(m), i), h = e.objectFrames(n, i, o, r, (m) => l(Wa(t, m, c.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = gn(i, r);
  for (const m of t.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const V = a.lasting.exists.has(m.id), G = c.lasting.exists.has(m.id);
      (m.type === "row" ? u : d).set(m.id, S0(V, G, Wa(t, m.id, c.lasting), o, i, r));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const b = ao(c, m), g = c.moment.updates.get(m.id), w = [];
    let x = 1;
    if (g) {
      const V = l(`update:${m.id}`);
      if (g.previous) {
        const G = Me(2 * V), F = Me(2 * V - 1);
        x = F, r === "reduced" ? (G < 1 && w.push({ value: g.previous.value, beside: b, place: 0, opacity: 1 - G, struck: 0, leaving: !1 }), F > 0 && w.push({ value: g.previous.value, beside: b, place: 1, opacity: F, struck: 1, leaving: !1 })) : w.push({ value: g.previous.value, beside: b, place: bt(G), opacity: 1, struck: G, leaving: !1 });
      } else
        x = V;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && w.unshift({ value: v.previous.value, beside: ao(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const k = h.get(m.id), M = co(a, m), O = co(c, m), S = xr(a, m), A = xr(c, m);
    let z = 1;
    if (M !== O) {
      const [V, G] = m.containers;
      z = l(c.lasting.changes.some((F) => F.kind === "delete" && F.target === V) ? `delete:${V ?? ""}` : `removeColumn:${G ?? ""}`);
    } else if (S !== A) {
      const V = h.get(m.id)?.mark, G = h.get(m.containers[0] ?? "")?.mark, F = h.get(m.containers[1] ?? "")?.mark;
      z = V && V.from !== V.to ? V.p : G && G.from !== G.to ? G.p : F && F.from !== F.to ? F.p : 1;
    }
    const R = Ae(M ? 1 : 0, O ? 1 : 0, M !== O ? z : 1);
    f.set(m.id, {
      id: m.id,
      value: b,
      valueIn: x,
      olds: w,
      struck: S === A ? Ds(A) : Ae(Ds(S), Ds(A), z),
      own: k?.mark ?? ft(null, null, 1),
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
function Ba(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = r ? gn(s, o) : 0, l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of t.index.objects.values()) {
    const f = i.lasting.exists.has(d.id);
    if (d.type === "row" ? l.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = i.moment.updates.get(d.id), m = i.objects.get(d.id)?.mark ?? null, b = co(i, d);
    u.set(d.id, {
      id: d.id,
      value: ao(i, d),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, beside: ao(i, d), place: 1, opacity: c, struck: 1, leaving: !0 }] : [],
      struck: Ds(xr(i, d)),
      own: ft(m, m, 1),
      ownShare: b ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: l, columns: h, cells: u };
}
const Vt = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, E0 = 6, Fo = 4, zs = 8;
function Mo(t, e) {
  return new yt(t, e, Dt, (n, s) => ({ element: sn(n, s), dots: [] }));
}
function lo(t) {
  return t > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(t * 100)}%, var(--rv-text))` : null;
}
function So(t, e) {
  return e ? `${t} rv-m-${e}` : t;
}
class Ua {
  constructor(e, n, s) {
    this.env = s, this.root = E(e, "g", {}, n), this.text = E(e, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = E(e, "line", { class: "rv-strike" }, this.root);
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
    (!Object.is(e, this.value) || this.shown === "") && (this.value = e, this.shown = hs(e), this.text.textContent = this.shown, C(this.text, "class", e === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, wr(e))), C(this.text, "x", n), C(this.text, "y", s + cs(wr(e).size)), C(this.text, "text-anchor", o), C(this.text, "style", e === null || lo(i) === null ? null : `fill: ${lo(i) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    C(this.strike, "x1", a - 1), C(this.strike, "x2", a + this.width + 1), C(this.strike, "y1", s + 0.5), C(this.strike, "y2", s + 0.5), q(this.strike, this.width > 0 ? i : 0), q(this.root, r);
  }
}
class z0 {
  constructor(e, n, s, o, r, i, a) {
    this.doc = e, this.id = o, this.rect = r, this.align = i, this.env = a, this.root = E(e, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = E(e, "g", {}, s), this.rings = new Wt(e, this.ringRoot);
    const c = Pe(r, -2), l = Ve(c.x, c.y, c.width, c.height, Vt.radius);
    this.outlines = [0, 1].map(() => ({ el: E(e, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = E(e, "g", {}, this.root), this.value = new Ua(e, this.root, a), this.glyph = Mo(e, this.root);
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
    const s = e && n ? e.visible * xt(e) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !e || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", r = this.rect.y + this.rect.height / 2, i = this.alignedX();
    this.value.draw(n.value, i, r, o, n.valueIn, n.struck);
    const a = (d) => d === void 0 ? 0 : ns(d, this.env.measure), c = (d, f) => o === "end" ? [d - f, d] : [d, d + f], l = n.olds.map((d) => ({ piece: d, at: Ae(i, this.sideX(a(d.beside)), d.place), width: io(d.value, this.env.measure) })), h = [
      { extent: c(i, n.value === void 0 ? 0 : io(n.value, this.env.measure)), opacity: n.valueIn },
      ...l.filter((d) => !d.piece.leaving).map((d) => ({ extent: c(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < l.length; ) this.olds.push(new Ua(this.doc, this.oldLayer, this.env));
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
          m *= Math.max(0, 1 - Vt.giveWay * g.opacity * (1 - Math.min(1, w / Y.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, r, o, m, Math.max(p.piece.struck, n.struck));
    }), je(n.own).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, C(m.el, "class", So("rv-table-cellmark", d))), q(m.el, d === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Vt.inset, y: this.rect.y + this.rect.height - Vt.inset, scale: Vt.glyphScale }, 0), q(this.glyph.group, n.ownShare);
    const u = Pe(this.rect, -2);
    this.rings.draw(e.pulses, (d) => ({ d: Ve(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, Vt.radius + d) }));
  }
}
class O0 {
  constructor(e, n, s, o, r, i) {
    this.id = o, this.table = r, this.box = i, this.root = E(e, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = E(e, "g", {}, s), this.rings = new Wt(e, this.ringRoot);
    const a = r.x + Y.gutter / 2, c = r.y + i.y;
    this.bars = [0, 1].map(() => ({ el: E(e, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + Y.row - 1 }, this.root), mark: void 0 })), this.glyph = Mo(e, this.root);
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
    const s = e ? e.visible * xt(e) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !e || s <= 0) return;
    je(e.mark).forEach(([r, i], a) => {
      const c = this.bars[a];
      c && (c.mark !== r && (c.mark = r, C(c.el, "class", So("rv-table-bar", r))), q(c.el, r === null ? 0 : i));
    }), this.glyph.draw(e.mark, { x: this.table.x + Y.gutter / 2, y: this.table.y + this.box.y + Y.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(e.pulses, (r) => ({ d: Ve(o.x - r, o.y - r, o.width + 2 * r, o.height + 2 * r, 4 + r) }));
  }
}
class T0 {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.table = r, this.box = i, this.root = E(e, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = E(e, "g", {}, s), this.rings = new Wt(e, this.ringRoot);
    const c = r.y + Y.title + Y.barTop, l = r.x + i.x + 4, h = r.x + i.x + i.width - 4;
    this.bars = [0, 1].map(() => ({ el: E(e, "line", { class: "rv-table-bar", x1: l, x2: h, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = Mo(e, this.root), this.labels = [0, 1].map(() => new Je(e, this.root, "rv-table-col", ge.column, a.measure)), this.subs = [0, 1].map(() => new Je(e, this.root, "rv-table-sub rv-mono", ge.sub, a.measure));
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
    const s = e ? e.visible * xt(e) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !e || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", r = rt(e.mark, "removed");
    je(e.label).forEach(([a, c], l) => {
      const h = this.labels[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: ge.column.line }), h.opacity(c), h.strike(r), h.fill(lo(r)), l === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), je(e.sublabel).forEach(([a, c], l) => {
      const h = this.subs[l];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: ge.sub.line }), h.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), je(e.mark).forEach(([a, c], l) => {
      const h = this.bars[l];
      h && (h.mark !== a && (h.mark = a, C(h.el, "class", So("rv-table-bar", a))), q(h.el, a === null ? 0 : c));
    }), this.glyph.draw(e.mark, { ...this.glyphAt(this.labelWidth), scale: Y.markScale }, 0);
    const i = this.rect(n);
    this.rings.draw(e.pulses, (a) => ({ d: Ve(i.x - a, i.y - a, i.width + 2 * a, i.height + 2 * a, 4 + a) }));
  }
}
class A0 {
  constructor(e, n, s, o, r) {
    this.id = s, this.box = o, this.back = E(e, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Wt(e, E(e, "g", {}, this.back)), this.fill = E(e, "path", { class: "rv-table-fill" }, this.back), this.titleBar = E(e, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = E(e, "line", { class: "rv-table-rule" }, this.back), this.headRule = E(e, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => E(e, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = E(e, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: E(e, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Je(e, this.front, "rv-table-title", ge.title, r.measure)), this.glyph = Mo(e, this.front), this.badge = new Fn(e, this.front, r);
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
    const r = e ? e.visible * xt(e) : 0;
    if (q(this.back, r), q(this.front, r), !e || r <= 0) return;
    const { x: i, y: a } = this.box, c = Y.radius, l = Ve(i, a, n, s, c);
    C(this.fill, "d", l);
    const h = Y.title;
    C(this.titleBar, "d", `M${$(i + c)} ${$(a)}H${$(i + n - c)}A${c} ${c} 0 0 1 ${$(i + n)} ${$(a + c)}V${$(a + h)}H${$(i)}V${$(a + c)}A${c} ${c} 0 0 1 ${$(i + c)} ${$(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      C(d, "x1", i), C(d, "x2", i + n), C(d, "y1", f), C(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (C(d, "x1", i + 1), C(d, "x2", i + n - 1), C(d, "y1", a + p.y), C(d, "y2", a + p.y), q(d, o[f + 1] ?? 0));
    }), je(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, C(m.el, "class", So("rv-outline", d))), C(m.el, "d", l), q(m.el, f));
    });
    const u = rt(e.mark, "removed");
    je(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: i + Y.titlePadX, y: a + (h - ge.title.line) / 2, anchor: "start", width: 1e5, line: ge.title.line }), m.opacity(f), m.strike(u), m.fill(lo(u)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(e.mark, { x: i + Y.titlePadX + this.titleWidth + Y.markGap + Y.markSize / 2, y: a + h / 2, scale: Y.markScale }, 0), this.badge.draw(e.badge, { x: i + n - Y.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(e.pulses, (d) => ({ d: Ve(i - d, a - d, n + 2 * d, s + 2 * d, c + d) }));
  }
}
function Va(t, e, n) {
  let s = Y.gutter;
  for (const i of t.columns) s += i.width * n(i.global);
  s += Y.right;
  const o = t.rows.map((i) => e(i.global)), r = t.rowsTop + o.reduce((i, a) => i + a * Y.row, 0) + Y.bottom;
  return { width: Math.max(t.titleNeed, s), height: r, shares: o };
}
class P0 {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.sizes = new n0(e.model, e.states.map((r) => r.lasting), n.measure), this.layout = this.sizes.layout(Da(n.aspect)), this.element = E(s, "g", { class: "rv-scene rv-table-scene" });
    const o = E(s, "defs", {}, this.element);
    this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    for (const [r, i] of this.layout.tables) {
      if (!this.model.tables.get(r)) continue;
      const c = new A0(s, this.content, r, i, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, h = E(s, "clipPath", { id: l }, o), u = E(s, "path", {}, h), d = E(s, "g", { "clip-path": `url(#${l})` }, this.content), f = E(s, "g", {}, d), p = E(s, "g", {}, d), m = E(s, "g", {}, d), b = E(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const g = [];
      for (const w of i.rows)
        for (const x of i.columns)
          g.push(new z0(s, f, b, `${w.global}.${x.id}`, { x: i.x + x.x, y: i.y + w.y, width: x.width, height: Y.row }, x.align, n));
      this.parts.set(r, {
        box: i,
        frame: c,
        clip: u,
        columns: i.columns.map((w) => new T0(s, m, b, w.global, i, w, n)),
        rows: i.rows.map((w) => new O0(s, p, b, w.global, i, w)),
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
    return this.sizes.choose(Da(e)).key === this.layout.key;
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
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Pe(vt(s), E0), scale: 1 };
  }
  extentAt(e, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return Va(e, s, s);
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
    if (s.type === "table") return { x: o.box.x + Y.titlePadX - Fo, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(e, r)) + 2 * Fo, height: Y.title - 8 };
    if (s.type === "column") {
      const i = o.columns.find((c) => c.id === e), a = i ? this.columnLabelRect(i, o.box, r, !1) : null;
      return a ? Pe(a, Fo) : this.partRect(e);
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
    const s = this.state(e), o = [], r = [], i = (c, l) => o.push({ x: c - zs, y: l - zs, width: 2 * zs, height: 2 * zs });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const h = l.box, u = this.extentAt(h, s), d = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (o.push({ x: h.x + Y.titlePadX - 2, y: h.y + 6, width: f + 4, height: Y.title - 12 }), d?.mark && i(h.x + Y.titlePadX + f + Y.markGap + Y.markSize / 2, h.y + Y.title / 2), d?.badge) {
        const x = wt(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - Y.badgeInset + 8 - x, y: h.y + Y.title / 2 - 10, width: x, height: 20 });
      }
      const p = h.x, m = h.y, b = p + u.width, g = m + u.height;
      r.push([
        { x: p, y: m },
        { x: b, y: m },
        { x: b, y: g },
        { x: p, y: g },
        { x: p, y: m }
      ]);
      const w = [m + Y.title, m + h.rowsTop, ...h.rows.filter((x) => s.lasting.exists.has(x.global)).map((x) => m + x.y + Y.row)];
      for (const x of w) x < g && r.push([{ x: p, y: x }, { x: b, y: x }]);
      for (const x of h.columns) s.lasting.exists.has(x.global) && r.push([{ x: p + x.x + x.width, y: m + Y.title }, { x: p + x.x + x.width, y: g }]);
      for (const x of l.columns) {
        if (!s.drawn.has(x.id)) continue;
        for (const k of [!1, !0]) {
          const M = this.columnLabelRect(x, h, s, k);
          M && o.push(Pe(M, 2));
        }
        const v = this.columnLabelRect(x, h, s, !1);
        if (s.objects.get(x.id)?.mark) {
          const k = x.glyphAt(v?.width ?? 0);
          i(k.x, k.y);
        }
      }
      for (const x of l.rows)
        s.drawn.has(x.id) && s.objects.get(x.id)?.mark && i(h.x + Y.gutter / 2, h.y + x.box.y + Y.row / 2);
      for (const x of l.cells) {
        if (!s.drawn.has(x.id)) continue;
        const v = s.lasting.tables.get(c)?.values, k = v?.has(x.id) ? v.get(x.id) : void 0, M = k === void 0 ? 0 : ns(k, this.env.measure), O = s.moment.updates.get(x.id), S = O?.previous ? io(O.previous.value, this.env.measure) : 0, A = M + (S > 0 ? S + (M > 0 ? Y.oldGap : 0) : 0);
        if (A > 0) {
          const z = x.align === "right" ? x.alignedX() - A : x.alignedX();
          o.push({ x: z - 2, y: x.rect.y + x.rect.height / 2 - ge.value.line / 2, width: A + 4, height: ge.value.line });
        }
        s.objects.get(x.id)?.mark && i(x.rect.x + Vt.inset, x.rect.y + x.rect.height - Vt.inset);
      }
    }
    const a = { rects: o, lines: r };
    return this.obstacleCache.set(e, a), a;
  }
  draw(e, n) {
    for (const [s, o] of this.parts) {
      const r = o.box, i = Va(r, (c) => e.rows.get(c) ?? 0, (c) => e.columns.get(c) ?? 0);
      o.frame.draw(e.objects.get(s), i.width, i.height, i.shares), C(o.clip, "d", Ve(r.x, r.y, i.width, i.height, Y.radius));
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
class R0 {
  constructor(e) {
    this.scene = e, this.model = new Kr(e), this.machine = new cn(this.model.index, e.steps, gh(this.model));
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
    return e < 0 ? Ba(this.model, this.machine, -1, 0, o, !1) : _0(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ba(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new P0(this, e);
  }
}
function wn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function I0(t) {
  return wn({ ...t, align: t.align ?? "left" });
}
function C0(t) {
  const { change: e, ...n } = t;
  return wn({ ...n, align: t.align ?? "left" });
}
function j0(t) {
  const { columns: e, rows: n, ...s } = t;
  return { ...wn({ ...s }), columns: e.map(I0), rows: n.map((o) => wn({ ...o, cells: { ...o.cells } })) };
}
function L0(t) {
  const { addColumn: e, insert: n, cells: s, ...o } = t, r = wn({ ...o });
  if (n) {
    const { change: i, ...a } = n;
    r.insert = wn({ ...a, cells: { ...a.cells } });
  }
  return s && (r.cells = { ...s }), e && (r.addColumn = C0(e)), r;
}
function N0(t) {
  const { apply: e, ...n } = t, s = wn({ ...n });
  return e && (s.apply = e.map(L0)), s;
}
function Z0(t) {
  const e = {
    version: 1,
    template: "table",
    title: t.title,
    tables: t.tables.map(j0),
    steps: t.steps.map(N0)
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const D0 = `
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
`, F0 = wo({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: b0,
  css: D0,
  normalise: Z0,
  check: (t, e, n) => {
    M0(t, e, n);
  },
  size: (t) => o0(t),
  engine: (t) => new R0(t)
}), W0 = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Jv,
  pipeline: Fw,
  sequence: qy,
  table: F0
}, Symbol.toStringTag, { value: "Module" })), ho = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function qa(t) {
  const e = ho.indexOf(t);
  return e < 0 ? ho.length : e;
}
const us = new Map(
  Object.values(W0).sort((t, e) => qa(t.name) - qa(e.name) || (t.name < e.name ? -1 : t.name > e.name ? 1 : 0)).map((t) => [t.name, t])
), Sn = "http://www.w3.org/2000/svg";
class G0 {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = Sr();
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
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: ft(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, o) {
    if (e < 0) return this.base([]);
    const r = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = gn(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = tt(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = gn(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new H0(this.scene, e);
  }
}
const _n = { x: 0, y: 0, width: 420, height: 160 };
class H0 {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(Sn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Sn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Sn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(Sn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(_n.width)), o.setAttribute("height", String(_n.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(Sn, "text");
    r.setAttribute("x", String(_n.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(Sn, "text");
    i.setAttribute("x", String(_n.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ..._n }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ..._n }], lines: [] };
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
const B0 = { drawn: us, named: ho };
function bh(t) {
  return Ig(t, B0);
}
function U0(t) {
  const e = us.get(t.template);
  return e ? e.engine(t) : new G0(t);
}
function ni(t) {
  return new Cg(t, U0);
}
function vh(t) {
  const e = bh(t);
  if (!e.ok) throw new Mr(e.issues, e.warnings);
  return ni(e.value);
}
function Dx(t) {
  const e = vh(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const V0 = `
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
  font-family: ${rr};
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
.rv-root text { font-family: ${rr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${xl}; }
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
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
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
function q0(t) {
  return V0.replace(/PREFIX/g, t);
}
const yh = {
  maxScale: ie.maxScale,
  pad: ie.pad
};
function wh(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function ss(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = yh.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function xh(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = wh(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, h = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: h - (c - o.y) / r, zoom: r };
}
function Tn(t, e) {
  const n = wh(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function dn(t, e, n, s) {
  const o = Tn(t, e);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Ce = {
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
class X0 {
  constructor(e, n, s) {
    this.doc = e, this.measure = s, this.root = E(e, "g", { class: "rv-hud" }, n), this.noteLayer = E(e, "g", {}, this.root), this.titleLayer = E(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const s = /* @__PURE__ */ new Set(), o = Ll(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = E(this.doc, "g", {}, this.titleLayer), c = E(this.doc, "rect", { class: "rv-title-rule", x: xe.titleX, y: xe.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new Je(this.doc, a, "rv-title-text", P.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: xe.titleX + 13, y: xe.titleY, anchor: "start", width: o, line: P.title.line }), C(i.rule, "height", Math.max(1, i.text.lineCount()) * P.title.line - 4), q(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = xe.noteMax) {
    const s = Ke(e, P.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, P.callout));
    return { width: Math.ceil(o) + 2 * xe.notePadX, height: s.length * P.callout.line + 2 * xe.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = Ce.bigShare * r.width * r.height, c = i.filter((h) => h.width * h.height <= a);
    let l = null;
    return [xe.noteMax, ...Ce.narrower.filter((h) => h < xe.noteMax)].forEach((h, u) => {
      if (l && l.score < Ce.cover) return;
      const d = this.placeWrapped(e, h, n, s, o, r, c), f = d.score + u * Ce.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: xe.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, h = c.height, u = s.x + s.width / 2, d = s.y + s.height / 2, f = (M) => Math.max(i.x, Math.min(i.x + i.width - l, M)), p = (M) => Math.max(i.y, Math.min(i.y + i.height - h, M)), m = [];
    for (const M of Ce.rings) {
      const O = xe.noteGap + M;
      for (const S of Ce.angles) {
        const A = Math.cos(S * Math.PI / 180), z = -Math.sin(S * Math.PI / 180), R = Math.min(
          Math.abs(A) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(A) : 1 / 0,
          Math.abs(z) > 1e-6 ? (s.height / 2 + O + h / 2) / Math.abs(z) : 1 / 0
        );
        m.push([f(u + A * R - l / 2), p(d + z * R - h / 2)]);
      }
    }
    const b = Math.min(Ce.grid, Math.max(Ce.gridMin, Math.round(Math.min(i.width, i.height) / Ce.gridCells)));
    for (let M = i.y; M <= i.y + i.height - h; M += b)
      for (let O = i.x; O <= i.x + i.width - l; O += b) m.push([O, M]);
    const g = (M) => $n(M, s) >= 0.5 * Math.min(M.width * M.height, s.width * s.height), w = o.rects.filter((M) => !g(M)), x = [];
    for (const M of o.lines)
      for (let O = 0; O + 1 < M.length; O++) {
        const S = M[O], A = M[O + 1];
        x.push([S.x, S.y, A.x, A.y]);
      }
    let v = m[0] ?? [u, d], k = 1 / 0;
    return m.forEach(([M, O], S) => {
      const A = { x: M, y: O, width: l, height: h }, z = Math.max(M, Math.min(u, M + l)), R = Math.max(O, Math.min(d, O + h)), V = Math.max(s.x, Math.min(z, s.x + s.width)), G = Math.max(s.y, Math.min(R, s.y + s.height));
      let F = S * Ce.order + Math.hypot(z - V, R - G) * Ce.length;
      $n(A, s) > 0 && (F += Ce.forbid);
      for (const ne of a) ($n(A, ne) > 0 || $n(ne, s) === 0 && Hn(z, R, V, G, ne)) && (F += Ce.forbid);
      for (const ne of r) {
        if (F >= k) return;
        $n(A, ne.bubble) > 0 && (F += Ce.forbid), Hn(z, R, V, G, ne.bubble) && (F += Ce.forbid);
        const [re, J, ae, U] = ne.leader;
        Hn(re, J, ae, U, A) && (F += Ce.forbid);
      }
      let he = 0, fe = 0;
      for (const ne of w) {
        if (F >= k) return;
        const re = $n(A, ne);
        re > 0 && (he += re, fe++), Hn(z, R, V, G, ne) && (F += Ce.leaderText);
      }
      he > 0 && (F += Ce.cover + fe * Ce.object + he * Ce.area);
      for (const [ne, re, J, ae] of x) {
        if (F >= k) return;
        Hn(ne, re, J, ae, A) && (F += Ce.line);
      }
      F < k && (k = F, v = [M, O]);
    }), { score: k, placement: { dx: v[0] - u, dy: v[1] - d, width: l, height: h, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, o = e.y + e.height / 2, r = s + n.dx, i = o + n.dy, a = Math.max(r, Math.min(s, r + n.width)), c = Math.max(i, Math.min(o, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), h = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, h];
  }
  drawNote(e, n, s) {
    let o = this.notes.get(e.key);
    if (!o) {
      const f = E(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [w, x] of this.notes) Xa(w, e.key) > 0 && (p === null || Xa(w, this.keyOf(p)) < 0) && (p = x.root);
      this.noteLayer.insertBefore(f, p);
      const m = E(this.doc, "line", { class: "rv-note-leader" }, f), b = E(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), g = E(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: g, leader: m, dot: b, text: new Je(this.doc, f, "rv-note-text", P.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    C(o.box, "x", a), C(o.box, "y", c), C(o.box, "width", s.width), C(o.box, "height", s.height), o.text.set(e.text, { x: a + xe.notePadX, y: c + xe.notePadY, anchor: "start", width: s.wrap + 1, line: P.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), h = Math.max(c, Math.min(i, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return C(o.leader, "x1", l), C(o.leader, "y1", h), C(o.leader, "x2", u), C(o.leader, "y2", d), C(o.dot, "cx", u), C(o.dot, "cy", d), q(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function Xa(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
const Be = {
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
}, Y0 = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(Be.pointWidth)}; }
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
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(P.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(P.callout.size)}px; font-weight: ${String(P.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(P.callout.size)}px; font-weight: ${String(P.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, J0 = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function Rn(t, e) {
  const n = e({ x: t.x, y: t.y }), s = e({ x: t.x + t.width, y: t.y + t.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function Ya(t, e) {
  if (t.form !== "line") return Rn(t.rect, e);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, r = -1 / 0;
  const i = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), r = Math.max(r, a.y);
  };
  for (const a of t.points) i(e(a));
  for (const a of t.areas) {
    const c = Rn(a, e);
    i(c), i({ x: c.x + c.width, y: c.y + c.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, r - s) };
}
function Ja(t, e) {
  return { x: t.x - e, y: t.y - e, width: Math.max(0, t.width + 2 * e), height: Math.max(0, t.height + 2 * e) };
}
function K0(t) {
  return t.map((e, n) => `${n === 0 ? "M" : "L"}${$(e.x)} ${$(e.y)}`).join("");
}
function Q0(t, e) {
  const n = Math.min(e, t.width / 3, t.height / 3), s = t.x, o = t.y, r = t.x + t.width, i = t.y + t.height;
  return [
    `M${$(s)} ${$(o + n)}V${$(o)}H${$(s + n)}`,
    `M${$(r - n)} ${$(o)}H${$(r)}V${$(o + n)}`,
    `M${$(r)} ${$(i - n)}V${$(i)}H${$(r - n)}`,
    `M${$(s + n)} ${$(i)}H${$(s)}V${$(i - n)}`
  ].join("");
}
function Ka(t, e, n) {
  const s = e.x - t.x, o = e.y - t.y, r = Math.hypot(s, o) || 1, i = -o / r, a = s / r;
  return `M${$(t.x + i * n)} ${$(t.y + a * n)}L${$(t.x - i * n)} ${$(t.y - a * n)}`;
}
function ex(t) {
  let e = 0;
  for (let s = 1; s < t.length; s++) e += Math.hypot(t[s].x - t[s - 1].x, t[s].y - t[s - 1].y);
  let n = 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], r = t[s], i = Math.hypot(r.x - o.x, r.y - o.y);
    if (n + i >= e / 2 && i > 0) {
      const a = (e / 2 - n) / i;
      return { at: { x: o.x + (r.x - o.x) * a, y: o.y + (r.y - o.y) * a }, normal: { x: -(r.y - o.y) / i, y: (r.x - o.x) / i } };
    }
    n += i;
  }
  return { at: t[0] ?? { x: 0, y: 0 }, normal: { x: 0, y: -1 } };
}
class Qa {
  constructor(e, n) {
    this.doc = e, this.root = E(e, "g", { class: "rv-signs" }, n), this.backRoot = E(e, "g", { class: "rv-back" }, this.root), E(this.doc, "circle", { class: "rv-back-box", r: Be.back.radius }, this.backRoot), E(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), q(this.backRoot, 0);
  }
  doc;
  root;
  views = [];
  backRoot;
  view(e) {
    let n = this.views[e];
    if (!n) {
      const s = E(this.doc, "g", { class: "rv-sign" }, this.root);
      n = {
        root: s,
        point: E(this.doc, "path", {}, s),
        focus: E(this.doc, "path", {}, s),
        hover: E(this.doc, "path", {}, s),
        select: E(this.doc, "path", {}, s),
        bracket: E(this.doc, "path", {}, s),
        pointer: E(this.doc, "path", { class: "rv-sign-pointer", d: J0 }, s)
      }, this.views[e] = n, this.root.insertBefore(n.root, this.backRoot);
    }
    return n;
  }
  draw(e, n) {
    let s = 0;
    for (const o of e)
      o.opacity <= 0 || !(o.selected || o.hovered || o.focused || o.pointed) || o.shapes.forEach((r, i) => {
        const a = this.view(s++);
        q(a.root, o.opacity), this.drawShape(a, r, o, n, i === 0);
      });
    for (let o = s; o < this.views.length; o++) {
      const r = this.views[o];
      r && q(r.root, 0);
    }
  }
  drawShape(e, n, s, o, r) {
    const i = (g, w, x, v) => {
      q(g, w ? 1 : 0), w && (C(g, "class", x), C(g, "d", v));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      const g = n.points.map(o), w = K0(g);
      i(e.point, s.pointed, "rv-sign-line rv-sign-point", w), i(e.focus, s.focused, "rv-sign-line rv-sign-focus", w), i(e.hover, a, "rv-sign-line rv-sign-hover", w), i(e.select, s.selected, "rv-sign-line rv-sign-select", w);
      const x = g[0], v = g[g.length - 1], k = x && v && g.length > 1 ? `${Ka(x, g[1], Be.lineBracket)}${Ka(v, g[g.length - 2], Be.lineBracket)}` : "";
      i(e.bracket, s.selected && k !== "", "rv-sign-ends", k);
      const M = ex(g), O = { x: M.at.x + M.normal.x * 4, y: M.at.y + M.normal.y * 4 }, S = Math.atan2(M.normal.y, M.normal.x) * 180 / Math.PI - 45;
      this.pointer(e, s.pointed && r, O, S);
      return;
    }
    const c = n.form === "inset", l = Rn(n.rect, o), h = l.width / Math.max(1e-6, n.rect.width), u = n.form === "body" ? n.radius * h : 2, d = (g) => {
      const w = Ja(l, g);
      return Ve(w.x, w.y, w.width, w.height, Math.max(0, u + g));
    }, f = c ? Be.inset : { select: Be.select, focus: Be.focus, point: Be.point }, p = c ? -1 : 1;
    i(e.point, s.pointed, "rv-sign-point", d(p * f.point)), i(e.focus, s.focused, "rv-sign-focus", d(p * f.focus)), i(e.hover, a, "rv-sign-hover", d(p * f.select)), i(e.select, s.selected, "rv-sign-select", d(p * f.select)), i(e.bracket, s.selected, "rv-sign-bracket", Q0(Ja(l, p * f.select), Be.bracket));
    const m = c ? Be.pointerGap : Be.point + Be.pointWidth / 2 + 1, b = { x: l.x - m * 0.72, y: l.y - m * 0.72 };
    this.pointer(e, s.pointed && r, b, 180);
  }
  pointer(e, n, s, o) {
    q(e.pointer, n ? 1 : 0), n && C(e.pointer, "transform", `${st(s.x, s.y)} rotate(${$(o)})`);
  }
  drawBack(e, n) {
    q(this.backRoot, e ? 1 : 0), e && (C(this.backRoot, "transform", st(e.x, e.y)), C(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(e) {
    return { x: e.x - Be.back.radius - Be.back.gap, y: e.y };
  }
}
class tx {
  rect;
  constructor(e, n) {
    this.rect = E(e, "rect", { class: "rv-marquee" }, n), q(this.rect, 0);
  }
  draw(e) {
    q(this.rect, e ? 1 : 0), e && (C(this.rect, "x", e.x), C(this.rect, "y", e.y), C(this.rect, "width", e.width), C(this.rect, "height", e.height));
  }
}
class ec {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(e, n, s, o) {
    this.root = E(e, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = E(e, "line", { class: "rv-point-leader" }, this.root), this.box = E(e, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Je(e, this.root, "rv-tip-title", { ...P.callout, weight: 600 }, s) : null, this.body = new Je(e, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", P.callout, s), q(this.root, 0);
  }
  layout(e, n) {
    return { x: e + xe.notePadX, y: n + xe.notePadY, anchor: "start", width: xe.noteMax + 1, line: P.callout.line };
  }
  measureText(e, n) {
    const s = `${e ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(e, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], r = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * xe.notePadX, height: r * P.callout.line + 2 * xe.notePadY }, this.size;
  }
  place(e, n, s) {
    const o = Be.tip.gap, i = e.y - o - n.height >= s.y ? e.y - o - n.height : Math.min(s.y + s.height - n.height, e.y + e.height + o);
    return { x: Math.max(s.x, Math.min(s.x + s.width - n.width, e.x + e.width / 2 - n.width / 2)), y: Math.max(s.y, i) };
  }
  draw(e, n, s, o = null) {
    if (q(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const r = this.measureText(e, n);
    C(this.box, "x", s.x), C(this.box, "y", s.y), C(this.box, "width", r.width), C(this.box, "height", r.height), q(this.leader, o ? 1 : 0), o && (C(this.leader, "x1", o[0]), C(this.leader, "y1", o[1]), C(this.leader, "x2", o[2]), C(this.leader, "y2", o[3]));
    const i = this.title?.lineCount() ?? 0;
    this.title?.set(e, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + xe.notePadY + i * P.callout.line });
  }
}
const hn = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class nx {
  constructor(e, n, s) {
    this.root = e, this.viewer = n, this.now = s, e.tabIndex = 0, e.style.touchAction = "none", e.style.outline = "none", this.listen(e, "pointerdown", (o) => this.down(o)), this.listen(e, "pointermove", (o) => this.moveTo(o)), this.listen(e, "pointerup", (o) => this.up(o)), this.listen(e, "pointercancel", (o) => this.cancel(o)), this.listen(e, "pointerleave", (o) => {
      o.pointerType !== "touch" && !this.press && this.viewer.hoverAt(null);
    }), this.listen(e, "wheel", (o) => this.wheel(o), { passive: !1 }), this.listen(e, "keydown", (o) => this.key(o)), this.listen(e, "focus", (o) => this.focused(o)), this.listen(e, "blur", () => this.viewer.blur()), this.listen(e, "dblclick", (o) => o.preventDefault());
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
  listen(e, n, s, o) {
    e.addEventListener(n, s, o), this.cleanups.push(() => e.removeEventListener(n, s, o));
  }
  local(e) {
    const n = this.root.getBoundingClientRect();
    return { x: e.clientX - n.left, y: e.clientY - n.top };
  }
  down(e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const n = this.local(e);
    this.pointers.set(e.pointerId, n);
    try {
      this.root.setPointerCapture(e.pointerId);
    } catch {
      this.mouseDown = !0;
    }
    if (this.mouseDown = !0, this.root.ownerDocument.activeElement !== this.root && this.root.focus({ preventScroll: !0 }), this.pointers.size === 2) {
      this.press = null, this.viewer.showMarquee(null), this.pinch = this.pinchOf(), this.viewer.finish(this.viewer.begin(), "zoom");
      return;
    }
    this.pointers.size > 2 || (this.press = { pointer: e.pointerId, x0: n.x, y0: n.y, x: n.x, y: n.y, shift: e.shiftKey, mode: "press", before: this.viewer.begin() });
  }
  pinchOf() {
    const [e, n] = [...this.pointers.values()];
    return !e || !n ? null : { distance: Math.max(1, Math.hypot(n.x - e.x, n.y - e.y)), x: (e.x + n.x) / 2, y: (e.y + n.y) / 2 };
  }
  moveTo(e) {
    const n = this.local(e);
    if (this.pointers.has(e.pointerId) && this.pointers.set(e.pointerId, n), this.pinch) {
      const o = this.pinchOf();
      if (!o) return;
      this.viewer.panBy(o.x - this.pinch.x, o.y - this.pinch.y), this.viewer.zoomAt(o.x, o.y, o.distance / this.pinch.distance), this.pinch = o, e.preventDefault();
      return;
    }
    const s = this.press;
    if (!s || s.pointer !== e.pointerId) {
      if (e.pointerType !== "touch" && !this.mouseDown) {
        const o = this.viewer.hit(n.x, n.y);
        this.viewer.hoverAt(o), this.root.style.cursor = o?.kind === "object" && this.viewer.isOpenable(o.id) ? "zoom-in" : o ? "pointer" : "";
      }
      return;
    }
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > hn.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, e.preventDefault();
  }
  marquee(e, n) {
    return { x: Math.min(e.x0, n.x), y: Math.min(e.y0, n.y), width: Math.abs(n.x - e.x0), height: Math.abs(n.y - e.y0) };
  }
  release(e) {
    this.pointers.delete(e.pointerId);
    try {
      this.root.releasePointerCapture(e.pointerId);
    } catch {
      this.mouseDown = this.pointers.size > 0;
    }
    this.mouseDown = this.pointers.size > 0, this.pointers.size < 2 && (this.pinch = null);
  }
  up(e) {
    const n = this.press, s = this.local(e);
    if (this.release(e), !n || n.pointer !== e.pointerId || (this.press = null, this.root.style.cursor = "", n.mode === "pan")) return;
    if (n.mode === "rect") {
      this.viewer.showMarquee(null), this.recent = null, this.viewer.addAll(this.viewer.enclosed(this.marquee(n, s))), this.viewer.finish(n.before, "select");
      return;
    }
    const o = this.viewer.hit(s.x, s.y);
    this.click(o?.kind === "back" ? "back" : o?.kind === "object" ? o.id : null, n.shift, s.x, s.y);
  }
  cancel(e) {
    this.release(e), this.press?.pointer === e.pointerId && (this.press = null, this.viewer.showMarquee(null));
  }
  nearRecent(e, n, s) {
    const o = this.recent;
    return this.recent = null, !o || n === null || s === null || e - o.time > hn.double ? null : Math.hypot(n - o.x, s - o.y) <= hn.near ? o : null;
  }
  click(e, n, s, o) {
    const r = this.now(), i = this.nearRecent(r, s, o);
    if (i?.kind === "entered") return;
    const a = this.viewer.begin();
    if (e === "back" || i?.kind === "empty" && e === null && !n && this.viewer.canGoBack()) {
      this.viewer.goBack(), this.viewer.finish(a, "open");
      return;
    }
    if (e !== null) {
      if (!n && this.viewer.isOpenable(e)) {
        this.viewer.clickObject(e, !1), this.viewer.openInView(e), this.viewer.finish(a, "open"), s !== null && o !== null && (this.recent = { time: r, x: s, y: o, kind: "entered" });
        return;
      }
      this.viewer.clickObject(e, n), this.viewer.finish(a, "select");
      return;
    }
    if (n) {
      this.viewer.finish(a, "select");
      return;
    }
    const c = this.viewer.canGoBack();
    this.viewer.clear(), this.viewer.finish(a, "select"), c && s !== null && o !== null && (this.recent = { time: r, x: s, y: o, kind: "empty" });
  }
  wheel(e) {
    e.preventDefault();
    const n = this.local(e), s = e.deltaMode === 1 ? hn.lineHeight : e.deltaMode === 2 ? 400 : 1, o = e.deltaY * s;
    if (o === 0) return;
    const r = this.now();
    r - this.lastWheel > hn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = r, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (e.ctrlKey ? hn.pinchRate : hn.wheelRate)));
  }
  key(e) {
    if (!(e.altKey || e.ctrlKey || e.metaKey))
      switch (e.key) {
        case "Tab":
          this.viewer.tab(e.shiftKey) && e.preventDefault();
          return;
        case "Enter":
        case " ": {
          const n = this.viewer.focused();
          if (n === null || (e.preventDefault(), e.repeat)) return;
          this.click(n, e.shiftKey, null, null);
          return;
        }
        case "Escape": {
          this.recent = null, this.press = null, this.viewer.showMarquee(null);
          const n = this.viewer.begin();
          this.viewer.clear(), this.viewer.finish(n, "select"), e.preventDefault();
          return;
        }
        case "Backspace": {
          if (!this.viewer.canGoBack()) return;
          e.preventDefault(), this.recent = null;
          const n = this.viewer.begin();
          this.viewer.goBack(), this.viewer.finish(n, "open");
          return;
        }
        default:
          return;
      }
  }
  focused(e) {
    let n = !1;
    try {
      n = this.root.matches(":focus-visible");
    } catch {
      n = !1;
    }
    if (!n || this.mouseDown) return;
    const s = e.relatedTarget, o = s instanceof Node && (this.root.compareDocumentPosition(s) & 4) !== 0;
    this.viewer.focusEdge(o);
  }
  destroy() {
    for (const e of this.cleanups.splice(0)) e();
    this.root.removeAttribute("tabindex");
  }
}
function sx(t, e) {
  return e === null ? [] : [...t.drill?.holders(e) ?? [], e];
}
function kr(t, e, n, s) {
  const o = e.drill, r = s !== void 0 && o ? s : o?.open(n.step) ?? null, i = s !== void 0 && o ? o.drawn(n.step, s) : e.state(n.step).drawn;
  return { scene: t, source: e, ...n, drawn: i, openPath: sx(e, r), picture: e.picture?.() ?? t.template };
}
function kh(t, e) {
  const n = t.items.find((s) => s.id === e);
  return n ? { id: e, label: n.label, type: n.type, text: t.text, payload: t } : null;
}
function tc(t, e) {
  if (!t.drawn.has(e)) return null;
  const n = _h(t, [e]);
  return n ? kh(n, e) : null;
}
function $h(t, e, n) {
  const s = t.drill;
  if (!s) return;
  const o = s.holders(n), r = o[o.length - 1] ?? null;
  return s.drawn(e, r).has(n) ? r : void 0;
}
function ox(t, e, n, s) {
  const o = kr(t, e, n);
  if (o.drawn.has(s)) return tc(o, s);
  const r = $h(e, n.step, s);
  return r === void 0 ? null : tc(kr(t, e, n, r), s);
}
function rx(t, e) {
  for (let n = e; n >= 0; n--) {
    const s = t.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function Mh(t, e) {
  const n = new Set(t), s = e.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function ix(t, e, n) {
  if (e.length === 0) return null;
  const s = new Set(t), o = e.filter((r) => !s.has(r));
  return Mh(o.length > 0 ? o : e, n)[0] ?? null;
}
function ax(t, e) {
  if (t.length !== e.length) return !1;
  const n = new Set(t);
  return e.every((s) => n.has(s));
}
function Sh(t, e) {
  const n = t.source;
  return { step: t.step, state: n.state(t.step, e), drawn: t.drawn, openPath: t.openPath, label: (s) => n.label(s, n.state(t.step, s)) };
}
function cx(t, e) {
  const n = Sh(t, e), s = t.source.facts(e, n), o = n.state.objects.get(e);
  if (!s || !o) return;
  const r = { id: e, type: s.type };
  s.kind !== void 0 && (r.kind = s.kind), r.label = n.label(e), o.sublabel !== null && (r.sublabel = o.sublabel), s.note !== void 0 && (r.note = s.note), s.ref && s.ref.length > 0 && (r.ref = s.ref.map((i) => ({ ...i }))), s.data && Object.keys(s.data).length > 0 && (r.data = { ...s.data });
  for (const [i, a] of Object.entries(s.extra ?? {})) r[i] = a;
  return r.state = {
    status: o.status,
    badge: o.badge,
    mark: o.mark,
    emphasis: n.state.emphasis.get(e) ?? "normal",
    packets: (s.packets ?? []).map((i) => ({ ...i })),
    callouts: n.state.callouts.filter((i) => i.at === e).map((i) => i.text)
  }, r.relations = s.relations.map((i) => ({ ...i })), { item: r, facts: s };
}
function _h(t, e) {
  if (e.length === 0) return null;
  const n = Mh(e, t.source.order(t.drawn)).flatMap((r) => {
    const i = cx(t, r);
    return i ? [i] : [];
  });
  if (n.length === 0) return null;
  const s = t.step >= 0 ? t.scene.steps[t.step] : void 0, o = {
    sceneId: t.scene.id ?? null,
    sceneTitle: t.scene.title,
    template: t.scene.template,
    index: t.index,
    step: t.step,
    stepCount: t.scene.steps.length,
    part: t.step >= 0 ? rx(t.scene, t.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...t.openPath],
    items: n.map((r) => r.item),
    text: ""
  };
  return o.text = bx(o, n.map((r) => r.facts), t), o;
}
const lx = {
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
function hx(t) {
  const e = lx[t];
  if (e) return e;
  const n = t.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function Os(t) {
  return /[.!?…]["”')]?$/.test(t) ? t : `${t}.`;
}
function ux(t) {
  return t === null ? "null" : typeof t == "number" ? hl(t) : String(t);
}
function dx(t) {
  const e = t.line !== void 0 ? `${t.file}:${String(t.line)}` : t.file;
  return t.symbol !== void 0 ? `${e} (${t.symbol})` : e;
}
function fx(t) {
  return t.label !== null ? `packet ${T(t.label)} (${t.tone})` : `packet (${t.tone})`;
}
function px(t, e) {
  const n = [`${e.noun} ${T(t.label)} (id ${t.id})`];
  return t.sublabel !== void 0 && n.push(T(t.sublabel)), n.push(...e.where ?? []), n.join(", ");
}
function mx(t) {
  const e = [], n = t.state;
  return n.status !== "idle" && e.push(`Status: ${n.status}.`), n.badge !== null && e.push(`Badge: ${T(n.badge)}.`), n.mark !== null && e.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && e.push("In focus."), n.emphasis === "dimmed" && e.push("Dimmed, out of focus."), e;
}
function gx(t, e, n) {
  const s = [[`${String(n)}. ${Os(px(t, e))}`, ...mx(t)].join(" ")], o = (a) => s.push(`   ${a}`);
  t.note !== void 0 && o(`Note: ${Os(t.note)}`), t.ref && o(`Code: ${t.ref.map(dx).join("; ")}.`), t.data && o(`Facts: ${Object.entries(t.data).map(([a, c]) => `${a} = ${ux(c)}`).join("; ")}.`);
  for (const a of e.sentences ?? []) o(Os(a));
  const r = new Set(e.told ?? []), i = /* @__PURE__ */ new Map();
  for (const a of t.relations) {
    if (r.has(a.role)) continue;
    const c = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    i.set(a.role, [...i.get(a.role) ?? [], c]);
  }
  for (const [a, c] of i) o(`${hx(a)}: ${c.join(", ")}.`);
  t.state.packets.length > 0 && o(`Moving here now: ${t.state.packets.map(fx).join(", ")}.`);
  for (const a of t.state.callouts) o(`Callout: ${T(a)}.`);
  for (const a of e.after ?? []) o(Os(a));
  return s;
}
function bx(t, e, n) {
  const s = (i) => n.source.label(i, n.source.state(n.step, i)), o = [`in the picture ${T(t.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), t.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(t.step + 1)} of ${String(t.stepCount)}`), t.part !== null && o.push(`chapter ${T(t.part)}`));
  const r = [`The viewer selected ${nr(t.items.length, "object")} ${o.join(", ")}.`];
  return t.openPath.length > 0 && r.push(`The picture is opened to show what is inside ${t.openPath.map((i) => T(s(i))).join(" › ")}.`), t.stepTitle !== null && r.push(`Title at this step: ${T(t.stepTitle)}.`), t.items.forEach((i, a) => {
    const c = e[a];
    c && r.push(...gx(i, c, a + 1));
  }), t.say !== null && r.push(`Narration at this step: ${T(t.say)}`), r.join(`
`);
}
function vx(t) {
  return t === null ? "null" : JSON.stringify(t);
}
const nc = 400, sc = 400, yx = 0.5, oc = 80;
function wx(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function xx(t, e, n, s) {
  const o = Tn(t, e);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function kx(t, e) {
  let n = 1 / 0;
  for (let s = 1; s < e.length; s++) {
    const o = e[s - 1], r = e[s], i = r.x - o.x, a = r.y - o.y, c = i * i + a * a, l = c > 0 ? Math.max(0, Math.min(1, ((t.x - o.x) * i + (t.y - o.y) * a) / c)) : 0;
    n = Math.min(n, Math.hypot(t.x - (o.x + i * l), t.y - (o.y + a * l)));
  }
  return n;
}
function rc(t, e) {
  return t.x >= e.x && t.x <= e.x + e.width && t.y >= e.y && t.y <= e.y + e.height;
}
function $x(t, e) {
  return e.x >= t.x && e.y >= t.y && e.x + e.width <= t.x + t.width && e.y + e.height <= t.y + t.height;
}
class Mx {
  constructor(e, n, s, o, r, i, a, c, l, h) {
    this.program = e, this.step = n, this.now = s, this.motion = o, this.hooks = r, this.interactive = i, this.doc = a, this.signParent = c, this.marquee = new tx(a, l), this.noteTip = new ec(a, l, h, "note"), this.pointTip = new ec(a, l, h, "point");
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
    const e = this.step();
    return { entry: this.program.sceneOf(e), local: e >= 0 ? this.program.at(e).step : -1 };
  }
  source() {
    return this.where().entry.engine.selection;
  }
  scope(e = this.open) {
    const { entry: n, local: s } = this.where(), o = n.engine.selection;
    return o ? kr(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, e) : null;
  }
  drawnIds() {
    return this.scope()?.drawn ?? /* @__PURE__ */ new Set();
  }
  tabOrder() {
    const e = this.scope();
    return e ? e.source.order(e.drawn) : [];
  }
  effectiveOpen() {
    const e = this.source()?.drill;
    return e ? this.open !== void 0 ? this.open : e.open(this.where().local) : null;
  }
  payload() {
    const e = this.scope();
    return e ? _h(e, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  sync() {
    const e = this.payload(), n = vx(e);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(e));
  }
  prune() {
    this.last && (this.last.shapes = null);
    const e = this.drawnIds();
    this.selection = this.selection.filter((n) => e.has(n)), this.hover && !e.has(this.hover.id) && (this.hover = null), this.focus !== null && !e.has(this.focus) && (this.focus = null);
  }
  known(e) {
    if (typeof e != "string") return !1;
    const n = this.scope();
    return n !== null && n.source.state(n.step, e).objects.has(e);
  }
  resolve(e, n) {
    const s = { applied: [], skipped: [] };
    for (const o of e)
      this.known(o) ? n.has(o) ? s.applied.includes(o) || s.applied.push(o) : s.skipped.push({ id: o, reason: "hidden" }) : s.skipped.push({ id: String(o), reason: "unknown" });
    return s;
  }
  discard() {
    this.pointing = null, this.pointOpened = null, this.open = void 0, this.openMove = null, this.move = null, this.marqueeRect = null;
  }
  afterStep(e) {
    e && (this.selection = [], this.hover = null, this.focus = null), this.prune(), this.sync();
  }
  relayout() {
    this.move?.to.kind === "view" && (this.move = null), this.pointPlace = null, this.last && (this.last.shapes = null);
  }
  returnToStep() {
    const e = this.now();
    this.pointing = null, this.pointOpened = null, this.open !== void 0 && (this.openMove = { from: this.effectiveOpen(), start: e }, this.open = void 0, this.prune(), this.sync()), this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  setOpen(e, n) {
    const s = this.effectiveOpen();
    this.open = e, s !== e && (this.openMove = { from: s, start: this.now() }), this.prune(), this.sync(), this.moveCamera(n);
  }
  moveCamera(e) {
    const n = this.last?.camera ?? null;
    if (!n) {
      this.move = e.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: e, start: this.now(), duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: n, to: e, start: this.now(), duration: this.motion() === "reduced" ? 0 : nc }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const e = this.effectiveOpen();
    let n = 1, s = e;
    return this.openMove && (n = this.motion() === "reduced" ? 1 : Math.min(1, (this.now() - this.openMove.start) / nc), s = this.openMove.from, n >= 1 && (this.openMove = null)), { from: s, to: e, p: n };
  }
  frame(e, n, s, o, r) {
    const i = this.opening(), a = e.engine.selection?.drill;
    return i && a ? a.frame(n, s, o, r, i) : e.engine.frame(n, s, o, r);
  }
  camera(e, n, s, o) {
    const r = this.move;
    if (!r) return e;
    const i = r.to.kind === "view" ? r.to.view : r.to.kind === "region" ? ss(n.bounds(r.to.region, s), o) : e, a = r.duration > 0 ? Math.min(1, (this.now() - r.start) / r.duration) : 1;
    return a >= 1 ? (r.to.kind === "step" ? this.move = null : (r.from = i, r.duration = 0), i) : xh(r.from, i, bt(a), o);
  }
  busy() {
    const e = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && e - this.hover.since < sc + 20;
  }
  shapes() {
    const e = this.last;
    if (!e) return [];
    if (!e.shapes) {
      const n = this.drawnIds();
      e.shapes = (e.view.shapes?.(e.at) ?? []).filter((s) => n.has(s.id));
    }
    return e.shapes;
  }
  toScreen() {
    const e = this.last;
    return e ? (n) => dn(e.camera, e.viewport, n.x, n.y) : null;
  }
  spotOf(e) {
    const n = this.toScreen();
    if (!n) return null;
    const s = (o) => {
      const r = this.hit(o.x, o.y);
      return r?.kind === "object" && r.id === e;
    };
    for (const o of this.shapes()) {
      if (o.id !== e) continue;
      if (o.form === "line") {
        const a = o.points.map(n), c = a[Math.floor(a.length / 2)];
        if (c && s(c)) return c;
        continue;
      }
      const r = Rn(o.rect, n), i = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      if (s(i)) return i;
      for (let a = r.y + 2; a < r.y + r.height; a += 4) for (let c = r.x + 2; c < r.x + r.width; c += 4) if (s({ x: c, y: a })) return { x: c, y: a };
    }
    return null;
  }
  backSpot() {
    return this.backCentre();
  }
  backCentre() {
    const e = this.last, n = this.toScreen();
    if (!this.interactive || !e || !n || !e.view.back) return null;
    const s = e.view.back(e.at);
    return s ? Qa.backCentre(n(s)) : null;
  }
  hit(e, n) {
    const s = this.backCentre();
    if (s && Math.hypot(e - s.x, n - s.y) <= Be.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const r = { x: e, y: n }, i = this.shapes();
    for (let a = i.length - 1; a >= 0; a--) {
      const c = i[a];
      if (c.form === "line") {
        if (kx(r, c.points.map(o)) <= Be.hit.line || c.areas.some((u) => rc(r, Rn(u, o)))) return { kind: "object", id: c.id };
        continue;
      }
      const l = Rn(c.rect, o), h = c.form === "body" ? Be.hit.body : 0;
      if (rc(r, { x: l.x - h, y: l.y - h, width: l.width + 2 * h, height: l.height + 2 * h })) return { kind: "object", id: c.id };
    }
    return null;
  }
  enclosed(e) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const i of this.shapes()) s.set(i.id, (s.get(i.id) ?? !0) && $x(e, Ya(i, n)));
    const o = [...s].filter(([, i]) => i).map(([i]) => i);
    return this.tabOrder().filter((i) => o.includes(i));
  }
  isOpenable(e) {
    return this.source()?.drill?.openable(e) ? !(this.scope()?.openPath ?? []).includes(e) : !1;
  }
  canGoBack() {
    return this.effectiveOpen() !== null;
  }
  begin() {
    return [...this.selection];
  }
  finish(e, n) {
    this.hooks.emitInteract(n);
    const s = this.selection;
    if (ax(e, s) || s.length === 0 || !this.onSelect) return;
    const o = this.payload(), r = ix(e, s, this.tabOrder()), i = o && r !== null ? kh(o, r) : null;
    if (i)
      try {
        this.onSelect(i);
      } catch (a) {
        this.hooks.emitError(a instanceof Error ? a : new Error(String(a)));
      }
  }
  clickObject(e, n) {
    n ? this.selection.includes(e) ? this.selection = this.selection.filter((s) => s !== e) : this.selection = [...this.selection, e] : this.selection = [e], this.sync(), this.hooks.invalidate();
  }
  addAll(e) {
    this.selection = [...this.selection, ...e.filter((n) => !this.selection.includes(n))], this.sync(), this.hooks.invalidate();
  }
  clear() {
    this.selection = [], this.sync(), this.hooks.invalidate();
  }
  openInView(e) {
    this.pointOpened = null, this.setOpen(e, { kind: "region", region: { kind: "open", id: e } });
  }
  goBack() {
    const e = this.effectiveOpen(), n = this.source()?.drill;
    if (e === null || !n) return !1;
    const s = n.holders(e), o = s[s.length - 1] ?? null;
    return this.pointOpened = null, this.setOpen(o, o !== null ? { kind: "region", region: { kind: "open", id: o } } : { kind: "step" }), !0;
  }
  hoverAt(e) {
    const n = e?.kind === "object" ? e.id : null, s = e?.kind === "back";
    s !== this.backHot && (this.backHot = s, this.hooks.invalidate()), (this.hover?.id ?? null) !== n && (this.hover = n === null ? null : { id: n, since: this.now() }, this.hooks.invalidate());
  }
  tab(e) {
    const n = this.tabOrder(), s = this.focus === null ? -1 : n.indexOf(this.focus), o = e ? s < 0 ? n.length - 1 : s - 1 : s + 1;
    return this.hooks.invalidate(), o < 0 || o >= n.length ? (this.focus = null, !1) : (this.focus = n[o] ?? null, this.focusShown = !0, !0);
  }
  focusEdge(e) {
    const n = this.tabOrder();
    this.focus = (e ? n[n.length - 1] : n[0]) ?? null, this.focusShown = !0, this.hooks.invalidate();
  }
  focused() {
    return this.focus;
  }
  blur() {
    this.focus = null, this.focusShown = !1, this.hooks.invalidate();
  }
  showMarquee(e) {
    this.marqueeRect = e, this.hooks.invalidate();
  }
  current() {
    return this.last?.camera ?? null;
  }
  limits() {
    const e = this.last;
    if (!e) return null;
    const n = e.view.bounds({ kind: "all" }, e.at);
    return { min: ss(n, e.viewport).zoom * yx, max: ie.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: e.viewport };
  }
  place(e) {
    if (!Number.isFinite(e.cx) || !Number.isFinite(e.cy) || !Number.isFinite(e.zoom) || e.zoom <= 0) return;
    const n = this.limits();
    let s = e;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, e.zoom)), r = n.rect, i = Math.max(0, n.viewport.width / 2 - oc) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - oc) / o, c = (l, h, u) => Math.max(h, Math.min(u, l));
      s = { zoom: o, cx: c(e.cx, r.x - i, r.x + r.width + i), cy: c(e.cy, r.y - a, r.y + r.height + a) };
    }
    this.move = { from: s, to: { kind: "view", view: s }, start: this.now(), duration: 0 }, this.hooks.invalidate();
  }
  panBy(e, n) {
    const s = this.current();
    s && this.place({ cx: s.cx - e / s.zoom, cy: s.cy - n / s.zoom, zoom: s.zoom });
  }
  zoomAt(e, n, s) {
    const o = this.current(), r = this.last;
    if (!o || !r) return;
    const i = this.limits(), a = i ? Math.max(i.min, Math.min(i.max, o.zoom * s)) : o.zoom * s, c = xx(o, r.viewport, e, n), l = wx(r.viewport);
    this.place({ cx: c.x - (e - l.x) / a, cy: c.y - (n - l.y) / a, zoom: a });
  }
  select(e) {
    const n = this.resolve(e, this.drawnIds());
    return this.selection = n.applied, this.sync(), this.hooks.invalidate(), n;
  }
  point(e, n) {
    const s = this.source()?.drill;
    let o = this.drawnIds();
    if (s) {
      const i = this.where().local, a = this.scope()?.openPath ?? [];
      for (const c of e) {
        if (!this.known(c) || o.has(c)) continue;
        const l = $h(this.source(), i, c);
        if (l == null || !a.every((u) => s.holders(c).includes(u))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const h = this.pointOpened;
        this.setOpen(l, { kind: "step" }), this.pointOpened = h, o = this.drawnIds();
        break;
      }
    }
    const r = this.resolve(e, o);
    return this.pointPlace = null, this.pointing = r.applied.length > 0 ? { ids: r.applied, text: typeof n.text == "string" && n.text !== "" ? n.text : null } : null, n.zoom === !0 && r.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: r.applied } }), this.hooks.invalidate(), r;
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const e = this.pointOpened;
    if (this.pointOpened = null, e) {
      const n = this.effectiveOpen();
      this.open = e.before, n !== this.effectiveOpen() && (this.openMove = { from: n, start: this.now() }), this.prune(), this.sync();
    }
    this.moveCamera({ kind: "step" });
  }
  fit(e) {
    if (e === void 0)
      return this.move && this.moveCamera({ kind: "step" }), { applied: [], skipped: [] };
    const n = this.resolve(e, this.drawnIds());
    return n.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: n.applied } }), n;
  }
  noteOf(e) {
    const n = this.scope();
    if (!n) return null;
    const s = Sh(n, e), o = n.source.facts(e, s);
    return o?.note !== void 0 ? { title: s.label(e), text: o.note } : null;
  }
  draw(e, n, s, o, r) {
    this.last = { view: e, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== e && (this.signs?.root.remove(), this.signs = new Qa(this.doc, this.signParent), this.signsView = e);
    const i = (F) => dn(s, o, F.x, F.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const c = this.focusShown ? this.focus : null;
    c !== null && a.add(c);
    const l = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const F of this.shapes()) a.has(F.id) && l.set(F.id, [...l.get(F.id) ?? [], F]);
    const h = n.frame?.objects, u = [...l].map(([F, he]) => ({
      shapes: he,
      selected: this.selection.includes(F),
      hovered: this.hover?.id === F,
      focused: c === F,
      pointed: this.pointing?.ids.includes(F) === !0,
      opacity: h?.get(F)?.visible ?? 1
    }));
    this.signs?.draw(u, i), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (F) => {
      const he = l.get(F);
      if (!he || he.length === 0) return null;
      const fe = he.map((J) => Ya(J, i)), ne = Math.min(...fe.map((J) => J.x)), re = Math.min(...fe.map((J) => J.y));
      return { x: ne, y: re, width: Math.max(...fe.map((J) => J.x + J.width)) - ne, height: Math.max(...fe.map((J) => J.y + J.height)) - re };
    }, p = this.hover, m = p && this.now() - p.since >= sc ? this.noteOf(p.id) : null, b = p && m ? f(p.id) : null;
    this.noteTip.draw(m?.title ?? null, b ? m?.text ?? null : null, b && m ? this.noteTip.place(b, this.noteTip.measureText(m.title, m.text), d) : null);
    const g = this.pointing?.ids[0], w = this.pointing?.text ?? null, x = g !== void 0 && w !== null ? f(g) : null;
    if (!x || w === null || g === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [g, w, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && r) && (this.pointPlace = { key: v, place: this.hooks.placeNote(w, x, e, n.step, s, o) });
    const k = this.pointPlace.place, M = x.x + x.width / 2, O = x.y + x.height / 2, S = M + k.dx, A = O + k.dy, z = Math.max(S, Math.min(M, S + k.width)), R = Math.max(A, Math.min(O, A + k.height)), V = Math.max(x.x, Math.min(z, x.x + x.width)), G = Math.max(x.y, Math.min(R, x.y + x.height));
    this.pointTip.draw(null, w, { x: S, y: A }, [z, R, V, G]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Eh(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: zb(t),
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
const Sx = ["light", "dark", "auto"], _x = ["full", "reduced", "auto"], ic = ["step", "error", "select", "interact"], ac = hc([]);
let Ex = 0;
const zx = 16 / 9;
class _o {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? vh(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = cc(o.theme ?? "auto"), this.motionSetting = lc(o.motion ?? "auto"), this.current = i, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Ex)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [q0(this.prefix), Y0, ...[...us.values()].map((d) => d.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS($l, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = E(a, "g", { class: "rv-stage" }, this.svg), this.hud = new X0(a, this.svg, e.measure);
    const l = E(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(l, this.hud.root.firstChild);
    const h = E(a, "g", { class: "rv-viewer-hud" }, this.hud.root), u = o.interactive ?? !0;
    this.viewer = new Mx(
      this.program,
      () => this.current,
      () => e.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, m, b, g) => this.placeNote(d, f, p, m, b, g),
        emitSelect: (d) => this.emit("select", d),
        emitInteract: (d) => this.emit("interact", { kind: d }),
        emitError: (d) => this.emit("error", d),
        invalidate: () => this.invalidate()
      },
      u,
      a,
      l,
      h,
      e.measure
    ), this.input = u ? new nx(this.root, this.viewer, () => e.now()) : null, this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const d of this.program.scenes) this.createView(d);
    n.appendChild(this.root), this.enterStep(i, !1), this.cleanups.push(e.observeSize(n, (d, f) => this.resize(d, f)));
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
  timeline = ac;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : zx;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), o = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    C(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(e.index, { view: o, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : ac, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    if (this.guard(), this.checkStep(e), e === this.current)
      return this.viewer.returnToStep(), Promise.resolve({ completed: !0 });
    const s = e >= 0 && (n.animate ?? e === this.current + 1), o = this.sceneChanges(e);
    this.settle(!1), this.viewer.discard(), this.enterStep(e, s), this.running = !0;
    const r = new Promise((i) => {
      this.pending = { resolve: i, kind: s ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(e), this.viewer.afterStep(o), r;
  }
  sceneChanges(e) {
    return this.program.sceneOf(e).index !== this.program.sceneOf(this.current).index;
  }
  next() {
    return this.guard(), this.current + 1 >= this.program.length ? Promise.resolve({ completed: !0 }) : this.setStep(this.current + 1);
  }
  prev() {
    return this.guard(), this.current <= -1 ? Promise.resolve({ completed: !0 }) : this.setStep(this.current - 1, { animate: !1 });
  }
  seek(e, n) {
    if (this.guard(), this.checkStep(e), typeof n != "number" || !Number.isFinite(n) || n < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(n)}.`);
    const s = e !== this.current, o = s && this.sceneChanges(e);
    this.runWithin = null, this.settle(!1), s && this.viewer.discard(), s ? this.enterStep(e, !0) : this.refreshRetiming(), this.t = e >= 0 ? n : 0, this.running = !1, this.lastTime = null, s && this.emitStep(e), s && this.viewer.afterStep(o), this.drawNow();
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
    this.guard(), this.themeSetting = cc(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = lc(e), this.applyMotion();
  }
  select(e) {
    return this.guard(), this.viewer.select(Wo(e));
  }
  clearSelection() {
    this.guard(), this.viewer.select([]);
  }
  getSelection() {
    return this.guard(), this.viewer.payload();
  }
  point(e, n = {}) {
    if (this.guard(), typeof n != "object" || n === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(Wo(e), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(e) {
    return this.guard(), this.viewer.fit(e === void 0 ? void 0 : Wo(e));
  }
  setSelectHandler(e) {
    this.viewer.onSelect = e;
  }
  on(e, n) {
    if (this.guard(), !ic.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${ic.join(", ")}.`);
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
      this.input?.destroy(), this.viewer.destroy();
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
      if (this.width = o, this.height = r, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), s && !this.hasSize() && this.settle(!0), this.hasSize()) {
        let i = !1;
        for (const a of [...this.views.values()])
          a.view.fits(this.aspect()) || (this.createView(a.scene), i = !0);
        i && this.viewer.relayout();
      }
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, Lh(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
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
    return n === void 0 && (n = ls(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: yh.pad };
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
    const o = e >= 0 ? this.program.at(e).step : -1, r = this.viewer.frame(n, o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), c = { step: o, frame: r }, l = this.viewer.camera(a.view, s.view, c, i), h = this.viewer.steering(), u = h ? 1 : r.common.camera.fade, d = this.timeline.byId.get("scene"), f = e > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? tt(d, this.t) : 1, m = [...r.common.titles], b = [], g = f ? this.program.sceneOf(e - 1) : null;
    for (const [k, M] of this.views)
      k !== n.index && k !== g?.index && C(M.view.element, "visibility", "hidden");
    if (g && g.index !== n.index) {
      const k = this.views.get(g.index);
      if (k) {
        const M = this.program.at(e - 1).step, O = g.engine.leaving(M, this.t, this.motion), S = this.viewport(g), A = ss(k.view.bounds(O.common.camera.to, { step: M, frame: O }), S);
        this.place(k, A, 1, S), C(k.view.element, "visibility", null), q(k.view.element, 1 - p), k.view.draw(O, { zoom: A.zoom, fromZoom: A.zoom, toZoom: A.zoom, p: 1 }), m.push(...O.common.titles.map((z) => ({ ...z, opacity: z.opacity * (1 - p) })));
        for (const z of O.common.callouts) b.push({ frame: { ...z, opacity: z.opacity * (1 - p) }, placed: k, at: { step: M, frame: O }, camera: A, target: A, viewport: S });
      }
    }
    const w = r.common.camera.p, x = !h && this.running && !f && r.common.camera.fade >= 1 && w > 0 && w < 1, v = h ? l : x ? a.from : a.view;
    this.place(s, v, u, i), this.composite(x ? { from: a.from, view: a.view, viewport: i } : null), C(s.view.element, "visibility", null), q(s.view.element, p), s.view.draw(r, h ? { zoom: l.zoom, fromZoom: l.zoom, toZoom: l.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: w }), this.crossFade(s, a.from, u, i), this.hud.drawTitles(m, this.width);
    for (const k of r.common.callouts) {
      const M = k.step === o ? a.to : a.from;
      b.push({ frame: k, placed: s, at: c, camera: l, target: M, viewport: i });
    }
    return this.drawNotes(b), this.viewer.draw(s.view, c, l, i, h ? !this.viewer.busy() : w >= 1), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = ss(e.bounds(r.from, { step: s - 1, frame: n }), o), a = ss(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: xh(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = Tn(n, o);
    C(e.view.world, "transform", st(r.x, r.y, r.scale)), q(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const o = Tn(e.from, e.viewport), r = Tn(e.view, e.viewport), i = r.scale / o.scale, a = r.x - i * o.x, c = r.y - i * o.y;
      n = `translate(${$(a)}px, ${$(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = st(-a / i, -c / i, 1 / i);
    }
    C(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = Tn(n, o), a = E(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: st(i.x, i.y, i.scale) });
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
      const x = dn(s, o, w.x, w.y);
      return { x: x.x, y: x.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((w) => w.map((x) => dn(s, o, x.x, x.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, xe.titleMax + 40), height: xe.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, b = [], g = (c?.focus ?? []).flatMap((w) => {
      const x = h.anchor(w, u);
      return x ? [d(x)] : [];
    });
    return l.forEach((w, x) => {
      const v = h.anchor(w.at, u);
      if (!v) return;
      const k = d(v), M = this.hud.place(w.text, k, p, b, m, g);
      b.push({ bubble: { x: k.x + k.width / 2 + M.dx, y: k.y + k.height / 2 + M.dy, width: M.width, height: M.height }, leader: this.hud.leader(k, M) }), a.set(`callout:${String(n)}:${String(x)}`, M);
    }), a;
  }
  screenObstacles(e, n, s, o, r) {
    const i = e.obstacles(n), a = {
      rects: i.rects.map((c) => {
        const l = dn(s, o, c.x, c.y);
        return { x: l.x, y: l.y, width: c.width * s.zoom, height: c.height * s.zoom };
      }),
      lines: i.lines.map((c) => c.map((l) => dn(s, o, l.x, l.y)))
    };
    return (this.titleInsets.get(r) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, xe.titleMax + 40), height: xe.titleY + 44 }), a;
  }
  placeNote(e, n, s, o, r, i) {
    const a = this.program.sceneOf(this.current).index, c = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(e, n, this.screenObstacles(s, o, r, i, a), [], c);
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = dn(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Wo(t) {
  if (!Array.isArray(t)) throw new TypeError("Give the ids as an array of strings.");
  return t;
}
function cc(t) {
  if (!Sx.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function lc(t) {
  if (!_x.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Ox(t, e) {
  if (!(t instanceof _o)) throw new TypeError("onSelect needs a visual made by this library.");
  t.setSelectHandler(e);
}
function Tx(t, e, n, s) {
  if (!(t instanceof _o)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function Ax(t, e, n, s = {}) {
  return new _o(t, e, n, s, ni(n));
}
function Px(t, e, n, s = {}) {
  return new _o(t, e, n, s);
}
function Fx(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Px(Eh(t.ownerDocument), t, e, n);
}
const Rx = 900;
function Go(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Ho() {
  return [...us.keys()];
}
function Ix(t) {
  const e = [];
  if (!Go(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${be(Ho())}.` });
  else if (!us.has(n)) {
    const s = ho.includes(n), o = s ? void 0 : ot(n, Ho());
    e.push({
      path: "template",
      message: s ? `The template ${T(n)} is not drawn by this build of the library.` : `Unknown template ${T(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${be(Ho())}.`
    });
  }
  if (!Go(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    Lx.has(s) || e.push({ path: Qt([s]), message: `A visual has no field ${T(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(s)} into "data" if it belongs to the scene, or remove it.` });
  return Go(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Cx(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const jx = /* @__PURE__ */ new Set(["template", "steps"]), Lx = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Nx(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return jx.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Bo(t) {
  return t.map((e) => ({ ...e, path: Nx(e.path) }));
}
function zh(t) {
  const e = Ix(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = bh(Cx(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Bo(n.warnings) } : { ok: !1, issues: Bo(n.issues), warnings: Bo(n.warnings) };
}
function Zx(t, e, n, s) {
  const o = zh(n);
  if (!o.ok) throw new Mr(o.issues, o.warnings);
  const r = s.theme, i = Ax(t, e, o.value, { theme: r, step: -1 }), a = s.onSelect;
  typeof a == "function" && Ox(i, (l) => a(l));
  const c = s.fullLength === !0 ? null : Rx;
  return {
    viz: i,
    goTo(l, h) {
      Tx(i, l, h.animate, c);
    },
    destroy() {
      i.destroy();
    }
  };
}
function Wx(t, e, n) {
  const s = zh(t);
  if (!s.ok) throw new Mr(s.issues, s.warnings);
  const o = ni(s.value), r = n ?? o.length - 1;
  if (typeof r != "number" || !Number.isInteger(r) || r < -1 || r >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(r)}.`);
  if (typeof e != "string") return null;
  const i = o.sceneOf(r), a = i.engine.selection;
  if (!a) return null;
  const c = r >= 0 ? o.at(r).step : -1;
  return ox(i.scene, a, { index: r, step: c, sceneNumber: i.index + 1, sceneCount: o.scenes.length }, e);
}
function Gx(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return Zx(Eh(t.ownerDocument), t, e, n);
}
export {
  Mr as VizValidationError,
  Fx as createViz,
  Wx as describeElement,
  Dx as listSteps,
  Gx as mount,
  bh as validateScene,
  zh as validateVisual
};
