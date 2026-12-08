import type { AgentLook, HireAction } from "@parks-and-recs/core";
import type { HireDesk } from "./hire-desk.ts";

/** What the routes need from the hired list (so the page, the routes and tests do not depend on the whole desk). */
export type HiresPort = Pick<
  HireDesk,
  | "view"
  | "hire"
  | "decline"
  | "letGo"
  | "rename"
  | "changeLook"
  | "setFunBudget"
  | "hireStranger"
  | "ignoreStranger"
>;

/** Does what the owner asked, and says in fixed words how it went. */
export function applyHireAction(
  desk: HiresPort,
  agentId: string,
  action: HireAction,
): "ok" | "not-found" | "too-many-hired" | "name-taken" {
  switch (action.action) {
    case "hire":
      return desk.hire(agentId);
    case "decline":
      return desk.decline(agentId);
    case "let-go":
      return desk.letGo(agentId);
    case "rename":
      return desk.rename(agentId, action.name);
    case "look":
      return desk.changeLook(agentId, action.look as AgentLook);
    case "fun-budget":
      return desk.setFunBudget(agentId, action.on);
    case "hire-stranger":
      return desk.hireStranger(agentId);
    case "ignore-stranger":
      desk.ignoreStranger(agentId);
      return "ok";
  }
}
