import * as z from "zod/v4";

export const emptyInputSchema = z.strictObject({});

export const pathInputSchema = z.strictObject({
  path: z.string().min(1).max(260)
});

export const listOutputSchema = z.strictObject({
  files: z.array(z.string())
});

export const sourceOutputSchema = z.strictObject({
  path: z.string(),
  source: z.string()
});

export const auditOutputSchema = z.strictObject({
  path: z.string(),
  issues: z.array(z.strictObject({
    rule: z.string(),
    message: z.string()
  }))
});

export const patchOutputSchema = z.strictObject({
  path: z.string(),
  before: z.string(),
  after: z.string()
});

export const secretFindingSchema = z.strictObject({
  path: z.string().min(1),
  line: z.number().int().positive(),
  rule: z.enum([
    "hardcoded-secret",
    "exposed-token",
    "unsafe-env-config"
  ]),
  detector: z.enum(["ast", "regex"]),
  redacted: z.literal("[REDACTED]")
});

export const secretScanOutputSchema = z.strictObject({
  scannedFiles: z.number().int().nonnegative().max(200),
  findings: z.array(secretFindingSchema).max(200),
  truncated: z.boolean()
});

export const routeAuditInputSchema = z.strictObject({
  url: z.string().url().max(2048)
});

export const routeViolationSchema = z.strictObject({
  rule: z.enum([
    "button-name",
    "input-label",
    "heading-order",
    "image-alt"
  ]),
  message: z.string()
});

export const routeAuditOutputSchema = z.strictObject({
  url: z.string(),
  violationCount: z.number().int().nonnegative(),
  violations: z.array(routeViolationSchema)
});

export const accessibilityProposalSchema = z.strictObject({
  path: z.enum(["index.html", "apps/web/index.html"]),
  before: z.string().max(262144),
  after: z.string().max(262144),
  diff: z.string().min(1).max(1048576)
});
