import { join } from "node:path";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { Writer } from "../budget/fun-desk.ts";
import { settingOf } from "../relay/relay-collector.ts";
import { ChooseWriter } from "./choose-writer.ts";
import { SqliteLocalCalls } from "./local-calls.ts";
import { LocalFun } from "./local-fun.ts";
import { LocalHealth } from "./local-health.ts";
import { FileLocalSettings } from "./local-settings.ts";
import type { WishAsker } from "../free-time/free-time.ts";
import { LocalWriter, type FetchLike } from "./local-writer.ts";

export const DEFAULT_LOCAL_URL = "http://127.0.0.1:11435";
export const DEFAULT_LOCAL_MODEL = "qwen3:14b";
/** A starting cap; the speed test in docs/local-fun.md is what settles it. */
export const DEFAULT_DAILY_CAP = 300;
const TIMEOUT_MS = 20_000;

/** The address, model name and daily cap from office.env. None of them is a secret. */
export function localFunSettingsFrom(officeEnv: string): { url: string; model: string; dailyCap: number } {
  const cap = settingOf(officeEnv, "LOCAL_DAILY_CAP");
  const parsed = cap !== undefined && /^\d{1,6}$/.test(cap) ? Number(cap) : 0;
  return {
    url: settingOf(officeEnv, "LOCAL_LLM_URL") ?? DEFAULT_LOCAL_URL,
    model: settingOf(officeEnv, "LOCAL_LLM_MODEL") ?? DEFAULT_LOCAL_MODEL,
    dailyCap: parsed > 0 ? parsed : DEFAULT_DAILY_CAP,
  };
}

export interface StartLocalFunDeps {
  readonly home: string;
  readonly dbPath: string;
  readonly officeEnv: string;
  readonly bus: EventBus<OfficeMessage>;
  readonly now: () => number;
  readonly fetch?: FetchLike;
}

export interface StartedLocalFun {
  readonly local: LocalFun;
  /** Given the paid writer (if any), the writer the fun desk uses: paid and local, by the owner's switch and mode. */
  /** Asks the local model for one free-time wish (local-free-time-choices). Never the paid model. */
  readonly asker: WishAsker;
  readonly chooseWriter: (paid: Writer | undefined) => Writer;
  stop(): void;
}

/** Puts Local fun together for this computer. Nothing is called until the owner turns the switch on. */
export function startLocalFun(deps: StartLocalFunDeps): StartedLocalFun {
  const { url, model, dailyCap } = localFunSettingsFrom(deps.officeEnv);
  const fetch: FetchLike = deps.fetch ?? ((address, init) => globalThis.fetch(address, init));
  const calls = SqliteLocalCalls.open(deps.dbPath);
  const local = new LocalFun({
    settings: new FileLocalSettings(join(deps.home, "local-fun.json")),
    health: new LocalHealth({ fetch, url, model, now: deps.now }),
    calls,
    dailyCap,
    model,
    now: deps.now,
    // Windows learn of a change the same way they learn of spending.
    changed: () => {
      deps.bus.publish({ kind: "budget_changed" });
    },
  });
  const localWriter = new LocalWriter({ fetch, url, model, timeoutMs: TIMEOUT_MS });
  return {
    local,
    asker: localWriter,
    chooseWriter: (paid) => new ChooseWriter({ paid, local: localWriter, gate: local }),
    stop: () => {
      calls.close();
    },
  };
}
