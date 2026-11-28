import { installStaticBackend } from "../../../src/landing/static/install.js";

export function installStatic(): void {
  installStaticBackend(window, import.meta.env.BASE_URL);
}
