import { describe, expect, it } from "vitest";
import { applyEvent, emptyEngineState } from "./engine.ts";
import { PROJECT_MEMORY_MS, projectsHeard } from "./projects-heard.ts";
import type { AgentEvent } from "../events/index.ts";
import type { Roster } from "./ports.ts";

const NOW = Date.UTC(2026, 11, 7, 12, 0);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let counter = 0;
const note = (project: string, agoMs: number, agentId = "builder", sessionId = "s1"): AgentEvent => ({
  eventId: `e${String((counter += 1))}`,
  agentId,
  sessionId,
  project,
  type: "tool_started",
  occurredAt: new Date(NOW - agoMs).toISOString(),
  source: "claude_code_hook",
});
const engineOf = (...events: AgentEvent[]) => events.reduce(applyEvent, emptyEngineState());

describe("projectsHeard", () => {
  it("lists each project once, with when its latest note arrived, newest first", () => {
    const engine = engineOf(
      note("website", 5 * HOUR, "builder", "s0"),
      note("parks-and-recs", 2 * HOUR),
      note("parks-and-recs", 3 * HOUR, "reviewer", "s2"),
      note("parks-and-recs", 1 * HOUR, "builder", "s3"),
    );

    expect(projectsHeard(engine, NOW)).toEqual([
      { name: "parks-and-recs", lastNoteAt: NOW - 1 * HOUR },
      { name: "website", lastNoteAt: NOW - 5 * HOUR },
    ]);
  });

  it("A project nobody is in right now is still listed (that is the point)", () => {
    const engine = engineOf(note("parks-and-recs", 2 * HOUR));

    expect(projectsHeard(engine, NOW).map((p) => p.name)).toEqual(["parks-and-recs"]);
  });

  it("An old project: leaves the list after 30 days", () => {
    const engine = engineOf(note("budget-app", 31 * DAY), note("website", 29 * DAY));

    expect(projectsHeard(engine, NOW).map((p) => p.name)).toEqual(["website"]);
    expect(PROJECT_MEMORY_MS).toBe(30 * DAY);
  });

  it("is empty before any note", () => {
    expect(projectsHeard(emptyEngineState(), NOW)).toEqual([]);
  });

  it("breaks ties by name so the order never flickers", () => {
    const engine = engineOf(note("zoo", HOUR), note("apple", HOUR, "reviewer", "s2"));

    expect(projectsHeard(engine, NOW).map((p) => p.name)).toEqual(["apple", "zoo"]);
  });

  it("lists work with no project name under its agent's area", () => {
    const roster: Roster = { agents: () => [{ id: "inbox-manager", scheduled: true, area: "Email" }] };
    const engine = engineOf(
      note("unknown", HOUR, "inbox-manager", "mail"),
      note("unknown", 2 * HOUR, "builder", "b"),
    );

    expect(projectsHeard(engine, NOW, roster).map((p) => p.name)).toEqual(["Email", "unknown"]);
  });
});
