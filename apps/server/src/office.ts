import { mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { seatTeam, teamFrom, type Clock, type Roster } from "@parks-and-recs/core";
import { InProcessEventBus } from "./bus/in-process-event-bus.ts";
import type { OfficeMessage } from "./bus/office-messages.ts";
import { ensureToken, type OfficeConfig } from "./config.ts";
import { SqliteEventLog } from "./event-log/sqlite-event-log.ts";
import { buildOfficeApp, type RequestLogLine } from "./http/office-app.ts";
import { officeVersion } from "./office-version.ts";
import { OfficeProjection } from "./projection/office-projection.ts";
import { recordActivity } from "./record-activity.ts";
import { fetchFromRelay, RelayCollector, relaySettings, startCollecting } from "./relay/relay-collector.ts";
import { SqliteSeatBook } from "./seats/sqlite-seat-book.ts";
import { startTicker } from "./ticker.ts";

/** The built office page, inside the same installed version as this server (`apps/web/dist`). */
export const WEB_ROOT = fileURLToPath(new URL("../../web/dist", import.meta.url));

/** The folder of the installed version this server belongs to, such as `versions/v0.7.0/`. */
export const OFFICE_ROOT = fileURLToPath(new URL("../../..", import.meta.url));

/** Never "0.0.0.0": the office must not be reachable from the network. */
export const LOOPBACK = "127.0.0.1";

export interface OfficeDeps {
  readonly config: OfficeConfig;
  readonly clock: Clock;
  readonly roster: Roster;
  readonly writeLog: (line: RequestLogLine) => void;
  /** Reads an agent's definition by file name, for its harness on the card. Left out, cards show defaults. */
  readonly readDefinition?: (file: string) => string | undefined;
}

export interface RunningOffice {
  readonly address: { readonly host: string; readonly port: number };
  stop(): Promise<void>;
}

/** Composition root: wires the real parts together and starts listening. */
export async function startOffice({
  config,
  clock,
  roster,
  writeLog,
  readDefinition,
}: OfficeDeps): Promise<RunningOffice> {
  const token = ensureToken(config.tokenPath);
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's config
  mkdirSync(dirname(config.dbPath), { recursive: true, mode: 0o700 });
  const log = SqliteEventLog.open(config.dbPath);
  // Seats are decided once at start-up (the roster is read once) and remembered for the next start.
  const seatBook = SqliteSeatBook.open(config.dbPath);
  const { team, seats } = seatTeam(teamFrom(roster.agents(), readDefinition), seatBook.load());
  seatBook.save(seats);
  seatBook.close();
  const bus = new InProcessEventBus<OfficeMessage>();
  const projection = new OfficeProjection({ log, bus, clock, roster });
  projection.start();
  const stopTicker = startTicker(() => {
    projection.refresh();
  });

  const record = recordActivity({ log, bus, clock });
  // Cloud crew: only when office.env names a relay; otherwise the office never asks anyone for anything.
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's config
  const relay = relaySettings(readFileSync(config.tokenPath, "utf8"));
  const collecting =
    relay &&
    startCollecting(
      new RelayCollector({ fetchNotes: fetchFromRelay(relay), record, now: () => clock.now().getTime() }),
    );

  const app = buildOfficeApp({
    port: config.port,
    token,
    eventLog: log,
    record,
    projection,
    bus,
    writeLog,
    team,
    webRoot: WEB_ROOT,
    version: officeVersion(OFFICE_ROOT),
  });
  await app.listen({ host: LOOPBACK, port: config.port });

  const bound = app.server.address();
  const port = bound && typeof bound === "object" ? bound.port : config.port;
  const host = bound && typeof bound === "object" ? bound.address : LOOPBACK;

  return {
    address: { host, port },
    async stop() {
      collecting?.stop();
      stopTicker();
      await app.close();
      projection.stop();
      log.close();
    },
  };
}
