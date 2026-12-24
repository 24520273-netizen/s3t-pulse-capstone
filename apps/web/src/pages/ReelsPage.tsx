import { useId, useMemo } from "react";
import { useAppDispatch, useAppState } from "../context/useAppContext";
import { useReels } from "../hooks/useReels";
import { filterReels } from "../utils/filterReels";
import { ReelCard } from "../components/ReelCard";
import styles from "../styles/Reels.module.css";

export function ReelsPage() {
  const prefix = useId();
  const { playerFilter, stageFilter } = useAppState();
  const dispatch = useAppDispatch();
  const { status, reels, retry } = useReels();

  const players = useMemo(
    () => [...new Set(reels.map(reel => reel.player))].sort(),
    [reels]
  );

  const stages = useMemo(
    () => [...new Set(reels.map(reel => reel.tournamentStage))].sort(),
    [reels]
  );

  const filtered = useMemo(
    () => filterReels(reels, playerFilter, stageFilter),
    [reels, playerFilter, stageFilter]
  );

  return (
    <main className={styles.page}>
      <h1>Video Reels</h1>
      <p>
        Demonstration archive. Self-recorded and sample videos
        use simulated HUD telemetry, not measured gameplay data.
      </p>

      {status === "loading" && (
        <p role="status">Loading reels...</p>
      )}

      {status === "error" && (
        <section>
          <p role="alert">Unable to load reels.</p>
          <button type="button" onClick={retry}>Retry</button>
        </section>
      )}

      {status === "success" && (
        <>
          <section aria-label="Reel filters" className={styles.filters}>
            <div>
              <label htmlFor={`${prefix}-player`}>Player</label>
              <select
                id={`${prefix}-player`}
                value={playerFilter}
                onChange={event => dispatch({
                  type: "SET_PLAYER_FILTER",
                  payload: event.target.value
                })}
              >
                <option value="all">All players</option>
                {players.map(player => (
                  <option key={player} value={player}>{player}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${prefix}-stage`}>Stage</label>
              <select
                id={`${prefix}-stage`}
                value={stageFilter}
                onChange={event => dispatch({
                  type: "SET_STAGE_FILTER",
                  payload: event.target.value
                })}
              >
                <option value="all">All stages</option>
                {stages.map(stage => (
                  <option key={stage} value={stage}>{stage}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => dispatch({ type: "RESET_FILTERS" })}
            >
              Reset filters
            </button>
          </section>

          <h2>Demo archive</h2>
          <p role="status">{filtered.length} reels found</p>

          {filtered.length === 0 ? (
            <p>No reels match the selected filters.</p>
          ) : (
            <div
              className={styles.feed}
              data-reels-feed
              role="region"
              aria-label="Reels feed"
              tabIndex={0}
            >
              {filtered.map(reel => (
                <ReelCard key={reel._id} reel={reel} />
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
