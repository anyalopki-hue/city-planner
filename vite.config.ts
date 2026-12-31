import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig, type Plugin } from "vitest/config";

/** Writes the service worker with the list of files this build made. */
const offline = (): Plugin => ({
  name: "offline", apply: "build",
  generateBundle(_, bundle) {
    const files = Object.keys(bundle).filter((f) => f.startsWith("assets/")).map((f) => "./" + f).sort(), core = files.filter((f) => /\.(js|css)$/.test(f) || /inter-(latin|cyrillic)-opsz/.test(f)), rest = files.filter((f) => f.endsWith(".bin"));
    const code = readFileSync("src/sw.js", "utf8"), version = createHash("sha256").update(files.join() + code + readFileSync("index.html", "utf8")).digest("hex").slice(0, 10);
    this.emitFile({ type: "asset", fileName: "sw.js", source: code.replace("__CORE__", JSON.stringify(["./", "./manifest.webmanifest", "./icon-192.png", ...core])).replace("__REST__", JSON.stringify(rest)).replace("__VERSION__", version) });
  },
});
export default defineConfig({
  plugins: [svelte(), offline()],
  base: "./",
  build: { target: "safari16.4", chunkSizeWarningLimit: 700 },
  test: { include: ["tests/unit/**/*.test.ts"] },
});
