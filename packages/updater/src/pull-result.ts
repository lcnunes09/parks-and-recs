/**
 * Tells "your copy can only be brought up to date by combining different histories" from any other reason a
 * `git pull --ff-only` failed (automatic-updates, "Only a straightforward catch-up"). The first needs you and is
 * never retried; the second may be a passing problem (the network) and is retried a few times, then stopped.
 */
export function classifyPull(error: unknown): "cannot_fast_forward" | "failed" {
  const text =
    error instanceof Error ? `${error.message} ${(error as { stderr?: string }).stderr ?? ""}` : "";
  return /not possible to fast-forward|diverging branches|cannot fast-forward/i.test(text)
    ? "cannot_fast_forward"
    : "failed";
}
