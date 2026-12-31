import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HIRED_KIND, MAX_HIRED, MAX_WAITING, type HireRecord } from "@parks-and-recs/core";
import type { AgentRow } from "../store/office-store.ts";
import { AgentCard } from "./AgentCard.tsx";
import { HireCard } from "./HireCard.tsx";
import { HireRows } from "./HireRows.tsx";
import { TeammatesView } from "./TeammatesView.tsx";

afterEach(cleanup);

const makeRecord = (
  extra: Partial<HireRecord> = {},
  introExtra: Partial<HireRecord["introduction"]> = {},
): HireRecord => ({
  agentId: "playtester",
  status: "pending",
  name: "Playtester",
  funBudget: false,
  introduction: {
    agentId: "playtester",
    name: "Playtester",
    title: "Game QA helper",
    role: "Plays builds and logs bugs",
    runsOn: "local",
    model: "claude-sonnet-4-6",
    project: "sonctka-plays",
    signOff: ["merge-to-main"],
    ...introExtra,
  },
  ...extra,
});

const makeAgentRow = (
  extra: Partial<AgentRow["member"]> = {},
  rowExtra: Partial<AgentRow> = {},
): AgentRow => ({
  agentId: "playtester",
  state: "idle",
  since: Date.now() - 60_000,
  lastHeardAt: Date.now() - 60_000,
  title: "Game QA helper",
  ...rowExtra,
  member: {
    agentId: "playtester",
    kind: HIRED_KIND,
    name: "Playtester",
    title: "Game QA helper",
    seat: 5,
    desk: [],
    look: { skin: "#f1c9a5", hair: "#2b1b12", style: "short", accessory: "none", shirt: "#3b6ea5" },
    ...extra,
  },
});

describe("HireRows", () => {
  it("renders nothing when there are no waiting requests", () => {
    const { container } = render(<HireRows waiting={[]} onReview={() => undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it("renders orange waiting rows in New teammates with Review and hire and shows 5 of 5 cap", () => {
    const onReview = vi.fn();
    const waiting = Array.from({ length: MAX_WAITING }, (_, i) =>
      makeRecord(
        { agentId: `w${String(i)}`, name: `Agent ${String(i)}` },
        { agentId: `w${String(i)}`, name: `Agent ${String(i)}` },
      ),
    );
    render(<HireRows waiting={waiting} onReview={onReview} />);

    expect(screen.getByText("5 of 5 waiting")).toBeTruthy();
    const buttons = screen.getAllByRole("button", { name: "Review and hire" });
    expect(buttons).toHaveLength(MAX_WAITING);
    const first = buttons[0];
    if (first === undefined) throw new Error("missing Review and hire button");
    fireEvent.click(first);
    expect(onReview).toHaveBeenCalledWith("w0");
  });
});

describe("HireCard", () => {
  it("shows creator's-words banner, details, and Decline sends immediately", () => {
    const onAction = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    render(<HireCard record={makeRecord()} hiredCount={2} onAction={onAction} onClose={onClose} />);

    expect(
      screen.getByText("Details below were sent by the creator. The office has not checked them."),
    ).toBeTruthy();
    expect(screen.getByText("sonctka-plays")).toBeTruthy();
    expect(screen.getByText("On this computer (local)")).toBeTruthy();
    expect(screen.getByText("Merge to main")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(onAction).toHaveBeenCalledWith("playtester", { action: "decline" });
  });

  it("shows model-approval wording when model needs owner OK", () => {
    render(
      <HireCard
        record={makeRecord({}, { model: "claude-opus-5-5" })}
        hiredCount={2}
        onAction={() => true}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByRole("button", { name: "Hire and approve claude-opus-5-5" })).toBeTruthy();
    expect(screen.getByText("Hiring also approves this teammate to use claude-opus-5-5.")).toBeTruthy();
  });

  it("disables Hire when 12 of 12 teammates are already hired", () => {
    render(
      <HireCard
        record={makeRecord()}
        hiredCount={MAX_HIRED}
        onAction={() => true}
        onClose={() => undefined}
      />,
    );

    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Hire (12/12 hired)" });
    expect(button.disabled).toBe(true);
    expect(screen.getByText("12 of 12 hired. Let one go first.")).toBeTruthy();
  });

  it("handles inline rename before hire and displays name-taken alert from server", () => {
    const onAction = vi.fn().mockReturnValue(true);
    const { rerender } = render(
      <HireCard record={makeRecord()} hiredCount={2} onAction={onAction} onClose={() => undefined} />,
    );

    const input = screen.getByLabelText("Name in your office");
    fireEvent.change(input, { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Hire Sam" }));
    expect(onAction).toHaveBeenCalledWith("playtester", { action: "rename", name: "Sam" });

    rerender(
      <HireCard
        record={makeRecord()}
        hiredCount={2}
        lastResult={{ agentId: "playtester", outcome: "name-taken" }}
        onAction={onAction}
        onClose={() => undefined}
      />,
    );

    expect(screen.getByRole("alert").textContent).toBe("That name is already taken. Pick another name.");
  });

  it("focuses the rename input on open and shows a status note when not-found arrives", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <HireCard record={makeRecord()} hiredCount={2} onAction={() => true} onClose={onClose} />,
    );

    expect(document.activeElement).toBe(screen.getByLabelText("Name in your office"));

    rerender(
      <HireCard
        record={makeRecord()}
        hiredCount={2}
        lastResult={{ agentId: "playtester", outcome: "not-found" }}
        onAction={() => true}
        onClose={onClose}
      />,
    );

    expect(screen.getByRole("status").textContent).toBe(
      "That request was already handled in another window.",
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("New mark and Let go confirmation", () => {
  it("shows New pill and New, has not reported yet in TeammatesView and AgentCard", () => {
    const newRow = makeAgentRow({}, { newHire: true });
    const { unmount } = render(
      <TeammatesView
        rows={[newRow]}
        now={Date.now()}
        onSelect={() => undefined}
        threads={{ lone: [], waiting: [] }}
      />,
    );
    expect(screen.getByText("New")).toBeTruthy();
    expect(screen.getByText("New, has not reported yet")).toBeTruthy();
    unmount();

    render(<AgentCard row={newRow} now={Date.now()} onClose={() => undefined} onLetGo={() => true} />);
    expect(screen.getAllByText("New, has not reported yet").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Waiting for first report")).toBeTruthy();
  });

  it("clears New mark once newHire is false/undefined", () => {
    const reportedRow = makeAgentRow();
    render(<AgentCard row={reportedRow} now={Date.now()} onClose={() => undefined} onLetGo={() => true} />);
    expect(screen.queryByText("New, has not reported yet")).toBeNull();
  });

  it("shows Let go only on hired teammates and confirms inline before calling onLetGo", () => {
    const onLetGo = vi.fn().mockReturnValue(true);
    const onClose = vi.fn();
    const { unmount } = render(
      <AgentCard
        row={makeAgentRow({ kind: "claude-code-subagent" })}
        now={Date.now()}
        onClose={onClose}
        onLetGo={onLetGo}
      />,
    );
    expect(screen.queryByRole("button", { name: "Let go" })).toBeNull();
    unmount();

    const { rerender } = render(
      <AgentCard row={makeAgentRow()} now={Date.now()} onClose={onClose} onLetGo={onLetGo} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Let go" }));
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(screen.getByText("Let go of Playtester?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onLetGo).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Let go" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, let go" }));
    expect(onLetGo).toHaveBeenCalledWith("playtester");
    expect(onClose).not.toHaveBeenCalled();

    rerender(
      <AgentCard
        row={makeAgentRow()}
        now={Date.now()}
        onClose={onClose}
        onLetGo={onLetGo}
        letGoResult={{ agentId: "playtester", outcome: "ok" }}
      />,
    );
    expect(onClose).toHaveBeenCalled();
  });
});
