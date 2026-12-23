import { SignatureModel, createMongoEndorsementStore } from "./endorsements.js";
import { ReelModel, createMongoReelStore } from "./reels.js";
import { AppealModel, createMongoAppealStore } from "./appeals.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createTokenVerifier } from "./auth.js";
import { createCloudinaryProvider } from "./cloudinary.js";
import { createMongoPostStore } from "./post.js";
import { createMongoTicketStore } from "./ticket.js";
import { createPusherPublisher } from "./realtime.js";

import {
  connectDatabase,
  disconnectDatabase
} from "./db.js";

async function main() {
  const config = loadConfig();

  try {
    const publishPostCreated = createPusherPublisher(config);

    const app = createApp({
      verifyToken: createTokenVerifier(
        config.FIREBASE_PROJECT_ID
      ),

      posts: createMongoPostStore(),
      tickets: createMongoTicketStore(),
      endorsements: createMongoEndorsementStore(),
      reels: createMongoReelStore(),
      appeals: createMongoAppealStore(),

      cloudinary: createCloudinaryProvider({
        cloudName: config.CLOUDINARY_CLOUD_NAME,
        apiKey: config.CLOUDINARY_API_KEY,
        apiSecret: config.CLOUDINARY_API_SECRET
      }),

      ...(publishPostCreated ? { publishPostCreated } : {})
    });

    await connectDatabase(config.MONGODB_URI);
    await SignatureModel.init();
    await ReelModel.init();
    await AppealModel.init();

    const server = app.listen(config.PORT, "127.0.0.1", () => {
      console.info(`Media API listening on port ${config.PORT}`);
      console.info("Storage provider: cloudinary");
      console.info("MongoDB: connected");
    });

    function shutdown() {
      server.close(async () => {
        await disconnectDatabase();
      });
    }

    server.once("error", () => {
      console.error("HTTP server failed");
      process.exitCode = 1;
      shutdown();
    });

    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);
  } catch (error) {
    await disconnectDatabase();
    throw error;
  }
}

main().catch(() => {
  console.error(
    "Backend startup failed. Check environment and services."
  );

  process.exitCode = 1;
});
