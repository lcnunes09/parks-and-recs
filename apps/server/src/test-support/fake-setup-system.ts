import type { SetupSystem } from "../setup/setup-system.ts";

export interface FakeOptions {
  readonly platform?: string;
  readonly isWsl?: boolean;
  readonly shell?: string;
  readonly hostname?: string;
  /** Files that already exist, with their text. */
  readonly files?: Record<string, string>;
  /** Answers to visible questions, in order. */
  readonly answers?: string[];
  /** Answers to hidden questions, in order. */
  readonly hidden?: string[];
  /** What each command returns, by "command arg1 arg2" prefix. Unknown commands return code 0. */
  readonly commands?: Record<string, { code: number; output?: string }>;
  /**
   * How the relay answers each request, called with "METHOD url" and the key and body sent. Unknown requests fail
   * as if the relay could not be reached.
   */
  readonly relay?: (
    request: string,
    sent: { key: string | undefined; body: string | undefined },
  ) => { status: number; text?: string } | undefined;
}

/** A pretend computer: records files, modes, commands and everything shown, so tests can check all of it. */
export function fakeSystem(options: FakeOptions = {}) {
  const files = new Map<string, string>(Object.entries(options.files ?? {}));
  const modes = new Map<string, number>([...files.keys()].map((path) => [path, 0o600]));
  const commands: string[][] = [];
  /** What each command was given on its standard input, by position in `commands`. */
  const inputs: (string | undefined)[] = [];
  const shown: string[] = [];
  const questions: string[] = [];
  const answers = [...(options.answers ?? [])];
  const hidden = [...(options.hidden ?? [])];
  const results = new Map(Object.entries(options.commands ?? {}));
  /** Every request to the relay: "METHOD url", for tests that check what was (and was not) sent. */
  const requests: string[] = [];
  let slept = 0;

  const system: SetupSystem = {
    platform: options.platform ?? "linux",
    isWsl: options.isWsl ?? false,
    homeDir: "/home/me",
    hostname: options.hostname ?? "home-pc.local",
    shell: options.shell ?? "/bin/bash",
    uid: 1000,
    user: "me",
    nodePath: "/usr/bin/node",
    repoDir: "/home/me/dev/parks-and-recs",
    officeHome: "/home/me/.parks-and-recs",
    exists: (path) => files.has(path),
    readFile: (path) => files.get(path),
    writeFile: (path, text, mode) => {
      files.set(path, text);
      if (mode !== undefined || !modes.has(path)) modes.set(path, mode ?? 0o644);
    },
    removeFile: (path) => {
      files.delete(path);
    },
    modeOf: (path) => (files.has(path) ? modes.get(path) : undefined),
    chmod: (path, mode) => {
      modes.set(path, mode);
    },
    run: (command, args, runOptions) => {
      const line = [command, ...args];
      commands.push(line);
      inputs.push(runOptions?.input);
      const key = [...results.keys()].find((prefix) => line.join(" ").startsWith(prefix));
      const result = key === undefined ? undefined : results.get(key);
      return Promise.resolve({ code: result?.code ?? 0, output: result?.output ?? "" });
    },
    show: (text) => {
      shown.push(text);
    },
    ask: (question) => {
      questions.push(question);
      return Promise.resolve(answers.shift() ?? "");
    },
    askHidden: (question) => {
      questions.push(question);
      return Promise.resolve(hidden.shift() ?? "");
    },
    request: (method, url, sent) => {
      const line = `${method} ${url}`;
      requests.push(line);
      const answer = options.relay?.(line, { key: sent?.key, body: sent?.body });
      return answer === undefined
        ? Promise.reject(new Error("relay unreachable"))
        : Promise.resolve({ status: answer.status, text: answer.text ?? "" });
    },
    sleep: (ms) => {
      slept += ms;
      return Promise.resolve();
    },
    randomId: () => "f".repeat(32),
    randomKey: () => "k".repeat(43),
  };
  return { system, files, modes, commands, inputs, shown, questions, requests, slept: () => slept };
}
