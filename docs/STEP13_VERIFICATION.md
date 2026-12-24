# Step 13 - Developer MCP verification

Final user scope assigns this step to the Custom Developer MCP Server. Agent and
live self-healing implementation/evidence are kept in Step 14. Before committing,
the staged server-only tree is exported and independently tested; its final gate
results and exact test counts are in evidence/step13/gates.json and command logs.
All five gates PASS: strict typecheck, lint, 401 Vitest tests in 54 files,
11 Playwright E2E tests and production build. The export contains no Step 14
agent/QA source. Eight additional live MongoDB tests pass after the driver update.

The broader 466-test integration regression previously passed and is preserved
separately under Step 14. It is not used as the sole proof of this commit's tree.

Verified server behavior includes strict schemas for all three tools, redacted
bounded scanning, allowlisted source access, link/traversal rejection, safe unified
diff proposals, actual capstone workspace defaults, local-origin Playwright audit,
real stdio/HTTP discovery and protocol negotiation, stderr-only diagnostics and
Host/Origin validation. No server tool can directly apply a proposed patch.

## Dependency treatment

Mongoose remains 8.24.15. MongoDB is 6.22.0 through a scoped override; the high
timeout advisory is patched. Remaining SRV/OIDC vendor workarounds are enforced
and covered by 18 new policy tests plus existing isolation tests. Eight real
MongoDB transaction/concurrency/persistence/change-stream tests pass, and the
actual capstone connector verifies s3t-rs PRIMARY on port 27018.

Raw npm-audit-remediated.json exits 1 with two critically classified packages
through version-range inheritance. No advisory is suppressed and no clean audit
is claimed. See STEP13_DEPENDENCY_REMEDIATION.md for evidence and limits.

## Evidence distinctions

Server transport/browser/filesystem checks are real local integrations. API HTTP
and browser runtime injections in existing regression tests remain simulations.
The initial shared RED capture contains missing server/agent/QA modules before
implementation; its provenance is retained, not replayed as a new test run.
Earlier stdio timeout attempts and corrections remain in the evidence directory.
Live Gemini and explicit human approval records are in evidence/step14.
No previous repository, production fixture source or GitHub remote was changed.
