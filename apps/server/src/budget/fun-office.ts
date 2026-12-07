import { WorkTally, type Persona, type SeatedMember } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { EventLog } from "../event-log/event-log.ts";
import { anthropicWriter } from "./anthropic-writer.ts";
import { FunClock, currentStar } from "./fun-clock.ts";
import { FunDesk, type Writer } from "./fun-desk.ts";
import { budgetReport, contestView, type BudgetReport } from "./report.ts";
import { SqliteSpendLedger } from "./sqlite-spend-ledger.ts";

export interface FunOfficeDeps {
  readonly key: string;
  readonly dbPath: string;
  readonly team: readonly SeatedMember[];
  readonly log: EventLog;
  readonly bus: EventBus<OfficeMessage>;
  readonly now: () => number;
  /** The model writer; left out, the real one is built from the key. */
  readonly writer?: Writer;
}

export interface FunOffice {
  readonly desk: FunDesk;
  readonly report: () => BudgetReport;
  /** Run from the office's ticker: the star on Mondays, thoughts in the evening. */
  tick(): Promise<void>;
  stop(): void;
}

/** Wires the fun budget together once a key is set. Without a key the office never builds any of it. */
export function startFunOffice(deps: FunOfficeDeps): FunOffice {
  const ledger = SqliteSpendLedger.open(deps.dbPath);
  const personas = new Map<string, Persona>(
    deps.team.map((m) => [m.agentId, { name: m.name ?? m.title, title: m.title, role: m.role }]),
  );
  const roster = deps.team.map((m) => m.agentId);
  const changed = () => {
    deps.bus.publish({ kind: "budget_changed" });
  };
  const star = () => currentStar(ledger, deps.now());
  const desk = new FunDesk({
    writer: deps.writer ?? anthropicWriter(deps.key),
    ledger,
    persona: (id) => personas.get(id),
    now: deps.now,
    star,
    onSpent: changed,
  });
  const clock = new FunClock({
    desk,
    ledger,
    events: () => deps.log.replay(),
    roster,
    now: deps.now,
    say: (line) => {
      deps.bus.publish({ kind: "office_said", line });
      changed();
    },
    // Work tokens for a past week, replayed from the notes; the clock asks once per Monday, so this is cheap.
    weekTokens: (monday) => {
      const tally = new WorkTally();
      for (const event of deps.log.replay()) tally.add(event);
      return tally.weekTotals(monday);
    },
  });
  return {
    desk,
    report: () =>
      budgetReport({ ledger, roster, now: deps.now, star, contest: () => contestView(clock.contest()) }),
    tick: () => clock.tick(),
    stop: () => {
      ledger.close();
    },
  };
}
