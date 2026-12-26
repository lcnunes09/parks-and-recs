import { spawn, type ChildProcess } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";

/**
 * How long to wait for the office to show its first state after a page opens or reloads. With software graphics (CI)
 * the first 3D frame freezes the page for several seconds, longer than expect's 5 s default, so a wait for the
 * summary line or the rows needs this room. It is a ceiling, not a delay: the check passes as soon as it is true.
 */
export const SLOW = 45_000;

const REPO = new URL("../../../", import.meta.url).pathname;

/** A real office for the browser test: its own home folder, port and key, started and stopped on demand. */
export class TestOffice {
  readonly home = mkdtempSync(join(tmpdir(), "office-e2e-"));
  readonly port = 4300 + Math.floor(Math.random() * 600);
  private process: ChildProcess | undefined;
  /** A limit on extra teammates for this office (none by default, as in a real install). */
  private readonly maxExtras: number | undefined;

  /**
   * `answers: true` switches on answering approvals from the office (OFFICE_ANSWERS=on in office.env), as the owner
   * would. Off by default, as in a real install.
   */
  constructor(
    options: {
      readonly answers?: boolean;
      readonly maxExtras?: number;
      /** More lines for office.env, such as `LOCAL_LLM_URL=...` (never a secret in a test). */
      readonly settings?: readonly string[];
    } = {},
  ) {
    this.maxExtras = options.maxExtras;
    if (options.answers === true || options.settings !== undefined) {
      const key = randomBytes(32).toString("base64url");
      const lines = [`OFFICE_TOKEN=${key}`, ...(options.answers === true ? ["OFFICE_ANSWERS=on"] : [])];
      writeFileSync(join(this.home, "office.env"), [...lines, ...(options.settings ?? []), ""].join("\n"), {
        mode: 0o600,
      });
    }
  }

  get key(): string {
    const match = /OFFICE_TOKEN=(\S+)/.exec(readFileSync(join(this.home, "office.env"), "utf8"));
    if (!match?.[1]) throw new Error("The test office has no key yet.");
    return match[1];
  }

  get address(): string {
    return `http://localhost:${String(this.port)}/`;
  }

  async start(): Promise<void> {
    this.process = spawn(process.execPath, ["apps/server/src/main.ts"], {
      cwd: REPO,
      env: {
        ...process.env,
        OFFICE_HOME: this.home,
        OFFICE_PORT: String(this.port),
        // The same day on every run: office life starts at 10:00 (never the lunch rush) from a fixed seed, so the
        // design screenshots and life tests do not depend on when or where they run.
        OFFICE_LIFE_TIME: "10:00",
        OFFICE_LIFE_SEED: "e2e-1",
        ...(this.maxExtras !== undefined ? { OFFICE_MAX_EXTRAS: String(this.maxExtras) } : {}),
      },
      stdio: "ignore",
    });
    for (let i = 0; i < 100; i += 1) {
      try {
        const response = await fetch(`http://127.0.0.1:${String(this.port)}/health`);
        if (response.ok) return;
      } catch {
        // Not listening yet.
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("The test office did not start.");
  }

  async stop(): Promise<void> {
    const child = this.process;
    this.process = undefined;
    if (!child || child.exitCode !== null) return;
    await new Promise((resolve) => {
      child.once("exit", resolve);
      child.kill("SIGTERM");
    });
  }

  /** Sends a note the way the Claude Code reporter does. */
  async post(type: string, agentId: string, extra: Record<string, string> = {}): Promise<void> {
    const response = await fetch(`http://127.0.0.1:${String(this.port)}/events`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.key}` },
      body: JSON.stringify({
        eventId: randomUUID(),
        agentId,
        sessionId: `session-${agentId}`,
        project: "parks-and-recs",
        type,
        occurredAt: new Date().toISOString(),
        source: "claude_code_hook",
        ...extra,
      }),
    });
    if (response.status !== 202) throw new Error(`The office refused the note: ${String(response.status)}`);
  }

  private url(path: string): string {
    return `http://127.0.0.1:${String(this.port)}${path}`;
  }

  /** Asks the office for your OK the way the waiting approval hook does, and returns the question's id. */
  async ask(agentId: string, tool: string, preview: string): Promise<string> {
    const response = await fetch(this.url("/questions"), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.key}` },
      body: JSON.stringify({ agentId, sessionId: `session-${agentId}`, tool, preview }),
    });
    if (response.status !== 201)
      throw new Error(`The office refused the question: ${String(response.status)}`);
    return ((await response.json()) as { id: string }).id;
  }

  /** Waits for your answer the way the hook does: "allow", "deny", or "open" when nobody answered in time. */
  async answerOf(id: string): Promise<string> {
    const response = await fetch(this.url(`/questions/${id}/answer`), {
      headers: { authorization: `Bearer ${this.key}` },
    });
    if (response.status === 204) return "open";
    if (response.status !== 200)
      throw new Error(`The office has no such question: ${String(response.status)}`);
    return ((await response.json()) as { behavior: string }).behavior;
  }

  async remove(): Promise<void> {
    await this.stop();
    rmSync(this.home, { recursive: true, force: true });
  }
}

/**
 * Opens your own card the way you do: Board, the Teammates view, then the You row. The card stays open when you go
 * back to the Office tab, so a test can still click the room with it showing.
 */
export async function openYouCard(page: Page, backToOffice = true): Promise<void> {
  await page.getByRole("tab", { name: "Board", exact: true }).click();
  await page.getByRole("button", { name: "Teammates", exact: true }).click();
  await page.getByRole("button", { name: /^You/ }).click();
  if (backToOffice) await page.getByRole("tab", { name: "Office", exact: true }).click();
}
