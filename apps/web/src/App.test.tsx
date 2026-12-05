import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App, type RoomProps } from "./App.tsx";
import { seededRandom } from "./office-model/index.ts";
import { createLifeStore } from "./store/life-store.ts";
import { createOfficeStore } from "./store/office-store.ts";

const team = [{ agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 }];
const NOW = Date.UTC(2026, 11, 4, 17, 30);

describe("App", () => {
  it("shows how to get the private link, and no activity, when there is no key", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "status", status: "no-key" });

    render(<App store={store} clock={() => NOW} />);

    expect(screen.getByText("npm run office:open")).toBeDefined();
    expect(screen.queryByRole("navigation", { name: "Team" })).toBeNull();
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
    expect(screen.getByText("Editing a file")).toBeDefined();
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

    fireEvent.click(screen.getByRole("button", { name: "Show me" }));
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
    expect(screen.getByRole("complementary", { name: "Needs you" }).textContent).toContain(
      "Nothing needs you",
    );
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

  it("starts on the Office view, with the team in a card that folds away", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    render(<App store={store} clock={() => NOW} />);
    expect(screen.getByRole("tab", { name: "Office" }).getAttribute("aria-selected")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: /^Team/ }));
    expect(screen.queryByRole("navigation", { name: "Team" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /^Team/ }));
    expect(screen.getByRole("navigation", { name: "Team" })).toBeDefined();
  });

  it("starts with the team folded on a phone, but keeps Needs you open", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
    render(<App store={store} clock={() => NOW} narrow />);

    expect(screen.queryByRole("navigation", { name: "Team" })).toBeNull();
    expect(screen.getByRole("button", { name: "Show me" })).toBeDefined();
  });

  it("keeps the summary, Needs you and the team together in one column on the left (prototype v4)", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "blocked" }] });
    render(<App store={store} clock={() => NOW} />);

    const column = screen.getByRole("region", { name: "Office panels" });
    expect(within(column).getByRole("status")).toBeDefined();
    expect(within(column).getByRole("complementary", { name: "Needs you" })).toBeDefined();
    expect(within(column).getByRole("navigation", { name: "Team" })).toBeDefined();
  });

  it("opens Projects and Board as full pages over the room, and keeps Needs you in view", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const { container } = render(<App store={store} clock={() => NOW} />);

    fireEvent.click(screen.getByRole("tab", { name: "Board" }));

    expect(container.querySelector(".office")?.getAttribute("data-view")).toBe("board");
    expect(screen.getByRole("complementary", { name: "Needs you" })).toBeDefined();
  });

  it("keeps every panel working, with a note, when the browser cannot draw 3D", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    render(<App store={store} clock={() => NOW} has3D={false} />);

    expect(screen.getByText(/3D room is unavailable/)).toBeDefined();
    expect(screen.getByRole("complementary", { name: "Needs you" })).toBeDefined();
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

  it("Finding the patio: the Cloud crew heading and a cloud row turn the room's camera there", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [{ agentId: "cloud:a1b2c3d4", state: "thinking", runsIn: "cloud", project: "website" }],
      cloudCrew: { on: true },
    });
    const Room = ({ patioAsks }: RoomProps) => <p>{`room: patio asked ${String(patioAsks ?? 0)} times`}</p>;
    render(<App store={store} clock={() => NOW} Room={Room} />);
    const crew = screen.getByRole("group", { name: "Cloud crew" });

    fireEvent.click(within(crew).getByRole("button", { name: "Cloud crew: show the patio" }));
    expect(screen.getByText("room: patio asked 1 times")).toBeDefined();

    fireEvent.click(within(crew).getByRole("button", { name: /website/ }));
    expect(screen.getByText("room: patio asked 2 times")).toBeDefined();
    expect(store.getState().selected).toBe("cloud:a1b2c3d4");
  });

  it("Need bars: a cloud session's card shows its needs, and Not reported for what it never said", () => {
    const store = createOfficeStore();
    store.getState().apply({
      type: "snapshot",
      team,
      agents: [{ agentId: "cloud:a1b2c3d4", state: "thinking", runsIn: "cloud", project: "website" }],
      cloudCrew: { on: true },
    });
    const life = createLifeStore({ random: seededRandom(1) });
    life.getState().tickCrew([{ agentId: "cloud:a1b2c3d4", busy: true }], 3600);
    render(<App store={store} clock={() => NOW} life={life} />);

    fireEvent.click(
      within(screen.getByRole("group", { name: "Cloud crew" })).getByRole("button", { name: /website/ }),
    );

    const card = screen.getByRole("dialog");
    expect(within(card).getByRole("meter", { name: /Coffee/ })).toBeDefined();
    expect(card.textContent).toContain("Not reported");
    expect(card.textContent).toContain("Claude's cloud");
  });

  it("Relay not set up: Team says so, with where to read how", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    render(<App store={store} clock={() => NOW} />);

    const crew = screen.getByRole("group", { name: "Cloud crew" });
    expect(within(crew).getByText(/Not set up/)).toBeDefined();
  });

  it("Change your hair: a red bun shows in the room and in your avatar in the team list", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const Room = ({ ceoLook }: RoomProps) => <p>{`room: you have ${ceoLook.style} ${ceoLook.hair} hair`}</p>;
    render(<App store={store} clock={() => NOW} Room={Room} />);

    fireEvent.click(screen.getByRole("button", { name: /You/ }));
    const look = screen.getByRole("group", { name: "Your look" });
    fireEvent.change(within(look).getByLabelText("Hair style"), { target: { value: "bun" } });
    fireEvent.change(within(look).getByLabelText("Hair colour"), { target: { value: "#b4472d" } });

    expect(screen.getByText("room: you have bun #b4472d hair")).toBeDefined();
    const you = within(screen.getByRole("navigation", { name: "Team" })).getByRole("button", { name: /You/ });
    expect([...you.querySelectorAll("[fill]")].map((e) => e.getAttribute("fill"))).toContain("#b4472d");
  });

  it("Walk without a mouse: Walk to: Café from your card starts your walk there", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [] });
    const life = createLifeStore({ random: seededRandom(1) });
    render(<App store={store} clock={() => NOW} life={life} />);

    fireEvent.click(screen.getByRole("button", { name: /You/ }));
    expect(screen.getByText("At your desk")).toBeDefined();
    fireEvent.click(
      within(screen.getByRole("group", { name: "Walk to" })).getByRole("button", { name: "Café" }),
    );

    expect(screen.getByText("Walking to the café")).toBeDefined();
    expect(life.getState().ceo.plan).toMatchObject({ kind: "walk", place: "cafe" });
  });

  it("shows where an agent is and its needs on its card when office life runs", () => {
    const store = createOfficeStore();
    store.getState().apply({ type: "snapshot", team, agents: [{ agentId: "builder", state: "idle" }] });
    const life = createLifeStore({ random: seededRandom(1) });
    act(() => {
      life.getState().tick([{ id: "builder", desk: { x: -11, z: 5 }, group: "free" }], 0, 1, false);
    });
    render(<App store={store} clock={() => NOW} life={life} />);

    fireEvent.click(screen.getByRole("button", { name: /Builder/ }));

    expect(within(screen.getByRole("dialog", { name: "Builder" })).getByText("At the desk")).toBeDefined();
    expect(screen.getAllByRole("meter")).toHaveLength(5);
  });
});
