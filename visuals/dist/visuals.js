const gc = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function rn(t) {
  let e = "";
  for (const n of t)
    typeof n == "number" ? e += `[${n}]` : gc.test(n) ? e += e === "" ? n : `.${n}` : e += `[${JSON.stringify(n)}]`;
  return e;
}
class mr {
  errors;
  warnings;
  prefix;
  constructor(e = [], n = [], s = []) {
    this.prefix = e, this.errors = n, this.warnings = s;
  }
  error(e, n, s) {
    this.errors.push(Ur([...this.prefix, ...e], n, s));
  }
  warn(e, n, s) {
    this.warnings.push(Ur([...this.prefix, ...e], n, s));
  }
  child(e) {
    return new mr([...this.prefix, ...e], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function Ur(t, e, n) {
  const s = { path: rn(t), message: e };
  return n !== void 0 && (s.hint = n), s;
}
class vi extends Error {
  issues;
  warnings;
  constructor(e, n = []) {
    const s = e[0], r = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", o = e.length > 1 ? ` (and ${e.length - 1} more)` : "";
    super(`Invalid visual. ${r}${o}`), this.name = "VizValidationError", this.issues = e, this.warnings = n;
  }
}
function bc(t, e) {
  if (t.kind !== e.kind) return !1;
  if (t.kind === "open" && e.kind === "open") return t.id === e.id;
  if (t.kind === "ids" && e.kind === "ids") {
    const n = new Set(t.ids), s = new Set(e.ids);
    if (n.size !== s.size) return !1;
    for (const r of n) if (!s.has(r)) return !1;
    return !0;
  }
  return !0;
}
function Ce(t) {
  return t > 0 ? t >= 1 ? 1 : t : 0;
}
function Pe(t, e, n) {
  return t + (e - t) * n;
}
function He(t, e, n) {
  return { from: t, to: e, p: t === e ? 1 : n };
}
const vc = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], yc = ["insert", "update", "delete", "addColumn", "removeColumn"], ge = {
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
function gr(t = []) {
  const e = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of vc) e.set(s, n++);
  for (const s of t) e.has(s) || e.set(s, n++);
  for (const s of yc) e.set(s, n);
  return n++, e.set("scene", n), e;
}
const wc = gr();
function yi(t, e = {}) {
  const n = e.retiming ?? /* @__PURE__ */ new Map(), s = e.motion ?? "full", r = e.kinds ?? wc, o = t.some((v) => v.timing.at === "lead") ? ge.lead : 0, i = t.some((v) => v.kind === "appear") ? o + ge.main : o, a = /* @__PURE__ */ new Map();
  let c = i, l = i, u = i, h = !0;
  for (const v of t) {
    const x = v.timing;
    switch (x.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: ge.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: o, duration: x.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: i, duration: x.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: i, duration: x.segments.reduce(($, O) => $ + O.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: c, duration: x.duration }), c += x.duration;
        break;
      case "packet":
        !h && !x.withPrevious && (l = u), h = !1, a.set(v.id, { seed: v, start: l, duration: x.duration }), u = Math.max(u, l + x.duration);
        break;
    }
  }
  for (const [v, x] of n) {
    const $ = a.get(v);
    $ && ($.start = x);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, x) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, x));
  };
  for (const v of a.values()) {
    const x = v.seed.timing;
    if (x.at === "packet" && f(x.arrives, v.start + v.duration), x.at === "mover") {
      let $ = v.start;
      for (const O of x.segments) {
        $ += O.duration;
        for (const S of O.arrives) f(S, $);
      }
      f(x.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const x = v.seed.waitFor;
    if (x === void 0) continue;
    const $ = d.get(x);
    $ !== void 0 && (p.add(v.seed.id), v.duration = ge.wait, n.has(v.seed.id) || (v.start = $));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = o), v.duration = ge.reduced;
  const m = (v) => r.get(v.kind) ?? 1e3, y = [...a.values()].sort((v, x) => v.start - x.start || m(v.seed) - m(x.seed) || v.seed.stepOrder - x.seed.stepOrder || v.seed.sceneOrder - x.seed.sceneOrder || xc(v.seed.id, x.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, w = 1 / 0, k = -1 / 0;
  for (const v of y)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (w = Math.min(w, v.start), k = Math.max(k, v.start + v.duration));
  return {
    motion: s,
    actions: y,
    byId: new Map(y.map((v) => [v.id, v])),
    runEnd: b,
    t0: o,
    t1: i,
    waiting: p,
    packetSpan: w === 1 / 0 ? null : { p0: w, p1: k }
  };
}
function xc(t, e) {
  return t < e ? -1 : t > e ? 1 : 0;
}
function st(t, e) {
  return t ? t.duration <= 0 ? e >= t.start ? 1 : 0 : Ce((e - t.start) / t.duration) : 1;
}
function kc(t, e, n) {
  const s = t.runEnd, r = e.start + e.duration;
  if (n < s || t.packetSpan === null)
    return n >= e.start && n < r ? (n - e.start) / e.duration : null;
  const { p0: o, p1: i } = t.packetSpan, a = s + ge.pause;
  if (n < a) return null;
  const c = i - o + ge.pause, l = Math.floor((n - a) / c), u = n - (a + l * c), h = e.start - o;
  return u >= h && u < h + e.duration ? (u - h) / e.duration : null;
}
function $c(t) {
  return t === "reduced" ? ge.reduced : ge.leave;
}
function Wt(t, e) {
  return 1 - Ce(t / (e === "reduced" ? ge.reduced : ge.leave));
}
const G = {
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
}, dt = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function Xs(t) {
  const e = Object.values(t).filter((s) => typeof s == "number");
  return Object.entries(t).filter(([s, r]) => e.indexOf(+s) === -1).map(([s, r]) => r);
}
function Gr(t, e = "|") {
  return t.map((n) => Si(n)).join(e);
}
function Ks(t, e) {
  return typeof e == "bigint" ? e.toString() : e;
}
class Mc {
  constructor(e) {
    this._getter = e, this._value = void 0;
  }
  get value() {
    const e = this._getter;
    return e !== void 0 && (this._value = e(), this._getter = void 0), this._value;
  }
}
function br(t) {
  return new Mc(t);
}
function Sc(t) {
  return t == null;
}
function vr(t) {
  const e = t.startsWith("^") ? 1 : 0, n = t.endsWith("$") ? t.length - 1 : t.length;
  return t.slice(e, n);
}
function _c(t, e) {
  const n = t / e, s = Math.round(n), r = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < r ? 0 : n - s;
}
function It(t, e, n) {
  Object.defineProperty(t, e, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function wi(t) {
  const e = Object.getOwnPropertyDescriptor(t, "shape");
  return e?.get ? e.get.raw : e?.value;
}
function wt(t) {
  return wi(t._zod.def) ?? t._zod.def.shape;
}
function xi(t, e, n) {
  Object.defineProperty(t, e, {
    get() {
      const s = n();
      return It(this, e, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function ki(t, e, n) {
  e in t ? It(t, e, n) : t[e] = n;
}
function Ut(t, e, n, s) {
  const r = wt(e);
  for (const o of n) {
    const i = Object.getOwnPropertyDescriptor(r, o);
    i.enumerable && (i.get ? xi(t, o, () => {
      const a = e._zod.def.shape[o];
      return s ? s(a, o) : a;
    }) : ki(t, o, s ? s(i.value, o) : i.value));
  }
}
function zc(t, e) {
  for (const n of Reflect.ownKeys(e)) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.enumerable && (s.get ? xi(t, n, () => e[n]) : ki(t, n, s.value));
  }
}
function Ve(...t) {
  const e = {};
  for (const n of t) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(e, s);
  }
  return Object.defineProperties({}, e);
}
function Ec(t) {
  return JSON.stringify(t);
}
function Oc(t) {
  return t.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const $i = "captureStackTrace" in Error ? Error.captureStackTrace : (...t) => {
};
function cs(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
const Tc = /* @__PURE__ */ br(() => {
  if (ot.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const t = Function;
    return new t(""), !0;
  } catch {
    return !1;
  }
});
function ln(t) {
  if (cs(t) === !1)
    return !1;
  const e = t.constructor;
  if (e === void 0 || typeof e != "function")
    return !0;
  const n = e.prototype;
  return !(cs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Mi(t) {
  return ln(t) ? { ...t } : Array.isArray(t) ? [...t] : t instanceof Map ? new Map(t) : t instanceof Set ? new Set(t) : t;
}
const Ac = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function un(t) {
  return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function Rt(t, e, n) {
  const s = new t._zod.constr(e ?? t._zod.def);
  return (!e || n?.parent) && (s._zod.parent = t), s;
}
function Y(t) {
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
function Si(t) {
  return typeof t == "bigint" ? t.toString() + "n" : typeof t == "string" ? `"${t}"` : `${t}`;
}
function Pc(t) {
  return Object.keys(t).filter((e) => t[e]._zod.optin !== void 0 && t[e]._zod.optout === "optional");
}
const _i = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, Ic = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function Rc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const o = {};
  return Ut(o, t, $s(t, e)), Rt(t, Ve(n, { shape: o, checks: [] }));
}
function $s(t, e) {
  const n = wt(t), s = [];
  for (const r of Reflect.ownKeys(e)) {
    if (!Object.getOwnPropertyDescriptor(n, r)?.enumerable)
      throw new Error(`Unrecognized key: "${String(r)}"`);
    e[r] && s.push(r);
  }
  return s;
}
function Cc(t, e) {
  const n = t._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const o = new Set($s(t, e)), i = {};
  return Ut(i, t, Reflect.ownKeys(wt(t)).filter((a) => !o.has(a))), Rt(t, Ve(n, { shape: i, checks: [] }));
}
function jc(t, e) {
  if (!ln(e))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = t._zod.def.checks;
  if (n && n.length > 0) {
    const r = wt(t);
    for (const o of Reflect.ownKeys(e))
      if (Object.getOwnPropertyDescriptor(r, o) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return Rt(t, Ve(t._zod.def, { shape: zi(t, e) }));
}
function zi(t, e) {
  const n = {};
  return Ut(n, t, Reflect.ownKeys(wt(t))), zc(n, e), n;
}
function Nc(t, e) {
  if (!ln(e))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return Rt(t, Ve(t._zod.def, { shape: zi(t, e) }));
}
function Zc(t, e) {
  if (!e?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (t._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Ut(n, t, Reflect.ownKeys(wt(t))), Ut(n, e, Reflect.ownKeys(wt(e)));
  const s = Ve(t._zod.def, {
    shape: n,
    get catchall() {
      return e._zod.def.catchall;
    },
    checks: e._zod.def.checks ?? []
  });
  return Rt(t, s);
}
function Br(t, e, n, s = "partial") {
  const o = e._zod.def.checks;
  if (o && o.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set($s(e, n)) : void 0, c = {};
  return Ut(c, e, Reflect.ownKeys(wt(e)), t && ((l, u) => a && !a.has(u) ? l : new t({ type: "optional", innerType: l }))), Rt(e, Ve(e._zod.def, { shape: c, checks: [] }));
}
function Lc(t, e, n) {
  const s = n ? new Set($s(e, n)) : void 0, r = {};
  return Ut(r, e, Reflect.ownKeys(wt(e)), (o, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? o : new t({ type: "nonoptional", innerType: o })
  )), Rt(e, Ve(e._zod.def, { shape: r }));
}
function bt(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function Dc(t, e = 0) {
  if (t.aborted === !0)
    return !0;
  for (let n = e; n < t.issues.length; n++)
    if (t.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function tn(t, e) {
  return e.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(t), n;
  });
}
function wn(t) {
  return typeof t == "string" ? t : t?.message;
}
function Hr(t) {
  const e = [];
  for (const n of t ?? []) {
    const s = n._zod.def;
    if (!/_(length|size)$|_equals$/.test(s.check))
      break;
    const r = s.maximum ?? s.length ?? s.size;
    r >= 0 && e.push([r, n]);
  }
  return e;
}
function Ys(t, e, n) {
  var s;
  for (let r = e; r < t.length; r++)
    (s = t[r]).schema ?? (s.schema = n);
}
function Ot(t, e, n) {
  var s;
  const r = t.inst?._zod?.traits;
  r?.has("$ZodType") && (r.has("$ZodCheck") ? (s = t).schema ?? (s.schema = t.inst) : t.schema = t.inst);
  const o = t.schema !== t.inst ? t.schema?._zod.def?.error : void 0, i = t.message ? t.message : wn(t.inst?._zod.def?.error?.(t)) ?? wn(o?.(t)) ?? wn(e?.error?.(t)) ?? wn(n.customError?.(t)) ?? wn(n.localeError?.(t)) ?? "Invalid input", a = {};
  for (const c of Object.keys(t))
    c === "inst" || c === "schema" || c === "continue" || c === "input" || c === "__proto__" || (a[c] = t[c]);
  return a.path ?? (a.path = []), a.message = i, e?.reportInput && (a.input = t.input), a;
}
const Fc = /[\uD800-\uDBFF]/;
function yr(t) {
  const e = t.length;
  if (!Fc.test(t))
    return e;
  let n = e;
  for (let s = 0; s < e - 1; s++)
    (t.charCodeAt(s) & 64512) === 55296 && (t.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function wr(t) {
  return Array.isArray(t) ? "array" : typeof t == "string" ? "string" : "unknown";
}
function Wc(t) {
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
function Cn(...t) {
  const [e, n, s] = t;
  return typeof e == "string" ? {
    message: e,
    code: "custom",
    input: n,
    inst: s
  } : { ...e };
}
function Uc(t, e) {
  for (const n in e) {
    const s = Object.getOwnPropertyDescriptor(e, n);
    s.get ? Object.defineProperty(t, n, { ...s, enumerable: !1 }) : Gc(t, n, s.value);
  }
}
function Tt(t, e, n, s = !0) {
  return Object.defineProperty(t, e, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Ei(t, e, n) {
  return Tt(t, e, n, !1);
}
function Oi(t, e) {
  for (const n in t) {
    const s = t[n];
    Object.defineProperty(e, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return Tt(this, n, s(this));
      },
      set(r) {
        Tt(this, n, r);
      }
    });
  }
  return e;
}
function Gc(t, e, n) {
  Object.defineProperty(t, e, {
    configurable: !0,
    get() {
      return this == null ? n : Tt(this, e, n.bind(this));
    },
    set(s) {
      Tt(this, e, s);
    }
  });
}
function Bc(t, e) {
  const n = Object.getPrototypeOf(t);
  return e in n ? void 0 : n;
}
let Is, $t = !1;
const Hc = {
  configurable: !0,
  get() {
    $t = !0;
  }
};
function ue(t, e, n) {
  const s = Object.getPrototypeOf(t._zod);
  if (e in s && Is !== t._zod) {
    Is = void 0;
    return;
  }
  Is = t._zod, Object.defineProperty(s, e, {
    configurable: !0,
    get() {
      Object.defineProperty(this, e, Hc);
      const r = $t;
      $t = !1;
      try {
        const o = n(this);
        return $t ? delete this[e] : Object.defineProperty(this, e, { configurable: !0, writable: !0, value: o }), $t = $t || r, o;
      } catch (o) {
        throw delete this[e], $t = $t || r, o;
      }
    },
    set(r) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, value: r });
    }
  });
}
function Vc(t, e, n, s) {
  const r = Bc(t, e);
  r && Object.defineProperty(r, e, {
    configurable: !0,
    get() {
      const o = { configurable: !0, writable: !0, enumerable: s, value: void 0 };
      return Object.defineProperty(this, e, o), o.value = n(this), Object.defineProperty(this, e, o), o.value;
    },
    set(o) {
      Object.defineProperty(this, e, { configurable: !0, writable: !0, enumerable: s, value: o });
    }
  });
}
const Jc = "~constantCatch";
function Xc(t) {
  const e = () => t;
  return e[Jc] = !0, e;
}
var Vr;
const Rs = { value: void 0, enumerable: !1 };
let Jr = "captureStackTrace" in Error ? Error : null;
function Kc(t) {
  const e = Jr;
  if (e) {
    const n = e.stackTraceLimit;
    if (typeof n == "number") {
      try {
        e.stackTraceLimit = 0;
      } catch {
        return Jr = null, new t();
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
  const r = {};
  function o(d) {
    this.def = d, this.constr = h, this.traits = /* @__PURE__ */ new Set();
  }
  o.prototype = r;
  const i = n, a = i && /* @__PURE__ */ new WeakSet();
  function c(d, f) {
    if (d._zod) {
      if (d._zod.traits.has(t))
        return;
    } else {
      Rs.value = new o(f);
      try {
        Object.defineProperty(d, "_zod", Rs);
      } finally {
        Rs.value = void 0;
      }
    }
    if (d._zod.traits.add(t), e(d, f), a) {
      const m = Object.getPrototypeOf(d), y = d._zod.constr.prototype;
      let b = m;
      for (; b && b !== y; )
        b = Object.getPrototypeOf(b);
      const w = b ?? m;
      a.has(w) || (a.add(w), Uc(w, i));
    }
    const p = h.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in d || (d[m] = p[m].bind(d)));
  }
  const l = s?.Parent ?? Object;
  class u extends l {
  }
  Object.defineProperty(u, "name", { value: t });
  function h(d) {
    const f = s?.Parent ? Kc(u) : this;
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
  return Object.defineProperty(h, "init", { value: c }), Object.defineProperty(h, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(t)
  }), Object.defineProperty(h, "name", { value: t }), h;
}
class Lt extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Ti extends Error {
  constructor(e) {
    super(`Encountered unidirectional transform during encode: ${e}`), this.name = "ZodEncodeError";
  }
}
(Vr = globalThis).__zod_globalConfig ?? (Vr.__zod_globalConfig = {});
const ot = globalThis.__zod_globalConfig;
function pt(t) {
  return t && Object.assign(ot, t), ot;
}
function Yc() {
  const t = this._zod;
  return t.message ?? (t.message = JSON.stringify(t.def, Ks, 2)), t.message;
}
function qc(t) {
  this._zod.message = t;
}
const Qc = {
  get: Yc,
  set: qc,
  enumerable: !0,
  configurable: !0
}, Cs = { value: void 0, enumerable: !1 }, Xr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), el = (t, e) => {
  t.name = "$ZodError", Cs.value = e, Object.defineProperty(t, "issues", Cs), Cs.value = void 0, Object.defineProperty(t, "message", Qc);
  const n = Object.getPrototypeOf(t);
  Xr.has(n) || (Xr.add(n), Object.defineProperty(n, "toString", {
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
}, tl = A("$ZodError", el);
function nl(t, e, n) {
  return Object.prototype.hasOwnProperty.call(t, e) || (e === "__proto__" ? Object.defineProperty(t, e, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : t[e] = n()), t[e];
}
function sl(t, e = (n) => n.message) {
  const n = {}, s = [];
  for (const r of t.issues)
    r.path.length > 0 ? nl(n, r.path[0], () => []).push(e(r)) : s.push(e(r));
  return { formErrors: s, fieldErrors: n };
}
function rl(t, e = (n) => n.message) {
  const n = { _errors: [] }, s = (r, o = []) => {
    for (const i of r.issues)
      if (i.code === "invalid_union" && i.errors.length)
        i.errors.map((a) => s({ issues: a }, [...o, ...i.path]));
      else if (i.code === "invalid_key")
        s({ issues: i.issues }, [...o, ...i.path]);
      else if (i.code === "invalid_element")
        s({ issues: i.issues }, [...o, ...i.path]);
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
  return s(t), n;
}
function Ms(t, e) {
  return { callee: e?.callee ?? t, Err: e?.Err };
}
const xr = (t) => {
  const e = (n, s, r, o) => {
    const i = r ? { ...r, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new Lt();
    if (a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => Ot(l, i, pt())));
      throw $i(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, kr = (t) => {
  const e = async (n, s, r, o) => {
    const i = r ? { ...r, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const c = new (o?.Err ?? t)(a.issues.map((l) => Ot(l, i, pt())));
      throw $i(c, o?.callee ?? e), c;
    }
    return a.value;
  };
  return e;
}, $r = (t) => (e, n, s) => {
  const r = s ? { ...s, async: !1 } : { async: !1 }, o = e._zod.run({ value: n, issues: [] }, r);
  if (o instanceof Promise)
    throw new Lt();
  return o.issues.length ? Ai(t, o.issues, r) : { success: !0, data: o.value };
};
function Ai(t, e, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new t(e.map((r) => Ot(r, n, pt()))), e = void 0, n = void 0), s;
    },
    set error(r) {
      s = r, e = void 0, n = void 0;
    }
  };
}
const Mr = (t) => async (e, n, s) => {
  const r = s ? { ...s, async: !0 } : { async: !0 };
  let o = e._zod.run({ value: n, issues: [] }, r);
  return o instanceof Promise && (o = await o), o.issues.length ? Ai(t, o.issues, r) : { success: !0, data: o.value };
}, ol = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), il = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), al = ((t, e, n) => {
  const s = t._zod.bag.validator;
  if (s !== void 0) {
    if (s(e) !== ol)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return cl(t, e, n);
});
function cl(t, e, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, r = t._zod.bag.fallbackRun;
  let o;
  if (r ? (s[il] = !0, o = r({ value: e, issues: [] }, s)) : o = t._zod.run({ value: e, issues: [] }, s), o instanceof Promise)
    throw new Lt();
  return o.issues.length === 0;
}
const ll = async (t, e, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let r = t._zod.run({ value: e, issues: [] }, s);
  return r instanceof Promise && (r = await r), r.issues.length === 0;
}, ul = (t) => {
  const e = xr(t), n = (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return e(s, r, a, Ms(n, i));
  };
  return n;
}, hl = (t) => {
  const e = xr(t), n = (s, r, o, i) => e(s, r, o, Ms(n, i));
  return n;
}, dl = (t) => {
  const e = kr(t), n = async (s, r, o, i) => {
    const a = o ? { ...o, direction: "backward" } : { direction: "backward" };
    return await e(s, r, a, Ms(n, i));
  };
  return n;
}, fl = (t) => {
  const e = kr(t), n = async (s, r, o, i) => await e(s, r, o, Ms(n, i));
  return n;
}, pl = (t) => (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return $r(t)(e, n, r);
}, ml = (t) => (e, n, s) => $r(t)(e, n, s), gl = (t) => async (e, n, s) => {
  const r = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Mr(t)(e, n, r);
}, bl = (t) => async (e, n, s) => Mr(t)(e, n, s), vl = /^[cC][0-9a-z]{6,}$/, yl = /^[0-9a-z]+$/, wl = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, xl = /^[0-9a-vA-V]{20}$/, kl = /^[A-Za-z0-9]{27}$/, $l = /^[a-zA-Z0-9_-]{21}$/;
function Ml(t) {
  return new RegExp(`^[a-zA-Z0-9_-]{${t}}$`);
}
const Sl = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, _l = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, Kr = (t) => t ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${t}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, zl = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, El = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function Ol() {
  return new RegExp(El, "u");
}
const Tl = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, Al = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, Pl = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, Il = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, Rl = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, Cl = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, jl = /^https?$/, Nl = /^\+[1-9]\d{6,14}$/, Pi = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function Zl(t) {
  return new RegExp(`^${t}$`);
}
const Ll = /* @__PURE__ */ Zl(Pi);
function qs(t) {
  const e = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof t.precision == "number" ? t.precision === -1 ? `${e}` : t.precision === 0 ? `${e}:[0-5]\\d` : `${e}:[0-5]\\d\\.\\d{${t.precision}}` : t.seconds ? `${e}:[0-5]\\d(?:\\.\\d+)?` : `${e}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Dl(t) {
  return new RegExp(`^${qs(t)}$`);
}
function Fl(t) {
  const e = ["Z"];
  t.offset && e.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${qs({ precision: t.precision, seconds: !0 })}(?:${e.join("|")})`, s = t.local ? `${n}|${qs({ precision: t.precision })}` : n;
  return new RegExp(`^${Pi}T(?:${s})$`);
}
const Wl = /^[\s\S]{0,}$/, Ul = /^-?\d+$/, Sr = /^-?\d+(?:\.\d+)?$/, Gl = /^(?:true|false)$/i, Bl = /^null$/i, Hl = /^[^A-Z]*$/, Vl = /^[^a-z]*$/, Be = /* @__PURE__ */ A("$ZodCheck", (t, e) => {
  var n;
  t._zod ?? (t._zod = {}), t._zod.def = e, (n = t._zod).onattach ?? (n.onattach = []);
}), _r = (t) => {
  const e = t.value;
  return !Sc(e) && e.length !== void 0;
}, ls = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Ii = /* @__PURE__ */ A("$ZodCheckLessThan", (t, e) => {
  Be.init(t, e);
  const n = ls[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value <= e.value : s.value < e.value) || s.issues.push({
      origin: ls[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Ri = /* @__PURE__ */ A("$ZodCheckGreaterThan", (t, e) => {
  Be.init(t, e);
  const n = ls[typeof e.value];
  t._zod.check = (s) => {
    (e.inclusive ? s.value >= e.value : s.value > e.value) || s.issues.push({
      origin: ls[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof e.value == "object" ? e.value.getTime() : e.value,
      input: s.value,
      inclusive: e.inclusive,
      inst: t,
      continue: !e.abort
    });
  };
}), Jl = /* @__PURE__ */ A("$ZodCheckMultipleOf", (t, e) => {
  Be.init(t, e), t._zod.check = (n) => {
    if (typeof n.value != typeof e.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      e.value !== BigInt(0) && n.value % e.value === BigInt(0)
    ) : _c(n.value, e.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: e.value,
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Xl = /* @__PURE__ */ A("$ZodCheckNumberFormat", (t, e) => {
  Be.init(t, e), e.format = e.format || "float64";
  const n = e.format?.includes("int"), s = n ? "int" : "number", [r, o] = _i[e.format];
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
    a < r && i.issues.push({
      origin: "number",
      input: a,
      code: "too_small",
      minimum: r,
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
}), Kl = /* @__PURE__ */ A("$ZodCheckMaxLength", (t, e) => {
  var n;
  Be.init(t, e), (n = t._zod.def).when ?? (n.when = _r), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o > e.maximum ? yr(r) : o) <= e.maximum)
      return;
    const a = wr(r);
    s.issues.push({
      origin: a,
      code: "too_big",
      maximum: e.maximum,
      inclusive: !0,
      input: r,
      inst: t,
      continue: !e.abort
    });
  };
}), Yl = /* @__PURE__ */ A("$ZodCheckMinLength", (t, e) => {
  var n;
  Be.init(t, e), (n = t._zod.def).when ?? (n.when = _r), t._zod.check = (s) => {
    const r = s.value, o = r.length;
    if ((typeof r == "string" && o >= e.minimum && o < e.minimum * 2 ? yr(r) : o) >= e.minimum)
      return;
    const a = wr(r);
    s.issues.push({
      origin: a,
      code: "too_small",
      minimum: e.minimum,
      inclusive: !0,
      input: r,
      inst: t,
      continue: !e.abort
    });
  };
}), ql = /* @__PURE__ */ A("$ZodCheckLengthEquals", (t, e) => {
  var n;
  Be.init(t, e), (n = t._zod.def).when ?? (n.when = _r), t._zod.check = (s) => {
    const r = s.value, o = r.length, i = typeof r == "string" && o >= e.length && o <= e.length * 2 ? yr(r) : o;
    if (i === e.length)
      return;
    const a = wr(r), c = i > e.length;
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
}), Ss = /* @__PURE__ */ A("$ZodCheckStringFormat", (t, e) => {
  var n, s;
  Be.init(t, e), e.pattern ? (n = t._zod).check ?? (n.check = (r) => {
    e.pattern.lastIndex = 0, !e.pattern.test(r.value) && r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: e.format,
      input: r.value,
      ...e.pattern ? { pattern: e.pattern.toString() } : {},
      inst: t,
      continue: !e.abort
    });
  }) : (s = t._zod).check ?? (s.check = () => {
  });
}), Ql = /* @__PURE__ */ A("$ZodCheckRegex", (t, e) => {
  Ss.init(t, e), t._zod.check = (n) => {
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
}), eu = /* @__PURE__ */ A("$ZodCheckLowerCase", (t, e) => {
  e.pattern ?? (e.pattern = Hl), Ss.init(t, e);
}), tu = /* @__PURE__ */ A("$ZodCheckUpperCase", (t, e) => {
  e.pattern ?? (e.pattern = Vl), Ss.init(t, e);
}), nu = /* @__PURE__ */ A("$ZodCheckIncludes", (t, e) => {
  Be.init(t, e);
  const n = un(e.includes), s = new RegExp(typeof e.position == "number" ? `^.{${e.position},}${n}` : n);
  e.pattern = s, t._zod.check = (r) => {
    r.value.includes(e.includes, e.position) || r.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: e.includes,
      input: r.value,
      inst: t,
      continue: !e.abort
    });
  };
}), su = /* @__PURE__ */ A("$ZodCheckStartsWith", (t, e) => {
  Be.init(t, e);
  const n = new RegExp(`^${un(e.prefix)}.*`);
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
}), ru = /* @__PURE__ */ A("$ZodCheckEndsWith", (t, e) => {
  Be.init(t, e);
  const n = new RegExp(`.*${un(e.suffix)}$`);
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
}), ou = /* @__PURE__ */ A("$ZodCheckOverwrite", (t, e) => {
  Be.init(t, e), t._zod.check = (n) => {
    n.value = e.tx(n.value);
  };
});
class iu {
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
`).filter((i) => i), r = Math.min(...s.map((i) => i.length - i.trimStart().length)), o = s.map((i) => i.slice(r)).map((i) => " ".repeat(this.indent * 2) + i);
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
const au = {
  major: 4,
  minor: 6,
  patch: 7
}, be = /* @__PURE__ */ A("$ZodType", (t, e) => {
  var n;
  t ?? (t = {}), t._zod.def = e, t._zod.bag = t._zod.bag || {}, t._zod.version = au;
  const s = t._zod.def.checks, r = t._zod.traits.has("$ZodCheck") ? [t, ...s ?? []] : s?.length ? [...s] : [];
  for (const o of r)
    for (const i of o._zod.onattach)
      i(t);
  if (r.length === 0)
    (n = t._zod).deferred ?? (n.deferred = []), t._zod.deferred?.push(() => {
      t._zod.run = t._zod.parse;
    });
  else {
    const o = (a, c, l) => {
      if (a.memo)
        return a;
      let u = bt(a), h;
      for (const d of c) {
        if (d._zod.def.when) {
          if (Dc(a) || !d._zod.def.when(a))
            continue;
        } else if (u)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && l?.async === !1)
          throw new Lt();
        if (h || p instanceof Promise)
          h = (h ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (Ys(a.issues, f, t), u || (u = bt(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          Ys(a.issues, f, t), u || (u = bt(a, f));
        }
      }
      return h ? h.then(() => a) : a;
    }, i = (a, c, l) => {
      if (bt(a))
        return a.aborted = !0, a;
      const u = o(c, r, l);
      if (u instanceof Promise) {
        if (l.async === !1)
          throw new Lt();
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
          throw new Lt();
        return l.then((u) => o(u, r, c));
      }
      return o(l, r, c);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Ei(this, "~standard", ji(this));
  },
  set "~standard"(t) {
    Tt(this, "~standard", t);
  }
}), Ci = (t, e) => t.issues.length ? { issues: t.issues.map((n) => Ot(n, e, pt())) } : { value: t.value };
async function cu(t, e) {
  const n = { async: !0 };
  return Ci(await t._zod.run({ value: e, issues: [] }, n), n);
}
function ji(t) {
  return {
    validate: (e) => {
      const n = { async: !1 };
      try {
        const s = t._zod.run({ value: e, issues: [] }, n);
        if (!(s instanceof Promise))
          return Ci(s, n);
      } catch {
      }
      return cu(t, e);
    },
    vendor: "zod",
    version: 1
  };
}
const zr = /* @__PURE__ */ A("$ZodString", (t, e) => {
  be.init(t, e), t._zod.pattern = e.pattern ?? Wl, t._zod.parse = (n, s) => {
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
}), ve = /* @__PURE__ */ A("$ZodStringFormat", (t, e) => {
  Ss.init(t, e), zr.init(t, e);
}), lu = /* @__PURE__ */ A("$ZodGUID", (t, e) => {
  e.pattern ?? (e.pattern = _l), ve.init(t, e);
}), uu = /* @__PURE__ */ A("$ZodUUID", (t, e) => {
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
    e.pattern ?? (e.pattern = Kr(s));
  } else
    e.pattern ?? (e.pattern = Kr());
  ve.init(t, e);
}), hu = /* @__PURE__ */ A("$ZodEmail", (t, e) => {
  e.pattern ?? (e.pattern = zl), ve.init(t, e);
}), Ni = 1, us = 2;
function Zi(t) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(t) : (new URL(t), !0);
  } catch {
    return !1;
  }
}
function du(t, e) {
  return !("normalize" in e) && !("hostname" in e) && !("protocol" in e) ? Zi(t) || us : fu(t, e);
}
function fu(t, e) {
  if (!e.normalize && e.protocol?.source === jl.source && !/^https?:\/\//i.test(t))
    return Ni;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(t) ?? us;
    }
    return new URL(t);
  } catch {
    return us;
  }
}
const pu = /[\t\n\r]/g;
function Yr(t) {
  return t.replace(pu, "");
}
function mu(t, e) {
  return e.lastIndex = 0, e.test(t.hostname);
}
function gu(t, e) {
  return e.lastIndex = 0, e.test(t.protocol.endsWith(":") ? t.protocol.slice(0, -1) : t.protocol);
}
const bu = /* @__PURE__ */ A("$ZodURL", (t, e) => {
  ve.init(t, e), t._zod.check = (n) => {
    try {
      const s = n.value.trim(), r = du(s, e);
      if (r === Ni) {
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
      if (r === us) {
        n.issues.push({
          code: "invalid_format",
          format: "url",
          input: n.value,
          inst: t,
          continue: !e.abort
        });
        return;
      }
      if (r === !0) {
        n.value = Yr(s);
        return;
      }
      e.hostname && !mu(r, e.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: e.hostname.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), e.protocol && !gu(r, e.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: e.protocol.source,
        input: n.value,
        inst: t,
        continue: !e.abort
      }), n.value = e.normalize ? r.href : Yr(s);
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
}), vu = /* @__PURE__ */ A("$ZodEmoji", (t, e) => {
  e.pattern ?? (e.pattern = Ol()), ve.init(t, e);
}), yu = /* @__PURE__ */ A("$ZodNanoID", (t, e) => {
  if (e.length !== void 0 && (!Number.isInteger(e.length) || e.length < 1))
    throw new Error(`Invalid nanoid length: ${e.length}`);
  e.pattern ?? (e.pattern = e.length === void 0 ? $l : Ml(e.length)), ve.init(t, e);
}), wu = /* @__PURE__ */ A("$ZodCUID", (t, e) => {
  e.pattern ?? (e.pattern = vl), ve.init(t, e);
}), xu = /* @__PURE__ */ A("$ZodCUID2", (t, e) => {
  e.pattern ?? (e.pattern = yl), ve.init(t, e);
}), ku = /* @__PURE__ */ A("$ZodULID", (t, e) => {
  e.pattern ?? (e.pattern = wl), ve.init(t, e);
}), $u = /* @__PURE__ */ A("$ZodXID", (t, e) => {
  e.pattern ?? (e.pattern = xl), ve.init(t, e);
}), Mu = /* @__PURE__ */ A("$ZodKSUID", (t, e) => {
  e.pattern ?? (e.pattern = kl), ve.init(t, e);
}), Su = /* @__PURE__ */ A("$ZodISODateTime", (t, e) => {
  e.pattern ?? (e.pattern = Fl(e)), ve.init(t, e);
}), _u = /* @__PURE__ */ A("$ZodISODate", (t, e) => {
  e.pattern ?? (e.pattern = Ll), ve.init(t, e);
}), zu = /* @__PURE__ */ A("$ZodISOTime", (t, e) => {
  e.pattern ?? (e.pattern = Dl(e)), ve.init(t, e);
}), Eu = /* @__PURE__ */ A("$ZodISODuration", (t, e) => {
  e.pattern ?? (e.pattern = Sl), ve.init(t, e);
}), Ou = /* @__PURE__ */ A("$ZodIPv4", (t, e) => {
  e.pattern ?? (e.pattern = Tl), ve.init(t, e);
}), Tu = /^[0-9a-fA-F:.]+$/;
function Li(t) {
  return Tu.test(t) ? Zi(`http://[${t}]`) : !1;
}
const Au = /* @__PURE__ */ A("$ZodIPv6", (t, e) => {
  e.pattern ?? (e.pattern = Al), ve.init(t, e), t._zod.check = (n) => {
    Li(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Pu = /* @__PURE__ */ A("$ZodCIDRv4", (t, e) => {
  e.pattern ?? (e.pattern = Pl), ve.init(t, e);
});
function Iu(t) {
  const e = t.split("/");
  if (e.length !== 2)
    return !1;
  const [n, s] = e;
  if (!s)
    return !1;
  const r = Number(s);
  return `${r}` !== s || r < 0 || r > 128 ? !1 : Li(n);
}
const Ru = /* @__PURE__ */ A("$ZodCIDRv6", (t, e) => {
  e.pattern ?? (e.pattern = Il), ve.init(t, e), t._zod.check = (n) => {
    Iu(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
});
function Di(t) {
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
const Fi = /^[0-9a-zA-Z+/]*={0,2}$/, Cu = /* @__PURE__ */ A("$ZodBase64", (t, e) => {
  e.pattern ?? (e.pattern = Fi), ve.init(t, e), t._zod.check = (n) => {
    Di(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Er = /^[A-Za-z0-9_-]*$/;
function ju(t) {
  if (!Er.test(t))
    return !1;
  const e = t.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = e.padEnd(Math.ceil(e.length / 4) * 4, "=");
  return Di(n);
}
const Nu = /* @__PURE__ */ A("$ZodBase64URL", (t, e) => {
  e.pattern ?? (e.pattern = Er), ve.init(t, e), t._zod.check = (n) => {
    ju(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Zu = /* @__PURE__ */ A("$ZodE164", (t, e) => {
  e.pattern ?? (e.pattern = Nl), ve.init(t, e);
});
function Lu(t, e = null) {
  try {
    const n = t.split(".");
    if (n.length !== 3)
      return !1;
    const [s] = n;
    if (!s)
      return !1;
    const r = JSON.parse(atob(s));
    return !("typ" in r && r?.typ !== "JWT" || !r.alg || e && (!("alg" in r) || r.alg !== e));
  } catch {
    return !1;
  }
}
const Du = /* @__PURE__ */ A("$ZodJWT", (t, e) => {
  ve.init(t, e), t._zod.check = (n) => {
    Lu(n.value, e.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: t,
      continue: !e.abort
    });
  };
}), Wi = /* @__PURE__ */ A("$ZodNumber", (t, e) => {
  be.init(t, e), t._zod.pattern = Sr, t._zod.parse = (n, s) => {
    if (e.coerce)
      try {
        n.value = Number(n.value);
      } catch {
      }
    const r = n.value;
    if (typeof r == "number" && !Number.isNaN(r) && Number.isFinite(r))
      return n;
    const o = typeof r == "number" ? Number.isNaN(r) ? "NaN" : Number.isFinite(r) ? void 0 : String(r) : void 0;
    return n.issues.push({
      expected: "number",
      code: "invalid_type",
      input: r,
      inst: t,
      ...o ? { received: o } : {}
    }), n;
  };
}), Fu = /* @__PURE__ */ A("$ZodNumberFormat", (t, e) => {
  Xl.init(t, e), Wi.init(t, e);
}), Wu = /* @__PURE__ */ A("$ZodBoolean", (t, e) => {
  be.init(t, e), t._zod.pattern = Gl, t._zod.parse = (n, s) => {
    if (e.coerce)
      try {
        n.value = !!n.value;
      } catch {
      }
    const r = n.value;
    return typeof r == "boolean" || n.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input: r,
      inst: t
    }), n;
  };
}), Uu = /* @__PURE__ */ A("$ZodNull", (t, e) => {
  be.init(t, e), t._zod.pattern = Bl, t._zod.values = /* @__PURE__ */ new Set([null]), t._zod.parse = (n, s) => {
    const r = n.value;
    return r === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: r,
      inst: t
    }), n;
  };
}), Gu = /* @__PURE__ */ A("$ZodUnknown", (t, e) => {
  be.init(t, e), t._zod.parse = (n) => n;
}), Bu = /* @__PURE__ */ A("$ZodNever", (t, e) => {
  be.init(t, e), t._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: t
  }), n);
});
function Hu(t, e) {
  const n = Hr(t._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((o) => o[0])), r = t._zod.parse;
  t._zod.parse = (o, i) => {
    const a = e(o.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [c, l] of Hr(t._zod.def.checks))
        if (a > c && l._zod.def.when(o)) {
          const u = o.issues.length;
          return l._zod.check(o), o.issues[u].continue = !1, Ys(o.issues, u, t), o;
        }
    }
    return r(o, i);
  };
}
const Vu = (t) => Array.isArray(t) ? t.length : -1;
function qr(t, e, n) {
  t.issues.length && e.issues.push(...tn(n, t.issues)), e.value[n] = t.value;
}
const Ju = /* @__PURE__ */ A("$ZodArray", (t, e) => {
  be.init(t, e);
  const n = ot.memoizer;
  n?.attach(t), t._zod.parse = (s, r) => {
    const o = s.value;
    if (!Array.isArray(o))
      return s.issues.push({
        expected: "array",
        code: "invalid_type",
        input: o,
        inst: t
      }), s;
    s.value = n ? n.alloc(t, s, Array(o.length), r) : Array(o.length);
    const i = [], a = r?.abortEarly;
    for (let c = 0; c < o.length; c++) {
      const l = o[c], u = e.element._zod.run({
        value: l,
        issues: []
      }, r);
      if (u instanceof Promise)
        i.push(u.then((h) => qr(h, s, c)));
      else if (qr(u, s, c), a && u.issues.length !== 0 && bt(u))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, Hu(t, Vu);
});
function hs(t, e, n, s, r, o) {
  const i = n in s, a = o === "optional";
  if (!(!i && a && r === "optional")) {
    if (t.issues.length) {
      if (r !== void 0 && a && !i)
        return;
      e.issues.push(...tn(n, t.issues));
    }
    if (!i && r === void 0) {
      t.issues.length || e.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    t.value === void 0 ? (i || r === "defaulted" && !a) && (e.value[n] = void 0) : e.value[n] = t.value;
  }
}
const Xu = [];
function Ui(t) {
  const e = Object.keys(t.shape), n = Object.getOwnPropertySymbols(t.shape), s = n.length ? n : Xu, r = s.length ? [...e, ...s] : e;
  for (const i of r)
    if (!t.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const o = Pc(t.shape);
  return {
    ...t,
    allKeys: r,
    symbolKeys: s,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(e),
    numKeys: e.length,
    optionalKeys: new Set(o)
  };
}
function Gi(t, e, n, s, r, o, i) {
  const a = [], c = r.keySet, l = r.catchall._zod, u = l.def.type, h = l.optin, d = l.optout;
  let f = 0;
  for (const p in e) {
    if (i && n.issues.length !== f) {
      if (bt(n, f))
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
    const m = l.run({ value: e[p], issues: [] }, s);
    m instanceof Promise ? t.push(m.then((y) => hs(y, n, p, e, h, d))) : hs(m, n, p, e, h, d);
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
const Ku = /* @__PURE__ */ A("$ZodObject", (t, e) => {
  be.init(t, e);
  const n = Object.getOwnPropertyDescriptor(e, "shape"), s = n?.get ? n.get.raw : e.shape ?? {};
  if (s) {
    const l = () => {
      const u = { ...s };
      return Object.defineProperty(e, "shape", { value: u }), l.raw = u, u;
    };
    l.raw = s, Object.defineProperty(e, "shape", { get: l });
  }
  const r = br(() => Ui(e));
  ue(t, "propValues", (l) => {
    const u = l.def.shape, h = {};
    for (const d in u) {
      const f = u[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(h, d) || It(h, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          h[d].add(p);
        f.optin !== void 0 && h[d].add(void 0);
      }
    }
    return h;
  });
  const o = cs, i = e.catchall;
  let a;
  const c = ot.memoizer;
  c?.attach(t), t._zod.parse = (l, u) => {
    a ?? (a = r.value);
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
    let m = l.issues.length;
    for (const y of a.allKeys) {
      if (p && l.issues.length !== m) {
        if (bt(l, m))
          break;
        m = l.issues.length;
      }
      if (y === "__proto__")
        continue;
      const b = f[y], w = b._zod.optin, k = b._zod.optout, v = b._zod.run({ value: h[y], issues: [] }, u);
      v instanceof Promise ? d.push(v.then((x) => hs(x, l, y, h, w, k))) : hs(v, l, y, h, w, k);
    }
    return i ? Gi(d, h, l, u, r.value, t, p === !0) : d.length ? Promise.all(d).then(() => l) : l;
  };
}), Yu = /* @__PURE__ */ A("$ZodObjectJIT", (t, e) => {
  Ku.init(t, e);
  const n = t._zod.parse, s = br(() => Ui(e)), r = ot.memoizer, o = (f) => {
    const p = s.value, m = p.symbolKeys, y = new iu(["payload", "ctx"], { shape: f, inst: t, memo: r, syms: m }), b = (x) => `shape[${x}]._zod.run({ value: input[${x}], issues: [] }, ctx)`, w = (x, $) => `
          let ${x}_ab = false;
          for (let i = 0; i < ${x}.issues.length; i++) {
            const iss = ${x}.issues[i];
            iss.path = iss.path ? [${$}, ...iss.path] : [${$}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${x}_ab = true;
          }
          if (${x}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    y.write("const input = payload.value;");
    const k = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const x of p.allKeys)
      k[x] = `key_${v++}`;
    y.write(r ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const x of p.allKeys) {
      if (x === "__proto__")
        continue;
      const $ = k[x], O = typeof x == "symbol" ? `syms[${m.indexOf(x)}]` : Ec(x), S = `${O} in input`, E = f[x], N = E?._zod?.optin, B = N !== void 0, X = E?._zod?.optout === "optional";
      if (y.write(`const ${$} = ${b(O)};`), B && X) {
        const W = N === "optional" ? `${$}_present` : `${$}.value !== undefined || ${$}_present`;
        y.write(`
        const ${$}_present = ${S};
        if (!${$}.issues.length || ${$}_present) {
          if (${$}.issues.length) {${w($, O)}
          }

          if (${W}) {
            newResult[${O}] = ${$}.value;
          }
        }

      `);
      } else B ? (y.write(`
        if (${$}.issues.length) {${w($, O)}
        }
      `), N === "defaulted" ? y.write(`newResult[${O}] = ${$}.value;`) : y.write(`
        if (${$}.value !== undefined || ${S}) {
          newResult[${O}] = ${$}.value;
        }
      `)) : y.write(`
        const ${$}_present = ${S};
        if (${$}.issues.length) {${w($, O)}
        }
        if (!${$}_present && !${$}.issues.length) {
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

        if (${$}_present) {
          newResult[${O}] = ${$}.value;
        }

      `);
    }
    return y.write("payload.value = newResult;"), y.write("return payload;"), y.compile();
  };
  let i;
  const a = cs, c = !ot.jitless, u = c && Tc.value, h = e.catchall;
  let d;
  t._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? c && u && p?.async === !1 && p.jitless !== !0 ? (i || (i = o(e.shape)), f = i(f, p), h ? Gi([], m, f, p, d, t, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: t
    }), f);
  };
});
function Qr(t, e, n, s) {
  for (const o of t)
    if (o.issues.length === 0)
      return e.value = o.value, e;
  const r = t.filter((o) => !bt(o));
  return r.length === 1 ? (e.value = r[0].value, r[0]) : (e.issues.push({
    code: "invalid_union",
    input: e.value,
    inst: n,
    errors: t.map((o) => o.issues.map((i) => Ot(i, s, pt())))
  }), e);
}
const qu = /* @__PURE__ */ A("$ZodUnion", (t, e) => {
  be.init(t, e), ue(t, "optin", (s) => s.def.options.some((r) => r._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((r) => r._zod.optin !== void 0) ? "optional" : void 0), ue(t, "optout", (s) => s.def.options.some((r) => r._zod.optout === "optional") ? "optional" : void 0), ue(t, "values", (s) => {
    if (s.def.options.every((r) => r._zod.values))
      return new Set(s.def.options.flatMap((r) => Array.from(r._zod.values)));
  }), ue(t, "pattern", (s) => {
    if (s.def.options.every((r) => r._zod.pattern)) {
      const r = s.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${r.map((o) => vr(o.source)).join("|")})$`);
    }
  });
  const n = e.options.length === 1 ? e.options[0]._zod.run : null;
  t._zod.parse = (s, r) => {
    if (n)
      return n(s, r);
    let o = !1;
    const i = [];
    for (const a of e.options) {
      const c = a._zod.run({
        value: s.value,
        issues: []
      }, r);
      if (c instanceof Promise)
        i.push(c), o = !0;
      else {
        if (c.issues.length === 0)
          return c;
        i.push(c);
      }
    }
    return o ? Promise.all(i).then((a) => Qr(a, s, t, r)) : Qr(i, s, t, r);
  };
}), Qu = /* @__PURE__ */ A("$ZodIntersection", (t, e) => {
  be.init(t, e), t._zod.parse = (n, s) => {
    const r = n.value, o = e.left._zod.run({ value: r, issues: [] }, s), i = e.right._zod.run({ value: r, issues: [] }, s);
    return o instanceof Promise || i instanceof Promise ? Promise.all([o, i]).then(([c, l]) => eo(n, c, l)) : eo(n, o, i);
  };
});
function Qs(t, e) {
  if (t === e)
    return { valid: !0, data: t };
  if (t instanceof Date && e instanceof Date && +t == +e)
    return { valid: !0, data: t };
  if (ln(t) && ln(e)) {
    const n = Object.keys(e), s = Object.keys(t).filter((o) => n.indexOf(o) !== -1), r = { ...t, ...e };
    Object.prototype.hasOwnProperty.call(r, "__proto__") && delete r.__proto__;
    for (const o of s) {
      if (o === "__proto__")
        continue;
      const i = Qs(t[o], e[o]);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [o, ...i.mergeErrorPath]
        };
      r[o] = i.data;
    }
    return { valid: !0, data: r };
  }
  if (Array.isArray(t) && Array.isArray(e)) {
    if (t.length !== e.length)
      return { valid: !1, mergeErrorPath: [] };
    const n = [];
    for (let s = 0; s < t.length; s++) {
      const r = t[s], o = e[s], i = Qs(r, o);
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
function eo(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  let r;
  const o = /* @__PURE__ */ new Map(), i = (l, u) => {
    let h;
    if (l.code === "unrecognized_keys" && !l.path?.length)
      r ?? (r = l), h = l.keys;
    else if (l.code === "invalid_key" && l.origin === "record" && l.path?.length === 1) {
      const d = String(l.path[0]);
      o.has(d) || o.set(d, l), h = [d];
    } else
      return !1;
    for (const d of h)
      s.has(d) || s.set(d, {}), s.get(d)[u] = !0;
    return !0;
  };
  for (const l of e.issues)
    i(l, "l") || t.issues.push(l);
  for (const l of n.issues)
    i(l, "r") || t.issues.push(l);
  const a = [...s].filter(([, l]) => l.l && l.r).map(([l]) => l);
  if (a.length) {
    const l = r ? a.filter((u) => r.keys.includes(u)) : [];
    l.length && t.issues.push({ ...r, keys: l });
    for (const u of a)
      !l.includes(u) && o.has(u) && t.issues.push(o.get(u));
  }
  const c = Qs(e.value, n.value);
  if (!c.valid) {
    if (bt(t))
      return t;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(c.mergeErrorPath)}`);
  }
  return t.value = c.data, t;
}
const eh = /* @__PURE__ */ A("$ZodRecord", (t, e) => {
  be.init(t, e);
  const n = ot.memoizer;
  n?.attach(t), t._zod.parse = (s, r) => {
    const o = s.value;
    if (!ln(o))
      return s.issues.push({
        expected: "record",
        code: "invalid_type",
        input: o,
        inst: t
      }), s;
    const i = [], a = e.keyType._zod.values;
    if (a && !e.partial) {
      s.value = n ? n.alloc(t, s, {}, r) : {};
      const c = /* @__PURE__ */ new Set();
      for (const u of a)
        if (typeof u == "string" || typeof u == "number" || typeof u == "symbol") {
          if (c.add(typeof u == "number" ? u.toString() : u), u === "__proto__")
            continue;
          const h = e.keyType._zod.run({ value: u, issues: [] }, r);
          if (h instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (h.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: h.issues.map((p) => Ot(p, r, pt())),
              input: u,
              path: [u],
              inst: t
            });
            continue;
          }
          const d = h.value;
          if (d === "__proto__")
            continue;
          const f = e.valueType._zod.run({ value: o[u], issues: [] }, r);
          f instanceof Promise ? i.push(f.then((p) => {
            p.issues.length && s.issues.push(...tn(u, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...tn(u, f.issues)), s.value[d] = f.value);
        }
      let l;
      for (const u in o)
        if (!c.has(u))
          if (e.mode === "loose") {
            if (u === "__proto__")
              continue;
            s.value[u] = o[u];
          } else
            l = l ?? [], l.push(u);
      l && l.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: l,
        continue: !0
      });
    } else {
      s.value = n ? n.alloc(t, s, {}, r) : {};
      let c;
      for (const l of Reflect.ownKeys(o)) {
        if (l === "__proto__" || !Object.prototype.propertyIsEnumerable.call(o, l))
          continue;
        let u = e.keyType._zod.run({ value: l, issues: [] }, r);
        if (u instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof l == "string" && Sr.test(l) && u.issues.length) {
          const p = e.keyType._zod.run({ value: Number(l), issues: [] }, r);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (u = p);
        }
        if (u.issues.length) {
          e.mode === "loose" ? s.value[l] = o[l] : a ? (c = c ?? [], c.push(l)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: u.issues.map((p) => Ot(p, r, pt())),
            input: l,
            path: [l],
            inst: t
          });
          continue;
        }
        const d = u.value;
        if (d === "__proto__")
          continue;
        const f = e.valueType._zod.run({ value: o[l], issues: [] }, r);
        f instanceof Promise ? i.push(f.then((p) => {
          p.issues.length && s.issues.push(...tn(l, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...tn(l, f.issues)), s.value[d] = f.value);
      }
      c && c.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: o,
        inst: t,
        keys: c,
        continue: !0
      });
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  };
}), th = /* @__PURE__ */ A("$ZodEnum", (t, e) => {
  be.init(t, e);
  const n = Xs(e.entries), s = new Set(n);
  t._zod.values = s, ue(t, "pattern", (r) => {
    const o = Xs(r.def.entries).filter((i) => Ac.has(typeof i));
    return new RegExp(o.length ? `^(${o.map((i) => un(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (r, o) => {
    const i = r.value;
    return s.has(i) || r.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: t
    }), r;
  };
}), nh = /* @__PURE__ */ A("$ZodLiteral", (t, e) => {
  be.init(t, e);
  const n = new Set(e.values);
  t._zod.values = n, ue(t, "pattern", (s) => {
    const r = s.def.values;
    return new RegExp(r.length ? `^(${r.map((o) => typeof o == "string" ? un(o) : o ? un(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  }), t._zod.parse = (s, r) => {
    const o = s.value;
    return n.has(o) || s.issues.push({
      code: "invalid_value",
      values: e.values,
      input: o,
      inst: t
    }), s;
  };
}), sh = /* @__PURE__ */ A("$ZodTransform", (t, e) => {
  be.init(t, e), t._zod.optin = "optional", ot.memoizer?.guard(t), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ti(t.constructor.name);
    const r = e.transform(n.value, n);
    if (s.async)
      return (r instanceof Promise ? r : Promise.resolve(r)).then((i) => (n.value = i, n));
    if (r instanceof Promise)
      throw new Lt();
    return n.value = r, n;
  };
});
function to(t, e) {
  return t.value = e.issues.length ? void 0 : e.value, t;
}
const Bi = /* @__PURE__ */ A("$ZodOptional", (t, e) => {
  be.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), t._zod.optout = "optional", ue(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), ue(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${vr(s.source)})?$`) : void 0;
  }), t._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (e.innerType._zod.optin !== "defaulted")
        return n;
      const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
      return r instanceof Promise ? r.then((o) => to(n, o)) : to(n, r);
    }
    return e.innerType._zod.run(n, s);
  };
}), rh = /* @__PURE__ */ A("$ZodExactOptional", (t, e) => {
  Bi.init(t, e), ue(t, "values", (n) => n.def.innerType._zod.values), ue(t, "pattern", (n) => n.def.innerType._zod.pattern), t._zod.parse = (n, s) => e.innerType._zod.run(n, s);
}), oh = /* @__PURE__ */ A("$ZodNullable", (t, e) => {
  be.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin), ue(t, "optout", (n) => n.def.innerType._zod.optout), ue(t, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${vr(s.source)}|null)$`) : void 0;
  }), ue(t, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), t._zod.parse = (n, s) => n.value === null ? n : e.innerType._zod.run(n, s);
}), ih = /* @__PURE__ */ A("$ZodDefault", (t, e) => {
  be.init(t, e), t._zod.optin = "defaulted", ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = e.defaultValue, n;
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => no(o, e)) : no(r, e);
  };
});
function no(t, e) {
  return t.value === void 0 && (t.value = e.defaultValue), t;
}
const ah = /* @__PURE__ */ A("$ZodPrefault", (t, e) => {
  be.init(t, e), t._zod.optin = "defaulted", ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = e.defaultValue), e.innerType._zod.run(n, s));
}), ch = /* @__PURE__ */ A("$ZodNonOptional", (t, e) => {
  be.init(t, e), ue(t, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((r) => r !== void 0)) : void 0;
  }), t._zod.parse = (n, s) => {
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => so(o, t)) : so(r, t);
  };
});
function so(t, e) {
  return !t.issues.length && t.value === void 0 && t.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: t.value,
    inst: e
  }), t;
}
function ro(t, e, n, s) {
  return e.issues.length ? (t.value = n.catchValue({
    ...e,
    value: t.value,
    error: {
      issues: e.issues.map((r) => Ot(r, s, pt()))
    },
    input: t.value
  }), t) : (t.value = e.value, e.memo && (t.memo = !0), t);
}
const lh = /* @__PURE__ */ A("$ZodCatch", (t, e) => {
  be.init(t, e), ue(t, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), ue(t, "optout", (n) => n.def.innerType._zod.optout), ue(t, "values", (n) => n.def.innerType._zod.values), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run({ value: n.value, issues: [] }, s);
    return r instanceof Promise ? r.then((o) => ro(n, o, e, s)) : ro(n, r, e, s);
  };
}), uh = /* @__PURE__ */ A("$ZodPipe", (t, e) => {
  be.init(t, e), ue(t, "values", (n) => n.def.in._zod.values), ue(t, "optin", (n) => n.def.in._zod.optin), ue(t, "optout", (n) => n.def.out._zod.optout), ue(t, "propValues", (n) => n.def.in._zod.propValues), t._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const o = e.out._zod.run(n, s);
      return o instanceof Promise ? o.then((i) => Fn(i, e.in, s)) : Fn(o, e.in, s);
    }
    const r = e.in._zod.run(n, s);
    return r instanceof Promise ? r.then((o) => Fn(o, e.out, s)) : Fn(r, e.out, s);
  };
});
function Fn(t, e, n) {
  return t.issues.some((s) => s.code !== "unrecognized_keys") ? (t.aborted = !0, t) : e._zod.run({ value: t.value, issues: t.issues }, n);
}
const hh = /* @__PURE__ */ A("$ZodReadonly", (t, e) => {
  be.init(t, e), ue(t, "propValues", (n) => n.def.innerType._zod.propValues), ue(t, "values", (n) => n.def.innerType._zod.values), ue(t, "optin", (n) => n.def.innerType?._zod?.optin), ue(t, "optout", (n) => n.def.innerType?._zod?.optout), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return e.innerType._zod.run(n, s);
    const r = e.innerType._zod.run(n, s);
    return r instanceof Promise ? r.then(oo) : oo(r);
  };
});
function oo(t) {
  return t.memo || (t.value = Object.freeze(t.value)), t;
}
const dh = /* @__PURE__ */ A("$ZodCustom", (t, e) => {
  Be.init(t, e), be.init(t, e), t._zod.parse = (n, s) => n, t._zod.check = (n) => {
    const s = n.value, r = e.fn(s);
    if (r instanceof Promise)
      return r.then((o) => io(o, n, s, t));
    io(r, n, s, t);
  };
});
function io(t, e, n, s) {
  if (!t) {
    const r = {
      code: "custom",
      input: n,
      inst: s,
      // incorporates params.error into issue reporting
      path: [...s._zod.def.path ?? []],
      // incorporates params.error into issue reporting
      continue: !s._zod.def.abort
      // params: inst._zod.def.params,
    };
    s._zod.def.params && (r.params = s._zod.def.params), e.issues.push(Cn(r));
  }
}
class fh extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const er = "~memo", ao = [];
function Hi(t) {
  return t !== null && typeof t == "object";
}
function js(t) {
  return t.map((e) => e.path ? { ...e, path: e.path.slice() } : { ...e });
}
const Vi = /* @__PURE__ */ new WeakMap(), _n = 0, es = 1, Tn = 2;
function ts(t, e, n) {
  const s = Vi.get(t);
  if (s !== void 0)
    return s ? Tn : _n;
  if (e.has(t))
    return Tn;
  e.add(t);
  let r = _n;
  const o = (u) => {
    if (r !== Tn && u?._zod) {
      const h = ts(u, e);
      h > r && (r = h);
    }
  }, i = (u, h) => {
    let d = _n;
    for (const f of Reflect.ownKeys(u)) {
      const p = Object.getOwnPropertyDescriptor(u, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? es : p.value?._zod ? ts(p.value, e) : _n;
      m > d && (d = m);
    }
    return d;
  }, a = (u) => {
    u > r && (r = u);
  }, c = t._zod.def;
  switch (c.type) {
    case "object": {
      const u = wi(c);
      a(u ? i(u) : es), o(c.catchall);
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
      a(u ? ts(u, e) : es);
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
  return e.delete(t), ph(t, r);
}
function ph(t, e) {
  return e !== es && Vi.set(t, e === Tn), e;
}
function mh(t, e) {
  let n = t.buckets.get(e);
  return n || (n = /* @__PURE__ */ new WeakMap(), t.buckets.set(e, n)), n;
}
let Wn;
const Un = [], gh = {
  alloc(t, e, n) {
    const s = Wn;
    if (!s)
      return n;
    Wn = void 0;
    const r = { value: n, issues: null };
    return s.set(e.value, r), Un.push(r), n;
  },
  guard(t) {
    var e;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const n = t._zod.parse, s = (r, o) => {
        if (o.direction !== "backward" && vh(o, r.value))
          throw new fh();
        return n(r, o);
      };
      t._zod.parse = s, t._zod.run === n && (t._zod.run = s);
    });
  },
  attach(t) {
    var e;
    let n, s = !1, r, o;
    (e = t._zod).deferred ?? (e.deferred = []), t._zod.deferred.push(() => {
      const i = t._zod.parse, a = (c, l) => {
        if (n === void 0) {
          const b = ts(t, /* @__PURE__ */ new Set());
          if (b === _n)
            return t._zod.parse = i, t._zod.run === a && (t._zod.run = i), i(c, l);
          b === Tn || s ? n = !0 : s = !0;
        }
        const u = c.value;
        if (!Hi(u))
          return i(c, l);
        let h = l[er];
        h || (h = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, l[er] = h);
        let d;
        r === l ? d = o : (d = mh(h, t), r = l, o = d);
        const f = d.get(u);
        if (f)
          return c.value = f.value, f.issues ? f.issues.length && c.issues.push(...js(f.issues)) : (c.memo = !0, h.backEdges ?? (h.backEdges = /* @__PURE__ */ new WeakSet()), h.backEdges.add(f.value)), c;
        Wn = d;
        const p = Un.length, m = i(c, l);
        Wn = void 0;
        const y = Un.length > p ? Un.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (y && (y.issues = b.issues.length ? js(b.issues) : ao), b)) : (y && (y.issues = m.issues.length ? js(m.issues) : ao), m);
      };
      t._zod.parse = a, t._zod.run === i && (t._zod.run = a);
    });
  }
};
function bh() {
  return gh;
}
function vh(t, e) {
  const n = t[er]?.backEdges;
  return n !== void 0 && Hi(e) && n.has(e);
}
const yh = () => {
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
  }, s = {
    // Compatibility: "nan" -> "NaN" for display
    nan: "NaN"
    // All other type names omitted - they fall back to raw values via ?? operator
  };
  function r(o, i) {
    return o === "number" && typeof i == "number" && !Number.isFinite(i) ? String(i) : s[o] ?? o;
  }
  return (o) => {
    switch (o.code) {
      case "invalid_type": {
        const i = r(o.expected), a = Wc(o.input), c = r(a, o.input);
        return `Invalid input: expected ${i}, received ${c}`;
      }
      case "invalid_value":
        return o.values.length === 1 ? `Invalid input: expected ${Si(o.values[0])}` : `Invalid option: expected one of ${Gr(o.values, "|")}`;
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
        return `Unrecognized key${o.keys.length > 1 ? "s" : ""}: ${Gr(o.keys, ", ")}`;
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
function wh() {
  return {
    localeError: yh()
  };
}
var co;
class xh {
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
      const r = { ...s, ...this._map.get(e) };
      return Object.keys(r).length ? r : void 0;
    }
    return this._map.get(e);
  }
  has(e) {
    return this._map.has(e);
  }
}
function kh() {
  return new xh();
}
(co = globalThis).__zod_globalRegistry ?? (co.__zod_globalRegistry = kh());
const zn = globalThis.__zod_globalRegistry;
function Ji(t) {
  return t.checks && (t.checks = [...t.checks]), t;
}
// @__NO_SIDE_EFFECTS__
function $h(t, e) {
  return new t(Ji({ type: "string", ...Y(e) }));
}
// @__NO_SIDE_EFFECTS__
function Mh(t, e) {
  return new t({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Sh(t, e) {
  return new t({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function _h(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function zh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Eh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Oh(t, e) {
  return new t({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Th(t, e) {
  return new t({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ah(t, e) {
  return new t({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ph(t, e) {
  return new t({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ih(t, e) {
  return new t({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Rh(t, e) {
  return new t({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Ch(t, e) {
  return new t({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function jh(t, e) {
  return new t({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Nh(t, e) {
  return new t({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zh(t, e) {
  return new t({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Lh(t, e) {
  return new t({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Dh(t, e) {
  return new t({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Fh(t, e) {
  return new t({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Wh(t, e) {
  return new t({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Uh(t, e) {
  return new t({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Gh(t, e) {
  return new t({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Bh(t, e) {
  return new t({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hh(t, e) {
  return new t({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Vh(t, e) {
  return new t({
    type: "string",
    format: "date",
    check: "string_format",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Jh(t, e) {
  return new t({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Xh(t, e) {
  return new t({
    type: "string",
    format: "duration",
    check: "string_format",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Kh(t, e) {
  return new t(Ji({ type: "number", checks: [], ...Y(e) }));
}
// @__NO_SIDE_EFFECTS__
function Yh(t, e) {
  return new t({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function qh(t, e) {
  return new t({
    type: "boolean",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Qh(t, e) {
  return new t({
    type: "null",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function ed(t) {
  return new t({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function td(t, e) {
  return new t({
    type: "never",
    ...Y(e)
  });
}
// @__NO_SIDE_EFFECTS__
function lo(t, e) {
  return new Ii({
    check: "less_than",
    ...Y(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ns(t, e) {
  return new Ii({
    check: "less_than",
    ...Y(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function uo(t, e) {
  return new Ri({
    check: "greater_than",
    ...Y(e),
    value: t,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Zs(t, e) {
  return new Ri({
    check: "greater_than",
    ...Y(e),
    value: t,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function ho(t, e) {
  return new Jl({
    check: "multiple_of",
    ...Y(e),
    value: t
  });
}
// @__NO_SIDE_EFFECTS__
function Xi(t, e) {
  return new Kl({
    check: "max_length",
    ...Y(e),
    maximum: t
  });
}
// @__NO_SIDE_EFFECTS__
function ds(t, e) {
  return new Yl({
    check: "min_length",
    ...Y(e),
    minimum: t
  });
}
// @__NO_SIDE_EFFECTS__
function Ki(t, e) {
  return new ql({
    check: "length_equals",
    ...Y(e),
    length: t
  });
}
// @__NO_SIDE_EFFECTS__
function nd(t, e) {
  return new Ql({
    check: "string_format",
    format: "regex",
    ...Y(e),
    pattern: t
  });
}
// @__NO_SIDE_EFFECTS__
function sd(t) {
  return new eu({
    check: "string_format",
    format: "lowercase",
    ...Y(t)
  });
}
// @__NO_SIDE_EFFECTS__
function rd(t) {
  return new tu({
    check: "string_format",
    format: "uppercase",
    ...Y(t)
  });
}
// @__NO_SIDE_EFFECTS__
function od(t, e) {
  return new nu({
    check: "string_format",
    format: "includes",
    ...Y(e),
    includes: t
  });
}
// @__NO_SIDE_EFFECTS__
function id(t, e) {
  return new su({
    check: "string_format",
    format: "starts_with",
    ...Y(e),
    prefix: t
  });
}
// @__NO_SIDE_EFFECTS__
function ad(t, e) {
  return new ru({
    check: "string_format",
    format: "ends_with",
    ...Y(e),
    suffix: t
  });
}
// @__NO_SIDE_EFFECTS__
function mn(t) {
  return new ou({
    check: "overwrite",
    tx: t
  });
}
// @__NO_SIDE_EFFECTS__
function cd(t) {
  return /* @__PURE__ */ mn((e) => e.normalize(t));
}
// @__NO_SIDE_EFFECTS__
function ld() {
  return /* @__PURE__ */ mn((t) => t.trim());
}
// @__NO_SIDE_EFFECTS__
function ud() {
  return /* @__PURE__ */ mn((t) => t.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function hd() {
  return /* @__PURE__ */ mn((t) => t.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function dd() {
  return /* @__PURE__ */ mn((t) => Oc(t));
}
// @__NO_SIDE_EFFECTS__
function fd(t, e, n) {
  return new t({
    type: "array",
    element: e,
    // get element() {
    //   return element;
    // },
    ...Y(n)
  });
}
// @__NO_SIDE_EFFECTS__
function pd(t, e, n) {
  return new t({
    type: "custom",
    check: "custom",
    fn: e,
    ...Y(n)
  });
}
// @__NO_SIDE_EFFECTS__
function md(t, e) {
  const n = /* @__PURE__ */ gd((s) => (s.addIssue = (r) => {
    if (typeof r == "string")
      s.issues.push(Cn(r, s.value, n._zod.def));
    else {
      const o = r;
      o.fatal && (o.continue = !1), o.code ?? (o.code = "custom"), "input" in o || (o.input = s.value), o.inst ?? (o.inst = n), o.continue ?? (o.continue = !n._zod.def.abort), s.issues.push(Cn(o));
    }
  }, t(s.value, s)), e);
  return n;
}
// @__NO_SIDE_EFFECTS__
function gd(t, e) {
  const n = new Be({
    check: "custom",
    ...Y(e)
  });
  return n._zod.check = t, n;
}
function An(t, ...e) {
  for (const n of e)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && It(t, s, n[s]);
  return t;
}
function Yi(t) {
  let e = t?.target ?? "draft-2020-12";
  return e === "draft-4" && (e = "draft-04"), e === "draft-7" && (e = "draft-07"), {
    processors: t.processors ?? {},
    metadataRegistry: t?.metadata ?? zn,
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
function At(t, e, n, s, r) {
  const o = typeof e.unrepresentable == "function" ? e.unrepresentable({ zodSchema: t, path: s.path, message: r }) : e.unrepresentable;
  if (o === "any")
    return !1;
  if (o === void 0 || o === "throw")
    throw new Error(r);
  return Object.assign(n, o), !0;
}
function Ee(t, e, n = { path: [], schemaPath: [] }) {
  var s;
  const r = t._zod.def, o = e.seen.get(t);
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
      const d = i.schema, f = e.processors[r.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${r.type}`);
      f(t, e, d, u);
    }
    const h = t._zod.parent;
    h && (i.ref || (i.ref = h), Ee(h, e, u), e.seen.get(h).isParent = !0);
  }
  const c = e.metadataRegistry.get(t);
  return c && An(i.schema, c), e.io === "input" && Fe(t) && (delete i.schema.examples, delete i.schema.default), e.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, e.seen.get(t).schema;
}
function fo(t) {
  return t.replace(/~/g, "~0").replace(/\//g, "~1");
}
function qi(t, e) {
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
  const r = (i) => {
    const a = t.target === "draft-2020-12" ? "$defs" : "definitions";
    if (t.external) {
      const h = t.external.registry.get(i[0])?.id, d = t.external.uri ?? ((p) => p);
      if (h)
        return { ref: d(h) };
      const f = i[1].defId ?? i[1].schema.id ?? `schema${t.counter++}`;
      return i[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${fo(f)}` };
    }
    const c = "#", l = `${c}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: c };
    const u = i[1].schema.id ?? `__schema${t.counter++}`;
    return { defId: u, ref: l + fo(u) };
  }, o = (i) => {
    if (i[1].schema.$ref)
      return;
    const a = i[1], { ref: c, defId: l } = r(i);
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
function Qi(t) {
  const e = t.anyOf;
  if (!Array.isArray(e) || e.length === 0 || t.type !== void 0)
    return;
  const n = [];
  for (const s of e) {
    if (!s || typeof s != "object")
      return;
    Qi(s);
    const r = Object.keys(s);
    if (r.length !== 1 || r[0] !== "type")
      return;
    const o = s.type;
    for (const i of Array.isArray(o) ? o : [o]) {
      if (typeof i != "string")
        return;
      n.includes(i) || n.push(i);
    }
  }
  delete t.anyOf, t.type = n.length === 1 ? n[0] : n;
}
const ea = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), po = ["oneOf", "anyOf"];
function mo(t) {
  const e = t.additionalProperties;
  return e === void 0 || e === !1 || typeof e != "object" || e === null ? null : Object.keys(e).length ? e : null;
}
function tr(t) {
  const e = [];
  for (const o of t) {
    if (typeof o != "object" || o.type !== "object")
      return null;
    for (const i in o)
      if (!ea.has(i))
        return null;
    e.push(o);
  }
  const n = {}, s = /* @__PURE__ */ new Set();
  for (const o of e) {
    for (const i in o.properties) {
      if (Object.prototype.hasOwnProperty.call(n, i))
        continue;
      const a = [];
      for (const l of e) {
        const u = l.properties?.[i] ?? mo(l);
        u != null && (a.some((h) => JSON.stringify(h) === JSON.stringify(u)) || a.push(u));
      }
      const c = a.length === 1 ? a[0] : tr(a) ?? { allOf: a };
      It(n, i, c);
    }
    for (const i of o.required ?? [])
      s.add(i);
  }
  const r = { type: "object", properties: n };
  if (s.size && (r.required = [...s]), e.every((o) => o.additionalProperties === !1))
    r.additionalProperties = !1;
  else {
    const o = [];
    for (const i of e) {
      const a = mo(i);
      a && !o.some((c) => JSON.stringify(c) === JSON.stringify(a)) && o.push(a);
    }
    o.length === 1 ? r.additionalProperties = o[0] : o.length > 1 && (r.additionalProperties = { allOf: o });
  }
  return r;
}
function bd(t) {
  const e = t.allOf;
  if (!Array.isArray(e) || e.length < 2)
    return;
  for (const r of ea)
    if (r in t)
      return;
  const n = e.filter((r) => po.some((o) => Array.isArray(r[o])));
  let s = null;
  if (!n.length)
    s = tr(e);
  else {
    const r = n[0], o = po.find((c) => Array.isArray(r[c]));
    if (Object.keys(r).length !== 1)
      return;
    const i = e.filter((c) => c !== r), a = r[o].map((c) => tr([...i, c]));
    if (a.some((c) => !c))
      return;
    s = { [o]: a };
  }
  s && (delete t.allOf, An(t, s));
}
function ta(t, e) {
  const n = t.seen.get(e);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const s = (a) => {
    const c = t.seen.get(a);
    if (c.ref === null)
      return;
    const l = c.def ?? c.schema, u = { ...l }, h = c.ref;
    if (c.ref = null, h) {
      s(h);
      const f = t.seen.get(h), p = f.schema;
      if (p.$ref && (t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0") ? (l.allOf = l.allOf ?? [], l.allOf.push(p)) : An(l, p), An(l, u), a._zod.parent === h)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in u || delete l[y];
      if (p.$ref && f.def)
        for (const y in l)
          y === "$ref" || y === "allOf" || y in f.def && JSON.stringify(l[y]) === JSON.stringify(f.def[y]) && delete l[y];
    }
    const d = a._zod.parent;
    if (d && d !== h) {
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
        Qi(a[1].def ?? a[1].schema);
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
          bd(l);
    }
  }
  const r = {};
  if (t.target === "draft-2020-12" ? r.$schema = "https://json-schema.org/draft/2020-12/schema" : t.target === "draft-07" ? r.$schema = "http://json-schema.org/draft-07/schema#" : t.target === "draft-04" ? r.$schema = "http://json-schema.org/draft-04/schema#" : t.target, t.external?.uri) {
    const a = t.external.registry.get(e)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    r.$id = t.external.uri(a);
  }
  An(r, n.defId ? n.schema : n.def ?? n.schema);
  const o = t.metadataRegistry.get(e)?.id;
  o !== void 0 && r.id === o && delete r.id;
  const i = t.external?.defs ?? {};
  if (!t.external || t.sharedEmitDoneFor !== t.external)
    for (const a of t.seen.entries()) {
      const c = a[1];
      c.def && c.defId && (c.def.id === c.defId && delete c.def.id, It(i, c.defId, c.def));
    }
  t.external && (t.sharedEmitDoneFor = t.external), t.external || Object.keys(i).length > 0 && (t.target === "draft-2020-12" ? r.$defs = i : r.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(r));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...e["~standard"],
        jsonSchema: {
          input: fs(e, "input", t.processors),
          output: fs(e, "output", t.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function Fe(t, e) {
  const n = e ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(t))
    return !1;
  n.seen.add(t);
  const s = t._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return Fe(s.element, n);
  if (s.type === "set")
    return Fe(s.valueType, n);
  if (s.type === "lazy")
    return Fe(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return Fe(s.innerType, n);
  if (s.type === "intersection")
    return Fe(s.left, n) || Fe(s.right, n);
  if (s.type === "record" || s.type === "map")
    return Fe(s.keyType, n) || Fe(s.valueType, n);
  if (s.type === "pipe")
    return t._zod.traits.has("$ZodCodec") ? !0 : Fe(s.in, n) || Fe(s.out, n);
  if (s.type === "object") {
    for (const r in s.shape)
      if (Fe(s.shape[r], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const r of s.options)
      if (Fe(r, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const r of s.items)
      if (Fe(r, n))
        return !0;
    return !!(s.rest && Fe(s.rest, n));
  }
  return !1;
}
const vd = (t, e = {}) => (n) => {
  const s = Yi({ ...n, processors: e });
  return Ee(t, s), qi(s, t), ta(s, t);
}, fs = (t, e, n = {}) => (s) => {
  const { libraryOptions: r, target: o } = s ?? {}, i = Yi({ ...r ?? {}, target: o, io: e, processors: n });
  return Ee(t, i), qi(i, t), ta(i, t);
}, hn = (t, e, n) => {
  (t[e] === void 0 || n > t[e]) && (t[e] = n);
}, dn = (t, e, n) => {
  (t[e] === void 0 || n < t[e]) && (t[e] = n);
}, go = (t, e) => {
  hn(t, "minimum", e), dn(t, "maximum", e);
}, na = (t, e) => {
  t.multipleOf ?? (t.multipleOf = []), t.multipleOf.includes(e) || t.multipleOf.push(e);
}, sa = (t, e) => {
  t.patterns ?? (t.patterns = /* @__PURE__ */ new Set()), t.patterns.add(e);
}, ra = (t, e) => {
  t.mime = t.mime ? t.mime.filter((n) => e.includes(n)) : [...e];
}, oa = (t, e) => {
  t.format = e, e.includes("int") && (t.isInt = !0);
}, bo = (t, e) => hn(t, "minimum", e.minimum), vo = (t, e) => dn(t, "maximum", e.maximum), yo = (t) => (e, n) => {
  oa(e, n.format);
  const [s, r] = t[n.format];
  hn(e, "minimum", s), dn(e, "maximum", r);
}, yd = {
  greater_than: (t, e) => hn(t, e.inclusive ? "minimum" : "exclusiveMinimum", e.value),
  less_than: (t, e) => dn(t, e.inclusive ? "maximum" : "exclusiveMaximum", e.value),
  multiple_of: (t, e) => na(t, e.value),
  number_format: yo(_i),
  bigint_format: yo(Ic),
  min_length: bo,
  max_length: vo,
  length_equals: (t, e) => go(t, e.length),
  min_size: bo,
  max_size: vo,
  size_equals: (t, e) => go(t, e.size),
  string_format: (t, e) => {
    oa(t, e.format), e.pattern && sa(t, e.pattern), (e.format === "base64" || e.format === "base64url") && (t.contentEncoding = e.format), (e.local || e.precision === -1) && (t.laxFormat = !0);
  },
  mime_type: (t, e) => ra(t, e.mime)
};
function nt(t) {
  const e = {}, n = t._zod.def, s = t._zod.traits.has("$ZodCheck") ? [t, ...n.checks ?? []] : n.checks ?? [];
  for (const o of s)
    yd[o._zod.def.check]?.(e, o._zod.def);
  const r = t._zod.bag;
  r.minimum !== void 0 && hn(e, "minimum", r.minimum), r.exclusiveMinimum !== void 0 && hn(e, "exclusiveMinimum", r.exclusiveMinimum), r.maximum !== void 0 && dn(e, "maximum", r.maximum), r.exclusiveMaximum !== void 0 && dn(e, "exclusiveMaximum", r.exclusiveMaximum), r.multipleOf !== void 0 && na(e, r.multipleOf), r.format !== void 0 && (e.format ?? (e.format = r.format), r.format.includes("int") && (e.isInt = !0)), r.mime && ra(e, r.mime);
  for (const o of r.patterns ?? [])
    sa(e, o);
  return e;
}
const wd = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, xd = /* @__PURE__ */ new Map([
  [Fi, Rl],
  [Er, Cl]
]), ia = (t) => xd.get(t) ?? t, kd = (t, e, n, s) => {
  const r = n;
  r.type = "string";
  const { minimum: o, maximum: i, format: a, patterns: c, contentEncoding: l, laxFormat: u } = nt(t);
  if (typeof o == "number" && (r.minLength = o), typeof i == "number" && (r.maxLength = i), a && (r.format = wd[a] ?? a, r.format === "" && delete r.format, (a === "time" || u) && delete r.format), l && (r.contentEncoding = l), c && c.size > 0) {
    const h = [...c].map(ia);
    h.length === 1 ? r.pattern = h[0].source : h.length > 1 && (r.allOf = [
      ...h.map((d) => ({
        ...e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, $d = (t, e, n, s) => {
  const r = n, { minimum: o, maximum: i, multipleOf: a, exclusiveMaximum: c, exclusiveMinimum: l, isInt: u } = nt(t);
  r.type = u ? "integer" : "number";
  const h = typeof l == "number" && l >= (o ?? Number.NEGATIVE_INFINITY), d = typeof c == "number" && c <= (i ?? Number.POSITIVE_INFINITY), f = e.target === "draft-04" || e.target === "openapi-3.0";
  if (h ? f ? (r.minimum = l, r.exclusiveMinimum = !0) : r.exclusiveMinimum = l : typeof o == "number" && (r.minimum = o), d ? f ? (r.maximum = c, r.exclusiveMaximum = !0) : r.exclusiveMaximum = c : typeof i == "number" && (r.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : At(t, e, r, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...y] = p;
    m !== void 0 && (r.multipleOf = m), y.length && (r.allOf = [...r.allOf ?? [], ...y.map((b) => ({ multipleOf: b }))]);
  }
}, Md = (t, e, n, s) => {
  n.type = "boolean";
}, Sd = (t, e, n, s) => {
  e.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, _d = (t, e, n, s) => {
  n.not = {};
}, zd = (t, e, n, s) => {
}, Ed = (t, e, n, s) => {
  const r = t._zod.def, o = Xs(r.entries);
  if (o.length === 0) {
    n.not = {};
    return;
  }
  o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), n.enum = o;
}, Od = (t, e, n, s) => {
  const r = t._zod.def;
  if (r.values.length === 0) {
    n.not = {};
    return;
  }
  const o = [];
  for (const i of r.values)
    if (i === void 0) {
      if (At(t, e, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (At(t, e, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      o.push(Number(i));
    } else
      o.push(i);
  if (o.length !== 0) if (o.length === 1) {
    const i = o[0];
    n.type = i === null ? "null" : typeof i, e.target === "draft-04" || e.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    o.every((i) => typeof i == "number") && (n.type = "number"), o.every((i) => typeof i == "string") && (n.type = "string"), o.every((i) => typeof i == "boolean") && (n.type = "boolean"), o.every((i) => i === null) && (n.type = "null"), n.enum = o;
}, Td = (t, e, n, s) => {
  At(t, e, n, s, "Custom types cannot be represented in JSON Schema");
}, Ad = (t, e, n, s) => {
  At(t, e, n, s, "Transforms cannot be represented in JSON Schema");
}, Pd = (t, e, n, s) => {
  const r = n, o = t._zod.def, { minimum: i, maximum: a } = nt(t);
  typeof i == "number" && (r.minItems = i), typeof a == "number" && (r.maxItems = a), r.type = "array", r.items = Ee(o.element, e, {
    ...s,
    path: [...s.path, "items"]
  });
};
function ps(t) {
  const e = t._zod.def;
  return e.type === "pipe" && e.in._zod.traits.has("$ZodTransform") ? ps(e.out) : e.type === "catch" ? ps(e.innerType) : t._zod.optin;
}
const Id = (t, e, n, s) => {
  const r = n, o = t._zod.def, i = o.shape;
  if (Object.getOwnPropertySymbols(i).length && At(t, e, r, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  r.type = "object", r.properties = {};
  for (const l in i)
    It(r.properties, l, Ee(i[l], e, {
      ...s,
      path: [...s.path, "properties", l]
    }));
  const c = [];
  for (const l of Object.keys(i)) {
    const u = o.shape[l];
    (e.io === "input" ? ps(u) === void 0 : u._zod.optout === void 0) && c.push(l);
  }
  c.length > 0 && (r.required = c), o.catchall?._zod.def.type === "never" ? r.additionalProperties = !1 : o.catchall ? o.catchall && (r.additionalProperties = Ee(o.catchall, e, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : e.io === "output" && (r.additionalProperties = !1);
}, Rd = (t, e, n, s) => {
  const r = t._zod.def, o = r.inclusive === !1, i = r.options.map((a, c) => Ee(a, e, {
    ...s,
    path: [...s.path, o ? "oneOf" : "anyOf", c]
  }));
  o ? n.oneOf = i : n.anyOf = i;
}, Cd = (t, e, n, s) => {
  const r = t._zod.def, o = Ee(r.left, e, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = Ee(r.right, e, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (l) => "allOf" in l && Object.keys(l).length === 1, c = [
    ...a(o) ? o.allOf : [o],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = c, e.intersections.push(c);
};
function nr(t, e, n) {
  if (e.$ref) {
    if (n.has(e))
      return e;
    n.add(e);
    const p = t.get(e)?.def;
    if (!p)
      return e;
    const m = nr(t, p, n);
    return m === p ? e : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = e[p];
    if (!Array.isArray(m))
      continue;
    const y = m.map((b) => nr(t, b, n));
    y.some((b, w) => b !== m[w]) && (e = { ...e, [p]: y });
  }
  const s = Array.isArray(e.type) ? e.type : [e.type], r = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), o = e.enum ?? (e.const !== void 0 ? [e.const] : void 0);
  if (!r && !o?.some((p) => typeof p == "number"))
    return e;
  const { minimum: i, maximum: a, exclusiveMinimum: c, exclusiveMaximum: l, multipleOf: u, format: h, id: d, ...f } = e;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), r && (f.type = "string", o || (f.pattern = (s.includes("number") ? Sr : Ul).source)), f;
}
const sr = /* @__PURE__ */ new WeakMap();
function jd(t) {
  const e = /* @__PURE__ */ new Map();
  for (const s of t.seen.values())
    s.def && !e.has(s.schema) && e.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of sr.get(t) ?? []) {
    const r = t.seen.get(s), o = (r?.def ?? r?.schema)?.propertyNames;
    if (!o || o === !0 || n.has(o))
      continue;
    const i = nr(e, o, /* @__PURE__ */ new Set());
    i !== o && n.set(o, i);
  }
  if (n.size)
    for (const s of t.seen.values())
      for (const r of [s.schema, s.def]) {
        const o = r && n.get(r.propertyNames);
        o && (r.propertyNames = o);
      }
}
const Nd = (t, e, n, s) => {
  const r = n, o = t._zod.def;
  r.type = "object";
  const i = o.keyType, a = nt(i).patterns;
  if (o.mode === "loose" && a && a.size > 0) {
    const u = Ee(o.valueType, e, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    r.patternProperties = {};
    for (const h of a)
      It(r.patternProperties, ia(h).source, u);
  } else {
    if (e.target === "draft-07" || e.target === "draft-2020-12") {
      r.propertyNames = Ee(o.keyType, e, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let u = sr.get(e);
      u || (u = [], sr.set(e, u), e.deferred.push(() => jd(e))), u.push(t);
    }
    r.additionalProperties = Ee(o.valueType, e, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const c = i._zod.values, l = e.io === "input" && ps(o.valueType) !== void 0;
  if (c && !o.partial && !l) {
    const u = [...c].filter((h) => typeof h == "string" || typeof h == "number");
    u.length > 0 && (r.required = u.map(String));
  }
}, Zd = (t, e, n, s) => {
  const r = t._zod.def, o = Ee(r.innerType, e, s), i = e.seen.get(t);
  e.target === "openapi-3.0" ? (i.ref = r.innerType, n.nullable = !0) : n.anyOf = [o, { type: "null" }];
}, Ld = (t, e, n, s) => {
  const r = t._zod.def;
  Ee(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, Or = /* @__PURE__ */ Symbol();
function aa(t, e, n, s, r) {
  let o = !1;
  const i = JSON.stringify(t, (a, c) => typeof c != "bigint" ? c : (o = !0, null));
  return o ? (At(e, n, s, r, "BigInt defaults cannot be represented in JSON Schema"), Or) : JSON.parse(i);
}
const Dd = (t, e, n, s) => {
  const r = t._zod.def;
  Ee(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  const i = aa(r.defaultValue, t, e, n, s);
  i !== Or && (n.default = i);
}, Fd = (t, e, n, s) => {
  const r = t._zod.def;
  Ee(r.innerType, e, s);
  const o = e.seen.get(t);
  if (o.ref = r.innerType, e.io !== "input")
    return;
  const i = aa(r.defaultValue, t, e, n, s);
  i !== Or && (n._prefault = i);
}, Wd = (t, e, n, s) => {
  const r = t._zod.def;
  Ee(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
  let i;
  try {
    i = r.catchValue(void 0);
  } catch {
    At(t, e, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, Ud = (t, e, n, s) => {
  const r = t._zod.def, o = r.in._zod.traits.has("$ZodTransform"), i = e.io === "input" ? o ? r.out : r.in : r.out;
  Ee(i, e, s);
  const a = e.seen.get(t);
  a.ref = i;
}, Gd = (t, e, n, s) => {
  const r = t._zod.def;
  Ee(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType, n.readOnly = !0;
}, ca = (t, e, n, s) => {
  const r = t._zod.def;
  Ee(r.innerType, e, s);
  const o = e.seen.get(t);
  o.ref = r.innerType;
}, wo = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Gn(t, e, n) {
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
const Bd = (t, e) => {
  tl.init(t, e), t.name = "ZodError";
  const n = Object.getPrototypeOf(t);
  wo.has(n) || (wo.add(n), Gn(n, "format", (s) => (r) => rl(s, r)), Gn(n, "flatten", (s) => (r) => sl(s, r)), Gn(n, "addIssue", (s) => (r) => {
    s.issues.push(r), s.message = JSON.stringify(s.issues, Ks, 2);
  }), Gn(n, "addIssues", (s) => (r) => {
    s.issues.push(...r), s.message = JSON.stringify(s.issues, Ks, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, et = /* @__PURE__ */ A("ZodError", Bd, void 0, {
  Parent: Error
}), Hd = /* @__PURE__ */ xr(et), Vd = /* @__PURE__ */ kr(et), Jd = /* @__PURE__ */ $r(et), Xd = /* @__PURE__ */ Mr(et), Kd = /* @__PURE__ */ ul(et), Yd = /* @__PURE__ */ hl(et), qd = /* @__PURE__ */ dl(et), Qd = /* @__PURE__ */ fl(et), ef = /* @__PURE__ */ pl(et), tf = /* @__PURE__ */ ml(et), nf = /* @__PURE__ */ gl(et), sf = /* @__PURE__ */ bl(et);
function rf() {
  ot.localeError || pt(wh());
}
function _s() {
  ot.memoizer || pt({ memoizer: bh() });
}
const ye = /* @__PURE__ */ A("ZodType", (t, e) => (rf(), be.init(t, e), t.def = e, t.type = e.type, t), {
  check(...t) {
    const e = this.def;
    return this.clone(Ve(e, {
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
    return Rt(this, t, e);
  },
  brand() {
    return this;
  },
  register(t, e) {
    return t.add(this, e), this;
  },
  refine(t, e) {
    return this.check(tp(t, e));
  },
  superRefine(t, e) {
    return this.check(np(t, e));
  },
  overwrite(t) {
    return this.check(/* @__PURE__ */ mn(t));
  },
  optional() {
    return Mo(this);
  },
  exactOptional() {
    return Wf(this);
  },
  nullable() {
    return So(this);
  },
  nullish() {
    return Mo(So(this));
  },
  nonoptional(t) {
    return Jf(this, t);
  },
  array() {
    return me(this);
  },
  or(t) {
    return zs([this, t]);
  },
  and(t) {
    return Zf(this, t);
  },
  transform(t) {
    return _o(this, Ff(t));
  },
  default(t) {
    return Bf(this, t);
  },
  prefault(t) {
    return Vf(this, t);
  },
  catch(t) {
    return Kf(this, t);
  },
  pipe(t) {
    return _o(this, t);
  },
  readonly() {
    return Qf(this);
  },
  describe(t) {
    const e = this.clone();
    return zn.add(e, { description: t }), e;
  },
  meta(...t) {
    if (t.length === 0)
      return zn.get(this);
    const e = this.clone();
    return zn.add(e, t[0]), e;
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
    return Ei(this, "~standard", {
      ...ji(this),
      jsonSchema: {
        input: fs(this, "input"),
        output: fs(this, "output")
      }
    });
  },
  set "~standard"(t) {
    Tt(this, "~standard", t);
  },
  parse: function t(e, n) {
    return Hd(this, e, n, { callee: t });
  },
  parseAsync: async function t(e, n) {
    return await Vd(this, e, n, { callee: t });
  },
  safeParse(t, e) {
    return Jd(this, t, e);
  },
  async safeParseAsync(t, e) {
    return Xd(this, t, e);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(t) {
    Tt(this, "spa", t);
  },
  validate(t, e) {
    return al(this, t, e);
  },
  validateAsync(t, e) {
    return ll(this, t, e);
  },
  encode: function t(e, n) {
    return Kd(this, e, n, { callee: t });
  },
  decode: function t(e, n) {
    return Yd(this, e, n, { callee: t });
  },
  encodeAsync: async function t(e, n) {
    return await qd(this, e, n, { callee: t });
  },
  decodeAsync: async function t(e, n) {
    return await Qd(this, e, n, { callee: t });
  },
  safeEncode(t, e) {
    return ef(this, t, e);
  },
  safeDecode(t, e) {
    return tf(this, t, e);
  },
  async safeEncodeAsync(t, e) {
    return nf(this, t, e);
  },
  async safeDecodeAsync(t, e) {
    return sf(this, t, e);
  },
  toJSONSchema(t) {
    return vd(this, {})(t);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return zn.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), la = /* @__PURE__ */ A(
  "_ZodString",
  (t, e) => {
    zr.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => kd(t, n, s);
  },
  /* @__PURE__ */ Oi({
    format: (t) => nt(t).format ?? null,
    minLength: (t) => nt(t).minimum ?? null,
    maxLength: (t) => nt(t).maximum ?? null
  }, {
    regex(...t) {
      return this.check(/* @__PURE__ */ nd(...t));
    },
    includes(...t) {
      return this.check(/* @__PURE__ */ od(...t));
    },
    startsWith(...t) {
      return this.check(/* @__PURE__ */ id(...t));
    },
    endsWith(...t) {
      return this.check(/* @__PURE__ */ ad(...t));
    },
    min(...t) {
      return this.check(/* @__PURE__ */ ds(...t));
    },
    max(...t) {
      return this.check(/* @__PURE__ */ Xi(...t));
    },
    length(...t) {
      return this.check(/* @__PURE__ */ Ki(...t));
    },
    nonempty(...t) {
      return this.check(/* @__PURE__ */ ds(1, ...t));
    },
    lowercase(t) {
      return this.check(/* @__PURE__ */ sd(t));
    },
    uppercase(t) {
      return this.check(/* @__PURE__ */ rd(t));
    },
    trim() {
      return this.check(/* @__PURE__ */ ld());
    },
    normalize(...t) {
      return this.check(/* @__PURE__ */ cd(...t));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ ud());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ hd());
    },
    slugify() {
      return this.check(/* @__PURE__ */ dd());
    }
  })
), of = /* @__PURE__ */ A("ZodString", (t, e) => {
  zr.init(t, e), la.init(t, e);
}, {
  email(t) {
    return this.check(/* @__PURE__ */ Mh(hf, t));
  },
  url(t) {
    return this.check(/* @__PURE__ */ Th(ff, t));
  },
  jwt(t) {
    return this.check(/* @__PURE__ */ Bh(Ef, t));
  },
  emoji(t) {
    return this.check(/* @__PURE__ */ Ah(pf, t));
  },
  guid(t) {
    return this.check(/* @__PURE__ */ Sh(df, t));
  },
  uuid(t) {
    return this.check(/* @__PURE__ */ _h(Bn, t));
  },
  uuidv4(t) {
    return this.check(/* @__PURE__ */ zh(Bn, t));
  },
  uuidv6(t) {
    return this.check(/* @__PURE__ */ Eh(Bn, t));
  },
  uuidv7(t) {
    return this.check(/* @__PURE__ */ Oh(Bn, t));
  },
  nanoid(t) {
    return this.check(/* @__PURE__ */ Ph(mf, t));
  },
  cuid(t) {
    return this.check(/* @__PURE__ */ Ih(gf, t));
  },
  cuid2(t) {
    return this.check(/* @__PURE__ */ Rh(bf, t));
  },
  ulid(t) {
    return this.check(/* @__PURE__ */ Ch(vf, t));
  },
  base64(t) {
    return this.check(/* @__PURE__ */ Wh(Sf, t));
  },
  base64url(t) {
    return this.check(/* @__PURE__ */ Uh(_f, t));
  },
  xid(t) {
    return this.check(/* @__PURE__ */ jh(yf, t));
  },
  ksuid(t) {
    return this.check(/* @__PURE__ */ Nh(wf, t));
  },
  ipv4(t) {
    return this.check(/* @__PURE__ */ Zh(xf, t));
  },
  ipv6(t) {
    return this.check(/* @__PURE__ */ Lh(kf, t));
  },
  cidrv4(t) {
    return this.check(/* @__PURE__ */ Dh($f, t));
  },
  cidrv6(t) {
    return this.check(/* @__PURE__ */ Fh(Mf, t));
  },
  e164(t) {
    return this.check(/* @__PURE__ */ Gh(zf, t));
  },
  datetime(t) {
    return this.check(/* @__PURE__ */ Hh(af, t));
  },
  date(t) {
    return this.check(/* @__PURE__ */ Vh(cf, t));
  },
  time(t) {
    return this.check(/* @__PURE__ */ Jh(lf, t));
  },
  duration(t) {
    return this.check(/* @__PURE__ */ Xh(uf, t));
  }
});
function Le(t) {
  return /* @__PURE__ */ $h(of, t);
}
const we = /* @__PURE__ */ A("ZodStringFormat", (t, e) => {
  ve.init(t, e), la.init(t, e);
}), af = /* @__PURE__ */ A("ZodISODateTime", (t, e) => {
  Su.init(t, e), we.init(t, e);
}), cf = /* @__PURE__ */ A("ZodISODate", (t, e) => {
  _u.init(t, e), we.init(t, e);
}), lf = /* @__PURE__ */ A("ZodISOTime", (t, e) => {
  zu.init(t, e), we.init(t, e);
}), uf = /* @__PURE__ */ A("ZodISODuration", (t, e) => {
  Eu.init(t, e), we.init(t, e);
}), hf = /* @__PURE__ */ A("ZodEmail", (t, e) => {
  hu.init(t, e), we.init(t, e);
}), df = /* @__PURE__ */ A("ZodGUID", (t, e) => {
  lu.init(t, e), we.init(t, e);
}), Bn = /* @__PURE__ */ A("ZodUUID", (t, e) => {
  uu.init(t, e), we.init(t, e);
}), ff = /* @__PURE__ */ A("ZodURL", (t, e) => {
  bu.init(t, e), we.init(t, e);
}), pf = /* @__PURE__ */ A("ZodEmoji", (t, e) => {
  vu.init(t, e), we.init(t, e);
}), mf = /* @__PURE__ */ A("ZodNanoID", (t, e) => {
  yu.init(t, e), we.init(t, e);
}), gf = /* @__PURE__ */ A("ZodCUID", (t, e) => {
  wu.init(t, e), we.init(t, e);
}), bf = /* @__PURE__ */ A("ZodCUID2", (t, e) => {
  xu.init(t, e), we.init(t, e);
}), vf = /* @__PURE__ */ A("ZodULID", (t, e) => {
  ku.init(t, e), we.init(t, e);
}), yf = /* @__PURE__ */ A("ZodXID", (t, e) => {
  $u.init(t, e), we.init(t, e);
}), wf = /* @__PURE__ */ A("ZodKSUID", (t, e) => {
  Mu.init(t, e), we.init(t, e);
}), xf = /* @__PURE__ */ A("ZodIPv4", (t, e) => {
  Ou.init(t, e), we.init(t, e);
}), kf = /* @__PURE__ */ A("ZodIPv6", (t, e) => {
  Au.init(t, e), we.init(t, e);
}), $f = /* @__PURE__ */ A("ZodCIDRv4", (t, e) => {
  Pu.init(t, e), we.init(t, e);
}), Mf = /* @__PURE__ */ A("ZodCIDRv6", (t, e) => {
  Ru.init(t, e), we.init(t, e);
}), Sf = /* @__PURE__ */ A("ZodBase64", (t, e) => {
  Cu.init(t, e), we.init(t, e);
}), _f = /* @__PURE__ */ A("ZodBase64URL", (t, e) => {
  Nu.init(t, e), we.init(t, e);
}), zf = /* @__PURE__ */ A("ZodE164", (t, e) => {
  Zu.init(t, e), we.init(t, e);
}), Ef = /* @__PURE__ */ A("ZodJWT", (t, e) => {
  Du.init(t, e), we.init(t, e);
}), ua = /* @__PURE__ */ A(
  "ZodNumber",
  (t, e) => {
    Wi.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => $d(t, n, s, r), t.isFinite = !0;
  },
  /* @__PURE__ */ Oi({
    minValue: (t) => {
      const { minimum: e, exclusiveMinimum: n } = nt(t);
      return Math.max(e ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (t) => {
      const { maximum: e, exclusiveMaximum: n } = nt(t);
      return Math.min(e ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (t) => {
      const { isInt: e, multipleOf: n } = nt(t);
      return !!e || !!n?.some(Number.isSafeInteger);
    },
    format: (t) => nt(t).format ?? null
  }, {
    gt(t, e) {
      return this.check(/* @__PURE__ */ uo(t, e));
    },
    gte(t, e) {
      return this.check(/* @__PURE__ */ Zs(t, e));
    },
    min(t, e) {
      return this.check(/* @__PURE__ */ Zs(t, e));
    },
    lt(t, e) {
      return this.check(/* @__PURE__ */ lo(t, e));
    },
    lte(t, e) {
      return this.check(/* @__PURE__ */ Ns(t, e));
    },
    max(t, e) {
      return this.check(/* @__PURE__ */ Ns(t, e));
    },
    int(t) {
      return this.check(xo(t));
    },
    safe(t) {
      return this.check(xo(t));
    },
    positive(t) {
      return this.check(/* @__PURE__ */ uo(0, t));
    },
    nonnegative(t) {
      return this.check(/* @__PURE__ */ Zs(0, t));
    },
    negative(t) {
      return this.check(/* @__PURE__ */ lo(0, t));
    },
    nonpositive(t) {
      return this.check(/* @__PURE__ */ Ns(0, t));
    },
    multipleOf(t, e) {
      return this.check(/* @__PURE__ */ ho(t, e));
    },
    step(t, e) {
      return this.check(/* @__PURE__ */ ho(t, e));
    },
    finite() {
      return this;
    }
  })
);
function Tr(t) {
  return /* @__PURE__ */ Kh(ua, t);
}
const Of = /* @__PURE__ */ A("ZodNumberFormat", (t, e) => {
  Fu.init(t, e), ua.init(t, e);
});
function xo(t) {
  return /* @__PURE__ */ Yh(Of, t);
}
const Tf = /* @__PURE__ */ A("ZodBoolean", (t, e) => {
  Wu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Md(t, n, s);
});
function gn(t) {
  return /* @__PURE__ */ qh(Tf, t);
}
const Af = /* @__PURE__ */ A("ZodNull", (t, e) => {
  Uu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Sd(t, n, s);
});
function Pf(t) {
  return /* @__PURE__ */ Qh(Af, t);
}
const If = /* @__PURE__ */ A("ZodUnknown", (t, e) => {
  Gu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => zd();
});
function ms() {
  return /* @__PURE__ */ ed(If);
}
const Rf = /* @__PURE__ */ A("ZodNever", (t, e) => {
  Bu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => _d(t, n, s);
});
function ha(t) {
  return /* @__PURE__ */ td(Rf, t);
}
const Cf = /* @__PURE__ */ A("ZodArray", (t, e) => {
  _s(), Ju.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Pd(t, n, s, r), t.element = e.element;
}, {
  min(t, e) {
    return this.check(/* @__PURE__ */ ds(t, e));
  },
  nonempty(t) {
    return this.check(/* @__PURE__ */ ds(1, t));
  },
  max(t, e) {
    return this.check(/* @__PURE__ */ Xi(t, e));
  },
  length(t, e) {
    return this.check(/* @__PURE__ */ Ki(t, e));
  },
  unwrap() {
    return this.element;
  }
});
function me(t, e) {
  return /* @__PURE__ */ fd(Cf, t, e);
}
const da = /* @__PURE__ */ A("ZodObject", (t, e) => {
  _s(), Yu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Id(t, n, s, r), Vc(t, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return mt(Object.keys(this._zod.def.shape));
  },
  catchall(t) {
    return this.clone(Ve(this._zod.def, { catchall: t }));
  },
  passthrough() {
    return this.clone(Ve(this._zod.def, { catchall: ms() }));
  },
  loose() {
    return this.clone(Ve(this._zod.def, { catchall: ms() }));
  },
  strict() {
    return this.clone(Ve(this._zod.def, { catchall: ha() }));
  },
  strip() {
    return this.clone(Ve(this._zod.def, { catchall: void 0 }));
  },
  extend(t) {
    return jc(this, t);
  },
  safeExtend(t) {
    return Nc(this, t);
  },
  merge(t) {
    return Zc(this, t);
  },
  pick(t) {
    return Rc(this, t);
  },
  omit(t) {
    return Cc(this, t);
  },
  partial(...t) {
    return Br(fa, this, t[0]);
  },
  exactPartial(...t) {
    return Br(pa, this, t[0], "exactPartial");
  },
  required(...t) {
    return Lc(ma, this, t[0]);
  }
});
function Ne(t, e) {
  return new da({
    type: "object",
    shape: t,
    catchall: ha(),
    ...Y(e)
  });
}
function ko(t, e) {
  return new da({
    type: "object",
    shape: t,
    catchall: ms(),
    ...Y(e)
  });
}
const jf = /* @__PURE__ */ A("ZodUnion", (t, e) => {
  qu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Rd(t, n, s, r), t.options = e.options;
});
function zs(t, e) {
  return new jf({
    type: "union",
    options: t,
    ...Y(e)
  });
}
const Nf = /* @__PURE__ */ A("ZodIntersection", (t, e) => {
  Qu.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Cd(t, n, s, r);
});
function Zf(t, e) {
  return new Nf({
    type: "intersection",
    left: t,
    right: e
  });
}
const $o = /* @__PURE__ */ A("ZodRecord", (t, e) => {
  _s(), eh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Nd(t, n, s, r), t.keyType = e.keyType, t.valueType = e.valueType;
});
function gs(t, e, n) {
  return !e || !e._zod ? new $o({
    type: "record",
    keyType: Le(),
    valueType: t,
    ...Y(e)
  }) : new $o({
    type: "record",
    keyType: t,
    valueType: e,
    ...Y(n)
  });
}
const rr = /* @__PURE__ */ A("ZodEnum", (t, e) => {
  th.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (s, r, o) => Ed(t, s, r), t.enum = e.entries, t.options = [...t._zod.values];
  const n = new Set(Object.keys(e.entries));
  t.extract = (s, r) => {
    const o = {};
    for (const i of s)
      if (n.has(i))
        o[i] = e.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new rr({
      ...e,
      checks: [],
      ...Y(r),
      entries: o
    });
  }, t.exclude = (s, r) => {
    const o = { ...e.entries };
    for (const i of s)
      if (n.has(i))
        delete o[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new rr({
      ...e,
      checks: [],
      ...Y(r),
      entries: o
    });
  };
});
function mt(t, e) {
  const n = Array.isArray(t) ? Object.fromEntries(t.map((s) => [s, s])) : t;
  return new rr({
    type: "enum",
    entries: n,
    ...Y(e)
  });
}
const Lf = /* @__PURE__ */ A("ZodLiteral", (t, e) => {
  nh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Od(t, n, s, r), t.values = new Set(e.values), Object.defineProperty(t, "value", {
    get() {
      if (e.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return e.values[0];
    }
  });
});
function fn(t, e) {
  return new Lf({
    type: "literal",
    values: Array.isArray(t) ? t : [t],
    ...Y(e)
  });
}
const Df = /* @__PURE__ */ A("ZodTransform", (t, e) => {
  _s(), sh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Ad(t, n, s, r), t._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Ti(t.constructor.name);
    n.addIssue = (o) => {
      if (typeof o == "string")
        n.issues.push(Cn(o, n.value, e));
      else {
        const i = o;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = t), n.issues.push(Cn(i));
      }
    };
    const r = e.transform(n.value, n);
    return r instanceof Promise ? r.then((o) => (n.value = o, n)) : (n.value = r, n);
  };
});
function Ff(t) {
  return new Df({
    type: "transform",
    transform: t
  });
}
const fa = /* @__PURE__ */ A("ZodOptional", (t, e) => {
  Bi.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => ca(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Mo(t) {
  return new fa({
    type: "optional",
    innerType: t
  });
}
const pa = /* @__PURE__ */ A("ZodExactOptional", (t, e) => {
  rh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => ca(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Wf(t) {
  return new pa({
    type: "optional",
    innerType: t
  });
}
const Uf = /* @__PURE__ */ A("ZodNullable", (t, e) => {
  oh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Zd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function So(t) {
  return new Uf({
    type: "nullable",
    innerType: t
  });
}
const Gf = /* @__PURE__ */ A("ZodDefault", (t, e) => {
  ih.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Dd(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeDefault = t.unwrap;
});
function Bf(t, e) {
  return new Gf({
    type: "default",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Mi(e);
    }
  });
}
const Hf = /* @__PURE__ */ A("ZodPrefault", (t, e) => {
  ah.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Fd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Vf(t, e) {
  return new Hf({
    type: "prefault",
    innerType: t,
    get defaultValue() {
      return typeof e == "function" ? e() : Mi(e);
    }
  });
}
const ma = /* @__PURE__ */ A("ZodNonOptional", (t, e) => {
  ch.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Ld(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Jf(t, e) {
  return new ma({
    type: "nonoptional",
    innerType: t,
    ...Y(e)
  });
}
const Xf = /* @__PURE__ */ A("ZodCatch", (t, e) => {
  lh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Wd(t, n, s, r), t.unwrap = () => t._zod.def.innerType, t.removeCatch = t.unwrap;
});
function Kf(t, e) {
  return new Xf({
    type: "catch",
    innerType: t,
    catchValue: typeof e == "function" ? e : Xc(e)
  });
}
const Yf = /* @__PURE__ */ A("ZodPipe", (t, e) => {
  uh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Ud(t, n, s, r), t.in = e.in, t.out = e.out;
});
function _o(t, e) {
  return new Yf({
    type: "pipe",
    in: t,
    out: e
    // ...util.normalizeParams(params),
  });
}
const qf = /* @__PURE__ */ A("ZodReadonly", (t, e) => {
  hh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Gd(t, n, s, r), t.unwrap = () => t._zod.def.innerType;
});
function Qf(t) {
  return new qf({
    type: "readonly",
    innerType: t
  });
}
const ep = /* @__PURE__ */ A("ZodCustom", (t, e) => {
  dh.init(t, e), ye.init(t, e), t._zod.processJSONSchema = (n, s, r) => Td(t, n, s, r);
});
function tp(t, e = {}) {
  return /* @__PURE__ */ pd(ep, t, e);
}
function np(t, e) {
  return /* @__PURE__ */ md(t, e);
}
const sp = /^[a-z][a-z0-9-]*$/, Es = ["idle", "active", "busy", "ok", "error", "off"], ga = ["idle", "active", "error", "off"], pn = ["added", "changed", "removed"], rp = ["added", "changed", "removed", "none"], it = Le().regex(sp).describe("Lowercase letters, digits and hyphens, starting with a letter"), Ke = Le().min(1).describe("Id of an object in this scene"), Je = (t) => Le().min(1).max(t), ba = Ne({
  file: Le().min(1).describe("Path relative to the repository root"),
  line: Tr().int().min(1).optional(),
  symbol: Le().min(1).optional()
}), va = gs(Le().min(G.dataKey.min).max(G.dataKey.max), zs([Le().max(G.valueText.hard), Tr(), gn()])).meta({ maxProperties: G.dataEntries.hard }), op = mt(pn), Ht = {
  note: Je(G.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: me(ba).max(G.refEntries.hard).optional(),
  data: va.optional(),
  change: op.optional().describe("What the work did to this object")
}, Vt = Je(G.label.hard), Ar = Je(G.sublabel.hard), ip = Ne({
  status: mt(Es).nullable().optional(),
  badge: Je(G.badge.hard).nullable().optional(),
  label: Vt.nullable().optional(),
  sublabel: Ar.nullable().optional()
}), ap = Ne({
  at: Ke,
  text: Je(G.calloutText.hard)
}), cp = {
  say: Je(G.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: Je(G.part.hard).optional().describe("Starts a chapter with this title"),
  title: Je(G.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: me(Ke).optional(),
  hide: me(Ke).optional(),
  set: gs(Ke, ip).optional(),
  mark: gs(Ke, mt(rp)).optional(),
  camera: zs([fn("all"), me(Ke).min(1)]).optional(),
  focus: me(Ke).min(1).optional(),
  pulse: me(Ke).optional(),
  callout: me(ap).max(G.calloutsPerStep.hard).optional()
}, Pr = Je(G.sceneTitle.hard), ya = Je(G.summary.hard);
function wa(t, e, n) {
  const s = Ne({ ...cp, ...n });
  return Ne({
    version: fn(1).optional(),
    id: it.optional(),
    template: fn(t),
    title: Pr,
    summary: ya.optional(),
    ...e,
    steps: me(s).min(G.stepsHard.min).max(G.stepsHard.max)
  });
}
const zo = Ne({
  version: fn(1),
  title: Pr,
  scenes: me(ms()).min(G.scenesHard.min).max(G.scenesHard.max)
}), Eo = ko({
  version: fn(1).optional(),
  id: it.optional(),
  template: Le(),
  title: Pr,
  summary: ya.optional(),
  steps: me(
    ko({
      say: Je(G.say.hard).optional(),
      part: Je(G.part.hard).optional(),
      title: Je(G.stepTitle.hard).optional()
    })
  ).min(G.stepsHard.min).max(G.stepsHard.max)
});
function bs(t) {
  return /^[aeiou]/.test(t) ? `an ${t}` : `a ${t}`;
}
function vs(t) {
  return `${t[0]?.toUpperCase() ?? ""}${t.slice(1)}`;
}
function z(t) {
  return JSON.stringify(t);
}
function Ae(t) {
  return t.map(z).join(", ");
}
function lp(t, e) {
  if (t === e) return 0;
  const n = t.length + 1, s = e.length + 1;
  let r = new Array(s), o = new Array(s);
  for (let i = 0; i < s; i++) r[i] = i;
  for (let i = 1; i < n; i++) {
    o[0] = i;
    for (let a = 1; a < s; a++) {
      const c = t[i - 1] === e[a - 1] ? 0 : 1;
      o[a] = Math.min((r[a] ?? 0) + 1, (o[a - 1] ?? 0) + 1, (r[a - 1] ?? 0) + c);
    }
    [r, o] = [o, r];
  }
  return r[s - 1] ?? 0;
}
function up(t, e) {
  let n, s = 1 / 0;
  const r = t.toLowerCase();
  for (const i of e) {
    const a = lp(r, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const o = Math.max(2, Math.ceil(t.length / 3));
  if (s <= o || n.toLowerCase().includes(r) || r.includes(n.toLowerCase())) return n;
}
function qe(t, e) {
  const n = up(t, e);
  return n === void 0 ? void 0 : `Did you mean ${z(n)}?`;
}
function Ls(t) {
  return t === null ? "null" : Array.isArray(t) ? "an array" : typeof t == "string" ? `the text ${z(t.length > 40 ? `${t.slice(0, 40)}…` : t)}` : typeof t == "number" ? `the number ${String(t)}` : typeof t == "boolean" ? `the value ${String(t)}` : typeof t == "object" ? "an object" : "nothing";
}
function hp(t) {
  if (!Number.isFinite(t)) return String(t);
  const e = String(t), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(e);
  if (!n) return e;
  const s = n[1] ?? "", r = `${n[2] ?? ""}${n[3] ?? ""}`, o = Number(n[4]) - (n[3]?.length ?? 0);
  if (o >= 0) return `${s}${r}${"0".repeat(o)}`;
  const i = r.length + o;
  return i > 0 ? `${s}${r.slice(0, i)}.${r.slice(i)}` : `${s}0.${"0".repeat(-i)}${r}`;
}
function jn(t) {
  return typeof t != "object" || t === null ? void 0 : t._zod?.def;
}
function En(t) {
  let e = t;
  for (let n = 0; n < 20; n++) {
    const s = jn(e);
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
function Oo(t, e) {
  const n = jn(t);
  if (n?.type !== "union" || !n.options) return t;
  for (const s of n.options) {
    const r = En(s), o = jn(r);
    if (o?.type === "object" && typeof e == "object" && e !== null && !Array.isArray(e) || o?.type === "array" && Array.isArray(e)) return r;
  }
  return t;
}
function dp(t, e, n) {
  let s = En(t), r = n;
  for (const o of e) {
    s = En(Oo(s, r));
    const i = jn(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof o == "string")
      s = i.shape[o];
    else if (i.type === "array" && typeof o == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    r = xa(r, [o]), s = En(s);
  }
  return En(Oo(s, r));
}
function fp(t, e, n) {
  const s = jn(dp(t, e, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function xa(t, e) {
  let n = t;
  for (const s of e) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function or(t) {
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
function pp(t) {
  for (let e = t.length - 1; e >= 0; e--) {
    const n = t[e];
    if (typeof n == "string") return n;
  }
  return "value";
}
function To(t) {
  const e = [];
  for (const s of t) {
    const r = s[0];
    r && (r.code === "invalid_type" ? e.push(or(r.expected)) : r.code === "invalid_value" && e.push(r.values.map((o) => JSON.stringify(o)).join(" or ")));
  }
  const n = [...new Set(e)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function mp(t) {
  const e = t.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${z(e === "" ? "node-1" : e)}.`;
}
const gp = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Os(t, e, n, s, r = []) {
  for (const o of t) {
    const i = [...r, ...o.path];
    bp(o, i, e, n, s);
  }
}
function bp(t, e, n, s, r) {
  const o = xa(s, e), i = pp(e);
  switch (t.code) {
    case "unrecognized_keys": {
      const a = fp(n, e, s);
      for (const c of t.keys) {
        const u = qe(c, a) ?? (a.length > 0 ? `Allowed fields here: ${Ae(a)}.` : void 0);
        r.error([...e, c], `Unknown field ${z(c)}.`, u);
      }
      return;
    }
    case "invalid_type": {
      o === void 0 ? r.error(e, `Missing required field ${z(i)}.`, `Add ${z(i)} as ${or(t.expected)}.`) : r.error(e, `Expected ${or(t.expected)}, got ${Ls(o)}.`);
      return;
    }
    case "invalid_value": {
      const a = t.values.map((u) => JSON.stringify(u));
      if (o === void 0) {
        r.error(e, `Missing required field ${z(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const l = [typeof o == "string" ? qe(o, t.values.filter((u) => typeof u == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      r.error(e, `${vs(Ls(o))} is not allowed for ${z(i)}.`, l);
      return;
    }
    case "too_small": {
      t.origin === "string" ? r.error(e, `${z(i)} must not be empty.`) : t.origin === "array" || t.origin === "set" ? r.error(e, `${z(i)} needs at least ${String(t.minimum)} ${Number(t.minimum) === 1 ? "entry" : "entries"}.`, gp[i]) : r.error(e, `${z(i)} must be at least ${String(t.minimum)}.`);
      return;
    }
    case "too_big": {
      if (t.origin === "string") {
        const a = typeof o == "string" ? o.length : 0;
        r.error(e, `${z(i)} is ${String(a)} characters long; the limit is ${String(t.maximum)}.`, "Shorten the text.");
      } else if (t.origin === "array" || t.origin === "set") {
        const a = Array.isArray(o) ? o.length : 0;
        r.error(e, `${z(i)} has ${String(a)} entries; the limit is ${String(t.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        r.error(e, `${z(i)} must be at most ${String(t.maximum)}.`);
      return;
    }
    case "invalid_format": {
      t.format === "regex" && typeof o == "string" ? r.error(e, `${z(o)} is not a valid id.`, mp(o)) : r.error(e, `${z(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = t.errors.find((c) => c.some((l) => l.path.length > 0));
      if (a && o !== void 0 && typeof o == "object") {
        Os(a, n, s, r, e);
        return;
      }
      o === void 0 ? r.error(e, `Missing required field ${z(i)}.`, `Use ${To(t.errors)}.`) : r.error(e, `${vs(Ls(o))} is not allowed for ${z(i)}.`, `Use ${To(t.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(e[e.length - 1]);
      e[e.length - 2] === "data" ? r.error(e, `The key ${z(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : r.error(e, a === "" ? "An empty key names no object." : `The key ${z(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      r.error(e, t.message);
  }
}
function vp(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t) && Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Ao(t) {
  return Object.prototype.hasOwnProperty.call(t, "scenes");
}
function Hn(t) {
  return [.../* @__PURE__ */ new Set([...t.drawn.keys(), ...t.named])];
}
function ka(t, e, n, s) {
  if (typeof t != "object" || t === null || Array.isArray(t)) {
    e.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const r = t, o = r.template;
  if (o === void 0) {
    e.error(["template"], 'Missing required field "template".', `Use one of: ${Ae(Hn(s))}.`);
    return;
  }
  if (typeof o != "string") {
    e.error(["template"], '"template" must be text.', `Use one of: ${Ae(Hn(s))}.`);
    return;
  }
  !n && r.version === void 0 && e.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const i = s.drawn.get(o);
  if (i) {
    const c = e.errors.length, l = i.validate(t, { sink: e, inDeck: n });
    return l && e.errors.length === c ? l : void 0;
  }
  if (s.named.includes(o)) {
    e.warn(
      ["template"],
      `The template ${z(o)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${Ae([...s.drawn.keys()])}.`
    );
    const c = Eo.safeParse(t);
    if (!c.success) {
      Os(c.error.issues, Eo, t, e);
      return;
    }
    return { ...c.data, version: 1 };
  }
  const a = qe(o, Hn(s));
  e.error(["template"], `Unknown template ${z(o)}.`, `${a ? `${a} ` : ""}Templates: ${Ae(Hn(s))}.`);
}
function yp(t) {
  const { version: e, ...n } = t;
  return { version: 1, ...n };
}
function wp(t, e, n) {
  const s = zo.safeParse(t);
  if (!s.success && (Os(s.error.issues, zo, t, e), !Array.isArray(t.scenes)))
    return;
  const r = Array.isArray(t.scenes) ? t.scenes : [];
  r.length > G.scenesRecommended && e.warn(["scenes"], `The deck has ${String(r.length)} scenes; up to ${String(G.scenesRecommended)} reads best.`);
  const o = /* @__PURE__ */ new Map(), i = [];
  if (r.forEach((a, c) => {
    const l = e.child(["scenes", c]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const h = a.id;
      if (h === void 0)
        l.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof h == "string") {
        const d = o.get(h);
        d !== void 0 ? l.error(["id"], `The scene id ${z(h)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : o.set(h, c);
      }
    }
    const u = ka(a, l, !0, n);
    u && i.push(yp(u));
  }), !(e.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function xp(t, e) {
  const n = new mr();
  let s;
  try {
    vp(t) ? s = wp(t, n, e) : s = ka(t, n, !1, e);
  } catch (r) {
    n.error([], `The visuals library failed while checking this input (${r instanceof Error ? r.message : String(r)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class kp {
  constructor(e, n) {
    this.value = e, this.isDeck = Ao(e);
    const s = Ao(e) ? e.scenes : [e];
    this.title = e.title;
    let r = 0;
    s.forEach((o, i) => {
      const a = n(o), c = { index: i, scene: o, engine: a, first: r };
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
    const n = this.at(e), s = n.scene.engine.seeds(n.step);
    return n.step === 0 && n.scene.index > 0 && s.push({ id: "scene", kind: "scene", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } }), s;
  }
  timeline(e, n, s = "full") {
    const r = { motion: s, kinds: this.at(e).scene.engine.kinds };
    return n && (r.retiming = n), yi(this.seeds(e), r);
  }
  stepInfo(e, n) {
    const s = this.at(e), r = s.scene.scene.steps;
    let o = null;
    for (let c = s.step; c >= 0; c--) {
      const l = r[c]?.part;
      if (l !== void 0) {
        o = l;
        break;
      }
    }
    const i = r[s.step], a = this.timeline(e, n);
    return {
      index: e,
      sceneId: s.scene.scene.id ?? null,
      sceneTitle: s.scene.scene.title,
      step: s.step,
      part: o,
      chapterStart: i?.part !== void 0,
      title: i?.title ?? null,
      say: i?.say ?? null,
      actions: a.actions,
      minMs: a.runEnd
    };
  }
}
function $p(t, e) {
  const n = t.width > dt.width, s = t.height > dt.height;
  if (!n && !s) return;
  const r = Math.ceil(t.width), o = Math.ceil(t.height), i = [n ? `${String(r)} label sizes wide (the budget is ${String(dt.width)})` : "", s ? `${String(o)} label sizes high (the budget is ${String(dt.height)})` : ""].filter(Boolean).join(" and "), a = [n ? t.narrower : "", s ? t.lower : ""].filter(Boolean).join(" ");
  e.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(dt.text)} px in a picture of ${dt.picture}.`, a);
}
function $a(t) {
  return {
    name: t.name,
    summary: t.summary,
    example: t.example,
    schema: t.schema,
    css: t.css ?? "",
    validate(e, n) {
      const s = t.schema.safeParse(e);
      if (!s.success) {
        Os(s.error.issues, t.schema, e, n.sink);
        return;
      }
      const r = t.normalise(s.data), o = n.sink.errors.length;
      if (t.check(s.data, r, n), n.sink.errors.length > o) return;
      const i = t.size?.(r) ?? null;
      return i && $p(i, n.sink), r;
    },
    engine(e) {
      return t.engine(e);
    }
  };
}
function We(t, e, n, s, r) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && t.warn(e, `${r} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function Et(t, e, n) {
  if (We(t, [...e, "label"], n.label, G.label, "The label"), We(t, [...e, "sublabel"], n.sublabel, G.sublabel, "The sublabel"), We(t, [...e, "note"], n.note, G.note, "The note"), n.ref && n.ref.length > G.refEntries.recommended && t.warn([...e, "ref"], `${String(n.ref.length)} code references; up to ${String(G.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > G.dataEntries.hard ? t.error([...e, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(G.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > G.dataEntries.recommended && t.warn([...e, "data"], `"data" has ${String(s.length)} entries; up to ${String(G.dataEntries.recommended)} reads best.`);
    for (const [r, o] of s) {
      const i = String(o);
      i.length > G.valueText.hard ? t.error([...e, "data", r], `The value of ${z(r)} is ${String(i.length)} characters long as text; the limit is ${String(G.valueText.hard)}.`, "Shorten the value.") : i.length > G.valueText.recommended && t.warn([...e, "data", r], `The value of ${z(r)} is ${String(i.length)} characters long; up to ${String(G.valueText.recommended)} reads best.`);
    }
  }
}
function Mp(t, e, n) {
  We(t, [...e, "say"], n.say, G.say, '"say"'), We(t, [...e, "part"], n.part, G.part, '"part"'), We(t, [...e, "title"], n.title, G.stepTitle, "The title");
  for (const [r, o] of Object.entries(n.set ?? {}))
    We(t, [...e, "set", r, "badge"], o.badge, G.badge, "The badge"), We(t, [...e, "set", r, "label"], o.label, G.label, "The label"), We(t, [...e, "set", r, "sublabel"], o.sublabel, G.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > G.calloutsPerStep.recommended && t.warn([...e, "callout"], `${String(s.length)} callouts in one step; up to ${String(G.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((r, o) => We(t, [...e, "callout", o, "text"], r.text, G.calloutText, "The callout text"));
}
function Ma(t, e, n) {
  const s = n ? G.stepsInDeckRecommended : G.stepsRecommended;
  (e < s.min || e > s.max) && t.warn(["steps"], `The scene has ${String(e)} ${e === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function Sp(t) {
  const e = [];
  let n = t[0], s = n;
  const r = () => {
    n === void 0 || s === void 0 || e.push(n === s ? `steps[${String(n)}]` : `steps[${String(n)}] to steps[${String(s)}]`);
  };
  for (let o = 1; o < t.length; o++) {
    const i = t[o];
    i === void 0 || s === void 0 || (i === s + 1 || (r(), n = i), s = i);
  }
  return r(), e.length <= 1 ? e[0] ?? "" : `${e.slice(0, -1).join(", ")} and ${e[e.length - 1] ?? ""}`;
}
function nn(t, e, n, s, r, o = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? t.error(e, `${String(n)} ${r}; the limit is ${String(s.hard)}.`, o) : n > s.recommended && t.warn(e, `${String(n)} ${r}; up to ${String(s.recommended)} reads best.`);
}
function _p(t, e) {
  return `${t}->${e}`;
}
function zp(t, e, n, s = "edge", r = "edges") {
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
          [...e, r, a, "id"],
          `Several ${s}s go from ${z(c.from)} to ${z(c.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${z(`${c.from}-${c.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function Ep(t) {
  return {
    hidden: t.hidden,
    status: "idle",
    badge: null,
    label: t.label,
    sublabel: t.sublabel,
    mark: t.change
  };
}
function Op(t) {
  const e = /* @__PURE__ */ new Map();
  for (const [n, s] of t) e.set(n, { ...s });
  return e;
}
function Tp(t, e, n) {
  for (const s of e ?? []) {
    const r = t.get(s);
    r && (r.hidden = !1);
  }
  for (const s of n ?? []) {
    const r = t.get(s);
    r && (r.hidden = !0);
  }
}
function Ap(t, e) {
  if (e)
    for (const [n, s] of Object.entries(e)) {
      const r = t.get(n);
      r && (r.mark = s === "none" ? null : s);
    }
}
function Po(t, e) {
  const n = [], s = /* @__PURE__ */ new Set([t]), r = [...e.containers(t)];
  for (; r.length > 0; ) {
    const o = r.shift();
    s.has(o) || (s.add(o), n.push(o), r.push(...e.containers(o)));
  }
  return n;
}
function Pp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  if (t === null) {
    for (const c of e.ids()) s.set(c, "normal");
    return s;
  }
  const r = new Set(t), o = /* @__PURE__ */ new Set();
  for (const c of e.ids())
    (r.has(c) || Po(c, e).some((l) => r.has(l))) && o.add(c);
  const i = new Set(o);
  for (const c of r) {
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
      for (const l of Po(c, e)) a.add(l);
  for (const c of e.ids()) s.set(c, i.has(c) || a.has(c) ? "focused" : "dimmed");
  return s;
}
const Ip = ["status", "badge", "label", "sublabel"];
class Io {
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
function Ro(t, e, n, s = (r) => t.containers(r)) {
  const r = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Set(), i = (c) => {
    const l = r.get(c);
    if (l !== void 0) return l;
    const u = t.get(c), h = e.get(c);
    if (!u || !h || o.has(c)) return !1;
    o.add(c);
    let d = !h.hidden;
    d && n && (d = n(c));
    for (const f of s(c)) {
      if (!d) break;
      t.get(f) && (d = i(f));
    }
    return d && u.ends && (d = i(u.ends[0]) && i(u.ends[1])), o.delete(c), r.set(c, d), d;
  }, a = /* @__PURE__ */ new Set();
  for (const c of t.ids()) i(c) && a.add(c);
  return a;
}
function Rp(t, e, n) {
  const s = e.containers;
  if (!s) return new Io(t, (o) => t.containers(o), !1);
  const r = /* @__PURE__ */ new Map();
  return new Io(
    t,
    (o) => {
      let i = r.get(o);
      return i || (i = s(o, n) ?? t.containers(o), r.set(o, i)), i;
    },
    !0
  );
}
function Cp(t, e, n) {
  const s = n.region?.(t, e) ?? null;
  return s || (t === "all" ? { kind: "all" } : { kind: "ids", ids: [...t] });
}
function Co(t) {
  return { status: t.status, badge: t.badge, label: t.label, sublabel: t.sublabel };
}
function jp(t, e) {
  t.status = e.status, t.badge = e.badge, t.label = e.label, t.sublabel = e.sublabel;
}
function Np(t, e, n) {
  const s = t, r = (d, f, p, m, y, b, w) => {
    const k = n.gate ? (B) => n.gate(B, m) : null, v = Rp(s, n, m), x = (B) => v.containers(B), $ = Ro(t, f, k, x), O = k ? Ro(t, f, null, x) : $, S = n.drawn, E = S ? new Set([...$].filter((B) => S(B, m, $))) : $, N = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: $,
      placed: O,
      drawn: E,
      graph: v,
      set: p,
      camera: y,
      region: Cp(y, m, n),
      focus: N,
      emphasis: Pp(N, v, $),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((B) => ({ at: B.at, text: B.text })),
      lasting: m,
      moment: n.moment(b, { index: d, lasting: m, visible: $, drawn: E, objects: f, previous: w })
    };
  }, o = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) o.set(d.id, Ep(d));
  let i = /* @__PURE__ */ new Map();
  for (const [d, f] of o) i.set(d, Co(f));
  let a = /* @__PURE__ */ new Map(), c = n.initial(), l = "all", u = o;
  const h = [r(-1, o, a, c, l, null, null)];
  return e.forEach((d, f) => {
    u = Op(u);
    for (const [m, y] of u) {
      const b = i.get(m);
      b && jp(y, b);
    }
    const p = c;
    c = n.lasting(p, d, u, f), i = /* @__PURE__ */ new Map();
    for (const [m, y] of u) i.set(m, Co(y));
    if (Tp(u, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, y]) => [m, { ...y }]));
      for (const [m, y] of Object.entries(d.set)) {
        if (!t.get(m)) continue;
        let w = a.get(m) ?? {};
        for (const k of Ip) {
          const v = y[k];
          v !== void 0 && (v === null ? w = Object.fromEntries(Object.entries(w).filter(([x]) => x !== k)) : w[k] = v);
        }
        Object.keys(w).length > 0 ? a.set(m, w) : a.delete(m);
      }
    }
    for (const [m, y] of u) {
      const b = a.get(m);
      b && (b.status !== void 0 && (y.status = b.status), b.badge !== void 0 && (y.badge = b.badge), b.label !== void 0 && (y.label = b.label), b.sublabel !== void 0 && (y.sublabel = b.sublabel));
    }
    Ap(u, d.mark), d.camera !== void 0 ? l = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, c) && (l = "all"), h.push(r(f, u, a, c, l, d, h[h.length - 1] ?? null));
  }), h;
}
function Vn(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * n * t + 3 * s * n * n * e + n * n * n;
}
function Zp(t, e, n) {
  const s = 1 - n;
  return 3 * s * s * t + 6 * s * n * (e - t) + 3 * n * n * (1 - e);
}
function Lp(t, e, n, s) {
  return (r) => {
    if (!(r > 0)) return 0;
    if (r >= 1) return 1;
    let o = r;
    for (let i = 0; i < 8; i++) {
      const a = Vn(t, n, o) - r;
      if (Math.abs(a) < 1e-7) break;
      const c = Zp(t, n, o);
      if (Math.abs(c) < 1e-6) break;
      o -= a / c;
    }
    if (!(o >= 0 && o <= 1) || Math.abs(Vn(t, n, o) - r) > 1e-5) {
      let i = 0, a = 1;
      o = r;
      for (let c = 0; c < 40; c++) {
        const l = Vn(t, n, o);
        if (Math.abs(l - r) < 1e-7) break;
        l < r ? i = o : a = o, o = (i + a) / 2;
      }
    }
    return Vn(e, s, o);
  };
}
const on = Lp(0.42, 0, 0.58, 1);
function Dp(t, e) {
  return t.length === e.length && t.every((n, s) => n === e[s]);
}
function Sa(t, e, n) {
  if (!t.index.get(e) || n > 32) return { kind: "own", id: e };
  if (t.gate && t.gate(e, t.prev.lasting) !== t.gate(e, t.cur.lasting)) return { kind: "template" };
  const r = t.prev.graph.containers(e), o = t.cur.graph.containers(e);
  if (!Dp(r, o)) return { kind: "template" };
  for (const i of o)
    if (t.index.get(i) && t.prev.visible.has(i) !== t.cur.visible.has(i))
      return Sa(t, i, n + 1);
  return { kind: "own", id: e };
}
function Ir(t, e, n = 0) {
  if (t.prev.visible.has(e) === t.cur.visible.has(e)) return { kind: "template" };
  const s = t.drawn;
  if (s && (!s(e, t.prev.lasting, t.prev.visible) || !s(e, t.cur.lasting, t.cur.visible))) return { kind: "template" };
  const r = t.index.get(e)?.ends;
  if (r && n < 8) {
    for (const o of r)
      if (t.prev.visible.has(o) !== t.cur.visible.has(o) && !(!t.prev.drawn.has(o) && !t.cur.drawn.has(o)) && Ir(t, o, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Sa(t, e, 0);
}
function Fp(t, e) {
  const n = t?.indexOf(e) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Ds(t) {
  return [...new Set(t ?? [])];
}
function Wp(t, e) {
  for (const [n, s] of e.emphasis)
    if (s === "dimmed" != (t.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Up(t, e) {
  const { index: n, prev: s, cur: r } = t, o = [], i = (l) => n.order(l), a = { at: "t0", duration: ge.main }, c = { at: "t0", duration: ge.short };
  for (const l of n.objects.values()) {
    if (s.drawn.has(l.id) === r.drawn.has(l.id)) continue;
    const u = Ir(t, l.id);
    if (u.kind !== "own" || u.id !== l.id) continue;
    const h = r.drawn.has(l.id), d = h ? "appear" : "disappear";
    o.push({ id: `${d}:${l.id}`, kind: d, targets: [l.id], stepOrder: Fp(h ? e.show : e.hide, l.id), sceneOrder: l.order, timing: a });
  }
  if (Object.keys(e.set ?? {}).forEach((l, u) => o.push({ id: `set:${l}`, kind: "set", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Object.keys(e.mark ?? {}).forEach((l, u) => o.push({ id: `mark:${l}`, kind: "mark", targets: [l], stepOrder: u, sceneOrder: i(l), timing: a, waitFor: l })), Wp(s, r) && o.push({ id: "focus", kind: "focus", targets: Ds(e.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Ds(e.pulse).forEach((l, u) => o.push({ id: `pulse:${l}`, kind: "pulse", targets: [l], stepOrder: u, sceneOrder: i(l), timing: c, waitFor: l })), (e.callout ?? []).forEach((l, u) => o.push({ id: `callout:${String(u)}`, kind: "callout", targets: [l.at], stepOrder: u, sceneOrder: i(l.at), timing: c })), e.title !== void 0 && o.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: c }), !bc(s.region, r.region)) {
    const l = r.region, u = l.kind === "ids" ? Ds(l.ids) : l.kind === "open" ? [l.id] : [];
    o.push({ id: "camera", kind: "camera", targets: u, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return o;
}
function ns(t, e) {
  return t.emphasis.get(e) === "dimmed" ? 1 : 0;
}
function Gp(t, e, n) {
  if (e < t) return null;
  if (n === "reduced") return { phase: 1, opacity: Ce((e - t) / ge.reduced), still: !0 };
  const s = e - t, r = s % ge.loop / ge.loop, o = s < ge.loop ? Ce(s / ge.short) : 1;
  return { phase: r, opacity: o, still: !1 };
}
function Bp(t) {
  const { index: e, prev: n, cur: s, timeline: r, motion: o } = t, i = Math.max(0, t.t), a = (h) => st(r.byId.get(h), i), c = Wt(i, o), l = r.byId.has("focus") ? a("focus") : 1, u = /* @__PURE__ */ new Map();
  for (const h of e.objects.values()) {
    const d = h.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), y = s.drawn.has(d);
    let b = y ? 1 : 0, w = null;
    if (m !== y) {
      w = y ? "appear" : "disappear";
      const O = Ir(t, d), S = O.kind === "template" ? t.carried(d, y) : a(`${y ? "appear" : "disappear"}:${O.id}`);
      b = y ? S : 1 - S;
    }
    const k = (O, S) => {
      const E = r.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`);
      if (E) return st(E, i);
      if (!S) return 1;
      const N = t.carries?.(d, O);
      return N ? st(r.byId.get(N), i) : 1;
    }, v = [];
    n.pulse.includes(d) && c > 0 && v.push({ phase: 0.35, opacity: c, still: !0 });
    const x = r.byId.get(`pulse:${d}`);
    if (x) {
      const O = Gp(x.start, i, o);
      O && v.push(O);
    }
    const $ = !m && y ? ns(s, d) : Pe(ns(n, d), ns(s, d), l);
    u.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? w : null,
      dim: $,
      status: He(f.status, p.status, k("status", f.status !== p.status)),
      badge: He(f.badge, p.badge, k("badge", f.badge !== p.badge)),
      label: He(f.label, p.label, k("label", f.label !== p.label)),
      sublabel: He(f.sublabel, p.sublabel, k("sublabel", f.sublabel !== p.sublabel)),
      mark: He(f.mark, p.mark, k("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return u;
}
function Hp(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const r of t.index.objects.values()) {
    const o = e.objects.get(r.id);
    o && s.set(r.id, {
      id: r.id,
      visible: e.drawn.has(r.id) ? 1 : 0,
      entering: null,
      dim: ns(e, r.id),
      status: He(o.status, o.status, 1),
      badge: He(o.badge, o.badge, 1),
      label: He(o.label, o.label, 1),
      sublabel: He(o.sublabel, o.sublabel, 1),
      mark: He(o.mark, o.mark, 1),
      pulses: e.pulse.includes(r.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function Vp(t, e, n, s, r) {
  const o = (d) => st(n.byId.get(d), s), i = Wt(s, r), a = [];
  if (t.title !== null && i > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: i }), e.title !== null) {
    const d = o("title");
    d > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: d });
  }
  const c = [];
  i > 0 && t.callouts.forEach((d, f) => c.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: i })), e.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || c.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: st(p, s) });
  });
  const l = n.byId.get("camera"), u = st(l, s), h = r === "reduced" ? { from: t.region, to: e.region, p: 1, fade: l ? u : 1 } : { from: t.region, to: e.region, p: l ? on(u) : 1, fade: 1 };
  return { titles: a, callouts: c, camera: h, sceneFade: 1 };
}
function Jp(t, e) {
  return {
    titles: t.title !== null && e > 0 ? [{ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: e }] : [],
    callouts: e > 0 ? t.callouts.map((n, s) => ({ key: `callout:${String(t.index)}:${String(s)}`, step: t.index, at: n.at, text: n.text, opacity: e })) : [],
    camera: { from: t.region, to: t.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Xp(t, e) {
  return e === "reduced" ? 0 : Math.max(0, t) % ge.loop / ge.loop;
}
function Kp(t) {
  const e = [];
  return t.patch.status && e.push(t.patch.status.length === Es.length ? "status" : `status (${t.patch.status.join(", ")})`), t.patch.badge && e.push("badge"), t.patch.label && e.push("label"), t.patch.sublabel && e.push("sublabel"), e.length > 0 ? e.join(", ") : "nothing";
}
const Yp = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class qp {
  constructor(e, n, s, r = {}) {
    this.index = e, this.states = n, this.sink = s, this.hooks = r;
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
    const s = this.index.get(e), r = n.objects.get(e);
    if (!s || !r) return "it does not exist";
    if (r.hidden) return "it is hidden";
    if (n.visible.has(e) && !n.drawn.has(e)) return this.hooks.drawnReason?.(e, n) ?? "it is not drawn at this step";
    const o = this.hooks.gateReason?.(e, n);
    if (o !== void 0) return o;
    for (const i of n.graph.containers(e)) {
      const a = this.index.get(i);
      if (a && !n.visible.has(i)) return `its ${a.type} ${z(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${z(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(e) {
    const n = this.drawnSteps(e);
    if (n.length > 0) return `It is visible at ${Sp(n)}.`;
    const s = this.states.every((o) => o.objects.get(e)?.hidden !== !1), r = this.hooks.gateHint?.(e);
    return s ? `It is not visible at any step. Reveal it with "show"${r ? ` and ${r}` : ""} first.` : r ? `It is not visible at any step. ${vs(r)} first.` : "It is not visible at any step.";
  }
  lineHint(e) {
    const n = Yp.exec(e);
    if (!n) return;
    const [, s, r] = n;
    if (!this.index.get(s) || !this.index.get(r)) return;
    const o = this.index.linesAt(s).filter((u) => {
      const h = this.index.ends(u);
      return h !== void 0 && (h[0] === s && h[1] === r || h[0] === r && h[1] === s);
    }), i = [...this.index.types.values()].filter((u) => u.line), a = (u) => (u === void 0 ? i[0]?.noun : this.index.typeOf(u)?.noun) ?? "line";
    if (o.length === 0) return `No ${a(void 0)} joins ${z(s)} and ${z(r)}.`;
    const c = o.map((u) => {
      const h = this.index.ends(u);
      return `${z(u)} (from ${z(h?.[0] ?? "")} to ${z(h?.[1] ?? "")})`;
    }), l = a(o[0]);
    return `${o.length === 1 ? `The ${l}` : `The ${l}s`} between ${z(s)} and ${z(r)}: ${c.join(", ")}. Use ${o.length === 1 ? "its" : "one of their"} id${o.length === 1 ? "" : "s"}.`;
  }
  exists(e, n, s, r) {
    const o = this.index.get(n);
    if (!o) {
      this.sink.error(e, `No object with id ${z(n)}.`, this.lineHint(n) ?? qe(n, r ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, c = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(e, a, c ?? `Remove ${z(n)} from ${z(s)}.`);
      return;
    }
    return o;
  }
  visible(e, n, s, r) {
    const o = this.exists(e, n, r);
    if (o) {
      if (!s.drawn.has(n)) {
        this.sink.error(e, `${z(n)} is not visible at this step, so ${r === "callout" ? "a callout" : z(r)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return o;
    }
  }
  blockedBy(e, n) {
    for (const s of n.graph.containers(e.id)) {
      const r = this.index.get(s);
      if (r && !n.placed.has(s)) return `its ${r.type} ${z(s)} is hidden`;
    }
    for (const s of e.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${z(s)} is hidden`;
  }
  checkCommon(e, n) {
    const s = this.states[e], r = this.states[e + 1];
    if (!s || !r) return;
    const o = ["steps", e];
    Mp(this.sink, o, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((c) => c.hideable).map((c) => c.name);
    for (const c of ["show", "hide"])
      (n[c] ?? []).forEach((l, u) => {
        const h = [...o, c, u], d = this.exists(h, l, c);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(h, `${z(l)} is ${bs(d.type)}, which "${c}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (c === "show") {
          s.objects.get(l)?.hidden === !1 && this.sink.warn(h, `${z(l)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, r);
          p && this.sink.error(h, `${z(l)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(l) && this.sink.error(h, `${z(l)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [c, l] of Object.entries(n.set ?? {})) {
      const u = [...o, "set", c], h = this.exists(u, c, "set"), d = h ? this.index.types.get(h.type) : void 0;
      if (!h || !d) continue;
      const f = vs(bs(h.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (l[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...u, m], `${f} has no ${z(m)} to set.`, `${f} accepts: ${Kp(d)}.`);
      }
      const p = l.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...u, "status"], `${f} cannot have the status ${z(p)}.`, `${f} accepts the statuses ${Ae(d.patch.status)}.`);
    }
    for (const c of Object.keys(n.mark ?? {})) this.exists([...o, "mark", c], c, "mark");
    Array.isArray(n.camera) && n.camera.forEach((c, l) => this.visible([...o, "camera", l], c, r, "camera")), (n.focus ?? []).forEach((c, l) => this.visible([...o, "focus", l], c, r, "focus")), (n.pulse ?? []).forEach((c, l) => this.visible([...o, "pulse", l], c, r, "pulse")), (n.callout ?? []).forEach((c, l) => this.visible([...o, "callout", l, "at"], c.at, r, "callout"));
  }
}
class Ts {
  constructor(e, n, s) {
    this.index = e, this.steps = n, this.hooks = s, this.states = Np(e, n, s), this.kinds = gr(s.kinds ?? []);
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
    return [...Up(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(e, n, s, r, o) {
    const i = this.context(e), a = this.hooks.carries;
    return Bp({ ...i, timeline: s, t: n, motion: r, carried: o, carries: a ? (c, l) => a(c, l, i) : void 0 });
  }
  commonFrame(e, n, s, r) {
    return Vp(this.state(e - 1), this.state(e), s, n, r);
  }
  settled(e, n, s, r = !0) {
    const o = r ? Wt(n, s) : 0, i = this.state(e);
    return { objects: Hp({ index: this.index }, i, o), common: Jp(i, o) };
  }
  refs(e) {
    return new qp(this.index, this.states, e, this.hooks);
  }
}
class _a {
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
const Qp = [
  { name: "node", line: !1, hideable: !0, patch: { status: Es, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: ga, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], em = "";
function jt(t) {
  return t ?? em;
}
class Rr {
  constructor(e) {
    this.scene = e, this.addLevel(e, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Fs(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new _a(Qp);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(e, n, s, r) {
    const o = { owner: n, direction: e.direction, depth: s, path: r, nodes: [], edges: [], groups: [] };
    this.levels.set(jt(n), o);
    const i = n === null ? [] : [n], a = { level: n, levelDepth: s, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    e.nodes.forEach((c, l) => {
      const u = [...r, "nodes", l];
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
      }), o.nodes.includes(c.id) || o.nodes.push(c.id), c.inside && this.addLevel(c.inside, c.id, s + 1, [...u, "inside"]);
    }), e.edges.forEach((c, l) => {
      this.index.add({
        ...a,
        id: c.id,
        type: "edge",
        order: this.order++,
        path: [...r, "edges", l],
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
        path: [...r, "groups", l],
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
    return this.levels.get(jt(e));
  }
  ancestors(e) {
    const n = [];
    let s = this.index.get(e)?.level ?? null, r = 0;
    for (; s !== null && r++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(e, n) {
    return [...this.edgesByPair.get(Fs(e, n)) ?? [], ...this.edgesByPair.get(Fs(n, e)) ?? []].sort((s, r) => this.index.order(s) - this.index.order(r));
  }
  nodeCount() {
    let e = 0;
    for (const n of this.index.objects.values()) n.type === "node" && e++;
    return e;
  }
}
function Fs(t, e) {
  return `${t}\0${e}`;
}
function vt(t) {
  return t.openPath[t.openPath.length - 1] ?? null;
}
function Pn(t, e, n) {
  const s = vt(n);
  if (s === null) return !1;
  const r = t.get(e);
  return r?.type === "edge" && r.level === (t.get(s)?.level ?? null) && r.ends !== null && (r.ends[0] === s || r.ends[1] === s);
}
function tm(t, e, n) {
  const s = vt(n);
  return s === null || e === s || t.get(e)?.level === s ? !0 : Pn(t, e, n);
}
function nm(t, e) {
  return e === null || !t.get(e) ? [] : [...t.ancestors(e), e];
}
function sm(t, e, n) {
  const s = [];
  for (let r = 0; r + 1 < e.length; r++) {
    const o = e[r] ?? "", i = e[r + 1] ?? "", a = t.edgesJoining(o, i).filter((u) => n.has(u)), l = a.find((u) => t.get(u)?.ends?.[0] === o) ?? a[0] ?? null;
    s.push({ from: o, to: i, edge: l, forward: l === null ? !0 : t.get(l)?.ends?.[0] === o });
  }
  return s;
}
function jo(t, e) {
  const n = nm(t, e);
  return { open: e, openPath: n, openNodes: new Set(n) };
}
function za(t) {
  return {
    initial: () => jo(t, null),
    lasting: (e, n) => n.open === void 0 ? e : jo(t, n.open),
    moment: (e, n) => ({
      packets: (e?.send ?? []).map((s, r) => ({
        index: r,
        path: [...s.path],
        hops: sm(t, s.path, n.drawn),
        label: s.label ?? null,
        tone: s.tone,
        withPrevious: s.with === "previous" && r > 0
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${z(s)}, which is not open`;
    },
    gateHint: (e) => {
      const n = t.ancestors(e), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${z(s)} with "open"`;
    },
    drawn: (e, n) => tm(t, e, n),
    drawnReason: (e, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${z(s)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (e) => {
      const { prev: n, cur: s } = e, r = [];
      if (n.lasting.open !== s.lasting.open) {
        const o = n.lasting.openPath.filter((a) => !s.lasting.openNodes.has(a)).reverse(), i = s.lasting.openPath.filter((a) => !n.lasting.openNodes.has(a));
        r.push({ id: "open", kind: "open", targets: [...o, ...i], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const o of s.moment.packets)
        r.push({
          id: `packet:${String(o.index)}`,
          kind: "packet",
          targets: [...new Set(o.path)],
          stepOrder: o.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: ge.packetPerEdge * Math.max(1, o.path.length - 1), withPrevious: o.withPrevious, arrives: o.path[o.path.length - 1] ?? null }
        });
      return r;
    }
  };
}
function gt(t) {
  return t === null ? "at the top level" : `inside ${z(t)}`;
}
function rm(t) {
  const e = [], n = (s, r, o, i) => {
    e.push({ level: s, owner: r, depth: o, path: i }), s.nodes.forEach((a, c) => {
      a.inside && n(a.inside, a.id, o + 1, [...i, "nodes", c, "inside"]);
    });
  };
  return n(t, null, 0, []), e;
}
function Ea(t, e, n) {
  zp(n, e, t.edges ?? []), t.nodes.forEach((s, r) => {
    s.inside && Ea(s.inside, [...e, "nodes", r, "inside"], n);
  });
}
function om(t, e, n) {
  for (const r of t.index.duplicates)
    n.error([...r.path, "id"], `The id ${z(r.id)} is already used at ${rn(r.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const r of rm(e)) {
    const o = r.level.nodes.map((a) => a.id), i = r.level.groups.map((a) => a.id);
    r.depth > G.insideDepth.hard ? n.error(r.path, `Inner flows nest at most ${String(G.insideDepth.hard)} levels deep; this one is at level ${String(r.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : r.depth > G.insideDepth.recommended && n.warn(r.path, `This inner flow is at level ${String(r.depth)}; one level of "inside" reads best.`), nn(n, [...r.path, "nodes"], r.level.nodes.length, G.nodesPerLevel, "nodes on one level"), nn(n, [...r.path, "edges"], r.level.edges.length, G.edgesPerLevel, "edges on one level"), nn(n, [...r.path, "groups"], r.level.groups.length, G.groupsPerLevel, "groups on one level"), r.level.nodes.forEach((a, c) => {
      const l = [...r.path, "nodes", c];
      if (Et(n, l, a), a.group !== void 0) {
        const u = t.get(a.group);
        !u || u.type !== "group" ? n.error([...l, "group"], `No group with id ${z(a.group)} ${gt(r.owner)}.`, qe(a.group, i) ?? (i.length > 0 ? `Groups here: ${Ae(i)}.` : `Add the group to "groups" ${gt(r.owner)}.`)) : u.level !== r.owner && n.error([...l, "group"], `The group ${z(a.group)} is ${gt(u.level)}, but this node is ${gt(r.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), r.level.edges.forEach((a, c) => {
      const l = [...r.path, "edges", c];
      Et(n, l, a);
      for (const u of ["from", "to"]) {
        const h = a[u], d = t.get(h);
        d ? d.type !== "node" ? n.error([...l, u], `${z(h)} is ${bs(d.type)}, not a node.`, "Edges join nodes.") : d.level !== r.owner && n.error([...l, u], `The node ${z(h)} is ${gt(d.level)}, but this edge is ${gt(r.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...l, u], `No node with id ${z(h)}.`, qe(h, o) ?? `Nodes ${gt(r.owner)}: ${Ae(o)}.`);
      }
      a.from === a.to && n.error([...l, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), r.level.groups.forEach((a, c) => Et(n, [...r.path, "groups", c], a));
  }
  const s = t.nodeCount();
  nn(n, ["nodes"], s, G.nodesPerScene, "nodes in the scene, all levels together");
}
class im {
  constructor(e, n) {
    this.model = e, this.refs = n;
  }
  model;
  refs;
  check(e) {
    const n = this.model.scene.steps[e], s = this.refs.states[e + 1];
    if (!n || !s) return;
    const r = ["steps", e];
    if (this.refs.checkCommon(e, n), n.open !== void 0 && n.open !== null) {
      const i = [...this.model.objects.values()].filter((c) => c.hasInside).map((c) => c.id), a = this.refs.exists([...r, "open"], n.open, "open", i);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...r, "open"], `${z(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${Ae(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...r, "open"], `${z(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const o = n.send ?? [];
    o.length > G.packetsPerStep.recommended && this.refs.sink.warn([...r, "send"], `${String(o.length)} packets in one step; up to ${String(G.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), o.forEach((i, a) => this.checkPacket([...r, "send", a], i, a, s));
  }
  checkPacket(e, n, s, r) {
    const o = this.refs.sink;
    We(o, [...e, "label"], n.label, G.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && o.error([...e, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, c = a === void 0 ? [...this.model.objects.values()].filter((u) => u.type === "node").map((u) => u.id) : this.model.level(a)?.nodes ?? [];
    let l = !0;
    if (n.path.forEach((u, h) => {
      const d = [...e, "path", h], f = this.model.get(u);
      if (!f) {
        o.error(d, `No node with id ${z(u)}.`, qe(u, c)), l = !1;
        return;
      }
      if (f.type !== "node") {
        o.error(d, `${z(u)} is ${bs(f.type)}, not a node.`, "A packet path lists nodes."), l = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        o.error(d, `${z(u)} is ${gt(f.level)}, but the packet starts ${gt(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), l = !1;
        return;
      }
      if (h > 0 && n.path[h - 1] === u) {
        o.error(d, `The path visits ${z(u)} twice in a row.`, "Remove the repeated id."), l = !1;
        return;
      }
      r.drawn.has(u) || (o.error(d, `${z(u)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(u, r)}.`, this.refs.visibilityHint(u)), l = !1);
    }), !!l)
      for (let u = 0; u + 1 < n.path.length; u++) {
        const h = n.path[u] ?? "", d = n.path[u + 1] ?? "", f = this.model.edgesJoining(h, d);
        f.some((p) => r.drawn.has(p)) || (f.length > 0 ? o.error([...e, "path", u + 1], `The edge between ${z(h)} and ${z(d)} is not visible at this step.`, `Show ${z(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : o.error([...e, "path", u + 1], `No edge joins ${z(h)} and ${z(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function am(t, e, n) {
  const s = n.sink;
  Ea(t, [], s);
  const r = new Rr(e);
  om(r, e, s), We(s, ["title"], e.title, G.sceneTitle, "The title"), We(s, ["summary"], e.summary, G.summary, "The summary"), Ma(s, e.steps.length, n.inDeck);
  const o = new Ts(r.index, e.steps, za(r)), i = new im(r, o.refs(s));
  return e.steps.forEach((a, c) => i.check(c)), { model: r, states: o.states };
}
function No(t, e, n) {
  return Pn(t, e, n) ? vt(n) : null;
}
function Oa(t, e, n, s, r) {
  const o = /* @__PURE__ */ new Map();
  if (vt(e) === null && vt(n) === null) return o;
  for (const i of t.objects.values()) {
    if (i.type !== "edge") continue;
    const a = No(t, i.id, e), c = No(t, i.id, n);
    if (a === null && c === null) continue;
    const l = { line: 0, stubs: /* @__PURE__ */ new Map() }, u = (h, d) => {
      h === null ? l.line += d : l.stubs.set(h, (l.stubs.get(h) ?? 0) + d);
    };
    a === c ? u(c, 1) : (u(a, s), u(c, r)), o.set(i.id, l);
  }
  return o;
}
function cm(t, e, n, s, r, o) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = r.byId.get("open"), u = l ? st(l, i) : 1, h = e.objectFrames(n, i, r, o, (k, v) => o === "reduced" ? u : Ce(v ? 2 * u - 1 : 2 * u)), d = /* @__PURE__ */ new Map();
  for (const k of t.objects.values()) {
    if (!k.hasInside) continue;
    const v = a.lasting.openNodes.has(k.id), x = c.lasting.openNodes.has(k.id);
    let $ = x ? 1 : 0;
    l && v !== x && (o === "reduced" ? $ = x ? u : 1 - u : $ = x ? on(Ce(2 * u)) : 1 - on(Ce(2 * u - 1))), d.set(k.id, $);
  }
  const f = l ? o === "reduced" ? 1 - u : 1 - Ce(2 * u) : 0, p = l ? o === "reduced" ? u : Ce(2 * u - 1) : 1, m = Oa(t, a.lasting, c.lasting, f, p), y = /* @__PURE__ */ new Map(), b = [];
  for (const k of c.moment.packets) {
    const v = r.byId.get(`packet:${String(k.index)}`);
    if (!v) continue;
    const x = t.get(k.path[0] ?? "")?.level ?? null, $ = { key: `packet:${String(k.index)}`, level: x, hops: k.hops, label: k.label, tone: k.tone };
    if (o === "reduced") {
      if (i < v.start) continue;
      const S = Ce((i - v.start) / ge.reduced);
      b.push({ ...$, fraction: 1, opacity: S, still: !0 });
      for (const E of k.hops) E.edge !== null && y.set(E.edge, Math.max(y.get(E.edge) ?? 0, S));
      continue;
    }
    const O = kc(r, v, i);
    O !== null && b.push({ ...$, fraction: on(O), opacity: 1, still: !1 });
  }
  let w = o === "full" && (b.length > 0 || r.packetSpan !== null || c.pulse.length > 0);
  if (o === "full" && !w) {
    for (const [k, v] of c.objects)
      if (v.status === "busy" && c.drawn.has(k)) {
        w = !0;
        break;
      }
  }
  return {
    common: e.commonFrame(n, i, r, o),
    loops: w,
    step: n,
    t: i,
    motion: o,
    objects: h,
    open: d,
    forms: m,
    highlight: y,
    packets: b,
    busyPhase: Xp(i, o)
  };
}
function Zo(t, e, n, s, r, o) {
  const i = e.state(n), a = e.settled(n, s, r, o), c = /* @__PURE__ */ new Map();
  for (const l of t.objects.values()) l.hasInside && c.set(l.id, i.lasting.openNodes.has(l.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: r, objects: a.objects, open: c, forms: Oa(t, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], busyPhase: 0 };
}
function lm(t, e) {
  const n = 1 - e, s = n * n * n, r = 3 * n * n * e, o = 3 * n * e * e, i = e * e * e;
  return { x: s * t[0].x + r * t[1].x + o * t[2].x + i * t[3].x, y: s * t[0].y + r * t[1].y + o * t[2].y + i * t[3].y };
}
class Ta {
  points;
  lengths;
  length;
  constructor(e) {
    this.points = e.length > 0 ? e : [{ x: 0, y: 0 }], this.lengths = [0];
    let n = 0;
    for (let s = 1; s < this.points.length; s++) {
      const r = this.points[s - 1], o = this.points[s];
      n += Math.hypot(o.x - r.x, o.y - r.y), this.lengths.push(n);
    }
    this.length = n;
  }
  at(e) {
    const n = Math.max(0, Math.min(1, e)) * this.length;
    let s = 0, r = this.lengths.length - 1;
    for (; s < r - 1; ) {
      const h = s + r >> 1;
      (this.lengths[h] ?? 0) <= n ? s = h : r = h;
    }
    const o = this.points[s], i = this.points[r] ?? o, a = this.lengths[s] ?? 0, l = (this.lengths[r] ?? a) - a, u = l > 0 ? (n - a) / l : 0;
    return { point: { x: o.x + (i.x - o.x) * u, y: o.y + (i.y - o.y) * u }, angle: Math.atan2(i.y - o.y, i.x - o.x) };
  }
}
function um(t, e = 16) {
  const n = [];
  return t.forEach((s, r) => {
    for (let o = r === 0 ? 0 : 1; o <= e; o++) n.push(lm(s, o / e));
  }), n;
}
function an(t) {
  if (t.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let e = 1 / 0, n = 1 / 0, s = -1 / 0, r = -1 / 0;
  for (const o of t)
    e = Math.min(e, o.x), n = Math.min(n, o.y), s = Math.max(s, o.x + o.width), r = Math.max(r, o.y + o.height);
  return { x: e, y: n, width: s - e, height: r - n };
}
function Ye(t, e) {
  return { x: t.x - e, y: t.y - e, width: t.width + 2 * e, height: t.height + 2 * e };
}
function Kt(t, e) {
  const n = Math.min(t.x + t.width, e.x + e.width) - Math.max(t.x, e.x), s = Math.min(t.y + t.height, e.y + e.height) - Math.max(t.y, e.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Jn(t, e, n) {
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
const kt = [0, 1];
function xn(t, e, n, s, r) {
  const o = r.x + r.width, i = r.y + r.height;
  if (t < r.x && n < r.x || t > o && n > o || e < r.y && s < r.y || e > i && s > i) return !1;
  const a = n - t, c = s - e;
  return kt[0] = 0, kt[1] = 1, !Jn(-a, t - r.x, kt) || !Jn(a, o - t, kt) || !Jn(-c, e - r.y, kt) || !Jn(c, i - e, kt) ? !1 : kt[1] - kt[0] > 0.02;
}
const ir = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Aa = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', H = {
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
function hm(t) {
  return `${t.italic ? "italic " : ""}${String(t.weight)} ${String(t.size)}px ${t.family === "mono" ? Aa : ir}`;
}
function dm(t) {
  return /[/._#:(){}<>=@[\]]/.test(t) || /^[a-z0-9_-]+$/.test(t);
}
const Pa = "http://www.w3.org/2000/svg", Lo = /* @__PURE__ */ new WeakMap();
function _(t) {
  return (Math.round(t * 100) / 100).toString();
}
function D(t, e, n) {
  let s = Lo.get(t);
  s || (s = /* @__PURE__ */ new Map(), Lo.set(t, s));
  const r = n === null ? null : typeof n == "number" ? _(n) : n, o = s.get(e);
  if (r === null) {
    if (o === void 0) return;
    s.delete(e), t.removeAttribute(e);
    return;
  }
  o !== r && (s.set(e, r), t.setAttribute(e, r));
}
function K(t, e) {
  const n = e >= 0.999 ? 1 : e <= 1e-3 ? 0 : e;
  D(t, "opacity", n === 1 ? null : n), D(t, "visibility", n === 0 ? "hidden" : null);
}
function fm(t, e) {
  t.textContent !== e && (t.textContent = e);
}
function T(t, e, n = {}, s) {
  const r = t.createElementNS(Pa, e);
  for (const [o, i] of Object.entries(n)) D(r, o, i);
  return s && s.appendChild(r), r;
}
function ft(t, e, n = 1) {
  const s = `translate(${_(t)} ${_(e)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
const pm = 0.35, In = { height: 19, pad: 16, overhang: 8 };
function bn(t, e) {
  return Math.ceil(e.width(t, H.badge)) + In.pad;
}
function yt(t, e) {
  return (t.from === e ? 1 - t.p : 0) + (t.to === e ? t.p : 0);
}
function Jt(t) {
  return 1 - (1 - pm) * t.dim;
}
function Qe(t, e, n, s, r) {
  const o = Math.min(r, n / 2, s / 2);
  return `M${_(t + o)} ${_(e)}H${_(t + n - o)}A${_(o)} ${_(o)} 0 0 1 ${_(t + n)} ${_(e + o)}V${_(e + s - o)}A${_(o)} ${_(o)} 0 0 1 ${_(t + n - o)} ${_(e + s)}H${_(t + o)}A${_(o)} ${_(o)} 0 0 1 ${_(t)} ${_(e + s - o)}V${_(e + o)}A${_(o)} ${_(o)} 0 0 1 ${_(t + o)} ${_(e)}Z`;
}
function Ge(t) {
  return t.from === t.to ? [[t.from, 0], [t.to, 1]] : [[t.from, 1 - t.p], [t.to, t.p]];
}
const kn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class vn {
  constructor(e, n, s = "rv-ring") {
    this.doc = e, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(e, n) {
    for (; this.paths.length < e.length; ) this.paths.push(T(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, r) => {
      const o = e[r];
      if (!o) {
        K(s, 0);
        return;
      }
      const i = o.still ? kn.still : kn.start + kn.grow * o.phase, a = n(i);
      D(s, "d", a.d), D(s, "transform", a.transform ?? null), K(s, (o.still ? kn.alphaStill : kn.alpha * (1 - o.phase)) * o.opacity);
    });
  }
}
class Dt {
  constructor(e, n, s, r) {
    this.doc = e, this.order = s, this.build = r, this.group = T(e, "g", {}, n);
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
      const r = this.order.indexOf(e);
      let o = null, i = 1 / 0;
      for (const [a, c] of this.cache) {
        const l = this.order.indexOf(a);
        l > r && l < i && (o = c.element, i = l);
      }
      this.group.insertBefore(n.element, o), this.cache.set(e, n);
    }
    return n;
  }
  draw(e, n, s) {
    D(this.group, "transform", `${ft(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${_(n.rotate)})` : ""}`);
    const r = /* @__PURE__ */ new Map();
    e.from !== null && e.p < 1 && r.set(e.from, (r.get(e.from) ?? 0) + (1 - e.p)), e.to !== null && e.p > 0 && r.set(e.to, (r.get(e.to) ?? 0) + e.p);
    for (const [o, i] of this.cache) r.has(o) || K(i.element, 0);
    for (const [o, i] of r) {
      const a = this.get(o);
      a && (K(a.element, i), a.dots.forEach((c, l) => {
        const u = Math.sin(2 * Math.PI * (s - l * 0.16));
        D(c, "cy", s === 0 ? 0 : -1.6 * Math.max(0, u)), K(c, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, u));
      }));
    }
  }
}
class Cr {
  constructor(e, n, s) {
    this.env = s, this.group = T(e, "g", {}, n);
    for (let r = 0; r < 2; r++) {
      const o = T(e, "g", {}, this.group), i = T(e, "rect", { class: "rv-badge-box", height: In.height, y: -19 / 2, rx: In.height / 2 }, o), a = T(e, "text", { class: "rv-badge-text", "dominant-baseline": "central", "text-anchor": "middle", y: 0.5 }, o);
      this.pills.push({ root: o, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(e, n) {
    D(this.group, "transform", ft(n.x, n.y, n.scale)), [
      [e.from, e.from === e.to ? 0 : 1 - e.p],
      [e.to, e.from === e.to ? 1 : e.p]
    ].forEach(([r, o], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (r === null || o <= 0) {
        K(a.root, 0);
        return;
      }
      a.value !== r && (a.value = r, a.text.textContent = r, a.width = bn(r, this.env.measure));
      const c = n.align === "end" ? In.overhang - a.width : -8;
      D(a.box, "x", c), D(a.box, "width", a.width), D(a.text, "x", c + a.width / 2), K(a.root, o);
    });
  }
}
function ze(t, e, n, s) {
  const r = { d: n };
  return s && (r.class = s), T(t, "path", r, e);
}
function mm(t, e) {
  const n = T(t, "g", { class: "rv-kind" });
  switch (e) {
    case "service":
      ze(t, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), T(t, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      ze(t, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), ze(t, n, "M4.6 6.6H10");
      break;
    case "worker":
      ze(t, n, "M13 8A5 5 0 1 1 11.4 4.4"), ze(t, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      ze(t, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      T(t, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), ze(t, n, "M1.8 5.8H14.2");
      break;
    case "database":
      ze(t, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), ze(t, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      ze(t, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      T(t, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), ze(t, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      T(t, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), T(t, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      ze(t, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      T(t, "circle", { cx: 8, cy: 8, r: 6.2 }, n), ze(t, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      T(t, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Ia(t, e) {
  const n = T(t, "g", { class: `rv-status rv-status-${e}` }), s = [];
  switch (e) {
    case "active":
      T(t, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      T(t, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let r = 0; r < 3; r++) s.push(T(t, "circle", { cx: -6 + r * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      T(t, "circle", { r: 8, class: "rv-chip" }, n), ze(t, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      T(t, "circle", { r: 8, class: "rv-chip-strong" }, n), ze(t, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      T(t, "circle", { r: 8, class: "rv-chip" }, n), ze(t, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function Nn(t, e) {
  const n = T(t, "g", { class: `rv-markglyph rv-markglyph-${e}` });
  switch (e) {
    case "added":
      T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, n), ze(t, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), ze(t, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      T(t, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), ze(t, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function gm(t) {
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
function bm(t) {
  const e = T(t, "g", { class: "rv-chevron" });
  return T(t, "circle", { r: 7.5, class: "rv-chip-accent" }, e), ze(t, e, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), e;
}
const vm = new Set("iljtf.,;:'|!()[]{} "), ym = new Set("mwMW@%");
function wm(t) {
  return t === " " || vm.has(t) ? 0.3 : ym.has(t) ? 0.86 : t >= "A" && t <= "Z" ? 0.68 : t >= "0" && t <= "9" ? 0.6 : 0.56;
}
const ar = {
  width(t, e) {
    if (e.family === "mono") return t.length * e.size * 0.62;
    let n = 0;
    for (const s of t) n += wm(s);
    return n * e.size * (e.weight >= 600 ? 1.05 : 1);
  }
};
function xm(t) {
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
  if (!e) return ar;
  const n = e, s = /* @__PURE__ */ new Map();
  return {
    width(r, o) {
      const i = hm(o), a = `${i}\0${r}`, c = s.get(a);
      if (c !== void 0) return c;
      n.font = i;
      const l = n.measureText(r).width;
      return s.set(a, l), l;
    }
  };
}
function Pt(t, e, n, s) {
  const r = t.split(/\s+/).filter((a) => a.length > 0);
  if (r.length === 0) return [""];
  const o = [];
  let i = "";
  for (const a of r) {
    const c = i === "" ? a : `${i} ${a}`;
    if (i === "" || s.width(c, e) <= n) {
      i = c;
      continue;
    }
    o.push(i), i = a;
  }
  return i !== "" && o.push(i), o;
}
function cr(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, n.width(r, e));
  return s;
}
class rt {
  constructor(e, n, s, r, o) {
    this.doc = e, this.font = r, this.measure = o, this.group = T(e, "g", {}, n), this.text = T(e, "text", { class: s, "dominant-baseline": "central" }, this.group);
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
      for (this.current = e, this.lines = e === null ? [] : Pt(e, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(T(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, r) => fm(s, this.lines[r] ?? ""));
    }
    D(this.text, "text-anchor", n.anchor), this.spans.forEach((s, r) => {
      D(s, "x", n.x), D(s, "y", n.y + r * n.line + n.line / 2);
    }), this.layout = n;
  }
  layout = null;
  strike(e, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(T(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((r, o) => {
        const i = this.widths[o] ?? 0;
        if (o >= this.lines.length || e <= 0) {
          K(r, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, c = s.y + o * s.line + s.line / 2 + 0.5;
        D(r, "x1", a - 1), D(r, "x2", a + i + 1), D(r, "y1", c), D(r, "y2", c), K(r, e);
      });
    }
  }
  opacity(e) {
    K(this.group, e);
  }
  fill(e) {
    D(this.text, "style", e === null ? null : `fill: ${e}`);
  }
}
const Xe = { length: 8, half: 4.6, back: 1 }, Mt = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function km(t, e, n) {
  const s = (o) => ({ x: o.x + e, y: o.y + n }), r = (o) => o ? { ...o, x: o.x + e, y: o.y + n } : null;
  return {
    segments: t.segments.map((o) => o.map(s)),
    mid: s(t.mid),
    axis: t.axis,
    label: r(t.label),
    labelAside: r(t.labelAside),
    end: s(t.end),
    endDirection: t.endDirection,
    start: s(t.start)
  };
}
function $m(t) {
  const e = t.segments.map((m) => [...m]), n = e[e.length - 1], s = t.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Xe.length, y: n[3].y - s.y * Xe.length }, n[2] = { x: n[2].x - s.x * Xe.length * 0.5, y: n[2].y - s.y * Xe.length * 0.5 });
  let r = "";
  e.forEach((m, y) => {
    y === 0 && (r += `M${_(m[0].x)} ${_(m[0].y)}`), r += `C${_(m[1].x)} ${_(m[1].y)} ${_(m[2].x)} ${_(m[2].y)} ${_(m[3].x)} ${_(m[3].y)}`;
  });
  const o = t.end, i = { x: o.x - s.x * (Xe.length + Xe.back), y: o.y - s.y * (Xe.length + Xe.back) }, a = { x: -s.y, y: s.x }, c = `M${_(o.x)} ${_(o.y)}L${_(i.x + a.x * Xe.half)} ${_(i.y + a.y * Xe.half)}L${_(i.x - a.x * Xe.half)} ${_(i.y - a.y * Xe.half)}Z`, l = um(t.segments, Mt.samples);
  let u = 0, h = 1 / 0;
  l.forEach((m, y) => {
    const b = Math.hypot(m.x - t.mid.x, m.y - t.mid.y);
    b < h && (h = b, u = y);
  });
  const d = l[Math.max(0, u - 1)] ?? t.mid, f = l[Math.min(l.length - 1, u + 1)] ?? t.mid, p = new Ta(l);
  return { samples: l, line: r, arrow: c, mid: t.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class Ra {
  constructor(e, n, s, r, o, i, a, c = "rv-edge") {
    this.doc = e, this.id = s, this.route = r, this.style = o, this.labelBox = i, this.geometry = $m(r), this.root = T(e, "g", { class: c, "data-id": s }, n), this.highlight = T(e, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = T(e, "g", {}, this.root);
    for (let l = 0; l < 2; l++)
      this.lines.push({
        line: T(e, "path", { class: `rv-edge-line rv-s-${o}`, d: this.geometry.line }, this.root),
        arrow: T(e, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new rt(e, this.root, "rv-edge-label", H.edgeLabel, a.measure)), this.extra = T(e, "g", {}, this.root), this.mark = new Dt(e, this.root, pn, (l, u) => ({ element: Nn(l, u), dots: [] })), this.status = new Dt(e, this.root, ga, (l, u) => u === "active" ? { element: bm(l), dots: [] } : u === "error" || u === "off" ? Ia(l, u) : null);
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
      x: Pe(n.label.x, n.labelAside.x, s),
      y: Pe(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(e, n, s = 1) {
    const r = e.visible * Jt(e) * s;
    if (K(this.root, r), r <= 0) return;
    K(this.highlight, n);
    const o = yt(e.status, "active");
    Ge(e.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, D(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), D(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), D(m.line, "style", o > 0 ? `stroke-width: ${_((this.style === "data" ? Mt.dataWidth : Mt.width) + Mt.activeExtra * o)}px` : null), K(m.line, f), K(m.arrow, f));
    });
    const i = yt(e.mark, "removed"), a = this.labelRect(1 - yt(e.status, "idle")), c = this.labelBox?.markRoom ?? 0;
    Ge(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const y = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, w = y ? a.x + c + (a.width - c - b) / 2 : a.x + c;
      m.set(d, { x: w, y: a.y, anchor: "start", width: b + 1, line: H.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const l = a ? { x: a.x + Mt.markInset, y: a.y + H.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(e.mark, { x: l.x, y: l.y, scale: a ? Mt.glyphScale : 1 }, 0);
    const u = this.geometry.mid;
    for (this.status.draw(e.status, { x: u.x, y: u.y, scale: Mt.glyphScale, rotate: e.status.to === "active" || e.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < e.pulses.length; ) this.rings.push(T(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const h = Mt.halo;
    this.rings.forEach((d, f) => {
      const p = e.pulses[f];
      if (!p) {
        K(d, 0);
        return;
      }
      D(d, "style", `stroke-width: ${_(p.still ? h.still : h.start + h.grow * p.phase)}px`), K(d, (p.still ? h.alphaStill : h.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const Me = {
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
function Do(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const f of t) n.set(f, []);
  for (const f of e) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), r = /* @__PURE__ */ new Map();
  for (const f of t) {
    if (r.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (r.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], y = n.get(m.id) ?? [];
      if (m.next >= y.length) {
        r.set(m.id, 2), p.pop();
        continue;
      }
      const b = y[m.next++], w = r.get(b.to) ?? 0;
      w === 1 ? s.add(b.id) : w === 0 && (r.set(b.to, 1), p.push({ id: b.to, next: 0 }));
    }
  }
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const f of t)
    o.set(f, []), i.set(f, []);
  for (const f of e) {
    const [p, m] = s.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    o.get(p)?.push(m), i.get(m)?.push(p);
  }
  const a = new Map(t.map((f) => [f, i.get(f)?.length ?? 0])), c = t.filter((f) => a.get(f) === 0), l = [];
  for (; c.length > 0; ) {
    const f = c.shift();
    l.push(f);
    for (const p of o.get(f) ?? []) {
      const m = (a.get(p) ?? 0) - 1;
      a.set(p, m), m === 0 && c.push(p);
    }
  }
  const u = new Set(l);
  for (const f of t) u.has(f) || l.push(f);
  const h = /* @__PURE__ */ new Map();
  for (const f of l) {
    let p = 0;
    for (const m of i.get(f) ?? []) p = Math.max(p, (h.get(m) ?? 0) + 1);
    h.set(f, p);
  }
  for (let f = 0; f < I.balancePasses; f++) {
    const p = f % 2 === 0 ? l.slice().reverse() : l;
    for (const m of p) {
      const y = i.get(m) ?? [], b = o.get(m) ?? [];
      if (y.length === 0 && b.length === 0) continue;
      const w = y.length > 0 ? Math.max(...y.map(($) => h.get($) ?? 0)) + 1 : -1 / 0, k = b.length > 0 ? Math.min(...b.map(($) => h.get($) ?? 0)) - 1 : 1 / 0;
      if (w > k) continue;
      const v = [...y.map(($) => (h.get($) ?? 0) + 1), ...b.map(($) => (h.get($) ?? 0) - 1)].sort(($, O) => $ - O), x = v[Math.floor((v.length - 1) / 2)] ?? 0;
      h.set(m, Math.min(k, Math.max(w, x)));
    }
  }
  const d = Math.min(0, ...h.values());
  for (const [f, p] of h) h.set(f, p - d);
  return { rank: h, reversed: s };
}
function Ca(t, e = "units") {
  const n = t.nodes.map((S) => S.id), s = new Set(n), r = new Set(t.groups.map((S) => S.id)), o = /* @__PURE__ */ new Map();
  for (const S of t.nodes) o.set(S.id, e === "units" && S.group !== null && r.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = t.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], c = /* @__PURE__ */ new Set();
  for (const S of t.nodes) {
    const E = o.get(S.id);
    c.has(E) || (c.add(E), a.push(E));
  }
  const l = [];
  for (const S of i) {
    const E = o.get(S.from), N = o.get(S.to);
    E !== N && l.push({ id: S.id, from: E, to: N });
  }
  const u = Do(a, l), h = /* @__PURE__ */ new Set();
  for (const S of l)
    h.add(S.from), h.add(S.to);
  const d = a.filter((S) => !h.has(S));
  if (d.length > 1) {
    const S = Math.max(0, ...[...u.rank].filter(([N]) => h.has(N)).map(([, N]) => N)) + 1, E = h.size > 0 ? S : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((N, B) => u.rank.set(N, B % Math.max(1, E)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const E = t.nodes.filter((V) => o.get(V.id) === S).map((V) => V.id), N = new Set(E), B = i.filter((V) => N.has(V.from) && N.has(V.to)).map((V) => ({ id: V.id, from: V.from, to: V.to })), X = Do(E, B);
    let W = 0;
    for (const V of E) {
      const ce = X.rank.get(V) ?? 0;
      p.set(V, ce), W = Math.max(W, ce);
    }
    f.set(S, W + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const E = u.rank.get(S) ?? 0;
    m.set(E, Math.max(m.get(E) ?? 1, f.get(S) ?? 1));
  }
  const y = /* @__PURE__ */ new Map(), b = [];
  let w = 0;
  for (const S of [...m.keys()].sort((E, N) => E - N))
    y.set(S, w), w > 0 && b.push(w), w += m.get(S) ?? 1;
  const k = /* @__PURE__ */ new Map();
  for (const S of n) {
    const E = o.get(S);
    k.set(S, (y.get(u.rank.get(E) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const S of i) (k.get(S.from) ?? 0) > (k.get(S.to) ?? 0) && v.add(S.id);
  const x = Math.max(0, w - 1);
  if (e === "units") return { rank: k, reversed: v, breaks: b, maxRank: x };
  const $ = /* @__PURE__ */ new Map();
  for (const S of t.nodes) {
    if (S.group === null || !r.has(S.group)) continue;
    const E = k.get(S.id) ?? 0, N = $.get(S.group);
    $.set(S.group, N ? [Math.min(N[0], E), Math.max(N[1], E)] : [E, E]);
  }
  const O = [];
  for (let S = 1; S <= x; S++) [...$.values()].some(([E, N]) => E < S && S <= N) || O.push(S);
  return { rank: k, reversed: v, breaks: O, maxRank: x };
}
function Zt(t, e) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(t) && n(e) ? I.nodeGap : n(t) || n(e) ? (I.nodeGap + I.dummyGap) / 2 : I.dummyGap;
}
function Mm(t) {
  const e = t.right, n = [], s = /* @__PURE__ */ new Map(), r = new Set(t.groups.map((g) => g.id));
  for (const { node: g, layer: P } of t.nodes) {
    const j = e ? g.height : g.width, R = { key: `n:${g.id}`, kind: "node", layer: P, c: j, m: e ? g.width : g.height, anchor: j / 2, group: g.group !== null && r.has(g.group) ? g.group : null, node: g, pos: 0, offset: 0 };
    n.push(R), s.set(R.key, R);
  }
  for (const g of t.anchors) {
    const P = Math.max(I.thin, I.corridorShare * g.corridor), j = { key: g.key, kind: "anchor", layer: g.layer, c: P, m: 0, anchor: P / 2, group: null, pos: 0, offset: 0, ...g.pin ? { pin: g.pin } : {} };
    n.push(j), s.set(j.key, j);
  }
  const o = /* @__PURE__ */ new Map();
  for (const g of n) {
    if (g.group === null) continue;
    const P = o.get(g.group);
    o.set(g.group, P ? { first: Math.min(P.first, g.layer), last: Math.max(P.last, g.layer) } : { first: g.layer, last: g.layer });
  }
  const i = Math.min(0, ...n.map((g) => g.layer));
  for (const g of t.groups)
    o.has(g.id) || (n.push({ key: `h:${g.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: g.id, pos: 0, offset: 0 }), o.set(g.id, { first: i, last: i }));
  const a = [];
  for (const g of t.edges) {
    const P = s.get(g.from), j = s.get(g.to);
    if (!P || !j || P.layer >= j.layer) continue;
    const R = g.edge, L = P.group, C = j.group, Z = P.layer, Q = j.layer, te = (Z + Q) / 2;
    let pe = Z + 1;
    for (let re = Z + 1; re < Q; re += 2) Math.abs(re - te) < Math.abs(pe - te) && (pe = re);
    const $e = [P];
    let De = null, ct = null;
    const Oe = Math.max(I.lineHalf, I.corridorShare * 0.5 * R.corridor);
    for (let re = Z + 1; re < Q; re++) {
      let Ie = null;
      const Ct = L !== null ? o.get(L) : void 0, xt = C !== null ? o.get(C) : void 0;
      if (L !== null && L === C) Ie = L;
      else {
        const Ue = Ct !== void 0 && re <= Ct.last, yn = xt !== void 0 && re >= xt.first;
        Ue && yn ? Ie = re - Z <= Q - re ? L : C : Ue ? Ie = L : yn && (Ie = C);
      }
      let lt;
      if (re === pe && g.labelled && R.label) {
        const Ue = R.labelGap + R.statusRoom;
        lt = e ? { key: `l:${R.id}`, kind: "label", layer: re, c: R.label.height + Ue + Oe, m: R.label.width + 2 * I.labelPadMain, anchor: R.label.height + Ue, group: Ie, pos: 0, offset: 0 } : { key: `l:${R.id}`, kind: "label", layer: re, c: Oe + Ue + R.label.width, m: R.label.height + 2 * I.labelPadMain, anchor: Oe, group: Ie, pos: 0, offset: 0 }, De = lt;
      } else {
        const Ue = Math.max(I.thin, I.corridorShare * R.corridor);
        lt = { key: `d:${R.id}:${String(re)}`, kind: "dummy", layer: re, c: Ue, m: 0, anchor: Ue / 2, group: Ie, pos: 0, offset: 0 };
      }
      re === pe && (ct = lt), n.push(lt), $e.push(lt);
    }
    $e.push(j), a.push({ id: R.id, edge: R, elements: $e, labelEl: De, midEl: ct ?? P });
  }
  const c = new Map(t.groups.map((g) => [g.id, g.labelWidth])), l = t.flip === !0 && !e, u = e || l ? 0 : I.groupHeader, h = l ? I.groupHeader : 0;
  if (!e)
    for (const [g, P] of o) {
      const j = l ? a.some((L) => L.elements.some((C, Z) => Z + 1 < L.elements.length && C.layer === P.last && C.group === g && L.elements[Z + 1].group !== g)) : a.some((L) => L.elements.some((C, Z) => Z > 0 && C.layer === P.first && C.group === g && L.elements[Z - 1].group !== g)), R = l ? P.last : P.first;
      j && n.push({ key: `t:${g}`, kind: "title", layer: R, c: c.get(g) ?? 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((g) => g.layer)), f = Math.max(...n.map((g) => g.layer));
  for (const [g, P] of o)
    for (let j = P.first; j <= P.last; j++)
      n.some((R) => R.layer === j && R.group === g) || n.push({ key: `h:${g}:${String(j)}`, kind: "hold", layer: j, c: 0, m: 0, anchor: 0, group: g, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const g of n) p[g.layer - d]?.push(g);
  const m = (g) => g - d, y = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), w = /* @__PURE__ */ new Map(), k = (g, P, j) => {
    let R = w.get(g);
    R || (R = /* @__PURE__ */ new Map(), w.set(g, R)), R.set(P, j);
  };
  for (const g of a)
    for (let P = 0; P + 1 < g.elements.length; P++) {
      const j = g.elements[P], R = g.elements[P + 1];
      b.set(j, [...b.get(j) ?? [], R]), y.set(R, [...y.get(R) ?? [], j]);
      const L = j.kind !== "node" && R.kind !== "node" ? 8 : j.kind !== "node" || R.kind !== "node" ? 2 : 1;
      k(j, R, L), k(R, j, L);
    }
  const v = t.nodes.map(({ node: g }) => s.get(`n:${g.id}`)).filter((g) => g !== void 0);
  Em(p, y, b, v, a);
  const x = /* @__PURE__ */ new Map();
  for (const [g, P] of o) x.set(g, { group: g, first: P.first, last: P.last, members: n.filter((j) => j.group === g), size: 0, top: 0 });
  Tm(p, a, x, m), Am(a);
  for (const g of x.values()) Pm(g, p, m, y, b, w, e, c.get(g.group) ?? 0);
  Im(p, x, y, b, w);
  const $ = (g) => {
    if (g.group !== null) {
      const P = x.get(g.group);
      if (P) return P.top + g.offset;
    }
    return g.pos;
  };
  Rm(a, p, m, x, $);
  const O = Cm(a, $), S = /* @__PURE__ */ new Map();
  for (const g of a) {
    const P = g.elements[0], j = g.elements[g.elements.length - 1], R = [{ layer: P.layer, m: 0, c: O.get(`out:${g.id}`) ?? $(P) + P.anchor, el: P, side: "start" }];
    for (let L = 1; L + 1 < g.elements.length; L++) {
      const C = g.elements[L], Z = $(C) + C.anchor;
      C.kind === "label" ? R.push({ layer: C.layer, m: 0, c: Z, el: C, side: "start" }, { layer: C.layer, m: 0, c: Z, el: C, side: "end" }) : R.push({ layer: C.layer, m: 0, c: Z, el: C, side: "through" });
    }
    R.push({ layer: j.layer, m: 0, c: O.get(`in:${g.id}`) ?? $(j) + j.anchor, el: j, side: "end" });
    for (let L = 1; L < R.length; L++) {
      const C = R[L], Z = R[L - 1];
      (C.el.kind === "dummy" && Math.abs(C.c - Z.c) < I.snap || Math.abs(C.c - Z.c) < 0.5) && (C.c = Z.c);
    }
    for (let L = R.length - 2; L > 0; L--) {
      const C = R[L], Z = R[L + 1];
      C.el.kind === "dummy" && Math.abs(C.c - Z.c) < I.snap && (C.c = Z.c);
    }
    for (let L = 1; L < R.length; L++) {
      const C = R[L], Z = R[L - 1];
      C.el.kind === "node" && Math.abs(C.c - Z.c) < 2 && (C.c = Z.c);
    }
    S.set(g.id, R);
  }
  const E = [];
  for (const [g, P] of S)
    for (let j = 0; j + 1 < P.length; j++) {
      const R = P[j], L = P[j + 1];
      R.layer === L.layer || Math.abs(R.c - L.c) < 0.5 || E.push({ chain: g, index: j, layer: R.layer, a: R, b: L, lo: 0, hi: 0, lane: 0 });
    }
  const N = /* @__PURE__ */ new Map();
  for (const g of E) N.set(g.layer, [...N.get(g.layer) ?? [], g]);
  const B = /* @__PURE__ */ new Map(), X = (g, P) => g.el.kind === "node" ? P === "start" ? I.startClear : I.endClear : g.el.kind === "label" ? I.corner : 0;
  for (const [g, P] of N) {
    const j = Sm(P.map((L) => [Math.min(L.a.c, L.b.c) - I.laneGap / 2, Math.max(L.a.c, L.b.c) + I.laneGap / 2]));
    let R = Math.max(...P.map((L) => X(L.a, "start") + X(L.b, "end"))) + 2 * I.corner + (j - 1) * I.laneGap;
    for (const L of x.values())
      L.last === g && (R += I.groupPad + I.bendClear + h), L.first === g + 1 && (R += I.groupPad + I.bendClear + u);
    B.set(m(g + 1), R);
  }
  const W = p.map((g) => Math.max(0, ...g.map((P) => P.m))), V = /* @__PURE__ */ new Map(), ce = /* @__PURE__ */ new Map();
  for (const g of x.values())
    V.set(g.group, I.groupPad + u), ce.set(g.group, I.groupPad + h);
  const xe = [...x.values()].map((g) => ({ ...g, first: m(g.first), last: m(g.last) })), le = [];
  for (const g of a) {
    const P = g.elements[0], j = g.elements[g.elements.length - 1], R = g.edge.run ?? 0;
    R > 0 && P.kind === "node" && j.kind === "node" && le.push({ a: m(P.layer), b: m(j.layer), half: (P.m + j.m) / 2, run: R });
  }
  let ae = Uo(p, W, xe, V, ce, e, B, le);
  if (e) {
    let g = !1;
    for (const P of xe) {
      const j = Wo(P, ae, W, ce) - Fo(P, ae, W, V), R = (c.get(P.group) ?? 0) + 2 * I.groupPad;
      if (j < R) {
        const L = (R - j) / 2;
        V.set(P.group, (V.get(P.group) ?? 0) + L), ce.set(P.group, (ce.get(P.group) ?? 0) + L), g = !0;
      }
    }
    g && (ae = Uo(p, W, xe, V, ce, e, B, le));
  }
  const ee = (g) => ae[m(g.layer)] ?? 0, ie = /* @__PURE__ */ new Map();
  for (const g of v) ie.set(g.node?.id ?? g.key, { m: ee(g) - g.m / 2, c: $(g), mw: g.m, cw: g.c });
  const ke = /* @__PURE__ */ new Map();
  for (const g of xe) {
    const P = Fo(g, ae, W, V), j = Wo(g, ae, W, ce);
    let R = 1 / 0, L = -1 / 0;
    for (const te of g.members) {
      if (te.kind === "hold" || te.kind === "title") continue;
      const pe = ae[m(te.layer)] ?? 0;
      R = Math.min(R, pe - te.m / 2), L = Math.max(L, pe + te.m / 2);
    }
    let C = R === 1 / 0 ? P : R - I.groupPad - u, Z = L === -1 / 0 ? j : L + I.groupPad + h;
    const Q = e ? (c.get(g.group) ?? 0) + 2 * I.groupPad : 0;
    if (Z - C < Q) {
      const te = (Q - (Z - C)) / 2;
      C = Math.max(P, C - te), Z = Math.min(j, Math.max(Z + te, C + Q));
    }
    ke.set(g.group, { m: C, c: g.top, mw: Z - C, cw: g.size });
  }
  for (const g of S.values())
    for (const P of g) {
      const j = P.el, R = ee(j), L = j.node?.attach, C = P.c - $(j);
      j.kind === "node" ? P.m = P.side === "start" ? R + j.m / 2 - (L?.far(C, j.c) ?? 0) : R - j.m / 2 + (L?.near(C, j.c) ?? 0) : j.kind === "label" ? P.m = P.side === "start" ? R - j.m / 2 : R + j.m / 2 : P.m = R;
    }
  const he = /* @__PURE__ */ new Map();
  for (const g of a) for (const P of g.elements) P.kind !== "node" && he.set(P, g.id);
  const at = [...ke.values()];
  for (const g of E) {
    const P = Math.min(g.a.c, g.b.c) - I.bendClear, j = Math.max(g.a.c, g.b.c) + I.bendClear, R = (Z, Q) => Q > P && Z < j;
    let L = g.a.m, C = g.b.m;
    g.a.el.kind === "node" ? L = ee(g.a.el) + g.a.el.m / 2 + I.startClear : g.a.el.kind === "label" && (L = g.a.m + I.corner), g.b.el.kind === "node" ? C = ee(g.b.el) - g.b.el.m / 2 - I.endClear : g.b.el.kind === "label" && (C = g.b.m - I.corner);
    for (const Z of p[m(g.a.layer)] ?? [])
      Z === g.a.el || Z.kind !== "node" && Z.kind !== "label" || he.get(Z) === g.chain || R($(Z), $(Z) + Z.c) && (L = Math.max(L, ee(Z) + Z.m / 2 + I.bendClear));
    for (const Z of p[m(g.b.layer)] ?? [])
      Z === g.b.el || Z.kind !== "node" && Z.kind !== "label" || he.get(Z) === g.chain || R($(Z), $(Z) + Z.c) && (C = Math.min(C, ee(Z) - Z.m / 2 - I.bendClear));
    for (const Z of at) {
      if (!R(Z.c, Z.c + Z.cw)) continue;
      const Q = Z.m, te = Z.m + Z.mw;
      Q > g.a.m && Q < g.b.m && (C = Math.min(C, Q - I.bendClear)), te > g.a.m && te < g.b.m && (L = Math.max(L, te + I.bendClear));
    }
    if (C - L < 2) {
      const Z = (ae[m(g.a.layer)] ?? 0) + (W[m(g.a.layer)] ?? 0) / 2, Q = (ae[m(g.b.layer)] ?? 0) - (W[m(g.b.layer)] ?? 0) / 2, te = Math.min(g.b.m - 1, Math.max(g.a.m + 1, (Z + Q) / 2));
      L = te - 1, C = te + 1;
    }
    g.lo = L, g.hi = C;
  }
  for (const g of N.values()) _m(g);
  const ne = /* @__PURE__ */ new Map();
  for (const g of a) {
    const P = S.get(g.id) ?? [], j = /* @__PURE__ */ new Map();
    for (const Oe of E) Oe.chain === g.id && j.set(Oe.index, Oe.lane);
    const R = [];
    P.forEach((Oe, re) => {
      R.push({ m: Oe.m, c: Oe.c });
      const Ie = j.get(re), Ct = P[re + 1];
      Ie !== void 0 && Ct && R.push({ m: Ie, c: Oe.c }, { m: Ie, c: Ct.c });
    });
    const L = rs(ss(R));
    let C = null, Z = null;
    const Q = g.edge.label;
    if (Q && g.labelEl) {
      const Oe = ee(g.labelEl), re = $(g.labelEl) + g.labelEl.anchor;
      e ? (C = { m: Oe - Q.width / 2, c: re - g.edge.labelGap - Q.height, mw: Q.width, cw: Q.height }, Z = { ...C, c: C.c - g.edge.statusRoom }) : (C = { m: Oe - Q.height / 2, c: re + g.edge.labelGap, mw: Q.height, cw: Q.width }, Z = { ...C, c: C.c + g.edge.statusRoom });
    }
    const te = P[0], pe = P[P.length - 1], $e = g.midEl, De = P.find((Oe) => Oe.el === $e), ct = $e === g.elements[0] || !De ? { m: te.m, c: te.c } : { m: ee($e), c: De.c };
    ne.set(g.id, { cubics: L, first: { m: te.m, c: te.c }, last: { m: pe.m, c: pe.c }, label: C, labelAside: Z, mid: ct });
  }
  let fe = 1 / 0, M = -1 / 0, U = 1 / 0, q = -1 / 0;
  const J = (g) => {
    fe = Math.min(fe, g.m), M = Math.max(M, g.m + g.mw), U = Math.min(U, g.c), q = Math.max(q, g.c + g.cw);
  };
  for (const g of ie.values()) J(g);
  for (const g of ke.values()) J(g);
  for (const g of ne.values()) {
    for (const P of g.cubics) for (const j of P) J({ m: j.m, c: j.c, mw: 0, cw: 0 });
    g.label && J(g.label), g.labelAside && J(g.labelAside);
  }
  for (const g of p) for (const P of g) P.kind === "anchor" && J({ m: ee(P), c: $(P), mw: 0, cw: P.c });
  return fe === 1 / 0 && (fe = 0, M = 0, U = 0, q = 0), { nodes: ie, groups: ke, chains: ne, extent: { m0: fe, m1: M, c0: U, c1: q } };
}
function Sm(t) {
  const e = [];
  for (const [r, o] of t) e.push([r, 1], [o, -1]);
  e.sort((r, o) => r[0] - o[0] || r[1] - o[1]);
  let n = 0, s = 0;
  for (const [, r] of e)
    n += r, s = Math.max(s, n);
  return Math.max(1, s);
}
function _m(t) {
  const e = (o) => [Math.min(o.a.c, o.b.c), Math.max(o.a.c, o.b.c)], n = t.slice().sort((o, i) => e(o)[0] - e(i)[0]), s = [];
  let r = -1 / 0;
  for (const o of n) {
    const [i, a] = e(o), c = s[s.length - 1];
    c && i < r + I.laneGap ? (c.push(o), r = Math.max(r, a)) : (s.push([o]), r = a);
  }
  for (const o of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = o.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), c = o.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), l = [...a, ...c], u = Math.max(...l.map((f) => f.lo)), h = Math.min(...l.map((f) => f.hi)), d = l.length;
    if (d === 1 || h - u >= 0) {
      const f = Math.max(0, h - u), p = d > 1 ? Math.min(I.laneGap * 1.5, f / (d - 1)) : 0, m = (u + h) / 2;
      l.forEach((y, b) => {
        y.lane = d === 1 ? (y.lo + y.hi) / 2 : m + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of l) f.lane = (f.lo + f.hi) / 2;
  }
}
function ss(t) {
  const e = [];
  for (const n of t) {
    const s = e[e.length - 1];
    s && Math.abs(s.m - n.m) < 0.01 && Math.abs(s.c - n.c) < 0.01 || e.push(n);
  }
  for (let n = e.length - 2; n > 0; n--) {
    const s = e[n - 1], r = e[n], o = e[n + 1], i = Math.hypot(o.m - s.m, o.c - s.c) || 1, a = Math.abs((r.m - s.m) * (o.c - s.c) - (r.c - s.c) * (o.m - s.m)) / i, c = (r.m - s.m) * (o.m - r.m) + (r.c - s.c) * (o.c - r.c);
    a < 0.05 && c >= 0 && e.splice(n, 1);
  }
  return e;
}
function Fo(t, e, n, s) {
  return (e[t.first] ?? 0) - (n[t.first] ?? 0) / 2 - (s.get(t.group) ?? 0);
}
function Wo(t, e, n, s) {
  return (e[t.last] ?? 0) + (n[t.last] ?? 0) / 2 + (s.get(t.group) ?? 0);
}
function Uo(t, e, n, s, r, o, i, a = []) {
  const c = [], l = o ? I.minRankGapRight : I.minRankGapDown;
  let u = 0;
  for (let h = 0; h < t.length; h++) {
    if (h === 0) {
      c.push(0);
      continue;
    }
    let d = I.layerGap;
    const f = t[h]?.some((p) => p.kind === "node") ? h - 1 : h;
    d = Math.max(d, (l - (e[f] ?? 0)) / 2, i.get(h) ?? 0);
    for (const p of n)
      p.first === h && (d = Math.max(d, (s.get(p.group) ?? 0) + I.frameClear)), p.last === h - 1 && (d = Math.max(d, (r.get(p.group) ?? 0) + I.frameClear));
    u += (e[h - 1] ?? 0) / 2 + d + (e[h] ?? 0) / 2;
    for (const p of a) p.b === h && p.a < h && (u = Math.max(u, (c[p.a] ?? 0) + p.half + p.run));
    c.push(u);
  }
  return c;
}
function zm(t, e, n) {
  const s = t[n], r = t[n + 1];
  if (!s || !r || s.length === 0 || r.length === 0) return 0;
  const o = new Map(r.map((u, h) => [u, h])), i = [];
  for (const u of s) {
    const h = [];
    for (const d of e.get(u) ?? []) {
      const f = o.get(d);
      f !== void 0 && h.push(f);
    }
    h.sort((d, f) => d - f), i.push(...h);
  }
  const a = new Array(r.length + 1).fill(0);
  let c = 0, l = 0;
  for (const u of i) {
    let h = 0;
    for (let d = u + 1; d > 0; d -= d & -d) h += a[d] ?? 0;
    c += l - h;
    for (let d = u + 1; d <= r.length; d += d & -d) a[d] = (a[d] ?? 0) + 1;
    l++;
  }
  return c;
}
function Go(t, e) {
  let n = 0;
  for (let s = 0; s + 1 < t.length; s++) n += zm(t, e, s);
  return n;
}
function Xn(t, e) {
  let n = 0;
  for (const s of t) for (const r of e) s > r && n++;
  return n;
}
function Em(t, e, n, s, r) {
  const o = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const y = m.pop();
      if (o.has(y)) continue;
      o.set(y, i++);
      const b = n.get(y) ?? [];
      for (let w = b.length - 1; w >= 0; w--) m.push(b[w]);
    }
  };
  for (const p of t) for (const m of p) m.kind === "anchor" && (e.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (e.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of r) for (const m of p.elements) o.has(m) || o.set(m, i++);
  for (const p of t) for (const m of p) o.has(m) || o.set(m, i++);
  const c = /* @__PURE__ */ new Map(), l = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const y of t)
      for (const b of y) {
        if (b.group === null) continue;
        const w = m.get(b.group) ?? { sum: 0, n: 0 };
        w.sum += p(b), w.n += 1, m.set(b.group, w);
      }
    for (const [y, b] of m) c.set(y, b.sum / b.n);
  }, u = (p) => o.get(p) ?? 0;
  l(u);
  for (let p = 0; p < t.length; p++) t[p] = Bo(t[p] ?? [], u, c);
  let h = t.map((p) => p.slice()), d = Go(t, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, y = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((x, $) => y.set(x, v.length > 1 ? $ / (v.length - 1) : 0.5));
    const b = m ? [...Array(t.length).keys()].slice(1) : [...Array(t.length).keys()].reverse().slice(1);
    for (const v of b) {
      const x = t[v] ?? [], $ = (S) => {
        const N = ((m ? e.get(S) : n.get(S)) ?? []).map((B) => y.get(B)).filter((B) => B !== void 0);
        return N.length === 0 ? y.get(S) ?? 0 : N.reduce((B, X) => B + X, 0) / N.length;
      }, O = new Map(x.map((S) => [S, $(S)]));
      t[v] = Bo(x, (S) => O.get(S) ?? 0, c), t[v]?.forEach((S, E, N) => y.set(S, N.length > 1 ? E / (N.length - 1) : 0.5));
    }
    const w = /* @__PURE__ */ new Map();
    for (const v of t) v.forEach((x, $) => w.set(x, v.length > 1 ? $ / (v.length - 1) : 0.5));
    l((v) => w.get(v) ?? 0), Om(t, e, n);
    const k = Go(t, n);
    k < d ? (d = k, h = t.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < t.length; p++) t[p] = h[p] ?? [];
}
function Om(t, e, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of t) o.forEach((i, a) => s.set(i, a));
  const r = (o, i) => (i.get(o) ?? []).map((a) => s.get(a) ?? 0);
  for (let o = 0; o < 6; o++) {
    let i = !1;
    for (let a = 0; a < t.length; a++) {
      const c = t[a];
      if (c)
        for (let l = 0; l + 1 < c.length; l++) {
          const u = c[l], h = c[l + 1];
          if (u.group !== h.group || u.kind === "title" || h.kind === "title" || u.pin || h.pin) continue;
          const d = r(u, e), f = r(h, e), p = r(u, n), m = r(h, n), y = Xn(d, f) + Xn(p, m);
          Xn(f, d) + Xn(m, p) < y && (c[l] = h, c[l + 1] = u, s.set(u, l + 1), s.set(h, l), i = !0);
        }
    }
    if (!i) break;
  }
}
function Bo(t, e, n) {
  const s = (h) => h.pin === "first" ? -1e9 : h.pin === "last" ? 1e9 : e(h), r = [], o = /* @__PURE__ */ new Map();
  for (const h of t) {
    if (h.group === null) {
      r.push({ key: s(h), els: [h], group: null });
      continue;
    }
    let d = o.get(h.group);
    d || (d = { key: 0, els: [], group: h.group }, o.set(h.group, d), r.push(d)), d.els.push(h);
  }
  const i = (h) => h.kind === "title" ? -1 / 0 : s(h);
  for (const h of o.values()) {
    h.els.sort((f, p) => i(f) - i(p));
    const d = h.els.filter((f) => f.kind !== "title");
    h.key = d.length > 0 ? d.reduce((f, p) => f + s(p), 0) / d.length : 0;
  }
  const a = r.map((h, d) => ({ entry: h, index: d }));
  a.sort((h, d) => h.entry.key - d.entry.key || h.index - d.index);
  const c = a.map((h) => h.entry), l = c.map((h, d) => h.group !== null ? d : -1).filter((h) => h >= 0), u = c.filter((h) => h.group !== null).sort((h, d) => (n.get(h.group ?? "") ?? 0) - (n.get(d.group ?? "") ?? 0) || (h.group ?? "").localeCompare(d.group ?? ""));
  return l.forEach((h, d) => {
    c[h] = u[d];
  }), c.flatMap((h) => h.els);
}
function Tm(t, e, n, s) {
  for (const r of n.values())
    for (const o of e) {
      const i = o.elements.filter((l) => l.group !== r.group && l.layer >= r.first && l.layer <= r.last && l.kind !== "node");
      if (i.length < 2) continue;
      const a = (l) => {
        const u = t[s(l.layer)] ?? [], h = u.indexOf(l), d = u.findIndex((f) => f.group === r.group);
        return d < 0 || h < 0 ? null : h < d ? "before" : "after";
      }, c = a(i[0]);
      if (c !== null)
        for (const l of i.slice(1)) {
          const u = a(l);
          if (u === c || u === null) continue;
          const h = t[s(l.layer)] ?? [];
          if (h.splice(h.indexOf(l), 1), c === "before") h.splice(h.findIndex((d) => d.group === r.group), 0, l);
          else {
            let d = -1;
            h.forEach((f, p) => {
              f.group === r.group && (d = p);
            }), h.splice(d + 1, 0, l);
          }
        }
    }
}
function ja(t, e) {
  const n = t?.reserve;
  return n ? e === "near" ? [Math.max(I.portEdge, n.nearStart), Math.max(I.portEdge, n.nearEnd)] : [Math.max(I.portEdge, n.farStart), Math.max(I.portEdge, n.farEnd)] : [I.portEdge, I.portEdge];
}
function Na(t, e) {
  return Math.max(I.portGap, Math.min(I.portCorridorMax, t + e));
}
function Am(t) {
  const e = /* @__PURE__ */ new Map(), n = (s, r, o) => {
    const i = e.get(s) ?? { near: [], far: [] };
    i[r].push(o), e.set(s, i);
  };
  for (const s of t) {
    const r = s.elements[0], o = s.elements[s.elements.length - 1];
    r.kind === "node" && n(r, "far", s.edge.corridor), o.kind === "node" && n(o, "near", s.edge.corridor);
  }
  for (const [s, r] of e) {
    let o = s.c;
    for (const i of ["near", "far"]) {
      const a = r[i], c = a.length;
      if (c < 1 || s.node?.span) continue;
      const [l, u] = ja(s.node, i), h = Math.max(0, ...a);
      o = Math.max(o, l + u + (c - 1) * Na(h, h) + (c > 1 ? 0 : 2 * I.portEdge));
    }
    o > s.c + 0.01 && (s.c = Math.ceil(o / 2) * 2, s.anchor = s.c / 2);
  }
}
function Pm(t, e, n, s, r, o, i, a) {
  const c = new Set(t.members), l = [];
  for (let w = t.first; w <= t.last; w++) l.push((e[n(w)] ?? []).filter((k) => c.has(k)));
  for (const w of l) {
    let k = 0;
    w.forEach((v, x) => {
      x > 0 && (k += Zt(w[x - 1], v)), v.offset = k, k += v.c;
    });
  }
  for (let w = 0; w < 30; w++) {
    const k = w % 2 === 0 ? l : l.slice().reverse();
    for (const v of k)
      v.forEach((x, $) => {
        if (x.kind === "title") return;
        const O = [...s.get(x) ?? [], ...r.get(x) ?? []].filter((W) => c.has(W));
        let S = x.offset;
        if (O.length > 0) {
          let W = 0, V = 0;
          for (const ce of O) {
            const xe = o.get(x)?.get(ce) ?? 1;
            W += xe * (ce.offset + ce.anchor), V += xe;
          }
          S = W / V - x.anchor;
        }
        const E = v[$ - 1], N = v[$ + 1], B = E ? E.offset + E.c + Zt(E, x) : -1 / 0, X = N ? N.offset - x.c - Zt(x, N) : 1 / 0;
        x.offset = Math.min(Math.max(S, B), Math.max(B, X));
      });
  }
  const u = l.find((w) => w.some((k) => k.kind === "title")), h = u?.find((w) => w.kind === "title");
  if (u && h) {
    const w = t.members.filter((x) => x.kind !== "hold" && x.kind !== "title");
    h.offset = w.length > 0 ? Math.min(...w.map((x) => x.offset)) : 0;
    let k = h.offset + h.c, v = h;
    for (const x of u)
      x === h || x.kind === "hold" || (x.offset = Math.max(x.offset, k + Zt(v, x)), k = x.offset + x.c, v = x);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const w of t.members)
    w.kind !== "hold" && (d = Math.min(d, w.offset), f = Math.max(f, w.offset + w.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = I.groupPad + (i ? I.groupHeader : 0);
  let m = f - d;
  const y = i ? I.groupHeader : a;
  let b = 0;
  m < y && (b = (y - m) / 2, m = y);
  for (const w of t.members) w.offset = w.kind === "hold" ? p + b : w.offset - d + p + b;
  t.size = p + m + I.groupPad;
}
function Im(t, e, n, s, r) {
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
      const k = b[w], v = b[w + 1], x = i.get(k), $ = i.get(v);
      if (x === $) continue;
      const O = x.kind === "block" || $.kind === "block" ? I.blockGap : Zt(k, v), S = l.get(x)?.get($) ?? -1 / 0;
      O > S && (l.get(x)?.set($, O), c.get($)?.set(x, O));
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
    for (const [k, v] of c.get(b) ?? []) w = Math.max(w, k.top + a(k) + v);
    b.top = w;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, w] of i) f.set(b, w.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of o) {
    const w = [], k = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of k)
      for (const x of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const $ = i.get(x);
        !$ || $ === b || w.push({ own: f.get(v) ?? 0, other: $, otherRel: f.get(x) ?? 0, w: r.get(v)?.get(x) ?? 1 });
      }
    p.set(b, w);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of o) m.set(b, { preds: [...c.get(b) ?? []], succs: [...l.get(b) ?? []] });
  const y = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const w = b % 2 === 0 ? d : y;
    let k = 0;
    for (const v of w) {
      const x = p.get(v) ?? [];
      if (x.length === 0) continue;
      let $ = 0, O = 0;
      for (const W of x)
        $ += W.w * (W.other.top + W.otherRel - W.own), O += W.w;
      const S = $ / O;
      let E = -1 / 0, N = 1 / 0;
      const B = m.get(v);
      for (const [W, V] of B?.preds ?? []) E = Math.max(E, W.top + a(W) + V);
      for (const [W, V] of B?.succs ?? []) N = Math.min(N, W.top - a(v) - V);
      E > N && (N = E);
      const X = Math.min(Math.max(S, E), N);
      k = Math.max(k, Math.abs(X - v.top)), v.top = X;
    }
    if (k < 0.05 && b > 4) break;
  }
  for (const b of o)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function Rm(t, e, n, s, r) {
  const o = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top + h.size + I.blockGap : r(l) + l.c + Zt(l, u);
  }, i = (l, u) => {
    const h = l.group !== null && l.group !== u.group ? s.get(l.group) : void 0;
    return h ? h.top - I.blockGap : r(l) - Zt(u, l);
  }, a = (l, u) => {
    const h = e[n(l.layer)] ?? [], d = h.indexOf(l), f = h[d - 1], p = h[d + 1], m = r(l) + u;
    if (f && o(f, l) > m + 0.01 || p && m + l.c > i(p, l) + 0.01) return !1;
    const y = l.group !== null ? s.get(l.group) : void 0;
    if (y) {
      const b = l.offset + u;
      if (b < I.groupPad - 0.01 || b + l.c > y.size - I.groupPad + 0.01) return !1;
      l.offset = b;
    } else l.pos += u;
    return !0;
  }, c = (l) => l.kind === "node" ? r(l) + (l.node?.attach?.centre(l.c) ?? l.c / 2) : r(l) + l.anchor;
  for (let l = 0; l < 3; l++)
    for (const u of t)
      for (let h = 1; h + 1 < u.elements.length; h++) {
        const d = u.elements[h];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = r(d) + d.anchor, p = [c(u.elements[h - 1]) - f, c(u.elements[h + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < I.straightReach).sort((m, y) => Math.abs(m) - Math.abs(y));
        for (const m of p) if (a(d, m)) break;
      }
}
function Cm(t, e) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), r = (o, i, a, c, l) => {
    let u = s.get(o);
    u || (u = /* @__PURE__ */ new Map(), s.set(o, u)), u.set(i, [...u.get(i) ?? [], { key: a, other: c, corridor: l }]);
  };
  for (const o of t) {
    const i = o.elements[0], a = o.elements[o.elements.length - 1], c = o.elements[1], l = o.elements[o.elements.length - 2];
    i.kind === "node" && r(i, "far", `out:${o.id}`, e(c) + c.anchor, o.edge.corridor), a.kind === "node" && r(a, "near", `in:${o.id}`, e(l) + l.anchor, o.edge.corridor);
  }
  for (const [o, i] of s)
    for (const [a, c] of i) {
      c.sort((O, S) => O.other - S.other || O.key.localeCompare(S.key));
      const l = e(o), [u, h] = ja(o.node, a), d = o.node?.span?.(a, o.c), f = l + (d ? d[0] : u), p = l + (d ? d[1] : o.c - h), m = Math.min(Math.max(f, l + (o.node?.attach?.centre(o.c) ?? o.c / 2)), Math.max(f, p)), y = c.length;
      if (y === 1) {
        const O = c[0];
        n.set(O.key, m);
        continue;
      }
      const b = [];
      for (let O = 0; O + 1 < y; O++) b.push(Math.max(I.portSpread, Na(c[O].corridor, c[O + 1].corridor)));
      const w = b.reduce((O, S) => O + S, 0), k = w > 0 ? Math.min(1, Math.max(0, p - f) / w) : 0, v = w * k;
      let x = m - v / 2;
      x < f && (x = f), x + v > p && (x = Math.max(f, p - v));
      let $ = x;
      c.forEach((O, S) => {
        n.set(O.key, $), $ += (b[S] ?? 0) * k;
      });
    }
  return n;
}
function Ho(t, e) {
  return [t, { m: t.m + (e.m - t.m) / 3, c: t.c + (e.c - t.c) / 3 }, { m: t.m + 2 * (e.m - t.m) / 3, c: t.c + 2 * (e.c - t.c) / 3 }, e];
}
const Kn = 0.5523;
function rs(t) {
  const e = [];
  if (t.length < 2) return e;
  let n = t[0];
  for (let s = 1; s < t.length; s++) {
    const r = t[s], o = t[s + 1];
    if (!o) {
      Math.hypot(r.m - n.m, r.c - n.c) > 0.01 && e.push(Ho(n, r));
      break;
    }
    const i = t[s - 1], a = Math.hypot(r.m - i.m, r.c - i.c), c = Math.hypot(o.m - r.m, o.c - r.c), l = Math.min(I.corner, a / 2, c / 2), u = { m: (r.m - i.m) / (a || 1), c: (r.c - i.c) / (a || 1) }, h = { m: (o.m - r.m) / (c || 1), c: (o.c - r.c) / (c || 1) }, d = { m: r.m - u.m * l, c: r.c - u.c * l }, f = { m: r.m + h.m * l, c: r.c + h.c * l };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && e.push(Ho(n, d)), l > 0.01 && e.push([d, { m: d.m + u.m * l * Kn, c: d.c + u.c * l * Kn }, { m: f.m - h.m * l * Kn, c: f.c - h.c * l * Kn }, f]), n = f;
  }
  return e;
}
function lr(t, e) {
  return Math.max(0, t.bands.findIndex(([n, s]) => e >= n && e <= s));
}
function jm(t) {
  const e = t.extent.m0 + t.extent.m1, n = (o) => ({ m: e - o.m, c: o.c }), s = (o) => ({ ...o, m: e - o.m - o.mw }), r = /* @__PURE__ */ new Map();
  for (const [o, i] of t.chains)
    r.set(o, {
      cubics: i.cubics.map((a) => a.map(n)),
      first: n(i.first),
      last: n(i.last),
      label: i.label ? s(i.label) : null,
      labelAside: i.labelAside ? s(i.labelAside) : null,
      mid: n(i.mid)
    });
  return {
    nodes: new Map([...t.nodes].map(([o, i]) => [o, s(i)])),
    groups: new Map([...t.groups].map(([o, i]) => [o, s(i)])),
    chains: r,
    extent: t.extent
  };
}
function ur(t, e, n) {
  const s = t.direction === "right", r = new Set(t.nodes.map((M) => M.id)), i = t.edges.filter((M) => r.has(M.from) && r.has(M.to) && M.from !== M.to).map((M) => {
    const U = e.reversed.has(M.id), q = U ? M.to : M.from, J = U ? M.from : M.to;
    return { edge: M, u: q, v: J, reversed: U, bu: lr(n, e.rank.get(q) ?? 0), bv: lr(n, e.rank.get(J) ?? 0) };
  }), a = i.filter((M) => M.bu !== M.bv), c = (M) => M.bv === M.bu + 1, l = [];
  n.bands.forEach(([M, U], q) => {
    const J = a.some((C) => C.bv === q) ? 1 : 0, g = { right: s, flip: n.bands.length > 1 && q % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, P = /* @__PURE__ */ new Set();
    for (const C of t.nodes) {
      const Z = e.rank.get(C.id) ?? 0;
      Z < M || Z > U || (P.add(C.id), g.nodes.push({ node: C, layer: 2 * (Z - M + J) }));
    }
    const j = new Set(t.nodes.filter((C) => P.has(C.id) && C.group !== null).map((C) => C.group));
    g.groups = t.groups.filter((C) => j.has(C.id) || q === 0 && !t.nodes.some((Z) => Z.group === C.id));
    const R = 2 * (U - M + J + 1), L = (C) => 2 * ((e.rank.get(C) ?? 0) - M + J);
    for (const C of i)
      if (C.bu === q && C.bv === q) g.edges.push({ edge: C.edge, from: `n:${C.u}`, to: `n:${C.v}`, labelled: !0 });
      else if (C.bu === q) {
        const Z = `x:${C.edge.id}`, Q = c(C);
        g.anchors.push({ key: Z, layer: Q ? L(C.u) + 2 : R, corridor: C.edge.corridor, ...Q ? { pin: "last" } : {} }), g.edges.push({ edge: C.edge, from: `n:${C.u}`, to: Z, labelled: !0 });
      } else if (C.bv === q) {
        const Z = `e:${C.edge.id}`, Q = c(C);
        g.anchors.push({ key: Z, layer: Q ? L(C.v) - 2 : 0, corridor: C.edge.corridor, ...Q ? { pin: "first" } : {} }), g.edges.push({ edge: C.edge, from: Z, to: `n:${C.v}`, labelled: !1 });
      }
    l.push(Mm(g));
  });
  const u = n.bands.length > 1;
  for (let M = 1; M < l.length; M += 2) u && (l[M] = jm(l[M]));
  const h = (M) => M % 2 === 0 ? "high" : "low", d = (M) => M % 2 === 0 ? "low" : "high", f = (M) => h(M.bu) === d(M.bv) && !c(M), p = Math.min(I.gutterLaneMax, Math.max(I.laneGap, ...a.map((M) => I.corridorShare * M.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const M of a) {
    if (f(M)) continue;
    const U = M.bv - 1;
    m.set(U, [...m.get(U) ?? [], M]);
  }
  const y = Math.max(0, ...l.map((M) => M.extent.m1 - M.extent.m0)), b = [];
  let w = 0;
  l.forEach((M, U) => {
    const q = U % 2 === 1 && u ? y - M.extent.m1 : -M.extent.m0;
    b.push({ dm: q, dc: w - M.extent.c0 });
    const J = m.get(U)?.length ?? 0;
    w += M.extent.c1 - M.extent.c0 + 2 * I.gutterPad + Math.max(0, J - 1) * p;
  });
  const k = (M, U) => ({ m: U.m + (b[M]?.dm ?? 0), c: U.c + (b[M]?.dc ?? 0) }), v = (M, U) => ({ ...U, m: U.m + (b[M]?.dm ?? 0), c: U.c + (b[M]?.dc ?? 0) }), x = (M) => {
    const U = l[M.bu]?.chains.get(M.edge.id);
    return U ? k(M.bu, U.last) : { m: 0, c: 0 };
  }, $ = (M) => {
    const U = l[M.bv]?.chains.get(M.edge.id);
    return U ? k(M.bv, U.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const M of ["high", "low"]) {
    const U = a.filter((J) => !c(J) && (h(J.bu) === M || d(J.bv) === M)), q = (J) => f(J) ? Math.abs($(J).c - x(J).c) : 1 / 0;
    U.sort((J, g) => q(J) - q(g) || x(J).c - x(g).c || J.edge.id.localeCompare(g.edge.id)), U.forEach((J, g) => O.set(`${M}|${J.edge.id}`, M === "high" ? y + I.lanePad + g * I.laneGap : -20 - g * I.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [M, U] of m) {
    const q = (j) => c(j) ? Math.abs($(j).m - x(j).m) : 1e9 + x(j).c, J = U.slice().sort((j, R) => q(R) - q(j) || j.edge.id.localeCompare(R.edge.id)), g = l[M], P = (b[M]?.dc ?? 0) + (g?.extent.c1 ?? 0) + I.gutterPad;
    J.forEach((j, R) => S.set(j, P + (J.length - 1 - R) * p));
  }
  const E = (M) => s ? { x: M.m, y: M.c } : { x: M.c, y: M.m }, N = (M) => s ? { x: M.m, y: M.c, width: M.mw, height: M.cw } : { x: M.c, y: M.m, width: M.cw, height: M.mw }, B = /* @__PURE__ */ new Map(), X = /* @__PURE__ */ new Map(), W = /* @__PURE__ */ new Map(), V = /* @__PURE__ */ new Map();
  l.forEach((M, U) => {
    for (const [q, J] of M.nodes) {
      const g = v(U, J);
      B.set(q, N(g));
      const P = e.rank.get(q) ?? 0, j = V.get(P);
      V.set(P, j ? { m0: Math.min(j.m0, g.m), m1: Math.max(j.m1, g.m + g.mw), c0: Math.min(j.c0, g.c), c1: Math.max(j.c1, g.c + g.cw) } : { m0: g.m, m1: g.m + g.mw, c0: g.c, c1: g.c + g.cw });
    }
    for (const [q, J] of M.groups) {
      const g = N(v(U, J));
      X.has(q) || X.set(q, g), W.set(q, [...W.get(q) ?? [], g]);
    }
  });
  const ce = (M, U) => U.map((q) => k(M, q)), xe = /* @__PURE__ */ new Map();
  for (const M of i) {
    const U = l[M.bu]?.chains.get(M.edge.id);
    if (!U) continue;
    let q = U.cubics.map((Z) => ce(M.bu, Z)), J = k(M.bu, U.mid);
    const g = U.label ? v(M.bu, U.label) : null, P = U.labelAside ? v(M.bu, U.labelAside) : null;
    if (M.bu !== M.bv) {
      const Z = l[M.bv]?.chains.get(M.edge.id);
      if (!Z) continue;
      const Q = k(M.bu, U.last), te = k(M.bv, Z.first), pe = O.get(`${h(M.bu)}|${M.edge.id}`) ?? y;
      if (c(M)) {
        const $e = S.get(M) ?? (Q.c + te.c) / 2;
        q.push(...rs(ss([Q, { m: Q.m, c: $e }, { m: te.m, c: $e }, te]))), U.label || (J = { m: (Q.m + te.m) / 2, c: $e });
      } else if (f(M))
        q.push(...rs(ss([Q, { m: pe, c: Q.c }, { m: pe, c: te.c }, te]))), U.label || (J = { m: pe, c: (Q.c + te.c) / 2 });
      else {
        const $e = O.get(`${d(M.bv)}|${M.edge.id}`) ?? 0, De = S.get(M) ?? Q.c;
        q.push(...rs(ss([Q, { m: pe, c: Q.c }, { m: pe, c: De }, { m: $e, c: De }, { m: $e, c: te.c }, te]))), U.label || (J = { m: pe, c: (Q.c + De) / 2 });
      }
      q.push(...Z.cubics.map(($e) => ce(M.bv, $e)));
    }
    if (M.reversed && (q = q.slice().reverse().map((Z) => [Z[3], Z[2], Z[1], Z[0]])), q.length === 0) continue;
    const j = q.map((Z) => Z.map(E)), R = j[j.length - 1];
    let L = { x: R[3].x - R[2].x, y: R[3].y - R[2].y };
    Math.hypot(L.x, L.y) < 0.01 && (L = { x: R[3].x - R[0].x, y: R[3].y - R[0].y });
    const C = Math.hypot(L.x, L.y) || 1;
    xe.set(M.edge.id, {
      id: M.edge.id,
      segments: j,
      mid: E(J),
      axis: s ? "horizontal" : "vertical",
      label: g ? N(g) : null,
      labelAside: P ? N(P) : null,
      start: j[0][0],
      end: R[3],
      endDirection: { x: L.x / C, y: L.y / C }
    });
  }
  let le = 1 / 0, ae = 1 / 0, ee = -1 / 0, ie = -1 / 0;
  const ke = (M) => {
    le = Math.min(le, M.x), ae = Math.min(ae, M.y), ee = Math.max(ee, M.x + M.width), ie = Math.max(ie, M.y + M.height);
  };
  for (const M of B.values()) ke(M);
  for (const M of W.values()) for (const U of M) ke(U);
  for (const M of xe.values()) {
    M.label && ke(M.label), M.labelAside && ke(M.labelAside);
    for (const U of M.segments) for (const q of U) ke({ x: q.x, y: q.y, width: 0, height: 0 });
  }
  le === 1 / 0 && (le = 0, ae = 0, ee = 0, ie = 0);
  const he = I.margin - le, at = I.margin - ae, ne = (M) => ({ x: M.x + he, y: M.y + at, width: M.width, height: M.height }), fe = (M) => ({ x: M.x + he, y: M.y + at });
  for (const [M, U] of B) B.set(M, ne(U));
  for (const [M, U] of X) X.set(M, ne(U));
  for (const [M, U] of W) W.set(M, U.map(ne));
  for (const [M, U] of xe)
    xe.set(M, {
      ...U,
      segments: U.segments.map((q) => q.map(fe)),
      mid: fe(U.mid),
      label: U.label ? ne(U.label) : null,
      labelAside: U.labelAside ? ne(U.labelAside) : null,
      start: fe(U.start),
      end: fe(U.end)
    });
  return {
    layout: { direction: t.direction, width: ee - le + 2 * I.margin, height: ie - ae + 2 * I.margin, nodes: B, groups: X, groupParts: W, edges: xe, bands: n.bands.length },
    rankExtent: V
  };
}
function hr(t, e, n) {
  const s = Me.height - 2 * Me.pad, r = Me.height * n - 2 * Me.pad;
  return Math.min(Me.maxScale, r / Math.max(1, t), s / Math.max(1, e));
}
function Nm(t, e) {
  const n = t.maxRank, s = new Set(t.breaks), r = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) r.add(Math.round(e(0, a)));
  const o = /* @__PURE__ */ new Set(), i = [];
  for (const a of [...r].sort((c, l) => c - l)) {
    const c = [];
    let l = 0;
    for (; l <= n; ) {
      let h = l;
      for (; h + 1 <= n && e(l, h + 1) <= a + 0.5; ) h++;
      if (h < n) {
        for (let d = h; d > l; d--)
          if (s.has(d + 1) && e(l, d) >= I.foldUnitShare * a) {
            h = d;
            break;
          }
      }
      c.push([l, h]), l = h + 1;
    }
    if (c.length < 2 || c.length > I.foldMax) continue;
    const u = c.map((h) => h.join("-")).join(",");
    o.has(u) || (o.add(u), i.push({ bands: c }));
  }
  return i;
}
function Zm(t, e, n, s) {
  const r = n.direction === "right", o = n.aspect ?? 1, i = (v, x) => {
    let $ = 1 / 0, O = -1 / 0, S = 1 / 0, E = -1 / 0;
    for (let N = v; N <= x; N++) {
      const B = t.rankExtent.get(N);
      B && ($ = Math.min($, B.m0), O = Math.max(O, B.m1), S = Math.min(S, B.c0), E = Math.max(E, B.c1));
    }
    return $ === 1 / 0 ? { main: 0, cross: 0 } : { main: O - $, cross: E - S };
  }, a = t.layout, c = r ? a.width : a.height, l = r ? a.height : a.width, u = i(0, e.maxRank), h = Math.max(0, c - u.main), d = Math.max(0, l - u.cross), f = (v, x) => r ? hr(v, x, o) : hr(x, v, o), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), y = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(c, l), w = [], k = (v, x) => {
    if (!x) return !0;
    const $ = I.foldTie;
    return v.zoom > x.zoom * $ ? !0 : x.zoom > v.zoom * $ ? !1 : v.wraps !== x.wraps ? v.wraps < x.wraps : v.inner !== x.inner ? v.inner < x.inner : v.plan.bands.length < x.plan.bands.length;
  };
  for (const v of Nm(e, (x, $) => i(x, $).main)) {
    let x = 0, $ = 0;
    for (const [B, X] of v.bands) {
      const W = i(B, X);
      x = Math.max(x, W.main), $ += W.cross + d * I.bandSlack;
    }
    const O = v.bands.length;
    $ += d * (1 - I.bandSlack) + (O - 1) * (2 * I.gutterPad + I.laneGap), x += h + 2 * I.lanePad + 2 * I.laneGap;
    const S = (B) => lr(v, e.rank.get(B) ?? 0);
    let E = 0, N = 0;
    for (const B of y) {
      if (S(B.from) === S(B.to)) continue;
      E++;
      const X = m.get(B.from) ?? null;
      X !== null && X === (m.get(B.to) ?? null) && N++;
    }
    w.push({ plan: v, zoom: f(x, $), wraps: E, inner: N });
  }
  return w.sort((v, x) => k(v, x) ? -1 : k(x, v) ? 1 : 0), w.filter((v) => v.zoom > b * I.foldEstimateSlack).slice(0, I.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function Lm(t) {
  const e = [];
  for (const n of t.edges.values()) {
    const s = [];
    n.segments.forEach((r, o) => {
      o === 0 && s.push({ x: r[0].x, y: r[0].y }), s.push({ x: r[3].x, y: r[3].y });
    }), e.push(s);
  }
  return e;
}
function Dm(t, e, n, s) {
  const r = (e.x - t.x) * (s.y - n.y) - (e.y - t.y) * (s.x - n.x);
  if (Math.abs(r) < 1e-9) return !1;
  const o = ((n.x - t.x) * (s.y - n.y) - (n.y - t.y) * (s.x - n.x)) / r, i = ((n.x - t.x) * (e.y - t.y) - (n.y - t.y) * (e.x - t.x)) / r;
  return o > 1e-6 && o < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function Fm(t) {
  const e = Lm(t);
  let n = 0, s = 0;
  const r = (t.width + t.height) / 2, o = e.map((l) => {
    let u = 0, h = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return l.forEach((m, y) => {
      y > 0 && (u += Math.hypot(m.x - l[y - 1].x, m.y - l[y - 1].y)), h = Math.min(h, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += u, u > r && s++, { x0: h, y0: d, x1: f, y1: p };
  });
  let i = 0;
  for (let l = 0; l < e.length; l++)
    for (let u = l + 1; u < e.length; u++) {
      const h = o[l], d = o[u];
      if (h.x1 < d.x0 || d.x1 < h.x0 || h.y1 < d.y0 || d.y1 < h.y0) continue;
      const f = e[l], p = e[u];
      for (let m = 1; m < f.length; m++) {
        const y = f[m - 1], b = f[m], w = Math.min(y.x, b.x), k = Math.max(y.x, b.x), v = Math.min(y.y, b.y), x = Math.max(y.y, b.y);
        for (let $ = 1; $ < p.length; $++) {
          const O = p[$ - 1], S = p[$];
          Math.max(O.x, S.x) < w || Math.min(O.x, S.x) > k || Math.max(O.y, S.y) < v || Math.min(O.y, S.y) > x || Dm(y, b, O, S) && i++;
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
      c += Math.max(0, u.width * u.height - I.frameFill * h);
    }
  return { length: n / I.lineUnit, long: s, crossings: i, split: a, emptyFrame: c / (I.lineUnit * I.lineUnit) };
}
function Wm(t) {
  return t.length + I.scoreLong * t.long + I.scoreCrossing * t.crossings + I.scoreSplit * t.split + I.scoreEmptyFrame * t.emptyFrame;
}
function Um(t) {
  const e = t.aspect ?? 1.7777777777777777, n = t.readable ?? I.readableDefault, s = (c) => hr(c.width, c.height, e), r = t.nodes.length > I.foldTryNodes, o = t.groups.length === 0 ? ["global"] : r ? ["units"] : ["global", "units"], i = [], a = (c, l, u) => {
    const h = Fm(c);
    i.push({ layout: c, mode: l, bands: u, zoom: s(c), quality: h, score: Wm(h) });
  };
  for (const c of o) {
    const l = Ca(t, c), u = ur(t, l, { bands: [[0, l.maxRank]] });
    if (a(u.layout, c, [[0, l.maxRank]]), l.maxRank === 0) continue;
    const h = s(u.layout), d = Zm(u, l, t), f = t.nodes.length <= I.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      h >= n && p.zoom < h / I.textMuchSmaller || a(ur(t, l, p.plan).layout, c, p.plan.bands);
  }
  return i;
}
function Gm(t, e) {
  const n = t.filter((s) => s.zoom >= e);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), r = n.filter((a) => a.zoom >= s * I.textMuchSmaller), o = Math.min(...r.map((a) => a.score));
    return r.filter((a) => a.score <= o * I.scoreTie + I.scoreTieAbs).slice().sort((a, c) => c.zoom - a.zoom || a.score - c.score)[0];
  }
  return t.slice().sort((s, r) => Math.abs(s.zoom - r.zoom) <= Math.max(s.zoom, r.zoom) * (1 - 1 / I.foldTieClose) ? s.score - r.score : r.zoom - s.zoom)[0];
}
function Bm(t) {
  if (t.aspect === void 0) {
    const s = Ca(t);
    return ur(t, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const e = t.readable ?? I.readableDefault, n = Um(t);
  return (Gm(n, e) ?? n[0]).layout;
}
function Hm(t) {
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
const de = {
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
}, St = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function ys(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set(), o = s?.[n];
  typeof o == "string" && r.add(o);
  for (const i of t.scene.steps) {
    const a = i.set?.[e]?.[n];
    typeof a == "string" && r.add(a);
  }
  return [...r];
}
function Vm(t, e) {
  const n = ys(t, e, "sublabel");
  return n.length > 0 && n.every(dm) ? H.sublabelMono : H.sublabel;
}
function Za(t, e, n) {
  return t * H.label.line + (e > 0 ? de.subGap + e * n.line : 0);
}
function Jm(t, e, n) {
  const r = t.get(e)?.kind ?? "generic", o = Hm(r), i = Vm(t, e), a = ys(t, e, "label"), c = ys(t, e, "sublabel");
  let l = 0, u = 1, h = 0;
  for (const O of a) {
    const S = Pt(O, H.label, de.maxText, n);
    u = Math.max(u, S.length), l = Math.max(l, cr(S, H.label, n));
  }
  for (const O of c) {
    const S = Pt(O, i, de.maxText, n);
    h = Math.max(h, S.length), l = Math.max(l, cr(S, i, n));
  }
  l = Math.ceil(l);
  const d = Za(u, h, i), f = o !== "person", p = f ? de.glyph + de.glyphGap : 0;
  let m = de.padX, y = de.padX, b = de.padY, w = de.padY;
  o === "cylinder" ? (b = de.capRy * 2 + 7, w = 9) : o === "pipe" ? (m = de.pipeRx * 2 + 6, y = de.pipeRx + 12) : o === "cloud" ? (m = 22, y = 22, b = 15, w = 15) : o === "page" ? y = de.padX + 4 : o === "person" && (b = 8 + de.figure + 6, w = 6, m = 8, y = 8);
  let k = m + p + l + y, v = b + d + w;
  o === "person" ? k = Math.max(k, 76) : k = Math.max(k, de.minWidth), o !== "person" && (v = Math.max(v, de.minHeight + (o === "cylinder" ? 8 : 0))), k = Math.ceil(k / 2) * 2, v = Math.ceil(v / 2) * 2;
  const x = p + l, $ = o === "person" ? (k - l) / 2 : m + (k - m - y - x) / 2;
  return {
    id: e,
    shape: o,
    kind: r,
    width: k,
    height: v,
    glyph: f,
    textX: o === "person" ? k / 2 : $ + p,
    textTop: b,
    textBottom: v - w,
    textWidth: l,
    centred: o === "person",
    subStyle: i
  };
}
function Xm(t, e, n) {
  const s = ys(t, e, "label"), r = t.get(e)?.change !== null || t.scene.steps.some((l) => l.mark?.[e] !== void 0 && l.mark[e] !== "none"), o = t.scene.steps.some((l) => {
    const u = l.set?.[e]?.status;
    return typeof u == "string" && u !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const l of s) {
    const u = Pt(l, H.edgeLabel, St.maxText, n);
    a = Math.max(a, u.length), i = Math.max(i, cr(u, H.edgeLabel, n));
  }
  const c = r ? St.markRoom : 0;
  return { width: Math.ceil(i) + c + 2, height: a * H.edgeLabel.line, textWidth: Math.ceil(i), markRoom: c, statusRoom: o ? St.statusRoom : 0 };
}
const Te = {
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
}, ut = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Re = {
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
}, Ze = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Yt = 11, Vo = 3, Yn = 6, Ws = { mark: 24, badgeGap: 16, end: 8 }, Jo = 13, je = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, La = Math.min(H.label.size, H.edgeLabel.size, H.groupLabel.size, H.packet.size, H.frameTitle.size, H.stubName.size), Km = Me.minText / La, Xo = 1.25, dr = 16 / 9;
function Ko(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / dr) / Math.log(Xo));
  return dr * Xo ** Math.max(-8, Math.min(8, e));
}
const Rn = H.stubName;
function jr(t, e, n) {
  const s = e === "error" ? je.errorRoom : 0;
  return t === null ? (e === "event" ? je.eventDot : je.dotWidth) + s : Math.ceil(n.width(t, H.packet)) + je.pad + s;
}
function Ym(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const s of t.scene.steps)
    for (const r of s.send ?? []) {
      const o = jr(r.label ?? null, r.tone, e);
      for (let i = 0; i + 1 < r.path.length; i++)
        for (const a of t.edgesJoining(r.path[i] ?? "", r.path[i + 1] ?? "")) {
          const c = t.level(t.get(a)?.level ?? null)?.direction !== "down", l = n.get(a) ?? { across: 0, along: 0, run: 0 }, u = (c ? o : je.height) + 2 * je.clear + je.travel;
          n.set(a, { across: Math.max(l.across, je.height / 2 + je.clear), along: Math.max(l.along, o / 2 + je.clear), run: Math.max(l.run, u) });
        }
    }
  return n;
}
function qn(t, e, n) {
  const s = Math.min(1, Math.abs(t) / Math.max(1, e));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function qm(t, e) {
  const n = e - 2 * Ze.side, s = Math.max(2, Math.round(n / Ze.bumpWidth)), r = n / s;
  if (t < Ze.side || t > e - Ze.side) return Ze.base;
  const o = Math.min(s - 1, Math.floor((t - Ze.side) / r)), i = Ze.side + (o + 0.5) * r, a = r * Ze.bumpRadius, c = Ze.base + Math.sqrt(Math.max(0, a * a - (r / 2) ** 2));
  return Math.max(0, c - Math.sqrt(Math.max(0, a * a - (t - i) ** 2)));
}
function Yo(t, e) {
  const n = e - Ze.base, s = n * Ze.lobe, r = (e + Ze.base) / 2, o = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = t - r;
  return Math.abs(i) >= s ? Ze.side : Math.max(0, Ze.side + o - Math.sqrt(s * s - i * i));
}
function Qm(t, e) {
  const n = t.width;
  switch (t.shape) {
    case "cylinder":
      return e ? void 0 : { near: (s, r) => qn(s - r / 2, r / 2, de.capRy), far: (s, r) => qn(s - r / 2, r / 2, de.capRy), centre: (s) => s / 2 };
    case "pipe":
      return e ? { near: (s, r) => qn(s - r / 2, r / 2, de.pipeRx), far: (s, r) => qn(s - r / 2, r / 2, de.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!e) return { near: () => Re.headCy - Re.headR - 1, far: () => 2, centre: (r) => r / 2 };
      const s = (r) => r < Re.shoulderTop ? n / 2 - Re.headR - 1 : r <= Re.shoulderBottom ? n / 2 - Re.shoulderHalf - 1 : Math.max(0, (n - t.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Re.shoulderTop + Re.shoulderBottom) / 2 };
    }
    case "cloud":
      return e ? { near: (s, r) => Math.max(0, Yo(s, r) - 1), far: (s, r) => Math.max(0, Yo(s, r) - 1), centre: (s) => (s + Ze.base) / 2 } : { near: (s) => Math.max(0, qm(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function eg(t, e) {
  const n = t.width;
  return e ? () => [Re.figureTop + Re.portInset, Re.shoulderBottom - Re.portInset] : (s, r) => s === "near" ? [r / 2 - Re.shoulderHalf + Re.portInset, r / 2 + Re.shoulderHalf - Re.portInset] : [Math.max(0, (n - t.textWidth) / 2), Math.min(n, (n + t.textWidth) / 2)];
}
function Da(t, e, n) {
  let s = 0;
  const r = /* @__PURE__ */ new Set();
  for (const o of t.scene.steps) {
    const i = o.set?.[e]?.badge;
    typeof i == "string" && r.add(i);
  }
  for (const o of r) s = Math.max(s, bn(o, n));
  return s;
}
function tg(t, e, n, s) {
  const r = Da(t, e.id, s), o = t.get(e.id)?.hasInside ?? !1;
  return e.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Yt, nearEnd: Yt, farStart: r > 0 ? Jo : Yn, farEnd: o ? Yt : Yn } : { nearStart: Yt + Vo, nearEnd: r > 0 ? Math.max(Jo, r - In.overhang + Vo) : Yn, farStart: Yt, farEnd: o ? Yt : Yn };
}
function ng(t, e, n) {
  const s = t.get(e), r = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let o = 0, i = s?.change !== null && s?.change !== void 0;
  for (const c of t.scene.steps) {
    const l = c.set?.[e];
    typeof l?.label == "string" && r.add(l.label), typeof l?.badge == "string" && (o = Math.max(o, bn(l.badge, n))), c.mark?.[e] !== void 0 && c.mark[e] !== "none" && (i = !0);
  }
  let a = 0;
  for (const c of r) a = Math.max(a, n.width(c, H.groupLabel));
  return Math.ceil(a + (i ? Ws.mark : 0) + (o > 0 ? o + Ws.badgeGap : 0) + Ws.end);
}
function Fa(t, e) {
  const n = /* @__PURE__ */ new Set(), s = t.get(e)?.label;
  typeof s == "string" && n.add(s);
  for (const r of t.scene.steps) {
    const o = r.set?.[e]?.label;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function sg(t, e, n, s) {
  let r = 0;
  for (const o of Fa(t, e)) r = Math.max(r, n.width(o, s));
  return Math.ceil(r);
}
const ws = " › ";
function rg(t, e) {
  const n = [
    ["left", Math.abs(t.x - e.x)],
    ["right", Math.abs(t.x - e.x - e.width)],
    ["top", Math.abs(t.y - e.y)],
    ["bottom", Math.abs(t.y - e.y - e.height)]
  ];
  return n.sort((s, r) => s[1] - r[1]), n[0][0];
}
function og(t, e, n) {
  const s = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const a of t.objects.values())
    if (a.type === "node" && s.set(a.id, Jm(t, a.id, e)), a.type === "edge") {
      const c = Xm(t, a.id, e);
      c && r.set(a.id, c);
    }
  const o = Ym(t, e), i = /* @__PURE__ */ new Map();
  for (const [a, c] of t.levels) {
    const l = c.direction === "right", u = {
      direction: c.direction,
      aspect: n,
      readable: Km,
      nodes: c.nodes.map((h) => {
        const d = s.get(h), f = t.get(h)?.group ?? null, p = { id: h, width: d?.width ?? de.minWidth, height: d?.height ?? de.minHeight, group: f !== null && c.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = Qm(d, l), y = d.shape === "person" ? eg(d, l) : void 0;
        return { ...p, reserve: tg(t, d, l, e), ...m ? { attach: m } : {}, ...y ? { span: y } : {} };
      }),
      edges: c.edges.map((h) => t.get(h)).filter((h) => h !== void 0 && h.ends !== null).map((h) => {
        const d = r.get(h.id), f = o.get(h.id);
        return {
          id: h.id,
          from: h.ends?.[0] ?? "",
          to: h.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: St.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? l ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: c.groups.map((h) => ({ id: h, labelWidth: ng(t, h, e) }))
    };
    i.set(a, u);
  }
  return { nodes: s, edgeLabels: r, inputs: i };
}
function Wa(t, e, n) {
  const { nodes: s, edgeLabels: r, inputs: o } = og(t, e, n), i = /* @__PURE__ */ new Map();
  for (const [m, y] of o) i.set(m, Bm(y));
  const a = i.get(jt(null));
  if (!a) throw new Error("The scene has no top level.");
  const c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, y, b, w, k) => {
    c.set(m, { key: m, owner: y, layout: b, x: w, y: k });
    for (const [v, x] of b.nodes) l.set(v, { x: x.x + w, y: x.y + k, width: x.width, height: x.height });
    for (const [v, x] of b.groupParts) {
      const $ = x.map((O) => ({ x: O.x + w, y: O.y + k, width: O.width, height: O.height }));
      d.set(v, $), l.set(v, an($));
    }
  };
  f(jt(null), null, a, 0, 0);
  const p = (m) => {
    const y = c.get(jt(m)), b = t.level(m);
    if (!(!y || !b))
      for (const w of b.nodes) {
        const k = i.get(jt(w)), v = y.layout.nodes.get(w), x = s.get(w);
        if (!k || !v || !x) continue;
        const $ = { x: v.x + y.x, y: v.y + y.y, width: v.width, height: v.height }, S = t.ancestors(w).map((ne) => t.get(ne)?.label ?? ne).join(ws), E = Math.max(1, ...Fa(t, w).map((ne) => Pt(ne, H.label, x.textWidth, e).length)), N = Te.title + (E - 1) * H.frameTitle.line, B = H.frameTitle.size / H.label.size, X = (S ? e.width(S + ws, H.frameTitle) : 0) + x.textWidth * B, W = Te.padX + Te.statusGap + Te.textGap + X + Te.markGap + Te.markRoom + Da(t, w, e) + Te.badgeInset + Te.endRoom, V = [];
        for (const ne of b.edges) {
          const fe = t.get(ne), M = y.layout.edges.get(ne);
          if (!fe?.ends || !M || fe.ends[0] !== w && fe.ends[1] !== w) continue;
          const U = fe.ends[1] === w, q = U ? fe.ends[0] : fe.ends[1], J = U ? M.end : M.start, g = y.layout.nodes.get(q), P = rg(J, v), j = P === "left" || P === "right" ? (g ? g.y + g.height / 2 : J.y) * 1e3 + J.y : (g ? g.x + g.width / 2 : J.x) * 1e3 + J.x;
          V.push({ edge: ne, other: q, side: P, incoming: U, order: j, label: r.get(ne), nameWidth: sg(t, q, e, Rn) });
        }
        const ce = /* @__PURE__ */ new Map();
        for (const ne of V) ce.set(ne.side, [...ce.get(ne.side) ?? [], ne]);
        for (const ne of ce.values()) ne.sort((fe, M) => fe.order - M.order || fe.edge.localeCompare(M.edge));
        const xe = (ne, fe) => fe === "left" || fe === "right" ? Math.max(ut.pitchSide, (ne.label?.height ?? 0) + St.labelGap + Rn.line + ut.pitchPad) : Math.max(ne.nameWidth, 2 * ((ne.label?.width ?? 0) + St.labelGap)) + ut.pitchEnd, le = (ne) => (ce.get(ne) ?? []).reduce((fe, M) => fe + xe(M, ne), 0) + 2 * ut.margin, ae = Math.max(k.width, W, Te.minWidth, le("top"), le("bottom")), ee = N + Math.max(k.height, le("left"), le("right")), ie = { x: $.x + $.width / 2 - ae / 2, y: $.y + $.height / 2 - ee / 2, width: ae, height: ee }, ke = ie.x + (ae - k.width) / 2, he = ie.y + N + (ee - N - k.height) / 2, at = [ie];
        for (const [ne, fe] of ce) {
          const M = ne === "left" || ne === "right", U = fe.reduce((J, g) => J + xe(g, ne), 0);
          let q = M ? ie.y + N + (ee - N) / 2 - U / 2 : ie.x + ae / 2 - U / 2;
          for (const J of fe) {
            const g = xe(J, ne), P = q + g / 2;
            q += g;
            const j = J.label?.width ?? 0, R = J.label?.height ?? 0, L = Math.max(ut.length, M ? j + ut.labelRoom : R + ut.labelRoom), C = ne === "right" || ne === "bottom" ? 1 : -1, Z = M ? { x: ne === "right" ? ie.x + ae : ie.x, y: P } : { x: P, y: ne === "bottom" ? ie.y + ee : ie.y }, Q = M ? { x: Z.x + C * L, y: P } : { x: P, y: Z.y + C * L }, te = J.incoming ? Q : Z, pe = J.incoming ? Z : Q, $e = { x: (te.x + pe.x) / 2, y: (te.y + pe.y) / 2 }, De = pe.x - te.x, ct = pe.y - te.y, Oe = Math.hypot(De, ct) || 1;
            let re = null, Ie = null;
            J.label && (M ? (re = { x: $e.x - j / 2, y: $e.y - St.labelGap - R, width: j, height: R }, Ie = { ...re, y: re.y - J.label.statusRoom }) : (re = { x: $e.x + St.labelGap, y: $e.y - R / 2, width: j, height: R }, Ie = { ...re, x: re.x + J.label.statusRoom }));
            const Ct = {
              segments: [[te, { x: te.x + De / 3, y: te.y + ct / 3 }, { x: te.x + 2 * De / 3, y: te.y + 2 * ct / 3 }, pe]],
              mid: $e,
              axis: M ? "horizontal" : "vertical",
              label: re,
              labelAside: Ie,
              start: te,
              end: pe,
              endDirection: { x: De / Oe, y: ct / Oe }
            }, xt = Rn.line;
            let lt, Ue;
            if (M) {
              const Xt = Q.x + C * ut.nameGap;
              lt = { x: Xt, y: P - xt / 2, anchor: ne === "right" ? "start" : "end" }, Ue = { x: ne === "right" ? Xt : Xt - J.nameWidth, y: P - xt / 2, width: J.nameWidth, height: xt };
            } else {
              const Xt = ne === "bottom" ? Q.y + ut.nameGap : Q.y - ut.nameGap - xt;
              lt = { x: P, y: Xt, anchor: "middle" }, Ue = { x: P - J.nameWidth / 2, y: Xt, width: J.nameWidth, height: xt };
            }
            const yn = an([
              { x: Math.min(te.x, pe.x), y: Math.min(te.y, pe.y), width: Math.abs(De), height: Math.abs(ct) },
              Ue,
              ...Ie ? [Ie] : [],
              ...re ? [re] : []
            ]);
            at.push(yn);
            const mc = { edge: J.edge, owner: w, other: J.other, side: ne, route: Ct, name: lt, nameRect: Ue, bounds: yn };
            let Dn = h.get(J.edge);
            Dn || (Dn = /* @__PURE__ */ new Map(), h.set(J.edge, Dn)), Dn.set(w, mc);
          }
        }
        u.set(w, { id: w, rect: ie, title: N, prefix: S, bounds: an(at) }), f(jt(w), w, k, ke, he), p(w);
      }
  };
  return p(null), { aspect: n, levels: c, nodes: s, edgeLabels: r, rects: l, frames: u, parts: d, stubs: h, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const tt = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Ua = 9, qo = 12, Ga = 9, Qo = { probe: 6 }, _t = { node: 6, label: 3, glyph: Ga }, ei = { node: 10, edge: 6 };
function ig(t, e, n) {
  const s = { x: 0, y: 0, width: e, height: n };
  switch (t.shape) {
    case "cylinder": {
      const r = de.capRy;
      return {
        body: `M0 ${_(r)}A${_(e / 2)} ${_(r)} 0 0 1 ${_(e)} ${_(r)}V${_(n - r)}A${_(e / 2)} ${_(r)} 0 0 1 0 ${_(n - r)}Z`,
        detail: `M0 ${_(r)}A${_(e / 2)} ${_(r)} 0 0 0 ${_(e)} ${_(r)}`,
        status: { x: 2, y: r + 1 },
        mark: { x: 2, y: n - r - 1 },
        badge: { x: e, y: r },
        badgeAlign: "end",
        open: { x: e - 2, y: n - r - 1 },
        ring: s
      };
    }
    case "pipe": {
      const r = de.pipeRx;
      return {
        body: `M${_(r)} 0H${_(e - r)}A${_(r)} ${_(n / 2)} 0 0 1 ${_(e - r)} ${_(n)}H${_(r)}A${_(r)} ${_(n / 2)} 0 0 1 ${_(r)} 0Z`,
        detail: `M${_(e - r)} 0A${_(r)} ${_(n / 2)} 0 0 0 ${_(e - r)} ${_(n)}`,
        status: { x: r * 0.7, y: 3 },
        mark: { x: r * 0.7, y: n - 3 },
        badge: { x: e - r * 0.4, y: 2 },
        badgeAlign: "end",
        open: { x: e - r * 0.4, y: n - 3 },
        ring: s
      };
    }
    case "person": {
      const r = Re, o = e / 2, i = `M${_(o + r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${_(o - r.headR)} ${r.headCy}A${r.headR} ${r.headR} 0 1 1 ${_(o + r.headR)} ${r.headCy}Z`, a = _(o - r.shoulderHalf), c = _(o + r.shoulderHalf), l = `M${a} ${r.shoulderBottom}V${r.curveY}C${a} ${r.curveCtrlY} ${_(o - r.curveCtrlX)} ${r.shoulderTop} ${_(o)} ${r.shoulderTop}C${_(o + r.curveCtrlX)} ${r.shoulderTop} ${c} ${r.curveCtrlY} ${c} ${r.curveY}V${r.shoulderBottom}Z`;
      return {
        body: `${i}${l}`,
        detail: null,
        status: { x: o + r.statusDx, y: r.statusY },
        mark: { x: o + r.statusDx, y: r.markY },
        badge: { x: o + r.badgeDx, y: r.statusY },
        badgeAlign: "start",
        open: { x: o + r.openDx, y: r.markY },
        ring: { x: o - r.shoulderHalf, y: r.figureTop, width: 2 * r.shoulderHalf, height: r.shoulderBottom - r.figureTop }
      };
    }
    case "cloud": {
      const r = Ze, o = (n - r.base) * r.lobe, i = e - 2 * r.side, a = Math.max(2, Math.round(i / r.bumpWidth)), c = i / a;
      let l = `M${_(r.side)} ${_(n)}H${_(e - r.side)}A${_(o)} ${_(o)} 0 0 0 ${_(e - r.side)} ${_(r.base)}`;
      for (let u = 0; u < a; u++) {
        const h = e - r.side - (u + 1) * c;
        l += `A${_(c * r.bumpRadius)} ${_(c * r.bumpRadius)} 0 0 0 ${_(h)} ${_(r.base)}`;
      }
      return l += `A${_(o)} ${_(o)} 0 0 0 ${_(r.side)} ${_(n)}Z`, {
        body: l,
        detail: null,
        status: { x: r.side + 8, y: r.base - 3 },
        mark: { x: r.side + 8, y: n },
        badge: { x: e - r.side + 4, y: r.base - 2 },
        badgeAlign: "end",
        open: { x: e - r.side + 2, y: n },
        ring: s
      };
    }
    case "page": {
      const r = de.fold;
      return {
        body: `M0 4A4 4 0 0 1 4 0H${_(e - r)}L${_(e)} ${_(r)}V${_(n - 4)}A4 4 0 0 1 ${_(e - 4)} ${_(n)}H4A4 4 0 0 1 0 ${_(n - 4)}Z`,
        detail: `M${_(e - r)} 0V${_(r)}H${_(e)}`,
        status: { x: 0, y: 0 },
        mark: { x: 0, y: n },
        badge: { x: e - r, y: 0 },
        badgeAlign: "end",
        open: { x: e, y: n },
        ring: s
      };
    }
    default:
      return { body: Qe(0, 0, e, n, Ua), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: e, y: 0 }, badgeAlign: "end", open: { x: e, y: n }, ring: s };
  }
}
function ag(t, e) {
  const n = t.ring, s = n.x + n.width / 2, r = n.y + n.height / 2, o = (n.width + 2 * e) / Math.max(1, n.width), i = (n.height + 2 * e) / Math.max(1, n.height);
  return { d: t.body, transform: `translate(${_(s)} ${_(r)}) scale(${_(o)} ${_(i)}) translate(${_(-s)} ${_(-r)})` };
}
class cg {
  constructor(e, n, s, r, o, i, a, c) {
    this.id = s, this.rect = r, this.box = o, this.env = i, this.frame = a, this.paths = ig(o, r.width, r.height), this.dx = (r.width - o.width) / 2, this.dy = o.shape === "person" ? 0 : (r.height - o.height) / 2, this.local = a ? { x: a.rect.x - r.x, y: a.rect.y - r.y, width: a.rect.width, height: a.rect.height } : null, this.root = T(e, "g", { class: `rv-node rv-kind-${o.kind}`, "data-id": s, transform: ft(r.x, r.y) }, n);
    const l = T(e, "g", {}, this.root);
    this.rings = new vn(e, l), this.fill = T(e, "path", { class: "rv-body", d: this.paths.body }, this.root), a && (this.openFill = T(e, "path", { class: "rv-open-body" }, this.root)), this.hatch = T(e, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: c }, this.root), this.paths.detail && (this.detail = T(e, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let h = 0; h < 2; h++)
      this.outlines.push({
        closed: T(e, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? T(e, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = T(e, "line", { class: "rv-frame-rule" }, this.root)), o.glyph && (this.kind = mm(e, o.kind), this.root.appendChild(this.kind)), this.labelGroup = T(e, "g", {}, this.root), this.labels = [0, 1].map(() => new rt(e, this.labelGroup, "rv-label", H.label, i.measure)), a && (this.prefix = new rt(e, this.root, "rv-frame-prefix", H.frameTitle, i.measure)), this.subGroup = T(e, "g", {}, this.root);
    const u = o.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new rt(e, this.subGroup, u, o.subStyle, i.measure)), a && (this.open = gm(e), this.root.appendChild(this.open), D(this.open, "transform", ft(this.paths.open.x, this.paths.open.y))), this.mark = new Dt(e, this.root, pn, (h, d) => ({ element: Nn(h, d), dots: [] })), a && (this.openMark = new Dt(e, this.root, pn, (h, d) => ({ element: Nn(h, d), dots: [] }))), this.status = new Dt(e, this.root, Es, (h, d) => d === "idle" ? null : Ia(h, d)), this.badge = new Cr(e, this.root, i);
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
    let r = this.lineCache.get(s);
    return r === void 0 && (r = Pt(e, n ? this.box.subStyle : H.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, r)), r;
  }
  textTop(e, n) {
    const s = Za(this.lines(e, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(e) {
    const n = this.local;
    return !n || e <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Pe(0, n.x, e), y: Pe(0, n.y, e), width: Pe(this.rect.width, n.width, e), height: Pe(this.rect.height, n.height, e) };
  }
  draw(e, n, s, r) {
    const o = e.visible * Jt(e);
    if (K(this.root, o), o <= 0) return;
    const i = this.local ? Ce(n) : 0, a = this.box, c = yt(e.status, "off"), l = yt(e.status, "error"), u = yt(e.mark, "removed"), h = this.morphRect(i), d = Qe(h.x, h.y, h.width, h.height, Pe(Ua, Te.radius, i));
    if (this.openFill) {
      D(this.openFill, "d", d);
      for (const ee of this.outlines) ee.open && D(ee.open, "d", d);
    }
    const f = i > 0 ? 1 : 0;
    K(this.fill, (1 - c) * (1 - f)), this.openFill && K(this.openFill, f), D(this.hatch, "d", i > 0.5 ? d : this.paths.body), K(this.hatch, l), this.detail && K(this.detail, 1 - i), Ge(e.mark).forEach(([ee, ie], ke) => {
      const he = this.outlines[ke];
      if (he) {
        if (he.mark !== ee) {
          he.mark = ee;
          const at = `rv-outline${ee ? ` rv-m-${ee}` : ""}`;
          D(he.closed, "class", at), he.open && D(he.open, "class", at);
        }
        K(he.closed, ie * (he.open ? 1 - f : 1)), he.open && K(he.open, ie * f);
      }
    });
    const p = a.centred ? "middle" : "start";
    Ge(e.label).forEach(([ee, ie], ke) => {
      const he = this.labels[ke];
      he && (he.set(ee, { x: 0, y: 0, anchor: p, width: a.textWidth, line: H.label.line }), he.opacity(ie), he.strike(u), he.fill(c > 0 ? `color-mix(in srgb, var(--rv-text-3) ${_(c * 100)}%, var(--rv-text))` : null));
    });
    const m = this.textTop(e.label.to, e.sublabel.to), y = a.textX + this.dx;
    let b = y, w = m, k = 1;
    const v = H.frameTitle.size / H.label.size, x = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * v, $ = this.local, O = $ ? $.y + Te.title / 2 : 0, S = $ ? $.x + Te.padX + Te.statusGap + Te.textGap : 0, E = r ? `${r}${ws}` : "", N = E ? this.env.measure.width(E, H.frameTitle) : 0;
    if ($ && this.frame) {
      const ee = Math.max(1, this.lines(e.label.to, !1)), ie = S + N + (a.centred ? x / 2 : 0), ke = $.y + (this.frame.title - ee * H.label.line * v) / 2;
      b = Pe(y, ie, i), w = Pe(m, ke, i), k = Pe(1, v, i);
    }
    D(this.labelGroup, "transform", ft(b, w, k)), this.kind && (D(this.kind, "transform", ft(y - de.glyph - de.glyphGap, m + H.label.line / 2 - de.glyph / 2)), K(this.kind, 1 - i));
    const B = m + (e.label.to === null ? 0 : this.lines(e.label.to, !1) * H.label.line + de.subGap);
    Ge(e.sublabel).forEach(([ee, ie], ke) => {
      const he = this.subs[ke];
      he && (he.set(ee, { x: y, y: B, anchor: p, width: a.textWidth, line: a.subStyle.line }), he.opacity(ie * (1 - i)));
    });
    const X = Ce(2 * i - 1);
    if (this.prefix && $ && (this.prefix.set(E || null, { x: h.x + (S - $.x), y: h.y + (Te.title - H.frameTitle.line) / 2, anchor: "start", width: 1e5, line: H.frameTitle.line }), this.prefix.opacity(X)), this.rule && this.frame) {
      const ee = h.y + this.frame.title;
      D(this.rule, "x1", h.x), D(this.rule, "x2", h.x + h.width), D(this.rule, "y1", ee), D(this.rule, "y2", ee), K(this.rule, X);
    }
    const W = this.paths;
    this.open && K(this.open, 1 - i);
    const V = $ ? { x: $.x + Te.padX + Ga - 1, y: O } : W.status;
    this.status.draw(e.status, { x: Pe(W.status.x, V.x, i), y: Pe(W.status.y, V.y, i), scale: 1 }, s);
    const ce = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * k, xe = a.centred ? b + ce / 2 : b + ce, le = Ce(2 * i - 1);
    i > 0 && this.openMark ? (this.mark.draw(e.mark, { x: W.mark.x, y: W.mark.y, scale: 1 }, 0), K(this.mark.group, Ce(1 - 2 * i)), this.openMark.draw(e.mark, { x: xe + Te.markGap, y: w + H.label.line * k / 2, scale: 1 }, 0), K(this.openMark.group, le)) : (this.mark.draw(e.mark, { x: W.mark.x, y: W.mark.y, scale: 1 }, 0), K(this.mark.group, 1), this.openMark && K(this.openMark.group, 0));
    const ae = $ ? { x: $.x + $.width - Te.badgeInset, y: O } : W.badge;
    this.badge.draw(e.badge, { x: Pe(W.badge.x, ae.x, i), y: Pe(W.badge.y, ae.y, i), scale: 1, align: i > 0.5 ? "end" : W.badgeAlign }), this.rings.draw(e.pulses, (ee) => i > 0 ? { d: Qe(h.x - ee, h.y - ee, h.width + 2 * ee, h.height + 2 * ee, Te.radius + ee) } : ag(W, ee));
  }
  badgeRect(e) {
    if (e === null) return null;
    const n = bn(e, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const e = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) e.push({ x: this.rect.x + n.x - _t.glyph, y: this.rect.y + n.y - _t.glyph, width: 2 * _t.glyph, height: 2 * _t.glyph });
    return e;
  }
}
class lg {
  constructor(e, n, s, r, o) {
    this.id = s, this.rects = r, this.root = T(e, "g", { class: "rv-group", "data-id": s }, n), this.parts = r.map((i) => {
      const a = new vn(e, T(e, "g", {}, this.root)), c = { x: i.x, y: i.y, width: i.width, height: i.height, rx: qo };
      T(e, "rect", { ...c, class: "rv-group-frame rv-group-fill" }, this.root);
      const l = [0, 1].map(() => ({ el: T(e, "rect", { ...c, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new rt(e, this.root, "rv-group-label", H.groupLabel, o.measure));
      return { rect: i, outlines: l, labels: u, rings: a };
    }), this.mark = new Dt(e, this.root, pn, (i, a) => ({ element: Nn(i, a), dots: [] })), this.badge = new Cr(e, this.root, o);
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
    return this.rects.map((e) => ({ x: e.x, y: e.y, width: Math.min(e.width, tt.padX * 2 + this.titleWidth + 2 * tt.markGap), height: tt.height }));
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
    const n = e.visible * Jt(e);
    if (K(this.root, n), n <= 0) return;
    const s = yt(e.mark, "removed");
    for (const i of this.parts) {
      Ge(e.mark).forEach(([c, l], u) => {
        const h = i.outlines[u];
        h && (h.mark !== c && (h.mark = c, D(h.el, "class", `rv-group-frame rv-group-outline${c ? ` rv-m-${c}` : ""}`)), K(h.el, l));
      }), Ge(e.label).forEach(([c, l], u) => {
        const h = i.labels[u];
        h && (h.set(c, { x: i.rect.x + tt.padX, y: i.rect.y + tt.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * tt.padX), line: H.groupLabel.line }), h.opacity(l), h.strike(s), u === 1 && (this.titleWidth = Math.max(0, ...h.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(e.pulses, (c) => ({ d: Qe(a.x - c, a.y - c, a.width + 2 * c, a.height + 2 * c, qo + c) }));
    }
    const r = this.rect, o = r.y + tt.top + H.groupLabel.line / 2;
    this.mark.draw(e.mark, { x: r.x + tt.padX + this.titleWidth + tt.markGap, y: o, scale: tt.markScale }, 0), this.badge.draw(e.badge, { x: r.x + r.width - tt.badgeInset, y: o, scale: 1, align: "end" });
  }
}
class ug {
  constructor(e, n, s, r, o, i) {
    this.stub = s, this.line = new Ra(e, n, s.edge, s.route, r, o, i, "rv-edge rv-stub"), this.name = new rt(e, this.line.extra, "rv-stub-name", Rn, i.measure);
  }
  stub;
  line;
  name;
  draw(e, n, s) {
    this.line.draw(e, 0, n), !(n * e.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: Rn.line });
  }
}
class hg {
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
    this.tone = e, this.label = n, D(this.root, "class", `rv-packet rv-packet-${e}`);
    const s = e === "error" ? je.errorRoom : 0, r = je.height, o = jr(n, e, this.env.measure);
    this.width = o;
    const i = o / 2, a = je.dotWidth / 2;
    let c;
    if (e === "event") {
      const l = n === null ? i : 7;
      c = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + l} ${-r / 2}H${i - l}L${i} 0L${i - l} ${r / 2}H${-i + l}Z`;
    } else {
      const l = n === null ? Math.min(i, a) : r / 2;
      c = Qe(-i, -(n === null ? a : r / 2), o, n === null ? 2 * a : r, l);
    }
    if (D(this.shape, "d", c), D(this.halo, "d", c), D(this.text, "x", s / 2), this.text.textContent = n ?? "", e === "error") {
      const l = -i + 9;
      D(this.cross, "d", `M${_(l - 2.6)} -2.6L${_(l + 2.6)} 2.6M${_(l + 2.6)} -2.6L${_(l - 2.6)} 2.6`), K(this.cross, 1);
    } else K(this.cross, 0);
  }
}
class dg {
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
class fg {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.aspect = Ko(n.aspect), this.layout = Wa(e.model, n.measure, this.aspect), this.element = T(s, "g", { class: "rv-scene rv-flow" });
    const r = T(s, "defs", {}, this.element), o = `${n.idPrefix}-hatch`;
    this.pattern = T(s, "pattern", { id: o, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, r), T(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${o})`);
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
    const r = this.env.document, o = new dg(r, this.content, e);
    this.levels.set(e, o);
    const i = this.layout.levels.get(e === null ? "" : e);
    for (const c of s.groups) {
      const l = this.layout.rects.get(c), u = this.layout.parts.get(c) ?? (l ? [l] : []);
      u.length > 0 && this.groups.set(c, new lg(r, o.groups, c, u, this.env));
    }
    for (const c of s.edges) {
      const l = i?.layout.edges.get(c), u = this.model.get(c);
      if (!l || !u || !i) continue;
      const h = u.style ?? "sync", d = this.layout.edgeLabels.get(c);
      this.edges.set(c, new Ra(r, o.edges, c, km(l, i.x, i.y), h, d, this.env));
      const f = this.layout.stubs.get(c);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, y] of f) p.set(m, new ug(r, o.stubs, y, h, d, this.env));
        this.stubs.set(c, p);
      }
    }
    const a = [];
    for (const c of s.nodes) {
      const l = this.layout.rects.get(c), u = this.layout.nodes.get(c);
      if (!l || !u) continue;
      const h = this.layout.frames.get(c) ?? null;
      this.nodes.set(c, new cg(r, h ? o.frames : o.nodes, c, l, u, this.env, h, n)), h && a.push(c);
    }
    for (const c of a) this.buildLevel(c, n);
  }
  fits(e) {
    return Ko(e) === this.aspect;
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
    const r = vt(n.lasting);
    if (s.type === "node") {
      if (e === r) return this.frameBounds(e);
      const a = this.layout.rects.get(e);
      return a ? Ye(a, ei.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(e);
    if (r !== null && Pn(this.model, e, n.lasting)) return this.stubs.get(e)?.get(r)?.stub.bounds;
    const o = this.edges.get(e);
    if (!o) return;
    const i = o.labelRect(n.objects.get(e)?.status);
    return Ye(an([...o.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), ei.edge);
  }
  bounds(e, n) {
    const s = this.state(n.step);
    if (e.kind === "all") {
      const i = vt(s.lasting);
      return { rect: i !== null ? this.frameBounds(i) : this.layout.top, scale: 1 };
    }
    if (e.kind === "open") return { rect: this.frameBounds(e.id), scale: 1 };
    const r = [], o = new Set(e.ids);
    for (const i of e.ids) {
      const a = this.rectOf(i, s);
      a && r.push(a);
    }
    for (const i of this.edges.keys()) {
      const a = this.model.get(i)?.ends;
      if (o.has(i) || !a || !o.has(a[0]) || !o.has(a[1]) || !s.drawn.has(i)) continue;
      const c = this.rectOf(i, s);
      c && r.push(c);
    }
    return r.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: an(r), scale: 1 };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const r = this.state(n.step), o = vt(r.lasting);
    if (s.type === "edge") {
      if (o !== null && Pn(this.model, e, r.lasting)) {
        const u = this.stubs.get(e)?.get(o);
        if (!u) return;
        const h = u.line.labelRect(r.objects.get(e)?.status), d = u.stub.route.mid;
        return h ?? { x: d.x - 5, y: d.y - 5, width: 10, height: 10 };
      }
      const i = this.edges.get(e);
      if (!i) return;
      const a = i.geometry.mid, c = i.labelRect(r.objects.get(e)?.status), l = this.layout.edgeLabels.get(e)?.markRoom ?? 0;
      return c ? { ...c, x: c.x + l, width: Math.max(1, c.width - l) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(e)?.titleRect() ?? this.layout.rects.get(e);
    if (e === o) {
      const i = this.layout.frames.get(e);
      if (i) return { x: i.rect.x, y: i.rect.y, width: i.rect.width, height: i.title };
    }
    return this.layout.rects.get(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), r = vt(s.lasting), o = [], i = [];
    for (const [c, l] of this.nodes) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c);
      if (c === r && l.frame) {
        o.push({ x: l.frame.rect.x, y: l.frame.rect.y, width: l.frame.rect.width, height: l.frame.title });
        continue;
      }
      o.push(Ye(l.rect, _t.node));
      const h = l.badgeRect(u?.badge ?? null);
      h && o.push(Ye(h, 2)), o.push(...l.cornerRects());
    }
    for (const [c, l] of this.groups)
      s.drawn.has(c) && o.push(...l.titleRects());
    for (const [c, l] of this.edges) {
      if (!s.drawn.has(c)) continue;
      const u = s.objects.get(c)?.status;
      if (r !== null && Pn(this.model, c, s.lasting)) {
        const d = this.stubs.get(c)?.get(r);
        if (!d) continue;
        const f = d.line.labelRect(u);
        f && o.push(Ye(f, _t.label)), o.push(Ye(d.stub.nameRect, _t.label)), i.push(d.line.geometry.samples);
        continue;
      }
      const h = l.labelRect(u);
      h && o.push(Ye(h, _t.label)), i.push(l.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const c of s.moment.packets) {
      const l = jr(c.label, c.tone, this.env.measure), u = this.trackFor(e, `packet:${String(c.index)}`, c.hops, l);
      if (u)
        for (const h of u.hops) {
          const d = Math.max(8, l / 2);
          for (let f = h.lo; f <= h.hi + 0.01; f += d) {
            const p = h.line.at(h.line.length > 0 ? f / h.line.length : 0).point;
            o.push({ x: p.x - l / 2, y: p.y - je.height / 2, width: l, height: je.height });
          }
        }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(e, a), a;
  }
  trackFor(e, n, s, r) {
    const o = `${String(e)}|${n}|${String(r)}`;
    if (this.tracks.has(o)) return this.tracks.get(o) ?? null;
    const i = [];
    let a = 0;
    const c = je.height;
    for (const u of s) {
      const h = u.edge === null ? void 0 : this.edges.get(u.edge);
      if (!h)
        return this.tracks.set(o, null), null;
      const d = u.forward ? h.geometry.samples : [...h.geometry.samples].reverse(), f = new Ta(d), p = f.length, m = (k, v) => {
        const x = f.at(k / Math.max(1, p)).point, $ = f.at(v / Math.max(1, p)).point, O = Math.hypot($.x - x.x, $.y - x.y) || 1;
        return { x: ($.x - x.x) / O, y: ($.y - x.y) / O };
      }, y = (k) => Math.abs(k.x) * (r / 2) + Math.abs(k.y) * (c / 2) + je.clear;
      let b = y(m(0, Math.min(p, Qo.probe))), w = p - y(m(p, Math.max(0, p - Qo.probe)));
      w < b && (b = p / 2, w = p / 2), i.push({ line: f, lo: b, hi: w, start: a }), a += w - b;
    }
    const l = { hops: i, total: a, width: r };
    return this.tracks.set(o, l), l;
  }
  placePacket(e, n) {
    const s = e.hops[e.hops.length - 1];
    if (!s) return null;
    const r = (c, l) => c.line.at(c.line.length > 0 ? l / c.line.length : 0).point;
    if (n.still) return { point: r(s, s.hi), opacity: n.opacity };
    const o = n.fraction * e.total;
    let i = e.hops[0];
    for (const c of e.hops) o >= c.start - 1e-3 && (i = c);
    const a = Math.min(i.hi, i.lo + Math.max(0, o - i.start));
    return { point: r(i, a), opacity: n.opacity };
  }
  prefixOf(e, n) {
    return this.model.ancestors(e).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(ws);
  }
  draw(e, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, D(this.pattern, "patternTransform", `scale(${_(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [r, o] of this.groups) {
      const i = e.objects.get(r);
      i && o.draw(i);
    }
    for (const [r, o] of this.edges) {
      const i = e.objects.get(r);
      if (!i) continue;
      const a = e.forms.get(r);
      o.draw(i, e.highlight.get(r) ?? 0, a ? a.line : 1);
      const c = this.stubs.get(r);
      if (c)
        for (const [l, u] of c) {
          const h = u.stub.other;
          u.draw(i, a?.stubs.get(l) ?? 0, e.objects.get(h)?.label.to ?? this.model.get(h)?.label ?? h);
        }
    }
    for (const [r, o] of this.nodes) {
      const i = e.objects.get(r);
      i && o.draw(i, e.open.get(r) ?? 0, e.busyPhase, o.frame ? this.prefixOf(r, e) : "");
    }
    for (const [r, o] of this.levels)
      r !== null && D(o.root, "visibility", (e.open.get(r) ?? 0) > 0 ? null : "hidden");
    const s = /* @__PURE__ */ new Set();
    for (const r of e.packets) {
      const o = this.levels.get(r.level);
      if (!o) continue;
      let i = o.packetViews.get(r.key);
      i || (i = new hg(this.env.document, o.packets, this.env), o.packetViews.set(r.key, i)), i.setup(r.tone, r.label);
      const a = this.trackFor(e.step, r.key, r.hops, i.width), c = a ? this.placePacket(a, r) : null;
      c && (D(i.root, "transform", ft(c.point.x, c.point.y)), K(i.root, c.opacity), s.add(i));
    }
    for (const r of this.levels.values()) for (const o of r.packetViews.values()) s.has(o) || K(o.root, 0);
  }
  destroy() {
    this.element.remove();
  }
}
class pg {
  constructor(e) {
    this.scene = e, this.model = new Rr(e), this.machine = new Ts(this.model.index, e.steps, za(this.model));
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
  frame(e, n, s, r) {
    return e < 0 ? Zo(this.model, this.machine, -1, 0, r, !1) : cm(this.model, this.machine, e, n, s, r);
  }
  leaving(e, n, s) {
    return Zo(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new fg(this, e);
  }
}
const _e = {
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
function Ba(t) {
  return Math.max(_e.titleMin, Math.min(_e.titleMax, t * _e.titleShare - _e.titleX));
}
function mg(t, e, n) {
  return Pt(t, H.title, Ba(e), n).length * H.title.line;
}
function Nr(t, e, n) {
  let s = 0;
  for (const r of t) s = Math.max(s, mg(r, e, n));
  return s > 0 ? Math.max(0, _e.titleY + s + _e.titleGap - Me.pad / 2) : 0;
}
const $n = /* @__PURE__ */ new Map(), gg = 64;
function bg(t) {
  const e = JSON.stringify(t), n = $n.get(e);
  if (n) return n;
  const s = vg(t);
  if ($n.size >= gg) {
    const r = $n.keys().next().value;
    r !== void 0 && $n.delete(r);
  }
  return $n.set(e, s), s;
}
function ti(t, e, n) {
  const s = Me.minText / La;
  return {
    width: (t * s + 2 * Me.pad) / Me.width * dt.width,
    height: (e * s + 2 * Me.pad + n) / Me.height * dt.height
  };
}
function vg(t) {
  const e = new Rr(t), n = Wa(e, ar, dr), s = Nr(t.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), Me.width, ar), r = (d) => Math.max(d.width / dt.width, d.height / dt.height);
  let o = ti(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of t.steps) if (typeof d.open == "string") for (const f of [...e.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = ti(f.bounds.width, f.bounds.height, s);
    r(p) > r(o) && (o = p, i = `the inside of "${d}"`);
  }
  const c = [...e.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), l = c.length > 0 ? ` (the longest: ${Ae(c)})` : "", h = [...e.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: o.width,
    height: o.height,
    narrower: `Make ${i} narrower: shorten the longest labels${l}, leave out nodes and edges the story does not need${h}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function Zn(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function yg(t) {
  return Zn({ ...t, id: t.id ?? _p(t.from, t.to), style: t.style ?? "sync" });
}
function wg(t) {
  return Zn({ ...t });
}
function xg(t) {
  const { inside: e, ...n } = t, s = Zn({ ...n });
  return e && (s.inside = Ha(e)), s;
}
function Ha(t) {
  return {
    direction: t.direction ?? "right",
    nodes: t.nodes.map(xg),
    edges: (t.edges ?? []).map(yg),
    groups: (t.groups ?? []).map(wg)
  };
}
function kg(t) {
  const { send: e, ...n } = t, s = Zn({ ...n });
  return e && (s.send = e.map((r) => Zn({ ...r, tone: r.tone ?? "request" }))), s;
}
function $g(t) {
  const e = Ha(t), n = {
    version: 1,
    template: "flow",
    title: t.title,
    direction: e.direction,
    nodes: e.nodes,
    edges: e.edges,
    groups: e.groups,
    steps: t.steps.map(kg)
  };
  return t.id !== void 0 && (n.id = t.id), t.summary !== void 0 && (n.summary = t.summary), n;
}
const Mg = [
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
], Sg = ["sync", "async", "data"], Va = ["right", "down"], _g = ["request", "response", "event", "data", "error"], Ja = Ne({
  id: it.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: Ke,
  to: Ke,
  label: Vt.optional(),
  style: mt(Sg).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: gn().optional(),
  ...Ht
}), Xa = Ne({
  id: it,
  label: Vt,
  hidden: gn().optional(),
  ...Ht
}), Ka = Ne({
  id: it,
  kind: mt(Mg),
  label: Vt,
  sublabel: Ar.optional(),
  group: it.optional().describe("Id of a group on the same level"),
  hidden: gn().optional(),
  get inside() {
    return zg.optional();
  },
  ...Ht
}), zg = Ne({
  direction: mt(Va).optional(),
  get nodes() {
    return me(Ka).min(1).max(G.nodesPerLevel.hard);
  },
  edges: me(Ja).max(G.edgesPerLevel.hard).optional(),
  groups: me(Xa).max(G.groupsPerLevel.hard).optional()
}), Eg = Ne({
  path: me(Ke).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Le().min(1).max(G.packetLabel.hard).optional(),
  tone: mt(_g).optional(),
  with: fn("previous").optional().describe("Start together with the packet before it")
}), Og = {
  direction: mt(Va).optional(),
  nodes: me(Ka).min(1).max(G.nodesPerLevel.hard),
  edges: me(Ja).max(G.edgesPerLevel.hard).optional(),
  groups: me(Xa).max(G.groupsPerLevel.hard).optional()
}, Tg = {
  send: me(Eg).max(G.packetsPerStep.hard).optional(),
  open: Le().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Ag = wa("flow", Og, Tg), Pg = 3, Ig = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Pg * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${H.packet.size}px; font-weight: ${H.packet.weight}; }
`, Rg = $a({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Ag,
  css: Ig,
  normalise: $g,
  check: (t, e, n) => {
    am(t, e, n);
  },
  size: (t) => bg(t),
  engine: (t) => new pg(t)
}), se = {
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
}, en = 13;
function Ft(t) {
  return t === null ? "null" : typeof t == "number" ? hp(t) : typeof t == "boolean" ? t ? "true" : "false" : t;
}
function os(t) {
  return [...t].length;
}
function zt(t, e, n) {
  const s = [];
  for (const r of t.scene.steps) {
    const o = r.set?.[e]?.[n];
    typeof o == "string" && s.push(o);
  }
  return s;
}
function Mn(t) {
  return Math.max(0, ...t.map(os));
}
function Ya(t, e) {
  const n = /* @__PURE__ */ new Map();
  for (const c of t.tables.values()) {
    const l = /* @__PURE__ */ new Map(), u = (y, b) => l.set(y, Math.max(l.get(y) ?? 0, b));
    for (const y of e) {
      for (const [b, w] of y.tables.get(c.id)?.values ?? []) {
        const k = t.get(b)?.column;
        k != null && u(k, se.mono * os(Ft(w)));
      }
      for (const b of y.changes) {
        if (b.kind !== "update" || b.table !== c.id || !b.previous) continue;
        const w = t.get(b.target)?.column;
        w != null && u(w, se.mono * (os(Ft(b.previous.value)) + os(Ft(b.value))) + se.pad);
      }
    }
    let h = !1;
    const d = /* @__PURE__ */ new Map();
    for (const y of c.columns) {
      const b = Mn([y.label, ...zt(t, y.global, "label")]), w = [...y.sublabel !== null ? [y.sublabel] : [], ...zt(t, y.global, "sublabel")];
      w.length > 0 && (h = !0);
      const k = Math.max(se.ui * b + se.glyph, se.mono * Mn(w), l.get(y.id) ?? 0);
      d.set(y.id, se.pad + k);
    }
    const f = zt(t, c.id, "badge"), p = se.ui * Mn([c.def.label, ...zt(t, c.id, "label")]) + se.glyph + (f.length > 0 ? se.ui * Mn(f) + se.pad : 0), m = se.bar + [...d.values()].reduce((y, b) => y + b, 0);
    n.set(c.id, {
      id: c.id,
      width: se.tablePad + Math.max(p, m),
      height: se.title + se.header + (h ? se.sub : 0) + se.row * c.rows.length + se.bottom,
      title: p,
      sub: h,
      columns: d
    });
  }
  const s = [...n.values()], r = s.reduce((c, l) => c + l.width, 0) + se.gap * Math.max(0, s.length - 1), o = Math.max(0, ...s.map((c) => c.height)), i = t.scene.steps.flatMap((c) => c.title !== void 0 ? [c.title] : []), a = i.length === 0 ? 0 : Mn(i) <= se.titleChars ? se.titleShort : se.titleLong;
  return { tables: n, width: r, height: o, pictureWidth: r + se.pictureX, pictureHeight: o + se.pictureY + a };
}
const Cg = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function fr(t, e) {
  return `${t}.${e}`;
}
function is(t, e) {
  return `${t}#${e}`;
}
function sn(t, e, n) {
  return `${t}#${e}.${n}`;
}
class Zr {
  constructor(e) {
    this.scene = e, e.tables.forEach((n, s) => {
      if (this.tables.has(n.id)) return;
      const r = { id: n.id, index: s, def: n, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(n.id, r);
      const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
      n.columns.forEach((a, c) => {
        const l = ["tables", s, "columns", c], u = o.get(a.id);
        if (u) {
          this.columnDuplicates.push({ table: n.id, id: a.id, path: l, first: u });
          return;
        }
        o.set(a.id, l), this.addColumn(r, a, -1);
      }), n.rows.forEach((a, c) => {
        const l = ["tables", s, "rows", c], u = i.get(a.id);
        if (u) {
          this.rowDuplicates.push({ table: n.id, id: a.id, path: l, first: u });
          return;
        }
        i.set(a.id, l), this.addRow(r, a, -1);
      });
    }), e.steps.forEach((n, s) => {
      for (const r of n.apply ?? []) {
        const o = this.tables.get(r.table);
        o && (r.addColumn && !o.columnById.has(r.addColumn.id) && this.addColumn(o, r.addColumn, s), r.insert && !o.rowById.has(r.insert.id) && this.addRow(o, r.insert, s));
      }
    }), e.tables.forEach((n, s) => {
      const r = this.tables.get(n.id);
      if (this.index.add(this.object(n.id, "table", ["tables", s], { table: n.id, label: n.label, hidden: n.hidden ?? !1, change: n.change ?? null })), !(!r || r.index !== s)) {
        for (const o of r.columns)
          this.index.add(this.object(o.global, "column", ["tables", s, "columns"], { table: n.id, column: o.id, containers: [n.id], label: o.label, sublabel: o.sublabel, change: "change" in o.def ? o.def.change ?? null : null }));
        for (const o of r.rows)
          this.index.add(this.object(o.global, "row", ["tables", s, "rows"], { table: n.id, row: o.id, containers: [n.id], change: "change" in o.def ? o.def.change ?? null : null }));
        for (const o of r.rows)
          for (const i of r.columns)
            this.index.add(this.object(sn(n.id, o.id, i.id), "cell", ["tables", s, "rows"], { table: n.id, row: o.id, column: i.id, containers: [o.global, i.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new _a(Cg);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(e, n, s) {
    const r = { id: n.id, global: fr(e.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    e.columns.push(r), e.columnById.set(n.id, r);
  }
  addRow(e, n, s) {
    const r = { id: n.id, global: is(e.id, n.id), insertedAt: s, cells: n.cells, def: n };
    e.rows.push(r), e.rowById.set(n.id, r);
  }
  object(e, n, s, r) {
    return { id: e, type: n, order: this.order++, path: s, containers: [], ends: null, label: null, sublabel: null, hidden: !1, change: null, row: null, column: null, ...r };
  }
  get(e) {
    return this.index.get(e);
  }
  createdAt(e) {
    const n = this.index.get(e);
    if (!n) return 1 / 0;
    const s = this.tables.get(n.table);
    if (!s) return 1 / 0;
    const r = n.column === null ? -1 : s.columnById.get(n.column)?.addedAt ?? 1 / 0, o = n.row === null ? -1 : s.rowById.get(n.row)?.insertedAt ?? 1 / 0;
    return Math.max(r, o);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const jg = ["insert", "update", "delete", "addColumn", "removeColumn"];
function Ng(t, e) {
  return t === e || typeof t == "number" && typeof e == "number" && Number.isNaN(t) && Number.isNaN(e);
}
function qa(t) {
  const e = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of t.tables.values()) {
    const r = s.rows.filter((a) => a.insertedAt < 0), o = s.columns.filter((a) => a.addedAt < 0), i = /* @__PURE__ */ new Map();
    for (const a of o) n.add(a.global);
    for (const a of r) {
      n.add(a.global);
      for (const c of o) {
        const l = sn(s.id, a.id, c.id);
        n.add(l), Object.prototype.hasOwnProperty.call(a.cells, c.id) && i.set(l, a.cells[c.id]);
      }
    }
    e.set(s.id, { rows: r.map((a) => a.id), columns: o.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: i });
  }
  return { tables: e, exists: n, changes: [] };
}
const Zg = { error: () => {
}, warn: () => {
} };
function ni(t, e) {
  const n = t.lastIndexOf(e);
  return n > 0 ? t.slice(n + 1) : null;
}
class Lg {
  constructor(e, n, s, r, o = Zg) {
    this.model = e, this.previous = n, this.step = s, this.objects = r, this.report = o;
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
    e.forEach((s, r) => this.entry(s, r));
    const n = new Map(this.previous.tables);
    for (const [s, r] of this.work) n.set(s, r);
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
    const s = ["apply", n], r = jg.filter((c) => e[c] !== void 0);
    if (r.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (r.length > 1) {
      this.report.error([...s, r[1]], `An entry of "apply" makes one change, but this one has ${Ae(r)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const o = r[0];
    let i = !0;
    e.cells !== void 0 && o !== "update" && (i = !1, this.report.error([...s, "cells"], o === "insert" ? 'The cells of a new row go inside "insert", not next to it.' : '"cells" belongs to an "update".', o === "insert" ? 'Write "insert": { "id": …, "cells": { … } }.' : 'Remove "cells" from this entry, or make the entry an "update".')), e.fill !== void 0 && o !== "addColumn" && (i = !1, this.report.error([...s, "fill"], '"fill" belongs to an "addColumn".', 'Remove "fill" from this entry; to change values of existing rows use "update".'));
    const a = this.resolveTable(e.table, [...s, "table"]);
    if (!(!a || !i))
      switch (o) {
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
    const r = this.model.get(e), o = this.model.tableIds();
    r ? this.report.error(n, `${z(e)} is a ${r.type}, not a table.`, `"table" names the table the entry changes: ${Ae(o)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${z(e)}.`, qe(e, o) ?? `Tables of this scene: ${Ae(o)}.`);
  }
  rowsList(e, n) {
    const s = n.rows.filter((r) => !n.deleted.has(r));
    return s.length > 0 ? `Rows of ${z(e.id)} here: ${Ae(s)}.` : `${z(e.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(e, n, s, r, o) {
    if (!e.rowById.has(s)) {
      const i = ni(s, "#");
      return i !== null && e.rowById.has(i) ? (this.report.error(r, `${z(s)} is not a row id of ${z(e.id)}.`, `Write the row's own id, ${z(i)}: "${o}" names a row of the table given in "table".`), null) : (this.report.error(r, `No row ${z(s)} in ${z(e.id)}.`, qe(s, n.rows) ?? this.rowsList(e, n)), null);
    }
    if (!n.rows.includes(s)) {
      const i = e.rowById.get(s)?.insertedAt ?? 1 / 0;
      return i === this.step ? this.report.error(r, `The row ${z(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(r, `The row ${z(s)} does not exist yet: steps[${String(i)}] inserts it.`, `Change it from steps[${String(i + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(e, n, s, r, o) {
    if (!e.columnById.has(s)) {
      const a = ni(s, ".");
      return a !== null && e.columnById.has(a) && s.startsWith(`${e.id}.`) ? (this.report.error(r, `${z(s)} is not a column id of ${z(e.id)}.`, `Write the column's own id, ${z(a)}.`), null) : (this.report.error(r, `No column ${z(s)} in ${z(e.id)}.`, qe(s, n.columns) ?? `Columns of ${z(e.id)} here: ${Ae(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = e.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(r, `The column ${z(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(r, `The column ${z(s)} does not exist yet: steps[${String(a)}] adds it.`, o === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const i = n.removed.get(s);
    return i !== void 0 ? (o === "value" ? this.report.error(r, `The column ${z(s)} was removed at steps[${String(i)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(r, i === this.step ? `The column ${z(s)} is already removed in this step.` : `The column ${z(s)} was already removed at steps[${String(i)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(e, n, s) {
    const r = n.insert, o = this.table(e.id), i = ["apply", s, "insert"];
    if (o.rows.includes(r.id)) {
      const u = o.deleted.get(r.id), h = Dg(r.id, e.rows.map((d) => d.id));
      this.report.error([...i, "id"], `The row ${z(r.id)} already exists in ${z(e.id)}${u !== void 0 ? `: it was deleted at steps[${String(u)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${z(h)}.`);
      return;
    }
    const a = [];
    let c = !0;
    for (const [u, h] of Object.entries(r.cells)) {
      const d = this.resolveColumn(e, o, u, [...i, "cells", u], "value");
      d === null ? c = !1 : a.push([d, h]);
    }
    if (!c) return;
    const l = is(e.id, r.id);
    o.rows.push(r.id), this.add(l);
    for (const u of o.columns) this.add(sn(e.id, r.id, u));
    for (const [u, h] of a) o.values.set(sn(e.id, r.id, u), h);
    this.inserted.set(l, s), this.mark(l, "added"), this.push({ kind: "insert", table: e.id, target: l, entry: s });
  }
  update(e, n, s) {
    const r = this.table(e.id), o = ["apply", s], i = this.resolveRow(e, r, n.update, [...o, "update"], "update");
    if (i === null) return;
    const a = is(e.id, i), c = r.deleted.get(i);
    if (c !== void 0) {
      c === this.step ? this.report.error([...o, "update"], `The row ${z(i)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...o, "update"], `The row ${z(i)} was deleted at steps[${String(c)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...o, "update"], `The row ${z(i)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...o, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells", for example { ${z(r.columns[0] ?? "column")}: "new value" }.`);
      return;
    }
    const l = Object.keys(n.cells);
    if (l.length === 0) {
      this.report.error([...o, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const u = [];
    let h = !0;
    for (const d of l) {
      const f = this.resolveColumn(e, r, d, [...o, "cells", d], "value");
      if (f === null) {
        h = !1;
        continue;
      }
      const p = sn(e.id, i, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...o, "cells", d], `The cell ${z(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), h = !1;
        continue;
      }
      u.push([f, p, n.cells[d]]);
    }
    if (h) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of u) {
        this.updatedCells.set(f, s);
        const m = r.values.has(f) ? r.values.get(f) : void 0;
        if (r.values.has(f) && Ng(m, p)) {
          this.report.warn([...o, "cells", d], `The update gives ${z(f)} the value it already has, so it changes nothing.`, `Leave ${z(d)} out of "cells".`);
          continue;
        }
        const y = this.previous.tables.get(e.id)?.values, b = y?.has(f) ? { value: y.get(f) } : null;
        r.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: e.id, target: f, entry: s, previous: b, value: p });
      }
    }
  }
  remove(e, n, s) {
    const r = this.table(e.id), o = ["apply", s, "delete"], i = this.resolveRow(e, r, n, o, "delete");
    if (i === null) return;
    const a = is(e.id, i), c = r.deleted.get(i);
    if (c !== void 0) {
      this.report.error(o, c === this.step ? `The row ${z(i)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${z(i)} was already deleted at steps[${String(c)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const l = this.updatedRows.get(a);
    if (l !== void 0) {
      this.report.error(o, `The row ${z(i)} is updated in this step, by apply[${String(l)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    r.deleted.set(i, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: e.id, target: a, entry: s });
  }
  addColumn(e, n, s) {
    const r = n.addColumn, o = this.table(e.id), i = ["apply", s, "addColumn"];
    if (o.columns.includes(r.id)) {
      this.report.error([...i, "id"], `The column ${z(r.id)} already exists in ${z(e.id)}${o.removed.has(r.id) ? `: it was removed at steps[${String(o.removed.get(r.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = fr(e.id, r.id);
    o.columns.push(r.id), this.add(a);
    const c = n.fill !== void 0;
    for (const l of o.rows) {
      const u = sn(e.id, l, r.id);
      this.add(u), c && o.values.set(u, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: e.id, target: a, entry: s });
  }
  removeColumn(e, n, s) {
    const r = this.table(e.id), o = this.resolveColumn(e, r, n, ["apply", s, "removeColumn"], "remove");
    if (o === null) return;
    const i = fr(e.id, o);
    r.removed.set(o, this.step), this.mark(i, "removed"), this.push({ kind: "removeColumn", table: e.id, target: i, entry: s });
  }
}
function Dg(t, e) {
  const n = /^(.*?)(\d+)$/.exec(t), s = n ? n[1] : `${t}-`;
  let r = n ? Number(n[2]) + 1 : 2;
  for (; e.includes(`${s}${String(r)}`); ) r++;
  return `${s}${String(r)}`;
}
function Lr(t, e, n, s, r, o) {
  return !n || n.length === 0 ? { tables: e.tables, exists: e.exists, changes: [] } : new Lg(t, e, s, r, o).run(n);
}
const oe = {
  title: H.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(oe.title.size, oe.column.size, oe.value.size);
const ht = en, F = {
  title: se.title * ht,
  header: se.header * ht,
  sub: se.sub * ht,
  row: se.row * ht,
  bottom: se.bottom * ht,
  gutter: (se.pad + se.bar) * ht,
  right: se.pad * ht,
  padX: se.pad / 2 * ht,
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
  gapX: se.gap * ht,
  gapY: se.gap * ht
}, si = 16 / 9, ri = 1.25;
function oi(t) {
  const e = Math.round(Math.log(Math.max(0.05, t) / si) / Math.log(ri));
  return si * ri ** Math.max(-8, Math.min(8, e));
}
function Qa(t) {
  return t === null ? oe.nullValue : oe.value;
}
function cn(t, e) {
  const n = Ft(t);
  return n === "" ? 0 : e.width(n, Qa(t));
}
function Fg(t) {
  const e = [qa(t)];
  return t.scene.steps.forEach((n, s) => e.push(Lr(t, e[e.length - 1], n.apply, s, null))), e;
}
function ec(t, e) {
  return t.scene.steps.some((n) => n.mark?.[e] !== void 0 && n.mark[e] !== "none");
}
function Wg(t, e, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || ec(t, n.global) ? !0 : e.some((s) => s.changes.some((r) => r.kind === "removeColumn" && r.target === n.global));
}
function Ug(t, e, n, s) {
  const r = [];
  for (const o of t.tables.values()) {
    const i = s.tables.get(o.id);
    if (!i) continue;
    const a = /* @__PURE__ */ new Map(), c = (E, N) => a.set(E, Math.max(a.get(E) ?? 0, N));
    for (const E of e) {
      for (const [N, B] of E.tables.get(o.id)?.values ?? []) {
        const X = t.get(N)?.column;
        X != null && c(X, cn(B, n) + 2 * F.minPad);
      }
      for (const N of E.changes) {
        if (N.kind !== "update" || N.table !== o.id || !N.previous) continue;
        const B = t.get(N.target)?.column;
        if (B == null) continue;
        const X = cn(N.previous.value, n), W = cn(N.value, n);
        c(B, X + (X > 0 && W > 0 ? F.oldGap : 0) + W + 2 * F.minPad);
      }
    }
    const l = [], u = /* @__PURE__ */ new Map();
    let h = F.gutter;
    for (const E of o.columns) {
      const N = Wg(t, e, E);
      for (const V of [E.label, ...zt(t, E.global, "label")]) c(E.id, F.padX + n.width(V, oe.column) + (N ? F.markGap + F.markSize : 0) + F.labelEnd);
      for (const V of [...E.sublabel !== null ? [E.sublabel] : [], ...zt(t, E.global, "sublabel")]) c(E.id, n.width(V, oe.sub) + 2 * F.minPad);
      const B = (i.columns.get(E.id) ?? 0) * en, X = Math.max(F.barMin, a.get(E.id) ?? 0);
      X > B + 0.01 && u.set(E.id, X - B);
      const W = Math.max(B, X);
      l.push({ id: E.id, global: E.global, x: h, width: W, align: E.align }), h += W;
    }
    const d = [o.def.label, ...zt(t, o.id, "label")], f = zt(t, o.id, "badge"), p = Math.max(0, ...d.map((E) => n.width(E, oe.title))), m = o.def.change !== void 0 || ec(t, o.id), y = Math.max(0, ...f.map((E) => bn(E, n))), b = F.titlePadX + p + (m ? F.markGap + F.markSize : 0) + (y > 0 ? F.badgeGap + y : 0) + F.titleRight, w = (se.tablePad + i.title) * en, k = Math.max(i.width * en, h + F.right, b), v = F.title + (F.header - oe.column.line) / 2, x = v + oe.column.line, $ = F.title + F.header + (i.sub ? F.sub : 0), O = o.rows.map((E, N) => ({ id: E.id, global: E.global, y: $ + N * F.row })), S = $ + O.length * F.row + F.bottom;
    r.push({
      id: o.id,
      width: k,
      height: S,
      box: { id: o.id, width: k, height: S, titleNeed: b, sub: i.sub, marked: m, labelY: v, subY: x, rowsTop: $, columns: l, rows: O, estimate: { width: i.width * en, height: i.height * en }, over: { columns: u, title: Math.max(0, b - w) } }
    });
  }
  return r;
}
function Gg(t) {
  return t <= 1 ? [[[0]]] : t === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function ii(t, e) {
  const n = t.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, r = 0;
  return e.forEach((o, i) => {
    let a = 0, c = 0;
    o.forEach((l, u) => {
      const h = t[l];
      n[l] = { x: a, y: s, width: h.width, height: h.height }, a += h.width + (u < o.length - 1 ? F.gapX : 0), c = Math.max(c, h.height);
    }), r = Math.max(r, a), s += c + (i < e.length - 1 ? F.gapY : 0);
  }), { rects: n, width: r, height: s };
}
function Bg(t, e, n, s) {
  const r = Math.sqrt(Me.width * Me.height * n), o = r / n;
  return Math.min((r - 2 * Me.pad) / Math.max(1, t), (o - s - 2 * Me.pad) / Math.max(1, e), Me.maxScale);
}
class Hg {
  constructor(e, n, s) {
    this.model = e, this.measure = s, this.estimate = Ya(e, n), this.sized = Ug(e, n, s, this.estimate), this.titles = e.scene.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []);
  }
  model;
  measure;
  sized;
  titles;
  estimate;
  choose(e) {
    const n = Math.sqrt(Me.width * Me.height * e), s = Nr(this.titles, n, this.measure);
    let r = null;
    for (const i of Gg(this.sized.length)) {
      const a = ii(this.sized, i), c = Bg(a.width, a.height, e, s);
      (!r || c > r.zoom * 1.01) && (r = { lines: i, zoom: c });
    }
    const o = r?.lines ?? [[0]];
    return { lines: o, key: JSON.stringify(o) };
  }
  layout(e) {
    const { lines: n, key: s } = this.choose(e), r = ii(this.sized, n), o = /* @__PURE__ */ new Map();
    return this.sized.forEach((i, a) => {
      const c = r.rects[a];
      o.set(i.id, { ...i.box, x: c.x, y: c.y });
    }), { tables: o, all: { x: 0, y: 0, width: r.width, height: r.height }, key: s, estimate: this.estimate };
  }
}
const Sn = /* @__PURE__ */ new Map(), Vg = 64;
function Jg(t) {
  const e = JSON.stringify(t), n = Sn.get(e);
  if (n) return n;
  const s = Yg(t);
  if (Sn.size >= Vg) {
    const r = Sn.keys().next().value;
    r !== void 0 && Sn.delete(r);
  }
  return Sn.set(e, s), s;
}
function Xg(t) {
  const e = /* @__PURE__ */ new Set(), n = (s) => e.add(Ft(s));
  for (const s of t.tables) for (const r of s.rows) Object.values(r.cells).forEach(n);
  for (const s of t.steps)
    for (const r of s.apply ?? [])
      r.insert && Object.values(r.insert.cells).forEach(n), r.cells && Object.values(r.cells).forEach(n), r.fill !== void 0 && n(r.fill);
  return [...e].sort((s, r) => r.length - s.length || s.localeCompare(r)).slice(0, 3);
}
function Kg(t) {
  const e = new Zr(t);
  return Ya(e, Fg(e));
}
function Yg(t) {
  const e = Kg(t), n = Xg(t), s = t.tables.length > 1;
  return {
    width: e.pictureWidth,
    height: e.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${Ae(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const Gt = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, qg = ["left", "right"], tc = zs([Le().max(G.valueText.hard), Tr(), gn(), Pf()]), Dr = gs(Le().min(1), tc).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), nc = mt(qg).optional().describe("left (default) or right, for numbers"), sc = Ar.optional().describe("Type or constraint as the code declares it, drawn under the header"), Qg = Ne({
  id: it,
  label: Vt.describe("The real column name"),
  sublabel: sc,
  align: nc,
  ...Ht
}), eb = Ne({
  id: it,
  cells: Dr,
  ...Ht
}), tb = Ne({
  id: it,
  label: Vt.describe("The real table name"),
  hidden: gn().optional(),
  columns: me(Qg).min(1).max(Gt.columns.hard),
  rows: me(eb).max(Gt.rows.hard),
  ...Ht
}), rc = {
  note: Ht.note,
  ref: me(ba).max(G.refEntries.hard).optional(),
  data: va.optional()
}, nb = Ne({
  id: it,
  cells: Dr,
  ...rc
}), sb = Ne({
  id: it,
  label: Vt.describe("The real column name"),
  sublabel: sc,
  align: nc,
  ...rc
}), rb = Ne({
  table: Ke.describe("Id of the table this entry changes"),
  insert: nb.optional().describe("A new row, appended after the last row and marked as added"),
  update: Le().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: Dr.optional().describe('With "update": the new values by column id'),
  delete: Le().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: sb.optional().describe("A new column, appended after the last column and marked as added"),
  fill: tc.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Le().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), ob = {
  tables: me(tb).min(1).max(Gt.tables.hard)
}, ib = {
  apply: me(rb).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, ab = wa("table", ob, ib);
function ai(t, e, n) {
  const s = t.get(e)?.type;
  return s === void 0 || s === "table" || n.exists.has(e);
}
function oc(t, e) {
  const n = t.get(e), s = t.createdAt(e);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const r = t.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : r?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function cb(t, e) {
  let n;
  for (const s of e.changes) s.target === t && (n = `${s.kind}:${t}`);
  return n;
}
function ci(t, e, n) {
  const s = t.get(e);
  if (!s) return;
  const r = (o, i) => n.changes.some((a) => a.kind === o && a.target === i) ? `${o}:${i ?? ""}` : void 0;
  if (s.type === "row") return r("insert", e);
  if (s.type === "column") return r("addColumn", e);
  if (s.type === "cell") return r("insert", s.containers[0]) ?? r("addColumn", s.containers[1]);
}
function ic(t) {
  return {
    initial: () => qa(t),
    lasting: (e, n, s, r) => Lr(t, e, n.apply, r, s),
    moment: (e, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const r of n.lasting.changes)
        r.kind === "update" && s.set(r.target, { cell: r.target, previous: r.previous ?? null, value: r.value });
      return { updates: s };
    },
    gate: (e, n) => ai(t, e, n),
    gateReason: (e, n) => ai(t, e, n.lasting) ? void 0 : oc(t, e),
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
      timing: { at: "t0", duration: ge.main }
    })),
    carries: (e, n, s) => n === "mark" ? cb(e, s.cur.lasting) : void 0
  };
}
function Fr(t, e, n) {
  const s = Ft(n);
  s.length > G.valueText.hard ? t.error(e, `The value is ${String(s.length)} characters long as text; the limit is ${String(G.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : s.length > G.valueText.recommended && t.warn(e, `The value is ${String(s.length)} characters long; up to ${String(G.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function li(t, e, n) {
  for (const [s, r] of Object.entries(n)) Fr(t, [...e, s], r);
}
function lb(t, e, n) {
  for (const s of t.index.duplicates)
    n.error([...s.path, "id"], `The table id ${z(s.id)} is already used at ${rn(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of t.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${z(s.id)} is already used in this table at ${rn(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of t.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${z(s.id)} is already used in this table at ${rn(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  e.tables.length > Gt.tables.recommended && n.warn(["tables"], `${String(e.tables.length)} tables in one scene; up to ${String(Gt.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), e.tables.forEach((s, r) => {
    const o = ["tables", r];
    Et(n, o, s), s.columns.forEach((l, u) => Et(n, [...o, "columns", u], l));
    const i = t.tables.get(s.id), a = i?.index === r ? i : void 0, c = s.columns.map((l) => l.id);
    s.rows.forEach((l, u) => {
      const h = [...o, "rows", u];
      Et(n, h, l);
      for (const [d, f] of Object.entries(l.cells)) {
        const p = [...h, "cells", d];
        if (Fr(n, p, f), c.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${z(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${z(d)} in ${z(s.id)}.`, qe(d, c) ?? `Columns of ${z(s.id)}: ${Ae(c)}.`);
      }
    }), a && ub(n, o, a);
  });
}
function ub(t, e, n) {
  const s = n.rows.some((o) => o.insertedAt >= 0), r = n.columns.some((o) => o.addedAt >= 0);
  nn(t, [...e, "rows"], n.rows.length, Gt.rows, `rows in ${z(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), nn(t, [...e, "columns"], n.columns.length, Gt.columns, `columns in ${z(n.id)}${r ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function hb(t, e) {
  return {
    error: (n, s, r) => t.error([...e, ...n], s, r),
    warn: (n, s, r) => t.warn([...e, ...n], s, r)
  };
}
function db(t, e, n, s, r, o) {
  const i = ["steps", n];
  Lr(t, s.lasting, e.apply, n, null, hb(o, i)), (e.apply ?? []).forEach((a, c) => {
    const l = [...i, "apply", c];
    a.insert && (Et(o, [...l, "insert"], a.insert), li(o, [...l, "insert", "cells"], a.insert.cells)), a.addColumn && Et(o, [...l, "addColumn"], a.addColumn), a.cells && li(o, [...l, "cells"], a.cells), a.fill !== void 0 && Fr(o, [...l, "fill"], a.fill);
  });
  for (const a of ["set", "mark"])
    for (const c of Object.keys(e[a] ?? {})) {
      const l = t.get(c);
      if (!l || l.type === "table" || r.lasting.exists.has(c)) continue;
      const u = t.createdAt(c);
      o.error([...i, a, c], `${z(c)} does not exist at this step: ${oc(t, c)}.`, Number.isFinite(u) ? `Name it in "${a}" from steps[${String(u)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, c] of Object.entries(e.mark ?? {})) {
    const l = t.get(a);
    if (!l || c === "removed" || !r.lasting.exists.has(a)) continue;
    const u = r.lasting.tables.get(l.table);
    l.type === "row" && l.row !== null && u?.deleted.has(l.row) && o.error([...i, "mark", a], `${z(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), l.type === "column" && l.column !== null && u?.removed.has(l.column) && o.error([...i, "mark", a], `${z(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function fb(t, e, n) {
  const s = n.sink, r = new Zr(e);
  if (lb(r, e, s), We(s, ["title"], e.title, G.sceneTitle, "The title"), We(s, ["summary"], e.summary, G.summary, "The summary"), Ma(s, e.steps.length, n.inDeck), s.errors.length > 0) return;
  const o = new Ts(r.index, e.steps, ic(r)), i = o.refs(s);
  e.steps.forEach((a, c) => {
    i.checkCommon(c, a), db(r, a, c, o.state(c - 1), o.state(c), s);
  });
}
function ac(t, e) {
  const n = t.lasting.tables.get(e.table)?.values;
  return n?.has(e.id) ? n.get(e.id) : void 0;
}
function xs(t, e) {
  const n = t.lasting.tables.get(e.table);
  return e.row !== null && n?.deleted.has(e.row) === !0 || e.column !== null && n?.removed.has(e.column) === !0;
}
function pr(t, e) {
  if (xs(t, e)) return "removed";
  const n = t.objects.get(e.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, r] = e.containers;
  return t.objects.get(s ?? "")?.mark ?? t.objects.get(r ?? "")?.mark ?? null;
}
function as(t) {
  return t === "removed" ? 1 : 0;
}
function pb(t, e, n, s, r, o) {
  if (!e) return 0;
  if (t) return 1;
  const i = st(n === void 0 ? void 0 : s.byId.get(n), r);
  return o === "reduced" ? i > 0 ? 1 : 0 : on(i);
}
function mb(t, e, n, s, r, o) {
  const i = Math.max(0, s), a = e.state(n - 1), c = e.state(n), l = (m) => st(m === void 0 ? void 0 : r.byId.get(m), i), u = e.objectFrames(n, i, r, o, (m) => l(ci(t, m, c.lasting))), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = Wt(i, o);
  for (const m of t.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const X = a.lasting.exists.has(m.id), W = c.lasting.exists.has(m.id);
      (m.type === "row" ? h : d).set(m.id, pb(X, W, ci(t, m.id, c.lasting), r, i, o));
      continue;
    }
    if (m.type !== "cell" || !c.lasting.exists.has(m.id)) continue;
    const y = ac(c, m), b = c.moment.updates.get(m.id), w = [];
    let k = 1;
    if (b) {
      const X = l(`update:${m.id}`);
      if (b.previous) {
        const W = Ce(2 * X), V = Ce(2 * X - 1);
        k = V, o === "reduced" ? (W < 1 && w.push({ value: b.previous.value, place: 0, opacity: 1 - W, struck: 0 }), V > 0 && w.push({ value: b.previous.value, place: 1, opacity: V, struck: 1 })) : w.push({ value: b.previous.value, place: on(W), opacity: 1, struck: W });
      } else
        k = X;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && w.unshift({ value: v.previous.value, place: 1, opacity: p, struck: 1 });
    const x = u.get(m.id), $ = xs(a, m), O = xs(c, m), S = pr(a, m), E = pr(c, m);
    let N = 1;
    if ($ !== O) {
      const [X, W] = m.containers;
      N = l(c.lasting.changes.some((V) => V.kind === "delete" && V.target === X) ? `delete:${X ?? ""}` : `removeColumn:${W ?? ""}`);
    } else if (S !== E) {
      const X = u.get(m.id)?.mark, W = u.get(m.containers[0] ?? "")?.mark, V = u.get(m.containers[1] ?? "")?.mark;
      N = X && X.from !== X.to ? X.p : W && W.from !== W.to ? W.p : V && V.from !== V.to ? V.p : 1;
    }
    const B = Pe($ ? 1 : 0, O ? 1 : 0, $ !== O ? N : 1);
    f.set(m.id, {
      id: m.id,
      value: y,
      valueIn: k,
      olds: w,
      struck: S === E ? as(E) : Pe(as(S), as(E), N),
      own: x?.mark ?? He(null, null, 1),
      ownShare: 1 - B
    });
  }
  return {
    common: e.commonFrame(n, i, r, o),
    loops: o === "full" && c.pulse.length > 0,
    step: n,
    t: i,
    motion: o,
    objects: u,
    rows: h,
    columns: d,
    cells: f
  };
}
function ui(t, e, n, s, r, o) {
  const i = e.state(n), a = e.settled(n, s, r, o), c = o ? Wt(s, r) : 0, l = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map();
  for (const d of t.index.objects.values()) {
    const f = i.lasting.exists.has(d.id);
    if (d.type === "row" ? l.set(d.id, f ? 1 : 0) : d.type === "column" && u.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = i.moment.updates.get(d.id), m = i.objects.get(d.id)?.mark ?? null, y = xs(i, d);
    h.set(d.id, {
      id: d.id,
      value: ac(i, d),
      valueIn: 1,
      olds: p?.previous && c > 0 ? [{ value: p.previous.value, place: 1, opacity: c, struck: 1 }] : [],
      struck: as(pr(i, d)),
      own: He(m, m, 1),
      ownShare: y ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: r, objects: a.objects, rows: l, columns: u, cells: h };
}
const Nt = { inset: 2, radius: 4, glyphScale: 0.7 }, gb = 6, Us = 4, Qn = 8;
function As(t, e) {
  return new Dt(t, e, pn, (n, s) => ({ element: Nn(n, s), dots: [] }));
}
function ks(t) {
  return t > 0 ? `color-mix(in srgb, var(--rv-text-3) ${_(t * 100)}%, var(--rv-text))` : null;
}
function Ps(t, e) {
  return e ? `${t} rv-m-${e}` : t;
}
class hi {
  constructor(e, n, s) {
    this.env = s, this.root = T(e, "g", {}, n), this.text = T(e, "text", { class: "rv-table-value rv-mono", "dominant-baseline": "central" }, this.root), this.strike = T(e, "line", { class: "rv-strike" }, this.root);
  }
  env;
  root;
  text;
  strike;
  value = void 0;
  shown = "";
  width = 0;
  draw(e, n, s, r, o, i) {
    if (e === void 0 || o <= 0) {
      K(this.root, 0);
      return;
    }
    (!Object.is(e, this.value) || this.shown === "") && (this.value = e, this.shown = Ft(e), this.text.textContent = this.shown, D(this.text, "class", e === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Qa(e))), D(this.text, "x", n), D(this.text, "y", s + 0.5), D(this.text, "text-anchor", r), D(this.text, "style", e === null || ks(i) === null ? null : `fill: ${ks(i) ?? ""}`);
    const a = r === "start" ? n : n - this.width;
    D(this.strike, "x1", a - 1), D(this.strike, "x2", a + this.width + 1), D(this.strike, "y1", s + 1), D(this.strike, "y2", s + 1), K(this.strike, this.width > 0 ? i : 0), K(this.root, o);
  }
}
class bb {
  constructor(e, n, s, r, o, i, a) {
    this.doc = e, this.id = r, this.rect = o, this.align = i, this.env = a, this.root = T(e, "g", { class: "rv-table-cell", "data-id": r }, n), this.ringRoot = T(e, "g", {}, s), this.rings = new vn(e, this.ringRoot);
    const c = Ye(o, -2), l = Qe(c.x, c.y, c.width, c.height, Nt.radius);
    this.outlines = [0, 1].map(() => ({ el: T(e, "path", { class: "rv-table-cellmark", d: l }, this.root), mark: void 0 })), this.oldLayer = T(e, "g", {}, this.root), this.value = new hi(e, this.root, a), this.glyph = As(e, this.root);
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
    return this.align === "right" ? this.rect.x + this.rect.width - F.padX : this.rect.x + F.padX;
  }
  sideX(e) {
    const n = e > 0 ? e + F.oldGap : 0;
    return this.align === "right" ? this.alignedX() - n : this.alignedX() + n;
  }
  draw(e, n) {
    const s = e && n ? e.visible * Jt(e) : 0;
    if (K(this.root, s), K(this.ringRoot, s), !e || !n || s <= 0) return;
    const r = this.align === "right" ? "end" : "start", o = this.rect.y + this.rect.height / 2, i = this.alignedX();
    this.value.draw(n.value, i, o, r, n.valueIn, n.struck);
    const a = n.value === void 0 ? 0 : cn(n.value, this.env.measure);
    for (; this.olds.length < n.olds.length; ) this.olds.push(new hi(this.doc, this.oldLayer, this.env));
    this.olds.forEach((l, u) => {
      const h = n.olds[u];
      if (!h) {
        l.draw(void 0, 0, 0, r, 0, 0);
        return;
      }
      l.draw(h.value, Pe(i, this.sideX(a), h.place), o, r, h.opacity, Math.max(h.struck, n.struck));
    }), Ge(n.own).forEach(([l, u], h) => {
      const d = this.outlines[h];
      d && (d.mark !== l && (d.mark = l, D(d.el, "class", Ps("rv-table-cellmark", l))), K(d.el, l === null ? 0 : u * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Nt.inset, y: this.rect.y + this.rect.height - Nt.inset, scale: Nt.glyphScale }, 0), K(this.glyph.group, n.ownShare);
    const c = Ye(this.rect, -2);
    this.rings.draw(e.pulses, (l) => ({ d: Qe(c.x - l, c.y - l, c.width + 2 * l, c.height + 2 * l, Nt.radius + l) }));
  }
}
class vb {
  constructor(e, n, s, r, o, i) {
    this.id = r, this.table = o, this.box = i, this.root = T(e, "g", { class: "rv-table-row", "data-id": r }, n), this.ringRoot = T(e, "g", {}, s), this.rings = new vn(e, this.ringRoot);
    const a = o.x + F.gutter / 2, c = o.y + i.y;
    this.bars = [0, 1].map(() => ({ el: T(e, "line", { class: "rv-table-bar", x1: a, x2: a, y1: c + 1, y2: c + F.row - 1 }, this.root), mark: void 0 })), this.glyph = As(e, this.root);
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
    return { x: this.table.x, y: this.table.y + this.box.y, width: e, height: F.row };
  }
  draw(e, n) {
    const s = e ? e.visible * Jt(e) : 0;
    if (K(this.root, s), K(this.ringRoot, s), !e || s <= 0) return;
    Ge(e.mark).forEach(([o, i], a) => {
      const c = this.bars[a];
      c && (c.mark !== o && (c.mark = o, D(c.el, "class", Ps("rv-table-bar", o))), K(c.el, o === null ? 0 : i));
    }), this.glyph.draw(e.mark, { x: this.table.x + F.gutter / 2, y: this.table.y + this.box.y + F.row / 2, scale: 1 }, 0);
    const r = this.rect(n);
    this.rings.draw(e.pulses, (o) => ({ d: Qe(r.x - o, r.y - o, r.width + 2 * o, r.height + 2 * o, 4 + o) }));
  }
}
class yb {
  constructor(e, n, s, r, o, i, a) {
    this.id = r, this.table = o, this.box = i, this.root = T(e, "g", { class: "rv-table-column", "data-id": r }, n), this.ringRoot = T(e, "g", {}, s), this.rings = new vn(e, this.ringRoot);
    const c = o.y + F.title + F.barTop, l = o.x + i.x + 4, u = o.x + i.x + i.width - 4;
    this.bars = [0, 1].map(() => ({ el: T(e, "line", { class: "rv-table-bar", x1: l, x2: u, y1: c, y2: c }, this.root), mark: void 0 })), this.glyph = As(e, this.root), this.labels = [0, 1].map(() => new rt(e, this.root, "rv-table-col", oe.column, a.measure)), this.subs = [0, 1].map(() => new rt(e, this.root, "rv-table-sub rv-mono", oe.sub, a.measure));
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
    const n = e + F.markGap + F.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + oe.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - F.padX : this.table.x + this.box.x + F.padX;
  }
  rect(e) {
    return { x: this.table.x + this.box.x, y: this.table.y + F.title, width: this.box.width, height: e - (this.table.y + F.title) };
  }
  draw(e, n) {
    const s = e ? e.visible * Jt(e) : 0;
    if (K(this.root, s), K(this.ringRoot, s), !e || s <= 0) return;
    const r = this.box.align === "right" ? "end" : "start", o = yt(e.mark, "removed");
    Ge(e.label).forEach(([a, c], l) => {
      const u = this.labels[l];
      u && (u.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: r, width: 1e5, line: oe.column.line }), u.opacity(c), u.strike(o), u.fill(ks(o)), l === 1 && (this.labelWidth = Math.max(0, ...u.lineWidths())));
    }), Ge(e.sublabel).forEach(([a, c], l) => {
      const u = this.subs[l];
      u && (u.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: r, width: 1e5, line: oe.sub.line }), u.opacity(c), l === 1 && (this.subWidth = Math.max(0, ...u.lineWidths())));
    }), Ge(e.mark).forEach(([a, c], l) => {
      const u = this.bars[l];
      u && (u.mark !== a && (u.mark = a, D(u.el, "class", Ps("rv-table-bar", a))), K(u.el, a === null ? 0 : c));
    }), this.glyph.draw(e.mark, { ...this.glyphAt(this.labelWidth), scale: F.markScale }, 0);
    const i = this.rect(n);
    this.rings.draw(e.pulses, (a) => ({ d: Qe(i.x - a, i.y - a, i.width + 2 * a, i.height + 2 * a, 4 + a) }));
  }
}
class wb {
  constructor(e, n, s, r, o) {
    this.id = s, this.box = r, this.back = T(e, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new vn(e, T(e, "g", {}, this.back)), this.fill = T(e, "path", { class: "rv-table-fill" }, this.back), this.titleBar = T(e, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = T(e, "line", { class: "rv-table-rule" }, this.back), this.headRule = T(e, "line", { class: "rv-table-headrule" }, this.back), this.rules = r.rows.slice(1).map(() => T(e, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = T(e, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: T(e, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new rt(e, this.front, "rv-table-title", oe.title, o.measure)), this.glyph = As(e, this.front), this.badge = new Cr(e, this.front, o);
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
    return { x: this.box.x + F.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: F.title };
  }
  draw(e, n, s, r) {
    const o = e ? e.visible * Jt(e) : 0;
    if (K(this.back, o), K(this.front, o), !e || o <= 0) return;
    const { x: i, y: a } = this.box, c = F.radius, l = Qe(i, a, n, s, c);
    D(this.fill, "d", l);
    const u = F.title;
    D(this.titleBar, "d", `M${_(i + c)} ${_(a)}H${_(i + n - c)}A${c} ${c} 0 0 1 ${_(i + n)} ${_(a + c)}V${_(a + u)}H${_(i)}V${_(a + c)}A${c} ${c} 0 0 1 ${_(i + c)} ${_(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + u], [this.headRule, a + this.box.rowsTop]])
      D(d, "x1", i), D(d, "x2", i + n), D(d, "y1", f), D(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (D(d, "x1", i + 1), D(d, "x2", i + n - 1), D(d, "y1", a + p.y), D(d, "y2", a + p.y), K(d, r[f + 1] ?? 0));
    }), Ge(e.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, D(m.el, "class", Ps("rv-outline", d))), D(m.el, "d", l), K(m.el, f));
    });
    const h = yt(e.mark, "removed");
    Ge(e.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: i + F.titlePadX, y: a + (u - oe.title.line) / 2, anchor: "start", width: 1e5, line: oe.title.line }), m.opacity(f), m.strike(h), m.fill(ks(h)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(e.mark, { x: i + F.titlePadX + this.titleWidth + F.markGap + F.markSize / 2, y: a + u / 2, scale: F.markScale }, 0), this.badge.draw(e.badge, { x: i + n - F.badgeInset, y: a + u / 2, scale: 1, align: "end" }), this.rings.draw(e.pulses, (d) => ({ d: Qe(i - d, a - d, n + 2 * d, s + 2 * d, c + d) }));
  }
}
function di(t, e, n) {
  let s = F.gutter;
  for (const i of t.columns) s += i.width * n(i.global);
  s += F.right;
  const r = t.rows.map((i) => e(i.global)), o = t.rowsTop + r.reduce((i, a) => i + a * F.row, 0) + F.bottom;
  return { width: Math.max(t.titleNeed, s), height: o, shares: r };
}
class xb {
  constructor(e, n) {
    this.engine = e, this.env = n;
    const s = n.document;
    this.model = e.model, this.sizes = new Hg(e.model, e.states.map((o) => o.lasting), n.measure), this.layout = this.sizes.layout(oi(n.aspect)), this.element = T(s, "g", { class: "rv-scene rv-table-scene" });
    const r = T(s, "defs", {}, this.element);
    this.world = T(s, "g", { class: "rv-world" }, this.element), this.content = T(s, "g", { class: "rv-content" }, this.world);
    for (const [o, i] of this.layout.tables) {
      if (!this.model.tables.get(o)) continue;
      const c = new wb(s, this.content, o, i, n), l = `${n.idPrefix}-table-${String(this.parts.size)}`, u = T(s, "clipPath", { id: l }, r), h = T(s, "path", {}, u), d = T(s, "g", { "clip-path": `url(#${l})` }, this.content), f = T(s, "g", {}, d), p = T(s, "g", {}, d), m = T(s, "g", {}, d), y = T(s, "g", {}, this.content);
      this.content.appendChild(c.front);
      const b = [];
      for (const w of i.rows)
        for (const k of i.columns)
          b.push(new bb(s, f, y, `${w.global}.${k.id}`, { x: i.x + k.x, y: i.y + w.y, width: k.width, height: F.row }, k.align, n));
      this.parts.set(o, {
        box: i,
        frame: c,
        clip: h,
        columns: i.columns.map((w) => new yb(s, m, y, w.global, i, w, n)),
        rows: i.rows.map((w) => new vb(s, p, y, w.global, i, w)),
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
  fits(e) {
    return this.sizes.choose(oi(e)).key === this.layout.key;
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
    const r = s.box, o = n.column === null ? void 0 : r.columns.find((a) => a.id === n.column), i = n.row === null ? void 0 : r.rows.find((a) => a.id === n.row);
    switch (n.type) {
      case "table":
        return this.fullRect(r);
      case "column":
        return o ? { x: r.x + o.x, y: r.y + F.title, width: o.width, height: r.height - F.title } : void 0;
      case "row":
        return i ? { x: r.x, y: r.y + i.y, width: r.width, height: F.row } : void 0;
      case "cell":
        return o && i ? { x: r.x + o.x, y: r.y + i.y, width: o.width, height: F.row } : void 0;
    }
  }
  bounds(e, n) {
    if (e.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = e.ids.map((r) => this.partRect(r)).filter((r) => r !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Ye(an(s), gb), scale: 1 };
  }
  extentAt(e, n) {
    const s = (r) => n.lasting.exists.has(r) ? 1 : 0;
    return di(e, s, s);
  }
  titleWidthOf(e, n) {
    const s = n.objects.get(e)?.label ?? this.model.get(e)?.label ?? "";
    return this.env.measure.width(s, oe.title);
  }
  columnLabelRect(e, n, s, r) {
    const o = s.objects.get(e.id), i = r ? o?.sublabel ?? null : o?.label ?? null;
    if (i === null) return null;
    const a = this.env.measure.width(i, r ? oe.sub : oe.column);
    return { x: e.box.align === "right" ? e.textX() - a : e.textX(), y: n.y + (r ? n.subY : n.labelY), width: a, height: r ? oe.sub.line : oe.column.line };
  }
  anchor(e, n) {
    const s = this.model.get(e);
    if (!s) return;
    const r = this.parts.get(s.table);
    if (!r) return;
    const o = this.state(n.step);
    if (s.type === "table") return { x: r.box.x + F.titlePadX - Us, y: r.box.y + 4, width: Math.max(1, this.titleWidthOf(e, o)) + 2 * Us, height: F.title - 8 };
    if (s.type === "column") {
      const i = r.columns.find((c) => c.id === e), a = i ? this.columnLabelRect(i, r.box, o, !1) : null;
      return a ? Ye(a, Us) : this.partRect(e);
    }
    if (s.type === "row") {
      const i = r.box.rows.find((a) => a.global === e);
      return i ? { x: r.box.x, y: r.box.y + i.y, width: this.extentAt(r.box, o).width, height: F.row } : void 0;
    }
    return this.partRect(e);
  }
  obstacles(e) {
    const n = this.obstacleCache.get(e);
    if (n) return n;
    const s = this.state(e), r = [], o = [], i = (c, l) => r.push({ x: c - Qn, y: l - Qn, width: 2 * Qn, height: 2 * Qn });
    for (const [c, l] of this.parts) {
      if (!s.drawn.has(c)) continue;
      const u = l.box, h = this.extentAt(u, s), d = s.objects.get(c), f = this.titleWidthOf(c, s);
      if (r.push({ x: u.x + F.titlePadX - 2, y: u.y + 6, width: f + 4, height: F.title - 12 }), d?.mark && i(u.x + F.titlePadX + f + F.markGap + F.markSize / 2, u.y + F.title / 2), d?.badge) {
        const k = bn(d.badge, this.env.measure);
        r.push({ x: u.x + h.width - F.badgeInset + 8 - k, y: u.y + F.title / 2 - 10, width: k, height: 20 });
      }
      const p = u.x, m = u.y, y = p + h.width, b = m + h.height;
      o.push([
        { x: p, y: m },
        { x: y, y: m },
        { x: y, y: b },
        { x: p, y: b },
        { x: p, y: m }
      ]);
      const w = [m + F.title, m + u.rowsTop, ...u.rows.filter((k) => s.lasting.exists.has(k.global)).map((k) => m + k.y + F.row)];
      for (const k of w) k < b && o.push([{ x: p, y: k }, { x: y, y: k }]);
      for (const k of u.columns) s.lasting.exists.has(k.global) && o.push([{ x: p + k.x + k.width, y: m + F.title }, { x: p + k.x + k.width, y: b }]);
      for (const k of l.columns) {
        if (!s.drawn.has(k.id)) continue;
        for (const x of [!1, !0]) {
          const $ = this.columnLabelRect(k, u, s, x);
          $ && r.push(Ye($, 2));
        }
        const v = this.columnLabelRect(k, u, s, !1);
        if (s.objects.get(k.id)?.mark) {
          const x = k.glyphAt(v?.width ?? 0);
          i(x.x, x.y);
        }
      }
      for (const k of l.rows)
        s.drawn.has(k.id) && s.objects.get(k.id)?.mark && i(u.x + F.gutter / 2, u.y + k.box.y + F.row / 2);
      for (const k of l.cells) {
        if (!s.drawn.has(k.id)) continue;
        const v = s.lasting.tables.get(c)?.values, x = v?.has(k.id) ? v.get(k.id) : void 0, $ = x === void 0 ? 0 : cn(x, this.env.measure), O = s.moment.updates.get(k.id), S = O?.previous ? cn(O.previous.value, this.env.measure) : 0, E = $ + (S > 0 ? S + ($ > 0 ? F.oldGap : 0) : 0);
        if (E > 0) {
          const N = k.align === "right" ? k.alignedX() - E : k.alignedX();
          r.push({ x: N - 2, y: k.rect.y + k.rect.height / 2 - oe.value.line / 2, width: E + 4, height: oe.value.line });
        }
        s.objects.get(k.id)?.mark && i(k.rect.x + Nt.inset, k.rect.y + k.rect.height - Nt.inset);
      }
    }
    const a = { rects: r, lines: o };
    return this.obstacleCache.set(e, a), a;
  }
  draw(e, n) {
    for (const [s, r] of this.parts) {
      const o = r.box, i = di(o, (c) => e.rows.get(c) ?? 0, (c) => e.columns.get(c) ?? 0);
      r.frame.draw(e.objects.get(s), i.width, i.height, i.shares), D(r.clip, "d", Qe(o.x, o.y, i.width, i.height, F.radius));
      const a = o.y + i.height - F.bottom;
      for (const c of r.columns) c.draw(e.objects.get(c.id), a);
      for (const c of r.rows) c.draw(e.objects.get(c.id), i.width);
      for (const c of r.cells) c.draw(e.objects.get(c.id), e.cells.get(c.id));
    }
  }
  destroy() {
    this.element.remove();
  }
}
class kb {
  constructor(e) {
    this.scene = e, this.model = new Zr(e), this.machine = new Ts(this.model.index, e.steps, ic(this.model));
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
  frame(e, n, s, r) {
    return e < 0 ? ui(this.model, this.machine, -1, 0, r, !1) : mb(this.model, this.machine, e, n, s, r);
  }
  leaving(e, n, s) {
    return ui(this.model, this.machine, e, n, s, !0);
  }
  createView(e) {
    return new xb(this, e);
  }
}
function Bt(t) {
  const e = {};
  for (const [n, s] of Object.entries(t)) s !== void 0 && (e[n] = s);
  return e;
}
function $b(t) {
  return Bt({ ...t, align: t.align ?? "left" });
}
function Mb(t) {
  return Bt({ ...t, align: t.align ?? "left" });
}
function Sb(t) {
  const { columns: e, rows: n, ...s } = t;
  return { ...Bt({ ...s }), columns: e.map($b), rows: n.map((r) => Bt({ ...r, cells: { ...r.cells } })) };
}
function _b(t) {
  const { addColumn: e, insert: n, cells: s, ...r } = t, o = Bt({ ...r });
  return n && (o.insert = Bt({ ...n, cells: { ...n.cells } })), s && (o.cells = { ...s }), e && (o.addColumn = Mb(e)), o;
}
function zb(t) {
  const { apply: e, ...n } = t, s = Bt({ ...n });
  return e && (s.apply = e.map(_b)), s;
}
function Eb(t) {
  const e = {
    version: 1,
    template: "table",
    title: t.title,
    tables: t.tables.map(Sb),
    steps: t.steps.map(zb)
  };
  return t.id !== void 0 && (e.id = t.id), t.summary !== void 0 && (e.summary = t.summary), e;
}
const Ob = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(oe.title.size)}px; font-weight: ${String(oe.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(oe.column.size)}px; font-weight: ${String(oe.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(oe.sub.size)}px; font-weight: ${String(oe.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(oe.value.size)}px; font-weight: ${String(oe.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Tb = $a({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: ab,
  css: Ob,
  normalise: Eb,
  check: (t, e, n) => {
    fb(t, e, n);
  },
  size: (t) => Jg(t),
  engine: (t) => new kb(t)
}), Ab = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Rg,
  table: Tb
}, Symbol.toStringTag, { value: "Module" })), Ln = new Map(Object.values(Ab).map((t) => [t.name, t])), cc = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"], qt = "http://www.w3.org/2000/svg";
class Pb {
  constructor(e) {
    this.scene = e;
  }
  scene;
  kinds = gr();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(e) {
    const n = this.scene.steps[e];
    if (!n) throw new RangeError(`No step ${String(e)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: ge.short } }] : [];
  }
  base(e) {
    const n = { kind: "all" };
    return { common: { titles: e, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: He(this.scene.title, this.scene.title, 1) };
  }
  frame(e, n, s, r) {
    if (e < 0) return this.base([]);
    const o = [], i = e > 0 ? this.scene.steps[e - 1]?.title : void 0, a = Wt(n, r);
    i !== void 0 && a > 0 && o.push({ key: `title:${String(e - 1)}`, step: e - 1, text: i, opacity: a });
    const c = this.scene.steps[e]?.title, l = st(s.byId.get("title"), n);
    return c !== void 0 && l > 0 && o.push({ key: `title:${String(e)}`, step: e, text: c, opacity: l }), this.base(o);
  }
  leaving(e, n, s) {
    const r = this.scene.steps[e]?.title, o = Wt(n, s);
    return this.base(r !== void 0 && o > 0 ? [{ key: `title:${String(e)}`, step: e, text: r, opacity: o }] : []);
  }
  createView(e) {
    return new Ib(this.scene, e);
  }
}
const Qt = { x: 0, y: 0, width: 420, height: 160 };
class Ib {
  element;
  world;
  content;
  constructor(e, n) {
    const s = n.document;
    this.element = s.createElementNS(qt, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(qt, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(qt, "g"), this.world.appendChild(this.content);
    const r = s.createElementNS(qt, "rect");
    r.setAttribute("x", "0"), r.setAttribute("y", "0"), r.setAttribute("width", String(Qt.width)), r.setAttribute("height", String(Qt.height)), r.setAttribute("rx", "14"), r.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(r);
    const o = s.createElementNS(qt, "text");
    o.setAttribute("x", String(Qt.width / 2)), o.setAttribute("y", "70"), o.setAttribute("class", "rv-placeholder-title"), o.textContent = e.title, this.content.appendChild(o);
    const i = s.createElementNS(qt, "text");
    i.setAttribute("x", String(Qt.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${e.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Qt }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Qt }], lines: [] };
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
const Rb = { drawn: Ln, named: cc };
function lc(t) {
  return xp(t, Rb);
}
function Cb(t) {
  const e = Ln.get(t.template);
  return e ? e.engine(t) : new Pb(t);
}
function uc(t) {
  return new kp(t, Cb);
}
function hc(t) {
  const e = lc(t);
  if (!e.ok) throw new vi(e.issues, e.warnings);
  return uc(e.value);
}
function tv(t) {
  const e = hc(t);
  return e.flat.map((n) => e.stepInfo(n.index));
}
const jb = `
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
.rv-root text { font-family: ${ir}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Aa}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${H.frameTitle.size}px; font-weight: ${H.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${H.stubName.size}px; font-weight: ${H.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${H.label.size}px; font-weight: ${H.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${H.sublabel.size}px; font-weight: ${H.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${H.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${H.groupLabel.size}px; font-weight: ${H.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${H.edgeLabel.size}px; font-weight: ${H.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${H.badge.size}px; font-weight: ${H.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${H.title.size}px; font-weight: ${H.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${H.callout.size}px; font-weight: ${H.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function Nb(t) {
  return jb.replace(/PREFIX/g, t);
}
const dc = {
  maxScale: Me.maxScale,
  pad: Me.pad
};
function fc(t) {
  return { x: t.width / 2, y: t.top + (t.height - t.top) / 2 };
}
function Gs(t, e) {
  const n = t.rect, s = Math.max(1, e.width - 2 * e.pad), r = Math.max(1, e.height - e.top - 2 * e.pad), o = s / Math.max(1, n.width), i = r / Math.max(1, n.height), a = dc.maxScale / Math.max(1e-6, t.scale), c = Math.max(1e-4, Math.min(o, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: c };
}
function Zb(t, e, n, s) {
  if (n <= 0) return t;
  if (n >= 1) return e;
  const r = fc(s), o = Math.exp(Math.log(t.zoom) * (1 - n) + Math.log(e.zoom) * n), i = e.zoom / t.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: t.cx + (e.cx - t.cx) * n, cy: t.cy + (e.cy - t.cy) * n, zoom: o };
  const a = r.x + e.zoom * (t.cx - e.cx) / (1 - i), c = r.y + e.zoom * (t.cy - e.cy) / (1 - i), l = (a - r.x) / t.zoom + t.cx, u = (c - r.y) / t.zoom + t.cy;
  return { cx: l - (a - r.x) / o, cy: u - (c - r.y) / o, zoom: o };
}
function On(t, e) {
  const n = fc(e);
  return { x: n.x - t.cx * t.zoom, y: n.y - t.cy * t.zoom, scale: t.zoom };
}
function Bs(t, e, n, s) {
  const r = On(t, e);
  return { x: r.x + n * r.scale, y: r.y + s * r.scale };
}
const Se = {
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
class Lb {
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
    const s = /* @__PURE__ */ new Set(), r = Ba(n);
    for (const o of e) {
      s.add(o.key);
      let i = this.titles.get(o.key);
      if (!i) {
        const a = T(this.doc, "g", {}, this.titleLayer), c = T(this.doc, "rect", { class: "rv-title-rule", x: _e.titleX, y: _e.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: c, text: new rt(this.doc, a, "rv-title-text", H.title, this.measure) }, this.titles.set(o.key, i);
      }
      i.text.set(o.text, { x: _e.titleX + 13, y: _e.titleY, anchor: "start", width: r, line: H.title.line }), D(i.rule, "height", Math.max(1, i.text.lineCount()) * H.title.line - 4), K(i.root, o.opacity);
    }
    for (const [o, i] of this.titles)
      s.has(o) || (i.root.remove(), this.titles.delete(o));
  }
  noteSize(e, n = _e.noteMax) {
    const s = Pt(e, H.callout, n, this.measure);
    let r = 0;
    for (const o of s) r = Math.max(r, this.measure.width(o, H.callout));
    return { width: Math.ceil(r) + 2 * _e.notePadX, height: s.length * H.callout.line + 2 * _e.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(e, n, s, r, o, i = []) {
    const a = Se.bigShare * o.width * o.height, c = i.filter((u) => u.width * u.height <= a);
    let l = null;
    return [_e.noteMax, ...Se.narrower.filter((u) => u < _e.noteMax)].forEach((u, h) => {
      if (l && l.score < Se.cover) return;
      const d = this.placeWrapped(e, u, n, s, r, o, c), f = d.score + h * Se.narrowCost;
      (!l || f < l.score) && (l = { score: f, placement: d.placement });
    }), l?.placement ?? { dx: 0, dy: 0, ...this.noteSize(e), wrap: _e.noteMax };
  }
  placeWrapped(e, n, s, r, o, i, a) {
    const c = this.noteSize(e, n), l = c.width, u = c.height, h = s.x + s.width / 2, d = s.y + s.height / 2, f = ($) => Math.max(i.x, Math.min(i.x + i.width - l, $)), p = ($) => Math.max(i.y, Math.min(i.y + i.height - u, $)), m = [];
    for (const $ of Se.rings) {
      const O = _e.noteGap + $;
      for (const S of Se.angles) {
        const E = Math.cos(S * Math.PI / 180), N = -Math.sin(S * Math.PI / 180), B = Math.min(
          Math.abs(E) > 1e-6 ? (s.width / 2 + O + l / 2) / Math.abs(E) : 1 / 0,
          Math.abs(N) > 1e-6 ? (s.height / 2 + O + u / 2) / Math.abs(N) : 1 / 0
        );
        m.push([f(h + E * B - l / 2), p(d + N * B - u / 2)]);
      }
    }
    const y = Math.min(Se.grid, Math.max(Se.gridMin, Math.round(Math.min(i.width, i.height) / Se.gridCells)));
    for (let $ = i.y; $ <= i.y + i.height - u; $ += y)
      for (let O = i.x; O <= i.x + i.width - l; O += y) m.push([O, $]);
    const b = ($) => Kt($, s) >= 0.5 * Math.min($.width * $.height, s.width * s.height), w = r.rects.filter(($) => !b($)), k = [];
    for (const $ of r.lines)
      for (let O = 0; O + 1 < $.length; O++) {
        const S = $[O], E = $[O + 1];
        k.push([S.x, S.y, E.x, E.y]);
      }
    let v = m[0] ?? [h, d], x = 1 / 0;
    return m.forEach(([$, O], S) => {
      const E = { x: $, y: O, width: l, height: u }, N = Math.max($, Math.min(h, $ + l)), B = Math.max(O, Math.min(d, O + u)), X = Math.max(s.x, Math.min(N, s.x + s.width)), W = Math.max(s.y, Math.min(B, s.y + s.height));
      let V = S * Se.order + Math.hypot(N - X, B - W) * Se.length;
      Kt(E, s) > 0 && (V += Se.forbid);
      for (const le of a) (Kt(E, le) > 0 || Kt(le, s) === 0 && xn(N, B, X, W, le)) && (V += Se.forbid);
      for (const le of o) {
        if (V >= x) return;
        Kt(E, le.bubble) > 0 && (V += Se.forbid), xn(N, B, X, W, le.bubble) && (V += Se.forbid);
        const [ae, ee, ie, ke] = le.leader;
        xn(ae, ee, ie, ke, E) && (V += Se.forbid);
      }
      let ce = 0, xe = 0;
      for (const le of w) {
        if (V >= x) return;
        const ae = Kt(E, le);
        ae > 0 && (ce += ae, xe++), xn(N, B, X, W, le) && (V += Se.leaderText);
      }
      ce > 0 && (V += Se.cover + xe * Se.object + ce * Se.area);
      for (const [le, ae, ee, ie] of k) {
        if (V >= x) return;
        xn(le, ae, ee, ie, E) && (V += Se.line);
      }
      V < x && (x = V, v = [$, O]);
    }), { score: x, placement: { dx: v[0] - h, dy: v[1] - d, width: l, height: u, wrap: n } };
  }
  leader(e, n) {
    const s = e.x + e.width / 2, r = e.y + e.height / 2, o = s + n.dx, i = r + n.dy, a = Math.max(o, Math.min(s, o + n.width)), c = Math.max(i, Math.min(r, i + n.height)), l = Math.max(e.x, Math.min(a, e.x + e.width)), u = Math.max(e.y, Math.min(c, e.y + e.height));
    return [a, c, l, u];
  }
  drawNote(e, n, s) {
    let r = this.notes.get(e.key);
    if (!r) {
      const f = T(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [w, k] of this.notes) fi(w, e.key) > 0 && (p === null || fi(w, this.keyOf(p)) < 0) && (p = k.root);
      this.noteLayer.insertBefore(f, p);
      const m = T(this.doc, "line", { class: "rv-note-leader" }, f), y = T(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = T(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      r = { root: f, box: b, leader: m, dot: y, text: new rt(this.doc, f, "rv-note-text", H.callout, this.measure), size: null, value: "" }, this.notes.set(e.key, r);
    }
    const o = n.x + n.width / 2, i = n.y + n.height / 2, a = o + s.dx, c = i + s.dy;
    D(r.box, "x", a), D(r.box, "y", c), D(r.box, "width", s.width), D(r.box, "height", s.height), r.text.set(e.text, { x: a + _e.notePadX, y: c + _e.notePadY, anchor: "start", width: s.wrap + 1, line: H.callout.line });
    const l = Math.max(a, Math.min(o, a + s.width)), u = Math.max(c, Math.min(i, c + s.height)), h = Math.max(n.x, Math.min(l, n.x + n.width)), d = Math.max(n.y, Math.min(u, n.y + n.height));
    return D(r.leader, "x1", l), D(r.leader, "y1", u), D(r.leader, "x2", h), D(r.leader, "y2", d), D(r.dot, "cx", h), D(r.dot, "cy", d), K(r.root, e.opacity), { x: a, y: c, width: s.width, height: s.height };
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
function fi(t, e) {
  const n = t.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r), s = e.split(":").map((r) => /^\d+$/.test(r) ? Number(r) : r);
  for (let r = 0; r < Math.max(n.length, s.length); r++) {
    const o = n[r], i = s[r];
    if (o !== i)
      return o === void 0 ? -1 : i === void 0 ? 1 : typeof o == "number" && typeof i == "number" ? o - i : String(o) < String(i) ? -1 : 1;
  }
  return 0;
}
function pc(t) {
  const e = t.defaultView;
  return {
    now: () => e?.performance ? e.performance.now() : Date.now(),
    requestFrame: (n) => e ? e.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      e ? e.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: xm(t),
    observeSize: (n, s) => {
      const r = () => {
        const i = n.getBoundingClientRect();
        s(i.width, i.height);
      }, o = e?.ResizeObserver;
      if (o) {
        const i = new o((a) => {
          const c = a[a.length - 1];
          c && s(c.contentRect.width, c.contentRect.height);
        });
        return i.observe(n), r(), () => i.disconnect();
      }
      return r(), e?.addEventListener("resize", r), () => e?.removeEventListener("resize", r);
    },
    media: (n) => {
      const s = e?.matchMedia?.(n);
      return s ? {
        matches: () => s.matches,
        subscribe: (r) => (s.addEventListener("change", r), () => s.removeEventListener("change", r))
      } : null;
    }
  };
}
const Db = ["light", "dark", "auto"], Fb = ["full", "reduced", "auto"], pi = ["step", "error", "select", "interact"], mi = yi([]);
let Wb = 0;
const Ub = 16 / 9;
class Wr {
  constructor(e, n, s, r, o) {
    this.host = e, this.program = o ?? hc(s);
    const i = r.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = gi(r.theme ?? "auto"), this.motionSetting = bi(r.motion ?? "auto"), this.current = i, this.ready = new Promise((l) => {
      this.resolveReady = l;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++Wb)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const c = a.createElement("style");
    c.textContent = [Nb(this.prefix), ...[...Ln.values()].map((l) => l.css)].join(`
`), this.root.appendChild(c), this.svg = a.createElementNS(Pa, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = T(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Lb(a, this.svg, e.measure), this.themeWatch = e.media("(prefers-color-scheme: dark)"), this.motionWatch = e.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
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
  timeline = mi;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : Ub;
  }
  createView(e) {
    const n = this.root.ownerDocument, s = this.views.get(e.index), r = e.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(e.index)}`, aspect: this.aspect() });
    D(r.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(r.element), s.view.destroy()) : this.stage.appendChild(r.element), this.views.set(e.index, { view: r, scene: e, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = e, this.activeRetiming = new Map(this.retimings.get(e) ?? []), this.timeline = e >= 0 ? this.program.timeline(e, this.activeRetiming, this.motion) : mi, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
  }
  refreshRetiming() {
    const e = this.retimings.get(this.current) ?? /* @__PURE__ */ new Map();
    e.size === this.activeRetiming.size && [...e].every(([s, r]) => this.activeRetiming.get(s) === r) || this.current < 0 || (this.activeRetiming = new Map(e), this.timeline = this.program.timeline(this.current, this.activeRetiming, this.motion));
  }
  emit(e, n) {
    const s = this.listeners.get(e);
    if (!s || s.size === 0) {
      e === "error" && console.error(n);
      return;
    }
    for (const r of [...s])
      try {
        r(n);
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
    const s = e >= 0 && (n.animate ?? e === this.current + 1);
    this.settle(!1), this.enterStep(e, s), this.running = !0;
    const r = new Promise((o) => {
      this.pending = { resolve: o, kind: s ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(e), r;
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
    const s = new Set(this.program.timeline(e).actions.map((o) => o.id));
    for (const [o, i] of Object.entries(n)) {
      if (!s.has(o)) throw new RangeError(`Step ${String(e)} has no action ${JSON.stringify(o)}.`);
      if (i !== null && (typeof i != "number" || !Number.isFinite(i) || i < 0)) throw new RangeError(`The start of ${JSON.stringify(o)} must be a finite number of at least 0, or null; got ${String(i)}.`);
    }
    const r = new Map(this.retimings.get(e) ?? []);
    for (const [o, i] of Object.entries(n))
      i === null ? r.delete(o) : r.set(o, i);
    r.size === 0 ? this.retimings.delete(e) : this.retimings.set(e, r), this.stepsCache = null;
  }
  setTheme(e) {
    this.guard(), this.themeSetting = gi(e), this.applyTheme();
  }
  setMotion(e) {
    this.guard(), this.motionSetting = bi(e), this.applyMotion();
  }
  on(e, n) {
    if (this.guard(), !pi.includes(e)) throw new RangeError(`Unknown event ${JSON.stringify(e)}. Events: ${pi.join(", ")}.`);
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
    const s = this.hasSize(), r = Math.max(0, e), o = Math.max(0, n);
    if (!(s && r === this.width && o === this.height)) {
      if (this.width = r, this.height = o, this.svg.setAttribute("viewBox", `0 0 ${String(Math.max(1, this.width))} ${String(Math.max(1, this.height))}`), this.placements.clear(), this.titleInsets.clear(), s && !this.hasSize() && this.settle(!0), this.hasSize())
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), this.running && (this.t < Math.max(this.timeline.runEnd, $c(this.motion)) || n) && this.invalidate();
  }
  advance(e) {
    let n = e;
    const s = this.timeline.runEnd;
    if (this.runWithin !== null && this.t < s) {
      const r = Math.max(this.rate, s / this.runWithin), o = (s - this.t) / r;
      if (n <= o) {
        this.t += n * r;
        return;
      }
      this.t = s, n -= o;
    }
    this.t += n * this.rate;
  }
  clock() {
    return this.t;
  }
  goTo(e, n, s) {
    const r = this.current;
    this.setStep(e, { animate: n }), this.current === e && e !== r && s !== null && (this.runWithin = s);
  }
  viewport(e) {
    let n = this.titleInsets.get(e.index);
    return n === void 0 && (n = Nr(e.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(e.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(e.index) ?? 0, pad: dc.pad };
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
    const r = e >= 0 ? this.program.at(e).step : -1, o = n.engine.frame(r, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, o, r, i), c = this.timeline.byId.get("scene"), l = e > 0 && c !== void 0 && this.t < c.start + c.duration, u = l ? st(c, this.t) : 1, h = [...o.common.titles], d = [], f = l ? this.program.sceneOf(e - 1) : null;
    for (const [b, w] of this.views)
      b !== n.index && b !== f?.index && D(w.view.element, "visibility", "hidden");
    if (f && f.index !== n.index) {
      const b = this.views.get(f.index);
      if (b) {
        const w = this.program.at(e - 1).step, k = f.engine.leaving(w, this.t, this.motion), v = this.viewport(f), x = Gs(b.view.bounds(k.common.camera.to, { step: w, frame: k }), v);
        this.place(b, x, 1, v), D(b.view.element, "visibility", null), K(b.view.element, 1 - u), b.view.draw(k, { zoom: x.zoom, fromZoom: x.zoom, toZoom: x.zoom, p: 1 }), h.push(...k.common.titles.map(($) => ({ ...$, opacity: $.opacity * (1 - u) })));
        for (const $ of k.common.callouts) d.push({ frame: { ...$, opacity: $.opacity * (1 - u) }, placed: b, at: { step: w, frame: k }, camera: x, target: x, viewport: v });
      }
    }
    const p = o.common.camera.p, m = this.running && !l && o.common.camera.fade >= 1 && p > 0 && p < 1, y = m ? a.from : a.view;
    this.place(s, y, o.common.camera.fade, i), this.composite(m ? { from: a.from, view: a.view, viewport: i } : null), D(s.view.element, "visibility", null), K(s.view.element, u), s.view.draw(o, { zoom: y.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p }), this.crossFade(s, a.from, o.common.camera.fade, i), this.hud.drawTitles(h, this.width);
    for (const b of o.common.callouts) {
      const w = b.step === r ? a.to : a.from;
      d.push({ frame: b, placed: s, at: { step: r, frame: o }, camera: a.view, target: w, viewport: i });
    }
    return this.drawNotes(d), o.loops === !0;
  }
  cameraFor(e, n, s, r) {
    const o = n.common.camera, i = Gs(e.bounds(o.from, { step: s - 1, frame: n }), r), a = Gs(e.bounds(o.to, { step: s, frame: n }), r);
    return { view: Zb(i, a, o.p, r), from: i, to: a };
  }
  place(e, n, s, r) {
    const o = On(n, r);
    D(e.view.world, "transform", ft(o.x, o.y, o.scale)), K(e.view.world, Math.min(1, Math.max(0, s))), s >= 1 && e.snapshot && (e.snapshot.remove(), e.snapshot = null);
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
      const r = On(e.from, e.viewport), o = On(e.view, e.viewport), i = o.scale / r.scale, a = o.x - i * r.x, c = o.y - i * r.y;
      n = `translate(${_(a)}px, ${_(c)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = ft(-a / i, -c / i, 1 / i);
    }
    D(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(e, n, s, r) {
    if (s >= 1) return;
    const o = e.view.content.cloneNode(!0), i = On(n, r), a = T(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: ft(i.x, i.y, i.scale) });
    K(a, 1 - s), a.appendChild(o), e.snapshot ? e.snapshot.replaceWith(a) : e.view.element.insertBefore(a, e.view.world), e.snapshot = a;
  }
  placementsFor(e, n, s, r) {
    const o = `${String(e.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(o);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(o, a);
    const c = n >= 0 ? e.scene.scene.steps[n] : void 0, l = c?.callout ?? [];
    if (l.length === 0) return a;
    const u = e.view, h = { step: n, frame: null }, d = (w) => {
      const k = Bs(s, r, w.x, w.y);
      return { x: k.x, y: k.y, width: w.width * s.zoom, height: w.height * s.zoom };
    }, f = u.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((w) => w.map((k) => Bs(s, r, k.x, k.y)))
    };
    (this.titleInsets.get(e.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, _e.titleMax + 40), height: _e.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, y = [], b = (c?.focus ?? []).flatMap((w) => {
      const k = u.anchor(w, h);
      return k ? [d(k)] : [];
    });
    return l.forEach((w, k) => {
      const v = u.anchor(w.at, h);
      if (!v) return;
      const x = d(v), $ = this.hud.place(w.text, x, p, y, m, b);
      y.push({ bubble: { x: x.x + x.width / 2 + $.dx, y: x.y + x.height / 2 + $.dy, width: $.width, height: $.height }, leader: this.hud.leader(x, $) }), a.set(`callout:${String(n)}:${String(k)}`, $);
    }), a;
  }
  drawNotes(e) {
    const n = /* @__PURE__ */ new Set();
    for (const s of e) {
      const r = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), o = s.placed.view.anchor(s.frame.at, s.at);
      if (!r || !o) continue;
      const i = Bs(s.camera, s.viewport, o.x, o.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: o.width * s.camera.zoom, height: o.height * s.camera.zoom }, r), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function gi(t) {
  if (!Db.includes(t)) throw new RangeError(`Unknown theme ${JSON.stringify(t)}. Use "light", "dark" or "auto".`);
  return t;
}
function bi(t) {
  if (!Fb.includes(t)) throw new RangeError(`Unknown motion ${JSON.stringify(t)}. Use "full", "reduced" or "auto".`);
  return t;
}
function Gb(t, e, n, s) {
  if (!(t instanceof Wr)) throw new TypeError("goTo needs a visual made by this library.");
  t.goTo(e, n, s);
}
function Bb(t, e, n, s = {}) {
  return new Wr(t, e, n, s, uc(n));
}
function Hb(t, e, n, s = {}) {
  return new Wr(t, e, n, s);
}
function nv(t, e, n = {}) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return Hb(pc(t.ownerDocument), t, e, n);
}
const Vb = 900;
function Hs(t) {
  return typeof t == "object" && t !== null && !Array.isArray(t);
}
function Vs() {
  return [...Ln.keys()];
}
function Jb(t) {
  const e = [];
  if (!Hs(t)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = t.template;
  if (typeof n != "string")
    e.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${Ae(Vs())}.` });
  else if (!Ln.has(n)) {
    const s = cc.includes(n), r = s ? void 0 : qe(n, Vs());
    e.push({
      path: "template",
      message: s ? `The template ${z(n)} is not drawn by this build of the library.` : `Unknown template ${z(n)}.`,
      hint: `${r ? `${r} ` : ""}This build draws: ${Ae(Vs())}.`
    });
  }
  if (!Hs(t.data)) e.push({ path: "data", message: t.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in t.data && e.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(t.steps) || e.push({ path: "steps", message: t.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(t))
    Yb.has(s) || e.push({ path: rn([s]), message: `A visual has no field ${z(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${z(s)} into "data" if it belongs to the scene, or remove it.` });
  return Hs(t.data) && "scenes" in t.data && e.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), e;
}
function Xb(t) {
  return { version: 1, ...t.data, template: t.template, steps: t.steps };
}
const Kb = /* @__PURE__ */ new Set(["template", "steps"]), Yb = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function qb(t) {
  if (t === "") return "";
  const e = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(t), n = e?.[1] ?? "", s = e?.[2] ?? "";
  return Kb.has(n) ? t : n === "" ? `data${t}` : `data.${n}${s}`;
}
function Js(t) {
  return t.map((e) => ({ ...e, path: qb(e.path) }));
}
function Qb(t) {
  const e = Jb(t);
  if (e.length > 0) return { ok: !1, issues: e, warnings: [] };
  const n = lc(Xb(t));
  return n.ok ? { ok: !0, value: n.value, warnings: Js(n.warnings) } : { ok: !1, issues: Js(n.issues), warnings: Js(n.warnings) };
}
function ev(t, e, n, s) {
  const r = Qb(n);
  if (!r.ok) throw new vi(r.issues, r.warnings);
  const o = s.theme, i = Bb(t, e, r.value, { theme: o, step: -1 }), a = s.fullLength === !0 ? null : Vb;
  return {
    viz: i,
    goTo(c, l) {
      Gb(i, c, l.animate, a);
    },
    destroy() {
      i.destroy();
    }
  };
}
function sv(t, e, n) {
  if (!t || typeof t != "object" || !t.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return ev(pc(t.ownerDocument), t, e, n);
}
export {
  vi as VizValidationError,
  nv as createViz,
  tv as listSteps,
  sv as mount,
  lc as validateScene,
  Qb as validateVisual
};
