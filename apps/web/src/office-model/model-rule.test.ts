import { describe, expect, it } from "vitest";
import {
  approvalWords,
  isModelRules,
  modelChip,
  modelLine,
  NO_MODEL_RULES,
  RULE_WORDS,
  shiftLines,
  whereToChange,
  type ModelRules,
} from "./model-rule.ts";

const sonnet = { id: "claude-sonnet-5-5", source: "team-default" } as const;
const rules: ModelRules = {
  approvals: [{ agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
  alerts: [{ agentId: "generalist", model: "claude-opus-5-5", where: "session" }],
};

describe("the house rule in words", () => {
  it("Reading the rule", () => {
    expect(RULE_WORDS).toBe("House rule: everyone works on Sonnet 5.5. Opus or Fable needs your OK.");
  });
});

describe("modelChip (spec: Each agent's model is easy to see)", () => {
  it("Team row: shows the model in plain words, and that it follows the rule", () => {
    expect(
      modelChip({ agentId: "spec-writer", model: "claude-sonnet-5-5", member: {} }, NO_MODEL_RULES),
    ).toEqual({
      words: "Sonnet 5.5",
      state: "ok",
    });
  });

  it("uses the roster's model when the agent is not working", () => {
    expect(modelChip({ agentId: "qa-tester", member: { model: sonnet } }, NO_MODEL_RULES)).toEqual({
      words: "Sonnet 5.5",
      state: "ok",
    });
  });

  it("marks a model you approved, and one you did not, in words", () => {
    expect(modelChip({ agentId: "builder", model: "claude-opus-5-5", member: {} }, rules)).toEqual({
      words: "Opus 5.5",
      state: "approved",
    });
    expect(modelChip({ agentId: "generalist", model: "claude-opus-5-5", member: {} }, rules)).toEqual({
      words: "Not approved: Opus 5.5",
      state: "not-approved",
    });
  });

  it("shows no chip when nobody said which model", () => {
    expect(modelChip({ agentId: "x", member: {} }, NO_MODEL_RULES)).toBeUndefined();
  });
});

describe("modelLine (the card's Model line)", () => {
  it("Missing model: says the team default", () => {
    expect(modelLine({ agentId: "qa-tester", member: { model: sonnet } }, NO_MODEL_RULES)).toBe(
      "Sonnet 5.5 (team default)",
    );
  });

  it("Approved model: says when you approved it", () => {
    expect(modelLine({ agentId: "builder", model: "claude-opus-5-5", member: {} }, rules)).toMatch(
      /^Opus 5\.5 \(approved by you, .+8\)$/,
    );
  });

  it("says when the roster sets the agent's own model, and when it breaks the rule", () => {
    expect(
      modelLine(
        { agentId: "a", member: { model: { id: "claude-haiku-5-5", source: "agent" } } },
        NO_MODEL_RULES,
      ),
    ).toBe("Haiku 5.5 (set for this agent)");
    expect(modelLine({ agentId: "generalist", model: "claude-opus-5-5", member: {} }, rules)).toBe(
      "Opus 5.5 (not approved)",
    );
    expect(modelLine({ agentId: "x", member: {} }, NO_MODEL_RULES)).toBe("Not reported");
  });

  it("lists each shift's model for a scheduled agent", () => {
    const shifts = [
      { name: "Calendly check", task: "Calendly email watch", model: sonnet },
      {
        name: "Promo sweep",
        task: "Promo sender filter",
        model: { id: "claude-haiku-5-5", source: "agent" } as const,
      },
    ];
    expect(shiftLines({ agentId: "inbox-manager", member: { shifts } }, NO_MODEL_RULES)).toEqual([
      "Calendly check: Sonnet 5.5 (team default)",
      "Promo sweep: Haiku 5.5 (set for this shift)",
    ]);
  });
});

describe("whereToChange (spec: The office never stops the work)", () => {
  it("says where the model is set, in words", () => {
    expect(whereToChange({ agentId: "generalist", model: "m", where: "session" }, "Sam")).toBe(
      "Change it in this session: use /model",
    );
    expect(
      whereToChange(
        { agentId: "inbox-manager", model: "m", where: "shift", shift: "Calendly check" },
        "Otto",
      ),
    ).toBe("Change it in Otto's scheduled task for Calendly check");
    expect(whereToChange({ agentId: "builder", model: "m", where: "roster" }, "Leo")).toBe(
      "Change it in the team roster, on Leo's line",
    );
  });
});

describe("approvalWords", () => {
  it("Standing approvals: Leo may use Opus 5.5, approved Dec 8", () => {
    expect(approvalWords(rules.approvals[0] as ModelRules["approvals"][number], "Leo")).toMatch(
      /^Leo may use Opus 5\.5, approved .+8$/,
    );
  });
});

describe("isModelRules", () => {
  it("keeps only the expected shape", () => {
    expect(isModelRules(rules)).toBe(true);
    expect(isModelRules({ approvals: [], alerts: [{ agentId: 1 }] })).toBe(false);
    expect(isModelRules({ approvals: "x", alerts: [] })).toBe(false);
    expect(isModelRules(null)).toBe(false);
  });
});

describe("outside tools (spec: Codex model on the card)", () => {
  const remy = { agentId: "codex", model: "gpt-5.3-codex", member: { kind: "codex-session" } };

  it("shows Codex's model as a plain fact, never 'Not approved': the house rule is for the Claude team", () => {
    expect(modelChip(remy, NO_MODEL_RULES)).toEqual({ words: "gpt-5.3-codex", state: "ok" });
  });

  it("says on the card who reported the model, and that the Sonnet 5.5 rule is for the Claude team", () => {
    expect(modelLine(remy, NO_MODEL_RULES)).toBe(
      "gpt-5.3-codex (reported by OpenAI Codex; the Sonnet 5.5 rule is for the Claude team)",
    );
  });

  it("still judges a Claude agent by the rule", () => {
    expect(
      modelChip({ agentId: "generalist", model: "gpt-5.3-codex", member: {} }, NO_MODEL_RULES)?.state,
    ).toBe("not-approved");
  });
});
