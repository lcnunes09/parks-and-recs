import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for a release row that finishes when its release is published (finish-release-row-when-published).
 * The real office serves the page and records the thread's notes; only the publish is stood in for, because a real
 * release needs a GitHub App. The page's window to the office is tapped: the feature carrying the thread's row gets
 * the publish the office's own record would add, so nothing can ever be published by this test.
 *
 * It takes the same screenshots on every run (light and dark, desktop and phone) so a reviewer can look at the
 * "Published v0.17.0" line. It checks the line, the quiet (no count, no lantern) and the links; how it looks is a
 * human call.
 */
const office = new TestOffice();
const SHOTS = "design-shots";
const RELEASE = "https://github.com/lcnunes09/parks-and-recs/releases/tag/v0.17.0";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  // The release keeper's thread, as in the real case: one row at the Ship step called "Next release".
  const rosa = {
    sessionId: "rosa-ship",
    project: "parks-and-recs",
    workKind: "release",
    feature: "next-release",
    sessionName: "Release keeper: Next release",
    runsIn: "cloud",
  };
  await office.post("prompt_received", "release-keeper", rosa);
  await office.post("session_finished", "release-keeper", rosa);
});

test.afterAll(async () => {
  await office.remove();
});

/** Adds the publish the office's own record would add to the feature that carries the release keeper's row. */
async function openWithPublish(page: Page): Promise<void> {
  const publishedAt = Date.now() - 60_000;
  const finish = (features: unknown): unknown =>
    Array.isArray(features)
      ? features.map((feature: Record<string, unknown>) =>
          feature.name === "next-release"
            ? {
                ...feature,
                published: { version: "v0.17.0", at: publishedAt, link: RELEASE },
                steps: (feature.steps as Record<string, unknown>[]).map((step) =>
                  step.stage === "ship" ? { ...step, done: true } : step,
                ),
              }
            : feature,
        )
      : features;
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      server.send(String(message));
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot" || parsed.type === "features") {
        ws.send(JSON.stringify({ ...parsed, features: finish(parsed.features) }));
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

const VIEWS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;
const SCHEMES = ["light", "dark"] as const;

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`the finished release row, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await openWithPublish(page);

      // Quiet: nothing waits on the owner, the tab carries no count, and the column keeps one quiet Archive link.
      await expect(page).not.toHaveTitle(/^\(\d+\) /);
      const link = page.getByRole("button", { name: /^Archive, 1 item/ });
      await expect(link).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/release-row-${view.name}-${scheme}-column.png` });

      await link.click();
      const archive = page.getByRole("region", { name: "Archive", exact: true });
      await expect(archive).toContainText("Next release");
      await expect(archive).toContainText("Published v0.17.0");
      await expect(archive).toContainText("Archived");
      await expect(archive.getByRole("link", { name: "Release", exact: true })).toHaveAttribute(
        "href",
        RELEASE,
      );
      // Rows only read: no Approve, Allow, Clear or Dismiss.
      await expect(archive.getByRole("button", { name: /approve|allow|clear|dismiss/i })).toHaveCount(0);
      await page.screenshot({ path: `${SHOTS}/release-row-${view.name}-${scheme}-archive.png` });

      // The reason filter has its own choice.
      await archive.getByRole("button", { name: "Release published" }).click();
      await expect(archive).toContainText("Published v0.17.0");
      await page.screenshot({ path: `${SHOTS}/release-row-${view.name}-${scheme}-filter.png` });
    });
  }
}
