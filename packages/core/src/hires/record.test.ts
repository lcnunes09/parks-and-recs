import { describe, expect, it } from "vitest";
import { parseHireRecord } from "./record.ts";

const good = {
  agentId: "watcher",
  status: "hired",
  name: "Wren",
  introduction: { agentId: "watcher", runsOn: "cloud" },
  look: { skin: "#f1c9a5", hair: "#2b1b12", style: "bun", accessory: "none", shirt: "#2f8a5b" },
  desk: ["mug", "plant"],
  funBudget: false,
};

describe("parseHireRecord", () => {
  it("accepts what the office stores and fills the sign-off default", () => {
    const result = parseHireRecord(good);

    expect(result.ok && result.record.introduction.signOff).toEqual([]);
    expect(result.ok && result.record.name).toBe("Wren");
  });

  it.each([
    ["an unknown status", { status: "boss" }],
    ["a name with markup", { name: "<i>x</i>" }],
    ["an id that differs from the introduction's", { agentId: "other" }],
    ["a look colour that is not hex", { look: { skin: "url(evil)" } }],
    ["an unknown desk item", { desk: ["bomb"] }],
    ["too many desk items", { desk: ["mug", "plant", "cactus", "photo"] }],
  ])("refuses %s", (_label, change) => {
    expect(parseHireRecord({ ...good, ...change }).ok).toBe(false);
  });

  it("drops fields it does not know", () => {
    const result = parseHireRecord({ ...good, secret: "x" });

    expect(result.ok && "secret" in result.record).toBe(false);
  });
});
