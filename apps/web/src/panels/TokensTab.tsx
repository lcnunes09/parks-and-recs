import {
  dayWords,
  k,
  modelLine,
  nameOf,
  NO_MODEL_RULES,
  NO_PLAN,
  NO_WORK,
  onlyCloud,
  planMeterCard,
  shiftLines,
  walletOf,
  type Budget,
  type ModelRules,
  type PlanMeterCard,
  type PlanView,
  type WorkView,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { ModelChip } from "./ModelRule.tsx";
import { ThreadsUsingMost } from "./ThreadsUsingMost.tsx";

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
 * The Tokens tab (prototype v6.7): first the work tokens your agents used on your Claude plan, counted from Claude
 * Code's session logs; then the office's own fun budget, under its own heading, with its own bars. The two are never
 * added together (spec: Work and fun are never mixed). Then the last seven days and the Models table.
 */
export function TokensTab({
  budget,
  starName,
  rows = [],
  modelRules = NO_MODEL_RULES,
  work = NO_WORK,
  plan = NO_PLAN,
  now = Date.now(),
  onSelect = () => undefined,
}: {
  readonly budget: Budget;
  readonly starName?: string;
  /** The team, for the Work and Models tables. Left out, no tables. */
  readonly rows?: readonly AgentRow[];
  readonly modelRules?: ModelRules;
  /** Work tokens per agent and per day, sent by the office. */
  readonly work?: WorkView;
  /** The plan meter's last reading (show-work-tokens). */
  readonly plan?: PlanView;
  /** The page's clock, so a reading whose window has reset reads "unknown". */
  readonly now?: number;
  /** Opens an agent's card, from a thread in "Threads using the most". */
  readonly onSelect?: (agentId: string) => void;
}) {
  return (
    <section className="page tokens">
      <h2>Tokens</h2>
      <WorkTable rows={rows} work={work} budget={budget} plan={plan} now={now} />
      <ThreadsUsingMost work={work} rows={rows} onSelect={onSelect} />
      <FunBudget budget={budget} starName={starName} />
      <LastWeekContest budget={budget} rows={rows} />
      <DaysTable budget={budget} work={work} />
      <p className="lede">Times use this computer&apos;s time zone.</p>
      <ModelsTable rows={rows} rules={modelRules} />
    </section>
  );
}

/** One row per agent: work today and this week, and its fun wallet beside it (never added in). */
function WorkTable({
  rows,
  work,
  budget,
  plan,
  now,
}: {
  readonly rows: readonly AgentRow[];
  readonly work: WorkView;
  readonly budget: Budget;
  readonly plan: PlanView;
  readonly now: number;
}) {
  const workOf = (row: AgentRow) => work.agents[row.agentId] ?? row.work;
  const nobodyReported = rows.every((row) => workOf(row) === undefined);
  const missing = nobodyReported ? "—" : "Not reported";
  const funOff = rows.every((row) => walletOf(budget, row.agentId) === undefined);
  const cloudOnly = onlyCloud(rows);
  const total = rows.reduce(
    (sum, row) => ({
      today: sum.today + (workOf(row)?.today ?? 0),
      week: sum.week + (workOf(row)?.week ?? 0),
    }),
    { today: 0, week: 0 },
  );
  return (
    <section className="work" aria-label="Work tokens">
      <h3>Work tokens</h3>
      <p className="lede">
        What each agent used on your Claude plan, read from Claude Code&apos;s session logs on your computers
        and in the cloud. Counts only: no prompts, replies or code.
      </p>
      {nobodyReported && rows.length > 0 && <p className="nonote">Nothing has reported tokens yet.</p>}
      <div className="kpis">
        <PlanMeter card={planMeterCard(plan, "fiveHour", now, cloudOnly)} />
        <PlanMeter card={planMeterCard(plan, "sevenDay", now, cloudOnly)} />
        <PlanMeter card={planMeterCard(plan, "sevenDayFable", now, cloudOnly)} />
      </div>
      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="board">
            <thead>
              <tr>
                <th scope="col">Agent</th>
                <th scope="col" className="num">
                  Today
                </th>
                <th scope="col" className="num">
                  This week
                </th>
                <th scope="col" className="num">
                  Fun today
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const used = workOf(row);
                return (
                  <tr key={row.agentId}>
                    <th scope="row">{nameOf(row)}</th>
                    <td className="num">{used === undefined ? missing : k(used.today)}</td>
                    <td className="num">{used === undefined ? missing : k(used.week)}</td>
                    <td className="num">{walletOf(budget, row.agentId) ?? (funOff ? "—" : "Off")}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Whole team</th>
                <td className="num">{k(total.today)}</td>
                <td className="num">{k(total.week)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="lede">
        Tokens, not dollars: on a Max plan a token has no fixed price. A few background calls Claude Code does
        not log are not included.
      </p>
    </section>
  );
}

/** One plan limit as Claude Code last reported it: "42%" with a bar, or "unknown" and how it fills in. */
function PlanMeter({ card }: { readonly card: PlanMeterCard }) {
  return (
    <div className={card.value === "unknown" ? "kpi line" : "kpi"}>
      <small>{card.label}</small>
      <strong className={card.quiet === true ? "quiet" : undefined}>
        {card.value === "unknown" ? <span className="unk">unknown</span> : card.value}
      </strong>
      {card.percent !== undefined && (
        <span
          className="bar"
          role="meter"
          aria-label={card.label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={card.percent}
        >
          <i
            style={{
              width: `${String(card.percent)}%`,
              background: card.percent > 80 ? "#e8541a" : "#2f6f4f",
            }}
          />
        </span>
      )}
      <p>{card.note}</p>
    </div>
  );
}

/** The office's own fun budget: three bars and this month, or how to turn it on. */
function FunBudget({ budget, starName }: { readonly budget: Budget; readonly starName: string | undefined }) {
  if (!budget.on || budget.today === undefined) {
    return (
      <section className="fun" aria-label="Fun budget">
        <h3>Fun budget</h3>
        <p className="lede">The fun budget is off.</p>
        <p>
          Office life (needs, walking, chat) costs nothing and keeps working. To let agents write their own
          lines, evening thoughts and the Agent of the Week&apos;s thank-you, add a fun key to the
          office&apos;s settings file. The install guide shows how, with a monthly limit.
        </p>
      </section>
    );
  }
  const { today } = budget;
  return (
    <section className="fun" aria-label="Fun budget">
      <h3>Fun budget</h3>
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
    </section>
  );
}

const NO_STAR_WORDS = {
  "one-sided": "No Agent of the Week: one teammate did nearly all the work.",
  "too-few": "No Agent of the Week: fewer than two teammates had a full week of work.",
} as const;

const hoursAndMinutes = (minutes: number) =>
  minutes < 60
    ? `${String(minutes)} min`
    : `${String(Math.floor(minutes / 60))} h${minutes % 60 === 0 ? "" : ` ${String(minutes % 60)} min`}`;

/**
 * How last week's Agent of the Week was decided (fairer-agent-of-the-week): each teammate's working time, working
 * turns and days, and work tokens when they were known; the ★ on the winner, or the reason nobody won.
 */
function LastWeekContest({ budget, rows }: { readonly budget: Budget; readonly rows: readonly AgentRow[] }) {
  const { contest } = budget;
  if (!budget.on || contest === undefined || contest.rows.length === 0) return null;
  const nameFor = (agentId: string) => {
    const found = rows.find((r) => r.agentId === agentId);
    return found === undefined ? agentId : nameOf(found);
  };
  const headline =
    contest.winner !== undefined
      ? `${nameFor(contest.winner)} got the ★ for last week.`
      : NO_STAR_WORDS[contest.reason ?? "too-few"];
  return (
    <section className="contest" aria-label="Last week's Agent of the Week">
      <h3>Last week&apos;s Agent of the Week</h3>
      <p className="lede">{headline}</p>
      <div className="table-wrap">
        <table className="board" aria-label="Last week's contest">
          <thead>
            <tr>
              <th scope="col">Agent</th>
              <th scope="col" className="num">
                Working time
              </th>
              <th scope="col" className="num">
                Working turns
              </th>
              <th scope="col" className="num">
                Days
              </th>
              {contest.tokensKnown && (
                <th scope="col" className="num">
                  Work tokens
                </th>
              )}
              <th scope="col" className="num">
                Share
              </th>
            </tr>
          </thead>
          <tbody>
            {contest.rows.map((r) => (
              <tr key={r.agentId}>
                <th scope="row">
                  {nameFor(r.agentId)}
                  {r.agentId === contest.winner && " ★"}
                </th>
                <td className="num">{hoursAndMinutes(r.minutes)}</td>
                <td className="num">{r.workingTurns}</td>
                <td className="num">{r.days}</td>
                {contest.tokensKnown && <td className="num">{k(r.tokens ?? 0)}</td>}
                <td className="num">{r.percent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="lede">
        Each measure is a teammate&apos;s share of the team&apos;s week; the ★ goes to the highest average.
        Turns count when a tool was used, and a turn counts at most 30 minutes.
        {!contest.tokensKnown && " Work tokens were not known last week, so they were left out."}
      </p>
    </section>
  );
}

/** The last seven days, newest first: work tokens, and the fun columns while the fun budget is on. */
function DaysTable({ budget, work }: { readonly budget: Budget; readonly work: WorkView }) {
  const fun = budget.on ? (budget.days ?? []) : [];
  const days = [...new Set([...work.days.map((d) => d.day), ...fun.map((d) => d.day)])].sort().reverse();
  const workOn = new Map(work.days.map((d) => [d.day, d.work]));
  const funOn = new Map(fun.map((d) => [d.day, d]));
  return (
    <div className="table-wrap">
      <table className="board" aria-label="Last seven days">
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col" className="num">
              Work tokens
            </th>
            {budget.on && (
              <>
                <th scope="col" className="num">
                  Fun wallet
                </th>
                <th scope="col" className="num">
                  Growth pool
                </th>
                <th scope="col" className="num">
                  Bonus
                </th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {days.length === 0 ? (
            <tr>
              <td colSpan={budget.on ? 5 : 2}>Nothing used yet.</td>
            </tr>
          ) : (
            days.map((day) => {
              const f = funOn.get(day);
              return (
                <tr key={day}>
                  <td>{dayWords(day)}</td>
                  <td className="num">{k(workOn.get(day) ?? 0)}</td>
                  {budget.on && (
                    <>
                      <td className="num">{k(f?.fun ?? 0)}</td>
                      <td className="num">{k(f?.growth ?? 0)}</td>
                      <td className="num">{k(f?.bonus ?? 0)}</td>
                    </>
                  )}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Which model each agent works on, and where that came from (spec: model-rules). Work tokens are in the Work table
 * above; the office's own fun lines use the small model on the separate fun key.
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
