// Words and places the office shows, shared by the office server and the page.
export {
  atGate,
  COMMON_TOOLS,
  handOffs,
  gateWords,
  toolActionWords,
  howItRuns,
  LIGHTS,
  lightFor,
  modeWords,
  permissionChips,
  outsideToolChip,
  runBadge,
  signOffWords,
  toolKind,
  towerRow,
  type BadgeKind,
  type ChipLevel,
  type HandOff,
  type HarnessRow,
  type Light,
  type PermissionChip,
  type RunBadge,
  type ToolChip,
  type ToolKind,
  type TowerRow,
} from "./harness-words.ts";
export {
  DESKS_PER_WING,
  FIRST_WING_SEAT,
  placeForSeat,
  ROOM,
  WING_WIDTH,
  wingsFor,
  type AreaId,
  type Place,
} from "./places.ts";
export { hashText, randomFrom, seededRandom, type RandomCursor } from "./random.ts";
export { answerPlace, threadUrl, type AnswerPlace } from "./answer-place.ts";
export {
  NO_LINK_NOTE,
  pullRequestBadge,
  pullRequestUrl,
  showMeTarget,
  type ShowMeSession,
  type ShowMeTarget,
} from "./show-me.ts";
export { agoWords, sinceWords } from "./since.ts";
export { byUrgency, STATUS, summaryLine, type AgentView, type StatusGroup } from "./status.ts";
export { toolEffect, type ToolEffect } from "./tool-effects.ts";
export { toolWords } from "./tool-words.ts";
