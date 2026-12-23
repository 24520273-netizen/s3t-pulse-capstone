import { z } from "zod";
import { matchSchema } from "../domain/match.js";
import { standingsSchema } from "../domain/standings.js";

const identifier = z.string().trim().min(1).max(128);

export const reactionSchema = z.strictObject({
  id: identifier,
  matchId: identifier,
  author: z.string().trim().min(1).max(100),
  message: z.string().trim().min(1).max(2000),
  createdAt: z.iso.datetime({ offset: true })
});

export type Reaction = z.infer<typeof reactionSchema>;

export const dashboardEventSchema = z.discriminatedUnion(
  "type",
  [
    z.strictObject({
      eventId: identifier,
      type: z.literal("match.updated"),
      payload: matchSchema
    }),
    z.strictObject({
      eventId: identifier,
      type: z.literal("standings.updated"),
      payload: standingsSchema
    }),
    z.strictObject({
      eventId: identifier,
      type: z.literal("reaction.created"),
      payload: reactionSchema
    })
  ]
);

export type DashboardEvent =
  z.infer<typeof dashboardEventSchema>;
