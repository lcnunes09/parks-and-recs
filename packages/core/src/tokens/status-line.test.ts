import { describe, expect, it } from "vitest";
import { statusLineOwner } from "./status-line.ts";

const OURS =
  '"/usr/bin/node" "/home/me/.parks-and-recs/current/packages/hooks/src/plan-line.ts" parks-and-recs-reporter';

describe("statusLineOwner", () => {
  it.each([
    ["no settings file", undefined, "none"],
    ["an empty file", "  ", "none"],
    ["settings without a status line", JSON.stringify({ model: "sonnet" }), "none"],
    ["the office's line", JSON.stringify({ statusLine: { type: "command", command: OURS } }), "ours"],
    [
      "your own line",
      JSON.stringify({ statusLine: { type: "command", command: "~/bin/my-line.sh" } }),
      "theirs",
    ],
    [
      "your own line that only mentions the tag",
      JSON.stringify({ statusLine: { type: "command", command: "echo parks-and-recs-reporter" } }),
      "theirs",
    ],
    ["a file that is not JSON", "{ nope", "theirs"],
    ["a file that is a list", "[]", "theirs"],
  ])("%s", (_name, text, owner) => {
    expect(statusLineOwner(text)).toBe(owner);
  });
});
