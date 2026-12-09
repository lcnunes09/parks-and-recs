import { execFile, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, hostname, platform, userInfo } from "node:os";
import { dirname } from "node:path";
import { Prompter } from "./prompter.ts";
import type { SetupSystem } from "./setup-system.ts";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths are built from your home folder, the project folder and fixed names in the setup steps. */

const KEY_BYTES = 32;

function isWsl(): boolean {
  if (process.env.WSL_DISTRO_NAME !== undefined) return true;
  try {
    return /microsoft/i.test(readFileSync("/proc/version", "utf8"));
  } catch {
    return false;
  }
}

/** Runs a program with an argument list, never through a shell, so nothing typed can become a command. */
function runProgram(
  command: string,
  args: readonly string[],
  options: { readonly interactive?: boolean; readonly cwd?: string; readonly input?: string } = {},
): Promise<{ code: number; output: string }> {
  if (options.interactive === true) {
    return new Promise((resolve) => {
      const child = spawn(command, [...args], { stdio: "inherit", cwd: options.cwd });
      child.on("error", () => {
        resolve({ code: 127, output: "" });
      });
      child.on("close", (code) => {
        resolve({ code: code ?? 1, output: "" });
      });
    });
  }
  return new Promise((resolve) => {
    const child = execFile(command, [...args], { cwd: options.cwd }, (error, stdout, stderr) => {
      const code = error === null ? 0 : typeof error.code === "number" ? error.code : 127;
      resolve({ code, output: `${stdout}${stderr}` });
    });
    // A key goes in on standard input, never as an argument, so it can't show in `ps` or a log.
    child.stdin?.end(options.input ?? "");
  });
}

/** The real computer, for `npm run office:setup`. Its logic is in the steps, which are tested with a fake. */
export function realSetupSystem(repoDir: string, officeHome: string): SetupSystem {
  const prompter = new Prompter(process.stdin, process.stdout);
  return {
    platform: platform(),
    isWsl: isWsl(),
    homeDir: homedir(),
    hostname: hostname(),
    shell: process.env.SHELL ?? "",
    uid: userInfo().uid,
    user: userInfo().username,
    nodePath: process.execPath,
    repoDir,
    officeHome,
    exists: (path) => existsSync(path),
    readFile: (path) => (existsSync(path) ? readFileSync(path, "utf8") : undefined),
    writeFile: (path, text, mode) => {
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
      writeFileSync(path, text, mode === undefined ? undefined : { mode });
      if (mode !== undefined) chmodSync(path, mode); // do not depend on your umask
    },
    removeFile: (path) => {
      rmSync(path, { force: true });
    },
    modeOf: (path) => (existsSync(path) ? statSync(path).mode & 0o777 : undefined),
    chmod: (path, mode) => {
      chmodSync(path, mode);
    },
    run: runProgram,
    show: (text) => {
      console.log(text);
    },
    ask: (question) => prompter.ask(question),
    askHidden: (question) => prompter.ask(question, { hidden: true }),
    request: async (method, url, options) => {
      const response = await fetch(url, {
        method,
        headers: {
          ...(options?.key === undefined ? {} : { authorization: `Bearer ${options.key}` }),
          ...(options?.body === undefined ? {} : { "content-type": "application/json" }),
        },
        ...(options?.body === undefined ? {} : { body: options.body }),
        signal: AbortSignal.timeout(10_000),
      });
      return { status: response.status, text: await response.text() };
    },
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    randomId: () => randomBytes(16).toString("hex"),
    randomKey: () => randomBytes(KEY_BYTES).toString("base64url"),
  };
}
