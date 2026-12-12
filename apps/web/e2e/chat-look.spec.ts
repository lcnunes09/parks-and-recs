import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * What a person sees in Chat, measured on the painted page: a unit test can only read class names, so these read the
 * real colours and shapes the browser computes from the stylesheet.
 */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

type Rgb = readonly [number, number, number, number];

function parse(colour: string): Rgb {
  const [r = 0, g = 0, b = 0, a = 1] = (/\(([^)]+)\)/.exec(colour)?.[1] ?? "").split(/[ ,/]+/).map(Number);
  return [r, g, b, a];
}

function luminance([r, g, b]: Rgb): number {
  const [lr = 0, lg = 0, lb = 0] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05);
}

/** The colour behind an element: the first ancestor that paints one. */
async function surroundOf(page: Page, selector: string): Promise<string> {
  return page.locator(selector).evaluate((el) => {
    for (let node = el.parentElement; node !== null; node = node.parentElement) {
      const colour = getComputedStyle(node).backgroundColor;
      if (!/rgba\(.*, 0\)$/.test(colour) && colour !== "transparent") return colour;
    }
    return "rgb(255, 255, 255)";
  });
}

test("In dark mode the chosen Chat filter still stands out from the card and its words can be read", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  const chat = page.getByRole("region", { name: "Office chat" });
  const all = chat.getByRole("button", { name: "All", exact: true });
  await expect(all).toHaveAttribute("aria-pressed", "true");
  const look = await all.evaluate((el) => {
    const style = getComputedStyle(el);
    return { fill: style.backgroundColor, text: style.color };
  });
  const card = parse(await surroundOf(page, '[aria-label="Office chat"] [aria-pressed="true"]'));
  expect(contrast(parse(look.fill), card)).toBeGreaterThan(3);
  expect(contrast(parse(look.text), parse(look.fill))).toBeGreaterThan(4.5);
});

test("A café line is a rounded, softly filled bubble, and a work line has no fill", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  const chat = page.getByRole("region", { name: "Office chat" });
  const calm = { sessionId: "look-calm", sessionName: "Builder: A calm step" };
  await office.post("prompt_received", "spec-writer", calm);
  const workLine = chat.locator("li.msg.work .work").first();
  await expect(workLine).toBeVisible();

  // The office writes café talk from the fun budget; the stylesheet is what is measured, so put one in the log.
  const bubble = await chat.locator("ol.log").evaluate((log) => {
    const li = document.createElement("li");
    li.className = "msg social";
    const span = document.createElement("span");
    span.className = "bubble";
    span.textContent = "Coffee?";
    const inner = document.createElement("div");
    inner.append(span);
    li.append(inner);
    log.append(li);
    const style = getComputedStyle(span);
    return { fill: style.backgroundColor, radius: style.borderTopLeftRadius, pad: style.paddingLeft };
  });
  expect(parse(bubble.fill)[3]).toBeGreaterThan(0);
  expect(bubble.radius).toBe("10px");
  expect(bubble.pad).toBe("9px");

  const work = await workLine.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(parse(work)[3]).toBe(0);
});
