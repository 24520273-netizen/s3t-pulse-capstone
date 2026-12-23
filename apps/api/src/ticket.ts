import mongoose from "mongoose";

import type {
  ImageType,
  TicketPort,
  UploadTicket
} from "./media.js";

const ticketSchema = new mongoose.Schema({
  uploadId: {
    type: String,
    required: true,
    unique: true
  },

  authorUid: {
    type: String,
    required: true
  },

  stagingKey: {
    type: String,
    required: true
  },

  deliveryKey: {
    type: String,
    required: true
  },

  mediaUrl: {
    type: String,
    required: true
  },

  contentType: {
    type: String,
    enum: [
      "image/jpeg",
      "image/png",
      "image/webp"
    ],
    required: true
  },

  size: {
    type: Number,
    required: true
  },

  expiresAt: {
    type: Date,
    required: true
  }
});

ticketSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 }
);

export const TicketModel = mongoose.model(
  "UploadTicket",
  ticketSchema
);

export function createMongoTicketStore(): TicketPort {
  return {
    async create(ticket: UploadTicket) {
      await TicketModel.create({
        ...ticket,
        expiresAt: new Date(ticket.expiresAt)
      });
    },

    async claim(uploadId, authorUid) {
      const ticket = await TicketModel
        .findOneAndDelete({
          uploadId,
          authorUid,
          expiresAt: {
            $gt: new Date()
          }
        })
        .lean()
        .exec();

      if (!ticket) {
        return null;
      }

      return {
        uploadId: ticket.uploadId,
        authorUid: ticket.authorUid,
        stagingKey: ticket.stagingKey,
        deliveryKey: ticket.deliveryKey,
        mediaUrl: ticket.mediaUrl,
        contentType: ticket.contentType as ImageType,
        size: ticket.size,
        expiresAt: ticket.expiresAt.getTime()
      };
    }
  };
}
