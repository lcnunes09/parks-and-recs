import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NO_RELEASES, releaseProjects, shortHistory, type ReleasesView } from "../office-model/index.ts";
import { ReleaseBoard } from "./ReleaseBoard.tsx";

const REPO = "o/parks-and-recs";
const NOW = Date.parse("2026-12-26T12:00:00Z");
const tag = (v: string) => `https://github.com/${REPO}/releases/tag/${v}`;

const published = (version: string, at: number) => ({
  at,
  action: "publish",
  repo: REPO,
  version,
  approval: "card",
  result: "published",
  link: tag(version),
});
const closed = (result: string, version: string, at: number, extra: Record<string, unknown> = {}) => ({
  at,
  action: "publish",
  repo: REPO,
  version,
  result,
  ...extra,
});

const view = (history: Record<string, unknown>[], change: Partial<ReleasesView> = {}): ReleasesView => ({
  ...NO_RELEASES,
  projects: [REPO],
  history,
  ...change,
});
const board = (v: ReleasesView) =>
  render(<ReleaseBoard view={v} onReview={vi.fn()} onRelease={vi.fn()} onClose={vi.fn()} now={NOW} />);
const lines = () => within(screen.getByRole("region", { name: "History" })).getAllByRole("listitem");

describe("the four History lines (section 34)", () => {
  it("Published says the word in a chip and links to the release", () => {
    board(view([published("v0.23.2", 5)]));
    const li = lines()[0] as HTMLElement;
    expect(within(li).getByText("Published")).toBeTruthy();
    expect(within(li).getByText("v0.23.2")).toBeTruthy();
    expect(within(li).getByRole("link", { name: /Open/ }).getAttribute("href")).toBe(tag("v0.23.2"));
  });

  it("Replaced names the newer version, says why, and has no link", () => {
    board(view([closed("replaced", "v0.23.1", 5, { byVersion: "v0.23.2" })]));
    const li = lines()[0] as HTMLElement;
    expect(within(li).getByText("Replaced")).toBeTruthy();
    expect(within(li).getByText("v0.23.1 replaced by v0.23.2")).toBeTruthy();
    expect(within(li).getByText("A newer card took its place.")).toBeTruthy();
    expect(within(li).queryByRole("link")).toBeNull();
  });

  it("Superseded links to the version that went out", () => {
    board(view([closed("superseded", "v0.23.1", 5, { byVersion: "v0.23.2" }), published("v0.23.2", 6)]));
    const li = lines().find((l) => l.textContent.includes("superseded")) as HTMLElement;
    expect(within(li).getByText("Superseded")).toBeTruthy();
    expect(within(li).getByText("v0.23.1 superseded by v0.23.2")).toBeTruthy();
    expect(within(li).getByText("A newer version went out.")).toBeTruthy();
    expect(within(li).getByRole("link", { name: /Open/ }).getAttribute("href")).toBe(tag("v0.23.2"));
  });

  it("Superseded has no link when the version that went out is unknown", () => {
    board(view([closed("superseded", "v0.23.1", 5, { byVersion: "v0.23.2" })]));
    expect(within(lines()[0] as HTMLElement).queryByRole("link")).toBeNull();
  });

  it("Expired keeps the reason the card had stopped for", () => {
    board(view([closed("expired", "v0.24.0", 5, { reason: "Checks did not pass." })]));
    const li = lines()[0] as HTMLElement;
    expect(within(li).getByText("Expired")).toBeTruthy();
    expect(within(li).getByText("v0.24.0 expired")).toBeTruthy();
    expect(within(li).getByText("Stopped with no action for 3 days. Checks did not pass.")).toBeTruthy();
    expect(within(li).queryByRole("link")).toBeNull();
  });

  it("the three closings use the quiet look, never a failure look", () => {
    board(
      view([
        closed("replaced", "v0.23.1", 3, { byVersion: "v0.23.2" }),
        closed("superseded", "v0.23.0", 2, { byVersion: "v0.23.2" }),
        closed("expired", "v0.22.0", 1),
      ]),
    );
    for (const word of ["Replaced", "Superseded", "Expired"]) {
      const chip = screen.getByText(word).closest(".release-reason") as HTMLElement;
      expect(chip.classList.contains("quiet")).toBe(true);
      expect(chip.querySelector("svg")).not.toBeNull();
    }
  });

  it("the chip is not the only signal: the word is in the text of the line", () => {
    board(view([closed("replaced", "v0.23.1", 5, { byVersion: "v0.23.2" })]));
    expect((lines()[0] as HTMLElement).textContent).toContain("replaced by v0.23.2");
  });

  it("counts toward the three shown, with Show older after", () => {
    const history = [1, 2, 3, 4, 5].map((n) => closed("expired", `v0.1${String(n)}.0`, n));
    board(view(history));
    expect(lines()).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Show older (2)" }));
    expect(lines()).toHaveLength(5);
  });

  it("a closing never counts as the project's last release", () => {
    const v = view([closed("expired", "v0.24.0", 9), published("v0.23.2", 5)]);
    expect(releaseProjects(v)[0]?.last?.version).toBe("v0.23.2");
  });

  it("a closing of the latest version still shows", () => {
    const v = view([closed("expired", "v0.24.0", 9)], {
      latest: { [REPO]: { version: "v0.24.0", at: 1 } },
    });
    expect(shortHistory(v).shown).toHaveLength(1);
  });

  it("ignores a closing that has no version", () => {
    const v = view([{ at: 1, action: "publish", repo: REPO, result: "expired" }]);
    expect(shortHistory(v).shown).toHaveLength(0);
  });
});
