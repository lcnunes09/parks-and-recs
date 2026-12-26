import {
  connectionRows,
  isDeviceName,
  type Clock,
  type Connections,
  cloudHearing,
  cloudSourcesFrom,
  type SessionSource,
} from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { ComputerScan } from "./computer-scan.ts";

/** How many environments you can name: a short list, not a database. */
export const MAX_ENVIRONMENTS = 20;
/** How long a named environment may be quiet before the card calls it silent (connect-every-project). */
export const SILENCE_DAYS = 3;

export interface ConnectionSettingsDeps {
  readonly book: { load(): readonly string[]; add(name: string): void };
  readonly bus: EventBus<OfficeMessage>;
  readonly clock: Clock;
  /** What the office has heard from: only where each session ran, never what it said. */
  readonly sessions: () => Iterable<SessionSource>;
  /** The signed setup line for a cloud environment, when the office has one. */
  readonly setupLine?: () => string | undefined;
  /** The shared library address as last known, so the copy for a cloud project can end with its line. */
  readonly libraryAddress?: () => string | undefined;
  /**
   * What this computer says about its own connection, given the projects that have reported. It runs apart from the
   * office (a disk walk can take many seconds on a slow drive and must never stop the office). Left out in tests.
   */
  readonly scan?: (reportedProjects: readonly string[]) => Promise<ComputerScan>;
}

/** How long a look at the computer's folders is reused, so a busy office does not read the disk on every note. */
const SCAN_REUSE_MS = 30_000;
const NO_SCAN: ComputerScan = { computerApps: [], localProjects: [], hooksOffProjects: [] };

export type AddEnvironmentResult =
  { readonly ok: true } | { readonly ok: false; readonly reason: "invalid" | "full" };

/**
 * What the Connections card shows, and the list of cloud environments you named. The office only reports what it has
 * heard: computer apps and project folders come from the computer's own checks (computer-scan.ts).
 * An environment is added only by your own tap, never because it was seen.
 */
export class ConnectionSettings {
  private readonly deps: ConnectionSettingsDeps;
  private expected: readonly string[];
  private told = "";
  private scanning = false;
  /** Whether any look has ever answered, and whether the latest one failed. */
  private answered = false;
  private lastFailed = false;
  private scanned: { readonly at: number; readonly result: ComputerScan } | undefined;

  constructor(deps: ConnectionSettingsDeps) {
    this.deps = deps;
    this.expected = deps.book.load();
    this.told = JSON.stringify(this.view());
  }

  /**
   * The computer's own checks as last known, never waiting for the disk. A look older than half a minute starts a new
   * one in the background (one at a time); when it finishes, every window is told if the card would now read
   * differently. A failed look keeps what was known and is tried again later.
   */
  private computer(sessions: readonly SessionSource[]): ComputerScan {
    const scan = this.deps.scan;
    if (scan === undefined) return NO_SCAN;
    const now = this.deps.clock.now().getTime();
    const fresh = this.scanned !== undefined && now - this.scanned.at < SCAN_REUSE_MS;
    if (!fresh && !this.scanning) {
      this.scanning = true;
      const reported = [
        ...new Set(sessions.filter((s) => s.runsIn !== "cloud").map((s) => s.project)),
      ].sort();
      // The attempt counts from now even when it fails, so a broken disk is not retried on every note.
      this.scanned = { at: now, result: this.scanned?.result ?? NO_SCAN };
      let looking: Promise<ComputerScan>;
      try {
        looking = scan(reported);
      } catch (error) {
        looking = Promise.reject(error instanceof Error ? error : new Error("scan failed"));
      }
      void looking
        .then(
          (result) => {
            this.scanned = { at: this.deps.clock.now().getTime(), result };
            this.answered = true;
            this.lastFailed = false;
          },
          () => {
            // The disk could not be read: say nothing new about this computer rather than guess. The next look waits
            // half a minute from now (not from when this one started), so a hung disk is not tried back to back.
            this.scanned = { at: this.deps.clock.now().getTime(), result: this.scanned?.result ?? NO_SCAN };
            this.lastFailed = true;
          },
        )
        .then(() => {
          this.scanning = false;
          this.refresh();
        })
        .catch(() => {
          this.scanning = false;
        });
    }
    return this.scanned?.result ?? NO_SCAN;
  }

  /** Says so while this computer's own look has not answered, so the card never claims everything is connected early. */
  private thisComputerState(): { thisComputer?: "checking" | "unreadable" } {
    if (this.deps.scan === undefined || this.answered) return {};
    return { thisComputer: this.lastFailed ? "unreadable" : "checking" };
  }

  view(): Connections {
    const all = [...this.deps.sessions()];
    const sources = cloudSourcesFrom(all);
    const computer = this.computer(all);
    const setupLine = this.deps.setupLine?.();
    const libraryAddress = this.deps.libraryAddress?.();
    const now = this.deps.clock.now().getTime();
    const connections = connectionRows({
      now,
      silenceDays: SILENCE_DAYS,
      computerApps: computer.computerApps,
      localProjects: computer.localProjects,
      reportedProjects: [...new Set(all.filter((s) => s.runsIn !== "cloud").map((s) => s.project))],
      hooksOffProjects: computer.hooksOffProjects,
      expectedEnvironments: this.expected,
      environmentLastHeard: sources.environmentLastHeard,
      seenEnvironments: sources.seenEnvironments,
      cloudProjects: sources.cloudProjects,
      cloudProjectsStatingName: sources.cloudProjectsStatingName,
      ...(setupLine === undefined ? {} : { setupLine }),
      ...(libraryAddress === undefined ? {} : { libraryAddress }),
    });
    // Counts of what cloud threads were heard in the last hour, so a thread that is missing can be told from one that never came.
    return {
      ...connections,
      hearing: cloudHearing(this.deps.sessions(), now),
      ...this.thisComputerState(),
    };
  }

  addEnvironment(input: string): AddEnvironmentResult {
    const name = input.trim();
    // The same plain-name rule the reporter's own environment name follows, so a named one can match what it sends.
    if (name === "" || name.length > 60 || !isDeviceName(name)) return { ok: false, reason: "invalid" };
    if (this.expected.includes(name)) return { ok: true };
    if (this.expected.length >= MAX_ENVIRONMENTS) return { ok: false, reason: "full" };
    this.deps.book.add(name);
    this.expected = [...this.expected, name];
    this.refresh();
    return { ok: true };
  }

  /** Tells every window when what it would show has changed: not for seconds of chatter. */
  refresh(): void {
    const now = JSON.stringify(this.view());
    if (now === this.told) return;
    this.told = now;
    this.deps.bus.publish({ kind: "connections_changed" });
  }
}
