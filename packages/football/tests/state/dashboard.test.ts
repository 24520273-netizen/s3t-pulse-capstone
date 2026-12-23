import { describe, expect, it } from "vitest";
import { calculateLosingStreak } from "../../src/domain/streak";
import { calculateStandings } from "../../src/domain/standings";

import {
  applyDashboardEvent,
  type DashboardState
} from "../../src/state/dashboard";

import {
  dashboardEventSchema,
  reactionSchema
} from "../../src/state/events";

const initial: DashboardState = {
  matches: [
    {
      id: "m1",
      playedAt: "2026-12-01T12:00:00Z",
      status: "completed",
      result: "loss"
    }
  ],
  standings: {
    currentPosition: 19,
    previousPosition: 17,
    totalTeams: 20
  },
  reactions: [],
  processedEventIds: []
};

const matchEvent = {
  eventId: "event-1",
  type: "match.updated",
  payload: {
    id: "m2",
    playedAt: "2026-12-02T12:00:00Z",
    status: "completed",
    result: "loss"
  }
};

const standingsEvent = {
  eventId: "event-2",
  type: "standings.updated",
  payload: {
    currentPosition: 18,
    previousPosition: 19,
    totalTeams: 20
  }
};

const reactionEvent = {
  eventId: "event-3",
  type: "reaction.created",
  payload: {
    id: "reaction-1",
    matchId: "m1",
    author: "Demo Fan",
    message: "We need a better performance next match.",
    createdAt: "2026-12-01T14:00:00Z"
  }
};

describe("Dashboard reducer", () => {
  it("updates matches and recalculates losing streak", () => {
    const next = applyDashboardEvent(initial, matchEvent);

    expect(next.matches).toHaveLength(2);
    expect(calculateLosingStreak(next.matches)).toBe(2);
  });

  it("resets losing streak after a win", () => {
    const next = applyDashboardEvent(initial, {
      ...matchEvent,
      payload: {
        ...matchEvent.payload,
        result: "win"
      }
    });

    expect(calculateLosingStreak(next.matches)).toBe(0);
  });

  it("updates standings and position delta", () => {
    const next = applyDashboardEvent(initial, standingsEvent);

    expect(calculateStandings(next.standings))
      .toMatchObject({
        currentPosition: 18,
        delta: 1,
        isSecondFromBottom: false
      });
  });

  it("adds a fan reaction story", () => {
    const next = applyDashboardEvent(initial, reactionEvent);

    expect(next.reactions).toEqual([
      reactionEvent.payload
    ]);
  });

  it("deduplicates events by event identifier", () => {
    const first = applyDashboardEvent(initial, matchEvent);
    const second = applyDashboardEvent(first, matchEvent);

    expect(second).toBe(first);
    expect(second.processedEventIds).toEqual(["event-1"]);
    expect(second.matches).toHaveLength(2);
  });

  it("deduplicates reactions with the same reaction ID", () => {
    const first = applyDashboardEvent(initial, reactionEvent);

    const second = applyDashboardEvent(first, {
      ...reactionEvent,
      eventId: "event-4"
    });

    expect(second.reactions).toHaveLength(1);
  });

  it("updates an existing match instead of appending a duplicate", () => {
    const first = applyDashboardEvent(initial, matchEvent);

    const second = applyDashboardEvent(first, {
      ...matchEvent,
      eventId: "event-5",
      payload: {
        ...matchEvent.payload,
        result: "draw"
      }
    });

    expect(second.matches).toHaveLength(2);
    expect(calculateLosingStreak(second.matches)).toBe(0);
  });

  it("ignores malformed events", () => {
    expect(applyDashboardEvent(initial, {
      type: "unknown"
    })).toBe(initial);
  });

  it("ignores invalid match results", () => {
    expect(applyDashboardEvent(initial, {
      ...matchEvent,
      payload: {
        ...matchEvent.payload,
        result: "invalid"
      }
    })).toBe(initial);
  });

  it("ignores invalid standings positions", () => {
    expect(applyDashboardEvent(initial, {
      ...standingsEvent,
      payload: {
        ...standingsEvent.payload,
        currentPosition: 99
      }
    })).toBe(initial);
  });

  it("does not mutate the original dashboard state", () => {
    const original = structuredClone(initial);

    applyDashboardEvent(initial, matchEvent);
    applyDashboardEvent(initial, standingsEvent);
    applyDashboardEvent(initial, reactionEvent);

    expect(initial).toEqual(original);
  });

  it("preserves unrelated state during incremental updates", () => {
    const next = applyDashboardEvent(initial, matchEvent);

    expect(next.standings).toBe(initial.standings);
    expect(next.reactions).toBe(initial.reactions);
  });

  it("records accepted event identifiers", () => {
    const first = applyDashboardEvent(initial, matchEvent);
    const second = applyDashboardEvent(first, standingsEvent);

    expect(second.processedEventIds)
      .toEqual(["event-1", "event-2"]);
  });
});

describe("Dashboard event validation", () => {
  it.each([
    matchEvent,
    standingsEvent,
    reactionEvent
  ])("accepts valid event: $type", event => {
    expect(dashboardEventSchema.safeParse(event).success)
      .toBe(true);
  });

  it("rejects an empty event identifier", () => {
    expect(dashboardEventSchema.safeParse({
      ...matchEvent,
      eventId: ""
    }).success).toBe(false);
  });

  it("rejects unexpected event properties", () => {
    expect(dashboardEventSchema.safeParse({
      ...matchEvent,
      unexpected: true
    }).success).toBe(false);
  });

  it("rejects an empty fan reaction", () => {
    expect(reactionSchema.safeParse({
      ...reactionEvent.payload,
      message: ""
    }).success).toBe(false);
  });

  it("rejects an invalid reaction timestamp", () => {
    expect(reactionSchema.safeParse({
      ...reactionEvent.payload,
      createdAt: "invalid"
    }).success).toBe(false);
  });

  it("rejects unexpected reaction properties", () => {
    expect(reactionSchema.safeParse({
      ...reactionEvent.payload,
      unexpected: true
    }).success).toBe(false);
  });
});
