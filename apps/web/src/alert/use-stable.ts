import { useRef } from "react";

/**
 * Hands back the same object for as long as its content is the same, so a drawing that depends on it is not built
 * again each time something unrelated changed (the thread panel is rebuilt often, the wall screen's text rarely).
 * Only for small plain data: it compares by JSON.
 */
export function useStable<T>(value: T): T {
  const kept = useRef<{ readonly key: string; readonly value: T } | undefined>(undefined);
  const key = JSON.stringify(value);
  if (kept.current?.key !== key) kept.current = { key, value };
  return kept.current.value;
}
