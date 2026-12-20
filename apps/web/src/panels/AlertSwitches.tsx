import { ALERT_PARTS, QUIET_MS, type NeedsYouAlerts } from "@parks-and-recs/core";

export interface AlertSwitchesProps {
  /** The switches as the office keeps them. */
  readonly alerts: NeedsYouAlerts;
  /** Sends every switch, with the one you pressed changed; the card updates when the office echoes it back. */
  readonly onChange: (alerts: NeedsYouAlerts) => void;
  /** The time, for "Quiet for 1 h". The clock by default; tests give their own. */
  readonly now?: () => number;
}

/**
 * "Needs you alerts" on your card (spec: needs-you-alert): one labelled switch per part, built from one table so a
 * new part is one new row. Native checkboxes with the switch role, so they work with the keyboard and a screen
 * reader reads "Count in the tab, switch, on".
 */
export function AlertSwitches({ alerts, onChange, now = Date.now }: AlertSwitchesProps) {
  const quiet = alerts.quietUntil !== null && alerts.quietUntil > now();
  return (
    <fieldset className="alert-switches">
      <legend>Needs you alerts</legend>
      {ALERT_PARTS.map(({ part, label }) => (
        <label key={part}>
          <input
            type="checkbox"
            role="switch"
            // eslint-disable-next-line security/detect-object-injection -- part is one of the fixed names
            checked={alerts[part]}
            onChange={(event) => {
              onChange({ ...alerts, [part]: event.target.checked });
            }}
          />
          <span>{label}</span>
        </label>
      ))}
      {alerts.chime && (
        <p className="quiet-row">
          {quiet && alerts.quietUntil !== null ? (
            <>
              <span>
                Quiet until{" "}
                {new Date(alerts.quietUntil).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>{" "}
              <button
                type="button"
                onClick={() => {
                  onChange({ ...alerts, quietUntil: null });
                }}
              >
                End quiet
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onChange({ ...alerts, quietUntil: now() + QUIET_MS });
              }}
            >
              Quiet for 1 h
            </button>
          )}
        </p>
      )}
      <p className="hint">Every screen showing your office follows these.</p>
    </fieldset>
  );
}
