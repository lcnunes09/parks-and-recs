import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { InstallView } from "../office-model/release-install.ts";
import { InstallStatus } from "./InstallStatus.tsx";

const T0 = Date.parse("2026-12-20T10:44:00");
const MIN = 60_000;
const install = (change: Partial<InstallView> = {}): InstallView => ({
  tag: "v0.17.0",
  status: "building",
  publishedAt: T0,
  watching: true,
  busy: false,
  buildUrl: "https://github.com/o/r/actions",
  ...change,
});

const show = (view: InstallView, extra: Partial<Parameters<typeof InstallStatus>[0]> = {}) => {
  const onCheck = vi.fn();
  const utils = render(<InstallStatus install={view} now={T0 + 2 * MIN} onCheck={onCheck} {...extra} />);
  return { onCheck, ...utils };
};

describe("the install status, as one block shared by the card and the table", () => {
  it("building: words, a quiet live region, no button and no link", () => {
    show(install());
    const region = screen.getByRole("status");
    expect(region.getAttribute("aria-live")).toBe("polite");
    expect(region.textContent).toContain("Published, building the install file…");
    expect(region.textContent).toContain("The build usually takes about 3 minutes.");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("ready: soft green and says what to run", () => {
    show(install({ status: "ready", watching: false }));
    expect(screen.getByRole("status").classList.contains("green")).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("Ready: run parks-update");
  });

  it("installed: names this computer", () => {
    show(install({ status: "installed", watching: false }), { computerName: "Home-PC" });
    expect(screen.getByRole("status").textContent).toContain("Installed on Home-PC");
  });

  it("did not appear: slate with a dashed edge, a link to the build and Check again", () => {
    show(install({ status: "missing", lastLookAt: T0 + 21 * MIN }), { now: T0 + 22 * MIN, target: "r1" });
    const region = screen.getByRole("status");
    expect(region.classList.contains("slate") && region.classList.contains("dashed")).toBe(true);
    const link = screen.getByRole("link", { name: /Open the build on GitHub/ });
    expect(link.getAttribute("href")).toBe("https://github.com/o/r/actions");
    expect(link.getAttribute("rel")).toContain("noreferrer");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(false);
  });

  it("the table's compact form leaves out the line under the heading and the link", () => {
    show(install({ status: "missing" }), { compact: true, now: T0 + 22 * MIN });
    expect(screen.queryByText(/The build may have failed/)).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByRole("button", { name: "Check again" })).toBeTruthy();
  });

  it("every look has its own icon, hidden from a screen reader, so colour is never the only clue", () => {
    const { container } = show(install({ status: "missing" }));
    expect(container.querySelector(".ic svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("pressing Check again sends the press for the right id, and shows the working look at once", () => {
    const { onCheck } = show(install({ status: "missing" }), { target: "r1" });
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(onCheck).toHaveBeenCalledWith("r1");
    const working = screen.getByRole("button", { name: /Checking/ });
    expect((working as HTMLButtonElement).disabled).toBe(true);
    expect(working.getAttribute("aria-busy")).toBe("true");
  });

  it("a second press while it works sends nothing more", () => {
    const { onCheck } = show(install({ status: "missing" }), { target: "r1" });
    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    fireEvent.click(screen.getByRole("button", { name: /Checking/ }));
    expect(onCheck).toHaveBeenCalledTimes(1);
  });

  it("when the office reports it is reading, the last line says so; afterwards it says what the read found", () => {
    const base = install({ status: "missing", lastLookAt: T0 + 21 * MIN });
    const { rerender } = show(base, { target: "r1", now: T0 + 22 * MIN });
    rerender(
      <InstallStatus install={{ ...base, busy: true }} now={T0 + 22 * MIN} target="r1" onCheck={vi.fn()} />,
    );
    expect(screen.getByRole("status").textContent).toContain("Reading the release on GitHub…");

    rerender(
      <InstallStatus
        install={{ ...base, busy: false, lastLookAt: T0 + 23 * MIN }}
        now={T0 + 23 * MIN}
        target="r1"
        onCheck={vi.fn()}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("still not there");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(false);
  });

  it("gives the button back after a minute even if the office never answers", () => {
    vi.useFakeTimers();
    try {
      show(install({ status: "missing" }), { target: "r1" });
      fireEvent.click(screen.getByRole("button", { name: "Check again" }));
      act(() => {
        vi.advanceTimersByTime(61_000);
      });
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("cannot press when the window cannot send presses", () => {
    show(install({ status: "missing" }), { canPress: false });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Check again" }).disabled).toBe(true);
  });
});
