import { parseOfficeToken } from "@parks-and-recs/core";
import type { OfficeConfig } from "./config.ts";

/**
 * The private link for the office window. The key goes after "#": browsers keep that part to themselves,
 * so it never reaches the server's logs. The page moves it into the browser and clears the address bar.
 * `read` is passed in so tests need no real files.
 */
export function privateLink(config: OfficeConfig, read: (path: string) => string): string {
  let text: string;
  try {
    text = read(config.tokenPath);
  } catch {
    throw new Error("The office has no key yet. Start it once with `npm run office:start`, then try again.");
  }
  const key = parseOfficeToken(text);
  if (key === undefined) throw new Error(`The office's key file (${config.tokenPath}) has no valid key.`);
  return `http://localhost:${String(config.port)}/#key=${key}`;
}
