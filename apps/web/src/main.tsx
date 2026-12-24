import { sentryEnabled } from "./instrument";
import { reactErrorHandler } from "@sentry/react";
import type { SubscribeToPosts } from "./realtime";
import { deferEffectResource } from "./hooks/deferEffectResource";
import { ClientAuthProvider } from "./context/ClientAuthContext";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AppProvider } from "./context/AppProvider";
import type { AppealSubmitter } from "./context/AppealFormContext";
import { App } from "./App";
import { CapstoneRoutes } from "./CapstoneRoutes";
import { createPostSubscriber } from "./realtime";
import { createFirebaseAuth, createMockAuth } from "./auth";
import { submitDossierAppeal } from "./services/appeals";
import "./style.css";
const mockMode = import.meta.env.DEV && import.meta.env.VITE_AUTH_MODE === "mock";
const auth = mockMode ? createMockAuth() : createFirebaseAuth();
const immediatePostSubscriber = mockMode ? undefined : createPostSubscriber(
  import.meta.env.VITE_PUSHER_KEY, import.meta.env.VITE_PUSHER_CLUSTER
);
const submitAppeal: AppealSubmitter = (values, signal) => submitDossierAppeal(values, signal, async () => {
  if (!auth) throw new Error("Authentication required");
  return auth.getToken();
});
const subscribeToPosts: SubscribeToPosts | undefined =
  immediatePostSubscriber
    ? handler => deferEffectResource(
        () => immediatePostSubscriber(handler)
      )
    : undefined;

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
createRoot(root, sentryEnabled ? {
  onUncaughtError: reactErrorHandler(),
  onCaughtError: reactErrorHandler(),
  onRecoverableError: reactErrorHandler()
} : undefined).render(
  <StrictMode>
    <AppProvider>
      <ClientAuthProvider auth={auth}>
<BrowserRouter>
        <CapstoneRoutes submitAppeal={submitAppeal} evidence={
          <App auth={auth} mockMode={mockMode} {...(subscribeToPosts ? { subscribeToPosts } : {})} />
        } />
      </BrowserRouter>
</ClientAuthProvider>
    </AppProvider>
  </StrictMode>
);
