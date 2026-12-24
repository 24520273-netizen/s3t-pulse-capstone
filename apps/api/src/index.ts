import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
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

let startupStage = "configuration";

async function main() {
  const config = loadConfig();
  let closeLive: (() => Promise<void>) | undefined;

  try {
    const mongoOptions = new URLSearchParams(
      config.MONGODB_URI.split("?")[1] ?? ""
    );
    const authority = (
      config.MONGODB_URI.split("?")[0] ?? ""
    ).replace(/^mongodb:\/\//, "").split("/")[0] ?? "";
    const hosts = authority.slice(authority.lastIndexOf("@") + 1);

    console.info("[startup] checks", JSON.stringify({
      host: config.HOST,
      serveWeb: config.SERVE_WEB,
      firebaseFilePresent: existsSync(
        process.env.GOOGLE_APPLICATION_CREDENTIALS ?? ""
      ),
      webBuildPresent: existsSync(
        fileURLToPath(new URL("../../web/dist/index.html", import.meta.url))
      ),
      pusherConfigured: [
        config.PUSHER_APP_ID,
        config.PUSHER_KEY,
        config.PUSHER_SECRET,
        config.PUSHER_CLUSTER
      ].every(Boolean),
      mongoHostCount: hosts.split(",").length,
      mongoTlsEnabled: ["tls", "ssl"].some(
        key => mongoOptions.get(key)?.toLowerCase() === "true"
      ),
      mongoDirectConnection: mongoOptions.get("directConnection") === "true"
    }));

    startupStage = "database";
    await connectDatabase(config.MONGODB_URI);

    startupStage = "indexes";
    await Promise.all([
      SignatureModel.init(),
      ReelModel.init(),
      AppealModel.init(),
      StreakModel.init(),
      FootballEventModel.init()
    ]);

    startupStage = "football";
    const football = createMongoFootballStore();
    await football.read();

    startupStage = "change-streams";
    const live = await startLiveChanges(config);
    closeLive = () => live.close();

    startupStage = "application";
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

    startupStage = "http-listen";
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

main().catch((error: unknown) => {
  const codes = new Set<string | number>();

  function addCode(value: unknown) {
    if (typeof value !== "object" || value === null) return;
    const code = (value as { code?: unknown }).code;

    if (
      typeof code === "number" ||
      (typeof code === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(code))
    ) {
      codes.add(code);
    }
  }

  addCode(error);

  if (typeof error === "object" && error !== null) {
    const details = error as {
      cause?: unknown;
      reason?: {
        servers?: Map<unknown, {
          error?: { cause?: unknown };
        }>;
      };
    };

    addCode(details.cause);

    if (details.reason?.servers instanceof Map) {
      for (const server of details.reason.servers.values()) {
        addCode(server.error);
        addCode(server.error?.cause);
      }
    }
  }

  const invalidFields = startupStage === "configuration" && error instanceof Error
    ? error.message.match(
        /^Invalid backend configuration: ([A-Z0-9_, .]+)$/
      )?.[1]
    : undefined;

  console.error("[startup] failed", JSON.stringify({
    stage: startupStage,
    errorType: error instanceof Error ? error.constructor.name : "UnknownError",
    codes: [...codes],
    invalidFields
  }));

  process.exitCode = 1;
});
