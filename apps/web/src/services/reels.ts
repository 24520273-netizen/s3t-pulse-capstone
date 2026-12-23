import { reelsResponseSchema } from "../domain/reel";
import type { Reel } from "../domain/reel";

export async function fetchReels(signal: AbortSignal): Promise<Reel[]> {
  const response = await fetch("/api/v2/reels", {
    method: "GET",
    credentials: "same-origin",
    signal,
    headers: {
      Accept: "application/json"
    }
  });

  if (!response.ok) {
    throw new Error("Reels request failed");
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch (error: unknown) {
    if (signal.aborted) throw error;
    throw new Error("Invalid reels response");
  }

  const parsed = reelsResponseSchema.safeParse(body);

  if (!parsed.success) {
    throw new Error("Invalid reels response");
  }

  return parsed.data.reels;
}
