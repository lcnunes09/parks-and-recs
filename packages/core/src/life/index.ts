// Office life: needs, spots, walks, pets and you. Plain TypeScript with no React or 3D, all unit-tested.
// It lives in core so the office server and the page run the very same rules.
export {
  CEO_HOME,
  CEO_VISITS,
  ceoWhere,
  ceoWords,
  START_CEO,
  stepCeo,
  walkCeoTo,
  walkCeoToPlace,
} from "./ceo.ts";
export type { CeoLife, CeoPlace } from "./ceo.ts";
export {
  LINE_SECONDS,
  LINES_WAIT_SECONDS,
  NO_CHATS,
  speaking,
  talk,
  withInvite,
  withLines,
  type Chats,
  type Said,
  type SaidAt,
  type Started,
} from "./talk.ts";
export { movesBetween, moveWords, spotWords, type Move } from "./moves.ts";
export { chooseSpot } from "./choose.ts";
export { lunchRush, minuteOfDay } from "./day.ts";
export { FULL, level, NEED_IDS, needWord, type NeedId, type Needs } from "./needs.ts";
export { DOOR, pathBetween, pointAlong, WALK_SPEED, type Point } from "./paths.ts";
export { PET_SPOTS, startPets, stepPets, tellSpot, type PetLife } from "./pets.ts";
export { LUNCH_TABLE, placeWords, SPOTS, spotById, type PlaceId, type SpotId } from "./spots.ts";
export {
  arriveNow,
  EMPTY_WORLD,
  FOODS,
  meet,
  step,
  toLifeRow,
  where,
  type AgentLife,
  type Food,
  type LifeRow,
  type Plan,
  type Wish,
  type World,
} from "./step.ts";
export { aboutToChoose, ASK_AHEAD_SECONDS, roomFacts, type RoomFacts } from "./wish-request.ts";
export { isClick, lifeClock } from "./input.ts";
export { PLANTERS, PLANTS, wingPlants } from "./obstacles.ts";
export { MOODS, moodOf, moodWord, type Mood } from "./mood.ts";
export {
  daySeed,
  nextFrame,
  startFrame,
  tickOf,
  type DaySettings,
  type LifeFrame,
  type LifeInput,
  type Lived,
} from "./day-run.ts";
export { QUIET_LOOK_MS, statusInputs, workAt } from "./status-inputs.ts";
export { isLifeView, lifeView, type LifeView } from "./life-view.ts";
export { checkWalk, parseLifeNote, type SharedLifeInput, type WalkTo } from "./shared-note.ts";
