import { describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { connectDatabase } from "../src/db.js";

vi.mock("mongoose", () => ({ default: {
  connect: vi.fn().mockResolvedValue(undefined),
  disconnect: vi.fn().mockResolvedValue(undefined)
} }));
vi.mock("../src/post.js", () => ({ PostModel: { init: vi.fn() } }));
vi.mock("../src/ticket.js", () => ({ TicketModel: { init: vi.fn() } }));

describe("Mongoose 8 vendor advisory workarounds", () => {
  it.each([
    "mongodb+srv://cluster.example/db",
    "mongodb://localhost/db?authMechanism=MONGODB-OIDC",
    "mongodb://localhost/db?AUTHMECHANISM=mongodb-oidc",
    "mongodb://localhost/db?auth%4Dechanism=MONGODB-OIDC",
    "mongodb://localhost/db?authMechanismProperties=ENVIRONMENT:azure",
    "mongodb://localhost/db?AUTHMECHANISMPROPERTIES=ENVIRONMENT:azure",
    "mongodb://localhost/db?timeoutMS=1",
    "mongodb://localhost/db?TimeoutMS=1",
    "mongodb://localhost/db?authMechanism=SCRAM-SHA-256&authMechanism=MONGODB-OIDC",
    "mongodb://localhost/db?authMechanism=MONGODB-AWS",
    "mongodb://localhost/db?authMechanism=%ZZ",
    "mongodb://localhost/db?authMechanism=",
    "not-a-connection"
  ])("rejects unsafe configuration before connecting: %s", async uri => {
    await expect(connectDatabase(uri)).rejects.toThrow("Unsupported MongoDB connection configuration");
    expect(mongoose.connect).not.toHaveBeenCalled();
  });

  it.each([
    "mongodb://127.0.0.1:27018/s3t_pulse_capstone?replicaSet=s3t-rs",
    "mongodb://host-a:27017,host-b:27017/db?replicaSet=rs&tls=true",
    "mongodb://user:password@localhost/db?authMechanism=SCRAM-SHA-256",
    "mongodb://localhost/db?authMechanism=SCRAM-SHA-1"
  ])("preserves supported standard connections: %s", async uri => {
    await connectDatabase(uri);
    expect(mongoose.connect).toHaveBeenCalledWith(uri, expect.any(Object));
  });

  it("does not disclose URI credentials in policy errors", async () => {
    await expect(connectDatabase("mongodb+srv://private-user:private-password@cluster.example/db"))
      .rejects.toThrow(/^Unsupported MongoDB connection configuration$/);
  });
});
