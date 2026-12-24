# Step 15 - Sentry Contract

## Initialization
- Initialize monitoring before application startup.
- Missing or blank VITE_SENTRY_DSN disables initialization.
- Read DSN from environment configuration.
- Use development or production environment labels.
- Trace sampling: 1.0 for development, 0.1 for production.

## Integration
- Capture React 19 errors.
- Instrument React Router navigation.
- Monitor Core Web Vitals.
- Preserve existing routes and authentication behavior.

## Data collection
- Disable automatic user identity collection.
- Disable cookies, HTTP headers, HTTP bodies and URL query collection.
- Disable AI and MCP input/output collection.
- Do not enable Session Replay.
- Do not add distributed tracing headers to API requests.

## Verification
- Configuration tests use mocked SDK calls and no real credentials.
- Run typecheck, lint, regression tests and build.
- Verify an actual error and telemetry on Sentry separately.
- Do not record live verification PASS before observing results.
