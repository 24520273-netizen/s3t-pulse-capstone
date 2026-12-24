# Step 13 - Mongoose 8 dependency remediation

The user authorized remediation within Mongoose 8. The registry currently has
Mongoose 8.24.15 as the latest 8.x release, depending on MongoDB ~6.20.0.
Mongoose remains 8.24.15; a scoped npm override pins its driver to 6.22.0.
The only changed existing package version is mongodb 6.20.0 -> 6.22.0; see
evidence/step13/dependency-remediation.json. No driver 7 or Mongoose 9 was forced.

| Advisory | Treatment within this contract |
|---|---|
| GHSA-77w5-j825-v4qm (timeout replies, high) | Patched by driver 6.22.0; URI timeoutMS is also rejected |
| GHSA-qmhq-mh7j-xr7c (SRV validation, critical) | Vendor workaround enforced: only mongodb://, reject mongodb+srv:// before driver invocation |
| GHSA-c5cf-gf4q-92vj (OIDC, moderate) | Vendor workaround enforced: reject authMechanismProperties; allow only default/SCRAM authentication; no OIDC callbacks are configured |

The URI policy runs both in environment validation and connectDatabase. It
normalizes query parameter case/encoding, rejects duplicate authentication
parameters, and never echoes URI credentials in policy errors. The application
does not accept model/user-supplied Mongo connection options. Future entry points
must preserve this boundary; an arbitrary same-user process is not sandboxed by it.

The additional regression first failed (14 failed, four passed), then passed
(18 policy tests plus two existing isolation tests). Evidence is recorded in
mongo-policy-red.txt and mongo-policy-green.txt. The existing isolated live
replica-set suites also pass: three concurrency/transaction tests and five live
football persistence/change-stream tests. mongo-compatibility.json verifies the
actual application connector against s3t-rs PRIMARY and s3t_pulse_capstone.

Raw npm audit still exits 1 and reports two packages at critical severity through
mongoose -> mongodb. npm-audit-remediated.json is unsuppressed: the high advisory
is gone, but the unpatched SRV/OIDC version ranges remain. This is a constrained
application mitigation, not a vulnerability-free dependency tree or an upstream
fix. A future decision to enable SRV or OIDC requires a patched supported stack
and renewed verification. Step 14 live Gemini verification remains a separate
completion requirement, regardless of these mitigations.

Primary sources checked on 2026-12-24:

- [MongoDB timeout advisory](https://github.com/mongodb/node-mongodb-native/security/advisories/GHSA-77w5-j825-v4qm)
- [MongoDB SRV advisory and standard-URI workaround](https://github.com/mongodb/node-mongodb-native/security/advisories/GHSA-qmhq-mh7j-xr7c)
- [MongoDB OIDC advisory and connection-property workaround](https://github.com/mongodb/node-mongodb-native/security/advisories/GHSA-c5cf-gf4q-92vj)
- [Mongoose maintained versions](https://mongoosejs.com/docs/version-support.html)
