import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { LocalFunView } from "../office-model/index.ts";
import { LocalFunCard } from "./LocalFunCard.tsx";
import { ControlTowerTab } from "./ControlTowerTab.tsx";

const NOW = new Date(2026, 11, 26, 14, 0).getTime();
const OFF: LocalFunView = {
  on: false,
  mode: "backup",
  choices: false,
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
