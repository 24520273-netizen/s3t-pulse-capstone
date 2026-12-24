# AI Failure Audit

This document records actual AI-assisted development failures,
their root causes, corrections and verification results.

No failures were recorded during capstone initialization.

## 2026-12-24 - Step 12 verification corrections

- Contract: C40-C42, preserve Step 1-11 regression checks.
- Observed: the new browser status used a second `role="status"`, breaking the existing dossier loading test; the E2E harness cast failed strict TypeScript; the evidence runner ANSI regex failed ESLint.
- Root cause: shared-shell semantics and test utility types were not checked against the existing suite before implementation.
- Correction: use ordinary descriptive text for browser availability, type the injected harness property as optional, and use Node's `stripVTControlCharacters`.
- Verification: rerun recorded in `evidence/step12/`; final status is documented in STEP12_VERIFICATION.md.
- Environment: the first Vitest attempt could not start because esbuild could not read a parent directory under the sandbox. It is not counted as a test failure. The RED capture was repeated with the registry temporarily withheld, then the implementation restored and focused tests run successfully. This replay is not evidence of a pre-implementation test run.

## 2026-12-24 - Step 13 migration corrections

- Contract: real RED evidence and ESLint.
- Observed: the first Step 13 RED command used unsupported Vitest `--include`, so no tests ran. The copied browser fixture JavaScript lacked browser globals for this repository's lint configuration.
- Correction: register the MCP test glob in vitest.config.ts and rerun RED before implementation; declare the fixture's `document` global. The valid RED capture is evidence/step13/red.txt.
- Observed tooling error: one apply_patch batch attempted both delete and add for the same path and was rejected without changes. The patch was corrected to an update and reapplied.
- Verification: focused MCP/agent tests and final gates are recorded in evidence/step13. No SDK API or test result was invented.
- Observed: real stdio tests exceeded their existing deadlines in the full suite when starting the source through tsx and eagerly importing TypeScript/Playwright.
- Correction: lazy-load the heavy tool implementations, build the MCP workspace before tests, and test its actual production stdio entry. Limit concurrent workers on the shared Windows host. Assertions and timeouts remain unchanged. The focused built-entry checks pass in 1.1-2.3 seconds; full regression evidence is recorded separately.
- Original verification blockers were missing Gemini configuration and inherited dependency advisories. Version audit findings remain visible after Mongoose 8 mitigation; live access was resolved later with the user's replacement key.

## 2026-12-24 - Step 13 continuation corrections

- Observed: an inline PowerShell/node preflight lost JavaScript quotes before execution, so it produced a syntax error and did not inspect configuration. Correction: use a literal here-string piped to node. The successful check prints booleans only; no credential values were exposed.
- Observed: npm install retained MongoDB 6.20.0 after adding the scoped override; npm ls detected the invalid resolution. Correction: npm update mongodb resolved 6.22.0. The actual installed tree and lockfile delta are recorded in dependency-remediation.json; no unverified install success was treated as remediation.
- Live workflow diagnostics initially withheld all details and could not distinguish authorization from local workflow failures. Correction: fixed diagnostic labels and numeric HTTP status extraction, with tests ensuring raw SDK bodies and credential-like values are never serialized. Both AI SDK and native Google SDK requests independently report 403 PERMISSION_DENIED. This external authorization failure is not presented as a passing live verification.

## 2026-12-24 - Step 14 integration verification

- The user changed the final scope back to Step 13 Custom Developer MCP and Step 14 Dual-Agent Integration. The existing pending changes were split; Step 13's exact staged tree was exported and independently passed its 401-test/11-E2E gates before commit. The earlier shared RED capture retains its actual provenance rather than being reconstructed to match the new numbering.
- Observed: the new combined JavaScript probe failed ESLint because URL lacked an explicit global declaration. Correction: declare URL and rerun ESLint. The actual recheck passes; the original failed attempt remains in evidence/step14/lint-first-attempt.txt. This did not weaken browser or approval checks.
- Live access resolution: the user's replacement key succeeded. The user explicitly approved the exact fixture patch in chat, relayed to the terminal boundary. Real Gemini completed four model steps and re-audit verified violations 1 -> 0; temporary fixture cleanup passed. The earlier 403 artifacts remain failed historical evidence, never relabeled as successes.

## 2026-12-24 - Step 16 deployment diagnosis

- Observed failure: Render built successfully but the API repeatedly failed during startup.
- Diagnostic limitation: the original generic startup log concealed the failing configuration field.
- Guidance correction: the actual Atlas UI used a Legacy URI String switch, which must be enabled to obtain the supported standard URI.
- Diagnostic evidence: the staged logger identified configuration failure for MONGODB_URI.
- Correction: use the Atlas-generated mongodb:// URI, preserve its TLS/replica-set options and supply the database credentials privately.
- Verification: Render became Live on 59bb465; public health returned ok; live status later showed healthy true, delivered 6 and failed 0.
- The user confirmed authenticated upload and automatic second-tab delivery; the public post was independently observed.
- Remaining risks: dependency advisories remain recorded; credential rotation and final evidence collection are not claimed complete.

## Entry Template

- Date:
- Contract:
- Observed failure:
- Root cause:
- Correction:
- Verification:
- Remaining risk:
