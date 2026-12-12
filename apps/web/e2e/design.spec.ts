import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The design check. It takes the same screenshots on every run, so a reviewer (and the UX designer)
 * can put them next to the approved prototype in docs/design/. CI attaches them to the pull request.
 * It checks only that each view opens; how it looks is a human call against the prototype.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

// Each screenshot of the 3D room is drawn by a software GPU in CI, which takes several seconds,
// so these tests get more time than the 30 s default.
test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  // A small, fixed scene: one agent working, one waiting for you.
  await office.post("tool_started", "builder", { tool: "Edit", project: "website" });
  await office.post("approval_requested", "reviewer", { project: "parks-and-recs", tool: "Bash" });
  // …and one that has replied, from a named session in the desktop app (For you).
  await office.post("session_started", "qa-tester", {
    model: "claude-opus-5",
    runsIn: "desktop",
    sessionName: "Check the sofa",
  });
  await office.post("reply_ready", "qa-tester");
  // A hand-off: the Generalist has the UX designer working as its helper (dotted line, helper badge).
  await office.post("subagent_started", "generalist", { helper: "ux-designer" });
  await office.post("tool_started", "ux-designer", { tool: "Read" });
  // Cloud work at the team's desks: a thread from your phone sits with the teammate its title fits (a spec, so Iris),
  // and a roster agent works in the cloud at her own desk.
  await office.post("tool_started", "generalist", {
    sessionId: "cloud-thread",
    tool: "Bash",
    runsIn: "cloud",
    cloudEnv: "Default",
    sessionName: "Spec writer: Plan the cloud card",
  });
  await office.post("prompt_received", "spec-writer", { runsIn: "cloud" });
  // Work pipeline: a spec thread that finished (waiting for your approval), and a build thread still going.
  const spec = {
    project: "parks-and-recs",
    workKind: "spec",
    feature: "show-questions-in-needs-you",
    sessionName: "Spec writer: Show questions in Needs you",
  };
  await office.post("session_started", "generalist", { ...spec, sessionId: "spec-thread" });
  await office.post("session_finished", "generalist", { ...spec, sessionId: "spec-thread" });
  await office.post("prompt_received", "generalist", {
    project: "parks-and-recs",
    workKind: "feat",
    feature: "work-pipeline",
    sessionName: "Builder: Build the work pipeline",
    sessionId: "build-thread",
  });
  // The office's morning was already running, so the agents just called to work walk back to their desks from
  // wherever they were (the same places every run, from the fixed seed). Give them time, so every shot shows the
  // scene the prototype does: the workers at their desks.
  await new Promise((resolve) => setTimeout(resolve, 45_000));
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page) {
  await page.goto(`${office.address}#key=${office.key}`);
  // The count is the panel's and the tab's (threads with no role count too) and grows as the specs add threads,
  // so this only waits for the page to have heard the office.
  await expect(page.getByRole("status")).toHaveText(/\d+ needs? you/);
  // Give the 3D room time to draw where the browser can; otherwise the note is shown.
  await expect(page.locator(".room canvas, .note").first()).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2_000);
}

test.describe("desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("office, agent card, Board and Projects", async ({ page }) => {
    await open(page);
    await page.screenshot({ path: `${SHOTS}/desktop-office.png` });

    // Office chat: a thread that starts after the page opened shows as a work line naming its thread.
    const thread = {
      sessionId: "chat-shot",
      sessionName: "Release keeper: Ship the notes",
      project: "website",
    };
    await office.post("session_finished", "release-keeper", thread);
    await office.post("prompt_received", "release-keeper", thread);
    await expect(page.getByRole("region", { name: "Office chat" })).toContainText(
      "Started Ship in Ship the notes",
    );
    await page.screenshot({ path: `${SHOTS}/desktop-chat.png` });

    await page
      .getByRole("complementary", { name: "Threads" })
      .getByRole("button", { name: "Priya", exact: true })
      .click();
    await expect(page.getByRole("dialog", { name: "Priya" })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/desktop-agent-card.png` });
    await page.keyboard.press("Escape");

    // Cloud work at its own teammate's desk (Iris, the spec writer, from the title): her card says where it runs.
    await page
      .getByRole("complementary", { name: "Threads" })
      .getByRole("button", { name: /Iris/ })
      .first()
      .click();
    await expect(page.getByRole("dialog", { name: "Iris" })).toContainText("Claude's cloud · Default");
    await page.screenshot({ path: `${SHOTS}/desktop-cloud-at-desk.png` });
    await page.keyboard.press("Escape");

    // Dark mode: the chat's work lines stay readable.
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/desktop-dark-chat.png` });
    await page.emulateMedia({ colorScheme: "light" });

    await page.getByRole("tab", { name: "Board" }).click();
    await expect(page.getByRole("table").first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/desktop-board.png` });

    // Work pipeline: the features table, then your tap moves a feature on (it is "Ready for" the next teammate).
    const features = page.locator("table.features");
    await expect(features).toContainText("show-questions-in-needs-you");
    await features.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/desktop-features.png` });
    await page.getByRole("tab", { name: "Office" }).click();
    await page.getByRole("button", { name: "Approve the proposal" }).click();
    await page.getByRole("tab", { name: "Board" }).click();
    await expect(features.locator("tr", { hasText: "show-questions-in-needs-you" })).toContainText(
      /Ready for \w+/,
    );
    await page.screenshot({ path: `${SHOTS}/desktop-features-approved.png` });

    await page.getByRole("tab", { name: "Control tower" }).click();
    await expect(page.getByRole("heading", { name: "Control tower" })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/desktop-control-tower.png` });

    await page.getByRole("tab", { name: "Projects" }).click();
    await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/desktop-projects.png` });
  });

  // show-tool-effects: each kind of tool shows its own effect at the desk, named on the tag for this check.
  test("tool effects at the desks", async ({ page }) => {
    // Each CI screenshot is drawn by a software GPU and takes several seconds; this test takes a dozen of them.
    test.setTimeout(300_000);
    // Leo handed work to Rosa in the test above; now she searches and he edits again.
    await office.post("tool_started", "release-keeper", { tool: "Grep", project: "website" });
    await office.post("tool_started", "builder", { tool: "Edit", project: "website" });
    await open(page);
    test.skip((await page.locator(".room canvas").count()) === 0, "no 3D room in this browser");
    const effect = (name: string) => page.locator(`.tag[data-effect="${name}"]`);
    // Rosa may still be walking back from wherever office life had her.
    await expect(effect("search")).toContainText("Rosa", { timeout: 60_000 });
    await expect(effect("edit")).toContainText("Leo");
    await expect(effect("run")).toContainText("Iris");
    await expect(effect("glow")).toContainText("Kenji");
    // Reading has no effect of its own: Amara just types.
    await expect(page.locator(".tag", { hasText: "Amara" })).toHaveAttribute("data-effect", "none");
    // Words still say it (spec: effects never replace words).
    await expect(page.getByRole("complementary", { name: "Threads" })).toContainText("Searching the code");

    // Close-ups for the design check, next to prototype v6.6: the room zoomed in, then each effect's desk, cut
    // out below its name tag, from two opposite sides (a screen faces one way), skipping desks under the side panel.
    for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Zoom in" }).click();
    await page.waitForTimeout(1_500);
    await page.screenshot({ path: `${SHOTS}/desktop-tool-effects.png` });
    const view = page.viewportSize() ?? { width: 1440, height: 900 };
    const panel = (await page.getByRole("region", { name: "Office panels" }).boundingBox()) ?? {
      x: 0,
      width: 0,
    };
    for (let side = 0; side < 4; side += 2) {
      for (const name of ["search", "edit", "run", "glow"]) {
        const box = await effect(name).boundingBox();
        if (box === null) continue;
        const centre = box.x + box.width / 2;
        if (
          centre < panel.x + panel.width + 40 ||
          centre > view.width - 40 ||
          box.y < 0 ||
          box.y > view.height - 120
        )
          continue;
        const x = Math.round(Math.min(Math.max(centre - 150, panel.x + panel.width), view.width - 300));
        const y = Math.round(Math.min(Math.max(box.y - 10, 0), view.height - 260));
        await page.screenshot({
          path: `${SHOTS}/tool-effect-${name}-${String(side)}.png`,
          clip: { x, y, width: 300, height: 260 },
        });
      }
      // Half a turn: the opposite side shows the screens that faced away.
      await page.getByRole("button", { name: "Turn right" }).click();
      await page.getByRole("button", { name: "Turn right" }).click();
      await page.waitForTimeout(1_000);
    }
  });
});

/**
 * The louder "needs you" alert (needs-you-alert): the Reviewer has waited since the start, so her desk has the
 * lantern and Pixel sits beside it. The tab counts what waits and its icon has a badge; N opens her card; your card has the
 * four switches, and turning "Count in the tab" off reaches the office and back.
 */
test.describe("needs you alert", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("lantern, Pixel, tab count, N key and switches", async ({ page }) => {
    await open(page);
    // The count is whatever Needs you shows (earlier tests in this file add a gate).
    const counted = /^\(\d+\) Parks & Recs office$/;
    await expect(page).toHaveTitle(counted);
    // Turn the room so the Reviewer's desk (behind the side panel at the start) faces you, then come closer.
    const camera = page.getByRole("group", { name: "Camera" });
    await camera.getByRole("button", { name: "Turn left" }).click();
    await camera.getByRole("button", { name: "Zoom in" }).click();
    await camera.getByRole("button", { name: "Zoom in" }).click();
    await page.waitForTimeout(1_500);
    await page.screenshot({ path: `${SHOTS}/desktop-needs-you-alert.png` });

    // The tab: the page's own (badged) icon and title, drawn into a mock tab bar as for the office icon.
    const icon = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
    const title = await page.title();
    expect(decodeURIComponent(icon ?? "")).toContain(`>${title.slice(1, title.indexOf(")"))}</text>`);
    const shot = await page.context().newPage();
    await shot.setViewportSize({ width: 520, height: 120 });
    const tab = (bar: string, active: string, ink: string): string =>
      `<div style="background:${bar};padding:8px 8px 0;display:flex;gap:2px;font:12px system-ui">
         <div style="background:${active};color:${ink};border-radius:8px 8px 0 0;padding:8px 12px;display:flex;gap:8px;align-items:center;width:220px">
           <img src="${icon ?? ""}" width="16" height="16" alt=""> ${title.replace("&", "&amp;")}</div>
         <div style="color:${ink};opacity:.6;padding:8px 12px">Other tab</div></div>`;
    await shot.setContent(
      `<body style="margin:0">${tab("#202124", "#35363a", "#e8eaed")}${tab("#dee1e6", "#ffffff", "#1f1f1f")}</body>`,
    );
    await shot.screenshot({ path: `${SHOTS}/needs-you-tab.png` });
    await shot.close();

    await page.keyboard.press("n");
    await expect(page.getByRole("dialog", { name: "Priya" })).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("complementary", { name: "Threads" }).getByRole("button", { name: /You/ }).click();
    const switches = page.getByRole("group", { name: "Needs you alerts" });
    await expect(switches.getByRole("switch")).toHaveCount(4);
    await page.screenshot({ path: `${SHOTS}/desktop-alert-switches.png` });
    await switches.getByLabel("Count in the tab").click();
    await expect(page).toHaveTitle("Parks & Recs office");
    await switches.getByLabel("Count in the tab").click();
    await expect(page).toHaveTitle(counted);
  });
});

/**
 * The office's icon (add-office-icon), drawn into two mock browser tabs, dark and light, at the size a tab uses,
 * plus the bookmark and home-screen sizes. A test browser has no tab bar of its own to photograph.
 */
test("the office's icon in a tab", async ({ page }) => {
  const tab = (bar: string, active: string, ink: string): string =>
    `<div style="background:${bar};padding:8px 8px 0;display:flex;gap:2px;font:12px system-ui">
       <div style="background:${active};color:${ink};border-radius:8px 8px 0 0;padding:8px 12px;display:flex;gap:8px;align-items:center;width:220px">
         <img src="${office.address}favicon.svg" width="16" height="16" alt=""> Parks &amp; Recs office</div>
       <div style="color:${ink};opacity:.6;padding:8px 12px">Other tab</div></div>`;
  await page.setViewportSize({ width: 520, height: 300 });
  await page.setContent(
    `<body style="margin:0;font:12px system-ui;background:#fff">
       ${tab("#202124", "#35363a", "#e8eaed")}${tab("#dee1e6", "#ffffff", "#1f1f1f")}
       <div style="display:flex;gap:24px;align-items:end;padding:16px">
         <img src="${office.address}favicon.svg" width="16"><img src="${office.address}favicon.svg" width="32">
         <img src="${office.address}favicon-32.png"><img src="${office.address}apple-touch-icon.png" width="90">
         <img src="${office.address}icon-192.png" width="96"></div></body>`,
  );
  await expect(page.locator("img").first()).toHaveJSProperty("complete", true);
  await page.screenshot({ path: `${SHOTS}/icon-tab.png` });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test("office with the team folded", async ({ page }) => {
    await open(page);
    await page.screenshot({ path: `${SHOTS}/phone-office.png` });
  });
});

test.describe("extra teammates (one-teammate-per-thread)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("threads that fit nobody bring extra teammates to new-hires desks", async ({ page }) => {
    test.setTimeout(300_000);
    // More threads than teammates: every thread of the day so far plus new ones, until the team is full.
    for (let i = 0; i < 9; i += 1) {
      await office.post("prompt_received", "generalist", { sessionId: `busy-${String(i)}`, runsIn: "cloud" });
    }
    await open(page);
    await expect(
      page.getByRole("complementary", { name: "Threads" }).getByRole("button", { name: /Nova/ }).first(),
    ).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/desktop-extra-teammate.png` });
  });
});

test.describe("show me (show-me-opens-pr-or-thread)", () => {
  test.use({ viewport: { width: 1440, height: 1300 } });

  // show-me-opens-pr-or-thread: "Show me" opens the pull request, else the thread; a small "Thread" link only with both.
  test("Show me goes to the pull request or the thread", async ({ page }) => {
    await open(page);
    const thread = (end: string) => `cse_01ABCDEFGHJKMNPQRSTVWXYZ${end}`;
    await office.post("reply_ready", "inbox-manager", {
      runsIn: "cloud",
      threadId: thread("11"),
      pullRequest: "lcnunes09/parks-and-recs#246",
    });
    await office.post("reply_ready", "codex", {
      runsIn: "cloud",
      threadId: thread("22"),
    });

    const forYou = page.getByRole("complementary", { name: "For you" });
    const showMe = forYou.getByRole("link", { name: "Show me" });
    await expect(showMe).toHaveCount(2);
    await expect(forYou.locator('a[href="https://github.com/lcnunes09/parks-and-recs/pull/246"]')).toHaveText(
      "Show me",
    );
    await expect(
      forYou.locator('a[href="https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ22"]'),
    ).toHaveText("Show me");
    // The pull request entry still reaches its thread, with a small link; nothing is called "Open the thread".
    await expect(forYou.getByRole("link", { name: "Thread" })).toHaveAttribute(
      "href",
      "https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ11",
    );
    await expect(forYou.getByRole("link", { name: "Open the thread" })).toHaveCount(0);
    await forYou.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${SHOTS}/desktop-show-me-links.png` });
  });
});
