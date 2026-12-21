import { ALERTS_ON } from "@parks-and-recs/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { AlertSwitches } from "./AlertSwitches.tsx";
import { YouCard } from "./YouCard.tsx";

describe("Needs you alerts on your card (spec: needs-you-alert, Turn each part off)", () => {
  it("lists the parts, each with its own labelled switch, on as the office says", () => {
    render(<AlertSwitches alerts={{ ...ALERTS_ON, tabCount: false }} onChange={() => undefined} />);

    const group = screen.getByRole("group", { name: "Needs you alerts" });
    expect(within(group).getAllByRole("switch")).toHaveLength(6);
    expect(within(group).getByLabelText<HTMLInputElement>("Lantern over the desk").checked).toBe(true);
    expect(within(group).getByLabelText<HTMLInputElement>("Pixel comes to tell you").checked).toBe(true);
    expect(within(group).getByLabelText<HTMLInputElement>("N jumps to the next").checked).toBe(true);
    expect(within(group).getByLabelText<HTMLInputElement>("Count in the tab").checked).toBe(false);
  });

  it("has the chime off and the green lamp on by default", () => {
    render(<AlertSwitches alerts={ALERTS_ON} onChange={() => undefined} />);
    expect(screen.getByLabelText<HTMLInputElement>("Chime when something new waits").checked).toBe(false);
    expect(screen.getByLabelText<HTMLInputElement>("Green lamp for ready to merge").checked).toBe(true);
  });

  it("Quiet for 1 h sends the time an hour from now, and says until when", () => {
    const onChange = vi.fn();
    const now = new Date(2026, 11, 20, 10, 0).getTime();
    render(<AlertSwitches alerts={{ ...ALERTS_ON, chime: true }} onChange={onChange} now={() => now} />);
    fireEvent.click(screen.getByRole("button", { name: "Quiet for 1 h" }));
    expect(onChange).toHaveBeenCalledWith({ ...ALERTS_ON, chime: true, quietUntil: now + 3_600_000 });
  });

  it("shows the quiet time and lets her end it", () => {
    const onChange = vi.fn();
    const now = new Date(2026, 11, 20, 10, 0).getTime();
    render(
      <AlertSwitches
        alerts={{ ...ALERTS_ON, chime: true, quietUntil: now + 600_000 }}
        onChange={onChange}
        now={() => now}
      />,
    );
    expect(screen.getByText(/Quiet until 10:10/)).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "End quiet" }));
    expect(onChange).toHaveBeenCalledWith({ ...ALERTS_ON, chime: true, quietUntil: null });
  });

  it("Turn the tab count off: sends every switch with only that one changed", () => {
    const onChange = vi.fn();
    render(<AlertSwitches alerts={ALERTS_ON} onChange={onChange} />);

    fireEvent.click(screen.getByLabelText("Count in the tab"));

    expect(onChange).toHaveBeenCalledWith({ ...ALERTS_ON, tabCount: false });
  });

  it("sits on your card, under your look", () => {
    render(
      <YouCard
        look={CEO_LOOK}
        onLook={() => undefined}
        onClose={() => undefined}
        onWalk={() => undefined}
        where="At your desk"
        alerts={ALERTS_ON}
        onAlerts={() => undefined}
      />,
    );
    const card = screen.getByRole("dialog", { name: "You" });
    expect(within(card).getByRole("group", { name: "Needs you alerts" })).toBeDefined();
  });
});
