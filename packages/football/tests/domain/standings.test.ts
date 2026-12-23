import { describe, expect, it } from "vitest";

import {
  standingsSchema,
  calculateStandings,
  updateStandings,
  type Standings
} from "../../src/domain/standings";

const initial: Standings = {
  currentPosition: 19,
  previousPosition: 17,
  totalTeams: 20
};

describe("Standings tracker", () => {
  it("C21-C24: displays positions, delta and team count", () => {
    expect(calculateStandings(initial)).toMatchObject({
      currentPosition: 19,
      previousPosition: 17,
      totalTeams: 20,
      delta: -2
    });
  });

  it("C25: detects second-from-bottom", () => {
    expect(
      calculateStandings(initial).isSecondFromBottom
    ).toBe(true);
  });

  it("calculates second-from-bottom dynamically", () => {
    expect(calculateStandings({
      currentPosition: 15,
      previousPosition: 14,
      totalTeams: 16
    }).isSecondFromBottom).toBe(true);
  });

  it("does not confuse last place with second-from-bottom", () => {
    expect(calculateStandings({
      ...initial,
      currentPosition: 20
    }).isSecondFromBottom).toBe(false);
  });

  it("detects an improved position", () => {
    expect(calculateStandings({
      ...initial,
      currentPosition: 15
    })).toMatchObject({
      delta: 2,
      trend: "improved"
    });
  });

  it("detects a worsened position", () => {
    expect(calculateStandings(initial)).toMatchObject({
      delta: -2,
      trend: "worsened"
    });
  });

  it("detects an unchanged position", () => {
    expect(calculateStandings({
      ...initial,
      currentPosition: 17
    })).toMatchObject({
      delta: 0,
      trend: "unchanged"
    });
  });

  it("C27: updates position from incoming data", () => {
    const updated = updateStandings(initial, 18);

    expect(updated).toEqual({
      currentPosition: 18,
      previousPosition: 19,
      totalTeams: 20
    });

    expect(calculateStandings(updated)).toMatchObject({
      delta: 1,
      trend: "improved",
      isSecondFromBottom: false
    });
  });

  it("preserves the original standings", () => {
    const original = Object.freeze({ ...initial });

    updateStandings(original, 18);

    expect(original).toEqual(initial);
  });

  it("rejects an invalid incoming position", () => {
    expect(() => updateStandings(initial, 21))
      .toThrow();
  });
});

describe("C26: Standings runtime validation", () => {
  it("accepts valid standings", () => {
    expect(
      standingsSchema.safeParse(initial).success
    ).toBe(true);
  });

  it.each([
    { currentPosition: 0 },
    { currentPosition: 21 },
    { currentPosition: -1 },
    { currentPosition: 1.5 },
    { previousPosition: 0 },
    { previousPosition: 21 },
    { totalTeams: 1 },
    { totalTeams: 20.5 },
    { currentPosition: "19" },
    { unexpected: true }
  ])("rejects invalid standings: %j", invalid => {
    expect(standingsSchema.safeParse({
      ...initial,
      ...invalid
    }).success).toBe(false);
  });
});
