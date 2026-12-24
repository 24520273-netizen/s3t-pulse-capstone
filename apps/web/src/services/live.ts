import Pusher from "pusher-js";
import { z } from "zod";

const notificationSchema = z.strictObject({
  resource: z.enum(["reels", "football"])
});

export type InvalidationSubscriber = (
  refresh: () => void
) => () => void;

export function createInvalidationSubscriber(
  resource: "reels" | "football"
): InvalidationSubscriber | undefined {
  const mockMode =
    import.meta.env.DEV &&
    import.meta.env.VITE_AUTH_MODE === "mock";

  const key = import.meta.env.VITE_PUSHER_KEY?.trim();
  const cluster = import.meta.env.VITE_PUSHER_CLUSTER?.trim();

  if (mockMode || !key || !cluster) {
    return undefined;
  }

  return refresh => {
    const pusher = new Pusher(key, {
      cluster,
      forceTLS: true
    });

    const channel = pusher.subscribe("s3t-pulse-live");

    const changed = (input: unknown) => {
      const parsed = notificationSchema.safeParse(input);

      if (parsed.success && parsed.data.resource === resource) {
        refresh();
      }
    };

    channel.bind("changed", changed);
    channel.bind("pusher:subscription_succeeded", refresh);

    return () => {
      channel.unbind("changed", changed);
      channel.unbind("pusher:subscription_succeeded", refresh);
      pusher.unsubscribe("s3t-pulse-live");
      pusher.disconnect();
    };
  };
}
