import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReleaseEntry } from "../office-model/index.ts";
import { ReleaseCard } from "./ReleaseCard.tsx";
import { ReleaseRows } from "./ReleaseRows.tsx";

const SHA = "4f2a9c1".padEnd(40, "0");
const ok = (id: string, reason: string) => ({ id, ok: true, reason });
const entry = (change: Partial<ReleaseEntry> = {}): ReleaseEntry => ({
  id: "r1",
  repo: "lcnunes09/parks-and-recs",
  version: "v0.17.0",
  sha: SHA,
  notes:
    "## New\n- Teammates join ([#262](https://github.com/o/r/pull/262))\n\n## Fixed\n- The relay reads less ([#256](https://github.com/o/r/pull/256))",
  state: "ready",
  checks: [
    ok("connected", "Rosa's access and the main-line rule are in place."),
    ok("main-green", "The main line passes its required checks."),
    ok("blockers", "Nothing is waiting to go in first."),
    ok("new-changes", "There are changes since the last release."),
    ok("new-version", "The version is new."),
    ok("notes", "The notes are ready."),
  ],
  releaseWorkflows: [],
  immutableReleases: false,
  lastTag: "v0.16.0",
  suggested: true,
  ...change,
});

const setup = (e: ReleaseEntry) => {
  const onPress = vi.fn();
  const onClose = vi.fn();
  render(<ReleaseCard entry={e} onPress={onPress} onClose={onClose} />);
  return { onPress, onClose };
};

describe("the Release card, ready (spec: The owner approves each release)", () => {
  it("shows the project, version, suggestion, notes with links, every check, and the plain promise", () => {
    setup(entry());
    expect(screen.getByRole("heading", { name: "Release v0.17.0" })).toBeTruthy();
    expect(screen.getByText("parks-and-recs")).toBeTruthy();
    expect(screen.getByText(/Suggested by Rosa/)).toBeTruthy();
    expect(screen.getByText(/Last release v0\.16\.0/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "#262" }).getAttribute("href")).toBe(
      "https://github.com/o/r/pull/262",
    );
    expect(screen.getByRole("heading", { name: "New" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").length).toBeGreaterThanOrEqual(6);
    expect(screen.getByText("all passed")).toBeTruthy();
    expect(
      screen.getByText(/Rosa will add the tag v0\.17\.0 at commit 4f2a9c1 and publish the release/),
    ).toBeTruthy();
    expect(screen.getByText(/no merging, no code, no branches/)).toBeTruthy();
  });

  it("Release sends your press", () => {
    const { onPress } = setup(entry());
    fireEvent.click(screen.getByRole("button", { name: "Release v0.17.0" }));
    expect(onPress).toHaveBeenCalledWith({ action: "release", id: "r1" });
  });

  it("Not now sends Not now", () => {
    const { onPress } = setup(entry());
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onPress).toHaveBeenCalledWith({ action: "not-now", id: "r1" });
  });

  it("closes itself once the office has put the release aside after Not now", () => {
    const onPress = vi.fn();
    const onClose = vi.fn();
    const stopped = entry({ state: "stopped" });
    const { rerender } = render(<ReleaseCard entry={stopped} onPress={onPress} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onClose).not.toHaveBeenCalled();
    // The office's answer arrives as a fresh card: the same release, now held on Rosa's board.
    rerender(<ReleaseCard entry={{ ...stopped, state: "held" }} onPress={onPress} onClose={onClose} />);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("stays open when a held release is opened from the board without pressing Not now", () => {
    const onClose = vi.fn();
    render(<ReleaseCard entry={entry({ state: "held" })} onPress={vi.fn()} onClose={onClose} />);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("names what publishing will start, and that an immutable version can never be reused", () => {
    setup(entry({ releaseWorkflows: ["Release package"], immutableReleases: true }));
    expect(screen.getByText(/Publishing will start these in the project/)).toBeTruthy();
    expect(screen.getByText(/"Release package"/)).toBeTruthy();
    expect(screen.getByText(/can never be reused/)).toBeTruthy();
  });

  it("says nothing about automation when there is none", () => {
    setup(entry());
    expect(screen.queryByText(/Publishing will start/)).toBeNull();
  });

  it("Release is disabled while any check is not ticked", () => {
    setup(entry({ checks: [...entry().checks, { id: "main-green", ok: false, reason: "red" }] }));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Release v0.17.0" }).disabled).toBe(true);
  });

  it("closes with the cross", () => {
    const { onClose } = setup(entry());
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("editing the version or the notes", () => {
  it("Edit opens the boxes; Save changes sends them; Back discards", () => {
    const { onPress } = setup(entry());
    fireEvent.click(screen.getByRole("button", { name: "Edit notes or version" }));
    fireEvent.change(screen.getByLabelText("Version"), { target: { value: "v0.17.1" } });
    fireEvent.change(screen.getByLabelText("Notes"), { target: { value: "My own notes" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onPress).toHaveBeenCalledWith({
      action: "edit",
      id: "r1",
      version: "v0.17.1",
      notes: "My own notes",
    });
  });

  it("only sends what changed, and Back sends nothing", () => {
    const { onPress } = setup(entry());
    fireEvent.click(screen.getByRole("button", { name: "Edit notes or version" }));
    fireEvent.change(screen.getByLabelText("Version"), { target: { value: "v9.9.9" } });
    fireEvent.click(screen.getByRole("button", { name: "Back to the card" }));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Edit notes or version" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Edit notes or version" }));
    fireEvent.change(screen.getByLabelText("Version"), { target: { value: "v0.17.2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onPress).toHaveBeenCalledWith({ action: "edit", id: "r1", version: "v0.17.2" });
  });
});

describe("the Release card, stopped after a good read", () => {
  it("says when the checks were read, so green ticks are not taken as current", () => {
    setup(
      entry({
        state: "stopped",
        reason: "GitHub did not answer in time",
        readAt: new Date(2026, 11, 24, 21, 21).getTime(),
      }),
    );
    expect(screen.getByText(/read at/i)).toBeTruthy();
    expect(screen.getByText(/not checked again yet/i)).toBeTruthy();
  });
});

describe("the Release card, stopped", () => {
  const red = entry({
    state: "stopped",
    reason: "The main line's checks are failing.",
    checks: [
      { id: "main-green", ok: false, reason: "The main line's checks are failing." },
      ok("notes", "The notes are ready."),
    ],
  });

  it("says why in plain words, shows a cross, and offers Check again and Not now, not Release", () => {
    const { onPress } = setup(red);
    expect(screen.getByRole("heading", { name: /stopped/ })).toBeTruthy();
    expect(screen.getByText(/Rosa published nothing/)).toBeTruthy();
    expect(screen.getAllByText(/checks are failing/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole("button", { name: /^Release v/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(onPress).toHaveBeenCalledWith({ action: "check-again", id: "r1" });
  });

  it("links the saved draft when there is one", () => {
    setup({ ...red, link: "https://github.com/o/r/releases/tag/untagged-1" });
    expect(screen.getByText(/It has no tag and publishes nothing/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open the draft/ }).getAttribute("href")).toBe(
      "https://github.com/o/r/releases/tag/untagged-1",
    );
  });
});

describe("the Release card, not connected", () => {
  const notConnected = entry({
    state: "stopped",
    reason: "Set a rule on the main line that needs a pull request.",
    checks: [
      { id: "connected", ok: false, reason: "Set a rule on the main line that needs a pull request." },
    ],
  });

  it("lists the missing step, offers Copy notes and Check again", () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });
    const { onPress } = setup(notConnected);
    expect(screen.getByRole("heading", { name: /not connected/ })).toBeTruthy();
    expect(screen.getByText(/Rosa cannot release in parks-and-recs yet/)).toBeTruthy();
    expect(screen.getByText(/Set a rule on the main line/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy notes" }));
    expect(writeText).toHaveBeenCalledWith(notConnected.notes);
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(onPress).toHaveBeenCalledWith({ action: "check-again", id: "r1" });
  });
});

describe("the Release card, done", () => {
  it("says it is published and links the release", () => {
    const { onClose } = setup(entry({ state: "done", link: "https://github.com/o/r/releases/tag/v0.17.0" }));
    expect(screen.getByRole("heading", { name: "Released v0.17.0" })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open the release/ }).getAttribute("href")).toBe(
      "https://github.com/o/r/releases/tag/v0.17.0",
    );
    expect(screen.queryByRole("button", { name: /^Release v/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("never makes a link from an address that is not https", () => {
    setup(entry({ notes: "- bad ([#1](javascript:alert(1)))" }));
    expect(screen.queryByRole("link", { name: "#1" })).toBeNull();
  });
});

describe("while the office waits for GitHub (release-card-busy-state)", () => {
  const stopped = entry({
    state: "stopped",
    reason: "The main line's checks are running.",
    checks: [
      { id: "main-green", ok: false, reason: "The main line's checks are running." },
      ok("notes", "ok"),
    ],
  });

  const renderCard = (e: ReleaseEntry) => {
    const onPress = vi.fn();
    const view = render(<ReleaseCard entry={e} onPress={onPress} onClose={vi.fn()} />);
    const again = (next: ReleaseEntry) => {
      view.rerender(<ReleaseCard entry={next} onPress={onPress} onClose={vi.fn()} />);
    };
    return { onPress, again };
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  it("Check again: shows Checking…, disables every button, and counts one press however often it is clicked", () => {
    const { onPress } = renderCard(stopped);
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Check again" });
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    const busy = screen.getByRole<HTMLButtonElement>("button", { name: /Checking/ });
    expect(busy.disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Not now" }).disabled).toBe(true);
    expect(screen.getByRole("dialog").getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status").textContent).toMatch(/Checking with GitHub/);
  });

  it("Release: shows Publishing… and cannot be pressed twice", () => {
    const { onPress } = renderCard(entry());
    fireEvent.click(screen.getByRole("button", { name: "Release v0.17.0" }));
    fireEvent.click(screen.getByRole("button", { name: /Publishing/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Edit notes or version" }).disabled).toBe(
      true,
    );
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Not now" }).disabled).toBe(true);
  });

  it("Save changes: shows Saving… while the notes are checked again", () => {
    const { onPress } = renderCard(entry());
    fireEvent.click(screen.getByRole("button", { name: "Edit notes or version" }));
    fireEvent.change(screen.getByLabelText("Version"), { target: { value: "v0.17.1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status").textContent).toMatch(/Saving/);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /Publishing|Release v/ }).disabled).toBe(
      true,
    );
  });

  it("shows the result when the office answers: a changed card ends the waiting", () => {
    const { again } = renderCard(stopped);
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    again({ ...stopped, reason: "The main line's checks are failing." });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(false);
    expect(screen.getByRole("dialog").getAttribute("aria-busy")).not.toBe("true");
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("an answer with the same words still ends the waiting (the office sent a fresh card)", () => {
    const { again } = renderCard(stopped);
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    again({ ...stopped });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(false);
  });

  it("never waits for ever: after a minute without an answer the buttons come back", () => {
    vi.useFakeTimers();
    renderCard(stopped);
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /Checking/ }).disabled).toBe(true);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(false);
  });

  it("does not dim or disable anything before a press", () => {
    renderCard(stopped);
    expect(screen.getByRole("dialog").getAttribute("aria-busy")).not.toBe("true");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(false);
  });
});

describe("the orange row in Needs you", () => {
  it("shows a ready release with Review release, and a stopped one with Review", () => {
    const onReview = vi.fn();
    render(
      <ReleaseRows
        entries={[entry(), entry({ id: "r2", version: "v0.3.2", state: "stopped", repo: "o/lakeshore-app" })]}
        onReview={onReview}
      />,
    );
    const list = screen.getByRole("list", { name: "Releases" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0] as HTMLElement).getByText("Release v0.17.0")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Review release" }));
    expect(onReview).toHaveBeenCalledWith("r1");
    expect(within(rows[1] as HTMLElement).getByText("Stopped")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Review" }));
    expect(onReview).toHaveBeenCalledWith("r2");
  });

  it("shows nothing when nothing waits", () => {
    const { container } = render(<ReleaseRows entries={[]} onReview={() => undefined} />);
    expect(container.firstChild).toBeNull();
  });
});
