/*
 * The one line the owner pastes into a cloud environment's Setup script (one-teammate-per-thread). It downloads the
 * single-file reporter from her own relay, checks it against the checksum written in the line, and installs it.
 *
 * The relay's address is written into the line itself. A cloud environment's variables (such as OFFICE_RELAY_URL)
 * are only there once a session is running, not while its setup script runs, so a line that read the address from
 * a variable asked curl for a page with no host and quietly installed nothing. The address is not a secret; the
 * key is never in the line: the environment's network secret adds it when the request goes out.
 */

const RELAY_ADDRESS = /^https:\/\/[A-Za-z0-9.:-]+$/;
const CHECKSUM = /^[0-9a-f]{64}$/;

export function cloudSetupLine(relayAddress: string, checksum: string): string {
  const address = relayAddress.replace(/\/$/, "");
  // The line is pasted into a shell, so only a plain https address is let through.
  if (!RELAY_ADDRESS.test(address)) throw new Error("The relay address must be a plain https address.");
  if (!CHECKSUM.test(checksum)) throw new Error("The checksum must be 64 hexadecimal digits.");
  const file = "/tmp/parks-reporter.mjs";
  return (
    `{ curl -fsS --max-time 20 "${address}/reporter/${checksum}" -o ${file}` +
    ` && echo "${checksum}  ${file}" | sha256sum -c - >/dev/null` +
    ` && node ${file} install; } || true`
  );
}
