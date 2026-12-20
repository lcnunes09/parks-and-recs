import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROLE_TAGS } from "@parks-and-recs/core";

/** Who a cloud thread is, as its own notes said it: three plain facts and nothing it said. */
export interface RememberedSession {
  readonly sessionId: string;
  readonly project: string;
  /** The role the thread reported, one tag from the closed list. */
  readonly role?: string;
}

const PLAIN = /^[A-Za-z0-9._:-]{1,128}$/;
const FILE = "session.json";

/* eslint-disable security/detect-non-literal-fs-filename --
   The file lives in the reporter's own folder and has a fixed name. */

/**
 * The cloud reporter writes who the thread is each time it sends a note, so the commands a thread runs by hand (which
 * have no hook payload) can say which thread is asking. Only the session id, the project and the reported role are
 * kept. A cloud computer runs one thread, so one small file is enough; a new session starts over.
 */
export function realSessionMemory(folder: string) {
  const read = (): RememberedSession | undefined => {
    try {
      const raw = JSON.parse(readFileSync(join(folder, FILE), "utf8")) as Record<string, unknown>;
      const { sessionId, project, role } = raw;
      if (typeof sessionId !== "string" || !PLAIN.test(sessionId)) return undefined;
      if (typeof project !== "string" || !PLAIN.test(project)) return undefined;
      const known = typeof role === "string" && ROLE_TAGS.has(role) ? role : undefined;
      return { sessionId, project, ...(known === undefined ? {} : { role: known }) };
    } catch {
      return undefined;
    }
  };
  return {
    read,
    remember(session: RememberedSession): void {
      try {
        const before = read();
        const role = session.role ?? (before?.sessionId === session.sessionId ? before.role : undefined);
        mkdirSync(folder, { recursive: true });
        writeFileSync(
          join(folder, FILE),
          JSON.stringify({
            sessionId: session.sessionId,
            project: session.project,
            ...(role === undefined ? {} : { role }),
          }),
        );
      } catch {
        // Never in the way: without the file the commands say the thread has not reported yet.
      }
    },
  };
}
