import { describe, it, expect, vi } from "vitest";
import mongoose from "mongoose";
import { connectDatabase } from "../src/db.js";

vi.mock("mongoose", () => ({
  default: {
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock("../src/post.js", () => ({
  PostModel: {
    init: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock("../src/ticket.js", () => ({
  TicketModel: {
    init: vi.fn().mockResolvedValue(undefined)
  }
}));

describe("C25: Capstone database isolation", () => {
  it.each([
    "mongodb://127.0.0.1:27017/homework1",
    "mongodb://127.0.0.1:27017/"
  ])("always selects the dedicated database for %s", async uri => {
    await connectDatabase(uri);

    expect(mongoose.connect).toHaveBeenCalledWith(
      uri,
      expect.objectContaining({
        dbName: "s3t_pulse_capstone"
      })
    );
  });
});
