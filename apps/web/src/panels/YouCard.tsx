import { useEffect, useRef } from "react";
import {
  checkedLook,
  LOOK_CHOICES,
  type CeoPlace,
  type Choice,
  type FullLook,
} from "../office-model/index.ts";
import type { NeedsYouAlerts } from "@parks-and-recs/core";
import { AlertSwitches } from "./AlertSwitches.tsx";
import { CeoAvatar } from "./Avatar.tsx";

export interface YouCardProps {
  readonly look: FullLook;
  readonly onLook: (look: FullLook) => void;
  readonly onClose: () => void;
  /** "Walk to" without a mouse: your desk or a named spot. */
  readonly onWalk: (place: CeoPlace) => void;
  /** Where you are now, in words ("At your desk", "Walking to the café"). */
  readonly where: string;
  /** Your "Needs you alerts" switches. Left out (as in older tests), the card has no switches. */
  readonly alerts?: NeedsYouAlerts;
  readonly onAlerts?: (alerts: NeedsYouAlerts) => void;
}

/** The "Walk to" buttons, in the order you meet them in the room. */
const WALKS: readonly { readonly place: CeoPlace; readonly label: string }[] = [
  { place: "desk", label: "Desk" },
  { place: "cafe", label: "Café" },
  { place: "sofa", label: "Sofa" },
  { place: "games", label: "Game corner" },
  { place: "park", label: "Park" },
];

/** The five parts of a look: the words next to each select, its choices and how to read it. One table, so
 * the card has no five copies of the same select (and a new part is a new row). */
const PARTS: readonly {
  readonly part: keyof FullLook;
  readonly label: string;
  readonly choices: readonly Choice[];
  readonly current: (look: FullLook) => string;
}[] = [
  { part: "style", label: "Hair style", choices: LOOK_CHOICES.style, current: (l) => l.style },
  { part: "hair", label: "Hair colour", choices: LOOK_CHOICES.hair, current: (l) => l.hair },
  { part: "skin", label: "Skin", choices: LOOK_CHOICES.skin, current: (l) => l.skin },
  { part: "shirt", label: "Shirt", choices: LOOK_CHOICES.shirt, current: (l) => l.shirt },
  { part: "accessory", label: "Accessory", choices: LOOK_CHOICES.accessory, current: (l) => l.accessory },
];

/**
 * Your own card, opened from your row in the team list. "Your look" offers the same choices the agents have;
 * a change shows at once in the room and your avatar, and the office remembers it in this browser.
 * Built like the agent card: focus moves to it, and Escape or the close button closes it.
 */
export function YouCard({ look, onLook, onClose, onWalk, where, alerts, onAlerts }: YouCardProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="agent-card you-card" role="dialog" aria-modal="false" aria-labelledby="you-card-title">
      <button ref={closeButton} type="button" className="close" aria-label="Close" onClick={onClose}>
        ×
      </button>
      <h2 id="you-card-title">
        <CeoAvatar look={look} />
        You
      </h2>
      <p className="role">CEO</p>
      <p className="where">{where}</p>
      <div className="walk-to" role="group" aria-label="Walk to">
        <span>Walk to</span>
        {WALKS.map(({ place, label }) => (
          <button
            key={place}
            type="button"
            onClick={() => {
              onWalk(place);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <fieldset className="your-look">
        <legend>Your look</legend>
        {PARTS.map(({ part, label, choices, current }) => (
          <label key={part}>
            <span>{label}</span>
            <select
              value={current(look)}
              onChange={(event) => {
                // Checked against the choices, so only a real option can ever become your look.
                onLook(checkedLook({ ...look, [part]: event.target.value }, look));
              }}
            >
              {choices.map((choice) => (
                <option key={choice.value} value={choice.value}>
                  {choice.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
      {alerts !== undefined && onAlerts !== undefined && (
        <AlertSwitches alerts={alerts} onChange={onAlerts} />
      )}
    </div>
  );
}
