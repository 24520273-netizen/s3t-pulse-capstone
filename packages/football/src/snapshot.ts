import { z } from "zod";
import { matchSchema } from "./domain/match.js";
import { standingsSchema } from "./domain/standings.js";
import { reactionSchema } from "./state/events.js";

export const dashboardStateSchema = z.strictObject({
  matches: z.array(matchSchema),
  standings: standingsSchema,
  reactions: z.array(reactionSchema),
  processedEventIds: z.array(
    z.string().trim().min(1).max(128)
  )
}).refine(state =>
  new Set(state.matches.map(match => match.id)).size ===
    state.matches.length &&
  new Set(state.reactions.map(reaction => reaction.id)).size ===
    state.reactions.length &&
  new Set(state.processedEventIds).size ===
    state.processedEventIds.length,
  {
    message: "Duplicate snapshot identifiers"
  }
);

export const footballResponseSchema = z.strictObject({
  simulated: z.literal(true),
  dashboard: dashboardStateSchema
});
