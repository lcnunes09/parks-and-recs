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
  const tray = page.getByRole("complementary", { name: "Needs you" });
  await expect(tray.locator("code.preview")).toHaveText("npm test");
  await expect(tray).toContainText("Approve or Deny here, or answer in Claude Code.");
  await page.waitForTimeout(1_500);
  await page.screenshot({ path: `${SHOTS}/desktop-answer.png` });

  const answer = office.answerOf(id);
  await tray.getByRole("button", { name: "Approve" }).click();
  expect(await answer).toBe("allow");
  // Once answered, the question leaves the tray; the agent moves on when Claude Code carries on.
  await expect(tray.locator("code.preview")).toHaveCount(0);
});

test("Deny a change: asks once more, then the hook gets your Deny", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await office.post("approval_requested", "reviewer", { tool: "Edit" });
  const id = await office.ask("reviewer", "Edit", "src/app.ts");
  const tray = page.getByRole("complementary", { name: "Needs you" });

  await tray.getByRole("button", { name: "Deny" }).click();
  await expect(tray).toContainText("Deny Priya changing this file?");
  await page.screenshot({ path: `${SHOTS}/desktop-deny-check.png` });

  const answer = office.answerOf(id);
  await tray.getByRole("button", { name: "Yes, deny" }).click();
  expect(await answer).toBe("deny");
});

test("Ask before a bigger model: Always for Iris keeps a standing approval you can remove", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  const id = await office.ask("spec-writer", "UseModel", "claude-fable-5-2");
  const tray = page.getByRole("complementary", { name: "Needs you" });
  await expect(tray).toContainText("Iris wants to use Fable 5.2 for a helper");
  await page.screenshot({ path: `${SHOTS}/desktop-model-question.png` });

  const answer = office.answerOf(id);
  await tray.getByRole("button", { name: "Always for Iris" }).click();
  expect(await answer).toBe("allow");

  await page.getByRole("tab", { name: "Control tower" }).click();
  const approvals = page.getByRole("region", { name: "Your model approvals" });
  await expect(approvals).toContainText("Iris may use Fable 5.2, approved");
  await approvals.getByRole("button", { name: "Remove" }).click();
  await expect(approvals).toContainText("None. Everyone follows the house rule.");
});

test("A session on a model you did not approve: red chip, banner and alert, until you approve it", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await office.post("session_started", "builder", { model: "claude-opus-5-5" });
  const tray = page.getByRole("complementary", { name: "Needs you" });
  await expect(tray).toContainText("Leo is running on Opus 5.5, which you have not approved");
  await expect(page.getByRole("navigation", { name: "Team" })).toContainText("Not approved: Opus 5.5");
  await page.getByRole("tab", { name: "Control tower" }).click();
  await expect(page.getByRole("alert")).toContainText("not approved");
  await page.screenshot({ path: `${SHOTS}/desktop-model-alert.png` });

  // Needs you lives in the office: the button by the tabs takes you back to it (tidy-office-panels).
  await page.getByRole("button", { name: /^Needs you \d/ }).click();
  await tray.getByRole("button", { name: "Approve" }).click();
  await expect(tray).not.toContainText("Leo is running on Opus 5.5");
  await page.getByRole("tab", { name: "Control tower" }).click();
  await expect(page.getByRole("region", { name: "Your model approvals" })).toContainText(
    "Leo may use Opus 5.5, approved",
  );
});
