import type { IncomingMessage } from "node:http";

export function sameSite(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  return URL.canParse(origin) && new URL(origin).host === req.headers.host;
}

export function mayOpenStream(req: IncomingMessage): boolean {
  return sameSite(req);
}

export function insideProduct(value: string, productUrl: string): string {
  const product = new URL(productUrl);
  const wanted = URL.canParse(value || "/", product) ? new URL(value || "/", product) : null;
  if (!wanted || wanted.origin !== product.origin) {
    throw new Error(`The live page only opens addresses of the product at ${product.origin}, and "${value}" is not one of them`);
  }
  return wanted.toString();
}
