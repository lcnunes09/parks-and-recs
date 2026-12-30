import { expect, test, type Page } from "@playwright/test";
import { SLOW, TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible({ timeout: SLOW });
}

const antigravity = (type: string, sessionId: string, extra: Record<string, string> = {}) =>
  office.post(type, "generalist", {
    sessionId,
    source: "antigravity_hook",
    project: "antigravity-demo",
    ...extra,
  });

test("two parallel Antigravity Builders show the Antigravity badge, ask_question needs you, and Claude clears the badge", async ({
  page,
}) => {
  await open(page);

  await antigravity("prompt_received", "ag-build-1", { sessionName: "Builder: Antigravity one" });
  await antigravity("prompt_received", "ag-build-2", { sessionName: "Builder: Antigravity two" });

  await page.getByRole("tab", { name: "Board" }).click();
  await page.getByRole("button", { name: "Teammates", exact: true }).click();
  await expect(page.locator(".teammate-count")).toContainText(/1 extra/);

  // Open Leo's card and confirm the Antigravity badge and "Runs in: Antigravity" line.
  await page.getByRole("button", { name: "Leo", exact: true }).click();
  const leoCard = page.getByRole("dialog", { name: "Leo" });
  await expect(leoCard).toBeVisible();
  await expect(leoCard.getByRole("img", { name: "Runs in Antigravity" })).toBeVisible();
  await expect(
    leoCard.getByRole("region", { name: "How it runs" }).getByText("Antigravity", { exact: true }),
  ).toBeVisible();

  // ask_question shows Leo as asking you a question.
  await antigravity("tool_started", "ag-build-1", { tool: "ask_question" });
  await expect(leoCard).toContainText(/Asking you a question/i);
  await page.keyboard.press("Escape");

  // Ending the Antigravity session and starting a Claude Code session on Leo clears the Antigravity badge.
  await antigravity("session_finished", "ag-build-1");
  await office.post("prompt_received", "generalist", {
    sessionId: "cc-build-1",
    sessionName: "Builder: Back to Claude",
    source: "claude_code_hook",
    project: "antigravity-demo",
  });

  await page.getByRole("button", { name: "Leo", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Leo" })).toBeVisible();
  await expect(
    page.getByRole("dialog", { name: "Leo" }).getByRole("img", { name: "Runs in Antigravity" }),
  ).toHaveCount(0);
});
