import type { Reel } from "../domain/reel";

export function filterReels(
  reels: readonly Reel[],
  player: string,
  stage: string
): Reel[] {
  return reels.filter(reel =>
    (player === "all" || reel.player === player) &&
    (stage === "all" || reel.tournamentStage === stage)
  );
}
