import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";

const BASE = process.env.PLAYGROUND_URL ?? "http://127.0.0.1:5190";
const tag = process.argv[2] ?? "now";
const OUT = `${fileURLToPath(new URL("../shots", import.meta.url))}/text-${tag}`;
const SCALE = 4;
const FONTS = ["DejaVu Sans", "Liberation Sans"] as const;

interface Rows {
  width: number;
  rows: [number, number, number][];
}

async function rowsOf(page: Page, png: Buffer): Promise<Rows> {
  return page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) return { width: 0, rows: [] };
    context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const rows: [number, number, number][] = [];
    for (let y = 0; y < canvas.height; y += 1) {
      let fill = 0;
      let ink = 0;
      for (let x = Math.floor(canvas.width * 0.2); x < canvas.width * 0.8; x += 1) {
        const at = (y * canvas.width + x) * 4;
        const red = data[at] ?? 0;
        const green = data[at + 1] ?? 0;
        const blue = data[at + 2] ?? 0;
        if (red > 200 && green > 120 && green < 215 && blue > 60 && blue < 170) fill += 1;
        if (red < 110 && green < 110 && blue < 110) ink += 1;
      }
      rows.push([y, fill, ink]);
    }
    return { width: canvas.width, rows };
  }, `data:image/png;base64,${png.toString("base64")}`);
}

function report(name: string, data: Rows): void {
  const capsule = data.rows.filter((row) => row[1] > data.width * 0.25);
  const first = capsule[0];
  const last = capsule[capsule.length - 1];
  if (!first || !last) {
    console.log(`${name}: no capsule found`);
    return;
  }
  const inside = data.rows.filter((row) => row[0] >= first[0] && row[0] <= last[0]);
  const ink = inside.filter((row) => row[2] > 0);
  const peak = Math.max(...inside.map((row) => row[2]));
  const dense = inside.filter((row) => row[2] > peak * 0.45);
  const inkTop = ink[0]?.[0] ?? first[0];
  const inkBottom = ink[ink.length - 1]?.[0] ?? last[0];
  const bandTop = dense[0]?.[0] ?? inkTop;
  const bandBottom = dense[dense.length - 1]?.[0] ?? inkBottom;
  const centre = (first[0] + last[0] + 1) / 2;
  const px = (value: number) => (value / SCALE).toFixed(2);
  console.log(
    `${name}: capsule ${px(last[0] - first[0] + 1)} px high; x-height band ${px((bandTop + bandBottom + 1) / 2 - centre)} px below centre; whole ink ${px((inkTop + inkBottom + 1) / 2 - centre)} px below centre; room above ink ${px(inkTop - first[0])}, below ink ${px(last[0] - inkBottom)}`,
  );
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const font of FONTS) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: SCALE });
    const page = await context.newPage();
    const style = font === FONTS[0] ? "" : `.rv-root text:not(.rv-mono) { font-family: "${font}" !important; }`;
    const open = async (hash: string) => {
      await page.goto(`${BASE}/${hash}`, { waitUntil: "networkidle" });
      await page.waitForSelector('[data-testid="visual"][data-state="drawn"]');
      if (style) await page.addStyleTag({ content: style });
      await page.waitForTimeout(500);
    };
    const slug = font.split(" ")[0]?.toLowerCase() ?? "font";
    await open("#/s/sign/flow-packets?theme=dark&skin=product&layout=diagram&size=fit&panel=0");
    for (const [index, name] of [
      [0, "packet request"],
      [2, "packet event"],
    ] as const) {
      report(`${tag}, ${font}, ${name}`, await rowsOf(page, await page.locator(".rv-packet").nth(index).screenshot()));
    }
    const pictures: [string, string][] = [
      ["packets", "#/s/sign/flow-packets?theme=dark&skin=product&panel=0"],
      ["badges", "#/s/sign/flow-status-mark-badge?theme=dark&skin=product&panel=0"],
      ["token", "#/s/pipeline/recapp?step=3&theme=dark&skin=product&panel=0"],
      ["table", "#/s/table/order-status?step=3&theme=light&skin=product&panel=0"],
      ["callouts", "#/s/sign/flow-attention?theme=light&skin=product&panel=0"],
      ["nodes", "#/s/sign/flow-kinds?theme=light&skin=product&panel=0"],
    ];
    for (const [name, hash] of pictures) {
      await open(hash);
      await page.locator(".visual-canvas").screenshot({ path: `${OUT}/${name}-${slug}.png` });
    }
    await context.close();
  }
  await browser.close();
  console.log(`Pictures at four times the size are in ${OUT}`);
}

await main();
