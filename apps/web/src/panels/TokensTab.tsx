import {
  dayWords,
  k,
  modelLine,
  nameOf,
  NO_MODEL_RULES,
  shiftLines,
  type Budget,
  type ModelRules,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { ModelChip } from "./ModelRule.tsx";

interface KpiProps {
  readonly label: string;
  readonly used: number;
  readonly total: number;
  readonly colour: string;
  readonly note: string;
}

/** One card: "12.4k / 80k" with a bar that matches it. */
function Kpi({ label, used, total, colour, note }: KpiProps) {
  const share = total === 0 ? 0 : Math.min(100, (used / total) * 100);
  return (
    <div className="kpi">
      <small>{label}</small>
      <strong>
        {k(used)} <span className="of">/ {k(total)}</span>
      </strong>
      <span
        className="bar"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={used}
      >
        <i style={{ width: `${String(share)}%`, background: colour }} />
      </span>
      <p>{note}</p>
    </div>
  );
}

/**
 * The Tokens tab (prototype v9): today's fun wallets, growth pool and bonus with bars, this month's fun use and the
 * last seven days. Numbers only, sent by the office. Work tokens from your Claude plan are not counted here.
 */
export function TokensTab({
  budget,
  starName,
  rows = [],
  modelRules = NO_MODEL_RULES,
}: {
  readonly budget: Budget;
  readonly starName?: string;
  /** The team, for the Models table (spec: model-rules). Left out, no table. */
  readonly rows?: readonly AgentRow[];
  readonly modelRules?: ModelRules;
}) {
  const models = <ModelsTable rows={rows} rules={modelRules} />;
  if (!budget.on || budget.today === undefined) {
    return (
      <section className="page tokens">
        <h2>Tokens today</h2>
        <p className="lede">The fun budget is off.</p>
        <p>
          Office life (needs, walking, chat) costs nothing and keeps working. To let agents write their own
          lines, evening thoughts and the Agent of the Week&apos;s thank-you, add a fun key to the
          office&apos;s settings file. The install guide shows how, with a monthly limit.
        </p>
        {models}
      </section>
    );
  }
  const { today } = budget;
  return (
    <section className="page tokens">
      <h2>Tokens today</h2>
      <p className="lede">
        Office life (needs, walking, animations) costs nothing. Only these three budgets use the fun key.
      </p>
      <div className="kpis">
        <Kpi
          label="Fun wallet, whole team"
          used={today.fun}
          total={today.funTotal}
          colour="#4f9a62"
          note="10k per agent per day, resets at midnight. Chat between agents comes from here."
        />
        <Kpi
          label="Growth pool"
          used={today.growth}
          total={today.growthTotal}
          colour="#2e9a95"
          note="Evening thoughts from the agents that worked today."
        />
        <Kpi
          label="Agent of the Week bonus"
          used={today.bonus}
          total={today.bonusTotal}
          colour="#e0b021"
          note={starName === undefined ? "No Agent of the Week yet." : `${starName} ★, one time only.`}
        />
        <div className="kpi">
          <small>This month</small>
          <strong>{k(today.month)}</strong>
          <p>Fun tokens used since the 1st.</p>
        </div>
      </div>
      <div className="table-wrap">
        <table className="board">
          <thead>
            <tr>
              <th>Day</th>
              <th className="num">Fun wallet</th>
              <th className="num">Growth pool</th>
              <th className="num">Bonus</th>
            </tr>
          </thead>
          <tbody>
            {(budget.days ?? []).length === 0 ? (
              <tr>
                <td colSpan={4}>Nothing used yet.</td>
              </tr>
            ) : (
              [...(budget.days ?? [])].reverse().map((day) => (
                <tr key={day.day}>
                  <td>{dayWords(day.day)}</td>
                  <td className="num">{k(day.fun)}</td>
                  <td className="num">{k(day.growth)}</td>
                  <td className="num">{k(day.bonus)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="lede">Times use this computer&apos;s time zone.</p>
      {models}
    </section>
  );
}

/**
 * Which model each agent works on, and where that came from (spec: model-rules). Work tokens are counted by your
 * Claude plan, not here; the office's own fun lines use the small model on the separate fun key.
 */
function ModelsTable({ rows, rules }: { readonly rows: readonly AgentRow[]; readonly rules: ModelRules }) {
  if (rows.length === 0) return null;
  return (
    <section className="models" aria-label="Models">
      <h3>Models</h3>
      <div className="table-wrap">
        <table className="board">
          <thead>
            <tr>
              <th scope="col">Agent</th>
              <th scope="col">Model</th>
              <th scope="col">Where it comes from</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.agentId}>
                <th scope="row">{nameOf(row)}</th>
                <td>
                  <ModelChip row={row} rules={rules} fallback="Not reported" />
                </td>
                <td>{[modelLine(row, rules), ...shiftLines(row, rules)].join(" · ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="lede">Fun lines: Haiku 5.5, on the office&apos;s own key.</p>
    </section>
  );
}
