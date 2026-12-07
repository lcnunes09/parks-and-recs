import { OFFICE_TAG, statusLineOwner } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { planLineCommand, withoutPlanLine, withPlanLine } from "./plan-line-settings.ts";
import { REPORTER_TAG } from "./settings.ts";

const LINE = planLineCommand("/usr/bin/node", "/home/me/.parks-and-recs/current");

describe("the office's status line in Claude Code's settings (spec: The office's status line)", () => {
  it("uses the same tag as the office's hooks", () => {
    expect(OFFICE_TAG).toBe(REPORTER_TAG);
  });

  it("is a quoted command the office recognises as its own", () => {
    expect(LINE).toBe(
      '"/usr/bin/node" "/home/me/.parks-and-recs/current/packages/hooks/src/plan-line.ts" parks-and-recs-reporter',
    );
    expect(statusLineOwner(withPlanLine(undefined, LINE))).toBe("ours");
  });

  it("Saying yes: adds the line and keeps the rest of your settings", () => {
    const text = withPlanLine(JSON.stringify({ model: "sonnet", hooks: {} }), LINE);
    expect(JSON.parse(text ?? "")).toEqual({
      model: "sonnet",
      hooks: {},
      statusLine: { type: "command", command: LINE, padding: 0 },
    });
  });

  it("You already have one: leaves your line alone", () => {
    const yours = JSON.stringify({ statusLine: { type: "command", command: "~/bin/my-line.sh" } });
    expect(withPlanLine(yours, LINE)).toBeUndefined();
  });

  it("changes nothing when the office's line is already there", () => {
    const ours = withPlanLine(undefined, LINE) ?? "";
    expect(withPlanLine(ours, LINE)).toBe(ours);
  });

  it("never writes over a file it cannot read", () => {
    expect(withPlanLine("{ nope", LINE)).toBeUndefined();
  });

  it("disconnecting removes only the office's line", () => {
    const ours = withPlanLine(JSON.stringify({ model: "sonnet" }), LINE) ?? "";
    expect(JSON.parse(withoutPlanLine(ours))).toEqual({ model: "sonnet" });
    const yours = `${JSON.stringify({ statusLine: { type: "command", command: "~/bin/my-line.sh" } }, null, 2)}\n`;
    expect(withoutPlanLine(yours)).toBe(yours);
    expect(withoutPlanLine("{ nope")).toBe("{ nope");
  });
});
