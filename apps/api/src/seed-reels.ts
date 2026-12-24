import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { connectDatabase, disconnectDatabase } from "./db.js";
import { ReelModel, createMongoReelStore } from "./reels.js";
import { demoReels } from "./data/reels.js";
import { handcamReel } from "./data/handcam.js";

const seedReels = [...demoReels, handcamReel];

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url))
});

async function main() {
  try {
    const uri = process.env.MONGODB_URI ??
      "mongodb://127.0.0.1:27017/s3t_pulse_capstone";

    await connectDatabase(uri);
    await ReelModel.init();

    for (const reel of seedReels) {
      await ReelModel.updateOne(
        { _id: reel._id },
        { $setOnInsert: reel },
        { upsert: true, runValidators: true }
      );
    }

    const stored = await createMongoReelStore().list();

    if (!seedReels.every(demo =>
      stored.some(reel => reel._id === demo._id)
    )) {
      throw new Error("Seed verification failed");
    }

    console.info(
      `Verified ${seedReels.length} demo reels in the capstone database.`
    );
  } finally {
    await disconnectDatabase();
  }
}

main().catch(() => {
  console.error("Reel seed failed. Check the capstone MongoDB service.");
  process.exitCode = 1;
});
