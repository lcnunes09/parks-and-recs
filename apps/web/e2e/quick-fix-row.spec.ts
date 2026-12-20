import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for a thread whose title starts with the "Quick fix" tag: it is the Builder's thread, shows its own
 * title without the tag, and is never marked "Role not chosen". The shots are the same every run, light and dark,
 * desktop and phone; how the row looks is a human call against the approved drawing.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  await office.post("prompt_received", "generalist", {
    sessionId: "qf-real",
    sessionName: "Quick fix: Broken cover image on game card",
    project: "game-site",
  });
  await office.post("prompt_received", "generalist", {
    sessionId: "qf-hyphen",
    sessionName: "quick-fix: Misaligned footer link",
    project: "game-site",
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
const SCHEMES = ["light", "dark"] as const;

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`quick fix row, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);

      // On a phone the list starts folded: open it.
      const folded = page.getByRole("button", { name: /more, folded/ });
      if (await folded.isVisible()) await folded.click();

      const row = page.locator("article.thread-row", { hasText: "Broken cover image on game card" }).first();
      await expect(row).toBeVisible();
      await expect(row).not.toContainText("Role not chosen");
      await expect(row).not.toContainText("Quick fix:");
      await expect(
        page.locator("article.thread-row", { hasText: "Misaligned footer link" }).first(),
      ).not.toContainText("Role not chosen");
      await row.scrollIntoViewIfNeeded();
      await row.screenshot({ path: `${SHOTS}/quick-fix-row-${view.name}-${scheme}.png` });
    });
  }
}
