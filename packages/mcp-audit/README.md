# Capstone Developer MCP

Step 13 provides scan_env_secrets, audit_wcag_route and propose_a11y_patch using
strict input/output schemas. Scanner findings are redacted; route audit covers
four targeted rule families. Proposals are read-only and the targeted teaching
logo repair fails closed for unsupported changes. This is not full WCAG proof.

Build from the repository root with npm.cmd run build --workspace @s3t-pulse/mcp-audit.
Configure an MCP host to launch node directly with the absolute argument
packages/mcp-audit/dist/server/src/transports/stdio.js. Avoid npm banners on
protocol stdout. Diagnostics use stderr. The default root is derived from the
entry module, independent of the host's current directory.

Operator-only environment settings:

- MCP_WORKSPACE_ROOT: optional explicitly authorized root; never model input.
- MCP_AUDIT_ORIGIN: exact loopback HTTP origin, default http://127.0.0.1:5173.
- MCP_PORT: optional HTTP port, default 3002. The /mcp endpoint binds 127.0.0.1
  and validates Host and Origin.

Use npm.cmd run mcp:stdio or mcp:http for development. Agent approval and isolated
live Gemini/self-healing are added separately in Step 14. Shared dependency
selections are already pinned; no model API credentials are needed for this server.

See docs/STEP13_CONTRACT.md and docs/STEP13_SDK_COMPATIBILITY.md at the repo root.
