import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { row } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { ForYouTray } from "./ForYouTray.tsx";
import { NeedsYouTray } from "./NeedsYouTray.tsx";

const NOW = Date.UTC(2026, 11, 7, 12, 0);
const THREAD = "cse_01ABCDEFGHJKMNPQRSTVWXYZ12";
const URL = "https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ12";

const tray = (r: ReturnType<typeof row>) =>
  render(
    <ForYouTray rows={[r]} now={NOW} seen={new Set()} onShow={() => undefined} onSeen={() => undefined} />,
  );

const PR = "lcnunes09/parks-and-recs#246";
const PR_URL = "https://github.com/lcnunes09/parks-and-recs/pull/246";

const needsYou = (r: ReturnType<typeof row>) =>
  render(<NeedsYouTray rows={[r]} now={NOW} onShow={() => undefined} />);

describe("For you: Show me goes where the work is (spec: show-me-opens-pr-or-thread)", () => {
  it("opens the pull request in a new tab when the work is one", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "cloud", pullRequest: PR, since: NOW }));

    const link = screen.getByRole("link", { name: "Show me" });
    expect(link.getAttribute("href")).toBe(PR_URL);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(link.getAttribute("title")).toBe("Opens the pull request");
    expect(screen.queryByRole("link", { name: "Open the thread" })).toBeNull();
  });

  it("opens the thread when there is no pull request, with no separate Open the thread link", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "cloud", threadId: THREAD, since: NOW }));

    expect(screen.getByRole("link", { name: "Show me" }).getAttribute("href")).toBe(URL);
    expect(screen.getByRole("link", { name: "Show me" }).getAttribute("title")).toBe("Opens the thread");
    expect(screen.queryByRole("link", { name: "Open the thread" })).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("opens the pull request first and keeps a small Thread link when both are known", () => {
    tray(
      row("generalist", "Sam", {
        state: "replied",
        runsIn: "cloud",
        threadId: THREAD,
        pullRequest: PR,
        since: NOW,
      }),
    );

    expect(screen.getByRole("link", { name: "Show me" }).getAttribute("href")).toBe(PR_URL);
    const thread = screen.getByRole("link", { name: "Thread" });
    expect(thread.getAttribute("href")).toBe(URL);
    expect(thread.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("shows no Thread link when only one of them is known", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "cloud", pullRequest: PR, since: NOW }));

    expect(screen.queryByRole("link", { name: "Thread" })).toBeNull();
  });

  it("says there is no link yet, and Show me brings up the teammate, when nothing is known", () => {
    const onShow = vi.fn();
    render(
      <ForYouTray
        rows={[row("generalist", "Sam", { state: "replied", runsIn: "terminal", since: NOW })]}
        now={NOW}
        seen={new Set()}
        onShow={onShow}
        onSeen={() => undefined}
      />,
    );

    const item = screen.getByRole("listitem");
    expect(within(item).queryByRole("link")).toBeNull();
    expect(item.textContent).toContain("No link yet");
    expect(item.textContent).toContain("The answer is in that session");
    fireEvent.click(within(item).getByRole("button", { name: "Show me" }));
    expect(onShow).toHaveBeenCalledWith("generalist");
  });

  it("says a cloud thread that did not say which is a cloud thread, with no link", () => {
    tray(row("generalist", "Sam", { state: "replied", runsIn: "cloud", since: NOW }));

    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("listitem").textContent).toContain("The answer is in a Claude cloud thread");
    expect(screen.getByRole("listitem").textContent).toContain("No link yet");
  });
});

describe("Needs you: Show me goes where the work is", () => {
  it("opens the thread of a cloud thread that asks you something", () => {
    needsYou(row("generalist", "Sam", { state: "blocked", runsIn: "cloud", threadId: THREAD, since: NOW }));

    expect(screen.getByRole("link", { name: "Show me" }).getAttribute("href")).toBe(URL);
    expect(screen.queryByRole("link", { name: "Open the thread" })).toBeNull();
  });

  it("opens the pull request when one is known, and keeps the thread reachable", () => {
    needsYou(
      row("generalist", "Sam", {
        state: "blocked",
        runsIn: "cloud",
        threadId: THREAD,
        pullRequest: PR,
        since: NOW,
      }),
    );

    expect(screen.getByRole("link", { name: "Show me" }).getAttribute("href")).toBe(PR_URL);
    expect(screen.getByRole("link", { name: "Thread" }).getAttribute("href")).toBe(URL);
  });

  it("brings up the teammate when no link is known", () => {
    needsYou(row("generalist", "Sam", { state: "blocked", runsIn: "terminal", since: NOW }));

    expect(screen.getByRole("button", { name: "Show me" })).toBeDefined();
    expect(screen.getByRole("listitem").textContent).toContain("No link yet");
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
