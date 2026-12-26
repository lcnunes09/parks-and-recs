import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BOOTSTRAP_START, bootstrapSection } from "@parks-and-recs/core";

/*
 * Placing the permanent line (change `projects-fetch-rules-themselves`, decision 11): the cloud setup writes it into the
 * cloud computer's own instructions file between two marker comments, once. It adds nothing if the markers are there,
 * never rewrites other text, never blocks a session, and the line holds no address or key.
 * Not verified yet: that a cloud thread loads this file (task 1.0). Until it is, the pasted line stays the fallback.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   The path is inside the cloud computer's own home folder, never outside input. */

export type PlaceOutcome = "placed" | "already there" | "not placed";

export function placeLine(home: string): PlaceOutcome {
  try {
    const folder = join(home, ".claude");
    const file = join(folder, "CLAUDE.md");
    mkdirSync(folder, { recursive: true });
    const existing = existsSync(file) ? readFileSync(file, "utf8") : undefined;
    if (existing?.includes(BOOTSTRAP_START) === true) return "already there";
    const section = `${bootstrapSection()}\n`;
    if (existing === undefined) writeFileSync(file, section);
    else appendFileSync(file, `${existing === "" || existing.endsWith("\n") ? "" : "\n"}\n${section}`);
    return "placed";
  } catch {
    return "not placed";
  }
}
