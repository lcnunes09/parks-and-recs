import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { AgentRow } from "../store/office-store.ts";
import { row } from "../test-support/rows.ts";
import { ControlTowerTab } from "./ControlTowerTab.tsx";

const NOW = Date.UTC(2026, 11, 7, 12, 0);

const withHarness = (id: string, name: string, harness: object): AgentRow => {
  const base = row(id, name, { state: "idle" });
  return { ...base, member: { ...base.member, harness } } as unknown as AgentRow;
};

const iris = withHarness("iris", "Iris", {
  runsOn: "local",
  tools: ["Read", "Grep", "Glob", "Write", "Edit", "Bash"],
  signOff: [],
});
const builder = withHarness("builder", "Builder", {
  runsOn: "local",
  tools: ["Read"],
  signOff: ["merge-to-main", "delete-data", "add-dependency"],
});

describe("A calm Control tower (spec: tidy-office-panels)", () => {
  it("calls the column 'Asks you before' and says these are standing rules, not what waits now", () => {
    render(<ControlTowerTab rows={[builder]} now={NOW} onSelect={() => undefined} />);

    expect(screen.getByRole("columnheader", { name: "Asks you before" })).toBeDefined();
    expect(screen.queryByText("Needs your OK")).toBeNull();
    expect(screen.getByText(/standing rules/i).textContent).toMatch(/Needs you/);
  });

  it("shows what the Builder always asks before, one chip each", () => {
    render(<ControlTowerTab rows={[builder]} now={NOW} onSelect={() => undefined} />);

    const asks = screen.getByRole("list", { name: "Builder asks you before" });
    expect(within(asks).getAllByRole("listitem")).toHaveLength(3);
  });

  it("folds six tools to '6 tools' on one line, and opening lists them", () => {
    render(<ControlTowerTab rows={[iris]} now={NOW} onSelect={() => undefined} />);

    const summary = screen.getByText("6 tools");
    expect(summary.closest("details")?.open).toBe(false);
    fireEvent.click(summary);
    expect(summary.closest("details")?.textContent).toContain("Read, Grep, Glob, Write, Edit, Bash");
  });

  it("keeps a single tool as its name, not '1 tools'", () => {
    render(<ControlTowerTab rows={[builder]} now={NOW} onSelect={() => undefined} />);

    expect(screen.queryByText(/1 tools/)).toBeNull();
    expect(screen.getByText("Read")).toBeDefined();
  });
});
