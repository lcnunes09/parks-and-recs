const VERSION_IN_NAME = /v?\d+\.\d+\.\d+/;

/** "parks-and-recs" read as words: "Parks and Recs". Small joining words stay lower case. */
function wordsOf(repo: string): string {
  const name = repo.split("/").pop() ?? repo;
  return name
    .split(/[-_.]+/)
    .filter((word) => word !== "")
    .map((word, i) =>
      i > 0 && ["and", "of", "the", "for"].includes(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

/**
 * The name shown on a release. It copies the pattern of the project's last release (so the list on GitHub reads the
 * same all the way down), swapping in the new version. With no earlier release to copy, it is the project's name and
 * the version.
 */
export function releaseTitle(lastName: string | undefined, version: string, repo: string): string {
  if (lastName !== undefined && VERSION_IN_NAME.test(lastName))
    return lastName.replace(VERSION_IN_NAME, version);
  return `${wordsOf(repo)} ${version}`;
}
