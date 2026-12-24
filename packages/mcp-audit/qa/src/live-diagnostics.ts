/** Return only fixed diagnostic labels: SDK errors may contain API credentials. */
export function classifyLiveFailure(error: unknown) {
  const detail = typeof error === "object" && error !== null ? error : {};
  const body = "responseBody" in detail && typeof detail.responseBody === "string" ? detail.responseBody.slice(0, 65536) : "";
  const message = (error instanceof Error ? error.message : "") + body;
  const category = /reported.as.leaked|API_KEY_LEAKED/i.test(message) ? "api-key-reported-leaked"
    : /API_KEY_EXPIRED|api.key.*expired/i.test(message) ? "api-key-expired"
    : /API_KEY_.*BLOCKED|referer.*blocked|referrer.*blocked/i.test(message) ? "api-key-restriction"
    : /SERVICE_DISABLED|has.not.been.used|service.*disabled/i.test(message) ? "api-service-disabled"
    : /location.*not.supported|country.*not.supported/i.test(message) ? "location-unsupported"
    : /quota|resource.exhausted|rate.limit/i.test(message) ? "quota-or-rate-limit"
    : /api.key.not.valid|API_KEY_INVALID|unauthenticated/i.test(message) ? "credentials-rejected"
    : /permission.denied|PERMISSION_DENIED/i.test(message) ? "permission-denied"
    : /not.found|not.supported.*generateContent/i.test(message) ? "model-unavailable"
    : /fetch.failed|ECONN|ENOTFOUND/i.test(message) ? "network-failure"
    : /approval request/i.test(message) ? "agent-did-not-request-approval"
    : /proposal not verified/i.test(message) ? "proposal-validation-failed"
    : "workflow-error";
  const rawStatus = "statusCode" in detail ? detail.statusCode : undefined;
  const statusCode = typeof rawStatus === "number" && Number.isInteger(rawStatus) && rawStatus >= 100 && rawStatus <= 599 ? rawStatus : undefined;
  return { category, statusCode };
}
