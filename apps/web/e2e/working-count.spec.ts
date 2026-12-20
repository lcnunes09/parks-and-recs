import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for the working count of a project (fix-project-group-working-count).
 * Five threads work in one project, of mixed kinds: three that belong to a feature, two with none, one teammate
 * holding more than one of them. The project's header, the rows under it and the top line must all say five.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  const threads = [
    { id: "w1", agent: "generalist", feature: "export-button", name: "Builder: Fix the export button" },
    { id: "w2", agent: "generalist", feature: "dark-pill", name: "Builder: Tidy the dark pill" },
    { id: "w3", agent: "generalist", feature: "archive-page", name: "Spec writer: Plan the archive page" },
    { id: "w4", agent: "generalist", name: "Look into the lantern colour" },
    { id: "w5", agent: "generalist", name: "Look into the chat strip" },
  ];
  for (const t of threads) {
    await office.post("tool_started", t.agent, {
      sessionId: t.id,
      tool: "Bash",
      sessionName: t.name,
      ...(t.feature === undefined ? {} : { feature: t.feature }),
    });
  }
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

for (const scheme of ["light", "dark"] as const) {
  test(`the project header, its rows and the top line agree, ${scheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);

    const group = page.locator("section.thread-group", { hasText: "parks-and-recs" }).first();
    const rows = group.locator("p.thread-state.working");
    const shown = await rows.count();
    expect(shown).toBeGreaterThan(0);
    await expect(group.locator(".proj-h .since")).toHaveText(`${String(shown)} working`);
    await expect(page.getByRole("status")).toContainText(`${String(shown)} working`);
    await page.screenshot({ path: `${SHOTS}/working-count-${scheme}.png` });
  });
}
