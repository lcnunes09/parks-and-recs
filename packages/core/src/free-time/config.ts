/**
 * Every number of free-time choices in one place (local-free-time-choices). Tests read them from here, so a
 * change is one line and cannot drift between the rules.
 */
export const FREE_TIME = {
  /** A wish is one sentence of at most this many characters. */
  wishChars: 80,
  /** The speech bubble shows at most this many. */
  bubbleChars: 60,
  /** Most wants an agent keeps open at once. */
  openWants: 3,
  /** A want nobody mentioned for this long is let go. */
  wantQuietMs: 90 * 60_000,
  /** Wants of free teammates that reach one prompt. */
  sharedWants: 3,
  /** Diary: entries kept, entries shown to the model, favourites shown. */
  diaryKept: 20,
  diaryRecent: 5,
  diaryFavourites: 3,
  /** Requests for the owner. */
  requestsPerAgentPerDay: 3,
  requestExpiryMs: 7 * 24 * 3_600_000,
  snoozeMs: 24 * 3_600_000,
  /** Agent-to-agent chat. */
  chatPerHour: 12,
  chatPerPair: 3,
  chatChars: 100,
  /** Pause between one agent's wishes. */
  agentPauseMs: 3 * 60_000,
  /** Most wishes asked for one agent in a day (local calls, shared with the office-wide cap). */
  perAgentPerDay: 40,
  /** The share of breaks where the dice override the model. */
  diceOverride: 0.15,
  /** A plan that comes later than this is not waited for. */
  waitMs: 2_000,
  /** A floor activity lasts at most this long. */
  floorStaySeconds: 120,
} as const;
