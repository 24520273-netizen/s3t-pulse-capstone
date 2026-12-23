// @vitest-environment jsdom
import { AppProvider } from "../src/context/AppProvider";

import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { MemoryRouter, useLocation } from "react-router-dom";
import { CapstoneRoutes } from "../src/CapstoneRoutes";

afterEach(cleanup);

function LocationProbe() {
  const location = useLocation();
  return <output aria-label="Current path">{location.pathname}</output>;
}

function renderRoute(path: string) {
  render(
    <AppProvider><MemoryRouter initialEntries={[path]}>
      <CapstoneRoutes evidence={<h1>Evidence Feed</h1>} />
      <LocationProbe />
    </MemoryRouter></AppProvider>
  );
}

describe("Capstone application routing", () => {
  it("redirects the home route to evidence", async () => {
    renderRoute("/");

    await waitFor(() => {
      expect(screen.getByLabelText("Current path"))
        .toHaveTextContent("/evidence");
    });
  });

  it("renders evidence with shared navigation", () => {
    renderRoute("/evidence");

    expect(screen.getByRole("heading", {
      name: "Evidence Feed"
    })).toBeVisible();

    expect(screen.getByRole("navigation", {
      name: "Primary"
    })).toBeVisible();
  });

  it.each([
    ["/reels", "Video Reels"],
    ["/football", "Man Dan FC"],
    ["/dossier/demo-1", "Dossier"],
    ["/unknown", "Page not found"]
  ])("resolves %s", (path, name) => {
    renderRoute(path);

    expect(screen.getByRole("heading", { name }))
      .toBeVisible();
  });
});

