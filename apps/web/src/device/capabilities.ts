/** True when the browser can draw the 3D room. Any error means no, so the panels still work. */
export function canDraw3D(createCanvas: () => HTMLCanvasElement): boolean {
  try {
    const canvas = createCanvas();
    return (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) !== null;
  } catch {
    return false;
  }
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

/**
 * Tells `onChange` whether the system asks for less motion, now and whenever the setting changes.
 * Returns a function that stops listening.
 */
export function watchReducedMotion(
  matchMedia: ((query: string) => MediaQueryList) | undefined,
  onChange: (reduced: boolean) => void,
): () => void {
  if (matchMedia === undefined) {
    onChange(false);
    return () => undefined;
  }
  const query = matchMedia(REDUCED_MOTION);
  const listener = (event: MediaQueryListEvent) => {
    onChange(event.matches);
  };
  onChange(query.matches);
  query.addEventListener("change", listener);
  return () => {
    query.removeEventListener("change", listener);
  };
}
