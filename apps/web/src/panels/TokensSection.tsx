import { k, NO_MODEL_RULES, partsWords, type ModelRules } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { ModelChip } from "./ModelRule.tsx";

/**
 * The card's Tokens section (spec: Tokens on the agent card): work tokens today and this week, one line per model
 * with the same chip as everywhere else (red when the model breaks the house rule), what today's number is made of,
 * and where it comes from. The fun wallet sits on its own line: work and fun are never added together.
 */
export function TokensSection({
  row,
  rules = NO_MODEL_RULES,
}: {
  readonly row: AgentRow;
  readonly rules?: ModelRules;
}) {
  const { work } = row;
  return (
    <section className="toks" aria-label="Tokens">
      <h4>Tokens</h4>
      {work === undefined ? (
        <p className="from">No work tokens reported yet.</p>
      ) : (
        <>
          <div className="big">
            <span>
              <b>{k(work.today)}</b>
              <small>Work today</small>
            </span>
            <span>
              <b>{k(work.week)}</b>
              <small>This week</small>
            </span>
          </div>
          {work.models.length > 0 && (
            <ul>
              {work.models.map((used) => (
                <li key={used.model}>
                  <ModelChip row={{ ...row, model: used.model }} rules={rules} />
                  <span>{k(used.today)}</span>
                </li>
              ))}
            </ul>
          )}
          {work.today > 0 && <p className="parts">{partsWords(work.parts)}</p>}
          <p className="from">From the session log, counts only.</p>
        </>
      )}
      {row.wallet !== undefined && (
        <ul>
          <li>
            <span>Fun wallet (office&apos;s own key)</span>
            <span>{row.wallet}</span>
          </li>
        </ul>
      )}
    </section>
  );
}
