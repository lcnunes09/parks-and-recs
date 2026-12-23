import { describe, expect, it } from "vitest";
import {
  MAX_REPORTED_AGENT_VERSION,
  REPORTED_AGENT_NAME,
  agentKeyOf,
  parseReportedAgent,
} from "./reported-agent.ts";

describe("the agent a thread reports (shared-agent-library)", () => {
  it("reads a plain name and a whole version together", () => {
    expect(parseReportedAgent("iOS builder@3")).toEqual({ name: "iOS builder", version: 3 });
    expect(parseReportedAgent("  ios-builder @ 12 ")).toEqual({ name: "ios-builder", version: 12 });
  });

  it.each([
    "iOS builder",
    "iOS builder@",
    "@3",
    "iOS builder@0",
    "iOS builder@1000001",
    "iOS builder@1.5",
    "<b>@3",
    "a@b@3",
  ])("gives nothing at all for %s (name and version stand or fall together)", (value) => {
    expect(parseReportedAgent(value)).toBeUndefined();
  });

  it("accepts the last version and refuses the next", () => {
    expect(parseReportedAgent(`x@${MAX_REPORTED_AGENT_VERSION}`)?.version).toBe(MAX_REPORTED_AGENT_VERSION);
    expect(parseReportedAgent(`x@${MAX_REPORTED_AGENT_VERSION + 1}`)).toBeUndefined();
  });

  it("limits the name to 40 plain characters", () => {
    expect(REPORTED_AGENT_NAME.test("a".repeat(40))).toBe(true);
    expect(REPORTED_AGENT_NAME.test("a".repeat(41))).toBe(false);
  });

  it("matches a name with any capitals and spacing, so a row finds its library agent", () => {
    expect(agentKeyOf("  iOS   Builder ")).toBe("ios builder");
    expect(agentKeyOf("ios builder")).toBe(agentKeyOf("iOS builder"));
  });
});
