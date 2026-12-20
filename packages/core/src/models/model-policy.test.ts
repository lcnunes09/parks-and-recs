import { describe, expect, it } from "vitest";
import {
  ALLOWED_FAMILIES,
  TEAM_DEFAULT_MODEL,
  modelFamily,
  modelWords,
  sameModel,
  tierOf,
  verdict,
} from "./model-policy.ts";

describe("modelFamily", () => {
  it.each([
    ["claude-sonnet-5-5", "sonnet", "5.5"],
    ["claude-fable-5-2", "fable", "5.2"],
    ["claude-opus-5", "opus", "5"],
    ["claude-opus-5-5[1m]", "opus", "5.5"],
    ["claude-haiku-4-5-20251001", "haiku", "4.5"],
    ["sonnet", "sonnet", undefined],
    ["Opus", "opus", undefined],
  ])("reads %s as %s %s", (id, family, version) => {
    expect(modelFamily(id)).toEqual(version === undefined ? { family } : { family, version });
  });

  it.each(["gpt-5", "claude-mystery-5", "claude-sonnet-x", "", "claude-sonnet-5-5-extra-bits"])(
    "does not guess the family of %j",
    (id) => {
      expect(modelFamily(id)).toEqual({ family: "unknown" });
    },
  );
});

describe("tierOf (the house rule)", () => {
  it("allows Sonnet and the smaller Haiku without asking", () => {
    expect(tierOf("claude-sonnet-5-5")).toBe("allowed");
    expect(tierOf("claude-haiku-5-5")).toBe("allowed");
    expect(tierOf("sonnet")).toBe("allowed");
  });

  it("needs your OK for Opus and Fable, any version", () => {
    expect(tierOf("claude-opus-5-5")).toBe("needs-ok");
    expect(tierOf("claude-opus-4-8[1m]")).toBe("needs-ok");
    expect(tierOf("claude-fable-5-2")).toBe("needs-ok");
    expect(tierOf("fable")).toBe("needs-ok");
  });

  it("treats a model it does not recognise as needing your OK (fails closed)", () => {
    expect(tierOf("claude-mystery-9")).toBe("needs-ok");
    expect(tierOf("")).toBe("needs-ok");
  });

  it("keeps the allowed list in one place, and the team default follows the rule", () => {
    expect([...ALLOWED_FAMILIES]).toEqual(["sonnet", "haiku"]);
    expect(TEAM_DEFAULT_MODEL).toBe("claude-sonnet-5-5");
    expect(tierOf(TEAM_DEFAULT_MODEL)).toBe("allowed");
  });
});

describe("modelWords", () => {
  it.each([
    ["claude-opus-5", "Opus 5"],
    ["claude-fable-5-2", "Fable 5.2"],
    ["claude-sonnet-5-5[1m]", "Sonnet 5.5"],
    ["claude-haiku-4-5-20251001", "Haiku 4.5"],
    ["sonnet", "Sonnet"],
  ])("says %s as %s", (id, words) => {
    expect(modelWords(id)).toBe(words);
  });

  it("shows an id it does not know as it is, never a guess", () => {
    expect(modelWords("claude-mystery-9")).toBe("claude-mystery-9");
  });
});

describe("sameModel", () => {
  it("matches the same family and version, whatever the suffix", () => {
    expect(sameModel("claude-opus-5-5", "claude-opus-5-5[1m]")).toBe(true);
    expect(sameModel("claude-opus-5-5", "claude-opus-5")).toBe(false);
    expect(sameModel("claude-opus-5-5", "claude-fable-5-5")).toBe(false);
  });

  it("matches unknown ids only letter for letter", () => {
    expect(sameModel("claude-mystery-9", "claude-mystery-9")).toBe(true);
    expect(sameModel("claude-mystery-9", "claude-mystery-8")).toBe(false);
  });
});

describe("verdict", () => {
  const forAgent = [
    { scope: "agent", key: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" },
  ] as const;
  const builder = { agentId: "builder" };

  it("passes an allowed model by the rule", () => {
    expect(verdict(builder, "claude-sonnet-5-5", [])).toEqual({ ok: true, source: "rule" });
  });

  it("passes a bigger model only with that teammate's standing approval", () => {
    expect(verdict(builder, "claude-opus-5-5[1m]", forAgent)).toEqual({
      ok: true,
      source: "approval",
      approvedOn: "2026-12-08",
      scope: "agent",
    });
    expect(verdict({ agentId: "reviewer" }, "claude-opus-5-5", forAgent)).toEqual({ ok: false });
  });

  it("asks again for a newer version than the one you approved", () => {
    expect(verdict(builder, "claude-opus-6", forAgent)).toEqual({ ok: false });
  });

  it("refuses Fable with no approval", () => {
    expect(verdict({ agentId: "inbox-manager" }, "claude-fable-5-2", [])).toEqual({ ok: false });
  });

  describe("scopes (Standing approvals)", () => {
    const thread = [
      { scope: "thread", key: "s1", model: "claude-opus-5-5", approvedOn: "2026-12-20" },
    ] as const;
    const project = [
      { scope: "project", key: "next-game", model: "claude-opus-5-5", approvedOn: "2026-12-20" },
    ] as const;

    it("a thread approval covers that thread only", () => {
      expect(verdict({ agentId: "a", sessionId: "s1" }, "claude-opus-5-5", thread).ok).toBe(true);
      expect(verdict({ agentId: "a", sessionId: "s2" }, "claude-opus-5-5", thread).ok).toBe(false);
    });

    it("a project approval covers every thread of that project, also later ones", () => {
      expect(
        verdict({ agentId: "a", sessionId: "s1", project: "next-game" }, "claude-opus-5-5", project).ok,
      ).toBe(true);
      expect(
        verdict({ agentId: "b", sessionId: "s9", project: "next-game" }, "claude-opus-5-5", project).ok,
      ).toBe(true);
      expect(
        verdict({ agentId: "a", sessionId: "s1", project: "other" }, "claude-opus-5-5", project).ok,
      ).toBe(false);
    });

    it("an unknown thread or project never matches a thread or project approval (fails closed)", () => {
      expect(verdict({ agentId: "a" }, "claude-opus-5-5", [...thread, ...project]).ok).toBe(false);
    });

    it("a newer version asks again, whatever the scope", () => {
      expect(verdict({ agentId: "a", sessionId: "s1" }, "claude-opus-6", thread).ok).toBe(false);
    });
  });
});
