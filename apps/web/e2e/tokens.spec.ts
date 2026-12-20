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
  contest: {
    winner: "builder",
    tokensKnown: true,
    rows: [
      { agentId: "builder", minutes: 660, workingTurns: 63, days: 4, tokens: 4_800_000, percent: 56 },
      { agentId: "generalist", minutes: 420, workingTurns: 41, days: 5, tokens: 3_100_000, percent: 36 },
      { agentId: "reviewer", minutes: 95, workingTurns: 9, days: 2, tokens: 400_000, percent: 8 },
    ],
  },
  thoughts: [{ agentId: "builder", text: "Two projects and a green test run. Good day." }],
};

// Work tokens (show-work-tokens): what the office counted from the session logs. Sam and Leo worked today; Priya
// has not reported any.
const parts = (input: number, cacheWrite: number, cacheRead: number, output: number) => ({
  input,
  cacheWrite,
  cacheRead,
  output,
});
const work = {
  agents: {
    generalist: {
      today: 2_310_000,
      week: 9_800_000,
      models: [{ model: "claude-sonnet-5-5", today: 2_310_000 }],
      parts: parts(61_000, 190_000, 2_020_000, 39_000),
    },
    builder: {
      today: 1_234_000,
      week: 4_800_000,
      models: [
        { model: "claude-sonnet-5-5", today: 1_134_000 },
        { model: "claude-haiku-5-5", today: 100_000 },
      ],
      parts: parts(49_000, 111_000, 1_050_000, 24_000),
    },
  },
  // Threads using the most (thread-usage): the biggest first, one of them without a title.
  threads: [
    ["a", "Make the office one continuous place", "builder", 1_100_000_000, 40_000_000],
    ["b", "Show real token usage on each agent", "generalist", 91_000_000, 2_310_000],
    ["c", "Plan connecting ChatGPT and other tools", "reviewer", 70_200_000, 0],
    ["d", "Set Sonnet 5.5 default with approval for Opus", "builder", 65_200_000, 0],
    ["e", "Add a louder needs-you alert", "generalist", 49_700_000, 0],
    ["f", "Show tool-specific effects on agents", "builder", 40_600_000, 0],
    ["g", undefined, "reviewer", 9_000_000, 0],
  ].map(([sessionId, title, agentId, week, today]) => ({
    sessionId,
    ...(title === undefined ? {} : { title }),
    agentId,
    week,
    today,
  })),
  days: [6, 5, 4, 3, 2, 1, 0].map((offset) => ({ day: day(offset), work: 3_544_000 + offset * 210_000 })),
};

// The plan meter: a 5-hour reading from a few minutes ago, resetting in about two hours; no weekly figure yet.
const plan = {
  line: true,
  reading: {
    fiveHour: { usedPercent: 42, resetsAt: Math.floor(Date.now() / 1000) + 2 * 3600 },
    at: new Date(Date.now() - 3 * 60_000).toISOString(),
  },
};

test("Reading today: the Tokens tab shows the day's budgets, and the star's card its wallet and thought", async ({
  page,
}) => {
  await page.routeWebSocket(/\/live$/, (socket) => {
    socket.onMessage(() => {
      socket.send(JSON.stringify({ type: "snapshot", version: "dev", agents: [], team, budget, work, plan }));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  // Free starts folded; the ★ shows by the name in the open list.
  const free = page.getByRole("region", { name: "Free" });
  await free.getByRole("button", { name: /free/ }).first().click();
  await expect(free.getByRole("img", { name: "Agent of the Week" })).toBeVisible();

  await page.getByRole("tab", { name: "Tokens" }).click();
  await expect(page.getByText("12.4k / 30k")).toBeVisible();
  await expect(page.getByText("3.1k / 5k")).toBeVisible();
  const workTable = page.getByRole("region", { name: "Work tokens" });
  await expect(workTable.getByRole("row", { name: /Leo/ })).toContainText("1.2M");
  await expect(workTable.getByRole("row", { name: /Whole team/ })).toContainText("3.5M");
  const contest = page.getByRole("table", { name: "Last week's contest" });
  await expect(page.getByText("Leo got the ★ for last week.")).toBeVisible();
  await expect(contest.getByRole("row", { name: /Leo ★/ })).toContainText("11 h");
  await expect(contest.getByRole("row", { name: /Sam/ })).toContainText("36%");
  await contest.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/desktop-tokens-contest.png` });
  await expect(page.getByRole("meter", { name: "Plan: 5-hour limit" })).toBeVisible();
  await expect(page.getByText("Plan: weekly limit").locator("..")).toContainText("unknown");
  await expect(page.getByText("Plan: Weekly · Fable").locator("..")).toContainText(
    "Not reported by Claude Code yet",
  );
  await expect(page.getByRole("meter", { name: "Plan: 5-hour limit" }).locator("..")).toContainText(
    "From your terminal, as of",
  );
  await page.screenshot({ path: `${SHOTS}/desktop-tokens.png` });

  // Threads using the most: six rows, "Show all" for the seventh, Today narrows the list, a click opens the card.
  const threads = page.getByRole("region", { name: "Threads using the most" });
  const list = threads.getByRole("list", { name: "Threads using the most" });
  await expect(list.getByRole("listitem")).toHaveCount(6);
  await expect(list.getByRole("listitem").first()).toContainText("Make the office one continuous place");
  await expect(list.getByRole("listitem").first()).toContainText("1.1B · 77%");
  await threads.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/desktop-tokens-threads.png` });
  await threads.getByRole("button", { name: "Show all 7" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(7);
  await expect(list.getByRole("listitem").last()).toContainText("Untitled session");
  await threads.getByRole("button", { name: "Today" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(2);

  await page.getByRole("tab", { name: "Control tower" }).click();
  await expect(page.getByText("Plan meter: on (status line)")).toBeVisible();

  await page.getByRole("tab", { name: "Office" }).click();
  await free.getByRole("button", { name: /Leo/ }).click();
  const card = page.getByRole("dialog", { name: /Leo/ });
  await expect(card).toContainText("7.4k / 10k");
  await expect(card).toContainText("Two projects and a green test run. Good day.");
  await page.screenshot({ path: `${SHOTS}/desktop-thought.png` });
  const tokens = card.getByRole("region", { name: "Tokens" });
  await expect(tokens).toContainText("From the session log, counts only.");
  await tokens.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/desktop-card-tokens.png` });
});

test("No key: the Tokens tab says the fun budget is off", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await page.getByRole("tab", { name: "Tokens" }).click();
  await expect(page.getByText("The fun budget is off.")).toBeVisible();
});
