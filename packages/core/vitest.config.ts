import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/**/fixtures.ts", "src/**/index.ts"],
      // The floor from the CI/CD design: coverage can grow, never quietly drop.
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
