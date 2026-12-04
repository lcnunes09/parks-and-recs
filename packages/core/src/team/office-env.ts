/**
 * The office's key file (`$OFFICE_HOME/office.env`) has one line: `OFFICE_TOKEN=<key>`.
 * Reading and writing that line lives here so the server (which creates it) and the reporter
 * (which only reads it) can never disagree about the format.
 */
const TOKEN_LINE = /^OFFICE_TOKEN=([A-Za-z0-9_-]{32,})$/m;

export function formatOfficeEnv(token: string): string {
  return `OFFICE_TOKEN=${token}\n`;
}

/** Returns the key, or undefined when the text has no valid OFFICE_TOKEN line. */
export function parseOfficeToken(text: string): string | undefined {
  return TOKEN_LINE.exec(text)?.[1];
}
