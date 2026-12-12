import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";

const NOW = Date.UTC(2026, 11, 7, 7, 0);
const MIN = 60_000;
const noop = () => undefined;

const sam = (heardMinutesAgo: number, state: "calling_tool" | "blocked" = "calling_tool") =>
  named("generalist", "Sam", "Generalist", {
    state,
    tool: "Bash",
    since: NOW - 12 * MIN,
    lastHeardAt: NOW - heardMinutesAgo * MIN,
  });

describe("quiet work (tidy-office-panels)", () => {
  it('The card says "Last news 12 min ago" while the agent is quiet', () => {
    render(<AgentCard row={sam(12)} now={NOW} onClose={noop} />);

    expect(screen.getByText("Last news").nextElementSibling?.textContent).toBe("12 min ago");
  });

  it("The card has no Last news line while the agent is talking", () => {
    render(<AgentCard row={sam(0.5)} now={NOW} onClose={noop} />);

    expect(screen.queryByText("Last news")).toBeNull();
  });
});
