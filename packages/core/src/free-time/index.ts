// Free-time choices (local-free-time-choices): agents say in their own words what they feel like doing; the office
// screens, shows or files it. Pure TypeScript with no I/O, no model and no clock, all unit-tested.
export { FREE_TIME } from "./config.ts";
export { parseWish, screenWish, type Screen } from "./wish.ts";
export { CATEGORY_ROWS, categoryOf, categoryRow, type Category, type CategoryRow } from "./categories.ts";
export { FLOOR_POINTS, FLOOR_ROOM } from "./floor.ts";
export {
  addToDiary,
  clearDiary,
  diaryHas,
  diarySummary,
  EMPTY_DIARY,
  normaliseLabel,
  type Diary,
  type DiaryEntry,
} from "./diary.ts";
export { wishFromPlan } from "./to-wish.ts";
export {
  resolveWish,
  type ResolveContext,
  type Treatment,
  type WishOutcome,
  type WishPlan,
} from "./resolve.ts";
export {
  addWant,
  closeAllWants,
  closeMetWants,
  expireWants,
  isOpen,
  openWantsOf,
  sharedWants,
  type Want,
} from "./wants.ts";
export {
  actOnRequest,
  fileRequest,
  requestLine,
  tickRequests,
  type Request,
  type RequestAction,
  type RequestState,
} from "./requests.ts";
export {
  checkChatLine,
  chatLeft,
  chatPaused,
  chatPausedUntil,
  chatRoom,
  recordChat,
  type ChatLog,
} from "./chat.ts";
export { WISH_SCHEMA, wishPrompt, type WishFacts } from "./prompt.ts";
