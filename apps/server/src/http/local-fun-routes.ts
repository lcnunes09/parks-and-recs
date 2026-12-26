import type { FastifyInstance, RouteShorthandOptions } from "fastify";
import { z } from "zod";
import type { LocalFun } from "../local-fun/local-fun.ts";

const changeSchema = z
  .object({
    on: z.boolean().optional(),
    mode: z.enum(["backup", "replace"]).optional(),
    choices: z.boolean().optional(),
    countRequests: z.boolean().optional(),
  })
  .strict();

/**
 * The owner's switches for Local fun. Every route needs the office key, and the office page is the only thing that
 * has it; threads and notes have no route here. The reply holds words and numbers only.
 */
export function registerLocalFunRoutes(
  app: FastifyInstance,
  withKey: RouteShorthandOptions,
  localFun: LocalFun,
): void {
  app.get("/local-fun", withKey, async (_request, reply) => {
    void reply.header("cache-control", "no-store");
    return localFun.view();
  });

  app.post("/local-fun", withKey, async (request, reply) => {
    const parsed = changeSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send({ error: "not a Local fun setting" });
    const { on, mode, choices, countRequests } = parsed.data;
    await localFun.change({
      ...(on !== undefined ? { on } : {}),
      ...(mode !== undefined ? { mode } : {}),
      ...(choices !== undefined ? { choices } : {}),
      ...(countRequests !== undefined ? { countRequests } : {}),
    });
    return localFun.view();
  });

  // The Check button: asks the service whether it answers and has the model. Changes nothing on the service.
  app.post("/local-fun/check", withKey, async (_request, reply) => {
    const probe = await localFun.check();
    return reply.code(200).send({ probe, view: localFun.view() });
  });
}
