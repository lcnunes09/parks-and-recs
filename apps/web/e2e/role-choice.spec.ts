import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

test("choosing a role for a thread with no role seats it on that teammate and keeps the choice", async ({
  page,
}) => {
  await open(page);
  await office.post("prompt_received", "generalist", {
    sessionId: "rc-none",
    sessionName: "Look into the slow start",
    project: "role-demo",
  });
  await page.getByRole("tab", { name: "Board" }).click();
  await page.getByRole("button", { name: "Teammates", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Board" }).getByText("No role yet", { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: "design-shots/desktop-role-choice.png" });

  await page
    .getByRole("tabpanel", { name: "Board" })
    .getByLabel("Choose a role")
    .selectOption({ label: "Reviewer" });
  await expect(
    page.getByRole("tabpanel", { name: "Board" }).getByText("No role yet", { exact: true }),
  ).toBeHidden();
  const reviewer = page.locator("table.teammates tbody tr", { hasText: "Reviewer" }).first();
  await expect(reviewer).toContainText("role-demo");

  // The choice is kept by the office: a fresh window still shows the thread on its reviewer.
  await page.reload();
  await page.getByRole("tab", { name: "Board" }).click();
  await page.getByRole("button", { name: "Teammates", exact: true }).click();
  await expect(
    page.getByRole("tabpanel", { name: "Board" }).getByText("No role yet", { exact: true }),
  ).toBeHidden();
  await expect(page.locator("table.teammates tbody tr", { hasText: "Reviewer" }).first()).toContainText(
    "role-demo",
  );
});

test("in the Threads panel a thread with no role is a dashed holding-place row you tap to choose a role", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page);
  await office.post("prompt_received", "generalist", {
    sessionId: "rc-panel",
    sessionName: "Look into the lantern colour",
    project: "role-panel",
  });
  const panel = page.getByRole("complementary", { name: "Threads" });
  const row = panel.locator("article.thread-row.holding");
  await expect(row).toBeVisible();
  await expect(row).toContainText("Role not chosen");
  const border = await row.evaluate((el) => getComputedStyle(el).borderTopStyle);
  expect(border).toBe("dashed");
  await expect(row.getByLabel("Choose a role")).toHaveCount(0);

  await row.getByRole("button", { name: /Holding place on .* tap to choose a role/ }).click();
  await page.screenshot({ path: "design-shots/desktop-holding-place.png" });
  await row.getByLabel("Choose a role").selectOption({ label: "Reviewer" });
  await expect(panel.locator("article.thread-row.holding")).toHaveCount(0);
});
