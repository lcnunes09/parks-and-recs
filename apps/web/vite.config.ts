import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// One file configures both the build (Vite) and the tests (Vitest), so they never disagree.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    // No source maps in the shipped page: smaller download, nothing extra to serve.
    sourcemap: false,
    // The 3D room (three.js) is one ~1 MB file, loaded only after the panels and only where 3D works.
    chunkSizeWarningLimit: 1100,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["src/test-support/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // main.tsx only mounts the app into the page; App itself is tested.
      // The 3D scene only draws what the office model decides; the browser test covers it.
      exclude: ["src/**/*.test.{ts,tsx}", "src/main.tsx", "src/test-support/**", "src/scene/**"],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
