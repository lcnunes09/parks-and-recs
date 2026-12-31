import { expect, test, type Page } from "@playwright/test";
import { SLOW, TestOffice } from "./office.ts";

/**
 * Design-check screenshots for Hire cards and local agent introduction (task 5.4, ux-design.md).
 * Runs against the real office server in light and dark mode on desktop and phone, capturing:
 *   - "New teammates" waiting row in Needs you
 *   - Hire card dialog (creator's words disclaimer, rename input, model-approval button)
 *   - "New" pill and "New, has not reported yet" state on Teammates view and AgentCard
 *   - "Let go" inline confirmation alertdialog
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

async function introduce(payload: Record<string, unknown>): Promise<void> {
  const response = await fetch(`http://127.0.0.1:${String(office.port)}/hires`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${office.key}`,
    },
    body: JSON.stringify(payload),
  });
  if (response.status !== 202) {
    throw new Error(`POST /hires failed with ${String(response.status)}: ${await response.text()}`);
  }
}

async function openOffice(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status").first()).toBeVisible({ timeout: SLOW });
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`desktop ${scheme}`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });

    test(`captures waiting row, Hire card, New state, and Let go confirmation (${scheme})`, async ({
      page,
    }) => {
      const agentId = `playtester-${scheme}`;
      const proposedName = scheme === "light" ? "Playtester" : "Nighttester";
      await introduce({
        agentId,
        name: proposedName,
        title: "Game QA helper",
        role: "Plays builds and logs bugs for Sonctka Plays",
        project: "sonctka-plays",
        runsOn: "local",
        model: "claude-opus-4-6",
        area: "Testing",
        signOff: ["merge"],
      });

      await openOffice(page);

      // 1. "New teammates" waiting row in Needs you
      const group = page.locator("section.hire-rows-group");
      await expect(group).toBeVisible({ timeout: SLOW });
      await expect(group).toContainText("New teammates");
      await expect(group).toContainText(proposedName);
      await expect(group).toContainText("Local");
      await expect(group).toContainText("Needs you");
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SHOTS}/hire-${scheme}-waiting-row.png` });

      // 2. Hire card dialog
      await group.getByRole("button", { name: "Review and hire" }).click();
      const hireDialog = page.locator(".hire-card");
      await expect(hireDialog).toBeVisible();
      await expect(hireDialog).toContainText(
        "Details below were sent by the creator. The office has not checked them.",
      );
      await expect(hireDialog).toContainText("Needs your OK");
      await expect(
        hireDialog.getByRole("button", { name: "Hire and approve claude-opus-4-6" }),
      ).toBeVisible();
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${SHOTS}/hire-${scheme}-card.png` });

      // 3. Hire -> New state in Teammates view and on AgentCard
      await hireDialog.getByRole("button", { name: "Hire and approve claude-opus-4-6" }).click();
      await expect(hireDialog).toBeHidden({ timeout: SLOW });

      await page.getByRole("tab", { name: "Board", exact: true }).click();
      await page.getByRole("button", { name: "Teammates", exact: true }).click();
      const teammateRow = page.locator("table.teammates tbody tr", { hasText: proposedName });
      await expect(teammateRow).toBeVisible({ timeout: SLOW });
      await expect(teammateRow.locator(".pill-new")).toHaveText("New");
      await expect(teammateRow).toContainText("New, has not reported yet");
      await page.screenshot({ path: `${SHOTS}/hire-${scheme}-teammates-new.png` });

      await teammateRow.getByRole("button", { name: proposedName }).click();
      const agentCard = page.locator(".agent-card");
      await expect(agentCard).toBeVisible();
      await expect(agentCard.locator(".pill-new")).toHaveText("New");
      await expect(agentCard).toContainText("New, has not reported yet");
      await expect(agentCard.getByRole("button", { name: "Let go" })).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/hire-${scheme}-agent-card-new.png` });

      // 4. "Let go" inline confirmation dialog
      await agentCard.getByRole("button", { name: "Let go" }).click();
      const confirm = agentCard.getByRole("alertdialog");
      await expect(confirm).toBeVisible();
      await expect(confirm).toContainText(`Let go of ${proposedName}?`);
      await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
      await confirm.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SHOTS}/hire-${scheme}-let-go-confirm.png` });

      // Clean up so the other theme starts with a free desk and no leftover teammate.
      await confirm.getByRole("button", { name: "Yes, let go" }).click();
      await expect(agentCard).toBeHidden({ timeout: SLOW });
      await expect(page.locator("table.teammates tbody tr", { hasText: proposedName })).toHaveCount(0);
    });
  });
}

test.describe("phone dark", () => {
  test.use({ viewport: { width: 390, height: 844 }, colorScheme: "dark" });

  test("captures Hire card bottom sheet on phone", async ({ page }) => {
    await introduce({
      agentId: "playtester-phone",
      name: "Playtester",
      title: "Game QA helper",
      project: "sonctka-plays",
      runsOn: "local",
      model: "claude-sonnet-4-6",
    });

    await openOffice(page);
    const group = page.locator("section.hire-rows-group");
    await expect(group).toBeVisible({ timeout: SLOW });
    await group.getByRole("button", { name: "Review and hire" }).click();

    const hireDialog = page.locator(".hire-card");
    await expect(hireDialog).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${SHOTS}/hire-phone-dark-card.png` });

    // Clean up by declining the introduction.
    await hireDialog.getByRole("button", { name: "Decline" }).click();
    await expect(hireDialog).toBeHidden({ timeout: SLOW });
  });
});
