/**
 * The helper-file step of `parks-update` (shared-agent-library, local helpers): the helper files that sessions on
 * this computer use are written again from the agent library, with the version in each file. Like the other update
 * steps it only decides and talks; the office, the files and the links come in through small interfaces, so tests
 * use a fake library. It never throws: a problem here must not stop the cloud steps or the restart.
 */
/** One ready helper file, as the office renders and checks it (the office holds the rules; this step only writes). */
export interface HelperFile {
  readonly name: string;
  readonly text: string;
}

/** What the office answers: the files, and how many agents it left out because their words did not check. */
export interface HelperAnswer {
  readonly files: readonly HelperFile[];
  readonly skipped: number;
}

const SAFE_NAME = /^[a-z0-9][a-z0-9-]*\.md$/;
const MAX_FILE_BYTES = 16_384;

export interface HelperFiles {
  read(name: string): Promise<string | undefined>;
  write(name: string, text: string): Promise<void>;
}

export interface HelperLinks {
  /** Makes Claude Code's agents folder use the generated file where the owner is connected. */
  point(name: string): Promise<void>;
}

export interface HelperPorts {
  library: {
    /** Every helper file, or undefined when the office does not answer. */
    files(): Promise<HelperAnswer | undefined>;
  };
  files: HelperFiles;
  links: HelperLinks;
  log(message: string): void;
}

export interface RefreshResult {
  readonly written: number;
  readonly unchanged: number;
  readonly skipped: number;
}

export async function refreshHelpers(ports: HelperPorts): Promise<RefreshResult> {
  const none = { written: 0, unchanged: 0, skipped: 0 };
  let answer: HelperAnswer | undefined;
  try {
    answer = await ports.library.files();
  } catch {
    answer = undefined;
  }
  if (answer === undefined) {
    ports.log("Helpers: the office is not running, so the helper files were left as they are.");
    return none;
  }
  let written = 0;
  let unchanged = 0;
  let skipped = answer.skipped;
  for (const { name, text } of answer.files) {
    // The office already checked the words. Here only the place is checked: a plain file name, a bounded size.
    if (
      !SAFE_NAME.test(name) ||
      !text.startsWith("---\n") ||
      Buffer.byteLength(text, "utf8") > MAX_FILE_BYTES
    ) {
      skipped += 1;
      continue;
    }
    try {
      if ((await ports.files.read(name)) === text) {
        unchanged += 1;
      } else {
        await ports.files.write(name, text);
        written += 1;
      }
      await ports.links.point(name);
    } catch {
      // Plain words only: a file system message can hold a path or a user name.
      skipped += 1;
    }
  }
  ports.log(summary(written, skipped));
  return { written, unchanged, skipped };
}

const summary = (written: number, skipped: number): string => {
  const base =
    written === 0
      ? "Helpers: already match the agent library."
      : `Helpers: ${String(written)} updated from the agent library.`;
  return skipped === 0 ? base : `${base.slice(0, -1)} (${String(skipped)} skipped).`;
};

/** What is at `~/.claude/agents/<name>`: nothing, a link to `target`, or a file the owner made. */
export interface LinkState {
  readonly target: string | undefined;
  readonly isFile?: boolean;
}

/**
 * What to do with one entry of Claude Code's agents folder. Only the office's own links move (from the repository's
 * team folder to the generated file); a file or link the owner made is never touched, and a new link is added only
 * where the owner already connected.
 */
export function decideLink(
  state: LinkState | undefined,
  generated: string,
  teamFolder: string,
  connected: boolean,
): "keep" | "replace" | "create" | "leave" {
  if (state === undefined) return connected ? "create" : "leave";
  if (state.target === generated) return "keep";
  if (state.target?.startsWith(`${teamFolder}/`) === true) return "replace";
  return "leave";
}
