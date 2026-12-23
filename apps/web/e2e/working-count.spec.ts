import { expect, test, type Page } from "@playwright/test";
import { SLOW, TestOffice } from "./office.ts";

/**
 * Design check for the working count of a project (fix-project-group-working-count).
 * Five threads work in one project, of mixed kinds, and a sixth has gone quiet. The project's header, the rows under
 * it and the top line must all say five working and one with no news, in the same words.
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
  // A sixth thread whose last news is ten minutes old: it is on it, but the office has no news.
  await office.post("tool_started", "generalist", {
    sessionId: "w6",
    tool: "Bash",
    sessionName: "Look into the slow test",
    occurredAt: new Date(Date.now() - 10 * 60_000).toISOString(),
  });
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
  await expect(page.getByRole("status")).toContainText(/working/, { timeout: SLOW });
}

for (const scheme of ["light", "dark"] as const) {
  test(`the project header, its rows and the top line agree, ${scheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);

    const group = page.locator("section.thread-group", { hasText: "parks-and-recs" }).first();
    const rows = group.locator("p.thread-state.working");
    // The rows arrive with the office's first snapshot, after the page has opened: wait for all five, never count
    // right away (a slow page would read none yet).
    await expect(rows).toHaveCount(5, { timeout: SLOW });
    const words = "5 working · 1 no news";
    await expect(group.locator(".proj-h .since")).toHaveText(words);
    await expect(page.getByRole("status")).toContainText(words);
    await page.screenshot({ path: `${SHOTS}/working-count-${scheme}.png` });
  });
}
