import mongoose from "mongoose";
import { reelSchema } from "./reel-contract.js";
import type { Reel } from "./reel-contract.js";

export interface ReelStore {
  list(): Promise<Reel[]>;
}

type ReelDocument = Omit<Reel, "_id">;

const schema = new mongoose.Schema<ReelDocument>({
  title: { type: String, required: true, trim: true },
  videoUrl: { type: String, required: true },
  player: { type: String, required: true },
  tournamentStage: { type: String, required: true },
  zone: {
    type: String,
    enum: ["GLOBAL", "SEA", "EU", "NA"],
    required: true
  },
  fps: { type: Number, required: true, min: 0 },
  verticalRecoilDeg: { type: Number, required: true },
  syncOffsetMs: { type: Number, required: true },
  sourceType: {
    type: String,
    enum: ["synthetic", "self-recorded"],
    required: true
  },
  sourceUrl: { type: String, required: true },
  sourceNote: { type: String, required: true },
  endorsements: { type: Number, default: 0, min: 0 }
}, {
  timestamps: true,
  collection: "reels"
});

schema.index({ createdAt: -1, _id: -1 });

export const ReelModel =
  mongoose.model<ReelDocument>("CapstoneReel", schema);

export function createMongoReelStore(): ReelStore {
  return {
    async list() {
      const records = await ReelModel.find()
        .sort({ createdAt: -1, _id: -1 })
        .lean();

      return records.map(record => reelSchema.parse({
        _id: record._id.toString(),
        title: record.title,
        videoUrl: record.videoUrl,
        player: record.player,
        tournamentStage: record.tournamentStage,
        zone: record.zone,
        fps: record.fps,
        verticalRecoilDeg: record.verticalRecoilDeg,
        syncOffsetMs: record.syncOffsetMs,
        sourceType: record.sourceType,
        sourceUrl: record.sourceUrl,
        sourceNote: record.sourceNote,
        endorsements: record.endorsements
      }));
    }
  };
}
