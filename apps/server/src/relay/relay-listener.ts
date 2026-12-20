/** First wait before opening the line again after it closed; each failed try waits twice as long. */
export const BACKOFF_START_MS = 1_000;
export const BACKOFF_MAX_MS = 5 * 60_000;
/** A "ping" on the line this often; the relay answers "pong" without waking up, so it costs nothing. */
export const PING_EVERY_MS = 15_000;

/** What the line tells the listener. */
export interface LineHandlers {
  onOpen(): void;
  onMessage(text: string): void;
  onClose(): void;
}

/** The open line, as far as the listener needs it. */
export interface LineSocket {
  send(text: string): void;
  close(): void;
}

export interface RelayListenerDeps {
  /** Opens a line to the relay and reports what happens on it. Never throws: a failure is `onClose`. */
  readonly open: (handlers: LineHandlers) => LineSocket;
  /** The relay says there is news up to this note number. */
  readonly onNews: (seq: number) => void;
  /** The relay says the hired list changed (new-agents-join-office). Left out, the list is only asked for now and then. */
  readonly onHiresNews?: () => void;
  /** The relay says release requests changed (release-requests). Left out, they are only asked for now and then. */
  readonly onReleaseRequestsNews?: () => void;
  /** The line came up (true) or went away after having been up (false). Not called for a line that never opened. */
  readonly onChange: (up: boolean) => void;
}

const isNumber = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

/** News on the line is `{"seq": N}` (notes) or `{"hires": N}` (the hired list); anything else (a "pong", garbage) is not news. */
function newsOf(text: string): { notes?: number; hires?: true; releaseRequests?: true } | undefined {
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== "object" || value === null) return undefined;
    if ("seq" in value && isNumber(value.seq)) return { notes: value.seq };
    if ("hires" in value && isNumber(value.hires)) return { hires: true };
    if ("releaseRequests" in value && isNumber(value.releaseRequests)) return { releaseRequests: true };
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Keeps one line open to your relay (cloud-status-in-real-time). The relay never sends a note down it, only "there
 * is news up to number N", so the office still reads notes the one way, with its key. The office opens the line;
 * your computer accepts no connections. When the line closes or goes silent, it opens again after a growing wait.
 */
export class RelayListener {
  private readonly deps: RelayListenerDeps;
  private socket: LineSocket | undefined;
  private isUp = false;
  private stopped = false;
  private backoff = BACKOFF_START_MS;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private pinger: ReturnType<typeof setInterval> | undefined;
  private unanswered = 0;

  constructor(deps: RelayListenerDeps) {
    this.deps = deps;
  }

  /** True while the line is open. */
  get up(): boolean {
    return this.isUp;
  }

  start(): void {
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.retry) clearTimeout(this.retry);
    this.endPinging();
    this.socket?.close();
  }

  private connect(): void {
    if (this.stopped) return;
    // Handlers from an older line are ignored, so a late "closed" can't end the new one.
    const mine: { socket?: LineSocket } = {};
    const current = () => mine.socket !== undefined && mine.socket === this.socket;
    this.socket = this.deps.open({
      onOpen: () => {
        if (!current()) return;
        this.backoff = BACKOFF_START_MS;
        this.unanswered = 0;
        this.isUp = true;
        this.startPinging();
        this.deps.onChange(true);
      },
      onMessage: (text) => {
        if (!current()) return;
        this.unanswered = 0;
        const news = newsOf(text);
        if (news?.notes !== undefined) this.deps.onNews(news.notes);
        if (news?.hires === true) this.deps.onHiresNews?.();
        if (news?.releaseRequests === true) this.deps.onReleaseRequestsNews?.();
      },
      onClose: () => {
        if (current()) this.lost();
      },
    });
    mine.socket = this.socket;
  }

  /** The line closed, or stopped answering: say so (if it had been up) and try again later. */
  private lost(): void {
    this.endPinging();
    const wasUp = this.isUp;
    this.isUp = false;
    const { socket } = this;
    this.socket = undefined;
    socket?.close();
    if (wasUp) this.deps.onChange(false);
    if (this.stopped) return;
    this.retry = setTimeout(() => {
      this.connect();
    }, this.backoff);
    this.backoff = Math.min(this.backoff * 2, BACKOFF_MAX_MS);
  }

  private startPinging(): void {
    this.pinger = setInterval(() => {
      // The last ping got no answer in a whole interval: the line is dead, even if nobody told us.
      if (this.unanswered >= 1) {
        this.lost();
        return;
      }
      this.unanswered += 1;
      this.socket?.send("ping");
    }, PING_EVERY_MS);
  }

  private endPinging(): void {
    if (this.pinger) clearInterval(this.pinger);
    this.pinger = undefined;
  }
}

/**
 * The real line: Node's own WebSocket, with the read key in a header, never in the address (addresses end up in
 * logs). `https://` becomes `wss://`. Any failure, such as a relay without a line (404) or a wrong key (401), shows
 * up as a close.
 */
export function openLineTo(settings: { readonly url: string; readonly readKey: string }) {
  return (handlers: LineHandlers): LineSocket => {
    const address = `${settings.url.replace(/^http/, "ws")}/listen`;
    // Node's WebSocket takes request headers as a second argument (an extension of the browser's).
    const Socket = WebSocket as unknown as new (
      url: string,
      init: { headers: Record<string, string> },
    ) => WebSocket;
    let socket: WebSocket | undefined;
    try {
      socket = new Socket(address, { headers: { authorization: `Bearer ${settings.readKey}` } });
    } catch {
      queueMicrotask(() => {
        handlers.onClose();
      });
      return { send: () => undefined, close: () => undefined };
    }
    socket.onopen = () => {
      handlers.onOpen();
    };
    socket.onmessage = (event) => {
      if (typeof event.data === "string") handlers.onMessage(event.data);
    };
    socket.onclose = () => {
      handlers.onClose();
    };
    socket.onerror = () => {
      handlers.onClose();
    };
    const line = socket;
    return {
      send: (text) => {
        try {
          line.send(text);
        } catch {
          // a line that cannot send is closing; its close tells the listener
        }
      },
      close: () => {
        try {
          line.close();
        } catch {
          // already closed
        }
      },
    };
  };
}
