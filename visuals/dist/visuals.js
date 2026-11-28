const Yh = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function an(e) {
  let t = "";
  for (const n of e)
    typeof n == "number" ? t += `[${n}]` : Yh.test(n) ? t += t === "" ? n : `.${n}` : t += `[${JSON.stringify(n)}]`;
  return t;
}
class Ci {
  errors;
  warnings;
  prefix;
  constructor(t = [], n = [], s = []) {
    this.prefix = t, this.errors = n, this.warnings = s;
  }
  error(t, n, s) {
    this.errors.push(mr([...this.prefix, ...t], n, s));
  }
  warn(t, n, s) {
    this.warnings.push(mr([...this.prefix, ...t], n, s));
  }
  child(t) {
    return new Ci([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function mr(e, t, n) {
  const s = { path: an(e), message: t };
  return n !== void 0 && (s.hint = n), s;
}
class ji extends Error {
  issues;
  warnings;
  constructor(t, n = []) {
    const s = t[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = n;
  }
}
function Kh(e, t) {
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
function At(e, t, n) {
  return e + (t - e) * n;
}
function me(e, t, n) {
  return { from: e, to: t, p: e === t ? 1 : n };
}
const Jh = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Qh = ["insert", "update", "delete", "addColumn", "removeColumn"], zt = {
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
function Li(e = []) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of Jh) t.set(s, n++);
  for (const s of e) t.has(s) || t.set(s, n++);
  for (const s of Qh) t.set(s, n);
  return n++, t.set("scene", n), t;
}
const tu = Li();
function Ml(e, t = {}) {
  const n = t.retiming ?? /* @__PURE__ */ new Map(), s = t.motion ?? "full", o = t.kinds ?? tu, i = e.some((v) => v.timing.at === "lead") ? zt.lead : 0, r = e.some((v) => v.kind === "appear") ? i + zt.main : i, a = /* @__PURE__ */ new Map();
  let l = r, c = r, h = r, u = !0;
  for (const v of e) {
    const w = v.timing;
    switch (w.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: zt.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: i, duration: w.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: r, duration: w.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: r, duration: w.segments.reduce((S, O) => S + O.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: l, duration: w.duration }), l += w.duration;
        break;
      case "packet":
        !u && !w.withPrevious && (c = h), u = !1, a.set(v.id, { seed: v, start: c, duration: w.duration }), h = Math.max(h, c + w.duration);
        break;
    }
  }
  for (const [v, w] of n) {
    const S = a.get(v);
    S && (S.start = w);
  }
  const d = /* @__PURE__ */ new Map(), f = (v, w) => {
    v !== null && d.set(v, Math.min(d.get(v) ?? 1 / 0, w));
  };
  for (const v of a.values()) {
    const w = v.seed.timing;
    if ((w.at === "packet" || w.at === "message") && f(w.arrives ?? null, v.start + v.duration), w.at === "mover") {
      let S = v.start;
      for (const O of w.segments) {
        S += O.duration;
        for (const M of O.arrives) f(M, S);
      }
      f(w.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const w = v.seed.waitFor;
    if (w === void 0) continue;
    const S = d.get(w);
    S !== void 0 && (p.add(v.seed.id), v.duration = zt.wait, n.has(v.seed.id) || (v.start = S));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = i), v.duration = zt.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, g = [...a.values()].sort((v, w) => v.start - w.start || m(v.seed) - m(w.seed) || v.seed.stepOrder - w.seed.stepOrder || v.seed.sceneOrder - w.seed.sceneOrder || eu(v.seed.id, w.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, k = 1 / 0, x = -1 / 0;
  for (const v of g)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (k = Math.min(k, v.start), x = Math.max(x, v.start + v.duration));
  return {
    motion: s,
    actions: g,
    byId: new Map(g.map((v) => [v.id, v])),
    runEnd: b,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: k === 1 / 0 ? null : { p0: k, p1: x }
  };
}
function eu(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function se(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : pt((t - e.start) / e.duration) : 1;
}
function nu(e, t, n) {
  if (n < t.start) return null;
  const s = e.runEnd;
  if (n < s || e.packetSpan === null) return n - t.start;
  const { p0: o, p1: i } = e.packetSpan, r = s + zt.pause;
  if (n < r) return n - t.start;
  const a = i - o + zt.pause, l = Math.floor((n - r) / a), c = t.start - o, h = n - (r + l * a) - c;
  return h >= 0 ? h : l > 0 ? h + a : n - t.start;
}
function su(e) {
  return e === "reduced" ? zt.reduced : zt.leave;
}
function _n(e, t) {
  return 1 - pt(e / (t === "reduced" ? zt.reduced : zt.leave));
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
}, ne = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function ii(e) {
  const t = Object.values(e).filter((s) => typeof s == "number");
  return Object.entries(e).filter(([s, o]) => t.indexOf(+s) === -1).map(([s, o]) => o);
}
function gr(e, t = "|") {
  return e.map((n) => Tl(n)).join(t);
}
function ri(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class ou {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function Ni(e) {
  return new ou(e);
}
function iu(e) {
  return e == null;
}
function Zi(e) {
  const t = e.startsWith("^") ? 1 : 0, n = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, n);
}
function ru(e, t) {
  const n = e / t, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function fn(e, t, n) {
  Object.defineProperty(e, t, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function Sl(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function Ge(e) {
  return Sl(e._zod.def) ?? e._zod.def.shape;
}
function _l(e, t, n) {
  Object.defineProperty(e, t, {
    get() {
      const s = n();
      return fn(this, t, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function El(e, t, n) {
  t in e ? fn(e, t, n) : e[t] = n;
}
function En(e, t, n, s) {
  const o = Ge(t);
  for (const i of n) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? _l(e, i, () => {
      const a = t._zod.def.shape[i];
      return s ? s(a, i) : a;
    }) : El(e, i, s ? s(r.value, i) : r.value));
  }
}
function au(e, t) {
  for (const n of Reflect.ownKeys(t)) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.enumerable && (s.get ? _l(e, n, () => t[n]) : El(e, n, s.value));
  }
}
function ge(...e) {
  const t = {};
  for (const n of e) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(t, s);
  }
  return Object.defineProperties({}, t);
}
function lu(e) {
  return JSON.stringify(e);
}
function cu(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const zl = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function Js(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const hu = /* @__PURE__ */ Ni(() => {
  if (Oe.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const e = Function;
    return new e(""), !0;
  } catch {
    return !1;
  }
});
function Wn(e) {
  if (Js(e) === !1)
    return !1;
  const t = e.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const n = t.prototype;
  return !(Js(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function Ol(e) {
  return Wn(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const uu = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Gn(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function pn(e, t, n) {
  const s = new e._zod.constr(t ?? e._zod.def);
  return (!t || n?.parent) && (s._zod.parent = e), s;
}
function rt(e) {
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
function Tl(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function du(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const Pl = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, fu = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function pu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return En(i, e, Mo(e, t)), pn(e, ge(n, { shape: i, checks: [] }));
}
function Mo(e, t) {
  const n = Ge(e), s = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && s.push(o);
  }
  return s;
}
function mu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(Mo(e, t)), r = {};
  return En(r, e, Reflect.ownKeys(Ge(e)).filter((a) => !i.has(a))), pn(e, ge(n, { shape: r, checks: [] }));
}
function gu(e, t) {
  if (!Wn(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = e._zod.def.checks;
  if (n && n.length > 0) {
    const o = Ge(e);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return pn(e, ge(e._zod.def, { shape: Al(e, t) }));
}
function Al(e, t) {
  const n = {};
  return En(n, e, Reflect.ownKeys(Ge(e))), au(n, t), n;
}
function bu(e, t) {
  if (!Wn(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return pn(e, ge(e._zod.def, { shape: Al(e, t) }));
}
function vu(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  En(n, e, Reflect.ownKeys(Ge(e))), En(n, t, Reflect.ownKeys(Ge(t)));
  const s = ge(e._zod.def, {
    shape: n,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return pn(e, s);
}
function br(e, t, n, s = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Mo(t, n)) : void 0, l = {};
  return En(l, t, Reflect.ownKeys(Ge(t)), e && ((c, h) => a && !a.has(h) ? c : new e({ type: "optional", innerType: c }))), pn(t, ge(t._zod.def, { shape: l, checks: [] }));
}
function yu(e, t, n) {
  const s = n ? new Set(Mo(t, n)) : void 0, o = {};
  return En(o, t, Reflect.ownKeys(Ge(t)), (i, r) => (
    // overwrite with non-optional
    s && !s.has(r) ? i : new e({ type: "nonoptional", innerType: i })
  )), pn(t, ge(t._zod.def, { shape: o }));
}
function De(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function wu(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Ln(e, t) {
  return t.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(e), n;
  });
}
function Kn(e) {
  return typeof e == "string" ? e : e?.message;
}
function vr(e) {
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
function ai(e, t, n) {
  var s;
  for (let o = t; o < e.length; o++)
    (s = e[o]).schema ?? (s.schema = n);
}
function ln(e, t, n) {
  var s;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = e).schema ?? (s.schema = e.inst) : e.schema = e.inst);
  const i = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, r = e.message ? e.message : Kn(e.inst?._zod.def?.error?.(e)) ?? Kn(i?.(e)) ?? Kn(t?.error?.(e)) ?? Kn(n.customError?.(e)) ?? Kn(n.localeError?.(e)) ?? "Invalid input", a = {};
  for (const l of Object.keys(e))
    l === "inst" || l === "schema" || l === "continue" || l === "input" || l === "__proto__" || (a[l] = e[l]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = e.input), a;
}
const xu = /[\uD800-\uDBFF]/;
function Di(e) {
  const t = e.length;
  if (!xu.test(e))
    return t;
  let n = t;
  for (let s = 0; s < t - 1; s++)
    (e.charCodeAt(s) & 64512) === 55296 && (e.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Fi(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function ku(e) {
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
function fs(...e) {
  const [t, n, s] = e;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: n,
    inst: s
  } : { ...t };
}
function $u(e, t) {
  for (const n in t) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.get ? Object.defineProperty(e, n, { ...s, enumerable: !1 }) : Mu(e, n, s.value);
  }
}
function cn(e, t, n, s = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Rl(e, t, n) {
  return cn(e, t, n, !1);
}
function Il(e, t) {
  for (const n in e) {
    const s = e[n];
    Object.defineProperty(t, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return cn(this, n, s(this));
      },
      set(o) {
        cn(this, n, o);
      }
    });
  }
  return t;
}
function Mu(e, t, n) {
  Object.defineProperty(e, t, {
    configurable: !0,
    get() {
      return this == null ? n : cn(this, t, n.bind(this));
    },
    set(s) {
      cn(this, t, s);
    }
  });
}
function Su(e, t) {
  const n = Object.getPrototypeOf(e);
  return t in n ? void 0 : n;
}
let Zo, Ye = !1;
const _u = {
  configurable: !0,
  get() {
    Ye = !0;
  }
};
function $t(e, t, n) {
  const s = Object.getPrototypeOf(e._zod);
  if (t in s && Zo !== e._zod) {
    Zo = void 0;
    return;
  }
  Zo = e._zod, Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, _u);
      const o = Ye;
      Ye = !1;
      try {
        const i = n(this);
        return Ye ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: i }), Ye = Ye || o, i;
      } catch (i) {
        throw delete this[t], Ye = Ye || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function Eu(e, t, n, s) {
  const o = Su(e, t);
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
const zu = "~constantCatch";
function Ou(e) {
  const t = () => e;
  return t[zu] = !0, t;
}
var yr;
const Do = { value: void 0, enumerable: !1 };
let wr = "captureStackTrace" in Error ? Error : null;
function Tu(e) {
  const t = wr;
  if (t) {
    const n = t.stackTraceLimit;
    if (typeof n == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return wr = null, new e();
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
function L(e, t, n, s) {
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
      Do.value = new i(f);
      try {
        Object.defineProperty(d, "_zod", Do);
      } finally {
        Do.value = void 0;
      }
    }
    if (d._zod.traits.add(e), t(d, f), a) {
      const m = Object.getPrototypeOf(d), g = d._zod.constr.prototype;
      let b = m;
      for (; b && b !== g; )
        b = Object.getPrototypeOf(b);
      const k = b ?? m;
      a.has(k) || (a.add(k), $u(k, r));
    }
    const p = u.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in d || (d[m] = p[m].bind(d)));
  }
  const c = s?.Parent ?? Object;
  class h extends c {
  }
  Object.defineProperty(h, "name", { value: e });
  function u(d) {
    const f = s?.Parent ? Tu(h) : this;
    l(f, d);
    const p = f._zod.deferred;
    if (p) {
      for (const g of p)
        g();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(u, "init", { value: l }), Object.defineProperty(u, Symbol.hasInstance, {
    value: (d) => s?.Parent && d instanceof s.Parent ? !0 : d?._zod?.traits?.has(e)
  }), Object.defineProperty(u, "name", { value: e }), u;
}
class Mn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Cl extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(yr = globalThis).__zod_globalConfig ?? (yr.__zod_globalConfig = {});
const Oe = globalThis.__zod_globalConfig;
function Ne(e) {
  return e && Object.assign(Oe, e), Oe;
}
function Pu() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, ri, 2)), e.message;
}
function Au(e) {
  this._zod.message = e;
}
const Ru = {
  get: Pu,
  set: Au,
  enumerable: !0,
  configurable: !0
}, Fo = { value: void 0, enumerable: !1 }, xr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Iu = (e, t) => {
  e.name = "$ZodError", Fo.value = t, Object.defineProperty(e, "issues", Fo), Fo.value = void 0, Object.defineProperty(e, "message", Ru);
  const n = Object.getPrototypeOf(e);
  xr.has(n) || (xr.add(n), Object.defineProperty(n, "toString", {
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
}, Cu = L("$ZodError", Iu);
function ju(e, t, n) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = n()), e[t];
}
function Lu(e, t = (n) => n.message) {
  const n = {}, s = [];
  for (const o of e.issues)
    o.path.length > 0 ? ju(n, o.path[0], () => []).push(t(o)) : s.push(t(o));
  return { formErrors: s, fieldErrors: n };
}
function Nu(e, t = (n) => n.message) {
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
function So(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const Wi = (e) => {
  const t = (n, s, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise)
      throw new Mn();
    if (a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => ln(c, r, Ne())));
      throw zl(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Gi = (e) => {
  const t = async (n, s, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => ln(c, r, Ne())));
      throw zl(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Hi = (e) => (t, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, i = t._zod.run({ value: n, issues: [] }, o);
  if (i instanceof Promise)
    throw new Mn();
  return i.issues.length ? jl(e, i.issues, o) : { success: !0, data: i.value };
};
function jl(e, t, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new e(t.map((o) => ln(o, n, Ne()))), t = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, t = void 0, n = void 0;
    }
  };
}
const Bi = (e) => async (t, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: n, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? jl(e, i.issues, o) : { success: !0, data: i.value };
}, Zu = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Du = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Fu = ((e, t, n) => {
  const s = e._zod.bag.validator;
  if (s !== void 0) {
    if (s(t) !== Zu)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Wu(e, t, n);
});
function Wu(e, t, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let i;
  if (o ? (s[Du] = !0, i = o({ value: t, issues: [] }, s)) : i = e._zod.run({ value: t, issues: [] }, s), i instanceof Promise)
    throw new Mn();
  return i.issues.length === 0;
}
const Gu = async (e, t, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Hu = (e) => {
  const t = Wi(e), n = (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(s, o, a, So(n, r));
  };
  return n;
}, Bu = (e) => {
  const t = Wi(e), n = (s, o, i, r) => t(s, o, i, So(n, r));
  return n;
}, Uu = (e) => {
  const t = Gi(e), n = async (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(s, o, a, So(n, r));
  };
  return n;
}, Vu = (e) => {
  const t = Gi(e), n = async (s, o, i, r) => await t(s, o, i, So(n, r));
  return n;
}, qu = (e) => (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Hi(e)(t, n, o);
}, Xu = (e) => (t, n, s) => Hi(e)(t, n, s), Yu = (e) => async (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Bi(e)(t, n, o);
}, Ku = (e) => async (t, n, s) => Bi(e)(t, n, s), Ju = /^[cC][0-9a-z]{6,}$/, Qu = /^[0-9a-z]+$/, td = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, ed = /^[0-9a-vA-V]{20}$/, nd = /^[A-Za-z0-9]{27}$/, sd = /^[a-zA-Z0-9_-]{21}$/;
function od(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const id = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, rd = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, kr = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, ad = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, ld = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function cd() {
  return new RegExp(ld, "u");
}
const hd = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, ud = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, dd = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, fd = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, pd = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, md = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, gd = /^https?$/, bd = /^\+[1-9]\d{6,14}$/, Ll = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function vd(e) {
  return new RegExp(`^${e}$`);
}
const yd = /* @__PURE__ */ vd(Ll);
function li(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function wd(e) {
  return new RegExp(`^${li(e)}$`);
}
function xd(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${li({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, s = e.local ? `${n}|${li({ precision: e.precision })}` : n;
  return new RegExp(`^${Ll}T(?:${s})$`);
}
const kd = /^[\s\S]{0,}$/, $d = /^-?\d+$/, Ui = /^-?\d+(?:\.\d+)?$/, Md = /^(?:true|false)$/i, Sd = /^null$/i, _d = /^[^A-Z]*$/, Ed = /^[^a-z]*$/, pe = /* @__PURE__ */ L("$ZodCheck", (e, t) => {
  var n;
  e._zod ?? (e._zod = {}), e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Vi = (e) => {
  const t = e.value;
  return !iu(t) && t.length !== void 0;
}, Qs = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Nl = /* @__PURE__ */ L("$ZodCheckLessThan", (e, t) => {
  pe.init(e, t);
  const n = Qs[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value <= t.value : s.value < t.value) || s.issues.push({
      origin: Qs[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), Zl = /* @__PURE__ */ L("$ZodCheckGreaterThan", (e, t) => {
  pe.init(e, t);
  const n = Qs[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value >= t.value : s.value > t.value) || s.issues.push({
      origin: Qs[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), zd = /* @__PURE__ */ L("$ZodCheckMultipleOf", (e, t) => {
  pe.init(e, t), e._zod.check = (n) => {
    if (typeof n.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && n.value % t.value === BigInt(0)
    ) : ru(n.value, t.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Od = /* @__PURE__ */ L("$ZodCheckNumberFormat", (e, t) => {
  pe.init(e, t), t.format = t.format || "float64";
  const n = t.format?.includes("int"), s = n ? "int" : "number", [o, i] = Pl[t.format];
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
}), Td = /* @__PURE__ */ L("$ZodCheckMaxLength", (e, t) => {
  var n;
  pe.init(e, t), (n = e._zod.def).when ?? (n.when = Vi), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? Di(o) : i) <= t.maximum)
      return;
    const a = Fi(o);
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
}), Pd = /* @__PURE__ */ L("$ZodCheckMinLength", (e, t) => {
  var n;
  pe.init(e, t), (n = e._zod.def).when ?? (n.when = Vi), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? Di(o) : i) >= t.minimum)
      return;
    const a = Fi(o);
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
}), Ad = /* @__PURE__ */ L("$ZodCheckLengthEquals", (e, t) => {
  var n;
  pe.init(e, t), (n = e._zod.def).when ?? (n.when = Vi), e._zod.check = (s) => {
    const o = s.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? Di(o) : i;
    if (r === t.length)
      return;
    const a = Fi(o), l = r > t.length;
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
}), _o = /* @__PURE__ */ L("$ZodCheckStringFormat", (e, t) => {
  var n, s;
  pe.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (o) => {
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
}), Rd = /* @__PURE__ */ L("$ZodCheckRegex", (e, t) => {
  _o.init(e, t), e._zod.check = (n) => {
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
}), Id = /* @__PURE__ */ L("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = _d), _o.init(e, t);
}), Cd = /* @__PURE__ */ L("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = Ed), _o.init(e, t);
}), jd = /* @__PURE__ */ L("$ZodCheckIncludes", (e, t) => {
  pe.init(e, t);
  const n = Gn(t.includes), s = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n);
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
}), Ld = /* @__PURE__ */ L("$ZodCheckStartsWith", (e, t) => {
  pe.init(e, t);
  const n = new RegExp(`^${Gn(t.prefix)}.*`);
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
}), Nd = /* @__PURE__ */ L("$ZodCheckEndsWith", (e, t) => {
  pe.init(e, t);
  const n = new RegExp(`.*${Gn(t.suffix)}$`);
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
}), Zd = /* @__PURE__ */ L("$ZodCheckOverwrite", (e, t) => {
  pe.init(e, t), e._zod.check = (n) => {
    n.value = t.tx(n.value);
  };
});
class Dd {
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
const Fd = {
  major: 4,
  minor: 6,
  patch: 7
}, Ot = /* @__PURE__ */ L("$ZodType", (e, t) => {
  var n;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Fd;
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
      let h = De(a), u;
      for (const d of l) {
        if (d._zod.def.when) {
          if (wu(a) || !d._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = d._zod.check(a);
        if (p instanceof Promise && c?.async === !1)
          throw new Mn();
        if (u || p instanceof Promise)
          u = (u ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (ai(a.issues, f, e), h || (h = De(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          ai(a.issues, f, e), h || (h = De(a, f));
        }
      }
      return u ? u.then(() => a) : a;
    }, r = (a, l, c) => {
      if (De(a))
        return a.aborted = !0, a;
      const h = i(l, o, c);
      if (h instanceof Promise) {
        if (c.async === !1)
          throw new Mn();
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
          throw new Mn();
        return c.then((h) => i(h, o, l));
      }
      return i(c, o, l);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Rl(this, "~standard", Fl(this));
  },
  set "~standard"(e) {
    cn(this, "~standard", e);
  }
}), Dl = (e, t) => e.issues.length ? { issues: e.issues.map((n) => ln(n, t, Ne())) } : { value: e.value };
async function Wd(e, t) {
  const n = { async: !0 };
  return Dl(await e._zod.run({ value: t, issues: [] }, n), n);
}
function Fl(e) {
  return {
    validate: (t) => {
      const n = { async: !1 };
      try {
        const s = e._zod.run({ value: t, issues: [] }, n);
        if (!(s instanceof Promise))
          return Dl(s, n);
      } catch {
      }
      return Wd(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const qi = /* @__PURE__ */ L("$ZodString", (e, t) => {
  Ot.init(e, t), e._zod.pattern = t.pattern ?? kd, e._zod.parse = (n, s) => {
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
}), Tt = /* @__PURE__ */ L("$ZodStringFormat", (e, t) => {
  _o.init(e, t), qi.init(e, t);
}), Gd = /* @__PURE__ */ L("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = rd), Tt.init(e, t);
}), Hd = /* @__PURE__ */ L("$ZodUUID", (e, t) => {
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
    t.pattern ?? (t.pattern = kr(s));
  } else
    t.pattern ?? (t.pattern = kr());
  Tt.init(e, t);
}), Bd = /* @__PURE__ */ L("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = ad), Tt.init(e, t);
}), Wl = 1, to = 2;
function Gl(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function Ud(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? Gl(e) || to : Vd(e, t);
}
function Vd(e, t) {
  if (!t.normalize && t.protocol?.source === gd.source && !/^https?:\/\//i.test(e))
    return Wl;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(e) ?? to;
    }
    return new URL(e);
  } catch {
    return to;
  }
}
const qd = /[\t\n\r]/g;
function $r(e) {
  return e.replace(qd, "");
}
function Xd(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function Yd(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const Kd = /* @__PURE__ */ L("$ZodURL", (e, t) => {
  Tt.init(e, t), e._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Ud(s, t);
      if (o === Wl) {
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
      if (o === to) {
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
        n.value = $r(s);
        return;
      }
      t.hostname && !Xd(o, t.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !Yd(o, t.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), n.value = t.normalize ? o.href : $r(s);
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
}), Jd = /* @__PURE__ */ L("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = cd()), Tt.init(e, t);
}), Qd = /* @__PURE__ */ L("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? sd : od(t.length)), Tt.init(e, t);
}), tf = /* @__PURE__ */ L("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = Ju), Tt.init(e, t);
}), ef = /* @__PURE__ */ L("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = Qu), Tt.init(e, t);
}), nf = /* @__PURE__ */ L("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = td), Tt.init(e, t);
}), sf = /* @__PURE__ */ L("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = ed), Tt.init(e, t);
}), of = /* @__PURE__ */ L("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = nd), Tt.init(e, t);
}), rf = /* @__PURE__ */ L("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = xd(t)), Tt.init(e, t);
}), af = /* @__PURE__ */ L("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = yd), Tt.init(e, t);
}), lf = /* @__PURE__ */ L("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = wd(t)), Tt.init(e, t);
}), cf = /* @__PURE__ */ L("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = id), Tt.init(e, t);
}), hf = /* @__PURE__ */ L("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = hd), Tt.init(e, t);
}), uf = /^[0-9a-fA-F:.]+$/;
function Hl(e) {
  return uf.test(e) ? Gl(`http://[${e}]`) : !1;
}
const df = /* @__PURE__ */ L("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = ud), Tt.init(e, t), e._zod.check = (n) => {
    Hl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), ff = /* @__PURE__ */ L("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = dd), Tt.init(e, t);
});
function pf(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [n, s] = t;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : Hl(n);
}
const mf = /* @__PURE__ */ L("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = fd), Tt.init(e, t), e._zod.check = (n) => {
    pf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
});
function Bl(e) {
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
const Ul = /^[0-9a-zA-Z+/]*={0,2}$/, gf = /* @__PURE__ */ L("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = Ul), Tt.init(e, t), e._zod.check = (n) => {
    Bl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Xi = /^[A-Za-z0-9_-]*$/;
function bf(e) {
  if (!Xi.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return Bl(n);
}
const vf = /* @__PURE__ */ L("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = Xi), Tt.init(e, t), e._zod.check = (n) => {
    bf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), yf = /* @__PURE__ */ L("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = bd), Tt.init(e, t);
});
function wf(e, t = null) {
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
const xf = /* @__PURE__ */ L("$ZodJWT", (e, t) => {
  Tt.init(e, t), e._zod.check = (n) => {
    wf(n.value, t.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Vl = /* @__PURE__ */ L("$ZodNumber", (e, t) => {
  Ot.init(e, t), e._zod.pattern = Ui, e._zod.parse = (n, s) => {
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
}), kf = /* @__PURE__ */ L("$ZodNumberFormat", (e, t) => {
  Od.init(e, t), Vl.init(e, t);
}), $f = /* @__PURE__ */ L("$ZodBoolean", (e, t) => {
  Ot.init(e, t), e._zod.pattern = Md, e._zod.parse = (n, s) => {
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
}), Mf = /* @__PURE__ */ L("$ZodNull", (e, t) => {
  Ot.init(e, t), e._zod.pattern = Sd, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), Sf = /* @__PURE__ */ L("$ZodUnknown", (e, t) => {
  Ot.init(e, t), e._zod.parse = (n) => n;
}), _f = /* @__PURE__ */ L("$ZodNever", (e, t) => {
  Ot.init(e, t), e._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: e
  }), n);
});
function Ef(e, t) {
  const n = vr(e._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((i) => i[0])), o = e._zod.parse;
  e._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > s && !r?.skipChecks && r?.direction !== "backward") {
      for (const [l, c] of vr(e._zod.def.checks))
        if (a > l && c._zod.def.when(i)) {
          const h = i.issues.length;
          return c._zod.check(i), i.issues[h].continue = !1, ai(i.issues, h, e), i;
        }
    }
    return o(i, r);
  };
}
const zf = (e) => Array.isArray(e) ? e.length : -1;
function Mr(e, t, n) {
  e.issues.length && t.issues.push(...Ln(n, e.issues)), t.value[n] = e.value;
}
const Of = /* @__PURE__ */ L("$ZodArray", (e, t) => {
  Ot.init(e, t);
  const n = Oe.memoizer;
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
        r.push(h.then((u) => Mr(u, s, l)));
      else if (Mr(h, s, l), a && h.issues.length !== 0 && De(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  }, Ef(e, zf);
});
function eo(e, t, n, s, o, i) {
  const r = n in s, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...Ln(n, e.issues));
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
const Tf = [];
function ql(e) {
  const t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), s = n.length ? n : Tf, o = s.length ? [...t, ...s] : t;
  for (const r of o)
    if (!e.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = du(e.shape);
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
function Xl(e, t, n, s, o, i, r) {
  const a = [], l = o.keySet, c = o.catchall._zod, h = c.def.type, u = c.optin, d = c.optout;
  let f = 0;
  for (const p in t) {
    if (r && n.issues.length !== f) {
      if (De(n, f))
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
    const m = c.run({ value: t[p], issues: [] }, s);
    m instanceof Promise ? e.push(m.then((g) => eo(g, n, p, t, u, d))) : eo(m, n, p, t, u, d);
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
const Pf = /* @__PURE__ */ L("$ZodObject", (e, t) => {
  Ot.init(e, t);
  const n = Object.getOwnPropertyDescriptor(t, "shape"), s = n?.get ? n.get.raw : t.shape ?? {};
  if (s) {
    const c = () => {
      const h = { ...s };
      return Object.defineProperty(t, "shape", { value: h }), c.raw = h, h;
    };
    c.raw = s, Object.defineProperty(t, "shape", { get: c });
  }
  const o = Ni(() => ql(t));
  $t(e, "propValues", (c) => {
    const h = c.def.shape, u = {};
    for (const d in h) {
      const f = h[d]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(u, d) || fn(u, d, /* @__PURE__ */ new Set());
        for (const p of f.values)
          u[d].add(p);
        f.optin !== void 0 && u[d].add(void 0);
      }
    }
    return u;
  });
  const i = Js, r = t.catchall;
  let a;
  const l = Oe.memoizer;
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
    let m = c.issues.length;
    for (const g of a.allKeys) {
      if (p && c.issues.length !== m) {
        if (De(c, m))
          break;
        m = c.issues.length;
      }
      if (g === "__proto__")
        continue;
      const b = f[g], k = b._zod.optin, x = b._zod.optout, v = b._zod.run({ value: u[g], issues: [] }, h);
      v instanceof Promise ? d.push(v.then((w) => eo(w, c, g, u, k, x))) : eo(v, c, g, u, k, x);
    }
    return r ? Xl(d, u, c, h, o.value, e, p === !0) : d.length ? Promise.all(d).then(() => c) : c;
  };
}), Af = /* @__PURE__ */ L("$ZodObjectJIT", (e, t) => {
  Pf.init(e, t);
  const n = e._zod.parse, s = Ni(() => ql(t)), o = Oe.memoizer, i = (f) => {
    const p = s.value, m = p.symbolKeys, g = new Dd(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: m }), b = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, k = (w, S) => `
          let ${w}_ab = false;
          for (let i = 0; i < ${w}.issues.length; i++) {
            const iss = ${w}.issues[i];
            iss.path = iss.path ? [${S}, ...iss.path] : [${S}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${w}_ab = true;
          }
          if (${w}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    g.write("const input = payload.value;");
    const x = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const w of p.allKeys)
      x[w] = `key_${v++}`;
    g.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const S = x[w], O = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : lu(w), M = `${O} in input`, P = f[w], _ = P?._zod?.optin, A = _ !== void 0, R = P?._zod?.optout === "optional";
      if (g.write(`const ${S} = ${b(O)};`), A && R) {
        const G = _ === "optional" ? `${S}_present` : `${S}.value !== undefined || ${S}_present`;
        g.write(`
        const ${S}_present = ${M};
        if (!${S}.issues.length || ${S}_present) {
          if (${S}.issues.length) {${k(S, O)}
          }

          if (${G}) {
            newResult[${O}] = ${S}.value;
          }
        }

      `);
      } else A ? (g.write(`
        if (${S}.issues.length) {${k(S, O)}
        }
      `), _ === "defaulted" ? g.write(`newResult[${O}] = ${S}.value;`) : g.write(`
        if (${S}.value !== undefined || ${M}) {
          newResult[${O}] = ${S}.value;
        }
      `)) : g.write(`
        const ${S}_present = ${M};
        if (${S}.issues.length) {${k(S, O)}
        }
        if (!${S}_present && !${S}.issues.length) {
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

        if (${S}_present) {
          newResult[${O}] = ${S}.value;
        }

      `);
    }
    return g.write("payload.value = newResult;"), g.write("return payload;"), g.compile();
  };
  let r;
  const a = Js, l = !Oe.jitless, h = l && hu.value, u = t.catchall;
  let d;
  e._zod.parse = (f, p) => {
    d ?? (d = s.value);
    const m = f.value;
    return a(m) ? l && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), u ? Xl([], m, f, p, d, e, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: e
    }), f);
  };
});
function Sr(e, t, n, s) {
  for (const i of e)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = e.filter((i) => !De(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: n,
    errors: e.map((i) => i.issues.map((r) => ln(r, s, Ne())))
  }), t);
}
const Rf = /* @__PURE__ */ L("$ZodUnion", (e, t) => {
  Ot.init(e, t), $t(e, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), $t(e, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), $t(e, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), $t(e, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => Zi(i.source)).join("|")})$`);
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
    return i ? Promise.all(r).then((a) => Sr(a, s, e, o)) : Sr(r, s, e, o);
  };
}), If = /* @__PURE__ */ L("$ZodIntersection", (e, t) => {
  Ot.init(e, t), e._zod.parse = (n, s) => {
    const o = n.value, i = t.left._zod.run({ value: o, issues: [] }, s), r = t.right._zod.run({ value: o, issues: [] }, s);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([l, c]) => _r(n, l, c)) : _r(n, i, r);
  };
});
function ci(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (Wn(e) && Wn(t)) {
    const n = Object.keys(t), s = Object.keys(e).filter((i) => n.indexOf(i) !== -1), o = { ...e, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const i of s) {
      if (i === "__proto__")
        continue;
      const r = ci(e[i], t[i]);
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
      const o = e[s], i = t[s], r = ci(o, i);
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
function _r(e, t, n) {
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
  const l = ci(t.value, n.value);
  if (!l.valid) {
    if (De(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
  }
  return e.value = l.data, e;
}
const Cf = /* @__PURE__ */ L("$ZodRecord", (e, t) => {
  Ot.init(e, t);
  const n = Oe.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const i = s.value;
    if (!Wn(i))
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
              issues: u.issues.map((p) => ln(p, o, Ne())),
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
            p.issues.length && s.issues.push(...Ln(h, p.issues)), s.value[d] = p.value;
          })) : (f.issues.length && s.issues.push(...Ln(h, f.issues)), s.value[d] = f.value);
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
        if (typeof c == "string" && Ui.test(c) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(c), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? s.value[c] = i[c] : a ? (l = l ?? [], l.push(c)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => ln(p, o, Ne())),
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
          p.issues.length && s.issues.push(...Ln(c, p.issues)), s.value[d] = p.value;
        })) : (f.issues.length && s.issues.push(...Ln(c, f.issues)), s.value[d] = f.value);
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
}), jf = /* @__PURE__ */ L("$ZodEnum", (e, t) => {
  Ot.init(e, t);
  const n = ii(t.entries), s = new Set(n);
  e._zod.values = s, $t(e, "pattern", (o) => {
    const i = ii(o.def.entries).filter((r) => uu.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => Gn(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, i) => {
    const r = o.value;
    return s.has(r) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: r,
      inst: e
    }), o;
  };
}), Lf = /* @__PURE__ */ L("$ZodLiteral", (e, t) => {
  Ot.init(e, t);
  const n = new Set(t.values);
  e._zod.values = n, $t(e, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? Gn(i) : i ? Gn(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (s, o) => {
    const i = s.value;
    return n.has(i) || s.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: e
    }), s;
  };
}), Nf = /* @__PURE__ */ L("$ZodTransform", (e, t) => {
  Ot.init(e, t), e._zod.optin = "optional", Oe.memoizer?.guard(e), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Cl(e.constructor.name);
    const o = t.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (n.value = r, n));
    if (o instanceof Promise)
      throw new Mn();
    return n.value = o, n;
  };
});
function Er(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const Yl = /* @__PURE__ */ L("$ZodOptional", (e, t) => {
  Ot.init(e, t), $t(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", $t(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), $t(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Zi(s.source)})?$`) : void 0;
  }), e._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return n;
      const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((i) => Er(n, i)) : Er(n, o);
    }
    return t.innerType._zod.run(n, s);
  };
}), Zf = /* @__PURE__ */ L("$ZodExactOptional", (e, t) => {
  Yl.init(e, t), $t(e, "values", (n) => n.def.innerType._zod.values), $t(e, "pattern", (n) => n.def.innerType._zod.pattern), e._zod.parse = (n, s) => t.innerType._zod.run(n, s);
}), Df = /* @__PURE__ */ L("$ZodNullable", (e, t) => {
  Ot.init(e, t), $t(e, "optin", (n) => n.def.innerType._zod.optin), $t(e, "optout", (n) => n.def.innerType._zod.optout), $t(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Zi(s.source)}|null)$`) : void 0;
  }), $t(e, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), e._zod.parse = (n, s) => n.value === null ? n : t.innerType._zod.run(n, s);
}), Ff = /* @__PURE__ */ L("$ZodDefault", (e, t) => {
  Ot.init(e, t), e._zod.optin = "defaulted", $t(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = t.defaultValue, n;
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => zr(i, t)) : zr(o, t);
  };
});
function zr(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const Wf = /* @__PURE__ */ L("$ZodPrefault", (e, t) => {
  Ot.init(e, t), e._zod.optin = "defaulted", $t(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = t.defaultValue), t.innerType._zod.run(n, s));
}), Gf = /* @__PURE__ */ L("$ZodNonOptional", (e, t) => {
  Ot.init(e, t), $t(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (n, s) => {
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Or(i, e)) : Or(o, e);
  };
});
function Or(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function Tr(e, t, n, s) {
  return t.issues.length ? (e.value = n.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => ln(o, s, Ne()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const Hf = /* @__PURE__ */ L("$ZodCatch", (e, t) => {
  Ot.init(e, t), $t(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), $t(e, "optout", (n) => n.def.innerType._zod.optout), $t(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((i) => Tr(n, i, t, s)) : Tr(n, o, t, s);
  };
}), Bf = /* @__PURE__ */ L("$ZodPipe", (e, t) => {
  Ot.init(e, t), $t(e, "values", (n) => n.def.in._zod.values), $t(e, "optin", (n) => n.def.in._zod.optin), $t(e, "optout", (n) => n.def.out._zod.optout), $t(e, "propValues", (n) => n.def.in._zod.propValues), e._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const i = t.out._zod.run(n, s);
      return i instanceof Promise ? i.then((r) => ks(r, t.in, s)) : ks(i, t.in, s);
    }
    const o = t.in._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => ks(i, t.out, s)) : ks(o, t.out, s);
  };
});
function ks(e, t, n) {
  return e.issues.some((s) => s.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, n);
}
const Uf = /* @__PURE__ */ L("$ZodReadonly", (e, t) => {
  Ot.init(e, t), $t(e, "propValues", (n) => n.def.innerType._zod.propValues), $t(e, "values", (n) => n.def.innerType._zod.values), $t(e, "optin", (n) => n.def.innerType?._zod?.optin), $t(e, "optout", (n) => n.def.innerType?._zod?.optout), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(Pr) : Pr(o);
  };
});
function Pr(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const Vf = /* @__PURE__ */ L("$ZodCustom", (e, t) => {
  pe.init(e, t), Ot.init(e, t), e._zod.parse = (n, s) => n, e._zod.check = (n) => {
    const s = n.value, o = t.fn(s);
    if (o instanceof Promise)
      return o.then((i) => Ar(i, n, s, e));
    Ar(o, n, s, e);
  };
});
function Ar(e, t, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), t.issues.push(fs(o));
  }
}
class qf extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const hi = "~memo", Rr = [];
function Kl(e) {
  return e !== null && typeof e == "object";
}
function Wo(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const Jl = /* @__PURE__ */ new WeakMap(), is = 0, Ds = 1, ls = 2;
function Fs(e, t, n) {
  const s = Jl.get(e);
  if (s !== void 0)
    return s ? ls : is;
  if (t.has(e))
    return ls;
  t.add(e);
  let o = is;
  const i = (h) => {
    if (o !== ls && h?._zod) {
      const u = Fs(h, t);
      u > o && (o = u);
    }
  }, r = (h, u) => {
    let d = is;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Ds : p.value?._zod ? Fs(p.value, t) : is;
      m > d && (d = m);
    }
    return d;
  }, a = (h) => {
    h > o && (o = h);
  }, l = e._zod.def;
  switch (l.type) {
    case "object": {
      const h = Sl(l);
      a(h ? r(h) : Ds), i(l.catchall);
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
      a(h ? Fs(h, t) : Ds);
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
  return t.delete(e), Xf(e, o);
}
function Xf(e, t) {
  return t !== Ds && Jl.set(e, t === ls), t;
}
function Yf(e, t) {
  let n = e.buckets.get(t);
  return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
let $s;
const Ms = [], Kf = {
  alloc(e, t, n) {
    const s = $s;
    if (!s)
      return n;
    $s = void 0;
    const o = { value: n, issues: null };
    return s.set(t.value, o), Ms.push(o), n;
  },
  guard(e) {
    var t;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const n = e._zod.parse, s = (o, i) => {
        if (i.direction !== "backward" && Qf(i, o.value))
          throw new qf();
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
          const b = Fs(e, /* @__PURE__ */ new Set());
          if (b === is)
            return e._zod.parse = r, e._zod.run === a && (e._zod.run = r), r(l, c);
          b === ls || s ? n = !0 : s = !0;
        }
        const h = l.value;
        if (!Kl(h))
          return r(l, c);
        let u = c[hi];
        u || (u = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, c[hi] = u);
        let d;
        o === c ? d = i : (d = Yf(u, e), o = c, i = d);
        const f = d.get(h);
        if (f)
          return l.value = f.value, f.issues ? f.issues.length && l.issues.push(...Wo(f.issues)) : (l.memo = !0, u.backEdges ?? (u.backEdges = /* @__PURE__ */ new WeakSet()), u.backEdges.add(f.value)), l;
        $s = d;
        const p = Ms.length, m = r(l, c);
        $s = void 0;
        const g = Ms.length > p ? Ms.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (g && (g.issues = b.issues.length ? Wo(b.issues) : Rr), b)) : (g && (g.issues = m.issues.length ? Wo(m.issues) : Rr), m);
      };
      e._zod.parse = a, e._zod.run === r && (e._zod.run = a);
    });
  }
};
function Jf() {
  return Kf;
}
function Qf(e, t) {
  const n = e[hi]?.backEdges;
  return n !== void 0 && Kl(t) && n.has(t);
}
const tp = () => {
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
        const r = o(i.expected), a = ku(i.input), l = o(a, i.input);
        return `Invalid input: expected ${r}, received ${l}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${Tl(i.values[0])}` : `Invalid option: expected one of ${gr(i.values, "|")}`;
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
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${gr(i.keys, ", ")}`;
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
function ep() {
  return {
    localeError: tp()
  };
}
var Ir;
class np {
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
function sp() {
  return new np();
}
(Ir = globalThis).__zod_globalRegistry ?? (Ir.__zod_globalRegistry = sp());
const rs = globalThis.__zod_globalRegistry;
function Ql(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function op(e, t) {
  return new e(Ql({ type: "string", ...rt(t) }));
}
// @__NO_SIDE_EFFECTS__
function ip(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function rp(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ap(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function lp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function cp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function hp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function up(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function dp(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function fp(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function pp(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function mp(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function gp(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function bp(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function vp(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yp(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wp(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xp(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kp(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function $p(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Mp(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Sp(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _p(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ep(e, t) {
  return new e({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function zp(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Op(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Tp(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Pp(e, t) {
  return new e(Ql({ type: "number", checks: [], ...rt(t) }));
}
// @__NO_SIDE_EFFECTS__
function Ap(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rp(e, t) {
  return new e({
    type: "boolean",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ip(e, t) {
  return new e({
    type: "null",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Cp(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function jp(e, t) {
  return new e({
    type: "never",
    ...rt(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Cr(e, t) {
  return new Nl({
    check: "less_than",
    ...rt(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Go(e, t) {
  return new Nl({
    check: "less_than",
    ...rt(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function jr(e, t) {
  return new Zl({
    check: "greater_than",
    ...rt(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ho(e, t) {
  return new Zl({
    check: "greater_than",
    ...rt(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Lr(e, t) {
  return new zd({
    check: "multiple_of",
    ...rt(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function tc(e, t) {
  return new Td({
    check: "max_length",
    ...rt(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function no(e, t) {
  return new Pd({
    check: "min_length",
    ...rt(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function ec(e, t) {
  return new Ad({
    check: "length_equals",
    ...rt(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function Lp(e, t) {
  return new Rd({
    check: "string_format",
    format: "regex",
    ...rt(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function Np(e) {
  return new Id({
    check: "string_format",
    format: "lowercase",
    ...rt(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Zp(e) {
  return new Cd({
    check: "string_format",
    format: "uppercase",
    ...rt(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Dp(e, t) {
  return new jd({
    check: "string_format",
    format: "includes",
    ...rt(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function Fp(e, t) {
  return new Ld({
    check: "string_format",
    format: "starts_with",
    ...rt(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Wp(e, t) {
  return new Nd({
    check: "string_format",
    format: "ends_with",
    ...rt(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function qn(e) {
  return new Zd({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function Gp(e) {
  return /* @__PURE__ */ qn((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function Hp() {
  return /* @__PURE__ */ qn((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function Bp() {
  return /* @__PURE__ */ qn((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Up() {
  return /* @__PURE__ */ qn((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Vp() {
  return /* @__PURE__ */ qn((e) => cu(e));
}
// @__NO_SIDE_EFFECTS__
function qp(e, t, n) {
  return new e({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...rt(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Xp(e, t, n) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...rt(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Yp(e, t) {
  const n = /* @__PURE__ */ Kp((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(fs(o, s.value, n._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = s.value), i.inst ?? (i.inst = n), i.continue ?? (i.continue = !n._zod.def.abort), s.issues.push(fs(i));
    }
  }, e(s.value, s)), t);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Kp(e, t) {
  const n = new pe({
    check: "custom",
    ...rt(t)
  });
  return n._zod.check = e, n;
}
function cs(e, ...t) {
  for (const n of t)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && fn(e, s, n[s]);
  return e;
}
function nc(e) {
  let t = e?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: e.processors ?? {},
    metadataRegistry: e?.metadata ?? rs,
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
function hn(e, t, n, s, o) {
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: s.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(n, i), !0;
}
function Gt(e, t, n = { path: [], schemaPath: [] }) {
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
    u && (r.ref || (r.ref = u), Gt(u, t, h), t.seen.get(u).isParent = !0);
  }
  const l = t.metadataRegistry.get(e);
  return l && cs(r.schema, l), t.io === "input" && he(e) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((s = r.schema).default ?? (s.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(e).schema;
}
function Nr(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function sc(e, t) {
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
      return r[1].defId = f, { defId: f, ref: `${d("__shared")}#/${a}/${Nr(f)}` };
    }
    const l = "#", c = `${l}/${a}/`;
    if (r[1] === n && !r[1].schema.id)
      return { ref: l };
    const h = r[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: c + Nr(h) };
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
function oc(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const n = [];
  for (const s of t) {
    if (!s || typeof s != "object")
      return;
    oc(s);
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
const ic = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Zr = ["oneOf", "anyOf"];
function Dr(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function ui(e) {
  const t = [];
  for (const i of e) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!ic.has(r))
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
        const h = c.properties?.[r] ?? Dr(c);
        h != null && (a.some((u) => JSON.stringify(u) === JSON.stringify(h)) || a.push(h));
      }
      const l = a.length === 1 ? a[0] : ui(a) ?? { allOf: a };
      fn(n, r, l);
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
      const a = Dr(r);
      a && !i.some((l) => JSON.stringify(l) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function Jp(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of ic)
    if (o in e)
      return;
  const n = t.filter((o) => Zr.some((i) => Array.isArray(o[i])));
  let s = null;
  if (!n.length)
    s = ui(t);
  else {
    const o = n[0], i = Zr.find((l) => Array.isArray(o[l]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((l) => l !== o), a = o[i].map((l) => ui([...r, l]));
    if (a.some((l) => !l))
      return;
    s = { [i]: a };
  }
  s && (delete e.allOf, cs(e, s));
}
function rc(e, t) {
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
      if (p.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (c.allOf = c.allOf ?? [], c.allOf.push(p)) : cs(c, p), cs(c, h), a._zod.parent === u)
        for (const g in c)
          g === "$ref" || g === "allOf" || g in h || delete c[g];
      if (p.$ref && f.def)
        for (const g in c)
          g === "$ref" || g === "allOf" || g in f.def && JSON.stringify(c[g]) === JSON.stringify(f.def[g]) && delete c[g];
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
        oc(a[1].def ?? a[1].schema);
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
          Jp(c);
    }
  }
  const o = {};
  if (e.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
    const a = e.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = e.external.uri(a);
  }
  cs(o, n.defId ? n.schema : n.def ?? n.schema);
  const i = e.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const l = a[1];
      l.def && l.defId && (l.def.id === l.defId && delete l.def.id, fn(r, l.defId, l.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(r).length > 0 && (e.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: so(t, "input", e.processors),
          output: so(t, "output", e.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function he(e, t) {
  const n = t ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(e))
    return !1;
  n.seen.add(e);
  const s = e._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return he(s.element, n);
  if (s.type === "set")
    return he(s.valueType, n);
  if (s.type === "lazy")
    return he(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return he(s.innerType, n);
  if (s.type === "intersection")
    return he(s.left, n) || he(s.right, n);
  if (s.type === "record" || s.type === "map")
    return he(s.keyType, n) || he(s.valueType, n);
  if (s.type === "pipe")
    return e._zod.traits.has("$ZodCodec") ? !0 : he(s.in, n) || he(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (he(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (he(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (he(o, n))
        return !0;
    return !!(s.rest && he(s.rest, n));
  }
  return !1;
}
const Qp = (e, t = {}) => (n) => {
  const s = nc({ ...n, processors: t });
  return Gt(e, s), sc(s, e), rc(s, e);
}, so = (e, t, n = {}) => (s) => {
  const { libraryOptions: o, target: i } = s ?? {}, r = nc({ ...o ?? {}, target: i, io: t, processors: n });
  return Gt(e, r), sc(r, e), rc(r, e);
}, Hn = (e, t, n) => {
  (e[t] === void 0 || n > e[t]) && (e[t] = n);
}, Bn = (e, t, n) => {
  (e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Fr = (e, t) => {
  Hn(e, "minimum", t), Bn(e, "maximum", t);
}, ac = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, lc = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, cc = (e, t) => {
  e.mime = e.mime ? e.mime.filter((n) => t.includes(n)) : [...t];
}, hc = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Wr = (e, t) => Hn(e, "minimum", t.minimum), Gr = (e, t) => Bn(e, "maximum", t.maximum), Hr = (e) => (t, n) => {
  hc(t, n.format);
  const [s, o] = e[n.format];
  Hn(t, "minimum", s), Bn(t, "maximum", o);
}, tm = {
  greater_than: (e, t) => Hn(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => Bn(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => ac(e, t.value),
  number_format: Hr(Pl),
  bigint_format: Hr(fu),
  min_length: Wr,
  max_length: Gr,
  length_equals: (e, t) => Fr(e, t.length),
  min_size: Wr,
  max_size: Gr,
  size_equals: (e, t) => Fr(e, t.size),
  string_format: (e, t) => {
    hc(e, t.format), t.pattern && lc(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => cc(e, t.mime)
};
function ze(e) {
  const t = {}, n = e._zod.def, s = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
  for (const i of s)
    tm[i._zod.def.check]?.(t, i._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && Hn(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Hn(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Bn(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Bn(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && ac(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && cc(t, o.mime);
  for (const i of o.patterns ?? [])
    lc(t, i);
  return t;
}
const em = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, nm = /* @__PURE__ */ new Map([
  [Ul, pd],
  [Xi, md]
]), uc = (e) => nm.get(e) ?? e, sm = (e, t, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: l, contentEncoding: c, laxFormat: h } = ze(e);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = em[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), c && (o.contentEncoding = c), l && l.size > 0) {
    const u = [...l].map(uc);
    u.length === 1 ? o.pattern = u[0].source : u.length > 1 && (o.allOf = [
      ...u.map((d) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: d.source
      }))
    ]);
  }
}, om = (e, t, n, s) => {
  const o = n, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: l, exclusiveMinimum: c, isInt: h } = ze(e);
  o.type = h ? "integer" : "number";
  const u = typeof c == "number" && c >= (i ?? Number.NEGATIVE_INFINITY), d = typeof l == "number" && l <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (u ? f ? (o.minimum = c, o.exclusiveMinimum = !0) : o.exclusiveMinimum = c : typeof i == "number" && (o.minimum = i), d ? f ? (o.maximum = l, o.exclusiveMaximum = !0) : o.exclusiveMaximum = l : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : hn(e, t, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...g] = p;
    m !== void 0 && (o.multipleOf = m), g.length && (o.allOf = [...o.allOf ?? [], ...g.map((b) => ({ multipleOf: b }))]);
  }
}, im = (e, t, n, s) => {
  n.type = "boolean";
}, rm = (e, t, n, s) => {
  t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, am = (e, t, n, s) => {
  n.not = {};
}, lm = (e, t, n, s) => {
}, cm = (e, t, n, s) => {
  const o = e._zod.def, i = ii(o.entries);
  if (i.length === 0) {
    n.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), n.enum = i;
}, hm = (e, t, n, s) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if (hn(e, t, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if (hn(e, t, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    n.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? n.enum = [r] : n.const = r;
  } else
    i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), i.every((r) => typeof r == "boolean") && (n.type = "boolean"), i.every((r) => r === null) && (n.type = "null"), n.enum = i;
}, um = (e, t, n, s) => {
  hn(e, t, n, s, "Custom types cannot be represented in JSON Schema");
}, dm = (e, t, n, s) => {
  hn(e, t, n, s, "Transforms cannot be represented in JSON Schema");
}, fm = (e, t, n, s) => {
  const o = n, i = e._zod.def, { minimum: r, maximum: a } = ze(e);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Gt(i.element, t, {
    ...s,
    path: [...s.path, "items"]
  });
};
function oo(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? oo(t.out) : t.type === "catch" ? oo(t.innerType) : e._zod.optin;
}
const pm = (e, t, n, s) => {
  const o = n, i = e._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && hn(e, t, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const c in r)
    fn(o.properties, c, Gt(r[c], t, {
      ...s,
      path: [...s.path, "properties", c]
    }));
  const l = [];
  for (const c of Object.keys(r)) {
    const h = i.shape[c];
    (t.io === "input" ? oo(h) === void 0 : h._zod.optout === void 0) && l.push(c);
  }
  l.length > 0 && (o.required = l), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = Gt(i.catchall, t, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, mm = (e, t, n, s) => {
  const o = e._zod.def, i = o.inclusive === !1, r = o.options.map((a, l) => Gt(a, t, {
    ...s,
    path: [...s.path, i ? "oneOf" : "anyOf", l]
  }));
  i ? n.oneOf = r : n.anyOf = r;
}, gm = (e, t, n, s) => {
  const o = e._zod.def, i = Gt(o.left, t, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), r = Gt(o.right, t, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (c) => "allOf" in c && Object.keys(c).length === 1, l = [
    ...a(i) ? i.allOf : [i],
    ...a(r) ? r.allOf : [r]
  ];
  n.allOf = l, t.intersections.push(l);
};
function di(e, t, n) {
  if (t.$ref) {
    if (n.has(t))
      return t;
    n.add(t);
    const p = e.get(t)?.def;
    if (!p)
      return t;
    const m = di(e, p, n);
    return m === p ? t : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = t[p];
    if (!Array.isArray(m))
      continue;
    const g = m.map((b) => di(e, b, n));
    g.some((b, k) => b !== m[k]) && (t = { ...t, [p]: g });
  }
  const s = Array.isArray(t.type) ? t.type : [t.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: l, exclusiveMaximum: c, multipleOf: h, format: u, id: d, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (s.includes("number") ? Ui : $d).source)), f;
}
const fi = /* @__PURE__ */ new WeakMap();
function bm(e) {
  const t = /* @__PURE__ */ new Map();
  for (const s of e.seen.values())
    s.def && !t.has(s.schema) && t.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of fi.get(e) ?? []) {
    const o = e.seen.get(s), i = (o?.def ?? o?.schema)?.propertyNames;
    if (!i || i === !0 || n.has(i))
      continue;
    const r = di(t, i, /* @__PURE__ */ new Set());
    r !== i && n.set(i, r);
  }
  if (n.size)
    for (const s of e.seen.values())
      for (const o of [s.schema, s.def]) {
        const i = o && n.get(o.propertyNames);
        i && (o.propertyNames = i);
      }
}
const vm = (e, t, n, s) => {
  const o = n, i = e._zod.def;
  o.type = "object";
  const r = i.keyType, a = ze(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = Gt(i.valueType, t, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const u of a)
      fn(o.patternProperties, uc(u).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = Gt(i.keyType, t, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = fi.get(t);
      h || (h = [], fi.set(t, h), t.deferred.push(() => bm(t))), h.push(e);
    }
    o.additionalProperties = Gt(i.valueType, t, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const l = r._zod.values, c = t.io === "input" && oo(i.valueType) !== void 0;
  if (l && !i.partial && !c) {
    const h = [...l].filter((u) => typeof u == "string" || typeof u == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, ym = (e, t, n, s) => {
  const o = e._zod.def, i = Gt(o.innerType, t, s), r = t.seen.get(e);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, n.nullable = !0) : n.anyOf = [i, { type: "null" }];
}, wm = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Yi = /* @__PURE__ */ Symbol();
function dc(e, t, n, s, o) {
  let i = !1;
  const r = JSON.stringify(e, (a, l) => typeof l != "bigint" ? l : (i = !0, null));
  return i ? (hn(t, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Yi) : JSON.parse(r);
}
const xm = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  const r = dc(o.defaultValue, e, t, n, s);
  r !== Yi && (n.default = r);
}, km = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = dc(o.defaultValue, e, t, n, s);
  r !== Yi && (n._prefault = r);
}, $m = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    hn(e, t, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = r;
}, Mm = (e, t, n, s) => {
  const o = e._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  Gt(r, t, s);
  const a = t.seen.get(e);
  a.ref = r;
}, Sm = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType, n.readOnly = !0;
}, fc = (e, t, n, s) => {
  const o = e._zod.def;
  Gt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Br = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function Ss(e, t, n) {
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
const _m = (e, t) => {
  Cu.init(e, t), e.name = "ZodError";
  const n = Object.getPrototypeOf(e);
  Br.has(n) || (Br.add(n), Ss(n, "format", (s) => (o) => Nu(s, o)), Ss(n, "flatten", (s) => (o) => Lu(s, o)), Ss(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, ri, 2);
  }), Ss(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, ri, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, Se = /* @__PURE__ */ L("ZodError", _m, void 0, {
  Parent: Error
}), Em = /* @__PURE__ */ Wi(Se), zm = /* @__PURE__ */ Gi(Se), Om = /* @__PURE__ */ Hi(Se), Tm = /* @__PURE__ */ Bi(Se), Pm = /* @__PURE__ */ Hu(Se), Am = /* @__PURE__ */ Bu(Se), Rm = /* @__PURE__ */ Uu(Se), Im = /* @__PURE__ */ Vu(Se), Cm = /* @__PURE__ */ qu(Se), jm = /* @__PURE__ */ Xu(Se), Lm = /* @__PURE__ */ Yu(Se), Nm = /* @__PURE__ */ Ku(Se);
function Zm() {
  Oe.localeError || Ne(ep());
}
function Eo() {
  Oe.memoizer || Ne({ memoizer: Jf() });
}
const Pt = /* @__PURE__ */ L("ZodType", (e, t) => (Zm(), Ot.init(e, t), e.def = t, e.type = t.type, e), {
  check(...e) {
    const t = this.def;
    return this.clone(ge(t, {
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
    return pn(this, e, t);
  },
  brand() {
    return this;
  },
  register(e, t) {
    return e.add(this, t), this;
  },
  refine(e, t) {
    return this.check(Cg(e, t));
  },
  superRefine(e, t) {
    return this.check(jg(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ qn(e));
  },
  optional() {
    return Xr(this);
  },
  exactOptional() {
    return kg(this);
  },
  nullable() {
    return Yr(this);
  },
  nullish() {
    return Xr(Yr(this));
  },
  nonoptional(e) {
    return zg(this, e);
  },
  array() {
    return _t(this);
  },
  or(e) {
    return zo([this, e]);
  },
  and(e) {
    return vg(this, e);
  },
  transform(e) {
    return Kr(this, xg(e));
  },
  default(e) {
    return Sg(this, e);
  },
  prefault(e) {
    return Eg(this, e);
  },
  catch(e) {
    return Tg(this, e);
  },
  pipe(e) {
    return Kr(this, e);
  },
  readonly() {
    return Rg(this);
  },
  describe(e) {
    const t = this.clone();
    return rs.add(t, { description: e }), t;
  },
  meta(...e) {
    if (e.length === 0)
      return rs.get(this);
    const t = this.clone();
    return rs.add(t, e[0]), t;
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
    return Rl(this, "~standard", {
      ...Fl(this),
      jsonSchema: {
        input: so(this, "input"),
        output: so(this, "output")
      }
    });
  },
  set "~standard"(e) {
    cn(this, "~standard", e);
  },
  parse: function e(t, n) {
    return Em(this, t, n, { callee: e });
  },
  parseAsync: async function e(t, n) {
    return await zm(this, t, n, { callee: e });
  },
  safeParse(e, t) {
    return Om(this, e, t);
  },
  async safeParseAsync(e, t) {
    return Tm(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    cn(this, "spa", e);
  },
  validate(e, t) {
    return Fu(this, e, t);
  },
  validateAsync(e, t) {
    return Gu(this, e, t);
  },
  encode: function e(t, n) {
    return Pm(this, t, n, { callee: e });
  },
  decode: function e(t, n) {
    return Am(this, t, n, { callee: e });
  },
  encodeAsync: async function e(t, n) {
    return await Rm(this, t, n, { callee: e });
  },
  decodeAsync: async function e(t, n) {
    return await Im(this, t, n, { callee: e });
  },
  safeEncode(e, t) {
    return Cm(this, e, t);
  },
  safeDecode(e, t) {
    return jm(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return Lm(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return Nm(this, e, t);
  },
  toJSONSchema(e) {
    return Qp(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return rs.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), pc = /* @__PURE__ */ L(
  "_ZodString",
  (e, t) => {
    qi.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => sm(e, n, s);
  },
  /* @__PURE__ */ Il({
    format: (e) => ze(e).format ?? null,
    minLength: (e) => ze(e).minimum ?? null,
    maxLength: (e) => ze(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ Lp(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ Dp(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ Fp(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ Wp(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ no(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ tc(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ ec(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ no(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ Np(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ Zp(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ Hp());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ Gp(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Bp());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Up());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Vp());
    }
  })
), Dm = /* @__PURE__ */ L("ZodString", (e, t) => {
  qi.init(e, t), pc.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ ip(Bm, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ up(Vm, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ _p(lg, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ dp(qm, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ rp(Um, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ ap(_s, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ lp(_s, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ cp(_s, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ hp(_s, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ fp(Xm, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ pp(Ym, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ mp(Km, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ gp(Jm, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ $p(ig, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ Mp(rg, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ bp(Qm, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ vp(tg, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ yp(eg, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ wp(ng, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ xp(sg, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ kp(og, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ Sp(ag, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ Ep(Fm, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ zp(Wm, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ Op(Gm, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ Tp(Hm, e));
  }
});
function Vt(e) {
  return /* @__PURE__ */ op(Dm, e);
}
const It = /* @__PURE__ */ L("ZodStringFormat", (e, t) => {
  Tt.init(e, t), pc.init(e, t);
}), Fm = /* @__PURE__ */ L("ZodISODateTime", (e, t) => {
  rf.init(e, t), It.init(e, t);
}), Wm = /* @__PURE__ */ L("ZodISODate", (e, t) => {
  af.init(e, t), It.init(e, t);
}), Gm = /* @__PURE__ */ L("ZodISOTime", (e, t) => {
  lf.init(e, t), It.init(e, t);
}), Hm = /* @__PURE__ */ L("ZodISODuration", (e, t) => {
  cf.init(e, t), It.init(e, t);
}), Bm = /* @__PURE__ */ L("ZodEmail", (e, t) => {
  Bd.init(e, t), It.init(e, t);
}), Um = /* @__PURE__ */ L("ZodGUID", (e, t) => {
  Gd.init(e, t), It.init(e, t);
}), _s = /* @__PURE__ */ L("ZodUUID", (e, t) => {
  Hd.init(e, t), It.init(e, t);
}), Vm = /* @__PURE__ */ L("ZodURL", (e, t) => {
  Kd.init(e, t), It.init(e, t);
}), qm = /* @__PURE__ */ L("ZodEmoji", (e, t) => {
  Jd.init(e, t), It.init(e, t);
}), Xm = /* @__PURE__ */ L("ZodNanoID", (e, t) => {
  Qd.init(e, t), It.init(e, t);
}), Ym = /* @__PURE__ */ L("ZodCUID", (e, t) => {
  tf.init(e, t), It.init(e, t);
}), Km = /* @__PURE__ */ L("ZodCUID2", (e, t) => {
  ef.init(e, t), It.init(e, t);
}), Jm = /* @__PURE__ */ L("ZodULID", (e, t) => {
  nf.init(e, t), It.init(e, t);
}), Qm = /* @__PURE__ */ L("ZodXID", (e, t) => {
  sf.init(e, t), It.init(e, t);
}), tg = /* @__PURE__ */ L("ZodKSUID", (e, t) => {
  of.init(e, t), It.init(e, t);
}), eg = /* @__PURE__ */ L("ZodIPv4", (e, t) => {
  hf.init(e, t), It.init(e, t);
}), ng = /* @__PURE__ */ L("ZodIPv6", (e, t) => {
  df.init(e, t), It.init(e, t);
}), sg = /* @__PURE__ */ L("ZodCIDRv4", (e, t) => {
  ff.init(e, t), It.init(e, t);
}), og = /* @__PURE__ */ L("ZodCIDRv6", (e, t) => {
  mf.init(e, t), It.init(e, t);
}), ig = /* @__PURE__ */ L("ZodBase64", (e, t) => {
  gf.init(e, t), It.init(e, t);
}), rg = /* @__PURE__ */ L("ZodBase64URL", (e, t) => {
  vf.init(e, t), It.init(e, t);
}), ag = /* @__PURE__ */ L("ZodE164", (e, t) => {
  yf.init(e, t), It.init(e, t);
}), lg = /* @__PURE__ */ L("ZodJWT", (e, t) => {
  xf.init(e, t), It.init(e, t);
}), mc = /* @__PURE__ */ L(
  "ZodNumber",
  (e, t) => {
    Vl.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => om(e, n, s, o), e.isFinite = !0;
  },
  /* @__PURE__ */ Il({
    minValue: (e) => {
      const { minimum: t, exclusiveMinimum: n } = ze(e);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (e) => {
      const { maximum: t, exclusiveMaximum: n } = ze(e);
      return Math.min(t ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (e) => {
      const { isInt: t, multipleOf: n } = ze(e);
      return !!t || !!n?.some(Number.isSafeInteger);
    },
    format: (e) => ze(e).format ?? null
  }, {
    gt(e, t) {
      return this.check(/* @__PURE__ */ jr(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ Ho(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ Ho(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ Cr(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ Go(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ Go(e, t));
    },
    int(e) {
      return this.check(Ur(e));
    },
    safe(e) {
      return this.check(Ur(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ jr(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ Ho(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ Cr(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ Go(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ Lr(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ Lr(e, t));
    },
    finite() {
      return this;
    }
  })
);
function Ki(e) {
  return /* @__PURE__ */ Pp(mc, e);
}
const cg = /* @__PURE__ */ L("ZodNumberFormat", (e, t) => {
  kf.init(e, t), mc.init(e, t);
});
function Ur(e) {
  return /* @__PURE__ */ Ap(cg, e);
}
const hg = /* @__PURE__ */ L("ZodBoolean", (e, t) => {
  $f.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => im(e, n, s);
});
function Pn(e) {
  return /* @__PURE__ */ Rp(hg, e);
}
const ug = /* @__PURE__ */ L("ZodNull", (e, t) => {
  Mf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => rm(e, n, s);
});
function dg(e) {
  return /* @__PURE__ */ Ip(ug, e);
}
const fg = /* @__PURE__ */ L("ZodUnknown", (e, t) => {
  Sf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => lm();
});
function ps() {
  return /* @__PURE__ */ Cp(fg);
}
const pg = /* @__PURE__ */ L("ZodNever", (e, t) => {
  _f.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => am(e, n, s);
});
function gc(e) {
  return /* @__PURE__ */ jp(pg, e);
}
const mg = /* @__PURE__ */ L("ZodArray", (e, t) => {
  Eo(), Of.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => fm(e, n, s, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ no(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ no(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ tc(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ ec(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function _t(e, t) {
  return /* @__PURE__ */ qp(mg, e, t);
}
const bc = /* @__PURE__ */ L("ZodObject", (e, t) => {
  Eo(), Af.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => pm(e, n, s, o), Eu(e, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return _e(Object.keys(this._zod.def.shape));
  },
  catchall(e) {
    return this.clone(ge(this._zod.def, { catchall: e }));
  },
  passthrough() {
    return this.clone(ge(this._zod.def, { catchall: ps() }));
  },
  loose() {
    return this.clone(ge(this._zod.def, { catchall: ps() }));
  },
  strict() {
    return this.clone(ge(this._zod.def, { catchall: gc() }));
  },
  strip() {
    return this.clone(ge(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return gu(this, e);
  },
  safeExtend(e) {
    return bu(this, e);
  },
  merge(e) {
    return vu(this, e);
  },
  pick(e) {
    return pu(this, e);
  },
  omit(e) {
    return mu(this, e);
  },
  partial(...e) {
    return br(vc, this, e[0]);
  },
  exactPartial(...e) {
    return br(yc, this, e[0], "exactPartial");
  },
  required(...e) {
    return yu(wc, this, e[0]);
  }
});
function Nt(e, t) {
  return new bc({
    type: "object",
    shape: e,
    catchall: gc(),
    ...rt(t)
  });
}
function Vr(e, t) {
  return new bc({
    type: "object",
    shape: e,
    catchall: ps(),
    ...rt(t)
  });
}
const gg = /* @__PURE__ */ L("ZodUnion", (e, t) => {
  Rf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => mm(e, n, s, o), e.options = t.options;
});
function zo(e, t) {
  return new gg({
    type: "union",
    options: e,
    ...rt(t)
  });
}
const bg = /* @__PURE__ */ L("ZodIntersection", (e, t) => {
  If.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => gm(e, n, s, o);
});
function vg(e, t) {
  return new bg({
    type: "intersection",
    left: e,
    right: t
  });
}
const qr = /* @__PURE__ */ L("ZodRecord", (e, t) => {
  Eo(), Cf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => vm(e, n, s, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function io(e, t, n) {
  return !t || !t._zod ? new qr({
    type: "record",
    keyType: Vt(),
    valueType: e,
    ...rt(t)
  }) : new qr({
    type: "record",
    keyType: e,
    valueType: t,
    ...rt(n)
  });
}
const pi = /* @__PURE__ */ L("ZodEnum", (e, t) => {
  jf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (s, o, i) => cm(e, s, o), e.enum = t.entries, e.options = [...e._zod.values];
  const n = new Set(Object.keys(t.entries));
  e.extract = (s, o) => {
    const i = {};
    for (const r of s)
      if (n.has(r))
        i[r] = t.entries[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new pi({
      ...t,
      checks: [],
      ...rt(o),
      entries: i
    });
  }, e.exclude = (s, o) => {
    const i = { ...t.entries };
    for (const r of s)
      if (n.has(r))
        delete i[r];
      else
        throw new Error(`Key ${r} not found in enum`);
    return new pi({
      ...t,
      checks: [],
      ...rt(o),
      entries: i
    });
  };
});
function _e(e, t) {
  const n = Array.isArray(e) ? Object.fromEntries(e.map((s) => [s, s])) : e;
  return new pi({
    type: "enum",
    entries: n,
    ...rt(t)
  });
}
const yg = /* @__PURE__ */ L("ZodLiteral", (e, t) => {
  Lf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hm(e, n, s, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function Un(e, t) {
  return new yg({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...rt(t)
  });
}
const wg = /* @__PURE__ */ L("ZodTransform", (e, t) => {
  Eo(), Nf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => dm(e, n, s, o), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Cl(e.constructor.name);
    n.addIssue = (i) => {
      if (typeof i == "string")
        n.issues.push(fs(i, n.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = n.value), r.inst ?? (r.inst = e), n.issues.push(fs(r));
      }
    };
    const o = t.transform(n.value, n);
    return o instanceof Promise ? o.then((i) => (n.value = i, n)) : (n.value = o, n);
  };
});
function xg(e) {
  return new wg({
    type: "transform",
    transform: e
  });
}
const vc = /* @__PURE__ */ L("ZodOptional", (e, t) => {
  Yl.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => fc(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Xr(e) {
  return new vc({
    type: "optional",
    innerType: e
  });
}
const yc = /* @__PURE__ */ L("ZodExactOptional", (e, t) => {
  Zf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => fc(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function kg(e) {
  return new yc({
    type: "optional",
    innerType: e
  });
}
const $g = /* @__PURE__ */ L("ZodNullable", (e, t) => {
  Df.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ym(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Yr(e) {
  return new $g({
    type: "nullable",
    innerType: e
  });
}
const Mg = /* @__PURE__ */ L("ZodDefault", (e, t) => {
  Ff.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => xm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function Sg(e, t) {
  return new Mg({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Ol(t);
    }
  });
}
const _g = /* @__PURE__ */ L("ZodPrefault", (e, t) => {
  Wf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => km(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Eg(e, t) {
  return new _g({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Ol(t);
    }
  });
}
const wc = /* @__PURE__ */ L("ZodNonOptional", (e, t) => {
  Gf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => wm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function zg(e, t) {
  return new wc({
    type: "nonoptional",
    innerType: e,
    ...rt(t)
  });
}
const Og = /* @__PURE__ */ L("ZodCatch", (e, t) => {
  Hf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => $m(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function Tg(e, t) {
  return new Og({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : Ou(t)
  });
}
const Pg = /* @__PURE__ */ L("ZodPipe", (e, t) => {
  Bf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Mm(e, n, s, o), e.in = t.in, e.out = t.out;
});
function Kr(e, t) {
  return new Pg({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const Ag = /* @__PURE__ */ L("ZodReadonly", (e, t) => {
  Uf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Sm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Rg(e) {
  return new Ag({
    type: "readonly",
    innerType: e
  });
}
const Ig = /* @__PURE__ */ L("ZodCustom", (e, t) => {
  Vf.init(e, t), Pt.init(e, t), e._zod.processJSONSchema = (n, s, o) => um(e, n, s, o);
});
function Cg(e, t = {}) {
  return /* @__PURE__ */ Xp(Ig, e, t);
}
function jg(e, t) {
  return /* @__PURE__ */ Yp(e, t);
}
const Lg = /^[a-z][a-z0-9-]*$/, mn = ["idle", "active", "busy", "ok", "error", "off"], Ji = ["idle", "active", "error", "off"], He = ["added", "changed", "removed"], Ng = ["added", "changed", "removed", "none"], le = Vt().regex(Lg).describe("Lowercase letters, digits and hyphens, starting with a letter"), de = Vt().min(1).describe("Id of an object in this scene"), ve = (e) => Vt().min(1).max(e), xc = Nt({
  file: Vt().min(1).describe("Path relative to the repository root"),
  line: Ki().int().min(1).optional(),
  symbol: Vt().min(1).optional()
}), kc = io(Vt().min(Y.dataKey.min).max(Y.dataKey.max), zo([Vt().max(Y.valueText.hard), Ki(), Pn()])).meta({ maxProperties: Y.dataEntries.hard }), Zg = _e(He), Te = {
  note: ve(Y.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: _t(xc).max(Y.refEntries.hard).optional(),
  data: kc.optional(),
  change: Zg.optional().describe("What the work did to this object")
}, Pe = ve(Y.label.hard), Oo = ve(Y.sublabel.hard), Dg = Nt({
  status: _e(mn).nullable().optional(),
  badge: ve(Y.badge.hard).nullable().optional(),
  label: Pe.nullable().optional(),
  sublabel: Oo.nullable().optional()
}), Fg = Nt({
  at: de,
  text: ve(Y.calloutText.hard)
}), Wg = {
  say: ve(Y.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ve(Y.part.hard).optional().describe("Starts a chapter with this title"),
  title: ve(Y.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: _t(de).optional(),
  hide: _t(de).optional(),
  set: io(de, Dg).optional(),
  mark: io(de, _e(Ng)).optional(),
  camera: zo([Un("all"), _t(de).min(1)]).optional(),
  focus: _t(de).min(1).optional(),
  pulse: _t(de).optional(),
  callout: _t(Fg).max(Y.calloutsPerStep.hard).optional()
}, Qi = ve(Y.sceneTitle.hard), $c = ve(Y.summary.hard);
function To(e, t, n) {
  const s = Nt({ ...Wg, ...n });
  return Nt({
    version: Un(1).optional(),
    id: le.optional(),
    template: Un(e),
    title: Qi,
    summary: $c.optional(),
    ...t,
    steps: _t(s).min(Y.stepsHard.min).max(Y.stepsHard.max)
  });
}
const Jr = Nt({
  version: Un(1),
  title: Qi,
  scenes: _t(ps()).min(Y.scenesHard.min).max(Y.scenesHard.max)
}), Qr = Vr({
  version: Un(1).optional(),
  id: le.optional(),
  template: Vt(),
  title: Qi,
  summary: $c.optional(),
  steps: _t(
    Vr({
      say: ve(Y.say.hard).optional(),
      part: ve(Y.part.hard).optional(),
      title: ve(Y.stepTitle.hard).optional()
    })
  ).min(Y.stepsHard.min).max(Y.stepsHard.max)
});
function zn(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function ro(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function T(e) {
  return JSON.stringify(e);
}
function yt(e) {
  return e.map(T).join(", ");
}
function xn(e, t, n = `${t}s`) {
  return `${e} ${e === 1 ? t : n}`;
}
function Gg(e, t) {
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
function Hg(e, t) {
  let n, s = 1 / 0;
  const o = e.toLowerCase();
  for (const r of t) {
    const a = Gg(o, r.toLowerCase());
    a < s && (s = a, n = r);
  }
  if (n === void 0) return;
  const i = Math.max(2, Math.ceil(e.length / 3));
  if (s <= i || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function re(e, t) {
  const n = Hg(e, t);
  return n === void 0 ? void 0 : `Did you mean ${T(n)}?`;
}
function Bo(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${T(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function Mc(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!n) return t;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, i = Number(n[4]) - (n[3]?.length ?? 0);
  if (i >= 0) return `${s}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${s}${o.slice(0, r)}.${o.slice(r)}` : `${s}0.${"0".repeat(-r)}${o}`;
}
function ms(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function as(e) {
  let t = e;
  for (let n = 0; n < 20; n++) {
    const s = ms(t);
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
function ta(e, t) {
  const n = ms(e);
  if (n?.type !== "union" || !n.options) return e;
  for (const s of n.options) {
    const o = as(s), i = ms(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function Bg(e, t, n) {
  let s = as(e), o = n;
  for (const i of t) {
    s = as(ta(s, o));
    const r = ms(s);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      s = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      s = r.element;
    else if (r.type === "record")
      s = r.valueType;
    else
      return;
    o = Sc(o, [i]), s = as(s);
  }
  return as(ta(s, o));
}
function Ug(e, t, n) {
  const s = ms(Bg(e, t, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Sc(e, t) {
  let n = e;
  for (const s of t) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function mi(e) {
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
function Vg(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (typeof n == "string") return n;
  }
  return "value";
}
function ea(e) {
  const t = [];
  for (const s of e) {
    const o = s[0];
    o && (o.code === "invalid_type" ? t.push(mi(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const n = [...new Set(t)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function qg(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(t === "" ? "node-1" : t)}.`;
}
const Xg = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Po(e, t, n, s, o = []) {
  for (const i of e) {
    const r = [...o, ...i.path];
    Yg(i, r, t, n, s);
  }
}
function Yg(e, t, n, s, o) {
  const i = Sc(s, t), r = Vg(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = Ug(n, t, s);
      for (const l of e.keys) {
        const h = re(l, a) ?? (a.length > 0 ? `Allowed fields here: ${yt(a)}.` : void 0);
        o.error([...t, l], `Unknown field ${T(l)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Add ${T(r)} as ${mi(e.expected)}.`) : o.error(t, `Expected ${mi(e.expected)}, got ${Bo(i)}.`);
      return;
    }
    case "invalid_value": {
      const a = e.values.map((h) => JSON.stringify(h));
      if (i === void 0) {
        o.error(t, `Missing required field ${T(r)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const c = [typeof i == "string" ? re(i, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${ro(Bo(i))} is not allowed for ${T(r)}.`, c);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${T(r)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${T(r)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, Xg[r]) : o.error(t, `${T(r)} must be at least ${String(e.minimum)}.`);
      return;
    }
    case "too_big": {
      if (e.origin === "string") {
        const a = typeof i == "string" ? i.length : 0;
        o.error(t, `${T(r)} is ${String(a)} characters long; the limit is ${String(e.maximum)}.`, "Shorten the text.");
      } else if (e.origin === "array" || e.origin === "set") {
        const a = Array.isArray(i) ? i.length : 0;
        o.error(t, `${T(r)} has ${String(a)} entries; the limit is ${String(e.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(t, `${T(r)} must be at most ${String(e.maximum)}.`);
      return;
    }
    case "invalid_format": {
      e.format === "regex" && typeof i == "string" ? o.error(t, `${T(i)} is not a valid id.`, qg(i)) : o.error(t, `${T(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((l) => l.some((c) => c.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        Po(a, n, s, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Use ${ea(e.errors)}.`) : o.error(t, `${ro(Bo(i))} is not allowed for ${T(r)}.`, `Use ${ea(e.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(t[t.length - 1]);
      t[t.length - 2] === "data" ? o.error(t, `The key ${T(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(t, a === "" ? "An empty key names no object." : `The key ${T(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(t, e.message);
  }
}
function Kg(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function na(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Es(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function _c(e, t, n, s) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${yt(Es(s))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${yt(Es(s))}.`);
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
      `The template ${T(i)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${yt([...s.drawn.keys()])}.`
    );
    const l = Qr.safeParse(e);
    if (!l.success) {
      Po(l.error.issues, Qr, e, t);
      return;
    }
    return { ...l.data, version: 1 };
  }
  const a = re(i, Es(s));
  t.error(["template"], `Unknown template ${T(i)}.`, `${a ? `${a} ` : ""}Templates: ${yt(Es(s))}.`);
}
function Jg(e) {
  const { version: t, ...n } = e;
  return { version: 1, ...n };
}
function Qg(e, t, n) {
  const s = Jr.safeParse(e);
  if (!s.success && (Po(s.error.issues, Jr, e, t), !Array.isArray(e.scenes)))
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
        d !== void 0 ? c.error(["id"], `The scene id ${T(u)} is already used by scenes[${String(d)}].`, "Scene ids are unique within a deck.") : i.set(u, l);
      }
    }
    const h = _c(a, c, !0, n);
    h && r.push(Jg(h));
  }), !(t.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: r };
}
function tb(e, t) {
  const n = new Ci();
  let s;
  try {
    Kg(e) ? s = Qg(e, n, t) : s = _c(e, n, !1, t);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class eb {
  constructor(t, n) {
    this.value = t, this.isDeck = na(t);
    const s = na(t) ? t.scenes : [t];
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
    return n && (o.retiming = n), Ml(this.seeds(t), o);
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
function nb(e, t) {
  const n = e.width > ne.width, s = e.height > ne.height;
  if (!n && !s) return;
  const o = Math.ceil(e.width), i = Math.ceil(e.height), r = [n ? `${String(o)} label sizes wide (the budget is ${String(ne.width)})` : "", s ? `${String(i)} label sizes high (the budget is ${String(ne.height)})` : ""].filter(Boolean).join(" and "), a = [n ? e.narrower : "", s ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(ne.text)} px in a picture of ${ne.picture}.`, a);
}
function Ao(e) {
  return {
    name: e.name,
    summary: e.summary,
    example: e.example,
    schema: e.schema,
    css: e.css ?? "",
    validate(t, n) {
      const s = e.schema.safeParse(t);
      if (!s.success) {
        Po(s.error.issues, e.schema, t, n.sink);
        return;
      }
      const o = e.normalise(s.data), i = n.sink.errors.length;
      if (e.check(s.data, o, n), n.sink.errors.length > i) return;
      const r = e.size?.(o) ?? null;
      return r && nb(r, n.sink), o;
    },
    engine(t) {
      return e.engine(t);
    }
  };
}
function Wt(e, t, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && e.warn(t, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function we(e, t, n) {
  if (Wt(e, [...t, "label"], n.label, Y.label, "The label"), Wt(e, [...t, "sublabel"], n.sublabel, Y.sublabel, "The sublabel"), Wt(e, [...t, "note"], n.note, Y.note, "The note"), n.ref && n.ref.length > Y.refEntries.recommended && e.warn([...t, "ref"], `${String(n.ref.length)} code references; up to ${String(Y.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > Y.dataEntries.hard ? e.error([...t, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(Y.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > Y.dataEntries.recommended && e.warn([...t, "data"], `"data" has ${String(s.length)} entries; up to ${String(Y.dataEntries.recommended)} reads best.`);
    for (const [o, i] of s) {
      const r = String(i);
      r.length > Y.valueText.hard ? e.error([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long as text; the limit is ${String(Y.valueText.hard)}.`, "Shorten the value.") : r.length > Y.valueText.recommended && e.warn([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long; up to ${String(Y.valueText.recommended)} reads best.`);
    }
  }
}
function sb(e, t, n) {
  Wt(e, [...t, "say"], n.say, Y.say, '"say"'), Wt(e, [...t, "part"], n.part, Y.part, '"part"'), Wt(e, [...t, "title"], n.title, Y.stepTitle, "The title");
  for (const [o, i] of Object.entries(n.set ?? {}))
    Wt(e, [...t, "set", o, "badge"], i.badge, Y.badge, "The badge"), Wt(e, [...t, "set", o, "label"], i.label, Y.label, "The label"), Wt(e, [...t, "set", o, "sublabel"], i.sublabel, Y.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > Y.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(s.length)} callouts in one step; up to ${String(Y.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, i) => Wt(e, [...t, "callout", i, "text"], o.text, Y.calloutText, "The callout text"));
}
function Ro(e, t, n) {
  const s = n ? Y.stepsInDeckRecommended : Y.stepsRecommended;
  (t < s.min || t > s.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function ob(e) {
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
function en(e, t, n, s, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function ib(e, t) {
  return `${e}->${t}`;
}
function rb(e, t, n, s = "edge", o = "edges") {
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
          `Several ${s}s go from ${T(l.from)} to ${T(l.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${T(`${l.from}-${l.to}-${String(r.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function ab(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function lb(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [n, s] of e) t.set(n, { ...s });
  return t;
}
function cb(e, t, n) {
  for (const s of t ?? []) {
    const o = e.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = e.get(s);
    o && (o.hidden = !0);
  }
}
function hb(e, t) {
  if (t)
    for (const [n, s] of Object.entries(t)) {
      const o = e.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function sa(e, t) {
  const n = [], s = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const i = o.shift();
    s.has(i) || (s.add(i), n.push(i), o.push(...t.containers(i)));
  }
  return n;
}
function Ec(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const l of t.ids()) s.set(l, "normal");
    return s;
  }
  const o = new Set(e), i = /* @__PURE__ */ new Set();
  for (const l of t.ids())
    (o.has(l) || sa(l, t).some((c) => o.has(c))) && i.add(l);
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
      for (const c of sa(l, t)) a.add(c);
  for (const l of t.ids()) s.set(l, r.has(l) || a.has(l) ? "focused" : "dimmed");
  return s;
}
const ub = ["status", "badge", "label", "sublabel"];
class oa {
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
function ao(e, t, n, s = (o) => e.containers(o)) {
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
function zc(e, t, n) {
  const s = t.containers;
  if (!s) return new oa(e, (i) => e.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new oa(
    e,
    (i) => {
      let r = o.get(i);
      return r || (r = s(i, n) ?? e.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function db(e, t, n) {
  const s = n.region?.(e, t) ?? null;
  return s || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function ia(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function fb(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function pb(e, t, n) {
  const s = e, o = (d, f, p, m, g, b, k) => {
    const x = n.gate ? (A) => n.gate(A, m) : null, v = zc(s, n, m), w = (A) => v.containers(A), S = ao(e, f, x, w), O = x ? ao(e, f, null, w) : S, M = n.drawn, P = M ? new Set([...S].filter((A) => M(A, m, S))) : S, _ = b?.focus ? [...b.focus] : null;
    return {
      index: d,
      objects: f,
      visible: S,
      placed: O,
      drawn: P,
      graph: v,
      set: p,
      camera: g,
      region: db(g, m, n),
      focus: _,
      emphasis: Ec(_, v, S),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((A) => ({ at: A.at, text: A.text })),
      lasting: m,
      moment: n.moment(b, { index: d, lasting: m, visible: S, drawn: P, objects: f, previous: k })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const d of e.objects.values()) i.set(d.id, ab(d));
  let r = /* @__PURE__ */ new Map();
  for (const [d, f] of i) r.set(d, ia(f));
  let a = /* @__PURE__ */ new Map(), l = n.initial(), c = "all", h = i;
  const u = [o(-1, i, a, l, c, null, null)];
  return t.forEach((d, f) => {
    h = lb(h);
    for (const [m, g] of h) {
      const b = r.get(m);
      b && fb(g, b);
    }
    const p = l;
    l = n.lasting(p, d, h, f), r = /* @__PURE__ */ new Map();
    for (const [m, g] of h) r.set(m, ia(g));
    if (cb(h, d.show, d.hide), d.set) {
      a = new Map([...a].map(([m, g]) => [m, { ...g }]));
      for (const [m, g] of Object.entries(d.set)) {
        if (!e.get(m)) continue;
        let k = a.get(m) ?? {};
        for (const x of ub) {
          const v = g[x];
          v !== void 0 && (v === null ? k = Object.fromEntries(Object.entries(k).filter(([w]) => w !== x)) : k[x] = v);
        }
        Object.keys(k).length > 0 ? a.set(m, k) : a.delete(m);
      }
    }
    for (const [m, g] of h) {
      const b = a.get(m);
      b && (b.status !== void 0 && (g.status = b.status), b.badge !== void 0 && (g.badge = b.badge), b.label !== void 0 && (g.label = b.label), b.sublabel !== void 0 && (g.sublabel = b.sublabel));
    }
    hb(h, d.mark), d.camera !== void 0 ? c = d.camera === "all" ? "all" : [...d.camera] : n.resetsCamera?.(p, l) && (c = "all"), u.push(o(f, h, a, l, c, d, u[u.length - 1] ?? null));
  }), u;
}
function zs(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * n * e + 3 * s * n * n * t + n * n * n;
}
function mb(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * e + 6 * s * n * (t - e) + 3 * n * n * (1 - t);
}
function gb(e, t, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = zs(e, n, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const l = mb(e, n, i);
      if (Math.abs(l) < 1e-6) break;
      i -= a / l;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(zs(e, n, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let l = 0; l < 40; l++) {
        const c = zs(e, n, i);
        if (Math.abs(c - o) < 1e-7) break;
        c < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return zs(t, s, i);
  };
}
const ye = gb(0.42, 0, 0.58, 1);
function bb(e, t) {
  return e.length === t.length && e.every((n, s) => n === t[s]);
}
function Oc(e, t, n) {
  if (!e.index.get(t) || n > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), i = e.cur.graph.containers(t);
  if (!bb(o, i)) return { kind: "template" };
  for (const r of i)
    if (e.index.get(r) && e.prev.visible.has(r) !== e.cur.visible.has(r))
      return Oc(e, r, n + 1);
  return { kind: "own", id: t };
}
function tr(e, t, n = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const s = e.drawn;
  if (s && (!s(t, e.prev.lasting, e.prev.visible) || !s(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && n < 8) {
    for (const i of o)
      if (e.prev.visible.has(i) !== e.cur.visible.has(i) && !(!e.prev.drawn.has(i) && !e.cur.drawn.has(i)) && tr(e, i, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Oc(e, t, 0);
}
function vb(e, t) {
  const n = e?.indexOf(t) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Uo(e) {
  return [...new Set(e ?? [])];
}
function yb(e, t) {
  for (const [n, s] of t.emphasis)
    if (s === "dimmed" != (e.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function wb(e, t) {
  const { index: n, prev: s, cur: o } = e, i = [], r = (c) => n.order(c), a = { at: "t0", duration: zt.main }, l = { at: "t0", duration: zt.short };
  for (const c of n.objects.values()) {
    if (s.drawn.has(c.id) === o.drawn.has(c.id)) continue;
    const h = tr(e, c.id);
    if (h.kind !== "own" || h.id !== c.id) continue;
    const u = o.drawn.has(c.id), d = u ? "appear" : "disappear";
    i.push({ id: `${d}:${c.id}`, kind: d, targets: [c.id], stepOrder: vb(u ? t.show : t.hide, c.id), sceneOrder: c.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((c, h) => i.push({ id: `set:${c}`, kind: "set", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Object.keys(t.mark ?? {}).forEach((c, h) => i.push({ id: `mark:${c}`, kind: "mark", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), yb(s, o) && i.push({ id: "focus", kind: "focus", targets: Uo(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Uo(t.pulse).forEach((c, h) => i.push({ id: `pulse:${c}`, kind: "pulse", targets: [c], stepOrder: h, sceneOrder: r(c), timing: l, waitFor: c })), (t.callout ?? []).forEach((c, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [c.at], stepOrder: h, sceneOrder: r(c.at), timing: l })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: l }), !Kh(s.region, o.region)) {
    const c = o.region, h = c.kind === "ids" ? Uo(c.ids) : c.kind === "open" ? [c.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function Ws(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function xb(e, t, n) {
  if (t < e) return null;
  if (n === "reduced") return { phase: 1, opacity: pt((t - e) / zt.reduced), still: !0 };
  const s = t - e, o = s % zt.loop / zt.loop, i = s < zt.loop ? pt(s / zt.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function kb(e) {
  const { index: t, prev: n, cur: s, timeline: o, motion: i } = e, r = Math.max(0, e.t), a = (u) => se(o.byId.get(u), r), l = _n(r, i), c = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const u of t.objects.values()) {
    const d = u.id, f = n.objects.get(d), p = s.objects.get(d);
    if (!f || !p) continue;
    const m = n.drawn.has(d), g = s.drawn.has(d);
    let b = g ? 1 : 0, k = null;
    if (m !== g) {
      k = g ? "appear" : "disappear";
      const O = tr(e, d), M = O.kind === "template" ? e.carried(d, g) : a(`${g ? "appear" : "disappear"}:${O.id}`);
      b = g ? M : 1 - M;
    }
    const x = (O, M) => {
      const P = o.byId.get(O === "mark" ? `mark:${d}` : `set:${d}`), _ = O === "mark" || n.set.get(d)?.[O] !== s.set.get(d)?.[O];
      if (P && (_ || !M)) return se(P, r);
      if (!M) return 1;
      const A = e.carries?.(d, O);
      return A ? se(o.byId.get(A), r) : P ? se(P, r) : 1;
    }, v = [];
    n.pulse.includes(d) && l > 0 && v.push({ phase: 0.35, opacity: l, still: !0 });
    const w = o.byId.get(`pulse:${d}`);
    if (w) {
      const O = xb(w.start, r, i);
      O && v.push(O);
    }
    const S = !m && g ? Ws(s, d) : At(Ws(n, d), Ws(s, d), c);
    h.set(d, {
      id: d,
      visible: b,
      entering: b > 0 && b < 1 ? k : null,
      dim: S,
      status: me(f.status, p.status, x("status", f.status !== p.status)),
      badge: me(f.badge, p.badge, x("badge", f.badge !== p.badge)),
      label: me(f.label, p.label, x("label", f.label !== p.label)),
      sublabel: me(f.sublabel, p.sublabel, x("sublabel", f.sublabel !== p.sublabel)),
      mark: me(f.mark, p.mark, x("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function $b(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && s.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Ws(t, o.id),
      status: me(i.status, i.status, 1),
      badge: me(i.badge, i.badge, 1),
      label: me(i.label, i.label, 1),
      sublabel: me(i.sublabel, i.sublabel, 1),
      mark: me(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function Mb(e, t, n, s, o) {
  const i = (d) => se(n.byId.get(d), s), r = _n(s, o), a = [];
  if (e.title !== null && r > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: r }), t.title !== null) {
    const d = i("title");
    d > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: d });
  }
  const l = [];
  r > 0 && e.callouts.forEach((d, f) => l.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: d.at, text: d.text, opacity: r })), t.callouts.forEach((d, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || l.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: d.at, text: d.text, opacity: se(p, s) });
  });
  const c = n.byId.get("camera"), h = se(c, s), u = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: c ? h : 1 } : { from: e.region, to: t.region, p: c ? ye(h) : 1, fade: 1 };
  return { titles: a, callouts: l, camera: u, sceneFade: 1 };
}
function Sb(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((n, s) => ({ key: `callout:${String(e.index)}:${String(s)}`, step: e.index, at: n.at, text: n.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function er(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % zt.loop / zt.loop;
}
function _b(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === mn.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const Eb = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class zb {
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
      if (a && !n.visible.has(r)) return `its ${a.type} ${T(r)} is ${n.objects.get(r)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const r = s.ends.find((a) => !n.visible.has(a));
      if (r !== void 0) return `its end ${T(r)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(t) {
    const n = this.drawnSteps(t);
    if (n.length > 0) return `It is visible at ${ob(n)}.`;
    const s = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${ro(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const n = Eb.exec(t);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const i = this.index.linesAt(s).filter((h) => {
      const u = this.index.ends(h);
      return u !== void 0 && (u[0] === s && u[1] === o || u[0] === o && u[1] === s);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${T(s)} and ${T(o)}.`;
    const l = i.map((h) => {
      const u = this.index.ends(h);
      return `${T(h)} (from ${T(u?.[0] ?? "")} to ${T(u?.[1] ?? "")})`;
    }), c = a(i[0]);
    return `${i.length === 1 ? `The ${c}` : `The ${c}s`} between ${T(s)} and ${T(o)}: ${l.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, n, s, o) {
    const i = this.index.get(n);
    if (!i) {
      this.sink.error(t, `No object with id ${T(n)}.`, this.lineHint(n) ?? re(n, o ?? this.index.ids()));
      return;
    }
    const r = this.hooks.nameable?.(n, s);
    if (r !== void 0) {
      const a = typeof r == "string" ? r : r.message, l = typeof r == "string" ? void 0 : r.hint;
      this.sink.error(t, a, l ?? `Remove ${T(n)} from ${T(s)}.`);
      return;
    }
    return i;
  }
  visible(t, n, s, o) {
    const i = this.exists(t, n, o);
    if (i) {
      if (!s.drawn.has(n)) {
        this.sink.error(t, `${T(n)} is not visible at this step, so ${o === "callout" ? "a callout" : T(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return i;
    }
  }
  blockedBy(t, n) {
    for (const s of n.graph.containers(t.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${T(s)} is hidden`;
    }
    for (const s of t.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${T(s)} is hidden`;
  }
  checkCommon(t, n) {
    const s = this.states[t], o = this.states[t + 1];
    if (!s || !o) return;
    const i = ["steps", t];
    sb(this.sink, i, n);
    const r = new Set(n.show ?? []), a = [...this.index.types.values()].filter((l) => l.hideable).map((l) => l.name);
    for (const l of ["show", "hide"])
      (n[l] ?? []).forEach((c, h) => {
        const u = [...i, l, h], d = this.exists(u, c, l);
        if (!d) return;
        const f = this.index.types.get(d.type);
        if (f && !f.hideable) {
          this.sink.error(u, `${T(c)} is ${zn(d.type)}, which "${l}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (l === "show") {
          s.objects.get(c)?.hidden === !1 && this.sink.warn(u, `${T(c)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(d, o);
          p && this.sink.error(u, `${T(c)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(c) && this.sink.error(u, `${T(c)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [l, c] of Object.entries(n.set ?? {})) {
      const h = [...i, "set", l], u = this.exists(h, l, "set"), d = u ? this.index.types.get(u.type) : void 0;
      if (!u || !d) continue;
      const f = ro(zn(u.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (c[m] === void 0) continue;
        (m === "status" ? d.patch.status !== null : d.patch[m]) || this.sink.error([...h, m], `${f} has no ${T(m)} to set.`, `${f} accepts: ${_b(d)}.`);
      }
      const p = c.status;
      typeof p == "string" && d.patch.status && !d.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${yt(d.patch.status)}.`);
    }
    for (const l of Object.keys(n.mark ?? {})) this.exists([...i, "mark", l], l, "mark");
    Array.isArray(n.camera) && n.camera.forEach((l, c) => this.visible([...i, "camera", c], l, o, "camera")), (n.focus ?? []).forEach((l, c) => this.visible([...i, "focus", c], l, o, "focus")), (n.pulse ?? []).forEach((l, c) => this.visible([...i, "pulse", c], l, o, "pulse")), (n.callout ?? []).forEach((l, c) => this.visible([...i, "callout", c, "at"], l.at, o, "callout"));
  }
}
class gn {
  constructor(t, n, s) {
    this.index = t, this.steps = n, this.hooks = s, this.states = pb(t, n, s), this.kinds = Li(s.kinds ?? []);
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
    return [...wb(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(t, n, s, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return kb({ ...r, timeline: s, t: n, motion: o, carried: i, carries: a ? (l, c) => a(l, c, r) : void 0 });
  }
  commonFrame(t, n, s, o) {
    return Mb(this.state(t - 1), this.state(t), s, n, o);
  }
  settled(t, n, s, o = !0) {
    const i = o ? _n(n, s) : 0, r = this.state(t);
    return { objects: $b({ index: this.index }, r, i), common: Sb(r, i) };
  }
  refs(t) {
    return new zb(this.index, this.states, t, this.hooks);
  }
}
class Io {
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
const Ob = [
  { name: "node", line: !1, hideable: !0, patch: { status: mn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Ji, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Tb = "";
function yn(e) {
  return e ?? Tb;
}
class nr {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Vo(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Io(Ob);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, n, s, o) {
    const i = { owner: n, direction: t.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(yn(n), i);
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
    return this.levels.get(yn(t));
  }
  ancestors(t) {
    const n = [];
    let s = this.index.get(t)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(t, n) {
    return [...this.edgesByPair.get(Vo(t, n)) ?? [], ...this.edgesByPair.get(Vo(n, t)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const n of this.index.objects.values()) n.type === "node" && t++;
    return t;
  }
}
function Vo(e, t) {
  return `${e}\0${t}`;
}
function oe(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function Sn(e, t, n) {
  const s = oe(n);
  if (s === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Pb(e, t, n) {
  const s = oe(n);
  return s === null || t === s || e.get(t)?.level === s ? !0 : Sn(e, t, n);
}
function Tc(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function Ab(e, t, n) {
  const s = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = e.edgesJoining(i, r).filter((h) => n.has(h)), c = a.find((h) => e.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    s.push({ from: i, to: r, edge: c, forward: c === null ? !0 : e.get(c)?.ends?.[0] === i });
  }
  return s;
}
function ra(e, t) {
  const n = Tc(e, t);
  return { open: t, openPath: n, openNodes: new Set(n) };
}
function Pc(e) {
  return {
    initial: () => ra(e, null),
    lasting: (t, n) => n.open === void 0 ? t : ra(e, n.open),
    moment: (t, n) => ({
      packets: (t?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Ab(e, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${T(s)}, which is not open`;
    },
    gateHint: (t) => {
      const n = e.ancestors(t), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${T(s)} with "open"`;
    },
    drawn: (t, n) => Pb(e, t, n),
    drawnReason: (t, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${T(s)} is open, only its inside and its own edges are drawn`;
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
          timing: { at: "packet", duration: zt.packetPerEdge * Math.max(1, i.path.length - 1), withPrevious: i.withPrevious, arrives: i.path[i.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Ze(e) {
  return e === null ? "at the top level" : `inside ${T(e)}`;
}
function Rb(e) {
  const t = [], n = (s, o, i, r) => {
    t.push({ level: s, owner: o, depth: i, path: r }), s.nodes.forEach((a, l) => {
      a.inside && n(a.inside, a.id, i + 1, [...r, "nodes", l, "inside"]);
    });
  };
  return n(e, null, 0, []), t;
}
function Ac(e, t, n) {
  rb(n, t, e.edges ?? []), e.nodes.forEach((s, o) => {
    s.inside && Ac(s.inside, [...t, "nodes", o, "inside"], n);
  });
}
function Ib(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${an(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Rb(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > Y.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(Y.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > Y.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), en(n, [...o.path, "nodes"], o.level.nodes.length, Y.nodesPerLevel, "nodes on one level"), en(n, [...o.path, "edges"], o.level.edges.length, Y.edgesPerLevel, "edges on one level"), en(n, [...o.path, "groups"], o.level.groups.length, Y.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, l) => {
      const c = [...o.path, "nodes", l];
      if (we(n, c, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? n.error([...c, "group"], `No group with id ${T(a.group)} ${Ze(o.owner)}.`, re(a.group, r) ?? (r.length > 0 ? `Groups here: ${yt(r)}.` : `Add the group to "groups" ${Ze(o.owner)}.`)) : h.level !== o.owner && n.error([...c, "group"], `The group ${T(a.group)} is ${Ze(h.level)}, but this node is ${Ze(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, l) => {
      const c = [...o.path, "edges", l];
      we(n, c, a);
      for (const h of ["from", "to"]) {
        const u = a[h], d = e.get(u);
        d ? d.type !== "node" ? n.error([...c, h], `${T(u)} is ${zn(d.type)}, not a node.`, "Edges join nodes.") : d.level !== o.owner && n.error([...c, h], `The node ${T(u)} is ${Ze(d.level)}, but this edge is ${Ze(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...c, h], `No node with id ${T(u)}.`, re(u, i) ?? `Nodes ${Ze(o.owner)}: ${yt(i)}.`);
      }
      a.from === a.to && n.error([...c, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, l) => we(n, [...o.path, "groups", l], a));
  }
  const s = e.nodeCount();
  en(n, ["nodes"], s, Y.nodesPerScene, "nodes in the scene, all levels together");
}
class Cb {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${T(n.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${yt(r)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${T(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const i = n.send ?? [];
    i.length > Y.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(Y.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, s));
  }
  checkPacket(t, n, s, o) {
    const i = this.refs.sink;
    Wt(i, [...t, "label"], n.label, Y.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(n.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, l = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let c = !0;
    if (n.path.forEach((h, u) => {
      const d = [...t, "path", u], f = this.model.get(h);
      if (!f) {
        i.error(d, `No node with id ${T(h)}.`, re(h, l)), c = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(d, `${T(h)} is ${zn(f.type)}, not a node.`, "A packet path lists nodes."), c = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(d, `${T(h)} is ${Ze(f.level)}, but the packet starts ${Ze(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), c = !1;
        return;
      }
      if (u > 0 && n.path[u - 1] === h) {
        i.error(d, `The path visits ${T(h)} twice in a row.`, "Remove the repeated id."), c = !1;
        return;
      }
      o.drawn.has(h) || (i.error(d, `${T(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), c = !1);
    }), !!c)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const u = n.path[h] ?? "", d = n.path[h + 1] ?? "", f = this.model.edgesJoining(u, d);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${T(u)} and ${T(d)} is not visible at this step.`, `Show ${T(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${T(u)} and ${T(d)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function jb(e, t, n) {
  const s = n.sink;
  Ac(e, [], s);
  const o = new nr(t);
  Ib(o, t, s), Wt(s, ["title"], t.title, Y.sceneTitle, "The title"), Wt(s, ["summary"], t.summary, Y.summary, "The summary"), Ro(s, t.steps.length, n.inDeck);
  const i = new gn(o.index, t.steps, Pc(o)), r = new Cb(o, i.refs(s));
  return t.steps.forEach((a, l) => r.check(l)), { model: o, states: i.states };
}
function Lb(e, t) {
  const n = 1 - t, s = n * n * n, o = 3 * n * n * t, i = 3 * n * t * t, r = t * t * t;
  return { x: s * e[0].x + o * e[1].x + i * e[2].x + r * e[3].x, y: s * e[0].y + o * e[1].y + i * e[2].y + r * e[3].y };
}
class bs {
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
function Rc(e, t = 16) {
  const n = [];
  return e.forEach((s, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) n.push(Lb(s, i / t));
  }), n;
}
function xe(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), n = Math.min(n, i.y), s = Math.max(s, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: n, width: s - t, height: o - n };
}
function Rt(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function Nb(e, t) {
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
function Rn(e, t) {
  const n = Math.min(e.x + e.width, t.x + t.width) - Math.max(e.x, t.x), s = Math.min(e.y + e.height, t.y + t.height) - Math.max(e.y, t.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Os(e, t, n) {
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
const qe = [0, 1];
function Jn(e, t, n, s, o) {
  const i = o.x + o.width, r = o.y + o.height;
  if (e < o.x && n < o.x || e > i && n > i || t < o.y && s < o.y || t > r && s > r) return !1;
  const a = n - e, l = s - t;
  return qe[0] = 0, qe[1] = 1, !Os(-a, e - o.x, qe) || !Os(a, i - e, qe) || !Os(-l, t - o.y, qe) || !Os(l, r - t, qe) ? !1 : qe[1] - qe[0] > 0.02;
}
const be = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function aa(e, t) {
  const n = Math.hypot(t.x - e.x, t.y - e.y);
  return n > 0 ? { x: (t.x - e.x) / n, y: (t.y - e.y) / n } : { x: 1, y: 0 };
}
function Nn(e, t) {
  const n = new bs([...e]), s = n.length;
  return t ? aa(n.at(Math.max(0, s - be.probe) / Math.max(1, s)).point, n.at(1).point) : aa(n.at(0).point, n.at(Math.min(s, be.probe) / Math.max(1, s)).point);
}
function Je(e, t, n) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (n / 2);
}
function Zb(e, t, n, s, o) {
  const i = Math.hypot(n.x - e.x, n.y - e.y), r = Math.max(be.bend * i, o), a = { x: e.x + t.x * r, y: e.y + t.y * r }, l = { x: n.x - s.x * r, y: n.y - s.y * r }, c = [];
  for (let h = 1; h < be.curve; h++) {
    const u = h / be.curve, d = 1 - u, f = d * d * d, p = 3 * d * d * u, m = 3 * d * u * u, g = u * u * u;
    c.push({ x: f * e.x + p * a.x + m * l.x + g * n.x, y: f * e.y + p * a.y + m * l.y + g * n.y });
  }
  return c;
}
function la(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function gi(e, t) {
  const n = pt((t + e.ein - e.a) / (2 * e.ein)), s = pt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, n - s);
}
function Db(e) {
  const t = pt(e);
  return t * t * (3 - 2 * t);
}
function Fb(e, t) {
  return e.peak > 0 ? Db(gi(e, t) / e.peak) : 0;
}
function Wb(e) {
  const { path: t, lines: n, width: s, height: o } = e;
  if (n.length === 0 || n.length !== t.length - 1) return null;
  const i = n[0], r = n[n.length - 1], a = i[0], l = Nn(i, !1), c = Je(l, s, o), h = e.room(t[0] ?? "", a, { x: -l.x, y: -l.y }), u = r[r.length - 1], d = Nn(r, !0), f = Je(d, s, o), p = e.room(t[t.length - 1] ?? "", u, d), m = la(c, h), g = la(f, p), b = ca(e, m, g), k = ye(be.settle), x = k * b.weighted / (1 - 2 * k), v = Math.max(0, Math.min(x, h - c - m)), w = Math.max(0, Math.min(x, p - f - g));
  return { ...v > 0 || w > 0 ? ca(e, m + v, g + w) : b, fadeIn: c - m, fadeOut: f - g };
}
function ca(e, t, n) {
  const { path: s, lines: o, width: i, height: r } = e, a = [];
  let l = 0;
  const c = (R) => {
    const G = a[a.length - 1];
    if (G) {
      const N = Math.hypot(R.x - G.x, R.y - G.y);
      if (N < 1e-6) return;
      l += N;
    }
    a.push(R);
  }, h = () => l, u = o[0], d = u[0], f = Nn(u, !1), p = Je(f, i, r);
  c({ x: d.x - f.x * t, y: d.y - f.y * t });
  const m = [], g = [];
  o.forEach((R, G) => {
    const N = R[0], et = R[R.length - 1];
    if (G > 0) {
      const st = m[G - 1], at = Nn(R, !1), ot = be.turn * Math.max(Je(st.d, i, r), Je(at, i, r)), nt = st.d.x * at.x + st.d.y * at.y < -0.5;
      for (const dt of Zb(st.p, st.d, N, at, nt ? ot : 0)) c(dt);
    }
    c(N), g.push({ p: N, d: Nn(R, !1), at: h() });
    for (const st of R) c(st);
    m.push({ p: et, d: Nn(R, !0), at: h() });
  });
  const b = m[m.length - 1], k = Je(b.d, i, r);
  c({ x: b.p.x + b.d.x * n, y: b.p.y + b.d.y * n });
  const x = new bs(a), v = 0, w = x.length, S = [], O = g[0];
  S.push({ node: s[0] ?? "", a: -1e9, b: O.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let R = 1; R < s.length - 1; R++) {
    const G = m[R - 1], N = g[R];
    S.push({ node: s[R] ?? "", a: G.at, b: N.at, ein: Je(G.d, i, r), eout: Je(N.d, i, r), peak: 1, first: !1, last: !1 });
  }
  S.push({ node: s[s.length - 1] ?? "", a: b.at, b: be.far, ein: k, eout: k, peak: 1, first: !1, last: !0 });
  for (const R of S) {
    let G = 0;
    const N = Math.max(v, R.a - R.ein), et = Math.min(w, R.b + R.eout);
    for (let st = N; st <= et; st += 1) G = Math.max(G, gi(R, st));
    G = Math.max(G, gi(R, et)), R.peak = G;
  }
  const M = [];
  for (const R of S) {
    if (R.first || R.last) continue;
    const G = R.a + R.ein, N = R.b - R.eout;
    N > G && M.push({ from: G, to: N });
  }
  const P = [];
  let _ = v, A = 0;
  for (const R of M)
    R.from > _ && (P.push({ from: _, to: R.from, weight: 1, at: A }), A += R.from - _), P.push({ from: R.from, to: R.to, weight: be.inside, at: A }), A += (R.to - R.from) * be.inside, _ = R.to;
  return w > _ && (P.push({ from: _, to: w, weight: 1, at: A }), A += w - _), { line: x, start: v, end: w, spans: S, stretches: P, weighted: A, fadeIn: 0, fadeOut: 0 };
}
function Gb(e, t) {
  const n = pt(t) * e.weighted;
  let s = e.stretches[0];
  for (const o of e.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : e.start;
}
function Hb(e, t, n, s) {
  const o = Gb(e, t), i = /* @__PURE__ */ new Map();
  for (const l of e.spans) {
    let c = Fb(l, o);
    l.first && (c *= pt(n)), l.last && s < 1 && (c = pt(s)), c > (i.get(l.node) ?? 0) && i.set(l.node, c);
  }
  let r = 1;
  s < 1 ? r = 0 : (e.fadeIn > 0 && (r = Math.min(r, pt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (r = Math.min(r, pt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function ha(e, t, n) {
  return Sn(e, t, n) ? oe(n) : null;
}
function sr(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  if (oe(t) === null && oe(n) === null) return i;
  for (const r of e.objects.values()) {
    if (r.type !== "edge") continue;
    const a = ha(e, r.id, t), l = ha(e, r.id, n);
    if (a === null && l === null) continue;
    const c = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (u, d) => {
      u === null ? c.line += d : c.stubs.set(u, (c.stubs.get(u) ?? 0) + d);
    };
    a === l ? h(l, 1) : (h(a, s), h(l, o)), i.set(r.id, c);
  }
  return i;
}
function Ic(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = o.byId.get("open"), h = c ? se(c, r) : 1, u = t.objectFrames(n, r, o, i, (v, w) => i === "reduced" ? h : pt(w ? 2 * h - 1 : 2 * h)), d = /* @__PURE__ */ new Map();
  for (const v of e.objects.values()) {
    if (!v.hasInside) continue;
    const w = a.lasting.openNodes.has(v.id), S = l.lasting.openNodes.has(v.id);
    let O = S ? 1 : 0;
    c && w !== S && (i === "reduced" ? O = S ? h : 1 - h : O = S ? ye(pt(2 * h)) : 1 - ye(pt(2 * h - 1))), d.set(v.id, O);
  }
  const f = c ? i === "reduced" ? 1 - h : 1 - pt(2 * h) : 0, p = c ? i === "reduced" ? h : pt(2 * h - 1) : 1, m = sr(e, a.lasting, l.lasting, f, p), g = /* @__PURE__ */ new Map(), b = [], k = [];
  for (const v of l.moment.packets) {
    const w = o.byId.get(`packet:${String(v.index)}`);
    if (!w) continue;
    const S = e.get(v.path[0] ?? "")?.level ?? null, O = { key: `packet:${String(v.index)}`, level: S, hops: v.hops, label: v.label, tone: v.tone };
    if (i === "reduced") {
      if (r < w.start) continue;
      const P = pt((r - w.start) / zt.reduced);
      b.push({ ...O, fraction: 1, opacity: P, still: !0, lead: 1, tail: 1 });
      for (const _ of v.hops) _.edge !== null && g.set(_.edge, Math.max(g.get(_.edge) ?? 0, P));
      continue;
    }
    const M = nu(o, w, r);
    M !== null && (M < w.duration ? b.push({ ...O, fraction: ye(M / w.duration), opacity: 1, still: !1, lead: pt(M / be.lead), tail: 1 }) : M < w.duration + be.tail && k.push({ ...O, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (M - w.duration) / be.tail }));
  }
  let x = i === "full" && (b.length > 0 || o.packetSpan !== null || l.pulse.length > 0);
  if (i === "full" && !x) {
    for (const [v, w] of l.objects)
      if (w.status === "busy" && l.drawn.has(v)) {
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
    forms: m,
    highlight: g,
    packets: b,
    landings: k,
    busyPhase: er(r, i)
  };
}
function bi(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = /* @__PURE__ */ new Map();
  for (const c of e.objects.values()) c.hasInside && l.set(c.id, r.lasting.openNodes.has(c.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: l, forms: sr(e, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function Bb(e, t, n, s) {
  if (s === n.lasting) return n;
  const o = t.gate, i = o ? (p) => o(p, s) : null, r = zc(e, t, s), a = (p) => r.containers(p), l = ao(e, n.objects, i, a), c = i ? ao(e, n.objects, null, a) : l, h = t.drawn, u = h ? new Set([...l].filter((p) => h(p, s, l))) : l, f = t.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: l, placed: c, drawn: u, graph: r, region: f, emphasis: Ec(n.focus, r, l), lasting: s };
}
const vi = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Cc = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', C = {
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
}, Ub = 0.31;
function vs(e) {
  return Ub * e;
}
function Vb(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? Cc : vi}`;
}
function jc(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const Lc = "http://www.w3.org/2000/svg", ua = /* @__PURE__ */ new WeakMap();
function $(e) {
  return (Math.round(e * 100) / 100).toString();
}
function I(e, t, n) {
  let s = ua.get(e);
  s || (s = /* @__PURE__ */ new Map(), ua.set(e, s));
  const o = n === null ? null : typeof n == "number" ? $(n) : n, i = s.get(t);
  if (o === null) {
    if (i === void 0) return;
    s.delete(t), e.removeAttribute(t);
    return;
  }
  i !== o && (s.set(t, o), e.setAttribute(t, o));
}
function V(e, t) {
  const n = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  I(e, "opacity", n === 1 ? null : n), I(e, "visibility", n === 0 ? "hidden" : null);
}
function qb(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function E(e, t, n = {}, s) {
  const o = e.createElementNS(Lc, t);
  for (const [i, r] of Object.entries(n)) I(o, i, r);
  return s && s.appendChild(o), o;
}
function Xt(e, t, n = 1) {
  const s = `translate(${$(e)} ${$(t)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function Zt(e, t, n, s) {
  const o = { d: n };
  return s && (o.class = s), E(e, "path", o, t);
}
function Nc(e, t) {
  const n = E(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      Zt(e, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), E(e, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Zt(e, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Zt(e, n, "M4.6 6.6H10");
      break;
    case "worker":
      Zt(e, n, "M13 8A5 5 0 1 1 11.4 4.4"), Zt(e, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Zt(e, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      E(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Zt(e, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Zt(e, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Zt(e, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Zt(e, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      E(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Zt(e, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      E(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), E(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), E(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Zt(e, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      E(e, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Zt(e, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      E(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Co(e, t) {
  const n = E(e, "g", { class: `rv-status rv-status-${t}` }), s = [];
  switch (t) {
    case "active":
      E(e, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      E(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(E(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      E(e, "circle", { r: 8, class: "rv-chip" }, n), Zt(e, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      E(e, "circle", { r: 8, class: "rv-chip-strong" }, n), Zt(e, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      E(e, "circle", { r: 8, class: "rv-chip" }, n), Zt(e, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function un(e, t) {
  const n = E(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      E(e, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Zt(e, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      E(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Zt(e, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      E(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Zt(e, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Xb(e) {
  const t = E(e, "g", { class: "rv-open-sign" });
  E(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    E(e, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function Yb(e) {
  const t = E(e, "g", { class: "rv-chevron" });
  return E(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), Zt(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const Kb = 0.35, kn = { height: 19, pad: 16, overhang: 8 };
function $e(e, t) {
  return Math.ceil(t.width(e, C.badge)) + kn.pad;
}
function ae(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function Me(e) {
  return 1 - (1 - Kb) * e.dim;
}
function qt(e, t, n, s, o) {
  const i = Math.min(o, n / 2, s / 2);
  return `M${$(e + i)} ${$(t)}H${$(e + n - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n)} ${$(t + i)}V${$(t + s - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n - i)} ${$(t + s)}H${$(e + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e)} ${$(t + s - i)}V${$(t + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + i)} ${$(t)}Z`;
}
const ie = {
  status: (e) => e === "busy" ? { w: 12, h: 7 } : e === "active" ? { w: 6, h: 6 } : { w: 8, h: 8 },
  mark: () => ({ w: 7.5, h: 7.5 }),
  open: { w: 8, h: 8 }
};
function Zc(e, t, n, s = 1) {
  const o = n.w * s, i = n.h * s;
  return { rect: { x: e - o, y: t - i, width: 2 * o, height: 2 * i }, radius: Math.min(o, i) };
}
function Lt(e) {
  return e.from === e.to ? [[e.from, 0], [e.to, 1]] : [[e.from, 1 - e.p], [e.to, e.p]];
}
const Qn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Ue {
  constructor(t, n, s = "rv-ring") {
    this.doc = t, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, n) {
    for (; this.paths.length < t.length; ) this.paths.push(E(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const i = t[o];
      if (!i) {
        V(s, 0);
        return;
      }
      const r = i.still ? Qn.still : Qn.start + Qn.grow * i.phase, a = n(r);
      I(s, "d", a.d), I(s, "transform", a.transform ?? null), V(s, (i.still ? Qn.alphaStill : Qn.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class ke {
  constructor(t, n, s, o) {
    this.doc = t, this.order = s, this.build = o, this.group = E(t, "g", {}, n);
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
    I(this.group, "transform", `${Xt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || V(r.element, 0);
    this.shown = { x: n.x, y: n.y, scale: n.scale, keys: [...o.keys()] };
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (V(a.element, r), a.dots.forEach((l, c) => {
        const h = Math.sin(2 * Math.PI * (s - c * 0.16));
        I(l, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), V(l, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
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
    return r > 0 && a > 0 ? Zc(i.x + n, i.y + s, { w: r, h: a }, i.scale) : null;
  }
}
class Xn {
  constructor(t, n, s) {
    this.env = s, this.group = E(t, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const i = E(t, "g", {}, this.group), r = E(t, "rect", { class: "rv-badge-box", height: kn.height, y: -19 / 2, rx: kn.height / 2 }, i), a = E(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: vs(C.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  shown = null;
  draw(t, n) {
    I(this.group, "transform", Xt(n.x, n.y, n.scale));
    const s = [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ], o = [];
    this.shown = { place: n, spans: o }, s.forEach(([i, r], a) => {
      const l = this.pills[a];
      if (!l) return;
      if (i === null || r <= 0) {
        V(l.root, 0);
        return;
      }
      l.value !== i && (l.value = i, l.text.textContent = i, l.width = $e(i, this.env.measure));
      const c = n.align === "end" ? kn.overhang - l.width : -8;
      I(l.box, "x", c), I(l.box, "width", l.width), I(l.text, "x", c + l.width / 2), V(l.root, r), o.push([c, c + l.width]);
    });
  }
  cover(t = 0, n = 0, s = 1) {
    const o = this.shown;
    if (!o || o.spans.length === 0 || s <= 0) return null;
    const { x: i, y: r, scale: a } = o.place, l = Math.min(...o.spans.map((u) => u[0])), c = Math.max(...o.spans.map((u) => u[1])), h = kn.height * a;
    return { rect: { x: i + t + l * a, y: r + n - h / 2, width: (c - l) * a, height: h }, radius: h / 2 };
  }
}
const Jb = new Set("iljtf.,;:'|!()[]{} "), Qb = new Set("mwMW@%");
function tv(e) {
  return e === " " || Jb.has(e) ? 0.3 : Qb.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const lo = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let n = 0;
    for (const s of e) n += tv(s);
    return n * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function ev(e) {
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
  if (!t) return lo;
  const n = t, s = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = Vb(i), a = `${r}\0${o}`, l = s.get(a);
      if (l !== void 0) return l;
      n.font = r;
      const c = n.measureText(o).width;
      return s.set(a, c), c;
    }
  };
}
function Qt(e, t, n, s) {
  const o = e.split(/\s+/).filter((a) => a.length > 0);
  if (o.length === 0) return [""];
  const i = [];
  let r = "";
  for (const a of o) {
    const l = r === "" ? a : `${r} ${a}`;
    if (r === "" || s.width(l, t) <= n) {
      r = l;
      continue;
    }
    i.push(r), r = a;
  }
  return r !== "" && i.push(r), i;
}
function Be(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, n.width(o, t));
  return s;
}
class Jt {
  constructor(t, n, s, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = E(t, "g", {}, n), this.text = E(t, "text", { class: s }, this.group);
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
      for (this.current = t, this.lines = t === null ? [] : Qt(t, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(E(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => qb(s, this.lines[o] ?? ""));
    }
    I(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      I(s, "x", n.x), I(s, "y", n.y + o * n.line + n.line / 2 + vs(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(t, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(E(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          V(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - r / 2 : s.x - r, l = s.y + i * s.line + s.line / 2 + 0.5;
        I(o, "x1", a - 1), I(o, "x2", a + r + 1), I(o, "y1", l), I(o, "y2", l), V(o, t);
      });
    }
  }
  opacity(t) {
    V(this.group, t);
  }
  fill(t) {
    I(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const St = { length: 8, half: 4.6, back: 1 }, Ke = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function Dc(e, t, n) {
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
function nv(e) {
  const t = e.segments.map((m) => [...m]), n = t[t.length - 1], s = e.endDirection;
  n && (n[3] = { x: n[3].x - s.x * St.length, y: n[3].y - s.y * St.length }, n[2] = { x: n[2].x - s.x * St.length * 0.5, y: n[2].y - s.y * St.length * 0.5 });
  let o = "";
  t.forEach((m, g) => {
    g === 0 && (o += `M${$(m[0].x)} ${$(m[0].y)}`), o += `C${$(m[1].x)} ${$(m[1].y)} ${$(m[2].x)} ${$(m[2].y)} ${$(m[3].x)} ${$(m[3].y)}`;
  });
  const i = e.end, r = { x: i.x - s.x * (St.length + St.back), y: i.y - s.y * (St.length + St.back) }, a = { x: -s.y, y: s.x }, l = `M${$(i.x)} ${$(i.y)}L${$(r.x + a.x * St.half)} ${$(r.y + a.y * St.half)}L${$(r.x - a.x * St.half)} ${$(r.y - a.y * St.half)}Z`, c = Rc(e.segments, Ke.samples);
  let h = 0, u = 1 / 0;
  c.forEach((m, g) => {
    const b = Math.hypot(m.x - e.mid.x, m.y - e.mid.y);
    b < u && (u = b, h = g);
  });
  const d = c[Math.max(0, h - 1)] ?? e.mid, f = c[Math.min(c.length - 1, h + 1)] ?? e.mid, p = new bs(c);
  return { samples: c, line: o, arrow: l, mid: e.mid, angle: Math.atan2(f.y - d.y, f.x - d.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class or {
  constructor(t, n, s, o, i, r, a, l = "rv-edge") {
    this.doc = t, this.id = s, this.route = o, this.style = i, this.labelBox = r, this.geometry = nv(o), this.root = E(t, "g", { class: l, "data-id": s }, n), this.highlight = E(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = E(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: E(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: E(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Jt(t, this.root, "rv-edge-label", C.edgeLabel, a.measure)), this.extra = E(t, "g", {}, this.root), this.mark = new ke(t, this.root, He, (c, h) => ({ element: un(c, h), dots: [] })), this.status = new ke(t, this.root, Ji, (c, h) => h === "active" ? { element: Yb(c), dots: [] } : h === "error" || h === "off" ? Co(c, h) : null);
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
      x: At(n.label.x, n.labelAside.x, s),
      y: At(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  covers() {
    if (this.shown <= 0) return [];
    const t = [], n = this.status.cover((o) => o === "active" ? { w: 7.5, h: 7.5 } : o === "idle" ? null : ie.status(o)), s = this.mark.cover(ie.mark);
    return n && t.push(n), s && t.push(s), t;
  }
  draw(t, n, s = 1) {
    const o = t.visible * Me(t) * s;
    if (this.shown = o, V(this.root, o), o <= 0) return;
    V(this.highlight, n);
    const i = ae(t.status, "active");
    Lt(t.mark).forEach(([d, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== d && (m.mark = d, I(m.line, "class", `rv-edge-line rv-s-${this.style}${d ? ` rv-m-${d}` : ""}`), I(m.arrow, "class", `rv-arrow${d ? ` rv-m-${d}` : ""}`)), I(m.line, "style", i > 0 ? `stroke-width: ${$((this.style === "data" ? Ke.dataWidth : Ke.width) + Ke.activeExtra * i)}px` : null), V(m.line, f), V(m.arrow, f));
    });
    const r = ae(t.mark, "removed"), a = this.labelRect(1 - ae(t.status, "idle")), l = this.labelBox?.markRoom ?? 0;
    Lt(t.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const g = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, k = g ? a.x + l + (a.width - l - b) / 2 : a.x + l;
      m.set(d, { x: k, y: a.y, anchor: "start", width: b + 1, line: C.edgeLabel.line }), m.opacity(f), m.strike(r);
    });
    const c = a ? { x: a.x + Ke.markInset, y: a.y + C.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: c.x, y: c.y, scale: a ? Ke.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: Ke.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(E(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const u = Ke.halo;
    this.rings.forEach((d, f) => {
      const p = t.pulses[f];
      if (!p) {
        V(d, 0);
        return;
      }
      I(d, "style", `stroke-width: ${$(p.still ? u.still : u.start + u.grow * p.phase)}px`), V(d, (p.still ? u.alphaStill : u.alpha * (1 - p.phase)) * p.opacity);
    });
  }
}
const ct = {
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
function da(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const f of e) n.set(f, []);
  for (const f of t) n.get(f.from)?.push(f);
  const s = /* @__PURE__ */ new Set(), o = /* @__PURE__ */ new Map();
  for (const f of e) {
    if (o.get(f)) continue;
    const p = [{ id: f, next: 0 }];
    for (o.set(f, 1); p.length > 0; ) {
      const m = p[p.length - 1], g = n.get(m.id) ?? [];
      if (m.next >= g.length) {
        o.set(m.id, 2), p.pop();
        continue;
      }
      const b = g[m.next++], k = o.get(b.to) ?? 0;
      k === 1 ? s.add(b.id) : k === 0 && (o.set(b.to, 1), p.push({ id: b.to, next: 0 }));
    }
  }
  const i = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const f of e)
    i.set(f, []), r.set(f, []);
  for (const f of t) {
    const [p, m] = s.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    i.get(p)?.push(m), r.get(m)?.push(p);
  }
  const a = new Map(e.map((f) => [f, r.get(f)?.length ?? 0])), l = e.filter((f) => a.get(f) === 0), c = [];
  for (; l.length > 0; ) {
    const f = l.shift();
    c.push(f);
    for (const p of i.get(f) ?? []) {
      const m = (a.get(p) ?? 0) - 1;
      a.set(p, m), m === 0 && l.push(p);
    }
  }
  const h = new Set(c);
  for (const f of e) h.has(f) || c.push(f);
  const u = /* @__PURE__ */ new Map();
  for (const f of c) {
    let p = 0;
    for (const m of r.get(f) ?? []) p = Math.max(p, (u.get(m) ?? 0) + 1);
    u.set(f, p);
  }
  for (let f = 0; f < Z.balancePasses; f++) {
    const p = f % 2 === 0 ? c.slice().reverse() : c;
    for (const m of p) {
      const g = r.get(m) ?? [], b = i.get(m) ?? [];
      if (g.length === 0 && b.length === 0) continue;
      const k = g.length > 0 ? Math.max(...g.map((S) => u.get(S) ?? 0)) + 1 : -1 / 0, x = b.length > 0 ? Math.min(...b.map((S) => u.get(S) ?? 0)) - 1 : 1 / 0;
      if (k > x) continue;
      const v = [...g.map((S) => (u.get(S) ?? 0) + 1), ...b.map((S) => (u.get(S) ?? 0) - 1)].sort((S, O) => S - O), w = v[Math.floor((v.length - 1) / 2)] ?? 0;
      u.set(m, Math.min(x, Math.max(k, w)));
    }
  }
  const d = Math.min(0, ...u.values());
  for (const [f, p] of u) u.set(f, p - d);
  return { rank: u, reversed: s };
}
function Fc(e, t = "units") {
  const n = e.nodes.map((M) => M.id), s = new Set(n), o = new Set(e.groups.map((M) => M.id)), i = /* @__PURE__ */ new Map();
  for (const M of e.nodes) i.set(M.id, t === "units" && M.group !== null && o.has(M.group) ? `g:${M.group}` : `n:${M.id}`);
  const r = e.edges.filter((M) => s.has(M.from) && s.has(M.to) && M.from !== M.to), a = [], l = /* @__PURE__ */ new Set();
  for (const M of e.nodes) {
    const P = i.get(M.id);
    l.has(P) || (l.add(P), a.push(P));
  }
  const c = [];
  for (const M of r) {
    const P = i.get(M.from), _ = i.get(M.to);
    P !== _ && c.push({ id: M.id, from: P, to: _ });
  }
  const h = da(a, c), u = /* @__PURE__ */ new Set();
  for (const M of c)
    u.add(M.from), u.add(M.to);
  const d = a.filter((M) => !u.has(M));
  if (d.length > 1) {
    const M = Math.max(0, ...[...h.rank].filter(([_]) => u.has(_)).map(([, _]) => _)) + 1, P = u.size > 0 ? M : Math.ceil(Math.sqrt(d.length * 1.6));
    d.forEach((_, A) => h.rank.set(_, A % Math.max(1, P)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const M of a) {
    const P = e.nodes.filter((N) => i.get(N.id) === M).map((N) => N.id), _ = new Set(P), A = r.filter((N) => _.has(N.from) && _.has(N.to)).map((N) => ({ id: N.id, from: N.from, to: N.to })), R = da(P, A);
    let G = 0;
    for (const N of P) {
      const et = R.rank.get(N) ?? 0;
      p.set(N, et), G = Math.max(G, et);
    }
    f.set(M, G + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const M of a) {
    const P = h.rank.get(M) ?? 0;
    m.set(P, Math.max(m.get(P) ?? 1, f.get(M) ?? 1));
  }
  const g = /* @__PURE__ */ new Map(), b = [];
  let k = 0;
  for (const M of [...m.keys()].sort((P, _) => P - _))
    g.set(M, k), k > 0 && b.push(k), k += m.get(M) ?? 1;
  const x = /* @__PURE__ */ new Map();
  for (const M of n) {
    const P = i.get(M);
    x.set(M, (g.get(h.rank.get(P) ?? 0) ?? 0) + (p.get(M) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const M of r) (x.get(M.from) ?? 0) > (x.get(M.to) ?? 0) && v.add(M.id);
  const w = Math.max(0, k - 1);
  if (t === "units") return { rank: x, reversed: v, breaks: b, maxRank: w };
  const S = /* @__PURE__ */ new Map();
  for (const M of e.nodes) {
    if (M.group === null || !o.has(M.group)) continue;
    const P = x.get(M.id) ?? 0, _ = S.get(M.group);
    S.set(M.group, _ ? [Math.min(_[0], P), Math.max(_[1], P)] : [P, P]);
  }
  const O = [];
  for (let M = 1; M <= w; M++) [...S.values()].some(([P, _]) => P < M && M <= _) || O.push(M);
  return { rank: x, reversed: v, breaks: O, maxRank: w };
}
function $n(e, t) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(e) && n(t) ? Z.nodeGap : n(e) || n(t) ? (Z.nodeGap + Z.dummyGap) / 2 : Z.dummyGap;
}
function sv(e) {
  const t = e.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((y) => y.id));
  for (const { node: y, layer: j } of e.nodes) {
    const W = t ? y.height : y.width, D = { key: `n:${y.id}`, kind: "node", layer: j, c: W, m: t ? y.width : y.height, anchor: W / 2, group: y.group !== null && o.has(y.group) ? y.group : null, node: y, pos: 0, offset: 0 };
    n.push(D), s.set(D.key, D);
  }
  for (const y of e.anchors) {
    const j = Math.max(Z.thin, Z.corridorShare * y.corridor), W = { key: y.key, kind: "anchor", layer: y.layer, c: j, m: 0, anchor: j / 2, group: null, pos: 0, offset: 0, ...y.pin ? { pin: y.pin } : {} };
    n.push(W), s.set(W.key, W);
  }
  const i = /* @__PURE__ */ new Map();
  for (const y of n) {
    if (y.group === null) continue;
    const j = i.get(y.group);
    i.set(y.group, j ? { first: Math.min(j.first, y.layer), last: Math.max(j.last, y.layer) } : { first: y.layer, last: y.layer });
  }
  const r = Math.min(0, ...n.map((y) => y.layer));
  for (const y of e.groups)
    i.has(y.id) || (n.push({ key: `h:${y.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: y.id, pos: 0, offset: 0 }), i.set(y.id, { first: r, last: r }));
  const a = [];
  for (const y of e.edges) {
    const j = s.get(y.from), W = s.get(y.to);
    if (!j || !W || j.layer >= W.layer) continue;
    const D = y.edge, B = j.group, F = W.group, H = j.layer, lt = W.layer, ut = (H + lt) / 2;
    let Et = H + 1;
    for (let bt = H + 1; bt < lt; bt += 2) Math.abs(bt - ut) < Math.abs(Et - ut) && (Et = bt);
    const Ct = [j];
    let ce = null, Ae = null;
    const Ht = Math.max(Z.lineHalf, Z.corridorShare * 0.5 * D.corridor);
    for (let bt = H + 1; bt < lt; bt++) {
      let Yt = null;
      const bn = B !== null ? i.get(B) : void 0, Ve = F !== null ? i.get(F) : void 0;
      if (B !== null && B === F) Yt = B;
      else {
        const ue = bn !== void 0 && bt <= bn.last, Yn = Ve !== void 0 && bt >= Ve.first;
        ue && Yn ? Yt = bt - H <= lt - bt ? B : F : ue ? Yt = B : Yn && (Yt = F);
      }
      let Re;
      if (bt === Et && y.labelled && D.label) {
        const ue = D.labelGap + D.statusRoom;
        Re = t ? { key: `l:${D.id}`, kind: "label", layer: bt, c: D.label.height + ue + Ht, m: D.label.width + 2 * Z.labelPadMain, anchor: D.label.height + ue, group: Yt, pos: 0, offset: 0 } : { key: `l:${D.id}`, kind: "label", layer: bt, c: Ht + ue + D.label.width, m: D.label.height + 2 * Z.labelPadMain, anchor: Ht, group: Yt, pos: 0, offset: 0 }, ce = Re;
      } else {
        const ue = Math.max(Z.thin, Z.corridorShare * D.corridor);
        Re = { key: `d:${D.id}:${String(bt)}`, kind: "dummy", layer: bt, c: ue, m: 0, anchor: ue / 2, group: Yt, pos: 0, offset: 0 };
      }
      bt === Et && (Ae = Re), n.push(Re), Ct.push(Re);
    }
    Ct.push(W), a.push({ id: D.id, edge: D, elements: Ct, labelEl: ce, midEl: Ae ?? j });
  }
  const l = new Map(e.groups.map((y) => [y.id, y.labelWidth])), c = e.flip === !0 && !t, h = t || c ? 0 : Z.groupHeader, u = c ? Z.groupHeader : 0;
  if (!t)
    for (const [y, j] of i) {
      const W = c ? a.some((B) => B.elements.some((F, H) => H + 1 < B.elements.length && F.layer === j.last && F.group === y && B.elements[H + 1].group !== y)) : a.some((B) => B.elements.some((F, H) => H > 0 && F.layer === j.first && F.group === y && B.elements[H - 1].group !== y)), D = c ? j.last : j.first;
      W && n.push({ key: `t:${y}`, kind: "title", layer: D, c: l.get(y) ?? 0, m: 0, anchor: 0, group: y, pos: 0, offset: 0 });
    }
  const d = Math.min(...n.map((y) => y.layer)), f = Math.max(...n.map((y) => y.layer));
  for (const [y, j] of i)
    for (let W = j.first; W <= j.last; W++)
      n.some((D) => D.layer === W && D.group === y) || n.push({ key: `h:${y}:${String(W)}`, kind: "hold", layer: W, c: 0, m: 0, anchor: 0, group: y, pos: 0, offset: 0 });
  const p = Array.from({ length: f - d + 1 }, () => []);
  for (const y of n) p[y.layer - d]?.push(y);
  const m = (y) => y - d, g = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map(), x = (y, j, W) => {
    let D = k.get(y);
    D || (D = /* @__PURE__ */ new Map(), k.set(y, D)), D.set(j, W);
  };
  for (const y of a)
    for (let j = 0; j + 1 < y.elements.length; j++) {
      const W = y.elements[j], D = y.elements[j + 1];
      b.set(W, [...b.get(W) ?? [], D]), g.set(D, [...g.get(D) ?? [], W]);
      const B = W.kind !== "node" && D.kind !== "node" ? 8 : W.kind !== "node" || D.kind !== "node" ? 2 : 1;
      x(W, D, B), x(D, W, B);
    }
  const v = e.nodes.map(({ node: y }) => s.get(`n:${y.id}`)).filter((y) => y !== void 0);
  av(p, g, b, v, a);
  const w = /* @__PURE__ */ new Map();
  for (const [y, j] of i) w.set(y, { group: y, first: j.first, last: j.last, members: n.filter((W) => W.group === y), size: 0, top: 0 });
  cv(p, a, w, m), hv(a);
  for (const y of w.values()) uv(y, p, m, g, b, k, t, l.get(y.group) ?? 0);
  dv(p, w, g, b, k);
  const S = (y) => {
    if (y.group !== null) {
      const j = w.get(y.group);
      if (j) return j.top + y.offset;
    }
    return y.pos;
  };
  fv(a, p, m, w, S);
  const O = pv(a, S), M = /* @__PURE__ */ new Map();
  for (const y of a) {
    const j = y.elements[0], W = y.elements[y.elements.length - 1], D = [{ layer: j.layer, m: 0, c: O.get(`out:${y.id}`) ?? S(j) + j.anchor, el: j, side: "start" }];
    for (let B = 1; B + 1 < y.elements.length; B++) {
      const F = y.elements[B], H = S(F) + F.anchor;
      F.kind === "label" ? D.push({ layer: F.layer, m: 0, c: H, el: F, side: "start" }, { layer: F.layer, m: 0, c: H, el: F, side: "end" }) : D.push({ layer: F.layer, m: 0, c: H, el: F, side: "through" });
    }
    D.push({ layer: W.layer, m: 0, c: O.get(`in:${y.id}`) ?? S(W) + W.anchor, el: W, side: "end" });
    for (let B = 1; B < D.length; B++) {
      const F = D[B], H = D[B - 1];
      (F.el.kind === "dummy" && Math.abs(F.c - H.c) < Z.snap || Math.abs(F.c - H.c) < 0.5) && (F.c = H.c);
    }
    for (let B = D.length - 2; B > 0; B--) {
      const F = D[B], H = D[B + 1];
      F.el.kind === "dummy" && Math.abs(F.c - H.c) < Z.snap && (F.c = H.c);
    }
    for (let B = 1; B < D.length; B++) {
      const F = D[B], H = D[B - 1];
      F.el.kind === "node" && Math.abs(F.c - H.c) < 2 && (F.c = H.c);
    }
    M.set(y.id, D);
  }
  const P = [];
  for (const [y, j] of M)
    for (let W = 0; W + 1 < j.length; W++) {
      const D = j[W], B = j[W + 1];
      D.layer === B.layer || Math.abs(D.c - B.c) < 0.5 || P.push({ chain: y, index: W, layer: D.layer, a: D, b: B, lo: 0, hi: 0, lane: 0 });
    }
  const _ = /* @__PURE__ */ new Map();
  for (const y of P) _.set(y.layer, [..._.get(y.layer) ?? [], y]);
  const A = /* @__PURE__ */ new Map(), R = (y, j) => y.el.kind === "node" ? j === "start" ? Z.startClear : Z.endClear : y.el.kind === "label" ? Z.corner : 0;
  for (const [y, j] of _) {
    const W = ov(j.map((B) => [Math.min(B.a.c, B.b.c) - Z.laneGap / 2, Math.max(B.a.c, B.b.c) + Z.laneGap / 2]));
    let D = Math.max(...j.map((B) => R(B.a, "start") + R(B.b, "end"))) + 2 * Z.corner + (W - 1) * Z.laneGap;
    for (const B of w.values())
      B.last === y && (D += Z.groupPad + Z.bendClear + u), B.first === y + 1 && (D += Z.groupPad + Z.bendClear + h);
    A.set(m(y + 1), D);
  }
  const G = p.map((y) => Math.max(0, ...y.map((j) => j.m))), N = /* @__PURE__ */ new Map(), et = /* @__PURE__ */ new Map();
  for (const y of w.values())
    N.set(y.group, Z.groupPad + h), et.set(y.group, Z.groupPad + u);
  const st = [...w.values()].map((y) => ({ ...y, first: m(y.first), last: m(y.last) })), at = [];
  for (const y of a) {
    const j = y.elements[0], W = y.elements[y.elements.length - 1], D = y.edge.run ?? 0;
    D > 0 && j.kind === "node" && W.kind === "node" && at.push({ a: m(j.layer), b: m(W.layer), half: (j.m + W.m) / 2, run: D });
  }
  let ot = ma(p, G, st, N, et, t, A, at);
  if (t) {
    let y = !1;
    for (const j of st) {
      const W = pa(j, ot, G, et) - fa(j, ot, G, N), D = (l.get(j.group) ?? 0) + 2 * Z.groupPad;
      if (W < D) {
        const B = (D - W) / 2;
        N.set(j.group, (N.get(j.group) ?? 0) + B), et.set(j.group, (et.get(j.group) ?? 0) + B), y = !0;
      }
    }
    y && (ot = ma(p, G, st, N, et, t, A, at));
  }
  const nt = (y) => ot[m(y.layer)] ?? 0, dt = /* @__PURE__ */ new Map();
  for (const y of v) dt.set(y.node?.id ?? y.key, { m: nt(y) - y.m / 2, c: S(y), mw: y.m, cw: y.c });
  const X = /* @__PURE__ */ new Map();
  for (const y of st) {
    const j = fa(y, ot, G, N), W = pa(y, ot, G, et);
    let D = 1 / 0, B = -1 / 0;
    for (const ut of y.members) {
      if (ut.kind === "hold" || ut.kind === "title") continue;
      const Et = ot[m(ut.layer)] ?? 0;
      D = Math.min(D, Et - ut.m / 2), B = Math.max(B, Et + ut.m / 2);
    }
    let F = D === 1 / 0 ? j : D - Z.groupPad - h, H = B === -1 / 0 ? W : B + Z.groupPad + u;
    const lt = t ? (l.get(y.group) ?? 0) + 2 * Z.groupPad : 0;
    if (H - F < lt) {
      const ut = (lt - (H - F)) / 2;
      F = Math.max(j, F - ut), H = Math.min(W, Math.max(H + ut, F + lt));
    }
    X.set(y.group, { m: F, c: y.top, mw: H - F, cw: y.size });
  }
  for (const y of M.values())
    for (const j of y) {
      const W = j.el, D = nt(W), B = W.node?.attach, F = j.c - S(W);
      W.kind === "node" ? j.m = j.side === "start" ? D + W.m / 2 - (B?.far(F, W.c) ?? 0) : D - W.m / 2 + (B?.near(F, W.c) ?? 0) : W.kind === "label" ? j.m = j.side === "start" ? D - W.m / 2 : D + W.m / 2 : j.m = D;
    }
  const K = /* @__PURE__ */ new Map();
  for (const y of a) for (const j of y.elements) j.kind !== "node" && K.set(j, y.id);
  const xt = [...X.values()];
  for (const y of P) {
    const j = Math.min(y.a.c, y.b.c) - Z.bendClear, W = Math.max(y.a.c, y.b.c) + Z.bendClear, D = (H, lt) => lt > j && H < W;
    let B = y.a.m, F = y.b.m;
    y.a.el.kind === "node" ? B = nt(y.a.el) + y.a.el.m / 2 + Z.startClear : y.a.el.kind === "label" && (B = y.a.m + Z.corner), y.b.el.kind === "node" ? F = nt(y.b.el) - y.b.el.m / 2 - Z.endClear : y.b.el.kind === "label" && (F = y.b.m - Z.corner);
    for (const H of p[m(y.a.layer)] ?? [])
      H === y.a.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === y.chain || D(S(H), S(H) + H.c) && (B = Math.max(B, nt(H) + H.m / 2 + Z.bendClear));
    for (const H of p[m(y.b.layer)] ?? [])
      H === y.b.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === y.chain || D(S(H), S(H) + H.c) && (F = Math.min(F, nt(H) - H.m / 2 - Z.bendClear));
    for (const H of xt) {
      if (!D(H.c, H.c + H.cw)) continue;
      const lt = H.m, ut = H.m + H.mw;
      lt > y.a.m && lt < y.b.m && (F = Math.min(F, lt - Z.bendClear)), ut > y.a.m && ut < y.b.m && (B = Math.max(B, ut + Z.bendClear));
    }
    if (F - B < 2) {
      const H = (ot[m(y.a.layer)] ?? 0) + (G[m(y.a.layer)] ?? 0) / 2, lt = (ot[m(y.b.layer)] ?? 0) - (G[m(y.b.layer)] ?? 0) / 2, ut = Math.min(y.b.m - 1, Math.max(y.a.m + 1, (H + lt) / 2));
      B = ut - 1, F = ut + 1;
    }
    y.lo = B, y.hi = F;
  }
  for (const y of _.values()) iv(y);
  const J = /* @__PURE__ */ new Map();
  for (const y of a) {
    const j = M.get(y.id) ?? [], W = /* @__PURE__ */ new Map();
    for (const Ht of P) Ht.chain === y.id && W.set(Ht.index, Ht.lane);
    const D = [];
    j.forEach((Ht, bt) => {
      D.push({ m: Ht.m, c: Ht.c });
      const Yt = W.get(bt), bn = j[bt + 1];
      Yt !== void 0 && bn && D.push({ m: Yt, c: Ht.c }, { m: Yt, c: bn.c });
    });
    const B = Hs(Gs(D));
    let F = null, H = null;
    const lt = y.edge.label;
    if (lt && y.labelEl) {
      const Ht = nt(y.labelEl), bt = S(y.labelEl) + y.labelEl.anchor;
      t ? (F = { m: Ht - lt.width / 2, c: bt - y.edge.labelGap - lt.height, mw: lt.width, cw: lt.height }, H = { ...F, c: F.c - y.edge.statusRoom }) : (F = { m: Ht - lt.height / 2, c: bt + y.edge.labelGap, mw: lt.height, cw: lt.width }, H = { ...F, c: F.c + y.edge.statusRoom });
    }
    const ut = j[0], Et = j[j.length - 1], Ct = y.midEl, ce = j.find((Ht) => Ht.el === Ct), Ae = Ct === y.elements[0] || !ce ? { m: ut.m, c: ut.c } : { m: nt(Ct), c: ce.c };
    J.set(y.id, { cubics: B, first: { m: ut.m, c: ut.c }, last: { m: Et.m, c: Et.c }, label: F, labelAside: H, mid: Ae });
  }
  let tt = 1 / 0, z = -1 / 0, U = 1 / 0, it = -1 / 0;
  const Q = (y) => {
    tt = Math.min(tt, y.m), z = Math.max(z, y.m + y.mw), U = Math.min(U, y.c), it = Math.max(it, y.c + y.cw);
  };
  for (const y of dt.values()) Q(y);
  for (const y of X.values()) Q(y);
  for (const y of J.values()) {
    for (const j of y.cubics) for (const W of j) Q({ m: W.m, c: W.c, mw: 0, cw: 0 });
    y.label && Q(y.label), y.labelAside && Q(y.labelAside);
  }
  for (const y of p) for (const j of y) j.kind === "anchor" && Q({ m: nt(j), c: S(j), mw: 0, cw: j.c });
  return tt === 1 / 0 && (tt = 0, z = 0, U = 0, it = 0), { nodes: dt, groups: X, chains: J, extent: { m0: tt, m1: z, c0: U, c1: it } };
}
function ov(e) {
  const t = [];
  for (const [o, i] of e) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let n = 0, s = 0;
  for (const [, o] of t)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function iv(e) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], n = e.slice().sort((i, r) => t(i)[0] - t(r)[0]), s = [];
  let o = -1 / 0;
  for (const i of n) {
    const [r, a] = t(i), l = s[s.length - 1];
    l && r < o + Z.laneGap ? (l.push(i), o = Math.max(o, a)) : (s.push([i]), o = a);
  }
  for (const i of s) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), l = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), c = [...a, ...l], h = Math.max(...c.map((f) => f.lo)), u = Math.min(...c.map((f) => f.hi)), d = c.length;
    if (d === 1 || u - h >= 0) {
      const f = Math.max(0, u - h), p = d > 1 ? Math.min(Z.laneGap * 1.5, f / (d - 1)) : 0, m = (h + u) / 2;
      c.forEach((g, b) => {
        g.lane = d === 1 ? (g.lo + g.hi) / 2 : m + (b - (d - 1) / 2) * p;
      });
    } else
      for (const f of c) f.lane = (f.lo + f.hi) / 2;
  }
}
function Gs(e) {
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
function fa(e, t, n, s) {
  return (t[e.first] ?? 0) - (n[e.first] ?? 0) / 2 - (s.get(e.group) ?? 0);
}
function pa(e, t, n, s) {
  return (t[e.last] ?? 0) + (n[e.last] ?? 0) / 2 + (s.get(e.group) ?? 0);
}
function ma(e, t, n, s, o, i, r, a = []) {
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
function rv(e, t, n) {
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
function ga(e, t) {
  let n = 0;
  for (let s = 0; s + 1 < e.length; s++) n += rv(e, t, s);
  return n;
}
function Ts(e, t) {
  let n = 0;
  for (const s of e) for (const o of t) s > o && n++;
  return n;
}
function av(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const g = m.pop();
      if (i.has(g)) continue;
      i.set(g, r++);
      const b = n.get(g) ?? [];
      for (let k = b.length - 1; k >= 0; k--) m.push(b[k]);
    }
  };
  for (const p of e) for (const m of p) m.kind === "anchor" && (t.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (t.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of o) for (const m of p.elements) i.has(m) || i.set(m, r++);
  for (const p of e) for (const m of p) i.has(m) || i.set(m, r++);
  const l = /* @__PURE__ */ new Map(), c = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const g of e)
      for (const b of g) {
        if (b.group === null) continue;
        const k = m.get(b.group) ?? { sum: 0, n: 0 };
        k.sum += p(b), k.n += 1, m.set(b.group, k);
      }
    for (const [g, b] of m) l.set(g, b.sum / b.n);
  }, h = (p) => i.get(p) ?? 0;
  c(h);
  for (let p = 0; p < e.length; p++) e[p] = ba(e[p] ?? [], h, l);
  let u = e.map((p) => p.slice()), d = ga(e, n), f = 0;
  for (let p = 0; p < 24 && d > 0 && f < 4; p++) {
    const m = p % 2 === 0, g = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((w, S) => g.set(w, v.length > 1 ? S / (v.length - 1) : 0.5));
    const b = m ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const v of b) {
      const w = e[v] ?? [], S = (M) => {
        const _ = ((m ? t.get(M) : n.get(M)) ?? []).map((A) => g.get(A)).filter((A) => A !== void 0);
        return _.length === 0 ? g.get(M) ?? 0 : _.reduce((A, R) => A + R, 0) / _.length;
      }, O = new Map(w.map((M) => [M, S(M)]));
      e[v] = ba(w, (M) => O.get(M) ?? 0, l), e[v]?.forEach((M, P, _) => g.set(M, _.length > 1 ? P / (_.length - 1) : 0.5));
    }
    const k = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((w, S) => k.set(w, v.length > 1 ? S / (v.length - 1) : 0.5));
    c((v) => k.get(v) ?? 0), lv(e, t, n);
    const x = ga(e, n);
    x < d ? (d = x, u = e.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = u[p] ?? [];
}
function lv(e, t, n) {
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
          const d = o(h, t), f = o(u, t), p = o(h, n), m = o(u, n), g = Ts(d, f) + Ts(p, m);
          Ts(f, d) + Ts(m, p) < g && (l[c] = u, l[c + 1] = h, s.set(h, c + 1), s.set(u, c), r = !0);
        }
    }
    if (!r) break;
  }
}
function ba(e, t, n) {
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
function cv(e, t, n, s) {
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
function Wc(e, t) {
  const n = e?.reserve;
  return n ? t === "near" ? [Math.max(Z.portEdge, n.nearStart), Math.max(Z.portEdge, n.nearEnd)] : [Math.max(Z.portEdge, n.farStart), Math.max(Z.portEdge, n.farEnd)] : [Z.portEdge, Z.portEdge];
}
function Gc(e, t) {
  return Math.max(Z.portGap, Math.min(Z.portCorridorMax, e + t));
}
function hv(e) {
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
      const [c, h] = Wc(s.node, r), u = Math.max(0, ...a);
      i = Math.max(i, c + h + (l - 1) * Gc(u, u) + (l > 1 ? 0 : 2 * Z.portEdge));
    }
    i > s.c + 0.01 && (s.c = Math.ceil(i / 2) * 2, s.anchor = s.c / 2);
  }
}
function uv(e, t, n, s, o, i, r, a) {
  const l = new Set(e.members), c = [];
  for (let k = e.first; k <= e.last; k++) c.push((t[n(k)] ?? []).filter((x) => l.has(x)));
  for (const k of c) {
    let x = 0;
    k.forEach((v, w) => {
      w > 0 && (x += $n(k[w - 1], v)), v.offset = x, x += v.c;
    });
  }
  for (let k = 0; k < 30; k++) {
    const x = k % 2 === 0 ? c : c.slice().reverse();
    for (const v of x)
      v.forEach((w, S) => {
        if (w.kind === "title") return;
        const O = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((G) => l.has(G));
        let M = w.offset;
        if (O.length > 0) {
          let G = 0, N = 0;
          for (const et of O) {
            const st = i.get(w)?.get(et) ?? 1;
            G += st * (et.offset + et.anchor), N += st;
          }
          M = G / N - w.anchor;
        }
        const P = v[S - 1], _ = v[S + 1], A = P ? P.offset + P.c + $n(P, w) : -1 / 0, R = _ ? _.offset - w.c - $n(w, _) : 1 / 0;
        w.offset = Math.min(Math.max(M, A), Math.max(A, R));
      });
  }
  const h = c.find((k) => k.some((x) => x.kind === "title")), u = h?.find((k) => k.kind === "title");
  if (h && u) {
    const k = e.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    u.offset = k.length > 0 ? Math.min(...k.map((w) => w.offset)) : 0;
    let x = u.offset + u.c, v = u;
    for (const w of h)
      w === u || w.kind === "hold" || (w.offset = Math.max(w.offset, x + $n(v, w)), x = w.offset + w.c, v = w);
  }
  let d = 1 / 0, f = -1 / 0;
  for (const k of e.members)
    k.kind !== "hold" && (d = Math.min(d, k.offset), f = Math.max(f, k.offset + k.c));
  d === 1 / 0 && (d = 0, f = 0);
  const p = Z.groupPad + (r ? Z.groupHeader : 0);
  let m = f - d;
  const g = r ? Z.groupHeader : a;
  let b = 0;
  m < g && (b = (g - m) / 2, m = g);
  for (const k of e.members) k.offset = k.kind === "hold" ? p + b : k.offset - d + p + b;
  e.size = p + m + Z.groupPad;
}
function dv(e, t, n, s, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const b of t.values()) {
    const k = { kind: "block", block: b, top: 0 };
    i.push(k);
    for (const x of b.members) r.set(x, k);
  }
  for (const b of e)
    for (const k of b) {
      if (r.has(k)) continue;
      const x = { kind: "el", el: k, top: 0 };
      i.push(x), r.set(k, x);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
  for (const b of i)
    l.set(b, /* @__PURE__ */ new Map()), c.set(b, /* @__PURE__ */ new Map());
  for (const b of e)
    for (let k = 0; k + 1 < b.length; k++) {
      const x = b[k], v = b[k + 1], w = r.get(x), S = r.get(v);
      if (w === S) continue;
      const O = w.kind === "block" || S.kind === "block" ? Z.blockGap : $n(x, v), M = c.get(w)?.get(S) ?? -1 / 0;
      O > M && (c.get(w)?.set(S, O), l.get(S)?.set(w, O));
    }
  const h = new Map(i.map((b) => [b, l.get(b)?.size ?? 0])), u = i.filter((b) => h.get(b) === 0), d = [];
  for (; u.length > 0; ) {
    const b = u.shift();
    d.push(b);
    for (const k of c.get(b)?.keys() ?? []) {
      const x = (h.get(k) ?? 0) - 1;
      h.set(k, x), x === 0 && u.push(k);
    }
  }
  if (d.length < i.length) {
    const b = new Set(d);
    for (const k of i) b.has(k) || d.push(k);
  }
  for (const b of d) {
    let k = 0;
    for (const [x, v] of l.get(b) ?? []) k = Math.max(k, x.top + a(x) + v);
    b.top = k;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, k] of r) f.set(b, k.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of i) {
    const k = [], x = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of x)
      for (const w of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const S = r.get(w);
        !S || S === b || k.push({ own: f.get(v) ?? 0, other: S, otherRel: f.get(w) ?? 0, w: o.get(v)?.get(w) ?? 1 });
      }
    p.set(b, k);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of i) m.set(b, { preds: [...l.get(b) ?? []], succs: [...c.get(b) ?? []] });
  const g = d.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const k = b % 2 === 0 ? d : g;
    let x = 0;
    for (const v of k) {
      const w = p.get(v) ?? [];
      if (w.length === 0) continue;
      let S = 0, O = 0;
      for (const G of w)
        S += G.w * (G.other.top + G.otherRel - G.own), O += G.w;
      const M = S / O;
      let P = -1 / 0, _ = 1 / 0;
      const A = m.get(v);
      for (const [G, N] of A?.preds ?? []) P = Math.max(P, G.top + a(G) + N);
      for (const [G, N] of A?.succs ?? []) _ = Math.min(_, G.top - a(v) - N);
      P > _ && (_ = P);
      const R = Math.min(Math.max(M, P), _);
      x = Math.max(x, Math.abs(R - v.top)), v.top = R;
    }
    if (x < 0.05 && b > 4) break;
  }
  for (const b of i)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function fv(e, t, n, s, o) {
  const i = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return u ? u.top + u.size + Z.blockGap : o(c) + c.c + $n(c, h);
  }, r = (c, h) => {
    const u = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return u ? u.top - Z.blockGap : o(c) - $n(h, c);
  }, a = (c, h) => {
    const u = t[n(c.layer)] ?? [], d = u.indexOf(c), f = u[d - 1], p = u[d + 1], m = o(c) + h;
    if (f && i(f, c) > m + 0.01 || p && m + c.c > r(p, c) + 0.01) return !1;
    const g = c.group !== null ? s.get(c.group) : void 0;
    if (g) {
      const b = c.offset + h;
      if (b < Z.groupPad - 0.01 || b + c.c > g.size - Z.groupPad + 0.01) return !1;
      c.offset = b;
    } else c.pos += h;
    return !0;
  }, l = (c) => c.kind === "node" ? o(c) + (c.node?.attach?.centre(c.c) ?? c.c / 2) : o(c) + c.anchor;
  for (let c = 0; c < 3; c++)
    for (const h of e)
      for (let u = 1; u + 1 < h.elements.length; u++) {
        const d = h.elements[u];
        if (d.kind !== "dummy" && d.kind !== "label") continue;
        const f = o(d) + d.anchor, p = [l(h.elements[u - 1]) - f, l(h.elements[u + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < Z.straightReach).sort((m, g) => Math.abs(m) - Math.abs(g));
        for (const m of p) if (a(d, m)) break;
      }
}
function pv(e, t) {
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
      l.sort((O, M) => O.other - M.other || O.key.localeCompare(M.key));
      const c = t(i), [h, u] = Wc(i.node, a), d = i.node?.span?.(a, i.c), f = c + (d ? d[0] : h), p = c + (d ? d[1] : i.c - u), m = Math.min(Math.max(f, c + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), g = l.length;
      if (g === 1) {
        const O = l[0];
        n.set(O.key, m);
        continue;
      }
      const b = [];
      for (let O = 0; O + 1 < g; O++) b.push(Math.max(Z.portSpread, Gc(l[O].corridor, l[O + 1].corridor)));
      const k = b.reduce((O, M) => O + M, 0), x = k > 0 ? Math.min(1, Math.max(0, p - f) / k) : 0, v = k * x;
      let w = m - v / 2;
      w < f && (w = f), w + v > p && (w = Math.max(f, p - v));
      let S = w;
      l.forEach((O, M) => {
        n.set(O.key, S), S += (b[M] ?? 0) * x;
      });
    }
  return n;
}
function va(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const Ps = 0.5523;
function Hs(e) {
  const t = [];
  if (e.length < 2) return t;
  let n = e[0];
  for (let s = 1; s < e.length; s++) {
    const o = e[s], i = e[s + 1];
    if (!i) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && t.push(va(n, o));
      break;
    }
    const r = e[s - 1], a = Math.hypot(o.m - r.m, o.c - r.c), l = Math.hypot(i.m - o.m, i.c - o.c), c = Math.min(Z.corner, a / 2, l / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, u = { m: (i.m - o.m) / (l || 1), c: (i.c - o.c) / (l || 1) }, d = { m: o.m - h.m * c, c: o.c - h.c * c }, f = { m: o.m + u.m * c, c: o.c + u.c * c };
    Math.hypot(d.m - n.m, d.c - n.c) > 0.01 && t.push(va(n, d)), c > 0.01 && t.push([d, { m: d.m + h.m * c * Ps, c: d.c + h.c * c * Ps }, { m: f.m - u.m * c * Ps, c: f.c - u.c * c * Ps }, f]), n = f;
  }
  return t;
}
function yi(e, t) {
  return Math.max(0, e.bands.findIndex(([n, s]) => t >= n && t <= s));
}
function mv(e) {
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
function wi(e, t, n) {
  const s = e.direction === "right", o = new Set(e.nodes.map((z) => z.id)), r = e.edges.filter((z) => o.has(z.from) && o.has(z.to) && z.from !== z.to).map((z) => {
    const U = t.reversed.has(z.id), it = U ? z.to : z.from, Q = U ? z.from : z.to;
    return { edge: z, u: it, v: Q, reversed: U, bu: yi(n, t.rank.get(it) ?? 0), bv: yi(n, t.rank.get(Q) ?? 0) };
  }), a = r.filter((z) => z.bu !== z.bv), l = (z) => z.bv === z.bu + 1, c = [];
  n.bands.forEach(([z, U], it) => {
    const Q = a.some((F) => F.bv === it) ? 1 : 0, y = { right: s, flip: n.bands.length > 1 && it % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, j = /* @__PURE__ */ new Set();
    for (const F of e.nodes) {
      const H = t.rank.get(F.id) ?? 0;
      H < z || H > U || (j.add(F.id), y.nodes.push({ node: F, layer: 2 * (H - z + Q) }));
    }
    const W = new Set(e.nodes.filter((F) => j.has(F.id) && F.group !== null).map((F) => F.group));
    y.groups = e.groups.filter((F) => W.has(F.id) || it === 0 && !e.nodes.some((H) => H.group === F.id));
    const D = 2 * (U - z + Q + 1), B = (F) => 2 * ((t.rank.get(F) ?? 0) - z + Q);
    for (const F of r)
      if (F.bu === it && F.bv === it) y.edges.push({ edge: F.edge, from: `n:${F.u}`, to: `n:${F.v}`, labelled: !0 });
      else if (F.bu === it) {
        const H = `x:${F.edge.id}`, lt = l(F);
        y.anchors.push({ key: H, layer: lt ? B(F.u) + 2 : D, corridor: F.edge.corridor, ...lt ? { pin: "last" } : {} }), y.edges.push({ edge: F.edge, from: `n:${F.u}`, to: H, labelled: !0 });
      } else if (F.bv === it) {
        const H = `e:${F.edge.id}`, lt = l(F);
        y.anchors.push({ key: H, layer: lt ? B(F.v) - 2 : 0, corridor: F.edge.corridor, ...lt ? { pin: "first" } : {} }), y.edges.push({ edge: F.edge, from: H, to: `n:${F.v}`, labelled: !1 });
      }
    c.push(sv(y));
  });
  const h = n.bands.length > 1;
  for (let z = 1; z < c.length; z += 2) h && (c[z] = mv(c[z]));
  const u = (z) => z % 2 === 0 ? "high" : "low", d = (z) => z % 2 === 0 ? "low" : "high", f = (z) => u(z.bu) === d(z.bv) && !l(z), p = Math.min(Z.gutterLaneMax, Math.max(Z.laneGap, ...a.map((z) => Z.corridorShare * z.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const z of a) {
    if (f(z)) continue;
    const U = z.bv - 1;
    m.set(U, [...m.get(U) ?? [], z]);
  }
  const g = Math.max(0, ...c.map((z) => z.extent.m1 - z.extent.m0)), b = [];
  let k = 0;
  c.forEach((z, U) => {
    const it = U % 2 === 1 && h ? g - z.extent.m1 : -z.extent.m0;
    b.push({ dm: it, dc: k - z.extent.c0 });
    const Q = m.get(U)?.length ?? 0;
    k += z.extent.c1 - z.extent.c0 + 2 * Z.gutterPad + Math.max(0, Q - 1) * p;
  });
  const x = (z, U) => ({ m: U.m + (b[z]?.dm ?? 0), c: U.c + (b[z]?.dc ?? 0) }), v = (z, U) => ({ ...U, m: U.m + (b[z]?.dm ?? 0), c: U.c + (b[z]?.dc ?? 0) }), w = (z) => {
    const U = c[z.bu]?.chains.get(z.edge.id);
    return U ? x(z.bu, U.last) : { m: 0, c: 0 };
  }, S = (z) => {
    const U = c[z.bv]?.chains.get(z.edge.id);
    return U ? x(z.bv, U.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const z of ["high", "low"]) {
    const U = a.filter((Q) => !l(Q) && (u(Q.bu) === z || d(Q.bv) === z)), it = (Q) => f(Q) ? Math.abs(S(Q).c - w(Q).c) : 1 / 0;
    U.sort((Q, y) => it(Q) - it(y) || w(Q).c - w(y).c || Q.edge.id.localeCompare(y.edge.id)), U.forEach((Q, y) => O.set(`${z}|${Q.edge.id}`, z === "high" ? g + Z.lanePad + y * Z.laneGap : -20 - y * Z.laneGap));
  }
  const M = /* @__PURE__ */ new Map();
  for (const [z, U] of m) {
    const it = (W) => l(W) ? Math.abs(S(W).m - w(W).m) : 1e9 + w(W).c, Q = U.slice().sort((W, D) => it(D) - it(W) || W.edge.id.localeCompare(D.edge.id)), y = c[z], j = (b[z]?.dc ?? 0) + (y?.extent.c1 ?? 0) + Z.gutterPad;
    Q.forEach((W, D) => M.set(W, j + (Q.length - 1 - D) * p));
  }
  const P = (z) => s ? { x: z.m, y: z.c } : { x: z.c, y: z.m }, _ = (z) => s ? { x: z.m, y: z.c, width: z.mw, height: z.cw } : { x: z.c, y: z.m, width: z.cw, height: z.mw }, A = /* @__PURE__ */ new Map(), R = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map();
  c.forEach((z, U) => {
    for (const [it, Q] of z.nodes) {
      const y = v(U, Q);
      A.set(it, _(y));
      const j = t.rank.get(it) ?? 0, W = N.get(j);
      N.set(j, W ? { m0: Math.min(W.m0, y.m), m1: Math.max(W.m1, y.m + y.mw), c0: Math.min(W.c0, y.c), c1: Math.max(W.c1, y.c + y.cw) } : { m0: y.m, m1: y.m + y.mw, c0: y.c, c1: y.c + y.cw });
    }
    for (const [it, Q] of z.groups) {
      const y = _(v(U, Q));
      R.has(it) || R.set(it, y), G.set(it, [...G.get(it) ?? [], y]);
    }
  });
  const et = (z, U) => U.map((it) => x(z, it)), st = /* @__PURE__ */ new Map();
  for (const z of r) {
    const U = c[z.bu]?.chains.get(z.edge.id);
    if (!U) continue;
    let it = U.cubics.map((H) => et(z.bu, H)), Q = x(z.bu, U.mid);
    const y = U.label ? v(z.bu, U.label) : null, j = U.labelAside ? v(z.bu, U.labelAside) : null;
    if (z.bu !== z.bv) {
      const H = c[z.bv]?.chains.get(z.edge.id);
      if (!H) continue;
      const lt = x(z.bu, U.last), ut = x(z.bv, H.first), Et = O.get(`${u(z.bu)}|${z.edge.id}`) ?? g;
      if (l(z)) {
        const Ct = M.get(z) ?? (lt.c + ut.c) / 2;
        it.push(...Hs(Gs([lt, { m: lt.m, c: Ct }, { m: ut.m, c: Ct }, ut]))), U.label || (Q = { m: (lt.m + ut.m) / 2, c: Ct });
      } else if (f(z))
        it.push(...Hs(Gs([lt, { m: Et, c: lt.c }, { m: Et, c: ut.c }, ut]))), U.label || (Q = { m: Et, c: (lt.c + ut.c) / 2 });
      else {
        const Ct = O.get(`${d(z.bv)}|${z.edge.id}`) ?? 0, ce = M.get(z) ?? lt.c;
        it.push(...Hs(Gs([lt, { m: Et, c: lt.c }, { m: Et, c: ce }, { m: Ct, c: ce }, { m: Ct, c: ut.c }, ut]))), U.label || (Q = { m: Et, c: (lt.c + ce) / 2 });
      }
      it.push(...H.cubics.map((Ct) => et(z.bv, Ct)));
    }
    if (z.reversed && (it = it.slice().reverse().map((H) => [H[3], H[2], H[1], H[0]])), it.length === 0) continue;
    const W = it.map((H) => H.map(P)), D = W[W.length - 1];
    let B = { x: D[3].x - D[2].x, y: D[3].y - D[2].y };
    Math.hypot(B.x, B.y) < 0.01 && (B = { x: D[3].x - D[0].x, y: D[3].y - D[0].y });
    const F = Math.hypot(B.x, B.y) || 1;
    st.set(z.edge.id, {
      id: z.edge.id,
      segments: W,
      mid: P(Q),
      axis: s ? "horizontal" : "vertical",
      label: y ? _(y) : null,
      labelAside: j ? _(j) : null,
      start: W[0][0],
      end: D[3],
      endDirection: { x: B.x / F, y: B.y / F }
    });
  }
  let at = 1 / 0, ot = 1 / 0, nt = -1 / 0, dt = -1 / 0;
  const X = (z) => {
    at = Math.min(at, z.x), ot = Math.min(ot, z.y), nt = Math.max(nt, z.x + z.width), dt = Math.max(dt, z.y + z.height);
  };
  for (const z of A.values()) X(z);
  for (const z of G.values()) for (const U of z) X(U);
  for (const z of st.values()) {
    z.label && X(z.label), z.labelAside && X(z.labelAside);
    for (const U of z.segments) for (const it of U) X({ x: it.x, y: it.y, width: 0, height: 0 });
  }
  at === 1 / 0 && (at = 0, ot = 0, nt = 0, dt = 0);
  const K = Z.margin - at, xt = Z.margin - ot, J = (z) => ({ x: z.x + K, y: z.y + xt, width: z.width, height: z.height }), tt = (z) => ({ x: z.x + K, y: z.y + xt });
  for (const [z, U] of A) A.set(z, J(U));
  for (const [z, U] of R) R.set(z, J(U));
  for (const [z, U] of G) G.set(z, U.map(J));
  for (const [z, U] of st)
    st.set(z, {
      ...U,
      segments: U.segments.map((it) => it.map(tt)),
      mid: tt(U.mid),
      label: U.label ? J(U.label) : null,
      labelAside: U.labelAside ? J(U.labelAside) : null,
      start: tt(U.start),
      end: tt(U.end)
    });
  return {
    layout: { direction: e.direction, width: nt - at + 2 * Z.margin, height: dt - ot + 2 * Z.margin, nodes: A, groups: R, groupParts: G, edges: st, bands: n.bands.length },
    rankExtent: N
  };
}
function xi(e, t, n) {
  const s = ct.height - 2 * ct.pad, o = ct.height * n - 2 * ct.pad;
  return Math.min(ct.maxScale, o / Math.max(1, e), s / Math.max(1, t));
}
function gv(e, t) {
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
function bv(e, t, n, s) {
  const o = n.direction === "right", i = n.aspect ?? 1, r = (v, w) => {
    let S = 1 / 0, O = -1 / 0, M = 1 / 0, P = -1 / 0;
    for (let _ = v; _ <= w; _++) {
      const A = e.rankExtent.get(_);
      A && (S = Math.min(S, A.m0), O = Math.max(O, A.m1), M = Math.min(M, A.c0), P = Math.max(P, A.c1));
    }
    return S === 1 / 0 ? { main: 0, cross: 0 } : { main: O - S, cross: P - M };
  }, a = e.layout, l = o ? a.width : a.height, c = o ? a.height : a.width, h = r(0, t.maxRank), u = Math.max(0, l - h.main), d = Math.max(0, c - h.cross), f = (v, w) => o ? xi(v, w, i) : xi(w, v, i), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), g = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(l, c), k = [], x = (v, w) => {
    if (!w) return !0;
    const S = Z.foldTie;
    return v.zoom > w.zoom * S ? !0 : w.zoom > v.zoom * S ? !1 : v.wraps !== w.wraps ? v.wraps < w.wraps : v.inner !== w.inner ? v.inner < w.inner : v.plan.bands.length < w.plan.bands.length;
  };
  for (const v of gv(t, (w, S) => r(w, S).main)) {
    let w = 0, S = 0;
    for (const [A, R] of v.bands) {
      const G = r(A, R);
      w = Math.max(w, G.main), S += G.cross + d * Z.bandSlack;
    }
    const O = v.bands.length;
    S += d * (1 - Z.bandSlack) + (O - 1) * (2 * Z.gutterPad + Z.laneGap), w += u + 2 * Z.lanePad + 2 * Z.laneGap;
    const M = (A) => yi(v, t.rank.get(A) ?? 0);
    let P = 0, _ = 0;
    for (const A of g) {
      if (M(A.from) === M(A.to)) continue;
      P++;
      const R = m.get(A.from) ?? null;
      R !== null && R === (m.get(A.to) ?? null) && _++;
    }
    k.push({ plan: v, zoom: f(w, S), wraps: P, inner: _ });
  }
  return k.sort((v, w) => x(v, w) ? -1 : x(w, v) ? 1 : 0), k.filter((v) => v.zoom > b * Z.foldEstimateSlack).slice(0, Z.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function vv(e) {
  const t = [];
  for (const n of e.edges.values()) {
    const s = [];
    n.segments.forEach((o, i) => {
      i === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), t.push(s);
  }
  return t;
}
function yv(e, t, n, s) {
  const o = (t.x - e.x) * (s.y - n.y) - (t.y - e.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((n.x - e.x) * (s.y - n.y) - (n.y - e.y) * (s.x - n.x)) / o, r = ((n.x - e.x) * (t.y - e.y) - (n.y - e.y) * (t.x - e.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function wv(e) {
  const t = vv(e);
  let n = 0, s = 0;
  const o = (e.width + e.height) / 2, i = t.map((c) => {
    let h = 0, u = 1 / 0, d = 1 / 0, f = -1 / 0, p = -1 / 0;
    return c.forEach((m, g) => {
      g > 0 && (h += Math.hypot(m.x - c[g - 1].x, m.y - c[g - 1].y)), u = Math.min(u, m.x), d = Math.min(d, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: u, y0: d, x1: f, y1: p };
  });
  let r = 0;
  for (let c = 0; c < t.length; c++)
    for (let h = c + 1; h < t.length; h++) {
      const u = i[c], d = i[h];
      if (u.x1 < d.x0 || d.x1 < u.x0 || u.y1 < d.y0 || d.y1 < u.y0) continue;
      const f = t[c], p = t[h];
      for (let m = 1; m < f.length; m++) {
        const g = f[m - 1], b = f[m], k = Math.min(g.x, b.x), x = Math.max(g.x, b.x), v = Math.min(g.y, b.y), w = Math.max(g.y, b.y);
        for (let S = 1; S < p.length; S++) {
          const O = p[S - 1], M = p[S];
          Math.max(O.x, M.x) < k || Math.min(O.x, M.x) > x || Math.max(O.y, M.y) < v || Math.min(O.y, M.y) > w || yv(g, b, O, M) && r++;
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
function xv(e) {
  return e.length + Z.scoreLong * e.long + Z.scoreCrossing * e.crossings + Z.scoreSplit * e.split + Z.scoreEmptyFrame * e.emptyFrame;
}
function kv(e) {
  const t = e.aspect ?? 1.7777777777777777, n = e.readable ?? Z.readableDefault, s = (l) => xi(l.width, l.height, t), o = e.nodes.length > Z.foldTryNodes, i = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (l, c, h) => {
    const u = wv(l);
    r.push({ layout: l, mode: c, bands: h, zoom: s(l), quality: u, score: xv(u) });
  };
  for (const l of i) {
    const c = Fc(e, l), h = wi(e, c, { bands: [[0, c.maxRank]] });
    if (a(h.layout, l, [[0, c.maxRank]]), c.maxRank === 0) continue;
    const u = s(h.layout), d = bv(h, c, e), f = e.nodes.length <= Z.foldTryNodes ? d : d.slice(0, 1);
    for (const p of f)
      u >= n && p.zoom < u / Z.textMuchSmaller || a(wi(e, c, p.plan).layout, l, p.plan.bands);
  }
  return r;
}
function $v(e, t) {
  const n = e.filter((s) => s.zoom >= t);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * Z.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * Z.scoreTie + Z.scoreTieAbs).slice().sort((a, l) => l.zoom - a.zoom || a.score - l.score)[0];
  }
  return e.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / Z.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function Mv(e) {
  if (e.aspect === void 0) {
    const s = Fc(e);
    return wi(e, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const t = e.readable ?? Z.readableDefault, n = kv(e);
  return ($v(n, t) ?? n[0]).layout;
}
function Sv(e) {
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
const Mt = {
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
}, nn = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function co(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set(), i = s?.[n];
  typeof i == "string" && o.add(i);
  for (const r of e.scene.steps) {
    const a = r.set?.[t]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function _v(e, t) {
  const n = co(e, t, "sublabel");
  return n.length > 0 && n.every(jc) ? C.sublabelMono : C.sublabel;
}
function Hc(e, t, n) {
  return e * C.label.line + (t > 0 ? Mt.subGap + t * n.line : 0);
}
function Ev(e, t, n) {
  const o = e.get(t)?.kind ?? "generic", i = Sv(o), r = _v(e, t), a = co(e, t, "label"), l = co(e, t, "sublabel");
  let c = 0, h = 1, u = 0;
  for (const O of a) {
    const M = Qt(O, C.label, Mt.maxText, n);
    h = Math.max(h, M.length), c = Math.max(c, Be(M, C.label, n));
  }
  for (const O of l) {
    const M = Qt(O, r, Mt.maxText, n);
    u = Math.max(u, M.length), c = Math.max(c, Be(M, r, n));
  }
  c = Math.ceil(c);
  const d = Hc(h, u, r), f = i !== "person", p = f ? Mt.glyph + Mt.glyphGap : 0;
  let m = Mt.padX, g = Mt.padX, b = Mt.padY, k = Mt.padY;
  i === "cylinder" ? (b = Mt.capRy * 2 + 7, k = 9) : i === "pipe" ? (m = Mt.pipeRx * 2 + 6, g = Mt.pipeRx + 12) : i === "cloud" ? (m = 22, g = 22, b = 15, k = 15) : i === "page" ? g = Mt.padX + 4 : i === "person" && (b = 8 + Mt.figure + 6, k = 6, m = 8, g = 8);
  let x = m + p + c + g, v = b + d + k;
  i === "person" ? x = Math.max(x, 76) : x = Math.max(x, Mt.minWidth), i !== "person" && (v = Math.max(v, Mt.minHeight + (i === "cylinder" ? 8 : 0))), x = Math.ceil(x / 2) * 2, v = Math.ceil(v / 2) * 2;
  const w = p + c, S = i === "person" ? (x - c) / 2 : m + (x - m - g - w) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: x,
    height: v,
    glyph: f,
    textX: i === "person" ? x / 2 : S + p,
    textTop: b,
    textBottom: v - k,
    textWidth: c,
    centred: i === "person",
    subStyle: r
  };
}
function zv(e, t, n) {
  const s = co(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((c) => c.mark?.[t] !== void 0 && c.mark[t] !== "none"), i = e.scene.steps.some((c) => {
    const h = c.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let r = 0, a = 1;
  for (const c of s) {
    const h = Qt(c, C.edgeLabel, nn.maxText, n);
    a = Math.max(a, h.length), r = Math.max(r, Be(h, C.edgeLabel, n));
  }
  const l = o ? nn.markRoom : 0;
  return { width: Math.ceil(r) + l + 2, height: a * C.edgeLabel.line, textWidth: Math.ceil(r), markRoom: l, statusRoom: i ? nn.statusRoom : 0 };
}
const Ft = {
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
}, Ie = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Kt = {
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
}, te = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, In = 11, ya = 3, As = 6, qo = { mark: 24, badgeGap: 16, end: 8 }, wa = 13, Bt = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, halo: 3, travel: 16 }, Bc = Math.min(C.label.size, C.edgeLabel.size, C.groupLabel.size, C.packet.size, C.frameTitle.size, C.stubName.size), Ov = ct.minText / Bc, xa = 1.25, ki = 16 / 9;
function ka(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / ki) / Math.log(xa));
  return ki * xa ** Math.max(-8, Math.min(8, t));
}
const hs = C.stubName;
function ir(e, t, n) {
  const s = t === "error" ? Bt.errorRoom : 0;
  return e === null ? (t === "event" ? Bt.eventDot : Bt.dotWidth) + s : Math.ceil(n.width(e, C.packet)) + Bt.pad + s;
}
function Tv(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e.scene.steps)
    for (const o of s.send ?? []) {
      const i = ir(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of e.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const l = e.level(e.get(a)?.level ?? null)?.direction !== "down", c = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (l ? i : Bt.height) + 2 * Bt.clear + Bt.travel;
          n.set(a, { across: Math.max(c.across, Bt.height / 2 + Bt.clear), along: Math.max(c.along, i / 2 + Bt.clear), run: Math.max(c.run, h) });
        }
    }
  return n;
}
function Rs(e, t, n) {
  const s = Math.min(1, Math.abs(e) / Math.max(1, t));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Pv(e, t) {
  const n = t - 2 * te.side, s = Math.max(2, Math.round(n / te.bumpWidth)), o = n / s;
  if (e < te.side || e > t - te.side) return te.base;
  const i = Math.min(s - 1, Math.floor((e - te.side) / o)), r = te.side + (i + 0.5) * o, a = o * te.bumpRadius, l = te.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function $a(e, t) {
  const n = t - te.base, s = n * te.lobe, o = (t + te.base) / 2, i = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), r = e - o;
  return Math.abs(r) >= s ? te.side : Math.max(0, te.side + i - Math.sqrt(s * s - r * r));
}
function Av(e, t) {
  const n = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (s, o) => Rs(s - o / 2, o / 2, Mt.capRy), far: (s, o) => Rs(s - o / 2, o / 2, Mt.capRy), centre: (s) => s / 2 };
    case "pipe":
      return t ? { near: (s, o) => Rs(s - o / 2, o / 2, Mt.pipeRx), far: (s, o) => Rs(s - o / 2, o / 2, Mt.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => Kt.headCy - Kt.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Kt.shoulderTop ? n / 2 - Kt.headR - 1 : o <= Kt.shoulderBottom ? n / 2 - Kt.shoulderHalf - 1 : Math.max(0, (n - e.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Kt.shoulderTop + Kt.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (s, o) => Math.max(0, $a(s, o) - 1), far: (s, o) => Math.max(0, $a(s, o) - 1), centre: (s) => (s + te.base) / 2 } : { near: (s) => Math.max(0, Pv(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Rv(e, t) {
  const n = e.width;
  return t ? () => [Kt.figureTop + Kt.portInset, Kt.shoulderBottom - Kt.portInset] : (s, o) => s === "near" ? [o / 2 - Kt.shoulderHalf + Kt.portInset, o / 2 + Kt.shoulderHalf - Kt.portInset] : [Math.max(0, (n - e.textWidth) / 2), Math.min(n, (n + e.textWidth) / 2)];
}
function Uc(e, t, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of e.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) s = Math.max(s, $e(i, n));
  return s;
}
function Iv(e, t, n, s) {
  const o = Uc(e, t.id, s), i = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: In, nearEnd: In, farStart: o > 0 ? wa : As, farEnd: i ? In : As } : { nearStart: In + ya, nearEnd: o > 0 ? Math.max(wa, o - kn.overhang + ya) : As, farStart: In, farEnd: i ? In : As };
}
function Cv(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let i = 0, r = s?.change !== null && s?.change !== void 0;
  for (const l of e.scene.steps) {
    const c = l.set?.[t];
    typeof c?.label == "string" && o.add(c.label), typeof c?.badge == "string" && (i = Math.max(i, $e(c.badge, n))), l.mark?.[t] !== void 0 && l.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const l of o) a = Math.max(a, n.width(l, C.groupLabel));
  return Math.ceil(a + (r ? qo.mark : 0) + (i > 0 ? i + qo.badgeGap : 0) + qo.end);
}
function Vc(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function jv(e, t, n, s) {
  let o = 0;
  for (const i of Vc(e, t)) o = Math.max(o, n.width(i, s));
  return Math.ceil(o);
}
const ho = " › ";
function Lv(e, t) {
  const n = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Nv(e, t, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of e.objects.values())
    if (a.type === "node" && s.set(a.id, Ev(e, a.id, t)), a.type === "edge") {
      const l = zv(e, a.id, t);
      l && o.set(a.id, l);
    }
  const i = Tv(e, t), r = /* @__PURE__ */ new Map();
  for (const [a, l] of e.levels) {
    const c = l.direction === "right", h = {
      direction: l.direction,
      aspect: n,
      readable: Ov,
      nodes: l.nodes.map((u) => {
        const d = s.get(u), f = e.get(u)?.group ?? null, p = { id: u, width: d?.width ?? Mt.minWidth, height: d?.height ?? Mt.minHeight, group: f !== null && l.groups.includes(f) ? f : null };
        if (!d) return p;
        const m = Av(d, c), g = d.shape === "person" ? Rv(d, c) : void 0;
        return { ...p, reserve: Iv(e, d, c, t), ...m ? { attach: m } : {}, ...g ? { span: g } : {} };
      }),
      edges: l.edges.map((u) => e.get(u)).filter((u) => u !== void 0 && u.ends !== null).map((u) => {
        const d = o.get(u.id), f = i.get(u.id);
        return {
          id: u.id,
          from: u.ends?.[0] ?? "",
          to: u.ends?.[1] ?? "",
          label: d ? { width: d.width, height: d.height } : null,
          labelGap: nn.labelGap,
          statusRoom: d?.statusRoom ?? 0,
          corridor: f ? c ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: l.groups.map((u) => ({ id: u, labelWidth: Cv(e, u, t) }))
    };
    r.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: r };
}
function qc(e, t, n) {
  const { nodes: s, edgeLabels: o, inputs: i } = Nv(e, t, n), r = /* @__PURE__ */ new Map();
  for (const [m, g] of i) r.set(m, Mv(g));
  const a = r.get(yn(null));
  if (!a) throw new Error("The scene has no top level.");
  const l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = (m, g, b, k, x) => {
    l.set(m, { key: m, owner: g, layout: b, x: k, y: x });
    for (const [v, w] of b.nodes) c.set(v, { x: w.x + k, y: w.y + x, width: w.width, height: w.height });
    for (const [v, w] of b.groupParts) {
      const S = w.map((O) => ({ x: O.x + k, y: O.y + x, width: O.width, height: O.height }));
      d.set(v, S), c.set(v, xe(S));
    }
  };
  f(yn(null), null, a, 0, 0);
  const p = (m) => {
    const g = l.get(yn(m)), b = e.level(m);
    if (!(!g || !b))
      for (const k of b.nodes) {
        const x = r.get(yn(k)), v = g.layout.nodes.get(k), w = s.get(k);
        if (!x || !v || !w) continue;
        const S = { x: v.x + g.x, y: v.y + g.y, width: v.width, height: v.height }, M = e.ancestors(k).map((J) => e.get(J)?.label ?? J).join(ho), P = Math.max(1, ...Vc(e, k).map((J) => Qt(J, C.label, w.textWidth, t).length)), _ = Ft.title + (P - 1) * C.frameTitle.line, A = C.frameTitle.size / C.label.size, R = (M ? t.width(M + ho, C.frameTitle) : 0) + w.textWidth * A, G = Ft.padX + Ft.statusGap + Ft.textGap + R + Ft.markGap + Ft.markRoom + Uc(e, k, t) + Ft.badgeInset + Ft.endRoom, N = [];
        for (const J of b.edges) {
          const tt = e.get(J), z = g.layout.edges.get(J);
          if (!tt?.ends || !z || tt.ends[0] !== k && tt.ends[1] !== k) continue;
          const U = tt.ends[1] === k, it = U ? tt.ends[0] : tt.ends[1], Q = U ? z.end : z.start, y = g.layout.nodes.get(it), j = Lv(Q, v), W = j === "left" || j === "right" ? (y ? y.y + y.height / 2 : Q.y) * 1e3 + Q.y : (y ? y.x + y.width / 2 : Q.x) * 1e3 + Q.x;
          N.push({ edge: J, other: it, side: j, incoming: U, order: W, label: o.get(J), nameWidth: jv(e, it, t, hs) });
        }
        const et = /* @__PURE__ */ new Map();
        for (const J of N) et.set(J.side, [...et.get(J.side) ?? [], J]);
        for (const J of et.values()) J.sort((tt, z) => tt.order - z.order || tt.edge.localeCompare(z.edge));
        const st = (J, tt) => tt === "left" || tt === "right" ? Math.max(Ie.pitchSide, (J.label?.height ?? 0) + nn.labelGap + hs.line + Ie.pitchPad) : Math.max(J.nameWidth, 2 * ((J.label?.width ?? 0) + nn.labelGap)) + Ie.pitchEnd, at = (J) => (et.get(J) ?? []).reduce((tt, z) => tt + st(z, J), 0) + 2 * Ie.margin, ot = Math.max(x.width, G, Ft.minWidth, at("top"), at("bottom")), nt = _ + Math.max(x.height, at("left"), at("right")), dt = { x: S.x + S.width / 2 - ot / 2, y: S.y + S.height / 2 - nt / 2, width: ot, height: nt }, X = dt.x + (ot - x.width) / 2, K = dt.y + _ + (nt - _ - x.height) / 2, xt = [dt];
        for (const [J, tt] of et) {
          const z = J === "left" || J === "right", U = tt.reduce((Q, y) => Q + st(y, J), 0);
          let it = z ? dt.y + _ + (nt - _) / 2 - U / 2 : dt.x + ot / 2 - U / 2;
          for (const Q of tt) {
            const y = st(Q, J), j = it + y / 2;
            it += y;
            const W = Q.label?.width ?? 0, D = Q.label?.height ?? 0, B = Math.max(Ie.length, z ? W + Ie.labelRoom : D + Ie.labelRoom), F = J === "right" || J === "bottom" ? 1 : -1, H = z ? { x: J === "right" ? dt.x + ot : dt.x, y: j } : { x: j, y: J === "bottom" ? dt.y + nt : dt.y }, lt = z ? { x: H.x + F * B, y: j } : { x: j, y: H.y + F * B }, ut = Q.incoming ? lt : H, Et = Q.incoming ? H : lt, Ct = { x: (ut.x + Et.x) / 2, y: (ut.y + Et.y) / 2 }, ce = Et.x - ut.x, Ae = Et.y - ut.y, Ht = Math.hypot(ce, Ae) || 1;
            let bt = null, Yt = null;
            Q.label && (z ? (bt = { x: Ct.x - W / 2, y: Ct.y - nn.labelGap - D, width: W, height: D }, Yt = { ...bt, y: bt.y - Q.label.statusRoom }) : (bt = { x: Ct.x + nn.labelGap, y: Ct.y - D / 2, width: W, height: D }, Yt = { ...bt, x: bt.x + Q.label.statusRoom }));
            const bn = {
              segments: [[ut, { x: ut.x + ce / 3, y: ut.y + Ae / 3 }, { x: ut.x + 2 * ce / 3, y: ut.y + 2 * Ae / 3 }, Et]],
              mid: Ct,
              axis: z ? "horizontal" : "vertical",
              label: bt,
              labelAside: Yt,
              start: ut,
              end: Et,
              endDirection: { x: ce / Ht, y: Ae / Ht }
            }, Ve = hs.line;
            let Re, ue;
            if (z) {
              const An = lt.x + F * Ie.nameGap;
              Re = { x: An, y: j - Ve / 2, anchor: J === "right" ? "start" : "end" }, ue = { x: J === "right" ? An : An - Q.nameWidth, y: j - Ve / 2, width: Q.nameWidth, height: Ve };
            } else {
              const An = J === "bottom" ? lt.y + Ie.nameGap : lt.y - Ie.nameGap - Ve;
              Re = { x: j, y: An, anchor: "middle" }, ue = { x: j - Q.nameWidth / 2, y: An, width: Q.nameWidth, height: Ve };
            }
            const Yn = xe([
              { x: Math.min(ut.x, Et.x), y: Math.min(ut.y, Et.y), width: Math.abs(ce), height: Math.abs(Ae) },
              ue,
              ...Yt ? [Yt] : [],
              ...bt ? [bt] : []
            ]);
            xt.push(Yn);
            const Xh = { edge: Q.edge, owner: k, other: Q.other, side: J, route: bn, name: Re, nameRect: ue, bounds: Yn };
            let xs = u.get(Q.edge);
            xs || (xs = /* @__PURE__ */ new Map(), u.set(Q.edge, xs)), xs.set(k, Xh);
          }
        }
        h.set(k, { id: k, rect: dt, title: _, prefix: M, bounds: xe(xt) }), f(yn(k), k, x, X, K), p(k);
      }
  };
  return p(null), { aspect: n, levels: l, nodes: s, edgeLabels: o, rects: c, frames: h, parts: d, stubs: u, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Zv = {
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
}, Dv = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, Xo = { node: 9, group: 12 }, Fv = 10;
function $i(e, t, n, s = 0) {
  const o = n.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = e.get(t)?.ends;
  return i && s < 2 ? `${$i(e, i[0], n, s + 1)} → ${$i(e, i[1], n, s + 1)}` : t;
}
function Wv(e) {
  return [...e.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function rr(e, t) {
  const n = e.get(t), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Gv(e, t, n, s) {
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
  o.group !== null && n.drawn.has(o.group) && (i.push({ role: "inside", id: o.group, label: n.label(o.group) }), r.push(`inside group ${T(n.label(o.group))}`)), o.level !== null && n.drawn.has(o.level) && (i.push({ role: "inside", id: o.level, label: n.label(o.level) }), r.push(`inside ${T(n.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const l = e.level(t)?.nodes ?? [], c = n.openPath.includes(t);
    if (c)
      for (const h of l) n.drawn.has(h) && i.push({ role: "contains", id: h, label: n.label(h) });
    a.push(c ? `It is open: the picture shows the ${xn(l.length, "node")} inside it.` : `It holds a smaller flow of ${xn(l.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: Zv[o.kind],
    kind: o.kind,
    ...rr(e, t),
    where: r,
    told: ["inside"],
    packets: s.moment.packets.filter((l) => l.path.includes(t)).map((l) => ({ label: l.label, tone: l.tone })),
    relations: i,
    sentences: a
  };
}
function Hv(e, t, n, s) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", l = [];
  n.drawn.has(i) && l.push({ role: "from", id: i, label: n.label(i) }), n.drawn.has(r) && l.push({ role: "to", id: r, label: n.label(r) });
  const c = [`from ${T(n.label(i))} to ${T(n.label(r))}`, Dv[a]];
  o.level !== null && n.drawn.has(o.level) && c.push(`inside ${T(n.label(o.level))}`);
  const h = oe(s.lasting), u = [];
  return h !== null && Sn(e, t, s.lasting) && u.push(`It is drawn as a short stub at the frame of ${T(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...rr(e, t),
    extra: { style: a, from: i, to: r },
    where: c,
    told: ["from", "to"],
    packets: s.moment.packets.filter((d) => d.hops.some((f) => f.edge === t)).map((d) => ({ label: d.label, tone: d.tone })),
    relations: l,
    sentences: u
  };
}
function Bv(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (e.level(s.level)?.nodes ?? []).filter((r) => e.get(r)?.group === t && n.drawn.has(r)), i = [];
  return s.level !== null && n.drawn.has(s.level) && i.push(`inside ${T(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...rr(e, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: n.label(r) }))
  };
}
function Ma(e, t) {
  const n = Object.create(e);
  return n.state = (s) => t.get(s) ?? e.state(s), n;
}
class Uv {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const n = Tc(this.engine.model, t);
    return { open: t, openPath: n, openNodes: new Set(n) };
  }
  viewed(t, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (oe(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = Bb(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, i)), i;
  }
  frame(t, n, s, o, i) {
    const r = this.engine.model, a = this.engine.machine, l = this.viewed(t, i.to), c = t < 0 ? bi(r, Ma(a, /* @__PURE__ */ new Map([[-1, l]])), -1, 0, o, !1) : Ic(r, Ma(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, l]])), t, n, s, o), h = o === "reduced" ? 1 : pt(i.p), u = i.from !== i.to && h < 1, d = u ? this.viewed(t, i.from) : l, f = u ? 1 - pt(2 * h) : 0, p = u ? pt(2 * h - 1) : 1;
    if (u) {
      for (const [g, b] of c.objects) {
        const k = d.drawn.has(g), x = l.drawn.has(g);
        k !== x && c.objects.set(g, { ...b, visible: x ? p * b.visible : f, entering: x ? "appear" : "disappear" });
      }
      for (const g of c.open.keys()) {
        const b = d.lasting.openNodes.has(g), k = l.lasting.openNodes.has(g);
        b !== k && c.open.set(g, k ? ye(pt(2 * h)) : 1 - ye(pt(2 * h - 1)));
      }
      c.forms = sr(r, d.lasting, l.lasting, f, p);
    }
    const m = (g) => {
      const b = oe(d.lasting) === g, k = oe(l.lasting) === g;
      return b === k ? k ? 1 : 0 : k ? p : f;
    };
    return c.packets = c.packets.flatMap((g) => {
      const b = m(g.level);
      return b > 0 ? [{ ...g, opacity: g.opacity * b }] : [];
    }), c.common = {
      ...c.common,
      callouts: c.common.callouts.flatMap((g) => {
        const b = d.drawn.has(g.at), k = l.drawn.has(g.at), x = b === k ? k ? 1 : 0 : k ? p : f;
        return x > 0 ? [{ ...g, opacity: g.opacity * x }] : [];
      })
    }, c.viewState = l, c;
  }
}
function Vv(e) {
  const t = e.model, n = new Uv(e), s = Wv(t);
  return {
    state: (o) => e.state(o),
    order: (o) => s.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => $i(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return Gv(t, o, i, r);
        case "edge":
          return Hv(t, o, i, r);
        case "group":
          return Bv(t, o, i);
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
function Xc(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function qv(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : { x: At(e.x, t.x, n), y: At(e.y, t.y, n), width: At(e.width, t.width, n), height: At(e.height, t.height, n) };
}
function Sa(e, t, n, s) {
  const o = t.label && t.labelAside ? n === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: Rc(t.segments, Fv), areas: [...o ? [o] : [], ...s] };
}
function Xv(e, t, n) {
  const s = e.model, o = Xc(e, n), i = o.lasting, r = oe(i), a = o.drawn, l = [];
  for (const [c, h] of s.levels) {
    const u = t.levels.get(c);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      for (const g of t.parts.get(p) ?? (m ? [m] : [])) l.push({ id: p, form: "body", rect: g, radius: Xo.group });
    }
    const d = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const m = o.objects.get(p)?.status ?? "idle";
      if (r !== null && Sn(s, p, i)) {
        const b = t.stubs.get(p)?.get(r);
        b && d.push(Sa(p, b.route, m, [b.nameRect]));
        continue;
      }
      const g = u?.layout.edges.get(p);
      g && u && l.push(Sa(p, Dc(g, u.x, u.y), m, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      if (!m) continue;
      const g = t.frames.get(p);
      if (!g) {
        l.push({ id: p, form: "body", rect: m, radius: Xo.node });
        continue;
      }
      const b = pt(n.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: qv(m, g.rect, b), radius: At(Xo.node, Ft.radius, b) });
    }
    l.push(...f, ...d);
  }
  return l;
}
function Yv(e, t, n) {
  const s = oe(Xc(e, n).lasting);
  if (s === null) return null;
  const o = t.frames.get(s);
  return !o || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
}
const Ee = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Yc = 9, _a = 12, Kc = 9, Ea = { probe: 6 }, sn = { node: 6, label: 3, glyph: Kc }, za = { node: 10, edge: 6 }, ts = { body: 0.24, person: 0.4, labelPad: 2, reach: 600 }, Xe = 1e5;
function Kv(e, t, n) {
  const s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = Mt.capRy;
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
      const o = Mt.pipeRx;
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
      const o = Kt, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = te, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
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
      const o = Mt.fold;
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
      return { body: qt(0, 0, t, n, Yc), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: n }, ring: s };
  }
}
function Jv(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
class Qv {
  constructor(t, n, s, o, i, r, a, l) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = Kv(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = E(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": s, transform: Xt(o.x, o.y) }, n);
    const c = E(t, "g", {}, this.root);
    this.rings = new Ue(t, c), this.fill = E(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = E(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = E(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = E(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: l }, this.root), this.paths.detail && (this.detail = E(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let u = 0; u < 2; u++)
      this.outlines.push({
        closed: E(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? E(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = E(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = Nc(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = E(t, "g", {}, this.root), this.labels = [0, 1].map(() => new Jt(t, this.labelGroup, "rv-label", C.label, r.measure)), a && (this.prefix = new Jt(t, this.root, "rv-frame-prefix", C.frameTitle, r.measure)), this.subGroup = E(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Jt(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = Xb(t), this.root.appendChild(this.open), I(this.open, "transform", Xt(this.paths.open.x, this.paths.open.y))), this.mark = new ke(t, this.root, He, (u, d) => ({ element: un(u, d), dots: [] })), a && (this.openMark = new ke(t, this.root, He, (u, d) => ({ element: un(u, d), dots: [] }))), this.status = new ke(t, this.root, mn, (u, d) => d === "idle" ? null : Co(u, d)), this.badge = new Xn(t, this.root, r);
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
    return o === void 0 && (o = Qt(t, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(t, n) {
    const s = Hc(this.lines(t, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(t) {
    const n = this.local;
    return !n || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: At(0, n.x, t), y: At(0, n.y, t), width: At(this.rect.width, n.width, t), height: At(this.rect.height, n.height, t) };
  }
  draw(t, n, s, o, i) {
    const r = Me(t), a = t.visible * r;
    if (this.shown = a, V(this.root, a), a <= 0) return;
    const l = this.local ? pt(n) : 0;
    this.openShown = this.open ? 1 - l : 0;
    const c = this.box.shape === "person" ? ts.person : ts.body;
    V(this.light, pt(i * (1 - l) * c / Math.max(r, 1e-3)));
    const h = this.box, u = ae(t.status, "off"), d = ae(t.status, "error"), f = ae(t.mark, "removed"), p = this.morphRect(l), m = qt(p.x, p.y, p.width, p.height, At(Yc, Ft.radius, l));
    if (this.openFill) {
      I(this.openFill, "d", m);
      for (const K of this.outlines) K.open && I(K.open, "d", m);
    }
    const g = l > 0 ? 1 : 0;
    V(this.fill, (1 - u) * (1 - g)), this.openFill && V(this.openFill, g), I(this.hatch, "d", l > 0.5 ? m : this.paths.body), V(this.hatch, d), this.detail && V(this.detail, 1 - l), Lt(t.mark).forEach(([K, xt], J) => {
      const tt = this.outlines[J];
      if (tt) {
        if (tt.mark !== K) {
          tt.mark = K;
          const z = `rv-outline${K ? ` rv-m-${K}` : ""}`;
          I(tt.closed, "class", z), tt.open && I(tt.open, "class", z);
        }
        V(tt.closed, xt * (tt.open ? 1 - g : 1)), tt.open && V(tt.open, xt * g);
      }
    });
    const b = h.centred ? "middle" : "start";
    Lt(t.label).forEach(([K, xt], J) => {
      const tt = this.labels[J];
      tt && (tt.set(K, { x: 0, y: 0, anchor: b, width: h.textWidth, line: C.label.line }), tt.opacity(xt), tt.strike(f), tt.fill(u > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(u * 100)}%, var(--rv-text))` : null));
    });
    const k = this.textTop(t.label.to, t.sublabel.to), x = h.textX + this.dx;
    let v = x, w = k, S = 1;
    const O = C.frameTitle.size / C.label.size, M = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * O, P = this.local, _ = P ? P.y + Ft.title / 2 : 0, A = P ? P.x + Ft.padX + Ft.statusGap + Ft.textGap : 0, R = o ? `${o}${ho}` : "", G = R ? this.env.measure.width(R, C.frameTitle) : 0;
    if (P && this.frame) {
      const K = Math.max(1, this.lines(t.label.to, !1)), xt = A + G + (h.centred ? M / 2 : 0), J = P.y + (this.frame.title - K * C.label.line * O) / 2;
      v = At(x, xt, l), w = At(k, J, l), S = At(1, O, l);
    }
    I(this.labelGroup, "transform", Xt(v, w, S)), this.kind && (I(this.kind, "transform", Xt(x - Mt.glyph - Mt.glyphGap, k + C.label.line / 2 - Mt.glyph / 2)), V(this.kind, 1 - l));
    const N = k + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * C.label.line + Mt.subGap);
    Lt(t.sublabel).forEach(([K, xt], J) => {
      const tt = this.subs[J];
      tt && (tt.set(K, { x, y: N, anchor: b, width: h.textWidth, line: h.subStyle.line }), tt.opacity(xt * (1 - l)));
    });
    const et = pt(2 * l - 1);
    if (this.prefix && P && (this.prefix.set(R || null, { x: p.x + (A - P.x), y: p.y + (Ft.title - C.frameTitle.line) / 2, anchor: "start", width: 1e5, line: C.frameTitle.line }), this.prefix.opacity(et)), this.rule && this.frame) {
      const K = p.y + this.frame.title;
      I(this.rule, "x1", p.x), I(this.rule, "x2", p.x + p.width), I(this.rule, "y1", K), I(this.rule, "y2", K), V(this.rule, et);
    }
    const st = this.paths;
    this.open && V(this.open, 1 - l);
    const at = P ? { x: P.x + Ft.padX + Kc - 1, y: _ } : st.status;
    this.status.draw(t.status, { x: At(st.status.x, at.x, l), y: At(st.status.y, at.y, l), scale: 1 }, s);
    const ot = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * S, nt = h.centred ? v + ot / 2 : v + ot, dt = pt(2 * l - 1);
    l > 0 && this.openMark ? (this.mark.draw(t.mark, { x: st.mark.x, y: st.mark.y, scale: 1 }, 0), V(this.mark.group, pt(1 - 2 * l)), this.openMark.draw(t.mark, { x: nt + Ft.markGap, y: w + C.label.line * S / 2, scale: 1 }, 0), V(this.openMark.group, dt)) : (this.mark.draw(t.mark, { x: st.mark.x, y: st.mark.y, scale: 1 }, 0), V(this.mark.group, 1), this.openMark && V(this.openMark.group, 0));
    const X = P ? { x: P.x + P.width - Ft.badgeInset, y: _ } : st.badge;
    this.badge.draw(t.badge, { x: At(st.badge.x, X.x, l), y: At(st.badge.y, X.y, l), scale: 1, align: l > 0.5 ? "end" : st.badgeAlign }), this.rings.draw(t.pulses, (K) => l > 0 ? { d: qt(p.x - K, p.y - K, p.width + 2 * K, p.height + 2 * K, Ft.radius + K) } : Jv(st, K));
  }
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [
      this.status.cover((o) => o === "idle" ? null : ie.status(o), t, n),
      this.mark.cover(ie.mark, t, n),
      this.openMark?.cover(ie.mark, t, n) ?? null,
      this.badge.cover(t, n),
      this.openShown > 0 ? Zc(t + this.paths.open.x, n + this.paths.open.y, ie.open) : null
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
    const n = this.paths.ring, s = Math.max(this.box.textWidth, n.width), o = this.box.textTop - ts.labelPad;
    return [
      { x: t.x + n.x, y: t.y + n.y, width: n.width, height: n.height },
      { x: t.x + (t.width - s) / 2, y: t.y + o, width: s, height: t.height - o }
    ];
  }
  maskInto(t, n) {
    if (this.box.shape === "person") {
      for (const s of this.hideRects()) E(t, "rect", { ...s, fill: "black" }, n);
      return;
    }
    E(t, "path", { d: this.paths.body, transform: Xt(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(t, n) {
    const s = this.hideRects(), o = (a) => s.some((l) => a.x >= l.x - 0.5 && a.x <= l.x + l.width + 0.5 && a.y >= l.y - 0.5 && a.y <= l.y + l.height + 0.5), i = (a) => ({ x: t.x + n.x * a, y: t.y + n.y * a });
    let r = 0;
    for (; r < ts.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < ts.reach && o(i(r + 1)); ) r += 1;
    return r;
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = $e(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + n.x - sn.glyph, y: this.rect.y + n.y - sn.glyph, width: 2 * sn.glyph, height: 2 * sn.glyph });
    return t;
  }
}
class ty {
  constructor(t, n, s, o, i) {
    this.id = s, this.rects = o, this.root = E(t, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((r) => {
      const a = new Ue(t, E(t, "g", {}, this.root)), l = { x: r.x, y: r.y, width: r.width, height: r.height, rx: _a };
      E(t, "rect", { ...l, class: "rv-group-frame rv-group-fill" }, this.root);
      const c = [0, 1].map(() => ({ el: E(t, "rect", { ...l, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Jt(t, this.root, "rv-group-label", C.groupLabel, i.measure));
      return { rect: r, outlines: c, labels: h, rings: a };
    }), this.mark = new ke(t, this.root, He, (r, a) => ({ element: un(r, a), dots: [] })), this.badge = new Xn(t, this.root, i);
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
    return this.shown <= 0 ? [] : [this.mark.cover(ie.mark), this.badge.cover()].filter((t) => t !== null);
  }
  titleRects() {
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, Ee.padX * 2 + this.titleWidth + 2 * Ee.markGap), height: Ee.height }));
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
    const n = t.visible * Me(t);
    if (this.shown = n, V(this.root, n), n <= 0) return;
    const s = ae(t.mark, "removed");
    for (const r of this.parts) {
      Lt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, I(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), V(u.el, c));
      }), Lt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: r.rect.x + Ee.padX, y: r.rect.y + Ee.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * Ee.padX), line: C.groupLabel.line }), u.opacity(c), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (l) => ({ d: qt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, _a + l) }));
    }
    const o = this.rect, i = o.y + Ee.top + C.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + Ee.padX + this.titleWidth + Ee.markGap, y: i, scale: Ee.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - Ee.badgeInset, y: i, scale: 1, align: "end" });
  }
}
class ey {
  constructor(t, n, s, o, i, r) {
    this.stub = s, this.line = new or(t, n, s.edge, s.route, o, i, r, "rv-edge rv-stub"), this.name = new Jt(t, this.line.extra, "rv-stub-name", hs, r.measure);
  }
  stub;
  line;
  name;
  draw(t, n, s) {
    this.line.draw(t, 0, n), !(n * t.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: hs.line });
  }
}
class ny {
  constructor(t, n, s) {
    this.env = s, this.holder = E(t, "g", {}, n), this.root = E(t, "g", { class: "rv-packet" }, this.holder), this.halo = E(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = E(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = E(t, "path", { class: "rv-packet-cross" }, this.root), this.text = E(t, "text", { "text-anchor": "middle", y: vs(C.packet.size) }, this.root);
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
    const r = E(i, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -Xe, y: -Xe, width: 2 * Xe, height: 2 * Xe }, n);
    E(i, "rect", { x: -Xe, y: -Xe, width: 2 * Xe, height: 2 * Xe, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, I(this.holder, "mask", `url(#${s})`);
  }
  hide() {
    V(this.root, 0), this.clearMask(), I(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, I(this.holder, "mask", null));
  }
  setup(t, n) {
    if (this.tone === t && this.label === n) return;
    this.tone = t, this.label = n, I(this.root, "class", `rv-packet rv-packet-${t}`);
    const s = t === "error" ? Bt.errorRoom : 0, o = Bt.height, i = ir(n, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = Bt.dotWidth / 2;
    this.half = { x: r, y: n === null ? t === "event" ? r : a : o / 2 };
    let l;
    if (t === "event") {
      const c = n === null ? r : 7;
      l = n === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + c} ${-o / 2}H${r - c}L${r} 0L${r - c} ${o / 2}H${-r + c}Z`;
    } else {
      const c = n === null ? Math.min(r, a) : o / 2;
      l = qt(-r, -(n === null ? a : o / 2), i, n === null ? 2 * a : o, c);
    }
    if (I(this.shape, "d", l), I(this.halo, "d", l), I(this.text, "x", s / 2), this.text.textContent = n ?? "", t === "error") {
      const c = -r + 9;
      I(this.cross, "d", `M${$(c - 2.6)} -2.6L${$(c + 2.6)} 2.6M${$(c + 2.6)} -2.6L${$(c - 2.6)} 2.6`), V(this.cross, 1);
    } else V(this.cross, 0);
  }
}
class sy {
  constructor(t, n, s, o) {
    this.owner = s, this.index = o, this.root = E(t, "g", { class: "rv-level" }, n), this.groups = E(t, "g", {}, this.root), this.edges = E(t, "g", {}, this.root), this.nodes = E(t, "g", {}, this.root), this.frames = E(t, "g", {}, this.root), this.stubs = E(t, "g", {}, this.root), this.packets = E(t, "g", {}, this.root);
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
function oy(e, t, n) {
  const s = t.x + Bt.halo, o = t.y + Bt.halo, i = { x: e.x - s, y: e.y - o, width: 2 * s, height: 2 * o }, r = Nb(i, n);
  return r.length === 1 && r[0] === i ? [{ rect: i, radius: o }] : r.map((a) => ({ rect: a, radius: 0 }));
}
function Is(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class iy {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = ka(n.aspect), this.layout = qc(t.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-flow" });
    const o = E(s, "defs", {}, this.element);
    this.defs = o;
    const i = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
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
    const o = this.env.document, i = new sy(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const l of s.groups) {
      const c = this.layout.rects.get(l), h = this.layout.parts.get(l) ?? (c ? [c] : []);
      h.length > 0 && this.groups.set(l, new ty(o, i.groups, l, h, this.env));
    }
    for (const l of s.edges) {
      const c = r?.layout.edges.get(l), h = this.model.get(l);
      if (!c || !h || !r) continue;
      const u = h.style ?? "sync", d = this.layout.edgeLabels.get(l);
      this.edges.set(l, new or(o, i.edges, l, Dc(c, r.x, r.y), u, d, this.env));
      const f = this.layout.stubs.get(l);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, g] of f) p.set(m, new ey(o, i.stubs, g, u, d, this.env));
        this.stubs.set(l, p);
      }
    }
    const a = [];
    for (const l of s.nodes) {
      const c = this.layout.rects.get(l), h = this.layout.nodes.get(l);
      if (!c || !h) continue;
      const u = this.layout.frames.get(l) ?? null;
      this.nodes.set(l, new Qv(o, u ? i.frames : i.nodes, l, c, h, this.env, u, n)), u && a.push(l);
    }
    for (const l of a) this.buildLevel(l, n);
  }
  fits(t) {
    return ka(t) === this.aspect;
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
      return a ? Rt(a, za.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(t);
    if (o !== null && Sn(this.model, t, n.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(n.objects.get(t)?.status);
    return Rt(xe([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), za.edge);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: xe(o), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), i = oe(o.lasting);
    if (s.type === "edge") {
      if (i !== null && Sn(this.model, t, o.lasting)) {
        const h = this.stubs.get(t)?.get(i);
        if (!h) return;
        const u = h.line.labelRect(o.objects.get(t)?.status), d = h.stub.route.mid;
        return u ?? { x: d.x - 5, y: d.y - 5, width: 10, height: 10 };
      }
      const r = this.edges.get(t);
      if (!r) return;
      const a = r.geometry.mid, l = r.labelRect(o.objects.get(t)?.status), c = this.layout.edgeLabels.get(t)?.markRoom ?? 0;
      return l ? { ...l, x: l.x + c, width: Math.max(1, l.width - c) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === i) {
      const r = this.layout.frames.get(t);
      if (r) return { x: r.rect.x, y: r.rect.y, width: r.rect.width, height: r.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = oe(s.lasting), i = [], r = [];
    for (const [l, c] of this.nodes) {
      if (!s.drawn.has(l)) continue;
      const h = s.objects.get(l);
      if (l === o && c.frame) {
        i.push({ x: c.frame.rect.x, y: c.frame.rect.y, width: c.frame.rect.width, height: c.frame.title });
        continue;
      }
      i.push(Rt(c.rect, sn.node));
      const u = c.badgeRect(h?.badge ?? null);
      u && i.push(Rt(u, 2)), i.push(...c.cornerRects());
    }
    for (const [l, c] of this.groups)
      s.drawn.has(l) && i.push(...c.titleRects());
    for (const [l, c] of this.edges) {
      if (!s.drawn.has(l)) continue;
      const h = s.objects.get(l)?.status;
      if (o !== null && Sn(this.model, l, s.lasting)) {
        const d = this.stubs.get(l)?.get(o);
        if (!d) continue;
        const f = d.line.labelRect(h);
        f && i.push(Rt(f, sn.label)), i.push(Rt(d.stub.nameRect, sn.label)), r.push(d.line.geometry.samples);
        continue;
      }
      const u = c.labelRect(h);
      u && i.push(Rt(u, sn.label)), r.push(c.geometry.samples.filter((d, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const l of s.moment.packets) {
      const c = ir(l.label, l.tone, this.env.measure), h = this.trackFor(t, `packet:${String(l.index)}`, l.hops, c);
      if (h)
        for (const u of h.hops) {
          const d = Math.max(8, c / 2);
          for (let f = u.lo; f <= u.hi + 0.01; f += d) {
            const p = u.line.at(u.line.length > 0 ? f / u.line.length : 0).point;
            i.push({ x: p.x - c / 2, y: p.y - Bt.height / 2, width: c, height: Bt.height });
          }
        }
    }
    const a = { rects: i, lines: r };
    return this.obstacleCache.set(t, a), a;
  }
  trackFor(t, n, s, o) {
    const i = `${String(t)}|${n}|${String(o)}`;
    if (this.tracks.has(i)) return this.tracks.get(i) ?? null;
    const r = [];
    let a = 0;
    const l = Bt.height;
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const m = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), g = new bs(m), b = g.length, k = (S, O) => {
        const M = g.at(S / Math.max(1, b)).point, P = g.at(O / Math.max(1, b)).point, _ = Math.hypot(P.x - M.x, P.y - M.y) || 1;
        return { x: (P.x - M.x) / _, y: (P.y - M.y) / _ };
      }, x = (S) => Math.abs(S.x) * (o / 2) + Math.abs(S.y) * (l / 2) + Bt.clear;
      let v = x(k(0, Math.min(b, Ea.probe))), w = b - x(k(b, Math.max(0, b - Ea.probe)));
      w < v && (v = b / 2, w = b / 2), r.push({ line: g, lo: v, hi: w, start: a }), a += w - v;
    }
    const c = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(c)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const u = Wb({
      path: c,
      lines: r.map((f) => f.line.points),
      width: o,
      height: l,
      room: (f, p, m) => this.nodes.get(f)?.room(p, m) ?? 0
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
    const o = Hb(t.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(t, n) {
    return this.model.ancestors(t).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(ho);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, I(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
        l = new ny(this.env.document, a.packets, this.env);
        const u = Is(r.key), d = [...a.packetViews].filter(([f]) => Is(f) > u).sort((f, p) => Is(f[0]) - Is(p[0]))[0];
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
      r !== null && I(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: l } of o)
      I(r.holder, "visibility", null), I(r.root, "transform", Xt(a.x, a.y)), V(r.root, l), i.add(r);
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
      o.level !== null && !((t.open.get(o.level) ?? 0) > 0) || s.push(...oy(o.point, o.view.half, o.hidden));
    return s;
  }
  covers() {
    return this.drawnCovers;
  }
  shapes(t) {
    return Xv(this.engine, this.layout, t).map((n) => {
      if (n.form !== "body") return n;
      const s = this.nodes.get(n.id);
      if (!s || n.rect.width !== s.rect.width || n.rect.height !== s.rect.height) return n;
      const o = s.outline();
      return o ? { ...n, outline: o } : n;
    });
  }
  back(t) {
    return Yv(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class ry {
  constructor(t) {
    this.scene = t, this.model = new nr(t), this.machine = new gn(this.model.index, t.steps, Pc(this.model)), this.selection = Vv(this);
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
    return t < 0 ? bi(this.model, this.machine, -1, 0, o, !1) : Ic(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return bi(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new iy(this, t);
  }
}
const kt = {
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
function Jc(e) {
  return Math.max(kt.titleMin, Math.min(kt.titleMax, e * kt.titleShare - kt.titleX));
}
function ay(e, t, n) {
  return Qt(e, C.title, Jc(t), n).length * C.title.line;
}
function ys(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, ay(o, t, n));
  return s > 0 ? Math.max(0, kt.titleY + s + kt.titleGap - ct.pad / 2) : 0;
}
const es = /* @__PURE__ */ new Map(), ly = 64;
function cy(e) {
  const t = JSON.stringify(e), n = es.get(t);
  if (n) return n;
  const s = hy(e);
  if (es.size >= ly) {
    const o = es.keys().next().value;
    o !== void 0 && es.delete(o);
  }
  return es.set(t, s), s;
}
function Oa(e, t, n) {
  const s = ct.minText / Bc;
  return {
    width: (e * s + 2 * ct.pad) / ct.width * ne.width,
    height: (t * s + 2 * ct.pad + n) / ct.height * ne.height
  };
}
function hy(e) {
  const t = new nr(e), n = qc(t, lo, ki), s = ys(e.steps.flatMap((d) => d.title !== void 0 ? [d.title] : []), ct.width, lo), o = (d) => Math.max(d.width / ne.width, d.height / ne.height);
  let i = Oa(n.top.width, n.top.height, s), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const d of e.steps) if (typeof d.open == "string") for (const f of [...t.ancestors(d.open), d.open]) a.add(f);
  for (const d of a) {
    const f = n.frames.get(d);
    if (!f) continue;
    const p = Oa(f.bounds.width, f.bounds.height, s);
    o(p) > o(i) && (i = p, r = `the inside of "${d}"`);
  }
  const l = [...t.objects.values()].filter((d) => d.type === "node" && typeof d.label == "string").map((d) => d.label).sort((d, f) => f.length - d.length || d.localeCompare(f)).slice(0, 3), c = l.length > 0 ? ` (the longest: ${yt(l)})` : "", u = [...t.objects.values()].filter((d) => d.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${c}, leave out nodes and edges the story does not need${u}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function gs(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function uy(e) {
  return gs({ ...e, id: e.id ?? ib(e.from, e.to), style: e.style ?? "sync" });
}
function dy(e) {
  return gs({ ...e });
}
function fy(e) {
  const { inside: t, ...n } = e, s = gs({ ...n });
  return t && (s.inside = Qc(t)), s;
}
function Qc(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map(fy),
    edges: (e.edges ?? []).map(uy),
    groups: (e.groups ?? []).map(dy)
  };
}
function py(e) {
  const { send: t, ...n } = e, s = gs({ ...n });
  return t && (s.send = t.map((o) => gs({ ...o, tone: o.tone ?? "request" }))), s;
}
function my(e) {
  const t = Qc(e), n = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map(py)
  };
  return e.id !== void 0 && (n.id = e.id), e.summary !== void 0 && (n.summary = e.summary), n;
}
const th = [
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
], gy = ["sync", "async", "data"], eh = ["right", "down"], by = ["request", "response", "event", "data", "error"], nh = Nt({
  id: le.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: de,
  to: de,
  label: Pe.optional(),
  style: _e(gy).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: Pn().optional(),
  ...Te
}), sh = Nt({
  id: le,
  label: Pe,
  hidden: Pn().optional(),
  ...Te
}), oh = Nt({
  id: le,
  kind: _e(th),
  label: Pe,
  sublabel: Oo.optional(),
  group: le.optional().describe("Id of a group on the same level"),
  hidden: Pn().optional(),
  get inside() {
    return vy.optional();
  },
  ...Te
}), vy = Nt({
  direction: _e(eh).optional(),
  get nodes() {
    return _t(oh).min(1).max(Y.nodesPerLevel.hard);
  },
  edges: _t(nh).max(Y.edgesPerLevel.hard).optional(),
  groups: _t(sh).max(Y.groupsPerLevel.hard).optional()
}), yy = Nt({
  path: _t(de).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Vt().min(1).max(Y.packetLabel.hard).optional(),
  tone: _e(by).optional(),
  with: Un("previous").optional().describe("Start together with the packet before it")
}), wy = {
  direction: _e(eh).optional(),
  nodes: _t(oh).min(1).max(Y.nodesPerLevel.hard),
  edges: _t(nh).max(Y.edgesPerLevel.hard).optional(),
  groups: _t(sh).max(Y.groupsPerLevel.hard).optional()
}, xy = {
  send: _t(yy).max(Y.packetsPerStep.hard).optional(),
  open: Vt().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, ky = To("flow", wy, xy), $y = 3, My = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${$y * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${C.packet.size}px; font-weight: ${C.packet.weight}; }
`, Sy = Ao({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: ky,
  css: My,
  normalise: my,
  check: (e, t, n) => {
    jb(e, t, n);
  },
  size: (e) => cy(e),
  engine: (e) => new ry(e)
}), _y = [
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
], Ey = [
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
], zy = 0.63;
function Ta(e) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of e) {
    for (const i of o) t.set(i, s);
    n = Math.max(n, s);
  }
  return { widths: t, widest: n };
}
const Pa = { regular: Ta(_y), bold: Ta(Ey) }, Aa = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * zy;
    const { widths: n, widest: s } = t.weight >= 600 ? Pa.bold : Pa.regular;
    let o = 0;
    for (const i of e) o += n.get(i) ?? s;
    return o * t.size;
  }
}, wt = {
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
}, ih = {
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
}, Mi = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function Oy(e) {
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
const rh = {
  normal: { minWidth: wt.minWidth, maxText: wt.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, Ty = 9;
function Py(e, t) {
  const n = Ty + wt.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + n;
    case "pipe":
      return t - 4.4 + wt.pipeRx * 0.7 + n;
    case "person":
      return 2 * (t + ih.badgeDx - 16);
    case "cloud":
      return t + Mi.side - 8 + Mi.side + 8 + n;
    case "page":
      return t + wt.fold - 8 + n;
    default:
      return t - 8 + n;
  }
}
function Ay(e, t, n, s = rh.normal, o = []) {
  const i = Oy(e);
  let r = 0, a = 1;
  for (const x of t) {
    let v = Qt(x, C.label, s.maxText, n);
    for (let w = 1; v.length > wt.maxLines && w <= wt.widen; w++) v = Qt(x, C.label, s.maxText * (1 + w / wt.widen), n);
    a = Math.max(a, v.length), r = Math.max(r, Be(v, C.label, n));
  }
  r = Math.ceil(r);
  const l = a * C.label.line, c = i !== "person", h = c ? wt.glyph + wt.glyphGap : 0;
  let u = wt.padX, d = wt.padX, f = wt.padY, p = wt.padY;
  i === "cylinder" ? (f = wt.capRy * 2 + 7, p = 9) : i === "pipe" ? (u = wt.pipeRx * 2 + 6, d = wt.pipeRx + 12) : i === "cloud" ? (u = 22, d = 22, f = 15, p = 15) : i === "page" ? d = wt.padX + 4 : i === "person" && (f = 8 + wt.figure + 6, p = 6, u = 8, d = 8);
  const m = Math.max(0, ...o.map((x) => $e(x, n)));
  m > 0 && (i === "box" || i === "page") && (f = Math.max(f, wt.badgeClear)), m > 0 && i === "pipe" && (f = Math.max(f, wt.pipeBadgeClear));
  let g = u + h + r + d, b = f + l + p;
  i === "person" ? g = Math.max(g, wt.personWidth) : g = Math.max(g, s.minWidth), m > 0 && (g = Math.max(g, Math.ceil(Py(i, m)))), i !== "person" && (b = Math.max(b, wt.minHeight + (i === "cylinder" ? 8 : 0))), g = Math.ceil(g / 2) * 2, b = Math.ceil(b / 2) * 2;
  const k = i === "person" ? (g - r) / 2 : u + (g - u - d - h - r) / 2;
  return {
    shape: i,
    kind: e,
    width: g,
    height: b,
    glyph: c,
    textX: i === "person" ? g / 2 : k + h,
    textTop: f,
    textBottom: b - p,
    textWidth: r,
    centred: i === "person"
  };
}
function Ry(e) {
  const t = e.width, n = e.height, s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = wt.capRy;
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
      const o = wt.pipeRx;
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
      const o = ih, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Mi, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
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
      const o = wt.fold;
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
      return { body: qt(0, 0, t, n, wt.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Bs = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Dt = {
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
}, Iy = [60, 80, 110, 150, 200, 260], Cs = 10, Cy = Math.min(C.label.size, C.edgeLabel.size), uo = ct.minText / Cy, Ra = 1.25, Si = 16 / 9, jy = 0.95, Ly = 0.99;
function Ia(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Si) / Math.log(Ra));
  return Si * Ra ** Math.max(-8, Math.min(8, t));
}
function ah(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Ny(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function Zy(e, t) {
  return e.scene.steps.some((n) => {
    const s = n.set?.[t]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function Dy(e, t, n, s) {
  let o = 0, i = 1;
  for (const l of ah(e, t)) {
    const c = Qt(l, C.edgeLabel, n, s);
    i = Math.max(i, c.length), o = Math.max(o, Be(c, C.edgeLabel, s));
  }
  const r = Ny(e, t) ? Dt.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * C.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: Zy(e, t) ? Dt.statusRoom : 0 };
}
function js(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function Ca(e, t, n) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: n.x + (t.x - n.x) * 0.5523, y: n.y + (t.y - n.y) * 0.5523 }, n];
}
function ja(e, t) {
  return Dt.loopWidth + Dt.loopLabelGap + e.statusRoom + e.width + t;
}
function Fy(e, t) {
  return e ? Math.max(Dt.loopHeight, t.height) : t.statusRoom + t.height + Dt.labelGap;
}
const Wy = [
  { name: "narrow", gap: Bs.narrowGap, pad: Dt.narrowPad },
  { name: "compact", gap: Bs.compactGap, pad: Dt.pad },
  { name: "normal", gap: Bs.gap, pad: Dt.pad }
];
function La(e, t) {
  const n = /* @__PURE__ */ new Set();
  for (const s of e.scene.steps) {
    const o = s.set?.[t]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Gy(e, t, n, s, o) {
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
function Hy(e, t, n, s, o) {
  const i = e.scene, r = rh[s.name], a = s.pad, l = i.participants.map((_) => Ay(_.kind, ah(e, _.id), t, r, La(e, _.id))), c = new Map(i.messages.map((_) => [_.id, Dy(e, _.id, n, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    h.has(_.id) || h.set(_.id, A);
  });
  const u = l.length, d = i.participants.map((_) => La(e, _.id).length > 0), f = Array.from({ length: Math.max(0, u - 1) }, (_, A) => ((l[A]?.width ?? 0) + (l[A + 1]?.width ?? 0)) / 2 + Math.max(s.gap, d[A] ? Bs.badgeClear : 0)), p = new Array(u).fill(0);
  for (const _ of i.messages) {
    const A = h.get(_.from), R = c.get(_.id);
    if (A === void 0 || !R || _.from !== _.to) continue;
    const G = ja(R, a);
    A + 1 < u && (f[A] = Math.max(f[A] ?? 0, G)), p[A] = Math.max(p[A] ?? 0, G);
  }
  const m = Gy(e, c, h, f, a), g = [];
  for (let _ = 0; _ < u; _++) g.push(_ === 0 ? (l[0]?.width ?? 0) / 2 : (g[_ - 1] ?? 0) + (f[_ - 1] ?? 0));
  const b = Math.max(0, ...l.map((_) => _.height)), k = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    const R = l[A];
    if (!R || k.has(_.id)) return;
    const G = g[A] ?? 0, N = { x: G - R.width / 2, y: b - R.height, width: R.width, height: R.height };
    k.set(_.id, { box: R, rect: N, x: G, lifeline: { top: b, bottom: b } });
  });
  let x = b + Dt.firstGap;
  const v = /* @__PURE__ */ new Map();
  let w = b;
  for (const _ of i.messages) {
    const A = c.get(_.id), R = h.get(_.from), G = h.get(_.to);
    if (!A || R === void 0 || G === void 0 || v.has(_.id)) continue;
    const N = g[R] ?? 0, et = g[G] ?? 0, st = Fy(R === G, A);
    if (R === G) {
      const at = x + (st - Dt.loopHeight) / 2, ot = at + Dt.loopHeight, nt = N + Dt.loopWidth, dt = Dt.corner, X = [
        js({ x: N, y: at }, { x: nt - dt, y: at }),
        Ca({ x: nt - dt, y: at }, { x: nt, y: at }, { x: nt, y: at + dt }),
        js({ x: nt, y: at + dt }, { x: nt, y: ot - dt }),
        Ca({ x: nt, y: ot - dt }, { x: nt, y: ot }, { x: nt - dt, y: ot }),
        js({ x: nt - dt, y: ot }, { x: N, y: ot })
      ], K = { x: nt + Dt.loopLabelGap, y: at + Dt.loopHeight / 2 - A.height / 2, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !0,
        from: N,
        to: N,
        gap: R + 1 < u ? R : null,
        y: at,
        route: {
          segments: X,
          mid: { x: nt, y: (at + ot) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + A.statusRoom },
          end: { x: N, y: ot },
          endDirection: { x: -1, y: 0 },
          start: { x: N, y: at }
        },
        label: A,
        band: { x: N, y: Math.min(at, K.y), width: ja(A, a), height: Math.max(ot, K.y + K.height) - Math.min(at, K.y) }
      }), w = Math.max(ot, K.y + K.height);
    } else {
      const at = x + st, ot = m.get(_.id) ?? Math.min(R, G), nt = { x: ((g[ot] ?? N) + (g[ot + 1] ?? et)) / 2, y: at }, dt = { x: nt.x - A.width / 2, y: at - Dt.labelGap - A.height, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !1,
        from: N,
        to: et,
        gap: ot,
        y: at,
        route: {
          segments: [js({ x: N, y: at }, { x: et, y: at })],
          mid: nt,
          axis: "horizontal",
          label: dt,
          labelAside: { ...dt, y: dt.y - A.statusRoom },
          end: { x: et, y: at },
          endDirection: { x: Math.sign(et - N), y: 0 },
          start: { x: N, y: at }
        },
        label: A,
        band: { x: Math.min(N, et), y: x, width: Math.abs(et - N), height: st }
      }), w = at;
    }
    x += st + Dt.rowGap;
  }
  const S = v.size > 0 ? w + Dt.lastGap : b + Dt.emptyLifeline;
  for (const _ of k.values()) _.lifeline = { top: _.rect.y + _.rect.height, bottom: S };
  let O = 1 / 0, M = -1 / 0;
  for (const _ of k.values())
    O = Math.min(O, _.rect.x), M = Math.max(M, _.rect.x + _.rect.width);
  p.forEach((_, A) => {
    _ > 0 && (M = Math.max(M, (g[A] ?? 0) + _));
  }), Number.isFinite(O) || (O = 0, M = 0);
  const P = { x: O - Cs, y: -Cs, width: M - O + 2 * Cs, height: S + Cs };
  return { width: P.width, height: P.height, layout: { aspect: o, wrap: n, style: s.name, heads: k, messages: v, top: P } };
}
function By(e, t, n) {
  const s = n >= ct.width / ct.height, o = s ? ct.width : ct.height * n, i = s ? ct.width / n : ct.height;
  return Math.min(ct.maxScale, (o - 2 * ct.pad) / Math.max(1, e), (i - 2 * ct.pad) / Math.max(1, t));
}
function lh(e, t, n) {
  const s = Wy.flatMap((l) => Iy.map((c) => Hy(e, t, c, l, n))), o = s.map((l) => By(l.width, l.height, n)), i = Math.max(...o), r = i >= uo ? Math.max(uo, i * jy) : i * Ly;
  let a = s[0];
  return s.forEach((l, c) => {
    (o[c] ?? 0) >= r && (a = l);
  }), a.layout;
}
const Uy = [
  { name: "participant", line: !1, hideable: !0, patch: { status: mn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Ji, badge: !1, label: !0, sublabel: !1 } }
];
class ar {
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
  index = new Io(Uy);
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
const ns = /* @__PURE__ */ new Map(), Vy = 64;
function qy(e, t, n) {
  return {
    width: (e * uo + 2 * ct.pad) / ct.width * ne.width,
    height: (t * uo + 2 * ct.pad + n) / ct.height * ne.height
  };
}
function Xy(e) {
  const t = [...e].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${yt(t)})` : "";
}
function Yy(e) {
  const t = new ar(e), n = lh(t, Aa, Si), s = ys(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ct.width, Aa), o = qy(n.top.width, n.top.height, s), i = Xy(e.messages.map((a) => a.label)), r = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function Ky(e) {
  const t = JSON.stringify(e), n = ns.get(t);
  if (n) return n;
  const s = Yy(e);
  if (ns.size >= Vy) {
    const o = ns.keys().next().value;
    o !== void 0 && ns.delete(o);
  }
  return ns.set(t, s), s;
}
const Jy = th, Qy = ["sync", "async", "reply"], _i = ["start", "end"], fo = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, tw = Nt({
  id: le,
  kind: _e(Jy),
  label: Pe,
  hidden: Pn().optional(),
  ...Te
}), ew = Nt({
  id: le,
  from: de.describe("Id of the participant that sends the message"),
  to: de.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Pe,
  style: _e(Qy).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...Te
}), nw = {
  participants: _t(tw).min(1).max(fo.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: _t(ew).max(fo.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, sw = {
  at: Vt().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, ow = To("sequence", nw, sw);
function Na(e, t) {
  return { at: t, reached: e.reach(t) };
}
function iw(e, t, n) {
  return e.messages.filter((s) => {
    const o = e.rowOf(s);
    return o >= t.reached && o < n.reached;
  });
}
function rw(e, t) {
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
  const a = r.size > 0 ? `show the ${r.size === 1 ? "participant" : "participants"} ${yt([...r])} with "show"` : "";
  if (i) return a || void 0;
  const l = `move the cursor to it with "at": ${T(t)}`, c = [...new Set(n.ends)].filter((h) => e.get(h)?.hidden === !0);
  return c.length > 0 ? `${l} and show ${yt(c)} with "show"` : l;
}
function ch(e) {
  return {
    initial: () => Na(e, "start"),
    lasting: (t, n) => n.at === void 0 ? t : Na(e, n.at),
    moment: () => null,
    gate: (t, n) => !e.isMessage(t) || e.rowOf(t) < n.reached,
    gateReason: (t, n) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(n.lasting.at)})`;
    },
    gateHint: (t) => rw(e, t),
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || !e.isMessage(t)))
        return {
          message: `${T(t)} is a message, which ${T(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${T(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, n) => {
      const { prev: s, cur: o } = t;
      return iw(e, s.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
        id: `message:${i}`,
        kind: "message",
        targets: [i],
        stepOrder: n.at === i ? 0 : 1 / 0,
        sceneOrder: e.index.order(i),
        timing: { at: "message", duration: zt.message, arrives: i }
      }));
    }
  };
}
const Za = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function aw(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.messages;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    s = !0, t.error(["messages", r, "hidden"], Za.message, Za.hint);
    const { hidden: a, ...l } = i;
    return l;
  });
  return s ? { ...e, messages: o } : e;
}
function lw(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${an(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  en(n, ["participants"], t.participants.length, fo.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), en(n, ["messages"], t.messages.length, fo.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => we(n, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    we(n, r, o), _i.includes(o.id) && n.error([...r, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const l = o[a], c = e.get(l);
      c ? c.type !== "participant" && n.error([...r, a], `${T(l)} is ${zn(c.type)}, not a participant.`, `"from" and "to" name participants: ${yt(s)}.`) : n.error([...r, a], `No participant with id ${T(l)}.`, re(l, s) ?? `Participants: ${yt(s)}.`);
    }
  });
}
class cw {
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
    if (_i.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, i = this.model.get(n), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${yt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = re(n, [..._i, ...o]);
      s.error(t, `No message with id ${T(n)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((l) => this.model.get(l)?.ends?.includes(n));
      s.error(t, `${T(n)} is ${zn(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(n)}: ${yt(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function hw(e, t) {
  const n = t.sink, s = new ar(e);
  lw(s, e, n), Wt(n, ["title"], e.title, Y.sceneTitle, "The title"), Wt(n, ["summary"], e.summary, Y.summary, "The summary"), Ro(n, e.steps.length, t.inDeck);
  const o = new gn(s.index, e.steps, ch(s)), i = new cw(s, o.refs(n));
  return e.steps.forEach((r, a) => i.check(a)), { model: s, states: o.states };
}
function uw(e, t, n) {
  if (n !== "full") return !1;
  const s = e.state(t);
  if (s.pulse.length > 0) return !0;
  for (const [o, i] of s.objects) if (i.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function dw(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.objectFrames(n, r, o, i, (c, h) => h ? se(o.byId.get(`message:${c}`), r) : 1), l = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const c of e.messages) {
      const h = o.byId.get(`message:${c}`), u = a.get(c);
      !h || !u || u.entering !== "appear" || (l.set(c, ye(se(h, r))), a.set(c, { ...u, visible: 1 }));
    }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: uw(t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: a,
    drawing: l,
    busyPhase: er(r, i)
  };
}
function Da(e, t, n, s, o) {
  const i = e.settled(t, n, s, o);
  return { common: i.common, step: t, t: 0, motion: s, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const fw = {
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
}, pw = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function mw(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function hh(e, t) {
  const n = e.get(t), s = n?.participant ?? n?.message, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function gw(e, t, n, s) {
  const o = e.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const i = [];
  for (const r of e.messages) {
    const a = e.get(r)?.ends;
    if (!a || !n.drawn.has(r)) continue;
    const l = s.objects.get(r)?.label ?? null;
    a[0] === t && i.push({ role: "sends-to", id: a[1], label: n.label(a[1]), via: r, viaLabel: l }), a[1] === t && i.push({ role: "receives-from", id: a[0], label: n.label(a[0]), via: r, viaLabel: l });
  }
  return { type: "participant", noun: fw[o.kind], kind: o.kind, ...hh(e, t), relations: i };
}
function bw(e, t, n) {
  const s = e.get(t);
  if (s?.type !== "message" || !s.ends) return;
  const [o, i] = s.ends, r = s.style ?? "sync", a = [];
  n.drawn.has(o) && a.push({ role: "from", id: o, label: n.label(o) }), n.drawn.has(i) && a.push({ role: "to", id: i, label: n.label(i) });
  const l = [o === i ? `from ${T(n.label(o))} to itself` : `from ${T(n.label(o))} to ${T(n.label(i))}`, pw[r]], c = e.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...hh(e, t),
    extra: { style: r, from: o, to: i },
    where: l,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(c)} of ${String(e.messages.length)} in the exchange.`]
  };
}
function vw(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.participants.filter((s) => n.has(s)), ...t.messages.filter((s) => n.has(s))],
    label: (n, s) => mw(s, n),
    facts: (n, s) => {
      const o = s.state;
      return t.get(n)?.type === "participant" ? gw(t, n, s, o) : bw(t, n, s);
    }
  };
}
function yw(e, t, n, s) {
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
const ww = 9, Zn = { head: 6, label: 3, glyph: ww }, Fa = { head: 10, message: 6 }, Ce = { side: 22, above: 34, below: 26 };
function xw(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
function kw(e, t) {
  const n = { x: e.x - t.x * (St.length + St.back), y: e.y - t.y * (St.length + St.back) }, s = { x: e.x - t.x * (St.length + 1), y: e.y - t.y * (St.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: n.x + o.x * St.half, y: n.y + o.y * St.half }, r = { x: n.x - o.x * St.half, y: n.y - o.y * St.half };
  return `M${$(i.x)} ${$(i.y)}L${$(e.x)} ${$(e.y)}L${$(r.x)} ${$(r.y)}M${$(s.x)} ${$(s.y)}L${$(e.x)} ${$(e.y)}`;
}
class $w {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: l, rect: c } = i;
    this.paths = Ry(l), this.lifeline = E(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, s), this.root = E(t, "g", { class: `rv-node rv-participant rv-kind-${l.kind}`, "data-id": o, transform: Xt(c.x, c.y) }, n), this.rings = new Ue(t, E(t, "g", {}, this.root)), this.fill = E(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = E(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && E(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: E(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    l.glyph && (this.kind = Nc(t, l.kind), this.root.appendChild(this.kind));
    const h = E(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Jt(t, h, "rv-label", C.label, r.measure)), this.mark = new ke(t, this.root, He, (u, d) => ({ element: un(u, d), dots: [] })), this.status = new ke(t, this.root, mn, (u, d) => d === "idle" ? null : Co(u, d)), this.badge = new Xn(t, this.root, r);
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
    return n === void 0 && (n = Qt(t, C.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, n)), n;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.placed.rect;
    return [this.status.cover((s) => s === "idle" ? null : ie.status(s), t, n), this.mark.cover(ie.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  outline() {
    if (this.placed.box.shape === "box") return null;
    const { x: t, y: n } = this.placed.rect, s = this.paths.ring;
    return { d: this.paths.body, x: t, y: n, box: { x: t + s.x, y: n + s.y, width: s.width, height: s.height } };
  }
  draw(t, n) {
    const s = t.visible * Me(t);
    if (this.shown = s, V(this.root, s), V(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, i = ae(t.status, "off"), r = ae(t.status, "error"), a = ae(t.mark, "removed");
    V(this.fill, 1 - i), V(this.hatch, r), Lt(t.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, I(m.el, "class", `rv-outline${d ? ` rv-m-${d}` : ""}`)), V(m.el, f));
    });
    const l = Math.max(1, this.lines(t.label.to)) * C.label.line, c = o.textTop + (o.textBottom - o.textTop - l) / 2, h = o.centred ? "middle" : "start";
    Lt(t.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: o.textX, y: c, anchor: h, width: o.textWidth, line: C.label.line }), m.opacity(f), m.strike(a), m.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && I(this.kind, "transform", Xt(o.textX - wt.glyph - wt.glyphGap, c + C.label.line / 2 - wt.glyph / 2));
    const u = this.paths;
    this.status.draw(t.status, { x: u.status.x, y: u.status.y, scale: 1 }, n), this.mark.draw(t.mark, { x: u.mark.x, y: u.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: u.badge.x, y: u.badge.y, scale: 1, align: u.badgeAlign }), this.rings.draw(t.pulses, (d) => xw(u, d));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = $e(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - Zn.glyph, y: this.rect.y + t.y - Zn.glyph, width: 2 * Zn.glyph, height: 2 * Zn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: n } = this.placed;
    return [
      { x: t, y: n.top },
      { x: t, y: n.bottom }
    ];
  }
}
class Mw {
  constructor(t, n, s, o, i, r) {
    if (this.placed = s, this.line = new or(t, n.messages, s.id, s.route, o, s.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const l = kw(s.route.end, s.route.endDirection);
      for (const c of this.line.root.querySelectorAll(".rv-arrow")) I(c, "d", l);
    }
    const a = E(t, "clipPath", { id: r }, n.defs);
    this.clip = E(t, "rect", {}, a), this.clipRef = `url(#${r})`;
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
        I(this.clip, "x", o.x - Ce.side), I(this.clip, "width", o.width + 2 * Ce.side), I(this.clip, "y", o.y - Ce.side), I(this.clip, "height", Math.max(0, Ce.side + t * (o.height + Ce.side)));
      } else {
        const o = s.to >= s.from, i = s.from + t * (s.to - s.from), r = o ? s.from - Ce.side : i, a = o ? i : s.from + Ce.side;
        I(this.clip, "x", r), I(this.clip, "width", Math.max(0, a - r)), I(this.clip, "y", s.band.y - Ce.above), I(this.clip, "height", s.band.height + Ce.above + Ce.below);
      }
    }
    n !== this.clipped && (this.clipped = n, I(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(t, n) {
    this.setClip(n), this.line.draw(t, 0);
  }
}
class Sw {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Ia(n.aspect), this.layout = lh(t.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-sequence" });
    const o = E(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    const r = E(s, "g", { class: "rv-lifelines" }, this.content), a = E(s, "g", { class: "rv-messages" }, this.content), l = E(s, "g", { class: "rv-participants" }, this.content);
    for (const c of this.model.participants) {
      const h = this.layout.heads.get(c);
      h && this.heads.set(c, new $w(s, l, r, c, h, n, `url(#${i})`));
    }
    this.model.messages.forEach((c, h) => {
      const u = this.layout.messages.get(c), d = this.model.get(c);
      !u || !d || this.messages.set(c, new Mw(s, { messages: a, defs: o }, u, d.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return Ia(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const n = this.messages.get(t);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return Rt(xe([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), Fa.message);
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(t);
        return s ? Rt(s.rect, Fa.head) : void 0;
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
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: xe(s), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    if (s.type === "participant") return this.heads.get(t)?.rect;
    const o = this.messages.get(t);
    if (!o) return;
    const i = this.state(n.step), r = o.labelRect(i.objects.get(t)?.status), a = o.line.geometry.mid, l = o.placed.label.markRoom;
    return r ? { ...r, x: r.x + l, width: Math.max(1, r.width - l) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [];
    for (const [a, l] of this.heads) {
      if (!s.drawn.has(a)) continue;
      o.push(Rt(l.rect, Zn.head));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(Rt(c, 2)), o.push(...l.cornerRects()), i.push(l.lifelinePoints());
    }
    for (const [a, l] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const c = l.labelRect(s.objects.get(a)?.status);
      c && o.push(Rt(c, Zn.label)), i.push(l.line.geometry.samples.filter((h, u, d) => u % 4 === 0 || u === d.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, I(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
    return yw(
      this.engine,
      (s) => {
        const o = this.heads.get(s);
        return o ? { rect: o.placed.rect, radius: wt.radius } : void 0;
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
class _w {
  constructor(t) {
    this.scene = t, this.model = new ar(t), this.machine = new gn(this.model.index, t.steps, ch(this.model)), this.selection = vw(this);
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
    return t < 0 ? Da(this.machine, -1, 0, o, !1) : dw(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Da(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Sw(this, t);
  }
}
function Yo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Ew(e) {
  const t = {
    version: 1,
    template: "sequence",
    title: e.title,
    participants: e.participants.map((n) => Yo({ ...n })),
    messages: e.messages.map((n) => Yo({ ...n, style: n.style ?? "sync" })),
    steps: e.steps.map((n) => Yo({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const zw = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Wa = Ao({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: ow,
  css: zw,
  normalise: Ew,
  check: (e, t, n) => {
    hw(t, n);
  },
  size: (e) => Ky(e),
  engine: (e) => new _w(e)
}), Ow = {
  ...Wa,
  validate(e, t) {
    const n = t.sink.errors.length, s = aw(e, t.sink), o = Wa.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, Ut = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, fe = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, mt = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ht = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, Ei = { turn: 20, radius: 8 }, Ga = { keep: 0.8, tie: 1.02 }, Tw = Math.min(C.label.size, C.groupLabel.size, C.packet.size), zi = ct.minText / Tw, Oi = 16 / 9, Ha = 1.25;
function Ba(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Oi) / Math.log(Ha));
  return Oi * Ha ** Math.max(-8, Math.min(8, t));
}
function Pw(e, t, n, s = 0) {
  const o = ct.height - 2 * ct.pad - s, i = ct.height * n - 2 * ct.pad;
  return Math.min(ct.maxScale, i / Math.max(1, e), o / Math.max(1, t));
}
function Aw(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(jc) ? C.sublabelMono : C.sublabel;
}
function uh(e, t, n) {
  return e * C.label.line + (t > 0 ? Ut.subGap + t * n.line : 0);
}
function Rw(e, t, n) {
  const s = Aw(e, t);
  let o = 0, i = 1, r = 0;
  for (const c of e.variants(t, "label")) {
    const h = Qt(c, C.label, Ut.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, Be(h, C.label, n));
  }
  for (const c of e.variants(t, "sublabel")) {
    const h = Qt(c, s, Ut.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, Be(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Ut.minWidth, 2 * Ut.padX + o) / 2) * 2, l = Math.ceil(Math.max(Ut.minHeight, 2 * Ut.padY + uh(i, r, s)) / 2) * 2;
  return { id: t, width: a, height: l, textWidth: o, subStyle: s };
}
function Iw(e, t) {
  if (e === void 0) return { width: mt.dotWidth, height: mt.dotHeight, lines: [] };
  const n = Qt(e, C.packet, mt.maxText, t);
  return { width: Math.ceil(Be(n, C.packet, t)) + 2 * mt.padX, height: n.length * C.packet.line + 2 * mt.padY, lines: n };
}
function Cw(e, t) {
  const n = /* @__PURE__ */ new Map();
  let s = Ut.minHeight;
  for (const c of e.stages) {
    const h = Rw(e, c, t);
    n.set(c, h), s = Math.max(s, h.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const c of e.lanes) {
    let h = 0, u = 1;
    for (const d of e.variants(c, "label")) {
      const f = Qt(d, C.groupLabel, ht.maxText, t);
      u = Math.max(u, f.length), h = Math.max(h, Be(f, C.groupLabel, t));
    }
    o.set(c, { width: Math.ceil(h), lines: u, height: Math.max(ht.title, u * C.groupLabel.line + 2 * ht.titleTop), marked: e.marked(c) }), i.set(c, Math.max(0, ...e.variants(c, "badge").map((d) => $e(d, t))));
  }
  const r = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < r.length; c++) {
    const h = r[c - 1] ?? -1, u = r[c] ?? -1;
    for (let d = h + 1; d <= u; d++) a.add(d);
  }
  const l = /* @__PURE__ */ new Map();
  for (const c of e.stages) l.set(c, Math.max(0, ...e.variants(c, "badge").map((h) => $e(h, t))));
  return { model: e, measure: t, boxes: n, stageHeight: s, token: Iw(e.scene.item, t), titles: o, badges: i, stageBadges: l, hasEnd: r.includes(e.count), traversed: a };
}
function dh(e, t) {
  const n = e.boxes.get(t)?.width ?? 0, s = e.stageBadges.get(t) ?? 0;
  return Math.max(n, s > 0 ? s - kn.overhang + Ut.glyph + Ut.badgeClear : 0);
}
function fh(e) {
  return Math.max(e.token.width - fe.gap + 2 * mt.spill, Ut.minWidth);
}
function ph(e, t) {
  return e.y + e.height + mt.gap + t.height / 2;
}
function Ti(e) {
  return e.stageHeight + mt.gap + e.token.height + mt.below;
}
function po(e) {
  return Math.max(0, ...e.badges.values());
}
function mo(e) {
  let t = 0;
  for (const n of e.titles.values()) t = Math.max(t, ht.labelPad + n.width + (n.marked ? ht.markRoom : 0));
  return t;
}
function mh(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function gh(e, t) {
  return e.stages.map((n, s) => {
    const o = Math.floor(s / t), i = s % t, r = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function jw(e, t) {
  const n = Math.ceil(e.count / t), s = gh(e, t), o = [], i = [], r = mh(e);
  let a = [];
  for (let l = 0; l < n; l++) {
    const c = s.filter((f) => f.block === l);
    let h = e.hasLanes ? e.lanes.filter((f) => c.some((p) => e.laneOf(p.id) === f) || l === 0 && r.includes(f)) : [null];
    const u = c[0], d = l > 0 ? e.laneOf(e.stages[l * t - 1] ?? "") : null;
    if (e.hasLanes && u && d !== null) {
      const f = a.length - 1 - a.indexOf(d), p = e.laneOf(u.id), m = [...h].reverse();
      f + m.indexOf(p) < f + h.indexOf(p) && (h = m);
    }
    h.forEach((f, p) => {
      const m = i.length, g = c.filter((b) => f === null || e.laneOf(b.id) === f);
      for (const b of g) o.push({ id: b.id, row: m, column: b.column, dir: b.dir });
      i.push({ lane: f, rows: g.length > 0 || f === null ? [m] : [], gap: f === null ? fe.rowGap : p === 0 && l > 0 ? ht.blockGap : ht.gap });
    }), a = h;
  }
  return o.sort((l, c) => e.position(l.id) - e.position(c.id)), { cells: o, parts: i };
}
function Lw(e, t, n) {
  const s = gh(e, t), o = /* @__PURE__ */ new Map(), i = s.map((c, h) => {
    const u = e.laneOf(c.id) ?? "", d = o.get(u) ?? [], f = [c.column], p = c.column + c.dir;
    n && h === s.length - 1 && p >= 0 && p < t && f.push(p);
    let m = d.findIndex((g) => f.every((b) => !g.has(b)));
    m < 0 && (d.push(/* @__PURE__ */ new Set()), m = d.length - 1);
    for (const g of f) d[m]?.add(g);
    return o.set(u, d), { ...c, lane: u, sub: m };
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
function Nw(e, t) {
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
  for (const a of mh(e)) s.push({ lane: a, rows: [], gap: ht.gap });
  return { cells: n, parts: s };
}
function Zw(e, t, n) {
  const { model: s, token: o } = e, i = s.hasLanes, { cells: r, parts: a } = n === "runs" ? Nw(s, t) : n === "whole" ? Lw(s, t, e.hasEnd) : jw(s, t), l = new Array(t).fill(fh(e));
  for (const X of r) l[X.column] = Math.max(l[X.column] ?? 0, dh(e, X.id));
  const c = o.width + mt.slot, h = -12;
  if (i && t >= 2) {
    const X = h + mo(e) + ht.clear - (c + fe.gap / 2);
    X > (l[0] ?? 0) && (l[0] = Math.ceil(X));
  }
  const u = [];
  let d = c;
  for (let X = 0; X < t; X++)
    u.push(d), d += (l[X] ?? 0) + fe.gap;
  const f = d - fe.gap, p = r[r.length - 1], m = (X) => (u[X] ?? 0) + (l[X] ?? 0);
  let g = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (g = f + mt.slot + o.width);
  let b = g + ht.padX;
  if (i) {
    const X = t >= 2 ? (u[t - 1] ?? 0) - fe.gap / 2 : (u[0] ?? 0) + (l[0] ?? 0) / 2;
    b = Math.max(b, X + ht.clear + ht.badgeEnd + po(e)), b = Math.max(b, h + mo(e) + ht.clear + ht.badgeEnd + po(e));
  }
  const k = /* @__PURE__ */ new Map(), x = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((X, K) => {
    if (K > 0 && (v += X.gap), X.lane === null) {
      for (const z of X.rows)
        k.set(z, v + fe.top), v += fe.top + Ti(e);
      return;
    }
    const xt = e.titles.get(X.lane)?.height ?? ht.title;
    let J = v + xt;
    for (const z of X.rows)
      k.set(z, J + ht.top), J += ht.top + Ti(e);
    X.rows.length === 0 && (J += ht.top + e.stageHeight / 2);
    const tt = J + ht.bottom;
    x.set(X.lane, [...x.get(X.lane) ?? [], { rect: { x: h, y: v, width: b - h, height: tt - v }, title: xt }]), v = tt;
  });
  const w = /* @__PURE__ */ new Map();
  for (const X of r) w.set(X.id, { x: u[X.column] ?? 0, y: k.get(X.row) ?? 0, width: l[X.column] ?? 0, height: e.stageHeight });
  const S = (X) => w.get(X) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (X) => {
    const K = S(X);
    return { x: K.x + K.width / 2, y: ph(K, o) };
  }, M = r[0], P = [{ x: (u[0] ?? 0) - mt.slot - o.width / 2, y: M ? O(M.id).y : 0 }];
  for (const X of s.stages) P.push(O(X));
  if (p) {
    const X = S(p.id);
    P.push({ x: p.dir > 0 ? X.x + X.width + mt.slot + o.width / 2 : X.x - mt.slot - o.width / 2, y: O(p.id).y });
  }
  const _ = [], A = [], R = i ? h : u[0] ?? 0, G = i ? b : f, N = [...w.values()], et = (X, K, xt) => {
    const J = { x: X - o.width / 2 - mt.halo, y: Math.min(K, xt) - o.height / 2 - mt.halo, width: o.width + 2 * mt.halo, height: Math.abs(xt - K) + o.height + 2 * mt.halo };
    return !N.some((tt) => J.x < tt.x + tt.width && tt.x < J.x + J.width && J.y < tt.y + tt.height && tt.y < J.y + J.height);
  }, st = m(t - 1) + mt.swing + o.width / 2, at = (u[0] ?? 0) - mt.swing - o.width / 2, ot = (X, K) => {
    const J = K.y > X.y ? [[X, { x: X.x, y: K.y }, K], [X, { x: K.x, y: X.y }, K]] : [[X, { x: K.x, y: X.y }, K], [X, { x: X.x, y: K.y }, K]];
    for (const z of J) {
      const U = z[1];
      if (et(U.x, X.y, K.y)) return z;
    }
    const tt = Math.abs(st - (X.x + K.x) / 2) < Math.abs(at - (X.x + K.x) / 2) ? st : at;
    return [X, { x: tt, y: X.y }, { x: tt, y: K.y }, K];
  };
  let nt = 0;
  _.push([P[0], P[1]]);
  for (let X = 1; X < r.length; X++) {
    const K = r[X - 1], xt = r[X];
    if (!K || !xt) continue;
    const J = O(K.id), tt = O(xt.id), z = S(K.id), U = S(xt.id), it = z.y + z.height / 2, Q = U.y + U.height / 2;
    if (K.column !== xt.column) {
      _.push(J.y === tt.y ? [J, tt] : ot(J, tt));
      const F = K.dir > 0 ? z.x + z.width : z.x, H = K.dir > 0 ? U.x : U.x + U.width, lt = (F + H) / 2;
      A.push({ from: K.id, to: xt.id, points: it === Q ? [{ x: F, y: it }, { x: H, y: Q }] : [{ x: F, y: it }, { x: lt, y: it }, { x: lt, y: Q }, { x: H, y: Q }] });
      continue;
    }
    nt++;
    const y = K.dir, j = y > 0 ? m(K.column) + mt.swing + o.width / 2 : (u[K.column] ?? 0) - mt.swing - o.width / 2;
    _.push([J, { x: j, y: J.y }, { x: j, y: tt.y }, tt]);
    const W = y > 0 ? z.x + z.width : z.x, D = y > 0 ? U.x + U.width : U.x, B = y > 0 ? G + Ei.turn : R - Ei.turn;
    A.push({ from: K.id, to: xt.id, points: [{ x: W, y: it }, { x: B, y: it }, { x: B, y: Q }, { x: D, y: Q }] });
  }
  p && _.push([O(p.id), P[P.length - 1]]);
  const dt = new Set(r.map((X) => X.row)).size;
  return { stages: w, lanes: x, connectors: A, places: P, legs: _, columns: t, rows: dt, turns: nt, mode: n };
}
function Dw(e) {
  const { model: t, token: n } = e, s = t.hasLanes, o = n.width + mt.slot;
  let i = Math.max(fh(e), ...t.stages.map((O) => dh(e, O)));
  const r = -12;
  if (s) {
    const O = 2 * (r + mo(e) + ht.clear - o);
    O > i && (i = Math.ceil(O / 2) * 2);
  }
  const a = o, l = a + i / 2, c = a + i;
  let h = c + ht.padX;
  s && (h = Math.max(h, l + ht.clear + ht.badgeEnd + po(e)), h = Math.max(h, r + mo(e) + ht.clear + ht.badgeEnd + po(e)), e.hasEnd && (h = Math.max(h, c + mt.slot + n.width + ht.padX)));
  const u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, M) => (u.set(O, { x: a, y: M, width: i, height: e.stageHeight }), M + Ti(e));
  if (s) {
    const O = [];
    for (const M of t.stages) {
      const P = t.laneOf(M) ?? "", _ = O[O.length - 1];
      _ && _.lane === P ? _.ids.push(M) : O.push({ lane: P, ids: [M] });
    }
    for (const M of t.lanes) t.stagesOf(M).length === 0 && O.push({ lane: M, ids: [] });
    for (const M of O) {
      const P = e.titles.get(M.lane)?.height ?? ht.title;
      let _ = f + P;
      for (const R of M.ids) _ = p(R, _ + ht.top);
      M.ids.length === 0 && (_ += ht.top + e.stageHeight / 2);
      const A = _ + ht.bottom;
      d.set(M.lane, [...d.get(M.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: A - f }, title: P }]), f = A + ht.gap;
    }
  } else
    for (const O of t.stages) f = p(O, f + fe.top) + fe.columnGap;
  const m = (O) => {
    const M = u.get(O) ?? { y: 0, height: 0 };
    return { x: l, y: ph(M, n) };
  }, g = t.stages, b = m(g[0] ?? ""), k = m(g[g.length - 1] ?? ""), x = [{ x: a - mt.slot - n.width / 2, y: b.y }, ...g.map(m), { x: c + mt.slot + n.width / 2, y: k.y }], v = [[x[0], b]], w = [], S = a - mt.swing - n.width / 2;
  for (let O = 1; O < g.length; O++) {
    const M = g[O - 1] ?? "", P = g[O] ?? "", _ = m(M), A = m(P);
    v.push([_, { x: S, y: _.y }, { x: S, y: A.y }, A]);
    const R = u.get(M) ?? { y: 0, height: 0 }, G = u.get(P) ?? { y: 0 };
    w.push({ from: M, to: P, points: [{ x: l, y: R.y + R.height }, { x: l, y: G.y }] });
  }
  return v.push([k, x[x.length - 1]]), { stages: u, lanes: d, connectors: w, places: x, legs: v, columns: 1, rows: g.length, turns: 0, mode: "column" };
}
function Ua(e, t) {
  return { x: e.x - t.width / 2 - mt.halo, y: e.y - t.height / 2 - mt.halo, width: t.width + 2 * mt.halo, height: t.height + 2 * mt.halo };
}
function Fw(e, t, n) {
  const { token: s } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - Ut.overhang, y: p.y - Ut.overhang, width: p.width + 2 * Ut.overhang, height: p.height + 2 * Ut.overhang });
  for (const p of t.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of t.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, m) => m).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && i.add(e.model.count + 1);
  for (const p of i) {
    const m = t.places[p];
    m && o.push(Ua(m, s));
  }
  t.legs.forEach((p, m) => {
    if (e.traversed.has(m))
      for (const g of p) o.push(Ua(g, s));
  });
  const r = xe(o), a = fe.margin - r.x, l = fe.margin - r.y, c = (p) => ({ x: p.x + a, y: p.y + l }), h = (p) => ({ x: p.x + a, y: p.y + l, width: p.width, height: p.height }), u = /* @__PURE__ */ new Map();
  for (const [p, m] of t.stages) u.set(p, h(m));
  const d = /* @__PURE__ */ new Map();
  for (const [p, m] of t.lanes) d.set(p, m.map((g) => ({ rect: h(g.rect), title: g.title })));
  const f = /* @__PURE__ */ new Map();
  for (const [p, m] of e.titles) f.set(p, { width: m.width, lines: m.lines });
  return {
    aspect: n,
    mode: t.mode,
    columns: t.columns,
    rows: t.rows,
    turns: t.turns,
    split: [...t.lanes.values()].reduce((p, m) => p + Math.max(0, m.length - 1), 0),
    boxes: e.boxes,
    stages: u,
    lanes: d,
    laneTitles: f,
    connectors: t.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(c) })),
    token: s,
    places: t.places.map(c),
    legs: t.legs.map((p) => p.map(c)),
    bounds: { x: 0, y: 0, width: r.width + 2 * fe.margin, height: r.height + 2 * fe.margin }
  };
}
function Ww(e, t, n) {
  return t <= 1 || n === "column" ? Dw(e) : Zw(e, t, n);
}
function Gw(e) {
  const t = [];
  for (let n = 1; n <= e; n++) {
    const s = Math.ceil(e / n);
    t.includes(s) || t.push(s);
  }
  return t;
}
function Va(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function Hw(e) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), n = e.filter((i) => i.zoom >= zi);
  if (n.length > 0) {
    const i = Math.min(...n.map((l) => l.split)), r = n.filter((l) => l.split === i), a = t(r).zoom * Ga.keep;
    return [...r.filter((l) => l.zoom >= a)].sort(Va)[0];
  }
  const s = t(e);
  return [...e.filter((i) => i.zoom >= s.zoom / Ga.tie)].sort((i, r) => i.split - r.split || Va(i, r))[0] ?? s;
}
function Bw(e, t, n) {
  const s = Cw(e, t), o = ys(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ct.height * n, t), i = [], r = (a, l) => {
    const c = Fw(s, Ww(s, a, l), n);
    i.push({ layout: c, zoom: Pw(c.bounds.width, c.bounds.height, n, o), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const a of Gw(e.count))
    a <= 1 || (r(a, "blocks"), e.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function bh(e, t, n) {
  return Hw(Bw(e, t, n)).layout;
}
function Uw(e, t) {
  const n = e.places.length - 2, s = Math.max(-1, Math.min(n, t)), o = Math.floor(s);
  return s - o < 1e-9 ? Us(e, o) : new bs(e.legs[o + 1] ?? []).at(s - o).point;
}
function Us(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const Vw = [
  { name: "stage", line: !1, hideable: !1, patch: { status: mn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Fe = "start", Vn = "end";
class lr {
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
  index = new Io(Vw);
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
    return t === Fe || t === Vn || this.positions.has(t);
  }
  position(t) {
    return t === Fe ? -1 : t === Vn ? this.stages.length : this.positions.get(t) ?? -1;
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
    let n = Fe;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), t.push(this.position(n));
    return t;
  }
}
const vh = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function qw(e) {
  const t = 1 + (e - 1) * vh.regularShare;
  return {
    width(n, s) {
      const o = lo.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? e : t);
    }
  };
}
const Xw = vh.bold.map(qw), ss = /* @__PURE__ */ new Map(), Yw = 64, Ko = { label: 16, sublabel: 18 };
function Kw(e, t, n) {
  return {
    width: (e * zi + 2 * ct.pad) / ct.width * ne.width,
    height: (t * zi + 2 * ct.pad + n) / ct.height * ne.height
  };
}
function qa(e) {
  const t = e.stages.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${yt(t)})` : "";
}
function Jw(e) {
  const t = new lr(e), n = e.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), s = (r) => Math.max(r.width / ne.width, r.height / ne.height);
  let o = { width: 0, height: 0 };
  for (const r of Xw) {
    const a = bh(t, r, Oi), l = Kw(a.bounds.width, a.bounds.height, ys(n, ct.width, r));
    s(l) > s(o) && (o = l);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Ko.label)} characters so that each stage stays one column wide${qa(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Ko.label)} characters and sublabels to about ${String(Ko.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${qa(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function Qw(e) {
  const t = JSON.stringify(e), n = ss.get(t);
  if (n) return n;
  const s = Jw(e);
  if (ss.size >= Yw) {
    const o = ss.keys().next().value;
    o !== void 0 && ss.delete(o);
  }
  return ss.set(t, s), s;
}
const Fn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, go = "token";
function t0(e, t, n) {
  return e >= n || t < e ? "ok" : t === e ? "active" : "idle";
}
function yh(e) {
  return {
    initial: () => ({ at: Fe, position: -1 }),
    lasting: (t, n, s) => {
      const o = n.at !== void 0 && e.isPlace(n.at) ? n.at : t.at, i = e.position(o);
      return e.stages.forEach((r, a) => {
        const l = s.get(r);
        l && (l.status = t0(i, a, e.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = e.get(t)?.type ?? "stage";
      return {
        message: `${T(t)} is ${zn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${T(t)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, i = o !== Fe && o !== Vn && e.isStage(o) ? [o] : [];
      return [{ id: go, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: zt.main, arrives: i }], self: null } }];
    },
    carries: (t, n, s) => n === "status" && e.isStage(t) && s.prev.lasting.at !== s.cur.lasting.at ? go : void 0
  };
}
function e0(e, t, n) {
  for (const r of e.index.duplicates)
    n.error([...r.path, "id"], `The id ${T(r.id)} is already used at ${an(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  en(n, ["stages"], t.stages.length, Fn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = t.lanes;
  s !== void 0 && en(n, ["lanes"], s.length, Fn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Wt(n, ["item"], t.item, Fn.item, "The item");
  const o = (s ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((r, a) => we(n, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const l = ["stages", a];
    if (we(n, l, r), (r.id === Fe || r.id === Vn) && n.error([...l, "id"], `A stage may not have the id ${T(r.id)}: "at": ${T(r.id)} names the place ${r.id === Fe ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${T(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((c) => c !== r.id && c.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...l, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${yt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...l, "lane"], `No lane with id ${T(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${T(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        n.error([...l, "lane"], `${T(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${yt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...l, "lane"], `No lane with id ${T(r.lane)}.`, re(r.lane, o) ?? `Lanes: ${yt(o)}.`);
    }
  });
}
function n0(e, t, n) {
  const s = [Fe, Vn, ...e.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || e.isPlace(r)) return;
    const a = ["steps", i, "at"], l = e.get(r), c = `"at" takes "start", "end" or the id of a stage: ${yt(e.stages.filter((h) => h !== Fe && h !== Vn))}.`;
    if (r === "") {
      n.error(a, '"at" is empty.', c);
      return;
    }
    if (l?.type === "lane") {
      n.error(a, `${T(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${yt(e.stagesOf(r))}. ${c}`);
      return;
    }
    n.error(a, `No stage with id ${T(r)}.`, re(r, s) ?? c);
  });
}
function s0(e, t, n) {
  const s = n.sink, o = new lr(t);
  e0(o, t, s), Wt(s, ["title"], t.title, Y.sceneTitle, "The title"), Wt(s, ["summary"], t.summary, Y.summary, "The summary"), Ro(s, t.steps.length, n.inDeck), n0(o, t, s);
  const r = new gn(o.index, t.steps, yh(o)).refs(s);
  t.steps.forEach((a, l) => r.checkCommon(l, a));
}
function Vs(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function o0(e, t, n, s, o) {
  const i = n.byId.get(go);
  if (!i || e === t) return Vs(t);
  const r = se(i, s);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < e) return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - pt(2 * r), in: pt(2 * r - 1) };
  if (r >= 1) return Vs(t);
  if (r <= 0) return Vs(e);
  const a = ye(r);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function i0(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function r0(e, t, n) {
  return e === t ? pt(n - t) : e > t ? pt(n - (e - 1)) : null;
}
function a0(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = t.objectFrames(n, r, o, i, () => 1), h = a.lasting.position, u = l.lasting.position, d = o.byId.get(go);
  if (d && i === "full" && u > h) {
    const f = h + (u - h) * ye(se(d, r));
    e.stages.forEach((p, m) => {
      const g = c.get(p);
      if (!g || g.status.from === g.status.to || m > u || a.set.get(p)?.status !== l.set.get(p)?.status) return;
      const b = r0(m, h, f);
      b !== null && c.set(p, { ...g, status: { ...g.status, p: b } });
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: i0(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: c,
    token: o0(h, u, o, r, i),
    busyPhase: er(r, i)
  };
}
function Xa(e, t, n, s, o) {
  const i = e.state(t), r = e.settled(t, n, s, o);
  return { common: r.common, step: t, t: 0, motion: s, objects: r.objects, token: Vs(i.lasting.position), busyPhase: 0 };
}
function l0(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function wh(e, t) {
  const s = e.get(t)?.type === "lane" ? e.scene.lanes?.find((i) => i.id === t) : e.scene.stages.find((i) => i.id === t), o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function c0(e, t, n, s) {
  const o = e.position(t), i = [], r = e.stages[o - 1], a = e.stages[o + 1];
  r !== void 0 && n.drawn.has(r) && i.push({ role: "after", id: r, label: n.label(r) }), a !== void 0 && n.drawn.has(a) && i.push({ role: "before", id: a, label: n.label(a) });
  const l = e.laneOf(t), c = [];
  l !== null && n.drawn.has(l) && (i.push({ role: "inside", id: l, label: n.label(l) }), c.push(`in lane ${T(n.label(l))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(e.count)}.`];
  if (s.lasting.position === o) {
    const u = e.scene.item;
    h.push(u !== void 0 ? `The item ${T(u)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...wh(e, t), where: c, told: ["inside"], relations: i, sentences: h };
}
function h0(e, t, n) {
  const s = e.stagesOf(t).filter((o) => n.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: n.label(o) }));
  return { type: "lane", noun: "Lane", ...wh(e, t), relations: s };
}
function u0(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.lanes.filter((s) => n.has(s)), ...t.stages.filter((s) => n.has(s))],
    label: (n, s) => l0(s, n),
    facts: (n, s) => {
      const o = s.state, i = t.get(n)?.type;
      return i === "stage" ? c0(t, n, s, o) : i === "lane" ? h0(t, n, s) : void 0;
    }
  };
}
function d0(e, t, n) {
  const s = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), o = [];
  for (const i of e.model.lanes)
    if (s.drawn.has(i))
      for (const r of t.lanes.get(i) ?? []) o.push({ id: i, form: "body", rect: r.rect, radius: ht.radius });
  for (const i of e.model.stages) {
    const r = t.stages.get(i);
    r && s.drawn.has(i) && o.push({ id: i, form: "body", rect: r, radius: Ut.radius });
  }
  return o;
}
const f0 = 9, Le = { stage: 6, glyph: f0, label: 3 }, Ya = { stage: 10, lane: 4 }, bo = 9;
class p0 {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.body = qt(0, 0, o.width, o.height, Ut.radius), this.root = E(t, "g", { class: "rv-pipe-stage", "data-id": s, transform: Xt(o.x, o.y) }, n), this.rings = new Ue(t, E(t, "g", {}, this.root)), this.fill = E(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = E(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let u = 0; u < 2; u++) this.outlines.push({ el: E(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const l = E(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Jt(t, l, "rv-label", C.label, r.measure));
    const c = E(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Jt(t, c, h, i.subStyle, r.measure)), this.mark = new ke(t, this.root, He, (u, d) => ({ element: un(u, d), dots: [] })), this.status = new ke(t, this.root, mn, (u, d) => d === "idle" ? null : Co(u, d)), this.badge = new Xn(t, this.root, r);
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
    return o === void 0 && (o = Qt(t, n ? this.box.subStyle : C.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  shown = 0;
  covers() {
    if (this.shown <= 0) return [];
    const { x: t, y: n } = this.rect;
    return [this.status.cover((s) => s === "idle" ? null : ie.status(s), t, n), this.mark.cover(ie.mark, t, n), this.badge.cover(t, n)].filter((s) => s !== null);
  }
  draw(t, n) {
    const s = t.visible * Me(t);
    if (this.shown = s, V(this.root, s), s <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = ae(t.status, "off"), a = ae(t.mark, "removed");
    V(this.fill, 1 - r), V(this.hatch, ae(t.status, "error")), Lt(t.mark).forEach(([f, p], m) => {
      const g = this.outlines[m];
      g && (g.mark !== f && (g.mark = f, I(g.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), V(g.el, p));
    });
    const l = uh(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), c = (i - l) / 2, h = o / 2, u = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null;
    Lt(t.label).forEach(([f, p], m) => {
      const g = this.labels[m];
      g && (g.set(f, { x: h, y: c, anchor: "middle", width: this.box.textWidth, line: C.label.line }), g.opacity(p), g.strike(a), g.fill(u));
    });
    const d = c + Math.max(1, this.lines(t.label.to, !1)) * C.label.line + Ut.subGap;
    Lt(t.sublabel).forEach(([f, p], m) => {
      const g = this.subs[m];
      g && (g.set(f, { x: h, y: d, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), g.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: qt(-f, -f, o + 2 * f, i + 2 * f, Ut.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = $e(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - bo - 1, width: n, height: 2 * bo + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - Le.glyph, y: t.y - Le.glyph, width: 2 * Le.glyph, height: 2 * Le.glyph },
      { x: t.x - Le.glyph, y: t.y + t.height - Le.glyph, width: 2 * Le.glyph, height: 2 * Le.glyph }
    ];
  }
}
class m0 {
  constructor(t, n, s, o, i, r) {
    this.id = s, this.list = o, this.titleWidth = i, this.root = E(t, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const l = new Ue(t, E(t, "g", {}, this.root)), c = a.rect, h = { x: c.x, y: c.y, width: c.width, height: c.height, rx: ht.radius };
      E(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const u = [0, 1].map(() => ({ el: E(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), d = [0, 1].map(() => new Jt(t, this.root, "rv-group-label", C.groupLabel, r.measure));
      return { part: a, outlines: u, labels: d, rings: l };
    }), this.mark = new ke(t, this.root, He, (a, l) => ({ element: un(a, l), dots: [] })), this.badge = new Xn(t, this.root, r);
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
    return this.shown <= 0 ? [] : [this.mark.cover(ie.mark), this.badge.cover()].filter((t) => t !== null);
  }
  draw(t) {
    const n = t.visible * Me(t);
    if (this.shown = n, V(this.root, n), n <= 0) return;
    const s = ae(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      Lt(t.mark).forEach(([l, c], h) => {
        const u = r.outlines[h];
        u && (u.mark !== l && (u.mark = l, I(u.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), V(u.el, c));
      }), Lt(t.label).forEach(([l, c], h) => {
        const u = r.labels[h];
        u && (u.set(l, { x: a.x + ht.labelPad, y: a.y + ht.titleTop, anchor: "start", width: ht.maxText, line: C.groupLabel.line }), u.opacity(c), u.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...u.lineWidths())));
      }), r.rings.draw(t.pulses, (l) => ({ d: qt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, ht.radius + l) }));
    }
    const o = this.first.rect, i = o.y + ht.titleTop + C.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ht.labelPad + this.titleWidth + ht.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ht.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = $e(t, { width: (r, a) => n.width(r, a) }), o = this.first.rect, i = o.y + ht.titleTop + C.groupLabel.line / 2;
    return { x: o.x + o.width - ht.badgeEnd - s, y: i - bo - 1, width: s, height: 2 * bo + 2 };
  }
}
function g0(e, t) {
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
class b0 {
  constructor(t, n, s) {
    this.connector = s, this.root = E(t, "g", { class: "rv-connector" }, n);
    const o = s.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, l = (i.x - r.x) / a, c = (i.y - r.y) / a, h = { x: i.x - l * St.back, y: i.y - c * St.back }, u = { x: h.x - l * St.length, y: h.y - c * St.length }, d = [...o.slice(0, -1), { x: u.x + l, y: u.y + c }];
    E(t, "path", { class: "rv-edge-line", d: g0(d, Ei.radius) }, this.root);
    const f = -c * St.half, p = l * St.half;
    E(t, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(u.x + f)} ${$(u.y + p)}L${$(u.x - f)} ${$(u.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, n) {
    const s = t ? Me(t) : 1, o = n ? Me(n) : 1;
    V(this.root, Math.min(s, o));
  }
}
class Ka {
  constructor(t, n, s) {
    this.token = s, this.root = E(t, "g", { class: "rv-token" }, n);
    const o = s.width, i = s.height, r = qt(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    E(t, "path", { class: "rv-token-halo", d: r }, this.root), E(t, "path", { class: "rv-token-shape", d: r }, this.root), s.lines.forEach((a, l) => {
      const c = E(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + mt.padY + l * C.packet.line + C.packet.line / 2 + vs(C.packet.size) }, this.root);
      c.textContent = a;
    }), V(this.root, 0);
  }
  token;
  root;
  at = null;
  cover() {
    const t = this.at;
    if (!t) return null;
    const n = this.token.width / 2 + mt.halo, s = this.token.height / 2 + mt.halo;
    return { rect: { x: t.x - n, y: t.y - s, width: 2 * n, height: 2 * s }, radius: Math.min(s, 10.5 + mt.halo) };
  }
  place(t, n) {
    if (this.at = t && n > 0 ? t : null, !t || n <= 0) {
      V(this.root, 0);
      return;
    }
    I(this.root, "transform", Xt(t.x, t.y)), V(this.root, n);
  }
}
class v0 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Ba(n.aspect), this.layout = bh(t.model, n.measure, this.aspect), this.element = E(s, "g", { class: "rv-scene rv-pipeline" });
    const o = E(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = E(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), E(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    const r = E(s, "g", {}, this.content), a = E(s, "g", {}, this.content), l = E(s, "g", {}, this.content), c = E(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const u = this.layout.lanes.get(h);
      u && u.length > 0 && this.lanes.set(h, new m0(s, r, h, u, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new b0(s, a, h));
    for (const h of this.model.stages) {
      const u = this.layout.stages.get(h), d = this.layout.boxes.get(h);
      u && d && this.stages.set(h, new p0(s, l, h, u, d, n, `url(#${i})`));
    }
    this.tokens = [new Ka(s, c, this.layout.token), new Ka(s, c, this.layout.token)];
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
    return Ba(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const n = Us(this.layout, t), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? Rt(xe(o.map((i) => i.rect)), Ya.lane) : void 0;
    }
    const s = this.layout.stages.get(t);
    return s ? Rt(xe([s, this.tokenRect(n.position)]), Ya.stage) : void 0;
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && s.push(i);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: xe(s), scale: 1 };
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
      o.push(Rt(l.rect, Le.stage));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(Rt(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.lanes) {
      o.push(...l.titleRects());
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      c && o.push(Rt(c, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(Rt(this.tokenRect(s.lasting.position), Le.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [n, s] = this.tokens;
    if (t.travel) {
      n.place(Uw(this.layout, t.position), 1), s.place(null, 0);
      return;
    }
    n.place(t.out > 0 ? Us(this.layout, t.from) : null, t.out), s.place(Us(this.layout, t.to), t.in);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, I(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
    return d0(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class y0 {
  constructor(t) {
    this.scene = t, this.model = new lr(t), this.machine = new gn(this.model.index, t.steps, yh(this.model)), this.selection = u0(this);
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
    return t < 0 ? Xa(this.machine, -1, 0, o, !1) : a0(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Xa(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new v0(this, t);
  }
}
function Jo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function w0(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((n) => Jo({ ...n })),
    steps: e.steps.map((n) => Jo({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((n) => Jo({ ...n }))), t;
}
const x0 = Nt({
  id: le,
  label: Pe,
  ...Te
}), k0 = Nt({
  id: le,
  label: Pe,
  sublabel: Oo.optional(),
  lane: le.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...Te
}), $0 = {
  item: Vt().min(1).max(Fn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: _t(x0).max(Fn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: _t(k0).min(1).max(Fn.stages.hard).describe("The stages, in the order the item passes them")
}, M0 = {
  at: Vt().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, S0 = To("pipeline", $0, M0), _0 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(mt.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(C.packet.size)}px; font-weight: ${String(C.packet.weight)}; }
`, E0 = Ao({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: S0,
  css: _0,
  normalise: w0,
  check: s0,
  size: (e) => Qw(e),
  engine: (e) => new y0(e)
}), ft = {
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
  titleLinePx: ct.height / 60,
  tie: 0.01
}, tn = 13, Pi = 16 / 9, Ja = [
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
function z0(e) {
  let t = 0, n = Ja.length - 1;
  for (; t <= n; ) {
    const s = t + n >> 1, o = Ja[s];
    if (e < o[0]) n = s - 1;
    else if (e > o[1]) t = s + 1;
    else return !0;
  }
  return !1;
}
const O0 = /^[\p{Lu}\p{Nd}]$/u;
function xh(e, t) {
  let n = 0;
  for (const s of e)
    z0(s.codePointAt(0) ?? 0) ? n += ft.wide : t === "mono" ? n += ft.mono : t === "semibold" ? n += O0.test(s) ? ft.semiboldTall : ft.semibold : n += ft.ui;
  return n;
}
function dn(e) {
  return e === null ? "null" : typeof e == "number" ? Mc(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function qs(e) {
  return xh(dn(e), "mono");
}
function on(e, t, n) {
  const s = [];
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.[n];
    typeof i == "string" && s.push(i);
  }
  return s;
}
function Ls(e, t) {
  return Math.max(0, ...e.map((n) => xh(n, t)));
}
function T0(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function kh(e, t, n) {
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const u = e[c];
      a += u.width + (h > 0 ? n : 0), l = Math.max(l, u.height);
    }), s = Math.max(s, a), o += l + (r > 0 ? n : 0);
  }), { width: s, height: o };
}
function P0(e, t, n) {
  const s = Math.sqrt(ct.width * ct.height * t), o = s / t;
  return Math.min((s - 2 * ct.pad) / Math.max(1e-6, e.width), (o - 2 * ct.pad - n * ft.titleLinePx) / Math.max(1e-6, e.height), tn * ct.maxScale);
}
function $h(e, t, n) {
  let s = null;
  for (const o of T0(e.length)) {
    const i = P0(kh(e, o, ft.gap), t, n);
    (!s || i > s.px * (1 + ft.tie)) && (s = { lines: o, px: i });
  }
  return s?.lines ?? [[0]];
}
function Mh(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const l of e.tables.values()) {
    const c = /* @__PURE__ */ new Map(), h = (g, b) => c.set(g, Math.max(c.get(g) ?? 0, b));
    for (const g of t) {
      for (const [b, k] of g.tables.get(l.id)?.values ?? []) {
        const x = e.get(b)?.column;
        x != null && h(x, qs(k));
      }
      for (const b of g.changes) {
        if (b.kind !== "update" || b.table !== l.id || !b.previous) continue;
        const k = e.get(b.target)?.column;
        k != null && h(k, qs(b.previous.value) + qs(b.value) + ft.pad);
      }
    }
    let u = !1;
    const d = /* @__PURE__ */ new Map();
    for (const g of l.columns) {
      const b = [...g.sublabel !== null ? [g.sublabel] : [], ...on(e, g.global, "sublabel")];
      b.length > 0 && (u = !0);
      const k = Ls([g.label, ...on(e, g.global, "label")], "semibold");
      d.set(g.id, ft.pad + Math.max(k + ft.glyph, Ls(b, "mono"), c.get(g.id) ?? 0));
    }
    const f = on(e, l.id, "badge"), p = Ls([l.def.label, ...on(e, l.id, "label")], "semibold") + ft.glyph + (f.length > 0 ? Ls(f, "ui") + ft.pad : 0), m = ft.bar + [...d.values()].reduce((g, b) => g + b, 0);
    n.set(l.id, {
      id: l.id,
      width: ft.tablePad + Math.max(p, m),
      height: ft.title + ft.header + (u ? ft.sub : 0) + ft.row * l.rows.length + ft.bottom,
      title: p,
      sub: u,
      columns: d
    });
  }
  const s = e.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((l) => [...l].length)) <= ft.titleChars ? ft.titleShort : ft.titleLong, i = [...n.values()], r = $h(i, Pi, o), a = kh(i, r, ft.gap);
  return { tables: n, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + ft.pictureX, pictureHeight: a.height + ft.pictureY + o };
}
const A0 = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function Ai(e, t) {
  return `${e}.${t}`;
}
function Xs(e, t) {
  return `${e}#${t}`;
}
function rn(e, t, n) {
  return `${e}#${t}.${n}`;
}
class cr {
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
            this.index.add(this.object(rn(n.id, i.id, r.id), "cell", ["tables", s, "rows"], { table: n.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new Io(A0);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, n, s) {
    const o = { id: n.id, global: Ai(t.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    t.columns.push(o), t.columnById.set(n.id, o);
  }
  addRow(t, n, s) {
    const o = { id: n.id, global: Xs(t.id, n.id), insertedAt: s, cells: n.cells, def: n };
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
const R0 = ["insert", "update", "delete", "addColumn", "removeColumn"];
function I0(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function Sh(e) {
  const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of e.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), i = s.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const l of i) {
        const c = rn(s.id, a.id, l.id);
        n.add(c), Object.prototype.hasOwnProperty.call(a.cells, l.id) && r.set(c, a.cells[l.id]);
      }
    }
    t.set(s.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: n, changes: [] };
}
const C0 = { error: () => {
}, warn: () => {
} };
function Qa(e, t) {
  const n = e.lastIndexOf(t);
  return n > 0 ? e.slice(n + 1) : null;
}
class j0 {
  constructor(t, n, s, o, i = C0) {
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
    const s = ["apply", n], o = R0.filter((l) => t[l] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${yt(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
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
    o ? this.report.error(n, `${T(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${yt(i)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${T(t)}.`, re(t, i) ?? `Tables of this scene: ${yt(i)}.`);
  }
  rowsList(t, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${T(t.id)} here: ${yt(s)}.` : `${T(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, n, s, o, i) {
    if (!t.rowById.has(s)) {
      const r = Qa(s, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${T(s)} is not a row id of ${T(t.id)}.`, `Write the row's own id, ${T(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(s)} in ${T(t.id)}.`, re(s, n.rows) ?? this.rowsList(t, n)), null);
    }
    if (!n.rows.includes(s)) {
      const r = t.rowById.get(s)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${T(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(s)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(t, n, s, o, i) {
    if (!t.columnById.has(s)) {
      const a = Qa(s, ".");
      return a !== null && t.columnById.has(a) && s.startsWith(`${t.id}.`) ? (this.report.error(o, `${T(s)} is not a column id of ${T(t.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(s)} in ${T(t.id)}.`, re(s, n.columns) ?? `Columns of ${T(t.id)} here: ${yt(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = t.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${T(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${T(s)} does not exist yet: steps[${String(a)}] adds it.`, i === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const r = n.removed.get(s);
    return r !== void 0 ? (i === "value" ? this.report.error(o, `The column ${T(s)} was removed at steps[${String(r)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, r === this.step ? `The column ${T(s)} is already removed in this step.` : `The column ${T(s)} was already removed at steps[${String(r)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(t, n, s) {
    const o = n.insert, i = this.table(t.id), r = ["apply", s, "insert"];
    if (i.rows.includes(o.id)) {
      const h = i.deleted.get(o.id), u = L0(o.id, t.rows.map((d) => d.id));
      this.report.error([...r, "id"], `The row ${T(o.id)} already exists in ${T(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${T(u)}.`);
      return;
    }
    const a = [];
    let l = !0;
    for (const [h, u] of Object.entries(o.cells)) {
      const d = this.resolveColumn(t, i, h, [...r, "cells", h], "value");
      d === null ? l = !1 : a.push([d, u]);
    }
    if (!l) return;
    const c = Xs(t.id, o.id);
    i.rows.push(o.id), this.add(c);
    for (const h of i.columns) this.add(rn(t.id, o.id, h));
    for (const [h, u] of a) i.values.set(rn(t.id, o.id, h), u);
    this.inserted.set(c, s), this.mark(c, "added"), this.push({ kind: "insert", table: t.id, target: c, entry: s });
  }
  update(t, n, s) {
    const o = this.table(t.id), i = ["apply", s], r = this.resolveRow(t, o, n.update, [...i, "update"], "update");
    if (r === null) return;
    const a = Xs(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      l === this.step ? this.report.error([...i, "update"], `The row ${T(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${T(r)} was deleted at steps[${String(l)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...i, "update"], `The row ${T(r)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...i, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${T(t.id)} here: ${yt(o.columns)}.`);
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
      const p = rn(t.id, r, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...i, "cells", d], `The cell ${T(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), u = !1;
        continue;
      }
      h.push([f, p, n.cells[d]]);
    }
    if (u) {
      this.updatedRows.set(a, s);
      for (const [d, f, p] of h) {
        this.updatedCells.set(f, s);
        const m = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && I0(m, p)) {
          this.report.warn([...i, "cells", d], `The update gives ${T(f)} the value it already has, so it changes nothing.`, `Leave ${T(d)} out of "cells".`);
          continue;
        }
        const g = this.previous.tables.get(t.id)?.values, b = g?.has(f) ? { value: g.get(f) } : null;
        o.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: t.id, target: f, entry: s, previous: b, value: p });
      }
    }
  }
  remove(t, n, s) {
    const o = this.table(t.id), i = ["apply", s, "delete"], r = this.resolveRow(t, o, n, i, "delete");
    if (r === null) return;
    const a = Xs(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      this.report.error(i, l === this.step ? `The row ${T(r)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${T(r)} was already deleted at steps[${String(l)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const c = this.updatedRows.get(a);
    if (c !== void 0) {
      this.report.error(i, `The row ${T(r)} is updated in this step, by apply[${String(c)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(r, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: t.id, target: a, entry: s });
  }
  addColumn(t, n, s) {
    const o = n.addColumn, i = this.table(t.id), r = ["apply", s, "addColumn"];
    if (i.columns.includes(o.id)) {
      this.report.error([...r, "id"], `The column ${T(o.id)} already exists in ${T(t.id)}${i.removed.has(o.id) ? `: it was removed at steps[${String(i.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = Ai(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const l = n.fill !== void 0;
    for (const c of i.rows) {
      const h = rn(t.id, c, o.id);
      this.add(h), l && i.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: s });
  }
  removeColumn(t, n, s) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, n, ["apply", s, "removeColumn"], "remove");
    if (i === null) return;
    const r = Ai(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: s });
  }
}
function L0(e, t) {
  const n = /^(.*?)(\d+)$/.exec(e), s = n ? n[1] : `${e}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; t.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function hr(e, t, n, s, o, i) {
  return !n || n.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new j0(e, t, s, o, i).run(n);
}
const vt = {
  title: C.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(vt.title.size, vt.column.size, vt.value.size);
const je = tn, q = {
  title: ft.title * je,
  header: ft.header * je,
  sub: ft.sub * je,
  row: ft.row * je,
  bottom: ft.bottom * je,
  gutter: (ft.pad + ft.bar) * je,
  right: ft.pad * je,
  padX: ft.pad / 2 * je,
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
  gapX: ft.gap * je,
  gapY: ft.gap * je
}, tl = 1.25;
function el(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Pi) / Math.log(tl));
  return Pi * tl ** Math.max(-8, Math.min(8, t));
}
function Ri(e) {
  return e === null ? vt.nullValue : vt.value;
}
function vo(e, t) {
  const n = dn(e);
  return n === "" ? 0 : t.width(n, Ri(e));
}
function us(e, t) {
  return Math.max(vo(e, t), qs(e) * tn);
}
function N0(e) {
  const t = [Sh(e)];
  return e.scene.steps.forEach((n, s) => t.push(hr(e, t[t.length - 1], n.apply, s, null))), t;
}
function _h(e, t) {
  return e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function Z0(e, t, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || _h(e, n.global) ? !0 : t.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function D0(e, t, n, s) {
  const o = [];
  for (const i of e.tables.values()) {
    const r = s.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), l = (P, _) => a.set(P, Math.max(a.get(P) ?? 0, _));
    for (const P of t) {
      for (const [_, A] of P.tables.get(i.id)?.values ?? []) {
        const R = e.get(_)?.column;
        R != null && l(R, us(A, n) + 2 * q.minPad);
      }
      for (const _ of P.changes) {
        if (_.kind !== "update" || _.table !== i.id || !_.previous) continue;
        const A = e.get(_.target)?.column;
        if (A == null) continue;
        const R = us(_.previous.value, n), G = us(_.value, n);
        l(A, R + (R > 0 && G > 0 ? q.oldGap : 0) + G + 2 * q.minPad);
      }
    }
    const c = [], h = /* @__PURE__ */ new Map();
    let u = q.gutter;
    for (const P of i.columns) {
      const _ = Z0(e, t, P);
      for (const N of [P.label, ...on(e, P.global, "label")]) l(P.id, q.padX + n.width(N, vt.column) + (_ ? q.markGap + q.markSize : 0) + q.labelEnd);
      for (const N of [...P.sublabel !== null ? [P.sublabel] : [], ...on(e, P.global, "sublabel")]) l(P.id, n.width(N, vt.sub) + 2 * q.minPad);
      const A = (r.columns.get(P.id) ?? 0) * tn, R = Math.max(q.barMin, a.get(P.id) ?? 0);
      R > A + 0.01 && h.set(P.id, R - A);
      const G = Math.max(A, R);
      c.push({ id: P.id, global: P.global, x: u, width: G, align: P.align }), u += G;
    }
    const d = [i.def.label, ...on(e, i.id, "label")], f = on(e, i.id, "badge"), p = Math.max(0, ...d.map((P) => n.width(P, vt.title))), m = i.def.change !== void 0 || _h(e, i.id), g = Math.max(0, ...f.map((P) => $e(P, n))), b = q.titlePadX + p + (m ? q.markGap + q.markSize : 0) + (g > 0 ? q.badgeGap + g : 0) + q.titleRight, k = (ft.tablePad + r.title) * tn, x = Math.max(r.width * tn, u + q.right, b), v = q.title + (q.header - vt.column.line) / 2, w = v + vt.column.line, S = q.title + q.header + (r.sub ? q.sub : 0), O = i.rows.map((P, _) => ({ id: P.id, global: P.global, y: S + _ * q.row })), M = S + O.length * q.row + q.bottom;
    o.push({
      id: i.id,
      width: x,
      height: M,
      box: { id: i.id, width: x, height: M, titleNeed: b, sub: r.sub, marked: m, labelY: v, subY: w, rowsTop: S, columns: c, rows: O, estimate: { width: r.width * tn, height: r.height * tn }, over: { columns: h, title: Math.max(0, b - k) } }
    });
  }
  return o;
}
function F0(e, t) {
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
class W0 {
  constructor(t, n, s) {
    this.model = t, this.estimate = Mh(t, n), this.sized = D0(t, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const n = $h([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(t) {
    const { lines: n, key: s } = this.choose(t), o = F0(this.sized, n), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const l = o.rects[a];
      i.set(r.id, { ...r.box, x: l.x, y: l.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const os = /* @__PURE__ */ new Map(), G0 = 64;
function H0(e) {
  const t = JSON.stringify(e), n = os.get(t);
  if (n) return n;
  const s = V0(e);
  if (os.size >= G0) {
    const o = os.keys().next().value;
    o !== void 0 && os.delete(o);
  }
  return os.set(t, s), s;
}
function B0(e) {
  const t = /* @__PURE__ */ new Set(), n = (s) => t.add(dn(s));
  for (const s of e.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of e.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...t].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function U0(e) {
  const t = new cr(e);
  return Mh(t, N0(t));
}
function V0(e) {
  const t = U0(e), n = B0(e), s = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${yt(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const On = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, q0 = ["left", "right"], Eh = zo([Vt().meta({ maxLength: Y.valueText.hard }), Ki(), Pn(), dg()]), ur = io(Vt().min(1), Eh).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), zh = _e(q0).optional().describe("left (default) or right, for numbers"), Oh = Oo.optional().describe("Type or constraint as the code declares it, drawn under the header"), X0 = Nt({
  id: le,
  label: Pe.describe("The real column name"),
  sublabel: Oh,
  align: zh,
  ...Te
}), Y0 = Nt({
  id: le,
  cells: ur,
  ...Te
}), K0 = Nt({
  id: le,
  label: Pe.describe("The real table name"),
  hidden: Pn().optional(),
  columns: _t(X0).max(On.columns.hard).meta({ minItems: 1 }),
  rows: _t(Y0).max(On.rows.hard),
  ...Te
}), Th = ps().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), Ph = {
  note: Te.note,
  ref: _t(xc).max(Y.refEntries.hard).optional(),
  data: kc.optional()
}, J0 = Nt({
  id: le,
  cells: ur,
  ...Ph,
  change: Th
}), Q0 = Nt({
  id: le,
  label: Pe.describe("The real column name"),
  sublabel: Oh,
  align: zh,
  ...Ph,
  change: Th
}), tx = Nt({
  table: de.describe("Id of the table this entry changes"),
  insert: J0.optional().describe("A new row, appended after the last row and marked as added"),
  update: Vt().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: ur.optional().describe('With "update": the new values by column id'),
  delete: Vt().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: Q0.optional().describe("A new column, appended after the last column and marked as added"),
  fill: Eh.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Vt().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), ex = {
  tables: _t(K0).min(1).max(On.tables.hard)
}, nx = {
  apply: _t(tx).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, sx = To("table", ex, nx);
function nl(e, t, n) {
  const s = e.get(t)?.type;
  return s === void 0 || s === "table" || n.exists.has(t);
}
function Ah(e, t) {
  const n = e.get(t), s = e.createdAt(t);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = e.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function ox(e, t) {
  let n;
  for (const s of t.changes) s.target === e && (n = `${s.kind}:${e}`);
  return n;
}
function sl(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (i, r) => n.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (s.type === "row") return o("insert", t);
  if (s.type === "column") return o("addColumn", t);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Rh(e) {
  return {
    initial: () => Sh(e),
    lasting: (t, n, s, o) => hr(e, t, n.apply, o, s),
    moment: (t, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (t, n) => nl(e, t, n),
    gateReason: (t, n) => nl(e, t, n.lasting) ? void 0 : Ah(e, t),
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
      timing: { at: "t0", duration: zt.main }
    })),
    carries: (t, n, s) => n === "mark" ? ox(t, s.cur.lasting) : void 0
  };
}
function dr(e, t, n, s) {
  const o = dn(n), i = typeof n == "string" ? "" : " as text";
  o.length > Y.valueText.hard ? e.error(t, `The value ${s} is ${String(o.length)} characters long${i}; the limit is ${String(Y.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > Y.valueText.recommended && e.warn(t, `The value ${s} is ${String(o.length)} characters long${i}; up to ${String(Y.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function ol(e, t, n) {
  for (const [s, o] of Object.entries(n)) dr(e, [...t, s], o, `in ${T(s)}`);
}
function il(e, t, n, s, o, i) {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, i);
}
function ix(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The table id ${T(s.id)} is already used at ${an(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of e.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${T(s.id)} is already used in this table at ${an(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of e.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${T(s.id)} is already used in this table at ${an(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > On.tables.recommended && n.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(On.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((s, o) => {
    const i = ["tables", o];
    we(n, i, s), s.columns.forEach((c, h) => we(n, [...i, "columns", h], c));
    const r = e.tables.get(s.id), a = r?.index === o ? r : void 0, l = s.columns.map((c) => c.id);
    s.rows.forEach((c, h) => {
      const u = [...i, "rows", h];
      we(n, u, c);
      for (const [d, f] of Object.entries(c.cells)) {
        const p = [...u, "cells", d];
        if (dr(n, p, f, `in ${T(d)}`), l.includes(d)) continue;
        const m = a?.columnById.get(d);
        m && m.addedAt >= 0 ? n.error(p, `The column ${T(d)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${T(d)} in ${T(s.id)}.`, re(d, l) ?? `Columns of ${T(s.id)}: ${yt(l)}.`);
      }
    }), a && rx(n, i, a);
  });
}
function rx(e, t, n) {
  const s = n.rows.some((i) => i.insertedAt >= 0), o = n.columns.some((i) => i.addedAt >= 0);
  il(e, [...t, "rows"], n.rows.length, On.rows, `rows in ${T(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), il(e, [...t, "columns"], n.columns.length, On.columns, `columns in ${T(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function ax(e, t) {
  return {
    error: (n, s, o) => e.error([...t, ...n], s, o),
    warn: (n, s, o) => e.warn([...t, ...n], s, o)
  };
}
function lx(e, t, n, s, o, i) {
  const r = ["steps", n];
  hr(e, s.lasting, t.apply, n, null, ax(i, r)), (t.apply ?? []).forEach((a, l) => {
    const c = [...r, "apply", l];
    a.insert && (we(i, [...c, "insert"], a.insert), ol(i, [...c, "insert", "cells"], a.insert.cells)), a.addColumn && we(i, [...c, "addColumn"], a.addColumn), a.cells && ol(i, [...c, "cells"], a.cells), a.fill !== void 0 && dr(i, [...c, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const l of Object.keys(t[a] ?? {})) {
      const c = e.get(l);
      if (!c || c.type === "table" || o.lasting.exists.has(l)) continue;
      const h = e.createdAt(l);
      i.error([...r, a, l], `${T(l)} does not exist at this step: ${Ah(e, l)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, l] of Object.entries(t.mark ?? {})) {
    const c = e.get(a);
    if (!c || l === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(c.table);
    c.type === "row" && c.row !== null && h?.deleted.has(c.row) && i.error([...r, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), c.type === "column" && c.column !== null && h?.removed.has(c.column) && i.error([...r, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function cx(e, t) {
  e.tables.forEach((n, s) => {
    n.columns.length === 0 && t.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", s, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", s, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function hx(e, t, n) {
  const s = n.sink;
  cx(e, s);
  const o = new cr(t);
  if (ix(o, t, s), Wt(s, ["title"], t.title, Y.sceneTitle, "The title"), Wt(s, ["summary"], t.summary, Y.summary, "The summary"), Ro(s, t.steps.length, n.inDeck), s.errors.length > 0) return;
  const i = new gn(o.index, t.steps, Rh(o)), r = i.refs(s);
  t.steps.forEach((a, l) => {
    r.checkCommon(l, a), lx(o, a, l, i.state(l - 1), i.state(l), s);
  });
}
function yo(e, t) {
  const n = e.lasting.tables.get(t.table)?.values;
  return n?.has(t.id) ? n.get(t.id) : void 0;
}
function wo(e, t) {
  const n = e.lasting.tables.get(t.table);
  return t.row !== null && n?.deleted.has(t.row) === !0 || t.column !== null && n?.removed.has(t.column) === !0;
}
function xo(e, t) {
  if (wo(e, t)) return "removed";
  const n = e.objects.get(t.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = t.containers;
  return e.objects.get(s ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function Ys(e) {
  return e === "removed" ? 1 : 0;
}
function ux(e, t, n, s, o, i) {
  if (!t) return 0;
  if (e) return 1;
  const r = se(n === void 0 ? void 0 : s.byId.get(n), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : ye(r);
}
function dx(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = (m) => se(m === void 0 ? void 0 : o.byId.get(m), r), h = t.objectFrames(n, r, o, i, (m) => c(sl(e, m, l.lasting))), u = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = _n(r, i);
  for (const m of e.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const R = a.lasting.exists.has(m.id), G = l.lasting.exists.has(m.id);
      (m.type === "row" ? u : d).set(m.id, ux(R, G, sl(e, m.id, l.lasting), o, r, i));
      continue;
    }
    if (m.type !== "cell" || !l.lasting.exists.has(m.id)) continue;
    const g = yo(l, m), b = l.moment.updates.get(m.id), k = [];
    let x = 1;
    if (b) {
      const R = c(`update:${m.id}`);
      if (b.previous) {
        const G = pt(2 * R), N = pt(2 * R - 1);
        x = N, i === "reduced" ? (G < 1 && k.push({ value: b.previous.value, beside: g, place: 0, opacity: 1 - G, struck: 0, leaving: !1 }), N > 0 && k.push({ value: b.previous.value, beside: g, place: 1, opacity: N, struck: 1, leaving: !1 })) : k.push({ value: b.previous.value, beside: g, place: ye(G), opacity: 1, struck: G, leaving: !1 });
      } else
        x = R;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && k.unshift({ value: v.previous.value, beside: yo(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const w = h.get(m.id), S = wo(a, m), O = wo(l, m), M = xo(a, m), P = xo(l, m);
    let _ = 1;
    if (S !== O) {
      const [R, G] = m.containers;
      _ = c(l.lasting.changes.some((N) => N.kind === "delete" && N.target === R) ? `delete:${R ?? ""}` : `removeColumn:${G ?? ""}`);
    } else if (M !== P) {
      const R = h.get(m.id)?.mark, G = h.get(m.containers[0] ?? "")?.mark, N = h.get(m.containers[1] ?? "")?.mark;
      _ = R && R.from !== R.to ? R.p : G && G.from !== G.to ? G.p : N && N.from !== N.to ? N.p : 1;
    }
    const A = At(S ? 1 : 0, O ? 1 : 0, S !== O ? _ : 1);
    f.set(m.id, {
      id: m.id,
      value: g,
      valueIn: x,
      olds: k,
      struck: M === P ? Ys(P) : At(Ys(M), Ys(P), _),
      own: w?.mark ?? me(null, null, 1),
      ownShare: 1 - A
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
function rl(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = i ? _n(s, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  for (const d of e.index.objects.values()) {
    const f = r.lasting.exists.has(d.id);
    if (d.type === "row" ? c.set(d.id, f ? 1 : 0) : d.type === "column" && h.set(d.id, f ? 1 : 0), d.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(d.id), m = r.objects.get(d.id)?.mark ?? null, g = wo(r, d);
    u.set(d.id, {
      id: d.id,
      value: yo(r, d),
      valueIn: 1,
      olds: p?.previous && l > 0 ? [{ value: p.previous.value, beside: yo(r, d), place: 1, opacity: l, struck: 1, leaving: !0 }] : [],
      struck: Ys(xo(r, d)),
      own: me(m, m, 1),
      ownShare: g ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: c, columns: h, cells: u };
}
function Ih(e, t) {
  return e.rows.filter((n) => t.lasting.exists.has(n.global));
}
function Ch(e, t) {
  return e.columns.filter((n) => t.lasting.exists.has(n.global));
}
function fx(e, t, n) {
  return Ih(e, t).findIndex((s) => s.id === n) + 1;
}
function px(e, t, n) {
  const s = e.get(t);
  if (!s) return t;
  const o = n.objects.get(t)?.label ?? null;
  if (s.type === "table" || s.type === "column") return o ?? t;
  const i = e.tables.get(s.table), r = n.objects.get(s.table)?.label ?? s.table;
  if (!i || s.row === null) return t;
  const a = `${r} row ${String(fx(i, n, s.row))}`;
  if (s.type === "row") return a;
  const l = n.objects.get(`${s.table}.${s.column ?? ""}`)?.label ?? s.column ?? "";
  return `${a}, ${l}`;
}
function fr(e, t) {
  const n = e.tables.get(t.table), s = t.type === "table" ? n?.def : t.type === "column" ? n?.columnById.get(t.column ?? "")?.def : t.type === "row" ? n?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function jh(e, t, n) {
  const s = e.lasting.tables.get(t)?.values;
  return s?.has(n) ? { value: s.get(n) } : null;
}
function mx(e, t, n, s) {
  const o = e.tables.get(t.id);
  if (!o) return;
  const i = Ch(o, s), r = Ih(o, s), a = s.lasting.tables.get(o.id), l = [
    ...i.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) })),
    ...r.filter((d) => n.drawn.has(d.global)).map((d) => ({ role: "contains", id: d.global, label: n.label(d.global) }))
  ], c = [`It has ${xn(i.length, "column")} and ${xn(r.length, "row")} at this step.`];
  i.length > 0 && c.push(`Columns: ${i.map((d) => n.label(d.global)).join(", ")}.`);
  const h = r.filter((d) => a?.deleted.has(d.id)).length, u = i.filter((d) => a?.removed.has(d.id)).length;
  return h > 0 && c.push(`${xn(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), u > 0 && c.push(`${xn(u, "column")} of them ${u === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...fr(e, t), told: ["contains"], relations: l, sentences: c };
}
function gx(e, t, n) {
  const s = t.table;
  return {
    type: "column",
    noun: "Column",
    ...fr(e, t),
    where: [`in table ${T(n.label(s))}`],
    told: ["column-of"],
    relations: n.drawn.has(s) ? [{ role: "column-of", id: s, label: n.label(s) }] : []
  };
}
function bx(e, t, n, s) {
  const o = e.tables.get(t.table);
  if (!o || t.row === null) return;
  const i = {}, r = [];
  for (const l of Ch(o, s)) {
    const c = jh(s, o.id, rn(o.id, t.row, l.id));
    c && (i[l.id] = c.value, r.push(`${n.label(l.global)} = ${dn(c.value)}`));
  }
  const a = r.length > 0 ? [`Cells: ${r.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...fr(e, t),
    extra: { cells: i },
    where: [`in table ${T(n.label(t.table))}`],
    told: ["row-of"],
    relations: n.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: n.label(t.table) }] : [],
    sentences: a
  };
}
function vx(e, t, n) {
  const [s, o] = e.containers;
  if (s === void 0 || o === void 0) return;
  const i = jh(n, e.table, e.id), r = n.moment.updates.get(e.id), a = {};
  i && (a.value = i.value);
  const l = [i ? `Value: ${dn(i.value)}.` : "It is empty: the row has no value in this column."];
  r?.previous ? (a.previous = r.previous.value, l.push(`Updated at this step from ${dn(r.previous.value)}; the old value is drawn struck through next to the new one.`)) : r && l.push("It got its first value at this step.");
  const c = [];
  return t.drawn.has(s) && c.push({ role: "cell-of", id: s, label: t.label(s) }), t.drawn.has(o) && c.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${T(t.label(s))} and column ${T(t.label(o))} of table ${T(t.label(e.table))}`],
    told: ["cell-of"],
    mark: xo(n, e),
    relations: c,
    sentences: l
  };
}
function yx(e, t) {
  const n = [];
  for (const s of e.tables.values())
    if (t.has(s.id)) {
      n.push(s.id);
      for (const o of s.columns) t.has(o.global) && n.push(o.global);
      for (const o of s.rows) t.has(o.global) && n.push(o.global);
    }
  return n;
}
function wx(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => yx(t, n),
    label: (n, s) => px(t, n, s),
    facts: (n, s) => {
      const o = t.get(n), i = s.state;
      switch (o?.type) {
        case "table":
          return mx(t, o, s, i);
        case "column":
          return gx(t, o, s);
        case "row":
          return bx(t, o, s, i);
        case "cell":
          return vx(o, s, i);
        default:
          return;
      }
    }
  };
}
const Qe = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, xx = 6, Qo = 4, Ns = 8;
function jo(e, t) {
  return new ke(e, t, He, (n, s) => ({ element: un(n, s), dots: [] }));
}
function ko(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function Lo(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class al {
  constructor(t, n, s) {
    this.env = s, this.root = E(t, "g", {}, n), this.text = E(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = E(t, "line", { class: "rv-strike" }, this.root);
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
      V(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = dn(t), this.text.textContent = this.shown, I(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Ri(t))), I(this.text, "x", n), I(this.text, "y", s + vs(Ri(t).size)), I(this.text, "text-anchor", o), I(this.text, "style", t === null || ko(r) === null ? null : `fill: ${ko(r) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    I(this.strike, "x1", a - 1), I(this.strike, "x2", a + this.width + 1), I(this.strike, "y1", s + 0.5), I(this.strike, "y2", s + 0.5), V(this.strike, this.width > 0 ? r : 0), V(this.root, i);
  }
}
class kx {
  constructor(t, n, s, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = E(t, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = E(t, "g", {}, s), this.rings = new Ue(t, this.ringRoot);
    const l = Rt(i, -2), c = qt(l.x, l.y, l.width, l.height, Qe.radius);
    this.outlines = [0, 1].map(() => ({ el: E(t, "path", { class: "rv-table-cellmark", d: c }, this.root), mark: void 0 })), this.oldLayer = E(t, "g", {}, this.root), this.value = new al(t, this.root, a), this.glyph = jo(t, this.root);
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
    return [this.glyph.cover(ie.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t && n ? t.visible * Me(t) : 0;
    if (this.shown = s, V(this.root, s), V(this.ringRoot, s), !t || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(n.value, r, i, o, n.valueIn, n.struck);
    const a = (d) => d === void 0 ? 0 : us(d, this.env.measure), l = (d, f) => o === "end" ? [d - f, d] : [d, d + f], c = n.olds.map((d) => ({ piece: d, at: At(r, this.sideX(a(d.beside)), d.place), width: vo(d.value, this.env.measure) })), h = [
      { extent: l(r, n.value === void 0 ? 0 : vo(n.value, this.env.measure)), opacity: n.valueIn },
      ...c.filter((d) => !d.piece.leaving).map((d) => ({ extent: l(d.at, d.width), opacity: d.piece.opacity }))
    ];
    for (; this.olds.length < c.length; ) this.olds.push(new al(this.doc, this.oldLayer, this.env));
    this.olds.forEach((d, f) => {
      const p = c[f];
      if (!p) {
        d.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      let m = p.piece.opacity;
      if (p.piece.leaving) {
        const g = l(p.at, p.width);
        for (const b of h) {
          if (b.opacity <= 0 || b.extent[1] <= b.extent[0]) continue;
          const k = Math.max(g[0] - b.extent[1], b.extent[0] - g[1], 0);
          m *= Math.max(0, 1 - Qe.giveWay * b.opacity * (1 - Math.min(1, k / q.oldGap)));
        }
      }
      d.draw(p.piece.value, p.at, i, o, m, Math.max(p.piece.struck, n.struck));
    }), Lt(n.own).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, I(m.el, "class", Lo("rv-table-cellmark", d))), V(m.el, d === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Qe.inset, y: this.rect.y + this.rect.height - Qe.inset, scale: Qe.glyphScale }, 0), V(this.glyph.group, n.ownShare);
    const u = Rt(this.rect, -2);
    this.rings.draw(t.pulses, (d) => ({ d: qt(u.x - d, u.y - d, u.width + 2 * d, u.height + 2 * d, Qe.radius + d) }));
  }
}
class $x {
  constructor(t, n, s, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = E(t, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = E(t, "g", {}, s), this.rings = new Ue(t, this.ringRoot);
    const a = i.x + q.gutter / 2, l = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: E(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: l + 1, y2: l + q.row - 1 }, this.root), mark: void 0 })), this.glyph = jo(t, this.root);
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
    return [this.glyph.cover(ie.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t ? t.visible * Me(t) : 0;
    if (this.shown = s, V(this.root, s), V(this.ringRoot, s), !t || s <= 0) return;
    Lt(t.mark).forEach(([i, r], a) => {
      const l = this.bars[a];
      l && (l.mark !== i && (l.mark = i, I(l.el, "class", Lo("rv-table-bar", i))), V(l.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + q.gutter / 2, y: this.table.y + this.box.y + q.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(t.pulses, (i) => ({ d: qt(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class Mx {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = E(t, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = E(t, "g", {}, s), this.rings = new Ue(t, this.ringRoot);
    const l = i.y + q.title + q.barTop, c = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: E(t, "line", { class: "rv-table-bar", x1: c, x2: h, y1: l, y2: l }, this.root), mark: void 0 })), this.glyph = jo(t, this.root), this.labels = [0, 1].map(() => new Jt(t, this.root, "rv-table-col", vt.column, a.measure)), this.subs = [0, 1].map(() => new Jt(t, this.root, "rv-table-sub rv-mono", vt.sub, a.measure));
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
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + vt.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - q.padX : this.table.x + this.box.x + q.padX;
  }
  rect(t) {
    return { x: this.table.x + this.box.x, y: this.table.y + q.title, width: this.box.width, height: t - (this.table.y + q.title) };
  }
  shown = 0;
  covers() {
    return [this.glyph.cover(ie.mark, 0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n) {
    const s = t ? t.visible * Me(t) : 0;
    if (this.shown = s, V(this.root, s), V(this.ringRoot, s), !t || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", i = ae(t.mark, "removed");
    Lt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: vt.column.line }), h.opacity(l), h.strike(i), h.fill(ko(i)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), Lt(t.sublabel).forEach(([a, l], c) => {
      const h = this.subs[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: vt.sub.line }), h.opacity(l), c === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), Lt(t.mark).forEach(([a, l], c) => {
      const h = this.bars[c];
      h && (h.mark !== a && (h.mark = a, I(h.el, "class", Lo("rv-table-bar", a))), V(h.el, a === null ? 0 : l));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: q.markScale }, 0);
    const r = this.rect(n);
    this.rings.draw(t.pulses, (a) => ({ d: qt(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class Sx {
  constructor(t, n, s, o, i) {
    this.id = s, this.box = o, this.back = E(t, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Ue(t, E(t, "g", {}, this.back)), this.fill = E(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = E(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = E(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = E(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => E(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = E(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: E(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Jt(t, this.front, "rv-table-title", vt.title, i.measure)), this.glyph = jo(t, this.front), this.badge = new Xn(t, this.front, i);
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
    return [this.glyph.cover(ie.mark, 0, 0, this.shown), this.badge.cover(0, 0, this.shown)].filter((t) => t !== null);
  }
  draw(t, n, s, o) {
    const i = t ? t.visible * Me(t) : 0;
    if (this.shown = i, V(this.back, i), V(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, l = q.radius, c = qt(r, a, n, s, l);
    I(this.fill, "d", c);
    const h = q.title;
    I(this.titleBar, "d", `M${$(r + l)} ${$(a)}H${$(r + n - l)}A${l} ${l} 0 0 1 ${$(r + n)} ${$(a + l)}V${$(a + h)}H${$(r)}V${$(a + l)}A${l} ${l} 0 0 1 ${$(r + l)} ${$(a)}Z`);
    for (const [d, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      I(d, "x1", r), I(d, "x2", r + n), I(d, "y1", f), I(d, "y2", f);
    this.rules.forEach((d, f) => {
      const p = this.box.rows[f + 1];
      p && (I(d, "x1", r + 1), I(d, "x2", r + n - 1), I(d, "y1", a + p.y), I(d, "y2", a + p.y), V(d, o[f + 1] ?? 0));
    }), Lt(t.mark).forEach(([d, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== d && (m.mark = d, I(m.el, "class", Lo("rv-outline", d))), I(m.el, "d", c), V(m.el, f));
    });
    const u = ae(t.mark, "removed");
    Lt(t.label).forEach(([d, f], p) => {
      const m = this.labels[p];
      m && (m.set(d, { x: r + q.titlePadX, y: a + (h - vt.title.line) / 2, anchor: "start", width: 1e5, line: vt.title.line }), m.opacity(f), m.strike(u), m.fill(ko(u)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + q.titlePadX + this.titleWidth + q.markGap + q.markSize / 2, y: a + h / 2, scale: q.markScale }, 0), this.badge.draw(t.badge, { x: r + n - q.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (d) => ({ d: qt(r - d, a - d, n + 2 * d, s + 2 * d, l + d) }));
  }
}
function ti(e, t, n) {
  let s = q.gutter;
  for (const r of e.columns) s += r.width * n(r.global);
  s += q.right;
  const o = e.rows.map((r) => t(r.global)), i = e.rowsTop + o.reduce((r, a) => r + a * q.row, 0) + q.bottom;
  return { width: Math.max(e.titleNeed, s), height: i, shares: o };
}
class _x {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.sizes = new W0(t.model, t.states.map((i) => i.lasting), n.measure), this.layout = this.sizes.layout(el(n.aspect)), this.element = E(s, "g", { class: "rv-scene rv-table-scene" });
    const o = E(s, "defs", {}, this.element);
    this.world = E(s, "g", { class: "rv-world" }, this.element), this.content = E(s, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const l = new Sx(s, this.content, i, r, n), c = `${n.idPrefix}-table-${String(this.parts.size)}`, h = E(s, "clipPath", { id: c }, o), u = E(s, "path", {}, h), d = E(s, "g", { "clip-path": `url(#${c})` }, this.content), f = E(s, "g", {}, d), p = E(s, "g", {}, d), m = E(s, "g", {}, d), g = E(s, "g", {}, this.content);
      this.content.appendChild(l.front);
      const b = [];
      for (const k of r.rows)
        for (const x of r.columns)
          b.push(new kx(s, f, g, `${k.global}.${x.id}`, { x: r.x + x.x, y: r.y + k.y, width: x.width, height: q.row }, x.align, n));
      this.parts.set(i, {
        box: r,
        frame: l,
        clip: u,
        columns: r.columns.map((k) => new Mx(s, m, g, k.global, r, k, n)),
        rows: r.rows.map((k) => new $x(s, p, g, k.global, r, k)),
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
    return this.sizes.choose(el(t)).key === this.layout.key;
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
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Rt(xe(s), xx), scale: 1 };
  }
  extentAt(t, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return ti(t, s, s);
  }
  titleWidthOf(t, n) {
    const s = n.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(s, vt.title);
  }
  columnLabelRect(t, n, s, o) {
    const i = s.objects.get(t.id), r = o ? i?.sublabel ?? null : i?.label ?? null;
    if (r === null) return null;
    const a = this.env.measure.width(r, o ? vt.sub : vt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? vt.sub.line : vt.column.line };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const i = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + q.titlePadX - Qo, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * Qo, height: q.title - 8 };
    if (s.type === "column") {
      const r = o.columns.find((l) => l.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? Rt(a, Qo) : this.partRect(t);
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
    const s = this.state(t), o = [], i = [], r = (l, c) => o.push({ x: l - Ns, y: c - Ns, width: 2 * Ns, height: 2 * Ns });
    for (const [l, c] of this.parts) {
      if (!s.drawn.has(l)) continue;
      const h = c.box, u = this.extentAt(h, s), d = s.objects.get(l), f = this.titleWidthOf(l, s);
      if (o.push({ x: h.x + q.titlePadX - 2, y: h.y + 6, width: f + 4, height: q.title - 12 }), d?.mark && r(h.x + q.titlePadX + f + q.markGap + q.markSize / 2, h.y + q.title / 2), d?.badge) {
        const x = $e(d.badge, this.env.measure);
        o.push({ x: h.x + u.width - q.badgeInset + 8 - x, y: h.y + q.title / 2 - 10, width: x, height: 20 });
      }
      const p = h.x, m = h.y, g = p + u.width, b = m + u.height;
      i.push([
        { x: p, y: m },
        { x: g, y: m },
        { x: g, y: b },
        { x: p, y: b },
        { x: p, y: m }
      ]);
      const k = [m + q.title, m + h.rowsTop, ...h.rows.filter((x) => s.lasting.exists.has(x.global)).map((x) => m + x.y + q.row)];
      for (const x of k) x < b && i.push([{ x: p, y: x }, { x: g, y: x }]);
      for (const x of h.columns) s.lasting.exists.has(x.global) && i.push([{ x: p + x.x + x.width, y: m + q.title }, { x: p + x.x + x.width, y: b }]);
      for (const x of c.columns) {
        if (!s.drawn.has(x.id)) continue;
        for (const w of [!1, !0]) {
          const S = this.columnLabelRect(x, h, s, w);
          S && o.push(Rt(S, 2));
        }
        const v = this.columnLabelRect(x, h, s, !1);
        if (s.objects.get(x.id)?.mark) {
          const w = x.glyphAt(v?.width ?? 0);
          r(w.x, w.y);
        }
      }
      for (const x of c.rows)
        s.drawn.has(x.id) && s.objects.get(x.id)?.mark && r(h.x + q.gutter / 2, h.y + x.box.y + q.row / 2);
      for (const x of c.cells) {
        if (!s.drawn.has(x.id)) continue;
        const v = s.lasting.tables.get(l)?.values, w = v?.has(x.id) ? v.get(x.id) : void 0, S = w === void 0 ? 0 : us(w, this.env.measure), O = s.moment.updates.get(x.id), M = O?.previous ? vo(O.previous.value, this.env.measure) : 0, P = S + (M > 0 ? M + (S > 0 ? q.oldGap : 0) : 0);
        if (P > 0) {
          const _ = x.align === "right" ? x.alignedX() - P : x.alignedX();
          o.push({ x: _ - 2, y: x.rect.y + x.rect.height / 2 - vt.value.line / 2, width: P + 4, height: vt.value.line });
        }
        s.objects.get(x.id)?.mark && r(x.rect.x + Qe.inset, x.rect.y + x.rect.height - Qe.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, n) {
    for (const [s, o] of this.parts) {
      const i = o.box, r = ti(i, (l) => t.rows.get(l) ?? 0, (l) => t.columns.get(l) ?? 0);
      o.frame.draw(t.objects.get(s), r.width, r.height, r.shares), I(o.clip, "d", qt(i.x, i.y, r.width, r.height, q.radius));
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
      const a = r.box, l = s ? ti(a, (u) => s.rows.get(u) ?? 0, (u) => s.columns.get(u) ?? 0) : this.extentAt(a, n);
      o.push({ id: i, form: "body", rect: { x: a.x, y: a.y, width: l.width, height: l.height }, radius: q.radius });
      const c = a.y + q.title, h = a.y + l.height - q.bottom;
      for (const u of a.columns) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x + u.x, y: c, width: u.width, height: Math.max(0, h - c) } });
      for (const u of a.rows) n.drawn.has(u.global) && o.push({ id: u.global, form: "inset", rect: { x: a.x, y: a.y + u.y, width: l.width, height: q.row } });
      for (const u of a.rows)
        for (const d of a.columns) {
          const f = rn(i, u.id, d.id);
          n.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + d.x, y: a.y + u.y, width: d.width, height: q.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class Ex {
  constructor(t) {
    this.scene = t, this.model = new cr(t), this.machine = new gn(this.model.index, t.steps, Rh(this.model)), this.selection = wx(this);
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
    return t < 0 ? rl(this.model, this.machine, -1, 0, o, !1) : dx(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return rl(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new _x(this, t);
  }
}
function Tn(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function zx(e) {
  return Tn({ ...e, align: e.align ?? "left" });
}
function Ox(e) {
  const { change: t, ...n } = e;
  return Tn({ ...n, align: e.align ?? "left" });
}
function Tx(e) {
  const { columns: t, rows: n, ...s } = e;
  return { ...Tn({ ...s }), columns: t.map(zx), rows: n.map((o) => Tn({ ...o, cells: { ...o.cells } })) };
}
function Px(e) {
  const { addColumn: t, insert: n, cells: s, ...o } = e, i = Tn({ ...o });
  if (n) {
    const { change: r, ...a } = n;
    i.insert = Tn({ ...a, cells: { ...a.cells } });
  }
  return s && (i.cells = { ...s }), t && (i.addColumn = Ox(t)), i;
}
function Ax(e) {
  const { apply: t, ...n } = e, s = Tn({ ...n });
  return t && (s.apply = t.map(Px)), s;
}
function Rx(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(Tx),
    steps: e.steps.map(Ax)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const Ix = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(vt.title.size)}px; font-weight: ${String(vt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(vt.column.size)}px; font-weight: ${String(vt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(vt.sub.size)}px; font-weight: ${String(vt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(vt.value.size)}px; font-weight: ${String(vt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Cx = Ao({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: sx,
  css: Ix,
  normalise: Rx,
  check: (e, t, n) => {
    hx(e, t, n);
  },
  size: (e) => H0(e),
  engine: (e) => new Ex(e)
}), jx = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Sy,
  pipeline: E0,
  sequence: Ow,
  table: Cx
}, Symbol.toStringTag, { value: "Module" })), $o = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function ll(e) {
  const t = $o.indexOf(e);
  return t < 0 ? $o.length : t;
}
const ws = new Map(
  Object.values(jx).sort((e, t) => ll(e.name) - ll(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), Cn = "http://www.w3.org/2000/svg";
class Lx {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Li();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(t) {
    const n = this.scene.steps[t];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: zt.short } }] : [];
  }
  base(t) {
    const n = { kind: "all" };
    return { common: { titles: t, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: me(this.scene.title, this.scene.title, 1) };
  }
  frame(t, n, s, o) {
    if (t < 0) return this.base([]);
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = _n(n, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const l = this.scene.steps[t]?.title, c = se(s.byId.get("title"), n);
    return l !== void 0 && c > 0 && i.push({ key: `title:${String(t)}`, step: t, text: l, opacity: c }), this.base(i);
  }
  leaving(t, n, s) {
    const o = this.scene.steps[t]?.title, i = _n(n, s);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new Nx(this.scene, t);
  }
}
const jn = { x: 0, y: 0, width: 420, height: 160 };
class Nx {
  element;
  world;
  content;
  constructor(t, n) {
    const s = n.document;
    this.element = s.createElementNS(Cn, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(Cn, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(Cn, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(Cn, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(jn.width)), o.setAttribute("height", String(jn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = s.createElementNS(Cn, "text");
    i.setAttribute("x", String(jn.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = s.createElementNS(Cn, "text");
    r.setAttribute("x", String(jn.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
  }
  bounds() {
    return { rect: { ...jn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...jn }], lines: [] };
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
const Zx = { drawn: ws, named: $o };
function Lh(e) {
  return tb(e, Zx);
}
function Dx(e) {
  const t = ws.get(e.template);
  return t ? t.engine(e) : new Lx(e);
}
function pr(e) {
  return new eb(e, Dx);
}
function Nh(e) {
  const t = Lh(e);
  if (!t.ok) throw new ji(t.issues, t.warnings);
  return pr(t.value);
}
function N1(e) {
  const t = Nh(e);
  return t.flat.map((n) => t.stepInfo(n.index));
}
const Fx = `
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
  font-family: ${vi};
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
.rv-root text { font-family: ${vi}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Cc}; }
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
function Wx(e) {
  return Fx.replace(/PREFIX/g, e);
}
const Zh = {
  maxScale: ct.maxScale,
  pad: ct.pad
};
function Dh(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function ds(e, t) {
  const n = e.rect, s = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = s / Math.max(1, n.width), r = o / Math.max(1, n.height), a = Zh.maxScale / Math.max(1e-6, e.scale), l = Math.max(1e-4, Math.min(i, r, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: l };
}
function Fh(e, t, n, s) {
  if (n <= 0) return e;
  if (n >= 1) return t;
  const o = Dh(s), i = Math.exp(Math.log(e.zoom) * (1 - n) + Math.log(t.zoom) * n), r = t.zoom / e.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * n, cy: e.cy + (t.cy - e.cy) * n, zoom: i };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - r), l = o.y + t.zoom * (e.cy - t.cy) / (1 - r), c = (a - o.x) / e.zoom + e.cx, h = (l - o.y) / e.zoom + e.cy;
  return { cx: c - (a - o.x) / i, cy: h - (l - o.y) / i, zoom: i };
}
function Dn(e, t) {
  const n = Dh(t);
  return { x: n.x - e.cx * e.zoom, y: n.y - e.cy * e.zoom, scale: e.zoom };
}
function wn(e, t, n, s) {
  const o = Dn(e, t);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const jt = {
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
class Gx {
  constructor(t, n, s) {
    this.doc = t, this.measure = s, this.root = E(t, "g", { class: "rv-hud" }, n), this.noteLayer = E(t, "g", {}, this.root), this.titleLayer = E(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, n) {
    const s = /* @__PURE__ */ new Set(), o = Jc(n);
    for (const i of t) {
      s.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = E(this.doc, "g", {}, this.titleLayer), l = E(this.doc, "rect", { class: "rv-title-rule", x: kt.titleX, y: kt.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: l, text: new Jt(this.doc, a, "rv-title-text", C.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: kt.titleX + 13, y: kt.titleY, anchor: "start", width: o, line: C.title.line }), I(r.rule, "height", Math.max(1, r.text.lineCount()) * C.title.line - 4), V(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      s.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, n = kt.noteMax) {
    const s = Qt(t, C.callout, n, this.measure);
    let o = 0;
    for (const i of s) o = Math.max(o, this.measure.width(i, C.callout));
    return { width: Math.ceil(o) + 2 * kt.notePadX, height: s.length * C.callout.line + 2 * kt.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, n, s, o, i, r = [], a) {
    const l = jt.bigShare * i.width * i.height, c = r.filter((d) => d.width * d.height <= l);
    let h = null;
    return (a ? [kt.noteMax] : [kt.noteMax, ...jt.narrower.filter((d) => d < kt.noteMax)]).forEach((d, f) => {
      if (h && h.score < jt.cover) return;
      const p = this.placeWrapped(t, d, n, s, o, i, c, a), m = p.score + f * jt.narrowCost;
      (!h || m < h.score) && (h = { score: m, placement: p.placement });
    }), h?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: kt.noteMax };
  }
  placeWrapped(t, n, s, o, i, r, a, l) {
    const c = l ?? this.noteSize(t, n), h = c.width, u = c.height, d = s.x + s.width / 2, f = s.y + s.height / 2, p = (O) => Math.max(r.x, Math.min(r.x + r.width - h, O)), m = (O) => Math.max(r.y, Math.min(r.y + r.height - u, O)), g = [];
    for (const O of jt.rings) {
      const M = kt.noteGap + O;
      for (const P of jt.angles) {
        const _ = Math.cos(P * Math.PI / 180), A = -Math.sin(P * Math.PI / 180), R = Math.min(
          Math.abs(_) > 1e-6 ? (s.width / 2 + M + h / 2) / Math.abs(_) : 1 / 0,
          Math.abs(A) > 1e-6 ? (s.height / 2 + M + u / 2) / Math.abs(A) : 1 / 0
        );
        g.push([p(d + _ * R - h / 2), m(f + A * R - u / 2)]);
      }
    }
    const b = Math.min(jt.grid, Math.max(jt.gridMin, Math.round(Math.min(r.width, r.height) / jt.gridCells)));
    for (let O = r.y; O <= r.y + r.height - u; O += b)
      for (let M = r.x; M <= r.x + r.width - h; M += b) g.push([M, O]);
    const k = (O) => Rn(O, s) >= 0.5 * Math.min(O.width * O.height, s.width * s.height), x = o.rects.filter((O) => !k(O)), v = [];
    for (const O of o.lines)
      for (let M = 0; M + 1 < O.length; M++) {
        const P = O[M], _ = O[M + 1];
        v.push([P.x, P.y, _.x, _.y]);
      }
    let w = g[0] ?? [d, f], S = 1 / 0;
    return g.forEach(([O, M], P) => {
      const _ = { x: O, y: M, width: h, height: u }, A = Math.max(O, Math.min(d, O + h)), R = Math.max(M, Math.min(f, M + u)), G = Math.max(s.x, Math.min(A, s.x + s.width)), N = Math.max(s.y, Math.min(R, s.y + s.height));
      let et = P * jt.order + Math.hypot(A - G, R - N) * jt.length;
      Rn(_, s) > 0 && (et += jt.forbid);
      for (const ot of a) (Rn(_, ot) > 0 || Rn(ot, s) === 0 && Jn(A, R, G, N, ot)) && (et += jt.forbid);
      for (const ot of i) {
        if (et >= S) return;
        Rn(_, ot.bubble) > 0 && (et += jt.forbid), Jn(A, R, G, N, ot.bubble) && (et += jt.forbid);
        const [nt, dt, X, K] = ot.leader;
        Jn(nt, dt, X, K, _) && (et += jt.forbid);
      }
      let st = 0, at = 0;
      for (const ot of x) {
        if (et >= S) return;
        const nt = Rn(_, ot);
        nt > 0 && (st += nt, at++), Jn(A, R, G, N, ot) && (et += jt.leaderText);
      }
      st > 0 && (et += jt.cover + at * jt.object + st * jt.area);
      for (const [ot, nt, dt, X] of v) {
        if (et >= S) return;
        Jn(ot, nt, dt, X, _) && (et += jt.line);
      }
      et < S && (S = et, w = [O, M]);
    }), { score: S, placement: { dx: w[0] - d, dy: w[1] - f, width: h, height: u, wrap: n } };
  }
  leader(t, n) {
    const s = t.x + t.width / 2, o = t.y + t.height / 2, i = s + n.dx, r = o + n.dy, a = Math.max(i, Math.min(s, i + n.width)), l = Math.max(r, Math.min(o, r + n.height)), c = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(l, t.y + t.height));
    return [a, l, c, h];
  }
  drawNote(t, n, s) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = E(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [k, x] of this.notes) cl(k, t.key) > 0 && (p === null || cl(k, this.keyOf(p)) < 0) && (p = x.root);
      this.noteLayer.insertBefore(f, p);
      const m = E(this.doc, "line", { class: "rv-note-leader" }, f), g = E(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = E(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: m, dot: g, text: new Jt(this.doc, f, "rv-note-text", C.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = n.x + n.width / 2, r = n.y + n.height / 2, a = i + s.dx, l = r + s.dy;
    I(o.box, "x", a), I(o.box, "y", l), I(o.box, "width", s.width), I(o.box, "height", s.height), o.text.set(t.text, { x: a + kt.notePadX, y: l + kt.notePadY, anchor: "start", width: s.wrap + 1, line: C.callout.line });
    const c = Math.max(a, Math.min(i, a + s.width)), h = Math.max(l, Math.min(r, l + s.height)), u = Math.max(n.x, Math.min(c, n.x + n.width)), d = Math.max(n.y, Math.min(h, n.y + n.height));
    return I(o.leader, "x1", c), I(o.leader, "y1", h), I(o.leader, "x2", u), I(o.leader, "y2", d), I(o.dot, "cx", u), I(o.dot, "cy", d), V(o.root, t.opacity), { x: a, y: l, width: s.width, height: s.height };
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
function cl(e, t) {
  const n = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const i = n[o], r = s[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
  }
  return 0;
}
const gt = {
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
}, ee = 1e5, Hx = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(gt.pointWidth)}; }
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
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(C.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(C.callout.size)}px; font-weight: ${String(C.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(C.callout.size)}px; font-weight: ${String(C.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, Bx = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function We(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function hl(e, t) {
  if (e.form !== "line") return We(e.rect, t);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of e.points) r(t(a));
  for (const a of e.areas) {
    const l = We(a, t);
    r(l), r({ x: l.x + l.width, y: l.y + l.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, i - s) };
}
function Ks(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function Ux(e) {
  return e.map((t, n) => `${n === 0 ? "M" : "L"}${$(t.x)} ${$(t.y)}`).join("");
}
function ul(e, t) {
  const n = Math.min(t, e.width / 3, e.height / 3), s = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  return [
    `M${$(s)} ${$(o + n)}V${$(o)}H${$(s + n)}`,
    `M${$(i - n)} ${$(o)}H${$(i)}V${$(o + n)}`,
    `M${$(i)} ${$(r - n)}V${$(r)}H${$(i - n)}`,
    `M${$(s + n)} ${$(r)}H${$(s)}V${$(r - n)}`
  ].join("");
}
function dl(e, t, n) {
  const s = t.x - e.x, o = t.y - e.y, i = Math.hypot(s, o) || 1, r = -o / i, a = s / i;
  return `M${$(e.x + r * n)} ${$(e.y + a * n)}L${$(e.x - r * n)} ${$(e.y - a * n)}`;
}
function Vx(e) {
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
const qx = {
  point: { offset: gt.point, width: gt.width.point, dotted: !1 },
  focus: { offset: gt.focus, width: gt.width.focus, dotted: !0 },
  hover: { offset: gt.select, width: gt.width.hover, dotted: !1 },
  select: { offset: gt.select, width: gt.width.select, dotted: !1 }
};
function Xx(e, t, n) {
  const s = Math.max(1e-6, n);
  return { outer: (2 * e + t) / s, inner: Math.max(0, 2 * e - t) / s };
}
class Yx {
  root;
  line;
  cut;
  constructor(t, n, s, o, i) {
    const r = E(t, "mask", { id: o, maskUnits: "userSpaceOnUse", x: -ee, y: -ee, width: 2 * ee, height: 2 * ee }, s);
    E(t, "rect", { x: -ee, y: -ee, width: 2 * ee, height: 2 * ee, fill: "white" }, r), this.cut = E(t, "path", { class: "rv-band-cut" }, r), this.root = E(t, "g", { mask: `url(#${o})` }, n), this.line = E(t, "path", { class: `rv-band rv-sign-${i}` }, this.root), V(this.root, 0);
  }
  draw(t, n, s, o) {
    if (V(this.root, t ? 1 : 0), !t) return;
    const i = qx[n], r = Xx(i.offset, i.width, o);
    I(this.line, "d", s), I(this.cut, "d", s);
    const a = i.dotted ? `${$(gt.dot.length / o)} ${$(gt.dot.gap / o)}` : "none";
    I(this.line, "style", `stroke-width: ${$(r.outer)}px; stroke-dasharray: ${a}; stroke-linecap: butt`), I(this.cut, "style", `stroke-width: ${$(r.inner)}px`);
  }
}
function Kx(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + 1, y: e.y }), o = Math.hypot(s.x - n.x, s.y - n.y);
  return { transform: `${Xt(n.x, n.y)} scale(${$(o)})`, scale: o, box: We(e.box, t) };
}
function Jx(e, t) {
  const n = We(e.rect, t), s = n.width / Math.max(1e-6, e.rect.width);
  return { rect: Ks(n, gt.coverGap), radius: e.radius * s + gt.coverGap };
}
class fl {
  constructor(t, n, s) {
    this.doc = t, this.id = s, this.root = E(t, "g", { class: "rv-signs" }, n), this.defs = E(t, "defs", {}, this.root), this.coverMask = E(t, "mask", { id: `${this.id}-covers`, maskUnits: "userSpaceOnUse", x: -ee, y: -ee, width: 2 * ee, height: 2 * ee }, this.defs), E(t, "rect", { x: -ee, y: -ee, width: 2 * ee, height: 2 * ee, fill: "white" }, this.coverMask), this.shapesRoot = E(t, "g", { class: "rv-sign-shapes" }, this.root), this.backRoot = E(t, "g", { class: "rv-back" }, this.root), E(this.doc, "circle", { class: "rv-back-box", r: gt.back.radius }, this.backRoot), E(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), V(this.backRoot, 0);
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
      const s = E(this.doc, "g", { class: "rv-sign" }, this.shapesRoot), o = E(this.doc, "g", { class: "rv-sign-outline" }, s), i = (r) => new Yx(this.doc, o, this.defs, `${this.id}-${String(t)}-${r}`, r);
      n = {
        root: s,
        outline: o,
        bands: { point: i("point"), focus: i("focus"), hover: i("hover"), select: i("select") },
        point: E(this.doc, "path", {}, s),
        focus: E(this.doc, "path", {}, s),
        hover: E(this.doc, "path", {}, s),
        select: E(this.doc, "path", {}, s),
        bracket: E(this.doc, "path", {}, s),
        pointer: E(this.doc, "path", { class: "rv-sign-pointer", d: Bx }, s)
      }, this.views[t] = n;
    }
    return n;
  }
  drawCovers(t, n) {
    let s = 0;
    for (const o of t) {
      if (o.rect.width <= 0 || o.rect.height <= 0) continue;
      const { rect: i, radius: r } = Jx(o, n);
      let a = this.coverPaths[s];
      a || (a = E(this.doc, "path", { fill: "black" }, this.coverMask), this.coverPaths[s] = a), I(a, "d", qt(i.x, i.y, i.width, i.height, r)), I(a, "visibility", null), s++;
    }
    for (let o = s; o < this.coverPaths.length; o++) I(this.coverPaths[o], "visibility", "hidden");
    I(this.shapesRoot, "mask", s > 0 ? `url(#${this.id}-covers)` : null);
  }
  draw(t, n, s = []) {
    this.drawCovers(t.some((i) => i.opacity > 0 && (i.selected || i.hovered || i.focused || i.pointed)) ? s : [], n);
    let o = 0;
    for (const i of t)
      i.opacity <= 0 || !(i.selected || i.hovered || i.focused || i.pointed) || i.shapes.forEach((r, a) => {
        const l = this.view(o++);
        V(l.root, i.opacity), this.drawShape(l, r, i, n, a === 0);
      });
    for (let i = o; i < this.views.length; i++) {
      const r = this.views[i];
      r && V(r.root, 0);
    }
  }
  drawShape(t, n, s, o, i) {
    const r = (x, v, w, S) => {
      V(x, v ? 1 : 0), v && (I(x, "class", w), I(x, "d", S));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      for (const A of Object.values(t.bands)) A.draw(!1, "select", "", 1);
      const x = n.points.map(o), v = Ux(x);
      r(t.point, s.pointed, "rv-sign-line rv-sign-point", v), r(t.focus, s.focused, "rv-sign-line rv-sign-focus", v), r(t.hover, a, "rv-sign-line rv-sign-hover", v), r(t.select, s.selected, "rv-sign-line rv-sign-select", v);
      const w = x[0], S = x[x.length - 1], O = w && S && x.length > 1 ? `${dl(w, x[1], gt.lineBracket)}${dl(S, x[x.length - 2], gt.lineBracket)}` : "";
      r(t.bracket, s.selected && O !== "", "rv-sign-ends", O);
      const M = Vx(x), P = { x: M.at.x + M.normal.x * 4, y: M.at.y + M.normal.y * 4 }, _ = Math.atan2(M.normal.y, M.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, s.pointed && i, P, _);
      return;
    }
    const l = n.form === "inset", c = n.form === "body" && n.outline ? Kx(n.outline, o) : null;
    I(t.outline, "transform", c?.transform ?? null);
    for (const x of ["point", "focus", "hover", "select"]) {
      const v = c !== null && (x === "point" ? s.pointed : x === "focus" ? s.focused : x === "hover" ? a : s.selected);
      t.bands[x].draw(v, x, v && n.form === "body" && n.outline ? n.outline.d : "", c?.scale ?? 1);
    }
    if (c) {
      for (const w of [t.point, t.focus, t.hover, t.select]) V(w, 0);
      const x = c.box;
      r(t.bracket, s.selected, "rv-sign-bracket", ul(Ks(We(n.rect, o), gt.select), gt.bracket));
      const v = gt.point + gt.pointWidth / 2 + 1;
      this.pointer(t, s.pointed && i, { x: x.x - v * 0.72, y: x.y - v * 0.72 }, 180);
      return;
    }
    const h = We(n.rect, o), u = h.width / Math.max(1e-6, n.rect.width), d = n.form === "body" ? n.radius * u : 2, f = (x) => {
      const v = Ks(h, x);
      return qt(v.x, v.y, v.width, v.height, Math.max(0, d + x));
    }, p = l ? gt.inset : { select: gt.select, focus: gt.focus, point: gt.point }, m = l ? -u : 1, g = l ? "rv-sign-inset " : "";
    r(t.point, s.pointed, `${g}rv-sign-point`, f(m * p.point)), r(t.focus, s.focused, `${g}rv-sign-focus`, f(m * p.focus)), r(t.hover, a, `${g}rv-sign-hover`, f(m * p.select)), r(t.select, s.selected, `${g}rv-sign-select`, f(m * p.select)), r(t.bracket, s.selected, `${g}rv-sign-bracket`, ul(Ks(h, m * p.select), l ? gt.inset.bracket : gt.bracket));
    const b = l ? gt.pointerGap : gt.point + gt.pointWidth / 2 + 1, k = { x: h.x - b * 0.72, y: h.y - b * 0.72 };
    this.pointer(t, s.pointed && i, k, 180);
  }
  pointer(t, n, s, o) {
    V(t.pointer, n ? 1 : 0), n && I(t.pointer, "transform", `${Xt(s.x, s.y)} rotate(${$(o)})`);
  }
  drawBack(t, n) {
    V(this.backRoot, t ? 1 : 0), t && (I(this.backRoot, "transform", Xt(t.x, t.y)), I(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - gt.back.radius - gt.back.gap, y: t.y };
  }
}
class Qx {
  rect;
  constructor(t, n) {
    this.rect = E(t, "rect", { class: "rv-marquee" }, n), V(this.rect, 0);
  }
  draw(t) {
    V(this.rect, t ? 1 : 0), t && (I(this.rect, "x", t.x), I(this.rect, "y", t.y), I(this.rect, "width", t.width), I(this.rect, "height", t.height));
  }
}
class pl {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, n, s, o) {
    this.root = E(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = E(t, "line", { class: "rv-point-leader" }, this.root), this.box = E(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Jt(t, this.root, "rv-tip-title", { ...C.callout, weight: 600 }, s) : null, this.body = new Jt(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", C.callout, s), V(this.root, 0);
  }
  layout(t, n) {
    return { x: t + kt.notePadX, y: n + kt.notePadY, anchor: "start", width: kt.noteMax + 1, line: C.callout.line };
  }
  measureText(t, n) {
    const s = `${t ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * kt.notePadX, height: i * C.callout.line + 2 * kt.notePadY }, this.size;
  }
  draw(t, n, s, o = null) {
    if (V(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const i = this.measureText(t, n);
    I(this.box, "x", s.x), I(this.box, "y", s.y), I(this.box, "width", i.width), I(this.box, "height", i.height), V(this.leader, o ? 1 : 0), o && (I(this.leader, "x1", o[0]), I(this.leader, "y1", o[1]), I(this.leader, "x2", o[2]), I(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + kt.notePadY + r * C.callout.line });
  }
}
const vn = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 15e-4,
  pinchRate: 0.01,
  lineHeight: 16
};
class t1 {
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
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > vn.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, t.preventDefault();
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
    return this.recent = null, !o || n === null || s === null || t - o.time > vn.double ? null : Math.hypot(n - o.x, s - o.y) <= vn.near ? o : null;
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
    const n = this.local(t), s = t.deltaMode === 1 ? vn.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * s;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > vn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (t.ctrlKey ? vn.pinchRate : vn.wheelRate)));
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
function e1(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function Ii(e, t, n, s) {
  const o = t.drill, i = s !== void 0 && o ? s : o?.open(n.step) ?? null, r = s !== void 0 && o ? o.drawn(n.step, s) : t.state(n.step).drawn;
  return { scene: e, source: t, ...n, drawn: r, openPath: e1(t, i), picture: t.picture?.() ?? e.template };
}
function Wh(e, t) {
  const n = e.items.find((s) => s.id === t);
  return n ? { id: t, label: n.label, type: n.type, text: e.text, payload: e } : null;
}
function ml(e, t) {
  if (!e.drawn.has(t)) return null;
  const n = Uh(e, [t]);
  return n ? Wh(n, t) : null;
}
function Gh(e, t, n) {
  const s = e.drill;
  if (!s) return;
  const o = s.holders(n), i = o[o.length - 1] ?? null;
  return s.drawn(t, i).has(n) ? i : void 0;
}
function n1(e, t, n, s) {
  const o = Ii(e, t, n);
  if (o.drawn.has(s)) return ml(o, s);
  const i = Gh(t, n.step, s);
  return i === void 0 ? null : ml(Ii(e, t, n, i), s);
}
function s1(e, t) {
  for (let n = t; n >= 0; n--) {
    const s = e.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function Hh(e, t) {
  const n = new Set(e), s = t.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function o1(e, t, n) {
  if (t.length === 0) return null;
  const s = new Set(e), o = t.filter((i) => !s.has(i));
  return Hh(o.length > 0 ? o : t, n)[0] ?? null;
}
function i1(e, t) {
  if (e.length !== t.length) return !1;
  const n = new Set(e);
  return t.every((s) => n.has(s));
}
function Bh(e, t) {
  const n = e.source;
  return { step: e.step, state: n.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (s) => n.label(s, n.state(e.step, s)) };
}
function r1(e, t) {
  const n = Bh(e, t), s = e.source.facts(t, n), o = n.state.objects.get(t);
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
function Uh(e, t) {
  if (t.length === 0) return null;
  const n = Hh(t, e.source.order(e.drawn)).flatMap((i) => {
    const r = r1(e, i);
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
    part: e.step >= 0 ? s1(e.scene, e.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...e.openPath],
    items: n.map((i) => i.item),
    text: ""
  };
  return o.text = m1(o, n.map((i) => i.facts), e), o;
}
const a1 = {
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
function l1(e) {
  const t = a1[e];
  if (t) return t;
  const n = e.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function Zs(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function c1(e) {
  return e === null ? "null" : typeof e == "number" ? Mc(e) : String(e);
}
function h1(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function u1(e) {
  return e.label !== null ? `packet ${T(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function d1(e, t) {
  const n = [`${t.noun} ${T(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && n.push(T(e.sublabel)), n.push(...t.where ?? []), n.join(", ");
}
function f1(e) {
  const t = [], n = e.state;
  return n.status !== "idle" && t.push(`Status: ${n.status}.`), n.badge !== null && t.push(`Badge: ${T(n.badge)}.`), n.mark !== null && t.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && t.push("In focus."), n.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function p1(e, t, n) {
  const s = [[`${String(n)}. ${Zs(d1(e, t))}`, ...f1(e)].join(" ")], o = (a) => s.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${Zs(e.note)}`), e.ref && o(`Code: ${e.ref.map(h1).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, l]) => `${a} = ${c1(l)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(Zs(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (i.has(a.role)) continue;
    const l = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], l]);
  }
  for (const [a, l] of r) o(`${l1(a)}: ${l.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(u1).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${T(a)}.`);
  for (const a of t.after ?? []) o(Zs(a));
  return s;
}
function m1(e, t, n) {
  const s = (r) => n.source.label(r, n.source.state(n.step, r)), o = [`in the picture ${T(e.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${T(e.part)}`));
  const i = [`The viewer selected ${xn(e.items.length, "object")} ${o.join(", ")}.`];
  return e.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${e.openPath.map((r) => T(s(r))).join(" › ")}.`), e.stepTitle !== null && i.push(`Title at this step: ${T(e.stepTitle)}.`), e.items.forEach((r, a) => {
    const l = t[a];
    l && i.push(...p1(r, l, a + 1));
  }), e.say !== null && i.push(`Narration at this step: ${T(e.say)}`), i.join(`
`);
}
function g1(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const gl = 400, bl = 400, b1 = 0.5, vl = 80;
function v1(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function y1(e, t, n, s) {
  const o = Dn(e, t);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function w1(e, t) {
  let n = 1 / 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], i = t[s], r = i.x - o.x, a = i.y - o.y, l = r * r + a * a, c = l > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * r + (e.y - o.y) * a) / l)) : 0;
    n = Math.min(n, Math.hypot(e.x - (o.x + r * c), e.y - (o.y + a * c)));
  }
  return n;
}
function yl(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function x1(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class k1 {
  constructor(t, n, s, o, i, r, a, l, c, h, u = "rv") {
    this.program = t, this.step = n, this.now = s, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = l, this.idPrefix = u, this.marquee = new Qx(a, c), this.noteTip = new pl(a, c, h, "note"), this.pointTip = new pl(a, c, h, "point");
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
    return o ? Ii(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? Uh(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  sync() {
    const t = this.payload(), n = g1(t);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(t));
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
    this.pointing = null, this.pointOpened = null, this.open = void 0, this.openMove = null, this.move = null, this.marqueeRect = null;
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
    const t = this.now();
    this.pointing = null, this.pointOpened = null, this.open !== void 0 && (this.openMove = { from: this.effectiveOpen(), start: t }, this.open = void 0, this.endHover(), this.prune(), this.sync()), this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  setOpen(t, n) {
    const s = this.effectiveOpen();
    this.open = t, s !== t && (this.openMove = { from: s, start: this.now() }, this.endHover()), this.prune(), this.sync(), this.moveCamera(n);
  }
  moveCamera(t) {
    const n = this.last?.camera ?? null;
    if (!n) {
      this.move = t.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: t, start: this.now(), duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: n, to: t, start: this.now(), duration: this.motion() === "reduced" ? 0 : gl }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const t = this.effectiveOpen();
    let n = 1, s = t;
    return this.openMove && (n = this.motion() === "reduced" ? 1 : Math.min(1, (this.now() - this.openMove.start) / gl), s = this.openMove.from, n >= 1 && (this.openMove = null)), { from: s, to: t, p: n };
  }
  frame(t, n, s, o, i) {
    const r = this.opening(), a = t.engine.selection?.drill;
    return r && a ? a.frame(n, s, o, i, r) : t.engine.frame(n, s, o, i);
  }
  camera(t, n, s, o) {
    const i = this.move;
    if (!i) return t;
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? ds(n.bounds(i.to.region, s), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : Fh(i.from, r, ye(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < bl + 20;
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
    return t ? (n) => wn(t.camera, t.viewport, n.x, n.y) : null;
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
      const i = We(o.rect, n), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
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
    return s ? fl.backCentre(n(s)) : null;
  }
  hit(t, n) {
    const s = this.backCentre();
    if (s && Math.hypot(t - s.x, n - s.y) <= gt.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: n }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const l = r[a];
      if (l.form === "line") {
        if (w1(i, l.points.map(o)) <= gt.hit.line || l.areas.some((u) => yl(i, We(u, o)))) return { kind: "object", id: l.id };
        continue;
      }
      const c = We(l.rect, o), h = l.form === "body" ? gt.hit.body : 0;
      if (yl(i, { x: c.x - h, y: c.y - h, width: c.width + 2 * h, height: c.height + 2 * h })) return { kind: "object", id: l.id };
    }
    return null;
  }
  enclosed(t) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) s.set(r.id, (s.get(r.id) ?? !0) && x1(t, hl(r, n)));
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
    return [...this.selection];
  }
  finish(t, n) {
    this.hooks.emitInteract(n);
    const s = this.selection;
    if (i1(t, s) || s.length === 0 || !this.onSelect) return;
    const o = this.payload(), i = o1(t, s, this.tabOrder()), r = o && i !== null ? Wh(o, i) : null;
    if (r)
      try {
        this.onSelect(r);
      } catch (a) {
        this.hooks.emitError(a instanceof Error ? a : new Error(String(a)));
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
    this.pointOpened = null, this.setOpen(t, { kind: "region", region: { kind: "open", id: t } });
  }
  goBack() {
    const t = this.effectiveOpen(), n = this.source()?.drill;
    if (t === null || !n) return !1;
    const s = n.holders(t), o = s[s.length - 1] ?? null;
    return this.pointOpened = null, this.setOpen(o, o !== null ? { kind: "region", region: { kind: "open", id: o } } : { kind: "step" }), !0;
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
    return { min: ds(n, t.viewport).zoom * b1, max: ct.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const n = this.limits();
    let s = t;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, t.zoom)), i = n.rect, r = Math.max(0, n.viewport.width / 2 - vl) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - vl) / o, l = (c, h, u) => Math.max(h, Math.min(u, c));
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
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * s)) : o.zoom * s, l = y1(o, i.viewport, t, n), c = v1(i.viewport);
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
        const c = Gh(this.source(), r, l);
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
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    if (this.pointOpened = null, t) {
      const n = this.effectiveOpen();
      this.open = t.before, n !== this.effectiveOpen() && (this.openMove = { from: n, start: this.now() }, this.endHover()), this.prune(), this.sync();
    }
    this.moveCamera({ kind: "step" });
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
    const s = Bh(n, t), o = n.source.facts(t, s);
    return o?.note !== void 0 ? { title: s.label(t), text: o.note } : null;
  }
  draw(t, n, s, o, i) {
    this.last = { view: t, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new fl(this.doc, this.signParent, `${this.idPrefix}s-sign`), this.signsView = t);
    const r = (N) => wn(s, o, N.x, N.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const l = this.focusShown ? this.focus : null;
    l !== null && a.add(l);
    const c = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const N of this.shapes()) a.has(N.id) && c.set(N.id, [...c.get(N.id) ?? [], N]);
    const h = n.frame?.objects, u = [...c].map(([N, et]) => ({
      shapes: et,
      selected: this.selection.includes(N),
      hovered: this.hover?.id === N,
      focused: l === N,
      pointed: this.pointing?.ids.includes(N) === !0,
      opacity: h?.get(N)?.visible ?? 1
    }));
    this.signs?.draw(u, r, u.length > 0 ? t.covers?.() ?? [] : []), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const d = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (N) => {
      const et = c.get(N);
      if (!et || et.length === 0) return null;
      const st = et.map((nt) => hl(nt, r)), at = Math.min(...st.map((nt) => nt.x)), ot = Math.min(...st.map((nt) => nt.y));
      return { x: at, y: ot, width: Math.max(...st.map((nt) => nt.x + nt.width)) - at, height: Math.max(...st.map((nt) => nt.y + nt.height)) - ot };
    }, p = this.hover, m = p && this.now() - p.since >= bl ? this.noteOf(p.id) : null, g = p && m ? f(p.id) : null;
    if (!p || !m || !g)
      this.notePlace = null, this.noteTip.draw(null, null, null);
    else {
      const N = this.noteTip.measureText(m.title, m.text), et = [p.id, m.title, m.text, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
      (!this.notePlace || this.notePlace.key !== et && i) && (this.notePlace = { key: et, place: this.hooks.placeNote(`${m.title}
${m.text}`, g, t, n.step, s, o, N) });
      const st = this.notePlace.place, at = g.x + g.width / 2, ot = g.y + g.height / 2, nt = Math.max(d.x, Math.min(d.x + d.width - N.width, at + st.dx)), dt = Math.max(d.y, Math.min(d.y + d.height - N.height, ot + st.dy));
      this.noteTip.draw(m.title, m.text, { x: nt, y: dt });
    }
    const b = this.pointing?.ids[0], k = this.pointing?.text ?? null, x = b !== void 0 && k !== null ? f(b) : null;
    if (!x || k === null || b === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [b, k, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && i) && (this.pointPlace = { key: v, place: this.hooks.placeNote(k, x, t, n.step, s, o) });
    const w = this.pointPlace.place, S = x.x + x.width / 2, O = x.y + x.height / 2, M = S + w.dx, P = O + w.dy, _ = Math.max(M, Math.min(S, M + w.width)), A = Math.max(P, Math.min(O, P + w.height)), R = Math.max(x.x, Math.min(_, x.x + x.width)), G = Math.max(x.y, Math.min(A, x.y + x.height));
    this.pointTip.draw(null, k, { x: M, y: P }, [_, A, R, G]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Vh(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (n) => t ? t.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      t ? t.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: ev(e),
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
const $1 = ["light", "dark", "auto"], M1 = ["full", "reduced", "auto"], wl = ["step", "error", "select", "interact"], xl = Ml([]);
let S1 = 0;
const _1 = 16 / 9;
class No {
  constructor(t, n, s, o, i) {
    this.host = t, this.program = i ?? Nh(s);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = kl(o.theme ?? "auto"), this.motionSetting = $l(o.motion ?? "auto"), this.current = r, this.ready = new Promise((d) => {
      this.resolveReady = d;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++S1)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const l = a.createElement("style");
    l.textContent = [Wx(this.prefix), Hx, ...[...ws.values()].map((d) => d.css)].join(`
`), this.root.appendChild(l), this.svg = a.createElementNS(Lc, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = E(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Gx(a, this.svg, t.measure);
    const c = E(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(c, this.hud.root.firstChild);
    const h = E(a, "g", { class: "rv-viewer-hud" }, this.hud.root), u = o.interactive ?? !0;
    this.viewer = new k1(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (d, f, p, m, g, b, k) => this.placeNote(d, f, p, m, g, b, k),
        emitSelect: (d) => this.emit("select", d),
        emitInteract: (d) => this.emit("interact", { kind: d }),
        emitError: (d) => this.emit("error", d),
        invalidate: () => this.invalidate()
      },
      u,
      a,
      c,
      h,
      t.measure,
      this.prefix
    ), this.input = u ? new t1(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const d of this.program.scenes) this.createView(d);
    n.appendChild(this.root), this.enterStep(r, !1), this.cleanups.push(t.observeSize(n, (d, f) => this.resize(d, f)));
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
  timeline = xl;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : _1;
  }
  createView(t) {
    const n = this.root.ownerDocument, s = this.views.get(t.index), o = t.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
    I(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(t.index, { view: o, scene: t, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : xl, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = kl(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = $l(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(ei(t));
  }
  clearSelection() {
    this.guard(), this.viewer.select([]);
  }
  getSelection() {
    return this.guard(), this.viewer.payload();
  }
  point(t, n = {}) {
    if (this.guard(), typeof n != "object" || n === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(ei(t), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : ei(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, n) {
    if (this.guard(), !wl.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${wl.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, su(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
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
    return n === void 0 && (n = ys(t.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(t.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: Zh.pad };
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
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(n, o, this.t, this.timeline, this.motion), r = this.viewport(n), a = this.cameraFor(s.view, i, o, r), l = { step: o, frame: i }, c = this.viewer.camera(a.view, s.view, l, r), h = this.viewer.steering(), u = h ? 1 : i.common.camera.fade, d = this.timeline.byId.get("scene"), f = t > 0 && d !== void 0 && this.t < d.start + d.duration, p = f ? se(d, this.t) : 1, m = [...i.common.titles], g = [], b = f ? this.program.sceneOf(t - 1) : null;
    for (const [w, S] of this.views)
      w !== n.index && w !== b?.index && I(S.view.element, "visibility", "hidden");
    if (b && b.index !== n.index) {
      const w = this.views.get(b.index);
      if (w) {
        const S = this.program.at(t - 1).step, O = b.engine.leaving(S, this.t, this.motion), M = this.viewport(b), P = ds(w.view.bounds(O.common.camera.to, { step: S, frame: O }), M);
        this.place(w, P, 1, M), I(w.view.element, "visibility", null), V(w.view.element, 1 - p), w.view.draw(O, { zoom: P.zoom, fromZoom: P.zoom, toZoom: P.zoom, p: 1 }), m.push(...O.common.titles.map((_) => ({ ..._, opacity: _.opacity * (1 - p) })));
        for (const _ of O.common.callouts) g.push({ frame: { ..._, opacity: _.opacity * (1 - p) }, placed: w, at: { step: S, frame: O }, camera: P, target: P, viewport: M });
      }
    }
    const k = i.common.camera.p, x = !h && this.running && !f && i.common.camera.fade >= 1 && k > 0 && k < 1, v = h ? c : x ? a.from : a.view;
    this.place(s, v, u, r), this.composite(x ? { from: a.from, view: a.view, viewport: r } : null), I(s.view.element, "visibility", null), V(s.view.element, p), s.view.draw(i, h ? { zoom: c.zoom, fromZoom: c.zoom, toZoom: c.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: k }), this.crossFade(s, a.from, u, r), this.hud.drawTitles(m, this.width);
    for (const w of i.common.callouts) {
      const S = w.step === o ? a.to : a.from;
      g.push({ frame: w, placed: s, at: l, camera: c, target: S, viewport: r });
    }
    return this.drawNotes(g), this.viewer.draw(s.view, l, c, r, h ? !this.viewer.busy() : k >= 1), i.loops === !0;
  }
  cameraFor(t, n, s, o) {
    const i = n.common.camera, r = ds(t.bounds(i.from, { step: s - 1, frame: n }), o), a = ds(t.bounds(i.to, { step: s, frame: n }), o);
    return { view: Fh(r, a, i.p, o), from: r, to: a };
  }
  place(t, n, s, o) {
    const i = Dn(n, o);
    I(t.view.world, "transform", Xt(i.x, i.y, i.scale)), V(t.view.world, Math.min(1, Math.max(0, s))), s >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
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
      const o = Dn(t.from, t.viewport), i = Dn(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, l = i.y - r * o.y;
      n = `translate(${$(a)}px, ${$(l)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, s = Xt(-a / r, -l / r, 1 / r);
    }
    I(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, n, s, o) {
    if (s >= 1) return;
    const i = t.view.content.cloneNode(!0), r = Dn(n, o), a = E(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Xt(r.x, r.y, r.scale) });
    V(a, 1 - s), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, n, s, o) {
    const i = `${String(t.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, r = this.placements.get(i);
    if (r) return r;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(i, a);
    const l = n >= 0 ? t.scene.scene.steps[n] : void 0, c = l?.callout ?? [];
    if (c.length === 0) return a;
    const h = t.view, u = { step: n, frame: null }, d = (k) => {
      const x = wn(s, o, k.x, k.y);
      return { x: x.x, y: x.y, width: k.width * s.zoom, height: k.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(d),
      lines: f.lines.map((k) => k.map((x) => wn(s, o, x.x, x.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, kt.titleMax + 40), height: kt.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, g = [], b = (l?.focus ?? []).flatMap((k) => {
      const x = h.anchor(k, u);
      return x ? [d(x)] : [];
    });
    return c.forEach((k, x) => {
      const v = h.anchor(k.at, u);
      if (!v) return;
      const w = d(v), S = this.hud.place(k.text, w, p, g, m, b);
      g.push({ bubble: { x: w.x + w.width / 2 + S.dx, y: w.y + w.height / 2 + S.dy, width: S.width, height: S.height }, leader: this.hud.leader(w, S) }), a.set(`callout:${String(n)}:${String(x)}`, S);
    }), a;
  }
  screenObstacles(t, n, s, o, i) {
    const r = t.obstacles(n), a = {
      rects: r.rects.map((l) => {
        const c = wn(s, o, l.x, l.y);
        return { x: c.x, y: c.y, width: l.width * s.zoom, height: l.height * s.zoom };
      }),
      lines: r.lines.map((l) => l.map((c) => wn(s, o, c.x, c.y)))
    };
    return (this.titleInsets.get(i) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, kt.titleMax + 40), height: kt.titleY + 44 }), a;
  }
  placeNote(t, n, s, o, i, r, a) {
    const l = this.program.sceneOf(this.current).index, c = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, n, this.screenObstacles(s, o, i, r, l), [], c, [], a);
  }
  drawNotes(t) {
    const n = /* @__PURE__ */ new Set();
    for (const s of t) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), i = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !i) continue;
      const r = wn(s.camera, s.viewport, i.x, i.y);
      this.hud.drawNote(s.frame, { x: r.x, y: r.y, width: i.width * s.camera.zoom, height: i.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function ei(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function kl(e) {
  if (!$1.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function $l(e) {
  if (!M1.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function E1(e, t) {
  if (!(e instanceof No)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function z1(e, t, n, s) {
  if (!(e instanceof No)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, n, s);
}
function O1(e, t, n, s = {}) {
  return new No(e, t, n, s, pr(n));
}
function T1(e, t, n, s = {}) {
  return new No(e, t, n, s);
}
function Z1(e, t, n = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return T1(Vh(e.ownerDocument), e, t, n);
}
const P1 = 900;
function ni(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function si() {
  return [...ws.keys()];
}
function A1(e) {
  const t = [];
  if (!ni(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = e.template;
  if (typeof n != "string")
    t.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${yt(si())}.` });
  else if (!ws.has(n)) {
    const s = $o.includes(n), o = s ? void 0 : re(n, si());
    t.push({
      path: "template",
      message: s ? `The template ${T(n)} is not drawn by this build of the library.` : `Unknown template ${T(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${yt(si())}.`
    });
  }
  if (!ni(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in e.data && t.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(e))
    C1.has(s) || t.push({ path: an([s]), message: `A visual has no field ${T(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(s)} into "data" if it belongs to the scene, or remove it.` });
  return ni(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function R1(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const I1 = /* @__PURE__ */ new Set(["template", "steps"]), C1 = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function j1(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), n = t?.[1] ?? "", s = t?.[2] ?? "";
  return I1.has(n) ? e : n === "" ? `data${e}` : `data.${n}${s}`;
}
function oi(e) {
  return e.map((t) => ({ ...t, path: j1(t.path) }));
}
function qh(e) {
  const t = A1(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const n = Lh(R1(e));
  return n.ok ? { ok: !0, value: n.value, warnings: oi(n.warnings) } : { ok: !1, issues: oi(n.issues), warnings: oi(n.warnings) };
}
function L1(e, t, n, s) {
  const o = qh(n);
  if (!o.ok) throw new ji(o.issues, o.warnings);
  const i = s.theme, r = O1(e, t, o.value, { theme: i, step: -1 }), a = s.onSelect;
  typeof a == "function" && E1(r, (c) => a(c));
  const l = s.fullLength === !0 ? null : P1;
  return {
    viz: r,
    goTo(c, h) {
      z1(r, c, h.animate, l);
    },
    destroy() {
      r.destroy();
    }
  };
}
function D1(e, t, n) {
  const s = qh(e);
  if (!s.ok) throw new ji(s.issues, s.warnings);
  const o = pr(s.value), i = n ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const l = i >= 0 ? o.at(i).step : -1;
  return n1(r.scene, a, { index: i, step: l, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function F1(e, t, n) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return L1(Vh(e.ownerDocument), e, t, n);
}
export {
  ji as VizValidationError,
  Z1 as createViz,
  D1 as describeElement,
  N1 as listSteps,
  F1 as mount,
  Lh as validateScene,
  qh as validateVisual
};
