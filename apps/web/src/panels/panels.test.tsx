import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CEO_LOOK, lookFor } from "../office-model/index.ts";
import { row } from "../test-support/rows.ts";
import { KeyHelp } from "./KeyHelp.tsx";
import { NeedsYouTray } from "./NeedsYouTray.tsx";
import { OfflineBanner } from "./OfflineBanner.tsx";
import { SummaryLine } from "./SummaryLine.tsx";
import { TeamList } from "./TeamList.tsx";

const NOW = Date.UTC(2026, 11, 4, 17, 30);
const MIN = 60_000;

describe("SummaryLine", () => {
  it('reads "2 working · 1 needs you · 5 free" with the local time', () => {
    const rows = [
      row("a", "A", { state: "calling_tool" }),
      row("b", "B", { state: "calling_tool" }),
      row("c", "C", { state: "blocked" }),
      ...["d", "e", "f", "g", "h"].map((id) => row(id, id, { state: "idle" })),
    ];

    render(<SummaryLine rows={rows} now={NOW} timeZone="America/Denver" />);

    expect(screen.getByRole("status").textContent).toBe("2 working · 1 needs you · 5 free");
    expect(screen.getByText("10:30 AM")).toBeDefined();
  });
});

describe("SummaryLine release", () => {
  it('reads "Parks & Recs | v0.7.0", with the bar as quiet decoration', () => {
    const { container } = render(
      <SummaryLine rows={[]} now={NOW} version="v0.7.0" timeZone="America/Denver" />,
    );

    const title = container.querySelector("strong");
    expect(title?.textContent).toBe("Parks & Recs | v0.7.0");
    expect(screen.getByText("v0.7.0").className).toBe("version");
    expect(container.querySelector(".sep")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("shows only the office name until the office says which release it is", () => {
    const { container } = render(<SummaryLine rows={[]} now={NOW} timeZone="America/Denver" />);

    expect(container.querySelector("strong")?.textContent).toBe("Parks & Recs");
  });
});

describe("TeamList: cloud work", () => {
  const team = [row("builder", "Builder", { state: "idle" })];
  const props = { now: NOW, onSelect: () => undefined, ceoLook: CEO_LOOK, onOpenYou: () => undefined };
  const line = () => document.querySelector(".cloud-work")?.textContent;

  it("Relay not set up: one line says how to set it up", () => {
    render(<TeamList rows={team} cloudCrew={{ on: false }} {...props} />);
    expect(line()).toBe("Cloud work: not set up · see docs/cloud-crew.md");
  });

  it("Waiting for the first cloud thread: the line says it is on", () => {
    render(<TeamList rows={team} cloudCrew={{ on: true }} {...props} />);
    expect(line()).toBe("Cloud work: on");
  });

  it("Wrong read key: the line says the relay refused the key", () => {
    render(<TeamList rows={team} cloudCrew={{ on: true, refused: true }} {...props} />);
    expect(line()).toBe("Cloud work: Read key refused. See docs/cloud-crew.md");
  });

  it("shows no cloud line until the office says whether cloud work is set up", () => {
    render(<TeamList rows={team} {...props} />);
    expect(line()).toBeUndefined();
  });

  it("A cloud thread at work: the teammate's own row says Thinking with the small cloud chip, and no group appears", () => {
    const sam = row("builder", "Builder", { state: "thinking", runsIn: "cloud" });
    render(<TeamList rows={[sam]} cloudCrew={{ on: true }} {...props} />);

    const list = screen.getByRole("navigation", { name: "Team" });
    const button = within(list).getByRole("button", { name: /Builder/ });
    expect(button.textContent).toContain("Thinking");
    expect(within(button).getByText("In the cloud").className).toContain("chip-cloud");
    expect(screen.queryByRole("group", { name: "Cloud crew" })).toBeNull();
  });

  it("shows no cloud chip for work on a computer", () => {
    render(<TeamList rows={[row("builder", "Builder", { state: "thinking" })]} {...props} />);
    expect(screen.queryByText("In the cloud")).toBeNull();
  });
});

describe("TeamList", () => {
  const rows = [
    row("builder", "Builder", { state: "calling_tool", tool: "Bash", since: NOW - 3 * MIN }),
    row("reviewer", "Reviewer", { state: "blocked" }),
  ];

  it("lists the agent waiting for you above the one using a tool, with status and doing-now words", () => {
    render(
      <TeamList
        rows={rows}
        now={NOW}
        onSelect={() => undefined}
        ceoLook={CEO_LOOK}
        onOpenYou={() => undefined}
      />,
    );

    const items = within(screen.getByRole("navigation", { name: "Team" })).getAllByRole("button");
    expect(items.map((item) => item.textContent)).toEqual([
      "YouCEO",
      "ReviewerWaiting for youNeeds your OK",
      "BuilderWorkingRunning a commandfor 3 min",
    ]);
  });

  it("does not repeat the status word as doing-now words", () => {
    render(
      <TeamList
        rows={[row("qa", "QA tester", { state: "idle" })]}
        now={NOW}
        onSelect={() => undefined}
        ceoLook={CEO_LOOK}
        onOpenYou={() => undefined}
      />,
    );

    expect(screen.getByRole("button", { name: /QA tester/ }).textContent).toBe("QA testerFree");
  });

  it("starts with you, the CEO, then shows every agent's face, drawn from their look", () => {
    render(
      <TeamList
        rows={rows}
        now={NOW}
        onSelect={() => undefined}
        ceoLook={CEO_LOOK}
        onOpenYou={() => undefined}
      />,
    );

    const items = within(screen.getByRole("navigation", { name: "Team" })).getAllByRole("listitem");
    expect(items[0]?.textContent).toBe("YouCEO");
    expect(items[0]?.querySelector("svg.avatar.ceo")).not.toBeNull();
    const avatar = items[1]?.querySelector("svg.avatar");
    expect(avatar?.getAttribute("aria-hidden")).toBe("true");
    // The face is the agent's skin colour from their look, so it matches them in the 3D room.
    const fills = [...(avatar?.querySelectorAll("[fill]") ?? [])].map((e) => e.getAttribute("fill"));
    // The Reviewer comes first, because they are waiting for you.
    expect(fills).toContain(lookFor(row("reviewer", "Reviewer", { state: "blocked" }).member).skin);
  });

  it("opens your own card from your row, which shows the look you chose", () => {
    const onOpenYou = vi.fn();
    const redBun = { ...CEO_LOOK, style: "bun", hair: "#b4472d" } as const;
    render(
      <TeamList rows={rows} now={NOW} onSelect={() => undefined} ceoLook={redBun} onOpenYou={onOpenYou} />,
    );

    const you = screen.getByRole("button", { name: /You/ });
    fireEvent.click(you);

    expect(onOpenYou).toHaveBeenCalled();
    const fills = [...you.querySelectorAll("[fill]")].map((e) => e.getAttribute("fill"));
    expect(fills).toContain("#b4472d");
  });

  it("opens the agent's card when a row is clicked", () => {
    const onSelect = vi.fn();
    render(
      <TeamList rows={rows} now={NOW} onSelect={onSelect} ceoLook={CEO_LOOK} onOpenYou={() => undefined} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Builder/ }));

    expect(onSelect).toHaveBeenCalledWith("builder");
  });
});

describe("NeedsYouTray", () => {
  it("Stopped at a gate: says what the agent wants to do in plain words, never the command", () => {
    const rows = [row("reviewer", "Reviewer", { state: "blocked", tool: "Bash", since: NOW - MIN })];

    render(<NeedsYouTray rows={rows} now={NOW} onShow={() => undefined} />);

    const tray = screen.getByRole("complementary", { name: "Needs you" });
    expect(within(tray).getByText("wants to run a command")).toBeDefined();
  });

  it("lists who waits for your OK with project and how long, and points to Claude Code", () => {
    const onShow = vi.fn();
    const rows = [
      row("reviewer", "Reviewer", { state: "blocked", project: "parks-and-recs", since: NOW - 4 * MIN }),
    ];

    render(<NeedsYouTray rows={rows} now={NOW} onShow={onShow} />);
    fireEvent.click(screen.getByRole("button", { name: "Show me" }));

    const tray = screen.getByRole("complementary", { name: "Needs you" });
    expect(within(tray).getByText("Reviewer")).toBeDefined();
    expect(within(tray).getByText("parks-and-recs")).toBeDefined();
    expect(within(tray).getByText("for 4 min")).toBeDefined();
    expect(within(tray).getByText(/Answer in Claude Code/)).toBeDefined();
    // One short line of help, shown once (spec: polish-office-ux).
    expect(tray.querySelectorAll(".hint")).toHaveLength(1);
    expect(within(tray).queryByRole("button", { name: /approve|deny/i })).toBeNull();
    expect(onShow).toHaveBeenCalledWith("reviewer");
  });

  it("says N jumps to the next one while the key is on (spec: needs-you-alert)", () => {
    const rows = [row("reviewer", "Reviewer", { state: "blocked" })];
    const { rerender } = render(<NeedsYouTray rows={rows} now={NOW} onShow={() => undefined} jumpKey />);
    const tray = screen.getByRole("complementary", { name: "Needs you" });
    expect(tray.textContent).toContain("N jumps to the next one");

    rerender(<NeedsYouTray rows={rows} now={NOW} onShow={() => undefined} jumpKey={false} />);
    expect(tray.textContent).not.toContain("Press N");
  });

  it("shows how many wait in a badge, and folds the list away when its header is clicked", () => {
    render(
      <NeedsYouTray
        rows={[row("qa", "QA tester", { state: "blocked" }), row("rv", "Reviewer", { state: "blocked" })]}
        now={NOW}
        onShow={() => undefined}
      />,
    );
    const tray = screen.getByRole("complementary", { name: "Needs you" });
    expect(within(tray).getByText("2", { selector: ".count" })).toBeDefined();

    const header = within(tray).getByRole("button", { name: /Needs you/ });
    expect(header.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(header);
    expect(header.getAttribute("aria-expanded")).toBe("false");
    expect(within(tray).queryByRole("list")).toBeNull();

    fireEvent.click(header);
    expect(within(tray).getAllByRole("listitem")).toHaveLength(2);
  });

  it("Approve a command: shows what the agent asks to run and sends your Approve", () => {
    const onAnswer = vi.fn();
    const rows = [row("builder", "Leo", { state: "blocked", tool: "Bash", since: NOW - MIN })];
    const questions = [{ id: "q1", agentId: "builder", tool: "Bash", preview: "npm test" }];

    render(
      <NeedsYouTray
        rows={rows}
        now={NOW}
        onShow={() => undefined}
        questions={questions}
        onAnswer={onAnswer}
      />,
    );

    const tray = screen.getByRole("complementary", { name: "Needs you" });
    expect(within(tray).getByText("npm test").tagName).toBe("CODE");
    expect(within(tray).getByText("Approve or Deny here, or answer in Claude Code.")).toBeDefined();
    fireEvent.click(within(tray).getByRole("button", { name: "Approve" }));
    expect(onAnswer).toHaveBeenCalledWith("q1", "allow");
  });

  it("Deny a change: asks once more, and Cancel sends nothing", () => {
    const onAnswer = vi.fn();
    const rows = [row("builder", "Leo", { state: "blocked", tool: "Edit" })];
    const questions = [{ id: "q2", agentId: "builder", tool: "Edit", preview: "src/app.ts" }];
    render(
      <NeedsYouTray
        rows={rows}
        now={NOW}
        onShow={() => undefined}
        questions={questions}
        onAnswer={onAnswer}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Deny" }));
    expect(screen.getByText("Deny Leo changing this file?")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onAnswer).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Deny" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, deny" }));
    expect(onAnswer).toHaveBeenCalledWith("q2", "deny");
  });

  it("without a way to answer (answering is off), shows no buttons even if a question is known", () => {
    const rows = [row("builder", "Leo", { state: "blocked", tool: "Bash" })];
    const questions = [{ id: "q1", agentId: "builder", tool: "Bash", preview: "npm test" }];
    render(<NeedsYouTray rows={rows} now={NOW} onShow={() => undefined} questions={questions} />);

    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByText("npm test")).toBeNull();
    expect(screen.getByText(/Answer in Claude Code/)).toBeDefined();
  });

  it("can start folded, as on a phone", () => {
    render(
      <NeedsYouTray
        rows={[row("qa", "QA tester", { state: "blocked" })]}
        now={NOW}
        onShow={() => undefined}
        startOpen={false}
      />,
    );

    expect(screen.queryByRole("list")).toBeNull();
  });

  it('says "Nothing needs you right now" and looks calm when nobody waits', () => {
    render(
      <NeedsYouTray
        rows={[row("builder", "Builder", { state: "idle" })]}
        now={NOW}
        onShow={() => undefined}
      />,
    );

    const tray = screen.getByRole("complementary", { name: "Needs you" });
    expect(tray.textContent).toContain("Nothing needs you right now");
    expect(tray.className).toContain("calm");
  });

  it("leaves out the project and the wait when the office does not know them", () => {
    render(
      <NeedsYouTray
        rows={[row("qa", "QA tester", { state: "blocked" })]}
        now={NOW}
        onShow={() => undefined}
      />,
    );

    const item = within(screen.getByRole("complementary", { name: "Needs you" })).getByRole("listitem");
    expect(item.textContent).toBe("QA testerNo link yetShow me");
  });
});

describe("OfflineBanner", () => {
  it("says the office is offline only while it is", () => {
    const { rerender } = render(<OfflineBanner status="offline" />);
    expect(screen.getByRole("alert").textContent).toBe("The office is offline, reconnecting…");

    rerender(<OfflineBanner status="live" />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("KeyHelp", () => {
  it("explains how to get the private link", () => {
    render(<KeyHelp />);

    expect(screen.getByText("npm run office:open")).toBeDefined();
  });
});
