# Step 15 - Dependency Security Review

Review date: 2026-12-24

## Installed versions
- mongoose: 8.24.15
- mongodb: 6.22.0, through the existing override
- npm audit reports 2 critical affected packages.

## Advisories
- GHSA-qmhq-mh7j-xr7c: SRV validation, Critical.
  Patched MongoDB driver: 7.8.0.
- GHSA-c5cf-gf4q-92vj: OIDC ENVIRONMENT confusion, Moderate.
  Patched MongoDB driver: 7.9.0.

Mongoose inherits the affected driver's severity.
The installed driver remains unpatched.
The npm registry's 8x tag currently points to Mongoose 8.24.15.

## Reviewed mitigation
apps/api/src/mongo-policy.ts accepts only mongodb:// connections.
It rejects authMechanismProperties and OIDC authentication.
Duplicate authentication mechanism options are rejected.

apps/api/src/db.ts calls assertSupportedMongoConnection()
before mongoose.connect(). Its connection options do not
provide OIDC callbacks.

## Verification
Boundary regression tests:
apps/api/tests/mongo-policy.step15.test.ts

These tests mock database access. Refer to the generated
Step 15 test logs for their actual execution results.

Audit snapshot: evidence/step15/npm-audit.json
Quality results: evidence/step15/gates.json

## Remaining limitations
These controls mitigate the reviewed connection path.
They do not patch the dependency or produce a clean npm audit.
Mongoose 8 is retained under the agreed project constraint.
Future deployment must preserve the connection policy.
Changing connection paths or enabling SRV/OIDC requires review.

## References
https://github.com/advisories/GHSA-qmhq-mh7j-xr7c
https://github.com/advisories/GHSA-c5cf-gf4q-92vj
