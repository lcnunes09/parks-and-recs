import type Database from "better-sqlite3";
import type { RelaySettings } from "../relay/relay-collector.ts";
import {
  answerReleaseRequestOnRelay,
  type Fetcher,
  fetchReleaseRequestsFromRelay,
  ReleaseRequestSync,
} from "../relay/relay-release-requests.ts";
import { repeat, type Repeating } from "../relay/repeat.ts";
import { SqliteAskBook } from "./ask-book.ts";
import type { KnownThread } from "./ask-checks.ts";
import { ReleaseAsks } from "./release-asks.ts";
import type { Releases } from "./releases.ts";

export interface StartReleaseAsksDeps {
  readonly releases: Releases;
  readonly db: Database.Database;
  readonly relay: RelaySettings;
  /** The computer's key: the only key that may write back what became of a request. */
  readonly computerKey: string;
  readonly threadFacts: (sessionId: string) => KnownThread | undefined;
  readonly now: () => number;
  readonly say: (text: string) => void;
  readonly listening?: () => boolean;
  /** For tests: the network. */
  readonly doFetch?: Fetcher;
}

export interface ReleaseAsksRunning extends Repeating {
  /** One pass (what the repeating timer runs). Exposed so tests need no timers. */
  pollOnce(): Promise<number>;
}

/**
 * Starts the release requests from the relay (release-requests): reads them, checks them, opens cards through the
 * same desk the owner's own computer uses, and tells each asker what became of its request. It only calls out; it
 * opens no port. Cards the desk lost in a restart are opened again first.
 */
export function startReleaseAsks(deps: StartReleaseAsksDeps): ReleaseAsksRunning {
  const { releases, relay, computerKey } = deps;
  const connect = releases.connectFlow();
  const book = SqliteAskBook.open(deps.db);
  const asks = new ReleaseAsks({
    book,
    now: deps.now,
    connected: (repo) => releases.listed(repo),
    ...(connect === undefined ? {} : { connect }),
    thread: deps.threadFacts,
    openCard: (repo) => releases.openCardFor(repo),
    openCardVersion: (repo) => releases.openVersionFor(repo),
    refresh: (id) => releases.refreshOpen(id),
    cardExists: (id) => releases.has(id),
    settled: (repo, version) => releases.isSettled(repo, version),
    open: (request) => releases.request(request),
    answer: answerReleaseRequestOnRelay(relay, computerKey, deps.doFetch),
    say: deps.say,
    history: (entry) => {
      releases.writeHistory(entry);
    },
  });
  releases.attachAsks(asks);

  const sync = new ReleaseRequestSync({
    fetchRequests: fetchReleaseRequestsFromRelay(relay, 5_000, deps.doFetch),
    take: (rows) => asks.take(rows),
    cursor: () => book.cursor(),
    setCursor: (seq) => {
      book.setCursor(seq);
    },
    ...(deps.listening === undefined ? {} : { listening: deps.listening }),
  });
  let recovered = false;
  const pollOnce = async (): Promise<number> => {
    if (!recovered) {
      recovered = true;
      await asks.recover();
    }
    const wait = await sync.pollOnce();
    // Projects waiting for their connection are read again (at most once a minute each) and sent on when done.
    await asks.recheckConnecting().catch(() => 0);
    // Old held requests leave the list, and the windows hear of anything the pass changed.
    await releases.expireHeldAsks();
    return wait;
  };
  // The first pass waits a few seconds, so the office is up before it reads; a nudge from the line brings it forward.
  const repeating = repeat(pollOnce, 5_000);
  return { ...repeating, pollOnce };
}
