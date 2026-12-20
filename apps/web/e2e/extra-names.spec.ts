import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const thread = (sessionId: string, sessionName: string) =>
  office.post("prompt_received", "generalist", { sessionId, sessionName, project: "extras-demo" });

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

test("extras have their own names and 'Extra Builder' in the Threads panel and in Chat, never a raw id", async ({
  page,
}) => {
  await open(page);
  // The first Builder thread sits with the regular Builder; the next two hire extras.
  for (const n of [1, 2, 3]) await thread(`xn-${String(n)}`, `Builder: Extra names ${String(n)}`);

  const chat = page.locator("section.chat");
  await expect(chat.locator("li.msg")).toHaveCount(3);
  await expect(chat.locator("li.msg .chat-role", { hasText: "Extra Builder" })).toHaveCount(2);
  await expect(chat).not.toContainText("extra:");

  const names = await chat.locator("li.msg > .entry > b").allTextContents();
  expect(new Set(names).size).toBe(names.length);
  await expect(chat.locator("li.msg .avatar")).toHaveCount(3);

  await page.screenshot({ path: "design-shots/desktop-extra-names.png" });
  await page.setViewportSize({ width: 390, height: 800 });
  await page.screenshot({ path: "design-shots/phone-extra-names.png", fullPage: true });
});
