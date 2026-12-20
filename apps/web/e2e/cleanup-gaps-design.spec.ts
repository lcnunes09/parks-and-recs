import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for the clean-up gaps: an untitled thread is named by its project and a short code, never by the
 * made-up branch code. Same screenshots on every run, light and dark, desktop and phone.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  await office.post("prompt_received", "generalist", {
    sessionId: "untitled-1",
    project: "next-game",
    branch: "claude/project-thread-0p5qwz",
  });
  await office.post("prompt_received", "builder", {
    sessionId: "untitled-2",
    project: "next-game",
    branch: "claude/project-thread-o5qa91",
  });
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

const VIEWS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;

for (const view of VIEWS) {
  for (const scheme of ["light", "dark"] as const) {
    test(`untitled threads, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      await expect(page.getByText("Untitled thread in next-game · 0p5qwz").first()).toBeAttached();
      if (view.name === "desktop") {
        await expect(page.getByText("Untitled thread in next-game · o5qa91").first()).toBeVisible();
      }
      await expect(page.getByText("claude/project-thread-0p5qwz")).toHaveCount(0);
      await page.screenshot({ path: `${SHOTS}/untitled-${view.name}-${scheme}.png` });
    });
  }
}
