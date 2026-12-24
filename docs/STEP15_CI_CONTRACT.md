# Step 15 - CI Contract

- Use Node.js 24, matching package.json engines.
- Install locked dependencies with npm ci.
- Trigger CI on push, pull_request and workflow_dispatch.
- Grant contents: read permission.
- Install Playwright Chromium and Linux dependencies before tests.
- Run typecheck, lint, unit/integration tests, E2E and build.
- Any failed quality gate must fail the workflow.
- Record Step 15 logs and gates.json in evidence/step15.
- Upload quality logs and browser test reports as CI artifacts.
- Disable Sentry network reporting in E2E.
- Preserve existing mock authentication and realtime isolation.
- Keep MongoDB live suites separate from the standard quality gates.
- Do not require production service credentials for standard CI.
- Record GitHub Actions verification as pending until a real run passes.
