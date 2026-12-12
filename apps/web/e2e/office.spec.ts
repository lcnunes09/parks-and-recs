import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test("the private link opens the office, clears the address bar and shows changes live", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);

  await expect(page.getByRole("status")).toContainText("free");
  // Run from a clone of the code, the office is not a release, so it says "dev" beside its name.
  await expect(page.locator(".summary strong")).toHaveText("Parks & Recs | dev");
  expect(page.url()).toBe(office.address);
  // The 3D room where the browser can draw it, otherwise the note that says it is unavailable.
  await expect(page.locator(".room, .note").first()).toBeVisible({ timeout: 15_000 });

  await office.post("tool_started", "builder", { tool: "Edit", project: "website" });
  await office.post("approval_requested", "reviewer");

  await expect(page.getByRole("status")).toHaveText(/^1 working · 1 needs you · /);
  const threads = page.getByRole("complementary", { name: "Threads" });
  // What waits on you comes first and says what it needs; the working teammate says what it is doing.
  await expect(threads.locator(".thread-row").first()).toContainText("Priya");
  await expect(threads.locator(".thread-row").first()).toContainText("Reviewer");
  await expect(threads).toContainText("Editing a file");

  await threads.getByRole("button", { name: "Priya", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Priya" })).toContainText("Needs your OK");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Next visit: the plain address works in the same browser.
  await page.goto(office.address);
  await expect(page.getByRole("status")).toHaveText(/^1 working · 1 needs you · /);
});

test("A reply shows on its thread row, and leaves when you write to that session again", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  // Its own session, so its title (and its teammate) stays out of the later tests that share this office.
  const mine = { sessionId: "design-login" };
  await office.post("session_started", "generalist", {
    ...mine,
    runsIn: "terminal",
    sessionName: "UX designer: Design login",
  });
  await office.post("reply_ready", "generalist", mine);

  // The drawing has no For you box: the reply is the state words on the thread's own row.
  await expect(page.getByRole("complementary", { name: "For you" })).toHaveCount(0);
  const panel = page.getByRole("complementary", { name: "Threads" });
  await expect(panel).toContainText("Design login");
  await expect(panel).toContainText("Has an answer for you");

  await office.post("prompt_received", "generalist", mine);
  await expect(panel).not.toContainText("Has an answer for you");
  await office.post("session_finished", "generalist", mine);
});

test("No command text: a command shows as running a command, and the command itself never reaches the page", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  // A note with an extra field the office does not allow: the office drops it before storing anything.
  await office.post("tool_started", "release-keeper", { tool: "Bash", command: "echo private-words-xyz" });

  const team = page.getByRole("complementary", { name: "Threads" });
  await expect(team).toContainText("Running a command");
  await page.getByRole("tab", { name: "Control tower" }).click();
  await expect(page.getByRole("heading", { name: "Control tower" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("private-words-xyz");
});

test("Work on the laptop shows on the desk PC: a note from another computer shows where it runs", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  // The same note the relay hands over from your laptop (the relay itself is covered by its own tests).
  await office.post("tool_started", "builder", { tool: "Edit", device: "Laptop", runsIn: "terminal" });

  const threads = page.getByRole("complementary", { name: "Threads" });
  await expect(threads.locator(".thread-row").filter({ hasText: "Leo" })).toContainText("Editing a file");
  await threads.getByRole("button", { name: "Leo", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Leo" })).toContainText("Laptop");
});

test("A Codex session shows on its teammate: Remy works at the Codex desk, marked as OpenAI Codex (add-codex-agent)", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  // The note the Codex reporter sends (the reporter itself is covered by the hooks package's tests).
  const codex = {
    source: "codex_hook",
    model: "gpt-5.3-codex",
    sessionId: "first",
    sessionName: "Builder: Fix the tests",
  };
  await office.post("session_started", "codex", codex);
  await office.post("tool_started", "codex", { ...codex, tool: "Bash" });

  const threads = page.getByRole("complementary", { name: "Threads" });
  const remy = threads.locator(".thread-row").filter({ hasText: "Remy" });
  await expect(remy).toContainText("Running a command");
  await expect(remy.getByRole("img", { name: "Runs in OpenAI Codex" })).toHaveText("Codex");
  // The model chip states Codex's model as a fact, never "Not approved".
  await expect(remy).toContainText("gpt-5.3-codex");
  await expect(remy).not.toContainText("Not approved");

  await remy.getByRole("button", { name: "Remy", exact: true }).click();
  const card = page.getByRole("dialog", { name: "Remy" });
  await expect(card).toContainText("OpenAI Codex");
  await expect(card).toContainText("the Sonnet 5.5 rule is for the Claude team");
  // Your Sonnet 5.5 rule is for the Claude team: Codex's model raises nothing in Needs you.
  await expect(page.getByRole("complementary", { name: "Threads" })).not.toContainText("Not approved");
});

test("A second Codex session brings an extra Codex teammate, who leaves when the session ends (connect-codex-windows-app)", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const codex = { source: "codex_hook", model: "gpt-5.3-codex", sessionName: "Builder: Check the docs" };

  // Remy's session from the test above is still running; a second one, in the Windows desktop app, arrives.
  await office.post("tool_started", "codex", {
    ...codex,
    sessionId: "second",
    tool: "Bash",
    runsIn: "desktop",
  });

  const extra = page
    .getByRole("complementary", { name: "Threads" })
    .locator(".thread-row")
    .filter({ has: page.getByRole("img", { name: "Runs in OpenAI Codex" }) })
    .filter({ hasNotText: "Remy" });
  await expect(extra).toHaveCount(1);
  await expect(extra).toContainText("Running a command");
  await expect(extra).not.toContainText("Not approved");

  await office.post("session_finished", "codex", { ...codex, sessionId: "second" });
  // The Codex teammate for the finished session leaves the Team list once the "done" moment has passed.
  await expect(extra).toHaveCount(0, { timeout: 30_000 });
});

test("Chat says a step started and a stop for you, naming the thread, and never a hand-over", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  const mine = { sessionId: "chat-qa", sessionName: "QA tester: Check the phone layout", project: "website" };
  await office.post("session_finished", "qa-tester", mine);
  await office.post("prompt_received", "qa-tester", mine);
  await office.post("subagent_started", "builder", { helper: "qa-tester", project: "website" });
  await office.post("approval_requested", "release-keeper", { tool: "Bash" });

  const chat = page.getByRole("region", { name: "Office chat" });
  await expect(chat).toContainText("Started QA in Check the phone layout");
  await expect(chat).toContainText("Allow this action · wants to run a command");
  await expect(chat).not.toContainText("Over to you");
  await expect(chat.getByRole("button", { name: "Allow" })).toHaveCount(0);

  await chat.getByRole("button", { name: "Social" }).click();
  await expect(chat).not.toContainText("Started QA in");
});

test("A thread on your phone: Sam works it at his own desk, thinking, then using tools, then Replied", async ({
  page,
}) => {
  // Office life at a fixed 10:00, so Sam is at work (not gone home) and his card shows need bars at any hour.
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  // The 3D room loads first: on a machine without a graphics card (CI) it keeps the page busy for seconds,
  // and office life only starts ticking (and fills the card's need bars) once it is done.
  await expect(page.locator(".room canvas")).toBeVisible({ timeout: 20_000 });
  const cloud = {
    runsIn: "cloud",
    cloudEnv: "Default",
    startedFrom: "remote_projects",
    sessionId: "phone-thread",
    sessionName: "Generalist: Plan the week",
  };
  const threads = page.getByRole("complementary", { name: "Threads" });
  const sam = threads.locator(".thread-row").filter({ hasText: "Plan the week" });

  await office.post("prompt_received", "generalist", cloud);
  await expect(sam).toContainText("Thinking");
  await expect(sam.locator(".chip-cloud")).toHaveText("In the cloud");

  await office.post("tool_started", "generalist", { ...cloud, tool: "Bash" });
  await expect(sam).toContainText("Running a command");

  await office.post("tool_finished", "generalist", { ...cloud, tool: "Bash" });
  await office.post("reply_ready", "generalist", cloud);
  await expect(sam).toContainText("Has an answer for you");
  // Nobody new appears, and there is no patio or Cloud crew group any more.
  await expect(page.getByRole("group", { name: "Cloud crew" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Patio" })).toHaveCount(0);
  await expect(page.locator(".cloud-work")).toHaveText("Cloud work: not set up · see docs/cloud-crew.md");

  await sam.getByRole("button", { name: "Sam", exact: true }).click();
  const card = page.getByRole("dialog", { name: "Sam" });
  // Where the request came from: the environment you named and the surface it was started from.
  await expect(card).toContainText("Claude's cloud · Default");
  await expect(card).toContainText("A Claude project");
  await expect(card.getByRole("meter", { name: /Coffee/ })).toBeVisible();
});

test("Two cloud threads: each gets its own teammate, both in Claude's cloud (one-teammate-per-thread)", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const cloud = { runsIn: "cloud", cloudEnv: "Default" };

  await office.post("prompt_received", "generalist", {
    ...cloud,
    sessionId: "thread-one",
    sessionName: "Generalist: First idea",
  });
  await office.post("approval_requested", "generalist", {
    ...cloud,
    sessionId: "thread-two",
    sessionName: "Generalist: Second idea",
    tool: "Bash",
  });

  const team = page.getByRole("complementary", { name: "Threads" }).locator(".thread-row");
  const waiting = team.filter({ hasText: "Allow this action" }).filter({ hasText: "In the cloud" });
  const thinking = team.filter({ hasText: "Thinking" }).filter({ hasText: "In the cloud" });
  await expect(waiting).toHaveCount(1);
  await expect(thinking).toHaveCount(1);
  await waiting.locator(".thread-title").click();
  await expect(page.getByRole("dialog")).toContainText("Claude's cloud · Default");
  // A thread waiting for you holds its teammate for good, so end both: later tests share this office.
  await office.post("session_finished", "generalist", { ...cloud, sessionId: "thread-one" });
  await office.post("session_finished", "generalist", { ...cloud, sessionId: "thread-two" });
});

test("Dark mode: work lines in the chat are light text on a dark bubble", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  await office.post("prompt_received", "spec-writer", {
    sessionId: "dark-mode",
    sessionName: "Spec writer: Dark mode check",
    runsIn: "cloud",
  });
  const line = page
    .getByRole("region", { name: "Office chat" })
    .locator(".work", { hasText: "Started Spec in Dark mode check" })
    // The newest: the office keeps today's chat, so earlier tests' lines are still there.
    .last();
  await expect(line).toBeVisible();
  const { ink, bubble } = await line.evaluate((el) => {
    const style = getComputedStyle(el);
    return { ink: style.color, bubble: style.backgroundColor };
  });
  const light = (rgb: string) =>
    (rgb.match(/\d+/g) ?? []).slice(0, 3).reduce((sum, n) => sum + Number(n), 0) / 3;
  // Light text on a dark bubble: far apart, never white on white.
  expect(light(ink) - light(bubble)).toBeGreaterThan(120);
  // A line that names its thread shows where it runs by where its link opens, not in the small print.
  await expect(line.locator("xpath=../..").locator("small")).not.toContainText("in the cloud");
});

test("Dark mode: a thread's title in a Chat line is readable (contrast of at least 4.5 to 1)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const mine = {
    sessionId: "dark-title",
    sessionName: "UX designer: Contrast of a thread title",
    project: "dark-project",
  };
  // Free first: earlier tests share this office, and only a free teammate starting a step makes a line.
  await office.post("session_finished", "ux-designer", mine);
  await office.post("prompt_received", "ux-designer", mine);
  const tag = page
    .getByRole("region", { name: "Office chat" })
    .locator(".thread-tag", { hasText: "Contrast of a thread title" })
    .last();
  await expect(tag).toBeVisible();
  const ratio = await tag.evaluate((el) => {
    const channels = (rgb: string) => (rgb.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (rgb: string) => {
      const [r = 0, g = 0, b = 0] = channels(rgb).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    // The colour behind the text: the nearest ancestor that paints one.
    let behind = "rgb(255, 255, 255)";
    for (let node: Element | null = el; node !== null; node = node.parentElement) {
      const paint = getComputedStyle(node).backgroundColor;
      const alpha = channels(paint)[3];
      if (paint !== "rgba(0, 0, 0, 0)" && (alpha === undefined || alpha > 0.9)) {
        behind = paint;
        break;
      }
    }
    const [a, b] = [luminance(getComputedStyle(el).color), luminance(behind)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test("a browser that never had the key sees no activity and is told how to get the link", async ({
  page,
}) => {
  await page.goto(office.address);

  await expect(page.getByText("npm run office:open")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Threads" })).toHaveCount(0);
});

test("a wrong key is forgotten and explained", async ({ page }) => {
  await page.goto(`${office.address}#key=${"x".repeat(43)}`);

  await expect(page.getByText("npm run office:open")).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("the window says when the office is offline and recovers by itself", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  // Let the 3D room finish loading, so the page is free to notice the office going away.
  await expect(page.locator(".room canvas")).toBeVisible({ timeout: 20_000 });

  await office.stop();
  await expect(page.getByRole("alert")).toHaveText("The office is offline, reconnecting…");

  await office.start();
  await expect(page.getByRole("alert")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("status")).toBeVisible();
});

test("the tab shows the office's own icon and name, without the key", async ({ page, request }) => {
  await page.goto(office.address);

  await expect(page).toHaveTitle("Parks & Recs office");
  const icons = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"], link[rel="manifest"]')
    .all();
  expect(icons).toHaveLength(4);
  // A fresh request carries no key and no remembered page: what a browser does when it fetches the tab icon.
  for (const icon of icons) {
    const href = await icon.getAttribute("href");
    const response = await request.get(new URL(href ?? "", office.address).toString());
    expect(response.status(), href ?? "").toBe(200);
  }
  const ico = await request.get(new URL("/favicon.ico", office.address).toString());
  expect(ico.status()).toBe(200);
});
