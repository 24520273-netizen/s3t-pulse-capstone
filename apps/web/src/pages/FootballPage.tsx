import { fetchFootball } from "../services/football";
import { createInvalidationSubscriber } from "../services/live";
import { useLiveResource } from "../hooks/useLiveResource";
import { FootballDashboard } from "../features/football/FootballDashboard";
import styles from "../styles/Football.module.css";

const subscribe = createInvalidationSubscriber("football");

export function FootballPage() {
  const result = useLiveResource(fetchFootball, subscribe);

  return (
    <main className={styles.dashboard}>
      <header className={styles.heading}>
        <h1>Man Dan FC</h1>
        <p>Demo data - simulated football results</p>
        <p>
          {subscribe
            ? "Live update listener configured."
            : "Demo snapshot. Live updates are not configured."}
        </p>
      </header>

      {result.status === "loading" && (
        <p role="status">Loading football dashboard...</p>
      )}

      {(result.status === "error" || result.stale) && (
        <section>
          <p role="alert">
            Unable to refresh football dashboard.
          </p>
          <button type="button" onClick={result.retry}>
            Retry
          </button>
        </section>
      )}

      {result.data && (
        <FootballDashboard
          initialState={result.data}
          currentState={result.data}
        />
      )}
    </main>
  );
}
