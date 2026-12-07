import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * One continuous office (continuous-office): the office runs life, so a refresh and a second tab show the same
 * day. The office's day is pinned (10:00, a fixed seed; see office.ts), so by then most free teammates are out at a
 * spot. The test reads where they are from their cards instead of from 3D pixels. Which spot each one is at changes
 * whenever the team or life's rules change (one more teammate shifts everyone's numbers for the day), so the test
 * finds whoever is out at a spot rather than naming one.
 */
const office = new TestOffice();

test.describe.configure({ timeout: 90_000 });

test.beforeAll(async () => {
  await office.start();
  await office.post("tool_started", "builder", { tool: "Edit", project: "website" });
});

test.afterAll(async () => {
  await office.remove();
});

async function openOffice(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toHaveText(/working/);
}

/** Where a teammate's card says they are, such as "At the café". */
async function placeOf(page: Page, name: string) {
  // Only the tab in front gets animation frames; a tab behind it shows where people were when it lost the front.
  await page.bringToFront();
  await page.getByRole("navigation", { name: "Team" }).getByRole("button", { name }).click();
  const card = page.getByRole("dialog", { name });
  // The card's "Where" line.
  const place = card.locator("dt", { hasText: /^Where$/ }).locator("xpath=following-sibling::dd[1]");
  await expect(place).toBeVisible();
  const words = await place.innerText();
  await page.keyboard.press("Escape");
  return words;
}

/** Free teammates in the test office (Leo is working). */
const FREE = ["Rosa", "Kenji", "Priya", "Iris", "Amara", "Sam", "Otto"];
/** Staying at a spot: not at the desk and not walking. */
const AT_A_SPOT = /^At the (?!desk)/;

test("A refresh: someone out at a spot is shown there again after a reload, and the chat keeps its lines", async ({
  context,
}) => {
  // A second window stays open the whole time, so the test can tell "the same office" from "a fresh start" even
  // if the teammate moves on while the page reloads.
  const reloaded = await context.newPage();
  const open = await context.newPage();
  await openOffice(reloaded);
  await openOffice(open);
  let who: string | undefined;
  for (const name of FREE) {
    if (AT_A_SPOT.test(await placeOf(reloaded, name))) {
      who = name;
      break;
    }
  }
  expect(who, "a free teammate is out at a spot at 10:00, not at their desk").toBeDefined();
  const chat = reloaded.getByRole("region", { name: "Office chat" });
  await expect(chat).toContainText("Editing a file");

  await reloaded.reload();
  await expect(reloaded.getByRole("status")).toHaveText(/working/);

  // A fresh start would put everyone at their desks; the same office shows what the open window shows.
  // One look takes two card openings on a page that has just drawn its first 3D frame, which can take over 10 s
  // with software graphics (CI), so the poll gets far longer than its 5 s default to finish even one look.
  const name = who ?? "";
  await expect
    .poll(
      async () => {
        const after = await placeOf(reloaded, name);
        return after === (await placeOf(open, name)) ? after : `${after} (the open window differs)`;
      },
      { timeout: 45_000 },
    )
    .not.toMatch(/differs|^At the desk$/);
  await expect(chat).toContainText("Editing a file");
});

test("Two tabs: both show the same day, and you walk in both when you click in one", async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await openOffice(first);
  await openOffice(second);

  // Each look at a card takes a few seconds in CI's software-drawn browser, so Rosa may arrive somewhere between
  // the two looks ("Walking to the sofa corner", then "At the sofa corner"). The same day means the two tabs agree
  // once she is settled, so look again until they do, rather than expecting both looks to land in one moment.
  await expect
    .poll(
      async () => ((await placeOf(second, "Rosa")) === (await placeOf(first, "Rosa")) ? "same" : "differs"),
      {
        timeout: 45_000,
      },
    )
    .toBe("same");

  // You walk: Walk to: Café in the first tab…
  await first.getByRole("button", { name: /^You/ }).click();
  await first
    .getByRole("dialog", { name: "You" })
    .getByRole("group", { name: "Walk to" })
    .getByRole("button", { name: "Café" })
    .click();

  // …and the second tab shows you on your way there too.
  await second.getByRole("button", { name: /^You/ }).click();
  await expect(second.getByRole("dialog", { name: "You" })).toContainText(/(Walking to|At) the café/, {
    timeout: 5_000,
  });
});
