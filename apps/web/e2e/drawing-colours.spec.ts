import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** Its own office, so the only waiting thread is the one this test makes. */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test("A waiting row and the Chat bar use the drawing's red-orange, and its ask sits in a tinted box", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  await office.post("approval_requested", "builder", {
    tool: "Bash",
    sessionId: "colours",
    sessionName: "Builder: Check the colours",
    project: "colours",
  });

  const row = page.locator("article.thread-row.needs");
  await expect(row).toBeVisible();
  const look = await row.evaluate((el) => {
    const style = getComputedStyle(el);
    const box = el.querySelector(".ask-box");
    return {
      border: style.borderTopColor,
      fill: style.backgroundColor,
      tint: box === null ? null : getComputedStyle(box).backgroundColor,
    };
  });
  expect(look.border).toBe("rgb(232, 84, 26)");
  expect(look.fill).toBe("rgb(255, 250, 247)");
  expect(look.tint).toBe("rgb(253, 236, 228)");

  const bar = page.getByRole("region", { name: "Office chat" }).locator("li.msg.needs");
  await expect(bar).toBeVisible();
  expect(await bar.evaluate((el) => getComputedStyle(el).borderLeftColor)).toBe("rgb(232, 84, 26)");
  await page.screenshot({ path: "design-shots/desktop-drawing-orange.png" });
});
