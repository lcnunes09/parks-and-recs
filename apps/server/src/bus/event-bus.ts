export type Listener<M> = (message: M) => void;

/**
 * Publish/subscribe between parts of the office (recording, projection, live windows) so none of
 * them calls the others directly. One process needs only an in-memory bus today; a separate worker
 * later would only need a new adapter behind this interface (Open/Closed).
 */
export interface EventBus<M> {
  publish(message: M): void;
  /** Returns a function that unsubscribes. */
  subscribe(listener: Listener<M>): () => void;
}
