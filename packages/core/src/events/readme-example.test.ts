import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { parseAgentEvent } from "./parse-agent-event.ts";

it("the example in the events README parses", () => {
  const readme = readFileSync(new URL("./README.md", import.meta.url), "utf8");
  const match = /<!-- example:start -->\s*```json\n([\s\S]*?)```/.exec(readme);
  expect(match?.[1]).toBeDefined();
  expect(parseAgentEvent(JSON.parse(match?.[1] ?? "")).ok).toBe(true);
});
