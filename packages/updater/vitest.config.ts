import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      // cli.ts and system-adapters.ts only call outside programs (gh, tar, npm, launchctl);
      // the decisions they feed are covered through the tested ports.
      exclude: [
        "src/**/*.test.ts",
        "src/cli.ts",
        "src/system-adapters.ts",
        "src/cloud-processes.ts",
        "src/auto-processes.ts",
      ],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
