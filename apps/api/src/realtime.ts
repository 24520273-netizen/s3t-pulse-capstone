import Pusher from "pusher";
import type { PostRecord } from "./media.js";

interface PusherEnvironment {
  PUSHER_APP_ID?: string | undefined;
  PUSHER_KEY?: string | undefined;
  PUSHER_SECRET?: string | undefined;
  PUSHER_CLUSTER?: string | undefined;
}

export function createPusherPublisher(
  config: PusherEnvironment
): ((post: PostRecord) => Promise<void>) | undefined {
  const appId = config.PUSHER_APP_ID;
  const key = config.PUSHER_KEY;
  const secret = config.PUSHER_SECRET;
  const cluster = config.PUSHER_CLUSTER;

  if (!appId && !key && !secret && !cluster) {
    return undefined;
  }

  if (!appId || !key || !secret || !cluster) {
    throw new Error("Incomplete Pusher configuration");
  }

  const pusher = new Pusher({
    appId,
    key,
    secret,
    cluster,
    useTLS: true
  });

  return async post => {
    if (!post.createdAt || !post.updatedAt) {
      throw new Error("Missing post timestamps");
    }

    await pusher.trigger(
      "s3t-pulse-evidence",
      "post-created",
      {
        _id: post._id,
        authorUid: post.authorUid,
        mediaUrl: post.mediaUrl,
        caption: post.caption,
        createdAt: post.createdAt.toISOString(),
        updatedAt: post.updatedAt.toISOString()
      }
    );
  };
}
