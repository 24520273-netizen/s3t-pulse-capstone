import { matchSchema } from "../domain/match.js";
import { standingsSchema } from "../domain/standings.js";
import { reactionSchema } from "./events.js";
import type { DashboardState } from "./dashboard.js";

export const initialDashboard: DashboardState = {
  matches: matchSchema.array().parse([
    {
      id: "m1",
      playedAt: "2026-12-01T12:00:00Z",
      status: "completed",
      result: "win"
    },
    {
      id: "m2",
      playedAt: "2026-12-02T12:00:00Z",
      status: "completed",
      result: "loss"
    },
    {
      id: "m3",
      playedAt: "2026-12-03T12:00:00Z",
      status: "completed",
      result: "loss"
    },
    {
      id: "m4",
      playedAt: "2026-12-04T12:00:00Z",
      status: "completed",
      result: "loss"
    }
  ]),
  standings: standingsSchema.parse({
    currentPosition: 19,
    previousPosition: 17,
    totalTeams: 20
  }),
  reactions: reactionSchema.array().parse([
    {
      id: "reaction-1",
      matchId: "m4",
      author: "Demo Fan",
      message: "We need a better performance next match.",
      createdAt: "2026-12-04T14:00:00Z"
    }
  ]),
  processedEventIds: []
};
