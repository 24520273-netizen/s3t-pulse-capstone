import type { Match } from "./match.js";

function uniqueMatches(
  matches: readonly Match[]
): Match[] {
  const records = new Map<string, Match>();

  for (const match of matches) {
    records.set(match.id, match);
  }

  return [...records.values()];
}

export function calculateLosingStreak(
  matches: readonly Match[]
): number {
  const completed = uniqueMatches(matches)
    .filter(match => match.status === "completed")
    .sort(
      (a, b) =>
        Date.parse(b.playedAt) - Date.parse(a.playedAt)
    );

  let streak = 0;

  for (const match of completed) {
    if (match.result !== "loss") {
      break;
    }

    streak++;
  }

  return streak;
}

export function upsertMatch(
  matches: readonly Match[],
  incoming: Match
): Match[] {
  return uniqueMatches([...matches, incoming]);
}
