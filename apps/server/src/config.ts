import { randomBytes } from "node:crypto";
import {
  appendFileSync,
  closeSync,
  fchmodSync,
  mkdirSync,
  openSync,
  readFileSync,
  statSync,
  writeSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { formatOfficeEnv, parseOfficeToken } from "@parks-and-recs/core";

/* eslint-disable security/detect-non-literal-fs-filename --
   Paths here come only from the owner's own OFFICE_HOME setting, never from network input. */

/** The same port the updater checks (`packages/updater`). */
export const DEFAULT_PORT = 4317;
const TOKEN_BYTES = 32;

export interface OfficeConfig {
  /** Where the office keeps everything: versions, history and the key file. */
  readonly home: string;
  readonly port: number;
  readonly dbPath: string;
  readonly tokenPath: string;
  /** The dashboard's read-only key, kept apart from the office key so a widget can only look (read-only-dashboard). */
  readonly dashboardTokenPath: string;
  /** Claude Code's settings on this computer: read only, to say whether the office's status line is on. */
  readonly claudeSettingsPath: string;
  /**
   * Only for the browser tests and design screenshots: the time of day office life starts at ("10:00") and the text
   * its days are seeded from, so the same scene shows on every run. Never set in a real office.
   */
  readonly lifeTime?: string;
  readonly lifeSeed?: string;
}

/** A life seed is a short plain word, so nothing odd ever reaches the logs. */
const LIFE_SEED = /^[\w-]{1,64}$/;

/** Reads settings from the environment. Pure: the caller passes env and the home folder (testable). */
export function loadConfig(env: NodeJS.ProcessEnv, homeDir: string): OfficeConfig {
  const home = env.OFFICE_HOME ?? join(homeDir, ".parks-and-recs");
  return {
    home,
    port: parsePort(env.OFFICE_PORT),
    // Outside the version folders, so updates and rollbacks never touch the history.
    dbPath: join(home, "data", "office.db"),
    tokenPath: join(home, "office.env"),
    dashboardTokenPath: join(home, "dashboard.env"),
    claudeSettingsPath: join(homeDir, ".claude", "settings.json"),
    ...(env.OFFICE_LIFE_TIME ? { lifeTime: env.OFFICE_LIFE_TIME } : {}),
    ...(env.OFFICE_LIFE_SEED !== undefined && LIFE_SEED.test(env.OFFICE_LIFE_SEED)
      ? { lifeSeed: env.OFFICE_LIFE_SEED }
      : {}),
  };
}

function parsePort(raw: string | undefined): number {
  if (raw === undefined) return DEFAULT_PORT;
  const port = /^\d+$/.test(raw) ? Number(raw) : NaN;
  // Ports below 1024 need admin rights; the office never needs them.
  if (!Number.isInteger(port) || port < 1024 || port > 65_535) {
    throw new Error(`OFFICE_PORT must be a whole number from 1024 to 65535 (got "${raw}").`);
  }
  return port;
}

/**
 * Returns the office's secret key, creating it on first start. The key file is readable only by the
 * owner (0600). If its permissions were loosened, the office refuses to start rather than run with an
 * exposed key (fail closed).
 */
export function ensureToken(path: string, random: (size: number) => Buffer = randomBytes): string {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  try {
    // "wx" fails if the file exists, so two starts at once can never overwrite each other's key.
    const fd = openSync(path, "wx", 0o600);
    try {
      fchmodSync(fd, 0o600); // do not depend on the user's umask
      const token = random(TOKEN_BYTES).toString("base64url");
      writeSync(fd, formatOfficeEnv(token));
      return token;
    } finally {
      closeSync(fd);
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  return readToken(path);
}

function readToken(path: string): string {
  if ((statSync(path).mode & 0o077) !== 0) {
    throw new Error(`The office key file can be read by other users. Run: chmod 600 "${path}"`);
  }
  // "Is it missing?" is not a secret comparison, so this is not a timing risk.
  const stored = parseOfficeToken(readFileSync(path, "utf8"));
  if (stored === undefined) throw new Error(`No valid OFFICE_TOKEN line in "${path}".`);
  return stored;
}

const INSTALL_ID_LINE = /^OFFICE_INSTALL_ID=(\S+)$/m;
const INSTALL_ID_BYTES = 8;

/**
 * A random id for this office, kept in office.env next to the key (one-office). Sent with every shared note, so
 * two computers cannot share under the same name. Made once; later starts read it back.
 */
export function ensureInstallId(path: string, random: (size: number) => Buffer = randomBytes): string {
  const existing = INSTALL_ID_LINE.exec(readFileSync(path, "utf8"))?.[1];
  if (existing !== undefined) return existing;
  const id = `inst_${random(INSTALL_ID_BYTES).toString("hex")}`;
  appendFileSync(path, `OFFICE_INSTALL_ID=${id}\n`, { mode: 0o600 });
  return id;
}
