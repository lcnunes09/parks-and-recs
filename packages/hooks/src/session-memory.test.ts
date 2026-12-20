import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { realSessionMemory } from "./session-memory.ts";

const folder = () => mkdtempSync(join(tmpdir(), "memory-"));

describe("the cloud thread's own memory of who it is (for release requests)", () => {
  it("keeps the session, project and role from the notes it sends, and reads them back", () => {
    const memory = realSessionMemory(folder());
    memory.remember({ sessionId: "abc-1", project: "project", role: "release keeper" });
    expect(memory.read()).toEqual({ sessionId: "abc-1", project: "project", role: "release keeper" });
  });

  it("keeps the role a later note did not repeat, for the same session", () => {
    const memory = realSessionMemory(folder());
    memory.remember({ sessionId: "abc-1", project: "project", role: "release keeper" });
    memory.remember({ sessionId: "abc-1", project: "project" });
    expect(memory.read()?.role).toBe("release keeper");
  });

  it("starts over for another session", () => {
    const memory = realSessionMemory(folder());
    memory.remember({ sessionId: "abc-1", project: "project", role: "builder" });
    memory.remember({ sessionId: "abc-2", project: "project" });
    expect(memory.read()).toEqual({ sessionId: "abc-2", project: "project" });
  });

  it("reads nothing before any note, and nothing from a file that is not ours", () => {
    const dir = folder();
    expect(realSessionMemory(dir).read()).toBeUndefined();
    writeFileSync(join(dir, "session.json"), '{"sessionId": "bad id with spaces", "project": 3}');
    expect(realSessionMemory(dir).read()).toBeUndefined();
    writeFileSync(join(dir, "session.json"), "not json");
    expect(realSessionMemory(dir).read()).toBeUndefined();
  });

  it("holds only the three plain facts, never anything else it is given", () => {
    const dir = folder();
    realSessionMemory(dir).remember({
      sessionId: "abc-1",
      project: "project",
      topic: "my private words",
    } as never);
    expect(readFileSync(join(dir, "session.json"), "utf8")).not.toContain("private");
  });
});
