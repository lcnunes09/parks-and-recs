import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { row } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { ForYouTray } from "./ForYouTray.tsx";

const NOW = Date.UTC(2026, 11, 7, 12, 0);
const THREAD = "cse_01ABCDEFGHJKMNPQRSTVWXYZ12";
const URL = "https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ12";

const tray = (r: ReturnType<typeof row>) =>
  render(
    <ForYouTray rows={[r]} now={NOW} seen={new Set()} onShow={() => undefined} onSeen={() => undefined} />,
  );

describe("For you: where the answer is (spec: tidy-office-panels)", () => {
  it("offers Open the thread, which opens that thread on claude.ai, for a cloud thread that said which", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "cloud", threadId: THREAD, since: NOW }));

    const link = screen.getByRole("link", { name: "Open the thread" });
    expect(link.getAttribute("href")).toBe(URL);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("says the answer is in that session, and shows no Open the thread, when the office does not know", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "terminal", since: NOW }));

    const item = screen.getByRole("listitem");
    expect(within(item).queryByRole("link")).toBeNull();
    expect(item.textContent).toContain("The answer is in that session");
  });

  it("says a cloud thread that did not say which is a cloud thread, with no link", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "cloud", since: NOW }));

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("listitem").textContent).toContain("The answer is in a Claude cloud thread");
  });

  it("still lets you find the character with Show me", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "cloud", threadId: THREAD, since: NOW }));

    expect(screen.getByRole("button", { name: "Show me" })).toBeDefined();
  });
});

describe("The agent card: where the answer is, and the one model", () => {
  const card = (r: ReturnType<typeof row>) =>
    render(<AgentCard row={r} now={NOW} onClose={() => undefined} />);

  it("offers Open the thread on a cloud card that has a reply", () => {
    card(row("generalist", "Sam", { state: "replied", runsIn: "cloud", threadId: THREAD, since: NOW }));

    expect(screen.getByRole("link", { name: "Open the thread" }).getAttribute("href")).toBe(URL);
  });

  it("has no Open the thread when the thread is not known", () => {
    card(row("generalist", "Sam", { state: "replied", runsIn: "cloud", since: NOW }));

    expect(screen.queryByRole("link", { name: "Open the thread" })).toBeNull();
  });

  it("says Opus 5.5 from the session log when the hooks did not say, never Sonnet", () => {
    card({
      ...row("generalist", "Sam", { state: "thinking", runsIn: "cloud" }),
      work: {
        today: 3_300_000,
        week: 3_300_000,
        models: [{ model: "claude-opus-5-5", today: 3_300_000 }],
        parts: { input: 0, cacheWrite: 0, cacheRead: 0, output: 0 },
      },
    });

    expect(screen.getAllByText("Opus 5.5 (from the session log)").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Sonnet 5\.5 \(team default\)/)).toBeNull();
  });
});
