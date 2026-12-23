import { fireEvent, render, screen, within } from "@testing-library/react";
import type { LibraryDetail, LibraryDraft, LibraryResult } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { AgentEditor } from "./AgentEditor.tsx";

const agent: LibraryDetail = {
  slug: "builder",
  name: "Builder",
  short: "Builds what the spec says.",
  version: 4,
  mark: "Edited by you",
  shared: true,
  recommended: 1,
  hasDefault: true,
  newerDefault: false,
  suggestions: 0,
  description: "Builds an approved change.",
  rules: "## Role\nYou build.",
  model: "claude-sonnet-5-5",
  tools: ["Read"],
  projects: ["next-game"],
};

function edit(over: Partial<React.ComponentProps<typeof AgentEditor>> = {}) {
  const props: React.ComponentProps<typeof AgentEditor> = {
    agent,
    projects: ["next-game", "hub"],
    result: undefined,
    onSave: () => undefined,
    onCreate: () => undefined,
    onReset: () => undefined,
    onCancel: () => undefined,
    ...over,
  };
  return render(<AgentEditor {...props} />);
}
const type = (label: string | RegExp, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

describe("editing an agent (shared-agent-library)", () => {
  it("fills the fields in the drawn order and keeps Save off until something changes", () => {
    edit();
    const labels = screen.getAllByTestId("field").map((f) => f.getAttribute("data-name"));
    expect(labels).toEqual([
      "Name",
      "Short line",
      "Description",
      "Rules",
      "Model",
      "Recommended for",
      "Share",
    ]);
    expect((screen.getByLabelText("Short line") as HTMLInputElement).value).toBe(
      "Builds what the spec says.",
    );
    expect((screen.getByRole("button", { name: /^Save/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("says which version Save will make when the words change, with live character counts", () => {
    edit();
    expect(screen.getByText("26 / 90")).toBeTruthy();
    type("Short line", "Builds well.");
    expect(screen.getByText("12 / 90")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save as version 5" })).toBeTruthy();
  });

  it("sends only plain fields when saved, and keeps the version label honest for a sharing-only change", () => {
    const onSave = vi.fn<(slug: string, draft: LibraryDraft) => void>();
    edit({ onSave });
    fireEvent.click(screen.getByRole("switch", { name: /Share with all projects/ }));
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSave).toHaveBeenCalledWith("builder", {
      short: "Builds what the spec says.",
      description: "Builds an approved change.",
      rules: "## Role\nYou build.",
      projects: ["next-game"],
      shared: false,
      model: "claude-sonnet-5-5",
    });
  });

  it("adds the four headings to an empty rules box and shows its size", () => {
    edit({ agent: { ...agent, rules: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Add the four headings" }));
    const rules = screen.getByLabelText("Rules") as HTMLTextAreaElement;
    expect(rules.value).toBe("## Role\n\n## Mission\n\n## Core directives\n\n## Workflow\n");
    expect(screen.getByText(/0\.1 KB \/ 8 KB/)).toBeTruthy();
  });

  it("refuses a too-long description on Save, in fixed words, and keeps the text", () => {
    const onSave = vi.fn();
    edit({ onSave });
    const long = "x".repeat(241);
    type("Description", long);
    fireEvent.click(screen.getByRole("button", { name: /^Save/ }));
    expect(screen.getByText("Too long. 240 characters at most.")).toBeTruthy();
    expect((screen.getByLabelText("Description") as HTMLTextAreaElement).value).toBe(long);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("shows the office's refusal under its field without repeating the text", () => {
    const result: LibraryResult = {
      action: "save",
      slug: "builder",
      ok: false,
      errors: [{ field: "rules", reason: "Rules may not hold hidden characters." }],
    };
    edit({ result });
    const rules = screen.getByLabelText("Rules").closest("[data-testid=field]") as HTMLElement;
    expect(within(rules).getByText("Rules may not hold hidden characters.")).toBeTruthy();
  });

  it("adds and removes recommended projects as chips", () => {
    edit();
    expect(screen.getByRole("button", { name: "Remove next-game" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Add a project"), { target: { value: "hub" } });
    expect(screen.getByRole("button", { name: "Remove hub" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Remove next-game" }));
    expect(screen.queryByRole("button", { name: "Remove next-game" })).toBeNull();
  });

  it("warns that anyone with the address can read a shared agent", () => {
    edit();
    expect(
      screen.getByText("Anyone with the library address can read this. Keep private details out."),
    ).toBeTruthy();
  });

  it("offers Use the default only for an agent with shipped words, and Cancel always", () => {
    const onReset = vi.fn();
    const onCancel = vi.fn();
    const { unmount } = edit({ onReset, onCancel });
    fireEvent.click(screen.getByRole("button", { name: "Use the default" }));
    expect(onReset).toHaveBeenCalledWith("builder");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
    unmount();
    edit({ agent: { ...agent, hasDefault: false } });
    expect(screen.queryByRole("button", { name: "Use the default" })).toBeNull();
  });
});

describe("making a new agent", () => {
  it("starts empty, asks for a name, and says it will save as version 1", () => {
    const onCreate = vi.fn<(draft: LibraryDraft) => void>();
    edit({ agent: undefined, onCreate });
    expect((screen.getByRole("button", { name: "Save as version 1" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    type("Name", "iOS builder");
    type("Short line", "Builds iOS apps.");
    type("Description", "Builds iOS apps test first.");
    type("Rules", "## Role\nYou build.");
    fireEvent.click(screen.getByRole("button", { name: "Save as version 1" }));
    expect(onCreate).toHaveBeenCalledWith({
      name: "iOS builder",
      short: "Builds iOS apps.",
      description: "Builds iOS apps test first.",
      rules: "## Role\nYou build.",
      projects: [],
      shared: true,
      model: "claude-sonnet-5-5",
    });
  });

  it("does not offer Use the default for a new agent", () => {
    edit({ agent: undefined });
    expect(screen.queryByRole("button", { name: "Use the default" })).toBeNull();
  });
});
