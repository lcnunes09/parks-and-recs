/**
 * Text a model writes is untrusted and only ever shown. Even so, a line that carries a link, a command, a path or
 * something shaped like a code is dropped, for every writer (local-fun-writer, "Unsafe text is dropped").
 * Ordinary talk (sentences, times, fractions, an apostrophe) must pass; a false positive only costs one line.
 */
const UNSAFE_PATTERNS: readonly RegExp[] = [
  /https?:\/\//i,
  /\bwww\./i,
  /\b[a-z0-9-]+\.(com|org|net|io|dev|app|ai|co|xyz|ru|cn|sh)\b/i,
  /`/,
  /<\/?[a-z][^>]*>/i,
  /\$\(|\$\{/,
  /\|\s*(sh|bash|zsh|powershell|cmd)\b/i,
  /\b(sudo|rm\s+-|chmod|chown|curl|wget|powershell|bash\s+-c|sh\s+-c|npm\s+(i|install|run)|git\s+(push|clone|reset)|docker\s+run)\b/i,
  /(^|\s)~\//,
  /(^|\s)\/[A-Za-z0-9._-]+\/[A-Za-z0-9._/-]*/,
  /\b[A-Za-z]:\\/,
  /(^|\s)\/(etc|home|usr|var|bin|sbin|root|tmp|mnt|opt|proc|sys|dev|users|windows|library|system)\b/i,
  /\\\\[A-Za-z0-9._-]+\\/,
  /\b[0-9a-f]{24,}\b/i,
  /[A-Za-z0-9+/=]{32,}/,
];

export function looksUnsafe(text: string): boolean {
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(text));
}
