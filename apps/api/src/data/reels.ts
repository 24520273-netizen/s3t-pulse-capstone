import type { Reel } from "../reel-contract.js";

const rows = [
  ["650000000000000000000001", "Himass", "Final", 60, 14.2, 0, "SEA"],
  ["650000000000000000000002", "TanVuu", "Final", 59, 14.6, 2, "EU"],
  ["650000000000000000000003", "Himass", "Semi-final", 56, 13.9, 5, "GLOBAL"],
  ["650000000000000000000004", "TanVuu", "Group", 52, 15.1, 12, "NA"]
] as const;

export const demoReels: Reel[] = rows.map(
  ([_id, player, tournamentStage, fps, verticalRecoilDeg, syncOffsetMs, zone]) => ({
    _id,
    title: `${player} / ${tournamentStage} - demo archive`,
    player,
    tournamentStage,
    fps,
    verticalRecoilDeg,
    syncOffsetMs,
    zone,
    videoUrl:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    sourceUrl:
      "https://interactive-examples.mdn.mozilla.net/pages/tabbed/video.html",
    sourceType: "synthetic",
    sourceNote:
      "Flower sample video for UI testing only. Not esports or handcam footage. All telemetry values are synthetic.",
    endorsements: 0
  })
);
