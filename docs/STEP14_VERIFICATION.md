# Step 14 - Dual-Agent Integration verification

Latest user scope: Browser WebMCP plus Developer MCP, ToolLoopAgent, human
approval and isolated self-healing QA. No Sentry, Lighthouse, CI/CD or deployment
was added. Step 13 is independently committed as 5da19ee.

Installed integration versions: ai 7.1.5, @ai-sdk/google 4.0.139, @google/genai
3.9.0 and @playwright/mcp 0.0.87. ToolLoopAgent, isStepCount, stopWhen and
toolApproval are checked against installed declarations and actual execution,
including the cumulative budget across approval resumes. No SDK API was invented.

## Live Gemini and human decision

The first configured key returned HTTP 403 PERMISSION_DENIED via both AI SDK
and native Google GenAI SDK. These failed attempts are retained and are not
passing evidence. The user replaced the key locally with one from an eligible
project. No key or raw provider error body was printed or saved in evidence.

The real ToolLoopAgent then audited the temporary fixture and paused before
mutation. The user explicitly approved request
6d43273c-d4cc-417c-8675-d4e623f1db12 in chat. That exact approval was relayed to the
terminal execution boundary; it was not an automated test approval.

- Only temporary index.html changed: add alt="Demo logo" to the existing logo.
- Actual Gemini workflow: repaired, four cumulative model steps (maximum 15).
- Real Playwright MCP and developer audit: violations 1 -> 0.
- MCP Developer protocol era: modern; third-party Playwright MCP era: legacy.
  No v2 protocol claim is made for the Playwright server.
- Fixture cleanup check: zero remaining s3t-qa-live-* temporary directories.
- Production source was not used as the repair fixture.

Evidence: live-session.json, human-approval.json, live-pending.json and
cleanup-check.json under evidence/step14. Earlier permission-denied/provider
probe artifacts are historical failures. Future qa:live runs write to Step 14.

## Both agent systems on the real capstone

scripts/probe-dual-agents.mjs starts owned web/API/MCP services and connects both
systems to the same real local capstone production build and dedicated MongoDB.
It does not inject a browser runtime or mock HTTP/model responses.

Native Chromium 160.0.8195.19 document.modelContext discovers the three Browser
WebMCP tools. Both read tools execute against real API data, retaining fictional
and synthetic labels and reporting timestamp comparison unavailable. Developer
MCP discovers its three required tools and audits the same dossier route:
zero violations in its four targeted rule families. The production HTML's
unsupported teaching-logo proposal is rejected; its hash stays unchanged.
No mutation is performed by this combined probe. It stops its owned services.

Evidence: dual-agent.json and dual-agent-dossier.png. Browser WebMCP currently
requires experimental Chromium flags; default-browser fallback and current-draft
ToolManager compatibility have separate Step 12 evidence/tests.

## Automated regression

The final authoritative gate results are in evidence/step14/gates.json and the
per-command logs. All final individual gates PASS: strict typecheck, ESLint,
466 Vitest tests in 64 files, 11 Playwright E2E tests and production build.
The original aggregate command exited 1 for lint; the corrected lint recheck
exited 0 and is explicitly recorded in the final gate manifest.
The final suite includes agent step budget, pending approval,
explicit denial/no-write, approved execution, stale/tampered/expired/replayed
approval, path/link/call-ID/cancellation boundaries and re-audit. It also regresses
Step 1-13 functionality, Browser WebMCP consent, rejection, cleanup and fallback.

The new JavaScript probe initially failed ESLint for the URL global. The global
was declared and the actual lint recheck passed. The original lint/aggregate
attempt and the recheck are retained separately; a failed command is not relabeled.

Model responses and automatic approve/deny choices in deterministic tests are
simulations. Local MCP transports, Playwright/browser/filesystem interactions are
real. The explicit user-approved live Gemini session above is separate evidence.
Initial shared RED provenance is explained in STEP14_CONTRACT.md; no replayed or
newly invented pre-implementation run is claimed for the revised numbering.

## Remaining limits

Raw npm audit still exits 1 for the Mongoose/MongoDB version ranges. The high
advisory is patched by driver 6.22.0; vendor SRV/OIDC workarounds are enforced and
tested while retaining Mongoose 8. See STEP13_DEPENDENCY_REMEDIATION.md.
The route audit covers four rule families and its zero is not Lighthouse or full
WCAG conformance. The patch generator is a targeted teaching-logo repair, not a
general-purpose source editor. Sentry Dashboard/live telemetry was not verified.
