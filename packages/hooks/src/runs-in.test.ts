import { describe, expect, it } from "vitest";
import { runsInFrom } from "./runs-in.ts";

describe("runsInFrom", () => {
  it("knows a cloud session from CLAUDE_CODE_REMOTE", () => {
    expect(runsInFrom({ CLAUDE_CODE_REMOTE: "true" })).toBe("cloud");
  });

  it("Remote Control: knows a session you reach from your phone while Remote Control is connected", () => {
    expect(runsInFrom({ CLAUDE_CODE_BRIDGE_SESSION_ID: "session_abc", CLAUDE_CODE_ENTRYPOINT: "cli" })).toBe(
      "remote-control",
    );
  });

  it.each([
    ["cli", "terminal"],
    ["claude-desktop", "desktop"],
    ["claude-vscode", "editor"],
    ["claude-jetbrains", "editor"],
  ] as const)("reads the undocumented entry point %s as %s, best effort", (entrypoint, place) => {
    expect(runsInFrom({ CLAUDE_CODE_ENTRYPOINT: entrypoint })).toBe(place);
  });

  it("leaves where it runs out rather than guess", () => {
    expect(runsInFrom({})).toBeUndefined();
    expect(runsInFrom({ CLAUDE_CODE_ENTRYPOINT: "sdk-ts" })).toBeUndefined();
    expect(runsInFrom({ CLAUDE_CODE_REMOTE: "yes" })).toBeUndefined();
    expect(runsInFrom({ CLAUDE_CODE_BRIDGE_SESSION_ID: "" })).toBeUndefined();
  });
});
