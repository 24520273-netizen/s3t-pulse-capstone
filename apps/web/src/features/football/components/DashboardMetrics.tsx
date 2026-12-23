import { calculateLosingStreak } from "@s3t-pulse/football";
import { calculateStandings } from "@s3t-pulse/football";
import type { DashboardState } from "@s3t-pulse/football";

export function DashboardMetrics({
  state
}: {
  state: DashboardState;
}) {
  const streak = calculateLosingStreak(state.matches);
  const table = calculateStandings(state.standings);

  return (
    <div className="metrics-grid">
      <section
        className="panel"
        aria-labelledby="streak-heading"
      >
        <h2 id="streak-heading">Losing streak</h2>
        <div aria-live="polite">
          <p className="metric-value">{streak}</p>
          <p>Consecutive losses</p>
        </div>
      </section>

      <section
        className="panel"
        aria-labelledby="standings-heading"
      >
        <h2 id="standings-heading">Standings</h2>

        <div aria-live="polite">
          <p className="metric-value">
            {table.currentPosition} / {table.totalTeams}
          </p>

          <p className={table.isSecondFromBottom
            ? "status danger"
            : "status"}
          >
            {table.isSecondFromBottom
              ? "Second from bottom"
              : "Not second from bottom"}
          </p>

          <dl className="standings-details">
            <div>
              <dt>Previous position</dt>
              <dd>{table.previousPosition}</dd>
            </div>

            <div>
              <dt>Position delta</dt>
              <dd>
                {table.delta > 0 ? "+" : ""}
                {table.delta}
              </dd>
            </div>

            <div>
              <dt>Trend</dt>
              <dd>{table.trend}</dd>
            </div>
          </dl>
        </div>
      </section>
    </div>
  );
}
