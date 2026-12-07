import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { TeamList } from "./TeamList.tsx";

const NOW = Date.UTC(2026, 11, 7, 7, 0);
const MIN = 60_000;
const noop = () => undefined;
const props = { now: NOW, onSelect: noop, ceoLook: CEO_LOOK, onOpenYou: noop, cloudCrew: { on: true } };

const sam = (heardMinutesAgo: number, state: "calling_tool" | "blocked" = "calling_tool") =>
  named("generalist", "Sam", "Generalist", {
    state,
    tool: "Bash",
    since: NOW - 12 * MIN,
    lastHeardAt: NOW - heardMinutesAgo * MIN,
  });

describe("quiet work (tidy-office-panels)", () => {
  it('Sam goes quiet: the Team row says "no news for 12 min" and the dot is hollow', () => {
    render(<TeamList rows={[sam(12)]} {...props} />);

    const rowButton = screen.getByRole("button", { name: /Sam/ });
    expect(within(rowButton).getByText(/Running a command/).textContent).toContain("no news for 12 min");
    expect(rowButton.querySelector(".dot")?.classList.contains("stale")).toBe(true);
  });

  it("Busy and talking: no quiet words and a filled dot", () => {
    render(<TeamList rows={[sam(0.5)]} {...props} />);

    const rowButton = screen.getByRole("button", { name: /Sam/ });
    expect(rowButton.textContent).not.toContain("no news");
    expect(rowButton.querySelector(".dot")?.classList.contains("stale")).toBe(false);
  });

  it("Waiting is not quiet: an agent waiting for your OK is never marked", () => {
    render(<TeamList rows={[sam(20, "blocked")]} {...props} />);

    expect(screen.getByRole("button", { name: /Sam/ }).textContent).not.toContain("no news");
  });

  it('The card says "Last news 12 min ago" while the agent is quiet', () => {
    render(<AgentCard row={sam(12)} now={NOW} onClose={noop} />);

    expect(screen.getByText("Last news").nextElementSibling?.textContent).toBe("12 min ago");
  });

  it("The card has no Last news line while the agent is talking", () => {
    render(<AgentCard row={sam(0.5)} now={NOW} onClose={noop} />);

    expect(screen.queryByText("Last news")).toBeNull();
  });
});
