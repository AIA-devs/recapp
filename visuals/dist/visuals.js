const da = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function Rr(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : da.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class jr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], r = []) {
    this.prefix = e, this.errors = n, this.warnings = r;
  }
  error(e, n, r) {
    this.errors.push(os([...this.prefix, ...e], n, r));
  }
  warn(e, n, r) {
    this.warnings.push(os([...this.prefix, ...e], n, r));
  }
  child(e) {
    return new jr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function os(t, e, n) {
  const r = { path: Rr(t), message: e };
  return n !== void 0 && (r.hint = n), r;
}
class _o extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const r = e[0], s = r ? `${r.path === "" ? "(root)" : r.path}: ${r.message}` : "Invalid input.", o = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${s}${o}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function fa(t, e) {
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
function Ie(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Te(t, e, n) {
  return t + (e - t) * n;
}
function Be(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const pa = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], ma = ["insert", "update", "delete", "addColumn", "removeColumn"], pe = {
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
function Zr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const r of pa) e.set(r, n++);
  for (const r of t) e.has(r) || e.set(r, n++);
  for (const r of ma) e.set(r, n);
  return n++, e.set("scene", n), e;
}
const ga = Zr();
function So(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), r = e.motion ?? "full", s = e.kinds ?? ga, o = t.some((g) => g.timing.at === "lead") ? pe.lead : 0, i = t.some((g) => g.kind === "appear") ? o + pe.main : o, a = /* @__PURE__ */ new Map();
  let c = i, l = i, u = i, h = !0;
  for (const g of t) {
    const y = g.timing;
    switch (y.at) {
      case "lead":
        a.set(g.id, { seed: g, start: 0, duration: pe.lead });
        break;
      case "t0":
        a.set(g.id, { seed: g, start: o, duration: y.duration });
        break;
      case "t1":
        a.set(g.id, { seed: g, start: i, duration: y.duration });
        break;
      case "mover":
        a.set(g.id, { seed: g, start: i, duration: y.segments.reduce(($, P) => $ + P.duration, 0) });
        break;
      case "message":
        a.set(g.id, { seed: g, start: c, duration: y.duration }), c += y.duration;
        break;
      case "packet":
        !h && !y.withPrevious && (l = u), h = !1, a.set(g.id, { seed: g, start: l, duration: y.duration }), u = Math.max(u, l + y.duration);
        break;
    }
  }
  for (const [g, y] of n) {
    const $ = a.get(g);
    $ && ($.start = y);
  }
  const d = /* @__PURE__ */ new Map(), p = (g, y) => {
    g !== null && d.set(g, Math.min(d.get(g) ?? 1 / 0, y));
  };
  for (const g of a.values()) {
    const y = g.seed.timing;
    if (y.at === "packet" && p(y.arrives, g.start + g.duration), y.at === "mover") {
      let $ = g.start;
      for (const P of y.segments) {
        $ += P.duration;
        for (const j of P.arrives) p(j, $);
      }
      p(y.self, g.start + g.duration);
    }
  }
  const m = /* @__PURE__ */ new Set();
  for (const g of a.values()) {
    const y = g.seed.waitFor;
    if (y === void 0) continue;
    const $ = d.get(y);
    $ !== void 0 && (m.add(g.seed.id), g.duration = pe.wait, n.has(g.seed.id) || (g.start = $));
  }
  if (r === "reduced")
    for (const g of a.values())
      !n.has(g.seed.id) && (g.seed.timing.at === "message" || m.has(g.seed.id)) && (g.start = o), g.duration = pe.reduced;
  const v = (g) => s.get(g.kind) ?? 1e3, x = [...a.values()].sort((g, y) => g.start - y.start || v(g.seed) - v(y.seed) || g.seed.stepOrder - y.seed.stepOrder || g.seed.sceneOrder - y.seed.sceneOrder || va(g.seed.id, y.seed.id)).map((g) => ({ id: g.seed.id, kind: g.seed.kind, targets: [...g.seed.targets], start: g.start, duration: g.duration }));
  let b = 0, w = 1 / 0, k = -1 / 0;
  for (const g of x)
    b = Math.max(b, g.start + g.duration), a.get(g.id)?.seed.timing.at === "packet" && (w = Math.min(w, g.start), k = Math.max(k, g.start + g.duration));
  return {
    motion: r,
    actions: x,
    byId: new Map(x.map((g) => [g.id, g])),
    runEnd: b,
    t0: o,
    t1: i,
    waiting: m,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: k }
  };
}
function va(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function st(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Ie((e - t.start) / t.duration) : 1;
}
function ba(t, e, n) {
  const r = t.runEnd, s = e.start + e.duration;
  if (n < r || t.packetSpan === null)
    return n >= e.start && n < s ? (n - e.start) / e.duration : null;
  const { p0: o, p1: i } = t.packetSpan, a = r + pe.pause;
  if (n < a) return null;
  const c = i - o + pe.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - o;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function tn(t, e) {
  return 1 - Ie(t / (e === "reduced" ? pe.reduced : pe.leave));
}
const L = {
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
}, Xe = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function mr(t) {
  const e = Object.values(t).filter((r) => typeof r == "number");
  return Object.entries(t).filter(([r, s]) => e.indexOf(+r) === -1).map(([r, s]) => s);
}
function is(t, e = "|") {
  return t.map((n) => To(n)).join(e);
}
function gr(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class ya {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function Cr(t) {
  return new ya(t);
}
function wa(t) {
  return t == null;
}
function Nr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function ka(t, e) {
  const n = t / e, r = Math.round(n), s = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - r) < s ? 0 : n - r;
}
function yt(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Mo(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function ot(t) {
  return Mo(t._zod.def) ?? t._zod.def.shape;
}
function zo(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const r = n();
      return yt(this, e, r), r;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Oo(t, e, n) {
  e in t ? yt(t, e, n) : t[e] = n;
}
function zt(t, e, n, r) {
  const s = ot(e);
  for (const o of n) {
    const i = Object.getOwnPropertyDescriptor(s, o);
    i.enumerable && (i.get ? zo(t, o, () => {
      const a = e._zod.def.shape[o];
      return r ? r(a, o) : a;
    }) : Oo(t, o, r ? r(i.value, o) : i.value));
  }
}
function xa(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.enumerable && (r.get ? zo(t, n, () => e[n]) : Oo(t, n, r.value));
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
function $a(t) {
  return JSON.stringify(t);
}
function _a(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Eo = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function Pn(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const Sa = /* @__PURE__ */ Cr(() => {
  if (Je.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function jt(t) {
  if (Pn(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(Pn(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Po(t) {
  return jt(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Ma = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Zt(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function wt(t, e, n) {
  const r = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (r._zod.parent = t), r;
}
function G(t) {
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
function To(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function za(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const Io = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Oa = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Ea(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const o = {};
  return zt(o, t, Gn(t, e)), wt(t, Le(n, { shape: o, checks: [] }));
}
function Gn(t, e) {
  const n = ot(t), r = [];
  for (const s of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, s)?.enumerable)
      throw new Error(`Unrecognized key: "${String(s)}"`);
    e[s] && r.push(s);
  }
  return r;
}
function Pa(t, e) {
  const n = t._zod.def, r = n.checks;
  if (r && r.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const o = new Set(Gn(t, e)), i = {};
  return zt(i, t, Reflect.ownKeys(ot(t)).filter((a) => !o.has(a))), wt(t, Le(n, { shape: i, checks: [] }));
}
function Ta(t, e) {
  if (!jt(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const s = ot(t);
    for (const o of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(s, o) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return wt(t, Le(t._zod.def, { shape: Ao(t, e) }));
}
function Ao(t, e) {
  const n = {};
  return zt(n, t, Reflect.ownKeys(ot(t))), xa(n, e), n;
}
function Ia(t, e) {
  if (!jt(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return wt(t, Le(t._zod.def, { shape: Ao(t, e) }));
}
function Aa(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  zt(n, t, Reflect.ownKeys(ot(t))), zt(n, e, Reflect.ownKeys(ot(e)));
  const r = Le(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return wt(t, r);
}
function as(t, e, n, r = "partial") {
  const o = e._zod.def.checks;
  if (o && o.length > 0)
    throw new Error(`.${r}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Gn(e, n)) : void 0, c = {};
  return zt(c, e, Reflect.ownKeys(ot(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), wt(e, Le(e._zod.def, { shape: c, checks: [] }));
}
function Ra(t, e, n) {
  const r = n ? new Set(Gn(e, n)) : void 0, s = {};
  return zt(s, e, Reflect.ownKeys(ot(e)), (o, i) => (
    // overwrite with non-optional
    r && !r.has(i) ? o : new t({ type: "nonoptional", innerType: o })
  )), wt(e, Le(e._zod.def, { shape: s }));
}
function tt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function ja(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function At(t, e) {
  return e.map((n) => {
    var r;
    return (r = n).path ?? (r.path = []), n.path.unshift(t), n;
  });
}
function Gt(t) {
  return typeof t == "string" ? t : t?.message;
}
function cs(t) {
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
function vr(t, e, n) {
  var r;
  for (let s = e; s < t.length; s++)
    (r = t[s]).schema ?? (r.schema = n);
}
function pt(t, e, n) {
  var r;
  const s = t.inst?._zod?.traits;
  s?.has("$ZodType") && (s.has("$ZodCheck") ? (r = t).schema ?? (r.schema = t.inst) : t.schema = t.inst);
  const o = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : Gt(t.inst?._zod.def?.error?.(t)) ?? Gt(o?.(t)) ?? Gt(e?.error?.(t)) ?? Gt(n.customError?.(t)) ?? Gt(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const Za = /[\uD800-\uDBFF]/;
function Lr(t) {
  const e = t.length;
  if (!Za.test(t))
    return e;
  let n = e;
  for (let r = 0; r < e - 1; r++)
    (t.charCodeAt(r) & 64512) === 55296 && (t.charCodeAt(r + 1) & 64512) === 56320 && (n--, r++);
  return n;
}
function Dr(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function Ca(t) {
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
function nn(...t) {
  const [e, n, r] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: r
  } : { ...e };
}
function Na(t, e) {
  for (const n in e) {
    const r = Object.getOwnPropertyDescriptor(e, n);
    r.get ? Object.defineProperty(t, n, { ...r, enumerable: !1 }) : La(t, n, r.value);
  }
}
function mt(t, e, n, r = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: r, value: n }), n;
}
function Ro(t, e, n) {
  return mt(t, e, n, !1);
}
function jo(t, e) {
  for (const n in t) {
    const r = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return mt(this, n, r(this));
      },
      set(s) {
        mt(this, n, s);
      }
    });
  }
  return e;
}
function La(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : mt(this, e, n.bind(this));
    },
    set(r) {
      mt(this, e, r);
    }
  });
}
function Da(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Qn, lt = !1;
const Fa = {
  configurable: !0,
  get() {
    lt = !0;
  }
};
function te(t, e, n) {
  const r = Object.getPrototypeOf(t._zod);
  if (e in r && Qn !== t._zod) {
    Qn = void 0;
    return;
  }
  Qn = t._zod, Object.defineProperty(r, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Fa);
      const s = lt;
      lt = !1;
      try {
        const o = n(this);
        return lt ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o }), lt = lt || s, o;
      } catch (o) {
        throw delete this[e], lt = lt || s, o;
      }
    },
    set(s) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: s });
    }
  });
}
function Ua(t, e, n, r) {
  const s = Da(t, e);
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
const Ga = "~constantCatch";
function Wa(t) {
  const e = () => t;
  return e[Ga] = !0, e;
}
var ls;
const er = { value: void 0, enumerable: !1 };
let us = "captureStackTrace" in Error ? Error : null;
function Ha(t) {
  const e = us;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return us = null, new t();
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
  function c(d, p) {
    if (d._zod) {
      if (d._zod.traits.has(t))
        return;
    } else {
      er.value = new o(p);
      try {
        Object.defineProperty(d, "_zod", er);
      } finally {
        er.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, p), a) {
      const v = Object.getPrototypeOf(d), x = d._zod.constr.prototype;
      let b = v;
      for (; b && b !== x; )
        b = Object.getPrototypeOf(b);
      const w = b ?? v;
      a.has(w) || (a.add(w), Na(w, i));
    }
    const m = h.prototype;
    for (const v in m)
      Object.prototype.hasOwnProperty.call(m, v) && (v in d || (d[v] = m[v].bind(d)));
  }
  const l = r?.Parent ?? Object;
  class u extends l {
  }
  Object.defineProperty(u, "name", { value: t });
  function h(d) {
    const p = r?.Parent ? Ha(u) : this;
    c(p, d);
    const m = p._zod.deferred;
    if (m) {
      for (const x of m)
        x();
      p._zod.deferred = void 0;
    }
    const v = globalThis.__zod_globalConfig?.postProcessor;
    return v && v(p), p;
  }
  return Object.defineProperty(h, "init", { value: c }), Object.defineProperty(h, Symbol.hasInstance, {
    value: (d) => r?.Parent && d instanceof r.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(h, "name", { value: t }), h;
}
class _t extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Zo extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(ls = globalThis).__zod_globalConfig ?? (ls.__zod_globalConfig = {});
const Je = globalThis.__zod_globalConfig;
function Qe(t) {
  return t && Object.assign(Je, t), Je;
}
function Ba() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, gr, 2)), t.message;
}
function Va(t) {
  this._zod.message = t;
}
const Ja = {
  get: Ba,
  set: Va,
  enumerable: !0,
  configurable: !0
}, tr = { value: void 0, enumerable: !1 }, hs = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Ka = (t, e) => {
  t.name = "$ZodError", tr.value = e, Object.defineProperty(t, "issues", tr), tr.value = void 0, Object.defineProperty(t, "message", Ja);
  const n = Object.getPrototypeOf(t);
  hs.has(n) || (hs.add(n), Object.defineProperty(n, "toString", {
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
}, qa = O("$ZodError", Ka);
function Ya(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function Xa(t, e = (n) => n.message) {
  const n = {}, r = [];
  for (const s of t.issues)
    s.path.length > 0 ? Ya(n, s.path[0], () => []).push(e(s)) : r.push(e(s));
  return { formErrors: r, fieldErrors: n };
}
function Qa(t, e = (n) => n.message) {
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
function Wn(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const Fr = (t) => {
  const e = (n, r, s, o) => {
    const i = s ? { ...s, async: !1 } : { async: !1 }, a = n._zod.run({ value: r, issues: [] }, i);
    if (a instanceof Promise)
      throw new _t();
    if (a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => pt(l, i, Qe())));
      throw Eo(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Ur = (t) => {
  const e = async (n, r, s, o) => {
    const i = s ? { ...s, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: r, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => pt(l, i, Qe())));
      throw Eo(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, Gr = (t) => (e, n, r) => {
  const s = r ? { ...r, async: !1 } : { async: !1 }, o = e._zod.run({ value: n, issues: [] }, s);
  if (o instanceof Promise)
    throw new _t();
  return o.issues.length ? Co(t, o.issues, s) : { success: !0, data: o.value };
};
function Co(t, e, n) {
  let r;
  return {
    success: !1,
    get error() {
      return r || (r = new t(e.map((s) => pt(s, n, Qe()))), e = void 0, n = void 0), r;
    },
    set error(s) {
      r = s, e = void 0, n = void 0;
    }
  };
}
const Wr = (t) => async (e, n, r) => {
  const s = r ? { ...r, async: !0 } : { async: !0 };
  let o = e._zod.run({ value: n, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length ? Co(t, o.issues, s) : { success: !0, data: o.value };
}, ec = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), tc = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), nc = ((t, e, n) => {
  const r = t._zod.bag.validator;
  if (r !== void 0) {
    if (r(e) !== ec)
      return !0;
    if (r.definite === !0 && n === void 0)
      return !1;
  }
  return rc(t, e, n);
});
function rc(t, e, n) {
  const r = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, s = t._zod.bag.fallbackRun;
  let o;
  if (s ? (r[tc] = !0, o = s({ value: e, issues: [] }, r)) : o = t._zod.run({ value: e, issues: [] }, r), o instanceof Promise)
    throw new _t();
  return o.issues.length === 0;
}
const sc = async (t, e, n) => {
  const r = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let s = t._zod.run({ value: e, issues: [] }, r);
  return s instanceof Promise && (s = await s), s.issues.length === 0;
}, oc = (t) => {
  const e = Fr(t), n = (r, s, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return e(r, s, a, Wn(n, i));
  };
  return n;
}, ic = (t) => {
  const e = Fr(t), n = (r, s, o, i) => e(r, s, o, Wn(n, i));
  return n;
}, ac = (t) => {
  const e = Ur(t), n = async (r, s, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return await e(r, s, a, Wn(n, i));
  };
  return n;
}, cc = (t) => {
  const e = Ur(t), n = async (r, s, o, i) => await e(r, s, o, Wn(n, i));
  return n;
}, lc = (t) => (e, n, r) => {
  const s = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return Gr(t)(e, n, s);
}, uc = (t) => (e, n, r) => Gr(t)(e, n, r), hc = (t) => async (e, n, r) => {
  const s = r ? { ...r, direction: "backward" } : { direction: "backward" };
  return Wr(t)(e, n, s);
}, dc = (t) => async (e, n, r) => Wr(t)(e, n, r), fc = /^[cC][0-9a-z]{6,}$/, pc = /^[0-9a-z]+$/, mc = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, gc = /^[0-9a-vA-V]{20}$/, vc = /^[A-Za-z0-9]{27}$/, bc = /^[a-zA-Z0-9_-]{21}$/;
function yc(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const wc = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, kc = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, ds = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, xc = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, $c = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function _c() {
  return new RegExp($c, "u");
}
const Sc = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Mc = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, zc = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, Oc = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Ec = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Pc = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, Tc = /^https?$/, Ic = /^\+[1-9]\d{6,14}$/, No = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Ac(t) {
  return new RegExp(`^${t}$`);
}
const Rc = /* @__PURE__ */ Ac(No);
function br(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function jc(t) {
  return new RegExp(`^${br(t)}$`);
}
function Zc(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${br({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, r = t.local ? `${n}|${br({ precision: t.precision })}` : n;
  return new RegExp(`^${No}T(?:${r})$`);
}
const Cc = /^[\s\S]{0,}$/, Nc = /^-?\d+$/, Hr = /^-?\d+(?:\.\d+)?$/, Lc = /^(?:true|false)$/i, Dc = /^[^A-Z]*$/, Fc = /^[^a-z]*$/, je = /* @__PURE__ */ O("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), Br = (t) => {
  const e = t.value;
  return !wa(e) && e.length !== void 0;
}, Tn = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Lo = /* @__PURE__ */ O("$ZodCheckLessThan", (t, e) => {
  je.init(t, e);
  const n = Tn[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value <= e.value : r.value < e.value) || r.issues.push({
      origin: Tn[typeof r.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Do = /* @__PURE__ */ O("$ZodCheckGreaterThan", (t, e) => {
  je.init(t, e);
  const n = Tn[typeof e.value];
  t._zod.check = (r) => {
    (e.inclusive ? r.value >= e.value : r.value > e.value) || r.issues.push({
      origin: Tn[typeof r.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: r.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Uc = /* @__PURE__ */ O("$ZodCheckMultipleOf", (t, e) => {
  je.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : ka(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Gc = /* @__PURE__ */ O("$ZodCheckNumberFormat", (t, e) => {
  je.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), r = n ? "int" : "number", [s, o] = Io[e.format];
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
}), Wc = /* @__PURE__ */ O("$ZodCheckMaxLength", (t, e) => {
  var n;
  je.init(t, e), (n = t._zod.def).when ?? (n.when = Br), t._zod.check = (r) => {
    const s = r.value, o = s.length;
    if ((typeof s == "string" && o > e.maximum ? Lr(s) : o) <= e.maximum)
      return;
    const a = Dr(s);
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
}), Hc = /* @__PURE__ */ O("$ZodCheckMinLength", (t, e) => {
  var n;
  je.init(t, e), (n = t._zod.def).when ?? (n.when = Br), t._zod.check = (r) => {
    const s = r.value, o = s.length;
    if ((typeof s == "string" && o >= e.minimum && o < e.minimum * 2 ? Lr(s) : o) >= e.minimum)
      return;
    const a = Dr(s);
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
}), Bc = /* @__PURE__ */ O("$ZodCheckLengthEquals", (t, e) => {
  var n;
  je.init(t, e), (n = t._zod.def).when ?? (n.when = Br), t._zod.check = (r) => {
    const s = r.value, o = s.length, i = typeof s == "string" && o >= e.length && o <= e.length * 2 ? Lr(s) : o;
    if (i === e.length)
      return;
    const a = Dr(s), c = i > e.length;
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
}), Hn = /* @__PURE__ */ O("$ZodCheckStringFormat", (t, e) => {
  var n, r;
  je.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (s) => {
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
}), Vc = /* @__PURE__ */ O("$ZodCheckRegex", (t, e) => {
  Hn.init(t, e), t._zod.check = (n) => {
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
}), Jc = /* @__PURE__ */ O("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Dc), Hn.init(t, e);
}), Kc = /* @__PURE__ */ O("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Fc), Hn.init(t, e);
}), qc = /* @__PURE__ */ O("$ZodCheckIncludes", (t, e) => {
  je.init(t, e);
  const n = Zt(e.includes), r = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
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
}), Yc = /* @__PURE__ */ O("$ZodCheckStartsWith", (t, e) => {
  je.init(t, e);
  const n = new RegExp(`^${Zt(e.prefix)}.*`);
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
}), Xc = /* @__PURE__ */ O("$ZodCheckEndsWith", (t, e) => {
  je.init(t, e);
  const n = new RegExp(`.*${Zt(e.suffix)}$`);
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
}), Qc = /* @__PURE__ */ O("$ZodCheckOverwrite", (t, e) => {
  je.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class el {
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
const tl = {
  major: 4,
  minor: 6,
  patch: 7
}, ue = /* @__PURE__ */ O("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = tl;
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
      let u = tt(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (ja(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const p = a.issues.length, m = d._zod.check(a);
        if (m instanceof Promise && l?.async === !1)
          throw new _t();
        if (h || m instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await m, a.issues.length !== p && (vr(a.issues, p, t), u || (u = tt(a, p)));
          });
        else {
          if (a.issues.length === p)
            continue;
          vr(a.issues, p, t), u || (u = tt(a, p));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (tt(a))
        return a.aborted = !0, a;
      const u = o(c, s, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new _t();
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
          throw new _t();
        return l.then((u) => o(u, s, c));
      }
      return o(l, s, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Ro(this, "~standard", Uo(this));
  },
  set "~standard"(t) {
    mt(this, "~standard", t);
  }
}), Fo = (t, e) => t.issues.length ? { issues: t.issues.map((n) => pt(n, e, Qe())) } : { value: t.value };
async function nl(t, e) {
  const n = { async: !0 };
  return Fo(await t._zod.run({ value: e, issues: [] }, n), n);
}
function Uo(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const r = t._zod.run({ value: e, issues: [] }, n);
        if (!(r instanceof Promise))
          return Fo(r, n);
      } catch {
      }
      return nl(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const Vr = /* @__PURE__ */ O("$ZodString", (t, e) => {
  ue.init(t, e), t._zod.pattern = e.pattern ?? Cc, t._zod.parse = (n, r) => {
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
}), ce = /* @__PURE__ */ O("$ZodStringFormat", (t, e) => {
  Hn.init(t, e), Vr.init(t, e);
}), rl = /* @__PURE__ */ O("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = kc), ce.init(t, e);
}), sl = /* @__PURE__ */ O("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = ds(r));
  } else
    e.pattern ?? (e.pattern = ds());
  ce.init(t, e);
}), ol = /* @__PURE__ */ O("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = xc), ce.init(t, e);
}), Go = 1, In = 2;
function Wo(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function il(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Wo(t) || In : al(t, e);
}
function al(t, e) {
  if (!e.normalize && e.protocol?.source === Tc.source && !/^https?:\/\//i.test(t))
    return Go;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? In;
    }
    return new URL(t);
  } catch {
    return In;
  }
}
const cl = /[\t\n\r]/g;
function fs(t) {
  return t.replace(cl, "");
}
function ll(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function ul(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const hl = /* @__PURE__ */ O("$ZodURL", (t, e) => {
  ce.init(t, e), t._zod.check = (n) => {
    try {
      const r = n.value.trim(), s = il(r, e);
      if (s === Go) {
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
      if (s === In) {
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
        n.value = fs(r);
        return;
      }
      e.hostname && !ll(s, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !ul(s, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? s.href : fs(r);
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
}), dl = /* @__PURE__ */ O("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = _c()), ce.init(t, e);
}), fl = /* @__PURE__ */ O("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? bc : yc(e.length)), ce.init(t, e);
}), pl = /* @__PURE__ */ O("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = fc), ce.init(t, e);
}), ml = /* @__PURE__ */ O("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = pc), ce.init(t, e);
}), gl = /* @__PURE__ */ O("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = mc), ce.init(t, e);
}), vl = /* @__PURE__ */ O("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = gc), ce.init(t, e);
}), bl = /* @__PURE__ */ O("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = vc), ce.init(t, e);
}), yl = /* @__PURE__ */ O("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = Zc(e)), ce.init(t, e);
}), wl = /* @__PURE__ */ O("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Rc), ce.init(t, e);
}), kl = /* @__PURE__ */ O("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = jc(e)), ce.init(t, e);
}), xl = /* @__PURE__ */ O("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = wc), ce.init(t, e);
}), $l = /* @__PURE__ */ O("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = Sc), ce.init(t, e);
}), _l = /^[0-9a-fA-F:.]+$/;
function Ho(t) {
  return _l.test(t) ? Wo(`http://[${t}]`) : !1;
}
const Sl = /* @__PURE__ */ O("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Mc), ce.init(t, e), t._zod.check = (n) => {
    Ho(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Ml = /* @__PURE__ */ O("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = zc), ce.init(t, e);
});
function zl(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, r] = e;
  if (!r)
    return !1;
  const s = Number(r);
  return `${s}` !== r || s < 0 || s > 128 ? !1 : Ho(n);
}
const Ol = /* @__PURE__ */ O("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = Oc), ce.init(t, e), t._zod.check = (n) => {
    zl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Bo(t) {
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
const Vo = /^[0-9a-zA-Z+/]*={0,2}$/, El = /* @__PURE__ */ O("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = Vo), ce.init(t, e), t._zod.check = (n) => {
    Bo(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Jr = /^[A-Za-z0-9_-]*$/;
function Pl(t) {
  if (!Jr.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (r) => r === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Bo(n);
}
const Tl = /* @__PURE__ */ O("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Jr), ce.init(t, e), t._zod.check = (n) => {
    Pl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Il = /* @__PURE__ */ O("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = Ic), ce.init(t, e);
});
function Al(t, e = null) {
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
const Rl = /* @__PURE__ */ O("$ZodJWT", (t, e) => {
  ce.init(t, e), t._zod.check = (n) => {
    Al(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Jo = /* @__PURE__ */ O("$ZodNumber", (t, e) => {
  ue.init(t, e), t._zod.pattern = Hr, t._zod.parse = (n, r) => {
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
}), jl = /* @__PURE__ */ O("$ZodNumberFormat", (t, e) => {
  Gc.init(t, e), Jo.init(t, e);
}), Zl = /* @__PURE__ */ O("$ZodBoolean", (t, e) => {
  ue.init(t, e), t._zod.pattern = Lc, t._zod.parse = (n, r) => {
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
}), Cl = /* @__PURE__ */ O("$ZodUnknown", (t, e) => {
  ue.init(t, e), t._zod.parse = (n) => n;
}), Nl = /* @__PURE__ */ O("$ZodNever", (t, e) => {
  ue.init(t, e), t._zod.parse = (n, r) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Ll(t, e) {
  const n = cs(t._zod.def.checks);
  if (!n.length)
    return;
  const r = Math.min(...n.map((o) => o[0])), s = t._zod.parse;
  t._zod.parse = (o, i) => {
    const a = e(o.value);
    if (a > r && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of cs(t._zod.def.checks))
        if (a > c && l._zod.def.when(o)) {
          const u = o.issues.length;
          return l._zod.check(o), o.issues[u].continue = !1, vr(o.issues, u, t), o;
        }
    }
    return s(o, i);
  };
}
const Dl = (t) => Array.isArray(t) ? t.length : -1;
function ps(t, e, n) {
  t.issues.length && e.issues.push(...At(n, t.issues)), e.value[n] = t.value;
}
const Fl = /* @__PURE__ */ O("$ZodArray", (t, e) => {
  ue.init(t, e);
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
        i.push(u.then((h) => ps(h, r, c)));
      else if (ps(u, r, c), a && u.issues.length !== 0 && tt(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => r) : r;
  }, Ll(t, Dl);
});
function An(t, e, n, r, s, o) {
  const i = n in r, a = o === "optional";
  if (!(!i && a && s === "optional")) {
    if (t.issues.length) {
      if (s !== void 0 && a && !i)
        return;
      e.issues.push(...At(n, t.issues));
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
const Ul = [];
function Ko(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), r = n.length ? n : Ul, s = r.length ? [...e, ...r] : e;
  for (const i of s)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const o = za(t.shape);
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
function qo(t, e, n, r, s, o, i) {
  const a = [], c = s.keySet, l = s.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let p = 0;
  for (const m in e) {
    if (i && n.issues.length !== p) {
      if (tt(n, p))
        break;
      p = n.issues.length;
    }
    if (c.has(m))
      continue;
    if (m === "__proto__") {
      u === "never" && a.push(m);
      continue;
    }
    if (u === "never") {
      a.push(m);
      continue;
    }
    const v = l.run({ value: e[m], issues: [] }, r);
    v instanceof Promise ? t.push(v.then((x) => An(x, n, m, e, h, d))) : An(v, n, m, e, h, d);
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
const Gl = /* @__PURE__ */ O("$ZodObject", (t, e) => {
  ue.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), r = n?.get ? n.get.raw : e.shape ?? {};
  if (r) {
    const l = () => {
      const u = { ...r };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = r, Object.defineProperty(e, "shape", { get: l });
  }
  const s = Cr(() => Ko(e));
  te(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const p = u[d]._zod;
      if (p.values) {
        Object.prototype.hasOwnProperty.call(h, d) || yt(h, d, /* @__PURE__ */ new Set());
        for (const m of p.values)
          h[d].add(m);
        p.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const o = Pn, i = e.catchall;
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
    const d = [], p = a.shape, m = u?.abortEarly;
    let v = l.issues.length;
    for (const x of a.allKeys) {
      if (m && l.issues.length !== v) {
        if (tt(l, v))
          break;
        v = l.issues.length;
      }
      if (x === "__proto__")
        continue;
      const b = p[x], w = b._zod.optin, k = b._zod.optout, g = b._zod.run({ value: h[x], issues: [] }, u);
      g instanceof Promise ? d.push(g.then((y) => An(y, l, x, h, w, k))) : An(g, l, x, h, w, k);
    }
    return i ? qo(d, h, l, u, s.value, t, m === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Wl = /* @__PURE__ */ O("$ZodObjectJIT", (t, e) => {
  Gl.init(t, e);
  const n = t._zod.parse, r = Cr(() => Ko(e)), s = Je.memoizer, o = (p) => {
    const m = r.value, v = m.symbolKeys, x = new el(["payload", "ctx"], { shape: p, inst: t, memo: s, syms: v }), b = (y) => `shape[${y}]._zod.run({ value: input[${y}], issues: [] }, ctx)`, w = (y, $) => `
          let ${y}_ab = false;
          for (let i = 0; i < ${y}.issues.length; i++) {
            const iss = ${y}.issues[i];
            iss.path = iss.path ? [${$}, ...iss.path] : [${$}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${y}_ab = true;
          }
          if (${y}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    x.write("const input = payload.value;");
    const k = /* @__PURE__ */ Object.create(null);
    let g = 0;
    for (const y of m.allKeys)
      k[y] = `key_${g++}`;
    x.write(s ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const y of m.allKeys) {
      if (y === "__proto__")
        continue;
      const $ = k[y], P = typeof y == "symbol" ? `syms[${v.indexOf(y)}]` : $a(y), j = `${P} in input`, W = p[y], C = W?._zod?.optin, D = C !== void 0, B = W?._zod?.optout === "optional";
      if (x.write(`const ${$} = ${b(P)};`), D && B) {
        const H = C === "optional" ? `${$}_present` : `${$}.value !== undefined || ${$}_present`;
        x.write(`
        const ${$}_present = ${j};
        if (!${$}.issues.length || ${$}_present) {
          if (${$}.issues.length) {${w($, P)}
          }

          if (${H}) {
            newResult[${P}] = ${$}.value;
          }
        }

      `);
      } else D ? (x.write(`
        if (${$}.issues.length) {${w($, P)}
        }
      `), C === "defaulted" ? x.write(`newResult[${P}] = ${$}.value;`) : x.write(`
        if (${$}.value !== undefined || ${j}) {
          newResult[${P}] = ${$}.value;
        }
      `)) : x.write(`
        const ${$}_present = ${j};
        if (${$}.issues.length) {${w($, P)}
        }
        if (!${$}_present && !${$}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${P}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${$}_present) {
          newResult[${P}] = ${$}.value;
        }

      `);
    }
    return x.write("payload.value = newResult;"), x.write("return payload;"), x.compile();
  };
  let i;
  const a = Pn, c = !Je.jitless, u = c && Sa.value, h = e.catchall;
  let d;
  t._zod.parse = (p, m) => {
    d ?? (d = r.value);
    const v = p.value;
    return a(v) ? c && u && m?.async === !1 && m.jitless !== !0 ? (i || (i = o(e.shape)), p = i(p, m), h ? qo([], v, p, m, d, t, m?.abortEarly === !0) : p) : n(p, m) : (p.issues.push({
      expected: "object",
      code: "invalid_type",
      input: v,
      inst: t
    }), p);
  };
});
function ms(t, e, n, r) {
  for (const o of t)
    if (o.issues.length === 0)
      return e.value = o.value, e;
  const s = t.filter((o) => !tt(o));
  return s.length === 1 ? (e.value = s[0].value, s[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((o) => o.issues.map((i) => pt(i, r, Qe())))
  }), e);
}
const Hl = /* @__PURE__ */ O("$ZodUnion", (t, e) => {
  ue.init(t, e), te(t, "optin", (r) => r.def.options.some((s) => s._zod.optin === "defaulted") ? "defaulted" : r.def.options.some((s) => s._zod.optin !== void 0) ? "optional" : void 0), te(t, "optout", (r) => r.def.options.some((s) => s._zod.optout === "optional") ? "optional" : void 0), te(t, "values", (r) => {
    if (r.def.options.every((s) => s._zod.values))
      return new Set(r.def.options.flatMap((s) => Array.from(s._zod.values)));
  }), te(t, "pattern", (r) => {
    if (r.def.options.every((s) => s._zod.pattern)) {
      const s = r.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${s.map((o) => Nr(o.source)).join("|")})$`);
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
    return o ? Promise.all(i).then((a) => ms(a, r, t, s)) : ms(i, r, t, s);
  };
}), Bl = /* @__PURE__ */ O("$ZodIntersection", (t, e) => {
  ue.init(t, e), t._zod.parse = (n, r) => {
    const s = n.value, o = e.left._zod.run({ value: s, issues: [] }, r), i = e.right._zod.run({ value: s, issues: [] }, r);
    return o instanceof Promise || i instanceof Promise ? Promise.all([o, i]).then(([c, l]) => gs(n, c, l)) : gs(n, o, i);
  };
});
function yr(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (jt(t) && jt(e)) {
    const n = Object.keys(e), r = Object.keys(t).filter((o) => n.indexOf(o) !== -1), s = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(s, "__proto__") && delete s.__proto__;
    for (const o of r) {
      if (o === "__proto__")
        continue;
      const i = yr(t[o], e[o]);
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
      const s = t[r], o = e[r], i = yr(s, o);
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
function gs(t, e, n) {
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
  const c = yr(e.value, n.value);
  if (!c.valid) {
    if (tt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const Vl = /* @__PURE__ */ O("$ZodRecord", (t, e) => {
  ue.init(t, e);
  const n = Je.memoizer;
  n?.attach(t), t._zod.parse = (r, s) => {
    const o = r.value;
    if (!jt(o))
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
              issues: h.issues.map((m) => pt(m, s, Qe())),
              input: u,
              path: [u],
              inst: t
            });
            continue;
          }
          const d = h.value;
          if (d === "__proto__")
            continue;
          const p = e.valueType._zod.run({ value: o[u], issues: [] }, s);
          p instanceof Promise ? i.push(p.then((m) => {
            m.issues.length && r.issues.push(...At(u, m.issues)), r.value[d] = m.value;
          })) : (p.issues.length && r.issues.push(...At(u, p.issues)), r.value[d] = p.value);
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
        if (typeof l == "string" && Hr.test(l) && u.issues.length) {
          const m = e.keyType._zod.run({ value: Number(l), issues: [] }, s);
          if (m instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          m.issues.length === 0 && (u = m);
        }
        if (u.issues.length) {
          e.mode === "loose" ? r.value[l] = o[l] : a ? (c = c ?? [], c.push(l)) : r.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((m) => pt(m, s, Qe())),
            input: l,
            path: [l],
            inst: t
          });
          continue;
        }
        const d = u.value;
        if (d === "__proto__")
          continue;
        const p = e.valueType._zod.run({ value: o[l], issues: [] }, s);
        p instanceof Promise ? i.push(p.then((m) => {
          m.issues.length && r.issues.push(...At(l, m.issues)), r.value[d] = m.value;
        })) : (p.issues.length && r.issues.push(...At(l, p.issues)), r.value[d] = p.value);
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
}), Jl = /* @__PURE__ */ O("$ZodEnum", (t, e) => {
  ue.init(t, e);
  const n = mr(e.entries), r = new Set(n);
  t._zod.values = r, te(t, "pattern", (s) => {
    const o = mr(s.def.entries).filter((i) => Ma.has(typeof i));
    return new RegExp(o.length ? `^(${o.map((i) => Zt(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, o) => {
    const i = s.value;
    return r.has(i) || s.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), s;
  };
}), Kl = /* @__PURE__ */ O("$ZodLiteral", (t, e) => {
  ue.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, te(t, "pattern", (r) => {
    const s = r.def.values;
    return new RegExp(s.length ? `^(${s.map((o) => typeof o == "string" ? Zt(o) : o ? Zt(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (r, s) => {
    const o = r.value;
    return n.has(o) || r.issues.push({
      code: "invalid_value",
      values: e.values,
      input: o,
      inst: t
    }), r;
  };
}), ql = /* @__PURE__ */ O("$ZodTransform", (t, e) => {
  ue.init(t, e), t._zod.optin = "optional", Je.memoizer?.guard(t), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new Zo(t.constructor.name);
    const s = e.transform(n.value, n);
    if (r.async)
      return (s instanceof Promise ? s : Promise.resolve(s)).then((i) => (n.value = i, n));
    if (s instanceof Promise)
      throw new _t();
    return n.value = s, n;
  };
});
function vs(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Yo = /* @__PURE__ */ O("$ZodOptional", (t, e) => {
  ue.init(t, e), te(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", te(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? /* @__PURE__ */ new Set([...r, void 0]) : void 0;
  }), te(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${Nr(r.source)})?$`) : void 0;
  }), t._zod.parse = (n, r) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const s = e.innerType._zod.run({ value: n.value, issues: [] }, r);
      return s instanceof Promise ? s.then((o) => vs(n, o)) : vs(n, s);
    }
    return e.innerType._zod.run(n, r);
  };
}), Yl = /* @__PURE__ */ O("$ZodExactOptional", (t, e) => {
  Yo.init(t, e), te(t, "values", (n) => n.def.innerType._zod.values), te(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, r) => e.innerType._zod.run(n, r);
}), Xl = /* @__PURE__ */ O("$ZodNullable", (t, e) => {
  ue.init(t, e), te(t, "optin", (n) => n.def.innerType._zod.optin), te(t, "optout", (n) => n.def.innerType._zod.optout), te(t, "pattern", (n) => {
    const r = n.def.innerType._zod.pattern;
    return r ? new RegExp(`^(${Nr(r.source)}|null)$`) : void 0;
  }), te(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, r) => n.value === null ? n : e.innerType._zod.run(n, r);
}), Ql = /* @__PURE__ */ O("$ZodDefault", (t, e) => {
  ue.init(t, e), t._zod.optin = "defaulted", te(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => bs(o, e)) : bs(s, e);
  };
});
function bs(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const eu = /* @__PURE__ */ O("$ZodPrefault", (t, e) => {
  ue.init(t, e), t._zod.optin = "defaulted", te(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => (r.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, r));
}), tu = /* @__PURE__ */ O("$ZodNonOptional", (t, e) => {
  ue.init(t, e), te(t, "values", (n) => {
    const r = n.def.innerType._zod.values;
    return r ? new Set([...r].filter((s) => s !== void 0)) : void 0;
  }), t._zod.parse = (n, r) => {
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => ys(o, t)) : ys(s, t);
  };
});
function ys(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function ws(t, e, n, r) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((s) => pt(s, r, Qe()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const nu = /* @__PURE__ */ O("$ZodCatch", (t, e) => {
  ue.init(t, e), te(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), te(t, "optout", (n) => n.def.innerType._zod.optout), te(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const s = e.innerType._zod.run({ value: n.value, issues: [] }, r);
    return s instanceof Promise ? s.then((o) => ws(n, o, e, r)) : ws(n, s, e, r);
  };
}), ru = /* @__PURE__ */ O("$ZodPipe", (t, e) => {
  ue.init(t, e), te(t, "values", (n) => n.def.in._zod.values), te(t, "optin", (n) => n.def.in._zod.optin), te(t, "optout", (n) => n.def.out._zod.optout), te(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, r) => {
    if (r.direction === "backward") {
      const o = e.out._zod.run(n, r);
      return o instanceof Promise ? o.then((i) => hn(i, e.in, r)) : hn(o, e.in, r);
    }
    const s = e.in._zod.run(n, r);
    return s instanceof Promise ? s.then((o) => hn(o, e.out, r)) : hn(s, e.out, r);
  };
});
function hn(t, e, n) {
  return t.issues.some((r) => r.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const su = /* @__PURE__ */ O("$ZodReadonly", (t, e) => {
  ue.init(t, e), te(t, "propValues", (n) => n.def.innerType._zod.propValues), te(t, "values", (n) => n.def.innerType._zod.values), te(t, "optin", (n) => n.def.innerType?._zod?.optin), te(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      return e.innerType._zod.run(n, r);
    const s = e.innerType._zod.run(n, r);
    return s instanceof Promise ? s.then(ks) : ks(s);
  };
});
function ks(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const ou = /* @__PURE__ */ O("$ZodCustom", (t, e) => {
  je.init(t, e), ue.init(t, e), t._zod.parse = (n, r) => n, t._zod.check = (n) => {
    const r = n.value, s = e.fn(r);
    if (s instanceof Promise)
      return s.then((o) => xs(o, n, r, t));
    xs(s, n, r, t);
  };
});
function xs(t, e, n, r) {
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
    r._zod.def.params && (s.params = r._zod.def.params), e.issues.push(nn(s));
  }
}
class iu extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const wr = "~memo", $s = [];
function Xo(t) {
  return t !== null && typeof t == "object";
}
function nr(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Qo = /* @__PURE__ */ new WeakMap(), Bt = 0, Mn = 1, Kt = 2;
function zn(t, e, n) {
  const r = Qo.get(t);
  if (r !== void 0)
    return r ? Kt : Bt;
  if (e.has(t))
    return Kt;
  e.add(t);
  let s = Bt;
  const o = (u) => {
    if (s !== Kt && u?._zod) {
      const h = zn(u, e);
      h > s && (s = h);
    }
  }, i = (u, h) => {
    let d = Bt;
    for (const p of Reflect.ownKeys(u)) {
      const m = Object.getOwnPropertyDescriptor(u, p);
      if (!m.enumerable)
        continue;
      const v = m.get ? Mn : m.value?._zod ? zn(m.value, e) : Bt;
      v > d && (d = v);
    }
    return d;
  }, a = (u) => {
    u > s && (s = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = Mo(c);
      a(u ? i(u) : Mn), o(c.catchall);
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
      a(u ? zn(u, e) : Mn);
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
            for (const p of d)
              o(p);
        }
      }
  }
  return e.delete(t), au(t, s);
}
function au(t, e) {
  return e !== Mn && Qo.set(t, e === Kt), e;
}
function cu(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let dn;
const fn = [], lu = {
  alloc(t, e, n) {
    const r = dn;
    if (!r)
      return n;
    dn = void 0;
    const s = { value: n, issues: null };
    return r.set(e.value, s), fn.push(s), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, r = (s, o) => {
        if (o.direction !== "backward" && hu(o, s.value))
          throw new iu();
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
          const b = zn(t, /* @__PURE__ */ new Set());
          if (b === Bt)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          b === Kt || r ? n = !0 : r = !0;
        }
        const u = c.value;
        if (!Xo(u))
          return i(c, l);
        let h = l[wr];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[wr] = h);
        let d;
        s === l ? d = o : (d = cu(h, t), s = l, o = d);
        const p = d.get(u);
        if (p)
          return c.value = p.value, p.issues ? p.issues.length && c.issues.push(...nr(p.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(p.value)), c;
        dn = d;
        const m = fn.length, v = i(c, l);
        dn = void 0;
        const x = fn.length > m ? fn.pop() : void 0;
        return v instanceof Promise ? v.then((b) => (x && (x.issues = b.issues.length ? nr(b.issues) : $s), b)) : (x && (x.issues = v.issues.length ? nr(v.issues) : $s), v);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function uu() {
  return lu;
}
function hu(t, e) {
  const n = t[wr]?.backEdges;
  return n !== void 0 && Xo(e) && n.has(e);
}
const du = () => {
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
        const i = s(o.expected), a = Ca(o.input), c = s(a, o.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return o.values.length === 1 ? `Invalid input: expected ${To(o.values[0])}` : `Invalid option: expected one of ${is(o.values, "|")}`;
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
        return `Unrecognized key${o.keys.length > 1 ? "s" : ""}: ${is(o.keys, ", ")}`;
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
function fu() {
  return {
    localeError: du()
  };
}
var _s;
class pu {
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
function mu() {
  return new pu();
}
(_s = globalThis).__zod_globalRegistry ?? (_s.__zod_globalRegistry = mu());
const Vt = globalThis.__zod_globalRegistry;
function ei(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function gu(t, e) {
  return new t(ei({ type: "string", ...G(e) }));
}
// @__NO_SIDE_EFFECTS__
function vu(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function bu(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function yu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function wu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ku(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function xu(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function $u(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _u(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Su(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Mu(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zu(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ou(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eu(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Pu(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Tu(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Iu(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Au(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ru(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ju(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zu(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Cu(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Nu(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lu(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Du(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Fu(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uu(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gu(t, e) {
  return new t(ei({ type: "number", checks: [], ...G(e) }));
}
// @__NO_SIDE_EFFECTS__
function Wu(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hu(t, e) {
  return new t({
    type: "boolean",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Bu(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Vu(t, e) {
  return new t({
    type: "never",
    ...G(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ss(t, e) {
  return new Lo({
    check: "less_than",
    ...G(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function rr(t, e) {
  return new Lo({
    check: "less_than",
    ...G(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ms(t, e) {
  return new Do({
    check: "greater_than",
    ...G(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function sr(t, e) {
  return new Do({
    check: "greater_than",
    ...G(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function zs(t, e) {
  return new Uc({
    check: "multiple_of",
    ...G(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function ti(t, e) {
  return new Wc({
    check: "max_length",
    ...G(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Rn(t, e) {
  return new Hc({
    check: "min_length",
    ...G(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function ni(t, e) {
  return new Bc({
    check: "length_equals",
    ...G(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ju(t, e) {
  return new Vc({
    check: "string_format",
    format: "regex",
    ...G(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ku(t) {
  return new Jc({
    check: "string_format",
    format: "lowercase",
    ...G(t)
  });
}
// @__NO_SIDE_EFFECTS__
function qu(t) {
  return new Kc({
    check: "string_format",
    format: "uppercase",
    ...G(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Yu(t, e) {
  return new qc({
    check: "string_format",
    format: "includes",
    ...G(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function Xu(t, e) {
  return new Yc({
    check: "string_format",
    format: "starts_with",
    ...G(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Qu(t, e) {
  return new Xc({
    check: "string_format",
    format: "ends_with",
    ...G(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ft(t) {
  return new Qc({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function eh(t) {
  return /* @__PURE__ */ Ft((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function th() {
  return /* @__PURE__ */ Ft((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function nh() {
  return /* @__PURE__ */ Ft((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function rh() {
  return /* @__PURE__ */ Ft((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function sh() {
  return /* @__PURE__ */ Ft((t) => _a(t));
}
// @__NO_SIDE_EFFECTS__
function oh(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...G(n)
  });
}
// @__NO_SIDE_EFFECTS__
function ih(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...G(n)
  });
}
// @__NO_SIDE_EFFECTS__
function ah(t, e) {
  const n = /* @__PURE__ */ ch((r) => (r.addIssue = (s) => {
    if (typeof s == "string")
      r.issues.push(nn(s, r.value, n._zod.def));
    else {
      const o = s;
      o.fatal && (o.continue = !1), o.code ?? (o.code = "custom"), "input" in o || (o.input = r.value), o.inst ?? (o.inst = n), o.continue ?? (o.continue = !n._zod.def.abort), r.issues.push(nn(o));
    }
  }, t(r.value, r)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function ch(t, e) {
  const n = new je({
    check: "custom",
    ...G(e)
  });
  return n._zod.check = t, n;
}
function qt(t, ...e) {
  for (const n of e)
    for (const r of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, r) && yt(t, r, n[r]);
  return t;
}
function ri(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? Vt,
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
function gt(t, e, n, r, s) {
  const o = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: r.path, message: s }) : e.unrepresentable;
  if (o === "any")
    return !1;
  if (o === void 0 || o === "throw")
    throw new Error(s);
  return Object.assign(n, o), !0;
}
function be(t, e, n = { path: [], schemaPath: [] }) {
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
      const d = i.schema, p = e.processors[s.type];
      if (!p)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${s.type}`);
      p(t, e, d, u);
    }
    const h = t._zod.parent;
    h && (i.ref || (i.ref = h), be(h, e, u), e.seen.get(h).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && qt(i.schema, c), e.io === "input" && Pe(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((r = i.schema).default ?? (r.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function Os(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function si(t, e) {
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
      const h = t.external.registry.get(i[0])?.id, d = t.external.uri ?? ((m) => m);
      if (h)
        return { ref: d(h) };
      const p = i[1].defId ?? i[1].schema.id ?? `schema${t.counter++}`;
      return i[1].defId = p, { defId: p, ref: `${d("__shared")}#/${a}/${Os(p)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + Os(u) };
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
function oi(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const r of e) {
    if (!r || typeof r != "object")
      return;
    oi(r);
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
const ii = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Es = ["oneOf", "anyOf"];
function Ps(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function kr(t) {
  const e = [];
  for (const o of t) {
    if (typeof o != "object" || o.type !== "object")
      return null;
    for (const i in o)
      if (!ii.has(i))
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
        const u = l.properties?.[i] ?? Ps(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : kr(a) ?? { allOf: a };
      yt(n, i, c);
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
      const a = Ps(i);
      a && !o.some((c) => JSON.stringify(c) === JSON.stringify(a)) && o.push(a);
    }
    o.length === 1 ? s.additionalProperties = o[0] : o.length > 1 && (s.additionalProperties = { allOf: o });
  }
  return s;
}
function lh(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const s of ii)
    if (s in t)
      return;
  const n = e.filter((s) => Es.some((o) => Array.isArray(s[o])));
  let r = null;
  if (!n.length)
    r = kr(e);
  else {
    const s = n[0], o = Es.find((c) => Array.isArray(s[c]));
    if (Object.keys(s).length !== 1)
      return;
    const i = e.filter((c) => c !== s), a = s[o].map((c) => kr([...i, c]));
    if (a.some((c) => !c))
      return;
    r = { [o]: a };
  }
  r && (delete t.allOf, qt(t, r));
}
function ai(t, e) {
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
      const p = t.seen.get(h), m = p.schema;
      if (m.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(m)) : qt(l, m), qt(l, u), a._zod.parent === h)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in u || delete l[x];
      if (m.$ref && p.def)
        for (const x in l)
          x === "$ref" || x === "allOf" || x in p.def && JSON.stringify(l[x]) === JSON.stringify(p.def[x]) && delete l[x];
    }
    const d = a._zod.parent;
    if (d && d !== h) {
      r(d);
      const p = t.seen.get(d);
      if (p?.schema.$ref && (l.$ref = p.schema.$ref, p.def))
        for (const m in l)
          m === "$ref" || m === "allOf" || m in p.def && JSON.stringify(l[m]) === JSON.stringify(p.def[m]) && delete l[m];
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
        oi(a[1].def ?? a[1].schema);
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
          lh(l);
    }
  }
  const s = {};
  if (t.target === "draft-2020-12" ? s.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? s.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? s.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    s.$id = t.external.uri(a);
  }
  qt(s, n.defId ? n.schema : n.def ?? n.schema);
  const o = t.metadataRegistry.get(e)?.id;
  o !== void 0 && s.id === o && delete s.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, yt(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? s.$defs = i : s.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(s));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: jn(e, "input", t.processors),
          output: jn(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Pe(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const r = t._zod.def;
  if (r.type === "transform")
    return !0;
  if (r.type === "array")
    return Pe(r.element, n);
  if (r.type === "set")
    return Pe(r.valueType, n);
  if (r.type === "lazy")
    return Pe(r.getter(), n);
  if (r.type === "promise" || r.type === "optional" || r.type === "nonoptional" || r.type === "nullable" || r.type === "readonly" || r.type === "default" || r.type === "prefault" || r.type === "catch")
    return Pe(r.innerType, n);
  if (r.type === "intersection")
    return Pe(r.left, n) || Pe(r.right, n);
  if (r.type === "record" || r.type === "map")
    return Pe(r.keyType, n) || Pe(r.valueType, n);
  if (r.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Pe(r.in, n) || Pe(r.out, n);
  if (r.type === "object") {
    for (const s in r.shape)
      if (Pe(r.shape[s], n))
        return !0;
    return !1;
  }
  if (r.type === "union") {
    for (const s of r.options)
      if (Pe(s, n))
        return !0;
    return !1;
  }
  if (r.type === "tuple") {
    for (const s of r.items)
      if (Pe(s, n))
        return !0;
    return !!(r.rest && Pe(r.rest, n));
  }
  return !1;
}
const uh = (t, e = {}) => (n) => {
  const r = ri({ ...n, processors: e });
  return be(t, r), si(r, t), ai(r, t);
}, jn = (t, e, n = {}) => (r) => {
  const { libraryOptions: s, target: o } = r ?? {}, i = ri({ ...s ?? {}, target: o, io: e, processors: n });
  return be(t, i), si(i, t), ai(i, t);
}, Ct = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, Nt = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, Ts = (t, e) => {
  Ct(t, "minimum", e), Nt(t, "maximum", e);
}, ci = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, li = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, ui = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, hi = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, Is = (t, e) => Ct(t, "minimum", e.minimum), As = (t, e) => Nt(t, "maximum", e.maximum), Rs = (t) => (e, n) => {
  hi(e, n.format);
  const [r, s] = t[n.format];
  Ct(e, "minimum", r), Nt(e, "maximum", s);
}, hh = {
  greater_than: (t, e) => Ct(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => Nt(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => ci(t, e.value),
  number_format: Rs(Io),
  bigint_format: Rs(Oa),
  min_length: Is,
  max_length: As,
  length_equals: (t, e) => Ts(t, e.length),
  min_size: Is,
  max_size: As,
  size_equals: (t, e) => Ts(t, e.size),
  string_format: (t, e) => {
    hi(t, e.format), e.pattern && li(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => ui(t, e.mime)
};
function Ve(t) {
  const e = {}, n = t._zod.def, r = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const o of r)
    hh[o._zod.def.check]?.(e, o._zod.def);
  const s = t._zod.bag;
  s.minimum !== void 0 && Ct(e, "minimum", s.minimum), s.exclusiveMinimum !== void 0 && Ct(e, "exclusiveMinimum", s.exclusiveMinimum), s.maximum !== void 0 && Nt(e, "maximum", s.maximum), s.exclusiveMaximum !== void 0 && Nt(e, "exclusiveMaximum", s.exclusiveMaximum), s.multipleOf !== void 0 && ci(e, s.multipleOf), s.format !== void 0 && (e.format ?? (e.format = s.format), s.format.includes("int") && (e.isInt = !0)), s.mime && ui(e, s.mime);
  for (const o of s.patterns ?? [])
    li(e, o);
  return e;
}
const dh = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, fh = /* @__PURE__ */ new Map([
  [Vo, Ec],
  [Jr, Pc]
]), di = (t) => fh.get(t) ?? t, ph = (t, e, n, r) => {
  const s = n;
  s.type = "string";
  const { minimum: o, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = Ve(t);
  if (typeof o == "number" && (s.minLength = o), typeof i == "number" && (s.maxLength = i), a && (s.format = dh[a] ?? a, s.format === "" && delete s.format, (a === "time" || u) && delete s.format), l && (s.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(di);
    h.length === 1 ? s.pattern = h[0].source : h.length > 1 && (s.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, mh = (t, e, n, r) => {
  const s = n, { minimum: o, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = Ve(t);
  s.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (o ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), p = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? p ? (s.minimum = l, s.exclusiveMinimum = !0) : s.exclusiveMinimum = l : typeof o == "number" && (s.minimum = o), d ? p ? (s.maximum = c, s.exclusiveMaximum = !0) : s.exclusiveMaximum = c : typeof i == "number" && (s.maximum = i), a) {
    const m = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? m.add(Math.abs(b)) : gt(t, e, s, r, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [v, ...x] = m;
    v !== void 0 && (s.multipleOf = v), x.length && (s.allOf = [...s.allOf ?? [], ...x.map((b) => ({ multipleOf: b }))]);
  }
}, gh = (t, e, n, r) => {
  n.type = "boolean";
}, vh = (t, e, n, r) => {
  n.not = {};
}, bh = (t, e, n, r) => {
}, yh = (t, e, n, r) => {
  const s = t._zod.def, o = mr(s.entries);
  if (o.length === 0) {
    n.not = {};
    return;
  }
  o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), n.enum = o;
}, wh = (t, e, n, r) => {
  const s = t._zod.def;
  if (s.values.length === 0) {
    n.not = {};
    return;
  }
  const o = [];
  for (const i of s.values)
    if (i === void 0) {
      if (gt(t, e, n, r, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (gt(t, e, n, r, "BigInt literals cannot be represented in JSON Schema"))
        return;
      o.push(Number(i));
    } else
      o.push(i);
  if (o.length !== 0) if (o.length === 1) {
    const i = o[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), o.every((i) => typeof i == "boolean") && (n.type = "boolean"), o.every((i) => i === null) && (n.type = "null"), n.enum = o;
}, kh = (t, e, n, r) => {
  gt(t, e, n, r, "Custom types cannot be represented in JSON Schema");
}, xh = (t, e, n, r) => {
  gt(t, e, n, r, "Transforms cannot be represented in JSON Schema");
}, $h = (t, e, n, r) => {
  const s = n, o = t._zod.def, { minimum: i, maximum: a } = Ve(t);
  typeof i == "number" && (s.minItems = i), typeof a == "number" && (s.maxItems = a), s.type = "array", s.items = be(o.element, e, {
    ...r,
    path: [...r.path, "items"]
  });
};
function Zn(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? Zn(e.out) : e.type === "catch" ? Zn(e.innerType) : t._zod.optin;
}
const _h = (t, e, n, r) => {
  const s = n, o = t._zod.def, i = o.shape;
  if (Object.getOwnPropertySymbols(i).length && gt(t, e, s, r, "Symbol keys cannot be represented in JSON Schema"))
    return;
  s.type = "object", s.properties = {};
  for (const l in i)
    yt(s.properties, l, be(i[l], e, {
      ...r,
      path: [...r.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = o.shape[l];
    (e.io === "input" ? Zn(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (s.required = c), o.catchall?._zod.def.type === "never" ? s.additionalProperties = !1 : o.catchall ? o.catchall && (s.additionalProperties = be(o.catchall, e, {
    ...r,
    path: [...r.path, "additionalProperties"]
  })) : e.io === "output" && (s.additionalProperties = !1);
}, Sh = (t, e, n, r) => {
  const s = t._zod.def, o = s.inclusive === !1, i = s.options.map((a, c) => be(a, e, {
    ...r,
    path: [...r.path, o ? "oneOf" : "anyOf", c]
  }));
  o ? n.oneOf = i : n.anyOf = i;
}, Mh = (t, e, n, r) => {
  const s = t._zod.def, o = be(s.left, e, {
    ...r,
    path: [...r.path, "allOf", 0]
  }), i = be(s.right, e, {
    ...r,
    path: [...r.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(o) ? o.allOf : [o],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function xr(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const m = t.get(e)?.def;
    if (!m)
      return e;
    const v = xr(t, m, n);
    return v === m ? e : v;
  }
  for (const m of ["anyOf", "oneOf"]) {
    const v = e[m];
    if (!Array.isArray(v))
      continue;
    const x = v.map((b) => xr(t, b, n));
    x.some((b, w) => b !== v[w]) && (e = { ...e, [m]: x });
  }
  const r = Array.isArray(e.type) ? e.type : [e.type], s = !r.includes("string") && r.some((m) => m === "number" || m === "integer"), o = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!s && !o?.some((m) => typeof m == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...p } = e;
  return p.enum ? p.enum = p.enum.map((m) => typeof m == "number" ? String(m) : m) : typeof p.const == "number" && (p.const = String(p.const)), s && (p.type = "string", o || (p.pattern = (r.includes("number") ? Hr : Nc).source)), p;
}
const $r = /* @__PURE__ */ new WeakMap();
function zh(t) {
  const e = /* @__PURE__ */ new Map();
  for (const r of t.seen.values())
    r.def && !e.has(r.schema) && e.set(r.schema, r);
  const n = /* @__PURE__ */ new Map();
  for (const r of $r.get(t) ?? []) {
    const s = t.seen.get(r), o = (s?.def ?? s?.schema)?.propertyNames;
    if (!o || o === !0 || n.has(o))
      continue;
    const i = xr(e, o, /* @__PURE__ */ new Set());
    i !== o && n.set(o, i);
  }
  if (n.size)
    for (const r of t.seen.values())
      for (const s of [r.schema, r.def]) {
        const o = s && n.get(s.propertyNames);
        o && (s.propertyNames = o);
      }
}
const Oh = (t, e, n, r) => {
  const s = n, o = t._zod.def;
  s.type = "object";
  const i = o.keyType, a = Ve(i).patterns;
  if (o.mode === "loose" && a && a.size > 0) {
    const u = be(o.valueType, e, {
      ...r,
      path: [...r.path, "patternProperties", "*"]
    });
    s.patternProperties = {};
    for (const h of a)
      yt(s.patternProperties, di(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      s.propertyNames = be(o.keyType, e, {
        ...r,
        path: [...r.path, "propertyNames"]
      });
      let u = $r.get(e);
      u || (u = [], $r.set(e, u), e.deferred.push(() => zh(e))), u.push(t);
    }
    s.additionalProperties = be(o.valueType, e, {
      ...r,
      path: [...r.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && Zn(o.valueType) !== void 0;
  if (c && !o.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (s.required = u.map(String));
  }
}, Eh = (t, e, n, r) => {
  const s = t._zod.def, o = be(s.innerType, e, r), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = s.innerType, n.nullable = !0) : n.anyOf = [o, { type: "null" }];
}, Ph = (t, e, n, r) => {
  const s = t._zod.def;
  be(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
}, Kr = /* @__PURE__ */ Symbol();
function fi(t, e, n, r, s) {
  let o = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (o = !0, null));
  return o ? (gt(e, n, r, s, "BigInt defaults cannot be represented in JSON Schema"), Kr) : JSON.parse(i);
}
const Th = (t, e, n, r) => {
  const s = t._zod.def;
  be(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
  const i = fi(s.defaultValue, t, e, n, r);
  i !== Kr && (n.default = i);
}, Ih = (t, e, n, r) => {
  const s = t._zod.def;
  be(s.innerType, e, r);
  const o = e.seen.get(t);
  if (o.ref = s.innerType, e.io !== "input")
    return;
  const i = fi(s.defaultValue, t, e, n, r);
  i !== Kr && (n._prefault = i);
}, Ah = (t, e, n, r) => {
  const s = t._zod.def;
  be(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
  let i;
  try {
    i = s.catchValue(void 0);
  } catch {
    gt(t, e, n, r, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, Rh = (t, e, n, r) => {
  const s = t._zod.def, o = s.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? o ? s.out : s.in : s.out;
  be(i, e, r);
  const a = e.seen.get(t);
  a.ref = i;
}, jh = (t, e, n, r) => {
  const s = t._zod.def;
  be(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType, n.readOnly = !0;
}, pi = (t, e, n, r) => {
  const s = t._zod.def;
  be(s.innerType, e, r);
  const o = e.seen.get(t);
  o.ref = s.innerType;
}, js = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function pn(t, e, n) {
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
const Zh = (t, e) => {
  qa.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  js.has(n) || (js.add(n), pn(n, "format", (r) => (s) => Qa(r, s)), pn(n, "flatten", (r) => (s) => Xa(r, s)), pn(n, "addIssue", (r) => (s) => {
    r.issues.push(s), r.message = JSON.stringify(r.issues, gr, 2);
  }), pn(n, "addIssues", (r) => (s) => {
    r.issues.push(...s), r.message = JSON.stringify(r.issues, gr, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Ge = /* @__PURE__ */ O("ZodError", Zh, void 0, {
  Parent: Error
}), Ch = /* @__PURE__ */ Fr(Ge), Nh = /* @__PURE__ */ Ur(Ge), Lh = /* @__PURE__ */ Gr(Ge), Dh = /* @__PURE__ */ Wr(Ge), Fh = /* @__PURE__ */ oc(Ge), Uh = /* @__PURE__ */ ic(Ge), Gh = /* @__PURE__ */ ac(Ge), Wh = /* @__PURE__ */ cc(Ge), Hh = /* @__PURE__ */ lc(Ge), Bh = /* @__PURE__ */ uc(Ge), Vh = /* @__PURE__ */ hc(Ge), Jh = /* @__PURE__ */ dc(Ge);
function Kh() {
  Je.localeError || Qe(fu());
}
function Bn() {
  Je.memoizer || Qe({ memoizer: uu() });
}
const he = /* @__PURE__ */ O("ZodType", (t, e) => (Kh(), ue.init(t, e), t.def = e, t.type = e.type, t), {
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
    return wt(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(Gd(t, e));
  },
  superRefine(t, e) {
    return this.check(Wd(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ Ft(t));
  },
  optional() {
    return Ls(this);
  },
  exactOptional() {
    return Pd(this);
  },
  nullable() {
    return Ds(this);
  },
  nullish() {
    return Ls(Ds(this));
  },
  nonoptional(t) {
    return Zd(this, t);
  },
  array() {
    return xe(this);
  },
  or(t) {
    return qr([this, t]);
  },
  and(t) {
    return Md(this, t);
  },
  transform(t) {
    return Fs(this, Ed(t));
  },
  default(t) {
    return Ad(this, t);
  },
  prefault(t) {
    return jd(this, t);
  },
  catch(t) {
    return Nd(this, t);
  },
  pipe(t) {
    return Fs(this, t);
  },
  readonly() {
    return Fd(this);
  },
  describe(t) {
    const e = this.clone();
    return Vt.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return Vt.get(this);
    const e = this.clone();
    return Vt.add(e, t[0]), e;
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
    return Ro(this, "~standard", {
      ...Uo(this),
      jsonSchema: {
        input: jn(this, "input"),
        output: jn(this, "output")
      }
    });
  },
  set "~standard"(t) {
    mt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return Ch(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await Nh(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Lh(this, t, e);
  },
  async safeParseAsync(t, e) {
    return Dh(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    mt(this, "spa", t);
  },
  validate(t, e) {
    return nc(this, t, e);
  },
  validateAsync(t, e) {
    return sc(this, t, e);
  },
  encode: function t(e, n) {
    return Fh(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return Uh(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await Gh(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Wh(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return Hh(this, t, e);
  },
  safeDecode(t, e) {
    return Bh(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return Vh(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return Jh(this, t, e);
  },
  toJSONSchema(t) {
    return uh(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return Vt.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), mi = /* @__PURE__ */ O(
  "_ZodString",
  (t, e) => {
    Vr.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => ph(t, n, r);
  },
  /* @__PURE__ */ jo({
    format: (t) => Ve(t).format ?? null,
    minLength: (t) => Ve(t).minimum ?? null,
    maxLength: (t) => Ve(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ Ju(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ Yu(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ Xu(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ Qu(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ Rn(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ ti(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ ni(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ Rn(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ Ku(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ qu(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ th());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ eh(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ nh());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ rh());
    },
    slugify() {
      return this.check(/* @__PURE__ */ sh());
    }
  })
), qh = /* @__PURE__ */ O("ZodString", (t, e) => {
  Vr.init(t, e), mi.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ vu(td, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ $u(rd, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ Nu(bd, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ _u(sd, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ bu(nd, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ yu(mn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ wu(mn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ ku(mn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ xu(mn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ Su(od, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ Mu(id, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ zu(ad, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Ou(cd, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ ju(md, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ Zu(gd, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ Eu(ld, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ Pu(ud, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ Tu(hd, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ Iu(dd, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ Au(fd, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ Ru(pd, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Cu(vd, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ Lu(Yh, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Du(Xh, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Fu(Qh, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ Uu(ed, t));
  }
});
function Ke(t) {
  return /* @__PURE__ */ gu(qh, t);
}
const de = /* @__PURE__ */ O("ZodStringFormat", (t, e) => {
  ce.init(t, e), mi.init(t, e);
}), Yh = /* @__PURE__ */ O("ZodISODateTime", (t, e) => {
  yl.init(t, e), de.init(t, e);
}), Xh = /* @__PURE__ */ O("ZodISODate", (t, e) => {
  wl.init(t, e), de.init(t, e);
}), Qh = /* @__PURE__ */ O("ZodISOTime", (t, e) => {
  kl.init(t, e), de.init(t, e);
}), ed = /* @__PURE__ */ O("ZodISODuration", (t, e) => {
  xl.init(t, e), de.init(t, e);
}), td = /* @__PURE__ */ O("ZodEmail", (t, e) => {
  ol.init(t, e), de.init(t, e);
}), nd = /* @__PURE__ */ O("ZodGUID", (t, e) => {
  rl.init(t, e), de.init(t, e);
}), mn = /* @__PURE__ */ O("ZodUUID", (t, e) => {
  sl.init(t, e), de.init(t, e);
}), rd = /* @__PURE__ */ O("ZodURL", (t, e) => {
  hl.init(t, e), de.init(t, e);
}), sd = /* @__PURE__ */ O("ZodEmoji", (t, e) => {
  dl.init(t, e), de.init(t, e);
}), od = /* @__PURE__ */ O("ZodNanoID", (t, e) => {
  fl.init(t, e), de.init(t, e);
}), id = /* @__PURE__ */ O("ZodCUID", (t, e) => {
  pl.init(t, e), de.init(t, e);
}), ad = /* @__PURE__ */ O("ZodCUID2", (t, e) => {
  ml.init(t, e), de.init(t, e);
}), cd = /* @__PURE__ */ O("ZodULID", (t, e) => {
  gl.init(t, e), de.init(t, e);
}), ld = /* @__PURE__ */ O("ZodXID", (t, e) => {
  vl.init(t, e), de.init(t, e);
}), ud = /* @__PURE__ */ O("ZodKSUID", (t, e) => {
  bl.init(t, e), de.init(t, e);
}), hd = /* @__PURE__ */ O("ZodIPv4", (t, e) => {
  $l.init(t, e), de.init(t, e);
}), dd = /* @__PURE__ */ O("ZodIPv6", (t, e) => {
  Sl.init(t, e), de.init(t, e);
}), fd = /* @__PURE__ */ O("ZodCIDRv4", (t, e) => {
  Ml.init(t, e), de.init(t, e);
}), pd = /* @__PURE__ */ O("ZodCIDRv6", (t, e) => {
  Ol.init(t, e), de.init(t, e);
}), md = /* @__PURE__ */ O("ZodBase64", (t, e) => {
  El.init(t, e), de.init(t, e);
}), gd = /* @__PURE__ */ O("ZodBase64URL", (t, e) => {
  Tl.init(t, e), de.init(t, e);
}), vd = /* @__PURE__ */ O("ZodE164", (t, e) => {
  Il.init(t, e), de.init(t, e);
}), bd = /* @__PURE__ */ O("ZodJWT", (t, e) => {
  Rl.init(t, e), de.init(t, e);
}), gi = /* @__PURE__ */ O(
  "ZodNumber",
  (t, e) => {
    Jo.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => mh(t, n, r, s), t.isFinite = !0;
  },
  /* @__PURE__ */ jo({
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
      return this.check(/* @__PURE__ */ Ms(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ sr(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ sr(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ Ss(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ rr(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ rr(t, e));
    },
    int(t) {
      return this.check(Zs(t));
    },
    safe(t) {
      return this.check(Zs(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ Ms(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ sr(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ Ss(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ rr(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ zs(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ zs(t, e));
    },
    finite() {
      return this;
    }
  })
);
function vi(t) {
  return /* @__PURE__ */ Gu(gi, t);
}
const yd = /* @__PURE__ */ O("ZodNumberFormat", (t, e) => {
  jl.init(t, e), gi.init(t, e);
});
function Zs(t) {
  return /* @__PURE__ */ Wu(yd, t);
}
const wd = /* @__PURE__ */ O("ZodBoolean", (t, e) => {
  Zl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => gh(t, n, r);
});
function Vn(t) {
  return /* @__PURE__ */ Hu(wd, t);
}
const kd = /* @__PURE__ */ O("ZodUnknown", (t, e) => {
  Cl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => bh();
});
function Cn() {
  return /* @__PURE__ */ Bu(kd);
}
const xd = /* @__PURE__ */ O("ZodNever", (t, e) => {
  Nl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => vh(t, n, r);
});
function bi(t) {
  return /* @__PURE__ */ Vu(xd, t);
}
const $d = /* @__PURE__ */ O("ZodArray", (t, e) => {
  Bn(), Fl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => $h(t, n, r, s), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ Rn(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ Rn(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ ti(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ ni(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function xe(t, e) {
  return /* @__PURE__ */ oh($d, t, e);
}
const yi = /* @__PURE__ */ O("ZodObject", (t, e) => {
  Bn(), Wl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => _h(t, n, r, s), Ua(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return it(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(Le(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(Le(this._zod.def, { catchall: Cn() }));
  },
  loose() {
    return this.clone(Le(this._zod.def, { catchall: Cn() }));
  },
  strict() {
    return this.clone(Le(this._zod.def, { catchall: bi() }));
  },
  strip() {
    return this.clone(Le(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return Ta(this, t);
  },
  safeExtend(t) {
    return Ia(this, t);
  },
  merge(t) {
    return Aa(this, t);
  },
  pick(t) {
    return Ea(this, t);
  },
  omit(t) {
    return Pa(this, t);
  },
  partial(...t) {
    return as(wi, this, t[0]);
  },
  exactPartial(...t) {
    return as(ki, this, t[0], "exactPartial");
  },
  required(...t) {
    return Ra(xi, this, t[0]);
  }
});
function qe(t, e) {
  return new yi({
    type: "object",
    shape: t,
    catchall: bi(),
    ...G(e)
  });
}
function Cs(t, e) {
  return new yi({
    type: "object",
    shape: t,
    catchall: Cn(),
    ...G(e)
  });
}
const _d = /* @__PURE__ */ O("ZodUnion", (t, e) => {
  Hl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Sh(t, n, r, s), t.options = e.options;
});
function qr(t, e) {
  return new _d({
    type: "union",
    options: t,
    ...G(e)
  });
}
const Sd = /* @__PURE__ */ O("ZodIntersection", (t, e) => {
  Bl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Mh(t, n, r, s);
});
function Md(t, e) {
  return new Sd({
    type: "intersection",
    left: t,
    right: e
  });
}
const Ns = /* @__PURE__ */ O("ZodRecord", (t, e) => {
  Bn(), Vl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Oh(t, n, r, s), t.keyType = e.keyType, t.valueType = e.valueType;
});
function _r(t, e, n) {
  return !e || !e._zod ? new Ns({
    type: "record",
    keyType: Ke(),
    valueType: t,
    ...G(e)
  }) : new Ns({
    type: "record",
    keyType: t,
    valueType: e,
    ...G(n)
  });
}
const Sr = /* @__PURE__ */ O("ZodEnum", (t, e) => {
  Jl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (r, s, o) => yh(t, r, s), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (r, s) => {
    const o = {};
    for (const i of r)
      if (n.has(i))
        o[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Sr({
      ...e,
      checks: [],
      ...G(s),
      entries: o
    });
  }, t.exclude = (r, s) => {
    const o = { ...e.entries };
    for (const i of r)
      if (n.has(i))
        delete o[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new Sr({
      ...e,
      checks: [],
      ...G(s),
      entries: o
    });
  };
});
function it(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((r) => [r, r])) : t;
  return new Sr({
    type: "enum",
    entries: n,
    ...G(e)
  });
}
const zd = /* @__PURE__ */ O("ZodLiteral", (t, e) => {
  Kl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => wh(t, n, r, s), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function Lt(t, e) {
  return new zd({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...G(e)
  });
}
const Od = /* @__PURE__ */ O("ZodTransform", (t, e) => {
  Bn(), ql.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => xh(t, n, r, s), t._zod.parse = (n, r) => {
    if (r.direction === "backward")
      throw new Zo(t.constructor.name);
    n.addIssue = (o) => {
      if (typeof o == "string")
        n.issues.push(nn(o, n.value, e));
      else {
        const i = o;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(nn(i));
      }
    };
    const s = e.transform(n.value, n);
    return s instanceof Promise ? s.then((o) => (n.value = o, n)) : (n.value = s, n);
  };
});
function Ed(t) {
  return new Od({
    type: "transform",
    transform: t
  });
}
const wi = /* @__PURE__ */ O("ZodOptional", (t, e) => {
  Yo.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => pi(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Ls(t) {
  return new wi({
    type: "optional",
    innerType: t
  });
}
const ki = /* @__PURE__ */ O("ZodExactOptional", (t, e) => {
  Yl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => pi(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Pd(t) {
  return new ki({
    type: "optional",
    innerType: t
  });
}
const Td = /* @__PURE__ */ O("ZodNullable", (t, e) => {
  Xl.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Eh(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Ds(t) {
  return new Td({
    type: "nullable",
    innerType: t
  });
}
const Id = /* @__PURE__ */ O("ZodDefault", (t, e) => {
  Ql.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Th(t, n, r, s), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function Ad(t, e) {
  return new Id({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Po(e);
    }
  });
}
const Rd = /* @__PURE__ */ O("ZodPrefault", (t, e) => {
  eu.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Ih(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function jd(t, e) {
  return new Rd({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Po(e);
    }
  });
}
const xi = /* @__PURE__ */ O("ZodNonOptional", (t, e) => {
  tu.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Ph(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Zd(t, e) {
  return new xi({
    type: "nonoptional",
    innerType: t,
    ...G(e)
  });
}
const Cd = /* @__PURE__ */ O("ZodCatch", (t, e) => {
  nu.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Ah(t, n, r, s), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function Nd(t, e) {
  return new Cd({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Wa(e)
  });
}
const Ld = /* @__PURE__ */ O("ZodPipe", (t, e) => {
  ru.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => Rh(t, n, r, s), t.in = e.in, t.out = e.out;
});
function Fs(t, e) {
  return new Ld({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const Dd = /* @__PURE__ */ O("ZodReadonly", (t, e) => {
  su.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => jh(t, n, r, s), t.unwrap = () => t._zod.def.innerType;
});
function Fd(t) {
  return new Dd({
    type: "readonly",
    innerType: t
  });
}
const Ud = /* @__PURE__ */ O("ZodCustom", (t, e) => {
  ou.init(t, e), he.init(t, e), t._zod.processJSONSchema = (n, r, s) => kh(t, n, r, s);
});
function Gd(t, e = {}) {
  return /* @__PURE__ */ ih(Ud, t, e);
}
function Wd(t, e) {
  return /* @__PURE__ */ ah(t, e);
}
const Hd = /^[a-z][a-z0-9-]*$/, Jn = ["idle", "active", "busy", "ok", "error", "off"], $i = ["idle", "active", "error", "off"], rn = ["added", "changed", "removed"], Bd = ["added", "changed", "removed", "none"], Dt = Ke().regex(Hd).describe("Lowercase letters, digits and hyphens, starting with a letter"), He = Ke().min(1).describe("Id of an object in this scene"), De = (t) => Ke().min(1).max(t), Vd = qe({
  file: Ke().min(1).describe("Path relative to the repository root"),
  line: vi().int().min(1).optional(),
  symbol: Ke().min(1).optional()
}), Jd = _r(Ke().min(L.dataKey.min).max(L.dataKey.max), qr([Ke().max(L.valueText.hard), vi(), Vn()])).meta({ maxProperties: L.dataEntries.hard }), Kd = it(rn), Yr = {
  note: De(L.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: xe(Vd).max(L.refEntries.hard).optional(),
  data: Jd.optional(),
  change: Kd.optional().describe("What the work did to this object")
}, Kn = De(L.label.hard), _i = De(L.sublabel.hard), qd = qe({
  status: it(Jn).nullable().optional(),
  badge: De(L.badge.hard).nullable().optional(),
  label: Kn.nullable().optional(),
  sublabel: _i.nullable().optional()
}), Yd = qe({
  at: He,
  text: De(L.calloutText.hard)
}), Xd = {
  say: De(L.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: De(L.part.hard).optional().describe("Starts a chapter with this title"),
  title: De(L.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: xe(He).optional(),
  hide: xe(He).optional(),
  set: _r(He, qd).optional(),
  mark: _r(He, it(Bd)).optional(),
  camera: qr([Lt("all"), xe(He).min(1)]).optional(),
  focus: xe(He).min(1).optional(),
  pulse: xe(He).optional(),
  callout: xe(Yd).max(L.calloutsPerStep.hard).optional()
}, Xr = De(L.sceneTitle.hard), Si = De(L.summary.hard);
function Qd(t, e, n) {
  const r = qe({ ...Xd, ...n });
  return qe({
    version: Lt(1).optional(),
    id: Dt.optional(),
    template: Lt(t),
    title: Xr,
    summary: Si.optional(),
    ...e,
    steps: xe(r).min(L.stepsHard.min).max(L.stepsHard.max)
  });
}
const Us = qe({
  version: Lt(1),
  title: Xr,
  scenes: xe(Cn()).min(L.scenesHard.min).max(L.scenesHard.max)
}), Gs = Cs({
  version: Lt(1).optional(),
  id: Dt.optional(),
  template: Ke(),
  title: Xr,
  summary: Si.optional(),
  steps: xe(
    Cs({
      say: De(L.say.hard).optional(),
      part: De(L.part.hard).optional(),
      title: De(L.stepTitle.hard).optional()
    })
  ).min(L.stepsHard.min).max(L.stepsHard.max)
});
function Nn(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function Ln(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function Z(t) {
  return JSON.stringify(t);
}
function Ue(t) {
  return t.map(Z).join(", ");
}
function ef(t, e) {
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
function tf(t, e) {
  let n, r = 1 / 0;
  const s = t.toLowerCase();
  for (const i of e) {
    const a = ef(s, i.toLowerCase());
    a < r && (r = a, n = i);
  }
  if (n === void 0) return;
  const o = Math.max(2, Math.ceil(t.length / 3));
  if (r <= o || n.toLowerCase().includes(s) || s.includes(n.toLowerCase())) return n;
}
function vt(t, e) {
  const n = tf(t, e);
  return n === void 0 ? void 0 : `Did you mean ${Z(n)}?`;
}
function or(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${Z(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function sn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function Jt(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const r = sn(e);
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
function Ws(t, e) {
  const n = sn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const r of n.options) {
    const s = Jt(r), o = sn(s);
    if (o?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || o?.type === "array" && Array.isArray(e)) return s;
  }
  return t;
}
function nf(t, e, n) {
  let r = Jt(t), s = n;
  for (const o of e) {
    r = Jt(Ws(r, s));
    const i = sn(r);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof o == "string")
      r = i.shape[o];
    else if (i.type === "array" && typeof o == "number")
      r = i.element;
    else if (i.type === "record")
      r = i.valueType;
    else
      return;
    s = Mi(s, [o]), r = Jt(r);
  }
  return Jt(Ws(r, s));
}
function rf(t, e, n) {
  const r = sn(nf(t, e, n));
  return r?.type === "object" && r.shape ? Object.keys(r.shape) : [];
}
function Mi(t, e) {
  let n = t;
  for (const r of e) {
    if (n === null || typeof n != "object") return;
    n = n[r];
  }
  return n;
}
function Mr(t) {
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
function sf(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Hs(t) {
  const e = [];
  for (const r of t) {
    const s = r[0];
    s && (s.code === "invalid_type" ? e.push(Mr(s.expected)) : s.code === "invalid_value" && e.push(s.values.map((o) => JSON.stringify(o)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function of(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${Z(e === "" ? "node-1" : e)}.`;
}
const af = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function qn(t, e, n, r, s = []) {
  for (const o of t) {
    const i = [...s, ...o.path];
    cf(o, i, e, n, r);
  }
}
function cf(t, e, n, r, s) {
  const o = Mi(r, e), i = sf(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = rf(n, e, r);
      for (const c of t.keys) {
        const u = vt(c, a) ?? (a.length > 0 ? `Allowed fields here: ${Ue(a)}.` : void 0);
        s.error([...e, c], `Unknown field ${Z(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      o === void 0 ? s.error(e, `Missing required field ${Z(i)}.`, `Add ${Z(i)} as ${Mr(t.expected)}.`) : s.error(e, `Expected ${Mr(t.expected)}, got ${or(o)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (o === void 0) {
        s.error(e, `Missing required field ${Z(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof o == "string" ? vt(o, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      s.error(e, `${Ln(or(o))} is not allowed for ${Z(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? s.error(e, `${Z(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? s.error(e, `${Z(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, af[i]) : s.error(e, `${Z(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof o == "string" ? o.length : 0;
        s.error(e, `${Z(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(o) ? o.length : 0;
        s.error(e, `${Z(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        s.error(e, `${Z(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof o == "string" ? s.error(e, `${Z(o)} is not a valid id.`, of(o)) : s.error(e, `${Z(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && o !== void 0 && typeof o == "object") {
        qn(a, n, r, s, e);
        return;
      }
      o === void 0 ? s.error(e, `Missing required field ${Z(i)}.`, `Use ${Hs(t.errors)}.`) : s.error(e, `${Ln(or(o))} is not allowed for ${Z(i)}.`, `Use ${Hs(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? s.error(e, `The key ${Z(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : s.error(e, a === "" ? "An empty key names no object." : `The key ${Z(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      s.error(e, t.message);
  }
}
function lf(t, e) {
  const n = t.width > Xe.width, r = t.height > Xe.height;
  if (!n && !r) return;
  const s = Math.ceil(t.width), o = Math.ceil(t.height), i = [n ? `${String(s)} label sizes wide (the budget is ${String(Xe.width)})` : "", r ? `${String(o)} label sizes high (the budget is ${String(Xe.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", r ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(Xe.text)} px in a picture of ${Xe.picture}.`, a);
}
function uf(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const r = t.schema.safeParse(e);
      if (!r.success) {
        qn(r.error.issues, t.schema, e, n.sink);
        return;
      }
      const s = t.normalise(r.data), o = n.sink.errors.length;
      if (t.check(r.data, s, n), n.sink.errors.length > o) return;
      const i = t.size?.(s) ?? null;
      return i && lf(i, n.sink), s;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function Ne(t, e, n, r, s) {
  typeof n == "string" && n.length > r.recommended && n.length <= r.hard && t.warn(e, `${s} is ${String(n.length)} characters long; up to ${String(r.recommended)} reads best.`, "Shorten it if you can.");
}
function ir(t, e, n) {
  if (Ne(t, [...e, "label"], n.label, L.label, "The label"), Ne(t, [...e, "sublabel"], n.sublabel, L.sublabel, "The sublabel"), Ne(t, [...e, "note"], n.note, L.note, "The note"), n.ref && n.ref.length > L.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(L.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const r = Object.entries(n.data);
    r.length > L.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(r.length)} entries; the limit is ${String(L.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : r.length > L.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(r.length)} entries; up to ${String(L.dataEntries.recommended)} reads best.`);
    for (const [s, o] of r) {
      const i = String(o);
      i.length > L.valueText.hard ? t.error([...e, "data", s], `The value of ${Z(s)} is ${String(i.length)} characters long as text; the limit is ${String(L.valueText.hard)}.`, "Shorten the value.") : i.length > L.valueText.recommended && t.warn([...e, "data", s], `The value of ${Z(s)} is ${String(i.length)} characters long; up to ${String(L.valueText.recommended)} reads best.`);
    }
  }
}
function hf(t, e, n) {
  Ne(t, [...e, "say"], n.say, L.say, '"say"'), Ne(t, [...e, "part"], n.part, L.part, '"part"'), Ne(t, [...e, "title"], n.title, L.stepTitle, "The title");
  for (const [s, o] of Object.entries(n.set ?? {}))
    Ne(t, [...e, "set", s, "badge"], o.badge, L.badge, "The badge"), Ne(t, [...e, "set", s, "label"], o.label, L.label, "The label"), Ne(t, [...e, "set", s, "sublabel"], o.sublabel, L.sublabel, "The sublabel");
  const r = n.callout ?? [];
  r.length > L.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(r.length)} callouts in one step; up to ${String(L.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((s, o) => Ne(t, [...e, "callout", o, "text"], s.text, L.calloutText, "The callout text"));
}
function df(t, e, n) {
  const r = n ? L.stepsInDeckRecommended : L.stepsRecommended;
  (e < r.min || e > r.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(r.min)} to ${String(r.max)} read best${n ? " inside a deck" : ""}.`);
}
function ff(t) {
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
function gn(t, e, n, r, s, o = "Split the picture into several scenes, or move details into an inner part.") {
  n > r.hard ? t.error(e, `${String(n)} ${s}; the limit is ${String(r.hard)}.`, o) : n > r.recommended && t.warn(e, `${String(n)} ${s}; up to ${String(r.recommended)} reads best.`);
}
function pf(t, e) {
  return `${t}->${e}`;
}
function mf(t, e, n, r = "edge", s = "edges") {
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
          `Several ${r}s go from ${Z(c.from)} to ${Z(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${r}, for example ${Z(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function gf(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function vf(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, r] of t) e.set(n, { ...r });
  return e;
}
function bf(t, e, n) {
  for (const r of e ?? []) {
    const s = t.get(r);
    s && (s.hidden = !1);
  }
  for (const r of n ?? []) {
    const s = t.get(r);
    s && (s.hidden = !0);
  }
}
function yf(t, e) {
  if (e)
    for (const [n, r] of Object.entries(e)) {
      const s = t.get(n);
      s && (s.mark = r === "none" ? null : r);
    }
}
function Bs(t, e) {
  const n = [], r = /* @__PURE__ */ new Set([t]), s = [...e.containers(t)];
  for (; s.length > 0; ) {
    const o = s.shift();
    r.has(o) || (r.add(o), n.push(o), s.push(...e.containers(o)));
  }
  return n;
}
function wf(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) r.set(c, "normal");
    return r;
  }
  const s = new Set(t), o = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (s.has(c) || Bs(c, e).some((l) => s.has(l))) && o.add(c);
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
      for (const l of Bs(c, e)) a.add(l);
  for (const c of e.ids()) r.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return r;
}
const kf = ["status", "badge", "label", "sublabel"];
class Vs {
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
function Js(t, e, n, r = (s) => t.containers(s)) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Set(), i = (c) => {
    const l = s.get(c);
    if (l !== void 0) return l;
    const u = t.get(c), h = e.get(c);
    if (!u || !h || o.has(c)) return !1;
    o.add(c);
    let d = !h.hidden;
    d && n && (d = n(c));
    for (const p of r(c)) {
      if (!d) break;
      t.get(p) && (d = i(p));
    }
    return d && u.ends && (d = i(u.ends[0]) && i(u.ends[1])), o.delete(c), s.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of t.ids()) i(c) && a.add(c);
  return a;
}
function xf(t, e, n) {
  const r = e.containers;
  if (!r) return new Vs(t, (o) => t.containers(o), !1);
  const s = /* @__PURE__ */ new Map();
  return new Vs(
    t,
    (o) => {
      let i = s.get(o);
      return i || (i = r(o, n) ?? t.containers(o), s.set(o, i)), i;
    },
    !0
  );
}
function $f(t, e, n) {
  const r = n.region?.(t, e) ?? null;
  return r || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Ks(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function _f(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function Sf(t, e, n) {
  const r = t, s = (d, p, m, v, x, b, w) => {
    const k = n.gate ? (D) => n.gate(D, v) : null, g = xf(r, n, v), y = (D) => g.containers(D), $ = Js(t, p, k, y), P = k ? Js(t, p, null, y) : $, j = n.drawn, W = j ? new Set([...$].filter((D) => j(D, v, $))) : $, C = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: p,
      visible: $,
      placed: P,
      drawn: W,
      graph: g,
      set: m,
      camera: x,
      region: $f(x, v, n),
      focus: C,
      emphasis: wf(C, g, $),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((D) => ({ at: D.at, text: D.text })),
      lasting: v,
      moment: n.moment(b, { index: d, lasting: v, visible: $, drawn: W, objects: p, previous: w })
    };
  }, o = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) o.set(d.id, gf(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, p] of o) i.set(d, Ks(p));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = o;
  const h = [s(-1, o, a, c, l, null, null)];
  return e.forEach((d, p) => {
    u = vf(u);
    for (const [v, x] of u) {
      const b = i.get(v);
      b && _f(x, b);
    }
    const m = c;
    c = n.lasting(m, d, u, p), i = /* @__PURE__ */ new Map();
    for (const [v, x] of u) i.set(v, Ks(x));
    if (bf(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([v, x]) => [v, { ...x }]));
      for (const [v, x] of Object.entries(d.set)) {
        if (!t.get(v)) continue;
        let w = a.get(v) ?? {};
        for (const k of kf) {
          const g = x[k];
          g !== void 0 && (g === null ? w = Object.fromEntries(Object.entries(w).filter(([y]) => y !== k)) : w[k] = g);
        }
        Object.keys(w).length > 0 ? a.set(v, w) : a.delete(v);
      }
    }
    for (const [v, x] of u) {
      const b = a.get(v);
      b && (b.status !== void 0 && (x.status = b.status), b.badge !== void 0 && (x.badge = b.badge), b.label !== void 0 && (x.label = b.label), b.sublabel !== void 0 && (x.sublabel = b.sublabel));
    }
    yf(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(m, c) && (l = "all"), h.push(s(p, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function vn(t, e, n) {
  const r = 1 - n;
  return 3 * r * r * n * t + 3 * r * n * n * e + n * n * n;
}
function Mf(t, e, n) {
  const r = 1 - n;
  return 3 * r * r * t + 6 * r * n * (e - t) + 3 * n * n * (1 - e);
}
function zf(t, e, n, r) {
  return (s) => {
    if (!(s > 0)) return 0;
    if (s >= 1) return 1;
    let o = s;
    for (let i = 0; i < 8; i++) {
      const a = vn(t, n, o) - s;
      if (Math.abs(a) < 1e-7) break;
      const c = Mf(t, n, o);
      if (Math.abs(c) < 1e-6) break;
      o -= a / c;
    }
    if (!(o >= 0 && o <= 1) || Math.abs(vn(t, n, o) - s) > 1e-5) {
      let i = 0, a = 1;
      o = s;
      for (let c = 0; c < 40; c++) {
        const l = vn(t, n, o);
        if (Math.abs(l - s) < 1e-7) break;
        l < s ? i = o : a = o, o = (i + a) / 2;
      }
    }
    return vn(e, r, o);
  };
}
const On = zf(0.42, 0, 0.58, 1);
function Of(t, e) {
  return t.length === e.length && t.every((n, r) => n === e[r]);
}
function zi(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const s = t.prev.graph.containers(e), o = t.cur.graph.containers(e);
  if (!Of(s, o)) return { kind: "template" };
  for (const i of o)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return zi(t, i, n + 1);
  return { kind: "own", id: e };
}
function Oi(t, e) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const n = t.drawn;
  return n && (!n(e, t.prev.lasting, t.prev.visible) || !n(e, t.cur.lasting, t.cur.visible)) ? { kind: "template" } : zi(t, e, 0);
}
function Ef(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function ar(t) {
  return [...new Set(t ?? [])];
}
function Pf(t, e) {
  for (const [n, r] of e.emphasis)
    if (r === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Tf(t, e) {
  const { index: n, prev: r, cur: s } = t, o = [], i = (l) => n.order(l), a = { at: "t0", duration: pe.main }, c = { at: "t0", duration: pe.short };
  for (const l of n.objects.values()) {
    if (r.drawn.has(l.id) === s.drawn.has(l.id)) continue;
    const u = Oi(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = s.drawn.has(l.id), d = h ? "appear" : "disappear";
    o.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: Ef(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => o.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => o.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Pf(r, s) && o.push({ id: "focus", kind: "focus", targets: ar(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), ar(e.pulse).forEach((l, u) => o.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => o.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && o.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !fa(r.region, s.region)) {
    const l = s.region, u = l.kind === "ids" ? ar(l.ids) : l.kind === "open" ? [l.id] : [];
    o.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return o;
}
function En(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function If(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Ie((e - t) / pe.reduced), still: !0 };
  const r = e - t, s = r % pe.loop / pe.loop, o = r < pe.loop ? Ie(r / pe.short) : 1;
  return { phase: s, opacity: o, still: !1 };
}
function Af(t) {
  const { index: e, prev: n, cur: r, timeline: s, motion: o } = t, i = Math.max(0, t.t), a = (h) => st(s.byId.get(h), i), c = tn(i, o), l = s.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, p = n.objects.get(d), m = r.objects.get(d);
    if (!p || !m) continue;
    const v = n.drawn.has(d), x = r.drawn.has(d);
    let b = x ? 1 : 0, w = null;
    if (v !== x) {
      w = x ? "appear" : "disappear";
      const P = Oi(t, d), j = P.kind === "template" ? t.carried(d, x) : a(`${x ? "appear" : "disappear"}:${P.id}`);
      b = x ? j : 1 - j;
    }
    const k = (P, j) => {
      const W = s.byId.get(P === "mark" ? `mark:${d}` : `set:${d}`);
      if (W) return st(W, i);
      if (!j) return 1;
      const C = t.carries?.(d, P);
      return C ? st(s.byId.get(C), i) : 1;
    }, g = [];
    n.pulse.includes(d) && c > 0 && g.push({ phase: 0.35, opacity: c, still: !0 });
    const y = s.byId.get(`pulse:${d}`);
    if (y) {
      const P = If(y.start, i, o);
      P && g.push(P);
    }
    const $ = !v && x ? En(r, d) : Te(En(n, d), En(r, d), l);
    u.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? w : null,
      dim: $,
      status: Be(p.status, m.status, k("status", p.status !== m.status)),
      badge: Be(p.badge, m.badge, k("badge", p.badge !== m.badge)),
      label: Be(p.label, m.label, k("label", p.label !== m.label)),
      sublabel: Be(p.sublabel, m.sublabel, k("sublabel", p.sublabel !== m.sublabel)),
      mark: Be(p.mark, m.mark, k("mark", p.mark !== m.mark)),
      pulses: g
    });
  }
  return u;
}
function Rf(t, e, n) {
  const r = /* @__PURE__ */ new Map();
  for (const s of t.index.objects.values()) {
    const o = e.objects.get(s.id);
    o && r.set(s.id, {
      id: s.id,
      visible: e.drawn.has(s.id) ? 1 : 0,
      entering: null,
      dim: En(e, s.id),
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
function jf(t, e, n, r, s) {
  const o = (d) => st(n.byId.get(d), r), i = tn(r, s), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = o("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, p) => c.push({ key: `callout:${String(t.index)}:${String(p)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, p) => {
    const m = n.byId.get(`callout:${String(p)}`);
    m && r < m.start || c.push({ key: `callout:${String(e.index)}:${String(p)}`, step: e.index, at: d.at, text: d.text, opacity: st(m, r) });
  });
  const l = n.byId.get("camera"), u = st(l, r), h = s === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? On(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function Zf(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, r) => ({ key: `callout:${String(t.index)}:${String(r)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Cf(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % pe.loop / pe.loop;
}
function Nf(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === Jn.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const Lf = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Df {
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
      if (a && !n.visible.has(i)) return `its ${a.type} ${Z(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (r.ends) {
      const i = r.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${Z(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${ff(n)}.`;
    const r = this.states.every((o) => o.objects.get(e)?.hidden !== !1), s = this.hooks.gateHint?.(e);
    return r ? `It is not visible at any step. Reveal it with "show"${s ? ` and ${s}` : ""} first.` : s ? `It is not visible at any step. ${Ln(s)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = Lf.exec(e);
    if (!n) return;
    const [, r, s] = n;
    if (!this.index.get(r) || !this.index.get(s)) return;
    const o = this.index.linesAt(r).filter((u) => {
      const h = this.index.ends(u);
      return h !== void 0 && (h[0] === r && h[1] === s || h[0] === s && h[1] === r);
    }), i = [...this.index.types.values()].filter((u) => u.line), a = (u) => (u === void 0 ? i[0]?.noun : this.index.typeOf(u)?.noun) ?? "line";
    if (o.length === 0) return `No ${a(void 0)} joins ${Z(r)} and ${Z(s)}.`;
    const c = o.map((u) => {
      const h = this.index.ends(u);
      return `${Z(u)} (from ${Z(h?.[0] ?? "")} to ${Z(h?.[1] ?? "")})`;
    }), l = a(o[0]);
    return `${o.length === 1 ? `The ${l}` : `The ${l}s`} between ${Z(r)} and ${Z(s)}: ${c.join(", ")}. Use ${o.length === 1 ? "its" : "one of their"} id${o.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, r, s) {
    const o = this.index.get(n);
    if (!o) {
      this.sink.error(e, `No object with id ${Z(n)}.`, this.lineHint(n) ?? vt(n, s ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, r);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${Z(n)} from ${Z(r)}.`);
      return;
    }
    return o;
  }
  visible(e, n, r, s) {
    const o = this.exists(e, n, s);
    if (o) {
      if (!r.drawn.has(n)) {
        this.sink.error(e, `${Z(n)} is not visible at this step, so ${s === "callout" ? "a callout" : Z(s)} cannot name it: ${this.reason(n, r)}.`, this.visibilityHint(n));
        return;
      }
      return o;
    }
  }
  blockedBy(e, n) {
    for (const r of n.graph.containers(e.id)) {
      const s = this.index.get(r);
      if (s && !n.placed.has(r)) return `its ${s.type} ${Z(r)} is hidden`;
    }
    for (const r of e.ends ?? [])
      if (this.index.get(r) && !n.placed.has(r)) return `its end ${Z(r)} is hidden`;
  }
  checkCommon(e, n) {
    const r = this.states[e], s = this.states[e + 1];
    if (!r || !s) return;
    const o = ["steps", e];
    hf(this.sink, o, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...o, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const p = this.index.types.get(d.type);
        if (p && !p.hideable) {
          this.sink.error(h, `${Z(l)} is ${Nn(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          r.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${Z(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const m = this.blockedBy(d, s);
          m && this.sink.error(h, `${Z(l)} cannot be shown here: ${m} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${Z(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...o, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const p = Ln(Nn(h.type));
      for (const v of ["status", "badge", "label", "sublabel"]) {
        if (l[v] === void 0) continue;
        (v === "status" ? d.patch.status !== null : d.patch[v]) || this.sink.error([...u, v], `${p} has no ${Z(v)} to set.`, `${p} accepts: ${Nf(d)}.`);
      }
      const m = l.status;
      typeof m == "string" && d.patch.status && !d.patch.status.includes(m) && this.sink.error([...u, "status"], `${p} cannot have the status ${Z(m)}.`, `${p} accepts the statuses ${Ue(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...o, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...o, "camera", l], c, s, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...o, "focus", l], c, s, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...o, "pulse", l], c, s, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...o, "callout", l, "at"], c.at, s, "callout"));
  }
}
class Ei {
  constructor(e, n, r) {
    this.index = e, this.steps = n, this.hooks = r, this.states = Sf(e, n, r), this.kinds = Zr(r.kinds ?? []);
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
    return [...Tf(r, n), ...this.hooks.seeds?.(r, n) ?? []];
  }
  objectFrames(e, n, r, s, o) {
    const i = this.context(e), a = this.hooks.carries;
    return Af({ ...i, timeline: r, t: n, motion: s, carried: o, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, r, s) {
    return jf(this.state(e - 1), this.state(e), r, n, s);
  }
  settled(e, n, r, s = !0) {
    const o = s ? tn(n, r) : 0, i = this.state(e);
    return { objects: Rf({ index: this.index }, i, o), common: Zf(i, o) };
  }
  refs(e) {
    return new Df(this.index, this.states, e, this.hooks);
  }
}
class Ff {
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
const Uf = [
  { name: "node", line: !1, hideable: !0, patch: { status: Jn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: $i, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Gf = "";
function xt(t) {
  return t ?? Gf;
}
class Qr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const r = cr(n.ends[0], n.ends[1]);
      this.edgesByPair.set(r, [...this.edgesByPair.get(r) ?? [], n.id]);
    }
  }
  scene;
  index = new Ff(Uf);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, r, s) {
    const o = { owner: n, direction: e.direction, depth: r, path: s, nodes: [], edges: [], groups: [] };
    this.levels.set(xt(n), o);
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
    return this.levels.get(xt(e));
  }
  ancestors(e) {
    const n = [];
    let r = this.index.get(e)?.level ?? null, s = 0;
    for (; r !== null && s++ < 16; )
      n.unshift(r), r = this.index.get(r)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(cr(e, n)) ?? [], ...this.edgesByPair.get(cr(n, e)) ?? []].sort((r, s) => this.index.order(r) - this.index.order(s));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function cr(t, e) {
  return `${t}\0${e}`;
}
function nt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function Yt(t, e, n) {
  const r = nt(n);
  if (r === null) return !1;
  const s = t.get(e);
  return s?.type === "edge" && s.level === (t.get(r)?.level ?? null) && s.ends !== null && (s.ends[0] === r || s.ends[1] === r);
}
function Wf(t, e, n) {
  const r = nt(n);
  return r === null || e === r || t.get(e)?.level === r ? !0 : Yt(t, e, n);
}
function Hf(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function Bf(t, e, n) {
  const r = [];
  for (let s = 0; s + 1 < e.length; s++) {
    const o = e[s] ?? "", i = e[s + 1] ?? "", a = t.edgesJoining(o, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === o) ?? a[0] ?? null;
    r.push({ from: o, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === o });
  }
  return r;
}
function qs(t, e) {
  const n = Hf(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function Pi(t) {
  return {
    initial: () => qs(t, null),
    lasting: (e, n) => n.open === void 0 ? e : qs(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((r, s) => ({
        index: s,
        path: [...r.path],
        hops: Bf(t, r.path, n.drawn),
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
      if (r !== null && n.visible.has(r) && !n.lasting.openNodes.has(r)) return `it is inside ${Z(r)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), r = n[n.length - 1];
      return r === void 0 ? void 0 : `open ${Z(r)} with "open"`;
    },
    drawn: (e, n) => Wf(t, e, n),
    drawnReason: (e, n) => {
      const r = n.lasting.openPath[n.lasting.openPath.length - 1];
      return r === void 0 ? void 0 : `while ${Z(r)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: pe.packetPerEdge * Math.max(1, o.path.length - 1), withPrevious: o.withPrevious, arrives: o.path[o.path.length - 1] ?? null }
        });
      return s;
    }
  };
}
function et(t) {
  return t === null ? "at the top level" : `inside ${Z(t)}`;
}
function Vf(t) {
  const e = [], n = (r, s, o, i) => {
    e.push({ level: r, owner: s, depth: o, path: i }), r.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, o + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Ti(t, e, n) {
  mf(n, e, t.edges ?? []), t.nodes.forEach((r, s) => {
    r.inside && Ti(r.inside, [...e, "nodes", s, "inside"], n);
  });
}
function Jf(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The id ${Z(s.id)} is already used at ${Rr(s.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const s of Vf(e)) {
    const o = s.level.nodes.map((a) => a.id), i = s.level.groups.map((a) => a.id);
    s.depth > L.insideDepth.hard ? n.error(s.path, `Inner flows nest at most ${String(L.insideDepth.hard)} levels deep; this one is at level ${String(s.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : s.depth > L.insideDepth.recommended && n.warn(s.path, `This inner flow is at level ${String(s.depth)}; one level of "inside" reads best.`), gn(n, [...s.path, "nodes"], s.level.nodes.length, L.nodesPerLevel, "nodes on one level"), gn(n, [...s.path, "edges"], s.level.edges.length, L.edgesPerLevel, "edges on one level"), gn(n, [...s.path, "groups"], s.level.groups.length, L.groupsPerLevel, "groups on one level"), s.level.nodes.forEach((a, c) => {
      const l = [...s.path, "nodes", c];
      if (ir(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${Z(a.group)} ${et(s.owner)}.`, vt(a.group, i) ?? (i.length > 0 ? `Groups here: ${Ue(i)}.` : `Add the group to "groups" ${et(s.owner)}.`)) : u.level !== s.owner && n.error([...l, "group"], `The group ${Z(a.group)} is ${et(u.level)}, but this node is ${et(s.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), s.level.edges.forEach((a, c) => {
      const l = [...s.path, "edges", c];
      ir(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${Z(h)} is ${Nn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== s.owner && n.error([...l, u], `The node ${Z(h)} is ${et(d.level)}, but this edge is ${et(s.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${Z(h)}.`, vt(h, o) ?? `Nodes ${et(s.owner)}: ${Ue(o)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), s.level.groups.forEach((a, c) => ir(n, [...s.path, "groups", c], a));
  }
  const r = t.nodeCount();
  gn(n, ["nodes"], r, L.nodesPerScene, "nodes in the scene, all levels together");
}
class Kf {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...s, "open"], `${Z(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${Ue(i)}.` : 'Give the node an "inside" flow first.') : a && !r.visible.has(n.open) && this.refs.sink.error([...s, "open"], `${Z(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, r)}.`, this.refs.visibilityHint(n.open));
    }
    const o = n.send ?? [];
    o.length > L.packetsPerStep.recommended && this.refs.sink.warn([...s, "send"], `${String(o.length)} packets in one step; up to ${String(L.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), o.forEach((i, a) => this.checkPacket([...s, "send", a], i, a, r));
  }
  checkPacket(e, n, r, s) {
    const o = this.refs.sink;
    Ne(o, [...e, "label"], n.label, L.packetLabel, "The packet label"), r === 0 && n.with !== void 0 && o.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], p = this.model.get(u);
      if (!p) {
        o.error(d, `No node with id ${Z(u)}.`, vt(u, c)), l = !1;
        return;
      }
      if (p.type !== "node") {
        o.error(d, `${Z(u)} is ${Nn(p.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && p.level !== a) {
        o.error(d, `${Z(u)} is ${et(p.level)}, but the packet starts ${et(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        o.error(d, `The path visits ${Z(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      s.drawn.has(u) || (o.error(d, `${Z(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, s)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", p = this.model.edgesJoining(h, d);
        p.some((m) => s.drawn.has(m)) || (p.length > 0 ? o.error([...e, "path", u + 1], `The edge between ${Z(h)} and ${Z(d)} is not visible at this step.`, `Show ${Z(p[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(p[0] ?? "")}`) : o.error([...e, "path", u + 1], `No edge joins ${Z(h)} and ${Z(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function qf(t, e, n) {
  const r = n.sink;
  Ti(t, [], r);
  const s = new Qr(e);
  Jf(s, e, r), Ne(r, ["title"], e.title, L.sceneTitle, "The title"), Ne(r, ["summary"], e.summary, L.summary, "The summary"), df(r, e.steps.length, n.inDeck);
  const o = new Ei(s.index, e.steps, Pi(s)), i = new Kf(s, o.refs(r));
  return e.steps.forEach((a, c) => i.check(c)), { model: s, states: o.states };
}
function Ys(t, e, n) {
  return Yt(t, e, n) ? nt(n) : null;
}
function Ii(t, e, n, r, s) {
  const o = /* @__PURE__ */ new Map();
  if (nt(e) === null && nt(n) === null) return o;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = Ys(t, i.id, e), c = Ys(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, r), u(c, s)), o.set(i.id, l);
  }
  return o;
}
function Yf(t, e, n, r, s, o) {
  const i = Math.max(0, r), a = e.state(n - 1), c = e.state(n), l = s.byId.get("open"), u = l ? st(l, i) : 1, h = e.objectFrames(n, i, s, o, (k, g) => o === "reduced" ? u : Ie(g ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const k of t.objects.values()) {
    if (!k.hasInside) continue;
    const g = a.lasting.openNodes.has(k.id), y = c.lasting.openNodes.has(k.id);
    let $ = y ? 1 : 0;
    l && g !== y && (o === "reduced" ? $ = y ? u : 1 - u : $ = y ? On(Ie(2 * u)) : 1 - On(Ie(2 * u - 1))), d.set(k.id, $);
  }
  const p = l ? o === "reduced" ? 1 - u : 1 - Ie(2 * u) : 0, m = l ? o === "reduced" ? u : Ie(2 * u - 1) : 1, v = Ii(t, a.lasting, c.lasting, p, m), x = /* @__PURE__ */ new Map(), b = [];
  for (const k of c.moment.packets) {
    const g = s.byId.get(`packet:${String(k.index)}`);
    if (!g) continue;
    const y = t.get(k.path[0] ?? "")?.level ?? null, $ = { key: `packet:${String(k.index)}`, level: y, hops: k.hops, label: k.label, tone: k.tone };
    if (o === "reduced") {
      if (i < g.start) continue;
      const j = Ie((i - g.start) / pe.reduced);
      b.push({ ...$, fraction: 1, opacity: j, still: !0 });
      for (const W of k.hops) W.edge !== null && x.set(W.edge, Math.max(x.get(W.edge) ?? 0, j));
      continue;
    }
    const P = ba(s, g, i);
    P !== null && b.push({ ...$, fraction: On(P), opacity: 1, still: !1 });
  }
  let w = o === "full" && (b.length > 0 || s.packetSpan !== null || c.pulse.length > 0);
  if (o === "full" && !w) {
    for (const [k, g] of c.objects)
      if (g.status === "busy" && c.drawn.has(k)) {
        w = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, s, o),
    loops: w,
    step: n,
    t: i,
    motion: o,
    objects: h,
    open: d,
    forms: v,
    highlight: x,
    packets: b,
    busyPhase: Cf(i, o)
  };
}
function Xs(t, e, n, r, s, o) {
  const i = e.state(n), a = e.settled(n, r, s, o), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: s, objects: a.objects, open: c, forms: Ii(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function Xf(t, e) {
  const n = 1 - e, r = n * n * n, s = 3 * n * n * e, o = 3 * n * e * e, i = e * e * e;
  return { x: r * t[0].x + s * t[1].x + o * t[2].x + i * t[3].x, y: r * t[0].y + s * t[1].y + o * t[2].y + i * t[3].y };
}
class Ai {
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
function Qf(t, e = 16) {
  const n = [];
  return t.forEach((r, s) => {
    for (let o = s === 0 ? 0 : 1; o <= e; o++) n.push(Xf(r, o / e));
  }), n;
}
function Xt(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, r = -1 / 0, s = -1 / 0;
  for (const o of t)
    e = Math.min(e, o.x), n = Math.min(n, o.y), r = Math.max(r, o.x + o.width), s = Math.max(s, o.y + o.height);
  return { x: e, y: n, width: r - e, height: s - n };
}
function kt(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function bn(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), r = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && r > 0 ? n * r : 0;
}
function yn(t, e, n) {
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
const ct = [0, 1];
function wn(t, e, n, r, s) {
  const o = s.x + s.width, i = s.y + s.height;
  if (t < s.x && n < s.x || t > o && n > o || e < s.y && r < s.y || e > i && r > i) return !1;
  const a = n - t, c = r - e;
  return ct[0] = 0, ct[1] = 1, !yn(-a, t - s.x, ct) || !yn(a, o - t, ct) || !yn(-c, e - s.y, ct) || !yn(c, i - e, ct) ? !1 : ct[1] - ct[0] > 0.02;
}
const zr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Ri = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', N = {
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
function ep(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Ri : zr}`;
}
function tp(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const ji = "http://www.w3.org/2000/svg", Qs = /* @__PURE__ */ new WeakMap();
function E(t) {
  return (Math.round(t * 100) / 100).toString();
}
function U(t, e, n) {
  let r = Qs.get(t);
  r || (r = /* @__PURE__ */ new Map(), Qs.set(t, r));
  const s = n === null ? null : typeof n == "number" ? E(n) : n, o = r.get(e);
  if (s === null) {
    if (o === void 0) return;
    r.delete(e), t.removeAttribute(e);
    return;
  }
  o !== s && (r.set(e, s), t.setAttribute(e, s));
}
function K(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  U(t, "opacity", n === 1 ? null : n), U(t, "visibility", n === 0 ? "hidden" : null);
}
function np(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function I(t, e, n = {}, r) {
  const s = t.createElementNS(ji, e);
  for (const [o, i] of Object.entries(n)) U(s, o, i);
  return r && r.appendChild(s), s;
}
function rt(t, e, n = 1) {
  const r = `translate(${E(t)} ${E(e)})`;
  return Math.abs(n - 1) < 1e-6 ? r : `${r} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const rp = 0.35, Qt = { height: 19, pad: 16, overhang: 8 };
function Yn(t, e) {
  return Math.ceil(e.width(t, N.badge)) + Qt.pad;
}
function St(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function es(t) {
  return 1 - (1 - rp) * t.dim;
}
function on(t, e, n, r, s) {
  const o = Math.min(s, n / 2, r / 2);
  return `M${E(t + o)} ${E(e)}H${E(t + n - o)}A${E(o)} ${E(o)} 0 0 1 ${E(t + n)} ${E(e + o)}V${E(e + r - o)}A${E(o)} ${E(o)} 0 0 1 ${E(t + n - o)} ${E(e + r)}H${E(t + o)}A${E(o)} ${E(o)} 0 0 1 ${E(t)} ${E(e + r - o)}V${E(e + o)}A${E(o)} ${E(o)} 0 0 1 ${E(t + o)} ${E(e)}Z`;
}
function Mt(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const Wt = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Zi {
  constructor(e, n, r = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = r;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(I(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((r, s) => {
      const o = e[s];
      if (!o) {
        K(r, 0);
        return;
      }
      const i = o.still ? Wt.still : Wt.start + Wt.grow * o.phase, a = n(i);
      U(r, "d", a.d), U(r, "transform", a.transform ?? null), K(r, (o.still ? Wt.alphaStill : Wt.alpha * (1 - o.phase)) * o.opacity);
    });
  }
}
class Rt {
  constructor(e, n, r, s) {
    this.doc = e, this.order = r, this.build = s, this.group = I(e, "g", {}, n);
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
    U(this.group, "transform", `${rt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${E(n.rotate)})` : ""}`);
    const s = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && s.set(e.from, (s.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && s.set(e.to, (s.get(e.to) ?? 0) + e.p);
    for (const [o, i] of this.cache) s.has(o) || K(i.element, 0);
    for (const [o, i] of s) {
      const a = this.get(o);
      a && (K(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (r - l * 0.16));
        U(c, "cy", r === 0 ? 0 : -1.6 * Math.max(0, u)), K(c, r === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class Ci {
  constructor(e, n, r) {
    this.env = r, this.group = I(e, "g", {}, n);
    for (let s = 0; s < 2; s++) {
      const o = I(e, "g", {}, this.group), i = I(e, "rect", { class: "rv-badge-box", height: Qt.height, y: -19 / 2, rx: Qt.height / 2 }, o), a = I(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, o);
      this.pills.push({ root: o, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    U(this.group, "transform", rt(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([s, o], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (s === null || o <= 0) {
        K(a.root, 0);
        return;
      }
      a.value !== s && (a.value = s, a.text.textContent = s, a.width = Yn(s, this.env.measure));
      const c = n.align === "end" ? Qt.overhang - a.width : -8;
      U(a.box, "x", c), U(a.box, "width", a.width), U(a.text, "x", c + a.width / 2), K(a.root, o);
    });
  }
}
function ve(t, e, n, r) {
  const s = { d: n };
  return r && (s.class = r), I(t, "path", s, e);
}
function sp(t, e) {
  const n = I(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      ve(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), I(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      ve(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), ve(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      ve(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), ve(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      ve(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      I(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), ve(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      ve(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), ve(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      ve(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      I(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), ve(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      I(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), I(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), I(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      ve(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      I(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), ve(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      I(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Ni(t, e) {
  const n = I(t, "g", { class: `rv-status rv-status-${e}` }), r = [];
  switch (e) {
    case "active":
      I(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      I(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let s = 0; s < 3; s++) r.push(I(t, "circle", { cx: -6 + s * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      I(t, "circle", { r: 8, class: "rv-chip" }, n), ve(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      I(t, "circle", { r: 8, class: "rv-chip-strong" }, n), ve(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      I(t, "circle", { r: 8, class: "rv-chip" }, n), ve(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: r };
}
function Dn(t, e) {
  const n = I(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      I(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), ve(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      I(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), ve(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      I(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), ve(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function op(t) {
  const e = I(t, "g", { class: "rv-open-sign" });
  I(t, "circle", { r: 8, class: "rv-chip" }, e);
  for (const [n, r] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    I(t, "rect", { x: n, y: r, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, e);
  return e;
}
function ip(t) {
  const e = I(t, "g", { class: "rv-chevron" });
  return I(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), ve(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const ap = new Set("iljtf.,;:'|!()[]{} "), cp = new Set("mwMW@%");
function lp(t) {
  return t === " " || ap.has(t) ? 0.3 : cp.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const Or = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const r of t) n += lp(r);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function up(t) {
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
  if (!e) return Or;
  const n = e, r = /* @__PURE__ */ new Map();
  return {
    width(s, o) {
      const i = ep(o), a = `${i}\0${s}`, c = r.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(s).width;
      return r.set(a, l), l;
    }
  };
}
function bt(t, e, n, r) {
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
function Er(t, e, n) {
  let r = 0;
  for (const s of t) r = Math.max(r, n.width(s, e));
  return r;
}
class ft {
  constructor(e, n, r, s, o) {
    this.doc = e, this.font = s, this.measure = o, this.group = I(e, "g", {}, n), this.text = I(e, "text", { class: r, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : bt(e, this.font, n.width, this.measure), this.widths = this.lines.map((r) => this.measure.width(r, this.font)); this.spans.length < this.lines.length; ) this.spans.push(I(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((r, s) => np(r, this.lines[s] ?? ""));
    }
    U(this.text, "text-anchor", n.anchor), this.spans.forEach((r, s) => {
      U(r, "x", n.x), U(r, "y", n.y + s * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const r = this.layout;
    if (r) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(I(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((s, o) => {
        const i = this.widths[o] ?? 0;
        if (o >= this.lines.length || e <= 0) {
          K(s, 0);
          return;
        }
        const a = r.anchor === "start" ? r.x : r.anchor === "middle" ? r.x - i / 2 : r.x - i, c = r.y + o * r.line + r.line / 2 + 0.5;
        U(s, "x1", a - 1), U(s, "x2", a + i + 1), U(s, "y1", c), U(s, "y2", c), K(s, e);
      });
    }
  }
  opacity(e) {
    K(this.group, e);
  }
  fill(e) {
    U(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const Fe = { length: 8, half: 4.6, back: 1 }, ut = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function hp(t, e, n) {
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
function dp(t) {
  const e = t.segments.map((v) => [...v]), n = e[e.length - 1], r = t.endDirection;
  n && (n[3] = { x: n[3].x - r.x * Fe.length, y: n[3].y - r.y * Fe.length }, n[2] = { x: n[2].x - r.x * Fe.length * 0.5, y: n[2].y - r.y * Fe.length * 0.5 });
  let s = "";
  e.forEach((v, x) => {
    x === 0 && (s += `M${E(v[0].x)} ${E(v[0].y)}`), s += `C${E(v[1].x)} ${E(v[1].y)} ${E(v[2].x)} ${E(v[2].y)} ${E(v[3].x)} ${E(v[3].y)}`;
  });
  const o = t.end, i = { x: o.x - r.x * (Fe.length + Fe.back), y: o.y - r.y * (Fe.length + Fe.back) }, a = { x: -r.y, y: r.x }, c = `M${E(o.x)} ${E(o.y)}L${E(i.x + a.x * Fe.half)} ${E(i.y + a.y * Fe.half)}L${E(i.x - a.x * Fe.half)} ${E(i.y - a.y * Fe.half)}Z`, l = Qf(t.segments, ut.samples);
  let u = 0, h = 1 / 0;
  l.forEach((v, x) => {
    const b = Math.hypot(v.x - t.mid.x, v.y - t.mid.y);
    b < h && (h = b, u = x);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, p = l[Math.min(l.length - 1, u + 1)] ?? t.mid, m = new Ai(l);
  return { samples: l, line: s, arrow: c, mid: t.mid, angle: Math.atan2(p.y - d.y, p.x - d.x) * 180 / Math.PI, quarter: m.at(0.25).point };
}
class Li {
  constructor(e, n, r, s, o, i, a, c = "rv-edge") {
    this.doc = e, this.id = r, this.route = s, this.style = o, this.labelBox = i, this.geometry = dp(s), this.root = I(e, "g", { class: c, "data-id": r }, n), this.highlight = I(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = I(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: I(e, "path", { class: `rv-edge-line rv-s-${o}`, d: this.geometry.line }, this.root),
        arrow: I(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new ft(e, this.root, "rv-edge-label", N.edgeLabel, a.measure)), this.extra = I(e, "g", {}, this.root), this.mark = new Rt(e, this.root, rn, (l, u) => ({ element: Dn(l, u), dots: [] })), this.status = new Rt(e, this.root, $i, (l, u) => u === "active" ? { element: ip(l), dots: [] } : u === "error" || u === "off" ? Ni(l, u) : null);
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
      x: Te(n.label.x, n.labelAside.x, r),
      y: Te(n.label.y, n.labelAside.y, r),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, r = 1) {
    const s = e.visible * es(e) * r;
    if (K(this.root, s), s <= 0) return;
    K(this.highlight, n);
    const o = St(e.status, "active");
    Mt(e.mark).forEach(([d, p], m) => {
      const v = this.lines[m];
      v && (v.mark !== d && (v.mark = d, U(v.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), U(v.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), U(v.line, "style", o > 0 ? `stroke-width: ${E((this.style === "data" ? ut.dataWidth : ut.width) + ut.activeExtra * o)}px` : null), K(v.line, p), K(v.arrow, p));
    });
    const i = St(e.mark, "removed"), a = this.labelRect(1 - St(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Mt(e.label).forEach(([d, p], m) => {
      const v = this.labels[m];
      if (!v) return;
      if (!a) {
        v.opacity(0);
        return;
      }
      const x = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, w = x ? a.x + c + (a.width - c - b) / 2 : a.x + c;
      v.set(d, { x: w, y: a.y, anchor: "start", width: b + 1, line: N.edgeLabel.line }), v.opacity(p), v.strike(i);
    });
    const l = a ? { x: a.x + ut.markInset, y: a.y + N.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? ut.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: ut.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(I(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = ut.halo;
    this.rings.forEach((d, p) => {
      const m = e.pulses[p];
      if (!m) {
        K(d, 0);
        return;
      }
      U(d, "style", `stroke-width: ${E(m.still ? h.still : h.start + h.grow * m.phase)}px`), K(d, (m.still ? h.alphaStill : h.alpha * (1 - m.phase)) * m.opacity);
    });
  }
}
const Ae = {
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
  gutterLabelClear: 4,
  corridorShare: 1.2,
  lanePad: 20,
  gutterPad: 18,
  bendClear: 6,
  startClear: 6,
  endClear: 12,
  corner: 8,
  snap: 6,
  straightReach: 90,
  foldGain: 1.08,
  foldMax: 6,
  foldTie: 1.02,
  foldUnitShare: 0.6,
  bandSlack: 0.5,
  foldTry: 3,
  foldTryNodes: 20,
  foldEstimateSlack: 0.85,
  readableDefault: 0.85
};
function eo(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const p of t) n.set(p, []);
  for (const p of e) n.get(p.from)?.push(p);
  const r = /* @__PURE__ */ new Set(), s = /* @__PURE__ */ new Map();
  for (const p of t) {
    if (s.get(p)) continue;
    const m = [{ id: p, next: 0 }];
    for (s.set(p, 1); m.length > 0; ) {
      const v = m[m.length - 1], x = n.get(v.id) ?? [];
      if (v.next >= x.length) {
        s.set(v.id, 2), m.pop();
        continue;
      }
      const b = x[v.next++], w = s.get(b.to) ?? 0;
      w === 1 ? r.add(b.id) : w === 0 && (s.set(b.to, 1), m.push({ id: b.to, next: 0 }));
    }
  }
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const p of t)
    o.set(p, []), i.set(p, []);
  for (const p of e) {
    const [m, v] = r.has(p.id) ? [p.to, p.from] : [p.from, p.to];
    o.get(m)?.push(v), i.get(v)?.push(m);
  }
  const a = new Map(t.map((p) => [p, i.get(p)?.length ?? 0])), c = t.filter((p) => a.get(p) === 0), l = [];
  for (; c.length > 0; ) {
    const p = c.shift();
    l.push(p);
    for (const m of o.get(p) ?? []) {
      const v = (a.get(m) ?? 0) - 1;
      a.set(m, v), v === 0 && c.push(m);
    }
  }
  const u = new Set(l);
  for (const p of t) u.has(p) || l.push(p);
  const h = /* @__PURE__ */ new Map();
  for (const p of l) {
    let m = 0;
    for (const v of i.get(p) ?? []) m = Math.max(m, (h.get(v) ?? 0) + 1);
    h.set(p, m);
  }
  for (let p = 0; p < 4; p++)
    for (let m = l.length - 1; m >= 0; m--) {
      const v = l[m], x = i.get(v) ?? [], b = o.get(v) ?? [];
      x.length === 0 && b.length > 0 && h.set(v, Math.min(...b.map((w) => h.get(w) ?? 0)) - 1);
    }
  const d = Math.min(0, ...h.values());
  for (const [p, m] of h) h.set(p, m - d);
  return { rank: h, reversed: r };
}
function fp(t) {
  const e = t.nodes.map((g) => g.id), n = new Set(e), r = new Set(t.groups.map((g) => g.id)), s = /* @__PURE__ */ new Map();
  for (const g of t.nodes) s.set(g.id, g.group !== null && r.has(g.group) ? `g:${g.group}` : `n:${g.id}`);
  const o = t.edges.filter((g) => n.has(g.from) && n.has(g.to) && g.from !== g.to), i = [], a = /* @__PURE__ */ new Set();
  for (const g of t.nodes) {
    const y = s.get(g.id);
    a.has(y) || (a.add(y), i.push(y));
  }
  const c = [];
  for (const g of o) {
    const y = s.get(g.from), $ = s.get(g.to);
    y !== $ && c.push({ id: g.id, from: y, to: $ });
  }
  const l = eo(i, c), u = /* @__PURE__ */ new Set();
  for (const g of c)
    u.add(g.from), u.add(g.to);
  const h = i.filter((g) => !u.has(g));
  if (h.length > 1) {
    const g = Math.max(0, ...[...l.rank].filter(([$]) => u.has($)).map(([, $]) => $)) + 1, y = u.size > 0 ? g : Math.ceil(Math.sqrt(h.length * 1.6));
    h.forEach(($, P) => l.rank.set($, P % Math.max(1, y)));
  }
  const d = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const g of i) {
    const y = t.nodes.filter((C) => s.get(C.id) === g).map((C) => C.id), $ = new Set(y), P = o.filter((C) => $.has(C.from) && $.has(C.to)).map((C) => ({ id: C.id, from: C.from, to: C.to })), j = eo(y, P);
    let W = 0;
    for (const C of y) {
      const D = j.rank.get(C) ?? 0;
      p.set(C, D), W = Math.max(W, D);
    }
    d.set(g, W + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const g of i) {
    const y = l.rank.get(g) ?? 0;
    m.set(y, Math.max(m.get(y) ?? 1, d.get(g) ?? 1));
  }
  const v = /* @__PURE__ */ new Map(), x = [];
  let b = 0;
  for (const g of [...m.keys()].sort((y, $) => y - $))
    v.set(g, b), b > 0 && x.push(b), b += m.get(g) ?? 1;
  const w = /* @__PURE__ */ new Map();
  for (const g of e) {
    const y = s.get(g);
    w.set(g, (v.get(l.rank.get(y) ?? 0) ?? 0) + (p.get(g) ?? 0));
  }
  const k = /* @__PURE__ */ new Set();
  for (const g of o) (w.get(g.from) ?? 0) > (w.get(g.to) ?? 0) && k.add(g.id);
  return { rank: w, reversed: k, breaks: x, maxRank: Math.max(0, b - 1) };
}
function $t(t, e) {
  const n = (r) => r.kind === "node" || r.kind === "title";
  return n(t) && n(e) ? T.nodeGap : n(t) || n(e) ? (T.nodeGap + T.dummyGap) / 2 : T.dummyGap;
}
function pp(t) {
  const e = t.right, n = [], r = /* @__PURE__ */ new Map(), s = new Set(t.groups.map((f) => f.id));
  for (const { node: f, layer: _ } of t.nodes) {
    const M = e ? f.height : f.width, S = { key: `n:${f.id}`, kind: "node", layer: _, c: M, m: e ? f.width : f.height, anchor: M / 2, group: f.group !== null && s.has(f.group) ? f.group : null, node: f, pos: 0, offset: 0 };
    n.push(S), r.set(S.key, S);
  }
  for (const f of t.anchors) {
    const _ = Math.max(T.thin, T.corridorShare * f.corridor), M = { key: f.key, kind: "anchor", layer: f.layer, c: _, m: 0, anchor: _ / 2, group: null, pos: 0, offset: 0 };
    n.push(M), r.set(M.key, M);
  }
  const o = /* @__PURE__ */ new Map();
  for (const f of n) {
    if (f.group === null) continue;
    const _ = o.get(f.group);
    o.set(f.group, _ ? { first: Math.min(_.first, f.layer), last: Math.max(_.last, f.layer) } : { first: f.layer, last: f.layer });
  }
  const i = Math.min(0, ...n.map((f) => f.layer));
  for (const f of t.groups)
    o.has(f.id) || (n.push({ key: `h:${f.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: f.id, pos: 0, offset: 0 }), o.set(f.id, { first: i, last: i }));
  const a = [];
  for (const f of t.edges) {
    const _ = r.get(f.from), M = r.get(f.to);
    if (!_ || !M || _.layer >= M.layer) continue;
    const S = f.edge, z = _.group, A = M.group, R = _.layer, J = M.layer, F = (R + J) / 2;
    let se = R + 1;
    for (let X = R + 1; X < J; X += 2) Math.abs(X - F) < Math.abs(se - F) && (se = X);
    const ae = [_];
    let Me = null, ge = null;
    const ee = Math.max(T.lineHalf, T.corridorShare * 0.5 * S.corridor);
    for (let X = R + 1; X < J; X++) {
      let le = null;
      const ye = z !== null ? o.get(z) : void 0, at = A !== null ? o.get(A) : void 0;
      if (z !== null && z === A) le = z;
      else {
        const Ee = ye !== void 0 && X <= ye.last, cn = at !== void 0 && X >= at.first;
        Ee && cn ? le = X - R <= J - X ? z : A : Ee ? le = z : cn && (le = A);
      }
      let ze;
      if (X === se && f.labelled && S.label) {
        const Ee = S.labelGap + S.statusRoom;
        ze = e ? { key: `l:${S.id}`, kind: "label", layer: X, c: S.label.height + Ee + ee, m: S.label.width + 2 * T.labelPadMain, anchor: S.label.height + Ee, group: le, pos: 0, offset: 0 } : { key: `l:${S.id}`, kind: "label", layer: X, c: ee + Ee + S.label.width, m: S.label.height + 2 * T.labelPadMain, anchor: ee, group: le, pos: 0, offset: 0 }, Me = ze;
      } else {
        const Ee = Math.max(T.thin, T.corridorShare * S.corridor);
        ze = { key: `d:${S.id}:${String(X)}`, kind: "dummy", layer: X, c: Ee, m: 0, anchor: Ee / 2, group: le, pos: 0, offset: 0 };
      }
      X === se && (ge = ze), n.push(ze), ae.push(ze);
    }
    ae.push(M), a.push({ id: S.id, edge: S, elements: ae, labelEl: Me, midEl: ge ?? _ });
  }
  const c = new Map(t.groups.map((f) => [f.id, f.labelWidth]));
  if (!e)
    for (const [f, _] of o)
      a.some(
        (S) => S.elements.some((z, A) => A > 0 && z.layer === _.first && z.group === f && S.elements[A - 1].group !== f)
      ) && n.push({ key: `t:${f}`, kind: "title", layer: _.first, c: c.get(f) ?? 0, m: 0, anchor: 0, group: f, pos: 0, offset: 0 });
  const l = Math.min(...n.map((f) => f.layer)), u = Math.max(...n.map((f) => f.layer));
  for (const [f, _] of o)
    for (let M = _.first; M <= _.last; M++)
      n.some((S) => S.layer === M && S.group === f) || n.push({ key: `h:${f}:${String(M)}`, kind: "hold", layer: M, c: 0, m: 0, anchor: 0, group: f, pos: 0, offset: 0 });
  const h = Array.from({ length: u - l + 1 }, () => []);
  for (const f of n) h[f.layer - l]?.push(f);
  const d = (f) => f - l, p = /* @__PURE__ */ new Map(), m = /* @__PURE__ */ new Map(), v = /* @__PURE__ */ new Map(), x = (f, _, M) => {
    let S = v.get(f);
    S || (S = /* @__PURE__ */ new Map(), v.set(f, S)), S.set(_, M);
  };
  for (const f of a)
    for (let _ = 0; _ + 1 < f.elements.length; _++) {
      const M = f.elements[_], S = f.elements[_ + 1];
      m.set(M, [...m.get(M) ?? [], S]), p.set(S, [...p.get(S) ?? [], M]);
      const z = M.kind !== "node" && S.kind !== "node" ? 8 : M.kind !== "node" || S.kind !== "node" ? 2 : 1;
      x(M, S, z), x(S, M, z);
    }
  const b = t.nodes.map(({ node: f }) => r.get(`n:${f.id}`)).filter((f) => f !== void 0);
  bp(h, p, m, b, a);
  const w = /* @__PURE__ */ new Map();
  for (const [f, _] of o) w.set(f, { group: f, first: _.first, last: _.last, members: n.filter((M) => M.group === f), size: 0, top: 0 });
  wp(h, a, w, d), kp(a);
  for (const f of w.values()) xp(f, h, d, p, m, v, e, c.get(f.group) ?? 0);
  $p(h, w, p, m, v);
  const k = (f) => {
    if (f.group !== null) {
      const _ = w.get(f.group);
      if (_) return _.top + f.offset;
    }
    return f.pos;
  };
  _p(a, h, d, w, k);
  const g = Sp(a, k), y = /* @__PURE__ */ new Map();
  for (const f of a) {
    const _ = f.elements[0], M = f.elements[f.elements.length - 1], S = [{ layer: _.layer, m: 0, c: g.get(`out:${f.id}`) ?? k(_) + _.anchor, el: _, side: "start" }];
    for (let z = 1; z + 1 < f.elements.length; z++) {
      const A = f.elements[z], R = k(A) + A.anchor;
      A.kind === "label" ? S.push({ layer: A.layer, m: 0, c: R, el: A, side: "start" }, { layer: A.layer, m: 0, c: R, el: A, side: "end" }) : S.push({ layer: A.layer, m: 0, c: R, el: A, side: "through" });
    }
    S.push({ layer: M.layer, m: 0, c: g.get(`in:${f.id}`) ?? k(M) + M.anchor, el: M, side: "end" });
    for (let z = 1; z < S.length; z++) {
      const A = S[z], R = S[z - 1];
      (A.el.kind === "dummy" && Math.abs(A.c - R.c) < T.snap || Math.abs(A.c - R.c) < 0.5) && (A.c = R.c);
    }
    for (let z = S.length - 2; z > 0; z--) {
      const A = S[z], R = S[z + 1];
      A.el.kind === "dummy" && Math.abs(A.c - R.c) < T.snap && (A.c = R.c);
    }
    for (let z = 1; z < S.length; z++) {
      const A = S[z], R = S[z - 1];
      A.el.kind === "node" && Math.abs(A.c - R.c) < 2 && (A.c = R.c);
    }
    y.set(f.id, S);
  }
  const $ = [];
  for (const [f, _] of y)
    for (let M = 0; M + 1 < _.length; M++) {
      const S = _[M], z = _[M + 1];
      S.layer === z.layer || Math.abs(S.c - z.c) < 0.5 || $.push({ chain: f, index: M, layer: S.layer, a: S, b: z, lo: 0, hi: 0, lane: 0 });
    }
  const P = /* @__PURE__ */ new Map();
  for (const f of $) P.set(f.layer, [...P.get(f.layer) ?? [], f]);
  const j = /* @__PURE__ */ new Map(), W = (f, _) => f.el.kind === "node" ? _ === "start" ? T.startClear : T.endClear : f.el.kind === "label" ? T.corner : 0;
  for (const [f, _] of P) {
    const M = mp(_.map((z) => [Math.min(z.a.c, z.b.c) - T.laneGap / 2, Math.max(z.a.c, z.b.c) + T.laneGap / 2]));
    let S = Math.max(..._.map((z) => W(z.a, "start") + W(z.b, "end"))) + 2 * T.corner + (M - 1) * T.laneGap;
    for (const z of w.values())
      z.last === f && (S += T.groupPad + T.bendClear), z.first === f + 1 && (S += T.groupPad + T.bendClear + (e ? 0 : T.groupHeader));
    j.set(d(f + 1), S);
  }
  const C = h.map((f) => Math.max(0, ...f.map((_) => _.m))), D = /* @__PURE__ */ new Map(), B = /* @__PURE__ */ new Map();
  for (const f of w.values())
    D.set(f.group, T.groupPad + (e ? 0 : T.groupHeader)), B.set(f.group, T.groupPad);
  const H = [...w.values()].map((f) => ({ ...f, first: d(f.first), last: d(f.last) }));
  let Y = ro(h, C, H, D, B, e, j);
  if (e) {
    let f = !1;
    for (const _ of H) {
      const M = no(_, Y, C, B) - to(_, Y, C, D), S = (c.get(_.group) ?? 0) + 2 * T.groupPad;
      if (M < S) {
        const z = (S - M) / 2;
        D.set(_.group, (D.get(_.group) ?? 0) + z), B.set(_.group, (B.get(_.group) ?? 0) + z), f = !0;
      }
    }
    f && (Y = ro(h, C, H, D, B, e, j));
  }
  const ne = (f) => Y[d(f.layer)] ?? 0, me = /* @__PURE__ */ new Map();
  for (const f of b) me.set(f.node?.id ?? f.key, { m: ne(f) - f.m / 2, c: k(f), mw: f.m, cw: f.c });
  const $e = /* @__PURE__ */ new Map();
  for (const f of H) {
    const _ = to(f, Y, C, D), M = no(f, Y, C, B);
    let S = 1 / 0, z = -1 / 0;
    for (const F of f.members) {
      if (F.kind === "hold" || F.kind === "title") continue;
      const se = Y[d(F.layer)] ?? 0;
      S = Math.min(S, se - F.m / 2), z = Math.max(z, se + F.m / 2);
    }
    let A = S === 1 / 0 ? _ : S - T.groupPad - (e ? 0 : T.groupHeader), R = z === -1 / 0 ? M : z + T.groupPad;
    const J = e ? (c.get(f.group) ?? 0) + 2 * T.groupPad : 0;
    if (R - A < J) {
      const F = (J - (R - A)) / 2;
      A = Math.max(_, A - F), R = Math.min(M, Math.max(R + F, A + J));
    }
    $e.set(f.group, { m: A, c: f.top, mw: R - A, cw: f.size });
  }
  for (const f of y.values())
    for (const _ of f) {
      const M = _.el, S = ne(M), z = M.node?.attach, A = _.c - k(M);
      M.kind === "node" ? _.m = _.side === "start" ? S + M.m / 2 - (z?.far(A, M.c) ?? 0) : S - M.m / 2 + (z?.near(A, M.c) ?? 0) : M.kind === "label" ? _.m = _.side === "start" ? S - M.m / 2 : S + M.m / 2 : _.m = S;
    }
  const _e = /* @__PURE__ */ new Map();
  for (const f of a) for (const _ of f.elements) _.kind !== "node" && _e.set(_, f.id);
  const q = [...$e.values()];
  for (const f of $) {
    const _ = Math.min(f.a.c, f.b.c) - T.bendClear, M = Math.max(f.a.c, f.b.c) + T.bendClear, S = (R, J) => J > _ && R < M;
    let z = f.a.m, A = f.b.m;
    f.a.el.kind === "node" ? z = ne(f.a.el) + f.a.el.m / 2 + T.startClear : f.a.el.kind === "label" && (z = f.a.m + T.corner), f.b.el.kind === "node" ? A = ne(f.b.el) - f.b.el.m / 2 - T.endClear : f.b.el.kind === "label" && (A = f.b.m - T.corner);
    for (const R of h[d(f.a.layer)] ?? [])
      R === f.a.el || R.kind !== "node" && R.kind !== "label" || _e.get(R) === f.chain || S(k(R), k(R) + R.c) && (z = Math.max(z, ne(R) + R.m / 2 + T.bendClear));
    for (const R of h[d(f.b.layer)] ?? [])
      R === f.b.el || R.kind !== "node" && R.kind !== "label" || _e.get(R) === f.chain || S(k(R), k(R) + R.c) && (A = Math.min(A, ne(R) - R.m / 2 - T.bendClear));
    for (const R of q) {
      if (!S(R.c, R.c + R.cw)) continue;
      const J = R.m, F = R.m + R.mw;
      J > f.a.m && J < f.b.m && (A = Math.min(A, J - T.bendClear)), F > f.a.m && F < f.b.m && (z = Math.max(z, F + T.bendClear));
    }
    if (A - z < 2) {
      const R = (Y[d(f.a.layer)] ?? 0) + (C[d(f.a.layer)] ?? 0) / 2, J = (Y[d(f.b.layer)] ?? 0) - (C[d(f.b.layer)] ?? 0) / 2, F = Math.min(f.b.m - 1, Math.max(f.a.m + 1, (R + J) / 2));
      z = F - 1, A = F + 1;
    }
    f.lo = z, f.hi = A;
  }
  for (const f of P.values()) gp(f);
  const ie = /* @__PURE__ */ new Map();
  for (const f of a) {
    const _ = y.get(f.id) ?? [], M = /* @__PURE__ */ new Map();
    for (const ee of $) ee.chain === f.id && M.set(ee.index, ee.lane);
    const S = [];
    _.forEach((ee, X) => {
      S.push({ m: ee.m, c: ee.c });
      const le = M.get(X), ye = _[X + 1];
      le !== void 0 && ye && S.push({ m: le, c: ee.c }, { m: le, c: ye.c });
    });
    const z = Gi(Di(S));
    let A = null, R = null;
    const J = f.edge.label;
    if (J && f.labelEl) {
      const ee = ne(f.labelEl), X = k(f.labelEl) + f.labelEl.anchor;
      e ? (A = { m: ee - J.width / 2, c: X - f.edge.labelGap - J.height, mw: J.width, cw: J.height }, R = { ...A, c: A.c - f.edge.statusRoom }) : (A = { m: ee - J.height / 2, c: X + f.edge.labelGap, mw: J.height, cw: J.width }, R = { ...A, c: A.c + f.edge.statusRoom });
    }
    const F = _[0], se = _[_.length - 1], ae = f.midEl, Me = _.find((ee) => ee.el === ae), ge = ae === f.elements[0] || !Me ? { m: F.m, c: F.c } : { m: ne(ae), c: Me.c };
    ie.set(f.id, { cubics: z, first: { m: F.m, c: F.c }, last: { m: se.m, c: se.c }, label: A, labelAside: R, mid: ge });
  }
  let fe = 1 / 0, Q = -1 / 0, Ze = 1 / 0, V = -1 / 0;
  const re = (f) => {
    fe = Math.min(fe, f.m), Q = Math.max(Q, f.m + f.mw), Ze = Math.min(Ze, f.c), V = Math.max(V, f.c + f.cw);
  };
  for (const f of me.values()) re(f);
  for (const f of $e.values()) re(f);
  for (const f of ie.values()) {
    for (const _ of f.cubics) for (const M of _) re({ m: M.m, c: M.c, mw: 0, cw: 0 });
    f.label && re(f.label), f.labelAside && re(f.labelAside);
  }
  for (const f of h) for (const _ of f) _.kind === "anchor" && re({ m: ne(_), c: k(_), mw: 0, cw: _.c });
  return fe === 1 / 0 && (fe = 0, Q = 0, Ze = 0, V = 0), { nodes: me, groups: $e, chains: ie, extent: { m0: fe, m1: Q, c0: Ze, c1: V } };
}
function mp(t) {
  const e = [];
  for (const [s, o] of t) e.push([s, 1], [o, -1]);
  e.sort((s, o) => s[0] - o[0] || s[1] - o[1]);
  let n = 0, r = 0;
  for (const [, s] of e)
    n += s, r = Math.max(r, n);
  return Math.max(1, r);
}
function gp(t) {
  const e = (o) => [Math.min(o.a.c, o.b.c), Math.max(o.a.c, o.b.c)], n = t.slice().sort((o, i) => e(o)[0] - e(i)[0]), r = [];
  let s = -1 / 0;
  for (const o of n) {
    const [i, a] = e(o), c = r[r.length - 1];
    c && i < s + T.laneGap ? (c.push(o), s = Math.max(s, a)) : (r.push([o]), s = a);
  }
  for (const o of r) {
    const i = (p) => (p.a.c + p.b.c) / 2, a = o.filter((p) => p.b.c < p.a.c).sort((p, m) => i(p) - i(m)), c = o.filter((p) => p.b.c > p.a.c).sort((p, m) => i(m) - i(p)), l = [...a, ...c], u = Math.max(...l.map((p) => p.lo)), h = Math.min(...l.map((p) => p.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const p = Math.max(0, h - u), m = d > 1 ? Math.min(T.laneGap * 1.5, p / (d - 1)) : 0, v = (u + h) / 2;
      l.forEach((x, b) => {
        x.lane = d === 1 ? (x.lo + x.hi) / 2 : v + (b - (d - 1) / 2) * m;
      });
    } else
      for (const p of l) p.lane = (p.lo + p.hi) / 2;
  }
}
function Di(t) {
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
function to(t, e, n, r) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (r.get(t.group) ?? 0);
}
function no(t, e, n, r) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (r.get(t.group) ?? 0);
}
function ro(t, e, n, r, s, o, i) {
  const a = [], c = o ? T.minRankGapRight : T.minRankGapDown;
  let l = 0;
  for (let u = 0; u < t.length; u++) {
    if (u === 0) {
      a.push(0);
      continue;
    }
    let h = T.layerGap;
    const d = t[u]?.some((p) => p.kind === "node") ? u - 1 : u;
    h = Math.max(h, (c - (e[d] ?? 0)) / 2, i.get(u) ?? 0);
    for (const p of n)
      p.first === u && (h = Math.max(h, (r.get(p.group) ?? 0) + T.frameClear)), p.last === u - 1 && (h = Math.max(h, (s.get(p.group) ?? 0) + T.frameClear));
    l += (e[u - 1] ?? 0) / 2 + h + (e[u] ?? 0) / 2, a.push(l);
  }
  return a;
}
function vp(t, e, n) {
  const r = t[n], s = t[n + 1];
  if (!r || !s || r.length === 0 || s.length === 0) return 0;
  const o = new Map(s.map((u, h) => [u, h])), i = [];
  for (const u of r) {
    const h = [];
    for (const d of e.get(u) ?? []) {
      const p = o.get(d);
      p !== void 0 && h.push(p);
    }
    h.sort((d, p) => d - p), i.push(...h);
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
function so(t, e) {
  let n = 0;
  for (let r = 0; r + 1 < t.length; r++) n += vp(t, e, r);
  return n;
}
function kn(t, e) {
  let n = 0;
  for (const r of t) for (const s of e) r > s && n++;
  return n;
}
function bp(t, e, n, r, s) {
  const o = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (m) => {
    const v = [m];
    for (; v.length > 0; ) {
      const x = v.pop();
      if (o.has(x)) continue;
      o.set(x, i++);
      const b = n.get(x) ?? [];
      for (let w = b.length - 1; w >= 0; w--) v.push(b[w]);
    }
  };
  for (const m of t) for (const v of m) v.kind === "anchor" && (e.get(v)?.length ?? 0) === 0 && a(v);
  for (const m of r) (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const m of r) a(m);
  for (const m of s) for (const v of m.elements) o.has(v) || o.set(v, i++);
  for (const m of t) for (const v of m) o.has(v) || o.set(v, i++);
  const c = /* @__PURE__ */ new Map(), l = (m) => {
    const v = /* @__PURE__ */ new Map();
    for (const x of t)
      for (const b of x) {
        if (b.group === null) continue;
        const w = v.get(b.group) ?? { sum: 0, n: 0 };
        w.sum += m(b), w.n += 1, v.set(b.group, w);
      }
    for (const [x, b] of v) c.set(x, b.sum / b.n);
  }, u = (m) => o.get(m) ?? 0;
  l(u);
  for (let m = 0; m < t.length; m++) t[m] = oo(t[m] ?? [], u, c);
  let h = t.map((m) => m.slice()), d = so(t, n), p = 0;
  for (let m = 0; m < 24 && d > 0 && p < 4; m++) {
    const v = m % 2 === 0, x = /* @__PURE__ */ new Map();
    for (const g of t) g.forEach((y, $) => x.set(y, g.length > 1 ? $ / (g.length - 1) : 0.5));
    const b = v ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const g of b) {
      const y = t[g] ?? [], $ = (j) => {
        const C = ((v ? e.get(j) : n.get(j)) ?? []).map((D) => x.get(D)).filter((D) => D !== void 0);
        return C.length === 0 ? x.get(j) ?? 0 : C.reduce((D, B) => D + B, 0) / C.length;
      }, P = new Map(y.map((j) => [j, $(j)]));
      t[g] = oo(y, (j) => P.get(j) ?? 0, c), t[g]?.forEach((j, W, C) => x.set(j, C.length > 1 ? W / (C.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const g of t) g.forEach((y, $) => w.set(y, g.length > 1 ? $ / (g.length - 1) : 0.5));
    l((g) => w.get(g) ?? 0), yp(t, e, n);
    const k = so(t, n);
    k < d ? (d = k, h = t.map((g) => g.slice()), p = 0) : p++;
  }
  for (let m = 0; m < t.length; m++) t[m] = h[m] ?? [];
}
function yp(t, e, n) {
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
          if (u.group !== h.group || u.kind === "title" || h.kind === "title") continue;
          const d = s(u, e), p = s(h, e), m = s(u, n), v = s(h, n), x = kn(d, p) + kn(m, v);
          kn(p, d) + kn(v, m) < x && (c[l] = h, c[l + 1] = u, r.set(u, l + 1), r.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function oo(t, e, n) {
  const r = [], s = /* @__PURE__ */ new Map();
  for (const u of t) {
    if (u.group === null) {
      r.push({ key: e(u), els: [u], group: null });
      continue;
    }
    let h = s.get(u.group);
    h || (h = { key: 0, els: [], group: u.group }, s.set(u.group, h), r.push(h)), h.els.push(u);
  }
  const o = (u) => u.kind === "title" ? -1 / 0 : e(u);
  for (const u of s.values()) {
    u.els.sort((d, p) => o(d) - o(p));
    const h = u.els.filter((d) => d.kind !== "title");
    u.key = h.length > 0 ? h.reduce((d, p) => d + e(p), 0) / h.length : 0;
  }
  const i = r.map((u, h) => ({ entry: u, index: h }));
  i.sort((u, h) => u.entry.key - h.entry.key || u.index - h.index);
  const a = i.map((u) => u.entry), c = a.map((u, h) => u.group !== null ? h : -1).filter((u) => u >= 0), l = a.filter((u) => u.group !== null).sort((u, h) => (n.get(u.group ?? "") ?? 0) - (n.get(h.group ?? "") ?? 0) || (u.group ?? "").localeCompare(h.group ?? ""));
  return c.forEach((u, h) => {
    a[u] = l[h];
  }), a.flatMap((u) => u.els);
}
function wp(t, e, n, r) {
  for (const s of n.values())
    for (const o of e) {
      const i = o.elements.filter((l) => l.group !== s.group && l.layer >= s.first && l.layer <= s.last && l.kind !== "node");
      if (i.length < 2) continue;
      const a = (l) => {
        const u = t[r(l.layer)] ?? [], h = u.indexOf(l), d = u.findIndex((p) => p.group === s.group);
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
            h.forEach((p, m) => {
              p.group === s.group && (d = m);
            }), h.splice(d + 1, 0, l);
          }
        }
    }
}
function Fi(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(T.portEdge, n.nearStart), Math.max(T.portEdge, n.nearEnd)] : [Math.max(T.portEdge, n.farStart), Math.max(T.portEdge, n.farEnd)] : [T.portEdge, T.portEdge];
}
function Ui(t, e) {
  return Math.max(T.portGap, Math.min(T.portCorridorMax, t + e));
}
function kp(t) {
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
      const [l, u] = Fi(r.node, i), h = Math.max(0, ...a);
      o = Math.max(o, l + u + (c - 1) * Ui(h, h) + (c > 1 ? 0 : 2 * T.portEdge));
    }
    o > r.c + 0.01 && (r.c = Math.ceil(o / 2) * 2, r.anchor = r.c / 2);
  }
}
function xp(t, e, n, r, s, o, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter((k) => c.has(k)));
  for (const w of l) {
    let k = 0;
    w.forEach((g, y) => {
      y > 0 && (k += $t(w[y - 1], g)), g.offset = k, k += g.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const k = w % 2 === 0 ? l : l.slice().reverse();
    for (const g of k)
      g.forEach((y, $) => {
        if (y.kind === "title") return;
        const P = [...r.get(y) ?? [], ...s.get(y) ?? []].filter((H) => c.has(H));
        let j = y.offset;
        if (P.length > 0) {
          let H = 0, Y = 0;
          for (const ne of P) {
            const me = o.get(y)?.get(ne) ?? 1;
            H += me * (ne.offset + ne.anchor), Y += me;
          }
          j = H / Y - y.anchor;
        }
        const W = g[$ - 1], C = g[$ + 1], D = W ? W.offset + W.c + $t(W, y) : -1 / 0, B = C ? C.offset - y.c - $t(y, C) : 1 / 0;
        y.offset = Math.min(Math.max(j, D), Math.max(D, B));
      });
  }
  const u = l.find((w) => w.some((k) => k.kind === "title")), h = u?.find((w) => w.kind === "title");
  if (u && h) {
    const w = t.members.filter((y) => y.kind !== "hold" && y.kind !== "title");
    h.offset = w.length > 0 ? Math.min(...w.map((y) => y.offset)) : 0;
    let k = h.offset + h.c, g = h;
    for (const y of u)
      y === h || y.kind === "hold" || (y.offset = Math.max(y.offset, k + $t(g, y)), k = y.offset + y.c, g = y);
  }
  let d = 1 / 0, p = -1 / 0;
  for (const w of t.members)
    w.kind !== "hold" && (d = Math.min(d, w.offset), p = Math.max(p, w.offset + w.c));
  d === 1 / 0 && (d = 0, p = 0);
  const m = T.groupPad + (i ? T.groupHeader : 0);
  let v = p - d;
  const x = i ? T.groupHeader : a;
  let b = 0;
  v < x && (b = (x - v) / 2, v = x);
  for (const w of t.members) w.offset = w.kind === "hold" ? m + b : w.offset - d + m + b;
  t.size = m + v + T.groupPad;
}
function $p(t, e, n, r, s) {
  const o = [], i = /* @__PURE__ */ new Map();
  for (const b of e.values()) {
    const w = { kind: "block", block: b, top: 0 };
    o.push(w);
    for (const k of b.members) i.set(k, w);
  }
  for (const b of t)
    for (const w of b) {
      if (i.has(w)) continue;
      const k = { kind: "el", el: w, top: 0 };
      o.push(k), i.set(w, k);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
  for (const b of o)
    c.set(b, /* @__PURE__ */ new Map()), l.set(b, /* @__PURE__ */ new Map());
  for (const b of t)
    for (let w = 0; w + 1 < b.length; w++) {
      const k = b[w], g = b[w + 1], y = i.get(k), $ = i.get(g);
      if (y === $) continue;
      const P = y.kind === "block" || $.kind === "block" ? T.blockGap : $t(k, g), j = l.get(y)?.get($) ?? -1 / 0;
      P > j && (l.get(y)?.set($, P), c.get($)?.set(y, P));
    }
  const u = new Map(o.map((b) => [b, c.get(b)?.size ?? 0])), h = o.filter((b) => u.get(b) === 0), d = [];
  for (; h.length > 0; ) {
    const b = h.shift();
    d.push(b);
    for (const w of l.get(b)?.keys() ?? []) {
      const k = (u.get(w) ?? 0) - 1;
      u.set(w, k), k === 0 && h.push(w);
    }
  }
  if (d.length < o.length) {
    const b = new Set(d);
    for (const w of o) b.has(w) || d.push(w);
  }
  for (const b of d) {
    let w = 0;
    for (const [k, g] of c.get(b) ?? []) w = Math.max(w, k.top + a(k) + g);
    b.top = w;
  }
  const p = /* @__PURE__ */ new Map();
  for (const [b, w] of i) p.set(b, w.kind === "block" ? b.offset + b.anchor : b.anchor);
  const m = /* @__PURE__ */ new Map();
  for (const b of o) {
    const w = [], k = b.kind === "el" ? [b.el] : b.block.members;
    for (const g of k)
      for (const y of [...n.get(g) ?? [], ...r.get(g) ?? []]) {
        const $ = i.get(y);
        !$ || $ === b || w.push({ own: p.get(g) ?? 0, other: $, otherRel: p.get(y) ?? 0, w: s.get(g)?.get(y) ?? 1 });
      }
    m.set(b, w);
  }
  const v = /* @__PURE__ */ new Map();
  for (const b of o) v.set(b, { preds: [...c.get(b) ?? []], succs: [...l.get(b) ?? []] });
  const x = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const w = b % 2 === 0 ? d : x;
    let k = 0;
    for (const g of w) {
      const y = m.get(g) ?? [];
      if (y.length === 0) continue;
      let $ = 0, P = 0;
      for (const H of y)
        $ += H.w * (H.other.top + H.otherRel - H.own), P += H.w;
      const j = $ / P;
      let W = -1 / 0, C = 1 / 0;
      const D = v.get(g);
      for (const [H, Y] of D?.preds ?? []) W = Math.max(W, H.top + a(H) + Y);
      for (const [H, Y] of D?.succs ?? []) C = Math.min(C, H.top - a(g) - Y);
      W > C && (C = W);
      const B = Math.min(Math.max(j, W), C);
      k = Math.max(k, Math.abs(B - g.top)), g.top = B;
    }
    if (k < 0.05 && b > 4) break;
  }
  for (const b of o)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function _p(t, e, n, r, s) {
  const o = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? r.get(l.group) : void 0;
    return h ? h.top + h.size + T.blockGap : s(l) + l.c + $t(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? r.get(l.group) : void 0;
    return h ? h.top - T.blockGap : s(l) - $t(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), p = h[d - 1], m = h[d + 1], v = s(l) + u;
    if (p && o(p, l) > v + 0.01 || m && v + l.c > i(m, l) + 0.01) return !1;
    const x = l.group !== null ? r.get(l.group) : void 0;
    if (x) {
      const b = l.offset + u;
      if (b < T.groupPad - 0.01 || b + l.c > x.size - T.groupPad + 0.01) return !1;
      l.offset = b;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? s(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : s(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const p = s(d) + d.anchor, m = [c(u.elements[h - 1]) - p, c(u.elements[h + 1]) - p].filter((v) => Math.abs(v) > 0.01 && Math.abs(v) < T.straightReach).sort((v, x) => Math.abs(v) - Math.abs(x));
        for (const v of m) if (a(d, v)) break;
      }
}
function Sp(t, e) {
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
      c.sort((P, j) => P.other - j.other || P.key.localeCompare(j.key));
      const l = e(o), [u, h] = Fi(o.node, a), d = o.node?.span?.(a, o.c), p = l + (d ? d[0] : u), m = l + (d ? d[1] : o.c - h), v = Math.min(Math.max(p, l + (o.node?.attach?.centre(o.c) ?? o.c / 2)), Math.max(p, m)), x = c.length;
      if (x === 1) {
        const P = c[0];
        n.set(P.key, v);
        continue;
      }
      const b = [];
      for (let P = 0; P + 1 < x; P++) b.push(Math.max(T.portSpread, Ui(c[P].corridor, c[P + 1].corridor)));
      const w = b.reduce((P, j) => P + j, 0), k = w > 0 ? Math.min(1, Math.max(0, m - p) / w) : 0, g = w * k;
      let y = v - g / 2;
      y < p && (y = p), y + g > m && (y = Math.max(p, m - g));
      let $ = y;
      c.forEach((P, j) => {
        n.set(P.key, $), $ += (b[j] ?? 0) * k;
      });
    }
  return n;
}
function io(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const xn = 0.5523;
function Gi(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let r = 1; r < t.length; r++) {
    const s = t[r], o = t[r + 1];
    if (!o) {
      Math.hypot(s.m - n.m, s.c - n.c) > 0.01 && e.push(io(n, s));
      break;
    }
    const i = t[r - 1], a = Math.hypot(s.m - i.m, s.c - i.c), c = Math.hypot(o.m - s.m, o.c - s.c), l = Math.min(T.corner, a / 2, c / 2), u = { m: (s.m - i.m) / (a || 1), c: (s.c - i.c) / (a || 1) }, h = { m: (o.m - s.m) / (c || 1), c: (o.c - s.c) / (c || 1) }, d = { m: s.m - u.m * l, c: s.c - u.c * l }, p = { m: s.m + h.m * l, c: s.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(io(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * xn, c: d.c + u.c * l * xn }, { m: p.m - h.m * l * xn, c: p.c - h.c * l * xn }, p]), n = p;
  }
  return e;
}
function Pr(t, e) {
  return Math.max(0, t.bands.findIndex(([n, r]) => e >= n && e <= r));
}
function ao(t, e, n) {
  const r = t.direction === "right", s = new Set(t.nodes.map((f) => f.id)), i = t.edges.filter((f) => s.has(f.from) && s.has(f.to) && f.from !== f.to).map((f) => {
    const _ = e.reversed.has(f.id), M = _ ? f.to : f.from, S = _ ? f.from : f.to;
    return { edge: f, u: M, v: S, reversed: _, bu: Pr(n, e.rank.get(M) ?? 0), bv: Pr(n, e.rank.get(S) ?? 0) };
  }), a = i.filter((f) => f.bu !== f.bv), c = [];
  n.bands.forEach(([f, _], M) => {
    const S = a.some((F) => F.bv === M) ? 1 : 0, z = { right: r, nodes: [], anchors: [], edges: [], groups: [] }, A = /* @__PURE__ */ new Set();
    for (const F of t.nodes) {
      const se = e.rank.get(F.id) ?? 0;
      se < f || se > _ || (A.add(F.id), z.nodes.push({ node: F, layer: 2 * (se - f + S) }));
    }
    const R = new Set(t.nodes.filter((F) => A.has(F.id) && F.group !== null).map((F) => F.group));
    z.groups = t.groups.filter((F) => R.has(F.id) || M === 0 && !t.nodes.some((se) => se.group === F.id));
    const J = 2 * (_ - f + S + 1);
    for (const F of i)
      if (F.bu === M && F.bv === M) z.edges.push({ edge: F.edge, from: `n:${F.u}`, to: `n:${F.v}`, labelled: !0 });
      else if (F.bu === M) {
        const se = `x:${F.edge.id}`;
        z.anchors.push({ key: se, layer: J, corridor: F.edge.corridor }), z.edges.push({ edge: F.edge, from: `n:${F.u}`, to: se, labelled: !r });
      } else if (F.bv === M) {
        const se = `e:${F.edge.id}`;
        z.anchors.push({ key: se, layer: 0, corridor: F.edge.corridor }), z.edges.push({ edge: F.edge, from: se, to: `n:${F.v}`, labelled: !1 });
      }
    c.push(pp(z));
  });
  const l = Math.min(T.gutterLaneMax, Math.max(T.laneGap, ...a.map((f) => T.corridorShare * f.edge.corridor))), u = /* @__PURE__ */ new Map();
  for (const f of a) {
    const _ = f.bv - 1;
    u.set(_, [...u.get(_) ?? [], f]);
  }
  const h = (f) => r && f.edge.label ? f.edge.label.height + f.edge.labelGap + f.edge.statusRoom + T.gutterLabelClear : 0, d = (f) => (u.get(f) ?? []).slice().sort((_, M) => p(_) - p(M) || _.edge.id.localeCompare(M.edge.id)), p = (f) => {
    const _ = c[f.bu]?.chains.get(f.edge.id);
    return _ ? _.last.c + 0 * f.bu : 0;
  }, m = (f) => d(f).slice().reverse().map((M, S) => S === 0 ? h(M) : Math.max(l, h(M))), v = [];
  let x = 0;
  c.forEach((f, _) => {
    v.push({ dm: -f.extent.m0, dc: x - f.extent.c0 });
    const M = m(_);
    x += f.extent.c1 - f.extent.c0 + 2 * T.gutterPad + M.reduce((S, z) => S + z, 0);
  });
  const b = (f, _) => ({ m: _.m + (v[f]?.dm ?? 0), c: _.c + (v[f]?.dc ?? 0) }), w = (f, _) => ({ ..._, m: _.m + (v[f]?.dm ?? 0), c: _.c + (v[f]?.dc ?? 0) }), k = (f) => {
    const _ = c[f.bu]?.chains.get(f.edge.id);
    return _ ? b(f.bu, _.last) : { m: 0, c: 0 };
  }, g = Math.max(0, ...c.map((f) => f.extent.m1 - f.extent.m0)), y = [...a].sort((f, _) => k(f).c - k(_).c || f.edge.id.localeCompare(_.edge.id)), $ = /* @__PURE__ */ new Map(), P = /* @__PURE__ */ new Map();
  y.forEach((f, _) => {
    $.set(f, g + T.lanePad + (y.length - 1 - _) * T.laneGap), P.set(f, -20 - _ * T.laneGap);
  });
  const j = /* @__PURE__ */ new Map();
  for (const f of u.keys()) {
    const _ = d(f).slice().reverse(), M = m(f), S = c[f];
    let z = (v[f]?.dc ?? 0) + (S?.extent.c1 ?? 0) + T.gutterPad;
    _.forEach((A, R) => {
      z += M[R] ?? 0, j.set(A, z);
    });
  }
  const W = (f) => r ? { x: f.m, y: f.c } : { x: f.c, y: f.m }, C = (f) => r ? { x: f.m, y: f.c, width: f.mw, height: f.cw } : { x: f.c, y: f.m, width: f.cw, height: f.mw }, D = /* @__PURE__ */ new Map(), B = /* @__PURE__ */ new Map(), H = /* @__PURE__ */ new Map(), Y = /* @__PURE__ */ new Map();
  c.forEach((f, _) => {
    for (const [M, S] of f.nodes) {
      const z = w(_, S);
      D.set(M, C(z));
      const A = e.rank.get(M) ?? 0, R = Y.get(A);
      Y.set(A, R ? { m0: Math.min(R.m0, z.m), m1: Math.max(R.m1, z.m + z.mw), c0: Math.min(R.c0, z.c), c1: Math.max(R.c1, z.c + z.cw) } : { m0: z.m, m1: z.m + z.mw, c0: z.c, c1: z.c + z.cw });
    }
    for (const [M, S] of f.groups) {
      const z = C(w(_, S));
      B.has(M) || B.set(M, z), H.set(M, [...H.get(M) ?? [], z]);
    }
  });
  const ne = (f, _) => _.map((M) => b(f, M)), me = /* @__PURE__ */ new Map();
  for (const f of i) {
    const _ = c[f.bu]?.chains.get(f.edge.id);
    if (!_) continue;
    let M = _.cubics.map((ae) => ne(f.bu, ae)), S = b(f.bu, _.mid), z = _.label ? w(f.bu, _.label) : null, A = _.labelAside ? w(f.bu, _.labelAside) : null;
    if (f.bu !== f.bv) {
      const ae = c[f.bv]?.chains.get(f.edge.id);
      if (!ae) continue;
      const Me = b(f.bu, _.last), ge = b(f.bv, ae.first), ee = $.get(f) ?? g, X = P.get(f) ?? 0, le = j.get(f) ?? Me.c;
      if (M.push(...Gi(Di([Me, { m: ee, c: Me.c }, { m: ee, c: le }, { m: X, c: le }, { m: X, c: ge.c }, ge]))), M.push(...ae.cubics.map((ye) => ne(f.bv, ye))), !_.label) {
        const ye = f.edge.label;
        if (r && ye) {
          const at = (ee + X) / 2;
          S = { m: at, c: le }, z = { m: at - ye.width / 2, c: le - f.edge.labelGap - ye.height, mw: ye.width, cw: ye.height }, A = { ...z, c: z.c - f.edge.statusRoom };
        } else S = { m: ee, c: (Me.c + le) / 2 };
      }
    }
    if (f.reversed && (M = M.slice().reverse().map((ae) => [ae[3], ae[2], ae[1], ae[0]])), M.length === 0) continue;
    const R = M.map((ae) => ae.map(W)), J = R[R.length - 1];
    let F = { x: J[3].x - J[2].x, y: J[3].y - J[2].y };
    Math.hypot(F.x, F.y) < 0.01 && (F = { x: J[3].x - J[0].x, y: J[3].y - J[0].y });
    const se = Math.hypot(F.x, F.y) || 1;
    me.set(f.edge.id, {
      id: f.edge.id,
      segments: R,
      mid: W(S),
      axis: r ? "horizontal" : "vertical",
      label: z ? C(z) : null,
      labelAside: A ? C(A) : null,
      start: R[0][0],
      end: J[3],
      endDirection: { x: F.x / se, y: F.y / se }
    });
  }
  let $e = 1 / 0, _e = 1 / 0, q = -1 / 0, ie = -1 / 0;
  const fe = (f) => {
    $e = Math.min($e, f.x), _e = Math.min(_e, f.y), q = Math.max(q, f.x + f.width), ie = Math.max(ie, f.y + f.height);
  };
  for (const f of D.values()) fe(f);
  for (const f of H.values()) for (const _ of f) fe(_);
  for (const f of me.values()) {
    f.label && fe(f.label), f.labelAside && fe(f.labelAside);
    for (const _ of f.segments) for (const M of _) fe({ x: M.x, y: M.y, width: 0, height: 0 });
  }
  $e === 1 / 0 && ($e = 0, _e = 0, q = 0, ie = 0);
  const Q = T.margin - $e, Ze = T.margin - _e, V = (f) => ({ x: f.x + Q, y: f.y + Ze, width: f.width, height: f.height }), re = (f) => ({ x: f.x + Q, y: f.y + Ze });
  for (const [f, _] of D) D.set(f, V(_));
  for (const [f, _] of B) B.set(f, V(_));
  for (const [f, _] of H) H.set(f, _.map(V));
  for (const [f, _] of me)
    me.set(f, {
      ..._,
      segments: _.segments.map((M) => M.map(re)),
      mid: re(_.mid),
      label: _.label ? V(_.label) : null,
      labelAside: _.labelAside ? V(_.labelAside) : null,
      start: re(_.start),
      end: re(_.end)
    });
  return {
    layout: { direction: t.direction, width: q - $e + 2 * T.margin, height: ie - _e + 2 * T.margin, nodes: D, groups: B, groupParts: H, edges: me, bands: n.bands.length },
    rankExtent: Y
  };
}
function Tr(t, e, n) {
  const r = Ae.height - 2 * Ae.pad, s = Ae.height * n - 2 * Ae.pad;
  return Math.min(Ae.maxScale, s / Math.max(1, t), r / Math.max(1, e));
}
function Mp(t, e) {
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
function zp(t, e, n, r) {
  const s = n.direction === "right", o = n.aspect ?? 1, i = (y, $) => {
    let P = 1 / 0, j = -1 / 0, W = 1 / 0, C = -1 / 0;
    for (let D = y; D <= $; D++) {
      const B = t.rankExtent.get(D);
      B && (P = Math.min(P, B.m0), j = Math.max(j, B.m1), W = Math.min(W, B.c0), C = Math.max(C, B.c1));
    }
    return P === 1 / 0 ? { main: 0, cross: 0 } : { main: j - P, cross: C - W };
  }, a = t.layout, c = s ? a.width : a.height, l = s ? a.height : a.width, u = i(0, e.maxRank), h = Math.max(0, c - u.main), d = Math.max(0, l - u.cross), p = (y, $) => s ? Tr(y, $, o) : Tr($, y, o), m = new Set(n.nodes.map((y) => y.id)), v = new Map(n.nodes.map((y) => [y.id, y.group])), x = n.edges.filter((y) => m.has(y.from) && m.has(y.to) && y.from !== y.to), b = p(c, l), w = [], k = (y, $) => {
    if (!$) return !0;
    const P = T.foldTie;
    return y.zoom > $.zoom * P ? !0 : $.zoom > y.zoom * P ? !1 : y.wraps !== $.wraps ? y.wraps < $.wraps : y.inner !== $.inner ? y.inner < $.inner : y.plan.bands.length < $.plan.bands.length;
  };
  for (const y of Mp(e, ($, P) => i($, P).main)) {
    let $ = 0, P = 0;
    for (const [B, H] of y.bands) {
      const Y = i(B, H);
      $ = Math.max($, Y.main), P += Y.cross + d * T.bandSlack;
    }
    const j = y.bands.length;
    P += d * (1 - T.bandSlack) + (j - 1) * (2 * T.gutterPad + T.laneGap), $ += h + 2 * T.lanePad + 2 * T.laneGap;
    const W = (B) => Pr(y, e.rank.get(B) ?? 0);
    let C = 0, D = 0;
    for (const B of x) {
      if (W(B.from) === W(B.to)) continue;
      C++;
      const H = v.get(B.from) ?? null;
      H !== null && H === (v.get(B.to) ?? null) && D++;
    }
    w.push({ plan: y, zoom: p($, P), wraps: C, inner: D });
  }
  w.sort((y, $) => k(y, $) ? -1 : k($, y) ? 1 : 0);
  const g = b >= r ? T.foldGain : T.foldTie;
  return w.filter((y) => y.zoom > b * g * T.foldEstimateSlack).slice(0, T.foldTry).map((y) => y.plan);
}
function Op(t) {
  const e = fp(t), n = ao(t, e, { bands: [[0, e.maxRank]] });
  if (t.aspect === void 0 || e.maxRank === 0) return n.layout;
  const r = t.readable ?? T.readableDefault, s = zp(n, e, t, r);
  if (s.length === 0) return n.layout;
  const o = (l) => Tr(l.width, l.height, t.aspect ?? 1), i = t.nodes.length <= T.foldTryNodes ? s : s.slice(0, 1);
  let a = null;
  for (const l of i) {
    const u = ao(t, e, l).layout;
    (!a || o(u) > o(a) * T.foldTie) && (a = u);
  }
  const c = o(n.layout);
  return a && o(a) > c * (c >= r ? T.foldGain : T.foldTie) ? a : n.layout;
}
function Ep(t) {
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
const oe = {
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
}, ht = {
  maxText: 120,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function Fn(t, e, n) {
  const r = t.get(e), s = /* @__PURE__ */ new Set(), o = r?.[n];
  typeof o == "string" && s.add(o);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && s.add(a);
  }
  return [...s];
}
function Pp(t, e) {
  const n = Fn(t, e, "sublabel");
  return n.length > 0 && n.every(tp) ? N.sublabelMono : N.sublabel;
}
function Wi(t, e, n) {
  return t * N.label.line + (e > 0 ? oe.subGap + e * n.line : 0);
}
function Tp(t, e, n) {
  const s = t.get(e)?.kind ?? "generic", o = Ep(s), i = Pp(t, e), a = Fn(t, e, "label"), c = Fn(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const P of a) {
    const j = bt(P, N.label, oe.maxText, n);
    u = Math.max(u, j.length), l = Math.max(l, Er(j, N.label, n));
  }
  for (const P of c) {
    const j = bt(P, i, oe.maxText, n);
    h = Math.max(h, j.length), l = Math.max(l, Er(j, i, n));
  }
  l = Math.ceil(l);
  const d = Wi(u, h, i), p = o !== "person", m = p ? oe.glyph + oe.glyphGap : 0;
  let v = oe.padX, x = oe.padX, b = oe.padY, w = oe.padY;
  o === "cylinder" ? (b = oe.capRy * 2 + 7, w = 9) : o === "pipe" ? (v = oe.pipeRx * 2 + 6, x = oe.pipeRx + 12) : o === "cloud" ? (v = 22, x = 22, b = 15, w = 15) : o === "page" ? x = oe.padX + 4 : o === "person" && (b = 8 + oe.figure + 6, w = 6, v = 8, x = 8);
  let k = v + m + l + x, g = b + d + w;
  o === "person" ? k = Math.max(k, 76) : k = Math.max(k, oe.minWidth), o !== "person" && (g = Math.max(g, oe.minHeight + (o === "cylinder" ? 8 : 0))), k = Math.ceil(k / 2) * 2, g = Math.ceil(g / 2) * 2;
  const y = m + l, $ = o === "person" ? (k - l) / 2 : v + (k - v - x - y) / 2;
  return {
    id: e,
    shape: o,
    kind: s,
    width: k,
    height: g,
    glyph: p,
    textX: o === "person" ? k / 2 : $ + m,
    textTop: b,
    textBottom: g - w,
    textWidth: l,
    centred: o === "person",
    subStyle: i
  };
}
function Ip(t, e, n) {
  const r = Fn(t, e, "label"), s = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), o = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (r.length === 0) return null;
  let i = 0, a = 1;
  for (const l of r) {
    const u = bt(l, N.edgeLabel, ht.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, Er(u, N.edgeLabel, n));
  }
  const c = s ? ht.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * N.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: o ? ht.statusRoom : 0 };
}
const ke = {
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
}, Ye = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Se = {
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
}, Oe = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Pt = 11, co = 3, $n = 6, lr = { mark: 24, badgeGap: 16, end: 8 }, lo = 13, Re = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3 }, Hi = Math.min(N.label.size, N.edgeLabel.size, N.groupLabel.size, N.packet.size, N.frameTitle.size, N.stubName.size), Ap = Ae.minText / Hi, uo = 1.25, Ir = 16 / 9;
function ho(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / Ir) / Math.log(uo));
  return Ir * uo ** Math.max(-8, Math.min(8, e));
}
const en = N.stubName;
function ts(t, e, n) {
  const r = e === "error" ? Re.errorRoom : 0;
  return t === null ? (e === "event" ? Re.eventDot : Re.dotWidth) + r : Math.ceil(n.width(t, N.packet)) + Re.pad + r;
}
function Rp(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const r of t.scene.steps)
    for (const s of r.send ?? []) {
      const o = ts(s.label ?? null, s.tone, e);
      for (let i = 0; i + 1 < s.path.length; i++)
        for (const a of t.edgesJoining(s.path[i] ?? "", s.path[i + 1] ?? "")) {
          const c = n.get(a) ?? { across: 0, along: 0 };
          n.set(a, { across: Math.max(c.across, Re.height / 2 + Re.clear), along: Math.max(c.along, o / 2 + Re.clear) });
        }
    }
  return n;
}
function _n(t, e, n) {
  const r = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - r * r)));
}
function jp(t, e) {
  const n = e - 2 * Oe.side, r = Math.max(2, Math.round(n / Oe.bumpWidth)), s = n / r;
  if (t < Oe.side || t > e - Oe.side) return Oe.base;
  const o = Math.min(r - 1, Math.floor((t - Oe.side) / s)), i = Oe.side + (o + 0.5) * s, a = s * Oe.bumpRadius, c = Oe.base + Math.sqrt(Math.max(0, a * a - (s / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function fo(t, e) {
  const n = e - Oe.base, r = n * Oe.lobe, s = (e + Oe.base) / 2, o = Math.sqrt(Math.max(0, r * r - (n / 2) ** 2)), i = t - s;
  return Math.abs(i) >= r ? Oe.side : Math.max(0, Oe.side + o - Math.sqrt(r * r - i * i));
}
function Zp(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (r, s) => _n(r - s / 2, s / 2, oe.capRy), far: (r, s) => _n(r - s / 2, s / 2, oe.capRy), centre: (r) => r / 2 };
    case "pipe":
      return e ? { near: (r, s) => _n(r - s / 2, s / 2, oe.pipeRx), far: (r, s) => _n(r - s / 2, s / 2, oe.pipeRx), centre: (r) => r / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Se.headCy - Se.headR - 1, far: () => 2, centre: (s) => s / 2 };
      const r = (s) => s < Se.shoulderTop ? n / 2 - Se.headR - 1 : s <= Se.shoulderBottom ? n / 2 - Se.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: r, far: r, centre: () => (Se.shoulderTop + Se.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (r, s) => Math.max(0, fo(r, s) - 1), far: (r, s) => Math.max(0, fo(r, s) - 1), centre: (r) => (r + Oe.base) / 2 } : { near: (r) => Math.max(0, jp(r, n) - 1), far: () => 0, centre: (r) => r / 2 };
    default:
      return;
  }
}
function Cp(t, e) {
  const n = t.width;
  return e ? () => [Se.figureTop + Se.portInset, Se.shoulderBottom - Se.portInset] : (r, s) => r === "near" ? [s / 2 - Se.shoulderHalf + Se.portInset, s / 2 + Se.shoulderHalf - Se.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function Bi(t, e, n) {
  let r = 0;
  const s = /* @__PURE__ */ new Set();
  for (const o of t.scene.steps) {
    const i = o.set?.[e]?.badge;
    typeof i == "string" && s.add(i);
  }
  for (const o of s) r = Math.max(r, Yn(o, n));
  return r;
}
function Np(t, e, n, r) {
  const s = Bi(t, e.id, r), o = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Pt, nearEnd: Pt, farStart: s > 0 ? lo : $n, farEnd: o ? Pt : $n } : { nearStart: Pt + co, nearEnd: s > 0 ? Math.max(lo, s - Qt.overhang + co) : $n, farStart: Pt, farEnd: o ? Pt : $n };
}
function Lp(t, e, n) {
  const r = t.get(e), s = /* @__PURE__ */ new Set([r?.label ?? ""]);
  let o = 0, i = r?.change !== null && r?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && s.add(l.label), typeof l?.badge == "string" && (o = Math.max(o, Yn(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of s) a = Math.max(a, n.width(c, N.groupLabel));
  return Math.ceil(a + (i ? lr.mark : 0) + (o > 0 ? o + lr.badgeGap : 0) + lr.end);
}
function Vi(t, e) {
  const n = /* @__PURE__ */ new Set(), r = t.get(e)?.label;
  typeof r == "string" && n.add(r);
  for (const s of t.scene.steps) {
    const o = s.set?.[e]?.label;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Dp(t, e, n, r) {
  let s = 0;
  for (const o of Vi(t, e)) s = Math.max(s, n.width(o, r));
  return Math.ceil(s);
}
const Un = " › ";
function Fp(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((r, s) => r[1] - s[1]), n[0][0];
}
function Ji(t, e, n) {
  const r = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map();
  for (const v of t.objects.values())
    if (v.type === "node" && r.set(v.id, Tp(t, v.id, e)), v.type === "edge") {
      const x = Ip(t, v.id, e);
      x && s.set(v.id, x);
    }
  const o = Rp(t, e), i = /* @__PURE__ */ new Map();
  for (const [v, x] of t.levels) {
    const b = x.direction === "right", w = {
      direction: x.direction,
      aspect: n,
      readable: Ap,
      nodes: x.nodes.map((k) => {
        const g = r.get(k), y = t.get(k)?.group ?? null, $ = { id: k, width: g?.width ?? oe.minWidth, height: g?.height ?? oe.minHeight, group: y !== null && x.groups.includes(y) ? y : null };
        if (!g) return $;
        const P = Zp(g, b), j = g.shape === "person" ? Cp(g, b) : void 0;
        return { ...$, reserve: Np(t, g, b, e), ...P ? { attach: P } : {}, ...j ? { span: j } : {} };
      }),
      edges: x.edges.map((k) => t.get(k)).filter((k) => k !== void 0 && k.ends !== null).map((k) => {
        const g = s.get(k.id), y = o.get(k.id);
        return {
          id: k.id,
          from: k.ends?.[0] ?? "",
          to: k.ends?.[1] ?? "",
          label: g ? { width: g.width, height: g.height } : null,
          labelGap: ht.labelGap,
          statusRoom: g?.statusRoom ?? 0,
          corridor: y ? b ? y.across : y.along : 0
        };
      }),
      groups: x.groups.map((k) => ({ id: k, labelWidth: Lp(t, k, e) }))
    };
    i.set(v, Op(w));
  }
  const a = i.get(xt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), p = (v, x, b, w, k) => {
    c.set(v, { key: v, owner: x, layout: b, x: w, y: k });
    for (const [g, y] of b.nodes) l.set(g, { x: y.x + w, y: y.y + k, width: y.width, height: y.height });
    for (const [g, y] of b.groupParts) {
      const $ = y.map((P) => ({ x: P.x + w, y: P.y + k, width: P.width, height: P.height }));
      d.set(g, $), l.set(g, Xt($));
    }
  };
  p(xt(null), null, a, 0, 0);
  const m = (v) => {
    const x = c.get(xt(v)), b = t.level(v);
    if (!(!x || !b))
      for (const w of b.nodes) {
        const k = i.get(xt(w)), g = x.layout.nodes.get(w), y = r.get(w);
        if (!k || !g || !y) continue;
        const $ = { x: g.x + x.x, y: g.y + x.y, width: g.width, height: g.height }, j = t.ancestors(w).map((V) => t.get(V)?.label ?? V).join(Un), W = Math.max(1, ...Vi(t, w).map((V) => bt(V, N.label, y.textWidth, e).length)), C = ke.title + (W - 1) * N.frameTitle.line, D = N.frameTitle.size / N.label.size, B = (j ? e.width(j + Un, N.frameTitle) : 0) + y.textWidth * D, H = ke.padX + ke.statusGap + ke.textGap + B + ke.markGap + ke.markRoom + Bi(t, w, e) + ke.badgeInset + ke.endRoom, Y = [];
        for (const V of b.edges) {
          const re = t.get(V), f = x.layout.edges.get(V);
          if (!re?.ends || !f || re.ends[0] !== w && re.ends[1] !== w) continue;
          const _ = re.ends[1] === w, M = _ ? re.ends[0] : re.ends[1], S = _ ? f.end : f.start, z = x.layout.nodes.get(M), A = Fp(S, g), R = A === "left" || A === "right" ? (z ? z.y + z.height / 2 : S.y) * 1e3 + S.y : (z ? z.x + z.width / 2 : S.x) * 1e3 + S.x;
          Y.push({ edge: V, other: M, side: A, incoming: _, order: R, label: s.get(V), nameWidth: Dp(t, M, e, en) });
        }
        const ne = /* @__PURE__ */ new Map();
        for (const V of Y) ne.set(V.side, [...ne.get(V.side) ?? [], V]);
        for (const V of ne.values()) V.sort((re, f) => re.order - f.order || re.edge.localeCompare(f.edge));
        const me = (V, re) => re === "left" || re === "right" ? Math.max(Ye.pitchSide, (V.label?.height ?? 0) + ht.labelGap + en.line + Ye.pitchPad) : Math.max(V.nameWidth, 2 * ((V.label?.width ?? 0) + ht.labelGap)) + Ye.pitchEnd, $e = (V) => (ne.get(V) ?? []).reduce((re, f) => re + me(f, V), 0) + 2 * Ye.margin, _e = Math.max(k.width, H, ke.minWidth, $e("top"), $e("bottom")), q = C + Math.max(k.height, $e("left"), $e("right")), ie = { x: $.x + $.width / 2 - _e / 2, y: $.y + $.height / 2 - q / 2, width: _e, height: q }, fe = ie.x + (_e - k.width) / 2, Q = ie.y + C + (q - C - k.height) / 2, Ze = [ie];
        for (const [V, re] of ne) {
          const f = V === "left" || V === "right", _ = re.reduce((S, z) => S + me(z, V), 0);
          let M = f ? ie.y + C + (q - C) / 2 - _ / 2 : ie.x + _e / 2 - _ / 2;
          for (const S of re) {
            const z = me(S, V), A = M + z / 2;
            M += z;
            const R = S.label?.width ?? 0, J = S.label?.height ?? 0, F = Math.max(Ye.length, f ? R + Ye.labelRoom : J + Ye.labelRoom), se = V === "right" || V === "bottom" ? 1 : -1, ae = f ? { x: V === "right" ? ie.x + _e : ie.x, y: A } : { x: A, y: V === "bottom" ? ie.y + q : ie.y }, Me = f ? { x: ae.x + se * F, y: A } : { x: A, y: ae.y + se * F }, ge = S.incoming ? Me : ae, ee = S.incoming ? ae : Me, X = { x: (ge.x + ee.x) / 2, y: (ge.y + ee.y) / 2 }, le = ee.x - ge.x, ye = ee.y - ge.y, at = Math.hypot(le, ye) || 1;
            let ze = null, Ee = null;
            S.label && (f ? (ze = { x: X.x - R / 2, y: X.y - ht.labelGap - J, width: R, height: J }, Ee = { ...ze, y: ze.y - S.label.statusRoom }) : (ze = { x: X.x + ht.labelGap, y: X.y - J / 2, width: R, height: J }, Ee = { ...ze, x: ze.x + S.label.statusRoom }));
            const cn = {
              segments: [[ge, { x: ge.x + le / 3, y: ge.y + ye / 3 }, { x: ge.x + 2 * le / 3, y: ge.y + 2 * ye / 3 }, ee]],
              mid: X,
              axis: f ? "horizontal" : "vertical",
              label: ze,
              labelAside: Ee,
              start: ge,
              end: ee,
              endDirection: { x: le / at, y: ye / at }
            }, Ut = en.line;
            let Xn, ln;
            if (f) {
              const Et = Me.x + se * Ye.nameGap;
              Xn = { x: Et, y: A - Ut / 2, anchor: V === "right" ? "start" : "end" }, ln = { x: V === "right" ? Et : Et - S.nameWidth, y: A - Ut / 2, width: S.nameWidth, height: Ut };
            } else {
              const Et = V === "bottom" ? Me.y + Ye.nameGap : Me.y - Ye.nameGap - Ut;
              Xn = { x: A, y: Et, anchor: "middle" }, ln = { x: A - S.nameWidth / 2, y: Et, width: S.nameWidth, height: Ut };
            }
            const ss = Xt([
              { x: Math.min(ge.x, ee.x), y: Math.min(ge.y, ee.y), width: Math.abs(le), height: Math.abs(ye) },
              ln,
              ...Ee ? [Ee] : [],
              ...ze ? [ze] : []
            ]);
            Ze.push(ss);
            const ha = { edge: S.edge, owner: w, other: S.other, side: V, route: cn, name: Xn, nameRect: ln, bounds: ss };
            let un = h.get(S.edge);
            un || (un = /* @__PURE__ */ new Map(), h.set(S.edge, un)), un.set(w, ha);
          }
        }
        u.set(w, { id: w, rect: ie, title: C, prefix: j, bounds: Xt(Ze) }), p(xt(w), w, k, fe, Q), m(w);
      }
  };
  return m(null), { aspect: n, levels: c, nodes: r, edgeLabels: s, rects: l, frames: u, parts: d, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const We = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Ki = 9, po = 12, qi = 9, mo = { probe: 6 }, dt = { node: 6, label: 3, glyph: qi }, go = { node: 10, edge: 6 };
function Up(t, e, n) {
  const r = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const s = oe.capRy;
      return {
        body: `M0 ${E(s)}A${E(e / 2)} ${E(s)} 0 0 1 ${E(e)} ${E(s)}V${E(n - s)}A${E(e / 2)} ${E(s)} 0 0 1 0 ${E(n - s)}Z`,
        detail: `M0 ${E(s)}A${E(e / 2)} ${E(s)} 0 0 0 ${E(e)} ${E(s)}`,
        status: { x: 2, y: s + 1 },
        mark: { x: 2, y: n - s - 1 },
        badge: { x: e, y: s },
        badgeAlign: "end",
        open: { x: e - 2, y: n - s - 1 },
        ring: r
      };
    }
    case "pipe": {
      const s = oe.pipeRx;
      return {
        body: `M${E(s)} 0H${E(e - s)}A${E(s)} ${E(n / 2)} 0 0 1 ${E(e - s)} ${E(n)}H${E(s)}A${E(s)} ${E(n / 2)} 0 0 1 ${E(s)} 0Z`,
        detail: `M${E(e - s)} 0A${E(s)} ${E(n / 2)} 0 0 0 ${E(e - s)} ${E(n)}`,
        status: { x: s * 0.7, y: 3 },
        mark: { x: s * 0.7, y: n - 3 },
        badge: { x: e - s * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - s * 0.4, y: n - 3 },
        ring: r
      };
    }
    case "person": {
      const s = Se, o = e / 2, i = `M${E(o + s.headR)} ${s.headCy}A${s.headR} ${s.headR} 0 1 1 ${E(o - s.headR)} ${s.headCy}A${s.headR} ${s.headR} 0 1 1 ${E(o + s.headR)} ${s.headCy}Z`, a = E(o - s.shoulderHalf), c = E(o + s.shoulderHalf), l = `M${a} ${s.shoulderBottom}V${s.curveY}C${a} ${s.curveCtrlY} ${E(o - s.curveCtrlX)} ${s.shoulderTop} ${E(o)} ${s.shoulderTop}C${E(o + s.curveCtrlX)} ${s.shoulderTop} ${c} ${s.curveCtrlY} ${c} ${s.curveY}V${s.shoulderBottom}Z`;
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
      const s = Oe, o = (n - s.base) * s.lobe, i = e - 2 * s.side, a = Math.max(2, Math.round(i / s.bumpWidth)), c = i / a;
      let l = `M${E(s.side)} ${E(n)}H${E(e - s.side)}A${E(o)} ${E(o)} 0 0 0 ${E(e - s.side)} ${E(s.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - s.side - (u + 1) * c;
        l += `A${E(c * s.bumpRadius)} ${E(c * s.bumpRadius)} 0 0 0 ${E(h)} ${E(s.base)}`;
      }
      return l += `A${E(o)} ${E(o)} 0 0 0 ${E(s.side)} ${E(n)}Z`, {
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
      const s = oe.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${E(e - s)}L${E(e)} ${E(s)}V${E(n - 4)}A4 4 0 0 1 ${E(e - 4)} ${E(n)}H4A4 4 0 0 1 0 ${E(n - 4)}Z`,
        detail: `M${E(e - s)} 0V${E(s)}H${E(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - s, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: r
      };
    }
    default:
      return { body: on(0, 0, e, n, Ki), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: r };
  }
}
function Gp(t, e) {
  const n = t.ring, r = n.x + n.width / 2, s = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${E(r)} ${E(s)}) scale(${E(o)} ${E(i)}) translate(${E(-r)} ${E(-s)})` };
}
class Wp {
  constructor(e, n, r, s, o, i, a, c) {
    this.id = r, this.rect = s, this.box = o, this.env = i, this.frame = a, this.paths = Up(o, s.width, s.height), this.dx = (s.width - o.width) / 2, this.dy = o.shape === "person" ? 0 : (s.height - o.height) / 2, this.local = a ? { x: a.rect.x - s.x, y: a.rect.y - s.y, width: a.rect.width, height: a.rect.height } : null, this.root = I(e, "g", { class: `rv-node rv-kind-${o.kind}`, "data-id": r, transform: rt(s.x, s.y) }, n);
    const l = I(e, "g", {}, this.root);
    this.rings = new Zi(e, l), this.fill = I(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = I(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = I(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = I(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: I(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? I(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = I(e, "line", { class: "rv-frame-rule" }, this.root)), o.glyph && (this.kind = sp(e, o.kind), this.root.appendChild(this.kind)), this.labelGroup = I(e, "g", {}, this.root), this.labels = [0, 1].map(() => new ft(e, this.labelGroup, "rv-label", N.label, i.measure)), a && (this.prefix = new ft(e, this.root, "rv-frame-prefix", N.frameTitle, i.measure)), this.subGroup = I(e, "g", {}, this.root);
    const u = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new ft(e, this.subGroup, u, o.subStyle, i.measure)), a && (this.open = op(e), this.root.appendChild(this.open), U(this.open, "transform", rt(this.paths.open.x, this.paths.open.y))), this.mark = new Rt(e, this.root, rn, (h, d) => ({ element: Dn(h, d), dots: [] })), a && (this.openMark = new Rt(e, this.root, rn, (h, d) => ({ element: Dn(h, d), dots: [] }))), this.status = new Rt(e, this.root, Jn, (h, d) => d === "idle" ? null : Ni(h, d)), this.badge = new Ci(e, this.root, i);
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
    return s === void 0 && (s = bt(e, n ? this.box.subStyle : N.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(r, s)), s;
  }
  textTop(e, n) {
    const r = Wi(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - r) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Te(0, n.x, e), y: Te(0, n.y, e), width: Te(this.rect.width, n.width, e), height: Te(this.rect.height, n.height, e) };
  }
  draw(e, n, r, s) {
    const o = e.visible * es(e);
    if (K(this.root, o), o <= 0) return;
    const i = this.local ? Ie(n) : 0, a = this.box, c = St(e.status, "off"), l = St(e.status, "error"), u = St(e.mark, "removed"), h = this.morphRect(i), d = on(h.x, h.y, h.width, h.height, Te(Ki, ke.radius, i));
    if (this.openFill) {
      U(this.openFill, "d", d);
      for (const q of this.outlines) q.open && U(q.open, "d", d);
    }
    const p = i > 0 ? 1 : 0;
    K(this.fill, (1 - c) * (1 - p)), this.openFill && K(this.openFill, p), U(this.hatch, "d", i > 0.5 ? d : this.paths.body), K(this.hatch, l), this.detail && K(this.detail, 1 - i), Mt(e.mark).forEach(([q, ie], fe) => {
      const Q = this.outlines[fe];
      if (Q) {
        if (Q.mark !== q) {
          Q.mark = q;
          const Ze = `rv-outline${q ? ` rv-m-${q}` : ""}`;
          U(Q.closed, "class", Ze), Q.open && U(Q.open, "class", Ze);
        }
        K(Q.closed, ie * (Q.open ? 1 - p : 1)), Q.open && K(Q.open, ie * p);
      }
    });
    const m = a.centred ? "middle" : "start";
    Mt(e.label).forEach(([q, ie], fe) => {
      const Q = this.labels[fe];
      Q && (Q.set(q, { x: 0, y: 0, anchor: m, width: a.textWidth, line: N.label.line }), Q.opacity(ie), Q.strike(u), Q.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${E(c * 100)}%, var(--rv-text))` : null));
    });
    const v = this.textTop(e.label.to, e.sublabel.to), x = a.textX + this.dx;
    let b = x, w = v, k = 1;
    const g = N.frameTitle.size / N.label.size, y = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * g, $ = this.local, P = $ ? $.y + ke.title / 2 : 0, j = $ ? $.x + ke.padX + ke.statusGap + ke.textGap : 0, W = s ? `${s}${Un}` : "", C = W ? this.env.measure.width(W, N.frameTitle) : 0;
    if ($ && this.frame) {
      const q = Math.max(1, this.lines(e.label.to, !1)), ie = j + C + (a.centred ? y / 2 : 0), fe = $.y + (this.frame.title - q * N.label.line * g) / 2;
      b = Te(x, ie, i), w = Te(v, fe, i), k = Te(1, g, i);
    }
    U(this.labelGroup, "transform", rt(b, w, k)), this.kind && (U(this.kind, "transform", rt(x - oe.glyph - oe.glyphGap, v + N.label.line / 2 - oe.glyph / 2)), K(this.kind, 1 - i));
    const D = v + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * N.label.line + oe.subGap);
    Mt(e.sublabel).forEach(([q, ie], fe) => {
      const Q = this.subs[fe];
      Q && (Q.set(q, { x, y: D, anchor: m, width: a.textWidth, line: a.subStyle.line }), Q.opacity(ie * (1 - i)));
    });
    const B = Ie(2 * i - 1);
    if (this.prefix && $ && (this.prefix.set(W || null, { x: h.x + (j - $.x), y: h.y + (ke.title - N.frameTitle.line) / 2, anchor: "start", width: 1e5, line: N.frameTitle.line }), this.prefix.opacity(B)), this.rule && this.frame) {
      const q = h.y + this.frame.title;
      U(this.rule, "x1", h.x), U(this.rule, "x2", h.x + h.width), U(this.rule, "y1", q), U(this.rule, "y2", q), K(this.rule, B);
    }
    const H = this.paths;
    this.open && K(this.open, 1 - i);
    const Y = $ ? { x: $.x + ke.padX + qi - 1, y: P } : H.status;
    this.status.draw(e.status, { x: Te(H.status.x, Y.x, i), y: Te(H.status.y, Y.y, i), scale: 1 }, r);
    const ne = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * k, me = a.centred ? b + ne / 2 : b + ne, $e = Ie(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: H.mark.x, y: H.mark.y, scale: 1 }, 0), K(this.mark.group, Ie(1 - 2 * i)), this.openMark.draw(e.mark, { x: me + ke.markGap, y: w + N.label.line * k / 2, scale: 1 }, 0), K(this.openMark.group, $e)) : (this.mark.draw(e.mark, { x: H.mark.x, y: H.mark.y, scale: 1 }, 0), K(this.mark.group, 1), this.openMark && K(this.openMark.group, 0));
    const _e = $ ? { x: $.x + $.width - ke.badgeInset, y: P } : H.badge;
    this.badge.draw(e.badge, { x: Te(H.badge.x, _e.x, i), y: Te(H.badge.y, _e.y, i), scale: 1, align: i > 0.5 ? "end" : H.badgeAlign }), this.rings.draw(e.pulses, (q) => i > 0 ? { d: on(h.x - q, h.y - q, h.width + 2 * q, h.height + 2 * q, ke.radius + q) } : Gp(H, q));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = Yn(e, this.env.measure), r = this.paths.badge;
    return { x: r.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + r.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - dt.glyph, y: this.rect.y + n.y - dt.glyph, width: 2 * dt.glyph, height: 2 * dt.glyph });
    return e;
  }
}
class Hp {
  constructor(e, n, r, s, o) {
    this.id = r, this.rects = s, this.root = I(e, "g", { class: "rv-group", "data-id": r }, n), this.parts = s.map((i) => {
      const a = new Zi(e, I(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: po };
      I(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: I(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new ft(e, this.root, "rv-group-label", N.groupLabel, o.measure));
      return { rect: i, outlines: l, labels: u, rings: a };
    }), this.mark = new Rt(e, this.root, rn, (i, a) => ({ element: Dn(i, a), dots: [] })), this.badge = new Ci(e, this.root, o);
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
    const n = e.visible * es(e);
    if (K(this.root, n), n <= 0) return;
    const r = St(e.mark, "removed");
    for (const i of this.parts) {
      Mt(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, U(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), K(h.el, l));
      }), Mt(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: i.rect.x + We.padX, y: i.rect.y + We.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * We.padX), line: N.groupLabel.line }), h.opacity(l), h.strike(r), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: on(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, po + c) }));
    }
    const s = this.rect, o = s.y + We.top + N.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: s.x + We.padX + this.titleWidth + We.markGap, y: o, scale: We.markScale }, 0), this.badge.draw(e.badge, { x: s.x + s.width - We.badgeInset, y: o, scale: 1, align: "end" });
  }
}
class Bp {
  constructor(e, n, r, s, o, i) {
    this.stub = r, this.line = new Li(e, n, r.edge, r.route, s, o, i, "rv-edge rv-stub"), this.name = new ft(e, this.line.extra, "rv-stub-name", en, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, r) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(r, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: en.line });
  }
}
class Vp {
  constructor(e, n, r) {
    this.env = r, this.root = I(e, "g", { class: "rv-packet" }, n), this.halo = I(e, "path", { class: "rv-packet-halo" }, this.root), this.shape = I(e, "path", { class: "rv-packet-shape" }, this.root), this.cross = I(e, "path", { class: "rv-packet-cross" }, this.root), this.text = I(e, "text", { "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, this.root);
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
    this.tone = e, this.label = n, U(this.root, "class", `rv-packet rv-packet-${e}`);
    const r = e === "error" ? Re.errorRoom : 0, s = Re.height, o = ts(n, e, this.env.measure);
    this.width = o;
    const i = o / 2, a = Re.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-s / 2}H${i - l}L${i} 0L${i - l} ${s / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : s / 2;
      c = on(-i, -(n === null ? a : s / 2), o, n === null ? 2 * a : s, l);
    }
    if (U(this.shape, "d", c), U(this.halo, "d", c), U(this.text, "x", r / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      U(this.cross, "d", `M${E(l - 2.6)} -2.6L${E(l + 2.6)} 2.6M${E(l + 2.6)} -2.6L${E(l - 2.6)} 2.6`), K(this.cross, 1);
    } else K(this.cross, 0);
  }
}
class Jp {
  constructor(e, n, r) {
    this.owner = r, this.root = I(e, "g", { class: "rv-level" }, n), this.groups = I(e, "g", {}, this.root), this.edges = I(e, "g", {}, this.root), this.nodes = I(e, "g", {}, this.root), this.frames = I(e, "g", {}, this.root), this.stubs = I(e, "g", {}, this.root), this.packets = I(e, "g", {}, this.root);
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
class Kp {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const r = n.document;
    this.model = e.model, this.aspect = ho(n.aspect), this.layout = Ji(e.model, n.measure, this.aspect), this.element = I(r, "g", { class: "rv-scene rv-flow" });
    const s = I(r, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = I(r, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, s), I(r, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = I(r, "g", { class: "rv-world" }, this.element), this.content = I(r, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${o})`);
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
    const s = this.env.document, o = new Jp(s, this.content, e);
    this.levels.set(e, o);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of r.groups) {
      const l = this.layout.rects.get(c), u = this.layout.parts.get(c) ?? (l ? [l] : []);
      u.length > 0 && this.groups.set(c, new Hp(s, o.groups, c, u, this.env));
    }
    for (const c of r.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Li(s, o.edges, c, hp(l, i.x, i.y), h, d, this.env));
      const p = this.layout.stubs.get(c);
      if (p) {
        const m = /* @__PURE__ */ new Map();
        for (const [v, x] of p) m.set(v, new Bp(s, o.stubs, x, h, d, this.env));
        this.stubs.set(c, m);
      }
    }
    const a = [];
    for (const c of r.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new Wp(s, h ? o.frames : o.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return ho(e) === this.aspect;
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
    const s = nt(n.lasting);
    if (r.type === "node") {
      if (e === s) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? kt(a, go.node) : void 0;
    }
    if (r.type === "group") return this.layout.rects.get(e);
    if (s !== null && Yt(this.model, e, n.lasting)) return this.stubs.get(e)?.get(s)?.stub.bounds;
    const o = this.edges.get(e);
    if (!o) return;
    const i = o.labelRect(n.objects.get(e)?.status);
    return kt(Xt([...o.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), go.edge);
  }
  bounds(e, n) {
    const r = this.state(n.step);
    if (e.kind === "all") {
      const i = nt(r.lasting);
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
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Xt(s), scale: 1 };
  }
  anchor(e, n) {
    const r = this.model.get(e);
    if (!r) return;
    const s = this.state(n.step), o = nt(s.lasting);
    if (r.type === "edge") {
      if (o !== null && Yt(this.model, e, s.lasting)) {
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
    const r = this.state(e), s = nt(r.lasting), o = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!r.drawn.has(c)) continue;
      const u = r.objects.get(c);
      if (c === s && l.frame) {
        o.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      o.push(kt(l.rect, dt.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && o.push(kt(h, 2)), o.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      r.drawn.has(c) && o.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!r.drawn.has(c)) continue;
      const u = r.objects.get(c)?.status;
      if (s !== null && Yt(this.model, c, r.lasting)) {
        const d = this.stubs.get(c)?.get(s);
        if (!d) continue;
        const p = d.line.labelRect(u);
        p && o.push(kt(p, dt.label)), o.push(kt(d.stub.nameRect, dt.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && o.push(kt(h, dt.label)), i.push(l.geometry.samples.filter((d, p, m) => p % 4 === 0 || p === m.length - 1));
    }
    for (const c of r.moment.packets) {
      const l = ts(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let p = h.lo; p <= h.hi + 0.01; p += d) {
            const m = h.line.at(h.line.length > 0 ? p / h.line.length : 0).point;
            o.push({ x: m.x - l / 2, y: m.y - Re.height / 2, width: l, height: Re.height });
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
    const c = Re.height;
    for (const u of r) {
      const h = u.edge === null ? void 0 : this.edges.get(u.edge);
      if (!h)
        return this.tracks.set(o, null), null;
      const d = u.forward ? h.geometry.samples : [...h.geometry.samples].reverse(), p = new Ai(d), m = p.length, v = (k, g) => {
        const y = p.at(k / Math.max(1, m)).point, $ = p.at(g / Math.max(1, m)).point, P = Math.hypot($.x - y.x, $.y - y.y) || 1;
        return { x: ($.x - y.x) / P, y: ($.y - y.y) / P };
      }, x = (k) => Math.abs(k.x) * (s / 2) + Math.abs(k.y) * (c / 2) + Re.clear;
      let b = x(v(0, Math.min(m, mo.probe))), w = m - x(v(m, Math.max(0, m - mo.probe)));
      w < b && (b = m / 2, w = m / 2), i.push({ line: p, lo: b, hi: w, start: a }), a += w - b;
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
    return this.model.ancestors(e).map((r) => n.objects.get(r)?.label.to ?? this.model.get(r)?.label ?? r).join(Un);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, U(this.pattern, "patternTransform", `scale(${E(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
      s !== null && U(o.root, "visibility", (e.open.get(s) ?? 0) > 0 ? null : "hidden");
    const r = /* @__PURE__ */ new Set();
    for (const s of e.packets) {
      const o = this.levels.get(s.level);
      if (!o) continue;
      let i = o.packetViews.get(s.key);
      i || (i = new Vp(this.env.document, o.packets, this.env), o.packetViews.set(s.key, i)), i.setup(s.tone, s.label);
      const a = this.trackFor(e.step, s.key, s.hops, i.width), c = a ? this.placePacket(a, s) : null;
      c && (U(i.root, "transform", rt(c.point.x, c.point.y)), K(i.root, c.opacity), r.add(i));
    }
    for (const s of this.levels.values()) for (const o of s.packetViews.values()) r.has(o) || K(o.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class qp {
  constructor(e) {
    this.scene = e, this.model = new Qr(e), this.machine = new Ei(this.model.index, e.steps, Pi(this.model));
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
    return e < 0 ? Xs(this.model, this.machine, -1, 0, s, !1) : Yf(this.model, this.machine, e, n, r, s);
  }
  leaving(e, n, r) {
    return Xs(this.model, this.machine, e, n, r, !0);
  }
  createView(e) {
    return new Kp(this, e);
  }
}
const we = {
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
function Yi(t) {
  return Math.max(we.titleMin, Math.min(we.titleMax, t * we.titleShare - we.titleX));
}
function Yp(t, e, n) {
  return bt(t, N.title, Yi(e), n).length * N.title.line;
}
function Xi(t, e, n) {
  let r = 0;
  for (const s of t) r = Math.max(r, Yp(s, e, n));
  return r > 0 ? Math.max(0, we.titleY + r + we.titleGap - Ae.pad / 2) : 0;
}
const Ht = /* @__PURE__ */ new Map(), Xp = 64;
function Qp(t) {
  const e = JSON.stringify(t), n = Ht.get(e);
  if (n) return n;
  const r = em(t);
  if (Ht.size >= Xp) {
    const s = Ht.keys().next().value;
    s !== void 0 && Ht.delete(s);
  }
  return Ht.set(e, r), r;
}
function vo(t, e, n) {
  const r = Ae.minText / Hi;
  return {
    width: (t * r + 2 * Ae.pad) / Ae.width * Xe.width,
    height: (e * r + 2 * Ae.pad + n) / Ae.height * Xe.height
  };
}
function em(t) {
  const e = new Qr(t), n = Ji(e, Or, Ir), r = Xi(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), Ae.width, Or), s = (d) => Math.max(d.width / Xe.width, d.height / Xe.height);
  let o = vo(n.top.width, n.top.height, r), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const p of [...e.ancestors(d.open), d.open]) a.add(p);
  for (const d of a) {
    const p = n.frames.get(d);
    if (!p) continue;
    const m = vo(p.bounds.width, p.bounds.height, r);
    s(m) > s(o) && (o = m, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, p) => p.length - d.length || d.localeCompare(p)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${Ue(c)})` : "", h = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: o.width,
    height: o.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${h}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function an(t) {
  const e = {};
  for (const [n, r] of Object.entries(t)) r !== void 0 && (e[n] = r);
  return e;
}
function tm(t) {
  return an({ ...t, id: t.id ?? pf(t.from, t.to), style: t.style ?? "sync" });
}
function nm(t) {
  return an({ ...t });
}
function rm(t) {
  const { inside: e, ...n } = t, r = an({ ...n });
  return e && (r.inside = Qi(e)), r;
}
function Qi(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(rm),
    edges: (t.edges ?? []).map(tm),
    groups: (t.groups ?? []).map(nm)
  };
}
function sm(t) {
  const { send: e, ...n } = t, r = an({ ...n });
  return e && (r.send = e.map((s) => an({ ...s, tone: s.tone ?? "request" }))), r;
}
function om(t) {
  const e = Qi(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(sm)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const im = [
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
], am = ["sync", "async", "data"], ea = ["right", "down"], cm = ["request", "response", "event", "data", "error"], ta = qe({
  id: Dt.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: He,
  to: He,
  label: Kn.optional(),
  style: it(am).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Vn().optional(),
  ...Yr
}), na = qe({
  id: Dt,
  label: Kn,
  hidden: Vn().optional(),
  ...Yr
}), ra = qe({
  id: Dt,
  kind: it(im),
  label: Kn,
  sublabel: _i.optional(),
  group: Dt.optional().describe("Id of a group on the same level"),
  hidden: Vn().optional(),
  get inside() {
    return lm.optional();
  },
  ...Yr
}), lm = qe({
  direction: it(ea).optional(),
  get nodes() {
    return xe(ra).min(1).max(L.nodesPerLevel.hard);
  },
  edges: xe(ta).max(L.edgesPerLevel.hard).optional(),
  groups: xe(na).max(L.groupsPerLevel.hard).optional()
}), um = qe({
  path: xe(He).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ke().min(1).max(L.packetLabel.hard).optional(),
  tone: it(cm).optional(),
  with: Lt("previous").optional().describe("Start together with the packet before it")
}), hm = {
  direction: it(ea).optional(),
  nodes: xe(ra).min(1).max(L.nodesPerLevel.hard),
  edges: xe(ta).max(L.edgesPerLevel.hard).optional(),
  groups: xe(na).max(L.groupsPerLevel.hard).optional()
}, dm = {
  send: xe(um).max(L.packetsPerStep.hard).optional(),
  open: Ke().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, fm = Qd("flow", hm, dm), pm = 3, mm = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${pm * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${N.packet.size}px; font-weight: ${N.packet.weight}; }
`, gm = uf({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: fm,
  css: mm,
  normalise: om,
  check: (t, e, n) => {
    qf(t, e, n);
  },
  size: (t) => Qp(t),
  engine: (t) => new qp(t)
}), vm = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: gm
}, Symbol.toStringTag, { value: "Module" })), Ot = new Map(Object.values(vm).map((t) => [t.name, t])), ns = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function bm(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function bo(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Sn() {
  return [.../* @__PURE__ */ new Set([...Ot.keys(), ...ns])];
}
function sa(t, e, n) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const r = t, s = r.template;
  if (s === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${Ue(Sn())}.`);
    return;
  }
  if (typeof s != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${Ue(Sn())}.`);
    return;
  }
  !n && r.version === void 0 && e.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const o = Ot.get(s);
  if (o) {
    const a = e.errors.length, c = o.validate(t, { sink: e, inDeck: n });
    return c && e.errors.length === a ? c : void 0;
  }
  if (ns.includes(s)) {
    e.warn(
      ["template"],
      `The template ${Z(s)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Ue([...Ot.keys()])}.`
    );
    const a = Gs.safeParse(t);
    if (!a.success) {
      qn(a.error.issues, Gs, t, e);
      return;
    }
    return { ...a.data, version: 1 };
  }
  const i = vt(s, Sn());
  e.error(["template"], `Unknown template ${Z(s)}.`, `${i ? `${i} ` : ""}Templates: ${Ue(Sn())}.`);
}
function ym(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function wm(t, e) {
  const n = Us.safeParse(t);
  if (!n.success && (qn(n.error.issues, Us, t, e), !Array.isArray(t.scenes)))
    return;
  const r = Array.isArray(t.scenes) ? t.scenes : [];
  r.length > L.scenesRecommended && e.warn(["scenes"], `The deck has ${String(r.length)} scenes; up to ${String(L.scenesRecommended)} reads best.`);
  const s = /* @__PURE__ */ new Map(), o = [];
  if (r.forEach((i, a) => {
    const c = e.child(["scenes", a]);
    if (typeof i == "object" && i !== null && !Array.isArray(i)) {
      const u = i.id;
      if (u === void 0)
        c.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof u == "string") {
        const h = s.get(u);
        h !== void 0 ? c.error(["id"], `The scene id ${Z(u)} is already used by scenes[${String(h)}].`, "Scene ids are unique within a deck.") : s.set(u, a);
      }
    }
    const l = sa(i, c, !0);
    l && o.push(ym(l));
  }), !(e.failed || !n.success))
    return { version: 1, title: n.data.title, scenes: o };
}
function oa(t) {
  const e = new jr();
  let n;
  try {
    bm(t) ? n = wm(t, e) : n = sa(t, e, !1);
  } catch (r) {
    e.error([], `The visuals library failed while checking this input (${r instanceof Error ? r.message : String(r)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), n = void 0;
  }
  return !n || e.failed ? (e.errors.length === 0 && e.error([], "The input is not a valid scene or deck."), { ok: !1, issues: e.errors, warnings: e.warnings }) : { ok: !0, value: n, warnings: e.warnings };
}
const Tt = "http://www.w3.org/2000/svg";
class km {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = Zr();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: pe.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: Be(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, r, s) {
    if (e < 0) return this.base([]);
    const o = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = tn(n, s);
    i !== void 0 && a > 0 && o.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = st(r.byId.get("title"), n);
    return c !== void 0 && l > 0 && o.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(o);
  }
  leaving(e, n, r) {
    const s = this.scene.steps[e]?.title, o = tn(n, r);
    return this.base(s !== void 0 && o > 0 ? [{ key: `title:${String(e)}`, step: e, text: s, opacity: o }] : []);
  }
  createView(e) {
    return new xm(this.scene, e);
  }
}
const It = { x: 0, y: 0, width: 420, height: 160 };
class xm {
  element;
  world;
  content;
  constructor(e, n) {
    const r = n.document;
    this.element = r.createElementNS(Tt, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = r.createElementNS(Tt, "g"), this.element.appendChild(this.world), this.content = r.createElementNS(Tt, "g"), this.world.appendChild(this.content);
    const s = r.createElementNS(Tt, "rect");
    s.setAttribute("x", "0"), s.setAttribute("y", "0"), s.setAttribute("width", String(It.width)), s.setAttribute("height", String(It.height)), s.setAttribute("rx", "14"), s.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(s);
    const o = r.createElementNS(Tt, "text");
    o.setAttribute("x", String(It.width / 2)), o.setAttribute("y", "70"), o.setAttribute("class", "rv-placeholder-title"), o.textContent = e.title, this.content.appendChild(o);
    const i = r.createElementNS(Tt, "text");
    i.setAttribute("x", String(It.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...It }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...It }], lines: [] };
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
class ia {
  constructor(e) {
    this.value = e, this.isDeck = bo(e);
    const n = bo(e) ? e.scenes : [e];
    this.title = e.title;
    let r = 0;
    n.forEach((s, o) => {
      const i = Ot.get(s.template), a = i ? i.engine(s) : new km(s), c = { index: o, scene: s, engine: a, first: r };
      this.scenes.push(c);
      for (let l = 0; l < a.stepCount; l++) this.flat.push({ index: r + l, scene: c, step: l });
      r += a.stepCount;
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
    return n && (s.retiming = n), So(this.seeds(e), s);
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
function aa(t) {
  const e = oa(t);
  if (!e.ok) throw new _o(e.issues, e.warnings);
  return new ia(e.value);
}
function Um(t) {
  const e = aa(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const $m = `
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
  font-family: ${zr};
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
.rv-root svg.rv-svg { position: absolute; inset: 0; display: block; width: 100%; height: 100%; overflow: hidden; }
.rv-root text { font-family: ${zr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Ri}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${N.frameTitle.size}px; font-weight: ${N.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${N.stubName.size}px; font-weight: ${N.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${N.label.size}px; font-weight: ${N.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${N.sublabel.size}px; font-weight: ${N.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${N.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${N.groupLabel.size}px; font-weight: ${N.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${N.edgeLabel.size}px; font-weight: ${N.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${N.badge.size}px; font-weight: ${N.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${N.title.size}px; font-weight: ${N.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${N.callout.size}px; font-weight: ${N.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function _m(t) {
  return $m.replace(/PREFIX/g, t);
}
const ca = {
  maxScale: Ae.maxScale,
  pad: Ae.pad
};
function la(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function ur(t, e) {
  const n = t.rect, r = Math.max(1, e.width - 2 * e.pad), s = Math.max(1, e.height - e.top - 2 * e.pad), o = r / Math.max(1, n.width), i = s / Math.max(1, n.height), a = ca.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(o, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Sm(t, e, n, r) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const s = la(r), o = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: o };
  const a = s.x + e.zoom * (t.cx - e.cx) / (1 - i), c = s.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - s.x) / t.zoom + t.cx, u = (c - s.y) / t.zoom + t.cy;
  return { cx: l - (a - s.x) / o, cy: u - (c - s.y) / o, zoom: o };
}
function Ar(t, e) {
  const n = la(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function hr(t, e, n, r) {
  const s = Ar(t, e);
  return { x: s.x + n * s.scale, y: s.y + r * s.scale };
}
const Ce = {
  rings: [0, 22, 52, 96, 150],
  angles: [90, 270, 0, 180, 45, 135, 315, 225, 60, 120, 300, 240, 30, 150, 330, 210],
  grid: 32,
  order: 2,
  hard: 1e6,
  line: 900,
  length: 2
};
class Mm {
  constructor(e, n, r) {
    this.doc = e, this.measure = r, this.root = I(e, "g", { class: "rv-hud" }, n), this.noteLayer = I(e, "g", {}, this.root), this.titleLayer = I(e, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(e, n) {
    const r = /* @__PURE__ */ new Set(), s = Yi(n);
    for (const o of e) {
      r.add(o.key);
      let i = this.titles.get(o.key);
      if (!i) {
        const a = I(this.doc, "g", {}, this.titleLayer), c = I(this.doc, "rect", { class: "rv-title-rule", x: we.titleX, y: we.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new ft(this.doc, a, "rv-title-text", N.title, this.measure) }, this.titles.set(o.key, i);
      }
      i.text.set(o.text, { x: we.titleX + 13, y: we.titleY, anchor: "start", width: s, line: N.title.line }), U(i.rule, "height", Math.max(1, i.text.lineCount()) * N.title.line - 4), K(i.root, o.opacity);
    }
    for (const [o, i] of this.titles)
      r.has(o) || (i.root.remove(), this.titles.delete(o));
  }
  noteSize(e) {
    const n = bt(e, N.callout, we.noteMax, this.measure);
    let r = 0;
    for (const s of n) r = Math.max(r, this.measure.width(s, N.callout));
    return { width: Math.ceil(r) + 2 * we.notePadX, height: n.length * N.callout.line + 2 * we.notePadY, lines: n };
  }
  place(e, n, r, s, o) {
    const i = this.noteSize(e), a = i.width, c = i.height, l = n.x + n.width / 2, u = n.y + n.height / 2, h = (k) => Math.max(o.x, Math.min(o.x + o.width - a, k)), d = (k) => Math.max(o.y, Math.min(o.y + o.height - c, k)), p = [];
    for (const k of Ce.rings) {
      const g = we.noteGap + k;
      for (const y of Ce.angles) {
        const $ = Math.cos(y * Math.PI / 180), P = -Math.sin(y * Math.PI / 180), j = Math.min(
          Math.abs($) > 1e-6 ? (n.width / 2 + g + a / 2) / Math.abs($) : 1 / 0,
          Math.abs(P) > 1e-6 ? (n.height / 2 + g + c / 2) / Math.abs(P) : 1 / 0
        );
        p.push([h(l + $ * j - a / 2), d(u + P * j - c / 2)]);
      }
    }
    for (let k = o.y; k <= o.y + o.height - c; k += Ce.grid)
      for (let g = o.x; g <= o.x + o.width - a; g += Ce.grid) p.push([g, k]);
    const m = (k) => bn(k, n) >= 0.5 * Math.min(k.width * k.height, n.width * n.height), v = r.rects.filter((k) => !m(k)), x = [];
    for (const k of r.lines)
      for (let g = 0; g + 1 < k.length; g++) {
        const y = k[g], $ = k[g + 1];
        x.push([y.x, y.y, $.x, $.y]);
      }
    let b = p[0] ?? [l, u], w = 1 / 0;
    return p.forEach(([k, g], y) => {
      const $ = { x: k, y: g, width: a, height: c }, P = Math.max(k, Math.min(l, k + a)), j = Math.max(g, Math.min(u, g + c)), W = Math.max(n.x, Math.min(P, n.x + n.width)), C = Math.max(n.y, Math.min(j, n.y + n.height));
      let D = y * Ce.order + Math.hypot(P - W, j - C) * Ce.length;
      bn($, n) > 0 && (D += Ce.hard);
      for (const B of s) {
        if (D >= w) return;
        bn($, B.bubble) > 0 && (D += Ce.hard), wn(P, j, W, C, B.bubble) && (D += Ce.hard);
        const [H, Y, ne, me] = B.leader;
        wn(H, Y, ne, me, $) && (D += Ce.hard);
      }
      for (const B of v) {
        if (D >= w) return;
        bn($, B) > 0 && (D += Ce.hard), wn(P, j, W, C, B) && (D += Ce.hard);
      }
      for (const [B, H, Y, ne] of x) {
        if (D >= w) return;
        wn(B, H, Y, ne, $) && (D += Ce.line);
      }
      D < w && (w = D, b = [k, g]);
    }), { dx: b[0] - l, dy: b[1] - u, width: a, height: c };
  }
  leader(e, n) {
    const r = e.x + e.width / 2, s = e.y + e.height / 2, o = r + n.dx, i = s + n.dy, a = Math.max(o, Math.min(r, o + n.width)), c = Math.max(i, Math.min(s, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), u = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, u];
  }
  drawNote(e, n, r) {
    let s = this.notes.get(e.key);
    if (!s) {
      const p = I(this.doc, "g", { class: "rv-note" });
      let m = null;
      for (const [w, k] of this.notes) yo(w, e.key) > 0 && (m === null || yo(w, this.keyOf(m)) < 0) && (m = k.root);
      this.noteLayer.insertBefore(p, m);
      const v = I(this.doc, "line", { class: "rv-note-leader" }, p), x = I(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, p), b = I(this.doc, "rect", { class: "rv-note-box", rx: 8 }, p);
      s = { root: p, box: b, leader: v, dot: x, text: new ft(this.doc, p, "rv-note-text", N.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, s);
    }
    const o = n.x + n.width / 2, i = n.y + n.height / 2, a = o + r.dx, c = i + r.dy;
    U(s.box, "x", a), U(s.box, "y", c), U(s.box, "width", r.width), U(s.box, "height", r.height), s.text.set(e.text, { x: a + we.notePadX, y: c + we.notePadY, anchor: "start", width: we.noteMax + 1, line: N.callout.line });
    const l = Math.max(a, Math.min(o, a + r.width)), u = Math.max(c, Math.min(i, c + r.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return U(s.leader, "x1", l), U(s.leader, "y1", u), U(s.leader, "x2", h), U(s.leader, "y2", d), U(s.dot, "cx", h), U(s.dot, "cy", d), K(s.root, e.opacity), { x: a, y: c, width: r.width, height: r.height };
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
function yo(t, e) {
  const n = t.split(":").map((s) => /^\d+$/.test(s) ? Number(s) : s), r = e.split(":").map((s) => /^\d+$/.test(s) ? Number(s) : s);
  for (let s = 0; s < Math.max(n.length, r.length); s++) {
    const o = n[s], i = r[s];
    if (o !== i)
      return o === void 0 ? -1 : i === void 0 ? 1 : typeof o == "number" && typeof i == "number" ? o - i : String(o) < String(i) ? -1 : 1;
  }
  return 0;
}
function ua(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: up(t),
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
const zm = ["light", "dark", "auto"], Om = ["full", "reduced", "auto"], wo = ["step", "error", "select", "interact"], ko = So([]);
let Em = 0;
const Pm = 16 / 9;
class rs {
  constructor(e, n, r, s, o) {
    this.host = e, this.program = o ?? aa(r);
    const i = s.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = xo(s.theme ?? "auto"), this.motionSetting = $o(s.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Em)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [_m(this.prefix), ...[...Ot.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(ji, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = I(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Mm(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = ko;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Pm;
  }
  createView(e) {
    const n = this.root.ownerDocument, r = this.views.get(e.index), s = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    U(s.element, "visibility", "hidden"), r ? (r.view.element.replaceWith(s.element), r.view.destroy()) : this.stage.appendChild(s.element), this.views.set(e.index, { view: s, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : ko, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.running = !1, this.lastTime = null;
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
    this.guard(), this.themeSetting = xo(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = $o(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !wo.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${wo.join(", ")}.`);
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
    r && (r.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < this.timeline.runEnd || n) && this.invalidate();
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
    return n === void 0 && (n = Xi(e.scene.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: ca.pad };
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
    const s = e >= 0 ? this.program.at(e).step : -1, o = n.engine.frame(s, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(r.view, o, s, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, u = l ? st(c, this.t) : 1, h = [...o.common.titles], d = [], p = l ? this.program.sceneOf(e - 1) : null;
    for (const [m, v] of this.views)
      m !== n.index && m !== p?.index && U(v.view.element, "visibility", "hidden");
    if (p && p.index !== n.index) {
      const m = this.views.get(p.index);
      if (m) {
        const v = this.program.at(e - 1).step, x = p.engine.leaving(v, this.t, this.motion), b = this.viewport(p), w = ur(m.view.bounds(x.common.camera.to, { step: v, frame: x }), b);
        this.place(m, w, 1, b), U(m.view.element, "visibility", null), K(m.view.element, 1 - u), m.view.draw(x, { zoom: w.zoom, fromZoom: w.zoom, toZoom: w.zoom, p: 1 }), h.push(...x.common.titles.map((k) => ({ ...k, opacity: k.opacity * (1 - u) })));
        for (const k of x.common.callouts) d.push({ frame: { ...k, opacity: k.opacity * (1 - u) }, placed: m, at: { step: v, frame: x }, camera: w, target: w, viewport: b });
      }
    }
    this.place(r, a.view, o.common.camera.fade, i), U(r.view.element, "visibility", null), K(r.view.element, u), r.view.draw(o, { zoom: a.view.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: o.common.camera.p }), this.crossFade(r, a.from, o.common.camera.fade, i), this.hud.drawTitles(h, this.width);
    for (const m of o.common.callouts) {
      const v = m.step === s ? a.to : a.from;
      d.push({ frame: m, placed: r, at: { step: s, frame: o }, camera: a.view, target: v, viewport: i });
    }
    return this.drawNotes(d), o.loops === !0;
  }
  cameraFor(e, n, r, s) {
    const o = n.common.camera, i = ur(e.bounds(o.from, { step: r - 1, frame: n }), s), a = ur(e.bounds(o.to, { step: r, frame: n }), s);
    return { view: Sm(i, a, o.p, s), from: i, to: a };
  }
  place(e, n, r, s) {
    const o = Ar(n, s);
    U(e.view.world, "transform", rt(o.x, o.y, o.scale)), K(e.view.world, Math.min(1, Math.max(0, r))), r >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
  }
  crossFade(e, n, r, s) {
    if (r >= 1) return;
    const o = e.view.content.cloneNode(!0), i = Ar(n, s), a = I(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: rt(i.x, i.y, i.scale) });
    K(a, 1 - r), a.appendChild(o), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, r, s) {
    const o = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(o);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(o, a);
    const l = (n >= 0 ? e.scene.scene.steps[n] : void 0)?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (b) => {
      const w = hr(r, s, b.x, b.y);
      return { x: w.x, y: w.y, width: b.width * r.zoom, height: b.height * r.zoom };
    }, p = u.obstacles(n), m = {
      rects: p.rects.map(d),
      lines: p.lines.map((b) => b.map((w) => hr(r, s, w.x, w.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && m.rects.push({ x: 0, y: 0, width: Math.min(this.width, we.titleMax + 40), height: we.titleY + 44 });
    const v = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, x = [];
    return l.forEach((b, w) => {
      const k = u.anchor(b.at, h);
      if (!k) return;
      const g = d(k), y = this.hud.place(b.text, g, m, x, v);
      x.push({ bubble: { x: g.x + g.width / 2 + y.dx, y: g.y + g.height / 2 + y.dy, width: y.width, height: y.height }, leader: this.hud.leader(g, y) }), a.set(`callout:${String(n)}:${String(w)}`, y);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const r of e) {
      const s = this.placementsFor(r.placed, r.frame.step, r.target, r.viewport).get(r.frame.key), o = r.placed.view.anchor(r.frame.at, r.at);
      if (!s || !o) continue;
      const i = hr(r.camera, r.viewport, o.x, o.y);
      this.hud.drawNote(r.frame, { x: i.x, y: i.y, width: o.width * r.camera.zoom, height: o.height * r.camera.zoom }, s), n.add(r.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function xo(t) {
  if (!zm.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function $o(t) {
  if (!Om.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Tm(t, e, n, r) {
  if (!(t instanceof rs)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, r);
}
function Im(t, e, n, r = {}) {
  return new rs(t, e, n, r, new ia(n));
}
function Am(t, e, n, r = {}) {
  return new rs(t, e, n, r);
}
function Gm(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Am(ua(t.ownerDocument), t, e, n);
}
const Rm = 900;
function dr(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function fr() {
  return [...Ot.keys()];
}
function jm(t) {
  const e = [];
  if (!dr(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Ue(fr())}.` });
  else if (!Ot.has(n)) {
    const r = ns.includes(n), s = r ? void 0 : vt(n, fr());
    e.push({
      path: "template",
      message: r ? `The template ${Z(n)} is not drawn by this build of the library.` : `Unknown template ${Z(n)}.`,
      hint: `${s ? `${s} ` : ""}This build draws: ${Ue(fr())}.`
    });
  }
  if (!dr(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const r of ["template", "steps"])
      r in t.data && e.push({ path: `data.${r}`, message: `"${r}" belongs beside "data", not inside it.`, hint: `Move "${r}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const r of Object.keys(t))
    Nm.has(r) || e.push({ path: Rr([r]), message: `A visual has no field ${Z(r)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${Z(r)} into "data" if it belongs to the scene, or remove it.` });
  return dr(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Zm(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Cm = /* @__PURE__ */ new Set(["template", "steps"]), Nm = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function Lm(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", r = e?.[2] ?? "";
  return Cm.has(n) ? t : n === "" ? `data${t}` : `data.${n}${r}`;
}
function pr(t) {
  return t.map((e) => ({ ...e, path: Lm(e.path) }));
}
function Dm(t) {
  const e = jm(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = oa(Zm(t));
  return n.ok ? { ok: !0, value: n.value, warnings: pr(n.warnings) } : { ok: !1, issues: pr(n.issues), warnings: pr(n.warnings) };
}
function Fm(t, e, n, r) {
  const s = Dm(n);
  if (!s.ok) throw new _o(s.issues, s.warnings);
  const o = r.theme, i = Im(t, e, s.value, { theme: o, step: -1 }), a = r.fullLength === !0 ? null : Rm;
  return {
    viz: i,
    goTo(c, l) {
      Tm(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function Wm(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return Fm(ua(t.ownerDocument), t, e, n);
}
export {
  _o as VizValidationError,
  Gm as createViz,
  Um as listSteps,
  Wm as mount,
  oa as validateScene,
  Dm as validateVisual
};
