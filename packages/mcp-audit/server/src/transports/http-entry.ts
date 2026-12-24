import "dotenv/config";

import { configuredWorkspace, configuredAuditOrigin } from "../workspace.js";

import {
  startHttpTransport
} from "./http.js";

const port = Number(process.env.MCP_PORT ?? 3002);

if (
  !Number.isInteger(port) ||
  port < 1 ||
  port > 65535
) {
  throw new Error("Invalid MCP port");
}

const server = await startHttpTransport(
  configuredWorkspace(),
  port,
  { auditOrigin: configuredAuditOrigin() }
);

console.error(
  `MCP HTTP server ready at http://127.0.0.1:${port}/mcp`
);

function shutdown() {
  server.close();
  server.closeAllConnections();
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
