import type { ReleaseList } from "./added-projects.ts";
import type { AddedProjects } from "./added-projects.ts";
import {
  connectionPieces,
  type ConnectionPieces,
  type ProjectReads,
  type RuleStop,
} from "./connection-pieces.ts";
import { REPO_NAME, type GitHubPort } from "./github-port.ts";
import type { RuleResult } from "./main-line-rule.ts";

/** What one pass found, for the card, the refusal and the Connections line. */
export interface ConnectState {
  readonly repo: string;
  readonly pieces: ConnectionPieces;
  /** What this pass did by itself. */
  readonly done: { readonly addedToList: boolean; readonly madeRule: boolean };
  /** When GitHub was last read, in milliseconds since the epoch. */
  readonly checkedAt: number;
  /** False when GitHub could not be read this time (the pieces are then what was known, or "not connected"). */
  readonly checked: boolean;
}

export interface ConnectFlowDeps {
  readonly github: Pick<GitHubPort, "readConnection">;
  /** The office's own list of added projects. */
  readonly added: AddedProjects;
  /** The full release list (settings plus added), read afresh each time. */
  readonly list: ReleaseList;
  /** Makes the rule with the owner's own sign-in. Never Rosa's App. */
  readonly makeRule: (repo: string) => Promise<RuleResult>;
  readonly now: () => number;
  /** Reads the App's own page address (GitHub's `GET /app`). Left out, the card uses the list of installed Apps. */
  readonly appPage?: () => Promise<string>;
}

const APP_PAGE = /^https:\/\/github\.com\/apps\/[A-Za-z0-9-]{1,60}$/;
const INSTALLED_APPS_PAGE = "https://github.com/settings/installations";

const MINUTE = 60_000;
/** After the rule could not be made, the office waits this long before trying again (the owner may have fixed it). */
const RETRY_RULE_AFTER = 10 * MINUTE;
/** The timed re-check reads a project at most this often. */
const READ_EVERY = MINUTE;

/**
 * The steps the office does by itself once the owner installed Rosa's App on a project that asked for a release
 * (rosa-connect-new-repos): add it to the release list, then make the main-line rule, then read again to confirm.
 * It is only ever called for a project a request named. Each step repeats safely and nothing here publishes.
 */
export class ConnectFlow {
  readonly #deps: ConnectFlowDeps;
  readonly #states = new Map<string, ConnectState>();
  /** When the rule was last tried, and how that ended, so a stop is not hammered. */
  readonly #ruleTries = new Map<string, { at: number; stop: RuleStop | undefined }>();

  constructor(deps: ConnectFlowDeps) {
    this.#deps = deps;
  }

  #installUrl: string | undefined;

  /**
   * Where the owner installs Rosa's App: the App's own page, read once. When it cannot be read (or is not a
   * github.com/apps address) the page that lists installed Apps is the fallback, so the button always opens GitHub.
   */
  async installUrl(): Promise<string> {
    if (this.#installUrl !== undefined) return this.#installUrl;
    try {
      const page = await this.#deps.appPage?.();
      if (page !== undefined && APP_PAGE.test(page)) {
        this.#installUrl = `${page}/installations/new`;
        return this.#installUrl;
      }
    } catch {
      /* the fallback below */
    }
    return INSTALLED_APPS_PAGE;
  }

  /** The install address if it was read already (the screens cannot wait for GitHub). */
  knownInstallUrl(): string | undefined {
    return this.#installUrl;
  }

  /** What the last pass found for a project, if there was one. */
  stateOf(repo: string): ConnectState | undefined {
    return this.#states.get(repo);
  }

  /** Forgets a project once it is connected and nothing waits on it. */
  forget(repo: string): void {
    this.#states.delete(repo);
    this.#ruleTries.delete(repo);
  }

  /** A timed re-check: reads only when the last read is a minute old. */
  async refreshIfDue(repo: string): Promise<ConnectState> {
    const known = this.#states.get(repo);
    if (known !== undefined && this.#deps.now() - known.checkedAt < READ_EVERY) return known;
    return this.step(repo);
  }

  /** One pass per project at a time: a second caller waits for the pass already running and shares its answer. */
  readonly #running = new Map<string, Promise<ConnectState>>();

  step(repo: string): Promise<ConnectState> {
    const running = this.#running.get(repo);
    if (running !== undefined) return running;
    const pass = this.#pass(repo).finally(() => this.#running.delete(repo));
    this.#running.set(repo, pass);
    return pass;
  }

  async #pass(repo: string): Promise<ConnectState> {
    const { github, added, list, now } = this.#deps;
    const fallback = (): ConnectState =>
      this.#states.get(repo) ?? {
        repo,
        pieces: connectionPieces(list.includes(repo)),
        done: { addedToList: false, madeRule: false },
        checkedAt: now(),
        checked: false,
      };
    if (!REPO_NAME.test(repo)) return { ...fallback(), checked: false };
    let reads: ProjectReads;
    try {
      reads = await github.readConnection(repo);
    } catch {
      // A busy or unreachable GitHub changes nothing: the card keeps what it knew.
      return { ...fallback(), checked: false };
    }
    let addedToList = false;
    let madeRule = false;
    let stop: RuleStop | undefined;
    if (reads.installed) {
      if (!list.includes(repo)) addedToList = added.add(repo);
      const ruleMissing = !reads.requiresPullRequest && !reads.appCanBypass && reads.otherRule !== true;
      if (ruleMissing) {
        const attempt = await this.#tryRule(repo);
        stop = attempt.stop;
        if (attempt.made) {
          // The rule only counts once a fresh read shows it.
          try {
            reads = await github.readConnection(repo);
            madeRule = reads.requiresPullRequest && !reads.appCanBypass;
          } catch {
            /* the next pass confirms it */
          }
        }
      }
    }
    const state: ConnectState = {
      repo,
      pieces: connectionPieces(list.includes(repo), reads, stop),
      // What was done on earlier passes still counts, so the connected card can say it.
      done: {
        addedToList: addedToList || (this.#states.get(repo)?.done.addedToList ?? false),
        madeRule: madeRule || (this.#states.get(repo)?.done.madeRule ?? false),
      },
      checkedAt: now(),
      checked: true,
    };
    this.#states.set(repo, state);
    return state;
  }

  async #tryRule(repo: string): Promise<{ made: boolean; stop: RuleStop | undefined }> {
    const { added, makeRule, now } = this.#deps;
    // A rule this office already made is never made twice, even when a read has not shown it yet.
    if (added.ruleOf(repo) !== undefined) return { made: false, stop: undefined };
    const last = this.#ruleTries.get(repo);
    if (last !== undefined && now() - last.at < RETRY_RULE_AFTER) return { made: false, stop: last.stop };
    const result = await makeRule(repo);
    if (result.kind === "created") {
      added.add(repo);
      added.setRule(repo, result.ruleId);
      this.#ruleTries.set(repo, { at: now(), stop: undefined });
      return { made: true, stop: undefined };
    }
    const stop: RuleStop | undefined =
      result.kind === "plan-limit" ? "plan-blocks-rule" : result.kind === "failed" ? undefined : "no-sign-in";
    this.#ruleTries.set(repo, { at: now(), stop });
    return { made: false, stop };
  }
}
