const eu = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
function sn(e) {
  let t = "";
  for (const n of e)
    typeof n == "number" ? t += `[${n}]` : eu.test(n) ? t += t === "" ? n : `.${n}` : t += `[${JSON.stringify(n)}]`;
  return t;
}
class Pi {
  errors;
  warnings;
  prefix;
  constructor(t = [], n = [], s = []) {
    this.prefix = t, this.errors = n, this.warnings = s;
  }
  error(t, n, s) {
    this.errors.push(fr([...this.prefix, ...t], n, s));
  }
  warn(t, n, s) {
    this.warnings.push(fr([...this.prefix, ...t], n, s));
  }
  child(t) {
    return new Pi([...this.prefix, ...t], this.errors, this.warnings);
  }
  get failed() {
    return this.errors.length > 0;
  }
}
function fr(e, t, n) {
  const s = { path: sn(e), message: t };
  return n !== void 0 && (s.hint = n), s;
}
class Ii extends Error {
  issues;
  warnings;
  constructor(t, n = []) {
    const s = t[0], o = s ? `${s.path === "" ? "(root)" : s.path}: ${s.message}` : "Invalid input.", i = t.length > 1 ? ` (and ${t.length - 1} more)` : "";
    super(`Invalid visual. ${o}${i}`), this.name = "VizValidationError", this.issues = t, this.warnings = n;
  }
}
function nu(e, t) {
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
function mt(e) {
  return e > 0 ? e >= 1 ? 1 : e : 0;
}
function Rt(e, t, n) {
  return e + (t - e) * n;
}
function fe(e, t, n) {
  return { from: e, to: t, p: e === t ? 1 : n };
}
const su = ["appear", "disappear", "set", "mark", "focus", "pulse", "callout", "title", "camera", "open", "packet", "message", "token"], ou = ["insert", "update", "delete", "addColumn", "removeColumn"], Et = {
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
function Ci(e = []) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const s of su) t.set(s, n++);
  for (const s of e) t.has(s) || t.set(s, n++);
  for (const s of ou) t.set(s, n);
  return n++, t.set("scene", n), t;
}
const iu = Ci();
function $l(e, t = {}) {
  const n = t.retiming ?? /* @__PURE__ */ new Map(), s = t.motion ?? "full", o = t.kinds ?? iu, i = e.some((v) => v.timing.at === "lead") ? Et.lead : 0, r = e.some((v) => v.kind === "appear") ? i + Et.main : i, a = /* @__PURE__ */ new Map();
  let l = r, c = r, h = r, d = !0;
  for (const v of e) {
    const w = v.timing;
    switch (w.at) {
      case "lead":
        a.set(v.id, { seed: v, start: 0, duration: Et.lead });
        break;
      case "t0":
        a.set(v.id, { seed: v, start: i, duration: w.duration });
        break;
      case "t1":
        a.set(v.id, { seed: v, start: r, duration: w.duration });
        break;
      case "mover":
        a.set(v.id, { seed: v, start: r, duration: w.segments.reduce((M, z) => M + z.duration, 0) });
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
      for (const z of w.segments) {
        M += z.duration;
        for (const S of z.arrives) f(S, M);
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
      !n.has(v.seed.id) && (v.seed.timing.at === "message" || p.has(v.seed.id)) && (v.start = i), v.duration = Et.reduced;
  const m = (v) => o.get(v.kind) ?? 1e3, g = [...a.values()].sort((v, w) => v.start - w.start || m(v.seed) - m(w.seed) || v.seed.stepOrder - w.seed.stepOrder || v.seed.sceneOrder - w.seed.sceneOrder || ru(v.seed.id, w.seed.id)).map((v) => ({ id: v.seed.id, kind: v.seed.kind, targets: [...v.seed.targets], start: v.start, duration: v.duration }));
  let b = 0, y = 1 / 0, k = -1 / 0;
  for (const v of g)
    b = Math.max(b, v.start + v.duration), a.get(v.id)?.seed.timing.at === "packet" && (y = Math.min(y, v.start), k = Math.max(k, v.start + v.duration));
  return {
    motion: s,
    actions: g,
    byId: new Map(g.map((v) => [v.id, v])),
    runEnd: b,
    t0: i,
    t1: r,
    waiting: p,
    packetSpan: y === 1 / 0 ? null : { p0: y, p1: k }
  };
}
function ru(e, t) {
  return e < t ? -1 : e > t ? 1 : 0;
}
function ne(e, t) {
  return e ? e.duration <= 0 ? t >= e.start ? 1 : 0 : mt((t - e.start) / e.duration) : 1;
}
function au(e, t, n) {
  if (n < t.start) return null;
  const s = e.runEnd;
  if (n < s || e.packetSpan === null) return n - t.start;
  const { p0: o, p1: i } = e.packetSpan, r = s + Et.pause;
  if (n < r) return n - t.start;
  const a = i - o + Et.pause, l = Math.floor((n - r) / a), c = t.start - o, h = n - (r + l * a) - c;
  return h >= 0 ? h : l > 0 ? h + a : n - t.start;
}
function lu(e) {
  return e === "reduced" ? Et.reduced : Et.leave;
}
function $n(e, t) {
  return 1 - mt(e / (t === "reduced" ? Et.reduced : Et.leave));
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
function ii(e) {
  const t = Object.values(e).filter((s) => typeof s == "number");
  return Object.entries(e).filter(([s, o]) => t.indexOf(+s) === -1).map(([s, o]) => o);
}
function pr(e, t = "|") {
  return e.map((n) => zl(n)).join(t);
}
function ri(e, t) {
  return typeof t == "bigint" ? t.toString() : t;
}
class cu {
  constructor(t) {
    this._getter = t, this._value = void 0;
  }
  get value() {
    const t = this._getter;
    return t !== void 0 && (this._value = t(), this._getter = void 0), this._value;
  }
}
function ji(e) {
  return new cu(e);
}
function hu(e) {
  return e == null;
}
function Li(e) {
  const t = e.startsWith("^") ? 1 : 0, n = e.endsWith("$") ? e.length - 1 : e.length;
  return e.slice(t, n);
}
function uu(e, t) {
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
function Ml(e) {
  const t = Object.getOwnPropertyDescriptor(e, "shape");
  return t?.get ? t.get.raw : t?.value;
}
function De(e) {
  return Ml(e._zod.def) ?? e._zod.def.shape;
}
function Sl(e, t, n) {
  Object.defineProperty(e, t, {
    get() {
      const s = n();
      return hn(this, t, s), s;
    },
    enumerable: !0,
    configurable: !0
  });
}
function _l(e, t, n) {
  t in e ? hn(e, t, n) : e[t] = n;
}
function Mn(e, t, n, s) {
  const o = De(t);
  for (const i of n) {
    const r = Object.getOwnPropertyDescriptor(o, i);
    r.enumerable && (r.get ? Sl(e, i, () => {
      const a = t._zod.def.shape[i];
      return s ? s(a, i) : a;
    }) : _l(e, i, s ? s(r.value, i) : r.value));
  }
}
function du(e, t) {
  for (const n of Reflect.ownKeys(t)) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.enumerable && (s.get ? Sl(e, n, () => t[n]) : _l(e, n, s.value));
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
function fu(e) {
  return JSON.stringify(e);
}
function pu(e) {
  return e.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
const El = "captureStackTrace" in Error ? Error.captureStackTrace : (...e) => {
};
function Xs(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
const mu = /* @__PURE__ */ ji(() => {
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
function Ol(e) {
  return Dn(e) ? { ...e } : Array.isArray(e) ? [...e] : e instanceof Map ? new Map(e) : e instanceof Set ? new Set(e) : e;
}
const gu = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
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
function zl(e) {
  return typeof e == "bigint" ? e.toString() + "n" : typeof e == "string" ? `"${e}"` : `${e}`;
}
function bu(e) {
  return Object.keys(e).filter((t) => e[t]._zod.optin !== void 0 && e[t]._zod.optout === "optional");
}
const Tl = {
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-34028234663852886e22, 34028234663852886e22],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}, vu = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function yu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  const i = {};
  return Mn(i, e, Mo(e, t)), un(e, pe(n, { shape: i, checks: [] }));
}
function Mo(e, t) {
  const n = De(e), s = [];
  for (const o of Reflect.ownKeys(t)) {
    if (!Object.getOwnPropertyDescriptor(n, o)?.enumerable)
      throw new Error(`Unrecognized key: "${String(o)}"`);
    t[o] && s.push(o);
  }
  return s;
}
function wu(e, t) {
  const n = e._zod.def, s = n.checks;
  if (s && s.length > 0)
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  const i = new Set(Mo(e, t)), r = {};
  return Mn(r, e, Reflect.ownKeys(De(e)).filter((a) => !i.has(a))), un(e, pe(n, { shape: r, checks: [] }));
}
function xu(e, t) {
  if (!Dn(t))
    throw new Error("Invalid input to extend: expected a plain object");
  const n = e._zod.def.checks;
  if (n && n.length > 0) {
    const o = De(e);
    for (const i of Reflect.ownKeys(t))
      if (Object.getOwnPropertyDescriptor(o, i) !== void 0)
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
  }
  return un(e, pe(e._zod.def, { shape: Rl(e, t) }));
}
function Rl(e, t) {
  const n = {};
  return Mn(n, e, Reflect.ownKeys(De(e))), du(n, t), n;
}
function ku(e, t) {
  if (!Dn(t))
    throw new Error("Invalid input to safeExtend: expected a plain object");
  return un(e, pe(e._zod.def, { shape: Rl(e, t) }));
}
function $u(e, t) {
  if (!t?._zod?.def)
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  if (e._zod.def.checks?.length)
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  const n = {};
  Mn(n, e, Reflect.ownKeys(De(e))), Mn(n, t, Reflect.ownKeys(De(t)));
  const s = pe(e._zod.def, {
    shape: n,
    get catchall() {
      return t._zod.def.catchall;
    },
    checks: t._zod.def.checks ?? []
  });
  return un(e, s);
}
function mr(e, t, n, s = "partial") {
  const i = t._zod.def.checks;
  if (i && i.length > 0)
    throw new Error(`.${s}() cannot be used on object schemas containing refinements`);
  const a = n ? new Set(Mo(t, n)) : void 0, l = {};
  return Mn(l, t, Reflect.ownKeys(De(t)), e && ((c, h) => a && !a.has(h) ? c : new e({ type: "optional", innerType: c }))), un(t, pe(t._zod.def, { shape: l, checks: [] }));
}
function Mu(e, t, n) {
  const s = n ? new Set(Mo(t, n)) : void 0, o = {};
  return Mn(o, t, Reflect.ownKeys(De(t)), (i, r) => (
    // overwrite with non-optional
    s && !s.has(r) ? i : new e({ type: "nonoptional", innerType: i })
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
function Su(e, t = 0) {
  if (e.aborted === !0)
    return !0;
  for (let n = t; n < e.issues.length; n++)
    if (e.issues[n]?.continue === !1)
      return !0;
  return !1;
}
function In(e, t) {
  return t.map((n) => {
    var s;
    return (s = n).path ?? (s.path = []), n.path.unshift(e), n;
  });
}
function Xn(e) {
  return typeof e == "string" ? e : e?.message;
}
function gr(e) {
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
function on(e, t, n) {
  var s;
  const o = e.inst?._zod?.traits;
  o?.has("$ZodType") && (o.has("$ZodCheck") ? (s = e).schema ?? (s.schema = e.inst) : e.schema = e.inst);
  const i = e.schema !== e.inst ? e.schema?._zod.def?.error : void 0, r = e.message ? e.message : Xn(e.inst?._zod.def?.error?.(e)) ?? Xn(i?.(e)) ?? Xn(t?.error?.(e)) ?? Xn(n.customError?.(e)) ?? Xn(n.localeError?.(e)) ?? "Invalid input", a = {};
  for (const l of Object.keys(e))
    l === "inst" || l === "schema" || l === "continue" || l === "input" || l === "__proto__" || (a[l] = e[l]);
  return a.path ?? (a.path = []), a.message = r, t?.reportInput && (a.input = e.input), a;
}
const _u = /[\uD800-\uDBFF]/;
function Ni(e) {
  const t = e.length;
  if (!_u.test(e))
    return t;
  let n = t;
  for (let s = 0; s < t - 1; s++)
    (e.charCodeAt(s) & 64512) === 55296 && (e.charCodeAt(s + 1) & 64512) === 56320 && (n--, s++);
  return n;
}
function Zi(e) {
  return Array.isArray(e) ? "array" : typeof e == "string" ? "string" : "unknown";
}
function Eu(e) {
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
function Ou(e, t) {
  for (const n in t) {
    const s = Object.getOwnPropertyDescriptor(t, n);
    s.get ? Object.defineProperty(e, n, { ...s, enumerable: !1 }) : zu(e, n, s.value);
  }
}
function rn(e, t, n, s = !0) {
  return Object.defineProperty(e, t, { configurable: !0, writable: !0, enumerable: s, value: n }), n;
}
function Al(e, t, n) {
  return rn(e, t, n, !1);
}
function Pl(e, t) {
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
function zu(e, t, n) {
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
function Tu(e, t) {
  const n = Object.getPrototypeOf(e);
  return t in n ? void 0 : n;
}
let Zo, Ve = !1;
const Ru = {
  configurable: !0,
  get() {
    Ve = !0;
  }
};
function kt(e, t, n) {
  const s = Object.getPrototypeOf(e._zod);
  if (t in s && Zo !== e._zod) {
    Zo = void 0;
    return;
  }
  Zo = e._zod, Object.defineProperty(s, t, {
    configurable: !0,
    get() {
      Object.defineProperty(this, t, Ru);
      const o = Ve;
      Ve = !1;
      try {
        const i = n(this);
        return Ve ? delete this[t] : Object.defineProperty(this, t, { configurable: !0, writable: !0, value: i }), Ve = Ve || o, i;
      } catch (i) {
        throw delete this[t], Ve = Ve || o, i;
      }
    },
    set(o) {
      Object.defineProperty(this, t, { configurable: !0, writable: !0, value: o });
    }
  });
}
function Au(e, t, n, s) {
  const o = Tu(e, t);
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
const Pu = "~constantCatch";
function Iu(e) {
  const t = () => e;
  return t[Pu] = !0, t;
}
var br;
const Do = { value: void 0, enumerable: !1 };
let vr = "captureStackTrace" in Error ? Error : null;
function Cu(e) {
  const t = vr;
  if (t) {
    const n = t.stackTraceLimit;
    if (typeof n == "number") {
      try {
        t.stackTraceLimit = 0;
      } catch {
        return vr = null, new e();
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
  function i(u) {
    this.def = u, this.constr = d, this.traits = /* @__PURE__ */ new Set();
  }
  i.prototype = o;
  const r = n, a = r && /* @__PURE__ */ new WeakSet();
  function l(u, f) {
    if (u._zod) {
      if (u._zod.traits.has(e))
        return;
    } else {
      Do.value = new i(f);
      try {
        Object.defineProperty(u, "_zod", Do);
      } finally {
        Do.value = void 0;
      }
    }
    if (u._zod.traits.add(e), t(u, f), a) {
      const m = Object.getPrototypeOf(u), g = u._zod.constr.prototype;
      let b = m;
      for (; b && b !== g; )
        b = Object.getPrototypeOf(b);
      const y = b ?? m;
      a.has(y) || (a.add(y), Ou(y, r));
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
    const f = s?.Parent ? Cu(h) : this;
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
class Il extends Error {
  constructor(t) {
    super(`Encountered unidirectional transform during encode: ${t}`), this.name = "ZodEncodeError";
  }
}
(br = globalThis).__zod_globalConfig ?? (br.__zod_globalConfig = {});
const Ee = globalThis.__zod_globalConfig;
function je(e) {
  return e && Object.assign(Ee, e), Ee;
}
function ju() {
  const e = this._zod;
  return e.message ?? (e.message = JSON.stringify(e.def, ri, 2)), e.message;
}
function Lu(e) {
  this._zod.message = e;
}
const Nu = {
  get: ju,
  set: Lu,
  enumerable: !0,
  configurable: !0
}, Fo = { value: void 0, enumerable: !1 }, yr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]), Zu = (e, t) => {
  e.name = "$ZodError", Fo.value = t, Object.defineProperty(e, "issues", Fo), Fo.value = void 0, Object.defineProperty(e, "message", Nu);
  const n = Object.getPrototypeOf(e);
  yr.has(n) || (yr.add(n), Object.defineProperty(n, "toString", {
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
}, Du = L("$ZodError", Zu);
function Fu(e, t, n) {
  return Object.prototype.hasOwnProperty.call(e, t) || (t === "__proto__" ? Object.defineProperty(e, t, { value: n(), writable: !0, enumerable: !0, configurable: !0 }) : e[t] = n()), e[t];
}
function Wu(e, t = (n) => n.message) {
  const n = {}, s = [];
  for (const o of e.issues)
    o.path.length > 0 ? Fu(n, o.path[0], () => []).push(t(o)) : s.push(t(o));
  return { formErrors: s, fieldErrors: n };
}
function Gu(e, t = (n) => n.message) {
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
            const h = a[c], d = c === a.length - 1;
            if (h === "_errors") {
              d && l._errors.push(t(r)), c++;
              continue;
            }
            Object.prototype.hasOwnProperty.call(l, h) || Object.defineProperty(l, h, {
              value: { _errors: [] },
              enumerable: !0,
              writable: !0,
              configurable: !0
            });
            const u = l[h];
            d && u._errors.push(t(r)), l = u, c++;
          }
        }
      }
  };
  return s(e), n;
}
function So(e, t) {
  return { callee: t?.callee ?? e, Err: t?.Err };
}
const Di = (e) => {
  const t = (n, s, o, i) => {
    const r = o ? { ...o, async: !1 } : { async: !1 }, a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise)
      throw new wn();
    if (a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => on(c, r, je())));
      throw El(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Fi = (e) => {
  const t = async (n, s, o, i) => {
    const r = o ? { ...o, async: !0 } : { async: !0 };
    let a = n._zod.run({ value: s, issues: [] }, r);
    if (a instanceof Promise && (a = await a), a.issues.length) {
      const l = new (i?.Err ?? e)(a.issues.map((c) => on(c, r, je())));
      throw El(l, i?.callee ?? t), l;
    }
    return a.value;
  };
  return t;
}, Wi = (e) => (t, n, s) => {
  const o = s ? { ...s, async: !1 } : { async: !1 }, i = t._zod.run({ value: n, issues: [] }, o);
  if (i instanceof Promise)
    throw new wn();
  return i.issues.length ? Cl(e, i.issues, o) : { success: !0, data: i.value };
};
function Cl(e, t, n) {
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
const Gi = (e) => async (t, n, s) => {
  const o = s ? { ...s, async: !0 } : { async: !0 };
  let i = t._zod.run({ value: n, issues: [] }, o);
  return i instanceof Promise && (i = await i), i.issues.length ? Cl(e, i.issues, o) : { success: !0, data: i.value };
}, Hu = /* @__PURE__ */ Symbol.for("zod.compile.invalid"), Bu = /* @__PURE__ */ Symbol.for("zod.compile.fallback"), Uu = ((e, t, n) => {
  const s = e._zod.bag.validator;
  if (s !== void 0) {
    if (s(t) !== Hu)
      return !0;
    if (s.definite === !0 && n === void 0)
      return !1;
  }
  return Vu(e, t, n);
});
function Vu(e, t, n) {
  const s = n ? { ...n, async: !1, abortEarly: !0 } : { async: !1, abortEarly: !0 }, o = e._zod.bag.fallbackRun;
  let i;
  if (o ? (s[Bu] = !0, i = o({ value: t, issues: [] }, s)) : i = e._zod.run({ value: t, issues: [] }, s), i instanceof Promise)
    throw new wn();
  return i.issues.length === 0;
}
const qu = async (e, t, n) => {
  const s = n ? { ...n, async: !0, abortEarly: !0 } : { async: !0, abortEarly: !0 };
  let o = e._zod.run({ value: t, issues: [] }, s);
  return o instanceof Promise && (o = await o), o.issues.length === 0;
}, Xu = (e) => {
  const t = Di(e), n = (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return t(s, o, a, So(n, r));
  };
  return n;
}, Yu = (e) => {
  const t = Di(e), n = (s, o, i, r) => t(s, o, i, So(n, r));
  return n;
}, Ku = (e) => {
  const t = Fi(e), n = async (s, o, i, r) => {
    const a = i ? { ...i, direction: "backward" } : { direction: "backward" };
    return await t(s, o, a, So(n, r));
  };
  return n;
}, Ju = (e) => {
  const t = Fi(e), n = async (s, o, i, r) => await t(s, o, i, So(n, r));
  return n;
}, Qu = (e) => (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Wi(e)(t, n, o);
}, td = (e) => (t, n, s) => Wi(e)(t, n, s), ed = (e) => async (t, n, s) => {
  const o = s ? { ...s, direction: "backward" } : { direction: "backward" };
  return Gi(e)(t, n, o);
}, nd = (e) => async (t, n, s) => Gi(e)(t, n, s), sd = /^[cC][0-9a-z]{6,}$/, od = /^[0-9a-z]+$/, id = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/, rd = /^[0-9a-vA-V]{20}$/, ad = /^[A-Za-z0-9]{27}$/, ld = /^[a-zA-Z0-9_-]{21}$/;
function cd(e) {
  return new RegExp(`^[a-zA-Z0-9_-]{${e}}$`);
}
const hd = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/, ud = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/, wr = (e) => e ? new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${e}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`) : /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/, dd = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/, fd = "^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$";
function pd() {
  return new RegExp(fd, "u");
}
const md = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/, gd = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/, bd = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/, vd = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/, yd = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/, wd = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/, xd = /^https?$/, kd = /^\+[1-9]\d{6,14}$/, jl = "(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))";
function $d(e) {
  return new RegExp(`^${e}$`);
}
const Md = /* @__PURE__ */ $d(jl);
function li(e) {
  const t = "(?:[01]\\d|2[0-3]):[0-5]\\d";
  return typeof e.precision == "number" ? e.precision === -1 ? `${t}` : e.precision === 0 ? `${t}:[0-5]\\d` : `${t}:[0-5]\\d\\.\\d{${e.precision}}` : e.seconds ? `${t}:[0-5]\\d(?:\\.\\d+)?` : `${t}(?::[0-5]\\d(?:\\.\\d+)?)?`;
}
function Sd(e) {
  return new RegExp(`^${li(e)}$`);
}
function _d(e) {
  const t = ["Z"];
  e.offset && t.push("([+-](?:[01]\\d|2[0-3]):[0-5]\\d)");
  const n = `${li({ precision: e.precision, seconds: !0 })}(?:${t.join("|")})`, s = e.local ? `${n}|${li({ precision: e.precision })}` : n;
  return new RegExp(`^${jl}T(?:${s})$`);
}
const Ed = /^[\s\S]{0,}$/, Od = /^-?\d+$/, Hi = /^-?\d+(?:\.\d+)?$/, zd = /^(?:true|false)$/i, Td = /^null$/i, Rd = /^[^A-Z]*$/, Ad = /^[^a-z]*$/, de = /* @__PURE__ */ L("$ZodCheck", (e, t) => {
  var n;
  e._zod ?? (e._zod = {}), e._zod.def = t, (n = e._zod).onattach ?? (n.onattach = []);
}), Bi = (e) => {
  const t = e.value;
  return !hu(t) && t.length !== void 0;
}, Ys = {
  number: "number",
  bigint: "bigint",
  object: "date"
}, Ll = /* @__PURE__ */ L("$ZodCheckLessThan", (e, t) => {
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
}), Nl = /* @__PURE__ */ L("$ZodCheckGreaterThan", (e, t) => {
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
}), Pd = /* @__PURE__ */ L("$ZodCheckMultipleOf", (e, t) => {
  de.init(e, t), e._zod.check = (n) => {
    if (typeof n.value != typeof t.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    (typeof n.value == "bigint" ? (
      // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
      t.value !== BigInt(0) && n.value % t.value === BigInt(0)
    ) : uu(n.value, t.value) === 0) || n.issues.push({
      origin: typeof n.value,
      code: "not_multiple_of",
      divisor: t.value,
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Id = /* @__PURE__ */ L("$ZodCheckNumberFormat", (e, t) => {
  de.init(e, t), t.format = t.format || "float64";
  const n = t.format?.includes("int"), s = n ? "int" : "number", [o, i] = Tl[t.format];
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
}), Cd = /* @__PURE__ */ L("$ZodCheckMaxLength", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Bi), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i > t.maximum ? Ni(o) : i) <= t.maximum)
      return;
    const a = Zi(o);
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
}), jd = /* @__PURE__ */ L("$ZodCheckMinLength", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Bi), e._zod.check = (s) => {
    const o = s.value, i = o.length;
    if ((typeof o == "string" && i >= t.minimum && i < t.minimum * 2 ? Ni(o) : i) >= t.minimum)
      return;
    const a = Zi(o);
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
}), Ld = /* @__PURE__ */ L("$ZodCheckLengthEquals", (e, t) => {
  var n;
  de.init(e, t), (n = e._zod.def).when ?? (n.when = Bi), e._zod.check = (s) => {
    const o = s.value, i = o.length, r = typeof o == "string" && i >= t.length && i <= t.length * 2 ? Ni(o) : i;
    if (r === t.length)
      return;
    const a = Zi(o), l = r > t.length;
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
}), Nd = /* @__PURE__ */ L("$ZodCheckRegex", (e, t) => {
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
}), Zd = /* @__PURE__ */ L("$ZodCheckLowerCase", (e, t) => {
  t.pattern ?? (t.pattern = Rd), _o.init(e, t);
}), Dd = /* @__PURE__ */ L("$ZodCheckUpperCase", (e, t) => {
  t.pattern ?? (t.pattern = Ad), _o.init(e, t);
}), Fd = /* @__PURE__ */ L("$ZodCheckIncludes", (e, t) => {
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
}), Wd = /* @__PURE__ */ L("$ZodCheckStartsWith", (e, t) => {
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
}), Gd = /* @__PURE__ */ L("$ZodCheckEndsWith", (e, t) => {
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
}), Hd = /* @__PURE__ */ L("$ZodCheckOverwrite", (e, t) => {
  de.init(e, t), e._zod.check = (n) => {
    n.value = t.tx(n.value);
  };
});
class Bd {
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
const Ud = {
  major: 4,
  minor: 6,
  patch: 7
}, Ot = /* @__PURE__ */ L("$ZodType", (e, t) => {
  var n;
  e ?? (e = {}), e._zod.def = t, e._zod.bag = e._zod.bag || {}, e._zod.version = Ud;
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
      let h = Ne(a), d;
      for (const u of l) {
        if (u._zod.def.when) {
          if (Su(a) || !u._zod.def.when(a))
            continue;
        } else if (h)
          continue;
        const f = a.issues.length, p = u._zod.check(a);
        if (p instanceof Promise && c?.async === !1)
          throw new wn();
        if (d || p instanceof Promise)
          d = (d ?? Promise.resolve()).then(async () => {
            await p, a.issues.length !== f && (ai(a.issues, f, e), h || (h = Ne(a, f)));
          });
        else {
          if (a.issues.length === f)
            continue;
          ai(a.issues, f, e), h || (h = Ne(a, f));
        }
      }
      return d ? d.then(() => a) : a;
    }, r = (a, l, c) => {
      if (Ne(a))
        return a.aborted = !0, a;
      const h = i(l, o, c);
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
        return h instanceof Promise ? h.then((d) => r(d, a, l)) : r(h, a, l);
      }
      const c = e._zod.parse(a, l);
      if (c instanceof Promise) {
        if (l.async === !1)
          throw new wn();
        return c.then((h) => i(h, o, l));
      }
      return i(c, o, l);
    };
  }
}, {
  // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
  get "~standard"() {
    return Al(this, "~standard", Dl(this));
  },
  set "~standard"(e) {
    rn(this, "~standard", e);
  }
}), Zl = (e, t) => e.issues.length ? { issues: e.issues.map((n) => on(n, t, je())) } : { value: e.value };
async function Vd(e, t) {
  const n = { async: !0 };
  return Zl(await e._zod.run({ value: t, issues: [] }, n), n);
}
function Dl(e) {
  return {
    validate: (t) => {
      const n = { async: !1 };
      try {
        const s = e._zod.run({ value: t, issues: [] }, n);
        if (!(s instanceof Promise))
          return Zl(s, n);
      } catch {
      }
      return Vd(e, t);
    },
    vendor: "zod",
    version: 1
  };
}
const Ui = /* @__PURE__ */ L("$ZodString", (e, t) => {
  Ot.init(e, t), e._zod.pattern = t.pattern ?? Ed, e._zod.parse = (n, s) => {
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
}), zt = /* @__PURE__ */ L("$ZodStringFormat", (e, t) => {
  _o.init(e, t), Ui.init(e, t);
}), qd = /* @__PURE__ */ L("$ZodGUID", (e, t) => {
  t.pattern ?? (t.pattern = ud), zt.init(e, t);
}), Xd = /* @__PURE__ */ L("$ZodUUID", (e, t) => {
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
    t.pattern ?? (t.pattern = wr(s));
  } else
    t.pattern ?? (t.pattern = wr());
  zt.init(e, t);
}), Yd = /* @__PURE__ */ L("$ZodEmail", (e, t) => {
  t.pattern ?? (t.pattern = dd), zt.init(e, t);
}), Fl = 1, Ks = 2;
function Wl(e) {
  try {
    return typeof URL < "u" && typeof URL.canParse == "function" ? URL.canParse(e) : (new URL(e), !0);
  } catch {
    return !1;
  }
}
function Kd(e, t) {
  return !("normalize" in t) && !("hostname" in t) && !("protocol" in t) ? Wl(e) || Ks : Jd(e, t);
}
function Jd(e, t) {
  if (!t.normalize && t.protocol?.source === xd.source && !/^https?:\/\//i.test(e))
    return Fl;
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
const Qd = /[\t\n\r]/g;
function xr(e) {
  return e.replace(Qd, "");
}
function tf(e, t) {
  return t.lastIndex = 0, t.test(e.hostname);
}
function ef(e, t) {
  return t.lastIndex = 0, t.test(e.protocol.endsWith(":") ? e.protocol.slice(0, -1) : e.protocol);
}
const nf = /* @__PURE__ */ L("$ZodURL", (e, t) => {
  zt.init(e, t), e._zod.check = (n) => {
    try {
      const s = n.value.trim(), o = Kd(s, t);
      if (o === Fl) {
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
        n.value = xr(s);
        return;
      }
      t.hostname && !tf(o, t.hostname) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid hostname",
        pattern: t.hostname.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), t.protocol && !ef(o, t.protocol) && n.issues.push({
        code: "invalid_format",
        format: "url",
        note: "Invalid protocol",
        pattern: t.protocol.source,
        input: n.value,
        inst: e,
        continue: !t.abort
      }), n.value = t.normalize ? o.href : xr(s);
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
}), sf = /* @__PURE__ */ L("$ZodEmoji", (e, t) => {
  t.pattern ?? (t.pattern = pd()), zt.init(e, t);
}), of = /* @__PURE__ */ L("$ZodNanoID", (e, t) => {
  if (t.length !== void 0 && (!Number.isInteger(t.length) || t.length < 1))
    throw new Error(`Invalid nanoid length: ${t.length}`);
  t.pattern ?? (t.pattern = t.length === void 0 ? ld : cd(t.length)), zt.init(e, t);
}), rf = /* @__PURE__ */ L("$ZodCUID", (e, t) => {
  t.pattern ?? (t.pattern = sd), zt.init(e, t);
}), af = /* @__PURE__ */ L("$ZodCUID2", (e, t) => {
  t.pattern ?? (t.pattern = od), zt.init(e, t);
}), lf = /* @__PURE__ */ L("$ZodULID", (e, t) => {
  t.pattern ?? (t.pattern = id), zt.init(e, t);
}), cf = /* @__PURE__ */ L("$ZodXID", (e, t) => {
  t.pattern ?? (t.pattern = rd), zt.init(e, t);
}), hf = /* @__PURE__ */ L("$ZodKSUID", (e, t) => {
  t.pattern ?? (t.pattern = ad), zt.init(e, t);
}), uf = /* @__PURE__ */ L("$ZodISODateTime", (e, t) => {
  t.pattern ?? (t.pattern = _d(t)), zt.init(e, t);
}), df = /* @__PURE__ */ L("$ZodISODate", (e, t) => {
  t.pattern ?? (t.pattern = Md), zt.init(e, t);
}), ff = /* @__PURE__ */ L("$ZodISOTime", (e, t) => {
  t.pattern ?? (t.pattern = Sd(t)), zt.init(e, t);
}), pf = /* @__PURE__ */ L("$ZodISODuration", (e, t) => {
  t.pattern ?? (t.pattern = hd), zt.init(e, t);
}), mf = /* @__PURE__ */ L("$ZodIPv4", (e, t) => {
  t.pattern ?? (t.pattern = md), zt.init(e, t);
}), gf = /^[0-9a-fA-F:.]+$/;
function Gl(e) {
  return gf.test(e) ? Wl(`http://[${e}]`) : !1;
}
const bf = /* @__PURE__ */ L("$ZodIPv6", (e, t) => {
  t.pattern ?? (t.pattern = gd), zt.init(e, t), e._zod.check = (n) => {
    Gl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "ipv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), vf = /* @__PURE__ */ L("$ZodCIDRv4", (e, t) => {
  t.pattern ?? (t.pattern = bd), zt.init(e, t);
});
function yf(e) {
  const t = e.split("/");
  if (t.length !== 2)
    return !1;
  const [n, s] = t;
  if (!s)
    return !1;
  const o = Number(s);
  return `${o}` !== s || o < 0 || o > 128 ? !1 : Gl(n);
}
const wf = /* @__PURE__ */ L("$ZodCIDRv6", (e, t) => {
  t.pattern ?? (t.pattern = vd), zt.init(e, t), e._zod.check = (n) => {
    yf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "cidrv6",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
});
function Hl(e) {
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
const Bl = /^[0-9a-zA-Z+/]*={0,2}$/, xf = /* @__PURE__ */ L("$ZodBase64", (e, t) => {
  t.pattern ?? (t.pattern = Bl), zt.init(e, t), e._zod.check = (n) => {
    Hl(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Vi = /^[A-Za-z0-9_-]*$/;
function kf(e) {
  if (!Vi.test(e))
    return !1;
  const t = e.replace(/[-_]/g, (s) => s === "-" ? "+" : "/"), n = t.padEnd(Math.ceil(t.length / 4) * 4, "=");
  return Hl(n);
}
const $f = /* @__PURE__ */ L("$ZodBase64URL", (e, t) => {
  t.pattern ?? (t.pattern = Vi), zt.init(e, t), e._zod.check = (n) => {
    kf(n.value) || n.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Mf = /* @__PURE__ */ L("$ZodE164", (e, t) => {
  t.pattern ?? (t.pattern = kd), zt.init(e, t);
});
function Sf(e, t = null) {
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
const _f = /* @__PURE__ */ L("$ZodJWT", (e, t) => {
  zt.init(e, t), e._zod.check = (n) => {
    Sf(n.value, t.alg) || n.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: n.value,
      inst: e,
      continue: !t.abort
    });
  };
}), Ul = /* @__PURE__ */ L("$ZodNumber", (e, t) => {
  Ot.init(e, t), e._zod.pattern = Hi, e._zod.parse = (n, s) => {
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
}), Ef = /* @__PURE__ */ L("$ZodNumberFormat", (e, t) => {
  Id.init(e, t), Ul.init(e, t);
}), Of = /* @__PURE__ */ L("$ZodBoolean", (e, t) => {
  Ot.init(e, t), e._zod.pattern = zd, e._zod.parse = (n, s) => {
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
}), zf = /* @__PURE__ */ L("$ZodNull", (e, t) => {
  Ot.init(e, t), e._zod.pattern = Td, e._zod.values = /* @__PURE__ */ new Set([null]), e._zod.parse = (n, s) => {
    const o = n.value;
    return o === null || n.issues.push({
      expected: "null",
      code: "invalid_type",
      input: o,
      inst: e
    }), n;
  };
}), Tf = /* @__PURE__ */ L("$ZodUnknown", (e, t) => {
  Ot.init(e, t), e._zod.parse = (n) => n;
}), Rf = /* @__PURE__ */ L("$ZodNever", (e, t) => {
  Ot.init(e, t), e._zod.parse = (n, s) => (n.issues.push({
    expected: "never",
    code: "invalid_type",
    input: n.value,
    inst: e
  }), n);
});
function Af(e, t) {
  const n = gr(e._zod.def.checks);
  if (!n.length)
    return;
  const s = Math.min(...n.map((i) => i[0])), o = e._zod.parse;
  e._zod.parse = (i, r) => {
    const a = t(i.value);
    if (a > s && !r?.skipChecks && r?.direction !== "backward") {
      for (const [l, c] of gr(e._zod.def.checks))
        if (a > l && c._zod.def.when(i)) {
          const h = i.issues.length;
          return c._zod.check(i), i.issues[h].continue = !1, ai(i.issues, h, e), i;
        }
    }
    return o(i, r);
  };
}
const Pf = (e) => Array.isArray(e) ? e.length : -1;
function kr(e, t, n) {
  e.issues.length && t.issues.push(...In(n, e.issues)), t.value[n] = e.value;
}
const If = /* @__PURE__ */ L("$ZodArray", (e, t) => {
  Ot.init(e, t);
  const n = Ee.memoizer;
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
        r.push(h.then((d) => kr(d, s, l)));
      else if (kr(h, s, l), a && h.issues.length !== 0 && Ne(h))
        break;
    }
    return r.length ? Promise.all(r).then(() => s) : s;
  }, Af(e, Pf);
});
function Js(e, t, n, s, o, i) {
  const r = n in s, a = i === "optional";
  if (!(!r && a && o === "optional")) {
    if (e.issues.length) {
      if (o !== void 0 && a && !r)
        return;
      t.issues.push(...In(n, e.issues));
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
const Cf = [];
function Vl(e) {
  const t = Object.keys(e.shape), n = Object.getOwnPropertySymbols(e.shape), s = n.length ? n : Cf, o = s.length ? [...t, ...s] : t;
  for (const r of o)
    if (!e.shape?.[r]?._zod?.traits?.has("$ZodType"))
      throw new Error(`Invalid element at key "${String(r)}": expected a Zod schema`);
  const i = bu(e.shape);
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
function ql(e, t, n, s, o, i, r) {
  const a = [], l = o.keySet, c = o.catchall._zod, h = c.def.type, d = c.optin, u = c.optout;
  let f = 0;
  for (const p in t) {
    if (r && n.issues.length !== f) {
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
    inst: i,
    // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
    continue: !0
  }), e.length ? Promise.all(e).then(() => n) : n;
}
const jf = /* @__PURE__ */ L("$ZodObject", (e, t) => {
  Ot.init(e, t);
  const n = Object.getOwnPropertyDescriptor(t, "shape"), s = n?.get ? n.get.raw : t.shape ?? {};
  if (s) {
    const c = () => {
      const h = { ...s };
      return Object.defineProperty(t, "shape", { value: h }), c.raw = h, h;
    };
    c.raw = s, Object.defineProperty(t, "shape", { get: c });
  }
  const o = ji(() => Vl(t));
  kt(e, "propValues", (c) => {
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
  const i = Xs, r = t.catchall;
  let a;
  const l = Ee.memoizer;
  l?.attach(e), e._zod.parse = (c, h) => {
    a ?? (a = o.value);
    const d = c.value;
    if (!i(d))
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
    return r ? ql(u, d, c, h, o.value, e, p === !0) : u.length ? Promise.all(u).then(() => c) : c;
  };
}), Lf = /* @__PURE__ */ L("$ZodObjectJIT", (e, t) => {
  jf.init(e, t);
  const n = e._zod.parse, s = ji(() => Vl(t)), o = Ee.memoizer, i = (f) => {
    const p = s.value, m = p.symbolKeys, g = new Bd(["payload", "ctx"], { shape: f, inst: e, memo: o, syms: m }), b = (w) => `shape[${w}]._zod.run({ value: input[${w}], issues: [] }, ctx)`, y = (w, M) => `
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
      const M = k[w], z = typeof w == "symbol" ? `syms[${m.indexOf(w)}]` : fu(w), S = `${z} in input`, R = f[w], _ = R?._zod?.optin, A = _ !== void 0, P = R?._zod?.optout === "optional";
      if (g.write(`const ${M} = ${b(z)};`), A && P) {
        const G = _ === "optional" ? `${M}_present` : `${M}.value !== undefined || ${M}_present`;
        g.write(`
        const ${M}_present = ${S};
        if (!${M}.issues.length || ${M}_present) {
          if (${M}.issues.length) {${y(M, z)}
          }

          if (${G}) {
            newResult[${z}] = ${M}.value;
          }
        }

      `);
      } else A ? (g.write(`
        if (${M}.issues.length) {${y(M, z)}
        }
      `), _ === "defaulted" ? g.write(`newResult[${z}] = ${M}.value;`) : g.write(`
        if (${M}.value !== undefined || ${S}) {
          newResult[${z}] = ${M}.value;
        }
      `)) : g.write(`
        const ${M}_present = ${S};
        if (${M}.issues.length) {${y(M, z)}
        }
        if (!${M}_present && !${M}.issues.length) {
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

        if (${M}_present) {
          newResult[${z}] = ${M}.value;
        }

      `);
    }
    return g.write("payload.value = newResult;"), g.write("return payload;"), g.compile();
  };
  let r;
  const a = Xs, l = !Ee.jitless, h = l && mu.value, d = t.catchall;
  let u;
  e._zod.parse = (f, p) => {
    u ?? (u = s.value);
    const m = f.value;
    return a(m) ? l && h && p?.async === !1 && p.jitless !== !0 ? (r || (r = i(t.shape)), f = r(f, p), d ? ql([], m, f, p, u, e, p?.abortEarly === !0) : f) : n(f, p) : (f.issues.push({
      expected: "object",
      code: "invalid_type",
      input: m,
      inst: e
    }), f);
  };
});
function $r(e, t, n, s) {
  for (const i of e)
    if (i.issues.length === 0)
      return t.value = i.value, t;
  const o = e.filter((i) => !Ne(i));
  return o.length === 1 ? (t.value = o[0].value, o[0]) : (t.issues.push({
    code: "invalid_union",
    input: t.value,
    inst: n,
    errors: e.map((i) => i.issues.map((r) => on(r, s, je())))
  }), t);
}
const Nf = /* @__PURE__ */ L("$ZodUnion", (e, t) => {
  Ot.init(e, t), kt(e, "optin", (s) => s.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : s.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0), kt(e, "optout", (s) => s.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0), kt(e, "values", (s) => {
    if (s.def.options.every((o) => o._zod.values))
      return new Set(s.def.options.flatMap((o) => Array.from(o._zod.values)));
  }), kt(e, "pattern", (s) => {
    if (s.def.options.every((o) => o._zod.pattern)) {
      const o = s.def.options.map((i) => i._zod.pattern);
      return new RegExp(`^(${o.map((i) => Li(i.source)).join("|")})$`);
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
    return i ? Promise.all(r).then((a) => $r(a, s, e, o)) : $r(r, s, e, o);
  };
}), Zf = /* @__PURE__ */ L("$ZodIntersection", (e, t) => {
  Ot.init(e, t), e._zod.parse = (n, s) => {
    const o = n.value, i = t.left._zod.run({ value: o, issues: [] }, s), r = t.right._zod.run({ value: o, issues: [] }, s);
    return i instanceof Promise || r instanceof Promise ? Promise.all([i, r]).then(([l, c]) => Mr(n, l, c)) : Mr(n, i, r);
  };
});
function ci(e, t) {
  if (e === t)
    return { valid: !0, data: e };
  if (e instanceof Date && t instanceof Date && +e == +t)
    return { valid: !0, data: e };
  if (Dn(e) && Dn(t)) {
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
function Mr(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  let o;
  const i = /* @__PURE__ */ new Map(), r = (c, h) => {
    let d;
    if (c.code === "unrecognized_keys" && !c.path?.length)
      o ?? (o = c), d = c.keys;
    else if (c.code === "invalid_key" && c.origin === "record" && c.path?.length === 1) {
      const u = String(c.path[0]);
      i.has(u) || i.set(u, c), d = [u];
    } else
      return !1;
    for (const u of d)
      s.has(u) || s.set(u, {}), s.get(u)[h] = !0;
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
    if (Ne(e))
      return e;
    throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(l.mergeErrorPath)}`);
  }
  return e.value = l.data, e;
}
const Df = /* @__PURE__ */ L("$ZodRecord", (e, t) => {
  Ot.init(e, t);
  const n = Ee.memoizer;
  n?.attach(e), e._zod.parse = (s, o) => {
    const i = s.value;
    if (!Dn(i))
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
          const f = t.valueType._zod.run({ value: i[h], issues: [] }, o);
          f instanceof Promise ? r.push(f.then((p) => {
            p.issues.length && s.issues.push(...In(h, p.issues)), s.value[u] = p.value;
          })) : (f.issues.length && s.issues.push(...In(h, f.issues)), s.value[u] = f.value);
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
        if (typeof c == "string" && Hi.test(c) && h.issues.length) {
          const p = t.keyType._zod.run({ value: Number(c), issues: [] }, o);
          if (p instanceof Promise)
            throw new Error("Async schemas not supported in object keys currently");
          p.issues.length === 0 && (h = p);
        }
        if (h.issues.length) {
          t.mode === "loose" ? s.value[c] = i[c] : a ? (l = l ?? [], l.push(c)) : s.issues.push({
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
        const f = t.valueType._zod.run({ value: i[c], issues: [] }, o);
        f instanceof Promise ? r.push(f.then((p) => {
          p.issues.length && s.issues.push(...In(c, p.issues)), s.value[u] = p.value;
        })) : (f.issues.length && s.issues.push(...In(c, f.issues)), s.value[u] = f.value);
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
}), Ff = /* @__PURE__ */ L("$ZodEnum", (e, t) => {
  Ot.init(e, t);
  const n = ii(t.entries), s = new Set(n);
  e._zod.values = s, kt(e, "pattern", (o) => {
    const i = ii(o.def.entries).filter((r) => gu.has(typeof r));
    return new RegExp(i.length ? `^(${i.map((r) => Fn(r.toString())).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (o, i) => {
    const r = o.value;
    return s.has(r) || o.issues.push({
      code: "invalid_value",
      values: n,
      input: r,
      inst: e
    }), o;
  };
}), Wf = /* @__PURE__ */ L("$ZodLiteral", (e, t) => {
  Ot.init(e, t);
  const n = new Set(t.values);
  e._zod.values = n, kt(e, "pattern", (s) => {
    const o = s.def.values;
    return new RegExp(o.length ? `^(${o.map((i) => typeof i == "string" ? Fn(i) : i ? Fn(i.toString()) : String(i)).join("|")})$` : "^[^\\s\\S]$");
  }), e._zod.parse = (s, o) => {
    const i = s.value;
    return n.has(i) || s.issues.push({
      code: "invalid_value",
      values: t.values,
      input: i,
      inst: e
    }), s;
  };
}), Gf = /* @__PURE__ */ L("$ZodTransform", (e, t) => {
  Ot.init(e, t), e._zod.optin = "optional", Ee.memoizer?.guard(e), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Il(e.constructor.name);
    const o = t.transform(n.value, n);
    if (s.async)
      return (o instanceof Promise ? o : Promise.resolve(o)).then((r) => (n.value = r, n));
    if (o instanceof Promise)
      throw new wn();
    return n.value = o, n;
  };
});
function Sr(e, t) {
  return e.value = t.issues.length ? void 0 : t.value, e;
}
const Xl = /* @__PURE__ */ L("$ZodOptional", (e, t) => {
  Ot.init(e, t), kt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), e._zod.optout = "optional", kt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? /* @__PURE__ */ new Set([...s, void 0]) : void 0;
  }), kt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Li(s.source)})?$`) : void 0;
  }), e._zod.parse = (n, s) => {
    if (n.value === void 0) {
      if (t.innerType._zod.optin !== "defaulted")
        return n;
      const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
      return o instanceof Promise ? o.then((i) => Sr(n, i)) : Sr(n, o);
    }
    return t.innerType._zod.run(n, s);
  };
}), Hf = /* @__PURE__ */ L("$ZodExactOptional", (e, t) => {
  Xl.init(e, t), kt(e, "values", (n) => n.def.innerType._zod.values), kt(e, "pattern", (n) => n.def.innerType._zod.pattern), e._zod.parse = (n, s) => t.innerType._zod.run(n, s);
}), Bf = /* @__PURE__ */ L("$ZodNullable", (e, t) => {
  Ot.init(e, t), kt(e, "optin", (n) => n.def.innerType._zod.optin), kt(e, "optout", (n) => n.def.innerType._zod.optout), kt(e, "pattern", (n) => {
    const s = n.def.innerType._zod.pattern;
    return s ? new RegExp(`^(${Li(s.source)}|null)$`) : void 0;
  }), kt(e, "values", (n) => n.def.innerType._zod.values ? /* @__PURE__ */ new Set([...n.def.innerType._zod.values, null]) : void 0), e._zod.parse = (n, s) => n.value === null ? n : t.innerType._zod.run(n, s);
}), Uf = /* @__PURE__ */ L("$ZodDefault", (e, t) => {
  Ot.init(e, t), e._zod.optin = "defaulted", kt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    if (n.value === void 0)
      return n.value = t.defaultValue, n;
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => _r(i, t)) : _r(o, t);
  };
});
function _r(e, t) {
  return e.value === void 0 && (e.value = t.defaultValue), e;
}
const Vf = /* @__PURE__ */ L("$ZodPrefault", (e, t) => {
  Ot.init(e, t), e._zod.optin = "defaulted", kt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => (s.direction === "backward" || n.value === void 0 && (n.value = t.defaultValue), t.innerType._zod.run(n, s));
}), qf = /* @__PURE__ */ L("$ZodNonOptional", (e, t) => {
  Ot.init(e, t), kt(e, "values", (n) => {
    const s = n.def.innerType._zod.values;
    return s ? new Set([...s].filter((o) => o !== void 0)) : void 0;
  }), e._zod.parse = (n, s) => {
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => Er(i, e)) : Er(o, e);
  };
});
function Er(e, t) {
  return !e.issues.length && e.value === void 0 && e.issues.push({
    code: "invalid_type",
    expected: "nonoptional",
    input: e.value,
    inst: t
  }), e;
}
function Or(e, t, n, s) {
  return t.issues.length ? (e.value = n.catchValue({
    ...t,
    value: e.value,
    error: {
      issues: t.issues.map((o) => on(o, s, je()))
    },
    input: e.value
  }), e) : (e.value = t.value, t.memo && (e.memo = !0), e);
}
const Xf = /* @__PURE__ */ L("$ZodCatch", (e, t) => {
  Ot.init(e, t), kt(e, "optin", (n) => n.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional"), kt(e, "optout", (n) => n.def.innerType._zod.optout), kt(e, "values", (n) => n.def.innerType._zod.values), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run({ value: n.value, issues: [] }, s);
    return o instanceof Promise ? o.then((i) => Or(n, i, t, s)) : Or(n, o, t, s);
  };
}), Yf = /* @__PURE__ */ L("$ZodPipe", (e, t) => {
  Ot.init(e, t), kt(e, "values", (n) => n.def.in._zod.values), kt(e, "optin", (n) => n.def.in._zod.optin), kt(e, "optout", (n) => n.def.out._zod.optout), kt(e, "propValues", (n) => n.def.in._zod.propValues), e._zod.parse = (n, s) => {
    if (s.direction === "backward") {
      const i = t.out._zod.run(n, s);
      return i instanceof Promise ? i.then((r) => ws(r, t.in, s)) : ws(i, t.in, s);
    }
    const o = t.in._zod.run(n, s);
    return o instanceof Promise ? o.then((i) => ws(i, t.out, s)) : ws(o, t.out, s);
  };
});
function ws(e, t, n) {
  return e.issues.some((s) => s.code !== "unrecognized_keys") ? (e.aborted = !0, e) : t._zod.run({ value: e.value, issues: e.issues }, n);
}
const Kf = /* @__PURE__ */ L("$ZodReadonly", (e, t) => {
  Ot.init(e, t), kt(e, "propValues", (n) => n.def.innerType._zod.propValues), kt(e, "values", (n) => n.def.innerType._zod.values), kt(e, "optin", (n) => n.def.innerType?._zod?.optin), kt(e, "optout", (n) => n.def.innerType?._zod?.optout), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      return t.innerType._zod.run(n, s);
    const o = t.innerType._zod.run(n, s);
    return o instanceof Promise ? o.then(zr) : zr(o);
  };
});
function zr(e) {
  return e.memo || (e.value = Object.freeze(e.value)), e;
}
const Jf = /* @__PURE__ */ L("$ZodCustom", (e, t) => {
  de.init(e, t), Ot.init(e, t), e._zod.parse = (n, s) => n, e._zod.check = (n) => {
    const s = n.value, o = t.fn(s);
    if (o instanceof Promise)
      return o.then((i) => Tr(i, n, s, e));
    Tr(o, n, s, e);
  };
});
function Tr(e, t, n, s) {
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
class Qf extends Error {
  constructor() {
    super("Cannot parse a reference cycle that closes through a transform"), this.name = "ZodCyclicError";
  }
}
const hi = "~memo", Rr = [];
function Yl(e) {
  return e !== null && typeof e == "object";
}
function Wo(e) {
  return e.map((t) => t.path ? { ...t, path: t.path.slice() } : { ...t });
}
const Kl = /* @__PURE__ */ new WeakMap(), ss = 0, Ns = 1, rs = 2;
function Zs(e, t, n) {
  const s = Kl.get(e);
  if (s !== void 0)
    return s ? rs : ss;
  if (t.has(e))
    return rs;
  t.add(e);
  let o = ss;
  const i = (h) => {
    if (o !== rs && h?._zod) {
      const d = Zs(h, t);
      d > o && (o = d);
    }
  }, r = (h, d) => {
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
      const h = Ml(l);
      a(h ? r(h) : Ns), i(l.catchall);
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
            i(u);
          else if (Array.isArray(u))
            for (const f of u)
              i(f);
        }
      }
  }
  return t.delete(e), tp(e, o);
}
function tp(e, t) {
  return t !== Ns && Kl.set(e, t === rs), t;
}
function ep(e, t) {
  let n = e.buckets.get(t);
  return n || (n = /* @__PURE__ */ new WeakMap(), e.buckets.set(t, n)), n;
}
let xs;
const ks = [], np = {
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
      const n = e._zod.parse, s = (o, i) => {
        if (i.direction !== "backward" && op(i, o.value))
          throw new Qf();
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
          const b = Zs(e, /* @__PURE__ */ new Set());
          if (b === ss)
            return e._zod.parse = r, e._zod.run === a && (e._zod.run = r), r(l, c);
          b === rs || s ? n = !0 : s = !0;
        }
        const h = l.value;
        if (!Yl(h))
          return r(l, c);
        let d = c[hi];
        d || (d = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 }, c[hi] = d);
        let u;
        o === c ? u = i : (u = ep(d, e), o = c, i = u);
        const f = u.get(h);
        if (f)
          return l.value = f.value, f.issues ? f.issues.length && l.issues.push(...Wo(f.issues)) : (l.memo = !0, d.backEdges ?? (d.backEdges = /* @__PURE__ */ new WeakSet()), d.backEdges.add(f.value)), l;
        xs = u;
        const p = ks.length, m = r(l, c);
        xs = void 0;
        const g = ks.length > p ? ks.pop() : void 0;
        return m instanceof Promise ? m.then((b) => (g && (g.issues = b.issues.length ? Wo(b.issues) : Rr), b)) : (g && (g.issues = m.issues.length ? Wo(m.issues) : Rr), m);
      };
      e._zod.parse = a, e._zod.run === r && (e._zod.run = a);
    });
  }
};
function sp() {
  return np;
}
function op(e, t) {
  const n = e[hi]?.backEdges;
  return n !== void 0 && Yl(t) && n.has(t);
}
const ip = () => {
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
        const r = o(i.expected), a = Eu(i.input), l = o(a, i.input);
        return `Invalid input: expected ${r}, received ${l}`;
      }
      case "invalid_value":
        return i.values.length === 1 ? `Invalid input: expected ${zl(i.values[0])}` : `Invalid option: expected one of ${pr(i.values, "|")}`;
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
        return `Unrecognized key${i.keys.length > 1 ? "s" : ""}: ${pr(i.keys, ", ")}`;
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
function rp() {
  return {
    localeError: ip()
  };
}
var Ar;
class ap {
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
function lp() {
  return new ap();
}
(Ar = globalThis).__zod_globalRegistry ?? (Ar.__zod_globalRegistry = lp());
const os = globalThis.__zod_globalRegistry;
function Jl(e) {
  return e.checks && (e.checks = [...e.checks]), e;
}
// @__NO_SIDE_EFFECTS__
function cp(e, t) {
  return new e(Jl({ type: "string", ...ot(t) }));
}
// @__NO_SIDE_EFFECTS__
function hp(e, t) {
  return new e({
    type: "string",
    format: "email",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function up(e, t) {
  return new e({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function dp(e, t) {
  return new e({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function fp(e, t) {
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
function pp(e, t) {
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
function mp(e, t) {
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
function gp(e, t) {
  return new e({
    type: "string",
    format: "url",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function bp(e, t) {
  return new e({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function vp(e, t) {
  return new e({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function yp(e, t) {
  return new e({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function wp(e, t) {
  return new e({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function xp(e, t) {
  return new e({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function kp(e, t) {
  return new e({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function $p(e, t) {
  return new e({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Mp(e, t) {
  return new e({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Sp(e, t) {
  return new e({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function _p(e, t) {
  return new e({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ep(e, t) {
  return new e({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Op(e, t) {
  return new e({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function zp(e, t) {
  return new e({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Tp(e, t) {
  return new e({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Rp(e, t) {
  return new e({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: !1,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ap(e, t) {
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
function Pp(e, t) {
  return new e({
    type: "string",
    format: "date",
    check: "string_format",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Ip(e, t) {
  return new e({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Cp(e, t) {
  return new e({
    type: "string",
    format: "duration",
    check: "string_format",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function jp(e, t) {
  return new e(Jl({ type: "number", checks: [], ...ot(t) }));
}
// @__NO_SIDE_EFFECTS__
function Lp(e, t) {
  return new e({
    type: "number",
    check: "number_format",
    abort: !1,
    format: "safeint",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Np(e, t) {
  return new e({
    type: "boolean",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Zp(e, t) {
  return new e({
    type: "null",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Dp(e) {
  return new e({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function Fp(e, t) {
  return new e({
    type: "never",
    ...ot(t)
  });
}
// @__NO_SIDE_EFFECTS__
function Pr(e, t) {
  return new Ll({
    check: "less_than",
    ...ot(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Go(e, t) {
  return new Ll({
    check: "less_than",
    ...ot(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Ir(e, t) {
  return new Nl({
    check: "greater_than",
    ...ot(t),
    value: e,
    inclusive: !1
  });
}
// @__NO_SIDE_EFFECTS__
function Ho(e, t) {
  return new Nl({
    check: "greater_than",
    ...ot(t),
    value: e,
    inclusive: !0
  });
}
// @__NO_SIDE_EFFECTS__
function Cr(e, t) {
  return new Pd({
    check: "multiple_of",
    ...ot(t),
    value: e
  });
}
// @__NO_SIDE_EFFECTS__
function Ql(e, t) {
  return new Cd({
    check: "max_length",
    ...ot(t),
    maximum: e
  });
}
// @__NO_SIDE_EFFECTS__
function Qs(e, t) {
  return new jd({
    check: "min_length",
    ...ot(t),
    minimum: e
  });
}
// @__NO_SIDE_EFFECTS__
function tc(e, t) {
  return new Ld({
    check: "length_equals",
    ...ot(t),
    length: e
  });
}
// @__NO_SIDE_EFFECTS__
function Wp(e, t) {
  return new Nd({
    check: "string_format",
    format: "regex",
    ...ot(t),
    pattern: e
  });
}
// @__NO_SIDE_EFFECTS__
function Gp(e) {
  return new Zd({
    check: "string_format",
    format: "lowercase",
    ...ot(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Hp(e) {
  return new Dd({
    check: "string_format",
    format: "uppercase",
    ...ot(e)
  });
}
// @__NO_SIDE_EFFECTS__
function Bp(e, t) {
  return new Fd({
    check: "string_format",
    format: "includes",
    ...ot(t),
    includes: e
  });
}
// @__NO_SIDE_EFFECTS__
function Up(e, t) {
  return new Wd({
    check: "string_format",
    format: "starts_with",
    ...ot(t),
    prefix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Vp(e, t) {
  return new Gd({
    check: "string_format",
    format: "ends_with",
    ...ot(t),
    suffix: e
  });
}
// @__NO_SIDE_EFFECTS__
function Un(e) {
  return new Hd({
    check: "overwrite",
    tx: e
  });
}
// @__NO_SIDE_EFFECTS__
function qp(e) {
  return /* @__PURE__ */ Un((t) => t.normalize(e));
}
// @__NO_SIDE_EFFECTS__
function Xp() {
  return /* @__PURE__ */ Un((e) => e.trim());
}
// @__NO_SIDE_EFFECTS__
function Yp() {
  return /* @__PURE__ */ Un((e) => e.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function Kp() {
  return /* @__PURE__ */ Un((e) => e.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function Jp() {
  return /* @__PURE__ */ Un((e) => pu(e));
}
// @__NO_SIDE_EFFECTS__
function Qp(e, t, n) {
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
function tm(e, t, n) {
  return new e({
    type: "custom",
    check: "custom",
    fn: t,
    ...ot(n)
  });
}
// @__NO_SIDE_EFFECTS__
function em(e, t) {
  const n = /* @__PURE__ */ nm((s) => (s.addIssue = (o) => {
    if (typeof o == "string")
      s.issues.push(us(o, s.value, n._zod.def));
    else {
      const i = o;
      i.fatal && (i.continue = !1), i.code ?? (i.code = "custom"), "input" in i || (i.input = s.value), i.inst ?? (i.inst = n), i.continue ?? (i.continue = !n._zod.def.abort), s.issues.push(us(i));
    }
  }, e(s.value, s)), t);
  return n;
}
// @__NO_SIDE_EFFECTS__
function nm(e, t) {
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
function ec(e) {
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
  const i = typeof t.unrepresentable == "function" ? t.unrepresentable({ zodSchema: e, path: s.path, message: o }) : t.unrepresentable;
  if (i === "any")
    return !1;
  if (i === void 0 || i === "throw")
    throw new Error(o);
  return Object.assign(n, i), !0;
}
function Wt(e, t, n = { path: [], schemaPath: [] }) {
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
      const u = r.schema, f = t.processors[o.type];
      if (!f)
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${o.type}`);
      f(e, t, u, h);
    }
    const d = e._zod.parent;
    d && (r.ref || (r.ref = d), Wt(d, t, h), t.seen.get(d).isParent = !0);
  }
  const l = t.metadataRegistry.get(e);
  return l && as(r.schema, l), t.io === "input" && le(e) && (delete r.schema.examples, delete r.schema.default), t.io === "input" && "_prefault" in r.schema && ((s = r.schema).default ?? (s.default = r.schema._prefault)), delete r.schema._prefault, t.seen.get(e).schema;
}
function jr(e) {
  return e.replace(/~/g, "~0").replace(/\//g, "~1");
}
function nc(e, t) {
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
      const d = e.external.registry.get(r[0])?.id, u = e.external.uri ?? ((p) => p);
      if (d)
        return { ref: u(d) };
      const f = r[1].defId ?? r[1].schema.id ?? `schema${e.counter++}`;
      return r[1].defId = f, { defId: f, ref: `${u("__shared")}#/${a}/${jr(f)}` };
    }
    const l = "#", c = `${l}/${a}/`;
    if (r[1] === n && !r[1].schema.id)
      return { ref: l };
    const h = r[1].schema.id ?? `__schema${e.counter++}`;
    return { defId: h, ref: c + jr(h) };
  }, i = (r) => {
    if (r[1].schema.$ref)
      return;
    const a = r[1], { ref: l, defId: c } = o(r);
    a.def = { ...a.schema }, c && (a.defId = c);
    const h = a.schema;
    for (const d in h)
      delete h[d];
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
function sc(e) {
  const t = e.anyOf;
  if (!Array.isArray(t) || t.length === 0 || e.type !== void 0)
    return;
  const n = [];
  for (const s of t) {
    if (!s || typeof s != "object")
      return;
    sc(s);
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
const oc = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]), Lr = ["oneOf", "anyOf"];
function Nr(e) {
  const t = e.additionalProperties;
  return t === void 0 || t === !1 || typeof t != "object" || t === null ? null : Object.keys(t).length ? t : null;
}
function ui(e) {
  const t = [];
  for (const i of e) {
    if (typeof i != "object" || i.type !== "object")
      return null;
    for (const r in i)
      if (!oc.has(r))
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
        const h = c.properties?.[r] ?? Nr(c);
        h != null && (a.some((d) => JSON.stringify(d) === JSON.stringify(h)) || a.push(h));
      }
      const l = a.length === 1 ? a[0] : ui(a) ?? { allOf: a };
      hn(n, r, l);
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
      const a = Nr(r);
      a && !i.some((l) => JSON.stringify(l) === JSON.stringify(a)) && i.push(a);
    }
    i.length === 1 ? o.additionalProperties = i[0] : i.length > 1 && (o.additionalProperties = { allOf: i });
  }
  return o;
}
function sm(e) {
  const t = e.allOf;
  if (!Array.isArray(t) || t.length < 2)
    return;
  for (const o of oc)
    if (o in e)
      return;
  const n = t.filter((o) => Lr.some((i) => Array.isArray(o[i])));
  let s = null;
  if (!n.length)
    s = ui(t);
  else {
    const o = n[0], i = Lr.find((l) => Array.isArray(o[l]));
    if (Object.keys(o).length !== 1)
      return;
    const r = t.filter((l) => l !== o), a = o[i].map((l) => ui([...r, l]));
    if (a.some((l) => !l))
      return;
    s = { [i]: a };
  }
  s && (delete e.allOf, as(e, s));
}
function ic(e, t) {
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
        sc(a[1].def ?? a[1].schema);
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
          sm(c);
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
  const i = e.metadataRegistry.get(t)?.id;
  i !== void 0 && o.id === i && delete o.id;
  const r = e.external?.defs ?? {};
  if (!e.external || e.sharedEmitDoneFor !== e.external)
    for (const a of e.seen.entries()) {
      const l = a[1];
      l.def && l.defId && (l.def.id === l.defId && delete l.def.id, hn(r, l.defId, l.def));
    }
  e.external && (e.sharedEmitDoneFor = e.external), e.external || Object.keys(r).length > 0 && (e.target === "draft-2020-12" ? o.$defs = r : o.definitions = r);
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
const om = (e, t = {}) => (n) => {
  const s = ec({ ...n, processors: t });
  return Wt(e, s), nc(s, e), ic(s, e);
}, to = (e, t, n = {}) => (s) => {
  const { libraryOptions: o, target: i } = s ?? {}, r = ec({ ...o ?? {}, target: i, io: t, processors: n });
  return Wt(e, r), nc(r, e), ic(r, e);
}, Wn = (e, t, n) => {
  (e[t] === void 0 || n > e[t]) && (e[t] = n);
}, Gn = (e, t, n) => {
  (e[t] === void 0 || n < e[t]) && (e[t] = n);
}, Zr = (e, t) => {
  Wn(e, "minimum", t), Gn(e, "maximum", t);
}, rc = (e, t) => {
  e.multipleOf ?? (e.multipleOf = []), e.multipleOf.includes(t) || e.multipleOf.push(t);
}, ac = (e, t) => {
  e.patterns ?? (e.patterns = /* @__PURE__ */ new Set()), e.patterns.add(t);
}, lc = (e, t) => {
  e.mime = e.mime ? e.mime.filter((n) => t.includes(n)) : [...t];
}, cc = (e, t) => {
  e.format = t, t.includes("int") && (e.isInt = !0);
}, Dr = (e, t) => Wn(e, "minimum", t.minimum), Fr = (e, t) => Gn(e, "maximum", t.maximum), Wr = (e) => (t, n) => {
  cc(t, n.format);
  const [s, o] = e[n.format];
  Wn(t, "minimum", s), Gn(t, "maximum", o);
}, im = {
  greater_than: (e, t) => Wn(e, t.inclusive ? "minimum" : "exclusiveMinimum", t.value),
  less_than: (e, t) => Gn(e, t.inclusive ? "maximum" : "exclusiveMaximum", t.value),
  multiple_of: (e, t) => rc(e, t.value),
  number_format: Wr(Tl),
  bigint_format: Wr(vu),
  min_length: Dr,
  max_length: Fr,
  length_equals: (e, t) => Zr(e, t.length),
  min_size: Dr,
  max_size: Fr,
  size_equals: (e, t) => Zr(e, t.size),
  string_format: (e, t) => {
    cc(e, t.format), t.pattern && ac(e, t.pattern), (t.format === "base64" || t.format === "base64url") && (e.contentEncoding = t.format), (t.local || t.precision === -1) && (e.laxFormat = !0);
  },
  mime_type: (e, t) => lc(e, t.mime)
};
function _e(e) {
  const t = {}, n = e._zod.def, s = e._zod.traits.has("$ZodCheck") ? [e, ...n.checks ?? []] : n.checks ?? [];
  for (const i of s)
    im[i._zod.def.check]?.(t, i._zod.def);
  const o = e._zod.bag;
  o.minimum !== void 0 && Wn(t, "minimum", o.minimum), o.exclusiveMinimum !== void 0 && Wn(t, "exclusiveMinimum", o.exclusiveMinimum), o.maximum !== void 0 && Gn(t, "maximum", o.maximum), o.exclusiveMaximum !== void 0 && Gn(t, "exclusiveMaximum", o.exclusiveMaximum), o.multipleOf !== void 0 && rc(t, o.multipleOf), o.format !== void 0 && (t.format ?? (t.format = o.format), o.format.includes("int") && (t.isInt = !0)), o.mime && lc(t, o.mime);
  for (const i of o.patterns ?? [])
    ac(t, i);
  return t;
}
const rm = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
  // do not set
}, am = /* @__PURE__ */ new Map([
  [Bl, yd],
  [Vi, wd]
]), hc = (e) => am.get(e) ?? e, lm = (e, t, n, s) => {
  const o = n;
  o.type = "string";
  const { minimum: i, maximum: r, format: a, patterns: l, contentEncoding: c, laxFormat: h } = _e(e);
  if (typeof i == "number" && (o.minLength = i), typeof r == "number" && (o.maxLength = r), a && (o.format = rm[a] ?? a, o.format === "" && delete o.format, (a === "time" || h) && delete o.format), c && (o.contentEncoding = c), l && l.size > 0) {
    const d = [...l].map(hc);
    d.length === 1 ? o.pattern = d[0].source : d.length > 1 && (o.allOf = [
      ...d.map((u) => ({
        ...t.target === "draft-07" || t.target === "draft-04" || t.target === "openapi-3.0" ? { type: "string" } : {},
        pattern: u.source
      }))
    ]);
  }
}, cm = (e, t, n, s) => {
  const o = n, { minimum: i, maximum: r, multipleOf: a, exclusiveMaximum: l, exclusiveMinimum: c, isInt: h } = _e(e);
  o.type = h ? "integer" : "number";
  const d = typeof c == "number" && c >= (i ?? Number.NEGATIVE_INFINITY), u = typeof l == "number" && l <= (r ?? Number.POSITIVE_INFINITY), f = t.target === "draft-04" || t.target === "openapi-3.0";
  if (d ? f ? (o.minimum = c, o.exclusiveMinimum = !0) : o.exclusiveMinimum = c : typeof i == "number" && (o.minimum = i), u ? f ? (o.maximum = l, o.exclusiveMaximum = !0) : o.exclusiveMaximum = l : typeof r == "number" && (o.maximum = r), a) {
    const p = /* @__PURE__ */ new Set();
    for (const b of a)
      Number.isFinite(b) && b !== 0 ? p.add(Math.abs(b)) : an(e, t, o, s, `A multipleOf divisor of ${b} cannot be represented in JSON Schema`);
    const [m, ...g] = p;
    m !== void 0 && (o.multipleOf = m), g.length && (o.allOf = [...o.allOf ?? [], ...g.map((b) => ({ multipleOf: b }))]);
  }
}, hm = (e, t, n, s) => {
  n.type = "boolean";
}, um = (e, t, n, s) => {
  t.target === "openapi-3.0" ? (n.type = "string", n.nullable = !0, n.enum = [null]) : n.type = "null";
}, dm = (e, t, n, s) => {
  n.not = {};
}, fm = (e, t, n, s) => {
}, pm = (e, t, n, s) => {
  const o = e._zod.def, i = ii(o.entries);
  if (i.length === 0) {
    n.not = {};
    return;
  }
  i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), n.enum = i;
}, mm = (e, t, n, s) => {
  const o = e._zod.def;
  if (o.values.length === 0) {
    n.not = {};
    return;
  }
  const i = [];
  for (const r of o.values)
    if (r === void 0) {
      if (an(e, t, n, s, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof r == "bigint") {
      if (an(e, t, n, s, "BigInt literals cannot be represented in JSON Schema"))
        return;
      i.push(Number(r));
    } else
      i.push(r);
  if (i.length !== 0) if (i.length === 1) {
    const r = i[0];
    n.type = r === null ? "null" : typeof r, t.target === "draft-04" || t.target === "openapi-3.0" ? n.enum = [r] : n.const = r;
  } else
    i.every((r) => typeof r == "number") && (n.type = "number"), i.every((r) => typeof r == "string") && (n.type = "string"), i.every((r) => typeof r == "boolean") && (n.type = "boolean"), i.every((r) => r === null) && (n.type = "null"), n.enum = i;
}, gm = (e, t, n, s) => {
  an(e, t, n, s, "Custom types cannot be represented in JSON Schema");
}, bm = (e, t, n, s) => {
  an(e, t, n, s, "Transforms cannot be represented in JSON Schema");
}, vm = (e, t, n, s) => {
  const o = n, i = e._zod.def, { minimum: r, maximum: a } = _e(e);
  typeof r == "number" && (o.minItems = r), typeof a == "number" && (o.maxItems = a), o.type = "array", o.items = Wt(i.element, t, {
    ...s,
    path: [...s.path, "items"]
  });
};
function eo(e) {
  const t = e._zod.def;
  return t.type === "pipe" && t.in._zod.traits.has("$ZodTransform") ? eo(t.out) : t.type === "catch" ? eo(t.innerType) : e._zod.optin;
}
const ym = (e, t, n, s) => {
  const o = n, i = e._zod.def, r = i.shape;
  if (Object.getOwnPropertySymbols(r).length && an(e, t, o, s, "Symbol keys cannot be represented in JSON Schema"))
    return;
  o.type = "object", o.properties = {};
  for (const c in r)
    hn(o.properties, c, Wt(r[c], t, {
      ...s,
      path: [...s.path, "properties", c]
    }));
  const l = [];
  for (const c of Object.keys(r)) {
    const h = i.shape[c];
    (t.io === "input" ? eo(h) === void 0 : h._zod.optout === void 0) && l.push(c);
  }
  l.length > 0 && (o.required = l), i.catchall?._zod.def.type === "never" ? o.additionalProperties = !1 : i.catchall ? i.catchall && (o.additionalProperties = Wt(i.catchall, t, {
    ...s,
    path: [...s.path, "additionalProperties"]
  })) : t.io === "output" && (o.additionalProperties = !1);
}, wm = (e, t, n, s) => {
  const o = e._zod.def, i = o.inclusive === !1, r = o.options.map((a, l) => Wt(a, t, {
    ...s,
    path: [...s.path, i ? "oneOf" : "anyOf", l]
  }));
  i ? n.oneOf = r : n.anyOf = r;
}, xm = (e, t, n, s) => {
  const o = e._zod.def, i = Wt(o.left, t, {
    ...s,
    path: [...s.path, "allOf", 0]
  }), r = Wt(o.right, t, {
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
    g.some((b, y) => b !== m[y]) && (t = { ...t, [p]: g });
  }
  const s = Array.isArray(t.type) ? t.type : [t.type], o = !s.includes("string") && s.some((p) => p === "number" || p === "integer"), i = t.enum ?? (t.const !== void 0 ? [t.const] : void 0);
  if (!o && !i?.some((p) => typeof p == "number"))
    return t;
  const { minimum: r, maximum: a, exclusiveMinimum: l, exclusiveMaximum: c, multipleOf: h, format: d, id: u, ...f } = t;
  return f.enum ? f.enum = f.enum.map((p) => typeof p == "number" ? String(p) : p) : typeof f.const == "number" && (f.const = String(f.const)), o && (f.type = "string", i || (f.pattern = (s.includes("number") ? Hi : Od).source)), f;
}
const fi = /* @__PURE__ */ new WeakMap();
function km(e) {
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
const $m = (e, t, n, s) => {
  const o = n, i = e._zod.def;
  o.type = "object";
  const r = i.keyType, a = _e(r).patterns;
  if (i.mode === "loose" && a && a.size > 0) {
    const h = Wt(i.valueType, t, {
      ...s,
      path: [...s.path, "patternProperties", "*"]
    });
    o.patternProperties = {};
    for (const d of a)
      hn(o.patternProperties, hc(d).source, h);
  } else {
    if (t.target === "draft-07" || t.target === "draft-2020-12") {
      o.propertyNames = Wt(i.keyType, t, {
        ...s,
        path: [...s.path, "propertyNames"]
      });
      let h = fi.get(t);
      h || (h = [], fi.set(t, h), t.deferred.push(() => km(t))), h.push(e);
    }
    o.additionalProperties = Wt(i.valueType, t, {
      ...s,
      path: [...s.path, "additionalProperties"]
    });
  }
  const l = r._zod.values, c = t.io === "input" && eo(i.valueType) !== void 0;
  if (l && !i.partial && !c) {
    const h = [...l].filter((d) => typeof d == "string" || typeof d == "number");
    h.length > 0 && (o.required = h.map(String));
  }
}, Mm = (e, t, n, s) => {
  const o = e._zod.def, i = Wt(o.innerType, t, s), r = t.seen.get(e);
  t.target === "openapi-3.0" ? (r.ref = o.innerType, n.nullable = !0) : n.anyOf = [i, { type: "null" }];
}, Sm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, qi = /* @__PURE__ */ Symbol();
function uc(e, t, n, s, o) {
  let i = !1;
  const r = JSON.stringify(e, (a, l) => typeof l != "bigint" ? l : (i = !0, null));
  return i ? (an(t, n, s, o, "BigInt defaults cannot be represented in JSON Schema"), qi) : JSON.parse(r);
}
const _m = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  const r = uc(o.defaultValue, e, t, n, s);
  r !== qi && (n.default = r);
}, Em = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  if (i.ref = o.innerType, t.io !== "input")
    return;
  const r = uc(o.defaultValue, e, t, n, s);
  r !== qi && (n._prefault = r);
}, Om = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
  let r;
  try {
    r = o.catchValue(void 0);
  } catch {
    an(e, t, n, s, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  n.default = r;
}, zm = (e, t, n, s) => {
  const o = e._zod.def, i = o.in._zod.traits.has("$ZodTransform"), r = t.io === "input" ? i ? o.out : o.in : o.out;
  Wt(r, t, s);
  const a = t.seen.get(e);
  a.ref = r;
}, Tm = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType, n.readOnly = !0;
}, dc = (e, t, n, s) => {
  const o = e._zod.def;
  Wt(o.innerType, t, s);
  const i = t.seen.get(e);
  i.ref = o.innerType;
}, Gr = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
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
const Rm = (e, t) => {
  Du.init(e, t), e.name = "ZodError";
  const n = Object.getPrototypeOf(e);
  Gr.has(n) || (Gr.add(n), $s(n, "format", (s) => (o) => Gu(s, o)), $s(n, "flatten", (s) => (o) => Wu(s, o)), $s(n, "addIssue", (s) => (o) => {
    s.issues.push(o), s.message = JSON.stringify(s.issues, ri, 2);
  }), $s(n, "addIssues", (s) => (o) => {
    s.issues.push(...o), s.message = JSON.stringify(s.issues, ri, 2);
  }), Object.defineProperty(n, "isEmpty", {
    configurable: !0,
    enumerable: !1,
    get() {
      return this.issues.length === 0;
    }
  }));
}, $e = /* @__PURE__ */ L("ZodError", Rm, void 0, {
  Parent: Error
}), Am = /* @__PURE__ */ Di($e), Pm = /* @__PURE__ */ Fi($e), Im = /* @__PURE__ */ Wi($e), Cm = /* @__PURE__ */ Gi($e), jm = /* @__PURE__ */ Xu($e), Lm = /* @__PURE__ */ Yu($e), Nm = /* @__PURE__ */ Ku($e), Zm = /* @__PURE__ */ Ju($e), Dm = /* @__PURE__ */ Qu($e), Fm = /* @__PURE__ */ td($e), Wm = /* @__PURE__ */ ed($e), Gm = /* @__PURE__ */ nd($e);
function Hm() {
  Ee.localeError || je(rp());
}
function Eo() {
  Ee.memoizer || je({ memoizer: sp() });
}
const Tt = /* @__PURE__ */ L("ZodType", (e, t) => (Hm(), Ot.init(e, t), e.def = t, e.type = t.type, e), {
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
    return this.check(Dg(e, t));
  },
  superRefine(e, t) {
    return this.check(Fg(e, t));
  },
  overwrite(e) {
    return this.check(/* @__PURE__ */ Un(e));
  },
  optional() {
    return Vr(this);
  },
  exactOptional() {
    return Eg(this);
  },
  nullable() {
    return qr(this);
  },
  nullish() {
    return Vr(qr(this));
  },
  nonoptional(e) {
    return Pg(this, e);
  },
  array() {
    return St(this);
  },
  or(e) {
    return Oo([this, e]);
  },
  and(e) {
    return $g(this, e);
  },
  transform(e) {
    return Xr(this, _g(e));
  },
  default(e) {
    return Tg(this, e);
  },
  prefault(e) {
    return Ag(this, e);
  },
  catch(e) {
    return Cg(this, e);
  },
  pipe(e) {
    return Xr(this, e);
  },
  readonly() {
    return Ng(this);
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
    return Al(this, "~standard", {
      ...Dl(this),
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
    return Am(this, t, n, { callee: e });
  },
  parseAsync: async function e(t, n) {
    return await Pm(this, t, n, { callee: e });
  },
  safeParse(e, t) {
    return Im(this, e, t);
  },
  async safeParseAsync(e, t) {
    return Cm(this, e, t);
  },
  // `spa` is an alias: same function object as `safeParseAsync`, as before.
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(e) {
    rn(this, "spa", e);
  },
  validate(e, t) {
    return Uu(this, e, t);
  },
  validateAsync(e, t) {
    return qu(this, e, t);
  },
  encode: function e(t, n) {
    return jm(this, t, n, { callee: e });
  },
  decode: function e(t, n) {
    return Lm(this, t, n, { callee: e });
  },
  encodeAsync: async function e(t, n) {
    return await Nm(this, t, n, { callee: e });
  },
  decodeAsync: async function e(t, n) {
    return await Zm(this, t, n, { callee: e });
  },
  safeEncode(e, t) {
    return Dm(this, e, t);
  },
  safeDecode(e, t) {
    return Fm(this, e, t);
  },
  async safeEncodeAsync(e, t) {
    return Wm(this, e, t);
  },
  async safeDecodeAsync(e, t) {
    return Gm(this, e, t);
  },
  toJSONSchema(e) {
    return om(this, {})(e);
  },
  // Reads through to the registry on every access, so it must not cache.
  get description() {
    return os.get(this)?.description;
  },
  // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
  get _def() {
    return this._zod.def;
  }
}), fc = /* @__PURE__ */ L(
  "_ZodString",
  (e, t) => {
    Ui.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => lm(e, n, s);
  },
  /* @__PURE__ */ Pl({
    format: (e) => _e(e).format ?? null,
    minLength: (e) => _e(e).minimum ?? null,
    maxLength: (e) => _e(e).maximum ?? null
  }, {
    regex(...e) {
      return this.check(/* @__PURE__ */ Wp(...e));
    },
    includes(...e) {
      return this.check(/* @__PURE__ */ Bp(...e));
    },
    startsWith(...e) {
      return this.check(/* @__PURE__ */ Up(...e));
    },
    endsWith(...e) {
      return this.check(/* @__PURE__ */ Vp(...e));
    },
    min(...e) {
      return this.check(/* @__PURE__ */ Qs(...e));
    },
    max(...e) {
      return this.check(/* @__PURE__ */ Ql(...e));
    },
    length(...e) {
      return this.check(/* @__PURE__ */ tc(...e));
    },
    nonempty(...e) {
      return this.check(/* @__PURE__ */ Qs(1, ...e));
    },
    lowercase(e) {
      return this.check(/* @__PURE__ */ Gp(e));
    },
    uppercase(e) {
      return this.check(/* @__PURE__ */ Hp(e));
    },
    trim() {
      return this.check(/* @__PURE__ */ Xp());
    },
    normalize(...e) {
      return this.check(/* @__PURE__ */ qp(...e));
    },
    toLowerCase() {
      return this.check(/* @__PURE__ */ Yp());
    },
    toUpperCase() {
      return this.check(/* @__PURE__ */ Kp());
    },
    slugify() {
      return this.check(/* @__PURE__ */ Jp());
    }
  })
), Bm = /* @__PURE__ */ L("ZodString", (e, t) => {
  Ui.init(e, t), fc.init(e, t);
}, {
  email(e) {
    return this.check(/* @__PURE__ */ hp(Ym, e));
  },
  url(e) {
    return this.check(/* @__PURE__ */ gp(Jm, e));
  },
  jwt(e) {
    return this.check(/* @__PURE__ */ Rp(fg, e));
  },
  emoji(e) {
    return this.check(/* @__PURE__ */ bp(Qm, e));
  },
  guid(e) {
    return this.check(/* @__PURE__ */ up(Km, e));
  },
  uuid(e) {
    return this.check(/* @__PURE__ */ dp(Ms, e));
  },
  uuidv4(e) {
    return this.check(/* @__PURE__ */ fp(Ms, e));
  },
  uuidv6(e) {
    return this.check(/* @__PURE__ */ pp(Ms, e));
  },
  uuidv7(e) {
    return this.check(/* @__PURE__ */ mp(Ms, e));
  },
  nanoid(e) {
    return this.check(/* @__PURE__ */ vp(tg, e));
  },
  cuid(e) {
    return this.check(/* @__PURE__ */ yp(eg, e));
  },
  cuid2(e) {
    return this.check(/* @__PURE__ */ wp(ng, e));
  },
  ulid(e) {
    return this.check(/* @__PURE__ */ xp(sg, e));
  },
  base64(e) {
    return this.check(/* @__PURE__ */ Op(hg, e));
  },
  base64url(e) {
    return this.check(/* @__PURE__ */ zp(ug, e));
  },
  xid(e) {
    return this.check(/* @__PURE__ */ kp(og, e));
  },
  ksuid(e) {
    return this.check(/* @__PURE__ */ $p(ig, e));
  },
  ipv4(e) {
    return this.check(/* @__PURE__ */ Mp(rg, e));
  },
  ipv6(e) {
    return this.check(/* @__PURE__ */ Sp(ag, e));
  },
  cidrv4(e) {
    return this.check(/* @__PURE__ */ _p(lg, e));
  },
  cidrv6(e) {
    return this.check(/* @__PURE__ */ Ep(cg, e));
  },
  e164(e) {
    return this.check(/* @__PURE__ */ Tp(dg, e));
  },
  datetime(e) {
    return this.check(/* @__PURE__ */ Ap(Um, e));
  },
  date(e) {
    return this.check(/* @__PURE__ */ Pp(Vm, e));
  },
  time(e) {
    return this.check(/* @__PURE__ */ Ip(qm, e));
  },
  duration(e) {
    return this.check(/* @__PURE__ */ Cp(Xm, e));
  }
});
function Ut(e) {
  return /* @__PURE__ */ cp(Bm, e);
}
const Pt = /* @__PURE__ */ L("ZodStringFormat", (e, t) => {
  zt.init(e, t), fc.init(e, t);
}), Um = /* @__PURE__ */ L("ZodISODateTime", (e, t) => {
  uf.init(e, t), Pt.init(e, t);
}), Vm = /* @__PURE__ */ L("ZodISODate", (e, t) => {
  df.init(e, t), Pt.init(e, t);
}), qm = /* @__PURE__ */ L("ZodISOTime", (e, t) => {
  ff.init(e, t), Pt.init(e, t);
}), Xm = /* @__PURE__ */ L("ZodISODuration", (e, t) => {
  pf.init(e, t), Pt.init(e, t);
}), Ym = /* @__PURE__ */ L("ZodEmail", (e, t) => {
  Yd.init(e, t), Pt.init(e, t);
}), Km = /* @__PURE__ */ L("ZodGUID", (e, t) => {
  qd.init(e, t), Pt.init(e, t);
}), Ms = /* @__PURE__ */ L("ZodUUID", (e, t) => {
  Xd.init(e, t), Pt.init(e, t);
}), Jm = /* @__PURE__ */ L("ZodURL", (e, t) => {
  nf.init(e, t), Pt.init(e, t);
}), Qm = /* @__PURE__ */ L("ZodEmoji", (e, t) => {
  sf.init(e, t), Pt.init(e, t);
}), tg = /* @__PURE__ */ L("ZodNanoID", (e, t) => {
  of.init(e, t), Pt.init(e, t);
}), eg = /* @__PURE__ */ L("ZodCUID", (e, t) => {
  rf.init(e, t), Pt.init(e, t);
}), ng = /* @__PURE__ */ L("ZodCUID2", (e, t) => {
  af.init(e, t), Pt.init(e, t);
}), sg = /* @__PURE__ */ L("ZodULID", (e, t) => {
  lf.init(e, t), Pt.init(e, t);
}), og = /* @__PURE__ */ L("ZodXID", (e, t) => {
  cf.init(e, t), Pt.init(e, t);
}), ig = /* @__PURE__ */ L("ZodKSUID", (e, t) => {
  hf.init(e, t), Pt.init(e, t);
}), rg = /* @__PURE__ */ L("ZodIPv4", (e, t) => {
  mf.init(e, t), Pt.init(e, t);
}), ag = /* @__PURE__ */ L("ZodIPv6", (e, t) => {
  bf.init(e, t), Pt.init(e, t);
}), lg = /* @__PURE__ */ L("ZodCIDRv4", (e, t) => {
  vf.init(e, t), Pt.init(e, t);
}), cg = /* @__PURE__ */ L("ZodCIDRv6", (e, t) => {
  wf.init(e, t), Pt.init(e, t);
}), hg = /* @__PURE__ */ L("ZodBase64", (e, t) => {
  xf.init(e, t), Pt.init(e, t);
}), ug = /* @__PURE__ */ L("ZodBase64URL", (e, t) => {
  $f.init(e, t), Pt.init(e, t);
}), dg = /* @__PURE__ */ L("ZodE164", (e, t) => {
  Mf.init(e, t), Pt.init(e, t);
}), fg = /* @__PURE__ */ L("ZodJWT", (e, t) => {
  _f.init(e, t), Pt.init(e, t);
}), pc = /* @__PURE__ */ L(
  "ZodNumber",
  (e, t) => {
    Ul.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => cm(e, n, s, o), e.isFinite = !0;
  },
  /* @__PURE__ */ Pl({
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
      return this.check(/* @__PURE__ */ Ir(e, t));
    },
    gte(e, t) {
      return this.check(/* @__PURE__ */ Ho(e, t));
    },
    min(e, t) {
      return this.check(/* @__PURE__ */ Ho(e, t));
    },
    lt(e, t) {
      return this.check(/* @__PURE__ */ Pr(e, t));
    },
    lte(e, t) {
      return this.check(/* @__PURE__ */ Go(e, t));
    },
    max(e, t) {
      return this.check(/* @__PURE__ */ Go(e, t));
    },
    int(e) {
      return this.check(Hr(e));
    },
    safe(e) {
      return this.check(Hr(e));
    },
    positive(e) {
      return this.check(/* @__PURE__ */ Ir(0, e));
    },
    nonnegative(e) {
      return this.check(/* @__PURE__ */ Ho(0, e));
    },
    negative(e) {
      return this.check(/* @__PURE__ */ Pr(0, e));
    },
    nonpositive(e) {
      return this.check(/* @__PURE__ */ Go(0, e));
    },
    multipleOf(e, t) {
      return this.check(/* @__PURE__ */ Cr(e, t));
    },
    step(e, t) {
      return this.check(/* @__PURE__ */ Cr(e, t));
    },
    finite() {
      return this;
    }
  })
);
function Xi(e) {
  return /* @__PURE__ */ jp(pc, e);
}
const pg = /* @__PURE__ */ L("ZodNumberFormat", (e, t) => {
  Ef.init(e, t), pc.init(e, t);
});
function Hr(e) {
  return /* @__PURE__ */ Lp(pg, e);
}
const mg = /* @__PURE__ */ L("ZodBoolean", (e, t) => {
  Of.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => hm(e, n, s);
});
function On(e) {
  return /* @__PURE__ */ Np(mg, e);
}
const gg = /* @__PURE__ */ L("ZodNull", (e, t) => {
  zf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => um(e, n, s);
});
function bg(e) {
  return /* @__PURE__ */ Zp(gg, e);
}
const vg = /* @__PURE__ */ L("ZodUnknown", (e, t) => {
  Tf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => fm();
});
function ds() {
  return /* @__PURE__ */ Dp(vg);
}
const yg = /* @__PURE__ */ L("ZodNever", (e, t) => {
  Rf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => dm(e, n, s);
});
function mc(e) {
  return /* @__PURE__ */ Fp(yg, e);
}
const wg = /* @__PURE__ */ L("ZodArray", (e, t) => {
  Eo(), If.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => vm(e, n, s, o), e.element = t.element;
}, {
  min(e, t) {
    return this.check(/* @__PURE__ */ Qs(e, t));
  },
  nonempty(e) {
    return this.check(/* @__PURE__ */ Qs(1, e));
  },
  max(e, t) {
    return this.check(/* @__PURE__ */ Ql(e, t));
  },
  length(e, t) {
    return this.check(/* @__PURE__ */ tc(e, t));
  },
  unwrap() {
    return this.element;
  }
});
function St(e, t) {
  return /* @__PURE__ */ Qp(wg, e, t);
}
const gc = /* @__PURE__ */ L("ZodObject", (e, t) => {
  Eo(), Lf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => ym(e, n, s, o), Au(e, "shape", (n) => n._zod.def.shape, !1);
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
    return this.clone(pe(this._zod.def, { catchall: mc() }));
  },
  strip() {
    return this.clone(pe(this._zod.def, { catchall: void 0 }));
  },
  extend(e) {
    return xu(this, e);
  },
  safeExtend(e) {
    return ku(this, e);
  },
  merge(e) {
    return $u(this, e);
  },
  pick(e) {
    return yu(this, e);
  },
  omit(e) {
    return wu(this, e);
  },
  partial(...e) {
    return mr(bc, this, e[0]);
  },
  exactPartial(...e) {
    return mr(vc, this, e[0], "exactPartial");
  },
  required(...e) {
    return Mu(yc, this, e[0]);
  }
});
function Lt(e, t) {
  return new gc({
    type: "object",
    shape: e,
    catchall: mc(),
    ...ot(t)
  });
}
function Br(e, t) {
  return new gc({
    type: "object",
    shape: e,
    catchall: ds(),
    ...ot(t)
  });
}
const xg = /* @__PURE__ */ L("ZodUnion", (e, t) => {
  Nf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => wm(e, n, s, o), e.options = t.options;
});
function Oo(e, t) {
  return new xg({
    type: "union",
    options: e,
    ...ot(t)
  });
}
const kg = /* @__PURE__ */ L("ZodIntersection", (e, t) => {
  Zf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => xm(e, n, s, o);
});
function $g(e, t) {
  return new kg({
    type: "intersection",
    left: e,
    right: t
  });
}
const Ur = /* @__PURE__ */ L("ZodRecord", (e, t) => {
  Eo(), Df.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => $m(e, n, s, o), e.keyType = t.keyType, e.valueType = t.valueType;
});
function no(e, t, n) {
  return !t || !t._zod ? new Ur({
    type: "record",
    keyType: Ut(),
    valueType: e,
    ...ot(t)
  }) : new Ur({
    type: "record",
    keyType: e,
    valueType: t,
    ...ot(n)
  });
}
const pi = /* @__PURE__ */ L("ZodEnum", (e, t) => {
  Ff.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (s, o, i) => pm(e, s, o), e.enum = t.entries, e.options = [...e._zod.values];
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
      ...ot(o),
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
      ...ot(o),
      entries: i
    });
  };
});
function Me(e, t) {
  const n = Array.isArray(e) ? Object.fromEntries(e.map((s) => [s, s])) : e;
  return new pi({
    type: "enum",
    entries: n,
    ...ot(t)
  });
}
const Mg = /* @__PURE__ */ L("ZodLiteral", (e, t) => {
  Wf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => mm(e, n, s, o), e.values = new Set(t.values), Object.defineProperty(e, "value", {
    get() {
      if (t.values.length > 1)
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      return t.values[0];
    }
  });
});
function Hn(e, t) {
  return new Mg({
    type: "literal",
    values: Array.isArray(e) ? e : [e],
    ...ot(t)
  });
}
const Sg = /* @__PURE__ */ L("ZodTransform", (e, t) => {
  Eo(), Gf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => bm(e, n, s, o), e._zod.parse = (n, s) => {
    if (s.direction === "backward")
      throw new Il(e.constructor.name);
    n.addIssue = (i) => {
      if (typeof i == "string")
        n.issues.push(us(i, n.value, t));
      else {
        const r = i;
        r.fatal && (r.continue = !1), r.code ?? (r.code = "custom"), "input" in r || (r.input = n.value), r.inst ?? (r.inst = e), n.issues.push(us(r));
      }
    };
    const o = t.transform(n.value, n);
    return o instanceof Promise ? o.then((i) => (n.value = i, n)) : (n.value = o, n);
  };
});
function _g(e) {
  return new Sg({
    type: "transform",
    transform: e
  });
}
const bc = /* @__PURE__ */ L("ZodOptional", (e, t) => {
  Xl.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => dc(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Vr(e) {
  return new bc({
    type: "optional",
    innerType: e
  });
}
const vc = /* @__PURE__ */ L("ZodExactOptional", (e, t) => {
  Hf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => dc(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Eg(e) {
  return new vc({
    type: "optional",
    innerType: e
  });
}
const Og = /* @__PURE__ */ L("ZodNullable", (e, t) => {
  Bf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Mm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function qr(e) {
  return new Og({
    type: "nullable",
    innerType: e
  });
}
const zg = /* @__PURE__ */ L("ZodDefault", (e, t) => {
  Uf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => _m(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeDefault = e.unwrap;
});
function Tg(e, t) {
  return new zg({
    type: "default",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Ol(t);
    }
  });
}
const Rg = /* @__PURE__ */ L("ZodPrefault", (e, t) => {
  Vf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Em(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ag(e, t) {
  return new Rg({
    type: "prefault",
    innerType: e,
    get defaultValue() {
      return typeof t == "function" ? t() : Ol(t);
    }
  });
}
const yc = /* @__PURE__ */ L("ZodNonOptional", (e, t) => {
  qf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Sm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Pg(e, t) {
  return new yc({
    type: "nonoptional",
    innerType: e,
    ...ot(t)
  });
}
const Ig = /* @__PURE__ */ L("ZodCatch", (e, t) => {
  Xf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Om(e, n, s, o), e.unwrap = () => e._zod.def.innerType, e.removeCatch = e.unwrap;
});
function Cg(e, t) {
  return new Ig({
    type: "catch",
    innerType: e,
    catchValue: typeof t == "function" ? t : Iu(t)
  });
}
const jg = /* @__PURE__ */ L("ZodPipe", (e, t) => {
  Yf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => zm(e, n, s, o), e.in = t.in, e.out = t.out;
});
function Xr(e, t) {
  return new jg({
    type: "pipe",
    in: e,
    out: t
    // ...util.normalizeParams(params),
  });
}
const Lg = /* @__PURE__ */ L("ZodReadonly", (e, t) => {
  Kf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => Tm(e, n, s, o), e.unwrap = () => e._zod.def.innerType;
});
function Ng(e) {
  return new Lg({
    type: "readonly",
    innerType: e
  });
}
const Zg = /* @__PURE__ */ L("ZodCustom", (e, t) => {
  Jf.init(e, t), Tt.init(e, t), e._zod.processJSONSchema = (n, s, o) => gm(e, n, s, o);
});
function Dg(e, t = {}) {
  return /* @__PURE__ */ tm(Zg, e, t);
}
function Fg(e, t) {
  return /* @__PURE__ */ em(e, t);
}
const Wg = /^[a-z][a-z0-9-]*$/, dn = ["idle", "active", "busy", "ok", "error", "off"], Yi = ["idle", "active", "error", "off"], Fe = ["added", "changed", "removed"], Gg = ["added", "changed", "removed", "none"], re = Ut().regex(Wg).describe("Lowercase letters, digits and hyphens, starting with a letter"), he = Ut().min(1).describe("Id of an object in this scene"), ge = (e) => Ut().min(1).max(e), wc = Lt({
  file: Ut().min(1).describe("Path relative to the repository root"),
  line: Xi().int().min(1).optional(),
  symbol: Ut().min(1).optional()
}), xc = no(Ut().min(Y.dataKey.min).max(Y.dataKey.max), Oo([Ut().max(Y.valueText.hard), Xi(), On()])).meta({ maxProperties: Y.dataEntries.hard }), Hg = Me(Fe), Oe = {
  note: ge(Y.note.hard).optional().describe("One or two sentences: what this object is and does. Not drawn"),
  ref: St(wc).max(Y.refEntries.hard).optional(),
  data: xc.optional(),
  change: Hg.optional().describe("What the work did to this object")
}, ze = ge(Y.label.hard), zo = ge(Y.sublabel.hard), Bg = Lt({
  status: Me(dn).nullable().optional(),
  badge: ge(Y.badge.hard).nullable().optional(),
  label: ze.nullable().optional(),
  sublabel: zo.nullable().optional()
}), Ug = Lt({
  at: he,
  text: ge(Y.calloutText.hard)
}), Vg = {
  say: ge(Y.say.hard).optional().describe("What this step tells, in one to three spoken sentences"),
  part: ge(Y.part.hard).optional().describe("Starts a chapter with this title"),
  title: ge(Y.stepTitle.hard).optional().describe("Short caption drawn in a corner for this step only"),
  show: St(he).optional(),
  hide: St(he).optional(),
  set: no(he, Bg).optional(),
  mark: no(he, Me(Gg)).optional(),
  camera: Oo([Hn("all"), St(he).min(1)]).optional(),
  focus: St(he).min(1).optional(),
  pulse: St(he).optional(),
  callout: St(Ug).max(Y.calloutsPerStep.hard).optional()
}, Ki = ge(Y.sceneTitle.hard), kc = ge(Y.summary.hard);
function To(e, t, n) {
  const s = Lt({ ...Vg, ...n });
  return Lt({
    version: Hn(1).optional(),
    id: re.optional(),
    template: Hn(e),
    title: Ki,
    summary: kc.optional(),
    ...t,
    steps: St(s).min(Y.stepsHard.min).max(Y.stepsHard.max)
  });
}
const Yr = Lt({
  version: Hn(1),
  title: Ki,
  scenes: St(ds()).min(Y.scenesHard.min).max(Y.scenesHard.max)
}), Kr = Br({
  version: Hn(1).optional(),
  id: re.optional(),
  template: Ut(),
  title: Ki,
  summary: kc.optional(),
  steps: St(
    Br({
      say: ge(Y.say.hard).optional(),
      part: ge(Y.part.hard).optional(),
      title: ge(Y.stepTitle.hard).optional()
    })
  ).min(Y.stepsHard.min).max(Y.stepsHard.max)
});
function Sn(e) {
  return /^[aeiou]/.test(e) ? `an ${e}` : `a ${e}`;
}
function so(e) {
  return `${e[0]?.toUpperCase() ?? ""}${e.slice(1)}`;
}
function T(e) {
  return JSON.stringify(e);
}
function wt(e) {
  return e.map(T).join(", ");
}
function vn(e, t, n = `${t}s`) {
  return `${e} ${e === 1 ? t : n}`;
}
function qg(e, t) {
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
function Xg(e, t) {
  let n, s = 1 / 0;
  const o = e.toLowerCase();
  for (const r of t) {
    const a = qg(o, r.toLowerCase());
    a < s && (s = a, n = r);
  }
  if (n === void 0) return;
  const i = Math.max(2, Math.ceil(e.length / 3));
  if (s <= i || n.toLowerCase().includes(o) || o.includes(n.toLowerCase())) return n;
}
function oe(e, t) {
  const n = Xg(e, t);
  return n === void 0 ? void 0 : `Did you mean ${T(n)}?`;
}
function Bo(e) {
  return e === null ? "null" : Array.isArray(e) ? "an array" : typeof e == "string" ? `the text ${T(e.length > 40 ? `${e.slice(0, 40)}…` : e)}` : typeof e == "number" ? `the number ${String(e)}` : typeof e == "boolean" ? `the value ${String(e)}` : typeof e == "object" ? "an object" : "nothing";
}
function $c(e) {
  if (!Number.isFinite(e)) return String(e);
  const t = String(e), n = /^(-?)(\d+)(?:\.(\d+))?e([+-]\d+)$/.exec(t);
  if (!n) return t;
  const s = n[1] ?? "", o = `${n[2] ?? ""}${n[3] ?? ""}`, i = Number(n[4]) - (n[3]?.length ?? 0);
  if (i >= 0) return `${s}${o}${"0".repeat(i)}`;
  const r = o.length + i;
  return r > 0 ? `${s}${o.slice(0, r)}.${o.slice(r)}` : `${s}0.${"0".repeat(-r)}${o}`;
}
function fs(e) {
  return typeof e != "object" || e === null ? void 0 : e._zod?.def;
}
function is(e) {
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
function Jr(e, t) {
  const n = fs(e);
  if (n?.type !== "union" || !n.options) return e;
  for (const s of n.options) {
    const o = is(s), i = fs(o);
    if (i?.type === "object" && typeof t == "object" && t !== null && !Array.isArray(t) || i?.type === "array" && Array.isArray(t)) return o;
  }
  return e;
}
function Yg(e, t, n) {
  let s = is(e), o = n;
  for (const i of t) {
    s = is(Jr(s, o));
    const r = fs(s);
    if (!r) return;
    if (r.type === "object" && r.shape && typeof i == "string")
      s = r.shape[i];
    else if (r.type === "array" && typeof i == "number")
      s = r.element;
    else if (r.type === "record")
      s = r.valueType;
    else
      return;
    o = Mc(o, [i]), s = is(s);
  }
  return is(Jr(s, o));
}
function Kg(e, t, n) {
  const s = fs(Yg(e, t, n));
  return s?.type === "object" && s.shape ? Object.keys(s.shape) : [];
}
function Mc(e, t) {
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
function Jg(e) {
  for (let t = e.length - 1; t >= 0; t--) {
    const n = e[t];
    if (typeof n == "string") return n;
  }
  return "value";
}
function Qr(e) {
  const t = [];
  for (const s of e) {
    const o = s[0];
    o && (o.code === "invalid_type" ? t.push(mi(o.expected)) : o.code === "invalid_value" && t.push(o.values.map((i) => JSON.stringify(i)).join(" or ")));
  }
  const n = [...new Set(t)];
  return n.length > 0 ? n.join(", or ") : "a different value";
}
function Qg(e) {
  const t = e.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^[^a-z]+/, "").replace(/-+$/g, "").replace(/-{2,}/g, "-");
  return `Use lowercase letters, digits and hyphens, starting with a letter, for example ${T(t === "" ? "node-1" : t)}.`;
}
const tb = {
  focus: 'Leave "focus" out when nothing should be dimmed: an empty list would dim every object.',
  camera: 'Use "all", or list the ids to fit.'
};
function Ro(e, t, n, s, o = []) {
  for (const i of e) {
    const r = [...o, ...i.path];
    eb(i, r, t, n, s);
  }
}
function eb(e, t, n, s, o) {
  const i = Mc(s, t), r = Jg(t);
  switch (e.code) {
    case "unrecognized_keys": {
      const a = Kg(n, t, s);
      for (const l of e.keys) {
        const h = oe(l, a) ?? (a.length > 0 ? `Allowed fields here: ${wt(a)}.` : void 0);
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
      const c = [typeof i == "string" ? oe(i, e.values.filter((h) => typeof h == "string")) : void 0, `Use ${a.length === 1 ? "" : "one of: "}${a.join(", ")}.`].filter(Boolean).join(" ");
      o.error(t, `${so(Bo(i))} is not allowed for ${T(r)}.`, c);
      return;
    }
    case "too_small": {
      e.origin === "string" ? o.error(t, `${T(r)} must not be empty.`) : e.origin === "array" || e.origin === "set" ? o.error(t, `${T(r)} needs at least ${String(e.minimum)} ${Number(e.minimum) === 1 ? "entry" : "entries"}.`, tb[r]) : o.error(t, `${T(r)} must be at least ${String(e.minimum)}.`);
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
      e.format === "regex" && typeof i == "string" ? o.error(t, `${T(i)} is not a valid id.`, Qg(i)) : o.error(t, `${T(r)} has the wrong format.`);
      return;
    }
    case "invalid_union": {
      const a = e.errors.find((l) => l.some((c) => c.path.length > 0));
      if (a && i !== void 0 && typeof i == "object") {
        Ro(a, n, s, o, t);
        return;
      }
      i === void 0 ? o.error(t, `Missing required field ${T(r)}.`, `Use ${Qr(e.errors)}.`) : o.error(t, `${so(Bo(i))} is not allowed for ${T(r)}.`, `Use ${Qr(e.errors)}.`);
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
function nb(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e) && Object.prototype.hasOwnProperty.call(e, "scenes");
}
function ta(e) {
  return Object.prototype.hasOwnProperty.call(e, "scenes");
}
function Ss(e) {
  return [.../* @__PURE__ */ new Set([...e.drawn.keys(), ...e.named])];
}
function Sc(e, t, n, s) {
  if (typeof e != "object" || e === null || Array.isArray(e)) {
    t.error([], "A scene must be a JSON object.", 'Write { "version": 1, "template": "flow", "title": …, "steps": [ … ] }.');
    return;
  }
  const o = e, i = o.template;
  if (i === void 0) {
    t.error(["template"], 'Missing required field "template".', `Use one of: ${wt(Ss(s))}.`);
    return;
  }
  if (typeof i != "string") {
    t.error(["template"], '"template" must be text.', `Use one of: ${wt(Ss(s))}.`);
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
      `This build draws: ${wt([...s.drawn.keys()])}.`
    );
    const l = Kr.safeParse(e);
    if (!l.success) {
      Ro(l.error.issues, Kr, e, t);
      return;
    }
    return { ...l.data, version: 1 };
  }
  const a = oe(i, Ss(s));
  t.error(["template"], `Unknown template ${T(i)}.`, `${a ? `${a} ` : ""}Templates: ${wt(Ss(s))}.`);
}
function sb(e) {
  const { version: t, ...n } = e;
  return { version: 1, ...n };
}
function ob(e, t, n) {
  const s = Yr.safeParse(e);
  if (!s.success && (Ro(s.error.issues, Yr, e, t), !Array.isArray(e.scenes)))
    return;
  const o = Array.isArray(e.scenes) ? e.scenes : [];
  o.length > Y.scenesRecommended && t.warn(["scenes"], `The deck has ${String(o.length)} scenes; up to ${String(Y.scenesRecommended)} reads best.`);
  const i = /* @__PURE__ */ new Map(), r = [];
  if (o.forEach((a, l) => {
    const c = t.child(["scenes", l]);
    if (typeof a == "object" && a !== null && !Array.isArray(a)) {
      const d = a.id;
      if (d === void 0)
        c.error(["id"], 'A scene inside a deck needs an "id".', 'Add an "id" such as "overview", unique within the deck.');
      else if (typeof d == "string") {
        const u = i.get(d);
        u !== void 0 ? c.error(["id"], `The scene id ${T(d)} is already used by scenes[${String(u)}].`, "Scene ids are unique within a deck.") : i.set(d, l);
      }
    }
    const h = Sc(a, c, !0, n);
    h && r.push(sb(h));
  }), !(t.failed || !s.success))
    return { version: 1, title: s.data.title, scenes: r };
}
function ib(e, t) {
  const n = new Pi();
  let s;
  try {
    nb(e) ? s = ob(e, n, t) : s = Sc(e, n, !1, t);
  } catch (o) {
    n.error([], `The visuals library failed while checking this input (${o instanceof Error ? o.message : String(o)}). This is a fault of the library, not of the scene.`, "Report it to the visuals library with the scene. Changing the scene will not fix it."), s = void 0;
  }
  return !s || n.failed ? (n.errors.length === 0 && n.error([], "The input is not a valid scene or deck."), { ok: !1, issues: n.errors, warnings: n.warnings }) : { ok: !0, value: s, warnings: n.warnings };
}
class rb {
  constructor(t, n) {
    this.value = t, this.isDeck = ta(t);
    const s = ta(t) ? t.scenes : [t];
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
    return n && (o.retiming = n), $l(this.seeds(t), o);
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
function ab(e, t) {
  const n = e.width > ee.width, s = e.height > ee.height;
  if (!n && !s) return;
  const o = Math.ceil(e.width), i = Math.ceil(e.height), r = [n ? `${String(o)} label sizes wide (the budget is ${String(ee.width)})` : "", s ? `${String(i)} label sizes high (the budget is ${String(ee.height)})` : ""].filter(Boolean).join(" and "), a = [n ? e.narrower : "", s ? e.lower : ""].filter(Boolean).join(" ");
  t.warn([], `At "all" the picture would be ${r}, so its text would be drawn under ${String(ee.text)} px in a picture of ${ee.picture}.`, a);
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
        Ro(s.error.issues, e.schema, t, n.sink);
        return;
      }
      const o = e.normalise(s.data), i = n.sink.errors.length;
      if (e.check(s.data, o, n), n.sink.errors.length > i) return;
      const r = e.size?.(o) ?? null;
      return r && ab(r, n.sink), o;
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
    for (const [o, i] of s) {
      const r = String(i);
      r.length > Y.valueText.hard ? e.error([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long as text; the limit is ${String(Y.valueText.hard)}.`, "Shorten the value.") : r.length > Y.valueText.recommended && e.warn([...t, "data", o], `The value of ${T(o)} is ${String(r.length)} characters long; up to ${String(Y.valueText.recommended)} reads best.`);
    }
  }
}
function lb(e, t, n) {
  Ft(e, [...t, "say"], n.say, Y.say, '"say"'), Ft(e, [...t, "part"], n.part, Y.part, '"part"'), Ft(e, [...t, "title"], n.title, Y.stepTitle, "The title");
  for (const [o, i] of Object.entries(n.set ?? {}))
    Ft(e, [...t, "set", o, "badge"], i.badge, Y.badge, "The badge"), Ft(e, [...t, "set", o, "label"], i.label, Y.label, "The label"), Ft(e, [...t, "set", o, "sublabel"], i.sublabel, Y.sublabel, "The sublabel");
  const s = n.callout ?? [];
  s.length > Y.calloutsPerStep.recommended && e.warn([...t, "callout"], `${String(s.length)} callouts in one step; up to ${String(Y.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step."), s.forEach((o, i) => Ft(e, [...t, "callout", i, "text"], o.text, Y.calloutText, "The callout text"));
}
function Po(e, t, n) {
  const s = n ? Y.stepsInDeckRecommended : Y.stepsRecommended;
  (t < s.min || t > s.max) && e.warn(["steps"], `The scene has ${String(t)} ${t === 1 ? "step" : "steps"}; ${String(s.min)} to ${String(s.max)} read best${n ? " inside a deck" : ""}.`);
}
function cb(e) {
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
function Je(e, t, n, s, o, i = "Split the picture into several scenes, or move details into an inner part.") {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`);
}
function hb(e, t) {
  return `${e}->${t}`;
}
function ub(e, t, n, s = "edge", o = "edges") {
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
function db(e) {
  return {
    hidden: e.hidden,
    status: "idle",
    badge: null,
    label: e.label,
    sublabel: e.sublabel,
    mark: e.change
  };
}
function fb(e) {
  const t = /* @__PURE__ */ new Map();
  for (const [n, s] of e) t.set(n, { ...s });
  return t;
}
function pb(e, t, n) {
  for (const s of t ?? []) {
    const o = e.get(s);
    o && (o.hidden = !1);
  }
  for (const s of n ?? []) {
    const o = e.get(s);
    o && (o.hidden = !0);
  }
}
function mb(e, t) {
  if (t)
    for (const [n, s] of Object.entries(t)) {
      const o = e.get(n);
      o && (o.mark = s === "none" ? null : s);
    }
}
function ea(e, t) {
  const n = [], s = /* @__PURE__ */ new Set([e]), o = [...t.containers(e)];
  for (; o.length > 0; ) {
    const i = o.shift();
    s.has(i) || (s.add(i), n.push(i), o.push(...t.containers(i)));
  }
  return n;
}
function _c(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  if (e === null) {
    for (const l of t.ids()) s.set(l, "normal");
    return s;
  }
  const o = new Set(e), i = /* @__PURE__ */ new Set();
  for (const l of t.ids())
    (o.has(l) || ea(l, t).some((c) => o.has(c))) && i.add(l);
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
      for (const c of ea(l, t)) a.add(c);
  for (const l of t.ids()) s.set(l, r.has(l) || a.has(l) ? "focused" : "dimmed");
  return s;
}
const gb = ["status", "badge", "label", "sublabel"];
class na {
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
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Set(), r = (l) => {
    const c = o.get(l);
    if (c !== void 0) return c;
    const h = e.get(l), d = t.get(l);
    if (!h || !d || i.has(l)) return !1;
    i.add(l);
    let u = !d.hidden;
    u && n && (u = n(l));
    for (const f of s(l)) {
      if (!u) break;
      e.get(f) && (u = r(f));
    }
    return u && h.ends && (u = r(h.ends[0]) && r(h.ends[1])), i.delete(l), o.set(l, u), u;
  }, a = /* @__PURE__ */ new Set();
  for (const l of e.ids()) r(l) && a.add(l);
  return a;
}
function Ec(e, t, n) {
  const s = t.containers;
  if (!s) return new na(e, (i) => e.containers(i), !1);
  const o = /* @__PURE__ */ new Map();
  return new na(
    e,
    (i) => {
      let r = o.get(i);
      return r || (r = s(i, n) ?? e.containers(i), o.set(i, r)), r;
    },
    !0
  );
}
function bb(e, t, n) {
  const s = n.region?.(e, t) ?? null;
  return s || (e === "all" ? { kind: "all" } : { kind: "ids", ids: [...e] });
}
function sa(e) {
  return { status: e.status, badge: e.badge, label: e.label, sublabel: e.sublabel };
}
function vb(e, t) {
  e.status = t.status, e.badge = t.badge, e.label = t.label, e.sublabel = t.sublabel;
}
function yb(e, t, n) {
  const s = e, o = (u, f, p, m, g, b, y) => {
    const k = n.gate ? (A) => n.gate(A, m) : null, v = Ec(s, n, m), w = (A) => v.containers(A), M = oo(e, f, k, w), z = k ? oo(e, f, null, w) : M, S = n.drawn, R = S ? new Set([...M].filter((A) => S(A, m, M))) : M, _ = b?.focus ? [...b.focus] : null;
    return {
      index: u,
      objects: f,
      visible: M,
      placed: z,
      drawn: R,
      graph: v,
      set: p,
      camera: g,
      region: bb(g, m, n),
      focus: _,
      emphasis: _c(_, v, M),
      title: b?.title ?? null,
      pulse: [...new Set(b?.pulse ?? [])],
      callouts: (b?.callout ?? []).map((A) => ({ at: A.at, text: A.text })),
      lasting: m,
      moment: n.moment(b, { index: u, lasting: m, visible: M, drawn: R, objects: f, previous: y })
    };
  }, i = /* @__PURE__ */ new Map();
  for (const u of e.objects.values()) i.set(u.id, db(u));
  let r = /* @__PURE__ */ new Map();
  for (const [u, f] of i) r.set(u, sa(f));
  let a = /* @__PURE__ */ new Map(), l = n.initial(), c = "all", h = i;
  const d = [o(-1, i, a, l, c, null, null)];
  return t.forEach((u, f) => {
    h = fb(h);
    for (const [m, g] of h) {
      const b = r.get(m);
      b && vb(g, b);
    }
    const p = l;
    l = n.lasting(p, u, h, f), r = /* @__PURE__ */ new Map();
    for (const [m, g] of h) r.set(m, sa(g));
    if (pb(h, u.show, u.hide), u.set) {
      a = new Map([...a].map(([m, g]) => [m, { ...g }]));
      for (const [m, g] of Object.entries(u.set)) {
        if (!e.get(m)) continue;
        let y = a.get(m) ?? {};
        for (const k of gb) {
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
    mb(h, u.mark), u.camera !== void 0 ? c = u.camera === "all" ? "all" : [...u.camera] : n.resetsCamera?.(p, l) && (c = "all"), d.push(o(f, h, a, l, c, u, d[d.length - 1] ?? null));
  }), d;
}
function _s(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * n * e + 3 * s * n * n * t + n * n * n;
}
function wb(e, t, n) {
  const s = 1 - n;
  return 3 * s * s * e + 6 * s * n * (t - e) + 3 * n * n * (1 - t);
}
function xb(e, t, n, s) {
  return (o) => {
    if (!(o > 0)) return 0;
    if (o >= 1) return 1;
    let i = o;
    for (let r = 0; r < 8; r++) {
      const a = _s(e, n, i) - o;
      if (Math.abs(a) < 1e-7) break;
      const l = wb(e, n, i);
      if (Math.abs(l) < 1e-6) break;
      i -= a / l;
    }
    if (!(i >= 0 && i <= 1) || Math.abs(_s(e, n, i) - o) > 1e-5) {
      let r = 0, a = 1;
      i = o;
      for (let l = 0; l < 40; l++) {
        const c = _s(e, n, i);
        if (Math.abs(c - o) < 1e-7) break;
        c < o ? r = i : a = i, i = (r + a) / 2;
      }
    }
    return _s(t, s, i);
  };
}
const be = xb(0.42, 0, 0.58, 1);
function kb(e, t) {
  return e.length === t.length && e.every((n, s) => n === t[s]);
}
function Oc(e, t, n) {
  if (!e.index.get(t) || n > 32) return { kind: "own", id: t };
  if (e.gate && e.gate(t, e.prev.lasting) !== e.gate(t, e.cur.lasting)) return { kind: "template" };
  const o = e.prev.graph.containers(t), i = e.cur.graph.containers(t);
  if (!kb(o, i)) return { kind: "template" };
  for (const r of i)
    if (e.index.get(r) && e.prev.visible.has(r) !== e.cur.visible.has(r))
      return Oc(e, r, n + 1);
  return { kind: "own", id: t };
}
function Ji(e, t, n = 0) {
  if (e.prev.visible.has(t) === e.cur.visible.has(t)) return { kind: "template" };
  const s = e.drawn;
  if (s && (!s(t, e.prev.lasting, e.prev.visible) || !s(t, e.cur.lasting, e.cur.visible))) return { kind: "template" };
  const o = e.index.get(t)?.ends;
  if (o && n < 8) {
    for (const i of o)
      if (e.prev.visible.has(i) !== e.cur.visible.has(i) && !(!e.prev.drawn.has(i) && !e.cur.drawn.has(i)) && Ji(e, i, n + 1).kind === "template")
        return { kind: "template" };
  }
  return Oc(e, t, 0);
}
function $b(e, t) {
  const n = e?.indexOf(t) ?? -1;
  return n < 0 ? 1 / 0 : n;
}
function Uo(e) {
  return [...new Set(e ?? [])];
}
function Mb(e, t) {
  for (const [n, s] of t.emphasis)
    if (s === "dimmed" != (e.emphasis.get(n) === "dimmed")) return !0;
  return !1;
}
function Sb(e, t) {
  const { index: n, prev: s, cur: o } = e, i = [], r = (c) => n.order(c), a = { at: "t0", duration: Et.main }, l = { at: "t0", duration: Et.short };
  for (const c of n.objects.values()) {
    if (s.drawn.has(c.id) === o.drawn.has(c.id)) continue;
    const h = Ji(e, c.id);
    if (h.kind !== "own" || h.id !== c.id) continue;
    const d = o.drawn.has(c.id), u = d ? "appear" : "disappear";
    i.push({ id: `${u}:${c.id}`, kind: u, targets: [c.id], stepOrder: $b(d ? t.show : t.hide, c.id), sceneOrder: c.order, timing: a });
  }
  if (Object.keys(t.set ?? {}).forEach((c, h) => i.push({ id: `set:${c}`, kind: "set", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Object.keys(t.mark ?? {}).forEach((c, h) => i.push({ id: `mark:${c}`, kind: "mark", targets: [c], stepOrder: h, sceneOrder: r(c), timing: a, waitFor: c })), Mb(s, o) && i.push({ id: "focus", kind: "focus", targets: Uo(t.focus), stepOrder: 0, sceneOrder: 0, timing: a }), Uo(t.pulse).forEach((c, h) => i.push({ id: `pulse:${c}`, kind: "pulse", targets: [c], stepOrder: h, sceneOrder: r(c), timing: l, waitFor: c })), (t.callout ?? []).forEach((c, h) => i.push({ id: `callout:${String(h)}`, kind: "callout", targets: [c.at], stepOrder: h, sceneOrder: r(c.at), timing: l })), t.title !== void 0 && i.push({ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: l }), !nu(s.region, o.region)) {
    const c = o.region, h = c.kind === "ids" ? Uo(c.ids) : c.kind === "open" ? [c.id] : [];
    i.push({ id: "camera", kind: "camera", targets: h, stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
  }
  return i;
}
function Ds(e, t) {
  return e.emphasis.get(t) === "dimmed" ? 1 : 0;
}
function _b(e, t, n) {
  if (t < e) return null;
  if (n === "reduced") return { phase: 1, opacity: mt((t - e) / Et.reduced), still: !0 };
  const s = t - e, o = s % Et.loop / Et.loop, i = s < Et.loop ? mt(s / Et.short) : 1;
  return { phase: o, opacity: i, still: !1 };
}
function Eb(e) {
  const { index: t, prev: n, cur: s, timeline: o, motion: i } = e, r = Math.max(0, e.t), a = (d) => ne(o.byId.get(d), r), l = $n(r, i), c = o.byId.has("focus") ? a("focus") : 1, h = /* @__PURE__ */ new Map();
  for (const d of t.objects.values()) {
    const u = d.id, f = n.objects.get(u), p = s.objects.get(u);
    if (!f || !p) continue;
    const m = n.drawn.has(u), g = s.drawn.has(u);
    let b = g ? 1 : 0, y = null;
    if (m !== g) {
      y = g ? "appear" : "disappear";
      const z = Ji(e, u), S = z.kind === "template" ? e.carried(u, g) : a(`${g ? "appear" : "disappear"}:${z.id}`);
      b = g ? S : 1 - S;
    }
    const k = (z, S) => {
      const R = o.byId.get(z === "mark" ? `mark:${u}` : `set:${u}`), _ = z === "mark" || n.set.get(u)?.[z] !== s.set.get(u)?.[z];
      if (R && (_ || !S)) return ne(R, r);
      if (!S) return 1;
      const A = e.carries?.(u, z);
      return A ? ne(o.byId.get(A), r) : R ? ne(R, r) : 1;
    }, v = [];
    n.pulse.includes(u) && l > 0 && v.push({ phase: 0.35, opacity: l, still: !0 });
    const w = o.byId.get(`pulse:${u}`);
    if (w) {
      const z = _b(w.start, r, i);
      z && v.push(z);
    }
    const M = !m && g ? Ds(s, u) : Rt(Ds(n, u), Ds(s, u), c);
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
function Ob(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const o of e.index.objects.values()) {
    const i = t.objects.get(o.id);
    i && s.set(o.id, {
      id: o.id,
      visible: t.drawn.has(o.id) ? 1 : 0,
      entering: null,
      dim: Ds(t, o.id),
      status: fe(i.status, i.status, 1),
      badge: fe(i.badge, i.badge, 1),
      label: fe(i.label, i.label, 1),
      sublabel: fe(i.sublabel, i.sublabel, 1),
      mark: fe(i.mark, i.mark, 1),
      pulses: t.pulse.includes(o.id) && n > 0 ? [{ phase: 0.35, opacity: n, still: !0 }] : []
    });
  }
  return s;
}
function zb(e, t, n, s, o) {
  const i = (u) => ne(n.byId.get(u), s), r = $n(s, o), a = [];
  if (e.title !== null && r > 0 && a.push({ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: r }), t.title !== null) {
    const u = i("title");
    u > 0 && a.push({ key: `title:${String(t.index)}`, step: t.index, text: t.title, opacity: u });
  }
  const l = [];
  r > 0 && e.callouts.forEach((u, f) => l.push({ key: `callout:${String(e.index)}:${String(f)}`, step: e.index, at: u.at, text: u.text, opacity: r })), t.callouts.forEach((u, f) => {
    const p = n.byId.get(`callout:${String(f)}`);
    p && s < p.start || l.push({ key: `callout:${String(t.index)}:${String(f)}`, step: t.index, at: u.at, text: u.text, opacity: ne(p, s) });
  });
  const c = n.byId.get("camera"), h = ne(c, s), d = o === "reduced" ? { from: e.region, to: t.region, p: 1, fade: c ? h : 1 } : { from: e.region, to: t.region, p: c ? be(h) : 1, fade: 1 };
  return { titles: a, callouts: l, camera: d, sceneFade: 1 };
}
function Tb(e, t) {
  return {
    titles: e.title !== null && t > 0 ? [{ key: `title:${String(e.index)}`, step: e.index, text: e.title, opacity: t }] : [],
    callouts: t > 0 ? e.callouts.map((n, s) => ({ key: `callout:${String(e.index)}:${String(s)}`, step: e.index, at: n.at, text: n.text, opacity: t })) : [],
    camera: { from: e.region, to: e.region, p: 1, fade: 1 },
    sceneFade: 1
  };
}
function Qi(e, t) {
  return t === "reduced" ? 0 : Math.max(0, e) % Et.loop / Et.loop;
}
function Rb(e) {
  const t = [];
  return e.patch.status && t.push(e.patch.status.length === dn.length ? "status" : `status (${e.patch.status.join(", ")})`), e.patch.badge && t.push("badge"), e.patch.label && t.push("label"), e.patch.sublabel && t.push("sublabel"), t.length > 0 ? t.join(", ") : "nothing";
}
const Ab = /^([a-z][a-z0-9-]*)->([a-z][a-z0-9-]*)$/;
class Pb {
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
    if (n.length > 0) return `It is visible at ${cb(n)}.`;
    const s = this.states.every((i) => i.objects.get(t)?.hidden !== !1), o = this.hooks.gateHint?.(t);
    return s ? `It is not visible at any step. Reveal it with "show"${o ? ` and ${o}` : ""} first.` : o ? `It is not visible at any step. ${so(o)} first.` : "It is not visible at any step.";
  }
  lineHint(t) {
    const n = Ab.exec(t);
    if (!n) return;
    const [, s, o] = n;
    if (!this.index.get(s) || !this.index.get(o)) return;
    const i = this.index.linesAt(s).filter((h) => {
      const d = this.index.ends(h);
      return d !== void 0 && (d[0] === s && d[1] === o || d[0] === o && d[1] === s);
    }), r = [...this.index.types.values()].filter((h) => h.line), a = (h) => (h === void 0 ? r[0]?.noun : this.index.typeOf(h)?.noun) ?? "line";
    if (i.length === 0) return `No ${a(void 0)} joins ${T(s)} and ${T(o)}.`;
    const l = i.map((h) => {
      const d = this.index.ends(h);
      return `${T(h)} (from ${T(d?.[0] ?? "")} to ${T(d?.[1] ?? "")})`;
    }), c = a(i[0]);
    return `${i.length === 1 ? `The ${c}` : `The ${c}s`} between ${T(s)} and ${T(o)}: ${l.join(", ")}. Use ${i.length === 1 ? "its" : "one of their"} id${i.length === 1 ? "" : "s"}.`;
  }
  exists(t, n, s, o) {
    const i = this.index.get(n);
    if (!i) {
      this.sink.error(t, `No object with id ${T(n)}.`, this.lineHint(n) ?? oe(n, o ?? this.index.ids()));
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
    lb(this.sink, i, n);
    const r = new Set(n.show ?? []), a = [...this.index.types.values()].filter((l) => l.hideable).map((l) => l.name);
    for (const l of ["show", "hide"])
      (n[l] ?? []).forEach((c, h) => {
        const d = [...i, l, h], u = this.exists(d, c, l);
        if (!u) return;
        const f = this.index.types.get(u.type);
        if (f && !f.hideable) {
          this.sink.error(d, `${T(c)} is ${Sn(u.type)}, which "${l}" does not take.`, `"show" and "hide" take objects of these types: ${a.join(", ")}.`);
          return;
        }
        if (l === "show") {
          s.objects.get(c)?.hidden === !1 && this.sink.warn(d, `${T(c)} is not hidden at this point, so showing it changes nothing.`, 'Remove it from "show", or mark it "hidden": true in its definition.');
          const p = this.blockedBy(u, o);
          p && this.sink.error(d, `${T(c)} cannot be shown here: ${p} at this step.`, "Show it in the same step or earlier.");
        } else r.has(c) && this.sink.error(d, `${T(c)} is both shown and hidden in this step.`, 'Keep it in only one of "show" and "hide".');
      });
    for (const [l, c] of Object.entries(n.set ?? {})) {
      const h = [...i, "set", l], d = this.exists(h, l, "set"), u = d ? this.index.types.get(d.type) : void 0;
      if (!d || !u) continue;
      const f = so(Sn(d.type));
      for (const m of ["status", "badge", "label", "sublabel"]) {
        if (c[m] === void 0) continue;
        (m === "status" ? u.patch.status !== null : u.patch[m]) || this.sink.error([...h, m], `${f} has no ${T(m)} to set.`, `${f} accepts: ${Rb(u)}.`);
      }
      const p = c.status;
      typeof p == "string" && u.patch.status && !u.patch.status.includes(p) && this.sink.error([...h, "status"], `${f} cannot have the status ${T(p)}.`, `${f} accepts the statuses ${wt(u.patch.status)}.`);
    }
    for (const l of Object.keys(n.mark ?? {})) this.exists([...i, "mark", l], l, "mark");
    Array.isArray(n.camera) && n.camera.forEach((l, c) => this.visible([...i, "camera", c], l, o, "camera")), (n.focus ?? []).forEach((l, c) => this.visible([...i, "focus", c], l, o, "focus")), (n.pulse ?? []).forEach((l, c) => this.visible([...i, "pulse", c], l, o, "pulse")), (n.callout ?? []).forEach((l, c) => this.visible([...i, "callout", c, "at"], l.at, o, "callout"));
  }
}
class fn {
  constructor(t, n, s) {
    this.index = t, this.steps = n, this.hooks = s, this.states = yb(t, n, s), this.kinds = Ci(s.kinds ?? []);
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
    return [...Sb(s, n), ...this.hooks.seeds?.(s, n) ?? []];
  }
  objectFrames(t, n, s, o, i) {
    const r = this.context(t), a = this.hooks.carries;
    return Eb({ ...r, timeline: s, t: n, motion: o, carried: i, carries: a ? (l, c) => a(l, c, r) : void 0 });
  }
  commonFrame(t, n, s, o) {
    return zb(this.state(t - 1), this.state(t), s, n, o);
  }
  settled(t, n, s, o = !0) {
    const i = o ? $n(n, s) : 0, r = this.state(t);
    return { objects: Ob({ index: this.index }, r, i), common: Tb(r, i) };
  }
  refs(t) {
    return new Pb(this.index, this.states, t, this.hooks);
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
const Ib = [
  { name: "node", line: !1, hideable: !0, patch: { status: dn, badge: !0, label: !0, sublabel: !0 } },
  { name: "edge", line: !0, noun: "edge", hideable: !0, patch: { status: Yi, badge: !1, label: !0, sublabel: !1 } },
  { name: "group", line: !1, hideable: !0, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Cb = "";
function gn(e) {
  return e ?? Cb;
}
class tr {
  constructor(t) {
    this.scene = t, this.addLevel(t, null, 0, []), this.index.seal();
    for (const n of this.index.objects.values()) {
      if (n.type !== "edge" || !n.ends) continue;
      const s = Vo(n.ends[0], n.ends[1]);
      this.edgesByPair.set(s, [...this.edgesByPair.get(s) ?? [], n.id]);
    }
  }
  scene;
  index = new Io(Ib);
  levels = /* @__PURE__ */ new Map();
  edgesByPair = /* @__PURE__ */ new Map();
  order = 0;
  addLevel(t, n, s, o) {
    const i = { owner: n, direction: t.direction, depth: s, path: o, nodes: [], edges: [], groups: [] };
    this.levels.set(gn(n), i);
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
function se(e) {
  return e.openPath[e.openPath.length - 1] ?? null;
}
function xn(e, t, n) {
  const s = se(n);
  if (s === null) return !1;
  const o = e.get(t);
  return o?.type === "edge" && o.level === (e.get(s)?.level ?? null) && o.ends !== null && (o.ends[0] === s || o.ends[1] === s);
}
function jb(e, t, n) {
  const s = se(n);
  return s === null || t === s || e.get(t)?.level === s ? !0 : xn(e, t, n);
}
function zc(e, t) {
  return t === null || !e.get(t) ? [] : [...e.ancestors(t), t];
}
function Lb(e, t, n) {
  const s = [];
  for (let o = 0; o + 1 < t.length; o++) {
    const i = t[o] ?? "", r = t[o + 1] ?? "", a = e.edgesJoining(i, r).filter((h) => n.has(h)), c = a.find((h) => e.get(h)?.ends?.[0] === i) ?? a[0] ?? null;
    s.push({ from: i, to: r, edge: c, forward: c === null ? !0 : e.get(c)?.ends?.[0] === i });
  }
  return s;
}
function oa(e, t) {
  const n = zc(e, t);
  return { open: t, openPath: n, openNodes: new Set(n) };
}
function Tc(e) {
  return {
    initial: () => oa(e, null),
    lasting: (t, n) => n.open === void 0 ? t : oa(e, n.open),
    moment: (t, n) => ({
      packets: (t?.send ?? []).map((s, o) => ({
        index: o,
        path: [...s.path],
        hops: Lb(e, s.path, n.drawn),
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
    drawn: (t, n) => jb(e, t, n),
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
          timing: { at: "packet", duration: Et.packetPerEdge * Math.max(1, i.path.length - 1), withPrevious: i.withPrevious, arrives: i.path[i.path.length - 1] ?? null }
        });
      return o;
    }
  };
}
function Le(e) {
  return e === null ? "at the top level" : `inside ${T(e)}`;
}
function Nb(e) {
  const t = [], n = (s, o, i, r) => {
    t.push({ level: s, owner: o, depth: i, path: r }), s.nodes.forEach((a, l) => {
      a.inside && n(a.inside, a.id, i + 1, [...r, "nodes", l, "inside"]);
    });
  };
  return n(e, null, 0, []), t;
}
function Rc(e, t, n) {
  ub(n, t, e.edges ?? []), e.nodes.forEach((s, o) => {
    s.inside && Rc(s.inside, [...t, "nodes", o, "inside"], n);
  });
}
function Zb(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${sn(o.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  for (const o of Nb(t)) {
    const i = o.level.nodes.map((a) => a.id), r = o.level.groups.map((a) => a.id);
    o.depth > Y.insideDepth.hard ? n.error(o.path, `Inner flows nest at most ${String(Y.insideDepth.hard)} levels deep; this one is at level ${String(o.depth)}.`, "Move this inner flow up one level, or show it in its own scene.") : o.depth > Y.insideDepth.recommended && n.warn(o.path, `This inner flow is at level ${String(o.depth)}; one level of "inside" reads best.`), Je(n, [...o.path, "nodes"], o.level.nodes.length, Y.nodesPerLevel, "nodes on one level"), Je(n, [...o.path, "edges"], o.level.edges.length, Y.edgesPerLevel, "edges on one level"), Je(n, [...o.path, "groups"], o.level.groups.length, Y.groupsPerLevel, "groups on one level"), o.level.nodes.forEach((a, l) => {
      const c = [...o.path, "nodes", l];
      if (ve(n, c, a), a.group !== void 0) {
        const h = e.get(a.group);
        !h || h.type !== "group" ? n.error([...c, "group"], `No group with id ${T(a.group)} ${Le(o.owner)}.`, oe(a.group, r) ?? (r.length > 0 ? `Groups here: ${wt(r)}.` : `Add the group to "groups" ${Le(o.owner)}.`)) : h.level !== o.owner && n.error([...c, "group"], `The group ${T(a.group)} is ${Le(h.level)}, but this node is ${Le(o.owner)}.`, "A node belongs to a group on its own level.");
      }
    }), o.level.edges.forEach((a, l) => {
      const c = [...o.path, "edges", l];
      ve(n, c, a);
      for (const h of ["from", "to"]) {
        const d = a[h], u = e.get(d);
        u ? u.type !== "node" ? n.error([...c, h], `${T(d)} is ${Sn(u.type)}, not a node.`, "Edges join nodes.") : u.level !== o.owner && n.error([...c, h], `The node ${T(d)} is ${Le(u.level)}, but this edge is ${Le(o.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.") : n.error([...c, h], `No node with id ${T(d)}.`, oe(d, i) ?? `Nodes ${Le(o.owner)}: ${wt(i)}.`);
      }
      a.from === a.to && n.error([...c, "to"], "An edge cannot go from a node to itself.", 'Remove the edge, or show the work inside the node with "inside".');
    }), o.level.groups.forEach((a, l) => ve(n, [...o.path, "groups", l], a));
  }
  const s = e.nodeCount();
  Je(n, ["nodes"], s, Y.nodesPerScene, "nodes in the scene, all levels together");
}
class Db {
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
      a && !this.model.get(n.open)?.hasInside ? this.refs.sink.error([...o, "open"], `${T(n.open)} has no "inside", so it cannot be opened.`, r.length > 0 ? `Nodes that can be opened: ${wt(r)}.` : 'Give the node an "inside" flow first.') : a && !s.visible.has(n.open) && this.refs.sink.error([...o, "open"], `${T(n.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(n.open, s)}.`, this.refs.visibilityHint(n.open));
    }
    const i = n.send ?? [];
    i.length > Y.packetsPerStep.recommended && this.refs.sink.warn([...o, "send"], `${String(i.length)} packets in one step; up to ${String(Y.packetsPerStep.recommended)} reads best.`, "Move some of them to another step."), i.forEach((r, a) => this.checkPacket([...o, "send", a], r, a, s));
  }
  checkPacket(t, n, s, o) {
    const i = this.refs.sink;
    Ft(i, [...t, "label"], n.label, Y.packetLabel, "The packet label"), s === 0 && n.with !== void 0 && i.error([...t, "with"], '"with": "previous" is not allowed on the first packet.', "Remove it: the first packet starts the first group.");
    const r = this.model.get(n.path[0] ?? ""), a = r?.type === "node" ? r.level : void 0, l = a === void 0 ? [...this.model.objects.values()].filter((h) => h.type === "node").map((h) => h.id) : this.model.level(a)?.nodes ?? [];
    let c = !0;
    if (n.path.forEach((h, d) => {
      const u = [...t, "path", d], f = this.model.get(h);
      if (!f) {
        i.error(u, `No node with id ${T(h)}.`, oe(h, l)), c = !1;
        return;
      }
      if (f.type !== "node") {
        i.error(u, `${T(h)} is ${Sn(f.type)}, not a node.`, "A packet path lists nodes."), c = !1;
        return;
      }
      if (a !== void 0 && f.level !== a) {
        i.error(u, `${T(h)} is ${Le(f.level)}, but the packet starts ${Le(a)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node."), c = !1;
        return;
      }
      if (d > 0 && n.path[d - 1] === h) {
        i.error(u, `The path visits ${T(h)} twice in a row.`, "Remove the repeated id."), c = !1;
        return;
      }
      o.drawn.has(h) || (i.error(u, `${T(h)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(h, o)}.`, this.refs.visibilityHint(h)), c = !1);
    }), !!c)
      for (let h = 0; h + 1 < n.path.length; h++) {
        const d = n.path[h] ?? "", u = n.path[h + 1] ?? "", f = this.model.edgesJoining(d, u);
        f.some((p) => o.drawn.has(p)) || (f.length > 0 ? i.error([...t, "path", h + 1], `The edge between ${T(d)} and ${T(u)} is not visible at this step.`, `Show ${T(f[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(f[0] ?? "")}`) : i.error([...t, "path", h + 1], `No edge joins ${T(d)} and ${T(u)}.`, "Add an edge between them, or route the packet through nodes that are joined."));
      }
  }
}
function Fb(e, t, n) {
  const s = n.sink;
  Rc(e, [], s);
  const o = new tr(t);
  Zb(o, t, s), Ft(s, ["title"], t.title, Y.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, Y.summary, "The summary"), Po(s, t.steps.length, n.inDeck);
  const i = new fn(o.index, t.steps, Tc(o)), r = new Db(o, i.refs(s));
  return t.steps.forEach((a, l) => r.check(l)), { model: o, states: i.states };
}
function Wb(e, t) {
  const n = 1 - t, s = n * n * n, o = 3 * n * n * t, i = 3 * n * t * t, r = t * t * t;
  return { x: s * e[0].x + o * e[1].x + i * e[2].x + r * e[3].x, y: s * e[0].y + o * e[1].y + i * e[2].y + r * e[3].y };
}
class ms {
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
      const d = s + o >> 1;
      (this.lengths[d] ?? 0) <= n ? s = d : o = d;
    }
    const i = this.points[s], r = this.points[o] ?? i, a = this.lengths[s] ?? 0, c = (this.lengths[o] ?? a) - a, h = c > 0 ? (n - a) / c : 0;
    return { point: { x: i.x + (r.x - i.x) * h, y: i.y + (r.y - i.y) * h }, angle: Math.atan2(r.y - i.y, r.x - i.x) };
  }
}
function Ac(e, t = 16) {
  const n = [];
  return e.forEach((s, o) => {
    for (let i = o === 0 ? 0 : 1; i <= t; i++) n.push(Wb(s, i / t));
  }), n;
}
function ye(e) {
  if (e.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  let t = 1 / 0, n = 1 / 0, s = -1 / 0, o = -1 / 0;
  for (const i of e)
    t = Math.min(t, i.x), n = Math.min(n, i.y), s = Math.max(s, i.x + i.width), o = Math.max(o, i.y + i.height);
  return { x: t, y: n, width: s - t, height: o - n };
}
function At(e, t) {
  return { x: e.x - t, y: e.y - t, width: e.width + 2 * t, height: e.height + 2 * t };
}
function Tn(e, t) {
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
  const i = o.x + o.width, r = o.y + o.height;
  if (e < o.x && n < o.x || e > i && n > i || t < o.y && s < o.y || t > r && s > r) return !1;
  const a = n - e, l = s - t;
  return Be[0] = 0, Be[1] = 1, !Es(-a, e - o.x, Be) || !Es(a, i - e, Be) || !Es(-l, t - o.y, Be) || !Es(l, r - t, Be) ? !1 : Be[1] - Be[0] > 0.02;
}
const me = { settle: 0.08, inside: 0.5, lead: 300, tail: 300, bend: 0.4, turn: 3, curve: 12, probe: 6, far: 1e9 };
function ia(e, t) {
  const n = Math.hypot(t.x - e.x, t.y - e.y);
  return n > 0 ? { x: (t.x - e.x) / n, y: (t.y - e.y) / n } : { x: 1, y: 0 };
}
function Cn(e, t) {
  const n = new ms([...e]), s = n.length;
  return t ? ia(n.at(Math.max(0, s - me.probe) / Math.max(1, s)).point, n.at(1).point) : ia(n.at(0).point, n.at(Math.min(s, me.probe) / Math.max(1, s)).point);
}
function Xe(e, t, n) {
  return Math.abs(e.x) * (t / 2) + Math.abs(e.y) * (n / 2);
}
function Gb(e, t, n, s, o) {
  const i = Math.hypot(n.x - e.x, n.y - e.y), r = Math.max(me.bend * i, o), a = { x: e.x + t.x * r, y: e.y + t.y * r }, l = { x: n.x - s.x * r, y: n.y - s.y * r }, c = [];
  for (let h = 1; h < me.curve; h++) {
    const d = h / me.curve, u = 1 - d, f = u * u * u, p = 3 * u * u * d, m = 3 * u * d * d, g = d * d * d;
    c.push({ x: f * e.x + p * a.x + m * l.x + g * n.x, y: f * e.y + p * a.y + m * l.y + g * n.y });
  }
  return c;
}
function ra(e, t) {
  return t >= 2 * e ? e : Math.max(0, t - e);
}
function gi(e, t) {
  const n = mt((t + e.ein - e.a) / (2 * e.ein)), s = mt((t + e.eout - e.b) / (2 * e.eout));
  return Math.max(0, n - s);
}
function Hb(e) {
  const t = mt(e);
  return t * t * (3 - 2 * t);
}
function Bb(e, t) {
  return e.peak > 0 ? Hb(gi(e, t) / e.peak) : 0;
}
function Ub(e) {
  const { path: t, lines: n, width: s, height: o } = e;
  if (n.length === 0 || n.length !== t.length - 1) return null;
  const i = n[0], r = n[n.length - 1], a = i[0], l = Cn(i, !1), c = Xe(l, s, o), h = e.room(t[0] ?? "", a, { x: -l.x, y: -l.y }), d = r[r.length - 1], u = Cn(r, !0), f = Xe(u, s, o), p = e.room(t[t.length - 1] ?? "", d, u), m = ra(c, h), g = ra(f, p), b = aa(e, m, g), y = be(me.settle), k = y * b.weighted / (1 - 2 * y), v = Math.max(0, Math.min(k, h - c - m)), w = Math.max(0, Math.min(k, p - f - g));
  return { ...v > 0 || w > 0 ? aa(e, m + v, g + w) : b, fadeIn: c - m, fadeOut: f - g };
}
function aa(e, t, n) {
  const { path: s, lines: o, width: i, height: r } = e, a = [];
  let l = 0;
  const c = (P) => {
    const G = a[a.length - 1];
    if (G) {
      const N = Math.hypot(P.x - G.x, P.y - G.y);
      if (N < 1e-6) return;
      l += N;
    }
    a.push(P);
  }, h = () => l, d = o[0], u = d[0], f = Cn(d, !1), p = Xe(f, i, r);
  c({ x: u.x - f.x * t, y: u.y - f.y * t });
  const m = [], g = [];
  o.forEach((P, G) => {
    const N = P[0], lt = P[P.length - 1];
    if (G > 0) {
      const it = m[G - 1], et = Cn(P, !1), rt = me.turn * Math.max(Xe(it.d, i, r), Xe(et, i, r)), st = it.d.x * et.x + it.d.y * et.y < -0.5;
      for (const dt of Gb(it.p, it.d, N, et, st ? rt : 0)) c(dt);
    }
    c(N), g.push({ p: N, d: Cn(P, !1), at: h() });
    for (const it of P) c(it);
    m.push({ p: lt, d: Cn(P, !0), at: h() });
  });
  const b = m[m.length - 1], y = Xe(b.d, i, r);
  c({ x: b.p.x + b.d.x * n, y: b.p.y + b.d.y * n });
  const k = new ms(a), v = 0, w = k.length, M = [], z = g[0];
  M.push({ node: s[0] ?? "", a: -1e9, b: z.at, ein: p, eout: p, peak: 1, first: !0, last: !1 });
  for (let P = 1; P < s.length - 1; P++) {
    const G = m[P - 1], N = g[P];
    M.push({ node: s[P] ?? "", a: G.at, b: N.at, ein: Xe(G.d, i, r), eout: Xe(N.d, i, r), peak: 1, first: !1, last: !1 });
  }
  M.push({ node: s[s.length - 1] ?? "", a: b.at, b: me.far, ein: y, eout: y, peak: 1, first: !1, last: !0 });
  for (const P of M) {
    let G = 0;
    const N = Math.max(v, P.a - P.ein), lt = Math.min(w, P.b + P.eout);
    for (let it = N; it <= lt; it += 1) G = Math.max(G, gi(P, it));
    G = Math.max(G, gi(P, lt)), P.peak = G;
  }
  const S = [];
  for (const P of M) {
    if (P.first || P.last) continue;
    const G = P.a + P.ein, N = P.b - P.eout;
    N > G && S.push({ from: G, to: N });
  }
  const R = [];
  let _ = v, A = 0;
  for (const P of S)
    P.from > _ && (R.push({ from: _, to: P.from, weight: 1, at: A }), A += P.from - _), R.push({ from: P.from, to: P.to, weight: me.inside, at: A }), A += (P.to - P.from) * me.inside, _ = P.to;
  return w > _ && (R.push({ from: _, to: w, weight: 1, at: A }), A += w - _), { line: k, start: v, end: w, spans: M, stretches: R, weighted: A, fadeIn: 0, fadeOut: 0 };
}
function Vb(e, t) {
  const n = mt(t) * e.weighted;
  let s = e.stretches[0];
  for (const o of e.stretches) n >= o.at - 1e-9 && (s = o);
  return s ? Math.min(s.to, s.from + (n - s.at) / s.weight) : e.start;
}
function qb(e, t, n, s) {
  const o = Vb(e, t), i = /* @__PURE__ */ new Map();
  for (const l of e.spans) {
    let c = Bb(l, o);
    l.first && (c *= mt(n)), l.last && s < 1 && (c = mt(s)), c > (i.get(l.node) ?? 0) && i.set(l.node, c);
  }
  let r = 1;
  s < 1 ? r = 0 : (e.fadeIn > 0 && (r = Math.min(r, mt((o - e.start) / e.fadeIn))), e.fadeOut > 0 && (r = Math.min(r, mt((e.end - o) / e.fadeOut))));
  const a = e.line.length;
  return { point: e.line.at(a > 0 ? o / a : 0).point, opacity: r, lights: i };
}
function la(e, t, n) {
  return xn(e, t, n) ? se(n) : null;
}
function er(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  if (se(t) === null && se(n) === null) return i;
  for (const r of e.objects.values()) {
    if (r.type !== "edge") continue;
    const a = la(e, r.id, t), l = la(e, r.id, n);
    if (a === null && l === null) continue;
    const c = { line: 0, stubs: /* @__PURE__ */ new Map() }, h = (d, u) => {
      d === null ? c.line += u : c.stubs.set(d, (c.stubs.get(d) ?? 0) + u);
    };
    a === l ? h(l, 1) : (h(a, s), h(l, o)), i.set(r.id, c);
  }
  return i;
}
function Pc(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = o.byId.get("open"), h = c ? ne(c, r) : 1, d = t.objectFrames(n, r, o, i, (v, w) => i === "reduced" ? h : mt(w ? 2 * h - 1 : 2 * h)), u = /* @__PURE__ */ new Map();
  for (const v of e.objects.values()) {
    if (!v.hasInside) continue;
    const w = a.lasting.openNodes.has(v.id), M = l.lasting.openNodes.has(v.id);
    let z = M ? 1 : 0;
    c && w !== M && (i === "reduced" ? z = M ? h : 1 - h : z = M ? be(mt(2 * h)) : 1 - be(mt(2 * h - 1))), u.set(v.id, z);
  }
  const f = c ? i === "reduced" ? 1 - h : 1 - mt(2 * h) : 0, p = c ? i === "reduced" ? h : mt(2 * h - 1) : 1, m = er(e, a.lasting, l.lasting, f, p), g = /* @__PURE__ */ new Map(), b = [], y = [];
  for (const v of l.moment.packets) {
    const w = o.byId.get(`packet:${String(v.index)}`);
    if (!w) continue;
    const M = e.get(v.path[0] ?? "")?.level ?? null, z = { key: `packet:${String(v.index)}`, level: M, hops: v.hops, label: v.label, tone: v.tone };
    if (i === "reduced") {
      if (r < w.start) continue;
      const R = mt((r - w.start) / Et.reduced);
      b.push({ ...z, fraction: 1, opacity: R, still: !0, lead: 1, tail: 1 });
      for (const _ of v.hops) _.edge !== null && g.set(_.edge, Math.max(g.get(_.edge) ?? 0, R));
      continue;
    }
    const S = au(o, w, r);
    S !== null && (S < w.duration ? b.push({ ...z, fraction: be(S / w.duration), opacity: 1, still: !1, lead: mt(S / me.lead), tail: 1 }) : S < w.duration + me.tail && y.push({ ...z, fraction: 1, opacity: 0, still: !1, lead: 1, tail: 1 - (S - w.duration) / me.tail }));
  }
  let k = i === "full" && (b.length > 0 || o.packetSpan !== null || l.pulse.length > 0);
  if (i === "full" && !k) {
    for (const [v, w] of l.objects)
      if (w.status === "busy" && l.drawn.has(v)) {
        k = !0;
        break;
      }
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: k,
    step: n,
    t: r,
    motion: i,
    objects: d,
    open: u,
    forms: m,
    highlight: g,
    packets: b,
    landings: y,
    busyPhase: Qi(r, i)
  };
}
function bi(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = /* @__PURE__ */ new Map();
  for (const c of e.objects.values()) c.hasInside && l.set(c.id, r.lasting.openNodes.has(c.id) ? 1 : 0);
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, open: l, forms: er(e, r.lasting, r.lasting, 0, 1), highlight: /* @__PURE__ */ new Map(), packets: [], landings: [], busyPhase: 0 };
}
function Xb(e, t, n, s) {
  if (s === n.lasting) return n;
  const o = t.gate, i = o ? (p) => o(p, s) : null, r = Ec(e, t, s), a = (p) => r.containers(p), l = oo(e, n.objects, i, a), c = i ? oo(e, n.objects, null, a) : l, h = t.drawn, d = h ? new Set([...l].filter((p) => h(p, s, l))) : l, f = t.region?.(n.camera, s) ?? null ?? (n.camera === "all" ? { kind: "all" } : { kind: "ids", ids: [...n.camera] });
  return { ...n, visible: l, placed: c, drawn: d, graph: r, region: f, emphasis: _c(n.focus, r, l), lasting: s };
}
const vi = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif', Ic = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace', I = {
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
}, Yb = 0.31;
function gs(e) {
  return Yb * e;
}
function Kb(e) {
  return `${e.italic ? "italic " : ""}${String(e.weight)} ${String(e.size)}px ${e.family === "mono" ? Ic : vi}`;
}
function Cc(e) {
  return /[/._#:(){}<>=@[\]]/.test(e) || /^[a-z0-9_-]+$/.test(e);
}
const jc = "http://www.w3.org/2000/svg", ca = /* @__PURE__ */ new WeakMap();
function $(e) {
  return (Math.round(e * 100) / 100).toString();
}
function C(e, t, n) {
  let s = ca.get(e);
  s || (s = /* @__PURE__ */ new Map(), ca.set(e, s));
  const o = n === null ? null : typeof n == "number" ? $(n) : n, i = s.get(t);
  if (o === null) {
    if (i === void 0) return;
    s.delete(t), e.removeAttribute(t);
    return;
  }
  i !== o && (s.set(t, o), e.setAttribute(t, o));
}
function q(e, t) {
  const n = t >= 0.999 ? 1 : t <= 1e-3 ? 0 : t;
  C(e, "opacity", n === 1 ? null : n), C(e, "visibility", n === 0 ? "hidden" : null);
}
function Jb(e, t) {
  e.textContent !== t && (e.textContent = t);
}
function O(e, t, n = {}, s) {
  const o = e.createElementNS(jc, t);
  for (const [i, r] of Object.entries(n)) C(o, i, r);
  return s && s.appendChild(o), o;
}
function Jt(e, t, n = 1) {
  const s = `translate(${$(e)} ${$(t)})`;
  return Math.abs(n - 1) < 1e-6 ? s : `${s} scale(${(Math.round(n * 1e5) / 1e5).toString()})`;
}
function Nt(e, t, n, s) {
  const o = { d: n };
  return s && (o.class = s), O(e, "path", o, t);
}
function Lc(e, t) {
  const n = O(e, "g", { class: "rv-kind" });
  switch (t) {
    case "service":
      Nt(e, n, "M8 1.6 13.6 4.8V11.2L8 14.4 2.4 11.2V4.8Z"), O(e, "circle", { cx: 8, cy: 8, r: 2.1 }, n);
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
      O(e, "rect", { x: 1.8, y: 2.6, width: 12.4, height: 10.8, rx: 1.8 }, n), Nt(e, n, "M1.8 5.8H14.2");
      break;
    case "database":
      Nt(e, n, "M2.4 3.2H13.6M2.4 8H13.6M2.4 12.8H13.6"), Nt(e, n, "M6.2 3.2V12.8");
      break;
    case "cache":
      Nt(e, n, "M9.2 1.6 3.8 9H8L6.8 14.4 12.2 7H8Z");
      break;
    case "storage":
      O(e, "rect", { x: 2, y: 5.4, width: 12, height: 8.6, rx: 1.4 }, n), Nt(e, n, "M1.4 2.2H14.6V5.4H1.4ZM6.2 8.4H9.8");
      break;
    case "queue":
      O(e, "rect", { x: 1.6, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), O(e, "rect", { x: 6.4, y: 4.4, width: 3.2, height: 7.2, rx: 1, class: "rv-solid" }, n), O(e, "rect", { x: 11.2, y: 4.4, width: 3.2, height: 7.2, rx: 1 }, n);
      break;
    case "file":
      Nt(e, n, "M4.6 5.6H11.4M4.6 8.4H11.4M4.6 11.2H9");
      break;
    case "external":
      O(e, "circle", { cx: 8, cy: 8, r: 6.2 }, n), Nt(e, n, "M1.8 8H14.2M8 1.8C10 4 10 12 8 14.2M8 1.8C6 4 6 12 8 14.2");
      break;
    default:
      O(e, "rect", { x: 4, y: 4, width: 8, height: 8, rx: 2 }, n);
      break;
  }
  return n;
}
function Co(e, t) {
  const n = O(e, "g", { class: `rv-status rv-status-${t}` }), s = [];
  switch (t) {
    case "active":
      O(e, "circle", { r: 6, class: "rv-chip-accent" }, n);
      break;
    case "busy":
      O(e, "rect", { x: -12, y: -7, width: 24, height: 14, rx: 7, class: "rv-chip" }, n);
      for (let o = 0; o < 3; o++) s.push(O(e, "circle", { cx: -6 + o * 6, cy: 0, r: 1.9, class: "rv-dot-ink" }, n));
      break;
    case "ok":
      O(e, "circle", { r: 8, class: "rv-chip" }, n), Nt(e, n, "M-3.6 0.2-1 2.8 3.8-2.4", "rv-glyph-ink");
      break;
    case "error":
      O(e, "circle", { r: 8, class: "rv-chip-strong" }, n), Nt(e, n, "M-3 -3 3 3M3 -3-3 3", "rv-glyph-paper");
      break;
    case "off":
      O(e, "circle", { r: 8, class: "rv-chip" }, n), Nt(e, n, "M-3.4 3.4 3.4-3.4", "rv-glyph-mid");
      break;
  }
  return { element: n, dots: s };
}
function ln(e, t) {
  const n = O(e, "g", { class: `rv-markglyph rv-markglyph-${t}` });
  switch (t) {
    case "added":
      O(e, "circle", { r: 7.5, class: "rv-chip-accent" }, n), Nt(e, n, "M-3.4 0H3.4M0-3.4V3.4", "rv-glyph-on-accent");
      break;
    case "changed":
      O(e, "circle", { r: 7.5, class: "rv-chip-mark-changed" }, n), Nt(e, n, "M-3.8 0.9C-2.6-1.4-1.2-1.4 0 0S2.6 1.4 3.8-0.9", "rv-glyph-accent");
      break;
    case "removed":
      O(e, "circle", { r: 7.5, class: "rv-chip-mark-removed" }, n), Nt(e, n, "M-3.4 0H3.4", "rv-glyph-mid");
      break;
  }
  return n;
}
function Qb(e) {
  const t = O(e, "g", { class: "rv-open-sign" });
  O(e, "circle", { r: 8, class: "rv-chip" }, t);
  for (const [n, s] of [
    [-3.6, -3.6],
    [0.6, -3.6],
    [-3.6, 0.6],
    [0.6, 0.6]
  ])
    O(e, "rect", { x: n, y: s, width: 3, height: 3, rx: 0.6, class: "rv-dot-ink" }, t);
  return t;
}
function tv(e) {
  const t = O(e, "g", { class: "rv-chevron" });
  return O(e, "circle", { r: 7.5, class: "rv-chip-accent" }, t), Nt(e, t, "M-1.6-3.2 1.8 0-1.6 3.2", "rv-glyph-on-accent"), t;
}
const ev = 0.35, kn = { height: 19, pad: 16, overhang: 8 };
function xe(e, t) {
  return Math.ceil(t.width(e, I.badge)) + kn.pad;
}
function ie(e, t) {
  return (e.from === t ? 1 - e.p : 0) + (e.to === t ? e.p : 0);
}
function ke(e) {
  return 1 - (1 - ev) * e.dim;
}
function Vt(e, t, n, s, o) {
  const i = Math.min(o, n / 2, s / 2);
  return `M${$(e + i)} ${$(t)}H${$(e + n - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n)} ${$(t + i)}V${$(t + s - i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + n - i)} ${$(t + s)}H${$(e + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e)} ${$(t + s - i)}V${$(t + i)}A${$(i)} ${$(i)} 0 0 1 ${$(e + i)} ${$(t)}Z`;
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
    for (; this.paths.length < t.length; ) this.paths.push(O(this.doc, "path", { class: this.cls }, this.parent));
    this.paths.forEach((s, o) => {
      const i = t[o];
      if (!i) {
        q(s, 0);
        return;
      }
      const r = i.still ? Kn.still : Kn.start + Kn.grow * i.phase, a = n(r);
      C(s, "d", a.d), C(s, "transform", a.transform ?? null), q(s, (i.still ? Kn.alphaStill : Kn.alpha * (1 - i.phase)) * i.opacity);
    });
  }
}
class we {
  constructor(t, n, s, o) {
    this.doc = t, this.order = s, this.build = o, this.group = O(t, "g", {}, n);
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
    C(this.group, "transform", `${Jt(n.x, n.y, n.scale)}${n.rotate ? ` rotate(${$(n.rotate)})` : ""}`);
    const o = /* @__PURE__ */ new Map();
    t.from !== null && t.p < 1 && o.set(t.from, (o.get(t.from) ?? 0) + (1 - t.p)), t.to !== null && t.p > 0 && o.set(t.to, (o.get(t.to) ?? 0) + t.p);
    for (const [i, r] of this.cache) o.has(i) || q(r.element, 0);
    for (const [i, r] of o) {
      const a = this.get(i);
      a && (q(a.element, r), a.dots.forEach((l, c) => {
        const h = Math.sin(2 * Math.PI * (s - c * 0.16));
        C(l, "cy", s === 0 ? 0 : -1.6 * Math.max(0, h)), q(l, s === 0 ? 1 : 0.45 + 0.55 * Math.max(0, h));
      }));
    }
  }
}
class Vn {
  constructor(t, n, s) {
    this.env = s, this.group = O(t, "g", {}, n);
    for (let o = 0; o < 2; o++) {
      const i = O(t, "g", {}, this.group), r = O(t, "rect", { class: "rv-badge-box", height: kn.height, y: -19 / 2, rx: kn.height / 2 }, i), a = O(t, "text", { class: "rv-badge-text", "text-anchor": "middle", y: gs(I.badge.size) }, i);
      this.pills.push({ root: i, box: r, text: a, value: null, width: 0 });
    }
  }
  env;
  group;
  pills = [];
  draw(t, n) {
    C(this.group, "transform", Jt(n.x, n.y, n.scale)), [
      [t.from, t.from === t.to ? 0 : 1 - t.p],
      [t.to, t.from === t.to ? 1 : t.p]
    ].forEach(([o, i], r) => {
      const a = this.pills[r];
      if (!a) return;
      if (o === null || i <= 0) {
        q(a.root, 0);
        return;
      }
      a.value !== o && (a.value = o, a.text.textContent = o, a.width = xe(o, this.env.measure));
      const l = n.align === "end" ? kn.overhang - a.width : -8;
      C(a.box, "x", l), C(a.box, "width", a.width), C(a.text, "x", l + a.width / 2), q(a.root, i);
    });
  }
}
const nv = new Set("iljtf.,;:'|!()[]{} "), sv = new Set("mwMW@%");
function ov(e) {
  return e === " " || nv.has(e) ? 0.3 : sv.has(e) ? 0.86 : e >= "A" && e <= "Z" ? 0.68 : e >= "0" && e <= "9" ? 0.6 : 0.56;
}
const io = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * 0.62;
    let n = 0;
    for (const s of e) n += ov(s);
    return n * t.size * (t.weight >= 600 ? 1.05 : 1);
  }
};
function iv(e) {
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
  if (!t) return io;
  const n = t, s = /* @__PURE__ */ new Map();
  return {
    width(o, i) {
      const r = Kb(i), a = `${r}\0${o}`, l = s.get(a);
      if (l !== void 0) return l;
      n.font = r;
      const c = n.measureText(o).width;
      return s.set(a, c), c;
    }
  };
}
function te(e, t, n, s) {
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
function We(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, n.width(o, t));
  return s;
}
class Qt {
  constructor(t, n, s, o, i) {
    this.doc = t, this.font = o, this.measure = i, this.group = O(t, "g", {}, n), this.text = O(t, "text", { class: s }, this.group);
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
      for (this.current = t, this.lines = t === null ? [] : te(t, this.font, n.width, this.measure), this.widths = this.lines.map((s) => this.measure.width(s, this.font)); this.spans.length < this.lines.length; ) this.spans.push(O(this.doc, "tspan", {}, this.text));
      for (; this.spans.length > this.lines.length; ) this.spans.pop()?.remove();
      this.spans.forEach((s, o) => Jb(s, this.lines[o] ?? ""));
    }
    C(this.text, "text-anchor", n.anchor), this.spans.forEach((s, o) => {
      C(s, "x", n.x), C(s, "y", n.y + o * n.line + n.line / 2 + gs(this.font.size));
    }), this.layout = n;
  }
  layout = null;
  strike(t, n = "rv-strike") {
    const s = this.layout;
    if (s) {
      for (; this.strikes.length < this.lines.length; ) this.strikes.push(O(this.doc, "line", { class: n }, this.group));
      this.strikes.forEach((o, i) => {
        const r = this.widths[i] ?? 0;
        if (i >= this.lines.length || t <= 0) {
          q(o, 0);
          return;
        }
        const a = s.anchor === "start" ? s.x : s.anchor === "middle" ? s.x - r / 2 : s.x - r, l = s.y + i * s.line + s.line / 2 + 0.5;
        C(o, "x1", a - 1), C(o, "x2", a + r + 1), C(o, "y1", l), C(o, "y2", l), q(o, t);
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
function Nc(e, t, n) {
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
function rv(e) {
  const t = e.segments.map((m) => [...m]), n = t[t.length - 1], s = e.endDirection;
  n && (n[3] = { x: n[3].x - s.x * Mt.length, y: n[3].y - s.y * Mt.length }, n[2] = { x: n[2].x - s.x * Mt.length * 0.5, y: n[2].y - s.y * Mt.length * 0.5 });
  let o = "";
  t.forEach((m, g) => {
    g === 0 && (o += `M${$(m[0].x)} ${$(m[0].y)}`), o += `C${$(m[1].x)} ${$(m[1].y)} ${$(m[2].x)} ${$(m[2].y)} ${$(m[3].x)} ${$(m[3].y)}`;
  });
  const i = e.end, r = { x: i.x - s.x * (Mt.length + Mt.back), y: i.y - s.y * (Mt.length + Mt.back) }, a = { x: -s.y, y: s.x }, l = `M${$(i.x)} ${$(i.y)}L${$(r.x + a.x * Mt.half)} ${$(r.y + a.y * Mt.half)}L${$(r.x - a.x * Mt.half)} ${$(r.y - a.y * Mt.half)}Z`, c = Ac(e.segments, qe.samples);
  let h = 0, d = 1 / 0;
  c.forEach((m, g) => {
    const b = Math.hypot(m.x - e.mid.x, m.y - e.mid.y);
    b < d && (d = b, h = g);
  });
  const u = c[Math.max(0, h - 1)] ?? e.mid, f = c[Math.min(c.length - 1, h + 1)] ?? e.mid, p = new ms(c);
  return { samples: c, line: o, arrow: l, mid: e.mid, angle: Math.atan2(f.y - u.y, f.x - u.x) * 180 / Math.PI, quarter: p.at(0.25).point };
}
class nr {
  constructor(t, n, s, o, i, r, a, l = "rv-edge") {
    this.doc = t, this.id = s, this.route = o, this.style = i, this.labelBox = r, this.geometry = rv(o), this.root = O(t, "g", { class: l, "data-id": s }, n), this.highlight = O(t, "path", { class: "rv-edge-highlight", d: this.geometry.line }, this.root), this.ringLayer = O(t, "g", {}, this.root);
    for (let c = 0; c < 2; c++)
      this.lines.push({
        line: O(t, "path", { class: `rv-edge-line rv-s-${i}`, d: this.geometry.line }, this.root),
        arrow: O(t, "path", { class: "rv-arrow", d: this.geometry.arrow }, this.root),
        mark: void 0
      });
    this.labels = [0, 1].map(() => new Qt(t, this.root, "rv-edge-label", I.edgeLabel, a.measure)), this.extra = O(t, "g", {}, this.root), this.mark = new we(t, this.root, Fe, (c, h) => ({ element: ln(c, h), dots: [] })), this.status = new we(t, this.root, Yi, (c, h) => h === "active" ? { element: tv(c), dots: [] } : h === "error" || h === "off" ? Co(c, h) : null);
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
      x: Rt(n.label.x, n.labelAside.x, s),
      y: Rt(n.label.y, n.labelAside.y, s),
      width: n.label.width,
      height: n.label.height
    };
  }
  draw(t, n, s = 1) {
    const o = t.visible * ke(t) * s;
    if (q(this.root, o), o <= 0) return;
    q(this.highlight, n);
    const i = ie(t.status, "active");
    jt(t.mark).forEach(([u, f], p) => {
      const m = this.lines[p];
      m && (m.mark !== u && (m.mark = u, C(m.line, "class", `rv-edge-line rv-s-${this.style}${u ? ` rv-m-${u}` : ""}`), C(m.arrow, "class", `rv-arrow${u ? ` rv-m-${u}` : ""}`)), C(m.line, "style", i > 0 ? `stroke-width: ${$((this.style === "data" ? qe.dataWidth : qe.width) + qe.activeExtra * i)}px` : null), q(m.line, f), q(m.arrow, f));
    });
    const r = ie(t.mark, "removed"), a = this.labelRect(1 - ie(t.status, "idle")), l = this.labelBox?.markRoom ?? 0;
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      if (!m) return;
      if (!a) {
        m.opacity(0);
        return;
      }
      const g = this.route.axis === "horizontal", b = this.labelBox?.textWidth ?? a.width, y = g ? a.x + l + (a.width - l - b) / 2 : a.x + l;
      m.set(u, { x: y, y: a.y, anchor: "start", width: b + 1, line: I.edgeLabel.line }), m.opacity(f), m.strike(r);
    });
    const c = a ? { x: a.x + qe.markInset, y: a.y + I.edgeLabel.line / 2 } : this.geometry.quarter;
    this.mark.draw(t.mark, { x: c.x, y: c.y, scale: a ? qe.glyphScale : 1 }, 0);
    const h = this.geometry.mid;
    for (this.status.draw(t.status, { x: h.x, y: h.y, scale: qe.glyphScale, rotate: t.status.to === "active" || t.status.from === "active" ? this.geometry.angle : 0 }, 0); this.rings.length < t.pulses.length; ) this.rings.push(O(this.doc, "path", { class: "rv-halo-line", d: this.geometry.line }, this.ringLayer));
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
function ha(e, t) {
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
  const d = /* @__PURE__ */ new Map();
  for (const f of c) {
    let p = 0;
    for (const m of r.get(f) ?? []) p = Math.max(p, (d.get(m) ?? 0) + 1);
    d.set(f, p);
  }
  for (let f = 0; f < Z.balancePasses; f++) {
    const p = f % 2 === 0 ? c.slice().reverse() : c;
    for (const m of p) {
      const g = r.get(m) ?? [], b = i.get(m) ?? [];
      if (g.length === 0 && b.length === 0) continue;
      const y = g.length > 0 ? Math.max(...g.map((M) => d.get(M) ?? 0)) + 1 : -1 / 0, k = b.length > 0 ? Math.min(...b.map((M) => d.get(M) ?? 0)) - 1 : 1 / 0;
      if (y > k) continue;
      const v = [...g.map((M) => (d.get(M) ?? 0) + 1), ...b.map((M) => (d.get(M) ?? 0) - 1)].sort((M, z) => M - z), w = v[Math.floor((v.length - 1) / 2)] ?? 0;
      d.set(m, Math.min(k, Math.max(y, w)));
    }
  }
  const u = Math.min(0, ...d.values());
  for (const [f, p] of d) d.set(f, p - u);
  return { rank: d, reversed: s };
}
function Zc(e, t = "units") {
  const n = e.nodes.map((S) => S.id), s = new Set(n), o = new Set(e.groups.map((S) => S.id)), i = /* @__PURE__ */ new Map();
  for (const S of e.nodes) i.set(S.id, t === "units" && S.group !== null && o.has(S.group) ? `g:${S.group}` : `n:${S.id}`);
  const r = e.edges.filter((S) => s.has(S.from) && s.has(S.to) && S.from !== S.to), a = [], l = /* @__PURE__ */ new Set();
  for (const S of e.nodes) {
    const R = i.get(S.id);
    l.has(R) || (l.add(R), a.push(R));
  }
  const c = [];
  for (const S of r) {
    const R = i.get(S.from), _ = i.get(S.to);
    R !== _ && c.push({ id: S.id, from: R, to: _ });
  }
  const h = ha(a, c), d = /* @__PURE__ */ new Set();
  for (const S of c)
    d.add(S.from), d.add(S.to);
  const u = a.filter((S) => !d.has(S));
  if (u.length > 1) {
    const S = Math.max(0, ...[...h.rank].filter(([_]) => d.has(_)).map(([, _]) => _)) + 1, R = d.size > 0 ? S : Math.ceil(Math.sqrt(u.length * 1.6));
    u.forEach((_, A) => h.rank.set(_, A % Math.max(1, R)));
  }
  const f = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new Map();
  for (const S of a) {
    const R = e.nodes.filter((N) => i.get(N.id) === S).map((N) => N.id), _ = new Set(R), A = r.filter((N) => _.has(N.from) && _.has(N.to)).map((N) => ({ id: N.id, from: N.from, to: N.to })), P = ha(R, A);
    let G = 0;
    for (const N of R) {
      const lt = P.rank.get(N) ?? 0;
      p.set(N, lt), G = Math.max(G, lt);
    }
    f.set(S, G + 1);
  }
  const m = /* @__PURE__ */ new Map();
  for (const S of a) {
    const R = h.rank.get(S) ?? 0;
    m.set(R, Math.max(m.get(R) ?? 1, f.get(S) ?? 1));
  }
  const g = /* @__PURE__ */ new Map(), b = [];
  let y = 0;
  for (const S of [...m.keys()].sort((R, _) => R - _))
    g.set(S, y), y > 0 && b.push(y), y += m.get(S) ?? 1;
  const k = /* @__PURE__ */ new Map();
  for (const S of n) {
    const R = i.get(S);
    k.set(S, (g.get(h.rank.get(R) ?? 0) ?? 0) + (p.get(S) ?? 0));
  }
  const v = /* @__PURE__ */ new Set();
  for (const S of r) (k.get(S.from) ?? 0) > (k.get(S.to) ?? 0) && v.add(S.id);
  const w = Math.max(0, y - 1);
  if (t === "units") return { rank: k, reversed: v, breaks: b, maxRank: w };
  const M = /* @__PURE__ */ new Map();
  for (const S of e.nodes) {
    if (S.group === null || !o.has(S.group)) continue;
    const R = k.get(S.id) ?? 0, _ = M.get(S.group);
    M.set(S.group, _ ? [Math.min(_[0], R), Math.max(_[1], R)] : [R, R]);
  }
  const z = [];
  for (let S = 1; S <= w; S++) [...M.values()].some(([R, _]) => R < S && S <= _) || z.push(S);
  return { rank: k, reversed: v, breaks: z, maxRank: w };
}
function yn(e, t) {
  const n = (s) => s.kind === "node" || s.kind === "title";
  return n(e) && n(t) ? Z.nodeGap : n(e) || n(t) ? (Z.nodeGap + Z.dummyGap) / 2 : Z.dummyGap;
}
function av(e) {
  const t = e.right, n = [], s = /* @__PURE__ */ new Map(), o = new Set(e.groups.map((x) => x.id));
  for (const { node: x, layer: j } of e.nodes) {
    const W = t ? x.height : x.width, D = { key: `n:${x.id}`, kind: "node", layer: j, c: W, m: t ? x.width : x.height, anchor: W / 2, group: x.group !== null && o.has(x.group) ? x.group : null, node: x, pos: 0, offset: 0 };
    n.push(D), s.set(D.key, D);
  }
  for (const x of e.anchors) {
    const j = Math.max(Z.thin, Z.corridorShare * x.corridor), W = { key: x.key, kind: "anchor", layer: x.layer, c: j, m: 0, anchor: j / 2, group: null, pos: 0, offset: 0, ...x.pin ? { pin: x.pin } : {} };
    n.push(W), s.set(W.key, W);
  }
  const i = /* @__PURE__ */ new Map();
  for (const x of n) {
    if (x.group === null) continue;
    const j = i.get(x.group);
    i.set(x.group, j ? { first: Math.min(j.first, x.layer), last: Math.max(j.last, x.layer) } : { first: x.layer, last: x.layer });
  }
  const r = Math.min(0, ...n.map((x) => x.layer));
  for (const x of e.groups)
    i.has(x.id) || (n.push({ key: `h:${x.id}:${String(r)}`, kind: "hold", layer: r, c: 0, m: 0, anchor: 0, group: x.id, pos: 0, offset: 0 }), i.set(x.id, { first: r, last: r }));
  const a = [];
  for (const x of e.edges) {
    const j = s.get(x.from), W = s.get(x.to);
    if (!j || !W || j.layer >= W.layer) continue;
    const D = x.edge, B = j.group, F = W.group, H = j.layer, at = W.layer, ut = (H + at) / 2;
    let _t = H + 1;
    for (let bt = H + 1; bt < at; bt += 2) Math.abs(bt - ut) < Math.abs(_t - ut) && (_t = bt);
    const It = [j];
    let ae = null, Te = null;
    const Gt = Math.max(Z.lineHalf, Z.corridorShare * 0.5 * D.corridor);
    for (let bt = H + 1; bt < at; bt++) {
      let qt = null;
      const pn = B !== null ? i.get(B) : void 0, He = F !== null ? i.get(F) : void 0;
      if (B !== null && B === F) qt = B;
      else {
        const ce = pn !== void 0 && bt <= pn.last, qn = He !== void 0 && bt >= He.first;
        ce && qn ? qt = bt - H <= at - bt ? B : F : ce ? qt = B : qn && (qt = F);
      }
      let Re;
      if (bt === _t && x.labelled && D.label) {
        const ce = D.labelGap + D.statusRoom;
        Re = t ? { key: `l:${D.id}`, kind: "label", layer: bt, c: D.label.height + ce + Gt, m: D.label.width + 2 * Z.labelPadMain, anchor: D.label.height + ce, group: qt, pos: 0, offset: 0 } : { key: `l:${D.id}`, kind: "label", layer: bt, c: Gt + ce + D.label.width, m: D.label.height + 2 * Z.labelPadMain, anchor: Gt, group: qt, pos: 0, offset: 0 }, ae = Re;
      } else {
        const ce = Math.max(Z.thin, Z.corridorShare * D.corridor);
        Re = { key: `d:${D.id}:${String(bt)}`, kind: "dummy", layer: bt, c: ce, m: 0, anchor: ce / 2, group: qt, pos: 0, offset: 0 };
      }
      bt === _t && (Te = Re), n.push(Re), It.push(Re);
    }
    It.push(W), a.push({ id: D.id, edge: D, elements: It, labelEl: ae, midEl: Te ?? j });
  }
  const l = new Map(e.groups.map((x) => [x.id, x.labelWidth])), c = e.flip === !0 && !t, h = t || c ? 0 : Z.groupHeader, d = c ? Z.groupHeader : 0;
  if (!t)
    for (const [x, j] of i) {
      const W = c ? a.some((B) => B.elements.some((F, H) => H + 1 < B.elements.length && F.layer === j.last && F.group === x && B.elements[H + 1].group !== x)) : a.some((B) => B.elements.some((F, H) => H > 0 && F.layer === j.first && F.group === x && B.elements[H - 1].group !== x)), D = c ? j.last : j.first;
      W && n.push({ key: `t:${x}`, kind: "title", layer: D, c: l.get(x) ?? 0, m: 0, anchor: 0, group: x, pos: 0, offset: 0 });
    }
  const u = Math.min(...n.map((x) => x.layer)), f = Math.max(...n.map((x) => x.layer));
  for (const [x, j] of i)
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
  uv(p, g, b, v, a);
  const w = /* @__PURE__ */ new Map();
  for (const [x, j] of i) w.set(x, { group: x, first: j.first, last: j.last, members: n.filter((W) => W.group === x), size: 0, top: 0 });
  fv(p, a, w, m), pv(a);
  for (const x of w.values()) mv(x, p, m, g, b, y, t, l.get(x.group) ?? 0);
  gv(p, w, g, b, y);
  const M = (x) => {
    if (x.group !== null) {
      const j = w.get(x.group);
      if (j) return j.top + x.offset;
    }
    return x.pos;
  };
  bv(a, p, m, w, M);
  const z = vv(a, M), S = /* @__PURE__ */ new Map();
  for (const x of a) {
    const j = x.elements[0], W = x.elements[x.elements.length - 1], D = [{ layer: j.layer, m: 0, c: z.get(`out:${x.id}`) ?? M(j) + j.anchor, el: j, side: "start" }];
    for (let B = 1; B + 1 < x.elements.length; B++) {
      const F = x.elements[B], H = M(F) + F.anchor;
      F.kind === "label" ? D.push({ layer: F.layer, m: 0, c: H, el: F, side: "start" }, { layer: F.layer, m: 0, c: H, el: F, side: "end" }) : D.push({ layer: F.layer, m: 0, c: H, el: F, side: "through" });
    }
    D.push({ layer: W.layer, m: 0, c: z.get(`in:${x.id}`) ?? M(W) + W.anchor, el: W, side: "end" });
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
  const R = [];
  for (const [x, j] of S)
    for (let W = 0; W + 1 < j.length; W++) {
      const D = j[W], B = j[W + 1];
      D.layer === B.layer || Math.abs(D.c - B.c) < 0.5 || R.push({ chain: x, index: W, layer: D.layer, a: D, b: B, lo: 0, hi: 0, lane: 0 });
    }
  const _ = /* @__PURE__ */ new Map();
  for (const x of R) _.set(x.layer, [..._.get(x.layer) ?? [], x]);
  const A = /* @__PURE__ */ new Map(), P = (x, j) => x.el.kind === "node" ? j === "start" ? Z.startClear : Z.endClear : x.el.kind === "label" ? Z.corner : 0;
  for (const [x, j] of _) {
    const W = lv(j.map((B) => [Math.min(B.a.c, B.b.c) - Z.laneGap / 2, Math.max(B.a.c, B.b.c) + Z.laneGap / 2]));
    let D = Math.max(...j.map((B) => P(B.a, "start") + P(B.b, "end"))) + 2 * Z.corner + (W - 1) * Z.laneGap;
    for (const B of w.values())
      B.last === x && (D += Z.groupPad + Z.bendClear + d), B.first === x + 1 && (D += Z.groupPad + Z.bendClear + h);
    A.set(m(x + 1), D);
  }
  const G = p.map((x) => Math.max(0, ...x.map((j) => j.m))), N = /* @__PURE__ */ new Map(), lt = /* @__PURE__ */ new Map();
  for (const x of w.values())
    N.set(x.group, Z.groupPad + h), lt.set(x.group, Z.groupPad + d);
  const it = [...w.values()].map((x) => ({ ...x, first: m(x.first), last: m(x.last) })), et = [];
  for (const x of a) {
    const j = x.elements[0], W = x.elements[x.elements.length - 1], D = x.edge.run ?? 0;
    D > 0 && j.kind === "node" && W.kind === "node" && et.push({ a: m(j.layer), b: m(W.layer), half: (j.m + W.m) / 2, run: D });
  }
  let rt = fa(p, G, it, N, lt, t, A, et);
  if (t) {
    let x = !1;
    for (const j of it) {
      const W = da(j, rt, G, lt) - ua(j, rt, G, N), D = (l.get(j.group) ?? 0) + 2 * Z.groupPad;
      if (W < D) {
        const B = (D - W) / 2;
        N.set(j.group, (N.get(j.group) ?? 0) + B), lt.set(j.group, (lt.get(j.group) ?? 0) + B), x = !0;
      }
    }
    x && (rt = fa(p, G, it, N, lt, t, A, et));
  }
  const st = (x) => rt[m(x.layer)] ?? 0, dt = /* @__PURE__ */ new Map();
  for (const x of v) dt.set(x.node?.id ?? x.key, { m: st(x) - x.m / 2, c: M(x), mw: x.m, cw: x.c });
  const X = /* @__PURE__ */ new Map();
  for (const x of it) {
    const j = ua(x, rt, G, N), W = da(x, rt, G, lt);
    let D = 1 / 0, B = -1 / 0;
    for (const ut of x.members) {
      if (ut.kind === "hold" || ut.kind === "title") continue;
      const _t = rt[m(ut.layer)] ?? 0;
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
  const xt = [...X.values()];
  for (const x of R) {
    const j = Math.min(x.a.c, x.b.c) - Z.bendClear, W = Math.max(x.a.c, x.b.c) + Z.bendClear, D = (H, at) => at > j && H < W;
    let B = x.a.m, F = x.b.m;
    x.a.el.kind === "node" ? B = st(x.a.el) + x.a.el.m / 2 + Z.startClear : x.a.el.kind === "label" && (B = x.a.m + Z.corner), x.b.el.kind === "node" ? F = st(x.b.el) - x.b.el.m / 2 - Z.endClear : x.b.el.kind === "label" && (F = x.b.m - Z.corner);
    for (const H of p[m(x.a.layer)] ?? [])
      H === x.a.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === x.chain || D(M(H), M(H) + H.c) && (B = Math.max(B, st(H) + H.m / 2 + Z.bendClear));
    for (const H of p[m(x.b.layer)] ?? [])
      H === x.b.el || H.kind !== "node" && H.kind !== "label" || K.get(H) === x.chain || D(M(H), M(H) + H.c) && (F = Math.min(F, st(H) - H.m / 2 - Z.bendClear));
    for (const H of xt) {
      if (!D(H.c, H.c + H.cw)) continue;
      const at = H.m, ut = H.m + H.mw;
      at > x.a.m && at < x.b.m && (F = Math.min(F, at - Z.bendClear)), ut > x.a.m && ut < x.b.m && (B = Math.max(B, ut + Z.bendClear));
    }
    if (F - B < 2) {
      const H = (rt[m(x.a.layer)] ?? 0) + (G[m(x.a.layer)] ?? 0) / 2, at = (rt[m(x.b.layer)] ?? 0) - (G[m(x.b.layer)] ?? 0) / 2, ut = Math.min(x.b.m - 1, Math.max(x.a.m + 1, (H + at) / 2));
      B = ut - 1, F = ut + 1;
    }
    x.lo = B, x.hi = F;
  }
  for (const x of _.values()) cv(x);
  const J = /* @__PURE__ */ new Map();
  for (const x of a) {
    const j = S.get(x.id) ?? [], W = /* @__PURE__ */ new Map();
    for (const Gt of R) Gt.chain === x.id && W.set(Gt.index, Gt.lane);
    const D = [];
    j.forEach((Gt, bt) => {
      D.push({ m: Gt.m, c: Gt.c });
      const qt = W.get(bt), pn = j[bt + 1];
      qt !== void 0 && pn && D.push({ m: qt, c: Gt.c }, { m: qt, c: pn.c });
    });
    const B = Ws(Fs(D));
    let F = null, H = null;
    const at = x.edge.label;
    if (at && x.labelEl) {
      const Gt = st(x.labelEl), bt = M(x.labelEl) + x.labelEl.anchor;
      t ? (F = { m: Gt - at.width / 2, c: bt - x.edge.labelGap - at.height, mw: at.width, cw: at.height }, H = { ...F, c: F.c - x.edge.statusRoom }) : (F = { m: Gt - at.height / 2, c: bt + x.edge.labelGap, mw: at.height, cw: at.width }, H = { ...F, c: F.c + x.edge.statusRoom });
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
function lv(e) {
  const t = [];
  for (const [o, i] of e) t.push([o, 1], [i, -1]);
  t.sort((o, i) => o[0] - i[0] || o[1] - i[1]);
  let n = 0, s = 0;
  for (const [, o] of t)
    n += o, s = Math.max(s, n);
  return Math.max(1, s);
}
function cv(e) {
  const t = (i) => [Math.min(i.a.c, i.b.c), Math.max(i.a.c, i.b.c)], n = e.slice().sort((i, r) => t(i)[0] - t(r)[0]), s = [];
  let o = -1 / 0;
  for (const i of n) {
    const [r, a] = t(i), l = s[s.length - 1];
    l && r < o + Z.laneGap ? (l.push(i), o = Math.max(o, a)) : (s.push([i]), o = a);
  }
  for (const i of s) {
    const r = (f) => (f.a.c + f.b.c) / 2, a = i.filter((f) => f.b.c < f.a.c).sort((f, p) => r(f) - r(p)), l = i.filter((f) => f.b.c > f.a.c).sort((f, p) => r(p) - r(f)), c = [...a, ...l], h = Math.max(...c.map((f) => f.lo)), d = Math.min(...c.map((f) => f.hi)), u = c.length;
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
    const s = t[n - 1], o = t[n], i = t[n + 1], r = Math.hypot(i.m - s.m, i.c - s.c) || 1, a = Math.abs((o.m - s.m) * (i.c - s.c) - (o.c - s.c) * (i.m - s.m)) / r, l = (o.m - s.m) * (i.m - o.m) + (o.c - s.c) * (i.c - o.c);
    a < 0.05 && l >= 0 && t.splice(n, 1);
  }
  return t;
}
function ua(e, t, n, s) {
  return (t[e.first] ?? 0) - (n[e.first] ?? 0) / 2 - (s.get(e.group) ?? 0);
}
function da(e, t, n, s) {
  return (t[e.last] ?? 0) + (n[e.last] ?? 0) / 2 + (s.get(e.group) ?? 0);
}
function fa(e, t, n, s, o, i, r, a = []) {
  const l = [], c = i ? Z.minRankGapRight : Z.minRankGapDown;
  let h = 0;
  for (let d = 0; d < e.length; d++) {
    if (d === 0) {
      l.push(0);
      continue;
    }
    let u = Z.layerGap;
    const f = e[d]?.some((p) => p.kind === "node") ? d - 1 : d;
    u = Math.max(u, (c - (t[f] ?? 0)) / 2, r.get(d) ?? 0);
    for (const p of n)
      p.first === d && (u = Math.max(u, (s.get(p.group) ?? 0) + Z.frameClear)), p.last === d - 1 && (u = Math.max(u, (o.get(p.group) ?? 0) + Z.frameClear));
    h += (t[d - 1] ?? 0) / 2 + u + (t[d] ?? 0) / 2;
    for (const p of a) p.b === d && p.a < d && (h = Math.max(h, (l[p.a] ?? 0) + p.half + p.run));
    l.push(h);
  }
  return l;
}
function hv(e, t, n) {
  const s = e[n], o = e[n + 1];
  if (!s || !o || s.length === 0 || o.length === 0) return 0;
  const i = new Map(o.map((h, d) => [h, d])), r = [];
  for (const h of s) {
    const d = [];
    for (const u of t.get(h) ?? []) {
      const f = i.get(u);
      f !== void 0 && d.push(f);
    }
    d.sort((u, f) => u - f), r.push(...d);
  }
  const a = new Array(o.length + 1).fill(0);
  let l = 0, c = 0;
  for (const h of r) {
    let d = 0;
    for (let u = h + 1; u > 0; u -= u & -u) d += a[u] ?? 0;
    l += c - d;
    for (let u = h + 1; u <= o.length; u += u & -u) a[u] = (a[u] ?? 0) + 1;
    c++;
  }
  return l;
}
function pa(e, t) {
  let n = 0;
  for (let s = 0; s + 1 < e.length; s++) n += hv(e, t, s);
  return n;
}
function Os(e, t) {
  let n = 0;
  for (const s of e) for (const o of t) s > o && n++;
  return n;
}
function uv(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map();
  let r = 0;
  const a = (p) => {
    const m = [p];
    for (; m.length > 0; ) {
      const g = m.pop();
      if (i.has(g)) continue;
      i.set(g, r++);
      const b = n.get(g) ?? [];
      for (let y = b.length - 1; y >= 0; y--) m.push(b[y]);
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
        const y = m.get(b.group) ?? { sum: 0, n: 0 };
        y.sum += p(b), y.n += 1, m.set(b.group, y);
      }
    for (const [g, b] of m) l.set(g, b.sum / b.n);
  }, h = (p) => i.get(p) ?? 0;
  c(h);
  for (let p = 0; p < e.length; p++) e[p] = ma(e[p] ?? [], h, l);
  let d = e.map((p) => p.slice()), u = pa(e, n), f = 0;
  for (let p = 0; p < 24 && u > 0 && f < 4; p++) {
    const m = p % 2 === 0, g = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((w, M) => g.set(w, v.length > 1 ? M / (v.length - 1) : 0.5));
    const b = m ? [...Array(e.length).keys()].slice(1) : [...Array(e.length).keys()].reverse().slice(1);
    for (const v of b) {
      const w = e[v] ?? [], M = (S) => {
        const _ = ((m ? t.get(S) : n.get(S)) ?? []).map((A) => g.get(A)).filter((A) => A !== void 0);
        return _.length === 0 ? g.get(S) ?? 0 : _.reduce((A, P) => A + P, 0) / _.length;
      }, z = new Map(w.map((S) => [S, M(S)]));
      e[v] = ma(w, (S) => z.get(S) ?? 0, l), e[v]?.forEach((S, R, _) => g.set(S, _.length > 1 ? R / (_.length - 1) : 0.5));
    }
    const y = /* @__PURE__ */ new Map();
    for (const v of e) v.forEach((w, M) => y.set(w, v.length > 1 ? M / (v.length - 1) : 0.5));
    c((v) => y.get(v) ?? 0), dv(e, t, n);
    const k = pa(e, n);
    k < u ? (u = k, d = e.map((v) => v.slice()), f = 0) : f++;
  }
  for (let p = 0; p < e.length; p++) e[p] = d[p] ?? [];
}
function dv(e, t, n) {
  const s = /* @__PURE__ */ new Map();
  for (const i of e) i.forEach((r, a) => s.set(r, a));
  const o = (i, r) => (r.get(i) ?? []).map((a) => s.get(a) ?? 0);
  for (let i = 0; i < 6; i++) {
    let r = !1;
    for (let a = 0; a < e.length; a++) {
      const l = e[a];
      if (l)
        for (let c = 0; c + 1 < l.length; c++) {
          const h = l[c], d = l[c + 1];
          if (h.group !== d.group || h.kind === "title" || d.kind === "title" || h.pin || d.pin) continue;
          const u = o(h, t), f = o(d, t), p = o(h, n), m = o(d, n), g = Os(u, f) + Os(p, m);
          Os(f, u) + Os(m, p) < g && (l[c] = d, l[c + 1] = h, s.set(h, c + 1), s.set(d, c), r = !0);
        }
    }
    if (!r) break;
  }
}
function ma(e, t, n) {
  const s = (d) => d.pin === "first" ? -1e9 : d.pin === "last" ? 1e9 : t(d), o = [], i = /* @__PURE__ */ new Map();
  for (const d of e) {
    if (d.group === null) {
      o.push({ key: s(d), els: [d], group: null });
      continue;
    }
    let u = i.get(d.group);
    u || (u = { key: 0, els: [], group: d.group }, i.set(d.group, u), o.push(u)), u.els.push(d);
  }
  const r = (d) => d.kind === "title" ? -1 / 0 : s(d);
  for (const d of i.values()) {
    d.els.sort((f, p) => r(f) - r(p));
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
function fv(e, t, n, s) {
  for (const o of n.values())
    for (const i of t) {
      const r = i.elements.filter((c) => c.group !== o.group && c.layer >= o.first && c.layer <= o.last && c.kind !== "node");
      if (r.length < 2) continue;
      const a = (c) => {
        const h = e[s(c.layer)] ?? [], d = h.indexOf(c), u = h.findIndex((f) => f.group === o.group);
        return u < 0 || d < 0 ? null : d < u ? "before" : "after";
      }, l = a(r[0]);
      if (l !== null)
        for (const c of r.slice(1)) {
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
function Dc(e, t) {
  const n = e?.reserve;
  return n ? t === "near" ? [Math.max(Z.portEdge, n.nearStart), Math.max(Z.portEdge, n.nearEnd)] : [Math.max(Z.portEdge, n.farStart), Math.max(Z.portEdge, n.farEnd)] : [Z.portEdge, Z.portEdge];
}
function Fc(e, t) {
  return Math.max(Z.portGap, Math.min(Z.portCorridorMax, e + t));
}
function pv(e) {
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
      const [c, h] = Dc(s.node, r), d = Math.max(0, ...a);
      i = Math.max(i, c + h + (l - 1) * Fc(d, d) + (l > 1 ? 0 : 2 * Z.portEdge));
    }
    i > s.c + 0.01 && (s.c = Math.ceil(i / 2) * 2, s.anchor = s.c / 2);
  }
}
function mv(e, t, n, s, o, i, r, a) {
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
        const z = [...s.get(w) ?? [], ...o.get(w) ?? []].filter((G) => l.has(G));
        let S = w.offset;
        if (z.length > 0) {
          let G = 0, N = 0;
          for (const lt of z) {
            const it = i.get(w)?.get(lt) ?? 1;
            G += it * (lt.offset + lt.anchor), N += it;
          }
          S = G / N - w.anchor;
        }
        const R = v[M - 1], _ = v[M + 1], A = R ? R.offset + R.c + yn(R, w) : -1 / 0, P = _ ? _.offset - w.c - yn(w, _) : 1 / 0;
        w.offset = Math.min(Math.max(S, A), Math.max(A, P));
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
  const p = Z.groupPad + (r ? Z.groupHeader : 0);
  let m = f - u;
  const g = r ? Z.groupHeader : a;
  let b = 0;
  m < g && (b = (g - m) / 2, m = g);
  for (const y of e.members) y.offset = y.kind === "hold" ? p + b : y.offset - u + p + b;
  e.size = p + m + Z.groupPad;
}
function gv(e, t, n, s, o) {
  const i = [], r = /* @__PURE__ */ new Map();
  for (const b of t.values()) {
    const y = { kind: "block", block: b, top: 0 };
    i.push(y);
    for (const k of b.members) r.set(k, y);
  }
  for (const b of e)
    for (const y of b) {
      if (r.has(y)) continue;
      const k = { kind: "el", el: y, top: 0 };
      i.push(k), r.set(y, k);
    }
  const a = (b) => b.kind === "el" ? b.el.c : b.block.size, l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map();
  for (const b of i)
    l.set(b, /* @__PURE__ */ new Map()), c.set(b, /* @__PURE__ */ new Map());
  for (const b of e)
    for (let y = 0; y + 1 < b.length; y++) {
      const k = b[y], v = b[y + 1], w = r.get(k), M = r.get(v);
      if (w === M) continue;
      const z = w.kind === "block" || M.kind === "block" ? Z.blockGap : yn(k, v), S = c.get(w)?.get(M) ?? -1 / 0;
      z > S && (c.get(w)?.set(M, z), l.get(M)?.set(w, z));
    }
  const h = new Map(i.map((b) => [b, l.get(b)?.size ?? 0])), d = i.filter((b) => h.get(b) === 0), u = [];
  for (; d.length > 0; ) {
    const b = d.shift();
    u.push(b);
    for (const y of c.get(b)?.keys() ?? []) {
      const k = (h.get(y) ?? 0) - 1;
      h.set(y, k), k === 0 && d.push(y);
    }
  }
  if (u.length < i.length) {
    const b = new Set(u);
    for (const y of i) b.has(y) || u.push(y);
  }
  for (const b of u) {
    let y = 0;
    for (const [k, v] of l.get(b) ?? []) y = Math.max(y, k.top + a(k) + v);
    b.top = y;
  }
  const f = /* @__PURE__ */ new Map();
  for (const [b, y] of r) f.set(b, y.kind === "block" ? b.offset + b.anchor : b.anchor);
  const p = /* @__PURE__ */ new Map();
  for (const b of i) {
    const y = [], k = b.kind === "el" ? [b.el] : b.block.members;
    for (const v of k)
      for (const w of [...n.get(v) ?? [], ...s.get(v) ?? []]) {
        const M = r.get(w);
        !M || M === b || y.push({ own: f.get(v) ?? 0, other: M, otherRel: f.get(w) ?? 0, w: o.get(v)?.get(w) ?? 1 });
      }
    p.set(b, y);
  }
  const m = /* @__PURE__ */ new Map();
  for (const b of i) m.set(b, { preds: [...l.get(b) ?? []], succs: [...c.get(b) ?? []] });
  const g = u.slice().reverse();
  for (let b = 0; b < 60; b++) {
    const y = b % 2 === 0 ? u : g;
    let k = 0;
    for (const v of y) {
      const w = p.get(v) ?? [];
      if (w.length === 0) continue;
      let M = 0, z = 0;
      for (const G of w)
        M += G.w * (G.other.top + G.otherRel - G.own), z += G.w;
      const S = M / z;
      let R = -1 / 0, _ = 1 / 0;
      const A = m.get(v);
      for (const [G, N] of A?.preds ?? []) R = Math.max(R, G.top + a(G) + N);
      for (const [G, N] of A?.succs ?? []) _ = Math.min(_, G.top - a(v) - N);
      R > _ && (_ = R);
      const P = Math.min(Math.max(S, R), _);
      k = Math.max(k, Math.abs(P - v.top)), v.top = P;
    }
    if (k < 0.05 && b > 4) break;
  }
  for (const b of i)
    b.kind === "el" ? b.el.pos = b.top : b.block.top = b.top;
}
function bv(e, t, n, s, o) {
  const i = (c, h) => {
    const d = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return d ? d.top + d.size + Z.blockGap : o(c) + c.c + yn(c, h);
  }, r = (c, h) => {
    const d = c.group !== null && c.group !== h.group ? s.get(c.group) : void 0;
    return d ? d.top - Z.blockGap : o(c) - yn(h, c);
  }, a = (c, h) => {
    const d = t[n(c.layer)] ?? [], u = d.indexOf(c), f = d[u - 1], p = d[u + 1], m = o(c) + h;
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
      for (let d = 1; d + 1 < h.elements.length; d++) {
        const u = h.elements[d];
        if (u.kind !== "dummy" && u.kind !== "label") continue;
        const f = o(u) + u.anchor, p = [l(h.elements[d - 1]) - f, l(h.elements[d + 1]) - f].filter((m) => Math.abs(m) > 0.01 && Math.abs(m) < Z.straightReach).sort((m, g) => Math.abs(m) - Math.abs(g));
        for (const m of p) if (a(u, m)) break;
      }
}
function vv(e, t) {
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
      l.sort((z, S) => z.other - S.other || z.key.localeCompare(S.key));
      const c = t(i), [h, d] = Dc(i.node, a), u = i.node?.span?.(a, i.c), f = c + (u ? u[0] : h), p = c + (u ? u[1] : i.c - d), m = Math.min(Math.max(f, c + (i.node?.attach?.centre(i.c) ?? i.c / 2)), Math.max(f, p)), g = l.length;
      if (g === 1) {
        const z = l[0];
        n.set(z.key, m);
        continue;
      }
      const b = [];
      for (let z = 0; z + 1 < g; z++) b.push(Math.max(Z.portSpread, Fc(l[z].corridor, l[z + 1].corridor)));
      const y = b.reduce((z, S) => z + S, 0), k = y > 0 ? Math.min(1, Math.max(0, p - f) / y) : 0, v = y * k;
      let w = m - v / 2;
      w < f && (w = f), w + v > p && (w = Math.max(f, p - v));
      let M = w;
      l.forEach((z, S) => {
        n.set(z.key, M), M += (b[S] ?? 0) * k;
      });
    }
  return n;
}
function ga(e, t) {
  return [e, { m: e.m + (t.m - e.m) / 3, c: e.c + (t.c - e.c) / 3 }, { m: e.m + 2 * (t.m - e.m) / 3, c: e.c + 2 * (t.c - e.c) / 3 }, t];
}
const zs = 0.5523;
function Ws(e) {
  const t = [];
  if (e.length < 2) return t;
  let n = e[0];
  for (let s = 1; s < e.length; s++) {
    const o = e[s], i = e[s + 1];
    if (!i) {
      Math.hypot(o.m - n.m, o.c - n.c) > 0.01 && t.push(ga(n, o));
      break;
    }
    const r = e[s - 1], a = Math.hypot(o.m - r.m, o.c - r.c), l = Math.hypot(i.m - o.m, i.c - o.c), c = Math.min(Z.corner, a / 2, l / 2), h = { m: (o.m - r.m) / (a || 1), c: (o.c - r.c) / (a || 1) }, d = { m: (i.m - o.m) / (l || 1), c: (i.c - o.c) / (l || 1) }, u = { m: o.m - h.m * c, c: o.c - h.c * c }, f = { m: o.m + d.m * c, c: o.c + d.c * c };
    Math.hypot(u.m - n.m, u.c - n.c) > 0.01 && t.push(ga(n, u)), c > 0.01 && t.push([u, { m: u.m + h.m * c * zs, c: u.c + h.c * c * zs }, { m: f.m - d.m * c * zs, c: f.c - d.c * c * zs }, f]), n = f;
  }
  return t;
}
function yi(e, t) {
  return Math.max(0, e.bands.findIndex(([n, s]) => t >= n && t <= s));
}
function yv(e) {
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
  const s = e.direction === "right", o = new Set(e.nodes.map((E) => E.id)), r = e.edges.filter((E) => o.has(E.from) && o.has(E.to) && E.from !== E.to).map((E) => {
    const U = t.reversed.has(E.id), nt = U ? E.to : E.from, Q = U ? E.from : E.to;
    return { edge: E, u: nt, v: Q, reversed: U, bu: yi(n, t.rank.get(nt) ?? 0), bv: yi(n, t.rank.get(Q) ?? 0) };
  }), a = r.filter((E) => E.bu !== E.bv), l = (E) => E.bv === E.bu + 1, c = [];
  n.bands.forEach(([E, U], nt) => {
    const Q = a.some((F) => F.bv === nt) ? 1 : 0, x = { right: s, flip: n.bands.length > 1 && nt % 2 === 1, nodes: [], anchors: [], edges: [], groups: [] }, j = /* @__PURE__ */ new Set();
    for (const F of e.nodes) {
      const H = t.rank.get(F.id) ?? 0;
      H < E || H > U || (j.add(F.id), x.nodes.push({ node: F, layer: 2 * (H - E + Q) }));
    }
    const W = new Set(e.nodes.filter((F) => j.has(F.id) && F.group !== null).map((F) => F.group));
    x.groups = e.groups.filter((F) => W.has(F.id) || nt === 0 && !e.nodes.some((H) => H.group === F.id));
    const D = 2 * (U - E + Q + 1), B = (F) => 2 * ((t.rank.get(F) ?? 0) - E + Q);
    for (const F of r)
      if (F.bu === nt && F.bv === nt) x.edges.push({ edge: F.edge, from: `n:${F.u}`, to: `n:${F.v}`, labelled: !0 });
      else if (F.bu === nt) {
        const H = `x:${F.edge.id}`, at = l(F);
        x.anchors.push({ key: H, layer: at ? B(F.u) + 2 : D, corridor: F.edge.corridor, ...at ? { pin: "last" } : {} }), x.edges.push({ edge: F.edge, from: `n:${F.u}`, to: H, labelled: !0 });
      } else if (F.bv === nt) {
        const H = `e:${F.edge.id}`, at = l(F);
        x.anchors.push({ key: H, layer: at ? B(F.v) - 2 : 0, corridor: F.edge.corridor, ...at ? { pin: "first" } : {} }), x.edges.push({ edge: F.edge, from: H, to: `n:${F.v}`, labelled: !1 });
      }
    c.push(av(x));
  });
  const h = n.bands.length > 1;
  for (let E = 1; E < c.length; E += 2) h && (c[E] = yv(c[E]));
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
  }, z = /* @__PURE__ */ new Map();
  for (const E of ["high", "low"]) {
    const U = a.filter((Q) => !l(Q) && (d(Q.bu) === E || u(Q.bv) === E)), nt = (Q) => f(Q) ? Math.abs(M(Q).c - w(Q).c) : 1 / 0;
    U.sort((Q, x) => nt(Q) - nt(x) || w(Q).c - w(x).c || Q.edge.id.localeCompare(x.edge.id)), U.forEach((Q, x) => z.set(`${E}|${Q.edge.id}`, E === "high" ? g + Z.lanePad + x * Z.laneGap : -20 - x * Z.laneGap));
  }
  const S = /* @__PURE__ */ new Map();
  for (const [E, U] of m) {
    const nt = (W) => l(W) ? Math.abs(M(W).m - w(W).m) : 1e9 + w(W).c, Q = U.slice().sort((W, D) => nt(D) - nt(W) || W.edge.id.localeCompare(D.edge.id)), x = c[E], j = (b[E]?.dc ?? 0) + (x?.extent.c1 ?? 0) + Z.gutterPad;
    Q.forEach((W, D) => S.set(W, j + (Q.length - 1 - D) * p));
  }
  const R = (E) => s ? { x: E.m, y: E.c } : { x: E.c, y: E.m }, _ = (E) => s ? { x: E.m, y: E.c, width: E.mw, height: E.cw } : { x: E.c, y: E.m, width: E.cw, height: E.mw }, A = /* @__PURE__ */ new Map(), P = /* @__PURE__ */ new Map(), G = /* @__PURE__ */ new Map(), N = /* @__PURE__ */ new Map();
  c.forEach((E, U) => {
    for (const [nt, Q] of E.nodes) {
      const x = v(U, Q);
      A.set(nt, _(x));
      const j = t.rank.get(nt) ?? 0, W = N.get(j);
      N.set(j, W ? { m0: Math.min(W.m0, x.m), m1: Math.max(W.m1, x.m + x.mw), c0: Math.min(W.c0, x.c), c1: Math.max(W.c1, x.c + x.cw) } : { m0: x.m, m1: x.m + x.mw, c0: x.c, c1: x.c + x.cw });
    }
    for (const [nt, Q] of E.groups) {
      const x = _(v(U, Q));
      P.has(nt) || P.set(nt, x), G.set(nt, [...G.get(nt) ?? [], x]);
    }
  });
  const lt = (E, U) => U.map((nt) => k(E, nt)), it = /* @__PURE__ */ new Map();
  for (const E of r) {
    const U = c[E.bu]?.chains.get(E.edge.id);
    if (!U) continue;
    let nt = U.cubics.map((H) => lt(E.bu, H)), Q = k(E.bu, U.mid);
    const x = U.label ? v(E.bu, U.label) : null, j = U.labelAside ? v(E.bu, U.labelAside) : null;
    if (E.bu !== E.bv) {
      const H = c[E.bv]?.chains.get(E.edge.id);
      if (!H) continue;
      const at = k(E.bu, U.last), ut = k(E.bv, H.first), _t = z.get(`${d(E.bu)}|${E.edge.id}`) ?? g;
      if (l(E)) {
        const It = S.get(E) ?? (at.c + ut.c) / 2;
        nt.push(...Ws(Fs([at, { m: at.m, c: It }, { m: ut.m, c: It }, ut]))), U.label || (Q = { m: (at.m + ut.m) / 2, c: It });
      } else if (f(E))
        nt.push(...Ws(Fs([at, { m: _t, c: at.c }, { m: _t, c: ut.c }, ut]))), U.label || (Q = { m: _t, c: (at.c + ut.c) / 2 });
      else {
        const It = z.get(`${u(E.bv)}|${E.edge.id}`) ?? 0, ae = S.get(E) ?? at.c;
        nt.push(...Ws(Fs([at, { m: _t, c: at.c }, { m: _t, c: ae }, { m: It, c: ae }, { m: It, c: ut.c }, ut]))), U.label || (Q = { m: _t, c: (at.c + ae) / 2 });
      }
      nt.push(...H.cubics.map((It) => lt(E.bv, It)));
    }
    if (E.reversed && (nt = nt.slice().reverse().map((H) => [H[3], H[2], H[1], H[0]])), nt.length === 0) continue;
    const W = nt.map((H) => H.map(R)), D = W[W.length - 1];
    let B = { x: D[3].x - D[2].x, y: D[3].y - D[2].y };
    Math.hypot(B.x, B.y) < 0.01 && (B = { x: D[3].x - D[0].x, y: D[3].y - D[0].y });
    const F = Math.hypot(B.x, B.y) || 1;
    it.set(E.edge.id, {
      id: E.edge.id,
      segments: W,
      mid: R(Q),
      axis: s ? "horizontal" : "vertical",
      label: x ? _(x) : null,
      labelAside: j ? _(j) : null,
      start: W[0][0],
      end: D[3],
      endDirection: { x: B.x / F, y: B.y / F }
    });
  }
  let et = 1 / 0, rt = 1 / 0, st = -1 / 0, dt = -1 / 0;
  const X = (E) => {
    et = Math.min(et, E.x), rt = Math.min(rt, E.y), st = Math.max(st, E.x + E.width), dt = Math.max(dt, E.y + E.height);
  };
  for (const E of A.values()) X(E);
  for (const E of G.values()) for (const U of E) X(U);
  for (const E of it.values()) {
    E.label && X(E.label), E.labelAside && X(E.labelAside);
    for (const U of E.segments) for (const nt of U) X({ x: nt.x, y: nt.y, width: 0, height: 0 });
  }
  et === 1 / 0 && (et = 0, rt = 0, st = 0, dt = 0);
  const K = Z.margin - et, xt = Z.margin - rt, J = (E) => ({ x: E.x + K, y: E.y + xt, width: E.width, height: E.height }), tt = (E) => ({ x: E.x + K, y: E.y + xt });
  for (const [E, U] of A) A.set(E, J(U));
  for (const [E, U] of P) P.set(E, J(U));
  for (const [E, U] of G) G.set(E, U.map(J));
  for (const [E, U] of it)
    it.set(E, {
      ...U,
      segments: U.segments.map((nt) => nt.map(tt)),
      mid: tt(U.mid),
      label: U.label ? J(U.label) : null,
      labelAside: U.labelAside ? J(U.labelAside) : null,
      start: tt(U.start),
      end: tt(U.end)
    });
  return {
    layout: { direction: e.direction, width: st - et + 2 * Z.margin, height: dt - rt + 2 * Z.margin, nodes: A, groups: P, groupParts: G, edges: it, bands: n.bands.length },
    rankExtent: N
  };
}
function xi(e, t, n) {
  const s = ct.height - 2 * ct.pad, o = ct.height * n - 2 * ct.pad;
  return Math.min(ct.maxScale, o / Math.max(1, e), s / Math.max(1, t));
}
function wv(e, t) {
  const n = e.maxRank, s = new Set(e.breaks), o = /* @__PURE__ */ new Set();
  for (let a = 0; a < n; a++) o.add(Math.round(t(0, a)));
  const i = /* @__PURE__ */ new Set(), r = [];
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
    i.has(h) || (i.add(h), r.push({ bands: l }));
  }
  return r;
}
function xv(e, t, n, s) {
  const o = n.direction === "right", i = n.aspect ?? 1, r = (v, w) => {
    let M = 1 / 0, z = -1 / 0, S = 1 / 0, R = -1 / 0;
    for (let _ = v; _ <= w; _++) {
      const A = e.rankExtent.get(_);
      A && (M = Math.min(M, A.m0), z = Math.max(z, A.m1), S = Math.min(S, A.c0), R = Math.max(R, A.c1));
    }
    return M === 1 / 0 ? { main: 0, cross: 0 } : { main: z - M, cross: R - S };
  }, a = e.layout, l = o ? a.width : a.height, c = o ? a.height : a.width, h = r(0, t.maxRank), d = Math.max(0, l - h.main), u = Math.max(0, c - h.cross), f = (v, w) => o ? xi(v, w, i) : xi(w, v, i), p = new Set(n.nodes.map((v) => v.id)), m = new Map(n.nodes.map((v) => [v.id, v.group])), g = n.edges.filter((v) => p.has(v.from) && p.has(v.to) && v.from !== v.to), b = f(l, c), y = [], k = (v, w) => {
    if (!w) return !0;
    const M = Z.foldTie;
    return v.zoom > w.zoom * M ? !0 : w.zoom > v.zoom * M ? !1 : v.wraps !== w.wraps ? v.wraps < w.wraps : v.inner !== w.inner ? v.inner < w.inner : v.plan.bands.length < w.plan.bands.length;
  };
  for (const v of wv(t, (w, M) => r(w, M).main)) {
    let w = 0, M = 0;
    for (const [A, P] of v.bands) {
      const G = r(A, P);
      w = Math.max(w, G.main), M += G.cross + u * Z.bandSlack;
    }
    const z = v.bands.length;
    M += u * (1 - Z.bandSlack) + (z - 1) * (2 * Z.gutterPad + Z.laneGap), w += d + 2 * Z.lanePad + 2 * Z.laneGap;
    const S = (A) => yi(v, t.rank.get(A) ?? 0);
    let R = 0, _ = 0;
    for (const A of g) {
      if (S(A.from) === S(A.to)) continue;
      R++;
      const P = m.get(A.from) ?? null;
      P !== null && P === (m.get(A.to) ?? null) && _++;
    }
    y.push({ plan: v, zoom: f(w, M), wraps: R, inner: _ });
  }
  return y.sort((v, w) => k(v, w) ? -1 : k(w, v) ? 1 : 0), y.filter((v) => v.zoom > b * Z.foldEstimateSlack).slice(0, Z.foldTry).map((v) => ({ plan: v.plan, zoom: v.zoom }));
}
function kv(e) {
  const t = [];
  for (const n of e.edges.values()) {
    const s = [];
    n.segments.forEach((o, i) => {
      i === 0 && s.push({ x: o[0].x, y: o[0].y }), s.push({ x: o[3].x, y: o[3].y });
    }), t.push(s);
  }
  return t;
}
function $v(e, t, n, s) {
  const o = (t.x - e.x) * (s.y - n.y) - (t.y - e.y) * (s.x - n.x);
  if (Math.abs(o) < 1e-9) return !1;
  const i = ((n.x - e.x) * (s.y - n.y) - (n.y - e.y) * (s.x - n.x)) / o, r = ((n.x - e.x) * (t.y - e.y) - (n.y - e.y) * (t.x - e.x)) / o;
  return i > 1e-6 && i < 1 - 1e-6 && r > 1e-6 && r < 1 - 1e-6;
}
function Mv(e) {
  const t = kv(e);
  let n = 0, s = 0;
  const o = (e.width + e.height) / 2, i = t.map((c) => {
    let h = 0, d = 1 / 0, u = 1 / 0, f = -1 / 0, p = -1 / 0;
    return c.forEach((m, g) => {
      g > 0 && (h += Math.hypot(m.x - c[g - 1].x, m.y - c[g - 1].y)), d = Math.min(d, m.x), u = Math.min(u, m.y), f = Math.max(f, m.x), p = Math.max(p, m.y);
    }), n += h, h > o && s++, { x0: d, y0: u, x1: f, y1: p };
  });
  let r = 0;
  for (let c = 0; c < t.length; c++)
    for (let h = c + 1; h < t.length; h++) {
      const d = i[c], u = i[h];
      if (d.x1 < u.x0 || u.x1 < d.x0 || d.y1 < u.y0 || u.y1 < d.y0) continue;
      const f = t[c], p = t[h];
      for (let m = 1; m < f.length; m++) {
        const g = f[m - 1], b = f[m], y = Math.min(g.x, b.x), k = Math.max(g.x, b.x), v = Math.min(g.y, b.y), w = Math.max(g.y, b.y);
        for (let M = 1; M < p.length; M++) {
          const z = p[M - 1], S = p[M];
          Math.max(z.x, S.x) < y || Math.min(z.x, S.x) > k || Math.max(z.y, S.y) < v || Math.min(z.y, S.y) > w || $v(g, b, z, S) && r++;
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
  return { length: n / Z.lineUnit, long: s, crossings: r, split: a, emptyFrame: l / (Z.lineUnit * Z.lineUnit) };
}
function Sv(e) {
  return e.length + Z.scoreLong * e.long + Z.scoreCrossing * e.crossings + Z.scoreSplit * e.split + Z.scoreEmptyFrame * e.emptyFrame;
}
function _v(e) {
  const t = e.aspect ?? 1.7777777777777777, n = e.readable ?? Z.readableDefault, s = (l) => xi(l.width, l.height, t), o = e.nodes.length > Z.foldTryNodes, i = e.groups.length === 0 ? ["global"] : o ? ["units"] : ["global", "units"], r = [], a = (l, c, h) => {
    const d = Mv(l);
    r.push({ layout: l, mode: c, bands: h, zoom: s(l), quality: d, score: Sv(d) });
  };
  for (const l of i) {
    const c = Zc(e, l), h = wi(e, c, { bands: [[0, c.maxRank]] });
    if (a(h.layout, l, [[0, c.maxRank]]), c.maxRank === 0) continue;
    const d = s(h.layout), u = xv(h, c, e), f = e.nodes.length <= Z.foldTryNodes ? u : u.slice(0, 1);
    for (const p of f)
      d >= n && p.zoom < d / Z.textMuchSmaller || a(wi(e, c, p.plan).layout, l, p.plan.bands);
  }
  return r;
}
function Ev(e, t) {
  const n = e.filter((s) => s.zoom >= t);
  if (n.length > 0) {
    const s = Math.max(...n.map((a) => a.zoom)), o = n.filter((a) => a.zoom >= s * Z.textMuchSmaller), i = Math.min(...o.map((a) => a.score));
    return o.filter((a) => a.score <= i * Z.scoreTie + Z.scoreTieAbs).slice().sort((a, l) => l.zoom - a.zoom || a.score - l.score)[0];
  }
  return e.slice().sort((s, o) => Math.abs(s.zoom - o.zoom) <= Math.max(s.zoom, o.zoom) * (1 - 1 / Z.foldTieClose) ? s.score - o.score : o.zoom - s.zoom)[0];
}
function Ov(e) {
  if (e.aspect === void 0) {
    const s = Zc(e);
    return wi(e, s, { bands: [[0, s.maxRank]] }).layout;
  }
  const t = e.readable ?? Z.readableDefault, n = _v(e);
  return (Ev(n, t) ?? n[0]).layout;
}
function zv(e) {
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
const gt = {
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
function ro(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set(), i = s?.[n];
  typeof i == "string" && o.add(i);
  for (const r of e.scene.steps) {
    const a = r.set?.[t]?.[n];
    typeof a == "string" && o.add(a);
  }
  return [...o];
}
function Tv(e, t) {
  const n = ro(e, t, "sublabel");
  return n.length > 0 && n.every(Cc) ? I.sublabelMono : I.sublabel;
}
function Wc(e, t, n) {
  return e * I.label.line + (t > 0 ? gt.subGap + t * n.line : 0);
}
function Rv(e, t, n) {
  const o = e.get(t)?.kind ?? "generic", i = zv(o), r = Tv(e, t), a = ro(e, t, "label"), l = ro(e, t, "sublabel");
  let c = 0, h = 1, d = 0;
  for (const z of a) {
    const S = te(z, I.label, gt.maxText, n);
    h = Math.max(h, S.length), c = Math.max(c, We(S, I.label, n));
  }
  for (const z of l) {
    const S = te(z, r, gt.maxText, n);
    d = Math.max(d, S.length), c = Math.max(c, We(S, r, n));
  }
  c = Math.ceil(c);
  const u = Wc(h, d, r), f = i !== "person", p = f ? gt.glyph + gt.glyphGap : 0;
  let m = gt.padX, g = gt.padX, b = gt.padY, y = gt.padY;
  i === "cylinder" ? (b = gt.capRy * 2 + 7, y = 9) : i === "pipe" ? (m = gt.pipeRx * 2 + 6, g = gt.pipeRx + 12) : i === "cloud" ? (m = 22, g = 22, b = 15, y = 15) : i === "page" ? g = gt.padX + 4 : i === "person" && (b = 8 + gt.figure + 6, y = 6, m = 8, g = 8);
  let k = m + p + c + g, v = b + u + y;
  i === "person" ? k = Math.max(k, 76) : k = Math.max(k, gt.minWidth), i !== "person" && (v = Math.max(v, gt.minHeight + (i === "cylinder" ? 8 : 0))), k = Math.ceil(k / 2) * 2, v = Math.ceil(v / 2) * 2;
  const w = p + c, M = i === "person" ? (k - c) / 2 : m + (k - m - g - w) / 2;
  return {
    id: t,
    shape: i,
    kind: o,
    width: k,
    height: v,
    glyph: f,
    textX: i === "person" ? k / 2 : M + p,
    textTop: b,
    textBottom: v - y,
    textWidth: c,
    centred: i === "person",
    subStyle: r
  };
}
function Av(e, t, n) {
  const s = ro(e, t, "label"), o = e.get(t)?.change !== null || e.scene.steps.some((c) => c.mark?.[t] !== void 0 && c.mark[t] !== "none"), i = e.scene.steps.some((c) => {
    const h = c.set?.[t]?.status;
    return typeof h == "string" && h !== "idle";
  });
  if (s.length === 0) return null;
  let r = 0, a = 1;
  for (const c of s) {
    const h = te(c, I.edgeLabel, Qe.maxText, n);
    a = Math.max(a, h.length), r = Math.max(r, We(h, I.edgeLabel, n));
  }
  const l = o ? Qe.markRoom : 0;
  return { width: Math.ceil(r) + l + 2, height: a * I.edgeLabel.line, textWidth: Math.ceil(r), markRoom: l, statusRoom: i ? Qe.statusRoom : 0 };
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
}, Ae = {
  length: 56,
  labelRoom: 24,
  pitchSide: 44,
  pitchEnd: 26,
  nameGap: 6,
  margin: 18,
  pitchPad: 8
}, Yt = {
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
}, Xt = {
  side: 15,
  base: 14,
  lobe: 0.58,
  bumpWidth: 42,
  bumpRadius: 0.62
}, Rn = 11, ba = 3, Ts = 6, qo = { mark: 24, badgeGap: 16, end: 8 }, va = 13, Kt = { height: 21, pad: 20, errorRoom: 12, dotWidth: 13, eventDot: 15, clear: 3, travel: 16 }, Gc = Math.min(I.label.size, I.edgeLabel.size, I.groupLabel.size, I.packet.size, I.frameTitle.size, I.stubName.size), Pv = ct.minText / Gc, ya = 1.25, ki = 16 / 9;
function wa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / ki) / Math.log(ya));
  return ki * ya ** Math.max(-8, Math.min(8, t));
}
const ls = I.stubName;
function sr(e, t, n) {
  const s = t === "error" ? Kt.errorRoom : 0;
  return e === null ? (t === "event" ? Kt.eventDot : Kt.dotWidth) + s : Math.ceil(n.width(e, I.packet)) + Kt.pad + s;
}
function Iv(e, t) {
  const n = /* @__PURE__ */ new Map();
  for (const s of e.scene.steps)
    for (const o of s.send ?? []) {
      const i = sr(o.label ?? null, o.tone, t);
      for (let r = 0; r + 1 < o.path.length; r++)
        for (const a of e.edgesJoining(o.path[r] ?? "", o.path[r + 1] ?? "")) {
          const l = e.level(e.get(a)?.level ?? null)?.direction !== "down", c = n.get(a) ?? { across: 0, along: 0, run: 0 }, h = (l ? i : Kt.height) + 2 * Kt.clear + Kt.travel;
          n.set(a, { across: Math.max(c.across, Kt.height / 2 + Kt.clear), along: Math.max(c.along, i / 2 + Kt.clear), run: Math.max(c.run, h) });
        }
    }
  return n;
}
function Rs(e, t, n) {
  const s = Math.min(1, Math.abs(e) / Math.max(1, t));
  return n * (1 - Math.sqrt(Math.max(0, 1 - s * s)));
}
function Cv(e, t) {
  const n = t - 2 * Xt.side, s = Math.max(2, Math.round(n / Xt.bumpWidth)), o = n / s;
  if (e < Xt.side || e > t - Xt.side) return Xt.base;
  const i = Math.min(s - 1, Math.floor((e - Xt.side) / o)), r = Xt.side + (i + 0.5) * o, a = o * Xt.bumpRadius, l = Xt.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function xa(e, t) {
  const n = t - Xt.base, s = n * Xt.lobe, o = (t + Xt.base) / 2, i = Math.sqrt(Math.max(0, s * s - (n / 2) ** 2)), r = e - o;
  return Math.abs(r) >= s ? Xt.side : Math.max(0, Xt.side + i - Math.sqrt(s * s - r * r));
}
function jv(e, t) {
  const n = e.width;
  switch (e.shape) {
    case "cylinder":
      return t ? void 0 : { near: (s, o) => Rs(s - o / 2, o / 2, gt.capRy), far: (s, o) => Rs(s - o / 2, o / 2, gt.capRy), centre: (s) => s / 2 };
    case "pipe":
      return t ? { near: (s, o) => Rs(s - o / 2, o / 2, gt.pipeRx), far: (s, o) => Rs(s - o / 2, o / 2, gt.pipeRx), centre: (s) => s / 2 } : void 0;
    case "person": {
      if (!t) return { near: () => Yt.headCy - Yt.headR - 1, far: () => 2, centre: (o) => o / 2 };
      const s = (o) => o < Yt.shoulderTop ? n / 2 - Yt.headR - 1 : o <= Yt.shoulderBottom ? n / 2 - Yt.shoulderHalf - 1 : Math.max(0, (n - e.textWidth) / 2 - 3);
      return { near: s, far: s, centre: () => (Yt.shoulderTop + Yt.shoulderBottom) / 2 };
    }
    case "cloud":
      return t ? { near: (s, o) => Math.max(0, xa(s, o) - 1), far: (s, o) => Math.max(0, xa(s, o) - 1), centre: (s) => (s + Xt.base) / 2 } : { near: (s) => Math.max(0, Cv(s, n) - 1), far: () => 0, centre: (s) => s / 2 };
    default:
      return;
  }
}
function Lv(e, t) {
  const n = e.width;
  return t ? () => [Yt.figureTop + Yt.portInset, Yt.shoulderBottom - Yt.portInset] : (s, o) => s === "near" ? [o / 2 - Yt.shoulderHalf + Yt.portInset, o / 2 + Yt.shoulderHalf - Yt.portInset] : [Math.max(0, (n - e.textWidth) / 2), Math.min(n, (n + e.textWidth) / 2)];
}
function Hc(e, t, n) {
  let s = 0;
  const o = /* @__PURE__ */ new Set();
  for (const i of e.scene.steps) {
    const r = i.set?.[t]?.badge;
    typeof r == "string" && o.add(r);
  }
  for (const i of o) s = Math.max(s, xe(i, n));
  return s;
}
function Nv(e, t, n, s) {
  const o = Hc(e, t.id, s), i = e.get(t.id)?.hasInside ?? !1;
  return t.shape === "person" ? { nearStart: 4, nearEnd: 4, farStart: 4, farEnd: 4 } : n ? { nearStart: Rn, nearEnd: Rn, farStart: o > 0 ? va : Ts, farEnd: i ? Rn : Ts } : { nearStart: Rn + ba, nearEnd: o > 0 ? Math.max(va, o - kn.overhang + ba) : Ts, farStart: Rn, farEnd: i ? Rn : Ts };
}
function Zv(e, t, n) {
  const s = e.get(t), o = /* @__PURE__ */ new Set([s?.label ?? ""]);
  let i = 0, r = s?.change !== null && s?.change !== void 0;
  for (const l of e.scene.steps) {
    const c = l.set?.[t];
    typeof c?.label == "string" && o.add(c.label), typeof c?.badge == "string" && (i = Math.max(i, xe(c.badge, n))), l.mark?.[t] !== void 0 && l.mark[t] !== "none" && (r = !0);
  }
  let a = 0;
  for (const l of o) a = Math.max(a, n.width(l, I.groupLabel));
  return Math.ceil(a + (r ? qo.mark : 0) + (i > 0 ? i + qo.badgeGap : 0) + qo.end);
}
function Bc(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Dv(e, t, n, s) {
  let o = 0;
  for (const i of Bc(e, t)) o = Math.max(o, n.width(i, s));
  return Math.ceil(o);
}
const ao = " › ";
function Fv(e, t) {
  const n = [
    ["left", Math.abs(e.x - t.x)],
    ["right", Math.abs(e.x - t.x - t.width)],
    ["top", Math.abs(e.y - t.y)],
    ["bottom", Math.abs(e.y - t.y - t.height)]
  ];
  return n.sort((s, o) => s[1] - o[1]), n[0][0];
}
function Wv(e, t, n) {
  const s = /* @__PURE__ */ new Map(), o = /* @__PURE__ */ new Map();
  for (const a of e.objects.values())
    if (a.type === "node" && s.set(a.id, Rv(e, a.id, t)), a.type === "edge") {
      const l = Av(e, a.id, t);
      l && o.set(a.id, l);
    }
  const i = Iv(e, t), r = /* @__PURE__ */ new Map();
  for (const [a, l] of e.levels) {
    const c = l.direction === "right", h = {
      direction: l.direction,
      aspect: n,
      readable: Pv,
      nodes: l.nodes.map((d) => {
        const u = s.get(d), f = e.get(d)?.group ?? null, p = { id: d, width: u?.width ?? gt.minWidth, height: u?.height ?? gt.minHeight, group: f !== null && l.groups.includes(f) ? f : null };
        if (!u) return p;
        const m = jv(u, c), g = u.shape === "person" ? Lv(u, c) : void 0;
        return { ...p, reserve: Nv(e, u, c, t), ...m ? { attach: m } : {}, ...g ? { span: g } : {} };
      }),
      edges: l.edges.map((d) => e.get(d)).filter((d) => d !== void 0 && d.ends !== null).map((d) => {
        const u = o.get(d.id), f = i.get(d.id);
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
      groups: l.groups.map((d) => ({ id: d, labelWidth: Zv(e, d, t) }))
    };
    r.set(a, h);
  }
  return { nodes: s, edgeLabels: o, inputs: r };
}
function Uc(e, t, n) {
  const { nodes: s, edgeLabels: o, inputs: i } = Wv(e, t, n), r = /* @__PURE__ */ new Map();
  for (const [m, g] of i) r.set(m, Ov(g));
  const a = r.get(gn(null));
  if (!a) throw new Error("The scene has no top level.");
  const l = /* @__PURE__ */ new Map(), c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), f = (m, g, b, y, k) => {
    l.set(m, { key: m, owner: g, layout: b, x: y, y: k });
    for (const [v, w] of b.nodes) c.set(v, { x: w.x + y, y: w.y + k, width: w.width, height: w.height });
    for (const [v, w] of b.groupParts) {
      const M = w.map((z) => ({ x: z.x + y, y: z.y + k, width: z.width, height: z.height }));
      u.set(v, M), c.set(v, ye(M));
    }
  };
  f(gn(null), null, a, 0, 0);
  const p = (m) => {
    const g = l.get(gn(m)), b = e.level(m);
    if (!(!g || !b))
      for (const y of b.nodes) {
        const k = r.get(gn(y)), v = g.layout.nodes.get(y), w = s.get(y);
        if (!k || !v || !w) continue;
        const M = { x: v.x + g.x, y: v.y + g.y, width: v.width, height: v.height }, S = e.ancestors(y).map((J) => e.get(J)?.label ?? J).join(ao), R = Math.max(1, ...Bc(e, y).map((J) => te(J, I.label, w.textWidth, t).length)), _ = Dt.title + (R - 1) * I.frameTitle.line, A = I.frameTitle.size / I.label.size, P = (S ? t.width(S + ao, I.frameTitle) : 0) + w.textWidth * A, G = Dt.padX + Dt.statusGap + Dt.textGap + P + Dt.markGap + Dt.markRoom + Hc(e, y, t) + Dt.badgeInset + Dt.endRoom, N = [];
        for (const J of b.edges) {
          const tt = e.get(J), E = g.layout.edges.get(J);
          if (!tt?.ends || !E || tt.ends[0] !== y && tt.ends[1] !== y) continue;
          const U = tt.ends[1] === y, nt = U ? tt.ends[0] : tt.ends[1], Q = U ? E.end : E.start, x = g.layout.nodes.get(nt), j = Fv(Q, v), W = j === "left" || j === "right" ? (x ? x.y + x.height / 2 : Q.y) * 1e3 + Q.y : (x ? x.x + x.width / 2 : Q.x) * 1e3 + Q.x;
          N.push({ edge: J, other: nt, side: j, incoming: U, order: W, label: o.get(J), nameWidth: Dv(e, nt, t, ls) });
        }
        const lt = /* @__PURE__ */ new Map();
        for (const J of N) lt.set(J.side, [...lt.get(J.side) ?? [], J]);
        for (const J of lt.values()) J.sort((tt, E) => tt.order - E.order || tt.edge.localeCompare(E.edge));
        const it = (J, tt) => tt === "left" || tt === "right" ? Math.max(Ae.pitchSide, (J.label?.height ?? 0) + Qe.labelGap + ls.line + Ae.pitchPad) : Math.max(J.nameWidth, 2 * ((J.label?.width ?? 0) + Qe.labelGap)) + Ae.pitchEnd, et = (J) => (lt.get(J) ?? []).reduce((tt, E) => tt + it(E, J), 0) + 2 * Ae.margin, rt = Math.max(k.width, G, Dt.minWidth, et("top"), et("bottom")), st = _ + Math.max(k.height, et("left"), et("right")), dt = { x: M.x + M.width / 2 - rt / 2, y: M.y + M.height / 2 - st / 2, width: rt, height: st }, X = dt.x + (rt - k.width) / 2, K = dt.y + _ + (st - _ - k.height) / 2, xt = [dt];
        for (const [J, tt] of lt) {
          const E = J === "left" || J === "right", U = tt.reduce((Q, x) => Q + it(x, J), 0);
          let nt = E ? dt.y + _ + (st - _) / 2 - U / 2 : dt.x + rt / 2 - U / 2;
          for (const Q of tt) {
            const x = it(Q, J), j = nt + x / 2;
            nt += x;
            const W = Q.label?.width ?? 0, D = Q.label?.height ?? 0, B = Math.max(Ae.length, E ? W + Ae.labelRoom : D + Ae.labelRoom), F = J === "right" || J === "bottom" ? 1 : -1, H = E ? { x: J === "right" ? dt.x + rt : dt.x, y: j } : { x: j, y: J === "bottom" ? dt.y + st : dt.y }, at = E ? { x: H.x + F * B, y: j } : { x: j, y: H.y + F * B }, ut = Q.incoming ? at : H, _t = Q.incoming ? H : at, It = { x: (ut.x + _t.x) / 2, y: (ut.y + _t.y) / 2 }, ae = _t.x - ut.x, Te = _t.y - ut.y, Gt = Math.hypot(ae, Te) || 1;
            let bt = null, qt = null;
            Q.label && (E ? (bt = { x: It.x - W / 2, y: It.y - Qe.labelGap - D, width: W, height: D }, qt = { ...bt, y: bt.y - Q.label.statusRoom }) : (bt = { x: It.x + Qe.labelGap, y: It.y - D / 2, width: W, height: D }, qt = { ...bt, x: bt.x + Q.label.statusRoom }));
            const pn = {
              segments: [[ut, { x: ut.x + ae / 3, y: ut.y + Te / 3 }, { x: ut.x + 2 * ae / 3, y: ut.y + 2 * Te / 3 }, _t]],
              mid: It,
              axis: E ? "horizontal" : "vertical",
              label: bt,
              labelAside: qt,
              start: ut,
              end: _t,
              endDirection: { x: ae / Gt, y: Te / Gt }
            }, He = ls.line;
            let Re, ce;
            if (E) {
              const zn = at.x + F * Ae.nameGap;
              Re = { x: zn, y: j - He / 2, anchor: J === "right" ? "start" : "end" }, ce = { x: J === "right" ? zn : zn - Q.nameWidth, y: j - He / 2, width: Q.nameWidth, height: He };
            } else {
              const zn = J === "bottom" ? at.y + Ae.nameGap : at.y - Ae.nameGap - He;
              Re = { x: j, y: zn, anchor: "middle" }, ce = { x: j - Q.nameWidth / 2, y: zn, width: Q.nameWidth, height: He };
            }
            const qn = ye([
              { x: Math.min(ut.x, _t.x), y: Math.min(ut.y, _t.y), width: Math.abs(ae), height: Math.abs(Te) },
              ce,
              ...qt ? [qt] : [],
              ...bt ? [bt] : []
            ]);
            xt.push(qn);
            const tu = { edge: Q.edge, owner: y, other: Q.other, side: J, route: pn, name: Re, nameRect: ce, bounds: qn };
            let ys = d.get(Q.edge);
            ys || (ys = /* @__PURE__ */ new Map(), d.set(Q.edge, ys)), ys.set(y, tu);
          }
        }
        h.set(y, { id: y, rect: dt, title: _, prefix: S, bounds: ye(xt) }), f(gn(y), y, k, X, K), p(y);
      }
  };
  return p(null), { aspect: n, levels: l, nodes: s, edgeLabels: o, rects: c, frames: h, parts: u, stubs: d, top: { x: 0, y: 0, width: a.width, height: a.height } };
}
const Gv = {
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
}, Hv = {
  sync: "sync (solid line)",
  async: "async (dashed line)",
  data: "data (dotted line)"
}, Xo = { node: 9, group: 12 }, Bv = 10;
function $i(e, t, n, s = 0) {
  const o = n.objects.get(t)?.label ?? null;
  if (o !== null) return o;
  const i = e.get(t)?.ends;
  return i && s < 2 ? `${$i(e, i[0], n, s + 1)} → ${$i(e, i[1], n, s + 1)}` : t;
}
function Uv(e) {
  return [...e.levels.values()].map((s, o) => ({ level: s, i: o })).sort((s, o) => s.level.depth - o.level.depth || s.i - o.i).map(({ level: s }) => [...s.groups, ...s.nodes, ...s.edges]);
}
function or(e, t) {
  const n = e.get(t), s = n?.node ?? n?.edge ?? n?.groupDef, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Vv(e, t, n, s) {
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
    a.push(c ? `It is open: the picture shows the ${vn(l.length, "node")} inside it.` : `It holds a smaller flow of ${vn(l.length, "node")}, drawn when it is opened.`);
  }
  return {
    type: "node",
    noun: Gv[o.kind],
    kind: o.kind,
    ...or(e, t),
    where: r,
    told: ["inside"],
    packets: s.moment.packets.filter((l) => l.path.includes(t)).map((l) => ({ label: l.label, tone: l.tone })),
    relations: i,
    sentences: a
  };
}
function qv(e, t, n, s) {
  const o = e.get(t);
  if (!o?.ends) return;
  const [i, r] = o.ends, a = o.style ?? "sync", l = [];
  n.drawn.has(i) && l.push({ role: "from", id: i, label: n.label(i) }), n.drawn.has(r) && l.push({ role: "to", id: r, label: n.label(r) });
  const c = [`from ${T(n.label(i))} to ${T(n.label(r))}`, Hv[a]];
  o.level !== null && n.drawn.has(o.level) && c.push(`inside ${T(n.label(o.level))}`);
  const h = se(s.lasting), d = [];
  return h !== null && xn(e, t, s.lasting) && d.push(`It is drawn as a short stub at the frame of ${T(n.label(h))}, because its other end is outside that frame.`), {
    type: "edge",
    noun: "Edge",
    ...or(e, t),
    extra: { style: a, from: i, to: r },
    where: c,
    told: ["from", "to"],
    packets: s.moment.packets.filter((u) => u.hops.some((f) => f.edge === t)).map((u) => ({ label: u.label, tone: u.tone })),
    relations: l,
    sentences: d
  };
}
function Xv(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (e.level(s.level)?.nodes ?? []).filter((r) => e.get(r)?.group === t && n.drawn.has(r)), i = [];
  return s.level !== null && n.drawn.has(s.level) && i.push(`inside ${T(n.label(s.level))}`), {
    type: "group",
    noun: "Group",
    ...or(e, t),
    where: i,
    relations: o.map((r) => ({ role: "contains", id: r, label: n.label(r) }))
  };
}
function ka(e, t) {
  const n = Object.create(e);
  return n.state = (s) => t.get(s) ?? e.state(s), n;
}
class Yv {
  constructor(t) {
    this.engine = t;
  }
  engine;
  cache = /* @__PURE__ */ new Map();
  lasting(t) {
    const n = zc(this.engine.model, t);
    return { open: t, openPath: n, openNodes: new Set(n) };
  }
  viewed(t, n) {
    const s = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, t)));
    if (se(s.lasting) === n) return s;
    const o = `${String(s.index)}|${n ?? ""}`;
    let i = this.cache.get(o);
    return i || (i = Xb(this.engine.model.index, this.engine.machine.hooks, s, this.lasting(n)), this.cache.set(o, i)), i;
  }
  frame(t, n, s, o, i) {
    const r = this.engine.model, a = this.engine.machine, l = this.viewed(t, i.to), c = t < 0 ? bi(r, ka(a, /* @__PURE__ */ new Map([[-1, l]])), -1, 0, o, !1) : Pc(r, ka(a, /* @__PURE__ */ new Map([[t - 1, this.viewed(t - 1, i.to)], [t, l]])), t, n, s, o), h = o === "reduced" ? 1 : mt(i.p), d = i.from !== i.to && h < 1, u = d ? this.viewed(t, i.from) : l, f = d ? 1 - mt(2 * h) : 0, p = d ? mt(2 * h - 1) : 1;
    if (d) {
      for (const [g, b] of c.objects) {
        const y = u.drawn.has(g), k = l.drawn.has(g);
        y !== k && c.objects.set(g, { ...b, visible: k ? p * b.visible : f, entering: k ? "appear" : "disappear" });
      }
      for (const g of c.open.keys()) {
        const b = u.lasting.openNodes.has(g), y = l.lasting.openNodes.has(g);
        b !== y && c.open.set(g, y ? be(mt(2 * h)) : 1 - be(mt(2 * h - 1)));
      }
      c.forms = er(r, u.lasting, l.lasting, f, p);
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
function Kv(e) {
  const t = e.model, n = new Yv(e), s = Uv(t);
  return {
    state: (o) => e.state(o),
    order: (o) => s.flatMap((i) => i.filter((r) => o.has(r))),
    label: (o, i) => $i(t, o, i),
    facts: (o, i) => {
      const r = i.state;
      switch (t.get(o)?.type) {
        case "node":
          return Vv(t, o, i, r);
        case "edge":
          return qv(t, o, i, r);
        case "group":
          return Xv(t, o, i);
        default:
          return;
      }
    },
    drill: {
      openable: (o) => t.get(o)?.hasInside === !0,
      holders: (o) => t.ancestors(o),
      open: (o) => se(e.state(o).lasting),
      drawn: (o, i) => n.viewed(o, i).drawn,
      frame: (o, i, r, a, l) => n.frame(o, i, r, a, l)
    }
  };
}
function Vc(e, t) {
  return t.frame?.viewState ?? e.state(Math.max(-1, Math.min(e.stepCount - 1, t.step)));
}
function Jv(e, t, n) {
  return n <= 0 ? e : n >= 1 ? t : { x: Rt(e.x, t.x, n), y: Rt(e.y, t.y, n), width: Rt(e.width, t.width, n), height: Rt(e.height, t.height, n) };
}
function $a(e, t, n, s) {
  const o = t.label && t.labelAside ? n === "idle" ? t.label : t.labelAside : null;
  return { id: e, form: "line", points: Ac(t.segments, Bv), areas: [...o ? [o] : [], ...s] };
}
function Qv(e, t, n) {
  const s = e.model, o = Vc(e, n), i = o.lasting, r = se(i), a = o.drawn, l = [];
  for (const [c, h] of s.levels) {
    const d = t.levels.get(c);
    for (const p of h.groups) {
      if (!a.has(p)) continue;
      const m = t.rects.get(p);
      for (const g of t.parts.get(p) ?? (m ? [m] : [])) l.push({ id: p, form: "body", rect: g, radius: Xo.group });
    }
    const u = [];
    for (const p of h.edges) {
      if (!a.has(p)) continue;
      const m = o.objects.get(p)?.status ?? "idle";
      if (r !== null && xn(s, p, i)) {
        const b = t.stubs.get(p)?.get(r);
        b && u.push($a(p, b.route, m, [b.nameRect]));
        continue;
      }
      const g = d?.layout.edges.get(p);
      g && d && l.push($a(p, Nc(g, d.x, d.y), m, []));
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
      const b = mt(n.frame?.open.get(p) ?? (p === r ? 1 : 0));
      f.push({ id: p, form: "body", rect: Jv(m, g.rect, b), radius: Rt(Xo.node, Dt.radius, b) });
    }
    l.push(...f, ...u);
  }
  return l;
}
function ty(e, t, n) {
  const s = se(Vc(e, n).lasting);
  if (s === null) return null;
  const o = t.frames.get(s);
  return !o || (n.frame?.open.get(s) ?? 1) < 1 ? null : { x: o.rect.x, y: o.rect.y + o.title / 2 };
}
function lo(e, t, n) {
  const s = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  return s <= 0 ? 0 : n - Math.sqrt(Math.max(0, n * n - Math.min(s, n) ** 2));
}
function qc(e, t, n, s) {
  const o = e < n ? n - e : e > t - n ? e - (t - n) : 0;
  if (o <= 0) return 0;
  const i = Math.min(1, o / Math.max(1e-6, n));
  return s * (1 - Math.sqrt(Math.max(0, 1 - i * i)));
}
function Xc(e, t) {
  const n = e - 2 * t.side, s = Math.max(2, Math.round(n / t.bumpWidth));
  return { bumps: s, bw: n / s };
}
function ey(e, t, n) {
  const { bumps: s, bw: o } = Xc(t, n);
  if (e <= n.side || e >= t - n.side) return n.base;
  const i = Math.min(s - 1, Math.floor((e - n.side) / o)), r = n.side + (i + 0.5) * o, a = o * n.bumpRadius, l = n.base + Math.sqrt(Math.max(0, a * a - (o / 2) ** 2));
  return Math.max(0, l - Math.sqrt(Math.max(0, a * a - (e - r) ** 2)));
}
function Yc(e, t, n) {
  const s = Math.min(1, Math.abs(e - t / 2) / Math.max(1e-6, t / 2));
  return n * Math.sqrt(Math.max(0, 1 - s * s));
}
function ny(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return o.capRy + Yc(t, n, o.capRy);
    case "pipe":
      return qc(t, n, o.pipeRx, s / 2);
    case "cloud":
      return ey(t, n, o.cloud);
    case "page":
      return Math.max(t < 4 ? lo(t, n, 4) : 0, t - (n - o.fold));
    case "person":
      return 0;
    default:
      return lo(t, n, o.radius);
  }
}
function sy(e, t) {
  const { width: n, height: s, spec: o } = e;
  switch (e.shape) {
    case "cylinder":
      return s - o.capRy + Yc(t, n, o.capRy);
    case "pipe":
      return s - qc(t, n, o.pipeRx, s / 2);
    case "cloud":
      return s;
    case "page":
      return s - lo(t, n, 4);
    case "person":
      return s;
    default:
      return s - lo(t, n, o.radius);
  }
}
function oy(e, t, n) {
  const s = [t, n], o = e.width;
  if (e.shape === "cylinder" && o / 2 > t && o / 2 < n && s.push(o / 2), e.shape === "cloud") {
    const i = e.spec.cloud, { bumps: r, bw: a } = Xc(o, i);
    for (let l = 0; l <= r; l++) {
      const c = i.side + l * a;
      c > t && c < n && s.push(c);
    }
  }
  return s;
}
function iy(e, t, n) {
  const s = oy(e, Math.min(t, n), Math.max(t, n));
  return { top: Math.max(...s.map((o) => ny(e, o))), bottom: Math.min(...s.map((o) => sy(e, o))) };
}
function Kc(e, t, n, s, o = -1 / 0) {
  const i = iy(e, t, n);
  return Math.max(o, (i.top + i.bottom - s) / 2);
}
const Jc = { radius: 9, capRy: gt.capRy, pipeRx: gt.pipeRx, fold: gt.fold, cloud: Xt };
function ry(e, t, n) {
  return { shape: e.shape, width: t, height: n, spec: Jc };
}
function ay(e, t, n, s) {
  const o = (t - e.width) / 2;
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - s) / 2;
  const i = e.glyph ? gt.glyph + gt.glyphGap : 0, r = o + e.textX - i;
  return Kc(ry(e, t, n), r, r + i + e.textWidth, s);
}
const Se = { padX: 14, top: 8, height: 28, markGap: 13, badgeInset: 18, markScale: 0.9 }, Qc = Jc.radius, Ma = 12, th = 9, Sa = { probe: 6 }, tn = { node: 6, label: 3, glyph: th }, _a = { node: 10, edge: 6 }, Jn = { body: 0.24, person: 0.4, labelPad: 2, reach: 600 }, Ue = 1e5;
function ly(e, t, n) {
  const s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = gt.capRy;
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
      const o = gt.pipeRx;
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
      const o = Yt, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = Xt, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${$(o.side)} ${$(n)}H${$(t - o.side)}A${$(i)} ${$(i)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const d = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(d)} ${$(o.base)}`;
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
      const o = gt.fold;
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
      return { body: Vt(0, 0, t, n, Qc), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", open: { x: t, y: n }, ring: s };
  }
}
function cy(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
class hy {
  constructor(t, n, s, o, i, r, a, l) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.frame = a, this.paths = ly(i, o.width, o.height), this.dx = (o.width - i.width) / 2, this.dy = i.shape === "person" ? 0 : (o.height - i.height) / 2, this.local = a ? { x: a.rect.x - o.x, y: a.rect.y - o.y, width: a.rect.width, height: a.rect.height } : null, this.root = O(t, "g", { class: `rv-node rv-kind-${i.kind}`, "data-id": s, transform: Jt(o.x, o.y) }, n);
    const c = O(t, "g", {}, this.root);
    this.rings = new Ge(t, c), this.fill = O(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.light = O(t, "path", { class: "rv-pass", d: this.paths.body, opacity: 0 }, this.root), a && (this.openFill = O(t, "path", { class: "rv-open-body" }, this.root)), this.hatch = O(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: l }, this.root), this.paths.detail && (this.detail = O(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root));
    for (let d = 0; d < 2; d++)
      this.outlines.push({
        closed: O(t, "path", { class: "rv-outline", d: this.paths.body }, this.root),
        open: a ? O(t, "path", { class: "rv-outline" }, this.root) : null,
        mark: void 0
      });
    a && (this.rule = O(t, "line", { class: "rv-frame-rule" }, this.root)), i.glyph && (this.kind = Lc(t, i.kind), this.root.appendChild(this.kind)), this.labelGroup = O(t, "g", {}, this.root), this.labels = [0, 1].map(() => new Qt(t, this.labelGroup, "rv-label", I.label, r.measure)), a && (this.prefix = new Qt(t, this.root, "rv-frame-prefix", I.frameTitle, r.measure)), this.subGroup = O(t, "g", {}, this.root);
    const h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Qt(t, this.subGroup, h, i.subStyle, r.measure)), a && (this.open = Qb(t), this.root.appendChild(this.open), C(this.open, "transform", Jt(this.paths.open.x, this.paths.open.y))), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] })), a && (this.openMark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] }))), this.status = new we(t, this.root, dn, (d, u) => u === "idle" ? null : Co(d, u)), this.badge = new Vn(t, this.root, r);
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
    return o === void 0 && (o = te(t, n ? this.box.subStyle : I.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  textTop(t, n) {
    const s = Wc(this.lines(t, !1), this.lines(n, !0), this.box.subStyle);
    return this.box.centred ? this.dy + this.box.textTop + (this.box.textBottom - this.box.textTop - s) / 2 : ay(this.box, this.rect.width, this.rect.height, s);
  }
  morphRect(t) {
    const n = this.local;
    return !n || t <= 0 ? { x: 0, y: 0, width: this.rect.width, height: this.rect.height } : { x: Rt(0, n.x, t), y: Rt(0, n.y, t), width: Rt(this.rect.width, n.width, t), height: Rt(this.rect.height, n.height, t) };
  }
  draw(t, n, s, o, i) {
    const r = ke(t), a = t.visible * r;
    if (q(this.root, a), a <= 0) return;
    const l = this.local ? mt(n) : 0, c = this.box.shape === "person" ? Jn.person : Jn.body;
    q(this.light, mt(i * (1 - l) * c / Math.max(r, 1e-3)));
    const h = this.box, d = ie(t.status, "off"), u = ie(t.status, "error"), f = ie(t.mark, "removed"), p = this.morphRect(l), m = Vt(p.x, p.y, p.width, p.height, Rt(Qc, Dt.radius, l));
    if (this.openFill) {
      C(this.openFill, "d", m);
      for (const K of this.outlines) K.open && C(K.open, "d", m);
    }
    const g = l > 0 ? 1 : 0;
    q(this.fill, (1 - d) * (1 - g)), this.openFill && q(this.openFill, g), C(this.hatch, "d", l > 0.5 ? m : this.paths.body), q(this.hatch, u), this.detail && q(this.detail, 1 - l), jt(t.mark).forEach(([K, xt], J) => {
      const tt = this.outlines[J];
      if (tt) {
        if (tt.mark !== K) {
          tt.mark = K;
          const E = `rv-outline${K ? ` rv-m-${K}` : ""}`;
          C(tt.closed, "class", E), tt.open && C(tt.open, "class", E);
        }
        q(tt.closed, xt * (tt.open ? 1 - g : 1)), tt.open && q(tt.open, xt * g);
      }
    });
    const b = h.centred ? "middle" : "start";
    jt(t.label).forEach(([K, xt], J) => {
      const tt = this.labels[J];
      tt && (tt.set(K, { x: 0, y: 0, anchor: b, width: h.textWidth, line: I.label.line }), tt.opacity(xt), tt.strike(f), tt.fill(d > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(d * 100)}%, var(--rv-text))` : null));
    });
    const y = this.textTop(t.label.to, t.sublabel.to), k = h.textX + this.dx;
    let v = k, w = y, M = 1;
    const z = I.frameTitle.size / I.label.size, S = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * z, R = this.local, _ = R ? R.y + Dt.title / 2 : 0, A = R ? R.x + Dt.padX + Dt.statusGap + Dt.textGap : 0, P = o ? `${o}${ao}` : "", G = P ? this.env.measure.width(P, I.frameTitle) : 0;
    if (R && this.frame) {
      const K = Math.max(1, this.lines(t.label.to, !1)), xt = A + G + (h.centred ? S / 2 : 0), J = R.y + (this.frame.title - K * I.label.line * z) / 2;
      v = Rt(k, xt, l), w = Rt(y, J, l), M = Rt(1, z, l);
    }
    C(this.labelGroup, "transform", Jt(v, w, M)), this.kind && (C(this.kind, "transform", Jt(k - gt.glyph - gt.glyphGap, y + I.label.line / 2 - gt.glyph / 2)), q(this.kind, 1 - l));
    const N = y + (t.label.to === null ? 0 : this.lines(t.label.to, !1) * I.label.line + gt.subGap);
    jt(t.sublabel).forEach(([K, xt], J) => {
      const tt = this.subs[J];
      tt && (tt.set(K, { x: k, y: N, anchor: b, width: h.textWidth, line: h.subStyle.line }), tt.opacity(xt * (1 - l)));
    });
    const lt = mt(2 * l - 1);
    if (this.prefix && R && (this.prefix.set(P || null, { x: p.x + (A - R.x), y: p.y + (Dt.title - I.frameTitle.line) / 2, anchor: "start", width: 1e5, line: I.frameTitle.line }), this.prefix.opacity(lt)), this.rule && this.frame) {
      const K = p.y + this.frame.title;
      C(this.rule, "x1", p.x), C(this.rule, "x2", p.x + p.width), C(this.rule, "y1", K), C(this.rule, "y2", K), q(this.rule, lt);
    }
    const it = this.paths;
    this.open && q(this.open, 1 - l);
    const et = R ? { x: R.x + Dt.padX + th - 1, y: _ } : it.status;
    this.status.draw(t.status, { x: Rt(it.status.x, et.x, l), y: Rt(it.status.y, et.y, l), scale: 1 }, s);
    const rt = Math.max(0, ...this.labels[1]?.lineWidths() ?? [0]) * M, st = h.centred ? v + rt / 2 : v + rt, dt = mt(2 * l - 1);
    l > 0 && this.openMark ? (this.mark.draw(t.mark, { x: it.mark.x, y: it.mark.y, scale: 1 }, 0), q(this.mark.group, mt(1 - 2 * l)), this.openMark.draw(t.mark, { x: st + Dt.markGap, y: w + I.label.line * M / 2, scale: 1 }, 0), q(this.openMark.group, dt)) : (this.mark.draw(t.mark, { x: it.mark.x, y: it.mark.y, scale: 1 }, 0), q(this.mark.group, 1), this.openMark && q(this.openMark.group, 0));
    const X = R ? { x: R.x + R.width - Dt.badgeInset, y: _ } : it.badge;
    this.badge.draw(t.badge, { x: Rt(it.badge.x, X.x, l), y: Rt(it.badge.y, X.y, l), scale: 1, align: l > 0.5 ? "end" : it.badgeAlign }), this.rings.draw(t.pulses, (K) => l > 0 ? { d: Vt(p.x - K, p.y - K, p.width + 2 * K, p.height + 2 * K, Dt.radius + K) } : cy(it, K));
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
      for (const s of this.hideRects()) O(t, "rect", { ...s, fill: "black" }, n);
      return;
    }
    O(t, "path", { d: this.paths.body, transform: Jt(this.rect.x, this.rect.y), fill: "black" }, n);
  }
  room(t, n) {
    const s = this.hideRects(), o = (a) => s.some((l) => a.x >= l.x - 0.5 && a.x <= l.x + l.width + 0.5 && a.y >= l.y - 0.5 && a.y <= l.y + l.height + 0.5), i = (a) => ({ x: t.x + n.x * a, y: t.y + n.y * a });
    let r = 0;
    for (; r < Jn.labelPad * 4 && !o(i(r)); ) r += 1;
    for (; r < Jn.reach && o(i(r + 1)); ) r += 1;
    return r;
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
class uy {
  constructor(t, n, s, o, i) {
    this.id = s, this.rects = o, this.root = O(t, "g", { class: "rv-group", "data-id": s }, n), this.parts = o.map((r) => {
      const a = new Ge(t, O(t, "g", {}, this.root)), l = { x: r.x, y: r.y, width: r.width, height: r.height, rx: Ma };
      O(t, "rect", { ...l, class: "rv-group-frame rv-group-fill" }, this.root);
      const c = [0, 1].map(() => ({ el: O(t, "rect", { ...l, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), h = [0, 1].map(() => new Qt(t, this.root, "rv-group-label", I.groupLabel, i.measure));
      return { rect: r, outlines: c, labels: h, rings: a };
    }), this.mark = new we(t, this.root, Fe, (r, a) => ({ element: ln(r, a), dots: [] })), this.badge = new Vn(t, this.root, i);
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
    const s = ie(t.mark, "removed");
    for (const r of this.parts) {
      jt(t.mark).forEach(([l, c], h) => {
        const d = r.outlines[h];
        d && (d.mark !== l && (d.mark = l, C(d.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), q(d.el, c));
      }), jt(t.label).forEach(([l, c], h) => {
        const d = r.labels[h];
        d && (d.set(l, { x: r.rect.x + Se.padX, y: r.rect.y + Se.top, anchor: "start", width: Math.max(60, r.rect.width - 2 * Se.padX), line: I.groupLabel.line }), d.opacity(c), d.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
      });
      const a = r.rect;
      r.rings.draw(t.pulses, (l) => ({ d: Vt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, Ma + l) }));
    }
    const o = this.rect, i = o.y + Se.top + I.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + Se.padX + this.titleWidth + Se.markGap, y: i, scale: Se.markScale }, 0), this.badge.draw(t.badge, { x: o.x + o.width - Se.badgeInset, y: i, scale: 1, align: "end" });
  }
}
class dy {
  constructor(t, n, s, o, i, r) {
    this.stub = s, this.line = new nr(t, n, s.edge, s.route, o, i, r, "rv-edge rv-stub"), this.name = new Qt(t, this.line.extra, "rv-stub-name", ls, r.measure);
  }
  stub;
  line;
  name;
  draw(t, n, s) {
    this.line.draw(t, 0, n), !(n * t.visible <= 0) && this.name.set(s, { x: this.stub.name.x, y: this.stub.name.y, anchor: this.stub.name.anchor, width: 1e5, line: ls.line });
  }
}
class fy {
  constructor(t, n, s) {
    this.env = s, this.holder = O(t, "g", {}, n), this.root = O(t, "g", { class: "rv-packet" }, this.holder), this.halo = O(t, "path", { class: "rv-packet-halo" }, this.root), this.shape = O(t, "path", { class: "rv-packet-shape" }, this.root), this.cross = O(t, "path", { class: "rv-packet-cross" }, this.root), this.text = O(t, "text", { "text-anchor": "middle", y: gs(I.packet.size) }, this.root);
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
    const i = this.holder.ownerDocument;
    this.mask?.remove();
    const r = O(i, "mask", { id: s, maskUnits: "userSpaceOnUse", x: -Ue, y: -Ue, width: 2 * Ue, height: 2 * Ue }, n);
    O(i, "rect", { x: -Ue, y: -Ue, width: 2 * Ue, height: 2 * Ue, fill: "white" }, r);
    for (const a of o) a.maskInto(i, r);
    this.mask = r, C(this.holder, "mask", `url(#${s})`);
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
    const s = t === "error" ? Kt.errorRoom : 0, o = Kt.height, i = sr(n, t, this.env.measure);
    this.width = i;
    const r = i / 2, a = Kt.dotWidth / 2;
    let l;
    if (t === "event") {
      const c = n === null ? r : 7;
      l = n === null ? `M0 ${-r}L${r} 0 0 ${r}${-r} 0Z` : `M${-r} 0L${-r + c} ${-o / 2}H${r - c}L${r} 0L${r - c} ${o / 2}H${-r + c}Z`;
    } else {
      const c = n === null ? Math.min(r, a) : o / 2;
      l = Vt(-r, -(n === null ? a : o / 2), i, n === null ? 2 * a : o, c);
    }
    if (C(this.shape, "d", l), C(this.halo, "d", l), C(this.text, "x", s / 2), this.text.textContent = n ?? "", t === "error") {
      const c = -r + 9;
      C(this.cross, "d", `M${$(c - 2.6)} -2.6L${$(c + 2.6)} 2.6M${$(c + 2.6)} -2.6L${$(c - 2.6)} 2.6`), q(this.cross, 1);
    } else q(this.cross, 0);
  }
}
class py {
  constructor(t, n, s, o) {
    this.owner = s, this.index = o, this.root = O(t, "g", { class: "rv-level" }, n), this.groups = O(t, "g", {}, this.root), this.edges = O(t, "g", {}, this.root), this.nodes = O(t, "g", {}, this.root), this.frames = O(t, "g", {}, this.root), this.stubs = O(t, "g", {}, this.root), this.packets = O(t, "g", {}, this.root);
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
function As(e) {
  return Number(e.slice(e.indexOf(":") + 1));
}
class my {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = wa(n.aspect), this.layout = Uc(t.model, n.measure, this.aspect), this.element = O(s, "g", { class: "rv-scene rv-flow" });
    const o = O(s, "defs", {}, this.element);
    this.defs = o;
    const i = `${n.idPrefix}-hatch`;
    this.pattern = O(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), O(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = O(s, "g", { class: "rv-world" }, this.element), this.content = O(s, "g", { class: "rv-content" }, this.world), this.buildLevel(null, `url(#${i})`);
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
    const o = this.env.document, i = new py(o, this.content, t, this.levels.size);
    this.levels.set(t, i);
    const r = this.layout.levels.get(t === null ? "" : t);
    for (const l of s.groups) {
      const c = this.layout.rects.get(l), h = this.layout.parts.get(l) ?? (c ? [c] : []);
      h.length > 0 && this.groups.set(l, new uy(o, i.groups, l, h, this.env));
    }
    for (const l of s.edges) {
      const c = r?.layout.edges.get(l), h = this.model.get(l);
      if (!c || !h || !r) continue;
      const d = h.style ?? "sync", u = this.layout.edgeLabels.get(l);
      this.edges.set(l, new nr(o, i.edges, l, Nc(c, r.x, r.y), d, u, this.env));
      const f = this.layout.stubs.get(l);
      if (f) {
        const p = /* @__PURE__ */ new Map();
        for (const [m, g] of f) p.set(m, new dy(o, i.stubs, g, d, u, this.env));
        this.stubs.set(l, p);
      }
    }
    const a = [];
    for (const l of s.nodes) {
      const c = this.layout.rects.get(l), h = this.layout.nodes.get(l);
      if (!c || !h) continue;
      const d = this.layout.frames.get(l) ?? null;
      this.nodes.set(l, new hy(o, d ? i.frames : i.nodes, l, c, h, this.env, d, n)), d && a.push(l);
    }
    for (const l of a) this.buildLevel(l, n);
  }
  fits(t) {
    return wa(t) === this.aspect;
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
      return a ? At(a, _a.node) : void 0;
    }
    if (s.type === "group") return this.layout.rects.get(t);
    if (o !== null && xn(this.model, t, n.lasting)) return this.stubs.get(t)?.get(o)?.stub.bounds;
    const i = this.edges.get(t);
    if (!i) return;
    const r = i.labelRect(n.objects.get(t)?.status);
    return At(ye([...i.geometry.samples.map((a) => ({ x: a.x, y: a.y, width: 0, height: 0 })), ...r ? [r] : []]), _a.edge);
  }
  bounds(t, n) {
    const s = n.frame?.viewState ?? this.state(n.step);
    if (t.kind === "all") {
      const r = se(s.lasting);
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
    return o.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: ye(o), scale: 1 };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = n.frame?.viewState ?? this.state(n.step), i = se(o.lasting);
    if (s.type === "edge") {
      if (i !== null && xn(this.model, t, o.lasting)) {
        const h = this.stubs.get(t)?.get(i);
        if (!h) return;
        const d = h.line.labelRect(o.objects.get(t)?.status), u = h.stub.route.mid;
        return d ?? { x: u.x - 5, y: u.y - 5, width: 10, height: 10 };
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
    const s = this.state(t), o = se(s.lasting), i = [], r = [];
    for (const [l, c] of this.nodes) {
      if (!s.drawn.has(l)) continue;
      const h = s.objects.get(l);
      if (l === o && c.frame) {
        i.push({ x: c.frame.rect.x, y: c.frame.rect.y, width: c.frame.rect.width, height: c.frame.title });
        continue;
      }
      i.push(At(c.rect, tn.node));
      const d = c.badgeRect(h?.badge ?? null);
      d && i.push(At(d, 2)), i.push(...c.cornerRects());
    }
    for (const [l, c] of this.groups)
      s.drawn.has(l) && i.push(...c.titleRects());
    for (const [l, c] of this.edges) {
      if (!s.drawn.has(l)) continue;
      const h = s.objects.get(l)?.status;
      if (o !== null && xn(this.model, l, s.lasting)) {
        const u = this.stubs.get(l)?.get(o);
        if (!u) continue;
        const f = u.line.labelRect(h);
        f && i.push(At(f, tn.label)), i.push(At(u.stub.nameRect, tn.label)), r.push(u.line.geometry.samples);
        continue;
      }
      const d = c.labelRect(h);
      d && i.push(At(d, tn.label)), r.push(c.geometry.samples.filter((u, f, p) => f % 4 === 0 || f === p.length - 1));
    }
    for (const l of s.moment.packets) {
      const c = sr(l.label, l.tone, this.env.measure), h = this.trackFor(t, `packet:${String(l.index)}`, l.hops, c);
      if (h)
        for (const d of h.hops) {
          const u = Math.max(8, c / 2);
          for (let f = d.lo; f <= d.hi + 0.01; f += u) {
            const p = d.line.at(d.line.length > 0 ? f / d.line.length : 0).point;
            i.push({ x: p.x - c / 2, y: p.y - Kt.height / 2, width: c, height: Kt.height });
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
    const l = Kt.height;
    for (const f of s) {
      const p = f.edge === null ? void 0 : this.edges.get(f.edge);
      if (!p)
        return this.tracks.set(i, null), null;
      const m = f.forward ? p.geometry.samples : [...p.geometry.samples].reverse(), g = new ms(m), b = g.length, y = (M, z) => {
        const S = g.at(M / Math.max(1, b)).point, R = g.at(z / Math.max(1, b)).point, _ = Math.hypot(R.x - S.x, R.y - S.y) || 1;
        return { x: (R.x - S.x) / _, y: (R.y - S.y) / _ };
      }, k = (M) => Math.abs(M.x) * (o / 2) + Math.abs(M.y) * (l / 2) + Kt.clear;
      let v = k(y(0, Math.min(b, Sa.probe))), w = b - k(y(b, Math.max(0, b - Sa.probe)));
      w < v && (v = b / 2, w = b / 2), r.push({ line: g, lo: v, hi: w, start: a }), a += w - v;
    }
    const c = s.length > 0 ? [s[0]?.from ?? "", ...s.map((f) => f.to)] : [], h = [];
    for (const f of new Set(c)) {
      const p = this.nodes.get(f);
      p && h.push(p);
    }
    const d = Ub({
      path: c,
      lines: r.map((f) => f.line.points),
      width: o,
      height: l,
      room: (f, p, m) => this.nodes.get(f)?.room(p, m) ?? 0
    }), u = { hops: r, total: a, width: o, passage: d, nodes: h };
    return this.tracks.set(i, u), u;
  }
  placePacket(t, n) {
    const s = t.hops[t.hops.length - 1];
    if (!s) return null;
    if (n.still || !t.passage) {
      const i = s.hi;
      return { point: s.line.at(s.line.length > 0 ? i / s.line.length : 0).point, opacity: n.opacity, lights: /* @__PURE__ */ new Map() };
    }
    const o = qb(t.passage, n.fraction, n.lead, n.tail);
    return { point: o.point, opacity: o.opacity * n.opacity, lights: o.lights };
  }
  prefixOf(t, n) {
    return this.model.ancestors(t).map((s) => n.objects.get(s)?.label.to ?? this.model.get(s)?.label ?? s).join(ao);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
        for (const [d, u] of h) {
          const f = u.stub.other;
          u.draw(l, c?.stubs.get(d) ?? 0, t.objects.get(f)?.label.to ?? this.model.get(f)?.label ?? f);
        }
    }
    const s = /* @__PURE__ */ new Map(), o = [], i = /* @__PURE__ */ new Set();
    for (const r of [...t.packets, ...t.landings]) {
      const a = this.levels.get(r.level);
      if (!a) continue;
      let l = a.packetViews.get(r.key);
      if (!l) {
        l = new fy(this.env.document, a.packets, this.env);
        const d = As(r.key), u = [...a.packetViews].filter(([f]) => As(f) > d).sort((f, p) => As(f[0]) - As(p[0]))[0];
        u && a.packets.insertBefore(l.holder, u[1].holder), a.packetViews.set(r.key, l);
      }
      l.setup(r.tone, r.label);
      const c = this.trackFor(t.step, r.key, r.hops, l.width), h = c ? this.placePacket(c, r) : null;
      if (!(!c || !h)) {
        for (const [d, u] of h.lights) s.set(d, Math.max(s.get(d) ?? 0, u));
        h.opacity <= 0 || (r.still ? l.clearMask() : l.hideIn(`${String(t.step)}|${r.key}`, this.defs, `${this.env.idPrefix}-pass-${String(a.index)}-${r.key.replace(/[^\w-]/g, "-")}`, c.nodes), o.push({ view: l, point: h.point, opacity: h.opacity }));
      }
    }
    for (const [r, a] of this.nodes) {
      const l = t.objects.get(r);
      l && a.draw(l, t.open.get(r) ?? 0, t.busyPhase, a.frame ? this.prefixOf(r, t) : "", s.get(r) ?? 0);
    }
    for (const [r, a] of this.levels)
      r !== null && C(a.root, "visibility", (t.open.get(r) ?? 0) > 0 ? null : "hidden");
    for (const { view: r, point: a, opacity: l } of o)
      C(r.holder, "visibility", null), C(r.root, "transform", Jt(a.x, a.y)), q(r.root, l), i.add(r);
    for (const r of this.levels.values()) for (const a of r.packetViews.values()) i.has(a) || a.hide();
  }
  shapes(t) {
    return Qv(this.engine, this.layout, t);
  }
  back(t) {
    return ty(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class gy {
  constructor(t) {
    this.scene = t, this.model = new tr(t), this.machine = new fn(this.model.index, t.steps, Tc(this.model)), this.selection = Kv(this);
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
    return t < 0 ? bi(this.model, this.machine, -1, 0, o, !1) : Pc(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return bi(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new my(this, t);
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
function eh(e) {
  return Math.max($t.titleMin, Math.min($t.titleMax, e * $t.titleShare - $t.titleX));
}
function by(e, t, n) {
  return te(e, I.title, eh(t), n).length * I.title.line;
}
function bs(e, t, n) {
  let s = 0;
  for (const o of e) s = Math.max(s, by(o, t, n));
  return s > 0 ? Math.max(0, $t.titleY + s + $t.titleGap - ct.pad / 2) : 0;
}
const Qn = /* @__PURE__ */ new Map(), vy = 64;
function yy(e) {
  const t = JSON.stringify(e), n = Qn.get(t);
  if (n) return n;
  const s = wy(e);
  if (Qn.size >= vy) {
    const o = Qn.keys().next().value;
    o !== void 0 && Qn.delete(o);
  }
  return Qn.set(t, s), s;
}
function Ea(e, t, n) {
  const s = ct.minText / Gc;
  return {
    width: (e * s + 2 * ct.pad) / ct.width * ee.width,
    height: (t * s + 2 * ct.pad + n) / ct.height * ee.height
  };
}
function wy(e) {
  const t = new tr(e), n = Uc(t, io, ki), s = bs(e.steps.flatMap((u) => u.title !== void 0 ? [u.title] : []), ct.width, io), o = (u) => Math.max(u.width / ee.width, u.height / ee.height);
  let i = Ea(n.top.width, n.top.height, s), r = "the top level";
  const a = /* @__PURE__ */ new Set();
  for (const u of e.steps) if (typeof u.open == "string") for (const f of [...t.ancestors(u.open), u.open]) a.add(f);
  for (const u of a) {
    const f = n.frames.get(u);
    if (!f) continue;
    const p = Ea(f.bounds.width, f.bounds.height, s);
    o(p) > o(i) && (i = p, r = `the inside of "${u}"`);
  }
  const l = [...t.objects.values()].filter((u) => u.type === "node" && typeof u.label == "string").map((u) => u.label).sort((u, f) => f.length - u.length || u.localeCompare(f)).slice(0, 3), c = l.length > 0 ? ` (the longest: ${wt(l)})` : "", d = [...t.objects.values()].filter((u) => u.type === "group").length > 0 ? ", fewer groups" : "";
  return {
    width: i.width,
    height: i.height,
    narrower: `Make ${r} narrower: shorten the longest labels${c}, leave out nodes and edges the story does not need${d}, or move a part into a node's "inside". Steps whose "camera" names only a few objects still show those readable.`,
    lower: `Make ${r} lower: fewer nodes side by side, shorter sublabels, or split it into scenes of a deck. Steps whose "camera" names only a few objects still show those readable.`
  };
}
function ps(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function xy(e) {
  return ps({ ...e, id: e.id ?? hb(e.from, e.to), style: e.style ?? "sync" });
}
function ky(e) {
  return ps({ ...e });
}
function $y(e) {
  const { inside: t, ...n } = e, s = ps({ ...n });
  return t && (s.inside = nh(t)), s;
}
function nh(e) {
  return {
    direction: e.direction ?? "right",
    nodes: e.nodes.map($y),
    edges: (e.edges ?? []).map(xy),
    groups: (e.groups ?? []).map(ky)
  };
}
function My(e) {
  const { send: t, ...n } = e, s = ps({ ...n });
  return t && (s.send = t.map((o) => ps({ ...o, tone: o.tone ?? "request" }))), s;
}
function Sy(e) {
  const t = nh(e), n = {
    version: 1,
    template: "flow",
    title: e.title,
    direction: t.direction,
    nodes: t.nodes,
    edges: t.edges,
    groups: t.groups,
    steps: e.steps.map(My)
  };
  return e.id !== void 0 && (n.id = e.id), e.summary !== void 0 && (n.summary = e.summary), n;
}
const sh = [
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
], _y = ["sync", "async", "data"], oh = ["right", "down"], Ey = ["request", "response", "event", "data", "error"], ih = Lt({
  id: re.optional().describe('Needed only when several edges share from and to. Otherwise the id is "<from>-><to>"'),
  from: he,
  to: he,
  label: ze.optional(),
  style: Me(_y).optional().describe("sync: solid line (default), async: dashed, data: dotted"),
  hidden: On().optional(),
  ...Oe
}), rh = Lt({
  id: re,
  label: ze,
  hidden: On().optional(),
  ...Oe
}), ah = Lt({
  id: re,
  kind: Me(sh),
  label: ze,
  sublabel: zo.optional(),
  group: re.optional().describe("Id of a group on the same level"),
  hidden: On().optional(),
  get inside() {
    return Oy.optional();
  },
  ...Oe
}), Oy = Lt({
  direction: Me(oh).optional(),
  get nodes() {
    return St(ah).min(1).max(Y.nodesPerLevel.hard);
  },
  edges: St(ih).max(Y.edgesPerLevel.hard).optional(),
  groups: St(rh).max(Y.groupsPerLevel.hard).optional()
}), zy = Lt({
  path: St(he).min(2).describe("Two or more node ids of one level, joined by visible edges"),
  label: Ut().min(1).max(Y.packetLabel.hard).optional(),
  tone: Me(Ey).optional(),
  with: Hn("previous").optional().describe("Start together with the packet before it")
}), Ty = {
  direction: Me(oh).optional(),
  nodes: St(ah).min(1).max(Y.nodesPerLevel.hard),
  edges: St(ih).max(Y.edgesPerLevel.hard).optional(),
  groups: St(rh).max(Y.groupsPerLevel.hard).optional()
}, Ry = {
  send: St(zy).max(Y.packetsPerStep.hard).optional(),
  open: Ut().min(1).nullable().optional().describe("Id of a node with inside to open, or null to close")
}, Ay = To("flow", Ty, Ry), Py = 3, Iy = `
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
.rv-root .rv-packet-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${Py * 2}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-packet text { font-size: ${I.packet.size}px; font-weight: ${I.packet.weight}; }
`, Cy = Ao({
  name: "flow",
  summary: "Things that send requests, jobs or data to each other: services, workers, queues, databases, caches, outside APIs, or the functions inside one component, with packets moving along the arrows and drill-down into a node. Not for the exact order of a back-and-forth between a few parties (sequence), one line of stages (pipeline), row values (table), or what piles up in a queue, a cache or a batch and which item moves on next (buckets).",
  example: "flow-two-databases.json",
  schema: Ay,
  css: Iy,
  normalise: Sy,
  check: (e, t, n) => {
    Fb(e, t, n);
  },
  size: (e) => yy(e),
  engine: (e) => new gy(e)
}), jy = [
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
], Ly = [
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
], Ny = 0.63;
function Oa(e) {
  const t = /* @__PURE__ */ new Map();
  let n = 0;
  for (const [s, o] of e) {
    for (const i of o) t.set(i, s);
    n = Math.max(n, s);
  }
  return { widths: t, widest: n };
}
const za = { regular: Oa(jy), bold: Oa(Ly) }, Ta = {
  width(e, t) {
    if (t.family === "mono") return e.length * t.size * Ny;
    const { widths: n, widest: s } = t.weight >= 600 ? za.bold : za.regular;
    let o = 0;
    for (const i of e) o += n.get(i) ?? s;
    return o * t.size;
  }
}, pt = {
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
}, lh = {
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
}, co = { side: 15, base: 14, lobe: 0.58, bumpWidth: 42, bumpRadius: 0.62 };
function Zy(e) {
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
const ch = {
  normal: { minWidth: pt.minWidth, maxText: pt.maxText },
  compact: { minWidth: 80, maxText: 96 },
  narrow: { minWidth: 64, maxText: 72 }
}, Dy = 9;
function Fy(e, t) {
  const n = Dy + pt.badgeGap;
  switch (e) {
    case "cylinder":
      return t - 8 + 2 + n;
    case "pipe":
      return t - 4.4 + pt.pipeRx * 0.7 + n;
    case "person":
      return 2 * (t + lh.badgeDx - 16);
    case "cloud":
      return t + co.side - 8 + co.side + 8 + n;
    case "page":
      return t + pt.fold - 8 + n;
    default:
      return t - 8 + n;
  }
}
function Wy(e, t, n, s = ch.normal, o = []) {
  const i = Zy(e);
  let r = 0, a = 1;
  for (const k of t) {
    let v = te(k, I.label, s.maxText, n);
    for (let w = 1; v.length > pt.maxLines && w <= pt.widen; w++) v = te(k, I.label, s.maxText * (1 + w / pt.widen), n);
    a = Math.max(a, v.length), r = Math.max(r, We(v, I.label, n));
  }
  r = Math.ceil(r);
  const l = a * I.label.line, c = i !== "person", h = c ? pt.glyph + pt.glyphGap : 0;
  let d = pt.padX, u = pt.padX, f = pt.padY, p = pt.padY;
  i === "cylinder" ? (f = pt.capRy * 2 + 7, p = 9) : i === "pipe" ? (d = pt.pipeRx * 2 + 6, u = pt.pipeRx + 12) : i === "cloud" ? (d = 22, u = 22, f = 15, p = 15) : i === "page" ? u = pt.padX + 4 : i === "person" && (f = 8 + pt.figure + 6, p = 6, d = 8, u = 8);
  const m = Math.max(0, ...o.map((k) => xe(k, n)));
  m > 0 && (i === "box" || i === "page") && (f = Math.max(f, pt.badgeClear)), m > 0 && i === "pipe" && (f = Math.max(f, pt.pipeBadgeClear));
  let g = d + h + r + u, b = f + l + p;
  i === "person" ? g = Math.max(g, pt.personWidth) : g = Math.max(g, s.minWidth), m > 0 && (g = Math.max(g, Math.ceil(Fy(i, m)))), i !== "person" && (b = Math.max(b, pt.minHeight + (i === "cylinder" ? 8 : 0))), g = Math.ceil(g / 2) * 2, b = Math.ceil(b / 2) * 2;
  const y = i === "person" ? (g - r) / 2 : d + (g - d - u - h - r) / 2;
  return {
    shape: i,
    kind: e,
    width: g,
    height: b,
    glyph: c,
    textX: i === "person" ? g / 2 : y + h,
    textTop: f,
    textBottom: b - p,
    textWidth: r,
    centred: i === "person",
    badged: m > 0
  };
}
function hh(e) {
  const t = e.width, n = e.height, s = { x: 0, y: 0, width: t, height: n };
  switch (e.shape) {
    case "cylinder": {
      const o = pt.capRy;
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
      const o = pt.pipeRx;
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
      const o = lh, i = t / 2, r = `M${$(i + o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i - o.headR)} ${o.headCy}A${o.headR} ${o.headR} 0 1 1 ${$(i + o.headR)} ${o.headCy}Z`, a = $(i - o.shoulderHalf), l = $(i + o.shoulderHalf), c = `M${a} ${o.shoulderBottom}V${o.curveY}C${a} ${o.curveCtrlY} ${$(i - o.curveCtrlX)} ${o.shoulderTop} ${$(i)} ${o.shoulderTop}C${$(i + o.curveCtrlX)} ${o.shoulderTop} ${l} ${o.curveCtrlY} ${l} ${o.curveY}V${o.shoulderBottom}Z`;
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
      const o = co, i = (n - o.base) * o.lobe, r = t - 2 * o.side, a = Math.max(2, Math.round(r / o.bumpWidth)), l = r / a;
      let c = `M${$(o.side)} ${$(n)}H${$(t - o.side)}A${$(i)} ${$(i)} 0 0 0 ${$(t - o.side)} ${$(o.base)}`;
      for (let h = 0; h < a; h++) {
        const d = t - o.side - (h + 1) * l;
        c += `A${$(l * o.bumpRadius)} ${$(l * o.bumpRadius)} 0 0 0 ${$(d)} ${$(o.base)}`;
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
      const o = pt.fold;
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
      return { body: Vt(0, 0, t, n, pt.radius), detail: null, status: { x: 0, y: 0 }, mark: { x: 0, y: n }, badge: { x: t, y: 0 }, badgeAlign: "end", ring: s };
  }
}
const Gy = { radius: pt.radius, capRy: pt.capRy, pipeRx: pt.pipeRx, fold: pt.fold, cloud: co };
function Hy(e, t) {
  if (e.centred) return e.textTop + (e.textBottom - e.textTop - t) / 2;
  const n = e.glyph ? pt.glyph + pt.glyphGap : 0, s = e.textX - n, o = e.badged ? hh(e).badge.y + kn.height / 2 : 0;
  return Kc({ shape: e.shape, width: e.width, height: e.height, spec: Gy }, s, s + n + e.textWidth, t, o);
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
}, By = [60, 80, 110, 150, 200, 260], Ps = 10, Uy = Math.min(I.label.size, I.edgeLabel.size), ho = ct.minText / Uy, Ra = 1.25, Mi = 16 / 9, Vy = 0.95, qy = 0.99;
function Aa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Mi) / Math.log(Ra));
  return Mi * Ra ** Math.max(-8, Math.min(8, t));
}
function uh(e, t) {
  const n = /* @__PURE__ */ new Set(), s = e.get(t)?.label;
  typeof s == "string" && n.add(s);
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.label;
    typeof i == "string" && n.add(i);
  }
  return [...n];
}
function Xy(e, t) {
  return e.get(t)?.change !== null || e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function Yy(e, t) {
  return e.scene.steps.some((n) => {
    const s = n.set?.[t]?.status;
    return typeof s == "string" && s !== "idle";
  });
}
function Ky(e, t, n, s) {
  let o = 0, i = 1;
  for (const l of uh(e, t)) {
    const c = te(l, I.edgeLabel, n, s);
    i = Math.max(i, c.length), o = Math.max(o, We(c, I.edgeLabel, s));
  }
  const r = Xy(e, t) ? Zt.markRoom : 0, a = Math.ceil(o);
  return { width: a + r + 2, height: i * I.edgeLabel.line, textWidth: a, markRoom: r, statusRoom: Yy(e, t) ? Zt.statusRoom : 0 };
}
function Is(e, t) {
  return [e, { x: e.x + (t.x - e.x) / 3, y: e.y + (t.y - e.y) / 3 }, { x: e.x + 2 * (t.x - e.x) / 3, y: e.y + 2 * (t.y - e.y) / 3 }, t];
}
function Pa(e, t, n) {
  return [e, { x: e.x + (t.x - e.x) * 0.5523, y: e.y + (t.y - e.y) * 0.5523 }, { x: n.x + (t.x - n.x) * 0.5523, y: n.y + (t.y - n.y) * 0.5523 }, n];
}
function Ia(e, t) {
  return Zt.loopWidth + Zt.loopLabelGap + e.statusRoom + e.width + t;
}
function Jy(e, t) {
  return e ? Math.max(Zt.loopHeight, t.height) : t.statusRoom + t.height + Zt.labelGap;
}
const Qy = [
  { name: "narrow", gap: Gs.narrowGap, pad: Zt.narrowPad },
  { name: "compact", gap: Gs.compactGap, pad: Zt.pad },
  { name: "normal", gap: Gs.gap, pad: Zt.pad }
];
function Ca(e, t) {
  const n = /* @__PURE__ */ new Set();
  for (const s of e.scene.steps) {
    const o = s.set?.[t]?.badge;
    typeof o == "string" && n.add(o);
  }
  return [...n];
}
function tw(e, t, n, s, o) {
  const i = /* @__PURE__ */ new Map(), r = (l, c) => {
    s[l] = Math.max(s[l] ?? 0, c);
  }, a = [];
  for (const l of e.scene.messages) {
    const c = n.get(l.from), h = n.get(l.to), d = t.get(l.id);
    if (c === void 0 || h === void 0 || !d || c === h || i.has(l.id)) continue;
    const u = d.width + 2 * o;
    if (Math.abs(h - c) === 1) {
      const f = Math.min(c, h);
      i.set(l.id, f), r(f, u);
    } else a.push({ id: l.id, from: c, to: h, width: u });
  }
  for (const l of a) {
    const c = Math.min(l.from, l.to), h = Math.max(l.from, l.to), d = Array.from({ length: h - c }, (f, p) => l.from < l.to ? c + p : h - 1 - p);
    let u = d[0] ?? c;
    for (const f of d) (s[f] ?? 0) > (s[u] ?? 0) && (u = f);
    i.set(l.id, u), r(u, l.width);
  }
  return i;
}
function ew(e, t, n, s, o) {
  const i = e.scene, r = ch[s.name], a = s.pad, l = i.participants.map((_) => Wy(_.kind, uh(e, _.id), t, r, Ca(e, _.id))), c = new Map(i.messages.map((_) => [_.id, Ky(e, _.id, n, t)])), h = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    h.has(_.id) || h.set(_.id, A);
  });
  const d = l.length, u = i.participants.map((_) => Ca(e, _.id).length > 0), f = Array.from({ length: Math.max(0, d - 1) }, (_, A) => ((l[A]?.width ?? 0) + (l[A + 1]?.width ?? 0)) / 2 + Math.max(s.gap, u[A] ? Gs.badgeClear : 0)), p = new Array(d).fill(0);
  for (const _ of i.messages) {
    const A = h.get(_.from), P = c.get(_.id);
    if (A === void 0 || !P || _.from !== _.to) continue;
    const G = Ia(P, a);
    A + 1 < d && (f[A] = Math.max(f[A] ?? 0, G)), p[A] = Math.max(p[A] ?? 0, G);
  }
  const m = tw(e, c, h, f, a), g = [];
  for (let _ = 0; _ < d; _++) g.push(_ === 0 ? (l[0]?.width ?? 0) / 2 : (g[_ - 1] ?? 0) + (f[_ - 1] ?? 0));
  const b = Math.max(0, ...l.map((_) => _.height)), y = /* @__PURE__ */ new Map();
  i.participants.forEach((_, A) => {
    const P = l[A];
    if (!P || y.has(_.id)) return;
    const G = g[A] ?? 0, N = { x: G - P.width / 2, y: b - P.height, width: P.width, height: P.height };
    y.set(_.id, { box: P, rect: N, x: G, lifeline: { top: b, bottom: b } });
  });
  let k = b + Zt.firstGap;
  const v = /* @__PURE__ */ new Map();
  let w = b;
  for (const _ of i.messages) {
    const A = c.get(_.id), P = h.get(_.from), G = h.get(_.to);
    if (!A || P === void 0 || G === void 0 || v.has(_.id)) continue;
    const N = g[P] ?? 0, lt = g[G] ?? 0, it = Jy(P === G, A);
    if (P === G) {
      const et = k + (it - Zt.loopHeight) / 2, rt = et + Zt.loopHeight, st = N + Zt.loopWidth, dt = Zt.corner, X = [
        Is({ x: N, y: et }, { x: st - dt, y: et }),
        Pa({ x: st - dt, y: et }, { x: st, y: et }, { x: st, y: et + dt }),
        Is({ x: st, y: et + dt }, { x: st, y: rt - dt }),
        Pa({ x: st, y: rt - dt }, { x: st, y: rt }, { x: st - dt, y: rt }),
        Is({ x: st - dt, y: rt }, { x: N, y: rt })
      ], K = { x: st + Zt.loopLabelGap, y: et + Zt.loopHeight / 2 - A.height / 2, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !0,
        from: N,
        to: N,
        gap: P + 1 < d ? P : null,
        y: et,
        route: {
          segments: X,
          mid: { x: st, y: (et + rt) / 2 },
          axis: "vertical",
          label: K,
          labelAside: { ...K, x: K.x + A.statusRoom },
          end: { x: N, y: rt },
          endDirection: { x: -1, y: 0 },
          start: { x: N, y: et }
        },
        label: A,
        band: { x: N, y: Math.min(et, K.y), width: Ia(A, a), height: Math.max(rt, K.y + K.height) - Math.min(et, K.y) }
      }), w = Math.max(rt, K.y + K.height);
    } else {
      const et = k + it, rt = m.get(_.id) ?? Math.min(P, G), st = { x: ((g[rt] ?? N) + (g[rt + 1] ?? lt)) / 2, y: et }, dt = { x: st.x - A.width / 2, y: et - Zt.labelGap - A.height, width: A.width, height: A.height };
      v.set(_.id, {
        id: _.id,
        self: !1,
        from: N,
        to: lt,
        gap: rt,
        y: et,
        route: {
          segments: [Is({ x: N, y: et }, { x: lt, y: et })],
          mid: st,
          axis: "horizontal",
          label: dt,
          labelAside: { ...dt, y: dt.y - A.statusRoom },
          end: { x: lt, y: et },
          endDirection: { x: Math.sign(lt - N), y: 0 },
          start: { x: N, y: et }
        },
        label: A,
        band: { x: Math.min(N, lt), y: k, width: Math.abs(lt - N), height: it }
      }), w = et;
    }
    k += it + Zt.rowGap;
  }
  const M = v.size > 0 ? w + Zt.lastGap : b + Zt.emptyLifeline;
  for (const _ of y.values()) _.lifeline = { top: _.rect.y + _.rect.height, bottom: M };
  let z = 1 / 0, S = -1 / 0;
  for (const _ of y.values())
    z = Math.min(z, _.rect.x), S = Math.max(S, _.rect.x + _.rect.width);
  p.forEach((_, A) => {
    _ > 0 && (S = Math.max(S, (g[A] ?? 0) + _));
  }), Number.isFinite(z) || (z = 0, S = 0);
  const R = { x: z - Ps, y: -Ps, width: S - z + 2 * Ps, height: M + Ps };
  return { width: R.width, height: R.height, layout: { aspect: o, wrap: n, style: s.name, heads: y, messages: v, top: R } };
}
function nw(e, t, n) {
  const s = n >= ct.width / ct.height, o = s ? ct.width : ct.height * n, i = s ? ct.width / n : ct.height;
  return Math.min(ct.maxScale, (o - 2 * ct.pad) / Math.max(1, e), (i - 2 * ct.pad) / Math.max(1, t));
}
function dh(e, t, n) {
  const s = Qy.flatMap((l) => By.map((c) => ew(e, t, c, l, n))), o = s.map((l) => nw(l.width, l.height, n)), i = Math.max(...o), r = i >= ho ? Math.max(ho, i * Vy) : i * qy;
  let a = s[0];
  return s.forEach((l, c) => {
    (o[c] ?? 0) >= r && (a = l);
  }), a.layout;
}
const sw = [
  { name: "participant", line: !1, hideable: !0, patch: { status: dn, badge: !0, label: !0, sublabel: !1 } },
  { name: "message", line: !0, noun: "message", hideable: !1, patch: { status: Yi, badge: !1, label: !0, sublabel: !1 } }
];
class ir {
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
  index = new Io(sw);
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
const ts = /* @__PURE__ */ new Map(), ow = 64;
function iw(e, t, n) {
  return {
    width: (e * ho + 2 * ct.pad) / ct.width * ee.width,
    height: (t * ho + 2 * ct.pad + n) / ct.height * ee.height
  };
}
function rw(e) {
  const t = [...e].sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${wt(t)})` : "";
}
function aw(e) {
  const t = new ir(e), n = dh(t, Ta, Mi), s = bs(e.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ct.width, Ta), o = iw(n.top.width, n.top.height, s), i = rw(e.messages.map((a) => a.label)), r = e.participants.length;
  return {
    width: o.width,
    height: o.height,
    narrower: `Make the picture narrower: shorten the longest message labels${i} and put the details into "note" or "data", or leave out participants the story does not need (it has ${String(r)}). Steps whose "camera" names only a few messages still show those readable.`,
    lower: `Make the picture lower: leave out messages the story does not talk about (it has ${String(e.messages.length)}), merge a call and its trivial answer into one message, shorten labels that wrap, or split the exchange into two sequences. Steps whose "camera" names only a few messages still show those readable.`
  };
}
function lw(e) {
  const t = JSON.stringify(e), n = ts.get(t);
  if (n) return n;
  const s = aw(e);
  if (ts.size >= ow) {
    const o = ts.keys().next().value;
    o !== void 0 && ts.delete(o);
  }
  return ts.set(t, s), s;
}
const cw = sh, hw = ["sync", "async", "reply"], Si = ["start", "end"], uo = {
  participants: { recommended: 6, hard: 10 },
  messages: { recommended: 14, hard: 40 }
}, uw = Lt({
  id: re,
  kind: Me(cw),
  label: ze,
  hidden: On().optional(),
  ...Oe
}), dw = Lt({
  id: re,
  from: he.describe("Id of the participant that sends the message"),
  to: he.describe("Id of the participant that receives it; the same as from for a call to itself"),
  label: ze,
  style: Me(hw).optional().describe("sync: a call (default), async: a message nobody waits for, reply: the answer to an earlier call"),
  ...Oe
}), fw = {
  participants: St(uw).min(1).max(uo.participants.hard).describe("The parties, drawn as columns in array order"),
  messages: St(dw).max(uo.messages.hard).describe("The calls and replies, drawn as rows in array order")
}, pw = {
  at: Ut().min(1).optional().describe('The cursor: "start" (no messages), "end" (all) or a message id. Messages up to and including it are drawn')
}, mw = To("sequence", fw, pw);
function ja(e, t) {
  return { at: t, reached: e.reach(t) };
}
function gw(e, t, n) {
  return e.messages.filter((s) => {
    const o = e.rowOf(s);
    return o >= t.reached && o < n.reached;
  });
}
function bw(e, t) {
  const n = e.get(t);
  if (!n?.ends || !e.isMessage(t)) return;
  const s = new Map(e.participants.map((h) => [h, e.get(h)?.hidden ?? !1]));
  let o = 0, i = !1;
  const r = /* @__PURE__ */ new Set();
  for (const h of e.scene.steps) {
    h.at !== void 0 && (o = e.reach(h.at));
    for (const d of h.show ?? []) s.has(d) && s.set(d, !1);
    for (const d of h.hide ?? []) s.has(d) && s.set(d, !0);
    if (!(e.rowOf(t) >= o)) {
      i = !0;
      for (const d of new Set(n.ends)) s.get(d) && r.add(d);
    }
  }
  const a = r.size > 0 ? `show the ${r.size === 1 ? "participant" : "participants"} ${wt([...r])} with "show"` : "";
  if (i) return a || void 0;
  const l = `move the cursor to it with "at": ${T(t)}`, c = [...new Set(n.ends)].filter((h) => e.get(h)?.hidden === !0);
  return c.length > 0 ? `${l} and show ${wt(c)} with "show"` : l;
}
function fh(e) {
  return {
    initial: () => ja(e, "start"),
    lasting: (t, n) => n.at === void 0 ? t : ja(e, n.at),
    moment: () => null,
    gate: (t, n) => !e.isMessage(t) || e.rowOf(t) < n.reached,
    gateReason: (t, n) => {
      if (!(!e.isMessage(t) || e.rowOf(t) < n.lasting.reached))
        return `the cursor "at" has not reached it (it is at ${T(n.lasting.at)})`;
    },
    gateHint: (t) => bw(e, t),
    nameable: (t, n) => {
      if (!(n !== "show" && n !== "hide" || !e.isMessage(t)))
        return {
          message: `${T(t)} is a message, which ${T(n)} does not take.`,
          hint: n === "show" ? `Messages are drawn by the cursor: use "at": ${T(t)} to draw the exchange up to and including it.` : 'Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.'
        };
    },
    seeds: (t, n) => {
      const { prev: s, cur: o } = t;
      return gw(e, s.lasting, o.lasting).filter((i) => o.drawn.has(i)).map((i) => ({
        id: `message:${i}`,
        kind: "message",
        targets: [i],
        stepOrder: n.at === i ? 0 : 1 / 0,
        sceneOrder: e.index.order(i),
        timing: { at: "message", duration: Et.message, arrives: i }
      }));
    }
  };
}
const La = {
  message: "A message cannot be hidden.",
  hint: 'Remove "hidden". Messages are drawn by the cursor "at" of the steps: until a step moves "at" to this message or past it, the message is not drawn.'
};
function vw(e, t) {
  if (typeof e != "object" || e === null || Array.isArray(e)) return e;
  const n = e.messages;
  if (!Array.isArray(n)) return e;
  let s = !1;
  const o = n.map((i, r) => {
    if (typeof i != "object" || i === null || Array.isArray(i) || !Object.prototype.hasOwnProperty.call(i, "hidden")) return i;
    s = !0, t.error(["messages", r, "hidden"], La.message, La.hint);
    const { hidden: a, ...l } = i;
    return l;
  });
  return s ? { ...e, messages: o } : e;
}
function yw(e, t, n) {
  for (const o of e.index.duplicates)
    n.error([...o.path, "id"], `The id ${T(o.id)} is already used at ${sn(o.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  Je(n, ["participants"], t.participants.length, uo.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences."), Je(n, ["messages"], t.messages.length, uo.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences."), t.participants.length === 1 && n.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  const s = t.participants.map((o) => o.id);
  t.participants.forEach((o, i) => ve(n, ["participants", i], o)), t.messages.forEach((o, i) => {
    const r = ["messages", i];
    ve(n, r, o), Si.includes(o.id) && n.error([...r, "id"], `A message cannot have the id ${T(o.id)}: "at": ${T(o.id)} is the cursor ${o.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${T(`${o.id}-call`)}.`);
    for (const a of ["from", "to"]) {
      const l = o[a], c = e.get(l);
      c ? c.type !== "participant" && n.error([...r, a], `${T(l)} is ${Sn(c.type)}, not a participant.`, `"from" and "to" name participants: ${wt(s)}.`) : n.error([...r, a], `No participant with id ${T(l)}.`, oe(l, s) ?? `Participants: ${wt(s)}.`);
    }
  });
}
class ww {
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
    if (Si.includes(n)) return;
    const s = this.refs.sink, o = this.model.messages, i = this.model.get(n), r = o.length > 0 ? `"at" takes "start", "end" or a message id: ${wt(o)}.` : 'This scene has no messages, so "at" takes only "start" and "end".';
    if (!i) {
      const a = oe(n, [...Si, ...o]);
      s.error(t, `No message with id ${T(n)}.`, a ? `${a} ${r}` : r);
      return;
    }
    if (i.type !== "message") {
      const a = o.filter((l) => this.model.get(l)?.ends?.includes(n));
      s.error(t, `${T(n)} is ${Sn(i.type)}; "at" names a message, "start" or "end".`, a.length > 0 ? `Messages of ${T(n)}: ${wt(a)}. Use one of them, "start" or "end".` : r);
    }
  }
}
function xw(e, t) {
  const n = t.sink, s = new ir(e);
  yw(s, e, n), Ft(n, ["title"], e.title, Y.sceneTitle, "The title"), Ft(n, ["summary"], e.summary, Y.summary, "The summary"), Po(n, e.steps.length, t.inDeck);
  const o = new fn(s.index, e.steps, fh(s)), i = new ww(s, o.refs(n));
  return e.steps.forEach((r, a) => i.check(a)), { model: s, states: o.states };
}
function kw(e, t, n) {
  if (n !== "full") return !1;
  const s = e.state(t);
  if (s.pulse.length > 0) return !0;
  for (const [o, i] of s.objects) if (i.status === "busy" && s.drawn.has(o)) return !0;
  return !1;
}
function $w(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.objectFrames(n, r, o, i, (c, h) => h ? ne(o.byId.get(`message:${c}`), r) : 1), l = /* @__PURE__ */ new Map();
  if (i === "full")
    for (const c of e.messages) {
      const h = o.byId.get(`message:${c}`), d = a.get(c);
      !h || !d || d.entering !== "appear" || (l.set(c, be(ne(h, r))), a.set(c, { ...d, visible: 1 }));
    }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: kw(t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: a,
    drawing: l,
    busyPhase: Qi(r, i)
  };
}
function Na(e, t, n, s, o) {
  const i = e.settled(t, n, s, o);
  return { common: i.common, step: t, t: 0, motion: s, objects: i.objects, drawing: /* @__PURE__ */ new Map(), busyPhase: 0 };
}
const Mw = {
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
}, Sw = {
  sync: "sync call (solid line)",
  async: "async message (dashed line, open arrowhead)",
  reply: "reply (dotted line)"
};
function _w(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function ph(e, t) {
  const n = e.get(t), s = n?.participant ?? n?.message, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Ew(e, t, n, s) {
  const o = e.get(t);
  if (o?.type !== "participant" || o.kind === null) return;
  const i = [];
  for (const r of e.messages) {
    const a = e.get(r)?.ends;
    if (!a || !n.drawn.has(r)) continue;
    const l = s.objects.get(r)?.label ?? null;
    a[0] === t && i.push({ role: "sends-to", id: a[1], label: n.label(a[1]), via: r, viaLabel: l }), a[1] === t && i.push({ role: "receives-from", id: a[0], label: n.label(a[0]), via: r, viaLabel: l });
  }
  return { type: "participant", noun: Mw[o.kind], kind: o.kind, ...ph(e, t), relations: i };
}
function Ow(e, t, n) {
  const s = e.get(t);
  if (s?.type !== "message" || !s.ends) return;
  const [o, i] = s.ends, r = s.style ?? "sync", a = [];
  n.drawn.has(o) && a.push({ role: "from", id: o, label: n.label(o) }), n.drawn.has(i) && a.push({ role: "to", id: i, label: n.label(i) });
  const l = [o === i ? `from ${T(n.label(o))} to itself` : `from ${T(n.label(o))} to ${T(n.label(i))}`, Sw[r]], c = e.rowOf(t) + 1;
  return {
    type: "message",
    noun: "Message",
    ...ph(e, t),
    extra: { style: r, from: o, to: i },
    where: l,
    told: ["from", "to"],
    relations: a,
    sentences: [`It is message ${String(c)} of ${String(e.messages.length)} in the exchange.`]
  };
}
function zw(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.participants.filter((s) => n.has(s)), ...t.messages.filter((s) => n.has(s))],
    label: (n, s) => _w(s, n),
    facts: (n, s) => {
      const o = s.state;
      return t.get(n)?.type === "participant" ? Ew(t, n, s, o) : Ow(t, n, s);
    }
  };
}
function Tw(e, t, n, s) {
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
const Rw = 9, jn = { head: 6, label: 3, glyph: Rw }, Za = { head: 10, message: 6 }, Pe = { side: 22, above: 34, below: 26 };
function Aw(e, t) {
  const n = e.ring, s = n.x + n.width / 2, o = n.y + n.height / 2, i = (n.width + 2 * t) / Math.max(1, n.width), r = (n.height + 2 * t) / Math.max(1, n.height);
  return { d: e.body, transform: `translate(${$(s)} ${$(o)}) scale(${$(i)} ${$(r)}) translate(${$(-s)} ${$(-o)})` };
}
function Pw(e, t) {
  const n = { x: e.x - t.x * (Mt.length + Mt.back), y: e.y - t.y * (Mt.length + Mt.back) }, s = { x: e.x - t.x * (Mt.length + 1), y: e.y - t.y * (Mt.length + 1) }, o = { x: -t.y, y: t.x }, i = { x: n.x + o.x * Mt.half, y: n.y + o.y * Mt.half }, r = { x: n.x - o.x * Mt.half, y: n.y - o.y * Mt.half };
  return `M${$(i.x)} ${$(i.y)}L${$(e.x)} ${$(e.y)}L${$(r.x)} ${$(r.y)}M${$(s.x)} ${$(s.y)}L${$(e.x)} ${$(e.y)}`;
}
class Iw {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.placed = i, this.env = r;
    const { box: l, rect: c } = i;
    this.paths = hh(l), this.lifeline = O(t, "line", { class: "rv-lifeline", "data-id": o, x1: i.x, x2: i.x, y1: i.lifeline.top, y2: i.lifeline.bottom }, s), this.root = O(t, "g", { class: `rv-node rv-participant rv-kind-${l.kind}`, "data-id": o, transform: Jt(c.x, c.y) }, n), this.rings = new Ge(t, O(t, "g", {}, this.root)), this.fill = O(t, "path", { class: "rv-body", d: this.paths.body }, this.root), this.hatch = O(t, "path", { class: "rv-hatch-fill", d: this.paths.body, fill: a }, this.root), this.paths.detail && O(t, "path", { class: "rv-detail", d: this.paths.detail }, this.root);
    for (let d = 0; d < 2; d++) this.outlines.push({ el: O(t, "path", { class: "rv-outline", d: this.paths.body }, this.root), mark: void 0 });
    l.glyph && (this.kind = Lc(t, l.kind), this.root.appendChild(this.kind));
    const h = O(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Qt(t, h, "rv-label", I.label, r.measure)), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] })), this.status = new we(t, this.root, dn, (d, u) => u === "idle" ? null : Co(d, u)), this.badge = new Vn(t, this.root, r);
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
    return n === void 0 && (n = te(t, I.label, this.placed.box.textWidth, this.env.measure).length, this.lineCache.set(t, n)), n;
  }
  draw(t, n) {
    const s = t.visible * ke(t);
    if (q(this.root, s), q(this.lifeline, s), s <= 0) return;
    const o = this.placed.box, i = ie(t.status, "off"), r = ie(t.status, "error"), a = ie(t.mark, "removed");
    q(this.fill, 1 - i), q(this.hatch, r), jt(t.mark).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", `rv-outline${u ? ` rv-m-${u}` : ""}`)), q(m.el, f));
    });
    const l = Math.max(1, this.lines(t.label.to)) * I.label.line, c = Hy(o, l), h = o.centred ? "middle" : "start";
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      m && (m.set(u, { x: o.textX, y: c, anchor: h, width: o.textWidth, line: I.label.line }), m.opacity(f), m.strike(a), m.fill(i > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(i * 100)}%, var(--rv-text))` : null));
    }), this.kind && C(this.kind, "transform", Jt(o.textX - pt.glyph - pt.glyphGap, c + I.label.line / 2 - pt.glyph / 2));
    const d = this.paths;
    this.status.draw(t.status, { x: d.status.x, y: d.status.y, scale: 1 }, n), this.mark.draw(t.mark, { x: d.mark.x, y: d.mark.y, scale: 1 }, 0), this.badge.draw(t.badge, { x: d.badge.x, y: d.badge.y, scale: 1, align: d.badgeAlign }), this.rings.draw(t.pulses, (u) => Aw(d, u));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure), s = this.paths.badge;
    return { x: s.x + this.rect.x + (this.paths.badgeAlign === "end" ? 8 - n : -8), y: this.rect.y + s.y - 9, width: n, height: 18 };
  }
  cornerRects() {
    return [this.paths.status, this.paths.mark].map((t) => ({ x: this.rect.x + t.x - jn.glyph, y: this.rect.y + t.y - jn.glyph, width: 2 * jn.glyph, height: 2 * jn.glyph }));
  }
  lifelinePoints() {
    const { x: t, lifeline: n } = this.placed;
    return [
      { x: t, y: n.top },
      { x: t, y: n.bottom }
    ];
  }
}
class Cw {
  constructor(t, n, s, o, i, r) {
    if (this.placed = s, this.line = new nr(t, n.messages, s.id, s.route, o, s.label, i, `rv-edge rv-msg rv-msg-${o}`), o === "async") {
      const l = Pw(s.route.end, s.route.endDirection);
      for (const c of this.line.root.querySelectorAll(".rv-arrow")) C(c, "d", l);
    }
    const a = O(t, "clipPath", { id: r }, n.defs);
    this.clip = O(t, "rect", {}, a), this.clipRef = `url(#${r})`;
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
        C(this.clip, "x", o.x - Pe.side), C(this.clip, "width", o.width + 2 * Pe.side), C(this.clip, "y", o.y - Pe.side), C(this.clip, "height", Math.max(0, Pe.side + t * (o.height + Pe.side)));
      } else {
        const o = s.to >= s.from, i = s.from + t * (s.to - s.from), r = o ? s.from - Pe.side : i, a = o ? i : s.from + Pe.side;
        C(this.clip, "x", r), C(this.clip, "width", Math.max(0, a - r)), C(this.clip, "y", s.band.y - Pe.above), C(this.clip, "height", s.band.height + Pe.above + Pe.below);
      }
    }
    n !== this.clipped && (this.clipped = n, C(this.line.root, "clip-path", n ? this.clipRef : null));
  }
  draw(t, n) {
    this.setClip(n), this.line.draw(t, 0);
  }
}
class jw {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Aa(n.aspect), this.layout = dh(t.model, n.measure, this.aspect), this.element = O(s, "g", { class: "rv-scene rv-sequence" });
    const o = O(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = O(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), O(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = O(s, "g", { class: "rv-world" }, this.element), this.content = O(s, "g", { class: "rv-content" }, this.world);
    const r = O(s, "g", { class: "rv-lifelines" }, this.content), a = O(s, "g", { class: "rv-messages" }, this.content), l = O(s, "g", { class: "rv-participants" }, this.content);
    for (const c of this.model.participants) {
      const h = this.layout.heads.get(c);
      h && this.heads.set(c, new Iw(s, l, r, c, h, n, `url(#${i})`));
    }
    this.model.messages.forEach((c, h) => {
      const d = this.layout.messages.get(c), u = this.model.get(c);
      !d || !u || this.messages.set(c, new Cw(s, { messages: a, defs: o }, d, u.style ?? "sync", n, `${n.idPrefix}-msg-${String(h)}`));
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
    return At(ye([...n.line.geometry.samples.map((o) => ({ x: o.x, y: o.y, width: 0, height: 0 })), ...s]), Za.message);
  }
  rectOf(t) {
    const n = this.model.get(t);
    if (n) {
      if (n.type === "participant") {
        const s = this.heads.get(t);
        return s ? At(s.rect, Za.head) : void 0;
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
    return s.length === 0 ? { rect: this.layout.top, scale: 1 } : { rect: ye(s), scale: 1 };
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
      o.push(At(l.rect, jn.head));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(At(c, 2)), o.push(...l.cornerRects()), i.push(l.lifelinePoints());
    }
    for (const [a, l] of this.messages) {
      if (!s.drawn.has(a)) continue;
      const c = l.labelRect(s.objects.get(a)?.status);
      c && o.push(At(c, jn.label)), i.push(l.line.geometry.samples.filter((h, d, u) => d % 4 === 0 || d === u.length - 1));
    }
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
    for (const [s, o] of this.heads) {
      const i = t.objects.get(s);
      i && o.draw(i, t.busyPhase);
    }
    for (const [s, o] of this.messages) {
      const i = t.objects.get(s);
      i && o.draw(i, t.drawing.get(s));
    }
  }
  shapes(t) {
    return Tw(
      this.engine,
      (n) => {
        const s = this.heads.get(n);
        return s ? { rect: s.placed.rect, radius: pt.radius } : void 0;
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
class Lw {
  constructor(t) {
    this.scene = t, this.model = new ir(t), this.machine = new fn(this.model.index, t.steps, fh(this.model)), this.selection = zw(this);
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
    return t < 0 ? Na(this.machine, -1, 0, o, !1) : $w(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Na(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new jw(this, t);
  }
}
function Yo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Nw(e) {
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
const Zw = `
.rv-root .rv-lifeline { stroke: var(--rv-frame-line); stroke-width: 1.3; }
.rv-root .rv-edge-line.rv-s-reply { stroke-dasharray: 1.5 4.5; stroke-width: 2; }
.rv-root .rv-msg-async .rv-arrow { fill: none; stroke: var(--rv-edge); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.rv-root .rv-msg-async .rv-arrow.rv-m-added, .rv-root .rv-msg-async .rv-arrow.rv-m-changed { fill: none; stroke: var(--rv-accent-line); }
.rv-root .rv-msg-async .rv-arrow.rv-m-removed { fill: none; stroke: var(--rv-mid); }
`, Da = Ao({
  name: "sequence",
  summary: "The order of calls and replies between two to six parties, read top to bottom: a protocol, a login or token exchange, a handshake, the calls of a retry, a race between two callers. Not for many components at once or for where data is stored (flow), or when how long the calls and the waits take is the point (timeline).",
  example: "sequence-login.json",
  schema: mw,
  css: Zw,
  normalise: Nw,
  check: (e, t, n) => {
    xw(t, n);
  },
  size: (e) => lw(e),
  engine: (e) => new Lw(e)
}), Dw = {
  ...Da,
  validate(e, t) {
    const n = t.sink.errors.length, s = vw(e, t.sink), o = Da.validate(s, t);
    return t.sink.errors.length > n ? void 0 : o;
  }
}, Bt = { minWidth: 120, maxText: 136, padX: 14, padY: 10, minHeight: 50, subGap: 2, radius: 9, overhang: 10, glyph: 9, badgeClear: 4 }, ue = { margin: 14, gap: 36, rowGap: 26, columnGap: 18, top: 12 }, vt = { gap: 12, below: 8, padX: 10, padY: 3, maxText: 220, spill: 6, dotWidth: 18, dotHeight: 12, slot: 16, swing: 8, halo: 3 }, ht = { title: 28, titleTop: 6, padX: 12, top: 10, bottom: 6, gap: 10, labelPad: 14, maxText: 200, markGap: 13, markRoom: 26, badgeInset: 18, badgeEnd: 10, blockGap: 20, clear: 6, radius: 12 }, _i = { turn: 20, radius: 8 }, Fa = { keep: 0.8, tie: 1.02 }, Fw = Math.min(I.label.size, I.groupLabel.size, I.packet.size), Ei = ct.minText / Fw, Oi = 16 / 9, Wa = 1.25;
function Ga(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Oi) / Math.log(Wa));
  return Oi * Wa ** Math.max(-8, Math.min(8, t));
}
function Ww(e, t, n, s = 0) {
  const o = ct.height - 2 * ct.pad - s, i = ct.height * n - 2 * ct.pad;
  return Math.min(ct.maxScale, i / Math.max(1, e), o / Math.max(1, t));
}
function Gw(e, t) {
  const n = e.variants(t, "sublabel");
  return n.length > 0 && n.every(Cc) ? I.sublabelMono : I.sublabel;
}
function mh(e, t, n) {
  return e * I.label.line + (t > 0 ? Bt.subGap + t * n.line : 0);
}
function Hw(e, t, n) {
  const s = Gw(e, t);
  let o = 0, i = 1, r = 0;
  for (const c of e.variants(t, "label")) {
    const h = te(c, I.label, Bt.maxText, n);
    i = Math.max(i, h.length), o = Math.max(o, We(h, I.label, n));
  }
  for (const c of e.variants(t, "sublabel")) {
    const h = te(c, s, Bt.maxText, n);
    r = Math.max(r, h.length), o = Math.max(o, We(h, s, n));
  }
  o = Math.ceil(o);
  const a = Math.ceil(Math.max(Bt.minWidth, 2 * Bt.padX + o) / 2) * 2, l = Math.ceil(Math.max(Bt.minHeight, 2 * Bt.padY + mh(i, r, s)) / 2) * 2;
  return { id: t, width: a, height: l, textWidth: o, subStyle: s };
}
function Bw(e, t) {
  if (e === void 0) return { width: vt.dotWidth, height: vt.dotHeight, lines: [] };
  const n = te(e, I.packet, vt.maxText, t);
  return { width: Math.ceil(We(n, I.packet, t)) + 2 * vt.padX, height: n.length * I.packet.line + 2 * vt.padY, lines: n };
}
function Uw(e, t) {
  const n = /* @__PURE__ */ new Map();
  let s = Bt.minHeight;
  for (const c of e.stages) {
    const h = Hw(e, c, t);
    n.set(c, h), s = Math.max(s, h.height);
  }
  for (const c of n.values()) c.height = s;
  const o = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
  for (const c of e.lanes) {
    let h = 0, d = 1;
    for (const u of e.variants(c, "label")) {
      const f = te(u, I.groupLabel, ht.maxText, t);
      d = Math.max(d, f.length), h = Math.max(h, We(f, I.groupLabel, t));
    }
    o.set(c, { width: Math.ceil(h), lines: d, height: Math.max(ht.title, d * I.groupLabel.line + 2 * ht.titleTop), marked: e.marked(c) }), i.set(c, Math.max(0, ...e.variants(c, "badge").map((u) => xe(u, t))));
  }
  const r = e.cursorPositions(), a = /* @__PURE__ */ new Set();
  for (let c = 1; c < r.length; c++) {
    const h = r[c - 1] ?? -1, d = r[c] ?? -1;
    for (let u = h + 1; u <= d; u++) a.add(u);
  }
  const l = /* @__PURE__ */ new Map();
  for (const c of e.stages) l.set(c, Math.max(0, ...e.variants(c, "badge").map((h) => xe(h, t))));
  return { model: e, measure: t, boxes: n, stageHeight: s, token: Bw(e.scene.item, t), titles: o, badges: i, stageBadges: l, hasEnd: r.includes(e.count), traversed: a };
}
function gh(e, t) {
  const n = e.boxes.get(t)?.width ?? 0, s = e.stageBadges.get(t) ?? 0;
  return Math.max(n, s > 0 ? s - kn.overhang + Bt.glyph + Bt.badgeClear : 0);
}
function bh(e) {
  return Math.max(e.token.width - ue.gap + 2 * vt.spill, Bt.minWidth);
}
function vh(e, t) {
  return e.y + e.height + vt.gap + t.height / 2;
}
function zi(e) {
  return e.stageHeight + vt.gap + e.token.height + vt.below;
}
function fo(e) {
  return Math.max(0, ...e.badges.values());
}
function po(e) {
  let t = 0;
  for (const n of e.titles.values()) t = Math.max(t, ht.labelPad + n.width + (n.marked ? ht.markRoom : 0));
  return t;
}
function yh(e) {
  return e.hasLanes ? e.lanes.filter((t) => e.stagesOf(t).length === 0) : [];
}
function wh(e, t) {
  return e.stages.map((n, s) => {
    const o = Math.floor(s / t), i = s % t, r = o % 2 === 0 ? 1 : -1;
    return { id: n, block: o, column: r > 0 ? i : t - 1 - i, dir: r };
  });
}
function Vw(e, t) {
  const n = Math.ceil(e.count / t), s = wh(e, t), o = [], i = [], r = yh(e);
  let a = [];
  for (let l = 0; l < n; l++) {
    const c = s.filter((f) => f.block === l);
    let h = e.hasLanes ? e.lanes.filter((f) => c.some((p) => e.laneOf(p.id) === f) || l === 0 && r.includes(f)) : [null];
    const d = c[0], u = l > 0 ? e.laneOf(e.stages[l * t - 1] ?? "") : null;
    if (e.hasLanes && d && u !== null) {
      const f = a.length - 1 - a.indexOf(u), p = e.laneOf(d.id), m = [...h].reverse();
      f + m.indexOf(p) < f + h.indexOf(p) && (h = m);
    }
    h.forEach((f, p) => {
      const m = i.length, g = c.filter((b) => f === null || e.laneOf(b.id) === f);
      for (const b of g) o.push({ id: b.id, row: m, column: b.column, dir: b.dir });
      i.push({ lane: f, rows: g.length > 0 || f === null ? [m] : [], gap: f === null ? ue.rowGap : p === 0 && l > 0 ? ht.blockGap : ht.gap });
    }), a = h;
  }
  return o.sort((l, c) => e.position(l.id) - e.position(c.id)), { cells: o, parts: i };
}
function qw(e, t, n) {
  const s = wh(e, t), o = /* @__PURE__ */ new Map(), i = s.map((c, h) => {
    const d = e.laneOf(c.id) ?? "", u = o.get(d) ?? [], f = [c.column], p = c.column + c.dir;
    n && h === s.length - 1 && p >= 0 && p < t && f.push(p);
    let m = u.findIndex((g) => f.every((b) => !g.has(b)));
    m < 0 && (u.push(/* @__PURE__ */ new Set()), m = u.length - 1);
    for (const g of f) u[m]?.add(g);
    return o.set(d, u), { ...c, lane: d, sub: m };
  }), r = [], a = /* @__PURE__ */ new Map();
  let l = 0;
  for (const c of e.lanes) {
    const h = [];
    (o.get(c) ?? []).forEach((d, u) => {
      a.set(`${c}\0${String(u)}`, l), h.push(l++);
    }), r.push({ lane: c, rows: h, gap: ht.gap });
  }
  return { cells: i.map((c) => ({ id: c.id, row: a.get(`${c.lane}\0${String(c.sub)}`) ?? 0, column: c.column, dir: c.dir })), parts: r };
}
function Xw(e, t) {
  const n = [], s = [];
  let o = 0, i = 0, r = 1;
  e.stages.forEach((a, l) => {
    const c = e.laneOf(a), h = l > 0 ? e.stages[l - 1] : void 0, d = h === void 0 || e.laneOf(h) !== c;
    if (h !== void 0) {
      const f = i + r;
      f >= 0 && f < t ? (i = f, d && o++) : (o++, r = -r);
    }
    d && s.push({ lane: c, rows: [], gap: ht.gap });
    const u = s[s.length - 1];
    u.rows.includes(o) || u.rows.push(o), n.push({ id: a, row: o, column: i, dir: r });
  });
  for (const a of yh(e)) s.push({ lane: a, rows: [], gap: ht.gap });
  return { cells: n, parts: s };
}
function Yw(e, t, n) {
  const { model: s, token: o } = e, i = s.hasLanes, { cells: r, parts: a } = n === "runs" ? Xw(s, t) : n === "whole" ? qw(s, t, e.hasEnd) : Vw(s, t), l = new Array(t).fill(bh(e));
  for (const X of r) l[X.column] = Math.max(l[X.column] ?? 0, gh(e, X.id));
  const c = o.width + vt.slot, h = -12;
  if (i && t >= 2) {
    const X = h + po(e) + ht.clear - (c + ue.gap / 2);
    X > (l[0] ?? 0) && (l[0] = Math.ceil(X));
  }
  const d = [];
  let u = c;
  for (let X = 0; X < t; X++)
    d.push(u), u += (l[X] ?? 0) + ue.gap;
  const f = u - ue.gap, p = r[r.length - 1], m = (X) => (d[X] ?? 0) + (l[X] ?? 0);
  let g = f;
  e.hasEnd && p && p.dir > 0 && p.column === t - 1 && (g = f + vt.slot + o.width);
  let b = g + ht.padX;
  if (i) {
    const X = t >= 2 ? (d[t - 1] ?? 0) - ue.gap / 2 : (d[0] ?? 0) + (l[0] ?? 0) / 2;
    b = Math.max(b, X + ht.clear + ht.badgeEnd + fo(e)), b = Math.max(b, h + po(e) + ht.clear + ht.badgeEnd + fo(e));
  }
  const y = /* @__PURE__ */ new Map(), k = /* @__PURE__ */ new Map();
  let v = 0;
  a.forEach((X, K) => {
    if (K > 0 && (v += X.gap), X.lane === null) {
      for (const E of X.rows)
        y.set(E, v + ue.top), v += ue.top + zi(e);
      return;
    }
    const xt = e.titles.get(X.lane)?.height ?? ht.title;
    let J = v + xt;
    for (const E of X.rows)
      y.set(E, J + ht.top), J += ht.top + zi(e);
    X.rows.length === 0 && (J += ht.top + e.stageHeight / 2);
    const tt = J + ht.bottom;
    k.set(X.lane, [...k.get(X.lane) ?? [], { rect: { x: h, y: v, width: b - h, height: tt - v }, title: xt }]), v = tt;
  });
  const w = /* @__PURE__ */ new Map();
  for (const X of r) w.set(X.id, { x: d[X.column] ?? 0, y: y.get(X.row) ?? 0, width: l[X.column] ?? 0, height: e.stageHeight });
  const M = (X) => w.get(X) ?? { x: 0, y: 0, width: 0, height: 0 }, z = (X) => {
    const K = M(X);
    return { x: K.x + K.width / 2, y: vh(K, o) };
  }, S = r[0], R = [{ x: (d[0] ?? 0) - vt.slot - o.width / 2, y: S ? z(S.id).y : 0 }];
  for (const X of s.stages) R.push(z(X));
  if (p) {
    const X = M(p.id);
    R.push({ x: p.dir > 0 ? X.x + X.width + vt.slot + o.width / 2 : X.x - vt.slot - o.width / 2, y: z(p.id).y });
  }
  const _ = [], A = [], P = i ? h : d[0] ?? 0, G = i ? b : f, N = [...w.values()], lt = (X, K, xt) => {
    const J = { x: X - o.width / 2 - vt.halo, y: Math.min(K, xt) - o.height / 2 - vt.halo, width: o.width + 2 * vt.halo, height: Math.abs(xt - K) + o.height + 2 * vt.halo };
    return !N.some((tt) => J.x < tt.x + tt.width && tt.x < J.x + J.width && J.y < tt.y + tt.height && tt.y < J.y + J.height);
  }, it = m(t - 1) + vt.swing + o.width / 2, et = (d[0] ?? 0) - vt.swing - o.width / 2, rt = (X, K) => {
    const J = K.y > X.y ? [[X, { x: X.x, y: K.y }, K], [X, { x: K.x, y: X.y }, K]] : [[X, { x: K.x, y: X.y }, K], [X, { x: X.x, y: K.y }, K]];
    for (const E of J) {
      const U = E[1];
      if (lt(U.x, X.y, K.y)) return E;
    }
    const tt = Math.abs(it - (X.x + K.x) / 2) < Math.abs(et - (X.x + K.x) / 2) ? it : et;
    return [X, { x: tt, y: X.y }, { x: tt, y: K.y }, K];
  };
  let st = 0;
  _.push([R[0], R[1]]);
  for (let X = 1; X < r.length; X++) {
    const K = r[X - 1], xt = r[X];
    if (!K || !xt) continue;
    const J = z(K.id), tt = z(xt.id), E = M(K.id), U = M(xt.id), nt = E.y + E.height / 2, Q = U.y + U.height / 2;
    if (K.column !== xt.column) {
      _.push(J.y === tt.y ? [J, tt] : rt(J, tt));
      const F = K.dir > 0 ? E.x + E.width : E.x, H = K.dir > 0 ? U.x : U.x + U.width, at = (F + H) / 2;
      A.push({ from: K.id, to: xt.id, points: nt === Q ? [{ x: F, y: nt }, { x: H, y: Q }] : [{ x: F, y: nt }, { x: at, y: nt }, { x: at, y: Q }, { x: H, y: Q }] });
      continue;
    }
    st++;
    const x = K.dir, j = x > 0 ? m(K.column) + vt.swing + o.width / 2 : (d[K.column] ?? 0) - vt.swing - o.width / 2;
    _.push([J, { x: j, y: J.y }, { x: j, y: tt.y }, tt]);
    const W = x > 0 ? E.x + E.width : E.x, D = x > 0 ? U.x + U.width : U.x, B = x > 0 ? G + _i.turn : P - _i.turn;
    A.push({ from: K.id, to: xt.id, points: [{ x: W, y: nt }, { x: B, y: nt }, { x: B, y: Q }, { x: D, y: Q }] });
  }
  p && _.push([z(p.id), R[R.length - 1]]);
  const dt = new Set(r.map((X) => X.row)).size;
  return { stages: w, lanes: k, connectors: A, places: R, legs: _, columns: t, rows: dt, turns: st, mode: n };
}
function Kw(e) {
  const { model: t, token: n } = e, s = t.hasLanes, o = n.width + vt.slot;
  let i = Math.max(bh(e), ...t.stages.map((z) => gh(e, z)));
  const r = -12;
  if (s) {
    const z = 2 * (r + po(e) + ht.clear - o);
    z > i && (i = Math.ceil(z / 2) * 2);
  }
  const a = o, l = a + i / 2, c = a + i;
  let h = c + ht.padX;
  s && (h = Math.max(h, l + ht.clear + ht.badgeEnd + fo(e)), h = Math.max(h, r + po(e) + ht.clear + ht.badgeEnd + fo(e)), e.hasEnd && (h = Math.max(h, c + vt.slot + n.width + ht.padX)));
  const d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map();
  let f = 0;
  const p = (z, S) => (d.set(z, { x: a, y: S, width: i, height: e.stageHeight }), S + zi(e));
  if (s) {
    const z = [];
    for (const S of t.stages) {
      const R = t.laneOf(S) ?? "", _ = z[z.length - 1];
      _ && _.lane === R ? _.ids.push(S) : z.push({ lane: R, ids: [S] });
    }
    for (const S of t.lanes) t.stagesOf(S).length === 0 && z.push({ lane: S, ids: [] });
    for (const S of z) {
      const R = e.titles.get(S.lane)?.height ?? ht.title;
      let _ = f + R;
      for (const P of S.ids) _ = p(P, _ + ht.top);
      S.ids.length === 0 && (_ += ht.top + e.stageHeight / 2);
      const A = _ + ht.bottom;
      u.set(S.lane, [...u.get(S.lane) ?? [], { rect: { x: r, y: f, width: h - r, height: A - f }, title: R }]), f = A + ht.gap;
    }
  } else
    for (const z of t.stages) f = p(z, f + ue.top) + ue.columnGap;
  const m = (z) => {
    const S = d.get(z) ?? { y: 0, height: 0 };
    return { x: l, y: vh(S, n) };
  }, g = t.stages, b = m(g[0] ?? ""), y = m(g[g.length - 1] ?? ""), k = [{ x: a - vt.slot - n.width / 2, y: b.y }, ...g.map(m), { x: c + vt.slot + n.width / 2, y: y.y }], v = [[k[0], b]], w = [], M = a - vt.swing - n.width / 2;
  for (let z = 1; z < g.length; z++) {
    const S = g[z - 1] ?? "", R = g[z] ?? "", _ = m(S), A = m(R);
    v.push([_, { x: M, y: _.y }, { x: M, y: A.y }, A]);
    const P = d.get(S) ?? { y: 0, height: 0 }, G = d.get(R) ?? { y: 0 };
    w.push({ from: S, to: R, points: [{ x: l, y: P.y + P.height }, { x: l, y: G.y }] });
  }
  return v.push([y, k[k.length - 1]]), { stages: d, lanes: u, connectors: w, places: k, legs: v, columns: 1, rows: g.length, turns: 0, mode: "column" };
}
function Ha(e, t) {
  return { x: e.x - t.width / 2 - vt.halo, y: e.y - t.height / 2 - vt.halo, width: t.width + 2 * vt.halo, height: t.height + 2 * vt.halo };
}
function Jw(e, t, n) {
  const { token: s } = e, o = [];
  for (const p of t.stages.values()) o.push({ x: p.x - Bt.overhang, y: p.y - Bt.overhang, width: p.width + 2 * Bt.overhang, height: p.height + 2 * Bt.overhang });
  for (const p of t.lanes.values()) for (const m of p) o.push(m.rect);
  for (const p of t.connectors) for (const m of p.points) o.push({ x: m.x - 2, y: m.y - 2, width: 4, height: 4 });
  const i = /* @__PURE__ */ new Set([0, ...t.places.map((p, m) => m).filter((p) => p > 0 && p <= e.model.count)]);
  e.hasEnd && i.add(e.model.count + 1);
  for (const p of i) {
    const m = t.places[p];
    m && o.push(Ha(m, s));
  }
  t.legs.forEach((p, m) => {
    if (e.traversed.has(m))
      for (const g of p) o.push(Ha(g, s));
  });
  const r = ye(o), a = ue.margin - r.x, l = ue.margin - r.y, c = (p) => ({ x: p.x + a, y: p.y + l }), h = (p) => ({ x: p.x + a, y: p.y + l, width: p.width, height: p.height }), d = /* @__PURE__ */ new Map();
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
    bounds: { x: 0, y: 0, width: r.width + 2 * ue.margin, height: r.height + 2 * ue.margin }
  };
}
function Qw(e, t, n) {
  return t <= 1 || n === "column" ? Kw(e) : Yw(e, t, n);
}
function t0(e) {
  const t = [];
  for (let n = 1; n <= e; n++) {
    const s = Math.ceil(e / n);
    t.includes(s) || t.push(s);
  }
  return t;
}
function Ba(e, t) {
  return e.turns - t.turns || t.zoom - e.zoom || t.columns - e.columns;
}
function e0(e) {
  const t = (i) => i.reduce((r, a) => a.zoom > r.zoom ? a : r), n = e.filter((i) => i.zoom >= Ei);
  if (n.length > 0) {
    const i = Math.min(...n.map((l) => l.split)), r = n.filter((l) => l.split === i), a = t(r).zoom * Fa.keep;
    return [...r.filter((l) => l.zoom >= a)].sort(Ba)[0];
  }
  const s = t(e);
  return [...e.filter((i) => i.zoom >= s.zoom / Fa.tie)].sort((i, r) => i.split - r.split || Ba(i, r))[0] ?? s;
}
function n0(e, t, n) {
  const s = Uw(e, t), o = bs(e.scene.steps.flatMap((a) => a.title !== void 0 ? [a.title] : []), ct.height * n, t), i = [], r = (a, l) => {
    const c = Jw(s, Qw(s, a, l), n);
    i.push({ layout: c, zoom: Ww(c.bounds.width, c.bounds.height, n, o), split: c.split, turns: c.turns, columns: c.columns });
  };
  for (const a of t0(e.count))
    a <= 1 || (r(a, "blocks"), e.hasLanes && (r(a, "runs"), r(a, "whole")));
  return r(1, "column"), i;
}
function xh(e, t, n) {
  return e0(n0(e, t, n)).layout;
}
function s0(e, t) {
  const n = e.places.length - 2, s = Math.max(-1, Math.min(n, t)), o = Math.floor(s);
  return s - o < 1e-9 ? Hs(e, o) : new ms(e.legs[o + 1] ?? []).at(s - o).point;
}
function Hs(e, t) {
  return e.places[Math.max(0, Math.min(e.places.length - 1, t + 1))] ?? { x: 0, y: 0 };
}
const o0 = [
  { name: "stage", line: !1, hideable: !1, patch: { status: dn, badge: !0, label: !0, sublabel: !0 } },
  { name: "lane", line: !1, hideable: !1, patch: { status: null, badge: !0, label: !0, sublabel: !1 } }
], Ze = "start", Bn = "end";
class rr {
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
  index = new Io(o0);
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
    let n = Ze;
    for (const s of this.scene.steps)
      s.at !== void 0 && this.isPlace(s.at) && (n = s.at), t.push(this.position(n));
    return t;
  }
}
const kh = { bold: [1, 1.05, 1.1, 1.15, 1.2], regularShare: 0.6 };
function i0(e) {
  const t = 1 + (e - 1) * kh.regularShare;
  return {
    width(n, s) {
      const o = io.width(n, s);
      return s.family === "mono" ? o : o * (s.weight >= 600 ? e : t);
    }
  };
}
const r0 = kh.bold.map(i0), es = /* @__PURE__ */ new Map(), a0 = 64, Ko = { label: 16, sublabel: 18 };
function l0(e, t, n) {
  return {
    width: (e * Ei + 2 * ct.pad) / ct.width * ee.width,
    height: (t * Ei + 2 * ct.pad + n) / ct.height * ee.height
  };
}
function Ua(e) {
  const t = e.stages.flatMap((n) => [...e.variants(n, "label"), ...e.variants(n, "sublabel")]).sort((n, s) => s.length - n.length || n.localeCompare(s)).slice(0, 3);
  return t.length > 0 ? ` (the longest: ${wt(t)})` : "";
}
function c0(e) {
  const t = new rr(e), n = e.steps.flatMap((r) => r.title !== void 0 ? [r.title] : []), s = (r) => Math.max(r.width / ee.width, r.height / ee.height);
  let o = { width: 0, height: 0 };
  for (const r of r0) {
    const a = xh(t, r, Oi), l = l0(a.bounds.width, a.bounds.height, bs(n, ct.width, r));
    s(l) > s(o) && (o = l);
  }
  const i = 'Steps whose "camera" names only a few stages still show those readable.';
  return t.hasLanes ? {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: use fewer stages or merge routine stages into one, so that a row of lanes holds fewer of them, and keep labels to about ${String(Ko.label)} characters so that each stage stays one column wide${Ua(t)}. ${i}`,
    lower: `Make the pipeline lower: keep labels to about ${String(Ko.label)} characters and sublabels to about ${String(Ko.sublabel)} so that each fits on one line, use fewer lanes or fewer stages, or let the item come back to a lane less often. ${i}`
  } : {
    width: o.width,
    height: o.height,
    narrower: `Make the pipeline narrower: shorten the longest stage labels and sublabels${Ua(t)} and the item, or merge routine stages into one. ${i}`,
    lower: `Make the pipeline lower: use fewer stages, or shorter labels and sublabels that fit on one line. ${i}`
  };
}
function h0(e) {
  const t = JSON.stringify(e), n = es.get(t);
  if (n) return n;
  const s = c0(e);
  if (es.size >= a0) {
    const o = es.keys().next().value;
    o !== void 0 && es.delete(o);
  }
  return es.set(t, s), s;
}
const Nn = {
  stages: { recommended: 8, hard: 16 },
  lanes: { recommended: 3, hard: 5 },
  item: { recommended: 28, hard: 60 }
}, mo = "token";
function u0(e, t, n) {
  return e >= n || t < e ? "ok" : t === e ? "active" : "idle";
}
function $h(e) {
  return {
    initial: () => ({ at: Ze, position: -1 }),
    lasting: (t, n, s) => {
      const o = n.at !== void 0 && e.isPlace(n.at) ? n.at : t.at, i = e.position(o);
      return e.stages.forEach((r, a) => {
        const l = s.get(r);
        l && (l.status = u0(i, a, e.count));
      }), o === t.at ? t : { at: o, position: i };
    },
    moment: () => null,
    nameable: (t, n) => {
      if (n !== "show" && n !== "hide") return;
      const s = e.get(t)?.type ?? "stage";
      return {
        message: `${T(t)} is ${Sn(s)}, and a pipeline draws every stage and lane at every step, so "${n}" cannot name it.`,
        hint: `Remove ${T(t)} from "${n}". Move the item with "at", set a skipped stage's status to "off", or leave a stage out of the scene.`
      };
    },
    seeds: (t) => {
      const { prev: n, cur: s } = t;
      if (n.lasting.at === s.lasting.at) return [];
      const o = s.lasting.at, i = o !== Ze && o !== Bn && e.isStage(o) ? [o] : [];
      return [{ id: mo, kind: "token", targets: i, stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: Et.main, arrives: i }], self: null } }];
    },
    carries: (t, n, s) => n === "status" && e.isStage(t) && s.prev.lasting.at !== s.cur.lasting.at ? mo : void 0
  };
}
function d0(e, t, n) {
  for (const r of e.index.duplicates)
    n.error([...r.path, "id"], `The id ${T(r.id)} is already used at ${sn(r.first)}.`, "Ids are unique in the whole scene, stages and lanes together. Rename one of the two.");
  Je(n, ["stages"], t.stages.length, Nn.stages, "stages in a pipeline", "Merge routine steps into one stage and keep separate stages for what the story is about.");
  const s = t.lanes;
  s !== void 0 && Je(n, ["lanes"], s.length, Nn.lanes, "lanes in a pipeline", "Put stages that run in the same place into one lane."), Ft(n, ["item"], t.item, Nn.item, "The item");
  const o = (s ?? []).map((r) => r.id), i = t.stages.map((r) => r.id);
  s !== void 0 && s.length === 0 && n.error(["lanes"], '"lanes" is empty.', 'Remove "lanes" for a pipeline without lanes, or add the lanes its stages run in and name one in each stage.'), (s ?? []).forEach((r, a) => ve(n, ["lanes", a], r)), t.stages.forEach((r, a) => {
    const l = ["stages", a];
    if (ve(n, l, r), (r.id === Ze || r.id === Bn) && n.error([...l, "id"], `A stage may not have the id ${T(r.id)}: "at": ${T(r.id)} names the place ${r.id === Ze ? "before the first stage" : "after the last stage"}.`, `Rename the stage, for example ${T(`${r.id}-${r.label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").split("-").filter((c) => c !== r.id && c.length > 3).pop() ?? "stage"}`)}, and use the new id in the steps.`), r.lane === void 0) {
      s !== void 0 && s.length > 0 && n.error([...l, "lane"], 'Missing "lane": the scene has "lanes", so every stage names the lane that holds it.', `Add "lane" with one of ${wt(o)}, or remove "lanes" from the scene.`);
      return;
    }
    if (s === void 0) {
      n.error([...l, "lane"], `No lane with id ${T(r.lane)}: the scene has no "lanes".`, `Add "lanes" with a lane whose id is ${T(r.lane)}, or remove "lane" from this stage.`);
      return;
    }
    if (!o.includes(r.lane)) {
      if (i.includes(r.lane)) {
        n.error([...l, "lane"], `${T(r.lane)} is a stage, not a lane.`, o.length > 0 ? `Lanes: ${wt(o)}.` : 'Add the lane to "lanes".');
        return;
      }
      s.length > 0 && n.error([...l, "lane"], `No lane with id ${T(r.lane)}.`, oe(r.lane, o) ?? `Lanes: ${wt(o)}.`);
    }
  });
}
function f0(e, t, n) {
  const s = [Ze, Bn, ...e.stages];
  t.steps.forEach((o, i) => {
    const r = o.at;
    if (r === void 0 || e.isPlace(r)) return;
    const a = ["steps", i, "at"], l = e.get(r), c = `"at" takes "start", "end" or the id of a stage: ${wt(e.stages.filter((h) => h !== Ze && h !== Bn))}.`;
    if (r === "") {
      n.error(a, '"at" is empty.', c);
      return;
    }
    if (l?.type === "lane") {
      n.error(a, `${T(r)} is a lane, not a stage, so the item cannot stand on it.`, `Name a stage of that lane: ${wt(e.stagesOf(r))}. ${c}`);
      return;
    }
    n.error(a, `No stage with id ${T(r)}.`, oe(r, s) ?? c);
  });
}
function p0(e, t, n) {
  const s = n.sink, o = new rr(t);
  d0(o, t, s), Ft(s, ["title"], t.title, Y.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, Y.summary, "The summary"), Po(s, t.steps.length, n.inDeck), f0(o, t, s);
  const r = new fn(o.index, t.steps, $h(o)).refs(s);
  t.steps.forEach((a, l) => r.checkCommon(l, a));
}
function Bs(e) {
  return { from: e, to: e, travel: !1, fraction: 1, position: e, out: 0, in: 1 };
}
function m0(e, t, n, s, o) {
  const i = n.byId.get(mo);
  if (!i || e === t) return Bs(t);
  const r = ne(i, s);
  if (o === "reduced") return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - r, in: r };
  if (t < e) return { from: e, to: t, travel: !1, fraction: r, position: t, out: 1 - mt(2 * r), in: mt(2 * r - 1) };
  if (r >= 1) return Bs(t);
  if (r <= 0) return Bs(e);
  const a = be(r);
  return { from: e, to: t, travel: !0, fraction: a, position: e + (t - e) * a, out: 0, in: 1 };
}
function g0(e, t, n, s) {
  if (s !== "full") return !1;
  const o = t.state(n);
  return o.pulse.length > 0 ? !0 : e.stages.some((i) => o.objects.get(i)?.status === "busy");
}
function b0(e, t, n) {
  return e === t ? mt(n - t) : e > t ? mt(n - (e - 1)) : null;
}
function v0(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = t.objectFrames(n, r, o, i, () => 1), h = a.lasting.position, d = l.lasting.position, u = o.byId.get(mo);
  if (u && i === "full" && d > h) {
    const f = h + (d - h) * be(ne(u, r));
    e.stages.forEach((p, m) => {
      const g = c.get(p);
      if (!g || g.status.from === g.status.to || m > d || a.set.get(p)?.status !== l.set.get(p)?.status) return;
      const b = b0(m, h, f);
      b !== null && c.set(p, { ...g, status: { ...g.status, p: b } });
    });
  }
  return {
    common: t.commonFrame(n, r, o, i),
    loops: g0(e, t, n, i),
    step: n,
    t: r,
    motion: i,
    objects: c,
    token: m0(h, d, o, r, i),
    busyPhase: Qi(r, i)
  };
}
function Va(e, t, n, s, o) {
  const i = e.state(t), r = e.settled(t, n, s, o);
  return { common: r.common, step: t, t: 0, motion: s, objects: r.objects, token: Bs(i.lasting.position), busyPhase: 0 };
}
function y0(e, t) {
  return e.objects.get(t)?.label ?? t;
}
function Mh(e, t) {
  const s = e.get(t)?.type === "lane" ? e.scene.lanes?.find((i) => i.id === t) : e.scene.stages.find((i) => i.id === t), o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function w0(e, t, n, s) {
  const o = e.position(t), i = [], r = e.stages[o - 1], a = e.stages[o + 1];
  r !== void 0 && n.drawn.has(r) && i.push({ role: "after", id: r, label: n.label(r) }), a !== void 0 && n.drawn.has(a) && i.push({ role: "before", id: a, label: n.label(a) });
  const l = e.laneOf(t), c = [];
  l !== null && n.drawn.has(l) && (i.push({ role: "inside", id: l, label: n.label(l) }), c.push(`in lane ${T(n.label(l))}`));
  const h = [`It is stage ${String(o + 1)} of ${String(e.count)}.`];
  if (s.lasting.position === o) {
    const d = e.scene.item;
    h.push(d !== void 0 ? `The item ${T(d)} is at this stage now.` : "The item is at this stage now.");
  }
  return { type: "stage", noun: "Stage", ...Mh(e, t), where: c, told: ["inside"], relations: i, sentences: h };
}
function x0(e, t, n) {
  const s = e.stagesOf(t).filter((o) => n.drawn.has(o)).map((o) => ({ role: "contains", id: o, label: n.label(o) }));
  return { type: "lane", noun: "Lane", ...Mh(e, t), relations: s };
}
function k0(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => [...t.lanes.filter((s) => n.has(s)), ...t.stages.filter((s) => n.has(s))],
    label: (n, s) => y0(s, n),
    facts: (n, s) => {
      const o = s.state, i = t.get(n)?.type;
      return i === "stage" ? w0(t, n, s, o) : i === "lane" ? x0(t, n, s) : void 0;
    }
  };
}
function $0(e, t, n) {
  const s = e.state(Math.max(-1, Math.min(e.stepCount - 1, n.step))), o = [];
  for (const i of e.model.lanes)
    if (s.drawn.has(i))
      for (const r of t.lanes.get(i) ?? []) o.push({ id: i, form: "body", rect: r.rect, radius: ht.radius });
  for (const i of e.model.stages) {
    const r = t.stages.get(i);
    r && s.drawn.has(i) && o.push({ id: i, form: "body", rect: r, radius: Bt.radius });
  }
  return o;
}
const M0 = 9, Ce = { stage: 6, glyph: M0, label: 3 }, qa = { stage: 10, lane: 4 }, go = 9;
class S0 {
  constructor(t, n, s, o, i, r, a) {
    this.id = s, this.rect = o, this.box = i, this.env = r, this.body = Vt(0, 0, o.width, o.height, Bt.radius), this.root = O(t, "g", { class: "rv-pipe-stage", "data-id": s, transform: Jt(o.x, o.y) }, n), this.rings = new Ge(t, O(t, "g", {}, this.root)), this.fill = O(t, "path", { class: "rv-body", d: this.body }, this.root), this.hatch = O(t, "path", { class: "rv-hatch-fill", d: this.body, fill: a }, this.root);
    for (let d = 0; d < 2; d++) this.outlines.push({ el: O(t, "path", { class: "rv-outline", d: this.body }, this.root), mark: void 0 });
    const l = O(t, "g", {}, this.root);
    this.labels = [0, 1].map(() => new Qt(t, l, "rv-label", I.label, r.measure));
    const c = O(t, "g", {}, this.root), h = i.subStyle.family === "mono" ? "rv-sublabel rv-mono" : "rv-sublabel";
    this.subs = [0, 1].map(() => new Qt(t, c, h, i.subStyle, r.measure)), this.mark = new we(t, this.root, Fe, (d, u) => ({ element: ln(d, u), dots: [] })), this.status = new we(t, this.root, dn, (d, u) => u === "idle" ? null : Co(d, u)), this.badge = new Vn(t, this.root, r);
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
    return o === void 0 && (o = te(t, n ? this.box.subStyle : I.label, this.box.textWidth, this.env.measure).length, this.lineCache.set(s, o)), o;
  }
  draw(t, n) {
    const s = t.visible * ke(t);
    if (q(this.root, s), s <= 0) return;
    const o = this.rect.width, i = this.rect.height, r = ie(t.status, "off"), a = ie(t.mark, "removed");
    q(this.fill, 1 - r), q(this.hatch, ie(t.status, "error")), jt(t.mark).forEach(([f, p], m) => {
      const g = this.outlines[m];
      g && (g.mark !== f && (g.mark = f, C(g.el, "class", `rv-outline${f ? ` rv-m-${f}` : ""}`)), q(g.el, p));
    });
    const l = mh(Math.max(1, this.lines(t.label.to, !1)), this.lines(t.sublabel.to, !0), this.box.subStyle), c = (i - l) / 2, h = o / 2, d = r > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(r * 100)}%, var(--rv-text))` : null;
    jt(t.label).forEach(([f, p], m) => {
      const g = this.labels[m];
      g && (g.set(f, { x: h, y: c, anchor: "middle", width: this.box.textWidth, line: I.label.line }), g.opacity(p), g.strike(a), g.fill(d));
    });
    const u = c + Math.max(1, this.lines(t.label.to, !1)) * I.label.line + Bt.subGap;
    jt(t.sublabel).forEach(([f, p], m) => {
      const g = this.subs[m];
      g && (g.set(f, { x: h, y: u, anchor: "middle", width: this.box.textWidth, line: this.box.subStyle.line }), g.opacity(p));
    }), this.status.draw(t.status, { x: 0, y: 0, scale: 1 }, n), this.mark.draw(t.mark, { x: 0, y: i, scale: 1 }, 0), this.badge.draw(t.badge, { x: o, y: 0, scale: 1, align: "end" }), this.rings.draw(t.pulses, (f) => ({ d: Vt(-f, -f, o + 2 * f, i + 2 * f, Bt.radius + f) }));
  }
  badgeRect(t) {
    if (t === null) return null;
    const n = xe(t, this.env.measure);
    return { x: this.rect.x + this.rect.width + 8 - n, y: this.rect.y - go - 1, width: n, height: 2 * go + 2 };
  }
  cornerRects() {
    const t = this.rect;
    return [
      { x: t.x - Ce.glyph, y: t.y - Ce.glyph, width: 2 * Ce.glyph, height: 2 * Ce.glyph },
      { x: t.x - Ce.glyph, y: t.y + t.height - Ce.glyph, width: 2 * Ce.glyph, height: 2 * Ce.glyph }
    ];
  }
}
class _0 {
  constructor(t, n, s, o, i, r) {
    this.id = s, this.list = o, this.titleWidth = i, this.root = O(t, "g", { class: "rv-lane", "data-id": s }, n), this.parts = o.map((a) => {
      const l = new Ge(t, O(t, "g", {}, this.root)), c = a.rect, h = { x: c.x, y: c.y, width: c.width, height: c.height, rx: ht.radius };
      O(t, "rect", { ...h, class: "rv-group-frame rv-group-fill" }, this.root);
      const d = [0, 1].map(() => ({ el: O(t, "rect", { ...h, class: "rv-group-frame rv-group-outline" }, this.root), mark: void 0 })), u = [0, 1].map(() => new Qt(t, this.root, "rv-group-label", I.groupLabel, r.measure));
      return { part: a, outlines: d, labels: u, rings: l };
    }), this.mark = new we(t, this.root, Fe, (a, l) => ({ element: ln(a, l), dots: [] })), this.badge = new Vn(t, this.root, r);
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
    const s = ie(t.mark, "removed");
    for (const r of this.parts) {
      const a = r.part.rect;
      jt(t.mark).forEach(([l, c], h) => {
        const d = r.outlines[h];
        d && (d.mark !== l && (d.mark = l, C(d.el, "class", `rv-group-frame rv-group-outline${l ? ` rv-m-${l}` : ""}`)), q(d.el, c));
      }), jt(t.label).forEach(([l, c], h) => {
        const d = r.labels[h];
        d && (d.set(l, { x: a.x + ht.labelPad, y: a.y + ht.titleTop, anchor: "start", width: ht.maxText, line: I.groupLabel.line }), d.opacity(c), d.strike(s), h === 1 && (this.titleWidth = Math.max(0, ...d.lineWidths())));
      }), r.rings.draw(t.pulses, (l) => ({ d: Vt(a.x - l, a.y - l, a.width + 2 * l, a.height + 2 * l, ht.radius + l) }));
    }
    const o = this.first.rect, i = o.y + ht.titleTop + I.groupLabel.line / 2;
    this.mark.draw(t.mark, { x: o.x + ht.labelPad + this.titleWidth + ht.markGap, y: i, scale: 0.9 }, 0), this.badge.draw(t.badge, { x: o.x + o.width - ht.badgeInset, y: i, scale: 1, align: "end" });
  }
  badgeRect(t, n) {
    if (t === null) return null;
    const s = xe(t, { width: (r, a) => n.width(r, a) }), o = this.first.rect, i = o.y + ht.titleTop + I.groupLabel.line / 2;
    return { x: o.x + o.width - ht.badgeEnd - s, y: i - go - 1, width: s, height: 2 * go + 2 };
  }
}
function E0(e, t) {
  const n = e[0];
  if (!n) return "";
  let s = `M${$(n.x)} ${$(n.y)}`;
  for (let i = 1; i < e.length - 1; i++) {
    const r = e[i - 1], a = e[i], l = e[i + 1], c = Math.hypot(a.x - r.x, a.y - r.y), h = Math.hypot(l.x - a.x, l.y - a.y), d = Math.min(t, c / 2, h / 2), u = { x: a.x - (a.x - r.x) / (c || 1) * d, y: a.y - (a.y - r.y) / (c || 1) * d }, f = { x: a.x + (l.x - a.x) / (h || 1) * d, y: a.y + (l.y - a.y) / (h || 1) * d };
    s += `L${$(u.x)} ${$(u.y)}Q${$(a.x)} ${$(a.y)} ${$(f.x)} ${$(f.y)}`;
  }
  const o = e[e.length - 1];
  return s += `L${$(o.x)} ${$(o.y)}`, s;
}
class O0 {
  constructor(t, n, s) {
    this.connector = s, this.root = O(t, "g", { class: "rv-connector" }, n);
    const o = s.points, i = o[o.length - 1], r = o[o.length - 2] ?? i, a = Math.hypot(i.x - r.x, i.y - r.y) || 1, l = (i.x - r.x) / a, c = (i.y - r.y) / a, h = { x: i.x - l * Mt.back, y: i.y - c * Mt.back }, d = { x: h.x - l * Mt.length, y: h.y - c * Mt.length }, u = [...o.slice(0, -1), { x: d.x + l, y: d.y + c }];
    O(t, "path", { class: "rv-edge-line", d: E0(u, _i.radius) }, this.root);
    const f = -c * Mt.half, p = l * Mt.half;
    O(t, "path", { class: "rv-arrow", d: `M${$(h.x)} ${$(h.y)}L${$(d.x + f)} ${$(d.y + p)}L${$(d.x - f)} ${$(d.y - p)}Z` }, this.root);
  }
  connector;
  root;
  draw(t, n) {
    const s = t ? ke(t) : 1, o = n ? ke(n) : 1;
    q(this.root, Math.min(s, o));
  }
}
class Xa {
  root;
  constructor(t, n, s) {
    this.root = O(t, "g", { class: "rv-token" }, n);
    const o = s.width, i = s.height, r = Vt(-o / 2, -i / 2, o, i, Math.min(i / 2, 10.5));
    O(t, "path", { class: "rv-token-halo", d: r }, this.root), O(t, "path", { class: "rv-token-shape", d: r }, this.root), s.lines.forEach((a, l) => {
      const c = O(t, "text", { class: "rv-token-text", "text-anchor": "middle", x: 0, y: -i / 2 + vt.padY + l * I.packet.line + I.packet.line / 2 + gs(I.packet.size) }, this.root);
      c.textContent = a;
    }), q(this.root, 0);
  }
  place(t, n) {
    if (!t || n <= 0) {
      q(this.root, 0);
      return;
    }
    C(this.root, "transform", Jt(t.x, t.y)), q(this.root, n);
  }
}
class z0 {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.aspect = Ga(n.aspect), this.layout = xh(t.model, n.measure, this.aspect), this.element = O(s, "g", { class: "rv-scene rv-pipeline" });
    const o = O(s, "defs", {}, this.element), i = `${n.idPrefix}-hatch`;
    this.pattern = O(s, "pattern", { id: i, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, o), O(s, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern), this.world = O(s, "g", { class: "rv-world" }, this.element), this.content = O(s, "g", { class: "rv-content" }, this.world);
    const r = O(s, "g", {}, this.content), a = O(s, "g", {}, this.content), l = O(s, "g", {}, this.content), c = O(s, "g", {}, this.content);
    for (const h of this.model.lanes) {
      const d = this.layout.lanes.get(h);
      d && d.length > 0 && this.lanes.set(h, new _0(s, r, h, d, this.layout.laneTitles.get(h)?.width ?? 0, n));
    }
    for (const h of this.layout.connectors) this.connectors.push(new O0(s, a, h));
    for (const h of this.model.stages) {
      const d = this.layout.stages.get(h), u = this.layout.boxes.get(h);
      d && u && this.stages.set(h, new S0(s, l, h, d, u, n, `url(#${i})`));
    }
    this.tokens = [new Xa(s, c, this.layout.token), new Xa(s, c, this.layout.token)];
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
    return Ga(t) === this.aspect;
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
      return o && o.length > 0 ? At(ye(o.map((i) => i.rect)), qa.lane) : void 0;
    }
    const s = this.layout.stages.get(t);
    return s ? At(ye([s, this.tokenRect(n.position)]), qa.stage) : void 0;
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const s = [];
    for (const o of t.ids) {
      const i = this.rectOf(o);
      i && s.push(i);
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
    const s = this.state(t), o = [], i = [];
    for (const [a, l] of this.stages) {
      o.push(At(l.rect, Ce.stage));
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null);
      c && o.push(At(c, 2)), o.push(...l.cornerRects());
    }
    for (const [a, l] of this.lanes) {
      o.push(...l.titleRects());
      const c = l.badgeRect(s.objects.get(a)?.badge ?? null, this.env.measure);
      c && o.push(At(c, 2));
    }
    for (const a of this.layout.connectors) i.push(a.points);
    o.push(At(this.tokenRect(s.lasting.position), Ce.label));
    const r = { rects: o, lines: i };
    return this.obstacleCache.set(t, r), r;
  }
  drawToken(t) {
    const [n, s] = this.tokens;
    if (t.travel) {
      n.place(s0(this.layout, t.position), 1), s.place(null, 0);
      return;
    }
    n.place(t.out > 0 ? Hs(this.layout, t.from) : null, t.out), s.place(Hs(this.layout, t.to), t.in);
  }
  draw(t, n) {
    Math.abs(n.zoom - this.zoom) < 2e-3 || (this.zoom = n.zoom, C(this.pattern, "patternTransform", `scale(${$(1 / Math.max(0.05, n.zoom))}) rotate(45)`));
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
  shapes(t) {
    return $0(this.engine, this.layout, t);
  }
  destroy() {
    this.element.remove();
  }
}
class T0 {
  constructor(t) {
    this.scene = t, this.model = new rr(t), this.machine = new fn(this.model.index, t.steps, $h(this.model)), this.selection = k0(this);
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
    return t < 0 ? Va(this.machine, -1, 0, o, !1) : v0(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return Va(this.machine, t, n, s, !0);
  }
  createView(t) {
    return new z0(this, t);
  }
}
function Jo(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function R0(e) {
  const t = {
    version: 1,
    template: "pipeline",
    title: e.title,
    stages: e.stages.map((n) => Jo({ ...n })),
    steps: e.steps.map((n) => Jo({ ...n }))
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), e.item !== void 0 && (t.item = e.item), e.lanes !== void 0 && (t.lanes = e.lanes.map((n) => Jo({ ...n }))), t;
}
const A0 = Lt({
  id: re,
  label: ze,
  ...Oe
}), P0 = Lt({
  id: re,
  label: ze,
  sublabel: zo.optional(),
  lane: re.optional().describe("Id of the lane that holds this stage. Every stage names one when the scene has lanes"),
  ...Oe
}), I0 = {
  item: Ut().min(1).max(Nn.item.hard).optional().describe("Label of the thing that moves through the stages"),
  lanes: St(A0).max(Nn.lanes.hard).optional().describe("Bands for who does a stage or where it runs"),
  stages: St(P0).min(1).max(Nn.stages.hard).describe("The stages, in the order the item passes them")
}, C0 = {
  at: Ut().optional().describe('The cursor: "start" (before the first stage), "end" (every stage done) or the id of a stage')
}, j0 = To("pipeline", I0, C0), L0 = `
.rv-root .rv-token-shape { fill: var(--rv-accent-fill); stroke: var(--rv-accent-fill); stroke-width: 1; }
.rv-root .rv-token-halo { fill: var(--rv-bg); stroke: var(--rv-bg); stroke-width: ${String(vt.halo * 2)}px; stroke-linejoin: round; opacity: 0.9; }
.rv-root .rv-token-text { fill: var(--rv-on-accent); font-size: ${String(I.packet.size)}px; font-weight: ${String(I.packet.weight)}; }
`, N0 = Ao({
  name: "pipeline",
  summary: "One thing moving once through stages in a fixed order, without branches and without going back to an earlier stage, optionally in lanes for who does each stage: the stages of handling a request, a rollout, a release, a chain of filters; a retry that repeats one stage is a status and a badge on that stage. Not for branching processes or several things moving at once (flow), a thing that can go back to an earlier stage or end in several ways (states), or how long each stage takes (timeline).",
  example: "pipeline-recapp.json",
  schema: j0,
  css: L0,
  normalise: R0,
  check: p0,
  size: (e) => h0(e),
  engine: (e) => new T0(e)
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
}, Ke = 13, Ti = 16 / 9, Ya = [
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
function Z0(e) {
  let t = 0, n = Ya.length - 1;
  for (; t <= n; ) {
    const s = t + n >> 1, o = Ya[s];
    if (e < o[0]) n = s - 1;
    else if (e > o[1]) t = s + 1;
    else return !0;
  }
  return !1;
}
const D0 = /^[\p{Lu}\p{Nd}]$/u;
function Sh(e, t) {
  let n = 0;
  for (const s of e)
    Z0(s.codePointAt(0) ?? 0) ? n += ft.wide : t === "mono" ? n += ft.mono : t === "semibold" ? n += D0.test(s) ? ft.semiboldTall : ft.semibold : n += ft.ui;
  return n;
}
function cn(e) {
  return e === null ? "null" : typeof e == "number" ? $c(e) : typeof e == "boolean" ? e ? "true" : "false" : e;
}
function Us(e) {
  return Sh(cn(e), "mono");
}
function en(e, t, n) {
  const s = [];
  for (const o of e.scene.steps) {
    const i = o.set?.[t]?.[n];
    typeof i == "string" && s.push(i);
  }
  return s;
}
function Cs(e, t) {
  return Math.max(0, ...e.map((n) => Sh(n, t)));
}
function F0(e) {
  return e <= 1 ? [[[0]]] : e === 2 ? [[[0, 1]], [[0], [1]]] : [[[0, 1, 2]], [[0], [1], [2]], [[0, 1], [2]], [[0], [1, 2]]];
}
function _h(e, t, n) {
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const d = e[c];
      a += d.width + (h > 0 ? n : 0), l = Math.max(l, d.height);
    }), s = Math.max(s, a), o += l + (r > 0 ? n : 0);
  }), { width: s, height: o };
}
function W0(e, t, n) {
  const s = Math.sqrt(ct.width * ct.height * t), o = s / t;
  return Math.min((s - 2 * ct.pad) / Math.max(1e-6, e.width), (o - 2 * ct.pad - n * ft.titleLinePx) / Math.max(1e-6, e.height), Ke * ct.maxScale);
}
function Eh(e, t, n) {
  let s = null;
  for (const o of F0(e.length)) {
    const i = W0(_h(e, o, ft.gap), t, n);
    (!s || i > s.px * (1 + ft.tie)) && (s = { lines: o, px: i });
  }
  return s?.lines ?? [[0]];
}
function Oh(e, t) {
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
  const s = e.scene.steps.flatMap((l) => l.title !== void 0 ? [l.title] : []), o = s.length === 0 ? 0 : Math.max(...s.map((l) => [...l].length)) <= ft.titleChars ? ft.titleShort : ft.titleLong, i = [...n.values()], r = Eh(i, Ti, o), a = _h(i, r, ft.gap);
  return { tables: n, lines: r, width: a.width, height: a.height, titleRoom: o, pictureWidth: a.width + ft.pictureX, pictureHeight: a.height + ft.pictureY + o };
}
const G0 = [
  { name: "table", line: !1, hideable: !0, label: "required", noun: "table", patch: { status: null, badge: !0, label: !0, sublabel: !1 } },
  { name: "column", line: !1, hideable: !1, label: "required", noun: "column", patch: { status: null, badge: !1, label: !0, sublabel: !0 } },
  { name: "row", line: !1, hideable: !1, label: "absent", noun: "row", patch: { status: null, badge: !1, label: !1, sublabel: !1 } },
  { name: "cell", line: !1, hideable: !1, label: "absent", noun: "cell", patch: { status: null, badge: !1, label: !1, sublabel: !1 } }
];
function Ri(e, t) {
  return `${e}.${t}`;
}
function Vs(e, t) {
  return `${e}#${t}`;
}
function nn(e, t, n) {
  return `${e}#${t}.${n}`;
}
class ar {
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
            this.index.add(this.object(nn(n.id, i.id, r.id), "cell", ["tables", s, "rows"], { table: n.id, row: i.id, column: r.id, containers: [i.global, r.global] }));
      }
    }), this.index.seal();
  }
  scene;
  index = new Io(G0);
  tables = /* @__PURE__ */ new Map();
  columnDuplicates = [];
  rowDuplicates = [];
  order = 0;
  addColumn(t, n, s) {
    const o = { id: n.id, global: Ri(t.id, n.id), label: n.label, sublabel: n.sublabel ?? null, align: n.align, addedAt: s, def: n };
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
    const o = n.column === null ? -1 : s.columnById.get(n.column)?.addedAt ?? 1 / 0, i = n.row === null ? -1 : s.rowById.get(n.row)?.insertedAt ?? 1 / 0;
    return Math.max(o, i);
  }
  tableIds() {
    return [...this.tables.keys()];
  }
}
const H0 = ["insert", "update", "delete", "addColumn", "removeColumn"];
function B0(e, t) {
  return e === t || typeof e == "number" && typeof t == "number" && Number.isNaN(e) && Number.isNaN(t);
}
function zh(e) {
  const t = /* @__PURE__ */ new Map(), n = /* @__PURE__ */ new Set();
  for (const s of e.tables.values()) {
    const o = s.rows.filter((a) => a.insertedAt < 0), i = s.columns.filter((a) => a.addedAt < 0), r = /* @__PURE__ */ new Map();
    for (const a of i) n.add(a.global);
    for (const a of o) {
      n.add(a.global);
      for (const l of i) {
        const c = nn(s.id, a.id, l.id);
        n.add(c), Object.prototype.hasOwnProperty.call(a.cells, l.id) && r.set(c, a.cells[l.id]);
      }
    }
    t.set(s.id, { rows: o.map((a) => a.id), columns: i.map((a) => a.id), deleted: /* @__PURE__ */ new Map(), removed: /* @__PURE__ */ new Map(), values: r });
  }
  return { tables: t, exists: n, changes: [] };
}
const U0 = { error: () => {
}, warn: () => {
} };
function Ka(e, t) {
  const n = e.lastIndexOf(t);
  return n > 0 ? e.slice(n + 1) : null;
}
class V0 {
  constructor(t, n, s, o, i = U0) {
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
    const s = ["apply", n], o = H0.filter((l) => t[l] !== void 0);
    if (o.length === 0) {
      this.report.error(s, 'This entry of "apply" names no change.', 'Give it exactly one of "insert", "update", "delete", "addColumn" and "removeColumn", next to "table".');
      return;
    }
    if (o.length > 1) {
      this.report.error([...s, o[1]], `An entry of "apply" makes one change, but this one has ${wt(o)}.`, "Split it into one entry for each change, in the order the work makes them.");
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
    o ? this.report.error(n, `${T(t)} is a ${o.type}, not a table.`, `"table" names the table the entry changes: ${wt(i)}. The row or column goes in the field of the change.`) : this.report.error(n, `No table with id ${T(t)}.`, oe(t, i) ?? `Tables of this scene: ${wt(i)}.`);
  }
  rowsList(t, n) {
    const s = n.rows.filter((o) => !n.deleted.has(o));
    return s.length > 0 ? `Rows of ${T(t.id)} here: ${wt(s)}.` : `${T(t.id)} has no row here that can change; add one with "insert".`;
  }
  resolveRow(t, n, s, o, i) {
    if (!t.rowById.has(s)) {
      const r = Ka(s, "#");
      return r !== null && t.rowById.has(r) ? (this.report.error(o, `${T(s)} is not a row id of ${T(t.id)}.`, `Write the row's own id, ${T(r)}: "${i}" names a row of the table given in "table".`), null) : (this.report.error(o, `No row ${T(s)} in ${T(t.id)}.`, oe(s, n.rows) ?? this.rowsList(t, n)), null);
    }
    if (!n.rows.includes(s)) {
      const r = t.rowById.get(s)?.insertedAt ?? 1 / 0;
      return r === this.step ? this.report.error(o, `The row ${T(s)} is inserted only by a later entry of this step.`, 'Entries of "apply" take effect in array order: put the insert first.') : this.report.error(o, `The row ${T(s)} does not exist yet: steps[${String(r)}] inserts it.`, `Change it from steps[${String(r + 1)}] on, or give its values in the insert.`), null;
    }
    return s;
  }
  resolveColumn(t, n, s, o, i) {
    if (!t.columnById.has(s)) {
      const a = Ka(s, ".");
      return a !== null && t.columnById.has(a) && s.startsWith(`${t.id}.`) ? (this.report.error(o, `${T(s)} is not a column id of ${T(t.id)}.`, `Write the column's own id, ${T(a)}.`), null) : (this.report.error(o, `No column ${T(s)} in ${T(t.id)}.`, oe(s, n.columns) ?? `Columns of ${T(t.id)} here: ${wt(n.columns)}.`), null);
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
      const h = i.deleted.get(o.id), d = q0(o.id, t.rows.map((u) => u.id));
      this.report.error([...r, "id"], `The row ${T(o.id)} already exists in ${T(t.id)}${h !== void 0 ? `: it was deleted at steps[${String(h)}] and stays in the picture` : ""}.`, `Give the new row an id the table does not use yet, such as ${T(d)}.`);
      return;
    }
    const a = [];
    let l = !0;
    for (const [h, d] of Object.entries(o.cells)) {
      const u = this.resolveColumn(t, i, h, [...r, "cells", h], "value");
      u === null ? l = !1 : a.push([u, d]);
    }
    if (!l) return;
    const c = Vs(t.id, o.id);
    i.rows.push(o.id), this.add(c);
    for (const h of i.columns) this.add(nn(t.id, o.id, h));
    for (const [h, d] of a) i.values.set(nn(t.id, o.id, h), d);
    this.inserted.set(c, s), this.mark(c, "added"), this.push({ kind: "insert", table: t.id, target: c, entry: s });
  }
  update(t, n, s) {
    const o = this.table(t.id), i = ["apply", s], r = this.resolveRow(t, o, n.update, [...i, "update"], "update");
    if (r === null) return;
    const a = Vs(t.id, r), l = o.deleted.get(r);
    if (l !== void 0) {
      l === this.step ? this.report.error([...i, "update"], `The row ${T(r)} is deleted in this step, so it cannot be updated in it.`, "A row is not updated and deleted in the same step: update it in an earlier step, or leave one of the two out.") : this.report.error([...i, "update"], `The row ${T(r)} was deleted at steps[${String(l)}], so it cannot change again.`, "A deleted row stays in the picture as it was. Update another row, or leave this entry out.");
      return;
    }
    if (this.inserted.has(a)) {
      this.report.error([...i, "update"], `The row ${T(r)} is inserted in this step, so it cannot be updated in the same step.`, "Give the values in the insert, or update the row in a later step.");
      return;
    }
    if (n.cells === void 0) {
      this.report.error([...i, "cells"], 'An "update" needs "cells": the new values by column id.', `Add "cells" with the columns that change, such as { "<column id>": <new value> }. Columns of ${T(t.id)} here: ${wt(o.columns)}.`);
      return;
    }
    const c = Object.keys(n.cells);
    if (c.length === 0) {
      this.report.error([...i, "cells"], '"cells" is empty, so this update changes nothing.', "Add the columns whose values change, or remove the entry.");
      return;
    }
    const h = [];
    let d = !0;
    for (const u of c) {
      const f = this.resolveColumn(t, o, u, [...i, "cells", u], "value");
      if (f === null) {
        d = !1;
        continue;
      }
      const p = nn(t.id, r, f), m = this.updatedCells.get(p);
      if (m !== void 0) {
        this.report.error([...i, "cells", u], `The cell ${T(p)} is already updated by apply[${String(m)}] in this step.`, "A cell changes at most once per step: put the final value into one update, or move one of them to another step."), d = !1;
        continue;
      }
      h.push([f, p, n.cells[u]]);
    }
    if (d) {
      this.updatedRows.set(a, s);
      for (const [u, f, p] of h) {
        this.updatedCells.set(f, s);
        const m = o.values.has(f) ? o.values.get(f) : void 0;
        if (o.values.has(f) && B0(m, p)) {
          this.report.warn([...i, "cells", u], `The update gives ${T(f)} the value it already has, so it changes nothing.`, `Leave ${T(u)} out of "cells".`);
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
    const a = Vs(t.id, r), l = o.deleted.get(r);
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
    const a = Ri(t.id, o.id);
    i.columns.push(o.id), this.add(a);
    const l = n.fill !== void 0;
    for (const c of i.rows) {
      const h = nn(t.id, c, o.id);
      this.add(h), l && i.values.set(h, n.fill);
    }
    this.mark(a, "added"), this.push({ kind: "addColumn", table: t.id, target: a, entry: s });
  }
  removeColumn(t, n, s) {
    const o = this.table(t.id), i = this.resolveColumn(t, o, n, ["apply", s, "removeColumn"], "remove");
    if (i === null) return;
    const r = Ri(t.id, i);
    o.removed.set(i, this.step), this.mark(r, "removed"), this.push({ kind: "removeColumn", table: t.id, target: r, entry: s });
  }
}
function q0(e, t) {
  const n = /^(.*?)(\d+)$/.exec(e), s = n ? n[1] : `${e}-`;
  let o = n ? Number(n[2]) + 1 : 2;
  for (; t.includes(`${s}${String(o)}`); ) o++;
  return `${s}${String(o)}`;
}
function lr(e, t, n, s, o, i) {
  return !n || n.length === 0 ? { tables: t.tables, exists: t.exists, changes: [] } : new V0(e, t, s, o, i).run(n);
}
const yt = {
  title: I.frameTitle,
  column: { size: 13, weight: 600, family: "sans", line: 17 },
  sub: { size: 12, weight: 400, family: "mono", line: 14 },
  value: { size: 13, weight: 400, family: "mono", line: 17 },
  nullValue: { size: 13, weight: 400, family: "mono", line: 17, italic: !0 }
};
Math.min(yt.title.size, yt.column.size, yt.value.size);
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
}, Ja = 1.25;
function Qa(e) {
  const t = Math.round(Math.log(Math.max(0.05, e) / Ti) / Math.log(Ja));
  return Ti * Ja ** Math.max(-8, Math.min(8, t));
}
function Ai(e) {
  return e === null ? yt.nullValue : yt.value;
}
function bo(e, t) {
  const n = cn(e);
  return n === "" ? 0 : t.width(n, Ai(e));
}
function cs(e, t) {
  return Math.max(bo(e, t), Us(e) * Ke);
}
function X0(e) {
  const t = [zh(e)];
  return e.scene.steps.forEach((n, s) => t.push(lr(e, t[t.length - 1], n.apply, s, null))), t;
}
function Th(e, t) {
  return e.scene.steps.some((n) => n.mark?.[t] !== void 0 && n.mark[t] !== "none");
}
function Y0(e, t, n) {
  return n.addedAt >= 0 || "change" in n.def && n.def.change !== void 0 || Th(e, n.global) ? !0 : t.some((s) => s.changes.some((o) => o.kind === "removeColumn" && o.target === n.global));
}
function K0(e, t, n, s) {
  const o = [];
  for (const i of e.tables.values()) {
    const r = s.tables.get(i.id);
    if (!r) continue;
    const a = /* @__PURE__ */ new Map(), l = (R, _) => a.set(R, Math.max(a.get(R) ?? 0, _));
    for (const R of t) {
      for (const [_, A] of R.tables.get(i.id)?.values ?? []) {
        const P = e.get(_)?.column;
        P != null && l(P, cs(A, n) + 2 * V.minPad);
      }
      for (const _ of R.changes) {
        if (_.kind !== "update" || _.table !== i.id || !_.previous) continue;
        const A = e.get(_.target)?.column;
        if (A == null) continue;
        const P = cs(_.previous.value, n), G = cs(_.value, n);
        l(A, P + (P > 0 && G > 0 ? V.oldGap : 0) + G + 2 * V.minPad);
      }
    }
    const c = [], h = /* @__PURE__ */ new Map();
    let d = V.gutter;
    for (const R of i.columns) {
      const _ = Y0(e, t, R);
      for (const N of [R.label, ...en(e, R.global, "label")]) l(R.id, V.padX + n.width(N, yt.column) + (_ ? V.markGap + V.markSize : 0) + V.labelEnd);
      for (const N of [...R.sublabel !== null ? [R.sublabel] : [], ...en(e, R.global, "sublabel")]) l(R.id, n.width(N, yt.sub) + 2 * V.minPad);
      const A = (r.columns.get(R.id) ?? 0) * Ke, P = Math.max(V.barMin, a.get(R.id) ?? 0);
      P > A + 0.01 && h.set(R.id, P - A);
      const G = Math.max(A, P);
      c.push({ id: R.id, global: R.global, x: d, width: G, align: R.align }), d += G;
    }
    const u = [i.def.label, ...en(e, i.id, "label")], f = en(e, i.id, "badge"), p = Math.max(0, ...u.map((R) => n.width(R, yt.title))), m = i.def.change !== void 0 || Th(e, i.id), g = Math.max(0, ...f.map((R) => xe(R, n))), b = V.titlePadX + p + (m ? V.markGap + V.markSize : 0) + (g > 0 ? V.badgeGap + g : 0) + V.titleRight, y = (ft.tablePad + r.title) * Ke, k = Math.max(r.width * Ke, d + V.right, b), v = V.title + (V.header - yt.column.line) / 2, w = v + yt.column.line, M = V.title + V.header + (r.sub ? V.sub : 0), z = i.rows.map((R, _) => ({ id: R.id, global: R.global, y: M + _ * V.row })), S = M + z.length * V.row + V.bottom;
    o.push({
      id: i.id,
      width: k,
      height: S,
      box: { id: i.id, width: k, height: S, titleNeed: b, sub: r.sub, marked: m, labelY: v, subY: w, rowsTop: M, columns: c, rows: z, estimate: { width: r.width * Ke, height: r.height * Ke }, over: { columns: h, title: Math.max(0, b - y) } }
    });
  }
  return o;
}
function J0(e, t) {
  const n = e.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
  let s = 0, o = 0;
  return t.forEach((i, r) => {
    let a = 0, l = 0;
    i.forEach((c, h) => {
      const d = e[c];
      n[c] = { x: a, y: s, width: d.width, height: d.height }, a += d.width + (h < i.length - 1 ? V.gapX : 0), l = Math.max(l, d.height);
    }), o = Math.max(o, a), s += l + (r < t.length - 1 ? V.gapY : 0);
  }), { rects: n, width: o, height: s };
}
class Q0 {
  constructor(t, n, s) {
    this.model = t, this.estimate = Oh(t, n), this.sized = K0(t, n, s, this.estimate);
  }
  model;
  sized;
  estimate;
  choose(t) {
    const n = Eh([...this.estimate.tables.values()], t, this.estimate.titleRoom);
    return { lines: n, key: JSON.stringify(n) };
  }
  layout(t) {
    const { lines: n, key: s } = this.choose(t), o = J0(this.sized, n), i = /* @__PURE__ */ new Map();
    return this.sized.forEach((r, a) => {
      const l = o.rects[a];
      i.set(r.id, { ...r.box, x: l.x, y: l.y });
    }), { tables: i, all: { x: 0, y: 0, width: o.width, height: o.height }, key: s, estimate: this.estimate };
  }
}
const ns = /* @__PURE__ */ new Map(), tx = 64;
function ex(e) {
  const t = JSON.stringify(e), n = ns.get(t);
  if (n) return n;
  const s = ox(e);
  if (ns.size >= tx) {
    const o = ns.keys().next().value;
    o !== void 0 && ns.delete(o);
  }
  return ns.set(t, s), s;
}
function nx(e) {
  const t = /* @__PURE__ */ new Set(), n = (s) => t.add(cn(s));
  for (const s of e.tables) for (const o of s.rows) Object.values(o.cells).forEach(n);
  for (const s of e.steps)
    for (const o of s.apply ?? [])
      o.insert && Object.values(o.insert.cells).forEach(n), o.cells && Object.values(o.cells).forEach(n), o.fill !== void 0 && n(o.fill);
  return [...t].sort((s, o) => o.length - s.length || s.localeCompare(o)).slice(0, 3);
}
function sx(e) {
  const t = new ar(e);
  return Oh(t, X0(t));
}
function ox(e) {
  const t = sx(e), n = nx(e), s = e.tables.length > 1;
  return {
    width: t.pictureWidth,
    height: t.pictureHeight,
    narrower: `Make the tables narrower: shorten the longest values${n.length > 0 ? ` (the longest: ${wt(n)})` : ""}, show only the columns the story needs, or shorten the column labels and sublabels.${s ? " Tables stand side by side: show a table in its own scene of a deck." : ""} Steps whose "camera" names one table or a few rows still show those readable.`,
    lower: `Make the tables lower: show fewer example rows${s ? ", or show a table in its own scene of a deck" : ""}. Steps whose "camera" names one table or a few rows still show those readable.`
  };
}
const _n = {
  tables: { recommended: 2, hard: 3 },
  rows: { recommended: 8, hard: 30 },
  columns: { recommended: 6, hard: 12 }
}, ix = ["left", "right"], Rh = Oo([Ut().meta({ maxLength: Y.valueText.hard }), Xi(), On(), bg()]), cr = no(Ut().min(1), Rh).describe("Map from column id to value: text, number, true or false, or null. A missing cell is drawn empty"), Ah = Me(ix).optional().describe("left (default) or right, for numbers"), Ph = zo.optional().describe("Type or constraint as the code declares it, drawn under the header"), rx = Lt({
  id: re,
  label: ze.describe("The real column name"),
  sublabel: Ph,
  align: Ah,
  ...Oe
}), ax = Lt({
  id: re,
  cells: cr,
  ...Oe
}), lx = Lt({
  id: re,
  label: ze.describe("The real table name"),
  hidden: On().optional(),
  columns: St(rx).max(_n.columns.hard).meta({ minItems: 1 }),
  rows: St(ax).max(_n.rows.hard),
  ...Oe
}), Ih = ds().optional().meta({ not: {}, description: "Not allowed: the operation sets the mark" }), Ch = {
  note: Oe.note,
  ref: St(wc).max(Y.refEntries.hard).optional(),
  data: xc.optional()
}, cx = Lt({
  id: re,
  cells: cr,
  ...Ch,
  change: Ih
}), hx = Lt({
  id: re,
  label: ze.describe("The real column name"),
  sublabel: Ph,
  align: Ah,
  ...Ch,
  change: Ih
}), ux = Lt({
  table: he.describe("Id of the table this entry changes"),
  insert: cx.optional().describe("A new row, appended after the last row and marked as added"),
  update: Ut().min(1).optional().describe('Id of the row to update, as written in the table, with "cells"'),
  cells: cr.optional().describe('With "update": the new values by column id'),
  delete: Ut().min(1).optional().describe("Id of the row to delete: it stays in the picture, marked as removed"),
  addColumn: hx.optional().describe("A new column, appended after the last column and marked as added"),
  fill: Rh.optional().describe('With "addColumn": the value every row gets in the new column'),
  removeColumn: Ut().min(1).optional().describe("Id of the column to remove: it stays in the picture, marked as removed")
}), dx = {
  tables: St(lx).min(1).max(_n.tables.hard)
}, fx = {
  apply: St(ux).optional().describe('Changes to the data, applied in array order. Each entry has "table" and exactly one of insert, update, delete, addColumn, removeColumn')
}, px = To("table", dx, fx);
function tl(e, t, n) {
  const s = e.get(t)?.type;
  return s === void 0 || s === "table" || n.exists.has(t);
}
function jh(e, t) {
  const n = e.get(t), s = e.createdAt(t);
  if (!n || !Number.isFinite(s)) return "it does not exist at this step";
  const o = e.tables.get(n.table);
  return n.type === "row" ? `it does not exist yet: steps[${String(s)}] inserts it` : n.type === "column" ? `it does not exist yet: steps[${String(s)}] adds it` : (n.row === null ? -1 : o?.rowById.get(n.row)?.insertedAt ?? -1) === s ? `it does not exist yet: steps[${String(s)}] inserts its row` : `it does not exist yet: steps[${String(s)}] adds its column`;
}
function mx(e, t) {
  let n;
  for (const s of t.changes) s.target === e && (n = `${s.kind}:${e}`);
  return n;
}
function el(e, t, n) {
  const s = e.get(t);
  if (!s) return;
  const o = (i, r) => n.changes.some((a) => a.kind === i && a.target === r) ? `${i}:${r ?? ""}` : void 0;
  if (s.type === "row") return o("insert", t);
  if (s.type === "column") return o("addColumn", t);
  if (s.type === "cell") return o("insert", s.containers[0]) ?? o("addColumn", s.containers[1]);
}
function Lh(e) {
  return {
    initial: () => zh(e),
    lasting: (t, n, s, o) => lr(e, t, n.apply, o, s),
    moment: (t, n) => {
      const s = /* @__PURE__ */ new Map();
      for (const o of n.lasting.changes)
        o.kind === "update" && s.set(o.target, { cell: o.target, previous: o.previous ?? null, value: o.value });
      return { updates: s };
    },
    gate: (t, n) => tl(e, t, n),
    gateReason: (t, n) => tl(e, t, n.lasting) ? void 0 : jh(e, t),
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
    carries: (t, n, s) => n === "mark" ? mx(t, s.cur.lasting) : void 0
  };
}
function hr(e, t, n, s) {
  const o = cn(n), i = typeof n == "string" ? "" : " as text";
  o.length > Y.valueText.hard ? e.error(t, `The value ${s} is ${String(o.length)} characters long${i}; the limit is ${String(Y.valueText.hard)}.`, "Shorten it: rows are examples, and a short value that fits the column reads best.") : o.length > Y.valueText.recommended && e.warn(t, `The value ${s} is ${String(o.length)} characters long${i}; up to ${String(Y.valueText.recommended)} reads best.`, "Shorten it if the column allows: rows are examples.");
}
function nl(e, t, n) {
  for (const [s, o] of Object.entries(n)) hr(e, [...t, s], o, `in ${T(s)}`);
}
function sl(e, t, n, s, o, i) {
  n > s.hard ? e.error(t, `${String(n)} ${o}; the limit is ${String(s.hard)}.`, i) : n > s.recommended && e.warn(t, `${String(n)} ${o}; up to ${String(s.recommended)} reads best.`, i);
}
function gx(e, t, n) {
  for (const s of e.index.duplicates)
    n.error([...s.path, "id"], `The table id ${T(s.id)} is already used at ${sn(s.first)}.`, "Ids are unique in the scene. Rename one of the two tables.");
  for (const s of e.columnDuplicates)
    n.error([...s.path, "id"], `The column id ${T(s.id)} is already used in this table at ${sn(s.first)}.`, "Column ids are unique inside their table. Rename one of the two columns.");
  for (const s of e.rowDuplicates)
    n.error([...s.path, "id"], `The row id ${T(s.id)} is already used in this table at ${sn(s.first)}.`, "Row ids are unique inside their table. Rename one of the two rows.");
  t.tables.length > _n.tables.recommended && n.warn(["tables"], `${String(t.tables.length)} tables in one scene; up to ${String(_n.tables.recommended)} reads best.`, "Show the tables the story compares, and put another table in its own scene of a deck."), t.tables.forEach((s, o) => {
    const i = ["tables", o];
    ve(n, i, s), s.columns.forEach((c, h) => ve(n, [...i, "columns", h], c));
    const r = e.tables.get(s.id), a = r?.index === o ? r : void 0, l = s.columns.map((c) => c.id);
    s.rows.forEach((c, h) => {
      const d = [...i, "rows", h];
      ve(n, d, c);
      for (const [u, f] of Object.entries(c.cells)) {
        const p = [...d, "cells", u];
        if (hr(n, p, f, `in ${T(u)}`), l.includes(u)) continue;
        const m = a?.columnById.get(u);
        m && m.addedAt >= 0 ? n.error(p, `The column ${T(u)} is added only at steps[${String(m.addedAt)}], so the rows of the table do not have it yet.`, 'Leave the cell out of "cells", and give it its value with "fill" in that addColumn or with an "update" after it.') : n.error(p, `No column ${T(u)} in ${T(s.id)}.`, oe(u, l) ?? `Columns of ${T(s.id)}: ${wt(l)}.`);
      }
    }), a && bx(n, i, a);
  });
}
function bx(e, t, n) {
  const s = n.rows.some((i) => i.insertedAt >= 0), o = n.columns.some((i) => i.addedAt >= 0);
  sl(e, [...t, "rows"], n.rows.length, _n.rows, `rows in ${T(n.id)}${s ? ", counting the rows the steps insert" : ""}`, "Keep the rows the story needs: rows are examples, not the real data."), sl(e, [...t, "columns"], n.columns.length, _n.columns, `columns in ${T(n.id)}${o ? ", counting the columns the steps add" : ""}`, "Show only the columns the story needs.");
}
function vx(e, t) {
  return {
    error: (n, s, o) => e.error([...t, ...n], s, o),
    warn: (n, s, o) => e.warn([...t, ...n], s, o)
  };
}
function yx(e, t, n, s, o, i) {
  const r = ["steps", n];
  lr(e, s.lasting, t.apply, n, null, vx(i, r)), (t.apply ?? []).forEach((a, l) => {
    const c = [...r, "apply", l];
    a.insert && (ve(i, [...c, "insert"], a.insert), nl(i, [...c, "insert", "cells"], a.insert.cells)), a.addColumn && ve(i, [...c, "addColumn"], a.addColumn), a.cells && nl(i, [...c, "cells"], a.cells), a.fill !== void 0 && hr(i, [...c, "fill"], a.fill, 'of "fill"');
  });
  for (const a of ["set", "mark"])
    for (const l of Object.keys(t[a] ?? {})) {
      const c = e.get(l);
      if (!c || c.type === "table" || o.lasting.exists.has(l)) continue;
      const h = e.createdAt(l);
      i.error([...r, a, l], `${T(l)} does not exist at this step: ${jh(e, l)}.`, Number.isFinite(h) ? `Name it in "${a}" from steps[${String(h)}] on.` : `Remove it from "${a}".`);
    }
  for (const [a, l] of Object.entries(t.mark ?? {})) {
    const c = e.get(a);
    if (!c || l === "removed" || !o.lasting.exists.has(a)) continue;
    const h = o.lasting.tables.get(c.table);
    c.type === "row" && c.row !== null && h?.deleted.has(c.row) && i.error([...r, "mark", a], `${T(a)} is a deleted row, so its mark stays "removed".`, 'Remove this entry: a deleted row keeps the mark "removed" for the rest of the scene.'), c.type === "column" && c.column !== null && h?.removed.has(c.column) && i.error([...r, "mark", a], `${T(a)} is a removed column, so its mark stays "removed".`, 'Remove this entry: a removed column keeps the mark "removed" for the rest of the scene.');
  }
}
function wx(e, t) {
  e.tables.forEach((n, s) => {
    n.columns.length === 0 && t.error(["tables", s, "columns"], "A table has at least one column in its definition.", "Give the table the columns it has before the work; a column the work adds still comes with addColumn.");
  }), e.steps.forEach((n, s) => {
    (n.apply ?? []).forEach((o, i) => {
      o.insert?.change !== void 0 && t.error(["steps", s, "apply", i, "insert", "change"], 'An inserted row takes no "change": insert gives it the mark "added".', 'Remove "change" from the row in "insert".'), o.addColumn?.change !== void 0 && t.error(["steps", s, "apply", i, "addColumn", "change"], 'An added column takes no "change": addColumn gives it the mark "added".', 'Remove "change" from the column in "addColumn".');
    });
  });
}
function xx(e, t, n) {
  const s = n.sink;
  wx(e, s);
  const o = new ar(t);
  if (gx(o, t, s), Ft(s, ["title"], t.title, Y.sceneTitle, "The title"), Ft(s, ["summary"], t.summary, Y.summary, "The summary"), Po(s, t.steps.length, n.inDeck), s.errors.length > 0) return;
  const i = new fn(o.index, t.steps, Lh(o)), r = i.refs(s);
  t.steps.forEach((a, l) => {
    r.checkCommon(l, a), yx(o, a, l, i.state(l - 1), i.state(l), s);
  });
}
function vo(e, t) {
  const n = e.lasting.tables.get(t.table)?.values;
  return n?.has(t.id) ? n.get(t.id) : void 0;
}
function yo(e, t) {
  const n = e.lasting.tables.get(t.table);
  return t.row !== null && n?.deleted.has(t.row) === !0 || t.column !== null && n?.removed.has(t.column) === !0;
}
function wo(e, t) {
  if (yo(e, t)) return "removed";
  const n = e.objects.get(t.id)?.mark ?? null;
  if (n !== null) return n;
  const [s, o] = t.containers;
  return e.objects.get(s ?? "")?.mark ?? e.objects.get(o ?? "")?.mark ?? null;
}
function qs(e) {
  return e === "removed" ? 1 : 0;
}
function kx(e, t, n, s, o, i) {
  if (!t) return 0;
  if (e) return 1;
  const r = ne(n === void 0 ? void 0 : s.byId.get(n), o);
  return i === "reduced" ? r > 0 ? 1 : 0 : be(r);
}
function $x(e, t, n, s, o, i) {
  const r = Math.max(0, s), a = t.state(n - 1), l = t.state(n), c = (m) => ne(m === void 0 ? void 0 : o.byId.get(m), r), h = t.objectFrames(n, r, o, i, (m) => c(el(e, m, l.lasting))), d = /* @__PURE__ */ new Map(), u = /* @__PURE__ */ new Map(), f = /* @__PURE__ */ new Map(), p = $n(r, i);
  for (const m of e.index.objects.values()) {
    if (m.type === "row" || m.type === "column") {
      const P = a.lasting.exists.has(m.id), G = l.lasting.exists.has(m.id);
      (m.type === "row" ? d : u).set(m.id, kx(P, G, el(e, m.id, l.lasting), o, r, i));
      continue;
    }
    if (m.type !== "cell" || !l.lasting.exists.has(m.id)) continue;
    const g = vo(l, m), b = l.moment.updates.get(m.id), y = [];
    let k = 1;
    if (b) {
      const P = c(`update:${m.id}`);
      if (b.previous) {
        const G = mt(2 * P), N = mt(2 * P - 1);
        k = N, i === "reduced" ? (G < 1 && y.push({ value: b.previous.value, beside: g, place: 0, opacity: 1 - G, struck: 0, leaving: !1 }), N > 0 && y.push({ value: b.previous.value, beside: g, place: 1, opacity: N, struck: 1, leaving: !1 })) : y.push({ value: b.previous.value, beside: g, place: be(G), opacity: 1, struck: G, leaving: !1 });
      } else
        k = P;
    }
    const v = a.moment.updates.get(m.id);
    v?.previous && p > 0 && y.unshift({ value: v.previous.value, beside: vo(a, m), place: 1, opacity: p, struck: 1, leaving: !0 });
    const w = h.get(m.id), M = yo(a, m), z = yo(l, m), S = wo(a, m), R = wo(l, m);
    let _ = 1;
    if (M !== z) {
      const [P, G] = m.containers;
      _ = c(l.lasting.changes.some((N) => N.kind === "delete" && N.target === P) ? `delete:${P ?? ""}` : `removeColumn:${G ?? ""}`);
    } else if (S !== R) {
      const P = h.get(m.id)?.mark, G = h.get(m.containers[0] ?? "")?.mark, N = h.get(m.containers[1] ?? "")?.mark;
      _ = P && P.from !== P.to ? P.p : G && G.from !== G.to ? G.p : N && N.from !== N.to ? N.p : 1;
    }
    const A = Rt(M ? 1 : 0, z ? 1 : 0, M !== z ? _ : 1);
    f.set(m.id, {
      id: m.id,
      value: g,
      valueIn: k,
      olds: y,
      struck: S === R ? qs(R) : Rt(qs(S), qs(R), _),
      own: w?.mark ?? fe(null, null, 1),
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
    rows: d,
    columns: u,
    cells: f
  };
}
function ol(e, t, n, s, o, i) {
  const r = t.state(n), a = t.settled(n, s, o, i), l = i ? $n(s, o) : 0, c = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map(), d = /* @__PURE__ */ new Map();
  for (const u of e.index.objects.values()) {
    const f = r.lasting.exists.has(u.id);
    if (u.type === "row" ? c.set(u.id, f ? 1 : 0) : u.type === "column" && h.set(u.id, f ? 1 : 0), u.type !== "cell" || !f) continue;
    const p = r.moment.updates.get(u.id), m = r.objects.get(u.id)?.mark ?? null, g = yo(r, u);
    d.set(u.id, {
      id: u.id,
      value: vo(r, u),
      valueIn: 1,
      olds: p?.previous && l > 0 ? [{ value: p.previous.value, beside: vo(r, u), place: 1, opacity: l, struck: 1, leaving: !0 }] : [],
      struck: qs(wo(r, u)),
      own: fe(m, m, 1),
      ownShare: g ? 0 : 1
    });
  }
  return { common: a.common, step: n, t: 0, motion: o, objects: a.objects, rows: c, columns: h, cells: d };
}
function Nh(e, t) {
  return e.rows.filter((n) => t.lasting.exists.has(n.global));
}
function Zh(e, t) {
  return e.columns.filter((n) => t.lasting.exists.has(n.global));
}
function Mx(e, t, n) {
  return Nh(e, t).findIndex((s) => s.id === n) + 1;
}
function Sx(e, t, n) {
  const s = e.get(t);
  if (!s) return t;
  const o = n.objects.get(t)?.label ?? null;
  if (s.type === "table" || s.type === "column") return o ?? t;
  const i = e.tables.get(s.table), r = n.objects.get(s.table)?.label ?? s.table;
  if (!i || s.row === null) return t;
  const a = `${r} row ${String(Mx(i, n, s.row))}`;
  if (s.type === "row") return a;
  const l = n.objects.get(`${s.table}.${s.column ?? ""}`)?.label ?? s.column ?? "";
  return `${a}, ${l}`;
}
function ur(e, t) {
  const n = e.tables.get(t.table), s = t.type === "table" ? n?.def : t.type === "column" ? n?.columnById.get(t.column ?? "")?.def : t.type === "row" ? n?.rowById.get(t.row ?? "")?.def : void 0, o = {};
  return s?.note !== void 0 && (o.note = s.note), s?.ref !== void 0 && (o.ref = s.ref), s?.data !== void 0 && (o.data = s.data), o;
}
function Dh(e, t, n) {
  const s = e.lasting.tables.get(t)?.values;
  return s?.has(n) ? { value: s.get(n) } : null;
}
function _x(e, t, n, s) {
  const o = e.tables.get(t.id);
  if (!o) return;
  const i = Zh(o, s), r = Nh(o, s), a = s.lasting.tables.get(o.id), l = [
    ...i.filter((u) => n.drawn.has(u.global)).map((u) => ({ role: "contains", id: u.global, label: n.label(u.global) })),
    ...r.filter((u) => n.drawn.has(u.global)).map((u) => ({ role: "contains", id: u.global, label: n.label(u.global) }))
  ], c = [`It has ${vn(i.length, "column")} and ${vn(r.length, "row")} at this step.`];
  i.length > 0 && c.push(`Columns: ${i.map((u) => n.label(u.global)).join(", ")}.`);
  const h = r.filter((u) => a?.deleted.has(u.id)).length, d = i.filter((u) => a?.removed.has(u.id)).length;
  return h > 0 && c.push(`${vn(h, "row")} of them ${h === 1 ? "is" : "are"} deleted and still drawn, marked as removed.`), d > 0 && c.push(`${vn(d, "column")} of them ${d === 1 ? "is" : "are"} removed and still drawn, marked as removed.`), { type: "table", noun: "Table", ...ur(e, t), told: ["contains"], relations: l, sentences: c };
}
function Ex(e, t, n) {
  const s = t.table;
  return {
    type: "column",
    noun: "Column",
    ...ur(e, t),
    where: [`in table ${T(n.label(s))}`],
    told: ["column-of"],
    relations: n.drawn.has(s) ? [{ role: "column-of", id: s, label: n.label(s) }] : []
  };
}
function Ox(e, t, n, s) {
  const o = e.tables.get(t.table);
  if (!o || t.row === null) return;
  const i = {}, r = [];
  for (const l of Zh(o, s)) {
    const c = Dh(s, o.id, nn(o.id, t.row, l.id));
    c && (i[l.id] = c.value, r.push(`${n.label(l.global)} = ${cn(c.value)}`));
  }
  const a = r.length > 0 ? [`Cells: ${r.join("; ")}.`] : ["All its cells are empty."];
  return {
    type: "row",
    noun: "Row",
    ...ur(e, t),
    extra: { cells: i },
    where: [`in table ${T(n.label(t.table))}`],
    told: ["row-of"],
    relations: n.drawn.has(t.table) ? [{ role: "row-of", id: t.table, label: n.label(t.table) }] : [],
    sentences: a
  };
}
function zx(e, t, n) {
  const [s, o] = e.containers;
  if (s === void 0 || o === void 0) return;
  const i = Dh(n, e.table, e.id), r = n.moment.updates.get(e.id), a = {};
  i && (a.value = i.value);
  const l = [i ? `Value: ${cn(i.value)}.` : "It is empty: the row has no value in this column."];
  r?.previous ? (a.previous = r.previous.value, l.push(`Updated at this step from ${cn(r.previous.value)}; the old value is drawn struck through next to the new one.`)) : r && l.push("It got its first value at this step.");
  const c = [];
  return t.drawn.has(s) && c.push({ role: "cell-of", id: s, label: t.label(s) }), t.drawn.has(o) && c.push({ role: "cell-of", id: o, label: t.label(o) }), {
    type: "cell",
    noun: "Cell",
    extra: a,
    where: [`in row ${T(t.label(s))} and column ${T(t.label(o))} of table ${T(t.label(e.table))}`],
    told: ["cell-of"],
    mark: wo(n, e),
    relations: c,
    sentences: l
  };
}
function Tx(e, t) {
  const n = [];
  for (const s of e.tables.values())
    if (t.has(s.id)) {
      n.push(s.id);
      for (const o of s.columns) t.has(o.global) && n.push(o.global);
      for (const o of s.rows) t.has(o.global) && n.push(o.global);
    }
  return n;
}
function Rx(e) {
  const t = e.model;
  return {
    state: (n) => e.state(n),
    order: (n) => Tx(t, n),
    label: (n, s) => Sx(t, n, s),
    facts: (n, s) => {
      const o = t.get(n), i = s.state;
      switch (o?.type) {
        case "table":
          return _x(t, o, s, i);
        case "column":
          return Ex(t, o, s);
        case "row":
          return Ox(t, o, s, i);
        case "cell":
          return zx(o, s, i);
        default:
          return;
      }
    }
  };
}
const Ye = { inset: 2, radius: 4, glyphScale: 0.7, giveWay: 4 }, Ax = 6, Qo = 4, js = 8;
function jo(e, t) {
  return new we(e, t, Fe, (n, s) => ({ element: ln(n, s), dots: [] }));
}
function xo(e) {
  return e > 0 ? `color-mix(in srgb, var(--rv-text-3) ${$(e * 100)}%, var(--rv-text))` : null;
}
function Lo(e, t) {
  return t ? `${e} rv-m-${t}` : e;
}
class il {
  constructor(t, n, s) {
    this.env = s, this.root = O(t, "g", {}, n), this.text = O(t, "text", { class: "rv-table-value rv-mono" }, this.root), this.strike = O(t, "line", { class: "rv-strike" }, this.root);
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
      q(this.root, 0);
      return;
    }
    (!Object.is(t, this.value) || this.shown === "") && (this.value = t, this.shown = cn(t), this.text.textContent = this.shown, C(this.text, "class", t === null ? "rv-table-value rv-mono rv-table-null" : "rv-table-value rv-mono"), this.width = this.shown === "" ? 0 : this.env.measure.width(this.shown, Ai(t))), C(this.text, "x", n), C(this.text, "y", s + gs(Ai(t).size)), C(this.text, "text-anchor", o), C(this.text, "style", t === null || xo(r) === null ? null : `fill: ${xo(r) ?? ""}`);
    const a = o === "start" ? n : n - this.width;
    C(this.strike, "x1", a - 1), C(this.strike, "x2", a + this.width + 1), C(this.strike, "y1", s + 0.5), C(this.strike, "y2", s + 0.5), q(this.strike, this.width > 0 ? r : 0), q(this.root, i);
  }
}
class Px {
  constructor(t, n, s, o, i, r, a) {
    this.doc = t, this.id = o, this.rect = i, this.align = r, this.env = a, this.root = O(t, "g", { class: "rv-table-cell", "data-id": o }, n), this.ringRoot = O(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const l = At(i, -2), c = Vt(l.x, l.y, l.width, l.height, Ye.radius);
    this.outlines = [0, 1].map(() => ({ el: O(t, "path", { class: "rv-table-cellmark", d: c }, this.root), mark: void 0 })), this.oldLayer = O(t, "g", {}, this.root), this.value = new il(t, this.root, a), this.glyph = jo(t, this.root);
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
    const o = this.align === "right" ? "end" : "start", i = this.rect.y + this.rect.height / 2, r = this.alignedX();
    this.value.draw(n.value, r, i, o, n.valueIn, n.struck);
    const a = (u) => u === void 0 ? 0 : cs(u, this.env.measure), l = (u, f) => o === "end" ? [u - f, u] : [u, u + f], c = n.olds.map((u) => ({ piece: u, at: Rt(r, this.sideX(a(u.beside)), u.place), width: bo(u.value, this.env.measure) })), h = [
      { extent: l(r, n.value === void 0 ? 0 : bo(n.value, this.env.measure)), opacity: n.valueIn },
      ...c.filter((u) => !u.piece.leaving).map((u) => ({ extent: l(u.at, u.width), opacity: u.piece.opacity }))
    ];
    for (; this.olds.length < c.length; ) this.olds.push(new il(this.doc, this.oldLayer, this.env));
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
      u.draw(p.piece.value, p.at, i, o, m, Math.max(p.piece.struck, n.struck));
    }), jt(n.own).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", Lo("rv-table-cellmark", u))), q(m.el, u === null ? 0 : f * n.ownShare));
    }), this.glyph.draw(n.own, { x: this.rect.x + Ye.inset, y: this.rect.y + this.rect.height - Ye.inset, scale: Ye.glyphScale }, 0), q(this.glyph.group, n.ownShare);
    const d = At(this.rect, -2);
    this.rings.draw(t.pulses, (u) => ({ d: Vt(d.x - u, d.y - u, d.width + 2 * u, d.height + 2 * u, Ye.radius + u) }));
  }
}
class Ix {
  constructor(t, n, s, o, i, r) {
    this.id = o, this.table = i, this.box = r, this.root = O(t, "g", { class: "rv-table-row", "data-id": o }, n), this.ringRoot = O(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const a = i.x + V.gutter / 2, l = i.y + r.y;
    this.bars = [0, 1].map(() => ({ el: O(t, "line", { class: "rv-table-bar", x1: a, x2: a, y1: l + 1, y2: l + V.row - 1 }, this.root), mark: void 0 })), this.glyph = jo(t, this.root);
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
    jt(t.mark).forEach(([i, r], a) => {
      const l = this.bars[a];
      l && (l.mark !== i && (l.mark = i, C(l.el, "class", Lo("rv-table-bar", i))), q(l.el, i === null ? 0 : r));
    }), this.glyph.draw(t.mark, { x: this.table.x + V.gutter / 2, y: this.table.y + this.box.y + V.row / 2, scale: 1 }, 0);
    const o = this.rect(n);
    this.rings.draw(t.pulses, (i) => ({ d: Vt(o.x - i, o.y - i, o.width + 2 * i, o.height + 2 * i, 4 + i) }));
  }
}
class Cx {
  constructor(t, n, s, o, i, r, a) {
    this.id = o, this.table = i, this.box = r, this.root = O(t, "g", { class: "rv-table-column", "data-id": o }, n), this.ringRoot = O(t, "g", {}, s), this.rings = new Ge(t, this.ringRoot);
    const l = i.y + V.title + V.barTop, c = i.x + r.x + 4, h = i.x + r.x + r.width - 4;
    this.bars = [0, 1].map(() => ({ el: O(t, "line", { class: "rv-table-bar", x1: c, x2: h, y1: l, y2: l }, this.root), mark: void 0 })), this.glyph = jo(t, this.root), this.labels = [0, 1].map(() => new Qt(t, this.root, "rv-table-col", yt.column, a.measure)), this.subs = [0, 1].map(() => new Qt(t, this.root, "rv-table-sub rv-mono", yt.sub, a.measure));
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
    return { x: this.box.align === "right" ? this.textX() - n : this.textX() + n, y: this.table.y + this.table.labelY + yt.column.line / 2 };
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
    const o = this.box.align === "right" ? "end" : "start", i = ie(t.mark, "removed");
    jt(t.label).forEach(([a, l], c) => {
      const h = this.labels[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.labelY, anchor: o, width: 1e5, line: yt.column.line }), h.opacity(l), h.strike(i), h.fill(xo(i)), c === 1 && (this.labelWidth = Math.max(0, ...h.lineWidths())));
    }), jt(t.sublabel).forEach(([a, l], c) => {
      const h = this.subs[c];
      h && (h.set(a, { x: this.textX(), y: this.table.y + this.table.subY, anchor: o, width: 1e5, line: yt.sub.line }), h.opacity(l), c === 1 && (this.subWidth = Math.max(0, ...h.lineWidths())));
    }), jt(t.mark).forEach(([a, l], c) => {
      const h = this.bars[c];
      h && (h.mark !== a && (h.mark = a, C(h.el, "class", Lo("rv-table-bar", a))), q(h.el, a === null ? 0 : l));
    }), this.glyph.draw(t.mark, { ...this.glyphAt(this.labelWidth), scale: V.markScale }, 0);
    const r = this.rect(n);
    this.rings.draw(t.pulses, (a) => ({ d: Vt(r.x - a, r.y - a, r.width + 2 * a, r.height + 2 * a, 4 + a) }));
  }
}
class jx {
  constructor(t, n, s, o, i) {
    this.id = s, this.box = o, this.back = O(t, "g", { class: "rv-table-frame", "data-id": s }, n), this.rings = new Ge(t, O(t, "g", {}, this.back)), this.fill = O(t, "path", { class: "rv-table-fill" }, this.back), this.titleBar = O(t, "path", { class: "rv-table-titlebar" }, this.back), this.titleRule = O(t, "line", { class: "rv-table-rule" }, this.back), this.headRule = O(t, "line", { class: "rv-table-headrule" }, this.back), this.rules = o.rows.slice(1).map(() => O(t, "line", { class: "rv-table-rule rv-table-rowrule" }, this.back)), this.front = O(t, "g", { class: "rv-table-top" }), this.outlines = [0, 1].map(() => ({ el: O(t, "path", { class: "rv-outline" }, this.front), mark: void 0 })), this.labels = [0, 1].map(() => new Qt(t, this.front, "rv-table-title", yt.title, i.measure)), this.glyph = jo(t, this.front), this.badge = new Vn(t, this.front, i);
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
    const i = t ? t.visible * ke(t) : 0;
    if (q(this.back, i), q(this.front, i), !t || i <= 0) return;
    const { x: r, y: a } = this.box, l = V.radius, c = Vt(r, a, n, s, l);
    C(this.fill, "d", c);
    const h = V.title;
    C(this.titleBar, "d", `M${$(r + l)} ${$(a)}H${$(r + n - l)}A${l} ${l} 0 0 1 ${$(r + n)} ${$(a + l)}V${$(a + h)}H${$(r)}V${$(a + l)}A${l} ${l} 0 0 1 ${$(r + l)} ${$(a)}Z`);
    for (const [u, f] of [[this.titleRule, a + h], [this.headRule, a + this.box.rowsTop]])
      C(u, "x1", r), C(u, "x2", r + n), C(u, "y1", f), C(u, "y2", f);
    this.rules.forEach((u, f) => {
      const p = this.box.rows[f + 1];
      p && (C(u, "x1", r + 1), C(u, "x2", r + n - 1), C(u, "y1", a + p.y), C(u, "y2", a + p.y), q(u, o[f + 1] ?? 0));
    }), jt(t.mark).forEach(([u, f], p) => {
      const m = this.outlines[p];
      m && (m.mark !== u && (m.mark = u, C(m.el, "class", Lo("rv-outline", u))), C(m.el, "d", c), q(m.el, f));
    });
    const d = ie(t.mark, "removed");
    jt(t.label).forEach(([u, f], p) => {
      const m = this.labels[p];
      m && (m.set(u, { x: r + V.titlePadX, y: a + (h - yt.title.line) / 2, anchor: "start", width: 1e5, line: yt.title.line }), m.opacity(f), m.strike(d), m.fill(xo(d)), p === 1 && (this.titleWidth = Math.max(0, ...m.lineWidths())));
    }), this.glyph.draw(t.mark, { x: r + V.titlePadX + this.titleWidth + V.markGap + V.markSize / 2, y: a + h / 2, scale: V.markScale }, 0), this.badge.draw(t.badge, { x: r + n - V.badgeInset, y: a + h / 2, scale: 1, align: "end" }), this.rings.draw(t.pulses, (u) => ({ d: Vt(r - u, a - u, n + 2 * u, s + 2 * u, l + u) }));
  }
}
function ti(e, t, n) {
  let s = V.gutter;
  for (const r of e.columns) s += r.width * n(r.global);
  s += V.right;
  const o = e.rows.map((r) => t(r.global)), i = e.rowsTop + o.reduce((r, a) => r + a * V.row, 0) + V.bottom;
  return { width: Math.max(e.titleNeed, s), height: i, shares: o };
}
class Lx {
  constructor(t, n) {
    this.engine = t, this.env = n;
    const s = n.document;
    this.model = t.model, this.sizes = new Q0(t.model, t.states.map((i) => i.lasting), n.measure), this.layout = this.sizes.layout(Qa(n.aspect)), this.element = O(s, "g", { class: "rv-scene rv-table-scene" });
    const o = O(s, "defs", {}, this.element);
    this.world = O(s, "g", { class: "rv-world" }, this.element), this.content = O(s, "g", { class: "rv-content" }, this.world);
    for (const [i, r] of this.layout.tables) {
      if (!this.model.tables.get(i)) continue;
      const l = new jx(s, this.content, i, r, n), c = `${n.idPrefix}-table-${String(this.parts.size)}`, h = O(s, "clipPath", { id: c }, o), d = O(s, "path", {}, h), u = O(s, "g", { "clip-path": `url(#${c})` }, this.content), f = O(s, "g", {}, u), p = O(s, "g", {}, u), m = O(s, "g", {}, u), g = O(s, "g", {}, this.content);
      this.content.appendChild(l.front);
      const b = [];
      for (const y of r.rows)
        for (const k of r.columns)
          b.push(new Px(s, f, g, `${y.global}.${k.id}`, { x: r.x + k.x, y: r.y + y.y, width: k.width, height: V.row }, k.align, n));
      this.parts.set(i, {
        box: r,
        frame: l,
        clip: d,
        columns: r.columns.map((y) => new Cx(s, m, g, y.global, r, y, n)),
        rows: r.rows.map((y) => new Ix(s, p, g, y.global, r, y)),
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
    return this.sizes.choose(Qa(t)).key === this.layout.key;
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
        return i ? { x: o.x + i.x, y: o.y + V.title, width: i.width, height: o.height - V.title } : void 0;
      case "row":
        return r ? { x: o.x, y: o.y + r.y, width: o.width, height: V.row } : void 0;
      case "cell":
        return i && r ? { x: o.x + i.x, y: o.y + r.y, width: i.width, height: V.row } : void 0;
    }
  }
  bounds(t, n) {
    if (t.kind !== "ids") return { rect: this.layout.all, scale: 1 };
    const s = t.ids.map((o) => this.partRect(o)).filter((o) => o !== void 0);
    return s.length === 0 ? this.bounds({ kind: "all" }, n) : { rect: At(ye(s), Ax), scale: 1 };
  }
  extentAt(t, n) {
    const s = (o) => n.lasting.exists.has(o) ? 1 : 0;
    return ti(t, s, s);
  }
  titleWidthOf(t, n) {
    const s = n.objects.get(t)?.label ?? this.model.get(t)?.label ?? "";
    return this.env.measure.width(s, yt.title);
  }
  columnLabelRect(t, n, s, o) {
    const i = s.objects.get(t.id), r = o ? i?.sublabel ?? null : i?.label ?? null;
    if (r === null) return null;
    const a = this.env.measure.width(r, o ? yt.sub : yt.column);
    return { x: t.box.align === "right" ? t.textX() - a : t.textX(), y: n.y + (o ? n.subY : n.labelY), width: a, height: o ? yt.sub.line : yt.column.line };
  }
  anchor(t, n) {
    const s = this.model.get(t);
    if (!s) return;
    const o = this.parts.get(s.table);
    if (!o) return;
    const i = this.state(n.step);
    if (s.type === "table") return { x: o.box.x + V.titlePadX - Qo, y: o.box.y + 4, width: Math.max(1, this.titleWidthOf(t, i)) + 2 * Qo, height: V.title - 8 };
    if (s.type === "column") {
      const r = o.columns.find((l) => l.id === t), a = r ? this.columnLabelRect(r, o.box, i, !1) : null;
      return a ? At(a, Qo) : this.partRect(t);
    }
    if (s.type === "row") {
      const r = o.box.rows.find((a) => a.global === t);
      return r ? { x: o.box.x, y: o.box.y + r.y, width: this.extentAt(o.box, i).width, height: V.row } : void 0;
    }
    return this.partRect(t);
  }
  obstacles(t) {
    const n = this.obstacleCache.get(t);
    if (n) return n;
    const s = this.state(t), o = [], i = [], r = (l, c) => o.push({ x: l - js, y: c - js, width: 2 * js, height: 2 * js });
    for (const [l, c] of this.parts) {
      if (!s.drawn.has(l)) continue;
      const h = c.box, d = this.extentAt(h, s), u = s.objects.get(l), f = this.titleWidthOf(l, s);
      if (o.push({ x: h.x + V.titlePadX - 2, y: h.y + 6, width: f + 4, height: V.title - 12 }), u?.mark && r(h.x + V.titlePadX + f + V.markGap + V.markSize / 2, h.y + V.title / 2), u?.badge) {
        const k = xe(u.badge, this.env.measure);
        o.push({ x: h.x + d.width - V.badgeInset + 8 - k, y: h.y + V.title / 2 - 10, width: k, height: 20 });
      }
      const p = h.x, m = h.y, g = p + d.width, b = m + d.height;
      i.push([
        { x: p, y: m },
        { x: g, y: m },
        { x: g, y: b },
        { x: p, y: b },
        { x: p, y: m }
      ]);
      const y = [m + V.title, m + h.rowsTop, ...h.rows.filter((k) => s.lasting.exists.has(k.global)).map((k) => m + k.y + V.row)];
      for (const k of y) k < b && i.push([{ x: p, y: k }, { x: g, y: k }]);
      for (const k of h.columns) s.lasting.exists.has(k.global) && i.push([{ x: p + k.x + k.width, y: m + V.title }, { x: p + k.x + k.width, y: b }]);
      for (const k of c.columns) {
        if (!s.drawn.has(k.id)) continue;
        for (const w of [!1, !0]) {
          const M = this.columnLabelRect(k, h, s, w);
          M && o.push(At(M, 2));
        }
        const v = this.columnLabelRect(k, h, s, !1);
        if (s.objects.get(k.id)?.mark) {
          const w = k.glyphAt(v?.width ?? 0);
          r(w.x, w.y);
        }
      }
      for (const k of c.rows)
        s.drawn.has(k.id) && s.objects.get(k.id)?.mark && r(h.x + V.gutter / 2, h.y + k.box.y + V.row / 2);
      for (const k of c.cells) {
        if (!s.drawn.has(k.id)) continue;
        const v = s.lasting.tables.get(l)?.values, w = v?.has(k.id) ? v.get(k.id) : void 0, M = w === void 0 ? 0 : cs(w, this.env.measure), z = s.moment.updates.get(k.id), S = z?.previous ? bo(z.previous.value, this.env.measure) : 0, R = M + (S > 0 ? S + (M > 0 ? V.oldGap : 0) : 0);
        if (R > 0) {
          const _ = k.align === "right" ? k.alignedX() - R : k.alignedX();
          o.push({ x: _ - 2, y: k.rect.y + k.rect.height / 2 - yt.value.line / 2, width: R + 4, height: yt.value.line });
        }
        s.objects.get(k.id)?.mark && r(k.rect.x + Ye.inset, k.rect.y + k.rect.height - Ye.inset);
      }
    }
    const a = { rects: o, lines: i };
    return this.obstacleCache.set(t, a), a;
  }
  draw(t, n) {
    for (const [s, o] of this.parts) {
      const i = o.box, r = ti(i, (l) => t.rows.get(l) ?? 0, (l) => t.columns.get(l) ?? 0);
      o.frame.draw(t.objects.get(s), r.width, r.height, r.shares), C(o.clip, "d", Vt(i.x, i.y, r.width, r.height, V.radius));
      const a = i.y + r.height - V.bottom;
      for (const l of o.columns) l.draw(t.objects.get(l.id), a);
      for (const l of o.rows) l.draw(t.objects.get(l.id), r.width);
      for (const l of o.cells) l.draw(t.objects.get(l.id), t.cells.get(l.id));
    }
  }
  shapes(t) {
    const n = this.state(t.step), s = t.frame, o = [];
    for (const [i, r] of this.parts) {
      if (!n.drawn.has(i)) continue;
      const a = r.box, l = s ? ti(a, (d) => s.rows.get(d) ?? 0, (d) => s.columns.get(d) ?? 0) : this.extentAt(a, n);
      o.push({ id: i, form: "body", rect: { x: a.x, y: a.y, width: l.width, height: l.height }, radius: V.radius });
      const c = a.y + V.title, h = a.y + l.height - V.bottom;
      for (const d of a.columns) n.drawn.has(d.global) && o.push({ id: d.global, form: "inset", rect: { x: a.x + d.x, y: c, width: d.width, height: Math.max(0, h - c) } });
      for (const d of a.rows) n.drawn.has(d.global) && o.push({ id: d.global, form: "inset", rect: { x: a.x, y: a.y + d.y, width: l.width, height: V.row } });
      for (const d of a.rows)
        for (const u of a.columns) {
          const f = nn(i, d.id, u.id);
          n.drawn.has(f) && o.push({ id: f, form: "inset", rect: { x: a.x + u.x, y: a.y + d.y, width: u.width, height: V.row } });
        }
    }
    return o;
  }
  destroy() {
    this.element.remove();
  }
}
class Nx {
  constructor(t) {
    this.scene = t, this.model = new ar(t), this.machine = new fn(this.model.index, t.steps, Lh(this.model)), this.selection = Rx(this);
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
    return t < 0 ? ol(this.model, this.machine, -1, 0, o, !1) : $x(this.model, this.machine, t, n, s, o);
  }
  leaving(t, n, s) {
    return ol(this.model, this.machine, t, n, s, !0);
  }
  createView(t) {
    return new Lx(this, t);
  }
}
function En(e) {
  const t = {};
  for (const [n, s] of Object.entries(e)) s !== void 0 && (t[n] = s);
  return t;
}
function Zx(e) {
  return En({ ...e, align: e.align ?? "left" });
}
function Dx(e) {
  const { change: t, ...n } = e;
  return En({ ...n, align: e.align ?? "left" });
}
function Fx(e) {
  const { columns: t, rows: n, ...s } = e;
  return { ...En({ ...s }), columns: t.map(Zx), rows: n.map((o) => En({ ...o, cells: { ...o.cells } })) };
}
function Wx(e) {
  const { addColumn: t, insert: n, cells: s, ...o } = e, i = En({ ...o });
  if (n) {
    const { change: r, ...a } = n;
    i.insert = En({ ...a, cells: { ...a.cells } });
  }
  return s && (i.cells = { ...s }), t && (i.addColumn = Dx(t)), i;
}
function Gx(e) {
  const { apply: t, ...n } = e, s = En({ ...n });
  return t && (s.apply = t.map(Wx)), s;
}
function Hx(e) {
  const t = {
    version: 1,
    template: "table",
    title: e.title,
    tables: e.tables.map(Fx),
    steps: e.steps.map(Gx)
  };
  return e.id !== void 0 && (t.id = e.id), e.summary !== void 0 && (t.summary = e.summary), t;
}
const Bx = `
.rv-root .rv-table-fill { fill: var(--rv-surface); }
.rv-root .rv-table-titlebar { fill: var(--rv-frame-fill); }
.rv-root .rv-table-rule { stroke: var(--rv-frame-line); stroke-width: 1; }
.rv-root .rv-table-headrule { stroke: var(--rv-mid); stroke-width: 1.2; }
.rv-root .rv-table-title { fill: var(--rv-text); font-size: ${String(yt.title.size)}px; font-weight: ${String(yt.title.weight)}; }
.rv-root .rv-table-col { fill: var(--rv-text); font-size: ${String(yt.column.size)}px; font-weight: ${String(yt.column.weight)}; }
.rv-root .rv-table-sub { fill: var(--rv-text-2); font-size: ${String(yt.sub.size)}px; font-weight: ${String(yt.sub.weight)}; }
.rv-root .rv-table-value { fill: var(--rv-text); font-size: ${String(yt.value.size)}px; font-weight: ${String(yt.value.weight)}; }
.rv-root .rv-table-value.rv-table-null { fill: var(--rv-text-3); font-style: italic; }
.rv-root .rv-table-bar { fill: none; stroke: none; stroke-width: 2.8; stroke-linecap: butt; }
.rv-root .rv-table-bar.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-bar.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-bar.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 5 3.5; }
.rv-root .rv-table-cellmark { fill: none; stroke: none; stroke-width: 1.7; }
.rv-root .rv-table-cellmark.rv-m-added { stroke: var(--rv-accent-line); }
.rv-root .rv-table-cellmark.rv-m-changed { stroke: var(--rv-accent-line); stroke-dasharray: 5 3; }
.rv-root .rv-table-cellmark.rv-m-removed { stroke: var(--rv-mid); stroke-dasharray: 4 3; }
`, Ux = Ao({
  name: "table",
  summary: "Rows and values before and after, changed step by step with inserts, updates, deletes and new columns: what a migration or a backfill does to existing rows, a fix that changes stored data, or a few options compared field by field. Not for how components talk to each other (flow), the columns, types and keys themselves (schema), or one measured number compared across options (chart).",
  example: "table-order-status.json",
  schema: px,
  css: Bx,
  normalise: Hx,
  check: (e, t, n) => {
    xx(e, t, n);
  },
  size: (e) => ex(e),
  engine: (e) => new Nx(e)
}), Vx = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ Object.defineProperty({
  __proto__: null,
  flow: Cy,
  pipeline: N0,
  sequence: Dw,
  table: Ux
}, Symbol.toStringTag, { value: "Module" })), ko = ["flow", "sequence", "pipeline", "table", "states", "timeline", "schema", "chart", "code", "tree", "buckets", "layout", "checklist"];
function rl(e) {
  const t = ko.indexOf(e);
  return t < 0 ? ko.length : t;
}
const vs = new Map(
  Object.values(Vx).sort((e, t) => rl(e.name) - rl(t.name) || (e.name < t.name ? -1 : e.name > t.name ? 1 : 0)).map((e) => [e.name, e])
), An = "http://www.w3.org/2000/svg";
class qx {
  constructor(t) {
    this.scene = t;
  }
  scene;
  kinds = Ci();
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
    const i = [], r = t > 0 ? this.scene.steps[t - 1]?.title : void 0, a = $n(n, o);
    r !== void 0 && a > 0 && i.push({ key: `title:${String(t - 1)}`, step: t - 1, text: r, opacity: a });
    const l = this.scene.steps[t]?.title, c = ne(s.byId.get("title"), n);
    return l !== void 0 && c > 0 && i.push({ key: `title:${String(t)}`, step: t, text: l, opacity: c }), this.base(i);
  }
  leaving(t, n, s) {
    const o = this.scene.steps[t]?.title, i = $n(n, s);
    return this.base(o !== void 0 && i > 0 ? [{ key: `title:${String(t)}`, step: t, text: o, opacity: i }] : []);
  }
  createView(t) {
    return new Xx(this.scene, t);
  }
}
const Pn = { x: 0, y: 0, width: 420, height: 160 };
class Xx {
  element;
  world;
  content;
  constructor(t, n) {
    const s = n.document;
    this.element = s.createElementNS(An, "g"), this.element.setAttribute("class", "rv-scene rv-placeholder"), this.world = s.createElementNS(An, "g"), this.element.appendChild(this.world), this.content = s.createElementNS(An, "g"), this.world.appendChild(this.content);
    const o = s.createElementNS(An, "rect");
    o.setAttribute("x", "0"), o.setAttribute("y", "0"), o.setAttribute("width", String(Pn.width)), o.setAttribute("height", String(Pn.height)), o.setAttribute("rx", "14"), o.setAttribute("class", "rv-placeholder-box"), this.content.appendChild(o);
    const i = s.createElementNS(An, "text");
    i.setAttribute("x", String(Pn.width / 2)), i.setAttribute("y", "70"), i.setAttribute("class", "rv-placeholder-title"), i.textContent = t.title, this.content.appendChild(i);
    const r = s.createElementNS(An, "text");
    r.setAttribute("x", String(Pn.width / 2)), r.setAttribute("y", "100"), r.setAttribute("class", "rv-placeholder-note"), r.textContent = `The ${t.template} template is not available in this build.`, this.content.appendChild(r);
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
const Yx = { drawn: vs, named: ko };
function Fh(e) {
  return ib(e, Yx);
}
function Kx(e) {
  const t = vs.get(e.template);
  return t ? t.engine(e) : new qx(e);
}
function dr(e) {
  return new rb(e, Kx);
}
function Wh(e) {
  const t = Fh(e);
  if (!t.ok) throw new Ii(t.issues, t.warnings);
  return dr(t.value);
}
function U1(e) {
  const t = Wh(e);
  return t.flat.map((n) => t.stepInfo(n.index));
}
const Jx = `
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
.rv-root .rv-mono { font-family: ${Ic}; }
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
function Qx(e) {
  return Jx.replace(/PREFIX/g, e);
}
const Gh = {
  maxScale: ct.maxScale,
  pad: ct.pad
};
function Hh(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function hs(e, t) {
  const n = e.rect, s = Math.max(1, t.width - 2 * t.pad), o = Math.max(1, t.height - t.top - 2 * t.pad), i = s / Math.max(1, n.width), r = o / Math.max(1, n.height), a = Gh.maxScale / Math.max(1e-6, e.scale), l = Math.max(1e-4, Math.min(i, r, a));
  return { cx: n.x + n.width / 2, cy: n.y + n.height / 2, zoom: l };
}
function Bh(e, t, n, s) {
  if (n <= 0) return e;
  if (n >= 1) return t;
  const o = Hh(s), i = Math.exp(Math.log(e.zoom) * (1 - n) + Math.log(t.zoom) * n), r = t.zoom / e.zoom;
  if (Math.abs(1 - r) < 1e-3)
    return { cx: e.cx + (t.cx - e.cx) * n, cy: e.cy + (t.cy - e.cy) * n, zoom: i };
  const a = o.x + t.zoom * (e.cx - t.cx) / (1 - r), l = o.y + t.zoom * (e.cy - t.cy) / (1 - r), c = (a - o.x) / e.zoom + e.cx, h = (l - o.y) / e.zoom + e.cy;
  return { cx: c - (a - o.x) / i, cy: h - (l - o.y) / i, zoom: i };
}
function Ln(e, t) {
  const n = Hh(t);
  return { x: n.x - e.cx * e.zoom, y: n.y - e.cy * e.zoom, scale: e.zoom };
}
function bn(e, t, n, s) {
  const o = Ln(e, t);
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
class t1 {
  constructor(t, n, s) {
    this.doc = t, this.measure = s, this.root = O(t, "g", { class: "rv-hud" }, n), this.noteLayer = O(t, "g", {}, this.root), this.titleLayer = O(t, "g", {}, this.root);
  }
  doc;
  measure;
  root;
  titles = /* @__PURE__ */ new Map();
  notes = /* @__PURE__ */ new Map();
  titleLayer;
  noteLayer;
  drawTitles(t, n) {
    const s = /* @__PURE__ */ new Set(), o = eh(n);
    for (const i of t) {
      s.add(i.key);
      let r = this.titles.get(i.key);
      if (!r) {
        const a = O(this.doc, "g", {}, this.titleLayer), l = O(this.doc, "rect", { class: "rv-title-rule", x: $t.titleX, y: $t.titleY + 2, width: 3, rx: 1.5 }, a);
        r = { root: a, rule: l, text: new Qt(this.doc, a, "rv-title-text", I.title, this.measure) }, this.titles.set(i.key, r);
      }
      r.text.set(i.text, { x: $t.titleX + 13, y: $t.titleY, anchor: "start", width: o, line: I.title.line }), C(r.rule, "height", Math.max(1, r.text.lineCount()) * I.title.line - 4), q(r.root, i.opacity);
    }
    for (const [i, r] of this.titles)
      s.has(i) || (r.root.remove(), this.titles.delete(i));
  }
  noteSize(t, n = $t.noteMax) {
    const s = te(t, I.callout, n, this.measure);
    let o = 0;
    for (const i of s) o = Math.max(o, this.measure.width(i, I.callout));
    return { width: Math.ceil(o) + 2 * $t.notePadX, height: s.length * I.callout.line + 2 * $t.notePadY, lines: s };
  }
  // Where a callout goes (section 13): never over its own object, the objects its step focuses on, another
  // callout or another callout's leader; over no node, label or line when a place without them exists in
  // the picture; otherwise where it covers the least. In a narrow picture it may wrap narrower to find room.
  place(t, n, s, o, i, r = []) {
    const a = Ct.bigShare * i.width * i.height, l = r.filter((h) => h.width * h.height <= a);
    let c = null;
    return [$t.noteMax, ...Ct.narrower.filter((h) => h < $t.noteMax)].forEach((h, d) => {
      if (c && c.score < Ct.cover) return;
      const u = this.placeWrapped(t, h, n, s, o, i, l), f = u.score + d * Ct.narrowCost;
      (!c || f < c.score) && (c = { score: f, placement: u.placement });
    }), c?.placement ?? { dx: 0, dy: 0, ...this.noteSize(t), wrap: $t.noteMax };
  }
  placeWrapped(t, n, s, o, i, r, a) {
    const l = this.noteSize(t, n), c = l.width, h = l.height, d = s.x + s.width / 2, u = s.y + s.height / 2, f = (M) => Math.max(r.x, Math.min(r.x + r.width - c, M)), p = (M) => Math.max(r.y, Math.min(r.y + r.height - h, M)), m = [];
    for (const M of Ct.rings) {
      const z = $t.noteGap + M;
      for (const S of Ct.angles) {
        const R = Math.cos(S * Math.PI / 180), _ = -Math.sin(S * Math.PI / 180), A = Math.min(
          Math.abs(R) > 1e-6 ? (s.width / 2 + z + c / 2) / Math.abs(R) : 1 / 0,
          Math.abs(_) > 1e-6 ? (s.height / 2 + z + h / 2) / Math.abs(_) : 1 / 0
        );
        m.push([f(d + R * A - c / 2), p(u + _ * A - h / 2)]);
      }
    }
    const g = Math.min(Ct.grid, Math.max(Ct.gridMin, Math.round(Math.min(r.width, r.height) / Ct.gridCells)));
    for (let M = r.y; M <= r.y + r.height - h; M += g)
      for (let z = r.x; z <= r.x + r.width - c; z += g) m.push([z, M]);
    const b = (M) => Tn(M, s) >= 0.5 * Math.min(M.width * M.height, s.width * s.height), y = o.rects.filter((M) => !b(M)), k = [];
    for (const M of o.lines)
      for (let z = 0; z + 1 < M.length; z++) {
        const S = M[z], R = M[z + 1];
        k.push([S.x, S.y, R.x, R.y]);
      }
    let v = m[0] ?? [d, u], w = 1 / 0;
    return m.forEach(([M, z], S) => {
      const R = { x: M, y: z, width: c, height: h }, _ = Math.max(M, Math.min(d, M + c)), A = Math.max(z, Math.min(u, z + h)), P = Math.max(s.x, Math.min(_, s.x + s.width)), G = Math.max(s.y, Math.min(A, s.y + s.height));
      let N = S * Ct.order + Math.hypot(_ - P, A - G) * Ct.length;
      Tn(R, s) > 0 && (N += Ct.forbid);
      for (const et of a) (Tn(R, et) > 0 || Tn(et, s) === 0 && Yn(_, A, P, G, et)) && (N += Ct.forbid);
      for (const et of i) {
        if (N >= w) return;
        Tn(R, et.bubble) > 0 && (N += Ct.forbid), Yn(_, A, P, G, et.bubble) && (N += Ct.forbid);
        const [rt, st, dt, X] = et.leader;
        Yn(rt, st, dt, X, R) && (N += Ct.forbid);
      }
      let lt = 0, it = 0;
      for (const et of y) {
        if (N >= w) return;
        const rt = Tn(R, et);
        rt > 0 && (lt += rt, it++), Yn(_, A, P, G, et) && (N += Ct.leaderText);
      }
      lt > 0 && (N += Ct.cover + it * Ct.object + lt * Ct.area);
      for (const [et, rt, st, dt] of k) {
        if (N >= w) return;
        Yn(et, rt, st, dt, R) && (N += Ct.line);
      }
      N < w && (w = N, v = [M, z]);
    }), { score: w, placement: { dx: v[0] - d, dy: v[1] - u, width: c, height: h, wrap: n } };
  }
  leader(t, n) {
    const s = t.x + t.width / 2, o = t.y + t.height / 2, i = s + n.dx, r = o + n.dy, a = Math.max(i, Math.min(s, i + n.width)), l = Math.max(r, Math.min(o, r + n.height)), c = Math.max(t.x, Math.min(a, t.x + t.width)), h = Math.max(t.y, Math.min(l, t.y + t.height));
    return [a, l, c, h];
  }
  drawNote(t, n, s) {
    let o = this.notes.get(t.key);
    if (!o) {
      const f = O(this.doc, "g", { class: "rv-note" });
      let p = null;
      for (const [y, k] of this.notes) al(y, t.key) > 0 && (p === null || al(y, this.keyOf(p)) < 0) && (p = k.root);
      this.noteLayer.insertBefore(f, p);
      const m = O(this.doc, "line", { class: "rv-note-leader" }, f), g = O(this.doc, "circle", { class: "rv-note-dot", r: 3.2 }, f), b = O(this.doc, "rect", { class: "rv-note-box", rx: 8 }, f);
      o = { root: f, box: b, leader: m, dot: g, text: new Qt(this.doc, f, "rv-note-text", I.callout, this.measure), size: null, value: "" }, this.notes.set(t.key, o);
    }
    const i = n.x + n.width / 2, r = n.y + n.height / 2, a = i + s.dx, l = r + s.dy;
    C(o.box, "x", a), C(o.box, "y", l), C(o.box, "width", s.width), C(o.box, "height", s.height), o.text.set(t.text, { x: a + $t.notePadX, y: l + $t.notePadY, anchor: "start", width: s.wrap + 1, line: I.callout.line });
    const c = Math.max(a, Math.min(i, a + s.width)), h = Math.max(l, Math.min(r, l + s.height)), d = Math.max(n.x, Math.min(c, n.x + n.width)), u = Math.max(n.y, Math.min(h, n.y + n.height));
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
function al(e, t) {
  const n = e.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o), s = t.split(":").map((o) => /^\d+$/.test(o) ? Number(o) : o);
  for (let o = 0; o < Math.max(n.length, s.length); o++) {
    const i = n[o], r = s[o];
    if (i !== r)
      return i === void 0 ? -1 : r === void 0 ? 1 : typeof i == "number" && typeof r == "number" ? i - r : String(i) < String(r) ? -1 : 1;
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
}, e1 = `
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
`, n1 = "M0 0L0 15.5L4 11.8L7.1 18.4L9.8 17.2L6.8 10.7L12 10.6Z";
function Zn(e, t) {
  const n = t({ x: e.x, y: e.y }), s = t({ x: e.x + e.width, y: e.y + e.height });
  return { x: Math.min(n.x, s.x), y: Math.min(n.y, s.y), width: Math.abs(s.x - n.x), height: Math.abs(s.y - n.y) };
}
function ll(e, t) {
  if (e.form !== "line") return Zn(e.rect, t);
  let n = 1 / 0, s = 1 / 0, o = -1 / 0, i = -1 / 0;
  const r = (a) => {
    n = Math.min(n, a.x), s = Math.min(s, a.y), o = Math.max(o, a.x), i = Math.max(i, a.y);
  };
  for (const a of e.points) r(t(a));
  for (const a of e.areas) {
    const l = Zn(a, t);
    r(l), r({ x: l.x + l.width, y: l.y + l.height });
  }
  return { x: n, y: s, width: Math.max(0, o - n), height: Math.max(0, i - s) };
}
function cl(e, t) {
  return { x: e.x - t, y: e.y - t, width: Math.max(0, e.width + 2 * t), height: Math.max(0, e.height + 2 * t) };
}
function s1(e) {
  return e.map((t, n) => `${n === 0 ? "M" : "L"}${$(t.x)} ${$(t.y)}`).join("");
}
function o1(e, t) {
  const n = Math.min(t, e.width / 3, e.height / 3), s = e.x, o = e.y, i = e.x + e.width, r = e.y + e.height;
  return [
    `M${$(s)} ${$(o + n)}V${$(o)}H${$(s + n)}`,
    `M${$(i - n)} ${$(o)}H${$(i)}V${$(o + n)}`,
    `M${$(i)} ${$(r - n)}V${$(r)}H${$(i - n)}`,
    `M${$(s + n)} ${$(r)}H${$(s)}V${$(r - n)}`
  ].join("");
}
function hl(e, t, n) {
  const s = t.x - e.x, o = t.y - e.y, i = Math.hypot(s, o) || 1, r = -o / i, a = s / i;
  return `M${$(e.x + r * n)} ${$(e.y + a * n)}L${$(e.x - r * n)} ${$(e.y - a * n)}`;
}
function i1(e) {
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
class ul {
  constructor(t, n) {
    this.doc = t, this.root = O(t, "g", { class: "rv-signs" }, n), this.backRoot = O(t, "g", { class: "rv-back" }, this.root), O(this.doc, "circle", { class: "rv-back-box", r: Ht.back.radius }, this.backRoot), O(this.doc, "path", { class: "rv-back-glyph", d: "M2 -5L-3 0L2 5" }, this.backRoot), q(this.backRoot, 0);
  }
  doc;
  root;
  views = [];
  backRoot;
  view(t) {
    let n = this.views[t];
    if (!n) {
      const s = O(this.doc, "g", { class: "rv-sign" }, this.root);
      n = {
        root: s,
        point: O(this.doc, "path", {}, s),
        focus: O(this.doc, "path", {}, s),
        hover: O(this.doc, "path", {}, s),
        select: O(this.doc, "path", {}, s),
        bracket: O(this.doc, "path", {}, s),
        pointer: O(this.doc, "path", { class: "rv-sign-pointer", d: n1 }, s)
      }, this.views[t] = n, this.root.insertBefore(n.root, this.backRoot);
    }
    return n;
  }
  draw(t, n) {
    let s = 0;
    for (const o of t)
      o.opacity <= 0 || !(o.selected || o.hovered || o.focused || o.pointed) || o.shapes.forEach((i, r) => {
        const a = this.view(s++);
        q(a.root, o.opacity), this.drawShape(a, i, o, n, r === 0);
      });
    for (let o = s; o < this.views.length; o++) {
      const i = this.views[o];
      i && q(i.root, 0);
    }
  }
  drawShape(t, n, s, o, i) {
    const r = (y, k, v, w) => {
      q(y, k ? 1 : 0), k && (C(y, "class", v), C(y, "d", w));
    }, a = s.hovered && !s.selected;
    if (n.form === "line") {
      const y = n.points.map(o), k = s1(y);
      r(t.point, s.pointed, "rv-sign-line rv-sign-point", k), r(t.focus, s.focused, "rv-sign-line rv-sign-focus", k), r(t.hover, a, "rv-sign-line rv-sign-hover", k), r(t.select, s.selected, "rv-sign-line rv-sign-select", k);
      const v = y[0], w = y[y.length - 1], M = v && w && y.length > 1 ? `${hl(v, y[1], Ht.lineBracket)}${hl(w, y[y.length - 2], Ht.lineBracket)}` : "";
      r(t.bracket, s.selected && M !== "", "rv-sign-ends", M);
      const z = i1(y), S = { x: z.at.x + z.normal.x * 4, y: z.at.y + z.normal.y * 4 }, R = Math.atan2(z.normal.y, z.normal.x) * 180 / Math.PI - 45;
      this.pointer(t, s.pointed && i, S, R);
      return;
    }
    const l = n.form === "inset", c = Zn(n.rect, o), h = c.width / Math.max(1e-6, n.rect.width), d = n.form === "body" ? n.radius * h : 2, u = (y) => {
      const k = cl(c, y);
      return Vt(k.x, k.y, k.width, k.height, Math.max(0, d + y));
    }, f = l ? Ht.inset : { select: Ht.select, focus: Ht.focus, point: Ht.point }, p = l ? -h : 1, m = l ? "rv-sign-inset " : "";
    r(t.point, s.pointed, `${m}rv-sign-point`, u(p * f.point)), r(t.focus, s.focused, `${m}rv-sign-focus`, u(p * f.focus)), r(t.hover, a, `${m}rv-sign-hover`, u(p * f.select)), r(t.select, s.selected, `${m}rv-sign-select`, u(p * f.select)), r(t.bracket, s.selected, `${m}rv-sign-bracket`, o1(cl(c, p * f.select), l ? Ht.inset.bracket : Ht.bracket));
    const g = l ? Ht.pointerGap : Ht.point + Ht.pointWidth / 2 + 1, b = { x: c.x - g * 0.72, y: c.y - g * 0.72 };
    this.pointer(t, s.pointed && i, b, 180);
  }
  pointer(t, n, s, o) {
    q(t.pointer, n ? 1 : 0), n && C(t.pointer, "transform", `${Jt(s.x, s.y)} rotate(${$(o)})`);
  }
  drawBack(t, n) {
    q(this.backRoot, t ? 1 : 0), t && (C(this.backRoot, "transform", Jt(t.x, t.y)), C(this.backRoot, "class", n ? "rv-back rv-hot" : "rv-back"));
  }
  static backCentre(t) {
    return { x: t.x - Ht.back.radius - Ht.back.gap, y: t.y };
  }
}
class r1 {
  rect;
  constructor(t, n) {
    this.rect = O(t, "rect", { class: "rv-marquee" }, n), q(this.rect, 0);
  }
  draw(t) {
    q(this.rect, t ? 1 : 0), t && (C(this.rect, "x", t.x), C(this.rect, "y", t.y), C(this.rect, "width", t.width), C(this.rect, "height", t.height));
  }
}
class dl {
  root;
  leader;
  box;
  title;
  body;
  key = "";
  size = { width: 0, height: 0 };
  constructor(t, n, s, o) {
    this.root = O(t, "g", { class: o === "note" ? "rv-tip" : "rv-point-tip" }, n), this.leader = O(t, "line", { class: "rv-point-leader" }, this.root), this.box = O(t, "rect", { class: o === "note" ? "rv-tip-box" : "rv-point-box", rx: 8 }, this.root), this.title = o === "note" ? new Qt(t, this.root, "rv-tip-title", { ...I.callout, weight: 600 }, s) : null, this.body = new Qt(t, this.root, o === "note" ? "rv-tip-text" : "rv-point-text", I.callout, s), q(this.root, 0);
  }
  layout(t, n) {
    return { x: t + $t.notePadX, y: n + $t.notePadY, anchor: "start", width: $t.noteMax + 1, line: I.callout.line };
  }
  measureText(t, n) {
    const s = `${t ?? ""}\0${n}`;
    if (s === this.key) return this.size;
    this.title?.set(t, this.layout(0, 0)), this.body.set(n, this.layout(0, 0));
    const o = [...this.title?.lineWidths() ?? [], ...this.body.lineWidths()], i = (this.title?.lineCount() ?? 0) + this.body.lineCount();
    return this.key = s, this.size = { width: Math.ceil(Math.max(0, ...o)) + 2 * $t.notePadX, height: i * I.callout.line + 2 * $t.notePadY }, this.size;
  }
  place(t, n, s) {
    const o = Ht.tip.gap, r = t.y - o - n.height >= s.y ? t.y - o - n.height : Math.min(s.y + s.height - n.height, t.y + t.height + o);
    return { x: Math.max(s.x, Math.min(s.x + s.width - n.width, t.x + t.width / 2 - n.width / 2)), y: Math.max(s.y, r) };
  }
  draw(t, n, s, o = null) {
    if (q(this.root, n !== null && s ? 1 : 0), n === null || !s) return;
    const i = this.measureText(t, n);
    C(this.box, "x", s.x), C(this.box, "y", s.y), C(this.box, "width", i.width), C(this.box, "height", i.height), q(this.leader, o ? 1 : 0), o && (C(this.leader, "x1", o[0]), C(this.leader, "y1", o[1]), C(this.leader, "x2", o[2]), C(this.leader, "y2", o[3]));
    const r = this.title?.lineCount() ?? 0;
    this.title?.set(t, this.layout(s.x, s.y)), this.body.set(n, { ...this.layout(s.x, s.y), y: s.y + $t.notePadY + r * I.callout.line });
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
class a1 {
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
    const n = this.local(t), s = t.deltaMode === 1 ? mn.lineHeight : t.deltaMode === 2 ? 400 : 1, o = t.deltaY * s;
    if (o === 0) return;
    const i = this.now();
    i - this.lastWheel > mn.wheelGap && (this.recent = null, this.viewer.finish(this.viewer.begin(), "zoom")), this.lastWheel = i, this.viewer.zoomAt(n.x, n.y, Math.exp(-o * (t.ctrlKey ? mn.pinchRate : mn.wheelRate)));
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
function l1(e, t) {
  return t === null ? [] : [...e.drill?.holders(t) ?? [], t];
}
function $o(e, t, n, s) {
  const o = t.drill, i = s !== void 0 && o ? s : o?.open(n.step) ?? null, r = s !== void 0 && o ? o.drawn(n.step, s) : t.state(n.step).drawn;
  return { scene: e, source: t, ...n, drawn: r, openPath: l1(t, i), picture: t.picture?.() ?? e.template };
}
function Uh(e, t) {
  const n = e.items.find((s) => s.id === t);
  return n ? { id: t, label: n.label, type: n.type, text: e.text, payload: e } : null;
}
function fl(e, t) {
  if (!e.drawn.has(t)) return null;
  const n = Kh(e, [t]);
  return n ? Uh(n, t) : null;
}
function Vh(e, t, n) {
  const s = e.drill;
  if (!s) return;
  const o = s.holders(n), i = o[o.length - 1] ?? null;
  return s.drawn(t, i).has(n) ? i : void 0;
}
function c1(e, t, n, s) {
  const o = $o(e, t, n);
  if (o.drawn.has(s)) return fl(o, s);
  const i = Vh(t, n.step, s);
  return i === void 0 ? null : fl($o(e, t, n, i), s);
}
function qh(e, t) {
  for (let n = t; n >= 0; n--) {
    const s = e.steps[n]?.part;
    if (s !== void 0) return s;
  }
  return null;
}
function Xh(e, t) {
  const n = new Set(e), s = t.filter((o) => n.has(o));
  for (const o of n) s.includes(o) || s.push(o);
  return s;
}
function h1(e, t, n) {
  if (t.length === 0) return null;
  const s = new Set(e), o = t.filter((i) => !s.has(i));
  return Xh(o.length > 0 ? o : t, n)[0] ?? null;
}
function u1(e, t) {
  if (e.length !== t.length) return !1;
  const n = new Set(e);
  return t.every((s) => n.has(s));
}
function Yh(e, t) {
  const n = e.source;
  return { step: e.step, state: n.state(e.step, t), drawn: e.drawn, openPath: e.openPath, label: (s) => n.label(s, n.state(e.step, s)) };
}
function d1(e, t) {
  const n = Yh(e, t), s = e.source.facts(t, n), o = n.state.objects.get(t);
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
function Kh(e, t) {
  if (t.length === 0) return null;
  const n = Xh(t, e.source.order(e.drawn)).flatMap((i) => {
    const r = d1(e, i);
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
    part: e.step >= 0 ? qh(e.scene, e.step) : null,
    stepTitle: s?.title ?? null,
    say: s?.say ?? null,
    openPath: [...e.openPath],
    items: n.map((i) => i.item),
    text: ""
  };
  return o.text = x1(o, n.map((i) => i.facts), e), o;
}
const f1 = {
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
function p1(e) {
  const t = f1[e];
  if (t) return t;
  const n = e.replace(/-/g, " ");
  return `${n[0]?.toUpperCase() ?? ""}${n.slice(1)}`;
}
function Ls(e) {
  return /[.!?…]["”')]?$/.test(e) ? e : `${e}.`;
}
function m1(e) {
  return e === null ? "null" : typeof e == "number" ? $c(e) : String(e);
}
function g1(e) {
  const t = e.line !== void 0 ? `${e.file}:${String(e.line)}` : e.file;
  return e.symbol !== void 0 ? `${t} (${e.symbol})` : t;
}
function b1(e) {
  return e.label !== null ? `packet ${T(e.label)} (${e.tone})` : `packet (${e.tone})`;
}
function v1(e, t) {
  const n = [`${t.noun} ${T(e.label)} (id ${e.id})`];
  return e.sublabel !== void 0 && n.push(T(e.sublabel)), n.push(...t.where ?? []), n.join(", ");
}
function y1(e) {
  const t = [], n = e.state;
  return n.status !== "idle" && t.push(`Status: ${n.status}.`), n.badge !== null && t.push(`Badge: ${T(n.badge)}.`), n.mark !== null && t.push(`Marked as ${n.mark}.`), n.emphasis === "focused" && t.push("In focus."), n.emphasis === "dimmed" && t.push("Dimmed, out of focus."), t;
}
function w1(e, t, n) {
  const s = [[`${String(n)}. ${Ls(v1(e, t))}`, ...y1(e)].join(" ")], o = (a) => s.push(`   ${a}`);
  e.note !== void 0 && o(`Note: ${Ls(e.note)}`), e.ref && o(`Code: ${e.ref.map(g1).join("; ")}.`), e.data && o(`Facts: ${Object.entries(e.data).map(([a, l]) => `${a} = ${m1(l)}`).join("; ")}.`);
  for (const a of t.sentences ?? []) o(Ls(a));
  const i = new Set(t.told ?? []), r = /* @__PURE__ */ new Map();
  for (const a of e.relations) {
    if (i.has(a.role)) continue;
    const l = a.viaLabel ? `${a.label} (${a.viaLabel})` : a.label;
    r.set(a.role, [...r.get(a.role) ?? [], l]);
  }
  for (const [a, l] of r) o(`${p1(a)}: ${l.join(", ")}.`);
  e.state.packets.length > 0 && o(`Moving here now: ${e.state.packets.map(b1).join(", ")}.`);
  for (const a of e.state.callouts) o(`Callout: ${T(a)}.`);
  for (const a of t.after ?? []) o(Ls(a));
  return s;
}
function x1(e, t, n) {
  const s = (r) => n.source.label(r, n.source.state(n.step, r)), o = [`in the picture ${T(e.sceneTitle)} (${n.picture})`];
  n.sceneCount > 1 && o.push(`scene ${String(n.sceneNumber)} of ${String(n.sceneCount)}`), e.step < 0 ? o.push("before the first step") : (o.push(`at step ${String(e.step + 1)} of ${String(e.stepCount)}`), e.part !== null && o.push(`chapter ${T(e.part)}`));
  const i = [`The viewer selected ${vn(e.items.length, "object")} ${o.join(", ")}.`];
  return e.openPath.length > 0 && i.push(`The picture is opened to show what is inside ${e.openPath.map((r) => T(s(r))).join(" › ")}.`), e.stepTitle !== null && i.push(`Title at this step: ${T(e.stepTitle)}.`), e.items.forEach((r, a) => {
    const l = t[a];
    l && i.push(...w1(r, l, a + 1));
  }), e.say !== null && i.push(`Narration at this step: ${T(e.say)}`), i.join(`
`);
}
function k1(e) {
  return e === null ? "null" : JSON.stringify(e);
}
function $1(e, t, n) {
  const s = [`in the picture ${T(e.scene.title)} (${e.picture})`];
  if (e.sceneCount > 1 && s.push(`scene ${String(e.sceneNumber)} of ${String(e.sceneCount)}`), e.step < 0) s.push("before the first step");
  else {
    s.push(`at step ${String(e.step + 1)} of ${String(e.scene.steps.length)}`);
    const r = qh(e.scene, e.step);
    r !== null && s.push(`chapter ${T(r)}`);
  }
  return `${`The viewer is looking inside ${t.map((r) => T(r.label)).join(" › ")} ${s.join(", ")}.`} ${n ? "The viewer opened it." : "The show opened it at this step."}`;
}
function M1(e, t, n, s) {
  const o = t?.drill;
  if (!t || !o) return null;
  const i = $o(e, t, n, s);
  if (i.openPath.length === 0) return null;
  const r = i.openPath.map((l) => ({ id: l, label: t.label(l, t.state(i.step, l)) })), a = s !== void 0 && s !== o.open(i.step);
  return { sceneId: e.id ?? null, step: i.step, openPath: r, byViewer: a, text: $1(i, r, a) };
}
function pl(e) {
  return e === null ? "null" : JSON.stringify(e);
}
const ml = 400, gl = 400, S1 = 0.5, bl = 80;
function _1(e) {
  return { x: e.width / 2, y: e.top + (e.height - e.top) / 2 };
}
function E1(e, t, n, s) {
  const o = Ln(e, t);
  return { x: (n - o.x) / o.scale, y: (s - o.y) / o.scale };
}
function O1(e, t) {
  let n = 1 / 0;
  for (let s = 1; s < t.length; s++) {
    const o = t[s - 1], i = t[s], r = i.x - o.x, a = i.y - o.y, l = r * r + a * a, c = l > 0 ? Math.max(0, Math.min(1, ((e.x - o.x) * r + (e.y - o.y) * a) / l)) : 0;
    n = Math.min(n, Math.hypot(e.x - (o.x + r * c), e.y - (o.y + a * c)));
  }
  return n;
}
function vl(e, t) {
  return e.x >= t.x && e.x <= t.x + t.width && e.y >= t.y && e.y <= t.y + t.height;
}
function z1(e, t) {
  return t.x >= e.x && t.y >= e.y && t.x + t.width <= e.x + e.width && t.y + t.height <= e.y + e.height;
}
class T1 {
  constructor(t, n, s, o, i, r, a, l, c, h) {
    this.program = t, this.step = n, this.now = s, this.motion = o, this.hooks = i, this.interactive = r, this.doc = a, this.signParent = l, this.marquee = new r1(a, c), this.noteTip = new dl(a, c, h, "note"), this.pointTip = new dl(a, c, h, "point"), this.placed = pl(this.openPlace());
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
    return o ? $o(n.scene, o, { index: this.step(), step: s, sceneNumber: n.index + 1, sceneCount: this.program.scenes.length }, t) : null;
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
    return t ? Kh(t, this.selection) : null;
  }
  selected() {
    return this.selection;
  }
  openPlace() {
    const { entry: t, local: n } = this.where(), s = this.pointOpened ? this.pointOpened.before : this.open;
    return M1(t.scene, t.engine.selection, { index: this.step(), step: n, sceneNumber: t.index + 1, sceneCount: this.program.scenes.length }, s);
  }
  sync() {
    const t = this.payload(), n = k1(t);
    n !== this.emitted && (this.emitted = n, this.hooks.emitSelect(t));
    const s = this.openPlace(), o = pl(s);
    o !== this.placed && (this.placed = o, this.hooks.emitPlace(s));
  }
  openKey() {
    return JSON.stringify(this.scope()?.openPath ?? []);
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
    this.pathMoved = !1, this.pointing = null, this.pointOpened = null, this.open = void 0, this.openMove = null, this.move = null, this.marqueeRect = null;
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
    this.move = { from: n, to: t, start: this.now(), duration: this.motion() === "reduced" ? 0 : ml }, this.hooks.invalidate();
  }
  steering() {
    return this.move !== null;
  }
  opening() {
    if (!this.source()?.drill || this.open === void 0 && !this.openMove) return null;
    const t = this.effectiveOpen();
    let n = 1, s = t;
    return this.openMove && (n = this.motion() === "reduced" ? 1 : Math.min(1, (this.now() - this.openMove.start) / ml), s = this.openMove.from, n >= 1 && (this.openMove = null)), { from: s, to: t, p: n };
  }
  frame(t, n, s, o, i) {
    const r = this.opening(), a = t.engine.selection?.drill;
    return r && a ? a.frame(n, s, o, i, r) : t.engine.frame(n, s, o, i);
  }
  camera(t, n, s, o) {
    const i = this.move;
    if (!i) return t;
    const r = i.to.kind === "view" ? i.to.view : i.to.kind === "region" ? hs(n.bounds(i.to.region, s), o) : t, a = i.duration > 0 ? Math.min(1, (this.now() - i.start) / i.duration) : 1;
    return a >= 1 ? (i.to.kind === "step" ? this.move = null : (i.from = r, i.duration = 0), r) : Bh(i.from, r, be(a), o);
  }
  busy() {
    const t = this.now();
    return this.openMove || this.move && this.move.duration > 0 ? !0 : this.hover !== null && t - this.hover.since < gl + 20;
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
      const i = Zn(o.rect, n), r = { x: i.x + i.width / 2, y: i.y + i.height / 2 };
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
    return s ? ul.backCentre(n(s)) : null;
  }
  hit(t, n) {
    const s = this.backCentre();
    if (s && Math.hypot(t - s.x, n - s.y) <= Ht.hit.back) return { kind: "back" };
    const o = this.toScreen();
    if (!o) return null;
    const i = { x: t, y: n }, r = this.shapes();
    for (let a = r.length - 1; a >= 0; a--) {
      const l = r[a];
      if (l.form === "line") {
        if (O1(i, l.points.map(o)) <= Ht.hit.line || l.areas.some((d) => vl(i, Zn(d, o)))) return { kind: "object", id: l.id };
        continue;
      }
      const c = Zn(l.rect, o), h = l.form === "body" ? Ht.hit.body : 0;
      if (vl(i, { x: c.x - h, y: c.y - h, width: c.width + 2 * h, height: c.height + 2 * h })) return { kind: "object", id: l.id };
    }
    return null;
  }
  enclosed(t) {
    const n = this.toScreen();
    if (!n) return [];
    const s = /* @__PURE__ */ new Map();
    for (const r of this.shapes()) s.set(r.id, (s.get(r.id) ?? !0) && z1(t, ll(r, n)));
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
    return this.pathMoved = !1, [...this.selection];
  }
  finish(t, n) {
    this.hooks.emitInteract(n);
    const s = this.pathMoved;
    this.pathMoved = !1;
    const o = this.selection;
    if (u1(t, o) && !s || o.length === 0 || !this.onSelect) return;
    const i = this.payload(), r = h1(t, o, this.tabOrder()), a = i && r !== null ? Uh(i, r) : null;
    if (a)
      try {
        this.onSelect(a);
      } catch (l) {
        this.hooks.emitError(l instanceof Error ? l : new Error(String(l)));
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
    const n = this.openKey();
    this.pointOpened = null, this.setOpen(t, { kind: "region", region: { kind: "open", id: t } }), this.openKey() !== n && (this.pathMoved = !0);
  }
  goBack() {
    const t = this.effectiveOpen(), n = this.source()?.drill;
    if (t === null || !n) return !1;
    const s = n.holders(t), o = s[s.length - 1] ?? null, i = this.openKey();
    return this.pointOpened = null, this.setOpen(o, o !== null ? { kind: "region", region: { kind: "open", id: o } } : { kind: "step" }), this.openKey() !== i && (this.pathMoved = !0), !0;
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
    return { min: hs(n, t.viewport).zoom * S1, max: ct.maxScale / Math.max(1e-6, n.scale), rect: n.rect, viewport: t.viewport };
  }
  place(t) {
    if (!Number.isFinite(t.cx) || !Number.isFinite(t.cy) || !Number.isFinite(t.zoom) || t.zoom <= 0) return;
    const n = this.limits();
    let s = t;
    if (n) {
      const o = Math.max(n.min, Math.min(n.max, t.zoom)), i = n.rect, r = Math.max(0, n.viewport.width / 2 - bl) / o, a = Math.max(0, (n.viewport.height - n.viewport.top) / 2 - bl) / o, l = (c, h, d) => Math.max(h, Math.min(d, c));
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
    const r = this.limits(), a = r ? Math.max(r.min, Math.min(r.max, o.zoom * s)) : o.zoom * s, l = E1(o, i.viewport, t, n), c = _1(i.viewport);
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
        const c = Vh(this.source(), r, l);
        if (c == null || !a.every((d) => s.holders(l).includes(d))) continue;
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
    const s = Yh(n, t), o = n.source.facts(t, s);
    return o?.note !== void 0 ? { title: s.label(t), text: o.note } : null;
  }
  draw(t, n, s, o, i) {
    this.last = { view: t, at: n, camera: s, viewport: o, shapes: null }, this.signsView !== t && (this.signs?.root.remove(), this.signs = new ul(this.doc, this.signParent), this.signsView = t);
    const r = (N) => bn(s, o, N.x, N.y), a = /* @__PURE__ */ new Set([...this.selection, ...this.pointing?.ids ?? []]);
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
    this.signs?.draw(d, r), this.signs?.drawBack(this.backCentre(), this.backHot), this.marquee.draw(this.marqueeRect);
    const u = { x: 8, y: 8, width: o.width - 16, height: o.height - 16 }, f = (N) => {
      const lt = c.get(N);
      if (!lt || lt.length === 0) return null;
      const it = lt.map((st) => ll(st, r)), et = Math.min(...it.map((st) => st.x)), rt = Math.min(...it.map((st) => st.y));
      return { x: et, y: rt, width: Math.max(...it.map((st) => st.x + st.width)) - et, height: Math.max(...it.map((st) => st.y + st.height)) - rt };
    }, p = this.hover, m = p && this.now() - p.since >= gl ? this.noteOf(p.id) : null, g = p && m ? f(p.id) : null;
    this.noteTip.draw(m?.title ?? null, g ? m?.text ?? null : null, g && m ? this.noteTip.place(g, this.noteTip.measureText(m.title, m.text), u) : null);
    const b = this.pointing?.ids[0], y = this.pointing?.text ?? null, k = b !== void 0 && y !== null ? f(b) : null;
    if (!k || y === null || b === void 0) {
      this.pointPlace = null, this.pointTip.draw(null, null, null);
      return;
    }
    const v = [b, y, o.width, o.height, n.step, Math.round(s.cx), Math.round(s.cy), Math.round(s.zoom * 200)].join("|");
    (!this.pointPlace || this.pointPlace.key !== v && i) && (this.pointPlace = { key: v, place: this.hooks.placeNote(y, k, t, n.step, s, o) });
    const w = this.pointPlace.place, M = k.x + k.width / 2, z = k.y + k.height / 2, S = M + w.dx, R = z + w.dy, _ = Math.max(S, Math.min(M, S + w.width)), A = Math.max(R, Math.min(z, R + w.height)), P = Math.max(k.x, Math.min(_, k.x + k.width)), G = Math.max(k.y, Math.min(A, k.y + k.height));
    this.pointTip.draw(null, y, { x: S, y: R }, [_, A, P, G]);
  }
  destroy() {
    this.signs?.root.remove(), this.signs = null, this.onSelect = null;
  }
}
function Jh(e) {
  const t = e.defaultView;
  return {
    now: () => t?.performance ? t.performance.now() : Date.now(),
    requestFrame: (n) => t ? t.requestAnimationFrame(n) : setTimeout(() => n(Date.now()), 16),
    cancelFrame: (n) => {
      t ? t.cancelAnimationFrame(n) : clearTimeout(n);
    },
    measure: iv(e),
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
const R1 = ["light", "dark", "auto"], A1 = ["full", "reduced", "auto"], yl = ["step", "error", "select", "place", "interact"], wl = $l([]);
let P1 = 0;
const I1 = 16 / 9;
class No {
  constructor(t, n, s, o, i) {
    this.host = t, this.program = i ?? Wh(s);
    const r = o.step ?? 0;
    if (!Number.isInteger(r) || r < -1 || r >= this.program.length)
      throw new RangeError(`The first step must be an integer from -1 to ${String(this.program.length - 1)}; got ${String(r)}.`);
    this.themeSetting = xl(o.theme ?? "auto"), this.motionSetting = kl(o.motion ?? "auto"), this.current = r, this.ready = new Promise((u) => {
      this.resolveReady = u;
    });
    const a = n.ownerDocument;
    this.prefix = `rv${String(++P1)}`, this.root = a.createElement("div"), this.root.className = "rv-root";
    const l = a.createElement("style");
    l.textContent = [Qx(this.prefix), e1, ...[...vs.values()].map((u) => u.css)].join(`
`), this.root.appendChild(l), this.svg = a.createElementNS(jc, "svg"), this.svg.setAttribute("class", "rv-svg"), this.svg.setAttribute("role", "img"), this.svg.setAttribute("aria-label", this.program.title), this.root.appendChild(this.svg), this.stage = O(a, "g", { class: "rv-stage" }, this.svg), this.hud = new t1(a, this.svg, t.measure);
    const c = O(a, "g", { class: "rv-viewer" });
    this.hud.root.insertBefore(c, this.hud.root.firstChild);
    const h = O(a, "g", { class: "rv-viewer-hud" }, this.hud.root), d = o.interactive ?? !0;
    this.viewer = new T1(
      this.program,
      () => this.current,
      () => t.now(),
      () => this.motion,
      {
        placeNote: (u, f, p, m, g, b) => this.placeNote(u, f, p, m, g, b),
        emitSelect: (u) => this.emit("select", u),
        emitPlace: (u) => this.emit("place", u),
        emitInteract: (u) => this.emit("interact", { kind: u }),
        emitError: (u) => this.emit("error", u),
        invalidate: () => this.invalidate()
      },
      d,
      a,
      c,
      h,
      t.measure
    ), this.input = d ? new a1(this.root, this.viewer, () => t.now()) : null, this.themeWatch = t.media("(prefers-color-scheme: dark)"), this.motionWatch = t.media("(prefers-reduced-motion: reduce)"), this.themeWatch && this.cleanups.push(this.themeWatch.subscribe(() => this.applyTheme())), this.motionWatch && this.cleanups.push(this.motionWatch.subscribe(() => this.applyMotion())), this.applyTheme(), this.motion = this.resolveMotion(), this.root.setAttribute("data-motion", this.motion);
    for (const u of this.program.scenes) this.createView(u);
    n.appendChild(this.root), this.enterStep(r, !1), this.cleanups.push(t.observeSize(n, (u, f) => this.resize(u, f)));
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
  timeline = wl;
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
    return this.width > 0 && this.height > 0 ? this.width / this.height : I1;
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
    this.runWithin = null, this.current = t, this.activeRetiming = new Map(this.retimings.get(t) ?? []), this.timeline = t >= 0 ? this.program.timeline(t, this.activeRetiming, this.motion) : wl, this.t = n ? 0 : this.timeline.runEnd, this.lastTime = null;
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
    this.guard(), this.themeSetting = xl(t), this.applyTheme();
  }
  setMotion(t) {
    this.guard(), this.motionSetting = kl(t), this.applyMotion();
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
  getPlace() {
    return this.guard(), this.viewer.openPlace();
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
    if (this.guard(), !yl.includes(t)) throw new RangeError(`Unknown event ${JSON.stringify(t)}. Events: ${yl.join(", ")}.`);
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
    s && (s.kind === "draw" || this.t >= this.timeline.runEnd) && this.settle(!0), (this.running && (this.t < Math.max(this.timeline.runEnd, lu(this.motion)) || n) || this.viewer.busy()) && this.invalidate();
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
    return n === void 0 && (n = bs(t.scene.steps.flatMap((s) => s.title !== void 0 ? [s.title] : []), this.width, this.host.measure), this.titleInsets.set(t.index, Math.max(0, n))), { width: this.width, height: this.height, top: this.titleInsets.get(t.index) ?? 0, pad: Gh.pad };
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
    const o = t >= 0 ? this.program.at(t).step : -1, i = this.viewer.frame(n, o, this.t, this.timeline, this.motion), r = this.viewport(n), a = this.cameraFor(s.view, i, o, r), l = { step: o, frame: i }, c = this.viewer.camera(a.view, s.view, l, r), h = this.viewer.steering(), d = h ? 1 : i.common.camera.fade, u = this.timeline.byId.get("scene"), f = t > 0 && u !== void 0 && this.t < u.start + u.duration, p = f ? ne(u, this.t) : 1, m = [...i.common.titles], g = [], b = f ? this.program.sceneOf(t - 1) : null;
    for (const [w, M] of this.views)
      w !== n.index && w !== b?.index && C(M.view.element, "visibility", "hidden");
    if (b && b.index !== n.index) {
      const w = this.views.get(b.index);
      if (w) {
        const M = this.program.at(t - 1).step, z = b.engine.leaving(M, this.t, this.motion), S = this.viewport(b), R = hs(w.view.bounds(z.common.camera.to, { step: M, frame: z }), S);
        this.place(w, R, 1, S), C(w.view.element, "visibility", null), q(w.view.element, 1 - p), w.view.draw(z, { zoom: R.zoom, fromZoom: R.zoom, toZoom: R.zoom, p: 1 }), m.push(...z.common.titles.map((_) => ({ ..._, opacity: _.opacity * (1 - p) })));
        for (const _ of z.common.callouts) g.push({ frame: { ..._, opacity: _.opacity * (1 - p) }, placed: w, at: { step: M, frame: z }, camera: R, target: R, viewport: S });
      }
    }
    const y = i.common.camera.p, k = !h && this.running && !f && i.common.camera.fade >= 1 && y > 0 && y < 1, v = h ? c : k ? a.from : a.view;
    this.place(s, v, d, r), this.composite(k ? { from: a.from, view: a.view, viewport: r } : null), C(s.view.element, "visibility", null), q(s.view.element, p), s.view.draw(i, h ? { zoom: c.zoom, fromZoom: c.zoom, toZoom: c.zoom, p: 1 } : { zoom: v.zoom, fromZoom: a.from.zoom, toZoom: a.to.zoom, p: y }), this.crossFade(s, a.from, d, r), this.hud.drawTitles(m, this.width);
    for (const w of i.common.callouts) {
      const M = w.step === o ? a.to : a.from;
      g.push({ frame: w, placed: s, at: l, camera: c, target: M, viewport: r });
    }
    return this.drawNotes(g), this.viewer.draw(s.view, l, c, r, h ? !this.viewer.busy() : y >= 1), i.loops === !0;
  }
  cameraFor(t, n, s, o) {
    const i = n.common.camera, r = hs(t.bounds(i.from, { step: s - 1, frame: n }), o), a = hs(t.bounds(i.to, { step: s, frame: n }), o);
    return { view: Bh(r, a, i.p, o), from: r, to: a };
  }
  place(t, n, s, o) {
    const i = Ln(n, o);
    C(t.view.world, "transform", Jt(i.x, i.y, i.scale)), q(t.view.world, Math.min(1, Math.max(0, s))), s >= 1 && t.snapshot && (t.snapshot.remove(), t.snapshot = null);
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
      const o = Ln(t.from, t.viewport), i = Ln(t.view, t.viewport), r = i.scale / o.scale, a = i.x - r * o.x, l = i.y - r * o.y;
      n = `translate(${$(a)}px, ${$(l)}px) scale(${String(Math.round(r * 1e6) / 1e6)})`, s = Jt(-a / r, -l / r, 1 / r);
    }
    C(this.hud.root, "transform", s), n !== this.layerTransform && (this.layerTransform = n, n ? (this.svg.style.transform = n, this.svg.style.willChange = "transform") : (this.svg.style.removeProperty("transform"), this.svg.style.removeProperty("will-change"), this.svg.style.length === 0 && this.svg.removeAttribute("style")));
  }
  crossFade(t, n, s, o) {
    if (s >= 1) return;
    const i = t.view.content.cloneNode(!0), r = Ln(n, o), a = O(this.root.ownerDocument, "g", { class: "rv-camera-before", transform: Jt(r.x, r.y, r.scale) });
    q(a, 1 - s), a.appendChild(i), t.snapshot ? t.snapshot.replaceWith(a) : t.view.element.insertBefore(a, t.view.world), t.snapshot = a;
  }
  placementsFor(t, n, s, o) {
    const i = `${String(t.scene.index)}|${String(n)}|${String(this.width)}x${String(this.height)}`, r = this.placements.get(i);
    if (r) return r;
    const a = /* @__PURE__ */ new Map();
    this.placements.set(i, a);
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
  screenObstacles(t, n, s, o, i) {
    const r = t.obstacles(n), a = {
      rects: r.rects.map((l) => {
        const c = bn(s, o, l.x, l.y);
        return { x: c.x, y: c.y, width: l.width * s.zoom, height: l.height * s.zoom };
      }),
      lines: r.lines.map((l) => l.map((c) => bn(s, o, c.x, c.y)))
    };
    return (this.titleInsets.get(i) ?? 0) > 0 && a.rects.push({ x: 0, y: 0, width: Math.min(this.width, $t.titleMax + 40), height: $t.titleY + 44 }), a;
  }
  placeNote(t, n, s, o, i, r) {
    const a = this.program.sceneOf(this.current).index, l = { x: 8, y: 8, width: this.width - 16, height: this.height - 16 };
    return this.hud.place(t, n, this.screenObstacles(s, o, i, r, a), [], l);
  }
  drawNotes(t) {
    const n = /* @__PURE__ */ new Set();
    for (const s of t) {
      const o = this.placementsFor(s.placed, s.frame.step, s.target, s.viewport).get(s.frame.key), i = s.placed.view.anchor(s.frame.at, s.at);
      if (!o || !i) continue;
      const r = bn(s.camera, s.viewport, i.x, i.y);
      this.hud.drawNote(s.frame, { x: r.x, y: r.y, width: i.width * s.camera.zoom, height: i.height * s.camera.zoom }, o), n.add(s.frame.key);
    }
    this.hud.retainNotes(n);
  }
}
function ei(e) {
  if (!Array.isArray(e)) throw new TypeError("Give the ids as an array of strings.");
  return e;
}
function xl(e) {
  if (!R1.includes(e)) throw new RangeError(`Unknown theme ${JSON.stringify(e)}. Use "light", "dark" or "auto".`);
  return e;
}
function kl(e) {
  if (!A1.includes(e)) throw new RangeError(`Unknown motion ${JSON.stringify(e)}. Use "full", "reduced" or "auto".`);
  return e;
}
function C1(e, t) {
  if (!(e instanceof No)) throw new TypeError("onSelect needs a visual made by this library.");
  e.setSelectHandler(t);
}
function j1(e, t, n, s) {
  if (!(e instanceof No)) throw new TypeError("goTo needs a visual made by this library.");
  e.goTo(t, n, s);
}
function L1(e, t, n, s = {}) {
  return new No(e, t, n, s, dr(n));
}
function N1(e, t, n, s = {}) {
  return new No(e, t, n, s);
}
function V1(e, t, n = {}) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("createViz needs a DOM element to draw into.");
  return N1(Jh(e.ownerDocument), e, t, n);
}
const Z1 = 900;
function ni(e) {
  return typeof e == "object" && e !== null && !Array.isArray(e);
}
function si() {
  return [...vs.keys()];
}
function D1(e) {
  const t = [];
  if (!ni(e)) return [{ path: "", message: "A visual must be a JSON object.", hint: 'Write { "template": "flow", "data": { … }, "steps": [ … ] }.' }];
  const n = e.template;
  if (typeof n != "string")
    t.push({ path: "template", message: n === void 0 ? 'Missing required field "template".' : '"template" must be text.', hint: `This build draws: ${wt(si())}.` });
  else if (!vs.has(n)) {
    const s = ko.includes(n), o = s ? void 0 : oe(n, si());
    t.push({
      path: "template",
      message: s ? `The template ${T(n)} is not drawn by this build of the library.` : `Unknown template ${T(n)}.`,
      hint: `${o ? `${o} ` : ""}This build draws: ${wt(si())}.`
    });
  }
  if (!ni(e.data)) t.push({ path: "data", message: e.data === void 0 ? 'Missing required field "data".' : '"data" must be an object.', hint: 'Put every field of the scene except "template" and "steps" in "data", such as "title" and "nodes".' });
  else
    for (const s of ["template", "steps"])
      s in e.data && t.push({ path: `data.${s}`, message: `"${s}" belongs beside "data", not inside it.`, hint: `Move "${s}" to the top level of the visual.` });
  Array.isArray(e.steps) || t.push({ path: "steps", message: e.steps === void 0 ? 'Missing required field "steps".' : '"steps" must be a list.', hint: "Give the steps as a list of objects." });
  for (const s of Object.keys(e))
    G1.has(s) || t.push({ path: sn([s]), message: `A visual has no field ${T(s)}.`, hint: `A visual has three fields: "template", "data" and "steps". Move ${T(s)} into "data" if it belongs to the scene, or remove it.` });
  return ni(e.data) && "scenes" in e.data && t.push({ path: "data.scenes", message: 'A visual holds one scene, so "data" has no "scenes".', hint: "Make one visual for each scene." }), t;
}
function F1(e) {
  return { version: 1, ...e.data, template: e.template, steps: e.steps };
}
const W1 = /* @__PURE__ */ new Set(["template", "steps"]), G1 = /* @__PURE__ */ new Set(["template", "data", "steps"]);
function H1(e) {
  if (e === "") return "";
  const t = /^([A-Za-z_$][A-Za-z0-9_$]*)(.*)$/.exec(e), n = t?.[1] ?? "", s = t?.[2] ?? "";
  return W1.has(n) ? e : n === "" ? `data${e}` : `data.${n}${s}`;
}
function oi(e) {
  return e.map((t) => ({ ...t, path: H1(t.path) }));
}
function Qh(e) {
  const t = D1(e);
  if (t.length > 0) return { ok: !1, issues: t, warnings: [] };
  const n = Fh(F1(e));
  return n.ok ? { ok: !0, value: n.value, warnings: oi(n.warnings) } : { ok: !1, issues: oi(n.issues), warnings: oi(n.warnings) };
}
function B1(e, t, n, s) {
  const o = Qh(n);
  if (!o.ok) throw new Ii(o.issues, o.warnings);
  const i = s.theme, r = L1(e, t, o.value, { theme: i, step: -1 }), a = s.onSelect;
  typeof a == "function" && C1(r, (c) => a(c));
  const l = s.fullLength === !0 ? null : Z1;
  return {
    viz: r,
    goTo(c, h) {
      j1(r, c, h.animate, l);
    },
    destroy() {
      r.destroy();
    }
  };
}
function q1(e, t, n) {
  const s = Qh(e);
  if (!s.ok) throw new Ii(s.issues, s.warnings);
  const o = dr(s.value), i = n ?? o.length - 1;
  if (typeof i != "number" || !Number.isInteger(i) || i < -1 || i >= o.length)
    throw new RangeError(`Step must be an integer from -1 to ${String(o.length - 1)}; got ${String(i)}.`);
  if (typeof t != "string") return null;
  const r = o.sceneOf(i), a = r.engine.selection;
  if (!a) return null;
  const l = i >= 0 ? o.at(i).step : -1;
  return c1(r.scene, a, { index: i, step: l, sceneNumber: r.index + 1, sceneCount: o.scenes.length }, t);
}
function X1(e, t, n) {
  if (!e || typeof e != "object" || !e.ownerDocument) throw new TypeError("mount needs a DOM element to draw into.");
  return B1(Jh(e.ownerDocument), e, t, n);
}
export {
  Ii as VizValidationError,
  V1 as createViz,
  q1 as describeElement,
  U1 as listSteps,
  X1 as mount,
  Fh as validateScene,
  Qh as validateVisual
};
