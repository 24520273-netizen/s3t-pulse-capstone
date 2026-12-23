import { describe, expect, it } from "vitest";

import {
  matchSchema,
  type Match
} from "../../src/domain/match";

import {
  calculateLosingStreak,
  upsertMatch
} from "../../src/domain/streak";

function match(
  id: string,
  day: number,
  result: Match["result"] = "loss",
  status: Match["status"] = "completed"
): Match {
  return {
    id,
    playedAt: `2026-12-${String(day).padStart(2, "0")}T12:00:00.000Z`,
    status,
    result
  };
}

describe("Losing-streak calculation", () => {
  it("C09: returns zero for an empty history", () => {
    expect(calculateLosingStreak([])).toBe(0);
  });

  it("C10: counts one completed loss", () => {
    expect(calculateLosingStreak([
      match("m1", 1)
    ])).toBe(1);
  });

  it("C11: counts consecutive losses", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m2", 2),
      match("m3", 3)
    ])).toBe(3);
  });

  it("C12: resets after a win", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m2", 2),
      match("m3", 3, "win")
    ])).toBe(0);
  });

  it("C13: resets after a draw", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m2", 2, "draw")
    ])).toBe(0);
  });

  it("counts only losses after the latest non-loss", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m2", 2, "win"),
      match("m3", 3),
      match("m4", 4)
    ])).toBe(2);
  });

  it("C14: ignores upcoming matches", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m2", 2, null, "upcoming")
    ])).toBe(1);
  });

  it("C15: ignores postponed matches", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m2", 2, null, "postponed"),
      match("m3", 3)
    ])).toBe(2);
  });

  it("C16: does not count duplicate IDs twice", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m1", 1),
      match("m2", 2)
    ])).toBe(2);
  });

  it("C17: sorts matches chronologically", () => {
    expect(calculateLosingStreak([
      match("m3", 3),
      match("m1", 1),
      match("m2", 2, "win")
    ])).toBe(1);
  });

  it("does not mutate the supplied match history", () => {
    const history = Object.freeze([
      Object.freeze(match("m2", 2)),
      Object.freeze(match("m1", 1))
    ]);

    expect(calculateLosingStreak(history)).toBe(2);
    expect(history.map(item => item.id)).toEqual(["m2", "m1"]);
  });

  it("C18: recalculates after receiving a new loss", () => {
    const history = [match("m1", 1)];

    const updated = upsertMatch(
      history,
      match("m2", 2)
    );

    expect(calculateLosingStreak(updated)).toBe(2);
    expect(history).toHaveLength(1);
  });

  it("C20: replaces an existing match correction", () => {
    const updated = upsertMatch(
      [match("m1", 1), match("m2", 2)],
      match("m2", 2, "win")
    );

    expect(updated).toHaveLength(2);
    expect(calculateLosingStreak(updated)).toBe(0);
  });

  it("uses the latest record for a duplicate match", () => {
    expect(calculateLosingStreak([
      match("m1", 1),
      match("m1", 1, "draw")
    ])).toBe(0);
  });
});

describe("C19: Match runtime validation", () => {
  it("accepts a valid completed match", () => {
    expect(
      matchSchema.safeParse(match("m1", 1)).success
    ).toBe(true);
  });

  it("rejects an empty identifier", () => {
    expect(
      matchSchema.safeParse(match("", 1)).success
    ).toBe(false);
  });

  it("rejects an invalid timestamp", () => {
    expect(matchSchema.safeParse({
      ...match("m1", 1),
      playedAt: "invalid-date"
    }).success).toBe(false);
  });

  it("rejects an unknown result", () => {
    expect(matchSchema.safeParse({
      ...match("m1", 1),
      result: "unknown"
    }).success).toBe(false);
  });

  it("rejects completed matches without a result", () => {
    expect(matchSchema.safeParse(
      match("m1", 1, null)
    ).success).toBe(false);
  });

  it("rejects upcoming matches with a result", () => {
    expect(matchSchema.safeParse(
      match("m1", 1, "loss", "upcoming")
    ).success).toBe(false);
  });

  it("rejects postponed matches with a result", () => {
    expect(matchSchema.safeParse(
      match("m1", 1, "win", "postponed")
    ).success).toBe(false);
  });

  it("rejects unexpected properties", () => {
    expect(matchSchema.safeParse({
      ...match("m1", 1),
      unexpected: true
    }).success).toBe(false);
  });
});
