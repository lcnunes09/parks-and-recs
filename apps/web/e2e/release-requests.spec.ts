import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * A release asked for through the relay (release-requests), in the real page: the "Asked by" block on the Release
 * card, the held list on Rosa's board and the Requests line in the Control tower, in light and dark, on a desktop
 * and a phone. The real office serves everything but the release part, which is stood in for (a real release needs
 * a GitHub App). A press is caught here and never sent on, so nothing can be published.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

// Fixed relative times so the words ("Today", "Yesterday") are the same on every run.
const today = (h: number, m = 0) => {
  const t = new Date();
  t.setHours(h, m, 0, 0);
  return t.getTime();
};
const yesterday = (h: number, m = 0) => today(h, m) - 24 * 60 * 60 * 1_000;

const tick = (id: string, reason: string) => ({ id, ok: true, reason });
const CARD = {
  id: "r1",
  repo: "lcnunes09/parks-and-recs",
  version: "v0.17.0",
  sha: "4f2a9c1".padEnd(40, "0"),
  notes:
    "## New\n- Teammates join and leave the office when threads get busy ([#262](https://github.com/o/r/pull/262))",
  state: "ready",
  checks: [
    tick("connected", "Rosa's access and the main-line rule are in place."),
    tick("main-green", "The main line passes its required checks."),
  ],
  releaseWorkflows: [],
  immutableReleases: false,
  lastTag: "v0.16.0",
  suggested: true,
};
const ASKER = {
  thread: "7f3a91bc22",
  role: "release keeper",
  at: today(4, 41),
  pickedUpAt: today(10, 41),
  recognised: true,
  threadLink: "https://claude.ai/code/session_abc123",
  version: "v0.17.0",
};
const HELD = [
  {
    id: "a1",
    repo: "lcnunes09/parks-and-recs",
    version: "v0.17.0",
    thread: "7f3a91bc22",
    role: "release keeper",
    at: today(10, 41),
    reason: { code: "never-heard" },
    line: "Main is green and the notes are ready.",
  },
  {
    id: "a2",
    repo: "lcnunes09/parks-and-recs",
    thread: "c40e2b8811",
    role: "release keeper",
    at: today(8, 5),
    reason: { code: "role-differs", reported: "builder" },
  },
  {
    id: "a3",
    repo: "lcnunes09/lakeshore-app",
    version: "v0.16.2",
    thread: "19dd701234",
    role: "release keeper",
    at: yesterday(16, 30),
    reason: { code: "project-differs" },
  },
];
const HISTORY = [
  {
    at: today(9, 0),
    action: "request",
    repo: "lcnunes09/parks-and-recs",
    version: "v0.16.2",
    result: "expired",
    askedAt: yesterday(9, 12),
  },
  {
    at: today(7, 30),
    action: "request",
    repo: "lcnunes09/parks-and-recs",
    result: "dismissed",
    reason: "claimed Release keeper · thread 7f3a91",
    askedAt: today(7, 20),
  },
  {
    at: Date.parse("2026-12-12T17:20:00"),
    action: "publish",
    repo: "lcnunes09/parks-and-recs",
    version: "v0.16.1",
    approval: "card",
    result: "published",
    link: "https://github.com/lcnunes09/parks-and-recs/releases/tag/v0.16.1",
  },
];

async function open(page: Page, releases: Record<string, unknown>) {
  const presses: Record<string, unknown>[] = [];
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      const text = String(message);
      if (text.includes('"type":"release"')) presses.push(JSON.parse(text) as Record<string, unknown>);
      else server.send(text);
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot") {
        parsed.releases = {
          held: [],
          done: [],
          history: [],
          projects: ["lcnunes09/parks-and-recs", "lcnunes09/lakeshore-app"],
          asked: [],
          askedDropped: 0,
          refusedToday: 0,
          ...releases,
        };
        ws.send(JSON.stringify(parsed));
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  return presses;
}

const BANNED = /verified|trusted|authenticated|unauthori[sz]ed|suspicious|blocked|rejected|attacker/i;

for (const [device, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({ viewport, colorScheme: scheme });
      const shot = (page: Page, name: string) =>
        page.screenshot({ path: `${SHOTS}/${device}-${scheme}-${name}.png` });

      test("the card says who asked, in the quiet look, and the column row says it too", async ({ page }) => {
        await open(page, {
          open: [{ ...CARD, askedBy: { ...ASKER, line: "Main is green and the notes are ready." } }],
        });
        await expect(page.getByText(/^Asked by Rosa · /)).toBeVisible({ timeout: 45_000 });
        await shot(page, "request-column-row");
        await page
          .getByRole("button", { name: /^Review/ })
          .first()
          .click();
        const block = page.getByRole("region", { name: "Asked by" });
        await expect(block).toContainText("Rosa · Release keeper");
        await expect(block).toContainText("Asked for v0.17.0 · Waited 6 h for your computer");
        await expect(block).toContainText("Said by the thread (not checked)");
        await expect(block.getByRole("link", { name: "Thread" })).toHaveAttribute(
          "href",
          /claude\.ai\/code\/session_/,
        );
        expect(await block.textContent()).not.toMatch(BANNED);
        await page.waitForTimeout(400);
        await shot(page, "request-card-known");
      });

      test("a card opened anyway is dashed, named as not recognised, and has no thread link", async ({
        page,
      }) => {
        await open(page, {
          open: [{ ...CARD, askedBy: { ...ASKER, recognised: false, threadLink: undefined } }],
        });
        await page
          .getByRole("button", { name: /^Review/ })
          .first()
          .click();
        const block = page.getByRole("region", { name: "Asked by" });
        await expect(block).toContainText("A thread that says it is the Release keeper");
        await expect(block).toContainText("Not recognised");
        await expect(block.getByRole("link")).toHaveCount(0);
        await page.waitForTimeout(400);
        await shot(page, "request-card-not-recognised");
      });

      test("a stopped card keeps the block", async ({ page }) => {
        await open(page, {
          open: [
            {
              ...CARD,
              state: "stopped",
              reason: "The main line's checks are failing.",
              checks: [{ id: "main-green", ok: false, reason: "The main line's checks are failing." }],
              askedBy: ASKER,
            },
          ],
        });
        await page
          .getByRole("button", { name: /^Review/ })
          .first()
          .click();
        await expect(page.getByRole("region", { name: "Asked by" })).toContainText("Rosa · Release keeper");
        await shot(page, "request-card-stopped");
      });

      test("the held list lives on Rosa's board, presses send once with no question, and the tower counts", async ({
        page,
      }) => {
        const presses = await open(page, {
          open: [CARD],
          asked: HELD,
          askedDropped: 2,
          refusedToday: 3,
          history: HISTORY,
        });
        await page.getByRole("tab", { name: /^(Control tower|Tower)$/ }).click();
        const table = page.getByRole("region", { name: "Releases" });
        await expect(table).toContainText("Requests · 3 held · 3 refused today");
        await table.scrollIntoViewIfNeeded();
        await shot(page, "request-tower");
        await table.getByRole("button", { name: "Open the release board" }).click();
        const board = page.getByRole("dialog", { name: "Release board" });
        await expect(board).toContainText("1 waiting for you · 3 held");
        const group = board.getByRole("region", { name: "Unknown thread asked for a release" });
        await expect(group.getByRole("listitem")).toHaveCount(3);
        await expect(group).toContainText("Your office has never heard from a thread with this id.");
        await expect(group).toContainText("This thread reported as Builder, not Release keeper.");
        await expect(group).toContainText("This thread reported in another project.");
        await expect(board.getByRole("region", { name: "History" })).toContainText("Request expired");
        expect(await board.textContent()).not.toMatch(BANNED);
        await page.waitForTimeout(400);
        await shot(page, "request-board");
        await group.getByRole("button", { name: "Look at the card" }).first().click();
        await expect(group).toContainText("Card opened. It waits in Needs you.");
        await group.getByRole("button", { name: "Dismiss" }).first().click();
        await expect(group).toContainText("Dismissed. The thread was told it was not accepted.");
        await expect.poll(() => presses.length).toBe(2);
        expect(presses[0]).toEqual({ type: "release", action: "open-anyway", id: "a1" });
        expect(presses[1]).toEqual({ type: "release", action: "dismiss", id: "a2" });
        await shot(page, "request-board-answered");
      });

      test("many held requests show five, then more on request", async ({ page }) => {
        const many = Array.from({ length: 14 }, (_, i) => ({
          ...HELD[0],
          id: `m${String(i)}`,
          thread: `3a0c1${String(i).padStart(2, "0")}9`,
          line: undefined,
        }));
        await open(page, { open: [], asked: many, askedDropped: 2 });
        await page.getByRole("tab", { name: /^(Control tower|Tower)$/ }).click();
        await page.getByRole("button", { name: "Open the release board" }).click();
        const board = page.getByRole("dialog", { name: "Release board" });
        await expect(board.getByRole("button", { name: "Look at the card" })).toHaveCount(5);
        await expect(board.getByRole("button", { name: "Show 9 more" })).toBeVisible();
        await shot(page, "request-board-many");
      });
    });
  }
}

test("nothing held, nothing drawn", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, { open: [CARD] });
  await page.getByRole("tab", { name: /^(Control tower|Tower)$/ }).click();
  await page.getByRole("button", { name: "Open the release board" }).click();
  const board = page.getByRole("dialog", { name: "Release board" });
  await expect(board).toBeVisible();
  await expect(board.getByText(/Unknown thread asked for a release/)).toHaveCount(0);
  await expect(page.getByText(/^Requests ·/)).toHaveCount(0);
});
