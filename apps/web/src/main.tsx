import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { createPostSubscriber } from "./realtime";
import { createFirebaseAuth, createMockAuth } from "./auth";
import "./style.css";

const mockMode =
  import.meta.env.DEV &&
  import.meta.env.VITE_AUTH_MODE === "mock";

const auth = mockMode
  ? createMockAuth()
  : createFirebaseAuth();

const subscribeToPosts = mockMode
  ? undefined
  : createPostSubscriber(
      import.meta.env.VITE_PUSHER_KEY,
      import.meta.env.VITE_PUSHER_CLUSTER
    );

const root = document.getElementById("root");

if (!root) {
  throw new Error("Root element not found");
}

createRoot(root).render(
  <StrictMode>
    <App
      auth={auth}
      mockMode={mockMode}
      {...(subscribeToPosts ? { subscribeToPosts } : {})}
    />
  </StrictMode>
);
