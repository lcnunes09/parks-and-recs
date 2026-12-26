/**
 * True only for an http address that points at this computer: 127.x.x.x, ::1 or localhost. Anything else (a LAN or
 * public address, another scheme, an address with a password in it) is refused, so the office can never send a
 * request to another machine (local-fun-writer, "Only this computer").
 */
export function isLoopbackUrl(address: string): boolean {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" || url.username !== "" || url.password !== "") return false;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host === "[::1]") return true;
  const parts = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (parts === null) return false;
  const octets = parts.slice(1).map(Number);
  return octets[0] === 127 && octets.every((n) => n <= 255);
}
