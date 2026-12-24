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
live Gemini/self-healing are provided separately by Step 14. The server itself
needs no model API credentials.

See docs/STEP13_CONTRACT.md and docs/STEP13_SDK_COMPATIBILITY.md at the repo root.

## Step 14 live self-healing

Configure GEMINI_API_KEY and GEMINI_MODEL in the ignored packages/mcp-audit/.env
or process environment, never in chat or Git. From the root run:

npm.cmd run qa:live --workspace @s3t-pulse/mcp-audit

The CLI copies the teaching fixture to an owned temporary directory and uses
real Gemini, MCP and Playwright. It pauses with the exact diff and a single-use
approval ID. Only an explicit matching terminal decision may apply the patch;
other input denies. Approval expires after ten minutes. The execution boundary
also checks call identity, source identity, paths, cancellation and replay.
The workflow re-audits and removes its temporary fixture/services in finally.

There is no runtime mock model or approval shortcut. Deterministic models and
automatic decisions are test-only. Missing credentials stop before a model call.
SDK errors are classified to fixed labels/status codes; raw bodies, request URLs
and headers are not logged because they can contain credentials.

Live verification has passed with the user's exact approval: four model steps,
violations 1 -> 0. The earlier HTTP 403 attempts remain as failed historical
evidence. See docs/STEP14_VERIFICATION.md and evidence/step14 at the repo root.

Browser tools remain in apps/web, separately constrained to application data
and local draft consent. Developer MCP has no browser authentication bypass or
arbitrary write tool. Run node scripts/probe-dual-agents.mjs after the production
build to verify both systems against the real local capstone/API. It requires
the existing replica set and local API configuration, makes no source mutation,
and stops only its own web/API/MCP/browser processes. Native WebMCP currently
requires experimental Chromium flags; unsupported-browser fallback is verified
separately in Step 12. This phase adds no Sentry or Lighthouse integration.
