import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { seatTeam, teamFrom, type Clock, type Roster } from "@parks-and-recs/core";
import { InProcessEventBus } from "./bus/in-process-event-bus.ts";
import type { OfficeMessage } from "./bus/office-messages.ts";
import { ensureToken, type OfficeConfig } from "./config.ts";
import { SqliteEventLog } from "./event-log/sqlite-event-log.ts";
import { buildOfficeApp, type RequestLogLine } from "./http/office-app.ts";
import { OfficeProjection } from "./projection/office-projection.ts";
import { recordActivity } from "./record-activity.ts";
import { SqliteSeatBook } from "./seats/sqlite-seat-book.ts";
import { startTicker } from "./ticker.ts";

/** The built office page, inside the same installed version as this server (`apps/web/dist`). */
export const WEB_ROOT = fileURLToPath(new URL("../../web/dist", import.meta.url));

/** Never "0.0.0.0": the office must not be reachable from the network. */
export const LOOPBACK = "127.0.0.1";

export interface OfficeDeps {
  readonly config: OfficeConfig;
  readonly clock: Clock;
  readonly roster: Roster;
  readonly writeLog: (line: RequestLogLine) => void;
}

export interface RunningOffice {
  readonly address: { readonly host: string; readonly port: number };
  stop(): Promise<void>;
}

/** Composition root: wires the real parts together and starts listening. */
export async function startOffice({ config, clock, roster, writeLog }: OfficeDeps): Promise<RunningOffice> {
  const token = ensureToken(config.tokenPath);
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- path from the owner's config
  mkdirSync(dirname(config.dbPath), { recursive: true, mode: 0o700 });
  const log = SqliteEventLog.open(config.dbPath);
  // Seats are decided once at start-up (the roster is read once) and remembered for the next start.
  const seatBook = SqliteSeatBook.open(config.dbPath);
  const { team, seats } = seatTeam(teamFrom(roster.agents()), seatBook.load());
  seatBook.save(seats);
  seatBook.close();
  const bus = new InProcessEventBus<OfficeMessage>();
  const projection = new OfficeProjection({ log, bus, clock, roster });
  projection.start();
  const stopTicker = startTicker(() => {
    projection.refresh();
  });

  const app = buildOfficeApp({
    port: config.port,
    token,
    eventLog: log,
    record: recordActivity({ log, bus, clock }),
    projection,
    bus,
    writeLog,
    team,
    webRoot: WEB_ROOT,
  });
  await app.listen({ host: LOOPBACK, port: config.port });

  const bound = app.server.address();
  const port = bound && typeof bound === "object" ? bound.port : config.port;
  const host = bound && typeof bound === "object" ? bound.address : LOOPBACK;

  return {
    address: { host, port },
    async stop() {
      stopTicker();
      await app.close();
      projection.stop();
      log.close();
    },
  };
}
