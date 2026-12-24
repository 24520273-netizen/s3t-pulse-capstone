import mongoose from "mongoose";
import Pusher from "pusher";
import { PostModel } from "./post.js";

interface LiveEnvironment {
  PUSHER_APP_ID?: string;
  PUSHER_KEY?: string;
  PUSHER_SECRET?: string;
  PUSHER_CLUSTER?: string;
}

export interface LiveStatus {
  healthy: boolean;
  delivered: number;
  failed: number;
}

export async function startLiveChanges(config: LiveEnvironment) {
  const {
    PUSHER_APP_ID: appId,
    PUSHER_KEY: key,
    PUSHER_SECRET: secret,
    PUSHER_CLUSTER: cluster
  } = config;

  if (!appId || !key || !secret || !cluster) {
    throw new Error("Complete Pusher configuration is required");
  }

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error("MongoDB connection unavailable");
  }

  const pusher = new Pusher({
    appId,
    key,
    secret,
    cluster,
    useTLS: true,
    timeout: 5000
  });

  const stream = db.watch([{
    $match: {
      "ns.coll": { $in: ["posts", "reels", "streaks"] },
      operationType: { $in: ["insert", "update", "replace"] }
    }
  }], {
    maxAwaitTimeMS: 500
  });

  let closing = false;
  const status: LiveStatus = {
    healthy: false,
    delivered: 0,
    failed: 0
  };

  async function publish(
    channel: string,
    event: string,
    body: object
  ) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (closing) return;

      try {
        await pusher.trigger(channel, event, body);
        status.delivered++;
        status.healthy = true;
        return;
      } catch {
        if (attempt < 2) {
          await new Promise(resolve =>
            setTimeout(resolve, 250 * (attempt + 1))
          );
        }
      }
    }

    status.failed++;
    status.healthy = false;
    console.error("Live notification delivery failed");
  }

  type Change = NonNullable<
    Awaited<ReturnType<typeof stream.tryNext>>
  >;

  async function handle(change: Change) {
    if (!("ns" in change) || !("documentKey" in change)) {
      return;
    }

    const collection = change.ns.coll;

    if (collection === "posts") {
      const post = await PostModel.findById(
        change.documentKey._id
      ).lean().exec();

      if (!post) return;

      if (!post.createdAt || !post.updatedAt) {
        throw new Error("Post timestamps unavailable");
      }

      await publish("s3t-pulse-evidence", "post-created", {
        _id: post._id.toString(),
        authorUid: post.authorUid,
        mediaUrl: post.mediaUrl,
        caption: post.caption,
        createdAt: post.createdAt.toISOString(),
        updatedAt: post.updatedAt.toISOString()
      });

      return;
    }

    const resource = collection === "reels"
      ? "reels"
      : "football";

    await publish("s3t-pulse-live", "changed", { resource });
  }

  // Open the MongoDB cursor before accepting HTTP writes.
  const first = await stream.tryNext();
  status.healthy = true;

  const task = (async () => {
    try {
      if (first) await handle(first);

      for await (const change of stream) {
        if (closing) break;
        await handle(change);
      }

      if (!closing) {
        status.healthy = false;
      }
    } catch {
      if (!closing) {
        status.healthy = false;
        status.failed++;
        console.error("MongoDB live change stream stopped");
      }
    }
  })();

  return {
    status(): LiveStatus {
      return { ...status };
    },

    async close() {
      closing = true;
      await stream.close();
      await task;
    }
  };
}
