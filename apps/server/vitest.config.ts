import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // main.ts, open-cli.ts and service-cli.ts only wire up the real computer; the logic they call is tested.
      exclude: [
        "src/**/*.test.ts",
        "src/test-support/**",
        "src/main.ts",
        "src/open-cli.ts",
        "src/service/service-cli.ts",
      ],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
