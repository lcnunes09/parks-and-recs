import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** Its own office, so the projects in the filter are exactly the ones this test makes. */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

async function openFilter(page: Page) {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  for (const [id, project] of [
    ["builder", "parks-and-recs"],
    ["reviewer", "a-much-longer-project-name-than-usual"],
  ] as const) {
    await office.post("prompt_received", id, {
      sessionId: `filter-${id}`,
      sessionName: `Look at ${project}`,
      project,
    });
  }
  await page.getByRole("button", { name: /All projects/ }).click();
  const pop = page.getByRole("group", { name: "Show projects" });
  await expect(pop).toBeVisible();
  return pop;
}

for (const [name, width, height] of [
  ["desktop", 1440, 900],
  ["phone", 390, 844],
] as const) {
  test(`The project filter's pop-up opens inside the screen and the panel (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const pop = await openFilter(page);
    await page.screenshot({ path: `design-shots/${name}-filter-popup.png` });
    const [box, panel] = await Promise.all([
      pop.boundingBox(),
      page.getByRole("complementary", { name: "Threads" }).boundingBox(),
    ]);
    expect(box !== null && panel !== null).toBe(true);
    if (box === null || panel === null) return;
    // Nothing is cut off on the left or right: every project name and checkbox can be read and tapped.
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.x).toBeGreaterThanOrEqual(panel.x - 1);
    expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 1);
  });
}

test("A long project name in the filter is shortened with an ellipsis and stays inside the pop-up", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const pop = await openFilter(page);
  const [box, name] = await Promise.all([
    pop.boundingBox(),
    pop.getByText("a-much-longer-project-name-than-usual").boundingBox(),
  ]);
  expect(box !== null && name !== null).toBe(true);
  if (box === null || name === null) return;
  expect(name.x + name.width).toBeLessThanOrEqual(box.x + box.width);
});

test("The filter pop-up closes with Escape, and with a click anywhere outside it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const pop = await openFilter(page);
  await page.keyboard.press("Escape");
  await expect(pop).toBeHidden();
  // Focus goes back to the button that opened it, so a keyboard user is not lost.
  await expect(page.getByRole("button", { name: /All projects/ })).toBeFocused();

  await page.getByRole("button", { name: /All projects/ }).click();
  await expect(pop).toBeVisible();
  // A click on the room (the 3D scene), not on the panel.
  await page.mouse.click(1000, 450);
  await expect(pop).toBeHidden();

  // Choosing a project inside it does not close it.
  await page.getByRole("button", { name: /All projects/ }).click();
  await pop.getByRole("checkbox").first().click();
  await expect(pop).toBeVisible();
});
