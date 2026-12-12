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
  // The Chat stop line: the drawing's very pale fill, and its state text in the drawing's orange.
  expect(await bar.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 250, 247)");
  const stateText = bar.locator(".work").first();
  expect(await stateText.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(194, 65, 12)");
  await page.screenshot({ path: "design-shots/desktop-drawing-orange.png" });
});

test("The legend, project header and pill are drawn at the drawing's size", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const panel = page.locator(".threads-panel");
  const bars = panel.locator(".legend i");
  await expect(bars).toHaveCount(4);
  const size = await bars.first().evaluate((el) => {
    const box = el.getBoundingClientRect();
    return { width: box.width, height: box.height, radius: getComputedStyle(el).borderTopLeftRadius };
  });
  expect(size).toEqual({ width: 14, height: 6, radius: "4px" });
  const header = panel.locator(".proj-h").first();
  await expect(header).toBeVisible();
  const type = await header.evaluate((el) => {
    const pill = el.querySelector(".project");
    return {
      size: getComputedStyle(el).fontSize,
      weight: getComputedStyle(el).fontWeight,
      family: getComputedStyle(el).fontFamily,
      pill: pill === null ? null : getComputedStyle(pill).fontSize,
      pillWeight: pill === null ? null : getComputedStyle(pill).fontWeight,
      pillFamily: pill === null ? null : getComputedStyle(pill).fontFamily,
    };
  });
  expect(type.size).toBe("12px");
  expect(type.weight).toBe("600");
  expect(type.family).toContain("Outfit");
  expect(type.pill).toBe("11px");
  // The project chip is Outfit like the header, not the body type.
  expect(type.pillWeight).toBe("600");
  expect(type.pillFamily).toContain("Outfit");
});
