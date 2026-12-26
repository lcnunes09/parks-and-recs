import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RequestRow } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { RequestsGroup } from "./RequestsGroup.tsx";

const HOUR = 3_600_000;
const NOON = new Date(2026, 11, 26, 12, 0, 0).getTime();
const rows = [
  named("leo", "Leo", "Builder", { state: "idle" }),
  named("kenji", "Kenji", "Reviewer", { state: "idle" }),
];
const juggle: RequestRow = {
  id: "r1",
  agent: "leo",
  text: "Could someone teach me to juggle?",
  state: "open",
  at: NOON - 2 * HOUR,
  openedAt: NOON - 2 * HOUR,
};
const lake: RequestRow = {
  id: "r2",
  agent: "kenji",
  text: "A visit to the real lake on Sunday?",
  state: "open",
  at: NOON - 3 * HOUR,
  openedAt: NOON - 3 * HOUR,
};

const show = (requests: readonly RequestRow[], extra: Partial<Parameters<typeof RequestsGroup>[0]> = {}) =>
  render(<RequestsGroup requests={requests} rows={rows} now={NOON} counted={false} {...extra} />);

afterEach(() => {
  vi.useRealTimers();
});

describe("the Requests group", () => {
  it("is not drawn when nothing is open or answered today", () => {
    const { container } = show([]);
    expect(container.querySelector(".requests")).toBeNull();
    expect(screen.queryByRole("list", { name: "Requests" })).toBeNull();
    const old = show([{ ...juggle, state: "declined", answeredAt: NOON - 40 * HOUR }]);
    expect(old.container.querySelector(".requests")).toBeNull();
  });

  it("is a labelled list of entries: name, the word Request, the words in quotes, age and expiry", () => {
    show([juggle, lake]);
    const list = screen.getByRole("list", { name: "Requests" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    const first = items[0] as HTMLElement;
    expect(first.textContent).toContain("Leo");
    expect(within(first).getByText("Request")).toBeTruthy();
    expect(first.querySelector("q")?.textContent).toBe("Could someone teach me to juggle?");
    expect(first.textContent).toContain("2 h ago");
    expect(first.textContent).toContain("Expires in 6 days");
    expect(first.querySelector(".avatar")).not.toBeNull();
  });

  it("has Accept, Decline and Snooze that name the agent, and sends the choice", () => {
    const answer = vi.fn();
    show([juggle], { onAnswer: answer });
    fireEvent.click(screen.getByRole("button", { name: "Accept Leo's request" }));
    fireEvent.click(screen.getByRole("button", { name: "Decline Leo's request" }));
    fireEvent.click(screen.getByRole("button", { name: "Snooze Leo's request" }));
    expect(answer.mock.calls).toEqual([
      ["r1", "accept"],
      ["r1", "decline"],
      ["r1", "snooze"],
    ]);
  });

  it("offers no Snooze on a request that already came back from one (it can be snoozed only once)", () => {
    show([{ ...juggle, snoozedBefore: true }], { onAnswer: vi.fn() });
    expect(screen.getByRole("button", { name: "Accept Leo's request" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Decline Leo's request" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Snooze Leo's request" })).toBeNull();
  });

  it("says once, under the group, that accepting only records the answer", () => {
    show([juggle, lake]);
    expect(screen.getAllByText("Accepting only records your answer. Nothing is done for you.")).toHaveLength(
      1,
    );
  });

  it("shows no buttons when there is no way to answer (an older page)", () => {
    show([juggle]);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("answered entries fade, lose their buttons and say which of the four they are in words", () => {
    show([
      { ...juggle, state: "accepted", answeredAt: NOON - HOUR },
      { ...lake, state: "snoozed", answeredAt: NOON - HOUR },
    ]);
    const items = within(screen.getByRole("list", { name: "Requests" })).getAllByRole("listitem");
    expect(items[0]?.className).toContain("done");
    expect(items[0]?.textContent).toContain("Accepted. Only your answer was recorded.");
    expect(items[1]?.textContent).toContain("Snoozed, back tomorrow.");
    expect(screen.queryByRole("button", { name: /Accept|Decline|Snooze/ })).toBeNull();
    expect(items[0]?.textContent).not.toContain("Expires");
  });

  it("the header says how many are open, or that they were answered today", () => {
    const { unmount } = show([juggle, lake]);
    expect(screen.getByText("2 open")).toBeTruthy();
    unmount();
    show([{ ...juggle, state: "declined", answeredAt: NOON - HOUR }]);
    expect(screen.getByText("answered today")).toBeTruthy();
  });

  it("turns orange and says they wait on you only when they are counted", () => {
    const { container } = show([juggle, lake], { counted: true });
    expect(screen.getByText("2 waiting on you")).toBeTruthy();
    expect(container.querySelector(".requests")?.className).toContain("counted");
  });

  it("announces an answer politely, once, and not the first time it draws", () => {
    const { rerender } = show([juggle]);
    const live = screen.getByTestId("requests-announce");
    expect(live.getAttribute("aria-live")).toBe("polite");
    expect(live.textContent).toBe("");
    rerender(
      <RequestsGroup
        requests={[{ ...juggle, state: "accepted", answeredAt: NOON }]}
        rows={rows}
        now={NOON}
        counted={false}
      />,
    );
    expect(live.textContent).toBe("Leo's request: accepted");
  });

  it("falls back to the agent's id for someone not on the roster", () => {
    show([{ ...juggle, agent: "ghost" }], { onAnswer: vi.fn() });
    expect(screen.getByRole("button", { name: "Accept ghost's request" }).tagName).toBe("BUTTON");
  });

  it("moves focus to an entry and rings it for two seconds when asked to, then stops", () => {
    vi.useFakeTimers();
    const { rerender } = show([juggle, lake]);
    rerender(
      <RequestsGroup
        requests={[juggle, lake]}
        rows={rows}
        now={NOON}
        counted={false}
        see={{ id: "r2", tick: 1 }}
      />,
    );
    const entry = screen.getByText("A visit to the real lake on Sunday?").closest("li") as HTMLElement;
    expect(document.activeElement).toBe(entry);
    expect(entry.className).toContain("ring");
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(entry.className).not.toContain("ring");
  });
});
