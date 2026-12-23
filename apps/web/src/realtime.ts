import Pusher from "pusher-js";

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

    const channel = pusher.subscribe("evidence-feed");

    channel.bind("post-created", handler);

    return () => {
      channel.unbind("post-created", handler);
      pusher.unsubscribe("evidence-feed");
      pusher.disconnect();
    };
  };
}
