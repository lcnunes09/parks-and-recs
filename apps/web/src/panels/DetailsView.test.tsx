import { fireEvent, render, screen, within } from "@testing-library/react";
import type { LibraryCard, LibraryDetail } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { DetailsView } from "./DetailsView.tsx";

const NOW = new Date(2026, 11, 23, 12, 0).getTime();
const card = (over: Partial<LibraryCard> = {}): LibraryCard => ({
  slug: "builder",
  name: "Builder",
  short: "Builds what the spec says, test first.",
  version: 4,
  mark: "Edited by you",
  shared: true,
  recommended: 0,
  hasDefault: true,
  newerDefault: false,
  suggestions: 0,
  ...over,
});
const detail = (over: Partial<LibraryDetail> = {}): LibraryDetail => ({
  ...card(),
  description: "Builds an approved change, one small step at a time.",
  rules:
    "## Role\nYou build.\n## Mission\nShip it.\n## Core directives\n- Test first\n## Workflow\n1. Red\n2. Green",
  model: "claude-sonnet-5-5",
  tools: ["Read", "Edit"],
  projects: ["next-game"],
  changedAt: new Date(2026, 11, 23, 9, 12).getTime(),
  ...over,
});

const EDITING = {
  projects: ["next-game"],
  result: undefined,
  onClearResult: () => undefined,
  onSave: () => undefined,
  onCreate: () => undefined,
  onReset: () => undefined,
};

function show(over: Partial<React.ComponentProps<typeof DetailsView>> = {}) {
  const props: React.ComponentProps<typeof DetailsView> = {
    library: [card()],
    now: NOW,
    open: undefined,
    onOpen: () => undefined,
    onClose: () => undefined,
    ...EDITING,
    ...over,
  };
  return render(<DetailsView {...props} />);
}

describe("the Details page (shared-agent-library)", () => {
  it("shows a card per agent with its short line, version, mark and who can read it", () => {
    show({
      library: [
        card(),
        card({ slug: "reviewer", name: "Reviewer", version: 1, mark: "Default", shared: false }),
      ],
    });
    const first = screen.getByRole("button", { name: /Builder/ });
    expect(within(first).getByText("Builds what the spec says, test first.")).toBeTruthy();
    expect(within(first).getByText("v4")).toBeTruthy();
    expect(within(first).getByText("Edited by you")).toBeTruthy();
    expect(within(first).getByText("Shared")).toBeTruthy();
    const second = screen.getByRole("button", { name: /Reviewer/ });
    expect(within(second).getByText("Only here")).toBeTruthy();
    expect(within(second).getByText("Default")).toBeTruthy();
  });

  it("says how many projects an agent is recommended for, only when it is", () => {
    show({
      library: [
        card({ recommended: 1 }),
        card({ slug: "b2", name: "Other", recommended: 3 }),
        card({ slug: "b3", name: "Plain" }),
      ],
    });
    expect(screen.getByText("Recommended for 1 project")).toBeTruthy();
    expect(screen.getByText("Recommended for 3 projects")).toBeTruthy();
    expect(screen.getAllByText(/Recommended for/)).toHaveLength(2);
  });

  it("shows the grey newer-default line and the blue suggestion chip only when true", () => {
    show({ library: [card({ newerDefault: true, suggestions: 1 }), card({ slug: "plain", name: "Plain" })] });
    expect(screen.getAllByText("A newer default exists")).toHaveLength(1);
    expect(screen.getAllByText("1 suggestion")).toHaveLength(1);
  });

  it("opens an agent when its card is pressed", () => {
    const onOpen = vi.fn();
    show({ onOpen });
    fireEvent.click(screen.getByRole("button", { name: /Builder/ }));
    expect(onOpen).toHaveBeenCalledWith("builder");
  });

  it("says nothing is in the library yet when it is empty", () => {
    show({ library: [] });
    expect(screen.getByText(/No agents in the library yet/)).toBeTruthy();
  });
});

describe("the agent pop-up", () => {
  it("reads in the fixed order with the header, rules in four parts and the honest note", () => {
    show({ open: { slug: "builder", agent: detail() } });
    const dialog = screen.getByRole("dialog", { name: "Builder" });
    expect(within(dialog).getByText("v4 · Edited by you · Today 09:12")).toBeTruthy();
    const headings = within(dialog)
      .getAllByRole("heading")
      .filter((h) => h.tagName !== "H2")
      .map((h) => h.textContent);
    expect(headings).toEqual([
      "In one line",
      "Description",
      "Rules",
      "Role",
      "Mission",
      "Core directives",
      "Workflow",
      "Library",
      "Suggestions",
      "Facts",
    ]);
    expect(within(dialog).getByText(/Threads that start from now on will read this version/)).toBeTruthy();
    expect(
      within(dialog).getByText(/A thread follows an agent only if it reads the library address/),
    ).toBeTruthy();
  });

  it("states sharing and recommendations under Library, and the model and tools under Facts", () => {
    show({ open: { slug: "builder", agent: detail() } });
    const dialog = screen.getByRole("dialog", { name: "Builder" });
    expect(within(dialog).getByText("Shared with all projects")).toBeTruthy();
    expect(within(dialog).getByText("Recommended for: next-game")).toBeTruthy();
    expect(within(dialog).getByText("Model: claude-sonnet-5-5")).toBeTruthy();
    expect(within(dialog).getByText("Tools: Read, Edit")).toBeTruthy();
  });

  it("shows rules as plain text, never as markup", () => {
    show({ open: { slug: "builder", agent: detail({ rules: "## Role\n<img src=x onerror=alert(1)>" }) } });
    const dialog = screen.getByRole("dialog", { name: "Builder" });
    expect(dialog.querySelector("img")).toBeNull();
    expect(within(dialog).getByText("<img src=x onerror=alert(1)>")).toBeTruthy();
  });

  it("waits quietly for the words, says when the agent is gone, and closes", () => {
    const onClose = vi.fn();
    const { rerender } = show({ open: { slug: "builder" }, onClose });
    expect(screen.getByText("Reading the agent...")).toBeTruthy();
    rerender(
      <DetailsView
        library={[card()]}
        now={NOW}
        open={{ slug: "builder", agent: null }}
        onOpen={() => undefined}
        onClose={onClose}
        {...EDITING}
      />,
    );
    expect(screen.getByText("This agent is not in the library any more.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("closes with Escape", () => {
    const onClose = vi.fn();
    show({ open: { slug: "builder", agent: detail() }, onClose });
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Builder" }), { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});

describe("editing from Details (shared-agent-library)", () => {
  const detailed = { slug: "builder", agent: detail() };

  it("opens an empty editor from New agent and sends a create", () => {
    const onCreate = vi.fn();
    show({ onCreate });
    fireEvent.click(screen.getByRole("button", { name: "New agent" }));
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "iOS builder" } });
    fireEvent.change(screen.getByLabelText("Short line"), { target: { value: "Builds iOS apps." } });
    fireEvent.click(screen.getByRole("button", { name: "Save as version 1" }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "iOS builder", short: "Builds iOS apps." }),
    );
  });

  it("swaps the reading body for the editor on Edit, and back on Cancel", () => {
    show({ open: detailed });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Short line")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
  });

  it("reads the agent again and clears the answer once a save came back ok", () => {
    const onOpen = vi.fn();
    const onClearResult = vi.fn();
    const result = { action: "save" as const, slug: "builder", ok: true as const, version: 5, changed: true };
    show({ open: detailed, onOpen, onClearResult, result });
    expect(onClearResult).toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledWith("builder");
  });

  it("keeps the editor open with the office's words when a save is refused", () => {
    const result = {
      action: "save" as const,
      slug: "builder",
      ok: false as const,
      errors: [{ field: "short", reason: "Too long. 90 characters at most." }],
    };
    show({ open: detailed, result });
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByText("Too long. 90 characters at most.")).toBeTruthy();
  });
});
