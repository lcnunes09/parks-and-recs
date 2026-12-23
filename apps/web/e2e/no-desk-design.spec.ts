import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for threads that work with no desk (show-working-threads-without-desk, section 20 of the Team Area
 * Threads drawing). Every Builder seat is taken, so the next four Builder threads are in line: one working, one that
 * replied, one that has not worked yet, and one that reports no title. The shots are the same every run, light and
 * dark, desktop and phone; how the rows look is a human call against the approved drawing.
 */
// A limit of four extras (set for this office only) is what leaves threads without a desk.
const office = new TestOffice({ maxExtras: 4 });
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  // Five Builder seats (Leo and four extras), all in use and recently heard from.
  for (const n of [1, 2, 3, 4, 5]) {
    await office.post("tool_started", "generalist", {
      sessionId: `nd-seated-${String(n)}`,
      sessionName: `Builder: Seated work ${String(n)}`,
      project: "game-site",
      runsIn: "cloud",
      tool: "Edit",
    });
  }
  await office.post("tool_started", "generalist", {
    sessionId: "nd-working",
    sessionName: "Builder: Show the cover image",
    project: "game-site",
    runsIn: "cloud",
    model: "claude-sonnet-5-5",
    tool: "Edit",
  });
  await office.post("prompt_received", "generalist", {
    sessionId: "nd-reply",
    sessionName: "Builder: Fix the footer link",
    project: "game-site",
    runsIn: "cloud",
  });
  await office.post("reply_ready", "generalist", {
    sessionId: "nd-reply",
    sessionName: "Builder: Fix the footer link",
    project: "game-site",
    runsIn: "cloud",
  });
  await office.post("session_started", "generalist", {
    sessionId: "nd-new",
    sessionName: "Builder: Start the score board",
    project: "game-site",
    runsIn: "cloud",
  });
  await office.post("tool_started", "generalist", {
    sessionId: "nd-untitled",
    role: "builder",
    project: "game-site",
    runsIn: "cloud",
    tool: "Edit",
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
    test(`threads without a desk, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);

      const folded = page.getByRole("button", { name: /more, folded/ });
      if (await folded.isVisible()) await folded.click();

      const working = page.locator("article.thread-row", { hasText: "Show the cover image" }).first();
      await expect(working).toContainText("Working · no desk yet");
      await expect(working).not.toContainText("Waiting");
      await expect(working.getByRole("img", { name: "No teammate seated yet" })).toBeVisible();
      await expect(working).toContainText("It takes a seat when one frees up. Its work is not paused.");

      const replied = page.locator("article.thread-row", { hasText: "Fix the footer link" }).first();
      await expect(replied).toContainText("Has an answer for you · no desk yet");

      const fresh = page.locator("article.thread-row", { hasText: "Start the score board" }).first();
      await expect(fresh).toContainText(/Waiting .* in line/);

      const fix = page.locator("article.thread-row.fix").first();
      await expect(fix).toContainText("Needs fixing: no title");

      const label = page.getByRole("button", { name: /\d+ working, no desk yet/ });
      // On a phone the panels cover the room, so the label is left to the rows.
      if (view.name === "desktop") await expect(label).toBeVisible();
      else await expect(label).toBeHidden();

      for (const [name, row] of [
        ["working", working],
        ["replied", replied],
        ["not-worked", fresh],
        ["needs-fixing", fix],
      ] as const) {
        await row.scrollIntoViewIfNeeded();
        await row.screenshot({ path: `${SHOTS}/no-desk-${name}-${view.name}-${scheme}.png` });
      }
      await page.screenshot({ path: `${SHOTS}/no-desk-page-${view.name}-${scheme}.png` });
    });
  }
}
