import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseRoster } from "./roster.ts";

describe("parseRoster", () => {
  it("reads each agent's id and marks scheduled task groups", () => {
    const text = [
      "version: 1",
      "agents:",
      "  - id: builder # the one who builds",
      "    kind: claude-code-subagent",
      "    sign_off: [merge-to-main]",
      "  - id: inbox-manager",
      "    kind: scheduled-task-group",
      "    shifts:",
      "      - name: Daily report",
    ].join("\n");

    expect(parseRoster(text)).toEqual([
      { id: "builder", scheduled: false },
      { id: "inbox-manager", scheduled: true },
    ]);
  });

  it("reads the real team roster", () => {
    const text = readFileSync(new URL("../../../../team/roster.yaml", import.meta.url), "utf8");
    const agents = parseRoster(text);

    expect(agents.map((a) => a.id)).toContain("builder");
    expect(agents.find((a) => a.id === "inbox-manager")?.scheduled).toBe(true);
  });

  it("refuses an id that is not a plain name", () => {
    expect(() => parseRoster("agents:\n  - id: <script>\n")).toThrow(/roster/);
  });

  it("refuses a roster with no agents", () => {
    expect(() => parseRoster("version: 1\n")).toThrow(/no agents/);
  });
});
