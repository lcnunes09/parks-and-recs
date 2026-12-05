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
}

export interface HealthCheck {
  /** Waits a bounded time for the office to answer, and says whether it did. */
  isHealthy(): Promise<boolean>;
}

export interface UpdaterPorts {
  releases: ReleaseSource;
  hasher: Hasher;
  versions: VersionStore;
  service: OfficeService;
  health: HealthCheck;
  log(message: string): void;
}
