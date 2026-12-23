// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  render,
  screen,
  within
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { initialDashboard } from "@s3t-pulse/football";
import { FootballDashboard } from "../src/features/football/FootballDashboard";

afterEach(cleanup);

describe("Integrated football dashboard", () => {
  it("displays the initial metrics, history and fan reactions", () => {
    render(
      <FootballDashboard
        initialState={structuredClone(initialDashboard)}
      />
    );

    const streak = screen.getByRole("region", {
      name: "Losing streak"
    });

    expect(within(streak).getByText("3", {
      exact: true
    })).toBeVisible();

    const standings = screen.getByRole("region", {
      name: "Standings"
    });

    expect(within(standings).getByText("19 / 20"))
      .toBeVisible();

    expect(within(standings).getByText("Second from bottom"))
      .toBeVisible();

    expect(screen.getByRole("table", {
      name: "Match history"
    })).toBeVisible();

    expect(screen.getByText("Demo Fan")).toBeVisible();
  });

  it("applies validated events once and unsubscribes on unmount", () => {
    let emit: ((data: unknown) => void) | undefined;
    const unsubscribe = vi.fn();

    const subscribe = vi.fn((handler: (data: unknown) => void) => {
      emit = handler;
      return unsubscribe;
    });

    const { unmount } = render(
      <FootballDashboard
        initialState={structuredClone(initialDashboard)}
        subscribe={subscribe}
      />
    );

    const matchEvent = {
      eventId: "capstone-match-5",
      type: "match.updated",
      payload: {
        id: "m5",
        playedAt: "2026-12-05T12:00:00Z",
        status: "completed",
        result: "loss"
      }
    };

    act(() => {
      emit?.(matchEvent);
      emit?.(matchEvent);

      emit?.({
        eventId: "capstone-standings-1",
        type: "standings.updated",
        payload: {
          currentPosition: 18,
          previousPosition: 19,
          totalTeams: 20
        }
      });

      emit?.({
        eventId: "capstone-reaction-1",
        type: "reaction.created",
        payload: {
          id: "capstone-reaction-1",
          matchId: "m5",
          author: "Capstone Fan",
          message: "Demonstration matchday update received.",
          createdAt: "2026-12-05T14:00:00Z"
        }
      });
    });

    const streak = screen.getByRole("region", {
      name: "Losing streak"
    });

    expect(within(streak).getByText("4", {
      exact: true
    })).toBeVisible();

    expect(screen.getAllByRole("row", {
      name: /M5/
    })).toHaveLength(1);

    const standings = screen.getByRole("region", {
      name: "Standings"
    });

    expect(within(standings).getByText("18 / 20"))
      .toBeVisible();

    expect(within(standings).getByText("Not second from bottom"))
      .toBeVisible();

    expect(screen.getByText("Capstone Fan")).toBeVisible();

    unmount();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });
});
