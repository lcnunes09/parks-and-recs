import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SplitHandle } from "./SplitHandle.tsx";

afterEach(() => {
  vi.useRealTimers();
});

const show = (extra: Partial<Parameters<typeof SplitHandle>[0]> = {}) => {
  const onMove = vi.fn();
  const onReset = vi.fn();
  const { unmount } = render(
    <SplitHandle
      threads={300}
      min={110}
      max={400}
      share={0.6}
      shareMin={0.25}
      shareMax={0.76}
      lower="Chat"
      onMove={onMove}
      onReset={onReset}
      {...extra}
    />,
  );
  return {
    handle: screen.getByRole("separator", { name: "Resize Threads and Chat" }),
    onMove,
    onReset,
    unmount,
  };
};

const press = (handle: HTMLElement, y: number, extra: Record<string, unknown> = {}) =>
  fireEvent.pointerDown(handle, { clientY: y, pointerId: 1, pointerType: "mouse", button: 0, ...extra });
const move = (handle: HTMLElement, y: number) =>
  fireEvent.pointerMove(handle, { clientY: y, pointerId: 1, pointerType: "mouse" });

describe("SplitHandle: what it says to a screen reader", () => {
  it("is a focusable horizontal separator named 'Resize Threads and Chat', its value in percent", () => {
    const { handle } = show();
    expect(handle.getAttribute("aria-orientation")).toBe("horizontal");
    expect(handle.getAttribute("tabindex")).toBe("0");
    expect(handle.getAttribute("aria-valuemin")).toBe("25");
    expect(handle.getAttribute("aria-valuemax")).toBe("76");
    expect(handle.getAttribute("aria-valuenow")).toBe("60");
    expect(handle.getAttribute("aria-valuetext")).toBe("Threads 60%, Chat 40%");
  });

  it("announces the range this window allows, not a fixed one", () => {
    const { handle } = show({ shareMin: 0.18, shareMax: 0.82 });
    expect(handle.getAttribute("aria-valuemin")).toBe("18");
    expect(handle.getAttribute("aria-valuemax")).toBe("82");
  });

  it("reads the share it really has, rounded", () => {
    const { handle } = show({ share: 0.7449 });
    expect(handle.getAttribute("aria-valuenow")).toBe("74");
  });

  it("writes the readout as text, so the state is never colour alone", () => {
    const { handle } = show();
    expect(handle.textContent).toBe("Threads 60% · Chat 40%");
  });

  it("names the part that is at its smallest", () => {
    const { handle } = show({ limit: "lower" });
    expect(handle.textContent).toBe("Chat is at its smallest");
    expect(handle.className).toContain("floor");
  });

  it("names Free when Free is the open part", () => {
    const { handle } = show({ lower: "Free", limit: "lower", share: 0.7 });
    expect(handle.textContent).toBe("Free is at its smallest");
    expect(handle.getAttribute("aria-valuetext")).toBe("Free is at its smallest");
  });

  it("says Threads is at its smallest at the other limit", () => {
    expect(show({ limit: "threads", share: 0.3 }).handle.textContent).toBe("Threads is at its smallest");
  });
});

describe("SplitHandle: the keyboard", () => {
  it("moves 16 pixels with Up and Down", () => {
    const { handle, onMove } = show();
    fireEvent.keyDown(handle, { key: "ArrowDown" });
    expect(onMove).toHaveBeenLastCalledWith(316, true);
    fireEvent.keyDown(handle, { key: "ArrowUp" });
    expect(onMove).toHaveBeenLastCalledWith(284, true);
  });

  it("moves 64 pixels with Shift", () => {
    const { handle, onMove } = show();
    fireEvent.keyDown(handle, { key: "ArrowDown", shiftKey: true });
    expect(onMove).toHaveBeenLastCalledWith(364, true);
    fireEvent.keyDown(handle, { key: "ArrowUp", shiftKey: true });
    expect(onMove).toHaveBeenLastCalledWith(236, true);
  });

  it("never asks for more than the limits", () => {
    const { handle, onMove, unmount } = show({ threads: 395 });
    fireEvent.keyDown(handle, { key: "ArrowDown", shiftKey: true });
    expect(onMove).toHaveBeenLastCalledWith(400, true);
    unmount();
    const small = show({ threads: 120 });
    fireEvent.keyDown(small.handle, { key: "ArrowUp", shiftKey: true });
    expect(small.onMove).toHaveBeenLastCalledWith(110, true);
  });

  it("jumps to the smallest Threads with Home and the largest with End", () => {
    const { handle, onMove } = show();
    fireEvent.keyDown(handle, { key: "Home" });
    expect(onMove).toHaveBeenLastCalledWith(110, true);
    fireEvent.keyDown(handle, { key: "End" });
    expect(onMove).toHaveBeenLastCalledWith(400, true);
  });

  it("resets with Enter", () => {
    const { handle, onReset } = show();
    fireEvent.keyDown(handle, { key: "Enter" });
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("leaves other keys alone", () => {
    const { handle, onMove, onReset } = show();
    fireEvent.keyDown(handle, { key: "Tab" });
    fireEvent.keyDown(handle, { key: "a" });
    expect(onMove).not.toHaveBeenCalled();
    expect(onReset).not.toHaveBeenCalled();
  });
});

describe("SplitHandle: dragging", () => {
  it("moves the boundary as far as the pointer moves", () => {
    const { handle, onMove } = show();
    press(handle, 100);
    move(handle, 140);
    expect(onMove).toHaveBeenLastCalledWith(340, false);
    move(handle, 70);
    expect(onMove).toHaveBeenLastCalledWith(270, false);
  });

  it("stops at the limits however far the pointer goes", () => {
    const { handle, onMove } = show();
    press(handle, 100);
    move(handle, 900);
    expect(onMove).toHaveBeenLastCalledWith(400, false);
    move(handle, -900);
    expect(onMove).toHaveBeenLastCalledWith(110, false);
  });

  it("shows the readout while dragging and drops it afterwards", () => {
    const { handle } = show();
    press(handle, 100);
    expect(handle.className).toContain("drag");
    fireEvent.pointerUp(handle, { pointerId: 1, pointerType: "mouse" });
    expect(handle.className).not.toContain("drag");
  });

  it("does nothing on a move without a press", () => {
    const { handle, onMove } = show();
    move(handle, 140);
    expect(onMove).not.toHaveBeenCalled();
  });

  it("puts the boundary back where it was when Escape is pressed mid-drag", () => {
    const { handle, onMove } = show();
    press(handle, 100);
    move(handle, 160);
    fireEvent.keyDown(document, { key: "Escape" });
    // Not final: an abandoned drag is never saved.
    expect(onMove).toHaveBeenLastCalledWith(300, false);
    expect(onMove).not.toHaveBeenCalledWith(expect.anything(), true);
    expect(handle.className).not.toContain("drag");
    onMove.mockClear();
    move(handle, 200);
    expect(onMove).not.toHaveBeenCalled();
  });

  it("says the move is final only when the pointer lets go, and only if it moved", () => {
    const { handle, onMove } = show();
    press(handle, 100);
    move(handle, 140);
    expect(onMove).toHaveBeenLastCalledWith(340, false);
    fireEvent.pointerUp(handle, { clientY: 140, pointerId: 1, pointerType: "mouse" });
    expect(onMove).toHaveBeenLastCalledWith(340, true);
    onMove.mockClear();
    press(handle, 100);
    fireEvent.pointerUp(handle, { clientY: 100, pointerId: 1, pointerType: "mouse" });
    expect(onMove).not.toHaveBeenCalled();
  });

  it("works the same for touch and pen", () => {
    for (const pointerType of ["touch", "pen"]) {
      const { handle, onMove, unmount } = show();
      fireEvent.pointerDown(handle, { clientY: 10, pointerId: 2, pointerType, button: 0 });
      fireEvent.pointerMove(handle, { clientY: 30, pointerId: 2, pointerType });
      expect(onMove).toHaveBeenLastCalledWith(320, false);
      fireEvent.pointerCancel(handle, { pointerId: 2, pointerType });
      expect(handle.className).not.toContain("drag");
      unmount();
    }
  });

  it("ignores a press with a secondary mouse button", () => {
    const { handle, onMove } = show();
    press(handle, 100, { button: 2 });
    move(handle, 150);
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe("SplitHandle: reset", () => {
  it("resets on double-click", () => {
    const { handle, onReset } = show();
    fireEvent.doubleClick(handle);
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("resets on a double-tap of a finger", () => {
    vi.useFakeTimers();
    const { handle, onReset } = show();
    const tap = () => {
      fireEvent.pointerDown(handle, { clientY: 10, pointerId: 3, pointerType: "touch", button: 0 });
      fireEvent.pointerUp(handle, { clientY: 10, pointerId: 3, pointerType: "touch" });
    };
    tap();
    act(() => {
      vi.advanceTimersByTime(200);
    });
    tap();
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("does not reset on two taps that are far apart in time", () => {
    vi.useFakeTimers();
    const { handle, onReset } = show();
    const tap = () => {
      fireEvent.pointerDown(handle, { clientY: 10, pointerId: 3, pointerType: "touch", button: 0 });
      fireEvent.pointerUp(handle, { clientY: 10, pointerId: 3, pointerType: "touch" });
    };
    tap();
    act(() => {
      vi.advanceTimersByTime(900);
    });
    tap();
    expect(onReset).not.toHaveBeenCalled();
  });

  it("does not take a drag followed by a tap for a double-tap", () => {
    vi.useFakeTimers();
    const { handle, onReset } = show();
    fireEvent.pointerDown(handle, { clientY: 10, pointerId: 3, pointerType: "touch", button: 0 });
    fireEvent.pointerMove(handle, { clientY: 80, pointerId: 3, pointerType: "touch" });
    fireEvent.pointerUp(handle, { clientY: 80, pointerId: 3, pointerType: "touch" });
    fireEvent.pointerDown(handle, { clientY: 80, pointerId: 3, pointerType: "touch", button: 0 });
    fireEvent.pointerUp(handle, { clientY: 80, pointerId: 3, pointerType: "touch" });
    expect(onReset).not.toHaveBeenCalled();
  });
});
