/**
 * Everything the setup does to the computer, behind one small interface (dependency inversion). The CLI passes
 * the real computer; tests pass a fake that records what would have happened, so no test touches your home
 * folder, the network or the service manager.
 */
export interface SetupSystem {
  readonly platform: string;
  /** True inside Ubuntu on Windows (WSL). */
  readonly isWsl: boolean;
  readonly homeDir: string;
  readonly hostname: string;
  /** Your login shell, such as /bin/zsh. */
  readonly shell: string;
  readonly uid: number;
  readonly user: string;
  /** Absolute path to the node running the setup: login items do not get your shell's PATH. */
  readonly nodePath: string;
  /** The project's folder (the clone that runs the setup). */
  readonly repoDir: string;
  /** The office's own folder, normally ~/.parks-and-recs. */
  readonly officeHome: string;

  exists(path: string): boolean;
  readFile(path: string): string | undefined;
  /** Writes the whole file, creating folders as needed. */
  writeFile(path: string, text: string, mode?: number): void;
  removeFile(path: string): void;
  /** File permission bits, such as 0o600, or undefined when the file is missing. */
  modeOf(path: string): number | undefined;
  chmod(path: string, mode: number): void;
  /**
   * Runs a program with an argument list (never a shell string, so nothing typed becomes a command). With
   * `interactive`, it shares this terminal so it can ask its own questions. With `input`, that text is written to
   * the program's standard input (how a key reaches a program without showing in any command line). Resolves to
   * the exit code and output.
   */
  run(
    command: string,
    args: readonly string[],
    options?: { readonly interactive?: boolean; readonly cwd?: string; readonly input?: string },
  ): Promise<{ readonly code: number; readonly output: string }>;
  show(text: string): void;
  ask(question: string): Promise<string>;
  /** Asks with the terminal's echo off: nothing you type or paste shows on screen. */
  askHidden(question: string): Promise<string>;
  /**
   * One request to the relay (the office code's address). `key` goes in the Authorization header only, never in the
   * address, so it is never logged. Rejects when the relay cannot be reached.
   */
  request(
    method: "GET" | "POST",
    url: string,
    options?: { readonly key?: string; readonly body?: string },
  ): Promise<{ readonly status: number; readonly text: string }>;
  /** Waits (a pause between asking the relay again). */
  sleep(ms: number): Promise<void>;
  /** A new random id: 32 hex characters. */
  randomId(): string;
  /** A new random key for this office (32 random bytes, base64url). */
  randomKey(): string;
}

export type StepStatus = "done" | "already" | "skipped" | "needs_you";

export interface StepResult {
  readonly name: string;
  readonly status: StepStatus;
  /** One short line of detail. Never holds a key. */
  readonly note?: string;
}

/** What steps share during one run. */
export interface SetupContext {
  readonly system: SetupSystem;
  /** Ask again for keys you skipped on an earlier run (--ask-skipped). */
  readonly askSkipped: boolean;
  /** Set by a step that changed office.env, so the office is restarted to read it. */
  settingsChanged: boolean;
}

/** One thing to set up. It checks first, and changes nothing when it is already done. */
export interface SetupStep {
  readonly name: string;
  run(context: SetupContext): Promise<readonly StepResult[]>;
}
