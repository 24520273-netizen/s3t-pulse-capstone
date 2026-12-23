import Pusher from "pusher-js";

export type SubscribeToDashboard = (
  handler: (data: unknown) => void
) => () => void;

export function createDashboardSubscriber(
  key?: string,
  cluster?: string
): SubscribeToDashboard | undefined {
  if (!key?.trim() || !cluster?.trim()) {
    return undefined;
  }

  return handler => {
    const pusher = new Pusher(key, {
      cluster,
      forceTLS: true
    });

    const channel = pusher.subscribe("s3t-pulse-football");

    channel.bind("dashboard-event", handler);

    return () => {
      channel.unbind("dashboard-event", handler);
      pusher.unsubscribe("s3t-pulse-football");
      pusher.disconnect();
    };
  };
}
