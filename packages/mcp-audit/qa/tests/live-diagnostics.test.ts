import { describe, expect, it } from "vitest";
import { classifyLiveFailure } from "../src/live-diagnostics.js";

describe("live diagnostic credential boundary", () => {
  it.each([
    ["Your API key was reported as leaked", "api-key-reported-leaked"],
    ["API_KEY_EXPIRED", "api-key-expired"],
    ["API_KEY_HTTP_REFERRER_BLOCKED", "api-key-restriction"],
    ["SERVICE_DISABLED", "api-service-disabled"],
    ["User location is not supported", "location-unsupported"],
    ["PERMISSION_DENIED", "permission-denied"],
    ["API_KEY_INVALID", "credentials-rejected"],
    ["RESOURCE_EXHAUSTED", "quota-or-rate-limit"],
    ["model not found", "model-unavailable"]
  ])("classifies without returning raw SDK text: %s", (message, category) => {
    const error = Object.assign(new Error("request failed"), {
      statusCode: 403,
      responseBody: JSON.stringify({ message, key: "private-test-value-never-return" })
    });
    const result = classifyLiveFailure(error);
    expect(result).toEqual({ category, statusCode: 403 });
    expect(JSON.stringify(result)).not.toContain("private-test-value");
  });

  it("does not serialize unknown errors or invalid status fields", () => {
    expect(classifyLiveFailure({ statusCode: "private-test-value" }))
      .toEqual({ category: "workflow-error", statusCode: undefined });
    expect(classifyLiveFailure(null)).toEqual({ category: "workflow-error", statusCode: undefined });
  });
});
