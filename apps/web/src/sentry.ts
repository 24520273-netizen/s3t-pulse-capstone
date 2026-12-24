import * as Sentry from "@sentry/react";
import { useEffect } from "react";
import {
  createRoutesFromChildren,
  matchRoutes,
  useLocation,
  useNavigationType
} from "react-router-dom";

export interface MonitoringOptions {
  dsn?: string;
  environment: string;
}

export function initializeSentry({
  dsn,
  environment
}: MonitoringOptions): boolean {
  const normalizedDsn = dsn?.trim();

  if (!normalizedDsn) {
    return false;
  }

  Sentry.init({
    dsn: normalizedDsn,
    environment,
    integrations: [
      Sentry.reactRouterBrowserTracingIntegration({
        useEffect,
        useLocation,
        useNavigationType,
        createRoutesFromChildren,
        matchRoutes
      })
    ],
    tracesSampleRate: environment === "production" ? 0.1 : 1,
    tracePropagationTargets: [],
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      graphQL: {
        document: false,
        variables: false
      },
      genAI: {
        inputs: false,
        outputs: false
      },
      mcp: {
        inputs: false,
        outputs: false
      },
      databaseQueryData: false,
      queues: false,
      stackFrameVariables: false,
      frameContextLines: 0
    }
  });

  return true;
}
