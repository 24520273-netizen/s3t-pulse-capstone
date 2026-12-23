import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import type { AppealReceipt, AppealRequest } from "./appeal-contract.js";

export type AppealWriteResult =
  | { kind: "created" | "existing"; appeal: AppealReceipt }
  | { kind: "conflict" };
export interface AppealStore {
  create(authorUid: string, values: AppealRequest): Promise<AppealWriteResult>;
}
interface AppealDocument {
  id: string; authorUid: string; clientRequestId: string; fingerprint: string;
  dossierId: string; reason: string; description: string;
  evidenceReference: string; confirmation: boolean;
  createdAt: Date; updatedAt: Date;
}
const schema = new mongoose.Schema<AppealDocument>({
  id: { type: String, required: true }, authorUid: { type: String, required: true },
  clientRequestId: { type: String, required: true }, fingerprint: { type: String, required: true },
  dossierId: { type: String, required: true }, reason: { type: String, required: true },
  description: { type: String, required: true }, evidenceReference: { type: String, default: "" },
  confirmation: { type: Boolean, required: true }
}, { timestamps: true, collection: "appeals" });
schema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true });
schema.index({ dossierId: 1, createdAt: -1, _id: -1 });
export const AppealModel = mongoose.model<AppealDocument>("CapstoneAppeal", schema);

export function appealFingerprint(values: AppealRequest): string {
  return JSON.stringify({ dossierId: values.dossierId, reason: values.reason,
    description: values.description, evidenceReference: values.evidenceReference,
    confirmation: values.confirmation });
}
export function createMongoAppealStore(): AppealStore {
  return {
    async create(authorUid, values) {
      const fingerprint = appealFingerprint(values);
      try {
        const record = await AppealModel.create({ ...values, authorUid, fingerprint, id: randomUUID() });
        return { kind: "created", appeal: { id: record.id, status: "submitted" } };
      } catch (error: unknown) {
        if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000)) throw error;
        const existing = await AppealModel.findOne({ authorUid, clientRequestId: values.clientRequestId }).lean();
        if (!existing) throw error;
        if (existing.fingerprint !== fingerprint) return { kind: "conflict" };
        return { kind: "existing", appeal: { id: existing.id, status: "submitted" } };
      }
    }
  };
}
