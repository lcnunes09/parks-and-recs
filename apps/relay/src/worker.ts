import { Mailbox } from "./mailbox.ts";
import { handle } from "./relay.ts";
import { SqlShelf, type Sql } from "./sql-shelf.ts";

/**
 * The Cloudflare side of the relay, kept as thin as possible: everything it does is in `relay.ts`, `mailbox.ts`
 * and `sql-shelf.ts`, which are tested without Cloudflare. Bindings come from `wrangler.toml`; the three keys are
 * Worker secrets (`wrangler secret put WRITE_KEY` / `READ_KEY` / `COMPUTER_KEY`). Without them every note is refused.
 */
export interface Env {
  readonly MAILBOX: {
    idFromName(name: string): unknown;
    get(id: unknown): { fetch(request: Request): Promise<Response> };
  };
  readonly WRITE_KEY?: string;
  readonly READ_KEY?: string;
  /** Lets your offices share their own notes (one-office): `wrangler secret put COMPUTER_KEY`. */
  readonly COMPUTER_KEY?: string;
  /** The join key inside the office code (join-with-office-code): `wrangler secret put JOIN_KEY`. */
  readonly JOIN_KEY?: string;
  /** Fingerprint of the relay's files, stamped at deploy with `wrangler deploy --var BUILD:<hash>`; not a secret. */
  readonly BUILD?: string;
}

/** An open line, as far as the relay needs to know it. */
interface Line {
  send(text: string): void;
}

/** The part of Cloudflare's Durable Object state the relay uses; the line parts only exist on Cloudflare. */
interface MailboxState {
  readonly storage: { readonly sql: Sql };
  /** Hibernating WebSockets: the object can sleep while they stay open, and an idle line costs no duration. */
  readonly acceptWebSocket?: (socket: unknown) => void;
  readonly getWebSockets?: () => Line[];
  readonly setWebSocketAutoResponse?: (pair: unknown) => void;
}

/** What Cloudflare's runtime provides to make a WebSocket; they are not there under Node, where the line is off. */
interface CloudflareSockets {
  readonly WebSocketPair?: new () => Record<"0" | "1", unknown>;
  readonly WebSocketRequestResponsePair?: new (request: string, response: string) => unknown;
}

/**
 * The single mailbox (a Durable Object), so notes have one order and the office's cursor always works. It also
 * keeps the lines your offices listen on (cloud-status-in-real-time): whenever notes are stored, each open line is
 * told the newest number, never a note, so the office still reads notes the one way, with its key and its cursor.
 */
export class RelayMailbox {
  private readonly mailbox: Mailbox;
  private readonly env: Env;
  private readonly state: MailboxState;

  constructor(state: MailboxState, env: Env) {
    this.env = env;
    this.state = state;
    this.mailbox = new Mailbox({
      shelf: new SqlShelf(state.storage.sql),
      now: () => Date.now(),
      onAdded: (seq) => {
        this.tell({ seq });
      },
      onHiresChanged: (hires) => {
        this.tell({ hires });
      },
      onReleaseRequestsChanged: (releaseRequests) => {
        this.tell({ releaseRequests });
      },
    });
    // A "ping" from an office is answered without waking this object, so keeping a line alive costs nothing.
    const { WebSocketRequestResponsePair: Pair } = globalThis as CloudflareSockets;
    if (Pair) state.setWebSocketAutoResponse?.(new Pair("ping", "pong"));
  }

  fetch(request: Request): Promise<Response> {
    return handle(request, {
      mailbox: this.mailbox,
      writeKey: this.env.WRITE_KEY ?? "",
      readKey: this.env.READ_KEY ?? "",
      computerKey: this.env.COMPUTER_KEY ?? "",
      joinKey: this.env.JOIN_KEY ?? "",
      ...(this.env.BUILD !== undefined ? { build: this.env.BUILD } : {}),
      ...(this.canListen() ? { listen: () => this.openLine() } : {}),
    });
  }

  /** An office says nothing on its line but "ping"; whatever else arrives is ignored. */
  webSocketMessage(): void {
    // nothing to do: the line only carries news from the relay to the office
  }

  webSocketClose(socket: { close(code?: number): void }): void {
    socket.close(1000);
  }

  private canListen(): boolean {
    const { WebSocketPair } = globalThis as CloudflareSockets;
    return WebSocketPair !== undefined && this.state.acceptWebSocket !== undefined;
  }

  /** Cloudflare's way to answer an upgrade: keep one end here (hibernating), hand the other to the office. */
  private openLine(): Response {
    const { WebSocketPair: Pair } = globalThis as CloudflareSockets;
    if (!Pair || !this.state.acceptWebSocket) return new Response("not found", { status: 404 });
    const pair = new Pair();
    this.state.acceptWebSocket(pair[1]);
    // `webSocket` is Cloudflare's own extension to the response; the Fetch types do not know it.
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }

  private tell(news: { seq: number } | { hires: number } | { releaseRequests: number }): void {
    const message = JSON.stringify(news);
    for (const line of this.state.getWebSockets?.() ?? []) {
      try {
        line.send(message);
      } catch {
        // a line that has gone away must never stop a note from being kept
      }
    }
  }
}

export default {
  /**
   * Every request goes to the one mailbox, named "office". If the mailbox cannot work (Cloudflare refuses its
   * storage once the free daily allowance is spent), the answer is a plain "unavailable, try in 15 minutes", which
   * offices obey, instead of a crash they would retry every half minute. Nothing about the failure is repeated.
   */
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await env.MAILBOX.get(env.MAILBOX.idFromName("office")).fetch(request);
    } catch {
      return new Response("unavailable", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "900" },
      });
    }
  },
};
