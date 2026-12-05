import { roleOf, type Named } from "../office-model/index.ts";

/**
 * The job beside an agent's name, in small grey print: "Leo | Builder". The bar is only for the eye, so screen
 * readers just hear "Leo, Builder". Nothing shows when the agent has no personal name (the job is the name).
 */
// One wrapper span, so a flex row (the Board) spaces it like a single item and the bar stays snug.
export function JobTag({ row }: { readonly row: Named }) {
  const job = roleOf(row);
  if (job === undefined) return null;
  return (
    <span className="job">
      <span className="sep" aria-hidden="true">
        {" | "}
      </span>
      <span className="role">{job}</span>
    </span>
  );
}
