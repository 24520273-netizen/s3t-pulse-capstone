# S3T Pulse - Capstone Contracts

All contracts are initially pending verification.

## Verification updates

- Step 12: C30-C32 implemented and verified; native document.modelContext
  discovery/read-only execution and unsupported-browser fallback are separately
  recorded from injected runtime/consent tests. See docs/STEP12_VERIFICATION.md.
- Step 13: C33-C35 server implementations and local regressions are present.
  Mongoose 8 dependency mitigation and remaining raw audit findings are recorded in
  docs/STEP13_DEPENDENCY_REMEDIATION.md.
- Step 14: C36-C39 implemented and verified with 466 unit/integration tests,
  11 E2E, actual native browser/developer MCP on the same capstone, and live
  Gemini with explicit user-approved fixture repair (four steps, violations
  1 -> 0, cleanup verified). See docs/STEP14_VERIFICATION.md. Sentry, Lighthouse,
  CI/CD and deployment remain deferred by the user's latest scope.
- The latest user instruction assigns Custom Developer MCP to Step 13 and
  Dual-Agent Integration, ToolLoopAgent and self-healing QA to Step 14. See
  docs/STEP12_14_PLAN.md. Step 15-17 work remains outside this continuation.

## A. Architecture
- C01: One monorepo with web, API and MCP workspaces.
- C02: Both tracks share navigation and a unified API.
- C03: React 19, TypeScript strict and Zod validation.
- C04: React Router v7 and dynamic dossier routes.
- C05: Split Context, pure reducer and appropriate FormContext.
- C06: Responsive semantic HTML, Grid and Flexbox.
- C07: Accessible controls, keyboard navigation and focus states.

## B. Media and Evidence
- C08: Firebase authentication and guarded mutations.
- C09: Unauthorized API requests return HTTP 401.
- C10: Signed direct media upload without proxying full media binaries.
- C11: Validate file metadata, file signatures, tickets and ownership.
- C12: Evidence feed, post cards and incident stories.
- C13: Dynamic dossier pages.
- C14: Video reels with a smooth 60fps rendering target.
- C15: Simulated telemetry HUD clearly identified as simulated.
- C16: Atomic endorsement counter with duplicate prevention.

## C. Football Dashboard
- C17: Accurate consecutive losing streak.
- C18: Win and draw reset the losing streak.
- C19: Duplicate matches and events do not change state twice.
- C20: Standings delta and second-from-bottom detection.
- C21: Post-match fan reaction stories.
- C22: All football fixtures are clearly marked as demo data.

## D. Backend and Realtime
- C23: Express 5 REST API and centralized error handling.
- C24: Mongoose 8 models with timestamps and required indexes.
- C25: Use a dedicated capstone database.
- C26: Validate API request and response boundaries.
- C27: MongoDB Change Streams and Pusher synchronization.
- C28: Realtime subscription cleanup and event deduplication.
- C29: Atomic operations remain correct under concurrent requests.

## E. Dual Agents
- C30: Browser WebMCP tool discovery and compatibility handling.
- C31: Browser agent consent before mutations.
- C32: Publish tool discovery documentation through llms.txt.
- C33: Custom Developer MCP Server v2.
- C34: Secret scanning with sensitive values redacted.
- C35: Accessibility audit and safe patch proposal tools.
- C36: ToolLoopAgent with stopWhen and a 15-step limit.
- C37: Human approval before source mutations.
- C38: Workspace boundaries and patch safety.
- C39: Playwright MCP self-healing QA with re-audit.

## F. Quality Gates and Observability
- C40: Unit and integration tests pass.
- C41: Headless Playwright E2E tests pass.
- C42: Typecheck, lint and production builds pass.
- C43: GitHub Actions runs on push and pull requests.
- C44: Sentry captures runtime errors and browser tracing.
- C45: Measure LCP, INP and CLS using supported SDK APIs.
- C46: Lighthouse Accessibility is at least 95 on main routes.
- C47: No unexpected browser console errors or warnings.
- C48: Verify a working public deployment.
- C49: Record actual live integration and verification evidence.

## G. Governance
- C50: Never commit secrets or actual environment credentials.
- C51: Document source reuse and architecture.
- C52: Record only actual AI failures and verified corrections.
- C53: Preserve all previous repositories.
- C54: Use authorized assets and clearly labeled simulated data.
- C55: Final Git working tree is clean.
