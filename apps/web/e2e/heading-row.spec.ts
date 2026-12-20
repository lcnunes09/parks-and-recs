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
  // A thread waiting on you adds the orange count after the title: the widest the heading ever gets.
  await office.post("prompt_received", "builder", {
    sessionId: "head-1",
    sessionName: "Build the heading",
    project: "a-fairly-long-project-name",
  });
}

for (const [name, width, height] of [
  ["desktop", 1440, 900],
  ["phone", 390, 844],
] as const) {
  test(`The title, the project filter and Team details share one heading row (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const panel = page.getByRole("complementary", { name: "Threads" });
    const title = panel.getByRole("heading", { name: /Threads/ });
    const filter = panel.getByRole("button", { name: /projects/ });
    const details = panel.getByRole("button", { name: /Team details/ });
    await expect(details).toBeVisible();
    await page.screenshot({ path: `design-shots/${name}-heading-row.png` });

    const boxes = await Promise.all([title, filter, details].map((it) => it.boundingBox()));
    const centres = boxes.map((box) => (box === null ? NaN : box.y + box.height / 2));
    // One row means the three sit at the same height (a wrapped row puts the pills a whole line lower).
    expect(Math.max(...centres) - Math.min(...centres)).toBeLessThan(8);
    // And nothing is cut off on the right.
    const right = Math.max(...boxes.map((box) => (box === null ? 0 : box.x + box.width)));
    const panelBox = await panel.boundingBox();
    expect(right).toBeLessThanOrEqual((panelBox?.x ?? 0) + (panelBox?.width ?? 0) + 1);
  });
}

for (const [name, width, height] of [
  ["desktop", 1440, 900],
  ["laptop", 1024, 600],
  ["phone", 390, 844],
  ["narrow phone", 320, 640],
] as const) {
  test(`A project heading keeps the project name on one line, whatever the counts say (${name})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`${office.address}#key=${office.key}`);
    await expect(page.getByRole("status")).toBeVisible();
    // Several threads in one project with a hyphenated name, so the counts line is as long as it gets.
    for (const id of ["one", "two", "three"]) {
      await office.post("prompt_received", "builder", {
        sessionId: `proj-${id}`,
        sessionName: `Build part ${id}`,
        project: "parks-and-recs",
      });
    }
    const panel = page.getByRole("complementary", { name: "Threads" });
    // On a short screen the column folds the quieter threads under one line; open it to see the heading.
    const folded = panel.getByRole("button", { name: /more, folded/ });
    if (await folded.isVisible()) await folded.click();
    const heading = panel.locator(".proj-h", { hasText: "parks-and-recs" }).first();
    await expect(heading).toBeVisible();
    // Make the counts as long as they get in real use ("1 need you · 1 working · 5 answered").
    await heading.locator(".since").evaluate((el) => {
      el.innerHTML = '<b class="orange">1 need you</b> · 1 working · 5 answered';
    });
    const chip = heading.locator(".project");
    // One line: the name's text takes a single line box (a wrapped name has two).
    const lines = await chip.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
    });
    expect(lines).toBe(1);
    // The counts never push the chip out of the heading, and the heading stays one row tall.
    const headBox = await heading.boundingBox();
    expect(headBox?.height ?? 999).toBeLessThan(44);
    await page.screenshot({ path: `design-shots/${name.replace(" ", "-")}-project-heading.png` });
  });
}
