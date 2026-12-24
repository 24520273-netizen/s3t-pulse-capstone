import { initializeSentry } from "./sentry";

export const sentryEnabled = initializeSentry({
  dsn: import.meta.env.MODE === "test"
    ? undefined
    : import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE
});
