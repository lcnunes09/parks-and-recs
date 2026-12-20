import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Rosa's Release card (rosa-releases-any-project), in the real page. The real office serves the page and everything
 * else; only the release part is stood in for, because a real release needs a GitHub App. The page's window to the
 * office is tapped: the first picture gets a ready release added, and a press on the card is caught here instead of
 * being sent on, so nothing can ever be published by this test.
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
const tick = (id: string, reason: string) => ({ id, ok: true, reason });
const READY = {
  id: "r1",
  repo: "lcnunes09/parks-and-recs",
  version: "v0.16.0",
  sha: SHA,
  notes:
    "## New\n- Teammates join and leave the office when threads get busy ([#262](https://github.com/o/r/pull/262))\n- Needs you now names the thread and the kind of ask ([#250](https://github.com/o/r/pull/250))\n\n## Fixed\n- The relay no longer reads more than it needs each day ([#256](https://github.com/o/r/pull/256))",
  state: "ready",
  checks: [
    tick("connected", "Rosa's access and the main-line rule are in place."),
    tick("main-green", "The main line passes its required checks."),
    tick("blockers", "Nothing is waiting to go in first."),
    tick("new-changes", "There are changes since the last release."),
    tick("new-version", "The version is new."),
    tick("notes", "The notes are ready."),
  ],
  releaseWorkflows: ["Release package"],
  immutableReleases: false,
  lastTag: "v0.15.0",
  suggested: true,
};

async function openWithRelease(page: Page, entry: Record<string, unknown>) {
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
        parsed.releases = { open: [entry], held: [], done: [], history: [] };
        ws.send(JSON.stringify(parsed));
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  await page
    .getByRole("button", { name: /^Review/ })
    .first()
    .click();
  return presses;
}

/** Contrast ratio (WCAG) of every note box's words on its own background, read from the real page. */
async function boxContrasts(page: Page): Promise<number[]> {
  return page.evaluate(() => {
    const channels = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const luminance = ([r = 0, g = 0, b = 0]: number[]): number => {
      const lin = (v: number) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    return [...document.querySelectorAll(".release-card .release-box")].map((box) => {
      const style = getComputedStyle(box);
      const a = luminance(channels(style.color));
      const b = luminance(channels(style.backgroundColor));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
  });
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });

    test("every note box on the card is readable", async ({ page }) => {
      await openWithRelease(page, READY);
      await expect(page.getByRole("dialog", { name: "Release v0.16.0" })).toBeVisible();
      const ratios = await boxContrasts(page);
      expect(ratios.length).toBeGreaterThanOrEqual(2);
      for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    test("a press shows progress, dims the card and keeps the buttons off until the answer", async ({
      page,
    }) => {
      const presses = await openWithRelease(page, READY);
      const card = page.getByRole("dialog", { name: "Release v0.16.0" });
      await card.getByRole("button", { name: "Release v0.16.0" }).click();
      await expect(card.getByRole("button", { name: /Publishing/ })).toBeDisabled();
      await expect(card.getByRole("button", { name: "Not now" })).toBeDisabled();
      await expect(card.getByRole("status")).toContainText("Publishing the release on GitHub");
      await expect(card).toHaveAttribute("aria-busy", "true");
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${SHOTS}/${scheme}-release-busy.png` });
      // Another press while it works is not sent.
      await card.getByRole("button", { name: /Publishing/ }).click({ force: true });
      await page.waitForTimeout(300);
      expect(presses).toHaveLength(1);
    });
  });
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("a ready release opens as a card, and Release sends your press", async ({ page }) => {
    const presses = await openWithRelease(page, READY);
    const card = page.getByRole("dialog", { name: "Release v0.16.0" });
    await expect(card).toContainText("Suggested by Rosa");
    await expect(card).toContainText("Publishing will start these in the project");
    await expect(card).toContainText("no merging, no code, no branches");
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/desktop-release-card.png` });
    await card.getByRole("button", { name: "Edit notes or version" }).click();
    await page.screenshot({ path: `${SHOTS}/desktop-release-editing.png` });
    await card.getByRole("button", { name: "Back to the card" }).click();
    await card.getByRole("button", { name: "Release v0.16.0" }).click();
    await expect.poll(() => presses.length).toBe(1);
    expect(presses[0]).toEqual({ type: "release", action: "release", id: "r1" });
  });

  test("a stopped release names the check and offers Check again", async ({ page }) => {
    await openWithRelease(page, {
      ...READY,
      state: "stopped",
      reason: "The main line's checks are failing; a release on a red line could ship a broken version.",
      checks: [
        { id: "main-green", ok: false, reason: "The main line's checks are failing." },
        tick("notes", "The notes are ready."),
      ],
      link: "https://github.com/o/r/releases/tag/untagged-1",
    });
    const card = page.getByRole("dialog", { name: "Release v0.16.0 · stopped" });
    await expect(card).toContainText("Rosa published nothing");
    await expect(card.getByRole("button", { name: /^Release v/ })).toHaveCount(0);
    await page.screenshot({ path: `${SHOTS}/desktop-release-stopped.png` });
  });

  test("a project that is not connected lists the missing step", async ({ page }) => {
    await openWithRelease(page, {
      ...READY,
      repo: "lcnunes09/lakeshore-app",
      state: "stopped",
      reason: "Set a rule on the main line that needs a pull request.",
      checks: [
        { id: "connected", ok: false, reason: "Set a rule on the main line that needs a pull request." },
      ],
    });
    const card = page.getByRole("dialog", { name: "Release v0.16.0 · not connected" });
    await expect(card).toContainText("Rosa cannot release in lakeshore-app yet");
    await page.screenshot({ path: `${SHOTS}/desktop-release-not-connected.png` });
  });
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`phone, ${scheme} theme`, () => {
    test.use({ viewport: { width: 390, height: 844 }, colorScheme: scheme });

    test("a press on a stopped card shows Checking… and stays readable", async ({ page }) => {
      await openWithRelease(page, {
        ...READY,
        state: "stopped",
        reason: "The main line's checks are running.",
        checks: [{ id: "main-green", ok: false, reason: "The main line's checks are running." }],
      });
      const card = page.getByRole("dialog", { name: "Release v0.16.0 · stopped" });
      await card.getByRole("button", { name: "Check again" }).click();
      await expect(card.getByRole("button", { name: /Checking/ })).toBeDisabled();
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${SHOTS}/phone-${scheme}-release-busy.png` });
    });
  });
}

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the card is a sheet from the bottom", async ({ page }) => {
    await openWithRelease(page, READY);
    const card = page.getByRole("dialog", { name: "Release v0.16.0" });
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(385);
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeGreaterThanOrEqual(840);
    await page.screenshot({ path: `${SHOTS}/phone-release-card.png` });
  });
});
