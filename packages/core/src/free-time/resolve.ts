import { hasRoom, spotById, type SpotId, type SpotPose } from "../life/spots.ts";
import type { Point } from "../life/paths.ts";
import { categoryRow, type Category } from "./categories.ts";
import { FREE_TIME } from "./config.ts";
import { diaryHas, type Diary } from "./diary.ts";
import { FLOOR_POINTS, FLOOR_ROOM } from "./floor.ts";
import { screenWish } from "./wish.ts";

/** What the office knows when it decides how to show a wish. Plain facts, no model and no clock. */
export interface ResolveContext {
  /** Where the agent stands now, so the nearest fitting place wins. */
  readonly at: Point;
  /** People at or walking to each spot. */
  readonly occupants: ReadonlyMap<SpotId, number>;
  /** Floor points other agents are already using. */
  readonly floorTaken: readonly Point[];
  /** Free teammates (not working), by id and name. */
  readonly freeTeammates: readonly { readonly id: string; readonly name: string }[];
  readonly diary: Diary;
}

/** How the office showed a wish, in the words the Free-time log uses. */
export type Treatment = "as_written" | "not_shown";

interface PlanBase {
  /** The wish as the agent said it (cleaned), used for the diary and the log. */
  readonly label: string;
  readonly category: Category;
  readonly treatment: Treatment;
  readonly isNew: boolean;
}

export type WishPlan =
  | (PlanBase & { readonly kind: "spot"; readonly spot: SpotId; readonly pose: SpotPose })
  | (PlanBase & { readonly kind: "teammate"; readonly teammate: string; readonly pose: "stand" })
  | (PlanBase & {
      readonly kind: "floor";
      readonly at: Point;
      readonly pose: "stand";
      readonly bubble: string;
    });

export type WishOutcome =
  | { readonly kind: "plan"; readonly plan: WishPlan }
  | { readonly kind: "request"; readonly text: string }
  | { readonly kind: "refused" };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const mentions = (text: string, name: string) =>
  // eslint-disable-next-line security/detect-non-literal-regexp -- the name is a roster name, escaped
  new RegExp(
    `(?<![\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`,
    "iu",
  ).test(text);

/**
 * Decides, with no model, how a wish is shown: refused (nothing), a request for the owner (it reaches outside the
 * office), or a plan: the nearest fitting spot with room, a free teammate, or a free floor point with a bubble.
 * `random` is injected so the same seed always gives the same choice.
 */
export function resolveWish(text: string, context: ResolveContext, random: () => number): WishOutcome {
  const screened = screenWish(text);
  if (screened === "refuse") return { kind: "refused" };
  if (screened === "outside") return { kind: "request", text };

  const row = categoryRow(text);
  const category: Category = row?.category ?? "other";
  const base = { label: text, category, isNew: !diaryHas(context.diary, text) };

  const named = context.freeTeammates.find((mate) => mentions(text, mate.name));
  const wantsChat = category === "chat";
  if (named !== undefined || wantsChat) {
    const mates = context.freeTeammates;
    const pick = named ?? mates.at(Math.floor(random() * mates.length));
    if (pick !== undefined) {
      return {
        kind: "plan",
        plan: { ...base, kind: "teammate", teammate: pick.id, pose: "stand", treatment: "as_written" },
      };
    }
  }

  const fitting = (row?.spots ?? [])
    .map(spotById)
    .filter((spot) => hasRoom(spot, context.occupants.get(spot.id) ?? 0));
  // The row lists its places best first (a meal prefers the lunch table to the café), so the first with room wins.
  const spot = fitting.at(0);
  if (spot !== undefined) {
    return {
      kind: "plan",
      plan: { ...base, kind: "spot", spot: spot.id, pose: spot.pose, treatment: "as_written" },
    };
  }

  const free = FLOOR_POINTS.filter((point) =>
    context.floorTaken.every((taken) => distance(point, taken) > FLOOR_ROOM),
  );
  const floor = [...free].sort((a, b) => distance(context.at, a) - distance(context.at, b))[0];
  return {
    kind: "plan",
    plan: {
      ...base,
      kind: "floor",
      at: floor ?? context.at,
      pose: "stand",
      bubble: text.slice(0, FREE_TIME.bubbleChars),
      treatment: floor === undefined ? "not_shown" : "as_written",
    },
  };
}
