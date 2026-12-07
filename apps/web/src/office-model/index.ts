// The office model: everything the window shows, in plain TypeScript with no React or 3D, so it is all unit-tested.
export { inTheCloud, placeOf, placesWords } from "./cloud-crew.ts";
export { doingNow } from "./doing-now.ts";
export { cardRoleOf, nameOf, nameOrId, roleOf, type Named } from "./names.ts";
export {
  atGate,
  COMMON_TOOLS,
  handOffs,
  gateWords,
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
  type ToolKind,
  type ToolChip,
  type TowerRow,
} from "./harness.ts";
export { forYou, seenKey } from "./for-you.ts";
export { modelWords, runsInWords } from "./session-words.ts";
export * from "./life/index.ts";
export {
  CEO_LOOK,
  checkedLook,
  defaultLook,
  LOOK_CHOICES,
  lookFor,
  type Choice,
  type FullLook,
} from "./looks.ts";
export { FACES, faceFor, faceParts, type Face, type FacePaint, type FacePart } from "./faces.ts";
export { PORTRAIT_SIZE, portraitShapes, type Shape } from "./portrait.ts";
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
export {
  needsYou,
  PROJECT_COLOURS,
  projectColour,
  projectsView,
  type Ask,
  type ProjectView,
} from "./projects.ts";
export { HIP_HEIGHT, LIFE_POSES, motionAt, POSES, SEATED, type Pose } from "./poses.ts";
export { seededRandom } from "./random.ts";
export { agoWords, sinceWords } from "./since.ts";
export { byUrgency, STATUS, summaryLine, type AgentView, type StatusGroup } from "./status.ts";
export { denyQuestion, isQuestion, type Behavior, type Question } from "./questions.ts";
export * from "./budget.ts";
export {
  approvalWords,
  isModelRules,
  modelChip,
  modelLine,
  NO_MODEL_RULES,
  RULE_WORDS,
  shiftLines,
  whereToChange,
  type ChipState,
  type ModelAlertView,
  type ModelApprovalView,
  type ModelRow,
  type ModelRules,
} from "./model-rule.ts";
