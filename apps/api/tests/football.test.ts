import { describe, expect, it, vi } from "vitest";
import request from "supertest";
import { initialDashboard } from "@s3t-pulse/football";
import { createApp } from "../src/app.js";

describe("Unified football snapshot API", () => {
  it("returns the validated simulated snapshot", async () => {
    const read = vi.fn().mockResolvedValue(
      structuredClone(initialDashboard)
    );

    const app = createApp({
      verifyToken: vi.fn(),
      tickets: { create: vi.fn(), claim: vi.fn() },
      posts: { create: vi.fn(), list: vi.fn() },
      cloudinary: { sign: vi.fn(), verify: vi.fn() },
      football: { read }
    });

    const response = await request(app)
      .get("/api/v2/football")
      .expect(200)
      .expect("Cache-Control", "no-store");

    expect(response.body).toEqual({
      simulated: true,
      dashboard: initialDashboard
    });

    expect(read).toHaveBeenCalledTimes(1);
  });
});
