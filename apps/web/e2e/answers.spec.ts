import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Answering approvals from the office, switched on (OFFICE_ANSWERS=on). The office stands in for Claude Code's
 * waiting hook: it asks, the page shows what the agent wants to do, and your press is the answer the hook gets.
 */
const office = new TestOffice({ answers: true });
const SHOTS = "design-shots";

test.describe.configure({ timeout: 90_000 });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test.use({ viewport: { width: 1440, height: 900 } });

test("Approve a command from Needs you: the waiting hook gets your Approve", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toContainText("free");

  await office.post("approval_requested", "builder", { tool: "Bash" });
  const id = await office.ask("builder", "Bash", "npm test");
  const tray = page.getByRole("complementary", { name: "Threads" });
  await expect(tray.locator("code.preview")).toHaveText("npm test");
  await expect(tray.getByRole("button", { name: "Allow", exact: true })).toBeVisible();
  await expect(tray).not.toContainText("Allow or Not now here");
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: `${SHOTS}/desktop-answer.png` });

  const answer = office.answerOf(id);
  await tray.getByRole("button", { name: "Allow", exact: true }).click();
  expect(await answer).toBe("allow");
  // Once answered, the question leaves the tray; the agent moves on when Claude Code carries on.
  await expect(tray.locator("code.preview")).toHaveCount(0);
});

test("Not now on a change: the hook gets your Deny", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await office.post("approval_requested", "reviewer", { tool: "Edit" });
  const id = await office.ask("reviewer", "Edit", "src/app.ts");
  const tray = page.getByRole("complementary", { name: "Threads" });

  // What would be allowed shows before you press anything; Not now is the safe answer and needs no second tap.
  await expect(tray.locator("code.preview")).toHaveText("src/app.ts");
  const answer = office.answerOf(id);
  await tray.getByRole("button", { name: "Not now" }).click();
  expect(await answer).toBe("deny");
});

test("Ask before a bigger model: Allow for this thread keeps an approval you can remove", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  const id = await office.ask("spec-writer", "UseModel", "claude-fable-5-2");
  const tray = page.getByRole("complementary", { name: "Threads" });
  await expect(tray).toContainText("Iris wants to start a helper on Fable 5.2");
  await expect(tray).toContainText("If you do nothing, it does not start.");
  await page.screenshot({ path: `${SHOTS}/desktop-model-question.png` });

  const answer = office.answerOf(id);
  await tray.getByRole("button", { name: "Allow Fable 5.2 for this thread" }).click();
  expect(await answer).toBe("allow");

  await page.getByRole("tab", { name: "Control tower" }).click();
  const approvals = page.getByRole("region", { name: "Your model approvals" });
  await expect(approvals).toContainText("may use Fable 5.2 until it ends");
  await approvals.getByRole("button", { name: "Remove" }).click();
  await expect(approvals).toContainText("None. Everyone follows the house rule.");
});

test("A session on a model you did not approve: a small warning, never in Needs you, until you dismiss it", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await office.post("session_started", "builder", { model: "claude-opus-5-5" });
  const tray = page.getByRole("complementary", { name: "Threads" });
  const models = tray.getByRole("region", { name: "Models" });
  await expect(models).toContainText("Using Opus 5.5, not your default Sonnet 5.5");
  await expect(models.getByRole("button")).toHaveText(["Dismiss"]);
  await expect(models).toContainText("Change it with /model in that session.");
  await expect(models).not.toContainText(/plan limit|nothing (is|has) stopped/i);
  await expect(tray).toContainText("Opus 5.5 · not approved");
  // A warning is information: it adds nothing to the number in the tab title (the rules' own tests count exactly).
  await expect(page).not.toHaveTitle(/\(2\)/);
  await page.getByRole("tab", { name: "Control tower" }).click();
  await expect(page.getByRole("status")).toContainText("Nothing is stopped");
  await page.screenshot({ path: `${SHOTS}/desktop-model-alert.png` });

  await page.getByRole("tab", { name: "Office" }).click();
  await models.getByRole("button", { name: "Dismiss" }).click();
  await expect(models).toHaveCount(0);
  // The row chip stays, and nothing was approved.
  await expect(tray).toContainText("Opus 5.5 · not approved");
  await page.getByRole("tab", { name: "Control tower" }).click();
  await expect(page.getByRole("region", { name: "Your model approvals" })).not.toContainText(
    /may use Opus 5.5/,
  );
});
