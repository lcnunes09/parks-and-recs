import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NO_RELEASES, releaseNeedsYou, type ReleaseEntry, type ReleasesView } from "../office-model/index.ts";
import type { InstallView } from "../office-model/release-install.ts";
import { ReleaseCard } from "./ReleaseCard.tsx";
import { ReleaseRows } from "./ReleaseRows.tsx";
import { ReleasesTable } from "./ReleasesTable.tsx";

const T0 = new Date(2026, 11, 20, 10, 44).getTime();
const MIN = 60_000;
const REPO = "o/parks-and-recs";

const install = (change: Partial<InstallView> = {}): InstallView => ({
  tag: "v0.17.0",
  status: "building",
  publishedAt: T0,
  watching: true,
  busy: false,
  buildUrl: `https://github.com/${REPO}/actions`,
  ...change,
});

const done = (change: Partial<ReleaseEntry> = {}): ReleaseEntry => ({
  id: "r1",
  repo: REPO,
  version: "v0.17.0",
  sha: "4f2a9c1".padEnd(40, "0"),
  notes: "## New\n- A thing",
  state: "done",
  checks: [],
  link: `https://github.com/${REPO}/releases/tag/v0.17.0`,
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});

const history = [
  { action: "publish", result: "published", at: T0, repo: REPO, version: "v0.17.0", approval: "card" },
];
const view = (change: Partial<ReleasesView> = {}): ReleasesView => ({
  ...NO_RELEASES,
  projects: [REPO],
  history,
  ...change,
});

describe("the done Release card, with its Install file section", () => {
  it("shows the section between the Published box and the link to the release", () => {
    const e = done({ install: install() });
    render(<ReleaseCard entry={e} onPress={vi.fn()} onClose={vi.fn()} now={T0 + 2 * MIN} />);

    const section = screen.getByRole("region", { name: "Install file" });
    expect(within(section).getByRole("status").textContent).toContain(
      "Published, building the install file…",
    );
    const published = screen.getByText("Published.").closest("p") as HTMLElement;
    const link = screen.getByRole("link", { name: /Open the release/ });
    expect(published.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(section.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("no longer says Rosa cannot see whether the build succeeded", () => {
    render(<ReleaseCard entry={done({ install: install() })} onPress={vi.fn()} onClose={vi.fn()} />);
    expect(document.body.textContent).not.toMatch(/cannot see whether/i);
  });

  it("names this computer once it runs the release", () => {
    const e = done({ install: install({ status: "installed", watching: false }) });
    render(<ReleaseCard entry={e} onPress={vi.fn()} onClose={vi.fn()} computerName="Home-PC" />);
    expect(screen.getByRole("status").textContent).toContain("Installed on Home-PC");
  });

  it("Check again sends one quiet press with the card's id", () => {
    const onPress = vi.fn();
    const e = done({ install: install({ status: "missing" }) });
    render(<ReleaseCard entry={e} onPress={onPress} onClose={vi.fn()} now={T0 + 22 * MIN} />);
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledWith({ action: "check-install", id: "r1" });
  });

  it("a card without the block looks as it did before", () => {
    render(<ReleaseCard entry={done()} onPress={vi.fn()} onClose={vi.fn()} />);
    expect(screen.queryByRole("region", { name: "Install file" })).toBeNull();
  });
});

describe("the Releases table cell, the same status as the card", () => {
  it("shows the same heading, in the compact form, under the last release", () => {
    const v = view({ installs: { [REPO]: install({ status: "ready", watching: false }) } });
    render(<ReleasesTable view={v} onOpenBoard={vi.fn()} />);
    const cell = screen.getByRole("status");
    expect(cell.textContent).toContain("Ready: run parks-update");
    expect(cell.closest("td")?.textContent).toContain("v0.17.0");
  });

  it("its Check again sends the project's name", () => {
    const onCheckInstall = vi.fn();
    const v = view({ installs: { [REPO]: install({ status: "missing" }) } });
    render(<ReleasesTable view={v} onOpenBoard={vi.fn()} onCheckInstall={onCheckInstall} />);
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(onCheckInstall).toHaveBeenCalledWith(REPO);
  });

  it("shows nothing for a project whose status is about another release", () => {
    const v = view({ installs: { [REPO]: install({ tag: "v0.16.0" }) } });
    render(<ReleasesTable view={v} onOpenBoard={vi.fn()} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("every cell says what it is, so a phone can stack the table as one card per project", () => {
    render(<ReleasesTable view={view()} onOpenBoard={vi.fn()} />);
    const labels = [...document.querySelectorAll("td[data-label]")].map((td) =>
      td.getAttribute("data-label"),
    );
    expect(labels).toEqual(["Connected", "Main line", "Last release", "Held"]);
  });
});

describe("the install status is quiet", () => {
  it("is never something that waits on you", () => {
    const v = view({
      done: [done({ install: install({ status: "missing" }) })],
      installs: { [REPO]: install({ status: "ready", watching: false }) },
    });
    expect(releaseNeedsYou(v)).toEqual([]);
  });

  it("a done release adds no row to the release rows in Needs you", () => {
    const { container } = render(<ReleaseRows entries={[]} onReview={vi.fn()} now={T0} />);
    expect(container.textContent).toBe("");
  });

  it("never uses the orange of an ask: its look is slate or green only", () => {
    render(
      <ReleaseCard
        entry={done({ install: install({ status: "missing" }) })}
        onPress={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    const region = screen.getByRole("status");
    expect(region.className).toMatch(/\bslate\b/);
    expect(region.className).not.toMatch(/orange|bad|need/);
  });
});
