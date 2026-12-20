import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { named } from "../test-support/rows.ts";
import { FreeSection, MAX_FACES } from "./FreeSection.tsx";

const NAMES = ["Iris", "Amara", "Leo", "Kenji", "Rosa", "Remy", "Otto"] as const;
const rows = NAMES.map((name) => named(name.toLowerCase(), name, "Teammate", { state: "idle" }));
const free = NAMES.map((name) => ({ agentId: name.toLowerCase(), name, role: `${name}'s role` }));

const folded = (extra: Partial<Parameters<typeof FreeSection>[0]> = {}) =>
  render(
    <FreeSection rows={rows} free={free} open={false} onToggle={vi.fn()} onSelect={vi.fn()} {...extra} />,
  );

describe("FreeSection, folded: one row", () => {
  it("reads the count, shows up to five portraits and '+N' for the rest", () => {
    folded();
    const bar = screen.getByRole("button", { name: /7 free/ });
    expect(bar.getAttribute("aria-expanded")).toBe("false");
    expect(bar.textContent).toContain("7 free");
    expect(MAX_FACES).toBe(5);
    expect(bar.querySelectorAll(".avatar")).toHaveLength(5);
    expect(bar.textContent).toContain("+2");
  });

  it("names the free teammates for a screen reader and on hover", () => {
    folded();
    const bar = screen.getByRole("button", { name: /7 free/ });
    expect(bar.getAttribute("aria-label")).toContain("Iris");
    expect(bar.getAttribute("aria-label")).toContain("Otto");
    expect(bar.querySelector("[title='Amara']")).not.toBeNull();
  });

  it("shows no '+N' when five or fewer are free", () => {
    folded({ free: free.slice(0, 3) });
    const bar = screen.getByRole("button", { name: /3 free/ });
    expect(bar.querySelectorAll(".avatar")).toHaveLength(3);
    expect(bar.textContent).not.toContain("+");
  });

  it("reads '0 free' with no portraits when nobody is free", () => {
    folded({ free: [] });
    const bar = screen.getByRole("button", { name: /0 free/ });
    expect(bar.querySelectorAll(".avatar")).toHaveLength(0);
  });

  it("lists nobody until it is opened, and a tap opens it", () => {
    const onToggle = vi.fn();
    folded({ onToggle });
    expect(screen.queryByRole("list")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /7 free/ }));
    expect(onToggle).toHaveBeenCalledOnce();
  });
});

describe("FreeSection, open: the list", () => {
  const open = (extra: Partial<Parameters<typeof FreeSection>[0]> = {}) => folded({ open: true, ...extra });

  it("lists one row per free teammate with portrait, name and role", () => {
    open();
    const region = screen.getByRole("region", { name: "Free" });
    const items = within(region).getAllByRole("listitem");
    expect(items).toHaveLength(7);
    expect(items[0]?.textContent).toContain("Iris");
    expect(items[0]?.textContent).toContain("Iris's role");
    expect(items[0]?.querySelector(".avatar")).not.toBeNull();
  });

  it("folds on its header, which stays a button that says the list is open", () => {
    const onToggle = vi.fn();
    open({ onToggle });
    const header = screen.getByRole("button", { name: /7 free/ });
    expect(header.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(header);
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("picks a teammate when their row is pressed", () => {
    const onSelect = vi.fn();
    open({ onSelect });
    fireEvent.click(screen.getByRole("button", { name: /Kenji/ }));
    expect(onSelect).toHaveBeenCalledWith("kenji");
  });

  it("says something calm when nobody is free, and does not list the CEO", () => {
    open({ free: [] });
    expect(screen.getByText("Nobody is free right now.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^You/ })).toBeNull();
  });
});
