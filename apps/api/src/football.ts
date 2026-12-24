import { initialDashboard } from "@s3t-pulse/football";
import type {
  DashboardEvent,
  DashboardState
} from "@s3t-pulse/football";

export interface FootballMutation {
  dashboard: DashboardState;
  duplicate: boolean;
}

export interface FootballStore {
  read(): Promise<DashboardState>;

  apply?(
    event: DashboardEvent,
    actorUid: string
  ): Promise<FootballMutation>;
}

export class FootballRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "FootballRequestError";
  }
}

export function createDemoFootballStore(): FootballStore {
  return {
    async read() {
      return structuredClone(initialDashboard);
    }
  };
}
