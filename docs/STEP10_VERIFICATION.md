# Step 10 - Football tracker integration

## Architecture

- Shared @s3t-pulse/football workspace.
- Shared domain calculations, reducer and Zod schemas.
- Unified GET /api/v2/football snapshot API.
- Football route within the existing application shell.
- Existing theme tokens and scoped Football CSS Module.

## Reused from Homework 3

- Losing-streak calculation and match upsert.
- Standings validation, delta and second-from-bottom detection.
- Dashboard event validation and deduplication.
- Fan reactions, metrics and match-history components.
- Subscription cleanup pattern.
- 64 domain and reducer tests.

## Verification

The operator completed the quality gates before recording this document.

- Migrated domain/reducer tests passed.
- API/client/UI integration tests passed.
- Responsive browser tests passed at 320, 390, 768 and 1440 pixels.
- Screenshots under evidence/step10 use mocked HTTP.
- UI realtime tests use an injected fake subscriber.
- The snapshot API currently uses clearly labeled simulated fixtures.
- Football MongoDB persistence remains Step 11 work.
- Live Pusher delivery is not verified by these tests.
- Capstone channel: s3t-pulse-football.
- Event name: dashboard-event.
- Existing endorsement concurrency remains separately verified or pending.
- Previously reported dependency advisories remain unresolved.
