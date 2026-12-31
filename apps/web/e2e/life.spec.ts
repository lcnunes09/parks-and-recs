import { expect, test } from "@playwright/test";
import { openYouCard, TestOffice } from "./office.ts";

/**
 * Office life in a real browser. The office runs life (from a fixed seed, starting at 10:00, see office.ts), so the
 * page only shows it. The agent's card says where the agent is, and your card says where you are, so the test
 * reads words, not 3D pixels.
 */
const office = new TestOffice();

// Agents rest at their desks for 30 to 90 seconds before they get up, so this test waits in real time.
test.describe.configure({ timeout: 240_000 });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test("you walk on a click but not on a drag; an agent called back to work ends at its desk; the page asks for nothing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  const canvas = page.locator(".room canvas");
  await expect(canvas).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(3_000);

  // From here on, office life must not make the page fetch anything: it only listens, and sends your walks.
  const sent: string[] = [];
  page.on("request", (request) => sent.push(request.url()));

  // Dragging is not walking. Drag and click on the open lawn (bottom-left of the lot, clear of desks,
  // wandering agents and name tags) so the click reaches WalkableFloor instead of selecting an agent
  // (which closes the You card and stops the click from reaching the floor).
  await openYouCard(page);
  const you = page.getByRole("dialog", { name: "You" });
  await expect(you).toContainText("At your desk");
  await page.mouse.move(520, 820);
  await page.mouse.down();
  await page.mouse.move(600, 840, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(1_500);
  await expect(you).toContainText("At your desk");

  // Click to walk: the office moves you in its next second.
  await page.mouse.click(520, 820);
  await expect(you).toContainText(/Walking|Out and about/, { timeout: 5_000 });
  await page.keyboard.press("Escape");

  // A free agent is up and about, or gets up after its rest (the office's day was already running)…
  const free = page.getByRole("region", { name: "Free" });
  await free.getByRole("button", { name: /free/ }).first().click();
  await free
    .getByRole("button", { name: /Builder/ })
    .first()
    .click();
  const card = page.getByRole("dialog", { name: "Leo" });
  await expect(card.getByRole("meter")).toHaveCount(5);
  await expect(card).not.toContainText("At the desk", { timeout: 150_000 });

  // …and the moment it starts working, its status shows at once and it walks back to its desk.
  await office.post("tool_started", "builder", { tool: "Edit", project: "website" });
  await expect(card).toContainText("Editing a file", { timeout: 5_000 });
  await expect(card).toContainText("At the desk", { timeout: 60_000 });

  expect(sent).toEqual([]);
});

test("No fun budget: free agents walk to a spot without a chat line; nobody says a written line", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.locator(".room canvas")).toBeVisible({ timeout: 20_000 });

  // Free agents walk to a spot, and the room shows it; Chat adds no "went to" line for it (slim-chat-lines).
  const chat = page.getByRole("region", { name: "Office chat" });

  // The office holds no written lines: without the fun budget nobody talks, so no conversation and no fun mark.
  await page.waitForTimeout(30_000);
  await expect(chat.getByRole("group", { name: /^at the / })).toHaveCount(0);
  await expect(chat).not.toContainText("fun tokens");
  await expect(chat).not.toContainText("went to");
  await page.screenshot({ path: "design-shots/desktop-life-log.png" });
});
