import { describe, expect, it } from "vitest";
import {
  calcZoneDelta,
  getFpsStatus
} from "../src/utils/telemetry";

describe("Synthetic telemetry calculations", () => {
  it("classifies the supplied synthetic FPS sample", () => {
    expect(getFpsStatus(60)).toBe("NOMINAL");
    expect(getFpsStatus(59)).toBe("MARGINAL");
    expect(getFpsStatus(52)).toBe("DESYNC");
    expect(getFpsStatus(Number.NaN)).toBe("UNAVAILABLE");
  });

  it("uses the synthetic zone baseline and rejects unknown zones", () => {
    expect(calcZoneDelta(14.2, "SEA")).toBeCloseTo(0.2);
    expect(calcZoneDelta(14.2, "UNKNOWN")).toBeNull();
  });
});
