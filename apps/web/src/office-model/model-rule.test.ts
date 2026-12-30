import { describe, expect, it } from "vitest";
import {
  approvalWords,
  isModelRules,
  modelChip,
  modelLine,
  NO_MODEL_RULES,
  shiftLines,
  whereToChange,
  type ModelRules,
} from "./model-rule.ts";

const sonnet = { id: "claude-sonnet-5-5", source: "team-default" } as const;
const rules: ModelRules = {
  approvals: [{ scope: "agent", key: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
  alerts: [{ agentId: "generalist", model: "claude-opus-5-5", where: "session", runs: "local" }],
  sessions: {},
};
const OPUS = "claude-opus-5-5";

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
      words: "Opus 5.5 · not approved",
      state: "not-approved",
    });
  });

  it("a thread approval clears the chip of that thread only", () => {
    const withThread: ModelRules = {
      approvals: [{ scope: "thread", key: "s1", model: OPUS, approvedOn: "2026-12-20" }],
      alerts: [],
      sessions: { nova: "s1", leo: "s2" },
    };
    expect(modelChip({ agentId: "nova", model: OPUS, member: {} }, withThread)?.state).toBe("approved");
    expect(modelChip({ agentId: "leo", model: OPUS, member: {} }, withThread)?.state).toBe("not-approved");
  });

  it("a project approval clears the chip of every thread in that project", () => {
    const withProject: ModelRules = {
      approvals: [{ scope: "project", key: "next-game", model: OPUS, approvedOn: "2026-12-20" }],
      alerts: [],
      sessions: {},
    };
    const row = { agentId: "nova", model: OPUS, projectKey: "next-game", member: {} };
    expect(modelChip(row, withProject)?.state).toBe("approved");
    expect(modelChip({ ...row, projectKey: "other" }, withProject)?.state).toBe("not-approved");
  });

  it("shows no chip when nobody said which model", () => {
    expect(modelChip({ agentId: "x", member: {} }, NO_MODEL_RULES)).toBeUndefined();
  });
});

describe("modelLine (the card's Model line)", () => {
  it("Missing model: says Not reported, and only then what the roster sets, never as the running model", () => {
    expect(modelLine({ agentId: "qa-tester", member: { model: sonnet } }, NO_MODEL_RULES)).toBe(
      "Not reported (set in the roster: Sonnet 5.5, team default)",
    );
  });

  describe("one true model (spec: tidy-office-panels, The model)", () => {
    const cloudSam = {
      agentId: "generalist",
      member: { model: sonnet },
      work: {
        models: [
          { model: "claude-sonnet-5-5", today: 10 },
          { model: "claude-opus-5-5", today: 3_300_000 },
        ],
      },
    };

    it("takes the model from the session log when the hooks did not say, and says so", () => {
      expect(modelLine(cloudSam, NO_MODEL_RULES)).toBe("Opus 5.5 (from the session log)");
    });

    it("the chip, the alert and the card agree: Opus 5.5, not approved, never Sonnet", () => {
      expect(modelChip(cloudSam, rules)).toEqual({ words: "Opus 5.5 · not approved", state: "not-approved" });
      expect(modelLine(cloudSam, rules)).not.toContain("Sonnet");
    });

    it("prefers what the session reported over the log", () => {
      expect(modelLine({ ...cloudSam, model: "claude-haiku-5-5" }, NO_MODEL_RULES)).toMatch(/^Haiku 5\.5 \(/);
    });

    it("ignores log models that did no work today", () => {
      const quiet = { ...cloudSam, work: { models: [{ model: "claude-opus-5-5", today: 0 }] } };
      expect(modelLine(quiet, NO_MODEL_RULES)).toBe(
        "Not reported (set in the roster: Sonnet 5.5, team default)",
      );
    });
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
    ).toBe("Not reported (set in the roster: Haiku 5.5, set for this agent)");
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

describe("approvalWords (the Control tower's list)", () => {
  const approval = (scope: "thread" | "project" | "agent", key: string) =>
    ({ scope, key, model: OPUS, approvedOn: "2026-12-08" }) as const;

  it("says each approval with its reach", () => {
    expect(approvalWords(approval("thread", "s1"), "Sync visibility")).toMatch(
      /^Sync visibility may use Opus 5\.5 until it ends, approved .+8$/,
    );
    expect(approvalWords(approval("project", "next-game"), "next-game")).toMatch(
      /^Everything in next-game may use Opus 5\.5, approved .+8$/,
    );
    expect(approvalWords(approval("agent", "builder"), "Leo")).toMatch(
      /^Leo may use Opus 5\.5 in every thread and shift, approved .+8$/,
    );
  });
});

describe("isModelRules", () => {
  it("keeps only the expected shape", () => {
    expect(isModelRules(rules)).toBe(true);
    expect(isModelRules({ approvals: [], alerts: [{ agentId: 1 }], sessions: {} })).toBe(false);
    expect(
      isModelRules({
        approvals: [{ agentId: "builder", model: "m", approvedOn: "d" }],
        alerts: [],
        sessions: {},
      }),
    ).toBe(false);
    expect(isModelRules({ approvals: "x", alerts: [], sessions: {} })).toBe(false);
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

  it("exempts a shared teammate while its active session runs in Antigravity", () => {
    const leo = {
      agentId: "builder",
      model: "gemini-3-pro",
      outsideTool: "Antigravity",
      member: { kind: "claude-code-subagent" },
    };
    expect(modelChip(leo, NO_MODEL_RULES)).toEqual({ words: "gemini-3-pro", state: "ok" });
    expect(modelLine(leo, NO_MODEL_RULES)).toBe(
      "gemini-3-pro (reported by Antigravity; the Sonnet 5.5 rule is for the Claude team)",
    );
  });
});

describe("whereToChange (show-pr-status-always)", () => {
  it("gives four fixed help sentences, one for each place the model is set", () => {
    expect((["cloud", "local", "task", "roster"] as const).map(whereToChange)).toEqual([
      "Change it in the project's settings or the model picker in the thread.",
      "Change it with /model in that session.",
      "Change it in that task's settings.",
      "Change it in the team roster.",
    ]);
  });
});
