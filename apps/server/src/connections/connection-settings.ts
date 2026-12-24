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
  /** What this computer says about its own connection, given the projects that have reported. Left out in tests. */
  readonly scan?: (reportedProjects: readonly string[]) => ComputerScan;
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
  private scanned: { readonly at: number; readonly result: ComputerScan } | undefined;

  constructor(deps: ConnectionSettingsDeps) {
    this.deps = deps;
    this.expected = deps.book.load();
    this.told = JSON.stringify(this.view());
  }

  /** The computer's own checks, reused for half a minute. A failed look is a quiet empty one, never an error. */
  private computer(sessions: readonly SessionSource[]): ComputerScan {
    if (this.deps.scan === undefined) return NO_SCAN;
    const now = this.deps.clock.now().getTime();
    if (this.scanned !== undefined && now - this.scanned.at < SCAN_REUSE_MS) return this.scanned.result;
    let result = NO_SCAN;
    try {
      const reported = [
        ...new Set(sessions.filter((s) => s.runsIn !== "cloud").map((s) => s.project)),
      ].sort();
      result = this.deps.scan(reported);
    } catch {
      // The disk could not be read: say nothing about this computer rather than guess.
    }
    this.scanned = { at: now, result };
    return result;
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
    return { ...connections, hearing: cloudHearing(this.deps.sessions(), now) };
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
