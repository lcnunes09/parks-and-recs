import { describe, expect, it } from "vitest";
import {
  admit,
  freeName,
  hiredRosterAgents,
  lookFor,
  MAX_HIRED,
  MAX_WAITING,
  type HireRecord,
} from "./hires.ts";
import { parseIntroduction } from "./introduction.ts";

const intro = (agentId: string, extra: Record<string, unknown> = {}) => {
  const parsed = parseIntroduction({ agentId, runsOn: "scheduled", ...extra });
  if (!parsed.ok) throw new Error("bad fixture");
  return parsed.introduction;
};
const record = (agentId: string, status: HireRecord["status"], name = agentId): HireRecord => ({
  agentId,
  status,
  name,
  introduction: intro(agentId),
  funBudget: false,
});

describe("freeName", () => {
  it("keeps the creator's name when nobody has it", () => {
    expect(freeName("Wren", ["Sam"])).toEqual({ name: "Wren", changed: false });
  });

  it("proposes a free name when the name is taken, ignoring capitals", () => {
    const result = freeName("sam", ["Sam", "Iris"]);

    expect(result.changed).toBe(true);
    expect(["Sam", "Iris"]).not.toContain(result.name);
  });

  it("gives a free name when none was suggested", () => {
    expect(freeName(undefined, []).name.length).toBeGreaterThan(0);
  });
});

describe("admit", () => {
  it("makes a waiting request, with a free name if the creator's is taken", () => {
    const result = admit([], intro("watcher", { name: "Sam" }), ["Sam"]);

    expect(result.ok && result.record.status).toBe("pending");
    expect(result.ok && result.record.name).not.toBe("Sam");
    expect(result.ok && result.nameChanged).toBe(true);
  });

  it("defines MAX_HIRED = 12 and MAX_WAITING = 5", () => {
    expect(MAX_HIRED).toBe(12);
    expect(MAX_WAITING).toBe(5);
  });

  it("refuses a sixth waiting request without evicting the five existing ones", () => {
    const waiting = Array.from({ length: MAX_WAITING }, (_, i) => record(`w${String(i)}`, "pending"));

    const result = admit(waiting, intro("sixth"), []);

    expect(result).toEqual({ ok: false, reason: "too-many-waiting" });
  });

  it("replaces an existing waiting request even when five are already waiting", () => {
    const waiting = Array.from({ length: MAX_WAITING }, (_, i) => record(`w${String(i)}`, "pending"));

    const result = admit(waiting, intro("w0", { title: "Updated" }), []);

    expect(result.ok && result.record.status).toBe("pending");
    expect(result.ok && result.record.introduction.title).toBe("Updated");
  });

  it("replaces a waiting request from the same agent instead of adding a second", () => {
    const result = admit([record("watcher", "pending")], intro("watcher", { title: "Newer" }), []);

    expect(result.ok && result.record.introduction.title).toBe("Newer");
  });

  it("lets a declined agent introduce itself again", () => {
    expect(admit([record("a", "declined")], intro("a"), []).ok).toBe(true);
  });

  it("refuses an introduction from an agent already hired or let go", () => {
    expect(admit([record("a", "hired")], intro("a"), [])).toEqual({ ok: false, reason: "already-known" });
    expect(admit([record("a", "retired")], intro("a"), [])).toEqual({ ok: false, reason: "already-known" });
  });
});

describe("lookFor", () => {
  it("is the same every time for one agent", () => {
    expect(lookFor("watcher", [])).toEqual(lookFor("watcher", []));
  });

  it("never matches a look already in the office", () => {
    const first = lookFor("watcher", []);

    expect(lookFor("watcher", [first])).not.toEqual(first);
  });
});

describe("hiredRosterAgents", () => {
  it("marks a hire as new until it has reported", () => {
    const hired = [record("a", "hired"), record("b", "hired")];

    const agents = hiredRosterAgents(hired, "claude-sonnet-5-5", new Set(["b"]));

    expect(agents.map((a) => [a.id, a.newHire])).toEqual([
      ["a", true],
      ["b", undefined],
    ]);
  });

  it("lists only hired agents, as team members with the hired kind and the team model by default", () => {
    const agents = hiredRosterAgents(
      [
        { ...record("a", "hired", "Wren"), introduction: intro("a", { title: "Watcher", area: "Ops" }) },
        record("b", "pending"),
        record("c", "retired"),
      ],
      "claude-sonnet-5-5",
    );

    expect(agents).toHaveLength(1);
    expect(agents[0]).toMatchObject({
      id: "a",
      kind: "hired-agent",
      name: "Wren",
      title: "Watcher",
      scheduled: true,
      area: "Ops",
      model: { id: "claude-sonnet-5-5", source: "team-default" },
    });
  });

  it("marks a hire that runs in the cloud or on a computer as not scheduled, with its own model", () => {
    const agents = hiredRosterAgents(
      [{ ...record("a", "hired"), introduction: intro("a", { runsOn: "cloud", model: "claude-haiku-5-5" }) }],
      "claude-sonnet-5-5",
    );

    expect(agents[0]).toMatchObject({ scheduled: false, model: { id: "claude-haiku-5-5", source: "agent" } });
  });
});
