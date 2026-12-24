import mongoose from "mongoose";
import { PostModel } from "./post.js";
import { TicketModel } from "./ticket.js";
import { assertSupportedMongoConnection } from "./mongo-policy.js";

export const CAPSTONE_DB_NAME = "s3t_pulse_capstone";

export async function connectDatabase(uri: string) {
  assertSupportedMongoConnection(uri);
  await mongoose.connect(uri, {
    dbName: CAPSTONE_DB_NAME,
    serverSelectionTimeoutMS: 5000,
    autoIndex: true
  });

  await Promise.all([
    PostModel.init(),
    TicketModel.init()
  ]);
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
