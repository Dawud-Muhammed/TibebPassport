import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const require = createRequire(import.meta.url);
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": join(dirname(require.resolve("server-only")), "empty.js"),
    },
  },
  test: {
    include: ["{src,scripts,tests}/**/*.{spec,test}.{ts,tsx}"],
    environment: "node",
    maxWorkers: 2,
  },
});
