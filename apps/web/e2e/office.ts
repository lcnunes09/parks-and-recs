import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const REPO = new URL("../../../", import.meta.url).pathname;

/** A real office for the browser test: its own home folder, port and key, started and stopped on demand. */
export class TestOffice {
  readonly home = mkdtempSync(join(tmpdir(), "office-e2e-"));
  readonly port = 4300 + Math.floor(Math.random() * 600);
  private process: ChildProcess | undefined;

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
      env: { ...process.env, OFFICE_HOME: this.home, OFFICE_PORT: String(this.port) },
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

  async remove(): Promise<void> {
    await this.stop();
    rmSync(this.home, { recursive: true, force: true });
  }
}
