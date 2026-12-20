import { describe, expect, it } from "vitest";
import {
  allowChoices,
  approvalWords,
  isModelRules,
  switchBackHelp,
  threadsCovered,
  modelChip,
  modelLine,
  NO_MODEL_RULES,
  shiftLines,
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

describe("switchBackHelp (spec: Help for switching back, never a fake fix)", () => {
  const session = { agentId: "nova", model: OPUS, where: "session", runs: "local" } as const;

  it("Local session: says to type /model, and Copy puts exactly /model on the clipboard", () => {
    expect(switchBackHelp(session, "Nova")).toEqual([
      { text: "In that thread, type /model and choose Sonnet 5.5", copy: "/model" },
    ]);
  });

  it("Cloud thread: also offers the fixed message, and says it only works if the thread can switch itself", () => {
    const [local, message] = switchBackHelp({ ...session, runs: "cloud" }, "Nova");
    expect(local?.copy).toBe("/model");
    expect(message).toEqual({
      text: "Or paste this message into the thread. It works only if the thread can switch its own model.",
      copy: "Please switch this thread to Sonnet 5.5.",
      quote: "Please switch this thread to Sonnet 5.5.",
    });
  });

  it("Scheduled shift: names the task, and has no Copy", () => {
    expect(
      switchBackHelp(
        {
          agentId: "inbox-manager",
          model: "claude-fable-5-2",
          where: "shift",
          shift: "Calendly check",
          runs: "task",
        },
        "Otto",
      ),
    ).toEqual([{ text: "Open Otto's scheduled task for Calendly check and set the model to Sonnet 5.5" }]);
  });

  it("Roster: says where, and has no Copy, because /model belongs to Claude Code", () => {
    expect(
      switchBackHelp({ agentId: "builder", model: OPUS, where: "roster", runs: "roster" }, "Leo"),
    ).toEqual([{ text: "Change it in the team roster, on Leo's line" }]);
  });

  it("never builds the copied words from anything but fixed text", () => {
    const hostile = { ...session, runs: "cloud", agentId: "x</b>" } as const;
    const copies = switchBackHelp(hostile, "<script>").flatMap((step) =>
      step.copy === undefined ? [] : [step.copy],
    );
    expect(copies).toEqual(["/model", "Please switch this thread to Sonnet 5.5."]);
  });
});

describe("allowChoices (spec: Buttons that change something)", () => {
  const nova = {
    agentId: "nova",
    model: OPUS,
    where: "session",
    runs: "local",
    sessionId: "s1",
    project: "next-game",
  } as const;
  const leo = { ...nova, agentId: "leo", sessionId: "s2" } as const;

  it("a session note offers this thread and its project, each with the model and reach in the label", () => {
    expect(allowChoices(nova, [nova], "Nova", "next-game")).toEqual([
      { scope: "thread", label: "Allow Opus 5.5 for this thread" },
      { scope: "project", label: "Allow Opus 5.5 for next-game", covers: undefined },
    ]);
  });

  it("the project button says how many threads it covers, and shows on the first note only", () => {
    const both = [nova, leo];
    expect(allowChoices(nova, both, "Nova", "next-game")[1]).toEqual({
      scope: "project",
      label: "Allow Opus 5.5 for next-game",
      covers: "covers 2 threads",
    });
    expect(allowChoices(leo, both, "Leo", "next-game").map((c) => c.scope)).toEqual(["thread"]);
  });

  it("a shift or the roster offers the teammate", () => {
    const shift = {
      agentId: "inbox-manager",
      model: "claude-fable-5-2",
      where: "shift",
      shift: "Calendly check",
      runs: "task",
    } as const;
    expect(allowChoices(shift, [shift], "Otto", undefined)).toEqual([
      { scope: "agent", label: "Allow Fable 5.2 for Otto" },
    ]);
  });

  it("a session whose thread the office cannot tell offers the teammate instead", () => {
    const unknown = { agentId: "nova", model: OPUS, where: "session", runs: "local" } as const;
    expect(allowChoices(unknown, [unknown], "Nova", undefined)).toEqual([
      { scope: "agent", label: "Allow Opus 5.5 for Nova" },
    ]);
  });

  it("there is no hide and no keep-the-rule choice", () => {
    const labels = allowChoices(nova, [nova], "Nova", "next-game").map((c) => c.label.toLowerCase());
    expect(labels.join()).not.toMatch(/hide|keep|dismiss/);
  });
});

describe("threadsCovered", () => {
  it("counts the threads of one project on the same model", () => {
    const a = {
      agentId: "a",
      model: OPUS,
      where: "session",
      runs: "local",
      sessionId: "1",
      project: "p",
    } as const;
    const b = { ...a, agentId: "b", sessionId: "2" } as const;
    const c = { ...a, agentId: "c", sessionId: "3", project: "q" } as const;
    expect(threadsCovered(a, [a, b, c])).toBe(2);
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
});
