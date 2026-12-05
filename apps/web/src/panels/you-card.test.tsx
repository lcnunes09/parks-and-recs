import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CEO_LOOK } from "../office-model/index.ts";
import { YouCard } from "./YouCard.tsx";

describe("YouCard", () => {
  it("shows you as the CEO with your face, and a Your look section with five choices", () => {
    render(
      <YouCard
        look={CEO_LOOK}
        onLook={() => undefined}
        onClose={() => undefined}
        onWalk={() => undefined}
        where="At your desk"
      />,
    );

    const card = screen.getByRole("dialog", { name: "You" });
    expect(within(card).getByText("CEO")).toBeDefined();
    expect(card.querySelector("svg.avatar.ceo")).not.toBeNull();
    const look = within(card).getByRole("group", { name: "Your look" });
    expect(
      within(look)
        .getAllByRole("combobox")
        .map((s) => s.getAttribute("aria-label") ?? s.id),
    ).toHaveLength(5);
    for (const label of ["Hair style", "Hair colour", "Skin", "Shirt", "Accessory"]) {
      expect(within(look).getByLabelText(label)).toBeDefined();
    }
  });

  it("shows your current look as chosen", () => {
    render(
      <YouCard
        look={CEO_LOOK}
        onLook={() => undefined}
        onClose={() => undefined}
        onWalk={() => undefined}
        where="At your desk"
      />,
    );

    expect(screen.getByLabelText<HTMLSelectElement>("Hair style").value).toBe("long");
    expect(screen.getByRole("option", { name: "Black", selected: true })).toBeDefined();
  });

  it("gives back the new look when you pick something, changing only that part", () => {
    const onLook = vi.fn();
    render(
      <YouCard
        look={CEO_LOOK}
        onLook={onLook}
        onClose={() => undefined}
        onWalk={() => undefined}
        where="At your desk"
      />,
    );

    fireEvent.change(screen.getByLabelText("Hair style"), { target: { value: "bun" } });

    expect(onLook).toHaveBeenCalledWith({ ...CEO_LOOK, style: "bun" });
  });

  it("closes with Escape or the close button", () => {
    const onClose = vi.fn();
    render(
      <YouCard
        look={CEO_LOOK}
        onLook={() => undefined}
        onClose={onClose}
        onWalk={() => undefined}
        where="At your desk"
      />,
    );

    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("Walk without a mouse: Walk to buttons for your desk and every spot, and says where you are", () => {
    const onWalk = vi.fn();
    render(
      <YouCard
        look={CEO_LOOK}
        onLook={() => undefined}
        onClose={() => undefined}
        onWalk={onWalk}
        where="Walking to the café"
      />,
    );

    const walk = screen.getByRole("group", { name: "Walk to" });
    expect(
      within(walk)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Desk", "Café", "Sofa", "Game corner", "Park"]);
    fireEvent.click(within(walk).getByRole("button", { name: "Café" }));
    expect(onWalk).toHaveBeenCalledWith("cafe");
    expect(screen.getByText("Walking to the café")).toBeDefined();
  });
});
