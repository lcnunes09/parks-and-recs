import type { AgentDefinition } from "./definition.ts";

/** Where an owner version came from. The source is a label only; every version is kept the same way. */
export type VersionSource = "edited" | "retrospective" | "default";

export interface OwnerVersion {
  readonly definition: AgentDefinition;
  /** The shipped version the owner was looking at when this version was made. */
  readonly baseShippedVersion: number;
  readonly source: VersionSource;
}

export type SourceLabel = "Default" | "Edited by you" | "Proposed by the retrospective";

export interface ResolvedAgent {
  readonly definition: AgentDefinition;
  readonly source: SourceLabel;
  /** True when a newer shipped version exists. It is offered to the owner, never applied. */
  readonly newerShipped: boolean;
}

const LABELS: Readonly<Record<VersionSource, SourceLabel>> = {
  edited: "Edited by you",
  retrospective: "Proposed by the retrospective",
  default: "Default",
};

const latestOf = (versions: readonly OwnerVersion[]): OwnerVersion | undefined =>
  versions.reduce<OwnerVersion | undefined>(
    (best, one) => (best === undefined || one.definition.version > best.definition.version ? one : best),
    undefined,
  );

/** The words a thread should read: the owner's latest version, else the shipped one. Pure. */
export function resolveDefinition(
  shipped: AgentDefinition,
  ownerVersions: readonly OwnerVersion[],
): ResolvedAgent {
  const latest = latestOf(ownerVersions);
  if (latest === undefined) return { definition: shipped, source: "Default", newerShipped: false };
  return {
    definition: latest.definition,
    source: LABELS[latest.source],
    newerShipped: shipped.version > latest.baseShippedVersion,
  };
}

/** "Use the default": the shipped words become a new version after the latest, so nothing is lost. */
export function useDefault(shipped: AgentDefinition, ownerVersions: readonly OwnerVersion[]): OwnerVersion {
  const next = (latestOf(ownerVersions)?.definition.version ?? 0) + 1;
  return {
    definition: { ...shipped, version: next },
    baseShippedVersion: shipped.version,
    source: "default",
  };
}
