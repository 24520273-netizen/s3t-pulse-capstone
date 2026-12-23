// @vitest-environment jsdom
import { AppProvider } from "../src/context/AppProvider";

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ApplicationShell } from "../src/layouts/ApplicationShell";

afterEach(cleanup);

function renderShell(path = "/evidence") {
  return render(
    <AppProvider><MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<ApplicationShell />}>
          <Route path="/evidence" element={<h1>Evidence Feed</h1>} />
          <Route path="/reels" element={<h1>Video Reels</h1>} />
          <Route path="/football" element={<h1>Man Dan FC</h1>} />
        </Route>
      </Routes>
    </MemoryRouter></AppProvider>
  );
}

describe("C02-C07: Application shell", () => {
  it("provides semantic primary navigation", () => {
    renderShell();

    const nav = screen.getByRole("navigation", { name: "Primary" });

    expect(within(nav).getByRole("link", {
      name: "Evidence feed"
    })).toHaveAttribute("href", "/evidence");

    expect(within(nav).getByRole("link", {
      name: "Reels"
    })).toHaveAttribute("href", "/reels");

    expect(within(nav).getByRole("link", {
      name: "Football tracker"
    })).toHaveAttribute("href", "/football");
  });

  it.each([
    ["/evidence", "Evidence feed"],
    ["/reels", "Reels"],
    ["/football", "Football tracker"]
  ])("marks active route %s", (path, name) => {
    renderShell(path);

    expect(screen.getByRole("link", { name }))
      .toHaveAttribute("aria-current", "page");
  });

  it("navigates between the two tracks", async () => {
    renderShell();

    await userEvent.click(screen.getByRole("link", {
      name: "Football tracker"
    }));

    expect(screen.getByRole("heading", {
      name: "Man Dan FC"
    })).toBeVisible();
  });

  it("supports keyboard navigation", async () => {
    renderShell();

    const link = screen.getByRole("link", {
      name: "Reels"
    });

    link.focus();

    expect(link).toHaveFocus();

    await userEvent.keyboard("{Enter}");

    expect(screen.getByRole("heading", {
      name: "Video Reels"
    })).toBeVisible();
  });
});

