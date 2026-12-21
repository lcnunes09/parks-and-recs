import type { NeedsYouAlerts } from "@parks-and-recs/core";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";

export interface AlertSettingsDeps {
  readonly book: { load(): NeedsYouAlerts; save(alerts: NeedsYouAlerts): void };
  readonly bus: EventBus<OfficeMessage>;
}

const same = (a: NeedsYouAlerts, b: NeedsYouAlerts) =>
  a.lantern === b.lantern &&
  a.pixel === b.pixel &&
  a.jumpKey === b.jumpKey &&
  a.tabCount === b.tabCount &&
  a.chime === b.chime &&
  a.greenLamp === b.greenLamp &&
  a.quietUntil === b.quietUntil;

/**
 * The office's one set of "Needs you alerts" switches (spec: needs-you-alert). A change is saved and then told to
 * every open window and to office life (for Pixel) through the bus, so nobody has to know who listens.
 */
export class AlertSettings {
  private current: NeedsYouAlerts;
  private readonly deps: AlertSettingsDeps;

  constructor(deps: AlertSettingsDeps) {
    this.deps = deps;
    this.current = deps.book.load();
  }

  view(): NeedsYouAlerts {
    return this.current;
  }

  set(alerts: NeedsYouAlerts): void {
    if (same(alerts, this.current)) return;
    this.current = alerts;
    this.deps.book.save(alerts);
    this.deps.bus.publish({ kind: "alerts_changed", alerts });
  }
}
