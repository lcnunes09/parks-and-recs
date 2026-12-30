import { describe, expect, it } from "vitest";
import { modelAlerts, type AlertTeamMember } from "./model-alerts.ts";

const sonnet = { id: "claude-sonnet-5-5", source: "team-default" } as const;
const team: AlertTeamMember[] = [
  { agentId: "generalist", model: sonnet },
  { agentId: "builder", model: sonnet },
  {
    agentId: "inbox-manager",
    model: sonnet,
    shifts: [
      { name: "Calendly check", task: "Calendly email watch", model: sonnet },
      {
        name: "Promo sweep",
        task: "Promo sender filter",
        model: { id: "claude-haiku-5-5", source: "agent" },
      },
    ],
  },
];

describe("modelAlerts (spec: Alert on a model you did not approve)", () => {
  it("raises nothing while everyone follows the rule", () => {
    expect(
      modelAlerts({ team, agents: [{ agentId: "builder", model: "claude-sonnet-5-5" }], approvals: [] }),
    ).toEqual([]);
  });

  it("A session switched model: alerts on a reported model you did not approve", () => {
    expect(
      modelAlerts({ team, agents: [{ agentId: "generalist", model: "claude-opus-5-5[1m]" }], approvals: [] }),
    ).toEqual([{ agentId: "generalist", model: "claude-opus-5-5[1m]", where: "session", runs: "local" }]);
  });

  it("Approve from the alert: a standing approval clears it", () => {
    const approvals = [
      { scope: "agent", key: "generalist", model: "claude-opus-5-5", approvedOn: "2026-12-08" },
    ] as const;
    expect(
      modelAlerts({ team, agents: [{ agentId: "generalist", model: "claude-opus-5-5" }], approvals }),
    ).toEqual([]);
  });

  it("A scheduled shift on Fable: alerts on a shift the roster sets to a model you did not approve", () => {
    const fable = { id: "claude-fable-5-2", source: "agent" } as const;
    const otto: AlertTeamMember = {
      agentId: "inbox-manager",
      model: sonnet,
      shifts: [{ name: "Calendly check", task: "Calendly email watch", model: fable }],
    };
    expect(modelAlerts({ team: [otto], agents: [], approvals: [] })).toEqual([
      {
        agentId: "inbox-manager",
        model: "claude-fable-5-2",
        where: "shift",
        shift: "Calendly check",
        runs: "task",
      },
    ]);
  });

  it("alerts on an agent the roster sets to Opus without your approval", () => {
    const leo: AlertTeamMember = { agentId: "builder", model: { id: "claude-opus-5-5", source: "agent" } };
    expect(modelAlerts({ team: [leo], agents: [], approvals: [] })).toEqual([
      { agentId: "builder", model: "claude-opus-5-5", where: "roster", runs: "roster" },
    ]);
  });

  it("alerts on helpers and cloud work that are not on the roster too", () => {
    expect(
      modelAlerts({ team, agents: [{ agentId: "cloud-theo", model: "claude-fable-5-2" }], approvals: [] }),
    ).toEqual([{ agentId: "cloud-theo", model: "claude-fable-5-2", where: "session", runs: "local" }]);
  });

  it("does not alert when a session did not report its model", () => {
    expect(modelAlerts({ team, agents: [{ agentId: "builder" }], approvals: [] })).toEqual([]);
  });

  it("Codex model on the card: a model Codex reported is never judged by the Claude team's rule", () => {
    const withRemy: AlertTeamMember[] = [...team, { agentId: "codex", kind: "codex-session" }];
    expect(
      modelAlerts({ team: withRemy, agents: [{ agentId: "codex", model: "gpt-5.3-codex" }], approvals: [] }),
    ).toEqual([]);
  });

  it("exempts a shared teammate while its active session runs in Antigravity, then judges it again in Claude", () => {
    expect(
      modelAlerts({
        team,
        agents: [
          { agentId: "builder", model: "gemini-pro", outsideTool: "Antigravity" },
          { agentId: "generalist", model: "claude-opus-5-5" },
        ],
        approvals: [],
      }),
    ).toEqual([{ agentId: "generalist", model: "claude-opus-5-5", where: "session", runs: "local" }]);
  });

  it("still alerts on a Claude agent next to the Codex teammate", () => {
    const withRemy: AlertTeamMember[] = [...team, { agentId: "codex", kind: "codex-session" }];
    expect(
      modelAlerts({
        team: withRemy,
        agents: [
          { agentId: "codex", model: "gpt-5.3-codex" },
          { agentId: "builder", model: "claude-opus-5-5" },
        ],
        approvals: [],
      }),
    ).toEqual([{ agentId: "builder", model: "claude-opus-5-5", where: "session", runs: "local" }]);
  });

  describe("what a note needs (calm model note)", () => {
    it("carries the thread, project and where it runs, for a session", () => {
      expect(
        modelAlerts({
          team,
          agents: [
            {
              agentId: "builder",
              model: "claude-opus-5-5",
              sessionId: "s1",
              project: "next-game",
              runsIn: "cloud",
            },
          ],
          approvals: [],
        }),
      ).toEqual([
        {
          agentId: "builder",
          model: "claude-opus-5-5",
          where: "session",
          sessionId: "s1",
          project: "next-game",
          runs: "cloud",
        },
      ]);
    });

    it("says a session without a known place runs on this computer", () => {
      const [note] = modelAlerts({
        team,
        agents: [{ agentId: "builder", model: "claude-opus-5-5", sessionId: "s1" }],
        approvals: [],
      });
      expect(note?.runs).toBe("local");
    });

    it("says a shift is a scheduled task and the roster is the roster", () => {
      const fable = { id: "claude-fable-5-2", source: "agent" } as const;
      const leo: AlertTeamMember = { agentId: "builder", model: fable };
      const otto: AlertTeamMember = {
        agentId: "inbox-manager",
        model: sonnet,
        shifts: [{ name: "Calendly check", task: "Calendly email watch", model: fable }],
      };
      const notes = modelAlerts({ team: [leo, otto], agents: [], approvals: [] });
      expect(notes.map((n) => n.runs)).toEqual(["roster", "task"]);
    });

    it("a thread approval clears only that thread's note", () => {
      const approvals = [
        { scope: "thread", key: "s1", model: "claude-opus-5-5", approvedOn: "2026-12-20" },
      ] as const;
      const notes = modelAlerts({
        team,
        agents: [
          { agentId: "builder", model: "claude-opus-5-5", sessionId: "s1" },
          { agentId: "generalist", model: "claude-opus-5-5", sessionId: "s2" },
        ],
        approvals,
      });
      expect(notes.map((n) => n.agentId)).toEqual(["generalist"]);
    });

    it("a project approval clears every note of that project", () => {
      const approvals = [
        { scope: "project", key: "next-game", model: "claude-opus-5-5", approvedOn: "2026-12-20" },
      ] as const;
      const notes = modelAlerts({
        team,
        agents: [
          { agentId: "builder", model: "claude-opus-5-5", sessionId: "s1", project: "next-game" },
          { agentId: "generalist", model: "claude-opus-5-5", sessionId: "s2", project: "next-game" },
        ],
        approvals,
      });
      expect(notes).toEqual([]);
    });
  });
});
