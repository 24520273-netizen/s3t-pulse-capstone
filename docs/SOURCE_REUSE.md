# Source Reuse Matrix

Source paths are relative to the outer Lab6_HW workspace.
The table records initial reuse candidates; the dated migration entries below
describe actual adaptations and evidence. Sentry remains deferred by user scope.

| Source | Reuse target | Planned integration |
|---|---|---|
| Lab6_HW/Homework1/client | apps/web | Evidence feed, stories, auth, upload |
| Lab6_HW/Homework1/server | apps/api | Express, Firebase, Cloudinary, MongoDB, Pusher |
| Lab6_HW/Homework2 | packages/mcp-audit | MCP tools, approval, agent loop, QA |
| Lab6_HW/Homework3/client | apps/web | Football dashboard/reducer; Sentry deferred |
| Lab6_HW/Homework3/e2e | tests/e2e | Dashboard and realtime tests |
| Reference/Lab4-HW1 | apps/web | Routing and accessible layouts |
| Reference/Lab4-HW2 | apps/api | REST API patterns |
| Reference/Lab4-HW3 | apps/web | Dossier routes, form context and hooks |
| Reference/lab5-hw/Homework1/src | apps/web | Reels, telemetry UI and Split Context |
| Reference/lab5-hw/Homework1/server | apps/api | Reels models and atomic endorsements |
| Reference/lab5-hw/Homework2 | apps/web | Browser WebMCP, consent and tool discovery |
| Reference/lab5-hw/Homework3 | apps/web, apps/api | Auth and realtime patterns |
| Reference/Lab2-HW1-3 | apps/web | Interactive UI patterns; inspection pending |
| Reference/Lab3-HW1-3 | apps/web | Hooks, state and CSS Modules; inspection pending |

## Migration Rules

- Inspect each module before copying.
- Convert reused JavaScript to strict TypeScript.
- Preserve useful tests and adapt them to the integrated system.
- Do not copy secrets, node_modules, build outputs or Git history.
- Review dependency compatibility and security advisories.
- Do not copy demo authentication bypasses into production.
- Use a dedicated database and authorized demonstration assets.


## Step 7 migration

Lab4-HW3 dossier fields, loading/retry/abort lifecycle, form validation, submission locking and payload replay checks were adapted to strict TypeScript. The capstone uses authenticated mutations, clientRequestId, and a MongoDB store instead of the original in-memory appeal list. Live persistence remains unverified.


## Step 8 migration

Lab5-HW1 filter intersection, synthetic telemetry calculations,
video playback request tracking, visibility cleanup, fixture metadata
and Reel model patterns were adapted to strict TypeScript.
The existing demoIdentity middleware was not migrated.


## Step 9 migration

Lab5-HW1 endorsement transaction, signature uniqueness, atomic increment,
duplicate response handling and concurrency-test patterns were adapted.
Firebase UID replaces the old demo-cookie and IP-based identity.
Production writes require a transaction-capable MongoDB deployment.


## Step 10 migration

Homework3 domain, state, fixtures and domain/reducer tests were moved
into @s3t-pulse/football for shared frontend/API use.
Metrics, match-history and fan-reaction components were adapted to
the capstone theme. The subscription channel was changed to
s3t-pulse-football to separate capstone events from Homework3.
The user confirmed Sentry, Lighthouse and Accessibility belong to Step 14.

## Step 12 migration

Lab5 Homework2 `webmcpRegistry.js`, `webmcpCompatibility.js` and
`useWebMcpTools.js` lifecycle/AbortSignal patterns were adapted to strict TypeScript.
`telemetryTool.js`, `timelineTool.js`, `appealTool.js` and `appealSecurity.js`
provided input validation, source identity checks, safe reference handling and
fail-closed consent sequencing. The capstone tools read its existing services.
There is no capstone timestamped ban endpoint; the timeline tool says so explicitly.
The consent/security tests and public/llms.txt documentation patterns were reused.
The current ToolManager adapter and actual browser modal consent replace the
old injected-only requestUserInteraction example. Local staging never submits.

## Step 13 server and Step 14 integration migration

Homework2's server tools, source allowlist/link checks, AST/regex scanner,
Playwright route checks, unified diff generation, stdio and validated loopback
HTTP transports were reused in packages/mcp-audit/server. Its server/agent
security regression tests were preserved. The capstone adds its actual workspace
default, configured audit origin and explicit apps/web/index.html patch target.

Step 14 reuses Homework2's single-use expiring approval gate, ToolLoopAgent stopWhen/cumulative
15-step controls, schema-validating MCP client and Gemini client factory were
reused in agent. Playwright MCP inspection, isolated fixture serving and the
self-healing before/after workflow were reused in qa. Source paths were resolved
relative to modules/packages rather than assuming Homework2's cwd. Deterministic
models were moved out of runtime code into tests; live QA has no mock fallback.

Homework2 already carries the Exercise2 implementation and its security tests;
Exercise2's corresponding transport/agent files were compared as reference.
No prior repository was modified or dependencies/build outputs copied.
