import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { firstMessageOf, readFirstMessage } from "./first-message.ts";

const user = (content: unknown) => JSON.stringify({ type: "user", message: { role: "user", content } });

describe("firstMessageOf: the first thing the person's side said in a session log", () => {
  it("reads a plain text message", () => {
    expect(firstMessageOf(`${user("Role: Builder")}\n`)).toBe("Role: Builder");
  });

  it("joins the text parts of a message made of parts, and skips parts that are not text", () => {
    const log = user([
      { type: "text", text: "Role: Builder" },
      { type: "image", source: "x" },
      { type: "text", text: "Feature: fix-it" },
    ]);
    expect(firstMessageOf(log)).toBe("Role: Builder\nFeature: fix-it");
  });

  it("skips lines that are not messages from the person, and lines that are not JSON", () => {
    const log = [
      "not json",
      JSON.stringify({ type: "queue-operation" }),
      JSON.stringify({ type: "assistant" }),
      user("hi"),
    ].join("\n");
    expect(firstMessageOf(log)).toBe("hi");
  });

  it("ignores a last line that was cut off in the middle", () => {
    expect(firstMessageOf(`${user("first")}\n{"type":"user","mess`)).toBe("first");
  });

  it("gives nothing for an empty log or a message with no text", () => {
    expect(firstMessageOf("")).toBeUndefined();
    expect(firstMessageOf(user([{ type: "tool_result", content: "x" }]))).toBeUndefined();
  });
});

describe("readFirstMessage: only the session's own log, only its start", () => {
  let home: string;
  beforeEach(() => {
    home = mkdtempSync(join(tmpdir(), "first-message-"));
    mkdirSync(join(home, ".claude", "projects", "p"), { recursive: true });
  });
  afterEach(() => {
    rmSync(home, { recursive: true, force: true });
  });
  const log = (name: string, text: string) => {
    const path = join(home, ".claude", "projects", "p", name);
    writeFileSync(path, text);
    return path;
  };

  it("reads the first message of a log inside the Claude folder", () => {
    expect(readFirstMessage(log("a.jsonl", `${user("Role: Builder")}\n`), home)).toBe("Role: Builder");
  });

  it("reads a message longer than the part of the log it looks at only up to that part", () => {
    const long = `Role: Builder\nFeature: x\n${"y".repeat(400_000)}`;
    const read = readFirstMessage(log("b.jsonl", `${user(long)}\n`), home);
    expect(read?.startsWith("Role: Builder")).toBe(true);
  });

  it("refuses a path outside the Claude folder, a path that is not a log, and a missing file", () => {
    const outside = join(home, "other.jsonl");
    writeFileSync(outside, `${user("Role: Builder")}\n`);
    expect(readFirstMessage(outside, home)).toBeUndefined();
    expect(readFirstMessage(log("c.txt", user("Role: Builder")), home)).toBeUndefined();
    expect(readFirstMessage(join(home, ".claude", "projects", "p", "none.jsonl"), home)).toBeUndefined();
    expect(readFirstMessage(join(home, ".claude", "..", "other.jsonl"), home)).toBeUndefined();
    expect(readFirstMessage(undefined, home)).toBeUndefined();
  });
});
