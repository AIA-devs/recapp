const jc = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Fn(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : jc.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class zo {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(ir([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(ir([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new zo([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function ir(t, e, n) {
  const s = { path: Fn(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class Ui extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function Lc(t, e) {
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
function Ce(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Ve(t, e, n) {
  return t + (e - t) * n;
}
function ht(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const Nc = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Zc = ["insert", "update", "delete", "addColumn", "removeColumn"], ve = {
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
function Oo(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Nc) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of Zc) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const Dc = Oo();
function Hi(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", o = e.kinds ?? Dc, r = t.some((v) => v.timing.at === "lead") ? ve.lead : 0, i = t.some((v) => v.kind === "appear") ? r + ve.main : r, a = /* @__PURE__ */ new Map();
  let c = i, l = i, h = i, u = !0;
  for (const v of t) {
    const w = v.timing;
    switch (w.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: ve.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: r, duration: w.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: i, duration: w.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: i, duration: w.segments.reduce(($, z) => $ + z.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: c, duration: w.duration }), c += w.duration;
        break;
      case "packet":
        !u && !w.withPrevious && (l = h), u = !1, a.set(v.id, { seed: v, start: l, duration: w.duration }), h = Math.max(h, l + w.duration);
        break;
    }
  }
  for (const [v, w] of n) {
    const $ = a.get(v);
    $ && ($.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, w) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, w));
  };
  for (const v of a.values()) {
    const w = v.seed.timing;
    if (w.at === "packet" && f(w.arrives, v.start + v.duration), w.at === "mover") {
      let $ = v.start;
      for (const z of w.segments) {
        $ += z.duration;
        for (const S of z.arrives) f(S, $);
      }
      f(w.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const w = v.seed.waitFor;
    if (w === void 0) continue;
    const $ = d.get(w);
    $ !== void 0 && (p.add(v.seed.id), v.duration = ve.wait, n.has(v.seed.id) || (v.start = $));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = r), v.duration = ve.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, y = [...a.values()].sort((v, w) => v.start - w.start || m(v.seed) - m(w.seed) || v.seed.stepOrder - w.seed.stepOrder || v.seed.sceneOrder - w.seed.sceneOrder || Fc(v.seed.id, w.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, k = 1 / 0, _ = -1 / 0;
  for (const v of y)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (k = Math.min(k, v.start), _ = Math.max(_, v.start + v.duration));
  return {
    motion: s,
    actions: y,
    byId: new Map(y.map((v) => [v.id, v])),
    runEnd: b,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: k === 1 / 0 ? null : { p0: k, p1: _ }
  };
}
function Fc(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function Xe(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Ce((e - t.start) / t.duration) : 1;
}
function Gc(t, e, n) {
  const s = t.runEnd, o = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < o ? (n - e.start) / e.duration : null;
  const { p0: r, p1: i } = t.packetSpan, a = s + ve.pause;
  if (n < a) return null;
  const c = i - r + ve.pause, l = Math.floor((n - a) / c), h = n - (a + l * c), u = e.start - r;
  return h >= u && h < u + e.duration ? (h - u) / e.duration : null;
}
function Wc(t) {
  return t === "reduced" ? ve.reduced : ve.leave;
}
function Ln(t, e) {
  return 1 - Ce(t / (e === "reduced" ? ve.reduced : ve.leave));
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
}, Ue = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function so(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, o]) => e.indexOf(+s) === -1).map(([s, o]) => o);
}
function ar(t, e = "|") {
  return t.map((n) => Yi(n)).join(e);
}
function oo(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class Uc {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function To(t) {
  return new Uc(t);
}
function Hc(t) {
  return t == null;
}
function Po(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function Bc(t, e) {
  const n = t / e, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function Wt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Bi(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function zt(t) {
  return Bi(t._zod.def) ?? t._zod.def.shape;
}
function Vi(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return Wt(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Ji(t, e, n) {
  e in t ? Wt(t, e, n) : t[e] = n;
}
function Qt(t, e, n, s) {
  const o = zt(e);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? Vi(t, r, () => {
      const a = e._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : Ji(t, r, s ? s(i.value, r) : i.value));
  }
}
function Vc(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? Vi(t, n, () => e[n]) : Ji(t, n, s.value));
  }
}
function ot(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function Jc(t) {
  return JSON.stringify(t);
}
function qc(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const qi = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function gs(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const Kc = /* @__PURE__ */ To(() => {
  if (pt.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function fn(t) {
  if (gs(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(gs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Ki(t) {
  return fn(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Yc = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function pn(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Ut(t, e, n) {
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
function Yi(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function Xc(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const Xi = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Qc = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function el(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return Qt(r, t, Rs(t, e)), Ut(t, ot(n, { shape: r, checks: [] }));
}
function Rs(t, e) {
  const n = zt(t), s = [];
  for (const o of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    e[o] && s.push(o);
  }
  return s;
}
function tl(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(Rs(t, e)), i = {};
  return Qt(i, t, Reflect.ownKeys(zt(t)).filter((a) => !r.has(a))), Ut(t, ot(n, { shape: i, checks: [] }));
}
function nl(t, e) {
  if (!fn(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const o = zt(t);
    for (const r of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return Ut(t, ot(t._zod.def, { shape: Qi(t, e) }));
}
function Qi(t, e) {
  const n = {};
  return Qt(n, t, Reflect.ownKeys(zt(t))), Vc(n, e), n;
}
function sl(t, e) {
  if (!fn(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return Ut(t, ot(t._zod.def, { shape: Qi(t, e) }));
}
function ol(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Qt(n, t, Reflect.ownKeys(zt(t))), Qt(n, e, Reflect.ownKeys(zt(e)));
  const s = ot(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return Ut(t, s);
}
function cr(t, e, n, s = "partial") {
  const r = e._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Rs(e, n)) : void 0, c = {};
  return Qt(c, e, Reflect.ownKeys(zt(e)), t && ((l, h) => a && !a.has(h) ? l : new t({ type: "optional", innerType: l }))), Ut(e, ot(e._zod.def, { shape: c, checks: [] }));
}
function rl(t, e, n) {
  const s = n ? new Set(Rs(e, n)) : void 0, o = {};
  return Qt(o, e, Reflect.ownKeys(zt(e)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new t({ type: "nonoptional", innerType: r })
  )), Ut(e, ot(e._zod.def, { shape: o }));
}
function _t(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function il(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function ln(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function $n(t) {
  return typeof t == "string" ? t : t?.message;
}
function lr(t) {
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
function ro(t, e, n) {
  var s;
  for (let o = e; o < t.length; o++)
    (s = t[o]).schema ?? (s.schema = n);
}
function Nt(t, e, n) {
  var s;
  const o = t.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const r = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : $n(t.inst?._zod.def?.error?.(t)) ?? $n(r?.(t)) ?? $n(e?.error?.(t)) ?? $n(n.customError?.(t)) ?? $n(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const al = /[\uD800-\uDBFF]/;
function Ao(t) {
  const e = t.length;
  if (!al.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Ro(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function cl(t) {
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
function Nn(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function ll(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : hl(t, n, s.value);
  }
}
function Zt(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function ea(t, e, n) {
  return Zt(t, e, n, !1);
}
function ta(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Zt(this, n, s(this));
      },
      set(o) {
        Zt(this, n, o);
      }
    });
  }
  return e;
}
function hl(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : Zt(this, e, n.bind(this));
    },
    set(s) {
      Zt(this, e, s);
    }
  });
}
function ul(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Zs, Rt = !1;
const dl = {
  configurable: !0,
  get() {
    Rt = !0;
  }
};
function pe(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && Zs !== t._zod) {
    Zs = void 0;
    return;
  }
  Zs = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, dl);
      const o = Rt;
      Rt = !1;
      try {
        const r = n(this);
        return Rt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r }), Rt = Rt || o, r;
      } catch (r) {
        throw delete this[e], Rt = Rt || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o });
    }
  });
}
function fl(t, e, n, s) {
  const o = ul(t, e);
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
const pl = "~constantCatch";
function ml(t) {
  const e = () => t;
  return e[pl] = !0, e;
}
var hr;
const Ds = { value: void 0, enumerable: !1 };
let ur = "captureStackTrace" in Error ? Error : null;
function gl(t) {
  const e = ur;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return ur = null, new t();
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
      Ds.value = new r(f);
      try {
        Object.defineProperty(d, "_zod", Ds);
      } finally {
        Ds.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), y = d._zod.constr.prototype;
      let b = m;
      for (; b && b !== y; )
        b = Object.getPrototypeOf(b);
      const k = b ?? m;
      a.has(k) || (a.add(k), ll(k, i));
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
    const f = s?.Parent ? gl(h) : this;
    c(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const y of p)
        y();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(u, "init", { value: c }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(u, "name", { value: t }), u;
}
class Kt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class na extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(hr = globalThis).__zod_globalConfig ?? (hr.__zod_globalConfig = {});
const pt = globalThis.__zod_globalConfig;
function kt(t) {
  return t && Object.assign(pt, t), pt;
}
function bl() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, oo, 2)), t.message;
}
function yl(t) {
  this._zod.message = t;
}
const vl = {
  get: bl,
  set: yl,
  enumerable: !0,
  configurable: !0
}, Fs = { value: void 0, enumerable: !1 }, dr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), wl = (t, e) => {
  t.name = "$ZodError", Fs.value = e, Object.defineProperty(t, "issues", Fs), Fs.value = void 0, Object.defineProperty(t, "message", vl);
  const n = Object.getPrototypeOf(t);
  dr.has(n) || (dr.add(n), Object.defineProperty(n, "toString", {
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
}, xl = A("$ZodError", wl);
function kl(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function $l(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const o of t.issues)
    o.path.length > 0 ? kl(n, o.path[0], () => []).push(e(o)) : s.push(e(o));
  return { formErrors: s, fieldErrors: n };
}
function Ml(t, e = (n) => n.message) {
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
function Is(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const Io = (t) => {
  const e = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new Kt();
    if (a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Nt(l, i, kt())));
      throw qi(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Co = (t) => {
  const e = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (r?.Err ?? t)(a.issues.map((l) => Nt(l, i, kt())));
      throw qi(c, r?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, jo = (t) => (e, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = e._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new Kt();
  return r.issues.length ? sa(t, r.issues, o) : { success: !0, data: r.value };
};
function sa(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((o) => Nt(o, n, kt()))), e = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, e = void 0, n = void 0;
    }
  };
}
const Lo = (t) => async (e, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = e._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? sa(t, r.issues, o) : { success: !0, data: r.value };
}, _l = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Sl = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), El = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== _l)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return zl(t, e, n);
});
function zl(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = t._zod.bag.fallbackRun;
  let r;
  if (o ? (s[Sl] = !0, r = o({ value: e, issues: [] }, s)) : r = t._zod.run({ value: e, issues: [] }, s), r instanceof Promise)
    throw new Kt();
  return r.issues.length === 0;
}
const Ol = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = t._zod.run({ value: e, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Tl = (t) => {
  const e = Io(t), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return e(s, o, a, Is(n, i));
  };
  return n;
}, Pl = (t) => {
  const e = Io(t), n = (s, o, r, i) => e(s, o, r, Is(n, i));
  return n;
}, Al = (t) => {
  const e = Co(t), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await e(s, o, a, Is(n, i));
  };
  return n;
}, Rl = (t) => {
  const e = Co(t), n = async (s, o, r, i) => await e(s, o, r, Is(n, i));
  return n;
}, Il = (t) => (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return jo(t)(e, n, o);
}, Cl = (t) => (e, n, s) => jo(t)(e, n, s), jl = (t) => async (e, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Lo(t)(e, n, o);
}, Ll = (t) => async (e, n, s) => Lo(t)(e, n, s), Nl = /^[cC][0-9a-z]{6,}$/, Zl = /^[0-9a-z]+$/, Dl = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Fl = /^[0-9a-vA-V]{20}$/, Gl = /^[A-Za-z0-9]{27}$/, Wl = /^[a-zA-Z0-9_-]{21}$/;
function Ul(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const Hl = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, Bl = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, fr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, Vl = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Jl = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function ql() {
  return new RegExp(Jl, "u");
}
const Kl = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Yl = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Xl = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, Ql = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, eh = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, th = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, nh = /^https?$/, sh = /^\+[1-9]\d{6,14}$/, oa = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function oh(t) {
  return new RegExp(`^${t}$`);
}
const rh = /* @__PURE__ */ oh(oa);
function io(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function ih(t) {
  return new RegExp(`^${io(t)}$`);
}
function ah(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${io({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${io({ precision: t.precision })}` : n;
  return new RegExp(`^${oa}T(?:${s})$`);
}
const ch = /^[\s\S]{0,}$/, lh = /^-?\d+$/, No = /^-?\d+(?:\.\d+)?$/, hh = /^(?:true|false)$/i, uh = /^[^A-Z]*$/, dh = /^[^a-z]*$/, nt = /* @__PURE__ */ A("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), Zo = (t) => {
  const e = t.value;
  return !Hc(e) && e.length !== void 0;
}, bs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, ra = /* @__PURE__ */ A("$ZodCheckLessThan", (t, e) => {
  nt.init(t, e);
  const n = bs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: bs[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), ia = /* @__PURE__ */ A("$ZodCheckGreaterThan", (t, e) => {
  nt.init(t, e);
  const n = bs[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: bs[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), fh = /* @__PURE__ */ A("$ZodCheckMultipleOf", (t, e) => {
  nt.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : Bc(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), ph = /* @__PURE__ */ A("$ZodCheckNumberFormat", (t, e) => {
  nt.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [o, r] = Xi[e.format];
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
}), mh = /* @__PURE__ */ A("$ZodCheckMaxLength", (t, e) => {
  var n;
  nt.init(t, e), (n = t._zod.def).when ?? (n.when = Zo), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > e.maximum ? Ao(o) : r) <= e.maximum)
      return;
    const a = Ro(o);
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
}), gh = /* @__PURE__ */ A("$ZodCheckMinLength", (t, e) => {
  var n;
  nt.init(t, e), (n = t._zod.def).when ?? (n.when = Zo), t._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= e.minimum && r < e.minimum * 2 ? Ao(o) : r) >= e.minimum)
      return;
    const a = Ro(o);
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
}), bh = /* @__PURE__ */ A("$ZodCheckLengthEquals", (t, e) => {
  var n;
  nt.init(t, e), (n = t._zod.def).when ?? (n.when = Zo), t._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= e.length && r <= e.length * 2 ? Ao(o) : r;
    if (i === e.length)
      return;
    const a = Ro(o), c = i > e.length;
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
}), Cs = /* @__PURE__ */ A("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  nt.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (o) => {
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
}), yh = /* @__PURE__ */ A("$ZodCheckRegex", (t, e) => {
  Cs.init(t, e), t._zod.check = (n) => {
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
}), vh = /* @__PURE__ */ A("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = uh), Cs.init(t, e);
}), wh = /* @__PURE__ */ A("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = dh), Cs.init(t, e);
}), xh = /* @__PURE__ */ A("$ZodCheckIncludes", (t, e) => {
  nt.init(t, e);
  const n = pn(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), kh = /* @__PURE__ */ A("$ZodCheckStartsWith", (t, e) => {
  nt.init(t, e);
  const n = new RegExp(`^${pn(e.prefix)}.*`);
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
}), $h = /* @__PURE__ */ A("$ZodCheckEndsWith", (t, e) => {
  nt.init(t, e);
  const n = new RegExp(`.*${pn(e.suffix)}$`);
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
}), Mh = /* @__PURE__ */ A("$ZodCheckOverwrite", (t, e) => {
  nt.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class _h {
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
const Sh = {
  major: 4,
  minor: 6,
  patch: 7
}, Me = /* @__PURE__ */ A("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = Sh;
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
      let h = _t(a), u;
      for (const d of c) {
        if (d._zod.def.when) {
          if (il(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Kt();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (ro(a.issues, f, t), h || (h = _t(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          ro(a.issues, f, t), h || (h = _t(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, i = (a, c, l) => {
      if (_t(a))
        return a.aborted = !0, a;
      const h = r(c, o, l);
      if (h instanceof Promise) {
        if (l.async === !1)
          throw new Kt();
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
          throw new Kt();
        return l.then((h) => r(h, o, c));
      }
      return r(l, o, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return ea(this, "~standard", ca(this));
  },
  set "~standard"(t) {
    Zt(this, "~standard", t);
  }
}), aa = (t, e) => t.issues.length ? { issues: t.issues.map((n) => Nt(n, e, kt())) } : { value: t.value };
async function Eh(t, e) {
  const n = { async: !0 };
  return aa(await t._zod.run({ value: e, issues: [] }, n), n);
}
function ca(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return aa(s, n);
      } catch {
      }
      return Eh(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Do = /* @__PURE__ */ A("$ZodString", (t, e) => {
  Me.init(t, e), t._zod.pattern = e.pattern ?? ch, t._zod.parse = (n, s) => {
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
}), xe = /* @__PURE__ */ A("$ZodStringFormat", (t, e) => {
  Cs.init(t, e), Do.init(t, e);
}), zh = /* @__PURE__ */ A("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = Bl), xe.init(t, e);
}), Oh = /* @__PURE__ */ A("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = fr(s));
  } else
    e.pattern ?? (e.pattern = fr());
  xe.init(t, e);
}), Th = /* @__PURE__ */ A("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = Vl), xe.init(t, e);
}), la = 1, ys = 2;
function ha(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function Ph(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? ha(t) || ys : Ah(t, e);
}
function Ah(t, e) {
  if (!e.normalize && e.protocol?.source === nh.source && !/^https?:\/\//i.test(t))
    return la;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? ys;
    }
    return new URL(t);
  } catch {
    return ys;
  }
}
const Rh = /[\t\n\r]/g;
function pr(t) {
  return t.replace(Rh, "");
}
function Ih(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function Ch(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const jh = /* @__PURE__ */ A("$ZodURL", (t, e) => {
  xe.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Ph(s, e);
      if (o === la) {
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
      if (o === ys) {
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
        n.value = pr(s);
        return;
      }
      e.hostname && !Ih(o, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !Ch(o, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? o.href : pr(s);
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
}), Lh = /* @__PURE__ */ A("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = ql()), xe.init(t, e);
}), Nh = /* @__PURE__ */ A("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? Wl : Ul(e.length)), xe.init(t, e);
}), Zh = /* @__PURE__ */ A("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = Nl), xe.init(t, e);
}), Dh = /* @__PURE__ */ A("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = Zl), xe.init(t, e);
}), Fh = /* @__PURE__ */ A("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = Dl), xe.init(t, e);
}), Gh = /* @__PURE__ */ A("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = Fl), xe.init(t, e);
}), Wh = /* @__PURE__ */ A("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = Gl), xe.init(t, e);
}), Uh = /* @__PURE__ */ A("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = ah(e)), xe.init(t, e);
}), Hh = /* @__PURE__ */ A("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = rh), xe.init(t, e);
}), Bh = /* @__PURE__ */ A("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = ih(e)), xe.init(t, e);
}), Vh = /* @__PURE__ */ A("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = Hl), xe.init(t, e);
}), Jh = /* @__PURE__ */ A("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = Kl), xe.init(t, e);
}), qh = /^[0-9a-fA-F:.]+$/;
function ua(t) {
  return qh.test(t) ? ha(`http://[${t}]`) : !1;
}
const Kh = /* @__PURE__ */ A("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Yl), xe.init(t, e), t._zod.check = (n) => {
    ua(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Yh = /* @__PURE__ */ A("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = Xl), xe.init(t, e);
});
function Xh(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : ua(n);
}
const Qh = /* @__PURE__ */ A("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = Ql), xe.init(t, e), t._zod.check = (n) => {
    Xh(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function da(t) {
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
const fa = /^[0-9a-zA-Z+/]*={0,2}$/, eu = /* @__PURE__ */ A("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = fa), xe.init(t, e), t._zod.check = (n) => {
    da(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Fo = /^[A-Za-z0-9_-]*$/;
function tu(t) {
  if (!Fo.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return da(n);
}
const nu = /* @__PURE__ */ A("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Fo), xe.init(t, e), t._zod.check = (n) => {
    tu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), su = /* @__PURE__ */ A("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = sh), xe.init(t, e);
});
function ou(t, e = null) {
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
const ru = /* @__PURE__ */ A("$ZodJWT", (t, e) => {
  xe.init(t, e), t._zod.check = (n) => {
    ou(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), pa = /* @__PURE__ */ A("$ZodNumber", (t, e) => {
  Me.init(t, e), t._zod.pattern = No, t._zod.parse = (n, s) => {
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
}), iu = /* @__PURE__ */ A("$ZodNumberFormat", (t, e) => {
  ph.init(t, e), pa.init(t, e);
}), au = /* @__PURE__ */ A("$ZodBoolean", (t, e) => {
  Me.init(t, e), t._zod.pattern = hh, t._zod.parse = (n, s) => {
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
}), cu = /* @__PURE__ */ A("$ZodUnknown", (t, e) => {
  Me.init(t, e), t._zod.parse = (n) => n;
}), lu = /* @__PURE__ */ A("$ZodNever", (t, e) => {
  Me.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function hu(t, e) {
  const n = lr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = t._zod.parse;
  t._zod.parse = (r, i) => {
    const a = e(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of lr(t._zod.def.checks))
        if (a > c && l._zod.def.when(r)) {
          const h = r.issues.length;
          return l._zod.check(r), r.issues[h].continue = !1, ro(r.issues, h, t), r;
        }
    }
    return o(r, i);
  };
}
const uu = (t) => Array.isArray(t) ? t.length : -1;
function mr(t, e, n) {
  t.issues.length && e.issues.push(...ln(n, t.issues)), e.value[n] = t.value;
}
const du = /* @__PURE__ */ A("$ZodArray", (t, e) => {
  Me.init(t, e);
  const n = pt.memoizer;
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
        i.push(h.then((u) => mr(u, s, c)));
      else if (mr(h, s, c), a && h.issues.length !== 0 && _t(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, hu(t, uu);
});
function vs(t, e, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (t.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      e.issues.push(...ln(n, t.issues));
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
const fu = [];
function ma(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : fu, o = s.length ? [...e, ...s] : e;
  for (const i of o)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = Xc(t.shape);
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
function ga(t, e, n, s, o, r, i) {
  const a = [], c = o.keySet, l = o.catchall._zod, h = l.def.type, u = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (_t(n, f))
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
    m instanceof Promise ? t.push(m.then((y) => vs(y, n, p, e, u, d))) : vs(m, n, p, e, u, d);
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
const pu = /* @__PURE__ */ A("$ZodObject", (t, e) => {
  Me.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const h = { ...s };
      return Object.defineProperty(e, "shape", { value: h }), l.raw = h, h;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const o = To(() => ma(e));
  pe(t, "propValues", (l) => {
    const h = l.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || Wt(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const r = gs, i = e.catchall;
  let a;
  const c = pt.memoizer;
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
    for (const y of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (_t(l, m))
          break;
        m = l.issues.length;
      }
      if (y === "__proto__")
        continue;
      const b = f[y], k = b._zod.optin, _ = b._zod.optout, v = b._zod.run({ value: u[y], issues: [] }, h);
      v instanceof Promise ? d.push(v.then((w) => vs(w, l, y, u, k, _))) : vs(v, l, y, u, k, _);
    }
    return i ? ga(d, u, l, h, o.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), mu = /* @__PURE__ */ A("$ZodObjectJIT", (t, e) => {
  pu.init(t, e);
  const n = t._zod.parse, s = To(() => ma(e)), o = pt.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, y = new _h(["payload", "ctx"], { shape: f, inst: t, memo: o, syms: m }), b = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, k = (w, $) => `
          let ${w}_ab = false;
          for (let i = 0; i < ${w}.issues.length; i++) {
            const iss = ${w}.issues[i];
            iss.path = iss.path ? [${$}, ...iss.path] : [${$}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${w}_ab = true;
          }
          if (${w}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    y.write("const input = payload.value;");
    const _ = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const w of p.allKeys)
      _[w] = `key_${v++}`;
    y.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const $ = _[w], z = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : Jc(w), S = `${z} in input`, E = f[w], O = E?._zod?.optin, N = O !== void 0, te = E?._zod?.optout === "optional";
      if (y.write(`const ${$} = ${b(z)};`), N && te) {
        const U = O === "optional" ? `${$}_present` : `${$}.value !== undefined || ${$}_present`;
        y.write(`
        const ${$}_present = ${S};
        if (!${$}.issues.length || ${$}_present) {
          if (${$}.issues.length) {${k($, z)}
          }

          if (${U}) {
            newResult[${z}] = ${$}.value;
          }
        }

      `);
      } else N ? (y.write(`
        if (${$}.issues.length) {${k($, z)}
        }
      `), O === "defaulted" ? y.write(`newResult[${z}] = ${$}.value;`) : y.write(`
        if (${$}.value !== undefined || ${S}) {
          newResult[${z}] = ${$}.value;
        }
      `)) : y.write(`
        const ${$}_present = ${S};
        if (${$}.issues.length) {${k($, z)}
        }
        if (!${$}_present && !${$}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${z}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${$}_present) {
          newResult[${z}] = ${$}.value;
        }

      `);
    }
    return y.write("payload.value = newResult;"), y.write("return payload;"), y.compile();
  };
  let i;
  const a = gs, c = !pt.jitless, h = c && Kc.value, u = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(e.shape)), f = i(f, p), u ? ga([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function gr(t, e, n, s) {
  for (const r of t)
    if (r.issues.length === 0)
      return e.value = r.value, e;
  const o = t.filter((r) => !_t(r));
  return o.length === 1 ? (e.value = o[0].value, o[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((r) => r.issues.map((i) => Nt(i, s, kt())))
  }), e);
}
const gu = /* @__PURE__ */ A("$ZodUnion", (t, e) => {
  Me.init(t, e), pe(t, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), pe(t, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), pe(t, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), pe(t, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => Po(r.source)).join("|")})$`);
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
    return r ? Promise.all(i).then((a) => gr(a, s, t, o)) : gr(i, s, t, o);
  };
}), bu = /* @__PURE__ */ A("$ZodIntersection", (t, e) => {
  Me.init(t, e), t._zod.parse = (n, s) => {
    const o = n.value, r = e.left._zod.run({ value: o, issues: [] }, s), i = e.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([c, l]) => br(n, c, l)) : br(n, r, i);
  };
});
function ao(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (fn(t) && fn(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((r) => n.indexOf(r) !== -1), o = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = ao(t[r], e[r]);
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
      const o = t[s], r = e[s], i = ao(o, r);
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
function br(t, e, n) {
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
  const c = ao(e.value, n.value);
  if (!c.valid) {
    if (_t(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const yu = /* @__PURE__ */ A("$ZodRecord", (t, e) => {
  Me.init(t, e);
  const n = pt.memoizer;
  n?.attach(t), t._zod.parse = (s, o) => {
    const r = s.value;
    if (!fn(r))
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
              issues: u.issues.map((p) => Nt(p, o, kt())),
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
            p.issues.length && s.issues.push(...ln(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...ln(h, f.issues)), s.value[d] = f.value);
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
        if (typeof l == "string" && No.test(l) && h.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          e.mode === "loose" ? s.value[l] = r[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => Nt(p, o, kt())),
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
          p.issues.length && s.issues.push(...ln(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...ln(l, f.issues)), s.value[d] = f.value);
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
}), vu = /* @__PURE__ */ A("$ZodEnum", (t, e) => {
  Me.init(t, e);
  const n = so(e.entries), s = new Set(n);
  t._zod.values = s, pe(t, "pattern", (o) => {
    const r = so(o.def.entries).filter((i) => Yc.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => pn(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), o;
  };
}), wu = /* @__PURE__ */ A("$ZodLiteral", (t, e) => {
  Me.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, pe(t, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? pn(r) : r ? pn(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: r,
      inst: t
    }), s;
  };
}), xu = /* @__PURE__ */ A("$ZodTransform", (t, e) => {
  Me.init(t, e), t._zod.optin = "optional", pt.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new na(t.constructor.name);
    const o = e.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new Kt();
    return n.value = o, n;
  };
});
function yr(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const ba = /* @__PURE__ */ A("$ZodOptional", (t, e) => {
  Me.init(t, e), pe(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", pe(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), pe(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Po(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => yr(n, r)) : yr(n, o);
    }
    return e.innerType._zod.run(n, s);
  };
}), ku = /* @__PURE__ */ A("$ZodExactOptional", (t, e) => {
  ba.init(t, e), pe(t, "values", (n) => n.def.innerType._zod.values), pe(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), $u = /* @__PURE__ */ A("$ZodNullable", (t, e) => {
  Me.init(t, e), pe(t, "optin", (n) => n.def.innerType._zod.optin), pe(t, "optout", (n) => n.def.innerType._zod.optout), pe(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Po(s.source)}|null)$`) : void 0;
  }), pe(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), Mu = /* @__PURE__ */ A("$ZodDefault", (t, e) => {
  Me.init(t, e), t._zod.optin = "defaulted", pe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => vr(r, e)) : vr(o, e);
  };
});
function vr(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const _u = /* @__PURE__ */ A("$ZodPrefault", (t, e) => {
  Me.init(t, e), t._zod.optin = "defaulted", pe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), Su = /* @__PURE__ */ A("$ZodNonOptional", (t, e) => {
  Me.init(t, e), pe(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => wr(r, t)) : wr(o, t);
  };
});
function wr(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function xr(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((o) => Nt(o, s, kt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const Eu = /* @__PURE__ */ A("$ZodCatch", (t, e) => {
  Me.init(t, e), pe(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), pe(t, "optout", (n) => n.def.innerType._zod.optout), pe(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => xr(n, r, e, s)) : xr(n, o, e, s);
  };
}), zu = /* @__PURE__ */ A("$ZodPipe", (t, e) => {
  Me.init(t, e), pe(t, "values", (n) => n.def.in._zod.values), pe(t, "optin", (n) => n.def.in._zod.optin), pe(t, "optout", (n) => n.def.out._zod.optout), pe(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const r = e.out._zod.run(n, s);
      return r instanceof Promise ? r.then((i) => Jn(i, e.in, s)) : Jn(r, e.in, s);
    }
    const o = e.in._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Jn(r, e.out, s)) : Jn(o, e.out, s);
  };
});
function Jn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const Ou = /* @__PURE__ */ A("$ZodReadonly", (t, e) => {
  Me.init(t, e), pe(t, "propValues", (n) => n.def.innerType._zod.propValues), pe(t, "values", (n) => n.def.innerType._zod.values), pe(t, "optin", (n) => n.def.innerType?._zod?.optin), pe(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const o = e.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(kr) : kr(o);
  };
});
function kr(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const Tu = /* @__PURE__ */ A("$ZodCustom", (t, e) => {
  nt.init(t, e), Me.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, o = e.fn(s);
    if (o instanceof Promise)
      return o.then((r) => $r(r, n, s, t));
    $r(o, n, s, t);
  };
});
function $r(t, e, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), e.issues.push(Nn(o));
  }
}
class Pu extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const co = "~memo", Mr = [];
function ya(t) {
  return t !== null && typeof t == "object";
}
function Gs(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const va = /* @__PURE__ */ new WeakMap(), On = 0, ls = 1, Rn = 2;
function hs(t, e, n) {
  const s = va.get(t);
  if (s !== void 0)
    return s ? Rn : On;
  if (e.has(t))
    return Rn;
  e.add(t);
  let o = On;
  const r = (h) => {
    if (o !== Rn && h?._zod) {
      const u = hs(h, e);
      u > o && (o = u);
    }
  }, i = (h, u) => {
    let d = On;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? ls : p.value?._zod ? hs(p.value, e) : On;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const h = Bi(c);
      a(h ? i(h) : ls), r(c.catchall);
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
      a(h ? hs(h, e) : ls);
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
  return e.delete(t), Au(t, o);
}
function Au(t, e) {
  return e !== ls && va.set(t, e === Rn), e;
}
function Ru(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let qn;
const Kn = [], Iu = {
  alloc(t, e, n) {
    const s = qn;
    if (!s)
      return n;
    qn = void 0;
    const o = { value: n, issues: null };
    return s.set(e.value, o), Kn.push(o), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (o, r) => {
        if (r.direction !== "backward" && ju(r, o.value))
          throw new Pu();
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
          const b = hs(t, /* @__PURE__ */ new Set());
          if (b === On)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          b === Rn || s ? n = !0 : s = !0;
        }
        const h = c.value;
        if (!ya(h))
          return i(c, l);
        let u = l[co];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[co] = u);
        let d;
        o === l ? d = r : (d = Ru(u, t), o = l, r = d);
        const f = d.get(h);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...Gs(f.issues)) : (c.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), c;
        qn = d;
        const p = Kn.length, m = i(c, l);
        qn = void 0;
        const y = Kn.length > p ? Kn.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (y && (y.issues = b.issues.length ? Gs(b.issues) : Mr), b)) : (y && (y.issues = m.issues.length ? Gs(m.issues) : Mr), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function Cu() {
  return Iu;
}
function ju(t, e) {
  const n = t[co]?.backEdges;
  return n !== void 0 && ya(e) && n.has(e);
}
const Lu = () => {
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
        const i = o(r.expected), a = cl(r.input), c = o(a, r.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${Yi(r.values[0])}` : `Invalid option: expected one of ${ar(r.values, "|")}`;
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
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${ar(r.keys, ", ")}`;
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
function Nu() {
  return {
    localeError: Lu()
  };
}
var _r;
class Zu {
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
function Du() {
  return new Zu();
}
(_r = globalThis).__zod_globalRegistry ?? (_r.__zod_globalRegistry = Du());
const Tn = globalThis.__zod_globalRegistry;
function wa(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function Fu(t, e) {
  return new t(wa({ type: "string", ...ee(e) }));
}
// @__NO_SIDE_EFFECTS__
function Gu(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Wu(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hu(t, e) {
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
function Bu(t, e) {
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
function Vu(t, e) {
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
function Ju(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qu(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ku(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Yu(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xu(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Qu(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ed(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function td(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function nd(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function sd(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function od(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function rd(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function id(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ad(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function cd(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ld(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function hd(t, e) {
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
function ud(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function dd(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function fd(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function pd(t, e) {
  return new t(wa({ type: "number", checks: [], ...ee(e) }));
}
// @__NO_SIDE_EFFECTS__
function md(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function gd(t, e) {
  return new t({
    type: "boolean",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bd(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function yd(t, e) {
  return new t({
    type: "never",
    ...ee(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sr(t, e) {
  return new ra({
    check: "less_than",
    ...ee(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ws(t, e) {
  return new ra({
    check: "less_than",
    ...ee(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Er(t, e) {
  return new ia({
    check: "greater_than",
    ...ee(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Us(t, e) {
  return new ia({
    check: "greater_than",
    ...ee(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function zr(t, e) {
  return new fh({
    check: "multiple_of",
    ...ee(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function xa(t, e) {
  return new mh({
    check: "max_length",
    ...ee(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function ws(t, e) {
  return new gh({
    check: "min_length",
    ...ee(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function ka(t, e) {
  return new bh({
    check: "length_equals",
    ...ee(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function vd(t, e) {
  return new yh({
    check: "string_format",
    format: "regex",
    ...ee(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function wd(t) {
  return new vh({
    check: "string_format",
    format: "lowercase",
    ...ee(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xd(t) {
  return new wh({
    check: "string_format",
    format: "uppercase",
    ...ee(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kd(t, e) {
  return new xh({
    check: "string_format",
    format: "includes",
    ...ee(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function $d(t, e) {
  return new kh({
    check: "string_format",
    format: "starts_with",
    ...ee(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Md(t, e) {
  return new $h({
    check: "string_format",
    format: "ends_with",
    ...ee(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function wn(t) {
  return new Mh({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function _d(t) {
  return /* @__PURE__ */ wn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function Sd() {
  return /* @__PURE__ */ wn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function Ed() {
  return /* @__PURE__ */ wn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function zd() {
  return /* @__PURE__ */ wn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Od() {
  return /* @__PURE__ */ wn((t) => qc(t));
}
// @__NO_SIDE_EFFECTS__
function Td(t, e, n) {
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
function Pd(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...ee(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Ad(t, e) {
  const n = /* @__PURE__ */ Rd((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(Nn(o, s.value, n._zod.def));
    else {
      const r = o;
      r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = n), r.continue ?? (r.continue = !n._zod.def.abort), s.issues.push(Nn(r));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Rd(t, e) {
  const n = new nt({
    check: "custom",
    ...ee(e)
  });
  return n._zod.check = t, n;
}
function In(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && Wt(t, s, n[s]);
  return t;
}
function $a(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? Tn,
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
function Dt(t, e, n, s, o) {
  const r = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: o }) : e.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function Pe(t, e, n = { path: [], schemaPath: [] }) {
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
    u && (i.ref || (i.ref = u), Pe(u, e, h), e.seen.get(u).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && In(i.schema, c), e.io === "input" && Be(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function Or(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function Ma(t, e) {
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
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Or(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const h = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: h, ref: l + Or(h) };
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
function _a(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    _a(s);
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
const Sa = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Tr = ["oneOf", "anyOf"];
function Pr(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function lo(t) {
  const e = [];
  for (const r of t) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!Sa.has(i))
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
        const h = l.properties?.[i] ?? Pr(l);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const c = a.length === 1 ? a[0] : lo(a) ?? { allOf: a };
      Wt(n, i, c);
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
      const a = Pr(i);
      a && !r.some((c) => JSON.stringify(c) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function Id(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const o of Sa)
    if (o in t)
      return;
  const n = e.filter((o) => Tr.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = lo(e);
  else {
    const o = n[0], r = Tr.find((c) => Array.isArray(o[c]));
    if (Object.keys(o).length !== 1)
      return;
    const i = e.filter((c) => c !== o), a = o[r].map((c) => lo([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [r]: a };
  }
  s && (delete t.allOf, In(t, s));
}
function Ea(t, e) {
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
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : In(l, p), In(l, h), a._zod.parent === u)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in h || delete l[y];
      if (p.$ref && f.def)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in f.def && JSON.stringify(l[y]) === JSON.stringify(f.def[y]) && delete l[y];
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
        _a(a[1].def ?? a[1].schema);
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
          Id(l);
    }
  }
  const o = {};
  if (t.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = t.external.uri(a);
  }
  In(o, n.defId ? n.schema : n.def ?? n.schema);
  const r = t.metadataRegistry.get(e)?.id;
  r !== void 0 && o.id === r && delete o.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, Wt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: xs(e, "input", t.processors),
          output: xs(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Be(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return Be(s.element, n);
  if (s.type === "set")
    return Be(s.valueType, n);
  if (s.type === "lazy")
    return Be(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return Be(s.innerType, n);
  if (s.type === "intersection")
    return Be(s.left, n) || Be(s.right, n);
  if (s.type === "record" || s.type === "map")
    return Be(s.keyType, n) || Be(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Be(s.in, n) || Be(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (Be(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (Be(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (Be(o, n))
        return !0;
    return !!(s.rest && Be(s.rest, n));
  }
  return !1;
}
const Cd = (t, e = {}) => (n) => {
  const s = $a({ ...n, processors: e });
  return Pe(t, s), Ma(s, t), Ea(s, t);
}, xs = (t, e, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = $a({ ...o ?? {}, target: r, io: e, processors: n });
  return Pe(t, i), Ma(i, t), Ea(i, t);
}, mn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, gn = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, Ar = (t, e) => {
  mn(t, "minimum", e), gn(t, "maximum", e);
}, za = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, Oa = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, Ta = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, Pa = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, Rr = (t, e) => mn(t, "minimum", e.minimum), Ir = (t, e) => gn(t, "maximum", e.maximum), Cr = (t) => (e, n) => {
  Pa(e, n.format);
  const [s, o] = t[n.format];
  mn(e, "minimum", s), gn(e, "maximum", o);
}, jd = {
  greater_than: (t, e) => mn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => gn(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => za(t, e.value),
  number_format: Cr(Xi),
  bigint_format: Cr(Qc),
  min_length: Rr,
  max_length: Ir,
  length_equals: (t, e) => Ar(t, e.length),
  min_size: Rr,
  max_size: Ir,
  size_equals: (t, e) => Ar(t, e.size),
  string_format: (t, e) => {
    Pa(t, e.format), e.pattern && Oa(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => Ta(t, e.mime)
};
function ut(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    jd[r._zod.def.check]?.(e, r._zod.def);
  const o = t._zod.bag;
  o.minimum !== void 0 && mn(e, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && mn(e, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && gn(e, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && gn(e, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && za(e, o.multipleOf), o.format !== void 0 && (e.format ?? (e.format = o.format), o.format.includes("int") && (e.isInt = !0)), o.mime && Ta(e, o.mime);
  for (const r of o.patterns ?? [])
    Oa(e, r);
  return e;
}
const Ld = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Nd = /* @__PURE__ */ new Map([
  [fa, eh],
  [Fo, th]
]), Aa = (t) => Nd.get(t) ?? t, Zd = (t, e, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: h } = ut(t);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = Ld[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), l && (o.contentEncoding = l), c && c.size > 0) {
    const u = [...c].map(Aa);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, Dd = (t, e, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: h } = ut(t);
  o.type = h ? "integer" : "number";
  const u = typeof l == "number" && l >= (r ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (u ? f ? (o.minimum = l, o.exclusiveMinimum = !0) : o.exclusiveMinimum = l : typeof r == "number" && (o.minimum = r), d ? f ? (o.maximum = c, o.exclusiveMaximum = !0) : o.exclusiveMaximum = c : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : Dt(t, e, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...y] = p;
    m !== void 0 && (o.multipleOf = m), y.length && (o.allOf = [...o.allOf ?? [], ...y.map((b) => ({ multipleOf: b }))]);
  }
}, Fd = (t, e, n, s) => {
  n.type = "boolean";
}, Gd = (t, e, n, s) => {
  n.not = {};
}, Wd = (t, e, n, s) => {
}, Ud = (t, e, n, s) => {
  const o = t._zod.def, r = so(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, Hd = (t, e, n, s) => {
  const o = t._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (Dt(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (Dt(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, Bd = (t, e, n, s) => {
  Dt(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, Vd = (t, e, n, s) => {
  Dt(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, Jd = (t, e, n, s) => {
  const o = n, r = t._zod.def, { minimum: i, maximum: a } = ut(t);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Pe(r.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function ks(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? ks(e.out) : e.type === "catch" ? ks(e.innerType) : t._zod.optin;
}
const qd = (t, e, n, s) => {
  const o = n, r = t._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && Dt(t, e, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const l in i)
    Wt(o.properties, l, Pe(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const h = r.shape[l];
    (e.io === "input" ? ks(h) === void 0 : h._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (o.required = c), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = Pe(r.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (o.additionalProperties = !1);
}, Kd = (t, e, n, s) => {
  const o = t._zod.def, r = o.inclusive === !1, i = o.options.map((a, c) => Pe(a, e, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", c]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, Yd = (t, e, n, s) => {
  const o = t._zod.def, r = Pe(o.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = Pe(o.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function ho(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = ho(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const y = m.map((b) => ho(t, b, n));
    y.some((b, k) => b !== m[k]) && (e = { ...e, [p]: y });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: h, format: u, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? No : lh).source)), f;
}
const uo = /* @__PURE__ */ new WeakMap();
function Xd(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of uo.get(t) ?? []) {
    const o = t.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = ho(e, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const Qd = (t, e, n, s) => {
  const o = n, r = t._zod.def;
  o.type = "object";
  const i = r.keyType, a = ut(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = Pe(r.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      Wt(o.patternProperties, Aa(u).source, h);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      o.propertyNames = Pe(r.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = uo.get(e);
      h || (h = [], uo.set(e, h), e.deferred.push(() => Xd(e))), h.push(t);
    }
    o.additionalProperties = Pe(r.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && ks(r.valueType) !== void 0;
  if (c && !r.partial && !l) {
    const h = [...c].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, ef = (t, e, n, s) => {
  const o = t._zod.def, r = Pe(o.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, tf = (t, e, n, s) => {
  const o = t._zod.def;
  Pe(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, Go = /* @__PURE__ */ Symbol();
function Ra(t, e, n, s, o) {
  let r = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (r = !0, null));
  return r ? (Dt(e, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Go) : JSON.parse(i);
}
const nf = (t, e, n, s) => {
  const o = t._zod.def;
  Pe(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  const i = Ra(o.defaultValue, t, e, n, s);
  i !== Go && (n.default = i);
}, sf = (t, e, n, s) => {
  const o = t._zod.def;
  Pe(o.innerType, e, s);
  const r = e.seen.get(t);
  if (r.ref = o.innerType, e.io !== "input")
    return;
  const i = Ra(o.defaultValue, t, e, n, s);
  i !== Go && (n._prefault = i);
}, of = (t, e, n, s) => {
  const o = t._zod.def;
  Pe(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    Dt(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, rf = (t, e, n, s) => {
  const o = t._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? r ? o.out : o.in : o.out;
  Pe(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, af = (t, e, n, s) => {
  const o = t._zod.def;
  Pe(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType, n.readOnly = !0;
}, Ia = (t, e, n, s) => {
  const o = t._zod.def;
  Pe(o.innerType, e, s);
  const r = e.seen.get(t);
  r.ref = o.innerType;
}, jr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Yn(t, e, n) {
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
const cf = (t, e) => {
  xl.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  jr.has(n) || (jr.add(n), Yn(n, "format", (s) => (o) => Ml(s, o)), Yn(n, "flatten", (s) => (o) => $l(s, o)), Yn(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, oo, 2);
  }), Yn(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, oo, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, ct = /* @__PURE__ */ A("ZodError", cf, void 0, {
  Parent: Error
}), lf = /* @__PURE__ */ Io(ct), hf = /* @__PURE__ */ Co(ct), uf = /* @__PURE__ */ jo(ct), df = /* @__PURE__ */ Lo(ct), ff = /* @__PURE__ */ Tl(ct), pf = /* @__PURE__ */ Pl(ct), mf = /* @__PURE__ */ Al(ct), gf = /* @__PURE__ */ Rl(ct), bf = /* @__PURE__ */ Il(ct), yf = /* @__PURE__ */ Cl(ct), vf = /* @__PURE__ */ jl(ct), wf = /* @__PURE__ */ Ll(ct);
function xf() {
  pt.localeError || kt(Nu());
}
function js() {
  pt.memoizer || kt({ memoizer: Cu() });
}
const _e = /* @__PURE__ */ A("ZodType", (t, e) => (xf(), Me.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(ot(e, {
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
    return Ut(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(mp(t, e));
  },
  superRefine(t, e) {
    return this.check(gp(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ wn(t));
  },
  optional() {
    return Dr(this);
  },
  exactOptional() {
    return np(this);
  },
  nullable() {
    return Fr(this);
  },
  nullish() {
    return Dr(Fr(this));
  },
  nonoptional(t) {
    return cp(this, t);
  },
  array() {
    return ke(this);
  },
  or(t) {
    return Wo([this, t]);
  },
  and(t) {
    return Xf(this, t);
  },
  transform(t) {
    return Gr(this, tp(t));
  },
  default(t) {
    return rp(this, t);
  },
  prefault(t) {
    return ap(this, t);
  },
  catch(t) {
    return hp(this, t);
  },
  pipe(t) {
    return Gr(this, t);
  },
  readonly() {
    return fp(this);
  },
  describe(t) {
    const e = this.clone();
    return Tn.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return Tn.get(this);
    const e = this.clone();
    return Tn.add(e, t[0]), e;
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
    return ea(this, "~standard", {
      ...ca(this),
      jsonSchema: {
        input: xs(this, "input"),
        output: xs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    Zt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return lf(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await hf(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return uf(this, t, e);
  },
  async safeParseAsync(t, e) {
    return df(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    Zt(this, "spa", t);
  },
  validate(t, e) {
    return El(this, t, e);
  },
  validateAsync(t, e) {
    return Ol(this, t, e);
  },
  encode: function t(e, n) {
    return ff(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return pf(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await mf(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await gf(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return bf(this, t, e);
  },
  safeDecode(t, e) {
    return yf(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return vf(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return wf(this, t, e);
  },
  toJSONSchema(t) {
    return Cd(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Tn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), Ca = /* @__PURE__ */ A(
  "_ZodString",
  (t, e) => {
    Do.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Zd(t, n, s);
  },
  /* @__PURE__ */ ta({
    format: (t) => ut(t).format ?? null,
    minLength: (t) => ut(t).minimum ?? null,
    maxLength: (t) => ut(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ vd(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ kd(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ $d(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Md(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ ws(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ xa(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ ka(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ ws(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ wd(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ xd(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ Sd());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ _d(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Ed());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ zd());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Od());
    }
  })
), kf = /* @__PURE__ */ A("ZodString", (t, e) => {
  Do.init(t, e), Ca.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ Gu(Ef, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ Ju(Of, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ ld(Uf, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ qu(Tf, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ Wu(zf, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ Uu(Xn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ Hu(Xn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ Bu(Xn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Vu(Xn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ Ku(Pf, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ Yu(Af, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Xu(Rf, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Qu(If, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ id(Ff, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ ad(Gf, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ ed(Cf, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ td(jf, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ nd(Lf, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ sd(Nf, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ od(Zf, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ rd(Df, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ cd(Wf, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ hd($f, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ ud(Mf, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ dd(_f, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ fd(Sf, t));
  }
});
function tt(t) {
  return /* @__PURE__ */ Fu(kf, t);
}
const Se = /* @__PURE__ */ A("ZodStringFormat", (t, e) => {
  xe.init(t, e), Ca.init(t, e);
}), $f = /* @__PURE__ */ A("ZodISODateTime", (t, e) => {
  Uh.init(t, e), Se.init(t, e);
}), Mf = /* @__PURE__ */ A("ZodISODate", (t, e) => {
  Hh.init(t, e), Se.init(t, e);
}), _f = /* @__PURE__ */ A("ZodISOTime", (t, e) => {
  Bh.init(t, e), Se.init(t, e);
}), Sf = /* @__PURE__ */ A("ZodISODuration", (t, e) => {
  Vh.init(t, e), Se.init(t, e);
}), Ef = /* @__PURE__ */ A("ZodEmail", (t, e) => {
  Th.init(t, e), Se.init(t, e);
}), zf = /* @__PURE__ */ A("ZodGUID", (t, e) => {
  zh.init(t, e), Se.init(t, e);
}), Xn = /* @__PURE__ */ A("ZodUUID", (t, e) => {
  Oh.init(t, e), Se.init(t, e);
}), Of = /* @__PURE__ */ A("ZodURL", (t, e) => {
  jh.init(t, e), Se.init(t, e);
}), Tf = /* @__PURE__ */ A("ZodEmoji", (t, e) => {
  Lh.init(t, e), Se.init(t, e);
}), Pf = /* @__PURE__ */ A("ZodNanoID", (t, e) => {
  Nh.init(t, e), Se.init(t, e);
}), Af = /* @__PURE__ */ A("ZodCUID", (t, e) => {
  Zh.init(t, e), Se.init(t, e);
}), Rf = /* @__PURE__ */ A("ZodCUID2", (t, e) => {
  Dh.init(t, e), Se.init(t, e);
}), If = /* @__PURE__ */ A("ZodULID", (t, e) => {
  Fh.init(t, e), Se.init(t, e);
}), Cf = /* @__PURE__ */ A("ZodXID", (t, e) => {
  Gh.init(t, e), Se.init(t, e);
}), jf = /* @__PURE__ */ A("ZodKSUID", (t, e) => {
  Wh.init(t, e), Se.init(t, e);
}), Lf = /* @__PURE__ */ A("ZodIPv4", (t, e) => {
  Jh.init(t, e), Se.init(t, e);
}), Nf = /* @__PURE__ */ A("ZodIPv6", (t, e) => {
  Kh.init(t, e), Se.init(t, e);
}), Zf = /* @__PURE__ */ A("ZodCIDRv4", (t, e) => {
  Yh.init(t, e), Se.init(t, e);
}), Df = /* @__PURE__ */ A("ZodCIDRv6", (t, e) => {
  Qh.init(t, e), Se.init(t, e);
}), Ff = /* @__PURE__ */ A("ZodBase64", (t, e) => {
  eu.init(t, e), Se.init(t, e);
}), Gf = /* @__PURE__ */ A("ZodBase64URL", (t, e) => {
  nu.init(t, e), Se.init(t, e);
}), Wf = /* @__PURE__ */ A("ZodE164", (t, e) => {
  su.init(t, e), Se.init(t, e);
}), Uf = /* @__PURE__ */ A("ZodJWT", (t, e) => {
  ru.init(t, e), Se.init(t, e);
}), ja = /* @__PURE__ */ A(
  "ZodNumber",
  (t, e) => {
    pa.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Dd(t, n, s, o), t.isFinite = !0;
  },
  /* @__PURE__ */ ta({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = ut(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = ut(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = ut(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => ut(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ Er(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Us(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Us(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ Sr(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Ws(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Ws(t, e));
    },
    int(t) {
      return this.check(Lr(t));
    },
    safe(t) {
      return this.check(Lr(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ Er(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Us(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ Sr(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Ws(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ zr(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ zr(t, e));
    },
    finite() {
      return this;
    }
  })
);
function La(t) {
  return /* @__PURE__ */ pd(ja, t);
}
const Hf = /* @__PURE__ */ A("ZodNumberFormat", (t, e) => {
  iu.init(t, e), ja.init(t, e);
});
function Lr(t) {
  return /* @__PURE__ */ md(Hf, t);
}
const Bf = /* @__PURE__ */ A("ZodBoolean", (t, e) => {
  au.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Fd(t, n, s);
});
function Gn(t) {
  return /* @__PURE__ */ gd(Bf, t);
}
const Vf = /* @__PURE__ */ A("ZodUnknown", (t, e) => {
  cu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Wd();
});
function $s() {
  return /* @__PURE__ */ bd(Vf);
}
const Jf = /* @__PURE__ */ A("ZodNever", (t, e) => {
  lu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Gd(t, n, s);
});
function Na(t) {
  return /* @__PURE__ */ yd(Jf, t);
}
const qf = /* @__PURE__ */ A("ZodArray", (t, e) => {
  js(), du.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Jd(t, n, s, o), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ ws(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ ws(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ xa(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ ka(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function ke(t, e) {
  return /* @__PURE__ */ Td(qf, t, e);
}
const Za = /* @__PURE__ */ A("ZodObject", (t, e) => {
  js(), mu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => qd(t, n, s, o), fl(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return gt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(ot(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(ot(this._zod.def, { catchall: $s() }));
  },
  loose() {
    return this.clone(ot(this._zod.def, { catchall: $s() }));
  },
  strict() {
    return this.clone(ot(this._zod.def, { catchall: Na() }));
  },
  strip() {
    return this.clone(ot(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return nl(this, t);
  },
  safeExtend(t) {
    return sl(this, t);
  },
  merge(t) {
    return ol(this, t);
  },
  pick(t) {
    return el(this, t);
  },
  omit(t) {
    return tl(this, t);
  },
  partial(...t) {
    return cr(Da, this, t[0]);
  },
  exactPartial(...t) {
    return cr(Fa, this, t[0], "exactPartial");
  },
  required(...t) {
    return rl(Ga, this, t[0]);
  }
});
function qe(t, e) {
  return new Za({
    type: "object",
    shape: t,
    catchall: Na(),
    ...ee(e)
  });
}
function Nr(t, e) {
  return new Za({
    type: "object",
    shape: t,
    catchall: $s(),
    ...ee(e)
  });
}
const Kf = /* @__PURE__ */ A("ZodUnion", (t, e) => {
  gu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Kd(t, n, s, o), t.options = e.options;
});
function Wo(t, e) {
  return new Kf({
    type: "union",
    options: t,
    ...ee(e)
  });
}
const Yf = /* @__PURE__ */ A("ZodIntersection", (t, e) => {
  bu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Yd(t, n, s, o);
});
function Xf(t, e) {
  return new Yf({
    type: "intersection",
    left: t,
    right: e
  });
}
const Zr = /* @__PURE__ */ A("ZodRecord", (t, e) => {
  js(), yu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Qd(t, n, s, o), t.keyType = e.keyType, t.valueType = e.valueType;
});
function fo(t, e, n) {
  return !e || !e._zod ? new Zr({
    type: "record",
    keyType: tt(),
    valueType: t,
    ...ee(e)
  }) : new Zr({
    type: "record",
    keyType: t,
    valueType: e,
    ...ee(n)
  });
}
const po = /* @__PURE__ */ A("ZodEnum", (t, e) => {
  vu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (s, o, r) => Ud(t, s, o), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new po({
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
    return new po({
      ...e,
      checks: [],
      ...ee(o),
      entries: r
    });
  };
});
function gt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new po({
    type: "enum",
    entries: n,
    ...ee(e)
  });
}
const Qf = /* @__PURE__ */ A("ZodLiteral", (t, e) => {
  wu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Hd(t, n, s, o), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function bn(t, e) {
  return new Qf({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...ee(e)
  });
}
const ep = /* @__PURE__ */ A("ZodTransform", (t, e) => {
  js(), xu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Vd(t, n, s, o), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new na(t.constructor.name);
    n.addIssue = (r) => {
      if (typeof r == "string")
        n.issues.push(Nn(r, n.value, e));
      else {
        const i = r;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(Nn(i));
      }
    };
    const o = e.transform(n.value, n);
    return o instanceof Promise ? o.then((r) => (n.value = r, n)) : (n.value = o, n);
  };
});
function tp(t) {
  return new ep({
    type: "transform",
    transform: t
  });
}
const Da = /* @__PURE__ */ A("ZodOptional", (t, e) => {
  ba.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ia(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Dr(t) {
  return new Da({
    type: "optional",
    innerType: t
  });
}
const Fa = /* @__PURE__ */ A("ZodExactOptional", (t, e) => {
  ku.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Ia(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function np(t) {
  return new Fa({
    type: "optional",
    innerType: t
  });
}
const sp = /* @__PURE__ */ A("ZodNullable", (t, e) => {
  $u.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => ef(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function Fr(t) {
  return new sp({
    type: "nullable",
    innerType: t
  });
}
const op = /* @__PURE__ */ A("ZodDefault", (t, e) => {
  Mu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => nf(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function rp(t, e) {
  return new op({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Ki(e);
    }
  });
}
const ip = /* @__PURE__ */ A("ZodPrefault", (t, e) => {
  _u.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => sf(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function ap(t, e) {
  return new ip({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Ki(e);
    }
  });
}
const Ga = /* @__PURE__ */ A("ZodNonOptional", (t, e) => {
  Su.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => tf(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function cp(t, e) {
  return new Ga({
    type: "nonoptional",
    innerType: t,
    ...ee(e)
  });
}
const lp = /* @__PURE__ */ A("ZodCatch", (t, e) => {
  Eu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => of(t, n, s, o), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function hp(t, e) {
  return new lp({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : ml(e)
  });
}
const up = /* @__PURE__ */ A("ZodPipe", (t, e) => {
  zu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => rf(t, n, s, o), t.in = e.in, t.out = e.out;
});
function Gr(t, e) {
  return new up({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const dp = /* @__PURE__ */ A("ZodReadonly", (t, e) => {
  Ou.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => af(t, n, s, o), t.unwrap = () => t._zod.def.innerType;
});
function fp(t) {
  return new dp({
    type: "readonly",
    innerType: t
  });
}
const pp = /* @__PURE__ */ A("ZodCustom", (t, e) => {
  Tu.init(t, e), _e.init(t, e), t._zod.processJSONSchema = (n, s, o) => Bd(t, n, s, o);
});
function mp(t, e = {}) {
  return /* @__PURE__ */ Pd(pp, t, e);
}
function gp(t, e) {
  return /* @__PURE__ */ Ad(t, e);
}
const bp = /^[a-z][a-z0-9-]*$/, Ht = ["idle", "active", "busy", "ok", "error", "off"], Uo = ["idle", "active", "error", "off"], Ft = ["added", "changed", "removed"], yp = ["added", "changed", "removed", "none"], mt = tt().regex(bp).describe("Lowercase letters, digits and hyphens, starting with a letter"), st = tt().min(1).describe("Id of an object in this scene"), rt = (t) => tt().min(1).max(t), vp = qe({
  file: tt().min(1).describe("Path relative to the repository root"),
  line: La().int().min(1).optional(),
  symbol: tt().min(1).optional()
}), wp = fo(tt().min(B.dataKey.min).max(B.dataKey.max), Wo([tt().max(B.valueText.hard), La(), Gn()])).meta({ maxProperties: B.dataEntries.hard }), xp = gt(Ft), nn = {
  note: rt(B.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: ke(vp).max(B.refEntries.hard).optional(),
  data: wp.optional(),
  change: xp.optional().describe("What the work did to this object")
}, Bt = rt(B.label.hard), Ho = rt(B.sublabel.hard), kp = qe({
  status: gt(Ht).nullable().optional(),
  badge: rt(B.badge.hard).nullable().optional(),
  label: Bt.nullable().optional(),
  sublabel: Ho.nullable().optional()
}), $p = qe({
  at: st,
  text: rt(B.calloutText.hard)
}), Mp = {
  say: rt(B.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: rt(B.part.hard).optional().describe("Starts a chapter with this title"),
  title: rt(B.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: ke(st).optional(),
  hide: ke(st).optional(),
  set: fo(st, kp).optional(),
  mark: fo(st, gt(yp)).optional(),
  camera: Wo([bn("all"), ke(st).min(1)]).optional(),
  focus: ke(st).min(1).optional(),
  pulse: ke(st).optional(),
  callout: ke($p).max(B.calloutsPerStep.hard).optional()
}, Bo = rt(B.sceneTitle.hard), Wa = rt(B.summary.hard);
function Vo(t, e, n) {
  const s = qe({ ...Mp, ...n });
  return qe({
    version: bn(1).optional(),
    id: mt.optional(),
    template: bn(t),
    title: Bo,
    summary: Wa.optional(),
    ...e,
    steps: ke(s).min(B.stepsHard.min).max(B.stepsHard.max)
  });
}
const Wr = qe({
  version: bn(1),
  title: Bo,
  scenes: ke($s()).min(B.scenesHard.min).max(B.scenesHard.max)
}), Ur = Nr({
  version: bn(1).optional(),
  id: mt.optional(),
  template: tt(),
  title: Bo,
  summary: Wa.optional(),
  steps: ke(
    Nr({
      say: rt(B.say.hard).optional(),
      part: rt(B.part.hard).optional(),
      title: rt(B.stepTitle.hard).optional()
    })
  ).min(B.stepsHard.min).max(B.stepsHard.max)
});
function en(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function Ms(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function Z(t) {
  return JSON.stringify(t);
}
function $e(t) {
  return t.map(Z).join(", ");
}
function _p(t, e) {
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
function Sp(t, e) {
  let n, s = 1 / 0;
  const o = t.toLowerCase();
  for (const i of e) {
    const a = _p(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(t.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function at(t, e) {
  const n = Sp(t, e);
  return n === void 0 ? void 0 : `Did you mean ${Z(n)}?`;
}
function Hs(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${Z(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function Zn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function Pn(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = Zn(e);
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
function Hr(t, e) {
  const n = Zn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const o = Pn(s), r = Zn(o);
    if (r?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || r?.type === "array" && Array.isArray(e)) return o;
  }
  return t;
}
function Ep(t, e, n) {
  let s = Pn(t), o = n;
  for (const r of e) {
    s = Pn(Hr(s, o));
    const i = Zn(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof r == "string")
      s = i.shape[r];
    else if (i.type === "array" && typeof r == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    o = Ua(o, [r]), s = Pn(s);
  }
  return Pn(Hr(s, o));
}
function zp(t, e, n) {
  const s = Zn(Ep(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Ua(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function mo(t) {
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
function Op(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Br(t) {
  const e = [];
  for (const s of t) {
    const o = s[0];
    o && (o.code === "invalid_type" ? e.push(mo(o.expected)) : o.code === "invalid_value" && e.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Tp(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${Z(e === "" ? "node-1" : e)}.`;
}
const Pp = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Ls(t, e, n, s, o = []) {
  for (const r of t) {
    const i = [...o, ...r.path];
    Ap(r, i, e, n, s);
  }
}
function Ap(t, e, n, s, o) {
  const r = Ua(s, e), i = Op(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = zp(n, e, s);
      for (const c of t.keys) {
        const h = at(c, a) ?? (a.length > 0 ? `Allowed fields here: ${$e(a)}.` : void 0);
        o.error([...e, c], `Unknown field ${Z(c)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(e, `Missing required field ${Z(i)}.`, `Add ${Z(i)} as ${mo(t.expected)}.`) : o.error(e, `Expected ${mo(t.expected)}, got ${Hs(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(e, `Missing required field ${Z(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof r == "string" ? at(r, t.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(e, `${Ms(Hs(r))} is not allowed for ${Z(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? o.error(e, `${Z(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? o.error(e, `${Z(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, Pp[i]) : o.error(e, `${Z(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof r == "string" ? r.length : 0;
        o.error(e, `${Z(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(r) ? r.length : 0;
        o.error(e, `${Z(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(e, `${Z(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof r == "string" ? o.error(e, `${Z(r)} is not a valid id.`, Tp(r)) : o.error(e, `${Z(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        Ls(a, n, s, o, e);
        return;
      }
      r === void 0 ? o.error(e, `Missing required field ${Z(i)}.`, `Use ${Br(t.errors)}.`) : o.error(e, `${Ms(Hs(r))} is not allowed for ${Z(i)}.`, `Use ${Br(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? o.error(e, `The key ${Z(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(e, a === "" ? "An empty key names no object." : `The key ${Z(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(e, t.message);
  }
}
function Rp(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Vr(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Qn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Ha(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = t, r = o.template;
  if (r === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${$e(Qn(s))}.`);
    return;
  }
  if (typeof r != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${$e(Qn(s))}.`);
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
      `The template ${Z(r)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${$e([...s.drawn.keys()])}.`
    );
    const c = Ur.safeParse(t);
    if (!c.success) {
      Ls(c.error.issues, Ur, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = at(r, Qn(s));
  e.error(["template"], `Unknown template ${Z(r)}.`, `${a ? `${a} ` : ""}Templates: ${$e(Qn(s))}.`);
}
function Ip(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function Cp(t, e, n) {
  const s = Wr.safeParse(t);
  if (!s.success && (Ls(s.error.issues, Wr, t, e), !Array.isArray(t.scenes)))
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
        d !== void 0 ? l.error(["id"], `The scene id ${Z(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : r.set(u, c);
      }
    }
    const h = Ha(a, l, !0, n);
    h && i.push(Ip(h));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function jp(t, e) {
  const n = new zo();
  let s;
  try {
    Rp(t) ? s = Cp(t, n, e) : s = Ha(t, n, !1, e);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Lp {
  constructor(e, n) {
    this.value = e, this.isDeck = Vr(e);
    const s = Vr(e) ? e.scenes : [e];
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
    return n && (o.retiming = n), Hi(this.seeds(e), o);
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
function Np(t, e) {
  const n = t.width > Ue.width, s = t.height > Ue.height;
  if (!n && !s) return;
  const o = Math.ceil(t.width), r = Math.ceil(t.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(Ue.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(Ue.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Ue.text)} px in a picture of ${Ue.picture}.`, a);
}
function Jo(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        Ls(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const o = t.normalise(s.data), r = n.sink.errors.length;
      if (t.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = t.size?.(o) ?? null;
      return i && Np(i, n.sink), o;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function je(t, e, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function Yt(t, e, n) {
  if (je(t, [...e, "label"], n.label, B.label, "The label"), je(t, [...e, "sublabel"], n.sublabel, B.sublabel, "The sublabel"), je(t, [...e, "note"], n.note, B.note, "The note"), n.ref && n.ref.length > B.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(B.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > B.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(B.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > B.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(B.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > B.valueText.hard ? t.error([...e, "data", o], `The value of ${Z(o)} is ${String(i.length)} characters long as text; the limit is ${String(B.valueText.hard)}.`, "Shorten the value.") : i.length > B.valueText.recommended && t.warn([...e, "data", o], `The value of ${Z(o)} is ${String(i.length)} characters long; up to ${String(B.valueText.recommended)} reads best.`);
    }
  }
}
function Zp(t, e, n) {
  je(t, [...e, "say"], n.say, B.say, '"say"'), je(t, [...e, "part"], n.part, B.part, '"part"'), je(t, [...e, "title"], n.title, B.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    je(t, [...e, "set", o, "badge"], r.badge, B.badge, "The badge"), je(t, [...e, "set", o, "label"], r.label, B.label, "The label"), je(t, [...e, "set", o, "sublabel"], r.sublabel, B.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > B.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(B.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => je(t, [...e, "callout", r, "text"], o.text, B.calloutText, "The callout text"));
}
function qo(t, e, n) {
  const s = n ? B.stepsInDeckRecommended : B.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function Dp(t) {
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
function Ct(t, e, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && t.warn(e, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function Fp(t, e) {
  return `${t}->${e}`;
}
function Gp(t, e, n, s = "edge", o = "edges") {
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
          `Several ${s}s go from ${Z(c.from)} to ${Z(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${Z(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function Wp(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function Up(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function Hp(t, e, n) {
  for (const s of e ?? []) {
    const o = t.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = t.get(s);
    o && (o.hidden = !0);
  }
}
function Bp(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const o = t.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function Jr(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), o = [...e.containers(t)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...e.containers(r)));
  }
  return n;
}
function Vp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const o = new Set(t), r = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (o.has(c) || Jr(c, e).some((l) => o.has(l))) && r.add(c);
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
      for (const l of Jr(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const Jp = ["status", "badge", "label", "sublabel"];
class qr {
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
function Kr(t, e, n, s = (o) => t.containers(o)) {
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
function qp(t, e, n) {
  const s = e.containers;
  if (!s) return new qr(t, (r) => t.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new qr(
    t,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? t.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function Kp(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Yr(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function Yp(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function Xp(t, e, n) {
  const s = t, o = (d, f, p, m, y, b, k) => {
    const _ = n.gate ? (N) => n.gate(N, m) : null, v = qp(s, n, m), w = (N) => v.containers(N), $ = Kr(t, f, _, w), z = _ ? Kr(t, f, null, w) : $, S = n.drawn, E = S ? new Set([...$].filter((N) => S(N, m, $))) : $, O = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: $,
      placed: z,
      drawn: E,
      graph: v,
      set: p,
      camera: y,
      region: Kp(y, m, n),
      focus: O,
      emphasis: Vp(O, v, $),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((N) => ({ at: N.at, text: N.text })),
      lasting: m,
      moment: n.moment(b, { index: d, lasting: m, visible: $, drawn: E, objects: f, previous: k })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) r.set(d.id, Wp(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of r) i.set(d, Yr(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", h = r;
  const u = [o(-1, r, a, c, l, null, null)];
  return e.forEach((d, f) => {
    h = Up(h);
    for (const [m, y] of h) {
      const b = i.get(m);
      b && Yp(y, b);
    }
    const p = c;
    c = n.lasting(p, d, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, y] of h) i.set(m, Yr(y));
    if (Hp(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, y]) => [m, { ...y }]));
      for (const [m, y] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let k = a.get(m) ?? {};
        for (const _ of Jp) {
          const v = y[_];
          v !== void 0 && (v === null ? k = Object.fromEntries(Object.entries(k).filter(([w]) => w !== _)) : k[_] = v);
        }
        Object.keys(k).length > 0 ? a.set(m, k) : a.delete(m);
      }
    }
    for (const [m, y] of h) {
      const b = a.get(m);
      b && (b.status !== void 0 && (y.status = b.status), b.badge !== void 0 && (y.badge = b.badge), b.label !== void 0 && (y.label = b.label), b.sublabel !== void 0 && (y.sublabel = b.sublabel));
    }
    Bp(h, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), u.push(o(f, h, a, c, l, d, u[u.length - 1] ?? null));
  }), u;
}
function es(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function Qp(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function em(t, e, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = es(t, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const c = Qp(t, n, r);
      if (Math.abs(c) < 1e-6) break;
      r -= a / c;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(es(t, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let c = 0; c < 40; c++) {
        const l = es(t, n, r);
        if (Math.abs(l - o) < 1e-7) break;
        l < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return es(e, s, r);
  };
}
const Xt = em(0.42, 0, 0.58, 1);
function tm(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function Ba(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const o = t.prev.graph.containers(e), r = t.cur.graph.containers(e);
  if (!tm(o, r)) return { kind: "template" };
  for (const i of r)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return Ba(t, i, n + 1);
  return { kind: "own", id: e };
}
function Ko(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const o = t.index.get(e)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (t.prev.visible.has(r) !== t.cur.visible.has(r) && !(!t.prev.drawn.has(r) && !t.cur.drawn.has(r)) && Ko(t, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Ba(t, e, 0);
}
function nm(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Bs(t) {
  return [...new Set(t ?? [])];
}
function sm(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function om(t, e) {
  const { index: n, prev: s, cur: o } = t, r = [], i = (l) => n.order(l), a = { at: "t0", duration: ve.main }, c = { at: "t0", duration: ve.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === o.drawn.has(l.id)) continue;
    const h = Ko(t, l.id);
    if (h.kind !== "own" || h.id !== l.id) continue;
    const u = o.drawn.has(l.id), d = u ? "appear" : "disappear";
    r.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: nm(u ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, h) => r.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, h) => r.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: h, sceneOrder: i(l), timing: a, waitFor: l })), sm(s, o) && r.push({ id: "focus", kind: "focus", targets: Bs(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Bs(e.pulse).forEach((l, h) => r.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: h, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [l.at], stepOrder: h, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !Lc(s.region, o.region)) {
    const l = o.region, h = l.kind === "ids" ? Bs(l.ids) : l.kind === "open" ? [l.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function us(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function rm(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Ce((e - t) / ve.reduced), still: !0 };
  const s = e - t, o = s % ve.loop / ve.loop, r = s < ve.loop ? Ce(s / ve.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function im(t) {
  const { index: e, prev: n, cur: s, timeline: o, motion: r } = t, i = Math.max(0, t.t), a = (u) => Xe(o.byId.get(u), i), c = Ln(i, r), l = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), y = s.drawn.has(d);
    let b = y ? 1 : 0, k = null;
    if (m !== y) {
      k = y ? "appear" : "disappear";
      const z = Ko(t, d), S = z.kind === "template" ? t.carried(d, y) : a(`${y ? "appear" : "disappear"}:${z.id}`);
      b = y ? S : 1 - S;
    }
    const _ = (z, S) => {
      const E = o.byId.get(z === "mark" ? `mark:${d}` : `set:${d}`), O = z === "mark" || n.set.get(d)?.[z] !== s.set.get(d)?.[z];
      if (E && (O || !S)) return Xe(E, i);
      if (!S) return 1;
      const N = t.carries?.(d, z);
      return N ? Xe(o.byId.get(N), i) : E ? Xe(E, i) : 1;
    }, v = [];
    n.pulse.includes(d) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const z = rm(w.start, i, r);
      z && v.push(z);
    }
    const $ = !m && y ? us(s, d) : Ve(us(n, d), us(s, d), l);
    h.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? k : null,
      dim: $,
      status: ht(f.status, p.status, _("status", f.status !== p.status)),
      badge: ht(f.badge, p.badge, _("badge", f.badge !== p.badge)),
      label: ht(f.label, p.label, _("label", f.label !== p.label)),
      sublabel: ht(f.sublabel, p.sublabel, _("sublabel", f.sublabel !== p.sublabel)),
      mark: ht(f.mark, p.mark, _("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function am(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t.index.objects.values()) {
    const r = e.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: e.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: us(e, o.id),
      status: ht(r.status, r.status, 1),
      badge: ht(r.badge, r.badge, 1),
      label: ht(r.label, r.label, 1),
      sublabel: ht(r.sublabel, r.sublabel, 1),
      mark: ht(r.mark, r.mark, 1),
      pulses: e.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function cm(t, e, n, s, o) {
  const r = (d) => Xe(n.byId.get(d), s), i = Ln(s, o), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = r("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: Xe(p, s) });
  });
  const l = n.byId.get("camera"), h = Xe(l, s), u = o === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? h : 1 } : { from: t.region, to: e.region, p: l ? Xt(h) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: u, sceneFade: 1 };
}
function lm(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Yo(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % ve.loop / ve.loop;
}
function hm(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === Ht.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const um = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class dm {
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
    if (n.length > 0) return `It is visible at ${Dp(n)}.`;
    const s = this.states.every((r) => r.objects.get(e)?.hidden !== !1), o = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${Ms(o)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = um.exec(e);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const r = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), i = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? i[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (r.length === 0) return `No ${a(void 0)} joins ${Z(s)} and ${Z(o)}.`;
    const c = r.map((h) => {
      const u = this.index.ends(h);
      return `${Z(h)} (from ${Z(u?.[0] ?? "")} to ${Z(u?.[1] ?? "")})`;
    }), l = a(r[0]);
    return `${r.length === 1 ? `The ${l}` : `The ${l}s`} between ${Z(s)} and ${Z(o)}: ${c.join(", ")}. Use ${r.length === 1 ? "its" : "one of their"} id${r.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, o) {
    const r = this.index.get(n);
    if (!r) {
      this.sink.error(e, `No object with id ${Z(n)}.`, this.lineHint(n) ?? at(n, o ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${Z(n)} from ${Z(s)}.`);
      return;
    }
    return r;
  }
  visible(e, n, s, o) {
    const r = this.exists(e, n, o);
    if (r) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${Z(n)} is not visible at this step, so ${o === "callout" ? "a callout" : Z(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return r;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${Z(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${Z(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], o = this.states[e + 1];
    if (!s || !o) return;
    const r = ["steps", e];
    Zp(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, h) => {
        const u = [...r, c, h], d = this.exists(u, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${Z(l)} is ${en(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(u, `${Z(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${Z(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(u, `${Z(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const h = [...r, "set", c], u = this.exists(h, c, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = Ms(en(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${Z(m)} to set.`, `${f} accepts: ${hm(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${Z(p)}.`, `${f} accepts the statuses ${$e(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...r, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...r, "camera", l], c, o, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...r, "focus", l], c, o, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...r, "pulse", l], c, o, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...r, "callout", l, "at"], c.at, o, "callout"));
  }
}
class xn {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = Xp(e, n, s), this.kinds = Oo(s.kinds ?? []);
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
    return [...om(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, o, r) {
    const i = this.context(e), a = this.hooks.carries;
    return im({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, o) {
    return cm(this.state(e - 1), this.state(e), s, n, o);
  }
  settled(e, n, s, o = !0) {
    const r = o ? Ln(n, s) : 0, i = this.state(e);
    return { objects: am({ index: this.index }, i, r), common: lm(i, r) };
  }
  refs(e) {
    return new dm(this.index, this.states, e, this.hooks);
  }
}
class Xo {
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
const fm = [
  { name: "node", line: !1, hideable: !0, patch: { status: Ht, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Uo, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], pm = "";
function Jt(t) {
  return t ?? pm;
}
class Qo {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Vs(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Xo(fm);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, o) {
    const r = { owner: n, direction: e.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(Jt(n), r);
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
    return this.levels.get(Jt(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(Vs(e, n)) ?? [], ...this.edgesByPair.get(Vs(n, e)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Vs(t, e) {
  return `${t}\0${e}`;
}
function St(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function Cn(t, e, n) {
  const s = St(n);
  if (s === null) return !1;
  const o = t.get(e);
  return o?.type === "edge" && o.level === (t.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function mm(t, e, n) {
  const s = St(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : Cn(t, e, n);
}
function gm(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function bm(t, e, n) {
  const s = [];
  for (let o = 0; o + 1 < e.length; o++) {
    const r = e[o] ?? "", i = e[o + 1] ?? "", a = t.edgesJoining(r, i).filter((h) => n.has(h)), l = a.find((h) => t.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === r });
  }
  return s;
}
function Xr(t, e) {
  const n = gm(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Va(t) {
  return {
    initial: () => Xr(t, null),
    lasting: (e, n) => n.open === void 0 ? e : Xr(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: bm(t, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${Z(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${Z(s)} with "open"`;
    },
    drawn: (e, n) => mm(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${Z(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: ve.packetPerEdge * Math.max(1, r.path.length - 1), withPrevious: r.withPrevious, arrives: r.path[r.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Mt(t) {
  return t === null ? "at the top level" : `inside ${Z(t)}`;
}
function ym(t) {
  const e = [], n = (s, o, r, i) => {
    e.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Ja(t, e, n) {
  Gp(n, e, t.edges ?? []), t.nodes.forEach((s, o) => {
    s.inside && Ja(s.inside, [...e, "nodes", o, "inside"], n);
  });
}
function vm(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${Z(o.id)} is already used at ${Fn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of ym(e)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > B.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(B.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > B.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Ct(n, [...o.path, "nodes"], o.level.nodes.length, B.nodesPerLevel, "nodes on one level"), Ct(n, [...o.path, "edges"], o.level.edges.length, B.edgesPerLevel, "edges on one level"), Ct(n, [...o.path, "groups"], o.level.groups.length, B.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, c) => {
      const l = [...o.path, "nodes", c];
      if (Yt(n, l, a), a.group !== void 0) {
        const h = t.get(a.group);
        !h || h.type !== "group" ? n.error([...l, "group"], `No group with id ${Z(a.group)} ${Mt(o.owner)}.`, at(a.group, i) ?? (i.length > 0 ? `Groups here: ${$e(i)}.` : `Add the group to "groups" ${Mt(o.owner)}.`)) : h.level !== o.owner && n.error([...l, "group"], `The group ${Z(a.group)} is ${Mt(h.level)}, but this node is ${Mt(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, c) => {
      const l = [...o.path, "edges", c];
      Yt(n, l, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = t.get(u);
        d ? d.type !== "node" ? n.error([...l, h], `${Z(u)} is ${en(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...l, h], `The node ${Z(u)} is ${Mt(d.level)}, but this edge is ${Mt(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, h], `No node with id ${Z(u)}.`, at(u, r) ?? `Nodes ${Mt(o.owner)}: ${$e(r)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, c) => Yt(n, [...o.path, "groups", c], a));
  }
  const s = t.nodeCount();
  Ct(n, ["nodes"], s, B.nodesPerScene, "nodes in the scene, all levels together");
}
class wm {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${Z(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${$e(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${Z(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const r = n.send ?? [];
    r.length > B.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(B.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(e, n, s, o) {
    const r = this.refs.sink;
    je(r, [...e, "label"], n.label, B.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((h, u) => {
      const d = [...e, "path", u], f = this.model.get(h);
      if (!f) {
        r.error(d, `No node with id ${Z(h)}.`, at(h, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(d, `${Z(h)} is ${en(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(d, `${Z(h)} is ${Mt(f.level)}, but the packet starts ${Mt(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        r.error(d, `The path visits ${Z(h)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      o.drawn.has(h) || (r.error(d, `${Z(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), l = !1);
    }), !!l)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? r.error([...e, "path", h + 1], `The edge between ${Z(u)} and ${Z(d)} is not visible at this step.`, `Show ${Z(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : r.error([...e, "path", h + 1], `No edge joins ${Z(u)} and ${Z(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function xm(t, e, n) {
  const s = n.sink;
  Ja(t, [], s);
  const o = new Qo(e);
  vm(o, e, s), je(s, ["title"], e.title, B.sceneTitle, "The title"), je(s, ["summary"], e.summary, B.summary, "The summary"), qo(s, e.steps.length, n.inDeck);
  const r = new xn(o.index, e.steps, Va(o)), i = new wm(o, r.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: o, states: r.states };
}
function Qr(t, e, n) {
  return Cn(t, e, n) ? St(n) : null;
}
function qa(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (St(e) === null && St(n) === null) return r;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Qr(t, i.id, e), c = Qr(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? l.line += d : l.stubs.set(u, (l.stubs.get(u) ?? 0) + d);
    };
    a === c ? h(c, 1) : (h(a, s), h(c, o)), r.set(i.id, l);
  }
  return r;
}
function km(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = o.byId.get("open"), h = l ? Xe(l, i) : 1, u = e.objectFrames(n, i, o, r, (_, v) => r === "reduced" ? h : Ce(v ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const _ of t.objects.values()) {
    if (!_.hasInside) continue;
    const v = a.lasting.openNodes.has(_.id), w = c.lasting.openNodes.has(_.id);
    let $ = w ? 1 : 0;
    l && v !== w && (r === "reduced" ? $ = w ? h : 1 - h : $ = w ? Xt(Ce(2 * h)) : 1 - Xt(Ce(2 * h - 1))), d.set(_.id, $);
  }
  const f = l ? r === "reduced" ? 1 - h : 1 - Ce(2 * h) : 0, p = l ? r === "reduced" ? h : Ce(2 * h - 1) : 1, m = qa(t, a.lasting, c.lasting, f, p), y = /* @__PURE__ */ new Map(), b = [];
  for (const _ of c.moment.packets) {
    const v = o.byId.get(`packet:${String(_.index)}`);
    if (!v) continue;
    const w = t.get(_.path[0] ?? "")?.level ?? null, $ = { key: `packet:${String(_.index)}`, level: w, hops: _.hops, label: _.label, tone: _.tone };
    if (r === "reduced") {
      if (i < v.start) continue;
      const S = Ce((i - v.start) / ve.reduced);
      b.push({ ...$, fraction: 1, opacity: S, still: !0 });
      for (const E of _.hops) E.edge !== null && y.set(E.edge, Math.max(y.get(E.edge) ?? 0, S));
      continue;
    }
    const z = Gc(o, v, i);
    z !== null && b.push({ ...$, fraction: Xt(z), opacity: 1, still: !1 });
  }
  let k = r === "full" && (b.length > 0 || o.packetSpan !== null || c.pulse.length > 0);
  if (r === "full" && !k) {
    for (const [_, v] of c.objects)
      if (v.status === "busy" && c.drawn.has(_)) {
        k = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: k,
    step: n,
    t: i,
    motion: r,
    objects: u,
    open: d,
    forms: m,
    highlight: y,
    packets: b,
    busyPhase: Yo(i, r)
  };
}
function ei(t, e, n, s, o, r) {
  const i = e.state(n), a = e.settled(n, s, o, r), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: c, forms: qa(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function $m(t, e) {
  const n = 1 - e, s = n * n * n, o = 3 * n * n * e, r = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + o * t[1].x + r * t[2].x + i * t[3].x, y: s * t[0].y + o * t[1].y + r * t[2].y + i * t[3].y };
}
class er {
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
function Mm(t, e = 16) {
  const n = [];
  return t.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= e; r++) n.push($m(s, r / e));
  }), n;
}
function dt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of t)
    e = Math.min(e, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: e, y: n, width: s - e, height: o - n };
}
function Le(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function on(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function ts(t, e, n) {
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
const At = [0, 1];
function Mn(t, e, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (t < o.x && n < o.x || t > r && n > r || e < o.y && s < o.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return At[0] = 0, At[1] = 1, !ts(-a, t - o.x, At) || !ts(a, r - t, At) || !ts(-c, e - o.y, At) || !ts(c, i - e, At) ? !1 : At[1] - At[0] > 0.02;
}
const go = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Ka = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', R = {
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
function _m(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Ka : go}`;
}
function Ya(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const Xa = "http://www.w3.org/2000/svg", ti = /* @__PURE__ */ new WeakMap();
function x(t) {
  return (Math.round(t * 100) / 100).toString();
}
function H(t, e, n) {
  let s = ti.get(t);
  s || (s = /* @__PURE__ */ new Map(), ti.set(t, s));
  const o = n === null ? null : typeof n == "number" ? x(n) : n, r = s.get(e);
  if (o === null) {
    if (r === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  r !== o && (s.set(e, o), t.setAttribute(e, o));
}
function Q(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  H(t, "opacity", n === 1 ? null : n), H(t, "visibility", n === 0 ? "hidden" : null);
}
function Sm(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function T(t, e, n = {}, s) {
  const o = t.createElementNS(Xa, e);
  for (const [r, i] of Object.entries(n)) H(o, r, i);
  return s && s.appendChild(o), o;
}
function Qe(t, e, n = 1) {
  const s = `translate(${x(t)} ${x(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const Em = 0.35, un = { height: 19, pad: 16, overhang: 8 };
function Ot(t, e) {
  return Math.ceil(e.width(t, R.badge)) + un.pad;
}
function Je(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function Gt(t) {
  return 1 - (1 - Em) * t.dim;
}
function $t(t, e, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${x(t + r)} ${x(e)}H${x(t + n - r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + n)} ${x(e + r)}V${x(e + s - r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + n - r)} ${x(e + s)}H${x(t + r)}A${x(r)} ${x(r)} 0 0 1 ${x(t)} ${x(e + s - r)}V${x(e + r)}A${x(r)} ${x(r)} 0 0 1 ${x(t + r)} ${x(e)}Z`;
}
function et(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const _n = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Wn {
  constructor(e, n, s = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(T(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const r = e[o];
      if (!r) {
        Q(s, 0);
        return;
      }
      const i = r.still ? _n.still : _n.start + _n.grow * r.phase, a = n(i);
      H(s, "d", a.d), H(s, "transform", a.transform ?? null), Q(s, (r.still ? _n.alphaStill : _n.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class ft {
  constructor(e, n, s, o) {
    this.doc = e, this.order = s, this.build = o, this.group = T(e, "g", {}, n);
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
    H(this.group, "transform", `${Qe(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${x(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && o.set(e.from, (o.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && o.set(e.to, (o.get(e.to) ?? 0) + e.p);
    for (const [r, i] of this.cache) o.has(r) || Q(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (Q(a.element, i), a.dots.forEach((c, l) => {
        const h = Math.sin(2 * Math.PI * (s - l * 0.16));
        H(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), Q(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Un {
  constructor(e, n, s) {
    this.env = s, this.group = T(e, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = T(e, "g", {}, this.group), i = T(e, "rect", { class: "rv-badge-box", height: un.height, y: -19 / 2, rx: un.height / 2 }, r), a = T(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    H(this.group, "transform", Qe(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        Q(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = Ot(o, this.env.measure));
      const c = n.align === "end" ? un.overhang - a.width : -8;
      H(a.box, "x", c), H(a.box, "width", a.width), H(a.text, "x", c + a.width / 2), Q(a.root, r);
    });
  }
}
function Te(t, e, n, s) {
  const o = { d: n };
  return s && (o.class = s), T(t, "path", o, e);
}
function Qa(t, e) {
  const n = T(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      Te(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), T(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Te(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Te(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      Te(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), Te(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Te(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      T(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Te(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Te(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Te(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Te(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      T(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Te(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      T(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Te(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      T(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Te(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      T(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Ns(t, e) {
  const n = T(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      T(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      T(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(T(t, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      T(t, "circle", { r: 8, class: "rv-chip" }, n), Te(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      T(t, "circle", { r: 8, class: "rv-chip-strong" }, n), Te(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      T(t, "circle", { r: 8, class: "rv-chip" }, n), Te(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function tn(t, e) {
  const n = T(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Te(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Te(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Te(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function zm(t) {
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
function Om(t) {
  const e = T(t, "g", { class: "rv-chevron" });
  return T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), Te(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const Tm = new Set("iljtf.,;:'|!()[]{} "), Pm = new Set("mwMW@%");
function Am(t) {
  return t === " " || Tm.has(t) ? 0.3 : Pm.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const yn = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += Am(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function Rm(t) {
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
  if (!e) return yn;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = _m(r), a = `${i}\0${o}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(o).width;
      return s.set(a, l), l;
    }
  };
}
function Ge(t, e, n, s) {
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
function Tt(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, n.width(o, e));
  return s;
}
class it {
  constructor(e, n, s, o, r) {
    this.doc = e, this.font = o, this.measure = r, this.group = T(e, "g", {}, n), this.text = T(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : Ge(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(T(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => Sm(s, this.lines[o] ?? ""));
    }
    H(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      H(s, "x", n.x), H(s, "y", n.y + o * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(T(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, r) => {
        const i = this.widths[r] ?? 0;
        if (r >= this.lines.length || e <= 0) {
          Q(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + r * s.line + s.line / 2 + 0.5;
        H(o, "x1", a - 1), H(o, "x2", a + i + 1), H(o, "y1", c), H(o, "y2", c), Q(o, e);
      });
    }
  }
  opacity(e) {
    Q(this.group, e);
  }
  fill(e) {
    H(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const ge = { length: 8, half: 4.6, back: 1 }, It = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Im(t, e, n) {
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
function Cm(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * ge.length, y: n[3].y - s.y * ge.length }, n[2] = { x: n[2].x - s.x * ge.length * 0.5, y: n[2].y - s.y * ge.length * 0.5 });
  let o = "";
  e.forEach((m, y) => {
    y === 0 && (o += `M${x(m[0].x)} ${x(m[0].y)}`), o += `C${x(m[1].x)} ${x(m[1].y)} ${x(m[2].x)} ${x(m[2].y)} ${x(m[3].x)} ${x(m[3].y)}`;
  });
  const r = t.end, i = { x: r.x - s.x * (ge.length + ge.back), y: r.y - s.y * (ge.length + ge.back) }, a = { x: -s.y, y: s.x }, c = `M${x(r.x)} ${x(r.y)}L${x(i.x + a.x * ge.half)} ${x(i.y + a.y * ge.half)}L${x(i.x - a.x * ge.half)} ${x(i.y - a.y * ge.half)}Z`, l = Mm(t.segments, It.samples);
  let h = 0, u = 1 / 0;
  l.forEach((m, y) => {
    const b = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    b < u && (u = b, h = y);
  });
  const d = l[Math.max(0, h - 1)] ?? t.mid, f = l[Math.min(l.length - 1, h + 1)] ?? t.mid, p = new er(l);
  return { samples: l, line: o, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class tr {
  constructor(e, n, s, o, r, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Cm(o), this.root = T(e, "g", { class: c, "data-id": s }, n), this.highlight = T(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = T(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: T(e, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: T(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new it(e, this.root, "rv-edge-label", R.edgeLabel, a.measure)), this.extra = T(e, "g", {}, this.root), this.mark = new ft(e, this.root, Ft, (l, h) => ({ element: tn(l, h), dots: [] })), this.status = new ft(e, this.root, Uo, (l, h) => h === "active" ? { element: Om(l), dots: [] } : h === "error" || h === "off" ? Ns(l, h) : null);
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
      x: Ve(n.label.x, n.labelAside.x, s),
      y: Ve(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const o = e.visible * Gt(e) * s;
    if (Q(this.root, o), o <= 0) return;
    Q(this.highlight, n);
    const r = Je(e.status, "active");
    et(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, H(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), H(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), H(m.line, "style", r > 0 ? `stroke-width: ${x((this.style === "data" ? It.dataWidth : It.width) + It.activeExtra * r)}px` : null), Q(m.line, f), Q(m.arrow, f));
    });
    const i = Je(e.mark, "removed"), a = this.labelRect(1 - Je(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    et(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const y = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, k = y ? a.x + c + (a.width - c - b) / 2 : a.x + c;
      m.set(d, { x: k, y: a.y, anchor: "start", width: b + 1, line: R.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + It.markInset, y: a.y + R.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? It.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(e.status, { x: h.x, y: h.y, scale: It.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(T(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = It.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        Q(d, 0);
        return;
      }
      H(d, "style", `stroke-width: ${x(p.still ? u.still : u.start + u.grow * p.phase)}px`), Q(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const le = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, I = {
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
function ni(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], y = n.get(m.id) ?? [];
      if (m.next >= y.length) {
        o.set(m.id, 2), p.pop();
        continue;
      }
      const b = y[m.next++], k = o.get(b.to) ?? 0;
      k === 1 ? s.add(b.id) : k === 0 && (o.set(b.to, 1), p.push({ id: b.to, next: 0 }));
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
  for (let f = 0; f < I.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const y = i.get(m) ?? [], b = r.get(m) ?? [];
      if (y.length === 0 && b.length === 0) continue;
      const k = y.length > 0 ? Math.max(...y.map(($) => u.get($) ?? 0)) + 1 : -1 / 0, _ = b.length > 0 ? Math.min(...b.map(($) => u.get($) ?? 0)) - 1 : 1 / 0;
      if (k > _) continue;
      const v = [...y.map(($) => (u.get($) ?? 0) + 1), ...b.map(($) => (u.get($) ?? 0) - 1)].sort(($, z) => $ - z), w = v[Math.floor((v.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(_, Math.max(k, w)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function ec(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), o = new Set(t.groups.map((S) => S.id)), r = /* @__PURE__ */ new Map();
  for (const S of t.nodes) r.set(S.id, e === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const E = r.get(S.id);
    c.has(E) || (c.add(E), a.push(E));
  }
  const l = [];
  for (const S of i) {
    const E = r.get(S.from), O = r.get(S.to);
    E !== O && l.push({ id: S.id, from: E, to: O });
  }
  const h = ni(a, l), u = /* @__PURE__ */ new Set();
  for (const S of l)
    u.add(S.from), u.add(S.to);
  const d = a.filter((S) => !u.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([O]) => u.has(O)).map(([, O]) => O)) + 1, E = u.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((O, N) => h.rank.set(O, N % Math.max(1, E)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const E = t.nodes.filter((K) => r.get(K.id) === S).map((K) => K.id), O = new Set(E), N = i.filter((K) => O.has(K.from) && O.has(K.to)).map((K) => ({ id: K.id, from: K.from, to: K.to })), te = ni(E, N);
    let U = 0;
    for (const K of E) {
      const he = te.rank.get(K) ?? 0;
      p.set(K, he), U = Math.max(U, he);
    }
    f.set(S, U + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const E = h.rank.get(S) ?? 0;
    m.set(E, Math.max(m.get(E) ?? 1, f.get(S) ?? 1));
  }
  const y = /* @__PURE__ */ new Map(), b = [];
  let k = 0;
  for (const S of [...m.keys()].sort((E, O) => E - O))
    y.set(S, k), k > 0 && b.push(k), k += m.get(S) ?? 1;
  const _ = /* @__PURE__ */ new Map();
  for (const S of n) {
    const E = r.get(S);
    _.set(S, (y.get(h.rank.get(E) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const S of i) (_.get(S.from) ?? 0) > (_.get(S.to) ?? 0) && v.add(S.id);
  const w = Math.max(0, k - 1);
  if (e === "units") return { rank: _, reversed: v, breaks: b, maxRank: w };
  const $ = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const E = _.get(S.id) ?? 0, O = $.get(S.group);
    $.set(S.group, O ? [Math.min(O[0], E), Math.max(O[1], E)] : [E, E]);
  }
  const z = [];
  for (let S = 1; S <= w; S++) [...$.values()].some(([E, O]) => E < S && S <= O) || z.push(S);
  return { rank: _, reversed: v, breaks: z, maxRank: w };
}
function qt(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? I.nodeGap : n(t) || n(e) ? (I.nodeGap + I.dummyGap) / 2 : I.dummyGap;
}
function jm(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(t.groups.map((g) => g.id));
  for (const { node: g, layer: P } of t.nodes) {
    const L = e ? g.height : g.width, C = { key: `n:${g.id}`, kind: "node", layer: P, c: L, m: e ? g.width : g.height, anchor: L / 2, group: g.group !== null && o.has(g.group) ? g.group : null, node: g, pos: 0, offset: 0 };
    n.push(C), s.set(C.key, C);
  }
  for (const g of t.anchors) {
    const P = Math.max(I.thin, I.corridorShare * g.corridor), L = { key: g.key, kind: "anchor", layer: g.layer, c: P, m: 0, anchor: P / 2, group: null, pos: 0, offset: 0, ...g.pin ? { pin: g.pin } : {} };
    n.push(L), s.set(L.key, L);
  }
  const r = /* @__PURE__ */ new Map();
  for (const g of n) {
    if (g.group === null) continue;
    const P = r.get(g.group);
    r.set(g.group, P ? { first: Math.min(P.first, g.layer), last: Math.max(P.last, g.layer) } : { first: g.layer, last: g.layer });
  }
  const i = Math.min(0, ...n.map((g) => g.layer));
  for (const g of t.groups)
    r.has(g.id) || (n.push({ key: `h:${g.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: g.id, pos: 0, offset: 0 }), r.set(g.id, { first: i, last: i }));
  const a = [];
  for (const g of t.edges) {
    const P = s.get(g.from), L = s.get(g.to);
    if (!P || !L || P.layer >= L.layer) continue;
    const C = g.edge, G = P.group, j = L.group, D = P.layer, ne = L.layer, ce = (D + ne) / 2;
    let be = D + 1;
    for (let de = D + 1; de < ne; de += 2) Math.abs(de - ce) < Math.abs(be - ce) && (be = de);
    const Ee = [P];
    let He = null, bt = null;
    const Ae = Math.max(I.lineHalf, I.corridorShare * 0.5 * C.corridor);
    for (let de = D + 1; de < ne; de++) {
      let Ze = null;
      const Vt = G !== null ? r.get(G) : void 0, Pt = j !== null ? r.get(j) : void 0;
      if (G !== null && G === j) Ze = G;
      else {
        const Ke = Vt !== void 0 && de <= Vt.last, kn = Pt !== void 0 && de >= Pt.first;
        Ke && kn ? Ze = de - D <= ne - de ? G : j : Ke ? Ze = G : kn && (Ze = j);
      }
      let yt;
      if (de === be && g.labelled && C.label) {
        const Ke = C.labelGap + C.statusRoom;
        yt = e ? { key: `l:${C.id}`, kind: "label", layer: de, c: C.label.height + Ke + Ae, m: C.label.width + 2 * I.labelPadMain, anchor: C.label.height + Ke, group: Ze, pos: 0, offset: 0 } : { key: `l:${C.id}`, kind: "label", layer: de, c: Ae + Ke + C.label.width, m: C.label.height + 2 * I.labelPadMain, anchor: Ae, group: Ze, pos: 0, offset: 0 }, He = yt;
      } else {
        const Ke = Math.max(I.thin, I.corridorShare * C.corridor);
        yt = { key: `d:${C.id}:${String(de)}`, kind: "dummy", layer: de, c: Ke, m: 0, anchor: Ke / 2, group: Ze, pos: 0, offset: 0 };
      }
      de === be && (bt = yt), n.push(yt), Ee.push(yt);
    }
    Ee.push(L), a.push({ id: C.id, edge: C, elements: Ee, labelEl: He, midEl: bt ?? P });
  }
  const c = new Map(t.groups.map((g) => [g.id, g.labelWidth])), l = t.flip === !0 && !e, h = e || l ? 0 : I.groupHeader, u = l ? I.groupHeader : 0;
  if (!e)
    for (const [g, P] of r) {
      const L = l ? a.some((G) => G.elements.some((j, D) => D + 1 < G.elements.length && j.layer === P.last && j.group === g && G.elements[D + 1].group !== g)) : a.some((G) => G.elements.some((j, D) => D > 0 && j.layer === P.first && j.group === g && G.elements[D - 1].group !== g)), C = l ? P.last : P.first;
      L && n.push({ key: `t:${g}`, kind: "title", layer: C, c: c.get(g) ?? 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((g) => g.layer)), f = Math.max(...n.map((g) => g.layer));
  for (const [g, P] of r)
    for (let L = P.first; L <= P.last; L++)
      n.some((C) => C.layer === L && C.group === g) || n.push({ key: `h:${g}:${String(L)}`, kind: "hold", layer: L, c: 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const g of n) p[g.layer - d]?.push(g);
  const m = (g) => g - d, y = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map(), _ = (g, P, L) => {
    let C = k.get(g);
    C || (C = /* @__PURE__ */ new Map(), k.set(g, C)), C.set(P, L);
  };
  for (const g of a)
    for (let P = 0; P + 1 < g.elements.length; P++) {
      const L = g.elements[P], C = g.elements[P + 1];
      b.set(L, [...b.get(L) ?? [], C]), y.set(C, [...y.get(C) ?? [], L]);
      const G = L.kind !== "node" && C.kind !== "node" ? 8 : L.kind !== "node" || C.kind !== "node" ? 2 : 1;
      _(L, C, G), _(C, L, G);
    }
  const v = t.nodes.map(({ node: g }) => s.get(`n:${g.id}`)).filter((g) => g !== void 0);
  Dm(p, y, b, v, a);
  const w = /* @__PURE__ */ new Map();
  for (const [g, P] of r) w.set(g, { group: g, first: P.first, last: P.last, members: n.filter((L) => L.group === g), size: 0, top: 0 });
  Gm(p, a, w, m), Wm(a);
  for (const g of w.values()) Um(g, p, m, y, b, k, e, c.get(g.group) ?? 0);
  Hm(p, w, y, b, k);
  const $ = (g) => {
    if (g.group !== null) {
      const P = w.get(g.group);
      if (P) return P.top + g.offset;
    }
    return g.pos;
  };
  Bm(a, p, m, w, $);
  const z = Vm(a, $), S = /* @__PURE__ */ new Map();
  for (const g of a) {
    const P = g.elements[0], L = g.elements[g.elements.length - 1], C = [{ layer: P.layer, m: 0, c: z.get(`out:${g.id}`) ?? $(P) + P.anchor, el: P, side: "start" }];
    for (let G = 1; G + 1 < g.elements.length; G++) {
      const j = g.elements[G], D = $(j) + j.anchor;
      j.kind === "label" ? C.push({ layer: j.layer, m: 0, c: D, el: j, side: "start" }, { layer: j.layer, m: 0, c: D, el: j, side: "end" }) : C.push({ layer: j.layer, m: 0, c: D, el: j, side: "through" });
    }
    C.push({ layer: L.layer, m: 0, c: z.get(`in:${g.id}`) ?? $(L) + L.anchor, el: L, side: "end" });
    for (let G = 1; G < C.length; G++) {
      const j = C[G], D = C[G - 1];
      (j.el.kind === "dummy" && Math.abs(j.c - D.c) < I.snap || Math.abs(j.c - D.c) < 0.5) && (j.c = D.c);
    }
    for (let G = C.length - 2; G > 0; G--) {
      const j = C[G], D = C[G + 1];
      j.el.kind === "dummy" && Math.abs(j.c - D.c) < I.snap && (j.c = D.c);
    }
    for (let G = 1; G < C.length; G++) {
      const j = C[G], D = C[G - 1];
      j.el.kind === "node" && Math.abs(j.c - D.c) < 2 && (j.c = D.c);
    }
    S.set(g.id, C);
  }
  const E = [];
  for (const [g, P] of S)
    for (let L = 0; L + 1 < P.length; L++) {
      const C = P[L], G = P[L + 1];
      C.layer === G.layer || Math.abs(C.c - G.c) < 0.5 || E.push({ chain: g, index: L, layer: C.layer, a: C, b: G, lo: 0, hi: 0, lane: 0 });
    }
  const O = /* @__PURE__ */ new Map();
  for (const g of E) O.set(g.layer, [...O.get(g.layer) ?? [], g]);
  const N = /* @__PURE__ */ new Map(), te = (g, P) => g.el.kind === "node" ? P === "start" ? I.startClear : I.endClear : g.el.kind === "label" ? I.corner : 0;
  for (const [g, P] of O) {
    const L = Lm(P.map((G) => [Math.min(G.a.c, G.b.c) - I.laneGap / 2, Math.max(G.a.c, G.b.c) + I.laneGap / 2]));
    let C = Math.max(...P.map((G) => te(G.a, "start") + te(G.b, "end"))) + 2 * I.corner + (L - 1) * I.laneGap;
    for (const G of w.values())
      G.last === g && (C += I.groupPad + I.bendClear + u), G.first === g + 1 && (C += I.groupPad + I.bendClear + h);
    N.set(m(g + 1), C);
  }
  const U = p.map((g) => Math.max(0, ...g.map((P) => P.m))), K = /* @__PURE__ */ new Map(), he = /* @__PURE__ */ new Map();
  for (const g of w.values())
    K.set(g.group, I.groupPad + h), he.set(g.group, I.groupPad + u);
  const oe = [...w.values()].map((g) => ({ ...g, first: m(g.first), last: m(g.last) })), re = [];
  for (const g of a) {
    const P = g.elements[0], L = g.elements[g.elements.length - 1], C = g.edge.run ?? 0;
    C > 0 && P.kind === "node" && L.kind === "node" && re.push({ a: m(P.layer), b: m(L.layer), half: (P.m + L.m) / 2, run: C });
  }
  let se = ri(p, U, oe, K, he, e, N, re);
  if (e) {
    let g = !1;
    for (const P of oe) {
      const L = oi(P, se, U, he) - si(P, se, U, K), C = (c.get(P.group) ?? 0) + 2 * I.groupPad;
      if (L < C) {
        const G = (C - L) / 2;
        K.set(P.group, (K.get(P.group) ?? 0) + G), he.set(P.group, (he.get(P.group) ?? 0) + G), g = !0;
      }
    }
    g && (se = ri(p, U, oe, K, he, e, N, re));
  }
  const X = (g) => se[m(g.layer)] ?? 0, ue = /* @__PURE__ */ new Map();
  for (const g of v) ue.set(g.node?.id ?? g.key, { m: X(g) - g.m / 2, c: $(g), mw: g.m, cw: g.c });
  const F = /* @__PURE__ */ new Map();
  for (const g of oe) {
    const P = si(g, se, U, K), L = oi(g, se, U, he);
    let C = 1 / 0, G = -1 / 0;
    for (const ce of g.members) {
      if (ce.kind === "hold" || ce.kind === "title") continue;
      const be = se[m(ce.layer)] ?? 0;
      C = Math.min(C, be - ce.m / 2), G = Math.max(G, be + ce.m / 2);
    }
    let j = C === 1 / 0 ? P : C - I.groupPad - h, D = G === -1 / 0 ? L : G + I.groupPad + u;
    const ne = e ? (c.get(g.group) ?? 0) + 2 * I.groupPad : 0;
    if (D - j < ne) {
      const ce = (ne - (D - j)) / 2;
      j = Math.max(P, j - ce), D = Math.min(L, Math.max(D + ce, j + ne));
    }
    F.set(g.group, { m: j, c: g.top, mw: D - j, cw: g.size });
  }
  for (const g of S.values())
    for (const P of g) {
      const L = P.el, C = X(L), G = L.node?.attach, j = P.c - $(L);
      L.kind === "node" ? P.m = P.side === "start" ? C + L.m / 2 - (G?.far(j, L.c) ?? 0) : C - L.m / 2 + (G?.near(j, L.c) ?? 0) : L.kind === "label" ? P.m = P.side === "start" ? C - L.m / 2 : C + L.m / 2 : P.m = C;
    }
  const J = /* @__PURE__ */ new Map();
  for (const g of a) for (const P of g.elements) P.kind !== "node" && J.set(P, g.id);
  const we = [...F.values()];
  for (const g of E) {
    const P = Math.min(g.a.c, g.b.c) - I.bendClear, L = Math.max(g.a.c, g.b.c) + I.bendClear, C = (D, ne) => ne > P && D < L;
    let G = g.a.m, j = g.b.m;
    g.a.el.kind === "node" ? G = X(g.a.el) + g.a.el.m / 2 + I.startClear : g.a.el.kind === "label" && (G = g.a.m + I.corner), g.b.el.kind === "node" ? j = X(g.b.el) - g.b.el.m / 2 - I.endClear : g.b.el.kind === "label" && (j = g.b.m - I.corner);
    for (const D of p[m(g.a.layer)] ?? [])
      D === g.a.el || D.kind !== "node" && D.kind !== "label" || J.get(D) === g.chain || C($(D), $(D) + D.c) && (G = Math.max(G, X(D) + D.m / 2 + I.bendClear));
    for (const D of p[m(g.b.layer)] ?? [])
      D === g.b.el || D.kind !== "node" && D.kind !== "label" || J.get(D) === g.chain || C($(D), $(D) + D.c) && (j = Math.min(j, X(D) - D.m / 2 - I.bendClear));
    for (const D of we) {
      if (!C(D.c, D.c + D.cw)) continue;
      const ne = D.m, ce = D.m + D.mw;
      ne > g.a.m && ne < g.b.m && (j = Math.min(j, ne - I.bendClear)), ce > g.a.m && ce < g.b.m && (G = Math.max(G, ce + I.bendClear));
    }
    if (j - G < 2) {
      const D = (se[m(g.a.layer)] ?? 0) + (U[m(g.a.layer)] ?? 0) / 2, ne = (se[m(g.b.layer)] ?? 0) - (U[m(g.b.layer)] ?? 0) / 2, ce = Math.min(g.b.m - 1, Math.max(g.a.m + 1, (D + ne) / 2));
      G = ce - 1, j = ce + 1;
    }
    g.lo = G, g.hi = j;
  }
  for (const g of O.values()) Nm(g);
  const q = /* @__PURE__ */ new Map();
  for (const g of a) {
    const P = S.get(g.id) ?? [], L = /* @__PURE__ */ new Map();
    for (const Ae of E) Ae.chain === g.id && L.set(Ae.index, Ae.lane);
    const C = [];
    P.forEach((Ae, de) => {
      C.push({ m: Ae.m, c: Ae.c });
      const Ze = L.get(de), Vt = P[de + 1];
      Ze !== void 0 && Vt && C.push({ m: Ze, c: Ae.c }, { m: Ze, c: Vt.c });
    });
    const G = fs(ds(C));
    let j = null, D = null;
    const ne = g.edge.label;
    if (ne && g.labelEl) {
      const Ae = X(g.labelEl), de = $(g.labelEl) + g.labelEl.anchor;
      e ? (j = { m: Ae - ne.width / 2, c: de - g.edge.labelGap - ne.height, mw: ne.width, cw: ne.height }, D = { ...j, c: j.c - g.edge.statusRoom }) : (j = { m: Ae - ne.height / 2, c: de + g.edge.labelGap, mw: ne.height, cw: ne.width }, D = { ...j, c: j.c + g.edge.statusRoom });
    }
    const ce = P[0], be = P[P.length - 1], Ee = g.midEl, He = P.find((Ae) => Ae.el === Ee), bt = Ee === g.elements[0] || !He ? { m: ce.m, c: ce.c } : { m: X(Ee), c: He.c };
    q.set(g.id, { cubics: G, first: { m: ce.m, c: ce.c }, last: { m: be.m, c: be.c }, label: j, labelAside: D, mid: bt });
  }
  let ie = 1 / 0, M = -1 / 0, W = 1 / 0, Y = -1 / 0;
  const V = (g) => {
    ie = Math.min(ie, g.m), M = Math.max(M, g.m + g.mw), W = Math.min(W, g.c), Y = Math.max(Y, g.c + g.cw);
  };
  for (const g of ue.values()) V(g);
  for (const g of F.values()) V(g);
  for (const g of q.values()) {
    for (const P of g.cubics) for (const L of P) V({ m: L.m, c: L.c, mw: 0, cw: 0 });
    g.label && V(g.label), g.labelAside && V(g.labelAside);
  }
  for (const g of p) for (const P of g) P.kind === "anchor" && V({ m: X(P), c: $(P), mw: 0, cw: P.c });
  return ie === 1 / 0 && (ie = 0, M = 0, W = 0, Y = 0), { nodes: ue, groups: F, chains: q, extent: { m0: ie, m1: M, c0: W, c1: Y } };
}
function Lm(t) {
  const e = [];
  for (const [o, r] of t) e.push([o, 1], [r, -1]);
  e.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of e)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function Nm(t) {
  const e = (r) => [Math.min(r.a.c, r.b.c), Math.max(r.a.c, r.b.c)], n = t.slice().sort((r, i) => e(r)[0] - e(i)[0]), s = [];
  let o = -1 / 0;
  for (const r of n) {
    const [i, a] = e(r), c = s[s.length - 1];
    c && i < o + I.laneGap ? (c.push(r), o = Math.max(o, a)) : (s.push([r]), o = a);
  }
  for (const r of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = r.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = r.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], h = Math.max(...l.map((f) => f.lo)), u = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(I.laneGap * 1.5, f / (d - 1)) : 0, m = (h + u) / 2;
      l.forEach((y, b) => {
        y.lane = d === 1 ? (y.lo + y.hi) / 2 : m + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function ds(t) {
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
function si(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function oi(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function ri(t, e, n, s, o, r, i, a = []) {
  const c = [], l = r ? I.minRankGapRight : I.minRankGapDown;
  let h = 0;
  for (let u = 0; u < t.length; u++) {
    if (u === 0) {
      c.push(0);
      continue;
    }
    let d = I.layerGap;
    const f = t[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(u) ?? 0);
    for (const p of n)
      p.first === u && (d = Math.max(d, (s.get(p.group) ?? 0) + I.frameClear)), p.last === u - 1 && (d = Math.max(d, (o.get(p.group) ?? 0) + I.frameClear));
    h += (e[u - 1] ?? 0) / 2 + d + (e[u] ?? 0) / 2;
    for (const p of a) p.b === u && p.a < u && (h = Math.max(h, (c[p.a] ?? 0) + p.half + p.run));
    c.push(h);
  }
  return c;
}
function Zm(t, e, n) {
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
function ii(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += Zm(t, e, s);
  return n;
}
function ns(t, e) {
  let n = 0;
  for (const s of t) for (const o of e) s > o && n++;
  return n;
}
function Dm(t, e, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const y = m.pop();
      if (r.has(y)) continue;
      r.set(y, i++);
      const b = n.get(y) ?? [];
      for (let k = b.length - 1; k >= 0; k--) m.push(b[k]);
    }
  };
  for (const p of t) for (const m of p) m.kind === "anchor" && (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of o) for (const m of p.elements) r.has(m) || r.set(m, i++);
  for (const p of t) for (const m of p) r.has(m) || r.set(m, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const y of t)
      for (const b of y) {
        if (b.group === null) continue;
        const k = m.get(b.group) ?? { sum: 0, n: 0 };
        k.sum += p(b), k.n += 1, m.set(b.group, k);
      }
    for (const [y, b] of m) c.set(y, b.sum / b.n);
  }, h = (p) => r.get(p) ?? 0;
  l(h);
  for (let p = 0; p < t.length; p++) t[p] = ai(t[p] ?? [], h, c);
  let u = t.map((p) => p.slice()), d = ii(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, y = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((w, $) => y.set(w, v.length > 1 ? $ / (v.length - 1) : 0.5));
    const b = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const v of b) {
      const w = t[v] ?? [], $ = (S) => {
        const O = ((m ? e.get(S) : n.get(S)) ?? []).map((N) => y.get(N)).filter((N) => N !== void 0);
        return O.length === 0 ? y.get(S) ?? 0 : O.reduce((N, te) => N + te, 0) / O.length;
      }, z = new Map(w.map((S) => [S, $(S)]));
      t[v] = ai(w, (S) => z.get(S) ?? 0, c), t[v]?.forEach((S, E, O) => y.set(S, O.length > 1 ? E / (O.length - 1) : 0.5));
    }
    const k = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((w, $) => k.set(w, v.length > 1 ? $ / (v.length - 1) : 0.5));
    l((v) => k.get(v) ?? 0), Fm(t, e, n);
    const _ = ii(t, n);
    _ < d ? (d = _, u = t.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = u[p] ?? [];
}
function Fm(t, e, n) {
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
          const d = o(h, e), f = o(u, e), p = o(h, n), m = o(u, n), y = ns(d, f) + ns(p, m);
          ns(f, d) + ns(m, p) < y && (c[l] = u, c[l + 1] = h, s.set(h, l + 1), s.set(u, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function ai(t, e, n) {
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
function Gm(t, e, n, s) {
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
function tc(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(I.portEdge, n.nearStart), Math.max(I.portEdge, n.nearEnd)] : [Math.max(I.portEdge, n.farStart), Math.max(I.portEdge, n.farEnd)] : [I.portEdge, I.portEdge];
}
function nc(t, e) {
  return Math.max(I.portGap, Math.min(I.portCorridorMax, t + e));
}
function Wm(t) {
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
      const [l, h] = tc(s.node, i), u = Math.max(0, ...a);
      r = Math.max(r, l + h + (c - 1) * nc(u, u) + (c > 1 ? 0 : 2 * I.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function Um(t, e, n, s, o, r, i, a) {
  const c = new Set(t.members), l = [];
  for (let k = t.first; k <= t.last; k++) l.push((e[n(k)] ?? []).filter((_) => c.has(_)));
  for (const k of l) {
    let _ = 0;
    k.forEach((v, w) => {
      w > 0 && (_ += qt(k[w - 1], v)), v.offset = _, _ += v.c;
    });
  }
  for (let k = 0; k < 30; k++) {
    const _ = k % 2 === 0 ? l : l.slice().reverse();
    for (const v of _)
      v.forEach((w, $) => {
        if (w.kind === "title") return;
        const z = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((U) => c.has(U));
        let S = w.offset;
        if (z.length > 0) {
          let U = 0, K = 0;
          for (const he of z) {
            const oe = r.get(w)?.get(he) ?? 1;
            U += oe * (he.offset + he.anchor), K += oe;
          }
          S = U / K - w.anchor;
        }
        const E = v[$ - 1], O = v[$ + 1], N = E ? E.offset + E.c + qt(E, w) : -1 / 0, te = O ? O.offset - w.c - qt(w, O) : 1 / 0;
        w.offset = Math.min(Math.max(S, N), Math.max(N, te));
      });
  }
  const h = l.find((k) => k.some((_) => _.kind === "title")), u = h?.find((k) => k.kind === "title");
  if (h && u) {
    const k = t.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    u.offset = k.length > 0 ? Math.min(...k.map((w) => w.offset)) : 0;
    let _ = u.offset + u.c, v = u;
    for (const w of h)
      w === u || w.kind === "hold" || (w.offset = Math.max(w.offset, _ + qt(v, w)), _ = w.offset + w.c, v = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const k of t.members)
    k.kind !== "hold" && (d = Math.min(d, k.offset), f = Math.max(f, k.offset + k.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = I.groupPad + (i ? I.groupHeader : 0);
  let m = f - d;
  const y = i ? I.groupHeader : a;
  let b = 0;
  m < y && (b = (y - m) / 2, m = y);
  for (const k of t.members) k.offset = k.kind === "hold" ? p + b : k.offset - d + p + b;
  t.size = p + m + I.groupPad;
}
function Hm(t, e, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const b of e.values()) {
    const k = { kind: "block", block: b, top: 0 };
    r.push(k);
    for (const _ of b.members) i.set(_, k);
  }
  for (const b of t)
    for (const k of b) {
      if (i.has(k)) continue;
      const _ = { kind: "el", el: k, top: 0 };
      r.push(_), i.set(k, _);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const b of r)
    c.set(b, /* @__PURE__ */ new Map()), l.set(b, /* @__PURE__ */ new Map());
  for (const b of t)
    for (let k = 0; k + 1 < b.length; k++) {
      const _ = b[k], v = b[k + 1], w = i.get(_), $ = i.get(v);
      if (w === $) continue;
      const z = w.kind === "block" || $.kind === "block" ? I.blockGap : qt(_, v), S = l.get(w)?.get($) ?? -1 / 0;
      z > S && (l.get(w)?.set($, z), c.get($)?.set(w, z));
    }
  const h = new Map(r.map((b) => [b, c.get(b)?.size ?? 0])), u = r.filter((b) => h.get(b) === 0), d = [];
  for (; u.length > 0; ) {
    const b = u.shift();
    d.push(b);
    for (const k of l.get(b)?.keys() ?? []) {
      const _ = (h.get(k) ?? 0) - 1;
      h.set(k, _), _ === 0 && u.push(k);
    }
  }
  if (d.length < r.length) {
    const b = new Set(d);
    for (const k of r) b.has(k) || d.push(k);
  }
  for (const b of d) {
    let k = 0;
    for (const [_, v] of c.get(b) ?? []) k = Math.max(k, _.top + a(_) + v);
    b.top = k;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, k] of i) f.set(b, k.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of r) {
    const k = [], _ = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of _)
      for (const w of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const $ = i.get(w);
        !$ || $ === b || k.push({ own: f.get(v) ?? 0, other: $, otherRel: f.get(w) ?? 0, w: o.get(v)?.get(w) ?? 1 });
      }
    p.set(b, k);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of r) m.set(b, { preds: [...c.get(b) ?? []], succs: [...l.get(b) ?? []] });
  const y = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const k = b % 2 === 0 ? d : y;
    let _ = 0;
    for (const v of k) {
      const w = p.get(v) ?? [];
      if (w.length === 0) continue;
      let $ = 0, z = 0;
      for (const U of w)
        $ += U.w * (U.other.top + U.otherRel - U.own), z += U.w;
      const S = $ / z;
      let E = -1 / 0, O = 1 / 0;
      const N = m.get(v);
      for (const [U, K] of N?.preds ?? []) E = Math.max(E, U.top + a(U) + K);
      for (const [U, K] of N?.succs ?? []) O = Math.min(O, U.top - a(v) - K);
      E > O && (O = E);
      const te = Math.min(Math.max(S, E), O);
      _ = Math.max(_, Math.abs(te - v.top)), v.top = te;
    }
    if (_ < 0.05 && b > 4) break;
  }
  for (const b of r)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function Bm(t, e, n, s, o) {
  const r = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top + u.size + I.blockGap : o(l) + l.c + qt(l, h);
  }, i = (l, h) => {
    const u = l.group !== null && l.group !== h.group ? s.get(l.group) : void 0;
    return u ? u.top - I.blockGap : o(l) - qt(h, l);
  }, a = (l, h) => {
    const u = e[n(l.layer)] ?? [], d = u.indexOf(l), f = u[d - 1], p = u[d + 1], m = o(l) + h;
    if (f && r(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const y = l.group !== null ? s.get(l.group) : void 0;
    if (y) {
      const b = l.offset + h;
      if (b < I.groupPad - 0.01 || b + l.c > y.size - I.groupPad + 0.01) return !1;
      l.offset = b;
    } else l.pos += h;
    return !0;
  }, c = (l) => l.kind === "node" ? o(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : o(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const h of t)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [c(h.elements[u - 1]) - f, c(h.elements[u + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < I.straightReach).sort((m, y) => Math.abs(m) - Math.abs(y));
        for (const m of p) if (a(d, m)) break;
      }
}
function Vm(t, e) {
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
      c.sort((z, S) => z.other - S.other || z.key.localeCompare(S.key));
      const l = e(r), [h, u] = tc(r.node, a), d = r.node?.span?.(a, r.c), f = l + (d ? d[0] : h), p = l + (d ? d[1] : r.c - u), m = Math.min(Math.max(f, l + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), y = c.length;
      if (y === 1) {
        const z = c[0];
        n.set(z.key, m);
        continue;
      }
      const b = [];
      for (let z = 0; z + 1 < y; z++) b.push(Math.max(I.portSpread, nc(c[z].corridor, c[z + 1].corridor)));
      const k = b.reduce((z, S) => z + S, 0), _ = k > 0 ? Math.min(1, Math.max(0, p - f) / k) : 0, v = k * _;
      let w = m - v / 2;
      w < f && (w = f), w + v > p && (w = Math.max(f, p - v));
      let $ = w;
      c.forEach((z, S) => {
        n.set(z.key, $), $ += (b[S] ?? 0) * _;
      });
    }
  return n;
}
function ci(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const ss = 0.5523;
function fs(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const o = t[s], r = t[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && e.push(ci(n, o));
      break;
    }
    const i = t[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), c = Math.hypot(r.m - o.m, r.c - o.c), l = Math.min(I.corner, a / 2, c / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, u = { m: (r.m - o.m) / (c || 1), c: (r.c - o.c) / (c || 1) }, d = { m: o.m - h.m * l, c: o.c - h.c * l }, f = { m: o.m + u.m * l, c: o.c + u.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(ci(n, d)), l > 0.01 && e.push([d, { m: d.m + h.m * l * ss, c: d.c + h.c * l * ss }, { m: f.m - u.m * l * ss, c: f.c - u.c * l * ss }, f]), n = f;
  }
  return e;
}
function bo(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function Jm(t) {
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
function yo(t, e, n) {
  const s = t.direction === "right", o = new Set(t.nodes.map((M) => M.id)), i = t.edges.filter((M) => o.has(M.from) && o.has(M.to) && M.from !== M.to).map((M) => {
    const W = e.reversed.has(M.id), Y = W ? M.to : M.from, V = W ? M.from : M.to;
    return { edge: M, u: Y, v: V, reversed: W, bu: bo(n, e.rank.get(Y) ?? 0), bv: bo(n, e.rank.get(V) ?? 0) };
  }), a = i.filter((M) => M.bu !== M.bv), c = (M) => M.bv === M.bu + 1, l = [];
  n.bands.forEach(([M, W], Y) => {
    const V = a.some((j) => j.bv === Y) ? 1 : 0, g = { right: s, flip: n.bands.length > 1 && Y % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, P = /* @__PURE__ */ new Set();
    for (const j of t.nodes) {
      const D = e.rank.get(j.id) ?? 0;
      D < M || D > W || (P.add(j.id), g.nodes.push({ node: j, layer: 2 * (D - M + V) }));
    }
    const L = new Set(t.nodes.filter((j) => P.has(j.id) && j.group !== null).map((j) => j.group));
    g.groups = t.groups.filter((j) => L.has(j.id) || Y === 0 && !t.nodes.some((D) => D.group === j.id));
    const C = 2 * (W - M + V + 1), G = (j) => 2 * ((e.rank.get(j) ?? 0) - M + V);
    for (const j of i)
      if (j.bu === Y && j.bv === Y) g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: `n:${j.v}`, labelled: !0 });
      else if (j.bu === Y) {
        const D = `x:${j.edge.id}`, ne = c(j);
        g.anchors.push({ key: D, layer: ne ? G(j.u) + 2 : C, corridor: j.edge.corridor, ...ne ? { pin: "last" } : {} }), g.edges.push({ edge: j.edge, from: `n:${j.u}`, to: D, labelled: !0 });
      } else if (j.bv === Y) {
        const D = `e:${j.edge.id}`, ne = c(j);
        g.anchors.push({ key: D, layer: ne ? G(j.v) - 2 : 0, corridor: j.edge.corridor, ...ne ? { pin: "first" } : {} }), g.edges.push({ edge: j.edge, from: D, to: `n:${j.v}`, labelled: !1 });
      }
    l.push(jm(g));
  });
  const h = n.bands.length > 1;
  for (let M = 1; M < l.length; M += 2) h && (l[M] = Jm(l[M]));
  const u = (M) => M % 2 === 0 ? "high" : "low", d = (M) => M % 2 === 0 ? "low" : "high", f = (M) => u(M.bu) === d(M.bv) && !c(M), p = Math.min(I.gutterLaneMax, Math.max(I.laneGap, ...a.map((M) => I.corridorShare * M.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const M of a) {
    if (f(M)) continue;
    const W = M.bv - 1;
    m.set(W, [...m.get(W) ?? [], M]);
  }
  const y = Math.max(0, ...l.map((M) => M.extent.m1 - M.extent.m0)), b = [];
  let k = 0;
  l.forEach((M, W) => {
    const Y = W % 2 === 1 && h ? y - M.extent.m1 : -M.extent.m0;
    b.push({ dm: Y, dc: k - M.extent.c0 });
    const V = m.get(W)?.length ?? 0;
    k += M.extent.c1 - M.extent.c0 + 2 * I.gutterPad + Math.max(0, V - 1) * p;
  });
  const _ = (M, W) => ({ m: W.m + (b[M]?.dm ?? 0), c: W.c + (b[M]?.dc ?? 0) }), v = (M, W) => ({ ...W, m: W.m + (b[M]?.dm ?? 0), c: W.c + (b[M]?.dc ?? 0) }), w = (M) => {
    const W = l[M.bu]?.chains.get(M.edge.id);
    return W ? _(M.bu, W.last) : { m: 0, c: 0 };
  }, $ = (M) => {
    const W = l[M.bv]?.chains.get(M.edge.id);
    return W ? _(M.bv, W.first) : { m: 0, c: 0 };
  }, z = /* @__PURE__ */ new Map();
  for (const M of ["high", "low"]) {
    const W = a.filter((V) => !c(V) && (u(V.bu) === M || d(V.bv) === M)), Y = (V) => f(V) ? Math.abs($(V).c - w(V).c) : 1 / 0;
    W.sort((V, g) => Y(V) - Y(g) || w(V).c - w(g).c || V.edge.id.localeCompare(g.edge.id)), W.forEach((V, g) => z.set(`${M}|${V.edge.id}`, M === "high" ? y + I.lanePad + g * I.laneGap : -20 - g * I.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [M, W] of m) {
    const Y = (L) => c(L) ? Math.abs($(L).m - w(L).m) : 1e9 + w(L).c, V = W.slice().sort((L, C) => Y(C) - Y(L) || L.edge.id.localeCompare(C.edge.id)), g = l[M], P = (b[M]?.dc ?? 0) + (g?.extent.c1 ?? 0) + I.gutterPad;
    V.forEach((L, C) => S.set(L, P + (V.length - 1 - C) * p));
  }
  const E = (M) => s ? { x: M.m, y: M.c } : { x: M.c, y: M.m }, O = (M) => s ? { x: M.m, y: M.c, width: M.mw, height: M.cw } : { x: M.c, y: M.m, width: M.cw, height: M.mw }, N = /* @__PURE__ */ new Map(), te = /* @__PURE__ */ new Map(), U = /* @__PURE__ */ new Map(), K = /* @__PURE__ */ new Map();
  l.forEach((M, W) => {
    for (const [Y, V] of M.nodes) {
      const g = v(W, V);
      N.set(Y, O(g));
      const P = e.rank.get(Y) ?? 0, L = K.get(P);
      K.set(P, L ? { m0: Math.min(L.m0, g.m), m1: Math.max(L.m1, g.m + g.mw), c0: Math.min(L.c0, g.c), c1: Math.max(L.c1, g.c + g.cw) } : { m0: g.m, m1: g.m + g.mw, c0: g.c, c1: g.c + g.cw });
    }
    for (const [Y, V] of M.groups) {
      const g = O(v(W, V));
      te.has(Y) || te.set(Y, g), U.set(Y, [...U.get(Y) ?? [], g]);
    }
  });
  const he = (M, W) => W.map((Y) => _(M, Y)), oe = /* @__PURE__ */ new Map();
  for (const M of i) {
    const W = l[M.bu]?.chains.get(M.edge.id);
    if (!W) continue;
    let Y = W.cubics.map((D) => he(M.bu, D)), V = _(M.bu, W.mid);
    const g = W.label ? v(M.bu, W.label) : null, P = W.labelAside ? v(M.bu, W.labelAside) : null;
    if (M.bu !== M.bv) {
      const D = l[M.bv]?.chains.get(M.edge.id);
      if (!D) continue;
      const ne = _(M.bu, W.last), ce = _(M.bv, D.first), be = z.get(`${u(M.bu)}|${M.edge.id}`) ?? y;
      if (c(M)) {
        const Ee = S.get(M) ?? (ne.c + ce.c) / 2;
        Y.push(...fs(ds([ne, { m: ne.m, c: Ee }, { m: ce.m, c: Ee }, ce]))), W.label || (V = { m: (ne.m + ce.m) / 2, c: Ee });
      } else if (f(M))
        Y.push(...fs(ds([ne, { m: be, c: ne.c }, { m: be, c: ce.c }, ce]))), W.label || (V = { m: be, c: (ne.c + ce.c) / 2 });
      else {
        const Ee = z.get(`${d(M.bv)}|${M.edge.id}`) ?? 0, He = S.get(M) ?? ne.c;
        Y.push(...fs(ds([ne, { m: be, c: ne.c }, { m: be, c: He }, { m: Ee, c: He }, { m: Ee, c: ce.c }, ce]))), W.label || (V = { m: be, c: (ne.c + He) / 2 });
      }
      Y.push(...D.cubics.map((Ee) => he(M.bv, Ee)));
    }
    if (M.reversed && (Y = Y.slice().reverse().map((D) => [D[3], D[2], D[1], D[0]])), Y.length === 0) continue;
    const L = Y.map((D) => D.map(E)), C = L[L.length - 1];
    let G = { x: C[3].x - C[2].x, y: C[3].y - C[2].y };
    Math.hypot(G.x, G.y) < 0.01 && (G = { x: C[3].x - C[0].x, y: C[3].y - C[0].y });
    const j = Math.hypot(G.x, G.y) || 1;
    oe.set(M.edge.id, {
      id: M.edge.id,
      segments: L,
      mid: E(V),
      axis: s ? "horizontal" : "vertical",
      label: g ? O(g) : null,
      labelAside: P ? O(P) : null,
      start: L[0][0],
      end: C[3],
      endDirection: { x: G.x / j, y: G.y / j }
    });
  }
  let re = 1 / 0, se = 1 / 0, X = -1 / 0, ue = -1 / 0;
  const F = (M) => {
    re = Math.min(re, M.x), se = Math.min(se, M.y), X = Math.max(X, M.x + M.width), ue = Math.max(ue, M.y + M.height);
  };
  for (const M of N.values()) F(M);
  for (const M of U.values()) for (const W of M) F(W);
  for (const M of oe.values()) {
    M.label && F(M.label), M.labelAside && F(M.labelAside);
    for (const W of M.segments) for (const Y of W) F({ x: Y.x, y: Y.y, width: 0, height: 0 });
  }
  re === 1 / 0 && (re = 0, se = 0, X = 0, ue = 0);
  const J = I.margin - re, we = I.margin - se, q = (M) => ({ x: M.x + J, y: M.y + we, width: M.width, height: M.height }), ie = (M) => ({ x: M.x + J, y: M.y + we });
  for (const [M, W] of N) N.set(M, q(W));
  for (const [M, W] of te) te.set(M, q(W));
  for (const [M, W] of U) U.set(M, W.map(q));
  for (const [M, W] of oe)
    oe.set(M, {
      ...W,
      segments: W.segments.map((Y) => Y.map(ie)),
      mid: ie(W.mid),
      label: W.label ? q(W.label) : null,
      labelAside: W.labelAside ? q(W.labelAside) : null,
      start: ie(W.start),
      end: ie(W.end)
    });
  return {
    layout: { direction: t.direction, width: X - re + 2 * I.margin, height: ue - se + 2 * I.margin, nodes: N, groups: te, groupParts: U, edges: oe, bands: n.bands.length },
    rankExtent: K
  };
}
function vo(t, e, n) {
  const s = le.height - 2 * le.pad, o = le.height * n - 2 * le.pad;
  return Math.min(le.maxScale, o / Math.max(1, t), s / Math.max(1, e));
}
function qm(t, e) {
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
          if (s.has(d + 1) && e(l, d) >= I.foldUnitShare * a) {
            u = d;
            break;
          }
      }
      c.push([l, u]), l = u + 1;
    }
    if (c.length < 2 || c.length > I.foldMax) continue;
    const h = c.map((u) => u.join("-")).join(",");
    r.has(h) || (r.add(h), i.push({ bands: c }));
  }
  return i;
}
function Km(t, e, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (v, w) => {
    let $ = 1 / 0, z = -1 / 0, S = 1 / 0, E = -1 / 0;
    for (let O = v; O <= w; O++) {
      const N = t.rankExtent.get(O);
      N && ($ = Math.min($, N.m0), z = Math.max(z, N.m1), S = Math.min(S, N.c0), E = Math.max(E, N.c1));
    }
    return $ === 1 / 0 ? { main: 0, cross: 0 } : { main: z - $, cross: E - S };
  }, a = t.layout, c = o ? a.width : a.height, l = o ? a.height : a.width, h = i(0, e.maxRank), u = Math.max(0, c - h.main), d = Math.max(0, l - h.cross), f = (v, w) => o ? vo(v, w, r) : vo(w, v, r), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), y = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(c, l), k = [], _ = (v, w) => {
    if (!w) return !0;
    const $ = I.foldTie;
    return v.zoom > w.zoom * $ ? !0 : w.zoom > v.zoom * $ ? !1 : v.wraps !== w.wraps ? v.wraps < w.wraps : v.inner !== w.inner ? v.inner < w.inner : v.plan.bands.length < w.plan.bands.length;
  };
  for (const v of qm(e, (w, $) => i(w, $).main)) {
    let w = 0, $ = 0;
    for (const [N, te] of v.bands) {
      const U = i(N, te);
      w = Math.max(w, U.main), $ += U.cross + d * I.bandSlack;
    }
    const z = v.bands.length;
    $ += d * (1 - I.bandSlack) + (z - 1) * (2 * I.gutterPad + I.laneGap), w += u + 2 * I.lanePad + 2 * I.laneGap;
    const S = (N) => bo(v, e.rank.get(N) ?? 0);
    let E = 0, O = 0;
    for (const N of y) {
      if (S(N.from) === S(N.to)) continue;
      E++;
      const te = m.get(N.from) ?? null;
      te !== null && te === (m.get(N.to) ?? null) && O++;
    }
    k.push({ plan: v, zoom: f(w, $), wraps: E, inner: O });
  }
  return k.sort((v, w) => _(v, w) ? -1 : _(w, v) ? 1 : 0), k.filter((v) => v.zoom > b * I.foldEstimateSlack).slice(0, I.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function Ym(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), e.push(s);
  }
  return e;
}
function Xm(t, e, n, s) {
  const o = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / o, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function Qm(t) {
  const e = Ym(t);
  let n = 0, s = 0;
  const o = (t.width + t.height) / 2, r = e.map((l) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, y) => {
      y > 0 && (h += Math.hypot(m.x - l[y - 1].x, m.y - l[y - 1].y)), u = Math.min(u, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: u, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let h = l + 1; h < e.length; h++) {
      const u = r[l], d = r[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = e[l], p = e[h];
      for (let m = 1; m < f.length; m++) {
        const y = f[m - 1], b = f[m], k = Math.min(y.x, b.x), _ = Math.max(y.x, b.x), v = Math.min(y.y, b.y), w = Math.max(y.y, b.y);
        for (let $ = 1; $ < p.length; $++) {
          const z = p[$ - 1], S = p[$];
          Math.max(z.x, S.x) < k || Math.min(z.x, S.x) > _ || Math.max(z.y, S.y) < v || Math.min(z.y, S.y) > w || Xm(y, b, z, S) && i++;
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
      c += Math.max(0, h.width * h.height - I.frameFill * u);
    }
  return { length: n / I.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (I.lineUnit * I.lineUnit) };
}
function eg(t) {
  return t.length + I.scoreLong * t.long + I.scoreCrossing * t.crossings + I.scoreSplit * t.split + I.scoreEmptyFrame * t.emptyFrame;
}
function tg(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? I.readableDefault, s = (c) => vo(c.width, c.height, e), o = t.nodes.length > I.foldTryNodes, r = t.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (c, l, h) => {
    const u = Qm(c);
    i.push({ layout: c, mode: l, bands: h, zoom: s(c), quality: u, score: eg(u) });
  };
  for (const c of r) {
    const l = ec(t, c), h = yo(t, l, { bands: [[0, l.maxRank]] });
    if (a(h.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const u = s(h.layout), d = Km(h, l, t), f = t.nodes.length <= I.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / I.textMuchSmaller || a(yo(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function ng(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * I.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * I.scoreTie + I.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / I.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function sg(t) {
  if (t.aspect === void 0) {
    const s = ec(t);
    return yo(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? I.readableDefault, n = tg(t);
  return (ng(n, e) ?? n[0]).layout;
}
function og(t) {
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
const me = {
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
}, jt = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function _s(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function rg(t, e) {
  const n = _s(t, e, "sublabel");
  return n.length > 0 && n.every(Ya) ? R.sublabelMono : R.sublabel;
}
function sc(t, e, n) {
  return t * R.label.line + (e > 0 ? me.subGap + e * n.line : 0);
}
function ig(t, e, n) {
  const o = t.get(e)?.kind ?? "generic", r = og(o), i = rg(t, e), a = _s(t, e, "label"), c = _s(t, e, "sublabel");
  let l = 0, h = 1, u = 0;
  for (const z of a) {
    const S = Ge(z, R.label, me.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, Tt(S, R.label, n));
  }
  for (const z of c) {
    const S = Ge(z, i, me.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, Tt(S, i, n));
  }
  l = Math.ceil(l);
  const d = sc(h, u, i), f = r !== "person", p = f ? me.glyph + me.glyphGap : 0;
  let m = me.padX, y = me.padX, b = me.padY, k = me.padY;
  r === "cylinder" ? (b = me.capRy * 2 + 7, k = 9) : r === "pipe" ? (m = me.pipeRx * 2 + 6, y = me.pipeRx + 12) : r === "cloud" ? (m = 22, y = 22, b = 15, k = 15) : r === "page" ? y = me.padX + 4 : r === "person" && (b = 8 + me.figure + 6, k = 6, m = 8, y = 8);
  let _ = m + p + l + y, v = b + d + k;
  r === "person" ? _ = Math.max(_, 76) : _ = Math.max(_, me.minWidth), r !== "person" && (v = Math.max(v, me.minHeight + (r === "cylinder" ? 8 : 0))), _ = Math.ceil(_ / 2) * 2, v = Math.ceil(v / 2) * 2;
  const w = p + l, $ = r === "person" ? (_ - l) / 2 : m + (_ - m - y - w) / 2;
  return {
    id: e,
    shape: r,
    kind: o,
    width: _,
    height: v,
    glyph: f,
    textX: r === "person" ? _ / 2 : $ + p,
    textTop: b,
    textBottom: v - k,
    textWidth: l,
    centred: r === "person",
    subStyle: i
  };
}
function ag(t, e, n) {
  const s = _s(t, e, "label"), o = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), r = t.scene.steps.some((l) => {
    const h = l.set?.[e]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const h = Ge(l, R.edgeLabel, jt.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, Tt(h, R.edgeLabel, n));
  }
  const c = o ? jt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * R.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: r ? jt.statusRoom : 0 };
}
const Ie = {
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
}, vt = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, De = {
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
}, We = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, rn = 11, li = 3, os = 6, Js = { mark: 24, badgeGap: 16, end: 8 }, hi = 13, Fe = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, oc = Math.min(R.label.size, R.edgeLabel.size, R.groupLabel.size, R.packet.size, R.frameTitle.size, R.stubName.size), cg = le.minText / oc, ui = 1.25, wo = 16 / 9;
function di(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / wo) / Math.log(ui));
  return wo * ui ** Math.max(-8, Math.min(8, e));
}
const jn = R.stubName;
function nr(t, e, n) {
  const s = e === "error" ? Fe.errorRoom : 0;
  return t === null ? (e === "event" ? Fe.eventDot : Fe.dotWidth) + s : Math.ceil(n.width(t, R.packet)) + Fe.pad + s;
}
function lg(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const o of s.send ?? []) {
      const r = nr(o.label ?? null, o.tone, e);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of t.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (c ? r : Fe.height) + 2 * Fe.clear + Fe.travel;
          n.set(a, { across: Math.max(l.across, Fe.height / 2 + Fe.clear), along: Math.max(l.along, r / 2 + Fe.clear), run: Math.max(l.run, h) });
        }
    }
  return n;
}
function rs(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function hg(t, e) {
  const n = e - 2 * We.side, s = Math.max(2, Math.round(n / We.bumpWidth)), o = n / s;
  if (t < We.side || t > e - We.side) return We.base;
  const r = Math.min(s - 1, Math.floor((t - We.side) / o)), i = We.side + (r + 0.5) * o, a = o * We.bumpRadius, c = We.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function fi(t, e) {
  const n = e - We.base, s = n * We.lobe, o = (e + We.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - o;
  return Math.abs(i) >= s ? We.side : Math.max(0, We.side + r - Math.sqrt(s * s - i * i));
}
function ug(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, o) => rs(s - o / 2, o / 2, me.capRy), far: (s, o) => rs(s - o / 2, o / 2, me.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, o) => rs(s - o / 2, o / 2, me.pipeRx), far: (s, o) => rs(s - o / 2, o / 2, me.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => De.headCy - De.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < De.shoulderTop ? n / 2 - De.headR - 1 : o <= De.shoulderBottom ? n / 2 - De.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (De.shoulderTop + De.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, o) => Math.max(0, fi(s, o) - 1), far: (s, o) => Math.max(0, fi(s, o) - 1), centre: (s) => (s + We.base) / 2 } : { near: (s) => Math.max(0, hg(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function dg(t, e) {
  const n = t.width;
  return e ? () => [De.figureTop + De.portInset, De.shoulderBottom - De.portInset] : (s, o) => s === "near" ? [o / 2 - De.shoulderHalf + De.portInset, o / 2 + De.shoulderHalf - De.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function rc(t, e, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of t.scene.steps) {
    const i = r.set?.[e]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, Ot(r, n));
  return s;
}
function fg(t, e, n, s) {
  const o = rc(t, e.id, s), r = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: rn, nearEnd: rn, farStart: o > 0 ? hi : os, farEnd: r ? rn : os } : { nearStart: rn + li, nearEnd: o > 0 ? Math.max(hi, o - un.overhang + li) : os, farStart: rn, farEnd: r ? rn : os };
}
function pg(t, e, n) {
  const s = t.get(e), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && o.add(l.label), typeof l?.badge == "string" && (r = Math.max(r, Ot(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of o) a = Math.max(a, n.width(c, R.groupLabel));
  return Math.ceil(a + (i ? Js.mark : 0) + (r > 0 ? r + Js.badgeGap : 0) + Js.end);
}
function ic(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function mg(t, e, n, s) {
  let o = 0;
  for (const r of ic(t, e)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const Ss = " › ";
function gg(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function bg(t, e, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, ig(t, a.id, e)), a.type === "edge") {
      const c = ag(t, a.id, e);
      c && o.set(a.id, c);
    }
  const r = lg(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", h = {
      direction: c.direction,
      aspect: n,
      readable: cg,
      nodes: c.nodes.map((u) => {
        const d = s.get(u), f = t.get(u)?.group ?? null, p = { id: u, width: d?.width ?? me.minWidth, height: d?.height ?? me.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = ug(d, l), y = d.shape === "person" ? dg(d, l) : void 0;
        return { ...p, reserve: fg(t, d, l, e), ...m ? { attach: m } : {}, ...y ? { span: y } : {} };
      }),
      edges: c.edges.map((u) => t.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = r.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: jt.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((u) => ({ id: u, labelWidth: pg(t, u, e) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function ac(t, e, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = bg(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, y] of r) i.set(m, sg(y));
  const a = i.get(Jt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, y, b, k, _) => {
    c.set(m, { key: m, owner: y, layout: b, x: k, y: _ });
    for (const [v, w] of b.nodes) l.set(v, { x: w.x + k, y: w.y + _, width: w.width, height: w.height });
    for (const [v, w] of b.groupParts) {
      const $ = w.map((z) => ({ x: z.x + k, y: z.y + _, width: z.width, height: z.height }));
      d.set(v, $), l.set(v, dt($));
    }
  };
  f(Jt(null), null, a, 0, 0);
  const p = (m) => {
    const y = c.get(Jt(m)), b = t.level(m);
    if (!(!y || !b))
      for (const k of b.nodes) {
        const _ = i.get(Jt(k)), v = y.layout.nodes.get(k), w = s.get(k);
        if (!_ || !v || !w) continue;
        const $ = { x: v.x + y.x, y: v.y + y.y, width: v.width, height: v.height }, S = t.ancestors(k).map((q) => t.get(q)?.label ?? q).join(Ss), E = Math.max(1, ...ic(t, k).map((q) => Ge(q, R.label, w.textWidth, e).length)), O = Ie.title + (E - 1) * R.frameTitle.line, N = R.frameTitle.size / R.label.size, te = (S ? e.width(S + Ss, R.frameTitle) : 0) + w.textWidth * N, U = Ie.padX + Ie.statusGap + Ie.textGap + te + Ie.markGap + Ie.markRoom + rc(t, k, e) + Ie.badgeInset + Ie.endRoom, K = [];
        for (const q of b.edges) {
          const ie = t.get(q), M = y.layout.edges.get(q);
          if (!ie?.ends || !M || ie.ends[0] !== k && ie.ends[1] !== k) continue;
          const W = ie.ends[1] === k, Y = W ? ie.ends[0] : ie.ends[1], V = W ? M.end : M.start, g = y.layout.nodes.get(Y), P = gg(V, v), L = P === "left" || P === "right" ? (g ? g.y + g.height / 2 : V.y) * 1e3 + V.y : (g ? g.x + g.width / 2 : V.x) * 1e3 + V.x;
          K.push({ edge: q, other: Y, side: P, incoming: W, order: L, label: o.get(q), nameWidth: mg(t, Y, e, jn) });
        }
        const he = /* @__PURE__ */ new Map();
        for (const q of K) he.set(q.side, [...he.get(q.side) ?? [], q]);
        for (const q of he.values()) q.sort((ie, M) => ie.order - M.order || ie.edge.localeCompare(M.edge));
        const oe = (q, ie) => ie === "left" || ie === "right" ? Math.max(vt.pitchSide, (q.label?.height ?? 0) + jt.labelGap + jn.line + vt.pitchPad) : Math.max(q.nameWidth, 2 * ((q.label?.width ?? 0) + jt.labelGap)) + vt.pitchEnd, re = (q) => (he.get(q) ?? []).reduce((ie, M) => ie + oe(M, q), 0) + 2 * vt.margin, se = Math.max(_.width, U, Ie.minWidth, re("top"), re("bottom")), X = O + Math.max(_.height, re("left"), re("right")), ue = { x: $.x + $.width / 2 - se / 2, y: $.y + $.height / 2 - X / 2, width: se, height: X }, F = ue.x + (se - _.width) / 2, J = ue.y + O + (X - O - _.height) / 2, we = [ue];
        for (const [q, ie] of he) {
          const M = q === "left" || q === "right", W = ie.reduce((V, g) => V + oe(g, q), 0);
          let Y = M ? ue.y + O + (X - O) / 2 - W / 2 : ue.x + se / 2 - W / 2;
          for (const V of ie) {
            const g = oe(V, q), P = Y + g / 2;
            Y += g;
            const L = V.label?.width ?? 0, C = V.label?.height ?? 0, G = Math.max(vt.length, M ? L + vt.labelRoom : C + vt.labelRoom), j = q === "right" || q === "bottom" ? 1 : -1, D = M ? { x: q === "right" ? ue.x + se : ue.x, y: P } : { x: P, y: q === "bottom" ? ue.y + X : ue.y }, ne = M ? { x: D.x + j * G, y: P } : { x: P, y: D.y + j * G }, ce = V.incoming ? ne : D, be = V.incoming ? D : ne, Ee = { x: (ce.x + be.x) / 2, y: (ce.y + be.y) / 2 }, He = be.x - ce.x, bt = be.y - ce.y, Ae = Math.hypot(He, bt) || 1;
            let de = null, Ze = null;
            V.label && (M ? (de = { x: Ee.x - L / 2, y: Ee.y - jt.labelGap - C, width: L, height: C }, Ze = { ...de, y: de.y - V.label.statusRoom }) : (de = { x: Ee.x + jt.labelGap, y: Ee.y - C / 2, width: L, height: C }, Ze = { ...de, x: de.x + V.label.statusRoom }));
            const Vt = {
              segments: [[ce, { x: ce.x + He / 3, y: ce.y + bt / 3 }, { x: ce.x + 2 * He / 3, y: ce.y + 2 * bt / 3 }, be]],
              mid: Ee,
              axis: M ? "horizontal" : "vertical",
              label: de,
              labelAside: Ze,
              start: ce,
              end: be,
              endDirection: { x: He / Ae, y: bt / Ae }
            }, Pt = jn.line;
            let yt, Ke;
            if (M) {
              const sn = ne.x + j * vt.nameGap;
              yt = { x: sn, y: P - Pt / 2, anchor: q === "right" ? "start" : "end" }, Ke = { x: q === "right" ? sn : sn - V.nameWidth, y: P - Pt / 2, width: V.nameWidth, height: Pt };
            } else {
              const sn = q === "bottom" ? ne.y + vt.nameGap : ne.y - vt.nameGap - Pt;
              yt = { x: P, y: sn, anchor: "middle" }, Ke = { x: P - V.nameWidth / 2, y: sn, width: V.nameWidth, height: Pt };
            }
            const kn = dt([
              { x: Math.min(ce.x, be.x), y: Math.min(ce.y, be.y), width: Math.abs(He), height: Math.abs(bt) },
              Ke,
              ...Ze ? [Ze] : [],
              ...de ? [de] : []
            ]);
            we.push(kn);
            const Cc = { edge: V.edge, owner: k, other: V.other, side: q, route: Vt, name: yt, nameRect: Ke, bounds: kn };
            let Vn = u.get(V.edge);
            Vn || (Vn = /* @__PURE__ */ new Map(), u.set(V.edge, Vn)), Vn.set(k, Cc);
          }
        }
        h.set(k, { id: k, rect: ue, title: O, prefix: S, bounds: dt(we) }), f(Jt(k), k, _, F, J), p(k);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: o, rects: l, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const lt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, cc = 9, pi = 12, lc = 9, mi = { probe: 6 }, Lt = { node: 6, label: 3, glyph: lc }, gi = { node: 10, edge: 6 };
function yg(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = me.capRy;
      return {
        body: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 1 ${x(e)} ${x(o)}V${x(n - o)}A${x(e / 2)} ${x(o)} 0 0 1 0 ${x(n - o)}Z`,
        detail: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 0 ${x(e)} ${x(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        open: { x: e - 2, y: n - o - 1 },
        ring: s
      };
    }
    case "pipe": {
      const o = me.pipeRx;
      return {
        body: `M${x(o)} 0H${x(e - o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(e - o)} ${x(n)}H${x(o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(o)} 0Z`,
        detail: `M${x(e - o)} 0A${x(o)} ${x(n / 2)} 0 0 0 ${x(e - o)} ${x(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - o * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const o = De, r = e / 2, i = `M${x(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r + o.headR)} ${o.headCy}Z`, a = x(r - o.shoulderHalf), c = x(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${x(r - o.curveCtrlX)} ${o.shoulderTop} ${x(r)} ${o.shoulderTop}C${x(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = We, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${x(o.side)} ${x(n)}H${x(e - o.side)}A${x(r)} ${x(r)} 0 0 0 ${x(e - o.side)} ${x(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${x(c * o.bumpRadius)} ${x(c * o.bumpRadius)} 0 0 0 ${x(u)} ${x(o.base)}`;
      }
      return l += `A${x(r)} ${x(r)} 0 0 0 ${x(o.side)} ${x(n)}Z`, {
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
      const o = me.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${x(e - o)}L${x(e)} ${x(o)}V${x(n - 4)}A4 4 0 0 1 ${x(e - 4)} ${x(n)}H4A4 4 0 0 1 0 ${x(n - 4)}Z`,
        detail: `M${x(e - o)} 0V${x(o)}H${x(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: $t(0, 0, e, n, cc), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function vg(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${x(s)} ${x(o)}) scale(${x(r)} ${x(i)}) translate(${x(-s)} ${x(-o)})` };
}
class wg {
  constructor(e, n, s, o, r, i, a, c) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = yg(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = T(e, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: Qe(o.x, o.y) }, n);
    const l = T(e, "g", {}, this.root);
    this.rings = new Wn(e, l), this.fill = T(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = T(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = T(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: T(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? T(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = T(e, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = Qa(e, r.kind), this.root.appendChild(this.kind)), this.labelGroup = T(e, "g", {}, this.root), this.labels = [0, 1].map(() => new it(e, this.labelGroup, "rv-label", R.label, i.measure)), a && (this.prefix = new it(e, this.root, "rv-frame-prefix", R.frameTitle, i.measure)), this.subGroup = T(e, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = zm(e), this.root.appendChild(this.open), H(this.open, "transform", Qe(this.paths.open.x, this.paths.open.y))), this.mark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] })), a && (this.openMark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] }))), this.status = new ft(e, this.root, Ht, (u, d) => d === "idle" ? null : Ns(u, d)), this.badge = new Un(e, this.root, i);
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
    return o === void 0 && (o = Ge(e, n ? this.box.subStyle : R.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(e, n) {
    const s = sc(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ve(0, n.x, e), y: Ve(0, n.y, e), width: Ve(this.rect.width, n.width, e), height: Ve(this.rect.height, n.height, e) };
  }
  draw(e, n, s, o) {
    const r = e.visible * Gt(e);
    if (Q(this.root, r), r <= 0) return;
    const i = this.local ? Ce(n) : 0, a = this.box, c = Je(e.status, "off"), l = Je(e.status, "error"), h = Je(e.mark, "removed"), u = this.morphRect(i), d = $t(u.x, u.y, u.width, u.height, Ve(cc, Ie.radius, i));
    if (this.openFill) {
      H(this.openFill, "d", d);
      for (const X of this.outlines) X.open && H(X.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    Q(this.fill, (1 - c) * (1 - f)), this.openFill && Q(this.openFill, f), H(this.hatch, "d", i > 0.5 ? d : this.paths.body), Q(this.hatch, l), this.detail && Q(this.detail, 1 - i), et(e.mark).forEach(([X, ue], F) => {
      const J = this.outlines[F];
      if (J) {
        if (J.mark !== X) {
          J.mark = X;
          const we = `rv-outline${X ? ` rv-m-${X}` : ""}`;
          H(J.closed, "class", we), J.open && H(J.open, "class", we);
        }
        Q(J.closed, ue * (J.open ? 1 - f : 1)), J.open && Q(J.open, ue * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    et(e.label).forEach(([X, ue], F) => {
      const J = this.labels[F];
      J && (J.set(X, { x: 0, y: 0, anchor: p, width: a.textWidth, line: R.label.line }), J.opacity(ue), J.strike(h), J.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), y = a.textX + this.dx;
    let b = y, k = m, _ = 1;
    const v = R.frameTitle.size / R.label.size, w = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * v, $ = this.local, z = $ ? $.y + Ie.title / 2 : 0, S = $ ? $.x + Ie.padX + Ie.statusGap + Ie.textGap : 0, E = o ? `${o}${Ss}` : "", O = E ? this.env.measure.width(E, R.frameTitle) : 0;
    if ($ && this.frame) {
      const X = Math.max(1, this.lines(e.label.to, !1)), ue = S + O + (a.centred ? w / 2 : 0), F = $.y + (this.frame.title - X * R.label.line * v) / 2;
      b = Ve(y, ue, i), k = Ve(m, F, i), _ = Ve(1, v, i);
    }
    H(this.labelGroup, "transform", Qe(b, k, _)), this.kind && (H(this.kind, "transform", Qe(y - me.glyph - me.glyphGap, m + R.label.line / 2 - me.glyph / 2)), Q(this.kind, 1 - i));
    const N = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * R.label.line + me.subGap);
    et(e.sublabel).forEach(([X, ue], F) => {
      const J = this.subs[F];
      J && (J.set(X, { x: y, y: N, anchor: p, width: a.textWidth, line: a.subStyle.line }), J.opacity(ue * (1 - i)));
    });
    const te = Ce(2 * i - 1);
    if (this.prefix && $ && (this.prefix.set(E || null, { x: u.x + (S - $.x), y: u.y + (Ie.title - R.frameTitle.line) / 2, anchor: "start", width: 1e5, line: R.frameTitle.line }), this.prefix.opacity(te)), this.rule && this.frame) {
      const X = u.y + this.frame.title;
      H(this.rule, "x1", u.x), H(this.rule, "x2", u.x + u.width), H(this.rule, "y1", X), H(this.rule, "y2", X), Q(this.rule, te);
    }
    const U = this.paths;
    this.open && Q(this.open, 1 - i);
    const K = $ ? { x: $.x + Ie.padX + lc - 1, y: z } : U.status;
    this.status.draw(e.status, { x: Ve(U.status.x, K.x, i), y: Ve(U.status.y, K.y, i), scale: 1 }, s);
    const he = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * _, oe = a.centred ? b + he / 2 : b + he, re = Ce(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: U.mark.x, y: U.mark.y, scale: 1 }, 0), Q(this.mark.group, Ce(1 - 2 * i)), this.openMark.draw(e.mark, { x: oe + Ie.markGap, y: k + R.label.line * _ / 2, scale: 1 }, 0), Q(this.openMark.group, re)) : (this.mark.draw(e.mark, { x: U.mark.x, y: U.mark.y, scale: 1 }, 0), Q(this.mark.group, 1), this.openMark && Q(this.openMark.group, 0));
    const se = $ ? { x: $.x + $.width - Ie.badgeInset, y: z } : U.badge;
    this.badge.draw(e.badge, { x: Ve(U.badge.x, se.x, i), y: Ve(U.badge.y, se.y, i), scale: 1, align: i > 0.5 ? "end" : U.badgeAlign }), this.rings.draw(e.pulses, (X) => i > 0 ? { d: $t(u.x - X, u.y - X, u.width + 2 * X, u.height + 2 * X, Ie.radius + X) } : vg(U, X));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Ot(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - Lt.glyph, y: this.rect.y + n.y - Lt.glyph, width: 2 * Lt.glyph, height: 2 * Lt.glyph });
    return e;
  }
}
class xg {
  constructor(e, n, s, o, r) {
    this.id = s, this.rects = o, this.root = T(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Wn(e, T(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: pi };
      T(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: T(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new it(e, this.root, "rv-group-label", R.groupLabel, r.measure));
      return { rect: i, outlines: l, labels: h, rings: a };
    }), this.mark = new ft(e, this.root, Ft, (i, a) => ({ element: tn(i, a), dots: [] })), this.badge = new Un(e, this.root, r);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, lt.padX * 2 + this.titleWidth + 2 * lt.markGap), height: lt.height }));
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
    const n = e.visible * Gt(e);
    if (Q(this.root, n), n <= 0) return;
    const s = Je(e.mark, "removed");
    for (const i of this.parts) {
      et(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, H(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), Q(u.el, l));
      }), et(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: i.rect.x + lt.padX, y: i.rect.y + lt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * lt.padX), line: R.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: $t(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, pi + c) }));
    }
    const o = this.rect, r = o.y + lt.top + R.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + lt.padX + this.titleWidth + lt.markGap, y: r, scale: lt.markScale }, 0), this.badge.draw(e.badge, { x: o.x + o.width - lt.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class kg {
  constructor(e, n, s, o, r, i) {
    this.stub = s, this.line = new tr(e, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new it(e, this.line.extra, "rv-stub-name", jn, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: jn.line });
  }
}
class $g {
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
    this.tone = e, this.label = n, H(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? Fe.errorRoom : 0, o = Fe.height, r = nr(n, e, this.env.measure);
    this.width = r;
    const i = r / 2, a = Fe.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-o / 2}H${i - l}L${i} 0L${i - l} ${o / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : o / 2;
      c = $t(-i, -(n === null ? a : o / 2), r, n === null ? 2 * a : o, l);
    }
    if (H(this.shape, "d", c), H(this.halo, "d", c), H(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      H(this.cross, "d", `M${x(l - 2.6)} -2.6L${x(l + 2.6)} 2.6M${x(l + 2.6)} -2.6L${x(l - 2.6)} 2.6`), Q(this.cross, 1);
    } else Q(this.cross, 0);
  }
}
class Mg {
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
class _g {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = di(n.aspect), this.layout = ac(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-flow" });
    const o = T(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${r})`);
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
    const o = this.env.document, r = new Mg(o, this.content, e);
    this.levels.set(e, r);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), h = this.layout.parts.get(c) ?? (l ? [l] : []);
      h.length > 0 && this.groups.set(c, new xg(o, r.groups, c, h, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), h = this.model.get(c);
      if (!l || !h || !i) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new tr(o, r.edges, c, Im(l, i.x, i.y), u, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, y] of f) p.set(m, new kg(o, r.stubs, y, u, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), h = this.layout.nodes.get(c);
      if (!l || !h) continue;
      const u = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new wg(o, u ? r.frames : r.nodes, c, l, h, this.env, u, n)), u && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return di(e) === this.aspect;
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
    const o = St(n.lasting);
    if (s.type === "node") {
      if (e === o) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Le(a, gi.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (o !== null && Cn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(o)?.stub.bounds;
    const r = this.edges.get(e);
    if (!r) return;
    const i = r.labelRect(n.objects.get(e)?.status);
    return Le(dt([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), gi.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = St(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: dt(o), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const o = this.state(n.step), r = St(o.lasting);
    if (s.type === "edge") {
      if (r !== null && Cn(this.model, e, o.lasting)) {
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
    const s = this.state(e), o = St(s.lasting), r = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c);
      if (c === o && l.frame) {
        r.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      r.push(Le(l.rect, Lt.node));
      const u = l.badgeRect(h?.badge ?? null);
      u && r.push(Le(u, 2)), r.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && r.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const h = s.objects.get(c)?.status;
      if (o !== null && Cn(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && r.push(Le(f, Lt.label)), r.push(Le(d.stub.nameRect, Lt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const u = l.labelRect(h);
      u && r.push(Le(u, Lt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = nr(c.label, c.tone, this.env.measure), h = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (h)
        for (const u of h.hops) {
          const d = Math.max(8, l / 2);
          for (let f = u.lo; f <= u.hi + 0.01; f += d) {
            const p = u.line.at(u.line.length > 0 ? f / u.line.length : 0).point;
            r.push({ x: p.x - l / 2, y: p.y - Fe.height / 2, width: l, height: Fe.height });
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
    const c = Fe.height;
    for (const h of s) {
      const u = h.edge === null ? void 0 : this.edges.get(h.edge);
      if (!u)
        return this.tracks.set(r, null), null;
      const d = h.forward ? u.geometry.samples : [...u.geometry.samples].reverse(), f = new er(d), p = f.length, m = (_, v) => {
        const w = f.at(_ / Math.max(1, p)).point, $ = f.at(v / Math.max(1, p)).point, z = Math.hypot($.x - w.x, $.y - w.y) || 1;
        return { x: ($.x - w.x) / z, y: ($.y - w.y) / z };
      }, y = (_) => Math.abs(_.x) * (o / 2) + Math.abs(_.y) * (c / 2) + Fe.clear;
      let b = y(m(0, Math.min(p, mi.probe))), k = p - y(m(p, Math.max(0, p - mi.probe)));
      k < b && (b = p / 2, k = p / 2), i.push({ line: f, lo: b, hi: k, start: a }), a += k - b;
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
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(Ss);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, H(this.pattern, "patternTransform", `scale(${x(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
      o !== null && H(r.root, "visibility", (e.open.get(o) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const o of e.packets) {
      const r = this.levels.get(o.level);
      if (!r) continue;
      let i = r.packetViews.get(o.key);
      i || (i = new $g(this.env.document, r.packets, this.env), r.packetViews.set(o.key, i)), i.setup(o.tone, o.label);
      const a = this.trackFor(e.step, o.key, o.hops, i.width), c = a ? this.placePacket(a, o) : null;
      c && (H(i.root, "transform", Qe(c.point.x, c.point.y)), Q(i.root, c.opacity), s.add(i));
    }
    for (const o of this.levels.values()) for (const r of o.packetViews.values()) s.has(r) || Q(r.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class Sg {
  constructor(e) {
    this.scene = e, this.model = new Qo(e), this.machine = new xn(this.model.index, e.steps, Va(this.model));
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
    return e < 0 ? ei(this.model, this.machine, -1, 0, o, !1) : km(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return ei(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new _g(this, e);
  }
}
const Oe = {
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
function hc(t) {
  return Math.max(Oe.titleMin, Math.min(Oe.titleMax, t * Oe.titleShare - Oe.titleX));
}
function Eg(t, e, n) {
  return Ge(t, R.title, hc(e), n).length * R.title.line;
}
function Hn(t, e, n) {
  let s = 0;
  for (const o of t) s = Math.max(s, Eg(o, e, n));
  return s > 0 ? Math.max(0, Oe.titleY + s + Oe.titleGap - le.pad / 2) : 0;
}
const Sn = /* @__PURE__ */ new Map(), zg = 64;
function Og(t) {
  const e = JSON.stringify(t), n = Sn.get(e);
  if (n) return n;
  const s = Tg(t);
  if (Sn.size >= zg) {
    const o = Sn.keys().next().value;
    o !== void 0 && Sn.delete(o);
  }
  return Sn.set(e, s), s;
}
function bi(t, e, n) {
  const s = le.minText / oc;
  return {
    width: (t * s + 2 * le.pad) / le.width * Ue.width,
    height: (e * s + 2 * le.pad + n) / le.height * Ue.height
  };
}
function Tg(t) {
  const e = new Qo(t), n = ac(e, yn, wo), s = Hn(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), le.width, yn), o = (d) => Math.max(d.width / Ue.width, d.height / Ue.height);
  let r = bi(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = bi(f.bounds.width, f.bounds.height, s);
    o(p) > o(r) && (r = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${$e(c)})` : "", u = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: r.width,
    height: r.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Dn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Pg(t) {
  return Dn({ ...t, id: t.id ?? Fp(t.from, t.to), style: t.style ?? "sync" });
}
function Ag(t) {
  return Dn({ ...t });
}
function Rg(t) {
  const { inside: e, ...n } = t, s = Dn({ ...n });
  return e && (s.inside = uc(e)), s;
}
function uc(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(Rg),
    edges: (t.edges ?? []).map(Pg),
    groups: (t.groups ?? []).map(Ag)
  };
}
function Ig(t) {
  const { send: e, ...n } = t, s = Dn({ ...n });
  return e && (s.send = e.map((o) => Dn({ ...o, tone: o.tone ?? "request" }))), s;
}
function Cg(t) {
  const e = uc(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(Ig)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const dc = [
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
], jg = ["sync", "async", "data"], fc = ["right", "down"], Lg = ["request", "response", "event", "data", "error"], pc = qe({
  id: mt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: st,
  to: st,
  label: Bt.optional(),
  style: gt(jg).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Gn().optional(),
  ...nn
}), mc = qe({
  id: mt,
  label: Bt,
  hidden: Gn().optional(),
  ...nn
}), gc = qe({
  id: mt,
  kind: gt(dc),
  label: Bt,
  sublabel: Ho.optional(),
  group: mt.optional().describe("Id of a group on the same level"),
  hidden: Gn().optional(),
  get inside() {
    return Ng.optional();
  },
  ...nn
}), Ng = qe({
  direction: gt(fc).optional(),
  get nodes() {
    return ke(gc).min(1).max(B.nodesPerLevel.hard);
  },
  edges: ke(pc).max(B.edgesPerLevel.hard).optional(),
  groups: ke(mc).max(B.groupsPerLevel.hard).optional()
}), Zg = qe({
  path: ke(st).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: tt().min(1).max(B.packetLabel.hard).optional(),
  tone: gt(Lg).optional(),
  with: bn("previous").optional().describe("Start together with the packet before it")
}), Dg = {
  direction: gt(fc).optional(),
  nodes: ke(gc).min(1).max(B.nodesPerLevel.hard),
  edges: ke(pc).max(B.edgesPerLevel.hard).optional(),
  groups: ke(mc).max(B.groupsPerLevel.hard).optional()
}, Fg = {
  send: ke(Zg).max(B.packetsPerStep.hard).optional(),
  open: tt().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Gg = Vo("flow", Dg, Fg), Wg = 3, Ug = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Wg * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${R.packet.size}px; font-weight: ${R.packet.weight}; }
`, Hg = Jo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Gg,
  css: Ug,
  normalise: Cg,
  check: (t, e, n) => {
    xm(t, e, n);
  },
  size: (t) => Og(t),
  engine: (t) => new Sg(t)
}), ye = {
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
}, Bg = {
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
}, Vg = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function Jg(t) {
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
const xo = {
  normal: { minWidth: ye.minWidth, maxText: ye.maxText },
  compact: { minWidth: 80, maxText: 96 }
};
function qg(t, e, n, s = xo.normal) {
  const o = Jg(t);
  let r = 0, i = 1;
  for (const b of e) {
    let k = Ge(b, R.label, s.maxText, n);
    for (let _ = 1; k.length > ye.maxLines && _ <= ye.widen; _++) k = Ge(b, R.label, s.maxText * (1 + _ / ye.widen), n);
    i = Math.max(i, k.length), r = Math.max(r, Tt(k, R.label, n));
  }
  r = Math.ceil(r);
  const a = i * R.label.line, c = o !== "person", l = c ? ye.glyph + ye.glyphGap : 0;
  let h = ye.padX, u = ye.padX, d = ye.padY, f = ye.padY;
  o === "cylinder" ? (d = ye.capRy * 2 + 7, f = 9) : o === "pipe" ? (h = ye.pipeRx * 2 + 6, u = ye.pipeRx + 12) : o === "cloud" ? (h = 22, u = 22, d = 15, f = 15) : o === "page" ? u = ye.padX + 4 : o === "person" && (d = 8 + ye.figure + 6, f = 6, h = 8, u = 8);
  let p = h + l + r + u, m = d + a + f;
  o === "person" ? p = Math.max(p, ye.personWidth) : p = Math.max(p, s.minWidth), o !== "person" && (m = Math.max(m, ye.minHeight + (o === "cylinder" ? 8 : 0))), p = Math.ceil(p / 2) * 2, m = Math.ceil(m / 2) * 2;
  const y = o === "person" ? (p - r) / 2 : h + (p - h - u - l - r) / 2;
  return {
    shape: o,
    kind: t,
    width: p,
    height: m,
    glyph: c,
    textX: o === "person" ? p / 2 : y + l,
    textTop: d,
    textBottom: m - f,
    textWidth: r,
    centred: o === "person"
  };
}
function Kg(t) {
  const e = t.width, n = t.height, s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const o = ye.capRy;
      return {
        body: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 1 ${x(e)} ${x(o)}V${x(n - o)}A${x(e / 2)} ${x(o)} 0 0 1 0 ${x(n - o)}Z`,
        detail: `M0 ${x(o)}A${x(e / 2)} ${x(o)} 0 0 0 ${x(e)} ${x(o)}`,
        status: { x: 2, y: o + 1 },
        mark: { x: 2, y: n - o - 1 },
        badge: { x: e, y: o },
        badgeAlign: "end",
        ring: s
      };
    }
    case "pipe": {
      const o = ye.pipeRx;
      return {
        body: `M${x(o)} 0H${x(e - o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(e - o)} ${x(n)}H${x(o)}A${x(o)} ${x(n / 2)} 0 0 1 ${x(o)} 0Z`,
        detail: `M${x(e - o)} 0A${x(o)} ${x(n / 2)} 0 0 0 ${x(e - o)} ${x(n)}`,
        status: { x: o * 0.7, y: 3 },
        mark: { x: o * 0.7, y: n - 3 },
        badge: { x: e - o * 0.4, y: 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "person": {
      const o = Bg, r = e / 2, i = `M${x(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${x(r + o.headR)} ${o.headCy}Z`, a = x(r - o.shoulderHalf), c = x(r + o.shoulderHalf), l = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${x(r - o.curveCtrlX)} ${o.shoulderTop} ${x(r)} ${o.shoulderTop}C${x(r + o.curveCtrlX)} ${o.shoulderTop} ${c} ${o.curveCtrlY} ${c} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Vg, r = (n - o.base) * o.lobe, i = e - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), c = i / a;
      let l = `M${x(o.side)} ${x(n)}H${x(e - o.side)}A${x(r)} ${x(r)} 0 0 0 ${x(e - o.side)} ${x(o.base)}`;
      for (let h = 0; h < a; h++) {
        const u = e - o.side - (h + 1) * c;
        l += `A${x(c * o.bumpRadius)} ${x(c * o.bumpRadius)} 0 0 0 ${x(u)} ${x(o.base)}`;
      }
      return l += `A${x(r)} ${x(r)} 0 0 0 ${x(o.side)} ${x(n)}Z`, {
        body: l,
        detail: null,
        status: { x: o.side + 8, y: o.base - 3 },
        mark: { x: o.side + 8, y: n },
        badge: { x: e - o.side + 4, y: o.base - 2 },
        badgeAlign: "end",
        ring: s
      };
    }
    case "page": {
      const o = ye.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${x(e - o)}L${x(e)} ${x(o)}V${x(n - 4)}A4 4 0 0 1 ${x(e - 4)} ${x(n)}H4A4 4 0 0 1 0 ${x(n - 4)}Z`,
        detail: `M${x(e - o)} 0V${x(o)}H${x(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - o, y: 0 },
        badgeAlign: "end",
        ring: s
      };
    }
    default:
      return { body: $t(0, 0, e, n, ye.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const yi = { gap: 32, compactGap: 20 }, Re = {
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
}, Yg = [80, 110, 150, 200, 260], is = 10, Xg = Math.min(R.label.size, R.edgeLabel.size), vi = le.minText / Xg, wi = 1.25, ko = 16 / 9, Qg = 0.95;
function xi(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / ko) / Math.log(wi));
  return ko * wi ** Math.max(-8, Math.min(8, e));
}
function bc(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const o of t.scene.steps) {
    const r = o.set?.[e]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function eb(t, e) {
  return t.get(e)?.change !== null || t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function tb(t, e) {
  return t.scene.steps.some((n) => {
    const s = n.set?.[e]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function nb(t, e, n, s) {
  let o = 0, r = 1;
  for (const c of bc(t, e)) {
    const l = Ge(c, R.edgeLabel, n, s);
    r = Math.max(r, l.length), o = Math.max(o, Tt(l, R.edgeLabel, s));
  }
  const i = eb(t, e) ? Re.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * R.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: tb(t, e) ? Re.statusRoom : 0 };
}
function as(t, e) {
  return [t, { x: t.x + (e.x - t.x) / 3, y: t.y + (e.y - t.y) / 3 }, { x: t.x + 2 * (e.x - t.x) / 3, y: t.y + 2 * (e.y - t.y) / 3 }, e];
}
function ki(t, e, n) {
  return [t, { x: t.x + (e.x - t.x) * 0.5523, y: t.y + (e.y - t.y) * 0.5523 }, { x: n.x + (e.x - n.x) * 0.5523, y: n.y + (e.y - n.y) * 0.5523 }, n];
}
function $i(t) {
  return Re.loopWidth + Re.loopLabelGap + t.statusRoom + t.width + Re.pad;
}
function sb(t, e) {
  return t ? Math.max(Re.loopHeight, e.height) : e.statusRoom + e.height + Re.labelGap;
}
function ob(t, e, n, s, o) {
  const r = t.scene, i = s ? xo.compact : xo.normal, a = s ? yi.compactGap : yi.gap, c = r.participants.map((E) => qg(E.kind, bc(t, E.id), e, i)), l = new Map(r.messages.map((E) => [E.id, nb(t, E.id, n, e)])), h = new Map(r.participants.map((E, O) => [E.id, O])), u = c.length, d = Array.from({ length: u }, () => new Array(u).fill(0)), f = (E, O, N) => {
    const te = d[E];
    te && N > (te[O] ?? 0) && (te[O] = N);
  };
  for (let E = 0; E + 1 < u; E++) f(E, E + 1, ((c[E]?.width ?? 0) + (c[E + 1]?.width ?? 0)) / 2 + a);
  const p = new Array(u).fill(0);
  for (const E of r.messages) {
    const O = h.get(E.from), N = h.get(E.to), te = l.get(E.id);
    if (!(O === void 0 || N === void 0 || !te)) {
      if (O === N) {
        const U = $i(te);
        O + 1 < u && f(O, O + 1, U), p[O] = Math.max(p[O] ?? 0, U);
        continue;
      }
      f(Math.min(O, N), Math.max(O, N), te.width + 2 * Re.pad);
    }
  }
  const m = [];
  for (let E = 0; E < u; E++) {
    let O = (c[E]?.width ?? 0) / 2;
    for (let N = 0; N < E; N++) O = Math.max(O, (m[N] ?? 0) + (d[N]?.[E] ?? 0));
    m.push(O);
  }
  const y = Math.max(0, ...c.map((E) => E.height)), b = /* @__PURE__ */ new Map();
  r.participants.forEach((E, O) => {
    const N = c[O];
    if (!N || b.has(E.id)) return;
    const te = m[O] ?? 0, U = { x: te - N.width / 2, y: y - N.height, width: N.width, height: N.height };
    b.set(E.id, { box: N, rect: U, x: te, lifeline: { top: y, bottom: y } });
  });
  let k = y + Re.firstGap;
  const _ = /* @__PURE__ */ new Map();
  let v = y;
  for (const E of r.messages) {
    const O = l.get(E.id), N = h.get(E.from), te = h.get(E.to);
    if (!O || N === void 0 || te === void 0 || _.has(E.id)) continue;
    const U = m[N] ?? 0, K = m[te] ?? 0, he = sb(N === te, O);
    if (N === te) {
      const oe = k + (he - Re.loopHeight) / 2, re = oe + Re.loopHeight, se = U + Re.loopWidth, X = Re.corner, ue = [
        as({ x: U, y: oe }, { x: se - X, y: oe }),
        ki({ x: se - X, y: oe }, { x: se, y: oe }, { x: se, y: oe + X }),
        as({ x: se, y: oe + X }, { x: se, y: re - X }),
        ki({ x: se, y: re - X }, { x: se, y: re }, { x: se - X, y: re }),
        as({ x: se - X, y: re }, { x: U, y: re })
      ], F = { x: se + Re.loopLabelGap, y: oe + Re.loopHeight / 2 - O.height / 2, width: O.width, height: O.height };
      _.set(E.id, {
        id: E.id,
        self: !0,
        from: U,
        to: U,
        y: oe,
        route: {
          segments: ue,
          mid: { x: se, y: (oe + re) / 2 },
          axis: "vertical",
          label: F,
          labelAside: { ...F, x: F.x + O.statusRoom },
          end: { x: U, y: re },
          endDirection: { x: -1, y: 0 },
          start: { x: U, y: oe }
        },
        label: O,
        band: { x: U, y: Math.min(oe, F.y), width: $i(O), height: Math.max(re, F.y + F.height) - Math.min(oe, F.y) }
      }), v = Math.max(re, F.y + F.height);
    } else {
      const oe = k + he, re = { x: (U + K) / 2, y: oe }, se = { x: re.x - O.width / 2, y: oe - Re.labelGap - O.height, width: O.width, height: O.height };
      _.set(E.id, {
        id: E.id,
        self: !1,
        from: U,
        to: K,
        y: oe,
        route: {
          segments: [as({ x: U, y: oe }, { x: K, y: oe })],
          mid: re,
          axis: "horizontal",
          label: se,
          labelAside: { ...se, y: se.y - O.statusRoom },
          end: { x: K, y: oe },
          endDirection: { x: Math.sign(K - U), y: 0 },
          start: { x: U, y: oe }
        },
        label: O,
        band: { x: Math.min(U, K), y: k, width: Math.abs(K - U), height: he }
      }), v = oe;
    }
    k += he + Re.rowGap;
  }
  const w = _.size > 0 ? v + Re.lastGap : y + Re.emptyLifeline;
  for (const E of b.values()) E.lifeline = { top: E.rect.y + E.rect.height, bottom: w };
  let $ = 1 / 0, z = -1 / 0;
  for (const E of b.values())
    $ = Math.min($, E.rect.x), z = Math.max(z, E.rect.x + E.rect.width);
  p.forEach((E, O) => {
    E > 0 && (z = Math.max(z, (m[O] ?? 0) + E));
  }), Number.isFinite($) || ($ = 0, z = 0);
  const S = { x: $ - is, y: -is, width: z - $ + 2 * is, height: w + is };
  return { wrap: n, width: S.width, height: S.height, layout: { aspect: o, wrap: n, compact: s, heads: b, messages: _, top: S } };
}
function rb(t, e, n) {
  const s = n >= le.width / le.height, o = s ? le.width : le.height * n, r = s ? le.width / n : le.height;
  return Math.min(le.maxScale, (o - 2 * le.pad) / Math.max(1, t), (r - 2 * le.pad) / Math.max(1, e));
}
function yc(t, e, n) {
  const s = [!0, !1].flatMap((a) => Yg.map((c) => ob(t, e, c, a, n))), o = s.map((a) => rb(a.width, a.height, n)), r = Math.max(...o);
  let i = s[0];
  return s.forEach((a, c) => {
    (o[c] ?? 0) >= r * Qg && (i = a);
  }), i.layout;
}
const ib = [
  { name: "participant", line: !1, hideable: !0, patch: { status: Ht, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Uo, badge: !1, label: !0, sublabel: !1 } }
];
class sr {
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
  index = new Xo(ib);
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
const En = /* @__PURE__ */ new Map(), ab = 64;
function cb(t, e, n) {
  return {
    width: (t * vi + 2 * le.pad) / le.width * Ue.width,
    height: (e * vi + 2 * le.pad + n) / le.height * Ue.height
  };
}
function lb(t) {
  const e = [...t].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${$e(e)})` : "";
}
function hb(t) {
  const e = new sr(t), n = yc(e, yn, ko), s = Hn(t.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), le.width, yn), o = cb(n.top.width, n.top.height, s), r = lb(t.messages.map((a) => a.label)), i = t.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(t.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function ub(t) {
  const e = JSON.stringify(t), n = En.get(e);
  if (n) return n;
  const s = hb(t);
  if (En.size >= ab) {
    const o = En.keys().next().value;
    o !== void 0 && En.delete(o);
  }
  return En.set(e, s), s;
}
const db = dc, fb = ["sync", "async", "reply"], $o = ["start", "end"], Es = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, pb = qe({
  id: mt,
  kind: gt(db),
  label: Bt,
  hidden: Gn().optional(),
  ...nn
}), mb = qe({
  id: mt,
  from: st.describe("Id of the participant that sends the message"),
  to: st.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Bt,
  style: gt(fb).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...nn
}), gb = {
  participants: ke(pb).min(1).max(Es.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: ke(mb).max(Es.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, bb = {
  at: tt().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, yb = Vo("sequence", gb, bb);
function Mi(t, e) {
  return { at: e, reached: t.reach(e) };
}
function vb(t, e, n) {
  return t.messages.filter((s) => {
    const o = t.rowOf(s);
    return o >= e.reached && o < n.reached;
  });
}
function vc(t) {
  return {
    initial: () => Mi(t, "start"),
    lasting: (e, n) => n.at === void 0 ? e : Mi(t, n.at),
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
      const { prev: s, cur: o } = e;
      return vb(t, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
        id: `message:${r}`,
        kind: "message",
        targets: [r],
        stepOrder: n.at === r ? 0 : 1 / 0,
        sceneOrder: t.index.order(r),
        timing: { at: "message", duration: ve.message }
      }));
    }
  };
}
const _i = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function wb(t, e) {
  if (typeof t != "object" || t === null || Array.isArray(t)) return t;
  const n = t.messages;
  if (!Array.isArray(n)) return t;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, e.error(["messages", i, "hidden"], _i.message, _i.hint);
    const { hidden: a, ...c } = r;
    return c;
  });
  return s ? { ...t, messages: o } : t;
}
function xb(t, e, n) {
  for (const o of t.index.duplicates)
    n.error([...o.path, "id"], `The id ${Z(o.id)} is already used at ${Fn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Ct(n, ["participants"], e.participants.length, Es.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Ct(n, ["messages"], e.messages.length, Es.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences.");
  const s = e.participants.map((o) => o.id);
  e.participants.forEach((o, r) => Yt(n, ["participants", r], o)), e.messages.forEach((o, r) => {
    const i = ["messages", r];
    Yt(n, i, o), $o.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${Z(o.id)}: "at": ${Z(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${Z(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const c = o[a], l = t.get(c);
      l ? l.type !== "participant" && n.error([...i, a], `${Z(c)} is ${en(l.type)}, not a participant.`, `"from" and "to" name participants: ${$e(s)}.`) : n.error([...i, a], `No participant with id ${Z(c)}.`, at(c, s) ?? `Participants: ${$e(s)}.`);
    }
  });
}
class kb {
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
    if ($o.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${$e(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = at(n, [...$o, ...o]);
      s.error(e, `No message with id ${Z(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((c) => this.model.get(c)?.ends?.includes(n));
      s.error(e, `${Z(n)} is ${en(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${Z(n)}: ${$e(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function $b(t, e) {
  const n = e.sink, s = new sr(t);
  xb(s, t, n), je(n, ["title"], t.title, B.sceneTitle, "The title"), je(n, ["summary"], t.summary, B.summary, "The summary"), qo(n, t.steps.length, e.inDeck);
  const o = new xn(s.index, t.steps, vc(s)), r = new kb(s, o.refs(n));
  return t.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function Mb(t, e, n) {
  if (n !== "full") return !1;
  const s = t.state(e);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function _b(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.objectFrames(n, i, o, r, (l, h) => h ? Xe(o.byId.get(`message:${l}`), i) : 1), c = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const l of t.messages) {
      const h = o.byId.get(`message:${l}`), u = a.get(l);
      !h || !u || u.entering !== "appear" || (c.set(l, Xt(Xe(h, i))), a.set(l, { ...u, visible: 1 }));
    }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: Mb(e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: c,
    busyPhase: Yo(i, r)
  };
}
function Si(t, e, n, s, o) {
  const r = t.settled(e, n, s, o);
  return { common: r.common, step: e, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Sb = 9, hn = { head: 6, label: 3, glyph: Sb }, Ei = { head: 10, message: 6 }, cs = 3, wt = { side: 22, above: 34, below: 26 };
function Eb(t, e) {
  const n = t.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${x(s)} ${x(o)}) scale(${x(r)} ${x(i)}) translate(${x(-s)} ${x(-o)})` };
}
function zb(t, e) {
  const n = { x: t.x - e.x * (ge.length + ge.back), y: t.y - e.y * (ge.length + ge.back) }, s = { x: t.x - e.x * (ge.length + 1), y: t.y - e.y * (ge.length + 1) }, o = { x: -e.y, y: e.x }, r = { x: n.x + o.x * ge.half, y: n.y + o.y * ge.half }, i = { x: n.x - o.x * ge.half, y: n.y - o.y * ge.half };
  return `M${x(r.x)} ${x(r.y)}L${x(t.x)} ${x(t.y)}L${x(i.x)} ${x(i.y)}M${x(s.x)} ${x(s.y)}L${x(t.x)} ${x(t.y)}`;
}
class Ob {
  constructor(e, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: c, rect: l } = r;
    this.paths = Kg(c), this.lifeline = T(e, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = T(e, "g", { class: `rv-node rv-participant rv-kind-${c.kind}`, "data-id": o, transform: Qe(l.x, l.y) }, n), this.rings = new Wn(e, T(e, "g", {}, this.root)), this.fill = T(e, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && T(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: T(e, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    c.glyph && (this.kind = Qa(e, c.kind), this.root.appendChild(this.kind));
    const h = T(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, h, "rv-label", R.label, i.measure)), this.mark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] })), this.status = new ft(e, this.root, Ht, (u, d) => d === "idle" ? null : Ns(u, d)), this.badge = new Un(e, this.root, i);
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
    return n === void 0 && (n = Ge(e, R.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(e, n)), n;
  }
  draw(e, n) {
    const s = e.visible * Gt(e);
    if (Q(this.root, s), Q(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = Je(e.status, "off"), i = Je(e.status, "error"), a = Je(e.mark, "removed");
    Q(this.fill, 1 - r), Q(this.hatch, i), et(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, H(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), Q(m.el, f));
    });
    const c = Math.max(1, this.lines(e.label.to)) * R.label.line, l = o.textTop + (o.textBottom - o.textTop - c) / 2, h = o.centred ? "middle" : "start";
    et(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: l, anchor: h, width: o.textWidth, line: R.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && H(this.kind, "transform", Qe(o.textX - ye.glyph - ye.glyphGap, l + R.label.line / 2 - ye.glyph / 2));
    const u = this.paths;
    this.status.draw(e.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(e.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(e.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(e.pulses, (d) => Eb(u, d));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Ot(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((e) => ({ x: this.rect.x + e.x - hn.glyph, y: this.rect.y + e.y - hn.glyph, width: 2 * hn.glyph, height: 2 * hn.glyph }));
  }
  lifelinePoints() {
    const { x: e, lifeline: n } = this.placed;
    return [
      { x: e, y: n.top },
      { x: e, y: n.bottom }
    ];
  }
}
class Tb {
  constructor(e, n, s, o, r, i) {
    if (this.placed = s, this.line = new tr(e, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const c = zb(s.route.end, s.route.endDirection);
      for (const l of this.line.root.querySelectorAll(".rv-arrow")) H(l, "d", c);
    }
    this.cover = T(e, "rect", { class: "rv-msg-cover", rx: 3 }, n.covers);
    const a = T(e, "clipPath", { id: i }, n.defs);
    this.clip = T(e, "rect", {}, a), this.clipRef = `url(#${i})`;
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
        const o = s.band;
        H(this.clip, "x", o.x - wt.side), H(this.clip, "width", o.width + 2 * wt.side), H(this.clip, "y", o.y - wt.side), H(this.clip, "height", Math.max(0, wt.side + e * (o.height + wt.side)));
      } else {
        const o = s.to >= s.from, r = s.from + e * (s.to - s.from), i = o ? s.from - wt.side : r, a = o ? r : s.from + wt.side;
        H(this.clip, "x", i), H(this.clip, "width", Math.max(0, a - i)), H(this.clip, "y", s.band.y - wt.above), H(this.clip, "height", s.band.height + wt.above + wt.below);
      }
    }
    n !== this.clipped && (this.clipped = n, H(this.line.root, "clip-path", n ? this.clipRef : null), H(this.cover, "clip-path", n ? this.clipRef : null));
  }
  draw(e, n) {
    this.setClip(n), this.line.draw(e, 0);
    const s = this.line.labelRect(1 - Je(e.status, "idle"));
    Q(this.cover, s ? e.visible : 0), s && e.visible > 0 && (H(this.cover, "x", s.x - cs), H(this.cover, "y", s.y - cs), H(this.cover, "width", s.width + 2 * cs), H(this.cover, "height", s.height + 2 * cs));
  }
}
class Pb {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = xi(n.aspect), this.layout = yc(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-sequence" });
    const o = T(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world);
    const i = T(s, "g", { class: "rv-lifelines" }, this.content), a = T(s, "g", { class: "rv-msg-covers" }, this.content), c = T(s, "g", { class: "rv-messages" }, this.content), l = T(s, "g", { class: "rv-participants" }, this.content);
    for (const h of this.model.participants) {
      const u = this.layout.heads.get(h);
      u && this.heads.set(h, new Ob(s, l, i, h, u, n, `url(#${r})`));
    }
    this.model.messages.forEach((h, u) => {
      const d = this.layout.messages.get(h), f = this.model.get(h);
      !d || !f || this.messages.set(h, new Tb(s, { covers: a, messages: c, defs: o }, d, f.style ?? "sync", n, `${n.idPrefix}-msg-${String(u)}`));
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
    return xi(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  messageRect(e, n) {
    const s = this.messages.get(e);
    if (!s) return;
    const o = s.labelRect(n.objects.get(e)?.status);
    return Le(dt([...s.line.geometry.samples.map((r) => ({ x: r.x, y: r.y, width: 0, height: 0 })), ...o ? [o] : []]), Ei.message);
  }
  rectOf(e, n) {
    const s = this.model.get(e);
    if (s) {
      if (s.type === "participant") {
        const o = this.heads.get(e);
        return o ? Le(o.rect, Ei.head) : void 0;
      }
      return this.messageRect(e, n);
    }
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const s = this.state(n.step), o = new Set(e.ids), r = [];
    for (const i of e.ids) {
      const a = this.rectOf(i, s);
      a && r.push(a);
    }
    for (const i of this.messages.keys()) {
      const a = this.model.get(i)?.ends;
      if (o.has(i) || !a || !o.has(a[0]) || !o.has(a[1]) || !s.drawn.has(i)) continue;
      const c = this.messageRect(i, s);
      c && r.push(c);
    }
    return r.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: dt(r), scale: 1 };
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
      o.push(Le(c.rect, hn.head));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Le(l, 2)), o.push(...c.cornerRects()), r.push(c.lifelinePoints());
    }
    for (const [a, c] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const l = c.labelRect(s.objects.get(a)?.status);
      l && o.push(Le(l, hn.label)), r.push(c.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, H(this.pattern, "patternTransform", `scale(${x(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class Ab {
  constructor(e) {
    this.scene = e, this.model = new sr(e), this.machine = new xn(this.model.index, e.steps, vc(this.model));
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
    return e < 0 ? Si(this.machine, -1, 0, o, !1) : _b(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Si(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new Pb(this, e);
  }
}
function qs(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function Rb(t) {
  const e = {
    version: 1,
    template: "sequence",
    title: t.title,
    participants: t.participants.map((n) => qs({ ...n })),
    messages: t.messages.map((n) => qs({ ...n, style: n.style ?? "sync" })),
    steps: t.steps.map((n) => qs({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Ib = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-msg-cover { fill: var(--rv-bg); stroke: none; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, zi = Jo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: yb,
  css: Ib,
  normalise: Rb,
  check: (t, e, n) => {
    $b(e, n);
  },
  size: (t) => ub(t),
  engine: (t) => new Ab(t)
}), Cb = {
  ...zi,
  validate(t, e) {
    const n = e.sink.errors.length, s = wb(t, e.sink), o = zi.validate(s, e);
    return e.sink.errors.length > n ? void 0 : o;
  }
}, Ne = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, Ye = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, fe = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ae = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, Mo = { turn: 20, radius: 8 }, Oi = { keep: 0.8, tie: 1.02 }, jb = Math.min(R.label.size, R.groupLabel.size, R.packet.size), _o = le.minText / jb, So = 16 / 9, Ti = 1.25;
function Pi(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / So) / Math.log(Ti));
  return So * Ti ** Math.max(-8, Math.min(8, e));
}
function Lb(t, e, n, s = 0) {
  const o = le.height - 2 * le.pad - s, r = le.height * n - 2 * le.pad;
  return Math.min(le.maxScale, r / Math.max(1, t), o / Math.max(1, e));
}
function Nb(t, e) {
  const n = t.variants(e, "sublabel");
  return n.length > 0 && n.every(Ya) ? R.sublabelMono : R.sublabel;
}
function wc(t, e, n) {
  return t * R.label.line + (e > 0 ? Ne.subGap + e * n.line : 0);
}
function Zb(t, e, n) {
  const s = Nb(t, e);
  let o = 0, r = 1, i = 0;
  for (const l of t.variants(e, "label")) {
    const h = Ge(l, R.label, Ne.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Tt(h, R.label, n));
  }
  for (const l of t.variants(e, "sublabel")) {
    const h = Ge(l, s, Ne.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Tt(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ne.minWidth, 2 * Ne.padX + o) / 2) * 2, c = Math.ceil(Math.max(Ne.minHeight, 2 * Ne.padY + wc(r, i, s)) / 2) * 2;
  return { id: e, width: a, height: c, textWidth: o, subStyle: s };
}
function Db(t, e) {
  if (t === void 0) return { width: fe.dotWidth, height: fe.dotHeight, lines: [] };
  const n = Ge(t, R.packet, fe.maxText, e);
  return { width: Math.ceil(Tt(n, R.packet, e)) + 2 * fe.padX, height: n.length * R.packet.line + 2 * fe.padY, lines: n };
}
function Fb(t, e) {
  const n = /* @__PURE__ */ new Map();
  let s = Ne.minHeight;
  for (const l of t.stages) {
    const h = Zb(t, l, e);
    n.set(l, h), s = Math.max(s, h.height);
  }
  for (const l of n.values()) l.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const l of t.lanes) {
    let h = 0, u = 1;
    for (const d of t.variants(l, "label")) {
      const f = Ge(d, R.groupLabel, ae.maxText, e);
      u = Math.max(u, f.length), h = Math.max(h, Tt(f, R.groupLabel, e));
    }
    o.set(l, { width: Math.ceil(h), lines: u, height: Math.max(ae.title, u * R.groupLabel.line + 2 * ae.titleTop), marked: t.marked(l) }), r.set(l, Math.max(0, ...t.variants(l, "badge").map((d) => Ot(d, e))));
  }
  const i = t.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let l = 1; l < i.length; l++) {
    const h = i[l - 1] ?? -1, u = i[l] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const c = /* @__PURE__ */ new Map();
  for (const l of t.stages) c.set(l, Math.max(0, ...t.variants(l, "badge").map((h) => Ot(h, e))));
  return { model: t, measure: e, boxes: n, stageHeight: s, token: Db(t.scene.item, e), titles: o, badges: r, stageBadges: c, hasEnd: i.includes(t.count), traversed: a };
}
function xc(t, e) {
  const n = t.boxes.get(e)?.width ?? 0, s = t.stageBadges.get(e) ?? 0;
  return Math.max(n, s > 0 ? s - un.overhang + Ne.glyph + Ne.badgeClear : 0);
}
function kc(t) {
  return Math.max(t.token.width - Ye.gap + 2 * fe.spill, Ne.minWidth);
}
function $c(t, e) {
  return t.y + t.height + fe.gap + e.height / 2;
}
function Eo(t) {
  return t.stageHeight + fe.gap + t.token.height + fe.below;
}
function zs(t) {
  return Math.max(0, ...t.badges.values());
}
function Os(t) {
  let e = 0;
  for (const n of t.titles.values()) e = Math.max(e, ae.labelPad + n.width + (n.marked ? ae.markRoom : 0));
  return e;
}
function Mc(t) {
  return t.hasLanes ? t.lanes.filter((e) => t.stagesOf(e).length === 0) : [];
}
function _c(t, e) {
  return t.stages.map((n, s) => {
    const o = Math.floor(s / e), r = s % e, i = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: i > 0 ? r : e - 1 - r, dir: i };
  });
}
function Gb(t, e) {
  const n = Math.ceil(t.count / e), s = _c(t, e), o = [], r = [], i = Mc(t);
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
      const m = r.length, y = l.filter((b) => f === null || t.laneOf(b.id) === f);
      for (const b of y) o.push({ id: b.id, row: m, column: b.column, dir: b.dir });
      r.push({ lane: f, rows: y.length > 0 || f === null ? [m] : [], gap: f === null ? Ye.rowGap : p === 0 && c > 0 ? ae.blockGap : ae.gap });
    }), a = h;
  }
  return o.sort((c, l) => t.position(c.id) - t.position(l.id)), { cells: o, parts: r };
}
function Wb(t, e, n) {
  const s = _c(t, e), o = /* @__PURE__ */ new Map(), r = s.map((l, h) => {
    const u = t.laneOf(l.id) ?? "", d = o.get(u) ?? [], f = [l.column], p = l.column + l.dir;
    n && h === s.length - 1 && p >= 0 && p < e && f.push(p);
    let m = d.findIndex((y) => f.every((b) => !y.has(b)));
    m < 0 && (d.push(/* @__PURE__ */ new Set()), m = d.length - 1);
    for (const y of f) d[m]?.add(y);
    return o.set(u, d), { ...l, lane: u, sub: m };
  }), i = [], a = /* @__PURE__ */ new Map();
  let c = 0;
  for (const l of t.lanes) {
    const h = [];
    (o.get(l) ?? []).forEach((u, d) => {
      a.set(`${l}\0${String(d)}`, c), h.push(c++);
    }), i.push({ lane: l, rows: h, gap: ae.gap });
  }
  return { cells: r.map((l) => ({ id: l.id, row: a.get(`${l.lane}\0${String(l.sub)}`) ?? 0, column: l.column, dir: l.dir })), parts: i };
}
function Ub(t, e) {
  const n = [], s = [];
  let o = 0, r = 0, i = 1;
  t.stages.forEach((a, c) => {
    const l = t.laneOf(a), h = c > 0 ? t.stages[c - 1] : void 0, u = h === void 0 || t.laneOf(h) !== l;
    if (h !== void 0) {
      const f = r + i;
      f >= 0 && f < e ? (r = f, u && o++) : (o++, i = -i);
    }
    u && s.push({ lane: l, rows: [], gap: ae.gap });
    const d = s[s.length - 1];
    d.rows.includes(o) || d.rows.push(o), n.push({ id: a, row: o, column: r, dir: i });
  });
  for (const a of Mc(t)) s.push({ lane: a, rows: [], gap: ae.gap });
  return { cells: n, parts: s };
}
function Hb(t, e, n) {
  const { model: s, token: o } = t, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? Ub(s, e) : n === "whole" ? Wb(s, e, t.hasEnd) : Gb(s, e), c = new Array(e).fill(kc(t));
  for (const F of i) c[F.column] = Math.max(c[F.column] ?? 0, xc(t, F.id));
  const l = o.width + fe.slot, h = -12;
  if (r && e >= 2) {
    const F = h + Os(t) + ae.clear - (l + Ye.gap / 2);
    F > (c[0] ?? 0) && (c[0] = Math.ceil(F));
  }
  const u = [];
  let d = l;
  for (let F = 0; F < e; F++)
    u.push(d), d += (c[F] ?? 0) + Ye.gap;
  const f = d - Ye.gap, p = i[i.length - 1], m = (F) => (u[F] ?? 0) + (c[F] ?? 0);
  let y = f;
  t.hasEnd && p && p.dir > 0 && p.column === e - 1 && (y = f + fe.slot + o.width);
  let b = y + ae.padX;
  if (r) {
    const F = e >= 2 ? (u[e - 1] ?? 0) - Ye.gap / 2 : (u[0] ?? 0) + (c[0] ?? 0) / 2;
    b = Math.max(b, F + ae.clear + ae.badgeEnd + zs(t)), b = Math.max(b, h + Os(t) + ae.clear + ae.badgeEnd + zs(t));
  }
  const k = /* @__PURE__ */ new Map(), _ = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((F, J) => {
    if (J > 0 && (v += F.gap), F.lane === null) {
      for (const M of F.rows)
        k.set(M, v + Ye.top), v += Ye.top + Eo(t);
      return;
    }
    const we = t.titles.get(F.lane)?.height ?? ae.title;
    let q = v + we;
    for (const M of F.rows)
      k.set(M, q + ae.top), q += ae.top + Eo(t);
    F.rows.length === 0 && (q += ae.top + t.stageHeight / 2);
    const ie = q + ae.bottom;
    _.set(F.lane, [..._.get(F.lane) ?? [], { rect: { x: h, y: v, width: b - h, height: ie - v }, title: we }]), v = ie;
  });
  const w = /* @__PURE__ */ new Map();
  for (const F of i) w.set(F.id, { x: u[F.column] ?? 0, y: k.get(F.row) ?? 0, width: c[F.column] ?? 0, height: t.stageHeight });
  const $ = (F) => w.get(F) ?? { x: 0, y: 0, width: 0, height: 0 }, z = (F) => {
    const J = $(F);
    return { x: J.x + J.width / 2, y: $c(J, o) };
  }, S = i[0], E = [{ x: (u[0] ?? 0) - fe.slot - o.width / 2, y: S ? z(S.id).y : 0 }];
  for (const F of s.stages) E.push(z(F));
  if (p) {
    const F = $(p.id);
    E.push({ x: p.dir > 0 ? F.x + F.width + fe.slot + o.width / 2 : F.x - fe.slot - o.width / 2, y: z(p.id).y });
  }
  const O = [], N = [], te = r ? h : u[0] ?? 0, U = r ? b : f, K = [...w.values()], he = (F, J, we) => {
    const q = { x: F - o.width / 2 - fe.halo, y: Math.min(J, we) - o.height / 2 - fe.halo, width: o.width + 2 * fe.halo, height: Math.abs(we - J) + o.height + 2 * fe.halo };
    return !K.some((ie) => q.x < ie.x + ie.width && ie.x < q.x + q.width && q.y < ie.y + ie.height && ie.y < q.y + q.height);
  }, oe = m(e - 1) + fe.swing + o.width / 2, re = (u[0] ?? 0) - fe.swing - o.width / 2, se = (F, J) => {
    const q = J.y > F.y ? [[F, { x: F.x, y: J.y }, J], [F, { x: J.x, y: F.y }, J]] : [[F, { x: J.x, y: F.y }, J], [F, { x: F.x, y: J.y }, J]];
    for (const M of q) {
      const W = M[1];
      if (he(W.x, F.y, J.y)) return M;
    }
    const ie = Math.abs(oe - (F.x + J.x) / 2) < Math.abs(re - (F.x + J.x) / 2) ? oe : re;
    return [F, { x: ie, y: F.y }, { x: ie, y: J.y }, J];
  };
  let X = 0;
  O.push([E[0], E[1]]);
  for (let F = 1; F < i.length; F++) {
    const J = i[F - 1], we = i[F];
    if (!J || !we) continue;
    const q = z(J.id), ie = z(we.id), M = $(J.id), W = $(we.id), Y = M.y + M.height / 2, V = W.y + W.height / 2;
    if (J.column !== we.column) {
      O.push(q.y === ie.y ? [q, ie] : se(q, ie));
      const j = J.dir > 0 ? M.x + M.width : M.x, D = J.dir > 0 ? W.x : W.x + W.width, ne = (j + D) / 2;
      N.push({ from: J.id, to: we.id, points: Y === V ? [{ x: j, y: Y }, { x: D, y: V }] : [{ x: j, y: Y }, { x: ne, y: Y }, { x: ne, y: V }, { x: D, y: V }] });
      continue;
    }
    X++;
    const g = J.dir, P = g > 0 ? m(J.column) + fe.swing + o.width / 2 : (u[J.column] ?? 0) - fe.swing - o.width / 2;
    O.push([q, { x: P, y: q.y }, { x: P, y: ie.y }, ie]);
    const L = g > 0 ? M.x + M.width : M.x, C = g > 0 ? W.x + W.width : W.x, G = g > 0 ? U + Mo.turn : te - Mo.turn;
    N.push({ from: J.id, to: we.id, points: [{ x: L, y: Y }, { x: G, y: Y }, { x: G, y: V }, { x: C, y: V }] });
  }
  p && O.push([z(p.id), E[E.length - 1]]);
  const ue = new Set(i.map((F) => F.row)).size;
  return { stages: w, lanes: _, connectors: N, places: E, legs: O, columns: e, rows: ue, turns: X, mode: n };
}
function Bb(t) {
  const { model: e, token: n } = t, s = e.hasLanes, o = n.width + fe.slot;
  let r = Math.max(kc(t), ...e.stages.map((z) => xc(t, z)));
  const i = -12;
  if (s) {
    const z = 2 * (i + Os(t) + ae.clear - o);
    z > r && (r = Math.ceil(z / 2) * 2);
  }
  const a = o, c = a + r / 2, l = a + r;
  let h = l + ae.padX;
  s && (h = Math.max(h, c + ae.clear + ae.badgeEnd + zs(t)), h = Math.max(h, i + Os(t) + ae.clear + ae.badgeEnd + zs(t)), t.hasEnd && (h = Math.max(h, l + fe.slot + n.width + ae.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (z, S) => (u.set(z, { x: a, y: S, width: r, height: t.stageHeight }), S + Eo(t));
  if (s) {
    const z = [];
    for (const S of e.stages) {
      const E = e.laneOf(S) ?? "", O = z[z.length - 1];
      O && O.lane === E ? O.ids.push(S) : z.push({ lane: E, ids: [S] });
    }
    for (const S of e.lanes) e.stagesOf(S).length === 0 && z.push({ lane: S, ids: [] });
    for (const S of z) {
      const E = t.titles.get(S.lane)?.height ?? ae.title;
      let O = f + E;
      for (const te of S.ids) O = p(te, O + ae.top);
      S.ids.length === 0 && (O += ae.top + t.stageHeight / 2);
      const N = O + ae.bottom;
      d.set(S.lane, [...d.get(S.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: N - f }, title: E }]), f = N + ae.gap;
    }
  } else
    for (const z of e.stages) f = p(z, f + Ye.top) + Ye.columnGap;
  const m = (z) => {
    const S = u.get(z) ?? { y: 0, height: 0 };
    return { x: c, y: $c(S, n) };
  }, y = e.stages, b = m(y[0] ?? ""), k = m(y[y.length - 1] ?? ""), _ = [{ x: a - fe.slot - n.width / 2, y: b.y }, ...y.map(m), { x: l + fe.slot + n.width / 2, y: k.y }], v = [[_[0], b]], w = [], $ = a - fe.swing - n.width / 2;
  for (let z = 1; z < y.length; z++) {
    const S = y[z - 1] ?? "", E = y[z] ?? "", O = m(S), N = m(E);
    v.push([O, { x: $, y: O.y }, { x: $, y: N.y }, N]);
    const te = u.get(S) ?? { y: 0, height: 0 }, U = u.get(E) ?? { y: 0 };
    w.push({ from: S, to: E, points: [{ x: c, y: te.y + te.height }, { x: c, y: U.y }] });
  }
  return v.push([k, _[_.length - 1]]), { stages: u, lanes: d, connectors: w, places: _, legs: v, columns: 1, rows: y.length, turns: 0, mode: "column" };
}
function Ai(t, e) {
  return { x: t.x - e.width / 2 - fe.halo, y: t.y - e.height / 2 - fe.halo, width: e.width + 2 * fe.halo, height: e.height + 2 * fe.halo };
}
function Vb(t, e, n) {
  const { token: s } = t, o = [];
  for (const p of e.stages.values()) o.push({ x: p.x - Ne.overhang, y: p.y - Ne.overhang, width: p.width + 2 * Ne.overhang, height: p.height + 2 * Ne.overhang });
  for (const p of e.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of e.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...e.places.map((p, m) => m).filter((p) => p > 0 && p <= t.model.count)]);
  t.hasEnd && r.add(t.model.count + 1);
  for (const p of r) {
    const m = e.places[p];
    m && o.push(Ai(m, s));
  }
  e.legs.forEach((p, m) => {
    if (t.traversed.has(m))
      for (const y of p) o.push(Ai(y, s));
  });
  const i = dt(o), a = Ye.margin - i.x, c = Ye.margin - i.y, l = (p) => ({ x: p.x + a, y: p.y + c }), h = (p) => ({ x: p.x + a, y: p.y + c, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, m] of e.stages) u.set(p, h(m));
  const d = /* @__PURE__ */ new Map();
  for (const [p, m] of e.lanes) d.set(p, m.map((y) => ({ rect: h(y.rect), title: y.title })));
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
    bounds: { x: 0, y: 0, width: i.width + 2 * Ye.margin, height: i.height + 2 * Ye.margin }
  };
}
function Jb(t, e, n) {
  return e <= 1 || n === "column" ? Bb(t) : Hb(t, e, n);
}
function qb(t) {
  const e = [];
  for (let n = 1; n <= t; n++) {
    const s = Math.ceil(t / n);
    e.includes(s) || e.push(s);
  }
  return e;
}
function Ri(t, e) {
  return t.turns - e.turns || e.zoom - t.zoom || e.columns - t.columns;
}
function Kb(t) {
  const e = (r) => r.reduce((i, a) => a.zoom > i.zoom ? a : i), n = t.filter((r) => r.zoom >= _o);
  if (n.length > 0) {
    const r = Math.min(...n.map((c) => c.split)), i = n.filter((c) => c.split === r), a = e(i).zoom * Oi.keep;
    return [...i.filter((c) => c.zoom >= a)].sort(Ri)[0];
  }
  const s = e(t);
  return [...t.filter((r) => r.zoom >= s.zoom / Oi.tie)].sort((r, i) => r.split - i.split || Ri(r, i))[0] ?? s;
}
function Yb(t, e, n) {
  const s = Fb(t, e), o = Hn(t.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), le.height * n, e), r = [], i = (a, c) => {
    const l = Vb(s, Jb(s, a, c), n);
    r.push({ layout: l, zoom: Lb(l.bounds.width, l.bounds.height, n, o), split: l.split, turns: l.turns, columns: l.columns });
  };
  for (const a of qb(t.count))
    a <= 1 || (i(a, "blocks"), t.hasLanes && (i(a, "runs"), i(a, "whole")));
  return i(1, "column"), r;
}
function Sc(t, e, n) {
  return Kb(Yb(t, e, n)).layout;
}
function Xb(t, e) {
  const n = t.places.length - 2, s = Math.max(-1, Math.min(n, e)), o = Math.floor(s);
  return s - o < 1e-9 ? ps(t, o) : new er(t.legs[o + 1] ?? []).at(s - o).point;
}
function ps(t, e) {
  return t.places[Math.max(0, Math.min(t.places.length - 1, e + 1))] ?? { x: 0, y: 0 };
}
const Qb = [
  { name: "stage", line: !1, hideable: !1, patch: { status: Ht, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Et = "start", vn = "end";
class or {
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
  index = new Xo(Qb);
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
    return e === Et || e === vn || this.positions.has(e);
  }
  position(e) {
    return e === Et ? -1 : e === vn ? this.stages.length : this.positions.get(e) ?? -1;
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
    let n = Et;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), e.push(this.position(n));
    return e;
  }
}
const Ec = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function ey(t) {
  const e = 1 + (t - 1) * Ec.regularShare;
  return {
    width(n, s) {
      const o = yn.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? t : e);
    }
  };
}
const ty = Ec.bold.map(ey), zn = /* @__PURE__ */ new Map(), ny = 64, Ks = { label: 16, sublabel: 18 };
function sy(t, e, n) {
  return {
    width: (t * _o + 2 * le.pad) / le.width * Ue.width,
    height: (e * _o + 2 * le.pad + n) / le.height * Ue.height
  };
}
function Ii(t) {
  const e = t.stages.flatMap((n) => [...t.variants(n, "label"), ...t.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return e.length > 0 ? ` (the longest: ${$e(e)})` : "";
}
function oy(t) {
  const e = new or(t), n = t.steps.flatMap((i) => i.title !== void 0 ? [i.title] : []), s = (i) => Math.max(i.width / Ue.width, i.height / Ue.height);
  let o = { width: 0, height: 0 };
  for (const i of ty) {
    const a = Sc(e, i, So), c = sy(a.bounds.width, a.bounds.height, Hn(n, le.width, i));
    s(c) > s(o) && (o = c);
  }
  const r = 'Steps whose "camera" names only a few stages still show those readable.';
  return e.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Ks.label)} characters so that each stage stays one column wide${Ii(e)}. ${r}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Ks.label)} characters and sublabels to about ${String(Ks.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${r}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Ii(e)} and the item, or merge routine stages into one. ${r}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${r}`
  };
}
function ry(t) {
  const e = JSON.stringify(t), n = zn.get(e);
  if (n) return n;
  const s = oy(t);
  if (zn.size >= ny) {
    const o = zn.keys().next().value;
    o !== void 0 && zn.delete(o);
  }
  return zn.set(e, s), s;
}
const dn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, Ts = "token";
function iy(t, e, n) {
  return t >= n || e < t ? "ok" : e === t ? "active" : "idle";
}
function zc(t) {
  return {
    initial: () => ({ at: Et, position: -1 }),
    lasting: (e, n, s) => {
      const o = n.at !== void 0 && t.isPlace(n.at) ? n.at : e.at, r = t.position(o);
      return t.stages.forEach((i, a) => {
        const c = s.get(i);
        c && (c.status = iy(r, a, t.count));
      }), o === e.at ? e : { at: o, position: r };
    },
    moment: () => null,
    nameable: (e, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = t.get(e)?.type ?? "stage";
      return {
        message: `${Z(e)} is ${en(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${Z(e)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, r = o !== Et && o !== vn && t.isStage(o) ? [o] : [];
      return [{ id: Ts, kind: "token", targets: r, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: ve.main, arrives: r }], self: null } }];
    },
    carries: (e, n, s) => n === "status" && t.isStage(e) && s.prev.lasting.at !== s.cur.lasting.at ? Ts : void 0
  };
}
function ay(t, e, n) {
  for (const i of t.index.duplicates)
    n.error([...i.path, "id"], `The id ${Z(i.id)} is already used at ${Fn(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Ct(n, ["stages"], e.stages.length, dn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = e.lanes;
  s !== void 0 && Ct(n, ["lanes"], s.length, dn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), je(n, ["item"], e.item, dn.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = e.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => Yt(n, ["lanes", a], i)), e.stages.forEach((i, a) => {
    const c = ["stages", a];
    if (Yt(n, c, i), (i.id === Et || i.id === vn) && n.error([...c, "id"], `A stage may not have the id ${Z(i.id)}: "at": ${Z(i.id)} names the place ${i.id === Et ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${Z(`${i.id}-${i.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((l) => l !== i.id && l.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...c, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${$e(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...c, "lane"], `No lane with id ${Z(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${Z(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...c, "lane"], `${Z(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${$e(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...c, "lane"], `No lane with id ${Z(i.lane)}.`, at(i.lane, o) ?? `Lanes: ${$e(o)}.`);
    }
  });
}
function cy(t, e, n) {
  const s = [Et, vn, ...t.stages];
  e.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || t.isPlace(i)) return;
    const a = ["steps", r, "at"], c = t.get(i), l = `"at" takes "start", "end" or the id of a stage: ${$e(t.stages.filter((h) => h !== Et && h !== vn))}.`;
    if (i === "") {
      n.error(a, '"at" is empty.', l);
      return;
    }
    if (c?.type === "lane") {
      n.error(a, `${Z(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${$e(t.stagesOf(i))}. ${l}`);
      return;
    }
    n.error(a, `No stage with id ${Z(i)}.`, at(i, s) ?? l);
  });
}
function ly(t, e, n) {
  const s = n.sink, o = new or(e);
  ay(o, e, s), je(s, ["title"], e.title, B.sceneTitle, "The title"), je(s, ["summary"], e.summary, B.summary, "The summary"), qo(s, e.steps.length, n.inDeck), cy(o, e, s);
  const i = new xn(o.index, e.steps, zc(o)).refs(s);
  e.steps.forEach((a, c) => i.checkCommon(c, a));
}
function ms(t) {
  return { from: t, to: t, travel: !1, fraction: 1, position: t, out: 0, in: 1 };
}
function hy(t, e, n, s, o) {
  const r = n.byId.get(Ts);
  if (!r || t === e) return ms(e);
  const i = Xe(r, s);
  if (o === "reduced") return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - i, in: i };
  if (e < t) return { from: t, to: e, travel: !1, fraction: i, position: e, out: 1 - Ce(2 * i), in: Ce(2 * i - 1) };
  if (i >= 1) return ms(e);
  if (i <= 0) return ms(t);
  const a = Xt(i);
  return { from: t, to: e, travel: !0, fraction: a, position: t + (e - t) * a, out: 0, in: 1 };
}
function uy(t, e, n, s) {
  if (s !== "full") return !1;
  const o = e.state(n);
  return o.pulse.length > 0 ? !0 : t.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function dy(t, e, n) {
  return t === e ? Ce(n - e) : t > e ? Ce(n - (t - 1)) : null;
}
function fy(t, e, n, s, o, r) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = e.objectFrames(n, i, o, r, () => 1), h = a.lasting.position, u = c.lasting.position, d = o.byId.get(Ts);
  if (d && r === "full" && u > h) {
    const f = h + (u - h) * Xt(Xe(d, i));
    t.stages.forEach((p, m) => {
      const y = l.get(p);
      if (!y || y.status.from === y.status.to || m > u || a.set.get(p)?.status !== c.set.get(p)?.status) return;
      const b = dy(m, h, f);
      b !== null && l.set(p, { ...y, status: { ...y.status, p: b } });
    });
  }
  return {
    common: e.commonFrame(n, i, o, r),
    loops: uy(t, e, n, r),
    step: n,
    t: i,
    motion: r,
    objects: l,
    token: hy(h, u, o, i, r),
    busyPhase: Yo(i, r)
  };
}
function Ci(t, e, n, s, o) {
  const r = t.state(e), i = t.settled(e, n, s, o);
  return { common: i.common, step: e, t: 0, motion: s, objects: i.objects, token: ms(r.lasting.position), busyPhase: 0 };
}
const py = 9, xt = { stage: 6, glyph: py, label: 3 }, ji = { stage: 10, lane: 4 }, Ps = 9;
class my {
  constructor(e, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = $t(0, 0, o.width, o.height, Ne.radius), this.root = T(e, "g", { class: "rv-pipe-stage", "data-id": s, transform: Qe(o.x, o.y) }, n), this.rings = new Wn(e, T(e, "g", {}, this.root)), this.fill = T(e, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: T(e, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const c = T(e, "g", {}, this.root);
    this.labels = [0, 1].map(() => new it(e, c, "rv-label", R.label, i.measure));
    const l = T(e, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new it(e, l, h, r.subStyle, i.measure)), this.mark = new ft(e, this.root, Ft, (u, d) => ({ element: tn(u, d), dots: [] })), this.status = new ft(e, this.root, Ht, (u, d) => d === "idle" ? null : Ns(u, d)), this.badge = new Un(e, this.root, i);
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
    return o === void 0 && (o = Ge(e, n ? this.box.subStyle : R.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(e, n) {
    const s = e.visible * Gt(e);
    if (Q(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = Je(e.status, "off"), a = Je(e.mark, "removed");
    Q(this.fill, 1 - i), Q(this.hatch, Je(e.status, "error")), et(e.mark).forEach(([f, p], m) => {
      const y = this.outlines[m];
      y && (y.mark !== f && (y.mark = f, H(y.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), Q(y.el, p));
    });
    const c = wc(Math.max(1, this.lines(e.label.to, !1)), this.lines(e.sublabel.to, !0), this.box.subStyle), l = (r - c) / 2, h = o / 2, u = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${x(i * 100)}%, var(--rv-text))` : null;
    et(e.label).forEach(([f, p], m) => {
      const y = this.labels[m];
      y && (y.set(f, { x: h, y: l, anchor: "middle", width: this.box.textWidth, line: R.label.line }), y.opacity(p), y.strike(a), y.fill(u));
    });
    const d = l + Math.max(1, this.lines(e.label.to, !1)) * R.label.line + Ne.subGap;
    et(e.sublabel).forEach(([f, p], m) => {
      const y = this.subs[m];
      y && (y.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), y.opacity(p));
    }), this.status.draw(e.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(e.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(e.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(e.pulses, (f) => ({ d: $t(-f, -f, o + 2 * f, r + 2 * f, Ne.radius + f) }));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Ot(e, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - Ps - 1, width: n, height: 2 * Ps + 2 };
  }
  cornerRects() {
    const e = this.rect;
    return [
      { x: e.x - xt.glyph, y: e.y - xt.glyph, width: 2 * xt.glyph, height: 2 * xt.glyph },
      { x: e.x - xt.glyph, y: e.y + e.height - xt.glyph, width: 2 * xt.glyph, height: 2 * xt.glyph }
    ];
  }
}
class gy {
  constructor(e, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = T(e, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const c = new Wn(e, T(e, "g", {}, this.root)), l = a.rect, h = { x: l.x, y: l.y, width: l.width, height: l.height, rx: ae.radius };
      T(e, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: T(e, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new it(e, this.root, "rv-group-label", R.groupLabel, i.measure));
      return { part: a, outlines: u, labels: d, rings: c };
    }), this.mark = new ft(e, this.root, Ft, (a, c) => ({ element: tn(a, c), dots: [] })), this.badge = new Un(e, this.root, i);
  }
  id;
  list;
  root;
  parts;
  badge;
  mark;
  titleWidth;
  get first() {
    return this.list[0] ?? { rect: { x: 0, y: 0, width: 0, height: 0 }, title: ae.title };
  }
  titleRects() {
    return this.list.map((e) => ({ x: e.rect.x, y: e.rect.y, width: Math.min(e.rect.width, ae.labelPad + this.titleWidth + ae.markRoom), height: e.title }));
  }
  draw(e) {
    const n = e.visible * Gt(e);
    if (Q(this.root, n), n <= 0) return;
    const s = Je(e.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      et(e.mark).forEach(([c, l], h) => {
        const u = i.outlines[h];
        u && (u.mark !== c && (u.mark = c, H(u.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), Q(u.el, l));
      }), et(e.label).forEach(([c, l], h) => {
        const u = i.labels[h];
        u && (u.set(c, { x: a.x + ae.labelPad, y: a.y + ae.titleTop, anchor: "start", width: ae.maxText, line: R.groupLabel.line }), u.opacity(l), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), i.rings.draw(e.pulses, (c) => ({ d: $t(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, ae.radius + c) }));
    }
    const o = this.first.rect, r = o.y + ae.titleTop + R.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: o.x + ae.labelPad + this.titleWidth + ae.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(e.badge, { x: o.x + o.width - ae.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(e, n) {
    if (e === null) return null;
    const s = Ot(e, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + ae.titleTop + R.groupLabel.line / 2;
    return { x: o.x + o.width - ae.badgeEnd - s, y: r - Ps - 1, width: s, height: 2 * Ps + 2 };
  }
}
function by(t, e) {
  const n = t[0];
  if (!n) return "";
  let s = `M${x(n.x)} ${x(n.y)}`;
  for (let r = 1; r < t.length - 1; r++) {
    const i = t[r - 1], a = t[r], c = t[r + 1], l = Math.hypot(a.x - i.x, a.y - i.y), h = Math.hypot(c.x - a.x, c.y - a.y), u = Math.min(e, l / 2, h / 2), d = { x: a.x - (a.x - i.x) / (l || 1) * u, y: a.y - (a.y - i.y) / (l || 1) * u }, f = { x: a.x + (c.x - a.x) / (h || 1) * u, y: a.y + (c.y - a.y) / (h || 1) * u };
    s += `L${x(d.x)} ${x(d.y)}Q${x(a.x)} ${x(a.y)} ${x(f.x)} ${x(f.y)}`;
  }
  const o = t[t.length - 1];
  return s += `L${x(o.x)} ${x(o.y)}`, s;
}
class yy {
  constructor(e, n, s) {
    this.connector = s, this.root = T(e, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, c = (r.x - i.x) / a, l = (r.y - i.y) / a, h = { x: r.x - c * ge.back, y: r.y - l * ge.back }, u = { x: h.x - c * ge.length, y: h.y - l * ge.length }, d = [...o.slice(0, -1), { x: u.x + c, y: u.y + l }];
    T(e, "path", { class: "rv-edge-line", d: by(d, Mo.radius) }, this.root);
    const f = -l * ge.half, p = c * ge.half;
    T(e, "path", { class: "rv-arrow", d: `M${x(h.x)} ${x(h.y)}L${x(u.x + f)} ${x(u.y + p)}L${x(u.x - f)} ${x(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(e, n) {
    const s = e ? Gt(e) : 1, o = n ? Gt(n) : 1;
    Q(this.root, Math.min(s, o));
  }
}
class Li {
  root;
  constructor(e, n, s) {
    this.root = T(e, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = $t(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    T(e, "path", { class: "rv-token-halo", d: i }, this.root), T(e, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, c) => {
      const l = T(e, "text", { class: "rv-token-text", "dominant-baseline": "central", "text-anchor": "middle", x: 0, y: -r / 2 + fe.padY + c * R.packet.line + R.packet.line / 2 + 0.5 }, this.root);
      l.textContent = a;
    }), Q(this.root, 0);
  }
  place(e, n) {
    if (!e || n <= 0) {
      Q(this.root, 0);
      return;
    }
    H(this.root, "transform", Qe(e.x, e.y)), Q(this.root, n);
  }
}
class vy {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Pi(n.aspect), this.layout = Sc(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-pipeline" });
    const o = T(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world);
    const i = T(s, "g", {}, this.content), a = T(s, "g", {}, this.content), c = T(s, "g", {}, this.content), l = T(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new gy(s, i, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new yy(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new my(s, c, h, u, d, n, `url(#${r})`));
    }
    this.tokens = [new Li(s, l, this.layout.token), new Li(s, l, this.layout.token)];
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
    return Pi(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  tokenRect(e) {
    const n = ps(this.layout, e), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(e) {
    const n = this.model.get(e);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(e);
      return o && o.length > 0 ? Le(dt(o.map((r) => r.rect)), ji.lane) : void 0;
    }
    const s = this.layout.stages.get(e);
    return s ? Le(dt([s, this.tokenRect(n.position)]), ji.stage) : void 0;
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of e.ids) {
      const r = this.rectOf(o);
      r && s.push(r);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: dt(s), scale: 1 };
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
      o.push(Le(c.rect, xt.stage));
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null);
      l && o.push(Le(l, 2)), o.push(...c.cornerRects());
    }
    for (const [a, c] of this.lanes) {
      o.push(...c.titleRects());
      const l = c.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      l && o.push(Le(l, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Le(this.tokenRect(s.lasting.position), xt.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(e, i), i;
  }
  drawToken(e) {
    const [n, s] = this.tokens;
    if (e.travel) {
      n.place(Xb(this.layout, e.position), 1), s.place(null, 0);
      return;
    }
    n.place(e.out > 0 ? ps(this.layout, e.from) : null, e.out), s.place(ps(this.layout, e.to), e.in);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, H(this.pattern, "patternTransform", `scale(${x(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
class wy {
  constructor(e) {
    this.scene = e, this.model = new or(e), this.machine = new xn(this.model.index, e.steps, zc(this.model));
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
    return e < 0 ? Ci(this.machine, -1, 0, o, !1) : fy(this.model, this.machine, e, n, s, o);
  }
  leaving(e, n, s) {
    return Ci(this.machine, e, n, s, !0);
  }
  createView(e) {
    return new vy(this, e);
  }
}
function Ys(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function xy(t) {
  const e = {
    version: 1,
    template: "pipeline",
    title: t.title,
    stages: t.stages.map((n) => Ys({ ...n })),
    steps: t.steps.map((n) => Ys({ ...n }))
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), t.item !== void 0 && (e.item = t.item), t.lanes !== void 0 && (e.lanes = t.lanes.map((n) => Ys({ ...n }))), e;
}
const ky = qe({
  id: mt,
  label: Bt,
  ...nn
}), $y = qe({
  id: mt,
  label: Bt,
  sublabel: Ho.optional(),
  lane: mt.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...nn
}), My = {
  item: tt().min(1).max(dn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: ke(ky).max(dn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: ke($y).min(1).max(dn.stages.hard).describe("The stages, in the order the item passes them")
}, _y = {
  at: tt().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, Sy = Vo("pipeline", My, _y), Ey = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(fe.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(R.packet.size)}px; font-weight: ${String(R.packet.weight)}; }
`, zy = Jo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: Sy,
  css: Ey,
  normalise: xy,
  check: ly,
  size: (t) => ry(t),
  engine: (t) => new wy(t)
}), Oy = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Hg,
  pipeline: zy,
  sequence: Cb
}, Symbol.toStringTag, { value: "Module" })), As = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function Ni(t) {
  const e = As.indexOf(t);
  return e < 0 ? As.length : e;
}
const Bn = new Map(
  Object.values(Oy).sort((t, e) => Ni(t.name) - Ni(e.name) || (t.name < e.name ? -1 : t.name > e.name ? 1 : 0)).map((t) => [t.name, t])
), an = "http://www.w3.org/2000/svg";
class Ty {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = Oo();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: ve.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: ht(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, o) {
    if (e < 0) return this.base([]);
    const r = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = Ln(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = Xe(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && r.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(r);
  }
  leaving(e, n, s) {
    const o = this.scene.steps[e]?.title, r = Ln(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(e)}`, step: e, text: o, opacity: r }] : []);
  }
  createView(e) {
    return new Py(this.scene, e);
  }
}
const cn = { x: 0, y: 0, width: 420, height: 160 };
class Py {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(an, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(an, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(an, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(an, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(cn.width)), o.setAttribute("height", String(cn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(an, "text");
    r.setAttribute("x", String(cn.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = e.title, this.content.appendChild(r);
    const i = s.createElementNS(an, "text");
    i.setAttribute("x", String(cn.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...cn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...cn }], lines: [] };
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
const Ay = { drawn: Bn, named: As };
function Oc(t) {
  return jp(t, Ay);
}
function Ry(t) {
  const e = Bn.get(t.template);
  return e ? e.engine(t) : new Ty(t);
}
function Tc(t) {
  return new Lp(t, Ry);
}
function Pc(t) {
  const e = Oc(t);
  if (!e.ok) throw new Ui(e.issues, e.warnings);
  return Tc(e.value);
}
function Qy(t) {
  const e = Pc(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const Iy = `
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
  font-family: ${go};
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
.rv-root text { font-family: ${go}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Ka}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${R.frameTitle.size}px; font-weight: ${R.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${R.stubName.size}px; font-weight: ${R.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${R.label.size}px; font-weight: ${R.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${R.sublabel.size}px; font-weight: ${R.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${R.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${R.groupLabel.size}px; font-weight: ${R.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${R.edgeLabel.size}px; font-weight: ${R.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${R.badge.size}px; font-weight: ${R.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${R.title.size}px; font-weight: ${R.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${R.callout.size}px; font-weight: ${R.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function Cy(t) {
  return Iy.replace(/PREFIX/g, t);
}
const Ac = {
  maxScale: le.maxScale,
  pad: le.pad
};
function Rc(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Xs(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), o = Math.max(1, e.height - e.top - 2 * e.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = Ac.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function jy(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const o = Rc(s), r = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: r };
  const a = o.x + e.zoom * (t.cx - e.cx) / (1 - i), c = o.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - o.x) / t.zoom + t.cx, h = (c - o.y) / t.zoom + t.cy;
  return { cx: l - (a - o.x) / r, cy: h - (c - o.y) / r, zoom: r };
}
function An(t, e) {
  const n = Rc(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Qs(t, e, n, s) {
  const o = An(t, e);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const ze = {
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
class Ly {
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
    const s = /* @__PURE__ */ new Set(), o = hc(n);
    for (const r of e) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = T(this.doc, "g", {}, this.titleLayer), c = T(this.doc, "rect", { class: "rv-title-rule", x: Oe.titleX, y: Oe.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new it(this.doc, a, "rv-title-text", R.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: Oe.titleX + 13, y: Oe.titleY, anchor: "start", width: o, line: R.title.line }), H(i.rule, "height", Math.max(1, i.text.lineCount()) * R.title.line - 4), Q(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(e, n = Oe.noteMax) {
    const s = Ge(e, R.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, R.callout));
    return { width: Math.ceil(o) + 2 * Oe.notePadX, height: s.length * R.callout.line + 2 * Oe.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, o, r, i = []) {
    const a = ze.bigShare * r.width * r.height, c = i.filter((h) => h.width * h.height <= a);
    let l = null;
    return [Oe.noteMax, ...ze.narrower.filter((h) => h < Oe.noteMax)].forEach((h, u) => {
      if (l && l.score < ze.cover) return;
      const d = this.placeWrapped(e, h, n, s, o, r, c), f = d.score + u * ze.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: Oe.noteMax };
  }
  placeWrapped(e, n, s, o, r, i, a) {
    const c = this.noteSize(e, n), l = c.width, h = c.height, u = s.x + s.width / 2, d = s.y + s.height / 2, f = ($) => Math.max(i.x, Math.min(i.x + i.width - l, $)), p = ($) => Math.max(i.y, Math.min(i.y + i.height - h, $)), m = [];
    for (const $ of ze.rings) {
      const z = Oe.noteGap + $;
      for (const S of ze.angles) {
        const E = Math.cos(S * Math.PI / 180), O = -Math.sin(S * Math.PI / 180), N = Math.min(
          Math.abs(E) > 1e-6 ? (s.width / 2 + z + l / 2) / Math.abs(E) : 1 / 0,
          Math.abs(O) > 1e-6 ? (s.height / 2 + z + h / 2) / Math.abs(O) : 1 / 0
        );
        m.push([f(u + E * N - l / 2), p(d + O * N - h / 2)]);
      }
    }
    const y = Math.min(ze.grid, Math.max(ze.gridMin, Math.round(Math.min(i.width, i.height) / ze.gridCells)));
    for (let $ = i.y; $ <= i.y + i.height - h; $ += y)
      for (let z = i.x; z <= i.x + i.width - l; z += y) m.push([z, $]);
    const b = ($) => on($, s) >= 0.5 * Math.min($.width * $.height, s.width * s.height), k = o.rects.filter(($) => !b($)), _ = [];
    for (const $ of o.lines)
      for (let z = 0; z + 1 < $.length; z++) {
        const S = $[z], E = $[z + 1];
        _.push([S.x, S.y, E.x, E.y]);
      }
    let v = m[0] ?? [u, d], w = 1 / 0;
    return m.forEach(([$, z], S) => {
      const E = { x: $, y: z, width: l, height: h }, O = Math.max($, Math.min(u, $ + l)), N = Math.max(z, Math.min(d, z + h)), te = Math.max(s.x, Math.min(O, s.x + s.width)), U = Math.max(s.y, Math.min(N, s.y + s.height));
      let K = S * ze.order + Math.hypot(O - te, N - U) * ze.length;
      on(E, s) > 0 && (K += ze.forbid);
      for (const re of a) (on(E, re) > 0 || on(re, s) === 0 && Mn(O, N, te, U, re)) && (K += ze.forbid);
      for (const re of r) {
        if (K >= w) return;
        on(E, re.bubble) > 0 && (K += ze.forbid), Mn(O, N, te, U, re.bubble) && (K += ze.forbid);
        const [se, X, ue, F] = re.leader;
        Mn(se, X, ue, F, E) && (K += ze.forbid);
      }
      let he = 0, oe = 0;
      for (const re of k) {
        if (K >= w) return;
        const se = on(E, re);
        se > 0 && (he += se, oe++), Mn(O, N, te, U, re) && (K += ze.leaderText);
      }
      he > 0 && (K += ze.cover + oe * ze.object + he * ze.area);
      for (const [re, se, X, ue] of _) {
        if (K >= w) return;
        Mn(re, se, X, ue, E) && (K += ze.line);
      }
      K < w && (w = K, v = [$, z]);
    }), { score: w, placement: { dx: v[0] - u, dy: v[1] - d, width: l, height: h, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, o = e.y + e.height / 2, r = s + n.dx, i = o + n.dy, a = Math.max(r, Math.min(s, r + n.width)), c = Math.max(i, Math.min(o, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), h = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, h];
  }
  drawNote(e, n, s) {
    let o = this.notes.get(e.key);
    if (!o) {
      const f = T(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [k, _] of this.notes) Zi(k, e.key) > 0 && (p === null || Zi(k, this.keyOf(p)) < 0) && (p = _.root);
      this.noteLayer.insertBefore(f, p);
      const m = T(this.doc, "line", { class: "rv-note-leader" }, f), y = T(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = T(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: m, dot: y, text: new it(this.doc, f, "rv-note-text", R.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, c = i + s.dy;
    H(o.box, "x", a), H(o.box, "y", c), H(o.box, "width", s.width), H(o.box, "height", s.height), o.text.set(e.text, { x: a + Oe.notePadX, y: c + Oe.notePadY, anchor: "start", width: s.wrap + 1, line: R.callout.line });
    const l = Math.max(a, Math.min(r, a + s.width)), h = Math.max(c, Math.min(i, c + s.height)), u = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return H(o.leader, "x1", l), H(o.leader, "y1", h), H(o.leader, "x2", u), H(o.leader, "y2", d), H(o.dot, "cx", u), H(o.dot, "cy", d), Q(o.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function Zi(t, e) {
  const n = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
function Ic(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Rm(t),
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
const Ny = ["light", "dark", "auto"], Zy = ["full", "reduced", "auto"], Di = ["step", "error", "select", "interact"], Fi = Hi([]);
let Dy = 0;
const Fy = 16 / 9;
class rr {
  constructor(e, n, s, o, r) {
    this.host = e, this.program = r ?? Pc(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = Gi(o.theme ?? "auto"), this.motionSetting = Wi(o.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Dy)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Cy(this.prefix), ...[...Bn.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(Xa, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = T(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Ly(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = Fi;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Fy;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), o = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    H(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(e.index, { view: o, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : Fi, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = Gi(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = Wi(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !Di.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${Di.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, Wc(this.motion)) || n) && this.invalidate();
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
    return n === void 0 && (n = Hn(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: Ac.pad };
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
    const o = e >= 0 ? this.program.at(e).step : -1, r = n.engine.frame(o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, h = l ? Xe(c, this.t) : 1, u = [...r.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [b, k] of this.views)
      b !== n.index && b !== f?.index && H(k.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const b = this.views.get(f.index);
      if (b) {
        const k = this.program.at(e - 1).step, _ = f.engine.leaving(k, this.t, this.motion), v = this.viewport(f), w = Xs(b.view.bounds(_.common.camera.to, { step: k, frame: _ }), v);
        this.place(b, w, 1, v), H(b.view.element, "visibility", null), Q(b.view.element, 1 - h), b.view.draw(_, { zoom: w.zoom, fromZoom: w.zoom, toZoom: w.zoom, p: 1 }), u.push(..._.common.titles.map(($) => ({ ...$, opacity: $.opacity * (1 - h) })));
        for (const $ of _.common.callouts) d.push({ frame: { ...$, opacity: $.opacity * (1 - h) }, placed: b, at: { step: k, frame: _ }, camera: w, target: w, viewport: v });
      }
    }
    const p = r.common.camera.p, m = this.running && !l && r.common.camera.fade >= 1 && p > 0 && p < 1, y = m ? a.from : a.view;
    this.place(s, y, r.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), H(s.view.element, "visibility", null), Q(s.view.element, h), s.view.draw(r, { zoom: y.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, r.common.camera.fade, i), this.hud.drawTitles(u, this.width);
    for (const b of r.common.callouts) {
      const k = b.step === o ? a.to : a.from;
      d.push({ frame: b, placed: s, at: { step: o, frame: r }, camera: a.view, target: k, viewport: i });
    }
    return this.drawNotes(d), r.loops === !0;
  }
  cameraFor(e, n, s, o) {
    const r = n.common.camera, i = Xs(e.bounds(r.from, { step: s - 1, frame: n }), o), a = Xs(e.bounds(r.to, { step: s, frame: n }), o);
    return { view: jy(i, a, r.p, o), from: i, to: a };
  }
  place(e, n, s, o) {
    const r = An(n, o);
    H(e.view.world, "transform", Qe(r.x, r.y, r.scale)), Q(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const o = An(e.from, e.viewport), r = An(e.view, e.viewport), i = r.scale / o.scale, a = r.x - i * o.x, c = r.y - i * o.y;
      n = `translate(${x(a)}px, ${x(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = Qe(-a / i, -c / i, 1 / i);
    }
    H(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, o) {
    if (s >= 1) return;
    const r = e.view.content.cloneNode(!0), i = An(n, o), a = T(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Qe(i.x, i.y, i.scale) });
    Q(a, 1 - s), a.appendChild(r), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, o) {
    const r = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const h = e.view, u = { step: n, frame: null }, d = (k) => {
      const _ = Qs(s, o, k.x, k.y);
      return { x: _.x, y: _.y, width: k.width * s.zoom, height: k.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((k) => k.map((_) => Qs(s, o, _.x, _.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, Oe.titleMax + 40), height: Oe.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, y = [], b = (c?.focus ?? []).flatMap((k) => {
      const _ = h.anchor(k, u);
      return _ ? [d(_)] : [];
    });
    return l.forEach((k, _) => {
      const v = h.anchor(k.at, u);
      if (!v) return;
      const w = d(v), $ = this.hud.place(k.text, w, p, y, m, b);
      y.push({ bubble: { x: w.x + w.width / 2 + $.dx, y: w.y + w.height / 2 + $.dy, width: $.width, height: $.height }, leader: this.hud.leader(w, $) }), a.set(`callout:${String(n)}:${String(_)}`, $);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = Qs(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Gi(t) {
  if (!Ny.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function Wi(t) {
  if (!Zy.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Gy(t, e, n, s) {
  if (!(t instanceof rr)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function Wy(t, e, n, s = {}) {
  return new rr(t, e, n, s, Tc(n));
}
function Uy(t, e, n, s = {}) {
  return new rr(t, e, n, s);
}
function ev(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Uy(Ic(t.ownerDocument), t, e, n);
}
const Hy = 900;
function eo(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function to() {
  return [...Bn.keys()];
}
function By(t) {
  const e = [];
  if (!eo(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${$e(to())}.` });
  else if (!Bn.has(n)) {
    const s = As.includes(n), o = s ? void 0 : at(n, to());
    e.push({
      path: "template",
      message: s ? `The template ${Z(n)} is not drawn by this build of the library.` : `Unknown template ${Z(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${$e(to())}.`
    });
  }
  if (!eo(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    qy.has(s) || e.push({ path: Fn([s]), message: `A visual has no field ${Z(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${Z(s)} into "data" if it belongs to the scene, or remove it.` });
  return eo(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Vy(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Jy = /* @__PURE__ */ new Set(["template", "steps"]), qy = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Ky(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return Jy.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function no(t) {
  return t.map((e) => ({ ...e, path: Ky(e.path) }));
}
function Yy(t) {
  const e = By(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = Oc(Vy(t));
  return n.ok ? { ok: !0, value: n.value, warnings: no(n.warnings) } : { ok: !1, issues: no(n.issues), warnings: no(n.warnings) };
}
function Xy(t, e, n, s) {
  const o = Yy(n);
  if (!o.ok) throw new Ui(o.issues, o.warnings);
  const r = s.theme, i = Wy(t, e, o.value, { theme: r, step: -1 }), a = s.fullLength === !0 ? null : Hy;
  return {
    viz: i,
    goTo(c, l) {
      Gy(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function tv(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return Xy(Ic(t.ownerDocument), t, e, n);
}
export {
  Ui as VizValidationError,
  ev as createViz,
  Qy as listSteps,
  tv as mount,
  Oc as validateScene,
  Yy as validateVisual
};
