import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    projects: [
      {
        extends: true,
        test: { name: "logic", environment: "node", include: ["{src,scripts,tests}/**/*.test.ts"] },
      },
      {
        extends: true,
        test: {
          name: "ui",
          environment: "jsdom",
          globals: true,
          // These tests take about a second, but several times that on a busy computer.
          testTimeout: 20_000,
          setupFiles: ["./tests/setup.ts"],
          include: ["src/**/*.test.tsx"],
        },
      },
    ],
  },
});
