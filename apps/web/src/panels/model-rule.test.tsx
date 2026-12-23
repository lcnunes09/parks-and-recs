import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NO_MODEL_RULES, type ModelRules } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";
import { ModelChip, ModelNeeds, ModelNotes } from "./ModelRule.tsx";
import { TokensTab } from "./TokensTab.tsx";
import { BUDGET_OFF } from "../office-model/index.ts";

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
  approvals: [{ scope: "agent", key: "builder", model: "claude-opus-5-5", approvedOn: "2026-12-08" }],
  alerts: [{ agentId: "generalist", model: "claude-fable-5-2", where: "session", runs: "local" }],
  sessions: {},
};

describe("Model chip", () => {
  it("gives each agent a chip, calm with words when not approved, without the house rule line", () => {
    render(
      <ul>
        {rows.map((r) => (
          <li key={r.agentId}>
            <ModelChip row={r} rules={RULES} />
          </li>
        ))}
      </ul>,
    );

    expect(screen.queryByText(/House rule/)).toBeNull();
    expect(screen.getByText("Fable 5.2 · not approved").className).toContain("mchip-not-approved");
    expect(screen.getByText("Opus 5.5").className).toContain("mchip-approved");
    expect(screen.getAllByText("Sonnet 5.5")[0]?.className).toContain("mchip-ok");
  });
});

describe("Model asks in Needs you", () => {
  const question = {
    id: "q1",
    agentId: "spec-writer",
    sessionId: "s1",
    tool: "UseModel",
    preview: "claude-fable-5-2",
  };

  it("asks before a helper starts on a bigger model: once, for this thread, or don't start it", () => {
    const onAnswer = vi.fn();
    render(
      <ModelNeeds
        rows={[{ ...iris, sessionName: "Plan the tour" }, ...rows]}
        questions={[question]}
        onAnswer={onAnswer}
      />,
    );

    expect(screen.getByText("Iris wants to start a helper on Fable 5.2")).toBeDefined();
    expect(screen.getByText("Plan the tour")).toBeDefined();
    expect(screen.getByText("If you do nothing, it does not start.")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Allow this helper once" }));
    fireEvent.click(screen.getByRole("button", { name: "Allow Fable 5.2 for this thread" }));
    fireEvent.click(screen.getByRole("button", { name: "Don't start it" }));

    expect(onAnswer.mock.calls).toEqual([
      ["q1", "allow"],
      ["q1", "allow", "thread"],
      ["q1", "deny"],
    ]);
    expect(screen.queryByText(/Always for/)).toBeNull();
  });

  it("shows no model question when answering from the office is off (Claude Code asks instead)", () => {
    render(<ModelNeeds rows={rows} questions={[question]} onAnswer={undefined} />);
    expect(screen.queryByText(/wants to start/)).toBeNull();
  });

  it("a question is waiting on you: it carries the waiting mark the count and the cap read", () => {
    render(<ModelNeeds rows={rows} questions={[question]} onAnswer={vi.fn()} />);
    expect(screen.getByRole("list", { name: "Model questions" }).hasAttribute("data-waiting")).toBe(true);
  });
});

describe("Models group (spec: A small warning for a different model)", () => {
  const warning = (over: Partial<ModelRules["alerts"][number]> = {}): ModelRules["alerts"][number] => ({
    agentId: "generalist",
    model: "claude-opus-5-5",
    where: "session",
    runs: "local",
    sessionId: "s1",
    project: "next-game",
    ...over,
  });
  const nova = {
    ...sam,
    project: "next-game",
    sessionName: "Sync visibility",
    pullRequest: "me/next-game#12",
  };

  // Dismissals are remembered on this computer only; every test starts with none.
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("says only which thread uses which model, that it is not your default, and offers Dismiss", () => {
    render(<ModelNotes rows={[nova, leo]} alerts={[warning()]} />);
    const group = screen.getByRole("region", { name: "Models" });
    expect(within(group).getByText("1 warning")).toBeDefined();
    expect(within(group).getByText("Sync visibility")).toBeDefined();
    expect(within(group).getByText("next-game")).toBeDefined();
    expect(within(group).getByRole("link", { name: "PR 12" }).getAttribute("href")).toBe(
      "https://github.com/me/next-game/pull/12",
    );
    expect(within(group).getByText("Using Opus 5.5, not your default Sonnet 5.5")).toBeDefined();
    expect(
      within(group)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Dismiss"]);
  });

  it("has one help line, but no Copy, no allow button, no plan-limit line and no 'nothing stopped' line", () => {
    render(<ModelNotes rows={[nova]} alerts={[warning({ runs: "cloud" })]} />);
    const text = screen.getByRole("region", { name: "Models" }).textContent;
    expect(text).not.toMatch(/plan limit|nothing (is|has) stopped|switch this thread|Saved in|Allow|Copy/i);
    expect(screen.queryByText("How to switch it back")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("says where to change the model for each of the four places, under the Using line", () => {
    const cases = [
      [warning({ runs: "cloud" }), "Change it in the project's settings or the model picker in the thread."],
      [warning({ runs: "local" }), "Change it with /model in that session."],
      [
        warning({ where: "shift", shift: "Calendly check", runs: "task", agentId: "inbox" }),
        "Change it in that task's settings.",
      ],
      [warning({ where: "roster", runs: "roster", agentId: "builder" }), "Change it in the team roster."],
    ] as const;
    for (const [alert, words] of cases) {
      const { unmount } = render(<ModelNotes rows={rows} alerts={[alert]} />);
      const line = screen.getByText(words);
      expect(line.tagName).toBe("SPAN");
      expect(line.closest("button")).toBeNull();
      expect(line.className).toContain("where-line");
      unmount();
    }
  });

  it("hides the help line with the rest of the warning on Dismiss", () => {
    const { container } = render(<ModelNotes rows={[nova]} alerts={[warning({ runs: "local" })]} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(container.textContent).toBe("");
  });

  it("is not in Needs you: no waiting mark, so it never counts toward the cap or the number", () => {
    render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    expect(screen.getByRole("region", { name: "Models" }).closest("[data-waiting]")).toBeNull();
    expect(screen.getByRole("region", { name: "Models" }).querySelector("[data-waiting]")).toBeNull();
  });

  it("reads Untitled session for a thread with no title", () => {
    const { sessionName: _title, ...untitled } = nova;
    render(<ModelNotes rows={[untitled]} alerts={[warning()]} />);
    expect(screen.getByText("Untitled session")).toBeDefined();
  });

  it("a shift or the roster says Set to, not Using", () => {
    const shift = warning({
      where: "shift",
      shift: "Calendly check",
      model: "claude-fable-5-2",
      runs: "task",
    });
    const roster = warning({ where: "roster", runs: "roster", agentId: "builder" });
    render(<ModelNotes rows={rows} alerts={[shift, roster]} />);
    expect(screen.getByText("Set to Fable 5.2, not your default Sonnet 5.5")).toBeDefined();
    expect(screen.getByText("Set to Opus 5.5, not your default Sonnet 5.5")).toBeDefined();
  });

  it("Dismiss hides that warning, records nothing, and the group goes away when none is left", () => {
    const { container } = render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(container.textContent).toBe("");
  });

  it("Dismiss leaves another thread's warning showing", () => {
    render(
      <ModelNotes
        rows={[nova, leo]}
        alerts={[warning(), warning({ agentId: "builder", sessionId: "s2" })]}
      />,
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Dismiss" })[0] as HTMLElement);
    expect(screen.getAllByRole("button", { name: "Dismiss" })).toHaveLength(1);
    expect(screen.getByText("1 warning")).toBeDefined();
  });

  it("a dismissed thread that moves to another model gets a new warning", () => {
    const { rerender } = render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    rerender(<ModelNotes rows={[nova]} alerts={[warning({ model: "claude-fable-5-2" })]} />);
    expect(screen.getByText("Using Fable 5.2, not your default Sonnet 5.5")).toBeDefined();
  });

  it("a dismissed warning that goes away and later comes back shows again", () => {
    const { rerender } = render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    // The office says there is nothing to warn about (a loaded list, just empty), then the same warning returns.
    rerender(<ModelNotes rows={[nova]} alerts={[]} />);
    rerender(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeDefined();
  });

  it("a shift set to a bigger model again after it was fixed warns again", () => {
    const shift = warning({
      where: "shift",
      shift: "Calendly check",
      model: "claude-fable-5-2",
      runs: "task",
    });
    const { rerender } = render(<ModelNotes rows={rows} alerts={[shift]} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    rerender(<ModelNotes rows={rows} alerts={[]} />);
    rerender(<ModelNotes rows={rows} alerts={[{ ...shift }]} />);
    expect(screen.getByText("Set to Fable 5.2, not your default Sonnet 5.5")).toBeDefined();
  });

  it("a list that has not arrived yet does not forget what you dismissed", () => {
    const first = render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    first.unmount();
    const { rerender, container } = render(<ModelNotes rows={[nova]} alerts={NO_MODEL_RULES.alerts} />);
    rerender(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    expect(container.textContent).toBe("");
  });

  it("a dismissal is remembered when the page is opened again", () => {
    const first = render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    first.unmount();
    const { container } = render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    expect(container.textContent).toBe("");
  });

  it("Three warnings: two show whole, the third waits behind Show 1 more, and the heading counts 3 warnings", () => {
    const alerts = [
      warning(),
      warning({ agentId: "builder", sessionId: "s2" }),
      warning({ agentId: "spec-writer", sessionId: "s3" }),
    ];
    render(<ModelNotes rows={rows} alerts={alerts} />);
    expect(screen.getByText("3 warnings")).toBeDefined();
    expect(screen.getAllByRole("button", { name: "Dismiss" })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Show 1 more" }));
    expect(screen.getAllByRole("button", { name: "Dismiss" })).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Show .* more/ })).toBeNull();
  });

  it("Nothing to warn about: no group, no empty heading, no zero", () => {
    const { container } = render(<ModelNotes rows={rows} alerts={[]} />);
    expect(container.textContent).toBe("");
  });

  it("shows a warning with a face, name and the teammate's role", () => {
    render(<ModelNotes rows={[nova]} alerts={[warning()]} />);
    const item = screen.getByRole("region", { name: "Models" }).querySelector(".mnote") as HTMLElement;
    expect(item.querySelector(".avatar")).not.toBeNull();
    expect(within(item).getByText("Sam")).toBeDefined();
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

    expect(screen.getByRole("status").textContent).toBe(
      "1 note about a model you have not approved. Nothing is stopped.",
    );
    expect(screen.getByText("Fable 5.2 · not approved")).toBeDefined();
    expect(screen.queryByText(/House rule/)).toBeNull();
    const approvals = screen.getByRole("region", { name: "Your model approvals" });
    expect(
      within(approvals).getByText(/Leo may use Opus 5.5 in every thread and shift, approved/),
    ).toBeDefined();
    fireEvent.click(within(approvals).getByRole("button", { name: "Remove" }));
    expect(onModelAction).toHaveBeenCalledWith({
      action: "remove",
      scope: "agent",
      key: "builder",
      model: "claude-opus-5-5",
    });
  });

  it("lists a thread approval and a project approval with their reach and Remove (spec: Standing approvals)", () => {
    const onModelAction = vi.fn();
    const nova = { ...sam, project: "next-game", projectKey: "next-game", sessionName: "Sync visibility" };
    render(
      <ControlTowerTab
        rows={[nova, ...rows.slice(1)]}
        now={NOW}
        onSelect={() => undefined}
        onModelAction={onModelAction}
        modelRules={{
          approvals: [
            { scope: "thread", key: "s1", model: "claude-opus-5-5", approvedOn: "2026-12-20" },
            { scope: "project", key: "next-game", model: "claude-opus-5-5", approvedOn: "2026-12-20" },
          ],
          alerts: [],
          sessions: { generalist: "s1" },
        }}
      />,
    );
    const approvals = screen.getByRole("region", { name: "Your model approvals" });
    expect(within(approvals).getByText(/Sync visibility may use Opus 5.5 until it ends/)).toBeDefined();
    expect(within(approvals).getByText(/Everything in next-game may use Opus 5.5/)).toBeDefined();
    fireEvent.click(within(approvals).getAllByRole("button", { name: "Remove" })[0] as HTMLElement);
    expect(onModelAction).toHaveBeenCalledWith({
      action: "remove",
      scope: "thread",
      key: "s1",
      model: "claude-opus-5-5",
    });
  });

  it("says when there are no approvals, counts several alerts, and keeps the plain words for an unknown model", () => {
    render(
      <ControlTowerTab
        rows={[named("qa", "Rosa", "QA tester", { state: "idle" }), ...rows]}
        now={NOW}
        onSelect={() => undefined}
        modelRules={{
          approvals: [],
          alerts: [
            ...RULES.alerts,
            { agentId: "builder", model: "claude-opus-5-5", where: "session", runs: "local" },
          ],
          sessions: {},
        }}
      />,
    );

    expect(screen.getByRole("status").textContent).toBe(
      "2 notes about models you have not approved. Nothing is stopped.",
    );
    expect(screen.getByText("None. Everyone follows the house rule.")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
  });
});

describe("Board, card and Tokens", () => {
  it("puts the chip on the Board", () => {
    render(<BoardTab rows={rows} now={NOW} onSelect={() => undefined} modelRules={RULES} />);
    expect(screen.getByText("Fable 5.2 · not approved")).toBeDefined();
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
    expect(within(models).getByText("Fable 5.2 · not approved")).toBeDefined();
    expect(within(models).getByText(/Fun lines: Haiku 5.5/)).toBeDefined();
  });
});
