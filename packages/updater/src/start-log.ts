/** Small pure helpers for showing only what the office wrote since it was restarted. */

const two = (n: number): string => String(n).padStart(2, "0");

/** A time in the form `journalctl --since` reads, in the computer's own time zone. */
export function journalSince(at: Date): string {
  return (
    `${String(at.getFullYear())}-${two(at.getMonth() + 1)}-${two(at.getDate())} ` +
    `${two(at.getHours())}:${two(at.getMinutes())}:${two(at.getSeconds())}`
  );
}

/** The non-empty lines of `text` after its first `offset` bytes; the whole text when the file got shorter. */
export function linesSince(text: string, offset: number): string[] {
  const bytes = Buffer.from(text, "utf8");
  const fresh = offset <= bytes.length ? bytes.subarray(offset).toString("utf8") : text;
  return fresh.split(/\r?\n/).filter((line) => line.trim() !== "");
}
