import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NO_RELEASES, type ReleaseEntry, type ReleasesView } from "../office-model/index.ts";
import { ReleaseBoard } from "./ReleaseBoard.tsx";
import { ReleasesTable } from "./ReleasesTable.tsx";

const entry = (change: Partial<ReleaseEntry> = {}): ReleaseEntry => ({
  id: "r1",
  repo: "o/parks-and-recs",
  version: "v0.17.0",
  sha: "4f2a9c1".padEnd(40, "0"),
  notes: "New\n- A thing",
  state: "ready",
  checks: [
    { id: "connected", ok: true, reason: "" },
    { id: "main-green", ok: true, reason: "" },
  ],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});

const view = (change: Partial<ReleasesView> = {}): ReleasesView => ({
  ...NO_RELEASES,
  projects: ["o/parks-and-recs", "o/lakeshore-app"],
  ...change,
});

const published = (at: number, version: string, approval: "card" | "thread", repo = "o/parks-and-recs") => ({
  at,
  action: "publish",
  repo,
  version,
  approval,
  result: "published",
  link: `https://github.com/${repo}/releases/tag/${version}`,
});

describe("Rosa's release board (spec: The office shows what Rosa is doing)", () => {
  it("lists what waits for you, what you held, and the history of releases", () => {
    const onReview = vi.fn();
    render(
      <ReleaseBoard
        view={view({
          open: [entry()],
          held: [entry({ id: "r2", repo: "o/lakeshore-app", version: "v0.3.2", state: "held" })],
          history: [
            published(2_000, "v0.16.1", "card"),
            published(1_000, "v0.3.1", "thread", "o/lakeshore-app"),
          ],
        })}
        onReview={onReview}
        onRelease={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const now = screen.getByRole("region", { name: "Now" });
    expect(within(now).getByText("v0.17.0")).toBeTruthy();
    fireEvent.click(within(now).getByRole("button", { name: "Review release" }));
    expect(onReview).toHaveBeenCalledWith("r1");
    const held = screen.getByRole("region", { name: "Held" });
    expect(within(held).getByText("v0.3.2")).toBeTruthy();
    const history = screen.getByRole("region", { name: "History" });
    expect(within(history).getAllByRole("listitem")).toHaveLength(2);
    expect(within(history).getByText("Card")).toBeTruthy();
    expect(within(history).getByText("Your request in a thread")).toBeTruthy();
    expect(within(history).getAllByRole("link", { name: /Open/ })[0]?.getAttribute("href")).toBe(
      "https://github.com/o/parks-and-recs/releases/tag/v0.16.1",
    );
  });

  it("Release this now asks for the checks again before anything is published", () => {
    const onRelease = vi.fn();
    render(
      <ReleaseBoard
        view={view({ held: [entry({ id: "r2", state: "held" })] })}
        onReview={vi.fn()}
        onRelease={onRelease}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(/re-runs every check first/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Release this now" }));
    expect(onRelease).toHaveBeenCalledWith("r2");
  });

  it("says plainly when there is nothing yet", () => {
    render(<ReleaseBoard view={view()} onReview={vi.fn()} onRelease={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByText("Nothing waiting for you.")).toBeTruthy();
    expect(screen.queryByText("Nothing held.")).toBeNull();
    expect(screen.queryByText("No releases yet.")).toBeNull();
  });
});

describe("the Releases table in the Control tower", () => {
  it("shows each project's connection, main line, last release and what is held", () => {
    render(
      <ReleasesTable
        view={view({
          open: [entry()],
          held: [entry({ id: "r2", repo: "o/lakeshore-app", version: "v0.3.2", state: "held" })],
          history: [published(2_000, "v0.16.1", "card")],
        })}
        onOpenBoard={vi.fn()}
      />,
    );
    const rows = screen.getAllByRole("row");
    const parks = rows.find((r) => within(r).queryByText("parks-and-recs") !== null);
    expect(parks).toBeTruthy();
    expect(within(parks as HTMLElement).getByText(/Rosa's access/)).toBeTruthy();
    expect(within(parks as HTMLElement).getByText(/Green/)).toBeTruthy();
    expect(within(parks as HTMLElement).getByText("v0.16.1")).toBeTruthy();
    const lake = rows.find((r) => within(r).queryByText("lakeshore-app") !== null);
    expect(within(lake as HTMLElement).getByText(/v0\.3\.2/)).toBeTruthy();
  });

  it("a project that is not connected says what is missing and that Rosa will not publish there", () => {
    render(
      <ReleasesTable
        view={view({
          open: [
            entry({
              state: "stopped",
              repo: "o/lakeshore-app",
              checks: [{ id: "connected", ok: false, reason: "The main line needs a pull request." }],
            }),
          ],
        })}
        onOpenBoard={vi.fn()}
      />,
    );
    expect(screen.getByText(/lakeshore-app is not connected/)).toBeTruthy();
    expect(screen.getByText("The main line needs a pull request.")).toBeTruthy();
  });

  it("opens the release board, and shows nothing at all when no project is connected", () => {
    const onOpenBoard = vi.fn();
    const { container, rerender } = render(<ReleasesTable view={view()} onOpenBoard={onOpenBoard} />);
    fireEvent.click(screen.getByRole("button", { name: "Open the release board" }));
    expect(onOpenBoard).toHaveBeenCalled();
    rerender(<ReleasesTable view={NO_RELEASES} onOpenBoard={onOpenBoard} />);
    expect(container.firstChild).toBeNull();
  });
});

describe("the board's Connecting list (rosa-connect-new-repos)", () => {
  const waitingCard = {
    repo: "o/next-game",
    kind: "waiting" as const,
    checkedAt: 1,
    installed: "missing" as const,
    missing: "not-installed" as const,
  };

  it("lists a project that is not connected in the refusal's words and opens its card", () => {
    const onOpenConnect = vi.fn();
    render(
      <ReleaseBoard
        view={view({ connecting: [waitingCard] })}
        onReview={vi.fn()}
        onRelease={vi.fn()}
        onClose={vi.fn()}
        onOpenConnect={onOpenConnect}
      />,
    );
    const section = screen.getByRole("region", { name: "Connecting" });
    expect(within(section).getByText("Release: install Rosa's App on this project")).toBeTruthy();
    fireEvent.click(within(section).getByRole("button", { name: "Open" }));
    expect(onOpenConnect).toHaveBeenCalledWith("o/next-game");
  });

  it("does not count a connecting project as waiting for you, and hides the list when none waits", () => {
    render(
      <ReleaseBoard
        view={view({ connecting: [waitingCard] })}
        onReview={vi.fn()}
        onRelease={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Nothing waiting for you.")).toBeTruthy();
    expect(screen.queryByText(/waiting for you$/)).toBeNull();
  });

  it("has no Connecting list when nothing is waiting to connect", () => {
    render(<ReleaseBoard view={view()} onReview={vi.fn()} onRelease={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByRole("region", { name: "Connecting" })).toBeNull();
  });
});
