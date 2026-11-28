import { installStaticBackend } from "../../../src/landing/static/install.js";
import { offerFrame } from "./frame";
import { STATIC_PRODUCT } from "./mode";

export function installStatic(): void {
  const backend = installStaticBackend(window, import.meta.env.BASE_URL, STATIC_PRODUCT);
  offerFrame((frame) => backend.frame.connect(frame));
}
