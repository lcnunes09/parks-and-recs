// The office model: everything the window shows, in plain TypeScript with no React or 3D, so it is all unit-tested.
export { doingNow } from "./doing-now.ts";
export { defaultLook, lookFor, type FullLook } from "./looks.ts";
export {
  DESKS_PER_WING,
  FIRST_WING_SEAT,
  placeForSeat,
  wingsFor,
  type AreaId,
  type Place,
} from "./places.ts";
export { needsYou, projectsView, type Ask, type ProjectView } from "./projects.ts";
export { sinceWords } from "./since.ts";
export { byUrgency, STATUS, summaryLine, type AgentView, type StatusGroup } from "./status.ts";
