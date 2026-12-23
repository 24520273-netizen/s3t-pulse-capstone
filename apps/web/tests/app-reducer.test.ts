import { describe, expect, it } from "vitest";
import {
  appReducer,
  initialState
} from "../src/context/appReducer";
import type { AppState } from "../src/context/appReducer";

describe("Application state reducer", () => {
  it("changes theme without clearing filters", () => {
    const state: AppState = {
      ...initialState,
      playerFilter: "demo-player"
    };

    expect(appReducer(state, {
      type: "SET_THEME",
      payload: "dark"
    })).toEqual({
      ...state,
      theme: "dark"
    });
  });

  it("changes player filter without changing stage or theme", () => {
    const state: AppState = {
      theme: "dark",
      playerFilter: "all",
      stageFilter: "demo-stage"
    };

    expect(appReducer(state, {
      type: "SET_PLAYER_FILTER",
      payload: "demo-player"
    })).toEqual({
      ...state,
      playerFilter: "demo-player"
    });
  });

  it("changes stage filter without changing player or theme", () => {
    const state: AppState = {
      theme: "dark",
      playerFilter: "demo-player",
      stageFilter: "all"
    };

    expect(appReducer(state, {
      type: "SET_STAGE_FILTER",
      payload: "demo-stage"
    })).toEqual({
      ...state,
      stageFilter: "demo-stage"
    });
  });

  it("resets both filters while preserving the chosen theme", () => {
    const state: AppState = {
      theme: "dark",
      playerFilter: "demo-player",
      stageFilter: "demo-stage"
    };

    expect(appReducer(state, {
      type: "RESET_FILTERS"
    })).toEqual({
      theme: "dark",
      playerFilter: "all",
      stageFilter: "all"
    });
  });

  it("creates new state without mutating frozen input", () => {
    const state = Object.freeze({ ...initialState });

    const next = appReducer(state, {
      type: "SET_THEME",
      payload: "dark"
    });

    expect(state).toEqual({
      theme: "light",
      playerFilter: "all",
      stageFilter: "all"
    });
    expect(next).not.toBe(state);
    expect(next.theme).toBe("dark");
  });

  it("preserves state identity when the requested theme is unchanged", () => {
    expect(appReducer(initialState, {
      type: "SET_THEME",
      payload: "light"
    })).toBe(initialState);
  });
});
