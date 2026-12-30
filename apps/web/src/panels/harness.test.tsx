import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BadgeIcon, HowItRuns, OutsideToolChip, ToolIcon } from "./HarnessIcons.tsx";

const NOW = Date.UTC(2026, 11, 5, 17, 0);
const builder = {
  runsOn: "computer",
  definition: "builder.md",
  tools: ["Read", "Grep", "Glob", "Write", "Edit", "Bash"],
  signOff: ["merge-to-main"],
} as const;

describe("name tag icons", () => {
  it("Scheduled agent and Helper badge: each badge is read aloud in words", () => {
    render(
      <>
        <BadgeIcon badge={{ kind: "schedule", words: "Runs on a schedule" }} />
        <BadgeIcon badge={{ kind: "helper", words: "Helper of Generalist" }} />
      </>,
    );

    expect(screen.getByRole("img", { name: "Runs on a schedule" })).toBeDefined();
    expect(screen.getByRole("img", { name: "Helper of Generalist" })).toBeDefined();
  });

  it("Editing: a pencil for an editing tool, labelled with what the agent is doing", () => {
    render(<ToolIcon tool="Edit" words="Editing a file" />);

    expect(screen.getByRole("img", { name: "Editing a file" }).getAttribute("class")).toContain(
      "tool-editing",
    );
  });
});

describe("Codex badge (add-codex-agent)", () => {
  it("shows a short chip, read aloud as 'Runs in OpenAI Codex'", () => {
    const codex = { runsOn: "computer", outsideTool: "OpenAI Codex", tools: "all", signOff: [] } as const;
    render(<OutsideToolChip row={{ member: { harness: codex } }} />);
    expect(screen.getByRole("img", { name: "Runs in OpenAI Codex" }).textContent).toBe("Codex");
  });

  it("shows nothing for a Claude Code agent", () => {
    const { container } = render(<OutsideToolChip row={{ member: { harness: builder } }} />);
    expect(container.textContent).toBe("");
  });

  it("shows the Antigravity chip when a shared teammate runs an active Antigravity session", () => {
    render(<OutsideToolChip row={{ outsideTool: "Antigravity", member: { harness: builder } }} />);
    expect(screen.getByRole("img", { name: "Runs in Antigravity" }).textContent).toBe("Antigravity");
  });
});

describe("How it runs", () => {
  it("Builder's permissions: chips grouped under Can use, Needs your OK and Can't use", () => {
    render(<HowItRuns row={{ member: { harness: builder } }} titleOf={(id) => id} now={NOW} />);

    const section = screen.getByRole("region", { name: "How it runs" });
    const group = (label: string) => section.querySelector(`.chips-${label}`)?.textContent;
    expect(group("can")).toBe("Can useReadGrepGlobWriteEditBash");
    expect(group("ask")).toBe("Needs your OKMerge to main");
    expect(group("cannot")).toBe("Can't useWeb searchWeb pages");
    expect(within(section).getByText("Default (set in Claude Code)")).toBeDefined();
    expect(within(section).getByText("Never")).toBeDefined();
  });

  it("shows Antigravity in 'Runs in' and uses Antigravity permissions when the session runs there", () => {
    render(
      <HowItRuns
        row={{ outsideTool: "Antigravity", member: { harness: builder } }}
        titleOf={(id) => id}
        now={NOW}
      />,
    );

    const section = screen.getByRole("region", { name: "How it runs" });
    expect(within(section).getByText("Antigravity")).toBeDefined();
    expect(section.querySelector(".chips-can")?.textContent).toBe(
      "Can useSet in Antigravity (not reported)",
    );
  });
});
