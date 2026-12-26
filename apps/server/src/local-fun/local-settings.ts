/* eslint-disable security/detect-non-literal-fs-filename --
   The path comes only from the owner's own OFFICE_HOME setting, never from network input. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseLocalFun, type LocalFunSettings } from "@parks-and-recs/core";

/** Where the owner's Local fun choices are kept, for this computer only. */
export interface LocalSettings {
  read(): LocalFunSettings;
  write(settings: LocalFunSettings): void;
}

export class MemoryLocalSettings implements LocalSettings {
  #stored: unknown;
  read(): LocalFunSettings {
    return parseLocalFun(this.#stored);
  }
  write(settings: LocalFunSettings): void {
    this.#stored = parseLocalFun(settings);
  }
}

/**
 * A small file in the office's own folder (`local-fun.json`), beside the other per-computer settings. It is not in
 * `office.env`, which holds secrets and addresses. A missing or damaged file means off.
 */
export class FileLocalSettings implements LocalSettings {
  readonly #path: string;
  constructor(path: string) {
    this.#path = path;
  }

  read(): LocalFunSettings {
    try {
      return parseLocalFun(JSON.parse(readFileSync(this.#path, "utf8")));
    } catch {
      return parseLocalFun(undefined);
    }
  }

  write(settings: LocalFunSettings): void {
    const clean = parseLocalFun(settings);
    mkdirSync(dirname(this.#path), { recursive: true, mode: 0o700 });
    const temp = `${this.#path}.tmp`;
    writeFileSync(temp, JSON.stringify(clean));
    renameSync(temp, this.#path);
  }
}
