// @vitest-environment jsdom

import { memo } from "react";
import { afterEach, describe, expect, it } from "vitest";
import {
  act,
  cleanup,
  render,
  renderHook,
  screen
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { AppProvider } from "../src/context/AppProvider";
import {
  useAppState,
  useAppDispatch
} from "../src/context/useAppContext";

afterEach(cleanup);

describe("Split Context and custom hooks", () => {
  it("provides the initial application state", () => {
    const { result } = renderHook(
      () => useAppState(),
      { wrapper: AppProvider }
    );

    expect(result.current).toEqual({
      theme: "light",
      playerFilter: "all",
      stageFilter: "all"
    });
  });

  it("updates state through dispatch", () => {
    const { result } = renderHook(() => ({
      state: useAppState(),
      dispatch: useAppDispatch()
    }), { wrapper: AppProvider });

    act(() => {
      result.current.dispatch({
        type: "SET_THEME",
        payload: "dark"
      });
    });

    expect(result.current.state.theme).toBe("dark");
  });

  it("does not rerender a memoized dispatch-only consumer on state updates", async () => {
    let controlRenders = 0;

    const Controls = memo(function Controls() {
      const dispatch = useAppDispatch();
      controlRenders += 1;

      return (
        <button onClick={() => dispatch({
          type: "SET_THEME",
          payload: "dark"
        })}>
          Use dark theme
        </button>
      );
    });

    function ThemeValue() {
      return (
        <output aria-label="Theme">
          {useAppState().theme}
        </output>
      );
    }

    render(
      <AppProvider>
        <Controls />
        <ThemeValue />
      </AppProvider>
    );

    const rendersBefore = controlRenders;

    await userEvent.click(screen.getByRole("button", {
      name: "Use dark theme"
    }));

    expect(screen.getByLabelText("Theme"))
      .toHaveTextContent("dark");
    expect(controlRenders).toBe(rendersBefore);
  });

  it("rejects reading state outside the provider", () => {
    expect(() => renderHook(() => useAppState()))
      .toThrow("useAppState must be used within AppProvider");
  });

  it("rejects dispatch outside the provider", () => {
    expect(() => renderHook(() => useAppDispatch()))
      .toThrow("useAppDispatch must be used within AppProvider");
  });
});
