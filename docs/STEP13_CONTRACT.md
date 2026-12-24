# Step 13 - Custom Developer MCP Server

Latest user-confirmed scope: C33-C35 and server-side C38. ToolLoopAgent and
self-healing QA are committed separately in Step 14. Reuse Homework2/Exercise2
without editing their repositories.

- MCP SDK v2 and Zod v4: validate installed declarations and actual transport
  negotiation rather than guessed APIs or protocol support.
- Required tools: scan_env_secrets, audit_wcag_route, propose_a11y_patch. Strict
  input/output schemas; proposals never apply changes. No arbitrary apply tool.
- Derive the capstone workspace independently of caller cwd. Optional workspace
  override is operator configuration, never model input. Require an explicit
  loopback audit origin; reject external navigation, writes and redirects.
- Bounded AST/regex scanner redacts values and reports truncation. Never return
  source excerpts containing matching credentials.
- Source allowlists reject traversal, absolute paths, links/junctions and hard
  links. Unified diff proposals must match the requested allowlisted source.
- Stdio stdout contains JSON-RPC frames only; diagnostics use stderr. Optional
  Streamable HTTP binds loopback and validates Host/Origin.
- Required gates: strict typecheck, ESLint, unit/security/integration regression,
  real MCP discovery/transports, Playwright E2E and production build.

## Mongoose 8 dependency remediation

Keep Mongoose 8.24.15. Scope its driver override to MongoDB 6.22.0 and verify real
replica-set operations. Enforce vendor workarounds for remaining advisories:
reject SRV, authMechanismProperties, OIDC and timeoutMS at configuration and
connection boundaries. Only default/SCRAM authentication is supported. Never
include URI credentials in errors. Retain the unsuppressed npm audit result:
version findings remain; application mitigation is not an upstream fix or a
zero-vulnerability dependency tree. See STEP13_DEPENDENCY_REMEDIATION.md.
