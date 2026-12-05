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
  const team = page.getByRole("navigation", { name: "Team" }).getByRole("button");
  // You come first (your own card), then the agents, most urgent first.
  await expect(team.nth(0)).toContainText("You");
  await expect(team.nth(1)).toContainText("Priya");
  await expect(team.nth(1)).toContainText("Reviewer");
  await expect(team.nth(2)).toContainText("Editing a file");

  await page.getByRole("button", { name: "Show me" }).click();
  await expect(page.getByRole("dialog", { name: "Priya" })).toContainText("Needs your OK");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Next visit: the plain address works in the same browser.
  await page.goto(office.address);
  await expect(page.getByRole("status")).toHaveText(/^1 working · 1 needs you · /);
});

test("A reply waits for you under For you, and leaves when you write to that session again", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  await office.post("session_started", "generalist", { runsIn: "terminal", sessionName: "Fix login" });
  await office.post("reply_ready", "generalist");

  const forYou = page.getByRole("complementary", { name: "For you" });
  await expect(forYou).toContainText("Sam");
  await expect(forYou).toContainText("Fix login");
  await expect(forYou).toContainText("In your terminal");
  await expect(page.getByRole("status")).toContainText("1 for you");

  await office.post("prompt_received", "generalist");
  await expect(forYou).toHaveCount(0);
});

test("No command text: a command shows as running a command, and the command itself never reaches the page", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  // A note with an extra field the office does not allow: the office drops it before storing anything.
  await office.post("tool_started", "release-keeper", { tool: "Bash", command: "echo private-words-xyz" });

  const team = page.getByRole("navigation", { name: "Team" });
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

  const leo = page.getByRole("navigation", { name: "Team" }).getByRole("button", { name: /Leo/ });
  await expect(leo).toContainText("Editing a file");
  await leo.click();
  await expect(page.getByRole("dialog", { name: "Leo" })).toContainText("Laptop");
});

test("A hand-off shows in the chat: the agent that starts a helper says so, by name", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  await office.post("subagent_started", "builder", { helper: "qa-tester", project: "website" });
  await office.post("tool_started", "qa-tester", { tool: "Read" });
  await office.post("approval_requested", "release-keeper", { tool: "Bash" });

  const chat = page.getByRole("region", { name: "Office chat" });
  await expect(chat).toContainText("Leo → Kenji");
  await expect(chat).toContainText("Over to you, Kenji");
  await expect(chat).toContainText("I need your OK to run a command");

  await chat.getByRole("button", { name: "Social" }).click();
  await expect(chat).not.toContainText("Over to you, Kenji");
});

test("A thread on your phone: a Cloud crew member shows it thinking, then using tools, then Replied", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const cloud = {
    runsIn: "cloud",
    sessionName: "Plan the launch",
    cloudEnv: "Default",
    startedFrom: "remote_projects",
  };
  // Cloud sessions sit in their own Cloud crew group, named from their own list, with the thread name as their role.
  const crew = page.getByRole("group", { name: "Cloud crew" });

  await office.post("prompt_received", "cloud:a1b2c3d4", cloud);
  const thinking = crew.getByRole("button", { name: /Plan the launch/ });
  await expect(thinking).toContainText("Thinking");
  // While it thinks, the row shows the thread's name; after that, find it by its own name (Nova, Juno, ...).
  const name = (await thinking.locator(".name").innerText()).split(/\s/)[0] ?? "";
  const member = crew.getByRole("button").filter({ has: page.locator(".name", { hasText: name }) });

  await office.post("tool_started", "cloud:a1b2c3d4", { ...cloud, tool: "Bash" });
  await expect(member).toContainText("Running a command");

  await office.post("tool_finished", "cloud:a1b2c3d4", { ...cloud, tool: "Bash" });
  await office.post("reply_ready", "cloud:a1b2c3d4", cloud);
  await expect(member).toContainText("Replied");

  await member.click();
  const card = page.getByRole("dialog", { name });
  await expect(card).toContainText("Cloud crew · Plan the launch");
  await expect(card).toContainText("In the cloud");
  // Where the request came from: the environment you named and the surface it was started from.
  await expect(card).toContainText("Claude's cloud · Default");
  await expect(card).toContainText("A Claude project");
  await expect(card.getByRole("meter", { name: /Coffee/ })).toBeVisible();
});

test("Finding the patio: the Patio camera button and the Cloud crew heading are there to press", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  // The camera move itself is checked by eye in the design screenshots; here, both ways in work without errors.
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.getByRole("button", { name: "Patio" }).click();
  await page.getByRole("button", { name: "Cloud crew: show the patio" }).click();
  await expect(page.getByRole("group", { name: "Cloud crew" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("a browser that never had the key sees no activity and is told how to get the link", async ({
  page,
}) => {
  await page.goto(office.address);

  await expect(page.getByText("npm run office:open")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Team" })).toHaveCount(0);
});

test("a wrong key is forgotten and explained", async ({ page }) => {
  await page.goto(`${office.address}#key=${"x".repeat(43)}`);

  await expect(page.getByText("npm run office:open")).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("the window says when the office is offline and recovers by itself", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();

  await office.stop();
  await expect(page.getByRole("alert")).toHaveText("The office is offline, reconnecting…");

  await office.start();
  await expect(page.getByRole("alert")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("status")).toBeVisible();
});
