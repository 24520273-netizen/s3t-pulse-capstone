import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { demoReels } from "../src/data/reels.js";

describe("Reels read API", () => {
  it("returns validated simulated reels through the unified API", async () => {
    const list = vi.fn().mockResolvedValue(demoReels);

    const app = createApp({
      verifyToken: vi.fn(),
      tickets: { create: vi.fn(), claim: vi.fn() },
      posts: { create: vi.fn(), list: vi.fn() },
      cloudinary: { sign: vi.fn(), verify: vi.fn() },
      reels: { list }
    });

    const response = await request(app)
      .get("/api/v2/reels")
      .expect(200)
      .expect("Cache-Control", "no-store");

    expect(response.body).toEqual({
      simulated: true,
      reels: demoReels
    });

    expect(list).toHaveBeenCalledTimes(1);
  });
});
