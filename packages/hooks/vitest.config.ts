import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // The entry points (report.ts, codex-report.ts, answer.ts, model-gate-cli.ts, connect-cli.ts, codex-connect-cli.ts,
      // cloud-hooks.ts, cloud-bundle.ts, plan-line.ts, plan-line-cli.ts) and stdin.ts only wire up stdin, files and the network; the logic they call is tested.
      exclude: [
        "src/**/*.test.ts",
        "src/report.ts",
        "src/codex-report.ts",
        "src/codex-connect-cli.ts",
        "src/stdin.ts",
        "src/answer.ts",
        "src/connect-cli.ts",
        "src/cloud-hooks.ts",
        "src/cloud-bundle.ts",
        "src/model-gate-cli.ts",
        "src/plan-line.ts",
        "src/plan-line-cli.ts",
      ],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
