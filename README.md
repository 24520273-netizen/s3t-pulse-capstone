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

Steps 1-11 are implemented; see [Step 11 live verification](docs/STEP11_VERIFICATION.md).
Step 12 Browser WebMCP adds three validated tools to the shared shell, with
unsupported-browser fallback and browser modal confirmation before local draft
staging. It never submits an appeal; use the existing authenticated dossier form.
See [Step 12 contract](docs/STEP12_CONTRACT.md) and `/llms.txt` for discovery.

Run `npm.cmd run verify:quality -- 12` for the recorded regression gates.
The user-confirmed continuation is documented in [Steps 12-14](docs/STEP12_14_PLAN.md).
Step 13 includes MCP, ToolLoopAgent and self-healing QA; Step 14 is Sentry,
Lighthouse and Accessibility. No deployment or Step 15-17 work is included.
