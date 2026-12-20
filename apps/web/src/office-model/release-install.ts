/**
 * The quiet "ready to install" status of a published release (release-install-status): what the office sends, and
 * the words and look each status gets. One place, so the Release card and the Releases table never disagree.
 */

export type InstallStatus = "installed" | "ready" | "building" | "missing";
export type InstallError = "refused" | "unreachable";

export interface InstallView {
  readonly tag: string;
  readonly status: InstallStatus;
  /** When the release was published, in milliseconds since the epoch. */
  readonly publishedAt: number;
  readonly checkedAt?: number;
  readonly lastLookAt?: number;
  /** Whether the office is still looking by itself. */
  readonly watching: boolean;
  readonly stoppedAt?: number;
  /** True while a Check again read runs. */
  readonly busy: boolean;
  readonly buildUrl?: string;
  readonly error?: InstallError;
}

const STATUSES: readonly unknown[] = ["installed", "ready", "building", "missing"];
const ERRORS: readonly unknown[] = ["refused", "unreachable"];
const TAG = /^v\d{1,4}\.\d{1,4}\.\d{1,4}$/;
const BUILDS = /^https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\/actions$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const time = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined;

/** Reads the office's install block with a strict shape check; anything else is dropped, never trusted. */
export function parseInstall(value: unknown): InstallView | undefined {
  if (!isObject(value)) return undefined;
  const { tag, status } = value;
  if (typeof tag !== "string" || !TAG.test(tag) || !STATUSES.includes(status)) return undefined;
  const publishedAt = time(value.publishedAt);
  if (publishedAt === undefined || typeof value.watching !== "boolean" || typeof value.busy !== "boolean")
    return undefined;
  const checkedAt = time(value.checkedAt);
  const lastLookAt = time(value.lastLookAt);
  const stoppedAt = time(value.stoppedAt);
  // The link is built here from nothing but a plain GitHub actions address; anything else is left out.
  const buildUrl =
    typeof value.buildUrl === "string" && BUILDS.test(value.buildUrl) ? value.buildUrl : undefined;
  const error = ERRORS.includes(value.error) ? (value.error as InstallError) : undefined;
  return {
    tag,
    status: status as InstallStatus,
    publishedAt,
    ...(checkedAt === undefined ? {} : { checkedAt }),
    ...(lastLookAt === undefined ? {} : { lastLookAt }),
    watching: value.watching,
    ...(stoppedAt === undefined ? {} : { stoppedAt }),
    busy: value.busy,
    ...(buildUrl === undefined ? {} : { buildUrl }),
    ...(error === undefined ? {} : { error }),
  };
}

/** Every look a status can have, so each has its own icon and words as well as its colour. */
export type InstallLookName = "building" | "ready" | "missing" | "installed" | "offline" | "refused";

export interface InstallWords {
  readonly look: InstallLookName;
  readonly heading: string;
  /** The line under the heading. The compact table cell leaves it out. */
  readonly sub: string;
  /** The last line; undefined when there is none. */
  readonly foot?: string;
  /** Whether the link to the build on GitHub shows. */
  readonly link: boolean;
  /** Whether Check again shows. */
  readonly check: boolean;
  /** Whether a Check again read is running now. */
  readonly busy: boolean;
}

export interface InstallContext {
  readonly now: number;
  /** This computer's own name, for "Installed on". Falls back to "this computer". */
  readonly computerName?: string;
  /** True for the moment after a Check again read ended: its result is the last line. */
  readonly justChecked?: boolean;
}

const MINUTE = 60_000;
/** Times use the computer's local time zone. */
const at = (ms: number): string =>
  new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const BUILDING = "Published, building the install file…";

export function installWords(view: InstallView, context: InstallContext): InstallWords {
  const final = view.status === "ready" || view.status === "installed";
  const base = {
    link: false,
    check: false,
    busy: view.busy,
  };

  // A refusal comes first: it says nothing about the build, only that the office cannot read it.
  if (view.error === "refused" && !final) {
    return {
      ...base,
      look: "refused",
      heading: "Can’t check this release right now",
      sub: "GitHub did not let Rosa read it. Her access may have been removed. The office is not trying again by itself.",
      check: true,
      foot: lastLine(view, context, `Last look ${at(view.lastLookAt ?? view.checkedAt ?? context.now)}`),
    };
  }

  if (view.status === "installed") {
    const name = context.computerName;
    return {
      ...base,
      look: "installed",
      heading: `Installed on ${name ?? "this computer"}`,
      sub: `${name ?? "This computer"} runs ${view.tag}. Nothing to do.`,
    };
  }

  if (view.status === "ready") {
    return {
      ...base,
      look: "ready",
      heading: "Ready: run parks-update",
      sub: `Both install files are attached. Run parks-update on your computer to install ${view.tag}.`,
    };
  }

  if (view.status === "missing") {
    const last = view.lastLookAt ?? view.checkedAt;
    const usual = view.watching
      ? `Still looking every 2 minutes${last === undefined ? "" : ` · last look ${at(last)}`}`
      : `Stopped looking at ${at(view.stoppedAt ?? last ?? context.now)}${last === undefined ? "" : ` · last look ${at(last)}`}`;
    return {
      ...base,
      look: view.error === "unreachable" ? "offline" : "missing",
      heading: "The install file did not appear",
      sub: "The build may have failed. Nothing is lost: re-running it on GitHub fixes it.",
      link: true,
      check: true,
      foot: lastLine(view, context, unreachable(view, usual)),
    };
  }

  const every = context.now - view.publishedAt < 10 * MINUTE ? "30 seconds" : "2 minutes";
  return {
    ...base,
    look: view.error === "unreachable" ? "offline" : "building",
    heading: BUILDING,
    sub: "The build usually takes about 3 minutes. The office looks again by itself.",
    foot: lastLine(view, context, unreachable(view, `Looking every ${every}`)),
  };
}

/** Offline keeps the last status and only changes the last line. */
function unreachable(view: InstallView, usual: string): string {
  if (view.error !== "unreachable") return usual;
  return view.checkedAt === undefined
    ? "Cannot reach GitHub right now. Will look again."
    : `As of ${at(view.checkedAt)} · cannot reach GitHub right now. Will look again.`;
}

/** The last line, with the working line and the result of a press taking over from the usual one. */
function lastLine(view: InstallView, context: InstallContext, usual: string): string {
  if (view.busy) return "Reading the release on GitHub…";
  if (context.justChecked === true) {
    const when = at(view.lastLookAt ?? context.now);
    if (view.error === "unreachable")
      return `Checked ${when} · no answer from GitHub. Showing what was known.`;
    if (view.error === "refused") return `Checked ${when} · GitHub still said no.`;
    return `Checked ${when} · still not there`;
  }
  return usual;
}

export interface InstallLook {
  readonly tone: "green" | "slate";
  readonly dashed: boolean;
}

/** Ready and installed are a soft green; every other status is slate; two have a dashed edge. Never orange or red. */
export function installLook(look: InstallLookName): InstallLook {
  if (look === "ready" || look === "installed") return { tone: "green", dashed: false };
  return { tone: "slate", dashed: look === "missing" || look === "refused" };
}

/**
 * The short line for a project's Latest release block (release-board-cleanup): one of four plain statuses, in words
 * as well as a look for the icon. Offline or refused keep the last status; only the long words explain them.
 */
export function installLineWords(view: InstallView): {
  readonly look: InstallLookName;
  readonly text: string;
} {
  if (view.status === "installed") return { look: "installed", text: "Installed" };
  if (view.status === "ready") return { look: "ready", text: "Ready: run parks-update" };
  if (view.status === "missing") return { look: "missing", text: "Did not appear" };
  return { look: "building", text: "Building the install file" };
}
