import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import type { LocalFunView } from "./office-model/index.ts";
import { createOfficeStore } from "./store/office-store.ts";

const NOW = new Date(2026, 11, 26, 12, 0, 0).getTime();
const HOUR = 3_600_000;
const team = [
  { agentId: "leo", title: "Builder", name: "Leo", kind: "claude-code-subagent", desk: [], seat: 4 },
  { agentId: "kenji", title: "Reviewer", name: "Kenji", kind: "claude-code-subagent", desk: [], seat: 5 },
];
const local = (countRequests: boolean): LocalFunView => ({
  on: true,
  mode: "backup",
  choices: true,
  countRequests,
  chip: "ready",
  today: 0,
  cap: 300,
  model: "qwen3:14b",
});
const open = (id: string, agent: string, text: string) => ({
  id,
  agent,
  text,
  state: "open" as const,
  at: NOW - HOUR,
  openedAt: NOW - HOUR,
});

function office(countRequests: boolean) {
  const store = createOfficeStore();
  store.getState().apply({
    type: "snapshot",
    team,
    agents: team.map(({ agentId }) => ({ agentId, state: "idle" as const })),
    localFun: local(countRequests),
    freeTime: {
      log: [],
      notShownToday: 0,
      requests: [open("r1", "leo", "Could someone teach me to juggle?"), open("r2", "kenji", "A real lake?")],
      wants: [],
      diary: [],
    },
  });
  return store;
}

beforeEach(() => {
  document.title = "Parks & Recs office";
});

describe("requests in the app (local-free-time-choices)", () => {
  it("sit at the top of the Threads panel and are not counted in Needs you by default", () => {
    render(<App store={office(false)} clock={() => NOW} />);
    const threads = screen.getByRole("complementary", { name: "Threads" });
    expect(within(threads).getByRole("list", { name: "Requests" })).toBeTruthy();
    expect(within(threads).getByText("2 open")).toBeTruthy();
    expect(document.title).toBe("Parks & Recs office"); // the tab count is untouched
    expect(threads.className).toContain("calm"); // nothing waits on you
  });

  it("count in the tab, the panel and Needs you only when the owner turned the switch on", () => {
    render(<App store={office(true)} clock={() => NOW} />);
    const threads = screen.getByRole("complementary", { name: "Threads" });
    expect(within(threads).getByText("2 waiting on you")).toBeTruthy();
    expect(document.title).toBe("(2) Parks & Recs office");
    expect(threads.className).toContain("waiting");
  });

  it("send the owner's answer to the office", () => {
    const answerRequest = vi.fn();
    render(
      <App
        store={office(false)}
        clock={() => NOW}
        freeTimeActions={{ answerRequest, clearDiary: vi.fn() }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Decline Kenji's request" }));
    expect(answerRequest).toHaveBeenCalledWith("r2", "decline");
  });
});
