import { ALERT_PARTS, type NeedsYouAlerts } from "@parks-and-recs/core";

export interface AlertSwitchesProps {
  /** The switches as the office keeps them. */
  readonly alerts: NeedsYouAlerts;
  /** Sends all four, with the one you pressed changed; the card updates when the office echoes it back. */
  readonly onChange: (alerts: NeedsYouAlerts) => void;
}

/**
 * "Needs you alerts" on your card (spec: needs-you-alert): one labelled switch per part, built from one table so a
 * fifth part is one new row. Native checkboxes with the switch role, so they work with the keyboard and a screen
 * reader reads "Count in the tab, switch, on".
 */
export function AlertSwitches({ alerts, onChange }: AlertSwitchesProps) {
  return (
    <fieldset className="alert-switches">
      <legend>Needs you alerts</legend>
      {ALERT_PARTS.map(({ part, label }) => (
        <label key={part}>
          <input
            type="checkbox"
            role="switch"
            // eslint-disable-next-line security/detect-object-injection -- part is one of the four fixed names
            checked={alerts[part]}
            onChange={(event) => {
              onChange({ ...alerts, [part]: event.target.checked });
            }}
          />
          <span>{label}</span>
        </label>
      ))}
      <p className="hint">Every screen showing your office follows these.</p>
    </fieldset>
  );
}
