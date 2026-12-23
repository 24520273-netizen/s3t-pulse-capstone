import { useEffect, useState } from "react";
import type { DashboardState } from "@s3t-pulse/football";
import { fetchFootball } from "../services/football";
import { FootballDashboard } from "../features/football/FootballDashboard";
import { createDashboardSubscriber } from "../features/football/realtime";
import styles from "../styles/Football.module.css";

const mockMode =
  import.meta.env.DEV &&
  import.meta.env.VITE_AUTH_MODE === "mock";

const subscribe = mockMode
  ? undefined
  : createDashboardSubscriber(
      import.meta.env.VITE_PUSHER_KEY,
      import.meta.env.VITE_PUSHER_CLUSTER
    );

interface LoadResult {
  attempt: number;
  status: "success" | "error";
  dashboard: DashboardState | null;
}

export function FootballPage() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchFootball(controller.signal)
      .then(dashboard => {
        if (!controller.signal.aborted) {
          setResult({
            attempt,
            status: "success",
            dashboard
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setResult({
            attempt,
            status: "error",
            dashboard: null
          });
        }
      });

    return () => controller.abort();
  }, [attempt]);

  const current = result?.attempt === attempt ? result : null;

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

      {!current && (
        <p role="status">Loading football dashboard...</p>
      )}

      {current?.status === "error" && (
        <section>
          <p role="alert">Unable to load football dashboard.</p>
          <button
            type="button"
            onClick={() => setAttempt(previous => previous + 1)}
          >
            Retry
          </button>
        </section>
      )}

      {current?.status === "success" && current.dashboard && (
        <FootballDashboard
          key={attempt}
          initialState={current.dashboard}
          {...(subscribe ? { subscribe } : {})}
        />
      )}
    </main>
  );
}
