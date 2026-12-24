import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createServer } from "../server.js";
import { configuredWorkspace, configuredAuditOrigin } from "../workspace.js";

try {
  const root = configuredWorkspace();
  const auditOrigin = configuredAuditOrigin();
  console.error("MCP server ready");
  serveStdio(() => createServer(root, { auditOrigin }));
} catch {
  console.error("MCP startup failed; check workspace and audit origin configuration");
  process.exitCode = 1;
}
