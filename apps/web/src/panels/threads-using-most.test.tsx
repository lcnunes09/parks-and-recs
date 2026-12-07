import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ThreadWork, WorkView } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { ThreadsUsingMost } from "./ThreadsUsingMost.tsx";

const leo = named("builder", "Leo", "Builder", { state: "idle" });
const iris = named("spec-writer", "Iris", "Spec writer", { state: "idle" });

const t = (sessionId: string, title: string, agentId: string, week: number, today = 0): ThreadWork => ({
  sessionId,
  title,
  agentId,
  today,
  week,
});
const work = (threads: ThreadWork[]): WorkView => ({ agents: {}, threads, days: [] });

const NINE = work(
  Array.from({ length: 9 }, (_, i) =>
    t(`s${String(i)}`, `Thread ${String(i)}`, "builder", 1_000 - i * 10, 5),
  ),
);

describe("ThreadsUsingMost (spec thread-usage)", () => {
  it("shows title, tokens and share, biggest first (The biggest thread first)", () => {
    render(
      <ThreadsUsingMost
        work={work([
          t("a", "Add a louder needs-you alert", "builder", 50_000_000),
          t("b", "Make the office one continuous place", "builder", 1_100_000_000),
        ])}
        rows={[leo]}
        onSelect={() => undefined}
      />,
    );
    const items = within(screen.getByRole("list", { name: "Threads using the most" })).getAllByRole(
      "listitem",
    );
    expect(items[0]?.textContent).toContain("Make the office one continuous place");
    expect(items[0]?.textContent).toContain("1.1B");
    expect(items[0]?.textContent).toContain("96%");
    expect(items[1]?.textContent).toContain("50M · 4%");
  });

  it("switches between this week and today (Today or this week)", () => {
    render(
      <ThreadsUsingMost
        work={work([t("a", "Week only", "builder", 900), t("b", "Busy today", "builder", 500, 300)])}
        rows={[leo]}
        onSelect={() => undefined}
      />,
    );
    expect(screen.getByRole("button", { name: "This week" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText(/Week only/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(screen.getByRole("button", { name: "Today" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByText(/Week only/)).toBeNull();
    expect(screen.getByText(/Busy today/).closest("li")?.textContent).toContain("100%");
  });

  it('lists six and opens the rest with "Show all" (More than six threads)', () => {
    render(<ThreadsUsingMost work={NINE} rows={[leo]} onSelect={() => undefined} />);
    const list = screen.getByRole("list", { name: "Threads using the most" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Show all 9" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(within(list).getAllByRole("listitem")).toHaveLength(6);
  });

  it("has no Show all button for six or fewer", () => {
    render(
      <ThreadsUsingMost
        work={work([t("a", "Only one", "builder", 5)])}
        rows={[leo]}
        onSelect={() => undefined}
      />,
    );
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
  });

  it("opens the agent's card when a thread is clicked, and shows their name (A thread that showed as Leo)", () => {
    const onSelect = vi.fn();
    render(
      <ThreadsUsingMost
        work={work([t("a", "Show tool effects", "builder", 5), t("b", "Plan the office", "spec-writer", 4)])}
        rows={[leo, iris]}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Show tool effects/ }));
    expect(onSelect).toHaveBeenCalledWith("builder");
    expect(screen.getByText("Leo")).toBeDefined();
    expect(screen.getByText("Iris")).toBeDefined();
  });

  it("shows a thread of an agent who left the roster, with no button and no portrait", () => {
    render(
      <ThreadsUsingMost
        work={work([t("a", "Old work", "gone", 5)])}
        rows={[leo]}
        onSelect={() => undefined}
      />,
    );
    expect(screen.getByText(/Old work/)).toBeDefined();
    expect(screen.queryByRole("button", { name: /Old work/ })).toBeNull();
  });

  it("says nothing was used yet when the list is empty", () => {
    render(<ThreadsUsingMost work={work([])} rows={[leo]} onSelect={() => undefined} />);
    expect(screen.getByText("No threads have used work tokens yet.")).toBeDefined();
  });

  it("shows a title as plain text, never as markup", () => {
    render(
      <ThreadsUsingMost
        work={work([t("a", "<img src=x onerror=alert(1)>", "builder", 5)])}
        rows={[leo]}
        onSelect={() => undefined}
      />,
    );
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeDefined();
    expect(document.querySelector("img")).toBeNull();
  });
});
