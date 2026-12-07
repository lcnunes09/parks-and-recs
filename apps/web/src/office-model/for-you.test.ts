import { describe, expect, it } from "vitest";
import { forYou, seenKey } from "./for-you.ts";
import type { AgentView } from "@parks-and-recs/core";

const T = Date.UTC(2026, 11, 5, 18, 0);
const agent = (agentId: string, state: AgentView["state"], since?: number): AgentView => ({
  agentId,
  state,
  ...(since === undefined ? {} : { since }),
});

describe("forYou", () => {
  it("A reply waits for you: lists replied agents only, the longest waiting first", () => {
    const team = [agent("a", "replied", T + 2), agent("b", "blocked", T), agent("c", "replied", T + 1)];

    expect(forYou(team, new Set()).map((x) => x.agentId)).toEqual(["c", "a"]);
  });

  it("Got it: leaves out a reply you have seen, and shows the next reply from the same agent again", () => {
    const seen = new Set([seenKey(agent("a", "replied", T))]);

    expect(forYou([agent("a", "replied", T)], seen)).toEqual([]);
    expect(forYou([agent("a", "replied", T + 60_000)], seen).map((x) => x.agentId)).toEqual(["a"]);
  });
});
