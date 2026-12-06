import { describe, expect, it } from "vitest";
import { needsYou, PROJECT_COLOURS, projectColour, projectsView } from "./projects.ts";
import type { AgentView } from "@parks-and-recs/core";

describe("projectsView", () => {
  it("lists who is working in each project, and how many asks wait there", () => {
    const team: AgentView[] = [
      { agentId: "builder", state: "calling_tool", tool: "Edit", project: "website" },
      { agentId: "reviewer", state: "blocked", project: "parks-and-recs" },
    ];

    expect(projectsView(team)).toEqual([
      {
        name: "parks-and-recs",
        waiting: 1,
        agents: [{ agentId: "reviewer", doing: "Needs your OK" }],
      },
      { name: "website", waiting: 0, agents: [{ agentId: "builder", doing: "Editing a file" }] },
    ]);
  });

  it("keeps a project the office has heard of even when nobody works in it right now", () => {
    const team: AgentView[] = [
      { agentId: "builder", state: "idle", project: "website" },
      { agentId: "qa-tester", state: "idle" },
    ];

    expect(projectsView(team)).toEqual([{ name: "website", waiting: 0, agents: [] }]);
  });

  it("puts busier projects first, then sorts by name", () => {
    const team: AgentView[] = [
      { agentId: "a", state: "thinking", project: "zoo" },
      { agentId: "b", state: "thinking", project: "zoo" },
      { agentId: "c", state: "thinking", project: "apple" },
      { agentId: "d", state: "done", project: "mango" },
      { agentId: "e", state: "done", project: "banana" },
    ];

    expect(projectsView(team).map((p) => p.name)).toEqual(["zoo", "apple", "banana", "mango"]);
  });
});

describe("needsYou", () => {
  it("lists every agent waiting for your OK, longest wait first", () => {
    const team: AgentView[] = [
      { agentId: "builder", state: "blocked", project: "website", since: 2_000 },
      { agentId: "qa-tester", state: "calling_tool", project: "website" },
      { agentId: "reviewer", state: "blocked", project: "parks-and-recs", since: 1_000 },
    ];

    expect(needsYou(team)).toEqual([
      { agentId: "reviewer", project: "parks-and-recs", since: 1_000 },
      { agentId: "builder", project: "website", since: 2_000 },
    ]);
  });

  it("is empty when nobody is waiting", () => {
    expect(needsYou([{ agentId: "builder", state: "idle" }])).toEqual([]);
  });

  it("puts asks with an unknown start last, and leaves out what it does not know", () => {
    const team: AgentView[] = [
      { agentId: "x", state: "blocked" },
      { agentId: "y", state: "blocked", since: 5 },
    ];

    expect(needsYou(team)).toEqual([{ agentId: "y", since: 5 }, { agentId: "x" }]);
  });
});

describe("projectColour", () => {
  it("gives each project the same soft colour every time, from a fixed set", () => {
    expect(projectColour("website")).toBe(projectColour("website"));
    expect(PROJECT_COLOURS).toContain(projectColour("parks-and-recs"));
    expect(
      new Set(["website", "inbox", "parks-and-recs", "budget-app"].map(projectColour)).size,
    ).toBeGreaterThan(1);
  });
});
