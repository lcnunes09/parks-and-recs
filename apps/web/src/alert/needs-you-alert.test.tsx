import { ALERTS_ON } from "@parks-and-recs/core";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App.tsx";
import { createOfficeStore } from "../store/office-store.ts";

const team = [
  { agentId: "builder", title: "Builder", kind: "claude-code-subagent", desk: [], seat: 4 },
  { agentId: "reviewer", title: "Reviewer", kind: "claude-code-subagent", desk: [], seat: 5 },
];
const NOW = Date.UTC(2026, 11, 7, 10, 0);
const ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32"/></svg>';

function officeWith(waiting: readonly string[], alerts = ALERTS_ON) {
  const store = createOfficeStore();
  store.getState().apply({
    type: "snapshot",
    team,
    // The builder has waited 5 minutes, the reviewer 1.
    agents: team.map(({ agentId }) =>
      waiting.includes(agentId)
        ? { agentId, state: "blocked" as const, since: NOW - (agentId === "builder" ? 5 : 1) * 60_000 }
        : { agentId, state: "idle" as const },
    ),
    alerts,
  });
  return store;
}

const iconLink = () => document.head.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]');

beforeEach(() => {
  document.title = "Parks & Recs office";
  const link = document.createElement("link");
  link.rel = "icon";
  link.type = "image/svg+xml";
  link.href = "/favicon.svg";
  document.head.append(link);
});
afterEach(() => {
  iconLink()?.remove();
});

describe("The waiting count in the browser tab (spec: needs-you-alert)", () => {
  it("Two agents wait: the title leads with 2 and the icon has a badge with 2", () => {
    render(<App store={officeWith(["builder", "reviewer"])} clock={() => NOW} iconSvg={ICON} />);

    expect(document.title).toBe("(2) Parks & Recs office");
    expect(decodeURIComponent(iconLink()?.href ?? "")).toContain(">2</text>");
  });

  it("All answered: the title and icon go back to normal", () => {
    const store = officeWith(["builder"]);
    render(<App store={store} clock={() => NOW} iconSvg={ICON} />);
    act(() => {
      store.getState().apply({ type: "agent", agent: { agentId: "builder", state: "thinking" } });
    });

    expect(document.title).toBe("Parks & Recs office");
    expect(iconLink()?.getAttribute("href")).toBe("/favicon.svg");
  });

  it("Turn the tab count off: no number in the title and no badge", () => {
    render(
      <App
        store={officeWith(["builder", "reviewer"], { ...ALERTS_ON, tabCount: false })}
        clock={() => NOW}
        iconSvg={ICON}
      />,
    );

    expect(document.title).toBe("Parks & Recs office");
    expect(iconLink()?.getAttribute("href")).toBe("/favicon.svg");
  });

  it("never puts a name or project in the title", () => {
    render(<App store={officeWith(["builder"])} clock={() => NOW} iconSvg={ICON} />);
    expect(document.title).not.toMatch(/Builder|Reviewer|builder/);
  });
});

describe("One key jumps to the next waiting agent (spec: needs-you-alert)", () => {
  const cardName = () => screen.queryByRole("dialog")?.querySelector("h2")?.textContent ?? "";

  it("Jump through the waiting agents: N opens the longest wait, then the next, then starts again", () => {
    render(<App store={officeWith(["builder", "reviewer"])} clock={() => NOW} />);

    fireEvent.keyDown(window, { key: "n" });
    expect(cardName()).toContain("Builder");
    fireEvent.keyDown(window, { key: "N" });
    expect(cardName()).toContain("Reviewer");
    fireEvent.keyDown(window, { key: "n" });
    expect(cardName()).toContain("Builder");
  });

  it("Typing is safe: N typed in a text box opens nothing", () => {
    render(
      <>
        <App store={officeWith(["builder"])} clock={() => NOW} />
        <input aria-label="Notes" />
      </>,
    );
    const box = screen.getByLabelText("Notes");
    box.focus();
    fireEvent.keyDown(box, { key: "n" });

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ignores N with Ctrl, Alt or Command, and held down", () => {
    render(<App store={officeWith(["builder"])} clock={() => NOW} />);
    for (const modifier of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { repeat: true }]) {
      fireEvent.keyDown(window, { key: "n", ...modifier });
    }
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Nothing waiting: N does nothing", () => {
    render(<App store={officeWith([])} clock={() => NOW} />);
    fireEvent.keyDown(window, { key: "n" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("does nothing when you switched the key off, and the hint no longer mentions it", () => {
    render(<App store={officeWith(["builder"], { ...ALERTS_ON, jumpKey: false })} clock={() => NOW} />);
    fireEvent.keyDown(window, { key: "n" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("complementary", { name: "Threads" }).textContent).not.toContain(
      "jumps to the next",
    );
  });
});

describe("Your switches reach the office", () => {
  it("a switch on your card is sent to the office", () => {
    const onAlerts = vi.fn();
    const store = officeWith([]);
    render(<App store={store} clock={() => NOW} onAlerts={onAlerts} />);
    act(() => {
      store.getState().openYou(true);
    });
    fireEvent.click(screen.getByLabelText("Lantern over the desk"));
    expect(onAlerts).toHaveBeenCalledWith({ ...ALERTS_ON, lantern: false });
  });
});
