/* eslint-disable security/detect-non-literal-fs-filename -- paths are inside the owner's own office folder */
import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { MakeWhat } from "./office-code-card.ts";

/** "Ask me before a computer joins", kept in the office's folder. On unless you turned it off. */
export class ApprovalFile {
  private readonly path: string;

  constructor(officeHome: string) {
    this.path = join(officeHome, "join-approval.json");
  }

  isOn(): boolean {
    try {
      const value = JSON.parse(readFileSync(this.path, "utf8")) as { on?: unknown };
      return value.on !== false; // anything unreadable or unexpected keeps approval on (fail closed)
    } catch {
      return true;
    }
  }

  set(on: boolean): void {
    mkdirSync(join(this.path, ".."), { recursive: true, mode: 0o700 });
    writeFileSync(this.path, JSON.stringify({ on }), { mode: 0o600 });
  }
}

const ASK_IN_TERMINAL = (what: MakeWhat): string =>
  `Run this in your project folder: npm run office:code -- ${what}`;

/**
 * Runs `npm run office:code` in the project's folder (the running office lives in a release folder, so it reads where
 * the project is from `clone-path.json`). Cloudflare's tool must be signed in; when it is not, or the folder is
 * unknown, the answer is the command to run in a terminal. Nothing the command printed is passed on.
 */
export function runOfficeCodeCommand(
  officeHome: string,
): (what: MakeWhat) => Promise<{ readonly ok: true } | { readonly ok: false; readonly why: string }> {
  return (what) => {
    let folder: string | undefined;
    try {
      const value = JSON.parse(readFileSync(join(officeHome, "clone-path.json"), "utf8")) as {
        path?: unknown;
      };
      folder = typeof value.path === "string" ? value.path : undefined;
    } catch {
      folder = undefined;
    }
    if (folder === undefined) return Promise.resolve({ ok: false, why: ASK_IN_TERMINAL(what) });
    return new Promise((resolve) => {
      execFile(
        "npx",
        ["-y", "npm@12.2.3", "run", "office:code", "--", what],
        { cwd: folder, timeout: 120_000 },
        (error) => {
          resolve(error === null ? { ok: true } : { ok: false, why: ASK_IN_TERMINAL(what) });
        },
      );
    });
  };
}
