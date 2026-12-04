/** Shown instead of the office when the browser has no key, or the office refused it. Shows no activity. */
export function KeyHelp() {
  return (
    <main className="key-help">
      <h1>This window needs your office&apos;s private link</h1>
      <p>
        On the computer that runs the office, open a terminal in the Parks &amp; Recs folder and run{" "}
        <code>npm run office:open</code>. Open the link it prints in this browser. After that, the plain
        address works too.
      </p>
      <p>If you used a link before, the office&apos;s key has changed since. Get a new link the same way.</p>
    </main>
  );
}
