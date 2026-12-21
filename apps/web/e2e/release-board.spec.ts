import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Rosa's release board and the Releases table in the Control tower (rosa-releases-any-project), in the real page.
 * Like the card's test, only the release part is stood in for: the first picture gets projects, a held release and a
 * history added, and nothing here can publish anything.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 90_000 });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const SHA = "4f2a9c1".padEnd(40, "0");
const entry = (change: Record<string, unknown>) => ({
  id: "r1",
  repo: "lcnunes09/parks-and-recs",
  version: "v0.17.0",
  sha: SHA,
  notes: "## New\n- A thing",
  state: "ready",
  checks: [
    { id: "connected", ok: true, reason: "Rosa's access and the main-line rule are in place." },
    { id: "main-green", ok: true, reason: "The main line passes its required checks." },
  ],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});
const RELEASES = {
  open: [entry({})],
  held: [entry({ id: "r2", repo: "lcnunes09/lakeshore-app", version: "v0.3.2", state: "held" })],
  done: [],
  history: [
    {
      at: Date.parse("2026-12-12T17:20:00"),
      action: "publish",
      repo: "lcnunes09/parks-and-recs",
      version: "v0.16.1",
      approval: "card",
      result: "published",
      link: "https://github.com/lcnunes09/parks-and-recs/releases/tag/v0.16.1",
    },
    {
      at: Date.parse("2026-12-04T09:05:00"),
      action: "publish",
      repo: "lcnunes09/lakeshore-app",
      version: "v0.3.1",
      approval: "thread",
      result: "published",
      link: "https://github.com/lcnunes09/lakeshore-app/releases/tag/v0.3.1",
    },
  ],
  // The office sends each project's latest release; History then leaves it out.
  latest: {
    "lcnunes09/parks-and-recs": {
      version: "v0.16.1",
      at: Date.parse("2026-12-12T17:20:00"),
      link: "https://github.com/lcnunes09/parks-and-recs/releases/tag/v0.16.1",
    },
  },
  projects: ["lcnunes09/parks-and-recs", "lcnunes09/lakeshore-app"],
};

async function openOffice(page: Page, releases: Record<string, unknown>) {
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      server.send(String(message));
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot") {
        parsed.releases = releases;
        ws.send(JSON.stringify(parsed));
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
}

async function openTower(page: Page, releases: Record<string, unknown>) {
  await openOffice(page, releases);
  await page.getByRole("tab", { name: /^(Control tower|Tower)$/ }).click();
}

for (const [name, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport });

    test("Rosa's cork board in the room names what waits and opens the release board", async ({ page }) => {
      // On a phone the team panel covers the room; the tower and the Needs you row open the board there.
      test.skip(name === "phone", "the room is behind the team panel on a phone");
      await openOffice(page, RELEASES);
      const label = page.getByRole("button", { name: "Release board · 1 waiting" });
      await expect(label).toBeVisible({ timeout: 45_000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${SHOTS}/${name}-release-cork-board.png` });
      await label.click();
      await expect(page.getByRole("dialog", { name: "Release board" })).toBeVisible();
    });

    test("the tower lists each project Rosa may release, and the board opens from it", async ({ page }) => {
      await openTower(page, RELEASES);
      const table = page.getByRole("region", { name: "Releases" });
      await expect(table).toContainText("parks-and-recs");
      await expect(table).toContainText("lakeshore-app");
      await expect(table).toContainText("v0.16.1");
      await expect(table).toContainText("v0.3.2 held");
      await table.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${SHOTS}/${name}-release-tower.png` });
      await table.getByRole("button", { name: "Open the release board" }).click();
      const board = page.getByRole("dialog", { name: "Release board" });
      await expect(board.getByRole("region", { name: "Now" })).toContainText("v0.17.0");
      await expect(board.getByRole("region", { name: "Latest release" })).toContainText("v0.16.1");
      await expect(board.getByRole("region", { name: "Held" })).toContainText("v0.3.2");
      await expect(board.getByRole("region", { name: "History" })).toContainText("Your request in a thread");
      await page.screenshot({ path: `${SHOTS}/${name}-release-board.png` });
      await board.getByRole("button", { name: "Review release" }).click();
      await expect(page.getByRole("dialog", { name: "Release v0.17.0" })).toBeVisible();
    });
  });
}
