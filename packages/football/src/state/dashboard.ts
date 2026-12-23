import type { Match } from "../domain/match.js";
import type { Standings } from "../domain/standings.js";
import { upsertMatch } from "../domain/streak.js";

import {
  dashboardEventSchema,
  type Reaction
} from "./events.js";

export interface DashboardState {
  matches: readonly Match[];
  standings: Standings;
  reactions: readonly Reaction[];
  processedEventIds: readonly string[];
}

export function applyDashboardEvent(
  state: DashboardState,
  incoming: unknown
): DashboardState {
  const parsed = dashboardEventSchema.safeParse(incoming);

  if (!parsed.success) {
    return state;
  }

  const event = parsed.data;

  if (state.processedEventIds.includes(event.eventId)) {
    return state;
  }

  const processedEventIds = [
    ...state.processedEventIds,
    event.eventId
  ];

  switch (event.type) {
    case "match.updated":
      return {
        ...state,
        matches: upsertMatch(
          state.matches,
          event.payload
        ),
        processedEventIds
      };

    case "standings.updated":
      return {
        ...state,
        standings: event.payload,
        processedEventIds
      };

    case "reaction.created": {
      const exists = state.reactions.some(
        reaction => reaction.id === event.payload.id
      );

      return {
        ...state,
        reactions: exists
          ? state.reactions
          : [event.payload, ...state.reactions],
        processedEventIds
      };
    }
  }
}
