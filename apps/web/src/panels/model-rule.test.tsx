import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ModelRules } from "../office-model/index.ts";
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

describe("Models group (spec: A calm note for a model you did not approve)", () => {
  const note = (over: Partial<ModelRules["alerts"][number]> = {}): ModelRules["alerts"][number] => ({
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
  const copy = vi.fn();

  it("What a note says: thread, project, pull request, what it uses and the rule, and that nothing stopped", () => {
    render(<ModelNotes rows={[nova, leo]} alerts={[note()]} onModelAction={vi.fn()} copyText={copy} />);
    const group = screen.getByRole("region", { name: "Models" });
    expect(within(group).getByText("1 note")).toBeDefined();
    expect(within(group).getByText("Nothing is stopped.")).toBeDefined();
    expect(within(group).getByText("Sync visibility")).toBeDefined();
    expect(within(group).getByText("next-game")).toBeDefined();
    expect(within(group).getByRole("link", { name: "PR 12" }).getAttribute("href")).toBe(
      "https://github.com/me/next-game/pull/12",
    );
    expect(within(group).getByText("Using: Opus 5.5")).toBeDefined();
    expect(within(group).getByText("Your rule: Sonnet 5.5")).toBeDefined();
    expect(group.textContent).toContain("Nothing has stopped.");
    expect(group.textContent).not.toMatch(/\$|price|cost/i);
  });

  it("is not in Needs you: no waiting mark, so it never counts toward the cap or the number", () => {
    render(<ModelNotes rows={[nova]} alerts={[note()]} onModelAction={vi.fn()} copyText={copy} />);
    expect(screen.getByRole("region", { name: "Models" }).closest("[data-waiting]")).toBeNull();
    expect(screen.getByRole("region", { name: "Models" }).querySelector("[data-waiting]")).toBeNull();
  });

  it("reads Untitled session for a thread with no title", () => {
    const { sessionName: _title, ...untitled } = nova;
    render(<ModelNotes rows={[untitled]} alerts={[note()]} onModelAction={vi.fn()} copyText={copy} />);
    expect(screen.getByText("Untitled session")).toBeDefined();
  });

  it("Allow for this thread and for the project: each button names the model and what it covers", () => {
    const onModelAction = vi.fn();
    const alerts = [note(), note({ agentId: "builder", sessionId: "s2" })];
    render(
      <ModelNotes
        rows={[nova, { ...leo, project: "next-game" }]}
        alerts={alerts}
        onModelAction={onModelAction}
        copyText={copy}
      />,
    );

    // One project button for the two threads, on the first note only, saying it covers 2 threads.
    expect(screen.getAllByRole("button", { name: /Allow Opus 5.5 for next-game/ })).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: /Allow Opus 5.5 for next-game.*covers 2 threads/ }),
    ).toBeDefined();
    expect(screen.getAllByRole("button", { name: "Allow Opus 5.5 for this thread" })).toHaveLength(2);

    fireEvent.click(
      screen.getAllByRole("button", { name: "Allow Opus 5.5 for this thread" })[0] as HTMLElement,
    );
    expect(onModelAction).toHaveBeenCalledWith({
      action: "approve",
      agentId: "generalist",
      model: "claude-opus-5-5",
      scope: "thread",
    });
    expect(screen.getAllByText("Saved in the Control tower.").length).toBeGreaterThan(0);
  });

  it("a shift note offers the teammate, and says Set to", () => {
    const onModelAction = vi.fn();
    const shift = {
      agentId: "inbox",
      model: "claude-fable-5-2",
      where: "shift",
      shift: "Calendly check",
      runs: "task",
    } as const;
    render(<ModelNotes rows={rows} alerts={[shift]} onModelAction={onModelAction} copyText={copy} />);
    expect(screen.getByText("Set to: Fable 5.2")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Allow Fable 5.2 for Otto" }));
    expect(onModelAction).toHaveBeenCalledWith({
      action: "approve",
      agentId: "inbox",
      model: "claude-fable-5-2",
      scope: "agent",
    });
  });

  it("No way to hide, and no Keep the rule: only buttons that record an approval", () => {
    render(<ModelNotes rows={[nova]} alerts={[note()]} onModelAction={vi.fn()} copyText={copy} />);
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names.join("|")).not.toMatch(/hide|keep the rule|dismiss|approve$/i);
    expect(names.every((n) => /^(Allow|Copy)/.test(n))).toBe(true);
  });

  it("shows no buttons when the office cannot take a press, but keeps the help", () => {
    render(<ModelNotes rows={[nova]} alerts={[note()]} onModelAction={undefined} copyText={copy} />);
    expect(screen.queryByRole("button", { name: /Allow/ })).toBeNull();
    expect(screen.getByText("In that thread, type /model and choose Sonnet 5.5")).toBeDefined();
  });

  it("Local session: Copy puts exactly /model on the clipboard, then reads Copied, and nothing else happens", () => {
    vi.useFakeTimers();
    const onModelAction = vi.fn();
    const writes: string[] = [];
    render(
      <ModelNotes
        rows={[nova]}
        alerts={[note()]}
        onModelAction={onModelAction}
        copyText={(t) => writes.push(t)}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(writes).toEqual(["/model"]);
    expect(screen.getByRole("button", { name: "Copied" })).toBeDefined();
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByRole("button", { name: "Copy" })).toBeDefined();
    expect(onModelAction).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it("Cloud thread: also the fixed message with its own Copy, and says it works only if the thread can switch itself", () => {
    const writes: string[] = [];
    render(
      <ModelNotes
        rows={[nova]}
        alerts={[note({ runs: "cloud" })]}
        onModelAction={vi.fn()}
        copyText={(t) => writes.push(t)}
      />,
    );
    expect(screen.getByText("Please switch this thread to Sonnet 5.5.")).toBeDefined();
    expect(screen.getByText(/works only if the thread can switch its own model/)).toBeDefined();
    const copies = screen.getAllByRole("button", { name: "Copy" });
    fireEvent.click(copies[1] as HTMLElement);
    expect(writes).toEqual(["Please switch this thread to Sonnet 5.5."]);
  });

  it("Scheduled shift and roster: plain help with no Copy, because /model belongs to Claude Code", () => {
    const shift = {
      agentId: "inbox",
      model: "claude-fable-5-2",
      where: "shift",
      shift: "Calendly check",
      runs: "task",
    } as const;
    const roster = { agentId: "builder", model: "claude-opus-5-5", where: "roster", runs: "roster" } as const;
    render(<ModelNotes rows={rows} alerts={[shift]} onModelAction={vi.fn()} copyText={copy} />);
    expect(
      screen.getByText("Open Otto's scheduled task for Calendly check and set the model to Sonnet 5.5"),
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
    cleanup();
    render(<ModelNotes rows={rows} alerts={[roster]} onModelAction={vi.fn()} copyText={copy} />);
    expect(screen.getByText("Change it in the team roster, on Leo's line")).toBeDefined();
    expect(screen.queryByRole("button", { name: "Copy" })).toBeNull();
  });

  it("Three notes: two show whole, the third waits behind Show 1 more, and the heading counts 3 notes", () => {
    const alerts = [
      note(),
      note({ agentId: "builder", sessionId: "s2" }),
      note({ agentId: "spec-writer", sessionId: "s3" }),
    ];
    render(<ModelNotes rows={rows} alerts={alerts} onModelAction={vi.fn()} copyText={copy} />);
    expect(screen.getByText("3 notes")).toBeDefined();
    expect(screen.getAllByText("Your rule: Sonnet 5.5")).toHaveLength(2);
    // From the second note, the help folds under "How to switch it back".
    expect(screen.getAllByText("How to switch it back")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Show 1 more" }));
    expect(screen.getAllByText("Your rule: Sonnet 5.5")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /Show .* more/ })).toBeNull();
  });

  it("Nothing to note: no group, no empty heading, no zero", () => {
    const { container } = render(
      <ModelNotes rows={rows} alerts={[]} onModelAction={vi.fn()} copyText={copy} />,
    );
    expect(container.textContent).toBe("");
  });

  it("A quiet line stays after an allow, until a new note shows up", () => {
    const onModelAction = vi.fn();
    const first = note();
    const { rerender } = render(
      <ModelNotes rows={[nova]} alerts={[first]} onModelAction={onModelAction} copyText={copy} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Allow Opus 5.5 for this thread" }));
    // The office clears the note.
    rerender(<ModelNotes rows={[nova]} alerts={[]} onModelAction={onModelAction} copyText={copy} />);
    expect(
      screen.getByText(
        "Allowed for this thread. Sam may use Opus 5.5 until it ends. Remove it in the Control tower.",
      ),
    ).toBeDefined();
    // A different note comes: the line makes way.
    rerender(
      <ModelNotes
        rows={[nova]}
        alerts={[note({ agentId: "builder", sessionId: "s9" })]}
        onModelAction={onModelAction}
        copyText={copy}
      />,
    );
    expect(screen.queryByText(/^Allowed for this thread/)).toBeNull();
  });

  it("shows a note with a face, name and the teammate's role", () => {
    render(<ModelNotes rows={[nova]} alerts={[note()]} onModelAction={vi.fn()} copyText={copy} />);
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
