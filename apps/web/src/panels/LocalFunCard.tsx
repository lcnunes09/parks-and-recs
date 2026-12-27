import { useEffect, useState, type ReactNode } from "react";
import { agoWords } from "@parks-and-recs/core";
import {
  chipWords,
  notAvailableWords,
  notShownWords,
  requestsShown,
  treatmentWords,
  type FreeTimeLogRow,
  type FreeTimeView,
  type LocalChip,
  type LocalFunChange,
  type LocalFunView,
} from "../office-model/index.ts";

/** What the card can ask the office to do. Left out (as in tests), the card only shows its state. */
export interface LocalFunActions {
  /** Moves one switch: Local fun, the mode, or free-time choices. */
  readonly change: (change: LocalFunChange) => void;
  /** The Check button: the office asks the service whether it answers and has the model. */
  readonly check: () => void;
}

export interface LocalFunCardProps {
  readonly view: LocalFunView;
  readonly now: number;
  readonly actions?: LocalFunActions;
  /** A phone shows one column with the chip under the title and tall controls. */
  readonly phone?: boolean;
  /** The last switch could not be saved by the office. */
  readonly failed?: boolean;
  /** What free agents chose lately. Left out by an older office, and then the log is simply not drawn. */
  readonly freeTime?: FreeTimeView;
  /** Turns an agent id into the name people know; an id nobody knows is shown as it is. */
  readonly agentName?: (id: string) => string;
  /** "See request" in the log: move to that entry in the Requests group and ring it. */
  readonly onSeeRequest?: (id: string) => void;
}

/** The log shows this many rows first, and "See more" opens the rest (the office keeps fifty). */
const LOG_FIRST = 5;
const SAME = (id: string): string => id;
const SHOWN_SHAPE = { as_written: "✓", filed_as_request: "✉", not_shown: "–" } as const;

/** One small shape per state, so the chip reads without colour. The word carries the meaning. */
const SHAPE: Record<LocalChip, string> = { off: "○", ready: "●", writing: "✎", unavailable: "!" };
const ROUTINE = "Agents are back to their usual routine.";

function Switch({
  label,
  on,
  disabled = false,
  onPress,
}: {
  readonly label: string;
  readonly on: boolean;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="local-switch"
      disabled={disabled}
      onClick={onPress}
    />
  );
}

/**
 * The Local fun card on the Control tower (section 33 of the Team Area Threads design): the state chip, the main
 * switch (turning on goes through a short "what it will and never will do" panel; turning off is one click), how it
 * works with the paid model, the facts, Check and the setup guide, and the second switch for free-time choices.
 * Everything is off until the owner turns it on, and nothing here is ever red: a stopped service is amber.
 */
export function LocalFunCard({
  view,
  now,
  actions,
  phone = false,
  failed = false,
  freeTime,
  agentName = SAME,
  onSeeRequest,
}: LocalFunCardProps) {
  const [asking, setAsking] = useState(false);
  const [routine, setRoutine] = useState(false);
  const [guide, setGuide] = useState(false);
  // One quiet announcement per settled state; the short Writing flicker is never read out.
  const [announced, setAnnounced] = useState<LocalChip>(view.chip);
  useEffect(() => {
    if (view.chip !== "writing") setAnnounced(view.chip);
  }, [view.chip]);
  const change = (patch: LocalFunChange) => {
    actions?.change(patch);
  };
  const turnOff = (patch: LocalFunChange) => {
    setRoutine(true);
    change(patch);
  };
  const why = view.chip === "unavailable" ? notAvailableWords(view.reason, view.model) : undefined;
  const lines = `${String(view.today)} ${view.today === 1 ? "line" : "lines"}`;
  const checked = view.checkedAt === undefined ? "Never" : agoWords(view.checkedAt, now);
  const greyed = view.on ? "" : " greyed";

  return (
    <section
      className={`office-code local-fun${phone ? " phone" : ""}${view.on ? "" : " off"}`}
      aria-label="Local fun"
    >
      <div className="local-top">
        <h3>Local fun</h3>
        <span
          className="local-chip"
          data-state={view.chip}
          data-label={`Local fun state: ${chipWords(view.chip)}`}
        >
          <i aria-hidden="true">{SHAPE[view.chip]}</i>
          {chipWords(view.chip)}
        </span>
        <span className="sr-only" aria-live="polite" data-testid="local-fun-announce">
          {`Local fun: ${chipWords(announced)}`}
        </span>
        <Switch
          label="Local fun"
          on={view.on}
          onPress={() => {
            if (view.on) turnOff({ on: false });
            else {
              setRoutine(false);
              setAsking(true);
            }
          }}
        />
      </div>
      <p className="hint">
        The agents' free-time lines are written by a model that runs on this computer, free.
      </p>
      <div className="local-lock" role="note" aria-label="Closed off, always">
        <span aria-hidden="true">🔒</span>
        <div>
          <b>Closed off, always.</b>
          <ul>
            <li>
              Only talks to a service on this computer. The setup guide gives it no internet and no access to
              your folders.
            </li>
            <li>What they say only plays out in the office.</li>
            <li>Requests are only ever answers; nothing is done on its own.</li>
          </ul>
          No setting changes this.
        </div>
      </div>
      {asking && !view.on && (
        <div className="local-pop" role="group" aria-label="Before you turn this on">
          <h4>Before you turn this on</h4>
          <b>It will</b>
          <ul>
            <li>write the agents' chat lines, thoughts and invites on this computer</li>
            <li>let free agents say in their own words what they want to do, if you also turn that on</li>
            <li>use your computer's graphics card while it writes</li>
            <li>start in "Back up the paid model" mode</li>
          </ul>
          <b>It never will</b>
          <ul>
            <li>use the internet, or see your files, code or projects</li>
            <li>carry out anything it writes; lines are only shown</li>
            <li>start by itself; you run the setup, and you can stop it any time</li>
          </ul>
          <p className="code-actions">
            <button
              type="button"
              className="primary"
              onClick={() => {
                setAsking(false);
                change({ on: true });
              }}
            >
              Turn on
            </button>
            <button
              type="button"
              onClick={() => {
                setAsking(false);
              }}
            >
              Not now
            </button>
          </p>
        </div>
      )}
      <fieldset
        className={`local-modes${greyed}`}
        role="radiogroup"
        aria-label="How it works with the paid model"
      >
        <legend>How it works with the paid model</legend>
        <ModeCard
          mode="backup"
          selected={view.mode === "backup"}
          disabled={!view.on}
          title="Back up the paid model"
          onChoose={() => {
            change({ mode: "backup" });
          }}
        >
          The paid model writes as today. The local one steps in when the allowance is used up, the key is
          missing or a call fails.
        </ModeCard>
        <ModeCard
          mode="replace"
          selected={view.mode === "replace"}
          disabled={!view.on}
          title="Replace the paid model"
          onChoose={() => {
            change({ mode: "replace" });
          }}
        >
          The local model writes. The paid one is used only if the local one is not available and its
          allowance has room.
        </ModeCard>
      </fieldset>
      {!view.on && <p className="hint">Turn Local fun on to choose how it works with the paid model.</p>}
      <dl className={`local-facts${greyed}`} role="group" aria-label="Local fun facts">
        <dt>Model</dt>
        <dd>{view.model}</dd>
        <dt>Written locally today</dt>
        <dd>{lines}</dd>
        <dt>Last check</dt>
        <dd>{view.on ? checked : "Never"}</dd>
      </dl>
      <p className="code-actions">
        <button
          type="button"
          disabled={!view.on}
          onClick={() => {
            actions?.check();
          }}
        >
          Check
        </button>
        <button
          type="button"
          aria-expanded={guide}
          onClick={() => {
            setGuide(!guide);
          }}
        >
          Setup guide
        </button>
      </p>
      {guide && (
        <p className="hint">
          The steps to set up, test and stop the local service are in <code>docs/local-fun.md</code> in the
          office folder. The office never installs or starts anything by itself.
        </p>
      )}
      {/* One region that is always there, so a screen reader hears a line that appears inside it. */}
      <div className="local-notices" aria-live="polite">
        {why !== undefined && (
          <div className="local-why" role="group" aria-label="Why Local fun is not available">
            <b>{why.reason}</b> {why.step} The office is using paid or written lines meanwhile.
          </div>
        )}
        {failed && <p className="local-why">That could not be done. Nothing was changed.</p>}
        {routine && <p className="local-calm">{ROUTINE}</p>}
      </div>
      <hr className="local-rule" />
      <div className={`local-top second${view.on ? "" : " greyed"}`}>
        <h4>Let agents do what they like in free time</h4>
        <Switch
          label="Let agents do what they like in free time"
          on={view.choices}
          disabled={!view.on}
          onPress={() => {
            if (view.choices) turnOff({ choices: false });
            else {
              setRoutine(false);
              change({ choices: true });
            }
          }}
        />
      </div>
      <p className={`hint${view.on ? "" : " greyed"}`}>
        {view.on
          ? "They say what they want; the office shows it as well as it can. Nothing leaves the office."
          : "Needs Local fun on."}
      </p>
      <div className={`local-top second${view.choices ? "" : " greyed"}`}>
        <h4>Count requests in Needs you</h4>
        <Switch
          label="Count requests in Needs you"
          on={view.countRequests}
          disabled={!view.choices}
          onPress={() => {
            change({ countRequests: !view.countRequests });
          }}
        />
      </div>
      <p className={`hint${view.choices ? "" : " greyed"}`}>
        {!view.choices
          ? "Needs free time on."
          : view.countRequests
            ? "Open requests count in Needs you, light the lantern and show in the tab count. Turn off to make them quiet again."
            : "Off: requests stay quiet. They never count, light the lantern or make a sound."}
      </p>
      {freeTime !== undefined && (
        <FreeTimeLog
          freeTime={freeTime}
          agentName={agentName}
          greyed={!view.on}
          phone={phone}
          now={now}
          onSeeRequest={onSeeRequest}
        />
      )}
    </section>
  );
}

function ModeCard({
  mode,
  selected,
  disabled,
  title,
  children,
  onChoose,
}: {
  readonly mode: string;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly title: string;
  readonly children: ReactNode;
  readonly onChoose: () => void;
}) {
  return (
    <label className={`local-mode${selected ? " selected" : ""}`}>
      <input
        type="radio"
        name="local-mode"
        value={mode}
        checked={selected}
        disabled={disabled}
        onChange={onChoose}
      />
      <span>
        <b>{title}</b>
        <span className="hint">{children}</span>
      </span>
    </label>
  );
}

const clock = (at: number): string =>
  new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/**
 * The Free-time log: what free agents chose lately, newest first. Every word is shown as plain text (never as a
 * link or markup), the way the office showed it is a word plus a shape, and wishes the office did not show are
 * only counted, never listed.
 */
function FreeTimeLog({
  freeTime,
  agentName,
  greyed,
  phone,
  now,
  onSeeRequest,
}: {
  readonly now: number;
  readonly onSeeRequest: ((id: string) => void) | undefined;
  readonly freeTime: FreeTimeView;
  readonly agentName: (id: string) => string;
  readonly greyed: boolean;
  readonly phone: boolean;
}) {
  const [all, setAll] = useState(false);
  const [shown, setShown] = useState(false);
  const rows = all ? freeTime.log : freeTime.log.slice(0, LOG_FIRST);
  const more = freeTime.log.length > LOG_FIRST;
  const quiet = notShownWords(freeTime.notShownToday);
  return (
    <div className={`free-time-log${greyed ? " greyed" : ""}${phone ? " phone" : ""}`}>
      <div className="log-top">
        <h4>Free-time log</h4>
        {freeTime.log.length > 0 && (
          <button
            type="button"
            className="log-toggle"
            aria-expanded={shown}
            onClick={() => {
              setShown(!shown);
            }}
          >
            {shown ? "Hide log" : "Show log"}
          </button>
        )}
      </div>
      {freeTime.log.length === 0 && (
        <p className="hint">Nothing yet. When free agents choose what to do, it shows here.</p>
      )}
      {shown && freeTime.log.length > 0 && (
        <ul className="log-rows" aria-label="Free-time log">
          {rows.map((row) => (
            <LogRow
              key={`${row.agent}-${String(row.at)}-${row.label}`}
              row={row}
              name={agentName(row.agent)}
              listed={requestsShown(freeTime.requests, now).some((r) => r.id === row.requestId)}
              onSeeRequest={onSeeRequest}
            />
          ))}
        </ul>
      )}
      {shown && more && (
        <button
          type="button"
          className="log-more"
          aria-expanded={all}
          onClick={() => {
            setAll(!all);
          }}
        >
          {all ? "Show fewer" : "See more"}
        </button>
      )}
      {quiet !== undefined && <p className="hint log-quiet">{quiet}</p>}
    </div>
  );
}

function LogRow({
  row,
  name,
  listed,
  onSeeRequest,
}: {
  readonly row: FreeTimeLogRow;
  readonly name: string;
  readonly listed: boolean;
  readonly onSeeRequest: ((id: string) => void) | undefined;
}) {
  return (
    <li className="log-row">
      <div className="log-head">
        <span className="log-who">{name}</span>
        <span className="log-treatment" data-treatment={row.treatment}>
          <i aria-hidden="true">{SHOWN_SHAPE[row.treatment]}</i>
          {treatmentWords(row.treatment)}
        </span>
        <span className="local-mark">local</span>
        <time className="log-when" dateTime={new Date(row.at).toISOString()}>
          {clock(row.at)}
        </time>
      </div>
      <p className="log-what">{`\u201C${row.label}\u201D`}</p>
      <p className="log-where">{row.place}</p>
      {row.requestId !== undefined &&
        (listed ? (
          <button
            type="button"
            className="log-see"
            aria-label={`See ${name}'s request`}
            onClick={() => {
              onSeeRequest?.(row.requestId ?? "");
            }}
          >
            See request
          </button>
        ) : (
          <span className="log-closed">Request closed</span>
        ))}
    </li>
  );
}
