import { installStaticBackend } from "../../../src/landing/static/install.js";
import { STATIC_PRODUCT } from "./mode";

export function installStatic(): void {
  installStaticBackend(window, import.meta.env.BASE_URL, STATIC_PRODUCT);
}
