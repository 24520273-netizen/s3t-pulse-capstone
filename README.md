# S3T Pulse - Verified Civic & Media Hub

Lab 6 Mini Project - Web Development

Live staging: [S3T Pulse](https://s3t-pulse.onrender.com).
Verification and limitations: [Step 16-17 status](docs/STEP16_17_STATUS.md).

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

## Current status

- Monitoring and CI are configured; live staging is deployed.
- Local Step 16 quality gates passed.
- [Verified CI run 3](https://github.com/24520273-netizen/s3t-pulse-capstone/actions/runs/51582832695) passed for commit 59bb465.
- Login, image upload and second-tab updates were confirmed by the user.
- Five reels and the uploaded post were observed on staging.
- Final screenshots/reports and four bonus tasks are deferred.
- The retained 60 FPS device clip does not fulfill the Handcam POV requirement.
- See [current verification scope](docs/STEP16_17_STATUS.md) and the existing security review.

## Implementation history

Steps 1-11 remain implemented; Step 12 Browser WebMCP is committed as 6266e1a.
See docs/STEP12_VERIFICATION.md for native discovery/read execution and clearly
separated injected runtime/consent tests. Local appeal staging never submits.

The earlier Steps 12-14 continuation is documented in docs/STEP12_14_PLAN.md.
Subsequent monitoring, CI, deployment and final documentation are summarized
in the current status above.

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
- GitHub Actions verification passed: [run 3](https://github.com/24520273-netizen/s3t-pulse-capstone/actions/runs/51582832695).
- Final screenshots and exported reports will be collected later.
