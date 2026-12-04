import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// One file configures both the build (Vite) and the tests (Vitest), so they never disagree.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    // No source maps in the shipped page: smaller download, nothing extra to serve.
    sourcemap: false,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["src/test-support/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // main.tsx only mounts the app into the page; App itself is tested.
      exclude: ["src/**/*.test.{ts,tsx}", "src/main.tsx", "src/test-support/**"],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
