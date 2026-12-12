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

  it("counts a thread with no role as waiting on you, in the summary line and the panel alike", () => {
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
    expect(screen.getByRole("status").textContent).toBe("0 working · 1 needs you · 1 free");
    const panel = screen.getByRole("complementary", { name: "Threads" });
    expect(within(panel).queryByText("Nothing needs you right now")).toBeNull();
    expect(within(panel).getByText("1 need you")).toBeDefined();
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

  it("shows the offline banner and selects an agent from the team list", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    store.getState().apply({ type: "status", status: "offline" });
    render(<App store={store} clock={() => NOW} />);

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

  it("A reply waits for you: lists it under For you, opens the card, and Got it puts it away", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [{ agentId: "builder", state: "replied", since: NOW - 60_000, model: "claude-fable-5-2" }],
    });
    render(<App store={store} clock={() => NOW} />);

    const tray = screen.getByRole("complementary", { name: "For you" });
    expect(screen.getByRole("status").textContent).toContain("0 need you");
    fireEvent.click(within(tray).getByRole("button", { name: "Show me" }));
    expect(
      within(screen.getByRole("dialog", { name: "Builder" })).getByText("Started on Fable 5.2"),
    ).toBeDefined();

    fireEvent.click(within(tray).getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("complementary", { name: "For you" })).toBeNull();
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

  it("starts on the Office view, with the Threads panel in a card that folds away", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    render(<App store={store} clock={() => NOW} />);
    expect(screen.getByRole("tab", { name: "Office" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: /^Threads/ }));
    expect(screen.queryByRole("region", { name: "Free" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Threads/ }));
    expect(screen.getByRole("region", { name: "Free" })).toBeDefined();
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

  it("On another page: a 'Needs you N' button takes you back to the office with Needs you unfolded", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
    const { container } = render(<App store={store} clock={() => NOW} />);
    const tray = screen.getByRole("complementary", { name: "Threads" });
    fireEvent.click(within(tray).getByRole("button", { name: /^Threads/ }));
    expect(
      within(tray)
        .getByRole("button", { name: /^Threads/ })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    // No button on the office view itself: Needs you is right there.
    expect(screen.queryByRole("button", { name: "Needs you 1" })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Board" }));
    fireEvent.click(screen.getByRole("button", { name: "Needs you 1" }));

    expect(container.querySelector(".office")?.getAttribute("data-view")).toBe("office");
    expect(
      within(tray)
        .getByRole("button", { name: /^Threads/ })
        .getAttribute("aria-expanded"),
    ).toBe("true");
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

  it("Relay not set up: the Cloud work line says so, with where to read how", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [], cloudCrew: { on: false } });
    render(<App store={store} clock={() => NOW} />);

    expect(screen.getByText("Cloud work: not set up · see docs/cloud-crew.md")).toBeDefined();
  });

  it("Change your hair: a red bun shows in the room and in your avatar in the panel", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const Room = ({ ceoLook }: RoomProps) => <p>{`room: you have ${ceoLook.style} ${ceoLook.hair} hair`}</p>;
    render(<App store={store} clock={() => NOW} Room={Room} />);

    fireEvent.click(screen.getByRole("button", { name: /You/ }));
    const look = screen.getByRole("group", { name: "Your look" });
    fireEvent.change(within(look).getByLabelText("Hair style"), { target: { value: "bun" } });
    fireEvent.change(within(look).getByLabelText("Hair colour"), { target: { value: "#b4472d" } });

    expect(screen.getByText("room: you have bun #b4472d hair")).toBeDefined();
    const you = within(screen.getByRole("region", { name: "Free" })).getByRole("button", { name: /You/ });
    expect([...you.querySelectorAll("[fill]")].map((e) => e.getAttribute("fill"))).toContain("#b4472d");
  });

  it("Walk without a mouse: Walk to: Café from your card asks the office, and you walk when it says so", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const sent: WalkTo[] = [];
    const life = createLifeStore({ walk: (to) => sent.push(to) > 0 });
    life.getState().show(lifeView(officeDay));
    render(<App store={store} clock={() => NOW} life={life} />);

    fireEvent.click(screen.getByRole("button", { name: /You/ }));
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

    fireEvent.click(screen.getByRole("button", { name: /Builder/ }));

    expect(within(screen.getByRole("dialog", { name: "Builder" })).getByText("At the desk")).toBeDefined();
    expect(screen.getAllByRole("meter")).toHaveLength(5);
  });
});
