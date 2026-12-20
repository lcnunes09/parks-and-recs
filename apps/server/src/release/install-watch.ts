import {
  installStatus,
  type InstallStatus,
  type ReleaseAsset,
} from "../../../../packages/updater/src/install-status.ts";
import { GitHubRefusal } from "./github-port.ts";
import type { PublishedRelease } from "./history.ts";

/** What one read of a release tells: the files attached to it, with their state. */
export interface InstallRead {
  readonly assets: readonly ReleaseAsset[];
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
/** The office looks this often at first, then less often, then gives up (release-install-status). */
const CLOSE_LOOKS = { every: 30 * SECOND, until: 10 * MINUTE };
const LATER_EVERY = 2 * MINUTE;
const STOP_AFTER = 30 * MINUTE;
/** From this age "The install file did not appear" can be checked again by hand. */
const CHECK_FROM = 20 * MINUTE;

/** A closed list of plain reasons, never GitHub's own words. */
export type InstallError = "refused" | "unreachable";

/** What the screens show about a project's latest release. The card and the Releases table read the same one. */
export interface InstallView {
  readonly tag: string;
  readonly status: InstallStatus;
  /** When the release was published, in milliseconds since the epoch. */
  readonly publishedAt: number;
  /** When the last successful look happened. Unset until the first one. */
  readonly checkedAt?: number;
  /** When the last look was tried, whether or not it worked. */
  readonly lastLookAt?: number;
  /** Whether the office is still looking by itself. */
  readonly watching: boolean;
  /** When the office stopped looking, if it did. */
  readonly stoppedAt?: number;
  /** True while a Check again read runs. */
  readonly busy: boolean;
  /** The project's builds page, built from the checked project name (never from GitHub's text). */
  readonly buildUrl: string;
  readonly error?: InstallError;
}

export interface InstallWatchDeps {
  /** One read-only look at a release. Throws `GitHubRefusal` when GitHub refuses, anything else when offline. */
  readonly read: (repo: string, tag: string) => Promise<InstallRead>;
  readonly now: () => number;
  /** The version this computer runs, or null (a clone of the code, for example). */
  readonly installedVersion: () => string | null;
  /** Called when something the screens show has changed. */
  readonly changed: () => void;
}

interface Tracked {
  readonly repo: string;
  readonly tag: string;
  readonly publishedAt: number;
  assets: readonly ReleaseAsset[];
  checkedAt?: number;
  lastLookAt?: number;
  watching: boolean;
  stoppedAt?: number;
  busy: boolean;
  error?: InstallError;
  nextLookAt: number;
}

/**
 * Keeps a quiet status for each project's latest published release: is its install file attached yet? Read only.
 * Nothing here asks the owner for anything: it only changes what the screens say.
 */
export class InstallWatch {
  readonly #deps: InstallWatchDeps;
  readonly #byRepo = new Map<string, Tracked>();
  /** Reads running now (a timed look or a press), so a second one never starts beside the first. */
  readonly #reading = new Set<string>();
  /** What the windows were last told, to speak only about real changes. */
  readonly #told = new Map<string, string>();

  constructor(deps: InstallWatchDeps) {
    this.#deps = deps;
  }

  /** A release was just published: it takes over from any older one of the same project. */
  published(release: { repo: string; tag: string; at: number }): void {
    this.#byRepo.set(release.repo, {
      repo: release.repo,
      tag: release.tag,
      publishedAt: release.at,
      assets: [],
      watching: true,
      busy: false,
      nextLookAt: this.#deps.now(),
    });
    this.#tell(release.repo);
  }

  /** After a restart: releases published less than 30 minutes ago are looked at again, the newest per project. */
  recover(published: readonly PublishedRelease[]): void {
    const now = this.#deps.now();
    for (const release of [...published].sort((a, b) => a.at - b.at)) {
      if (now - release.at >= STOP_AFTER) continue;
      this.published({ repo: release.repo, tag: release.version, at: release.at });
    }
  }

  view(repo: string): InstallView | undefined {
    const item = this.#byRepo.get(repo);
    if (item === undefined) return undefined;
    return {
      tag: item.tag,
      status: this.#status(item),
      publishedAt: item.publishedAt,
      ...(item.checkedAt === undefined ? {} : { checkedAt: item.checkedAt }),
      ...(item.lastLookAt === undefined ? {} : { lastLookAt: item.lastLookAt }),
      watching: item.watching,
      ...(item.stoppedAt === undefined ? {} : { stoppedAt: item.stoppedAt }),
      busy: item.busy,
      buildUrl: `https://github.com/${item.repo}/actions`,
      ...(item.error === undefined ? {} : { error: item.error }),
    };
  }

  /** The projects being kept, for the screens that list them. */
  repos(): string[] {
    return [...this.#byRepo.keys()];
  }

  /** One pass of the timer: look at whatever is due, and stop what has run its 30 minutes. */
  async tick(): Promise<void> {
    const now = this.#deps.now();
    for (const item of [...this.#byRepo.values()]) {
      if (!item.watching) continue;
      const status = this.#status(item);
      if (status === "installed" || status === "ready") {
        item.watching = false;
      } else if (now - item.publishedAt >= STOP_AFTER) {
        item.watching = false;
        item.stoppedAt = item.publishedAt + STOP_AFTER;
      } else if (now >= item.nextLookAt) {
        await this.#look(item);
        continue;
      }
      this.#tell(item.repo);
    }
  }

  /** The owner's Check again: one read right away. Offered from minute 20, and after a refusal. */
  async checkAgain(repo: string): Promise<void> {
    const item = this.#byRepo.get(repo);
    if (item === undefined || item.busy) return;
    const old = this.#deps.now() - item.publishedAt >= CHECK_FROM;
    if (!old && item.error !== "refused") return;
    await this.#look(item, true);
  }

  #status(item: Tracked): InstallStatus {
    return installStatus({
      tag: item.tag,
      publishedAt: new Date(item.publishedAt),
      assets: item.assets,
      now: new Date(this.#deps.now()),
      installedVersion: this.#deps.installedVersion(),
    });
  }

  async #look(item: Tracked, byHand = false): Promise<void> {
    if (this.#reading.has(item.repo)) return;
    this.#reading.add(item.repo);
    if (byHand) {
      item.busy = true;
      this.#tell(item.repo);
    }
    const started = this.#deps.now();
    try {
      const read = await this.#deps.read(item.repo, item.tag);
      // A newer release may have taken over while this read ran: its answer is no longer wanted.
      if (this.#byRepo.get(item.repo) !== item) return;
      item.assets = read.assets;
      item.checkedAt = this.#deps.now();
      delete item.error;
      const final = this.#status(item);
      if (final === "ready" || final === "installed") item.watching = false;
    } catch (error) {
      if (this.#byRepo.get(item.repo) !== item) return;
      if (error instanceof GitHubRefusal) {
        item.error = "refused";
        item.watching = false;
      } else item.error = "unreachable";
    } finally {
      this.#reading.delete(item.repo);
      item.busy = false;
      item.lastLookAt = started;
      const age = started - item.publishedAt;
      item.nextLookAt = started + (age < CLOSE_LOOKS.until ? CLOSE_LOOKS.every : LATER_EVERY);
      this.#tell(item.repo);
    }
  }

  #tell(repo: string): void {
    const view = this.view(repo);
    const signature = JSON.stringify(view);
    if (this.#told.get(repo) === signature) return;
    this.#told.set(repo, signature);
    this.#deps.changed();
  }
}
