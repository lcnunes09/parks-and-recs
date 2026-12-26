/* eslint-disable security/detect-non-literal-fs-filename --
   The path comes only from the owner's own OFFICE_HOME setting, never from network input. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { ChatLog, Diary, Request, Want } from "@parks-and-recs/core";

/** What a free choice looked like afterwards, for the agent's card and the Free-time log. Words only. */
export interface FreeChoice {
  readonly agent: string;
  /** The wish as shown (cleaned). */
  readonly label: string;
  readonly category: string;
  readonly treatment: "as_written" | "filed_as_request" | "not_shown";
  /** The place in words ("the lakeside park", "on the floor"). */
  readonly place: string;
  readonly at: number;
  readonly source: "local";
  /** Set when the wish became a request, so the log can link to it. */
  readonly requestId?: string;
}

/** Everything free-time choices keep, per computer. Nothing here is a secret or a raw model answer. */
export interface FreeTimeState {
  readonly diaries: readonly (readonly [string, Diary])[];
  readonly wants: readonly Want[];
  readonly requests: readonly Request[];
  readonly choices: readonly FreeChoice[];
  readonly chat: ChatLog;
  /** Wishes the office refused today: only a count is kept, never the words. */
  readonly refused: { readonly day: string; readonly count: number };
}

export const EMPTY_STATE: FreeTimeState = {
  diaries: [],
  wants: [],
  requests: [],
  choices: [],
  chat: [],
  refused: { day: "", count: 0 },
};

export interface FreeTimeStore {
  read(): FreeTimeState;
  write(state: FreeTimeState): void;
}

export class MemoryFreeTimeStore implements FreeTimeStore {
  #state: FreeTimeState = EMPTY_STATE;
  read(): FreeTimeState {
    return this.#state;
  }
  write(state: FreeTimeState): void {
    this.#state = state;
  }
}

const isArray = (value: unknown): value is unknown[] => Array.isArray(value);

/** A small file in the office's own folder (`free-time.json`). A missing or damaged file means empty. */
export class FileFreeTimeStore implements FreeTimeStore {
  readonly #path: string;
  constructor(path: string) {
    this.#path = path;
  }

  read(): FreeTimeState {
    try {
      const raw: unknown = JSON.parse(readFileSync(this.#path, "utf8"));
      if (typeof raw !== "object" || raw === null) return EMPTY_STATE;
      const value = raw as Record<string, unknown>;
      const refused = value.refused as FreeTimeState["refused"] | undefined;
      return {
        diaries: isArray(value.diaries) ? (value.diaries as FreeTimeState["diaries"]) : [],
        wants: isArray(value.wants) ? (value.wants as FreeTimeState["wants"]) : [],
        requests: isArray(value.requests) ? (value.requests as FreeTimeState["requests"]) : [],
        choices: isArray(value.choices) ? (value.choices as FreeTimeState["choices"]) : [],
        chat: isArray(value.chat) ? (value.chat as FreeTimeState["chat"]) : [],
        refused: typeof refused?.count === "number" ? refused : EMPTY_STATE.refused,
      };
    } catch {
      return EMPTY_STATE;
    }
  }

  write(state: FreeTimeState): void {
    mkdirSync(dirname(this.#path), { recursive: true, mode: 0o700 });
    const temp = `${this.#path}.tmp`;
    writeFileSync(temp, JSON.stringify(state));
    renameSync(temp, this.#path);
  }
}
