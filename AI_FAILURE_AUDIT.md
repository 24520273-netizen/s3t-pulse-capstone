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

## Entry Template

- Date:
- Contract:
- Observed failure:
- Root cause:
- Correction:
- Verification:
- Remaining risk:
