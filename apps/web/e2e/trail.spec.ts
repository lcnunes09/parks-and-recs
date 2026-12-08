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

const thread = (sessionId: string, sessionName: string) =>
  office.post("prompt_received", "generalist", {
    sessionId,
    sessionName,
    project: "trail-demo",
    feature: "trail-topic",
  });

test("a feature's trail names each step first, then the role, the teammate and the model", async ({
  page,
}) => {
  await open(page);
  await thread("tr-spec", "Spec writer: Trail topic");
  await thread("tr-build", "Builder: Trail topic");

  await page.getByRole("tab", { name: "Projects" }).click();
  await page.getByText("Trail", { exact: true }).first().click();
  const trail = page.getByRole("list", { name: "Trail of trail-topic" });
  await expect(trail).toBeVisible();
  await expect(trail.getByRole("listitem").first()).toContainText(/^Spec · Spec writer/);
  await expect(trail.getByRole("listitem").nth(1)).toContainText(/^Build · Builder/);
  await page.screenshot({ path: "design-shots/desktop-projects-trail.png" });
});
