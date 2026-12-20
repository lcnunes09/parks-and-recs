import { screenWords, type ScreenView } from "@parks-and-recs/core";

/**
 * The counter and wall screen as text, for a screen reader (the 3D picture is a canvas): one polite status line
 * built from the very same view the screen draws, hidden from the eye. It changes only when the screen does.
 */
export function QueueStatus({ count, screen }: { readonly count: number; readonly screen: ScreenView }) {
  return (
    <p className="sr-only" role="status">
      {screenWords(count, screen)}
    </p>
  );
}
