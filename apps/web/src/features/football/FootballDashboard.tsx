import { useEffect, useReducer } from "react";
import { applyDashboardEvent } from "@s3t-pulse/football";
import type { DashboardState } from "@s3t-pulse/football";
import type { SubscribeToDashboard } from "./realtime";
import { DashboardMetrics } from "./components/DashboardMetrics";
import { MatchHistory } from "./components/MatchHistory";
import { FanReactions } from "./components/FanReactions";

export function FootballDashboard({
  initialState,
  currentState,
  subscribe
}: {
  initialState: DashboardState;
  currentState?: DashboardState;
  subscribe?: SubscribeToDashboard;
}) {
  const [localState, dispatch] = useReducer(
    applyDashboardEvent,
    initialState
  );

  useEffect(() => {
    if (!subscribe) return;

    let active = true;

    const unsubscribe = subscribe(data => {
      if (active) dispatch(data);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [subscribe]);

  const state = currentState ?? localState;

  return (
    <>
      <DashboardMetrics state={state} />

      <div className="content-grid">
        <MatchHistory matches={state.matches} />
        <FanReactions reactions={state.reactions} />
      </div>
    </>
  );
}
