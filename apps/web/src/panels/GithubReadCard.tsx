import type { PullRequestReading, RepoReadState, ReadRepoSource } from "@parks-and-recs/core";

const STATE: Record<RepoReadState, string> = {
  read: "Read",
  refused: "Not read: the token cannot see it",
  "not-yet": "Waiting for the first read",
};
const SOURCE: Record<ReadRepoSource, string> = {
  clone: "this clone",
  added: "added on this computer",
  roster: "listed in the team file",
};
const ADD = "npm run office:github-repos -- add owner/name";
const SCAN = "npm run office:github-repos";

/**
 * The Control tower's "Pull requests on GitHub" card (read-pr-state-for-phases): which repositories the office
 * reads, which it cannot, and the one command that adds another. It only names repositories, never a token.
 */
export function GithubReadCard({ reading }: { readonly reading: PullRequestReading }) {
  if (reading.repos === undefined) return null;
  return (
    <section className="office-code github-read" aria-label="Pull requests on GitHub">
      <h3>Pull requests on GitHub</h3>
      {reading.hasToken === false && (
        <p className="lede">
          Not reading yet: there is no read token on this computer. The steps are in
          docs/github-read-token.md.
        </p>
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
