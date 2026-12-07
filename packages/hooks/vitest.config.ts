import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // report.ts, answer.ts, model-gate-cli.ts, connect-cli.ts and cloud-hooks.ts only wire up stdin, files and the network; the logic they call is tested.
      exclude: [
        "src/**/*.test.ts",
        "src/report.ts",
        "src/answer.ts",
        "src/connect-cli.ts",
        "src/cloud-hooks.ts",
        "src/model-gate-cli.ts",
      ],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
