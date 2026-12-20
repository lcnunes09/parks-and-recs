import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { readFirstMessage } from "./first-message.ts";
import type { ReporterDeps } from "./reporter.ts";

/* eslint-disable security/detect-non-literal-fs-filename --
   Markers live in the reporter's own folder and are named by a session id checked to be plain letters and digits. */

/**
 * The real session-log reader for a cloud reporter (find-thread-role-reliably): the first message comes from the log
 * the hook's payload names, and a small marker file per session remembers that the look is done.
 */
export function realSessionLog(
  folder: string,
  home: string = homedir(),
): NonNullable<ReporterDeps["sessionLog"]> {
  const markers = join(folder, "role-read");
  return {
    firstMessage: (payload) =>
      readFirstMessage(
        typeof payload === "object" && payload !== null && "transcript_path" in payload
          ? payload.transcript_path
          : undefined,
        home,
      ),
    isRead: (sessionId) => existsSync(join(markers, sessionId)),
    markRead: (sessionId) => {
      mkdirSync(markers, { recursive: true });
      writeFileSync(join(markers, sessionId), "");
    },
  };
}
