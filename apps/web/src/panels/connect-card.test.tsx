import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ConnectCardView } from "../office-model/release-connect.ts";
import { ConnectCard } from "./ConnectCard.tsx";

const card = (change: Partial<ConnectCardView> = {}): ConnectCardView => ({
  repo: "o/next-game",
  kind: "waiting",
  checkedAt: Date.now(),
  installed: "missing",
  list: "missing",
  rule: "unknown",
  missing: "not-installed",
  installUrl: "https://github.com/apps/rosa/installations/new",
  ...change,
});

const setup = (view: ConnectCardView) => {
  const onNotNow = vi.fn();
  const onClose = vi.fn();
  render(<ConnectCard card={view} onNotNow={onNotNow} onClose={onClose} now={Date.now()} />);
  return { onNotNow, onClose };
};

describe("the connect card (spec: One card for a project that is not connected)", () => {
  it("shows the three pieces in a fixed order, each with a word, and one button for the owner's step", () => {
    setup(card());
    expect(screen.getByRole("dialog", { name: "Connect next-game" })).toBeTruthy();
    expect(screen.getByText("One step is left, and it is yours")).toBeTruthy();
    const rows = screen.getAllByRole("listitem").map((row) => row.textContent);
    expect(rows[0]).toContain("Rosa's App installed");
    expect(rows[0]).toContain("Not yet");
    expect(rows[1]).toContain("On the release list");
    expect(rows[1]).toContain("After step 1");
    expect(rows[2]).toContain("Main-line rule");
    const button = screen.getByRole("link", { name: "Open GitHub to install Rosa's App" });
    expect(button.getAttribute("href")).toBe("https://github.com/apps/rosa/installations/new");
    expect(button.getAttribute("target")).toBe("_blank");
    expect(button.getAttribute("rel")).toContain("noreferrer");
    // The only other control is the quiet Not now and the close button.
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["×", "Not now"]);
  });

  it("has no Check again button: the card ticks itself on the next check", () => {
    setup(card());
    expect(screen.queryByText(/check again/i)).toBeNull();
    expect(screen.getByText(/Checked/)).toBeTruthy();
  });

  it("Not now sends the project's name and closes the card", () => {
    const { onNotNow, onClose } = setup(card());
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onNotNow).toHaveBeenCalledWith("o/next-game");
    expect(onClose).toHaveBeenCalled();
  });

  it("while the office is working it shows no button and no Not now", () => {
    setup(card({ installed: "ok", missing: "not-listed" }));
    expect(screen.queryByRole("link", { name: /Open GitHub/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Not now" })).toBeNull();
    expect(screen.getByText("The office is finishing the setup")).toBeTruthy();
  });

  it("a stop offers one link, never a button that changes anything", () => {
    setup(card({ installed: "ok", list: "ok", rule: "missing", missing: "rule-skippable" }));
    const link = screen.getByRole("link", { name: "Open the rule ↗" });
    expect(link.getAttribute("href")).toBe("https://github.com/o/next-game/settings/rules");
    expect(screen.queryByRole("button", { name: "Not now" })).toBeNull();
  });

  it("the connected card says what the office did and links the rules page to undo it", () => {
    setup({ repo: "o/next-game", kind: "connected", checkedAt: 1, addedToList: true, madeRule: true });
    const box = screen.getByRole("status");
    expect(within(box).getByText("Connected")).toBeTruthy();
    expect(box.textContent).toContain("made the main-line rule");
    expect(screen.getByRole("link", { name: "Undo the rule in GitHub ↗" }).getAttribute("href")).toBe(
      "https://github.com/o/next-game/settings/rules",
    );
  });

  it("every state shows a word as well as an icon, never colour alone", () => {
    setup(card({ installed: "ok", list: "ok", rule: "missing", missing: "no-rule" }));
    const rows = screen.getAllByRole("listitem");
    expect(rows.map((row) => row.getAttribute("data-state"))).toEqual(["done", "done", "wait"]);
    for (const row of rows) expect(row.querySelector(".piece-word")?.textContent).toBeTruthy();
  });
});
