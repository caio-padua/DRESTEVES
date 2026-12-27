import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { environment: "node", include: [".agents/referencia-r12/tests/**/*.test.ts"] },
  resolve: { alias: { "@": path.resolve(__dirname, "../../src") } },
});
