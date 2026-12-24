import { afterEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { handcamReel } from "../src/data/handcam.js";
import { reelSchema as apiSchema } from "../src/reel-contract.js";
import { reelSchema as webSchema } from "../../web/src/domain/reel";
import { fetchReels } from "../../web/src/services/reels";

afterEach(() => vi.unstubAllGlobals());

describe("Self-recorded Reel compatibility", () => {
  it("preserves self-recorded provenance in both contracts", () => {
    expect(handcamReel.sourceType).toBe("self-recorded");
    expect(apiSchema.parse(handcamReel)).toEqual(handcamReel);
    expect(webSchema.parse(handcamReel)).toEqual(handcamReel);

    for (const schema of [apiSchema, webSchema]) {
      expect(schema.safeParse({
        ...handcamReel,
        sourceType: "unverified-source"
      }).success).toBe(false);
    }
  });

  it("passes the new record from the read API to the web service", async () => {
    const app = createApp({
      verifyToken: vi.fn(),
      tickets: { create: vi.fn(), claim: vi.fn() },
      posts: { create: vi.fn(), list: vi.fn() },
      cloudinary: { sign: vi.fn(), verify: vi.fn() },
      reels: { list: vi.fn().mockResolvedValue([handcamReel]) }
    });

    const response = await request(app)
      .get("/api/v2/reels")
      .expect(200)
      .expect("Cache-Control", "no-store");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json(response.body)
    ));

    expect(await fetchReels(new AbortController().signal))
      .toEqual([handcamReel]);
  });
});
