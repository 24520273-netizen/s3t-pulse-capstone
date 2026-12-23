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

Foundation phase. Features and verification are pending implementation.
