import { fileURLToPath } from "node:url";
import { SignatureModel, createMongoEndorsementStore } from "./endorsements.js";
import { ReelModel, createMongoReelStore } from "./reels.js";
import { AppealModel, createMongoAppealStore } from "./appeals.js";
import {
  StreakModel,
  FootballEventModel,
  createMongoFootballStore
} from "./football-mongo.js";
import { startLiveChanges } from "./live-changes.js";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { createTokenVerifier } from "./auth.js";
import { createCloudinaryProvider } from "./cloudinary.js";
import { createMongoPostStore } from "./post.js";
import { createMongoTicketStore } from "./ticket.js";
import { connectDatabase, disconnectDatabase } from "./db.js";

async function main() {
  const config = loadConfig();
  let closeLive: (() => Promise<void>) | undefined;

  try {
    await connectDatabase(config.MONGODB_URI);

    await Promise.all([
      SignatureModel.init(),
      ReelModel.init(),
      AppealModel.init(),
      StreakModel.init(),
      FootballEventModel.init()
    ]);

    const football = createMongoFootballStore();
    await football.read();

    const live = await startLiveChanges(config);
    closeLive = () => live.close();

    const app = createApp({
      verifyToken: createTokenVerifier(config.FIREBASE_PROJECT_ID),
      posts: createMongoPostStore(),
      tickets: createMongoTicketStore(),
      endorsements: createMongoEndorsementStore(),
      reels: createMongoReelStore(),
      appeals: createMongoAppealStore(),
      football,
      liveStatus: () => live.status(),
      cloudinary: createCloudinaryProvider({
        cloudName: config.CLOUDINARY_CLOUD_NAME,
        apiKey: config.CLOUDINARY_API_KEY,
        apiSecret: config.CLOUDINARY_API_SECRET
      })
    }, config.SERVE_WEB ? {
      webRoot: fileURLToPath(new URL("../../web/dist/", import.meta.url))
    } : {});

    const server = app.listen(config.PORT, config.HOST, () => {
      console.info(`Capstone API listening on port ${config.PORT}`);
      console.info("MongoDB persistence and Change Streams enabled");
    });

    let stopping = false;

    async function shutdown() {
      if (stopping) return;
      stopping = true;

      await live.close();

      await new Promise<void>(resolve => {
        server.close(() => resolve());
      });

      await disconnectDatabase();
    }

    server.once("error", () => {
      console.error("HTTP server failed");
      process.exitCode = 1;
      void shutdown();
    });

    process.once("SIGINT", () => { void shutdown(); });
    process.once("SIGTERM", () => { void shutdown(); });
  } catch (error) {
    await closeLive?.();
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
