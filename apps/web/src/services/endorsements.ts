import { z } from "zod";
import { reelSchema } from "../domain/reel";
import type { Reel } from "../domain/reel";

const responseSchema = z.strictObject({
  reel: reelSchema
});

export class EndorsementRequestError extends Error {
  constructor(public readonly status: number) {
    super("Endorsement request failed");
    this.name = "EndorsementRequestError";
  }
}

export async function endorseReel(
  reelId: string,
  signal: AbortSignal,
  getToken: () => Promise<string>
): Promise<Reel> {
  if (!/^[a-fA-F0-9]{24}$/.test(reelId)) {
    throw new Error("Invalid reel identifier");
  }

  const id = reelId.toLowerCase();
  const token = await getToken();

  if (!token.trim()) {
    throw new Error("Authentication required");
  }

  signal.throwIfAborted();

  const response = await fetch(
    `/api/v2/reels/${encodeURIComponent(id)}/endorse`,
    {
      method: "PATCH",
      signal,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({})
    }
  );

  if (!response.ok) {
    throw new EndorsementRequestError(response.status);
  }

  let body: unknown;

  try {
    body = await response.json();
  } catch (error: unknown) {
    if (signal.aborted) throw error;
    throw new Error("Invalid endorsement response");
  }

  const parsed = responseSchema.safeParse(body);

  if (
    !parsed.success ||
    parsed.data.reel._id.toLowerCase() !== id
  ) {
    throw new Error("Invalid endorsement response");
  }

  return parsed.data.reel;
}
