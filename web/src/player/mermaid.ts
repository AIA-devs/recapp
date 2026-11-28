export type Drawn = { svg: string } | { error: string };

export type Scheme = "light" | "dark";

const drawn = new Map<string, Promise<Drawn>>();
let queue: Promise<unknown> = Promise.resolve();
let count = 0;

export function withoutLinks(svg: string): string {
  const document = new DOMParser().parseFromString(svg, "text/html");
  const root = document.body.firstElementChild;
  if (!root) return "";
  for (const link of [...root.querySelectorAll("a")]) link.replaceWith(...link.childNodes);
  for (const element of [root, ...root.querySelectorAll("*")]) {
    for (const attribute of [...element.attributes]) {
      const name = attribute.name.toLowerCase();
      const external = (name === "href" || name === "xlink:href") && !attribute.value.startsWith("#");
      if (external || name.startsWith("on")) element.removeAttribute(attribute.name);
    }
  }
  return root.outerHTML;
}

async function render(source: string, scheme: Scheme): Promise<Drawn> {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({ startOnLoad: false, securityLevel: "strict", suppressErrorRendering: true, theme: scheme === "dark" ? "dark" : "neutral" });
  const id = `recapp-diagram-${++count}`;
  try {
    const { svg } = await mermaid.render(id, source);
    return { svg: withoutLinks(svg) };
  } finally {
    document.getElementById(id)?.remove();
    document.getElementById(`d${id}`)?.remove();
  }
}

export function drawDiagram(source: string, scheme: Scheme): Promise<Drawn> {
  const key = `${scheme}\n${source}`;
  const known = drawn.get(key);
  if (known) return known;
  const result = queue.then(
    () => render(source, scheme),
    () => render(source, scheme),
  ).catch((error: unknown): Drawn => ({ error: error instanceof Error ? error.message : String(error) }));
  queue = result;
  drawn.set(key, result);
  return result;
}
