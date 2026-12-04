import { describe, expect, it, vi } from "vitest";
import { InProcessEventBus } from "./in-process-event-bus.ts";

describe("InProcessEventBus", () => {
  it("delivers each message to every subscriber, in order", () => {
    const bus = new InProcessEventBus<string>();
    const a: string[] = [];
    const b: string[] = [];
    bus.subscribe((m) => a.push(m));
    bus.subscribe((m) => b.push(m));

    bus.publish("one");
    bus.publish("two");

    expect(a).toEqual(["one", "two"]);
    expect(b).toEqual(["one", "two"]);
  });

  it("stops delivering after unsubscribe", () => {
    const bus = new InProcessEventBus<string>();
    const listener = vi.fn();
    const unsubscribe = bus.subscribe(listener);

    unsubscribe();
    bus.publish("ignored");

    expect(listener).not.toHaveBeenCalled();
  });

  it("still delivers to the others when one subscriber fails, then reports the failure", () => {
    const bus = new InProcessEventBus<string>();
    const healthy = vi.fn();
    bus.subscribe(() => {
      throw new Error("window crashed");
    });
    bus.subscribe(healthy);

    expect(() => {
      bus.publish("hello");
    }).toThrow(AggregateError);
    expect(healthy).toHaveBeenCalledWith("hello");
  });
});
