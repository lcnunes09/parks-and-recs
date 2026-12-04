import { describe, expect, it } from "vitest";
import { createOfficeStore, rowsOf } from "./office-store.ts";

const team = [
  { agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 },
  { agentId: "reviewer", title: "Reviewer", kind: "claude-code-subagent", desk: [], seat: 5 },
];

describe("office store", () => {
  it("starts connecting with nobody in it", () => {
    const state = createOfficeStore().getState();

    expect(state.status).toBe("connecting");
    expect(rowsOf(state)).toEqual([]);
  });

  it("takes the whole picture, then each change, and keeps roster order", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    store.getState().apply({ type: "agent", agent: { agentId: "reviewer", state: "blocked", project: "p" } });

    expect(rowsOf(store.getState()).map((r) => [r.agentId, r.title, r.state])).toEqual([
      ["builder", "Builder", "idle"],
      ["reviewer", "Reviewer", "blocked"],
    ]);
  });

  it("shows an agent with no news yet as free", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });

    expect(rowsOf(store.getState())[1]).toMatchObject({
      agentId: "reviewer",
      state: "idle",
      member: { seat: 5 },
    });
  });

  it("follows the connection status", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "status", status: "offline" });

    expect(store.getState().status).toBe("offline");
  });

  it("opens and closes an agent's card", () => {
    const store = createOfficeStore();
    store.getState().select("builder");
    expect(store.getState().selected).toBe("builder");

    store.getState().select(undefined);
    expect(store.getState().selected).toBeUndefined();
  });

  it("remembers whether the system asks for less motion", () => {
    const store = createOfficeStore();
    expect(store.getState().reducedMotion).toBe(false);

    store.getState().setReducedMotion(true);

    expect(store.getState().reducedMotion).toBe(true);
  });
});
