/** A valid raw event used as the starting point for tests. Fake values only. */
export function validRawEvent(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    eventId: "evt-0001",
    agentId: "builder",
    sessionId: "sess:abc_123",
    project: "parks-and-recs",
    type: "tool_started",
    occurredAt: "2026-12-04T10:00:00-07:00",
    source: "claude_code_hook",
    tool: "Bash",
    label: "Running tests",
    ...overrides,
  };
}
