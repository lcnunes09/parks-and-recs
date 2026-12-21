/**
 * What the updater needs from the outside world, as small interfaces (Dependency Inversion).
 * Tests pass in-memory fakes; the CLI passes real adapters (GitHub CLI, file system, OS service).
 */
export interface DownloadedRelease {
  readonly packagePath: string;
  readonly expectedSha256: string;
  /** Deletes the downloaded files. Always called, even when something fails. */
  cleanup(): Promise<void>;
}

/** The project has published no release yet (GitHub answers "Not Found" for its latest release). */
export class NoReleasesError extends Error {
  readonly repo: string;
  constructor(repo: string) {
    super(`${repo} has no releases yet.`);
    this.name = "NoReleasesError";
    this.repo = repo;
  }
}

/**
 * The release is published but its install file or checksum is not attached. `building` means the build can
 * still be running; `missing` means it should have finished by now, so it most likely failed.
 */
export class InstallFileNotReady extends Error {
  readonly tag: string;
  readonly status: "building" | "missing";
  constructor(tag: string, status: "building" | "missing") {
    super(`The install file for ${tag} is not attached yet (${status}).`);
    this.name = "InstallFileNotReady";
    this.tag = tag;
    this.status = status;
  }
}

export interface ReleaseSource {
  latestTag(): Promise<string>;
  download(tag: string): Promise<DownloadedRelease>;
}

export interface Hasher {
  sha256(path: string): Promise<string>;
}

export interface VersionStore {
  /** Installed versions, oldest first. */
  installed(): Promise<string[]>;
  current(): Promise<string | null>;
  install(tag: string, packagePath: string): Promise<void>;
  activate(tag: string): Promise<void>;
  remove(tag: string): Promise<void>;
}

export interface OfficeService {
  /** Whether the background service exists on this computer (it doesn't until `office:install-service`). */
  isInstalled(): Promise<boolean>;
  restart(): Promise<void>;
  /**
   * The last lines the service wrote, for explaining a start that did not work. Only the service itself holds them:
   * under systemd they go to the journal, not to a file, so nothing else would ever show them.
   */
  recentLog?(): Promise<string[]>;
}

/** What answers on the office's port: the version just started, nothing, or another office (and which). */
export type HealthAnswer =
  | { readonly kind: "healthy" }
  | { readonly kind: "down" }
  | { readonly kind: "other"; readonly version: string };

export interface HealthCheck {
  /**
   * Waits a bounded time for the office to answer as `expected`. Another office that holds the port (for example
   * one started from your code folder) answers too, so "something answered" is not enough to say it updated.
   */
  check(expected: string): Promise<HealthAnswer>;
}

export interface UpdaterPorts {
  releases: ReleaseSource;
  hasher: Hasher;
  versions: VersionStore;
  service: OfficeService;
  health: HealthCheck;
  log(message: string): void;
}
