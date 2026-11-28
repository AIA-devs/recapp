const fa = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Nr(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : fa.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class Lr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], r = []) {
    this.prefix = e, this.errors = n, this.warnings = r;
  }
  error(e, n, r) {
    this.errors.push(cs([...this.prefix, ...e], n, r));
  }
  warn(e, n, r) {
    this.warnings.push(cs([...this.prefix, ...e], n, r));
  }
  child(e) {
    return new Lr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function cs(t, e, n) {
  const r = { path: Nr(t), message: e };
  return n !== void 0 && (r.hint = n), r;
}
class So extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const r = e[0], s = r ? `${r.path === "" ? "(root)" : r.path}: ${r.message}` : "Invalid input.", o = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${s}${o}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function pa(t, e) {
  if (t.kind !== e.kind) return !1;
  if (t.kind === "open" && e.kind === "open") return t.id === e.id;
  if (t.kind === "ids" && e.kind === "ids") {
    const n = new Set(t.ids), r = new Set(e.ids);
    if (n.size !== r.size) return !1;
    for (const s of n) if (!r.has(s)) return !1;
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
const ma = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], ga = ["insert", "update", "delete", "addColumn", "removeColumn"], fe = {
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
function Dr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const r of ma) e.set(r, n++);
  for (const r of t) e.has(r) || e.set(r, n++);
  for (const r of ga) e.set(r, n);
  return n++, e.set("scene", n), e;
}
const va = Dr();
function zo(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), r = e.motion ?? "full", s = e.kinds ?? va, o = t.some((b) => b.timing.at === "lead") ? fe.lead : 0, i = t.some((b) => b.kind === "appear") ? o + fe.main : o, a = /* @__PURE__ */ new Map();
  let c = i, l = i, u = i, h = !0;
  for (const b of t) {
    const y = b.timing;
    switch (y.at) {
      case "lead":
        a.set(b.id, { seed: b, start: 0, duration: fe.lead });
        break;
      case "t0":
        a.set(b.id, { seed: b, start: o, duration: y.duration });
        break;
      case "t1":
        a.set(b.id, { seed: b, start: i, duration: y.duration });
        break;
      case "mover":
        a.set(b.id, { seed: b, start: i, duration: y.segments.reduce((w, E) => w + E.duration, 0) });
        break;
      case "message":
        a.set(b.id, { seed: b, start: c, duration: y.duration }), c += y.duration;
        break;
      case "packet":
        !h && !y.withPrevious && (l = u), h = !1, a.set(b.id, { seed: b, start: l, duration: y.duration }), u = Math.max(u, l + y.duration);
        break;
    }
  }
  for (const [b, y] of n) {
    const w = a.get(b);
    w && (w.start = y);
  }
  const d = /* @__PURE__ */ new Map(), f = (b, y) => {
    b !== null && d.set(b, Math.min(d.get(b) ?? 1 / 0, y));
  };
  for (const b of a.values()) {
    const y = b.seed.timing;
    if (y.at === "packet" && f(y.arrives, b.start + b.duration), y.at === "mover") {
      let w = b.start;
      for (const E of y.segments) {
        w += E.duration;
        for (const M of E.arrives) f(M, w);
      }
      f(y.self, b.start + b.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const b of a.values()) {
    const y = b.seed.waitFor;
    if (y === void 0) continue;
    const w = d.get(y);
    w !== void 0 && (p.add(b.seed.id), b.duration = fe.wait, n.has(b.seed.id) || (b.start = w));
  }
  if (r === "reduced")
    for (const b of a.values())
      !n.has(b.seed.id) && (b.seed.timing.at === "message" || p.has(b.seed.id)) && (b.start = o), b.duration = fe.reduced;
  const g = (b) => s.get(b.kind) ?? 1e3, x = [...a.values()].sort((b, y) => b.start - y.start || g(b.seed) - g(y.seed) || b.seed.stepOrder - y.seed.stepOrder || b.seed.sceneOrder - y.seed.sceneOrder || ba(b.seed.id, y.seed.id)).map((b) => ({ id: b.seed.id, kind: b.seed.kind, targets: [...b.seed.targets], start: b.start, duration: b.duration }));
  let v = 0, k = 1 / 0, _ = -1 / 0;
  for (const b of x)
    v = Math.max(v, b.start + b.duration), a.get(b.id)?.seed.timing.at === "packet" && (k = Math.min(k, b.start), _ = Math.max(_, b.start + b.duration));
  return {
    motion: r,
    actions: x,
    byId: new Map(x.map((b) => [b.id, b])),
    runEnd: v,
    t0: o,
    t1: i,
    waiting: p,
    packetSpan: k === 1 / 0 ? null : { p0: k, p1: _ }
  };
}
function ba(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function at(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Re((e - t.start) / t.duration) : 1;
}
function ya(t, e, n) {
  const r = t.runEnd, s = e.start + e.duration;
  if (n < r || t.packetSpan === null)
    return n >= e.start && n < s ? (n - e.start) / e.duration : null;
  const { p0: o, p1: i } = t.packetSpan, a = r + fe.pause;
  if (n < a) return null;
  const c = i - o + fe.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - o;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function wa(t) {
  return t === "reduced" ? fe.reduced : fe.leave;
}
function cn(t, e) {
  return 1 - Re(t / (e === "reduced" ? fe.reduced : fe.leave));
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
}, tt = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function yr(t) {
  const e = Object.values(t).filter((r) => typeof r == "number");
  return Object.entries(t).filter(([r, s]) => e.indexOf(+r) === -1).map(([r, s]) => s);
}
function ls(t, e = "|") {
  return t.map((n) => Ao(n)).join(e);
}
function wr(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class xa {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function Fr(t) {
  return new xa(t);
}
function ka(t) {
  return t == null;
}
function Ur(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function $a(t, e) {
  const n = t / e, r = Math.round(n), s = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - r) < s ? 0 : n - r;
}
function kt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Oo(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function ct(t) {
  return Oo(t._zod.def) ?? t._zod.def.shape;
}
function Eo(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const r = n();
      return kt(this, e, r), r;
    },
    enumerable: !0,
    configurable: !0
  });
}
function To(t, e, n) {
  e in t ? kt(t, e, n) : t[e] = n;
}
function Pt(t, e, n, r) {
  const s = ct(e);
  for (const o of n) {
    const i = Object.getOwnPropertyDescriptor(s, o);
    i.enumerable && (i.get ? Eo(t, o, () => {
      const a = e._zod.def.shape[o];
      return r ? r(a, o) : a;
    }) : To(t, o, r ? r(i.value, o) : i.value));
  }
}
function _a(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.enumerable && (r.get ? Eo(t, n, () => e[n]) : To(t, n, r.value));
  }
}
function Le(...t) {
  const e = {};
  for (const n of t) {
    const r = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, r);
  }
  return Object.defineProperties({}, e);
}
function Ma(t) {
  return JSON.stringify(t);
}
function Sa(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Po = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function jn(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const za = /* @__PURE__ */ Fr(() => {
  if (Je.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function Lt(t) {
  if (jn(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(jn(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Io(t) {
  return Lt(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Oa = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Dt(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function $t(t, e, n) {
  const r = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (r._zod.parent = t), r;
}
function V(t) {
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
function Ao(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function Ea(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const Ro = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Ta = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Pa(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const o = {};
  return Pt(o, t, Jn(t, e)), $t(t, Le(n, { shape: o, checks: [] }));
}
function Jn(t, e) {
  const n = ct(t), r = [];
  for (const s of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, s)?.enumerable)
      throw new Error(`Unrecognized key: "${String(s)}"`);
    e[s] && r.push(s);
  }
  return r;
}
function Ia(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const o = new Set(Jn(t, e)), i = {};
  return Pt(i, t, Reflect.ownKeys(ct(t)).filter((a) => !o.has(a))), $t(t, Le(n, { shape: i, checks: [] }));
}
function Aa(t, e) {
  if (!Lt(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const s = ct(t);
    for (const o of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(s, o) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return $t(t, Le(t._zod.def, { shape: jo(t, e) }));
}
function jo(t, e) {
  const n = {};
  return Pt(n, t, Reflect.ownKeys(ct(t))), _a(n, e), n;
}
function Ra(t, e) {
  if (!Lt(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return $t(t, Le(t._zod.def, { shape: jo(t, e) }));
}
function ja(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Pt(n, t, Reflect.ownKeys(ct(t))), Pt(n, e, Reflect.ownKeys(ct(e)));
  const r = Le(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return $t(t, r);
}
function us(t, e, n, r = "partial") {
  const o = e._zod.def.checks;
  if (o && o.length > 0)
    throw new Error(`.${r}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Jn(e, n)) : void 0, c = {};
  return Pt(c, e, Reflect.ownKeys(ct(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), $t(e, Le(e._zod.def, { shape: c, checks: [] }));
}
function Ca(t, e, n) {
  const r = n ? new Set(Jn(e, n)) : void 0, s = {};
  return Pt(s, e, Reflect.ownKeys(ct(e)), (o, i) => (
    // overwrite with non-optional
    r && !r.has(i) ? o : new t({ type: "nonoptional", innerType: o })
  )), $t(e, Le(e._zod.def, { shape: s }));
}
function ot(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function Za(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Zt(t, e) {
  return e.map((n) => {
    var r;
    return (r = n).path ?? (r.path = []), n.path.unshift(t), n;
  });
}
function Vt(t) {
  return typeof t == "string" ? t : t?.message;
}
function hs(t) {
  const e = [];
  for (const n of t ?? []) {
    const r = n._zod.def;
    if (!/_(length|size)$|_equals$/.test(r.check))
      break;
    const s = r.maximum ?? r.length ?? r.size;
    s >= 0 && e.push([s, n]);
  }
  return e;
}
function xr(t, e, n) {
  var r;
  for (let s = e; s < t.length; s++)
    (r = t[s]).schema ?? (r.schema = n);
}
function vt(t, e, n) {
  var r;
  const s = t.inst?._zod?.traits;
  s?.has("$ZodType") && (s.has("$ZodCheck") ? (r = t).schema ?? (r.schema = t.inst) : t.schema = t.inst);
  const o = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : Vt(t.inst?._zod.def?.error?.(t)) ?? Vt(o?.(t)) ?? Vt(e?.error?.(t)) ?? Vt(n.customError?.(t)) ?? Vt(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const Na = /[\uD800-\uDBFF]/;
function Gr(t) {
  const e = t.length;
  if (!Na.test(t))
    return e;
  let n = e;
  for (let r = 0; r < e - 1; r++)
    (t.charCodeAt(r) & 64512) === 55296 && (t.charCodeAt(r + 1) & 64512) === 56320 && (n--, r++);
  return n;
}
function Wr(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function La(t) {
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
function ln(...t) {
  const [e, n, r] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: r
  } : { ...e };
}
function Da(t, e) {
  for (const n in e) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.get ? Object.defineProperty(t, n, { ...r, enumerable: !1 }) : Fa(t, n, r.value);
  }
}
function bt(t, e, n, r = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: r, value: n }), n;
}
function Co(t, e, n) {
  return bt(t, e, n, !1);
}
function Zo(t, e) {
  for (const n in t) {
    const r = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return bt(this, n, r(this));
      },
      set(s) {
        bt(this, n, s);
      }
    });
  }
  return e;
}
function Fa(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : bt(this, e, n.bind(this));
    },
    set(r) {
      bt(this, e, r);
    }
  });
}
function Ua(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let rr, dt = !1;
const Ga = {
  configurable: !0,
  get() {
    dt = !0;
  }
};
function ae(t, e, n) {
  const r = Object.getPrototypeOf(t._zod);
  if (e in r && rr !== t._zod) {
    rr = void 0;
    return;
  }
  rr = t._zod, Object.defineProperty(r, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Ga);
      const s = dt;
      dt = !1;
      try {
        const o = n(this);
        return dt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o }), dt = dt || s, o;
      } catch (o) {
        throw delete this[e], dt = dt || s, o;
      }
    },
    set(s) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: s });
    }
  });
}
function Wa(t, e, n, r) {
  const s = Ua(t, e);
  s && Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      const o = { configurable: !0, writable: !0, enumerable: r, value: void 0 };
      return Object.defineProperty(this, e, o), o.value = n(this), Object.defineProperty(this, e, o), o.value;
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, enumerable: r, value: o });
    }
  });
}
const Ha = "~constantCatch";
function Ba(t) {
  const e = () => t;
  return e[Ha] = !0, e;
}
var ds;
const sr = { value: void 0, enumerable: !1 };
let fs = "captureStackTrace" in Error ? Error : null;
function Va(t) {
  const e = fs;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return fs = null, new t();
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
function O(t, e, n, r) {
  const s = {};
  function o(d) {
    this.def = d, this.constr = h, this.traits = /* @__PURE__ */ new Set();
  }
  o.prototype = s;
  const i = n, a = i && /* @__PURE__ */ new WeakSet();
  function c(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(t))
        return;
    } else {
      sr.value = new o(f);
      try {
        Object.defineProperty(d, "_zod", sr);
      } finally {
        sr.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const g = Object.getPrototypeOf(d), x = d._zod.constr.prototype;
      let v = g;
      for (; v && v !== x; )
        v = Object.getPrototypeOf(v);
      const k = v ?? g;
      a.has(k) || (a.add(k), Da(k, i));
    }
    const p = h.prototype;
    for (const g in p)
      Object.prototype.hasOwnProperty.call(p, g) && (g in d || (d[g] = p[g].bind(d)));
  }
  const l = r?.Parent ?? Object;
  class u extends l {
  }
  Object.defineProperty(u, "name", { value: t });
  function h(d) {
    const f = r?.Parent ? Va(u) : this;
    c(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const x of p)
        x();
      f._zod.deferred = void 0;
    }
    const g = globalThis.__zod_globalConfig?.postProcessor;
    return g && g(f), f;
  }
  return Object.defineProperty(h, "init", { value: c }), Object.defineProperty(h, Symbol.hasInstance, {
    value: (d) => r?.Parent && d instanceof r.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(h, "name", { value: t }), h;
}
class Ot extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class No extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(ds = globalThis).__zod_globalConfig ?? (ds.__zod_globalConfig = {});
const Je = globalThis.__zod_globalConfig;
function rt(t) {
  return t && Object.assign(Je, t), Je;
}
function Ja() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, wr, 2)), t.message;
}
function Ka(t) {
  this._zod.message = t;
}
const qa = {
  get: Ja,
  set: Ka,
  enumerable: !0,
  configurable: !0
}, or = { value: void 0, enumerable: !1 }, ps = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Ya = (t, e) => {
  t.name = "$ZodError", or.value = e, Object.defineProperty(t, "issues", or), or.value = void 0, Object.defineProperty(t, "message", qa);
  const n = Object.getPrototypeOf(t);
  ps.has(n) || (ps.add(n), Object.defineProperty(n, "toString", {
    configurable: !0,
    enumerable: !1,
    get() {
      const r = () => this.message;
      return Object.defineProperty(this, "toString", { value: r, configurable: !0, writable: !0 }), r;
    },
    set(r) {
      Object.defineProperty(this, "toString", { value: r, configurable: !0, writable: !0 });
    }
  }));
}, Xa = O("$ZodError", Ya);
function Qa(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function ec(t, e = (n) => n.message) {
  const n = {}, r = [];
  for (const s of t.issues)
    s.path.length > 0 ? Qa(n, s.path[0], () => []).push(e(s)) : r.push(e(s));
  return { formErrors: r, fieldErrors: n };
}
function tc(t, e = (n) => n.message) {
  const n = { _errors: [] }, r = (s, o = []) => {
    for (const i of s.issues)
      if (i.code === "invalid_union" && i.errors.length)
        i.errors.map((a) => r({ issues: a }, [...o, ...i.path]));
      else if (i.code === "invalid_key")
        r({ issues: i.issues }, [...o, ...i.path]);
      else if (i.code === "invalid_element")
        r({ issues: i.issues }, [...o, ...i.path]);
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
  return r(t), n;
}
function Kn(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const Hr = (t) => {
  const e = (n, r, s, o) => {
    const i = s ? { ...s, async: !1 } : { async: !1 }, a = n._zod.run({ value: r, issues: [] }, i);
    if (a instanceof Promise)
      throw new Ot();
    if (a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => vt(l, i, rt())));
      throw Po(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Br = (t) => {
  const e = async (n, r, s, o) => {
    const i = s ? { ...s, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: r, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => vt(l, i, rt())));
      throw Po(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Vr = (t) => (e, n, r) => {
  const s = r ? { ...r, async: !1 } : { async: !1 }, o = e._zod.run({ value: n, issues: [] }, s);
  if (o instanceof Promise)
    throw new Ot();
  return o.issues.length ? Lo(t, o.issues, s) : { success: !0, data: o.value };
};
function Lo(t, e, n) {
  let r;
  return {
    success: !1,
    get error() {
      return r || (r = new t(e.map((s) => vt(s, n, rt()))), e = void 0, n = void 0), r;
    },
    set error(s) {
      r = s, e = void 0, n = void 0;
    }
  };
}
const Jr = (t) => async (e, n, r) => {
  const s = r ? { ...r, async: !0 } : { async: !0 };
  let o = e._zod.run({ value: n, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length ? Lo(t, o.issues, s) : { success: !0, data: o.value };
}, nc = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), rc = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), sc = ((t, e, n) => {
  const r = t._zod.bag.validator;
  if (r !== void 0) {
    if (r(e) !== nc)
      return !0;
    if (r.definite === !0 && n === void 0)
      return !1;
  }
  return oc(t, e, n);
});
function oc(t, e, n) {
  const r = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, s = t._zod.bag.fallbackRun;
  let o;
  if (s ? (r[rc] = !0, o = s({ value: e, issues: [] }, r)) : o = t._zod.run({ value: e, issues: [] }, r), o instanceof Promise)
    throw new Ot();
  return o.issues.length === 0;
}
const ic = async (t, e, n) => {
  const r = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let s = t._zod.run({ value: e, issues: [] }, r);
  return s instanceof Promise && (s = await s), s.issues.length === 0;
}, ac = (t) => {
  const e = Hr(t), n = (r, s, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return e(r, s, a, Kn(n, i));
  };
  return n;
}, cc = (t) => {
  const e = Hr(t), n = (r, s, o, i) => e(r, s, o, Kn(n, i));
  return n;
}, lc = (t) => {
  const e = Br(t), n = async (r, s, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return await e(r, s, a, Kn(n, i));
  };
  return n;
}, uc = (t) => {
  const e = Br(t), n = async (r, s, o, i) => await e(r, s, o, Kn(n, i));
  return n;
}, hc = (t) => (e, n, r) => {
  const s = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return Vr(t)(e, n, s);
}, dc = (t) => (e, n, r) => Vr(t)(e, n, r), fc = (t) => async (e, n, r) => {
  const s = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return Jr(t)(e, n, s);
}, pc = (t) => async (e, n, r) => Jr(t)(e, n, r), mc = /^[cC][0-9a-z]{6,}$/, gc = /^[0-9a-z]+$/, vc = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, bc = /^[0-9a-vA-V]{20}$/, yc = /^[A-Za-z0-9]{27}$/, wc = /^[a-zA-Z0-9_-]{21}$/;
function xc(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const kc = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, $c = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, ms = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, _c = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, Mc = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Sc() {
  return new RegExp(Mc, "u");
}
const zc = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Oc = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Ec = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, Tc = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Pc = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Ic = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Ac = /^https?$/, Rc = /^\+[1-9]\d{6,14}$/, Do = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function jc(t) {
  return new RegExp(`^${t}$`);
}
const Cc = /* @__PURE__ */ jc(Do);
function kr(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Zc(t) {
  return new RegExp(`^${kr(t)}$`);
}
function Nc(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${kr({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, r = t.local ? `${n}|${kr({ precision: t.precision })}` : n;
  return new RegExp(`^${Do}T(?:${r})$`);
}
const Lc = /^[\s\S]{0,}$/, Dc = /^-?\d+$/, Kr = /^-?\d+(?:\.\d+)?$/, Fc = /^(?:true|false)$/i, Uc = /^[^A-Z]*$/, Gc = /^[^a-z]*$/, Ze = /* @__PURE__ */ O("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), qr = (t) => {
  const e = t.value;
  return !ka(e) && e.length !== void 0;
}, Cn = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Fo = /* @__PURE__ */ O("$ZodCheckLessThan", (t, e) => {
  Ze.init(t, e);
  const n = Cn[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value <= e.value : r.value < e.value) || r.issues.push({
      origin: Cn[typeof r.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Uo = /* @__PURE__ */ O("$ZodCheckGreaterThan", (t, e) => {
  Ze.init(t, e);
  const n = Cn[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value >= e.value : r.value > e.value) || r.issues.push({
      origin: Cn[typeof r.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Wc = /* @__PURE__ */ O("$ZodCheckMultipleOf", (t, e) => {
  Ze.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : $a(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Hc = /* @__PURE__ */ O("$ZodCheckNumberFormat", (t, e) => {
  Ze.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), r = n ? "int" : "number", [s, o] = Ro[e.format];
  t._zod.check = (i) => {
    const a = i.value;
    if (n) {
      if (!Number.isInteger(a)) {
        i.issues.push({
          expected: r,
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
          origin: r,
          inclusive: !0,
          continue: !e.abort
        }) : i.issues.push({
          input: a,
          code: "too_small",
          minimum: Number.MIN_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: t,
          origin: r,
          inclusive: !0,
          continue: !e.abort
        });
        return;
      }
    }
    a < s && i.issues.push({
      origin: "number",
      input: a,
      code: "too_small",
      minimum: s,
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
}), Bc = /* @__PURE__ */ O("$ZodCheckMaxLength", (t, e) => {
  var n;
  Ze.init(t, e), (n = t._zod.def).when ?? (n.when = qr), t._zod.check = (r) => {
    const s = r.value, o = s.length;
    if ((typeof s == "string" && o > e.maximum ? Gr(s) : o) <= e.maximum)
      return;
    const a = Wr(s);
    r.issues.push({
      origin: a,
      code: "too_big",
      maximum: e.maximum,
      inclusive: !0,
      input: s,
      inst: t,
      continue: !e.abort
    });
  };
}), Vc = /* @__PURE__ */ O("$ZodCheckMinLength", (t, e) => {
  var n;
  Ze.init(t, e), (n = t._zod.def).when ?? (n.when = qr), t._zod.check = (r) => {
    const s = r.value, o = s.length;
    if ((typeof s == "string" && o >= e.minimum && o < e.minimum * 2 ? Gr(s) : o) >= e.minimum)
      return;
    const a = Wr(s);
    r.issues.push({
      origin: a,
      code: "too_small",
      minimum: e.minimum,
      inclusive: !0,
      input: s,
      inst: t,
      continue: !e.abort
    });
  };
}), Jc = /* @__PURE__ */ O("$ZodCheckLengthEquals", (t, e) => {
  var n;
  Ze.init(t, e), (n = t._zod.def).when ?? (n.when = qr), t._zod.check = (r) => {
    const s = r.value, o = s.length, i = typeof s == "string" && o >= e.length && o <= e.length * 2 ? Gr(s) : o;
    if (i === e.length)
      return;
    const a = Wr(s), c = i > e.length;
    r.issues.push({
      origin: a,
      ...c ? { code: "too_big", maximum: e.length } : { code: "too_small", minimum: e.length },
      inclusive: !0,
      exact: !0,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), qn = /* @__PURE__ */ O("$ZodCheckStringFormat", (t, e) => {
  var n, r;
  Ze.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (s) => {
    e.pattern.lastIndex = 0, !e.pattern.test(s.value) && s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: e.format,
      input: s.value,
      ...e.pattern ? { pattern: e.pattern.toString() } : {},
      inst: t,
      continue: !e.abort
    });
  }) : (r = t._zod).check ?? (r.check = () => {
  });
}), Kc = /* @__PURE__ */ O("$ZodCheckRegex", (t, e) => {
  qn.init(t, e), t._zod.check = (n) => {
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
}), qc = /* @__PURE__ */ O("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Uc), qn.init(t, e);
}), Yc = /* @__PURE__ */ O("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Gc), qn.init(t, e);
}), Xc = /* @__PURE__ */ O("$ZodCheckIncludes", (t, e) => {
  Ze.init(t, e);
  const n = Dt(e.includes), r = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
  e.pattern = r, t._zod.check = (s) => {
    s.value.includes(e.includes, e.position) || s.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: e.includes,
      input: s.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Qc = /* @__PURE__ */ O("$ZodCheckStartsWith", (t, e) => {
  Ze.init(t, e);
  const n = new RegExp(`^${Dt(e.prefix)}.*`);
  e.pattern ?? (e.pattern = n), t._zod.check = (r) => {
    r.value.startsWith(e.prefix) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: e.prefix,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), el = /* @__PURE__ */ O("$ZodCheckEndsWith", (t, e) => {
  Ze.init(t, e);
  const n = new RegExp(`.*${Dt(e.suffix)}$`);
  e.pattern ?? (e.pattern = n), t._zod.check = (r) => {
    r.value.endsWith(e.suffix) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: e.suffix,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), tl = /* @__PURE__ */ O("$ZodCheckOverwrite", (t, e) => {
  Ze.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class nl {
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
    const r = e.split(`
`).filter((i) => i), s = Math.min(...r.map((i) => i.length - i.trimStart().length)), o = r.map((i) => i.slice(s)).map((i) => " ".repeat(this.indent * 2) + i);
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
const rl = {
  major: 4,
  minor: 6,
  patch: 7
}, pe = /* @__PURE__ */ O("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = rl;
  const r = t._zod.def.checks, s = t._zod.traits.has("$ZodCheck") ? [t, ...r ?? []] : r?.length ? [...r] : [];
  for (const o of s)
    for (const i of o._zod.onattach)
      i(t);
  if (s.length === 0)
    (n = t._zod).deferred ?? (n.deferred = []), t._zod.deferred?.push(() => {
      t._zod.run = t._zod.parse;
    });
  else {
    const o = (a, c, l) => {
      if (a.memo)
        return a;
      let u = ot(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (Za(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Ot();
        if (h || p instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (xr(a.issues, f, t), u || (u = ot(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          xr(a.issues, f, t), u || (u = ot(a, f));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (ot(a))
        return a.aborted = !0, a;
      const u = o(c, s, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new Ot();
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
          throw new Ot();
        return l.then((u) => o(u, s, c));
      }
      return o(l, s, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Co(this, "~standard", Wo(this));
  },
  set "~standard"(t) {
    bt(this, "~standard", t);
  }
}), Go = (t, e) => t.issues.length ? { issues: t.issues.map((n) => vt(n, e, rt())) } : { value: t.value };
async function sl(t, e) {
  const n = { async: !0 };
  return Go(await t._zod.run({ value: e, issues: [] }, n), n);
}
function Wo(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const r = t._zod.run({ value: e, issues: [] }, n);
        if (!(r instanceof Promise))
          return Go(r, n);
      } catch {
      }
      return sl(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Yr = /* @__PURE__ */ O("$ZodString", (t, e) => {
  pe.init(t, e), t._zod.pattern = e.pattern ?? Lc, t._zod.parse = (n, r) => {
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
}), de = /* @__PURE__ */ O("$ZodStringFormat", (t, e) => {
  qn.init(t, e), Yr.init(t, e);
}), ol = /* @__PURE__ */ O("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = $c), de.init(t, e);
}), il = /* @__PURE__ */ O("$ZodUUID", (t, e) => {
  if (e.version) {
    const r = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    }[e.version];
    if (r === void 0)
      throw new Error(`Invalid UUID version: "${e.version}"`);
    e.pattern ?? (e.pattern = ms(r));
  } else
    e.pattern ?? (e.pattern = ms());
  de.init(t, e);
}), al = /* @__PURE__ */ O("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = _c), de.init(t, e);
}), Ho = 1, Zn = 2;
function Bo(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function cl(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Bo(t) || Zn : ll(t, e);
}
function ll(t, e) {
  if (!e.normalize && e.protocol?.source === Ac.source && !/^https?:\/\//i.test(t))
    return Ho;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? Zn;
    }
    return new URL(t);
  } catch {
    return Zn;
  }
}
const ul = /[\t\n\r]/g;
function gs(t) {
  return t.replace(ul, "");
}
function hl(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function dl(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const fl = /* @__PURE__ */ O("$ZodURL", (t, e) => {
  de.init(t, e), t._zod.check = (n) => {
    try {
      const r = n.value.trim(), s = cl(r, e);
      if (s === Ho) {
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
      if (s === Zn) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (s === !0) {
        n.value = gs(r);
        return;
      }
      e.hostname && !hl(s, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !dl(s, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? s.href : gs(r);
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
}), pl = /* @__PURE__ */ O("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = Sc()), de.init(t, e);
}), ml = /* @__PURE__ */ O("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? wc : xc(e.length)), de.init(t, e);
}), gl = /* @__PURE__ */ O("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = mc), de.init(t, e);
}), vl = /* @__PURE__ */ O("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = gc), de.init(t, e);
}), bl = /* @__PURE__ */ O("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = vc), de.init(t, e);
}), yl = /* @__PURE__ */ O("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = bc), de.init(t, e);
}), wl = /* @__PURE__ */ O("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = yc), de.init(t, e);
}), xl = /* @__PURE__ */ O("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = Nc(e)), de.init(t, e);
}), kl = /* @__PURE__ */ O("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Cc), de.init(t, e);
}), $l = /* @__PURE__ */ O("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = Zc(e)), de.init(t, e);
}), _l = /* @__PURE__ */ O("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = kc), de.init(t, e);
}), Ml = /* @__PURE__ */ O("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = zc), de.init(t, e);
}), Sl = /^[0-9a-fA-F:.]+$/;
function Vo(t) {
  return Sl.test(t) ? Bo(`http://[${t}]`) : !1;
}
const zl = /* @__PURE__ */ O("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Oc), de.init(t, e), t._zod.check = (n) => {
    Vo(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Ol = /* @__PURE__ */ O("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = Ec), de.init(t, e);
});
function El(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, r] = e;
  if (!r)
    return !1;
  const s = Number(r);
  return `${s}` !== r || s < 0 || s > 128 ? !1 : Vo(n);
}
const Tl = /* @__PURE__ */ O("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = Tc), de.init(t, e), t._zod.check = (n) => {
    El(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Jo(t) {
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
const Ko = /^[0-9a-zA-Z+/]*={0,2}$/, Pl = /* @__PURE__ */ O("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = Ko), de.init(t, e), t._zod.check = (n) => {
    Jo(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Xr = /^[A-Za-z0-9_-]*$/;
function Il(t) {
  if (!Xr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (r) => r === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Jo(n);
}
const Al = /* @__PURE__ */ O("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Xr), de.init(t, e), t._zod.check = (n) => {
    Il(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Rl = /* @__PURE__ */ O("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = Rc), de.init(t, e);
});
function jl(t, e = null) {
  try {
    const n = t.split(".");
    if (n.length !== 3)
      return !1;
    const [r] = n;
    if (!r)
      return !1;
    const s = JSON.parse(atob(r));
    return !("typ" in s && s?.typ !== "JWT" || !s.alg || e && (!("alg" in s) || s.alg !== e));
  } catch {
    return !1;
  }
}
const Cl = /* @__PURE__ */ O("$ZodJWT", (t, e) => {
  de.init(t, e), t._zod.check = (n) => {
    jl(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), qo = /* @__PURE__ */ O("$ZodNumber", (t, e) => {
  pe.init(t, e), t._zod.pattern = Kr, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = Number(n.value);
      } catch {
      }
    const s = n.value;
    if (typeof s == "number" && !Number.isNaN(s) && Number.isFinite(s))
      return n;
    const o = typeof s == "number" ? Number.isNaN(s) ? "NaN" : Number.isFinite(s) ? void 0 : String(s) : void 0;
    return n.issues.push({
      expected: "number",
      code: "invalid_type",
      input: s,
      inst: t,
      ...o ? { received: o } : {}
    }), n;
  };
}), Zl = /* @__PURE__ */ O("$ZodNumberFormat", (t, e) => {
  Hc.init(t, e), qo.init(t, e);
}), Nl = /* @__PURE__ */ O("$ZodBoolean", (t, e) => {
  pe.init(t, e), t._zod.pattern = Fc, t._zod.parse = (n, r) => {
    if (e.coerce)
      try {
        n.value = !!n.value;
      } catch {
      }
    const s = n.value;
    return typeof s == "boolean" || n.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: s,
      inst: t
    }), n;
  };
}), Ll = /* @__PURE__ */ O("$ZodUnknown", (t, e) => {
  pe.init(t, e), t._zod.parse = (n) => n;
}), Dl = /* @__PURE__ */ O("$ZodNever", (t, e) => {
  pe.init(t, e), t._zod.parse = (n, r) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Fl(t, e) {
  const n = hs(t._zod.def.checks);
  if (!n.length)
    return;
  const r = Math.min(...n.map((o) => o[0])), s = t._zod.parse;
  t._zod.parse = (o, i) => {
    const a = e(o.value);
    if (a > r && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of hs(t._zod.def.checks))
        if (a > c && l._zod.def.when(o)) {
          const u = o.issues.length;
          return l._zod.check(o), o.issues[u].continue = !1, xr(o.issues, u, t), o;
        }
    }
    return s(o, i);
  };
}
const Ul = (t) => Array.isArray(t) ? t.length : -1;
function vs(t, e, n) {
  t.issues.length && e.issues.push(...Zt(n, t.issues)), e.value[n] = t.value;
}
const Gl = /* @__PURE__ */ O("$ZodArray", (t, e) => {
  pe.init(t, e);
  const n = Je.memoizer;
  n?.attach(t), t._zod.parse = (r, s) => {
    const o = r.value;
    if (!Array.isArray(o))
      return r.issues.push({
        expected: "array",
        code: "invalid_type",
        input: o,
        inst: t
      }), r;
    r.value = n ? n.alloc(t, r, Array(o.length), s) : Array(o.length);
    const i = [], a = s?.abortEarly;
    for (let c = 0; c < o.length; c++) {
      const l = o[c], u = e.element._zod.run({
        value: l,
        issues: []
      }, s);
      if (u instanceof Promise)
        i.push(u.then((h) => vs(h, r, c)));
      else if (vs(u, r, c), a && u.issues.length !== 0 && ot(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => r) : r;
  }, Fl(t, Ul);
});
function Nn(t, e, n, r, s, o) {
  const i = n in r, a = o === "optional";
  if (!(!i && a && s === "optional")) {
    if (t.issues.length) {
      if (s !== void 0 && a && !i)
        return;
      e.issues.push(...Zt(n, t.issues));
    }
    if (!i && s === void 0) {
      t.issues.length || e.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    t.value === void 0 ? (i || s === "defaulted" && !a) && (e.value[n] = void 0) : e.value[n] = t.value;
  }
}
const Wl = [];
function Yo(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), r = n.length ? n : Wl, s = r.length ? [...e, ...r] : e;
  for (const i of s)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const o = Ea(t.shape);
  return {
    ...t,
    allKeys: s,
    symbolKeys: r,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(e),
    numKeys: e.length,
    optionalKeys: new Set(o)
  };
}
function Xo(t, e, n, r, s, o, i) {
  const a = [], c = s.keySet, l = s.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (ot(n, f))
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
    const g = l.run({ value: e[p], issues: [] }, r);
    g instanceof Promise ? t.push(g.then((x) => Nn(x, n, p, e, h, d))) : Nn(g, n, p, e, h, d);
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
const Hl = /* @__PURE__ */ O("$ZodObject", (t, e) => {
  pe.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), r = n?.get ? n.get.raw : e.shape ?? {};
  if (r) {
    const l = () => {
      const u = { ...r };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = r, Object.defineProperty(e, "shape", { get: l });
  }
  const s = Fr(() => Yo(e));
  ae(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const f = u[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(h, d) || kt(h, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          h[d].add(p);
        f.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const o = jn, i = e.catchall;
  let a;
  const c = Je.memoizer;
  c?.attach(t), t._zod.parse = (l, u) => {
    a ?? (a = s.value);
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
    let g = l.issues.length;
    for (const x of a.allKeys) {
      if (p && l.issues.length !== g) {
        if (ot(l, g))
          break;
        g = l.issues.length;
      }
      if (x === "__proto__")
        continue;
      const v = f[x], k = v._zod.optin, _ = v._zod.optout, b = v._zod.run({ value: h[x], issues: [] }, u);
      b instanceof Promise ? d.push(b.then((y) => Nn(y, l, x, h, k, _))) : Nn(b, l, x, h, k, _);
    }
    return i ? Xo(d, h, l, u, s.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Bl = /* @__PURE__ */ O("$ZodObjectJIT", (t, e) => {
  Hl.init(t, e);
  const n = t._zod.parse, r = Fr(() => Yo(e)), s = Je.memoizer, o = (f) => {
    const p = r.value, g = p.symbolKeys, x = new nl(["payload", "ctx"], { shape: f, inst: t, memo: s, syms: g }), v = (y) => `shape[${y}]._zod.run({ value: input[${y}], issues: [] }, ctx)`, k = (y, w) => `
          let ${y}_ab = false;
          for (let i = 0; i < ${y}.issues.length; i++) {
            const iss = ${y}.issues[i];
            iss.path = iss.path ? [${w}, ...iss.path] : [${w}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${y}_ab = true;
          }
          if (${y}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    x.write("const input = payload.value;");
    const _ = /* @__PURE__ */ Object.create(null);
    let b = 0;
    for (const y of p.allKeys)
      _[y] = `key_${b++}`;
    x.write(s ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const y of p.allKeys) {
      if (y === "__proto__")
        continue;
      const w = _[y], E = typeof y == "symbol" ? `syms[${g.indexOf(y)}]` : Ma(y), M = `${E} in input`, j = f[y], N = j?._zod?.optin, W = N !== void 0, te = j?._zod?.optout === "optional";
      if (x.write(`const ${w} = ${v(E)};`), W && te) {
        const B = N === "optional" ? `${w}_present` : `${w}.value !== undefined || ${w}_present`;
        x.write(`
        const ${w}_present = ${M};
        if (!${w}.issues.length || ${w}_present) {
          if (${w}.issues.length) {${k(w, E)}
          }

          if (${B}) {
            newResult[${E}] = ${w}.value;
          }
        }

      `);
      } else W ? (x.write(`
        if (${w}.issues.length) {${k(w, E)}
        }
      `), N === "defaulted" ? x.write(`newResult[${E}] = ${w}.value;`) : x.write(`
        if (${w}.value !== undefined || ${M}) {
          newResult[${E}] = ${w}.value;
        }
      `)) : x.write(`
        const ${w}_present = ${M};
        if (${w}.issues.length) {${k(w, E)}
        }
        if (!${w}_present && !${w}.issues.length) {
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

        if (${w}_present) {
          newResult[${E}] = ${w}.value;
        }

      `);
    }
    return x.write("payload.value = newResult;"), x.write("return payload;"), x.compile();
  };
  let i;
  const a = jn, c = !Je.jitless, u = c && za.value, h = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = r.value);
    const g = f.value;
    return a(g) ? c && u && p?.async === !1 && p.jitless !== !0 ? (i || (i = o(e.shape)), f = i(f, p), h ? Xo([], g, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: g,
      inst: t
    }), f);
  };
});
function bs(t, e, n, r) {
  for (const o of t)
    if (o.issues.length === 0)
      return e.value = o.value, e;
  const s = t.filter((o) => !ot(o));
  return s.length === 1 ? (e.value = s[0].value, s[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((o) => o.issues.map((i) => vt(i, r, rt())))
  }), e);
}
const Vl = /* @__PURE__ */ O("$ZodUnion", (t, e) => {
  pe.init(t, e), ae(t, "optin", (r) => r.def.options.some((s) => s._zod.optin === "defaulted") ? "defaulted" : r.def.options.some((s) => s._zod.optin !== void 0) ? "optional" : void 0), ae(t, "optout", (r) => r.def.options.some((s) => s._zod.optout === "optional") ? "optional" : void 0), ae(t, "values", (r) => {
    if (r.def.options.every((s) => s._zod.values))
      return new Set(r.def.options.flatMap((s) => Array.from(s._zod.values)));
  }), ae(t, "pattern", (r) => {
    if (r.def.options.every((s) => s._zod.pattern)) {
      const s = r.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${s.map((o) => Ur(o.source)).join("|")})$`);
    }
  });
  const n = e.options.length === 1 ? e.options[0]._zod.run : null;
  t._zod.parse = (r, s) => {
    if (n)
      return n(r, s);
    let o = !1;
    const i = [];
    for (const a of e.options) {
      const c = a._zod.run({
        value: r.value,
        issues: []
      }, s);
      if (c instanceof Promise)
        i.push(c), o = !0;
      else {
        if (c.issues.length === 0)
          return c;
        i.push(c);
      }
    }
    return o ? Promise.all(i).then((a) => bs(a, r, t, s)) : bs(i, r, t, s);
  };
}), Jl = /* @__PURE__ */ O("$ZodIntersection", (t, e) => {
  pe.init(t, e), t._zod.parse = (n, r) => {
    const s = n.value, o = e.left._zod.run({ value: s, issues: [] }, r), i = e.right._zod.run({ value: s, issues: [] }, r);
    return o instanceof Promise || i instanceof Promise ? Promise.all([o, i]).then(([c, l]) => ys(n, c, l)) : ys(n, o, i);
  };
});
function $r(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (Lt(t) && Lt(e)) {
    const n = Object.keys(e), r = Object.keys(t).filter((o) => n.indexOf(o) !== -1), s = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(s, "__proto__") && delete s.__proto__;
    for (const o of r) {
      if (o === "__proto__")
        continue;
      const i = $r(t[o], e[o]);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [o, ...i.mergeErrorPath]
        };
      s[o] = i.data;
    }
    return { valid: !0, data: s };
  }
  if (Array.isArray(t) && Array.isArray(e)) {
    if (t.length !== e.length)
      return { valid: !1, mergeErrorPath: [] };
    const n = [];
    for (let r = 0; r < t.length; r++) {
      const s = t[r], o = e[r], i = $r(s, o);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [r, ...i.mergeErrorPath]
        };
      n.push(i.data);
    }
    return { valid: !0, data: n };
  }
  return { valid: !1, mergeErrorPath: [] };
}
function ys(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  let s;
  const o = /* @__PURE__ */ new Map(), i = (l, u) => {
    let h;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      s ?? (s = l), h = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const d = String(l.path[0]);
      o.has(d) || o.set(d, l), h = [d];
    } else
      return !1;
    for (const d of h)
      r.has(d) || r.set(d, {}), r.get(d)[u] = !0;
    return !0;
  };
  for (const l of e.issues)
    i(l, "l") || t.issues.push(l);
  for (const l of n.issues)
    i(l, "r") || t.issues.push(l);
  const a = [...r].filter(([, l]) => l.l && l.r).map(([l]) => l);
  if (a.length) {
    const l = s ? a.filter((u) => s.keys.includes(u)) : [];
    l.length && t.issues.push({ ...s, keys: l });
    for (const u of a)
      !l.includes(u) && o.has(u) && t.issues.push(o.get(u));
  }
  const c = $r(e.value, n.value);
  if (!c.valid) {
    if (ot(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Kl = /* @__PURE__ */ O("$ZodRecord", (t, e) => {
  pe.init(t, e);
  const n = Je.memoizer;
  n?.attach(t), t._zod.parse = (r, s) => {
    const o = r.value;
    if (!Lt(o))
      return r.issues.push({
        expected: "record",
        code: "invalid_type",
        input: o,
        inst: t
      }), r;
    const i = [], a = e.keyType._zod.values;
    if (a && !e.partial) {
      r.value = n ? n.alloc(t, r, {}, s) : {};
      const c = /* @__PURE__ */ new Set();
      for (const u of a)
        if (typeof u == "string" || typeof u == "number" || typeof u == "symbol") {
          if (c.add(typeof u == "number" ? u.toString() : u), u === "__proto__")
            continue;
          const h = e.keyType._zod.run({ value: u, issues: [] }, s);
          if (h instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (h.issues.length) {
            r.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: h.issues.map((p) => vt(p, s, rt())),
              input: u,
              path: [u],
              inst: t
            });
            continue;
          }
          const d = h.value;
          if (d === "__proto__")
            continue;
          const f = e.valueType._zod.run({ value: o[u], issues: [] }, s);
          f instanceof Promise ? i.push(f.then((p) => {
            p.issues.length && r.issues.push(...Zt(u, p.issues)), r.value[d] = p.value;
          })) : (f.issues.length && r.issues.push(...Zt(u, f.issues)), r.value[d] = f.value);
        }
      let l;
      for (const u in o)
        if (!c.has(u))
          if (e.mode === "loose") {
            if (u === "__proto__")
              continue;
            r.value[u] = o[u];
          } else
            l = l ?? [], l.push(u);
      l && l.length > 0 && r.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: l,
        continue: !0
      });
    } else {
      r.value = n ? n.alloc(t, r, {}, s) : {};
      let c;
      for (const l of Reflect.ownKeys(o)) {
        if (l === "__proto__" || !Object.prototype.propertyIsEnumerable.call(o, l))
          continue;
        let u = e.keyType._zod.run({ value: l, issues: [] }, s);
        if (u instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof l == "string" && Kr.test(l) && u.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, s);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (u = p);
        }
        if (u.issues.length) {
          e.mode === "loose" ? r.value[l] = o[l] : a ? (c = c ?? [], c.push(l)) : r.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((p) => vt(p, s, rt())),
            input: l,
            path: [l],
            inst: t
          });
          continue;
        }
        const d = u.value;
        if (d === "__proto__")
          continue;
        const f = e.valueType._zod.run({ value: o[l], issues: [] }, s);
        f instanceof Promise ? i.push(f.then((p) => {
          p.issues.length && r.issues.push(...Zt(l, p.issues)), r.value[d] = p.value;
        })) : (f.issues.length && r.issues.push(...Zt(l, f.issues)), r.value[d] = f.value);
      }
      c && c.length > 0 && r.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: c,
        continue: !0
      });
    }
    return i.length ? Promise.all(i).then(() => r) : r;
  };
}), ql = /* @__PURE__ */ O("$ZodEnum", (t, e) => {
  pe.init(t, e);
  const n = yr(e.entries), r = new Set(n);
  t._zod.values = r, ae(t, "pattern", (s) => {
    const o = yr(s.def.entries).filter((i) => Oa.has(typeof i));
    return new RegExp(o.length ? `^(${o.map((i) => Dt(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const i = s.value;
    return r.has(i) || s.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), s;
  };
}), Yl = /* @__PURE__ */ O("$ZodLiteral", (t, e) => {
  pe.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ae(t, "pattern", (r) => {
    const s = r.def.values;
    return new RegExp(s.length ? `^(${s.map((o) => typeof o == "string" ? Dt(o) : o ? Dt(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (r, s) => {
    const o = r.value;
    return n.has(o) || r.issues.push({
      code: "invalid_value",
      values: e.values,
      input: o,
      inst: t
    }), r;
  };
}), Xl = /* @__PURE__ */ O("$ZodTransform", (t, e) => {
  pe.init(t, e), t._zod.optin = "optional", Je.memoizer?.guard(t), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new No(t.constructor.name);
    const s = e.transform(n.value, n);
    if (r.async)
      return (s instanceof Promise ? s : Promise.resolve(s)).then((i) => (n.value = i, n));
    if (s instanceof Promise)
      throw new Ot();
    return n.value = s, n;
  };
});
function ws(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Qo = /* @__PURE__ */ O("$ZodOptional", (t, e) => {
  pe.init(t, e), ae(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ae(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? /* @__PURE__ */ new Set([...r, void 0]) : void 0;
  }), ae(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${Ur(r.source)})?$`) : void 0;
  }), t._zod.parse = (n, r) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const s = e.innerType._zod.run({ value: n.value, issues: [] }, r);
      return s instanceof Promise ? s.then((o) => ws(n, o)) : ws(n, s);
    }
    return e.innerType._zod.run(n, r);
  };
}), Ql = /* @__PURE__ */ O("$ZodExactOptional", (t, e) => {
  Qo.init(t, e), ae(t, "values", (n) => n.def.innerType._zod.values), ae(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, r) => e.innerType._zod.run(n, r);
}), eu = /* @__PURE__ */ O("$ZodNullable", (t, e) => {
  pe.init(t, e), ae(t, "optin", (n) => n.def.innerType._zod.optin), ae(t, "optout", (n) => n.def.innerType._zod.optout), ae(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${Ur(r.source)}|null)$`) : void 0;
  }), ae(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, r) => n.value === null ? n : e.innerType._zod.run(n, r);
}), tu = /* @__PURE__ */ O("$ZodDefault", (t, e) => {
  pe.init(t, e), t._zod.optin = "defaulted", ae(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => xs(o, e)) : xs(s, e);
  };
});
function xs(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const nu = /* @__PURE__ */ O("$ZodPrefault", (t, e) => {
  pe.init(t, e), t._zod.optin = "defaulted", ae(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => (r.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, r));
}), ru = /* @__PURE__ */ O("$ZodNonOptional", (t, e) => {
  pe.init(t, e), ae(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? new Set([...r].filter((s) => s !== void 0)) : void 0;
  }), t._zod.parse = (n, r) => {
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => ks(o, t)) : ks(s, t);
  };
});
function ks(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function $s(t, e, n, r) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((s) => vt(s, r, rt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const su = /* @__PURE__ */ O("$ZodCatch", (t, e) => {
  pe.init(t, e), ae(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ae(t, "optout", (n) => n.def.innerType._zod.optout), ae(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const s = e.innerType._zod.run({ value: n.value, issues: [] }, r);
    return s instanceof Promise ? s.then((o) => $s(n, o, e, r)) : $s(n, s, e, r);
  };
}), ou = /* @__PURE__ */ O("$ZodPipe", (t, e) => {
  pe.init(t, e), ae(t, "values", (n) => n.def.in._zod.values), ae(t, "optin", (n) => n.def.in._zod.optin), ae(t, "optout", (n) => n.def.out._zod.optout), ae(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, r) => {
    if (r.direction === "backward") {
      const o = e.out._zod.run(n, r);
      return o instanceof Promise ? o.then((i) => gn(i, e.in, r)) : gn(o, e.in, r);
    }
    const s = e.in._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => gn(o, e.out, r)) : gn(s, e.out, r);
  };
});
function gn(t, e, n) {
  return t.issues.some((r) => r.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const iu = /* @__PURE__ */ O("$ZodReadonly", (t, e) => {
  pe.init(t, e), ae(t, "propValues", (n) => n.def.innerType._zod.propValues), ae(t, "values", (n) => n.def.innerType._zod.values), ae(t, "optin", (n) => n.def.innerType?._zod?.optin), ae(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then(_s) : _s(s);
  };
});
function _s(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const au = /* @__PURE__ */ O("$ZodCustom", (t, e) => {
  Ze.init(t, e), pe.init(t, e), t._zod.parse = (n, r) => n, t._zod.check = (n) => {
    const r = n.value, s = e.fn(r);
    if (s instanceof Promise)
      return s.then((o) => Ms(o, n, r, t));
    Ms(s, n, r, t);
  };
});
function Ms(t, e, n, r) {
  if (!t) {
    const s = {
      code: "custom",
      input: n,
      inst: r,
      // incorporates params.error into issue reporting
      path: [...r._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !r._zod.def.abort
      // params: inst._zod.def.params,
    };
    r._zod.def.params && (s.params = r._zod.def.params), e.issues.push(ln(s));
  }
}
class cu extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const _r = "~memo", Ss = [];
function ei(t) {
  return t !== null && typeof t == "object";
}
function ir(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const ti = /* @__PURE__ */ new WeakMap(), Yt = 0, En = 1, tn = 2;
function Tn(t, e, n) {
  const r = ti.get(t);
  if (r !== void 0)
    return r ? tn : Yt;
  if (e.has(t))
    return tn;
  e.add(t);
  let s = Yt;
  const o = (u) => {
    if (s !== tn && u?._zod) {
      const h = Tn(u, e);
      h > s && (s = h);
    }
  }, i = (u, h) => {
    let d = Yt;
    for (const f of Reflect.ownKeys(u)) {
      const p = Object.getOwnPropertyDescriptor(u, f);
      if (!p.enumerable)
        continue;
      const g = p.get ? En : p.value?._zod ? Tn(p.value, e) : Yt;
      g > d && (d = g);
    }
    return d;
  }, a = (u) => {
    u > s && (s = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = Oo(c);
      a(u ? i(u) : En), o(c.catchall);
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
      a(u ? Tn(u, e) : En);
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
  return e.delete(t), lu(t, s);
}
function lu(t, e) {
  return e !== En && ti.set(t, e === tn), e;
}
function uu(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let vn;
const bn = [], hu = {
  alloc(t, e, n) {
    const r = vn;
    if (!r)
      return n;
    vn = void 0;
    const s = { value: n, issues: null };
    return r.set(e.value, s), bn.push(s), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, r = (s, o) => {
        if (o.direction !== "backward" && fu(o, s.value))
          throw new cu();
        return n(s, o);
      };
      t._zod.parse = r, t._zod.run === n && (t._zod.run = r);
    });
  },
  attach(t) {
    var e;
    let n, r = !1, s, o;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const i = t._zod.parse, a = (c, l) => {
        if (n === void 0) {
          const v = Tn(t, /* @__PURE__ */ new Set());
          if (v === Yt)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          v === tn || r ? n = !0 : r = !0;
        }
        const u = c.value;
        if (!ei(u))
          return i(c, l);
        let h = l[_r];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[_r] = h);
        let d;
        s === l ? d = o : (d = uu(h, t), s = l, o = d);
        const f = d.get(u);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...ir(f.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(f.value)), c;
        vn = d;
        const p = bn.length, g = i(c, l);
        vn = void 0;
        const x = bn.length > p ? bn.pop() : void 0;
        return g instanceof Promise ? g.then((v) => (x && (x.issues = v.issues.length ? ir(v.issues) : Ss), v)) : (x && (x.issues = g.issues.length ? ir(g.issues) : Ss), g);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function du() {
  return hu;
}
function fu(t, e) {
  const n = t[_r]?.backEdges;
  return n !== void 0 && ei(e) && n.has(e);
}
const pu = () => {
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
  }, r = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  function s(o, i) {
    return o === "number" && typeof i == "number" && !Number.isFinite(i) ? String(i) : r[o] ?? o;
  }
  return (o) => {
    switch (o.code) {
      case "invalid_type": {
        const i = s(o.expected), a = La(o.input), c = s(a, o.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return o.values.length === 1 ? `Invalid input: expected ${Ao(o.values[0])}` : `Invalid option: expected one of ${ls(o.values, "|")}`;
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
        return `Unrecognized key${o.keys.length > 1 ? "s" : ""}: ${ls(o.keys, ", ")}`;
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
function mu() {
  return {
    localeError: pu()
  };
}
var zs;
class gu {
  constructor() {
    this._map = /* @__PURE__ */ new WeakMap(), this._idmap = /* @__PURE__ */ new Map();
  }
  add(e, ...n) {
    const r = n[0];
    return this._map.set(e, r), r && typeof r == "object" && "id" in r && this._idmap.set(r.id, e), this;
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
      const r = { ...this.get(n) ?? {} };
      delete r.id;
      const s = { ...r, ...this._map.get(e) };
      return Object.keys(s).length ? s : void 0;
    }
    return this._map.get(e);
  }
  has(e) {
    return this._map.has(e);
  }
}
function vu() {
  return new gu();
}
(zs = globalThis).__zod_globalRegistry ?? (zs.__zod_globalRegistry = vu());
const Xt = globalThis.__zod_globalRegistry;
function ni(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function bu(t, e) {
  return new t(ni({ type: "string", ...V(e) }));
}
// @__NO_SIDE_EFFECTS__
function yu(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wu(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ku(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $u(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _u(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mu(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Su(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zu(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ou(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eu(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Tu(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Pu(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Iu(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Au(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ru(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ju(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Cu(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zu(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Nu(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lu(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Du(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Fu(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uu(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gu(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Wu(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hu(t, e) {
  return new t(ni({ type: "number", checks: [], ...V(e) }));
}
// @__NO_SIDE_EFFECTS__
function Bu(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Vu(t, e) {
  return new t({
    type: "boolean",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ju(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Ku(t, e) {
  return new t({
    type: "never",
    ...V(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Os(t, e) {
  return new Fo({
    check: "less_than",
    ...V(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function ar(t, e) {
  return new Fo({
    check: "less_than",
    ...V(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Es(t, e) {
  return new Uo({
    check: "greater_than",
    ...V(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function cr(t, e) {
  return new Uo({
    check: "greater_than",
    ...V(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ts(t, e) {
  return new Wc({
    check: "multiple_of",
    ...V(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function ri(t, e) {
  return new Bc({
    check: "max_length",
    ...V(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ln(t, e) {
  return new Vc({
    check: "min_length",
    ...V(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function si(t, e) {
  return new Jc({
    check: "length_equals",
    ...V(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function qu(t, e) {
  return new Kc({
    check: "string_format",
    format: "regex",
    ...V(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Yu(t) {
  return new qc({
    check: "string_format",
    format: "lowercase",
    ...V(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Xu(t) {
  return new Yc({
    check: "string_format",
    format: "uppercase",
    ...V(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Qu(t, e) {
  return new Xc({
    check: "string_format",
    format: "includes",
    ...V(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function eh(t, e) {
  return new Qc({
    check: "string_format",
    format: "starts_with",
    ...V(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function th(t, e) {
  return new el({
    check: "string_format",
    format: "ends_with",
    ...V(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ht(t) {
  return new tl({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function nh(t) {
  return /* @__PURE__ */ Ht((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function rh() {
  return /* @__PURE__ */ Ht((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function sh() {
  return /* @__PURE__ */ Ht((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function oh() {
  return /* @__PURE__ */ Ht((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function ih() {
  return /* @__PURE__ */ Ht((t) => Sa(t));
}
// @__NO_SIDE_EFFECTS__
function ah(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...V(n)
  });
}
// @__NO_SIDE_EFFECTS__
function ch(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...V(n)
  });
}
// @__NO_SIDE_EFFECTS__
function lh(t, e) {
  const n = /* @__PURE__ */ uh((r) => (r.addIssue = (s) => {
    if (typeof s == "string")
      r.issues.push(ln(s, r.value, n._zod.def));
    else {
      const o = s;
      o.fatal && (o.continue = !1), o.code ?? (o.code = "custom"), "input" in o || (o.input = r.value), o.inst ?? (o.inst = n), o.continue ?? (o.continue = !n._zod.def.abort), r.issues.push(ln(o));
    }
  }, t(r.value, r)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function uh(t, e) {
  const n = new Ze({
    check: "custom",
    ...V(e)
  });
  return n._zod.check = t, n;
}
function nn(t, ...e) {
  for (const n of e)
    for (const r of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, r) && kt(t, r, n[r]);
  return t;
}
function oi(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? Xt,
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
function yt(t, e, n, r, s) {
  const o = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: r.path, message: s }) : e.unrepresentable;
  if (o === "any")
    return !1;
  if (o === void 0 || o === "throw")
    throw new Error(s);
  return Object.assign(n, o), !0;
}
function $e(t, e, n = { path: [], schemaPath: [] }) {
  var r;
  const s = t._zod.def, o = e.seen.get(t);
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
      const d = i.schema, f = e.processors[s.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${s.type}`);
      f(t, e, d, u);
    }
    const h = t._zod.parent;
    h && (i.ref || (i.ref = h), $e(h, e, u), e.seen.get(h).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && nn(i.schema, c), e.io === "input" && Ie(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((r = i.schema).default ?? (r.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function Ps(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function ii(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (t.external && t.sharedDefsExtractedFor === t.external)
    return;
  const r = /* @__PURE__ */ new Map();
  for (const i of t.seen.entries()) {
    const a = t.metadataRegistry.get(i[0])?.id;
    if (a) {
      const c = r.get(a);
      if (c && c !== i[0])
        throw new Error(`Duplicate schema id "${a}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      r.set(a, i[0]);
    }
  }
  const s = (i) => {
    const a = t.target === "draft-2020-12" ? "$defs" : "definitions";
    if (t.external) {
      const h = t.external.registry.get(i[0])?.id, d = t.external.uri ?? ((p) => p);
      if (h)
        return { ref: d(h) };
      const f = i[1].defId ?? i[1].schema.id ?? `schema${t.counter++}`;
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Ps(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + Ps(u) };
  }, o = (i) => {
    if (i[1].schema.$ref)
      return;
    const a = i[1], { ref: c, defId: l } = s(i);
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
function ai(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const r of e) {
    if (!r || typeof r != "object")
      return;
    ai(r);
    const s = Object.keys(r);
    if (s.length !== 1 || s[0] !== "type")
      return;
    const o = r.type;
    for (const i of Array.isArray(o) ? o : [o]) {
      if (typeof i != "string")
        return;
      n.includes(i) || n.push(i);
    }
  }
  delete t.anyOf, t.type = n.length === 1 ? n[0] : n;
}
const ci = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Is = ["oneOf", "anyOf"];
function As(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function Mr(t) {
  const e = [];
  for (const o of t) {
    if (typeof o != "object" || o.type !== "object")
      return null;
    for (const i in o)
      if (!ci.has(i))
        return null;
    e.push(o);
  }
  const n = {}, r = /* @__PURE__ */ new Set();
  for (const o of e) {
    for (const i in o.properties) {
      if (Object.prototype.hasOwnProperty.call(n, i))
        continue;
      const a = [];
      for (const l of e) {
        const u = l.properties?.[i] ?? As(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : Mr(a) ?? { allOf: a };
      kt(n, i, c);
    }
    for (const i of o.required ?? [])
      r.add(i);
  }
  const s = { type: "object", properties: n };
  if (r.size && (s.required = [...r]), e.every((o) => o.additionalProperties === !1))
    s.additionalProperties = !1;
  else {
    const o = [];
    for (const i of e) {
      const a = As(i);
      a && !o.some((c) => JSON.stringify(c) === JSON.stringify(a)) && o.push(a);
    }
    o.length === 1 ? s.additionalProperties = o[0] : o.length > 1 && (s.additionalProperties = { allOf: o });
  }
  return s;
}
function hh(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const s of ci)
    if (s in t)
      return;
  const n = e.filter((s) => Is.some((o) => Array.isArray(s[o])));
  let r = null;
  if (!n.length)
    r = Mr(e);
  else {
    const s = n[0], o = Is.find((c) => Array.isArray(s[c]));
    if (Object.keys(s).length !== 1)
      return;
    const i = e.filter((c) => c !== s), a = s[o].map((c) => Mr([...i, c]));
    if (a.some((c) => !c))
      return;
    r = { [o]: a };
  }
  r && (delete t.allOf, nn(t, r));
}
function li(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const r = (a) => {
    const c = t.seen.get(a);
    if (c.ref === null)
      return;
    const l = c.def ?? c.schema, u = { ...l }, h = c.ref;
    if (c.ref = null, h) {
      r(h);
      const f = t.seen.get(h), p = f.schema;
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : nn(l, p), nn(l, u), a._zod.parent === h)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in u || delete l[x];
      if (p.$ref && f.def)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in f.def && JSON.stringify(l[x]) === JSON.stringify(f.def[x]) && delete l[x];
    }
    const d = a._zod.parent;
    if (d && d !== h) {
      r(d);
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
      r(a[0]);
    if (t.target !== "openapi-3.0")
      for (const a of t.seen.entries())
        ai(a[1].def ?? a[1].schema);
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
          hh(l);
    }
  }
  const s = {};
  if (t.target === "draft-2020-12" ? s.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? s.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? s.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    s.$id = t.external.uri(a);
  }
  nn(s, n.defId ? n.schema : n.def ?? n.schema);
  const o = t.metadataRegistry.get(e)?.id;
  o !== void 0 && s.id === o && delete s.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, kt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? s.$defs = i : s.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(s));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: Dn(e, "input", t.processors),
          output: Dn(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Ie(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const r = t._zod.def;
  if (r.type === "transform")
    return !0;
  if (r.type === "array")
    return Ie(r.element, n);
  if (r.type === "set")
    return Ie(r.valueType, n);
  if (r.type === "lazy")
    return Ie(r.getter(), n);
  if (r.type === "promise" || r.type === "optional" || r.type === "nonoptional" || r.type === "nullable" || r.type === "readonly" || r.type === "default" || r.type === "prefault" || r.type === "catch")
    return Ie(r.innerType, n);
  if (r.type === "intersection")
    return Ie(r.left, n) || Ie(r.right, n);
  if (r.type === "record" || r.type === "map")
    return Ie(r.keyType, n) || Ie(r.valueType, n);
  if (r.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Ie(r.in, n) || Ie(r.out, n);
  if (r.type === "object") {
    for (const s in r.shape)
      if (Ie(r.shape[s], n))
        return !0;
    return !1;
  }
  if (r.type === "union") {
    for (const s of r.options)
      if (Ie(s, n))
        return !0;
    return !1;
  }
  if (r.type === "tuple") {
    for (const s of r.items)
      if (Ie(s, n))
        return !0;
    return !!(r.rest && Ie(r.rest, n));
  }
  return !1;
}
const dh = (t, e = {}) => (n) => {
  const r = oi({ ...n, processors: e });
  return $e(t, r), ii(r, t), li(r, t);
}, Dn = (t, e, n = {}) => (r) => {
  const { libraryOptions: s, target: o } = r ?? {}, i = oi({ ...s ?? {}, target: o, io: e, processors: n });
  return $e(t, i), ii(i, t), li(i, t);
}, Ft = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, Ut = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, Rs = (t, e) => {
  Ft(t, "minimum", e), Ut(t, "maximum", e);
}, ui = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, hi = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, di = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, fi = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, js = (t, e) => Ft(t, "minimum", e.minimum), Cs = (t, e) => Ut(t, "maximum", e.maximum), Zs = (t) => (e, n) => {
  fi(e, n.format);
  const [r, s] = t[n.format];
  Ft(e, "minimum", r), Ut(e, "maximum", s);
}, fh = {
  greater_than: (t, e) => Ft(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => Ut(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => ui(t, e.value),
  number_format: Zs(Ro),
  bigint_format: Zs(Ta),
  min_length: js,
  max_length: Cs,
  length_equals: (t, e) => Rs(t, e.length),
  min_size: js,
  max_size: Cs,
  size_equals: (t, e) => Rs(t, e.size),
  string_format: (t, e) => {
    fi(t, e.format), e.pattern && hi(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => di(t, e.mime)
};
function Ve(t) {
  const e = {}, n = t._zod.def, r = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const o of r)
    fh[o._zod.def.check]?.(e, o._zod.def);
  const s = t._zod.bag;
  s.minimum !== void 0 && Ft(e, "minimum", s.minimum), s.exclusiveMinimum !== void 0 && Ft(e, "exclusiveMinimum", s.exclusiveMinimum), s.maximum !== void 0 && Ut(e, "maximum", s.maximum), s.exclusiveMaximum !== void 0 && Ut(e, "exclusiveMaximum", s.exclusiveMaximum), s.multipleOf !== void 0 && ui(e, s.multipleOf), s.format !== void 0 && (e.format ?? (e.format = s.format), s.format.includes("int") && (e.isInt = !0)), s.mime && di(e, s.mime);
  for (const o of s.patterns ?? [])
    hi(e, o);
  return e;
}
const ph = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, mh = /* @__PURE__ */ new Map([
  [Ko, Pc],
  [Xr, Ic]
]), pi = (t) => mh.get(t) ?? t, gh = (t, e, n, r) => {
  const s = n;
  s.type = "string";
  const { minimum: o, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = Ve(t);
  if (typeof o == "number" && (s.minLength = o), typeof i == "number" && (s.maxLength = i), a && (s.format = ph[a] ?? a, s.format === "" && delete s.format, (a === "time" || u) && delete s.format), l && (s.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(pi);
    h.length === 1 ? s.pattern = h[0].source : h.length > 1 && (s.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, vh = (t, e, n, r) => {
  const s = n, { minimum: o, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = Ve(t);
  s.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (o ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? f ? (s.minimum = l, s.exclusiveMinimum = !0) : s.exclusiveMinimum = l : typeof o == "number" && (s.minimum = o), d ? f ? (s.maximum = c, s.exclusiveMaximum = !0) : s.exclusiveMaximum = c : typeof i == "number" && (s.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const v of a)
      Number.isFinite(v) && v !== 0 ? p.add(Math.abs(v)) : yt(t, e, s, r, `A multipleOf divisor of ${v} cannot be represented in JSON Schema`);
    const [g, ...x] = p;
    g !== void 0 && (s.multipleOf = g), x.length && (s.allOf = [...s.allOf ?? [], ...x.map((v) => ({ multipleOf: v }))]);
  }
}, bh = (t, e, n, r) => {
  n.type = "boolean";
}, yh = (t, e, n, r) => {
  n.not = {};
}, wh = (t, e, n, r) => {
}, xh = (t, e, n, r) => {
  const s = t._zod.def, o = yr(s.entries);
  if (o.length === 0) {
    n.not = {};
    return;
  }
  o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), n.enum = o;
}, kh = (t, e, n, r) => {
  const s = t._zod.def;
  if (s.values.length === 0) {
    n.not = {};
    return;
  }
  const o = [];
  for (const i of s.values)
    if (i === void 0) {
      if (yt(t, e, n, r, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (yt(t, e, n, r, "BigInt literals cannot be represented in JSON Schema"))
        return;
      o.push(Number(i));
    } else
      o.push(i);
  if (o.length !== 0) if (o.length === 1) {
    const i = o[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), o.every((i) => typeof i == "boolean") && (n.type = "boolean"), o.every((i) => i === null) && (n.type = "null"), n.enum = o;
}, $h = (t, e, n, r) => {
  yt(t, e, n, r, "Custom types cannot be represented in JSON Schema");
}, _h = (t, e, n, r) => {
  yt(t, e, n, r, "Transforms cannot be represented in JSON Schema");
}, Mh = (t, e, n, r) => {
  const s = n, o = t._zod.def, { minimum: i, maximum: a } = Ve(t);
  typeof i == "number" && (s.minItems = i), typeof a == "number" && (s.maxItems = a), s.type = "array", s.items = $e(o.element, e, {
    ...r,
    path: [...r.path, "items"]
  });
};
function Fn(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Fn(e.out) : e.type === "catch" ? Fn(e.innerType) : t._zod.optin;
}
const Sh = (t, e, n, r) => {
  const s = n, o = t._zod.def, i = o.shape;
  if (Object.getOwnPropertySymbols(i).length && yt(t, e, s, r, "Symbol keys cannot be represented in JSON Schema"))
    return;
  s.type = "object", s.properties = {};
  for (const l in i)
    kt(s.properties, l, $e(i[l], e, {
      ...r,
      path: [...r.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = o.shape[l];
    (e.io === "input" ? Fn(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (s.required = c), o.catchall?._zod.def.type === "never" ? s.additionalProperties = !1 : o.catchall ? o.catchall && (s.additionalProperties = $e(o.catchall, e, {
    ...r,
    path: [...r.path, "additionalProperties"]
  })) : e.io === "output" && (s.additionalProperties = !1);
}, zh = (t, e, n, r) => {
  const s = t._zod.def, o = s.inclusive === !1, i = s.options.map((a, c) => $e(a, e, {
    ...r,
    path: [...r.path, o ? "oneOf" : "anyOf", c]
  }));
  o ? n.oneOf = i : n.anyOf = i;
}, Oh = (t, e, n, r) => {
  const s = t._zod.def, o = $e(s.left, e, {
    ...r,
    path: [...r.path, "allOf", 0]
  }), i = $e(s.right, e, {
    ...r,
    path: [...r.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(o) ? o.allOf : [o],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function Sr(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const g = Sr(t, p, n);
    return g === p ? e : g;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const g = e[p];
    if (!Array.isArray(g))
      continue;
    const x = g.map((v) => Sr(t, v, n));
    x.some((v, k) => v !== g[k]) && (e = { ...e, [p]: x });
  }
  const r = Array.isArray(e.type) ? e.type : [e.type], s = !r.includes("string") && r.some((p) => p === "number" || p === "integer"), o = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!s && !o?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), s && (f.type = "string", o || (f.pattern = (r.includes("number") ? Kr : Dc).source)), f;
}
const zr = /* @__PURE__ */ new WeakMap();
function Eh(t) {
  const e = /* @__PURE__ */ new Map();
  for (const r of t.seen.values())
    r.def && !e.has(r.schema) && e.set(r.schema, r);
  const n = /* @__PURE__ */ new Map();
  for (const r of zr.get(t) ?? []) {
    const s = t.seen.get(r), o = (s?.def ?? s?.schema)?.propertyNames;
    if (!o || o === !0 || n.has(o))
      continue;
    const i = Sr(e, o, /* @__PURE__ */ new Set());
    i !== o && n.set(o, i);
  }
  if (n.size)
    for (const r of t.seen.values())
      for (const s of [r.schema, r.def]) {
        const o = s && n.get(s.propertyNames);
        o && (s.propertyNames = o);
      }
}
const Th = (t, e, n, r) => {
  const s = n, o = t._zod.def;
  s.type = "object";
  const i = o.keyType, a = Ve(i).patterns;
  if (o.mode === "loose" && a && a.size > 0) {
    const u = $e(o.valueType, e, {
      ...r,
      path: [...r.path, "patternProperties", "*"]
    });
    s.patternProperties = {};
    for (const h of a)
      kt(s.patternProperties, pi(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      s.propertyNames = $e(o.keyType, e, {
        ...r,
        path: [...r.path, "propertyNames"]
      });
      let u = zr.get(e);
      u || (u = [], zr.set(e, u), e.deferred.push(() => Eh(e))), u.push(t);
    }
    s.additionalProperties = $e(o.valueType, e, {
      ...r,
      path: [...r.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && Fn(o.valueType) !== void 0;
  if (c && !o.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (s.required = u.map(String));
  }
}, Ph = (t, e, n, r) => {
  const s = t._zod.def, o = $e(s.innerType, e, r), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = s.innerType, n.nullable = !0) : n.anyOf = [o, { type: "null" }];
}, Ih = (t, e, n, r) => {
  const s = t._zod.def;
  $e(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
}, Qr = /* @__PURE__ */ Symbol();
function mi(t, e, n, r, s) {
  let o = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (o = !0, null));
  return o ? (yt(e, n, r, s, "BigInt defaults cannot be represented in JSON Schema"), Qr) : JSON.parse(i);
}
const Ah = (t, e, n, r) => {
  const s = t._zod.def;
  $e(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
  const i = mi(s.defaultValue, t, e, n, r);
  i !== Qr && (n.default = i);
}, Rh = (t, e, n, r) => {
  const s = t._zod.def;
  $e(s.innerType, e, r);
  const o = e.seen.get(t);
  if (o.ref = s.innerType, e.io !== "input")
    return;
  const i = mi(s.defaultValue, t, e, n, r);
  i !== Qr && (n._prefault = i);
}, jh = (t, e, n, r) => {
  const s = t._zod.def;
  $e(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
  let i;
  try {
    i = s.catchValue(void 0);
  } catch {
    yt(t, e, n, r, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, Ch = (t, e, n, r) => {
  const s = t._zod.def, o = s.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? o ? s.out : s.in : s.out;
  $e(i, e, r);
  const a = e.seen.get(t);
  a.ref = i;
}, Zh = (t, e, n, r) => {
  const s = t._zod.def;
  $e(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType, n.readOnly = !0;
}, gi = (t, e, n, r) => {
  const s = t._zod.def;
  $e(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
}, Ns = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function yn(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    enumerable: !1,
    get() {
      const r = n(this);
      return Object.defineProperty(this, e, { value: r, configurable: !0, writable: !0 }), r;
    },
    set(r) {
      Object.defineProperty(this, e, { value: r, configurable: !0, writable: !0 });
    }
  });
}
const Nh = (t, e) => {
  Xa.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  Ns.has(n) || (Ns.add(n), yn(n, "format", (r) => (s) => tc(r, s)), yn(n, "flatten", (r) => (s) => ec(r, s)), yn(n, "addIssue", (r) => (s) => {
    r.issues.push(s), r.message = JSON.stringify(r.issues, wr, 2);
  }), yn(n, "addIssues", (r) => (s) => {
    r.issues.push(...s), r.message = JSON.stringify(r.issues, wr, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Ge = /* @__PURE__ */ O("ZodError", Nh, void 0, {
  Parent: Error
}), Lh = /* @__PURE__ */ Hr(Ge), Dh = /* @__PURE__ */ Br(Ge), Fh = /* @__PURE__ */ Vr(Ge), Uh = /* @__PURE__ */ Jr(Ge), Gh = /* @__PURE__ */ ac(Ge), Wh = /* @__PURE__ */ cc(Ge), Hh = /* @__PURE__ */ lc(Ge), Bh = /* @__PURE__ */ uc(Ge), Vh = /* @__PURE__ */ hc(Ge), Jh = /* @__PURE__ */ dc(Ge), Kh = /* @__PURE__ */ fc(Ge), qh = /* @__PURE__ */ pc(Ge);
function Yh() {
  Je.localeError || rt(mu());
}
function Yn() {
  Je.memoizer || rt({ memoizer: du() });
}
const me = /* @__PURE__ */ O("ZodType", (t, e) => (Yh(), pe.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(Le(e, {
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
    return $t(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(Hd(t, e));
  },
  superRefine(t, e) {
    return this.check(Bd(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ Ht(t));
  },
  optional() {
    return Us(this);
  },
  exactOptional() {
    return Id(this);
  },
  nullable() {
    return Gs(this);
  },
  nullish() {
    return Us(Gs(this));
  },
  nonoptional(t) {
    return Nd(this, t);
  },
  array() {
    return Se(this);
  },
  or(t) {
    return es([this, t]);
  },
  and(t) {
    return Od(this, t);
  },
  transform(t) {
    return Ws(this, Pd(t));
  },
  default(t) {
    return jd(this, t);
  },
  prefault(t) {
    return Zd(this, t);
  },
  catch(t) {
    return Dd(this, t);
  },
  pipe(t) {
    return Ws(this, t);
  },
  readonly() {
    return Gd(this);
  },
  describe(t) {
    const e = this.clone();
    return Xt.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return Xt.get(this);
    const e = this.clone();
    return Xt.add(e, t[0]), e;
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
    return Co(this, "~standard", {
      ...Wo(this),
      jsonSchema: {
        input: Dn(this, "input"),
        output: Dn(this, "output")
      }
    });
  },
  set "~standard"(t) {
    bt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return Lh(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await Dh(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Fh(this, t, e);
  },
  async safeParseAsync(t, e) {
    return Uh(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    bt(this, "spa", t);
  },
  validate(t, e) {
    return sc(this, t, e);
  },
  validateAsync(t, e) {
    return ic(this, t, e);
  },
  encode: function t(e, n) {
    return Gh(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return Wh(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await Hh(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Bh(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Vh(this, t, e);
  },
  safeDecode(t, e) {
    return Jh(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Kh(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return qh(this, t, e);
  },
  toJSONSchema(t) {
    return dh(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Xt.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), vi = /* @__PURE__ */ O(
  "_ZodString",
  (t, e) => {
    Yr.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => gh(t, n, r);
  },
  /* @__PURE__ */ Zo({
    format: (t) => Ve(t).format ?? null,
    minLength: (t) => Ve(t).minimum ?? null,
    maxLength: (t) => Ve(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ qu(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Qu(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ eh(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ th(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Ln(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ ri(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ si(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Ln(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Yu(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ Xu(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ rh());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ nh(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ sh());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ oh());
    },
    slugify() {
      return this.check(/* @__PURE__ */ ih());
    }
  })
), Xh = /* @__PURE__ */ O("ZodString", (t, e) => {
  Yr.init(t, e), vi.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ yu(rd, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ Mu(od, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ Du(wd, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ Su(id, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ wu(sd, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ xu(wn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ ku(wn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ $u(wn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ _u(wn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ zu(ad, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ Ou(cd, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Eu(ld, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Tu(ud, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ Zu(vd, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ Nu(bd, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ Pu(hd, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ Iu(dd, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ Au(fd, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ Ru(pd, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ ju(md, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ Cu(gd, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Lu(yd, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ Fu(Qh, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Uu(ed, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Gu(td, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ Wu(nd, t));
  }
});
function Ke(t) {
  return /* @__PURE__ */ bu(Xh, t);
}
const ge = /* @__PURE__ */ O("ZodStringFormat", (t, e) => {
  de.init(t, e), vi.init(t, e);
}), Qh = /* @__PURE__ */ O("ZodISODateTime", (t, e) => {
  xl.init(t, e), ge.init(t, e);
}), ed = /* @__PURE__ */ O("ZodISODate", (t, e) => {
  kl.init(t, e), ge.init(t, e);
}), td = /* @__PURE__ */ O("ZodISOTime", (t, e) => {
  $l.init(t, e), ge.init(t, e);
}), nd = /* @__PURE__ */ O("ZodISODuration", (t, e) => {
  _l.init(t, e), ge.init(t, e);
}), rd = /* @__PURE__ */ O("ZodEmail", (t, e) => {
  al.init(t, e), ge.init(t, e);
}), sd = /* @__PURE__ */ O("ZodGUID", (t, e) => {
  ol.init(t, e), ge.init(t, e);
}), wn = /* @__PURE__ */ O("ZodUUID", (t, e) => {
  il.init(t, e), ge.init(t, e);
}), od = /* @__PURE__ */ O("ZodURL", (t, e) => {
  fl.init(t, e), ge.init(t, e);
}), id = /* @__PURE__ */ O("ZodEmoji", (t, e) => {
  pl.init(t, e), ge.init(t, e);
}), ad = /* @__PURE__ */ O("ZodNanoID", (t, e) => {
  ml.init(t, e), ge.init(t, e);
}), cd = /* @__PURE__ */ O("ZodCUID", (t, e) => {
  gl.init(t, e), ge.init(t, e);
}), ld = /* @__PURE__ */ O("ZodCUID2", (t, e) => {
  vl.init(t, e), ge.init(t, e);
}), ud = /* @__PURE__ */ O("ZodULID", (t, e) => {
  bl.init(t, e), ge.init(t, e);
}), hd = /* @__PURE__ */ O("ZodXID", (t, e) => {
  yl.init(t, e), ge.init(t, e);
}), dd = /* @__PURE__ */ O("ZodKSUID", (t, e) => {
  wl.init(t, e), ge.init(t, e);
}), fd = /* @__PURE__ */ O("ZodIPv4", (t, e) => {
  Ml.init(t, e), ge.init(t, e);
}), pd = /* @__PURE__ */ O("ZodIPv6", (t, e) => {
  zl.init(t, e), ge.init(t, e);
}), md = /* @__PURE__ */ O("ZodCIDRv4", (t, e) => {
  Ol.init(t, e), ge.init(t, e);
}), gd = /* @__PURE__ */ O("ZodCIDRv6", (t, e) => {
  Tl.init(t, e), ge.init(t, e);
}), vd = /* @__PURE__ */ O("ZodBase64", (t, e) => {
  Pl.init(t, e), ge.init(t, e);
}), bd = /* @__PURE__ */ O("ZodBase64URL", (t, e) => {
  Al.init(t, e), ge.init(t, e);
}), yd = /* @__PURE__ */ O("ZodE164", (t, e) => {
  Rl.init(t, e), ge.init(t, e);
}), wd = /* @__PURE__ */ O("ZodJWT", (t, e) => {
  Cl.init(t, e), ge.init(t, e);
}), bi = /* @__PURE__ */ O(
  "ZodNumber",
  (t, e) => {
    qo.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => vh(t, n, r, s), t.isFinite = !0;
  },
  /* @__PURE__ */ Zo({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = Ve(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = Ve(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = Ve(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => Ve(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ Es(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ cr(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ cr(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ Os(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ ar(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ ar(t, e));
    },
    int(t) {
      return this.check(Ls(t));
    },
    safe(t) {
      return this.check(Ls(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ Es(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ cr(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ Os(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ ar(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ Ts(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ Ts(t, e));
    },
    finite() {
      return this;
    }
  })
);
function yi(t) {
  return /* @__PURE__ */ Hu(bi, t);
}
const xd = /* @__PURE__ */ O("ZodNumberFormat", (t, e) => {
  Zl.init(t, e), bi.init(t, e);
});
function Ls(t) {
  return /* @__PURE__ */ Bu(xd, t);
}
const kd = /* @__PURE__ */ O("ZodBoolean", (t, e) => {
  Nl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => bh(t, n, r);
});
function Xn(t) {
  return /* @__PURE__ */ Vu(kd, t);
}
const $d = /* @__PURE__ */ O("ZodUnknown", (t, e) => {
  Ll.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => wh();
});
function Un() {
  return /* @__PURE__ */ Ju($d);
}
const _d = /* @__PURE__ */ O("ZodNever", (t, e) => {
  Dl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => yh(t, n, r);
});
function wi(t) {
  return /* @__PURE__ */ Ku(_d, t);
}
const Md = /* @__PURE__ */ O("ZodArray", (t, e) => {
  Yn(), Gl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Mh(t, n, r, s), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Ln(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Ln(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ ri(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ si(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function Se(t, e) {
  return /* @__PURE__ */ ah(Md, t, e);
}
const xi = /* @__PURE__ */ O("ZodObject", (t, e) => {
  Yn(), Bl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Sh(t, n, r, s), Wa(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return lt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(Le(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(Le(this._zod.def, { catchall: Un() }));
  },
  loose() {
    return this.clone(Le(this._zod.def, { catchall: Un() }));
  },
  strict() {
    return this.clone(Le(this._zod.def, { catchall: wi() }));
  },
  strip() {
    return this.clone(Le(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return Aa(this, t);
  },
  safeExtend(t) {
    return Ra(this, t);
  },
  merge(t) {
    return ja(this, t);
  },
  pick(t) {
    return Pa(this, t);
  },
  omit(t) {
    return Ia(this, t);
  },
  partial(...t) {
    return us(ki, this, t[0]);
  },
  exactPartial(...t) {
    return us($i, this, t[0], "exactPartial");
  },
  required(...t) {
    return Ca(_i, this, t[0]);
  }
});
function qe(t, e) {
  return new xi({
    type: "object",
    shape: t,
    catchall: wi(),
    ...V(e)
  });
}
function Ds(t, e) {
  return new xi({
    type: "object",
    shape: t,
    catchall: Un(),
    ...V(e)
  });
}
const Sd = /* @__PURE__ */ O("ZodUnion", (t, e) => {
  Vl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => zh(t, n, r, s), t.options = e.options;
});
function es(t, e) {
  return new Sd({
    type: "union",
    options: t,
    ...V(e)
  });
}
const zd = /* @__PURE__ */ O("ZodIntersection", (t, e) => {
  Jl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Oh(t, n, r, s);
});
function Od(t, e) {
  return new zd({
    type: "intersection",
    left: t,
    right: e
  });
}
const Fs = /* @__PURE__ */ O("ZodRecord", (t, e) => {
  Yn(), Kl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Th(t, n, r, s), t.keyType = e.keyType, t.valueType = e.valueType;
});
function Or(t, e, n) {
  return !e || !e._zod ? new Fs({
    type: "record",
    keyType: Ke(),
    valueType: t,
    ...V(e)
  }) : new Fs({
    type: "record",
    keyType: t,
    valueType: e,
    ...V(n)
  });
}
const Er = /* @__PURE__ */ O("ZodEnum", (t, e) => {
  ql.init(t, e), me.init(t, e), t._zod.processJSONSchema = (r, s, o) => xh(t, r, s), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (r, s) => {
    const o = {};
    for (const i of r)
      if (n.has(i))
        o[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Er({
      ...e,
      checks: [],
      ...V(s),
      entries: o
    });
  }, t.exclude = (r, s) => {
    const o = { ...e.entries };
    for (const i of r)
      if (n.has(i))
        delete o[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Er({
      ...e,
      checks: [],
      ...V(s),
      entries: o
    });
  };
});
function lt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((r) => [r, r])) : t;
  return new Er({
    type: "enum",
    entries: n,
    ...V(e)
  });
}
const Ed = /* @__PURE__ */ O("ZodLiteral", (t, e) => {
  Yl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => kh(t, n, r, s), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Gt(t, e) {
  return new Ed({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...V(e)
  });
}
const Td = /* @__PURE__ */ O("ZodTransform", (t, e) => {
  Yn(), Xl.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => _h(t, n, r, s), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new No(t.constructor.name);
    n.addIssue = (o) => {
      if (typeof o == "string")
        n.issues.push(ln(o, n.value, e));
      else {
        const i = o;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(ln(i));
      }
    };
    const s = e.transform(n.value, n);
    return s instanceof Promise ? s.then((o) => (n.value = o, n)) : (n.value = s, n);
  };
});
function Pd(t) {
  return new Td({
    type: "transform",
    transform: t
  });
}
const ki = /* @__PURE__ */ O("ZodOptional", (t, e) => {
  Qo.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => gi(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Us(t) {
  return new ki({
    type: "optional",
    innerType: t
  });
}
const $i = /* @__PURE__ */ O("ZodExactOptional", (t, e) => {
  Ql.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => gi(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Id(t) {
  return new $i({
    type: "optional",
    innerType: t
  });
}
const Ad = /* @__PURE__ */ O("ZodNullable", (t, e) => {
  eu.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Ph(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Gs(t) {
  return new Ad({
    type: "nullable",
    innerType: t
  });
}
const Rd = /* @__PURE__ */ O("ZodDefault", (t, e) => {
  tu.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Ah(t, n, r, s), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function jd(t, e) {
  return new Rd({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Io(e);
    }
  });
}
const Cd = /* @__PURE__ */ O("ZodPrefault", (t, e) => {
  nu.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Rh(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Zd(t, e) {
  return new Cd({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Io(e);
    }
  });
}
const _i = /* @__PURE__ */ O("ZodNonOptional", (t, e) => {
  ru.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Ih(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Nd(t, e) {
  return new _i({
    type: "nonoptional",
    innerType: t,
    ...V(e)
  });
}
const Ld = /* @__PURE__ */ O("ZodCatch", (t, e) => {
  su.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => jh(t, n, r, s), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function Dd(t, e) {
  return new Ld({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Ba(e)
  });
}
const Fd = /* @__PURE__ */ O("ZodPipe", (t, e) => {
  ou.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Ch(t, n, r, s), t.in = e.in, t.out = e.out;
});
function Ws(t, e) {
  return new Fd({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Ud = /* @__PURE__ */ O("ZodReadonly", (t, e) => {
  iu.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => Zh(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Gd(t) {
  return new Ud({
    type: "readonly",
    innerType: t
  });
}
const Wd = /* @__PURE__ */ O("ZodCustom", (t, e) => {
  au.init(t, e), me.init(t, e), t._zod.processJSONSchema = (n, r, s) => $h(t, n, r, s);
});
function Hd(t, e = {}) {
  return /* @__PURE__ */ ch(Wd, t, e);
}
function Bd(t, e) {
  return /* @__PURE__ */ lh(t, e);
}
const Vd = /^[a-z][a-z0-9-]*$/, Qn = ["idle", "active", "busy", "ok", "error", "off"], Mi = ["idle", "active", "error", "off"], un = ["added", "changed", "removed"], Jd = ["added", "changed", "removed", "none"], Wt = Ke().regex(Vd).describe("Lowercase letters, digits and hyphens, starting with a letter"), He = Ke().min(1).describe("Id of an object in this scene"), De = (t) => Ke().min(1).max(t), Kd = qe({
  file: Ke().min(1).describe("Path relative to the repository root"),
  line: yi().int().min(1).optional(),
  symbol: Ke().min(1).optional()
}), qd = Or(Ke().min(U.dataKey.min).max(U.dataKey.max), es([Ke().max(U.valueText.hard), yi(), Xn()])).meta({ maxProperties: U.dataEntries.hard }), Yd = lt(un), ts = {
  note: De(U.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: Se(Kd).max(U.refEntries.hard).optional(),
  data: qd.optional(),
  change: Yd.optional().describe("What the work did to this object")
}, er = De(U.label.hard), Si = De(U.sublabel.hard), Xd = qe({
  status: lt(Qn).nullable().optional(),
  badge: De(U.badge.hard).nullable().optional(),
  label: er.nullable().optional(),
  sublabel: Si.nullable().optional()
}), Qd = qe({
  at: He,
  text: De(U.calloutText.hard)
}), ef = {
  say: De(U.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: De(U.part.hard).optional().describe("Starts a chapter with this title"),
  title: De(U.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: Se(He).optional(),
  hide: Se(He).optional(),
  set: Or(He, Xd).optional(),
  mark: Or(He, lt(Jd)).optional(),
  camera: es([Gt("all"), Se(He).min(1)]).optional(),
  focus: Se(He).min(1).optional(),
  pulse: Se(He).optional(),
  callout: Se(Qd).max(U.calloutsPerStep.hard).optional()
}, ns = De(U.sceneTitle.hard), zi = De(U.summary.hard);
function tf(t, e, n) {
  const r = qe({ ...ef, ...n });
  return qe({
    version: Gt(1).optional(),
    id: Wt.optional(),
    template: Gt(t),
    title: ns,
    summary: zi.optional(),
    ...e,
    steps: Se(r).min(U.stepsHard.min).max(U.stepsHard.max)
  });
}
const Hs = qe({
  version: Gt(1),
  title: ns,
  scenes: Se(Un()).min(U.scenesHard.min).max(U.scenesHard.max)
}), Bs = Ds({
  version: Gt(1).optional(),
  id: Wt.optional(),
  template: Ke(),
  title: ns,
  summary: zi.optional(),
  steps: Se(
    Ds({
      say: De(U.say.hard).optional(),
      part: De(U.part.hard).optional(),
      title: De(U.stepTitle.hard).optional()
    })
  ).min(U.stepsHard.min).max(U.stepsHard.max)
});
function Gn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function Wn(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function D(t) {
  return JSON.stringify(t);
}
function Ue(t) {
  return t.map(D).join(", ");
}
function nf(t, e) {
  if (t === e) return 0;
  const n = t.length + 1, r = e.length + 1;
  let s = new Array(r), o = new Array(r);
  for (let i = 0; i < r; i++) s[i] = i;
  for (let i = 1; i < n; i++) {
    o[0] = i;
    for (let a = 1; a < r; a++) {
      const c = t[i - 1] === e[a - 1] ? 0 : 1;
      o[a] = Math.min((s[a] ?? 0) + 1, (o[a - 1] ?? 0) + 1, (s[a - 1] ?? 0) + c);
    }
    [s, o] = [o, s];
  }
  return s[r - 1] ?? 0;
}
function rf(t, e) {
  let n, r = 1 / 0;
  const s = t.toLowerCase();
  for (const i of e) {
    const a = nf(s, i.toLowerCase());
    a < r && (r = a, n = i);
  }
  if (n === void 0) return;
  const o = Math.max(2, Math.ceil(t.length / 3));
  if (r <= o || n.toLowerCase().includes(s) || s.includes(n.toLowerCase())) return n;
}
function wt(t, e) {
  const n = rf(t, e);
  return n === void 0 ? void 0 : `Did you mean ${D(n)}?`;
}
function lr(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${D(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function hn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function Qt(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const r = hn(e);
    if (!r) return e;
    if (r.type === "optional" || r.type === "nullable" || r.type === "default" || r.type === "readonly" || r.type === "catch")
      e = r.innerType;
    else if (r.type === "lazy" && r.getter)
      e = r.getter();
    else if (r.type === "pipe")
      e = r.in;
    else
      return e;
  }
  return e;
}
function Vs(t, e) {
  const n = hn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const r of n.options) {
    const s = Qt(r), o = hn(s);
    if (o?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || o?.type === "array" && Array.isArray(e)) return s;
  }
  return t;
}
function sf(t, e, n) {
  let r = Qt(t), s = n;
  for (const o of e) {
    r = Qt(Vs(r, s));
    const i = hn(r);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof o == "string")
      r = i.shape[o];
    else if (i.type === "array" && typeof o == "number")
      r = i.element;
    else if (i.type === "record")
      r = i.valueType;
    else
      return;
    s = Oi(s, [o]), r = Qt(r);
  }
  return Qt(Vs(r, s));
}
function of(t, e, n) {
  const r = hn(sf(t, e, n));
  return r?.type === "object" && r.shape ? Object.keys(r.shape) : [];
}
function Oi(t, e) {
  let n = t;
  for (const r of e) {
    if (n === null || typeof n != "object") return;
    n = n[r];
  }
  return n;
}
function Tr(t) {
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
function af(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Js(t) {
  const e = [];
  for (const r of t) {
    const s = r[0];
    s && (s.code === "invalid_type" ? e.push(Tr(s.expected)) : s.code === "invalid_value" && e.push(s.values.map((o) => JSON.stringify(o)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function cf(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${D(e === "" ? "node-1" : e)}.`;
}
const lf = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function tr(t, e, n, r, s = []) {
  for (const o of t) {
    const i = [...s, ...o.path];
    uf(o, i, e, n, r);
  }
}
function uf(t, e, n, r, s) {
  const o = Oi(r, e), i = af(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = of(n, e, r);
      for (const c of t.keys) {
        const u = wt(c, a) ?? (a.length > 0 ? `Allowed fields here: ${Ue(a)}.` : void 0);
        s.error([...e, c], `Unknown field ${D(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      o === void 0 ? s.error(e, `Missing required field ${D(i)}.`, `Add ${D(i)} as ${Tr(t.expected)}.`) : s.error(e, `Expected ${Tr(t.expected)}, got ${lr(o)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (o === void 0) {
        s.error(e, `Missing required field ${D(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof o == "string" ? wt(o, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      s.error(e, `${Wn(lr(o))} is not allowed for ${D(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? s.error(e, `${D(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? s.error(e, `${D(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, lf[i]) : s.error(e, `${D(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof o == "string" ? o.length : 0;
        s.error(e, `${D(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(o) ? o.length : 0;
        s.error(e, `${D(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        s.error(e, `${D(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof o == "string" ? s.error(e, `${D(o)} is not a valid id.`, cf(o)) : s.error(e, `${D(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && o !== void 0 && typeof o == "object") {
        tr(a, n, r, s, e);
        return;
      }
      o === void 0 ? s.error(e, `Missing required field ${D(i)}.`, `Use ${Js(t.errors)}.`) : s.error(e, `${Wn(lr(o))} is not allowed for ${D(i)}.`, `Use ${Js(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? s.error(e, `The key ${D(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : s.error(e, a === "" ? "An empty key names no object." : `The key ${D(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      s.error(e, t.message);
  }
}
function hf(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Ks(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function xn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function Ei(t, e, n, r) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const s = t, o = s.template;
  if (o === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${Ue(xn(r))}.`);
    return;
  }
  if (typeof o != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${Ue(xn(r))}.`);
    return;
  }
  !n && s.version === void 0 && e.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const i = r.drawn.get(o);
  if (i) {
    const c = e.errors.length, l = i.validate(t, { sink: e, inDeck: n });
    return l && e.errors.length === c ? l : void 0;
  }
  if (r.named.includes(o)) {
    e.warn(
      ["template"],
      `The template ${D(o)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Ue([...r.drawn.keys()])}.`
    );
    const c = Bs.safeParse(t);
    if (!c.success) {
      tr(c.error.issues, Bs, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = wt(o, xn(r));
  e.error(["template"], `Unknown template ${D(o)}.`, `${a ? `${a} ` : ""}Templates: ${Ue(xn(r))}.`);
}
function df(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function ff(t, e, n) {
  const r = Hs.safeParse(t);
  if (!r.success && (tr(r.error.issues, Hs, t, e), !Array.isArray(t.scenes)))
    return;
  const s = Array.isArray(t.scenes) ? t.scenes : [];
  s.length > U.scenesRecommended && e.warn(["scenes"], `The deck has ${String(s.length)} scenes; up to ${String(U.scenesRecommended)} reads best.`);
  const o = /* @__PURE__ */ new Map(), i = [];
  if (s.forEach((a, c) => {
    const l = e.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const h = a.id;
      if (h === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof h == "string") {
        const d = o.get(h);
        d !== void 0 ? l.error(["id"], `The scene id ${D(h)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : o.set(h, c);
      }
    }
    const u = Ei(a, l, !0, n);
    u && i.push(df(u));
  }), !(e.failed || !r.success))
    return { version: 1, title: r.data.title, scenes: i };
}
function pf(t, e) {
  const n = new Lr();
  let r;
  try {
    hf(t) ? r = ff(t, n, e) : r = Ei(t, n, !1, e);
  } catch (s) {
    n.error([], `The visuals library failed while checking this input (${s instanceof Error ? s.message : String(s)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), r = void 0;
  }
  return !r || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: r, warnings: n.warnings };
}
class mf {
  constructor(e, n) {
    this.value = e, this.isDeck = Ks(e);
    const r = Ks(e) ? e.scenes : [e];
    this.title = e.title;
    let s = 0;
    r.forEach((o, i) => {
      const a = n(o), c = { index: i, scene: o, engine: a, first: s };
      this.scenes.push(c);
      for (let l = 0; l < a.stepCount; l++) this.flat.push({ index: s + l, scene: c, step: l });
      s += a.stepCount;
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
    const n = this.at(e), r = n.scene.engine.seeds(n.step);
    return n.step === 0 && n.scene.index > 0 && r.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } }), r;
  }
  timeline(e, n, r = "full") {
    const s = { motion: r, kinds: this.at(e).scene.engine.kinds };
    return n && (s.retiming = n), zo(this.seeds(e), s);
  }
  stepInfo(e, n) {
    const r = this.at(e), s = r.scene.scene.steps;
    let o = null;
    for (let c = r.step; c >= 0; c--) {
      const l = s[c]?.part;
      if (l !== void 0) {
        o = l;
        break;
      }
    }
    const i = s[r.step], a = this.timeline(e, n);
    return {
      index: e,
      sceneId: r.scene.scene.id ?? null,
      sceneTitle: r.scene.scene.title,
      step: r.step,
      part: o,
      chapterStart: i?.part !== void 0,
      title: i?.title ?? null,
      say: i?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function gf(t, e) {
  const n = t.width > tt.width, r = t.height > tt.height;
  if (!n && !r) return;
  const s = Math.ceil(t.width), o = Math.ceil(t.height), i = [n ? `${String(s)} label sizes wide (the budget is ${String(tt.width)})` : "", r ? `${String(o)} label sizes high (the budget is ${String(tt.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", r ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(tt.text)} px in a picture of ${tt.picture}.`, a);
}
function vf(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const r = t.schema.safeParse(e);
      if (!r.success) {
        tr(r.error.issues, t.schema, e, n.sink);
        return;
      }
      const s = t.normalise(r.data), o = n.sink.errors.length;
      if (t.check(r.data, s, n), n.sink.errors.length > o) return;
      const i = t.size?.(s) ?? null;
      return i && gf(i, n.sink), s;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Ne(t, e, n, r, s) {
  typeof n == "string" && n.length > r.recommended && n.length <= r.hard && t.warn(e, `${s} is ${String(n.length)} characters long; up to ${String(r.recommended)} reads best.`, "Shorten it if you can.");
}
function ur(t, e, n) {
  if (Ne(t, [...e, "label"], n.label, U.label, "The label"), Ne(t, [...e, "sublabel"], n.sublabel, U.sublabel, "The sublabel"), Ne(t, [...e, "note"], n.note, U.note, "The note"), n.ref && n.ref.length > U.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(U.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const r = Object.entries(n.data);
    r.length > U.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(r.length)} entries; the limit is ${String(U.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : r.length > U.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(r.length)} entries; up to ${String(U.dataEntries.recommended)} reads best.`);
    for (const [s, o] of r) {
      const i = String(o);
      i.length > U.valueText.hard ? t.error([...e, "data", s], `The value of ${D(s)} is ${String(i.length)} characters long as text; the limit is ${String(U.valueText.hard)}.`, "Shorten the value.") : i.length > U.valueText.recommended && t.warn([...e, "data", s], `The value of ${D(s)} is ${String(i.length)} characters long; up to ${String(U.valueText.recommended)} reads best.`);
    }
  }
}
function bf(t, e, n) {
  Ne(t, [...e, "say"], n.say, U.say, '"say"'), Ne(t, [...e, "part"], n.part, U.part, '"part"'), Ne(t, [...e, "title"], n.title, U.stepTitle, "The title");
  for (const [s, o] of Object.entries(n.set ?? {}))
    Ne(t, [...e, "set", s, "badge"], o.badge, U.badge, "The badge"), Ne(t, [...e, "set", s, "label"], o.label, U.label, "The label"), Ne(t, [...e, "set", s, "sublabel"], o.sublabel, U.sublabel, "The sublabel");
  const r = n.callout ?? [];
  r.length > U.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(r.length)} callouts in one step; up to ${String(U.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((s, o) => Ne(t, [...e, "callout", o, "text"], s.text, U.calloutText, "The callout text"));
}
function yf(t, e, n) {
  const r = n ? U.stepsInDeckRecommended : U.stepsRecommended;
  (e < r.min || e > r.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(r.min)} to ${String(r.max)} read best${n ? " inside a deck" : ""}.`);
}
function wf(t) {
  const e = [];
  let n = t[0], r = n;
  const s = () => {
    n === void 0 || r === void 0 || e.push(n === r ? `steps[${String(n)}]` : `steps[${String(n)}] to steps[${String(r)}]`);
  };
  for (let o = 1; o < t.length; o++) {
    const i = t[o];
    i === void 0 || r === void 0 || (i === r + 1 || (s(), n = i), r = i);
  }
  return s(), e.length <= 1 ? e[0] ?? "" : `${e.slice(0, -1).join(", ")} and ${e[e.length - 1] ?? ""}`;
}
function kn(t, e, n, r, s, o = "Split the picture into several scenes, or move details into an inner part.") {
  n > r.hard ? t.error(e, `${String(n)} ${s}; the limit is ${String(r.hard)}.`, o) : n > r.recommended && t.warn(e, `${String(n)} ${s}; up to ${String(r.recommended)} reads best.`);
}
function xf(t, e) {
  return `${t}->${e}`;
}
function kf(t, e, n, r = "edge", s = "edges") {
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
          [...e, s, a, "id"],
          `Several ${r}s go from ${D(c.from)} to ${D(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${r}, for example ${D(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function $f(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function _f(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, r] of t) e.set(n, { ...r });
  return e;
}
function Mf(t, e, n) {
  for (const r of e ?? []) {
    const s = t.get(r);
    s && (s.hidden = !1);
  }
  for (const r of n ?? []) {
    const s = t.get(r);
    s && (s.hidden = !0);
  }
}
function Sf(t, e) {
  if (e)
    for (const [n, r] of Object.entries(e)) {
      const s = t.get(n);
      s && (s.mark = r === "none" ? null : r);
    }
}
function qs(t, e) {
  const n = [], r = /* @__PURE__ */ new Set([t]), s = [...e.containers(t)];
  for (; s.length > 0; ) {
    const o = s.shift();
    r.has(o) || (r.add(o), n.push(o), s.push(...e.containers(o)));
  }
  return n;
}
function zf(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) r.set(c, "normal");
    return r;
  }
  const s = new Set(t), o = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (s.has(c) || qs(c, e).some((l) => s.has(l))) && o.add(c);
  const i = new Set(o);
  for (const c of s) {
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
      for (const l of qs(c, e)) a.add(l);
  for (const c of e.ids()) r.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return r;
}
const Of = ["status", "badge", "label", "sublabel"];
class Ys {
  constructor(e, n, r) {
    this.index = e, this.containersOf = n, this.dynamic = r;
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
        for (const r of this.containersOf(n.id)) this.partsOf.set(r, [...this.partsOf.get(r) ?? [], n.id]);
    }
    return this.partsOf.get(e) ?? [];
  }
}
function Xs(t, e, n, r = (s) => t.containers(s)) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Set(), i = (c) => {
    const l = s.get(c);
    if (l !== void 0) return l;
    const u = t.get(c), h = e.get(c);
    if (!u || !h || o.has(c)) return !1;
    o.add(c);
    let d = !h.hidden;
    d && n && (d = n(c));
    for (const f of r(c)) {
      if (!d) break;
      t.get(f) && (d = i(f));
    }
    return d && u.ends && (d = i(u.ends[0]) && i(u.ends[1])), o.delete(c), s.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of t.ids()) i(c) && a.add(c);
  return a;
}
function Ef(t, e, n) {
  const r = e.containers;
  if (!r) return new Ys(t, (o) => t.containers(o), !1);
  const s = /* @__PURE__ */ new Map();
  return new Ys(
    t,
    (o) => {
      let i = s.get(o);
      return i || (i = r(o, n) ?? t.containers(o), s.set(o, i)), i;
    },
    !0
  );
}
function Tf(t, e, n) {
  const r = n.region?.(t, e) ?? null;
  return r || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Qs(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function Pf(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function If(t, e, n) {
  const r = t, s = (d, f, p, g, x, v, k) => {
    const _ = n.gate ? (W) => n.gate(W, g) : null, b = Ef(r, n, g), y = (W) => b.containers(W), w = Xs(t, f, _, y), E = _ ? Xs(t, f, null, y) : w, M = n.drawn, j = M ? new Set([...w].filter((W) => M(W, g, w))) : w, N = v?.focus ? [...v.focus] : null;
    return {
      index: d,
      objects: f,
      visible: w,
      placed: E,
      drawn: j,
      graph: b,
      set: p,
      camera: x,
      region: Tf(x, g, n),
      focus: N,
      emphasis: zf(N, b, w),
      title: v?.title ?? null,
      pulse: [...new Set(v?.pulse ?? [])],
      callouts: (v?.callout ?? []).map((W) => ({ at: W.at, text: W.text })),
      lasting: g,
      moment: n.moment(v, { index: d, lasting: g, visible: w, drawn: j, objects: f, previous: k })
    };
  }, o = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) o.set(d.id, $f(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of o) i.set(d, Qs(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = o;
  const h = [s(-1, o, a, c, l, null, null)];
  return e.forEach((d, f) => {
    u = _f(u);
    for (const [g, x] of u) {
      const v = i.get(g);
      v && Pf(x, v);
    }
    const p = c;
    c = n.lasting(p, d, u, f), i = /* @__PURE__ */ new Map();
    for (const [g, x] of u) i.set(g, Qs(x));
    if (Mf(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([g, x]) => [g, { ...x }]));
      for (const [g, x] of Object.entries(d.set)) {
        if (!t.get(g)) continue;
        let k = a.get(g) ?? {};
        for (const _ of Of) {
          const b = x[_];
          b !== void 0 && (b === null ? k = Object.fromEntries(Object.entries(k).filter(([y]) => y !== _)) : k[_] = b);
        }
        Object.keys(k).length > 0 ? a.set(g, k) : a.delete(g);
      }
    }
    for (const [g, x] of u) {
      const v = a.get(g);
      v && (v.status !== void 0 && (x.status = v.status), v.badge !== void 0 && (x.badge = v.badge), v.label !== void 0 && (x.label = v.label), v.sublabel !== void 0 && (x.sublabel = v.sublabel));
    }
    Sf(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), h.push(s(f, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function $n(t, e, n) {
  const r = 1 - n;
  return 3 * r * r * n * t + 3 * r * n * n * e + n * n * n;
}
function Af(t, e, n) {
  const r = 1 - n;
  return 3 * r * r * t + 6 * r * n * (e - t) + 3 * n * n * (1 - e);
}
function Rf(t, e, n, r) {
  return (s) => {
    if (!(s > 0)) return 0;
    if (s >= 1) return 1;
    let o = s;
    for (let i = 0; i < 8; i++) {
      const a = $n(t, n, o) - s;
      if (Math.abs(a) < 1e-7) break;
      const c = Af(t, n, o);
      if (Math.abs(c) < 1e-6) break;
      o -= a / c;
    }
    if (!(o >= 0 && o <= 1) || Math.abs($n(t, n, o) - s) > 1e-5) {
      let i = 0, a = 1;
      o = s;
      for (let c = 0; c < 40; c++) {
        const l = $n(t, n, o);
        if (Math.abs(l - s) < 1e-7) break;
        l < s ? i = o : a = o, o = (i + a) / 2;
      }
    }
    return $n(e, r, o);
  };
}
const Pn = Rf(0.42, 0, 0.58, 1);
function jf(t, e) {
  return t.length === e.length && t.every((n, r) => n === e[r]);
}
function Ti(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const s = t.prev.graph.containers(e), o = t.cur.graph.containers(e);
  if (!jf(s, o)) return { kind: "template" };
  for (const i of o)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return Ti(t, i, n + 1);
  return { kind: "own", id: e };
}
function rs(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const r = t.drawn;
  if (r && (!r(e, t.prev.lasting, t.prev.visible) || !r(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const s = t.index.get(e)?.ends;
  if (s && n < 8) {
    for (const o of s)
      if (t.prev.visible.has(o) !== t.cur.visible.has(o) && !(!t.prev.drawn.has(o) && !t.cur.drawn.has(o)) && rs(t, o, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Ti(t, e, 0);
}
function Cf(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function hr(t) {
  return [...new Set(t ?? [])];
}
function Zf(t, e) {
  for (const [n, r] of e.emphasis)
    if (r === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Nf(t, e) {
  const { index: n, prev: r, cur: s } = t, o = [], i = (l) => n.order(l), a = { at: "t0", duration: fe.main }, c = { at: "t0", duration: fe.short };
  for (const l of n.objects.values()) {
    if (r.drawn.has(l.id) === s.drawn.has(l.id)) continue;
    const u = rs(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = s.drawn.has(l.id), d = h ? "appear" : "disappear";
    o.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: Cf(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => o.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => o.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Zf(r, s) && o.push({ id: "focus", kind: "focus", targets: hr(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), hr(e.pulse).forEach((l, u) => o.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => o.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && o.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !pa(r.region, s.region)) {
    const l = s.region, u = l.kind === "ids" ? hr(l.ids) : l.kind === "open" ? [l.id] : [];
    o.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return o;
}
function In(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function Lf(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Re((e - t) / fe.reduced), still: !0 };
  const r = e - t, s = r % fe.loop / fe.loop, o = r < fe.loop ? Re(r / fe.short) : 1;
  return { phase: s, opacity: o, still: !1 };
}
function Df(t) {
  const { index: e, prev: n, cur: r, timeline: s, motion: o } = t, i = Math.max(0, t.t), a = (h) => at(s.byId.get(h), i), c = cn(i, o), l = s.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, f = n.objects.get(d), p = r.objects.get(d);
    if (!f || !p) continue;
    const g = n.drawn.has(d), x = r.drawn.has(d);
    let v = x ? 1 : 0, k = null;
    if (g !== x) {
      k = x ? "appear" : "disappear";
      const E = rs(t, d), M = E.kind === "template" ? t.carried(d, x) : a(`${x ? "appear" : "disappear"}:${E.id}`);
      v = x ? M : 1 - M;
    }
    const _ = (E, M) => {
      const j = s.byId.get(E === "mark" ? `mark:${d}` : `set:${d}`);
      if (j) return at(j, i);
      if (!M) return 1;
      const N = t.carries?.(d, E);
      return N ? at(s.byId.get(N), i) : 1;
    }, b = [];
    n.pulse.includes(d) && c > 0 && b.push({ phase: 0.35, opacity: c, still: !0 });
    const y = s.byId.get(`pulse:${d}`);
    if (y) {
      const E = Lf(y.start, i, o);
      E && b.push(E);
    }
    const w = !g && x ? In(r, d) : Ae(In(n, d), In(r, d), l);
    u.set(d, {
      id: d,
      visible: v,
      entering: v > 0 && v < 1 ? k : null,
      dim: w,
      status: Be(f.status, p.status, _("status", f.status !== p.status)),
      badge: Be(f.badge, p.badge, _("badge", f.badge !== p.badge)),
      label: Be(f.label, p.label, _("label", f.label !== p.label)),
      sublabel: Be(f.sublabel, p.sublabel, _("sublabel", f.sublabel !== p.sublabel)),
      mark: Be(f.mark, p.mark, _("mark", f.mark !== p.mark)),
      pulses: b
    });
  }
  return u;
}
function Ff(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  for (const s of t.index.objects.values()) {
    const o = e.objects.get(s.id);
    o && r.set(s.id, {
      id: s.id,
      visible: e.drawn.has(s.id) ? 1 : 0,
      entering: null,
      dim: In(e, s.id),
      status: Be(o.status, o.status, 1),
      badge: Be(o.badge, o.badge, 1),
      label: Be(o.label, o.label, 1),
      sublabel: Be(o.sublabel, o.sublabel, 1),
      mark: Be(o.mark, o.mark, 1),
      pulses: e.pulse.includes(s.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return r;
}
function Uf(t, e, n, r, s) {
  const o = (d) => at(n.byId.get(d), r), i = cn(r, s), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = o("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && r < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: at(p, r) });
  });
  const l = n.byId.get("camera"), u = at(l, r), h = s === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? Pn(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function Gf(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, r) => ({ key: `callout:${String(t.index)}:${String(r)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Wf(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % fe.loop / fe.loop;
}
function Hf(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === Qn.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const Bf = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Vf {
  constructor(e, n, r, s = {}) {
    this.index = e, this.states = n, this.sink = r, this.hooks = s;
  }
  index;
  states;
  sink;
  hooks;
  drawnSteps(e) {
    const n = [];
    for (const r of this.states) r.index >= 0 && r.drawn.has(e) && n.push(r.index);
    return n;
  }
  reason(e, n) {
    const r = this.index.get(e), s = n.objects.get(e);
    if (!r || !s) return "it does not exist";
    if (s.hidden) return "it is hidden";
    if (n.visible.has(e) && !n.drawn.has(e)) return this.hooks.drawnReason?.(e, n) ?? "it is not drawn at this step";
    const o = this.hooks.gateReason?.(e, n);
    if (o !== void 0) return o;
    for (const i of n.graph.containers(e)) {
      const a = this.index.get(i);
      if (a && !n.visible.has(i)) return `its ${a.type} ${D(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (r.ends) {
      const i = r.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${D(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${wf(n)}.`;
    const r = this.states.every((o) => o.objects.get(e)?.hidden !== !1), s = this.hooks.gateHint?.(e);
    return r ? `It is not visible at any step. Reveal it with "show"${s ? ` and ${s}` : ""} first.` : s ? `It is not visible at any step. ${Wn(s)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = Bf.exec(e);
    if (!n) return;
    const [, r, s] = n;
    if (!this.index.get(r) || !this.index.get(s)) return;
    const o = this.index.linesAt(r).filter((u) => {
      const h = this.index.ends(u);
      return h !== void 0 && (h[0] === r && h[1] === s || h[0] === s && h[1] === r);
    }), i = [...this.index.types.values()].filter((u) => u.line), a = (u) => (u === void 0 ? i[0]?.noun : this.index.typeOf(u)?.noun) ?? "line";
    if (o.length === 0) return `No ${a(void 0)} joins ${D(r)} and ${D(s)}.`;
    const c = o.map((u) => {
      const h = this.index.ends(u);
      return `${D(u)} (from ${D(h?.[0] ?? "")} to ${D(h?.[1] ?? "")})`;
    }), l = a(o[0]);
    return `${o.length === 1 ? `The ${l}` : `The ${l}s`} between ${D(r)} and ${D(s)}: ${c.join(", ")}. Use ${o.length === 1 ? "its" : "one of their"} id${o.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, r, s) {
    const o = this.index.get(n);
    if (!o) {
      this.sink.error(e, `No object with id ${D(n)}.`, this.lineHint(n) ?? wt(n, s ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, r);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${D(n)} from ${D(r)}.`);
      return;
    }
    return o;
  }
  visible(e, n, r, s) {
    const o = this.exists(e, n, s);
    if (o) {
      if (!r.drawn.has(n)) {
        this.sink.error(e, `${D(n)} is not visible at this step, so ${s === "callout" ? "a callout" : D(s)} cannot name it: ${this.reason(n, r)}.`, this.visibilityHint(n));
        return;
      }
      return o;
    }
  }
  blockedBy(e, n) {
    for (const r of n.graph.containers(e.id)) {
      const s = this.index.get(r);
      if (s && !n.placed.has(r)) return `its ${s.type} ${D(r)} is hidden`;
    }
    for (const r of e.ends ?? [])
      if (this.index.get(r) && !n.placed.has(r)) return `its end ${D(r)} is hidden`;
  }
  checkCommon(e, n) {
    const r = this.states[e], s = this.states[e + 1];
    if (!r || !s) return;
    const o = ["steps", e];
    bf(this.sink, o, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...o, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(h, `${D(l)} is ${Gn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          r.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${D(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, s);
          p && this.sink.error(h, `${D(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${D(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...o, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const f = Wn(Gn(h.type));
      for (const g of ["status", "badge", "label", "sublabel"]) {
        if (l[g] === void 0) continue;
        (g === "status" ? d.patch.status !== null : d.patch[g]) || this.sink.error([...u, g], `${f} has no ${D(g)} to set.`, `${f} accepts: ${Hf(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...u, "status"], `${f} cannot have the status ${D(p)}.`, `${f} accepts the statuses ${Ue(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...o, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...o, "camera", l], c, s, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...o, "focus", l], c, s, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...o, "pulse", l], c, s, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...o, "callout", l, "at"], c.at, s, "callout"));
  }
}
class Pi {
  constructor(e, n, r) {
    this.index = e, this.steps = n, this.hooks = r, this.states = If(e, n, r), this.kinds = Dr(r.kinds ?? []);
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
    const n = this.hooks.gate ? this.hooks.gate.bind(this.hooks) : null, r = this.hooks.drawn ? this.hooks.drawn.bind(this.hooks) : null;
    return { index: this.index, prev: this.state(e - 1), cur: this.state(e), gate: n, drawn: r };
  }
  seeds(e) {
    const n = this.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    const r = this.context(e);
    return [...Nf(r, n), ...this.hooks.seeds?.(r, n) ?? []];
  }
  objectFrames(e, n, r, s, o) {
    const i = this.context(e), a = this.hooks.carries;
    return Df({ ...i, timeline: r, t: n, motion: s, carried: o, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, r, s) {
    return Uf(this.state(e - 1), this.state(e), r, n, s);
  }
  settled(e, n, r, s = !0) {
    const o = s ? cn(n, r) : 0, i = this.state(e);
    return { objects: Ff({ index: this.index }, i, o), common: Gf(i, o) };
  }
  refs(e) {
    return new Vf(this.index, this.states, e, this.hooks);
  }
}
class Jf {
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
      for (const r of e.containers) this.partsOf.set(r, [...this.partsOf.get(r) ?? [], e.id]);
      if (e.ends)
        for (const r of new Set(e.ends)) this.linesOf.set(r, [...this.linesOf.get(r) ?? [], e.id]);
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
const Kf = [
  { name: "node", line: !1, hideable: !0, patch: { status: Qn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Mi, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], qf = "";
function St(t) {
  return t ?? qf;
}
class ss {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const r = dr(n.ends[0], n.ends[1]);
      this.edgesByPair.set(r, [...this.edgesByPair.get(r) ?? [], n.id]);
    }
  }
  scene;
  index = new Jf(Kf);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, r, s) {
    const o = { owner: n, direction: e.direction, depth: r, path: s, nodes: [], edges: [], groups: [] };
    this.levels.set(St(n), o);
    const i = n === null ? [] : [n], a = { level: n, levelDepth: r, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    e.nodes.forEach((c, l) => {
      const u = [...s, "nodes", l];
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
      }), o.nodes.includes(c.id) || o.nodes.push(c.id), c.inside && this.addLevel(c.inside, c.id, r + 1, [...u, "inside"]);
    }), e.edges.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "edge",
        order: this.order++,
        path: [...s, "edges", l],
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
        path: [...s, "groups", l],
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
    return this.levels.get(St(e));
  }
  ancestors(e) {
    const n = [];
    let r = this.index.get(e)?.level ?? null, s = 0;
    for (; r !== null && s++ < 16; )
      n.unshift(r), r = this.index.get(r)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(dr(e, n)) ?? [], ...this.edgesByPair.get(dr(n, e)) ?? []].sort((r, s) => this.index.order(r) - this.index.order(s));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function dr(t, e) {
  return `${t}\0${e}`;
}
function it(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function rn(t, e, n) {
  const r = it(n);
  if (r === null) return !1;
  const s = t.get(e);
  return s?.type === "edge" && s.level === (t.get(r)?.level ?? null) && s.ends !== null && (s.ends[0] === r || s.ends[1] === r);
}
function Yf(t, e, n) {
  const r = it(n);
  return r === null || e === r || t.get(e)?.level === r ? !0 : rn(t, e, n);
}
function Xf(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Qf(t, e, n) {
  const r = [];
  for (let s = 0; s + 1 < e.length; s++) {
    const o = e[s] ?? "", i = e[s + 1] ?? "", a = t.edgesJoining(o, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === o) ?? a[0] ?? null;
    r.push({ from: o, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === o });
  }
  return r;
}
function eo(t, e) {
  const n = Xf(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Ii(t) {
  return {
    initial: () => eo(t, null),
    lasting: (e, n) => n.open === void 0 ? e : eo(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((r, s) => ({
        index: s,
        path: [...r.path],
        hops: Qf(t, r.path, n.drawn),
        label: r.label ?? null,
        tone: r.tone,
        withPrevious: r.with === "previous" && s > 0
      }))
    }),
    gate: (e, n) => {
      const r = t.get(e)?.level ?? null;
      return r === null || n.openNodes.has(r);
    },
    region: (e, n) => {
      const r = n.openPath[n.openPath.length - 1];
      return e === "all" && r !== void 0 ? { kind: "open", id: r } : null;
    },
    resetsCamera: (e, n) => e.open !== n.open,
    gateReason: (e, n) => {
      const r = t.get(e)?.level ?? null;
      if (r !== null && n.visible.has(r) && !n.lasting.openNodes.has(r)) return `it is inside ${D(r)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), r = n[n.length - 1];
      return r === void 0 ? void 0 : `open ${D(r)} with "open"`;
    },
    drawn: (e, n) => Yf(t, e, n),
    drawnReason: (e, n) => {
      const r = n.lasting.openPath[n.lasting.openPath.length - 1];
      return r === void 0 ? void 0 : `while ${D(r)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (e) => {
      const { prev: n, cur: r } = e, s = [];
      if (n.lasting.open !== r.lasting.open) {
        const o = n.lasting.openPath.filter((a) => !r.lasting.openNodes.has(a)).reverse(), i = r.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a));
        s.push({ id: "open", kind: "open", targets: [...o, ...i], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const o of r.moment.packets)
        s.push({
          id: `packet:${String(o.index)}`,
          kind: "packet",
          targets: [...new Set(o.path)],
          stepOrder: o.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: fe.packetPerEdge * Math.max(1, o.path.length - 1), withPrevious: o.withPrevious, arrives: o.path[o.path.length - 1] ?? null }
        });
      return s;
    }
  };
}
function st(t) {
  return t === null ? "at the top level" : `inside ${D(t)}`;
}
function ep(t) {
  const e = [], n = (r, s, o, i) => {
    e.push({ level: r, owner: s, depth: o, path: i }), r.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, o + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Ai(t, e, n) {
  kf(n, e, t.edges ?? []), t.nodes.forEach((r, s) => {
    r.inside && Ai(r.inside, [...e, "nodes", s, "inside"], n);
  });
}
function tp(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The id ${D(s.id)} is already used at ${Nr(s.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const s of ep(e)) {
    const o = s.level.nodes.map((a) => a.id), i = s.level.groups.map((a) => a.id);
    s.depth > U.insideDepth.hard ? n.error(s.path, `Inner flows nest at most ${String(U.insideDepth.hard)} levels deep; this one is at level ${String(s.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : s.depth > U.insideDepth.recommended && n.warn(s.path, `This inner flow is at level ${String(s.depth)}; one level of "inside" reads best.`), kn(n, [...s.path, "nodes"], s.level.nodes.length, U.nodesPerLevel, "nodes on one level"), kn(n, [...s.path, "edges"], s.level.edges.length, U.edgesPerLevel, "edges on one level"), kn(n, [...s.path, "groups"], s.level.groups.length, U.groupsPerLevel, "groups on one level"), s.level.nodes.forEach((a, c) => {
      const l = [...s.path, "nodes", c];
      if (ur(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${D(a.group)} ${st(s.owner)}.`, wt(a.group, i) ?? (i.length > 0 ? `Groups here: ${Ue(i)}.` : `Add the group to "groups" ${st(s.owner)}.`)) : u.level !== s.owner && n.error([...l, "group"], `The group ${D(a.group)} is ${st(u.level)}, but this node is ${st(s.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), s.level.edges.forEach((a, c) => {
      const l = [...s.path, "edges", c];
      ur(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${D(h)} is ${Gn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== s.owner && n.error([...l, u], `The node ${D(h)} is ${st(d.level)}, but this edge is ${st(s.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${D(h)}.`, wt(h, o) ?? `Nodes ${st(s.owner)}: ${Ue(o)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), s.level.groups.forEach((a, c) => ur(n, [...s.path, "groups", c], a));
  }
  const r = t.nodeCount();
  kn(n, ["nodes"], r, U.nodesPerScene, "nodes in the scene, all levels together");
}
class np {
  constructor(e, n) {
    this.model = e, this.refs = n;
  }
  model;
  refs;
  check(e) {
    const n = this.model.scene.steps[e], r = this.refs.states[e + 1];
    if (!n || !r) return;
    const s = ["steps", e];
    if (this.refs.checkCommon(e, n), n.open !== void 0 && n.open !== null) {
      const i = [...this.model.objects.values()].filter((c) => c.hasInside).map((c) => c.id), a = this.refs.exists([...s, "open"], n.open, "open", i);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...s, "open"], `${D(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${Ue(i)}.` : 'Give the node an "inside" flow first.') : a && !r.visible.has(n.open) && this.refs.sink.error([...s, "open"], `${D(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, r)}.`, this.refs.visibilityHint(n.open));
    }
    const o = n.send ?? [];
    o.length > U.packetsPerStep.recommended && this.refs.sink.warn([...s, "send"], `${String(o.length)} packets in one step; up to ${String(U.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), o.forEach((i, a) => this.checkPacket([...s, "send", a], i, a, r));
  }
  checkPacket(e, n, r, s) {
    const o = this.refs.sink;
    Ne(o, [...e, "label"], n.label, U.packetLabel, "The packet label"), r === 0 && n.with !== void 0 && o.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], f = this.model.get(u);
      if (!f) {
        o.error(d, `No node with id ${D(u)}.`, wt(u, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        o.error(d, `${D(u)} is ${Gn(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        o.error(d, `${D(u)} is ${st(f.level)}, but the packet starts ${st(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        o.error(d, `The path visits ${D(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      s.drawn.has(u) || (o.error(d, `${D(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, s)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", f = this.model.edgesJoining(h, d);
        f.some((p) => s.drawn.has(p)) || (f.length > 0 ? o.error([...e, "path", u + 1], `The edge between ${D(h)} and ${D(d)} is not visible at this step.`, `Show ${D(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : o.error([...e, "path", u + 1], `No edge joins ${D(h)} and ${D(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function rp(t, e, n) {
  const r = n.sink;
  Ai(t, [], r);
  const s = new ss(e);
  tp(s, e, r), Ne(r, ["title"], e.title, U.sceneTitle, "The title"), Ne(r, ["summary"], e.summary, U.summary, "The summary"), yf(r, e.steps.length, n.inDeck);
  const o = new Pi(s.index, e.steps, Ii(s)), i = new np(s, o.refs(r));
  return e.steps.forEach((a, c) => i.check(c)), { model: s, states: o.states };
}
function to(t, e, n) {
  return rn(t, e, n) ? it(n) : null;
}
function Ri(t, e, n, r, s) {
  const o = /* @__PURE__ */ new Map();
  if (it(e) === null && it(n) === null) return o;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = to(t, i.id, e), c = to(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, r), u(c, s)), o.set(i.id, l);
  }
  return o;
}
function sp(t, e, n, r, s, o) {
  const i = Math.max(0, r), a = e.state(n - 1), c = e.state(n), l = s.byId.get("open"), u = l ? at(l, i) : 1, h = e.objectFrames(n, i, s, o, (_, b) => o === "reduced" ? u : Re(b ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const _ of t.objects.values()) {
    if (!_.hasInside) continue;
    const b = a.lasting.openNodes.has(_.id), y = c.lasting.openNodes.has(_.id);
    let w = y ? 1 : 0;
    l && b !== y && (o === "reduced" ? w = y ? u : 1 - u : w = y ? Pn(Re(2 * u)) : 1 - Pn(Re(2 * u - 1))), d.set(_.id, w);
  }
  const f = l ? o === "reduced" ? 1 - u : 1 - Re(2 * u) : 0, p = l ? o === "reduced" ? u : Re(2 * u - 1) : 1, g = Ri(t, a.lasting, c.lasting, f, p), x = /* @__PURE__ */ new Map(), v = [];
  for (const _ of c.moment.packets) {
    const b = s.byId.get(`packet:${String(_.index)}`);
    if (!b) continue;
    const y = t.get(_.path[0] ?? "")?.level ?? null, w = { key: `packet:${String(_.index)}`, level: y, hops: _.hops, label: _.label, tone: _.tone };
    if (o === "reduced") {
      if (i < b.start) continue;
      const M = Re((i - b.start) / fe.reduced);
      v.push({ ...w, fraction: 1, opacity: M, still: !0 });
      for (const j of _.hops) j.edge !== null && x.set(j.edge, Math.max(x.get(j.edge) ?? 0, M));
      continue;
    }
    const E = ya(s, b, i);
    E !== null && v.push({ ...w, fraction: Pn(E), opacity: 1, still: !1 });
  }
  let k = o === "full" && (v.length > 0 || s.packetSpan !== null || c.pulse.length > 0);
  if (o === "full" && !k) {
    for (const [_, b] of c.objects)
      if (b.status === "busy" && c.drawn.has(_)) {
        k = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, s, o),
    loops: k,
    step: n,
    t: i,
    motion: o,
    objects: h,
    open: d,
    forms: g,
    highlight: x,
    packets: v,
    busyPhase: Wf(i, o)
  };
}
function no(t, e, n, r, s, o) {
  const i = e.state(n), a = e.settled(n, r, s, o), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: s, objects: a.objects, open: c, forms: Ri(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function op(t, e) {
  const n = 1 - e, r = n * n * n, s = 3 * n * n * e, o = 3 * n * e * e, i = e * e * e;
  return { x: r * t[0].x + s * t[1].x + o * t[2].x + i * t[3].x, y: r * t[0].y + s * t[1].y + o * t[2].y + i * t[3].y };
}
class ji {
  points;
  lengths;
  length;
  constructor(e) {
    this.points = e.length > 0 ? e : [{ x: 0, y: 0 }], this.lengths = [0];
    let n = 0;
    for (let r = 1; r < this.points.length; r++) {
      const s = this.points[r - 1], o = this.points[r];
      n += Math.hypot(o.x - s.x, o.y - s.y), this.lengths.push(n);
    }
    this.length = n;
  }
  at(e) {
    const n = Math.max(0, Math.min(1, e)) * this.length;
    let r = 0, s = this.lengths.length - 1;
    for (; r < s - 1; ) {
      const h = r + s >> 1;
      (this.lengths[h] ?? 0) <= n ? r = h : s = h;
    }
    const o = this.points[r], i = this.points[s] ?? o, a = this.lengths[r] ?? 0, l = (this.lengths[s] ?? a) - a, u = l > 0 ? (n - a) / l : 0;
    return { point: { x: o.x + (i.x - o.x) * u, y: o.y + (i.y - o.y) * u }, angle: Math.atan2(i.y - o.y, i.x - o.x) };
  }
}
function ip(t, e = 16) {
  const n = [];
  return t.forEach((r, s) => {
    for (let o = s === 0 ? 0 : 1; o <= e; o++) n.push(op(r, o / e));
  }), n;
}
function sn(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, r = -1 / 0, s = -1 / 0;
  for (const o of t)
    e = Math.min(e, o.x), n = Math.min(n, o.y), r = Math.max(r, o.x + o.width), s = Math.max(s, o.y + o.height);
  return { x: e, y: n, width: r - e, height: s - n };
}
function Mt(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function At(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), r = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && r > 0 ? n * r : 0;
}
function _n(t, e, n) {
  if (t === 0) return e >= 0;
  const r = e / t;
  if (t < 0) {
    if (r > n[1]) return !1;
    r > n[0] && (n[0] = r);
  } else {
    if (r < n[0]) return !1;
    r < n[1] && (n[1] = r);
  }
  return !0;
}
const ht = [0, 1];
function Jt(t, e, n, r, s) {
  const o = s.x + s.width, i = s.y + s.height;
  if (t < s.x && n < s.x || t > o && n > o || e < s.y && r < s.y || e > i && r > i) return !1;
  const a = n - t, c = r - e;
  return ht[0] = 0, ht[1] = 1, !_n(-a, t - s.x, ht) || !_n(a, o - t, ht) || !_n(-c, e - s.y, ht) || !_n(c, i - e, ht) ? !1 : ht[1] - ht[0] > 0.02;
}
const Pr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Ci = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', F = {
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
function ap(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Ci : Pr}`;
}
function cp(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const Zi = "http://www.w3.org/2000/svg", ro = /* @__PURE__ */ new WeakMap();
function z(t) {
  return (Math.round(t * 100) / 100).toString();
}
function H(t, e, n) {
  let r = ro.get(t);
  r || (r = /* @__PURE__ */ new Map(), ro.set(t, r));
  const s = n === null ? null : typeof n == "number" ? z(n) : n, o = r.get(e);
  if (s === null) {
    if (o === void 0) return;
    r.delete(e), t.removeAttribute(e);
    return;
  }
  o !== s && (r.set(e, s), t.setAttribute(e, s));
}
function ee(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  H(t, "opacity", n === 1 ? null : n), H(t, "visibility", n === 0 ? "hidden" : null);
}
function lp(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function Z(t, e, n = {}, r) {
  const s = t.createElementNS(Zi, e);
  for (const [o, i] of Object.entries(n)) H(s, o, i);
  return r && r.appendChild(s), s;
}
function nt(t, e, n = 1) {
  const r = `translate(${z(t)} ${z(e)})`;
  return Math.abs(n - 1) < 1e-6 ? r : `${r} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const up = 0.35, on = { height: 19, pad: 16, overhang: 8 };
function nr(t, e) {
  return Math.ceil(e.width(t, F.badge)) + on.pad;
}
function Et(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function os(t) {
  return 1 - (1 - up) * t.dim;
}
function dn(t, e, n, r, s) {
  const o = Math.min(s, n / 2, r / 2);
  return `M${z(t + o)} ${z(e)}H${z(t + n - o)}A${z(o)} ${z(o)} 0 0 1 ${z(t + n)} ${z(e + o)}V${z(e + r - o)}A${z(o)} ${z(o)} 0 0 1 ${z(t + n - o)} ${z(e + r)}H${z(t + o)}A${z(o)} ${z(o)} 0 0 1 ${z(t)} ${z(e + r - o)}V${z(e + o)}A${z(o)} ${z(o)} 0 0 1 ${z(t + o)} ${z(e)}Z`;
}
function Tt(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Kt = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Ni {
  constructor(e, n, r = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = r;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(Z(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((r, s) => {
      const o = e[s];
      if (!o) {
        ee(r, 0);
        return;
      }
      const i = o.still ? Kt.still : Kt.start + Kt.grow * o.phase, a = n(i);
      H(r, "d", a.d), H(r, "transform", a.transform ?? null), ee(r, (o.still ? Kt.alphaStill : Kt.alpha * (1 - o.phase)) * o.opacity);
    });
  }
}
class Nt {
  constructor(e, n, r, s) {
    this.doc = e, this.order = r, this.build = s, this.group = Z(e, "g", {}, n);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
  get(e) {
    let n = this.cache.get(e);
    if (!n) {
      const r = this.build(this.doc, e);
      if (!r) return null;
      n = r;
      const s = this.order.indexOf(e);
      let o = null, i = 1 / 0;
      for (const [a, c] of this.cache) {
        const l = this.order.indexOf(a);
        l > s && l < i && (o = c.element, i = l);
      }
      this.group.insertBefore(n.element, o), this.cache.set(e, n);
    }
    return n;
  }
  draw(e, n, r) {
    H(this.group, "transform", `${nt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${z(n.rotate)})` : ""}`);
    const s = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && s.set(e.from, (s.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && s.set(e.to, (s.get(e.to) ?? 0) + e.p);
    for (const [o, i] of this.cache) s.has(o) || ee(i.element, 0);
    for (const [o, i] of s) {
      const a = this.get(o);
      a && (ee(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (r - l * 0.16));
        H(c, "cy", r === 0 ? 0 : -1.6 * Math.max(0, u)), ee(c, r === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class Li {
  constructor(e, n, r) {
    this.env = r, this.group = Z(e, "g", {}, n);
    for (let s = 0; s < 2; s++) {
      const o = Z(e, "g", {}, this.group), i = Z(e, "rect", { class: "rv-badge-box", height: on.height, y: -19 / 2, rx: on.height / 2 }, o), a = Z(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, o);
      this.pills.push({ root: o, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    H(this.group, "transform", nt(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([s, o], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (s === null || o <= 0) {
        ee(a.root, 0);
        return;
      }
      a.value !== s && (a.value = s, a.text.textContent = s, a.width = nr(s, this.env.measure));
      const c = n.align === "end" ? on.overhang - a.width : -8;
      H(a.box, "x", c), H(a.box, "width", a.width), H(a.text, "x", c + a.width / 2), ee(a.root, o);
    });
  }
}
function ke(t, e, n, r) {
  const s = { d: n };
  return r && (s.class = r), Z(t, "path", s, e);
}
function hp(t, e) {
  const n = Z(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      ke(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), Z(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      ke(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), ke(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      ke(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), ke(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      ke(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      Z(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), ke(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      ke(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), ke(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      ke(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      Z(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), ke(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      Z(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), Z(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), Z(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      ke(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      Z(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), ke(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      Z(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Di(t, e) {
  const n = Z(t, "g", { class: `rv-status rv-status-${e}` }), r = [];
  switch (e) {
    case "active":
      Z(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      Z(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let s = 0; s < 3; s++) r.push(Z(t, "circle", { cx: -6 + s * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      Z(t, "circle", { r: 8, class: "rv-chip" }, n), ke(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      Z(t, "circle", { r: 8, class: "rv-chip-strong" }, n), ke(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      Z(t, "circle", { r: 8, class: "rv-chip" }, n), ke(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: r };
}
function Hn(t, e) {
  const n = Z(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      Z(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), ke(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      Z(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), ke(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      Z(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), ke(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function dp(t) {
  const e = Z(t, "g", { class: "rv-open-sign" });
  Z(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, r] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    Z(t, "rect", { x: n, y: r, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function fp(t) {
  const e = Z(t, "g", { class: "rv-chevron" });
  return Z(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), ke(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const pp = new Set("iljtf.,;:'|!()[]{} "), mp = new Set("mwMW@%");
function gp(t) {
  return t === " " || pp.has(t) ? 0.3 : mp.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Ir = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const r of t) n += gp(r);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function vp(t) {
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
  if (!e) return Ir;
  const n = e, r = /* @__PURE__ */ new Map();
  return {
    width(s, o) {
      const i = ap(o), a = `${i}\0${s}`, c = r.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(s).width;
      return r.set(a, l), l;
    }
  };
}
function xt(t, e, n, r) {
  const s = t.split(/\s+/).filter((a) => a.length > 0);
  if (s.length === 0) return [""];
  const o = [];
  let i = "";
  for (const a of s) {
    const c = i === "" ? a : `${i} ${a}`;
    if (i === "" || r.width(c, e) <= n) {
      i = c;
      continue;
    }
    o.push(i), i = a;
  }
  return i !== "" && o.push(i), o;
}
function Ar(t, e, n) {
  let r = 0;
  for (const s of t) r = Math.max(r, n.width(s, e));
  return r;
}
class gt {
  constructor(e, n, r, s, o) {
    this.doc = e, this.font = s, this.measure = o, this.group = Z(e, "g", {}, n), this.text = Z(e, "text", { class: r, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : xt(e, this.font, n.width, this.measure), this.widths = this.lines.map((r) => this.measure.width(r, this.font)); this.spans.length < this.lines.length; ) this.spans.push(Z(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((r, s) => lp(r, this.lines[s] ?? ""));
    }
    H(this.text, "text-anchor", n.anchor), this.spans.forEach((r, s) => {
      H(r, "x", n.x), H(r, "y", n.y + s * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const r = this.layout;
    if (r) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(Z(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((s, o) => {
        const i = this.widths[o] ?? 0;
        if (o >= this.lines.length || e <= 0) {
          ee(s, 0);
          return;
        }
        const a = r.anchor === "start" ? r.x : r.anchor === "middle" ? r.x - i / 2 : r.x - i, c = r.y + o * r.line + r.line / 2 + 0.5;
        H(s, "x1", a - 1), H(s, "x2", a + i + 1), H(s, "y1", c), H(s, "y2", c), ee(s, e);
      });
    }
  }
  opacity(e) {
    ee(this.group, e);
  }
  fill(e) {
    H(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const Fe = { length: 8, half: 4.6, back: 1 }, ft = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function bp(t, e, n) {
  const r = (o) => ({ x: o.x + e, y: o.y + n }), s = (o) => o ? { ...o, x: o.x + e, y: o.y + n } : null;
  return {
    segments: t.segments.map((o) => o.map(r)),
    mid: r(t.mid),
    axis: t.axis,
    label: s(t.label),
    labelAside: s(t.labelAside),
    end: r(t.end),
    endDirection: t.endDirection,
    start: r(t.start)
  };
}
function yp(t) {
  const e = t.segments.map((g) => [...g]), n = e[e.length - 1], r = t.endDirection;
  n && (n[3] = { x: n[3].x - r.x * Fe.length, y: n[3].y - r.y * Fe.length }, n[2] = { x: n[2].x - r.x * Fe.length * 0.5, y: n[2].y - r.y * Fe.length * 0.5 });
  let s = "";
  e.forEach((g, x) => {
    x === 0 && (s += `M${z(g[0].x)} ${z(g[0].y)}`), s += `C${z(g[1].x)} ${z(g[1].y)} ${z(g[2].x)} ${z(g[2].y)} ${z(g[3].x)} ${z(g[3].y)}`;
  });
  const o = t.end, i = { x: o.x - r.x * (Fe.length + Fe.back), y: o.y - r.y * (Fe.length + Fe.back) }, a = { x: -r.y, y: r.x }, c = `M${z(o.x)} ${z(o.y)}L${z(i.x + a.x * Fe.half)} ${z(i.y + a.y * Fe.half)}L${z(i.x - a.x * Fe.half)} ${z(i.y - a.y * Fe.half)}Z`, l = ip(t.segments, ft.samples);
  let u = 0, h = 1 / 0;
  l.forEach((g, x) => {
    const v = Math.hypot(g.x - t.mid.x, g.y - t.mid.y);
    v < h && (h = v, u = x);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, f = l[Math.min(l.length - 1, u + 1)] ?? t.mid, p = new ji(l);
  return { samples: l, line: s, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Fi {
  constructor(e, n, r, s, o, i, a, c = "rv-edge") {
    this.doc = e, this.id = r, this.route = s, this.style = o, this.labelBox = i, this.geometry = yp(s), this.root = Z(e, "g", { class: c, "data-id": r }, n), this.highlight = Z(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = Z(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: Z(e, "path", { class: `rv-edge-line rv-s-${o}`, d: this.geometry.line }, this.root),
        arrow: Z(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new gt(e, this.root, "rv-edge-label", F.edgeLabel, a.measure)), this.extra = Z(e, "g", {}, this.root), this.mark = new Nt(e, this.root, un, (l, u) => ({ element: Hn(l, u), dots: [] })), this.status = new Nt(e, this.root, Mi, (l, u) => u === "active" ? { element: fp(l), dots: [] } : u === "error" || u === "off" ? Di(l, u) : null);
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
    const r = typeof e == "number" ? e : e === void 0 || e === "idle" ? 0 : 1;
    return {
      x: Ae(n.label.x, n.labelAside.x, r),
      y: Ae(n.label.y, n.labelAside.y, r),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, r = 1) {
    const s = e.visible * os(e) * r;
    if (ee(this.root, s), s <= 0) return;
    ee(this.highlight, n);
    const o = Et(e.status, "active");
    Tt(e.mark).forEach(([d, f], p) => {
      const g = this.lines[p];
      g && (g.mark !== d && (g.mark = d, H(g.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), H(g.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), H(g.line, "style", o > 0 ? `stroke-width: ${z((this.style === "data" ? ft.dataWidth : ft.width) + ft.activeExtra * o)}px` : null), ee(g.line, f), ee(g.arrow, f));
    });
    const i = Et(e.mark, "removed"), a = this.labelRect(1 - Et(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Tt(e.label).forEach(([d, f], p) => {
      const g = this.labels[p];
      if (!g) return;
      if (!a) {
        g.opacity(0);
        return;
      }
      const x = this.route.axis === "horizontal", v = this.labelBox?.textWidth ?? a.width, k = x ? a.x + c + (a.width - c - v) / 2 : a.x + c;
      g.set(d, { x: k, y: a.y, anchor: "start", width: v + 1, line: F.edgeLabel.line }), g.opacity(f), g.strike(i);
    });
    const l = a ? { x: a.x + ft.markInset, y: a.y + F.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? ft.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: ft.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(Z(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = ft.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        ee(d, 0);
        return;
      }
      H(d, "style", `stroke-width: ${z(p.still ? h.still : h.start + h.grow * p.phase)}px`), ee(d, (p.still ? h.alphaStill : h.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const je = {
  width: 1280,
  height: 720,
  pad: 36,
  maxScale: 1.35,
  minText: 11
}, T = {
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
function so(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const r = /* @__PURE__ */ new Set(), s = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (s.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (s.set(f, 1); p.length > 0; ) {
      const g = p[p.length - 1], x = n.get(g.id) ?? [];
      if (g.next >= x.length) {
        s.set(g.id, 2), p.pop();
        continue;
      }
      const v = x[g.next++], k = s.get(v.to) ?? 0;
      k === 1 ? r.add(v.id) : k === 0 && (s.set(v.to, 1), p.push({ id: v.to, next: 0 }));
    }
  }
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const f of t)
    o.set(f, []), i.set(f, []);
  for (const f of e) {
    const [p, g] = r.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    o.get(p)?.push(g), i.get(g)?.push(p);
  }
  const a = new Map(t.map((f) => [f, i.get(f)?.length ?? 0])), c = t.filter((f) => a.get(f) === 0), l = [];
  for (; c.length > 0; ) {
    const f = c.shift();
    l.push(f);
    for (const p of o.get(f) ?? []) {
      const g = (a.get(p) ?? 0) - 1;
      a.set(p, g), g === 0 && c.push(p);
    }
  }
  const u = new Set(l);
  for (const f of t) u.has(f) || l.push(f);
  const h = /* @__PURE__ */ new Map();
  for (const f of l) {
    let p = 0;
    for (const g of i.get(f) ?? []) p = Math.max(p, (h.get(g) ?? 0) + 1);
    h.set(f, p);
  }
  for (let f = 0; f < T.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const g of p) {
      const x = i.get(g) ?? [], v = o.get(g) ?? [];
      if (x.length === 0 && v.length === 0) continue;
      const k = x.length > 0 ? Math.max(...x.map((w) => h.get(w) ?? 0)) + 1 : -1 / 0, _ = v.length > 0 ? Math.min(...v.map((w) => h.get(w) ?? 0)) - 1 : 1 / 0;
      if (k > _) continue;
      const b = [...x.map((w) => (h.get(w) ?? 0) + 1), ...v.map((w) => (h.get(w) ?? 0) - 1)].sort((w, E) => w - E), y = b[Math.floor((b.length - 1) / 2)] ?? 0;
      h.set(g, Math.min(_, Math.max(k, y)));
    }
  }
  const d = Math.min(0, ...h.values());
  for (const [f, p] of h) h.set(f, p - d);
  return { rank: h, reversed: r };
}
function Ui(t, e = "units") {
  const n = t.nodes.map((M) => M.id), r = new Set(n), s = new Set(t.groups.map((M) => M.id)), o = /* @__PURE__ */ new Map();
  for (const M of t.nodes) o.set(M.id, e === "units" && M.group !== null && s.has(M.group) ? `g:${M.group}` : `n:${M.id}`);
  const i = t.edges.filter((M) => r.has(M.from) && r.has(M.to) && M.from !== M.to), a = [], c = /* @__PURE__ */ new Set();
  for (const M of t.nodes) {
    const j = o.get(M.id);
    c.has(j) || (c.add(j), a.push(j));
  }
  const l = [];
  for (const M of i) {
    const j = o.get(M.from), N = o.get(M.to);
    j !== N && l.push({ id: M.id, from: j, to: N });
  }
  const u = so(a, l), h = /* @__PURE__ */ new Set();
  for (const M of l)
    h.add(M.from), h.add(M.to);
  const d = a.filter((M) => !h.has(M));
  if (d.length > 1) {
    const M = Math.max(0, ...[...u.rank].filter(([N]) => h.has(N)).map(([, N]) => N)) + 1, j = h.size > 0 ? M : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((N, W) => u.rank.set(N, W % Math.max(1, j)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const M of a) {
    const j = t.nodes.filter((K) => o.get(K.id) === M).map((K) => K.id), N = new Set(j), W = i.filter((K) => N.has(K.from) && N.has(K.to)).map((K) => ({ id: K.id, from: K.from, to: K.to })), te = so(j, W);
    let B = 0;
    for (const K of j) {
      const oe = te.rank.get(K) ?? 0;
      p.set(K, oe), B = Math.max(B, oe);
    }
    f.set(M, B + 1);
  }
  const g = /* @__PURE__ */ new Map();
  for (const M of a) {
    const j = u.rank.get(M) ?? 0;
    g.set(j, Math.max(g.get(j) ?? 1, f.get(M) ?? 1));
  }
  const x = /* @__PURE__ */ new Map(), v = [];
  let k = 0;
  for (const M of [...g.keys()].sort((j, N) => j - N))
    x.set(M, k), k > 0 && v.push(k), k += g.get(M) ?? 1;
  const _ = /* @__PURE__ */ new Map();
  for (const M of n) {
    const j = o.get(M);
    _.set(M, (x.get(u.rank.get(j) ?? 0) ?? 0) + (p.get(M) ?? 0));
  }
  const b = /* @__PURE__ */ new Set();
  for (const M of i) (_.get(M.from) ?? 0) > (_.get(M.to) ?? 0) && b.add(M.id);
  const y = Math.max(0, k - 1);
  if (e === "units") return { rank: _, reversed: b, breaks: v, maxRank: y };
  const w = /* @__PURE__ */ new Map();
  for (const M of t.nodes) {
    if (M.group === null || !s.has(M.group)) continue;
    const j = _.get(M.id) ?? 0, N = w.get(M.group);
    w.set(M.group, N ? [Math.min(N[0], j), Math.max(N[1], j)] : [j, j]);
  }
  const E = [];
  for (let M = 1; M <= y; M++) [...w.values()].some(([j, N]) => j < M && M <= N) || E.push(M);
  return { rank: _, reversed: b, breaks: E, maxRank: y };
}
function zt(t, e) {
  const n = (r) => r.kind === "node" || r.kind === "title";
  return n(t) && n(e) ? T.nodeGap : n(t) || n(e) ? (T.nodeGap + T.dummyGap) / 2 : T.dummyGap;
}
function wp(t) {
  const e = t.right, n = [], r = /* @__PURE__ */ new Map(), s = new Set(t.groups.map((m) => m.id));
  for (const { node: m, layer: S } of t.nodes) {
    const A = e ? m.height : m.width, P = { key: `n:${m.id}`, kind: "node", layer: S, c: A, m: e ? m.width : m.height, anchor: A / 2, group: m.group !== null && s.has(m.group) ? m.group : null, node: m, pos: 0, offset: 0 };
    n.push(P), r.set(P.key, P);
  }
  for (const m of t.anchors) {
    const S = Math.max(T.thin, T.corridorShare * m.corridor), A = { key: m.key, kind: "anchor", layer: m.layer, c: S, m: 0, anchor: S / 2, group: null, pos: 0, offset: 0, ...m.pin ? { pin: m.pin } : {} };
    n.push(A), r.set(A.key, A);
  }
  const o = /* @__PURE__ */ new Map();
  for (const m of n) {
    if (m.group === null) continue;
    const S = o.get(m.group);
    o.set(m.group, S ? { first: Math.min(S.first, m.layer), last: Math.max(S.last, m.layer) } : { first: m.layer, last: m.layer });
  }
  const i = Math.min(0, ...n.map((m) => m.layer));
  for (const m of t.groups)
    o.has(m.id) || (n.push({ key: `h:${m.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: m.id, pos: 0, offset: 0 }), o.set(m.id, { first: i, last: i }));
  const a = [];
  for (const m of t.edges) {
    const S = r.get(m.from), A = r.get(m.to);
    if (!S || !A || S.layer >= A.layer) continue;
    const P = m.edge, C = S.group, I = A.group, R = S.layer, q = A.layer, X = (R + q) / 2;
    let he = R + 1;
    for (let ne = R + 1; ne < q; ne += 2) Math.abs(ne - X) < Math.abs(he - X) && (he = ne);
    const ye = [S];
    let Pe = null, Xe = null;
    const _e = Math.max(T.lineHalf, T.corridorShare * 0.5 * P.corridor);
    for (let ne = R + 1; ne < q; ne++) {
      let ze = null;
      const _t = C !== null ? o.get(C) : void 0, ut = I !== null ? o.get(I) : void 0;
      if (C !== null && C === I) ze = C;
      else {
        const Ce = _t !== void 0 && ne <= _t.last, Bt = ut !== void 0 && ne >= ut.first;
        Ce && Bt ? ze = ne - R <= q - ne ? C : I : Ce ? ze = C : Bt && (ze = I);
      }
      let Qe;
      if (ne === he && m.labelled && P.label) {
        const Ce = P.labelGap + P.statusRoom;
        Qe = e ? { key: `l:${P.id}`, kind: "label", layer: ne, c: P.label.height + Ce + _e, m: P.label.width + 2 * T.labelPadMain, anchor: P.label.height + Ce, group: ze, pos: 0, offset: 0 } : { key: `l:${P.id}`, kind: "label", layer: ne, c: _e + Ce + P.label.width, m: P.label.height + 2 * T.labelPadMain, anchor: _e, group: ze, pos: 0, offset: 0 }, Pe = Qe;
      } else {
        const Ce = Math.max(T.thin, T.corridorShare * P.corridor);
        Qe = { key: `d:${P.id}:${String(ne)}`, kind: "dummy", layer: ne, c: Ce, m: 0, anchor: Ce / 2, group: ze, pos: 0, offset: 0 };
      }
      ne === he && (Xe = Qe), n.push(Qe), ye.push(Qe);
    }
    ye.push(A), a.push({ id: P.id, edge: P, elements: ye, labelEl: Pe, midEl: Xe ?? S });
  }
  const c = new Map(t.groups.map((m) => [m.id, m.labelWidth])), l = t.flip === !0 && !e, u = e || l ? 0 : T.groupHeader, h = l ? T.groupHeader : 0;
  if (!e)
    for (const [m, S] of o) {
      const A = l ? a.some((C) => C.elements.some((I, R) => R + 1 < C.elements.length && I.layer === S.last && I.group === m && C.elements[R + 1].group !== m)) : a.some((C) => C.elements.some((I, R) => R > 0 && I.layer === S.first && I.group === m && C.elements[R - 1].group !== m)), P = l ? S.last : S.first;
      A && n.push({ key: `t:${m}`, kind: "title", layer: P, c: c.get(m) ?? 0, m: 0, anchor: 0, group: m, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((m) => m.layer)), f = Math.max(...n.map((m) => m.layer));
  for (const [m, S] of o)
    for (let A = S.first; A <= S.last; A++)
      n.some((P) => P.layer === A && P.group === m) || n.push({ key: `h:${m}:${String(A)}`, kind: "hold", layer: A, c: 0, m: 0, anchor: 0, group: m, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const m of n) p[m.layer - d]?.push(m);
  const g = (m) => m - d, x = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map(), _ = (m, S, A) => {
    let P = k.get(m);
    P || (P = /* @__PURE__ */ new Map(), k.set(m, P)), P.set(S, A);
  };
  for (const m of a)
    for (let S = 0; S + 1 < m.elements.length; S++) {
      const A = m.elements[S], P = m.elements[S + 1];
      v.set(A, [...v.get(A) ?? [], P]), x.set(P, [...x.get(P) ?? [], A]);
      const C = A.kind !== "node" && P.kind !== "node" ? 8 : A.kind !== "node" || P.kind !== "node" ? 2 : 1;
      _(A, P, C), _(P, A, C);
    }
  const b = t.nodes.map(({ node: m }) => r.get(`n:${m.id}`)).filter((m) => m !== void 0);
  _p(p, x, v, b, a);
  const y = /* @__PURE__ */ new Map();
  for (const [m, S] of o) y.set(m, { group: m, first: S.first, last: S.last, members: n.filter((A) => A.group === m), size: 0, top: 0 });
  Sp(p, a, y, g), zp(a);
  for (const m of y.values()) Op(m, p, g, x, v, k, e, c.get(m.group) ?? 0);
  Ep(p, y, x, v, k);
  const w = (m) => {
    if (m.group !== null) {
      const S = y.get(m.group);
      if (S) return S.top + m.offset;
    }
    return m.pos;
  };
  Tp(a, p, g, y, w);
  const E = Pp(a, w), M = /* @__PURE__ */ new Map();
  for (const m of a) {
    const S = m.elements[0], A = m.elements[m.elements.length - 1], P = [{ layer: S.layer, m: 0, c: E.get(`out:${m.id}`) ?? w(S) + S.anchor, el: S, side: "start" }];
    for (let C = 1; C + 1 < m.elements.length; C++) {
      const I = m.elements[C], R = w(I) + I.anchor;
      I.kind === "label" ? P.push({ layer: I.layer, m: 0, c: R, el: I, side: "start" }, { layer: I.layer, m: 0, c: R, el: I, side: "end" }) : P.push({ layer: I.layer, m: 0, c: R, el: I, side: "through" });
    }
    P.push({ layer: A.layer, m: 0, c: E.get(`in:${m.id}`) ?? w(A) + A.anchor, el: A, side: "end" });
    for (let C = 1; C < P.length; C++) {
      const I = P[C], R = P[C - 1];
      (I.el.kind === "dummy" && Math.abs(I.c - R.c) < T.snap || Math.abs(I.c - R.c) < 0.5) && (I.c = R.c);
    }
    for (let C = P.length - 2; C > 0; C--) {
      const I = P[C], R = P[C + 1];
      I.el.kind === "dummy" && Math.abs(I.c - R.c) < T.snap && (I.c = R.c);
    }
    for (let C = 1; C < P.length; C++) {
      const I = P[C], R = P[C - 1];
      I.el.kind === "node" && Math.abs(I.c - R.c) < 2 && (I.c = R.c);
    }
    M.set(m.id, P);
  }
  const j = [];
  for (const [m, S] of M)
    for (let A = 0; A + 1 < S.length; A++) {
      const P = S[A], C = S[A + 1];
      P.layer === C.layer || Math.abs(P.c - C.c) < 0.5 || j.push({ chain: m, index: A, layer: P.layer, a: P, b: C, lo: 0, hi: 0, lane: 0 });
    }
  const N = /* @__PURE__ */ new Map();
  for (const m of j) N.set(m.layer, [...N.get(m.layer) ?? [], m]);
  const W = /* @__PURE__ */ new Map(), te = (m, S) => m.el.kind === "node" ? S === "start" ? T.startClear : T.endClear : m.el.kind === "label" ? T.corner : 0;
  for (const [m, S] of N) {
    const A = xp(S.map((C) => [Math.min(C.a.c, C.b.c) - T.laneGap / 2, Math.max(C.a.c, C.b.c) + T.laneGap / 2]));
    let P = Math.max(...S.map((C) => te(C.a, "start") + te(C.b, "end"))) + 2 * T.corner + (A - 1) * T.laneGap;
    for (const C of y.values())
      C.last === m && (P += T.groupPad + T.bendClear + h), C.first === m + 1 && (P += T.groupPad + T.bendClear + u);
    W.set(g(m + 1), P);
  }
  const B = p.map((m) => Math.max(0, ...m.map((S) => S.m))), K = /* @__PURE__ */ new Map(), oe = /* @__PURE__ */ new Map();
  for (const m of y.values())
    K.set(m.group, T.groupPad + u), oe.set(m.group, T.groupPad + h);
  const ve = [...y.values()].map((m) => ({ ...m, first: g(m.first), last: g(m.last) })), ie = [];
  for (const m of a) {
    const S = m.elements[0], A = m.elements[m.elements.length - 1], P = m.edge.run ?? 0;
    P > 0 && S.kind === "node" && A.kind === "node" && ie.push({ a: g(S.layer), b: g(A.layer), half: (S.m + A.m) / 2, run: P });
  }
  let se = ao(p, B, ve, K, oe, e, W, ie);
  if (e) {
    let m = !1;
    for (const S of ve) {
      const A = io(S, se, B, oe) - oo(S, se, B, K), P = (c.get(S.group) ?? 0) + 2 * T.groupPad;
      if (A < P) {
        const C = (P - A) / 2;
        K.set(S.group, (K.get(S.group) ?? 0) + C), oe.set(S.group, (oe.get(S.group) ?? 0) + C), m = !0;
      }
    }
    m && (se = ao(p, B, ve, K, oe, e, W, ie));
  }
  const Y = (m) => se[g(m.layer)] ?? 0, re = /* @__PURE__ */ new Map();
  for (const m of b) re.set(m.node?.id ?? m.key, { m: Y(m) - m.m / 2, c: w(m), mw: m.m, cw: m.c });
  const be = /* @__PURE__ */ new Map();
  for (const m of ve) {
    const S = oo(m, se, B, K), A = io(m, se, B, oe);
    let P = 1 / 0, C = -1 / 0;
    for (const X of m.members) {
      if (X.kind === "hold" || X.kind === "title") continue;
      const he = se[g(X.layer)] ?? 0;
      P = Math.min(P, he - X.m / 2), C = Math.max(C, he + X.m / 2);
    }
    let I = P === 1 / 0 ? S : P - T.groupPad - u, R = C === -1 / 0 ? A : C + T.groupPad + h;
    const q = e ? (c.get(m.group) ?? 0) + 2 * T.groupPad : 0;
    if (R - I < q) {
      const X = (q - (R - I)) / 2;
      I = Math.max(S, I - X), R = Math.min(A, Math.max(R + X, I + q));
    }
    be.set(m.group, { m: I, c: m.top, mw: R - I, cw: m.size });
  }
  for (const m of M.values())
    for (const S of m) {
      const A = S.el, P = Y(A), C = A.node?.attach, I = S.c - w(A);
      A.kind === "node" ? S.m = S.side === "start" ? P + A.m / 2 - (C?.far(I, A.c) ?? 0) : P - A.m / 2 + (C?.near(I, A.c) ?? 0) : A.kind === "label" ? S.m = S.side === "start" ? P - A.m / 2 : P + A.m / 2 : S.m = P;
    }
  const ce = /* @__PURE__ */ new Map();
  for (const m of a) for (const S of m.elements) S.kind !== "node" && ce.set(S, m.id);
  const Ye = [...be.values()];
  for (const m of j) {
    const S = Math.min(m.a.c, m.b.c) - T.bendClear, A = Math.max(m.a.c, m.b.c) + T.bendClear, P = (R, q) => q > S && R < A;
    let C = m.a.m, I = m.b.m;
    m.a.el.kind === "node" ? C = Y(m.a.el) + m.a.el.m / 2 + T.startClear : m.a.el.kind === "label" && (C = m.a.m + T.corner), m.b.el.kind === "node" ? I = Y(m.b.el) - m.b.el.m / 2 - T.endClear : m.b.el.kind === "label" && (I = m.b.m - T.corner);
    for (const R of p[g(m.a.layer)] ?? [])
      R === m.a.el || R.kind !== "node" && R.kind !== "label" || ce.get(R) === m.chain || P(w(R), w(R) + R.c) && (C = Math.max(C, Y(R) + R.m / 2 + T.bendClear));
    for (const R of p[g(m.b.layer)] ?? [])
      R === m.b.el || R.kind !== "node" && R.kind !== "label" || ce.get(R) === m.chain || P(w(R), w(R) + R.c) && (I = Math.min(I, Y(R) - R.m / 2 - T.bendClear));
    for (const R of Ye) {
      if (!P(R.c, R.c + R.cw)) continue;
      const q = R.m, X = R.m + R.mw;
      q > m.a.m && q < m.b.m && (I = Math.min(I, q - T.bendClear)), X > m.a.m && X < m.b.m && (C = Math.max(C, X + T.bendClear));
    }
    if (I - C < 2) {
      const R = (se[g(m.a.layer)] ?? 0) + (B[g(m.a.layer)] ?? 0) / 2, q = (se[g(m.b.layer)] ?? 0) - (B[g(m.b.layer)] ?? 0) / 2, X = Math.min(m.b.m - 1, Math.max(m.a.m + 1, (R + q) / 2));
      C = X - 1, I = X + 1;
    }
    m.lo = C, m.hi = I;
  }
  for (const m of N.values()) kp(m);
  const Q = /* @__PURE__ */ new Map();
  for (const m of a) {
    const S = M.get(m.id) ?? [], A = /* @__PURE__ */ new Map();
    for (const _e of j) _e.chain === m.id && A.set(_e.index, _e.lane);
    const P = [];
    S.forEach((_e, ne) => {
      P.push({ m: _e.m, c: _e.c });
      const ze = A.get(ne), _t = S[ne + 1];
      ze !== void 0 && _t && P.push({ m: ze, c: _e.c }, { m: ze, c: _t.c });
    });
    const C = Rn(An(P));
    let I = null, R = null;
    const q = m.edge.label;
    if (q && m.labelEl) {
      const _e = Y(m.labelEl), ne = w(m.labelEl) + m.labelEl.anchor;
      e ? (I = { m: _e - q.width / 2, c: ne - m.edge.labelGap - q.height, mw: q.width, cw: q.height }, R = { ...I, c: I.c - m.edge.statusRoom }) : (I = { m: _e - q.height / 2, c: ne + m.edge.labelGap, mw: q.height, cw: q.width }, R = { ...I, c: I.c + m.edge.statusRoom });
    }
    const X = S[0], he = S[S.length - 1], ye = m.midEl, Pe = S.find((_e) => _e.el === ye), Xe = ye === m.elements[0] || !Pe ? { m: X.m, c: X.c } : { m: Y(ye), c: Pe.c };
    Q.set(m.id, { cubics: C, first: { m: X.m, c: X.c }, last: { m: he.m, c: he.c }, label: I, labelAside: R, mid: Xe });
  }
  let ue = 1 / 0, $ = -1 / 0, L = 1 / 0, J = -1 / 0;
  const G = (m) => {
    ue = Math.min(ue, m.m), $ = Math.max($, m.m + m.mw), L = Math.min(L, m.c), J = Math.max(J, m.c + m.cw);
  };
  for (const m of re.values()) G(m);
  for (const m of be.values()) G(m);
  for (const m of Q.values()) {
    for (const S of m.cubics) for (const A of S) G({ m: A.m, c: A.c, mw: 0, cw: 0 });
    m.label && G(m.label), m.labelAside && G(m.labelAside);
  }
  for (const m of p) for (const S of m) S.kind === "anchor" && G({ m: Y(S), c: w(S), mw: 0, cw: S.c });
  return ue === 1 / 0 && (ue = 0, $ = 0, L = 0, J = 0), { nodes: re, groups: be, chains: Q, extent: { m0: ue, m1: $, c0: L, c1: J } };
}
function xp(t) {
  const e = [];
  for (const [s, o] of t) e.push([s, 1], [o, -1]);
  e.sort((s, o) => s[0] - o[0] || s[1] - o[1]);
  let n = 0, r = 0;
  for (const [, s] of e)
    n += s, r = Math.max(r, n);
  return Math.max(1, r);
}
function kp(t) {
  const e = (o) => [Math.min(o.a.c, o.b.c), Math.max(o.a.c, o.b.c)], n = t.slice().sort((o, i) => e(o)[0] - e(i)[0]), r = [];
  let s = -1 / 0;
  for (const o of n) {
    const [i, a] = e(o), c = r[r.length - 1];
    c && i < s + T.laneGap ? (c.push(o), s = Math.max(s, a)) : (r.push([o]), s = a);
  }
  for (const o of r) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = o.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = o.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], u = Math.max(...l.map((f) => f.lo)), h = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const f = Math.max(0, h - u), p = d > 1 ? Math.min(T.laneGap * 1.5, f / (d - 1)) : 0, g = (u + h) / 2;
      l.forEach((x, v) => {
        x.lane = d === 1 ? (x.lo + x.hi) / 2 : g + (v - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function An(t) {
  const e = [];
  for (const n of t) {
    const r = e[e.length - 1];
    r && Math.abs(r.m - n.m) < 0.01 && Math.abs(r.c - n.c) < 0.01 || e.push(n);
  }
  for (let n = e.length - 2; n > 0; n--) {
    const r = e[n - 1], s = e[n], o = e[n + 1], i = Math.hypot(o.m - r.m, o.c - r.c) || 1, a = Math.abs((s.m - r.m) * (o.c - r.c) - (s.c - r.c) * (o.m - r.m)) / i, c = (s.m - r.m) * (o.m - s.m) + (s.c - r.c) * (o.c - s.c);
    a < 0.05 && c >= 0 && e.splice(n, 1);
  }
  return e;
}
function oo(t, e, n, r) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (r.get(t.group) ?? 0);
}
function io(t, e, n, r) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (r.get(t.group) ?? 0);
}
function ao(t, e, n, r, s, o, i, a = []) {
  const c = [], l = o ? T.minRankGapRight : T.minRankGapDown;
  let u = 0;
  for (let h = 0; h < t.length; h++) {
    if (h === 0) {
      c.push(0);
      continue;
    }
    let d = T.layerGap;
    const f = t[h]?.some((p) => p.kind === "node") ? h - 1 : h;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(h) ?? 0);
    for (const p of n)
      p.first === h && (d = Math.max(d, (r.get(p.group) ?? 0) + T.frameClear)), p.last === h - 1 && (d = Math.max(d, (s.get(p.group) ?? 0) + T.frameClear));
    u += (e[h - 1] ?? 0) / 2 + d + (e[h] ?? 0) / 2;
    for (const p of a) p.b === h && p.a < h && (u = Math.max(u, (c[p.a] ?? 0) + p.half + p.run));
    c.push(u);
  }
  return c;
}
function $p(t, e, n) {
  const r = t[n], s = t[n + 1];
  if (!r || !s || r.length === 0 || s.length === 0) return 0;
  const o = new Map(s.map((u, h) => [u, h])), i = [];
  for (const u of r) {
    const h = [];
    for (const d of e.get(u) ?? []) {
      const f = o.get(d);
      f !== void 0 && h.push(f);
    }
    h.sort((d, f) => d - f), i.push(...h);
  }
  const a = new Array(s.length + 1).fill(0);
  let c = 0, l = 0;
  for (const u of i) {
    let h = 0;
    for (let d = u + 1; d > 0; d -= d & -d) h += a[d] ?? 0;
    c += l - h;
    for (let d = u + 1; d <= s.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    l++;
  }
  return c;
}
function co(t, e) {
  let n = 0;
  for (let r = 0; r + 1 < t.length; r++) n += $p(t, e, r);
  return n;
}
function Mn(t, e) {
  let n = 0;
  for (const r of t) for (const s of e) r > s && n++;
  return n;
}
function _p(t, e, n, r, s) {
  const o = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const g = [p];
    for (; g.length > 0; ) {
      const x = g.pop();
      if (o.has(x)) continue;
      o.set(x, i++);
      const v = n.get(x) ?? [];
      for (let k = v.length - 1; k >= 0; k--) g.push(v[k]);
    }
  };
  for (const p of t) for (const g of p) g.kind === "anchor" && (e.get(g)?.length ?? 0) === 0 && a(g);
  for (const p of r) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of r) a(p);
  for (const p of s) for (const g of p.elements) o.has(g) || o.set(g, i++);
  for (const p of t) for (const g of p) o.has(g) || o.set(g, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const g = /* @__PURE__ */ new Map();
    for (const x of t)
      for (const v of x) {
        if (v.group === null) continue;
        const k = g.get(v.group) ?? { sum: 0, n: 0 };
        k.sum += p(v), k.n += 1, g.set(v.group, k);
      }
    for (const [x, v] of g) c.set(x, v.sum / v.n);
  }, u = (p) => o.get(p) ?? 0;
  l(u);
  for (let p = 0; p < t.length; p++) t[p] = lo(t[p] ?? [], u, c);
  let h = t.map((p) => p.slice()), d = co(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const g = p % 2 === 0, x = /* @__PURE__ */ new Map();
    for (const b of t) b.forEach((y, w) => x.set(y, b.length > 1 ? w / (b.length - 1) : 0.5));
    const v = g ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const b of v) {
      const y = t[b] ?? [], w = (M) => {
        const N = ((g ? e.get(M) : n.get(M)) ?? []).map((W) => x.get(W)).filter((W) => W !== void 0);
        return N.length === 0 ? x.get(M) ?? 0 : N.reduce((W, te) => W + te, 0) / N.length;
      }, E = new Map(y.map((M) => [M, w(M)]));
      t[b] = lo(y, (M) => E.get(M) ?? 0, c), t[b]?.forEach((M, j, N) => x.set(M, N.length > 1 ? j / (N.length - 1) : 0.5));
    }
    const k = /* @__PURE__ */ new Map();
    for (const b of t) b.forEach((y, w) => k.set(y, b.length > 1 ? w / (b.length - 1) : 0.5));
    l((b) => k.get(b) ?? 0), Mp(t, e, n);
    const _ = co(t, n);
    _ < d ? (d = _, h = t.map((b) => b.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = h[p] ?? [];
}
function Mp(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  for (const o of t) o.forEach((i, a) => r.set(i, a));
  const s = (o, i) => (i.get(o) ?? []).map((a) => r.get(a) ?? 0);
  for (let o = 0; o < 6; o++) {
    let i = !1;
    for (let a = 0; a < t.length; a++) {
      const c = t[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const u = c[l], h = c[l + 1];
          if (u.group !== h.group || u.kind === "title" || h.kind === "title" || u.pin || h.pin) continue;
          const d = s(u, e), f = s(h, e), p = s(u, n), g = s(h, n), x = Mn(d, f) + Mn(p, g);
          Mn(f, d) + Mn(g, p) < x && (c[l] = h, c[l + 1] = u, r.set(u, l + 1), r.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function lo(t, e, n) {
  const r = (h) => h.pin === "first" ? -1e9 : h.pin === "last" ? 1e9 : e(h), s = [], o = /* @__PURE__ */ new Map();
  for (const h of t) {
    if (h.group === null) {
      s.push({ key: r(h), els: [h], group: null });
      continue;
    }
    let d = o.get(h.group);
    d || (d = { key: 0, els: [], group: h.group }, o.set(h.group, d), s.push(d)), d.els.push(h);
  }
  const i = (h) => h.kind === "title" ? -1 / 0 : r(h);
  for (const h of o.values()) {
    h.els.sort((f, p) => i(f) - i(p));
    const d = h.els.filter((f) => f.kind !== "title");
    h.key = d.length > 0 ? d.reduce((f, p) => f + r(p), 0) / d.length : 0;
  }
  const a = s.map((h, d) => ({ entry: h, index: d }));
  a.sort((h, d) => h.entry.key - d.entry.key || h.index - d.index);
  const c = a.map((h) => h.entry), l = c.map((h, d) => h.group !== null ? d : -1).filter((h) => h >= 0), u = c.filter((h) => h.group !== null).sort((h, d) => (n.get(h.group ?? "") ?? 0) - (n.get(d.group ?? "") ?? 0) || (h.group ?? "").localeCompare(d.group ?? ""));
  return l.forEach((h, d) => {
    c[h] = u[d];
  }), c.flatMap((h) => h.els);
}
function Sp(t, e, n, r) {
  for (const s of n.values())
    for (const o of e) {
      const i = o.elements.filter((l) => l.group !== s.group && l.layer >= s.first && l.layer <= s.last && l.kind !== "node");
      if (i.length < 2) continue;
      const a = (l) => {
        const u = t[r(l.layer)] ?? [], h = u.indexOf(l), d = u.findIndex((f) => f.group === s.group);
        return d < 0 || h < 0 ? null : h < d ? "before" : "after";
      }, c = a(i[0]);
      if (c !== null)
        for (const l of i.slice(1)) {
          const u = a(l);
          if (u === c || u === null) continue;
          const h = t[r(l.layer)] ?? [];
          if (h.splice(h.indexOf(l), 1), c === "before") h.splice(h.findIndex((d) => d.group === s.group), 0, l);
          else {
            let d = -1;
            h.forEach((f, p) => {
              f.group === s.group && (d = p);
            }), h.splice(d + 1, 0, l);
          }
        }
    }
}
function Gi(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(T.portEdge, n.nearStart), Math.max(T.portEdge, n.nearEnd)] : [Math.max(T.portEdge, n.farStart), Math.max(T.portEdge, n.farEnd)] : [T.portEdge, T.portEdge];
}
function Wi(t, e) {
  return Math.max(T.portGap, Math.min(T.portCorridorMax, t + e));
}
function zp(t) {
  const e = /* @__PURE__ */ new Map(), n = (r, s, o) => {
    const i = e.get(r) ?? { near: [], far: [] };
    i[s].push(o), e.set(r, i);
  };
  for (const r of t) {
    const s = r.elements[0], o = r.elements[r.elements.length - 1];
    s.kind === "node" && n(s, "far", r.edge.corridor), o.kind === "node" && n(o, "near", r.edge.corridor);
  }
  for (const [r, s] of e) {
    let o = r.c;
    for (const i of ["near", "far"]) {
      const a = s[i], c = a.length;
      if (c < 1 || r.node?.span) continue;
      const [l, u] = Gi(r.node, i), h = Math.max(0, ...a);
      o = Math.max(o, l + u + (c - 1) * Wi(h, h) + (c > 1 ? 0 : 2 * T.portEdge));
    }
    o > r.c + 0.01 && (r.c = Math.ceil(o / 2) * 2, r.anchor = r.c / 2);
  }
}
function Op(t, e, n, r, s, o, i, a) {
  const c = new Set(t.members), l = [];
  for (let k = t.first; k <= t.last; k++) l.push((e[n(k)] ?? []).filter((_) => c.has(_)));
  for (const k of l) {
    let _ = 0;
    k.forEach((b, y) => {
      y > 0 && (_ += zt(k[y - 1], b)), b.offset = _, _ += b.c;
    });
  }
  for (let k = 0; k < 30; k++) {
    const _ = k % 2 === 0 ? l : l.slice().reverse();
    for (const b of _)
      b.forEach((y, w) => {
        if (y.kind === "title") return;
        const E = [...r.get(y) ?? [], ...s.get(y) ?? []].filter((B) => c.has(B));
        let M = y.offset;
        if (E.length > 0) {
          let B = 0, K = 0;
          for (const oe of E) {
            const ve = o.get(y)?.get(oe) ?? 1;
            B += ve * (oe.offset + oe.anchor), K += ve;
          }
          M = B / K - y.anchor;
        }
        const j = b[w - 1], N = b[w + 1], W = j ? j.offset + j.c + zt(j, y) : -1 / 0, te = N ? N.offset - y.c - zt(y, N) : 1 / 0;
        y.offset = Math.min(Math.max(M, W), Math.max(W, te));
      });
  }
  const u = l.find((k) => k.some((_) => _.kind === "title")), h = u?.find((k) => k.kind === "title");
  if (u && h) {
    const k = t.members.filter((y) => y.kind !== "hold" && y.kind !== "title");
    h.offset = k.length > 0 ? Math.min(...k.map((y) => y.offset)) : 0;
    let _ = h.offset + h.c, b = h;
    for (const y of u)
      y === h || y.kind === "hold" || (y.offset = Math.max(y.offset, _ + zt(b, y)), _ = y.offset + y.c, b = y);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const k of t.members)
    k.kind !== "hold" && (d = Math.min(d, k.offset), f = Math.max(f, k.offset + k.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = T.groupPad + (i ? T.groupHeader : 0);
  let g = f - d;
  const x = i ? T.groupHeader : a;
  let v = 0;
  g < x && (v = (x - g) / 2, g = x);
  for (const k of t.members) k.offset = k.kind === "hold" ? p + v : k.offset - d + p + v;
  t.size = p + g + T.groupPad;
}
function Ep(t, e, n, r, s) {
  const o = [], i = /* @__PURE__ */ new Map();
  for (const v of e.values()) {
    const k = { kind: "block", block: v, top: 0 };
    o.push(k);
    for (const _ of v.members) i.set(_, k);
  }
  for (const v of t)
    for (const k of v) {
      if (i.has(k)) continue;
      const _ = { kind: "el", el: k, top: 0 };
      o.push(_), i.set(k, _);
    }
  const a = (v) => v.kind === "el" ? v.el.c : v.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const v of o)
    c.set(v, /* @__PURE__ */ new Map()), l.set(v, /* @__PURE__ */ new Map());
  for (const v of t)
    for (let k = 0; k + 1 < v.length; k++) {
      const _ = v[k], b = v[k + 1], y = i.get(_), w = i.get(b);
      if (y === w) continue;
      const E = y.kind === "block" || w.kind === "block" ? T.blockGap : zt(_, b), M = l.get(y)?.get(w) ?? -1 / 0;
      E > M && (l.get(y)?.set(w, E), c.get(w)?.set(y, E));
    }
  const u = new Map(o.map((v) => [v, c.get(v)?.size ?? 0])), h = o.filter((v) => u.get(v) === 0), d = [];
  for (; h.length > 0; ) {
    const v = h.shift();
    d.push(v);
    for (const k of l.get(v)?.keys() ?? []) {
      const _ = (u.get(k) ?? 0) - 1;
      u.set(k, _), _ === 0 && h.push(k);
    }
  }
  if (d.length < o.length) {
    const v = new Set(d);
    for (const k of o) v.has(k) || d.push(k);
  }
  for (const v of d) {
    let k = 0;
    for (const [_, b] of c.get(v) ?? []) k = Math.max(k, _.top + a(_) + b);
    v.top = k;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [v, k] of i) f.set(v, k.kind === "block" ? v.offset + v.anchor : v.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const v of o) {
    const k = [], _ = v.kind === "el" ? [v.el] : v.block.members;
    for (const b of _)
      for (const y of [...n.get(b) ?? [], ...r.get(b) ?? []]) {
        const w = i.get(y);
        !w || w === v || k.push({ own: f.get(b) ?? 0, other: w, otherRel: f.get(y) ?? 0, w: s.get(b)?.get(y) ?? 1 });
      }
    p.set(v, k);
  }
  const g = /* @__PURE__ */ new Map();
  for (const v of o) g.set(v, { preds: [...c.get(v) ?? []], succs: [...l.get(v) ?? []] });
  const x = d.slice().reverse();
  for (let v = 0; v < 60; v++) {
    const k = v % 2 === 0 ? d : x;
    let _ = 0;
    for (const b of k) {
      const y = p.get(b) ?? [];
      if (y.length === 0) continue;
      let w = 0, E = 0;
      for (const B of y)
        w += B.w * (B.other.top + B.otherRel - B.own), E += B.w;
      const M = w / E;
      let j = -1 / 0, N = 1 / 0;
      const W = g.get(b);
      for (const [B, K] of W?.preds ?? []) j = Math.max(j, B.top + a(B) + K);
      for (const [B, K] of W?.succs ?? []) N = Math.min(N, B.top - a(b) - K);
      j > N && (N = j);
      const te = Math.min(Math.max(M, j), N);
      _ = Math.max(_, Math.abs(te - b.top)), b.top = te;
    }
    if (_ < 0.05 && v > 4) break;
  }
  for (const v of o)
    v.kind === "el" ? v.el.pos = v.top : v.block.top = v.top;
}
function Tp(t, e, n, r, s) {
  const o = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? r.get(l.group) : void 0;
    return h ? h.top + h.size + T.blockGap : s(l) + l.c + zt(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? r.get(l.group) : void 0;
    return h ? h.top - T.blockGap : s(l) - zt(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), f = h[d - 1], p = h[d + 1], g = s(l) + u;
    if (f && o(f, l) > g + 0.01 || p && g + l.c > i(p, l) + 0.01) return !1;
    const x = l.group !== null ? r.get(l.group) : void 0;
    if (x) {
      const v = l.offset + u;
      if (v < T.groupPad - 0.01 || v + l.c > x.size - T.groupPad + 0.01) return !1;
      l.offset = v;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? s(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : s(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = s(d) + d.anchor, p = [c(u.elements[h - 1]) - f, c(u.elements[h + 1]) - f].filter((g) => Math.abs(g) > 0.01 && Math.abs(g) < T.straightReach).sort((g, x) => Math.abs(g) - Math.abs(x));
        for (const g of p) if (a(d, g)) break;
      }
}
function Pp(t, e) {
  const n = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map(), s = (o, i, a, c, l) => {
    let u = r.get(o);
    u || (u = /* @__PURE__ */ new Map(), r.set(o, u)), u.set(i, [...u.get(i) ?? [], { key: a, other: c, corridor: l }]);
  };
  for (const o of t) {
    const i = o.elements[0], a = o.elements[o.elements.length - 1], c = o.elements[1], l = o.elements[o.elements.length - 2];
    i.kind === "node" && s(i, "far", `out:${o.id}`, e(c) + c.anchor, o.edge.corridor), a.kind === "node" && s(a, "near", `in:${o.id}`, e(l) + l.anchor, o.edge.corridor);
  }
  for (const [o, i] of r)
    for (const [a, c] of i) {
      c.sort((E, M) => E.other - M.other || E.key.localeCompare(M.key));
      const l = e(o), [u, h] = Gi(o.node, a), d = o.node?.span?.(a, o.c), f = l + (d ? d[0] : u), p = l + (d ? d[1] : o.c - h), g = Math.min(Math.max(f, l + (o.node?.attach?.centre(o.c) ?? o.c / 2)), Math.max(f, p)), x = c.length;
      if (x === 1) {
        const E = c[0];
        n.set(E.key, g);
        continue;
      }
      const v = [];
      for (let E = 0; E + 1 < x; E++) v.push(Math.max(T.portSpread, Wi(c[E].corridor, c[E + 1].corridor)));
      const k = v.reduce((E, M) => E + M, 0), _ = k > 0 ? Math.min(1, Math.max(0, p - f) / k) : 0, b = k * _;
      let y = g - b / 2;
      y < f && (y = f), y + b > p && (y = Math.max(f, p - b));
      let w = y;
      c.forEach((E, M) => {
        n.set(E.key, w), w += (v[M] ?? 0) * _;
      });
    }
  return n;
}
function uo(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const Sn = 0.5523;
function Rn(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let r = 1; r < t.length; r++) {
    const s = t[r], o = t[r + 1];
    if (!o) {
      Math.hypot(s.m - n.m, s.c - n.c) > 0.01 && e.push(uo(n, s));
      break;
    }
    const i = t[r - 1], a = Math.hypot(s.m - i.m, s.c - i.c), c = Math.hypot(o.m - s.m, o.c - s.c), l = Math.min(T.corner, a / 2, c / 2), u = { m: (s.m - i.m) / (a || 1), c: (s.c - i.c) / (a || 1) }, h = { m: (o.m - s.m) / (c || 1), c: (o.c - s.c) / (c || 1) }, d = { m: s.m - u.m * l, c: s.c - u.c * l }, f = { m: s.m + h.m * l, c: s.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(uo(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * Sn, c: d.c + u.c * l * Sn }, { m: f.m - h.m * l * Sn, c: f.c - h.c * l * Sn }, f]), n = f;
  }
  return e;
}
function Rr(t, e) {
  return Math.max(0, t.bands.findIndex(([n, r]) => e >= n && e <= r));
}
function Ip(t) {
  const e = t.extent.m0 + t.extent.m1, n = (o) => ({ m: e - o.m, c: o.c }), r = (o) => ({ ...o, m: e - o.m - o.mw }), s = /* @__PURE__ */ new Map();
  for (const [o, i] of t.chains)
    s.set(o, {
      cubics: i.cubics.map((a) => a.map(n)),
      first: n(i.first),
      last: n(i.last),
      label: i.label ? r(i.label) : null,
      labelAside: i.labelAside ? r(i.labelAside) : null,
      mid: n(i.mid)
    });
  return {
    nodes: new Map([...t.nodes].map(([o, i]) => [o, r(i)])),
    groups: new Map([...t.groups].map(([o, i]) => [o, r(i)])),
    chains: s,
    extent: t.extent
  };
}
function jr(t, e, n) {
  const r = t.direction === "right", s = new Set(t.nodes.map(($) => $.id)), i = t.edges.filter(($) => s.has($.from) && s.has($.to) && $.from !== $.to).map(($) => {
    const L = e.reversed.has($.id), J = L ? $.to : $.from, G = L ? $.from : $.to;
    return { edge: $, u: J, v: G, reversed: L, bu: Rr(n, e.rank.get(J) ?? 0), bv: Rr(n, e.rank.get(G) ?? 0) };
  }), a = i.filter(($) => $.bu !== $.bv), c = ($) => $.bv === $.bu + 1, l = [];
  n.bands.forEach(([$, L], J) => {
    const G = a.some((I) => I.bv === J) ? 1 : 0, m = { right: r, flip: n.bands.length > 1 && J % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, S = /* @__PURE__ */ new Set();
    for (const I of t.nodes) {
      const R = e.rank.get(I.id) ?? 0;
      R < $ || R > L || (S.add(I.id), m.nodes.push({ node: I, layer: 2 * (R - $ + G) }));
    }
    const A = new Set(t.nodes.filter((I) => S.has(I.id) && I.group !== null).map((I) => I.group));
    m.groups = t.groups.filter((I) => A.has(I.id) || J === 0 && !t.nodes.some((R) => R.group === I.id));
    const P = 2 * (L - $ + G + 1), C = (I) => 2 * ((e.rank.get(I) ?? 0) - $ + G);
    for (const I of i)
      if (I.bu === J && I.bv === J) m.edges.push({ edge: I.edge, from: `n:${I.u}`, to: `n:${I.v}`, labelled: !0 });
      else if (I.bu === J) {
        const R = `x:${I.edge.id}`, q = c(I);
        m.anchors.push({ key: R, layer: q ? C(I.u) + 2 : P, corridor: I.edge.corridor, ...q ? { pin: "last" } : {} }), m.edges.push({ edge: I.edge, from: `n:${I.u}`, to: R, labelled: !0 });
      } else if (I.bv === J) {
        const R = `e:${I.edge.id}`, q = c(I);
        m.anchors.push({ key: R, layer: q ? C(I.v) - 2 : 0, corridor: I.edge.corridor, ...q ? { pin: "first" } : {} }), m.edges.push({ edge: I.edge, from: R, to: `n:${I.v}`, labelled: !1 });
      }
    l.push(wp(m));
  });
  const u = n.bands.length > 1;
  for (let $ = 1; $ < l.length; $ += 2) u && (l[$] = Ip(l[$]));
  const h = ($) => $ % 2 === 0 ? "high" : "low", d = ($) => $ % 2 === 0 ? "low" : "high", f = ($) => h($.bu) === d($.bv) && !c($), p = Math.min(T.gutterLaneMax, Math.max(T.laneGap, ...a.map(($) => T.corridorShare * $.edge.corridor))), g = /* @__PURE__ */ new Map();
  for (const $ of a) {
    if (f($)) continue;
    const L = $.bv - 1;
    g.set(L, [...g.get(L) ?? [], $]);
  }
  const x = Math.max(0, ...l.map(($) => $.extent.m1 - $.extent.m0)), v = [];
  let k = 0;
  l.forEach(($, L) => {
    const J = L % 2 === 1 && u ? x - $.extent.m1 : -$.extent.m0;
    v.push({ dm: J, dc: k - $.extent.c0 });
    const G = g.get(L)?.length ?? 0;
    k += $.extent.c1 - $.extent.c0 + 2 * T.gutterPad + Math.max(0, G - 1) * p;
  });
  const _ = ($, L) => ({ m: L.m + (v[$]?.dm ?? 0), c: L.c + (v[$]?.dc ?? 0) }), b = ($, L) => ({ ...L, m: L.m + (v[$]?.dm ?? 0), c: L.c + (v[$]?.dc ?? 0) }), y = ($) => {
    const L = l[$.bu]?.chains.get($.edge.id);
    return L ? _($.bu, L.last) : { m: 0, c: 0 };
  }, w = ($) => {
    const L = l[$.bv]?.chains.get($.edge.id);
    return L ? _($.bv, L.first) : { m: 0, c: 0 };
  }, E = /* @__PURE__ */ new Map();
  for (const $ of ["high", "low"]) {
    const L = a.filter((G) => !c(G) && (h(G.bu) === $ || d(G.bv) === $)), J = (G) => f(G) ? Math.abs(w(G).c - y(G).c) : 1 / 0;
    L.sort((G, m) => J(G) - J(m) || y(G).c - y(m).c || G.edge.id.localeCompare(m.edge.id)), L.forEach((G, m) => E.set(`${$}|${G.edge.id}`, $ === "high" ? x + T.lanePad + m * T.laneGap : -20 - m * T.laneGap));
  }
  const M = /* @__PURE__ */ new Map();
  for (const [$, L] of g) {
    const J = (A) => c(A) ? Math.abs(w(A).m - y(A).m) : 1e9 + y(A).c, G = L.slice().sort((A, P) => J(P) - J(A) || A.edge.id.localeCompare(P.edge.id)), m = l[$], S = (v[$]?.dc ?? 0) + (m?.extent.c1 ?? 0) + T.gutterPad;
    G.forEach((A, P) => M.set(A, S + (G.length - 1 - P) * p));
  }
  const j = ($) => r ? { x: $.m, y: $.c } : { x: $.c, y: $.m }, N = ($) => r ? { x: $.m, y: $.c, width: $.mw, height: $.cw } : { x: $.c, y: $.m, width: $.cw, height: $.mw }, W = /* @__PURE__ */ new Map(), te = /* @__PURE__ */ new Map(), B = /* @__PURE__ */ new Map(), K = /* @__PURE__ */ new Map();
  l.forEach(($, L) => {
    for (const [J, G] of $.nodes) {
      const m = b(L, G);
      W.set(J, N(m));
      const S = e.rank.get(J) ?? 0, A = K.get(S);
      K.set(S, A ? { m0: Math.min(A.m0, m.m), m1: Math.max(A.m1, m.m + m.mw), c0: Math.min(A.c0, m.c), c1: Math.max(A.c1, m.c + m.cw) } : { m0: m.m, m1: m.m + m.mw, c0: m.c, c1: m.c + m.cw });
    }
    for (const [J, G] of $.groups) {
      const m = N(b(L, G));
      te.has(J) || te.set(J, m), B.set(J, [...B.get(J) ?? [], m]);
    }
  });
  const oe = ($, L) => L.map((J) => _($, J)), ve = /* @__PURE__ */ new Map();
  for (const $ of i) {
    const L = l[$.bu]?.chains.get($.edge.id);
    if (!L) continue;
    let J = L.cubics.map((R) => oe($.bu, R)), G = _($.bu, L.mid);
    const m = L.label ? b($.bu, L.label) : null, S = L.labelAside ? b($.bu, L.labelAside) : null;
    if ($.bu !== $.bv) {
      const R = l[$.bv]?.chains.get($.edge.id);
      if (!R) continue;
      const q = _($.bu, L.last), X = _($.bv, R.first), he = E.get(`${h($.bu)}|${$.edge.id}`) ?? x;
      if (c($)) {
        const ye = M.get($) ?? (q.c + X.c) / 2;
        J.push(...Rn(An([q, { m: q.m, c: ye }, { m: X.m, c: ye }, X]))), L.label || (G = { m: (q.m + X.m) / 2, c: ye });
      } else if (f($))
        J.push(...Rn(An([q, { m: he, c: q.c }, { m: he, c: X.c }, X]))), L.label || (G = { m: he, c: (q.c + X.c) / 2 });
      else {
        const ye = E.get(`${d($.bv)}|${$.edge.id}`) ?? 0, Pe = M.get($) ?? q.c;
        J.push(...Rn(An([q, { m: he, c: q.c }, { m: he, c: Pe }, { m: ye, c: Pe }, { m: ye, c: X.c }, X]))), L.label || (G = { m: he, c: (q.c + Pe) / 2 });
      }
      J.push(...R.cubics.map((ye) => oe($.bv, ye)));
    }
    if ($.reversed && (J = J.slice().reverse().map((R) => [R[3], R[2], R[1], R[0]])), J.length === 0) continue;
    const A = J.map((R) => R.map(j)), P = A[A.length - 1];
    let C = { x: P[3].x - P[2].x, y: P[3].y - P[2].y };
    Math.hypot(C.x, C.y) < 0.01 && (C = { x: P[3].x - P[0].x, y: P[3].y - P[0].y });
    const I = Math.hypot(C.x, C.y) || 1;
    ve.set($.edge.id, {
      id: $.edge.id,
      segments: A,
      mid: j(G),
      axis: r ? "horizontal" : "vertical",
      label: m ? N(m) : null,
      labelAside: S ? N(S) : null,
      start: A[0][0],
      end: P[3],
      endDirection: { x: C.x / I, y: C.y / I }
    });
  }
  let ie = 1 / 0, se = 1 / 0, Y = -1 / 0, re = -1 / 0;
  const be = ($) => {
    ie = Math.min(ie, $.x), se = Math.min(se, $.y), Y = Math.max(Y, $.x + $.width), re = Math.max(re, $.y + $.height);
  };
  for (const $ of W.values()) be($);
  for (const $ of B.values()) for (const L of $) be(L);
  for (const $ of ve.values()) {
    $.label && be($.label), $.labelAside && be($.labelAside);
    for (const L of $.segments) for (const J of L) be({ x: J.x, y: J.y, width: 0, height: 0 });
  }
  ie === 1 / 0 && (ie = 0, se = 0, Y = 0, re = 0);
  const ce = T.margin - ie, Ye = T.margin - se, Q = ($) => ({ x: $.x + ce, y: $.y + Ye, width: $.width, height: $.height }), ue = ($) => ({ x: $.x + ce, y: $.y + Ye });
  for (const [$, L] of W) W.set($, Q(L));
  for (const [$, L] of te) te.set($, Q(L));
  for (const [$, L] of B) B.set($, L.map(Q));
  for (const [$, L] of ve)
    ve.set($, {
      ...L,
      segments: L.segments.map((J) => J.map(ue)),
      mid: ue(L.mid),
      label: L.label ? Q(L.label) : null,
      labelAside: L.labelAside ? Q(L.labelAside) : null,
      start: ue(L.start),
      end: ue(L.end)
    });
  return {
    layout: { direction: t.direction, width: Y - ie + 2 * T.margin, height: re - se + 2 * T.margin, nodes: W, groups: te, groupParts: B, edges: ve, bands: n.bands.length },
    rankExtent: K
  };
}
function Cr(t, e, n) {
  const r = je.height - 2 * je.pad, s = je.height * n - 2 * je.pad;
  return Math.min(je.maxScale, s / Math.max(1, t), r / Math.max(1, e));
}
function Ap(t, e) {
  const n = t.maxRank, r = new Set(t.breaks), s = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) s.add(Math.round(e(0, a)));
  const o = /* @__PURE__ */ new Set(), i = [];
  for (const a of [...s].sort((c, l) => c - l)) {
    const c = [];
    let l = 0;
    for (; l <= n; ) {
      let h = l;
      for (; h + 1 <= n && e(l, h + 1) <= a + 0.5; ) h++;
      if (h < n) {
        for (let d = h; d > l; d--)
          if (r.has(d + 1) && e(l, d) >= T.foldUnitShare * a) {
            h = d;
            break;
          }
      }
      c.push([l, h]), l = h + 1;
    }
    if (c.length < 2 || c.length > T.foldMax) continue;
    const u = c.map((h) => h.join("-")).join(",");
    o.has(u) || (o.add(u), i.push({ bands: c }));
  }
  return i;
}
function Rp(t, e, n, r) {
  const s = n.direction === "right", o = n.aspect ?? 1, i = (b, y) => {
    let w = 1 / 0, E = -1 / 0, M = 1 / 0, j = -1 / 0;
    for (let N = b; N <= y; N++) {
      const W = t.rankExtent.get(N);
      W && (w = Math.min(w, W.m0), E = Math.max(E, W.m1), M = Math.min(M, W.c0), j = Math.max(j, W.c1));
    }
    return w === 1 / 0 ? { main: 0, cross: 0 } : { main: E - w, cross: j - M };
  }, a = t.layout, c = s ? a.width : a.height, l = s ? a.height : a.width, u = i(0, e.maxRank), h = Math.max(0, c - u.main), d = Math.max(0, l - u.cross), f = (b, y) => s ? Cr(b, y, o) : Cr(y, b, o), p = new Set(n.nodes.map((b) => b.id)), g = new Map(n.nodes.map((b) => [b.id, b.group])), x = n.edges.filter((b) => p.has(b.from) && p.has(b.to) && b.from !== b.to), v = f(c, l), k = [], _ = (b, y) => {
    if (!y) return !0;
    const w = T.foldTie;
    return b.zoom > y.zoom * w ? !0 : y.zoom > b.zoom * w ? !1 : b.wraps !== y.wraps ? b.wraps < y.wraps : b.inner !== y.inner ? b.inner < y.inner : b.plan.bands.length < y.plan.bands.length;
  };
  for (const b of Ap(e, (y, w) => i(y, w).main)) {
    let y = 0, w = 0;
    for (const [W, te] of b.bands) {
      const B = i(W, te);
      y = Math.max(y, B.main), w += B.cross + d * T.bandSlack;
    }
    const E = b.bands.length;
    w += d * (1 - T.bandSlack) + (E - 1) * (2 * T.gutterPad + T.laneGap), y += h + 2 * T.lanePad + 2 * T.laneGap;
    const M = (W) => Rr(b, e.rank.get(W) ?? 0);
    let j = 0, N = 0;
    for (const W of x) {
      if (M(W.from) === M(W.to)) continue;
      j++;
      const te = g.get(W.from) ?? null;
      te !== null && te === (g.get(W.to) ?? null) && N++;
    }
    k.push({ plan: b, zoom: f(y, w), wraps: j, inner: N });
  }
  return k.sort((b, y) => _(b, y) ? -1 : _(y, b) ? 1 : 0), k.filter((b) => b.zoom > v * T.foldEstimateSlack).slice(0, T.foldTry).map((b) => ({ plan: b.plan, zoom: b.zoom }));
}
function jp(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const r = [];
    n.segments.forEach((s, o) => {
      o === 0 && r.push({ x: s[0].x, y: s[0].y }), r.push({ x: s[3].x, y: s[3].y });
    }), e.push(r);
  }
  return e;
}
function Cp(t, e, n, r) {
  const s = (e.x - t.x) * (r.y - n.y) - (e.y - t.y) * (r.x - n.x);
  if (Math.abs(s) < 1e-9) return !1;
  const o = ((n.x - t.x) * (r.y - n.y) - (n.y - t.y) * (r.x - n.x)) / s, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / s;
  return o > 1e-6 && o < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function Zp(t) {
  const e = jp(t);
  let n = 0, r = 0;
  const s = (t.width + t.height) / 2, o = e.map((l) => {
    let u = 0, h = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((g, x) => {
      x > 0 && (u += Math.hypot(g.x - l[x - 1].x, g.y - l[x - 1].y)), h = Math.min(h, g.x), d = Math.min(d, g.y), f = Math.max(f, g.x), p = Math.max(p, g.y);
    }), n += u, u > s && r++, { x0: h, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let u = l + 1; u < e.length; u++) {
      const h = o[l], d = o[u];
      if (h.x1 < d.x0 || d.x1 < h.x0 || h.y1 < d.y0 || d.y1 < h.y0) continue;
      const f = e[l], p = e[u];
      for (let g = 1; g < f.length; g++) {
        const x = f[g - 1], v = f[g], k = Math.min(x.x, v.x), _ = Math.max(x.x, v.x), b = Math.min(x.y, v.y), y = Math.max(x.y, v.y);
        for (let w = 1; w < p.length; w++) {
          const E = p[w - 1], M = p[w];
          Math.max(E.x, M.x) < k || Math.min(E.x, M.x) > _ || Math.max(E.y, M.y) < b || Math.min(E.y, M.y) > y || Cp(x, v, E, M) && i++;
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
      c += Math.max(0, u.width * u.height - T.frameFill * h);
    }
  return { length: n / T.lineUnit, long: r, crossings: i, split: a, emptyFrame: c / (T.lineUnit * T.lineUnit) };
}
function Np(t) {
  return t.length + T.scoreLong * t.long + T.scoreCrossing * t.crossings + T.scoreSplit * t.split + T.scoreEmptyFrame * t.emptyFrame;
}
function Lp(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? T.readableDefault, r = (c) => Cr(c.width, c.height, e), s = t.nodes.length > T.foldTryNodes, o = t.groups.length === 0 ? ["global"] : s ? ["units"] : ["global", "units"], i = [], a = (c, l, u) => {
    const h = Zp(c);
    i.push({ layout: c, mode: l, bands: u, zoom: r(c), quality: h, score: Np(h) });
  };
  for (const c of o) {
    const l = Ui(t, c), u = jr(t, l, { bands: [[0, l.maxRank]] });
    if (a(u.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const h = r(u.layout), d = Rp(u, l, t), f = t.nodes.length <= T.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      h >= n && p.zoom < h / T.textMuchSmaller || a(jr(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function Dp(t, e) {
  const n = t.filter((r) => r.zoom >= e);
  if (n.length > 0) {
    const r = Math.max(...n.map((a) => a.zoom)), s = n.filter((a) => a.zoom >= r * T.textMuchSmaller), o = Math.min(...s.map((a) => a.score));
    return s.filter((a) => a.score <= o * T.scoreTie + T.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((r, s) => Math.abs(r.zoom - s.zoom) <= Math.max(r.zoom, s.zoom) * (1 - 1 / T.foldTieClose) ? r.score - s.score : s.zoom - r.zoom)[0];
}
function Fp(t) {
  if (t.aspect === void 0) {
    const r = Ui(t);
    return jr(t, r, { bands: [[0, r.maxRank]] }).layout;
  }
  const e = t.readable ?? T.readableDefault, n = Lp(t);
  return (Dp(n, e) ?? n[0]).layout;
}
function Up(t) {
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
const le = {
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
}, pt = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Bn(t, e, n) {
  const r = t.get(e), s = /* @__PURE__ */ new Set(), o = r?.[n];
  typeof o == "string" && s.add(o);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && s.add(a);
  }
  return [...s];
}
function Gp(t, e) {
  const n = Bn(t, e, "sublabel");
  return n.length > 0 && n.every(cp) ? F.sublabelMono : F.sublabel;
}
function Hi(t, e, n) {
  return t * F.label.line + (e > 0 ? le.subGap + e * n.line : 0);
}
function Wp(t, e, n) {
  const s = t.get(e)?.kind ?? "generic", o = Up(s), i = Gp(t, e), a = Bn(t, e, "label"), c = Bn(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const E of a) {
    const M = xt(E, F.label, le.maxText, n);
    u = Math.max(u, M.length), l = Math.max(l, Ar(M, F.label, n));
  }
  for (const E of c) {
    const M = xt(E, i, le.maxText, n);
    h = Math.max(h, M.length), l = Math.max(l, Ar(M, i, n));
  }
  l = Math.ceil(l);
  const d = Hi(u, h, i), f = o !== "person", p = f ? le.glyph + le.glyphGap : 0;
  let g = le.padX, x = le.padX, v = le.padY, k = le.padY;
  o === "cylinder" ? (v = le.capRy * 2 + 7, k = 9) : o === "pipe" ? (g = le.pipeRx * 2 + 6, x = le.pipeRx + 12) : o === "cloud" ? (g = 22, x = 22, v = 15, k = 15) : o === "page" ? x = le.padX + 4 : o === "person" && (v = 8 + le.figure + 6, k = 6, g = 8, x = 8);
  let _ = g + p + l + x, b = v + d + k;
  o === "person" ? _ = Math.max(_, 76) : _ = Math.max(_, le.minWidth), o !== "person" && (b = Math.max(b, le.minHeight + (o === "cylinder" ? 8 : 0))), _ = Math.ceil(_ / 2) * 2, b = Math.ceil(b / 2) * 2;
  const y = p + l, w = o === "person" ? (_ - l) / 2 : g + (_ - g - x - y) / 2;
  return {
    id: e,
    shape: o,
    kind: s,
    width: _,
    height: b,
    glyph: f,
    textX: o === "person" ? _ / 2 : w + p,
    textTop: v,
    textBottom: b - k,
    textWidth: l,
    centred: o === "person",
    subStyle: i
  };
}
function Hp(t, e, n) {
  const r = Bn(t, e, "label"), s = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), o = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (r.length === 0) return null;
  let i = 0, a = 1;
  for (const l of r) {
    const u = xt(l, F.edgeLabel, pt.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, Ar(u, F.edgeLabel, n));
  }
  const c = s ? pt.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * F.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: o ? pt.statusRoom : 0 };
}
const Me = {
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
}, et = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Oe = {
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
}, Te = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Rt = 11, ho = 3, zn = 6, fr = { mark: 24, badgeGap: 16, end: 8 }, fo = 13, Ee = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Bi = Math.min(F.label.size, F.edgeLabel.size, F.groupLabel.size, F.packet.size, F.frameTitle.size, F.stubName.size), Bp = je.minText / Bi, po = 1.25, Zr = 16 / 9;
function mo(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Zr) / Math.log(po));
  return Zr * po ** Math.max(-8, Math.min(8, e));
}
const an = F.stubName;
function is(t, e, n) {
  const r = e === "error" ? Ee.errorRoom : 0;
  return t === null ? (e === "event" ? Ee.eventDot : Ee.dotWidth) + r : Math.ceil(n.width(t, F.packet)) + Ee.pad + r;
}
function Vp(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const r of t.scene.steps)
    for (const s of r.send ?? []) {
      const o = is(s.label ?? null, s.tone, e);
      for (let i = 0; i + 1 < s.path.length; i++)
        for (const a of t.edgesJoining(s.path[i] ?? "", s.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, u = (c ? o : Ee.height) + 2 * Ee.clear + Ee.travel;
          n.set(a, { across: Math.max(l.across, Ee.height / 2 + Ee.clear), along: Math.max(l.along, o / 2 + Ee.clear), run: Math.max(l.run, u) });
        }
    }
  return n;
}
function On(t, e, n) {
  const r = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - r * r)));
}
function Jp(t, e) {
  const n = e - 2 * Te.side, r = Math.max(2, Math.round(n / Te.bumpWidth)), s = n / r;
  if (t < Te.side || t > e - Te.side) return Te.base;
  const o = Math.min(r - 1, Math.floor((t - Te.side) / s)), i = Te.side + (o + 0.5) * s, a = s * Te.bumpRadius, c = Te.base + Math.sqrt(Math.max(0, a * a - (s / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function go(t, e) {
  const n = e - Te.base, r = n * Te.lobe, s = (e + Te.base) / 2, o = Math.sqrt(Math.max(0, r * r - (n / 2) ** 2)), i = t - s;
  return Math.abs(i) >= r ? Te.side : Math.max(0, Te.side + o - Math.sqrt(r * r - i * i));
}
function Kp(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (r, s) => On(r - s / 2, s / 2, le.capRy), far: (r, s) => On(r - s / 2, s / 2, le.capRy), centre: (r) => r / 2 };
    case "pipe":
      return e ? { near: (r, s) => On(r - s / 2, s / 2, le.pipeRx), far: (r, s) => On(r - s / 2, s / 2, le.pipeRx), centre: (r) => r / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Oe.headCy - Oe.headR - 1, far: () => 2, centre: (s) => s / 2 };
      const r = (s) => s < Oe.shoulderTop ? n / 2 - Oe.headR - 1 : s <= Oe.shoulderBottom ? n / 2 - Oe.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: r, far: r, centre: () => (Oe.shoulderTop + Oe.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (r, s) => Math.max(0, go(r, s) - 1), far: (r, s) => Math.max(0, go(r, s) - 1), centre: (r) => (r + Te.base) / 2 } : { near: (r) => Math.max(0, Jp(r, n) - 1), far: () => 0, centre: (r) => r / 2 };
    default:
      return;
  }
}
function qp(t, e) {
  const n = t.width;
  return e ? () => [Oe.figureTop + Oe.portInset, Oe.shoulderBottom - Oe.portInset] : (r, s) => r === "near" ? [s / 2 - Oe.shoulderHalf + Oe.portInset, s / 2 + Oe.shoulderHalf - Oe.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function Vi(t, e, n) {
  let r = 0;
  const s = /* @__PURE__ */ new Set();
  for (const o of t.scene.steps) {
    const i = o.set?.[e]?.badge;
    typeof i == "string" && s.add(i);
  }
  for (const o of s) r = Math.max(r, nr(o, n));
  return r;
}
function Yp(t, e, n, r) {
  const s = Vi(t, e.id, r), o = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Rt, nearEnd: Rt, farStart: s > 0 ? fo : zn, farEnd: o ? Rt : zn } : { nearStart: Rt + ho, nearEnd: s > 0 ? Math.max(fo, s - on.overhang + ho) : zn, farStart: Rt, farEnd: o ? Rt : zn };
}
function Xp(t, e, n) {
  const r = t.get(e), s = /* @__PURE__ */ new Set([r?.label ?? ""]);
  let o = 0, i = r?.change !== null && r?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && s.add(l.label), typeof l?.badge == "string" && (o = Math.max(o, nr(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of s) a = Math.max(a, n.width(c, F.groupLabel));
  return Math.ceil(a + (i ? fr.mark : 0) + (o > 0 ? o + fr.badgeGap : 0) + fr.end);
}
function Ji(t, e) {
  const n = /* @__PURE__ */ new Set(), r = t.get(e)?.label;
  typeof r == "string" && n.add(r);
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.label;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Qp(t, e, n, r) {
  let s = 0;
  for (const o of Ji(t, e)) s = Math.max(s, n.width(o, r));
  return Math.ceil(s);
}
const Vn = " › ";
function em(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((r, s) => r[1] - s[1]), n[0][0];
}
function tm(t, e, n) {
  const r = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && r.set(a.id, Wp(t, a.id, e)), a.type === "edge") {
      const c = Hp(t, a.id, e);
      c && s.set(a.id, c);
    }
  const o = Vp(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", u = {
      direction: c.direction,
      aspect: n,
      readable: Bp,
      nodes: c.nodes.map((h) => {
        const d = r.get(h), f = t.get(h)?.group ?? null, p = { id: h, width: d?.width ?? le.minWidth, height: d?.height ?? le.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const g = Kp(d, l), x = d.shape === "person" ? qp(d, l) : void 0;
        return { ...p, reserve: Yp(t, d, l, e), ...g ? { attach: g } : {}, ...x ? { span: x } : {} };
      }),
      edges: c.edges.map((h) => t.get(h)).filter((h) => h !== void 0 && h.ends !== null).map((h) => {
        const d = s.get(h.id), f = o.get(h.id);
        return {
          id: h.id,
          from: h.ends?.[0] ?? "",
          to: h.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: pt.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((h) => ({ id: h, labelWidth: Xp(t, h, e) }))
    };
    i.set(a, u);
  }
  return { nodes: r, edgeLabels: s, inputs: i };
}
function Ki(t, e, n) {
  const { nodes: r, edgeLabels: s, inputs: o } = tm(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [g, x] of o) i.set(g, Fp(x));
  const a = i.get(St(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (g, x, v, k, _) => {
    c.set(g, { key: g, owner: x, layout: v, x: k, y: _ });
    for (const [b, y] of v.nodes) l.set(b, { x: y.x + k, y: y.y + _, width: y.width, height: y.height });
    for (const [b, y] of v.groupParts) {
      const w = y.map((E) => ({ x: E.x + k, y: E.y + _, width: E.width, height: E.height }));
      d.set(b, w), l.set(b, sn(w));
    }
  };
  f(St(null), null, a, 0, 0);
  const p = (g) => {
    const x = c.get(St(g)), v = t.level(g);
    if (!(!x || !v))
      for (const k of v.nodes) {
        const _ = i.get(St(k)), b = x.layout.nodes.get(k), y = r.get(k);
        if (!_ || !b || !y) continue;
        const w = { x: b.x + x.x, y: b.y + x.y, width: b.width, height: b.height }, M = t.ancestors(k).map((Q) => t.get(Q)?.label ?? Q).join(Vn), j = Math.max(1, ...Ji(t, k).map((Q) => xt(Q, F.label, y.textWidth, e).length)), N = Me.title + (j - 1) * F.frameTitle.line, W = F.frameTitle.size / F.label.size, te = (M ? e.width(M + Vn, F.frameTitle) : 0) + y.textWidth * W, B = Me.padX + Me.statusGap + Me.textGap + te + Me.markGap + Me.markRoom + Vi(t, k, e) + Me.badgeInset + Me.endRoom, K = [];
        for (const Q of v.edges) {
          const ue = t.get(Q), $ = x.layout.edges.get(Q);
          if (!ue?.ends || !$ || ue.ends[0] !== k && ue.ends[1] !== k) continue;
          const L = ue.ends[1] === k, J = L ? ue.ends[0] : ue.ends[1], G = L ? $.end : $.start, m = x.layout.nodes.get(J), S = em(G, b), A = S === "left" || S === "right" ? (m ? m.y + m.height / 2 : G.y) * 1e3 + G.y : (m ? m.x + m.width / 2 : G.x) * 1e3 + G.x;
          K.push({ edge: Q, other: J, side: S, incoming: L, order: A, label: s.get(Q), nameWidth: Qp(t, J, e, an) });
        }
        const oe = /* @__PURE__ */ new Map();
        for (const Q of K) oe.set(Q.side, [...oe.get(Q.side) ?? [], Q]);
        for (const Q of oe.values()) Q.sort((ue, $) => ue.order - $.order || ue.edge.localeCompare($.edge));
        const ve = (Q, ue) => ue === "left" || ue === "right" ? Math.max(et.pitchSide, (Q.label?.height ?? 0) + pt.labelGap + an.line + et.pitchPad) : Math.max(Q.nameWidth, 2 * ((Q.label?.width ?? 0) + pt.labelGap)) + et.pitchEnd, ie = (Q) => (oe.get(Q) ?? []).reduce((ue, $) => ue + ve($, Q), 0) + 2 * et.margin, se = Math.max(_.width, B, Me.minWidth, ie("top"), ie("bottom")), Y = N + Math.max(_.height, ie("left"), ie("right")), re = { x: w.x + w.width / 2 - se / 2, y: w.y + w.height / 2 - Y / 2, width: se, height: Y }, be = re.x + (se - _.width) / 2, ce = re.y + N + (Y - N - _.height) / 2, Ye = [re];
        for (const [Q, ue] of oe) {
          const $ = Q === "left" || Q === "right", L = ue.reduce((G, m) => G + ve(m, Q), 0);
          let J = $ ? re.y + N + (Y - N) / 2 - L / 2 : re.x + se / 2 - L / 2;
          for (const G of ue) {
            const m = ve(G, Q), S = J + m / 2;
            J += m;
            const A = G.label?.width ?? 0, P = G.label?.height ?? 0, C = Math.max(et.length, $ ? A + et.labelRoom : P + et.labelRoom), I = Q === "right" || Q === "bottom" ? 1 : -1, R = $ ? { x: Q === "right" ? re.x + se : re.x, y: S } : { x: S, y: Q === "bottom" ? re.y + Y : re.y }, q = $ ? { x: R.x + I * C, y: S } : { x: S, y: R.y + I * C }, X = G.incoming ? q : R, he = G.incoming ? R : q, ye = { x: (X.x + he.x) / 2, y: (X.y + he.y) / 2 }, Pe = he.x - X.x, Xe = he.y - X.y, _e = Math.hypot(Pe, Xe) || 1;
            let ne = null, ze = null;
            G.label && ($ ? (ne = { x: ye.x - A / 2, y: ye.y - pt.labelGap - P, width: A, height: P }, ze = { ...ne, y: ne.y - G.label.statusRoom }) : (ne = { x: ye.x + pt.labelGap, y: ye.y - P / 2, width: A, height: P }, ze = { ...ne, x: ne.x + G.label.statusRoom }));
            const _t = {
              segments: [[X, { x: X.x + Pe / 3, y: X.y + Xe / 3 }, { x: X.x + 2 * Pe / 3, y: X.y + 2 * Xe / 3 }, he]],
              mid: ye,
              axis: $ ? "horizontal" : "vertical",
              label: ne,
              labelAside: ze,
              start: X,
              end: he,
              endDirection: { x: Pe / _e, y: Xe / _e }
            }, ut = an.line;
            let Qe, Ce;
            if ($) {
              const It = q.x + I * et.nameGap;
              Qe = { x: It, y: S - ut / 2, anchor: Q === "right" ? "start" : "end" }, Ce = { x: Q === "right" ? It : It - G.nameWidth, y: S - ut / 2, width: G.nameWidth, height: ut };
            } else {
              const It = Q === "bottom" ? q.y + et.nameGap : q.y - et.nameGap - ut;
              Qe = { x: S, y: It, anchor: "middle" }, Ce = { x: S - G.nameWidth / 2, y: It, width: G.nameWidth, height: ut };
            }
            const Bt = sn([
              { x: Math.min(X.x, he.x), y: Math.min(X.y, he.y), width: Math.abs(Pe), height: Math.abs(Xe) },
              Ce,
              ...ze ? [ze] : [],
              ...ne ? [ne] : []
            ]);
            Ye.push(Bt);
            const da = { edge: G.edge, owner: k, other: G.other, side: Q, route: _t, name: Qe, nameRect: Ce, bounds: Bt };
            let mn = h.get(G.edge);
            mn || (mn = /* @__PURE__ */ new Map(), h.set(G.edge, mn)), mn.set(k, da);
          }
        }
        u.set(k, { id: k, rect: re, title: N, prefix: M, bounds: sn(Ye) }), f(St(k), k, _, be, ce), p(k);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: r, edgeLabels: s, rects: l, frames: u, parts: d, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const We = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, qi = 9, vo = 12, Yi = 9, bo = { probe: 6 }, mt = { node: 6, label: 3, glyph: Yi }, yo = { node: 10, edge: 6 };
function nm(t, e, n) {
  const r = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const s = le.capRy;
      return {
        body: `M0 ${z(s)}A${z(e / 2)} ${z(s)} 0 0 1 ${z(e)} ${z(s)}V${z(n - s)}A${z(e / 2)} ${z(s)} 0 0 1 0 ${z(n - s)}Z`,
        detail: `M0 ${z(s)}A${z(e / 2)} ${z(s)} 0 0 0 ${z(e)} ${z(s)}`,
        status: { x: 2, y: s + 1 },
        mark: { x: 2, y: n - s - 1 },
        badge: { x: e, y: s },
        badgeAlign: "end",
        open: { x: e - 2, y: n - s - 1 },
        ring: r
      };
    }
    case "pipe": {
      const s = le.pipeRx;
      return {
        body: `M${z(s)} 0H${z(e - s)}A${z(s)} ${z(n / 2)} 0 0 1 ${z(e - s)} ${z(n)}H${z(s)}A${z(s)} ${z(n / 2)} 0 0 1 ${z(s)} 0Z`,
        detail: `M${z(e - s)} 0A${z(s)} ${z(n / 2)} 0 0 0 ${z(e - s)} ${z(n)}`,
        status: { x: s * 0.7, y: 3 },
        mark: { x: s * 0.7, y: n - 3 },
        badge: { x: e - s * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - s * 0.4, y: n - 3 },
        ring: r
      };
    }
    case "person": {
      const s = Oe, o = e / 2, i = `M${z(o + s.headR)} ${s.headCy}A${s.headR} ${s.headR} 0 1 1 ${z(o - s.headR)} ${s.headCy}A${s.headR} ${s.headR} 0 1 1 ${z(o + s.headR)} ${s.headCy}Z`, a = z(o - s.shoulderHalf), c = z(o + s.shoulderHalf), l = `M${a} ${s.shoulderBottom}V${s.curveY}C${a} ${s.curveCtrlY} ${z(o - s.curveCtrlX)} ${s.shoulderTop} ${z(o)} ${s.shoulderTop}C${z(o + s.curveCtrlX)} ${s.shoulderTop} ${c} ${s.curveCtrlY} ${c} ${s.curveY}V${s.shoulderBottom}Z`;
      return {
        body: `${i}${l}`,
        detail: null,
        status: { x: o + s.statusDx, y: s.statusY },
        mark: { x: o + s.statusDx, y: s.markY },
        badge: { x: o + s.badgeDx, y: s.statusY },
        badgeAlign: "start",
        open: { x: o + s.openDx, y: s.markY },
        ring: { x: o - s.shoulderHalf, y: s.figureTop, width: 2 * s.shoulderHalf, height: s.shoulderBottom - s.figureTop }
      };
    }
    case "cloud": {
      const s = Te, o = (n - s.base) * s.lobe, i = e - 2 * s.side, a = Math.max(2, Math.round(i / s.bumpWidth)), c = i / a;
      let l = `M${z(s.side)} ${z(n)}H${z(e - s.side)}A${z(o)} ${z(o)} 0 0 0 ${z(e - s.side)} ${z(s.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - s.side - (u + 1) * c;
        l += `A${z(c * s.bumpRadius)} ${z(c * s.bumpRadius)} 0 0 0 ${z(h)} ${z(s.base)}`;
      }
      return l += `A${z(o)} ${z(o)} 0 0 0 ${z(s.side)} ${z(n)}Z`, {
        body: l,
        detail: null,
        status: { x: s.side + 8, y: s.base - 3 },
        mark: { x: s.side + 8, y: n },
        badge: { x: e - s.side + 4, y: s.base - 2 },
        badgeAlign: "end",
        open: { x: e - s.side + 2, y: n },
        ring: r
      };
    }
    case "page": {
      const s = le.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${z(e - s)}L${z(e)} ${z(s)}V${z(n - 4)}A4 4 0 0 1 ${z(e - 4)} ${z(n)}H4A4 4 0 0 1 0 ${z(n - 4)}Z`,
        detail: `M${z(e - s)} 0V${z(s)}H${z(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - s, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: r
      };
    }
    default:
      return { body: dn(0, 0, e, n, qi), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: r };
  }
}
function rm(t, e) {
  const n = t.ring, r = n.x + n.width / 2, s = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${z(r)} ${z(s)}) scale(${z(o)} ${z(i)}) translate(${z(-r)} ${z(-s)})` };
}
class sm {
  constructor(e, n, r, s, o, i, a, c) {
    this.id = r, this.rect = s, this.box = o, this.env = i, this.frame = a, this.paths = nm(o, s.width, s.height), this.dx = (s.width - o.width) / 2, this.dy = o.shape === "person" ? 0 : (s.height - o.height) / 2, this.local = a ? { x: a.rect.x - s.x, y: a.rect.y - s.y, width: a.rect.width, height: a.rect.height } : null, this.root = Z(e, "g", { class: `rv-node rv-kind-${o.kind}`, "data-id": r, transform: nt(s.x, s.y) }, n);
    const l = Z(e, "g", {}, this.root);
    this.rings = new Ni(e, l), this.fill = Z(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = Z(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = Z(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = Z(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: Z(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? Z(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = Z(e, "line", { class: "rv-frame-rule" }, this.root)), o.glyph && (this.kind = hp(e, o.kind), this.root.appendChild(this.kind)), this.labelGroup = Z(e, "g", {}, this.root), this.labels = [0, 1].map(() => new gt(e, this.labelGroup, "rv-label", F.label, i.measure)), a && (this.prefix = new gt(e, this.root, "rv-frame-prefix", F.frameTitle, i.measure)), this.subGroup = Z(e, "g", {}, this.root);
    const u = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new gt(e, this.subGroup, u, o.subStyle, i.measure)), a && (this.open = dp(e), this.root.appendChild(this.open), H(this.open, "transform", nt(this.paths.open.x, this.paths.open.y))), this.mark = new Nt(e, this.root, un, (h, d) => ({ element: Hn(h, d), dots: [] })), a && (this.openMark = new Nt(e, this.root, un, (h, d) => ({ element: Hn(h, d), dots: [] }))), this.status = new Nt(e, this.root, Qn, (h, d) => d === "idle" ? null : Di(h, d)), this.badge = new Li(e, this.root, i);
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
    const r = `${n ? "s" : "l"}:${e}`;
    let s = this.lineCache.get(r);
    return s === void 0 && (s = xt(e, n ? this.box.subStyle : F.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(r, s)), s;
  }
  textTop(e, n) {
    const r = Hi(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - r) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Ae(0, n.x, e), y: Ae(0, n.y, e), width: Ae(this.rect.width, n.width, e), height: Ae(this.rect.height, n.height, e) };
  }
  draw(e, n, r, s) {
    const o = e.visible * os(e);
    if (ee(this.root, o), o <= 0) return;
    const i = this.local ? Re(n) : 0, a = this.box, c = Et(e.status, "off"), l = Et(e.status, "error"), u = Et(e.mark, "removed"), h = this.morphRect(i), d = dn(h.x, h.y, h.width, h.height, Ae(qi, Me.radius, i));
    if (this.openFill) {
      H(this.openFill, "d", d);
      for (const Y of this.outlines) Y.open && H(Y.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    ee(this.fill, (1 - c) * (1 - f)), this.openFill && ee(this.openFill, f), H(this.hatch, "d", i > 0.5 ? d : this.paths.body), ee(this.hatch, l), this.detail && ee(this.detail, 1 - i), Tt(e.mark).forEach(([Y, re], be) => {
      const ce = this.outlines[be];
      if (ce) {
        if (ce.mark !== Y) {
          ce.mark = Y;
          const Ye = `rv-outline${Y ? ` rv-m-${Y}` : ""}`;
          H(ce.closed, "class", Ye), ce.open && H(ce.open, "class", Ye);
        }
        ee(ce.closed, re * (ce.open ? 1 - f : 1)), ce.open && ee(ce.open, re * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    Tt(e.label).forEach(([Y, re], be) => {
      const ce = this.labels[be];
      ce && (ce.set(Y, { x: 0, y: 0, anchor: p, width: a.textWidth, line: F.label.line }), ce.opacity(re), ce.strike(u), ce.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${z(c * 100)}%, var(--rv-text))` : null));
    });
    const g = this.textTop(e.label.to, e.sublabel.to), x = a.textX + this.dx;
    let v = x, k = g, _ = 1;
    const b = F.frameTitle.size / F.label.size, y = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * b, w = this.local, E = w ? w.y + Me.title / 2 : 0, M = w ? w.x + Me.padX + Me.statusGap + Me.textGap : 0, j = s ? `${s}${Vn}` : "", N = j ? this.env.measure.width(j, F.frameTitle) : 0;
    if (w && this.frame) {
      const Y = Math.max(1, this.lines(e.label.to, !1)), re = M + N + (a.centred ? y / 2 : 0), be = w.y + (this.frame.title - Y * F.label.line * b) / 2;
      v = Ae(x, re, i), k = Ae(g, be, i), _ = Ae(1, b, i);
    }
    H(this.labelGroup, "transform", nt(v, k, _)), this.kind && (H(this.kind, "transform", nt(x - le.glyph - le.glyphGap, g + F.label.line / 2 - le.glyph / 2)), ee(this.kind, 1 - i));
    const W = g + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * F.label.line + le.subGap);
    Tt(e.sublabel).forEach(([Y, re], be) => {
      const ce = this.subs[be];
      ce && (ce.set(Y, { x, y: W, anchor: p, width: a.textWidth, line: a.subStyle.line }), ce.opacity(re * (1 - i)));
    });
    const te = Re(2 * i - 1);
    if (this.prefix && w && (this.prefix.set(j || null, { x: h.x + (M - w.x), y: h.y + (Me.title - F.frameTitle.line) / 2, anchor: "start", width: 1e5, line: F.frameTitle.line }), this.prefix.opacity(te)), this.rule && this.frame) {
      const Y = h.y + this.frame.title;
      H(this.rule, "x1", h.x), H(this.rule, "x2", h.x + h.width), H(this.rule, "y1", Y), H(this.rule, "y2", Y), ee(this.rule, te);
    }
    const B = this.paths;
    this.open && ee(this.open, 1 - i);
    const K = w ? { x: w.x + Me.padX + Yi - 1, y: E } : B.status;
    this.status.draw(e.status, { x: Ae(B.status.x, K.x, i), y: Ae(B.status.y, K.y, i), scale: 1 }, r);
    const oe = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * _, ve = a.centred ? v + oe / 2 : v + oe, ie = Re(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: B.mark.x, y: B.mark.y, scale: 1 }, 0), ee(this.mark.group, Re(1 - 2 * i)), this.openMark.draw(e.mark, { x: ve + Me.markGap, y: k + F.label.line * _ / 2, scale: 1 }, 0), ee(this.openMark.group, ie)) : (this.mark.draw(e.mark, { x: B.mark.x, y: B.mark.y, scale: 1 }, 0), ee(this.mark.group, 1), this.openMark && ee(this.openMark.group, 0));
    const se = w ? { x: w.x + w.width - Me.badgeInset, y: E } : B.badge;
    this.badge.draw(e.badge, { x: Ae(B.badge.x, se.x, i), y: Ae(B.badge.y, se.y, i), scale: 1, align: i > 0.5 ? "end" : B.badgeAlign }), this.rings.draw(e.pulses, (Y) => i > 0 ? { d: dn(h.x - Y, h.y - Y, h.width + 2 * Y, h.height + 2 * Y, Me.radius + Y) } : rm(B, Y));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = nr(e, this.env.measure), r = this.paths.badge;
    return { x: r.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + r.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - mt.glyph, y: this.rect.y + n.y - mt.glyph, width: 2 * mt.glyph, height: 2 * mt.glyph });
    return e;
  }
}
class om {
  constructor(e, n, r, s, o) {
    this.id = r, this.rects = s, this.root = Z(e, "g", { class: "rv-group", "data-id": r }, n), this.parts = s.map((i) => {
      const a = new Ni(e, Z(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: vo };
      Z(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: Z(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new gt(e, this.root, "rv-group-label", F.groupLabel, o.measure));
      return { rect: i, outlines: l, labels: u, rings: a };
    }), this.mark = new Nt(e, this.root, un, (i, a) => ({ element: Hn(i, a), dots: [] })), this.badge = new Li(e, this.root, o);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, We.padX * 2 + this.titleWidth + 2 * We.markGap), height: We.height }));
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
    const n = e.visible * os(e);
    if (ee(this.root, n), n <= 0) return;
    const r = Et(e.mark, "removed");
    for (const i of this.parts) {
      Tt(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, H(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), ee(h.el, l));
      }), Tt(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: i.rect.x + We.padX, y: i.rect.y + We.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * We.padX), line: F.groupLabel.line }), h.opacity(l), h.strike(r), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: dn(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, vo + c) }));
    }
    const s = this.rect, o = s.y + We.top + F.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: s.x + We.padX + this.titleWidth + We.markGap, y: o, scale: We.markScale }, 0), this.badge.draw(e.badge, { x: s.x + s.width - We.badgeInset, y: o, scale: 1, align: "end" });
  }
}
class im {
  constructor(e, n, r, s, o, i) {
    this.stub = r, this.line = new Fi(e, n, r.edge, r.route, s, o, i, "rv-edge rv-stub"), this.name = new gt(e, this.line.extra, "rv-stub-name", an, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, r) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(r, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: an.line });
  }
}
class am {
  constructor(e, n, r) {
    this.env = r, this.root = Z(e, "g", { class: "rv-packet" }, n), this.halo = Z(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = Z(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = Z(e, "path", { class: "rv-packet-cross" }, this.root), this.text = Z(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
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
    const r = e === "error" ? Ee.errorRoom : 0, s = Ee.height, o = is(n, e, this.env.measure);
    this.width = o;
    const i = o / 2, a = Ee.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-s / 2}H${i - l}L${i} 0L${i - l} ${s / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : s / 2;
      c = dn(-i, -(n === null ? a : s / 2), o, n === null ? 2 * a : s, l);
    }
    if (H(this.shape, "d", c), H(this.halo, "d", c), H(this.text, "x", r / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      H(this.cross, "d", `M${z(l - 2.6)} -2.6L${z(l + 2.6)} 2.6M${z(l + 2.6)} -2.6L${z(l - 2.6)} 2.6`), ee(this.cross, 1);
    } else ee(this.cross, 0);
  }
}
class cm {
  constructor(e, n, r) {
    this.owner = r, this.root = Z(e, "g", { class: "rv-level" }, n), this.groups = Z(e, "g", {}, this.root), this.edges = Z(e, "g", {}, this.root), this.nodes = Z(e, "g", {}, this.root), this.frames = Z(e, "g", {}, this.root), this.stubs = Z(e, "g", {}, this.root), this.packets = Z(e, "g", {}, this.root);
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
class lm {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const r = n.document;
    this.model = e.model, this.aspect = mo(n.aspect), this.layout = Ki(e.model, n.measure, this.aspect), this.element = Z(r, "g", { class: "rv-scene rv-flow" });
    const s = Z(r, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = Z(r, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s), Z(r, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = Z(r, "g", { class: "rv-world" }, this.element), this.content = Z(r, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${o})`);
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
    const r = this.model.level(e);
    if (!r) return;
    const s = this.env.document, o = new cm(s, this.content, e);
    this.levels.set(e, o);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of r.groups) {
      const l = this.layout.rects.get(c), u = this.layout.parts.get(c) ?? (l ? [l] : []);
      u.length > 0 && this.groups.set(c, new om(s, o.groups, c, u, this.env));
    }
    for (const c of r.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Fi(s, o.edges, c, bp(l, i.x, i.y), h, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [g, x] of f) p.set(g, new im(s, o.stubs, x, h, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of r.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new sm(s, h ? o.frames : o.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return mo(e) === this.aspect;
  }
  state(e) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, e)));
  }
  frameBounds(e) {
    return this.layout.frames.get(e)?.bounds ?? this.layout.rects.get(e) ?? this.layout.top;
  }
  rectOf(e, n) {
    const r = this.model.get(e);
    if (!r) return;
    const s = it(n.lasting);
    if (r.type === "node") {
      if (e === s) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Mt(a, yo.node) : void 0;
    }
    if (r.type === "group") return this.layout.rects.get(e);
    if (s !== null && rn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(s)?.stub.bounds;
    const o = this.edges.get(e);
    if (!o) return;
    const i = o.labelRect(n.objects.get(e)?.status);
    return Mt(sn([...o.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), yo.edge);
  }
  bounds(e, n) {
    const r = this.state(n.step);
    if (e.kind === "all") {
      const i = it(r.lasting);
      return { rect: i !== null ? this.frameBounds(i) : this.layout.top, scale: 1 };
    }
    if (e.kind === "open") return { rect: this.frameBounds(e.id), scale: 1 };
    const s = [], o = new Set(e.ids);
    for (const i of e.ids) {
      const a = this.rectOf(i, r);
      a && s.push(a);
    }
    for (const i of this.edges.keys()) {
      const a = this.model.get(i)?.ends;
      if (o.has(i) || !a || !o.has(a[0]) || !o.has(a[1]) || !r.drawn.has(i)) continue;
      const c = this.rectOf(i, r);
      c && s.push(c);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: sn(s), scale: 1 };
  }
  anchor(e, n) {
    const r = this.model.get(e);
    if (!r) return;
    const s = this.state(n.step), o = it(s.lasting);
    if (r.type === "edge") {
      if (o !== null && rn(this.model, e, s.lasting)) {
        const u = this.stubs.get(e)?.get(o);
        if (!u) return;
        const h = u.line.labelRect(s.objects.get(e)?.status), d = u.stub.route.mid;
        return h ?? { x: d.x - 5, y: d.y - 5, width: 10, height: 10 };
      }
      const i = this.edges.get(e);
      if (!i) return;
      const a = i.geometry.mid, c = i.labelRect(s.objects.get(e)?.status), l = this.layout.edgeLabels.get(e)?.markRoom ?? 0;
      return c ? { ...c, x: c.x + l, width: Math.max(1, c.width - l) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (r.type === "group") return this.groups.get(e)?.titleRect() ?? this.layout.rects.get(e);
    if (e === o) {
      const i = this.layout.frames.get(e);
      if (i) return { x: i.rect.x, y: i.rect.y, width: i.rect.width, height: i.title };
    }
    return this.layout.rects.get(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const r = this.state(e), s = it(r.lasting), o = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!r.drawn.has(c)) continue;
      const u = r.objects.get(c);
      if (c === s && l.frame) {
        o.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      o.push(Mt(l.rect, mt.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && o.push(Mt(h, 2)), o.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      r.drawn.has(c) && o.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!r.drawn.has(c)) continue;
      const u = r.objects.get(c)?.status;
      if (s !== null && rn(this.model, c, r.lasting)) {
        const d = this.stubs.get(c)?.get(s);
        if (!d) continue;
        const f = d.line.labelRect(u);
        f && o.push(Mt(f, mt.label)), o.push(Mt(d.stub.nameRect, mt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && o.push(Mt(h, mt.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of r.moment.packets) {
      const l = is(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let f = h.lo; f <= h.hi + 0.01; f += d) {
            const p = h.line.at(h.line.length > 0 ? f / h.line.length : 0).point;
            o.push({ x: p.x - l / 2, y: p.y - Ee.height / 2, width: l, height: Ee.height });
          }
        }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(e, a), a;
  }
  trackFor(e, n, r, s) {
    const o = `${String(e)}|${n}|${String(s)}`;
    if (this.tracks.has(o)) return this.tracks.get(o) ?? null;
    const i = [];
    let a = 0;
    const c = Ee.height;
    for (const u of r) {
      const h = u.edge === null ? void 0 : this.edges.get(u.edge);
      if (!h)
        return this.tracks.set(o, null), null;
      const d = u.forward ? h.geometry.samples : [...h.geometry.samples].reverse(), f = new ji(d), p = f.length, g = (_, b) => {
        const y = f.at(_ / Math.max(1, p)).point, w = f.at(b / Math.max(1, p)).point, E = Math.hypot(w.x - y.x, w.y - y.y) || 1;
        return { x: (w.x - y.x) / E, y: (w.y - y.y) / E };
      }, x = (_) => Math.abs(_.x) * (s / 2) + Math.abs(_.y) * (c / 2) + Ee.clear;
      let v = x(g(0, Math.min(p, bo.probe))), k = p - x(g(p, Math.max(0, p - bo.probe)));
      k < v && (v = p / 2, k = p / 2), i.push({ line: f, lo: v, hi: k, start: a }), a += k - v;
    }
    const l = { hops: i, total: a, width: s };
    return this.tracks.set(o, l), l;
  }
  placePacket(e, n) {
    const r = e.hops[e.hops.length - 1];
    if (!r) return null;
    const s = (c, l) => c.line.at(c.line.length > 0 ? l / c.line.length : 0).point;
    if (n.still) return { point: s(r, r.hi), opacity: n.opacity };
    const o = n.fraction * e.total;
    let i = e.hops[0];
    for (const c of e.hops) o >= c.start - 1e-3 && (i = c);
    const a = Math.min(i.hi, i.lo + Math.max(0, o - i.start));
    return { point: s(i, a), opacity: n.opacity };
  }
  prefixOf(e, n) {
    return this.model.ancestors(e).map((r) => n.objects.get(r)?.label.to ?? this.model.get(r)?.label ?? r).join(Vn);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, H(this.pattern, "patternTransform", `scale(${z(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.groups) {
      const i = e.objects.get(s);
      i && o.draw(i);
    }
    for (const [s, o] of this.edges) {
      const i = e.objects.get(s);
      if (!i) continue;
      const a = e.forms.get(s);
      o.draw(i, e.highlight.get(s) ?? 0, a ? a.line : 1);
      const c = this.stubs.get(s);
      if (c)
        for (const [l, u] of c) {
          const h = u.stub.other;
          u.draw(i, a?.stubs.get(l) ?? 0, e.objects.get(h)?.label.to ?? this.model.get(h)?.label ?? h);
        }
    }
    for (const [s, o] of this.nodes) {
      const i = e.objects.get(s);
      i && o.draw(i, e.open.get(s) ?? 0, e.busyPhase, o.frame ? this.prefixOf(s, e) : "");
    }
    for (const [s, o] of this.levels)
      s !== null && H(o.root, "visibility", (e.open.get(s) ?? 0) > 0 ? null : "hidden");
    const r = /* @__PURE__ */ new Set();
    for (const s of e.packets) {
      const o = this.levels.get(s.level);
      if (!o) continue;
      let i = o.packetViews.get(s.key);
      i || (i = new am(this.env.document, o.packets, this.env), o.packetViews.set(s.key, i)), i.setup(s.tone, s.label);
      const a = this.trackFor(e.step, s.key, s.hops, i.width), c = a ? this.placePacket(a, s) : null;
      c && (H(i.root, "transform", nt(c.point.x, c.point.y)), ee(i.root, c.opacity), r.add(i));
    }
    for (const s of this.levels.values()) for (const o of s.packetViews.values()) r.has(o) || ee(o.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class um {
  constructor(e) {
    this.scene = e, this.model = new ss(e), this.machine = new Pi(this.model.index, e.steps, Ii(this.model));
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
  frame(e, n, r, s) {
    return e < 0 ? no(this.model, this.machine, -1, 0, s, !1) : sp(this.model, this.machine, e, n, r, s);
  }
  leaving(e, n, r) {
    return no(this.model, this.machine, e, n, r, !0);
  }
  createView(e) {
    return new lm(this, e);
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
function Xi(t) {
  return Math.max(xe.titleMin, Math.min(xe.titleMax, t * xe.titleShare - xe.titleX));
}
function hm(t, e, n) {
  return xt(t, F.title, Xi(e), n).length * F.title.line;
}
function Qi(t, e, n) {
  let r = 0;
  for (const s of t) r = Math.max(r, hm(s, e, n));
  return r > 0 ? Math.max(0, xe.titleY + r + xe.titleGap - je.pad / 2) : 0;
}
const qt = /* @__PURE__ */ new Map(), dm = 64;
function fm(t) {
  const e = JSON.stringify(t), n = qt.get(e);
  if (n) return n;
  const r = pm(t);
  if (qt.size >= dm) {
    const s = qt.keys().next().value;
    s !== void 0 && qt.delete(s);
  }
  return qt.set(e, r), r;
}
function wo(t, e, n) {
  const r = je.minText / Bi;
  return {
    width: (t * r + 2 * je.pad) / je.width * tt.width,
    height: (e * r + 2 * je.pad + n) / je.height * tt.height
  };
}
function pm(t) {
  const e = new ss(t), n = Ki(e, Ir, Zr), r = Qi(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), je.width, Ir), s = (d) => Math.max(d.width / tt.width, d.height / tt.height);
  let o = wo(n.top.width, n.top.height, r), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = wo(f.bounds.width, f.bounds.height, r);
    s(p) > s(o) && (o = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${Ue(c)})` : "", h = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: o.width,
    height: o.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${h}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function fn(t) {
  const e = {};
  for (const [n, r] of Object.entries(t)) r !== void 0 && (e[n] = r);
  return e;
}
function mm(t) {
  return fn({ ...t, id: t.id ?? xf(t.from, t.to), style: t.style ?? "sync" });
}
function gm(t) {
  return fn({ ...t });
}
function vm(t) {
  const { inside: e, ...n } = t, r = fn({ ...n });
  return e && (r.inside = ea(e)), r;
}
function ea(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(vm),
    edges: (t.edges ?? []).map(mm),
    groups: (t.groups ?? []).map(gm)
  };
}
function bm(t) {
  const { send: e, ...n } = t, r = fn({ ...n });
  return e && (r.send = e.map((s) => fn({ ...s, tone: s.tone ?? "request" }))), r;
}
function ym(t) {
  const e = ea(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(bm)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const wm = [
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
], xm = ["sync", "async", "data"], ta = ["right", "down"], km = ["request", "response", "event", "data", "error"], na = qe({
  id: Wt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: He,
  to: He,
  label: er.optional(),
  style: lt(xm).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Xn().optional(),
  ...ts
}), ra = qe({
  id: Wt,
  label: er,
  hidden: Xn().optional(),
  ...ts
}), sa = qe({
  id: Wt,
  kind: lt(wm),
  label: er,
  sublabel: Si.optional(),
  group: Wt.optional().describe("Id of a group on the same level"),
  hidden: Xn().optional(),
  get inside() {
    return $m.optional();
  },
  ...ts
}), $m = qe({
  direction: lt(ta).optional(),
  get nodes() {
    return Se(sa).min(1).max(U.nodesPerLevel.hard);
  },
  edges: Se(na).max(U.edgesPerLevel.hard).optional(),
  groups: Se(ra).max(U.groupsPerLevel.hard).optional()
}), _m = qe({
  path: Se(He).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ke().min(1).max(U.packetLabel.hard).optional(),
  tone: lt(km).optional(),
  with: Gt("previous").optional().describe("Start together with the packet before it")
}), Mm = {
  direction: lt(ta).optional(),
  nodes: Se(sa).min(1).max(U.nodesPerLevel.hard),
  edges: Se(na).max(U.edgesPerLevel.hard).optional(),
  groups: Se(ra).max(U.groupsPerLevel.hard).optional()
}, Sm = {
  send: Se(_m).max(U.packetsPerStep.hard).optional(),
  open: Ke().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, zm = tf("flow", Mm, Sm), Om = 3, Em = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Om * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${F.packet.size}px; font-weight: ${F.packet.weight}; }
`, Tm = vf({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: zm,
  css: Em,
  normalise: ym,
  check: (t, e, n) => {
    rp(t, e, n);
  },
  size: (t) => fm(t),
  engine: (t) => new um(t)
}), Pm = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Tm
}, Symbol.toStringTag, { value: "Module" })), pn = new Map(Object.values(Pm).map((t) => [t.name, t])), oa = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"], jt = "http://www.w3.org/2000/svg";
class Im {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = Dr();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: fe.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: Be(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, r, s) {
    if (e < 0) return this.base([]);
    const o = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = cn(n, s);
    i !== void 0 && a > 0 && o.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = at(r.byId.get("title"), n);
    return c !== void 0 && l > 0 && o.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(o);
  }
  leaving(e, n, r) {
    const s = this.scene.steps[e]?.title, o = cn(n, r);
    return this.base(s !== void 0 && o > 0 ? [{ key: `title:${String(e)}`, step: e, text: s, opacity: o }] : []);
  }
  createView(e) {
    return new Am(this.scene, e);
  }
}
const Ct = { x: 0, y: 0, width: 420, height: 160 };
class Am {
  element;
  world;
  content;
  constructor(e, n) {
    const r = n.document;
    this.element = r.createElementNS(jt, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = r.createElementNS(jt, "g"), this.element.appendChild(this.world), this.content = r.createElementNS(jt, "g"), this.world.appendChild(this.content);
    const s = r.createElementNS(jt, "rect");
    s.setAttribute("x", "0"), s.setAttribute("y", "0"), s.setAttribute("width", String(Ct.width)), s.setAttribute("height", String(Ct.height)), s.setAttribute("rx", "14"), s.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(s);
    const o = r.createElementNS(jt, "text");
    o.setAttribute("x", String(Ct.width / 2)), o.setAttribute("y", "70"), o.setAttribute("class", "rv-placeholder-title"), o.textContent = e.title, this.content.appendChild(o);
    const i = r.createElementNS(jt, "text");
    i.setAttribute("x", String(Ct.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Ct }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Ct }], lines: [] };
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
const Rm = { drawn: pn, named: oa };
function ia(t) {
  return pf(t, Rm);
}
function jm(t) {
  const e = pn.get(t.template);
  return e ? e.engine(t) : new Im(t);
}
function aa(t) {
  return new mf(t, jm);
}
function ca(t) {
  const e = ia(t);
  if (!e.ok) throw new So(e.issues, e.warnings);
  return aa(e.value);
}
function tg(t) {
  const e = ca(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const Cm = `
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
  font-family: ${Pr};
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
.rv-root text { font-family: ${Pr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Ci}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${F.frameTitle.size}px; font-weight: ${F.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${F.stubName.size}px; font-weight: ${F.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${F.label.size}px; font-weight: ${F.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${F.sublabel.size}px; font-weight: ${F.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${F.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${F.groupLabel.size}px; font-weight: ${F.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${F.edgeLabel.size}px; font-weight: ${F.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${F.badge.size}px; font-weight: ${F.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${F.title.size}px; font-weight: ${F.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${F.callout.size}px; font-weight: ${F.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function Zm(t) {
  return Cm.replace(/PREFIX/g, t);
}
const la = {
  maxScale: je.maxScale,
  pad: je.pad
};
function ua(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function pr(t, e) {
  const n = t.rect, r = Math.max(1, e.width - 2 * e.pad), s = Math.max(1, e.height - e.top - 2 * e.pad), o = r / Math.max(1, n.width), i = s / Math.max(1, n.height), a = la.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(o, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Nm(t, e, n, r) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const s = ua(r), o = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: o };
  const a = s.x + e.zoom * (t.cx - e.cx) / (1 - i), c = s.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - s.x) / t.zoom + t.cx, u = (c - s.y) / t.zoom + t.cy;
  return { cx: l - (a - s.x) / o, cy: u - (c - s.y) / o, zoom: o };
}
function en(t, e) {
  const n = ua(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function mr(t, e, n, r) {
  const s = en(t, e);
  return { x: s.x + n * s.scale, y: s.y + r * s.scale };
}
const we = {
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
class Lm {
  constructor(e, n, r) {
    this.doc = e, this.measure = r, this.root = Z(e, "g", { class: "rv-hud" }, n), this.noteLayer = Z(e, "g", {}, this.root), this.titleLayer = Z(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const r = /* @__PURE__ */ new Set(), s = Xi(n);
    for (const o of e) {
      r.add(o.key);
      let i = this.titles.get(o.key);
      if (!i) {
        const a = Z(this.doc, "g", {}, this.titleLayer), c = Z(this.doc, "rect", { class: "rv-title-rule", x: xe.titleX, y: xe.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new gt(this.doc, a, "rv-title-text", F.title, this.measure) }, this.titles.set(o.key, i);
      }
      i.text.set(o.text, { x: xe.titleX + 13, y: xe.titleY, anchor: "start", width: s, line: F.title.line }), H(i.rule, "height", Math.max(1, i.text.lineCount()) * F.title.line - 4), ee(i.root, o.opacity);
    }
    for (const [o, i] of this.titles)
      r.has(o) || (i.root.remove(), this.titles.delete(o));
  }
  noteSize(e, n = xe.noteMax) {
    const r = xt(e, F.callout, n, this.measure);
    let s = 0;
    for (const o of r) s = Math.max(s, this.measure.width(o, F.callout));
    return { width: Math.ceil(s) + 2 * xe.notePadX, height: r.length * F.callout.line + 2 * xe.notePadY, lines: r };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, r, s, o, i = []) {
    const a = we.bigShare * o.width * o.height, c = i.filter((u) => u.width * u.height <= a);
    let l = null;
    return [xe.noteMax, ...we.narrower.filter((u) => u < xe.noteMax)].forEach((u, h) => {
      if (l && l.score < we.cover) return;
      const d = this.placeWrapped(e, u, n, r, s, o, c), f = d.score + h * we.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: xe.noteMax };
  }
  placeWrapped(e, n, r, s, o, i, a) {
    const c = this.noteSize(e, n), l = c.width, u = c.height, h = r.x + r.width / 2, d = r.y + r.height / 2, f = (w) => Math.max(i.x, Math.min(i.x + i.width - l, w)), p = (w) => Math.max(i.y, Math.min(i.y + i.height - u, w)), g = [];
    for (const w of we.rings) {
      const E = xe.noteGap + w;
      for (const M of we.angles) {
        const j = Math.cos(M * Math.PI / 180), N = -Math.sin(M * Math.PI / 180), W = Math.min(
          Math.abs(j) > 1e-6 ? (r.width / 2 + E + l / 2) / Math.abs(j) : 1 / 0,
          Math.abs(N) > 1e-6 ? (r.height / 2 + E + u / 2) / Math.abs(N) : 1 / 0
        );
        g.push([f(h + j * W - l / 2), p(d + N * W - u / 2)]);
      }
    }
    const x = Math.min(we.grid, Math.max(we.gridMin, Math.round(Math.min(i.width, i.height) / we.gridCells)));
    for (let w = i.y; w <= i.y + i.height - u; w += x)
      for (let E = i.x; E <= i.x + i.width - l; E += x) g.push([E, w]);
    const v = (w) => At(w, r) >= 0.5 * Math.min(w.width * w.height, r.width * r.height), k = s.rects.filter((w) => !v(w)), _ = [];
    for (const w of s.lines)
      for (let E = 0; E + 1 < w.length; E++) {
        const M = w[E], j = w[E + 1];
        _.push([M.x, M.y, j.x, j.y]);
      }
    let b = g[0] ?? [h, d], y = 1 / 0;
    return g.forEach(([w, E], M) => {
      const j = { x: w, y: E, width: l, height: u }, N = Math.max(w, Math.min(h, w + l)), W = Math.max(E, Math.min(d, E + u)), te = Math.max(r.x, Math.min(N, r.x + r.width)), B = Math.max(r.y, Math.min(W, r.y + r.height));
      let K = M * we.order + Math.hypot(N - te, W - B) * we.length;
      At(j, r) > 0 && (K += we.forbid);
      for (const ie of a) (At(j, ie) > 0 || At(ie, r) === 0 && Jt(N, W, te, B, ie)) && (K += we.forbid);
      for (const ie of o) {
        if (K >= y) return;
        At(j, ie.bubble) > 0 && (K += we.forbid), Jt(N, W, te, B, ie.bubble) && (K += we.forbid);
        const [se, Y, re, be] = ie.leader;
        Jt(se, Y, re, be, j) && (K += we.forbid);
      }
      let oe = 0, ve = 0;
      for (const ie of k) {
        if (K >= y) return;
        const se = At(j, ie);
        se > 0 && (oe += se, ve++), Jt(N, W, te, B, ie) && (K += we.leaderText);
      }
      oe > 0 && (K += we.cover + ve * we.object + oe * we.area);
      for (const [ie, se, Y, re] of _) {
        if (K >= y) return;
        Jt(ie, se, Y, re, j) && (K += we.line);
      }
      K < y && (y = K, b = [w, E]);
    }), { score: y, placement: { dx: b[0] - h, dy: b[1] - d, width: l, height: u, wrap: n } };
  }
  leader(e, n) {
    const r = e.x + e.width / 2, s = e.y + e.height / 2, o = r + n.dx, i = s + n.dy, a = Math.max(o, Math.min(r, o + n.width)), c = Math.max(i, Math.min(s, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), u = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, u];
  }
  drawNote(e, n, r) {
    let s = this.notes.get(e.key);
    if (!s) {
      const f = Z(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [k, _] of this.notes) xo(k, e.key) > 0 && (p === null || xo(k, this.keyOf(p)) < 0) && (p = _.root);
      this.noteLayer.insertBefore(f, p);
      const g = Z(this.doc, "line", { class: "rv-note-leader" }, f), x = Z(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), v = Z(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      s = { root: f, box: v, leader: g, dot: x, text: new gt(this.doc, f, "rv-note-text", F.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, s);
    }
    const o = n.x + n.width / 2, i = n.y + n.height / 2, a = o + r.dx, c = i + r.dy;
    H(s.box, "x", a), H(s.box, "y", c), H(s.box, "width", r.width), H(s.box, "height", r.height), s.text.set(e.text, { x: a + xe.notePadX, y: c + xe.notePadY, anchor: "start", width: r.wrap + 1, line: F.callout.line });
    const l = Math.max(a, Math.min(o, a + r.width)), u = Math.max(c, Math.min(i, c + r.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return H(s.leader, "x1", l), H(s.leader, "y1", u), H(s.leader, "x2", h), H(s.leader, "y2", d), H(s.dot, "cx", h), H(s.dot, "cy", d), ee(s.root, e.opacity), { x: a, y: c, width: r.width, height: r.height };
  }
  keyOf(e) {
    for (const [n, r] of this.notes) if (r.root === e) return n;
    return "";
  }
  retainNotes(e) {
    for (const [n, r] of this.notes)
      e.has(n) || (r.root.remove(), this.notes.delete(n));
  }
  clear() {
    this.drawTitles([], 0), this.retainNotes(/* @__PURE__ */ new Set());
  }
}
function xo(t, e) {
  const n = t.split(":").map((s) => /^\d+$/.test(s) ? Number(s) : s), r = e.split(":").map((s) => /^\d+$/.test(s) ? Number(s) : s);
  for (let s = 0; s < Math.max(n.length, r.length); s++) {
    const o = n[s], i = r[s];
    if (o !== i)
      return o === void 0 ? -1 : i === void 0 ? 1 : typeof o == "number" && typeof i == "number" ? o - i : String(o) < String(i) ? -1 : 1;
  }
  return 0;
}
function ha(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: vp(t),
    observeSize: (n, r) => {
      const s = () => {
        const i = n.getBoundingClientRect();
        r(i.width, i.height);
      }, o = e?.ResizeObserver;
      if (o) {
        const i = new o((a) => {
          const c = a[a.length - 1];
          c && r(c.contentRect.width, c.contentRect.height);
        });
        return i.observe(n), s(), () => i.disconnect();
      }
      return s(), e?.addEventListener("resize", s), () => e?.removeEventListener("resize", s);
    },
    media: (n) => {
      const r = e?.matchMedia?.(n);
      return r ? {
        matches: () => r.matches,
        subscribe: (s) => (r.addEventListener("change", s), () => r.removeEventListener("change", s))
      } : null;
    }
  };
}
const Dm = ["light", "dark", "auto"], Fm = ["full", "reduced", "auto"], ko = ["step", "error", "select", "interact"], $o = zo([]);
let Um = 0;
const Gm = 16 / 9;
class as {
  constructor(e, n, r, s, o) {
    this.host = e, this.program = o ?? ca(r);
    const i = s.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = _o(s.theme ?? "auto"), this.motionSetting = Mo(s.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Um)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Zm(this.prefix), ...[...pn.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(Zi, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = Z(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Lm(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = $o;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Gm;
  }
  createView(e) {
    const n = this.root.ownerDocument, r = this.views.get(e.index), s = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    H(s.element, "visibility", "hidden"), r ? (r.view.element.replaceWith(s.element), r.view.destroy()) : this.stage.appendChild(s.element), this.views.set(e.index, { view: s, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : $o, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const e = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    e.size === this.activeRetiming.size && [...e].every(([r, s]) => this.activeRetiming.get(r) === s) || this.current < 0 || (this.activeRetiming = new Map(e), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(e, n) {
    const r = this.listeners.get(e);
    if (!r || r.size === 0) {
      e === "error" && console.error(n);
      return;
    }
    for (const s of [...r])
      try {
        s(n);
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
    const r = e >= 0 && (n.animate ?? e === this.current + 1);
    this.settle(!1), this.enterStep(e, r), this.running = !0;
    const s = new Promise((o) => {
      this.pending = { resolve: o, kind: r ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(e), s;
  }
  next() {
    return this.guard(), this.current + 1 >= this.program.length ? Promise.resolve({ completed: !0 }) : this.setStep(this.current + 1);
  }
  prev() {
    return this.guard(), this.current <= -1 ? Promise.resolve({ completed: !0 }) : this.setStep(this.current - 1, { animate: !1 });
  }
  seek(e, n) {
    if (this.guard(), this.checkStep(e), typeof n != "number" || !Number.isFinite(n) || n < 0) throw new RangeError(`The time must be a finite number of at least 0; got ${String(n)}.`);
    const r = e !== this.current;
    this.runWithin = null, this.settle(!1), r ? this.enterStep(e, !0) : this.refreshRetiming(), this.t = e >= 0 ? n : 0, this.running = !1, this.lastTime = null, r && this.emitStep(e), this.drawNow();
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
    const r = new Set(this.program.timeline(e).actions.map((o) => o.id));
    for (const [o, i] of Object.entries(n)) {
      if (!r.has(o)) throw new RangeError(`Step ${String(e)} has no action ${JSON.stringify(o)}.`);
      if (i !== null && (typeof i != "number" || !Number.isFinite(i) || i < 0)) throw new RangeError(`The start of ${JSON.stringify(o)} must be a finite number of at least 0, or null; got ${String(i)}.`);
    }
    const s = new Map(this.retimings.get(e) ?? []);
    for (const [o, i] of Object.entries(n))
      i === null ? s.delete(o) : s.set(o, i);
    s.size === 0 ? this.retimings.delete(e) : this.retimings.set(e, s), this.stepsCache = null;
  }
  setTheme(e) {
    this.guard(), this.themeSetting = _o(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = Mo(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !ko.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${ko.join(", ")}.`);
    if (typeof n != "function") throw new TypeError("The handler must be a function.");
    let r = this.listeners.get(e);
    return r || (r = /* @__PURE__ */ new Set(), this.listeners.set(e, r)), r.add(n), () => {
      r.delete(n);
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
    const r = this.hasSize(), s = Math.max(0, e), o = Math.max(0, n);
    if (!(r && s === this.width && o === this.height)) {
      if (this.width = s, this.height = o, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), r && !this.hasSize() && this.settle(!0), this.hasSize())
        for (const i of [...this.views.values()]) i.view.fits(this.aspect()) || this.createView(i.scene);
      !r && this.hasSize() && this.running && this.t < this.timeline.runEnd && (this.t = this.timeline.runEnd), this.invalidate();
    }
  }
  invalidate() {
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((e) => this.tick(e)));
  }
  tick(e) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, e - this.lastTime)), this.lastTime = this.running ? e : null;
    const n = this.drawNow(), r = this.pending;
    r && (r.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, wa(this.motion)) || n) && this.invalidate();
  }
  advance(e) {
    let n = e;
    const r = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < r) {
      const s = Math.max(this.rate, r / this.runWithin), o = (r - this.t) / s;
      if (n <= o) {
        this.t += n * s;
        return;
      }
      this.t = r, n -= o;
    }
    this.t += n * this.rate;
  }
  clock() {
    return this.t;
  }
  goTo(e, n, r) {
    const s = this.current;
    this.setStep(e, { animate: n }), this.current === e && e !== s && r !== null && (this.runWithin = r);
  }
  viewport(e) {
    let n = this.titleInsets.get(e.index);
    return n === void 0 && (n = Qi(e.scene.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: la.pad };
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
    const e = this.current, n = this.program.sceneOf(e), r = this.views.get(n.index);
    if (!r) return !1;
    const s = e >= 0 ? this.program.at(e).step : -1, o = n.engine.frame(s, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(r.view, o, s, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, u = l ? at(c, this.t) : 1, h = [...o.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [v, k] of this.views)
      v !== n.index && v !== f?.index && H(k.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const v = this.views.get(f.index);
      if (v) {
        const k = this.program.at(e - 1).step, _ = f.engine.leaving(k, this.t, this.motion), b = this.viewport(f), y = pr(v.view.bounds(_.common.camera.to, { step: k, frame: _ }), b);
        this.place(v, y, 1, b), H(v.view.element, "visibility", null), ee(v.view.element, 1 - u), v.view.draw(_, { zoom: y.zoom, fromZoom: y.zoom, toZoom: y.zoom, p: 1 }), h.push(..._.common.titles.map((w) => ({ ...w, opacity: w.opacity * (1 - u) })));
        for (const w of _.common.callouts) d.push({ frame: { ...w, opacity: w.opacity * (1 - u) }, placed: v, at: { step: k, frame: _ }, camera: y, target: y, viewport: b });
      }
    }
    const p = o.common.camera.p, g = this.running && !l && o.common.camera.fade >= 1 && p > 0 && p < 1, x = g ? a.from : a.view;
    this.place(r, x, o.common.camera.fade, i), this.composite(g ? { from: a.from, view: a.view, viewport: i } : null), H(r.view.element, "visibility", null), ee(r.view.element, u), r.view.draw(o, { zoom: x.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(r, a.from, o.common.camera.fade, i), this.hud.drawTitles(h, this.width);
    for (const v of o.common.callouts) {
      const k = v.step === s ? a.to : a.from;
      d.push({ frame: v, placed: r, at: { step: s, frame: o }, camera: a.view, target: k, viewport: i });
    }
    return this.drawNotes(d), o.loops === !0;
  }
  cameraFor(e, n, r, s) {
    const o = n.common.camera, i = pr(e.bounds(o.from, { step: r - 1, frame: n }), s), a = pr(e.bounds(o.to, { step: r, frame: n }), s);
    return { view: Nm(i, a, o.p, s), from: i, to: a };
  }
  place(e, n, r, s) {
    const o = en(n, s);
    H(e.view.world, "transform", nt(o.x, o.y, o.scale)), ee(e.view.world, Math.min(1, Math.max(0, r))), r >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
  }
  // While the camera moves in playback, the scene stays drawn at the camera the move starts from and the
  // svg is moved as a whole by a CSS transform on its own compositing layer, so the browser only composites
  // the move instead of painting the picture again in every frame. The HUD inside the svg gets the inverse
  // transform, so titles and callouts stay where they are on screen. When the move ends, or the visual is
  // paused or sought, the scene is drawn at the real camera and the layer is dropped, so the picture is
  // rasterised sharp again.
  composite(e) {
    let n = "", r = null;
    if (e) {
      const s = en(e.from, e.viewport), o = en(e.view, e.viewport), i = o.scale / s.scale, a = o.x - i * s.x, c = o.y - i * s.y;
      n = `translate(${z(a)}px, ${z(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, r = nt(-a / i, -c / i, 1 / i);
    }
    H(this.hud.root, "transform", r), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, r, s) {
    if (r >= 1) return;
    const o = e.view.content.cloneNode(!0), i = en(n, s), a = Z(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: nt(i.x, i.y, i.scale) });
    ee(a, 1 - r), a.appendChild(o), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, r, s) {
    const o = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(o);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(o, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (k) => {
      const _ = mr(r, s, k.x, k.y);
      return { x: _.x, y: _.y, width: k.width * r.zoom, height: k.height * r.zoom };
    }, f = u.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((k) => k.map((_) => mr(r, s, _.x, _.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, xe.titleMax + 40), height: xe.titleY + 44 });
    const g = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, x = [], v = (c?.focus ?? []).flatMap((k) => {
      const _ = u.anchor(k, h);
      return _ ? [d(_)] : [];
    });
    return l.forEach((k, _) => {
      const b = u.anchor(k.at, h);
      if (!b) return;
      const y = d(b), w = this.hud.place(k.text, y, p, x, g, v);
      x.push({ bubble: { x: y.x + y.width / 2 + w.dx, y: y.y + y.height / 2 + w.dy, width: w.width, height: w.height }, leader: this.hud.leader(y, w) }), a.set(`callout:${String(n)}:${String(_)}`, w);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const r of e) {
      const s = this.placementsFor(r.placed, r.frame.step, r.target, r.viewport).get(r.frame.key), o = r.placed.view.anchor(r.frame.at, r.at);
      if (!s || !o) continue;
      const i = mr(r.camera, r.viewport, o.x, o.y);
      this.hud.drawNote(r.frame, { x: i.x, y: i.y, width: o.width * r.camera.zoom, height: o.height * r.camera.zoom }, s), n.add(r.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function _o(t) {
  if (!Dm.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function Mo(t) {
  if (!Fm.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Wm(t, e, n, r) {
  if (!(t instanceof as)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, r);
}
function Hm(t, e, n, r = {}) {
  return new as(t, e, n, r, aa(n));
}
function Bm(t, e, n, r = {}) {
  return new as(t, e, n, r);
}
function ng(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Bm(ha(t.ownerDocument), t, e, n);
}
const Vm = 900;
function gr(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function vr() {
  return [...pn.keys()];
}
function Jm(t) {
  const e = [];
  if (!gr(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Ue(vr())}.` });
  else if (!pn.has(n)) {
    const r = oa.includes(n), s = r ? void 0 : wt(n, vr());
    e.push({
      path: "template",
      message: r ? `The template ${D(n)} is not drawn by this build of the library.` : `Unknown template ${D(n)}.`,
      hint: `${s ? `${s} ` : ""}This build draws: ${Ue(vr())}.`
    });
  }
  if (!gr(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const r of ["template", "steps"])
      r in t.data && e.push({ path: `data.${r}`, message: `"${r}" belongs beside "data", not inside it.`, hint: `Move "${r}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const r of Object.keys(t))
    Ym.has(r) || e.push({ path: Nr([r]), message: `A visual has no field ${D(r)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${D(r)} into "data" if it belongs to the scene, or remove it.` });
  return gr(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Km(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const qm = /* @__PURE__ */ new Set(["template", "steps"]), Ym = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Xm(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", r = e?.[2] ?? "";
  return qm.has(n) ? t : n === "" ? `data${t}` : `data.${n}${r}`;
}
function br(t) {
  return t.map((e) => ({ ...e, path: Xm(e.path) }));
}
function Qm(t) {
  const e = Jm(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = ia(Km(t));
  return n.ok ? { ok: !0, value: n.value, warnings: br(n.warnings) } : { ok: !1, issues: br(n.issues), warnings: br(n.warnings) };
}
function eg(t, e, n, r) {
  const s = Qm(n);
  if (!s.ok) throw new So(s.issues, s.warnings);
  const o = r.theme, i = Hm(t, e, s.value, { theme: o, step: -1 }), a = r.fullLength === !0 ? null : Vm;
  return {
    viz: i,
    goTo(c, l) {
      Wm(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function rg(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return eg(ha(t.ownerDocument), t, e, n);
}
export {
  So as VizValidationError,
  ng as createViz,
  tg as listSteps,
  rg as mount,
  ia as validateScene,
  Qm as validateVisual
};
