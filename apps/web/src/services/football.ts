import {
  footballResponseSchema
} from "@s3t-pulse/football";
import type {
  DashboardState
} from "@s3t-pulse/football";

export async function fetchFootball(
  signal: AbortSignal
): Promise<DashboardState> {
  const response = await fetch("/api/v2/football", {
    signal,
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error("Football request failed");
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch (error: unknown) {
    if (signal.aborted) throw error;
    throw new Error("Invalid football response");
  }

  const parsed = footballResponseSchema.safeParse(body);

  if (!parsed.success) {
    throw new Error("Invalid football response");
  }

  return parsed.data.dashboard;
}
