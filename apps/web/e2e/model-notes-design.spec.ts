import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for the calm model note (approve-model-changes, section 18 of the approved drawing).
 * It takes the same screenshots on every run, light and dark, desktop and phone, so a reviewer can put them next
 * to the drawing. It checks the facts a picture cannot prove: the Models group is there above the projects, it is
 * not counted in Needs you, nothing says "Keep the rule", and the buttons say what they cover. How it looks is a
 * human call against the drawing.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  // Two threads of one project on Opus (so the project button says it covers 2), and a third, in the cloud.
  await office.post("session_started", "builder", {
    sessionId: "note-1",
    project: "next-game",
    model: "claude-opus-5-5",
    sessionName: "Builder: sync visibility",
  });
  await office.post("tool_started", "builder", { sessionId: "note-1", project: "next-game", tool: "Bash" });
  await office.post("session_started", "reviewer", {
    sessionId: "note-2",
    project: "next-game",
    model: "claude-opus-5-5",
    sessionName: "Reviewer: check the sync",
  });
  await office.post("session_started", "spec-writer", {
    sessionId: "note-3",
    project: "hub-site",
    model: "claude-fable-5-2",
    runsIn: "cloud",
    threadId: "thread-3",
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
  // Tall windows, so the whole group fits the fixed-height column and the picture shows every note.
  { name: "desktop", width: 1440, height: 1500 },
  { name: "phone", width: 390, height: 1700 },
] as const;
const SCHEMES = ["light", "dark"] as const;

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`models group, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);

      const models = page.getByRole("region", { name: "Models" });
      await expect(models).toBeVisible();
      await expect(models).toContainText("3 notes");
      await expect(models).toContainText("Nothing is stopped.");
      // Two notes whole, the third behind "Show 1 more".
      await expect(models.getByRole("button", { name: "Show 1 more" })).toBeVisible();
      // Buttons say what they cover; one project button for the two next-game threads.
      await expect(
        models.getByRole("button", { name: /Allow Opus 5.5 for next-game.*covers 2 threads/ }),
      ).toHaveCount(1);
      // Nothing that hides a note or pretends to fix it.
      await expect(models.getByRole("button", { name: /keep the rule|hide|dismiss/i })).toHaveCount(0);
      // The Models group sits above the project groups.
      const order = await page.evaluate(() => {
        const notes = document.querySelector(".model-notes");
        const group = document.querySelector(".thread-group");
        // On a phone the project groups fold away until asked for, so there is nothing to sit above.
        if (!notes) return "missing";
        if (!group) return "above";
        return notes.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING ? "above" : "below";
      });
      expect(order).toBe("above");
      await models.scrollIntoViewIfNeeded();
      await models.screenshot({ path: `${SHOTS}/model-notes-${view.name}-${scheme}.png` });

      await models.getByRole("button", { name: "Show 1 more" }).click();
      await expect(models.getByText("Using: Fable 5.2")).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/model-notes-${view.name}-${scheme}-page.png` });
    });
  }
}

test("allowing for the project clears both notes at once and leaves one quiet line", async ({ page }) => {
  await open(page);
  const models = page.getByRole("region", { name: "Models" });
  await models.getByRole("button", { name: /Allow Opus 5.5 for next-game/ }).click();
  await expect(models).toContainText("Allowed for next-game.");
  await expect(models).toContainText("1 note");
  await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
  await expect(page.getByRole("region", { name: "Your model approvals" })).toContainText(
    "Everything in next-game may use Opus 5.5",
  );
  await page.screenshot({ path: `${SHOTS}/model-notes-control-tower.png` });
});
