import { CEO_LOOK, checkedLook, type FullLook } from "../office-model/index.ts";

const STORAGE_KEY = "parks-and-recs.ceo-look";

/** The small part of the browser this class needs, so tests can pass fakes (Dependency Inversion). */
export interface CeoLookStoreDeps {
  readonly storage: Pick<Storage, "getItem" | "setItem">;
}

/**
 * Remembers the look you chose for yourself in this browser, like `KeyStore` does for the key. What comes
 * back from storage is treated as untrusted: parsed in a try/catch and every field checked against the
 * allowed choices. Blocked storage (a private window, strict settings) just means the default look.
 */
export class CeoLookStore {
  private readonly deps: CeoLookStoreDeps;

  constructor(deps: CeoLookStoreDeps) {
    this.deps = deps;
  }

  read(): FullLook {
    try {
      const text = this.deps.storage.getItem(STORAGE_KEY);
      return text === null ? CEO_LOOK : checkedLook(JSON.parse(text), CEO_LOOK);
    } catch {
      return CEO_LOOK;
    }
  }

  save(look: FullLook): void {
    try {
      this.deps.storage.setItem(STORAGE_KEY, JSON.stringify(look));
    } catch {
      // Storage blocked: the look still shows for this visit.
    }
  }
}
