import type { Connections, PullRequestReading } from "@parks-and-recs/core";
import {
  nameOf,
  type FreeTimeView,
  NO_MODEL_RULES,
  NO_PLAN,
  planLineWords,
  towerRow,
  type CodeResult,
  type LocalFunView,
  type HiddenByChoice,
  type ModelRules,
  type OfficeCodeView,
  type PlanView,
  type ReleasesView,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { JobTag } from "./JobTag.tsx";
import { Avatar } from "./Avatar.tsx";
import { BadgeIcon, OutsideToolChip } from "./HarnessIcons.tsx";
import { runBadge } from "../office-model/index.ts";
import { OfficeCodeCard, type OfficeCodeActions } from "./OfficeCodeCard.tsx";
import { ReleasesTable } from "./ReleasesTable.tsx";
import { GithubReadCard } from "./GithubReadCard.tsx";
import { ConnectionsCard } from "./ConnectionsCard.tsx";
import { releaseLines } from "../office-model/release-connect.ts";
import { LocalFunCard, type LocalFunActions } from "./LocalFunCard.tsx";
import { HearingLine } from "./HearingLine.tsx";
import { ModelChip, ModelRulesPanel, type ModelAction } from "./ModelRule.tsx";

export interface ControlTowerTabProps {
  readonly rows: readonly AgentRow[];
  readonly now: number;
  readonly onSelect: (agentId: string) => void;
  /** Your model approvals and open alerts (spec: model-rules). */
  readonly modelRules?: ModelRules;
  /** Remove on a standing approval. */
  readonly onModelAction?: ModelAction;
  /** Whether the office's status line is on, for the plan meter line (show-work-tokens). */
  readonly plan?: PlanView;
  /** The Office code card's state (join-with-office-code). Left out, there is no card. */
  readonly officeCode?: OfficeCodeView;
  readonly officeCodeActions?: OfficeCodeActions;
  readonly codeResult?: CodeResult | undefined;
  /** Local fun on this computer (local-fun-writer). Left out by an older office, there is no card. */
  readonly localFun?: LocalFunView | undefined;
  readonly localFunActions?: LocalFunActions;
  /** "See request" in the Free-time log. */
  readonly onSeeRequest?: (id: string) => void;
  /** The last Local fun switch could not be saved. */
  readonly localFunFailed?: boolean;
  /** What free agents chose lately (the Free-time log under the Local fun card). */
  readonly freeTime?: FreeTimeView;
  /** A phone shows the card without Show or Copy. */
  readonly phone?: boolean;
  /** Rosa's releases: the Releases table shows each project she may release. Left out, there is no table. */
  readonly releases?: ReleasesView;
  /** Check again on a project's install status (a quiet press; it publishes nothing). */
  readonly onCheckInstall?: (repo: string) => void;
  readonly onOpenReleaseBoard?: () => void;
  /** Opens a project's connect card from its line in the Connections card. */
  readonly onOpenConnect?: (repo: string) => void;
  /** Which repositories the office reads pull requests from. Left out, there is no card. */
  readonly githubReading?: PullRequestReading;
  /** What is and is not connected (connect-every-project). Left out, there is no card. */
  readonly connections?: Connections;
  /** Puts a cloud environment on your list. Left out, the card offers no Add. */
  readonly onAddEnvironment?: (name: string) => void;
  /** What you named your projects, so the line about cloud threads uses your names. */
  readonly projectNames?: Readonly<Record<string, string>>;
  /** The projects your choice in the Threads panel is hiding, so the line can say so. */
  readonly hiddenByChoice?: HiddenByChoice;
}

/**
 * Every agent's harness at a glance: where it runs, model, permission mode, tools, what needs your OK and when
 * the office last heard from it. Same table shape as the Board, in roster order so rows do not jump around.
 */
export function ControlTowerTab({
  rows,
  now,
  onSelect,
  modelRules = NO_MODEL_RULES,
  onModelAction,
  plan = NO_PLAN,
  officeCode,
  officeCodeActions,
  codeResult,
  localFun,
  localFunActions,
  onSeeRequest,
  localFunFailed = false,
  freeTime,
  phone = false,
  releases,
  onCheckInstall,
  onOpenReleaseBoard,
  onOpenConnect,
  githubReading,
  connections,
  onAddEnvironment,
  projectNames = {},
  hiddenByChoice = { projects: [], threads: 0 },
}: ControlTowerTabProps) {
  const titleOf = (agentId: string) => rows.find((r) => r.agentId === agentId)?.title ?? agentId;
  return (
    <section className="page">
      <h2>Control tower</h2>
      <p className="rule plan-line">{planLineWords(plan)}</p>
      {officeCode !== undefined && (
        <OfficeCodeCard
          view={officeCode}
          result={codeResult}
          phone={phone}
          {...(officeCodeActions ? { actions: officeCodeActions } : {})}
        />
      )}
      {localFun !== undefined && (
        <LocalFunCard
          view={localFun}
          now={now}
          phone={phone}
          failed={localFunFailed}
          agentName={(id) => {
            const row = rows.find((r) => r.agentId === id);
            return row === undefined ? id : nameOf(row);
          }}
          {...(freeTime ? { freeTime } : {})}
          {...(localFunActions ? { actions: localFunActions } : {})}
          {...(onSeeRequest ? { onSeeRequest } : {})}
        />
      )}
      {githubReading !== undefined && <GithubReadCard reading={githubReading} />}
      {connections?.hearing !== undefined && (
        <HearingLine
          hearing={connections.hearing}
          names={projectNames}
          hiddenByChoice={hiddenByChoice}
          now={now}
        />
      )}
      {connections !== undefined && (
        <ConnectionsCard
          connections={connections}
          now={now}
          phone={phone}
          {...(onAddEnvironment ? { onAddEnvironment } : {})}
          {...(releases === undefined
            ? {}
            : {
                release: {
                  lines: releaseLines(releases.connecting, releases.projects),
                  ...(onOpenConnect === undefined ? {} : { onOpen: onOpenConnect }),
                },
              })}
        />
      )}
      <ModelRulesPanel rows={rows} rules={modelRules} onModelAction={onModelAction} />
      <p className="lede">
        How each agent is set up to work: standing rules, not what is happening now. What waits for you right
        now is in Needs you. Click a name for its card.
      </p>
      <div className="table-wrap">
        <table className="board tower">
          <thead>
            <tr>
              <th scope="col">Agent</th>
              <th scope="col">Runs on</th>
              <th scope="col">Model</th>
              <th scope="col">Permission mode</th>
              <th scope="col">Can use</th>
              <th scope="col">Asks you before</th>
              <th scope="col">Last heard</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const facts = towerRow(row, titleOf, now);
              return (
                <tr key={row.agentId} className={facts.quiet ? "quiet" : undefined}>
                  <th scope="row">
                    <span className="who">
                      <Avatar row={row} />
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(row.agentId);
                        }}
                      >
                        {nameOf(row)}
                      </button>
                      <JobTag row={row} />
                      <OutsideToolChip row={row} />
                    </span>
                  </th>
                  <td>
                    <span className="runs-on">
                      <BadgeIcon badge={runBadge(row, titleOf)} />
                      {facts.runsOn}
                    </span>
                  </td>
                  <td>
                    <ModelChip row={row} rules={modelRules} fallback={facts.model} />
                  </td>
                  <td>{facts.mode}</td>
                  <td>
                    {facts.tools.length > 1 ? (
                      <details className="tools">
                        <summary>{`${String(facts.tools.length)} tools`}</summary>
                        {facts.tools.join(", ")}
                      </details>
                    ) : facts.tools.length === 1 ? (
                      facts.tools[0]
                    ) : (
                      facts.canUse
                    )}
                  </td>
                  <td>
                    {facts.asks.length === 0 ? (
                      facts.needsOk
                    ) : (
                      <ul className="asks" aria-label={`${nameOf(row)} asks you before`}>
                        {facts.asks.map((ask) => (
                          <li key={ask}>{ask}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td>{facts.lastHeard}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {releases !== undefined && onOpenReleaseBoard !== undefined && (
        <ReleasesTable
          view={releases}
          onOpenBoard={onOpenReleaseBoard}
          {...(onCheckInstall === undefined ? {} : { onCheckInstall })}
        />
      )}
    </section>
  );
}
