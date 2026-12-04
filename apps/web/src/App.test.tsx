import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { createOfficeStore } from "./store/office-store.ts";

const team = [{ agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 }];
const NOW = Date.UTC(2026, 11, 4, 17, 30);

describe("App", () => {
  it("shows how to get the private link, and no activity, when there is no key", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "status", status: "no-key" });

    render(<App store={store} clock={() => NOW} />);

    expect(screen.getByText("npm run office:open")).toBeDefined();
    expect(screen.queryByRole("navigation", { name: "Team" })).toBeNull();
  });

  it("shows the team and updates without a reload when an agent changes", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    render(<App store={store} clock={() => NOW} />);
    expect(screen.getByRole("status").textContent).toBe("0 working · 0 need you · 1 free");

    act(() => {
      store
        .getState()
        .apply({ type: "agent", agent: { agentId: "builder", state: "calling_tool", tool: "Edit" } });
    });

    expect(screen.getByRole("status").textContent).toBe("1 working · 0 need you · 0 free");
    expect(screen.getByText("Editing a file")).toBeDefined();
  });

  it("shows the offline banner and selects an agent from the team list", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    store.getState().apply({ type: "status", status: "offline" });
    render(<App store={store} clock={() => NOW} />);

    fireEvent.click(screen.getByRole("button", { name: /Builder/ }));

    expect(screen.getByRole("alert")).toBeDefined();
    expect(store.getState().selected).toBe("builder");
  });

  it("moves the clock on by itself", () => {
    vi.useFakeTimers();
    let now = NOW;
    const store = createOfficeStore();
    render(<App store={store} clock={() => now} />);
    const before = screen.getByRole("banner").textContent;

    now += 60 * 60_000;
    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(screen.getByRole("banner").textContent).not.toBe(before);
    vi.useRealTimers();
  });
});
