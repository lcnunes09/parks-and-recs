import { defineConfig } from "@playwright/test";

// The browser smoke test. It starts its own office (see e2e/office.ts), so nothing else needs to run.
export default defineConfig({
  testDir: "e2e",
  // One office per test file, one test at a time: the tests share a port and stop/start the office.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    browserName: "chromium",
    trace: "off",
    launchOptions: {
      // Software WebGL, so the 3D room draws on machines without a graphics card (like CI) and the
      // design-check screenshots show the real office rather than the "no 3D" note.
      args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
      // Lets a computer with its own Chromium (for example a dev container) run without a download.
      ...(process.env.PLAYWRIGHT_CHROMIUM_PATH
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
        : {}),
    },
  },
});
