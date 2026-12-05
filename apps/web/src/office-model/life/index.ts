// Office life: needs, spots, walks, pets and you. Plain TypeScript with no React or 3D, all unit-tested.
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
export { dayPart, EXCHANGES, type DayPart, type Exchange } from "./exchanges.ts";
export {
  LINE_SECONDS,
  NO_CHATS,
  speaking,
  talk,
  withLines,
  type Chats,
  type Said,
  type SaidAt,
  type Started,
  type TalkFacts,
} from "./talk.ts";
export { chooseSpot } from "./choose.ts";
export { ceoDrawn, drawnAgent, facingAlong, foodBubble, type Drawn, type DrawnAgent } from "./draw.ts";
export { lunchRush, minuteOfDay } from "./day.ts";
export { stepCrewNeeds, type CrewMember } from "./crew-needs.ts";
export { level, NEED_IDS, needWord, type NeedId, type Needs } from "./needs.ts";
export { DOOR, pathBetween, pointAlong, WALK_SPEED, type Point } from "./paths.ts";
export { PET_SPOTS, startPets, stepPets, type PetLife } from "./pets.ts";
export { LUNCH_TABLE, placeWords, SPOTS, spotById, type PlaceId, type SpotId } from "./spots.ts";
export {
  arriveNow,
  EMPTY_WORLD,
  FOODS,
  step,
  toLifeRow,
  where,
  type AgentLife,
  type Food,
  type LifeRow,
  type World,
} from "./step.ts";
export { isClick, lifeClock, lifeSeed } from "./input.ts";
export { PLANTERS, PLANTS, wingPlants } from "./obstacles.ts";
export { MOODS, moodOf, moodWord, type Mood } from "./mood.ts";
