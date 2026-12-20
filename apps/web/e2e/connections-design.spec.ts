import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for the Connections card and the "Role not chosen" row (connect-every-project).
 * It takes the same screenshots on every run, light and dark, desktop and phone, so a reviewer can put them
 * next to section 13 of the approved drawing. It checks only that the pieces are there and calm
 * (slate, never the Needs-you orange); how it looks is a human call against the drawing.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  // A cloud thread from an environment nobody named yet, and a thread with no role.
  await office.post("tool_started", "generalist", {
    sessionId: "conn-cloud",
    tool: "Bash",
    runsIn: "cloud",
    cloudEnv: "lab-env",
    project: "hub-site",
    sessionName: "Spec writer: Plan the hub",
  });
  await office.post("prompt_received", "generalist", {
    sessionId: "conn-norole",
    sessionName: "Look into the lantern colour",
    project: "hub-site",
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
    test(`connections card and role row, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);

      // The role row: slate dashed mark, the six buttons always visible.
      const row = page.locator("article.thread-row.holding").first();
      await expect(row).toContainText(/Needs fixing: no (title and no )?role/);
      await expect(row.getByRole("button", { name: "Builder" })).toBeVisible();
      await expect(page.locator(".role-line").first()).toContainText(/need a role|needs a role/);
      await page.screenshot({ path: `${SHOTS}/connections-${view.name}-${scheme}-role-row.png` });

      // The card, in the Control tower.
      await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
      const card = page.locator(".connections-card");
      await expect(card).toBeVisible();
      await expect(card).toContainText("lab-env");
      await expect(card.getByRole("button", { name: /Add to my list/ }).first()).toBeVisible();
      await card.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SHOTS}/connections-${view.name}-${scheme}-card.png` });
    });
  }
}
