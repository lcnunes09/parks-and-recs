import type { FastifyInstance, FastifyReply, RouteShorthandOptions } from "fastify";
import { AGENT_SLUG } from "@parks-and-recs/core";
import { z } from "zod";
import type { AgentLibrary, LibraryResult } from "../agent-library/agent-library.ts";

// Plain z.object drops anything it does not know. Length and safety checks are the library's, with fixed words.
const draftSchema = z.object({
  short: z.string(),
  description: z.string(),
  rules: z.string(),
  projects: z.array(z.string()).max(50).default([]),
  shared: z.boolean(),
  model: z.string().optional(),
  tools: z.array(z.string()).max(20).optional(),
});
const createSchema = draftSchema.extend({ slug: z.string(), name: z.string() });
const versionSchema = z.object({ version: z.number().int() });

const reply400 = (reply: FastifyReply) =>
  reply.code(400).send({ errors: [{ field: "", reason: "Not an agent." }] });
const answer = (reply: FastifyReply, result: LibraryResult, ok = 200) =>
  result.ok
    ? reply.code(ok).send({ version: result.version, changed: result.changed })
    : reply.code(400).send({ errors: result.errors });

/**
 * The owner's door to the agent library. Every route needs the office key; threads, notes and introductions have no
 * route here, so they cannot change an agent (shared-agent-library).
 */
export function registerAgentLibraryRoutes(
  app: FastifyInstance,
  withKey: RouteShorthandOptions,
  library: AgentLibrary,
): void {
  app.get("/agents", withKey, async (_request, reply) =>
    reply.code(200).send({
      agents: library.list().map((agent) => ({
        slug: agent.definition.slug,
        name: agent.definition.name,
        short: agent.definition.short,
        description: agent.definition.description,
        version: agent.definition.version,
        source: agent.source,
        newerShipped: agent.newerShipped,
        shared: agent.shared,
        projects: agent.projects,
      })),
    }),
  );

  app.get<{ Params: { slug: string } }>("/agents/:slug", withKey, async (request, reply) => {
    const agent = AGENT_SLUG.test(request.params.slug) ? library.effective(request.params.slug) : undefined;
    if (agent === undefined) return reply.code(404).send({ error: "no such agent" });
    return reply.code(200).send({
      ...agent,
      history: library.history(request.params.slug).map((v) => ({
        version: v.definition.version,
        source: v.source,
        rules: v.definition.rules,
        short: v.definition.short,
        description: v.definition.description,
      })),
    });
  });

  app.put<{ Params: { slug: string } }>("/agents/:slug", withKey, async (request, reply) => {
    const parsed = draftSchema.safeParse(request.body);
    if (!parsed.success || !AGENT_SLUG.test(request.params.slug)) return reply400(reply);
    return answer(reply, library.save(request.params.slug, parsed.data));
  });

  app.post("/agents", withKey, async (request, reply) => {
    const parsed = createSchema.safeParse(request.body);
    if (!parsed.success) return reply400(reply);
    const { slug, ...draft } = parsed.data;
    return answer(reply, library.create(slug, draft), 201);
  });

  app.post<{ Params: { slug: string } }>("/agents/:slug/restore", withKey, async (request, reply) => {
    const parsed = versionSchema.safeParse(request.body);
    if (!parsed.success || !AGENT_SLUG.test(request.params.slug)) return reply400(reply);
    return answer(reply, library.restore(request.params.slug, parsed.data.version));
  });

  app.post<{ Params: { slug: string } }>("/agents/:slug/default", withKey, async (request, reply) =>
    AGENT_SLUG.test(request.params.slug)
      ? answer(reply, library.useDefault(request.params.slug))
      : reply400(reply),
  );

  // The waiting suggestion as before and after; Not now clears it. Neither changes what threads read.
  app.get<{ Params: { slug: string } }>("/agents/:slug/proposal", withKey, async (request, reply) => {
    const view = AGENT_SLUG.test(request.params.slug) ? library.proposalView(request.params.slug) : undefined;
    return view === undefined
      ? reply.code(404).send({ error: "no suggestion waiting" })
      : reply.code(200).send(view);
  });

  app.post<{ Params: { slug: string } }>("/agents/:slug/decline", withKey, async (request, reply) =>
    AGENT_SLUG.test(request.params.slug)
      ? reply.code(200).send(library.decline(request.params.slug))
      : reply400(reply),
  );

  // The ready helper files, for the helper files `parks-update` writes on a computer (local-helper-files).
  app.get("/agent-helpers", withKey, async (_request, reply) => reply.code(200).send(library.helperFiles()));

  app.post<{ Params: { slug: string } }>("/agents/:slug/accept", withKey, async (request, reply) =>
    AGENT_SLUG.test(request.params.slug)
      ? answer(reply, library.accept(request.params.slug))
      : reply400(reply),
  );
}
