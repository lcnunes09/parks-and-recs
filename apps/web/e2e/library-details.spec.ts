import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

/** The library cards sit in the window, and the pop-up fits it with its Close button in reach, on desktop and phone. */
for (const size of [
  { name: "desktop", width: 1280, height: 720 },
  { name: "short desktop window", width: 1280, height: 420 },
  { name: "phone", width: 390, height: 700 },
]) {
  test(`The agent library cards and pop-up fit a ${size.name} window`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${office.address}#key=${office.key}`);
    await expect(page.getByRole("status")).toBeVisible();
    await page.getByRole("tab", { name: "Board" }).click();
    await page.getByRole("button", { name: "Details", exact: true }).click();

    const openers = page.getByRole("button", { name: /^Details for / });
    await expect(openers.first()).toBeVisible();
    // Every card is inside the window's width: none piles up at the corner or runs off the left edge.
    for (const card of await page.locator(".library-card").all()) {
      const box = await card.boundingBox();
      if (box === null) throw new Error("A card has no box");
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    }

    await openers.first().click();
    const popup = page.getByRole("dialog");
    await expect(popup).toBeVisible();
    const box = await popup.boundingBox();
    if (box === null) throw new Error("The pop-up has no box");
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);

    const close = popup.getByRole("button", { name: "Close", exact: true });
    await expect(close).toBeVisible();
    const closeBox = await close.boundingBox();
    if (closeBox === null) throw new Error("Close has no box");
    expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(size.height);
    await close.click();
    await expect(popup).toBeHidden();
  });
}

/** The editor keeps Save in reach and shows a refusal beside its field; a new agent then appears on its own card. */
for (const size of [
  { name: "desktop", width: 1280, height: 720 },
  { name: "phone", width: 390, height: 700 },
]) {
  test(`The agent editor keeps Save in reach and shows refusals on a ${size.name} window`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${office.address}#key=${office.key}`);
    await expect(page.getByRole("status")).toBeVisible();
    await page.getByRole("tab", { name: "Board" }).click();
    await page.getByRole("button", { name: "Details", exact: true }).click();
    await page.getByRole("button", { name: "New agent" }).click();

    const popup = page.getByRole("dialog");
    await popup.getByLabel("Name").fill(`Docs helper ${size.name}`);
    await popup.getByLabel("Short line").fill("x".repeat(100));
    await popup.getByLabel("Description").fill("Writes the docs.");
    await popup.getByLabel("Rules").fill("## Role\nYou write docs.");
    const save = popup.getByRole("button", { name: /^Save/ });
    await expect(save).toBeVisible();
    const box = await save.boundingBox();
    if (box === null) throw new Error("Save has no box");
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    await save.click();
    await expect(popup.getByRole("alert")).toContainText("Too long");
    await expect(save).toBeVisible();

    await popup.getByLabel("Short line").fill("Writes and fixes docs.");
    await expect(popup.getByRole("alert")).toHaveCount(0);
    await save.click();
    // The new agent opens read-only with its mark, and its card is on the page.
    await expect(popup.getByText(/Edited by you/)).toBeVisible();
    await popup.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByText(`Docs helper ${size.name}`).first()).toBeVisible();
  });
}

/** Edit a shipped agent, then read its versions, compare the old words and restore them, on desktop and phone. */
for (const size of [
  { name: "desktop", width: 1280, height: 720 },
  { name: "phone", width: 390, height: 700 },
]) {
  test(`The agent history compares and restores a version on a ${size.name} window`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${office.address}#key=${office.key}`);
    await expect(page.getByRole("status")).toBeVisible();
    await page.getByRole("tab", { name: "Board" }).click();
    await page.getByRole("button", { name: "Details", exact: true }).click();
    await page
      .getByRole("button", { name: /^Details for / })
      .last()
      .click();

    const popup = page.getByRole("dialog");
    await popup.getByRole("button", { name: "Edit" }).click();
    const short = popup.getByLabel("Short line");
    const original = await short.inputValue();
    await popup.getByLabel("Description").fill("Changed words for the history test.");
    await popup.getByRole("button", { name: /^Save as version/ }).click();
    await expect(popup.getByText(/v\d+ · Edited by you/)).toBeVisible();

    await popup.getByRole("button", { name: "History" }).click();
    await expect(popup.getByText("History · the latest 20 versions are kept")).toBeVisible();
    await expect(popup.getByText("Current")).toBeVisible();
    // The oldest entry is the shipped version 1. Compare it first: the foot stays inside the window.
    const oldest = popup.getByRole("listitem").last();
    await oldest.getByRole("button", { name: "Compare" }).click();
    await expect(popup.getByText(/^Version 1 compared with the current version$/)).toBeVisible();
    const closeAtFoot = popup.locator(".agent-history-foot").getByRole("button", { name: "Close" });
    const foot = await closeAtFoot.boundingBox();
    if (foot === null) throw new Error("Close has no box");
    expect(foot.y + foot.height).toBeLessThanOrEqual(size.height);
    const restore = oldest.getByRole("button", { name: "Restore" });
    await expect(restore).toBeVisible();
    const box = await restore.boundingBox();
    if (box === null) throw new Error("Restore has no box");
    expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    await restore.click();
    // History stays open, with a new top row and the banner.
    await expect(
      popup.getByText(
        /Saved as version \d+ with version 1's words\. Threads that start from now on will read it\./,
      ),
    ).toBeVisible();
    await expect(popup.getByText("Restored from v1").first()).toBeVisible();
    expect(original.length).toBeGreaterThan(0);
  });
}

/** The projects the office has heard from can be added as "Recommended for" when making a new agent. */
test("A new agent can recommend the projects the office has heard from", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  await office.post("prompt_received", "builder", { sessionId: "rec-1", project: "next-game" });
  await office.post("prompt_received", "reviewer", { sessionId: "rec-2", project: "hub" });
  await page.getByRole("tab", { name: "Board" }).click();
  await page.getByRole("button", { name: "Details", exact: true }).click();
  await page.getByRole("button", { name: "New agent" }).click();
  const add = page.getByRole("dialog").getByLabel("Add a project");
  await expect(add).toBeVisible();
  await expect(add.locator("option")).toContainText(["+ Add a project", "hub", "next-game"]);
});

/** An office with no relay and no computer key shares nothing: the strip says the address needs sharing. */
test("Details says the library address needs sharing when nothing is shared", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  await page.getByRole("tab", { name: "Board" }).click();
  await page.getByRole("button", { name: "Details", exact: true }).click();
  await expect(page.getByText("The library address needs sharing")).toBeVisible();
});
