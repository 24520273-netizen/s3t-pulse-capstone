# Step 14 - Dual-Agent Integration

Latest user scope: Browser WebMCP for application users plus Developer MCP for
QA/developers. C36-C39 and regression of the Browser WebMCP boundary apply.
No new Sentry, Lighthouse, CI/CD or deployment work belongs to this step.

- Reuse the verified Homework2 ToolLoopAgent and source approval gate. Max 15
  cumulative model steps across approval resumes, enforced by stopWhen.
- Read-only tools may run automatically. Mutations require an exact human
  decision at the execution boundary; prompt text or SDK metadata cannot grant it.
- Reject stale/tampered/expired/replayed approvals, mismatched call IDs/paths,
  aborted executions, unsafe links and concurrent source changes.
- Use real Playwright MCP discovery/snapshots and local-origin restrictions.
- Isolated QA: audit, propose, pause, explicit user decision, apply exactly the
  approved fixture patch, re-audit and clean up. Never damage production for demo.
- Preserve Browser WebMCP schemas, consent/rejection, cleanup and fallback tests;
  verify the browser and developer tools against the same running local capstone.
- Test both approve and deny, step limits, security boundaries and re-audit.
  Clearly label deterministic models/automated decisions. Live Gemini must use
  actual local credentials and actual human approval; no mock fallback.
- Gates: strict typecheck, lint, unit/integration/security regressions, Playwright
  E2E, production build, live self-healing evidence, review/secret checks and a
  separate commit. Stop after Step 14; do not push.

RED provenance: the initial shared Step 13 capture was made before these reused
agent/QA modules were implemented, while they belonged to Step 13 under the then
current scope. The user subsequently reassigned them to Step 14. Do not invent a
second pre-implementation RED run to match the revised numbering.
