import Pusher from "pusher-js";
import { feedSchema } from "./upload";

export type SubscribeToPosts = (
  handler: (data: unknown) => void
) => () => void;

export function createPostSubscriber(
  key?: string,
  cluster?: string
): SubscribeToPosts | undefined {
  if (!key?.trim() || !cluster?.trim()) {
    return undefined;
  }

  return handler => {
    const pusher = new Pusher(key, {
      cluster,
      forceTLS: true
    });

    const channel = pusher.subscribe("s3t-pulse-evidence");
    const controller = new AbortController();

    let active = true;
    let running = false;
    let pending = false;

    async function reconcile() {
      pending = true;

      if (running) return;
      running = true;

      try {
        while (pending && active) {
          pending = false;

          const response = await fetch("/api/v2/posts", {
            signal: controller.signal,
            cache: "no-store"
          });

          if (!response.ok) {
            throw new Error("Feed refresh failed");
          }

          const posts = feedSchema.parse(await response.json());

          if (active) {
            posts.forEach(handler);
          }
        }
      } catch {
        // Existing feed remains visible. Reconnect or focus retries.
      } finally {
        running = false;
      }
    }

    const refresh = () => { void reconcile(); };

    channel.bind("post-created", handler);
    channel.bind("pusher:subscription_succeeded", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      active = false;
      controller.abort();
      window.removeEventListener("focus", refresh);
      channel.unbind("post-created", handler);
      channel.unbind("pusher:subscription_succeeded", refresh);
      pusher.unsubscribe("s3t-pulse-evidence");
      pusher.disconnect();
    };
  };
}
