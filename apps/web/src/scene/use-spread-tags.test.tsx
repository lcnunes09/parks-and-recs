import { act, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useSpreadTags } from "./use-spread-tags.ts";

function Room() {
  const ref = useRef<HTMLElement>(null);
  useSpreadTags(ref);
  return (
    <section ref={ref} aria-label="room">
      <div className="tag" data-agent="a" />
      <div className="tag" data-agent="b" />
    </section>
  );
}

describe("useSpreadTags (polish-office-ux: name tags stay readable)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("nudges the lower of two overlapping tags down, and puts it back when they part", () => {
    let bTop = 105;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const top =
        this.dataset.agent === "b"
          ? bTop + (Number.parseFloat(this.style.translate.split(" ")[1] ?? "0") || 0)
          : 100;
      return {
        left: 0,
        top,
        width: 100,
        height: 20,
        right: 100,
        bottom: top + 20,
        x: 0,
        y: top,
        toJSON: () => ({}),
      };
    });
    const { container } = render(<Room />);
    const tagB = container.querySelector<HTMLElement>('[data-agent="b"]');
    const tagA = container.querySelector<HTMLElement>('[data-agent="a"]');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(tagA?.style.translate).toBe("");
    expect(tagB?.style.translate).toBe("0px 17px");

    bTop = 400; // the agent walked away
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(tagB?.style.translate).toBe("");
  });

  it("stops checking when the room goes away", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
    const { unmount } = render(<Room />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
