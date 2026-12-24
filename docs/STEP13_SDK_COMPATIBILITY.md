# Step 13 - Installed MCP SDK compatibility

The shared workspace dependency selections reuse Homework2. The server uses
@modelcontextprotocol/server 2.5.0, client 2.5.0, node 2.1.2 and Zod 4.6.7.
Installed declarations verify McpServer, serveStdio, createMcpHandler and
StdioClientTransport. Real stdio/HTTP tests negotiate protocol 2026-07-28;
raw stdout is independently checked for valid JSON-RPC and stderr diagnostics.

AI SDK/Google/Playwright MCP dependencies are selected in the shared workspace
manifest for the following integration step. Their runtime implementation and
live verification belong to Step 14, not to this server-only commit.
See evidence/step13/sdk-versions.txt for the actual dependency tree.

The initial offline install audit summary is not a live advisory lookup. Raw
online audit results are preserved separately with their real exit status.

Official reference: https://ts.sdk.modelcontextprotocol.io/v2/serving/stdio
