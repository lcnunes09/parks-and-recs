import { describe, expect, it } from "vitest";
import { describePublish } from "./publish-status.ts";

const LINE = "curl -fsSL https://relay.example.dev/setup | sh";
const base = { line: LINE, knownLine: LINE, unchanged: true, keyCreated: false, n: 4, showLine: false };

describe("describePublish", () => {
  it("says there is nothing to do, in one line, when the line is the one you were shown", () => {
    const text = describePublish(base);
    expect(text).toMatch(/^Nothing to do\./);
    expect(text.split("\n")).toHaveLength(1);
    expect(text).not.toContain(LINE);
  });

  it("says the same when only the reporter changed, because cloud threads fetch it themselves", () => {
    const text = describePublish({ ...base, unchanged: false });
    expect(text).toMatch(/^Nothing to paste\./);
    expect(text).not.toContain(LINE);
    expect(text.split("\n")).toHaveLength(1);
  });

  it("prints the line only when asked", () => {
    const text = describePublish({ ...base, showLine: true });
    expect(text).toContain(LINE);
    expect(text).toMatch(/^Nothing to do\./);
  });

  it("gives the one step, with the line, when a new key was made", () => {
    const text = describePublish({ ...base, keyCreated: true });
    expect(text).toMatch(/Paste/);
    expect(text).toContain(LINE);
  });

  it("gives the one step, with the line, when the line differs from the one you were shown", () => {
    const text = describePublish({ ...base, knownLine: "an older line" });
    expect(text).toMatch(/changed/);
    expect(text).toContain(LINE);
  });

  it("shows the line the first time and says honestly the office cannot tell if it is pasted", () => {
    const text = describePublish({ ...base, knownLine: undefined });
    expect(text).toContain(LINE);
    expect(text).toMatch(/cannot see/i);
  });
});
