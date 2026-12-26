import { describe, expect, it } from "vitest";
import { rulesStatus } from "./rules-status.ts";

describe("the rules status of a project or a thread", () => {
  it("is current when the version read is the current one", () => {
    expect(rulesStatus(10, 10)).toEqual({ kind: "current", version: 10 });
  });

  it("is behind, by how many, when an older version was read", () => {
    expect(rulesStatus(8, 10)).toEqual({ kind: "behind", version: 8, by: 2 });
  });

  it("is not read when nothing was reported", () => {
    expect(rulesStatus(undefined, 10)).toEqual({ kind: "unread" });
  });

  it("counts a version newer than this office knows as current, never as behind", () => {
    expect(rulesStatus(11, 10)).toEqual({ kind: "current", version: 11 });
  });
});
