import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BOOTSTRAP_END, BOOTSTRAP_START, bootstrapSection } from "@parks-and-recs/core";

/*
 * Placing the permanent line (change `projects-fetch-rules-themselves`, decision 11): the cloud setup writes it into the
 * cloud computer's own instructions file between two marker comments, once, and again at every session start. It brings the text between well-formed markers up to date and adds nothing else,
 * never rewrites other text (a file with only one marker is left untouched and reported), never blocks a session, and the line holds no address or key.
 * Not verified yet: that a cloud thread loads this file (task 1.0). Until it is, the pasted line stays the fallback.
 */

/* eslint-disable security/detect-non-literal-fs-filename --
   The path is inside the cloud computer's own home folder, never outside input. */

export type PlaceOutcome = "placed" | "updated" | "already there" | "not placed";

export function placeLine(home: string): PlaceOutcome {
  try {
    const folder = join(home, ".claude");
    const file = join(folder, "CLAUDE.md");
    mkdirSync(folder, { recursive: true });
    const existing = existsSync(file) ? readFileSync(file, "utf8") : undefined;
    if (existing !== undefined) {
      const start = existing.indexOf(BOOTSTRAP_START);
      const end = existing.indexOf(BOOTSTRAP_END);
      if (start !== -1 && end > start) {
        // A well-formed pair: bring only what sits between the markers up to date, never a word outside them.
        const after = end + BOOTSTRAP_END.length;
        const section = bootstrapSection();
        if (existing.slice(start, after) === section) return "already there";
        writeFileSync(file, `${existing.slice(0, start)}${section}${existing.slice(after)}`);
        return "updated";
      }
      // One marker alone, or two in the wrong order, is someone's own editing: leave the file exactly as it is.
      if (start !== -1 || end !== -1) return "not placed";
    }
    const section = `${bootstrapSection()}\n`;
    if (existing === undefined) writeFileSync(file, section);
    else appendFileSync(file, `${existing === "" || existing.endsWith("\n") ? "" : "\n"}\n${section}`);
    return "placed";
  } catch {
    return "not placed";
  }
}
