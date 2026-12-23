import { z } from "zod";

export const standingsSchema = z.strictObject({
  currentPosition: z.number().int().min(1),
  previousPosition: z.number().int().min(1),
  totalTeams: z.number().int().min(2)
}).refine(
  standings =>
    standings.currentPosition <= standings.totalTeams &&
    standings.previousPosition <= standings.totalTeams,
  {
    message: "Position cannot exceed total number of teams"
  }
);

export type Standings = z.infer<typeof standingsSchema>;

export type StandingsTrend =
  | "improved"
  | "worsened"
  | "unchanged";

export interface StandingsSummary extends Standings {
  delta: number;
  trend: StandingsTrend;
  isSecondFromBottom: boolean;
}

export function calculateStandings(
  standings: Standings
): StandingsSummary {
  const valid = standingsSchema.parse(standings);

  const delta =
    valid.previousPosition - valid.currentPosition;

  const trend: StandingsTrend =
    delta > 0
      ? "improved"
      : delta < 0
        ? "worsened"
        : "unchanged";

  return {
    ...valid,
    delta,
    trend,
    isSecondFromBottom:
      valid.currentPosition === valid.totalTeams - 1
  };
}

export function updateStandings(
  standings: Standings,
  currentPosition: number
): Standings {
  const valid = standingsSchema.parse(standings);

  return standingsSchema.parse({
    currentPosition,
    previousPosition: valid.currentPosition,
    totalTeams: valid.totalTeams
  });
}
