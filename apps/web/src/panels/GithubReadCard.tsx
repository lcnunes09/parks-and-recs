import type {
  PullRequestProblem,
  PullRequestReading,
  RepoReadState,
  ReadRepoSource,
} from "@parks-and-recs/core";

const STATE: Record<RepoReadState, string> = {
  read: "Read",
  refused: "Not read: the token cannot see it",
  "not-yet": "Waiting for the first read",
  unreachable: "Not read: GitHub could not be reached for it",
};
const SOURCE: Record<ReadRepoSource, string> = {
  clone: "this clone",
  added: "added on this computer",
  roster: "listed in the team file",
  notes: "from notes",
};
const PROBLEM: Record<PullRequestProblem, string> = {
  "no-token": "there is no read token on this computer",
  "no-repos": "no repository is set to be read",
  refused: "the token cannot see the repositories",
  unreachable: "could not reach GitHub",
};
const ADD = "npm run office:github-repos -- add owner/name";
const STATUS = "npm run office:github-repos -- status";
const SCAN = "npm run office:github-repos";

/** One quiet line: how many repositories are read and when it last checked, or why it is not reading. */
function stateLine(reading: PullRequestReading, repos: number): string {
  const count = `${String(repos)} ${repos === 1 ? "repository" : "repositories"}`;
  const when =
    reading.checkedAt === undefined
      ? "not checked yet"
      : `last checked ${new Date(reading.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  if (reading.problem !== undefined) {
    return `Not reading pull request state: ${PROBLEM[reading.problem]} (${when}).`;
  }
  return `Reading pull request state: ${count}, ${when}.`;
}

/**
 * The Control tower's "Pull requests on GitHub" card (read-pr-state-for-phases): which repositories the office
 * reads, which it cannot, and the one command that adds another. It only names repositories, never a token.
 */
export function GithubReadCard({ reading }: { readonly reading: PullRequestReading }) {
  if (reading.repos === undefined) return null;
  return (
    <section className="office-code github-read" aria-label="Pull requests on GitHub">
      <h3>Pull requests on GitHub</h3>
      <p className="hint" aria-label="Reading state">
        {stateLine(reading, reading.repos.length)}
      </p>
      <p className="hint">
        Not sure it works? In a terminal in the office folder: <code>{STATUS}</code>
      </p>
      {reading.hasToken === false && (
        <p className="lede">
          Not reading yet: there is no read token on this computer. The steps are in
          docs/github-read-token.md.
        </p>
      )}
      {reading.checksUnreadable !== undefined && reading.checksUnreadable.length > 0 && (
        <div className="checks-note">
          <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <circle
              cx="10"
              cy="10"
              r="8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray="3.6 2.6"
            />
            <path d="M10 6v4.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="10" cy="13.7" r="1.2" fill="currentColor" />
          </svg>
          <div>
            <b>Checks cannot be read for {reading.checksUnreadable.join(", ")}.</b>
            <div>
              Only “Needs an update from main” can show there, never “Checks running”, “Checks failing” or
              “Ready to merge”. To allow it, give the read token the read-only Checks and Commit statuses
              permissions. The steps are in <code>docs/github-read-token.md</code>.
            </div>
          </div>
        </div>
      )}
      {reading.repos.length === 0 ? (
        <p className="lede">No repository is read yet.</p>
      ) : (
        <ul aria-label="Repositories" className="plain-list">
          {reading.repos.map((r) => (
            <li key={r.repo}>
              <strong>{r.repo}</strong> · {STATE[r.state]} · {SOURCE[r.source]}
            </li>
          ))}
        </ul>
      )}
      {reading.found !== undefined && reading.found.length > 0 && (
        <>
          <p className="lede">Found on this computer, not read yet:</p>
          <ul aria-label="Found on this computer" className="plain-list">
            {reading.found.map((repo) => (
              <li key={repo}>{repo}</li>
            ))}
          </ul>
          <p className="hint">
            Add them (it asks first), in a terminal in the office folder: <code>{SCAN}</code>
          </p>
        </>
      )}
      <p className="hint">
        Add another repository, in a terminal in the office folder: <code>{ADD}</code>
      </p>
    </section>
  );
}
