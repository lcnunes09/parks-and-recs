import { describe, expect, it } from "vitest";
import { byUrgency, STATUS, summaryLine, type AgentView } from "./status.ts";

const agent = (agentId: string, state: AgentView["state"]): AgentView => ({ agentId, state });

describe("STATUS", () => {
  it("has words and a colour for every state, with waiting for you in orange", () => {
    expect(STATUS.blocked).toMatchObject({ word: "Waiting for you", colour: "#f08a24", group: "needs-you" });
    expect(STATUS.calling_tool.group).toBe("working");
    expect(STATUS.clocked_out).toMatchObject({ word: "Off shift", tag: "back later" });
    for (const entry of Object.values(STATUS)) expect(entry.colour).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("summaryLine", () => {
  it("says the count you give for what waits on you, so it agrees with the panel", () => {
    expect(summaryLine([agent("a", "idle")], 1)).toBe("0 working · 1 needs you · 1 free");
    expect(summaryLine([agent("a", "idle")], 3)).toBe("0 working · 3 need you · 1 free");
    // The panel's own count of working threads wins over counting teammates: one teammate may hold several threads.
    expect(summaryLine([agent("a", "calling_tool")], 0, ["5 working", "3 in review"])).toBe(
      "5 working · 3 in review · 0 need you · 0 free",
    );
  });

  it('reads "2 working · 1 needs you · 5 free"', () => {
    const team = [
      agent("a", "calling_tool"),
      agent("b", "calling_tool"),
      agent("c", "blocked"),
      ...["d", "e", "f", "g", "h"].map((id) => agent(id, "idle")),
    ];

    expect(summaryLine(team)).toBe("2 working · 1 needs you · 5 free");
  });

  it("counts thinking and handing off as working, done as free, and adds who is off shift only when someone is", () => {
    const team = [
      agent("a", "thinking"),
      agent("b", "handoff"),
      agent("c", "done"),
      agent("d", "clocked_out"),
    ];

    expect(summaryLine(team)).toBe("2 working · 0 need you · 1 free · 1 off shift");
  });
});

describe("replied", () => {
  it('A reply waits for you: "Replied" in teal, in its own For you group, not Needs you', () => {
    expect(STATUS.replied).toEqual({ word: "Replied", colour: "#14a3a3", group: "for-you" });
  });

  it("does not count replies in the summary: the panel's rows say who has an answer", () => {
    const team = [agent("a", "replied"), agent("b", "idle")];

    expect(summaryLine(team)).toBe("0 working · 0 need you · 1 free");
  });

  it("lists a reply above a finished or free agent, below anyone still working", () => {
    const sorted = byUrgency([agent("a", "idle"), agent("b", "replied"), agent("c", "thinking")]);

    expect(sorted.map((x) => x.agentId)).toEqual(["c", "b", "a"]);
  });
});

describe("byUrgency", () => {
  it("lists the agent waiting for you above the one using a tool", () => {
    const sorted = byUrgency([agent("builder", "calling_tool"), agent("reviewer", "blocked")]);

    expect(sorted.map((a) => a.agentId)).toEqual(["reviewer", "builder"]);
  });

  it("keeps roster order between agents with the same status, and leaves the input alone", () => {
    const team = [agent("b", "idle"), agent("a", "idle"), agent("c", "thinking")];

    expect(byUrgency(team).map((a) => a.agentId)).toEqual(["c", "b", "a"]);
    expect(team.map((a) => a.agentId)).toEqual(["b", "a", "c"]);
  });
});
