import { EndorseButton } from "./EndorseButton";
import { useState } from "react";
import type { Reel } from "../domain/reel";
import { useReelPlayback } from "../hooks/useReelPlayback";
import { RecoilTelemetryHud } from "./RecoilTelemetryHud";
import styles from "../styles/Reels.module.css";

export function ReelCard({ reel }: { reel: Reel }) {
  const playback = useReelPlayback(reel.videoUrl);
  const [mediaError, setMediaError] = useState(false);

  return (
    <article className={styles.card} aria-label={reel.title}>
      <div className={styles.media}>
        <video
          ref={playback.videoRef}
          src={reel.videoUrl}
          aria-label={`Video: ${reel.title}`}
          muted
          playsInline
          loop
          preload="none"
          onError={() => setMediaError(true)}
        />
        <RecoilTelemetryHud reel={reel} />
      </div>

      <div className={styles.details}>
        <p>{reel.player} / {reel.tournamentStage}</p>
        <h3>{reel.title}</h3>
        <p>{reel.sourceNote}</p>

        <button
          type="button"
          aria-label={`${playback.isPlaying ? "Pause" : "Play"} video: ${reel.title}`}
          aria-pressed={playback.isPlaying}
          onClick={playback.toggle}
        >
          {playback.isPlaying ? "Pause" : "Play"}
        </button>

        {playback.blocked && (
          <p role="status">
            Playback blocked or unavailable. Use Play to retry.
          </p>
        )}

        {mediaError && (
          <p role="alert">
            The sample video could not be loaded.
          </p>
        )}

        <p>
          <a href={reel.sourceUrl} target="_blank" rel="noopener noreferrer">
            Sample video source
          </a>
        </p>

        <EndorseButton reel={reel} />
      </div>
    </article>
  );
}
