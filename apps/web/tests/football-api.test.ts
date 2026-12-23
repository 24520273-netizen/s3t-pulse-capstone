import { afterEach, describe, expect, it, vi } from "vitest";
import { initialDashboard } from "@s3t-pulse/football";
import { fetchFootball } from "../src/services/football";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Football snapshot client", () => {
  it("loads validated data and forwards the cancellation signal", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      Response.json({
        simulated: true,
        dashboard: initialDashboard
      })
    );

    vi.stubGlobal("fetch", mockFetch);

    const controller = new AbortController();

    expect(await fetchFootball(controller.signal))
      .toEqual(initialDashboard);

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/v2/football",
      expect.objectContaining({
        signal: controller.signal
      })
    );
  });

  it("rejects malformed snapshot data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({
        simulated: true,
        dashboard: {
          ...initialDashboard,
          standings: {
            currentPosition: 21,
            previousPosition: 17,
            totalTeams: 20
          }
        }
      })
    ));

    await expect(fetchFootball(new AbortController().signal))
      .rejects.toThrow("Invalid football response");
  });
});
