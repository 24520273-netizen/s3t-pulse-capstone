import type { Reel } from "../domain/reel";
import { calcZoneDelta, getFpsStatus } from "../utils/telemetry";
import styles from "../styles/Reels.module.css";

export function RecoilTelemetryHud({ reel }: { reel: Reel }) {
  const delta = calcZoneDelta(reel.verticalRecoilDeg, reel.zone);

  return (
    <aside className={styles.hud} aria-label="Simulated recoil telemetry">
      <strong>Simulated telemetry</strong>
      <p>{getFpsStatus(reel.fps)} - synthetic sample</p>

      <dl className={styles.metrics}>
        <div>
          <dt>FPS sample</dt>
          <dd>{reel.fps.toFixed(2)}</dd>
        </div>
        <div>
          <dt>Vertical recoil</dt>
          <dd>{reel.verticalRecoilDeg.toFixed(1)} deg</dd>
        </div>
        <div>
          <dt>Sync offset</dt>
          <dd>{reel.syncOffsetMs.toFixed(1)} ms</dd>
        </div>
        <div>
          <dt>Zone delta ({reel.zone})</dt>
          <dd>
            {delta === null
              ? "N/A"
              : `${delta >= 0 ? "+" : ""}${delta.toFixed(2)} deg`}
          </dd>
        </div>
      </dl>

      <small>Synthetic baselines. Not measured browser performance.</small>
    </aside>
  );
}
