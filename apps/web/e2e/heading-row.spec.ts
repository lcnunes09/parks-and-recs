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
