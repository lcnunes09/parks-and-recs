import { fireEvent, render, screen, within } from "@testing-library/react";
import type { FeatureView, LoneRow, ThreadBoard } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { named } from "../test-support/rows.ts";
import { ThreadsPanel, type ThreadsPanelProps } from "./ThreadsPanel.tsx";

const NOW = Date.UTC(2026, 11, 8, 12, 0);
const THREAD = "cse_01ABCDEFGHJKMNPQRSTVWXYZ12";

const leo = named("builder", "Leo", "Builder", { state: "thinking", runsIn: "cloud" });
const priya = named("reviewer", "Priya", "Reviewer", { state: "idle" });
const iris = named("spec-writer", "Iris", "Spec writer", { state: "idle" });
const otto = named("inbox", "Otto", "Inbox Manager", { state: "idle" });

const feature = (over: Partial<FeatureView> = {}): FeatureView => ({
  project: "parks-and-recs",
  name: "role-seating",
  stage: "build",
  steps: [
    { stage: "spec", seen: true, teammate: "spec-writer", model: "claude-sonnet-5-5", working: false },
    { stage: "build", seen: true, teammate: "builder", working: true },
    { stage: "review", seen: false, working: false },
    { stage: "ship", seen: false, working: false },
  ],
  working: ["builder"],
  holder: "builder",
  lastSeenAt: NOW,
  ...over,
});
const NO_THREADS: ThreadBoard = { lone: [], waiting: [] };

function renderPanel(over: Partial<ThreadsPanelProps> = {}) {
  const props: ThreadsPanelProps = {
    rows: [leo, priya, iris, otto],
    features: [feature()],
    threads: NO_THREADS,
    names: {},
    now: NOW,
    count: 0,
    onSelect: () => undefined,
    ...over,
  };
  return render(<ThreadsPanel {...props} />);
}

describe("the Threads panel", () => {
  it("lists each project once as a header with its rows under it", () => {
    renderPanel({ features: [feature(), feature({ name: "show-me" })] });
    expect(screen.getAllByRole("button", { name: /parks-and-recs/ })).toHaveLength(1);
    expect(screen.getByText("Role seating")).toBeTruthy();
    expect(screen.getByText("Show me")).toBeTruthy();
  });

  it("labels each step, and draws three for a quick fix", () => {
    const quick = feature({
      steps: [
        { stage: "build", seen: true, teammate: "builder", working: true },
        { stage: "review", seen: false, working: false },
        { stage: "ship", seen: false, working: false },
      ],
    });
    renderPanel({ features: [quick] });
    const steps = screen.getByRole("list", { name: "Steps of Role seating" });
    expect(
      within(steps)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringContaining("Build"),
      expect.stringContaining("Review"),
      expect.stringContaining("Ship"),
    ]);
  });

  it("shows the pull request badge and one Thread link, and tapping the row opens neither", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    renderPanel({
      features: [feature({ pullRequest: "lcnunes09/parks-and-recs#246", threadId: THREAD })],
    });
    // Tapping the row itself (its title, then its card) goes nowhere: only the two links open anything.
    const row = screen.getByRole("article");
    fireEvent.click(screen.getByText("Role seating"));
    fireEvent.click(row);
    expect(open).not.toHaveBeenCalled();
    open.mockRestore();
    const pr = screen.getByRole("link", { name: "PR 246" });
    expect(pr.getAttribute("href")).toBe("https://github.com/lcnunes09/parks-and-recs/pull/246");
    const thread = screen.getAllByRole("link", { name: "Thread" });
    expect(thread).toHaveLength(1);
    expect(thread[0]?.getAttribute("href")).toBe("https://claude.ai/code/session_01ABCDEFGHJKMNPQRSTVWXYZ12");
  });

  it("puts a row that waits on you first and says what it asks, with Allow and Not now", () => {
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
    const onAnswer = vi.fn();
    renderPanel({
      rows: [blocked, priya],
      features: [feature({ name: "calm", holder: "reviewer", working: [] }), feature()],
      questions: [{ id: "q1", agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" }],
      onAnswer,
      count: 1,
    });
    const rows = screen.getAllByRole("article");
    expect(rows[0]?.textContent).toContain("Role seating");
    expect(rows[0]?.textContent).toContain("Allow this action");
    // What would be allowed is shown before you press anything.
    expect(screen.getByText("npm test")).toBeTruthy();
    expect(onAnswer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    expect(onAnswer).toHaveBeenCalledWith("q1", "allow");
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(onAnswer).toHaveBeenCalledWith("q1", "deny");
  });

  it("puts what a waiting row asks, and its buttons, in one tinted box; a working row has none", () => {
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
    renderPanel({
      rows: [blocked, priya],
      features: [feature(), feature({ name: "calm", holder: "reviewer", working: [] })],
      questions: [{ id: "q1", agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" }],
      onAnswer: vi.fn(),
      count: 1,
    });
    const [waiting, calm] = screen.getAllByRole("article");
    const box = waiting?.querySelector(".ask-box");
    expect(box).not.toBeNull();
    expect(box?.textContent).toContain("Allow this action");
    expect(within(box as HTMLElement).getByRole("button", { name: "Allow" })).toBeTruthy();
    expect(calm?.querySelector(".ask-box")).toBeNull();
  });

  describe("two threads on one teammate, one of them asking to run a command", () => {
    const asking = (sessionId: string, title: string): LoneRow => ({
      project: "parks-and-recs",
      sessionId,
      teammate: "builder",
      title,
      working: false,
      waiting: { kind: "allow", text: "Allow this action", tool: "Bash", canAnswer: true },
      since: NOW,
    });
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
    const threads = {
      lone: [asking("s-asker", "Clean the build"), asking("s-other", "Write the notes")],
      waiting: [],
    };
    const rowOf = (title: string) => screen.getByText(title).closest("article") as HTMLElement;
    const ask = (sessionId: string, id: string, preview: string) => ({
      id,
      agentId: "builder",
      sessionId,
      tool: "Bash",
      preview,
    });

    it("shows the command and Allow only on the thread that asked, and answers only that ask", () => {
      const onAnswer = vi.fn();
      renderPanel({
        rows: [blocked],
        features: [],
        threads,
        questions: [ask("s-asker", "q-rm", "rm -rf build/")],
        onAnswer,
        count: 2,
      });
      expect(within(rowOf("Clean the build")).getByText("rm -rf build/")).toBeTruthy();
      expect(within(rowOf("Write the notes")).queryByRole("button", { name: "Allow" })).toBeNull();
      expect(within(rowOf("Write the notes")).queryByText("rm -rf build/")).toBeNull();
      fireEvent.click(within(rowOf("Clean the build")).getByRole("button", { name: "Allow" }));
      expect(onAnswer).toHaveBeenCalledWith("q-rm", "allow");
      expect(onAnswer).toHaveBeenCalledTimes(1);
    });

    it("gives each thread its own ask when both asked", () => {
      const onAnswer = vi.fn();
      renderPanel({
        rows: [blocked],
        features: [],
        threads,
        questions: [ask("s-asker", "q-rm", "rm -rf build/"), ask("s-other", "q-test", "npm test")],
        onAnswer,
        count: 2,
      });
      fireEvent.click(within(rowOf("Write the notes")).getByRole("button", { name: "Allow" }));
      expect(onAnswer).toHaveBeenCalledWith("q-test", "allow");
      expect(within(rowOf("Write the notes")).queryByText("rm -rf build/")).toBeNull();
    });
  });

  it("draws no hint lines under the list: the drawing has none", () => {
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
    renderPanel({ rows: [blocked], count: 1 });
    const panel = screen.getByRole("complementary", { name: "Threads" });
    expect(panel.textContent).not.toMatch(/jumps to the next/);
    expect(panel.textContent).not.toMatch(/Answer in Claude Code/);
    expect(panel.textContent).not.toMatch(/Allow or Not now here/);
    expect(panel.textContent).not.toMatch(/Cloud work/);
  });

  it("words an ask as the drawing does: the label bold, the action as a short plain label", () => {
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
    renderPanel({ rows: [blocked], features: [feature()], count: 1 });
    const label = screen.getByText("Allow this action");
    expect(label.tagName).toBe("B");
    expect(screen.getByText(/Run a command/)).toBeTruthy();
    expect(screen.queryByText(/wants to run a command/)).toBeNull();
  });

  it("shows the one word Approve on a step's button, and still names the step for a screen reader", () => {
    const waiting = feature({ waiting: "spec", canApprove: true, working: [], stage: "spec" });
    renderPanel({ features: [waiting], onApproveFeature: () => undefined, count: 1 });
    const button = screen.getByRole("button", { name: "Approve the proposal" });
    expect(button.textContent).toBe("Approve");
  });

  describe("a row that waits on you, as the drawing draws it", () => {
    it("shows a question as plain orange text under the title, with no tinted box", () => {
      const asked = {
        ...leo,
        state: "blocked",
        statusLine: "Asked you a question",
        runsIn: "terminal",
      } as typeof leo;
      renderPanel({ rows: [asked], count: 1 });
      const row = screen.getByRole("article");
      expect(row.querySelector(".ask-box")).toBeNull();
      const words = within(row).getByText("Asked you a question");
      expect(words.closest(".thread-state")?.classList.contains("needs")).toBe(true);
      expect(words.tagName).not.toBe("B");
    });

    it("shows a plain 'Needs you' the same way, with no box", () => {
      const calling = { ...leo, state: "blocked", runsIn: "terminal" } as typeof leo;
      renderPanel({ rows: [calling], count: 1 });
      const row = screen.getByRole("article");
      expect(row.querySelector(".ask-box")).toBeNull();
      expect(within(row).getByText("Needs you")).toBeTruthy();
    });

    it("keeps the permission request in its box, bold label then the action", () => {
      const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
      renderPanel({ rows: [blocked], count: 1 });
      expect(screen.getByRole("article").querySelector(".ask-box")).not.toBeNull();
    });

    it("words a step waiting for your approval as 'Spec step · waiting for your approval', the step bold", () => {
      const waiting = feature({ waiting: "spec", canApprove: true, working: [], stage: "spec" });
      renderPanel({ features: [waiting], onApproveFeature: () => undefined, count: 1 });
      const row = screen.getByRole("article");
      const box = row.querySelector(".ask-box") as HTMLElement;
      expect(box.querySelector("b")?.textContent).toBe("Spec step");
      expect(box.textContent).toContain("Spec step · waiting for your approval");
      expect(within(box).getByRole("button", { name: "Approve the proposal" })).toBeTruthy();
    });

    it("names the earlier step that still waits, even when a later step already started", () => {
      const moved = feature({ waiting: "spec", canApprove: true, stage: "build" });
      renderPanel({ features: [moved], onApproveFeature: () => undefined, count: 1 });
      expect(screen.getByText("Spec step")).toBeTruthy();
      expect(screen.getByRole("article").textContent).toContain("waiting for your approval");
    });

    it("words a step with a pull request the same way, with no button and no box", () => {
      const waiting = feature({
        waiting: "build",
        canApprove: false,
        working: [],
        stage: "build",
        pullRequest: "lcnunes09/parks-and-recs#9",
      });
      renderPanel({ features: [waiting], onApproveFeature: () => undefined, count: 1 });
      const row = screen.getByRole("article");
      expect(row.querySelector(".ask-box")).toBeNull();
      expect(row.textContent).toContain("Build step · waiting for your approval");
    });
  });

  it("has no Allow when the office cannot answer, only the way to the thread", () => {
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "cloud" } as typeof leo;
    renderPanel({ rows: [blocked], count: 1 });
    expect(screen.queryByRole("button", { name: "Allow" })).toBeNull();
    expect(screen.getByText("Allow this action")).toBeTruthy();
  });

  it("offers Approve only on a step with no pull request, and only on your press", () => {
    const onApproveFeature = vi.fn();
    const waiting = feature({ waiting: "spec", canApprove: true, working: [], stage: "spec" });
    renderPanel({ features: [waiting], onApproveFeature, count: 1 });
    expect(onApproveFeature).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Approve the proposal" }));
    expect(onApproveFeature).toHaveBeenCalledWith("parks-and-recs", "role-seating", "spec");
  });

  it("has no Approve on a step with a pull request", () => {
    const waiting = feature({
      waiting: "build",
      canApprove: false,
      working: [],
      pullRequest: "lcnunes09/parks-and-recs#9",
    });
    renderPanel({ features: [waiting], onApproveFeature: () => undefined, count: 1 });
    expect(screen.queryByRole("button", { name: /^Approve/ })).toBeNull();
    expect(screen.getByRole("link", { name: "PR 9" })).toBeTruthy();
  });

  it("has a plain heading: no fold arrow and no count badge, as in the drawing", () => {
    renderPanel({ count: 3 });
    const heading = screen.getByRole("heading", { name: "Threads" });
    expect(heading.textContent).toBe("Threads");
    expect(within(heading).queryByRole("button")).toBeNull();
  });

  it("unfolds a row to its steps with Agent, Role and Model, and picks the holder", () => {
    const onSelect = vi.fn();
    renderPanel({ onSelect });
    fireEvent.click(screen.getByRole("button", { name: /Role seating/ }));
    expect(onSelect).toHaveBeenCalledWith("builder");
    // The drawing's trail: step label, then "Agent | Role | Model" with bars between them.
    const trail = screen.getByRole("list", { name: /Who did each step/ });
    expect(trail.textContent).toContain("Iris | Spec writer | Sonnet 5.5");
  });

  it("gives the step in progress its holder's model in the unfolded list, as the drawing's trail does", () => {
    const working = { ...leo, model: "claude-sonnet-5-5" } as typeof leo;
    renderPanel({ rows: [working, priya, iris, otto] });
    fireEvent.click(screen.getByRole("button", { name: /Role seating/ }));
    const trail = screen.getByRole("list", { name: /Who did each step/ });
    expect(trail.textContent).toContain("Leo | Builder | Sonnet 5.5");
  });

  it("draws the legend as the coloured bars of the step track, not text marks", () => {
    renderPanel();
    const legend = screen.getByLabelText("What the steps mean");
    expect(legend.textContent).toBe("donenowwaiting on younot started");
    expect(legend.querySelectorAll("i")).toHaveLength(4);
  });

  it("folds a project to its header", () => {
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: /parks-and-recs/ }));
    expect(screen.queryByText("Role seating")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /parks-and-recs/ }));
    expect(screen.getByText("Role seating")).toBeTruthy();
  });

  it("filters by project with checkboxes and shows all again", () => {
    renderPanel({
      features: [feature(), feature({ project: "lakeshore", name: "export" })],
      count: 3,
    });
    fireEvent.click(screen.getByRole("button", { name: /All projects/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /lakeshore/ }));
    expect(screen.queryByText("Export")).toBeNull();
    expect(screen.getByText("Role seating")).toBeTruthy();
    // The badge is the office's own count of asks (App passes it, unfiltered), so a filter never changes it.
    expect(screen.getByRole("complementary", { name: "Threads" }).classList.contains("waiting")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Show all" }));
    expect(screen.getByText("Export")).toBeTruthy();
  });

  it("two features on one teammate: Allow and Not now show only on the one whose thread asked", () => {
    const onAnswer = vi.fn();
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
    renderPanel({
      rows: [blocked],
      features: [
        feature({
          name: "alpha",
          sessionId: "sa",
          live: { state: "blocked", tool: "Bash", runsIn: "terminal", lastEventAt: NOW },
        }),
        feature({
          name: "beta",
          sessionId: "sb",
          live: { state: "calling_tool", tool: "Edit", lastEventAt: NOW },
        }),
      ],
      questions: [{ id: "qa", agentId: "builder", sessionId: "sa", tool: "Bash", preview: "rm -rf build/" }],
      onAnswer,
      count: 1,
    });
    const rowOf = (title: string) => screen.getByText(title).closest("article") as HTMLElement;
    expect(within(rowOf("Alpha")).getByRole("button", { name: "Allow" })).toBeTruthy();
    expect(within(rowOf("Beta")).queryByRole("button", { name: "Allow" })).toBeNull();
    expect(within(rowOf("Beta")).queryByText("Allow this action")).toBeNull();
    fireEvent.click(within(rowOf("Alpha")).getByRole("button", { name: "Allow" }));
    expect(onAnswer).toHaveBeenCalledWith("qa", "allow");
  });

  it("closes the project filter with Escape or a press outside it, but not a press inside it", () => {
    renderPanel({ features: [feature(), feature({ project: "lakeshore", name: "export" })] });
    const open = () => fireEvent.click(screen.getByRole("button", { name: /All projects/ }));
    const pop = () => screen.queryByRole("group", { name: "Show projects" });

    open();
    expect(pop()).not.toBeNull();
    fireEvent.pointerDown(screen.getByRole("checkbox", { name: /lakeshore/ }));
    expect(pop()).not.toBeNull();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(pop()).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Projects|projects/ }));

    open();
    fireEvent.pointerDown(document.body);
    expect(pop()).toBeNull();
  });

  it("links to the Teammates view", () => {
    const onTeamDetails = vi.fn();
    renderPanel({ onTeamDetails });
    fireEvent.click(screen.getByRole("button", { name: /Team details/ }));
    expect(onTeamDetails).toHaveBeenCalled();
  });

  it("no longer lists free teammates: Free is its own part of the column", () => {
    renderPanel();
    expect(screen.queryByRole("region", { name: "Free" })).toBeNull();
  });

  it("draws no bar of its own when nothing needs you, as in the drawing", () => {
    renderPanel();
    expect(screen.queryByText(/Nothing needs you/)).toBeNull();
  });

  it("keeps the project filter and Team details in the heading beside the title (one row is checked in the browser)", () => {
    renderPanel({ onTeamDetails: () => undefined });
    const head = screen.getByRole("heading", { name: /Threads/ }).closest(".threads-head");
    expect(head).not.toBeNull();
    expect(within(head as HTMLElement).getByRole("button", { name: /All projects/ })).toBeTruthy();
    expect(within(head as HTMLElement).getByRole("button", { name: /Team details/ })).toBeTruthy();
  });

  describe("a thread that named no role", () => {
    const lone: LoneRow = {
      project: "parks-and-recs",
      sessionId: "s9",
      teammate: "generalist",
      title: "Weekly digest",
      working: false,
      roleMissing: true,
      since: NOW,
    };
    const sam = named("generalist", "Sam", "Generalist", { state: "idle" });
    const render9 = (onChooseRole = vi.fn()) => {
      renderPanel({
        rows: [sam, leo],
        features: [],
        threads: { lone: [lone], waiting: [] },
        onChooseRole,
        count: 1,
      });
      return onChooseRole;
    };

    const SIX = ["Spec writer", "Builder", "Reviewer", "QA tester", "Release keeper", "UX designer"];
    const rowOf9 = () => screen.getByText("Weekly digest").closest("article") as HTMLElement;

    it("is a dashed row marked Needs fixing: no role, in its project, and never an orange waiting row", () => {
      render9();
      const row = rowOf9();
      expect(row.className).toContain("holding");
      expect(row.className).not.toContain("needs");
      expect(row.hasAttribute("data-waiting")).toBe(false);
      const mark = within(row).getByText("Needs fixing: no role");
      expect(mark.className).toContain("role-mark");
      expect(mark.className).not.toMatch(/orange|needs-you/);
    });

    it("shows the holder, and one tap per role that is always visible without opening anything", () => {
      render9();
      const row = rowOf9();
      expect(within(row).getByText("Generalist")).toBeTruthy();
      const group = within(row).getByRole("group", {
        name: "Choose a role for Weekly digest",
      });
      expect(
        within(group)
          .getAllByRole("button")
          .map((b) => b.textContent),
      ).toEqual(SIX);
      expect(within(row).queryByRole("combobox")).toBeNull();
    });

    it("sends the role you tap, and says the choice is the same on your other computers", () => {
      const onChooseRole = render9();
      fireEvent.click(within(rowOf9()).getByRole("button", { name: "Reviewer" }));
      expect(onChooseRole).toHaveBeenCalledWith("s9", "reviewer");
      expect(
        within(rowOf9()).getByText("You chose Reviewer. The same on your other computers."),
      ).toBeTruthy();
      expect(within(rowOf9()).queryByRole("group", { name: /Choose a role/ })).toBeNull();
    });

    it("shows the mark and no buttons when the window cannot send a choice", () => {
      renderPanel({ rows: [sam], features: [], threads: { lone: [lone], waiting: [] }, count: 1 });
      expect(screen.getByText("Needs fixing: no role")).toBeTruthy();
      expect(screen.queryByRole("group", { name: /Choose a role/ })).toBeNull();
    });

    it("says Needs fixing: no title and no role in the title's place, with nothing made up, when both are missing", () => {
      const { title: _title, ...untitled } = lone;
      renderPanel({
        rows: [sam, leo],
        features: [],
        threads: { lone: [untitled], waiting: [] },
        onChooseRole: vi.fn(),
        count: 1,
      });
      const warning = screen.getByText("Needs fixing: no title and no role");
      expect(warning.className).toContain("needs-fixing");
      expect(screen.queryByText("Needs fixing: no role")).toBeNull();
      expect(screen.queryByText(/Untitled/)).toBeNull();
    });

    it("says Needs fixing: no title for a thread that has a role but no title", () => {
      const { title: _title, roleMissing: _missing, ...untitled } = lone;
      renderPanel({ rows: [sam, leo], features: [], threads: { lone: [untitled], waiting: [] }, count: 0 });
      expect(screen.getByText("Needs fixing: no title").className).toContain("needs-fixing");
      expect(screen.queryByText("Needs fixing: no role")).toBeNull();
    });

    it("says in one quiet line how many threads need a role, and leaves the Needs you count alone", () => {
      render9();
      const line = screen.getByText("1 thread needs a role");
      expect(line.className).toContain("role-line");
      expect(line.className).not.toMatch(/orange|needs/);
      expect(screen.queryByText(/need you/)).toBeNull();
    });

    it("says threads in the plural, and hides the line at zero", () => {
      const other: LoneRow = { ...lone, sessionId: "s10" };
      renderPanel({ rows: [sam], features: [], threads: { lone: [lone, other], waiting: [] }, count: 0 });
      expect(screen.getByText("2 threads need a role")).toBeTruthy();
      renderPanel({ features: [feature()] });
      expect(document.querySelectorAll(".role-line")).toHaveLength(1);
    });

    it("keeps the row open on a phone, where other calm rows are folded", () => {
      renderPanel({
        rows: [sam, leo],
        features: [feature()],
        threads: { lone: [lone], waiting: [] },
        onChooseRole: vi.fn(),
        narrow: true,
        count: 0,
      });
      expect(screen.getByText("Weekly digest")).toBeTruthy();
      expect(screen.getByRole("group", { name: "Choose a role for Weekly digest" })).toBeTruthy();
      expect(screen.queryByText("Role seating")).toBeNull();
      expect(screen.getByRole("button", { name: "1 more, folded" })).toBeTruthy();
    });
  });

  it("keeps the heading to the filter and the Team details link, with no portrait of you between them", () => {
    renderPanel({ onTeamDetails: () => undefined });
    expect(screen.queryByRole("button", { name: /^You/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Team details ↗" })).toBeTruthy();
  });

  it("on a phone keeps the threads that wait on you open and folds the rest under one line", () => {
    const blocked = { ...leo, state: "blocked", tool: "Bash", runsIn: "terminal" } as typeof leo;
    renderPanel({
      rows: [blocked, priya],
      features: [
        feature(),
        feature({ name: "calm-one", holder: "reviewer", working: [] }),
        feature({ name: "calm-two", holder: "reviewer", working: [] }),
      ],
      count: 1,
      narrow: true,
    });
    expect(screen.getByText("Role seating")).toBeTruthy();
    expect(screen.queryByText("Calm one")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "2 more, folded" }));
    expect(screen.getByText("Calm one")).toBeTruthy();
    expect(screen.getByText("Calm two")).toBeTruthy();
  });

  it("on a phone with nothing waiting, folds everything under the one line", () => {
    renderPanel({ features: [feature()], narrow: true });
    expect(screen.queryByText("Role seating")).toBeNull();
    expect(screen.getByRole("button", { name: "1 more, folded" })).toBeTruthy();
  });

  it("archives work whose pull request is merged, from the facts it is given", () => {
    const { holder: _holder, ...rest } = feature();
    const done: FeatureView = {
      ...rest,
      working: [],
      waiting: "build",
      canApprove: false,
      steps: [{ stage: "build", seen: true, teammate: "builder", working: false, pullRequest: "o/r#9" }],
    };
    const facts = new Map([["o/r#9", { state: "merged" as const }]]);
    renderPanel({ features: [done], pullRequestFacts: facts });
    expect(screen.queryByText("Role seating")).toBeNull();
  });
});

describe("pull request health on rows (show-pull-request-health)", () => {
  const REF = "lcnunes09/parks-and-recs#243";
  const withPr = (over: Partial<FeatureView> = {}) =>
    feature({ pullRequest: REF, threadId: THREAD, ...over });
  const health = (status: "conflicts" | "failing" | "running" | "ready") =>
    new Map([[REF.toLowerCase(), status]]);

  it("puts the badge and the chip on a line under the title, with the Thread link alone at the top", () => {
    const { container } = renderPanel({ features: [withPr()], pullRequestHealth: health("conflicts") });
    const top = container.querySelector(".thread-top") as HTMLElement;
    expect(
      within(top)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Thread"]);
    const line = container.querySelector(".pr-line") as HTMLElement;
    expect(line.textContent).toContain("PR 243");
    expect(line.textContent).toContain("Needs an update from main");
    expect(top.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("draws the line without a chip when no status is known, and no line without a pull request", () => {
    const withBadge = renderPanel({ features: [withPr()] });
    expect(withBadge.container.querySelector(".pr-line")).not.toBeNull();
    expect(withBadge.container.querySelector(".pr-chip")).toBeNull();
    withBadge.unmount();
    const without = renderPanel({ features: [feature()] });
    expect(without.container.querySelector(".pr-line")).toBeNull();
  });

  it("shows the same status on every row that has the same pull request", () => {
    const threads: ThreadBoard = {
      lone: [
        {
          project: "parks-and-recs",
          sessionId: "s2",
          teammate: "builder",
          working: true,
          since: NOW,
          pullRequest: REF,
        },
      ],
      waiting: [],
    };
    const { container } = renderPanel({
      features: [withPr()],
      threads,
      pullRequestHealth: health("failing"),
    });
    expect([...container.querySelectorAll(".pr-chip")].map((c) => c.textContent)).toEqual([
      "Checks failing",
      "Checks failing",
    ]);
  });

  it("on her list, keeps the approval line and shows the ready chip on the pull request line", () => {
    const waiting = withPr({ waiting: "build", canApprove: false, working: [], stage: "build" });
    const { container } = renderPanel({ features: [waiting], pullRequestHealth: health("ready") });
    expect(container.querySelector(".thread-state")?.textContent).toContain("waiting for your approval");
    expect(container.querySelector(".pr-chip")?.textContent).toContain("Ready to merge");
  });

  it("says Ready to merge, with a check icon and no repeated chip, on a row that is not on her list", () => {
    const { container } = renderPanel({ features: [withPr()], pullRequestHealth: health("ready") });
    expect(container.querySelector(".pr-chip")).toBeNull();
    expect(screen.getAllByText(/Ready to merge/)).toHaveLength(1);
    const state = container.querySelector(".thread-state");
    expect(state?.textContent).toContain("Ready to merge");
    expect(state?.querySelector(".ready-words svg")).not.toBeNull();
    expect(state?.classList.contains("needs")).toBe(false);
  });

  it("on her list, keeps its line and shows the chip for conflicts", () => {
    const waiting = withPr({ waiting: "build", canApprove: false, working: [], stage: "build" });
    const { container } = renderPanel({ features: [waiting], pullRequestHealth: health("conflicts") });
    expect(container.querySelector(".thread-state")?.textContent).toContain("waiting for your approval");
    expect(container.querySelector(".pr-chip")?.textContent).toBe("Needs an update from main");
  });

  it("shows Checks running right after the badge, and its age once the reading is behind", () => {
    const fresh = renderPanel({ features: [withPr()], pullRequestHealth: health("running") });
    expect(fresh.container.querySelector(".pr-chip")?.textContent).toBe("Checks running");
    fresh.unmount();
    const behind = renderPanel({
      features: [withPr()],
      pullRequestHealth: health("running"),
      pullRequestReadAt: new Map([[REF.toLowerCase(), NOW - 7 * 60_000]]),
    });
    expect(behind.container.querySelector(".pr-chip")?.textContent).toBe("Checks running · read 7 min ago");
  });

  it("on her list, keeps the line and adds Checks running without moving the count", () => {
    const waiting = withPr({ waiting: "build", canApprove: false, working: [], stage: "build" });
    const { container } = renderPanel({ features: [waiting], pullRequestHealth: health("running") });
    expect(container.querySelector(".thread-state")?.textContent).toContain("waiting for your approval");
    expect(container.querySelector(".pr-chip")?.textContent).toBe("Checks running");
  });

  it("does not make a chip a tab stop: only the badge and the Thread link can be tabbed to in the line", () => {
    const { container } = renderPanel({ features: [withPr()], pullRequestHealth: health("ready") });
    const line = container.querySelector(".pr-line") as HTMLElement;
    expect(line.querySelectorAll("a,button,[tabindex]")).toHaveLength(1);
  });
});

describe("one line per pull request on a row (show-one-line-per-pull-request)", () => {
  const A = "o/r#246";
  const B = "o/r#247";
  const two = (over: Partial<FeatureView> = {}) =>
    feature({ pullRequest: A, pullRequests: [B, A], threadId: THREAD, ...over });
  const status = (a: "ready" | "failing" | "conflicts", b: "ready" | "failing" | "conflicts") =>
    new Map<string, "ready" | "failing" | "conflicts">([
      [A, a],
      [B, b],
    ]);
  const waitingTwo = () => two({ waiting: "build", canApprove: false, working: [], stage: "build" });

  it("draws a line for each open pull request, newest first, and keeps one Thread link", () => {
    const { container } = renderPanel({ features: [two()], pullRequestHealth: status("ready", "failing") });
    const lines = [...container.querySelectorAll(".pr-line")];
    expect(lines.map((l) => l.querySelector("a")?.textContent)).toEqual(["PR 247", "PR 246"]);
    expect(lines.map((l) => l.querySelector(".pr-chip")?.textContent)).toEqual([
      "Checks failing",
      "Ready to merge",
    ]);
    const top = container.querySelector(".thread-top") as HTMLElement;
    expect(
      within(top)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual(["Thread"]);
    expect(screen.getAllByRole("link", { name: /Thread/ })).toHaveLength(1);
  });

  it("each badge opens its own pull request", () => {
    const { container } = renderPanel({ features: [two()] });
    const hrefs = [...container.querySelectorAll(".pr-line a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(["https://github.com/o/r/pull/247", "https://github.com/o/r/pull/246"]);
  });

  it("on her list, two open pull requests are one ask: Look at these 2 pull requests", () => {
    const { container } = renderPanel({
      features: [waitingTwo()],
      pullRequestHealth: status("ready", "conflicts"),
    });
    expect(container.querySelector(".thread-state")?.textContent).toContain("Look at these 2 pull requests");
    expect(container.querySelectorAll(".pr-chip")).toHaveLength(2);
  });

  it("says Ready to merge once, with no chips, when both pull requests of a working row are ready", () => {
    const { container } = renderPanel({
      features: [two()],
      pullRequestHealth: status("ready", "ready"),
    });
    expect(container.querySelector(".thread-state")?.textContent).toContain("Ready to merge");
    expect(screen.getAllByText(/Ready to merge/)).toHaveLength(1);
    expect(container.querySelector(".pr-chip")).toBeNull();
  });

  it("on her list, keeps the approval line when both are ready", () => {
    const { container } = renderPanel({
      features: [waitingTwo()],
      pullRequestHealth: status("ready", "ready"),
    });
    expect(container.querySelector(".thread-state")?.textContent).toContain("waiting for your approval");
  });

  it("folds a merged pull request into a quiet line that opens in place", () => {
    const facts = new Map([
      [A, { state: "merged" as const }],
      [B, { state: "open" as const }],
    ]);
    const { container } = renderPanel({ features: [two()], pullRequestFacts: facts });
    expect(container.querySelectorAll(".pr-line")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Show 1 merged pull request/ }));
    expect(container.querySelectorAll(".pr-line")).toHaveLength(2);
  });

  it("opening the tail line does not move the other rows' contents", () => {
    const refs = ["o/r#5", "o/r#4", "o/r#3", "o/r#2", "o/r#1"];
    const { container } = renderPanel({
      features: [
        feature({ pullRequest: "o/r#5", pullRequests: refs, threadId: THREAD }),
        feature({ name: "other" }),
      ],
    });
    expect(container.querySelectorAll(".pr-line")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /more open/ }));
    expect(container.querySelectorAll(".pr-line")).toHaveLength(5);
    expect(screen.getByText("Other")).toBeTruthy();
  });
});

describe("the agent line (shared-agent-library)", () => {
  const withAgent = (version: number): LoneRow => ({
    project: "parks-and-recs",
    sessionId: "s9",
    teammate: "generalist",
    working: true,
    since: NOW - 60_000,
    title: "Build the iOS app",
    live: { state: "thinking", lastEventAt: NOW, agent: { name: "iOS builder", version } },
  });

  it("shows one quiet line saying the version was reported, and that a newer one exists", () => {
    renderPanel({
      features: [],
      threads: { lone: [withAgent(3)], waiting: [] },
      agentVersions: { "ios builder": 5 },
    });
    const line = screen.getByLabelText("Agent: iOS builder · reported v3");
    // The name is bold, "reported" is dotted-underlined as a claim, and the newer note is its own upright span.
    expect(within(line).getByText("iOS builder").className).toBe("agent-name");
    expect(within(line).getByText("reported").className).toBe("agent-reported");
    expect(within(line).getByText("reported").getAttribute("title")).toMatch(/cannot check/);
    expect(within(line).getByText(/v5 is newer/).className).toBe("agent-newer");
  });

  it("adds no newer note when the thread ran the current version, and is no ask", () => {
    renderPanel({
      features: [],
      threads: { lone: [withAgent(5)], waiting: [] },
      agentVersions: { "ios builder": 5 },
    });
    expect(screen.getByLabelText("Agent: iOS builder · reported v5")).toBeTruthy();
    expect(screen.queryByText(/is newer/)).toBeNull();
    expect(screen.queryByText(/Needs you/)).toBeNull();
  });

  it("shows nothing for a thread that named no agent", () => {
    renderPanel({
      features: [],
      threads: { lone: [{ ...withAgent(1), live: { state: "thinking", lastEventAt: NOW } }], waiting: [] },
    });
    expect(screen.queryByText(/Agent:/)).toBeNull();
  });
});
