/** The Agent of the Week's ★ by its name; screen readers hear "Agent of the Week". */
export function Star({ row }: { readonly row: { readonly star?: true } }) {
  if (row.star !== true) return null;
  return (
    <span className="star" role="img" aria-label="Agent of the Week" title="Agent of the Week">
      ★
    </span>
  );
}
