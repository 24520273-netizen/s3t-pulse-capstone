import {
  initialDashboard
} from "@s3t-pulse/football";
import type {
  DashboardState
} from "@s3t-pulse/football";

export interface FootballStore {
  read(): Promise<DashboardState>;
}

export function createDemoFootballStore(): FootballStore {
  return {
    async read() {
      return structuredClone(initialDashboard);
    }
  };
}
