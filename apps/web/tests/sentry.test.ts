import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Sentry from "@sentry/react";
import { initializeSentry } from "../src/sentry";

vi.mock("@sentry/react", () => ({
  init: vi.fn(),
  reactRouterBrowserTracingIntegration: vi.fn(() => ({
    name: "ReactRouterTracing"
  }))
}));

const demoDsn = "https://public@example.invalid/1";

describe("Sentry initialization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([undefined, "", "   "])(
    "does not initialize when DSN is %j",
    dsn => {
      const enabled = initializeSentry({
        dsn,
        environment: "development"
      });

      expect(enabled).toBe(false);
      expect(Sentry.init).not.toHaveBeenCalled();
      expect(
        Sentry.reactRouterBrowserTracingIntegration
      ).not.toHaveBeenCalled();
    }
  );

  it("enables monitoring and routing with development sampling", () => {
    const enabled = initializeSentry({
      dsn: demoDsn,
      environment: "development"
    });

    expect(enabled).toBe(true);
    expect(Sentry.init).toHaveBeenCalledOnce();
    expect(
      Sentry.reactRouterBrowserTracingIntegration
    ).toHaveBeenCalledOnce();

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: demoDsn,
        environment: "development",
        tracesSampleRate: 1,
        integrations: [
          expect.objectContaining({ name: "ReactRouterTracing" })
        ]
      })
    );
  });

  it("uses lower sampling in production", () => {
    initializeSentry({
      dsn: demoDsn,
      environment: "production"
    });

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        environment: "production",
        tracesSampleRate: 0.1
      })
    );
  });

  it("disables sensitive automatic data collection and trace headers", () => {
    initializeSentry({
      dsn: demoDsn,
      environment: "development"
    });

    expect(Sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        tracePropagationTargets: [],
        dataCollection: expect.objectContaining({
          userInfo: false,
          cookies: false,
          httpHeaders: false,
          httpBodies: [],
          urlQueryParams: false,
          genAI: { inputs: false, outputs: false },
          mcp: { inputs: false, outputs: false }
        })
      })
    );
  });
});
