import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App, type RoomProps } from "./App.tsx";
import {
  lifeView,
  nextFrame,
  startFrame,
  tickOf,
  type DaySettings,
  type LifeInput,
} from "@parks-and-recs/core";
import type { WalkTo } from "./live/office-connection.ts";
import { createLifeStore } from "./store/life-store.ts";
import { createOfficeStore } from "./store/office-store.ts";

const team = [{ agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 }];
const NOW = Date.UTC(2026, 11, 4, 17, 30);

// Office life as the office sends it: real frames from the shared rules, for the builder at seat 4.
const lifeSettings: DaySettings = { seats: new Map([["builder", 4]]), canTalk: false };
const officeDay = startFrame(tickOf(NOW), "office", lifeSettings);
const frameAfter = (inputs: readonly LifeInput[] = []) =>
  lifeView(nextFrame(officeDay, inputs, lifeSettings).frame);

describe("App", () => {
  it("shows how to get the private link, and no activity, when there is no key", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "status", status: "no-key" });

    render(<App store={store} clock={() => NOW} />);

    expect(screen.getByText("npm run office:open")).toBeDefined();
    expect(screen.queryByRole("navigation", { name: "Team" })).toBeNull();
  });

  it("labels threads that work with no desk in the room, and opens their row when pressed", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    store.getState().apply({
      type: "threads",
      threads: {
        lone: [],
        waiting: [
          {
            sessionId: "w1",
            project: "parks-and-recs",
            sessionName: "Builder: Show it",
            skill: "builder",
            since: NOW - 60_000,
            lastHeardAt: NOW - 10_000,
            state: "thinking",
            worked: true,
          },
        ],
      },
    });
    render(<App store={store} clock={() => NOW} />);

    const label = screen.getByRole("button", { name: "1 working, no desk yet" });
    expect(screen.getAllByText("Working · no desk yet").length).toBeGreaterThan(0);
    const scrolled = vi.fn();
    const row = document.querySelector('[data-row-key="line:w1"]') as HTMLElement;
    row.scrollIntoView = scrolled;
    fireEvent.click(label);
    expect(scrolled).toHaveBeenCalled();
  });

  it("shows no label when every working thread has a desk", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    render(<App store={store} clock={() => NOW} />);
    expect(screen.queryByText(/no desk yet/)).toBeNull();
  });

  it("does not count a thread with no role chosen as waiting on you, in the summary line or the panel", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    store.getState().apply({
      type: "threads",
      threads: {
        lone: [
          {
            project: "parks-and-recs",
            sessionId: "s1",
            teammate: "builder",
            working: false,
            roleMissing: true,
            since: NOW,
          },
        ],
        waiting: [],
      },
    });
    render(<App store={store} clock={() => NOW} />);
    expect(screen.getByRole("status").textContent).toBe("0 working · 0 need you · 1 free");
    const panel = screen.getByRole("complementary", { name: "Threads" });
    expect(within(panel).queryByText("1 need you")).toBeNull();
    expect(document.title).not.toMatch(/^\(\d+\)/);
  });

  it("shows the team and updates without a reload when an agent changes", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    render(<App store={store} clock={() => NOW} />);
    expect(screen.getByRole("status").textContent).toBe("0 working · 0 need you · 1 free");

    act(() => {
      store
        .getState()
        .apply({ type: "agent", agent: { agentId: "builder", state: "calling_tool", tool: "Edit" } });
    });

    expect(screen.getByRole("status").textContent).toBe("1 working · 0 need you · 0 free");
    const threads = screen.getByRole("complementary", { name: "Threads" });
    expect(within(threads).getByText("Working")).toBeDefined();
    // The chat says it too, in the same words, once the office says the line.
    act(() => {
      store
        .getState()
        .apply({ type: "chat", line: { at: NOW, from: "builder", text: "Editing a file", kind: "work" } });
    });
    expect(
      within(screen.getByRole("region", { name: "Office chat" })).getByText("Editing a file"),
    ).toBeDefined();
  });

  it("Chat follows the Threads panel's project filter", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    const lone = (project: string, sessionId: string) => ({
      project,
      sessionId,
      teammate: "builder",
      working: false,
      title: `Work in ${project}`,
      since: NOW,
    });
    store.getState().apply({
      type: "threads",
      threads: { lone: [lone("parks", "s1"), lone("lakeshore", "s2")], waiting: [] },
    });
    for (const project of ["parks", "lakeshore"]) {
      store.getState().apply({
        type: "chat",
        line: { at: NOW, from: "builder", text: `Started in ${project}`, kind: "work", project },
      });
    }
    render(<App store={store} clock={() => NOW} />);
    const chat = screen.getByRole("region", { name: "Office chat" });
    expect(within(chat).getByText(/Started in lakeshore/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: /All projects/ }));
    fireEvent.click(
      within(screen.getByRole("group", { name: "Show projects" })).getByRole("checkbox", {
        name: /lakeshore/,
      }),
    );

    expect(within(chat).queryByText(/Started in lakeshore/)).toBeNull();
    expect(within(chat).getByText(/Started in parks/)).toBeDefined();
  });

  describe("after you answer an ask", () => {
    const asking = () => {
      const store = createOfficeStore();
      store.getState().apply({
        type: "snapshot",
        team,
        agents: [{ agentId: "builder", state: "blocked", tool: "Bash", since: NOW - 1000 }],
      });
      store.getState().apply({
        type: "questions",
        questions: [{ id: "q1", agentId: "builder", sessionId: "s1", tool: "Bash", preview: "npm test" }],
      });
      return store;
    };

    it("drops the count and the waiting look at once, before the agent reports again", () => {
      const answered = vi.fn();
      const store = asking();
      render(<App store={store} clock={() => NOW} onAnswer={answered} />);
      expect(screen.getByRole("status").textContent).toContain("1 needs you");

      fireEvent.click(screen.getByRole("button", { name: "Allow" }));

      expect(answered).toHaveBeenCalledWith("q1", "allow");
      expect(screen.getByRole("status").textContent).not.toContain("needs you");
    });

    it("asks again when the agent waits on you again with a newer note", () => {
      const store = asking();
      render(<App store={store} clock={() => NOW} onAnswer={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: "Allow" }));

      act(() => {
        store.getState().apply({
          type: "agent",
          agent: { agentId: "builder", state: "blocked", tool: "Bash", since: NOW + 5000 },
        });
      });

      expect(screen.getByRole("status").textContent).toContain("1 needs you");
    });
  });

  describe("the project filter is remembered", () => {
    const withThreads = () => {
      const store = createOfficeStore();
      store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
      const lone = (project: string, sessionId: string) => ({
        project,
        sessionId,
        teammate: "builder",
        working: false,
        title: `Work in ${project}`,
        since: NOW,
      });
      store.getState().apply({
        type: "threads",
        threads: { lone: [lone("parks", "s1"), lone("lakeshore", "s2")], waiting: [] },
      });
      return store;
    };

    it("starts with the projects you saved and saves each change you make", () => {
      const saved = vi.fn();
      render(
        <App
          store={withThreads()}
          clock={() => NOW}
          shownProjects={["parks"]}
          knownProjects={["parks", "lakeshore"]}
          onShownProjects={saved}
        />,
      );
      expect(screen.queryByText("Work in lakeshore")).toBeNull();
      expect(screen.getByText("Work in parks")).toBeDefined();

      const filter = screen
        .getAllByRole("button", { name: /parks/ })
        .find((b) => b.hasAttribute("aria-haspopup"));
      fireEvent.click(filter as HTMLElement);
      fireEvent.click(screen.getByRole("button", { name: "Show all" }));
      expect(saved).toHaveBeenLastCalledWith([], ["lakeshore", "parks"]);
      expect(screen.getByText("Work in lakeshore")).toBeDefined();
    });

    it("shows a project that came after your choice was saved, so a new project is never hidden by an old choice", () => {
      render(
        <App
          store={withThreads()}
          clock={() => NOW}
          shownProjects={["parks"]}
          knownProjects={["parks"]}
          onShownProjects={vi.fn()}
        />,
      );
      expect(screen.getByText("Work in parks")).toBeDefined();
      expect(screen.getByText("Work in lakeshore")).toBeDefined();
    });

    it("shows every project for a choice saved by an older office, which did not remember what it knew", () => {
      render(
        <App store={withThreads()} clock={() => NOW} shownProjects={["parks"]} onShownProjects={vi.fn()} />,
      );
      expect(screen.getByText("Work in lakeshore")).toBeDefined();
    });

    it("shows every project when the saved ones are gone, and keeps them saved for when they come back", () => {
      const saved = vi.fn();
      render(
        <App
          store={withThreads()}
          clock={() => NOW}
          shownProjects={["archived-project"]}
          onShownProjects={saved}
        />,
      );
      expect(screen.getByText("Work in lakeshore")).toBeDefined();
      expect(screen.getByText("Work in parks")).toBeDefined();
      expect(saved).not.toHaveBeenCalled();
    });
  });

  it("shows the offline banner and selects an agent from the team list", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    store.getState().apply({ type: "status", status: "offline" });
    render(<App store={store} clock={() => NOW} />);

    // Free starts folded: open the list to pick the teammate.
    fireEvent.click(
      within(screen.getByRole("region", { name: "Free" })).getByRole("button", { name: /free/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Builder/ }));

    expect(screen.getByRole("alert")).toBeDefined();
    expect(store.getState().selected).toBe("builder");
  });

  it("moves the clock on by itself", () => {
    vi.useFakeTimers();
    let now = NOW;
    const store = createOfficeStore();
    render(<App store={store} clock={() => now} />);
    const before = screen.getByRole("banner").textContent;

    now += 60 * 60_000;
    act(() => {
      vi.advanceTimersByTime(15_000);
    });

    expect(screen.getByRole("banner").textContent).not.toBe(before);
    vi.useRealTimers();
  });

  it("opens the agent card from the Needs you tray and closes it with Escape", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
    render(<App store={store} clock={() => NOW} />);

    fireEvent.click(
      within(screen.getByRole("complementary", { name: "Threads" })).getAllByRole("button", {
        name: "Builder",
      })[0] as HTMLElement,
    );
    expect(screen.getByRole("dialog", { name: "Builder" })).toBeDefined();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("has no For you box: the left column is the Threads panel and Chat, as drawn", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [{ agentId: "builder", state: "replied", since: NOW - 60_000, model: "claude-fable-5-2" }],
    });
    render(<App store={store} clock={() => NOW} />);

    expect(screen.queryByRole("complementary", { name: "For you" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Got it" })).toBeNull();
    // The reply is not lost: it sits on a panel row, and the header no longer counts "for you".
    expect(screen.getByRole("complementary", { name: "Threads" }).textContent).toContain(
      "Has an answer for you",
    );
    expect(screen.getByRole("status").textContent).not.toContain("for you");
  });

  it("switches to the Board and Projects tabs", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    render(<App store={store} clock={() => NOW} />);

    fireEvent.click(screen.getByRole("tab", { name: "Board" }));
    expect(screen.getByRole("table")).toBeDefined();
    fireEvent.click(screen.getByRole("tab", { name: "Projects" }));
    expect(screen.getByText(/No projects yet/)).toBeDefined();
  });

  it("floats the panels over a 3D room that fills the window, like the prototype", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const { container, rerender } = render(<App store={store} clock={() => NOW} Room={() => <p>room</p>} />);

    expect(container.querySelector(".office")?.classList.contains("floating")).toBe(true);

    rerender(<App store={store} clock={() => NOW} has3D={false} Room={() => <p>room</p>} />);
    expect(container.querySelector(".office")?.classList.contains("floating")).toBe(false);
  });

  it("starts on the Office view, with the Threads panel and its heading as drawn (no fold arrow)", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    render(<App store={store} clock={() => NOW} />);
    expect(screen.getByRole("tab", { name: "Office" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("region", { name: "Free" })).toBeDefined();
    expect(screen.queryByRole("button", { name: /^Threads/ })).toBeNull();
  });

  describe("Free and Chat take turns (fixed-height-left-column)", () => {
    const busy = () => {
      const store = createOfficeStore();
      store.getState().apply({
        type: "snapshot",
        team: [
          ...team,
          { agentId: "qa", title: "QA tester", kind: "claude-code-subagent", desk: [], seat: 5 },
        ],
        agents: [{ agentId: "builder", state: "thinking" }],
      });
      return store;
    };
    const free = () => screen.getByRole("region", { name: "Free" });
    const chat = () => screen.getByRole("region", { name: "Office chat" });
    /** Exactly one of the two is open: its heading button says so, and the other is the folded row. */
    const openOne = () => {
      const states = [free(), chat()].map((part) =>
        part.querySelector("[aria-expanded]")?.getAttribute("aria-expanded"),
      );
      return states.filter((state) => state === "true").length;
    };

    for (const narrow of [false, true]) {
      const where = narrow ? "on a phone" : "on a computer";

      it(`starts with Free folded to one row and Chat open, ${where}`, () => {
        render(<App store={busy()} clock={() => NOW} narrow={narrow} />);
        expect(within(free()).getByRole("button", { name: /free/ }).getAttribute("aria-expanded")).toBe(
          "false",
        );
        expect(within(chat()).getByRole("button", { name: /^Chat/ }).getAttribute("aria-expanded")).toBe(
          "true",
        );
        expect(within(free()).queryAllByRole("listitem")).toHaveLength(0);
        expect(openOne()).toBe(1);
      });

      it(`a tap on the Free row opens it and folds Chat, and a tap on the Chat row turns back, ${where}`, () => {
        render(<App store={busy()} clock={() => NOW} narrow={narrow} />);
        fireEvent.click(within(free()).getByRole("button", { name: /free/ }));
        expect(within(free()).getAllByRole("listitem").length).toBeGreaterThan(0);
        expect(within(chat()).getByRole("button", { name: /^Chat/ }).getAttribute("aria-expanded")).toBe(
          "false",
        );
        expect(within(chat()).queryByRole("button", { name: "Work" })).toBeNull();
        expect(openOne()).toBe(1);

        fireEvent.click(within(chat()).getByRole("button", { name: /^Chat/ }));
        expect(within(free()).queryAllByRole("listitem")).toHaveLength(0);
        expect(openOne()).toBe(1);
      });
    }

    it("the heading of the open Free list folds it and opens Chat again", () => {
      render(<App store={busy()} clock={() => NOW} />);
      fireEvent.click(within(free()).getByRole("button", { name: /free/ }));
      fireEvent.click(within(free()).getByRole("button", { name: /free.*Fold/ }));
      expect(within(chat()).getByRole("button", { name: /^Chat/ }).getAttribute("aria-expanded")).toBe(
        "true",
      );
    });

    it("moves focus to the heading of the part that opened, and not before anyone taps", () => {
      render(<App store={busy()} clock={() => NOW} />);
      expect(document.body.contains(document.activeElement) && document.activeElement !== document.body).toBe(
        false,
      );
      fireEvent.click(within(free()).getByRole("button", { name: /free/ }));
      expect(document.activeElement).toBe(within(free()).getByRole("button", { name: /free.*Fold/ }));
    });

    it("nothing opens or folds by itself: a thread starting to wait and a new line change neither", () => {
      const store = busy();
      render(<App store={store} clock={() => NOW} />);
      fireEvent.click(within(free()).getByRole("button", { name: /free/ }));
      act(() => {
        store
          .getState()
          .apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
        store
          .getState()
          .apply({ type: "chat", line: { at: NOW, from: "builder", text: "Needs you", kind: "work" } });
      });
      expect(
        within(free())
          .getByRole("button", { name: /free.*Fold/ })
          .getAttribute("aria-expanded"),
      ).toBe("true");
      expect(within(chat()).getByRole("button", { name: /^Chat/ }).getAttribute("aria-expanded")).toBe(
        "false",
      );
      // The folded Chat row says what arrived instead.
      expect(within(chat()).getByLabelText("1 new")).toBeDefined();
    });

    it("does not remember the choice: the office opens again with Free folded", () => {
      const store = busy();
      const first = render(<App store={store} clock={() => NOW} />);
      fireEvent.click(within(free()).getByRole("button", { name: /free/ }));
      first.unmount();
      render(<App store={store} clock={() => NOW} />);
      expect(within(free()).getByRole("button", { name: /free/ }).getAttribute("aria-expanded")).toBe(
        "false",
      );
    });

    it("does not list you in Free, and the Threads heading carries no portrait of you", () => {
      render(<App store={busy()} clock={() => NOW} />);
      fireEvent.click(within(free()).getByRole("button", { name: /free/ }));
      expect(within(free()).queryByRole("button", { name: /^You/ })).toBeNull();
      const panel = screen.getByRole("complementary", { name: "Threads" });
      expect(within(panel).queryByRole("button", { name: /^You/ })).toBeNull();
    });
  });

  it("keeps the threads that need you open on a phone", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
    render(<App store={store} clock={() => NOW} narrow />);

    expect(screen.getAllByRole("button", { name: "Builder" }).length).toBeGreaterThan(0);
  });

  it("names the Control tower tab 'Tower' on a phone so all five views fit on one line (polish-office-ux)", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const { unmount } = render(<App store={store} clock={() => NOW} narrow />);
    expect(screen.getByRole("tab", { name: "Tower" })).toBeDefined();
    expect(screen.queryByRole("tab", { name: "Control tower" })).toBeNull();
    unmount();

    render(<App store={store} clock={() => NOW} />);
    expect(screen.getByRole("tab", { name: "Control tower" })).toBeDefined();
  });

  it("keeps the summary and the Threads panel together in one column on the left (prototype v4)", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
    render(<App store={store} clock={() => NOW} />);

    const column = screen.getByRole("region", { name: "Office panels" });
    expect(within(column).getByRole("status")).toBeDefined();
    expect(within(column).getByRole("complementary", { name: "Threads" })).toBeDefined();
    expect(within(column).getByRole("region", { name: "Free" })).toBeDefined();
  });

  it("opens Projects and Board as full pages over the room, with no Needs you button while nothing waits", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const { container } = render(<App store={store} clock={() => NOW} />);

    fireEvent.click(screen.getByRole("tab", { name: "Board" }));

    expect(container.querySelector(".office")?.getAttribute("data-view")).toBe("board");
    expect(screen.queryByRole("button", { name: /^Needs you \d/ })).toBeNull();
  });

  it("On another page: a 'Needs you N' button takes you back to the office", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
    const { container } = render(<App store={store} clock={() => NOW} />);
    // No button on the office view itself: Needs you is right there.
    expect(screen.queryByRole("button", { name: "Needs you 1" })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Board" }));
    fireEvent.click(screen.getByRole("button", { name: "Needs you 1" }));

    expect(container.querySelector(".office")?.getAttribute("data-view")).toBe("office");
    expect(screen.getByRole("complementary", { name: "Threads" })).toBeDefined();
  });

  it("keeps every panel working, with a note, when the browser cannot draw 3D", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    render(<App store={store} clock={() => NOW} has3D={false} />);

    expect(screen.getByText(/3D room is unavailable/)).toBeDefined();
    expect(screen.getByRole("complementary", { name: "Threads" })).toBeDefined();
    expect(screen.getByRole("tablist")).toBeDefined();
  });

  it("shows the 3D room it is given, with the team and the reduced-motion setting", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "thinking" }] });
    store.getState().setReducedMotion(true);
    const Room = ({ rows, reducedMotion, onSelect }: RoomProps) => (
      <button
        type="button"
        onClick={() => {
          onSelect("builder");
        }}
      >
        {`room: ${rows.map((r) => r.agentId).join(",")} reduced=${String(reducedMotion)}`}
      </button>
    );
    render(<App store={store} clock={() => NOW} Room={Room} />);

    fireEvent.click(screen.getByText("room: builder reduced=true"));

    expect(store.getState().selected).toBe("builder");
  });

  it("A thread on your phone: the teammate's card says the work runs in Claude's cloud, with need bars as usual", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [
        { agentId: "builder", state: "thinking", runsIn: "cloud", cloudEnv: "Default", project: "website" },
      ],
      cloudCrew: { on: true },
    });
    const life = createLifeStore();
    life.getState().show(frameAfter());
    render(<App store={store} clock={() => NOW} life={life} />);

    fireEvent.click(
      within(screen.getByRole("complementary", { name: "Threads" })).getAllByRole("button", {
        name: /Builder/,
      })[0] as HTMLElement,
    );

    const card = screen.getByRole("dialog");
    expect(card.textContent).toContain("Claude's cloud · Default");
    expect(within(card).getByRole("meter", { name: /Coffee/ })).toBeDefined();
    expect(screen.queryByRole("group", { name: "Cloud crew" })).toBeNull();
  });

  it("Change your hair: a red bun shows in the room and in your avatar in the panel", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const Room = ({ ceoLook }: RoomProps) => <p>{`room: you have ${ceoLook.style} ${ceoLook.hair} hair`}</p>;
    render(<App store={store} clock={() => NOW} Room={Room} />);

    act(() => {
      store.getState().openYou(true);
    });
    const look = screen.getByRole("group", { name: "Your look" });
    fireEvent.change(within(look).getByLabelText("Hair style"), { target: { value: "bun" } });
    fireEvent.change(within(look).getByLabelText("Hair colour"), { target: { value: "#b4472d" } });

    expect(screen.getByText("room: you have bun #b4472d hair")).toBeDefined();
    const card = screen.getByRole("dialog", { name: /You/ });
    expect([...card.querySelectorAll("[fill]")].map((e) => e.getAttribute("fill"))).toContain("#b4472d");
  });

  it("Walk without a mouse: Walk to: Café from your card asks the office, and you walk when it says so", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const sent: WalkTo[] = [];
    const life = createLifeStore({ walk: (to) => sent.push(to) > 0 });
    life.getState().show(lifeView(officeDay));
    render(<App store={store} clock={() => NOW} life={life} />);

    act(() => {
      store.getState().openYou(true);
    });
    expect(screen.getByText("At your desk")).toBeDefined();
    fireEvent.click(
      within(screen.getByRole("group", { name: "Walk to" })).getByRole("button", { name: "Café" }),
    );
    expect(sent).toEqual([{ place: "cafe" }]);

    act(() => {
      life.getState().show(frameAfter([{ at: NOW, id: "walk:1", kind: "walk", place: "cafe" }]));
    });
    expect(screen.getByText("Walking to the café")).toBeDefined();
  });

  it("shows where an agent is and its needs on its card when office life runs", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    const life = createLifeStore();
    act(() => {
      life.getState().show(frameAfter());
    });
    render(<App store={store} clock={() => NOW} life={life} />);

    fireEvent.click(
      within(screen.getByRole("region", { name: "Free" })).getByRole("button", { name: /free/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Builder/ }));

    expect(within(screen.getByRole("dialog", { name: "Builder" })).getByText("At the desk")).toBeDefined();
    expect(screen.getAllByRole("meter")).toHaveLength(5);
  });
});

describe("App: the page is older than the office (say-when-pr-checks-unread)", () => {
  const snap = (version: string) => ({ type: "snapshot" as const, version, team, agents: [] });

  it("shows a quiet new-version note once the office reports another release, and never before", () => {
    const store = createOfficeStore();
    store.getState().apply(snap("v0.19.2"));
    render(<App store={store} clock={() => NOW} />);
    expect(screen.queryByText("A new version is ready")).toBeNull();
    act(() => {
      store.getState().apply(snap("v0.19.2"));
    });
    expect(screen.queryByText("A new version is ready")).toBeNull();
    act(() => {
      store.getState().apply(snap("v0.20.0"));
    });
    expect(screen.getByText("A new version is ready").closest("[role=status]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Reload" })).toBeDefined();
  });

  it("stays quiet when running from a copy of the code", () => {
    const store = createOfficeStore();
    store.getState().apply(snap("dev"));
    render(<App store={store} clock={() => NOW} />);
    act(() => {
      store.getState().apply(snap("v0.20.0"));
    });
    expect(screen.queryByText("A new version is ready")).toBeNull();
  });
});
