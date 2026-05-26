import pino from "pino";

// CRITICAL: MCP stdio uses stdout for protocol frames.
// Every log line MUST go to stderr (fd 2), never stdout.
export const logger = pino(
  {
    level: process.env.LOG_LEVEL ?? "info",
    base: { service: "design-to-code-mcp" },
  },
  pino.destination(2),
);
