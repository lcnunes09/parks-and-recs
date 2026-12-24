import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { named, row } from "../test-support/rows.ts";
import { AgentCard } from "./AgentCard.tsx";
import { CardFrame } from "./CardFrame.tsx";

const NOW = Date.UTC(2026, 11, 4, 17, 30);

/** jsdom does no layout, so a scroller's sizes are set by hand to say "taller than the card". */
function sizeBody(body: HTMLElement, scrollHeight: number, clientHeight: number) {
  Object.defineProperty(body, "scrollHeight", { configurable: true, value: scrollHeight });
  Object.defineProperty(body, "clientHeight", { configurable: true, value: clientHeight });
}

function frame(resetKey = "a", onClose = vi.fn()) {
  return (
    <CardFrame
      className="agent-card"
      titleId="t"
      portrait={<span>face</span>}
      title="Nyx"
      role="Generalist"
      status={<span>Has an answer</span>}
      closeLabel="Close teammate card"
      resetKey={resetKey}
      onClose={onClose}
      footer={<button type="button">Hire</button>}
    >
      <p>long content</p>
    </CardFrame>
  );
}

describe("CardFrame", () => {
  it("keeps the header outside the scrolling body, with name, role, status and close in it", () => {
    render(frame());
    const header = document.querySelector(".card-head") as HTMLElement;
    const body = document.querySelector(".card-body") as HTMLElement;
    expect(header.contains(screen.getByRole("heading", { name: "Nyx" }))).toBe(true);
    expect(header.textContent).toContain("Generalist");
    expect(header.textContent).toContain("Has an answer");
    expect(header.contains(screen.getByRole("button", { name: "Close teammate card" }))).toBe(true);
    expect(header.contains(body)).toBe(false);
    expect(body.textContent).toContain("long content");
  });

  it("pins an optional footer below the body, outside the scroller", () => {
    render(frame());
    const body = document.querySelector(".card-body") as HTMLElement;
    const hire = screen.getByRole("button", { name: "Hire" });
    expect(body.contains(hire)).toBe(false);
    expect(hire.closest(".card-foot")).not.toBeNull();
  });

  it("shows the fade only while more is below, and the header line once scrolled", () => {
    render(frame());
    const body = document.querySelector(".card-body") as HTMLElement;
    const dialog = screen.getByRole("dialog");
    sizeBody(body, 600, 300);
    act(() => {
      fireEvent.scroll(body);
    });
    expect(dialog.querySelector(".card-fade")).not.toBeNull();
    expect(dialog.querySelector(".card-head.scrolled")).toBeNull();

    body.scrollTop = 100;
    act(() => {
      fireEvent.scroll(body);
    });
    expect(dialog.querySelector(".card-head.scrolled")).not.toBeNull();

    body.scrollTop = 300;
    act(() => {
      fireEvent.scroll(body);
    });
    expect(dialog.querySelector(".card-fade")).toBeNull();
  });

  it("shows no fade when everything fits", () => {
    render(frame());
    const body = document.querySelector(".card-body") as HTMLElement;
    sizeBody(body, 200, 300);
    act(() => {
      fireEvent.scroll(body);
    });
    expect(document.querySelector(".card-fade")).toBeNull();
  });

  it("returns the body to the top when another teammate is opened", () => {
    const { rerender } = render(frame("a"));
    const body = document.querySelector(".card-body") as HTMLElement;
    body.scrollTop = 150;
    rerender(frame("b"));
    expect(body.scrollTop).toBe(0);
  });

  it("makes the body reachable by keyboard only when it can scroll", () => {
    render(frame());
    const body = document.querySelector(".card-body") as HTMLElement;
    sizeBody(body, 600, 300);
    act(() => {
      fireEvent.scroll(body);
    });
    expect(body.getAttribute("tabindex")).toBe("0");
    expect(body.getAttribute("aria-labelledby")).toBe("t");
  });

  it("closes on a swipe down from the header and ignores a short drag", () => {
    const onClose = vi.fn();
    render(frame("a", onClose));
    const header = document.querySelector(".card-head") as HTMLElement;
    fireEvent.touchStart(header, { touches: [{ clientY: 100 }] });
    fireEvent.touchEnd(header, { changedTouches: [{ clientY: 120 }] });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.touchStart(header, { touches: [{ clientY: 100 }] });
    fireEvent.touchEnd(header, { changedTouches: [{ clientY: 190 }] });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("AgentCard on the frame", () => {
  it("shows portrait, personal name, role and a status word in the pinned header", () => {
    const leo = named("builder", "Leo", "Builder", { state: "calling_tool", project: "website" });
    render(<AgentCard row={leo} now={NOW} onClose={() => undefined} />);
    const header = document.querySelector(".card-head") as HTMLElement;
    expect(header.querySelector("svg.avatar")).not.toBeNull();
    expect(header.querySelector(".card-role")?.textContent).toBeTruthy();
    expect(header.querySelector(".card-status .dot")).not.toBeNull();
    expect(header.querySelector(".card-status")?.textContent.trim().length).toBeGreaterThan(0);
    // The details are in the body, not the header.
    expect(document.querySelector(".card-body")?.textContent).toContain("Doing now");
  });

  it("names the close button clearly", () => {
    const leo = row("builder", "Builder", { state: "calling_tool" });
    render(<AgentCard row={leo} now={NOW} onClose={() => undefined} />);
    expect(screen.getByRole("button", { name: "Close teammate card" })).toBeTruthy();
  });

  it("says Extra · role in an extra teammate's header", () => {
    const extra = row("extra:ada", "Extra teammate", {
      state: "calling_tool",
      extra: { name: "Ada", desk: [], look: {}, skill: "builder" },
    });
    const ada = { ...extra, member: { ...extra.member, name: "Ada", kind: "extra" as const } };
    render(<AgentCard row={ada} now={NOW} onClose={() => undefined} />);
    expect(document.querySelector(".card-head .card-role")?.textContent).toBe("Extra · Builder");
  });
});

describe("CardFrame sections that arrive later", () => {
  it("shows the fade when a section is added to the body after it opened", async () => {
    const { rerender } = render(frame());
    const body = document.querySelector(".card-body") as HTMLElement;
    sizeBody(body, 200, 300);
    act(() => {
      fireEvent.scroll(body);
    });
    expect(document.querySelector(".card-fade")).toBeNull();
    // A new section grows the content; the card is told by the page, not by a scroll.
    sizeBody(body, 700, 300);
    rerender(
      <CardFrame
        className="agent-card"
        titleId="t"
        title="Nyx"
        closeLabel="Close teammate card"
        resetKey="a"
        onClose={() => undefined}
      >
        <p>long content</p>
        <p>a new section</p>
      </CardFrame>,
    );
    await waitFor(() => {
      expect(document.querySelector(".card-fade")).not.toBeNull();
    });
  });
});
