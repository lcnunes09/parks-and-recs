import type { EventBus, Listener } from "./event-bus.ts";

export class InProcessEventBus<M> implements EventBus<M> {
  private readonly listeners = new Set<Listener<M>>();

  publish(message: M): void {
    const failures: unknown[] = [];
    // Copy first so a listener that unsubscribes during delivery cannot skip another.
    for (const listener of [...this.listeners]) {
      try {
        listener(message);
      } catch (error) {
        // One broken window must not stop the others from being updated.
        failures.push(error);
      }
    }
    if (failures.length > 0) throw new AggregateError(failures, "A bus subscriber failed.");
  }

  subscribe(listener: Listener<M>): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
