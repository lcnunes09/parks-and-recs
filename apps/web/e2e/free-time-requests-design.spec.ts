import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for Local fun requests, the diary and the paused chat line (local-free-time-choices, section 37 of
 * the approved drawing). The office's own snapshot is patched with sample requests, wants and a diary, so every
 * state can be drawn without a model: open, answered, counted, the agent card with its diary and confirm, and the
 * paused line. It takes the same screenshots on every run, light and dark, desktop and phone, so a reviewer can put
 * them next to the drawing. It checks that the pieces are there, that nothing pushes sideways, and that phone buttons
 * are tall enough; how it looks is a human call against the drawing.
 */
const SHOTS = "design-shots";
test.describe.configure({ timeout: 120_000 });

const office = new TestOffice();

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const VIEWS = [
  { name: "desktop", width: 1440, height: 900, phone: false },
  { name: "phone", width: 390, height: 1500, phone: true },
] as const;
const SCHEMES = ["light", "dark"] as const;

const HOUR = 3_600_000;
const NOW = Date.now();
const DAY_START = new Date(NOW).setHours(0, 0, 0, 0);
/** Keeps answered sample requests on today's date even right after midnight. */
const sameDayAgo = (hours: number) => Math.max(DAY_START + 60_000, NOW - hours * HOUR);
const asked = (
  id: string,
  agent: string,
  text: string,
  hours: number,
  over: Record<string, unknown> = {},
) => ({
  id,
  agent,
  text,
  state: "open",
  at: NOW - hours * HOUR,
  openedAt: NOW - hours * HOUR,
  ...over,
});
const REQUESTS = [
  asked("r1", "builder", "Could someone teach me to juggle?", 2),
  asked("r2", "qa-tester", "A visit to the real lake on Sunday?", 3),
  asked("r3", "reviewer", "May I borrow the big whiteboard on Friday?", 5, {
    state: "accepted",
    answeredAt: sameDayAgo(1),
  }),
  asked("r4", "release-keeper", "Can we get a ping-pong table?", 6, {
    state: "snoozed",
    answeredAt: sameDayAgo(2),
  }),
];
const WANTS = [
  { agent: "builder", text: "A walk by the lake", at: NOW - 5 * 60_000 },
  { agent: "builder", text: "Someone to read with", at: NOW - 40 * 60_000 },
];
const DIARY = [
  { agent: "builder", label: "Coffee with a view", count: 3, lastAt: NOW - 10 * 60_000, favourite: true },
  {
    agent: "builder",
    label: "Counting the ceiling tiles",
    count: 1,
    lastAt: NOW - 90 * 60_000,
    favourite: false,
  },
];

interface Patch {
  readonly counting?: boolean;
  readonly diary?: boolean;
  readonly paused?: boolean;
  /** Free-time choices off: the count switch is greyed. */
  readonly choicesOff?: boolean;
}

/** Draws the office with sample free-time facts: the real snapshot, with these parts replaced. */
async function open(page: Page, patch: Patch = {}) {
  const freeTime = {
    log: [],
    notShownToday: 0,
    requests: REQUESTS,
    wants: WANTS,
    diary: patch.diary === false ? [] : DIARY,
    ...(patch.paused === true ? { chatPausedUntil: NOW + HOUR } : {}),
  };
  const localFun = {
    on: true,
    mode: "backup",
    choices: patch.choicesOff !== true,
    countRequests: patch.counting === true,
    chip: "ready",
    today: 3,
    cap: 300,
    model: "qwen3:14b",
    checkedAt: NOW - 60_000,
  };
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      server.send(String(message));
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot") ws.send(JSON.stringify({ ...parsed, freeTime, localFun }));
      else if (parsed.type === "free_time") ws.send(JSON.stringify({ ...parsed, freeTime }));
      else if (parsed.type === "local_fun") ws.send(JSON.stringify({ ...parsed, localFun }));
      else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status").first()).toBeVisible();
}

/** Leo (the Builder) gets a thread, so his row exists, and his card is opened as the owner would. */
async function openLeo(page: Page) {
  await office.post("prompt_received", "builder", {
    sessionId: "requests-design",
    sessionName: "Builder: A thread for the card",
  });
  // On a phone the name carries its project, and the working rows may start folded: wait for either, then open.
  const leo = page.getByRole("button", { name: /^Leo/ }).locator("visible=true").first();
  const folded = page.getByRole("button", { name: /more, folded/ });
  await expect(leo.or(folded).first()).toBeVisible();
  if (!(await leo.isVisible())) await folded.click();
  await leo.click();
  const card = page.getByRole("dialog", { name: "Leo" });
  await expect(card).toBeVisible();
  return card;
}

async function noSideways(page: Page, selector: string) {
  const overflow = await page
    .locator(selector)
    .first()
    .evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`requests, quiet and answered, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      const group = page.locator(".requests");
      await expect(group).toBeVisible();
      await expect(group.getByText("2 open")).toBeVisible();
      await expect(group.getByText("Request", { exact: true }).first()).toBeVisible();
      await expect(
        group.getByText("Accepting only records your answer. Nothing is done for you."),
      ).toHaveCount(1);
      await expect(group.getByText("Accepted. Only your answer was recorded.")).toBeVisible();
      await expect(group.getByText("Snoozed, back tomorrow.")).toBeVisible();
      // Not counted by default: the tab title carries no number.
      await expect(page).toHaveTitle(/^Parks & Recs/);
      if (view.phone) {
        for (const name of ["Accept Leo's request", "Decline Leo's request", "Snooze Leo's request"]) {
          const box = await group.getByRole("button", { name }).boundingBox();
          expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        }
      }
      await noSideways(page, ".requests");
      await group.scrollIntoViewIfNeeded();
      await group.screenshot({ path: `${SHOTS}/requests-quiet-${view.name}-${scheme}.png` });
    });

    test(`requests, counted in Needs you, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, { counting: true });
      const group = page.locator(".requests");
      await expect(group.getByText("2 waiting on you")).toBeVisible();
      await expect(page).toHaveTitle(/^\(2\) Parks & Recs/);
      await group.scrollIntoViewIfNeeded();
      await group.screenshot({ path: `${SHOTS}/requests-counted-${view.name}-${scheme}.png` });
    });

    test(`agent card with wants and diary, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      const card = await openLeo(page);
      await expect(card.getByText("A walk by the lake")).toBeVisible();
      await card.screenshot({ path: `${SHOTS}/agent-card-wants-${view.name}-${scheme}.png` });
      await card.getByRole("button", { name: "Open Leo's diary" }).click();
      await expect(card.getByRole("button", { name: "Close Leo's diary" })).toBeVisible();
      const diary = card.getByRole("region", { name: "Leo's diary" });
      await expect(diary.getByText("Coffee with a view")).toBeVisible();
      await expect(diary.getByText("3×")).toBeVisible();
      await expect(diary.getByRole("button", { name: "Close diary" })).toHaveCount(0);
      await card.screenshot({ path: `${SHOTS}/agent-card-diary-${view.name}-${scheme}.png` });
      await diary.getByRole("button", { name: "Clear diary" }).click();
      const ask = card.getByRole("alertdialog", { name: "Clear Leo's diary?" });
      await expect(ask).toBeVisible();
      await expect(ask.getByRole("button", { name: "Keep it" })).toBeFocused();
      if (view.phone) {
        for (const name of ["Keep it", "Yes, clear it"]) {
          const box = await ask.getByRole("button", { name }).boundingBox();
          expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
        }
      }
      await card.screenshot({ path: `${SHOTS}/agent-card-confirm-${view.name}-${scheme}.png` });
      await page.keyboard.press("Escape");
      await expect(ask).toHaveCount(0);
      await expect(card).toBeVisible(); // Escape closed the question, not the card
    });

    test(`empty diary, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, { diary: false });
      const card = await openLeo(page);
      await card.getByRole("button", { name: "Open Leo's diary" }).click();
      await expect(card.getByText("Nothing here yet.")).toBeVisible();
      await expect(card.getByRole("button", { name: "Clear diary" })).toBeDisabled();
      await card.screenshot({ path: `${SHOTS}/agent-card-empty-diary-${view.name}-${scheme}.png` });
    });

    test(`paused chat line and the count switch, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page, { paused: true });
      const words = "Agents are chatting less this hour. Chat is paused until the next hour.";
      const chat = page.getByRole("region", { name: "Office chat" });
      const unfold = chat.getByRole("button", { name: /Open it/ });
      if (await unfold.isVisible()) await unfold.click();
      await expect(chat.getByText(words)).toBeVisible();
      await chat.screenshot({ path: `${SHOTS}/chat-paused-${view.name}-${scheme}.png` });
      await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
      const card = page.getByRole("region", { name: "Local fun" });
      const counting = card.getByRole("switch", { name: "Count requests in Needs you" });
      await expect(counting).toBeVisible();
      await expect(counting).toHaveAttribute("aria-checked", "false");
      await counting.scrollIntoViewIfNeeded();
      await card.screenshot({ path: `${SHOTS}/count-switch-${view.name}-${scheme}.png` });
    });
  }
}

test("count switch greyed while free time is off, light desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, { choicesOff: true });
  await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
  const card = page.getByRole("region", { name: "Local fun" });
  await expect(card.getByText("Needs free time on.")).toBeVisible();
  await card.getByText("Needs free time on.").scrollIntoViewIfNeeded();
  await card.screenshot({ path: `${SHOTS}/count-switch-greyed-desktop-light.png` });
});

test("short desktop window keeps the fixed line in view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 620 });
  await open(page);
  const fixed = page.getByText("Accepting only records your answer. Nothing is done for you.");
  await expect(fixed).toBeVisible();
  // "Visible" ignores clipping, so compare with the box of the scrolling panel itself.
  const body = await page.locator(".threads-body").boundingBox();
  const line = await fixed.boundingBox();
  expect((line?.y ?? 9999) + (line?.height ?? 0)).toBeLessThanOrEqual(
    (body?.y ?? 0) + (body?.height ?? 0) + 1,
  );
  await page.screenshot({ path: `${SHOTS}/requests-short-window-desktop-light.png` });
});
