import { z } from "zod";

export const matchSchema = z.strictObject({
  id: z.string().trim().min(1),
  playedAt: z.iso.datetime({ offset: true }),
  status: z.enum([
    "completed",
    "upcoming",
    "postponed"
  ]),
  result: z.enum([
    "win",
    "draw",
    "loss"
  ]).nullable()
}).refine(
  match => match.status === "completed"
    ? match.result !== null
    : match.result === null,
  {
    message: "Match result must agree with match status",
    path: ["result"]
  }
);

export type Match = z.infer<typeof matchSchema>;
