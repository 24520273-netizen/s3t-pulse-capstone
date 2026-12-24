# S3T Pulse - Verified Civic & Media Hub

Lab 6 Mini Project - Web Development

## Overview

A unified full-stack application integrating two tracks:

- Track A: Social evidence, dossiers, media reels and endorsements.
- Track B: Man Dan FC losing-streak and standings tracker.

All demonstration data must be clearly identified as simulated.

## Monorepo Architecture

| Workspace | Responsibility |
|---|---|
| apps/web | React frontend and Browser WebMCP |
| apps/api | Express API, authentication, media and persistence |
| packages/mcp-audit | Developer MCP Server and ToolLoopAgent |
| tests/e2e | System-level Playwright tests |

## Documentation

- [System contracts](CONTRACT.md)
- [Agent rules](AGENTS.md)
- [AI failure audit](AI_FAILURE_AUDIT.md)
- [Source reuse matrix](docs/SOURCE_REUSE.md)

## Status

Steps 1-11 remain implemented; Step 12 Browser WebMCP is committed as 6266e1a.
See docs/STEP12_VERIFICATION.md for native discovery/read execution and clearly
separated injected runtime/consent tests. Local appeal staging never submits.

Latest authorized scope: Step 13 Custom Developer MCP, Step 14 Dual-Agent
Integration. See docs/STEP12_14_PLAN.md. No new Sentry, Lighthouse, CI/CD,
deployment, final submission or Step 15-17 work is included.

Step 13 provides the three schema-validated audit/proposal tools, restricted
workspace/origin, secure stdio/HTTP and isolated fixtures. See
packages/mcp-audit/README.md and docs/STEP13_VERIFICATION.md. Mongoose 8 dependency
mitigations and remaining raw audit findings are documented in
STEP13_DEPENDENCY_REMEDIATION.md under docs.

Step 13 is committed as 5da19ee, verified independently with 401 unit tests and
11 E2E. Step 14 adds the bounded agent and human-approved self-healing: live
Gemini completed four model steps, fixture violations 1 -> 0, with exact user
approval and cleanup. Native Browser WebMCP and Developer MCP also pass a
combined read-only probe on the same real local capstone. See
[Step 14 verification](docs/STEP14_VERIFICATION.md) and
[continuation handoff](docs/CONTINUATION_HANDOFF.md) for evidence and limitations.
Never place Gemini keys or real .env files in Git.

## Step 15 status

- Progress and limitations: [Step 15 status](docs/STEP15_STATUS.md).
- Dependency review: [Security review](docs/STEP15_SECURITY_REVIEW.md).
- Local verification: `npm.cmd run verify:quality -- 15`.
- GitHub Actions verification is pending the first remote run.
- Final screenshots and exported reports will be collected later.
