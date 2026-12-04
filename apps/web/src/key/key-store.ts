/** Same rule as the office's key file (core `parseOfficeToken`): letters, digits, "_" and "-", 32 or more. */
const KEY_PATTERN = /^[A-Za-z0-9_-]{32,}$/;
const STORAGE_KEY = "parks-and-recs.key";

/** The small parts of the browser this class needs, so tests can pass fakes (Dependency Inversion). */
export interface KeyStoreDeps {
  readonly location: { readonly hash: string; readonly pathname: string; readonly search: string };
  readonly replaceUrl: (url: string) => void;
  readonly storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
}

/**
 * Where the office key lives in the browser. The private link carries it after "#", which browsers never
 * send to the server or write in its logs. On first load it moves into the browser's storage and the
 * address bar is cleaned, so the key is not left on screen or in the address history.
 */
export class KeyStore {
  private readonly deps: KeyStoreDeps;
  private current: string | undefined;

  constructor(deps: KeyStoreDeps) {
    this.deps = deps;
    this.current = this.fromLink() ?? this.fromStorage();
  }

  key(): string | undefined {
    return this.current;
  }

  /** Called when the office says the key is wrong: forget it so the page can explain how to get a new link. */
  forget(): void {
    this.current = undefined;
    try {
      this.deps.storage.removeItem(STORAGE_KEY);
    } catch {
      // Storage blocked: there was nothing stored to remove.
    }
  }

  private fromLink(): string | undefined {
    const { hash, pathname, search } = this.deps.location;
    const value = new URLSearchParams(hash.replace(/^#/, "")).get("key");
    if (value === null) return undefined;
    // Clear the address bar whatever the value was: a key, good or bad, should not stay on screen.
    this.deps.replaceUrl(pathname + search);
    if (!KEY_PATTERN.test(value)) return undefined;
    try {
      this.deps.storage.setItem(STORAGE_KEY, value);
    } catch {
      // Storage blocked (for example a private window): the key still works for this visit.
    }
    return value;
  }

  private fromStorage(): string | undefined {
    try {
      const value = this.deps.storage.getItem(STORAGE_KEY);
      return value !== null && KEY_PATTERN.test(value) ? value : undefined;
    } catch {
      return undefined;
    }
  }
}
