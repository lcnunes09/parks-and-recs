import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";

const SHA256_LINE = /^([0-9a-fA-F]{64})\s/;

/** Reads the hash from a `sha256sum` line such as "<64 hex chars>  parks-and-recs-v1.0.0.tgz". */
export function parseChecksumFile(text: string): string {
  const match = SHA256_LINE.exec(`${text.trim()} `);
  if (!match?.[1]) throw new Error("The release checksum file is not in the expected format.");
  return match[1].toLowerCase();
}

export async function sha256File(path: string): Promise<string> {
  const hash = createHash("sha256");
  // The path is the release file the updater itself just downloaded into a temporary folder.
  // eslint-disable-next-line security/detect-non-literal-fs-filename
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest("hex");
}
