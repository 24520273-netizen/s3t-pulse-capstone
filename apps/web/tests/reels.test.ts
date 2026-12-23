import { afterEach, describe, expect, it, vi } from "vitest";
import { demoReels } from "../../api/src/data/reels";
import { reelSchema } from "../src/domain/reel";
import { filterReels } from "../src/utils/filterReels";
import { fetchReels } from "../src/services/reels";

afterEach(() => vi.unstubAllGlobals());

describe("Reels data and filtering", () => {
  it("combines player and stage filters without mutating input", () => {
    const source = Object.freeze([...demoReels]);

    expect(filterReels(source, "Himass", "Final").map(reel => reel._id))
      .toEqual(["650000000000000000000001"]);

    expect(source).toHaveLength(4);
  });

  it("rejects a string pretending to be an FPS number", () => {
    expect(reelSchema.safeParse({
      ...demoReels[0],
      fps: "60"
    }).success).toBe(false);
  });

  it("loads validated reels and forwards the AbortSignal", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      Response.json({ simulated: true, reels: demoReels })
    );

    vi.stubGlobal("fetch", mockFetch);
    const controller = new AbortController();

    expect(await fetchReels(controller.signal)).toEqual(demoReels);

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/v2/reels",
      expect.objectContaining({
        signal: controller.signal
      })
    );
  });

  it("rejects malformed API data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ simulated: true, reels: [{ title: "Incomplete" }] })
    ));

    await expect(fetchReels(new AbortController().signal))
      .rejects.toThrow("Invalid reels response");
  });

  it("reports unsuccessful HTTP responses", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ error: "Unavailable" }, { status: 503 })
    ));

    await expect(fetchReels(new AbortController().signal))
      .rejects.toThrow("Reels request failed");
  });
});
