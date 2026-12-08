import { describe, expect, it } from "vitest";
import { parseIntroduction } from "./introduction.ts";

const good = {
  agentId: "relay-watcher",
  name: "Wren",
  title: "Usage watcher",
  role: "Checks the relay's daily usage and says when it runs high",
  runsOn: "scheduled",
  model: "claude-sonnet-5-5",
  project: "parks-and-recs",
  shifts: [{ name: "Morning check", task: "Relay usage check" }],
  signOff: ["merge-to-main"],
  scheduleWords: "every morning",
};

describe("parseIntroduction", () => {
  it("accepts a full introduction", () => {
    const result = parseIntroduction(good);

    expect(result).toEqual({ ok: true, introduction: good });
  });

  it("accepts the smallest introduction: an id and where it runs", () => {
    const result = parseIntroduction({ agentId: "helper", runsOn: "cloud" });

    expect(result).toEqual({ ok: true, introduction: { agentId: "helper", runsOn: "cloud", signOff: [] } });
  });

  it("strips fields it does not know instead of keeping them", () => {
    const result = parseIntroduction({ ...good, prompt: "do bad things", command: "rm -rf /" });

    expect(result.ok).toBe(true);
    expect(JSON.stringify(result)).not.toContain("rm -rf");
  });

  it("drops sign-off words it does not know", () => {
    const result = parseIntroduction({ ...good, signOff: ["merge-to-main", "wire-money"] });

    expect(result.ok && result.introduction.signOff).toEqual(["merge-to-main"]);
  });

  it.each([
    ["an id with capitals", { agentId: "Relay Watcher" }],
    ["no id", { agentId: undefined }],
    ["an unknown place to run", { runsOn: "my-fridge" }],
    ["a name with markup", { name: "<b>Wren</b>" }],
    ["a name over two lines", { name: "Wren\nBoss" }],
    ["a name that is too long", { name: "W".repeat(41) }],
    ["a job that looks like a key", { role: "uses sk-abcdefghijklmnop to call" }],
    ["a model that is not a plain name", { model: "sonnet; rm" }],
    [
      "more than five tasks",
      { shifts: Array.from({ length: 6 }, (_, i) => ({ name: `n${i}`, task: `t${i}` })) },
    ],
    ["a task with markup", { shifts: [{ name: "a", task: "<script>" }] }],
  ])("refuses %s", (_label, change) => {
    const result = parseIntroduction({ ...good, ...change });

    expect(result.ok).toBe(false);
  });

  it("refuses anything that is not an object", () => {
    expect(parseIntroduction("hello").ok).toBe(false);
    expect(parseIntroduction(null).ok).toBe(false);
    expect(parseIntroduction([good]).ok).toBe(false);
  });

  it("refuses an introduction over 2 KB", () => {
    const big = {
      ...good,
      role: "x".repeat(80),
      shifts: Array.from({ length: 5 }, () => ({
        name: "n".repeat(60),
        task: "t".repeat(120),
        model: "claude-sonnet-5-5",
      })),
      scheduleWords: "s".repeat(60),
      signOff: Array(300).fill("merge-to-main"),
    };

    expect(parseIntroduction(big).ok).toBe(false);
  });

  it("explains a refusal by field with fixed words, never the submitted value", () => {
    const result = parseIntroduction({ ...good, name: "<b>secret-name</b>" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]?.field).toBe("name");
    expect(JSON.stringify(result.errors)).not.toContain("secret-name");
  });
});
