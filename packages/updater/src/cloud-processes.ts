/**
 * The two thin wrappers that start outside programs for the cloud half of `parks-update` (one-step-update):
 * wrangler and the reporter scripts. Like system-adapters.ts they only call out, so they are left out of the coverage
 * count; everything they feed is decided in tested code.
 *
 * Every program is started with an argument list and no shell. Their output is read, never printed: wrangler's can
 * name the Cloudflare account, and the publish script is the only place that handles the computer key.
 */
import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { saysSignedIn, parsePublished } from "./cloud-adapters.ts";
import { PlainReasonError, type RelayPort, type ReporterPort } from "./sync-cloud.ts";

const run = promisify(execFile);

export class Wrangler implements RelayPort {
  private readonly bin: string;
  private readonly cwd: string;

  constructor(root: string) {
    // The repository's own pinned wrangler, so nothing is downloaded and the version is the one that was tested.
    this.bin = join(root, "node_modules", ".bin", "wrangler");
    this.cwd = join(root, "apps", "relay");
  }

  async isSignedIn(): Promise<boolean> {
    try {
      const { stdout, stderr } = await run(this.bin, ["whoami"], { cwd: this.cwd, timeout: 60_000 });
      return saysSignedIn(`${stdout}\n${stderr}`);
    } catch {
      return false;
    }
  }

  async deploy(build: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const child = execFile(
        this.bin,
        ["deploy", "--var", `BUILD:${build}`],
        { cwd: this.cwd, timeout: 300_000 },
        (error) => {
          if (error) reject(new Error("wrangler deploy failed", { cause: error }));
          else resolve();
        },
      );
      // Nothing may wait for a typed answer; closing the input makes a prompt fail instead of hang.
      child.stdin?.end();
    });
  }
}

export class ScriptReporter implements ReporterPort {
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
  }

  async build(): Promise<string> {
    const script = join(this.root, "scripts", "build-reporter-bundle.mjs");
    return (await run("node", [script], { cwd: this.root })).stdout.trim();
  }

  async publish(): Promise<{ hash: string; line: string }> {
    const script = join(this.root, "scripts", "publish-reporter.mjs");
    let stdout: string;
    try {
      ({ stdout } = await run("node", [script, "--json"], { cwd: this.root }));
    } catch (error) {
      // The script writes one plain sentence to its error output when it stops on purpose; that is the reason.
      const stderr = (error as { stderr?: unknown }).stderr;
      const first = typeof stderr === "string" ? stderr.trim().split(/\r?\n/)[0] : undefined;
      if (first !== undefined && first !== "" && first.length <= 400) throw new PlainReasonError(first);
      throw error;
    }
    return parsePublished(stdout);
  }
}
