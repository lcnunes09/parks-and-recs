import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  NO_FREE_TIME,
  type FreeTimeLogRow,
  type FreeTimeView,
  type LocalFunView,
} from "../office-model/index.ts";
import { LocalFunCard } from "./LocalFunCard.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";

const NOW = new Date(2026, 11, 26, 14, 0).getTime();
const OFF: LocalFunView = {
  on: false,
  mode: "backup",
  choices: false,
  countRequests: false,
  chip: "off",
  today: 0,
  cap: 300,
  model: "qwen3:14b",
};
const READY: LocalFunView = {
  ...OFF,
  on: true,
  chip: "ready",
  today: 37,
  checkedAt: NOW - 60_000,
};

function setup(view: LocalFunView, extra: { phone?: boolean } = {}) {
  const actions = { change: vi.fn(), check: vi.fn() };
  render(<LocalFunCard view={view} now={NOW} actions={actions} {...extra} />);
  return actions;
}

describe("the Local fun card: its chip and switch", () => {
  it("is one card named Local fun with its state as a word and a shape, announced politely", () => {
    setup(OFF);
    const card = screen.getByRole("region", { name: "Local fun" });
    const chip = within(card).getByText("Off").closest("[data-state]") as HTMLElement;
    expect(chip.textContent).toContain("Off");
    expect(chip.querySelector("[aria-hidden='true']")).not.toBeNull(); // the shape; the word carries the meaning
    expect(chip.getAttribute("aria-live")).toBeNull(); // the chip is not itself announced; one quiet region is
  });

  it("announces a change of state politely, but not each short Writing flicker", () => {
    const { rerender } = render(<LocalFunCard view={READY} now={NOW} />);
    const said = () => screen.getByTestId("local-fun-announce");
    expect(said().getAttribute("aria-live")).toBe("polite");
    expect(said().textContent).toBe("Local fun: Ready");
    rerender(<LocalFunCard view={{ ...READY, chip: "writing" }} now={NOW} />);
    expect(said().textContent).toBe("Local fun: Ready");
    rerender(<LocalFunCard view={{ ...READY, chip: "unavailable", reason: "down" }} now={NOW} />);
    expect(said().textContent).toBe("Local fun: Not available");
  });

  it("keeps one live region in place, so a line that appears inside it is heard", () => {
    const { container, rerender } = render(<LocalFunCard view={READY} now={NOW} />);
    const region = container.querySelector(".local-notices");
    expect(region?.getAttribute("aria-live")).toBe("polite");
    expect(region?.textContent).toBe("");
    rerender(<LocalFunCard view={READY} now={NOW} failed />);
    expect(container.querySelector(".local-notices")).toBe(region);
    expect(region?.textContent).toContain("Nothing was changed");
  });

  it("says plainly when something could not be done, and nothing changed", () => {
    const { rerender } = render(<LocalFunCard view={READY} now={NOW} />);
    expect(screen.queryByText(/could not be done/)).toBeNull();
    rerender(<LocalFunCard view={READY} now={NOW} failed />);
    expect(screen.getByText("That could not be done. Nothing was changed.")).toBeTruthy();
  });

  it("says Ready and Writing in words, and Not available in amber, never red", () => {
    const { rerender } = render(<LocalFunCard view={READY} now={NOW} />);
    expect(screen.getByText("Ready")).toBeTruthy();
    rerender(<LocalFunCard view={{ ...READY, chip: "writing" }} now={NOW} />);
    expect(screen.getByText("Writing")).toBeTruthy();
    rerender(<LocalFunCard view={{ ...READY, chip: "unavailable", reason: "down" }} now={NOW} />);
    const chip = screen.getByText("Not available").closest("[data-state]");
    expect(chip?.getAttribute("data-state")).toBe("unavailable");
    expect(chip?.className).not.toMatch(/red|error|danger/);
  });

  it("has a real switch named Local fun, off by default", () => {
    setup(OFF);
    const sw = screen.getByRole("switch", { name: "Local fun" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
  });

  it("pressing the switch while off opens the what-it-will-and-never-will panel and turns nothing on", () => {
    const actions = setup(OFF);
    fireEvent.click(screen.getByRole("switch", { name: "Local fun" }));
    const panel = screen.getByRole("group", { name: "Before you turn this on" });
    expect(within(panel).getByText(/It will/)).toBeTruthy();
    expect(within(panel).getByText(/It never will/)).toBeTruthy();
    expect(within(panel).getByText(/carry out anything it writes/)).toBeTruthy();
    expect(actions.change).not.toHaveBeenCalled();
    expect(screen.getByRole("switch", { name: "Local fun" }).getAttribute("aria-checked")).toBe("false");
  });

  it("turns on only when Turn on is pressed", () => {
    const actions = setup(OFF);
    fireEvent.click(screen.getByRole("switch", { name: "Local fun" }));
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }));
    expect(actions.change).toHaveBeenCalledWith({ on: true });
    expect(screen.queryByRole("group", { name: "Before you turn this on" })).toBeNull();
  });

  it("Not now closes the panel and changes nothing", () => {
    const actions = setup(OFF);
    fireEvent.click(screen.getByRole("switch", { name: "Local fun" }));
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("group", { name: "Before you turn this on" })).toBeNull();
    expect(actions.change).not.toHaveBeenCalled();
  });

  it("turns off in one click with no question, and says the agents are back to their routine", () => {
    const actions = setup(READY);
    fireEvent.click(screen.getByRole("switch", { name: "Local fun" }));
    expect(actions.change).toHaveBeenCalledWith({ on: false });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.getByText("Agents are back to their usual routine.")).toBeTruthy();
  });
});

describe("the Local fun card: the firm rules", () => {
  it("always shows the fixed note, with no switch or button beside it", () => {
    setup(OFF);
    const note = screen.getByRole("note", { name: "Closed off, always" });
    expect(note.textContent).toMatch(/Only talks to a service on this computer/);
    expect(note.textContent).toMatch(/The setup guide gives it no internet and no access to your folders/);
    expect(note.textContent).toMatch(/What they say only plays out in the office/);
    expect(note.textContent).toMatch(/Requests are only ever answers; nothing is done on its own/);
    expect(note.textContent).toMatch(/No setting changes this/);
    expect(within(note).queryByRole("switch")).toBeNull();
    expect(within(note).queryByRole("button")).toBeNull();
  });
});

describe("the Local fun card: how it works with the paid model", () => {
  it("offers Back up and Replace as radio cards, Back up selected to start", () => {
    setup(READY);
    const group = screen.getByRole("radiogroup", { name: "How it works with the paid model" });
    const backup = within(group).getByRole("radio", { name: /Back up the paid model/ });
    const replace = within(group).getByRole("radio", { name: /Replace the paid model/ });
    expect((backup as HTMLInputElement).checked).toBe(true);
    expect((replace as HTMLInputElement).checked).toBe(false);
  });

  it("changes the mode when the other card is chosen", () => {
    const actions = setup(READY);
    fireEvent.click(screen.getByRole("radio", { name: /Replace the paid model/ }));
    expect(actions.change).toHaveBeenCalledWith({ mode: "replace" });
  });

  it("greys the choice while off but keeps it readable, and says why", () => {
    setup(OFF);
    const backup = screen.getByRole("radio", { name: /Back up the paid model/ });
    expect((backup as HTMLInputElement).disabled).toBe(true);
    expect(screen.getByRole("radiogroup", { name: "How it works with the paid model" }).className).toMatch(
      /greyed/,
    );
    expect(screen.getByText(/Turn Local fun on to choose/)).toBeTruthy();
  });
});

describe("the Local fun card: facts and buttons", () => {
  it("shows the model, the lines written locally today and when it last looked", () => {
    setup(READY);
    const facts = screen.getByRole("group", { name: "Local fun facts" });
    expect(facts.textContent).toContain("qwen3:14b");
    expect(facts.textContent).toContain("37 lines");
    expect(facts.textContent).toMatch(/1 min ago/);
  });

  it("says one line, not 1 lines, and never checked when it has not been", () => {
    setup({ ...READY, today: 1, checkedAt: undefined });
    const facts = screen.getByRole("group", { name: "Local fun facts" });
    expect(facts.textContent).toContain("1 line");
    expect(facts.textContent).not.toContain("1 lines");
    expect(facts.textContent).toContain("Never");
  });

  it("Check asks the office to look, and is off while the switch is off", () => {
    const actions = setup(READY);
    fireEvent.click(screen.getByRole("button", { name: "Check" }));
    expect(actions.check).toHaveBeenCalledTimes(1);
  });

  it("does not offer Check while off, but the setup guide is always there", () => {
    setup(OFF);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check" }).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Setup guide" }));
    expect(screen.getByText(/docs\/local-fun\.md/)).toBeTruthy();
  });
});

describe("the Local fun card: when it is not available", () => {
  it("gives one reason and one next step, tells what the office does meanwhile, and stays calm", () => {
    setup({ ...READY, chip: "unavailable", reason: "down" });
    const why = screen.getByRole("group", { name: "Why Local fun is not available" });
    expect(why.textContent).toContain("The service is not running.");
    expect(why.textContent).toContain("Start it with the setup guide, then press Check.");
    expect(why.textContent).toContain("The office is using paid or written lines meanwhile.");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("names the missing model and not a path or address", () => {
    setup({ ...READY, chip: "unavailable", reason: "model_missing" });
    expect(screen.getByText(/The model qwen3:14b is not downloaded yet\./)).toBeTruthy();
  });

  it("adds nothing when it is off or ready", () => {
    setup(READY);
    expect(screen.queryByRole("group", { name: "Why Local fun is not available" })).toBeNull();
  });
});

describe("the Local fun card: free time in their own words", () => {
  it("has a second switch, greyed with its reason while Local fun is off", () => {
    setup(OFF);
    const second = screen.getByRole("switch", { name: "Let agents do what they like in free time" });
    expect((second as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText("Needs Local fun on.")).toBeTruthy();
  });

  it("says in one line what it does, with no menu of activities anywhere", () => {
    setup(READY);
    expect(
      screen.getByText(
        "They say what they want; the office shows it as well as it can. Nothing leaves the office.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("list", { name: /allowed|activities/i })).toBeNull();
  });

  it("moves with one click, both ways", () => {
    const actions = setup(READY);
    fireEvent.click(screen.getByRole("switch", { name: "Let agents do what they like in free time" }));
    expect(actions.change).toHaveBeenCalledWith({ choices: true });
  });

  it("turning it off says the agents are back to their usual routine", () => {
    const actions = setup({ ...READY, choices: true });
    fireEvent.click(screen.getByRole("switch", { name: "Let agents do what they like in free time" }));
    expect(actions.change).toHaveBeenCalledWith({ choices: false });
    expect(screen.getByText("Agents are back to their usual routine.")).toBeTruthy();
  });
});

describe("the Local fun card on the Control tower and on a phone", () => {
  it("sits on the Control tower when the office knows Local fun, and is not there for an older office", () => {
    const { rerender } = render(<ControlTowerTab rows={[]} now={NOW} onSelect={() => undefined} />);
    expect(screen.queryByRole("region", { name: "Local fun" })).toBeNull();
    rerender(<ControlTowerTab rows={[]} now={NOW} onSelect={() => undefined} localFun={READY} />);
    expect(screen.getByRole("region", { name: "Local fun" })).toBeTruthy();
  });

  it("marks itself for the phone layout so the page can stack it and make every control tall enough", () => {
    setup(READY, { phone: true });
    expect(screen.getByRole("region", { name: "Local fun" }).className).toContain("phone");
  });
});

describe("the Free-time log on the Local fun card", () => {
  const row = (i: number, over: Partial<FreeTimeLogRow> = {}): FreeTimeLogRow => ({
    agent: i % 2 === 0 ? "sam" : "iris",
    label: `Thing number ${String(i)}`,
    treatment: "as_written",
    place: "on the floor",
    at: NOW - i * 60_000,
    ...over,
  });
  const names = (id: string) => (id === "sam" ? "Sam" : id === "iris" ? "Iris" : id);
  const show = (
    freeTime: Pick<FreeTimeView, "log" | "notShownToday">,
    view: LocalFunView = { ...READY, choices: true },
  ) =>
    render(
      <LocalFunCard view={view} now={NOW} freeTime={{ ...NO_FREE_TIME, ...freeTime }} agentName={names} />,
    );
  const log = () => screen.getByRole("list", { name: "Free-time log" });
  /** The log starts closed behind a "Show log" button, as drawn; most checks open it first. */
  const open = () => fireEvent.click(screen.getByRole("button", { name: "Show log" }));

  it("says so in one line when nothing has happened yet", () => {
    show({ log: [], notShownToday: 0 });
    expect(screen.getByRole("heading", { name: "Free-time log" })).toBeTruthy();
    expect(screen.getByText("Nothing yet. When free agents choose what to do, it shows here.")).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Free-time log" })).toBeNull();
  });

  it("starts closed behind a Show log button, and Hide log closes it again", () => {
    show({ log: [row(0)], notShownToday: 0 });
    expect(screen.queryByRole("list", { name: "Free-time log" })).toBeNull();
    const button = screen.getByRole("button", { name: "Show log" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(log()).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide log" }).getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Hide log" }));
    expect(screen.queryByRole("list", { name: "Free-time log" })).toBeNull();
  });

  it("draws each entry as three lines: name with its chip, the words in quotes, then the place", () => {
    show({ log: [row(0)], notShownToday: 0 });
    open();
    const item = within(log()).getAllByRole("listitem")[0] as HTMLElement;
    const head = item.querySelector(".log-head");
    expect(head?.textContent).toContain("Sam");
    expect(head?.querySelector("[data-treatment]")).not.toBeNull(); // the chip sits next to the name
    expect(head?.querySelector(".local-mark")).not.toBeNull();
    expect(head?.querySelector("time")).not.toBeNull();
    expect(item.querySelector(".log-what")?.textContent).toBe("\u201CThing number 0\u201D");
    expect(item.querySelector(".log-where")?.textContent).toBe("on the floor");
  });

  it("lists the last five: who, what they said, how the office showed it, where, when, and the local mark", () => {
    show({ log: [0, 1, 2, 3, 4, 5, 6].map((i) => row(i)), notShownToday: 0 });
    open();
    const items = within(log()).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    const first = items[0] as HTMLElement;
    expect(first.textContent).toContain("Sam");
    expect(first.textContent).toContain("Thing number 0");
    expect(within(first).getByText("As written")).toBeTruthy();
    expect(first.textContent).toContain("on the floor");
    expect(first.querySelector("time")?.textContent).toMatch(/\d/);
    expect(within(first).getByText("local")).toBeTruthy();
    expect(screen.queryByText("Thing number 5")).toBeNull();
  });

  it("See more opens the rest, up to fifty, and Show fewer closes it again", () => {
    show({ log: Array.from({ length: 50 }, (_, i) => row(i)), notShownToday: 0 });
    open();
    fireEvent.click(screen.getByRole("button", { name: "See more" }));
    expect(within(log()).getAllByRole("listitem")).toHaveLength(50);
    fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(within(log()).getAllByRole("listitem")).toHaveLength(5);
  });

  it("has no See more when there is nothing more to see", () => {
    show({ log: [row(0), row(1)], notShownToday: 0 });
    open();
    expect(screen.queryByRole("button", { name: "See more" })).toBeNull();
  });

  it("names the three ways in words, with a shape, so colour never carries it", () => {
    show({
      log: [
        row(0),
        row(1, { treatment: "filed_as_request", requestId: "r1", place: "outside the office" }),
        row(2, { treatment: "not_shown" }),
      ],
      notShownToday: 0,
    });
    open();
    const chips = ["As written", "Filed as request", "Not shown"].map((word) => screen.getByText(word));
    for (const chip of chips)
      expect(chip.closest("[data-treatment]")?.querySelector("[aria-hidden='true']")).not.toBeNull();
  });

  it("shows words as plain text, never as a link or markup", () => {
    show({ log: [row(0, { label: "<b>bold</b> https://example.com" })], notShownToday: 0 });
    open();
    const item = within(log()).getAllByRole("listitem")[0] as HTMLElement;
    expect(item.querySelector("b")).toBeNull();
    expect(item.querySelector("a")).toBeNull();
    expect(item.textContent).toContain("<b>bold</b> https://example.com");
  });

  it("counts the wishes that were not shown today, quietly, and lists none of them", () => {
    show({ log: [row(0)], notShownToday: 3 });
    expect(screen.getByText("3 wishes were not shown today.")).toBeTruthy();
    show({ log: [row(0)], notShownToday: 0 });
    expect(screen.getAllByText(/not shown today/)).toHaveLength(1);
  });

  it("falls back to the id for someone who has left the roster", () => {
    show({ log: [row(0, { agent: "ghost" })], notShownToday: 0 });
    open();
    expect(within(log()).getAllByRole("listitem")[0]?.textContent).toContain("ghost");
  });

  it("is greyed but still readable while Local fun is off", () => {
    show({ log: [row(0)], notShownToday: 0 }, OFF);
    open();
    const section = screen.getByRole("heading", { name: "Free-time log" }).closest(".free-time-log");
    expect(section?.className).toContain("greyed");
    expect(screen.getByText("\u201CThing number 0\u201D")).toBeTruthy();
  });

  it("is left out by an older office that does not send it", () => {
    render(<LocalFunCard view={READY} now={NOW} />);
    expect(screen.queryByRole("heading", { name: "Free-time log" })).toBeNull();
  });
});

describe("the Local fun card: counting requests", () => {
  const SWITCH = "Count requests in Needs you";

  it("has the switch under the free-time switch, off by default, with a quiet line about what it does", () => {
    setup({ ...READY, choices: true });
    const counting = screen.getByRole("switch", { name: SWITCH });
    expect(counting.getAttribute("aria-checked")).toBe("false");
    expect((counting as HTMLButtonElement).disabled).toBe(false);
    expect(
      screen.getByText("Off: requests stay quiet. They never count, light the lantern or make a sound."),
    ).toBeTruthy();
    const switches = screen.getAllByRole("switch").map((s) => s.getAttribute("aria-label"));
    expect(switches.indexOf(SWITCH)).toBe(switches.indexOf("Let agents do what they like in free time") + 1);
  });

  it("is greyed with its reason while free time is off, and cannot be pressed", () => {
    const actions = setup({ ...READY, choices: false });
    const counting = screen.getByRole<HTMLButtonElement>("switch", { name: SWITCH });
    expect(counting.disabled).toBe(true);
    expect(screen.getByText("Needs free time on.")).toBeTruthy();
    fireEvent.click(counting);
    expect(actions.change).not.toHaveBeenCalled();
  });

  it("moves with one press, both ways, and shows the state", () => {
    const actions = setup({ ...READY, choices: true, countRequests: true });
    const counting = screen.getByRole("switch", { name: SWITCH });
    expect(counting.getAttribute("aria-checked")).toBe("true");
    expect(
      screen.getByText(
        "Open requests count in Needs you, light the lantern and show in the tab count. Turn off to make them quiet again.",
      ),
    ).toBeTruthy();
    fireEvent.click(counting);
    expect(actions.change).toHaveBeenCalledWith({ countRequests: false });
  });
});

describe("the Free-time log points to its request", () => {
  const HOUR = 3_600_000;
  const filed: FreeTimeLogRow = {
    agent: "sam",
    label: "A real beach, please",
    treatment: "filed_as_request",
    place: "outside the office",
    at: NOW - HOUR,
    requestId: "r1",
  };
  const asked = {
    id: "r1",
    agent: "sam",
    text: "A real beach, please",
    state: "open" as const,
    at: NOW - HOUR,
    openedAt: NOW - HOUR,
  };
  const names = (id: string) => (id === "sam" ? "Sam" : id);
  const show = (requests: FreeTimeView["requests"], onSeeRequest = vi.fn()) => {
    render(
      <LocalFunCard
        view={{ ...READY, choices: true }}
        now={NOW}
        freeTime={{ ...NO_FREE_TIME, log: [filed], requests }}
        agentName={names}
        onSeeRequest={onSeeRequest}
      />,
    );
    // The log is folded until it is asked for.
    fireEvent.click(screen.getByRole("button", { name: "Show log" }));
    return onSeeRequest;
  };

  it("has a See request button naming the agent, that asks to move to the entry", () => {
    const seen = show([asked]);
    fireEvent.click(screen.getByRole("button", { name: "See Sam's request" }));
    expect(seen).toHaveBeenCalledWith("r1");
  });

  it("says Request closed, with no button, once the request has left the list", () => {
    show([{ ...asked, state: "declined", answeredAt: NOW - 30 * HOUR }]);
    expect(screen.queryByRole("button", { name: "See Sam's request" })).toBeNull();
    expect(screen.getByText("Request closed")).toBeTruthy();
  });

  it("has no link for a row that was not filed as a request", () => {
    render(
      <LocalFunCard
        view={{ ...READY, choices: true }}
        now={NOW}
        freeTime={{
          ...NO_FREE_TIME,
          log: [
            { agent: "sam", label: "Stretching", treatment: "as_written", place: "on the floor", at: NOW },
          ],
        }}
        agentName={names}
      />,
    );
    expect(screen.queryByText("Request closed")).toBeNull();
  });
});
