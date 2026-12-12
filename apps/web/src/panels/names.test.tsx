import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { named } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";
import { ForYouTray } from "./ForYouTray.tsx";
import { ProjectsTab } from "./ProjectsTab.tsx";

const NOW = Date.UTC(2026, 11, 4, 17, 30);
const noop = () => undefined;
const leo = named(
  "builder",
  "Leo",
  "Builder",
  { state: "blocked", project: "parks-and-recs" },
  "Writes the code",
);

describe("Agent names", () => {
  it('keeps name and job apart with a space and a bar, "Leo | Builder", wherever they sit side by side', () => {
    const board = render(<BoardTab rows={[leo]} now={NOW} onSelect={noop} />);
    expect(board.container.querySelector(".who")?.textContent).toContain("Leo | Builder");
    board.unmount();

    const tower = render(<ControlTowerTab rows={[leo]} now={NOW} onSelect={noop} />);
    expect(tower.container.querySelector(".who")?.textContent).toContain("Leo | Builder");
  });

  it("The card says who and what: Leo, then Builder · Writes the code", () => {
    render(<AgentCard row={leo} now={NOW} onClose={noop} />);

    const card = screen.getByRole("dialog", { name: "Leo" });
    expect(within(card).getByText("Builder · Writes the code")).toBeDefined();
  });

  it("the Board and the Control tower name Leo, with his job in small print", () => {
    render(<BoardTab rows={[leo]} now={NOW} onSelect={noop} />);
    expect(screen.getByRole("button", { name: "Leo" })).toBeDefined();
    expect(screen.getByText("Builder").className).toBe("role");
  });

  it("the Control tower, Projects and For you use the name too", () => {
    const replied = named("reviewer", "Priya", "Reviewer", {
      state: "replied",
      since: NOW,
      project: "parks-and-recs",
    });
    const { unmount } = render(<ControlTowerTab rows={[leo]} now={NOW} onSelect={noop} />);
    expect(screen.getByRole("button", { name: "Leo" })).toBeDefined();
    unmount();

    render(
      <>
        <ProjectsTab rows={[leo]} />
        <ForYouTray rows={[replied]} now={NOW} seen={new Set()} onShow={noop} onSeen={noop} />
      </>,
    );
    expect(screen.getAllByText("Leo")).toHaveLength(1);
    expect(screen.getByText("Priya")).toBeDefined();
    expect(screen.queryByText("Builder")).toBeNull();
  });
});
