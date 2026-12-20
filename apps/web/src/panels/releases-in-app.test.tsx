import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App.tsx";
import { NO_RELEASES, type ReleaseEntry } from "../office-model/index.ts";
import { createOfficeStore } from "../store/office-store.ts";

const NOW = Date.UTC(2026, 11, 12, 10, 0);
const team = [
  {
    agentId: "release-keeper",
    title: "Release keeper",
    name: "Rosa",
    kind: "claude-code-subagent",
    desk: [],
    seat: 7,
  },
];
const entry: ReleaseEntry = {
  id: "r1",
  repo: "lcnunes09/parks-and-recs",
  version: "v0.16.0",
  sha: "4f2a9c1".padEnd(40, "0"),
  notes: "## New\n- A thing",
  state: "ready",
  checks: [{ id: "main-green", ok: true, reason: "The main line passes its required checks." }],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
};

function office() {
  const store = createOfficeStore();
  store.getState().apply({
    type: "snapshot",
    team,
    agents: [{ agentId: "release-keeper", state: "idle" }],
    releases: { ...NO_RELEASES, open: [entry] },
  });
  const onReleasePress = vi.fn();
  render(<App store={store} clock={() => NOW} onReleasePress={onReleasePress} />);
  return { store, onReleasePress };
}

describe("a release in the office window", () => {
  it("is an orange row in Needs you that counts, and Review release opens the card", () => {
    office();
    const threads = screen.getByRole("complementary", { name: "Threads" });
    expect(within(threads).getByText("Release v0.16.0")).toBeTruthy();
    expect(threads.classList.contains("waiting")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Review release" }));
    expect(screen.getByRole("dialog", { name: "Release v0.16.0" })).toBeTruthy();
  });

  it("Release sends your press, and the card follows the office as it changes", () => {
    const { store, onReleasePress } = office();
    fireEvent.click(screen.getByRole("button", { name: "Review release" }));
    fireEvent.click(screen.getByRole("button", { name: "Release v0.16.0" }));
    expect(onReleasePress).toHaveBeenCalledWith({ action: "release", id: "r1" });
    act(() => {
      store.getState().apply({
        type: "releases",
        releases: {
          ...NO_RELEASES,
          open: [],
          held: [],
          done: [{ ...entry, state: "done", link: "https://github.com/o/r/releases/tag/v0.16.0" }],
          history: [],
          projects: [],
        },
      });
    });
    expect(screen.getByRole("heading", { name: "Released v0.16.0" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("closes itself when the office forgets the release", () => {
    const { store } = office();
    fireEvent.click(screen.getByRole("button", { name: "Review release" }));
    act(() => {
      store.getState().apply({ type: "releases", releases: NO_RELEASES });
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("without a way to send presses, the card cannot be pressed", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [],
      releases: { ...NO_RELEASES, open: [entry] },
    });
    render(<App store={store} clock={() => NOW} />);
    fireEvent.click(screen.getByRole("button", { name: "Review release" }));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Release v0.16.0" }).disabled).toBe(true);
  });

  it("requests the office did not recognise never reach Needs you, the column, the tab title or the lantern", () => {
    document.title = "Parks & Recs office";
    const store = createOfficeStore();
    const held = (id: string) => ({
      id,
      repo: "lcnunes09/parks-and-recs",
      thread: `${id}3a91bc22`,
      role: "release keeper",
      at: NOW - 60_000,
      reason: { code: "never-heard" as const },
    });
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [{ agentId: "release-keeper", state: "idle" }],
      releases: { ...NO_RELEASES, asked: [held("a"), held("b")], askedDropped: 2, refusedToday: 9 },
    });
    render(<App store={store} clock={() => NOW} onReleasePress={vi.fn()} />);

    const threads = screen.getByRole("complementary", { name: "Threads" });
    expect(threads.classList.contains("waiting")).toBe(false);
    expect(within(threads).queryByRole("list", { name: "Releases" })).toBeNull();
    expect(within(threads).queryByText(/held|refused|not recognised/i)).toBeNull();
    expect(document.title).toBe("Parks & Recs office");
    expect(screen.queryByRole("button", { name: /Needs you \d/ })).toBeNull();
  });
});
