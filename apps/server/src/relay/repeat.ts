/**
 * Runs `step` again and again until stopped, waiting as long as each run says (in milliseconds). Shared by the
 * relay collector and forwarder so both stop the same way.
 */
export function repeat(step: () => Promise<number>, firstWaitMs = 0): { stop(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const loop = async () => {
    const wait = await step();
    if (!stopped) timer = setTimeout(() => void loop(), wait);
  };
  timer = setTimeout(() => void loop(), firstWaitMs);
  return {
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
    },
  };
}
