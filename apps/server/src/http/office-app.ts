import { parseAgentEvent, type AgentEvent, type SeatedMember } from "@parks-and-recs/core";
import { existsSync } from "node:fs";
import { join } from "node:path";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import Fastify, { type FastifyInstance } from "fastify";
import type { EventBus } from "../bus/event-bus.ts";
import type { OfficeMessage } from "../bus/office-messages.ts";
import type { AppendResult, EventLog } from "../event-log/event-log.ts";
import type { OfficeProjection } from "../projection/office-projection.ts";
import { handleLiveWindow, type LiveSocket } from "./live-window.ts";
import { bearerToken, tokenMatches } from "./token-check.ts";

/** A real note is a few hundred bytes; anything over 4 KB is refused before it is read. */
export const MAX_BODY_BYTES = 4 * 1024;

/** The only things the office ever logs about a note. */
export interface RequestLogLine {
  readonly type: AgentEvent["type"];
  readonly agentId: string;
  readonly outcome: AppendResult;
}

export interface OfficeAppDeps {
  readonly port: number;
  readonly token: string;
  readonly eventLog: EventLog;
  readonly record: (event: AgentEvent) => AppendResult;
  readonly projection: OfficeProjection;
  readonly bus: EventBus<OfficeMessage>;
  readonly writeLog: (line: RequestLogLine) => void;
  /** Who is on the team, in roster order, with each agent's desk, for the office window. */
  readonly team: readonly SeatedMember[];
  /** How long a new window has to send the key. Tests shorten it. */
  readonly liveAuthTimeoutMs?: number;
  /** Which release this office is (see `officeVersion`). Left out, it is "dev". */
  readonly version?: string;
  /** This computer's name, when the office shares with your other computers (one-office). */
  readonly device?: string;
  /** The built office page (`apps/web/dist`). Left out, the office serves no page. */
  readonly webRoot?: string;
}

/**
 * The page may load only its own files and talk only to this office: no internet, no inline scripts,
 * and no other site may frame it. Sent on every response; harmless on the JSON ones.
 */
export const PAGE_HEADERS = {
  "content-security-policy":
    "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
} as const;

const LIVE_AUTH_TIMEOUT_MS = 2_000;
/** The only message a window sends is the key, so 1 KB is plenty. */
const LIVE_MAX_MESSAGE_BYTES = 1024;

export type OfficeApp = FastifyInstance;

const NOT_ALLOWED = { error: "not allowed" } as const;

/**
 * The office's web front door. It only translates HTTP into calls on the injected parts; it knows
 * nothing about SQLite or how states are worked out (Single Responsibility, Dependency Inversion).
 */
export function buildOfficeApp(deps: OfficeAppDeps): OfficeApp {
  // Fastify's own request logging is off: it would log URLs and headers we do not need.
  const app = Fastify({ logger: false, bodyLimit: MAX_BODY_BYTES });
  const allowedHosts = new Set([`127.0.0.1:${deps.port}`, `localhost:${deps.port}`]);

  // Runs before the body is read. A web page that tricks the browser into calling this computer
  // (DNS rebinding) still sends its own host name, so it is refused here.
  app.addHook("onRequest", async (request, reply) => {
    if (!allowedHosts.has(request.headers.host ?? "")) {
      return reply.code(403).send({ error: "wrong host" });
    }
    return undefined;
  });

  app.addHook("onSend", async (_request, reply) => {
    void reply.headers(PAGE_HEADERS);
  });

  servePage(app, deps.webRoot);

  app.get("/health", async (_request, reply) =>
    deps.eventLog.isReadable()
      ? reply.code(200).send({ status: "ok" })
      : reply.code(503).send({ status: "unavailable" }),
  );

  app.post(
    "/events",
    {
      // Checked before the body is parsed, so strangers cannot make the office read their data.
      onRequest: async (request, reply) => {
        if (!tokenMatches(bearerToken(request.headers.authorization), deps.token)) {
          return reply.code(401).send(NOT_ALLOWED);
        }
        return undefined;
      },
    },
    async (request, reply) => {
      const result = parseAgentEvent(request.body);
      if (!result.ok) return reply.code(400).send({ errors: result.errors });

      const outcome = deps.record(result.event);
      deps.writeLog({ type: result.event.type, agentId: result.event.agentId, outcome });
      // A duplicate is still "accepted": the sender's job is done, and retrying is always safe.
      return reply.code(202).send({ status: "accepted" });
    },
  );

  void app.register(websocket, { options: { maxPayload: LIVE_MAX_MESSAGE_BYTES } });
  void app.register((instance, _options, done) => {
    instance.get("/live", { websocket: true }, (socket) => {
      handleLiveWindow(socket as LiveSocket, {
        token: deps.token,
        projection: deps.projection,
        team: deps.team,
        bus: deps.bus,
        authTimeoutMs: deps.liveAuthTimeoutMs ?? LIVE_AUTH_TIMEOUT_MS,
        version: deps.version ?? "dev",
        ...(deps.device !== undefined ? { device: deps.device } : {}),
      });
    });
    done();
  });

  return app;
}

/** Serves the built page: GET and HEAD only (the plugin adds no others), files under `webRoot` only, no listings. */
function servePage(app: OfficeApp, webRoot: string | undefined): void {
  if (webRoot === undefined) return;
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed folder inside the installed version
  if (!existsSync(join(webRoot, "index.html"))) {
    app.get("/", async (_request, reply) =>
      reply
        .code(503)
        .type("text/plain")
        .send("The office page has not been built. In the Parks & Recs folder, run: npm run build"),
    );
    return;
  }
  void app.register(fastifyStatic, { root: webRoot, prefix: "/", index: "index.html", list: false });
}
