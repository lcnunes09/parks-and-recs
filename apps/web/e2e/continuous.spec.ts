import { expect, test, type Locator, type Page } from "@playwright/test";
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

/** Free starts folded: open the list (once) so a free teammate can be picked from it. */
async function openFree(page: Page): Promise<Locator> {
  const free = page.getByRole("region", { name: "Free" });
  const header = free.getByRole("button", { name: /free/ }).first();
  if ((await header.getAttribute("aria-expanded")) === "false") await header.click();
  return free;
}

/** Where a teammate's card says they are, such as "At the café". */
async function placeOf(page: Page, name: string) {
  // Only the tab in front gets animation frames; a tab behind it shows where people were when it lost the front,
  // so two windows read from behind can disagree for as long as you look.
  await page.bringToFront();
  const free = await openFree(page);
  await free.getByRole("button", { name }).first().click();
  const card = page.getByRole("dialog", { name });
  // The card's "Where" line.
  const place = card.locator("dt", { hasText: /^Where$/ }).locator("xpath=following-sibling::dd[1]");
  await expect(place).toBeVisible();
  const words = await place.innerText();
  await page.keyboard.press("Escape");
  return words;
}

/**
 * Where a teammate is, once two windows agree. Each window's card is read in turn, a few seconds apart on a busy
 * test machine, and the teammate may move on in between, so the look is repeated until both say the same; two
 * windows of different offices would keep disagreeing. Each look opens two cards, and right after a reload one
 * look can take over 10 s with software graphics (CI), so it gets room for a few looks.
 */
async function agreedPlace(one: Page, other: Page, name: string) {
  let agreed = "";
  await expect
    .poll(
      async () => {
        const here = await placeOf(one, name);
        agreed = here === (await placeOf(other, name)) ? here : "";
        return agreed;
      },
      { timeout: 45_000 },
    )
    .not.toBe("");
  return agreed;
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
  // Picking a free teammate opened Free and folded Chat; turn back to it to read the log.
  const chatRow = chat.getByRole("button", { name: /^Chat/ });
  if ((await chatRow.getAttribute("aria-expanded")) === "false") await chatRow.click();
  await expect(chat).toContainText("Started");

  await reloaded.reload();
  await expect(reloaded.getByRole("status")).toHaveText(/working/);

  // A fresh start would put everyone at their desks; the same office shows what the open window shows.
  expect(await agreedPlace(reloaded, open, who ?? "")).not.toBe("At the desk");
  await expect(chat).toContainText("Started");
});

test("Two tabs: both show the same day, and you walk in both when you click in one", async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await openOffice(first);
  await openOffice(second);

  await agreedPlace(first, second, "Rosa");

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
