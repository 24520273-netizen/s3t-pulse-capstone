// @vitest-environment jsdom

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { AppProvider } from "../src/context/AppProvider";
import {
  useAppDispatch,
  useAppState
} from "../src/context/useAppContext";
import { ThemeToggle } from "../src/components/ThemeToggle";

afterEach(cleanup);

function StateProbe() {
  const state = useAppState();
  const dispatch = useAppDispatch();

  return (
    <>
      <output aria-label="Selected theme">{state.theme}</output>
      <output aria-label="Player filter">{state.playerFilter}</output>
      <button onClick={() => dispatch({
        type: "SET_PLAYER_FILTER",
        payload: "demo-player"
      })}>
        Select demo player
      </button>
    </>
  );
}

function renderTheme() {
  render(
    <AppProvider>
      <ThemeToggle />
      <StateProbe />
    </AppProvider>
  );
}

describe("Accessible theme switch", () => {
  it("exposes light theme as the initial unchecked state", () => {
    renderTheme();

    expect(screen.getByRole("switch", {
      name: "Dark theme"
    })).not.toBeChecked();

    expect(screen.getByLabelText("Selected theme"))
      .toHaveTextContent("light");
  });

  it("toggles both directions while preserving filters", async () => {
    const user = userEvent.setup();
    renderTheme();

    await user.click(screen.getByRole("button", {
      name: "Select demo player"
    }));

    const toggle = screen.getByRole("switch", {
      name: "Dark theme"
    });

    await user.click(toggle);

    expect(toggle).toBeChecked();
    expect(screen.getByLabelText("Selected theme"))
      .toHaveTextContent("dark");
    expect(screen.getByLabelText("Player filter"))
      .toHaveTextContent("demo-player");

    await user.click(toggle);

    expect(toggle).not.toBeChecked();
    expect(screen.getByLabelText("Selected theme"))
      .toHaveTextContent("light");
    expect(screen.getByLabelText("Player filter"))
      .toHaveTextContent("demo-player");
  });

  it("supports keyboard activation", async () => {
    const user = userEvent.setup();
    renderTheme();

    const toggle = screen.getByRole("switch", {
      name: "Dark theme"
    });

    toggle.focus();
    expect(toggle).toHaveFocus();

    await user.keyboard(" ");

    expect(toggle).toBeChecked();
    expect(screen.getByLabelText("Selected theme"))
      .toHaveTextContent("dark");
  });
});

it("applies the chosen theme to the application surface", async () => {
  const user = userEvent.setup();
  renderTheme();

  const toggle = screen.getByRole("switch", {
    name: "Dark theme"
  });

  const surface = toggle.closest("[data-theme]");

  expect(surface).toHaveAttribute("data-theme", "light");

  await user.click(toggle);

  expect(surface).toHaveAttribute("data-theme", "dark");
});
