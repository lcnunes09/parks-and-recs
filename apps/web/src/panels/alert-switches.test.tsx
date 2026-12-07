import { ALERTS_ON } from "@parks-and-recs/core";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { AlertSwitches } from "./AlertSwitches.tsx";
import { YouCard } from "./YouCard.tsx";

describe("Needs you alerts on your card (spec: needs-you-alert, Turn each part off)", () => {
  it("lists the four parts, each with its own labelled switch, on as the office says", () => {
    render(<AlertSwitches alerts={{ ...ALERTS_ON, tabCount: false }} onChange={() => undefined} />);

    const group = screen.getByRole("group", { name: "Needs you alerts" });
    expect(within(group).getAllByRole("switch")).toHaveLength(4);
    expect(within(group).getByLabelText<HTMLInputElement>("Lantern over the desk").checked).toBe(true);
    expect(within(group).getByLabelText<HTMLInputElement>("Pixel comes to tell you").checked).toBe(true);
    expect(within(group).getByLabelText<HTMLInputElement>("N jumps to the next").checked).toBe(true);
    expect(within(group).getByLabelText<HTMLInputElement>("Count in the tab").checked).toBe(false);
  });

  it("Turn the tab count off: sends all four switches with only that one changed", () => {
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
