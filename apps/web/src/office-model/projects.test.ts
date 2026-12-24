import { describe, expect, it } from "vitest";
import { lastWorkWords, needsYou, PROJECT_COLOURS, projectColour, projectsView } from "./projects.ts";
import type { AgentView, HeardProject } from "@parks-and-recs/core";

describe("projectsView", () => {
  it("lists who is working in each project, and how many asks wait there", () => {
    const team: AgentView[] = [
      { agentId: "builder", state: "calling_tool", tool: "Edit", project: "website" },
      { agentId: "reviewer", state: "blocked", project: "parks-and-recs" },
    ];

    expect(projectsView(team)).toEqual([
      {
        name: "parks-and-recs",
        key: "parks-and-recs",
        waiting: 1,
        agents: [{ agentId: "reviewer", doing: "Needs your OK" }],
      },
      {
        name: "website",
        key: "website",
        waiting: 0,
        agents: [{ agentId: "builder", doing: "Editing a file" }],
      },
    ]);
  });

  it("keeps a project the office has heard of even when nobody works in it right now", () => {
    const team: AgentView[] = [
      { agentId: "builder", state: "idle", project: "website" },
      { agentId: "qa-tester", state: "idle" },
    ];

    expect(projectsView(team)).toEqual([{ name: "website", key: "website", waiting: 0, agents: [] }]);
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

describe("projectsView with the projects the office has heard of (tidy-office-panels)", () => {
  const NOW = Date.UTC(2026, 11, 7, 12, 0);
  const HOUR = 3_600_000;
  const heard = (name: string, agoMs: number): HeardProject => ({ name, lastNoteAt: NOW - agoMs });

  it("A project nobody is in right now still shows, with when work last happened", () => {
    expect(projectsView([], [heard("parks-and-recs", 2 * HOUR)])).toEqual([
      { name: "parks-and-recs", key: "parks-and-recs", waiting: 0, agents: [], lastNoteAt: NOW - 2 * HOUR },
    ]);
  });

  it("merges heard projects with who is in each one now, busiest first, then newest work", () => {
    const team: AgentView[] = [
      { agentId: "builder", state: "calling_tool", tool: "Edit", project: "website" },
    ];

    const names = projectsView(team, [
      heard("old", 20 * HOUR),
      heard("parks-and-recs", HOUR),
      heard("website", HOUR),
    ]).map((p) => p.name);

    expect(names).toEqual(["website", "parks-and-recs", "old"]);
  });

  it("An old project: an idle agent's old project is not listed once the office has forgotten it", () => {
    const team: AgentView[] = [{ agentId: "builder", state: "idle", project: "budget-app" }];

    expect(projectsView(team, [heard("parks-and-recs", HOUR)]).map((p) => p.name)).toEqual([
      "parks-and-recs",
    ]);
  });

  it("still lists a project someone is working in, even if the office's list lags a moment", () => {
    const team: AgentView[] = [{ agentId: "builder", state: "thinking", project: "brand-new" }];

    expect(projectsView(team, []).map((p) => p.name)).toEqual(["brand-new"]);
  });

  it("an older office that sends no list keeps showing every project from the agents' rows", () => {
    const team: AgentView[] = [{ agentId: "builder", state: "idle", project: "website" }];

    expect(projectsView(team, undefined).map((p) => p.name)).toEqual(["website"]);
  });
});

describe("lastWorkWords", () => {
  const NOW = Date.UTC(2026, 11, 7, 12, 0);
  it.each([
    [30_000, "Last work just now"],
    [5 * 60_000, "Last work 5 min ago"],
    [2 * 3_600_000, "Last work 2 h ago"],
    [3 * 86_400_000, "Last work 3 d ago"],
  ])("%i ms ago reads %s", (ago, words) => {
    expect(lastWorkWords(NOW - ago, NOW)).toBe(words);
  });
});

describe("projectsView for work that is not code (tidy-office-panels)", () => {
  const heard: HeardProject[] = [
    { name: "Email", lastNoteAt: 5 },
    { name: "unknown", lastNoteAt: 4 },
  ];

  it("shows work with no project name as Other work, keyed by the office's own name", () => {
    expect(projectsView([], heard).map((p) => [p.name, p.key])).toEqual([
      ["Email", "Email"],
      ["Other work", "unknown"],
    ]);
  });

  it("shows the name you gave a project, for Other work too", () => {
    expect(
      projectsView([], heard, { unknown: "Taxes", Email: "My inbox" }).map((p) => [p.name, p.key]),
    ).toEqual([
      ["My inbox", "Email"],
      ["Taxes", "unknown"],
    ]);
  });

  it("puts an agent's work in its project by the office's name, even when the row shows your name", () => {
    const row = { agentId: "otto", state: "thinking" as const, project: "My inbox", projectKey: "Email" };

    expect(projectsView([row], heard, { Email: "My inbox" })[0]).toMatchObject({
      name: "My inbox",
      key: "Email",
      agents: [{ agentId: "otto" }],
    });
  });
});

describe("projectsView with a project shown under another (spec: match-project-name-and-titles)", () => {
  it("makes one card with one count out of both", () => {
    const team: AgentView[] = [
      { agentId: "a", state: "blocked", project: "next-game" },
      { agentId: "b", state: "blocked", project: "ng-cli" },
    ];

    const projects = projectsView(team, undefined, {}, { "ng-cli": "next-game" });

    expect(projects.map((p) => [p.key, p.waiting, p.agents.length])).toEqual([["next-game", 2, 2]]);
  });

  it("merges the office's own list of heard projects too, keeping the newest note", () => {
    const heard: HeardProject[] = [
      { name: "next-game", lastNoteAt: 10 },
      { name: "ng-cli", lastNoteAt: 20 },
    ];

    const projects = projectsView([], heard, {}, { "ng-cli": "next-game" });

    expect(projects.map((p) => [p.key, p.lastNoteAt])).toEqual([["next-game", 20]]);
  });

  it("lists the projects shown under a card, so the owner can undo", () => {
    const team: AgentView[] = [{ agentId: "b", state: "thinking", project: "ng-cli" }];

    const [card] = projectsView(team, undefined, {}, { "ng-cli": "next-game" });

    expect(card?.alsoShown).toEqual(["ng-cli"]);
  });
});
