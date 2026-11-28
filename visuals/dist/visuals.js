const Uh = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function sn(e) {
  let t = "";
  for (const n of e)
    typeof n == "number" ? t += `[${n}]` : Uh.test(n) ? t += t === "" ? n : `.${n}` : t += `[${JSON.stringify(n)}]`;
  return t;
}
class Pr {
  errors;
  warnings;
  prefix;
  constructor(t = [], n = [], s = []) {
    this.prefix = t, this.errors = n, this.warnings = s;
  }
  error(t, n, s) {
    this.errors.push(di([...this.prefix, ...t], n, s));
  }
  warn(t, n, s) {
    this.warnings.push(di([...this.prefix, ...t], n, s));
  }
  child(t) {
    return new Pr([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function di(e, t, n) {
  const s = { path: sn(e), message: t };
  return n !== void 0 && (s.hint = n), s;
}
class Rr extends Error {
  issues;
  warnings;
  constructor(t, n = []) {
    const s = t[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", r = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${r}`), this.name = "VizValidationError", this.issues = t, this.warnings = n;
  }
}
function Vh(e, t) {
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
function fe(e, t, n) {
  return { from: e, to: t, p: e === t ? 1 : n };
}
const qh = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], Xh = ["insert", "update", "delete", "addColumn", "removeColumn"], Et = {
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
function Ir(e = []) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of qh) t.set(s, n++);
  for (const s of e) t.has(s) || t.set(s, n++);
  for (const s of Xh) t.set(s, n);
  return n++, t.set("scene", n), t;
}
const Yh = Ir();
function xl(e, t = {}) {
  const n = t.retiming ?? /* @__PURE__ */ new Map(), s = t.motion ?? "full", o = t.kinds ?? Yh, r = e.some((v) => v.timing.at === "lead") ? Et.lead : 0, i = e.some((v) => v.kind === "appear") ? r + Et.main : r, a = /* @__PURE__ */ new Map();
  let l = i, c = i, h = i, d = !0;
  for (const v of e) {
    const w = v.timing;
    switch (w.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: Et.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: r, duration: w.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: i, duration: w.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: i, duration: w.segments.reduce((M, O) => M + O.duration, 0) });
        break;
      case "message":
        a.set(v.id, { seed: v, start: l, duration: w.duration }), l += w.duration;
        break;
      case "packet":
        !d && !w.withPrevious && (c = h), d = !1, a.set(v.id, { seed: v, start: c, duration: w.duration }), h = Math.max(h, c + w.duration);
        break;
    }
  }
  for (const [v, w] of n) {
    const M = a.get(v);
    M && (M.start = w);
  }
  const u = /* @__PURE__ */ new Map(), f = (v, w) => {
    v !== null && u.set(v, Math.min(u.get(v) ?? 1 / 0, w));
  };
  for (const v of a.values()) {
    const w = v.seed.timing;
    if ((w.at === "packet" || w.at === "message") && f(w.arrives ?? null, v.start + v.duration), w.at === "mover") {
      let M = v.start;
      for (const O of w.segments) {
        M += O.duration;
        for (const S of O.arrives) f(S, M);
      }
      f(w.self, v.start + v.duration);
    }
  }
  const p = /* @__PURE__ */ new Set();
  for (const v of a.values()) {
    const w = v.seed.waitFor;
    if (w === void 0) continue;
    const M = u.get(w);
    M !== void 0 && (p.add(v.seed.id), v.duration = Et.wait, n.has(v.seed.id) || (v.start = M));
  }
  if (s === "reduced")
    for (const v of a.values())
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = r), v.duration = Et.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, g = [...a.values()].sort((v, w) => v.start - w.start || m(v.seed) - m(w.seed) || v.seed.stepOrder - w.seed.stepOrder || v.seed.sceneOrder - w.seed.sceneOrder || Kh(v.seed.id, w.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, y = 1 / 0, k = -1 / 0;
  for (const v of g)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (y = Math.min(y, v.start), k = Math.max(k, v.start + v.duration));
  return {
    motion: s,
    actions: g,
    byId: new Map(g.map((v) => [v.id, v])),
    runEnd: b,
    t0: r,
    t1: i,
    waiting: p,
    packetSpan: y === 1 / 0 ? null : { p0: y, p1: k }
  };
}
function Kh(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function ne(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : pt((t - e.start) / e.duration) : 1;
}
function Jh(e, t, n) {
  if (n < t.start) return null;
  const s = e.runEnd;
  if (n < s || e.packetSpan === null) return n - t.start;
  const { p0: o, p1: r } = e.packetSpan, i = s + Et.pause;
  if (n < i) return n - t.start;
  const a = r - o + Et.pause, l = Math.floor((n - i) / a), c = t.start - o, h = n - (i + l * a) - c;
  return h >= 0 ? h : l > 0 ? h + a : n - t.start;
}
function Qh(e) {
  return e === "reduced" ? Et.reduced : Et.leave;
}
function kn(e, t) {
  return 1 - pt(e / (t === "reduced" ? Et.reduced : Et.leave));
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
}, ee = { width: 110, height: 60, picture: "1280 by 720", text: 11 };
function nr(e) {
  const t = Object.values(e).filter((s) => typeof s == "number");
  return Object.entries(e).filter(([s, o]) => t.indexOf(+s) === -1).map(([s, o]) => o);
}
function fi(e, t = "|") {
  return e.map((n) => El(n)).join(t);
}
function sr(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class tu {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function Cr(e) {
  return new tu(e);
}
function eu(e) {
  return e == null;
}
function jr(e) {
  const t = e.startsWith("^") ? 1 : 0, n = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, n);
}
function nu(e, t) {
  const n = e / t, s = Math.round(n), o = 4 * Number.EPSILON * Math.max(Math.abs(n), 1);
  return Math.abs(n - s) < o ? 0 : n - s;
}
function hn(e, t, n) {
  Object.defineProperty(e, t, {
    value: n,
    writable: !0,
    enumerable: !0,
    configurable: !0
  });
}
function kl(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function De(e) {
  return kl(e._zod.def) ?? e._zod.def.shape;
}
function $l(e, t, n) {
  Object.defineProperty(e, t, {
    get() {
      const s = n();
      return hn(this, t, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function Ml(e, t, n) {
  t in e ? hn(e, t, n) : e[t] = n;
}
function $n(e, t, n, s) {
  const o = De(t);
  for (const r of n) {
    const i = Object.getOwnPropertyDescriptor(o, r);
    i.enumerable && (i.get ? $l(e, r, () => {
      const a = t._zod.def.shape[r];
      return s ? s(a, r) : a;
    }) : Ml(e, r, s ? s(i.value, r) : i.value));
  }
}
function su(e, t) {
  for (const n of Reflect.ownKeys(t)) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.enumerable && (s.get ? $l(e, n, () => t[n]) : Ml(e, n, s.value));
  }
}
function pe(...e) {
  const t = {};
  for (const n of e) {
    const s = Object.getOwnPropertyDescriptors(n);
    Object.assign(t, s);
  }
  return Object.defineProperties({}, t);
}
function ou(e) {
  return JSON.stringify(e);
}
function ru(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const Sl = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function Xs(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const iu = /* @__PURE__ */ Cr(() => {
  if (Ee.jitless || typeof navigator < "u" && navigator?.userAgent?.includes("Cloudflare"))
    return !1;
  try {
    const e = Function;
    return new e(""), !0;
  } catch {
    return !1;
  }
});
function Dn(e) {
  if (Xs(e) === !1)
    return !1;
  const t = e.constructor;
  if (t === void 0 || typeof t != "function")
    return !0;
  const n = t.prototype;
  return !(Xs(n) === !1 || Object.prototype.hasOwnProperty.call(n, "isPrototypeOf") === !1);
}
function _l(e) {
  return Dn(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const au = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function Fn(e) {
  return e.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function un(e, t, n) {
  const s = new e._zod.constr(t ?? e._zod.def);
  return (!t || n?.parent) && (s._zod.parent = e), s;
}
function ot(e) {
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
function El(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function lu(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const zl = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, cu = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function hu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const r = {};
  return $n(r, e, xo(e, t)), un(e, pe(n, { shape: r, checks: [] }));
}
function xo(e, t) {
  const n = De(e), s = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && s.push(o);
  }
  return s;
}
function uu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const r = new Set(xo(e, t)), i = {};
  return $n(i, e, Reflect.ownKeys(De(e)).filter((a) => !r.has(a))), un(e, pe(n, { shape: i, checks: [] }));
}
function du(e, t) {
  if (!Dn(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = e._zod.def.checks;
  if (n && n.length > 0) {
    const o = De(e);
    for (const r of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, r) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return un(e, pe(e._zod.def, { shape: Ol(e, t) }));
}
function Ol(e, t) {
  const n = {};
  return $n(n, e, Reflect.ownKeys(De(e))), su(n, t), n;
}
function fu(e, t) {
  if (!Dn(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return un(e, pe(e._zod.def, { shape: Ol(e, t) }));
}
function pu(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  $n(n, e, Reflect.ownKeys(De(e))), $n(n, t, Reflect.ownKeys(De(t)));
  const s = pe(e._zod.def, {
    shape: n,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return un(e, s);
}
function pi(e, t, n, s = "partial") {
  const r = t._zod.def.checks;
  if (r && r.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(xo(t, n)) : void 0, l = {};
  return $n(l, t, Reflect.ownKeys(De(t)), e && ((c, h) => a && !a.has(h) ? c : new e({ type: "optional", innerType: c }))), un(t, pe(t._zod.def, { shape: l, checks: [] }));
}
function mu(e, t, n) {
  const s = n ? new Set(xo(t, n)) : void 0, o = {};
  return $n(o, t, Reflect.ownKeys(De(t)), (r, i) => (
    // overwrite with non-optional
    s && !s.has(i) ? r : new e({ type: "nonoptional", innerType: r })
  )), un(t, pe(t._zod.def, { shape: o }));
}
function Ne(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue !== !0)
      return !0;
  return !1;
}
function gu(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function Rn(e, t) {
  return t.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(e), n;
  });
}
function Xn(e) {
  return typeof e == "string" ? e : e?.message;
}
function mi(e) {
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
function or(e, t, n) {
  var s;
  for (let o = t; o < e.length; o++)
    (s = e[o]).schema ?? (s.schema = n);
}
function on(e, t, n) {
  var s;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = e).schema ?? (s.schema = e.inst) : e.schema = e.inst);
  const r = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, i = e.message ? e.message : Xn(e.inst?._zod.def?.error?.(e)) ?? Xn(r?.(e)) ?? Xn(t?.error?.(e)) ?? Xn(n.customError?.(e)) ?? Xn(n.localeError?.(e)) ?? "Invalid input", a = {};
  for (const l of Object.keys(e))
    l === "inst" || l === "schema" || l === "continue" || l === "input" || l === "__proto__" || (a[l] = e[l]);
  return a.path ?? (a.path = []), a.message = i, t?.reportInput && (a.input = e.input), a;
}
const bu = /[\uD800-\uDBFF]/;
function Lr(e) {
  const t = e.length;
  if (!bu.test(e))
    return t;
  let n = t;
  for (let s = 0; s < t - 1; s++)
    (e.charCodeAt(s) & 64512) === 55296 && (e.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Nr(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function vu(e) {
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
function us(...e) {
  const [t, n, s] = e;
  return typeof t == "string" ? {
    message: t,
    code: "custom",
    input: n,
    inst: s
  } : { ...t };
}
function yu(e, t) {
  for (const n in t) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.get ? Object.defineProperty(e, n, { ...s, enumerable: !1 }) : wu(e, n, s.value);
  }
}
function rn(e, t, n, s = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Tl(e, t, n) {
  return rn(e, t, n, !1);
}
function Al(e, t) {
  for (const n in e) {
    const s = e[n];
    Object.defineProperty(t, n, {
      configurable: !0,
      enumerable: !0,
      get() {
        return rn(this, n, s(this));
      },
      set(o) {
        rn(this, n, o);
      }
    });
  }
  return t;
}
function wu(e, t, n) {
  Object.defineProperty(e, t, {
    configurable: !0,
    get() {
      return this == null ? n : rn(this, t, n.bind(this));
    },
    set(s) {
      rn(this, t, s);
    }
  });
}
function xu(e, t) {
  const n = Object.getPrototypeOf(e);
  return t in n ? void 0 : n;
}
let jo, Ve = !1;
const ku = {
  configurable: !0,
  get() {
    Ve = !0;
  }
};
function xt(e, t, n) {
  const s = Object.getPrototypeOf(e._zod);
  if (t in s && jo !== e._zod) {
    jo = void 0;
    return;
  }
  jo = e._zod, Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, ku);
      const o = Ve;
      Ve = !1;
      try {
        const r = n(this);
        return Ve ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: r }), Ve = Ve || o, r;
      } catch (r) {
        throw delete this[t], Ve = Ve || o, r;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function $u(e, t, n, s) {
  const o = xu(e, t);
  o && Object.defineProperty(o, t, {
    configurable: !0,
    get() {
      const r = { configurable: !0, writable: !0, enumerable: s, value: void 0 };
      return Object.defineProperty(this, t, r), r.value = n(this), Object.defineProperty(this, t, r), r.value;
    },
    set(r) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, enumerable: s, value: r });
    }
  });
}
const Mu = "~constantCatch";
function Su(e) {
  const t = () => e;
  return t[Mu] = !0, t;
}
var gi;
const Lo = { value: void 0, enumerable: !1 };
let bi = "captureStackTrace" in Error ? Error : null;
function _u(e) {
  const t = bi;
  if (t) {
    const n = t.stackTraceLimit;
    if (typeof n == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return bi = null, new e();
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
  function r(u) {
    this.def = u, this.constr = d, this.traits = /* @__PURE__ */ new Set();
  }
  r.prototype = o;
  const i = n, a = i && /* @__PURE__ */ new WeakSet();
  function l(u, f) {
    if (u._zod) {
      if (u._zod.traits.has(e))
        return;
    } else {
      Lo.value = new r(f);
      try {
        Object.defineProperty(u, "_zod", Lo);
      } finally {
        Lo.value = void 0;
      }
    }
    if (u._zod.traits.add(e), t(u, f), a) {
      const m = Object.getPrototypeOf(u), g = u._zod.constr.prototype;
      let b = m;
      for (; b && b !== g; )
        b = Object.getPrototypeOf(b);
      const y = b ?? m;
      a.has(y) || (a.add(y), yu(y, i));
    }
    const p = d.prototype;
    for (const m in p)
      Object.prototype.hasOwnProperty.call(p, m) && (m in u || (u[m] = p[m].bind(u)));
  }
  const c = s?.Parent ?? Object;
  class h extends c {
  }
  Object.defineProperty(h, "name", { value: e });
  function d(u) {
    const f = s?.Parent ? _u(h) : this;
    l(f, u);
    const p = f._zod.deferred;
    if (p) {
      for (const g of p)
        g();
      f._zod.deferred = void 0;
    }
    const m = globalThis.__zod_globalConfig?.postProcessor;
    return m && m(f), f;
  }
  return Object.defineProperty(d, "init", { value: l }), Object.defineProperty(d, Symbol.hasInstance, {
    value: (u) => s?.Parent && u instanceof s.Parent ? !0 : u?._zod?.traits?.has(e)
  }), Object.defineProperty(d, "name", { value: e }), d;
}
class wn extends Error {
  constructor() {
    super("Encountered Promise during synchronous parse. Use .parseAsync() instead.");
  }
}
class Pl extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(gi = globalThis).__zod_globalConfig ?? (gi.__zod_globalConfig = {});
const Ee = globalThis.__zod_globalConfig;
function je(e) {
  return e && Object.assign(Ee, e), Ee;
}
function Eu() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, sr, 2)), e.message;
}
function zu(e) {
  this._zod.message = e;
}
const Ou = {
  get: Eu,
  set: zu,
  enumerable: !0,
  configurable: !0
}, No = { value: void 0, enumerable: !1 }, vi = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Tu = (e, t) => {
  e.name = "$ZodError", No.value = t, Object.defineProperty(e, "issues", No), No.value = void 0, Object.defineProperty(e, "message", Ou);
  const n = Object.getPrototypeOf(e);
  vi.has(n) || (vi.add(n), Object.defineProperty(n, "toString", {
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
}, Au = L("$ZodError", Tu);
function Pu(e, t, n) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = n()), e[t];
}
function Ru(e, t = (n) => n.message) {
  const n = {}, s = [];
  for (const o of e.issues)
    o.path.length > 0 ? Pu(n, o.path[0], () => []).push(t(o)) : s.push(t(o));
  return { formErrors: s, fieldErrors: n };
}
function Iu(e, t = (n) => n.message) {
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
          n._errors.push(t(i));
        else {
          let l = n, c = 0;
          for (; c < a.length; ) {
            const h = a[c], d = c === a.length - 1;
            if (h === "_errors") {
              d && l._errors.push(t(i)), c++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(l, h) || Object.defineProperty(l, h, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const u = l[h];
            d && u._errors.push(t(i)), l = u, c++;
          }
        }
      }
  };
  return s(e), n;
}
function ko(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const Zr = (e) => {
  const t = (n, s, o, r) => {
    const i = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise)
      throw new wn();
    if (a.issues.length) {
      const l = new (r?.Err ?? e)(a.issues.map((c) => on(c, i, je())));
      throw Sl(l, r?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Dr = (e) => {
  const t = async (n, s, o, r) => {
    const i = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, i);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const l = new (r?.Err ?? e)(a.issues.map((c) => on(c, i, je())));
      throw Sl(l, r?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Fr = (e) => (t, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, r = t._zod.run({ value: n, issues: [] }, o);
  if (r instanceof Promise)
    throw new wn();
  return r.issues.length ? Rl(e, r.issues, o) : { success: !0, data: r.value };
};
function Rl(e, t, n) {
  let s;
  return {
    success: !1,
    get error() {
      return s || (s = new e(t.map((o) => on(o, n, je()))), t = void 0, n = void 0), s;
    },
    set error(o) {
      s = o, t = void 0, n = void 0;
    }
  };
}
const Wr = (e) => async (t, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let r = t._zod.run({ value: n, issues: [] }, o);
  return r instanceof Promise && (r = await r), r.issues.length ? Rl(e, r.issues, o) : { success: !0, data: r.value };
}, Cu = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), ju = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Lu = ((e, t, n) => {
  const s = e._zod.bag.validator;
  if (s !== void 0) {
    if (s(t) !== Cu)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Nu(e, t, n);
});
function Nu(e, t, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let r;
  if (o ? (s[ju] = !0, r = o({ value: t, issues: [] }, s)) : r = e._zod.run({ value: t, issues: [] }, s), r instanceof Promise)
    throw new wn();
  return r.issues.length === 0;
}
const Zu = async (e, t, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Du = (e) => {
  const t = Zr(e), n = (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return t(s, o, a, ko(n, i));
  };
  return n;
}, Fu = (e) => {
  const t = Zr(e), n = (s, o, r, i) => t(s, o, r, ko(n, i));
  return n;
}, Wu = (e) => {
  const t = Dr(e), n = async (s, o, r, i) => {
    const a = r ? { ...r, direction: "backward" } : { direction: "backward" };
    return await t(s, o, a, ko(n, i));
  };
  return n;
}, Gu = (e) => {
  const t = Dr(e), n = async (s, o, r, i) => await t(s, o, r, ko(n, i));
  return n;
}, Hu = (e) => (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Fr(e)(t, n, o);
}, Bu = (e) => (t, n, s) => Fr(e)(t, n, s), Uu = (e) => async (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Wr(e)(t, n, o);
}, Vu = (e) => async (t, n, s) => Wr(e)(t, n, s), qu = /^[cC][0-9a-z]{6,}$/, Xu = /^[0-9a-z]+$/, Yu = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, Ku = /^[0-9a-vA-V]{20}$/, Ju = /^[A-Za-z0-9]{27}$/, Qu = /^[a-zA-Z0-9_-]{21}$/;
function td(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const ed = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, nd = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, yi = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, sd = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, od = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function rd() {
  return new RegExp(od, "u");
}
const id = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, ad = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, ld = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, cd = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, hd = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, ud = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, dd = /^https?$/, fd = /^\+[1-9]\d{6,14}$/, Il = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function pd(e) {
  return new RegExp(`^${e}$`);
}
const md = /* @__PURE__ */ pd(Il);
function rr(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function gd(e) {
  return new RegExp(`^${rr(e)}$`);
}
function bd(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${rr({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, s = e.local ? `${n}|${rr({ precision: e.precision })}` : n;
  return new RegExp(`^${Il}T(?:${s})$`);
}
const vd = /^[\s\S]{0,}$/, yd = /^-?\d+$/, Gr = /^-?\d+(?:\.\d+)?$/, wd = /^(?:true|false)$/i, xd = /^null$/i, kd = /^[^A-Z]*$/, $d = /^[^a-z]*$/, de = /* @__PURE__ */ L("$ZodCheck", (e, t) => {
  var n;
  e._zod ?? (e._zod = {}), e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Hr = (e) => {
  const t = e.value;
  return !eu(t) && t.length !== void 0;
}, Ys = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Cl = /* @__PURE__ */ L("$ZodCheckLessThan", (e, t) => {
  de.init(e, t);
  const n = Ys[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value <= t.value : s.value < t.value) || s.issues.push({
      origin: Ys[typeof s.value] ?? n,
      code: "too_big",
      maximum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), jl = /* @__PURE__ */ L("$ZodCheckGreaterThan", (e, t) => {
  de.init(e, t);
  const n = Ys[typeof t.value];
  e._zod.check = (s) => {
    (t.inclusive ? s.value >= t.value : s.value > t.value) || s.issues.push({
      origin: Ys[typeof s.value] ?? n,
      code: "too_small",
      minimum: typeof t.value == "object" ? t.value.getTime() : t.value,
      input: s.value,
      inclusive: t.inclusive,
      inst: e,
      continue: !t.abort
    });
  };
}), Md = /* @__PURE__ */ L("$ZodCheckMultipleOf", (e, t) => {
  de.init(e, t), e._zod.check = (n) => {
    if (typeof n.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && n.value % t.value === BigInt(0)
    ) : nu(n.value, t.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Sd = /* @__PURE__ */ L("$ZodCheckNumberFormat", (e, t) => {
  de.init(e, t), t.format = t.format || "float64";
  const n = t.format?.includes("int"), s = n ? "int" : "number", [o, r] = zl[t.format];
  e._zod.check = (i) => {
    const a = i.value;
    if (n) {
      if (!Number.isInteger(a)) {
        i.issues.push({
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
        a > 0 ? i.issues.push({
          input: a,
          code: "too_big",
          maximum: Number.MAX_SAFE_INTEGER,
          note: "Integers must be within the safe integer range.",
          inst: e,
          origin: s,
          inclusive: !0,
          continue: !t.abort
        }) : i.issues.push({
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
    a < o && i.issues.push({
      origin: "number",
      input: a,
      code: "too_small",
      minimum: o,
      inclusive: !0,
      inst: e,
      continue: !t.abort
    }), a > r && i.issues.push({
      origin: "number",
      input: a,
      code: "too_big",
      maximum: r,
      inclusive: !0,
      inst: e,
      continue: !t.abort
    });
  };
}), _d = /* @__PURE__ */ L("$ZodCheckMaxLength", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Hr), e._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r > t.maximum ? Lr(o) : r) <= t.maximum)
      return;
    const a = Nr(o);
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
}), Ed = /* @__PURE__ */ L("$ZodCheckMinLength", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Hr), e._zod.check = (s) => {
    const o = s.value, r = o.length;
    if ((typeof o == "string" && r >= t.minimum && r < t.minimum * 2 ? Lr(o) : r) >= t.minimum)
      return;
    const a = Nr(o);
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
}), zd = /* @__PURE__ */ L("$ZodCheckLengthEquals", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Hr), e._zod.check = (s) => {
    const o = s.value, r = o.length, i = typeof o == "string" && r >= t.length && r <= t.length * 2 ? Lr(o) : r;
    if (i === t.length)
      return;
    const a = Nr(o), l = i > t.length;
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
}), $o = /* @__PURE__ */ L("$ZodCheckStringFormat", (e, t) => {
  var n, s;
  de.init(e, t), t.pattern ? (n = e._zod).check ?? (n.check = (o) => {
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
}), Od = /* @__PURE__ */ L("$ZodCheckRegex", (e, t) => {
  $o.init(e, t), e._zod.check = (n) => {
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
}), Td = /* @__PURE__ */ L("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = kd), $o.init(e, t);
}), Ad = /* @__PURE__ */ L("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = $d), $o.init(e, t);
}), Pd = /* @__PURE__ */ L("$ZodCheckIncludes", (e, t) => {
  de.init(e, t);
  const n = Fn(t.includes), s = new RegExp(typeof t.position == "number" ? `^.{${t.position},}${n}` : n);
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
}), Rd = /* @__PURE__ */ L("$ZodCheckStartsWith", (e, t) => {
  de.init(e, t);
  const n = new RegExp(`^${Fn(t.prefix)}.*`);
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
}), Id = /* @__PURE__ */ L("$ZodCheckEndsWith", (e, t) => {
  de.init(e, t);
  const n = new RegExp(`.*${Fn(t.suffix)}$`);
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
}), Cd = /* @__PURE__ */ L("$ZodCheckOverwrite", (e, t) => {
  de.init(e, t), e._zod.check = (n) => {
    n.value = t.tx(n.value);
  };
});
class jd {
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
`).filter((i) => i), o = Math.min(...s.map((i) => i.length - i.trimStart().length)), r = s.map((i) => i.slice(o)).map((i) => " ".repeat(this.indent * 2) + i);
    for (const i of r)
      this.content.push(i);
  }
  compile() {
    const t = Function, n = this?.content ?? [""];
    return new t(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${n.join(`
`)}
};`)(...Object.values(this.closed));
  }
}
const Ld = {
  major: 4,
  minor: 6,
  patch: 7
}, zt = /* @__PURE__ */ L("$ZodType", (e, t) => {
  var n;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Ld;
  const s = e._zod.def.checks, o = e._zod.traits.has("$ZodCheck") ? [e, ...s ?? []] : s?.length ? [...s] : [];
  for (const r of o)
    for (const i of r._zod.onattach)
      i(e);
  if (o.length === 0)
    (n = e._zod).deferred ?? (n.deferred = []), e._zod.deferred?.push(() => {
      e._zod.run = e._zod.parse;
    });
  else {
    const r = (a, l, c) => {
      if (a.memo)
        return a;
      let h = Ne(a), d;
      for (const u of l) {
        if (u._zod.def.when) {
          if (gu(a) || !u._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = u._zod.check(a);
        if (p instanceof Promise && c?.async === !1)
          throw new wn();
        if (d || p instanceof Promise)
          d = (d ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (or(a.issues, f, e), h || (h = Ne(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          or(a.issues, f, e), h || (h = Ne(a, f));
        }
      }
      return d ? d.then(() => a) : a;
    }, i = (a, l, c) => {
      if (Ne(a))
        return a.aborted = !0, a;
      const h = r(l, o, c);
      if (h instanceof Promise) {
        if (c.async === !1)
          throw new wn();
        return h.then((d) => e._zod.parse(d, c));
      }
      return e._zod.parse(h, c);
    };
    e._zod.run = (a, l) => {
      if (l.skipChecks)
        return e._zod.parse(a, l);
      if (l.direction === "backward") {
        const h = e._zod.parse({ value: a.value, issues: [] }, { ...l, skipChecks: !0 });
        return h instanceof Promise ? h.then((d) => i(d, a, l)) : i(h, a, l);
      }
      const c = e._zod.parse(a, l);
      if (c instanceof Promise) {
        if (l.async === !1)
          throw new wn();
        return c.then((h) => r(h, o, l));
      }
      return r(c, o, l);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Tl(this, "~standard", Nl(this));
  },
  set "~standard"(e) {
    rn(this, "~standard", e);
  }
}), Ll = (e, t) => e.issues.length ? { issues: e.issues.map((n) => on(n, t, je())) } : { value: e.value };
async function Nd(e, t) {
  const n = { async: !0 };
  return Ll(await e._zod.run({ value: t, issues: [] }, n), n);
}
function Nl(e) {
  return {
    validate: (t) => {
      const n = { async: !1 };
      try {
        const s = e._zod.run({ value: t, issues: [] }, n);
        if (!(s instanceof Promise))
          return Ll(s, n);
      } catch {
      }
      return Nd(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const Br = /* @__PURE__ */ L("$ZodString", (e, t) => {
  zt.init(e, t), e._zod.pattern = t.pattern ?? vd, e._zod.parse = (n, s) => {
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
}), Ot = /* @__PURE__ */ L("$ZodStringFormat", (e, t) => {
  $o.init(e, t), Br.init(e, t);
}), Zd = /* @__PURE__ */ L("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = nd), Ot.init(e, t);
}), Dd = /* @__PURE__ */ L("$ZodUUID", (e, t) => {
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
    t.pattern ?? (t.pattern = yi(s));
  } else
    t.pattern ?? (t.pattern = yi());
  Ot.init(e, t);
}), Fd = /* @__PURE__ */ L("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = sd), Ot.init(e, t);
}), Zl = 1, Ks = 2;
function Dl(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function Wd(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? Dl(e) || Ks : Gd(e, t);
}
function Gd(e, t) {
  if (!t.normalize && t.protocol?.source === dd.source && !/^https?:\/\//i.test(e))
    return Zl;
  try {
    if (typeof URL < "u") {
      const n = URL;
      if (typeof n.parse == "function")
        return n.parse(e) ?? Ks;
    }
    return new URL(e);
  } catch {
    return Ks;
  }
}
const Hd = /[\t\n\r]/g;
function wi(e) {
  return e.replace(Hd, "");
}
function Bd(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function Ud(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const Vd = /* @__PURE__ */ L("$ZodURL", (e, t) => {
  Ot.init(e, t), e._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Wd(s, t);
      if (o === Zl) {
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
      if (o === Ks) {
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
        n.value = wi(s);
        return;
      }
      t.hostname && !Bd(o, t.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !Ud(o, t.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), n.value = t.normalize ? o.href : wi(s);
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
}), qd = /* @__PURE__ */ L("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = rd()), Ot.init(e, t);
}), Xd = /* @__PURE__ */ L("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? Qu : td(t.length)), Ot.init(e, t);
}), Yd = /* @__PURE__ */ L("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = qu), Ot.init(e, t);
}), Kd = /* @__PURE__ */ L("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = Xu), Ot.init(e, t);
}), Jd = /* @__PURE__ */ L("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = Yu), Ot.init(e, t);
}), Qd = /* @__PURE__ */ L("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = Ku), Ot.init(e, t);
}), tf = /* @__PURE__ */ L("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = Ju), Ot.init(e, t);
}), ef = /* @__PURE__ */ L("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = bd(t)), Ot.init(e, t);
}), nf = /* @__PURE__ */ L("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = md), Ot.init(e, t);
}), sf = /* @__PURE__ */ L("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = gd(t)), Ot.init(e, t);
}), of = /* @__PURE__ */ L("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = ed), Ot.init(e, t);
}), rf = /* @__PURE__ */ L("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = id), Ot.init(e, t);
}), af = /^[0-9a-fA-F:.]+$/;
function Fl(e) {
  return af.test(e) ? Dl(`http://[${e}]`) : !1;
}
const lf = /* @__PURE__ */ L("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = ad), Ot.init(e, t), e._zod.check = (n) => {
    Fl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), cf = /* @__PURE__ */ L("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = ld), Ot.init(e, t);
});
function hf(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [n, s] = t;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : Fl(n);
}
const uf = /* @__PURE__ */ L("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = cd), Ot.init(e, t), e._zod.check = (n) => {
    hf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
});
function Wl(e) {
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
const Gl = /^[0-9a-zA-Z+/]*={0,2}$/, df = /* @__PURE__ */ L("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = Gl), Ot.init(e, t), e._zod.check = (n) => {
    Wl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Ur = /^[A-Za-z0-9_-]*$/;
function ff(e) {
  if (!Ur.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return Wl(n);
}
const pf = /* @__PURE__ */ L("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = Ur), Ot.init(e, t), e._zod.check = (n) => {
    ff(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), mf = /* @__PURE__ */ L("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = fd), Ot.init(e, t);
});
function gf(e, t = null) {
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
const bf = /* @__PURE__ */ L("$ZodJWT", (e, t) => {
  Ot.init(e, t), e._zod.check = (n) => {
    gf(n.value, t.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Hl = /* @__PURE__ */ L("$ZodNumber", (e, t) => {
  zt.init(e, t), e._zod.pattern = Gr, e._zod.parse = (n, s) => {
    if (t.coerce)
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
      inst: e,
      ...r ? { received: r } : {}
    }), n;
  };
}), vf = /* @__PURE__ */ L("$ZodNumberFormat", (e, t) => {
  Sd.init(e, t), Hl.init(e, t);
}), yf = /* @__PURE__ */ L("$ZodBoolean", (e, t) => {
  zt.init(e, t), e._zod.pattern = wd, e._zod.parse = (n, s) => {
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
}), wf = /* @__PURE__ */ L("$ZodNull", (e, t) => {
  zt.init(e, t), e._zod.pattern = xd, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), xf = /* @__PURE__ */ L("$ZodUnknown", (e, t) => {
  zt.init(e, t), e._zod.parse = (n) => n;
}), kf = /* @__PURE__ */ L("$ZodNever", (e, t) => {
  zt.init(e, t), e._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: e
  }), n);
});
function $f(e, t) {
  const n = mi(e._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((r) => r[0])), o = e._zod.parse;
  e._zod.parse = (r, i) => {
    const a = t(r.value);
    if (a > s && !i?.skipChecks && i?.direction !== "backward") {
      for (const [l, c] of mi(e._zod.def.checks))
        if (a > l && c._zod.def.when(r)) {
          const h = r.issues.length;
          return c._zod.check(r), r.issues[h].continue = !1, or(r.issues, h, e), r;
        }
    }
    return o(r, i);
  };
}
const Mf = (e) => Array.isArray(e) ? e.length : -1;
function xi(e, t, n) {
  e.issues.length && t.issues.push(...Rn(n, e.issues)), t.value[n] = e.value;
}
const Sf = /* @__PURE__ */ L("$ZodArray", (e, t) => {
  zt.init(e, t);
  const n = Ee.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const r = s.value;
    if (!Array.isArray(r))
      return s.issues.push({
        expected: "array",
        code: "invalid_type",
        input: r,
        inst: e
      }), s;
    s.value = n ? n.alloc(e, s, Array(r.length), o) : Array(r.length);
    const i = [], a = o?.abortEarly;
    for (let l = 0; l < r.length; l++) {
      const c = r[l], h = t.element._zod.run({
        value: c,
        issues: []
      }, o);
      if (h instanceof Promise)
        i.push(h.then((d) => xi(d, s, l)));
      else if (xi(h, s, l), a && h.issues.length !== 0 && Ne(h))
        break;
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  }, $f(e, Mf);
});
function Js(e, t, n, s, o, r) {
  const i = n in s, a = r === "optional";
  if (!(!i && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !i)
        return;
      t.issues.push(...Rn(n, e.issues));
    }
    if (!i && o === void 0) {
      e.issues.length || t.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: void 0,
        path: [n]
      });
      return;
    }
    e.value === void 0 ? (i || o === "defaulted" && !a) && (t.value[n] = void 0) : t.value[n] = e.value;
  }
}
const _f = [];
function Bl(e) {
  const t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), s = n.length ? n : _f, o = s.length ? [...t, ...s] : t;
  for (const i of o)
    if (!e.shape?.[i]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(i)}": expected a Zod schema`);
  const r = lu(e.shape);
  return {
    ...e,
    allKeys: o,
    symbolKeys: s,
    // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
    keySet: new Set(t),
    numKeys: t.length,
    optionalKeys: new Set(r)
  };
}
function Ul(e, t, n, s, o, r, i) {
  const a = [], l = o.keySet, c = o.catchall._zod, h = c.def.type, d = c.optin, u = c.optout;
  let f = 0;
  for (const p in t) {
    if (i && n.issues.length !== f) {
      if (Ne(n, f))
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
    m instanceof Promise ? e.push(m.then((g) => Js(g, n, p, t, d, u))) : Js(m, n, p, t, d, u);
  }
  return a.length && n.issues.push({
    code: "unrecognized_keys",
    keys: a,
    input: t,
    inst: r,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), e.length ? Promise.all(e).then(() => n) : n;
}
const Ef = /* @__PURE__ */ L("$ZodObject", (e, t) => {
  zt.init(e, t);
  const n = Object.getOwnPropertyDescriptor(t, "shape"), s = n?.get ? n.get.raw : t.shape ?? {};
  if (s) {
    const c = () => {
      const h = { ...s };
      return Object.defineProperty(t, "shape", { value: h }), c.raw = h, h;
    };
    c.raw = s, Object.defineProperty(t, "shape", { get: c });
  }
  const o = Cr(() => Bl(t));
  xt(e, "propValues", (c) => {
    const h = c.def.shape, d = {};
    for (const u in h) {
      const f = h[u]._zod;
      if (f.values) {
        Object.prototype.hasOwnProperty.call(d, u) || hn(d, u, /* @__PURE__ */ new Set());
        for (const p of f.values)
          d[u].add(p);
        f.optin !== void 0 && d[u].add(void 0);
      }
    }
    return d;
  });
  const r = Xs, i = t.catchall;
  let a;
  const l = Ee.memoizer;
  l?.attach(e), e._zod.parse = (c, h) => {
    a ?? (a = o.value);
    const d = c.value;
    if (!r(d))
      return c.issues.push({
        expected: "object",
        code: "invalid_type",
        input: d,
        inst: e
      }), c;
    c.value = l ? l.alloc(e, c, {}, h) : {};
    const u = [], f = a.shape, p = h?.abortEarly;
    let m = c.issues.length;
    for (const g of a.allKeys) {
      if (p && c.issues.length !== m) {
        if (Ne(c, m))
          break;
        m = c.issues.length;
      }
      if (g === "__proto__")
        continue;
      const b = f[g], y = b._zod.optin, k = b._zod.optout, v = b._zod.run({ value: d[g], issues: [] }, h);
      v instanceof Promise ? u.push(v.then((w) => Js(w, c, g, d, y, k))) : Js(v, c, g, d, y, k);
    }
    return i ? Ul(u, d, c, h, o.value, e, p === !0) : u.length ? Promise.all(u).then(() => c) : c;
  };
}), zf = /* @__PURE__ */ L("$ZodObjectJIT", (e, t) => {
  Ef.init(e, t);
  const n = e._zod.parse, s = Cr(() => Bl(t)), o = Ee.memoizer, r = (f) => {
    const p = s.value, m = p.symbolKeys, g = new jd(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: m }), b = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, y = (w, M) => `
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
    g.write("const input = payload.value;");
    const k = /* @__PURE__ */ Object.create(null);
    let v = 0;
    for (const w of p.allKeys)
      k[w] = `key_${v++}`;
    g.write(o ? "const newResult = memo.alloc(inst, payload, {}, ctx);" : "const newResult = {};");
    for (const w of p.allKeys) {
      if (w === "__proto__")
        continue;
      const M = k[w], O = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : ou(w), S = `${O} in input`, T = f[w], _ = T?._zod?.optin, P = _ !== void 0, R = T?._zod?.optout === "optional";
      if (g.write(`const ${M} = ${b(O)};`), P && R) {
        const G = _ === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        g.write(`
        const ${M}_present = ${S};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${y(M, O)}
          }

          if (${G}) {
            newResult[${O}] = ${M}.value;
          }
        }

      `);
      } else P ? (g.write(`
        if (${M}.issues.length) {${y(M, O)}
        }
      `), _ === "defaulted" ? g.write(`newResult[${O}] = ${M}.value;`) : g.write(`
        if (${M}.value !== undefined || ${S}) {
          newResult[${O}] = ${M}.value;
        }
      `)) : g.write(`
        const ${M}_present = ${S};
        if (${M}.issues.length) {${y(M, O)}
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
    return g.write("payload.value = newResult;"), g.write("return payload;"), g.compile();
  };
  let i;
  const a = Xs, l = !Ee.jitless, h = l && iu.value, d = t.catchall;
  let u;
  e._zod.parse = (f, p) => {
    u ?? (u = s.value);
    const m = f.value;
    return a(m) ? l && h && p?.async === !1 && p.jitless !== !0 ? (i || (i = r(t.shape)), f = i(f, p), d ? Ul([], m, f, p, u, e, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: e
    }), f);
  };
});
function ki(e, t, n, s) {
  for (const r of e)
    if (r.issues.length === 0)
      return t.value = r.value, t;
  const o = e.filter((r) => !Ne(r));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: n,
    errors: e.map((r) => r.issues.map((i) => on(i, s, je())))
  }), t);
}
const Of = /* @__PURE__ */ L("$ZodUnion", (e, t) => {
  zt.init(e, t), xt(e, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), xt(e, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), xt(e, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), xt(e, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((r) => r._zod.pattern);
      return new RegExp(`^(${o.map((r) => jr(r.source)).join("|")})$`);
    }
  });
  const n = t.options.length === 1 ? t.options[0]._zod.run : null;
  e._zod.parse = (s, o) => {
    if (n)
      return n(s, o);
    let r = !1;
    const i = [];
    for (const a of t.options) {
      const l = a._zod.run({
        value: s.value,
        issues: []
      }, o);
      if (l instanceof Promise)
        i.push(l), r = !0;
      else {
        if (l.issues.length === 0)
          return l;
        i.push(l);
      }
    }
    return r ? Promise.all(i).then((a) => ki(a, s, e, o)) : ki(i, s, e, o);
  };
}), Tf = /* @__PURE__ */ L("$ZodIntersection", (e, t) => {
  zt.init(e, t), e._zod.parse = (n, s) => {
    const o = n.value, r = t.left._zod.run({ value: o, issues: [] }, s), i = t.right._zod.run({ value: o, issues: [] }, s);
    return r instanceof Promise || i instanceof Promise ? Promise.all([r, i]).then(([l, c]) => $i(n, l, c)) : $i(n, r, i);
  };
});
function ir(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (Dn(e) && Dn(t)) {
    const n = Object.keys(t), s = Object.keys(e).filter((r) => n.indexOf(r) !== -1), o = { ...e, ...t };
    Object.prototype.hasOwnProperty.call(o, "__proto__") && delete o.__proto__;
    for (const r of s) {
      if (r === "__proto__")
        continue;
      const i = ir(e[r], t[r]);
      if (!i.valid)
        return {
          valid: !1,
          mergeErrorPath: [r, ...i.mergeErrorPath]
        };
      o[r] = i.data;
    }
    return { valid: !0, data: o };
  }
  if (Array.isArray(e) && Array.isArray(t)) {
    if (e.length !== t.length)
      return { valid: !1, mergeErrorPath: [] };
    const n = [];
    for (let s = 0; s < e.length; s++) {
      const o = e[s], r = t[s], i = ir(o, r);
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
function $i(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  let o;
  const r = /* @__PURE__ */ new Map(), i = (c, h) => {
    let d;
    if (c.code === "unrecognized_keys" && !c.path?.length)
      o ?? (o = c), d = c.keys;
    else if (c.code === "invalid_key" && c.origin === "record" && c.path?.length === 1) {
      const u = String(c.path[0]);
      r.has(u) || r.set(u, c), d = [u];
    } else
      return !1;
    for (const u of d)
      s.has(u) || s.set(u, {}), s.get(u)[h] = !0;
    return !0;
  };
  for (const c of t.issues)
    i(c, "l") || e.issues.push(c);
  for (const c of n.issues)
    i(c, "r") || e.issues.push(c);
  const a = [...s].filter(([, c]) => c.l && c.r).map(([c]) => c);
  if (a.length) {
    const c = o ? a.filter((h) => o.keys.includes(h)) : [];
    c.length && e.issues.push({ ...o, keys: c });
    for (const h of a)
      !c.includes(h) && r.has(h) && e.issues.push(r.get(h));
  }
  const l = ir(t.value, n.value);
  if (!l.valid) {
    if (Ne(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
  }
  return e.value = l.data, e;
}
const Af = /* @__PURE__ */ L("$ZodRecord", (e, t) => {
  zt.init(e, t);
  const n = Ee.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const r = s.value;
    if (!Dn(r))
      return s.issues.push({
        expected: "record",
        code: "invalid_type",
        input: r,
        inst: e
      }), s;
    const i = [], a = t.keyType._zod.values;
    if (a && !t.partial) {
      s.value = n ? n.alloc(e, s, {}, o) : {};
      const l = /* @__PURE__ */ new Set();
      for (const h of a)
        if (typeof h == "string" || typeof h == "number" || typeof h == "symbol") {
          if (l.add(typeof h == "number" ? h.toString() : h), h === "__proto__")
            continue;
          const d = t.keyType._zod.run({ value: h, issues: [] }, o);
          if (d instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          if (d.issues.length) {
            s.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: d.issues.map((p) => on(p, o, je())),
              input: h,
              path: [h],
              inst: e
            });
            continue;
          }
          const u = d.value;
          if (u === "__proto__")
            continue;
          const f = t.valueType._zod.run({ value: r[h], issues: [] }, o);
          f instanceof Promise ? i.push(f.then((p) => {
            p.issues.length && s.issues.push(...Rn(h, p.issues)), s.value[u] = p.value;
          })) : (f.issues.length && s.issues.push(...Rn(h, f.issues)), s.value[u] = f.value);
        }
      let c;
      for (const h in r)
        if (!l.has(h))
          if (t.mode === "loose") {
            if (h === "__proto__")
              continue;
            s.value[h] = r[h];
          } else
            c = c ?? [], c.push(h);
      c && c.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: r,
        inst: e,
        keys: c,
        continue: !0
      });
    } else {
      s.value = n ? n.alloc(e, s, {}, o) : {};
      let l;
      for (const c of Reflect.ownKeys(r)) {
        if (c === "__proto__" || !Object.prototype.propertyIsEnumerable.call(r, c))
          continue;
        let h = t.keyType._zod.run({ value: c, issues: [] }, o);
        if (h instanceof Promise)
          throw new Error("Async schemas not supported in object keys currently");
        if (typeof c == "string" && Gr.test(c) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(c), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? s.value[c] = r[c] : a ? (l = l ?? [], l.push(c)) : s.issues.push({
            code: "invalid_key",
            origin: "record",
            issues: h.issues.map((p) => on(p, o, je())),
            input: c,
            path: [c],
            inst: e
          });
          continue;
        }
        const u = h.value;
        if (u === "__proto__")
          continue;
        const f = t.valueType._zod.run({ value: r[c], issues: [] }, o);
        f instanceof Promise ? i.push(f.then((p) => {
          p.issues.length && s.issues.push(...Rn(c, p.issues)), s.value[u] = p.value;
        })) : (f.issues.length && s.issues.push(...Rn(c, f.issues)), s.value[u] = f.value);
      }
      l && l.length > 0 && s.issues.push({
        code: "unrecognized_keys",
        input: r,
        inst: e,
        keys: l,
        continue: !0
      });
    }
    return i.length ? Promise.all(i).then(() => s) : s;
  };
}), Pf = /* @__PURE__ */ L("$ZodEnum", (e, t) => {
  zt.init(e, t);
  const n = nr(t.entries), s = new Set(n);
  e._zod.values = s, xt(e, "pattern", (o) => {
    const r = nr(o.def.entries).filter((i) => au.has(typeof i));
    return new RegExp(r.length ? `^(${r.map((i) => Fn(i.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, r) => {
    const i = o.value;
    return s.has(i) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: i,
      inst: e
    }), o;
  };
}), Rf = /* @__PURE__ */ L("$ZodLiteral", (e, t) => {
  zt.init(e, t);
  const n = new Set(t.values);
  e._zod.values = n, xt(e, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((r) => typeof r == "string" ? Fn(r) : r ? Fn(r.toString()) : String(r)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (s, o) => {
    const r = s.value;
    return n.has(r) || s.issues.push({
      code: "invalid_value",
      values: t.values,
      input: r,
      inst: e
    }), s;
  };
}), If = /* @__PURE__ */ L("$ZodTransform", (e, t) => {
  zt.init(e, t), e._zod.optin = "optional", Ee.memoizer?.guard(e), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Pl(e.constructor.name);
    const o = t.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((i) => (n.value = i, n));
    if (o instanceof Promise)
      throw new wn();
    return n.value = o, n;
  };
});
function Mi(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const Vl = /* @__PURE__ */ L("$ZodOptional", (e, t) => {
  zt.init(e, t), xt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", xt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), xt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${jr(s.source)})?$`) : void 0;
  }), e._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return n;
      const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((r) => Mi(n, r)) : Mi(n, o);
    }
    return t.innerType._zod.run(n, s);
  };
}), Cf = /* @__PURE__ */ L("$ZodExactOptional", (e, t) => {
  Vl.init(e, t), xt(e, "values", (n) => n.def.innerType._zod.values), xt(e, "pattern", (n) => n.def.innerType._zod.pattern), e._zod.parse = (n, s) => t.innerType._zod.run(n, s);
}), jf = /* @__PURE__ */ L("$ZodNullable", (e, t) => {
  zt.init(e, t), xt(e, "optin", (n) => n.def.innerType._zod.optin), xt(e, "optout", (n) => n.def.innerType._zod.optout), xt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${jr(s.source)}|null)$`) : void 0;
  }), xt(e, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), e._zod.parse = (n, s) => n.value === null ? n : t.innerType._zod.run(n, s);
}), Lf = /* @__PURE__ */ L("$ZodDefault", (e, t) => {
  zt.init(e, t), e._zod.optin = "defaulted", xt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = t.defaultValue, n;
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => Si(r, t)) : Si(o, t);
  };
});
function Si(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const Nf = /* @__PURE__ */ L("$ZodPrefault", (e, t) => {
  zt.init(e, t), e._zod.optin = "defaulted", xt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = t.defaultValue), t.innerType._zod.run(n, s));
}), Zf = /* @__PURE__ */ L("$ZodNonOptional", (e, t) => {
  zt.init(e, t), xt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (n, s) => {
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => _i(r, e)) : _i(o, e);
  };
});
function _i(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function Ei(e, t, n, s) {
  return t.issues.length ? (e.value = n.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => on(o, s, je()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const Df = /* @__PURE__ */ L("$ZodCatch", (e, t) => {
  zt.init(e, t), xt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), xt(e, "optout", (n) => n.def.innerType._zod.optout), xt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((r) => Ei(n, r, t, s)) : Ei(n, o, t, s);
  };
}), Ff = /* @__PURE__ */ L("$ZodPipe", (e, t) => {
  zt.init(e, t), xt(e, "values", (n) => n.def.in._zod.values), xt(e, "optin", (n) => n.def.in._zod.optin), xt(e, "optout", (n) => n.def.out._zod.optout), xt(e, "propValues", (n) => n.def.in._zod.propValues), e._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const r = t.out._zod.run(n, s);
      return r instanceof Promise ? r.then((i) => ws(i, t.in, s)) : ws(r, t.in, s);
    }
    const o = t.in._zod.run(n, s);
    return o instanceof Promise ? o.then((r) => ws(r, t.out, s)) : ws(o, t.out, s);
  };
});
function ws(e, t, n) {
  return e.issues.some((s) => s.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, n);
}
const Wf = /* @__PURE__ */ L("$ZodReadonly", (e, t) => {
  zt.init(e, t), xt(e, "propValues", (n) => n.def.innerType._zod.propValues), xt(e, "values", (n) => n.def.innerType._zod.values), xt(e, "optin", (n) => n.def.innerType?._zod?.optin), xt(e, "optout", (n) => n.def.innerType?._zod?.optout), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(zi) : zi(o);
  };
});
function zi(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const Gf = /* @__PURE__ */ L("$ZodCustom", (e, t) => {
  de.init(e, t), zt.init(e, t), e._zod.parse = (n, s) => n, e._zod.check = (n) => {
    const s = n.value, o = t.fn(s);
    if (o instanceof Promise)
      return o.then((r) => Oi(r, n, s, e));
    Oi(o, n, s, e);
  };
});
function Oi(e, t, n, s) {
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
    s._zod.def.params && (o.params = s._zod.def.params), t.issues.push(us(o));
  }
}
class Hf extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const ar = "~memo", Ti = [];
function ql(e) {
  return e !== null && typeof e == "object";
}
function Zo(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const Xl = /* @__PURE__ */ new WeakMap(), ss = 0, Ns = 1, is = 2;
function Zs(e, t, n) {
  const s = Xl.get(e);
  if (s !== void 0)
    return s ? is : ss;
  if (t.has(e))
    return is;
  t.add(e);
  let o = ss;
  const r = (h) => {
    if (o !== is && h?._zod) {
      const d = Zs(h, t);
      d > o && (o = d);
    }
  }, i = (h, d) => {
    let u = ss;
    for (const f of Reflect.ownKeys(h)) {
      const p = Object.getOwnPropertyDescriptor(h, f);
      if (!p.enumerable)
        continue;
      const m = p.get ? Ns : p.value?._zod ? Zs(p.value, t) : ss;
      m > u && (u = m);
    }
    return u;
  }, a = (h) => {
    h > o && (o = h);
  }, l = e._zod.def;
  switch (l.type) {
    case "object": {
      const h = kl(l);
      a(h ? i(h) : Ns), r(l.catchall);
      break;
    }
    case "array":
      r(l.element);
      break;
    case "tuple":
      for (const h of l.items)
        r(h);
      r(l.rest);
      break;
    case "record":
    case "map":
      r(l.keyType), r(l.valueType);
      break;
    case "set":
      r(l.valueType);
      break;
    case "union":
      for (const h of l.options)
        r(h);
      break;
    case "intersection":
      r(l.left), r(l.right);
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
      r(l.innerType);
      break;
    case "pipe":
      r(l.in), r(l.out);
      break;
    case "function":
      r(l.input), r(l.output);
      break;
    // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
    case "lazy": {
      const h = l._cachedInner ?? void 0;
      a(h ? Zs(h, t) : Ns);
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
        const d = Object.getOwnPropertyDescriptor(l, h);
        if (!d || d.get)
          continue;
        const u = d.value;
        if (!(!u || typeof u != "object")) {
          if (u._zod)
            r(u);
          else if (Array.isArray(u))
            for (const f of u)
              r(f);
        }
      }
  }
  return t.delete(e), Bf(e, o);
}
function Bf(e, t) {
  return t !== Ns && Xl.set(e, t === is), t;
}
function Uf(e, t) {
  let n = e.buckets.get(t);
  return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
let xs;
const ks = [], Vf = {
  alloc(e, t, n) {
    const s = xs;
    if (!s)
      return n;
    xs = void 0;
    const o = { value: n, issues: null };
    return s.set(t.value, o), ks.push(o), n;
  },
  guard(e) {
    var t;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const n = e._zod.parse, s = (o, r) => {
        if (r.direction !== "backward" && Xf(r, o.value))
          throw new Hf();
        return n(o, r);
      };
      e._zod.parse = s, e._zod.run === n && (e._zod.run = s);
    });
  },
  attach(e) {
    var t;
    let n, s = !1, o, r;
    (t = e._zod).deferred ?? (t.deferred = []), e._zod.deferred.push(() => {
      const i = e._zod.parse, a = (l, c) => {
        if (n === void 0) {
          const b = Zs(e, /* @__PURE__ */ new Set());
          if (b === ss)
            return e._zod.parse = i, e._zod.run === a && (e._zod.run = i), i(l, c);
          b === is || s ? n = !0 : s = !0;
        }
        const h = l.value;
        if (!ql(h))
          return i(l, c);
        let d = c[ar];
        d || (d = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, c[ar] = d);
        let u;
        o === c ? u = r : (u = Uf(d, e), o = c, r = u);
        const f = u.get(h);
        if (f)
          return l.value = f.value, f.issues ? f.issues.length && l.issues.push(...Zo(f.issues)) : (l.memo = !0, d.backEdges ?? (d.backEdges = /* @__PURE__ */ new WeakSet()), d.backEdges.add(f.value)), l;
        xs = u;
        const p = ks.length, m = i(l, c);
        xs = void 0;
        const g = ks.length > p ? ks.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (g && (g.issues = b.issues.length ? Zo(b.issues) : Ti), b)) : (g && (g.issues = m.issues.length ? Zo(m.issues) : Ti), m);
      };
      e._zod.parse = a, e._zod.run === i && (e._zod.run = a);
    });
  }
};
function qf() {
  return Vf;
}
function Xf(e, t) {
  const n = e[ar]?.backEdges;
  return n !== void 0 && ql(t) && n.has(t);
}
const Yf = () => {
  const e = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function t(r) {
    return e[r] ?? null;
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
        const i = o(r.expected), a = vu(r.input), l = o(a, r.input);
        return `Invalid input: expected ${i}, received ${l}`;
      }
      case "invalid_value":
        return r.values.length === 1 ? `Invalid input: expected ${El(r.values[0])}` : `Invalid option: expected one of ${fi(r.values, "|")}`;
      case "too_big": {
        const i = r.exact ? "exactly " : r.inclusive ? "<=" : "<", a = t(r.origin);
        return a ? `Too big: expected ${r.origin ?? "value"} to have ${i}${r.maximum.toString()} ${a.unit ?? "elements"}` : `Too big: expected ${r.origin ?? "value"} to be ${i}${r.maximum.toString()}`;
      }
      case "too_small": {
        const i = r.exact ? "exactly " : r.inclusive ? ">=" : ">", a = t(r.origin);
        return a ? `Too small: expected ${r.origin} to have ${i}${r.minimum.toString()} ${a.unit}` : `Too small: expected ${r.origin} to be ${i}${r.minimum.toString()}`;
      }
      case "invalid_format": {
        const i = r;
        return i.format === "starts_with" ? `Invalid string: must start with "${i.prefix}"` : i.format === "ends_with" ? `Invalid string: must end with "${i.suffix}"` : i.format === "includes" ? `Invalid string: must include "${i.includes}"` : i.format === "regex" ? `Invalid string: must match pattern ${i.pattern}` : `Invalid ${n[i.format] ?? r.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${r.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${r.keys.length > 1 ? "s" : ""}: ${fi(r.keys, ", ")}`;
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
function Kf() {
  return {
    localeError: Yf()
  };
}
var Ai;
class Jf {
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
function Qf() {
  return new Jf();
}
(Ai = globalThis).__zod_globalRegistry ?? (Ai.__zod_globalRegistry = Qf());
const os = globalThis.__zod_globalRegistry;
function Yl(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function tp(e, t) {
  return new e(Yl({ type: "string", ...ot(t) }));
}
// @__NO_SIDE_EFFECTS__
function ep(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function np(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function sp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function op(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v4",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function rp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v6",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ip(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    version: "v7",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function ap(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function lp(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function cp(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function hp(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function up(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function dp(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function fp(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function pp(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function mp(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function gp(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function bp(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function vp(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yp(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wp(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xp(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kp(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function $p(e, t) {
  return new e({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: !1,
    local: !1,
    precision: null,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Mp(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Sp(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _p(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ep(e, t) {
  return new e(Yl({ type: "number", checks: [], ...ot(t) }));
}
// @__NO_SIDE_EFFECTS__
function zp(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Op(e, t) {
  return new e({
    type: "boolean",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Tp(e, t) {
  return new e({
    type: "null",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ap(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Pp(e, t) {
  return new e({
    type: "never",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Pi(e, t) {
  return new Cl({
    check: "less_than",
    ...ot(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Do(e, t) {
  return new Cl({
    check: "less_than",
    ...ot(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ri(e, t) {
  return new jl({
    check: "greater_than",
    ...ot(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Fo(e, t) {
  return new jl({
    check: "greater_than",
    ...ot(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ii(e, t) {
  return new Md({
    check: "multiple_of",
    ...ot(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function Kl(e, t) {
  return new _d({
    check: "max_length",
    ...ot(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Qs(e, t) {
  return new Ed({
    check: "min_length",
    ...ot(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Jl(e, t) {
  return new zd({
    check: "length_equals",
    ...ot(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function Rp(e, t) {
  return new Od({
    check: "string_format",
    format: "regex",
    ...ot(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function Ip(e) {
  return new Td({
    check: "string_format",
    format: "lowercase",
    ...ot(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Cp(e) {
  return new Ad({
    check: "string_format",
    format: "uppercase",
    ...ot(e)
  });
}
// @__NO_SIDE_EFFECTS__
function jp(e, t) {
  return new Pd({
    check: "string_format",
    format: "includes",
    ...ot(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function Lp(e, t) {
  return new Rd({
    check: "string_format",
    format: "starts_with",
    ...ot(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Np(e, t) {
  return new Id({
    check: "string_format",
    format: "ends_with",
    ...ot(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Un(e) {
  return new Cd({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function Zp(e) {
  return /* @__PURE__ */ Un((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function Dp() {
  return /* @__PURE__ */ Un((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function Fp() {
  return /* @__PURE__ */ Un((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Wp() {
  return /* @__PURE__ */ Un((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Gp() {
  return /* @__PURE__ */ Un((e) => ru(e));
}
// @__NO_SIDE_EFFECTS__
function Hp(e, t, n) {
  return new e({
    type: "array",
    element: t,
    // get element() {
    //   return element;
    // },
    ...ot(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Bp(e, t, n) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...ot(n)
  });
}
// @__NO_SIDE_EFFECTS__
function Up(e, t) {
  const n = /* @__PURE__ */ Vp((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(us(o, s.value, n._zod.def));
    else {
      const r = o;
      r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = s.value), r.inst ?? (r.inst = n), r.continue ?? (r.continue = !n._zod.def.abort), s.issues.push(us(r));
    }
  }, e(s.value, s)), t);
  return n;
}
// @__NO_SIDE_EFFECTS__
function Vp(e, t) {
  const n = new de({
    check: "custom",
    ...ot(t)
  });
  return n._zod.check = e, n;
}
function as(e, ...t) {
  for (const n of t)
    for (const s of Reflect.ownKeys(n))
      Object.prototype.propertyIsEnumerable.call(n, s) && hn(e, s, n[s]);
  return e;
}
function Ql(e) {
  let t = e?.target ?? "draft-2020-12";
  return t === "draft-4" && (t = "draft-04"), t === "draft-7" && (t = "draft-07"), {
    processors: e.processors ?? {},
    metadataRegistry: e?.metadata ?? os,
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
function an(e, t, n, s, o) {
  const r = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: s.path, message: o }) : t.unrepresentable;
  if (r === "any")
    return !1;
  if (r === void 0 || r === "throw")
    throw new Error(o);
  return Object.assign(n, r), !0;
}
function Wt(e, t, n = { path: [], schemaPath: [] }) {
  var s;
  const o = e._zod.def, r = t.seen.get(e);
  if (r)
    return r.count++, n.schemaPath.includes(e) && (r.cycle = n.path), r.schema;
  const i = { schema: {}, count: 1, cycle: void 0, path: n.path };
  t.seen.set(e, i), t.sharedDefsExtractedFor = void 0, t.sharedEmitDoneFor = void 0;
  const a = e._zod.toJSONSchema?.();
  if (a)
    i.schema = a;
  else {
    const h = {
      ...n,
      schemaPath: [...n.schemaPath, e],
      path: n.path
    };
    if (e._zod.processJSONSchema)
      e._zod.processJSONSchema(t, i.schema, h);
    else {
      const u = i.schema, f = t.processors[o.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      f(e, t, u, h);
    }
    const d = e._zod.parent;
    d && (i.ref || (i.ref = d), Wt(d, t, h), t.seen.get(d).isParent = !0);
  }
  const l = t.metadataRegistry.get(e);
  return l && as(i.schema, l), t.io === "input" && le(e) && (delete i.schema.examples, delete i.schema.default), t.io === "input" && "_prefault" in i.schema && ((s = i.schema).default ?? (s.default = i.schema._prefault)), delete i.schema._prefault, t.seen.get(e).schema;
}
function Ci(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function tc(e, t) {
  const n = e.seen.get(t);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (e.external && e.sharedDefsExtractedFor === e.external)
    return;
  const s = /* @__PURE__ */ new Map();
  for (const i of e.seen.entries()) {
    const a = e.metadataRegistry.get(i[0])?.id;
    if (a) {
      const l = s.get(a);
      if (l && l !== i[0])
        throw new Error(`Duplicate schema id "${a}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      s.set(a, i[0]);
    }
  }
  const o = (i) => {
    const a = e.target === "draft-2020-12" ? "$defs" : "definitions";
    if (e.external) {
      const d = e.external.registry.get(i[0])?.id, u = e.external.uri ?? ((p) => p);
      if (d)
        return { ref: u(d) };
      const f = i[1].defId ?? i[1].schema.id ?? `schema${e.counter++}`;
      return i[1].defId = f, { defId: f, ref: `${u("__shared")}#/${a}/${Ci(f)}` };
    }
    const l = "#", c = `${l}/${a}/`;
    if (i[1] === n && !i[1].schema.id)
      return { ref: l };
    const h = i[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: c + Ci(h) };
  }, r = (i) => {
    if (i[1].schema.$ref)
      return;
    const a = i[1], { ref: l, defId: c } = o(i);
    a.def = { ...a.schema }, c && (a.defId = c);
    const h = a.schema;
    for (const d in h)
      delete h[d];
    h.$ref = l;
  };
  if (e.cycles === "throw")
    for (const i of e.seen.entries()) {
      const a = i[1];
      if (a.cycle)
        throw new Error(`Cycle detected: #/${a.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
    }
  for (const i of e.seen.entries()) {
    const a = i[1];
    if (t === i[0]) {
      r(i);
      continue;
    }
    if (e.external) {
      const c = e.external.registry.get(i[0])?.id;
      if (t !== i[0] && c) {
        r(i);
        continue;
      }
    }
    if (e.metadataRegistry.get(i[0])?.id) {
      r(i);
      continue;
    }
    if (a.cycle) {
      r(i);
      continue;
    }
    a.count > 1 && e.reused === "ref" && r(i);
  }
  e.external && (e.sharedDefsExtractedFor = e.external);
}
function ec(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const n = [];
  for (const s of t) {
    if (!s || typeof s != "object")
      return;
    ec(s);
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
  delete e.anyOf, e.type = n.length === 1 ? n[0] : n;
}
const nc = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), ji = ["oneOf", "anyOf"];
function Li(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function lr(e) {
  const t = [];
  for (const r of e) {
    if (typeof r != "object" || r.type !== "object")
      return null;
    for (const i in r)
      if (!nc.has(i))
        return null;
    t.push(r);
  }
  const n = {}, s = /* @__PURE__ */ new Set();
  for (const r of t) {
    for (const i in r.properties) {
      if (Object.prototype.hasOwnProperty.call(n, i))
        continue;
      const a = [];
      for (const c of t) {
        const h = c.properties?.[i] ?? Li(c);
        h != null && (a.some((d) => JSON.stringify(d) === JSON.stringify(h)) || a.push(h));
      }
      const l = a.length === 1 ? a[0] : lr(a) ?? { allOf: a };
      hn(n, i, l);
    }
    for (const i of r.required ?? [])
      s.add(i);
  }
  const o = { type: "object", properties: n };
  if (s.size && (o.required = [...s]), t.every((r) => r.additionalProperties === !1))
    o.additionalProperties = !1;
  else {
    const r = [];
    for (const i of t) {
      const a = Li(i);
      a && !r.some((l) => JSON.stringify(l) === JSON.stringify(a)) && r.push(a);
    }
    r.length === 1 ? o.additionalProperties = r[0] : r.length > 1 && (o.additionalProperties = { allOf: r });
  }
  return o;
}
function qp(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of nc)
    if (o in e)
      return;
  const n = t.filter((o) => ji.some((r) => Array.isArray(o[r])));
  let s = null;
  if (!n.length)
    s = lr(t);
  else {
    const o = n[0], r = ji.find((l) => Array.isArray(o[l]));
    if (Object.keys(o).length !== 1)
      return;
    const i = t.filter((l) => l !== o), a = o[r].map((l) => lr([...i, l]));
    if (a.some((l) => !l))
      return;
    s = { [r]: a };
  }
  s && (delete e.allOf, as(e, s));
}
function sc(e, t) {
  const n = e.seen.get(t);
  if (!n)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const s = (a) => {
    const l = e.seen.get(a);
    if (l.ref === null)
      return;
    const c = l.def ?? l.schema, h = { ...c }, d = l.ref;
    if (l.ref = null, d) {
      s(d);
      const f = e.seen.get(d), p = f.schema;
      if (p.$ref && (e.target === "draft-07" || e.target === "draft-04" || e.target === "openapi-3.0") ? (c.allOf = c.allOf ?? [], c.allOf.push(p)) : as(c, p), as(c, h), a._zod.parent === d)
        for (const g in c)
          g === "$ref" || g === "allOf" || g in h || delete c[g];
      if (p.$ref && f.def)
        for (const g in c)
          g === "$ref" || g === "allOf" || g in f.def && JSON.stringify(c[g]) === JSON.stringify(f.def[g]) && delete c[g];
    }
    const u = a._zod.parent;
    if (u && u !== d) {
      s(u);
      const f = e.seen.get(u);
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
        ec(a[1].def ?? a[1].schema);
    for (const a of e.deferred)
      a();
    if (e.intersections.length) {
      const a = /* @__PURE__ */ new Map();
      for (const l of e.seen.values())
        for (const c of [l.schema, l.def]) {
          const h = c?.allOf;
          if (!Array.isArray(h))
            continue;
          const d = a.get(h);
          d ? d.push(c) : a.set(h, [c]);
        }
      for (const l of e.intersections)
        for (const c of a.get(l) ?? [])
          qp(c);
    }
  }
  const o = {};
  if (e.target === "draft-2020-12" ? o.$schema = "https://json-schema.org/draft/2020-12/schema" : e.target === "draft-07" ? o.$schema = "http://json-schema.org/draft-07/schema#" : e.target === "draft-04" ? o.$schema = "http://json-schema.org/draft-04/schema#" : e.target, e.external?.uri) {
    const a = e.external.registry.get(t)?.id;
    if (!a)
      throw new Error("Schema is missing an `id` property");
    o.$id = e.external.uri(a);
  }
  as(o, n.defId ? n.schema : n.def ?? n.schema);
  const r = e.metadataRegistry.get(t)?.id;
  r !== void 0 && o.id === r && delete o.id;
  const i = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const l = a[1];
      l.def && l.defId && (l.def.id === l.defId && delete l.def.id, hn(i, l.defId, l.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(i).length > 0 && (e.target === "draft-2020-12" ? o.$defs = i : o.definitions = i);
  try {
    const a = JSON.parse(JSON.stringify(o));
    return Object.defineProperty(a, "~standard", {
      value: {
        ...t["~standard"],
        jsonSchema: {
          input: to(t, "input", e.processors),
          output: to(t, "output", e.processors)
        }
      },
      enumerable: !1,
      writable: !1
    }), a;
  } catch {
    throw new Error("Error converting schema to JSON.");
  }
}
function le(e, t) {
  const n = t ?? { seen: /* @__PURE__ */ new Set() };
  if (n.seen.has(e))
    return !1;
  n.seen.add(e);
  const s = e._zod.def;
  if (s.type === "transform")
    return !0;
  if (s.type === "array")
    return le(s.element, n);
  if (s.type === "set")
    return le(s.valueType, n);
  if (s.type === "lazy")
    return le(s.getter(), n);
  if (s.type === "promise" || s.type === "optional" || s.type === "nonoptional" || s.type === "nullable" || s.type === "readonly" || s.type === "default" || s.type === "prefault" || s.type === "catch")
    return le(s.innerType, n);
  if (s.type === "intersection")
    return le(s.left, n) || le(s.right, n);
  if (s.type === "record" || s.type === "map")
    return le(s.keyType, n) || le(s.valueType, n);
  if (s.type === "pipe")
    return e._zod.traits.has("$ZodCodec") ? !0 : le(s.in, n) || le(s.out, n);
  if (s.type === "object") {
    for (const o in s.shape)
      if (le(s.shape[o], n))
        return !0;
    return !1;
  }
  if (s.type === "union") {
    for (const o of s.options)
      if (le(o, n))
        return !0;
    return !1;
  }
  if (s.type === "tuple") {
    for (const o of s.items)
      if (le(o, n))
        return !0;
    return !!(s.rest && le(s.rest, n));
  }
  return !1;
}
const Xp = (e, t = {}) => (n) => {
  const s = Ql({ ...n, processors: t });
  return Wt(e, s), tc(s, e), sc(s, e);
}, to = (e, t, n = {}) => (s) => {
  const { libraryOptions: o, target: r } = s ?? {}, i = Ql({ ...o ?? {}, target: r, io: t, processors: n });
  return Wt(e, i), tc(i, e), sc(i, e);
}, Wn = (e, t, n) => {
  (e[t] === void 0 || n > e[t]) && (e[t] = n);
}, Gn = (e, t, n) => {
  (e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Ni = (e, t) => {
  Wn(e, "minimum", t), Gn(e, "maximum", t);
}, oc = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, rc = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, ic = (e, t) => {
  e.mime = e.mime ? e.mime.filter((n) => t.includes(n)) : [...t];
}, ac = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Zi = (e, t) => Wn(e, "minimum", t.minimum), Di = (e, t) => Gn(e, "maximum", t.maximum), Fi = (e) => (t, n) => {
  ac(t, n.format);
  const [s, o] = e[n.format];
  Wn(t, "minimum", s), Gn(t, "maximum", o);
}, Yp = {
  greater_than: (e, t) => Wn(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => Gn(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => oc(e, t.value),
  number_format: Fi(zl),
  bigint_format: Fi(cu),
  min_length: Zi,
  max_length: Di,
  length_equals: (e, t) => Ni(e, t.length),
  min_size: Zi,
  max_size: Di,
  size_equals: (e, t) => Ni(e, t.size),
  string_format: (e, t) => {
    ac(e, t.format), t.pattern && rc(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => ic(e, t.mime)
};
function _e(e) {
  const t = {}, n = e._zod.def, s = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
  for (const r of s)
    Yp[r._zod.def.check]?.(t, r._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && Wn(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Wn(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Gn(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Gn(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && oc(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && ic(t, o.mime);
  for (const r of o.patterns ?? [])
    rc(t, r);
  return t;
}
const Kp = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, Jp = /* @__PURE__ */ new Map([
  [Gl, hd],
  [Ur, ud]
]), lc = (e) => Jp.get(e) ?? e, Qp = (e, t, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: r, maximum: i, format: a, patterns: l, contentEncoding: c, laxFormat: h } = _e(e);
  if (typeof r == "number" && (o.minLength = r), typeof i == "number" && (o.maxLength = i), a && (o.format = Kp[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), c && (o.contentEncoding = c), l && l.size > 0) {
    const d = [...l].map(lc);
    d.length === 1 ? o.pattern = d[0].source : d.length > 1 && (o.allOf = [
      ...d.map((u) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: u.source
      }))
    ]);
  }
}, tm = (e, t, n, s) => {
  const o = n, { minimum: r, maximum: i, multipleOf: a, exclusiveMaximum: l, exclusiveMinimum: c, isInt: h } = _e(e);
  o.type = h ? "integer" : "number";
  const d = typeof c == "number" && c >= (r ?? Number.NEGATIVE_INFINITY), u = typeof l == "number" && l <= (i ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (d ? f ? (o.minimum = c, o.exclusiveMinimum = !0) : o.exclusiveMinimum = c : typeof r == "number" && (o.minimum = r), u ? f ? (o.maximum = l, o.exclusiveMaximum = !0) : o.exclusiveMaximum = l : typeof i == "number" && (o.maximum = i), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : an(e, t, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...g] = p;
    m !== void 0 && (o.multipleOf = m), g.length && (o.allOf = [...o.allOf ?? [], ...g.map((b) => ({ multipleOf: b }))]);
  }
}, em = (e, t, n, s) => {
  n.type = "boolean";
}, nm = (e, t, n, s) => {
  t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, sm = (e, t, n, s) => {
  n.not = {};
}, om = (e, t, n, s) => {
}, rm = (e, t, n, s) => {
  const o = e._zod.def, r = nr(o.entries);
  if (r.length === 0) {
    n.not = {};
    return;
  }
  r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), n.enum = r;
}, im = (e, t, n, s) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const r = [];
  for (const i of o.values)
    if (i === void 0) {
      if (an(e, t, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof i == "bigint") {
      if (an(e, t, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      r.push(Number(i));
    } else
      r.push(i);
  if (r.length !== 0) if (r.length === 1) {
    const i = r[0];
    n.type = i === null ? "null" : typeof i, t.target === "draft-04" || t.target === "openapi-3.0" ? n.enum = [i] : n.const = i;
  } else
    r.every((i) => typeof i == "number") && (n.type = "number"), r.every((i) => typeof i == "string") && (n.type = "string"), r.every((i) => typeof i == "boolean") && (n.type = "boolean"), r.every((i) => i === null) && (n.type = "null"), n.enum = r;
}, am = (e, t, n, s) => {
  an(e, t, n, s, "Custom types cannot be represented in JSON Schema");
}, lm = (e, t, n, s) => {
  an(e, t, n, s, "Transforms cannot be represented in JSON Schema");
}, cm = (e, t, n, s) => {
  const o = n, r = e._zod.def, { minimum: i, maximum: a } = _e(e);
  typeof i == "number" && (o.minItems = i), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Wt(r.element, t, {
    ...s,
    path: [...s.path, "items"]
  });
};
function eo(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? eo(t.out) : t.type === "catch" ? eo(t.innerType) : e._zod.optin;
}
const hm = (e, t, n, s) => {
  const o = n, r = e._zod.def, i = r.shape;
  if (Object.getOwnPropertySymbols(i).length && an(e, t, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const c in i)
    hn(o.properties, c, Wt(i[c], t, {
      ...s,
      path: [...s.path, "properties", c]
    }));
  const l = [];
  for (const c of Object.keys(i)) {
    const h = r.shape[c];
    (t.io === "input" ? eo(h) === void 0 : h._zod.optout === void 0) && l.push(c);
  }
  l.length > 0 && (o.required = l), r.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : r.catchall ? r.catchall && (o.additionalProperties = Wt(r.catchall, t, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, um = (e, t, n, s) => {
  const o = e._zod.def, r = o.inclusive === !1, i = o.options.map((a, l) => Wt(a, t, {
    ...s,
    path: [...s.path, r ? "oneOf" : "anyOf", l]
  }));
  r ? n.oneOf = i : n.anyOf = i;
}, dm = (e, t, n, s) => {
  const o = e._zod.def, r = Wt(o.left, t, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), i = Wt(o.right, t, {
    ...s,
    path: [...s.path, "allOf", 1]
  }), a = (c) => "allOf" in c && Object.keys(c).length === 1, l = [
    ...a(r) ? r.allOf : [r],
    ...a(i) ? i.allOf : [i]
  ];
  n.allOf = l, t.intersections.push(l);
};
function cr(e, t, n) {
  if (t.$ref) {
    if (n.has(t))
      return t;
    n.add(t);
    const p = e.get(t)?.def;
    if (!p)
      return t;
    const m = cr(e, p, n);
    return m === p ? t : m;
  }
  for (const p of ["anyOf", "oneOf"]) {
    const m = t[p];
    if (!Array.isArray(m))
      continue;
    const g = m.map((b) => cr(e, b, n));
    g.some((b, y) => b !== m[y]) && (t = { ...t, [p]: g });
  }
  const s = Array.isArray(t.type) ? t.type : [t.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), r = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !r?.some((p) => typeof p == "number"))
    return t;
  const { minimum: i, maximum: a, exclusiveMinimum: l, exclusiveMaximum: c, multipleOf: h, format: d, id: u, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", r || (f.pattern = (s.includes("number") ? Gr : yd).source)), f;
}
const hr = /* @__PURE__ */ new WeakMap();
function fm(e) {
  const t = /* @__PURE__ */ new Map();
  for (const s of e.seen.values())
    s.def && !t.has(s.schema) && t.set(s.schema, s);
  const n = /* @__PURE__ */ new Map();
  for (const s of hr.get(e) ?? []) {
    const o = e.seen.get(s), r = (o?.def ?? o?.schema)?.propertyNames;
    if (!r || r === !0 || n.has(r))
      continue;
    const i = cr(t, r, /* @__PURE__ */ new Set());
    i !== r && n.set(r, i);
  }
  if (n.size)
    for (const s of e.seen.values())
      for (const o of [s.schema, s.def]) {
        const r = o && n.get(o.propertyNames);
        r && (o.propertyNames = r);
      }
}
const pm = (e, t, n, s) => {
  const o = n, r = e._zod.def;
  o.type = "object";
  const i = r.keyType, a = _e(i).patterns;
  if (r.mode === "loose" && a && a.size > 0) {
    const h = Wt(r.valueType, t, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const d of a)
      hn(o.patternProperties, lc(d).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = Wt(r.keyType, t, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = hr.get(t);
      h || (h = [], hr.set(t, h), t.deferred.push(() => fm(t))), h.push(e);
    }
    o.additionalProperties = Wt(r.valueType, t, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const l = i._zod.values, c = t.io === "input" && eo(r.valueType) !== void 0;
  if (l && !r.partial && !c) {
    const h = [...l].filter((d) => typeof d == "string" || typeof d == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, mm = (e, t, n, s) => {
  const o = e._zod.def, r = Wt(o.innerType, t, s), i = t.seen.get(e);
  t.target === "openapi-3.0" ? (i.ref = o.innerType, n.nullable = !0) : n.anyOf = [r, { type: "null" }];
}, gm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const r = t.seen.get(e);
  r.ref = o.innerType;
}, Vr = /* @__PURE__ */ Symbol();
function cc(e, t, n, s, o) {
  let r = !1;
  const i = JSON.stringify(e, (a, l) => typeof l != "bigint" ? l : (r = !0, null));
  return r ? (an(t, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), Vr) : JSON.parse(i);
}
const bm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const r = t.seen.get(e);
  r.ref = o.innerType;
  const i = cc(o.defaultValue, e, t, n, s);
  i !== Vr && (n.default = i);
}, vm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const r = t.seen.get(e);
  if (r.ref = o.innerType, t.io !== "input")
    return;
  const i = cc(o.defaultValue, e, t, n, s);
  i !== Vr && (n._prefault = i);
}, ym = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const r = t.seen.get(e);
  r.ref = o.innerType;
  let i;
  try {
    i = o.catchValue(void 0);
  } catch {
    an(e, t, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = i;
}, wm = (e, t, n, s) => {
  const o = e._zod.def, r = o.in._zod.traits.has("$ZodTransform"), i = t.io === "input" ? r ? o.out : o.in : o.out;
  Wt(i, t, s);
  const a = t.seen.get(e);
  a.ref = i;
}, xm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const r = t.seen.get(e);
  r.ref = o.innerType, n.readOnly = !0;
}, hc = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const r = t.seen.get(e);
  r.ref = o.innerType;
}, Wi = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function $s(e, t, n) {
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
const km = (e, t) => {
  Au.init(e, t), e.name = "ZodError";
  const n = Object.getPrototypeOf(e);
  Wi.has(n) || (Wi.add(n), $s(n, "format", (s) => (o) => Iu(s, o)), $s(n, "flatten", (s) => (o) => Ru(s, o)), $s(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, sr, 2);
  }), $s(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, sr, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, $e = /* @__PURE__ */ L("ZodError", km, void 0, {
  Parent: Error
}), $m = /* @__PURE__ */ Zr($e), Mm = /* @__PURE__ */ Dr($e), Sm = /* @__PURE__ */ Fr($e), _m = /* @__PURE__ */ Wr($e), Em = /* @__PURE__ */ Du($e), zm = /* @__PURE__ */ Fu($e), Om = /* @__PURE__ */ Wu($e), Tm = /* @__PURE__ */ Gu($e), Am = /* @__PURE__ */ Hu($e), Pm = /* @__PURE__ */ Bu($e), Rm = /* @__PURE__ */ Uu($e), Im = /* @__PURE__ */ Vu($e);
function Cm() {
  Ee.localeError || je(Kf());
}
function Mo() {
  Ee.memoizer || je({ memoizer: qf() });
}
const Tt = /* @__PURE__ */ L("ZodType", (e, t) => (Cm(), zt.init(e, t), e.def = t, e.type = t.type, e), {
  check(...e) {
    const t = this.def;
    return this.clone(pe(t, {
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
    return un(this, e, t);
  },
  brand() {
    return this;
  },
  register(e, t) {
    return e.add(this, t), this;
  },
  refine(e, t) {
    return this.check(Ag(e, t));
  },
  superRefine(e, t) {
    return this.check(Pg(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ Un(e));
  },
  optional() {
    return Ui(this);
  },
  exactOptional() {
    return vg(this);
  },
  nullable() {
    return Vi(this);
  },
  nullish() {
    return Ui(Vi(this));
  },
  nonoptional(e) {
    return Mg(this, e);
  },
  array() {
    return St(this);
  },
  or(e) {
    return So([this, e]);
  },
  and(e) {
    return pg(this, e);
  },
  transform(e) {
    return qi(this, bg(e));
  },
  default(e) {
    return xg(this, e);
  },
  prefault(e) {
    return $g(this, e);
  },
  catch(e) {
    return _g(this, e);
  },
  pipe(e) {
    return qi(this, e);
  },
  readonly() {
    return Og(this);
  },
  describe(e) {
    const t = this.clone();
    return os.add(t, { description: e }), t;
  },
  meta(...e) {
    if (e.length === 0)
      return os.get(this);
    const t = this.clone();
    return os.add(t, e[0]), t;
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
    return Tl(this, "~standard", {
      ...Nl(this),
      jsonSchema: {
        input: to(this, "input"),
        output: to(this, "output")
      }
    });
  },
  set "~standard"(e) {
    rn(this, "~standard", e);
  },
  parse: function e(t, n) {
    return $m(this, t, n, { callee: e });
  },
  parseAsync: async function e(t, n) {
    return await Mm(this, t, n, { callee: e });
  },
  safeParse(e, t) {
    return Sm(this, e, t);
  },
  async safeParseAsync(e, t) {
    return _m(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    rn(this, "spa", e);
  },
  validate(e, t) {
    return Lu(this, e, t);
  },
  validateAsync(e, t) {
    return Zu(this, e, t);
  },
  encode: function e(t, n) {
    return Em(this, t, n, { callee: e });
  },
  decode: function e(t, n) {
    return zm(this, t, n, { callee: e });
  },
  encodeAsync: async function e(t, n) {
    return await Om(this, t, n, { callee: e });
  },
  decodeAsync: async function e(t, n) {
    return await Tm(this, t, n, { callee: e });
  },
  safeEncode(e, t) {
    return Am(this, e, t);
  },
  safeDecode(e, t) {
    return Pm(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return Rm(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return Im(this, e, t);
  },
  toJSONSchema(e) {
    return Xp(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return os.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), uc = /* @__PURE__ */ L(
  "_ZodString",
  (e, t) => {
    Br.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Qp(e, n, s);
  },
  /* @__PURE__ */ Al({
    format: (e) => _e(e).format ?? null,
    minLength: (e) => _e(e).minimum ?? null,
    maxLength: (e) => _e(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ Rp(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ jp(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ Lp(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ Np(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ Qs(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ Kl(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ Jl(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ Qs(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ Ip(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ Cp(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ Dp());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ Zp(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Fp());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Wp());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Gp());
    }
  })
), jm = /* @__PURE__ */ L("ZodString", (e, t) => {
  Br.init(e, t), uc.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ ep(Fm, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ ap(Gm, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ kp(og, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ lp(Hm, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ np(Wm, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ sp(Ms, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ op(Ms, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ rp(Ms, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ ip(Ms, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ cp(Bm, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ hp(Um, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ up(Vm, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ dp(qm, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ yp(eg, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ wp(ng, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ fp(Xm, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ pp(Ym, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ mp(Km, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ gp(Jm, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ bp(Qm, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ vp(tg, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ xp(sg, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ $p(Lm, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ Mp(Nm, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ Sp(Zm, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ _p(Dm, e));
  }
});
function Ut(e) {
  return /* @__PURE__ */ tp(jm, e);
}
const Rt = /* @__PURE__ */ L("ZodStringFormat", (e, t) => {
  Ot.init(e, t), uc.init(e, t);
}), Lm = /* @__PURE__ */ L("ZodISODateTime", (e, t) => {
  ef.init(e, t), Rt.init(e, t);
}), Nm = /* @__PURE__ */ L("ZodISODate", (e, t) => {
  nf.init(e, t), Rt.init(e, t);
}), Zm = /* @__PURE__ */ L("ZodISOTime", (e, t) => {
  sf.init(e, t), Rt.init(e, t);
}), Dm = /* @__PURE__ */ L("ZodISODuration", (e, t) => {
  of.init(e, t), Rt.init(e, t);
}), Fm = /* @__PURE__ */ L("ZodEmail", (e, t) => {
  Fd.init(e, t), Rt.init(e, t);
}), Wm = /* @__PURE__ */ L("ZodGUID", (e, t) => {
  Zd.init(e, t), Rt.init(e, t);
}), Ms = /* @__PURE__ */ L("ZodUUID", (e, t) => {
  Dd.init(e, t), Rt.init(e, t);
}), Gm = /* @__PURE__ */ L("ZodURL", (e, t) => {
  Vd.init(e, t), Rt.init(e, t);
}), Hm = /* @__PURE__ */ L("ZodEmoji", (e, t) => {
  qd.init(e, t), Rt.init(e, t);
}), Bm = /* @__PURE__ */ L("ZodNanoID", (e, t) => {
  Xd.init(e, t), Rt.init(e, t);
}), Um = /* @__PURE__ */ L("ZodCUID", (e, t) => {
  Yd.init(e, t), Rt.init(e, t);
}), Vm = /* @__PURE__ */ L("ZodCUID2", (e, t) => {
  Kd.init(e, t), Rt.init(e, t);
}), qm = /* @__PURE__ */ L("ZodULID", (e, t) => {
  Jd.init(e, t), Rt.init(e, t);
}), Xm = /* @__PURE__ */ L("ZodXID", (e, t) => {
  Qd.init(e, t), Rt.init(e, t);
}), Ym = /* @__PURE__ */ L("ZodKSUID", (e, t) => {
  tf.init(e, t), Rt.init(e, t);
}), Km = /* @__PURE__ */ L("ZodIPv4", (e, t) => {
  rf.init(e, t), Rt.init(e, t);
}), Jm = /* @__PURE__ */ L("ZodIPv6", (e, t) => {
  lf.init(e, t), Rt.init(e, t);
}), Qm = /* @__PURE__ */ L("ZodCIDRv4", (e, t) => {
  cf.init(e, t), Rt.init(e, t);
}), tg = /* @__PURE__ */ L("ZodCIDRv6", (e, t) => {
  uf.init(e, t), Rt.init(e, t);
}), eg = /* @__PURE__ */ L("ZodBase64", (e, t) => {
  df.init(e, t), Rt.init(e, t);
}), ng = /* @__PURE__ */ L("ZodBase64URL", (e, t) => {
  pf.init(e, t), Rt.init(e, t);
}), sg = /* @__PURE__ */ L("ZodE164", (e, t) => {
  mf.init(e, t), Rt.init(e, t);
}), og = /* @__PURE__ */ L("ZodJWT", (e, t) => {
  bf.init(e, t), Rt.init(e, t);
}), dc = /* @__PURE__ */ L(
  "ZodNumber",
  (e, t) => {
    Hl.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => tm(e, n, s, o), e.isFinite = !0;
  },
  /* @__PURE__ */ Al({
    minValue: (e) => {
      const { minimum: t, exclusiveMinimum: n } = _e(e);
      return Math.max(t ?? Number.NEGATIVE_INFINITY, n ?? Number.NEGATIVE_INFINITY);
    },
    maxValue: (e) => {
      const { maximum: t, exclusiveMaximum: n } = _e(e);
      return Math.min(t ?? Number.POSITIVE_INFINITY, n ?? Number.POSITIVE_INFINITY);
    },
    isInt: (e) => {
      const { isInt: t, multipleOf: n } = _e(e);
      return !!t || !!n?.some(Number.isSafeInteger);
    },
    format: (e) => _e(e).format ?? null
  }, {
    gt(e, t) {
      return this.check(/* @__PURE__ */ Ri(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ Fo(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ Fo(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ Pi(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ Do(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ Do(e, t));
    },
    int(e) {
      return this.check(Gi(e));
    },
    safe(e) {
      return this.check(Gi(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ Ri(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ Fo(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ Pi(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ Do(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ Ii(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ Ii(e, t));
    },
    finite() {
      return this;
    }
  })
);
function qr(e) {
  return /* @__PURE__ */ Ep(dc, e);
}
const rg = /* @__PURE__ */ L("ZodNumberFormat", (e, t) => {
  vf.init(e, t), dc.init(e, t);
});
function Gi(e) {
  return /* @__PURE__ */ zp(rg, e);
}
const ig = /* @__PURE__ */ L("ZodBoolean", (e, t) => {
  yf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => em(e, n, s);
});
function En(e) {
  return /* @__PURE__ */ Op(ig, e);
}
const ag = /* @__PURE__ */ L("ZodNull", (e, t) => {
  wf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => nm(e, n, s);
});
function lg(e) {
  return /* @__PURE__ */ Tp(ag, e);
}
const cg = /* @__PURE__ */ L("ZodUnknown", (e, t) => {
  xf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => om();
});
function ds() {
  return /* @__PURE__ */ Ap(cg);
}
const hg = /* @__PURE__ */ L("ZodNever", (e, t) => {
  kf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => sm(e, n, s);
});
function fc(e) {
  return /* @__PURE__ */ Pp(hg, e);
}
const ug = /* @__PURE__ */ L("ZodArray", (e, t) => {
  Mo(), Sf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => cm(e, n, s, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ Qs(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ Qs(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ Kl(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ Jl(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function St(e, t) {
  return /* @__PURE__ */ Hp(ug, e, t);
}
const pc = /* @__PURE__ */ L("ZodObject", (e, t) => {
  Mo(), zf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hm(e, n, s, o), $u(e, "shape", (n) => n._zod.def.shape, !1);
}, {
  keyof() {
    return Me(Object.keys(this._zod.def.shape));
  },
  catchall(e) {
    return this.clone(pe(this._zod.def, { catchall: e }));
  },
  passthrough() {
    return this.clone(pe(this._zod.def, { catchall: ds() }));
  },
  loose() {
    return this.clone(pe(this._zod.def, { catchall: ds() }));
  },
  strict() {
    return this.clone(pe(this._zod.def, { catchall: fc() }));
  },
  strip() {
    return this.clone(pe(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return du(this, e);
  },
  safeExtend(e) {
    return fu(this, e);
  },
  merge(e) {
    return pu(this, e);
  },
  pick(e) {
    return hu(this, e);
  },
  omit(e) {
    return uu(this, e);
  },
  partial(...e) {
    return pi(mc, this, e[0]);
  },
  exactPartial(...e) {
    return pi(gc, this, e[0], "exactPartial");
  },
  required(...e) {
    return mu(bc, this, e[0]);
  }
});
function Lt(e, t) {
  return new pc({
    type: "object",
    shape: e,
    catchall: fc(),
    ...ot(t)
  });
}
function Hi(e, t) {
  return new pc({
    type: "object",
    shape: e,
    catchall: ds(),
    ...ot(t)
  });
}
const dg = /* @__PURE__ */ L("ZodUnion", (e, t) => {
  Of.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => um(e, n, s, o), e.options = t.options;
});
function So(e, t) {
  return new dg({
    type: "union",
    options: e,
    ...ot(t)
  });
}
const fg = /* @__PURE__ */ L("ZodIntersection", (e, t) => {
  Tf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => dm(e, n, s, o);
});
function pg(e, t) {
  return new fg({
    type: "intersection",
    left: e,
    right: t
  });
}
const Bi = /* @__PURE__ */ L("ZodRecord", (e, t) => {
  Mo(), Af.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => pm(e, n, s, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function no(e, t, n) {
  return !t || !t._zod ? new Bi({
    type: "record",
    keyType: Ut(),
    valueType: e,
    ...ot(t)
  }) : new Bi({
    type: "record",
    keyType: e,
    valueType: t,
    ...ot(n)
  });
}
const ur = /* @__PURE__ */ L("ZodEnum", (e, t) => {
  Pf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (s, o, r) => rm(e, s, o), e.enum = t.entries, e.options = [...e._zod.values];
  const n = new Set(Object.keys(t.entries));
  e.extract = (s, o) => {
    const r = {};
    for (const i of s)
      if (n.has(i))
        r[i] = t.entries[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new ur({
      ...t,
      checks: [],
      ...ot(o),
      entries: r
    });
  }, e.exclude = (s, o) => {
    const r = { ...t.entries };
    for (const i of s)
      if (n.has(i))
        delete r[i];
      else
        throw new Error(`Key ${i} not found in enum`);
    return new ur({
      ...t,
      checks: [],
      ...ot(o),
      entries: r
    });
  };
});
function Me(e, t) {
  const n = Array.isArray(e) ? Object.fromEntries(e.map((s) => [s, s])) : e;
  return new ur({
    type: "enum",
    entries: n,
    ...ot(t)
  });
}
const mg = /* @__PURE__ */ L("ZodLiteral", (e, t) => {
  Rf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => im(e, n, s, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function Hn(e, t) {
  return new mg({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...ot(t)
  });
}
const gg = /* @__PURE__ */ L("ZodTransform", (e, t) => {
  Mo(), If.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => lm(e, n, s, o), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Pl(e.constructor.name);
    n.addIssue = (r) => {
      if (typeof r == "string")
        n.issues.push(us(r, n.value, t));
      else {
        const i = r;
        i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = n.value), i.inst ?? (i.inst = e), n.issues.push(us(i));
      }
    };
    const o = t.transform(n.value, n);
    return o instanceof Promise ? o.then((r) => (n.value = r, n)) : (n.value = o, n);
  };
});
function bg(e) {
  return new gg({
    type: "transform",
    transform: e
  });
}
const mc = /* @__PURE__ */ L("ZodOptional", (e, t) => {
  Vl.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hc(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ui(e) {
  return new mc({
    type: "optional",
    innerType: e
  });
}
const gc = /* @__PURE__ */ L("ZodExactOptional", (e, t) => {
  Cf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hc(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function vg(e) {
  return new gc({
    type: "optional",
    innerType: e
  });
}
const yg = /* @__PURE__ */ L("ZodNullable", (e, t) => {
  jf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => mm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Vi(e) {
  return new yg({
    type: "nullable",
    innerType: e
  });
}
const wg = /* @__PURE__ */ L("ZodDefault", (e, t) => {
  Lf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => bm(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function xg(e, t) {
  return new wg({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : _l(t);
    }
  });
}
const kg = /* @__PURE__ */ L("ZodPrefault", (e, t) => {
  Nf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => vm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function $g(e, t) {
  return new kg({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : _l(t);
    }
  });
}
const bc = /* @__PURE__ */ L("ZodNonOptional", (e, t) => {
  Zf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => gm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Mg(e, t) {
  return new bc({
    type: "nonoptional",
    innerType: e,
    ...ot(t)
  });
}
const Sg = /* @__PURE__ */ L("ZodCatch", (e, t) => {
  Df.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ym(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function _g(e, t) {
  return new Sg({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : Su(t)
  });
}
const Eg = /* @__PURE__ */ L("ZodPipe", (e, t) => {
  Ff.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => wm(e, n, s, o), e.in = t.in, e.out = t.out;
});
function qi(e, t) {
  return new Eg({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const zg = /* @__PURE__ */ L("ZodReadonly", (e, t) => {
  Wf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => xm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Og(e) {
  return new zg({
    type: "readonly",
    innerType: e
  });
}
const Tg = /* @__PURE__ */ L("ZodCustom", (e, t) => {
  Gf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => am(e, n, s, o);
});
function Ag(e, t = {}) {
  return /* @__PURE__ */ Bp(Tg, e, t);
}
function Pg(e, t) {
  return /* @__PURE__ */ Up(e, t);
}
const Rg = /^[a-z][a-z0-9-]*$/, dn = ["idle", "active", "busy", "ok", "error", "off"], Xr = ["idle", "active", "error", "off"], Fe = ["added", "changed", "removed"], Ig = ["added", "changed", "removed", "none"], ie = Ut().regex(Rg).describe("Lowercase letters, digits and hyphens, starting with a letter"), he = Ut().min(1).describe("Id of an object in this scene"), ge = (e) => Ut().min(1).max(e), vc = Lt({
  file: Ut().min(1).describe("Path relative to the repository root"),
  line: qr().int().min(1).optional(),
  symbol: Ut().min(1).optional()
}), yc = no(Ut().min(Y.dataKey.min).max(Y.dataKey.max), So([Ut().max(Y.valueText.hard), qr(), En()])).meta({ maxProperties: Y.dataEntries.hard }), Cg = Me(Fe), ze = {
  note: ge(Y.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: St(vc).max(Y.refEntries.hard).optional(),
  data: yc.optional(),
  change: Cg.optional().describe("What the work did to this object")
}, Oe = ge(Y.label.hard), _o = ge(Y.sublabel.hard), jg = Lt({
  status: Me(dn).nullable().optional(),
  badge: ge(Y.badge.hard).nullable().optional(),
  label: Oe.nullable().optional(),
  sublabel: _o.nullable().optional()
}), Lg = Lt({
  at: he,
  text: ge(Y.calloutText.hard)
}), Ng = {
  say: ge(Y.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ge(Y.part.hard).optional().describe("Starts a chapter with this title"),
  title: ge(Y.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: St(he).optional(),
  hide: St(he).optional(),
  set: no(he, jg).optional(),
  mark: no(he, Me(Ig)).optional(),
  camera: So([Hn("all"), St(he).min(1)]).optional(),
  focus: St(he).min(1).optional(),
  pulse: St(he).optional(),
  callout: St(Lg).max(Y.calloutsPerStep.hard).optional()
}, Yr = ge(Y.sceneTitle.hard), wc = ge(Y.summary.hard);
function Eo(e, t, n) {
  const s = Lt({ ...Ng, ...n });
  return Lt({
    version: Hn(1).optional(),
    id: ie.optional(),
    template: Hn(e),
    title: Yr,
    summary: wc.optional(),
    ...t,
    steps: St(s).min(Y.stepsHard.min).max(Y.stepsHard.max)
  });
}
const Xi = Lt({
  version: Hn(1),
  title: Yr,
  scenes: St(ds()).min(Y.scenesHard.min).max(Y.scenesHard.max)
}), Yi = Hi({
  version: Hn(1).optional(),
  id: ie.optional(),
  template: Ut(),
  title: Yr,
  summary: wc.optional(),
  steps: St(
    Hi({
      say: ge(Y.say.hard).optional(),
      part: ge(Y.part.hard).optional(),
      title: ge(Y.stepTitle.hard).optional()
    })
  ).min(Y.stepsHard.min).max(Y.stepsHard.max)
});
function Mn(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function so(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function A(e) {
  return JSON.stringify(e);
}
function vt(e) {
  return e.map(A).join(", ");
}
function vn(e, t, n = `${t}s`) {
  return `${e} ${e === 1 ? t : n}`;
}
function Zg(e, t) {
  if (e === t) return 0;
  const n = e.length + 1, s = t.length + 1;
  let o = new Array(s), r = new Array(s);
  for (let i = 0; i < s; i++) o[i] = i;
  for (let i = 1; i < n; i++) {
    r[0] = i;
    for (let a = 1; a < s; a++) {
      const l = e[i - 1] === t[a - 1] ? 0 : 1;
      r[a] = Math.min((o[a] ?? 0) + 1, (r[a - 1] ?? 0) + 1, (o[a - 1] ?? 0) + l);
    }
    [o, r] = [r, o];
  }
  return o[s - 1] ?? 0;
}
function Dg(e, t) {
  let n, s = 1 / 0;
  const o = e.toLowerCase();
  for (const i of t) {
    const a = Zg(o, i.toLowerCase());
    a < s && (s = a, n = i);
  }
  if (n === void 0) return;
  const r = Math.max(2, Math.ceil(e.length / 3));
  if (s <= r || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function oe(e, t) {
  const n = Dg(e, t);
  return n === void 0 ? void 0 : `Did you mean ${A(n)}?`;
}
function Wo(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${A(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function xc(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!n) return t;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, r = Number(n[4]) - (n[3]?.length ?? 0);
  if (r >= 0) return `${s}${o}${"0".repeat(r)}`;
  const i = o.length + r;
  return i > 0 ? `${s}${o.slice(0, i)}.${o.slice(i)}` : `${s}0.${"0".repeat(-i)}${o}`;
}
function fs(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function rs(e) {
  let t = e;
  for (let n = 0; n < 20; n++) {
    const s = fs(t);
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
function Ki(e, t) {
  const n = fs(e);
  if (n?.type !== "union" || !n.options) return e;
  for (const s of n.options) {
    const o = rs(s), r = fs(o);
    if (r?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || r?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function Fg(e, t, n) {
  let s = rs(e), o = n;
  for (const r of t) {
    s = rs(Ki(s, o));
    const i = fs(s);
    if (!i) return;
    if (i.type === "object" && i.shape && typeof r == "string")
      s = i.shape[r];
    else if (i.type === "array" && typeof r == "number")
      s = i.element;
    else if (i.type === "record")
      s = i.valueType;
    else
      return;
    o = kc(o, [r]), s = rs(s);
  }
  return rs(Ki(s, o));
}
function Wg(e, t, n) {
  const s = fs(Fg(e, t, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function kc(e, t) {
  let n = e;
  for (const s of t) {
    if (n === null || typeof n != "object") return;
    n = n[s];
  }
  return n;
}
function dr(e) {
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
function Gg(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Ji(e) {
  const t = [];
  for (const s of e) {
    const o = s[0];
    o && (o.code === "invalid_type" ? t.push(dr(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((r) => JSON.stringify(r)).join(" or ")));
  }
  const n = [...new Set(t)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Hg(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${A(t === "" ? "node-1" : t)}.`;
}
const Bg = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function zo(e, t, n, s, o = []) {
  for (const r of e) {
    const i = [...o, ...r.path];
    Ug(r, i, t, n, s);
  }
}
function Ug(e, t, n, s, o) {
  const r = kc(s, t), i = Gg(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = Wg(n, t, s);
      for (const l of e.keys) {
        const h = oe(l, a) ?? (a.length > 0 ? `Allowed fields here: ${vt(a)}.` : void 0);
        o.error([...t, l], `Unknown field ${A(l)}.`, h);
      }
      return;
    }
    case "invalid_type": {
      r === void 0 ? o.error(t, `Missing required field ${A(i)}.`, `Add ${A(i)} as ${dr(e.expected)}.`) : o.error(t, `Expected ${dr(e.expected)}, got ${Wo(r)}.`);
      return;
    }
    case "invalid_value": {
      const a = e.values.map((h) => JSON.stringify(h));
      if (r === void 0) {
        o.error(t, `Missing required field ${A(i)}.`, `Use one of: ${a.join(", ")}.`);
        return;
      }
      const c = [typeof r == "string" ? oe(r, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${so(Wo(r))} is not allowed for ${A(i)}.`, c);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${A(i)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${A(i)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, Bg[i]) : o.error(t, `${A(i)} must be at least ${String(e.minimum)}.`);
      return;
    }
    case "too_big": {
      if (e.origin === "string") {
        const a = typeof r == "string" ? r.length : 0;
        o.error(t, `${A(i)} is ${String(a)} characters long; the limit is ${String(e.maximum)}.`, "Shorten the text.");
      } else if (e.origin === "array" || e.origin === "set") {
        const a = Array.isArray(r) ? r.length : 0;
        o.error(t, `${A(i)} has ${String(a)} entries; the limit is ${String(e.maximum)}.`, "Remove entries or split the content into more steps or scenes.");
      } else
        o.error(t, `${A(i)} must be at most ${String(e.maximum)}.`);
      return;
    }
    case "invalid_format": {
      e.format === "regex" && typeof r == "string" ? o.error(t, `${A(r)} is not a valid id.`, Hg(r)) : o.error(t, `${A(i)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((l) => l.some((c) => c.path.length > 0));
      if (a && r !== void 0 && typeof r == "object") {
        zo(a, n, s, o, t);
        return;
      }
      r === void 0 ? o.error(t, `Missing required field ${A(i)}.`, `Use ${Ji(e.errors)}.`) : o.error(t, `${so(Wo(r))} is not allowed for ${A(i)}.`, `Use ${Ji(e.errors)}.`);
      return;
    }
    case "invalid_key": {
      const a = String(t[t.length - 1]);
      t[t.length - 2] === "data" ? o.error(t, `The key ${A(a)} is not allowed here.`, 'Keys of "data" have 1 to 40 characters.') : o.error(t, a === "" ? "An empty key names no object." : `The key ${A(a)} is not allowed here.`, "Use the id of an object in this scene as the key.");
      return;
    }
    default:
      o.error(t, e.message);
  }
}
function Vg(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Qi(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Ss(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function $c(e, t, n, s) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, r = o.template;
  if (r === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${vt(Ss(s))}.`);
    return;
  }
  if (typeof r != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${vt(Ss(s))}.`);
    return;
  }
  !n && o.version === void 0 && t.error(["version"], 'Missing required field "version".', 'Add "version": 1.');
  const i = s.drawn.get(r);
  if (i) {
    const l = t.errors.length, c = i.validate(e, { sink: t, inDeck: n });
    return c && t.errors.length === l ? c : void 0;
  }
  if (s.named.includes(r)) {
    t.warn(
      ["template"],
      `The template ${A(r)} is not drawn by this build of the library yet. Its content and steps are not checked, and the scene is shown as a placeholder.`,
      `This build draws: ${vt([...s.drawn.keys()])}.`
    );
    const l = Yi.safeParse(e);
    if (!l.success) {
      zo(l.error.issues, Yi, e, t);
      return;
    }
    return { ...l.data, version: 1 };
  }
  const a = oe(r, Ss(s));
  t.error(["template"], `Unknown template ${A(r)}.`, `${a ? `${a} ` : ""}Templates: ${vt(Ss(s))}.`);
}
function qg(e) {
  const { version: t, ...n } = e;
  return { version: 1, ...n };
}
function Xg(e, t, n) {
  const s = Xi.safeParse(e);
  if (!s.success && (zo(s.error.issues, Xi, e, t), !Array.isArray(e.scenes)))
    return;
  const o = Array.isArray(e.scenes) ? e.scenes : [];
  o.length > Y.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(Y.scenesRecommended)} reads best.`);
  const r = /* @__PURE__ */ new Map(), i = [];
  if (o.forEach((a, l) => {
    const c = t.child(["scenes", l]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const d = a.id;
      if (d === void 0)
        c.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof d == "string") {
        const u = r.get(d);
        u !== void 0 ? c.error(["id"], `The scene id ${A(d)} is already used by scenes[${String(u)}].`, "Scene ids are unique within a deck.") : r.set(d, l);
      }
    }
    const h = $c(a, c, !0, n);
    h && i.push(qg(h));
  }), !(t.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: i };
}
function Yg(e, t) {
  const n = new Pr();
  let s;
  try {
    Vg(e) ? s = Xg(e, n, t) : s = $c(e, n, !1, t);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class Kg {
  constructor(t, n) {
    this.value = t, this.isDeck = Qi(t);
    const s = Qi(t) ? t.scenes : [t];
    this.title = t.title;
    let o = 0;
    s.forEach((r, i) => {
      const a = n(r), l = { index: i, scene: r, engine: a, first: o };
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
    return n && (o.retiming = n), xl(this.seeds(t), o);
  }
  stepInfo(t, n) {
    const s = this.at(t), o = s.scene.scene.steps;
    let r = null;
    for (let l = s.step; l >= 0; l--) {
      const c = o[l]?.part;
      if (c !== void 0) {
        r = c;
        break;
      }
    }
    const i = o[s.step], a = this.timeline(t, n);
    return {
      index: t,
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
function Jg(e, t) {
  const n = e.width > ee.width, s = e.height > ee.height;
  if (!n && !s) return;
  const o = Math.ceil(e.width), r = Math.ceil(e.height), i = [n ? `${String(o)} label sizes wide (the budget is ${String(ee.width)})` : "", s ? `${String(r)} label sizes high (the budget is ${String(ee.height)})` : ""].filter(Boolean).join(" and "), a = [n ? e.narrower : "", s ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${i}, so its text would be drawn under ${String(ee.text)} px in a picture of ${ee.picture}.`, a);
}
function Oo(e) {
  return {
    name: e.name,
    summary: e.summary,
    example: e.example,
    schema: e.schema,
    css: e.css ?? "",
    validate(t, n) {
      const s = e.schema.safeParse(t);
      if (!s.success) {
        zo(s.error.issues, e.schema, t, n.sink);
        return;
      }
      const o = e.normalise(s.data), r = n.sink.errors.length;
      if (e.check(s.data, o, n), n.sink.errors.length > r) return;
      const i = e.size?.(o) ?? null;
      return i && Jg(i, n.sink), o;
    },
    engine(t) {
      return e.engine(t);
    }
  };
}
function Ft(e, t, n, s, o) {
  typeof n == "string" && n.length > s.recommended && n.length <= s.hard && e.warn(t, `${o} is ${String(n.length)} characters long; up to ${String(s.recommended)} reads best.`, "Shorten it if you can.");
}
function ve(e, t, n) {
  if (Ft(e, [...t, "label"], n.label, Y.label, "The label"), Ft(e, [...t, "sublabel"], n.sublabel, Y.sublabel, "The sublabel"), Ft(e, [...t, "note"], n.note, Y.note, "The note"), n.ref && n.ref.length > Y.refEntries.recommended && e.warn([...t, "ref"], `${String(n.ref.length)} code references; up to ${String(Y.refEntries.recommended)} reads best.`, "Keep the most important ones."), n.data) {
    const s = Object.entries(n.data);
    s.length > Y.dataEntries.hard ? e.error([...t, "data"], `"data" has ${String(s.length)} entries; the limit is ${String(Y.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.") : s.length > Y.dataEntries.recommended && e.warn([...t, "data"], `"data" has ${String(s.length)} entries; up to ${String(Y.dataEntries.recommended)} reads best.`);
    for (const [o, r] of s) {
      const i = String(r);
      i.length > Y.valueText.hard ? e.error([...t, "data", o], `The value of ${A(o)} is ${String(i.length)} characters long as text; the limit is ${String(Y.valueText.hard)}.`, "Shorten the value.") : i.length > Y.valueText.recommended && e.warn([...t, "data", o], `The value of ${A(o)} is ${String(i.length)} characters long; up to ${String(Y.valueText.recommended)} reads best.`);
    }
  }
}
function Qg(e, t, n) {
  Ft(e, [...t, "say"], n.say, Y.say, '"say"'), Ft(e, [...t, "part"], n.part, Y.part, '"part"'), Ft(e, [...t, "title"], n.title, Y.stepTitle, "The title");
  for (const [o, r] of Object.entries(n.set ?? {}))
    Ft(e, [...t, "set", o, "badge"], r.badge, Y.badge, "The badge"), Ft(e, [...t, "set", o, "label"], r.label, Y.label, "The label"), Ft(e, [...t, "set", o, "sublabel"], r.sublabel, Y.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > Y.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(s.length)} callouts in one step; up to ${String(Y.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, r) => Ft(e, [...t, "callout", r, "text"], o.text, Y.calloutText, "The callout text"));
}
function To(e, t, n) {
  const s = n ? Y.stepsInDeckRecommended : Y.stepsRecommended;
  (t < s.min || t > s.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function tb(e) {
  const t = [];
  let n = e[0], s = n;
  const o = () => {
    n === void 0 || s === void 0 || t.push(n === s ? `steps[${String(n)}]` : `steps[${String(n)}] to steps[${String(s)}]`);
  };
  for (let r = 1; r < e.length; r++) {
    const i = e[r];
    i === void 0 || s === void 0 || (i === s + 1 || (o(), n = i), s = i);
  }
  return o(), t.length <= 1 ? t[0] ?? "" : `${t.slice(0, -1).join(", ")} and ${t[t.length - 1] ?? ""}`;
}
function Je(e, t, n, s, o, r = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function eb(e, t) {
  return `${e}->${t}`;
}
function nb(e, t, n, s = "edge", o = "edges") {
  const r = /* @__PURE__ */ new Map();
  n.forEach((i, a) => {
    const l = `${i.from}\0${i.to}`;
    r.set(l, [...r.get(l) ?? [], a]);
  });
  for (const i of r.values())
    if (!(i.length < 2))
      for (const a of i) {
        const l = n[a];
        !l || l.id !== void 0 || e.error(
          [...t, o, a, "id"],
          `Several ${s}s go from ${A(l.from)} to ${A(l.to)}, so each of them needs an explicit "id".`,
          `Add "id" to this ${s}, for example ${A(`${l.from}-${l.to}-${String(i.indexOf(a) + 1)}`)}, and use that id in the steps.`
        );
      }
}
function sb(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function ob(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [n, s] of e) t.set(n, { ...s });
  return t;
}
function rb(e, t, n) {
  for (const s of t ?? []) {
    const o = e.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = e.get(s);
    o && (o.hidden = !0);
  }
}
function ib(e, t) {
  if (t)
    for (const [n, s] of Object.entries(t)) {
      const o = e.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function ta(e, t) {
  const n = [], s = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const r = o.shift();
    s.has(r) || (s.add(r), n.push(r), o.push(...t.containers(r)));
  }
  return n;
}
function Mc(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const l of t.ids()) s.set(l, "normal");
    return s;
  }
  const o = new Set(e), r = /* @__PURE__ */ new Set();
  for (const l of t.ids())
    (o.has(l) || ta(l, t).some((c) => o.has(c))) && r.add(l);
  const i = new Set(r);
  for (const l of o) {
    const c = t.ends(l);
    c && (i.add(c[0]), i.add(c[1]));
  }
  for (const l of t.ids()) {
    const c = t.ends(l);
    c && r.has(c[0]) && r.has(c[1]) && i.add(l);
  }
  const a = /* @__PURE__ */ new Set();
  for (const l of i)
    if (n.has(l))
      for (const c of ta(l, t)) a.add(c);
  for (const l of t.ids()) s.set(l, i.has(l) || a.has(l) ? "focused" : "dimmed");
  return s;
}
const ab = ["status", "badge", "label", "sublabel"];
class ea {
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
function oo(e, t, n, s = (o) => e.containers(o)) {
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Set(), i = (l) => {
    const c = o.get(l);
    if (c !== void 0) return c;
    const h = e.get(l), d = t.get(l);
    if (!h || !d || r.has(l)) return !1;
    r.add(l);
    let u = !d.hidden;
    u && n && (u = n(l));
    for (const f of s(l)) {
      if (!u) break;
      e.get(f) && (u = i(f));
    }
    return u && h.ends && (u = i(h.ends[0]) && i(h.ends[1])), r.delete(l), o.set(l, u), u;
  }, a = /* @__PURE__ */ new Set();
  for (const l of e.ids()) i(l) && a.add(l);
  return a;
}
function Sc(e, t, n) {
  const s = t.containers;
  if (!s) return new ea(e, (r) => e.containers(r), !1);
  const o = /* @__PURE__ */ new Map();
  return new ea(
    e,
    (r) => {
      let i = o.get(r);
      return i || (i = s(r, n) ?? e.containers(r), o.set(r, i)), i;
    },
    !0
  );
}
function lb(e, t, n) {
  const s = n.region?.(e, t) ?? null;
  return s || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function na(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function cb(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function hb(e, t, n) {
  const s = e, o = (u, f, p, m, g, b, y) => {
    const k = n.gate ? (P) => n.gate(P, m) : null, v = Sc(s, n, m), w = (P) => v.containers(P), M = oo(e, f, k, w), O = k ? oo(e, f, null, w) : M, S = n.drawn, T = S ? new Set([...M].filter((P) => S(P, m, M))) : M, _ = b?.focus ? [...b.focus] : null;
    return {
      index: u,
      objects: f,
      visible: M,
      placed: O,
      drawn: T,
      graph: v,
      set: p,
      camera: g,
      region: lb(g, m, n),
      focus: _,
      emphasis: Mc(_, v, M),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((P) => ({ at: P.at, text: P.text })),
      lasting: m,
      moment: n.moment(b, { index: u, lasting: m, visible: M, drawn: T, objects: f, previous: y })
    };
  }, r = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) r.set(u.id, sb(u));
  let i = /* @__PURE__ */ new Map();
  for (const [u, f] of r) i.set(u, na(f));
  let a = /* @__PURE__ */ new Map(), l = n.initial(), c = "all", h = r;
  const d = [o(-1, r, a, l, c, null, null)];
  return t.forEach((u, f) => {
    h = ob(h);
    for (const [m, g] of h) {
      const b = i.get(m);
      b && cb(g, b);
    }
    const p = l;
    l = n.lasting(p, u, h, f), i = /* @__PURE__ */ new Map();
    for (const [m, g] of h) i.set(m, na(g));
    if (rb(h, u.show, u.hide), u.set) {
      a = new Map([...a].map(([m, g]) => [m, { ...g }]));
      for (const [m, g] of Object.entries(u.set)) {
        if (!e.get(m)) continue;
        let y = a.get(m) ?? {};
        for (const k of ab) {
          const v = g[k];
          v !== void 0 && (v === null ? y = Object.fromEntries(Object.entries(y).filter(([w]) => w !== k)) : y[k] = v);
        }
        Object.keys(y).length > 0 ? a.set(m, y) : a.delete(m);
      }
    }
    for (const [m, g] of h) {
      const b = a.get(m);
      b && (b.status !== void 0 && (g.status = b.status), b.badge !== void 0 && (g.badge = b.badge), b.label !== void 0 && (g.label = b.label), b.sublabel !== void 0 && (g.sublabel = b.sublabel));
    }
    ib(h, u.mark), u.camera !== void 0 ? c = u.camera === "all" ? "all" : [...u.camera] : n.resetsCamera?.(p, l) && (c = "all"), d.push(o(f, h, a, l, c, u, d[d.length - 1] ?? null));
  }), d;
}
function _s(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * n * e + 3 * s * n * n * t + n * n * n;
}
function ub(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * e + 6 * s * n * (t - e) + 3 * n * n * (1 - t);
}
function db(e, t, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let r = o;
    for (let i = 0; i < 8; i++) {
      const a = _s(e, n, r) - o;
      if (Math.abs(a) < 1e-7) break;
      const l = ub(e, n, r);
      if (Math.abs(l) < 1e-6) break;
      r -= a / l;
    }
    if (!(r >= 0 && r <= 1) || Math.abs(_s(e, n, r) - o) > 1e-5) {
      let i = 0, a = 1;
      r = o;
      for (let l = 0; l < 40; l++) {
        const c = _s(e, n, r);
        if (Math.abs(c - o) < 1e-7) break;
        c < o ? i = r : a = r, r = (i + a) / 2;
      }
    }
    return _s(t, s, r);
  };
}
const be = db(0.42, 0, 0.58, 1);
function fb(e, t) {
  return e.length === t.length && e.every((n, s) => n === t[s]);
}
function _c(e, t, n) {
  if (!e.index.get(t) || n > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), r = e.cur.graph.containers(t);
  if (!fb(o, r)) return { kind: "template" };
  for (const i of r)
    if (e.index.get(i) && e.prev.visible.has(i) !== e.cur.visible.has(i))
      return _c(e, i, n + 1);
  return { kind: "own", id: t };
}
function Kr(e, t, n = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const s = e.drawn;
  if (s && (!s(t, e.prev.lasting, e.prev.visible) || !s(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && n < 8) {
    for (const r of o)
      if (e.prev.visible.has(r) !== e.cur.visible.has(r) && !(!e.prev.drawn.has(r) && !e.cur.drawn.has(r)) && Kr(e, r, n + 1).kind === "template")
        return { kind: "template" };
  }
  return _c(e, t, 0);
}
function pb(e, t) {
  const n = e?.indexOf(t) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Go(e) {
  return [...new Set(e ?? [])];
}
function mb(e, t) {
  for (const [n, s] of t.emphasis)
    if (s === "dimmed" != (e.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function gb(e, t) {
  const { index: n, prev: s, cur: o } = e, r = [], i = (c) => n.order(c), a = { at: "t0", duration: Et.main }, l = { at: "t0", duration: Et.short };
  for (const c of n.objects.values()) {
    if (s.drawn.has(c.id) === o.drawn.has(c.id)) continue;
    const h = Kr(e, c.id);
    if (h.kind !== "own" || h.id !== c.id) continue;
    const d = o.drawn.has(c.id), u = d ? "appear" : "disappear";
    r.push({ id: `${u}:${c.id}`, kind: u, targets: [c.id], stepOrder: pb(d ? t.show : t.hide, c.id), sceneOrder: c.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((c, h) => r.push({ id: `set:${c}`, kind: "set", targets: [c], stepOrder: h, sceneOrder: i(c), timing: a, waitFor: c })), Object.keys(t.mark ?? {}).forEach((c, h) => r.push({ id: `mark:${c}`, kind: "mark", targets: [c], stepOrder: h, sceneOrder: i(c), timing: a, waitFor: c })), mb(s, o) && r.push({ id: "focus", kind: "focus", targets: Go(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Go(t.pulse).forEach((c, h) => r.push({ id: `pulse:${c}`, kind: "pulse", targets: [c], stepOrder: h, sceneOrder: i(c), timing: l, waitFor: c })), (t.callout ?? []).forEach((c, h) => r.push({ id: `callout:${String(h)}`, kind: "callout", targets: [c.at], stepOrder: h, sceneOrder: i(c.at), timing: l })), t.title !== void 0 && r.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: l }), !Vh(s.region, o.region)) {
    const c = o.region, h = c.kind === "ids" ? Go(c.ids) : c.kind === "open" ? [c.id] : [];
    r.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return r;
}
function Ds(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function bb(e, t, n) {
  if (t < e) return null;
  if (n === "reduced") return { phase: 1, opacity: pt((t - e) / Et.reduced), still: !0 };
  const s = t - e, o = s % Et.loop / Et.loop, r = s < Et.loop ? pt(s / Et.short) : 1;
  return { phase: o, opacity: r, still: !1 };
}
function vb(e) {
  const { index: t, prev: n, cur: s, timeline: o, motion: r } = e, i = Math.max(0, e.t), a = (d) => ne(o.byId.get(d), i), l = kn(i, r), c = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) {
    const u = d.id, f = n.objects.get(u), p = s.objects.get(u);
    if (!f || !p) continue;
    const m = n.drawn.has(u), g = s.drawn.has(u);
    let b = g ? 1 : 0, y = null;
    if (m !== g) {
      y = g ? "appear" : "disappear";
      const O = Kr(e, u), S = O.kind === "template" ? e.carried(u, g) : a(`${g ? "appear" : "disappear"}:${O.id}`);
      b = g ? S : 1 - S;
    }
    const k = (O, S) => {
      const T = o.byId.get(O === "mark" ? `mark:${u}` : `set:${u}`), _ = O === "mark" || n.set.get(u)?.[O] !== s.set.get(u)?.[O];
      if (T && (_ || !S)) return ne(T, i);
      if (!S) return 1;
      const P = e.carries?.(u, O);
      return P ? ne(o.byId.get(P), i) : T ? ne(T, i) : 1;
    }, v = [];
    n.pulse.includes(u) && l > 0 && v.push({ phase: 0.35, opacity: l, still: !0 });
    const w = o.byId.get(`pulse:${u}`);
    if (w) {
      const O = bb(w.start, i, r);
      O && v.push(O);
    }
    const M = !m && g ? Ds(s, u) : At(Ds(n, u), Ds(s, u), c);
    h.set(u, {
      id: u,
      visible: b,
      entering: b > 0 && b < 1 ? y : null,
      dim: M,
      status: fe(f.status, p.status, k("status", f.status !== p.status)),
      badge: fe(f.badge, p.badge, k("badge", f.badge !== p.badge)),
      label: fe(f.label, p.label, k("label", f.label !== p.label)),
      sublabel: fe(f.sublabel, p.sublabel, k("sublabel", f.sublabel !== p.sublabel)),
      mark: fe(f.mark, p.mark, k("mark", f.mark !== p.mark)),
      pulses: v
    });
  }
  return h;
}
function yb(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const r = t.objects.get(o.id);
    r && s.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Ds(t, o.id),
      status: fe(r.status, r.status, 1),
      badge: fe(r.badge, r.badge, 1),
      label: fe(r.label, r.label, 1),
      sublabel: fe(r.sublabel, r.sublabel, 1),
      mark: fe(r.mark, r.mark, 1),
      pulses: t.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function wb(e, t, n, s, o) {
  const r = (u) => ne(n.byId.get(u), s), i = kn(s, o), a = [];
  if (e.title !== null && i > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: i }), t.title !== null) {
    const u = r("title");
    u > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: u });
  }
  const l = [];
  i > 0 && e.callouts.forEach((u, f) => l.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: u.at, text: u.text, opacity: i })), t.callouts.forEach((u, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || l.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: u.at, text: u.text, opacity: ne(p, s) });
  });
  const c = n.byId.get("camera"), h = ne(c, s), d = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: c ? h : 1 } : { from: e.region, to: t.region, p: c ? be(h) : 1, fade: 1 };
  return { titles: a, callouts: l, camera: d, sceneFade: 1 };
}
function xb(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((n, s) => ({ key: `callout:${String(e.index)}:${String(s)}`, step: e.index, at: n.at, text: n.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Jr(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % Et.loop / Et.loop;
}
function kb(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === dn.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const $b = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Mb {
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
    const r = this.hooks.gateReason?.(t, n);
    if (r !== void 0) return r;
    for (const i of n.graph.containers(t)) {
      const a = this.index.get(i);
      if (a && !n.visible.has(i)) return `its ${a.type} ${A(i)} is ${n.objects.get(i)?.hidden ? "hidden" : "not visible"}`;
    }
    if (s.ends) {
      const i = s.ends.find((a) => !n.visible.has(a));
      if (i !== void 0) return `its end ${A(i)} is not visible`;
    }
    return "it is not drawn";
  }
  visibilityHint(t) {
    const n = this.drawnSteps(t);
    if (n.length > 0) return `It is visible at ${tb(n)}.`;
    const s = this.states.every((r) => r.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${so(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const n = $b.exec(t);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const r = this.index.linesAt(s).filter((h) => {
      const d = this.index.ends(h);
      return d !== void 0 && (d[0] === s && d[1] === o || d[0] === o && d[1] === s);
    }), i = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? i[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (r.length === 0) return `No ${a(void 0)} joins ${A(s)} and ${A(o)}.`;
    const l = r.map((h) => {
      const d = this.index.ends(h);
      return `${A(h)} (from ${A(d?.[0] ?? "")} to ${A(d?.[1] ?? "")})`;
    }), c = a(r[0]);
    return `${r.length === 1 ? `The ${c}` : `The ${c}s`} between ${A(s)} and ${A(o)}: ${l.join(", ")}. Use ${r.length === 1 ? "its" : "one of their"} id${r.length === 1 ? "" : "s"}.`;
  }
  exists(t, n, s, o) {
    const r = this.index.get(n);
    if (!r) {
      this.sink.error(t, `No object with id ${A(n)}.`, this.lineHint(n) ?? oe(n, o ?? this.index.ids()));
      return;
    }
    const i = this.hooks.nameable?.(n, s);
    if (i !== void 0) {
      const a = typeof i == "string" ? i : i.message, l = typeof i == "string" ? void 0 : i.hint;
      this.sink.error(t, a, l ?? `Remove ${A(n)} from ${A(s)}.`);
      return;
    }
    return r;
  }
  visible(t, n, s, o) {
    const r = this.exists(t, n, o);
    if (r) {
      if (!s.drawn.has(n)) {
        this.sink.error(t, `${A(n)} is not visible at this step, so ${o === "callout" ? "a callout" : A(o)} cannot name it: ${this.reason(n, s)}.`, this.visibilityHint(n));
        return;
      }
      return r;
    }
  }
  blockedBy(t, n) {
    for (const s of n.graph.containers(t.id)) {
      const o = this.index.get(s);
      if (o && !n.placed.has(s)) return `its ${o.type} ${A(s)} is hidden`;
    }
    for (const s of t.ends ?? [])
      if (this.index.get(s) && !n.placed.has(s)) return `its end ${A(s)} is hidden`;
  }
  checkCommon(t, n) {
    const s = this.states[t], o = this.states[t + 1];
    if (!s || !o) return;
    const r = ["steps", t];
    Qg(this.sink, r, n);
    const i = new Set(n.show ?? []), a = [...this.index.types.values()].filter((l) => l.hideable).map((l) => l.name);
    for (const l of ["show", "hide"])
      (n[l] ?? []).forEach((c, h) => {
        const d = [...r, l, h], u = this.exists(d, c, l);
        if (!u) return;
        const f = this.index.types.get(u.type);
        if (f && !f.hideable) {
          this.sink.error(d, `${A(c)} is ${Mn(u.type)}, which "${l}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (l === "show") {
          s.objects.get(c)?.hidden === !1 && this.sink.warn(d, `${A(c)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(u, o);
          p && this.sink.error(d, `${A(c)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else i.has(c) && this.sink.error(d, `${A(c)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [l, c] of Object.entries(n.set ?? {})) {
      const h = [...r, "set", l], d = this.exists(h, l, "set"), u = d ? this.index.types.get(d.type) : void 0;
      if (!d || !u) continue;
      const f = so(Mn(d.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (c[m] === void 0) continue;
        (m === "status" ? u.patch.status !== null : u.patch[m]) || this.sink.error([...h, m], `${f} has no ${A(m)} to set.`, `${f} accepts: ${kb(u)}.`);
      }
      const p = c.status;
      typeof p == "string" && u.patch.status && !u.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${A(p)}.`, `${f} accepts the statuses ${vt(u.patch.status)}.`);
    }
    for (const l of Object.keys(n.mark ?? {})) this.exists([...r, "mark", l], l, "mark");
    Array.isArray(n.camera) && n.camera.forEach((l, c) => this.visible([...r, "camera", c], l, o, "camera")), (n.focus ?? []).forEach((l, c) => this.visible([...r, "focus", c], l, o, "focus")), (n.pulse ?? []).forEach((l, c) => this.visible([...r, "pulse", c], l, o, "pulse")), (n.callout ?? []).forEach((l, c) => this.visible([...r, "callout", c, "at"], l.at, o, "callout"));
  }
}
class fn {
  constructor(t, n, s) {
    this.index = t, this.steps = n, this.hooks = s, this.states = hb(t, n, s), this.kinds = Ir(s.kinds ?? []);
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
    return [...gb(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(t, n, s, o, r) {
    const i = this.context(t), a = this.hooks.carries;
    return vb({ ...i, timeline: s, t: n, motion: o, carried: r, carries: a ? (l, c) => a(l, c, i) : void 0 });
  }
  commonFrame(t, n, s, o) {
    return wb(this.state(t - 1), this.state(t), s, n, o);
  }
  settled(t, n, s, o = !0) {
    const r = o ? kn(n, s) : 0, i = this.state(t);
    return { objects: yb({ index: this.index }, i, r), common: xb(i, r) };
  }
  refs(t) {
    return new Mb(this.index, this.states, t, this.hooks);
  }
}
class Ao {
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
const Sb = [
  { name: "node", line: !1, hideable: !0, patch: { status: dn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Xr, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], _b = "";
function gn(e) {
  return e ?? _b;
}
class Qr {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Ho(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Ao(Sb);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, n, s, o) {
    const r = { owner: n, direction: t.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(gn(n), r);
    const i = n === null ? [] : [n], a = { level: n, levelDepth: s, group: null, kind: null, style: null, hasInside: !1, sublabel: null, ends: null };
    t.nodes.forEach((l, c) => {
      const h = [...o, "nodes", c];
      this.index.add({
        ...a,
        id: l.id,
        type: "node",
        order: this.order++,
        path: h,
        containers: l.group !== void 0 ? [l.group, ...i] : [...i],
        group: l.group ?? null,
        kind: l.kind,
        hasInside: l.inside !== void 0,
        label: l.label,
        sublabel: l.sublabel ?? null,
        hidden: l.hidden ?? !1,
        change: l.change ?? null,
        node: l
      }), r.nodes.includes(l.id) || r.nodes.push(l.id), l.inside && this.addLevel(l.inside, l.id, s + 1, [...h, "inside"]);
    }), t.edges.forEach((l, c) => {
      this.index.add({
        ...a,
        id: l.id,
        type: "edge",
        order: this.order++,
        path: [...o, "edges", c],
        containers: [...i],
        ends: [l.from, l.to],
        style: l.style,
        label: l.label ?? null,
        hidden: l.hidden ?? !1,
        change: l.change ?? null,
        edge: l
      }), r.edges.includes(l.id) || r.edges.push(l.id);
    }), t.groups.forEach((l, c) => {
      this.index.add({
        ...a,
        id: l.id,
        type: "group",
        order: this.order++,
        path: [...o, "groups", c],
        containers: [...i],
        label: l.label,
        hidden: l.hidden ?? !1,
        change: l.change ?? null,
        groupDef: l
      }), r.groups.includes(l.id) || r.groups.push(l.id);
    });
  }
  get objects() {
    return this.index.objects;
  }
  get(t) {
    return this.index.get(t);
  }
  level(t) {
    return this.levels.get(gn(t));
  }
  ancestors(t) {
    const n = [];
    let s = this.index.get(t)?.level ?? null, o = 0;
    for (; s !== null && o++ < 16; )
      n.unshift(s), s = this.index.get(s)?.level ?? null;
    return n;
  }
  edgesJoining(t, n) {
    return [...this.edgesByPair.get(Ho(t, n)) ?? [], ...this.edgesByPair.get(Ho(n, t)) ?? []].sort((s, o) => this.index.order(s) - this.index.order(o));
  }
  nodeCount() {
    let t = 0;
    for (const n of this.index.objects.values()) n.type === "node" && t++;
    return t;
  }
}
function Ho(e, t) {
  return `${e}\0${t}`;
}
function se(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function xn(e, t, n) {
  const s = se(n);
  if (s === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function Eb(e, t, n) {
  const s = se(n);
  return s === null || t === s || e.get(t)?.level === s ? !0 : xn(e, t, n);
}
function Ec(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function zb(e, t, n) {
  const s = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const r = t[o] ?? "", i = t[o + 1] ?? "", a = e.edgesJoining(r, i).filter((h) => n.has(h)), c = a.find((h) => e.get(h)?.ends?.[0] === r) ?? a[0] ?? null;
    s.push({ from: r, to: i, edge: c, forward: c === null ? !0 : e.get(c)?.ends?.[0] === r });
  }
  return s;
}
function sa(e, t) {
  const n = Ec(e, t);
  return { open: t, openPath: n, openNodes: new Set(n) };
}
function zc(e) {
  return {
    initial: () => sa(e, null),
    lasting: (t, n) => n.open === void 0 ? t : sa(e, n.open),
    moment: (t, n) => ({
      packets: (t?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: zb(e, s.path, n.drawn),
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
      if (s !== null && n.visible.has(s) && !n.lasting.openNodes.has(s)) return `it is inside ${A(s)}, which is not open`;
    },
    gateHint: (t) => {
      const n = e.ancestors(t), s = n[n.length - 1];
      return s === void 0 ? void 0 : `open ${A(s)} with "open"`;
    },
    drawn: (t, n) => Eb(e, t, n),
    drawnReason: (t, n) => {
      const s = n.lasting.openPath[n.lasting.openPath.length - 1];
      return s === void 0 ? void 0 : `while ${A(s)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t, o = [];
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
          timing: { at: "packet", duration: Et.packetPerEdge * Math.max(1, r.path.length - 1), withPrevious: r.withPrevious, arrives: r.path[r.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Le(e) {
  return e === null ? "at the top level" : `inside ${A(e)}`;
}
function Ob(e) {
  const t = [], n = (s, o, r, i) => {
    t.push({ level: s, owner: o, depth: r, path: i }), s.nodes.forEach((a, l) => {
      a.inside && n(a.inside, a.id, r + 1, [...i, "nodes", l, "inside"]);
    });
  };
  return n(e, null, 0, []), t;
}
function Oc(e, t, n) {
  nb(n, t, e.edges ?? []), e.nodes.forEach((s, o) => {
    s.inside && Oc(s.inside, [...t, "nodes", o, "inside"], n);
  });
}
function Tb(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${A(o.id)} is already used at ${sn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Ob(t)) {
    const r = o.level.nodes.map((a) => a.id), i = o.level.groups.map((a) => a.id);
    o.depth > Y.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(Y.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > Y.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Je(n, [...o.path, "nodes"], o.level.nodes.length, Y.nodesPerLevel, "nodes on one level"), Je(n, [...o.path, "edges"], o.level.edges.length, Y.edgesPerLevel, "edges on one level"), Je(n, [...o.path, "groups"], o.level.groups.length, Y.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, l) => {
      const c = [...o.path, "nodes", l];
      if (ve(n, c, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? n.error([...c, "group"], `No group with id ${A(a.group)} ${Le(o.owner)}.`, oe(a.group, i) ?? (i.length > 0 ? `Groups here: ${vt(i)}.` : `Add the group to "groups" ${Le(o.owner)}.`)) : h.level !== o.owner && n.error([...c, "group"], `The group ${A(a.group)} is ${Le(h.level)}, but this node is ${Le(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, l) => {
      const c = [...o.path, "edges", l];
      ve(n, c, a);
      for (const h of ["from", "to"]) {
        const d = a[h], u = e.get(d);
        u ? u.type !== "node" ? n.error([...c, h], `${A(d)} is ${Mn(u.type)}, not a node.`, "Edges join nodes.") : u.level !== o.owner && n.error([...c, h], `The node ${A(d)} is ${Le(u.level)}, but this edge is ${Le(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...c, h], `No node with id ${A(d)}.`, oe(d, r) ?? `Nodes ${Le(o.owner)}: ${vt(r)}.`);
      }
      a.from === a.to && n.error([...c, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, l) => ve(n, [...o.path, "groups", l], a));
  }
  const s = e.nodeCount();
  Je(n, ["nodes"], s, Y.nodesPerScene, "nodes in the scene, all levels together");
}
class Ab {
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
      const i = [...this.model.objects.values()].filter((l) => l.hasInside).map((l) => l.id), a = this.refs.exists([...o, "open"], n.open, "open", i);
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${A(n.open)} has no "inside", so it cannot be opened.`, i.length > 0 ? `Nodes that can be opened: ${vt(i)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${A(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const r = n.send ?? [];
    r.length > Y.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(r.length)} packets in one step; up to ${String(Y.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), r.forEach((i, a) => this.checkPacket([...o, "send", a], i, a, s));
  }
  checkPacket(t, n, s, o) {
    const r = this.refs.sink;
    Ft(r, [...t, "label"], n.label, Y.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && r.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const i = this.model.get(n.path[0] ?? ""), a = i?.type === "node" ? i.level : void 0, l = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let c = !0;
    if (n.path.forEach((h, d) => {
      const u = [...t, "path", d], f = this.model.get(h);
      if (!f) {
        r.error(u, `No node with id ${A(h)}.`, oe(h, l)), c = !1;
        return;
      }
      if (f.type !== "node") {
        r.error(u, `${A(h)} is ${Mn(f.type)}, not a node.`, "A packet path lists nodes."), c = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        r.error(u, `${A(h)} is ${Le(f.level)}, but the packet starts ${Le(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), c = !1;
        return;
      }
      if (d > 0 && n.path[d - 1] === h) {
        r.error(u, `The path visits ${A(h)} twice in a row.`, "Remove the repeated id."), c = !1;
        return;
      }
      o.drawn.has(h) || (r.error(u, `${A(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), c = !1);
    }), !!c)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const d = n.path[h] ?? "", u = n.path[h + 1] ?? "", f = this.model.edgesJoining(d, u);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? r.error([...t, "path", h + 1], `The edge between ${A(d)} and ${A(u)} is not visible at this step.`, `Show ${A(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : r.error([...t, "path", h + 1], `No edge joins ${A(d)} and ${A(u)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Pb(e, t, n) {
  const s = n.sink;
  Oc(e, [], s);
  const o = new Qr(t);
  Tb(o, t, s), Ft(s, ["title"], t.title, Y.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, Y.summary, "The summary"), To(s, t.steps.length, n.inDeck);
  const r = new fn(o.index, t.steps, zc(o)), i = new Ab(o, r.refs(s));
  return t.steps.forEach((a, l) => i.check(l)), { model: o, states: r.states };
}
function Rb(e, t) {
  const n = 1 - t, s = n * n * n, o = 3 * n * n * t, r = 3 * n * t * t, i = t * t * t;
  return { x: s * e[0].x + o * e[1].x + r * e[2].x + i * e[3].x, y: s * e[0].y + o * e[1].y + r * e[2].y + i * e[3].y };
}
class ms {
  points;
  lengths;
  length;
  constructor(t) {
    this.points = t.length > 0 ? t : [{ x: 0, y: 0 }], this.lengths = [0];
    let n = 0;
    for (let s = 1; s < this.points.length; s++) {
      const o = this.points[s - 1], r = this.points[s];
      n += Math.hypot(r.x - o.x, r.y - o.y), this.lengths.push(n);
    }
    this.length = n;
  }
  at(t) {
    const n = Math.max(0, Math.min(1, t)) * this.length;
    let s = 0, o = this.lengths.length - 1;
    for (; s < o - 1; ) {
      const d = s + o >> 1;
      (this.lengths[d] ?? 0) <= n ? s = d : o = d;
    }
    const r = this.points[s], i = this.points[o] ?? r, a = this.lengths[s] ?? 0, c = (this.lengths[o] ?? a) - a, h = c > 0 ? (n - a) / c : 0;
    return { point: { x: r.x + (i.x - r.x) * h, y: r.y + (i.y - r.y) * h }, angle: Math.atan2(i.y - r.y, i.x - r.x) };
  }
}
function Tc(e, t = 16) {
  const n = [];
  return e.forEach((s, o) => {
    for (let r = o === 0 ? 0 : 1; r <= t; r++) n.push(Rb(s, r / t));
  }), n;
}
function ye(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const r of e)
    t = Math.min(t, r.x), n = Math.min(n, r.y), s = Math.max(s, r.x + r.width), o = Math.max(o, r.y + r.height);
  return { x: t, y: n, width: s - t, height: o - n };
}
function Pt(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function On(e, t) {
  const n = Math.min(e.x + e.width, t.x + t.width) - Math.max(e.x, t.x), s = Math.min(e.y + e.height, t.y + t.height) - Math.max(e.y, t.y);
  return n > 0 && s > 0 ? n * s : 0;
}
function Es(e, t, n) {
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
const Be = [0, 1];
function Yn(e, t, n, s, o) {
  const r = o.x + o.width, i = o.y + o.height;
  if (e < o.x && n < o.x || e > r && n > r || t < o.y && s < o.y || t > i && s > i) return !1;
  const a = n - e, l = s - t;
  return Be[0] = 0, Be[1] = 1, !Es(-a, e - o.x, Be) || !Es(a, r - e, Be) || !Es(-l, t - o.y, Be) || !Es(l, i - t, Be) ? !1 : Be[1] - Be[0] > 0.02;
}
const me = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function oa(e, t) {
  const n = Math.hypot(t.x - e.x, t.y - e.y);
  return n > 0 ? { x: (t.x - e.x) / n, y: (t.y - e.y) / n } : { x: 1, y: 0 };
}
function In(e, t) {
  const n = new ms([...e]), s = n.length;
  return t ? oa(n.at(Math.max(0, s - me.probe) / Math.max(1, s)).point, n.at(1).point) : oa(n.at(0).point, n.at(Math.min(s, me.probe) / Math.max(1, s)).point);
}
function Xe(e, t, n) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (n / 2);
}
function Ib(e, t, n, s, o) {
  const r = Math.hypot(n.x - e.x, n.y - e.y), i = Math.max(me.bend * r, o), a = { x: e.x + t.x * i, y: e.y + t.y * i }, l = { x: n.x - s.x * i, y: n.y - s.y * i }, c = [];
  for (let h = 1; h < me.curve; h++) {
    const d = h / me.curve, u = 1 - d, f = u * u * u, p = 3 * u * u * d, m = 3 * u * d * d, g = d * d * d;
    c.push({ x: f * e.x + p * a.x + m * l.x + g * n.x, y: f * e.y + p * a.y + m * l.y + g * n.y });
  }
  return c;
}
function ra(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function fr(e, t) {
  const n = pt((t + e.ein - e.a) / (2 * e.ein)), s = pt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, n - s);
}
function Cb(e) {
  const t = pt(e);
  return t * t * (3 - 2 * t);
}
function jb(e, t) {
  return e.peak > 0 ? Cb(fr(e, t) / e.peak) : 0;
}
function Lb(e) {
  const { path: t, lines: n, width: s, height: o } = e;
  if (n.length === 0 || n.length !== t.length - 1) return null;
  const r = n[0], i = n[n.length - 1], a = r[0], l = In(r, !1), c = Xe(l, s, o), h = e.room(t[0] ?? "", a, { x: -l.x, y: -l.y }), d = i[i.length - 1], u = In(i, !0), f = Xe(u, s, o), p = e.room(t[t.length - 1] ?? "", d, u), m = ra(c, h), g = ra(f, p), b = ia(e, m, g), y = be(me.settle), k = y * b.weighted / (1 - 2 * y), v = Math.max(0, Math.min(k, h - c - m)), w = Math.max(0, Math.min(k, p - f - g));
  return { ...v > 0 || w > 0 ? ia(e, m + v, g + w) : b, fadeIn: c - m, fadeOut: f - g };
}
function ia(e, t, n) {
  const { path: s, lines: o, width: r, height: i } = e, a = [];
  let l = 0;
  const c = (R) => {
    const G = a[a.length - 1];
    if (G) {
      const N = Math.hypot(R.x - G.x, R.y - G.y);
      if (N < 1e-6) return;
      l += N;
    }
    a.push(R);
  }, h = () => l, d = o[0], u = d[0], f = In(d, !1), p = Xe(f, r, i);
  c({ x: u.x - f.x * t, y: u.y - f.y * t });
  const m = [], g = [];
  o.forEach((R, G) => {
    const N = R[0], lt = R[R.length - 1];
    if (G > 0) {
      const rt = m[G - 1], et = In(R, !1), it = me.turn * Math.max(Xe(rt.d, r, i), Xe(et, r, i)), st = rt.d.x * et.x + rt.d.y * et.y < -0.5;
      for (const dt of Ib(rt.p, rt.d, N, et, st ? it : 0)) c(dt);
    }
    c(N), g.push({ p: N, d: In(R, !1), at: h() });
    for (const rt of R) c(rt);
    m.push({ p: lt, d: In(R, !0), at: h() });
  });
  const b = m[m.length - 1], y = Xe(b.d, r, i);
  c({ x: b.p.x + b.d.x * n, y: b.p.y + b.d.y * n });
  const k = new ms(a), v = 0, w = k.length, M = [], O = g[0];
  M.push({ node: s[0] ?? "", a: -1e9, b: O.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let R = 1; R < s.length - 1; R++) {
    const G = m[R - 1], N = g[R];
    M.push({ node: s[R] ?? "", a: G.at, b: N.at, ein: Xe(G.d, r, i), eout: Xe(N.d, r, i), peak: 1, first: !1, last: !1 });
  }
  M.push({ node: s[s.length - 1] ?? "", a: b.at, b: me.far, ein: y, eout: y, peak: 1, first: !1, last: !0 });
  for (const R of M) {
    let G = 0;
    const N = Math.max(v, R.a - R.ein), lt = Math.min(w, R.b + R.eout);
    for (let rt = N; rt <= lt; rt += 1) G = Math.max(G, fr(R, rt));
    G = Math.max(G, fr(R, lt)), R.peak = G;
  }
  const S = [];
  for (const R of M) {
    if (R.first || R.last) continue;
    const G = R.a + R.ein, N = R.b - R.eout;
    N > G && S.push({ from: G, to: N });
  }
  const T = [];
  let _ = v, P = 0;
  for (const R of S)
    R.from > _ && (T.push({ from: _, to: R.from, weight: 1, at: P }), P += R.from - _), T.push({ from: R.from, to: R.to, weight: me.inside, at: P }), P += (R.to - R.from) * me.inside, _ = R.to;
  return w > _ && (T.push({ from: _, to: w, weight: 1, at: P }), P += w - _), { line: k, start: v, end: w, spans: M, stretches: T, weighted: P, fadeIn: 0, fadeOut: 0 };
}
function Nb(e, t) {
  const n = pt(t) * e.weighted;
  let s = e.stretches[0];
  for (const o of e.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : e.start;
}
function Zb(e, t, n, s) {
  const o = Nb(e, t), r = /* @__PURE__ */ new Map();
  for (const l of e.spans) {
    let c = jb(l, o);
    l.first && (c *= pt(n)), l.last && s < 1 && (c = pt(s)), c > (r.get(l.node) ?? 0) && r.set(l.node, c);
  }
  let i = 1;
  s < 1 ? i = 0 : (e.fadeIn > 0 && (i = Math.min(i, pt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (i = Math.min(i, pt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: i, lights: r };
}
function aa(e, t, n) {
  return xn(e, t, n) ? se(n) : null;
}
function ti(e, t, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  if (se(t) === null && se(n) === null) return r;
  for (const i of e.objects.values()) {
    if (i.type !== "edge") continue;
    const a = aa(e, i.id, t), l = aa(e, i.id, n);
    if (a === null && l === null) continue;
    const c = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (d, u) => {
      d === null ? c.line += u : c.stubs.set(d, (c.stubs.get(d) ?? 0) + u);
    };
    a === l ? h(l, 1) : (h(a, s), h(l, o)), r.set(i.id, c);
  }
  return r;
}
function Ac(e, t, n, s, o, r) {
  const i = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = o.byId.get("open"), h = c ? ne(c, i) : 1, d = t.objectFrames(n, i, o, r, (v, w) => r === "reduced" ? h : pt(w ? 2 * h - 1 : 2 * h)), u = /* @__PURE__ */ new Map();
  for (const v of e.objects.values()) {
    if (!v.hasInside) continue;
    const w = a.lasting.openNodes.has(v.id), M = l.lasting.openNodes.has(v.id);
    let O = M ? 1 : 0;
    c && w !== M && (r === "reduced" ? O = M ? h : 1 - h : O = M ? be(pt(2 * h)) : 1 - be(pt(2 * h - 1))), u.set(v.id, O);
  }
  const f = c ? r === "reduced" ? 1 - h : 1 - pt(2 * h) : 0, p = c ? r === "reduced" ? h : pt(2 * h - 1) : 1, m = ti(e, a.lasting, l.lasting, f, p), g = /* @__PURE__ */ new Map(), b = [], y = [];
  for (const v of l.moment.packets) {
    const w = o.byId.get(`packet:${String(v.index)}`);
    if (!w) continue;
    const M = e.get(v.path[0] ?? "")?.level ?? null, O = { key: `packet:${String(v.index)}`, level: M, hops: v.hops, label: v.label, tone: v.tone };
    if (r === "reduced") {
      if (i < w.start) continue;
      const T = pt((i - w.start) / Et.reduced);
      b.push({ ...O, fraction: 1, opacity: T, still: !0, lead: 1, tail: 1 });
      for (const _ of v.hops) _.edge !== null && g.set(_.edge, Math.max(g.get(_.edge) ?? 0, T));
      continue;
    }
    const S = Jh(o, w, i);
    S !== null && (S < w.duration ? b.push({ ...O, fraction: be(S / w.duration), opacity: 1, still: !1, lead: pt(S / me.lead), tail: 1 }) : S < w.duration + me.tail && y.push({ ...O, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (S - w.duration) / me.tail }));
  }
  let k = r === "full" && (b.length > 0 || o.packetSpan !== null || l.pulse.length > 0);
  if (r === "full" && !k) {
    for (const [v, w] of l.objects)
      if (w.status === "busy" && l.drawn.has(v)) {
        k = !0;
        break;
      }
  }
  return {
    common: t.commonFrame(n, i, o, r),
    loops: k,
    step: n,
    t: i,
    motion: r,
    objects: d,
    open: u,
    forms: m,
    highlight: g,
    packets: b,
    landings: y,
    busyPhase: Jr(i, r)
  };
}
function pr(e, t, n, s, o, r) {
  const i = t.state(n), a = t.settled(n, s, o, r), l = /* @__PURE__ */ new Map();
  for (const c of e.objects.values()) c.hasInside && l.set(c.id, i.lasting.openNodes.has(c.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: l, forms: ti(e, i.lasting, i.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function Db(e, t, n, s) {
  if (s === n.lasting) return n;
  const o = t.gate, r = o ? (p) => o(p, s) : null, i = Sc(e, t, s), a = (p) => i.containers(p), l = oo(e, n.objects, r, a), c = r ? oo(e, n.objects, null, a) : l, h = t.drawn, d = h ? new Set([...l].filter((p) => h(p, s, l))) : l, f = t.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: l, placed: c, drawn: d, graph: i, region: f, emphasis: Mc(n.focus, i, l), lasting: s };
}
const mr = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Pc = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', I = {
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
}, Fb = 0.31;
function gs(e) {
  return Fb * e;
}
function Wb(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? Pc : mr}`;
}
function Rc(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const Ic = "http://www.w3.org/2000/svg", la = /* @__PURE__ */ new WeakMap();
function $(e) {
  return (Math.round(e * 100) / 100).toString();
}
function C(e, t, n) {
  let s = la.get(e);
  s || (s = /* @__PURE__ */ new Map(), la.set(e, s));
  const o = n === null ? null : typeof n == "number" ? $(n) : n, r = s.get(t);
  if (o === null) {
    if (r === void 0) return;
    s.delete(t), e.removeAttribute(t);
    return;
  }
  r !== o && (s.set(t, o), e.setAttribute(t, o));
}
function q(e, t) {
  const n = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  C(e, "opacity", n === 1 ? null : n), C(e, "visibility", n === 0 ? "hidden" : null);
}
function Gb(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function z(e, t, n = {}, s) {
  const o = e.createElementNS(Ic, t);
  for (const [r, i] of Object.entries(n)) C(o, r, i);
  return s && s.appendChild(o), o;
}
function Kt(e, t, n = 1) {
  const s = `translate(${$(e)} ${$(t)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function Nt(e, t, n, s) {
  const o = { d: n };
  return s && (o.class = s), z(e, "path", o, t);
}
function Cc(e, t) {
  const n = z(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      Nt(e, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), z(e, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
      break;
    case "function":
      Nt(e, n, "M10.8 2.4C8.6 1.8 7.6 3 7.3 5L6.1 12.2C5.8 14 4.8 14.6 3.2 14"), Nt(e, n, "M4.6 6.6H10");
      break;
    case "worker":
      Nt(e, n, "M13 8A5 5 0 1 1 11.4 4.4"), Nt(e, n, "M11.8 1.8 11.6 4.6 8.8 4.4");
      break;
    case "agent":
      Nt(e, n, "M8 1.8 9.5 6.5 14.2 8 9.5 9.5 8 14.2 6.5 9.5 1.8 8 6.5 6.5Z");
      break;
    case "client":
      z(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Nt(e, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Nt(e, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Nt(e, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Nt(e, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      z(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Nt(e, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      z(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), z(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Nt(e, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      z(e, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Nt(e, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      z(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Po(e, t) {
  const n = z(e, "g", { class: `rv-status rv-status-${t}` }), s = [];
  switch (t) {
    case "active":
      z(e, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      z(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(z(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      z(e, "circle", { r: 8, class: "rv-chip" }, n), Nt(e, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      z(e, "circle", { r: 8, class: "rv-chip-strong" }, n), Nt(e, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      z(e, "circle", { r: 8, class: "rv-chip" }, n), Nt(e, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function ln(e, t) {
  const n = z(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      z(e, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Nt(e, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      z(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Nt(e, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      z(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Nt(e, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Hb(e) {
  const t = z(e, "g", { class: "rv-open-sign" });
  z(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    z(e, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function Bb(e) {
  const t = z(e, "g", { class: "rv-chevron" });
  return z(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), Nt(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const Ub = 0.35, Ln = { height: 19, pad: 16, overhang: 8 };
function xe(e, t) {
  return Math.ceil(t.width(e, I.badge)) + Ln.pad;
}
function re(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function ke(e) {
  return 1 - (1 - Ub) * e.dim;
}
function Vt(e, t, n, s, o) {
  const r = Math.min(o, n / 2, s / 2);
  return `M${$(e + r)} ${$(t)}H${$(e + n - r)}A${$(r)} ${$(r)} 0 0 1 ${$(e + n)} ${$(t + r)}V${$(t + s - r)}A${$(r)} ${$(r)} 0 0 1 ${$(e + n - r)} ${$(t + s)}H${$(e + r)}A${$(r)} ${$(r)} 0 0 1 ${$(e)} ${$(t + s - r)}V${$(t + r)}A${$(r)} ${$(r)} 0 0 1 ${$(e + r)} ${$(t)}Z`;
}
function jt(e) {
  return e.from === e.to ? [[e.from, 0], [e.to, 1]] : [[e.from, 1 - e.p], [e.to, e.p]];
}
const Kn = {
  still: 7,
  start: 3,
  grow: 13,
  alpha: 0.75,
  alphaStill: 0.5
};
class Ge {
  constructor(t, n, s = "rv-ring") {
    this.doc = t, this.parent = n, this.cls = s;
  }
  doc;
  parent;
  cls;
  paths = [];
  draw(t, n) {
    for (; this.paths.length < t.length; ) this.paths.push(z(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const r = t[o];
      if (!r) {
        q(s, 0);
        return;
      }
      const i = r.still ? Kn.still : Kn.start + Kn.grow * r.phase, a = n(i);
      C(s, "d", a.d), C(s, "transform", a.transform ?? null), q(s, (r.still ? Kn.alphaStill : Kn.alpha * (1 - r.phase)) * r.opacity);
    });
  }
}
class we {
  constructor(t, n, s, o) {
    this.doc = t, this.order = s, this.build = o, this.group = z(t, "g", {}, n);
  }
  doc;
  order;
  build;
  group;
  cache = /* @__PURE__ */ new Map();
  get(t) {
    let n = this.cache.get(t);
    if (!n) {
      const s = this.build(this.doc, t);
      if (!s) return null;
      n = s;
      const o = this.order.indexOf(t);
      let r = null, i = 1 / 0;
      for (const [a, l] of this.cache) {
        const c = this.order.indexOf(a);
        c > o && c < i && (r = l.element, i = c);
      }
      this.group.insertBefore(n.element, r), this.cache.set(t, n);
    }
    return n;
  }
  draw(t, n, s) {
    C(this.group, "transform", `${Kt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [r, i] of this.cache) o.has(r) || q(i.element, 0);
    for (const [r, i] of o) {
      const a = this.get(r);
      a && (q(a.element, i), a.dots.forEach((l, c) => {
        const h = Math.sin(2 * Math.PI * (s - c * 0.16));
        C(l, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), q(l, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Vn {
  constructor(t, n, s) {
    this.env = s, this.group = z(t, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const r = z(t, "g", {}, this.group), i = z(t, "rect", { class: "rv-badge-box", height: Ln.height, y: -19 / 2, rx: Ln.height / 2 }, r), a = z(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: gs(I.badge.size) }, r);
      this.pills.push({ root: r, box: i, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(t, n) {
    C(this.group, "transform", Kt(n.x, n.y, n.scale)), [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ].forEach(([o, r], i) => {
      const a = this.pills[i];
      if (!a) return;
      if (o === null || r <= 0) {
        q(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = xe(o, this.env.measure));
      const l = n.align === "end" ? Ln.overhang - a.width : -8;
      C(a.box, "x", l), C(a.box, "width", a.width), C(a.text, "x", l + a.width / 2), q(a.root, r);
    });
  }
}
const Vb = new Set("iljtf.,;:'|!()[]{} "), qb = new Set("mwMW@%");
function Xb(e) {
  return e === " " || Vb.has(e) ? 0.3 : qb.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const ro = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let n = 0;
    for (const s of e) n += Xb(s);
    return n * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function Yb(e) {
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
  if (!t) return ro;
  const n = t, s = /* @__PURE__ */ new Map();
  return {
    width(o, r) {
      const i = Wb(r), a = `${i}\0${o}`, l = s.get(a);
      if (l !== void 0) return l;
      n.font = i;
      const c = n.measureText(o).width;
      return s.set(a, c), c;
    }
  };
}
function Qt(e, t, n, s) {
  const o = e.split(/\s+/).filter((a) => a.length > 0);
  if (o.length === 0) return [""];
  const r = [];
  let i = "";
  for (const a of o) {
    const l = i === "" ? a : `${i} ${a}`;
    if (i === "" || s.width(l, t) <= n) {
      i = l;
      continue;
    }
    r.push(i), i = a;
  }
  return i !== "" && r.push(i), r;
}
function We(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, n.width(o, t));
  return s;
}
class Jt {
  constructor(t, n, s, o, r) {
    this.doc = t, this.font = o, this.measure = r, this.group = z(t, "g", {}, n), this.text = z(t, "text", { class: s }, this.group);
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
      for (this.current = t, this.lines = t === null ? [] : Qt(t, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(z(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => Gb(s, this.lines[o] ?? ""));
    }
    C(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      C(s, "x", n.x), C(s, "y", n.y + o * n.line + n.line / 2 + gs(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(t, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(z(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, r) => {
        const i = this.widths[r] ?? 0;
        if (r >= this.lines.length || t <= 0) {
          q(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - i / 2 : s.x - i, l = s.y + r * s.line + s.line / 2 + 0.5;
        C(o, "x1", a - 1), C(o, "x2", a + i + 1), C(o, "y1", l), C(o, "y2", l), q(o, t);
      });
    }
  }
  opacity(t) {
    q(this.group, t);
  }
  fill(t) {
    C(this.text, "style", t === null ? null : `fill: ${t}`);
  }
}
const Mt = { length: 8, half: 4.6, back: 1 }, qe = {
  width: 1.5,
  dataWidth: 2,
  activeExtra: 1.2,
  glyphScale: 0.9,
  markInset: 7,
  halo: { start: 4, grow: 18, still: 10, alpha: 0.4, alphaStill: 0.28 },
  samples: 20
};
function jc(e, t, n) {
  const s = (r) => ({ x: r.x + t, y: r.y + n }), o = (r) => r ? { ...r, x: r.x + t, y: r.y + n } : null;
  return {
    segments: e.segments.map((r) => r.map(s)),
    mid: s(e.mid),
    axis: e.axis,
    label: o(e.label),
    labelAside: o(e.labelAside),
    end: s(e.end),
    endDirection: e.endDirection,
    start: s(e.start)
  };
}
function Kb(e) {
  const t = e.segments.map((m) => [...m]), n = t[t.length - 1], s = e.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Mt.length, y: n[3].y - s.y * Mt.length }, n[2] = { x: n[2].x - s.x * Mt.length * 0.5, y: n[2].y - s.y * Mt.length * 0.5 });
  let o = "";
  t.forEach((m, g) => {
    g === 0 && (o += `M${$(m[0].x)} ${$(m[0].y)}`), o += `C${$(m[1].x)} ${$(m[1].y)} ${$(m[2].x)} ${$(m[2].y)} ${$(m[3].x)} ${$(m[3].y)}`;
  });
  const r = e.end, i = { x: r.x - s.x * (Mt.length + Mt.back), y: r.y - s.y * (Mt.length + Mt.back) }, a = { x: -s.y, y: s.x }, l = `M${$(r.x)} ${$(r.y)}L${$(i.x + a.x * Mt.half)} ${$(i.y + a.y * Mt.half)}L${$(i.x - a.x * Mt.half)} ${$(i.y - a.y * Mt.half)}Z`, c = Tc(e.segments, qe.samples);
  let h = 0, d = 1 / 0;
  c.forEach((m, g) => {
    const b = Math.hypot(m.x - e.mid.x, m.y - e.mid.y);
    b < d && (d = b, h = g);
  });
  const u = c[Math.max(0, h - 1)] ?? e.mid, f = c[Math.min(c.length - 1, h + 1)] ?? e.mid, p = new ms(c);
  return { samples: c, line: o, arrow: l, mid: e.mid, angle: Math.atan2(f.y - u.y, f.x - u.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class ei {
  constructor(t, n, s, o, r, i, a, l = "rv-edge") {
    this.doc = t, this.id = s, this.route = o, this.style = r, this.labelBox = i, this.geometry = Kb(o), this.root = z(t, "g", { class: l, "data-id": s }, n), this.highlight = z(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = z(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: z(t, "path", { class: `rv-edge-line rv-s-${r}`, d: this.geometry.line }, this.root),
        arrow: z(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Jt(t, this.root, "rv-edge-label", I.edgeLabel, a.measure)), this.extra = z(t, "g", {}, this.root), this.mark = new we(t, this.root, Fe, (c, h) => ({ element: ln(c, h), dots: [] })), this.status = new we(t, this.root, Xr, (c, h) => h === "active" ? { element: Bb(c), dots: [] } : h === "error" || h === "off" ? Po(c, h) : null);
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
  draw(t, n, s = 1) {
    const o = t.visible * ke(t) * s;
    if (q(this.root, o), o <= 0) return;
    q(this.highlight, n);
    const r = re(t.status, "active");
    jt(t.mark).forEach(([u, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== u && (m.mark = u, C(m.line, "class", `rv-edge-line rv-s-${this.style}${u ? ` rv-m-${u}` : ""}`), C(m.arrow, "class", `rv-arrow${u ? ` rv-m-${u}` : ""}`)), C(m.line, "style", r > 0 ? `stroke-width: ${$((this.style === "data" ? qe.dataWidth : qe.width) + qe.activeExtra * r)}px` : null), q(m.line, f), q(m.arrow, f));
    });
    const i = re(t.mark, "removed"), a = this.labelRect(1 - re(t.status, "idle")), l = this.labelBox?.markRoom ?? 0;
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const g = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, y = g ? a.x + l + (a.width - l - b) / 2 : a.x + l;
      m.set(u, { x: y, y: a.y, anchor: "start", width: b + 1, line: I.edgeLabel.line }), m.opacity(f), m.strike(i);
    });
    const c = a ? { x: a.x + qe.markInset, y: a.y + I.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: c.x, y: c.y, scale: a ? qe.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: qe.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(z(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
    const d = qe.halo;
    this.rings.forEach((u, f) => {
      const p = t.pulses[f];
      if (!p) {
        q(u, 0);
        return;
      }
      C(u, "style", `stroke-width: ${$(p.still ? d.still : d.start + d.grow * p.phase)}px`), q(u, (p.still ? d.alphaStill : d.alpha * (1 - p.phase)) * p.opacity);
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
function ca(e, t) {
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
      const b = g[m.next++], y = o.get(b.to) ?? 0;
      y === 1 ? s.add(b.id) : y === 0 && (o.set(b.to, 1), p.push({ id: b.to, next: 0 }));
    }
  }
  const r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const f of e)
    r.set(f, []), i.set(f, []);
  for (const f of t) {
    const [p, m] = s.has(f.id) ? [f.to, f.from] : [f.from, f.to];
    r.get(p)?.push(m), i.get(m)?.push(p);
  }
  const a = new Map(e.map((f) => [f, i.get(f)?.length ?? 0])), l = e.filter((f) => a.get(f) === 0), c = [];
  for (; l.length > 0; ) {
    const f = l.shift();
    c.push(f);
    for (const p of r.get(f) ?? []) {
      const m = (a.get(p) ?? 0) - 1;
      a.set(p, m), m === 0 && l.push(p);
    }
  }
  const h = new Set(c);
  for (const f of e) h.has(f) || c.push(f);
  const d = /* @__PURE__ */ new Map();
  for (const f of c) {
    let p = 0;
    for (const m of i.get(f) ?? []) p = Math.max(p, (d.get(m) ?? 0) + 1);
    d.set(f, p);
  }
  for (let f = 0; f < Z.balancePasses; f++) {
    const p = f % 2 === 0 ? c.slice().reverse() : c;
    for (const m of p) {
      const g = i.get(m) ?? [], b = r.get(m) ?? [];
      if (g.length === 0 && b.length === 0) continue;
      const y = g.length > 0 ? Math.max(...g.map((M) => d.get(M) ?? 0)) + 1 : -1 / 0, k = b.length > 0 ? Math.min(...b.map((M) => d.get(M) ?? 0)) - 1 : 1 / 0;
      if (y > k) continue;
      const v = [...g.map((M) => (d.get(M) ?? 0) + 1), ...b.map((M) => (d.get(M) ?? 0) - 1)].sort((M, O) => M - O), w = v[Math.floor((v.length - 1) / 2)] ?? 0;
      d.set(m, Math.min(k, Math.max(y, w)));
    }
  }
  const u = Math.min(0, ...d.values());
  for (const [f, p] of d) d.set(f, p - u);
  return { rank: d, reversed: s };
}
function Lc(e, t = "units") {
  const n = e.nodes.map((S) => S.id), s = new Set(n), o = new Set(e.groups.map((S) => S.id)), r = /* @__PURE__ */ new Map();
  for (const S of e.nodes) r.set(S.id, t === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const i = e.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], l = /* @__PURE__ */ new Set();
  for (const S of e.nodes) {
    const T = r.get(S.id);
    l.has(T) || (l.add(T), a.push(T));
  }
  const c = [];
  for (const S of i) {
    const T = r.get(S.from), _ = r.get(S.to);
    T !== _ && c.push({ id: S.id, from: T, to: _ });
  }
  const h = ca(a, c), d = /* @__PURE__ */ new Set();
  for (const S of c)
    d.add(S.from), d.add(S.to);
  const u = a.filter((S) => !d.has(S));
  if (u.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([_]) => d.has(_)).map(([, _]) => _)) + 1, T = d.size > 0 ? S : Math.ceil(Math.sqrt(u.length * 1.6));
    u.forEach((_, P) => h.rank.set(_, P % Math.max(1, T)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const T = e.nodes.filter((N) => r.get(N.id) === S).map((N) => N.id), _ = new Set(T), P = i.filter((N) => _.has(N.from) && _.has(N.to)).map((N) => ({ id: N.id, from: N.from, to: N.to })), R = ca(T, P);
    let G = 0;
    for (const N of T) {
      const lt = R.rank.get(N) ?? 0;
      p.set(N, lt), G = Math.max(G, lt);
    }
    f.set(S, G + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const T = h.rank.get(S) ?? 0;
    m.set(T, Math.max(m.get(T) ?? 1, f.get(S) ?? 1));
  }
  const g = /* @__PURE__ */ new Map(), b = [];
  let y = 0;
  for (const S of [...m.keys()].sort((T, _) => T - _))
    g.set(S, y), y > 0 && b.push(y), y += m.get(S) ?? 1;
  const k = /* @__PURE__ */ new Map();
  for (const S of n) {
    const T = r.get(S);
    k.set(S, (g.get(h.rank.get(T) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const S of i) (k.get(S.from) ?? 0) > (k.get(S.to) ?? 0) && v.add(S.id);
  const w = Math.max(0, y - 1);
  if (t === "units") return { rank: k, reversed: v, breaks: b, maxRank: w };
  const M = /* @__PURE__ */ new Map();
  for (const S of e.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const T = k.get(S.id) ?? 0, _ = M.get(S.group);
    M.set(S.group, _ ? [Math.min(_[0], T), Math.max(_[1], T)] : [T, T]);
  }
  const O = [];
  for (let S = 1; S <= w; S++) [...M.values()].some(([T, _]) => T < S && S <= _) || O.push(S);
  return { rank: k, reversed: v, breaks: O, maxRank: w };
}
function yn(e, t) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(e) && n(t) ? Z.nodeGap : n(e) || n(t) ? (Z.nodeGap + Z.dummyGap) / 2 : Z.dummyGap;
}
function Jb(e) {
  const t = e.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((x) => x.id));
  for (const { node: x, layer: j } of e.nodes) {
    const W = t ? x.height : x.width, D = { key: `n:${x.id}`, kind: "node", layer: j, c: W, m: t ? x.width : x.height, anchor: W / 2, group: x.group !== null && o.has(x.group) ? x.group : null, node: x, pos: 0, offset: 0 };
    n.push(D), s.set(D.key, D);
  }
  for (const x of e.anchors) {
    const j = Math.max(Z.thin, Z.corridorShare * x.corridor), W = { key: x.key, kind: "anchor", layer: x.layer, c: j, m: 0, anchor: j / 2, group: null, pos: 0, offset: 0, ...x.pin ? { pin: x.pin } : {} };
    n.push(W), s.set(W.key, W);
  }
  const r = /* @__PURE__ */ new Map();
  for (const x of n) {
    if (x.group === null) continue;
    const j = r.get(x.group);
    r.set(x.group, j ? { first: Math.min(j.first, x.layer), last: Math.max(j.last, x.layer) } : { first: x.layer, last: x.layer });
  }
  const i = Math.min(0, ...n.map((x) => x.layer));
  for (const x of e.groups)
    r.has(x.id) || (n.push({ key: `h:${x.id}:${String(i)}`, kind: "hold", layer: i, c: 0, m: 0, anchor: 0, group: x.id, pos: 0, offset: 0 }), r.set(x.id, { first: i, last: i }));
  const a = [];
  for (const x of e.edges) {
    const j = s.get(x.from), W = s.get(x.to);
    if (!j || !W || j.layer >= W.layer) continue;
    const D = x.edge, B = j.group, F = W.group, H = j.layer, at = W.layer, ut = (H + at) / 2;
    let _t = H + 1;
    for (let mt = H + 1; mt < at; mt += 2) Math.abs(mt - ut) < Math.abs(_t - ut) && (_t = mt);
    const It = [j];
    let ae = null, Te = null;
    const Gt = Math.max(Z.lineHalf, Z.corridorShare * 0.5 * D.corridor);
    for (let mt = H + 1; mt < at; mt++) {
      let qt = null;
      const pn = B !== null ? r.get(B) : void 0, He = F !== null ? r.get(F) : void 0;
      if (B !== null && B === F) qt = B;
      else {
        const ce = pn !== void 0 && mt <= pn.last, qn = He !== void 0 && mt >= He.first;
        ce && qn ? qt = mt - H <= at - mt ? B : F : ce ? qt = B : qn && (qt = F);
      }
      let Ae;
      if (mt === _t && x.labelled && D.label) {
        const ce = D.labelGap + D.statusRoom;
        Ae = t ? { key: `l:${D.id}`, kind: "label", layer: mt, c: D.label.height + ce + Gt, m: D.label.width + 2 * Z.labelPadMain, anchor: D.label.height + ce, group: qt, pos: 0, offset: 0 } : { key: `l:${D.id}`, kind: "label", layer: mt, c: Gt + ce + D.label.width, m: D.label.height + 2 * Z.labelPadMain, anchor: Gt, group: qt, pos: 0, offset: 0 }, ae = Ae;
      } else {
        const ce = Math.max(Z.thin, Z.corridorShare * D.corridor);
        Ae = { key: `d:${D.id}:${String(mt)}`, kind: "dummy", layer: mt, c: ce, m: 0, anchor: ce / 2, group: qt, pos: 0, offset: 0 };
      }
      mt === _t && (Te = Ae), n.push(Ae), It.push(Ae);
    }
    It.push(W), a.push({ id: D.id, edge: D, elements: It, labelEl: ae, midEl: Te ?? j });
  }
  const l = new Map(e.groups.map((x) => [x.id, x.labelWidth])), c = e.flip === !0 && !t, h = t || c ? 0 : Z.groupHeader, d = c ? Z.groupHeader : 0;
  if (!t)
    for (const [x, j] of r) {
      const W = c ? a.some((B) => B.elements.some((F, H) => H + 1 < B.elements.length && F.layer === j.last && F.group === x && B.elements[H + 1].group !== x)) : a.some((B) => B.elements.some((F, H) => H > 0 && F.layer === j.first && F.group === x && B.elements[H - 1].group !== x)), D = c ? j.last : j.first;
      W && n.push({ key: `t:${x}`, kind: "title", layer: D, c: l.get(x) ?? 0, m: 0, anchor: 0, group: x, pos: 0, offset: 0 });
    }
  const u = Math.min(...n.map((x) => x.layer)), f = Math.max(...n.map((x) => x.layer));
  for (const [x, j] of r)
    for (let W = j.first; W <= j.last; W++)
      n.some((D) => D.layer === W && D.group === x) || n.push({ key: `h:${x}:${String(W)}`, kind: "hold", layer: W, c: 0, m: 0, anchor: 0, group: x, pos: 0, offset: 0 });
  const p = Array.from({ length: f - u + 1 }, () => []);
  for (const x of n) p[x.layer - u]?.push(x);
  const m = (x) => x - u, g = /* @__PURE__ */ new Map(), b = /* @__PURE__ */ new Map(), y = /* @__PURE__ */ new Map(), k = (x, j, W) => {
    let D = y.get(x);
    D || (D = /* @__PURE__ */ new Map(), y.set(x, D)), D.set(j, W);
  };
  for (const x of a)
    for (let j = 0; j + 1 < x.elements.length; j++) {
      const W = x.elements[j], D = x.elements[j + 1];
      b.set(W, [...b.get(W) ?? [], D]), g.set(D, [...g.get(D) ?? [], W]);
      const B = W.kind !== "node" && D.kind !== "node" ? 8 : W.kind !== "node" || D.kind !== "node" ? 2 : 1;
      k(W, D, B), k(D, W, B);
    }
  const v = e.nodes.map(({ node: x }) => s.get(`n:${x.id}`)).filter((x) => x !== void 0);
  nv(p, g, b, v, a);
  const w = /* @__PURE__ */ new Map();
  for (const [x, j] of r) w.set(x, { group: x, first: j.first, last: j.last, members: n.filter((W) => W.group === x), size: 0, top: 0 });
  ov(p, a, w, m), rv(a);
  for (const x of w.values()) iv(x, p, m, g, b, y, t, l.get(x.group) ?? 0);
  av(p, w, g, b, y);
  const M = (x) => {
    if (x.group !== null) {
      const j = w.get(x.group);
      if (j) return j.top + x.offset;
    }
    return x.pos;
  };
  lv(a, p, m, w, M);
  const O = cv(a, M), S = /* @__PURE__ */ new Map();
  for (const x of a) {
    const j = x.elements[0], W = x.elements[x.elements.length - 1], D = [{ layer: j.layer, m: 0, c: O.get(`out:${x.id}`) ?? M(j) + j.anchor, el: j, side: "start" }];
    for (let B = 1; B + 1 < x.elements.length; B++) {
      const F = x.elements[B], H = M(F) + F.anchor;
      F.kind === "label" ? D.push({ layer: F.layer, m: 0, c: H, el: F, side: "start" }, { layer: F.layer, m: 0, c: H, el: F, side: "end" }) : D.push({ layer: F.layer, m: 0, c: H, el: F, side: "through" });
    }
    D.push({ layer: W.layer, m: 0, c: O.get(`in:${x.id}`) ?? M(W) + W.anchor, el: W, side: "end" });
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
    S.set(x.id, D);
  }
  const T = [];
  for (const [x, j] of S)
    for (let W = 0; W + 1 < j.length; W++) {
      const D = j[W], B = j[W + 1];
      D.layer === B.layer || Math.abs(D.c - B.c) < 0.5 || T.push({ chain: x, index: W, layer: D.layer, a: D, b: B, lo: 0, hi: 0, lane: 0 });
    }
  const _ = /* @__PURE__ */ new Map();
  for (const x of T) _.set(x.layer, [..._.get(x.layer) ?? [], x]);
  const P = /* @__PURE__ */ new Map(), R = (x, j) => x.el.kind === "node" ? j === "start" ? Z.startClear : Z.endClear : x.el.kind === "label" ? Z.corner : 0;
  for (const [x, j] of _) {
    const W = Qb(j.map((B) => [Math.min(B.a.c, B.b.c) - Z.laneGap / 2, Math.max(B.a.c, B.b.c) + Z.laneGap / 2]));
    let D = Math.max(...j.map((B) => R(B.a, "start") + R(B.b, "end"))) + 2 * Z.corner + (W - 1) * Z.laneGap;
    for (const B of w.values())
      B.last === x && (D += Z.groupPad + Z.bendClear + d), B.first === x + 1 && (D += Z.groupPad + Z.bendClear + h);
    P.set(m(x + 1), D);
  }
  const G = p.map((x) => Math.max(0, ...x.map((j) => j.m))), N = /* @__PURE__ */ new Map(), lt = /* @__PURE__ */ new Map();
  for (const x of w.values())
    N.set(x.group, Z.groupPad + h), lt.set(x.group, Z.groupPad + d);
  const rt = [...w.values()].map((x) => ({ ...x, first: m(x.first), last: m(x.last) })), et = [];
  for (const x of a) {
    const j = x.elements[0], W = x.elements[x.elements.length - 1], D = x.edge.run ?? 0;
    D > 0 && j.kind === "node" && W.kind === "node" && et.push({ a: m(j.layer), b: m(W.layer), half: (j.m + W.m) / 2, run: D });
  }
  let it = da(p, G, rt, N, lt, t, P, et);
  if (t) {
    let x = !1;
    for (const j of rt) {
      const W = ua(j, it, G, lt) - ha(j, it, G, N), D = (l.get(j.group) ?? 0) + 2 * Z.groupPad;
      if (W < D) {
        const B = (D - W) / 2;
        N.set(j.group, (N.get(j.group) ?? 0) + B), lt.set(j.group, (lt.get(j.group) ?? 0) + B), x = !0;
      }
    }
    x && (it = da(p, G, rt, N, lt, t, P, et));
  }
  const st = (x) => it[m(x.layer)] ?? 0, dt = /* @__PURE__ */ new Map();
  for (const x of v) dt.set(x.node?.id ?? x.key, { m: st(x) - x.m / 2, c: M(x), mw: x.m, cw: x.c });
  const X = /* @__PURE__ */ new Map();
  for (const x of rt) {
    const j = ha(x, it, G, N), W = ua(x, it, G, lt);
    let D = 1 / 0, B = -1 / 0;
    for (const ut of x.members) {
      if (ut.kind === "hold" || ut.kind === "title") continue;
      const _t = it[m(ut.layer)] ?? 0;
      D = Math.min(D, _t - ut.m / 2), B = Math.max(B, _t + ut.m / 2);
    }
    let F = D === 1 / 0 ? j : D - Z.groupPad - h, H = B === -1 / 0 ? W : B + Z.groupPad + d;
    const at = t ? (l.get(x.group) ?? 0) + 2 * Z.groupPad : 0;
    if (H - F < at) {
      const ut = (at - (H - F)) / 2;
      F = Math.max(j, F - ut), H = Math.min(W, Math.max(H + ut, F + at));
    }
    X.set(x.group, { m: F, c: x.top, mw: H - F, cw: x.size });
  }
  for (const x of S.values())
    for (const j of x) {
      const W = j.el, D = st(W), B = W.node?.attach, F = j.c - M(W);
      W.kind === "node" ? j.m = j.side === "start" ? D + W.m / 2 - (B?.far(F, W.c) ?? 0) : D - W.m / 2 + (B?.near(F, W.c) ?? 0) : W.kind === "label" ? j.m = j.side === "start" ? D - W.m / 2 : D + W.m / 2 : j.m = D;
    }
  const K = /* @__PURE__ */ new Map();
  for (const x of a) for (const j of x.elements) j.kind !== "node" && K.set(j, x.id);
  const wt = [...X.values()];
  for (const x of T) {
    const j = Math.min(x.a.c, x.b.c) - Z.bendClear, W = Math.max(x.a.c, x.b.c) + Z.bendClear, D = (H, at) => at > j && H < W;
    let B = x.a.m, F = x.b.m;
    x.a.el.kind === "node" ? B = st(x.a.el) + x.a.el.m / 2 + Z.startClear : x.a.el.kind === "label" && (B = x.a.m + Z.corner), x.b.el.kind === "node" ? F = st(x.b.el) - x.b.el.m / 2 - Z.endClear : x.b.el.kind === "label" && (F = x.b.m - Z.corner);
    for (const H of p[m(x.a.layer)] ?? [])
      H === x.a.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === x.chain || D(M(H), M(H) + H.c) && (B = Math.max(B, st(H) + H.m / 2 + Z.bendClear));
    for (const H of p[m(x.b.layer)] ?? [])
      H === x.b.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === x.chain || D(M(H), M(H) + H.c) && (F = Math.min(F, st(H) - H.m / 2 - Z.bendClear));
    for (const H of wt) {
      if (!D(H.c, H.c + H.cw)) continue;
      const at = H.m, ut = H.m + H.mw;
      at > x.a.m && at < x.b.m && (F = Math.min(F, at - Z.bendClear)), ut > x.a.m && ut < x.b.m && (B = Math.max(B, ut + Z.bendClear));
    }
    if (F - B < 2) {
      const H = (it[m(x.a.layer)] ?? 0) + (G[m(x.a.layer)] ?? 0) / 2, at = (it[m(x.b.layer)] ?? 0) - (G[m(x.b.layer)] ?? 0) / 2, ut = Math.min(x.b.m - 1, Math.max(x.a.m + 1, (H + at) / 2));
      B = ut - 1, F = ut + 1;
    }
    x.lo = B, x.hi = F;
  }
  for (const x of _.values()) tv(x);
  const J = /* @__PURE__ */ new Map();
  for (const x of a) {
    const j = S.get(x.id) ?? [], W = /* @__PURE__ */ new Map();
    for (const Gt of T) Gt.chain === x.id && W.set(Gt.index, Gt.lane);
    const D = [];
    j.forEach((Gt, mt) => {
      D.push({ m: Gt.m, c: Gt.c });
      const qt = W.get(mt), pn = j[mt + 1];
      qt !== void 0 && pn && D.push({ m: qt, c: Gt.c }, { m: qt, c: pn.c });
    });
    const B = Ws(Fs(D));
    let F = null, H = null;
    const at = x.edge.label;
    if (at && x.labelEl) {
      const Gt = st(x.labelEl), mt = M(x.labelEl) + x.labelEl.anchor;
      t ? (F = { m: Gt - at.width / 2, c: mt - x.edge.labelGap - at.height, mw: at.width, cw: at.height }, H = { ...F, c: F.c - x.edge.statusRoom }) : (F = { m: Gt - at.height / 2, c: mt + x.edge.labelGap, mw: at.height, cw: at.width }, H = { ...F, c: F.c + x.edge.statusRoom });
    }
    const ut = j[0], _t = j[j.length - 1], It = x.midEl, ae = j.find((Gt) => Gt.el === It), Te = It === x.elements[0] || !ae ? { m: ut.m, c: ut.c } : { m: st(It), c: ae.c };
    J.set(x.id, { cubics: B, first: { m: ut.m, c: ut.c }, last: { m: _t.m, c: _t.c }, label: F, labelAside: H, mid: Te });
  }
  let tt = 1 / 0, E = -1 / 0, U = 1 / 0, nt = -1 / 0;
  const Q = (x) => {
    tt = Math.min(tt, x.m), E = Math.max(E, x.m + x.mw), U = Math.min(U, x.c), nt = Math.max(nt, x.c + x.cw);
  };
  for (const x of dt.values()) Q(x);
  for (const x of X.values()) Q(x);
  for (const x of J.values()) {
    for (const j of x.cubics) for (const W of j) Q({ m: W.m, c: W.c, mw: 0, cw: 0 });
    x.label && Q(x.label), x.labelAside && Q(x.labelAside);
  }
  for (const x of p) for (const j of x) j.kind === "anchor" && Q({ m: st(j), c: M(j), mw: 0, cw: j.c });
  return tt === 1 / 0 && (tt = 0, E = 0, U = 0, nt = 0), { nodes: dt, groups: X, chains: J, extent: { m0: tt, m1: E, c0: U, c1: nt } };
}
function Qb(e) {
  const t = [];
  for (const [o, r] of e) t.push([o, 1], [r, -1]);
  t.sort((o, r) => o[0] - r[0] || o[1] - r[1]);
  let n = 0, s = 0;
  for (const [, o] of t)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function tv(e) {
  const t = (r) => [Math.min(r.a.c, r.b.c), Math.max(r.a.c, r.b.c)], n = e.slice().sort((r, i) => t(r)[0] - t(i)[0]), s = [];
  let o = -1 / 0;
  for (const r of n) {
    const [i, a] = t(r), l = s[s.length - 1];
    l && i < o + Z.laneGap ? (l.push(r), o = Math.max(o, a)) : (s.push([r]), o = a);
  }
  for (const r of s) {
    const i = (f) => (f.a.c + f.b.c) / 2, a = r.filter((f) => f.b.c < f.a.c).sort((f, p) => i(f) - i(p)), l = r.filter((f) => f.b.c > f.a.c).sort((f, p) => i(p) - i(f)), c = [...a, ...l], h = Math.max(...c.map((f) => f.lo)), d = Math.min(...c.map((f) => f.hi)), u = c.length;
    if (u === 1 || d - h >= 0) {
      const f = Math.max(0, d - h), p = u > 1 ? Math.min(Z.laneGap * 1.5, f / (u - 1)) : 0, m = (h + d) / 2;
      c.forEach((g, b) => {
        g.lane = u === 1 ? (g.lo + g.hi) / 2 : m + (b - (u - 1) / 2) * p;
      });
    } else
      for (const f of c) f.lane = (f.lo + f.hi) / 2;
  }
}
function Fs(e) {
  const t = [];
  for (const n of e) {
    const s = t[t.length - 1];
    s && Math.abs(s.m - n.m) < 0.01 && Math.abs(s.c - n.c) < 0.01 || t.push(n);
  }
  for (let n = t.length - 2; n > 0; n--) {
    const s = t[n - 1], o = t[n], r = t[n + 1], i = Math.hypot(r.m - s.m, r.c - s.c) || 1, a = Math.abs((o.m - s.m) * (r.c - s.c) - (o.c - s.c) * (r.m - s.m)) / i, l = (o.m - s.m) * (r.m - o.m) + (o.c - s.c) * (r.c - o.c);
    a < 0.05 && l >= 0 && t.splice(n, 1);
  }
  return t;
}
function ha(e, t, n, s) {
  return (t[e.first] ?? 0) - (n[e.first] ?? 0) / 2 - (s.get(e.group) ?? 0);
}
function ua(e, t, n, s) {
  return (t[e.last] ?? 0) + (n[e.last] ?? 0) / 2 + (s.get(e.group) ?? 0);
}
function da(e, t, n, s, o, r, i, a = []) {
  const l = [], c = r ? Z.minRankGapRight : Z.minRankGapDown;
  let h = 0;
  for (let d = 0; d < e.length; d++) {
    if (d === 0) {
      l.push(0);
      continue;
    }
    let u = Z.layerGap;
    const f = e[d]?.some((p) => p.kind === "node") ? d - 1 : d;
    u = Math.max(u, (c - (t[f] ?? 0)) / 2, i.get(d) ?? 0);
    for (const p of n)
      p.first === d && (u = Math.max(u, (s.get(p.group) ?? 0) + Z.frameClear)), p.last === d - 1 && (u = Math.max(u, (o.get(p.group) ?? 0) + Z.frameClear));
    h += (t[d - 1] ?? 0) / 2 + u + (t[d] ?? 0) / 2;
    for (const p of a) p.b === d && p.a < d && (h = Math.max(h, (l[p.a] ?? 0) + p.half + p.run));
    l.push(h);
  }
  return l;
}
function ev(e, t, n) {
  const s = e[n], o = e[n + 1];
  if (!s || !o || s.length === 0 || o.length === 0) return 0;
  const r = new Map(o.map((h, d) => [h, d])), i = [];
  for (const h of s) {
    const d = [];
    for (const u of t.get(h) ?? []) {
      const f = r.get(u);
      f !== void 0 && d.push(f);
    }
    d.sort((u, f) => u - f), i.push(...d);
  }
  const a = new Array(o.length + 1).fill(0);
  let l = 0, c = 0;
  for (const h of i) {
    let d = 0;
    for (let u = h + 1; u > 0; u -= u & -u) d += a[u] ?? 0;
    l += c - d;
    for (let u = h + 1; u <= o.length; u += u & -u) a[u] = (a[u] ?? 0) + 1;
    c++;
  }
  return l;
}
function fa(e, t) {
  let n = 0;
  for (let s = 0; s + 1 < e.length; s++) n += ev(e, t, s);
  return n;
}
function zs(e, t) {
  let n = 0;
  for (const s of e) for (const o of t) s > o && n++;
  return n;
}
function nv(e, t, n, s, o) {
  const r = /* @__PURE__ */ new Map();
  let i = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const g = m.pop();
      if (r.has(g)) continue;
      r.set(g, i++);
      const b = n.get(g) ?? [];
      for (let y = b.length - 1; y >= 0; y--) m.push(b[y]);
    }
  };
  for (const p of e) for (const m of p) m.kind === "anchor" && (t.get(m)?.length ?? 0) === 0 && a(m);
  for (const p of s) (t.get(p)?.length ?? 0) === 0 && a(p);
  for (const p of s) a(p);
  for (const p of o) for (const m of p.elements) r.has(m) || r.set(m, i++);
  for (const p of e) for (const m of p) r.has(m) || r.set(m, i++);
  const l = /* @__PURE__ */ new Map(), c = (p) => {
    const m = /* @__PURE__ */ new Map();
    for (const g of e)
      for (const b of g) {
        if (b.group === null) continue;
        const y = m.get(b.group) ?? { sum: 0, n: 0 };
        y.sum += p(b), y.n += 1, m.set(b.group, y);
      }
    for (const [g, b] of m) l.set(g, b.sum / b.n);
  }, h = (p) => r.get(p) ?? 0;
  c(h);
  for (let p = 0; p < e.length; p++) e[p] = pa(e[p] ?? [], h, l);
  let d = e.map((p) => p.slice()), u = fa(e, n), f = 0;
  for (let p = 0; p < 24 && u > 0 && f < 4; p++) {
    const m = p % 2 === 0, g = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((w, M) => g.set(w, v.length > 1 ? M / (v.length - 1) : 0.5));
    const b = m ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const v of b) {
      const w = e[v] ?? [], M = (S) => {
        const _ = ((m ? t.get(S) : n.get(S)) ?? []).map((P) => g.get(P)).filter((P) => P !== void 0);
        return _.length === 0 ? g.get(S) ?? 0 : _.reduce((P, R) => P + R, 0) / _.length;
      }, O = new Map(w.map((S) => [S, M(S)]));
      e[v] = pa(w, (S) => O.get(S) ?? 0, l), e[v]?.forEach((S, T, _) => g.set(S, _.length > 1 ? T / (_.length - 1) : 0.5));
    }
    const y = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((w, M) => y.set(w, v.length > 1 ? M / (v.length - 1) : 0.5));
    c((v) => y.get(v) ?? 0), sv(e, t, n);
    const k = fa(e, n);
    k < u ? (u = k, d = e.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = d[p] ?? [];
}
function sv(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const r of e) r.forEach((i, a) => s.set(i, a));
  const o = (r, i) => (i.get(r) ?? []).map((a) => s.get(a) ?? 0);
  for (let r = 0; r < 6; r++) {
    let i = !1;
    for (let a = 0; a < e.length; a++) {
      const l = e[a];
      if (l)
        for (let c = 0; c + 1 < l.length; c++) {
          const h = l[c], d = l[c + 1];
          if (h.group !== d.group || h.kind === "title" || d.kind === "title" || h.pin || d.pin) continue;
          const u = o(h, t), f = o(d, t), p = o(h, n), m = o(d, n), g = zs(u, f) + zs(p, m);
          zs(f, u) + zs(m, p) < g && (l[c] = d, l[c + 1] = h, s.set(h, c + 1), s.set(d, c), i = !0);
        }
    }
    if (!i) break;
  }
}
function pa(e, t, n) {
  const s = (d) => d.pin === "first" ? -1e9 : d.pin === "last" ? 1e9 : t(d), o = [], r = /* @__PURE__ */ new Map();
  for (const d of e) {
    if (d.group === null) {
      o.push({ key: s(d), els: [d], group: null });
      continue;
    }
    let u = r.get(d.group);
    u || (u = { key: 0, els: [], group: d.group }, r.set(d.group, u), o.push(u)), u.els.push(d);
  }
  const i = (d) => d.kind === "title" ? -1 / 0 : s(d);
  for (const d of r.values()) {
    d.els.sort((f, p) => i(f) - i(p));
    const u = d.els.filter((f) => f.kind !== "title");
    d.key = u.length > 0 ? u.reduce((f, p) => f + s(p), 0) / u.length : 0;
  }
  const a = o.map((d, u) => ({ entry: d, index: u }));
  a.sort((d, u) => d.entry.key - u.entry.key || d.index - u.index);
  const l = a.map((d) => d.entry), c = l.map((d, u) => d.group !== null ? u : -1).filter((d) => d >= 0), h = l.filter((d) => d.group !== null).sort((d, u) => (n.get(d.group ?? "") ?? 0) - (n.get(u.group ?? "") ?? 0) || (d.group ?? "").localeCompare(u.group ?? ""));
  return c.forEach((d, u) => {
    l[d] = h[u];
  }), l.flatMap((d) => d.els);
}
function ov(e, t, n, s) {
  for (const o of n.values())
    for (const r of t) {
      const i = r.elements.filter((c) => c.group !== o.group && c.layer >= o.first && c.layer <= o.last && c.kind !== "node");
      if (i.length < 2) continue;
      const a = (c) => {
        const h = e[s(c.layer)] ?? [], d = h.indexOf(c), u = h.findIndex((f) => f.group === o.group);
        return u < 0 || d < 0 ? null : d < u ? "before" : "after";
      }, l = a(i[0]);
      if (l !== null)
        for (const c of i.slice(1)) {
          const h = a(c);
          if (h === l || h === null) continue;
          const d = e[s(c.layer)] ?? [];
          if (d.splice(d.indexOf(c), 1), l === "before") d.splice(d.findIndex((u) => u.group === o.group), 0, c);
          else {
            let u = -1;
            d.forEach((f, p) => {
              f.group === o.group && (u = p);
            }), d.splice(u + 1, 0, c);
          }
        }
    }
}
function Nc(e, t) {
  const n = e?.reserve;
  return n ? t === "near" ? [Math.max(Z.portEdge, n.nearStart), Math.max(Z.portEdge, n.nearEnd)] : [Math.max(Z.portEdge, n.farStart), Math.max(Z.portEdge, n.farEnd)] : [Z.portEdge, Z.portEdge];
}
function Zc(e, t) {
  return Math.max(Z.portGap, Math.min(Z.portCorridorMax, e + t));
}
function rv(e) {
  const t = /* @__PURE__ */ new Map(), n = (s, o, r) => {
    const i = t.get(s) ?? { near: [], far: [] };
    i[o].push(r), t.set(s, i);
  };
  for (const s of e) {
    const o = s.elements[0], r = s.elements[s.elements.length - 1];
    o.kind === "node" && n(o, "far", s.edge.corridor), r.kind === "node" && n(r, "near", s.edge.corridor);
  }
  for (const [s, o] of t) {
    let r = s.c;
    for (const i of ["near", "far"]) {
      const a = o[i], l = a.length;
      if (l < 1 || s.node?.span) continue;
      const [c, h] = Nc(s.node, i), d = Math.max(0, ...a);
      r = Math.max(r, c + h + (l - 1) * Zc(d, d) + (l > 1 ? 0 : 2 * Z.portEdge));
    }
    r > s.c + 0.01 && (s.c = Math.ceil(r / 2) * 2, s.anchor = s.c / 2);
  }
}
function iv(e, t, n, s, o, r, i, a) {
  const l = new Set(e.members), c = [];
  for (let y = e.first; y <= e.last; y++) c.push((t[n(y)] ?? []).filter((k) => l.has(k)));
  for (const y of c) {
    let k = 0;
    y.forEach((v, w) => {
      w > 0 && (k += yn(y[w - 1], v)), v.offset = k, k += v.c;
    });
  }
  for (let y = 0; y < 30; y++) {
    const k = y % 2 === 0 ? c : c.slice().reverse();
    for (const v of k)
      v.forEach((w, M) => {
        if (w.kind === "title") return;
        const O = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((G) => l.has(G));
        let S = w.offset;
        if (O.length > 0) {
          let G = 0, N = 0;
          for (const lt of O) {
            const rt = r.get(w)?.get(lt) ?? 1;
            G += rt * (lt.offset + lt.anchor), N += rt;
          }
          S = G / N - w.anchor;
        }
        const T = v[M - 1], _ = v[M + 1], P = T ? T.offset + T.c + yn(T, w) : -1 / 0, R = _ ? _.offset - w.c - yn(w, _) : 1 / 0;
        w.offset = Math.min(Math.max(S, P), Math.max(P, R));
      });
  }
  const h = c.find((y) => y.some((k) => k.kind === "title")), d = h?.find((y) => y.kind === "title");
  if (h && d) {
    const y = e.members.filter((w) => w.kind !== "hold" && w.kind !== "title");
    d.offset = y.length > 0 ? Math.min(...y.map((w) => w.offset)) : 0;
    let k = d.offset + d.c, v = d;
    for (const w of h)
      w === d || w.kind === "hold" || (w.offset = Math.max(w.offset, k + yn(v, w)), k = w.offset + w.c, v = w);
  }
  let u = 1 / 0, f = -1 / 0;
  for (const y of e.members)
    y.kind !== "hold" && (u = Math.min(u, y.offset), f = Math.max(f, y.offset + y.c));
  u === 1 / 0 && (u = 0, f = 0);
  const p = Z.groupPad + (i ? Z.groupHeader : 0);
  let m = f - u;
  const g = i ? Z.groupHeader : a;
  let b = 0;
  m < g && (b = (g - m) / 2, m = g);
  for (const y of e.members) y.offset = y.kind === "hold" ? p + b : y.offset - u + p + b;
  e.size = p + m + Z.groupPad;
}
function av(e, t, n, s, o) {
  const r = [], i = /* @__PURE__ */ new Map();
  for (const b of t.values()) {
    const y = { kind: "block", block: b, top: 0 };
    r.push(y);
    for (const k of b.members) i.set(k, y);
  }
  for (const b of e)
    for (const y of b) {
      if (i.has(y)) continue;
      const k = { kind: "el", el: y, top: 0 };
      r.push(k), i.set(y, k);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
  for (const b of r)
    l.set(b, /* @__PURE__ */ new Map()), c.set(b, /* @__PURE__ */ new Map());
  for (const b of e)
    for (let y = 0; y + 1 < b.length; y++) {
      const k = b[y], v = b[y + 1], w = i.get(k), M = i.get(v);
      if (w === M) continue;
      const O = w.kind === "block" || M.kind === "block" ? Z.blockGap : yn(k, v), S = c.get(w)?.get(M) ?? -1 / 0;
      O > S && (c.get(w)?.set(M, O), l.get(M)?.set(w, O));
    }
  const h = new Map(r.map((b) => [b, l.get(b)?.size ?? 0])), d = r.filter((b) => h.get(b) === 0), u = [];
  for (; d.length > 0; ) {
    const b = d.shift();
    u.push(b);
    for (const y of c.get(b)?.keys() ?? []) {
      const k = (h.get(y) ?? 0) - 1;
      h.set(y, k), k === 0 && d.push(y);
    }
  }
  if (u.length < r.length) {
    const b = new Set(u);
    for (const y of r) b.has(y) || u.push(y);
  }
  for (const b of u) {
    let y = 0;
    for (const [k, v] of l.get(b) ?? []) y = Math.max(y, k.top + a(k) + v);
    b.top = y;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, y] of i) f.set(b, y.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of r) {
    const y = [], k = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of k)
      for (const w of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const M = i.get(w);
        !M || M === b || y.push({ own: f.get(v) ?? 0, other: M, otherRel: f.get(w) ?? 0, w: o.get(v)?.get(w) ?? 1 });
      }
    p.set(b, y);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of r) m.set(b, { preds: [...l.get(b) ?? []], succs: [...c.get(b) ?? []] });
  const g = u.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const y = b % 2 === 0 ? u : g;
    let k = 0;
    for (const v of y) {
      const w = p.get(v) ?? [];
      if (w.length === 0) continue;
      let M = 0, O = 0;
      for (const G of w)
        M += G.w * (G.other.top + G.otherRel - G.own), O += G.w;
      const S = M / O;
      let T = -1 / 0, _ = 1 / 0;
      const P = m.get(v);
      for (const [G, N] of P?.preds ?? []) T = Math.max(T, G.top + a(G) + N);
      for (const [G, N] of P?.succs ?? []) _ = Math.min(_, G.top - a(v) - N);
      T > _ && (_ = T);
      const R = Math.min(Math.max(S, T), _);
      k = Math.max(k, Math.abs(R - v.top)), v.top = R;
    }
    if (k < 0.05 && b > 4) break;
  }
  for (const b of r)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function lv(e, t, n, s, o) {
  const r = (c, h) => {
    const d = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return d ? d.top + d.size + Z.blockGap : o(c) + c.c + yn(c, h);
  }, i = (c, h) => {
    const d = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return d ? d.top - Z.blockGap : o(c) - yn(h, c);
  }, a = (c, h) => {
    const d = t[n(c.layer)] ?? [], u = d.indexOf(c), f = d[u - 1], p = d[u + 1], m = o(c) + h;
    if (f && r(f, c) > m + 0.01 || p && m + c.c > i(p, c) + 0.01) return !1;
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
      for (let d = 1; d + 1 < h.elements.length; d++) {
        const u = h.elements[d];
        if (u.kind !== "dummy" && u.kind !== "label") continue;
        const f = o(u) + u.anchor, p = [l(h.elements[d - 1]) - f, l(h.elements[d + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < Z.straightReach).sort((m, g) => Math.abs(m) - Math.abs(g));
        for (const m of p) if (a(u, m)) break;
      }
}
function cv(e, t) {
  const n = /* @__PURE__ */ new Map(), s = /* @__PURE__ */ new Map(), o = (r, i, a, l, c) => {
    let h = s.get(r);
    h || (h = /* @__PURE__ */ new Map(), s.set(r, h)), h.set(i, [...h.get(i) ?? [], { key: a, other: l, corridor: c }]);
  };
  for (const r of e) {
    const i = r.elements[0], a = r.elements[r.elements.length - 1], l = r.elements[1], c = r.elements[r.elements.length - 2];
    i.kind === "node" && o(i, "far", `out:${r.id}`, t(l) + l.anchor, r.edge.corridor), a.kind === "node" && o(a, "near", `in:${r.id}`, t(c) + c.anchor, r.edge.corridor);
  }
  for (const [r, i] of s)
    for (const [a, l] of i) {
      l.sort((O, S) => O.other - S.other || O.key.localeCompare(S.key));
      const c = t(r), [h, d] = Nc(r.node, a), u = r.node?.span?.(a, r.c), f = c + (u ? u[0] : h), p = c + (u ? u[1] : r.c - d), m = Math.min(Math.max(f, c + (r.node?.attach?.centre(r.c) ?? r.c / 2)), Math.max(f, p)), g = l.length;
      if (g === 1) {
        const O = l[0];
        n.set(O.key, m);
        continue;
      }
      const b = [];
      for (let O = 0; O + 1 < g; O++) b.push(Math.max(Z.portSpread, Zc(l[O].corridor, l[O + 1].corridor)));
      const y = b.reduce((O, S) => O + S, 0), k = y > 0 ? Math.min(1, Math.max(0, p - f) / y) : 0, v = y * k;
      let w = m - v / 2;
      w < f && (w = f), w + v > p && (w = Math.max(f, p - v));
      let M = w;
      l.forEach((O, S) => {
        n.set(O.key, M), M += (b[S] ?? 0) * k;
      });
    }
  return n;
}
function ma(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const Os = 0.5523;
function Ws(e) {
  const t = [];
  if (e.length < 2) return t;
  let n = e[0];
  for (let s = 1; s < e.length; s++) {
    const o = e[s], r = e[s + 1];
    if (!r) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && t.push(ma(n, o));
      break;
    }
    const i = e[s - 1], a = Math.hypot(o.m - i.m, o.c - i.c), l = Math.hypot(r.m - o.m, r.c - o.c), c = Math.min(Z.corner, a / 2, l / 2), h = { m: (o.m - i.m) / (a || 1), c: (o.c - i.c) / (a || 1) }, d = { m: (r.m - o.m) / (l || 1), c: (r.c - o.c) / (l || 1) }, u = { m: o.m - h.m * c, c: o.c - h.c * c }, f = { m: o.m + d.m * c, c: o.c + d.c * c };
    Math.hypot(u.m - n.m, u.c - n.c) > 0.01 && t.push(ma(n, u)), c > 0.01 && t.push([u, { m: u.m + h.m * c * Os, c: u.c + h.c * c * Os }, { m: f.m - d.m * c * Os, c: f.c - d.c * c * Os }, f]), n = f;
  }
  return t;
}
function gr(e, t) {
  return Math.max(0, e.bands.findIndex(([n, s]) => t >= n && t <= s));
}
function hv(e) {
  const t = e.extent.m0 + e.extent.m1, n = (r) => ({ m: t - r.m, c: r.c }), s = (r) => ({ ...r, m: t - r.m - r.mw }), o = /* @__PURE__ */ new Map();
  for (const [r, i] of e.chains)
    o.set(r, {
      cubics: i.cubics.map((a) => a.map(n)),
      first: n(i.first),
      last: n(i.last),
      label: i.label ? s(i.label) : null,
      labelAside: i.labelAside ? s(i.labelAside) : null,
      mid: n(i.mid)
    });
  return {
    nodes: new Map([...e.nodes].map(([r, i]) => [r, s(i)])),
    groups: new Map([...e.groups].map(([r, i]) => [r, s(i)])),
    chains: o,
    extent: e.extent
  };
}
function br(e, t, n) {
  const s = e.direction === "right", o = new Set(e.nodes.map((E) => E.id)), i = e.edges.filter((E) => o.has(E.from) && o.has(E.to) && E.from !== E.to).map((E) => {
    const U = t.reversed.has(E.id), nt = U ? E.to : E.from, Q = U ? E.from : E.to;
    return { edge: E, u: nt, v: Q, reversed: U, bu: gr(n, t.rank.get(nt) ?? 0), bv: gr(n, t.rank.get(Q) ?? 0) };
  }), a = i.filter((E) => E.bu !== E.bv), l = (E) => E.bv === E.bu + 1, c = [];
  n.bands.forEach(([E, U], nt) => {
    const Q = a.some((F) => F.bv === nt) ? 1 : 0, x = { right: s, flip: n.bands.length > 1 && nt % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, j = /* @__PURE__ */ new Set();
    for (const F of e.nodes) {
      const H = t.rank.get(F.id) ?? 0;
      H < E || H > U || (j.add(F.id), x.nodes.push({ node: F, layer: 2 * (H - E + Q) }));
    }
    const W = new Set(e.nodes.filter((F) => j.has(F.id) && F.group !== null).map((F) => F.group));
    x.groups = e.groups.filter((F) => W.has(F.id) || nt === 0 && !e.nodes.some((H) => H.group === F.id));
    const D = 2 * (U - E + Q + 1), B = (F) => 2 * ((t.rank.get(F) ?? 0) - E + Q);
    for (const F of i)
      if (F.bu === nt && F.bv === nt) x.edges.push({ edge: F.edge, from: `n:${F.u}`, to: `n:${F.v}`, labelled: !0 });
      else if (F.bu === nt) {
        const H = `x:${F.edge.id}`, at = l(F);
        x.anchors.push({ key: H, layer: at ? B(F.u) + 2 : D, corridor: F.edge.corridor, ...at ? { pin: "last" } : {} }), x.edges.push({ edge: F.edge, from: `n:${F.u}`, to: H, labelled: !0 });
      } else if (F.bv === nt) {
        const H = `e:${F.edge.id}`, at = l(F);
        x.anchors.push({ key: H, layer: at ? B(F.v) - 2 : 0, corridor: F.edge.corridor, ...at ? { pin: "first" } : {} }), x.edges.push({ edge: F.edge, from: H, to: `n:${F.v}`, labelled: !1 });
      }
    c.push(Jb(x));
  });
  const h = n.bands.length > 1;
  for (let E = 1; E < c.length; E += 2) h && (c[E] = hv(c[E]));
  const d = (E) => E % 2 === 0 ? "high" : "low", u = (E) => E % 2 === 0 ? "low" : "high", f = (E) => d(E.bu) === u(E.bv) && !l(E), p = Math.min(Z.gutterLaneMax, Math.max(Z.laneGap, ...a.map((E) => Z.corridorShare * E.edge.corridor))), m = /* @__PURE__ */ new Map();
  for (const E of a) {
    if (f(E)) continue;
    const U = E.bv - 1;
    m.set(U, [...m.get(U) ?? [], E]);
  }
  const g = Math.max(0, ...c.map((E) => E.extent.m1 - E.extent.m0)), b = [];
  let y = 0;
  c.forEach((E, U) => {
    const nt = U % 2 === 1 && h ? g - E.extent.m1 : -E.extent.m0;
    b.push({ dm: nt, dc: y - E.extent.c0 });
    const Q = m.get(U)?.length ?? 0;
    y += E.extent.c1 - E.extent.c0 + 2 * Z.gutterPad + Math.max(0, Q - 1) * p;
  });
  const k = (E, U) => ({ m: U.m + (b[E]?.dm ?? 0), c: U.c + (b[E]?.dc ?? 0) }), v = (E, U) => ({ ...U, m: U.m + (b[E]?.dm ?? 0), c: U.c + (b[E]?.dc ?? 0) }), w = (E) => {
    const U = c[E.bu]?.chains.get(E.edge.id);
    return U ? k(E.bu, U.last) : { m: 0, c: 0 };
  }, M = (E) => {
    const U = c[E.bv]?.chains.get(E.edge.id);
    return U ? k(E.bv, U.first) : { m: 0, c: 0 };
  }, O = /* @__PURE__ */ new Map();
  for (const E of ["high", "low"]) {
    const U = a.filter((Q) => !l(Q) && (d(Q.bu) === E || u(Q.bv) === E)), nt = (Q) => f(Q) ? Math.abs(M(Q).c - w(Q).c) : 1 / 0;
    U.sort((Q, x) => nt(Q) - nt(x) || w(Q).c - w(x).c || Q.edge.id.localeCompare(x.edge.id)), U.forEach((Q, x) => O.set(`${E}|${Q.edge.id}`, E === "high" ? g + Z.lanePad + x * Z.laneGap : -20 - x * Z.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [E, U] of m) {
    const nt = (W) => l(W) ? Math.abs(M(W).m - w(W).m) : 1e9 + w(W).c, Q = U.slice().sort((W, D) => nt(D) - nt(W) || W.edge.id.localeCompare(D.edge.id)), x = c[E], j = (b[E]?.dc ?? 0) + (x?.extent.c1 ?? 0) + Z.gutterPad;
    Q.forEach((W, D) => S.set(W, j + (Q.length - 1 - D) * p));
  }
  const T = (E) => s ? { x: E.m, y: E.c } : { x: E.c, y: E.m }, _ = (E) => s ? { x: E.m, y: E.c, width: E.mw, height: E.cw } : { x: E.c, y: E.m, width: E.cw, height: E.mw }, P = /* @__PURE__ */ new Map(), R = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map();
  c.forEach((E, U) => {
    for (const [nt, Q] of E.nodes) {
      const x = v(U, Q);
      P.set(nt, _(x));
      const j = t.rank.get(nt) ?? 0, W = N.get(j);
      N.set(j, W ? { m0: Math.min(W.m0, x.m), m1: Math.max(W.m1, x.m + x.mw), c0: Math.min(W.c0, x.c), c1: Math.max(W.c1, x.c + x.cw) } : { m0: x.m, m1: x.m + x.mw, c0: x.c, c1: x.c + x.cw });
    }
    for (const [nt, Q] of E.groups) {
      const x = _(v(U, Q));
      R.has(nt) || R.set(nt, x), G.set(nt, [...G.get(nt) ?? [], x]);
    }
  });
  const lt = (E, U) => U.map((nt) => k(E, nt)), rt = /* @__PURE__ */ new Map();
  for (const E of i) {
    const U = c[E.bu]?.chains.get(E.edge.id);
    if (!U) continue;
    let nt = U.cubics.map((H) => lt(E.bu, H)), Q = k(E.bu, U.mid);
    const x = U.label ? v(E.bu, U.label) : null, j = U.labelAside ? v(E.bu, U.labelAside) : null;
    if (E.bu !== E.bv) {
      const H = c[E.bv]?.chains.get(E.edge.id);
      if (!H) continue;
      const at = k(E.bu, U.last), ut = k(E.bv, H.first), _t = O.get(`${d(E.bu)}|${E.edge.id}`) ?? g;
      if (l(E)) {
        const It = S.get(E) ?? (at.c + ut.c) / 2;
        nt.push(...Ws(Fs([at, { m: at.m, c: It }, { m: ut.m, c: It }, ut]))), U.label || (Q = { m: (at.m + ut.m) / 2, c: It });
      } else if (f(E))
        nt.push(...Ws(Fs([at, { m: _t, c: at.c }, { m: _t, c: ut.c }, ut]))), U.label || (Q = { m: _t, c: (at.c + ut.c) / 2 });
      else {
        const It = O.get(`${u(E.bv)}|${E.edge.id}`) ?? 0, ae = S.get(E) ?? at.c;
        nt.push(...Ws(Fs([at, { m: _t, c: at.c }, { m: _t, c: ae }, { m: It, c: ae }, { m: It, c: ut.c }, ut]))), U.label || (Q = { m: _t, c: (at.c + ae) / 2 });
      }
      nt.push(...H.cubics.map((It) => lt(E.bv, It)));
    }
    if (E.reversed && (nt = nt.slice().reverse().map((H) => [H[3], H[2], H[1], H[0]])), nt.length === 0) continue;
    const W = nt.map((H) => H.map(T)), D = W[W.length - 1];
    let B = { x: D[3].x - D[2].x, y: D[3].y - D[2].y };
    Math.hypot(B.x, B.y) < 0.01 && (B = { x: D[3].x - D[0].x, y: D[3].y - D[0].y });
    const F = Math.hypot(B.x, B.y) || 1;
    rt.set(E.edge.id, {
      id: E.edge.id,
      segments: W,
      mid: T(Q),
      axis: s ? "horizontal" : "vertical",
      label: x ? _(x) : null,
      labelAside: j ? _(j) : null,
      start: W[0][0],
      end: D[3],
      endDirection: { x: B.x / F, y: B.y / F }
    });
  }
  let et = 1 / 0, it = 1 / 0, st = -1 / 0, dt = -1 / 0;
  const X = (E) => {
    et = Math.min(et, E.x), it = Math.min(it, E.y), st = Math.max(st, E.x + E.width), dt = Math.max(dt, E.y + E.height);
  };
  for (const E of P.values()) X(E);
  for (const E of G.values()) for (const U of E) X(U);
  for (const E of rt.values()) {
    E.label && X(E.label), E.labelAside && X(E.labelAside);
    for (const U of E.segments) for (const nt of U) X({ x: nt.x, y: nt.y, width: 0, height: 0 });
  }
  et === 1 / 0 && (et = 0, it = 0, st = 0, dt = 0);
  const K = Z.margin - et, wt = Z.margin - it, J = (E) => ({ x: E.x + K, y: E.y + wt, width: E.width, height: E.height }), tt = (E) => ({ x: E.x + K, y: E.y + wt });
  for (const [E, U] of P) P.set(E, J(U));
  for (const [E, U] of R) R.set(E, J(U));
  for (const [E, U] of G) G.set(E, U.map(J));
  for (const [E, U] of rt)
    rt.set(E, {
      ...U,
      segments: U.segments.map((nt) => nt.map(tt)),
      mid: tt(U.mid),
      label: U.label ? J(U.label) : null,
      labelAside: U.labelAside ? J(U.labelAside) : null,
      start: tt(U.start),
      end: tt(U.end)
    });
  return {
    layout: { direction: e.direction, width: st - et + 2 * Z.margin, height: dt - it + 2 * Z.margin, nodes: P, groups: R, groupParts: G, edges: rt, bands: n.bands.length },
    rankExtent: N
  };
}
function vr(e, t, n) {
  const s = ct.height - 2 * ct.pad, o = ct.height * n - 2 * ct.pad;
  return Math.min(ct.maxScale, o / Math.max(1, e), s / Math.max(1, t));
}
function uv(e, t) {
  const n = e.maxRank, s = new Set(e.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) o.add(Math.round(t(0, a)));
  const r = /* @__PURE__ */ new Set(), i = [];
  for (const a of [...o].sort((l, c) => l - c)) {
    const l = [];
    let c = 0;
    for (; c <= n; ) {
      let d = c;
      for (; d + 1 <= n && t(c, d + 1) <= a + 0.5; ) d++;
      if (d < n) {
        for (let u = d; u > c; u--)
          if (s.has(u + 1) && t(c, u) >= Z.foldUnitShare * a) {
            d = u;
            break;
          }
      }
      l.push([c, d]), c = d + 1;
    }
    if (l.length < 2 || l.length > Z.foldMax) continue;
    const h = l.map((d) => d.join("-")).join(",");
    r.has(h) || (r.add(h), i.push({ bands: l }));
  }
  return i;
}
function dv(e, t, n, s) {
  const o = n.direction === "right", r = n.aspect ?? 1, i = (v, w) => {
    let M = 1 / 0, O = -1 / 0, S = 1 / 0, T = -1 / 0;
    for (let _ = v; _ <= w; _++) {
      const P = e.rankExtent.get(_);
      P && (M = Math.min(M, P.m0), O = Math.max(O, P.m1), S = Math.min(S, P.c0), T = Math.max(T, P.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: O - M, cross: T - S };
  }, a = e.layout, l = o ? a.width : a.height, c = o ? a.height : a.width, h = i(0, t.maxRank), d = Math.max(0, l - h.main), u = Math.max(0, c - h.cross), f = (v, w) => o ? vr(v, w, r) : vr(w, v, r), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), g = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(l, c), y = [], k = (v, w) => {
    if (!w) return !0;
    const M = Z.foldTie;
    return v.zoom > w.zoom * M ? !0 : w.zoom > v.zoom * M ? !1 : v.wraps !== w.wraps ? v.wraps < w.wraps : v.inner !== w.inner ? v.inner < w.inner : v.plan.bands.length < w.plan.bands.length;
  };
  for (const v of uv(t, (w, M) => i(w, M).main)) {
    let w = 0, M = 0;
    for (const [P, R] of v.bands) {
      const G = i(P, R);
      w = Math.max(w, G.main), M += G.cross + u * Z.bandSlack;
    }
    const O = v.bands.length;
    M += u * (1 - Z.bandSlack) + (O - 1) * (2 * Z.gutterPad + Z.laneGap), w += d + 2 * Z.lanePad + 2 * Z.laneGap;
    const S = (P) => gr(v, t.rank.get(P) ?? 0);
    let T = 0, _ = 0;
    for (const P of g) {
      if (S(P.from) === S(P.to)) continue;
      T++;
      const R = m.get(P.from) ?? null;
      R !== null && R === (m.get(P.to) ?? null) && _++;
    }
    y.push({ plan: v, zoom: f(w, M), wraps: T, inner: _ });
  }
  return y.sort((v, w) => k(v, w) ? -1 : k(w, v) ? 1 : 0), y.filter((v) => v.zoom > b * Z.foldEstimateSlack).slice(0, Z.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function fv(e) {
  const t = [];
  for (const n of e.edges.values()) {
    const s = [];
    n.segments.forEach((o, r) => {
      r === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), t.push(s);
  }
  return t;
}
function pv(e, t, n, s) {
  const o = (t.x - e.x) * (s.y - n.y) - (t.y - e.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const r = ((n.x - e.x) * (s.y - n.y) - (n.y - e.y) * (s.x - n.x)) / o, i = ((n.x - e.x) * (t.y - e.y) - (n.y - e.y) * (t.x - e.x)) / o;
  return r > 1e-6 && r < 1 - 1e-6 && i > 1e-6 && i < 1 - 1e-6;
}
function mv(e) {
  const t = fv(e);
  let n = 0, s = 0;
  const o = (e.width + e.height) / 2, r = t.map((c) => {
    let h = 0, d = 1 / 0, u = 1 / 0, f = -1 / 0, p = -1 / 0;
    return c.forEach((m, g) => {
      g > 0 && (h += Math.hypot(m.x - c[g - 1].x, m.y - c[g - 1].y)), d = Math.min(d, m.x), u = Math.min(u, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: d, y0: u, x1: f, y1: p };
  });
  let i = 0;
  for (let c = 0; c < t.length; c++)
    for (let h = c + 1; h < t.length; h++) {
      const d = r[c], u = r[h];
      if (d.x1 < u.x0 || u.x1 < d.x0 || d.y1 < u.y0 || u.y1 < d.y0) continue;
      const f = t[c], p = t[h];
      for (let m = 1; m < f.length; m++) {
        const g = f[m - 1], b = f[m], y = Math.min(g.x, b.x), k = Math.max(g.x, b.x), v = Math.min(g.y, b.y), w = Math.max(g.y, b.y);
        for (let M = 1; M < p.length; M++) {
          const O = p[M - 1], S = p[M];
          Math.max(O.x, S.x) < y || Math.min(O.x, S.x) > k || Math.max(O.y, S.y) < v || Math.min(O.y, S.y) > w || pv(g, b, O, S) && i++;
        }
      }
    }
  const a = [...e.groupParts.values()].filter((c) => c.length > 1).length;
  let l = 0;
  for (const c of e.groupParts.values())
    for (const h of c) {
      let d = 0;
      for (const u of e.nodes.values()) {
        const f = Math.min(h.x + h.width, u.x + u.width) - Math.max(h.x, u.x), p = Math.min(h.y + h.height, u.y + u.height) - Math.max(h.y, u.y);
        f > 0 && p > 0 && (d += f * p);
      }
      l += Math.max(0, h.width * h.height - Z.frameFill * d);
    }
  return { length: n / Z.lineUnit, long: s, crossings: i, split: a, emptyFrame: l / (Z.lineUnit * Z.lineUnit) };
}
function gv(e) {
  return e.length + Z.scoreLong * e.long + Z.scoreCrossing * e.crossings + Z.scoreSplit * e.split + Z.scoreEmptyFrame * e.emptyFrame;
}
function bv(e) {
  const t = e.aspect ?? 1.7777777777777777, n = e.readable ?? Z.readableDefault, s = (l) => vr(l.width, l.height, t), o = e.nodes.length > Z.foldTryNodes, r = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], i = [], a = (l, c, h) => {
    const d = mv(l);
    i.push({ layout: l, mode: c, bands: h, zoom: s(l), quality: d, score: gv(d) });
  };
  for (const l of r) {
    const c = Lc(e, l), h = br(e, c, { bands: [[0, c.maxRank]] });
    if (a(h.layout, l, [[0, c.maxRank]]), c.maxRank === 0) continue;
    const d = s(h.layout), u = dv(h, c, e), f = e.nodes.length <= Z.foldTryNodes ? u : u.slice(0, 1);
    for (const p of f)
      d >= n && p.zoom < d / Z.textMuchSmaller || a(br(e, c, p.plan).layout, l, p.plan.bands);
  }
  return i;
}
function vv(e, t) {
  const n = e.filter((s) => s.zoom >= t);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * Z.textMuchSmaller), r = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= r * Z.scoreTie + Z.scoreTieAbs).slice().sort((a, l) => l.zoom - a.zoom || a.score - l.score)[0];
  }
  return e.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / Z.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function yv(e) {
  if (e.aspect === void 0) {
    const s = Lc(e);
    return br(e, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const t = e.readable ?? Z.readableDefault, n = bv(e);
  return (vv(n, t) ?? n[0]).layout;
}
function wv(e) {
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
const kt = {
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
}, Qe = {
  maxText: 84,
  labelGap: 5,
  statusRoom: 12,
  markRoom: 17
};
function io(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set(), r = s?.[n];
  typeof r == "string" && o.add(r);
  for (const i of e.scene.steps) {
    const a = i.set?.[t]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function xv(e, t) {
  const n = io(e, t, "sublabel");
  return n.length > 0 && n.every(Rc) ? I.sublabelMono : I.sublabel;
}
function Dc(e, t, n) {
  return e * I.label.line + (t > 0 ? kt.subGap + t * n.line : 0);
}
function kv(e, t, n) {
  const o = e.get(t)?.kind ?? "generic", r = wv(o), i = xv(e, t), a = io(e, t, "label"), l = io(e, t, "sublabel");
  let c = 0, h = 1, d = 0;
  for (const O of a) {
    const S = Qt(O, I.label, kt.maxText, n);
    h = Math.max(h, S.length), c = Math.max(c, We(S, I.label, n));
  }
  for (const O of l) {
    const S = Qt(O, i, kt.maxText, n);
    d = Math.max(d, S.length), c = Math.max(c, We(S, i, n));
  }
  c = Math.ceil(c);
  const u = Dc(h, d, i), f = r !== "person", p = f ? kt.glyph + kt.glyphGap : 0;
  let m = kt.padX, g = kt.padX, b = kt.padY, y = kt.padY;
  r === "cylinder" ? (b = kt.capRy * 2 + 7, y = 9) : r === "pipe" ? (m = kt.pipeRx * 2 + 6, g = kt.pipeRx + 12) : r === "cloud" ? (m = 22, g = 22, b = 15, y = 15) : r === "page" ? g = kt.padX + 4 : r === "person" && (b = 8 + kt.figure + 6, y = 6, m = 8, g = 8);
  let k = m + p + c + g, v = b + u + y;
  r === "person" ? k = Math.max(k, 76) : k = Math.max(k, kt.minWidth), r !== "person" && (v = Math.max(v, kt.minHeight + (r === "cylinder" ? 8 : 0))), k = Math.ceil(k / 2) * 2, v = Math.ceil(v / 2) * 2;
  const w = p + c, M = r === "person" ? (k - c) / 2 : m + (k - m - g - w) / 2;
  return {
    id: t,
    shape: r,
    kind: o,
    width: k,
    height: v,
    glyph: f,
    textX: r === "person" ? k / 2 : M + p,
    textTop: b,
    textBottom: v - y,
    textWidth: c,
    centred: r === "person",
    subStyle: i
  };
}
function $v(e, t, n) {
  const s = io(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((c) => c.mark?.[t] !== void 0 && c.mark[t] !== "none"), r = e.scene.steps.some((c) => {
    const h = c.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let i = 0, a = 1;
  for (const c of s) {
    const h = Qt(c, I.edgeLabel, Qe.maxText, n);
    a = Math.max(a, h.length), i = Math.max(i, We(h, I.edgeLabel, n));
  }
  const l = o ? Qe.markRoom : 0;
  return { width: Math.ceil(i) + l + 2, height: a * I.edgeLabel.line, textWidth: Math.ceil(i), markRoom: l, statusRoom: r ? Qe.statusRoom : 0 };
}
const Dt = {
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
}, Pe = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Xt = {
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
}, Tn = 11, ga = 3, Ts = 6, Bo = { mark: 24, badgeGap: 16, end: 8 }, ba = 13, Yt = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Fc = Math.min(I.label.size, I.edgeLabel.size, I.groupLabel.size, I.packet.size, I.frameTitle.size, I.stubName.size), Mv = ct.minText / Fc, va = 1.25, yr = 16 / 9;
function ya(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / yr) / Math.log(va));
  return yr * va ** Math.max(-8, Math.min(8, t));
}
const ls = I.stubName;
function ni(e, t, n) {
  const s = t === "error" ? Yt.errorRoom : 0;
  return e === null ? (t === "event" ? Yt.eventDot : Yt.dotWidth) + s : Math.ceil(n.width(e, I.packet)) + Yt.pad + s;
}
function Sv(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e.scene.steps)
    for (const o of s.send ?? []) {
      const r = ni(o.label ?? null, o.tone, t);
      for (let i = 0; i + 1 < o.path.length; i++)
        for (const a of e.edgesJoining(o.path[i] ?? "", o.path[i + 1] ?? "")) {
          const l = e.level(e.get(a)?.level ?? null)?.direction !== "down", c = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (l ? r : Yt.height) + 2 * Yt.clear + Yt.travel;
          n.set(a, { across: Math.max(c.across, Yt.height / 2 + Yt.clear), along: Math.max(c.along, r / 2 + Yt.clear), run: Math.max(c.run, h) });
        }
    }
  return n;
}
function As(e, t, n) {
  const s = Math.min(1, Math.abs(e) / Math.max(1, t));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function _v(e, t) {
  const n = t - 2 * te.side, s = Math.max(2, Math.round(n / te.bumpWidth)), o = n / s;
  if (e < te.side || e > t - te.side) return te.base;
  const r = Math.min(s - 1, Math.floor((e - te.side) / o)), i = te.side + (r + 0.5) * o, a = o * te.bumpRadius, l = te.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - i) ** 2)));
}
function wa(e, t) {
  const n = t - te.base, s = n * te.lobe, o = (t + te.base) / 2, r = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), i = e - o;
  return Math.abs(i) >= s ? te.side : Math.max(0, te.side + r - Math.sqrt(s * s - i * i));
}
function Ev(e, t) {
  const n = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (s, o) => As(s - o / 2, o / 2, kt.capRy), far: (s, o) => As(s - o / 2, o / 2, kt.capRy), centre: (s) => s / 2 };
    case "pipe":
      return t ? { near: (s, o) => As(s - o / 2, o / 2, kt.pipeRx), far: (s, o) => As(s - o / 2, o / 2, kt.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => Xt.headCy - Xt.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Xt.shoulderTop ? n / 2 - Xt.headR - 1 : o <= Xt.shoulderBottom ? n / 2 - Xt.shoulderHalf - 1 : Math.max(0, (n - e.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Xt.shoulderTop + Xt.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (s, o) => Math.max(0, wa(s, o) - 1), far: (s, o) => Math.max(0, wa(s, o) - 1), centre: (s) => (s + te.base) / 2 } : { near: (s) => Math.max(0, _v(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function zv(e, t) {
  const n = e.width;
  return t ? () => [Xt.figureTop + Xt.portInset, Xt.shoulderBottom - Xt.portInset] : (s, o) => s === "near" ? [o / 2 - Xt.shoulderHalf + Xt.portInset, o / 2 + Xt.shoulderHalf - Xt.portInset] : [Math.max(0, (n - e.textWidth) / 2), Math.min(n, (n + e.textWidth) / 2)];
}
function Wc(e, t, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const r of e.scene.steps) {
    const i = r.set?.[t]?.badge;
    typeof i == "string" && o.add(i);
  }
  for (const r of o) s = Math.max(s, xe(r, n));
  return s;
}
function Ov(e, t, n, s) {
  const o = Wc(e, t.id, s), r = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Tn, nearEnd: Tn, farStart: o > 0 ? ba : Ts, farEnd: r ? Tn : Ts } : { nearStart: Tn + ga, nearEnd: o > 0 ? Math.max(ba, o - Ln.overhang + ga) : Ts, farStart: Tn, farEnd: r ? Tn : Ts };
}
function Tv(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let r = 0, i = s?.change !== null && s?.change !== void 0;
  for (const l of e.scene.steps) {
    const c = l.set?.[t];
    typeof c?.label == "string" && o.add(c.label), typeof c?.badge == "string" && (r = Math.max(r, xe(c.badge, n))), l.mark?.[t] !== void 0 && l.mark[t] !== "none" && (i = !0);
  }
  let a = 0;
  for (const l of o) a = Math.max(a, n.width(l, I.groupLabel));
  return Math.ceil(a + (i ? Bo.mark : 0) + (r > 0 ? r + Bo.badgeGap : 0) + Bo.end);
}
function Gc(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const r = o.set?.[t]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function Av(e, t, n, s) {
  let o = 0;
  for (const r of Gc(e, t)) o = Math.max(o, n.width(r, s));
  return Math.ceil(o);
}
const ao = " › ";
function Pv(e, t) {
  const n = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Rv(e, t, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of e.objects.values())
    if (a.type === "node" && s.set(a.id, kv(e, a.id, t)), a.type === "edge") {
      const l = $v(e, a.id, t);
      l && o.set(a.id, l);
    }
  const r = Sv(e, t), i = /* @__PURE__ */ new Map();
  for (const [a, l] of e.levels) {
    const c = l.direction === "right", h = {
      direction: l.direction,
      aspect: n,
      readable: Mv,
      nodes: l.nodes.map((d) => {
        const u = s.get(d), f = e.get(d)?.group ?? null, p = { id: d, width: u?.width ?? kt.minWidth, height: u?.height ?? kt.minHeight, group: f !== null && l.groups.includes(f) ? f : null };
        if (!u) return p;
        const m = Ev(u, c), g = u.shape === "person" ? zv(u, c) : void 0;
        return { ...p, reserve: Ov(e, u, c, t), ...m ? { attach: m } : {}, ...g ? { span: g } : {} };
      }),
      edges: l.edges.map((d) => e.get(d)).filter((d) => d !== void 0 && d.ends !== null).map((d) => {
        const u = o.get(d.id), f = r.get(d.id);
        return {
          id: d.id,
          from: d.ends?.[0] ?? "",
          to: d.ends?.[1] ?? "",
          label: u ? { width: u.width, height: u.height } : null,
          labelGap: Qe.labelGap,
          statusRoom: u?.statusRoom ?? 0,
          corridor: f ? c ? f.across : f.along : 0,
          ...f ? { run: f.run } : {}
        };
      }),
      groups: l.groups.map((d) => ({ id: d, labelWidth: Tv(e, d, t) }))
    };
    i.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: i };
}
function Hc(e, t, n) {
  const { nodes: s, edgeLabels: o, inputs: r } = Rv(e, t, n), i = /* @__PURE__ */ new Map();
  for (const [m, g] of r) i.set(m, yv(g));
  const a = i.get(gn(null));
  if (!a) throw new Error("The scene has no top level.");
  const l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), f = (m, g, b, y, k) => {
    l.set(m, { key: m, owner: g, layout: b, x: y, y: k });
    for (const [v, w] of b.nodes) c.set(v, { x: w.x + y, y: w.y + k, width: w.width, height: w.height });
    for (const [v, w] of b.groupParts) {
      const M = w.map((O) => ({ x: O.x + y, y: O.y + k, width: O.width, height: O.height }));
      u.set(v, M), c.set(v, ye(M));
    }
  };
  f(gn(null), null, a, 0, 0);
  const p = (m) => {
    const g = l.get(gn(m)), b = e.level(m);
    if (!(!g || !b))
      for (const y of b.nodes) {
        const k = i.get(gn(y)), v = g.layout.nodes.get(y), w = s.get(y);
        if (!k || !v || !w) continue;
        const M = { x: v.x + g.x, y: v.y + g.y, width: v.width, height: v.height }, S = e.ancestors(y).map((J) => e.get(J)?.label ?? J).join(ao), T = Math.max(1, ...Gc(e, y).map((J) => Qt(J, I.label, w.textWidth, t).length)), _ = Dt.title + (T - 1) * I.frameTitle.line, P = I.frameTitle.size / I.label.size, R = (S ? t.width(S + ao, I.frameTitle) : 0) + w.textWidth * P, G = Dt.padX + Dt.statusGap + Dt.textGap + R + Dt.markGap + Dt.markRoom + Wc(e, y, t) + Dt.badgeInset + Dt.endRoom, N = [];
        for (const J of b.edges) {
          const tt = e.get(J), E = g.layout.edges.get(J);
          if (!tt?.ends || !E || tt.ends[0] !== y && tt.ends[1] !== y) continue;
          const U = tt.ends[1] === y, nt = U ? tt.ends[0] : tt.ends[1], Q = U ? E.end : E.start, x = g.layout.nodes.get(nt), j = Pv(Q, v), W = j === "left" || j === "right" ? (x ? x.y + x.height / 2 : Q.y) * 1e3 + Q.y : (x ? x.x + x.width / 2 : Q.x) * 1e3 + Q.x;
          N.push({ edge: J, other: nt, side: j, incoming: U, order: W, label: o.get(J), nameWidth: Av(e, nt, t, ls) });
        }
        const lt = /* @__PURE__ */ new Map();
        for (const J of N) lt.set(J.side, [...lt.get(J.side) ?? [], J]);
        for (const J of lt.values()) J.sort((tt, E) => tt.order - E.order || tt.edge.localeCompare(E.edge));
        const rt = (J, tt) => tt === "left" || tt === "right" ? Math.max(Pe.pitchSide, (J.label?.height ?? 0) + Qe.labelGap + ls.line + Pe.pitchPad) : Math.max(J.nameWidth, 2 * ((J.label?.width ?? 0) + Qe.labelGap)) + Pe.pitchEnd, et = (J) => (lt.get(J) ?? []).reduce((tt, E) => tt + rt(E, J), 0) + 2 * Pe.margin, it = Math.max(k.width, G, Dt.minWidth, et("top"), et("bottom")), st = _ + Math.max(k.height, et("left"), et("right")), dt = { x: M.x + M.width / 2 - it / 2, y: M.y + M.height / 2 - st / 2, width: it, height: st }, X = dt.x + (it - k.width) / 2, K = dt.y + _ + (st - _ - k.height) / 2, wt = [dt];
        for (const [J, tt] of lt) {
          const E = J === "left" || J === "right", U = tt.reduce((Q, x) => Q + rt(x, J), 0);
          let nt = E ? dt.y + _ + (st - _) / 2 - U / 2 : dt.x + it / 2 - U / 2;
          for (const Q of tt) {
            const x = rt(Q, J), j = nt + x / 2;
            nt += x;
            const W = Q.label?.width ?? 0, D = Q.label?.height ?? 0, B = Math.max(Pe.length, E ? W + Pe.labelRoom : D + Pe.labelRoom), F = J === "right" || J === "bottom" ? 1 : -1, H = E ? { x: J === "right" ? dt.x + it : dt.x, y: j } : { x: j, y: J === "bottom" ? dt.y + st : dt.y }, at = E ? { x: H.x + F * B, y: j } : { x: j, y: H.y + F * B }, ut = Q.incoming ? at : H, _t = Q.incoming ? H : at, It = { x: (ut.x + _t.x) / 2, y: (ut.y + _t.y) / 2 }, ae = _t.x - ut.x, Te = _t.y - ut.y, Gt = Math.hypot(ae, Te) || 1;
            let mt = null, qt = null;
            Q.label && (E ? (mt = { x: It.x - W / 2, y: It.y - Qe.labelGap - D, width: W, height: D }, qt = { ...mt, y: mt.y - Q.label.statusRoom }) : (mt = { x: It.x + Qe.labelGap, y: It.y - D / 2, width: W, height: D }, qt = { ...mt, x: mt.x + Q.label.statusRoom }));
            const pn = {
              segments: [[ut, { x: ut.x + ae / 3, y: ut.y + Te / 3 }, { x: ut.x + 2 * ae / 3, y: ut.y + 2 * Te / 3 }, _t]],
              mid: It,
              axis: E ? "horizontal" : "vertical",
              label: mt,
              labelAside: qt,
              start: ut,
              end: _t,
              endDirection: { x: ae / Gt, y: Te / Gt }
            }, He = ls.line;
            let Ae, ce;
            if (E) {
              const zn = at.x + F * Pe.nameGap;
              Ae = { x: zn, y: j - He / 2, anchor: J === "right" ? "start" : "end" }, ce = { x: J === "right" ? zn : zn - Q.nameWidth, y: j - He / 2, width: Q.nameWidth, height: He };
            } else {
              const zn = J === "bottom" ? at.y + Pe.nameGap : at.y - Pe.nameGap - He;
              Ae = { x: j, y: zn, anchor: "middle" }, ce = { x: j - Q.nameWidth / 2, y: zn, width: Q.nameWidth, height: He };
            }
            const qn = ye([
              { x: Math.min(ut.x, _t.x), y: Math.min(ut.y, _t.y), width: Math.abs(ae), height: Math.abs(Te) },
              ce,
              ...qt ? [qt] : [],
              ...mt ? [mt] : []
            ]);
            wt.push(qn);
            const Bh = { edge: Q.edge, owner: y, other: Q.other, side: J, route: pn, name: Ae, nameRect: ce, bounds: qn };
            let ys = d.get(Q.edge);
            ys || (ys = /* @__PURE__ */ new Map(), d.set(Q.edge, ys)), ys.set(y, Bh);
          }
        }
        h.set(y, { id: y, rect: dt, title: _, prefix: S, bounds: ye(wt) }), f(gn(y), y, k, X, K), p(y);
      }
  };
  return p(null), { aspect: n, levels: l, nodes: s, edgeLabels: o, rects: c, frames: h, parts: u, stubs: d, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Iv = {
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
}, Cv = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, Uo = { node: 9, group: 12 }, jv = 10;
function wr(e, t, n, s = 0) {
  const o = n.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const r = e.get(t)?.ends;
  return r && s < 2 ? `${wr(e, r[0], n, s + 1)} → ${wr(e, r[1], n, s + 1)}` : t;
}
function Lv(e) {
  return [...e.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function si(e, t) {
  const n = e.get(t), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Nv(e, t, n, s) {
  const o = e.get(t);
  if (!o || o.kind === null) return;
  const r = [];
  for (const l of e.index.linesAt(t)) {
    const c = e.get(l)?.ends;
    if (!c || !n.drawn.has(l)) continue;
    const h = c[0] === t ? c[1] : c[0];
    n.drawn.has(h) && r.push({ role: c[0] === t ? "sends-to" : "receives-from", id: h, label: n.label(h), via: l, viaLabel: s.objects.get(l)?.label ?? null });
  }
  const i = [];
  o.group !== null && n.drawn.has(o.group) && (r.push({ role: "inside", id: o.group, label: n.label(o.group) }), i.push(`inside group ${A(n.label(o.group))}`)), o.level !== null && n.drawn.has(o.level) && (r.push({ role: "inside", id: o.level, label: n.label(o.level) }), i.push(`inside ${A(n.label(o.level))}`));
  const a = [];
  if (o.hasInside) {
    const l = e.level(t)?.nodes ?? [], c = n.openPath.includes(t);
    if (c)
      for (const h of l) n.drawn.has(h) && r.push({ role: "contains", id: h, label: n.label(h) });
    a.push(c ? `It is open: the picture shows the ${vn(l.length, "node")} inside it.` : `It holds a smaller flow of ${vn(l.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: Iv[o.kind],
    kind: o.kind,
    ...si(e, t),
    where: i,
    told: ["inside"],
    packets: s.moment.packets.filter((l) => l.path.includes(t)).map((l) => ({ label: l.label, tone: l.tone })),
    relations: r,
    sentences: a
  };
}
function Zv(e, t, n, s) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [r, i] = o.ends, a = o.style ?? "sync", l = [];
  n.drawn.has(r) && l.push({ role: "from", id: r, label: n.label(r) }), n.drawn.has(i) && l.push({ role: "to", id: i, label: n.label(i) });
  const c = [`from ${A(n.label(r))} to ${A(n.label(i))}`, Cv[a]];
  o.level !== null && n.drawn.has(o.level) && c.push(`inside ${A(n.label(o.level))}`);
  const h = se(s.lasting), d = [];
  return h !== null && xn(e, t, s.lasting) && d.push(`It is drawn as a short stub at the frame of ${A(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...si(e, t),
    extra: { style: a, from: r, to: i },
    where: c,
    told: ["from", "to"],
    packets: s.moment.packets.filter((u) => u.hops.some((f) => f.edge === t)).map((u) => ({ label: u.label, tone: u.tone })),
    relations: l,
    sentences: d
  };
}
function Dv(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (e.level(s.level)?.nodes ?? []).filter((i) => e.get(i)?.group === t && n.drawn.has(i)), r = [];
  return s.level !== null && n.drawn.has(s.level) && r.push(`inside ${A(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...si(e, t),
    where: r,
    relations: o.map((i) => ({ role: "contains", id: i, label: n.label(i) }))
  };
}
function xa(e, t) {
  const n = Object.create(e);
  return n.state = (s) => t.get(s) ?? e.state(s), n;
}
class Fv {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const n = Ec(this.engine.model, t);
    return { open: t, openPath: n, openNodes: new Set(n) };
  }
  viewed(t, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (se(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let r = this.cache.get(o);
    return r || (r = Db(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, r)), r;
  }
  frame(t, n, s, o, r) {
    const i = this.engine.model, a = this.engine.machine, l = this.viewed(t, r.to), c = t < 0 ? pr(i, xa(a, /* @__PURE__ */ new Map([[-1, l]])), -1, 0, o, !1) : Ac(i, xa(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, r.to)], [t, l]])), t, n, s, o), h = o === "reduced" ? 1 : pt(r.p), d = r.from !== r.to && h < 1, u = d ? this.viewed(t, r.from) : l, f = d ? 1 - pt(2 * h) : 0, p = d ? pt(2 * h - 1) : 1;
    if (d) {
      for (const [g, b] of c.objects) {
        const y = u.drawn.has(g), k = l.drawn.has(g);
        y !== k && c.objects.set(g, { ...b, visible: k ? p * b.visible : f, entering: k ? "appear" : "disappear" });
      }
      for (const g of c.open.keys()) {
        const b = u.lasting.openNodes.has(g), y = l.lasting.openNodes.has(g);
        b !== y && c.open.set(g, y ? be(pt(2 * h)) : 1 - be(pt(2 * h - 1)));
      }
      c.forms = ti(i, u.lasting, l.lasting, f, p);
    }
    const m = (g) => {
      const b = se(u.lasting) === g, y = se(l.lasting) === g;
      return b === y ? y ? 1 : 0 : y ? p : f;
    };
    return c.packets = c.packets.flatMap((g) => {
      const b = m(g.level);
      return b > 0 ? [{ ...g, opacity: g.opacity * b }] : [];
    }), c.common = {
      ...c.common,
      callouts: c.common.callouts.flatMap((g) => {
        const b = u.drawn.has(g.at), y = l.drawn.has(g.at), k = b === y ? y ? 1 : 0 : y ? p : f;
        return k > 0 ? [{ ...g, opacity: g.opacity * k }] : [];
      })
    }, c.viewState = l, c;
  }
}
function Wv(e) {
  const t = e.model, n = new Fv(e), s = Lv(t);
  return {
    state: (o) => e.state(o),
    order: (o) => s.flatMap((r) => r.filter((i) => o.has(i))),
    label: (o, r) => wr(t, o, r),
    facts: (o, r) => {
      const i = r.state;
      switch (t.get(o)?.type) {
        case "node":
          return Nv(t, o, r, i);
        case "edge":
          return Zv(t, o, r, i);
        case "group":
          return Dv(t, o, r);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => se(e.state(o).lasting),
      drawn: (o, r) => n.viewed(o, r).drawn,
      frame: (o, r, i, a, l) => n.frame(o, r, i, a, l)
    }
  };
}
function Bc(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function Gv(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : { x: At(e.x, t.x, n), y: At(e.y, t.y, n), width: At(e.width, t.width, n), height: At(e.height, t.height, n) };
}
function ka(e, t, n, s) {
  const o = t.label && t.labelAside ? n === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: Tc(t.segments, jv), areas: [...o ? [o] : [], ...s] };
}
function Hv(e, t, n) {
  const s = e.model, o = Bc(e, n), r = o.lasting, i = se(r), a = o.drawn, l = [];
  for (const [c, h] of s.levels) {
    const d = t.levels.get(c);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      for (const g of t.parts.get(p) ?? (m ? [m] : [])) l.push({ id: p, form: "body", rect: g, radius: Uo.group });
    }
    const u = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const m = o.objects.get(p)?.status ?? "idle";
      if (i !== null && xn(s, p, r)) {
        const b = t.stubs.get(p)?.get(i);
        b && u.push(ka(p, b.route, m, [b.nameRect]));
        continue;
      }
      const g = d?.layout.edges.get(p);
      g && d && l.push(ka(p, jc(g, d.x, d.y), m, []));
    }
    const f = [];
    for (const p of h.nodes) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      if (!m) continue;
      const g = t.frames.get(p);
      if (!g) {
        l.push({ id: p, form: "body", rect: m, radius: Uo.node });
        continue;
      }
      const b = pt(n.frame?.open.get(p) ?? (p === i ? 1 : 0));
      f.push({ id: p, form: "body", rect: Gv(m, g.rect, b), radius: At(Uo.node, Dt.radius, b) });
    }
    l.push(...f, ...u);
  }
  return l;
}
function Bv(e, t, n) {
  const s = se(Bc(e, n).lasting);
  if (s === null) return null;
  const o = t.frames.get(s);
  return !o || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
}
const Se = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Uc = 9, $a = 12, Vc = 9, Ma = { probe: 6 }, tn = { node: 6, label: 3, glyph: Vc }, Sa = { node: 10, edge: 6 }, Jn = { body: 0.24, person: 0.4, labelPad: 2, reach: 600 }, Ue = 1e5;
function Uv(e, t, n) {
  const s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = kt.capRy;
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
      const o = kt.pipeRx;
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
      const o = Xt, r = t / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), l = $(r + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${i}${c}`,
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
      const o = te, r = (n - o.base) * o.lobe, i = t - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), l = i / a;
      let c = `M${$(o.side)} ${$(n)}H${$(t - o.side)}A${$(r)} ${$(r)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const d = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(d)} ${$(o.base)}`;
      }
      return c += `A${$(r)} ${$(r)} 0 0 0 ${$(o.side)} ${$(n)}Z`, {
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
      const o = kt.fold;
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
      return { body: Vt(0, 0, t, n, Uc), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: n }, ring: s };
  }
}
function Vv(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * t) / Math.max(1, n.width), i = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
class qv {
  constructor(t, n, s, o, r, i, a, l) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.frame = a, this.paths = Uv(r, o.width, o.height), this.dx = (o.width - r.width) / 2, this.dy = r.shape === "person" ? 0 : (o.height - r.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = z(t, "g", { class: `rv-node rv-kind-${r.kind}`, "data-id": s, transform: Kt(o.x, o.y) }, n);
    const c = z(t, "g", {}, this.root);
    this.rings = new Ge(t, c), this.fill = z(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = z(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = z(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = z(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: l }, this.root), this.paths.detail && (this.detail = z(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let d = 0; d < 2; d++)
      this.outlines.push({
        closed: z(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? z(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = z(t, "line", { class: "rv-frame-rule" }, this.root)), r.glyph && (this.kind = Cc(t, r.kind), this.root.appendChild(this.kind)), this.labelGroup = z(t, "g", {}, this.root), this.labels = [0, 1].map(() => new Jt(t, this.labelGroup, "rv-label", I.label, i.measure)), a && (this.prefix = new Jt(t, this.root, "rv-frame-prefix", I.frameTitle, i.measure)), this.subGroup = z(t, "g", {}, this.root);
    const h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Jt(t, this.subGroup, h, r.subStyle, i.measure)), a && (this.open = Hb(t), this.root.appendChild(this.open), C(this.open, "transform", Kt(this.paths.open.x, this.paths.open.y))), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] })), a && (this.openMark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] }))), this.status = new we(t, this.root, dn, (d, u) => u === "idle" ? null : Po(d, u)), this.badge = new Vn(t, this.root, i);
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
  lines(t, n) {
    if (t === null) return 0;
    const s = `${n ? "s" : "l"}:${t}`;
    let o = this.lineCache.get(s);
    return o === void 0 && (o = Qt(t, n ? this.box.subStyle : I.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(t, n) {
    const s = Dc(this.lines(t, !1), this.lines(n, !0), this.box.subStyle);
    return this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2;
  }
  morphRect(t) {
    const n = this.local;
    return !n || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: At(0, n.x, t), y: At(0, n.y, t), width: At(this.rect.width, n.width, t), height: At(this.rect.height, n.height, t) };
  }
  draw(t, n, s, o, r) {
    const i = ke(t), a = t.visible * i;
    if (q(this.root, a), a <= 0) return;
    const l = this.local ? pt(n) : 0, c = this.box.shape === "person" ? Jn.person : Jn.body;
    q(this.light, pt(r * (1 - l) * c / Math.max(i, 1e-3)));
    const h = this.box, d = re(t.status, "off"), u = re(t.status, "error"), f = re(t.mark, "removed"), p = this.morphRect(l), m = Vt(p.x, p.y, p.width, p.height, At(Uc, Dt.radius, l));
    if (this.openFill) {
      C(this.openFill, "d", m);
      for (const K of this.outlines) K.open && C(K.open, "d", m);
    }
    const g = l > 0 ? 1 : 0;
    q(this.fill, (1 - d) * (1 - g)), this.openFill && q(this.openFill, g), C(this.hatch, "d", l > 0.5 ? m : this.paths.body), q(this.hatch, u), this.detail && q(this.detail, 1 - l), jt(t.mark).forEach(([K, wt], J) => {
      const tt = this.outlines[J];
      if (tt) {
        if (tt.mark !== K) {
          tt.mark = K;
          const E = `rv-outline${K ? ` rv-m-${K}` : ""}`;
          C(tt.closed, "class", E), tt.open && C(tt.open, "class", E);
        }
        q(tt.closed, wt * (tt.open ? 1 - g : 1)), tt.open && q(tt.open, wt * g);
      }
    });
    const b = h.centred ? "middle" : "start";
    jt(t.label).forEach(([K, wt], J) => {
      const tt = this.labels[J];
      tt && (tt.set(K, { x: 0, y: 0, anchor: b, width: h.textWidth, line: I.label.line }), tt.opacity(wt), tt.strike(f), tt.fill(d > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(d * 100)}%, var(--rv-text))` : null));
    });
    const y = this.textTop(t.label.to, t.sublabel.to), k = h.textX + this.dx;
    let v = k, w = y, M = 1;
    const O = I.frameTitle.size / I.label.size, S = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * O, T = this.local, _ = T ? T.y + Dt.title / 2 : 0, P = T ? T.x + Dt.padX + Dt.statusGap + Dt.textGap : 0, R = o ? `${o}${ao}` : "", G = R ? this.env.measure.width(R, I.frameTitle) : 0;
    if (T && this.frame) {
      const K = Math.max(1, this.lines(t.label.to, !1)), wt = P + G + (h.centred ? S / 2 : 0), J = T.y + (this.frame.title - K * I.label.line * O) / 2;
      v = At(k, wt, l), w = At(y, J, l), M = At(1, O, l);
    }
    C(this.labelGroup, "transform", Kt(v, w, M)), this.kind && (C(this.kind, "transform", Kt(k - kt.glyph - kt.glyphGap, y + I.label.line / 2 - kt.glyph / 2)), q(this.kind, 1 - l));
    const N = y + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * I.label.line + kt.subGap);
    jt(t.sublabel).forEach(([K, wt], J) => {
      const tt = this.subs[J];
      tt && (tt.set(K, { x: k, y: N, anchor: b, width: h.textWidth, line: h.subStyle.line }), tt.opacity(wt * (1 - l)));
    });
    const lt = pt(2 * l - 1);
    if (this.prefix && T && (this.prefix.set(R || null, { x: p.x + (P - T.x), y: p.y + (Dt.title - I.frameTitle.line) / 2, anchor: "start", width: 1e5, line: I.frameTitle.line }), this.prefix.opacity(lt)), this.rule && this.frame) {
      const K = p.y + this.frame.title;
      C(this.rule, "x1", p.x), C(this.rule, "x2", p.x + p.width), C(this.rule, "y1", K), C(this.rule, "y2", K), q(this.rule, lt);
    }
    const rt = this.paths;
    this.open && q(this.open, 1 - l);
    const et = T ? { x: T.x + Dt.padX + Vc - 1, y: _ } : rt.status;
    this.status.draw(t.status, { x: At(rt.status.x, et.x, l), y: At(rt.status.y, et.y, l), scale: 1 }, s);
    const it = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, st = h.centred ? v + it / 2 : v + it, dt = pt(2 * l - 1);
    l > 0 && this.openMark ? (this.mark.draw(t.mark, { x: rt.mark.x, y: rt.mark.y, scale: 1 }, 0), q(this.mark.group, pt(1 - 2 * l)), this.openMark.draw(t.mark, { x: st + Dt.markGap, y: w + I.label.line * M / 2, scale: 1 }, 0), q(this.openMark.group, dt)) : (this.mark.draw(t.mark, { x: rt.mark.x, y: rt.mark.y, scale: 1 }, 0), q(this.mark.group, 1), this.openMark && q(this.openMark.group, 0));
    const X = T ? { x: T.x + T.width - Dt.badgeInset, y: _ } : rt.badge;
    this.badge.draw(t.badge, { x: At(rt.badge.x, X.x, l), y: At(rt.badge.y, X.y, l), scale: 1, align: l > 0.5 ? "end" : rt.badgeAlign }), this.rings.draw(t.pulses, (K) => l > 0 ? { d: Vt(p.x - K, p.y - K, p.width + 2 * K, p.height + 2 * K, Dt.radius + K) } : Vv(rt, K));
  }
  hideRects() {
    const t = this.rect;
    if (this.box.shape !== "person") return [t];
    const n = this.paths.ring, s = Math.max(this.box.textWidth, n.width), o = this.box.textTop - Jn.labelPad;
    return [
      { x: t.x + n.x, y: t.y + n.y, width: n.width, height: n.height },
      { x: t.x + (t.width - s) / 2, y: t.y + o, width: s, height: t.height - o }
    ];
  }
  maskInto(t, n) {
    if (this.box.shape === "person") {
      for (const s of this.hideRects()) z(t, "rect", { ...s, fill: "black" }, n);
      return;
    }
    z(t, "path", { d: this.paths.body, transform: Kt(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(t, n) {
    const s = this.hideRects(), o = (a) => s.some((l) => a.x >= l.x - 0.5 && a.x <= l.x + l.width + 0.5 && a.y >= l.y - 0.5 && a.y <= l.y + l.height + 0.5), r = (a) => ({ x: t.x + n.x * a, y: t.y + n.y * a });
    let i = 0;
    for (; i < Jn.labelPad * 4 && !o(r(i)); ) i += 1;
    for (; i < Jn.reach && o(r(i + 1)); ) i += 1;
    return i;
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    const t = [];
    for (const n of [this.paths.status, this.paths.mark, this.paths.open]) t.push({ x: this.rect.x + n.x - tn.glyph, y: this.rect.y + n.y - tn.glyph, width: 2 * tn.glyph, height: 2 * tn.glyph });
    return t;
  }
}
class Xv {
  constructor(t, n, s, o, r) {
    this.id = s, this.rects = o, this.root = z(t, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((i) => {
      const a = new Ge(t, z(t, "g", {}, this.root)), l = { x: i.x, y: i.y, width: i.width, height: i.height, rx: $a };
      z(t, "rect", { ...l, class: "rv-group-frame rv-group-fill" }, this.root);
      const c = [0, 1].map(() => ({ el: z(t, "rect", { ...l, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Jt(t, this.root, "rv-group-label", I.groupLabel, r.measure));
      return { rect: i, outlines: c, labels: h, rings: a };
    }), this.mark = new we(t, this.root, Fe, (i, a) => ({ element: ln(i, a), dots: [] })), this.badge = new Vn(t, this.root, r);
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
    return this.rects.map((t) => ({ x: t.x, y: t.y, width: Math.min(t.width, Se.padX * 2 + this.titleWidth + 2 * Se.markGap), height: Se.height }));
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
    const n = t.visible * ke(t);
    if (q(this.root, n), n <= 0) return;
    const s = re(t.mark, "removed");
    for (const i of this.parts) {
      jt(t.mark).forEach(([l, c], h) => {
        const d = i.outlines[h];
        d && (d.mark !== l && (d.mark = l, C(d.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), q(d.el, c));
      }), jt(t.label).forEach(([l, c], h) => {
        const d = i.labels[h];
        d && (d.set(l, { x: i.rect.x + Se.padX, y: i.rect.y + Se.top, anchor: "start", width: Math.max(60, i.rect.width - 2 * Se.padX), line: I.groupLabel.line }), d.opacity(c), d.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
      });
      const a = i.rect;
      i.rings.draw(t.pulses, (l) => ({ d: Vt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, $a + l) }));
    }
    const o = this.rect, r = o.y + Se.top + I.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + Se.padX + this.titleWidth + Se.markGap, y: r, scale: Se.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - Se.badgeInset, y: r, scale: 1, align: "end" });
  }
}
class Yv {
  constructor(t, n, s, o, r, i) {
    this.stub = s, this.line = new ei(t, n, s.edge, s.route, o, r, i, "rv-edge rv-stub"), this.name = new Jt(t, this.line.extra, "rv-stub-name", ls, i.measure);
  }
  stub;
  line;
  name;
  draw(t, n, s) {
    this.line.draw(t, 0, n), !(n * t.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: ls.line });
  }
}
class Kv {
  constructor(t, n, s) {
    this.env = s, this.holder = z(t, "g", {}, n), this.root = z(t, "g", { class: "rv-packet" }, this.holder), this.halo = z(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = z(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = z(t, "path", { class: "rv-packet-cross" }, this.root), this.text = z(t, "text", { "text-anchor": "middle", y: gs(I.packet.size) }, this.root);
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
  hideIn(t, n, s, o) {
    if (this.maskKey === t) return;
    this.maskKey = t;
    const r = this.holder.ownerDocument;
    this.mask?.remove();
    const i = z(r, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -Ue, y: -Ue, width: 2 * Ue, height: 2 * Ue }, n);
    z(r, "rect", { x: -Ue, y: -Ue, width: 2 * Ue, height: 2 * Ue, fill: "white" }, i);
    for (const a of o) a.maskInto(r, i);
    this.mask = i, C(this.holder, "mask", `url(#${s})`);
  }
  hide() {
    q(this.root, 0), this.clearMask(), C(this.holder, "visibility", "hidden");
  }
  clearMask() {
    this.maskKey !== "" && (this.maskKey = "", this.mask?.remove(), this.mask = null, C(this.holder, "mask", null));
  }
  setup(t, n) {
    if (this.tone === t && this.label === n) return;
    this.tone = t, this.label = n, C(this.root, "class", `rv-packet rv-packet-${t}`);
    const s = t === "error" ? Yt.errorRoom : 0, o = Yt.height, r = ni(n, t, this.env.measure);
    this.width = r;
    const i = r / 2, a = Yt.dotWidth / 2;
    let l;
    if (t === "event") {
      const c = n === null ? i : 7;
      l = n === null ? `M0 ${-i}L${i} 0 0 ${i}${-i} 0Z` : `M${-i} 0L${-i + c} ${-o / 2}H${i - c}L${i} 0L${i - c} ${o / 2}H${-i + c}Z`;
    } else {
      const c = n === null ? Math.min(i, a) : o / 2;
      l = Vt(-i, -(n === null ? a : o / 2), r, n === null ? 2 * a : o, c);
    }
    if (C(this.shape, "d", l), C(this.halo, "d", l), C(this.text, "x", s / 2), this.text.textContent = n ?? "", t === "error") {
      const c = -i + 9;
      C(this.cross, "d", `M${$(c - 2.6)} -2.6L${$(c + 2.6)} 2.6M${$(c + 2.6)} -2.6L${$(c - 2.6)} 2.6`), q(this.cross, 1);
    } else q(this.cross, 0);
  }
}
class Jv {
  constructor(t, n, s, o) {
    this.owner = s, this.index = o, this.root = z(t, "g", { class: "rv-level" }, n), this.groups = z(t, "g", {}, this.root), this.edges = z(t, "g", {}, this.root), this.nodes = z(t, "g", {}, this.root), this.frames = z(t, "g", {}, this.root), this.stubs = z(t, "g", {}, this.root), this.packets = z(t, "g", {}, this.root);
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
function Ps(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class Qv {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = ya(n.aspect), this.layout = Hc(t.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-flow" });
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
  buildLevel(t, n) {
    const s = this.model.level(t);
    if (!s) return;
    const o = this.env.document, r = new Jv(o, this.content, t, this.levels.size);
    this.levels.set(t, r);
    const i = this.layout.levels.get(t === null ? "" : t);
    for (const l of s.groups) {
      const c = this.layout.rects.get(l), h = this.layout.parts.get(l) ?? (c ? [c] : []);
      h.length > 0 && this.groups.set(l, new Xv(o, r.groups, l, h, this.env));
    }
    for (const l of s.edges) {
      const c = i?.layout.edges.get(l), h = this.model.get(l);
      if (!c || !h || !i) continue;
      const d = h.style ?? "sync", u = this.layout.edgeLabels.get(l);
      this.edges.set(l, new ei(o, r.edges, l, jc(c, i.x, i.y), d, u, this.env));
      const f = this.layout.stubs.get(l);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, g] of f) p.set(m, new Yv(o, r.stubs, g, d, u, this.env));
        this.stubs.set(l, p);
      }
    }
    const a = [];
    for (const l of s.nodes) {
      const c = this.layout.rects.get(l), h = this.layout.nodes.get(l);
      if (!c || !h) continue;
      const d = this.layout.frames.get(l) ?? null;
      this.nodes.set(l, new qv(o, d ? r.frames : r.nodes, l, c, h, this.env, d, n)), d && a.push(l);
    }
    for (const l of a) this.buildLevel(l, n);
  }
  fits(t) {
    return ya(t) === this.aspect;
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
    const o = se(n.lasting);
    if (s.type === "node") {
      if (t === o) return this.frameBounds(t);
      const a = this.layout.rects.get(t);
      return a ? Pt(a, Sa.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(t);
    if (o !== null && xn(this.model, t, n.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const r = this.edges.get(t);
    if (!r) return;
    const i = r.labelRect(n.objects.get(t)?.status);
    return Pt(ye([...r.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...i ? [i] : []]), Sa.edge);
  }
  bounds(t, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (t.kind === "all") {
      const i = se(s.lasting);
      return { rect: i !== null ? this.frameBounds(i) : this.layout.top, scale: 1 };
    }
    if (t.kind === "open") return { rect: this.frameBounds(t.id), scale: 1 };
    const o = [], r = new Set(t.ids);
    for (const i of t.ids) {
      const a = this.rectOf(i, s);
      a && o.push(a);
    }
    for (const i of this.edges.keys()) {
      const a = this.model.get(i)?.ends;
      if (r.has(i) || !a || !r.has(a[0]) || !r.has(a[1]) || !s.drawn.has(i)) continue;
      const l = this.rectOf(i, s);
      l && o.push(l);
    }
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: ye(o), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), r = se(o.lasting);
    if (s.type === "edge") {
      if (r !== null && xn(this.model, t, o.lasting)) {
        const h = this.stubs.get(t)?.get(r);
        if (!h) return;
        const d = h.line.labelRect(o.objects.get(t)?.status), u = h.stub.route.mid;
        return d ?? { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
      }
      const i = this.edges.get(t);
      if (!i) return;
      const a = i.geometry.mid, l = i.labelRect(o.objects.get(t)?.status), c = this.layout.edgeLabels.get(t)?.markRoom ?? 0;
      return l ? { ...l, x: l.x + c, width: Math.max(1, l.width - c) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
    }
    if (s.type === "group") return this.groups.get(t)?.titleRect() ?? this.layout.rects.get(t);
    if (t === r) {
      const i = this.layout.frames.get(t);
      if (i) return { x: i.rect.x, y: i.rect.y, width: i.rect.width, height: i.title };
    }
    return this.layout.rects.get(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = se(s.lasting), r = [], i = [];
    for (const [l, c] of this.nodes) {
      if (!s.drawn.has(l)) continue;
      const h = s.objects.get(l);
      if (l === o && c.frame) {
        r.push({ x: c.frame.rect.x, y: c.frame.rect.y, width: c.frame.rect.width, height: c.frame.title });
        continue;
      }
      r.push(Pt(c.rect, tn.node));
      const d = c.badgeRect(h?.badge ?? null);
      d && r.push(Pt(d, 2)), r.push(...c.cornerRects());
    }
    for (const [l, c] of this.groups)
      s.drawn.has(l) && r.push(...c.titleRects());
    for (const [l, c] of this.edges) {
      if (!s.drawn.has(l)) continue;
      const h = s.objects.get(l)?.status;
      if (o !== null && xn(this.model, l, s.lasting)) {
        const u = this.stubs.get(l)?.get(o);
        if (!u) continue;
        const f = u.line.labelRect(h);
        f && r.push(Pt(f, tn.label)), r.push(Pt(u.stub.nameRect, tn.label)), i.push(u.line.geometry.samples);
        continue;
      }
      const d = c.labelRect(h);
      d && r.push(Pt(d, tn.label)), i.push(c.geometry.samples.filter((u, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const l of s.moment.packets) {
      const c = ni(l.label, l.tone, this.env.measure), h = this.trackFor(t, `packet:${String(l.index)}`, l.hops, c);
      if (h)
        for (const d of h.hops) {
          const u = Math.max(8, c / 2);
          for (let f = d.lo; f <= d.hi + 0.01; f += u) {
            const p = d.line.at(d.line.length > 0 ? f / d.line.length : 0).point;
            r.push({ x: p.x - c / 2, y: p.y - Yt.height / 2, width: c, height: Yt.height });
          }
        }
    }
    const a = { rects: r, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  trackFor(t, n, s, o) {
    const r = `${String(t)}|${n}|${String(o)}`;
    if (this.tracks.has(r)) return this.tracks.get(r) ?? null;
    const i = [];
    let a = 0;
    const l = Yt.height;
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(r, null), null;
      const m = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), g = new ms(m), b = g.length, y = (M, O) => {
        const S = g.at(M / Math.max(1, b)).point, T = g.at(O / Math.max(1, b)).point, _ = Math.hypot(T.x - S.x, T.y - S.y) || 1;
        return { x: (T.x - S.x) / _, y: (T.y - S.y) / _ };
      }, k = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (l / 2) + Yt.clear;
      let v = k(y(0, Math.min(b, Ma.probe))), w = b - k(y(b, Math.max(0, b - Ma.probe)));
      w < v && (v = b / 2, w = b / 2), i.push({ line: g, lo: v, hi: w, start: a }), a += w - v;
    }
    const c = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(c)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const d = Lb({
      path: c,
      lines: i.map((f) => f.line.points),
      width: o,
      height: l,
      room: (f, p, m) => this.nodes.get(f)?.room(p, m) ?? 0
    }), u = { hops: i, total: a, width: o, passage: d, nodes: h };
    return this.tracks.set(r, u), u;
  }
  placePacket(t, n) {
    const s = t.hops[t.hops.length - 1];
    if (!s) return null;
    if (n.still || !t.passage) {
      const r = s.hi;
      return { point: s.line.at(s.line.length > 0 ? r / s.line.length : 0).point, opacity: n.opacity, lights: /* @__PURE__ */ new Map() };
    }
    const o = Zb(t.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(t, n) {
    return this.model.ancestors(t).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(ao);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [i, a] of this.groups) {
      const l = t.objects.get(i);
      l && a.draw(l);
    }
    for (const [i, a] of this.edges) {
      const l = t.objects.get(i);
      if (!l) continue;
      const c = t.forms.get(i);
      a.draw(l, t.highlight.get(i) ?? 0, c ? c.line : 1);
      const h = this.stubs.get(i);
      if (h)
        for (const [d, u] of h) {
          const f = u.stub.other;
          u.draw(l, c?.stubs.get(d) ?? 0, t.objects.get(f)?.label.to ?? this.model.get(f)?.label ?? f);
        }
    }
    const s = /* @__PURE__ */ new Map(), o = [], r = /* @__PURE__ */ new Set();
    for (const i of [...t.packets, ...t.landings]) {
      const a = this.levels.get(i.level);
      if (!a) continue;
      let l = a.packetViews.get(i.key);
      if (!l) {
        l = new Kv(this.env.document, a.packets, this.env);
        const d = Ps(i.key), u = [...a.packetViews].filter(([f]) => Ps(f) > d).sort((f, p) => Ps(f[0]) - Ps(p[0]))[0];
        u && a.packets.insertBefore(l.holder, u[1].holder), a.packetViews.set(i.key, l);
      }
      l.setup(i.tone, i.label);
      const c = this.trackFor(t.step, i.key, i.hops, l.width), h = c ? this.placePacket(c, i) : null;
      if (!(!c || !h)) {
        for (const [d, u] of h.lights) s.set(d, Math.max(s.get(d) ?? 0, u));
        h.opacity <= 0 || (i.still ? l.clearMask() : l.hideIn(`${String(t.step)}|${i.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${i.key.replace(/[^\w-]/g, "-")}`, c.nodes), o.push({ view: l, point: h.point, opacity: h.opacity }));
      }
    }
    for (const [i, a] of this.nodes) {
      const l = t.objects.get(i);
      l && a.draw(l, t.open.get(i) ?? 0, t.busyPhase, a.frame ? this.prefixOf(i, t) : "", s.get(i) ?? 0);
    }
    for (const [i, a] of this.levels)
      i !== null && C(a.root, "visibility", (t.open.get(i) ?? 0) > 0 ? null : "hidden");
    for (const { view: i, point: a, opacity: l } of o)
      C(i.holder, "visibility", null), C(i.root, "transform", Kt(a.x, a.y)), q(i.root, l), r.add(i);
    for (const i of this.levels.values()) for (const a of i.packetViews.values()) r.has(a) || a.hide();
  }
  shapes(t) {
    return Hv(this.engine, this.layout, t);
  }
  back(t) {
    return Bv(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class ty {
  constructor(t) {
    this.scene = t, this.model = new Qr(t), this.machine = new fn(this.model.index, t.steps, zc(this.model)), this.selection = Wv(this);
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
    return t < 0 ? pr(this.model, this.machine, -1, 0, o, !1) : Ac(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return pr(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Qv(this, t);
  }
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
  noteGap: 16
};
function qc(e) {
  return Math.max($t.titleMin, Math.min($t.titleMax, e * $t.titleShare - $t.titleX));
}
function ey(e, t, n) {
  return Qt(e, I.title, qc(t), n).length * I.title.line;
}
function bs(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, ey(o, t, n));
  return s > 0 ? Math.max(0, $t.titleY + s + $t.titleGap - ct.pad / 2) : 0;
}
const Qn = /* @__PURE__ */ new Map(), ny = 64;
function sy(e) {
  const t = JSON.stringify(e), n = Qn.get(t);
  if (n) return n;
  const s = oy(e);
  if (Qn.size >= ny) {
    const o = Qn.keys().next().value;
    o !== void 0 && Qn.delete(o);
  }
  return Qn.set(t, s), s;
}
function _a(e, t, n) {
  const s = ct.minText / Fc;
  return {
    width: (e * s + 2 * ct.pad) / ct.width * ee.width,
    height: (t * s + 2 * ct.pad + n) / ct.height * ee.height
  };
}
function oy(e) {
  const t = new Qr(e), n = Hc(t, ro, yr), s = bs(e.steps.flatMap((u) => u.title !== void 0 ? [u.title] : []), ct.width, ro), o = (u) => Math.max(u.width / ee.width, u.height / ee.height);
  let r = _a(n.top.width, n.top.height, s), i = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const u of e.steps) if (typeof u.open == "string") for (const f of [...t.ancestors(u.open), u.open]) a.add(f);
  for (const u of a) {
    const f = n.frames.get(u);
    if (!f) continue;
    const p = _a(f.bounds.width, f.bounds.height, s);
    o(p) > o(r) && (r = p, i = `the inside of "${u}"`);
  }
  const l = [...t.objects.values()].filter((u) => u.type === "node" && typeof u.label == "string").map((u) => u.label).sort((u, f) => f.length - u.length || u.localeCompare(f)).slice(0, 3), c = l.length > 0 ? ` (the longest: ${vt(l)})` : "", d = [...t.objects.values()].filter((u) => u.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: r.width,
    height: r.height,
    narrower: `Make ${i} narrower: shorten the longest labels${c}, leave out nodes and edges the story does not need${d}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${i} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function ps(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function ry(e) {
  return ps({ ...e, id: e.id ?? eb(e.from, e.to), style: e.style ?? "sync" });
}
function iy(e) {
  return ps({ ...e });
}
function ay(e) {
  const { inside: t, ...n } = e, s = ps({ ...n });
  return t && (s.inside = Xc(t)), s;
}
function Xc(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map(ay),
    edges: (e.edges ?? []).map(ry),
    groups: (e.groups ?? []).map(iy)
  };
}
function ly(e) {
  const { send: t, ...n } = e, s = ps({ ...n });
  return t && (s.send = t.map((o) => ps({ ...o, tone: o.tone ?? "request" }))), s;
}
function cy(e) {
  const t = Xc(e), n = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map(ly)
  };
  return e.id !== void 0 && (n.id = e.id), e.summary !== void 0 && (n.summary = e.summary), n;
}
const Yc = [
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
], hy = ["sync", "async", "data"], Kc = ["right", "down"], uy = ["request", "response", "event", "data", "error"], Jc = Lt({
  id: ie.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: he,
  to: he,
  label: Oe.optional(),
  style: Me(hy).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: En().optional(),
  ...ze
}), Qc = Lt({
  id: ie,
  label: Oe,
  hidden: En().optional(),
  ...ze
}), th = Lt({
  id: ie,
  kind: Me(Yc),
  label: Oe,
  sublabel: _o.optional(),
  group: ie.optional().describe("Id of a group on the same level"),
  hidden: En().optional(),
  get inside() {
    return dy.optional();
  },
  ...ze
}), dy = Lt({
  direction: Me(Kc).optional(),
  get nodes() {
    return St(th).min(1).max(Y.nodesPerLevel.hard);
  },
  edges: St(Jc).max(Y.edgesPerLevel.hard).optional(),
  groups: St(Qc).max(Y.groupsPerLevel.hard).optional()
}), fy = Lt({
  path: St(he).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ut().min(1).max(Y.packetLabel.hard).optional(),
  tone: Me(uy).optional(),
  with: Hn("previous").optional().describe("Start together with the packet before it")
}), py = {
  direction: Me(Kc).optional(),
  nodes: St(th).min(1).max(Y.nodesPerLevel.hard),
  edges: St(Jc).max(Y.edgesPerLevel.hard).optional(),
  groups: St(Qc).max(Y.groupsPerLevel.hard).optional()
}, my = {
  send: St(fy).max(Y.packetsPerStep.hard).optional(),
  open: Ut().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, gy = Eo("flow", py, my), by = 3, vy = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${by * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${I.packet.size}px; font-weight: ${I.packet.weight}; }
`, yy = Oo({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: gy,
  css: vy,
  normalise: cy,
  check: (e, t, n) => {
    Pb(e, t, n);
  },
  size: (e) => sy(e),
  engine: (e) => new ty(e)
}), wy = [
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
], xy = [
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
], ky = 0.63;
function Ea(e) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of e) {
    for (const r of o) t.set(r, s);
    n = Math.max(n, s);
  }
  return { widths: t, widest: n };
}
const za = { regular: Ea(wy), bold: Ea(xy) }, Oa = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * ky;
    const { widths: n, widest: s } = t.weight >= 600 ? za.bold : za.regular;
    let o = 0;
    for (const r of e) o += n.get(r) ?? s;
    return o * t.size;
  }
}, yt = {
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
}, eh = {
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
}, xr = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function $y(e) {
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
const nh = {
  normal: { minWidth: yt.minWidth, maxText: yt.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, My = 9;
function Sy(e, t) {
  const n = My + yt.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + n;
    case "pipe":
      return t - 4.4 + yt.pipeRx * 0.7 + n;
    case "person":
      return 2 * (t + eh.badgeDx - 16);
    case "cloud":
      return t + xr.side - 8 + xr.side + 8 + n;
    case "page":
      return t + yt.fold - 8 + n;
    default:
      return t - 8 + n;
  }
}
function _y(e, t, n, s = nh.normal, o = []) {
  const r = $y(e);
  let i = 0, a = 1;
  for (const k of t) {
    let v = Qt(k, I.label, s.maxText, n);
    for (let w = 1; v.length > yt.maxLines && w <= yt.widen; w++) v = Qt(k, I.label, s.maxText * (1 + w / yt.widen), n);
    a = Math.max(a, v.length), i = Math.max(i, We(v, I.label, n));
  }
  i = Math.ceil(i);
  const l = a * I.label.line, c = r !== "person", h = c ? yt.glyph + yt.glyphGap : 0;
  let d = yt.padX, u = yt.padX, f = yt.padY, p = yt.padY;
  r === "cylinder" ? (f = yt.capRy * 2 + 7, p = 9) : r === "pipe" ? (d = yt.pipeRx * 2 + 6, u = yt.pipeRx + 12) : r === "cloud" ? (d = 22, u = 22, f = 15, p = 15) : r === "page" ? u = yt.padX + 4 : r === "person" && (f = 8 + yt.figure + 6, p = 6, d = 8, u = 8);
  const m = Math.max(0, ...o.map((k) => xe(k, n)));
  m > 0 && (r === "box" || r === "page") && (f = Math.max(f, yt.badgeClear)), m > 0 && r === "pipe" && (f = Math.max(f, yt.pipeBadgeClear));
  let g = d + h + i + u, b = f + l + p;
  r === "person" ? g = Math.max(g, yt.personWidth) : g = Math.max(g, s.minWidth), m > 0 && (g = Math.max(g, Math.ceil(Sy(r, m)))), r !== "person" && (b = Math.max(b, yt.minHeight + (r === "cylinder" ? 8 : 0))), g = Math.ceil(g / 2) * 2, b = Math.ceil(b / 2) * 2;
  const y = r === "person" ? (g - i) / 2 : d + (g - d - u - h - i) / 2;
  return {
    shape: r,
    kind: e,
    width: g,
    height: b,
    glyph: c,
    textX: r === "person" ? g / 2 : y + h,
    textTop: f,
    textBottom: b - p,
    textWidth: i,
    centred: r === "person"
  };
}
function Ey(e) {
  const t = e.width, n = e.height, s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = yt.capRy;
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
      const o = yt.pipeRx;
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
      const o = eh, r = t / 2, i = `M${$(r + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(r + o.headR)} ${o.headCy}Z`, a = $(r - o.shoulderHalf), l = $(r + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(r - o.curveCtrlX)} ${o.shoulderTop} ${$(r)} ${o.shoulderTop}C${$(r + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
      return {
        body: `${i}${c}`,
        detail: null,
        status: { x: r + o.statusDx, y: o.statusY },
        mark: { x: r + o.statusDx, y: o.markY },
        badge: { x: r + o.badgeDx, y: o.statusY },
        badgeAlign: "start",
        ring: { x: r - o.shoulderHalf, y: o.figureTop, width: 2 * o.shoulderHalf, height: o.shoulderBottom - o.figureTop }
      };
    }
    case "cloud": {
      const o = xr, r = (n - o.base) * o.lobe, i = t - 2 * o.side, a = Math.max(2, Math.round(i / o.bumpWidth)), l = i / a;
      let c = `M${$(o.side)} ${$(n)}H${$(t - o.side)}A${$(r)} ${$(r)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const d = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(d)} ${$(o.base)}`;
      }
      return c += `A${$(r)} ${$(r)} 0 0 0 ${$(o.side)} ${$(n)}Z`, {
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
      const o = yt.fold;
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
      return { body: Vt(0, 0, t, n, yt.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Gs = { gap: 32, compactGap: 20, narrowGap: 12, badgeClear: 20 }, Zt = {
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
}, zy = [60, 80, 110, 150, 200, 260], Rs = 10, Oy = Math.min(I.label.size, I.edgeLabel.size), lo = ct.minText / Oy, Ta = 1.25, kr = 16 / 9, Ty = 0.95, Ay = 0.99;
function Aa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / kr) / Math.log(Ta));
  return kr * Ta ** Math.max(-8, Math.min(8, t));
}
function sh(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const r = o.set?.[t]?.label;
    typeof r == "string" && n.add(r);
  }
  return [...n];
}
function Py(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function Ry(e, t) {
  return e.scene.steps.some((n) => {
    const s = n.set?.[t]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function Iy(e, t, n, s) {
  let o = 0, r = 1;
  for (const l of sh(e, t)) {
    const c = Qt(l, I.edgeLabel, n, s);
    r = Math.max(r, c.length), o = Math.max(o, We(c, I.edgeLabel, s));
  }
  const i = Py(e, t) ? Zt.markRoom : 0, a = Math.ceil(o);
  return { width: a + i + 2, height: r * I.edgeLabel.line, textWidth: a, markRoom: i, statusRoom: Ry(e, t) ? Zt.statusRoom : 0 };
}
function Is(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function Pa(e, t, n) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: n.x + (t.x - n.x) * 0.5523, y: n.y + (t.y - n.y) * 0.5523 }, n];
}
function Ra(e, t) {
  return Zt.loopWidth + Zt.loopLabelGap + e.statusRoom + e.width + t;
}
function Cy(e, t) {
  return e ? Math.max(Zt.loopHeight, t.height) : t.statusRoom + t.height + Zt.labelGap;
}
const jy = [
  { name: "narrow", gap: Gs.narrowGap, pad: Zt.narrowPad },
  { name: "compact", gap: Gs.compactGap, pad: Zt.pad },
  { name: "normal", gap: Gs.gap, pad: Zt.pad }
];
function Ia(e, t) {
  const n = /* @__PURE__ */ new Set();
  for (const s of e.scene.steps) {
    const o = s.set?.[t]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function Ly(e, t, n, s, o) {
  const r = /* @__PURE__ */ new Map(), i = (l, c) => {
    s[l] = Math.max(s[l] ?? 0, c);
  }, a = [];
  for (const l of e.scene.messages) {
    const c = n.get(l.from), h = n.get(l.to), d = t.get(l.id);
    if (c === void 0 || h === void 0 || !d || c === h || r.has(l.id)) continue;
    const u = d.width + 2 * o;
    if (Math.abs(h - c) === 1) {
      const f = Math.min(c, h);
      r.set(l.id, f), i(f, u);
    } else a.push({ id: l.id, from: c, to: h, width: u });
  }
  for (const l of a) {
    const c = Math.min(l.from, l.to), h = Math.max(l.from, l.to), d = Array.from({ length: h - c }, (f, p) => l.from < l.to ? c + p : h - 1 - p);
    let u = d[0] ?? c;
    for (const f of d) (s[f] ?? 0) > (s[u] ?? 0) && (u = f);
    r.set(l.id, u), i(u, l.width);
  }
  return r;
}
function Ny(e, t, n, s, o) {
  const r = e.scene, i = nh[s.name], a = s.pad, l = r.participants.map((_) => _y(_.kind, sh(e, _.id), t, i, Ia(e, _.id))), c = new Map(r.messages.map((_) => [_.id, Iy(e, _.id, n, t)])), h = /* @__PURE__ */ new Map();
  r.participants.forEach((_, P) => {
    h.has(_.id) || h.set(_.id, P);
  });
  const d = l.length, u = r.participants.map((_) => Ia(e, _.id).length > 0), f = Array.from({ length: Math.max(0, d - 1) }, (_, P) => ((l[P]?.width ?? 0) + (l[P + 1]?.width ?? 0)) / 2 + Math.max(s.gap, u[P] ? Gs.badgeClear : 0)), p = new Array(d).fill(0);
  for (const _ of r.messages) {
    const P = h.get(_.from), R = c.get(_.id);
    if (P === void 0 || !R || _.from !== _.to) continue;
    const G = Ra(R, a);
    P + 1 < d && (f[P] = Math.max(f[P] ?? 0, G)), p[P] = Math.max(p[P] ?? 0, G);
  }
  const m = Ly(e, c, h, f, a), g = [];
  for (let _ = 0; _ < d; _++) g.push(_ === 0 ? (l[0]?.width ?? 0) / 2 : (g[_ - 1] ?? 0) + (f[_ - 1] ?? 0));
  const b = Math.max(0, ...l.map((_) => _.height)), y = /* @__PURE__ */ new Map();
  r.participants.forEach((_, P) => {
    const R = l[P];
    if (!R || y.has(_.id)) return;
    const G = g[P] ?? 0, N = { x: G - R.width / 2, y: b - R.height, width: R.width, height: R.height };
    y.set(_.id, { box: R, rect: N, x: G, lifeline: { top: b, bottom: b } });
  });
  let k = b + Zt.firstGap;
  const v = /* @__PURE__ */ new Map();
  let w = b;
  for (const _ of r.messages) {
    const P = c.get(_.id), R = h.get(_.from), G = h.get(_.to);
    if (!P || R === void 0 || G === void 0 || v.has(_.id)) continue;
    const N = g[R] ?? 0, lt = g[G] ?? 0, rt = Cy(R === G, P);
    if (R === G) {
      const et = k + (rt - Zt.loopHeight) / 2, it = et + Zt.loopHeight, st = N + Zt.loopWidth, dt = Zt.corner, X = [
        Is({ x: N, y: et }, { x: st - dt, y: et }),
        Pa({ x: st - dt, y: et }, { x: st, y: et }, { x: st, y: et + dt }),
        Is({ x: st, y: et + dt }, { x: st, y: it - dt }),
        Pa({ x: st, y: it - dt }, { x: st, y: it }, { x: st - dt, y: it }),
        Is({ x: st - dt, y: it }, { x: N, y: it })
      ], K = { x: st + Zt.loopLabelGap, y: et + Zt.loopHeight / 2 - P.height / 2, width: P.width, height: P.height };
      v.set(_.id, {
        id: _.id,
        self: !0,
        from: N,
        to: N,
        gap: R + 1 < d ? R : null,
        y: et,
        route: {
          segments: X,
          mid: { x: st, y: (et + it) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + P.statusRoom },
          end: { x: N, y: it },
          endDirection: { x: -1, y: 0 },
          start: { x: N, y: et }
        },
        label: P,
        band: { x: N, y: Math.min(et, K.y), width: Ra(P, a), height: Math.max(it, K.y + K.height) - Math.min(et, K.y) }
      }), w = Math.max(it, K.y + K.height);
    } else {
      const et = k + rt, it = m.get(_.id) ?? Math.min(R, G), st = { x: ((g[it] ?? N) + (g[it + 1] ?? lt)) / 2, y: et }, dt = { x: st.x - P.width / 2, y: et - Zt.labelGap - P.height, width: P.width, height: P.height };
      v.set(_.id, {
        id: _.id,
        self: !1,
        from: N,
        to: lt,
        gap: it,
        y: et,
        route: {
          segments: [Is({ x: N, y: et }, { x: lt, y: et })],
          mid: st,
          axis: "horizontal",
          label: dt,
          labelAside: { ...dt, y: dt.y - P.statusRoom },
          end: { x: lt, y: et },
          endDirection: { x: Math.sign(lt - N), y: 0 },
          start: { x: N, y: et }
        },
        label: P,
        band: { x: Math.min(N, lt), y: k, width: Math.abs(lt - N), height: rt }
      }), w = et;
    }
    k += rt + Zt.rowGap;
  }
  const M = v.size > 0 ? w + Zt.lastGap : b + Zt.emptyLifeline;
  for (const _ of y.values()) _.lifeline = { top: _.rect.y + _.rect.height, bottom: M };
  let O = 1 / 0, S = -1 / 0;
  for (const _ of y.values())
    O = Math.min(O, _.rect.x), S = Math.max(S, _.rect.x + _.rect.width);
  p.forEach((_, P) => {
    _ > 0 && (S = Math.max(S, (g[P] ?? 0) + _));
  }), Number.isFinite(O) || (O = 0, S = 0);
  const T = { x: O - Rs, y: -Rs, width: S - O + 2 * Rs, height: M + Rs };
  return { width: T.width, height: T.height, layout: { aspect: o, wrap: n, style: s.name, heads: y, messages: v, top: T } };
}
function Zy(e, t, n) {
  const s = n >= ct.width / ct.height, o = s ? ct.width : ct.height * n, r = s ? ct.width / n : ct.height;
  return Math.min(ct.maxScale, (o - 2 * ct.pad) / Math.max(1, e), (r - 2 * ct.pad) / Math.max(1, t));
}
function oh(e, t, n) {
  const s = jy.flatMap((l) => zy.map((c) => Ny(e, t, c, l, n))), o = s.map((l) => Zy(l.width, l.height, n)), r = Math.max(...o), i = r >= lo ? Math.max(lo, r * Ty) : r * Ay;
  let a = s[0];
  return s.forEach((l, c) => {
    (o[c] ?? 0) >= i && (a = l);
  }), a.layout;
}
const Dy = [
  { name: "participant", line: !1, hideable: !0, patch: { status: dn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Xr, badge: !1, label: !0, sublabel: !1 } }
];
class oi {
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
  index = new Ao(Dy);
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
const ts = /* @__PURE__ */ new Map(), Fy = 64;
function Wy(e, t, n) {
  return {
    width: (e * lo + 2 * ct.pad) / ct.width * ee.width,
    height: (t * lo + 2 * ct.pad + n) / ct.height * ee.height
  };
}
function Gy(e) {
  const t = [...e].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${vt(t)})` : "";
}
function Hy(e) {
  const t = new oi(e), n = oh(t, Oa, kr), s = bs(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ct.width, Oa), o = Wy(n.top.width, n.top.height, s), r = Gy(e.messages.map((a) => a.label)), i = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${r} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(i)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function By(e) {
  const t = JSON.stringify(e), n = ts.get(t);
  if (n) return n;
  const s = Hy(e);
  if (ts.size >= Fy) {
    const o = ts.keys().next().value;
    o !== void 0 && ts.delete(o);
  }
  return ts.set(t, s), s;
}
const Uy = Yc, Vy = ["sync", "async", "reply"], $r = ["start", "end"], co = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, qy = Lt({
  id: ie,
  kind: Me(Uy),
  label: Oe,
  hidden: En().optional(),
  ...ze
}), Xy = Lt({
  id: ie,
  from: he.describe("Id of the participant that sends the message"),
  to: he.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: Oe,
  style: Me(Vy).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...ze
}), Yy = {
  participants: St(qy).min(1).max(co.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: St(Xy).max(co.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, Ky = {
  at: Ut().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, Jy = Eo("sequence", Yy, Ky);
function Ca(e, t) {
  return { at: t, reached: e.reach(t) };
}
function Qy(e, t, n) {
  return e.messages.filter((s) => {
    const o = e.rowOf(s);
    return o >= t.reached && o < n.reached;
  });
}
function tw(e, t) {
  const n = e.get(t);
  if (!n?.ends || !e.isMessage(t)) return;
  const s = new Map(e.participants.map((h) => [h, e.get(h)?.hidden ?? !1]));
  let o = 0, r = !1;
  const i = /* @__PURE__ */ new Set();
  for (const h of e.scene.steps) {
    h.at !== void 0 && (o = e.reach(h.at));
    for (const d of h.show ?? []) s.has(d) && s.set(d, !1);
    for (const d of h.hide ?? []) s.has(d) && s.set(d, !0);
    if (!(e.rowOf(t) >= o)) {
      r = !0;
      for (const d of new Set(n.ends)) s.get(d) && i.add(d);
    }
  }
  const a = i.size > 0 ? `show the ${i.size === 1 ? "participant" : "participants"} ${vt([...i])} with "show"` : "";
  if (r) return a || void 0;
  const l = `move the cursor to it with "at": ${A(t)}`, c = [...new Set(n.ends)].filter((h) => e.get(h)?.hidden === !0);
  return c.length > 0 ? `${l} and show ${vt(c)} with "show"` : l;
}
function rh(e) {
  return {
    initial: () => Ca(e, "start"),
    lasting: (t, n) => n.at === void 0 ? t : Ca(e, n.at),
    moment: () => null,
    gate: (t, n) => !e.isMessage(t) || e.rowOf(t) < n.reached,
    gateReason: (t, n) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${A(n.lasting.at)})`;
    },
    gateHint: (t) => tw(e, t),
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || !e.isMessage(t)))
        return {
          message: `${A(t)} is a message, which ${A(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${A(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, n) => {
      const { prev: s, cur: o } = t;
      return Qy(e, s.lasting, o.lasting).filter((r) => o.drawn.has(r)).map((r) => ({
        id: `message:${r}`,
        kind: "message",
        targets: [r],
        stepOrder: n.at === r ? 0 : 1 / 0,
        sceneOrder: e.index.order(r),
        timing: { at: "message", duration: Et.message, arrives: r }
      }));
    }
  };
}
const ja = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function ew(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.messages;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((r, i) => {
    if (typeof r != "object" || r === null || Array.isArray(r) || !Object.prototype.hasOwnProperty.call(r, "hidden")) return r;
    s = !0, t.error(["messages", i, "hidden"], ja.message, ja.hint);
    const { hidden: a, ...l } = r;
    return l;
  });
  return s ? { ...e, messages: o } : e;
}
function nw(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${A(o.id)} is already used at ${sn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Je(n, ["participants"], t.participants.length, co.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Je(n, ["messages"], t.messages.length, co.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = t.participants.map((o) => o.id);
  t.participants.forEach((o, r) => ve(n, ["participants", r], o)), t.messages.forEach((o, r) => {
    const i = ["messages", r];
    ve(n, i, o), $r.includes(o.id) && n.error([...i, "id"], `A message cannot have the id ${A(o.id)}: "at": ${A(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${A(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const l = o[a], c = e.get(l);
      c ? c.type !== "participant" && n.error([...i, a], `${A(l)} is ${Mn(c.type)}, not a participant.`, `"from" and "to" name participants: ${vt(s)}.`) : n.error([...i, a], `No participant with id ${A(l)}.`, oe(l, s) ?? `Participants: ${vt(s)}.`);
    }
  });
}
class sw {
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
    if ($r.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, r = this.model.get(n), i = o.length > 0 ? `"at" takes "start", "end" or a message id: ${vt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!r) {
      const a = oe(n, [...$r, ...o]);
      s.error(t, `No message with id ${A(n)}.`, a ? `${a} ${i}` : i);
      return;
    }
    if (r.type !== "message") {
      const a = o.filter((l) => this.model.get(l)?.ends?.includes(n));
      s.error(t, `${A(n)} is ${Mn(r.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${A(n)}: ${vt(a)}. Use one of them, "start" or "end".` : i);
    }
  }
}
function ow(e, t) {
  const n = t.sink, s = new oi(e);
  nw(s, e, n), Ft(n, ["title"], e.title, Y.sceneTitle, "The title"), Ft(n, ["summary"], e.summary, Y.summary, "The summary"), To(n, e.steps.length, t.inDeck);
  const o = new fn(s.index, e.steps, rh(s)), r = new sw(s, o.refs(n));
  return e.steps.forEach((i, a) => r.check(a)), { model: s, states: o.states };
}
function rw(e, t, n) {
  if (n !== "full") return !1;
  const s = e.state(t);
  if (s.pulse.length > 0) return !0;
  for (const [o, r] of s.objects) if (r.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function iw(e, t, n, s, o, r) {
  const i = Math.max(0, s), a = t.objectFrames(n, i, o, r, (c, h) => h ? ne(o.byId.get(`message:${c}`), i) : 1), l = /* @__PURE__ */ new Map();
  if (r === "full")
    for (const c of e.messages) {
      const h = o.byId.get(`message:${c}`), d = a.get(c);
      !h || !d || d.entering !== "appear" || (l.set(c, be(ne(h, i))), a.set(c, { ...d, visible: 1 }));
    }
  return {
    common: t.commonFrame(n, i, o, r),
    loops: rw(t, n, r),
    step: n,
    t: i,
    motion: r,
    objects: a,
    drawing: l,
    busyPhase: Jr(i, r)
  };
}
function La(e, t, n, s, o) {
  const r = e.settled(t, n, s, o);
  return { common: r.common, step: t, t: 0, motion: s, objects: r.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const aw = {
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
}, lw = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function cw(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function ih(e, t) {
  const n = e.get(t), s = n?.participant ?? n?.message, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function hw(e, t, n, s) {
  const o = e.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const r = [];
  for (const i of e.messages) {
    const a = e.get(i)?.ends;
    if (!a || !n.drawn.has(i)) continue;
    const l = s.objects.get(i)?.label ?? null;
    a[0] === t && r.push({ role: "sends-to", id: a[1], label: n.label(a[1]), via: i, viaLabel: l }), a[1] === t && r.push({ role: "receives-from", id: a[0], label: n.label(a[0]), via: i, viaLabel: l });
  }
  return { type: "participant", noun: aw[o.kind], kind: o.kind, ...ih(e, t), relations: r };
}
function uw(e, t, n) {
  const s = e.get(t);
  if (s?.type !== "message" || !s.ends) return;
  const [o, r] = s.ends, i = s.style ?? "sync", a = [];
  n.drawn.has(o) && a.push({ role: "from", id: o, label: n.label(o) }), n.drawn.has(r) && a.push({ role: "to", id: r, label: n.label(r) });
  const l = [o === r ? `from ${A(n.label(o))} to itself` : `from ${A(n.label(o))} to ${A(n.label(r))}`, lw[i]], c = e.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...ih(e, t),
    extra: { style: i, from: o, to: r },
    where: l,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(c)} of ${String(e.messages.length)} in the exchange.`]
  };
}
function dw(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.participants.filter((s) => n.has(s)), ...t.messages.filter((s) => n.has(s))],
    label: (n, s) => cw(s, n),
    facts: (n, s) => {
      const o = s.state;
      return t.get(n)?.type === "participant" ? hw(t, n, s, o) : uw(t, n, s);
    }
  };
}
function fw(e, t, n, s) {
  const o = e.state(Math.max(-1, Math.min(e.stepCount - 1, s.step))), r = [];
  for (const i of e.model.participants) {
    const a = t(i);
    a && o.drawn.has(i) && r.push({ id: i, form: "body", rect: a.rect, radius: a.radius });
  }
  for (const i of e.model.messages) {
    const a = n(i);
    if (!a || !o.drawn.has(i)) continue;
    const l = a.label(o.objects.get(i)?.status ?? "idle");
    r.push({ id: i, form: "line", points: a.points, areas: l ? [l] : [] });
  }
  return r;
}
const pw = 9, Cn = { head: 6, label: 3, glyph: pw }, Na = { head: 10, message: 6 }, Re = { side: 22, above: 34, below: 26 };
function mw(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, r = (n.width + 2 * t) / Math.max(1, n.width), i = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(r)} ${$(i)}) translate(${$(-s)} ${$(-o)})` };
}
function gw(e, t) {
  const n = { x: e.x - t.x * (Mt.length + Mt.back), y: e.y - t.y * (Mt.length + Mt.back) }, s = { x: e.x - t.x * (Mt.length + 1), y: e.y - t.y * (Mt.length + 1) }, o = { x: -t.y, y: t.x }, r = { x: n.x + o.x * Mt.half, y: n.y + o.y * Mt.half }, i = { x: n.x - o.x * Mt.half, y: n.y - o.y * Mt.half };
  return `M${$(r.x)} ${$(r.y)}L${$(e.x)} ${$(e.y)}L${$(i.x)} ${$(i.y)}M${$(s.x)} ${$(s.y)}L${$(e.x)} ${$(e.y)}`;
}
class bw {
  constructor(t, n, s, o, r, i, a) {
    this.id = o, this.placed = r, this.env = i;
    const { box: l, rect: c } = r;
    this.paths = Ey(l), this.lifeline = z(t, "line", { class: "rv-lifeline", "data-id": o, x1: r.x, x2: r.x, y1: r.lifeline.top, y2: r.lifeline.bottom }, s), this.root = z(t, "g", { class: `rv-node rv-participant rv-kind-${l.kind}`, "data-id": o, transform: Kt(c.x, c.y) }, n), this.rings = new Ge(t, z(t, "g", {}, this.root)), this.fill = z(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = z(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && z(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let d = 0; d < 2; d++) this.outlines.push({ el: z(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    l.glyph && (this.kind = Cc(t, l.kind), this.root.appendChild(this.kind));
    const h = z(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Jt(t, h, "rv-label", I.label, i.measure)), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] })), this.status = new we(t, this.root, dn, (d, u) => u === "idle" ? null : Po(d, u)), this.badge = new Vn(t, this.root, i);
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
    return n === void 0 && (n = Qt(t, I.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, n)), n;
  }
  draw(t, n) {
    const s = t.visible * ke(t);
    if (q(this.root, s), q(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, r = re(t.status, "off"), i = re(t.status, "error"), a = re(t.mark, "removed");
    q(this.fill, 1 - r), q(this.hatch, i), jt(t.mark).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", `rv-outline${u ? ` rv-m-${u}` : ""}`)), q(m.el, f));
    });
    const l = Math.max(1, this.lines(t.label.to)) * I.label.line, c = o.textTop + (o.textBottom - o.textTop - l) / 2, h = o.centred ? "middle" : "start";
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      m && (m.set(u, { x: o.textX, y: c, anchor: h, width: o.textWidth, line: I.label.line }), m.opacity(f), m.strike(a), m.fill(r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null));
    }), this.kind && C(this.kind, "transform", Kt(o.textX - yt.glyph - yt.glyphGap, c + I.label.line / 2 - yt.glyph / 2));
    const d = this.paths;
    this.status.draw(t.status, { x: d.status.x, y: d.status.y, scale: 1 }, n), this.mark.draw(t.mark, { x: d.mark.x, y: d.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: d.badge.x, y: d.badge.y, scale: 1, align: d.badgeAlign }), this.rings.draw(t.pulses, (u) => mw(d, u));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - Cn.glyph, y: this.rect.y + t.y - Cn.glyph, width: 2 * Cn.glyph, height: 2 * Cn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: n } = this.placed;
    return [
      { x: t, y: n.top },
      { x: t, y: n.bottom }
    ];
  }
}
class vw {
  constructor(t, n, s, o, r, i) {
    if (this.placed = s, this.line = new ei(t, n.messages, s.id, s.route, o, s.label, r, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const l = gw(s.route.end, s.route.endDirection);
      for (const c of this.line.root.querySelectorAll(".rv-arrow")) C(c, "d", l);
    }
    const a = z(t, "clipPath", { id: i }, n.defs);
    this.clip = z(t, "rect", {}, a), this.clipRef = `url(#${i})`;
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
        C(this.clip, "x", o.x - Re.side), C(this.clip, "width", o.width + 2 * Re.side), C(this.clip, "y", o.y - Re.side), C(this.clip, "height", Math.max(0, Re.side + t * (o.height + Re.side)));
      } else {
        const o = s.to >= s.from, r = s.from + t * (s.to - s.from), i = o ? s.from - Re.side : r, a = o ? r : s.from + Re.side;
        C(this.clip, "x", i), C(this.clip, "width", Math.max(0, a - i)), C(this.clip, "y", s.band.y - Re.above), C(this.clip, "height", s.band.height + Re.above + Re.below);
      }
    }
    n !== this.clipped && (this.clipped = n, C(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(t, n) {
    this.setClip(n), this.line.draw(t, 0);
  }
}
class yw {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Aa(n.aspect), this.layout = oh(t.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-sequence" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", { class: "rv-lifelines" }, this.content), a = z(s, "g", { class: "rv-messages" }, this.content), l = z(s, "g", { class: "rv-participants" }, this.content);
    for (const c of this.model.participants) {
      const h = this.layout.heads.get(c);
      h && this.heads.set(c, new bw(s, l, i, c, h, n, `url(#${r})`));
    }
    this.model.messages.forEach((c, h) => {
      const d = this.layout.messages.get(c), u = this.model.get(c);
      !d || !u || this.messages.set(c, new vw(s, { messages: a, defs: o }, d, u.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return Aa(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  messageRect(t) {
    const n = this.messages.get(t);
    if (!n) return;
    const s = [n.labelRect(0), n.labelRect(1)].filter((o) => o !== null);
    return Pt(ye([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), Na.message);
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(t);
        return s ? Pt(s.rect, Na.head) : void 0;
      }
      return this.messageRect(t);
    }
  }
  bounds(t) {
    if (t.kind !== "ids") return { rect: this.layout.top, scale: 1 };
    const n = new Set(t.ids), s = [];
    for (const r of t.ids) {
      const i = this.rectOf(r);
      i && s.push(i);
    }
    const o = t.ids.filter((r) => this.model.get(r)?.type === "participant");
    if (new Set(o).size >= 2)
      for (const r of this.messages.keys()) {
        const i = this.model.get(r)?.ends;
        if (n.has(r) || !i || i[0] === i[1] || !n.has(i[0]) || !n.has(i[1])) continue;
        const a = this.messageRect(r);
        a && s.push(a);
      }
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: ye(s), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    if (s.type === "participant") return this.heads.get(t)?.rect;
    const o = this.messages.get(t);
    if (!o) return;
    const r = this.state(n.step), i = o.labelRect(r.objects.get(t)?.status), a = o.line.geometry.mid, l = o.placed.label.markRoom;
    return i ? { ...i, x: i.x + l, width: Math.max(1, i.width - l) } : { x: a.x - 5, y: a.y - 5, width: 10, height: 10 };
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], r = [];
    for (const [a, l] of this.heads) {
      if (!s.drawn.has(a)) continue;
      o.push(Pt(l.rect, Cn.head));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(Pt(c, 2)), o.push(...l.cornerRects()), r.push(l.lifelinePoints());
    }
    for (const [a, l] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const c = l.labelRect(s.objects.get(a)?.status);
      c && o.push(Pt(c, Cn.label)), r.push(l.line.geometry.samples.filter((h, d, u) => d % 4 === 0 || d === u.length - 1));
    }
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(t, i), i;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.heads) {
      const r = t.objects.get(s);
      r && o.draw(r, t.busyPhase);
    }
    for (const [s, o] of this.messages) {
      const r = t.objects.get(s);
      r && o.draw(r, t.drawing.get(s));
    }
  }
  shapes(t) {
    return fw(
      this.engine,
      (n) => {
        const s = this.heads.get(n);
        return s ? { rect: s.placed.rect, radius: yt.radius } : void 0;
      },
      (n) => {
        const s = this.messages.get(n);
        return s ? { points: s.line.geometry.samples, label: (o) => s.labelRect(o) } : void 0;
      },
      t
    );
  }
  destroy() {
    this.element.remove();
  }
}
class ww {
  constructor(t) {
    this.scene = t, this.model = new oi(t), this.machine = new fn(this.model.index, t.steps, rh(this.model)), this.selection = dw(this);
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
      const r = o.targets[0];
      return o.kind === "callout" && r !== void 0 && s.has(r) ? { ...o, waitFor: r } : o;
    });
  }
  frame(t, n, s, o) {
    return t < 0 ? La(this.machine, -1, 0, o, !1) : iw(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return La(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new yw(this, t);
  }
}
function Vo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function xw(e) {
  const t = {
    version: 1,
    template: "sequence",
    title: e.title,
    participants: e.participants.map((n) => Vo({ ...n })),
    messages: e.messages.map((n) => Vo({ ...n, style: n.style ?? "sync" })),
    steps: e.steps.map((n) => Vo({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const kw = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Za = Oo({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: Jy,
  css: kw,
  normalise: xw,
  check: (e, t, n) => {
    ow(t, n);
  },
  size: (e) => By(e),
  engine: (e) => new ww(e)
}), $w = {
  ...Za,
  validate(e, t) {
    const n = t.sink.errors.length, s = ew(e, t.sink), o = Za.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, Bt = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, ue = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, gt = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ht = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, Mr = { turn: 20, radius: 8 }, Da = { keep: 0.8, tie: 1.02 }, Mw = Math.min(I.label.size, I.groupLabel.size, I.packet.size), Sr = ct.minText / Mw, _r = 16 / 9, Fa = 1.25;
function Wa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / _r) / Math.log(Fa));
  return _r * Fa ** Math.max(-8, Math.min(8, t));
}
function Sw(e, t, n, s = 0) {
  const o = ct.height - 2 * ct.pad - s, r = ct.height * n - 2 * ct.pad;
  return Math.min(ct.maxScale, r / Math.max(1, e), o / Math.max(1, t));
}
function _w(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(Rc) ? I.sublabelMono : I.sublabel;
}
function ah(e, t, n) {
  return e * I.label.line + (t > 0 ? Bt.subGap + t * n.line : 0);
}
function Ew(e, t, n) {
  const s = _w(e, t);
  let o = 0, r = 1, i = 0;
  for (const c of e.variants(t, "label")) {
    const h = Qt(c, I.label, Bt.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, We(h, I.label, n));
  }
  for (const c of e.variants(t, "sublabel")) {
    const h = Qt(c, s, Bt.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, We(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Bt.minWidth, 2 * Bt.padX + o) / 2) * 2, l = Math.ceil(Math.max(Bt.minHeight, 2 * Bt.padY + ah(r, i, s)) / 2) * 2;
  return { id: t, width: a, height: l, textWidth: o, subStyle: s };
}
function zw(e, t) {
  if (e === void 0) return { width: gt.dotWidth, height: gt.dotHeight, lines: [] };
  const n = Qt(e, I.packet, gt.maxText, t);
  return { width: Math.ceil(We(n, I.packet, t)) + 2 * gt.padX, height: n.length * I.packet.line + 2 * gt.padY, lines: n };
}
function Ow(e, t) {
  const n = /* @__PURE__ */ new Map();
  let s = Bt.minHeight;
  for (const c of e.stages) {
    const h = Ew(e, c, t);
    n.set(c, h), s = Math.max(s, h.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map();
  for (const c of e.lanes) {
    let h = 0, d = 1;
    for (const u of e.variants(c, "label")) {
      const f = Qt(u, I.groupLabel, ht.maxText, t);
      d = Math.max(d, f.length), h = Math.max(h, We(f, I.groupLabel, t));
    }
    o.set(c, { width: Math.ceil(h), lines: d, height: Math.max(ht.title, d * I.groupLabel.line + 2 * ht.titleTop), marked: e.marked(c) }), r.set(c, Math.max(0, ...e.variants(c, "badge").map((u) => xe(u, t))));
  }
  const i = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < i.length; c++) {
    const h = i[c - 1] ?? -1, d = i[c] ?? -1;
    for (let u = h + 1; u <= d; u++) a.add(u);
  }
  const l = /* @__PURE__ */ new Map();
  for (const c of e.stages) l.set(c, Math.max(0, ...e.variants(c, "badge").map((h) => xe(h, t))));
  return { model: e, measure: t, boxes: n, stageHeight: s, token: zw(e.scene.item, t), titles: o, badges: r, stageBadges: l, hasEnd: i.includes(e.count), traversed: a };
}
function lh(e, t) {
  const n = e.boxes.get(t)?.width ?? 0, s = e.stageBadges.get(t) ?? 0;
  return Math.max(n, s > 0 ? s - Ln.overhang + Bt.glyph + Bt.badgeClear : 0);
}
function ch(e) {
  return Math.max(e.token.width - ue.gap + 2 * gt.spill, Bt.minWidth);
}
function hh(e, t) {
  return e.y + e.height + gt.gap + t.height / 2;
}
function Er(e) {
  return e.stageHeight + gt.gap + e.token.height + gt.below;
}
function ho(e) {
  return Math.max(0, ...e.badges.values());
}
function uo(e) {
  let t = 0;
  for (const n of e.titles.values()) t = Math.max(t, ht.labelPad + n.width + (n.marked ? ht.markRoom : 0));
  return t;
}
function uh(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function dh(e, t) {
  return e.stages.map((n, s) => {
    const o = Math.floor(s / t), r = s % t, i = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: i > 0 ? r : t - 1 - r, dir: i };
  });
}
function Tw(e, t) {
  const n = Math.ceil(e.count / t), s = dh(e, t), o = [], r = [], i = uh(e);
  let a = [];
  for (let l = 0; l < n; l++) {
    const c = s.filter((f) => f.block === l);
    let h = e.hasLanes ? e.lanes.filter((f) => c.some((p) => e.laneOf(p.id) === f) || l === 0 && i.includes(f)) : [null];
    const d = c[0], u = l > 0 ? e.laneOf(e.stages[l * t - 1] ?? "") : null;
    if (e.hasLanes && d && u !== null) {
      const f = a.length - 1 - a.indexOf(u), p = e.laneOf(d.id), m = [...h].reverse();
      f + m.indexOf(p) < f + h.indexOf(p) && (h = m);
    }
    h.forEach((f, p) => {
      const m = r.length, g = c.filter((b) => f === null || e.laneOf(b.id) === f);
      for (const b of g) o.push({ id: b.id, row: m, column: b.column, dir: b.dir });
      r.push({ lane: f, rows: g.length > 0 || f === null ? [m] : [], gap: f === null ? ue.rowGap : p === 0 && l > 0 ? ht.blockGap : ht.gap });
    }), a = h;
  }
  return o.sort((l, c) => e.position(l.id) - e.position(c.id)), { cells: o, parts: r };
}
function Aw(e, t, n) {
  const s = dh(e, t), o = /* @__PURE__ */ new Map(), r = s.map((c, h) => {
    const d = e.laneOf(c.id) ?? "", u = o.get(d) ?? [], f = [c.column], p = c.column + c.dir;
    n && h === s.length - 1 && p >= 0 && p < t && f.push(p);
    let m = u.findIndex((g) => f.every((b) => !g.has(b)));
    m < 0 && (u.push(/* @__PURE__ */ new Set()), m = u.length - 1);
    for (const g of f) u[m]?.add(g);
    return o.set(d, u), { ...c, lane: d, sub: m };
  }), i = [], a = /* @__PURE__ */ new Map();
  let l = 0;
  for (const c of e.lanes) {
    const h = [];
    (o.get(c) ?? []).forEach((d, u) => {
      a.set(`${c}\0${String(u)}`, l), h.push(l++);
    }), i.push({ lane: c, rows: h, gap: ht.gap });
  }
  return { cells: r.map((c) => ({ id: c.id, row: a.get(`${c.lane}\0${String(c.sub)}`) ?? 0, column: c.column, dir: c.dir })), parts: i };
}
function Pw(e, t) {
  const n = [], s = [];
  let o = 0, r = 0, i = 1;
  e.stages.forEach((a, l) => {
    const c = e.laneOf(a), h = l > 0 ? e.stages[l - 1] : void 0, d = h === void 0 || e.laneOf(h) !== c;
    if (h !== void 0) {
      const f = r + i;
      f >= 0 && f < t ? (r = f, d && o++) : (o++, i = -i);
    }
    d && s.push({ lane: c, rows: [], gap: ht.gap });
    const u = s[s.length - 1];
    u.rows.includes(o) || u.rows.push(o), n.push({ id: a, row: o, column: r, dir: i });
  });
  for (const a of uh(e)) s.push({ lane: a, rows: [], gap: ht.gap });
  return { cells: n, parts: s };
}
function Rw(e, t, n) {
  const { model: s, token: o } = e, r = s.hasLanes, { cells: i, parts: a } = n === "runs" ? Pw(s, t) : n === "whole" ? Aw(s, t, e.hasEnd) : Tw(s, t), l = new Array(t).fill(ch(e));
  for (const X of i) l[X.column] = Math.max(l[X.column] ?? 0, lh(e, X.id));
  const c = o.width + gt.slot, h = -12;
  if (r && t >= 2) {
    const X = h + uo(e) + ht.clear - (c + ue.gap / 2);
    X > (l[0] ?? 0) && (l[0] = Math.ceil(X));
  }
  const d = [];
  let u = c;
  for (let X = 0; X < t; X++)
    d.push(u), u += (l[X] ?? 0) + ue.gap;
  const f = u - ue.gap, p = i[i.length - 1], m = (X) => (d[X] ?? 0) + (l[X] ?? 0);
  let g = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (g = f + gt.slot + o.width);
  let b = g + ht.padX;
  if (r) {
    const X = t >= 2 ? (d[t - 1] ?? 0) - ue.gap / 2 : (d[0] ?? 0) + (l[0] ?? 0) / 2;
    b = Math.max(b, X + ht.clear + ht.badgeEnd + ho(e)), b = Math.max(b, h + uo(e) + ht.clear + ht.badgeEnd + ho(e));
  }
  const y = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((X, K) => {
    if (K > 0 && (v += X.gap), X.lane === null) {
      for (const E of X.rows)
        y.set(E, v + ue.top), v += ue.top + Er(e);
      return;
    }
    const wt = e.titles.get(X.lane)?.height ?? ht.title;
    let J = v + wt;
    for (const E of X.rows)
      y.set(E, J + ht.top), J += ht.top + Er(e);
    X.rows.length === 0 && (J += ht.top + e.stageHeight / 2);
    const tt = J + ht.bottom;
    k.set(X.lane, [...k.get(X.lane) ?? [], { rect: { x: h, y: v, width: b - h, height: tt - v }, title: wt }]), v = tt;
  });
  const w = /* @__PURE__ */ new Map();
  for (const X of i) w.set(X.id, { x: d[X.column] ?? 0, y: y.get(X.row) ?? 0, width: l[X.column] ?? 0, height: e.stageHeight });
  const M = (X) => w.get(X) ?? { x: 0, y: 0, width: 0, height: 0 }, O = (X) => {
    const K = M(X);
    return { x: K.x + K.width / 2, y: hh(K, o) };
  }, S = i[0], T = [{ x: (d[0] ?? 0) - gt.slot - o.width / 2, y: S ? O(S.id).y : 0 }];
  for (const X of s.stages) T.push(O(X));
  if (p) {
    const X = M(p.id);
    T.push({ x: p.dir > 0 ? X.x + X.width + gt.slot + o.width / 2 : X.x - gt.slot - o.width / 2, y: O(p.id).y });
  }
  const _ = [], P = [], R = r ? h : d[0] ?? 0, G = r ? b : f, N = [...w.values()], lt = (X, K, wt) => {
    const J = { x: X - o.width / 2 - gt.halo, y: Math.min(K, wt) - o.height / 2 - gt.halo, width: o.width + 2 * gt.halo, height: Math.abs(wt - K) + o.height + 2 * gt.halo };
    return !N.some((tt) => J.x < tt.x + tt.width && tt.x < J.x + J.width && J.y < tt.y + tt.height && tt.y < J.y + J.height);
  }, rt = m(t - 1) + gt.swing + o.width / 2, et = (d[0] ?? 0) - gt.swing - o.width / 2, it = (X, K) => {
    const J = K.y > X.y ? [[X, { x: X.x, y: K.y }, K], [X, { x: K.x, y: X.y }, K]] : [[X, { x: K.x, y: X.y }, K], [X, { x: X.x, y: K.y }, K]];
    for (const E of J) {
      const U = E[1];
      if (lt(U.x, X.y, K.y)) return E;
    }
    const tt = Math.abs(rt - (X.x + K.x) / 2) < Math.abs(et - (X.x + K.x) / 2) ? rt : et;
    return [X, { x: tt, y: X.y }, { x: tt, y: K.y }, K];
  };
  let st = 0;
  _.push([T[0], T[1]]);
  for (let X = 1; X < i.length; X++) {
    const K = i[X - 1], wt = i[X];
    if (!K || !wt) continue;
    const J = O(K.id), tt = O(wt.id), E = M(K.id), U = M(wt.id), nt = E.y + E.height / 2, Q = U.y + U.height / 2;
    if (K.column !== wt.column) {
      _.push(J.y === tt.y ? [J, tt] : it(J, tt));
      const F = K.dir > 0 ? E.x + E.width : E.x, H = K.dir > 0 ? U.x : U.x + U.width, at = (F + H) / 2;
      P.push({ from: K.id, to: wt.id, points: nt === Q ? [{ x: F, y: nt }, { x: H, y: Q }] : [{ x: F, y: nt }, { x: at, y: nt }, { x: at, y: Q }, { x: H, y: Q }] });
      continue;
    }
    st++;
    const x = K.dir, j = x > 0 ? m(K.column) + gt.swing + o.width / 2 : (d[K.column] ?? 0) - gt.swing - o.width / 2;
    _.push([J, { x: j, y: J.y }, { x: j, y: tt.y }, tt]);
    const W = x > 0 ? E.x + E.width : E.x, D = x > 0 ? U.x + U.width : U.x, B = x > 0 ? G + Mr.turn : R - Mr.turn;
    P.push({ from: K.id, to: wt.id, points: [{ x: W, y: nt }, { x: B, y: nt }, { x: B, y: Q }, { x: D, y: Q }] });
  }
  p && _.push([O(p.id), T[T.length - 1]]);
  const dt = new Set(i.map((X) => X.row)).size;
  return { stages: w, lanes: k, connectors: P, places: T, legs: _, columns: t, rows: dt, turns: st, mode: n };
}
function Iw(e) {
  const { model: t, token: n } = e, s = t.hasLanes, o = n.width + gt.slot;
  let r = Math.max(ch(e), ...t.stages.map((O) => lh(e, O)));
  const i = -12;
  if (s) {
    const O = 2 * (i + uo(e) + ht.clear - o);
    O > r && (r = Math.ceil(O / 2) * 2);
  }
  const a = o, l = a + r / 2, c = a + r;
  let h = c + ht.padX;
  s && (h = Math.max(h, l + ht.clear + ht.badgeEnd + ho(e)), h = Math.max(h, i + uo(e) + ht.clear + ht.badgeEnd + ho(e)), e.hasEnd && (h = Math.max(h, c + gt.slot + n.width + ht.padX)));
  const d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (O, S) => (d.set(O, { x: a, y: S, width: r, height: e.stageHeight }), S + Er(e));
  if (s) {
    const O = [];
    for (const S of t.stages) {
      const T = t.laneOf(S) ?? "", _ = O[O.length - 1];
      _ && _.lane === T ? _.ids.push(S) : O.push({ lane: T, ids: [S] });
    }
    for (const S of t.lanes) t.stagesOf(S).length === 0 && O.push({ lane: S, ids: [] });
    for (const S of O) {
      const T = e.titles.get(S.lane)?.height ?? ht.title;
      let _ = f + T;
      for (const R of S.ids) _ = p(R, _ + ht.top);
      S.ids.length === 0 && (_ += ht.top + e.stageHeight / 2);
      const P = _ + ht.bottom;
      u.set(S.lane, [...u.get(S.lane) ?? [], { rect: { x: i, y: f, width: h - i, height: P - f }, title: T }]), f = P + ht.gap;
    }
  } else
    for (const O of t.stages) f = p(O, f + ue.top) + ue.columnGap;
  const m = (O) => {
    const S = d.get(O) ?? { y: 0, height: 0 };
    return { x: l, y: hh(S, n) };
  }, g = t.stages, b = m(g[0] ?? ""), y = m(g[g.length - 1] ?? ""), k = [{ x: a - gt.slot - n.width / 2, y: b.y }, ...g.map(m), { x: c + gt.slot + n.width / 2, y: y.y }], v = [[k[0], b]], w = [], M = a - gt.swing - n.width / 2;
  for (let O = 1; O < g.length; O++) {
    const S = g[O - 1] ?? "", T = g[O] ?? "", _ = m(S), P = m(T);
    v.push([_, { x: M, y: _.y }, { x: M, y: P.y }, P]);
    const R = d.get(S) ?? { y: 0, height: 0 }, G = d.get(T) ?? { y: 0 };
    w.push({ from: S, to: T, points: [{ x: l, y: R.y + R.height }, { x: l, y: G.y }] });
  }
  return v.push([y, k[k.length - 1]]), { stages: d, lanes: u, connectors: w, places: k, legs: v, columns: 1, rows: g.length, turns: 0, mode: "column" };
}
function Ga(e, t) {
  return { x: e.x - t.width / 2 - gt.halo, y: e.y - t.height / 2 - gt.halo, width: t.width + 2 * gt.halo, height: t.height + 2 * gt.halo };
}
function Cw(e, t, n) {
  const { token: s } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - Bt.overhang, y: p.y - Bt.overhang, width: p.width + 2 * Bt.overhang, height: p.height + 2 * Bt.overhang });
  for (const p of t.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of t.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const r = /* @__PURE__ */ new Set([0, ...t.places.map((p, m) => m).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && r.add(e.model.count + 1);
  for (const p of r) {
    const m = t.places[p];
    m && o.push(Ga(m, s));
  }
  t.legs.forEach((p, m) => {
    if (e.traversed.has(m))
      for (const g of p) o.push(Ga(g, s));
  });
  const i = ye(o), a = ue.margin - i.x, l = ue.margin - i.y, c = (p) => ({ x: p.x + a, y: p.y + l }), h = (p) => ({ x: p.x + a, y: p.y + l, width: p.width, height: p.height }), d = /* @__PURE__ */ new Map();
  for (const [p, m] of t.stages) d.set(p, h(m));
  const u = /* @__PURE__ */ new Map();
  for (const [p, m] of t.lanes) u.set(p, m.map((g) => ({ rect: h(g.rect), title: g.title })));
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
    stages: d,
    lanes: u,
    laneTitles: f,
    connectors: t.connectors.map((p) => ({ from: p.from, to: p.to, points: p.points.map(c) })),
    token: s,
    places: t.places.map(c),
    legs: t.legs.map((p) => p.map(c)),
    bounds: { x: 0, y: 0, width: i.width + 2 * ue.margin, height: i.height + 2 * ue.margin }
  };
}
function jw(e, t, n) {
  return t <= 1 || n === "column" ? Iw(e) : Rw(e, t, n);
}
function Lw(e) {
  const t = [];
  for (let n = 1; n <= e; n++) {
    const s = Math.ceil(e / n);
    t.includes(s) || t.push(s);
  }
  return t;
}
function Ha(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function Nw(e) {
  const t = (r) => r.reduce((i, a) => a.zoom > i.zoom ? a : i), n = e.filter((r) => r.zoom >= Sr);
  if (n.length > 0) {
    const r = Math.min(...n.map((l) => l.split)), i = n.filter((l) => l.split === r), a = t(i).zoom * Da.keep;
    return [...i.filter((l) => l.zoom >= a)].sort(Ha)[0];
  }
  const s = t(e);
  return [...e.filter((r) => r.zoom >= s.zoom / Da.tie)].sort((r, i) => r.split - i.split || Ha(r, i))[0] ?? s;
}
function Zw(e, t, n) {
  const s = Ow(e, t), o = bs(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ct.height * n, t), r = [], i = (a, l) => {
    const c = Cw(s, jw(s, a, l), n);
    r.push({ layout: c, zoom: Sw(c.bounds.width, c.bounds.height, n, o), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const a of Lw(e.count))
    a <= 1 || (i(a, "blocks"), e.hasLanes && (i(a, "runs"), i(a, "whole")));
  return i(1, "column"), r;
}
function fh(e, t, n) {
  return Nw(Zw(e, t, n)).layout;
}
function Dw(e, t) {
  const n = e.places.length - 2, s = Math.max(-1, Math.min(n, t)), o = Math.floor(s);
  return s - o < 1e-9 ? Hs(e, o) : new ms(e.legs[o + 1] ?? []).at(s - o).point;
}
function Hs(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const Fw = [
  { name: "stage", line: !1, hideable: !1, patch: { status: dn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Ze = "start", Bn = "end";
class ri {
  constructor(t) {
    this.scene = t, this.hasLanes = t.lanes !== void 0 && t.lanes.length > 0;
    let n = 0;
    const s = new Set((t.lanes ?? []).map((o) => o.id));
    (t.lanes ?? []).forEach((o, r) => {
      const i = !this.index.get(o.id);
      this.index.add({ id: o.id, type: "lane", order: n++, path: ["lanes", r], containers: [], ends: null, label: o.label, sublabel: null, hidden: !1, change: o.change ?? null, position: this.lanes.length, lane: null }), i && this.lanes.push(o.id);
    }), t.stages.forEach((o, r) => {
      const i = !this.index.get(o.id), a = o.lane !== void 0 && s.has(o.lane) ? o.lane : null;
      this.index.add({ id: o.id, type: "stage", order: n++, path: ["stages", r], containers: a === null ? [] : [a], ends: null, label: o.label, sublabel: o.sublabel ?? null, hidden: !1, change: o.change ?? null, position: this.stages.length, lane: a }), i && (this.positions.set(o.id, this.stages.length), this.stages.push(o.id));
    }), this.index.seal();
  }
  scene;
  index = new Ao(Fw);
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
    return t === Ze || t === Bn || this.positions.has(t);
  }
  position(t) {
    return t === Ze ? -1 : t === Bn ? this.stages.length : this.positions.get(t) ?? -1;
  }
  laneOf(t) {
    return this.index.get(t)?.lane ?? null;
  }
  stagesOf(t) {
    return this.stages.filter((n) => this.laneOf(n) === t);
  }
  variants(t, n) {
    const s = this.index.get(t), o = /* @__PURE__ */ new Set(), r = n === "badge" ? null : s?.[n];
    typeof r == "string" && o.add(r);
    for (const i of this.scene.steps) {
      const a = i.set?.[t]?.[n];
      typeof a == "string" && o.add(a);
    }
    return [...o];
  }
  marked(t) {
    return this.index.get(t)?.change !== null || this.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
  }
  cursorPositions() {
    const t = [-1];
    let n = Ze;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), t.push(this.position(n));
    return t;
  }
}
const ph = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function Ww(e) {
  const t = 1 + (e - 1) * ph.regularShare;
  return {
    width(n, s) {
      const o = ro.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? e : t);
    }
  };
}
const Gw = ph.bold.map(Ww), es = /* @__PURE__ */ new Map(), Hw = 64, qo = { label: 16, sublabel: 18 };
function Bw(e, t, n) {
  return {
    width: (e * Sr + 2 * ct.pad) / ct.width * ee.width,
    height: (t * Sr + 2 * ct.pad + n) / ct.height * ee.height
  };
}
function Ba(e) {
  const t = e.stages.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${vt(t)})` : "";
}
function Uw(e) {
  const t = new ri(e), n = e.steps.flatMap((i) => i.title !== void 0 ? [i.title] : []), s = (i) => Math.max(i.width / ee.width, i.height / ee.height);
  let o = { width: 0, height: 0 };
  for (const i of Gw) {
    const a = fh(t, i, _r), l = Bw(a.bounds.width, a.bounds.height, bs(n, ct.width, i));
    s(l) > s(o) && (o = l);
  }
  const r = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(qo.label)} characters so that each stage stays one column wide${Ba(t)}. ${r}`,
    lower: `Make the pipeline lower: keep labels to about ${String(qo.label)} characters and sublabels to about ${String(qo.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${r}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Ba(t)} and the item, or merge routine stages into one. ${r}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${r}`
  };
}
function Vw(e) {
  const t = JSON.stringify(e), n = es.get(t);
  if (n) return n;
  const s = Uw(e);
  if (es.size >= Hw) {
    const o = es.keys().next().value;
    o !== void 0 && es.delete(o);
  }
  return es.set(t, s), s;
}
const Nn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, fo = "token";
function qw(e, t, n) {
  return e >= n || t < e ? "ok" : t === e ? "active" : "idle";
}
function mh(e) {
  return {
    initial: () => ({ at: Ze, position: -1 }),
    lasting: (t, n, s) => {
      const o = n.at !== void 0 && e.isPlace(n.at) ? n.at : t.at, r = e.position(o);
      return e.stages.forEach((i, a) => {
        const l = s.get(i);
        l && (l.status = qw(r, a, e.count));
      }), o === t.at ? t : { at: o, position: r };
    },
    moment: () => null,
    nameable: (t, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = e.get(t)?.type ?? "stage";
      return {
        message: `${A(t)} is ${Mn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${A(t)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, r = o !== Ze && o !== Bn && e.isStage(o) ? [o] : [];
      return [{ id: fo, kind: "token", targets: r, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: Et.main, arrives: r }], self: null } }];
    },
    carries: (t, n, s) => n === "status" && e.isStage(t) && s.prev.lasting.at !== s.cur.lasting.at ? fo : void 0
  };
}
function Xw(e, t, n) {
  for (const i of e.index.duplicates)
    n.error([...i.path, "id"], `The id ${A(i.id)} is already used at ${sn(i.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Je(n, ["stages"], t.stages.length, Nn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = t.lanes;
  s !== void 0 && Je(n, ["lanes"], s.length, Nn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ft(n, ["item"], t.item, Nn.item, "The item");
  const o = (s ?? []).map((i) => i.id), r = t.stages.map((i) => i.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((i, a) => ve(n, ["lanes", a], i)), t.stages.forEach((i, a) => {
    const l = ["stages", a];
    if (ve(n, l, i), (i.id === Ze || i.id === Bn) && n.error([...l, "id"], `A stage may not have the id ${A(i.id)}: "at": ${A(i.id)} names the place ${i.id === Ze ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${A(`${i.id}-${i.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((c) => c !== i.id && c.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), i.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...l, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${vt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...l, "lane"], `No lane with id ${A(i.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${A(i.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(i.lane)) {
      if (r.includes(i.lane)) {
        n.error([...l, "lane"], `${A(i.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${vt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...l, "lane"], `No lane with id ${A(i.lane)}.`, oe(i.lane, o) ?? `Lanes: ${vt(o)}.`);
    }
  });
}
function Yw(e, t, n) {
  const s = [Ze, Bn, ...e.stages];
  t.steps.forEach((o, r) => {
    const i = o.at;
    if (i === void 0 || e.isPlace(i)) return;
    const a = ["steps", r, "at"], l = e.get(i), c = `"at" takes "start", "end" or the id of a stage: ${vt(e.stages.filter((h) => h !== Ze && h !== Bn))}.`;
    if (i === "") {
      n.error(a, '"at" is empty.', c);
      return;
    }
    if (l?.type === "lane") {
      n.error(a, `${A(i)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${vt(e.stagesOf(i))}. ${c}`);
      return;
    }
    n.error(a, `No stage with id ${A(i)}.`, oe(i, s) ?? c);
  });
}
function Kw(e, t, n) {
  const s = n.sink, o = new ri(t);
  Xw(o, t, s), Ft(s, ["title"], t.title, Y.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, Y.summary, "The summary"), To(s, t.steps.length, n.inDeck), Yw(o, t, s);
  const i = new fn(o.index, t.steps, mh(o)).refs(s);
  t.steps.forEach((a, l) => i.checkCommon(l, a));
}
function Bs(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function Jw(e, t, n, s, o) {
  const r = n.byId.get(fo);
  if (!r || e === t) return Bs(t);
  const i = ne(r, s);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: i, position: t, out: 1 - i, in: i };
  if (t < e) return { from: e, to: t, travel: !1, fraction: i, position: t, out: 1 - pt(2 * i), in: pt(2 * i - 1) };
  if (i >= 1) return Bs(t);
  if (i <= 0) return Bs(e);
  const a = be(i);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function Qw(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.stages.some((r) => o.objects.get(r)?.status === "busy");
}
function t0(e, t, n) {
  return e === t ? pt(n - t) : e > t ? pt(n - (e - 1)) : null;
}
function e0(e, t, n, s, o, r) {
  const i = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = t.objectFrames(n, i, o, r, () => 1), h = a.lasting.position, d = l.lasting.position, u = o.byId.get(fo);
  if (u && r === "full" && d > h) {
    const f = h + (d - h) * be(ne(u, i));
    e.stages.forEach((p, m) => {
      const g = c.get(p);
      if (!g || g.status.from === g.status.to || m > d || a.set.get(p)?.status !== l.set.get(p)?.status) return;
      const b = t0(m, h, f);
      b !== null && c.set(p, { ...g, status: { ...g.status, p: b } });
    });
  }
  return {
    common: t.commonFrame(n, i, o, r),
    loops: Qw(e, t, n, r),
    step: n,
    t: i,
    motion: r,
    objects: c,
    token: Jw(h, d, o, i, r),
    busyPhase: Jr(i, r)
  };
}
function Ua(e, t, n, s, o) {
  const r = e.state(t), i = e.settled(t, n, s, o);
  return { common: i.common, step: t, t: 0, motion: s, objects: i.objects, token: Bs(r.lasting.position), busyPhase: 0 };
}
function n0(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function gh(e, t) {
  const s = e.get(t)?.type === "lane" ? e.scene.lanes?.find((r) => r.id === t) : e.scene.stages.find((r) => r.id === t), o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function s0(e, t, n, s) {
  const o = e.position(t), r = [], i = e.stages[o - 1], a = e.stages[o + 1];
  i !== void 0 && n.drawn.has(i) && r.push({ role: "after", id: i, label: n.label(i) }), a !== void 0 && n.drawn.has(a) && r.push({ role: "before", id: a, label: n.label(a) });
  const l = e.laneOf(t), c = [];
  l !== null && n.drawn.has(l) && (r.push({ role: "inside", id: l, label: n.label(l) }), c.push(`in lane ${A(n.label(l))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(e.count)}.`];
  if (s.lasting.position === o) {
    const d = e.scene.item;
    h.push(d !== void 0 ? `The item ${A(d)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...gh(e, t), where: c, told: ["inside"], relations: r, sentences: h };
}
function o0(e, t, n) {
  const s = e.stagesOf(t).filter((o) => n.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: n.label(o) }));
  return { type: "lane", noun: "Lane", ...gh(e, t), relations: s };
}
function r0(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.lanes.filter((s) => n.has(s)), ...t.stages.filter((s) => n.has(s))],
    label: (n, s) => n0(s, n),
    facts: (n, s) => {
      const o = s.state, r = t.get(n)?.type;
      return r === "stage" ? s0(t, n, s, o) : r === "lane" ? o0(t, n, s) : void 0;
    }
  };
}
function i0(e, t, n) {
  const s = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), o = [];
  for (const r of e.model.lanes)
    if (s.drawn.has(r))
      for (const i of t.lanes.get(r) ?? []) o.push({ id: r, form: "body", rect: i.rect, radius: ht.radius });
  for (const r of e.model.stages) {
    const i = t.stages.get(r);
    i && s.drawn.has(r) && o.push({ id: r, form: "body", rect: i, radius: Bt.radius });
  }
  return o;
}
const a0 = 9, Ce = { stage: 6, glyph: a0, label: 3 }, Va = { stage: 10, lane: 4 }, po = 9;
class l0 {
  constructor(t, n, s, o, r, i, a) {
    this.id = s, this.rect = o, this.box = r, this.env = i, this.body = Vt(0, 0, o.width, o.height, Bt.radius), this.root = z(t, "g", { class: "rv-pipe-stage", "data-id": s, transform: Kt(o.x, o.y) }, n), this.rings = new Ge(t, z(t, "g", {}, this.root)), this.fill = z(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = z(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let d = 0; d < 2; d++) this.outlines.push({ el: z(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const l = z(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Jt(t, l, "rv-label", I.label, i.measure));
    const c = z(t, "g", {}, this.root), h = r.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Jt(t, c, h, r.subStyle, i.measure)), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] })), this.status = new we(t, this.root, dn, (d, u) => u === "idle" ? null : Po(d, u)), this.badge = new Vn(t, this.root, i);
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
    return o === void 0 && (o = Qt(t, n ? this.box.subStyle : I.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(t, n) {
    const s = t.visible * ke(t);
    if (q(this.root, s), s <= 0) return;
    const o = this.rect.width, r = this.rect.height, i = re(t.status, "off"), a = re(t.mark, "removed");
    q(this.fill, 1 - i), q(this.hatch, re(t.status, "error")), jt(t.mark).forEach(([f, p], m) => {
      const g = this.outlines[m];
      g && (g.mark !== f && (g.mark = f, C(g.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), q(g.el, p));
    });
    const l = ah(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), c = (r - l) / 2, h = o / 2, d = i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null;
    jt(t.label).forEach(([f, p], m) => {
      const g = this.labels[m];
      g && (g.set(f, { x: h, y: c, anchor: "middle", width: this.box.textWidth, line: I.label.line }), g.opacity(p), g.strike(a), g.fill(d));
    });
    const u = c + Math.max(1, this.lines(t.label.to, !1)) * I.label.line + Bt.subGap;
    jt(t.sublabel).forEach(([f, p], m) => {
      const g = this.subs[m];
      g && (g.set(f, { x: h, y: u, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), g.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: r, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: Vt(-f, -f, o + 2 * f, r + 2 * f, Bt.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - po - 1, width: n, height: 2 * po + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - Ce.glyph, y: t.y - Ce.glyph, width: 2 * Ce.glyph, height: 2 * Ce.glyph },
      { x: t.x - Ce.glyph, y: t.y + t.height - Ce.glyph, width: 2 * Ce.glyph, height: 2 * Ce.glyph }
    ];
  }
}
class c0 {
  constructor(t, n, s, o, r, i) {
    this.id = s, this.list = o, this.titleWidth = r, this.root = z(t, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const l = new Ge(t, z(t, "g", {}, this.root)), c = a.rect, h = { x: c.x, y: c.y, width: c.width, height: c.height, rx: ht.radius };
      z(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const d = [0, 1].map(() => ({ el: z(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new Jt(t, this.root, "rv-group-label", I.groupLabel, i.measure));
      return { part: a, outlines: d, labels: u, rings: l };
    }), this.mark = new we(t, this.root, Fe, (a, l) => ({ element: ln(a, l), dots: [] })), this.badge = new Vn(t, this.root, i);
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
  draw(t) {
    const n = t.visible * ke(t);
    if (q(this.root, n), n <= 0) return;
    const s = re(t.mark, "removed");
    for (const i of this.parts) {
      const a = i.part.rect;
      jt(t.mark).forEach(([l, c], h) => {
        const d = i.outlines[h];
        d && (d.mark !== l && (d.mark = l, C(d.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), q(d.el, c));
      }), jt(t.label).forEach(([l, c], h) => {
        const d = i.labels[h];
        d && (d.set(l, { x: a.x + ht.labelPad, y: a.y + ht.titleTop, anchor: "start", width: ht.maxText, line: I.groupLabel.line }), d.opacity(c), d.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
      }), i.rings.draw(t.pulses, (l) => ({ d: Vt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, ht.radius + l) }));
    }
    const o = this.first.rect, r = o.y + ht.titleTop + I.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ht.labelPad + this.titleWidth + ht.markGap, y: r, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ht.badgeInset, y: r, scale: 1, align: "end" });
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = xe(t, { width: (i, a) => n.width(i, a) }), o = this.first.rect, r = o.y + ht.titleTop + I.groupLabel.line / 2;
    return { x: o.x + o.width - ht.badgeEnd - s, y: r - po - 1, width: s, height: 2 * po + 2 };
  }
}
function h0(e, t) {
  const n = e[0];
  if (!n) return "";
  let s = `M${$(n.x)} ${$(n.y)}`;
  for (let r = 1; r < e.length - 1; r++) {
    const i = e[r - 1], a = e[r], l = e[r + 1], c = Math.hypot(a.x - i.x, a.y - i.y), h = Math.hypot(l.x - a.x, l.y - a.y), d = Math.min(t, c / 2, h / 2), u = { x: a.x - (a.x - i.x) / (c || 1) * d, y: a.y - (a.y - i.y) / (c || 1) * d }, f = { x: a.x + (l.x - a.x) / (h || 1) * d, y: a.y + (l.y - a.y) / (h || 1) * d };
    s += `L${$(u.x)} ${$(u.y)}Q${$(a.x)} ${$(a.y)} ${$(f.x)} ${$(f.y)}`;
  }
  const o = e[e.length - 1];
  return s += `L${$(o.x)} ${$(o.y)}`, s;
}
class u0 {
  constructor(t, n, s) {
    this.connector = s, this.root = z(t, "g", { class: "rv-connector" }, n);
    const o = s.points, r = o[o.length - 1], i = o[o.length - 2] ?? r, a = Math.hypot(r.x - i.x, r.y - i.y) || 1, l = (r.x - i.x) / a, c = (r.y - i.y) / a, h = { x: r.x - l * Mt.back, y: r.y - c * Mt.back }, d = { x: h.x - l * Mt.length, y: h.y - c * Mt.length }, u = [...o.slice(0, -1), { x: d.x + l, y: d.y + c }];
    z(t, "path", { class: "rv-edge-line", d: h0(u, Mr.radius) }, this.root);
    const f = -c * Mt.half, p = l * Mt.half;
    z(t, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(d.x + f)} ${$(d.y + p)}L${$(d.x - f)} ${$(d.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, n) {
    const s = t ? ke(t) : 1, o = n ? ke(n) : 1;
    q(this.root, Math.min(s, o));
  }
}
class qa {
  root;
  constructor(t, n, s) {
    this.root = z(t, "g", { class: "rv-token" }, n);
    const o = s.width, r = s.height, i = Vt(-o / 2, -r / 2, o, r, Math.min(r / 2, 10.5));
    z(t, "path", { class: "rv-token-halo", d: i }, this.root), z(t, "path", { class: "rv-token-shape", d: i }, this.root), s.lines.forEach((a, l) => {
      const c = z(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -r / 2 + gt.padY + l * I.packet.line + I.packet.line / 2 + gs(I.packet.size) }, this.root);
      c.textContent = a;
    }), q(this.root, 0);
  }
  place(t, n) {
    if (!t || n <= 0) {
      q(this.root, 0);
      return;
    }
    C(this.root, "transform", Kt(t.x, t.y)), q(this.root, n);
  }
}
class d0 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Wa(n.aspect), this.layout = fh(t.model, n.measure, this.aspect), this.element = z(s, "g", { class: "rv-scene rv-pipeline" });
    const o = z(s, "defs", {}, this.element), r = `${n.idPrefix}-hatch`;
    this.pattern = z(s, "pattern", { id: r, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), z(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    const i = z(s, "g", {}, this.content), a = z(s, "g", {}, this.content), l = z(s, "g", {}, this.content), c = z(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const d = this.layout.lanes.get(h);
      d && d.length > 0 && this.lanes.set(h, new c0(s, i, h, d, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new u0(s, a, h));
    for (const h of this.model.stages) {
      const d = this.layout.stages.get(h), u = this.layout.boxes.get(h);
      d && u && this.stages.set(h, new l0(s, l, h, d, u, n, `url(#${r})`));
    }
    this.tokens = [new qa(s, c, this.layout.token), new qa(s, c, this.layout.token)];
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
    return Wa(t) === this.aspect;
  }
  state(t) {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, t)));
  }
  tokenRect(t) {
    const n = Hs(this.layout, t), s = this.layout.token;
    return { x: n.x - s.width / 2, y: n.y - s.height / 2, width: s.width, height: s.height };
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (!n) return;
    if (n.type === "lane") {
      const o = this.layout.lanes.get(t);
      return o && o.length > 0 ? Pt(ye(o.map((r) => r.rect)), Va.lane) : void 0;
    }
    const s = this.layout.stages.get(t);
    return s ? Pt(ye([s, this.tokenRect(n.position)]), Va.stage) : void 0;
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of t.ids) {
      const r = this.rectOf(o);
      r && s.push(r);
    }
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: ye(s), scale: 1 };
  }
  anchor(t) {
    const n = this.model.get(t);
    if (n)
      return n.type === "lane" ? this.lanes.get(t)?.titleRects()[0] : this.layout.stages.get(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], r = [];
    for (const [a, l] of this.stages) {
      o.push(Pt(l.rect, Ce.stage));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(Pt(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.lanes) {
      o.push(...l.titleRects());
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      c && o.push(Pt(c, 2));
    }
    for (const a of this.layout.connectors) r.push(a.points);
    o.push(Pt(this.tokenRect(s.lasting.position), Ce.label));
    const i = { rects: o, lines: r };
    return this.obstacleCache.set(t, i), i;
  }
  drawToken(t) {
    const [n, s] = this.tokens;
    if (t.travel) {
      n.place(Dw(this.layout, t.position), 1), s.place(null, 0);
      return;
    }
    n.place(t.out > 0 ? Hs(this.layout, t.from) : null, t.out), s.place(Hs(this.layout, t.to), t.in);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.lanes) {
      const r = t.objects.get(s);
      r && o.draw(r);
    }
    for (const s of this.connectors) s.draw(t.objects.get(s.connector.from), t.objects.get(s.connector.to));
    for (const [s, o] of this.stages) {
      const r = t.objects.get(s);
      r && o.draw(r, t.busyPhase);
    }
    this.drawToken(t.token);
  }
  shapes(t) {
    return i0(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class f0 {
  constructor(t) {
    this.scene = t, this.model = new ri(t), this.machine = new fn(this.model.index, t.steps, mh(this.model)), this.selection = r0(this);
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
    return t < 0 ? Ua(this.machine, -1, 0, o, !1) : e0(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Ua(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new d0(this, t);
  }
}
function Xo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function p0(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((n) => Xo({ ...n })),
    steps: e.steps.map((n) => Xo({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((n) => Xo({ ...n }))), t;
}
const m0 = Lt({
  id: ie,
  label: Oe,
  ...ze
}), g0 = Lt({
  id: ie,
  label: Oe,
  sublabel: _o.optional(),
  lane: ie.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...ze
}), b0 = {
  item: Ut().min(1).max(Nn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: St(m0).max(Nn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: St(g0).min(1).max(Nn.stages.hard).describe("The stages, in the order the item passes them")
}, v0 = {
  at: Ut().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, y0 = Eo("pipeline", b0, v0), w0 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(gt.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(I.packet.size)}px; font-weight: ${String(I.packet.weight)}; }
`, x0 = Oo({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: y0,
  css: w0,
  normalise: p0,
  check: Kw,
  size: (e) => Vw(e),
  engine: (e) => new f0(e)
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
}, Ke = 13, zr = 16 / 9, Xa = [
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
function k0(e) {
  let t = 0, n = Xa.length - 1;
  for (; t <= n; ) {
    const s = t + n >> 1, o = Xa[s];
    if (e < o[0]) n = s - 1;
    else if (e > o[1]) t = s + 1;
    else return !0;
  }
  return !1;
}
const $0 = /^[\p{Lu}\p{Nd}]$/u;
function bh(e, t) {
  let n = 0;
  for (const s of e)
    k0(s.codePointAt(0) ?? 0) ? n += ft.wide : t === "mono" ? n += ft.mono : t === "semibold" ? n += $0.test(s) ? ft.semiboldTall : ft.semibold : n += ft.ui;
  return n;
}
function cn(e) {
  return e === null ? "null" : typeof e == "number" ? xc(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function Us(e) {
  return bh(cn(e), "mono");
}
function en(e, t, n) {
  const s = [];
  for (const o of e.scene.steps) {
    const r = o.set?.[t]?.[n];
    typeof r == "string" && s.push(r);
  }
  return s;
}
function Cs(e, t) {
  return Math.max(0, ...e.map((n) => bh(n, t)));
}
function M0(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function vh(e, t, n) {
  let s = 0, o = 0;
  return t.forEach((r, i) => {
    let a = 0, l = 0;
    r.forEach((c, h) => {
      const d = e[c];
      a += d.width + (h > 0 ? n : 0), l = Math.max(l, d.height);
    }), s = Math.max(s, a), o += l + (i > 0 ? n : 0);
  }), { width: s, height: o };
}
function S0(e, t, n) {
  const s = Math.sqrt(ct.width * ct.height * t), o = s / t;
  return Math.min((s - 2 * ct.pad) / Math.max(1e-6, e.width), (o - 2 * ct.pad - n * ft.titleLinePx) / Math.max(1e-6, e.height), Ke * ct.maxScale);
}
function yh(e, t, n) {
  let s = null;
  for (const o of M0(e.length)) {
    const r = S0(vh(e, o, ft.gap), t, n);
    (!s || r > s.px * (1 + ft.tie)) && (s = { lines: o, px: r });
  }
  return s?.lines ?? [[0]];
}
function wh(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const l of e.tables.values()) {
    const c = /* @__PURE__ */ new Map(), h = (g, b) => c.set(g, Math.max(c.get(g) ?? 0, b));
    for (const g of t) {
      for (const [b, y] of g.tables.get(l.id)?.values ?? []) {
        const k = e.get(b)?.column;
        k != null && h(k, Us(y));
      }
      for (const b of g.changes) {
        if (b.kind !== "update" || b.table !== l.id || !b.previous) continue;
        const y = e.get(b.target)?.column;
        y != null && h(y, Us(b.previous.value) + Us(b.value) + ft.pad);
      }
    }
    let d = !1;
    const u = /* @__PURE__ */ new Map();
    for (const g of l.columns) {
      const b = [...g.sublabel !== null ? [g.sublabel] : [], ...en(e, g.global, "sublabel")];
      b.length > 0 && (d = !0);
      const y = Cs([g.label, ...en(e, g.global, "label")], "semibold");
      u.set(g.id, ft.pad + Math.max(y + ft.glyph, Cs(b, "mono"), c.get(g.id) ?? 0));
    }
    const f = en(e, l.id, "badge"), p = Cs([l.def.label, ...en(e, l.id, "label")], "semibold") + ft.glyph + (f.length > 0 ? Cs(f, "ui") + ft.pad : 0), m = ft.bar + [...u.values()].reduce((g, b) => g + b, 0);
    n.set(l.id, {
      id: l.id,
      width: ft.tablePad + Math.max(p, m),
      height: ft.title + ft.header + (d ? ft.sub : 0) + ft.row * l.rows.length + ft.bottom,
      title: p,
      sub: d,
      columns: u
    });
  }
  const s = e.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((l) => [...l].length)) <= ft.titleChars ? ft.titleShort : ft.titleLong, r = [...n.values()], i = yh(r, zr, o), a = vh(r, i, ft.gap);
  return { tables: n, lines: i, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + ft.pictureX, pictureHeight: a.height + ft.pictureY + o };
}
const _0 = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function Or(e, t) {
  return `${e}.${t}`;
}
function Vs(e, t) {
  return `${e}#${t}`;
}
function nn(e, t, n) {
  return `${e}#${t}.${n}`;
}
class ii {
  constructor(t) {
    this.scene = t, t.tables.forEach((n, s) => {
      if (this.tables.has(n.id)) return;
      const o = { id: n.id, index: s, def: n, columns: [], rows: [], columnById: /* @__PURE__ */ new Map(), rowById: /* @__PURE__ */ new Map() };
      this.tables.set(n.id, o);
      const r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
      n.columns.forEach((a, l) => {
        const c = ["tables", s, "columns", l], h = r.get(a.id);
        if (h) {
          this.columnDuplicates.push({ table: n.id, id: a.id, path: c, first: h });
          return;
        }
        r.set(a.id, c), this.addColumn(o, a, -1);
      }), n.rows.forEach((a, l) => {
        const c = ["tables", s, "rows", l], h = i.get(a.id);
        if (h) {
          this.rowDuplicates.push({ table: n.id, id: a.id, path: c, first: h });
          return;
        }
        i.set(a.id, c), this.addRow(o, a, -1);
      });
    }), t.steps.forEach((n, s) => {
      for (const o of n.apply ?? []) {
        const r = this.tables.get(o.table);
        r && (o.addColumn && !r.columnById.has(o.addColumn.id) && this.addColumn(r, o.addColumn, s), o.insert && !r.rowById.has(o.insert.id) && this.addRow(r, o.insert, s));
      }
    }), t.tables.forEach((n, s) => {
      const o = this.tables.get(n.id);
      if (this.index.add(this.object(n.id, "table", ["tables", s], { table: n.id, label: n.label, hidden: n.hidden ?? !1, change: n.change ?? null })), !(!o || o.index !== s)) {
        for (const r of o.columns)
          this.index.add(this.object(r.global, "column", ["tables", s, "columns"], { table: n.id, column: r.id, containers: [n.id], label: r.label, sublabel: r.sublabel, change: "change" in r.def ? r.def.change ?? null : null }));
        for (const r of o.rows)
          this.index.add(this.object(r.global, "row", ["tables", s, "rows"], { table: n.id, row: r.id, containers: [n.id], change: "change" in r.def ? r.def.change ?? null : null }));
        for (const r of o.rows)
          for (const i of o.columns)
            this.index.add(this.object(nn(n.id, r.id, i.id), "cell", ["tables", s, "rows"], { table: n.id, row: r.id, column: i.id, containers: [r.global, i.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new Ao(_0);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, n, s) {
    const o = { id: n.id, global: Or(t.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
    t.columns.push(o), t.columnById.set(n.id, o);
  }
  addRow(t, n, s) {
    const o = { id: n.id, global: Vs(t.id, n.id), insertedAt: s, cells: n.cells, def: n };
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
    const o = n.column === null ? -1 : s.columnById.get(n.column)?.addedAt ?? 1 / 0, r = n.row === null ? -1 : s.rowById.get(n.row)?.insertedAt ?? 1 / 0;
    return Math.max(o, r);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const E0 = ["insert", "update", "delete", "addColumn", "removeColumn"];
function z0(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function xh(e) {
  const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of e.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), r = s.columns.filter((a) => a.addedAt < 0), i = /* @__PURE__ */ new Map();
    for (const a of r) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const l of r) {
        const c = nn(s.id, a.id, l.id);
        n.add(c), Object.prototype.hasOwnProperty.call(a.cells, l.id) && i.set(c, a.cells[l.id]);
      }
    }
    t.set(s.id, { rows: o.map((a) => a.id), columns: r.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: i });
  }
  return { tables: t, exists: n, changes: [] };
}
const O0 = { error: () => {
}, warn: () => {
} };
function Ya(e, t) {
  const n = e.lastIndexOf(t);
  return n > 0 ? e.slice(n + 1) : null;
}
class T0 {
  constructor(t, n, s, o, r = O0) {
    this.model = t, this.previous = n, this.step = s, this.objects = o, this.report = r;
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
    const s = ["apply", n], o = E0.filter((l) => t[l] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${vt(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
      return;
    }
    const r = o[0];
    let i = !0;
    t.cells !== void 0 && r !== "update" && (i = !1, this.report.error([...s, "cells"], r === "insert" ? 'The cells of a new row go inside "insert", not next to it.' : '"cells" belongs to an "update".', r === "insert" ? 'Write "insert": { "id": …, "cells": { … } }.' : 'Remove "cells" from this entry, or make the entry an "update".')), t.fill !== void 0 && r !== "addColumn" && (i = !1, this.report.error([...s, "fill"], '"fill" belongs to an "addColumn".', 'Remove "fill" from this entry; to change values of existing rows use "update".'));
    const a = this.resolveTable(t.table, [...s, "table"]);
    if (!(!a || !i))
      switch (r) {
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
    const o = this.model.get(t), r = this.model.tableIds();
    o ? this.report.error(n, `${A(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${vt(r)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${A(t)}.`, oe(t, r) ?? `Tables of this scene: ${vt(r)}.`);
  }
  rowsList(t, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${A(t.id)} here: ${vt(s)}.` : `${A(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, n, s, o, r) {
    if (!t.rowById.has(s)) {
      const i = Ya(s, "#");
      return i !== null && t.rowById.has(i) ? (this.report.error(o, `${A(s)} is not a row id of ${A(t.id)}.`, `Write the row's own id, ${A(i)}: "${r}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${A(s)} in ${A(t.id)}.`, oe(s, n.rows) ?? this.rowsList(t, n)), null);
    }
    if (!n.rows.includes(s)) {
      const i = t.rowById.get(s)?.insertedAt ?? 1 / 0;
      return i === this.step ? this.report.error(o, `The row ${A(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${A(s)} does not exist yet: steps[${String(i)}] inserts it.`, `Change it from steps[${String(i + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(t, n, s, o, r) {
    if (!t.columnById.has(s)) {
      const a = Ya(s, ".");
      return a !== null && t.columnById.has(a) && s.startsWith(`${t.id}.`) ? (this.report.error(o, `${A(s)} is not a column id of ${A(t.id)}.`, `Write the column's own id, ${A(a)}.`), null) : (this.report.error(o, `No column ${A(s)} in ${A(t.id)}.`, oe(s, n.columns) ?? `Columns of ${A(t.id)} here: ${vt(n.columns)}.`), null);
    }
    if (!n.columns.includes(s)) {
      const a = t.columnById.get(s)?.addedAt ?? 1 / 0;
      return a === this.step ? this.report.error(o, `The column ${A(s)} is added only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the addColumn first.') : this.report.error(o, `The column ${A(s)} does not exist yet: steps[${String(a)}] adds it.`, r === "value" ? 'Leave the cell out here, and give it its value with "fill" in the addColumn or with an "update" after it.' : `Remove it from steps[${String(a)}] on.`), null;
    }
    const i = n.removed.get(s);
    return i !== void 0 ? (r === "value" ? this.report.error(o, `The column ${A(s)} was removed at steps[${String(i)}], so its cells take no new values.`, 'Leave the cell out of "cells".') : this.report.error(o, i === this.step ? `The column ${A(s)} is already removed in this step.` : `The column ${A(s)} was already removed at steps[${String(i)}].`, "Remove this entry: a removed column stays in the picture, marked as removed."), null) : s;
  }
  insert(t, n, s) {
    const o = n.insert, r = this.table(t.id), i = ["apply", s, "insert"];
    if (r.rows.includes(o.id)) {
      const h = r.deleted.get(o.id), d = A0(o.id, t.rows.map((u) => u.id));
      this.report.error([...i, "id"], `The row ${A(o.id)} already exists in ${A(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${A(d)}.`);
      return;
    }
    const a = [];
    let l = !0;
    for (const [h, d] of Object.entries(o.cells)) {
      const u = this.resolveColumn(t, r, h, [...i, "cells", h], "value");
      u === null ? l = !1 : a.push([u, d]);
    }
    if (!l) return;
    const c = Vs(t.id, o.id);
    r.rows.push(o.id), this.add(c);
    for (const h of r.columns) this.add(nn(t.id, o.id, h));
    for (const [h, d] of a) r.values.set(nn(t.id, o.id, h), d);
    this.inserted.set(c, s), this.mark(c, "added"), this.push({ kind: "insert", table: t.id, target: c, entry: s });
  }
  update(t, n, s) {
    const o = this.table(t.id), r = ["apply", s], i = this.resolveRow(t, o, n.update, [...r, "update"], "update");
    if (i === null) return;
    const a = Vs(t.id, i), l = o.deleted.get(i);
    if (l !== void 0) {
      l === this.step ? this.report.error([...r, "update"], `The row ${A(i)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...r, "update"], `The row ${A(i)} was deleted at steps[${String(l)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...r, "update"], `The row ${A(i)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...r, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${A(t.id)} here: ${vt(o.columns)}.`);
      return;
    }
    const c = Object.keys(n.cells);
    if (c.length === 0) {
      this.report.error([...r, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const h = [];
    let d = !0;
    for (const u of c) {
      const f = this.resolveColumn(t, o, u, [...r, "cells", u], "value");
      if (f === null) {
        d = !1;
        continue;
      }
      const p = nn(t.id, i, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...r, "cells", u], `The cell ${A(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), d = !1;
        continue;
      }
      h.push([f, p, n.cells[u]]);
    }
    if (d) {
      this.updatedRows.set(a, s);
      for (const [u, f, p] of h) {
        this.updatedCells.set(f, s);
        const m = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && z0(m, p)) {
          this.report.warn([...r, "cells", u], `The update gives ${A(f)} the value it already has, so it changes nothing.`, `Leave ${A(u)} out of "cells".`);
          continue;
        }
        const g = this.previous.tables.get(t.id)?.values, b = g?.has(f) ? { value: g.get(f) } : null;
        o.values.set(f, p), this.mark(f, "changed"), this.push({ kind: "update", table: t.id, target: f, entry: s, previous: b, value: p });
      }
    }
  }
  remove(t, n, s) {
    const o = this.table(t.id), r = ["apply", s, "delete"], i = this.resolveRow(t, o, n, r, "delete");
    if (i === null) return;
    const a = Vs(t.id, i), l = o.deleted.get(i);
    if (l !== void 0) {
      this.report.error(r, l === this.step ? `The row ${A(i)} is already deleted in this step, by apply[${String(this.deletedNow.get(a) ?? 0)}].` : `The row ${A(i)} was already deleted at steps[${String(l)}].`, "Remove this entry: a deleted row stays in the picture, marked as removed.");
      return;
    }
    const c = this.updatedRows.get(a);
    if (c !== void 0) {
      this.report.error(r, `The row ${A(i)} is updated in this step, by apply[${String(c)}], so it cannot be deleted in the same step.`, "A row is not updated and deleted in the same step: delete it in a later step, or leave the update out.");
      return;
    }
    o.deleted.set(i, this.step), this.deletedNow.set(a, s), this.mark(a, "removed"), this.push({ kind: "delete", table: t.id, target: a, entry: s });
  }
  addColumn(t, n, s) {
    const o = n.addColumn, r = this.table(t.id), i = ["apply", s, "addColumn"];
    if (r.columns.includes(o.id)) {
      this.report.error([...i, "id"], `The column ${A(o.id)} already exists in ${A(t.id)}${r.removed.has(o.id) ? `: it was removed at steps[${String(r.removed.get(o.id))}] and stays in the picture` : ""}.`, "Give the new column an id the table does not use yet.");
      return;
    }
    const a = Or(t.id, o.id);
    r.columns.push(o.id), this.add(a);
    const l = n.fill !== void 0;
    for (const c of r.rows) {
      const h = nn(t.id, c, o.id);
      this.add(h), l && r.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: s });
  }
  removeColumn(t, n, s) {
    const o = this.table(t.id), r = this.resolveColumn(t, o, n, ["apply", s, "removeColumn"], "remove");
    if (r === null) return;
    const i = Or(t.id, r);
    o.removed.set(r, this.step), this.mark(i, "removed"), this.push({ kind: "removeColumn", table: t.id, target: i, entry: s });
  }
}
function A0(e, t) {
  const n = /^(.*?)(\d+)$/.exec(e), s = n ? n[1] : `${e}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; t.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function ai(e, t, n, s, o, r) {
  return !n || n.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new T0(e, t, s, o, r).run(n);
}
const bt = {
  title: I.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(bt.title.size, bt.column.size, bt.value.size);
const Ie = Ke, V = {
  title: ft.title * Ie,
  header: ft.header * Ie,
  sub: ft.sub * Ie,
  row: ft.row * Ie,
  bottom: ft.bottom * Ie,
  gutter: (ft.pad + ft.bar) * Ie,
  right: ft.pad * Ie,
  padX: ft.pad / 2 * Ie,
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
  gapX: ft.gap * Ie,
  gapY: ft.gap * Ie
}, Ka = 1.25;
function Ja(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / zr) / Math.log(Ka));
  return zr * Ka ** Math.max(-8, Math.min(8, t));
}
function Tr(e) {
  return e === null ? bt.nullValue : bt.value;
}
function mo(e, t) {
  const n = cn(e);
  return n === "" ? 0 : t.width(n, Tr(e));
}
function cs(e, t) {
  return Math.max(mo(e, t), Us(e) * Ke);
}
function P0(e) {
  const t = [xh(e)];
  return e.scene.steps.forEach((n, s) => t.push(ai(e, t[t.length - 1], n.apply, s, null))), t;
}
function kh(e, t) {
  return e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function R0(e, t, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || kh(e, n.global) ? !0 : t.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function I0(e, t, n, s) {
  const o = [];
  for (const r of e.tables.values()) {
    const i = s.tables.get(r.id);
    if (!i) continue;
    const a = /* @__PURE__ */ new Map(), l = (T, _) => a.set(T, Math.max(a.get(T) ?? 0, _));
    for (const T of t) {
      for (const [_, P] of T.tables.get(r.id)?.values ?? []) {
        const R = e.get(_)?.column;
        R != null && l(R, cs(P, n) + 2 * V.minPad);
      }
      for (const _ of T.changes) {
        if (_.kind !== "update" || _.table !== r.id || !_.previous) continue;
        const P = e.get(_.target)?.column;
        if (P == null) continue;
        const R = cs(_.previous.value, n), G = cs(_.value, n);
        l(P, R + (R > 0 && G > 0 ? V.oldGap : 0) + G + 2 * V.minPad);
      }
    }
    const c = [], h = /* @__PURE__ */ new Map();
    let d = V.gutter;
    for (const T of r.columns) {
      const _ = R0(e, t, T);
      for (const N of [T.label, ...en(e, T.global, "label")]) l(T.id, V.padX + n.width(N, bt.column) + (_ ? V.markGap + V.markSize : 0) + V.labelEnd);
      for (const N of [...T.sublabel !== null ? [T.sublabel] : [], ...en(e, T.global, "sublabel")]) l(T.id, n.width(N, bt.sub) + 2 * V.minPad);
      const P = (i.columns.get(T.id) ?? 0) * Ke, R = Math.max(V.barMin, a.get(T.id) ?? 0);
      R > P + 0.01 && h.set(T.id, R - P);
      const G = Math.max(P, R);
      c.push({ id: T.id, global: T.global, x: d, width: G, align: T.align }), d += G;
    }
    const u = [r.def.label, ...en(e, r.id, "label")], f = en(e, r.id, "badge"), p = Math.max(0, ...u.map((T) => n.width(T, bt.title))), m = r.def.change !== void 0 || kh(e, r.id), g = Math.max(0, ...f.map((T) => xe(T, n))), b = V.titlePadX + p + (m ? V.markGap + V.markSize : 0) + (g > 0 ? V.badgeGap + g : 0) + V.titleRight, y = (ft.tablePad + i.title) * Ke, k = Math.max(i.width * Ke, d + V.right, b), v = V.title + (V.header - bt.column.line) / 2, w = v + bt.column.line, M = V.title + V.header + (i.sub ? V.sub : 0), O = r.rows.map((T, _) => ({ id: T.id, global: T.global, y: M + _ * V.row })), S = M + O.length * V.row + V.bottom;
    o.push({
      id: r.id,
      width: k,
      height: S,
      box: { id: r.id, width: k, height: S, titleNeed: b, sub: i.sub, marked: m, labelY: v, subY: w, rowsTop: M, columns: c, rows: O, estimate: { width: i.width * Ke, height: i.height * Ke }, over: { columns: h, title: Math.max(0, b - y) } }
    });
  }
  return o;
}
function C0(e, t) {
  const n = e.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, o = 0;
  return t.forEach((r, i) => {
    let a = 0, l = 0;
    r.forEach((c, h) => {
      const d = e[c];
      n[c] = { x: a, y: s, width: d.width, height: d.height }, a += d.width + (h < r.length - 1 ? V.gapX : 0), l = Math.max(l, d.height);
    }), o = Math.max(o, a), s += l + (i < t.length - 1 ? V.gapY : 0);
  }), { rects: n, width: o, height: s };
}
class j0 {
  constructor(t, n, s) {
    this.model = t, this.estimate = wh(t, n), this.sized = I0(t, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const n = yh([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(t) {
    const { lines: n, key: s } = this.choose(t), o = C0(this.sized, n), r = /* @__PURE__ */ new Map();
    return this.sized.forEach((i, a) => {
      const l = o.rects[a];
      r.set(i.id, { ...i.box, x: l.x, y: l.y });
    }), { tables: r, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const ns = /* @__PURE__ */ new Map(), L0 = 64;
function N0(e) {
  const t = JSON.stringify(e), n = ns.get(t);
  if (n) return n;
  const s = F0(e);
  if (ns.size >= L0) {
    const o = ns.keys().next().value;
    o !== void 0 && ns.delete(o);
  }
  return ns.set(t, s), s;
}
function Z0(e) {
  const t = /* @__PURE__ */ new Set(), n = (s) => t.add(cn(s));
  for (const s of e.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of e.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...t].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function D0(e) {
  const t = new ii(e);
  return wh(t, P0(t));
}
function F0(e) {
  const t = D0(e), n = Z0(e), s = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${vt(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const Sn = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, W0 = ["left", "right"], $h = So([Ut().meta({ maxLength: Y.valueText.hard }), qr(), En(), lg()]), li = no(Ut().min(1), $h).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), Mh = Me(W0).optional().describe("left (default) or right, for numbers"), Sh = _o.optional().describe("Type or constraint as the code declares it, drawn under the header"), G0 = Lt({
  id: ie,
  label: Oe.describe("The real column name"),
  sublabel: Sh,
  align: Mh,
  ...ze
}), H0 = Lt({
  id: ie,
  cells: li,
  ...ze
}), B0 = Lt({
  id: ie,
  label: Oe.describe("The real table name"),
  hidden: En().optional(),
  columns: St(G0).max(Sn.columns.hard).meta({ minItems: 1 }),
  rows: St(H0).max(Sn.rows.hard),
  ...ze
}), _h = ds().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), Eh = {
  note: ze.note,
  ref: St(vc).max(Y.refEntries.hard).optional(),
  data: yc.optional()
}, U0 = Lt({
  id: ie,
  cells: li,
  ...Eh,
  change: _h
}), V0 = Lt({
  id: ie,
  label: Oe.describe("The real column name"),
  sublabel: Sh,
  align: Mh,
  ...Eh,
  change: _h
}), q0 = Lt({
  table: he.describe("Id of the table this entry changes"),
  insert: U0.optional().describe("A new row, appended after the last row and marked as added"),
  update: Ut().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: li.optional().describe('With "update": the new values by column id'),
  delete: Ut().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: V0.optional().describe("A new column, appended after the last column and marked as added"),
  fill: $h.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Ut().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), X0 = {
  tables: St(B0).min(1).max(Sn.tables.hard)
}, Y0 = {
  apply: St(q0).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, K0 = Eo("table", X0, Y0);
function Qa(e, t, n) {
  const s = e.get(t)?.type;
  return s === void 0 || s === "table" || n.exists.has(t);
}
function zh(e, t) {
  const n = e.get(t), s = e.createdAt(t);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = e.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function J0(e, t) {
  let n;
  for (const s of t.changes) s.target === e && (n = `${s.kind}:${e}`);
  return n;
}
function tl(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (r, i) => n.changes.some((a) => a.kind === r && a.target === i) ? `${r}:${i ?? ""}` : void 0;
  if (s.type === "row") return o("insert", t);
  if (s.type === "column") return o("addColumn", t);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Oh(e) {
  return {
    initial: () => xh(e),
    lasting: (t, n, s, o) => ai(e, t, n.apply, o, s),
    moment: (t, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (t, n) => Qa(e, t, n),
    gateReason: (t, n) => Qa(e, t, n.lasting) ? void 0 : zh(e, t),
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
      timing: { at: "t0", duration: Et.main }
    })),
    carries: (t, n, s) => n === "mark" ? J0(t, s.cur.lasting) : void 0
  };
}
function ci(e, t, n, s) {
  const o = cn(n), r = typeof n == "string" ? "" : " as text";
  o.length > Y.valueText.hard ? e.error(t, `The value ${s} is ${String(o.length)} characters long${r}; the limit is ${String(Y.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > Y.valueText.recommended && e.warn(t, `The value ${s} is ${String(o.length)} characters long${r}; up to ${String(Y.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function el(e, t, n) {
  for (const [s, o] of Object.entries(n)) ci(e, [...t, s], o, `in ${A(s)}`);
}
function nl(e, t, n, s, o, r) {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, r) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, r);
}
function Q0(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The table id ${A(s.id)} is already used at ${sn(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of e.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${A(s.id)} is already used in this table at ${sn(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of e.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${A(s.id)} is already used in this table at ${sn(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > Sn.tables.recommended && n.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(Sn.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((s, o) => {
    const r = ["tables", o];
    ve(n, r, s), s.columns.forEach((c, h) => ve(n, [...r, "columns", h], c));
    const i = e.tables.get(s.id), a = i?.index === o ? i : void 0, l = s.columns.map((c) => c.id);
    s.rows.forEach((c, h) => {
      const d = [...r, "rows", h];
      ve(n, d, c);
      for (const [u, f] of Object.entries(c.cells)) {
        const p = [...d, "cells", u];
        if (ci(n, p, f, `in ${A(u)}`), l.includes(u)) continue;
        const m = a?.columnById.get(u);
        m && m.addedAt >= 0 ? n.error(p, `The column ${A(u)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${A(u)} in ${A(s.id)}.`, oe(u, l) ?? `Columns of ${A(s.id)}: ${vt(l)}.`);
      }
    }), a && tx(n, r, a);
  });
}
function tx(e, t, n) {
  const s = n.rows.some((r) => r.insertedAt >= 0), o = n.columns.some((r) => r.addedAt >= 0);
  nl(e, [...t, "rows"], n.rows.length, Sn.rows, `rows in ${A(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), nl(e, [...t, "columns"], n.columns.length, Sn.columns, `columns in ${A(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function ex(e, t) {
  return {
    error: (n, s, o) => e.error([...t, ...n], s, o),
    warn: (n, s, o) => e.warn([...t, ...n], s, o)
  };
}
function nx(e, t, n, s, o, r) {
  const i = ["steps", n];
  ai(e, s.lasting, t.apply, n, null, ex(r, i)), (t.apply ?? []).forEach((a, l) => {
    const c = [...i, "apply", l];
    a.insert && (ve(r, [...c, "insert"], a.insert), el(r, [...c, "insert", "cells"], a.insert.cells)), a.addColumn && ve(r, [...c, "addColumn"], a.addColumn), a.cells && el(r, [...c, "cells"], a.cells), a.fill !== void 0 && ci(r, [...c, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const l of Object.keys(t[a] ?? {})) {
      const c = e.get(l);
      if (!c || c.type === "table" || o.lasting.exists.has(l)) continue;
      const h = e.createdAt(l);
      r.error([...i, a, l], `${A(l)} does not exist at this step: ${zh(e, l)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, l] of Object.entries(t.mark ?? {})) {
    const c = e.get(a);
    if (!c || l === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(c.table);
    c.type === "row" && c.row !== null && h?.deleted.has(c.row) && r.error([...i, "mark", a], `${A(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), c.type === "column" && c.column !== null && h?.removed.has(c.column) && r.error([...i, "mark", a], `${A(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function sx(e, t) {
  e.tables.forEach((n, s) => {
    n.columns.length === 0 && t.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, r) => {
      o.insert?.change !== void 0 && t.error(["steps", s, "apply", r, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", s, "apply", r, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function ox(e, t, n) {
  const s = n.sink;
  sx(e, s);
  const o = new ii(t);
  if (Q0(o, t, s), Ft(s, ["title"], t.title, Y.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, Y.summary, "The summary"), To(s, t.steps.length, n.inDeck), s.errors.length > 0) return;
  const r = new fn(o.index, t.steps, Oh(o)), i = r.refs(s);
  t.steps.forEach((a, l) => {
    i.checkCommon(l, a), nx(o, a, l, r.state(l - 1), r.state(l), s);
  });
}
function go(e, t) {
  const n = e.lasting.tables.get(t.table)?.values;
  return n?.has(t.id) ? n.get(t.id) : void 0;
}
function bo(e, t) {
  const n = e.lasting.tables.get(t.table);
  return t.row !== null && n?.deleted.has(t.row) === !0 || t.column !== null && n?.removed.has(t.column) === !0;
}
function vo(e, t) {
  if (bo(e, t)) return "removed";
  const n = e.objects.get(t.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = t.containers;
  return e.objects.get(s ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function qs(e) {
  return e === "removed" ? 1 : 0;
}
function rx(e, t, n, s, o, r) {
  if (!t) return 0;
  if (e) return 1;
  const i = ne(n === void 0 ? void 0 : s.byId.get(n), o);
  return r === "reduced" ? i > 0 ? 1 : 0 : be(i);
}
function ix(e, t, n, s, o, r) {
  const i = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = (m) => ne(m === void 0 ? void 0 : o.byId.get(m), i), h = t.objectFrames(n, i, o, r, (m) => c(tl(e, m, l.lasting))), d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = kn(i, r);
  for (const m of e.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const R = a.lasting.exists.has(m.id), G = l.lasting.exists.has(m.id);
      (m.type === "row" ? d : u).set(m.id, rx(R, G, tl(e, m.id, l.lasting), o, i, r));
      continue;
    }
    if (m.type !== "cell" || !l.lasting.exists.has(m.id)) continue;
    const g = go(l, m), b = l.moment.updates.get(m.id), y = [];
    let k = 1;
    if (b) {
      const R = c(`update:${m.id}`);
      if (b.previous) {
        const G = pt(2 * R), N = pt(2 * R - 1);
        k = N, r === "reduced" ? (G < 1 && y.push({ value: b.previous.value, beside: g, place: 0, opacity: 1 - G, struck: 0, leaving: !1 }), N > 0 && y.push({ value: b.previous.value, beside: g, place: 1, opacity: N, struck: 1, leaving: !1 })) : y.push({ value: b.previous.value, beside: g, place: be(G), opacity: 1, struck: G, leaving: !1 });
      } else
        k = R;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && y.unshift({ value: v.previous.value, beside: go(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const w = h.get(m.id), M = bo(a, m), O = bo(l, m), S = vo(a, m), T = vo(l, m);
    let _ = 1;
    if (M !== O) {
      const [R, G] = m.containers;
      _ = c(l.lasting.changes.some((N) => N.kind === "delete" && N.target === R) ? `delete:${R ?? ""}` : `removeColumn:${G ?? ""}`);
    } else if (S !== T) {
      const R = h.get(m.id)?.mark, G = h.get(m.containers[0] ?? "")?.mark, N = h.get(m.containers[1] ?? "")?.mark;
      _ = R && R.from !== R.to ? R.p : G && G.from !== G.to ? G.p : N && N.from !== N.to ? N.p : 1;
    }
    const P = At(M ? 1 : 0, O ? 1 : 0, M !== O ? _ : 1);
    f.set(m.id, {
      id: m.id,
      value: g,
      valueIn: k,
      olds: y,
      struck: S === T ? qs(T) : At(qs(S), qs(T), _),
      own: w?.mark ?? fe(null, null, 1),
      ownShare: 1 - P
    });
  }
  return {
    common: t.commonFrame(n, i, o, r),
    loops: r === "full" && l.pulse.length > 0,
    step: n,
    t: i,
    motion: r,
    objects: h,
    rows: d,
    columns: u,
    cells: f
  };
}
function sl(e, t, n, s, o, r) {
  const i = t.state(n), a = t.settled(n, s, o, r), l = r ? kn(s, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  for (const u of e.index.objects.values()) {
    const f = i.lasting.exists.has(u.id);
    if (u.type === "row" ? c.set(u.id, f ? 1 : 0) : u.type === "column" && h.set(u.id, f ? 1 : 0), u.type !== "cell" || !f) continue;
    const p = i.moment.updates.get(u.id), m = i.objects.get(u.id)?.mark ?? null, g = bo(i, u);
    d.set(u.id, {
      id: u.id,
      value: go(i, u),
      valueIn: 1,
      olds: p?.previous && l > 0 ? [{ value: p.previous.value, beside: go(i, u), place: 1, opacity: l, struck: 1, leaving: !0 }] : [],
      struck: qs(vo(i, u)),
      own: fe(m, m, 1),
      ownShare: g ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: c, columns: h, cells: d };
}
function Th(e, t) {
  return e.rows.filter((n) => t.lasting.exists.has(n.global));
}
function Ah(e, t) {
  return e.columns.filter((n) => t.lasting.exists.has(n.global));
}
function ax(e, t, n) {
  return Th(e, t).findIndex((s) => s.id === n) + 1;
}
function lx(e, t, n) {
  const s = e.get(t);
  if (!s) return t;
  const o = n.objects.get(t)?.label ?? null;
  if (s.type === "table" || s.type === "column") return o ?? t;
  const r = e.tables.get(s.table), i = n.objects.get(s.table)?.label ?? s.table;
  if (!r || s.row === null) return t;
  const a = `${i} row ${String(ax(r, n, s.row))}`;
  if (s.type === "row") return a;
  const l = n.objects.get(`${s.table}.${s.column ?? ""}`)?.label ?? s.column ?? "";
  return `${a}, ${l}`;
}
function hi(e, t) {
  const n = e.tables.get(t.table), s = t.type === "table" ? n?.def : t.type === "column" ? n?.columnById.get(t.column ?? "")?.def : t.type === "row" ? n?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Ph(e, t, n) {
  const s = e.lasting.tables.get(t)?.values;
  return s?.has(n) ? { value: s.get(n) } : null;
}
function cx(e, t, n, s) {
  const o = e.tables.get(t.id);
  if (!o) return;
  const r = Ah(o, s), i = Th(o, s), a = s.lasting.tables.get(o.id), l = [
    ...r.filter((u) => n.drawn.has(u.global)).map((u) => ({ role: "contains", id: u.global, label: n.label(u.global) })),
    ...i.filter((u) => n.drawn.has(u.global)).map((u) => ({ role: "contains", id: u.global, label: n.label(u.global) }))
  ], c = [`It has ${vn(r.length, "column")} and ${vn(i.length, "row")} at this step.`];
  r.length > 0 && c.push(`Columns: ${r.map((u) => n.label(u.global)).join(", ")}.`);
  const h = i.filter((u) => a?.deleted.has(u.id)).length, d = r.filter((u) => a?.removed.has(u.id)).length;
  return h > 0 && c.push(`${vn(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), d > 0 && c.push(`${vn(d, "column")} of them ${d === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...hi(e, t), told: ["contains"], relations: l, sentences: c };
}
function hx(e, t, n) {
  const s = t.table;
  return {
    type: "column",
    noun: "Column",
    ...hi(e, t),
    where: [`in table ${A(n.label(s))}`],
    told: ["column-of"],
    relations: n.drawn.has(s) ? [{ role: "column-of", id: s, label: n.label(s) }] : []
  };
}
function ux(e, t, n, s) {
  const o = e.tables.get(t.table);
  if (!o || t.row === null) return;
  const r = {}, i = [];
  for (const l of Ah(o, s)) {
    const c = Ph(s, o.id, nn(o.id, t.row, l.id));
    c && (r[l.id] = c.value, i.push(`${n.label(l.global)} = ${cn(c.value)}`));
  }
  const a = i.length > 0 ? [`Cells: ${i.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...hi(e, t),
    extra: { cells: r },
    where: [`in table ${A(n.label(t.table))}`],
    told: ["row-of"],
    relations: n.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: n.label(t.table) }] : [],
    sentences: a
  };
}
function dx(e, t, n) {
  const [s, o] = e.containers;
  if (s === void 0 || o === void 0) return;
  const r = Ph(n, e.table, e.id), i = n.moment.updates.get(e.id), a = {};
  r && (a.value = r.value);
  const l = [r ? `Value: ${cn(r.value)}.` : "It is empty: the row has no value in this column."];
  i?.previous ? (a.previous = i.previous.value, l.push(`Updated at this step from ${cn(i.previous.value)}; the old value is drawn struck through next to the new one.`)) : i && l.push("It got its first value at this step.");
  const c = [];
  return t.drawn.has(s) && c.push({ role: "cell-of", id: s, label: t.label(s) }), t.drawn.has(o) && c.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${A(t.label(s))} and column ${A(t.label(o))} of table ${A(t.label(e.table))}`],
    told: ["cell-of"],
    mark: vo(n, e),
    relations: c,
    sentences: l
  };
}
function fx(e, t) {
  const n = [];
  for (const s of e.tables.values())
    if (t.has(s.id)) {
      n.push(s.id);
      for (const o of s.columns) t.has(o.global) && n.push(o.global);
      for (const o of s.rows) t.has(o.global) && n.push(o.global);
    }
  return n;
}
function px(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => fx(t, n),
    label: (n, s) => lx(t, n, s),
    facts: (n, s) => {
      const o = t.get(n), r = s.state;
      switch (o?.type) {
        case "table":
          return cx(t, o, s, r);
        case "column":
          return hx(t, o, s);
        case "row":
          return ux(t, o, s, r);
        case "cell":
          return dx(o, s, r);
        default:
          return;
      }
    }
  };
}
const Ye = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, mx = 6, Yo = 4, js = 8;
function Ro(e, t) {
  return new we(e, t, Fe, (n, s) => ({ element: ln(n, s), dots: [] }));
}
function yo(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function Io(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class ol {
  constructor(t, n, s) {
    this.env = s, this.root = z(t, "g", {}, n), this.text = z(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = z(t, "line", { class: "rv-strike" }, this.root);
  }
  env;
  root;
  text;
  strike;
  value = void 0;
  shown = "";
  width = 0;
  draw(t, n, s, o, r, i) {
    if (t === void 0 || r <= 0) {
      q(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = cn(t), this.text.textContent = this.shown, C(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Tr(t))), C(this.text, "x", n), C(this.text, "y", s + gs(Tr(t).size)), C(this.text, "text-anchor", o), C(this.text, "style", t === null || yo(i) === null ? null : `fill: ${yo(i) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    C(this.strike, "x1", a - 1), C(this.strike, "x2", a + this.width + 1), C(this.strike, "y1", s + 0.5), C(this.strike, "y2", s + 0.5), q(this.strike, this.width > 0 ? i : 0), q(this.root, r);
  }
}
class gx {
  constructor(t, n, s, o, r, i, a) {
    this.doc = t, this.id = o, this.rect = r, this.align = i, this.env = a, this.root = z(t, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = z(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const l = Pt(r, -2), c = Vt(l.x, l.y, l.width, l.height, Ye.radius);
    this.outlines = [0, 1].map(() => ({ el: z(t, "path", { class: "rv-table-cellmark", d: c }, this.root), mark: void 0 })), this.oldLayer = z(t, "g", {}, this.root), this.value = new ol(t, this.root, a), this.glyph = Ro(t, this.root);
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
    return this.align === "right" ? this.rect.x + this.rect.width - V.padX : this.rect.x + V.padX;
  }
  sideX(t) {
    const n = t > 0 ? t + V.oldGap : 0;
    return this.align === "right" ? this.alignedX() - n : this.alignedX() + n;
  }
  draw(t, n) {
    const s = t && n ? t.visible * ke(t) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !t || !n || s <= 0) return;
    const o = this.align === "right" ? "end" : "start", r = this.rect.y + this.rect.height / 2, i = this.alignedX();
    this.value.draw(n.value, i, r, o, n.valueIn, n.struck);
    const a = (u) => u === void 0 ? 0 : cs(u, this.env.measure), l = (u, f) => o === "end" ? [u - f, u] : [u, u + f], c = n.olds.map((u) => ({ piece: u, at: At(i, this.sideX(a(u.beside)), u.place), width: mo(u.value, this.env.measure) })), h = [
      { extent: l(i, n.value === void 0 ? 0 : mo(n.value, this.env.measure)), opacity: n.valueIn },
      ...c.filter((u) => !u.piece.leaving).map((u) => ({ extent: l(u.at, u.width), opacity: u.piece.opacity }))
    ];
    for (; this.olds.length < c.length; ) this.olds.push(new ol(this.doc, this.oldLayer, this.env));
    this.olds.forEach((u, f) => {
      const p = c[f];
      if (!p) {
        u.draw(void 0, 0, 0, o, 0, 0);
        return;
      }
      let m = p.piece.opacity;
      if (p.piece.leaving) {
        const g = l(p.at, p.width);
        for (const b of h) {
          if (b.opacity <= 0 || b.extent[1] <= b.extent[0]) continue;
          const y = Math.max(g[0] - b.extent[1], b.extent[0] - g[1], 0);
          m *= Math.max(0, 1 - Ye.giveWay * b.opacity * (1 - Math.min(1, y / V.oldGap)));
        }
      }
      u.draw(p.piece.value, p.at, r, o, m, Math.max(p.piece.struck, n.struck));
    }), jt(n.own).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", Io("rv-table-cellmark", u))), q(m.el, u === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Ye.inset, y: this.rect.y + this.rect.height - Ye.inset, scale: Ye.glyphScale }, 0), q(this.glyph.group, n.ownShare);
    const d = Pt(this.rect, -2);
    this.rings.draw(t.pulses, (u) => ({ d: Vt(d.x - u, d.y - u, d.width + 2 * u, d.height + 2 * u, Ye.radius + u) }));
  }
}
class bx {
  constructor(t, n, s, o, r, i) {
    this.id = o, this.table = r, this.box = i, this.root = z(t, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = z(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const a = r.x + V.gutter / 2, l = r.y + i.y;
    this.bars = [0, 1].map(() => ({ el: z(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: l + 1, y2: l + V.row - 1 }, this.root), mark: void 0 })), this.glyph = Ro(t, this.root);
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
    return { x: this.table.x, y: this.table.y + this.box.y, width: t, height: V.row };
  }
  draw(t, n) {
    const s = t ? t.visible * ke(t) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !t || s <= 0) return;
    jt(t.mark).forEach(([r, i], a) => {
      const l = this.bars[a];
      l && (l.mark !== r && (l.mark = r, C(l.el, "class", Io("rv-table-bar", r))), q(l.el, r === null ? 0 : i));
    }), this.glyph.draw(t.mark, { x: this.table.x + V.gutter / 2, y: this.table.y + this.box.y + V.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(t.pulses, (r) => ({ d: Vt(o.x - r, o.y - r, o.width + 2 * r, o.height + 2 * r, 4 + r) }));
  }
}
class vx {
  constructor(t, n, s, o, r, i, a) {
    this.id = o, this.table = r, this.box = i, this.root = z(t, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = z(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const l = r.y + V.title + V.barTop, c = r.x + i.x + 4, h = r.x + i.x + i.width - 4;
    this.bars = [0, 1].map(() => ({ el: z(t, "line", { class: "rv-table-bar", x1: c, x2: h, y1: l, y2: l }, this.root), mark: void 0 })), this.glyph = Ro(t, this.root), this.labels = [0, 1].map(() => new Jt(t, this.root, "rv-table-col", bt.column, a.measure)), this.subs = [0, 1].map(() => new Jt(t, this.root, "rv-table-sub rv-mono", bt.sub, a.measure));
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
    const n = t + V.markGap + V.markSize / 2;
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + bt.column.line / 2 };
  }
  textX() {
    return this.box.align === "right" ? this.table.x + this.box.x + this.box.width - V.padX : this.table.x + this.box.x + V.padX;
  }
  rect(t) {
    return { x: this.table.x + this.box.x, y: this.table.y + V.title, width: this.box.width, height: t - (this.table.y + V.title) };
  }
  draw(t, n) {
    const s = t ? t.visible * ke(t) : 0;
    if (q(this.root, s), q(this.ringRoot, s), !t || s <= 0) return;
    const o = this.box.align === "right" ? "end" : "start", r = re(t.mark, "removed");
    jt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: bt.column.line }), h.opacity(l), h.strike(r), h.fill(yo(r)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), jt(t.sublabel).forEach(([a, l], c) => {
      const h = this.subs[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: bt.sub.line }), h.opacity(l), c === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), jt(t.mark).forEach(([a, l], c) => {
      const h = this.bars[c];
      h && (h.mark !== a && (h.mark = a, C(h.el, "class", Io("rv-table-bar", a))), q(h.el, a === null ? 0 : l));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: V.markScale }, 0);
    const i = this.rect(n);
    this.rings.draw(t.pulses, (a) => ({ d: Vt(i.x - a, i.y - a, i.width + 2 * a, i.height + 2 * a, 4 + a) }));
  }
}
class yx {
  constructor(t, n, s, o, r) {
    this.id = s, this.box = o, this.back = z(t, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Ge(t, z(t, "g", {}, this.back)), this.fill = z(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = z(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = z(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = z(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => z(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = z(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: z(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Jt(t, this.front, "rv-table-title", bt.title, r.measure)), this.glyph = Ro(t, this.front), this.badge = new Vn(t, this.front, r);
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
    return { x: this.box.x + V.titlePadX, y: this.box.y, width: Math.max(1, this.titleWidth), height: V.title };
  }
  draw(t, n, s, o) {
    const r = t ? t.visible * ke(t) : 0;
    if (q(this.back, r), q(this.front, r), !t || r <= 0) return;
    const { x: i, y: a } = this.box, l = V.radius, c = Vt(i, a, n, s, l);
    C(this.fill, "d", c);
    const h = V.title;
    C(this.titleBar, "d", `M${$(i + l)} ${$(a)}H${$(i + n - l)}A${l} ${l} 0 0 1 ${$(i + n)} ${$(a + l)}V${$(a + h)}H${$(i)}V${$(a + l)}A${l} ${l} 0 0 1 ${$(i + l)} ${$(a)}Z`);
    for (const [u, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      C(u, "x1", i), C(u, "x2", i + n), C(u, "y1", f), C(u, "y2", f);
    this.rules.forEach((u, f) => {
      const p = this.box.rows[f + 1];
      p && (C(u, "x1", i + 1), C(u, "x2", i + n - 1), C(u, "y1", a + p.y), C(u, "y2", a + p.y), q(u, o[f + 1] ?? 0));
    }), jt(t.mark).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", Io("rv-outline", u))), C(m.el, "d", c), q(m.el, f));
    });
    const d = re(t.mark, "removed");
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      m && (m.set(u, { x: i + V.titlePadX, y: a + (h - bt.title.line) / 2, anchor: "start", width: 1e5, line: bt.title.line }), m.opacity(f), m.strike(d), m.fill(yo(d)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(t.mark, { x: i + V.titlePadX + this.titleWidth + V.markGap + V.markSize / 2, y: a + h / 2, scale: V.markScale }, 0), this.badge.draw(t.badge, { x: i + n - V.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (u) => ({ d: Vt(i - u, a - u, n + 2 * u, s + 2 * u, l + u) }));
  }
}
function Ko(e, t, n) {
  let s = V.gutter;
  for (const i of e.columns) s += i.width * n(i.global);
  s += V.right;
  const o = e.rows.map((i) => t(i.global)), r = e.rowsTop + o.reduce((i, a) => i + a * V.row, 0) + V.bottom;
  return { width: Math.max(e.titleNeed, s), height: r, shares: o };
}
class wx {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.sizes = new j0(t.model, t.states.map((r) => r.lasting), n.measure), this.layout = this.sizes.layout(Ja(n.aspect)), this.element = z(s, "g", { class: "rv-scene rv-table-scene" });
    const o = z(s, "defs", {}, this.element);
    this.world = z(s, "g", { class: "rv-world" }, this.element), this.content = z(s, "g", { class: "rv-content" }, this.world);
    for (const [r, i] of this.layout.tables) {
      if (!this.model.tables.get(r)) continue;
      const l = new yx(s, this.content, r, i, n), c = `${n.idPrefix}-table-${String(this.parts.size)}`, h = z(s, "clipPath", { id: c }, o), d = z(s, "path", {}, h), u = z(s, "g", { "clip-path": `url(#${c})` }, this.content), f = z(s, "g", {}, u), p = z(s, "g", {}, u), m = z(s, "g", {}, u), g = z(s, "g", {}, this.content);
      this.content.appendChild(l.front);
      const b = [];
      for (const y of i.rows)
        for (const k of i.columns)
          b.push(new gx(s, f, g, `${y.global}.${k.id}`, { x: i.x + k.x, y: i.y + y.y, width: k.width, height: V.row }, k.align, n));
      this.parts.set(r, {
        box: i,
        frame: l,
        clip: d,
        columns: i.columns.map((y) => new vx(s, m, g, y.global, i, y, n)),
        rows: i.rows.map((y) => new bx(s, p, g, y.global, i, y)),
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
    return this.sizes.choose(Ja(t)).key === this.layout.key;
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
    const o = s.box, r = n.column === null ? void 0 : o.columns.find((a) => a.id === n.column), i = n.row === null ? void 0 : o.rows.find((a) => a.id === n.row);
    switch (n.type) {
      case "table":
        return this.fullRect(o);
      case "column":
        return r ? { x: o.x + r.x, y: o.y + V.title, width: r.width, height: o.height - V.title } : void 0;
      case "row":
        return i ? { x: o.x, y: o.y + i.y, width: o.width, height: V.row } : void 0;
      case "cell":
        return r && i ? { x: o.x + r.x, y: o.y + i.y, width: r.width, height: V.row } : void 0;
    }
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = t.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: Pt(ye(s), mx), scale: 1 };
  }
  extentAt(t, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return Ko(t, s, s);
  }
  titleWidthOf(t, n) {
    const s = n.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(s, bt.title);
  }
  columnLabelRect(t, n, s, o) {
    const r = s.objects.get(t.id), i = o ? r?.sublabel ?? null : r?.label ?? null;
    if (i === null) return null;
    const a = this.env.measure.width(i, o ? bt.sub : bt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? bt.sub.line : bt.column.line };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const r = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + V.titlePadX - Yo, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, r)) + 2 * Yo, height: V.title - 8 };
    if (s.type === "column") {
      const i = o.columns.find((l) => l.id === t), a = i ? this.columnLabelRect(i, o.box, r, !1) : null;
      return a ? Pt(a, Yo) : this.partRect(t);
    }
    if (s.type === "row") {
      const i = o.box.rows.find((a) => a.global === t);
      return i ? { x: o.box.x, y: o.box.y + i.y, width: this.extentAt(o.box, r).width, height: V.row } : void 0;
    }
    return this.partRect(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], r = [], i = (l, c) => o.push({ x: l - js, y: c - js, width: 2 * js, height: 2 * js });
    for (const [l, c] of this.parts) {
      if (!s.drawn.has(l)) continue;
      const h = c.box, d = this.extentAt(h, s), u = s.objects.get(l), f = this.titleWidthOf(l, s);
      if (o.push({ x: h.x + V.titlePadX - 2, y: h.y + 6, width: f + 4, height: V.title - 12 }), u?.mark && i(h.x + V.titlePadX + f + V.markGap + V.markSize / 2, h.y + V.title / 2), u?.badge) {
        const k = xe(u.badge, this.env.measure);
        o.push({ x: h.x + d.width - V.badgeInset + 8 - k, y: h.y + V.title / 2 - 10, width: k, height: 20 });
      }
      const p = h.x, m = h.y, g = p + d.width, b = m + d.height;
      r.push([
        { x: p, y: m },
        { x: g, y: m },
        { x: g, y: b },
        { x: p, y: b },
        { x: p, y: m }
      ]);
      const y = [m + V.title, m + h.rowsTop, ...h.rows.filter((k) => s.lasting.exists.has(k.global)).map((k) => m + k.y + V.row)];
      for (const k of y) k < b && r.push([{ x: p, y: k }, { x: g, y: k }]);
      for (const k of h.columns) s.lasting.exists.has(k.global) && r.push([{ x: p + k.x + k.width, y: m + V.title }, { x: p + k.x + k.width, y: b }]);
      for (const k of c.columns) {
        if (!s.drawn.has(k.id)) continue;
        for (const w of [!1, !0]) {
          const M = this.columnLabelRect(k, h, s, w);
          M && o.push(Pt(M, 2));
        }
        const v = this.columnLabelRect(k, h, s, !1);
        if (s.objects.get(k.id)?.mark) {
          const w = k.glyphAt(v?.width ?? 0);
          i(w.x, w.y);
        }
      }
      for (const k of c.rows)
        s.drawn.has(k.id) && s.objects.get(k.id)?.mark && i(h.x + V.gutter / 2, h.y + k.box.y + V.row / 2);
      for (const k of c.cells) {
        if (!s.drawn.has(k.id)) continue;
        const v = s.lasting.tables.get(l)?.values, w = v?.has(k.id) ? v.get(k.id) : void 0, M = w === void 0 ? 0 : cs(w, this.env.measure), O = s.moment.updates.get(k.id), S = O?.previous ? mo(O.previous.value, this.env.measure) : 0, T = M + (S > 0 ? S + (M > 0 ? V.oldGap : 0) : 0);
        if (T > 0) {
          const _ = k.align === "right" ? k.alignedX() - T : k.alignedX();
          o.push({ x: _ - 2, y: k.rect.y + k.rect.height / 2 - bt.value.line / 2, width: T + 4, height: bt.value.line });
        }
        s.objects.get(k.id)?.mark && i(k.rect.x + Ye.inset, k.rect.y + k.rect.height - Ye.inset);
      }
    }
    const a = { rects: o, lines: r };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, n) {
    for (const [s, o] of this.parts) {
      const r = o.box, i = Ko(r, (l) => t.rows.get(l) ?? 0, (l) => t.columns.get(l) ?? 0);
      o.frame.draw(t.objects.get(s), i.width, i.height, i.shares), C(o.clip, "d", Vt(r.x, r.y, i.width, i.height, V.radius));
      const a = r.y + i.height - V.bottom;
      for (const l of o.columns) l.draw(t.objects.get(l.id), a);
      for (const l of o.rows) l.draw(t.objects.get(l.id), i.width);
      for (const l of o.cells) l.draw(t.objects.get(l.id), t.cells.get(l.id));
    }
  }
  shapes(t) {
    const n = this.state(t.step), s = t.frame, o = [];
    for (const [r, i] of this.parts) {
      if (!n.drawn.has(r)) continue;
      const a = i.box, l = s ? Ko(a, (d) => s.rows.get(d) ?? 0, (d) => s.columns.get(d) ?? 0) : this.extentAt(a, n);
      o.push({ id: r, form: "body", rect: { x: a.x, y: a.y, width: l.width, height: l.height }, radius: V.radius });
      const c = a.y + V.title, h = a.y + l.height - V.bottom;
      for (const d of a.columns) n.drawn.has(d.global) && o.push({ id: d.global, form: "inset", rect: { x: a.x + d.x, y: c, width: d.width, height: Math.max(0, h - c) } });
      for (const d of a.rows) n.drawn.has(d.global) && o.push({ id: d.global, form: "inset", rect: { x: a.x, y: a.y + d.y, width: l.width, height: V.row } });
      for (const d of a.rows)
        for (const u of a.columns) {
          const f = nn(r, d.id, u.id);
          n.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + u.x, y: a.y + d.y, width: u.width, height: V.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class xx {
  constructor(t) {
    this.scene = t, this.model = new ii(t), this.machine = new fn(this.model.index, t.steps, Oh(this.model)), this.selection = px(this);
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
    return t < 0 ? sl(this.model, this.machine, -1, 0, o, !1) : ix(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return sl(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new wx(this, t);
  }
}
function _n(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function kx(e) {
  return _n({ ...e, align: e.align ?? "left" });
}
function $x(e) {
  const { change: t, ...n } = e;
  return _n({ ...n, align: e.align ?? "left" });
}
function Mx(e) {
  const { columns: t, rows: n, ...s } = e;
  return { ..._n({ ...s }), columns: t.map(kx), rows: n.map((o) => _n({ ...o, cells: { ...o.cells } })) };
}
function Sx(e) {
  const { addColumn: t, insert: n, cells: s, ...o } = e, r = _n({ ...o });
  if (n) {
    const { change: i, ...a } = n;
    r.insert = _n({ ...a, cells: { ...a.cells } });
  }
  return s && (r.cells = { ...s }), t && (r.addColumn = $x(t)), r;
}
function _x(e) {
  const { apply: t, ...n } = e, s = _n({ ...n });
  return t && (s.apply = t.map(Sx)), s;
}
function Ex(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(Mx),
    steps: e.steps.map(_x)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const zx = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(bt.title.size)}px; font-weight: ${String(bt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(bt.column.size)}px; font-weight: ${String(bt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(bt.sub.size)}px; font-weight: ${String(bt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(bt.value.size)}px; font-weight: ${String(bt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Ox = Oo({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: K0,
  css: zx,
  normalise: Ex,
  check: (e, t, n) => {
    ox(e, t, n);
  },
  size: (e) => N0(e),
  engine: (e) => new xx(e)
}), Tx = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: yy,
  pipeline: x0,
  sequence: $w,
  table: Ox
}, Symbol.toStringTag, { value: "Module" })), wo = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function rl(e) {
  const t = wo.indexOf(e);
  return t < 0 ? wo.length : t;
}
const vs = new Map(
  Object.values(Tx).sort((e, t) => rl(e.name) - rl(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), An = "http://www.w3.org/2000/svg";
class Ax {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Ir();
  get stepCount() {
    return this.scene.steps.length;
  }
  seeds(t) {
    const n = this.scene.steps[t];
    if (!n) throw new RangeError(`No step ${String(t)} in this scene.`);
    return n.title !== void 0 ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: Et.short } }] : [];
  }
  base(t) {
    const n = { kind: "all" };
    return { common: { titles: t, callouts: [], camera: { from: n, to: n, p: 1, fade: 1 }, sceneFade: 1 }, label: fe(this.scene.title, this.scene.title, 1) };
  }
  frame(t, n, s, o) {
    if (t < 0) return this.base([]);
    const r = [], i = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = kn(n, o);
    i !== void 0 && a > 0 && r.push({ key: `title:${String(t - 1)}`, step: t - 1, text: i, opacity: a });
    const l = this.scene.steps[t]?.title, c = ne(s.byId.get("title"), n);
    return l !== void 0 && c > 0 && r.push({ key: `title:${String(t)}`, step: t, text: l, opacity: c }), this.base(r);
  }
  leaving(t, n, s) {
    const o = this.scene.steps[t]?.title, r = kn(n, s);
    return this.base(o !== void 0 && r > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: r }] : []);
  }
  createView(t) {
    return new Px(this.scene, t);
  }
}
const Pn = { x: 0, y: 0, width: 420, height: 160 };
class Px {
  element;
  world;
  content;
  constructor(t, n) {
    const s = n.document;
    this.element = s.createElementNS(An, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(An, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(An, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(An, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Pn.width)), o.setAttribute("height", String(Pn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const r = s.createElementNS(An, "text");
    r.setAttribute("x", String(Pn.width / 2)), r.setAttribute("y", "70"), r.setAttribute("class", "rv-placeholder-title"), r.textContent = t.title, this.content.appendChild(r);
    const i = s.createElementNS(An, "text");
    i.setAttribute("x", String(Pn.width / 2)), i.setAttribute("y", "100"), i.setAttribute("class", "rv-placeholder-note"), i.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(i);
  }
  bounds() {
    return { rect: { ...Pn }, scale: 1 };
  }
  anchor() {
  }
  obstacles() {
    return { rects: [{ ...Pn }], lines: [] };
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
const Rx = { drawn: vs, named: wo };
function Rh(e) {
  return Yg(e, Rx);
}
function Ix(e) {
  const t = vs.get(e.template);
  return t ? t.engine(e) : new Ax(e);
}
function ui(e) {
  return new Kg(e, Ix);
}
function Ih(e) {
  const t = Rh(e);
  if (!t.ok) throw new Rr(t.issues, t.warnings);
  return ui(t.value);
}
function z1(e) {
  const t = Ih(e);
  return t.flat.map((n) => t.stepInfo(n.index));
}
const Cx = `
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
  font-family: ${mr};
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
.rv-root text { font-family: ${mr}; font-kerning: normal; }
.rv-root .rv-mono { font-family: ${Pc}; }
.rv-root .rv-body { fill: var(--rv-surface); }
.rv-root .rv-open-body { fill: var(--rv-open-fill); }
.rv-root .rv-hatch-line { stroke: var(--rv-hatch); stroke-width: 2.2; }
.rv-root .rv-frame-prefix { fill: var(--rv-text-2); font-size: ${I.frameTitle.size}px; font-weight: ${I.frameTitle.weight}; }
.rv-root .rv-stub-name { fill: var(--rv-text); font-size: ${I.stubName.size}px; font-weight: ${I.stubName.weight}; }
.rv-root .rv-group-fill { stroke: none; }
.rv-root .rv-group-outline { fill: none; }
.rv-root .rv-outline { fill: none; stroke: var(--rv-line); stroke-width: 1.35; stroke-linejoin: round; }
.rv-root .rv-outline.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2.1; }
.rv-root .rv-outline.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2.1; stroke-dasharray: 6 4; }
.rv-root .rv-outline.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.6; stroke-dasharray: 5 4; }
.rv-root .rv-detail { fill: none; stroke: var(--rv-line); stroke-width: 1.2; opacity: 0.55; }
.rv-root .rv-kind { fill: none; stroke: var(--rv-text-2); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-kind .rv-solid { fill: var(--rv-text-2); stroke: none; }
.rv-root .rv-label { fill: var(--rv-text); font-size: ${I.label.size}px; font-weight: ${I.label.weight}; }
.rv-root .rv-sublabel { fill: var(--rv-text-2); font-size: ${I.sublabel.size}px; font-weight: ${I.sublabel.weight}; }
.rv-root .rv-sublabel.rv-mono { font-size: ${I.sublabelMono.size}px; }
.rv-root .rv-strike { stroke: var(--rv-mid); stroke-width: 1.3; }
.rv-root .rv-group-frame { fill: var(--rv-frame-fill); stroke: var(--rv-frame-line); stroke-width: 1.1; }
.rv-root .rv-group-frame.rv-m-added { stroke: var(--rv-accent-line); stroke-width: 2; }
.rv-root .rv-group-frame.rv-m-changed { stroke: var(--rv-accent-line); stroke-width: 2; stroke-dasharray: 6 4; }
.rv-root .rv-group-frame.rv-m-removed { stroke: var(--rv-mid); stroke-width: 1.5; stroke-dasharray: 5 4; }
.rv-root .rv-group-label { fill: var(--rv-text-2); font-size: ${I.groupLabel.size}px; font-weight: ${I.groupLabel.weight}; }
.rv-root .rv-edge-line { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; }
.rv-root .rv-edge-line.rv-s-async { stroke-dasharray: 7 5; }
.rv-root .rv-edge-line.rv-s-data { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-edge-line.rv-m-added, .rv-root .rv-edge-line.rv-m-changed { stroke: var(--rv-accent-line); }
.rv-root .rv-edge-line.rv-m-removed { stroke: var(--rv-mid); }
.rv-root .rv-arrow { fill: var(--rv-edge); }
.rv-root .rv-arrow.rv-m-added, .rv-root .rv-arrow.rv-m-changed { fill: var(--rv-accent-line); }
.rv-root .rv-arrow.rv-m-removed { fill: var(--rv-mid); }
.rv-root .rv-edge-label { fill: var(--rv-text-2); font-size: ${I.edgeLabel.size}px; font-weight: ${I.edgeLabel.weight}; }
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
.rv-root .rv-badge-text { fill: var(--rv-text); font-size: ${I.badge.size}px; font-weight: ${I.badge.weight}; }
.rv-root .rv-frame-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-title-text { fill: var(--rv-text); font-size: ${I.title.size}px; font-weight: ${I.title.weight}; }
.rv-root .rv-title-rule { fill: var(--rv-frame-line); }
.rv-root .rv-note-box { fill: var(--rv-note-bg); }
.rv-root .rv-note-text { fill: var(--rv-note-text); font-size: ${I.callout.size}px; font-weight: ${I.callout.weight}; }
.rv-root .rv-note-leader { stroke: var(--rv-note-bg); stroke-width: 1.4; fill: none; }
.rv-root .rv-note-dot { fill: var(--rv-note-bg); stroke: var(--rv-bg); stroke-width: 1.5; }
.rv-root .rv-placeholder-box { fill: var(--rv-surface); stroke: var(--rv-frame-line); stroke-width: 1.2; stroke-dasharray: 5 4; }
.rv-root .rv-placeholder-title { fill: var(--rv-text); font-size: 16px; font-weight: 600; text-anchor: middle; }
.rv-root .rv-placeholder-note { fill: var(--rv-text-2); font-size: 12px; text-anchor: middle; }
`;
function jx(e) {
  return Cx.replace(/PREFIX/g, e);
}
const Ch = {
  maxScale: ct.maxScale,
  pad: ct.pad
};
function jh(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function hs(e, t) {
  const n = e.rect, s = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), r = s / Math.max(1, n.width), i = o / Math.max(1, n.height), a = Ch.maxScale / Math.max(1e-6, e.scale), l = Math.max(1e-4, Math.min(r, i, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: l };
}
function Lh(e, t, n, s) {
  if (n <= 0) return e;
  if (n >= 1) return t;
  const o = jh(s), r = Math.exp(Math.log(e.zoom) * (1 - n) + Math.log(t.zoom) * n), i = t.zoom / e.zoom;
  if (Math.abs(1 - i) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * n, cy: e.cy + (t.cy - e.cy) * n, zoom: r };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - i), l = o.y + t.zoom * (e.cy - t.cy) / (1 - i), c = (a - o.x) / e.zoom + e.cx, h = (l - o.y) / e.zoom + e.cy;
  return { cx: c - (a - o.x) / r, cy: h - (l - o.y) / r, zoom: r };
}
function jn(e, t) {
  const n = jh(t);
  return { x: n.x - e.cx * e.zoom, y: n.y - e.cy * e.zoom, scale: e.zoom };
}
function bn(e, t, n, s) {
  const o = jn(e, t);
  return { x: o.x + n * o.scale, y: o.y + s * o.scale };
}
const Ct = {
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
class Lx {
  constructor(t, n, s) {
    this.doc = t, this.measure = s, this.root = z(t, "g", { class: "rv-hud" }, n), this.noteLayer = z(t, "g", {}, this.root), this.titleLayer = z(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, n) {
    const s = /* @__PURE__ */ new Set(), o = qc(n);
    for (const r of t) {
      s.add(r.key);
      let i = this.titles.get(r.key);
      if (!i) {
        const a = z(this.doc, "g", {}, this.titleLayer), l = z(this.doc, "rect", { class: "rv-title-rule", x: $t.titleX, y: $t.titleY + 2, width: 3, rx: 1.5 }, a);
        i = { root: a, rule: l, text: new Jt(this.doc, a, "rv-title-text", I.title, this.measure) }, this.titles.set(r.key, i);
      }
      i.text.set(r.text, { x: $t.titleX + 13, y: $t.titleY, anchor: "start", width: o, line: I.title.line }), C(i.rule, "height", Math.max(1, i.text.lineCount()) * I.title.line - 4), q(i.root, r.opacity);
    }
    for (const [r, i] of this.titles)
      s.has(r) || (i.root.remove(), this.titles.delete(r));
  }
  noteSize(t, n = $t.noteMax) {
    const s = Qt(t, I.callout, n, this.measure);
    let o = 0;
    for (const r of s) o = Math.max(o, this.measure.width(r, I.callout));
    return { width: Math.ceil(o) + 2 * $t.notePadX, height: s.length * I.callout.line + 2 * $t.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, n, s, o, r, i = []) {
    const a = Ct.bigShare * r.width * r.height, l = i.filter((h) => h.width * h.height <= a);
    let c = null;
    return [$t.noteMax, ...Ct.narrower.filter((h) => h < $t.noteMax)].forEach((h, d) => {
      if (c && c.score < Ct.cover) return;
      const u = this.placeWrapped(t, h, n, s, o, r, l), f = u.score + d * Ct.narrowCost;
      (!c || f < c.score) && (c = { score: f, placement: u.placement });
    }), c?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: $t.noteMax };
  }
  placeWrapped(t, n, s, o, r, i, a) {
    const l = this.noteSize(t, n), c = l.width, h = l.height, d = s.x + s.width / 2, u = s.y + s.height / 2, f = (M) => Math.max(i.x, Math.min(i.x + i.width - c, M)), p = (M) => Math.max(i.y, Math.min(i.y + i.height - h, M)), m = [];
    for (const M of Ct.rings) {
      const O = $t.noteGap + M;
      for (const S of Ct.angles) {
        const T = Math.cos(S * Math.PI / 180), _ = -Math.sin(S * Math.PI / 180), P = Math.min(
          Math.abs(T) > 1e-6 ? (s.width / 2 + O + c / 2) / Math.abs(T) : 1 / 0,
          Math.abs(_) > 1e-6 ? (s.height / 2 + O + h / 2) / Math.abs(_) : 1 / 0
        );
        m.push([f(d + T * P - c / 2), p(u + _ * P - h / 2)]);
      }
    }
    const g = Math.min(Ct.grid, Math.max(Ct.gridMin, Math.round(Math.min(i.width, i.height) / Ct.gridCells)));
    for (let M = i.y; M <= i.y + i.height - h; M += g)
      for (let O = i.x; O <= i.x + i.width - c; O += g) m.push([O, M]);
    const b = (M) => On(M, s) >= 0.5 * Math.min(M.width * M.height, s.width * s.height), y = o.rects.filter((M) => !b(M)), k = [];
    for (const M of o.lines)
      for (let O = 0; O + 1 < M.length; O++) {
        const S = M[O], T = M[O + 1];
        k.push([S.x, S.y, T.x, T.y]);
      }
    let v = m[0] ?? [d, u], w = 1 / 0;
    return m.forEach(([M, O], S) => {
      const T = { x: M, y: O, width: c, height: h }, _ = Math.max(M, Math.min(d, M + c)), P = Math.max(O, Math.min(u, O + h)), R = Math.max(s.x, Math.min(_, s.x + s.width)), G = Math.max(s.y, Math.min(P, s.y + s.height));
      let N = S * Ct.order + Math.hypot(_ - R, P - G) * Ct.length;
      On(T, s) > 0 && (N += Ct.forbid);
      for (const et of a) (On(T, et) > 0 || On(et, s) === 0 && Yn(_, P, R, G, et)) && (N += Ct.forbid);
      for (const et of r) {
        if (N >= w) return;
        On(T, et.bubble) > 0 && (N += Ct.forbid), Yn(_, P, R, G, et.bubble) && (N += Ct.forbid);
        const [it, st, dt, X] = et.leader;
        Yn(it, st, dt, X, T) && (N += Ct.forbid);
      }
      let lt = 0, rt = 0;
      for (const et of y) {
        if (N >= w) return;
        const it = On(T, et);
        it > 0 && (lt += it, rt++), Yn(_, P, R, G, et) && (N += Ct.leaderText);
      }
      lt > 0 && (N += Ct.cover + rt * Ct.object + lt * Ct.area);
      for (const [et, it, st, dt] of k) {
        if (N >= w) return;
        Yn(et, it, st, dt, T) && (N += Ct.line);
      }
      N < w && (w = N, v = [M, O]);
    }), { score: w, placement: { dx: v[0] - d, dy: v[1] - u, width: c, height: h, wrap: n } };
  }
  leader(t, n) {
    const s = t.x + t.width / 2, o = t.y + t.height / 2, r = s + n.dx, i = o + n.dy, a = Math.max(r, Math.min(s, r + n.width)), l = Math.max(i, Math.min(o, i + n.height)), c = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(l, t.y + t.height));
    return [a, l, c, h];
  }
  drawNote(t, n, s) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = z(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [y, k] of this.notes) il(y, t.key) > 0 && (p === null || il(y, this.keyOf(p)) < 0) && (p = k.root);
      this.noteLayer.insertBefore(f, p);
      const m = z(this.doc, "line", { class: "rv-note-leader" }, f), g = z(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = z(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: m, dot: g, text: new Jt(this.doc, f, "rv-note-text", I.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const r = n.x + n.width / 2, i = n.y + n.height / 2, a = r + s.dx, l = i + s.dy;
    C(o.box, "x", a), C(o.box, "y", l), C(o.box, "width", s.width), C(o.box, "height", s.height), o.text.set(t.text, { x: a + $t.notePadX, y: l + $t.notePadY, anchor: "start", width: s.wrap + 1, line: I.callout.line });
    const c = Math.max(a, Math.min(r, a + s.width)), h = Math.max(l, Math.min(i, l + s.height)), d = Math.max(n.x, Math.min(c, n.x + n.width)), u = Math.max(n.y, Math.min(h, n.y + n.height));
    return C(o.leader, "x1", c), C(o.leader, "y1", h), C(o.leader, "x2", d), C(o.leader, "y2", u), C(o.dot, "cx", d), C(o.dot, "cy", u), q(o.root, t.opacity), { x: a, y: l, width: s.width, height: s.height };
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
function il(e, t) {
  const n = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const r = n[o], i = s[o];
    if (r !== i)
      return r === void 0 ? -1 : i === void 0 ? 1 : typeof r == "number" && typeof i == "number" ? r - i : String(r) < String(i) ? -1 : 1;
  }
  return 0;
}
const Ht = {
  select: 4,
  focus: 8,
  point: 14,
  pointWidth: 6,
  bracket: 10,
  inset: { select: 4, focus: 0.75, point: 1.5, bracket: 6 },
  lineBracket: 7,
  pointerGap: 5,
  back: { radius: 11, gap: 6 },
  tip: { gap: 10 },
  hit: { line: 6, body: 2, back: 13 }
}, Nx = `
.rv-root .rv-sign path { fill: none; }
.rv-root .rv-sign-select { stroke: var(--rv-accent-line); stroke-width: 1.8; }
.rv-root .rv-sign-bracket { stroke: var(--rv-accent-line); stroke-width: 3; stroke-linecap: square; stroke-linejoin: miter; }
.rv-root .rv-sign-hover { stroke: var(--rv-mid); stroke-width: 1.6; }
.rv-root .rv-sign-focus { stroke: var(--rv-ring); stroke-width: 2.2; stroke-dasharray: 0.01 4.6; stroke-linecap: round; }
.rv-root .rv-sign-point { stroke: var(--rv-accent-line); stroke-opacity: 0.38; stroke-width: ${String(Ht.pointWidth)}; }
.rv-root .rv-sign-line { stroke-linecap: butt; stroke-linejoin: round; }
.rv-root .rv-sign-inset.rv-sign-select, .rv-root .rv-sign-inset.rv-sign-hover { stroke-width: 1.4; }
.rv-root .rv-sign-inset.rv-sign-bracket { stroke-width: 2.2; }
.rv-root .rv-sign-inset.rv-sign-focus { stroke-width: 1.8; stroke-dasharray: 0.01 3.6; }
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
.rv-root .rv-tip-title { fill: var(--rv-text); font-size: ${String(I.callout.size)}px; font-weight: 600; }
.rv-root .rv-tip-text { fill: var(--rv-text-2); font-size: ${String(I.callout.size)}px; font-weight: ${String(I.callout.weight)}; }
.rv-root .rv-point-box { fill: var(--rv-accent-fill); }
.rv-root .rv-point-text { fill: var(--rv-on-accent); font-size: ${String(I.callout.size)}px; font-weight: ${String(I.callout.weight)}; }
.rv-root .rv-point-leader { stroke: var(--rv-accent-fill); stroke-width: 1.4; }
`, Zx = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function Zn(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function al(e, t) {
  if (e.form !== "line") return Zn(e.rect, t);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, r = -1 / 0;
  const i = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), r = Math.max(r, a.y);
  };
  for (const a of e.points) i(t(a));
  for (const a of e.areas) {
    const l = Zn(a, t);
    i(l), i({ x: l.x + l.width, y: l.y + l.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, r - s) };
}
function ll(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function Dx(e) {
  return e.map((t, n) => `${n === 0 ? "M" : "L"}${$(t.x)} ${$(t.y)}`).join("");
}
function Fx(e, t) {
  const n = Math.min(t, e.width / 3, e.height / 3), s = e.x, o = e.y, r = e.x + e.width, i = e.y + e.height;
  return [
    `M${$(s)} ${$(o + n)}V${$(o)}H${$(s + n)}`,
    `M${$(r - n)} ${$(o)}H${$(r)}V${$(o + n)}`,
    `M${$(r)} ${$(i - n)}V${$(i)}H${$(r - n)}`,
    `M${$(s + n)} ${$(i)}H${$(s)}V${$(i - n)}`
  ].join("");
}
function cl(e, t, n) {
  const s = t.x - e.x, o = t.y - e.y, r = Math.hypot(s, o) || 1, i = -o / r, a = s / r;
  return `M${$(e.x + i * n)} ${$(e.y + a * n)}L${$(e.x - i * n)} ${$(e.y - a * n)}`;
}
function Wx(e) {
  let t = 0;
  for (let s = 1; s < e.length; s++) t += Math.hypot(e[s].x - e[s - 1].x, e[s].y - e[s - 1].y);
  let n = 0;
  for (let s = 1; s < e.length; s++) {
    const o = e[s - 1], r = e[s], i = Math.hypot(r.x - o.x, r.y - o.y);
    if (n + i >= t / 2 && i > 0) {
      const a = (t / 2 - n) / i;
      return { at: { x: o.x + (r.x - o.x) * a, y: o.y + (r.y - o.y) * a }, normal: { x: -(r.y - o.y) / i, y: (r.x - o.x) / i } };
    }
    n += i;
  }
  return { at: e[0] ?? { x: 0, y: 0 }, normal: { x: 0, y: -1 } };
}
class hl {
  constructor(t, n) {
    this.doc = t, this.root = z(t, "g", { class: "rv-signs" }, n), this.backRoot = z(t, "g", { class: "rv-back" }, this.root), z(this.doc, "circle", { class: "rv-back-box", r: Ht.back.radius }, this.backRoot), z(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), q(this.backRoot, 0);
  }
  doc;
  root;
  views = [];
  backRoot;
  view(t) {
    let n = this.views[t];
    if (!n) {
      const s = z(this.doc, "g", { class: "rv-sign" }, this.root);
      n = {
        root: s,
        point: z(this.doc, "path", {}, s),
        focus: z(this.doc, "path", {}, s),
        hover: z(this.doc, "path", {}, s),
        select: z(this.doc, "path", {}, s),
        bracket: z(this.doc, "path", {}, s),
        pointer: z(this.doc, "path", { class: "rv-sign-pointer", d: Zx }, s)
      }, this.views[t] = n, this.root.insertBefore(n.root, this.backRoot);
    }
    return n;
  }
  draw(t, n) {
    let s = 0;
    for (const o of t)
      o.opacity <= 0 || !(o.selected || o.hovered || o.focused || o.pointed) || o.shapes.forEach((r, i) => {
        const a = this.view(s++);
        q(a.root, o.opacity), this.drawShape(a, r, o, n, i === 0);
      });
    for (let o = s; o < this.views.length; o++) {
      const r = this.views[o];
      r && q(r.root, 0);
    }
  }
  drawShape(t, n, s, o, r) {
    const i = (y, k, v, w) => {
      q(y, k ? 1 : 0), k && (C(y, "class", v), C(y, "d", w));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      const y = n.points.map(o), k = Dx(y);
      i(t.point, s.pointed, "rv-sign-line rv-sign-point", k), i(t.focus, s.focused, "rv-sign-line rv-sign-focus", k), i(t.hover, a, "rv-sign-line rv-sign-hover", k), i(t.select, s.selected, "rv-sign-line rv-sign-select", k);
      const v = y[0], w = y[y.length - 1], M = v && w && y.length > 1 ? `${cl(v, y[1], Ht.lineBracket)}${cl(w, y[y.length - 2], Ht.lineBracket)}` : "";
      i(t.bracket, s.selected && M !== "", "rv-sign-ends", M);
      const O = Wx(y), S = { x: O.at.x + O.normal.x * 4, y: O.at.y + O.normal.y * 4 }, T = Math.atan2(O.normal.y, O.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, s.pointed && r, S, T);
      return;
    }
    const l = n.form === "inset", c = Zn(n.rect, o), h = c.width / Math.max(1e-6, n.rect.width), d = n.form === "body" ? n.radius * h : 2, u = (y) => {
      const k = ll(c, y);
      return Vt(k.x, k.y, k.width, k.height, Math.max(0, d + y));
    }, f = l ? Ht.inset : { select: Ht.select, focus: Ht.focus, point: Ht.point }, p = l ? -h : 1, m = l ? "rv-sign-inset " : "";
    i(t.point, s.pointed, `${m}rv-sign-point`, u(p * f.point)), i(t.focus, s.focused, `${m}rv-sign-focus`, u(p * f.focus)), i(t.hover, a, `${m}rv-sign-hover`, u(p * f.select)), i(t.select, s.selected, `${m}rv-sign-select`, u(p * f.select)), i(t.bracket, s.selected, `${m}rv-sign-bracket`, Fx(ll(c, p * f.select), l ? Ht.inset.bracket : Ht.bracket));
    const g = l ? Ht.pointerGap : Ht.point + Ht.pointWidth / 2 + 1, b = { x: c.x - g * 0.72, y: c.y - g * 0.72 };
    this.pointer(t, s.pointed && r, b, 180);
  }
  pointer(t, n, s, o) {
    q(t.pointer, n ? 1 : 0), n && C(t.pointer, "transform", `${Kt(s.x, s.y)} rotate(${$(o)})`);
  }
  drawBack(t, n) {
    q(this.backRoot, t ? 1 : 0), t && (C(this.backRoot, "transform", Kt(t.x, t.y)), C(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - Ht.back.radius - Ht.back.gap, y: t.y };
  }
}
class Gx {
  rect;
  constructor(t, n) {
    this.rect = z(t, "rect", { class: "rv-marquee" }, n), q(this.rect, 0);
  }
  draw(t) {
    q(this.rect, t ? 1 : 0), t && (C(this.rect, "x", t.x), C(this.rect, "y", t.y), C(this.rect, "width", t.width), C(this.rect, "height", t.height));
  }
}
class ul {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, n, s, o) {
    this.root = z(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = z(t, "line", { class: "rv-point-leader" }, this.root), this.box = z(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Jt(t, this.root, "rv-tip-title", { ...I.callout, weight: 600 }, s) : null, this.body = new Jt(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", I.callout, s), q(this.root, 0);
  }
  layout(t, n) {
    return { x: t + $t.notePadX, y: n + $t.notePadY, anchor: "start", width: $t.noteMax + 1, line: I.callout.line };
  }
  measureText(t, n) {
    const s = `${t ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], r = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * $t.notePadX, height: r * I.callout.line + 2 * $t.notePadY }, this.size;
  }
  place(t, n, s) {
    const o = Ht.tip.gap, i = t.y - o - n.height >= s.y ? t.y - o - n.height : Math.min(s.y + s.height - n.height, t.y + t.height + o);
    return { x: Math.max(s.x, Math.min(s.x + s.width - n.width, t.x + t.width / 2 - n.width / 2)), y: Math.max(s.y, i) };
  }
  draw(t, n, s, o = null) {
    if (q(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const r = this.measureText(t, n);
    C(this.box, "x", s.x), C(this.box, "y", s.y), C(this.box, "width", r.width), C(this.box, "height", r.height), q(this.leader, o ? 1 : 0), o && (C(this.leader, "x1", o[0]), C(this.leader, "y1", o[1]), C(this.leader, "x2", o[2]), C(this.leader, "y2", o[3]));
    const i = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + $t.notePadY + i * I.callout.line });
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
class Hx {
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
    s.mode === "press" && Math.hypot(n.x - s.x0, n.y - s.y0) > mn.drag && (s.mode = s.shift ? "rect" : "pan", this.viewer.hoverAt(null), s.mode === "pan" && (this.recent = null, this.root.style.cursor = "grabbing", this.viewer.finish(s.before, "pan"))), s.mode === "pan" && this.viewer.panBy(n.x - s.x, n.y - s.y), s.mode === "rect" && this.viewer.showMarquee(this.marquee(s, n)), s.x = n.x, s.y = n.y, t.preventDefault();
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
    return this.recent = null, !o || n === null || s === null || t - o.time > mn.double ? null : Math.hypot(n - o.x, s - o.y) <= mn.near ? o : null;
  }
  click(t, n, s, o) {
    const r = this.now(), i = this.nearRecent(r, s, o);
    if (i?.kind === "entered") return;
    const a = this.viewer.begin();
    if (t === "back" || i?.kind === "empty" && t === null && !n && this.viewer.canGoBack()) {
      this.viewer.goBack(), this.viewer.finish(a, "open");
      return;
    }
    if (t !== null) {
      if (!n && this.viewer.isOpenable(t)) {
        this.viewer.clickObject(t, !1), this.viewer.openInView(t), this.viewer.finish(a, "open"), s !== null && o !== null && (this.recent = { time: r, x: s, y: o, kind: "entered" });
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
    this.viewer.clear(), this.viewer.finish(a, "select"), l && s !== null && o !== null && (this.recent = { time: r, x: s, y: o, kind: "empty" });
  }
  wheel(t) {
    t.preventDefault();
    const n = this.local(t), s = t.deltaMode === 1 ? mn.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * s;
    if (o === 0) return;
    const r = this.now();
    r - this.lastWheel > mn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = r, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (t.ctrlKey ? mn.pinchRate : mn.wheelRate)));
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
function Bx(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function Ar(e, t, n, s) {
  const o = t.drill, r = s !== void 0 && o ? s : o?.open(n.step) ?? null, i = s !== void 0 && o ? o.drawn(n.step, s) : t.state(n.step).drawn;
  return { scene: e, source: t, ...n, drawn: i, openPath: Bx(t, r), picture: t.picture?.() ?? e.template };
}
function Nh(e, t) {
  const n = e.items.find((s) => s.id === t);
  return n ? { id: t, label: n.label, type: n.type, text: e.text, payload: e } : null;
}
function dl(e, t) {
  if (!e.drawn.has(t)) return null;
  const n = Wh(e, [t]);
  return n ? Nh(n, t) : null;
}
function Zh(e, t, n) {
  const s = e.drill;
  if (!s) return;
  const o = s.holders(n), r = o[o.length - 1] ?? null;
  return s.drawn(t, r).has(n) ? r : void 0;
}
function Ux(e, t, n, s) {
  const o = Ar(e, t, n);
  if (o.drawn.has(s)) return dl(o, s);
  const r = Zh(t, n.step, s);
  return r === void 0 ? null : dl(Ar(e, t, n, r), s);
}
function Vx(e, t) {
  for (let n = t; n >= 0; n--) {
    const s = e.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function Dh(e, t) {
  const n = new Set(e), s = t.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function qx(e, t, n) {
  if (t.length === 0) return null;
  const s = new Set(e), o = t.filter((r) => !s.has(r));
  return Dh(o.length > 0 ? o : t, n)[0] ?? null;
}
function Xx(e, t) {
  if (e.length !== t.length) return !1;
  const n = new Set(e);
  return t.every((s) => n.has(s));
}
function Fh(e, t) {
  const n = e.source;
  return { step: e.step, state: n.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (s) => n.label(s, n.state(e.step, s)) };
}
function Yx(e, t) {
  const n = Fh(e, t), s = e.source.facts(t, n), o = n.state.objects.get(t);
  if (!s || !o) return;
  const r = { id: t, type: s.type };
  s.kind !== void 0 && (r.kind = s.kind), r.label = n.label(t), o.sublabel !== null && (r.sublabel = o.sublabel), s.note !== void 0 && (r.note = s.note), s.ref && s.ref.length > 0 && (r.ref = s.ref.map((i) => ({ ...i }))), s.data && Object.keys(s.data).length > 0 && (r.data = { ...s.data });
  for (const [i, a] of Object.entries(s.extra ?? {})) r[i] = a;
  return r.state = {
    status: o.status,
    badge: o.badge,
    mark: s.mark !== void 0 ? s.mark : o.mark,
    emphasis: n.state.emphasis.get(t) ?? "normal",
    packets: (s.packets ?? []).map((i) => ({ ...i })),
    callouts: n.state.callouts.filter((i) => i.at === t).map((i) => i.text)
  }, r.relations = s.relations.map((i) => ({ ...i })), { item: r, facts: s };
}
function Wh(e, t) {
  if (t.length === 0) return null;
  const n = Dh(t, e.source.order(e.drawn)).flatMap((r) => {
    const i = Yx(e, r);
    return i ? [i] : [];
  });
  if (n.length === 0) return null;
  const s = e.step >= 0 ? e.scene.steps[e.step] : void 0, o = {
    sceneId: e.scene.id ?? null,
    sceneTitle: e.scene.title,
    template: e.scene.template,
    index: e.index,
    step: e.step,
    stepCount: e.scene.steps.length,
    part: e.step >= 0 ? Vx(e.scene, e.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...e.openPath],
    items: n.map((r) => r.item),
    text: ""
  };
  return o.text = r1(o, n.map((r) => r.facts), e), o;
}
const Kx = {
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
function Jx(e) {
  const t = Kx[e];
  if (t) return t;
  const n = e.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function Ls(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function Qx(e) {
  return e === null ? "null" : typeof e == "number" ? xc(e) : String(e);
}
function t1(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function e1(e) {
  return e.label !== null ? `packet ${A(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function n1(e, t) {
  const n = [`${t.noun} ${A(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && n.push(A(e.sublabel)), n.push(...t.where ?? []), n.join(", ");
}
function s1(e) {
  const t = [], n = e.state;
  return n.status !== "idle" && t.push(`Status: ${n.status}.`), n.badge !== null && t.push(`Badge: ${A(n.badge)}.`), n.mark !== null && t.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && t.push("In focus."), n.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function o1(e, t, n) {
  const s = [[`${String(n)}. ${Ls(n1(e, t))}`, ...s1(e)].join(" ")], o = (a) => s.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${Ls(e.note)}`), e.ref && o(`Code: ${e.ref.map(t1).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, l]) => `${a} = ${Qx(l)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(Ls(a));
  const r = new Set(t.told ?? []), i = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (r.has(a.role)) continue;
    const l = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    i.set(a.role, [...i.get(a.role) ?? [], l]);
  }
  for (const [a, l] of i) o(`${Jx(a)}: ${l.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(e1).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${A(a)}.`);
  for (const a of t.after ?? []) o(Ls(a));
  return s;
}
function r1(e, t, n) {
  const s = (i) => n.source.label(i, n.source.state(n.step, i)), o = [`in the picture ${A(e.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${A(e.part)}`));
  const r = [`The viewer selected ${vn(e.items.length, "object")} ${o.join(", ")}.`];
  return e.openPath.length > 0 && r.push(`The picture is opened to show what is inside ${e.openPath.map((i) => A(s(i))).join(" › ")}.`), e.stepTitle !== null && r.push(`Title at this step: ${A(e.stepTitle)}.`), e.items.forEach((i, a) => {
    const l = t[a];
    l && r.push(...o1(i, l, a + 1));
  }), e.say !== null && r.push(`Narration at this step: ${A(e.say)}`), r.join(`
`);
}
function i1(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const fl = 400, pl = 400, a1 = 0.5, ml = 80;
function l1(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function c1(e, t, n, s) {
  const o = jn(e, t);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function h1(e, t) {
  let n = 1 / 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], r = t[s], i = r.x - o.x, a = r.y - o.y, l = i * i + a * a, c = l > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * i + (e.y - o.y) * a) / l)) : 0;
    n = Math.min(n, Math.hypot(e.x - (o.x + i * c), e.y - (o.y + a * c)));
  }
  return n;
}
function gl(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function u1(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class d1 {
  constructor(t, n, s, o, r, i, a, l, c, h) {
    this.program = t, this.step = n, this.now = s, this.motion = o, this.hooks = r, this.interactive = i, this.doc = a, this.signParent = l, this.marquee = new Gx(a, c), this.noteTip = new ul(a, c, h, "note"), this.pointTip = new ul(a, c, h, "point");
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
    const t = this.step();
    return { entry: this.program.sceneOf(t), local: t >= 0 ? this.program.at(t).step : -1 };
  }
  source() {
    return this.where().entry.engine.selection;
  }
  scope(t = this.open) {
    const { entry: n, local: s } = this.where(), o = n.engine.selection;
    return o ? Ar(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? Wh(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  sync() {
    const t = this.payload(), n = i1(t);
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
  afterStep(t) {
    t && (this.selection = [], this.hover = null, this.focus = null), this.prune(), this.sync();
  }
  relayout() {
    this.move?.to.kind === "view" && (this.move = null), this.pointPlace = null, this.last && (this.last.shapes = null);
  }
  returnToStep() {
    const t = this.now();
    this.pointing = null, this.pointOpened = null, this.open !== void 0 && (this.openMove = { from: this.effectiveOpen(), start: t }, this.open = void 0, this.prune(), this.sync()), this.move && this.moveCamera({ kind: "step" }), this.hooks.invalidate();
  }
  setOpen(t, n) {
    const s = this.effectiveOpen();
    this.open = t, s !== t && (this.openMove = { from: s, start: this.now() }), this.prune(), this.sync(), this.moveCamera(n);
  }
  moveCamera(t) {
    const n = this.last?.camera ?? null;
    if (!n) {
      this.move = t.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to: t, start: this.now(), duration: 0 }, this.hooks.invalidate();
      return;
    }
    this.move = { from: n, to: t, start: this.now(), duration: this.motion() === "reduced" ? 0 : fl }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const t = this.effectiveOpen();
    let n = 1, s = t;
    return this.openMove && (n = this.motion() === "reduced" ? 1 : Math.min(1, (this.now() - this.openMove.start) / fl), s = this.openMove.from, n >= 1 && (this.openMove = null)), { from: s, to: t, p: n };
  }
  frame(t, n, s, o, r) {
    const i = this.opening(), a = t.engine.selection?.drill;
    return i && a ? a.frame(n, s, o, r, i) : t.engine.frame(n, s, o, r);
  }
  camera(t, n, s, o) {
    const r = this.move;
    if (!r) return t;
    const i = r.to.kind === "view" ? r.to.view : r.to.kind === "region" ? hs(n.bounds(r.to.region, s), o) : t, a = r.duration > 0 ? Math.min(1, (this.now() - r.start) / r.duration) : 1;
    return a >= 1 ? (r.to.kind === "step" ? this.move = null : (r.from = i, r.duration = 0), i) : Lh(r.from, i, be(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < pl + 20;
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
    return t ? (n) => bn(t.camera, t.viewport, n.x, n.y) : null;
  }
  spotOf(t) {
    const n = this.toScreen();
    if (!n) return null;
    const s = (o) => {
      const r = this.hit(o.x, o.y);
      return r?.kind === "object" && r.id === t;
    };
    for (const o of this.shapes()) {
      if (o.id !== t) continue;
      if (o.form === "line") {
        const a = o.points.map(n), l = a[Math.floor(a.length / 2)];
        if (l && s(l)) return l;
        continue;
      }
      const r = Zn(o.rect, n), i = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      if (s(i)) return i;
      for (let a = r.y + 2; a < r.y + r.height; a += 4) for (let l = r.x + 2; l < r.x + r.width; l += 4) if (s({ x: l, y: a })) return { x: l, y: a };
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
    return s ? hl.backCentre(n(s)) : null;
  }
  hit(t, n) {
    const s = this.backCentre();
    if (s && Math.hypot(t - s.x, n - s.y) <= Ht.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const r = { x: t, y: n }, i = this.shapes();
    for (let a = i.length - 1; a >= 0; a--) {
      const l = i[a];
      if (l.form === "line") {
        if (h1(r, l.points.map(o)) <= Ht.hit.line || l.areas.some((d) => gl(r, Zn(d, o)))) return { kind: "object", id: l.id };
        continue;
      }
      const c = Zn(l.rect, o), h = l.form === "body" ? Ht.hit.body : 0;
      if (gl(r, { x: c.x - h, y: c.y - h, width: c.width + 2 * h, height: c.height + 2 * h })) return { kind: "object", id: l.id };
    }
    return null;
  }
  enclosed(t) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const i of this.shapes()) s.set(i.id, (s.get(i.id) ?? !0) && u1(t, al(i, n)));
    const o = [...s].filter(([, i]) => i).map(([i]) => i);
    return this.tabOrder().filter((i) => o.includes(i));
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
    if (Xx(t, s) || s.length === 0 || !this.onSelect) return;
    const o = this.payload(), r = qx(t, s, this.tabOrder()), i = o && r !== null ? Nh(o, r) : null;
    if (i)
      try {
        this.onSelect(i);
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
    return { min: hs(n, t.viewport).zoom * a1, max: ct.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const n = this.limits();
    let s = t;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, t.zoom)), r = n.rect, i = Math.max(0, n.viewport.width / 2 - ml) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - ml) / o, l = (c, h, d) => Math.max(h, Math.min(d, c));
      s = { zoom: o, cx: l(t.cx, r.x - i, r.x + r.width + i), cy: l(t.cy, r.y - a, r.y + r.height + a) };
    }
    this.move = { from: s, to: { kind: "view", view: s }, start: this.now(), duration: 0 }, this.hooks.invalidate();
  }
  panBy(t, n) {
    const s = this.current();
    s && this.place({ cx: s.cx - t / s.zoom, cy: s.cy - n / s.zoom, zoom: s.zoom });
  }
  zoomAt(t, n, s) {
    const o = this.current(), r = this.last;
    if (!o || !r) return;
    const i = this.limits(), a = i ? Math.max(i.min, Math.min(i.max, o.zoom * s)) : o.zoom * s, l = c1(o, r.viewport, t, n), c = l1(r.viewport);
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
      const i = this.where().local, a = this.scope()?.openPath ?? [];
      for (const l of t) {
        if (!this.known(l) || o.has(l)) continue;
        const c = Zh(this.source(), i, l);
        if (c == null || !a.every((d) => s.holders(l).includes(d))) continue;
        this.pointOpened || (this.pointOpened = { before: this.open });
        const h = this.pointOpened;
        this.setOpen(c, { kind: "step" }), this.pointOpened = h, o = this.drawnIds();
        break;
      }
    }
    const r = this.resolve(t, o);
    return this.pointPlace = null, this.pointing = r.applied.length > 0 ? { ids: r.applied, text: typeof n.text == "string" && n.text !== "" ? n.text : null } : null, n.zoom === !0 && r.applied.length > 0 && this.moveCamera({ kind: "region", region: { kind: "ids", ids: r.applied } }), this.hooks.invalidate(), r;
  }
  clearPoint() {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const t = this.pointOpened;
    if (this.pointOpened = null, t) {
      const n = this.effectiveOpen();
      this.open = t.before, n !== this.effectiveOpen() && (this.openMove = { from: n, start: this.now() }), this.prune(), this.sync();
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
    const s = Fh(n, t), o = n.source.facts(t, s);
    return o?.note !== void 0 ? { title: s.label(t), text: o.note } : null;
  }
  draw(t, n, s, o, r) {
    this.last = { view: t, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new hl(this.doc, this.signParent), this.signsView = t);
    const i = (N) => bn(s, o, N.x, N.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
    this.hover && a.add(this.hover.id);
    const l = this.focusShown ? this.focus : null;
    l !== null && a.add(l);
    const c = /* @__PURE__ */ new Map();
    if (a.size > 0)
      for (const N of this.shapes()) a.has(N.id) && c.set(N.id, [...c.get(N.id) ?? [], N]);
    const h = n.frame?.objects, d = [...c].map(([N, lt]) => ({
      shapes: lt,
      selected: this.selection.includes(N),
      hovered: this.hover?.id === N,
      focused: l === N,
      pointed: this.pointing?.ids.includes(N) === !0,
      opacity: h?.get(N)?.visible ?? 1
    }));
    this.signs?.draw(d, i), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const u = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (N) => {
      const lt = c.get(N);
      if (!lt || lt.length === 0) return null;
      const rt = lt.map((st) => al(st, i)), et = Math.min(...rt.map((st) => st.x)), it = Math.min(...rt.map((st) => st.y));
      return { x: et, y: it, width: Math.max(...rt.map((st) => st.x + st.width)) - et, height: Math.max(...rt.map((st) => st.y + st.height)) - it };
    }, p = this.hover, m = p && this.now() - p.since >= pl ? this.noteOf(p.id) : null, g = p && m ? f(p.id) : null;
    this.noteTip.draw(m?.title ?? null, g ? m?.text ?? null : null, g && m ? this.noteTip.place(g, this.noteTip.measureText(m.title, m.text), u) : null);
    const b = this.pointing?.ids[0], y = this.pointing?.text ?? null, k = b !== void 0 && y !== null ? f(b) : null;
    if (!k || y === null || b === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [b, y, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && r) && (this.pointPlace = { key: v, place: this.hooks.placeNote(y, k, t, n.step, s, o) });
    const w = this.pointPlace.place, M = k.x + k.width / 2, O = k.y + k.height / 2, S = M + w.dx, T = O + w.dy, _ = Math.max(S, Math.min(M, S + w.width)), P = Math.max(T, Math.min(O, T + w.height)), R = Math.max(k.x, Math.min(_, k.x + k.width)), G = Math.max(k.y, Math.min(P, k.y + k.height));
    this.pointTip.draw(null, y, { x: S, y: T }, [_, P, R, G]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Gh(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (n) => t ? t.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      t ? t.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: Yb(e),
    observeSize: (n, s) => {
      const o = () => {
        const i = n.getBoundingClientRect();
        s(i.width, i.height);
      }, r = t?.ResizeObserver;
      if (r) {
        const i = new r((a) => {
          const l = a[a.length - 1];
          l && s(l.contentRect.width, l.contentRect.height);
        });
        return i.observe(n), o(), () => i.disconnect();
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
const f1 = ["light", "dark", "auto"], p1 = ["full", "reduced", "auto"], bl = ["step", "error", "select", "interact"], vl = xl([]);
let m1 = 0;
const g1 = 16 / 9;
class Co {
  constructor(t, n, s, o, r) {
    this.host = t, this.program = r ?? Ih(s);
    const i = o.step ?? 0;
    if (!Number.isInteger(i) || i < -1 || i >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(i)}.`);
    this.themeSetting = yl(o.theme ?? "auto"), this.motionSetting = wl(o.motion ?? "auto"), this.current = i, this.ready = new Promise((u) => {
      this.resolveReady = u;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++m1)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const l = a.createElement("style");
    l.textContent = [jx(this.prefix), Nx, ...[...vs.values()].map((u) => u.css)].join(`
`), this.root.appendChild(l), this.svg = a.createElementNS(Ic, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = z(a, "g", { class: "rv-stage" }, this.svg), this.hud = new Lx(a, this.svg, t.measure);
    const c = z(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(c, this.hud.root.firstChild);
    const h = z(a, "g", { class: "rv-viewer-hud" }, this.hud.root), d = o.interactive ?? !0;
    this.viewer = new d1(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (u, f, p, m, g, b) => this.placeNote(u, f, p, m, g, b),
        emitSelect: (u) => this.emit("select", u),
        emitInteract: (u) => this.emit("interact", { kind: u }),
        emitError: (u) => this.emit("error", u),
        invalidate: () => this.invalidate()
      },
      d,
      a,
      c,
      h,
      t.measure
    ), this.input = d ? new Hx(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const u of this.program.scenes) this.createView(u);
    n.appendChild(this.root), this.enterStep(i, !1), this.cleanups.push(t.observeSize(n, (u, f) => this.resize(u, f)));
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
  timeline = vl;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : g1;
  }
  createView(t) {
    const n = this.root.ownerDocument, s = this.views.get(t.index), o = t.engine.createView({ document: n, measure: this.host.measure, idPrefix: `${this.prefix}s${String(t.index)}`, aspect: this.aspect() });
    C(o.element, "visibility", "hidden"), s ? (s.view.element.replaceWith(o.element), s.view.destroy()) : this.stage.appendChild(o.element), this.views.set(t.index, { view: o, scene: t, snapshot: null }), this.placements.clear();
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
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : vl, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
      } catch (r) {
        t !== "error" ? this.emit("error", r instanceof Error ? r : new Error(String(r))) : console.error(r);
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
    const r = new Promise((i) => {
      this.pending = { resolve: i, kind: s ? "run" : "draw" };
    });
    return this.hasSize() || this.settle(!0), this.invalidate(), this.emitStep(t), this.viewer.afterStep(o), r;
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
    const s = new Set(this.program.timeline(t).actions.map((r) => r.id));
    for (const [r, i] of Object.entries(n)) {
      if (!s.has(r)) throw new RangeError(`Step ${String(t)} has no action ${JSON.stringify(r)}.`);
      if (i !== null && (typeof i != "number" || !Number.isFinite(i) || i < 0)) throw new RangeError(`The start of ${JSON.stringify(r)} must be a finite number of at least 0, or null; got ${String(i)}.`);
    }
    const o = new Map(this.retimings.get(t) ?? []);
    for (const [r, i] of Object.entries(n))
      i === null ? o.delete(r) : o.set(r, i);
    o.size === 0 ? this.retimings.delete(t) : this.retimings.set(t, o), this.stepsCache = null;
  }
  setTheme(t) {
    this.guard(), this.themeSetting = yl(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = wl(t), this.applyMotion();
  }
  select(t) {
    return this.guard(), this.viewer.select(Jo(t));
  }
  clearSelection() {
    this.guard(), this.viewer.select([]);
  }
  getSelection() {
    return this.guard(), this.viewer.payload();
  }
  point(t, n = {}) {
    if (this.guard(), typeof n != "object" || n === null) throw new TypeError("The options of point must be an object: { text?: string, zoom?: boolean }.");
    return this.viewer.point(Jo(t), n);
  }
  clearPoint() {
    this.guard(), this.viewer.clearPoint();
  }
  fit(t) {
    return this.guard(), this.viewer.fit(t === void 0 ? void 0 : Jo(t));
  }
  setSelectHandler(t) {
    this.viewer.onSelect = t;
  }
  on(t, n) {
    if (this.guard(), !bl.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${bl.join(", ")}.`);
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
    const s = this.hasSize(), o = Math.max(0, t), r = Math.max(0, n);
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
    this.destroyed || this.frameHandle || !this.hasSize() || (this.frameHandle = this.host.requestFrame((t) => this.tick(t)));
  }
  tick(t) {
    if (this.frameHandle = 0, this.destroyed) return;
    this.running && this.lastTime !== null && this.advance(Math.max(0, t - this.lastTime)), this.lastTime = this.running ? t : null;
    const n = this.drawNow(), s = this.pending;
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, Qh(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
  }
  advance(t) {
    let n = t;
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
  goTo(t, n, s) {
    const o = this.current;
    this.setStep(t, { animate: n }), this.current === t && t !== o && s !== null && (this.runWithin = s);
  }
  viewport(t) {
    let n = this.titleInsets.get(t.index);
    return n === void 0 && (n = bs(t.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(t.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: Ch.pad };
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
    const o = t >= 0 ? this.program.at(t).step : -1, r = this.viewer.frame(n, o, this.t, this.timeline, this.motion), i = this.viewport(n), a = this.cameraFor(s.view, r, o, i), l = { step: o, frame: r }, c = this.viewer.camera(a.view, s.view, l, i), h = this.viewer.steering(), d = h ? 1 : r.common.camera.fade, u = this.timeline.byId.get("scene"), f = t > 0 && u !== void 0 && this.t < u.start + u.duration, p = f ? ne(u, this.t) : 1, m = [...r.common.titles], g = [], b = f ? this.program.sceneOf(t - 1) : null;
    for (const [w, M] of this.views)
      w !== n.index && w !== b?.index && C(M.view.element, "visibility", "hidden");
    if (b && b.index !== n.index) {
      const w = this.views.get(b.index);
      if (w) {
        const M = this.program.at(t - 1).step, O = b.engine.leaving(M, this.t, this.motion), S = this.viewport(b), T = hs(w.view.bounds(O.common.camera.to, { step: M, frame: O }), S);
        this.place(w, T, 1, S), C(w.view.element, "visibility", null), q(w.view.element, 1 - p), w.view.draw(O, { zoom: T.zoom, fromZoom: T.zoom, toZoom: T.zoom, p: 1 }), m.push(...O.common.titles.map((_) => ({ ..._, opacity: _.opacity * (1 - p) })));
        for (const _ of O.common.callouts) g.push({ frame: { ..._, opacity: _.opacity * (1 - p) }, placed: w, at: { step: M, frame: O }, camera: T, target: T, viewport: S });
      }
    }
    const y = r.common.camera.p, k = !h && this.running && !f && r.common.camera.fade >= 1 && y > 0 && y < 1, v = h ? c : k ? a.from : a.view;
    this.place(s, v, d, i), this.composite(k ? { from: a.from, view: a.view, viewport: i } : null), C(s.view.element, "visibility", null), q(s.view.element, p), s.view.draw(r, h ? { zoom: c.zoom, fromZoom: c.zoom, toZoom: c.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: y }), this.crossFade(s, a.from, d, i), this.hud.drawTitles(m, this.width);
    for (const w of r.common.callouts) {
      const M = w.step === o ? a.to : a.from;
      g.push({ frame: w, placed: s, at: l, camera: c, target: M, viewport: i });
    }
    return this.drawNotes(g), this.viewer.draw(s.view, l, c, i, h ? !this.viewer.busy() : y >= 1), r.loops === !0;
  }
  cameraFor(t, n, s, o) {
    const r = n.common.camera, i = hs(t.bounds(r.from, { step: s - 1, frame: n }), o), a = hs(t.bounds(r.to, { step: s, frame: n }), o);
    return { view: Lh(i, a, r.p, o), from: i, to: a };
  }
  place(t, n, s, o) {
    const r = jn(n, o);
    C(t.view.world, "transform", Kt(r.x, r.y, r.scale)), q(t.view.world, Math.min(1, Math.max(0, s))), s >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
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
      const o = jn(t.from, t.viewport), r = jn(t.view, t.viewport), i = r.scale / o.scale, a = r.x - i * o.x, l = r.y - i * o.y;
      n = `translate(${$(a)}px, ${$(l)}px) scale(${String(Math.round(i * 1e6) / 1e6)})`, s = Kt(-a / i, -l / i, 1 / i);
    }
    C(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, n, s, o) {
    if (s >= 1) return;
    const r = t.view.content.cloneNode(!0), i = jn(n, o), a = z(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Kt(i.x, i.y, i.scale) });
    q(a, 1 - s), a.appendChild(r), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, n, s, o) {
    const r = `${String(t.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, i = this.placements.get(r);
    if (i) return i;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(r, a);
    const l = n >= 0 ? t.scene.scene.steps[n] : void 0, c = l?.callout ?? [];
    if (c.length === 0) return a;
    const h = t.view, d = { step: n, frame: null }, u = (y) => {
      const k = bn(s, o, y.x, y.y);
      return { x: k.x, y: k.y, width: y.width * s.zoom, height: y.height * s.zoom };
    }, f = h.obstacles(n), p = {
      rects: f.rects.map(u),
      lines: f.lines.map((y) => y.map((k) => bn(s, o, k.x, k.y)))
    };
    (this.titleInsets.get(t.scene.index) ?? 0) > 0 && p.rects.push({ x: 0, y: 0, width: Math.min(this.width, $t.titleMax + 40), height: $t.titleY + 44 });
    const m = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 }, g = [], b = (l?.focus ?? []).flatMap((y) => {
      const k = h.anchor(y, d);
      return k ? [u(k)] : [];
    });
    return c.forEach((y, k) => {
      const v = h.anchor(y.at, d);
      if (!v) return;
      const w = u(v), M = this.hud.place(y.text, w, p, g, m, b);
      g.push({ bubble: { x: w.x + w.width / 2 + M.dx, y: w.y + w.height / 2 + M.dy, width: M.width, height: M.height }, leader: this.hud.leader(w, M) }), a.set(`callout:${String(n)}:${String(k)}`, M);
    }), a;
  }
  screenObstacles(t, n, s, o, r) {
    const i = t.obstacles(n), a = {
      rects: i.rects.map((l) => {
        const c = bn(s, o, l.x, l.y);
        return { x: c.x, y: c.y, width: l.width * s.zoom, height: l.height * s.zoom };
      }),
      lines: i.lines.map((l) => l.map((c) => bn(s, o, c.x, c.y)))
    };
    return (this.titleInsets.get(r) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, $t.titleMax + 40), height: $t.titleY + 44 }), a;
  }
  placeNote(t, n, s, o, r, i) {
    const a = this.program.sceneOf(this.current).index, l = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, n, this.screenObstacles(s, o, r, i, a), [], l);
  }
  drawNotes(t) {
    const n = /* @__PURE__ */ new Set();
    for (const s of t) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), r = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !r) continue;
      const i = bn(s.camera, s.viewport, r.x, r.y);
      this.hud.drawNote(s.frame, { x: i.x, y: i.y, width: r.width * s.camera.zoom, height: r.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function Jo(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function yl(e) {
  if (!f1.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function wl(e) {
  if (!p1.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function b1(e, t) {
  if (!(e instanceof Co)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function v1(e, t, n, s) {
  if (!(e instanceof Co)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, n, s);
}
function y1(e, t, n, s = {}) {
  return new Co(e, t, n, s, ui(n));
}
function w1(e, t, n, s = {}) {
  return new Co(e, t, n, s);
}
function O1(e, t, n = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return w1(Gh(e.ownerDocument), e, t, n);
}
const x1 = 900;
function Qo(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function tr() {
  return [...vs.keys()];
}
function k1(e) {
  const t = [];
  if (!Qo(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = e.template;
  if (typeof n != "string")
    t.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${vt(tr())}.` });
  else if (!vs.has(n)) {
    const s = wo.includes(n), o = s ? void 0 : oe(n, tr());
    t.push({
      path: "template",
      message: s ? `The template ${A(n)} is not drawn by this build of the library.` : `Unknown template ${A(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${vt(tr())}.`
    });
  }
  if (!Qo(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in e.data && t.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(e))
    S1.has(s) || t.push({ path: sn([s]), message: `A visual has no field ${A(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${A(s)} into "data" if it belongs to the scene, or remove it.` });
  return Qo(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function $1(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const M1 = /* @__PURE__ */ new Set(["template", "steps"]), S1 = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function _1(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), n = t?.[1] ?? "", s = t?.[2] ?? "";
  return M1.has(n) ? e : n === "" ? `data${e}` : `data.${n}${s}`;
}
function er(e) {
  return e.map((t) => ({ ...t, path: _1(t.path) }));
}
function Hh(e) {
  const t = k1(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const n = Rh($1(e));
  return n.ok ? { ok: !0, value: n.value, warnings: er(n.warnings) } : { ok: !1, issues: er(n.issues), warnings: er(n.warnings) };
}
function E1(e, t, n, s) {
  const o = Hh(n);
  if (!o.ok) throw new Rr(o.issues, o.warnings);
  const r = s.theme, i = y1(e, t, o.value, { theme: r, step: -1 }), a = s.onSelect;
  typeof a == "function" && b1(i, (c) => a(c));
  const l = s.fullLength === !0 ? null : x1;
  return {
    viz: i,
    goTo(c, h) {
      v1(i, c, h.animate, l);
    },
    destroy() {
      i.destroy();
    }
  };
}
function T1(e, t, n) {
  const s = Hh(e);
  if (!s.ok) throw new Rr(s.issues, s.warnings);
  const o = ui(s.value), r = n ?? o.length - 1;
  if (typeof r != "number" || !Number.isInteger(r) || r < -1 || r >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(r)}.`);
  if (typeof t != "string") return null;
  const i = o.sceneOf(r), a = i.engine.selection;
  if (!a) return null;
  const l = r >= 0 ? o.at(r).step : -1;
  return Ux(i.scene, a, { index: r, step: l, sceneNumber: i.index + 1, sceneCount: o.scenes.length }, t);
}
function A1(e, t, n) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return E1(Gh(e.ownerDocument), e, t, n);
}
export {
  Rr as VizValidationError,
  O1 as createViz,
  T1 as describeElement,
  z1 as listSteps,
  A1 as mount,
  Rh as validateScene,
  Hh as validateVisual
};
