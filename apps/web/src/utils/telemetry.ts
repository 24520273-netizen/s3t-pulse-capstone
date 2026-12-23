export const DEMO_ZONE_BASELINES = Object.freeze({
  GLOBAL: 14.2,
  SEA: 14.0,
  EU: 14.4,
  NA: 14.1
});

export function getFpsStatus(fps: unknown) {
  if (typeof fps !== "number" || !Number.isFinite(fps) || fps < 0) {
    return "UNAVAILABLE";
  }

  if (fps >= 59.4) return "NOMINAL";
  if (fps >= 55) return "MARGINAL";
  return "DESYNC";
}

export function calcZoneDelta(value: number, zone: string) {
  if (!Number.isFinite(value) ||
      !Object.hasOwn(DEMO_ZONE_BASELINES, zone)) {
    return null;
  }

  return value -
    DEMO_ZONE_BASELINES[zone as keyof typeof DEMO_ZONE_BASELINES];
}
