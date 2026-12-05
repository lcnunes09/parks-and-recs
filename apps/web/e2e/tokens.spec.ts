import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The Tokens tab. A real office serves the page; its live window is stood in for here, so the tab can show a
 * day's spending without a fun key or any model call (browser tests never reach the internet).
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 90_000 });
test.use({ viewport: { width: 1440, height: 900 } });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const team = [
  ["generalist", "Sam", "Generalist", 0],
  ["builder", "Leo", "Builder", 3],
  ["reviewer", "Priya", "Reviewer", 4],
].map(([agentId, name, title, seat]) => ({
  agentId,
  name,
  title,
  kind: "claude-code-subagent",
  desk: [],
  seat,
}));
const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() - offset);
  return `${String(date.getFullYear())}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const budget = {
  on: true,
  today: {
    fun: 12_400,
    funTotal: 30_000,
    growth: 3_100,
    growthTotal: 5_000,
    bonus: 800,
    bonusTotal: 2_000,
    month: 41_000,
  },
  days: [6, 5, 4, 3, 2, 1, 0].map((offset) => ({
    day: day(offset),
    fun: 9_000 + offset * 300,
    growth: 2_800,
    bonus: offset < 2 ? 400 : 0,
  })),
  agents: [{ agentId: "builder", fun: 7_400, bonus: 800 }],
  star: "builder",
  thoughts: [{ agentId: "builder", text: "Two projects and a green test run. Good day." }],
};

test("Reading today: the Tokens tab shows the day's budgets, and the star's card its wallet and thought", async ({
  page,
}) => {
  await page.routeWebSocket(/\/live$/, (socket) => {
    socket.onMessage(() => {
      socket.send(JSON.stringify({ type: "snapshot", version: "dev", agents: [], team, budget }));
    });
  });
  await page.goto(`${office.address}?life-seed=1&life-time=10:00#key=${office.key}`);
  await expect(
    page.getByRole("navigation", { name: "Team" }).getByRole("img", { name: "Agent of the Week" }),
  ).toBeVisible();

  await page.getByRole("tab", { name: "Tokens" }).click();
  await expect(page.getByText("12.4k / 30k")).toBeVisible();
  await expect(page.getByText("3.1k / 5k")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/desktop-tokens.png` });

  await page.getByRole("tab", { name: "Office" }).click();
  await page.getByRole("navigation", { name: "Team" }).getByRole("button", { name: /Leo/ }).click();
  const card = page.getByRole("dialog", { name: /Leo/ });
  await expect(card).toContainText("7.4k / 10k");
  await expect(card).toContainText("Two projects and a green test run. Good day.");
  await page.screenshot({ path: `${SHOTS}/desktop-thought.png` });
});

test("No key: the Tokens tab says the fun budget is off", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await page.getByRole("tab", { name: "Tokens" }).click();
  await expect(page.getByText("The fun budget is off.")).toBeVisible();
});
