import { z } from "zod";

const text = z.string().trim().min(1);

const httpsUrl = z.string().url().refine(
  value => new URL(value).protocol === "https:",
  "An HTTPS media URL is required."
);

export const reelSchema = z.strictObject({
  _id: z.string().regex(/^[a-fA-F0-9]{24}$/),
  title: text,
  videoUrl: httpsUrl,
  player: text,
  tournamentStage: text,
  zone: z.enum(["GLOBAL", "SEA", "EU", "NA"]),
  fps: z.number().finite().nonnegative(),
  verticalRecoilDeg: z.number().finite(),
  syncOffsetMs: z.number().finite(),
  sourceType: z.enum(["synthetic", "self-recorded"]),
  sourceUrl: httpsUrl,
  sourceNote: text,
  endorsements: z.number().int().nonnegative()
});

export const reelsResponseSchema = z.strictObject({
  simulated: z.literal(true),
  reels: z.array(reelSchema)
});

export type Reel = z.infer<typeof reelSchema>;
