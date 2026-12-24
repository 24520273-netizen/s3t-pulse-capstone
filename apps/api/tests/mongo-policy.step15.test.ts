import { beforeEach, describe, expect, it, vi } from "vitest";
import mongoose from "mongoose";
import { connectDatabase } from "../src/db.js";
import { PostModel } from "../src/post.js";
import { TicketModel } from "../src/ticket.js";

vi.mock("mongoose", () => ({
  default: {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock("../src/post.js", () => ({
  PostModel: { init: vi.fn().mockResolvedValue(undefined) }
}));

vi.mock("../src/ticket.js", () => ({
  TicketModel: { init: vi.fn().mockResolvedValue(undefined) }
}));

const base = "mongodb://127.0.0.1:27018/s3t_pulse_capstone";

const blocked = [
  {
    name: "SRV connection",
    uri: "mongodb+srv://cluster.example.invalid/s3t_pulse_capstone"
  },
  {
    name: "OIDC authentication",
    uri: `${base}?authMechanism=MONGODB-OIDC`
  },
  {
    name: "mixed-case OIDC option",
    uri: `${base}?aUtHmEcHaNiSm=mongodb-oidc`
  },
  {
    name: "encoded OIDC option name",
    uri: `${base}?auth%4Dechanism=MONGODB-OIDC`
  },
  {
    name: "authentication mechanism properties",
    uri: `${base}?authMechanismProperties=ENVIRONMENT:azure`
  },
  {
    name: "mixed-case authentication properties",
    uri: `${base}?aUtHmEcHaNiSmPrOpErTiEs=ENVIRONMENT%3Aazure`
  },
  {
    name: "duplicate authentication mechanism",
    uri: `${base}?authMechanism=SCRAM-SHA-256&authMechanism=DEFAULT`
  }
];

describe("MongoDB connection security boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(blocked)("rejects $name before connecting", async ({ uri }) => {
    await expect(connectDatabase(uri)).rejects.toThrow(
      "Unsupported MongoDB connection configuration"
    );

    expect(mongoose.connect).not.toHaveBeenCalled();
    expect(PostModel.init).not.toHaveBeenCalled();
    expect(TicketModel.init).not.toHaveBeenCalled();
  });

  it("allows a standard replica-set connection", async () => {
    const uri = `${base}?replicaSet=s3t-rs`;

    await connectDatabase(uri);

    expect(mongoose.connect).toHaveBeenCalledOnce();
    expect(mongoose.connect).toHaveBeenCalledWith(
      uri,
      expect.any(Object)
    );
    expect(PostModel.init).toHaveBeenCalledOnce();
    expect(TicketModel.init).toHaveBeenCalledOnce();
  });
});
