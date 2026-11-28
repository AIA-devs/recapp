function plain(value: unknown, seen: Set<object>): boolean {
  if (value === null) return true;
  switch (typeof value) {
    case "string":
    case "boolean":
      return true;
    case "number":
      return Number.isFinite(value) && !Object.is(value, -0);
    case "object":
      break;
    default:
      return false;
  }
  const object = value as object;
  if (seen.has(object)) return false;
  seen.add(object);
  let ok = true;
  if (Array.isArray(object)) {
    for (let i = 0; i < object.length && ok; i++) ok = i in object && plain(object[i], seen);
  } else {
    const proto = Object.getPrototypeOf(object) as unknown;
    if (proto !== Object.prototype && proto !== null) ok = false;
    else for (const key of Object.keys(object)) if (!plain((object as Record<string, unknown>)[key], seen)) { ok = false; break; }
  }
  seen.delete(object);
  return ok;
}

export function jsonKey(value: unknown): string | null {
  if (!plain(value, new Set())) return null;
  return JSON.stringify(value);
}
