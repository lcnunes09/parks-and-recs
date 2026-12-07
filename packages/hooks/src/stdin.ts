/** Tool inputs can be large (whole files). The reporter never needs them, so it stops reading past 5 MB. */
const MAX_STDIN_BYTES = 5 * 1024 * 1024;

/** Reads a hook's payload from stdin, refusing anything over 5 MB. */
export async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_STDIN_BYTES) throw new Error("payload too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}
