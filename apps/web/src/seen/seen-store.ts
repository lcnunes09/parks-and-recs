const STORAGE_KEY = "parks-and-recs.seen";
/** Enough for weeks of replies; older ones are forgotten first, so the list never grows without end. */
const MAX_ENTRIES = 200;
const MAX_KEY_LENGTH = 200;

/** The small part of the browser this class needs, so tests can pass fakes (Dependency Inversion). */
export interface SeenStoreDeps {
  readonly storage: Pick<Storage, "getItem" | "setItem">;
}

const isKey = (value: unknown): value is string =>
  typeof value === "string" && value.length <= MAX_KEY_LENGTH;

/**
 * Remembers which replies you pressed "Got it" on, in this browser only, like `CeoLookStore` does for your
 * look. What comes back from storage is untrusted: parsed in a try/catch and every entry checked. Blocked
 * storage just means nothing is remembered.
 */
export class SeenStore {
  private readonly deps: SeenStoreDeps;

  constructor(deps: SeenStoreDeps) {
    this.deps = deps;
  }

  read(): ReadonlySet<string> {
    try {
      const parsed: unknown = JSON.parse(this.deps.storage.getItem(STORAGE_KEY) ?? "[]");
      return new Set(Array.isArray(parsed) ? parsed.filter(isKey).slice(-MAX_ENTRIES) : []);
    } catch {
      return new Set();
    }
  }

  save(seen: ReadonlySet<string>): void {
    try {
      this.deps.storage.setItem(STORAGE_KEY, JSON.stringify([...seen].slice(-MAX_ENTRIES)));
    } catch {
      // Storage blocked: "Got it" still works for this visit.
    }
  }
}
