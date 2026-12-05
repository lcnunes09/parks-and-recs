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
}

/** The single mailbox (a Durable Object), so notes have one order and the office's cursor always works. */
export class RelayMailbox {
  private readonly mailbox: Mailbox;
  private readonly env: Env;

  constructor(state: { readonly storage: { readonly sql: Sql } }, env: Env) {
    this.env = env;
    this.mailbox = new Mailbox({ shelf: new SqlShelf(state.storage.sql), now: () => Date.now() });
  }

  fetch(request: Request): Promise<Response> {
    return handle(request, {
      mailbox: this.mailbox,
      writeKey: this.env.WRITE_KEY ?? "",
      readKey: this.env.READ_KEY ?? "",
      computerKey: this.env.COMPUTER_KEY ?? "",
    });
  }
}

export default {
  /** Every request goes to the one mailbox, named "office". */
  fetch(request: Request, env: Env): Promise<Response> {
    return env.MAILBOX.get(env.MAILBOX.idFromName("office")).fetch(request);
  },
};
