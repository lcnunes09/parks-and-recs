import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ModelRules } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";
import { NeedsYouTray } from "./NeedsYouTray.tsx";
import { TeamList } from "./TeamList.tsx";
import { TokensTab } from "./TokensTab.tsx";
import { CEO_LOOK, BUDGET_OFF } from "../office-model/index.ts";

/** Spec: model-rules. Every place says the rule the same way, and words always go with colour. */

const NOW = Date.UTC(2026, 11, 8, 17, 30);
const SONNET = { id: "claude-sonnet-5-5", source: "team-default" as const };

type Member = AgentRow["member"];
const withModel = (
  r: AgentRow,
  model: NonNullable<Member["model"]>,
  shifts?: NonNullable<Member["shifts"]>,
): AgentRow => ({
  ...r,
  member: { ...r.member, model, ...(shifts === undefined ? {} : { shifts }) },
});

const sam = withModel(
  named("generalist", "Sam", "Generalist", { state: "thinking", model: "claude-fable-5-2" }),
  SONNET,
);
const leo = withModel(
  named("builder", "Leo", "Builder", { state: "idle", model: "claude-opus-5-5" }),
  SONNET,
);
const iris = withModel(named("spec-writer", "Iris", "Spec writer", { state: "idle" }), SONNET);
const otto = withModel(named("inbox", "Otto", "Inbox manager", { state: "idle" }), SONNET, [
  { name: "Calendly check", task: "trig_a", model: SONNET },
  { name: "Promo sweep", task: "trig_b", model: { id: "claude-haiku-5-5", source: "agent" } },
]);
const rows = [sam, leo, iris, otto];

const RULES: ModelRules = {
  approvals: [{ agentId: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
  alerts: [{ agentId: "generalist", model: "claude-fable-5-2", where: "session" }],
};

describe("Team list", () => {
  it("gives each agent a model chip, red with words when not approved, without the house rule line", () => {
    render(
      <TeamList
        rows={rows}
        now={NOW}
        onSelect={() => undefined}
        ceoLook={CEO_LOOK}
        onOpenYou={() => undefined}
        modelRules={RULES}
      />,
    );

    expect(screen.queryByText(/House rule/)).toBeNull();
    expect(screen.getByText("Not approved: Fable 5.2").className).toContain("mchip-not-approved");
    expect(screen.getByText("Opus 5.5").className).toContain("mchip-approved");
    expect(screen.getAllByText("Sonnet 5.5")[0]?.className).toContain("mchip-ok");
  });
});

describe("Needs you", () => {
  const question = { id: "q1", agentId: "spec-writer", tool: "UseModel", preview: "claude-fable-5-2" };

  it("asks before a helper starts on a bigger model: Approve once, Always for the agent, or Deny", () => {
    const onAnswer = vi.fn();
    render(
      <NeedsYouTray
        rows={rows}
        now={NOW}
        onShow={() => undefined}
        questions={[question]}
        onAnswer={onAnswer}
      />,
    );

    expect(screen.getByText("Iris wants to use Fable 5.2 for a helper")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Approve once" }));
    fireEvent.click(screen.getByRole("button", { name: "Always for Iris" }));
    fireEvent.click(screen.getByRole("button", { name: "Deny" }));

    expect(onAnswer.mock.calls).toEqual([
      ["q1", "allow"],
      ["q1", "allow", true],
      ["q1", "deny"],
    ]);
  });

  it("shows no model question when answering from the office is off (Claude Code asks instead)", () => {
    render(<NeedsYouTray rows={rows} now={NOW} onShow={() => undefined} questions={[question]} />);
    expect(screen.queryByText(/wants to use/)).toBeNull();
    expect(screen.getByText("Nothing needs you right now")).toBeDefined();
  });

  it("lists an alert with Approve, and Keep the rule says where to change it without stopping anything", () => {
    const onModelAction = vi.fn();
    render(
      <NeedsYouTray
        rows={rows}
        now={NOW}
        onShow={() => undefined}
        modelRules={RULES}
        onModelAction={onModelAction}
      />,
    );

    expect(screen.getByText("Sam is running on Fable 5.2, which you have not approved")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onModelAction).toHaveBeenCalledWith("approve", "generalist", "claude-fable-5-2");

    fireEvent.click(screen.getByRole("button", { name: "Keep the rule" }));
    expect(screen.getByText("Change it in this session: use /model")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("shows a model alert in the same shape as a gate: face, name and project (spec: polish-office-ux)", () => {
    const working = [{ ...sam, project: "parks-and-recs" }, leo, iris, otto];
    render(
      <NeedsYouTray
        rows={working}
        now={NOW}
        onShow={() => undefined}
        modelRules={RULES}
        onModelAction={vi.fn()}
      />,
    );

    const alert = screen.getByRole("list", { name: "Models" }).querySelector(".malert") as HTMLElement;
    expect(alert.querySelector(".avatar")).not.toBeNull();
    expect(within(alert).getByText("parks-and-recs")).toBeDefined();
  });

  it("words roster and shift alerts, and hides Approve when the office cannot take it", () => {
    render(
      <NeedsYouTray
        rows={rows}
        now={NOW}
        onShow={() => undefined}
        modelRules={{
          approvals: [],
          alerts: [
            { agentId: "builder", model: "claude-opus-5-5", where: "roster" },
            { agentId: "inbox", model: "claude-fable-5-2", where: "shift", shift: "Daily report" },
          ],
        }}
      />,
    );

    expect(screen.getByText("The roster sets Opus 5.5 for Leo, which you have not approved")).toBeDefined();
    expect(
      screen.getByText("Otto's Daily report is set to Fable 5.2, which you have not approved"),
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });
});

describe("Control tower", () => {
  it("shows a banner while something breaks the rule, chips, and your approvals with Remove, without the house rule line", () => {
    const onModelAction = vi.fn();
    render(
      <ControlTowerTab
        rows={rows}
        now={NOW}
        onSelect={() => undefined}
        modelRules={RULES}
        onModelAction={onModelAction}
      />,
    );

    expect(screen.getByRole("alert").textContent).toBe(
      "1 agent is on a model you have not approved. See Needs you.",
    );
    expect(screen.getByText("Not approved: Fable 5.2")).toBeDefined();
    expect(screen.queryByText(/House rule/)).toBeNull();
    const approvals = screen.getByRole("region", { name: "Your model approvals" });
    expect(within(approvals).getByText(/Leo may use Opus 5.5, approved/)).toBeDefined();
    fireEvent.click(within(approvals).getByRole("button", { name: "Remove" }));
    expect(onModelAction).toHaveBeenCalledWith("remove", "builder", "claude-opus-5-5");
  });

  it("says when there are no approvals, counts several alerts, and keeps the plain words for an unknown model", () => {
    render(
      <ControlTowerTab
        rows={[named("qa", "Rosa", "QA tester", { state: "idle" }), ...rows]}
        now={NOW}
        onSelect={() => undefined}
        modelRules={{
          approvals: [],
          alerts: [...RULES.alerts, { agentId: "builder", model: "claude-opus-5-5", where: "session" }],
        }}
      />,
    );

    expect(screen.getByRole("alert").textContent).toBe(
      "2 things run on a model you have not approved. See Needs you.",
    );
    expect(screen.getByText("None. Everyone follows the house rule.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
  });
});

describe("Board, card and Tokens", () => {
  it("puts the chip on the Board", () => {
    render(<BoardTab rows={rows} now={NOW} onSelect={() => undefined} modelRules={RULES} />);
    expect(screen.getByText("Not approved: Fable 5.2")).toBeDefined();
  });

  it("says on the card where the model comes from, with a line per shift", () => {
    render(<AgentCard row={otto} now={NOW} onClose={() => undefined} modelRules={RULES} />);

    const how = screen.getByRole("region", { name: "How it runs" });
    expect(within(how).getByText("Not reported (set in the roster: Sonnet 5.5, team default)")).toBeDefined();
    expect(within(how).getByText("Promo sweep: Haiku 5.5 (set for this shift)")).toBeDefined();
  });

  it("lists every agent's model in Tokens, and names the model of the fun lines", () => {
    render(<TokensTab budget={BUDGET_OFF} rows={rows} modelRules={RULES} />);

    const models = screen.getByRole("region", { name: "Models" });
    expect(within(models).getByText("Not approved: Fable 5.2")).toBeDefined();
    expect(within(models).getByText(/Fun lines: Haiku 5.5/)).toBeDefined();
  });
});
