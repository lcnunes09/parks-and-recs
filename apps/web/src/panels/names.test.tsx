import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { named, row } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { BoardTab } from "./BoardTab.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";
import { ForYouTray } from "./ForYouTray.tsx";
import { NeedsYouTray } from "./NeedsYouTray.tsx";
import { ProjectsTab } from "./ProjectsTab.tsx";
import { TeamList } from "./TeamList.tsx";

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
  it("Name first, role in small print: the Team list says Leo, with Builder beside it", () => {
    render(<TeamList rows={[leo]} now={NOW} onSelect={noop} ceoLook={CEO_LOOK} onOpenYou={noop} />);

    const button = within(screen.getByRole("navigation", { name: "Team" })).getAllByRole("button")[1];
    expect(within(button as HTMLElement).getByText("Leo")).toBeDefined();
    expect(within(button as HTMLElement).getByText("Builder").className).toBe("role");
  });

  it('keeps name and job apart with a space and a bar, "Leo | Builder", wherever they sit side by side', () => {
    const { unmount } = render(
      <TeamList rows={[leo]} now={NOW} onSelect={noop} ceoLook={CEO_LOOK} onOpenYou={noop} />,
    );
    const team = within(screen.getByRole("navigation", { name: "Team" })).getAllByRole("button")[1];
    expect(team?.textContent).toContain("Leo | Builder");
    unmount();

    const board = render(<BoardTab rows={[leo]} now={NOW} onSelect={noop} />);
    expect(board.container.querySelector(".who")?.textContent).toContain("Leo | Builder");
    board.unmount();

    const tower = render(<ControlTowerTab rows={[leo]} now={NOW} onSelect={noop} />);
    expect(tower.container.querySelector(".who")?.textContent).toContain("Leo | Builder");
  });

  it("No name yet: the Team list shows the job alone, said once", () => {
    render(
      <TeamList
        rows={[row("qa", "QA tester", { state: "idle" })]}
        now={NOW}
        onSelect={noop}
        ceoLook={CEO_LOOK}
        onOpenYou={noop}
      />,
    );

    expect(screen.getAllByText("QA tester")).toHaveLength(1);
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

  it("the Control tower, Projects, Needs you and For you use the name too", () => {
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
        <NeedsYouTray rows={[leo]} now={NOW} onShow={noop} />
        <ForYouTray rows={[replied]} now={NOW} seen={new Set()} onShow={noop} onSeen={noop} />
      </>,
    );
    expect(screen.getAllByText("Leo")).toHaveLength(2);
    expect(screen.getByText("Priya")).toBeDefined();
    expect(screen.queryByText("Builder")).toBeNull();
  });
});
