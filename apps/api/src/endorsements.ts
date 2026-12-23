import { createHash } from "node:crypto";
import mongoose from "mongoose";
import { ReelModel } from "./reels.js";
import { reelSchema } from "./reel-contract.js";
import type { Reel } from "./reel-contract.js";

export class EndorsementError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "EndorsementError";
  }
}

export interface EndorsementStore {
  endorse(reelId: string, uid: string): Promise<Reel>;
}

interface SignatureDocument {
  reelId: mongoose.Types.ObjectId;
  voterHash: string;
}

const signatureSchema = new mongoose.Schema<SignatureDocument>({
  reelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "CapstoneReel",
    required: true
  },
  voterHash: {
    type: String,
    required: true,
    match: /^[a-f0-9]{64}$/
  }
}, {
  timestamps: true,
  collection: "endorsement_signatures"
});

signatureSchema.index(
  { reelId: 1, voterHash: 1 },
  { unique: true }
);

export const SignatureModel =
  mongoose.model<SignatureDocument>(
    "CapstoneEndorsementSignature",
    signatureSchema
  );

export function createMongoEndorsementStore(): EndorsementStore {
  return {
    async endorse(reelId, uid) {
      if (!mongoose.isObjectIdOrHexString(reelId)) {
        throw new EndorsementError(400, "Invalid reel identifier");
      }

      if (!uid) {
        throw new EndorsementError(401, "Authentication required");
      }

      const db = mongoose.connection.db;

      if (!db) {
        throw new EndorsementError(503, "Database unavailable");
      }

      const hello = await db.admin().command({ hello: 1 });

      if (!hello.setName || !hello.isWritablePrimary) {
        throw new EndorsementError(
          503,
          "A MongoDB replica set primary is required"
        );
      }

      const voterHash = createHash("sha256")
        .update(`firebase:${uid}`)
        .digest("hex");

      try {
        const updated = await mongoose.connection.transaction(
          async session => {
            const exists = await ReelModel.exists({
              _id: reelId
            }).session(session);

            if (!exists) {
              throw new EndorsementError(404, "Reel not found");
            }

            await SignatureModel.create(
              [{ reelId, voterHash }],
              { session }
            );

            const record = await ReelModel.findByIdAndUpdate(
              reelId,
              { $inc: { endorsements: 1 } },
              {
                new: true,
                runValidators: true,
                session
              }
            );

            if (!record) {
              throw new EndorsementError(404, "Reel not found");
            }

            return reelSchema.parse({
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
            });
          }
        );

        if (!updated) {
          throw new EndorsementError(
            500,
            "Endorsement transaction did not complete"
          );
        }

        return updated;
      } catch (error: unknown) {
        if (
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          error.code === 11000
        ) {
          throw new EndorsementError(
            409,
            "Already endorsed this reel"
          );
        }

        throw error;
      }
    }
  };
}
